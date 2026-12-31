import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';
import { bin as binOf } from './bins.js';
import { paper } from './papers.js';
import { power } from './powers.js';
import { SHAPES } from './toss-shapes.js';
import { tile, wall } from './walls.js';
import { ROOMS } from './rooms.js';
import { BALL, BIN, WALL } from './toss-game.js';

// Everything you see in Air Toss. All shapes and textures are made in code.
// The game's z points away from the player; three.js looks down negative z.
const COLORS = { floor: '#b98f63', bin: '#2f3431', accent: '#e4572e', paper: '#fbf8f0', white: '#f1efe8' };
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
let crumpled = null;
function paperGeometry() {
  if (crumpled) return crumpled;
  const geo = new THREE.IcosahedronGeometry(BALL, 4);
  // Folds spread evenly around the ball, so it stays roughly round.
  const folds = Array.from({ length: 26 }, (_, i) => {
    const y = 1 - (2 * i) / 25, a = i * 2.4 + rand() * 0.5;
    return { n: new THREE.Vector3(Math.cos(a) * Math.sqrt(1 - y * y), y, Math.sin(a) * Math.sqrt(1 - y * y)), d: 0.68 + rand() * 0.14, k: 0.6 + rand() * 0.4 };
  });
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
  return (crumpled = geo);
}

function ballGeometry({ shape }) {
  return shape ? (SHAPES[shape].made ??= SHAPES[shape].make()) : paperGeometry();
}

// spec: one of those in bins.js. The outside is only for show: every bin catches the same.
function makeBin({ color = '#ffffff', rim, wire, paint, brim, handles, glow, roughness = 0.5, metalness = 0 }) {
  const bin = new THREE.Group();
  const finish = { roughness, metalness };
  const mesh64 = wire && texture(64, 64, (g) => {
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
    mat({ color, side: THREE.DoubleSide, ...finish, ...(wire && { alphaMap: mesh64, alphaTest: 0.4 }), ...(paint && { map: texture(1024, 256, paint) }) }),
    { at: [0, BIN.height / 2, 0] },
  );
  // A shadow made from the mesh itself flickers, so a plain stand-in casts it.
  side.castShadow = false;
  const shade = mesh(new THREE.CylinderGeometry(BIN.radius, BIN.base, BIN.height, 24, 1, true),
    new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide }),
    { at: [0, BIN.height / 2, 0], receive: false });
  const hoop = (r, y, tube, color) => {
    const m = mesh(new THREE.TorusGeometry(r, tube, 12, 64), mat({ color, roughness: Math.min(roughness, 0.5), metalness }), { at: [0, y, 0] });
    m.rotation.x = Math.PI / 2;
    return m;
  };
  const disc = (r, y, material) => {
    const m = mesh(new THREE.CircleGeometry(r, 40), material, { at: [0, y, 0] });
    m.rotation.x = -Math.PI / 2;
    return m;
  };
  bin.add(side, shade, disc(BIN.base, 0.012, mat({ color: wire ? color : '#3a352f' })), hoop(BIN.radius, BIN.height, wire ? 0.014 : 0.018, rim), hoop(BIN.base, 0.014, 0.014, wire ? color : rim));
  if (brim) {
    const m = mesh(new THREE.RingGeometry(BIN.radius, BIN.radius + 0.12, 48), mat({ color: rim, side: THREE.DoubleSide, ...finish }), { at: [0, BIN.height, 0] });
    m.rotation.x = -Math.PI / 2;
    bin.add(m, hoop(BIN.radius + 0.12, BIN.height, 0.009, rim));
  }
  if (handles) {
    for (const s of [-1, 1]) {
      const m = mesh(new THREE.TorusGeometry(0.062, 0.013, 10, 32), mat({ color: rim, ...finish }), { at: [s * (BIN.radius + 0.03), BIN.height - 0.12, 0] });
      bin.add(m);
    }
  }
  if (glow) {
    const m = disc(BIN.base + 0.055, 0.47, mat({ color: glow, emissive: new THREE.Color(glow), emissiveIntensity: 0.8 }));
    m.castShadow = false;
    bin.add(m);
  }
  return bin;
}

// A round paper tag on a thread, with the power-up drawn on it.
const TAG_SIZE = 0.15;
function makeTag() {
  const tag = new THREE.Group();
  const canvas = Object.assign(document.createElement('canvas'), { width: 256, height: 256 });
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const disc = mesh(new THREE.CircleGeometry(TAG_SIZE, 48), mat({ map, side: THREE.DoubleSide, roughness: 0.9 }), { receive: false });
  const thread = mesh(new THREE.CylinderGeometry(0.003, 0.003, 3, 6), mat({ color: '#6b6455' }), { cast: false, at: [0, TAG_SIZE + 1.49, 0] });
  tag.add(disc, thread);
  tag.userData.show = (id) => {
    const { color, icon } = power(id);
    const g = canvas.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = COLORS.paper;
    g.fillRect(0, 0, 256, 256);
    g.fillStyle = color;
    g.beginPath();
    g.arc(128, 128, 110, 0, 7);
    g.fill();
    g.translate(56, 56);
    g.scale(6, 6);
    Object.assign(g, { strokeStyle: COLORS.paper, lineWidth: 2.1, lineCap: 'round', lineJoin: 'round' });
    g.stroke(new Path2D(icon));
    map.needsUpdate = true;
  };
  tag.visible = false;
  return tag;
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

const box = (w, h, d, material, at) => mesh(new THREE.BoxGeometry(w, h, d), material, { at });

function makeDesk() {
  const [top, unit] = ROOMS[0].solids;
  const wood = mat({ color: '#8a5f3c', roughness: 0.6 });
  const metal = mat({ color: COLORS.bin, roughness: 0.5 });
  const desk = new THREE.Group();
  desk.add(box(top.w * 2, top.h * 2, top.d * 2, wood, [top.x, top.y, -top.z]));
  // The drawer unit is a shell, so the open drawer reads as pulled out of it.
  desk.add(box(unit.w * 2, unit.h * 2, unit.d * 2 - 0.02, mat({ color: '#6d482b' }), [unit.x, unit.y, -unit.z - 0.01]));
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    desk.add(box(0.04, 0.72, 0.04, metal, [top.x + x * (top.w - 0.05), 0.36, -top.z + z * (top.d - 0.05)]));
  }
  let y = top.y + top.h;
  for (const [w, h, color, turn] of [[0.3, 0.045, '#3f5f43', 0.1], [0.27, 0.035, '#d9c9a3', -0.12], [0.25, 0.05, '#b98f63', 0.3]]) {
    const book = box(w, h, 0.21, mat({ color }), [1.42, y + h / 2, -4.92]);
    book.rotation.y = turn;
    desk.add(book);
    y += h;
  }
  return desk;
}

