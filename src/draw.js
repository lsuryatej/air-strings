import { noteName } from './music.js';

const BONES = [
  [0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16], [13, 17], [17, 18], [18, 19], [19, 20], [0, 17],
];
const COLORS = ['#ffb3d9', '#ffc2b0', '#a9d8ff', '#ffd6a0', '#ffe9a0', '#c5f0a8', '#a5f0c8', '#fff0a6', '#cdbcff', '#a6ecf0', '#b5c4ff', '#f0b8ff'];
const calm = matchMedia('(prefers-reduced-motion: reduce)');

// Facets of the palm and the joints of each finger, for the paper hand.
const PALM = [['#d9d4c5', 0, 1, 5], ['#fffdf6', 0, 5, 9], ['#e6e1d3', 0, 9, 13], ['#cfcabb', 0, 13, 17]];
const FINGERS = [[17, 18, 19, 20], [13, 14, 15, 16], [9, 10, 11, 12], [5, 6, 7, 8], [1, 2, 3, 4]];

// Canvas, mirrored camera picture and tracked hand, shared by both pages.
export class View {
  constructor(canvas) {
    this.canvas = canvas;
    this.g = canvas.getContext('2d');
    this.last = 0;
  }

  // Fit the whole camera frame on screen, so nothing is tracked out of view.
  layout(ratio) {
    const { canvas } = this;
    const dpr = Math.min(devicePixelRatio, 2);
    const w = Math.round(canvas.clientWidth * dpr);
    const h = Math.round(canvas.clientHeight * dpr);
    if (canvas.width !== w || canvas.height !== h) Object.assign(canvas, { width: w, height: h });
    this.size = Math.min(w, h / ratio);
    this.ox = (w - this.size) / 2;
    this.oy = (h - this.size * ratio) / 2;
    this.dpr = dpr;
  }

  toFrame(clientX, clientY) {
    const r = this.canvas.getBoundingClientRect();
    return {
      x: ((clientX - r.left) * this.dpr - this.ox) / this.size,
      y: ((clientY - r.top) * this.dpr - this.oy) / this.size,
    };
  }

  // Clears, draws the camera picture and returns the seconds since last time.
  begin(video, ratio, t) {
    this.layout(ratio);
    const { g, canvas, size, ox, oy } = this;
    const dt = Math.min(0.05, (t - this.last) / 1000);
    this.last = t;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = '#0d0e12';
    g.fillRect(0, 0, canvas.width, canvas.height);
    if (video) {
      g.setTransform(-1, 0, 0, 1, ox + size, oy);
      g.drawImage(video, 0, 0, size, size * ratio);
    } else {
      g.fillStyle = '#16181f';
      g.fillRect(ox, oy, size, size * ratio);
    }
    g.setTransform(1, 0, 0, 1, ox, oy);
    g.lineCap = g.lineJoin = 'round';
    this.px = size / 1280;
    return dt;
  }

  // The hand as folded paper, lit from the left. grip: a hand from grip.js.
  // Only for show: nothing reads this picture.
  paperHand({ points, size: palm }, closed, thick = 1) {
    const { g, size } = this;
    const at = (i) => [points[i].x * size, points[i].y * size];
    const face = (color, ...corners) => {
      g.fillStyle = g.strokeStyle = color;
      g.beginPath();
      for (const [x, y] of corners) g.lineTo(x, y);
      g.closePath();
      g.fill();
      g.stroke(); // hides the seams between faces
    };
    g.lineWidth = Math.max(0.5, palm * size * 0.012);
    g.lineJoin = 'round';
    for (const [color, ...ids] of PALM) face(color, ...ids.map(at));
    for (const finger of FINGERS) {
      for (let i = 1; i < finger.length; i++) {
        const [a, b] = [at(finger[i - 1]), at(finger[i])];
        const length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        const width = (palm * size * thick * (0.14 - i * 0.022)) / length;
        const [nx, ny] = [(a[1] - b[1]) * width, (b[0] - a[0]) * width];
        const end = i === finger.length - 1 ? 0.45 : 0.84; // fingertips narrow
        // Whichever side faces left catches the light.
        const side = nx <= 0 ? 1 : -1;
        const half = (k) => [[a[0] + nx * k, a[1] + ny * k], [b[0] + nx * k * end, b[1] + ny * k * end], b, a];
        face('#cfcabb', ...half(-side));
        face('#fffdf6', ...half(side));
      }
    }
    if (!closed) return;
    const [thumb, index] = [at(4), at(8)];
    g.fillStyle = '#e4572e';
    g.beginPath();
    g.arc((thumb[0] + index[0]) / 2, (thumb[1] + index[1]) / 2, palm * size * 0.1, 0, 7);
    g.fill();
  }

