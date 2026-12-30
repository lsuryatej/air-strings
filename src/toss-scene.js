import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';
import { BALL, BIN } from './toss-game.js';

// Everything you see in Paper Toss. All shapes and textures are made in code.
// The game's z points away from the player; three.js looks down negative z.
const WALL = 7;
const COLORS = { wall: '#c9cfc4', mural: '#b2baac', floor: '#b98f63', bin: '#2f3431', accent: '#e4572e', paper: '#fbf8f0', white: '#f1efe8' };
const calm = matchMedia('(prefers-reduced-motion: reduce)');

// Small seeded generator, so the room looks the same on every visit.
let seed = 7;
const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

function texture(w, h, paint, repeat) {
  const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h });
  paint(canvas.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(...repeat);
  }
  return t;
}

const mat = (options) => new THREE.MeshStandardMaterial({ roughness: 0.85, ...options });

function mesh(geometry, material, { cast = true, receive = true, at } = {}) {
  const m = new THREE.Mesh(geometry, material);
  m.castShadow = cast;
  m.receiveShadow = receive;
  if (at) m.position.set(...at);
  return m;
}

function floorTexture() {
  return texture(1024, 1024, (g, w, h) => {
    const planks = 8;
    for (let i = 0; i < planks; i++) {
      const x = (i * w) / planks;
      const joint = rand() * h;
      for (const [y, len] of [[joint - h, h], [joint, h]]) {
        const l = 50 + rand() * 7;
        g.fillStyle = `hsl(${29 + rand() * 4} ${36 + rand() * 6}% ${l}%)`;
        g.fillRect(x, y, w / planks, len);
        for (let k = 0; k < 26; k++) {
          g.strokeStyle = `hsl(28 40% ${l - 12}% / ${0.05 + rand() * 0.13})`;
          g.lineWidth = 1 + rand() * 1.5;
          const gx = x + rand() * (w / planks);
          g.beginPath();
          g.moveTo(gx, y);
          g.bezierCurveTo(gx + rand() * 12 - 6, y + len / 3, gx + rand() * 12 - 6, y + (len * 2) / 3, gx, y + len);
          g.stroke();
        }
        g.fillStyle = 'rgb(60 35 15 / 0.45)';
        g.fillRect(x, y, w / planks, 2);
      }
      g.fillRect(x, 0, 2, h);
    }
  }, [9, 5]);
}

// Crumpled paper: a sphere pushed in and out along random folds.
function paperGeometry() {
  const geo = new THREE.IcosahedronGeometry(BALL, 4);
  const folds = Array.from({ length: 16 }, () => ({
    n: new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).normalize(),
    d: 0.2 + rand() * 0.6,
    k: 0.25 + rand() * 0.3,
  }));
  const p = geo.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize();
    let r = 1.08;
    for (const f of folds) {
      const over = v.dot(f.n) - f.d;
      if (over > 0) r -= over * f.k;
      r -= 0.035 * Math.max(0, 1 - Math.abs(over) * 14);
    }
    v.multiplyScalar(BALL * r);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}

function makeBin() {
  const bin = new THREE.Group();
  const wire = texture(64, 64, (g) => {
    g.strokeStyle = '#fff';
    g.lineWidth = 9;
    g.beginPath();
    for (const o of [-64, 0, 64]) {
      g.moveTo(o, 0); g.lineTo(o + 64, 64);
      g.moveTo(o + 64, 0); g.lineTo(o, 64);
    }
    g.stroke();
  }, [30, 11]);
  const side = mesh(
    new THREE.CylinderGeometry(BIN.radius, BIN.base, BIN.height, 48, 1, true),
    mat({ color: COLORS.bin, alphaMap: wire, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.5 }),
    { at: [0, BIN.height / 2, 0] },
  );
  // A shadow made from the mesh itself flickers, so a plain stand-in casts it.
  side.castShadow = false;
  const shade = mesh(new THREE.CylinderGeometry(BIN.radius, BIN.base, BIN.height, 24, 1, true),
    new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide }),
    { at: [0, BIN.height / 2, 0], receive: false });
  const hoop = (r, y, tube, color) => {
    const m = mesh(new THREE.TorusGeometry(r, tube, 12, 64), mat({ color, roughness: 0.4 }), { at: [0, y, 0] });
    m.rotation.x = Math.PI / 2;
    return m;
  };
  const bottom = mesh(new THREE.CircleGeometry(BIN.base, 32), mat({ color: COLORS.bin }), { at: [0, 0.012, 0] });
  bottom.rotation.x = -Math.PI / 2;
  bin.add(side, shade, bottom, hoop(BIN.radius, BIN.height, 0.014, COLORS.accent), hoop(BIN.base, 0.014, 0.014, COLORS.bin));
  return bin;
}