// The office furniture: desk, printer, screen and filing cabinet.
function makeOffice() {
  const [top, printer, screen, cabinet] = ROOMS[1].solids;
  const g = new THREE.Group();
  const metal = mat({ color: '#3b4247', roughness: 0.5 });
  const solid = (s, options) => box(s.w * 2, s.h * 2, s.d * 2, mat(options), [s.x, s.y, -s.z]);
  g.add(solid(top, { color: '#d8d3c6', roughness: 0.5 }));
  for (const x of [-1, 1]) g.add(box(0.05, 0.72, top.d * 2 - 0.08, metal, [top.x + x * (top.w - 0.06), 0.36, -top.z]));
  g.add(solid(printer, { color: '#e4e2da', roughness: 0.45 }));
  g.add(box(printer.w * 2 - 0.08, 0.05, 0.01, metal, [printer.x, printer.y + 0.02, -printer.z + printer.d + 0.003]));
  g.add(box(0.05, 0.012, 0.012, mat({ color: '#7be0a0', emissive: '#3ddc84', emissiveIntensity: 1.2 }), [printer.x + 0.16, printer.y + 0.1, -printer.z + printer.d + 0.004]));

  g.add(solid(screen, { color: '#23282c', roughness: 0.4 }));
  g.add(box(0.05, 0.16, 0.04, metal, [screen.x, 0.84, -screen.z]), box(0.22, 0.012, 0.15, metal, [screen.x, 0.776, -screen.z]));
  // Someone left a spreadsheet open.
  const sheet = texture(512, 320, (c, w, h) => {
    c.fillStyle = '#eaf2ee';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#2f7d5b';
    c.fillRect(0, 0, w, 34);
    for (let y = 0; y < 11; y++) for (let x = 0; x < 7; x++) {
      c.fillStyle = x && (x * 5 + y * 3) % 11 === 0 ? '#e9a08c' : '#c3d2ca';
      c.fillRect(12 + x * 71, 48 + y * 24, x ? 30 + ((x * 13 + y * 7) % 30) : 58, 11);
    }
  });
  const glow = mesh(new THREE.PlaneGeometry(screen.w * 2 - 0.03, screen.h * 2 - 0.03), new THREE.MeshBasicMaterial({ map: sheet, color: '#cfd8d6' }), { cast: false, at: [screen.x, screen.y, -screen.z + screen.d + 0.002] });
  const light = new THREE.PointLight('#bfe0ff', 1.1, 2.6, 1.6);
  light.position.set(screen.x, screen.y, -screen.z + 0.45);
  g.add(glow, light);

  g.add(solid(cabinet, { color: '#5f7a74', roughness: 0.5 }));
  for (let i = 0; i < 3; i++) {
    const y = 0.2 + i * 0.35, front = -cabinet.z + cabinet.d;
    g.add(box(cabinet.w * 2 - 0.05, 0.32, 0.012, mat({ color: '#6b8982', roughness: 0.45 }), [cabinet.x, y, front + 0.006]));
    g.add(box(0.14, 0.02, 0.025, metal, [cabinet.x, y + 0.08, front + 0.025]));
  }

  // A pool of warm light over the bin, as from a ceiling lamp out of view.
  const lamp = new THREE.PointLight('#ffce94', 14, 9, 1.7);
  lamp.position.set(0, 3.3, -3.3);
  g.add(lamp);

  for (const x of [-4.35, 4.35]) {
    const w = 3.3, h = 2.5, y = 2.25;
    g.add(mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: cityTexture() }), { cast: false, at: [x, y, -WALL + 0.012] }));
    const frame = mat({ color: '#2c3236', roughness: 0.5 });
    for (const k of [-1, 0, 1]) g.add(box(0.06, h + 0.06, 0.05, frame, [x + (k * w) / 2, y, -WALL + 0.03]));
    for (const k of [-1, 1]) g.add(box(w + 0.06, 0.06, 0.05, frame, [x, y + (k * h) / 2, -WALL + 0.03]));
  }
  return g;
}

// The city outside at night, with a few people still at work.
function cityTexture() {
  return texture(1024, 776, (g, w, h) => {
    const sky = g.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#0f1830');
    sky.addColorStop(1, '#3a4a72');
    g.fillStyle = sky;
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#dfe6f5';
    for (let i = 0; i < 40; i++) g.fillRect(rand() * w, rand() * h * 0.4, 2, 2);
    for (const [low, high, color, lit] of [[0.42, 0.66, '#27345a', 0.2], [0.22, 0.52, '#18213d', 0.34]]) {
      for (let x = -20; x < w;) {
        const bw = 70 + rand() * 90, bh = h * (low + rand() * (high - low));
        g.fillStyle = color;
        g.fillRect(x, h - bh, bw, bh);
        for (let y = h - bh + 14; y < h; y += 24) {
          for (let k = x + 10; k < x + bw - 14; k += 19) {
            if (rand() > lit) continue;
            g.fillStyle = rand() < 0.8 ? '#f2c879' : '#b9d4f0';
            g.fillRect(k, y, 9, 13);
          }
        }
        x += bw + rand() * 14;
      }
    }
  });
}

function carpetTexture() {
  return texture(512, 512, (g) => {
    for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) {
      const l = (x + y) % 2 ? 37 : 34;
      g.fillStyle = `hsl(205 12% ${l}%)`;
      g.fillRect(x * 256, y * 256, 256, 256);
      for (let i = 0; i < 2600; i++) {
        g.fillStyle = `hsl(205 12% ${l + rand() * 12 - 6}% / 0.6)`;
        const a = rand() * 250, b = rand() * 254;
        (x + y) % 2 ? g.fillRect(x * 256 + a, y * 256 + b, 6, 2) : g.fillRect(x * 256 + b, y * 256 + a, 2, 6);
      }
    }
  }, [15, 9]);
}

function concreteTexture() {
  return texture(1024, 1024, (g) => {
    g.fillStyle = '#a9a69e';
    g.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 5200; i++) {
      g.fillStyle = `hsl(40 5% ${56 + rand() * 18}% / 0.35)`;
      g.fillRect(rand() * 1024, rand() * 1024, 2 + rand() * 4, 2 + rand() * 4);
    }
    for (let i = 0; i < 5; i++) {
      const x = rand() * 1024, y = rand() * 1024, r = 40 + rand() * 70;
      const stain = g.createRadialGradient(x, y, 0, x, y, r);
      stain.addColorStop(0, 'rgb(70 66 60 / 0.28)');
      stain.addColorStop(1, 'rgb(70 66 60 / 0)');
      g.fillStyle = stain;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    g.fillStyle = 'rgb(80 76 70 / 0.5)';
    g.fillRect(0, 0, 1024, 5);
    g.fillRect(0, 0, 5, 1024);
  }, [7, 4]);
}

