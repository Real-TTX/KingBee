import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// All creature models face +Z, stand on y = 0 and use vertex colours so a
// whole creature can be drawn with one (instanced) mesh.

const tmpColor = new THREE.Color();

// Linear multipliers for the amber stripes. Ordinary sRGB tints can only
// darken the base colour, so pollen would appear orange instead of pink.
export const BEE_TINT = {
  normal: new THREE.Color(1, 1, 1),
  gold: new THREE.Color(4.5, 6, 0.6),
  pollen: new THREE.Color(1.65, 0.27, 10.5),
};

function paint(geo, color) {
  const fn = typeof color === 'function' ? color : () => color;
  const pos = geo.attributes.position;
  const arr = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    tmpColor.set(fn(pos.getX(i), pos.getY(i), pos.getZ(i)));
    arr[i * 3] = tmpColor.r;
    arr[i * 3 + 1] = tmpColor.g;
    arr[i * 3 + 2] = tmpColor.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return geo;
}

function merge(parts) {
  // Keep the sphere meshes indexed. Each shared vertex saves work on every
  // bee in the swarm and again in the shadow pass.
  for (const g of parts) {
    g.deleteAttribute('uv');
    if (!g.index) g.setIndex(Array.from({ length: g.attributes.position.count }, (_, i) => i));
  }
  const m = mergeGeometries(parts);
  m.computeBoundingSphere();
  return m;
}

const sphere = (r, ws = 14, hs = 10) => new THREE.SphereGeometry(r, ws, hs);

function eyes(z, y, spread, r, iris = '#1a1208', white = '#ffffff') {
  const parts = [];
  for (const s of [-1, 1]) {
    parts.push(paint(sphere(r, 10, 8).translate(s * spread, y, z), white));
    parts.push(paint(sphere(r * 0.68, 8, 6).translate(s * spread * 0.96, y + r * 0.15, z + r * 0.54), iris));
    parts.push(paint(sphere(r * 0.21, 6, 4).translate(s * spread * 0.96 - r * 0.19, y + r * 0.44, z + r * 1.08), '#ffffff'));
  }
  return parts;
}

function antennae(z, y, color) {
  const parts = [];
  for (const s of [-1, 1]) {
    const stalk = new THREE.CylinderGeometry(0.008, 0.01, 0.16, 5);
    stalk.translate(0, 0.08, 0);
    stalk.rotateX(0.55);
    stalk.rotateZ(-s * 0.35);
    stalk.translate(s * 0.04, y, z);
    parts.push(paint(stalk, color));
    const tip = sphere(0.022, 6, 5);
    tip.translate(0, 0.16, 0);
    tip.rotateX(0.55);
    tip.rotateZ(-s * 0.35);
    tip.translate(s * 0.04, y, z);
    parts.push(paint(tip, color));
  }
  return parts;
}

/** Align latitude rings to the flight axis and give each triangle one
 * stripe colour. Shared vertices would blur the bands into each other. */
function stripedBody(radius, sx, sy, sz, colA, colB, bands, z0) {
  const g = sphere(radius, 16, bands === 5 ? 12 : 14).toNonIndexed();
  const uv = g.attributes.uv;
  const colors = new THREE.BufferAttribute(new Float32Array(uv.count * 3), 3);
  for (let i = 0; i < uv.count; i += 3) {
    const a = uv.getY(i), b = uv.getY(i + 1), c = uv.getY(i + 2);
    const latitude = (Math.min(a, b, c) + Math.max(a, b, c)) / 2;
    tmpColor.set(Math.floor(latitude * bands) % 2 ? colA : colB);
    for (let j = i; j < i + 3; j++) colors.setXYZ(j, tmpColor.r, tmpColor.g, tmpColor.b);
  }
  g.setAttribute('color', colors);
  return g.rotateX(Math.PI / 2).scale(sx, sy, sz).translate(0, 0, z0);
}

function smile(y, z) {
  const curve = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(-0.034, y, z),
    new THREE.Vector3(0, y - 0.034, z + 0.008),
    new THREE.Vector3(0.034, y, z),
  );
  return paint(new THREE.TubeGeometry(curve, 6, 0.006, 5), '#fff3da');
}

