// 路线数据与查询：主路 + 岔路、可走区域、高度、地面材质、水域、地形。
// 坐标：x 向东（画面右），z 向南（朝镜头），y 向上。单位：米。

import { GEO } from './vol.js';
import { LEVEL2, LEVEL3 } from './levels.js';

// 主路节点：每个节点开始的那一段使用该节点的 t（类型）与 w（半宽）。
// 类型：needles 松针土路 / roots 林间缓坡 / gravel 碎石 / bridge 拱桥 / stone 石板坡
//       boardwalk 木栈道 / stairs 石阶 / pavers 青石板 / sand 沙地 / wetsand 湿沙
const NODES1 = [
  { x: -13, z: 0.6, y: 8.1, w: 1.6, t: 'needles' },
  { x: -6, z: 0.0, y: 8.0, w: 1.6, t: 'needles' },
  { x: 4, z: -1.8, y: 7.7, w: 1.4, t: 'needles' },
  { x: 11, z: -1.2, y: 7.2, w: 1.4, t: 'roots' },
  { x: 13.6, z: -0.4, y: 6.4, w: 1.4, t: 'needles' },
  { x: 21, z: 1.6, y: 5.6, w: 1.4, t: 'roots' },
  { x: 24.4, z: 2.4, y: 4.5, w: 1.4, t: 'gravel' },
  { x: 32, z: 1.2, y: 2.3, w: 1.5, t: 'gravel' },
  // 石拱桥：两端正好落在两岸（河面 41.4–46.6），桥面拱高按桥图换算（210px / 每米像素）
  { x: 40.3, z: 0.0, y: 0.62, w: 1.05, t: 'bridge', arch: 0.81 },
  { x: 47.7, z: 0.0, y: 0.62, w: 1.5, t: 'stone' },
  { x: 53.5, z: 1.4, y: 0.95, w: 1.1, t: 'boardwalk' },
  { x: 60, z: 0.6, y: 0.9, w: 1.1, t: 'boardwalk' },
  { x: 66, z: 0.2, y: 0.9, w: 1.1, t: 'boardwalk' },
  { x: 73, z: 1.0, y: 0.9, w: 1.1, t: 'boardwalk' },
  { x: 81, z: 0.4, y: 0.9, w: 1.1, t: 'boardwalk' },
  { x: 87, z: 1.4, y: 0.9, w: 1.3, t: 'stairs' },
  { x: 90.5, z: 2.0, y: 1.8, w: 1.9, t: 'pavers' },
  { x: 100, z: 1.0, y: 1.8, w: 1.9, t: 'pavers' },
  { x: 109, z: 0.0, y: 1.8, w: 1.3, t: 'stairs' },
  { x: 116, z: -1.6, y: 4.2, w: 1.4, t: 'pavers' },
  { x: 121.5, z: -2.6, y: 4.2, w: 1.4, t: 'pavers' },
  { x: 128.5, z: -2.0, y: 4.2, w: 1.3, t: 'stairs' },
  { x: 136, z: 1.0, y: 1.1, w: 2.0, t: 'pavers' },
  { x: 145, z: -0.6, y: 0.5, w: 2.2, t: 'wetsand' },
  { x: 155, z: -3.4, y: 0.25, w: 2.4, t: 'wetsand' },
  { x: 163, z: -4.6, y: 0.18, w: 2.4, t: 'wetsand' },
  { x: 171, z: -4.4, y: 0.2, w: 2.2, t: 'wetsand' },
];

