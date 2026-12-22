// 卷三《山》：雨中茶山 → 梯田 → 竹林栈道（三段折页）→ 古驿 → 山寺（敲钟散雾）→ 云海山脊（召雁成桥）→ 月台（中秋）
import * as THREE from 'three';
import { Kit, G, NPC_H } from './kit.js';
import { buildField } from './fields.js';
import { PLAZAS, SEGMENTS, terrainHeight, walkInfo, openGate, OPEN, NODES } from '../route.js';
import { lines } from '../dialogue.js';
import { LORE } from '../lore.js';
import { readShelf, writeShelf, markDone } from '../vol.js';

const M = 'assets/build/b4/memory/';
const CHAPTERS = [
  { id: 'tea_granny', n: '第一折', title: '茶山 · 灰色的嫩芽', goal: '采一把茶垄上的嫩芽，带给茶亭里的阿婆' },
  { id: 'farmer', n: '第二折', title: '梯田 · 光着身的稻草人', goal: '找块布头，给田埂上的稻草人穿衣裳' },
  { id: 'weaver', n: '第三折', title: '栈道 · 断了的竹篾', goal: '把三段平贴在岩壁上的栈道一段段折起来' },
  { id: 'postmaster', n: '第四折', title: '古驿 · 灭了的驿灯', goal: '带着茶亭炉子里的火，去点亮驿灯' },
  { id: 'caravan_leader', n: '第五折', title: '马帮 · 哑了的铜铃', goal: '找回寺钟、石磬、风铎三种铃声' },
  { id: 'little_monk', n: '第六折', title: '山寺 · 不响的钟', goal: '在钟楼前按从低到高的次序敲响三口钟磬' },
  { id: 'moon', n: '第七折', title: '月台 · 中秋的灯', goal: '召雁过云海，到月台上为她点一盏孔明灯' },
];

