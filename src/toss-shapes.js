import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';
import { BALL } from './toss-game.js';

// Shapes for balls that are not crumpled paper. All are about BALL in radius.
// flat: show each face. painted: colours come with the shape. face: how to turn
// it for its picture. flies: it points the way it is going.
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// Joins shapes of different colours into one.
function join(parts) {
  const at = [], normal = [], color = [], uv = [];
  for (const [part, paint] of parts) {
    const geo = part.index ? part.toNonIndexed() : part;
    const c = new THREE.Color(paint);
    at.push(...geo.attributes.position.array);
    normal.push(...geo.attributes.normal.array);
    uv.push(...geo.attributes.uv.array);
    for (let i = 0; i < geo.attributes.position.count; i++) color.push(c.r, c.g, c.b);
  }
  const all = new THREE.BufferGeometry();
  for (const [name, list, n] of [['position', at, 3], ['normal', normal, 3], ['color', color, 3], ['uv', uv, 2]]) all.setAttribute(name, new THREE.Float32BufferAttribute(list, n));
  return all;
}
const blob = (r, [sx, sy, sz], [x, y, z]) => new THREE.SphereGeometry(r, 24, 16).scale(sx, sy, sz).translate(x, y, z);

export const SHAPES = {
  round: { make: () => new THREE.SphereGeometry(BALL, 40, 24), face: [0.15, 0.3, 0.1] },
  tiled: { flat: true, make: () => new THREE.SphereGeometry(BALL, 18, 11), face: [0.3, 0.4, 0.2] },
  donut: { make: () => new THREE.TorusGeometry(0.048, 0.027, 20, 40), face: [-0.5, 0.35, 0] },
  gem: {
    flat: true,
    make: () => new THREE.LatheGeometry([[0, -0.076], [0.074, 0.018], [0.05, 0.05], [0, 0.05]].map(([x, y]) => new THREE.Vector2(x, y)), 8),
    face: [0.35, 0.2, 0],
  },
  star: {
    make() {
      const s = new THREE.Shape();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 ? 0.034 : 0.064, a = (i * Math.PI) / 5 + Math.PI / 2;
        i ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      return new THREE.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: true, bevelSize: 0.011, bevelThickness: 0.018, bevelSegments: 5 }).translate(0, 0, -0.006);
    },
    face: [0.1, 0.45, 0.12],
  },
  dice: {
    // A cube with rounded edges. Its picture has one face in each square of a 3 by 2 grid.
    make() {
      const geo = new THREE.BoxGeometry(0.108, 0.108, 0.108, 10, 10, 10);
      const { position: p, normal: n, uv } = geo.attributes;
      const round = 0.018, flat = 0.054 - round;
      const v = V(), core = V();
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i);
        core.copy(v).clampScalar(-flat, flat);
        const out = v.sub(core).normalize();
        n.setXYZ(i, out.x, out.y, out.z);
        p.setXYZ(i, core.x + out.x * round, core.y + out.y * round, core.z + out.z * round);
        const face = Math.floor(i / 121);
        uv.setXY(i, ((face % 3) + uv.getX(i)) / 3, 1 - (Math.floor(face / 3) + 1 - uv.getY(i)) / 2);
      }
      return geo;
    },
    face: [0.5, 0.65, 0.1],
  },
  pumpkin: {
    painted: true,
    make() {
      const body = new THREE.SphereGeometry(BALL, 60, 24);
      const p = body.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const a = Math.atan2(p.getZ(i), p.getX(i));
        const k = 1.05 - 0.07 * Math.abs(Math.sin(a * 5)) ** 0.5;
        p.setXYZ(i, p.getX(i) * k, p.getY(i) * 0.86, p.getZ(i) * k);
      }
      body.computeVertexNormals();
      const stalk = new THREE.CylinderGeometry(0.008, 0.013, 0.03, 8).rotateZ(0.25).translate(-0.003, 0.068, 0);
      // The stalk takes one plain spot of the pumpkin's own picture.
      stalk.attributes.uv.array.fill(0.02);
      return join([[body, '#ffffff'], [stalk, '#4f5f2c']]);
    },
    face: [0.12, 0.25, 0],
  },
  duck: {
    painted: true,
    make: () => join([
      [blob(0.056, [1.15, 0.78, 0.9], [-0.008, -0.022, 0]), '#f4c932'],
      [blob(0.037, [1, 1, 1], [0.028, 0.036, 0]), '#f4c932'],
      [blob(0.024, [1.1, 0.8, 0.7], [-0.068, 0.002, 0]), '#f4c932'],
      ...[-1, 1].map((s) => [blob(0.03, [1.1, 0.7, 0.35], [-0.018, -0.012, s * 0.047]), '#e5b61f']),
      [blob(0.017, [1.25, 0.42, 1], [0.069, 0.03, 0]), '#e2662b'],
      ...[-1, 1].map((s) => [blob(0.0062, [1, 1, 1], [0.052, 0.048, s * 0.021]), '#26282c']),
    ]),
    face: [0.2, -0.6, 0],
  },
  plane: {
    flat: true,
    flies: true,
    // Nose towards the bin. Two wings and the fold you hold it by.
    make() {
      const nose = [0, 0.004, -0.115], tail = 0.085;
      const faces = [
        [nose, [-0.078, 0.022, tail], [-0.009, 0.008, tail]],
        [nose, [0.009, 0.008, tail], [0.078, 0.022, tail]],
        [nose, [-0.009, 0.008, tail], [0, -0.04, tail]],
        [nose, [0, -0.04, tail], [0.009, 0.008, tail]],
      ];
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(faces.flat(2), 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(24).fill(0), 2));
      geo.computeVertexNormals();
      return geo;
    },
    face: [0.65, 0.75, 0.25],
  },
};
