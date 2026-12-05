// 卷二《盛夏 · 弯河》与卷三《秋 · 麦田与远山》的地图（卷一 / 卷四的地图写在 route.js 里）。
// 坐标：x 向东（画面右），z 向南（朝镜头），y 向上，单位米。
// 设计思路（借鉴《奥日》）：
//   · 纵深与起伏：路不只是从左到右，会上坡、下台阶、拐进画面深处；高台、坡地、河谷分出前中后几层。
//   · 能力开路：先拿到“橹”才能下水，先折起栈道才能过沟，先让钟声散雾、召来雁群才能过谷。
//   · 环路与捷径：陆路和水路交错，桥下有船道；拿到新能力后，回头能到先前去不了的地方。
//   · 远处的地标：从开头就能望见终点（龙舟湖 / 北坡的寺与月台），一路被它牵着走。
const smooth = (e0, e1, v) => { const t = Math.max(0, Math.min(1, (v - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
function hash(x, z) { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); }
function noise(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz;
  const u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
  const a = hash(ix, iz), b = hash(ix + 1, iz), c = hash(ix, iz + 1), d = hash(ix + 1, iz + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
const fbm = (x, z) => noise(x, z) * 0.5 + noise(x * 2.1, z * 2.1) * 0.3 + noise(x * 4.3, z * 4.3) * 0.2;
// 椭圆高台：顶面平，四周坡下去
const plateau = (x, z, P) => {
  const d = Math.hypot((x - P.x) / P.rx, (z - P.z) / P.rz);
  return P.top * (1 - smooth(P.edge ?? 0.72, 1.0, d));
};
// 折线（带宽度）的最近距离与宽度
export function polyNearest(pts, x, z) {
  let best = { d: Infinity, w: 1, t: 0, i: 0, px: 0, pz: 0 };
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az, aw] = pts[i], [bx, bz, bw] = pts[i + 1];
    const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1e-6;
    let t = ((x - ax) * dx + (z - az) * dz) / L2; t = Math.max(0, Math.min(1, t));
    const px = ax + dx * t, pz = az + dz * t;
    const d = Math.hypot(x - px, z - pz);
    if (d < best.d) best = { d, w: aw + (bw - aw) * t, t, i, px, pz };
  }
  return best;
}
// Catmull-Rom 把粗折线变平滑
function smoothPoly(pts, n = 5) {
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      const f = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1]), p1[2] + (p2[2] - p1[2]) * t]);
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}