export async function build(ctx) {
  const K = new Kit(ctx);
  const { ui, state: st, inter, audio, player: P, weather, depthLayer } = ctx;
  audio.zoneMusic = { tea: 'shan', terrace: 'shan', plank: 'shan', station: 'shan', temple: 'forest', ridge: 'tower', moon: 'shan' };
  const plaza = (n) => PLAZAS.find((p) => p.name === n);
  const ty = (x, z) => terrainHeight(x, z);
  const pathY = (x) => { const s = SEGMENTS.find((q) => q.main && x >= q.a.x && x <= q.b.x); if (!s) return 2; const t = (x - s.a.x) / (s.b.x - s.a.x); return s.a.y + (s.b.y - s.a.y) * t; };
  const NPCPOS = {};

  // ---------------------------------------------------------------- 远山：三层秋山，一路都望得见
  for (const [rel, z, y, h, step] of [['ch3/mountains_autumn_far', -150, 4, 36, 130], ['ch3/mountains_autumn_mid', -112, 4, 28, 100], ['ch3/mountains_autumn_near', -76, 5, 20, 70]]) {
    for (let x = -40; x < 230; x += step) K.card(rel, x, z, h, { y, ground: 0, edge: false, shadow: false, castShadow: false, popAt: -Infinity, fog: true });
  }
  // 秋天傍晚的天空长卷：淡金的云与雁阵，挂在最远的山后
  for (let x = -60; x < 240; x += 150) K.card('b5/ch3/sky_autumn', x, -185, 40, { y: 8, ground: 0, edge: false, shadow: false, castShadow: false, popAt: -Infinity, fog: false });
  // 北坡上的梯田（寺下的坡）
  for (const [rel, z, dy, h, x] of [['ch3/terraces_far', -40, 9, 8, 108], ['ch3/terraces_mid', -34, 6, 7, 100]]) {
    K.card(rel, x, z, h, { y: terrainHeight(x, z) + dy - 4, ground: 0, edge: false, shadow: false, castShadow: false, popAt: 70 });
  }

  // ---------------------------------------------------------------- 麦田：金色的麦浪铺满起伏的田野
  buildField(ctx.scene, { kind: 'wheat', count: 15000, size: 0.6, seed: 33, regions: [
    { x0: -16, x1: 28, z0: 1.5, z1: 13 }, { x0: 18, x1: 58, z0: 2, z1: 14, density: 1.3 }, { x0: 72, x1: 112, z0: 2.5, z1: 13 },
    { x0: 96, x1: 138, z0: 2, z1: 12 }, { x0: 29, x1: 40, z0: -12, z1: -5 }, { x0: 72, x1: 84, z0: -10, z1: -4 }, { x0: 98, x1: 116, z0: -10, z1: -4 },
    { x0: 150, x1: 172, z0: 1, z1: 10 },
  ] });

  // 近景：看得清麦穗的一层（路南的田）
  // 路边单独的几丛麦子：直立、吹弯、麦茬
  const WC = ['b5/ch3/wheat_clumps', [4, 2, 256, 256, 224]];
  for (let i = 0; i < 46; i++) {
    const x = -14 + ((i * 37.7) % 186), side = i % 2 ? 1 : -1;
    if ((x > 58 && x < 72) || (x > 138 && x < 150)) continue;
    const z = side * (2.4 + ((i * 1.7) % 1.6));
    if (walkInfo(x, z)) continue;
    const c = i % 8; K.cell(...WC, c % 4, Math.floor(c / 4), x, z, 0.8 + (i % 3) * 0.2, { y: ty(x, z), shadow: false, popAt: x - 10 });
  }

  // ---------------------------------------------------------------- 秋林：枫、银杏、柿子树、松，山石
  const S = ctx.scenery;
  S.scatter('pine', -14, 172, 16, -1, 7, 15);
  S.scatter('maple_red', -14, 172, 10, -1, 2.4, 8, { cx: true });
  S.scatter('maple_orange', -14, 172, 10, -1, 2.4, 8, { cx: true });
  S.scatter('ginkgo', 60, 172, 6, -1, 3, 10, { cx: true });
  S.scatter('rock', -14, 172, 10, -1, 1, 6);
  S.scatter('boulder_a', -14, 172, 5, 1, 0.6, 2.0, { cx: true });
  S.scatter('reeds_b', -14, 172, 8, 1, 0.3, 1.4, { cx: true });
  for (const P of [[125, -24.4], [165.4, -12.2], [14, -15]]) { S.ring('pine', P[0], P[1] - 2, 5, 10, 6, { cx: false, north: true }); S.ring('maple_red', P[0], P[1], 4.6, 8, 2, { north: true }); }
  // 前景：近处几簇麦穗与芦苇（景深虚化的前景层）
  for (const [x, c] of [[-6, 1], [22, 2], [52, 1], [96, 2], [134, 1], [158, 2]]) { // 前景只放狗尾草野菊与红枫枝（近处的大麦穗太抢眼）
    const f = K.cell('b5/ch3/foreground_autumn', [3, 1, 1024, 768, 768], c, 0, x, 14, 3.2, { y: ty(x, 14) - 0.5, shadow: false, edge: false, popAt: -Infinity });
    f.card.mesh.renderOrder = 5; f.card.fg = true;
  }

  // ---------------------------------------------------------------- 茶坡
  const th = plaza('teahut');
  // 茶园：茶亭东边的平地上，四行整整齐齐的茶垄（一行一张，左右对齐）
  for (const z of [-6.4, -8.0, -9.6, -11.2]) {
    K.card('ch3/tea_rows', 25.2, z, 2.8, { y: Math.min(ty(20, z), ty(30.4, z)) - 0.04, ground: 0.07, edge: true, shadow: false, castShadow: false, popAt: 10 });
  }
  K.card('ch3/tea_pavilion', th.x - 0.4, th.z - 2.6, 3.8, { y: th.y, block: 0.7 });
  // 路边的柿子树、桂花、竹丛（一路的秋色记号）
  for (const [x, z, c, h] of [[-8, -3.6, 13, 4.2], [18.0, -5.2, 13, 4.0], [58, -5.4, 11, 3.6], [76, -4.6, 9, 4.8], [100, -4.8, 13, 4.2], [130, -4.0, 9, 5], [150, -5.6, 14, 4]]) {
    const r = Math.floor(c / 4), col = c % 4;
    K.cell('ch3/props_mountain', G.props, col, r, x, z, h, { y: ty(x, z), popAt: x - 10 });
  }

  // ---------------------------------------------------------------- 打谷场的村子、麦田里的稻草人
  const pd = plaza('paddy'), ts = plaza('threshing');
  K.card('ch3/stilt_house', ts.x - 4.2, ts.z - 3.4, 4.2, { y: ty(ts.x - 4.2, ts.z - 3.4), castShadow: false, block: 0.6 });
  K.card('b5/ch3/farmhouse', ts.x + 5.2, ts.z - 2.4, 4.6, { y: ty(ts.x + 5.2, ts.z - 2.4), castShadow: false, block: 0.6 });
  K.card('b5/ch3/farmhouse', 34, -9.8, 3.6, { y: ty(34, -9.8), castShadow: false, flip: true });
  const HP = ['b5/ch3/harvest_props', G.props];
  const hp = (i, x, z, h, o = {}) => K.cell(...HP, i % 4, Math.floor(i / 4), x, z, h, { y: o.y ?? ty(x, z), popAt: x - 10, ...o });
  // 打谷场：晒着的麦子、石碾、连枷、扬谷风车、竹筛、谷仓、玉米串、柿饼架、水井
  hp(2, ts.x + 0.4, ts.z + 0.6, 1.0, { y: ts.y, shadow: false });
  hp(3, ts.x - 2.6, ts.z - 1.0, 1.1, { y: ts.y, block: 0.4 });
  hp(4, ts.x + 2.6, ts.z + 1.6, 1.0, { y: ts.y });
  hp(5, ts.x + 1.4, ts.z - 2.2, 1.7, { y: ts.y, block: 0.4 });
  hp(6, ts.x - 0.8, ts.z + 1.8, 0.7, { y: ts.y });
  hp(7, ts.x - 6.8, ts.z - 0.4, 2.4, { y: ty(ts.x - 6.8, ts.z - 0.4), block: 0.6 });
  hp(8, ts.x + 6.6, ts.z - 1.6, 1.4, { y: ty(ts.x + 6.6, ts.z - 1.6) });
  hp(9, ts.x - 4.2, ts.z + 1.6, 1.4, { y: ty(ts.x - 4.2, ts.z + 1.6) });
  hp(12, 37.6, -7.6, 1.6, { block: 0.4 });
  for (const [x, z, h] of [[pd.x + 2.0, pd.z - 0.8, 1.2], [pd.x + 3.2, pd.z + 0.4, 1.1], [26, 5.6, 1.2], [80, 6.4, 1.1], [104, 7.0, 1.2]]) hp(0, x, z, h, { y: ty(x, z) });   // 麦捆
  for (const [x, z, h] of [[pd.x - 3.4, pd.z - 1.6, 1.5], [74, -6.8, 1.6], [110, -7.2, 1.5], [160, 4.6, 1.4]]) hp(1, x, z, h);                                      // 草垛
  hp(10, 76, 6.0, 2.0); hp(11, 4.6, -7.0, 1.8); hp(14, 52.6, 3.2, 1.2);   // 彩色稻草人、牛车、田埂上的土地庙
  for (let x = 30; x <= 40; x += 3.2) hp(13, x, -12.4, 1.0, { shadow: false }); // 篱笆
  for (const [x, z] of [[-10, -12], [4, -11], [70, -13], [84, -13], [100, -13.6], [114, -13.4]]) hp(15, x, z, 4.4, { shadow: false }); // 白杨树行
  // 秋收的人：割麦、扬场、拾麦穗的孩子
  const HF = ['b5/ch3/harvest_folk', [4, 6, 320, 320, 296]];
  K.actor(...HF, 1, pd.x + 5.2, pd.z + 1.6, 2.2, { y: ty(pd.x + 5.2, pd.z + 1.6), fps: 2, popAt: -Infinity });
  K.actor(...HF, 1, 90, 8.4, 2.2, { y: ty(90, 8.4), fps: 1.8, flip: true, popAt: -Infinity });
  K.actor(...HF, 3, ts.x + 3.2, ts.z - 0.2, 2.3, { y: ts.y, fps: 1.6, popAt: -Infinity, block: 0.4 });
  const glean = K.actor(...HF, 5, 28, 7.4, 1.8, { y: ty(28, 7.4), fps: 2.2, popAt: -Infinity });
  K.hooks.push(() => { const g = glean.spr.group.position; g.x = 28 + Math.sin(K.t * 0.1) * 5; g.y = ty(g.x, g.z); });
  // 麻雀：田埂上啄食、一起飞起、落在彩色稻草人肩上
  const SP = ['b5/ch3/sparrows', [4, 3, 256, 256, 232]];
  for (const [x, z] of [[22, 3.0], [84, 3.4], [112, -3.0]]) K.actor(...SP, 0, x, z, 0.7, { y: ty(x, z), fps: 3, shadow: false, popAt: -Infinity });
  K.actor(...SP, 2, 76.1, 6.0, 0.7, { y: ty(76, 6) + 1.2, fps: 2, shadow: false, popAt: -Infinity });
  const flock = K.actor(...SP, 1, 40, 2, 1.0, { y: 4, fps: 6, pingpong: false, shadow: false, popAt: -Infinity });
  K.hooks.push((dt) => { const g = flock.spr.group.position; g.x += dt * 3.0; g.y = 4 + Math.sin(K.t * 0.8) * 0.8; if (g.x > 175) g.x = -14; });
  const scare = K.cell('ch3/interact_ch3', G.interact, 0, 0, pd.x - 1.0, pd.z - 1.2, 2.0, { y: pd.y });

  // ---------------------------------------------------------------- 木栈桥：手绘的桥面，下面是立在沟底的木桩与横撑
  const woodMat = new THREE.MeshLambertMaterial({ color: 0x8b5e3c });
  const trestle = (x0, x1, z, y0, y1, n) => {
    const decks = [];
    const L = (x1 - x0) / n;
    const frame = new THREE.Group();
    for (let k = 0; k <= n; k++) {
      const px = x0 + k * L + (k === 0 ? 0.25 : k === n ? -0.25 : 0);
      const yk = y0 + (y1 - y0) * (k / n);
      for (const pz of [z - 0.5, z + 0.5]) {
        const top = yk - 0.3, bot = Math.max(-2.5, ty(px, pz)) - 0.3;
        if (top - bot < 0.3) continue;
        const m = new THREE.Mesh(new THREE.BoxGeometry(0.18, top - bot, 0.18), woodMat);
        m.position.set(px, (top + bot) / 2, pz); frame.add(m);
      }
    }
    for (let k = 0; k < n; k++) {
      const a = x0 + k * L, cx = a + L / 2, yc = y0 + (y1 - y0) * ((k + 0.5) / n);
      const pxPerM = 700 / L, H = 768 / pxPerM;
      const spr = K.cell('ch3/plank_road', [2, 1, 768, 768, 768], 1, 0, cx, z + 0.2, H, { y: yc - 168 / pxPerM, shadow: false, edge: false, popAt: -Infinity });
      spr.group.visible = false;
      spr.group.rotation.z = Math.atan2(y1 - y0, x1 - x0); // 顺着两岸的高差斜一点，不做成台阶
      decks.push(spr);
      // 两道横撑：桩与桩之间，离桥面一米多
      const bot = Math.max(-2.5, ty(cx, z));
      if (yc - bot > 1.6) for (const pz of [z - 0.5, z + 0.5]) {
        const br = new THREE.Mesh(new THREE.BoxGeometry(L, 0.12, 0.1), woodMat);
        br.position.set(cx, yc - 1.3, pz); frame.add(br);
      }
    }
    scene.add(frame);
    return decks;
  };
  const { scene } = ctx;
  const planks = [];
  for (let i = 1; i <= 3; i++) {
    const seg = SEGMENTS.find((s) => s.gate === `plank:${i}`);
    const decks = trestle(seg.a.x, seg.b.x, seg.a.z, seg.a.y, seg.b.y, 1);
    const it = K.item({
      x: seg.a.x - 0.4, z: seg.a.z, y: seg.a.y, r: 2.2, promptY: 1.8, label: '铺上桥板',
      left: () => !OPEN.has(`plank:${i}`),
      use: (it) => {
        if (OPEN.has(`plank:${i}`)) return;
        P.playAction('fold', { face: { x: seg.b.x, z: seg.b.z }, dur: 1.0, hitAt: 0.7, onHit: () => {
          openGate(`plank:${i}`); st.flags.add(`plank:${i}`); decks.forEach((d) => { d.group.visible = true; }); audio.fold(); it.done = true;
          inter.spawnFx('fx/paint_bloom.png', { x: (seg.a.x + seg.b.x) / 2, y: seg.a.y + 0.4, z: seg.a.z + 0.3, row: 2, rows: 6, height: 1.6 });
          inter.unlockLore('zhandao', i === 1);
          ui.toast(`铺好第 ${i} 段栈桥`);
        } });
      },
    });
    planks.push({ i, seg, decks, it });
  }
  K.syncs.push(() => { for (const p of planks) { if (st.flags.has(`plank:${p.i}`)) { openGate(`plank:${p.i}`); p.decks.forEach((d) => { d.group.visible = true; }); p.it.done = true; } } });

  // ---------------------------------------------------------------- 古驿与马厩
  const stn = plaza('station'), sty = plaza('stableyard');
  K.card('ch3/post_station', stn.x, stn.z - 3.2, 4.4, { y: stn.y, block: 0.8 });
  K.card('ch3/stable', sty.x, sty.z - 2.6, 3.6, { y: sty.y, block: 0.7 });
  const stLamp = K.cell('ch3/interact_ch3', G.interact, 0, 1, stn.x - 2.2, stn.z - 0.6, 2.2, { y: stn.y, emissive: 0 });
  for (const [x, z, row, f] of [[sty.x - 1.6, sty.z - 0.6, 1, false], [sty.x + 2.0, sty.z + 0.2, 0, true]]) K.actor('ch3/horses', G.horses, row, x, z, 2.0, { y: sty.y, block: 0.6, fps: 2, flip: f });
  K.cell('ch3/props_mountain', G.props, 2, 1, sty.x + 0.4, sty.z - 1.8, 1.2, { y: sty.y }); // 拴马桩
  K.cell('ch3/props_mountain', G.props, 3, 1, sty.x - 2.8, sty.z + 0.8, 1.0, { y: sty.y });

  // ---------------------------------------------------------------- 山寺：山门、三口钟磬、雾
  const ty2 = plaza('templeyard'), pg = plaza('pagodas');
  K.card('ch3/temple_gate', ty2.x, ty2.z - 3.4, 4.8, { y: ty2.y, block: 0.9 });
  K.cell('ch3/props_mountain', G.props, 0, 2, ty2.x - 0.8, ty2.z + 1.6, 1.0, { y: ty2.y, block: 0.4 }); // 石香炉
  K.cell('ch3/props_mountain', G.props, 1, 2, ty2.x - 4.4, ty2.z - 5.4, 5.2, { y: ty(ty2.x - 4.4, ty2.z - 5.4) });              // 银杏
  K.cell('ch3/props_mountain', G.props, 3, 3, pg.x + 1.6, pg.z - 1.2, 2.4, { y: pg.y });                  // 经幢
  K.card('b5/missing/bell_tower', ty2.x - 6.2, ty2.z - 1.2, 4.4, { y: ty(ty2.x - 6.2, ty2.z - 1.2), castShadow: false, block: 0.7, popAt: 110 });
  K.card('b5/missing/drum_tower', ty2.x + 6.0, ty2.z - 1.2, 4.4, { y: ty(ty2.x + 6.0, ty2.z - 1.2), castShadow: false, block: 0.7, popAt: 110 });
  K.card('b5/missing/pagoda_small', pg.x - 1.4, pg.z - 1.8, 3.2, { y: pg.y, block: 0.4, popAt: 110 });
  K.card('b5/missing/pagoda_small', pg.x + 3.0, pg.z - 2.4, 2.4, { y: ty(pg.x + 3.0, pg.z - 2.4), popAt: 110, flip: true });
  const fog = [];
  for (let x = 132; x <= 156; x += 6) fog.push(K.card('ch3/fog_sheet', x, -3.4, 6, { y: pathY(Math.min(150, x)) - 3, ground: 0, edge: false, shadow: false, castShadow: false, popAt: -Infinity, opacity: 0.8 }));
  const fogOn = () => !st.helped.has('little_monk');
  K.hooks.push((dt) => { for (const f of fog) { const o = f.mat.uniforms.uOpacity.value; const want = fogOn() ? 0.8 : 0; f.setOpacity(o + (want - o) * Math.min(1, dt * 0.8)); f.group.visible = o > 0.01; } });

  // 钟磬：三口（大钟低、石磬中、风铎高），在寺前按低→高的次序敲
  const BELLS = [
    { id: 'bell:temple', col: 0, x: ty2.x - 2.6, z: ty2.z - 1.4, y: ty2.y, h: 1.8, name: '寺钟', pitch: 0 },
    { id: 'bell:stone', col: 1, x: ty2.x - 0.8, z: ty2.z - 1.8, y: ty2.y, h: 1.4, name: '石磬', pitch: 1 },
    { id: 'bell:eave', col: 3, x: ty2.x + 0.8, z: ty2.z - 1.6, y: ty2.y, h: 1.2, name: '风铎', pitch: 2 },
  ];
  const ringSeq = [];
  for (const b of BELLS) {
    const spr = K.cell('ch3/bells', G.bells, b.col, 0, b.x, b.z, b.h, { y: b.y, shadow: false });
    K.item({
      x: b.x, z: b.z + 0.7, y: b.y, r: 2.2, promptY: b.h + 0.4, label: `敲${b.name}`,
      use: () => {
        P.playAction('gesture', { row: 2, face: b, dur: 0.8, hitAt: 0.4, onHit: () => {
          spr.setFrame(b.col, 1); setTimeout(() => spr.setFrame(b.col, 0), 900);
          audio.gong(undefined, [1, 0.7, 0.45][b.pitch]);
          if (!K.has(b.id)) { K.give(b.id, `拾得一声「${b.name}」`); inter.unlockLore('zhonggu', true); }
          // 寺前三口按低→高的次序敲：雾就散了（小沙弥的心愿）
          ringSeq.push(b.pitch); if (ringSeq.length > 3) ringSeq.shift();
          if (ringSeq.join() === '0,1,2' && !st.flags.has('bells')) { st.flags.add('bells'); ui.toast('钟、磬、铎，一声比一声高——山里的雾开始散了。'); }
        } });
      },
    });
  }

  // ---------------------------------------------------------------- 画中人
  const npc = (def) => { NPCPOS[def.id] = { x: def.x, z: def.z }; return K.npc(def); };
  npc({ id: 'tea_granny', sheet: 'ch3/npc_tea_granny', x: th.x + 1.6, z: th.z - 0.6, y: th.y, need: () => K.has('tea'), gift: '炉子里的一点火', lore: ['caicha', 'liudacha'], bloom: 0, after: () => st.items.add('ember') , memory: [M + 'ch3_1.jpg', '那年秋雨，她淋湿了爬上茶坡，阿婆递来一碗热茶。', '往事　一'] });
  npc({ id: 'farmer', sheet: 'ch3/npc_farmer', x: pd.x + 1.4, z: pd.z - 0.6, y: pd.y, need: () => K.has('rag'), gift: '一顶斗笠', lore: ['titian', 'daocaoren', 'douli'], bloom: 2, after: () => { scare.setFrame(1, 0); st.items.add('hat'); } , memory: [M + 'ch3_2.jpg', '她坐在田埂上，把一整片麦浪画进了画夹。', '往事　二'] });
  npc({ id: 'weaver', sheet: 'ch3/npc_weaver', x: 56.6, z: -3.4, y: pathY(56.6), need: () => [1, 2, 3].every((i) => OPEN.has(`plank:${i}`)), gift: '竹编画筒', lore: ['zhandao', 'diaojiaolou'] , memory: [M + 'ch3_3.jpg', '画夹从栈道上掉下去，是竹编匠下到溪沟里替她捡回来的。', '往事　三'] });
  npc({ id: 'postmaster', sheet: 'ch3/npc_postmaster', x: stn.x + 0.6, z: stn.z - 1.2, y: stn.y, need: () => K.has('ember'), gift: '一封盖着驿戳的信', lore: ['yizhan', 'hongyan'], bloom: 3, after: () => stLamp.setFrame(1, 1) , memory: [M + 'ch3_4.jpg', '她发着烧倒在驿站门口，老驿丞提着灯出来。', '往事　四'] });
  npc({ id: 'caravan_leader', sheet: 'ch3/npc_caravan_leader', x: sty.x + 0.4, z: sty.z + 0.4, y: sty.y, need: () => BELLS.every((b) => K.has(b.id)), gift: '马帮铃', lore: ['chamagudao', 'mabang'] , memory: [M + 'ch3_5.jpg', '马帮驮着她，翻过了下雪前的最后一个山口。', '往事　五'] });
  npc({ id: 'little_monk', sheet: 'ch3/npc_little_monk', x: ty2.x + 2.6, z: ty2.z - 0.4, y: ty2.y, need: () => st.flags.has('bells'), gift: '一片银杏叶书签', lore: ['yinxing', 'yunhai'] , memory: [M + 'ch3_6.jpg', '晨钟响起来的时候，她在古寺里醒了，烧也退了。', '往事　六'] });
  npc({ id: 'herbalist', sheet: 'ch3/npc_herbalist', x: pg.x + 0.6, z: pg.z + 0.4, y: pg.y, need: () => K.has('herb'), gift: '一包退烧的草药', lore: ['chongyang'] });

  // ---------------------------------------------------------------- 采茶、布头、草药
  K.pickup({ id: 'tea', x: th.x + 2.6, z: th.z + 0.8, y: th.y, dz: 0.4, label: '采一把嫩芽', msg: '采得「茶青」——一芽一叶', sprite: ['ch3/interact_ch3', G.interact, 2, 0, 1.0], blob: [0, 0], bloom: 0, lore: ['caicha'] });
  K.pickup({ id: 'rag', x: ts.x - 1.6, z: ts.z - 2.2, y: ts.y, dz: 1.0, label: '拾起晾着的花布', msg: '拾得一块花布头', sprite: ['ch3/props_mountain', G.props, 1, 1, 1.4], act: 'gesture' });
  K.pickup({ id: 'herb', x: 137.6, z: -0.2, y: pathY(137.6), dz: -1.2, label: '采崖边的草药', msg: '采得一株草药', sprite: ['ch3/props_mountain', G.props, 0, 3, 1.0], act: 'gesture' });

  // ---------------------------------------------------------------- 收集：雁羽（7，每处一根；集齐得「麦金」）、茶（6）
  const FE = [[8, -2.6], [33, 5.8], [50, -2.0], [64, -2.0], [96, -2.0], [128, 0.6], [168, -10.4]];
  const FE_AT = ['茶坡', '麦浪', '打谷场', '溪沟栈桥', '古驿', '北坡古寺', '月台'];
  const featherN = () => [...st.letters].filter((k) => k < 7).length;
  FE.forEach(([x, z], i) => K.collect({ set: 'letters', key: i, x, z, y: walkInfo(x, z)?.y ?? ty(x, z), sheet: ['ch3/goose_feathers', G.feathers], col: i % 6, row: Math.floor(i / 6), h: 0.55, label: '拾一根雁羽', lore: 'hongyan',
    msg: () => { ui.toast(`雁羽 ${featherN()} / 7`); if (featherN() >= 7) K.awardDye('maijin', '麦金'); } }));
  K.syncs.push(() => { if (featherN() >= 7) K.awardDye('maijin', '麦金'); });
  const TE = [[th.x - 1.2, th.z + 1.0, th.y], [pd.x - 0.2, pd.z + 1.2, pd.y], [stn.x - 0.8, stn.z + 1.2, stn.y], [sty.x - 0.6, sty.z + 1.4, sty.y], [ty2.x - 0.4, ty2.z + 1.4, ty2.y], [pg.x - 1.4, pg.z + 1.0, pg.y]];
  const TEA_N = ['绿茶', '白茶', '黄茶', '青茶', '红茶', '黑茶'];
  TE.forEach(([x, z, y], i) => K.collect({ set: 'lattices', key: i, x, z, y, sheet: ['ch3/teas', G.teas], col: i, row: 0, h: 0.6, label: '拾一包茶', lore: 'liudacha', msg: (n) => ui.toast(`寻得「${TEA_N[i]}」　六大茶类 ${n} / 6`) }));

  // ---------------------------------------------------------------- 山村秋天的细节：东西摆在人会用到它的地方
  for (const g of ['grass_c', 'grass_d']) { S.scatter(g, -14, 172, 8, 1, 0.2, 2.0, { cx: true }); S.scatter(g, -14, 172, 8, -1, 0.2, 2.0, { cx: true }); }
  S.scatter('flower_yellow', -14, 172, 10, -1, 0.3, 2.6, { cx: true }); // 路边的野菊
  S.scatter('mushroom_a', -14, 140, 6, -1, 2.5, 7, { cx: true });       // 松林下的蘑菇
  S.scatter('mushroom_b', -14, 140, 4, -1, 2.5, 7, { cx: true });
  // 茶园前一道竹篱笆，篱边放着采茶的竹篮
  { const m = ctx.meta.cx.bamboo_fence, fw = 0.75 * (m.w / m.h) * 0.96; for (let x = 20.4; x <= 30.4; x += fw) S.addCx('bamboo_fence', x, -5.3, { height: 0.75, jitter: false }); }
  { const p = K.pathSpot(22.6, -1, 0.5); S.addCx('basket', p.x, p.z, { height: 0.45 }); }
  // 农家小院：屋旁码着过冬的柴，井边一口水缸
  S.addCx('firewood', ts.x + 7.8, ts.z - 1.0, { height: 0.9 });
  S.addCx('firewood', 37.2, -10.6, { height: 0.8 });
  S.addCx('water_jar', 38.8, -7.0, { height: 0.75 });
  // 古驿：门前一口水缸、一块上马石
  S.addCx('water_jar', stn.x + 2.8, stn.z - 1.4, { height: 0.8, y: stn.y - 0.03 });
  S.addCx('seat_stone', stn.x - 3.0, stn.z + 0.6, { height: 0.55, y: stn.y - 0.03 });
  // 溪沟底：几块被水冲圆的石头
  for (const [x, z, n] of [[62.6, -4.6, 'poolrock'], [66.8, -0.2, 'boulder_b'], [64.4, 1.6, 'pebbles_c']]) S.addCx(n, x, z, { height: n === 'pebbles_c' ? 0.5 : 0.9 });
  // 古寺：山门前一对石灯，侧边一通石碑
  for (const sd of [-1, 1]) S.addCx('stone_lantern', ty2.x + sd * 3.2, ty2.z + 1.4, { height: 1.3, y: ty2.y - 0.03, jitter: false });
  S.addCx('stele', ty2.x + 4.4, ty2.z + 0.2, { height: 1.4, y: ty2.y - 0.03 });
  // 月台：临崖一侧一道石栏杆（石阶上来的那一段留空）
  { const mp = plaza('moon'), m = ctx.meta.cx.stone_rail, rw = 0.75 * (m.w / m.h) * 0.97;
    for (let x = mp.x - 3.0; x <= mp.x + 3.4; x += rw) S.addCx('stone_rail', x, mp.z + 4.3, { height: 0.75, y: mp.y - 0.03, jitter: false }); }

  // ---------------------------------------------------------------- 拾遗：秋天的生灵与草木标本
  const C3 = 'assets/build/b4/ch3/creatures_ch3.png', LV = 'assets/build/cx/leaves.png';
  const G_C3 = [4, 5, 256, 256, 232], G_LV = [4, 3, 362, 362, 340];
  const L6 = 'assets/build/b6/ch3/life_autumn.png', P6 = 'assets/build/b6/ch3/plants_autumn.png', G6 = [6, 1, 256, 256, 222];
  const LIFE3 = [
    { id: 'sparrow3', name: '麻雀', f: 0, text: '麦子熟了，麻雀成群落在田埂上啄食掉下的麦粒。稻草人就是给它们看的。' },
    { id: 'geese', name: '大雁', f: 1, text: '秋天大雁往南飞，排成“一”字或“人”字。古人说鸿雁能传书，“云中谁寄锦书来”。' },
    { id: 'horse', name: '马', f: 2, text: '茶马古道上，马帮驮着茶叶翻山越岭，一走就是几个月。领头的马脖子上挂着铜铃。' },
    { id: 'squirrel', name: '松鼠', f: 3, text: '秋天的松鼠忙着把松子、橡果埋进土里过冬。忘了挖出来的，第二年就长成了小树。' },
    { id: 'cricket', name: '蟋蟀', f: 4, text: '“七月在野，八月在宇，九月在户，十月蟋蟀入我床下。”天越冷，蟋蟀叫得离人越近。' },
    { id: 'hare', name: '野兔', f: 5, text: '麦子收完，田里空了，野兔就出来找落下的麦穗。“狡兔三窟”，它的窝不止一个出口。' },
  ].map((l) => ({ ...l, img: { s: L6, c: 6, r: 1, f: [l.f, 0] } }));
  const mnP = plaza('moon');
  const PLANT3 = [
    { id: 'wheat', name: '麦穗', img: { s: P6, c: 6, r: 1, f: [0, 0] }, text: '“谁知盘中餐，粒粒皆辛苦。”一株麦子从播种到收割要大半年，北方的麦子秋播夏收。', at: () => ({ x: pd.x + 1.6, z: pd.z + 0.6, y: pd.y }), spr: ['b5/ch3/wheat_clumps', [4, 2, 256, 256, 224], 0, 0, 0.7] },
    { id: 'leaf_maple', name: '枫叶', lore: 'leaf_maple', img: { s: P6, c: 6, r: 1, f: [1, 0] }, at: () => K.pathSpot(76, 1), spr: [LV, G_LV, 1, 0, 0.45] },
    { id: 'leaf_ginkgo', name: '银杏叶', lore: 'leaf_ginkgo', img: { s: P6, c: 6, r: 1, f: [2, 0] }, at: () => ({ x: ty2.x + 1.6, z: ty2.z + 1.4, y: ty2.y }), spr: [LV, G_LV, 2, 0, 0.45] },
    { id: 'leaf_persimmon', name: '柿叶', lore: 'leaf_persimmon', img: { s: P6, c: 6, r: 1, f: [3, 0] }, at: () => K.pathSpot(18.6, -1), spr: [LV, G_LV, 2, 2, 0.45] },
    { id: 'leaf_osmanthus', name: '桂花枝', lore: 'leaf_osmanthus', img: { s: P6, c: 6, r: 1, f: [4, 0] }, at: () => ({ x: mnP.x - 3.4, z: mnP.z - 0.6, y: mnP.y }), spr: [LV, G_LV, 1, 2, 0.45] },
    { id: 'tealeaf', name: '茶叶', img: { s: P6, c: 6, r: 1, f: [5, 0] }, text: '“一芽一叶”最嫩。采下的鲜叶要杀青、揉捻、干燥，才成了能泡的茶。', at: () => K.pathSpot(26, -1), spr: ['ch3/teas', G.teas, 0, 1, 0.5] },
  ];
  // 生灵：都放在路边、广场上走得到的地方
  { const p = K.pathSpot(18.6, -1, 1.4); K.observe({ key: 'v3:squirrel', name: '松鼠', ...K.pathSpot(18.6, -1), actor: [C3, G_C3, 0, 0.7, { fps: 3 }], ax: p.x + 0.8, az: p.z - 0.2, ay: p.y }); }
  K.cell(L6, G6, 4, 0, pd.x - 2.4, pd.z + 0.2, 0.28, { y: pd.y, shadow: false, popAt: -Infinity });
  K.observe({ key: 'v3:cricket', name: '蟋蟀', x: pd.x - 1.8, z: pd.z + 0.6, y: pd.y, r: 2.0 });
  { const q = K.pathSpot(40, 1, 1.3); K.cell(L6, G6, 5, 0, q.x, q.z, 0.6, { y: q.y, popAt: -Infinity }); K.observe({ key: 'v3:hare', name: '野兔', ...K.pathSpot(40, 1, 0.1) }); }
  K.observe({ key: 'v3:sparrow3', name: '麻雀', ...K.pathSpot(22, 1) });
  K.observe({ key: 'v3:geese', name: '大雁', ...K.pathSpot(135, 1), r: 2.4 });
  K.observe({ key: 'v3:horse', name: '马', x: sty.x, z: sty.z + 1.2, y: sty.y, r: 2.4 });
  for (const p of PLANT3) {
    const at = p.at();
    K.specimen({ key: `v3:${p.id}`, name: p.name, x: at.x, z: at.z, y: at.y, sprite: p.spr, label: `拾${p.name}` });
  }

  // ---------------------------------------------------------------- 云海山谷：雾散之后，架起一座木栈桥
  const gseg = SEGMENTS.find((s) => s.gate === 'geese');
  const gdecks = trestle(gseg.a.x, gseg.b.x, gseg.a.z, gseg.a.y, gseg.b.y, 3);
  const vflock = K.card('ch3/geese_v', 120, -30, 6, { y: 22, ground: 0, edge: false, shadow: false, castShadow: false, popAt: -Infinity });
  K.hooks.push((dt) => { vflock.group.position.x += dt * 2.2; if (vflock.group.position.x > 200) vflock.group.position.x = 60; });
  const gIt = K.item({
    x: gseg.a.x - 0.6, z: gseg.a.z, y: gseg.a.y, r: 2.4, promptY: 1.8, label: () => (st.helped.has('little_monk') ? '架起栈桥' : '雾里看不见对岸'),
    left: () => !OPEN.has('geese'),
    use: (it) => {
      if (OPEN.has('geese')) return;
      if (!st.helped.has('little_monk')) { ui.toast('谷里雾太大了，先去北坡的古寺，让钟声把雾推开。'); return; }
      P.playAction('fold', { face: { x: gseg.b.x, z: gseg.b.z }, dur: 1.0, hitAt: 0.7, onHit: () => { it.done = true; openGeese(false); } });
    },
  });
  const openGeese = (quiet) => {
    openGate('geese'); st.flags.add('geese'); gIt.done = true; gdecks.forEach((d) => { d.group.visible = true; });
    if (!quiet) { audio.fold(); ui.toast('雾散了。你把木板一块块铺过山谷，对岸就是月台山。'); inter.unlockLore('zhandao', true); }
  };
  K.syncs.push(() => { if (st.flags.has('geese')) openGeese(true); });

  // ---------------------------------------------------------------- 月台：中秋，月亮、孔明灯、她
  const mn = plaza('moon');
  K.card('ch3/moon', mn.x + 10, -70, 14, { y: mn.y + 5, ground: 0, edge: false, shadow: false, castShadow: false, popAt: -Infinity, emissive: 1, fog: false });
  for (const [c, r, dx, dz, h] of [[0, 0, -3.0, -1.6, 1.0], [1, 0, -1.4, -2.2, 0.8], [2, 0, 2.6, -2.0, 0.9], [3, 0, 0.2, -2.6, 1.0], [3, 1, 3.4, -0.4, 1.4]]) K.cell('ch3/mid_autumn_items', G.items8, c, r, mn.x + dx, mn.z + dz, h, { y: mn.y });
  K.cell('ch3/props_mountain', G.props, 3, 2, mn.x - 4.6, mn.z - 2.6, 4.2, { y: mn.y }); // 桂花树
  K.card('b5/missing/moon_terrace', mn.x, mn.z - 3.6, 2.8, { y: mn.y, ground: 0.047, castShadow: false, popAt: -Infinity });
  const herF = K.actor('common/daughter_now_faded', [4, 2, 320, 320, 296], 1, mn.x + 1.6, mn.z - 1.0, NPC_H, { y: mn.y, fps: 1.6, popAt: -Infinity });
  const her = K.actor('common/daughter_now', G.char, 5, mn.x + 1.6, mn.z - 1.0, NPC_H, { y: mn.y, fps: 1.6, popAt: -Infinity });
  her.spr.group.visible = false;
  const lantern = K.cell('ch3/interact_ch3', G.interact, 0, 2, mn.x - 0.6, mn.z + 0.4, 1.2, { y: mn.y });
  NPCPOS.moon = { x: mn.x, z: mn.z };
  // 做月饼
  K.item({
    x: mn.x - 1.4, z: mn.z - 1.4, y: mn.y, r: 2.0, promptY: 1.6, label: () => (K.has('mooncake') ? '再做一个月饼' : '做月饼'),
    left: () => !K.has('mooncake'),
    use: async () => {
      const ok = await K.sequence({ title: '做　月　饼', text: '按顺序选出做月饼的步骤', sheet: 'ch3/mooncake_game', g: G.steps4, count: 4, names: ['揉面', '包馅', '压模', '烤好'] });
      if (ok) { K.give('mooncake', '一盘月饼'); inter.unlockLore('yuebing', true); inter.unlockLore('tuerye'); }
    },
  });
  K.colorFrom('whole', mn.x, mn.y, mn.z, () => st.flags.has('v3done')); // 放起孔明灯，整卷复色
  const finale = async (quiet) => {
    st.flags.add('v3done'); st.helped.add('moon');
    lantern.setFrame(1, 2);
    herF.spr.group.visible = false; her.spr.group.visible = true;
    if (quiet) return;
    P.playAction('gesture', { row: 5, face: { x: mn.x, z: mn.z - 3 }, dur: 1.3, hitAt: 0.7 });
    audio.restore();
    for (let k = 0; k < 12; k++) setTimeout(() => K.puff('ch3/sky_lanterns_fly', G.sky, k % 4, k < 4 ? 0 : 1, mn.x - 6 + Math.random() * 14, mn.y + 1 + Math.random() * 2, mn.z - 4 - Math.random() * 10, { height: k < 4 ? 1.2 : 0.6, dur: 9, rise: 0.9, emissive: 0.9, vx: 0.3 }), k * 350);
    await ui.say(lines('daughter_faded.moon'));
    inter.unlockLore('kongmingdeng', true);
    setTimeout(() => inter.unlockLore('zhongqiu'), 600);
    await ui.say(lines('daughter.moon'));
    ui.memoryImg(M + 'ch3_7.jpg', '中秋夜，她在山顶抬起头，看见很远很远的地方有一点灯火。', '往事　七');
    if (K.lampObj) { K.lampObj.row = 0; K.lampObj.hold = true; }
    markDone(3);
    ui.refreshJournal();
    setTimeout(() => ui.ending('fin'), 6000);
  };
  K.item({
    x: mn.x - 0.6, z: mn.z + 1.2, y: mn.y, r: 2.4, promptY: 1.8,
    label: () => (st.flags.has('v3done') ? '看月亮' : '点一盏孔明灯'),
    left: () => !st.flags.has('v3done'),
    use: () => {
      if (st.flags.has('v3done')) return;
      const left = CHAPTERS.slice(0, 6).filter((c) => !st.helped.has(c.id)).length;
      if (left > 2) { ui.toast(`孔明灯的纸还是灰的。山里还有 ${left} 位画中人等你补色。`); return; }
      finale(false);
    },
  });
  K.syncs.push(() => { if (st.flags.has('v3done')) finale(true); });

  // ---------------------------------------------------------------- 熄灭的纸灯：挂在月台上，中秋夜重新亮起
  const lamp = K.lamp(mn.x + 3.0, mn.z - 1.2, null, { y: mn.y + 2.0 });
  lamp.row = 1; // 被雨打湿、熄灭
  K.hooks.push(() => { if (!st.flags.has('v3done')) lamp.spr.setFrame(1, 1); });

  // ---------------------------------------------------------------- 天气：前半卷秋雨，过了山脊转晴，月台是夜
  let wstage = '';
  K.hooks.push(() => {
    if (ui.settings.weather !== 'auto') return;
    const want = P.x > 150 ? 'night' : P.x > 104 ? 'dusk' : P.x > 58 ? 'noon' : 'rain'; // 秋雨→晴→黄昏→中秋夜
    if (want !== wstage) { wstage = want; weather.set(want); audio.setWeather(want); }
  });

  // 开场
  K.hooks.push(() => { if (!st.flags.has('v3open') && P.enabled) { st.flags.add('v3open'); setTimeout(() => ui.say(lines('v3.open')), 800); } });
  K.sight('guihua', plaza('moon').x - 4.0, plaza('moon').z - 1.6, 3.0); // 月台上的桂花树
  K.sight('titian', 34, -2, 3.0); K.sight('yunhai', 134, -1, 3.0); K.sight('chamagudao', 84, -1, 3.0);

  return {
    title: { n: '卷三', sub: '麦田与远山 · 秋', intro: '秋雨下了七天，纸灯被浇灭了，书也湿透了。<br><br>她走过一望无际的麦田，在远山脚下迷了路，发着烧。你替她把路一段段找回来：茶坡、麦浪、打谷场、溪沟、古驿、北坡古寺，直到中秋的月亮升起来。' },
    ui: {
      chapters: CHAPTERS,
      done: (c) => st.helped.has(c.id),
      help: [['E　铺桥板', '溪沟、山谷边上，按 E 把桥板铺过去'], ['钟磬', '古寺前三口钟磬，按从低到高（寺钟、石磬、风铎）的次序敲']],
      journal: {
        vol: '卷三 · 秋',
        stats: () => [['画中人', `${CHAPTERS.filter((c) => c.id === 'moon' ? st.flags.has('v3done') : st.helped.has(c.id)).length}/7`], ['栈桥', `${[1, 2, 3].filter((i) => st.flags.has(`plank:${i}`)).length + (st.flags.has('geese') ? 1 : 0)}/4`]],
        key: { title: '关键物', items: [
          { name: '茶青', img: { s: 'assets/build/b4/ch3/interact_ch3.png', c: 4, r: 4, f: [2, 0] }, has: () => K.has('tea') },
          { name: '花布头', img: { s: 'assets/build/b4/ch3/props_mountain.png', c: 4, r: 4, f: [1, 1] }, has: () => K.has('rag') },
          { name: '炉火', img: { s: 'assets/build/b4/ch3/interact_ch3.png', c: 4, r: 4, f: [1, 1] }, has: () => st.items.has('ember') },
          ...[['bell:temple', '寺钟', 0], ['bell:stone', '石磬', 1], ['bell:eave', '风铎', 3]].map(([id, n, c]) => ({ name: n, img: { s: 'assets/build/b4/ch3/bells.png', c: 4, r: 2, f: [c, 0] }, has: () => K.has(id) })),
          { name: '草药', img: { s: 'assets/build/b4/ch3/props_mountain.png', c: 4, r: 4, f: [0, 3] }, has: () => K.has('herb') },
          { name: '月饼', img: { s: 'assets/build/b4/ch3/mid_autumn_items.png', c: 4, r: 2, f: [0, 0] }, has: () => K.has('mooncake') },
        ] },
        gifts: [['tea_granny', '炉子里的一点火'], ['farmer', '斗笠'], ['weaver', '竹编画筒'], ['postmaster', '盖驿戳的信'], ['caravan_leader', '马帮铃'], ['little_monk', '银杏叶书签'], ['herbalist', '退烧的草药']]
          .map(([id, n]) => ({ name: n, img: { file: `assets/build/portraits/${id}.png` }, has: () => st.helped.has(id) })),
        memories: [['tea_granny', '那年秋雨，她淋湿了爬上茶坡，阿婆递来一碗热茶。'], ['farmer', '她坐在田埂上，把一整片麦浪画进了画夹。'], ['weaver', '画夹从栈道上掉下去，是竹编匠下到溪沟里替她捡回来的。'],
          ['postmaster', '她发着烧倒在驿站门口，老驿丞提着灯出来。'], ['caravan_leader', '马帮驮着她，翻过了下雪前的最后一个山口。'], ['little_monk', '晨钟响起来的时候，她在古寺里醒了，烧也退了。'], ['moon', '中秋夜，她在山顶抬起头，看见很远很远的地方有一点灯火。']]
          .map(([id, cap], i) => ({ img: `${M}ch3_${i + 1}.jpg`, caption: cap, has: () => (id === 'moon' ? st.flags.has('v3done') : st.helped.has(id)) })),
        gather: [
          { title: '雁　羽', note: '每处一根，集齐斗篷可染「麦金」', items: FE.map((_, i) => ({ name: `${FE_AT[i]}的雁羽`, img: { s: 'assets/build/b4/ch3/goose_feathers.png', c: 6, r: 2, f: [i % 6, Math.floor(i / 6)] }, text: `在${FE_AT[i]}拾到的一根雁羽。鸿雁南飞，路过这片山。`, has: () => st.letters.has(i) })) },
          { title: '六大茶类', items: TEA_N.map((n, i) => ({ name: n, img: { s: 'assets/build/b4/ch3/teas.png', c: 6, r: 2, f: [i, 0] }, lore: 'liudacha', has: () => st.lattices.has(i) })) },
          { title: '中　秋', items: [
            { name: '月饼', img: { s: 'assets/build/b4/ch3/mid_autumn_items.png', c: 4, r: 2, f: [0, 0] }, lore: 'yuebing', has: () => K.has('mooncake') },
            { name: '孔明灯', img: { s: 'assets/build/b4/ch3/interact_ch3.png', c: 4, r: 4, f: [1, 2] }, lore: 'kongmingdeng', has: () => st.flags.has('v3done') },
          ] },
          { title: '生　灵', items: LIFE3.map((l) => ({ ...l, has: () => st.seen.has(`v3:${l.id}`) })) },
          { title: '草木标本', items: PLANT3.map((l) => ({ ...l, has: () => st.leaves.has(`v3:${l.id}`) })) },
        ],
      },
      finTitle: '卷三 · 秋', finSub: '中秋的月亮下，她看见了海那边的灯', finImg: M + 'ch3_key.jpg',
      finStats: () => [['画中人', `${CHAPTERS.filter((c) => st.helped.has(c.id)).length}/7`], ['雁羽', `${featherN()}/7`], ['六大茶类', `${st.lattices.size}/6`],
        ['山居秋事', `${Object.keys(LORE).filter((k) => LORE[k].cat === 'mountain' && st.lore.has(k)).length}/${Object.keys(LORE).filter((k) => LORE[k].cat === 'mountain').length}`]],
      finMissing: () => {
        const m = [];
        const left = CHAPTERS.filter((c) => !st.helped.has(c.id)).length;
        if (left) m.push(`还有 ${left} 位画中人，在等一抹颜色`);
        if (!st.helped.has('herbalist')) m.push('后山塔林里，有一位采药人在找一种叶子');
        if (featherN() < 7) m.push(`还有 ${7 - featherN()} 根雁羽散在山路上`);
        if (st.lattices.size < 6) m.push(`六大茶类还差 ${6 - st.lattices.size} 种`);
        if (!K.has('mooncake')) m.push('月台上的月饼还没做');
        return m;
      },
      finDone: '山里的颜色都回来了。纸灯重新亮起，往海的方向飞去——下一卷，她要回家了。',
      next: 4,
    },
    update: (dt) => K.update(dt),
    ink: K.ink,
    restore: () => K.restore(),
    kit: K,
  };
}