  hand(points) {
    const { g, size, px } = this;
    g.strokeStyle = '#ff3b30';
    g.lineWidth = 2 * px;
    g.beginPath();
    for (const [a, b] of BONES) {
      g.moveTo(points[a].x * size, points[a].y * size);
      g.lineTo(points[b].x * size, points[b].y * size);
    }
    g.stroke();
    g.fillStyle = '#b6ff3c';
    for (const p of points) {
      g.beginPath();
      g.arc(p.x * size, p.y * size, 4.5 * px, 0, 7);
      g.fill();
    }
  }
}

export class Renderer extends View {
  sparks = [];

  burst(s, at, strength) {
    if (calm.matches) return;
    for (let i = 0; i < 12 + strength * 40; i++) {
      const u = Math.min(1, Math.max(0, at + (Math.random() - 0.5) * 0.3));
      const angle = Math.random() * Math.PI * 2;
      const v = Math.random() * (0.05 + 0.25 * strength);
      this.sparks.push({
        x: s.a.x + (s.b.x - s.a.x) * u,
        y: s.a.y + (s.b.y - s.a.y) * u,
        vx: Math.cos(angle) * v,
        vy: Math.sin(angle) * v,
        life: 0.4 + Math.random() * 0.7,
        color: COLORS[s.midi % 12],
      });
    }
  }

  draw(video, ratio, engine, t) {
    const { g } = this;
    const dt = this.begin(video, ratio, t);
    if (engine.tapping) {
      // Glowing strings and numbers wash out against a bright room.
      g.fillStyle = 'rgb(13 14 18 / 0.5)';
      g.fillRect(0, 0, this.size, this.size * ratio);
    }
    for (const hand of engine.hands) this.hand(hand.points);
    g.globalCompositeOperation = 'lighter';
    for (const s of engine.strings) this.#string(s, t);
    this.#sparks(dt);
    g.globalCompositeOperation = 'source-over';
    for (const s of engine.strings) {
      if (s.number) this.#key(s, t);
      else this.#label(s, t);
    }
  }