// 岔路：曲径通幽。y 为 'main' 表示接在主路上，'auto' 表示顺着山势取高度。
// gate：需要先“折页”才能通行的那一段（立起小桥、长桥、石阶）。
const BRANCHES1 = [
  {
    id: 'falls', name: '林间曲径', nodes: [
      { x: 8.2, z: -1.7, y: 'main', w: 1.05, t: 'needles' },
      { x: 7.0, z: -5.4, y: 'auto', w: 1.0, t: 'needles' },
      { x: 9.9, z: -9.2, y: 'auto', w: 1.0, t: 'needles' },
      { x: 8.4, z: -13.2, y: 'auto', w: 1.0, t: 'needles' },
      { x: 11.0, z: -16.6, y: 'auto', w: 1.0, t: 'needles' },
    ],
    plaza: { name: 'falls', x: 11.6, z: -19.2, r: 2.7, y: 'auto', t: 'needles' },
  },
  {
    id: 'creek', name: '溪口石滩', nodes: [
      { x: 27.4, z: 2.2, y: 'main', w: 1.0, t: 'gravel' },
      { x: 27.8, z: -4.0, y: 'auto', w: 1.0, t: 'gravel' },
      { x: 29.8, z: -9.8, y: 'auto', w: 1.0, t: 'stone', stones: true },
      { x: 33.4, z: -10.3, y: 'auto', w: 1.0, t: 'gravel' },
      { x: 35.6, z: -12.6, y: 'auto', w: 1.0, t: 'gravel' },
    ],
    plaza: { name: 'shoal', x: 37.2, z: -14.4, r: 2.6, y: 'auto', t: 'gravel' },
  },
  {
    id: 'isle', name: '湖心岛', nodes: [
      { x: 53.7, z: 0.9, y: 'main', w: 1.0, t: 'gravel' },
      { x: 52.0, z: -3.6, y: 0.8, w: 1.0, t: 'gravel' },
      { x: 51.2, z: -8.4, y: 0.74, w: 1.0, t: 'gravel' },
      { x: 50.9, z: -13.2, y: 0.72, w: 1.05, t: 'bridge', gate: 'fold:4', arch: 1.09 },
      { x: 60.9, z: -13.2, y: 0.72, w: 1.0, t: 'stone' },
    ],
    plaza: { name: 'isle', x: 63.6, z: -13.6, r: 3.0, y: 0.95, t: 'stone' },
  },
  {
    id: 'yard', name: '后院', nodes: [
      { x: 100, z: -4.4, y: 1.8, w: 1.1, t: 'pavers' },
      { x: 100, z: -8.4, y: 1.8, w: 1.1, t: 'pavers' },
    ],
    plaza: { name: 'yard', x: 100, z: -11.4, r: 3.0, y: 1.8, t: 'pavers' },
  },
  {
    id: 'lookout', name: '观海台', nodes: [
      { x: 127.2, z: -7.2, y: 4.2, w: 1.0, t: 'stairs', gate: 'fold:3' },
      { x: 130.2, z: -11.4, y: 6.4, w: 1.0, t: 'pavers' },
    ],
    plaza: { name: 'lookout', x: 131.4, z: -13.6, r: 2.5, y: 6.4, t: 'pavers' },
  },
  {
    id: 'pools', name: '潮池', nodes: [
      { x: 147.6, z: -1.2, y: 'main', w: 1.4, t: 'wetsand' },
      { x: 149.2, z: -4.8, y: 0.3, w: 1.3, t: 'wetsand' },
    ],
    plaza: { name: 'pools', x: 150.6, z: -7.2, r: 2.4, y: 0.25, t: 'wetsand' },
  },
  {
    id: 'pier', name: '渔港码头', nodes: [
      { x: 149.6, z: -8.6, y: 0.25, w: 1.0, t: 'boardwalk' },
      { x: 148.6, z: -15.4, y: 0.6, w: 1.0, t: 'boardwalk' },
    ],
    plaza: { name: 'pierhead', x: 148.5, z: -16.6, r: 1.5, y: 0.6, t: 'boardwalk' },
  },
  {
    id: 'fair', name: '庙会广场', nodes: [
      { x: 157.4, z: -3.9, y: 'main', w: 2.0, t: 'pavers' },
    ],
    plaza: { name: 'fair', x: 157.6, z: -7.4, r: 3.4, y: 0.4, t: 'pavers' },
  },
  {
    id: 'temple', name: '妈祖庙', nodes: [
      { x: 160.6, z: -7.9, y: 0.4, w: 1.1, t: 'pavers' },
      { x: 162.4, z: -8.3, y: 0.9, w: 1.1, t: 'pavers' },
    ],
    plaza: { name: 'templeyard', x: 164.2, z: -8.7, r: 2.2, y: 0.9, t: 'pavers' },
  },
];