// A workbench, a pegboard of tools and the pole and board of the hoop.
function makeGarage() {
  const g = new THREE.Group();
  const [bench, board] = ROOMS[2].solids;
  const wood = mat({ color: '#b98a58', roughness: 0.75 }), steel = mat({ color: '#6a7478', roughness: 0.4 }), dark = mat({ color: COLORS.bin });
  g.add(box(bench.w * 2, bench.h * 2, bench.d * 2, wood, [bench.x, bench.y, -bench.z]));
  for (const x of [-1, 1]) for (const z of [-1, 1]) g.add(box(0.06, 0.72, 0.06, steel, [bench.x + x * (bench.w - 0.05), 0.36, -bench.z + z * (bench.d - 0.05)]));
  g.add(box(bench.w * 2 - 0.1, 0.03, bench.d * 2 - 0.1, wood, [bench.x, 0.2, -bench.z]));
  for (const [x, w, h, color] of [[-0.45, 0.34, 0.26, '#8d6a4a'], [0.05, 0.28, 0.2, '#4c6a7d'], [0.42, 0.3, 0.3, '#8d6a4a']]) g.add(box(w, h, 0.34, mat({ color, roughness: 0.95 }), [bench.x + x, 0.215 + h / 2, -bench.z]));
  // Tools hang flat on the wall, out of the way of every throw.
  const wall = -WALL + 0.03;
  const pegs = texture(256, 128, (c) => {
    c.fillStyle = '#c9a777';
    c.fillRect(0, 0, 256, 128);
    c.fillStyle = '#8a6b44';
    for (let y = 8; y < 128; y += 16) for (let x = 8; x < 256; x += 16) c.fillRect(x - 1.5, y - 1.5, 3, 3);
  });
  g.add(mesh(new THREE.BoxGeometry(1.7, 0.85, 0.03), mat({ map: pegs }), { at: [3.2, 1.55, wall] }));
  const hang = (part, x, y, turn = 0) => {
    part.position.set(3.2 + x, 1.55 + y, wall + 0.035);
    part.rotation.z = turn;
    g.add(part);
  };
  const tool = (head, w, h, grip) => {
    const t = new THREE.Group();
    t.add(box(0.035, 0.34, 0.02, mat({ color: grip }), [0, -0.08, 0]), box(w, h, 0.025, steel, [0, 0.12, 0]));
    if (head) t.add(head);
    return t;
  };
  hang(tool(null, 0.18, 0.06, '#9a5a30'), -0.6, 0.08);
  hang(tool(null, 0.03, 0.24, '#c23b34'), -0.3, 0.02);
  hang(tool(null, 0.05, 0.2, '#2f5d62'), -0.08, 0.02, 0.05);
  const loop = mesh(new THREE.TorusGeometry(0.13, 0.018, 10, 36), mat({ color: '#d9622b' }));
  hang(loop, 0.24, 0.08);
  hang(tool(null, 0.24, 0.04, '#e3a92b'), 0.6, 0.05, -0.04);

  const sheet = texture(512, 368, (c) => {
    c.fillStyle = '#f6f3ea';
    c.fillRect(0, 0, 512, 368);
    c.strokeStyle = COLORS.accent;
    c.lineWidth = 16;
    c.strokeRect(12, 12, 488, 344);
    c.strokeRect(166, 128, 180, 140);
    c.fillStyle = COLORS.accent;
    c.beginPath();
    c.arc(256, 198, 26, 0, 7);
    c.fill();
  });
  const face = mesh(new THREE.BoxGeometry(board.w * 2, board.h * 2, board.d * 2), mat({ map: sheet, roughness: 0.5 }), { at: [board.x, board.y, -board.z] });
  const pole = mesh(new THREE.CylinderGeometry(0.03, 0.035, 2.1, 18), dark, { at: [board.x, 1.05, -board.z - 0.3] });
  const arm = box(0.05, 0.05, 0.32, dark, [board.x, 2.08, -board.z - 0.16]);
  const foot = box(0.62, 0.12, 0.46, dark, [board.x, 0.06, -board.z - 0.3]);
  g.add(face, pole, arm, foot, box(0.1, 0.03, 0.06, dark, [board.x, 1.845, -board.z + 0.035]));
  return g;
}

function makeBookcase() {
  const s = ROOMS[0].solids[2];
  const wood = mat({ color: '#a8784d', roughness: 0.65 });
  const shelf = new THREE.Group();
  shelf.position.set(s.x, 0, -s.z);
  for (const x of [-1, 1]) shelf.add(box(0.03, s.h * 2, s.d * 2, wood, [x * (s.w - 0.015), s.h, 0]));
  for (const y of [0.05, 0.46, 0.87, 1.285]) shelf.add(box(s.w * 2 - 0.06, 0.03, s.d * 2, wood, [0, y, 0]));
  shelf.add(box(s.w * 2 - 0.06, s.h * 2 - 0.02, 0.012, mat({ color: '#7c5434' }), [0, s.h, -s.d + 0.01]));
  const spines = ['#3f5f43', '#d9c9a3', '#7a3b2c', '#41566b', '#e8e2d2', '#b98f63'].map((color) => mat({ color }));
  for (const y of [0.065, 0.475, 0.885]) {
    let x = -s.w + 0.05;
    const end = s.w - 0.12 - rand() * 0.3;
    while (x < end) {
      const w = 0.03 + rand() * 0.035, h = 0.22 + rand() * 0.1;
      shelf.add(box(w - 0.003, h, 0.2, spines[Math.floor(rand() * 6)], [x + w / 2, y + h / 2, 0.02]));
      x += w;
    }
  }
  return shelf;
}

// An open container: a tube you can see into, with a bottom.
function cup(top, bottom, height, material, sides = 40) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(top, bottom, height, sides, 1, true), material, { at: [0, height / 2, 0] }));
  const base = mesh(new THREE.CircleGeometry(bottom, sides), material, { at: [0, 0.006, 0] });
  base.rotation.x = -Math.PI / 2;
  g.add(base);
  return g;
}
const ring = (r, tube, material, y) => {
  const m = mesh(new THREE.TorusGeometry(r, tube, 10, 48), material, { at: [0, y, 0] });
  m.rotation.x = Math.PI / 2;
  return m;
};
const both = (options) => mat({ side: THREE.DoubleSide, ...options });
// An open box: four sides and a bottom.
function tray(w, h, d, wall, material) {
  const g = new THREE.Group();
  g.add(box(w, wall, d, material, [0, wall / 2, 0]));
  for (const k of [-1, 1]) {
    g.add(box(w, h, wall, material, [0, h / 2, (k * (d - wall)) / 2]));
    g.add(box(wall, h, d - wall * 2, material, [(k * (w - wall)) / 2, h / 2, 0]));
  }
  return g;
}

