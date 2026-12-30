// Google's pre-trained MediaPipe hand model. It loads from Google/jsDelivr,
// then runs locally: video frames never leave the browser.
const LIB = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14';
const MODEL =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

// In a worker, so a slow phone keeps drawing while the model thinks.
async function trackInWorker(hands) {
  const worker = new Worker(new URL('./hand-worker.js', import.meta.url));
  const ask = (what, give = []) =>
    new Promise((resolve, reject) => {
      worker.onmessage = ({ data }) => ('failed' in data ? reject(new Error(data.failed)) : resolve(data.done));
      worker.onerror = () => reject(new Error('The hand model could not run in the background'));
      worker.postMessage(what, give);
    });
  try {
    await ask({ do: 'start', lib: LIB, file: MODEL, hands });
  } catch (err) {
    worker.terminate();
    throw err;
  }
  return async (video, t) => {
    const picture = await createImageBitmap(video);
    return ask({ do: 'look', picture, t }, [picture]);
  };
}

async function trackHere(hands) {
  const { FilesetResolver, HandLandmarker } = await import(`${LIB}/vision_bundle.mjs`);
  const files = await FilesetResolver.forVisionTasks(`${LIB}/wasm`);
  const make = (delegate) =>
    HandLandmarker.createFromOptions(files, {
      baseOptions: { modelAssetPath: MODEL, delegate },
      runningMode: 'VIDEO',
      numHands: hands,
    });
  const model = await make('GPU').catch(() => make('CPU'));

  return async (video, t) => model.detectForVideo(video, t).landmarks;
}

// The first look is slow, and is where an unsupported browser fails, so do it before play starts.
async function createTracker(video, hands) {
  const warm = async (make) => {
    const look = await make(hands);
    await look(video, performance.now());
    return look;
  };
  const look = await (window.OffscreenCanvas ? warm(trackInWorker).catch(() => warm(trackHere)) : warm(trackHere));
  // Returns mirrored hands, with the frame's width as 1 on both axes.
  return async (t) => {
    const ratio = video.videoHeight / video.videoWidth;
    return (await look(video, t)).map((points) => points.map((p) => ({ x: 1 - p.x, y: p.y * ratio })));
  };
}

async function openCamera(video, small) {
  const size = small ? { width: { ideal: 640 }, height: { ideal: 480 } } : { width: { ideal: 1280 }, height: { ideal: 720 } };
  video.srcObject = await navigator.mediaDevices.getUserMedia({
    video: { ...size, frameRate: { ideal: 60 }, facingMode: 'user' },
  });
  await video.play();
}

// Opens the camera, then calls onHands(hands, t, ms) for every frame it can keep up with.
// hands: how many to follow. Looking for a second one costs as much again.
// small: a smaller picture, which is all the model uses.
export async function runCamera(video, { onStatus, onHands, hands = 2, small = false }) {
  try {
    onStatus('Waiting for the camera...');
    await openCamera(video, small);
    onStatus('Loading the hand model...');
    const track = await createTracker(video, hands);
    const frame = async () => {
      const t = performance.now();
      try {
        const found = await track(t);
        onHands(found, t, performance.now() - t);
      } finally {
        video.requestVideoFrameCallback(frame);
      }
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