function makeFan(sign) {
  const fan = new THREE.Group();
  const white = mat({ color: COLORS.white, roughness: 0.45 });
  const dark = mat({ color: '#6d746d', roughness: 0.5 });
  fan.add(mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.035, 40), white, { at: [0, 0.018, 0] }));
  fan.add(mesh(new THREE.CylinderGeometry(0.018, 0.022, 1.05, 16), white, { at: [0, 0.54, 0] }));
  const head = new THREE.Group();
  head.position.y = 1.15;
  const motor = mesh(new THREE.CapsuleGeometry(0.075, 0.12, 6, 20), white, { at: [0, 0, -0.12] });
  motor.rotation.x = Math.PI / 2;
  head.add(motor);
  for (const z of [-0.05, 0.09]) head.add(mesh(new THREE.TorusGeometry(0.3, 0.009, 8, 56), white, { at: [0, 0, z] }));
  const spoke = new THREE.CylinderGeometry(0.0028, 0.0028, 0.3, 5);
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2;
    const s = mesh(spoke, white, { cast: false, at: [Math.cos(a) * 0.15, Math.sin(a) * 0.15, 0.09] });
    s.rotation.z = a - Math.PI / 2;
    head.add(s);
  }
  const blades = new THREE.Group();
  const shape = new THREE.Shape().moveTo(0.02, 0.03).bezierCurveTo(0.12, 0.17, 0.25, 0.15, 0.27, 0.05).bezierCurveTo(0.27, -0.05, 0.13, -0.03, 0.02, -0.02);
  const bladeGeo = new THREE.ShapeGeometry(shape, 12);
  const bladeMat = mat({ color: COLORS.accent, side: THREE.DoubleSide, roughness: 0.5 });
  for (let i = 0; i < 4; i++) {
    const holder = new THREE.Group();
    const b = mesh(bladeGeo, bladeMat);
    b.rotation.x = 0.35;
    holder.rotation.z = (i * Math.PI) / 2;
    holder.add(b);
    blades.add(holder);
  }
  blades.add(mesh(new THREE.SphereGeometry(0.045, 20, 14), dark, { at: [0, 0, 0.03] }));
  head.add(blades);
  head.rotation.y = sign * (Math.PI / 2 - 0.35); // face across the room, turned slightly to the player
  fan.add(head);
  fan.position.set(-sign * 2.15, 0, -1.9);
  fan.userData = { blades, sign, speed: 0 };
  return fan;
}

function makePlant() {
  const plant = new THREE.Group();
  plant.add(mesh(new THREE.CylinderGeometry(0.26, 0.19, 0.42, 36), mat({ color: COLORS.white, roughness: 0.6 }), { at: [0, 0.21, 0] }));
  const soil = mesh(new THREE.CircleGeometry(0.24, 30), mat({ color: '#3d2e23' }), { at: [0, 0.4, 0] });
  soil.rotation.x = -Math.PI / 2;
  plant.add(soil);
  const greens = ['#3f5f43', '#4d7150', '#35523c'].map((color) => mat({ color, side: THREE.DoubleSide, roughness: 0.55 }));
  for (let i = 0; i < 15; i++) {
    const len = 0.85 + rand() * 0.75;
    const geo = new THREE.PlaneGeometry(0.17, len, 4, 14);
    const p = geo.attributes.position;
    const bend = 0.25 + rand() * 0.55;
    for (let k = 0; k < p.count; k++) {
      const u = p.getY(k) / len + 0.5;
      const x = p.getX(k) * Math.sin(Math.PI * Math.min(1, u * 0.93 + 0.05)) ** 0.7;
      p.setXYZ(k, x, u * len * (1 - bend * u * 0.35), u * u * bend * len + Math.abs(x) * 0.5);
    }
    geo.computeVertexNormals();
    const leaf = mesh(geo, greens[i % 3], { at: [0, 0.38, 0] });
    leaf.rotation.y = i * 2.4 + rand() * 0.4;
    plant.add(leaf);
  }
  return plant;
}