// The hidden targets, drawn as ordinary things. Each stands on its own origin.
const THINGS = {
  boot(t) {
    const rubber = both({ color: '#d9a520', roughness: 0.35 });
    const g = cup(t.radius, t.base, t.y, rubber);
    const toe = mesh(new THREE.SphereGeometry(0.125, 28, 18), rubber, { at: [0.1, 0.075, 0.13] });
    toe.scale.set(0.95, 0.75, 1.45);
    toe.rotation.y = 0.6;
    const sole = mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.03, 30), mat({ color: '#4a3a16' }), { at: [0.035, 0.015, 0.05] });
    sole.scale.z = 1.5;
    sole.rotation.y = 0.6;
    g.add(toe, sole, ring(t.radius, 0.012, rubber, t.y));
    return g;
  },
  drawer(t) {
    const g = tray(0.44, 0.17, 0.42, 0.018, mat({ color: '#a8784d', roughness: 0.6 }));
    g.add(mesh(new THREE.SphereGeometry(0.018, 16, 12), mat({ color: '#e6c36a', roughness: 0.3 }), { at: [0, 0.09, 0.225] }));
    g.userData.floor = t.floor;
    return g;
  },
  plant: () => makePlant(),
  lamp(t) {
    const metal = mat({ color: COLORS.bin, roughness: 0.45 });
    const g = new THREE.Group();
    g.add(mesh(new THREE.CylinderGeometry(0.14, 0.15, 0.025, 36), metal, { at: [0, 0.012, 0] }));
    g.add(mesh(new THREE.CylinderGeometry(0.012, 0.012, t.floor, 12), metal, { at: [0, t.floor / 2, 0] }));
    const shade = cup(t.radius, t.base, t.y - t.floor, both({ color: '#efe4cc', roughness: 0.7, emissive: '#ffb45e', emissiveIntensity: 0 }));
    shade.position.y = t.floor;
    const bulb = new THREE.PointLight('#ffb45e', 0, 5, 1.6);
    bulb.position.y = t.y + 0.15;
    g.add(shade, bulb);
    g.userData = { shade: shade.children[0].material, bulb };
    return g;
  },
  box(t) {
    const card = mat({ color: '#c19a68', roughness: 0.95 });
    const g = tray(0.44, t.y - t.floor, 0.36, 0.01, card);
    for (const k of [-1, 1]) {
      const flap = box(0.14, 0.008, 0.35, card, [k * 0.275, t.y - t.floor - 0.035, 0]);
      flap.rotation.z = -k * 0.6;
      g.add(flap);
    }
    g.userData.floor = t.floor;
    return g;
  },
  vacuum(t) {
    const g = new THREE.Group();
    g.add(mesh(new THREE.CylinderGeometry(0.23, 0.23, 0.085, 44), mat({ color: '#e9e6dd', roughness: 0.4 }), { at: [0, 0.055, 0] }));
    g.add(mesh(new THREE.CylinderGeometry(0.235, 0.235, 0.03, 44), mat({ color: '#565c57' }), { at: [0, 0.045, 0] }));
    // Someone left a laundry basket on it.
    const basket = cup(t.radius, t.base, t.y - 0.1, both({ color: '#6fa3a8', roughness: 0.8 }));
    basket.position.y = 0.1;
    g.add(basket, ring(t.radius, 0.012, mat({ color: '#5b8d92' }), t.y));
    return g;
  },
  mug(t) {
    const glaze = both({ color: '#2f5d62', roughness: 0.3 });
    const g = cup(t.radius, t.base, t.y - t.floor, glaze);
    const handle = mesh(new THREE.TorusGeometry(0.055, 0.014, 10, 24), glaze, { at: [t.radius + 0.03, (t.y - t.floor) / 2, 0] });
    const coffee = mesh(new THREE.CircleGeometry(t.radius - 0.004, 32), mat({ color: '#3b2314', roughness: 0.25 }), { cast: false, at: [0, 0.06, 0] });
    coffee.rotation.x = -Math.PI / 2;
    g.add(handle, coffee, ring(t.radius, 0.008, glaze, t.y - t.floor));
    g.userData.floor = t.floor;
    return g;
  },

  briefcase() {
    const leather = mat({ color: '#7a4526', roughness: 0.55 });
    const g = tray(0.5, 0.15, 0.42, 0.016, leather);
    g.add(box(0.46, 0.006, 0.38, mat({ color: '#c9a36b', roughness: 0.95 }), [0, 0.022, 0]));
    const lid = tray(0.5, 0.05, 0.36, 0.014, leather);
    lid.position.set(0, 0.15, -0.225);
    lid.rotation.x = Math.PI / 2 - 0.12;
    lid.children[0].material = mat({ color: '#c9a36b', roughness: 0.95 });
    lid.position.y += 0.18;
    const brass = mat({ color: '#e6c36a', roughness: 0.3 });
    for (const x of [-0.15, 0.15]) g.add(box(0.045, 0.035, 0.01, brass, [x, 0.125, 0.214]));
    const handle = mesh(new THREE.TorusGeometry(0.055, 0.011, 10, 24, Math.PI), leather, { at: [0, 0.09, 0.213] });
    handle.rotation.x = Math.PI / 2 - 0.3;
    g.add(lid, handle);
    return g;
  },
  helmet(t) {
    const g = new THREE.Group();
    const shell = (r, material) => {
      const m = mesh(new THREE.SphereGeometry(r, 40, 20, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), material, { at: [0, t.y, 0] });
      m.scale.set(0.92, (t.y - 0.012) / r, 1.12);
      return m;
    };
    const stripes = texture(256, 32, (c) => {
      c.fillStyle = '#e4572e';
      c.fillRect(0, 0, 256, 32);
      c.fillStyle = '#f6f2e7';
      for (let x = 0; x < 256; x += 64) c.fillRect(x + 20, 0, 22, 32);
    });
    g.add(shell(0.2, both({ map: stripes, roughness: 0.35 })), shell(0.188, both({ color: '#33393d' })));
    const rim = ring(0.194, 0.008, mat({ color: '#23282b' }), t.y);
    rim.scale.set(0.92, 1.12, 1);
    g.add(rim);
    return g;
  },
  printer(t) {
    const g = tray(0.38, t.y - t.floor, 0.36, 0.012, mat({ color: '#c9c7be', roughness: 0.5 }));
    const page = mat({ color: '#fbfaf5', roughness: 0.95 });
    for (const [k, turn] of [[0, 0.05], [1, -0.08], [2, 0.02]]) {
      const p = box(0.24, 0.002, 0.3, page, [0.01 * k, 0.016 + k * 0.004, 0]);
      p.rotation.y = turn;
      g.add(p);
    }
    // The tray hangs off the desk's front edge on a bracket.
    g.add(box(0.3, 0.02, 0.1, mat({ color: '#8f918c' }), [0, -0.006, -0.12]));
    g.userData.floor = t.floor;
    return g;
  },
  cart(t) {
    const g = new THREE.Group();
    const metal = mat({ color: '#8d979c', roughness: 0.35, metalness: 0.4 });
    const canvas = tray(0.54, t.y - 0.46, 0.44, 0.014, mat({ color: '#2c5c93', roughness: 0.9 }));
    canvas.position.y = 0.46;
    g.add(canvas, box(0.5, 0.02, 0.4, metal, [0, 0.16, 0]));
    for (const x of [-0.25, 0.25]) for (const z of [-0.19, 0.19]) {
      g.add(mesh(new THREE.CylinderGeometry(0.011, 0.011, t.y - 0.08, 10), metal, { at: [x, (t.y + 0.08) / 2, z] }));
      const wheel = mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.024, 20), mat({ color: '#2b2f31' }), { at: [x, 0.045, z] });
      wheel.rotation.x = Math.PI / 2;
      g.add(wheel);
    }
    for (const z of [-0.215, 0.215]) g.add(box(0.56, 0.018, 0.018, metal, [0, t.y, z]));
    for (const x of [-0.265, 0.265]) g.add(box(0.018, 0.018, 0.44, metal, [x, t.y, 0]));
    const letter = mat({ color: '#f3ecd9' });
    for (let i = 0; i < 6; i++) {
      const l = box(0.2, 0.012, 0.12, letter, [-0.1 + 0.1 * (i % 3), 0.18 + (i % 2) * 0.014 + i * 0.004, (i % 2) * 0.12 - 0.06]);
      l.rotation.y = i * 0.7;
      g.add(l);
    }
    return g;
  },
  bowl(t) {
    const g = new THREE.Group();
    const r = 0.2, deep = t.y - t.floor + 0.02;
    const open = Math.asin(t.radius / r);
    const glass = both({ color: '#cfe9ee', transparent: true, opacity: 0.3, roughness: 0.08, depthWrite: false });
    const bowl = mesh(new THREE.SphereGeometry(r, 44, 28, 0, Math.PI * 2, open, Math.PI - open - 0.5), glass, { cast: false });
    bowl.position.y = deep - r * Math.cos(open);
    const pebbles = ['#e4a36a', '#7fa8a0', '#efe3c8'].map((color) => mat({ color, flatShading: true }));
    for (let i = 0; i < 26; i++) {
      const a = i * 2.4, out = 0.115 * Math.sqrt(i / 26);
      g.add(mesh(new THREE.IcosahedronGeometry(0.022, 0), pebbles[i % 3], { cast: false, at: [Math.cos(a) * out, 0.02, Math.sin(a) * out] }));
    }
    // A plastic castle, but no fish.
    const stone = mat({ color: '#c47f6a' });
    for (const [x, h] of [[-0.045, 0.1], [0.045, 0.13]]) {
      g.add(mesh(new THREE.CylinderGeometry(0.024, 0.027, h, 14), stone, { at: [x, 0.03 + h / 2, -0.05] }));
      g.add(mesh(new THREE.ConeGeometry(0.034, 0.05, 14), mat({ color: '#41566b' }), { at: [x, 0.055 + h, -0.05] }));
    }
    g.add(box(0.07, 0.06, 0.02, stone, [0, 0.06, -0.05]), bowl, ring(t.radius, 0.006, both({ color: '#e6f4f6', transparent: true, opacity: 0.75, roughness: 0.1 }), deep));
    g.userData.floor = t.floor - 0.02;
    return g;
  },
  tyre(t) {
    const rubber = mat({ color: '#2f3235', roughness: 0.9 });
    const g = new THREE.Group();
    for (const [i, turn] of [0, 0.4].entries()) {
      const tyre = mesh(new THREE.TorusGeometry(0.235, 0.105, 16, 48), rubber, { at: [i * 0.018, 0.115 + i * 0.23, 0] });
      tyre.rotation.set(Math.PI / 2, 0, turn);
      g.add(tyre);
      for (const y of [-0.04, 0.04]) g.add(ring(0.337, 0.007, mat({ color: '#212426' }), 0.115 + i * 0.23 + y));
    }
    g.add(ring(t.radius + 0.05, 0.006, mat({ color: '#e8e4d8' }), 0.45));
    return g;
  },
  hoop(t) {
    const g = new THREE.Group();
    g.add(ring(t.radius, 0.013, mat({ color: COLORS.accent, roughness: 0.4 }), t.y));
    const net = texture(64, 64, (c) => {
      c.strokeStyle = '#fff';
      c.lineWidth = 7;
      c.beginPath();
      for (const o of [-64, 0, 64]) {
        c.moveTo(o, 0); c.lineTo(o + 64, 64);
        c.moveTo(o + 64, 0); c.lineTo(o, 64);
      }
      c.stroke();
    }, [12, 4]);
    g.add(mesh(new THREE.CylinderGeometry(t.radius, t.base, t.y - t.floor, 32, 1, true), both({ color: '#f4f0e4', alphaMap: net, alphaTest: 0.4 }), { cast: false, at: [0, (t.y + t.floor) / 2, 0] }));
    return g;
  },
  toolbox(t) {
    const red = mat({ color: '#b3362c', roughness: 0.4 });
    const g = tray(0.44, t.y - t.floor, 0.38, 0.012, red);
    const steel = mat({ color: '#b9c0c2', roughness: 0.3, metalness: 0.4 });
    const spanner = box(0.03, 0.012, 0.3, steel, [-0.1, 0.02, 0]);
    spanner.rotation.y = 0.5;
    const lid = box(0.44, 0.012, 0.3, red, [0, t.y - t.floor + 0.13, -0.2]);
    lid.rotation.x = 1.25;
    g.add(spanner, lid, box(0.05, 0.05, 0.012, steel, [0, 0.12, 0.194]));
    g.userData.floor = t.floor;
    return g;
  },
  tin(t) {
    const h = t.y - t.floor;
    const label = texture(256, 128, (c) => {
      c.fillStyle = '#f3efe4';
      c.fillRect(0, 0, 256, 128);
      c.fillStyle = '#2f9a86';
      c.beginPath();
      c.moveTo(0, 0); c.lineTo(256, 0); c.lineTo(256, 40);
      for (let x = 256; x >= 0; x -= 8) c.lineTo(x, 46 + 22 * Math.abs(Math.sin(x * 0.075)) + (x % 5) * 3);
      c.fill();
    });
    const g = cup(t.radius, t.base, h, both({ map: label, roughness: 0.4 }));
    const paint = mesh(new THREE.CircleGeometry(t.radius - 0.004, 32), mat({ color: '#2f9a86', roughness: 0.2 }), { cast: false, at: [0, 0.05, 0] });
    paint.rotation.x = -Math.PI / 2;
    const handle = mesh(new THREE.TorusGeometry(t.radius + 0.012, 0.004, 8, 32, Math.PI), mat({ color: '#a9b0b2', metalness: 0.4 }), { at: [0, h - 0.04, 0.02] });
    handle.rotation.x = 2.4;
    g.add(paint, handle, ring(t.radius, 0.008, mat({ color: '#c4cacb', roughness: 0.3, metalness: 0.4 }), h));
    g.userData.floor = t.floor;
    return g;
  },
  truck(t) {
    const g = new THREE.Group();
    const yellow = mat({ color: '#e3a92b', roughness: 0.4 }), dark = mat({ color: '#2b2f31' });
    const bed = tray(0.46, t.y - 0.15, 0.42, 0.016, yellow);
    bed.position.y = 0.15;
    g.add(bed, box(0.76, 0.035, 0.34, dark, [0.12, 0.13, 0]));
    g.add(box(0.2, 0.2, 0.38, mat({ color: '#c2412f', roughness: 0.4 }), [0.38, 0.25, 0]), box(0.1, 0.09, 0.385, mat({ color: '#bcd6de', roughness: 0.2 }), [0.42, 0.29, 0]));
    for (const x of [-0.14, 0.38]) for (const z of [-0.2, 0.2]) {
      const wheel = mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.06, 24), dark, { at: [x, 0.085, z] });
      wheel.rotation.x = Math.PI / 2;
      const cap = mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.064, 16), yellow, { at: [x, 0.085, z] });
      cap.rotation.x = Math.PI / 2;
      g.add(wheel, cap);
    }
    return g;
  },
  pens(t) {
    const clay = both({ color: '#e0a33a', roughness: 0.4 });
    const g = cup(t.radius, t.base, t.y - t.floor, clay);
    for (const [a, color] of [[2.3, '#c23b34'], [2.9, '#2f5d62'], [3.6, '#f1efe8']]) {
      const pencil = mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.26, 6), mat({ color }), { at: [Math.cos(a) * 0.09, 0.15, -Math.abs(Math.sin(a)) * 0.07 - 0.02] });
      pencil.rotation.set(-0.12, 0, -Math.cos(a) * 0.22);
      g.add(pencil);
    }
    g.add(ring(t.radius, 0.008, clay, t.y - t.floor));
    g.userData.floor = t.floor;
    return g;
  },
};

