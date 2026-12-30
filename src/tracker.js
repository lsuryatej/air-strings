// Google's pre-trained MediaPipe hand model. It loads from Google/jsDelivr,
// then runs locally: video frames never leave the browser.
const LIB = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14';
const MODEL =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

// In a worker, so a slow phone keeps drawing while the model thinks.
async function trackInWorker(bytes, hands) {
  const worker = new Worker(new URL('./hand-worker.js', import.meta.url));
  const ask = (what, give = []) =>
    new Promise((resolve, reject) => {
      worker.onmessage = ({ data }) => ('failed' in data ? reject(new Error(data.failed)) : resolve(data.done));
      worker.onerror = () => reject(new Error('The hand model could not run in the background'));
      worker.postMessage(what, give);
    });
  try {
    await ask({ do: 'start', lib: LIB, bytes, hands });
  } catch (err) {
    worker.terminate();
    throw err;
  }
  return {
    look: async (video, t) => {
      const picture = await createImageBitmap(video);
      return ask({ do: 'look', picture, t }, [picture]);
    },
    end: () => worker.terminate(),
  };
}

async function trackHere(bytes, hands) {
  const { FilesetResolver, HandLandmarker } = await import(`${LIB}/vision_bundle.mjs`);
  const files = await FilesetResolver.forVisionTasks(`${LIB}/wasm`);
  const make = (delegate) =>
    HandLandmarker.createFromOptions(files, {
      baseOptions: { modelAssetBuffer: bytes, delegate },
      runningMode: 'VIDEO',
      numHands: hands,
    });
  const model = await make('GPU').catch(() => make('CPU'));

  return { look: async (video, t) => model.detectForVideo(video, t).landmarks, end: () => model.close() };
}

// The first look is slow, and is where an unsupported browser fails, so do it before play starts.
async function createTracker(video, bytes, hands) {
  const warm = async (make) => {
    const tracker = await make(bytes, hands);
    await tracker.look(video, performance.now());
    return tracker;
  };
  const { look, end } = await (window.OffscreenCanvas ? warm(trackInWorker).catch(() => warm(trackHere)) : warm(trackHere));
  return {
    // Returns mirrored hands, with the frame's width as 1 on both axes.
    async look(t) {
      const ratio = video.videoHeight / video.videoWidth;
      return (await look(video, t)).map((points) => points.map((p) => ({ x: 1 - p.x, y: p.y * ratio })));
    },
    end,
  };
}

const named = (name, cause) => Object.assign(new Error(name, { cause }), { name });

// Fetches a file and says how much has arrived, from 0 to 1.
export async function download(url, { onShare = () => {}, signal, size = 7819105 } = {}) {
  try {
    const res = await fetch(url, { signal });
    if (!res.ok) throw new Error(`Status ${res.status}`);
    const whole = Number(res.headers.get('content-length')) || size;
    const parts = [];
    let got = 0;
    for (const reader = res.body.getReader(); ; ) {
      const { done, value } = await reader.read();
      if (done) break;
      parts.push(value);
      got += value.length;
      onShare(Math.min(1, got / whole));
    }
    const bytes = new Uint8Array(got);
    let at = 0;
    for (const part of parts) {
      bytes.set(part, at);
      at += part.length;
    }
    return bytes;
  } catch (err) {
    throw named('NoModel', err);
  }
}

async function openCamera(video, small) {
  // Missing in some apps' built-in browsers.
  if (!navigator.mediaDevices?.getUserMedia) throw named('NoCamera');
  const size = small ? { width: { ideal: 640 }, height: { ideal: 480 } } : { width: { ideal: 1280 }, height: { ideal: 720 } };
  video.srcObject = await navigator.mediaDevices.getUserMedia({
    video: { ...size, frameRate: { ideal: 60 }, facingMode: 'user' },
  });
  await video.play();
}

// Opens the camera, then calls onHands(hands, t, ms) for every frame it can keep up with.
// hands: how many to follow. Looking for a second one costs as much again.
// small: a smaller picture, which is all the model uses.
// onStatus gets a text and, while downloading, how much has arrived from 0 to 1.
// onLost: the camera was unplugged or taken away. Returns a function that turns it off.
export async function runCamera(video, { onStatus, onHands, onLost = () => {}, hands = 2, small = false }) {
  const quit = new AbortController();
  let tracker = null;
  let open = false;
  let share = 0;
  const stop = () => {
    quit.abort();
    tracker?.end();
    video.srcObject?.getTracks().forEach((tr) => tr.stop());
    video.srcObject = null; // so the next try starts afresh
  };
  const loading = () => open && onStatus(share < 1 ? 'Downloading the hand model...' : 'Getting the hand model ready...', share);
  try {
    onStatus('Waiting for the camera. Choose Allow if your browser asks.');
    // Downloads while the player answers.
    const file = download(MODEL, { signal: quit.signal, onShare: (s) => ((share = s), loading()) });
    file.catch(() => {}); // reported below, once the camera is open
    await openCamera(video, small);
    open = true;
    loading();
    tracker = await createTracker(video, await file, hands);
  } catch (err) {
    stop();
    throw err;
  }
  const lost = () => {
    if (quit.signal.aborted) return;
    stop();
    onLost();
  };
  for (const tr of video.srcObject.getTracks()) tr.onended = lost;
  let failed = 0;
  const frame = async () => {
    if (quit.signal.aborted) return;
    const t = performance.now();
    try {
      const found = await tracker.look(t);
      if (quit.signal.aborted) return;
      failed = 0;
      onHands(found, t, performance.now() - t);
    } catch (err) {
      console.error(err);
      if (++failed > 30) return lost();
    }
    video.requestVideoFrameCallback(frame);
  };
  video.requestVideoFrameCallback(frame);
  return stop;
}

// What to tell the player when hand mode cannot start.
export function cameraProblem(err) {
  switch (err.name) {
    case 'NoCamera':
      return 'This browser cannot use the camera. If you opened the page inside another app, open it in Safari or Chrome instead. You can also play without the camera.';
    case 'NotAllowedError':
      return 'The camera is blocked. Allow it for this site in your browser, then try again. If you opened the page inside another app, open it in Safari or Chrome.';
    case 'NotFoundError':
      return 'No camera found. Connect one and try again, or play without it.';
    case 'NotReadableError':
      return 'Another app is using the camera. Close it, then try again.';
    case 'NoModel':
      return 'The hand model could not download. Check your connection, pause any ad blocker for this site, then try again.';
    default:
      return 'Hand mode could not start. Reload the page to try again, or play without the camera.';
  }
}