// Unlocked by total baskets, over all runs.
export const PAPERS = [
  { name: 'Notepad', at: 0, color: COLORS.paper },
  {
    name: 'Newspaper',
    at: 15,
    paint(g) {
      g.fillStyle = '#e4dfd0';
      g.fillRect(0, 0, 256, 256);
      g.fillStyle = '#3b3a37';
      for (let c = 0; c < 4; c++) {
        g.fillRect(c * 64 + 5, 6, 54, 12);
        for (let y = 26; y < 250; y += 8) g.fillRect(c * 64 + 5, y, 34 + ((y * 7 + c * 31) % 20), 3);
      }
    },
  },
  {
    name: 'Blueprint',
    at: 40,
    paint(g) {
      g.fillStyle = '#2c5c93';
      g.fillRect(0, 0, 256, 256);
      g.strokeStyle = '#c4dcf2';
      for (let i = 0; i <= 256; i += 16) {
        g.lineWidth = i % 64 ? 0.8 : 2.4;
        g.beginPath();
        g.moveTo(i, 0); g.lineTo(i, 256);
        g.moveTo(0, i); g.lineTo(256, i);
        g.stroke();
      }
    },
  },
  { name: 'Gold leaf', at: 90, color: '#eab62f', roughness: 0.28, metalness: 0.35 },
];

// The light changes as a run goes on. from: baskets in this run.
const HOURS = [
  { from: 0, sun: '#ffe6c2', sunPower: 3.4, sky: '#f4f7ff', skyPower: 2.1 },
  { from: 6, sun: '#ffb066', sunPower: 3.6, sky: '#ffe3cb', skyPower: 1.5 },
  { from: 12, sun: '#ff8a5c', sunPower: 2.3, sky: '#d6cdf0', skyPower: 1.8 },
  { from: 18, sun: '#a9c2ff', sunPower: 1.5, sky: '#9db2e6', skyPower: 1.6 },
];

export class Scene {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    Object.assign(this.renderer, { toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.02 });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(COLORS.wall);
    this.camera = new THREE.PerspectiveCamera(42, 1, 0.1, 40);
    this.push = 0;
    this.wobble = { angle: 0, speed: 0, axis: 0 };
    this.litter = [];
    this.#room();
    this.#light();

