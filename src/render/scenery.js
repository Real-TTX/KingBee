import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// The meadow around the board: sky, rolling hills, swaying grass, flowers,
// trees, rocks, a pond, clouds and butterflies.

const GROUND_Y = -0.42;
const col = new THREE.Color();

function rng(seed) {
  let a = seed >>> 0;
  const r = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  r.range = (a0, b0) => a0 + r() * (b0 - a0);
  return r;
}

function paint(geo, color) {
  const pos = geo.attributes.position;
  const arr = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    col.set(typeof color === 'function' ? color(pos.getX(i), pos.getY(i), pos.getZ(i)) : color);
    col.toArray(arr, i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return geo;
}

function merge(parts) {
  const indexed = parts.every(g => g.index);
  const geos = parts.map((g) => {
    const n = !indexed && g.index ? g.toNonIndexed() : g;
    n.deleteAttribute('uv');
    return n;
  });
  return mergeGeometries(geos);
}

/** Rolling hills height (0 near the board, rising further out). */
function hill(x, z) {
  const d = Math.hypot(x * 0.8, z);
  const k = THREE.MathUtils.smoothstep(d, 14, 34);
  const n = Math.sin(x * 0.11) * Math.cos(z * 0.13) * 2.2 + Math.sin(x * 0.05 + z * 0.07) * 3 + Math.cos(x * 0.21 - z * 0.05) * 0.8;
  return k * (2.5 + n);
}

/** Inject wind sway into a material used on an InstancedMesh. */
function windify(material, uniforms, strength = 0.18) {
  material.customProgramCacheKey = () => 'meadow-wind-' + strength;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        {
          float hgt = max(position.y, 0.0);
          vec4 wp = vec4(position, 1.0);
          #ifdef USE_INSTANCING
            wp = instanceMatrix * wp;
          #endif
          float sway = sin(uTime * 1.7 + wp.x * 0.55 + wp.z * 0.35) + 0.5 * sin(uTime * 3.1 + wp.z * 0.9);
          transformed.x += sway * hgt * ${strength.toFixed(3)};
          transformed.z += cos(uTime * 1.2 + wp.x * 0.4) * hgt * ${(strength * 0.45).toFixed(3)};
        }`);
  };
  return material;
}

function grassTuftGeometry() {
  const pos = [];
  const colors = [];
  const indices = [];
  const r = rng(27);
  const base = new THREE.Color('#358665');
  const mid = new THREE.Color('#78bd61');
  const tip = new THREE.Color('#bfe774');
  const blades = 5;
  for (let i = 0; i < blades; i++) {
    const a = (i / blades) * Math.PI * 2 + r() * 0.55;
    const dx = Math.cos(a), dz = Math.sin(a);
    const lean = r.range(0.18, 0.32);
    const h = r.range(0.14, 0.32);
    const w = r.range(0.055, 0.09);
    // Broad leaves with a soft shoulder and a rolled tip. Bake the gradient
    // into the mesh so a back-facing blade never turns dark as it bends.
    const vertex = (along, side, height, c) => {
      pos.push(dx * lean * along - dz * w * side, h * height, dz * lean * along + dx * w * side);
      colors.push(c.r, c.g, c.b);
    };
    vertex(0, 0, -0.02, base);
    vertex(0.46, -1, 0.84, mid);
    vertex(0.46, 1, 0.84, mid);
    vertex(0.9, -0.52, 1, tip);
    vertex(0.9, 0.52, 1, tip);
    vertex(1, 0, 0.96, tip);
    for (const index of [0, 1, 2, 1, 3, 2, 2, 3, 4, 3, 5, 4]) indices.push(i * 6 + index);
  }
  const g = new THREE.BufferGeometry();
  g.setIndex(indices);
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return g;
}

function flowerGeometry(petal, center = '#ffd23a') {
  const parts = [];
  const stem = new THREE.CylinderGeometry(0.012, 0.016, 0.42, 5);
  stem.translate(0, 0.21, 0);
  parts.push(paint(stem, '#3f8a2a'));
  for (const sign of [-1, 1]) {
    const leaf = new THREE.SphereGeometry(0.11, 6, 3);
    leaf.scale(1, 0.18, 0.53);
    leaf.translate(0.1, 0, 0);
    leaf.rotateZ(0.57);
    leaf.rotateY(sign * 1.25);
    leaf.translate(0, 0.1, 0);
    parts.push(paint(leaf, '#76b842'));
  }
  for (let i = 0; i < 6; i++) {
    const p = new THREE.SphereGeometry(0.085, 7, 4);
    p.scale(1, 0.3, 0.68);
    p.translate(0.075, 0, 0);
    p.rotateZ(0.16);
    p.rotateY((i / 6) * Math.PI * 2);
    p.rotateX(0.22);
    p.translate(0, 0.43, 0);
    parts.push(paint(p, petal));
  }
  const c = new THREE.SphereGeometry(0.052, 8, 4);
  c.translate(0, 0.46, 0);
  parts.push(paint(c, center));
  return merge(parts);
}

function treeGeometry(r, kind) {
  const parts = [];
  const trunkH = kind === 'pine' ? 1.2 : 1.6;
  const trunk = new THREE.CylinderGeometry(0.12, 0.2, trunkH, 7);
  trunk.translate(0, trunkH / 2, 0);
  parts.push(paint(trunk, '#7a4f2a'));
  if (kind === 'pine') {
    for (let i = 0; i < 3; i++) {
      const cone = new THREE.ConeGeometry(1.0 - i * 0.24, 1.3, 7);
      cone.translate(0, 1.4 + i * 0.75, 0);
      parts.push(paint(cone, ['#3d8367', '#519a68', '#6db06a'][i]));
    }
  } else {
    const blobs = 4 + Math.floor(r() * 3);
    for (let i = 0; i < blobs; i++) {
      const s = foliage(0.55 + r() * 0.45, i);
      s.translate((r() - 0.5) * 1.1, 1.9 + r() * 0.9, (r() - 0.5) * 1.1);
      parts.push(s);
    }
  }
  return merge(parts);
}

// A cool underside with sunlit leaf tips, including on the low-poly bushes.
function foliage(radius, i) {
  const shadow = new THREE.Color('#559e75');
  const light = new THREE.Color(['#96ce53', '#bdde69', '#7cca6a'][i % 3]);
  const s = new THREE.IcosahedronGeometry(radius, 1);
  return paint(s, (x, y) => col.lerpColors(shadow, light, THREE.MathUtils.smoothstep(y - x * 0.2, -radius * 0.3, radius)));
}

function waterTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(136, 123, 14, 128, 128, 128);
  grad.addColorStop(0, '#368eb6');
  grad.addColorStop(0.65, '#55c8cd');
  grad.addColorStop(0.91, '#88dfcb');
  grad.addColorStop(0.95, '#cefae1');
  grad.addColorStop(1, '#4fa890');
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 256);
  g.lineCap = 'round';
  const r = rng(258);
  for (let i = 0; i < 17; i++) {
    const x = r.range(40, 216), y = r.range(32, 224);
    g.strokeStyle = 'rgba(230, 255, 249, ' + r.range(0.27, 0.78) + ')';
    g.lineWidth = r.range(1.3, 2.8);
    g.beginPath();
    g.ellipse(x, y, r.range(8, 24), 6, 0, 0.3, 2.65);
    g.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class Scenery {
  constructor(scene) {
    this.scene = scene;
    this.uniforms = { uTime: { value: 0 } };
    this.group = new THREE.Group();
    scene.add(this.group);
    this.buildSky();
    this.buildGround();
    this.decor = new THREE.Group();
    this.group.add(this.decor);
    this.clouds = [];
    this.butterflies = [];
    this.buildClouds();
  }

  buildSky() {
    const geo = new THREE.SphereGeometry(150, 32, 16);
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        top: { value: new THREE.Color('#3f9be6') },
        horizon: { value: new THREE.Color('#cfefff') },
        bottom: { value: new THREE.Color('#e9f7d6') },
      },
      vertexShader: `varying vec3 vDir; void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `uniform vec3 top; uniform vec3 horizon; uniform vec3 bottom; varying vec3 vDir;
        void main() {
          float h = vDir.y;
          vec3 c = h > 0.0 ? mix(horizon, top, pow(min(1.0, h * 1.6), 0.7)) : mix(horizon, bottom, min(1.0, -h * 4.0));
          gl_FragColor = vec4(c, 1.0);
        }`,
    });
    this.sky = new THREE.Mesh(geo, mat);
    this.group.add(this.sky);
  }

  buildGround() {
    // Broad washes and small flecks. Repeat all strokes touching a tile
    // boundary on the opposite edge to hide the texture seams.
    const c = document.createElement('canvas');
    c.width = c.height = 512;
    const g = c.getContext('2d');
    const r = rng(812);
    g.fillStyle = '#8bc571';
    g.fillRect(0, 0, 512, 512);
    const dab = (radius, draw) => {
      const cx = r() * 512, cy = r() * 512;
      for (let x = cx + radius > 512 ? cx - 512 : cx; x < 512 + radius; x += 512) {
        for (let y = cy + radius > 512 ? cy - 512 : cy; y < 512 + radius; y += 512) draw(x, y);
      }
    };
    for (let i = 0; i < 75; i++) {
      const size = r.range(25, 115);
      const ink = r() < 0.5 ? '203, 236, 112' : '41, 136, 106';
      dab(size, (x, y) => {
        const grad = g.createRadialGradient(x, y, 0, x, y, size);
        grad.addColorStop(0, 'rgba(' + ink + ', 0.52)');
        grad.addColorStop(1, 'rgba(' + ink + ', 0)');
        g.fillStyle = grad;
        g.fillRect(x - size, y - size, size * 2, size * 2);
      });
    }
    for (let i = 0; i < 1050; i++) {
      const len = r.range(1.5, 7), angle = r.range(-1.4, 1.4);
      g.fillStyle = r() < 0.45 ? 'rgba(239,254,144,.23)' : 'rgba(27,128,88,.13)';
      dab(len, (x, y) => {
        g.beginPath();
        g.ellipse(x, y, len, len * 0.45, angle, 0, 2 * Math.PI);
        g.fill();
      });
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(17, 17);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 2;

    const geo = new THREE.PlaneGeometry(220, 220, 110, 110);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const near = new THREE.Color('#ffffff');
    const far = new THREE.Color('#cfe3a0');
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      const y = hill(x, z);
      pos.setY(i, y);
      const k = THREE.MathUtils.smoothstep(Math.hypot(x, z), 10, 60);
      col.copy(near).lerp(far, k);
      const shade = 0.93 + Math.sin(x * 0.35) * Math.cos(z * 0.33) * 0.12 + y * 0.02;
      colors.set([col.r * shade, col.g * shade, col.b * shade], i * 3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    const ground = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex, vertexColors: true, roughness: 1 }));
    ground.position.y = GROUND_Y;
    ground.receiveShadow = true;
    this.group.add(ground);
  }

  buildClouds() {
    const mat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, emissive: '#ffffff', emissiveIntensity: 0.35, fog: false });
    const r = rng(77);
    for (let i = 0; i < 9; i++) {
      const cloud = new THREE.Group();
      const n = 4 + Math.floor(r() * 4);
      for (let k = 0; k < n; k++) {
        const s = new THREE.Mesh(new THREE.IcosahedronGeometry(1.6 + r() * 1.6, 2), mat);
        s.position.set(k * 1.9 - n, r() * 0.8, (r() - 0.5) * 1.6);
        s.scale.y = 0.65;
        cloud.add(s);
      }
      cloud.position.set((r() - 0.5) * 140, 26 + r() * 14, -40 - r() * 60);
      cloud.userData.speed = 0.4 + r() * 0.6;
      this.clouds.push(cloud);
      this.group.add(cloud);
    }
  }

  /** Place all decoration around a board of w x h tiles. */
  build(w, h) {
    // Most matches reuse the same footprint. Keep those buffers resident,
    // and release the old ones when switching to a different puzzle size.
    if (this.width === w && this.height === h) return;
    this.width = w;
    this.height = h;
    const resources = new Set();
    this.decor.traverse((o) => {
      if (!o.isMesh) return;
      resources.add(o.geometry);
      resources.add(o.material);
      if (o.material.map) resources.add(o.material.map);
      if (o.isInstancedMesh) o.dispose();
    });
    for (const resource of resources) resource.dispose();
    this.decor.clear();
    this.butterflies = [];
    const r = rng(w * 131 + h * 7);
    const bx = w / 2 + 0.9, bz = h / 2 + 0.9;
    const pond = { x: -bx - 3.8, z: -1.5, r: 2.1 };
    const occupied = [{ ...pond, r: pond.r * 1.35 }];
    const outside = (x, z, pad = 0) => Math.abs(x) > bx + pad || Math.abs(z) > bz + pad;
    const free = (x, z, rad) => occupied.every((o) => Math.hypot(o.x - x, o.z - z) > o.r + rad);
    const ground = (x, z) => GROUND_Y + hill(x, z);

    // Bake contact shadows for the whole garden into a single decal.
    const sc = document.createElement('canvas');
    sc.width = sc.height = 512;
    const sg = sc.getContext('2d');
    const sw = w + 16, sh = h + 16;
    sg.translate(256, 256);
    sg.scale(512 / sw, 512 / sh);
    sg.fillStyle = 'rgba(26, 61, 43, 0.65)';
    sg.shadowColor = sg.fillStyle;
    sg.shadowBlur = 18;
    sg.fillRect(-w / 2 - 0.35, -h / 2 - 0.35, w + 0.7, h + 0.7);
    sg.shadowBlur = 0;
    const shade = (x, z, radius, alpha) => {
      if (Math.abs(x) > sw / 2 + radius || Math.abs(z) > sh / 2 + radius) return;
      const grad = sg.createRadialGradient(x, z, 0, x, z, radius);
      grad.addColorStop(0, 'rgba(23, 80, 57, ' + alpha + ')');
      grad.addColorStop(1, 'rgba(23, 80, 57, 0)');
      sg.fillStyle = grad;
      sg.fillRect(x - radius, z - radius, radius * 2, radius * 2);
    };
    const shadeMap = new THREE.CanvasTexture(sc);
    shadeMap.colorSpace = THREE.SRGBColorSpace;
    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(sw, sh),
      new THREE.MeshBasicMaterial({ map: shadeMap, transparent: true, depthWrite: false }),
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = GROUND_Y + 0.01;
    this.decor.add(shadow);

    // The stones and water follow the same uneven shoreline.
    const shore = (a) => 1 + Math.sin(3 * a) * 0.072 + Math.cos(5 * a) * 0.042 + Math.sin(7 * a) * 0.019;
    const waterGeo = new THREE.CircleGeometry(pond.r, 64);
    const edge = waterGeo.attributes.position;
    for (let i = 1; i < edge.count; i++) {
      const x = edge.getX(i), y = edge.getY(i);
      const s = shore(Math.atan2(-y, x));
      edge.setXY(i, x * s, y * s);
    }
    const water = new THREE.Mesh(
      waterGeo,
      new THREE.MeshStandardMaterial({ map: waterTexture(), roughness: 0.14, emissive: '#1a6f9a', emissiveIntensity: 0.15 }),
    );
    water.rotation.x = -Math.PI / 2;
    water.scale.set(1.25, 1, 1);
    water.position.set(pond.x, ground(pond.x, pond.z) + 0.03, pond.z);
    this.decor.add(water);
    this.water = water;
    shade(pond.x, pond.z, pond.r + 1.45, 0.7);
    const bank = [];
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * Math.PI * 2 + r.range(-0.09, 0.09);
      const dist = pond.r * shore(a);
      const x = pond.x + Math.cos(a) * dist * 1.25, z = pond.z + Math.sin(a) * dist;
      const s = new THREE.IcosahedronGeometry(r.range(0.12, 0.36), 1);
      s.scale(1, 0.53, 0.83).rotateY(r() * 6).translate(x, water.position.y, z);
      bank.push(paint(s, ['#93a194', '#cca999', '#8e8e91', '#cec3a4'][i % 4]));
      shade(x, z, 0.48, 0.56);
    }
    const pads = [[1.14, 0.13, 0.38], [0.55, 0.54, 0.27], [1.32, 0.84, 0.19], [-0.87, -0.93, 0.29]];
    pads.forEach(([ox, oz, size], i) => {
      const x = pond.x + ox, y = water.position.y + 0.021, z = pond.z + oz;
      const pad = new THREE.CircleGeometry(size, 20, 0.4, Math.PI * 2 - 0.4);
      pad.rotateX(-Math.PI / 2).rotateY(r() * 6).translate(x, y, z);
      bank.push(paint(pad, i % 2 ? '#6cb451' : '#4da968'));
      if (i === 0) {
        for (let j = 0; j < 9; j++) {
          const bloom = new THREE.SphereGeometry(0.123, 8, 4);
          bloom.scale(1, 0.36, 0.54).translate(0.11, 0, 0).rotateZ(j % 2 ? 0.28 : 0.56);
          bloom.rotateY(j * Math.PI * 2 / 9).translate(x, y + 0.045, z);
          bank.push(paint(bloom, j % 2 ? '#ff82b1' : '#ffe4ed'));
        }
        bank.push(paint(new THREE.SphereGeometry(0.07, 8, 6).translate(x, y + 0.125, z), '#ffbf15'));
      }
    });
    const shoreMesh = new THREE.Mesh(merge(bank), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }));
    shoreMesh.castShadow = true;
    this.decor.add(shoreMesh);

    // trees in the back and on the sides (never between camera and board)
    const treeMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, emissive: '#265b50', emissiveIntensity: 0.3 });
    let placed = 0;
    for (let tries = 0; tries < 400 && placed < 22; tries++) {
      const x = r.range(-bx - 14, bx + 14);
      const z = r.range(-bz - 14, bz + 3);
      if (!outside(x, z, 2.2) || !free(x, z, 1.6)) continue;
      if (z > -bz && Math.abs(x) < bx + 4.5) continue; // keep the sides near the board open
      const kind = r() < 0.3 ? 'pine' : 'round';
      const t = new THREE.Mesh(treeGeometry(r, kind), treeMat);
      const s = 0.85 + r() * 0.6;
      t.scale.setScalar(s);
      t.position.set(x, ground(x, z), z);
      t.rotation.y = r() * 6;
      t.castShadow = true;
      this.decor.add(t);
      shade(x, z, 2.7 * s, 0.45);
      occupied.push({ x, z, r: 1.4 * s });
      placed++;
    }

    // bushes
    const bushMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, emissive: '#265b50', emissiveIntensity: 0.3 });
    for (let tries = 0, n = 0; tries < 300 && n < 16; tries++) {
      const x = r.range(-bx - 9, bx + 9);
      const z = r.range(-bz - 9, bz + 6);
      if (!outside(x, z, 1.2) || !free(x, z, 0.9)) continue;
      const parts = [];
      const tops = [];
      const k = 3 + Math.floor(r() * 3);
      for (let i = 0; i < k; i++) {
        const radius = r.range(0.35, 0.65);
        const cx = r.range(-0.45, 0.45), cy = r.range(0.25, 0.5), cz = r.range(-0.45, 0.45);
        parts.push(foliage(radius, i).translate(cx, cy, cz));
        tops.push({ cx, cy, cz, radius });
      }
      if (r() < 0.5) {
        for (let i = 0; i < 6; i++) {
          const { cx, cy, cz, radius } = tops[i % k];
          const a = r() * Math.PI * 2, t = r.range(0.2, 1.15);
          const distance = radius * Math.sin(t);
          const berry = new THREE.SphereGeometry(r.range(0.045, 0.07), 7, 5);
          berry.translate(cx + Math.sin(a) * distance, cy + Math.cos(t) * radius - 0.01, cz + Math.cos(a) * distance);
          parts.push(paint(berry, r() < 0.64 ? '#ff6178' : '#ffebbf'));
        }
      }
      const bush = new THREE.Mesh(merge(parts), bushMat);
      bush.position.set(x, ground(x, z), z);
      bush.castShadow = true;
      this.decor.add(bush);
      shade(x, z, 1.45, 0.55);
      occupied.push({ x, z, r: 0.8 });
      n++;
    }

    // rocks and mushrooms
    const stoneMat = new THREE.MeshStandardMaterial({ color: '#aca194', roughness: 0.9 });
    for (let tries = 0, n = 0; tries < 200 && n < 14; tries++) {
      const x = r.range(-bx - 8, bx + 8);
      const z = r.range(-bz - 8, bz + 5);
      if (!outside(x, z, 0.7) || !free(x, z, 0.4)) continue;
      if (r() < 0.6) {
        const rock = new THREE.Mesh(new THREE.IcosahedronGeometry(0.2 + r() * 0.35, 1), stoneMat);
        rock.position.set(x, ground(x, z) + 0.05, z);
        rock.scale.set(1, 0.55 + r() * 0.3, 0.8 + r() * 0.4);
        rock.rotation.y = r() * 6;
        rock.castShadow = true;
        this.decor.add(rock);
      } else {
        const parts = [];
        const count = 1 + Math.floor(r() * 3);
        for (let i = 0; i < count; i++) {
          const ox = (r() - 0.5) * 0.4, oz = (r() - 0.5) * 0.4, s = 0.6 + r() * 0.6;
          const stem = new THREE.CylinderGeometry(0.035 * s, 0.045 * s, 0.16 * s, 6);
          stem.translate(ox, 0.08 * s, oz);
          parts.push(paint(stem, '#fff6e6'));
          const cap = new THREE.SphereGeometry(0.11 * s, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2);
          cap.translate(ox, 0.15 * s, oz);
          parts.push(paint(cap, '#e5322f'));
          for (let d = 0; d < 4; d++) {
            const dot = new THREE.SphereGeometry(0.018 * s, 5, 4);
            const a = r() * Math.PI * 2;
            dot.translate(ox + Math.cos(a) * 0.06 * s, 0.15 * s + 0.092 * s, oz + Math.sin(a) * 0.06 * s);
            parts.push(paint(dot, '#ffffff'));
          }
        }
        const m = new THREE.Mesh(merge(parts), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }));
        m.position.set(x, ground(x, z), z);
        m.castShadow = true;
        this.decor.add(m);
      }
      shade(x, z, 0.72, 0.45);
      occupied.push({ x, z, r: 0.4 });
      n++;
    }

    // swaying grass
    const grassMat = windify(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }), this.uniforms, 0.13);
    const tuftGeo = grassTuftGeometry();
    const GRASS = 1250;
    const grass = new THREE.InstancedMesh(tuftGeo, grassMat, GRASS);
    const d = new THREE.Object3D();
    let n = 0;
    for (let tries = 0; tries < GRASS * 6 && n < GRASS; tries++) {
      // denser close to the board edge
      const ring = Math.pow(r(), 1.8) * 16;
      const side = Math.floor(r() * 4);
      let x, z;
      if (side < 2) { x = r.range(-bx - ring, bx + ring); z = (side ? 1 : -1) * (bz + 0.1 + ring); }
      else { z = r.range(-bz - ring, bz + ring); x = (side === 2 ? 1 : -1) * (bx + 0.1 + ring); }
      x += (r() - 0.5) * 0.8;
      z += (r() - 0.5) * 0.8;
      if (!outside(x, z, -0.25) || !free(x, z, 0.1)) continue;
      d.position.set(x, ground(x, z) - 0.018, z);
      d.rotation.set(0, r() * 6, 0);
      const size = r.range(0.6, 1.4);
      d.scale.set(size, size, size * (0.91 + 0.22 * Math.sin(x + z)));
      d.updateMatrix();
      grass.setColorAt(n, col.setScalar(r.range(0.54, 1.15)));
      grass.setMatrixAt(n++, d.matrix);
      shade(x, z, d.scale.x * 0.38, 0.27);
    }
    grass.count = n;
    this.decor.add(grass);

    // flowers in a few colours
    const petals = ['#fffdf4', '#ffafcf', '#ffdc5d', '#b69bfe'];
    for (const p of petals) {
      const fmat = windify(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }), this.uniforms, 0.09);
      const fm = new THREE.InstancedMesh(flowerGeometry(p, p === '#ffdc5d' ? '#ce580e' : '#ffae16'), fmat, 40);
      let k = 0;
      for (let tries = 0; tries < 600 && k < 40; tries++) {
        // flowers grow in little patches
        const cx = r.range(-bx - 5, bx + 5);
        const cz = r.range(-bz - 5, bz + 5);
        for (let j = 0; j < 4 && k < 40; j++) {
          const x = cx + (r() - 0.5) * 1.2, z = cz + (r() - 0.5) * 1.2;
          if (!outside(x, z) || !free(x, z, 0.2)) continue;
          occupied.push({ x, z, r: 0.14 });
          shade(x, z, 0.35, 0.35);
          d.position.set(x, ground(x, z), z);
          d.rotation.set(0, r() * 6, 0);
          d.scale.setScalar(0.8 + r() * 0.7);
          d.updateMatrix();
          fm.setMatrixAt(k++, d.matrix);
        }
      }
      fm.count = k;
      this.decor.add(fm);
    }

    // butterflies
    const wingShape = new THREE.Shape();
    wingShape.moveTo(0, 0);
    wingShape.bezierCurveTo(0.12, 0.16, 0.26, 0.12, 0.2, 0);
    wingShape.bezierCurveTo(0.24, -0.1, 0.1, -0.16, 0, 0);
    const wingGeo = new THREE.ShapeGeometry(wingShape);
    wingGeo.rotateX(-Math.PI / 2);
    const bcols = ['#ff7ab6', '#ffd23a', '#7fd3ff', '#ffffff', '#ff9a3c', '#c99bff'];
    for (let i = 0; i < 7; i++) {
      const b = new THREE.Group();
      const m = new THREE.MeshStandardMaterial({ color: bcols[i % bcols.length], side: THREE.DoubleSide, roughness: 0.6 });
      const wr = new THREE.Mesh(wingGeo, m);
      const wl = new THREE.Mesh(wingGeo, m);
      wl.scale.x = -1;
      const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.015, 0.1, 3, 6), new THREE.MeshStandardMaterial({ color: '#2a1a0c' }));
      body.rotation.x = Math.PI / 2;
      b.add(wr, wl, body);
      const side = i % 2 ? 1 : -1;
      b.userData = {
        wr, wl,
        cx: side * (bx + 1.5 + r() * 4), cz: r.range(-bz - 3, bz + 2),
        rx: 1 + r() * 2.5, rz: 0.8 + r() * 2, sp: 0.25 + r() * 0.35, ph: r() * 10, y: 0.6 + r() * 1.2,
      };
      this.decor.add(b);
      this.butterflies.push(b);
    }
  }

  update(dt, t) {
    this.uniforms.uTime.value = t;
    for (const c of this.clouds) {
      c.position.x += c.userData.speed * dt;
      if (c.position.x > 80) c.position.x = -80;
    }
    for (const b of this.butterflies) {
      const u = b.userData;
      const a = t * u.sp + u.ph;
      const x = u.cx + Math.sin(a) * u.rx;
      const z = u.cz + Math.sin(a * 1.7) * u.rz;
      const nx = u.cx + Math.sin(a + 0.05) * u.rx;
      const nz = u.cz + Math.sin((a + 0.05) * 1.7) * u.rz;
      b.position.set(x, GROUND_Y + hill(x, z) + u.y + Math.sin(t * 3 + u.ph) * 0.15, z);
      b.rotation.y = Math.atan2(nx - x, nz - z);
      const flap = Math.sin(t * 18 + u.ph) * 0.9;
      u.wr.rotation.z = flap;
      u.wl.rotation.z = -flap;
    }
    if (this.water) this.water.material.emissiveIntensity = 0.15 + Math.sin(t * 1.5) * 0.04;
  }
}
