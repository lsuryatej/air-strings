// Short sound effects made from filtered noise and sine tones.
export class Sounds {
  constructor() {
    this.ctx = new AudioContext({ latencyHint: 'interactive' });
    this.out = new GainNode(this.ctx, { gain: 0.6 });
    this.out.connect(this.ctx.destination);
    const rate = this.ctx.sampleRate;
    this.noise = this.ctx.createBuffer(1, rate, rate);
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < rate; i++) data[i] = Math.random() * 2 - 1;
  }

  set on(on) {
    this.out.gain.value = on ? 0.6 : 0;
  }

  resume() {
    return this.ctx.resume();
  }

  #burst({ freq, to = freq, q = 1, gain, length, delay = 0 }) {
    const t = this.ctx.currentTime + delay;
    const source = new AudioBufferSourceNode(this.ctx, { buffer: this.noise });
    const filter = new BiquadFilterNode(this.ctx, { type: 'bandpass', frequency: freq, Q: q });
    filter.frequency.exponentialRampToValueAtTime(to, t + length);
    const env = new GainNode(this.ctx, { gain: 0 });
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(gain, t + length * 0.15);
    env.gain.exponentialRampToValueAtTime(0.0001, t + length);
    source.connect(filter).connect(env).connect(this.out);
    source.start(t, Math.random() * 0.4, length + 0.02);
  }

  #tone(freq, { gain, length, delay = 0 }) {
    const t = this.ctx.currentTime + delay;
    const osc = new OscillatorNode(this.ctx, { frequency: freq });
    const env = new GainNode(this.ctx, { gain: 0 });
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(gain, t + 0.006);
    env.gain.exponentialRampToValueAtTime(0.0001, t + length);
    osc.connect(env).connect(this.out);
    osc.start(t);
    osc.stop(t + length);
  }

  crumple() {
    for (let i = 0; i < 6; i++) this.#burst({ freq: 2500 + Math.random() * 3500, q: 2, gain: 0.25, length: 0.05, delay: i * 0.035 * (0.6 + Math.random()) });
  }

  whoosh() {
    this.#burst({ freq: 500, to: 1600, q: 1.2, gain: 0.35, length: 0.28 });
  }

  // Thin wire ringing: a few tones that do not form a chord.
  rim() {
    for (const [f, g] of [[1180, 0.09], [1870, 0.06], [2930, 0.04]]) this.#tone(f, { gain: g, length: 0.22 });
    this.#burst({ freq: 3000, q: 1, gain: 0.2, length: 0.05 });
  }

  bounce() {
    this.#burst({ freq: 900, to: 400, q: 0.8, gain: 0.3, length: 0.07 });
  }

  // Two quick plucks and a rustle, for a power-up taken off its thread.
  catch() {
    [784, 1175].forEach((f, i) => this.#tone(f, { gain: 0.13, length: 0.35, delay: i * 0.07 }));
    this.#burst({ freq: 3200, q: 1.5, gain: 0.2, length: 0.08 });
  }

  over() {
    [392, 330, 262].forEach((f, i) => this.#tone(f, { gain: 0.1, length: 0.5, delay: i * 0.13 }));
  }

  unlock() {
    [523, 659, 784, 1047].forEach((f, i) => this.#tone(f, { gain: 0.12, length: 0.7, delay: 0.3 + i * 0.09 }));
  }

  // Each basket in a row starts a step higher.
  score(streak) {
    this.#burst({ freq: 1400, to: 700, q: 0.8, gain: 0.35, length: 0.12 });
    const root = 392 * 2 ** (Math.min(streak - 1, 12) / 12);
    [1, 1.25, 1.5].forEach((k, i) => this.#tone(root * k, { gain: 0.13, length: 0.5, delay: 0.06 + i * 0.07 }));
  }
}