    this.bin = makeBin();
    this.bin.position.z = -2;
    this.fans = [makeFan(1), makeFan(-1)];
    this.scene.add(this.bin, ...this.fans);
    this.paperGeo = paperGeometry();
    this.paperMat = mat({ color: COLORS.paper, roughness: 0.95, flatShading: true });
    this.paper = mesh(this.paperGeo, this.paperMat);
    this.paper.visible = false;
    this.scene.add(this.paper);
    this.#dust();
    this.setNumber(0);
  }

  #room() {
    const floor = mesh(new THREE.PlaneGeometry(30, 18), mat({ map: floorTexture(), roughness: 0.62 }), { cast: false, at: [0, 0, -2] });
    floor.rotation.x = -Math.PI / 2;
    const wall = mesh(new THREE.PlaneGeometry(30, 9), mat({ color: COLORS.wall, roughness: 0.96 }), { cast: false, at: [0, 4.5, -WALL] });
    const skirting = mesh(new THREE.BoxGeometry(30, 0.14, 0.035), mat({ color: COLORS.white }), { at: [0, 0.07, -WALL + 0.02] });
    const plant = makePlant();
    plant.position.set(3.7, 0, -5.9);
    this.scene.add(floor, wall, skirting, plant);

    // The run of baskets is painted on the wall, large enough to read mid-throw.
    this.numberCanvas = Object.assign(document.createElement('canvas'), { width: 1024, height: 640 });
    this.numberMap = new THREE.CanvasTexture(this.numberCanvas);
    this.numberMap.anisotropy = 8;
    this.number = mesh(new THREE.PlaneGeometry(4.4, 2.75), mat({ color: COLORS.mural, alphaMap: this.numberMap, transparent: true, roughness: 0.96 }), {
      cast: false,
      at: [0, 2.05, -WALL + 0.01],
    });
    this.scene.add(this.number);
  }

  #light() {
    this.sky = new THREE.HemisphereLight('#f4f7ff', '#cbb79c', 2.1);
    this.scene.add(this.sky);
    const sun = new THREE.DirectionalLight('#ffe6c2', 3.4);
    sun.position.set(-6.5, 6.2, 2.5);
    sun.target.position.set(0.6, 0.4, -3.8);
    sun.castShadow = true;
    sun.shadow.mapSize.set(4096, 4096);
    Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 8, bottom: -8, near: 0.5, far: 24 });
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.02;
    sun.shadow.radius = 4;
    this.sun = sun;
    this.scene.add(sun, sun.target);

    // An unseen window between the sun and the room gives the patch of daylight.
    const board = new THREE.Shape([[-14, -14], [14, -14], [14, 14], [-14, 14]].map(([x, y]) => new THREE.Vector2(x, y)));
    for (let c = 0; c < 4; c++) {
      for (let r = 0; r < 2; r++) {
        const x = -3.3 + c * 1.65, y = -1.75 + r * 1.75;
        board.holes.push(new THREE.Path([[x, y], [x + 1.55, y], [x + 1.55, y + 1.65], [x, y + 1.65]].map(([a, b]) => new THREE.Vector2(a, b))));
      }
    }
    const window = new THREE.Mesh(new THREE.ShapeGeometry(board), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide }));
    window.castShadow = true;
    window.position.lerpVectors(sun.position, sun.target.position, 0.18);
    window.lookAt(sun.position);
    this.scene.add(window);
  }

  // Specks carried by the wind.
  #dust() {
    const n = 90;
    const at = new Float32Array(n * 3).map((_, i) => [(rand() - 0.5) * 7, rand() * 2.4, -rand() * 5.5][i % 3]);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(at, 3));
    this.dust = new THREE.Points(geo, new THREE.PointsMaterial({ color: '#fffaf0', size: 0.022, transparent: true, opacity: 0.8, depthWrite: false }));
    this.scene.add(this.dust);
  }

  setNumber(n) {
    if (n === this.shown) return;
    if (n > (this.shown ?? 0)) this.pop = 1;
    this.shown = n;
    const g = this.numberCanvas.getContext('2d');
    g.fillStyle = '#000';
    g.fillRect(0, 0, 1024, 640);
    g.fillStyle = '#fff';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `700 640px Outfit, ui-sans-serif, system-ui, sans-serif`;
    g.fillText(n, 512, 350);
    this.numberMap.needsUpdate = true;
  }

  setPaper(index) {
    const { color = '#ffffff', paint, roughness = 0.95, metalness = 0 } = PAPERS[index];
    this.paperMat = mat({ color, roughness, metalness, flatShading: true, map: paint ? texture(256, 256, paint) : null });
    this.paper.material = this.paperMat;
  }

  hitBin(strength) {
    this.wobble.speed += strength;
    this.wobble.axis = Math.random() * Math.PI;
  }

  // A miss leaves its paper on the floor.
  leave(ball) {
    const m = mesh(this.paperGeo, this.paperMat, { at: [ball.x, BALL, -ball.z] });
    m.rotation.set(ball.spin, ball.spin * 0.7, 0);
    this.scene.add(m);
    this.litter.push(m);
    if (this.litter.length > 14) this.scene.remove(this.litter.shift());
  }

  sweep() {
    this.scene.remove(...this.litter);
    this.litter = [];
  }

  // shift: how far right of centre to draw the room, as a share of the width.
  draw(game, held, dt, shift = 0) {
    const { canvas, renderer, camera } = this;
    const w = canvas.clientWidth, h = canvas.clientHeight;
    const dpr = Math.min(devicePixelRatio, 2);
    if (this.w !== w || this.h !== h || this.dpr !== dpr) {
      Object.assign(this, { w, h, dpr });
      renderer.setPixelRatio(dpr);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      // Keep the throwing area in view on narrow windows.
      camera.fov = Math.min(75, (2 * Math.atan(Math.max(0.384, 0.6 / camera.aspect)) * 180) / Math.PI);
      camera.updateProjectionMatrix();
    }
    if (shift !== this.shift || this.shiftW !== w) {
      Object.assign(this, { shift, shiftW: w });
      if (shift) camera.setViewOffset(w, h, -w * shift, 0, w, h);
      else camera.clearViewOffset();
    }
    const ease = (rate) => 1 - Math.exp(-dt * rate);

    const hour = HOURS.findLast((o) => game.baskets >= o.from);
    this.sun.color.lerp(new THREE.Color(hour.sun), ease(0.8));
    this.sky.color.lerp(new THREE.Color(hour.sky), ease(0.8));
    this.sun.intensity += (hour.sunPower - this.sun.intensity) * ease(0.8);
    this.sky.intensity += (hour.skyPower - this.sky.intensity) * ease(0.8);

    const { bin } = this;
    bin.position.x += (game.bin.x - bin.position.x) * ease(9);
    bin.position.z += (-game.bin.z - bin.position.z) * ease(9);
    const wb = this.wobble;
    wb.speed += (-wb.angle * 260 - wb.speed * 9) * dt;
    wb.angle += wb.speed * dt;
    bin.rotation.set(wb.angle * Math.cos(wb.axis), 0, wb.angle * Math.sin(wb.axis));

    for (const { userData: f } of this.fans) {
      const target = Math.sign(game.wind) === f.sign ? 6 + Math.abs(game.wind) * 5 : 0;
      f.speed += (target - f.speed) * ease(1.8);
      f.blades.rotation.z -= f.speed * dt;
    }
    const at = this.dust.geometry.attributes.position;
    for (let i = 0; i < at.count && !calm.matches; i++) {
      let x = at.getX(i) + (game.wind * 0.4 + 0.02) * dt * (0.6 + (i % 7) / 8);
      if (Math.abs(x) > 3.5) x = -Math.sign(x) * 3.5;
      at.setX(i, x);
      at.setY(i, (at.getY(i) - 0.03 * dt + 2.4) % 2.4);
    }
    at.needsUpdate = true;

    const b = game.ball ?? held;
    this.paper.visible = Boolean(b);
    if (b) {
      this.paper.position.set(b.x, b.y, -(b.z ?? 0));
      this.paper.rotation.set(-(b.spin ?? 0), (b.spin ?? 0) * 0.6, 0.3);
    }

    this.pop = Math.max(0, (this.pop ?? 0) - dt * 1.6);
    this.number.scale.setScalar(1 + 0.09 * Math.sin(this.pop * Math.PI));
    this.number.material.color.set(COLORS.mural).lerp(new THREE.Color(COLORS.accent), Math.min(1, this.pop * 1.3));

    // The camera leans in a little to follow the throw.
    const follow = game.ball && !calm.matches ? Math.min(1, game.ball.z / game.bin.z) : 0;
    this.push += (follow - this.push) * ease(3);
    camera.position.set(this.push * game.bin.x * 0.25, 1.65 - this.push * 0.08, 2 - this.push * 0.7);
    camera.lookAt(this.push * game.bin.x * 0.35, 0.8, -3.2);
    renderer.render(this.scene, camera);
  }
}