// ================================================================ 卷二 · 盛夏 · 弯河
// 一条大河在路的北边与南边之间来回弯：路在四处架桥跨过它（河在桥下是南北流向），
// 船道顺着整条河走，从四座桥下穿过。北岸高台上的桑园只能乘船上岸再登石阶；染坊在河心小岛上。
export const RIVER2 = smoothPoly([
  [-34, -12, 2.6], [-16, -11, 2.8], [-4, -10.4, 3.0], [4, -8.4, 3.0], [8, -3.6, 2.6], [8.2, 1.6, 2.6], [11, 6, 3.0],
  [18, 8.2, 3.6], [26, 7.8, 4.6], [33, 6, 3.0], [38.6, 2.8, 2.5], [40.2, -2, 2.4], [41.4, -6.4, 2.6], [46, -11, 3.0],
  [55, -12.8, 3.2], [66, -12.4, 3.0], [75, -9.6, 2.9], [80.8, -5.2, 2.5], [81.8, 0, 2.4], [83.6, 4.4, 2.6], [89, 7.4, 3.2],
  [98, 8.6, 4.9], [108, 8.0, 3.6], [116, 5.0, 2.8], [121.4, 0.4, 2.4], [122.6, -5, 2.6], [127, -9.2, 3.0], [136, -11.4, 3.6],
  [146, -12.6, 5.4], [158, -13.2, 7.2], [172, -13.2, 7.2], [196, -13, 7.2],
]);
export const ISLAND2 = { x: 98.6, z: 9.6, r: 2.5 }; // 河心小岛：染坊
const PLAT2 = [
  { x: 57.6, z: -0.6, rx: 7.6, rz: 5.0, top: 3.5 },   // 路上的小山岗（上台阶、下台阶，回望弯河）
  { x: 60.6, z: -22.6, rx: 7.4, rz: 4.8, top: 4.5 },  // 北岸桑园高台（乘船上岸再登石阶）
  { x: 110.6, z: -16.8, rx: 7.2, rz: 4.6, top: 4.3 }, // 镇后画坊高台（从镇上的石阶上去）
];
function water2(x, z) {
  const n = polyNearest(RIVER2, x, z);
  let m = 1 - smooth(n.w - 0.5, n.w + 0.6, n.d);
  m *= smooth(ISLAND2.r - 0.2, ISLAND2.r + 0.6, Math.hypot(x - ISLAND2.x, z - ISLAND2.z));
  return m;
}
function height2(x, z) {
  let h = 0.86 + (fbm(x * 0.08, z * 0.08) - 0.5) * 0.35;
  h += smooth(-22, -46, z) * (5 + fbm(x * 0.03, z * 0.05) * 9); // 北边远山
  h += smooth(10, 30, z) * 0.4;
  for (const P of PLAT2) h = Math.max(h, plateau(x, z, P));
  return h;
}
// 船道：顺着河中线，绕开河心小岛（从岛的北边过）
const LANE2 = (() => {
  const out = [];
  for (const [x, z] of RIVER2) {
    if (x < -6 || x > 156) continue;
    if (out.length && Math.hypot(x - out[out.length - 1].x, z - out[out.length - 1].z) < 3.0) continue;
    let zz = z;
    if (Math.hypot(x - ISLAND2.x, z - ISLAND2.z) < ISLAND2.r + 2.4) zz = ISLAND2.z - ISLAND2.r - 1.8;
    out.push({ x, z: zz, y: 0.12, w: 1.0, t: 'boat' });
  }
  return out;
})();
const laneZ = (x) => { for (let i = 0; i < LANE2.length - 1; i++) { const a = LANE2[i], b = LANE2[i + 1]; if ((x - a.x) * (x - b.x) <= 0) return a.z + (b.z - a.z) * ((x - a.x) / (b.x - a.x || 1)); } return LANE2[LANE2.length - 1].z; };
const dock = (id, x, inner) => ({ id, name: id, nodes: [{ x, z: laneZ(x), y: 0.12, w: 0.9, t: 'boardwalk', gate: 'boat' }, { x: inner[0], z: inner[1], y: 0.9, w: 0.9, t: 'boardwalk' }] });
const link = (id, a, b, t = 'gravel', w = 1.0) => ({ id, name: id, nodes: [{ x: a[0], z: a[1], y: 'main', w, t }, { x: b[0], z: b[1], y: 0.9, w, t }] });