// Unlocks a room.
function keyGeometry() {
  const s = new THREE.Shape().absarc(0, 0.055, 0.034, 0, Math.PI * 2);
  s.holes.push(new THREE.Path().absarc(0, 0.06, 0.017, 0, Math.PI * 2));
  const bar = new THREE.Shape([[-0.009, 0.026], [-0.009, -0.075], [0.009, -0.075], [0.009, -0.068], [0.033, -0.068], [0.033, -0.052], [0.018, -0.052], [0.018, -0.042], [0.028, -0.042], [0.028, -0.026], [0.009, -0.026], [0.009, 0.026]].map(([x, y]) => new THREE.Vector2(x, y)));
  return new THREE.ExtrudeGeometry([s, bar], { depth: 0.009, bevelEnabled: true, bevelSize: 0.0022, bevelThickness: 0.0022, bevelSegments: 3, curveSegments: 28 }).translate(0, 0, -0.0045);
}

function wallTexture(w, width, height) {
  const t = new THREE.CanvasTexture(tile(w, document.createElement('canvas')));
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(width / (w.size ?? 2), height / (w.size ?? 2));
  if (w.once) t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

// A roll of wallpaper with the loose end hanging down.
function rollGeometry() {
  const geo = new THREE.PlaneGeometry(0.17, 1, 1, 80);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = 0.5 - p.getY(i); // 0 inside the roll, 1 at the loose end
    const a = Math.min(u / 0.72, 1) * Math.PI * 7;
    const r = 0.012 + 0.0016 * a;
    const hang = Math.max(0, u - 0.72);
    p.setXYZ(i, p.getX(i), Math.sin(a) * r - hang * 0.42 + 0.02, Math.cos(a) * r - Math.sin(hang * 9) * 0.006);
  }
  geo.computeVertexNormals();
  return geo;
}