// 平台：亭台、水榭、露台（岔路的尽头平台在下方自动加入）
const PLAZAS1 = [
  { name: 'pavilion', x: 66, z: -3.6, r: 3.6, y: 0.95, t: 'stone' },
  { name: 'waterPavilion', x: 81.5, z: -3.4, r: 3.3, y: 0.9, t: 'boardwalk' },
  { name: 'square', x: 100, z: -2.2, r: 3.0, y: 1.8, t: 'pavers' },
  { name: 'terrace', x: 125, z: -5.0, r: 3.6, y: 4.2, t: 'pavers' },
];

// 建筑：坐落在平整的地基上，正面朝向街道（镜头）
const BUILDINGS1 = [
  { name: 'house', x: 92.4, z: -1.6, y: 1.8, h: 4.3 },
  { name: 'house', x: 106.8, z: -1.5, y: 1.8, h: 4.3, flip: true },
  { name: 'house', x: 94.6, z: -10.6, y: 1.8, h: 3.6, flip: true },
  { name: 'house', x: 105.4, z: -11.0, y: 1.8, h: 3.6 },
  { name: 'house', x: 88.6, z: -8.6, y: 1.6, h: 3.3 },
];
const PADS1 = [
  ...BUILDINGS1.map((b) => ({ x: b.x, z: b.z - 1.2, rx: b.h * 0.78, rz: 2.4, y: b.y })),
  { x: 100, z: -6.4, rx: 5.6, rz: 1.8, y: 1.8 },  // 村口白墙
  { x: 100, z: -12.6, rx: 5.2, rz: 2.4, y: 1.8 }, // 后院
  // 村落整片坐在一块平地上，山退到村后（背山面水）
  { x: 99.2, z: -7.6, rx: 13.5, rz: 8.5, y: 1.8, soft: true },
  // 海边庙会：酒肆、渔家小屋、戏台、妈祖庙
  { x: 139.2, z: -6.4, rx: 3.2, rz: 2.2, y: 1.0 },
  { x: 133.2, z: -7.6, rx: 2.8, rz: 2.0, y: 1.9 },
  { x: 158.2, z: -13.4, rx: 3.8, rz: 2.2, y: 0.45 },
  { x: 164.2, z: -11.8, rx: 3.0, rz: 2.0, y: 0.9 },
];

const ZONES1 = [
  { id: 'forest', name: '松林山径', x0: -99, x1: 26 },
  { id: 'valley', name: '河　谷', x0: 26, x1: 39 },
  { id: 'bridge', name: '石　桥', x0: 39, x1: 50 },
  { id: 'lake', name: '湖岸 · 木亭', x0: 50, x1: 76 },
  { id: 'waterside', name: '水　榭', x0: 76, x1: 88 },
  { id: 'village', name: '村落回廊', x0: 88, x1: 112 },
  { id: 'tower', name: '临海楼阁', x0: 112, x1: 134 },
  { id: 'coast', name: '潮汐海岸 · 庙会', x0: 134, x1: 999 },
];
const LEVEL1 = {
  nodes: NODES1, branches: BRANCHES1, plazas: PLAZAS1, buildings: BUILDINGS1, pads: PADS1, zones: ZONES1,
  hills: [[-20, 7], [28, 6], [40, 3], [52, 2.5], [90, 3.5], [106, 4], [116, 2.4], [130, 1.4], [170, 1]],
  farHills: 1, waterY: 0, surfaces: {},
};
// 当前这一卷的地图
export const LEVEL = GEO === 2 ? LEVEL2 : GEO === 3 ? LEVEL3 : LEVEL1;
export const NODES = LEVEL.nodes;
export const BRANCHES = LEVEL.branches;
export const PLAZAS = LEVEL.plazas;
export const BUILDINGS = LEVEL.buildings;
export const PADS = LEVEL.pads;

export const OBSTACLES = [
  ...BUILDINGS.map((b) => ({ x: b.x, z: b.z - 1.3, r: b.h * 0.55 })),
];

export const STAIR_TYPES = new Set(['stairs']);
export const STEP_H = 0.22;
export const BRIDGE_ARCH = 1.15;

