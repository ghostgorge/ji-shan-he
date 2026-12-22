// 世界几何：地形（路面以贴图混合画在地形上）、台阶、桥、栈道、亭台平台、水面。
import * as THREE from 'three';
import { wireInk } from './ink.js';
import {
  SEGMENTS, PLAZAS, PADS, STAIR_TYPES, segHeight, stairCount, terrainHeight, fbm, nearestPath,
  CREEK, FALLS_POOL, creekLevel, poolLevel, WATER_Y, creekMask, poolMask,
  riverMask, lakeMask, seaMask, waterMask, LEVEL,
} from './route.js';
import { GEO, WINTER } from './vol.js';

const loader = new THREE.TextureLoader();
export function tex(path, repeat = true) {
  const t = loader.load(path);
  t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

const C = (hex) => new THREE.Color(hex);
const smooth = (a, b, v) => THREE.MathUtils.smoothstep(v, a, b);

// 路面类型 → 地形混合通道：x 土路 / y 石板 / z 沙
const SPLAT = {
  needles: 0, roots: 0, gravel: 0, stone: 1, stairs: 1, pavers: 1, bridge: 1, boardwalk: -1, sand: 2, wetsand: 2,
};

// ---------------------------------------------------------------- 地形
function grassTint(x, z, h, slopeY) {
  const n = fbm(x * 0.15, z * 0.15);
  let base;
  if (GEO !== 1) {
    const [a, b] = LEVEL.grass;
    base = C(a).lerp(C(b), n);
    base.lerp(C('#8a9a96'), smooth(8, 18, h - (GEO === 3 ? 6 : 0)) * 0.4);
    base.lerp(C('#9a9282'), smooth(0.25, 0.6, 1 - slopeY) * 0.6);
    const wm2 = Math.max(waterMask(x + 1.5, z), waterMask(x - 1.5, z), waterMask(x, z + 1.5));
    base.lerp(C('#8a8466'), Math.min(1, wm2 * 1.4) * 0.35);
    return base;
  }
  if (x < 30) base = C('#7f9c62').lerp(C('#5f8458'), n);
  else if (x < 52) base = C('#9eab74').lerp(C('#86a068'), n);
  else if (x < 90) base = C('#92ad72').lerp(C('#b4b682'), n * 0.8);
  else if (x < 116) base = C('#a3a874').lerp(C('#8aa06a'), n);
  else base = C('#d6c49a').lerp(C('#c8b48c'), n);
  base.lerp(C('#8a9a96'), smooth(6, 12, h) * 0.55);
  base.lerp(C('#9a9282'), smooth(0.25, 0.6, 1 - slopeY) * 0.6);
  const wm = Math.max(riverMask(x + 1.5, z), riverMask(x - 1.5, z), lakeMask(x, z + 1.5), seaMask(x, z + 2));
  base.lerp(C('#8a8466'), Math.min(1, wm * 1.4) * 0.45);
  if (h < 0) base.lerp(C('#6f8f8c'), 0.6);
  // 卷四：积雪（暖白，向阳的坡与路边留一点草色）
  if (WINTER) base.lerp(C('#eeebe2'), 0.86 - n * 0.12);
  return base;
}

// 地形网格：近处（路线附近）0.5 米一格，远山处逐渐放大到 2 米一格
function terrainGrid(x0, x1, rows) {
  const xs = [];
  for (let x = x0; x <= x1 + 1e-6; x += 0.5) xs.push(x);
  const nx = xs.length, nz = rows.length;
  const pos = new Float32Array(nx * nz * 3);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const k = (j * nx + i) * 3;
    pos[k] = xs[i]; pos[k + 1] = terrainHeight(xs[i], rows[j]); pos[k + 2] = rows[j];
  }
  const idx = [];
  for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setIndex(idx);
  return geo;
}