function ballMaterial({ color = '#ffffff', paint, light, roughness = 0.95, metalness = 0, glow, clear, shape }) {
  const { flat, painted } = SHAPES[shape] ?? { flat: true };
  const width = shape && !['donut', 'dice'].includes(shape) ? 512 : 256;
  const m = mat({ color, roughness, metalness, flatShading: Boolean(flat), vertexColors: Boolean(painted), map: paint ? texture(width, 256, paint) : null });
  if (shape === 'plane') m.side = THREE.DoubleSide;
  if (clear) Object.assign(m, { transparent: true, opacity: clear });
  if (light) Object.assign(m, { emissive: new THREE.Color('#ffffff'), emissiveMap: texture(width, 256, light), emissiveIntensity: 0.6 });
  if (glow) Object.assign(m, { emissive: new THREE.Color(glow), emissiveIntensity: 0.55 });
  return m;
}
function forget(material) {
  material.map?.dispose();
  material.emissiveMap?.dispose();
  material.dispose();
}

// Small pictures of balls or bins, for choosing one.
export function portraits({ balls = [], bins = [] }, size = 176) {
  const canvas = Object.assign(document.createElement('canvas'), { width: size, height: size });
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  const scene = new THREE.Scene();
  const sun = new THREE.DirectionalLight('#fff1dc', 3.2);
  sun.position.set(-2, 3, 3);
  scene.add(sun, new THREE.HemisphereLight('#f4f7ff', '#b3a48c', 1.9));
  const camera = new THREE.PerspectiveCamera(19, 1, 0.1, 9);
  const shoot = (thing) => {
    scene.add(thing);
    renderer.render(scene, camera);
    scene.remove(thing);
    return canvas.toDataURL();
  };
  camera.position.z = 0.5;
  const pictures = balls.map((p) => {
    const ball = new THREE.Mesh(ballGeometry(p), ballMaterial(p));
    ball.rotation.set(...(SHAPES[p.shape]?.face ?? [0.3, 0.5, 0.2]));
    const picture = shoot(ball);
    forget(ball.material);
    return picture;
  });
  if (bins.length) {
    camera.position.set(0, 1.35, 2.55);
    camera.lookAt(0, 0.3, 0);
    pictures.push(...bins.map((b) => shoot(makeBin(b))));
  }
  renderer.dispose();
  renderer.forceContextLoss();
  return pictures;
}

// The light changes as a run goes on. from: baskets in this run.
const HOURS = [
  { from: 0, sun: '#ffe6c2', sunPower: 3.4, sky: '#f4f7ff', skyPower: 2.1 },
  { from: 6, sun: '#ffb066', sunPower: 3.6, sky: '#ffe3cb', skyPower: 1.5 },
  { from: 12, sun: '#ff8a5c', sunPower: 2.3, sky: '#d6cdf0', skyPower: 1.8 },
  { from: 18, sun: '#a9c2ff', sunPower: 1.5, sky: '#9db2e6', skyPower: 1.6 },
];
// The office starts after dark and gets to dawn.
const NIGHT = [
  { from: 0, sun: '#8fb0ff', sunPower: 1.1, sky: '#93a7d6', skyPower: 1.0 },
  { from: 8, sun: '#7f9cf0', sunPower: 0.8, sky: '#7f93c9', skyPower: 0.85 },
  { from: 18, sun: '#ffab8a', sunPower: 2.4, sky: '#cdbfe4', skyPower: 1.5 },
];

const ROOM_LOOKS = {
  study: { furniture: () => [makeDesk(), makeBookcase()], floor: floorTexture, shine: 0.62 },
  office: { furniture: () => [makeOffice()], floor: carpetTexture, hours: NIGHT },
  garage: { furniture: () => [makeGarage()], floor: concreteTexture, shine: 0.8 },
};

export class Scene {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    Object.assign(this.renderer, { toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.02 });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(42, 1, 0.1, 40);
    this.push = 0;
    this.wobbles = new Map(); // by target; the bin has no id
    this.litter = [];
    this.#room();
    this.#light();

