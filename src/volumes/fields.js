// 程序化的田：金黄的麦浪（卷三）、青绿的稻田（卷二）。一簇簇手绘风格的麦秆用实例化网格画出，随风起伏成浪。
import * as THREE from 'three';
import { cardUniforms } from '../cards.js';
import { terrainHeight, nearestPath, waterMask, PLAZAS } from '../route.js';

const vert = /* glsl */ `
  uniform float uTime;
  uniform float uWind;
  varying vec2 vUv;
  varying vec3 vCol;
  #include <fog_pars_vertex>
  void main() {
    vUv = uv;
    vec4 wp = instanceMatrix * vec4(position, 1.0);
    // 麦浪：沿 x 方向推过去的大波，加上每株自己的小摆动
    float wave = sin(wp.x * 0.35 - uTime * 1.6 + wp.z * 0.2) * 0.5 + 0.5;
    float k = uv.y * uv.y;
    float sway = (wave * 0.9 + sin(uTime * 3.1 + wp.x * 1.7 + wp.z) * 0.15) * (0.5 + uWind * 0.6);
    wp.x += sway * 0.22 * k;
    wp.y -= sway * 0.05 * k;
    vCol = instanceColor * (0.86 + wave * 0.22);
    vec4 mvPosition = viewMatrix * modelMatrix * wp;
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }`;
const frag = /* glsl */ `
  uniform sampler2D map;
  uniform vec3 uLight;
  varying vec2 vUv;
  varying vec3 vCol;
  #include <fog_pars_fragment>
  void main() {
    vec4 t = texture2D(map, vUv);
    if (t.a < 0.5) discard;
    vec3 c = t.rgb * vCol * uLight * mix(0.62, 1.06, smoothstep(0.0, 0.6, vUv.y));
    gl_FragColor = vec4(c, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
  }`;

function rng(seed) {
  return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// 一簇麦（或稻）的手绘贴图：几根带麦穗的秆，淡墨描边
function clumpTexture(kind, seed) {
  const W = 128, H = 256, c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  const r = rng(seed);
  const wheat = kind === 'wheat';
  const stalks = wheat ? 7 : 9;
  for (let i = 0; i < stalks; i++) {
    const bx = W * (0.25 + r() * 0.5), lean = (r() - 0.5) * 34, top = H * (0.08 + r() * 0.22);
    const col = wheat ? `hsl(${40 + r() * 8},${58 + r() * 14}%,${56 + r() * 12}%)` : `hsl(${84 + r() * 16},${24 + r() * 12}%,${46 + r() * 12}%)`;
    g.strokeStyle = col; g.lineWidth = 3;
    g.beginPath(); g.moveTo(bx, H); g.quadraticCurveTo(bx + lean * 0.3, H * 0.55, bx + lean, top + 30); g.stroke();
    // 叶
    g.lineWidth = 4;
    g.beginPath(); g.moveTo(bx + lean * 0.15, H * 0.72); g.quadraticCurveTo(bx + lean * 0.4 + 16, H * 0.6, bx + lean * 0.5 + 24, H * 0.66); g.stroke();
    // 穗
    if (wheat) {
      g.fillStyle = `hsl(${38 + r() * 8},${62 + r() * 12}%,${60 + r() * 10}%)`;
      for (let k = 0; k < 7; k++) {
        const t = k / 7, x = bx + lean - lean * 0.08 * t, y = top + t * 34;
        g.beginPath(); g.ellipse(x - 3, y, 3.2, 5.2, -0.4, 0, Math.PI * 2); g.ellipse(x + 3, y + 2, 3.2, 5.2, 0.4, 0, Math.PI * 2); g.fill();
      }
      g.strokeStyle = 'rgba(120,90,40,0.6)'; g.lineWidth = 1;
      g.beginPath(); g.moveTo(bx + lean, top); g.lineTo(bx + lean + (r() - 0.5) * 6, top - 22); g.stroke(); // 麦芒
    } else {
      g.strokeStyle = `hsl(${70 + r() * 20},45%,${52 + r() * 10}%)`; g.lineWidth = 2.5;
      g.beginPath(); g.moveTo(bx + lean, top + 30); g.quadraticCurveTo(bx + lean + 14, top + 26, bx + lean + 18, top + 52); g.stroke(); // 低垂的稻穗
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// regions: [{ x0, x1, z0, z1, density }]，或 mask(x, z) → 0..1
export function buildField(scene, { kind = 'wheat', regions = [], mask, count = 9000, size = 1.0, seed = 7, avoidPath = 0.35 }) {
  const r = rng(seed);
  const spots = [];
  let tries = 0;
  const area = regions.reduce((a, q) => a + (q.x1 - q.x0) * (q.z1 - q.z0) * (q.density ?? 1), 0);
  while (spots.length < count && tries++ < count * 6) {
    let pick = r() * area, q = regions[0];
    for (const g of regions) { pick -= (g.x1 - g.x0) * (g.z1 - g.z0) * (g.density ?? 1); if (pick <= 0) { q = g; break; } }
    const x = q.x0 + r() * (q.x1 - q.x0), z = q.z0 + r() * (q.z1 - q.z0);
    if (mask && r() > mask(x, z)) continue;
    const n = nearestPath(x, z);
    if (n && n.d < n.seg.w + avoidPath) continue;
    if (waterMask(x, z) > 0.05) continue;
    if (PLAZAS.some((p) => Math.hypot(x - p.x, z - p.z) < p.r + 0.3)) continue;
    spots.push({ x, z, y: terrainHeight(x, z) });
  }
  const maps = [clumpTexture(kind, seed), clumpTexture(kind, seed + 11)];
  const geo = new THREE.PlaneGeometry(0.9, 1.8, 1, 4);
  geo.translate(0, 0.9, 0);
  const groups = [[], []];
  for (const s of spots) groups[r() < 0.5 ? 0 : 1].push(s);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), sc = new THREE.Vector3(), col = new THREE.Color();
  const meshes = groups.map((list, gi) => {
    const mat = new THREE.ShaderMaterial({
      uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), map: { value: maps[gi] }, uTime: cardUniforms.uTime, uWind: cardUniforms.uWind, uLight: cardUniforms.uLight },
      vertexShader: vert, fragmentShader: frag, fog: true, side: THREE.DoubleSide,
    });
    const mesh = new THREE.InstancedMesh(geo, mat, Math.max(1, list.length));
    list.forEach((s, i) => {
      const k = size * (0.75 + r() * 0.45);
      v.set(s.x, s.y - 0.05, s.z); sc.set(k * (r() < 0.5 ? -1 : 1), k, k);
      m4.compose(v, q, sc);
      mesh.setMatrixAt(i, m4);
      mesh.setColorAt(i, col.setScalar(0.9 + r() * 0.2));
    });
    mesh.count = list.length;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.frustumCulled = false;
    scene.add(mesh);
    return mesh;
  });
  return { count: spots.length, meshes };
}