export function beeGeometry() {
  const parts = [];
  const body = stripedBody(0.16, 1, 0.96, 1.36, '#ffbe37', '#40221b', 5, -0.03);
  body.translate(0, 0.2, 0);
  parts.push(body);
  parts.push(paint(sphere(0.132).translate(0, 0.23, 0.19), '#48251d'));
  parts.push(...eyes(0.288, 0.267, 0.055, 0.05));
  parts.push(...antennae(0.22, 0.32, '#3c2119'));
  parts.push(smile(0.208, 0.318));
  const sting = new THREE.ConeGeometry(0.025, 0.08, 6);
  sting.rotateX(-Math.PI / 2);
  sting.translate(0, 0.19, -0.26);
  parts.push(paint(sting, '#2a1a0c'));
  // little rosy cheeks
  for (const s of [-1, 1]) parts.push(paint(sphere(0.026, 6, 4).scale(1, 0.6, 1).translate(s * 0.088, 0.213, 0.274), '#ff838b'));
  return merge(parts);
}

export function hornetGeometry() {
  const parts = [];
  const abdomen = stripedBody(0.16, 1, 0.9, 1.55, '#ff711f', '#351c26', 7, -0.12);
  abdomen.translate(0, 0.26, 0);
  parts.push(abdomen);
  parts.push(paint(sphere(0.11).scale(1, 1, 1.1).translate(0, 0.28, 0.14), '#3a210d'));
  parts.push(paint(sphere(0.12).translate(0, 0.3, 0.3), '#e0701a'));
  // angry eyes + brows
  parts.push(...eyes(0.39, 0.33, 0.06, 0.045, '#5a0000', '#ffe14a'));
  for (const s of [-1, 1]) {
    const brow = new THREE.BoxGeometry(0.07, 0.018, 0.02);
    brow.rotateZ(s * 0.5);
    brow.translate(s * 0.058, 0.39, 0.41);
    parts.push(paint(brow, '#1d1208'));
  }
  // mandibles
  for (const s of [-1, 1]) {
    const m = new THREE.ConeGeometry(0.02, 0.07, 5);
    m.rotateX(Math.PI / 2);
    m.rotateY(-s * 0.4);
    m.translate(s * 0.035, 0.24, 0.42);
    parts.push(paint(m, '#1d1208'));
  }
  parts.push(...antennae(0.36, 0.38, '#1d1208'));
  const sting = new THREE.ConeGeometry(0.035, 0.14, 6);
  sting.rotateX(-Math.PI / 2);
  sting.translate(0, 0.24, -0.43);
  parts.push(paint(sting, '#1d1208'));
  return merge(parts);
}

export function queenGeometry() {
  const parts = [];
  const abdomen = stripedBody(0.235, 1, 0.96, 1.4, '#ffc034', '#48241c', 7, -0.115);
  abdomen.translate(0, 0.21, 0);
  parts.push(abdomen);
  parts.push(paint(sphere(0.207, 32, 24).scale(1.05, .9, .93).translate(0, .282, .24), '#623226'));
  parts.push(...antennae(.255, .415, '#492217'));
  for (const s of [-1, 1]) {
    parts.push(paint(sphere(.043, 20, 14).translate(s * .087, .309, .406), '#25121c'));
    parts.push(paint(sphere(.012).translate(s * .087 - .009, .327, .445), '#fff9e0'));
    parts.push(paint(sphere(.036).scale(1, .53, .62).translate(s * .127, .255, .389), '#ff8281'));
    parts.push(paint(sphere(.033).scale(1, 1.55, 1).translate(s * .088, .024, .106), '#47241b'));
  }
  parts.push(smile(.267, .433));
  // crown
  const ring = new THREE.CylinderGeometry(0.109, 0.091, 0.079, 24);
  ring.translate(0, 0.446, 0.28);
  parts.push(paint(ring, (x, y) => y < 0.45 ? '#e8940f' : '#ffe772'));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const x = Math.sin(a), z = Math.cos(a);
    const spike = new THREE.ConeGeometry(0.048, 0.083, 6);
    spike.scale(1, 1, 0.42).rotateY(a).translate(x * 0.095, 0.522, 0.28 + z * 0.095);
    parts.push(paint(spike, '#ffbd22'));
    parts.push(paint(sphere(0.016, 8, 5).translate(x * 0.095, 0.558, 0.28 + z * 0.095), '#ffe985'));
    const gem = sphere(i % 2 ? 0.017 : 0.024, 8, 5);
    gem.translate(x * 0.1, 0.454, 0.28 + z * 0.1);
    parts.push(paint(gem, i % 2 ? '#22dfff' : '#ff2d6b'));
  }
  const collar = new THREE.TorusGeometry(.181, .042, 10, 32);
  collar.translate(0, .268, .145);
  parts.push(paint(collar, '#ffb028'));
  return merge(parts);
}