    this.bin = new THREE.Group();
    this.bin.position.z = -2;
    this.tag = makeTag();
    this.scene.add(this.tag);
    this.things = {};
    this.rooms = {};
    this.setRoom(ROOMS[0]);
    this.fans = [makeFan(1), makeFan(-1)];
    this.scene.add(this.bin, ...this.fans);
    this.spec = paper();
    this.skins = {}; // a material for each ball used so far, and the bins the same way
    this.bins = {};
    this.paperGeo = ballGeometry(this.spec);
    this.paperMat = this.skins[this.spec.id] = ballMaterial(this.spec);
    this.paper = mesh(this.paperGeo, this.paperMat);
    this.paper.visible = false;
    this.scene.add(this.paper);
    this.#dust();
    this.#prize();
    this.setWall();
    this.setBin();
    this.setNumber(0);
  }

  #room() {
    const floor = mesh(new THREE.PlaneGeometry(30, 18), mat({ roughness: 0.62 }), { cast: false, at: [0, 0, -2] });
    floor.rotation.x = -Math.PI / 2;
    this.floor = floor;
    this.wall = mesh(new THREE.PlaneGeometry(30, 9), mat({ roughness: 0.96 }), { cast: false, at: [0, 4.5, -WALL] });
    const skirting = mesh(new THREE.BoxGeometry(30, 0.14, 0.035), mat({ color: COLORS.white }), { at: [0, 0.07, -WALL + 0.02] });
    this.scene.add(floor, this.wall, skirting);

    // The run of baskets is painted on the wall, large enough to read mid-throw.
    this.numberCanvas = Object.assign(document.createElement('canvas'), { width: 1024, height: 640 });
    this.numberMap = new THREE.CanvasTexture(this.numberCanvas);
    this.numberMap.anisotropy = 8;
    this.number = mesh(new THREE.PlaneGeometry(4.4, 2.75), mat({ alphaMap: this.numberMap, transparent: true, roughness: 0.96 }), {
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

  // Furniture and targets are made the first time a room is used.
  setRoom({ id, targets }) {
    if (this.room === id) return;
    this.room = id;
    if (!this.rooms[id]) {
      const g = new THREE.Group();
      for (const t of targets) {
        const thing = THINGS[t.id](t);
        thing.position.set(t.x, thing.userData.floor ?? 0, -t.z);
        thing.userData.target = t;
        this.things[t.id] = thing;
        g.add(thing);
      }
      const { furniture, floor, shine = 0.95, hours = HOURS } = ROOM_LOOKS[id];
      g.add(...furniture());
      this.rooms[id] = { furniture: g, floor: floor(), shine, hours };
      this.scene.add(g);
    }
    for (const [key, r] of Object.entries(this.rooms)) r.furniture.visible = key === id;
    this.floor.material.map = this.rooms[id].floor;
    this.floor.material.roughness = this.rooms[id].shine;
    this.floor.material.needsUpdate = true;
    this.wobbles.clear();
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

  setPaper(id) {
    this.spec = paper(id);
    this.paperGeo = ballGeometry(this.spec);
    this.paperMat = this.skins[this.spec.id] ??= ballMaterial(this.spec);
    Object.assign(this.paper, { geometry: this.paperGeo, material: this.paperMat });
  }

  setBin(id) {
    this.bin.clear();
    const spec = binOf(id);
    this.bin.add((this.bins[spec.id] ??= makeBin(spec)));
  }

  setWall(id) {
    const w = wall(id);
    this.mural = w.mural;
    this.scene.background = new THREE.Color(w.color);
    this.wall.material.map?.dispose();
    this.wall.material.map = wallTexture(w, 30, 9);
    this.wall.material.needsUpdate = true;
  }

  // id: the target that was hit, or nothing for the bin.
  hit(id, strength) {
    this.wobbles.set(id, { angle: 0, speed: strength, axis: Math.random() * Math.PI });
    if (id === 'lamp') this.lit = 1;
  }

  // Paper stays on the floor after a miss, and in a target after a hit.
  leave(ball) {
    const m = mesh(this.paperGeo, this.paperMat, { at: [ball.x, ball.y, -ball.z] });
    if (this.spec.shape === 'plane') m.rotation.set(0, ball.spin, 0.5);
    else m.rotation.set(ball.spin, ball.spin * 0.7, 0);
    const thing = this.things[ball.inside?.id];
    if (thing && !ball.fell) {
      this.scene.updateMatrixWorld();
      for (const old of this.litter.filter((l) => l.parent === thing)) this.#bin(old);
      thing.worldToLocal(m.position);
      thing.add(m);
    } else this.scene.add(m);
    this.litter.push(m);
    if (this.litter.length > 14) this.#bin(this.litter[0]);
  }

  #bin(m) {
    m.removeFromParent();
    this.litter.splice(this.litter.indexOf(m), 1);
  }

  // The unlocked ball held up to the player, and the scraps thrown for it.
  #prize() {
    this.prize = mesh(this.paperGeo, this.paperMat, { cast: false, receive: false });
    this.prize.visible = false;
    this.camera.add(this.prize);
    this.scene.add(this.camera);
    const n = 150;
    this.scraps = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.055, 0.038), both({ roughness: 0.9 }), n);
    this.scraps.frustumCulled = false;
    this.scraps.visible = false;
    this.scrap = Array.from({ length: n }, () => ({}));
    this.scene.add(this.scraps);
  }

  // ball, wall, bin or room: what was unlocked. from: the target that was hit, if any.
  celebrate({ ball, wall: w, bin, room }, from) {
    this.prize.clear();
    this.prize.geometry = room ? (this.keyGeo ??= keyGeometry()) : ball ? ballGeometry(ball) : bin ? new THREE.BufferGeometry() : (this.rollGeo ??= rollGeometry());
    this.prize.material = room ? mat({ color: '#eab62f', roughness: 0.3, metalness: 0.35 }) : ball ? ballMaterial(ball) : bin ? mat({}) : mat({ map: wallTexture(w, 1.6, 1.6), roughness: 0.9, side: THREE.DoubleSide });
    if (bin) {
      const small = makeBin(bin);
      small.scale.setScalar(0.24);
      small.position.y = -0.075;
      this.prize.add(small);
    }
    this.show = { t: 0, leaving: 0 };
    this.prize.visible = true;
    if (calm.matches) return;
    const at = (from ? this.things[from] : this.bin).position;
    this.#scatter({ x: at.x, y: from ? this.things[from].userData.target.y : BIN.height, z: at.z });
  }

  // Takes the tag down in a puff of paper.
  popTag() {
    if (!calm.matches && !this.scraps.visible) this.#scatter(this.tag.position, 0.4);
  }

  #scatter(at, force = 1) {
    const colors = [COLORS.accent, COLORS.paper, '#eab62f', '#2f5d62', '#6f9b73'].map((c) => new THREE.Color(c));
    this.scrap.forEach((s, i) => {
      const a = Math.random() * 7, out = 0.3 + Math.random() * 1.5;
      Object.assign(s, { x: at.x, y: at.y, z: at.z, vx: Math.cos(a) * out * force, vy: (2.6 + Math.random() * 3) * force, vz: (Math.sin(a) * out + 0.6) * force, r: a, spin: 4 + Math.random() * 9 });
      this.scraps.setColorAt(i, colors[i % colors.length]);
    });
    this.scraps.instanceColor.needsUpdate = true;
    this.scraps.visible = true;
    this.fluttering = 4;
  }

  // The power-up comes down on its thread and turns a little in the wind.
  #hang({ tag, wind }, dt, ease) {
    const t = this.tag;
    if (tag && this.tagged !== tag.id) {
      t.userData.show(tag.id);
      t.position.set(tag.x, tag.y + 1.6, -tag.z);
    }
    this.tagged = tag?.id;
    t.visible = Boolean(tag);
    if (!tag) return;
    t.position.x += (tag.x - t.position.x) * ease(6);
    t.position.y += (tag.y - t.position.y) * ease(6);
    t.position.z += (-tag.z - t.position.z) * ease(6);
    this.sway = (this.sway ?? 0) + dt;
    t.rotation.set(0, calm.matches ? 0 : 0.5 * Math.sin(this.sway * 1.3), calm.matches ? 0 : 0.03 * Math.sin(this.sway * 1.9) + wind * 0.015);
  }

  putAway() {
    if (this.show) this.show.leaving ||= 1e-6;
  }

  #celebration(dt) {
    if (this.show) {
      const s = this.show;
      s.t += dt;
      if (s.leaving) s.leaving += dt * 4;
      // Springs out past its full size, then settles.
      const grow = calm.matches ? 1 : 1 - Math.exp(-6 * s.t) * Math.cos(11 * s.t);
      const size = Math.max(0, grow * (1 - s.leaving ** 2));
      const wide = Math.min(1, this.camera.aspect * 0.9);
      this.prize.scale.setScalar(2.1 * size * wide + 0.001);
      this.prize.position.set(0, 0.17 * (this.camera.fov / 42) + (calm.matches ? 0 : 0.008 * Math.sin(s.t * 2.4)), -1.35);
      const turn = calm.matches ? 0.5 : 5 * Math.exp(-2.5 * s.t);
      if (this.prize.geometry === this.rollGeo) this.prize.rotation.set(0.15, 0.4 + turn + (calm.matches ? 0 : 0.3 * Math.sin(s.t * 1.5)), 0.08);
      else if (this.prize.children.length) this.prize.rotation.set(0.45, turn + (calm.matches ? 0 : s.t * 0.8), 0.12);
      else this.prize.rotation.set(0.35, turn + (calm.matches ? 0 : s.t * 1.1), 0.2);
      if (s.leaving >= 1) {
        this.prize.visible = false;
        forget(this.prize.material);
        this.show = null;
      }
    }
    if (!this.scraps.visible) return;
    this.fluttering -= dt;
    this.scraps.visible = this.fluttering > 0;
    const m = (this.pose ??= new THREE.Object3D());
    this.scrap.forEach((s, i) => {
      s.vy -= 5 * dt;
      // Paper falls slowly once it has lost its push.
      s.vy = Math.max(s.vy, -0.9);
      if (s.y > 0.01) {
        s.x += (s.vx + Math.sin(s.r) * 0.25) * dt;
        s.y += s.vy * dt;
        s.z += s.vz * dt;
        s.r += s.spin * dt;
        s.vx *= 1 - dt;
        s.vz *= 1 - dt;
      }
      m.position.set(s.x, Math.max(0.01, s.y), Math.max(-WALL + 0.05, s.z));
      m.rotation.set(s.r, s.r * 0.7, i);
      m.scale.setScalar(Math.min(1, this.fluttering * 2));
      m.updateMatrix();
      this.scraps.setMatrixAt(i, m.matrix);
    });
    this.scraps.instanceMatrix.needsUpdate = true;
  }

  sweep() {
    for (const m of this.litter) m.removeFromParent();
    this.litter = [];
    this.lit = 0;
  }

  // How finely to draw, from pace.js.
  setDetail({ pixels, shadows }) {
    this.pixels = pixels;
    this.sun.shadow.mapSize.set(shadows, shadows);
    this.sun.shadow.map?.dispose();
    this.sun.shadow.map = null;
  }

  // shift: how far right of centre to draw the room, as a share of the width.
  draw(game, held, dt, shift = 0) {
    const { canvas, renderer, camera } = this;
    const w = canvas.clientWidth, h = canvas.clientHeight;
    const dpr = Math.min(devicePixelRatio, this.pixels);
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

    const hour = this.rooms[this.room].hours.findLast((o) => game.baskets >= o.from);
    this.sun.color.lerp(new THREE.Color(hour.sun), ease(0.8));
    this.sky.color.lerp(new THREE.Color(hour.sky), ease(0.8));
    this.sun.intensity += (hour.sunPower - this.sun.intensity) * ease(0.8);
    this.sky.intensity += (hour.skyPower - this.sky.intensity) * ease(0.8);

    const { bin } = this;
    bin.position.x += (game.bin.x - bin.position.x) * ease(9);
    bin.position.z += (-game.bin.z - bin.position.z) * ease(9);
    const size = game.bin.radius / BIN.radius;
    bin.scale.x += (size - bin.scale.x) * ease(9);
    bin.scale.z = bin.scale.x;
    this.#hang(game, dt, ease);
    for (const t of game.targets) if (t.drift) this.things[t.id].position.x = t.x;
    for (const [id, wb] of this.wobbles) {
      wb.speed += (-wb.angle * 260 - wb.speed * 9) * dt;
      wb.angle += wb.speed * dt;
      const thing = this.things[id] ?? bin;
      // The drawer slides on its rails. Everything else rocks.
      if (id === 'drawer') thing.position.z = -thing.userData.target.z - Math.abs(wb.angle) * 0.9;
      else thing.rotation.set(wb.angle * Math.cos(wb.axis), 0, wb.angle * Math.sin(wb.axis));
    }
    const { shade, bulb } = this.things.lamp.userData;
    bulb.intensity += ((this.lit ? 3 : 0) - bulb.intensity) * ease(5);
    shade.emissiveIntensity = bulb.intensity * 0.3;
    this.#celebration(dt);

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
      if (SHAPES[this.spec.shape]?.flies) this.paper.rotation.set(b.vz ? Math.atan2(b.vy, b.vz) : 0.35, b.vz ? -Math.atan2(b.vx, b.vz) : 0, 0);
      else this.paper.rotation.set(-(b.spin ?? 0), (b.spin ?? 0) * 0.6, 0.3);
    }

    this.pop = Math.max(0, (this.pop ?? 0) - dt * 1.6);
    this.number.scale.setScalar(1 + 0.09 * Math.sin(this.pop * Math.PI));
    this.number.material.color.set(this.mural).lerp(new THREE.Color(COLORS.accent), Math.min(1, this.pop * 1.3));

    // The camera leans in a little to follow the throw.
    const follow = game.ball && !calm.matches ? Math.min(1, game.ball.z / game.bin.z) : 0;
    this.push += (follow - this.push) * ease(3);
    camera.position.set(this.push * game.bin.x * 0.25, 1.65 - this.push * 0.08, 2 - this.push * 0.7);
    camera.lookAt(this.push * game.bin.x * 0.35, 0.8, -3.2);
    renderer.render(this.scene, camera);
  }
}