  // Song mode: a number on every string, and a dot that falls onto the next one.
  // The dot shows which string, which direction to tap, and when.
  #key(s, t) {
    const { g, size, px } = this;
    const x = ((s.a.x + s.b.x) / 2) * size;
    const y = s.a.y * size;
    const cue = s.cue;
    g.textAlign = 'center';
    g.font = `650 ${34 * px}px ui-sans-serif, system-ui, sans-serif`;
    g.lineWidth = 6 * px;
    g.strokeStyle = 'rgb(13 14 18 / 0.75)';
    g.globalAlpha = cue ? 1 : 0.6;
    g.strokeText(s.number, x, y + 48 * px);
    g.fillStyle = cue ? COLORS[s.midi % 12] : '#fff';
    g.fillText(s.number, x, y + 48 * px);
    if (cue) {
      const wait = Math.max(0, 1 - (t - cue.since) / cue.wait);
      const idle = wait ? 0 : Math.abs(Math.cos((t - cue.since - cue.wait) / 260)) * 0.25 - 0.25;
      const drop = calm.matches ? 0.25 : Math.max(wait, -idle);
      g.beginPath();
      g.arc(x, y - 12 * px - drop * 130 * px, 12 * px, 0, 7);
      g.fill();
      g.stroke();
      // Several taps in a row on this string: one small dot for each.
      for (let i = 0; cue.repeats > 1 && i < cue.repeats; i++) {
        g.beginPath();
        g.arc(x + (i - (cue.repeats - 1) / 2) * 16 * px, y + 66 * px, 4.5 * px, 0, 7);
        g.fill();
      }
    }
    g.globalAlpha = 1;
  }

  #string(s, t) {
    const { g, size, px } = this;
    const ax = s.a.x * size, ay = s.a.y * size;
    const dx = s.b.x * size - ax, dy = s.b.y * size - ay;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len, ny = dx / len;
    const age = s.pluck ? (t - s.pluck.t) / 1000 : 9;
    const ring = s.pluck ? s.pluck.strength * Math.exp(-age * 2.6) : 0;
    const swing = calm.matches ? 0 : ring * Math.min(34 * px, len * 0.1);

    const path = (phase) => {
      g.beginPath();
      g.moveTo(ax, ay);
      for (let i = 1; i <= 32; i++) {
        const u = i / 32;
        const at = Math.min(0.9, Math.max(0.1, s.pluck?.at ?? 0.5));
        const kink = u < at ? u / at : (1 - u) / (1 - at); // the shape a finger pulls
        const wave = Math.sin(Math.PI * u) * 0.7 + Math.sin(2 * Math.PI * u) * 0.35 * Math.cos(age * 95);
        const off = swing * Math.cos(age * 62 + phase) * (age < 0.05 ? kink : wave);
        g.lineTo(ax + dx * u + nx * off, ay + dy * u + ny * off);
      }
      g.stroke();
    };

    g.strokeStyle = COLORS[s.midi % 12];
    if (swing > px) {
      g.globalAlpha = 0.3;
      g.lineWidth = 1.2 * px;
      for (const phase of [0.7, 1.5, 2.3, 3.1]) path(phase);
    }
    // Stacked strokes look like a glow and cost far less than shadowBlur.
    const glow = !s.number ? 1 : s.cue ? 2.2 : 0.5;
    for (const [width, alpha] of [[18, 0.07], [10, 0.14], [5, 0.4]]) {
      g.globalAlpha = Math.min(1, alpha * glow * (1 + ring));
      g.lineWidth = width * px * (1 + ring * 0.6);
      path(0);
    }
    g.globalAlpha = Math.min(1, glow + ring);
    g.strokeStyle = '#fbf8ff';
    g.lineWidth = 2 * px;
    path(0);
    g.beginPath();
    for (const [x, y] of [[ax, ay], [ax + dx, ay + dy]]) {
      g.moveTo(x - nx * 7 * px, y - ny * 7 * px);
      g.lineTo(x + nx * 7 * px, y + ny * 7 * px);
    }
    g.stroke();
    g.globalAlpha = 1;
  }

  // Held and ringing strings show their note.
  #label(s, t) {
    const { g, size, px } = this;
    const sincePluck = s.pluck ? t - s.pluck.t : 1e9;
    const alpha = s.held ? 1 : Math.max(0.45, 1 - sincePluck / 1500);
    g.globalAlpha = alpha;
    g.font = `600 ${Math.max(18 * px, 11 * this.dpr)}px ui-monospace, Menlo, monospace`;
    g.textAlign = 'center';
    const x = ((s.a.x + s.b.x) / 2) * size;
    const y = ((s.a.y + s.b.y) / 2) * size - 14 * px;
    g.lineWidth = 4 * px;
    g.strokeStyle = 'rgb(13 14 18 / 0.7)';
    g.strokeText(noteName(s.midi), x, y);
    g.fillStyle = '#fff';
    g.fillText(noteName(s.midi), x, y);
    g.globalAlpha = 1;
  }

  #sparks(dt) {
    const { g, size, px } = this;
    this.sparks = this.sparks.filter((p) => (p.life -= dt) > 0).slice(-600);
    for (const p of this.sparks) {
      p.vy += 0.25 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      g.globalAlpha = Math.min(1, p.life * 2);
      g.fillStyle = p.color;
      g.fillRect(p.x * size, p.y * size, 2.5 * px, 2.5 * px);
    }
    g.globalAlpha = 1;
  }
}
