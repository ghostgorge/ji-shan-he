// 手绘草丛：沿路缘密、草地里疏，随风轻摆。用实例化网格绘制。
import * as THREE from 'three';
import { cardUniforms } from './cards.js';
import { nearestPath, nearestMain, terrainHeight, waterMask, PLAZAS, PADS, STAIR_TYPES, BRANCH_SEGS } from './route.js';
import { tex } from './world.js';

const vert = /* glsl */ `
  uniform float uTime;
  uniform float uWind;
  varying vec2 vUv;
  varying vec3 vCol;
  #include <fog_pars_vertex>
  void main() {
    vUv = uv;
    vec3 p = position;
    vec4 wp = instanceMatrix * vec4(p, 1.0);
    float ph = wp.x * 0.37 + wp.z * 0.61;
    float k = uv.y * uv.y;
    float sway = sin(uTime * 2.1 + ph) * 0.6 + sin(uTime * 3.7 + ph * 1.3) * 0.4;
    wp.x += sway * 0.09 * uWind * k;
    vCol = vec3(1.0);
    #ifdef USE_INSTANCING_COLOR
      vCol = instanceColor;
    #endif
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
    if (t.a < 0.45) discard;
    // 底部略暗，像落在地上的影
    vec3 c = t.rgb * vCol * uLight * mix(0.72, 1.05, smoothstep(0.0, 0.45, vUv.y));
    gl_FragColor = vec4(c, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
  }`;

function rng(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function tintAt(x, r) {
  // 不同区段的草色：松林偏深，湖岸偏嫩，海岸偏枯黄
  const c = x < 30 ? new THREE.Color(0.86, 0.95, 0.84) : x < 90 ? new THREE.Color(1.0, 1.02, 0.9) : x < 118 ? new THREE.Color(1.02, 0.98, 0.86) : new THREE.Color(1.15, 1.02, 0.78);
  return c.multiplyScalar(0.92 + r * 0.16);
}

export function buildGrass(scene) {
  const r = rng(42);
  const spots = [];
  const tryAdd = (x, z, scale) => {
    const n = nearestPath(x, z);
    if (!n) return;
    const e = n.d - n.seg.w;
    if (e < 0.05) return;
    if (STAIR_TYPES.has(n.seg.t) && e < 0.3) return;
    if (waterMask(x, z) > 0.02) return;
    if (PLAZAS.some((p) => Math.hypot(x - p.x, z - p.z) < p.r + 0.2)) return;
    if (PADS.some((p) => !p.soft && Math.hypot((x - p.x) / p.rx, (z - p.z) / p.rz) < 1.05)) return;
    if (x > 131 && r() < 0.85) return; // 沙滩上稀少
    spots.push({ x, z, y: terrainHeight(x, z), s: scale });
  };
  // 路缘：密
  for (let x = -14; x < 165; x += 0.32) {
    const n = nearestMain(x, 0);
    if (!n) continue;
    for (const side of [-1, 1]) {
      if (r() < 0.35) continue;
      const off = n.seg.w + 0.08 + Math.pow(r(), 1.6) * 1.5;
      const z = n.pz + side * off + (r() - 0.5) * 0.3;
      tryAdd(x + (r() - 0.5) * 0.3, z, 0.75 + r() * 0.5);
    }
  }
  // 岔路两侧
  for (const seg of BRANCH_SEGS) {
    if (seg.t === 'bridge' || seg.t === 'wetsand') continue;
    for (let s = 0; s < seg.len; s += 0.4) {
      for (const side of [-1, 1]) {
        if (r() < 0.4) continue;
        const off = seg.w + 0.1 + Math.pow(r(), 1.6) * 1.4;
        tryAdd(seg.a.x + seg.ux * s - seg.uz * off * side, seg.a.z + seg.uz * s + seg.ux * off * side, 0.7 + r() * 0.5);
      }
    }
  }
  // 草地：疏
  for (let i = 0; i < 2600; i++) {
    const x = -14 + r() * 180;
    const n = nearestMain(x, 0);
    if (!n) continue;
    const z = n.pz + (r() < 0.55 ? -1 : 1) * (n.seg.w + 1 + r() * 12);
    tryAdd(x, z, 0.6 + r() * 0.6);
  }

  const maps = [1, 2, 3, 4].map((i) => {
    const t = tex(`assets/build/props/grass_${i}.png`, false);
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
    return t;
  });
  const geo = new THREE.PlaneGeometry(1, 200 / 256, 1, 3);
  geo.translate(0, 100 / 256, 0);
  const groups = maps.map(() => []);
  for (const s of spots) groups[r() < 0.08 ? 3 : Math.floor(r() * 3)].push(s);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), sc = new THREE.Vector3();
  const meshes = [];
  groups.forEach((list, gi) => {
    const mat = new THREE.ShaderMaterial({
      uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), map: { value: maps[gi] }, uTime: cardUniforms.uTime, uWind: cardUniforms.uWind, uLight: cardUniforms.uLight },
      vertexShader: vert, fragmentShader: frag, fog: true, side: THREE.DoubleSide,
    });
    const mesh = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((s, i) => {
      const k = s.s * 0.95;
      v.set(s.x, s.y - 0.03, s.z);
      sc.set(k * (r() < 0.5 ? -1 : 1), k, k);
      m4.compose(v, q, sc);
      mesh.setMatrixAt(i, m4);
      mesh.setColorAt(i, tintAt(s.x, r()));
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.frustumCulled = false;
    scene.add(mesh);
    meshes.push(mesh);
  });
  return { count: spots.length, meshes };
}