/** Single wing, pivot at its root, extending to +X. */
export function wingGeometry(size = 1) {
  const g = sphere(0.145 * size, 12, 6);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = p.getX(i) / (0.145 * size);
    p.setZ(i, p.getZ(i) * (0.62 + 0.26 * t));
  }
  g.scale(1, 0.08, 1);
  g.translate(0.145 * size, 0, 0);
  g.computeVertexNormals();
  return g;
}

export function wingMaterial() {
  return new THREE.MeshStandardMaterial({
    color: '#ddf7ff',
    emissive: '#a3e6ff',
    emissiveIntensity: 0.28,
    transparent: true,
    opacity: 0.67,
    roughness: 0.2,
    metalness: 0.1,
    depthWrite: false,
    side: THREE.FrontSide,
  });
}

export function creatureMaterial() {
  return new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.05 });
}

/** Straw skep beehive with an owner-coloured base and pennant. */
export function makeHive(color) {
  const group = new THREE.Group();
  // The parent spins and resets when a hive moves. Keep a separate local
  // angle for the doorway and pennant so both cameras can still see them.
  const shell = new THREE.Group();
  shell.rotation.y = -Math.PI / 4;
  group.add(shell);
  const straw = [];
  const radii = [0.375, 0.36, 0.34, 0.307, 0.25, 0.16, 0.065];
  for (let i = 0; i < radii.length; i++) {
    const torus = new THREE.TorusGeometry(radii[i], 0.066, 8, 28);
    torus.rotateX(Math.PI / 2);
    paint(torus, (x, y) => i === 4 ? color : y < -0.025 ? '#b96525' : y > 0.03 ? '#ffe07b' : '#f1a832');
    torus.translate(0, 0.13 + i * 0.092, 0);
    straw.push(torus);
  }
  straw.push(paint(sphere(0.346, 16, 12).scale(1, 1.48, 1).translate(0, 0.15, 0), '#b86a21'));
  // The door follows the slope of the skep. A small lip keeps its outline
  // legible even when the larger hives are just a few pixels across.
  const arch = new THREE.TorusGeometry(0.113, 0.028, 6, 20);
  arch.rotateX(-0.4).translate(0, 0.269, 0.424);
  straw.push(paint(arch, '#a95826'));
  const opening = new THREE.CircleGeometry(0.115, 20);
  opening.rotateX(-0.4).translate(0, 0.269, 0.428);
  straw.push(paint(opening, '#301729'));
  const pole = new THREE.CylinderGeometry(0.017, 0.021, 0.42, 8);
  straw.push(paint(pole.translate(0, 0.879, 0), '#623821'));
  straw.push(paint(sphere(0.038, 8, 6).translate(0, 1.1, 0), '#ffcd42'));
  const skep = new THREE.Mesh(merge(straw), creatureMaterial());
  skep.castShadow = true;
  skep.receiveShadow = true;
  shell.add(skep);

  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(0.465, 0.482, 0.105, 32),
    new THREE.MeshStandardMaterial({ color, roughness: 0.44, emissive: color, emissiveIntensity: 0.16 }),
  );
  base.position.y = 0.0525;
  base.receiveShadow = true;
  shell.add(base);

  // pennant
  const flagShape = new THREE.Shape();
  flagShape.moveTo(0, 0);
  flagShape.bezierCurveTo(0.12, 0.055, 0.2, -0.06, 0.34, -0.01);
  flagShape.lineTo(0.27, -0.105);
  flagShape.lineTo(0.34, -0.2);
  flagShape.bezierCurveTo(0.2, -0.25, 0.12, -0.135, 0, -0.19);
  flagShape.closePath();
  const flag = new THREE.Mesh(
    new THREE.ShapeGeometry(flagShape, 6).rotateX(-0.54),
    new THREE.MeshStandardMaterial({ color, side: THREE.DoubleSide, roughness: 0.6, emissive: color, emissiveIntensity: 0.26 }),
  );
  flag.position.set(0.012, 1.05, 0);
  shell.add(flag);
  group.userData.flag = flag;
  group.userData.skep = skep;
  return group;
}