export const LEVEL2 = {
  nodes: [
    { x: -14, z: -1.0, y: 'auto', w: 1.4, t: 'gravel' },
    { x: -4, z: -1.6, y: 'auto', w: 1.4, t: 'gravel' },
    { x: 4.4, z: -2.0, y: 0.9, w: 1.05, t: 'bridge', arch: 1.3, art: 'stone' },
    { x: 11.6, z: -2.0, y: 0.9, w: 1.4, t: 'gravel' },
    { x: 22, z: -1.2, y: 'auto', w: 1.4, t: 'gravel' },
    { x: 30, z: -1.8, y: 'auto', w: 1.4, t: 'gravel' },
    { x: 34.6, z: -2.0, y: 0.9, w: 1.4, t: 'gravel' },
    { x: 36.4, z: -2.0, y: 0.9, w: 1.05, t: 'bridge', arch: 1.3, art: 'stone' }, // 原为廊桥，改成与别处一样的石拱桥
    { x: 43.6, z: -2.0, y: 0.9, w: 1.4, t: 'gravel' },
    { x: 45.2, z: -2.0, y: 0.9, w: 1.4, t: 'gravel' },
    { x: 49.6, z: -1.6, y: 'auto', w: 1.3, t: 'stairs' },
    { x: 53.4, z: -1.0, y: 'auto', w: 1.4, t: 'gravel' },
    { x: 61.6, z: -0.8, y: 'auto', w: 1.3, t: 'stairs' },
    { x: 66.4, z: -1.2, y: 'auto', w: 1.4, t: 'gravel' },
    { x: 78.4, z: -2.0, y: 0.9, w: 1.05, t: 'bridge', arch: 1.3, art: 'stone' },
    { x: 85.6, z: -2.0, y: 0.9, w: 1.5, t: 'pavers' },
    { x: 96, z: -1.6, y: 0.9, w: 1.5, t: 'pavers' },
    { x: 108, z: -1.8, y: 0.9, w: 1.5, t: 'pavers' },
    { x: 118.4, z: -2.0, y: 0.9, w: 1.05, t: 'bridge', arch: 1.3, art: 'stone' },
    { x: 125.6, z: -2.0, y: 0.9, w: 1.4, t: 'gravel' },
    { x: 136, z: -1.4, y: 'auto', w: 1.4, t: 'gravel' },
    { x: 148, z: -1.0, y: 0.9, w: 1.6, t: 'pavers' },
    { x: 160, z: -0.8, y: 0.9, w: 1.6, t: 'pavers' },
    { x: 172, z: -1.2, y: 0.9, w: 1.6, t: 'pavers' },
  ],
  branches: [
    // 整条河上的船道（从渡口一直摇到龙舟湖，从四座桥下穿过）
    { id: 'canal', name: '水路', nodes: LANE2 },
    // 渡口：路边有栈桥伸到水里
    link('ferrylink', [-2, -1.6], [-2, -4.4], 'boardwalk', 0.9),
    dock('ferrydock', -2, [-2, -6.6]),
    // 荷塘：一条堤伸进南边的荷塘，尽头是看荷的小亭
    { id: 'lotus', name: '荷塘', nodes: [{ x: 23.6, z: -1.2, y: 'main', w: 0.9, t: 'gravel' }, { x: 24.6, z: 2.2, y: 0.9, w: 0.9, t: 'gravel' }, { x: 25.6, z: 4.4, y: 0.9, w: 0.85, t: 'boardwalk' }],
      plaza: { name: 'lotusview', x: 26, z: 6.6, r: 1.7, y: 0.9, t: 'boardwalk' } },
    // 桑园：船靠北岸，登石阶上高台
    dock('silkdock', 60, [60, -16.6]),
    { id: 'silk', name: '桑园高台', nodes: [{ x: 60, z: -16.6, y: 0.9, w: 0.9, t: 'boardwalk' }, { x: 60.2, z: -17.6, y: 0.9, w: 1.0, t: 'stairs' }, { x: 60.4, z: -19.8, y: 4.5, w: 1.0, t: 'pavers' }],
      plaza: { name: 'silkyard', x: 60.6, z: -22.4, r: 3.0, y: 4.5, t: 'pavers' } },
    // 染坊：河心小岛，只能乘船靠岸
    { id: 'dyedock', name: '染坊小岛', nodes: [{ x: 98.6, z: laneZ(98.6), y: 0.12, w: 0.9, t: 'boardwalk', gate: 'boat' }, { x: 98.6, z: 7.4, y: 0.9, w: 0.9, t: 'boardwalk' }],
      plaza: { name: 'dyeyard', x: 98.6, z: 9.6, r: 2.3, y: 0.9, t: 'pavers' } },
    // 镇上的码头（茶馆对面，河的北岸）
    link('townlink', [104, -1.8], [104, 1.8], 'pavers', 1.0),
    dock('towndock', 104, [104, 3.4]),
    // 画坊：镇后的石阶一路上到高台
    { id: 'studio', name: '画坊高台', nodes: [{ x: 106.4, z: -1.8, y: 'main', w: 1.0, t: 'pavers' }, { x: 106.6, z: -8.6, y: 0.9, w: 1.0, t: 'pavers' }, { x: 107.4, z: -10.8, y: 0.9, w: 1.0, t: 'stairs' }, { x: 108.4, z: -13.8, y: 4.3, w: 1.0, t: 'pavers' }],
      plaza: { name: 'studio', x: 110.4, z: -16.6, r: 3.0, y: 4.3, t: 'pavers' } },
    // 看龙舟的栈台
    link('racelink', [152, -1.0], [152, -4.4], 'boardwalk', 1.0),
    dock('racedock', 150, [151.4, -6.8]),
  ],
  plazas: [
    { name: 'ferry', x: -2, z: -5.6, r: 1.6, y: 0.9, t: 'boardwalk' },
    { name: 'teahouse', x: 101, z: -3.8, r: 2.0, y: 0.9, t: 'pavers' },
    { name: 'towndock', x: 104, z: 3.6, r: 1.5, y: 0.9, t: 'boardwalk' },
    { name: 'racepier', x: 152, z: -6.0, r: 1.9, y: 0.9, t: 'boardwalk' },
  ],
  buildings: [],
  pads: [],
  lands: [],
  zones: [
    { id: 'ferry', name: '河口渡头', x0: -99, x1: 16 },
    { id: 'lotus', name: '荷　塘', x0: 16, x1: 46 },
    { id: 'hill', name: '桑　岗', x0: 46, x1: 76 },
    { id: 'town', name: '水　镇', x0: 76, x1: 116 },
    { id: 'studio', name: '画坊高台', x0: 116, x1: 138 },
    { id: 'race', name: '龙舟湖', x0: 138, x1: 999 },
  ],
  height: height2,
  water: water2,
  waterY: 0,
  surfaces: { boat: 'water' },
  grass: ['#74a05e', '#93b46c'],
  cam: [[-99, 33, 19], [46, 32, 20], [60, 30, 21], [80, 33, 19], [140, 28, 22], [999, 26, 24]],
};