export function buildTerrain(scene, textures) {
  const rows = [];
  for (let z = -140; z < -44; z += 2) rows.push(z);
  for (let z = -44; z < -30; z += 1) rows.push(z);
  for (let z = -30; z <= 30; z += 0.5) rows.push(z);
  const geo = terrainGrid(-60, 200, rows);
  const pos = geo.attributes.position;
  geo.computeVertexNormals();
  const nrm = geo.attributes.normal;
  const tint = new Float32Array(pos.count * 3);
  const splat = new Float32Array(pos.count * 4);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i), h = pos.getY(i);
    const c = grassTint(x, z, h, nrm.getY(i));
    tint.set([c.r, c.g, c.b], i * 3);
    const n = nearestPath(x, z);
    const w = [0, 0, 0, 0];
    if (n) {
      const ch = SPLAT[n.seg.t];
      const e = n.d - n.seg.w;
      if (ch >= 0) w[ch] = 1 - smooth(-0.35, 0.35, e);
    }
    for (const p of PLAZAS) {
      if (p.name === 'pavilion' || p.name === 'waterPavilion') continue;
      const e = Math.hypot(x - p.x, z - p.z) - p.r;
      const ch = SPLAT[p.t];
      if (ch >= 0) w[ch] = Math.max(w[ch], 1 - smooth(-0.35, 0.35, e));
    }
    // 建筑地基：夯土院坪
    for (const p of PADS) {
      if (p.soft) continue;
      const d = Math.hypot((x - p.x) / p.rx, (z - p.z) / p.rz);
      if (d < 1.2) w[0] = Math.max(w[0], 0.85 * (1 - smooth(0.55, 1.05, d)));
    }
    // 水边湿润（w 通道）
    if (GEO !== 1) w[3] = Math.min(1, Math.max(waterMask(x + 1.2, z), waterMask(x - 1.2, z), waterMask(x, z + 1.2)) * 1.3);
    else w[3] = Math.min(1, Math.max(riverMask(x + 1.2, z), riverMask(x - 1.2, z), lakeMask(x, z + 1.2), seaMask(x, z + 2.2), creekMask(x + 0.8, z), creekMask(x - 0.8, z), poolMask(x, z)) * 1.3);
    splat.set(w, i * 4);
  }
  geo.setAttribute('aTint', new THREE.BufferAttribute(tint, 3));
  geo.setAttribute('aSplat', new THREE.BufferAttribute(splat, 4));

  const mat = new THREE.MeshLambertMaterial({ color: 0xffffff });
  mat.onBeforeCompile = (sh) => {
    wireInk(sh);
    Object.assign(sh.uniforms, {
      tGrass: { value: textures.moss }, tGravel: { value: textures.gravel }, tStone: { value: textures.stone },
      tDirt: { value: textures.dirt }, tNoise: { value: textures.paper },
    });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec3 aTint; attribute vec4 aSplat;
        varying vec3 vTint; varying vec4 vSplat; varying vec3 vWPos;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vTint = aTint; vSplat = aSplat; vWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform sampler2D tGrass, tGravel, tStone, tDirt, tNoise;
        varying vec3 vTint; varying vec4 vSplat; varying vec3 vWPos;
        float luma(vec3 c){ return dot(c, vec3(0.299, 0.587, 0.114)); }`)
      .replace('#include <map_fragment>', `
        vec2 wp = vWPos.xz;
        float n1 = texture2D(tNoise, wp * 0.045).r;
        float n2 = texture2D(tNoise, wp * 0.23 + 0.37).r;
        float n3 = texture2D(tNoise, wp * 0.9 + 0.11).r;
        float edgeN = (n2 - 0.88) * 2.4 + (n3 - 0.88) * 0.9;
        // 草地：色相来自顶点色，细节来自苔草贴图
        float gl = luma(texture2D(tGrass, wp * 0.16).rgb);
        vec3 grass = vTint * (0.62 + gl * 1.35);
        // 各类路面
        float pl = luma(texture2D(tGravel, wp * 0.21).rgb);
        float dl = luma(texture2D(tDirt, wp * 0.17).rgb);
        vec3 earth = mix(vec3(0.80, 0.70, 0.52), vec3(0.74, 0.62, 0.45), n1) * (0.6 + pl * 0.75);
        float sl = luma(texture2D(tStone, wp * 0.3).rgb);
        vec3 stone = vec3(0.86, 0.83, 0.76) * (0.55 + sl * 1.25);
        vec3 sand = vec3(0.93, 0.85, 0.68) * (0.78 + pl * 0.35);
        float wE = smoothstep(0.38, 0.62, vSplat.x + edgeN * 0.3);
        float wS = smoothstep(0.38, 0.62, vSplat.y + edgeN * 0.22);
        float wD = smoothstep(0.30, 0.70, vSplat.z + edgeN * 0.3);
        vec3 col = grass;
        col = mix(col, earth, wE);
        col = mix(col, sand, wD);
        col = mix(col, stone, wS);
        // 路缘：水墨晕开的深色边与零星草色
        float rim = max(max(wE * (1.0 - wE), wS * (1.0 - wS)), wD * (1.0 - wD)) * 4.0;
        col *= 1.0 - rim * 0.16;
        // 水边湿润
        col = mix(col, col * vec3(0.78, 0.8, 0.74), smoothstep(0.2, 0.9, vSplat.w + edgeN * 0.2) * 0.6);
        // 水彩斑驳与纸色
        col *= 0.9 + n1 * 0.14;
        col = mix(col, vec3(0.94, 0.9, 0.81), 0.12);
        diffuseColor.rgb = col;
      `);
  };
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  scene.add(mesh);
  return mesh;
}

// ---------------------------------------------------------------- 桥、栈道（实体结构）
const STRUCT = {
  bridge: { tex: 'stone', tint: '#f2ebdc', gain: 2.5, side: '#a39c8c', depth: 0.55 },
  boardwalk: { tex: 'wood', tint: '#f6e6c8', gain: 1.05, side: '#6f553c', depth: 0.18 },
};

function sideDirs(seg, idx) {
  // 只与首尾相接的前后段做斜接（主路与岔路之间不相连）
  let prev = SEGMENTS[idx - 1], next = SEGMENTS[idx + 1];
  if (prev && prev.b !== seg.a) prev = null;
  if (next && next.a !== seg.b) next = null;
  const n = (ux, uz) => new THREE.Vector2(-uz, ux);
  const cur = n(seg.ux, seg.uz);
  const start = prev ? n(prev.ux + seg.ux, prev.uz + seg.uz).normalize() : cur.clone();
  const end = next ? n(seg.ux + next.ux, seg.uz + next.uz).normalize() : cur.clone();
  const sc = 1 / Math.max(0.6, start.dot(cur));
  const ec = 1 / Math.max(0.6, end.dot(cur));
  return { start, end, sc, ec, cur };
}

export function buildPaths(scene, textures) {
  const bridgeInfo = [];
  const lineMat = new THREE.LineBasicMaterial({ color: 0x3a3632, transparent: true, opacity: 0.4 });
  SEGMENTS.forEach((seg, idx) => {
    if (STAIR_TYPES.has(seg.t)) {
      // 需要折页才出现的石阶：先藏在一个组里，折起后从地面升起
      if (seg.gate) {
        const g = new THREE.Group();
        g.visible = false;
        scene.add(g);
        GATE_GROUPS[seg.gate] = g;
        buildSteps(g, seg, idx, textures, lineMat);
      } else buildSteps(scene, seg, idx, textures, lineMat);
      return;
    }
    if (seg.t === 'roots') return; // 林间缓坡：直接画在地形上
    if (seg.stones) { buildSteppingStones(scene, seg, idx, textures); return; }
    if (seg.t === 'bridge') return; // 石拱桥由第三批的两层手绘桥代替（见 scenery.drawnBridge）
    if (seg.gate && seg.t === 'boardwalk') return; // 卷三的悬崖栈道：由手绘的栈道画代替，折起前不能有实体
    const S = STRUCT[seg.t];
    if (!S) return;
    const { start, end, sc, ec } = sideDirs(seg, idx);
    const steps = Math.max(2, Math.ceil(seg.len / 0.35));
    const rows = [];
    for (let k = 0; k <= steps; k++) {
      const t = k / steps, y = segHeight(seg, t);
      const nrm = start.clone().multiplyScalar(sc * (1 - t)).add(end.clone().multiplyScalar(ec * t));
      const cx = seg.a.x + seg.dx * t, cz = seg.a.z + seg.dz * t;
      rows.push({
        t, y, v: (t * seg.len) / 2.2,
        L: new THREE.Vector3(cx + nrm.x * seg.w, y, cz + nrm.y * seg.w),
        R: new THREE.Vector3(cx - nrm.x * seg.w, y, cz - nrm.y * seg.w),
      });
    }
    const pos = [], uv = [], col = [];
    const top = C(S.tint).multiplyScalar(S.gain), side = C(S.side);
    const push = (...vs) => vs.forEach((v) => pos.push(v.x, v.y, v.z));
    for (let k = 0; k < rows.length - 1; k++) {
      const A = rows[k], B = rows[k + 1];
      push(A.L, A.R, B.R, A.L, B.R, B.L);
      const uw = seg.w / 1.1;
      uv.push(0, A.v, uw, A.v, uw, B.v, 0, A.v, uw, B.v, 0, B.v);
      for (let q = 0; q < 6; q++) col.push(top.r, top.g, top.b);
      for (const s of ['L', 'R']) {
        const a = A[s], b = B[s], a2 = a.clone(), b2 = b.clone();
        a2.y -= S.depth; b2.y -= S.depth;
        if (s === 'L') push(a, b, b2, a, b2, a2); else push(a, a2, b2, a, b2, b);
        uv.push(0, 0, 0.3, 0, 0.3, 0.3, 0, 0, 0.3, 0.3, 0, 0.3);
        for (let q = 0; q < 6; q++) col.push(side.r, side.g, side.b);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: textures[S.tex], vertexColors: true, side: THREE.DoubleSide }));
    mesh.receiveShadow = true; mesh.castShadow = true;
    scene.add(mesh);
    for (const s of ['L', 'R']) {
      const pts = rows.map((r) => new THREE.Vector3(r[s].x, r[s].y + 0.015, r[s].z));
      scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), lineMat));
    }
    if (seg.t === 'bridge') bridgeInfo.push({ seg, rows });
  });
  buildBridgeRails(scene, bridgeInfo, textures);
  buildBoardwalkPosts(scene);
}

export const GATE_GROUPS = {};

// 汀步：浅溪里一块块平整的踏石
function buildSteppingStones(scene, seg, idx, textures) {
  const rnd = mulberry(idx * 53 + 5);
  const n = Math.max(3, Math.round(seg.len / 0.62));
  for (let k = 0; k <= n; k++) {
    const t = k / n;
    const y = segHeight(seg, t);
    const r = 0.34 + rnd() * 0.1;
    const g = new THREE.CylinderGeometry(r, r * 1.08, 0.9, 9);
    const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: textures.paper, color: C('#e6dfcf').lerp(C('#c9c1ad'), rnd() * 0.6) }));
    m.scale.set(1.15, 1, 0.8);
    m.position.set(seg.a.x + seg.dx * t + (rnd() - 0.5) * 0.25, y - 0.47, seg.a.z + seg.dz * t + (rnd() - 0.5) * 0.35);
    m.rotation.y = rnd() * Math.PI;
    m.castShadow = true; m.receiveShadow = true;
    scene.add(m);
  }
}

// 石阶：浅色花岗石踏步，两侧有垂带石（园林石阶的做法），踏步略有错落
function buildSteps(scene, seg, idx, textures, lineMat) {
  const n = stairCount(seg);
  const isRoot = seg.t === 'roots';
  const rnd = mulberry(idx * 97 + 13);
  // 盒子六个面：+x -x +y(顶) -y +z -z
  const faces = (top, side, front) => [
    new THREE.MeshLambertMaterial({ map: textures.paper, color: side }), new THREE.MeshLambertMaterial({ map: textures.paper, color: front }),
    new THREE.MeshLambertMaterial({ map: textures.paper, color: top }), new THREE.MeshLambertMaterial({ color: side }),
    new THREE.MeshLambertMaterial({ map: textures.paper, color: side }), new THREE.MeshLambertMaterial({ map: textures.paper, color: side }),
  ];
  const stoneMat = faces(C('#f1ebdd'), C('#cfc5b1'), C('#ddd4c1'));
  const dirtMat = faces(C('#e2cfa6'), C('#b39c78'), C('#c4ab84'));
  // 垂带：沿台阶两侧斜放的长条石
  if (!isRoot) {
    const curbMat = new THREE.MeshLambertMaterial({ map: textures.paper, color: C('#d8cfbc') });
    const rise = seg.b.y - seg.a.y;
    const slopeLen = Math.hypot(seg.len, rise);
    const pitch = Math.atan2(rise, seg.len);
    for (const s of [-1, 1]) {
      const off = seg.w + 0.16;
      const cx = seg.a.x + seg.dx / 2 - seg.uz * off * s, cz = seg.a.z + seg.dz / 2 + seg.ux * off * s;
      const curb = new THREE.Mesh(new THREE.BoxGeometry(slopeLen + 0.3, 0.42, 0.34), curbMat);
      curb.position.set(cx, (seg.a.y + seg.b.y) / 2 + 0.06, cz);
      curb.rotation.set(0, -Math.atan2(seg.dz, seg.dx), pitch, 'YZX');
      curb.castShadow = true; curb.receiveShadow = true;
      scene.add(curb);
      // 垂带两端的抱鼓小石
      for (const t of [0, 1]) {
        const px = (t ? seg.b.x : seg.a.x) - seg.uz * off * s, pz = (t ? seg.b.z : seg.a.z) + seg.ux * off * s;
        const cap = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.55, 0.42), curbMat);
        cap.position.set(px, (t ? seg.b.y : seg.a.y) + 0.2, pz);
        cap.castShadow = true;
        scene.add(cap);
      }
    }
  }
  const logMat = new THREE.MeshLambertMaterial({ color: 0x7a5a3e });
  const yaw = -Math.atan2(seg.dz, seg.dx);
  const tread = seg.len / (n + 1);
  const down = seg.b.y < seg.a.y;
  const lin = (t) => seg.a.y + (seg.b.y - seg.a.y) * t;
  for (let k = 0; k <= n; k++) {
    const t0 = k / (n + 1), t1 = (k + 1) / (n + 1), tm = (t0 + t1) / 2;
    const y = segHeight(seg, tm);
    // 踏板只嵌入坡面少许：顶面在台阶高度，底面略低于坡面
    const h = y - Math.min(lin(t0), lin(t1)) + 0.12;
    const width = seg.w * 2 * (0.86 + rnd() * 0.1);
    const g = new THREE.BoxGeometry(tread + 0.06, h, width);
    const m = new THREE.Mesh(g, isRoot ? dirtMat : stoneMat);
    m.position.set(seg.a.x + seg.dx * tm, y - h / 2, seg.a.z + seg.dz * tm);
    m.rotation.y = yaw + (rnd() - 0.5) * 0.06;
    m.castShadow = true; m.receiveShadow = true;
    scene.add(m);
    // 台阶前缘：朝下坡的一侧
    const tEdge = down ? t1 : t0;
    const ex = seg.a.x + seg.dx * tEdge, ez = seg.a.z + seg.dz * tEdge;
    const nx = -seg.uz, nz = seg.ux;
    if (isRoot) {
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, width * 1.04, 8), logMat);
      log.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(nx, 0, nz).normalize());
      log.position.set(ex, y - 0.05, ez);
      log.castShadow = true;
      scene.add(log);
    } else {
      const hw = width / 2;
      const pts = [new THREE.Vector3(ex + nx * hw, y + 0.01, ez + nz * hw), new THREE.Vector3(ex - nx * hw, y + 0.01, ez - nz * hw)];
      scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), lineMat));
    }
  }
}

// 林间缓坡：横木半埋在土里，像山民踩出来的路
function buildRootLogs(scene, seg, idx) {
  const rnd = mulberry(idx * 31 + 7);
  const mat = new THREE.MeshLambertMaterial({ color: 0x8a6a4a });
  const capMat = new THREE.MeshLambertMaterial({ color: 0xc9a77a });
  const n = Math.max(2, Math.round(seg.len / 0.75));
  for (let k = 1; k < n; k++) {
    const t = k / n;
    const y = segHeight(seg, t);
    const width = seg.w * 2 * (0.62 + rnd() * 0.18);
    const r = 0.12 + rnd() * 0.04;
    // 横木略斜放，避免与镜头方向完全平行
    const dir = new THREE.Vector3(-seg.uz, 0, seg.ux).applyAxisAngle(new THREE.Vector3(0, 1, 0), 0.35 + (rnd() - 0.5) * 0.3);
    const log = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.1, width, 9), [mat, capMat, capMat]);
    log.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    log.position.set(seg.a.x + seg.dx * t + (rnd() - 0.5) * 0.1, y - r * 0.55, seg.a.z + seg.dz * t);
    log.castShadow = true; log.receiveShadow = true;
    scene.add(log);
  }
}

function mulberry(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildBridgeRails(scene, bridgeInfo, textures) {
  const mat = new THREE.MeshLambertMaterial({ map: textures.stone, color: C('#ece2d0').multiplyScalar(2.4) });
  const capMat = new THREE.MeshLambertMaterial({ color: 0xe9dfcc });
  for (const { rows } of bridgeInfo) {
    for (const s of ['L', 'R']) {
      const pts = rows.map((r) => r[s]);
      for (let k = 0; k < pts.length - 1; k++) {
        const a = pts[k], b = pts[k + 1];
        const len = a.distanceTo(b);
        const m = new THREE.Mesh(new THREE.BoxGeometry(len + 0.02, 0.5, 0.14), mat);
        m.position.copy(a).add(b).multiplyScalar(0.5);
        m.position.y += 0.25;
        const yaw = -Math.atan2(b.z - a.z, b.x - a.x);
        const slope = Math.atan2(b.y - a.y, Math.hypot(b.x - a.x, b.z - a.z));
        m.rotation.set(0, yaw, slope, 'YZX');
        m.castShadow = true; m.receiveShadow = true;
        scene.add(m);
      }
      for (let k = 0; k < pts.length; k += 5) {
        const p = pts[k];
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.75, 0.22), mat);
        post.position.set(p.x, p.y + 0.37, p.z);
        post.castShadow = true;
        scene.add(post);
        const cap = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), capMat);
        cap.position.set(p.x, p.y + 0.82, p.z);
        scene.add(cap);
      }
    }
    const mid = rows[Math.floor(rows.length / 2)];
    const archGeo = new THREE.CylinderGeometry(2.6, 2.6, 2.1, 24, 1, true, Math.PI * 0.5, Math.PI);
    const arch = new THREE.Mesh(archGeo, new THREE.MeshLambertMaterial({ color: 0x5e5a50, side: THREE.BackSide }));
    arch.rotation.x = Math.PI / 2;
    arch.position.set((mid.L.x + mid.R.x) / 2, -0.4, (mid.L.z + mid.R.z) / 2);
    scene.add(arch);
  }
}

function buildBoardwalkPosts(scene) {
  const mat = new THREE.MeshLambertMaterial({ color: 0x6d5238 });
  const geo = new THREE.CylinderGeometry(0.1, 0.12, 2.2, 6);
  for (const seg of SEGMENTS) {
    if (seg.t !== 'boardwalk' || seg.gate) continue;
    const n = Math.floor(seg.len / 2.2);
    for (let k = 0; k <= n; k++) {
      const t = k / n;
      const cx = seg.a.x + seg.dx * t, cz = seg.a.z + seg.dz * t, y = segHeight(seg, t);
      for (const s of [-1, 1]) {
        const p = new THREE.Mesh(geo, mat);
        p.position.set(cx - seg.uz * seg.w * s * 0.95, y - 0.9, cz + seg.ux * seg.w * s * 0.95);
        p.castShadow = true;
        scene.add(p);
      }
    }
  }
}

// 只有水上的亭台与水榭需要实体平台；村口广场与露台画在地形上
export function buildPlazas(scene, textures) {
  const defs = {
    pavilion: { tex: 'stone', tint: C('#eee6d4').multiplyScalar(2.3), side: '#8d8576', depth: 1.6 },
    waterPavilion: { tex: 'wood', tint: C('#f6e6c8').multiplyScalar(1.05), side: '#6f553c', depth: 0.2 },
    pierhead: { tex: 'wood', tint: C('#f6e6c8').multiplyScalar(1.05), side: '#6f553c', depth: 0.2 },
    ferry: { tex: 'wood', tint: C('#f6e6c8').multiplyScalar(1.05), side: '#6f553c', depth: 0.2 },
    teadock: { tex: 'wood', tint: C('#f6e6c8').multiplyScalar(1.05), side: '#6f553c', depth: 0.2 },
    racepier: { tex: 'wood', tint: C('#f6e6c8').multiplyScalar(1.05), side: '#6f553c', depth: 0.2 },
  };
  for (const p of PLAZAS) {
    const d = defs[p.name];
    if (!d) continue;
    const top = new THREE.Mesh(new THREE.CircleGeometry(p.r, 40), new THREE.MeshLambertMaterial({ map: textures[d.tex], color: d.tint }));
    top.geometry.rotateX(-Math.PI / 2);
    const uv = top.geometry.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * p.r / 1.1, uv.getY(i) * p.r / 1.1);
    top.position.set(p.x, p.y + 0.005, p.z);
    top.receiveShadow = true;
    scene.add(top);
    const wall = new THREE.Mesh(new THREE.CylinderGeometry(p.r, p.r * 1.02, d.depth, 40, 1, true), new THREE.MeshLambertMaterial({ color: d.side }));
    wall.position.set(p.x, p.y - d.depth / 2, p.z);
    scene.add(wall);
    scene.add(new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(Array.from({ length: 65 }, (_, i) => {
        const a = (i / 64) * Math.PI * 2;
        return new THREE.Vector3(p.x + Math.cos(a) * p.r, p.y + 0.02, p.z + Math.sin(a) * p.r);
      })),
      new THREE.LineBasicMaterial({ color: 0x3a3632, transparent: true, opacity: 0.4 }),
    ));
    if (p.name === 'waterPavilion' || p.name === 'pierhead' || d.tex === 'wood') {
      const mat = new THREE.MeshLambertMaterial({ color: 0x6d5238 });
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 2.2, 6), mat);
        post.position.set(p.x + Math.cos(a) * p.r * 0.92, p.y - 1.0, p.z + Math.sin(a) * p.r * 0.92);
        scene.add(post);
      }
    }
  }
}

// ---------------------------------------------------------------- 山间溪流与水潭（各有自己的水面高度）
export function buildLocalWater(scene, waterMat) {
  if (GEO !== 1) return;
  const pos = [];
  const pts = [];
  for (let i = 0; i < CREEK.length - 1; i++) {
    const [ax, az] = CREEK[i], [bx, bz] = CREEK[i + 1];
    const L = Math.hypot(bx - ax, bz - az), n = Math.ceil(L / 0.4);
    for (let k = 0; k < n; k++) pts.push([ax + (bx - ax) * k / n, az + (bz - az) * k / n]);
  }
  pts.push(CREEK[CREEK.length - 1]);
  const rows = pts.map(([x, z], i) => {
    const [px, pz] = pts[Math.max(0, i - 1)], [qx, qz] = pts[Math.min(pts.length - 1, i + 1)];
    const dx = qx - px, dz = qz - pz, l = Math.hypot(dx, dz) || 1;
    const nx = -dz / l, nz = dx / l, hw = 1.05;
    // 汇入大河的那一端，水面降到河面
    const y = Math.max(WATER_Y + 0.02, creekLevel(x, z));
    return [[x + nx * hw, y, z + nz * hw], [x - nx * hw, y, z - nz * hw]];
  });
  for (let i = 0; i < rows.length - 1; i++) {
    const [a, b] = rows[i], [c, d] = rows[i + 1];
    pos.push(...a, ...b, ...d, ...a, ...d, ...c);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const creek = new THREE.Mesh(geo, waterMat);
  creek.renderOrder = -1;
  scene.add(creek);
  const pg = new THREE.CircleGeometry(FALLS_POOL.r + 0.3, 32);
  pg.rotateX(-Math.PI / 2);
  const pool = new THREE.Mesh(pg, waterMat);
  pool.position.set(FALLS_POOL.x, poolLevel(), FALLS_POOL.z);
  pool.renderOrder = -1;
  scene.add(pool);
}

// ---------------------------------------------------------------- 水面
export function buildWater(scene, textures) {
  const uniforms = THREE.UniformsUtils.merge([
    THREE.UniformsLib.fog,
    { uTime: { value: 0 }, uTex: { value: textures.water }, uPaper: { value: textures.paper }, uLight: { value: new THREE.Color(1, 1, 1) }, uIce: { value: WINTER ? 1 : 0 } },
  ]);
  const mat = new THREE.ShaderMaterial({
    uniforms, fog: true, transparent: true, depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec2 vW;
      #include <fog_pars_vertex>
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vW = wp.xz;
        vec4 mvPosition = viewMatrix * wp;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform sampler2D uTex;
      uniform sampler2D uPaper;
      uniform vec3 uLight;
      uniform float uIce;
      varying vec2 vW;
      #include <fog_pars_fragment>
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
      float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
        return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
      void main() {
        vec2 p = vW;
        vec3 base = texture2D(uTex, p * 0.06 + vec2(uTime*0.004*(1.0-uIce), 0.0)).rgb;
        vec3 col = mix(base, vec3(0.36, 0.52, 0.55), 0.35);
        float blot = n(p * 0.18 + uTime * 0.02) * 0.6 + n(p * 0.5 - uTime * 0.03) * 0.4;
        col *= 0.9 + blot * 0.18;
        float wave = n(vec2(p.x * 0.35 + uTime * 0.25, p.y * 2.2 + sin(p.x * 0.2 + uTime * 0.4)));
        float streak = smoothstep(0.72, 0.9, wave) * (0.5 + 0.5 * n(p * 0.08 + uTime * 0.05));
        col = mix(col, vec3(1.0, 0.95, 0.82), streak * 0.55);
        col *= 0.85 + texture2D(uPaper, p * 0.11).r * 0.2;
        // 冰面：泛白的冰青色，不流动，只有雪痕
        vec3 ice = mix(vec3(0.80, 0.87, 0.88), vec3(0.95, 0.96, 0.95), smoothstep(0.4, 0.9, n(p * vec2(0.6, 2.4))));
        col = mix(col, ice * (0.92 + texture2D(uPaper, p * 0.2).r * 0.1), uIce);
        gl_FragColor = vec4(col * uLight, 0.93);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  const geo = new THREE.PlaneGeometry(1600, 1000);
  geo.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(80, WATER_Y, -420);
  mesh.renderOrder = -1;
  scene.add(mesh);
  return mat;
}
