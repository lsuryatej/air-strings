// Runs the hand model away from the page, so the game keeps moving while it thinks.
// A plain worker, not a module one, because the model's loader needs importScripts.
let model;

const makers = {
  async start({ lib, bytes, hands }) {
    const { FilesetResolver, HandLandmarker } = await import(`${lib}/vision_bundle.mjs`);
    const files = await FilesetResolver.forVisionTasks(`${lib}/wasm`);
    const make = (delegate) =>
      HandLandmarker.createFromOptions(files, {
        baseOptions: { modelAssetBuffer: bytes, delegate },
        runningMode: 'VIDEO',
        numHands: hands,
      });
    model = await make('GPU').catch(() => make('CPU'));
  },
  look({ picture, t }) {
    try {
      return model.detectForVideo(picture, t).landmarks;
    } finally {
      picture.close();
    }
  },
};

onmessage = async ({ data }) => {
  try {
    postMessage({ done: await makers[data.do](data) });
  } catch (err) {
    postMessage({ failed: String(err?.message ?? err) });
  }
};
