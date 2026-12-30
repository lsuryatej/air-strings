// Google's pre-trained MediaPipe hand model. It loads from Google/jsDelivr,
// then runs locally: video frames never leave the browser.
const LIB = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14';
const MODEL =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

async function createTracker() {
  const { FilesetResolver, HandLandmarker } = await import(`${LIB}/vision_bundle.mjs`);
  const files = await FilesetResolver.forVisionTasks(`${LIB}/wasm`);
  const make = (delegate) =>
    HandLandmarker.createFromOptions(files, {
      baseOptions: { modelAssetPath: MODEL, delegate },
      runningMode: 'VIDEO',
      numHands: 2,
    });
  const model = await make('GPU').catch(() => make('CPU'));

  // Returns mirrored hands, with the frame's width as 1 on both axes.
  return (video, t) => {
    const ratio = video.videoHeight / video.videoWidth;
    return model
      .detectForVideo(video, t)
      .landmarks.map((points) => points.map((p) => ({ x: 1 - p.x, y: p.y * ratio })));
  };
}

async function openCamera(video) {
  video.srcObject = await navigator.mediaDevices.getUserMedia({
    video: { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 60 }, facingMode: 'user' },
  });
  await video.play();
}

// Opens the camera, then calls onHands(hands, t, ms) for every frame.
export async function runCamera(video, { onStatus, onHands }) {
  try {
    onStatus('Waiting for the camera...');
    await openCamera(video);
    onStatus('Loading the hand model...');
    const track = await createTracker();
    track(video, performance.now()); // the first run is slow, so do it before play starts
    const frame = () => {
      video.requestVideoFrameCallback(frame);
      const t = performance.now();
      const hands = track(video, t);
      onHands(hands, t, performance.now() - t);
    };
    video.requestVideoFrameCallback(frame);
  } catch (err) {
    video.srcObject?.getTracks().forEach((tr) => tr.stop());
    video.srcObject = null; // so the next try starts afresh
    throw err;
  }
}

export function cameraProblem(err) {
  if (err.name === 'NotAllowedError') return 'Camera access is blocked. Allow it from the address bar, then try again. Some in-app browsers never allow it, so use Chrome, Edge or Safari.';
  if (err.name === 'NotFoundError') return 'No camera found. Connect one, or use the mouse.';
  if (err.name === 'NotReadableError') return 'Another app is using the camera. Close it, then try again.';
  return `Could not start: ${err.message}. The first run needs an internet connection.`;
}