// ================================================================ 卷三 · 秋 · 麦田与远山
// 起伏的麦田一层层铺到远山脚下。路翻过小丘、下到谷里、穿过打谷场的村子；
// 栈道跨过溪沟，长长的石阶爬上北坡的古寺，雁桥飞越山谷，最后之字形绕上月台。
const PLAT3 = [
  { x: 14, z: -15, rx: 8, rz: 5, top: 4.2 },                // 茶坡
  { x: 46, z: -5.0, rx: 8.4, rz: 5.2, top: 2.3, edge: 0.6 }, // 打谷场的村子
  { x: 88, z: -4.4, rx: 7.4, rz: 5.0, top: 3.0 },           // 古驿（十字路口）
  { x: 92, z: -12.4, rx: 4.4, rz: 3.2, top: 3.6 },          // 马厩
  { x: 125, z: -25, rx: 10.8, rz: 5.8, top: 9.6 },           // 北坡古寺
  { x: 133, z: -23, rx: 4.0, rz: 3.4, top: 9.2 },           // 塔林
  { x: 165, z: -11.6, rx: 6.6, rz: 5.2, top: 7.0 },         // 月台山顶
];
export const GULLY3 = { x0: 61, x1: 69 };       // 溪沟（栈道）
export const VALLEY3 = { x0: 140.4, x1: 147.6 }; // 山谷（雁桥）
function height3(x, z) {
  // 起伏的田野：两三层大波浪叠在一起
  let h = 1.6 + Math.sin(x * 0.055 + 0.6) * 1.1 + Math.sin(x * 0.11 + z * 0.09) * 0.55 + (fbm(x * 0.06, z * 0.06) - 0.5) * 0.9;
  h += smooth(-16, -44, z) * (6 + fbm(x * 0.03, z * 0.04) * 10); // 北边的山
  h -= smooth(6, 26, z) * 1.2;                                      // 南边缓缓低下去
  for (const P of PLAT3) h = Math.max(h, plateau(x, z, P));
  // 溪沟与山谷
  const g = smooth(GULLY3.x0 - 1, GULLY3.x0 + 1.6, x) * (1 - smooth(GULLY3.x1 - 1.6, GULLY3.x1 + 1, x));
  h -= g * 5;
  const v = smooth(VALLEY3.x0 - 1, VALLEY3.x0 + 2, x) * (1 - smooth(VALLEY3.x1 - 2, VALLEY3.x1 + 1, x));
  h -= v * 9;
  return h;
}
// 栈道与雁桥两端的高度：取沟谷两岸的地面
const edgeY = (x) => height3(x, -2.0);
export const LEVEL3 = {
  nodes: [
    { x: -14, z: 0.6, y: 'auto', w: 1.4, t: 'needles' },
    { x: -2, z: -0.6, y: 'auto', w: 1.4, t: 'needles' },
    { x: 8, z: -3.6, y: 'auto', w: 1.4, t: 'gravel' },
    { x: 18, z: -2.4, y: 'auto', w: 1.4, t: 'gravel' },
    { x: 28, z: 0.8, y: 'auto', w: 1.4, t: 'gravel' },
    { x: 36, z: -1.4, y: 'auto', w: 1.3, t: 'stairs' },
    { x: 40, z: -2.6, y: 'auto', w: 1.6, t: 'gravel' },
    { x: 54, z: -2.4, y: 'auto', w: 1.4, t: 'gravel' },
    { x: 59.6, z: -2.0, y: edgeY(59.6), w: 1.0, t: 'boardwalk', gate: 'plank:1' },
    { x: 63.4, z: -2.0, y: (edgeY(59.6) + edgeY(70.4)) / 2, w: 1.0, t: 'boardwalk', gate: 'plank:2' },
    { x: 67.0, z: -2.0, y: (edgeY(59.6) + edgeY(70.4)) / 2, w: 1.0, t: 'boardwalk', gate: 'plank:3' },
    { x: 70.4, z: -2.0, y: edgeY(70.4), w: 1.4, t: 'gravel' },
    { x: 79, z: 0.4, y: 'auto', w: 1.4, t: 'gravel' },
    { x: 82.6, z: -1.6, y: 'auto', w: 1.3, t: 'stairs' },
    { x: 85, z: -2.6, y: 'auto', w: 1.6, t: 'pavers' },
    { x: 94, z: -2.6, y: 'auto', w: 1.4, t: 'gravel' },
    { x: 104, z: 0.6, y: 'auto', w: 1.4, t: 'gravel' },
    { x: 116, z: -1.0, y: 'auto', w: 1.4, t: 'gravel' },
    { x: 128, z: 0.0, y: 'auto', w: 1.4, t: 'gravel' },
    { x: 136, z: -2.0, y: 'auto', w: 1.3, t: 'gravel' },
    { x: 139.4, z: -2.2, y: edgeY(139.4), w: 1.0, t: 'geese', gate: 'geese' },
    { x: 148.6, z: -2.2, y: edgeY(148.6), w: 1.3, t: 'gravel' },
    // 上月台：两段真正往上爬的石阶，中间一处平台歇脚（原来前两段几乎是平的，看着像叠在一起的木框）
    { x: 154, z: -1.0, y: 'auto', w: 1.3, t: 'stairs' },
    { x: 158.6, z: -4.2, y: 4.0, w: 1.4, t: 'pavers' },
    { x: 159.6, z: -5.0, y: 4.0, w: 1.3, t: 'stairs' },
    { x: 160.4, z: -9.8, y: 7.0, w: 1.3, t: 'pavers' },
    { x: 172, z: -10.6, y: 7.0, w: 1.3, t: 'pavers' },
  ],
  branches: [
    // 茶坡：从路边拐进北面坡上
    { id: 'teahut', name: '茶坡', nodes: [{ x: 10, z: -4.0, y: 'main', w: 1.0, t: 'gravel' }, { x: 11, z: -8.4, y: 'auto', w: 1.0, t: 'stairs' }, { x: 12.4, z: -11.4, y: 'auto', w: 1.0, t: 'gravel' }],
      plaza: { name: 'teahut', x: 14, z: -15, r: 2.8, y: 'auto', t: 'gravel' } },
    // 麦田：田埂一直伸进南边的麦浪里，尽头有稻草人
    { id: 'field', name: '麦田', nodes: [{ x: 30, z: 0.6, y: 'main', w: 0.8, t: 'needles' }, { x: 31.6, z: 4.6, y: 'auto', w: 0.8, t: 'needles' }, { x: 34, z: 7.8, y: 'auto', w: 0.8, t: 'needles' }],
      plaza: { name: 'paddy', x: 35.4, z: 10.2, r: 2.4, y: 'auto', t: 'needles' } },
    // 打谷场
    { id: 'threshing', name: '打谷场', nodes: [{ x: 46, z: -2.4, y: 'main', w: 1.2, t: 'pavers' }],
      plaza: { name: 'threshing', x: 46.2, z: -6.4, r: 3.4, y: 'auto', t: 'pavers' } },
    // 古驿与马厩
    { id: 'station', name: '古驿', nodes: [{ x: 88, z: -2.6, y: 'main', w: 1.2, t: 'pavers' }],
      plaza: { name: 'station', x: 88.4, z: -5.4, r: 2.8, y: 'auto', t: 'pavers' } },
    { id: 'stable', name: '马厩', nodes: [{ x: 90.4, z: -7.6, y: 'auto', w: 1.0, t: 'gravel' }, { x: 91.6, z: -10.0, y: 'auto', w: 1.0, t: 'gravel' }],
      plaza: { name: 'stableyard', x: 92.4, z: -12.6, r: 2.6, y: 'auto', t: 'gravel' } },
    // 古寺：长长的石阶，从麦田一直爬到北坡上
    { id: 'temple', name: '北坡古寺', nodes: [
      { x: 116.6, z: -1.0, y: 'main', w: 1.0, t: 'gravel' }, { x: 117.4, z: -6.6, y: 'auto', w: 1.0, t: 'gravel' },
      { x: 118.6, z: -10.4, y: 'auto', w: 1.0, t: 'stairs' }, { x: 121.4, z: -14.4, y: 'auto', w: 1.0, t: 'gravel' },
      { x: 122.6, z: -17.4, y: 'auto', w: 1.0, t: 'stairs' }, { x: 123.6, z: -21.0, y: 9.6, w: 1.0, t: 'pavers' }],
      plaza: { name: 'templeyard', x: 125, z: -24.4, r: 3.4, y: 9.6, t: 'pavers' } },
    { id: 'pagodas', name: '后山塔林', nodes: [{ x: 128.2, z: -24.2, y: 9.6, w: 0.9, t: 'gravel' }, { x: 130.6, z: -23.4, y: 9.2, w: 0.9, t: 'gravel' }],
      plaza: { name: 'pagodas', x: 133, z: -23, r: 2.4, y: 9.2, t: 'gravel' } },
  ],
  plazas: [
    { name: 'moon', x: 165.4, z: -12.2, r: 4.0, y: 7.0, t: 'pavers' },
  ],
  buildings: [],
  pads: [],
  lands: [],
  zones: [
    { id: 'tea', name: '秋　坡', x0: -99, x1: 26 },
    { id: 'terrace', name: '麦　浪', x0: 26, x1: 40 },
    { id: 'village', name: '打谷场', x0: 40, x1: 58 },
    { id: 'plank', name: '溪沟栈道', x0: 58, x1: 76 },
    { id: 'station', name: '古　驿', x0: 76, x1: 108 },
    { id: 'temple', name: '北坡古寺', x0: 108, x1: 138 },
    { id: 'ridge', name: '雁　谷', x0: 138, x1: 152 },
    { id: 'moon', name: '月　台', x0: 152, x1: 999 },
  ],
  height: height3,
  water: () => 0,
  waterY: -2.2,   // 溪沟与山谷底下的水面（别处地面都高过它）
  minH: -20,
  surfaces: { geese: 'wood' },
  grass: ['#a6a25e', '#c8a95a'],
  cam: [[-99, 32, 20], [60, 31, 21], [110, 30, 22], [124, 28, 24], [150, 27, 24], [999, 26, 25]],
};
