import { frequency } from './music.js';

const LEVELS = 4;

// Karplus-Strong: a burst of noise circulates in a delay line one period long,
// losing a little treble on every pass. An allpass supplies the fractional
// part of the period, which keeps high notes in tune.
export function renderString(midi, brightness, rate) {
  const f = frequency(midi);
  const period = rate / f;
  const damp = 0.5 - 0.3 * Math.min(1, Math.max(0, (midi - 48) / 43));
  const size = Math.floor(period - damp - 0.1);
  const frac = period - damp - size;
  const ap = (1 - frac) / (1 + frac);
  const sustain = Math.max(1.4, 5 - (midi - 36) * 0.065);
  const loss = 10 ** (-3 / (f * sustain));

  const line = new Float32Array(size);
  const smooth = 0.85 - 0.8 * brightness;
  let low = 0;
  let mean = 0;
  for (let i = 0; i < size; i++) {
    low += (1 - smooth) * (Math.random() * 2 - 1 - low);
    line[i] = low;
    mean += low / size;
  }
  const raw = line.map((v) => v - mean);
  const pick = Math.max(1, Math.round(size * 0.18));
  for (let i = 0; i < size; i++) line[i] = raw[i] - 0.8 * raw[(i + size - pick) % size];

  const out = new Float32Array(Math.floor(rate * sustain));
  let last = 0;
  let apIn = 0;
  let apOut = 0;
  let peak = 0;
  for (let n = 0, i = 0; n < out.length; n++) {
    const x = line[i];
    out[n] = x;
    peak = Math.max(peak, Math.abs(x));
    const filtered = loss * ((1 - damp) * x + damp * last);
    last = x;
    apOut = ap * filtered + apIn - ap * apOut;
    apIn = filtered;
    line[i] = apOut;
    i = (i + 1) % size;
  }
  const fade = Math.floor(rate * 0.05);
  for (let n = 0; n < out.length; n++) {
    out[n] *= (0.9 / (peak || 1)) * Math.min(1, (out.length - n) / fade);
  }
  return out;
}

export class Synth {
  constructor() {
    this.ctx = new AudioContext({ latencyHint: 'interactive' });
    this.cache = new Map();
    this.voices = new Map();
    const limiter = new DynamicsCompressorNode(this.ctx, { threshold: -12, ratio: 8, attack: 0.002 });
    limiter.connect(this.ctx.destination);
    this.master = new GainNode(this.ctx, { gain: 0.7 });
    this.master.connect(limiter);
    this.room = new ConvolverNode(this.ctx, { buffer: this.#impulse(1.6) });
    this.room.connect(new GainNode(this.ctx, { gain: 0.22 })).connect(this.master);
  }

  resume() {
    return this.ctx.resume();
  }

  #impulse(seconds) {
    const rate = this.ctx.sampleRate;
    const buffer = this.ctx.createBuffer(2, rate * seconds, rate);
    for (let c = 0; c < 2; c++) {
      const data = buffer.getChannelData(c);
      for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 4;
    }
    return buffer;
  }

  #buffer(midi, level) {
    const key = midi * LEVELS + level;
    if (!this.cache.has(key)) {
      const rate = this.ctx.sampleRate;
      const data = renderString(midi, level / (LEVELS - 1), rate);
      const buffer = this.ctx.createBuffer(1, data.length, rate);
      buffer.copyToChannel(data, 0);
      this.cache.set(key, buffer);
    }
    return this.cache.get(key);
  }

  prepare(midi) {
    for (let l = 0; l < LEVELS; l++) this.#buffer(midi, l);
  }

  // One voice per string: plucking a ringing string cuts its old note.
  play(stringId, midi, strength, pan = 0) {
    const now = this.ctx.currentTime;
    const old = this.voices.get(stringId);
    if (old) {
      old.gain.gain.setTargetAtTime(0, now, 0.012);
      old.source.stop(now + 0.1);
    }
    const buffer = this.#buffer(midi, Math.round(strength * (LEVELS - 1)));
    const source = new AudioBufferSourceNode(this.ctx, { buffer });
    const gain = new GainNode(this.ctx, { gain: 0.15 + 0.85 * strength });
    const panner = new StereoPannerNode(this.ctx, { pan });
    source.connect(gain).connect(panner);
    panner.connect(this.master);
    panner.connect(this.room);
    source.start();
    const voice = { source, gain };
    this.voices.set(stringId, voice);
    source.onended = () => {
      panner.disconnect();
      if (this.voices.get(stringId) === voice) this.voices.delete(stringId);
    };
  }
}