export const SURFACE = {
  needles: 'soft', roots: 'soft', gravel: 'gravel', bridge: 'stone', stone: 'stone',
  boardwalk: 'wood', stairs: 'stone', pavers: 'stone', sand: 'sand', wetsand: 'wetsand',
  ...LEVEL.surfaces,
};

export const ZONES = LEVEL.zones;
export function zoneAt(x) { return ZONES.find((z) => x >= z.x0 && x < z.x1) || ZONES[0]; }

// 已打开的折页通路
export const OPEN = new Set();
export function openGate(g) { OPEN.add(g); }
const usable = (seg) => !seg.gate || OPEN.has(seg.gate);

const smooth = (e0, e1, v) => { const t = Math.max(0, Math.min(1, (v - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };

// ---------------------------------------------------------------- 线段
function makeSeg(a, b, extra = {}) {
  const dx = b.x - a.x, dz = b.z - a.z;
  const len = Math.hypot(dx, dz);
  return { a, b, dx, dz, len, ux: dx / len, uz: dz / len, w: a.w, t: a.t, gate: a.gate, arch: a.arch, stones: a.stones, art: a.art, ...extra };
}
// 卷二、卷三：地形是设计好的高度场，主路节点可以写 y:'auto'，跟着地势起伏
if (LEVEL.height) for (const nd of NODES) if (nd.y === 'auto') nd.y = LEVEL.height(nd.x, nd.z);
export const MAIN = [];
for (let i = 0; i < NODES.length - 1; i++) MAIN.push(makeSeg(NODES[i], NODES[i + 1], { i, main: true }));
export const SEGMENTS = [...MAIN];

export function segHeight(seg, t, stepped = true) {
  const { a, b } = seg;
  const dy = b.y - a.y;
  if (seg.t === 'bridge') return a.y + dy * t + (seg.arch ?? BRIDGE_ARCH) * Math.sin(Math.PI * t);
  if (STAIR_TYPES.has(seg.t)) {
    if (!stepped) return a.y + dy * t;
    const n = Math.max(1, Math.round(Math.abs(dy) / STEP_H));
    const k = Math.min(n, Math.floor(t * (n + 1)));
    return Math.max(a.y + (dy * k) / (n + 1), a.y + (dy * (k + 1)) / (n + 1));
  }
  const s = t * t * (3 - 2 * t);
  return a.y + dy * (0.35 * t + 0.65 * s);
}
export function stairCount(seg) { return Math.max(1, Math.round(Math.abs(seg.b.y - seg.a.y) / STEP_H)); }

export function nearestOnSeg(seg, x, z) {
  let t = ((x - seg.a.x) * seg.dx + (z - seg.a.z) * seg.dz) / (seg.len * seg.len);
  t = Math.max(0, Math.min(1, t));
  const px = seg.a.x + seg.dx * t, pz = seg.a.z + seg.dz * t;
  const d = Math.hypot(x - px, z - pz);
  const side = seg.ux * (z - pz) - seg.uz * (x - px);
  return { t, px, pz, d, side };
}
function nearestIn(list, x, z) {
  let best = null;
  for (const seg of list) {
    const minx = Math.min(seg.a.x, seg.b.x) - 40, maxx = Math.max(seg.a.x, seg.b.x) + 40;
    if (x < minx || x > maxx) continue;
    const n = nearestOnSeg(seg, x, z);
    if (!best || n.d < best.d) best = { ...n, seg };
  }
  return best;
}
// 只看主路（布景沿主路摆放时用）
export function nearestMain(x, z) { return nearestIn(MAIN, x, z); }
// 主路与岔路
export function nearestPath(x, z) { return nearestIn(SEGMENTS, x, z); }

// ---------------------------------------------------------------- 水域
export const WATER_Y = LEVEL.waterY ?? 0;
const riverX = (z) => 44 + Math.sin(z * 0.12) * 1.6;
export function riverMask(x, z) {
  if (GEO !== 1) return 0;
  const half = 2.9 + Math.sin(z * 0.31) * 0.4;
  return 1 - smooth(half - 1.2, half + 0.6, Math.abs(x - riverX(z)));
}
export const ISLAND = { x: 63.6, z: -13.6, r: 3.9 };
export function lakeMask(x, z) {
  if (GEO !== 1) return 0;
  const dx = (x - 71) / 21, dz = (z + 13) / 13.2;
  const d = Math.sqrt(dx * dx + dz * dz) + Math.sin(x * 0.4) * 0.02;
  const isle = 1 - smooth(ISLAND.r - 1.2, ISLAND.r + 0.4, Math.hypot(x - ISLAND.x, z - ISLAND.z));
  return (1 - smooth(0.92, 1.06, d)) * (1 - isle);
}
export const HEADLAND = { x: 131.2, z: -13.2, r: 6.5 };
// 海边的几块陆地：观海岬角、戏台所在的小岬、妈祖庙所在的礁坡
const LANDS1 = [
  { x: 131.2, z: -13.2, r: 6.5, h: 6.4, slope: 1.05, core: 2.6 },
  { x: 158.2, z: -10.6, r: 5.8, h: 0.45, slope: 0.35, core: 4.4 },
  { x: 164.6, z: -9.6, r: 4.4, h: 0.9, slope: 0.5, core: 3.0 },
];
export const LANDS = GEO === 1 ? LANDS1 : LEVEL.lands;
export function seaMask(x, z) {
  if (GEO !== 1 || x < 108) return 0;
  const line = -10 + Math.sin(x * 0.21) * 0.8 + 1.6 * smooth(140, 160, x);
  let land = 0;
  for (const L of LANDS) land = Math.max(land, 1 - smooth(L.r - 2, L.r + 1, Math.hypot(x - L.x, z - L.z)));
  return smooth(108, 122, x) * (1 - smooth(line - 5, line + 2.5, z)) * (1 - land);
}
export function waterMask(x, z) {
  if (GEO !== 1) return LEVEL.water(x, z);
  return Math.max(riverMask(x, z), lakeMask(x, z), seaMask(x, z));
}

// 山间小水：林间溪流汇入大河、观瀑台下的水潭（有各自的水面高度）
export const CREEK = [[30.4, -22], [31.4, -14], [31.8, -10], [33.4, -7.4], [38.6, -6.2], [42.4, -5.6]];
export const FALLS_POOL = { x: 11.6, z: -23.6, r: 1.9 };
function distPoly(pts, x, z) {
  let best = { d: Infinity, t: 0, i: 0 };
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
    const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz;
    let t = ((x - ax) * dx + (z - az) * dz) / L2; t = Math.max(0, Math.min(1, t));
    const d = Math.hypot(x - ax - dx * t, z - az - dz * t);
    if (d < best.d) best = { d, t, i };
  }
  return best;
}
export function creekMask(x, z) {
  if (GEO !== 1 || x < 27 || x > 44 || z > -3 || z < -24) return 0;
  return 1 - smooth(0.55, 1.15, distPoly(CREEK, x, z).d);
}
export function poolMask(x, z) {
  if (GEO !== 1) return 0;
  return 1 - smooth(FALLS_POOL.r - 0.6, FALLS_POOL.r + 0.4, Math.hypot(x - FALLS_POOL.x, z - FALLS_POOL.z));
}

export function waterProximity(x, z) {
  let river = Infinity, lake = Infinity, sea = Infinity;
  for (let dz = -12; dz <= 12; dz += 3) {
    for (let dx = -14; dx <= 14; dx += 3) {
      const d = Math.hypot(dx, dz);
      if ((GEO !== 1 && waterMask(x + dx, z + dz) > 0.5) || riverMask(x + dx, z + dz) > 0.5 || creekMask(x + dx, z + dz) > 0.5 || poolMask(x + dx, z + dz) > 0.5) river = Math.min(river, d);
      if (lakeMask(x + dx, z + dz) > 0.5) lake = Math.min(lake, d);
    }
  }
  for (let dz = -20; dz <= 6; dz += 3) {
    for (let dx = -10; dx <= 10; dx += 4) {
      if (seaMask(x + dx, z + dz) > 0.5) sea = Math.min(sea, Math.hypot(dx, dz));
    }
  }
  return { river, lake, sea };
}

// ---------------------------------------------------------------- 地形
function hash(x, z) { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); }
export function noise2(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz;
  const u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
  const a = hash(ix, iz), b = hash(ix + 1, iz), c = hash(ix, iz + 1), d = hash(ix + 1, iz + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export function fbm(x, z) { return noise2(x, z) * 0.5 + noise2(x * 2.1, z * 2.1) * 0.3 + noise2(x * 4.3, z * 4.3) * 0.2; }

function hillHeight(x) {
  const k = LEVEL.hills;
  for (let i = 0; i < k.length - 1; i++) {
    if (x < k[i + 1][0]) { const t = smooth(k[i][0], k[i + 1][0], x); return k[i][1] + (k[i + 1][1] - k[i][1]) * t; }
  }
  return 1;
}

// 只由主路决定的山势（岔路高度、布景都以它为准）
function terrainBase(x, z) {
  if (LEVEL.height) return LEVEL.height(x, z);
  const n = nearestMain(x, z);
  if (!n) return 0.5;
  const py = segHeight(n.seg, n.t, false);
  const e = n.d - n.seg.w;
  const t = n.seg.t;
  const off = t === 'bridge' || t === 'boardwalk' ? 0.34 : 0.0;
  const offAt = off * (1 - smooth(0.2, 1.4, e));
  const sandy = t === 'sand' || t === 'wetsand';
  let h;
  if (e < 0) h = py - offAt;
  else if (n.seg === MAIN[0] && n.t === 0 && x < NODES[0].x) {
    // 路口以西：缓缓抬起的林地，不起大山
    h = py + Math.min(3, e * 0.14) + (fbm(x * 0.15, z * 0.15) - 0.5) * 0.8;
  } else if (n.side < 0) {
    const far = smooth(16, 70, e) * (7 + fbm(x * 0.03, z * 0.05) * 12) * (GEO === 1 ? 1 - smooth(100, 118, x) : 1) * LEVEL.farHills;
    const rise = hillHeight(x) * (1 - Math.exp(-e / 5.5)) + (fbm(x * 0.12, z * 0.12) - 0.5) * 2.2 * smooth(0, 6, e) + far;
    h = py - offAt + rise + 0.18 * smooth(0, 2, e) + (fbm(x * 0.6, z * 0.6) - 0.5) * 0.12;
  } else {
    const drop = LEVEL.southDrop ? LEVEL.southDrop * (1 - Math.exp(-e / 5)) + 0.6 * smooth(0, 3, e) : (sandy ? 0.25 : 0.55) * (1 - Math.exp(-e / 3));
    h = py - offAt - drop + (fbm(x * 0.2 + 7, z * 0.2) - 0.5) * 0.6 * smooth(1, 5, e) + (fbm(x * 0.6, z * 0.6) - 0.5) * 0.1;
  }
  // 河谷：大河两岸是缓缓下降的滩地，不是峡谷
  if (GEO === 1 && z < 2 && x > 30 && x < 58) {
    const dr = Math.abs(x - riverX(z));
    const bank = 0.35 + Math.max(0, dr - 3) * 0.22;
    const k = 1 - smooth(4, 13, dr);
    h = h * (1 - k) + Math.min(h, bank) * k;
  }
  // 观海岬角：楼阁东北的一座小山头
  for (const L of LANDS) {
    const dh = Math.hypot(x - L.x, z - L.z);
    if (dh < L.r + 6) h = Math.max(h, L.h - Math.max(0, dh - L.core) * L.slope + (fbm(x * 0.3, z * 0.3) - 0.5) * 0.3 * L.slope);
  }
  return h;
}

// ---------------------------------------------------------------- 岔路构建
for (const br of BRANCHES) {
  const resolve = (nd) => {
    if (nd.y === 'main') { const n = nearestMain(nd.x, nd.z); nd.y = segHeight(n.seg, n.t); }
    else if (nd.y === 'auto') nd.y = terrainBase(nd.x, nd.z);
  };
  br.nodes.forEach(resolve);
  const p = br.plaza;
  if (!p) {
    for (let i = 0; i < br.nodes.length - 1; i++) SEGMENTS.push(makeSeg(br.nodes[i], br.nodes[i + 1], { branch: br.id }));
    continue;
  }
  if (p.y === 'auto') p.y = terrainBase(p.x, p.z);
  // 平台入口接上最后一段
  const last = br.nodes[br.nodes.length - 1];
  const end = { x: p.x + (last.x - p.x) * (0.4 * p.r / Math.hypot(last.x - p.x, last.z - p.z)), z: p.z + (last.z - p.z) * (0.4 * p.r / Math.hypot(last.x - p.x, last.z - p.z)), y: p.y, w: last.w, t: last.t };
  const nodes = [...br.nodes, end];
  for (let i = 0; i < nodes.length - 1; i++) SEGMENTS.push(makeSeg(nodes[i], nodes[i + 1], { branch: br.id }));
  PLAZAS.push({ ...p, branch: br.id });
}
export const BRANCH_SEGS = SEGMENTS.filter((s) => s.branch);

// 可走面查询
export function walkInfo(x, z, nearY) {
  for (const p of PLAZAS) if (Math.hypot(x - p.x, z - p.z) < p.r) return { y: p.y, surface: SURFACE[p.t], type: p.t, plaza: p.name };
  let best = null, bestRatio = 1, bestDy = Infinity;
  for (const seg of SEGMENTS) {
    if (!usable(seg)) continue;
    if (x < Math.min(seg.a.x, seg.b.x) - 4 || x > Math.max(seg.a.x, seg.b.x) + 4) continue;
    const n = nearestOnSeg(seg, x, z);
    const ratio = n.d / seg.w;
    if (ratio >= 1) continue;
    if (nearY !== undefined) {
      // 多层：桥上与桥下的船道在平面上重叠，取离脚下最近的那一层
      const dy = Math.abs(segHeight(seg, n.t) - nearY);
      if (dy < bestDy - 0.6 || (Math.abs(dy - bestDy) <= 0.6 && ratio < bestRatio)) { bestDy = dy; bestRatio = ratio; best = { seg, n }; }
    } else if (ratio < bestRatio) { bestRatio = ratio; best = { seg, n }; }
  }
  if (!best) return null;
  const seg = best.seg;
  const stair = STAIR_TYPES.has(seg.t);
  const step = stair ? Math.min(stairCount(seg), Math.floor(best.n.t * (stairCount(seg) + 1))) : 0;
  return { y: segHeight(seg, best.n.t), surface: SURFACE[seg.t], type: seg.t, stair, step, branch: seg.branch };
}

// nearY：只在与脚下高度相近的那一层里走（不会从桥上掉进桥下的船道）
const layerOk = (seg, n, nearY) => nearY === undefined || Math.abs(segHeight(seg, n.t) - nearY) < 1.2;
export function constrain(x, z, radius = 0.28, nearY) {
  const r = radius;
  for (const o of OBSTACLES) {
    const dx = x - o.x, dz = z - o.z;
    const d = Math.hypot(dx, dz), min = o.r + r;
    if (d < min && d > 1e-5) { x = o.x + (dx / d) * min; z = o.z + (dz / d) * min; }
  }
  if (insideWalk(x, z, r, nearY)) return { x, z };
  let best = null, bd = Infinity;
  for (const seg of SEGMENTS) {
    if (!usable(seg)) continue;
    if (x < Math.min(seg.a.x, seg.b.x) - 6 || x > Math.max(seg.a.x, seg.b.x) + 6) continue;
    const n = nearestOnSeg(seg, x, z);
    if (!layerOk(seg, n, nearY)) continue;
    const lim = seg.w - r;
    if (lim <= 0) continue;
    let cx, cz;
    if (n.d < 1e-6) { cx = x; cz = z; } else { cx = n.px + ((x - n.px) / n.d) * lim; cz = n.pz + ((z - n.pz) / n.d) * lim; }
    const dd = Math.hypot(cx - x, cz - z);
    if (dd < bd) { bd = dd; best = { x: cx, z: cz }; }
  }
  for (const p of PLAZAS) {
    if (nearY !== undefined && Math.abs(p.y - nearY) > 1.2) continue;
    const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz) || 1e-6;
    const lim = p.r - r;
    const cx = p.x + (dx / d) * lim, cz = p.z + (dz / d) * lim;
    const dd = Math.hypot(cx - x, cz - z);
    if (dd < bd) { bd = dd; best = { x: cx, z: cz }; }
  }
  return best || { x, z };
}
function insideWalk(x, z, r, nearY) {
  for (const p of PLAZAS) if (Math.hypot(x - p.x, z - p.z) < p.r - r && (nearY === undefined || Math.abs(p.y - nearY) < 1.2)) return true;
  for (const seg of SEGMENTS) {
    if (!usable(seg)) continue;
    if (x < Math.min(seg.a.x, seg.b.x) - 4 || x > Math.max(seg.a.x, seg.b.x) + 4) continue;
    const n = nearestOnSeg(seg, x, z);
    if (n.d < seg.w - r && layerOk(seg, n, nearY)) return true;
  }
  return false;
}

// 小溪水面高度：沿溪取两岸地势略低处
export function creekLevel(x, z) { return terrainBase(x, z) - 0.4; }
export function poolLevel() { return PLAZAS.find((p) => p.name === 'falls').y - 0.45; }

export function terrainHeight(x, z) {
  let h = terrainBase(x, z);
  // 平台下方抬平
  for (const p of PLAZAS) {
    const d = Math.hypot(x - p.x, z - p.z);
    if (d < p.r + 1.6 && p.name !== 'waterPavilion' && p.name !== 'pavilion' && p.name !== 'pierhead' && !(GEO !== 1 && p.t === 'boardwalk')) {
      const k = 1 - smooth(p.r - 0.2, p.r + 1.6, d);
      h = h * (1 - k) + (p.y - 0.01) * k;
    }
  }
  const wm = waterMask(x, z);
  h = Math.max(h, LEVEL.minH ?? 0.08);
  h = h * (1 - wm) + (WATER_Y - 1.3) * wm;
  // 岔路：只按最近的一段压平两侧，路面高度与人物脚下严格一致（桥下留水）
  let bseg = null, bn = null;
  for (const seg of (LEVEL.height ? SEGMENTS : BRANCH_SEGS)) {
    if (seg.t === 'bridge' || seg.t === 'boat' || seg.t === 'geese' || (GEO !== 1 && seg.t === 'boardwalk')) continue;
    if (x < Math.min(seg.a.x, seg.b.x) - 4 || x > Math.max(seg.a.x, seg.b.x) + 4) continue;
    const n = nearestOnSeg(seg, x, z);
    if (!bn || n.d < bn.d) { bn = n; bseg = seg; }
  }
  if (bseg) {
    const k = 1 - smooth(bseg.w - 0.1, bseg.w + 2.4, bn.d);
    if (k > 0) h = h * (1 - k) + (segHeight(bseg, bn.t, false) - 0.02) * k;
  }
  // 山间溪流与水潭
  const cm = creekMask(x, z);
  if (cm > 0) h = h * (1 - cm) + (creekLevel(x, z) - 0.45) * cm;
  const pm = poolMask(x, z);
  if (pm > 0) h = h * (1 - pm) + (poolLevel() - 0.5) * pm;
  for (const p of PADS) {
    const d = Math.hypot((x - p.x) / p.rx, (z - p.z) / p.rz);
    if (d < 1.4) { const k = 1 - smooth(0.7, 1.35, d); h = h * (1 - k) + (p.y - 0.02) * k; }
  }
  // 卷三：栈道下的深谷（路面之下挖空，南侧一直落进云海）
  for (const c of LEVEL.cuts ?? []) {
    const kx = smooth(c.x0 - 1.5, c.x0 + 1, x) * (1 - smooth(c.x1 - 1, c.x1 + 1.5, x));
    const kz = smooth(c.z0, c.z0 + 1.5, z);
    if (kx * kz > 0) h -= c.depth * kx * kz;
  }
  return h;
}

// 船道的走向（摇船时顺着河道走）
export function laneDir(x, z) {
  let best = null, bd = Infinity;
  for (const seg of SEGMENTS) {
    if (seg.t !== 'boat') continue;
    if (x < Math.min(seg.a.x, seg.b.x) - 4 || x > Math.max(seg.a.x, seg.b.x) + 4) continue;
    const n = nearestOnSeg(seg, x, z);
    if (n.d < bd) { bd = n.d; best = seg; }
  }
  return best ? { x: best.ux, z: best.uz } : null;
}