const PETAL_COLORS = ['#ff689c', '#fff6ff', '#b48aff', '#ff9149', '#63ccff'];

/** Flower spawner (bees emerge from the middle). */
export function makeFlower(index, dirYaw) {
  const group = new THREE.Group();
  const parts = [];
  const petal = new THREE.Color(PETAL_COLORS[index % PETAL_COLORS.length]);
  const edge = petal.clone().lerp(new THREE.Color('#fff6de'), 0.4);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const p = sphere(0.151, 10, 6);
    p.scale(1, 0.38, 0.72);
    paint(p, (x) => x > 0.088 ? edge : petal);
    p.rotateZ(0.14);
    p.translate(0.243, 0.073, 0);
    p.rotateY(a);
    parts.push(p);
  }
  const center = sphere(0.165, 16, 8).scale(1, 0.64, 1);
  center.translate(0, 0.112, 0);
  parts.push(paint(center, (x, y) => y < 0.14 ? '#ac481c' : '#ffba22'));
  for (let i = 0; i < 7; i++) {
    const a = i * Math.PI * 2 / 7;
    const pollen = sphere(0.024, 6, 4).translate(Math.sin(a) * 0.096, 0.196, Math.cos(a) * 0.096);
    parts.push(paint(pollen, '#ffe697'));
  }
  const mesh = new THREE.Mesh(merge(parts), creatureMaterial());
  mesh.receiveShadow = true;
  mesh.castShadow = true;
  group.add(mesh);
  // leaf pointing in the spawn direction
  const leafShape = new THREE.Shape();
  leafShape.moveTo(0, 0);
  leafShape.quadraticCurveTo(0.159, 0.13, 0, 0.256);
  leafShape.quadraticCurveTo(-0.159, 0.13, 0, 0);
  const leaf = new THREE.Mesh(
    new THREE.ShapeGeometry(leafShape),
    new THREE.MeshStandardMaterial({ color: '#46ae51', side: THREE.DoubleSide }),
  );
  leaf.rotation.x = -Math.PI / 2;
  leaf.position.set(0, 0.037, -0.289);
  const leafPivot = new THREE.Group();
  leafPivot.add(leaf);
  leafPivot.rotation.y = dirYaw;
  group.add(leafPivot);
  group.userData.flower = mesh;
  group.userData.pivot = leafPivot;
  return group;
}

/** Flat arrow pointing north (-Z) for yaw 0. */
export function arrowGeometry() {
  const s = new THREE.Shape();
  s.moveTo(-0.045, 0.373);
  s.quadraticCurveTo(0, 0.423, 0.045, 0.373);
  s.lineTo(0.3, 0.1);
  s.quadraticCurveTo(0.347, 0.035, 0.261, 0.035);
  s.lineTo(0.164, 0.035);
  s.quadraticCurveTo(0.125, 0.035, 0.125, -0.004);
  s.lineTo(0.125, -0.293);
  s.quadraticCurveTo(0.125, -0.36, 0.058, -0.36);
  s.lineTo(-0.058, -0.36);
  s.quadraticCurveTo(-0.125, -0.36, -0.125, -0.293);
  s.lineTo(-0.125, -0.004);
  s.quadraticCurveTo(-0.125, 0.035, -0.164, 0.035);
  s.lineTo(-0.261, 0.035);
  s.quadraticCurveTo(-0.347, 0.035, -0.3, 0.1);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, {
    depth: 0.055,
    curveSegments: 3,
    bevelEnabled: true,
    bevelThickness: 0.018,
    bevelSize: 0.024,
    bevelSegments: 2,
  });
  g.rotateX(-Math.PI / 2);
  return g;
}
