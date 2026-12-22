// 卷二《盛夏 · 弯河》：河口渡头 → 荷塘 → 桑岗（北岸桑园高台）→ 水镇（河心染坊小岛、镇后画坊高台）→ 龙舟湖（端午）
import * as THREE from 'three';
import { Kit, G } from './kit.js';
import { buildField } from './fields.js';
import { RIVER2, ISLAND2, polyNearest } from '../levels.js';
import { PLAZAS, terrainHeight, walkInfo, openGate, SEGMENTS, waterMask, BRANCH_SEGS } from '../route.js';
import { Card } from '../cards.js';
import { lines } from '../dialogue.js';
import { LORE } from '../lore.js';
import { markDone } from '../vol.js';

const M = 'assets/build/b4/memory/';
const LETTERS = [
  '爸：这里的河弯来弯去，像一条不肯直走的小路。我住在船娘大姐家隔壁。',
  '爸：今天帮隔壁妹妹喂蚕，蚕吃桑叶的声音像下小雨，我想起咱家屋檐的雨。',
  '爸：学了扎染，衣角染蓝了，洗不掉。先生说这叫“青出于蓝”。',
  '爸：黄梅天下了一个月的雨。卖伞的老伯送了我一把伞，伞上画着梅花。',
  '爸：茶馆里的先生说了一部书，书里的人走了很远的路，最后回家了。我哭了。',
  '爸：先生说画山水，心里要先有一个家。我心里的家，是海边那盏灯。',
  '爸：端午了，我要坐龙舟走了。这些信我一封都没寄，等我回来，念给你听。',
];
const CHAPTERS = [
  { id: 'boatwoman', n: '第一折', title: '渡头 · 灭了的船灯', goal: '向纸灯借一点火，点亮船娘的船头灯' },
  { id: 'silk_girl', n: '第二折', title: '桑园 · 灰色的桑叶', goal: '摇船到北岸，登上桑园高台，摘桑叶喂蚕' },
  { id: 'umbrella_man', n: '第三折', title: '水镇 · 没有花的伞', goal: '采石榴花的红，替老人的伞面画梅' },
  { id: 'dyer', n: '第四折', title: '河心 · 白布', goal: '摇船到河心小岛，从染缸里取一点靛蓝' },
  { id: 'storyteller', n: '第五折', title: '茶馆 · 少了一个音', goal: '收集橹声、石桥下的雨滴、柳上的蝉鸣，带给评弹先生' },
  { id: 'old_painter', n: '第六折', title: '画坊 · 没有眼睛的龙', goal: '带着桑绿、靛蓝、榴红、荷粉，登上镇后的画坊点睛' },
  { id: 'dragon_drummer', n: '第七折', title: '龙舟湖 · 乱了的鼓点', goal: '在看台跟着鼓点敲一回，让龙舟起航' },
];

export async function build(ctx) {
  const K = new Kit(ctx);
  const { ui, state: st, inter, audio, player: P, scene } = ctx;
  K.colors = ['mulberry', 'indigo', 'pomegranate', 'lotus'];
  audio.zoneMusic = { ferry: 'shuixiang', lotus: 'shuixiang', hill: 'shuixiang', town: 'village', studio: 'shuixiang', race: 'festival' };
  const plaza = (n) => PLAZAS.find((p) => p.name === n);
  const ty = (x, z) => terrainHeight(x, z);
  const deckY = (x, z) => walkInfo(x, z, 2)?.y ?? ty(x, z);
  const laneZ = (x) => { const s = BRANCH_SEGS.filter((q) => q.branch === 'canal').find((q) => (x - q.a.x) * (x - q.b.x) <= 0); return s ? s.a.z + (s.b.z - s.a.z) * ((x - s.a.x) / (s.b.x - s.a.x || 1)) : -10; };
  const fe = plaza('ferry'), lv = plaza('lotusview'), sy = plaza('silkyard'), dy = plaza('dyeyard'), td = plaza('teahouse'), tk = plaza('towndock'), stu = plaza('studio'), rp = plaza('racepier');
  const S = ctx.scenery;

  // ---------------------------------------------------------------- 田与树：稻田、垂柳、石榴、芦苇、岸边花草
  buildField(scene, { kind: 'rice', count: 5200, size: 0.8, seed: 21, regions: [
    { x0: -16, x1: 4, z0: 1.2, z1: 11 }, { x0: 44, x1: 76, z0: 4, z1: 12 }, { x0: 126, x1: 142, z0: 1, z1: 9 }, { x0: 14, x1: 40, z0: -16, z1: -7, density: 0.6 },
  ] });
  S.scatter('willow_a', -14, 172, 3, 1, 7, 11, { cx: true }); // 南岸（靠镜头）的大柳树少一些、远一些，不挡画面
  S.scatter('willow_b', -14, 172, 9, -1, 2.0, 7, { cx: true });
  S.scatter('flower_white', -14, 172, 10, 1, 0.3, 3, { cx: true });
  S.scatter('violet', -14, 172, 10, -1, 0.3, 3, { cx: true });
  S.scatter('flower_yellow', -14, 172, 8, 1, 0.4, 3, { cx: true });
  S.scatter('reeds_a', -14, 172, 14, 1, 1, 9, { cx: true, water: 'edge' });
  S.scatter('reeds_b', -14, 172, 10, -1, 1, 9, { cx: true, water: 'edge' });
  S.scatter('rock', -14, 172, 6, 1, 1.5, 4);
  // 高台四周：松、垂柳、银杏，把北坡填满
  // 高台四周一圈松与柳（路上的小山不围树，免得挡住人；盛夏不放金黄的银杏）
  for (const P of [[60.6, -22.4], [110.4, -16.6]]) { S.ring('pine', P[0], P[1] - 2, 5, 10, 6, { cx: false, north: true }); S.ring('willow_b', P[0], P[1], 4.5, 8, 3, { north: true }); }
  S.scatter('pine', -14, 172, 26, -1, 9, 18);
  // ---------------------------------------------------------------- 第五批：夏日的分层
  const B5 = 'b5/ch2/';
  // 远山三层（浓绿、带雾）
  for (const [rel, z, y, h, step] of [['hills_summer_far', -150, 2, 30, 120], ['hills_summer_mid', -112, 2, 22, 90], ['hills_summer_near', -78, 2, 15, 60]]) {
    for (let x = -40; x < 230; x += step) K.card(B5 + rel, x, z, h, { y, ground: 0, edge: false, shadow: false, castShadow: false, popAt: -Infinity, fog: true });
  }
  // 前景层：近处的荷叶荷花、高芦苇、垂柳条（景深虚化）
  // （近景的大荷叶、垂柳条挡画面，已去掉）
  // 夏天的树：香樟、芭蕉、竹林、枇杷、夹竹桃、乌桕、浓绿柳、葡萄架
  const ST = [B5 + 'summer_trees', G.items8];
  for (const [x, z, c, h] of [[-17, -6.0, 0, 5.4],[-4, 4.2, 1, 2.6], [16, -5.4, 2, 4.8], [33, -5.6, 3, 3.8], [47, 3.6, 4, 3.2], [68, -5.2, 5, 4.6], [72, 4.6, 6, 4.4],
    [90.6, 2.6, 4, 3.0], [96.6, -6.2, 7, 2.8], [112, 1.8, 1, 2.6], [128, -5.6, 0, 5.2], [140, 2.4, 2, 4.6], [164, 2.8, 6, 4.4], [56, -24.8, 2, 4.4], [64.8, -24.2, 3, 3.6], [106.4, -18.8, 2, 4.4], [114.8, -18.6, 0, 5.0]]) {
    if (waterMask(x, z) > 0.05) continue;
    K.cell(...ST, c % 4, Math.floor(c / 4), x, z, h, { y: ty(x, z), popAt: x - 12 });
  }
  // 荷塘：铺开的荷叶（平铺在水面上）、荷花、莲蓬、荷叶上的青蛙、涟漪
  const LP = [B5 + 'lotus_pond', G.items8];
  const pads = [[18, 7.2], [20.6, 9.0], [22.2, 6.4], [24.4, 9.6], [27.6, 9.4], [29.6, 7.6], [31.0, 5.6], [19.2, 5.2], [33.4, 4.6], [16.4, 8.4], [26.4, 4.4],
    [36.8, 3.2], [11.6, 6.6], [97, 12.6], [103, 11.2], [92, 6.0], [110, 9.4], [-14, -10.4], [58, -13.8], [130, -10.2]];
  pads.forEach(([x, z], i) => { if (waterMask(x, z) > 0.4) K.flat(...LP, i % 3, 0, x, z, 2.2 + (i % 3) * 0.4, { y: 0.02, rot: i * 1.3 }); });
  for (const [x, z, c, r] of [[19.4, 7.8, 3, 0], [23.6, 9.4, 0, 1], [28.8, 8.6, 3, 0], [21.6, 5.6, 1, 1], [32.2, 6.4, 1, 0], [101.4, 11.8, 0, 1], [94, 7.0, 3, 0]]) {
    if (waterMask(x, z) > 0.3) K.cell(...LP, c, r, x, z, 1.1, { y: 0.0, shadow: false, edge: true, popAt: -Infinity });
  }
  K.cell(...LP, 2, 1, 24.6, 8.6, 0.9, { y: 0.02, shadow: false, popAt: -Infinity }); // 荷叶上的青蛙
  for (const [x, z] of [[26, 9.8], [98, 13.4], [60, -12.4]]) K.flat(...LP, 3, 1, x, z, 3.0, { y: 0.03, opacity: 0.6 });
  // 河岸：只摆大石与桥墩下的水草（不砌石墙）
  const RB = [B5 + 'river_banks', [4, 3, 512, 512, 480]];
  for (const [x, z, c, r, h] of [[2.6, -6.0, 0, 2, 1.4], [13.8, 3.2, 1, 2, 1.2], [36.4, 0.8, 0, 2, 1.3], [43.8, -9.2, 1, 2, 1.2], [78.6, -5.0, 0, 2, 1.4], [86.6, 3.6, 1, 2, 1.2],
    [118.6, 2.8, 0, 2, 1.3], [125.4, -6.4, 1, 2, 1.2], [6.4, -0.2, 2, 2, 1.0], [80.0, 1.4, 3, 2, 1.0], [38.6, -0.4, 2, 2, 1.0], [120.4, -1.0, 3, 2, 1.0]]) {
    K.cell(...RB, c, r, x, z, h, { y: Math.max(0, ty(x, z)) - 0.1, shadow: false, popAt: -Infinity });
  }
  // 河上的人家：洗衣的姑娘、钓鱼的老翁、撑篙的孩子（会动）；鸭群、鸬鹚、洗衣石
  const RF = [B5 + 'river_folk', [4, 6, 320, 320, 296]];
  K.actor(...RF, 1, -9.2, -7.0, 2.3, { y: ty(-9.2, -7.0), fps: 2.2, popAt: -Infinity });      // 渡口边的岸上洗衣
  K.cell(B5 + 'river_life', [6, 2, 256, 384, 352], 5, 0, -8.0, -7.3, 0.6, { y: ty(-8.0, -7.3), shadow: false, popAt: -Infinity });
  K.actor(...RF, 3, 33.6, 2.6, 2.3, { y: ty(33.6, 2.6), fps: 1.4, popAt: -Infinity });        // 荷塘边钓鱼
  for (const [x, z, c] of [[146, -15.6, 4], [68, -11.0, 4], [118, 6.8, 3]]) {
    const a = K.cell(B5 + 'river_life', [6, 2, 256, 384, 352], c, 0, x, z, 1.2, { y: -0.02, shadow: false, popAt: -Infinity });
    const ox = x, ph = x;
    K.hooks.push(() => { a.group.position.x = ox + Math.sin(K.t * 0.12 + ph) * 3; });
  }

  // ---------------------------------------------------------------- 渡头
  K.card('ch2/ferry_pavilion', -7.0, -6.2, 3.4, { y: 0.9, block: 0.6 });
  K.cell('ch2/boats', G.boats, 0, 0, 4.0, -9.8, 1.9, { y: -0.1, shadow: false });
  K.cell('ch2/props_water_town', G.props, 0, 3, -10, -3.4, 1.3, { y: ty(-10, -3.4), shadow: false }); // 艾草菖蒲

  // ---------------------------------------------------------------- 荷塘：堤与看荷亭
  K.card('ch2/ferry_pavilion', 29.0, 5.2, 2.8, { y: 0.9, castShadow: false }); // 看荷亭在平台东边
  for (const [x, z, c] of [[19, 8.6, 5], [22.4, 9.8, 4], [29.4, 9.4, 5], [31.2, 7.0, 4], [21.0, 6.6, 5], [16, 7.6, 4], [36, 4.0, 5], [12.4, 6.4, 4]]) {
    K.cell('ch2/boats', G.boats, c, 0, x, z, 1.1, { y: -0.04, shadow: false, edge: false });
  }
  for (const [x, z, c] of [[-14, -11.4, 5], [52, -13.6, 4], [70, -11.6, 5], [86, 6.6, 4], [112, 7.6, 5], [130, -10.4, 4]]) K.cell('ch2/boats', G.boats, c, 0, x, z, 1.0, { y: -0.04, shadow: false, edge: false });

  // ---------------------------------------------------------------- 桑岗、北岸桑园
  K.card('ch2/silk_house', sy.x, sy.z - 3.4, 4.6, { y: sy.y, castShadow: false, popAt: 36 });
  K.card('ch2/house_river_a', 42, -15.6, 4.0, { y: ty(42, -15.6), castShadow: false, popAt: 26 });
  K.card('ch2/house_river_b', 76, -16.4, 4.0, { y: ty(76, -16.4), castShadow: false, flip: true, popAt: 56 });
  K.cell('ch2/props_water_town', G.props, 3, 3, 56.6, -3.4, 3.2, { y: ty(56.6, -3.4) }); // 岗上的石榴树（远处也看得见）

  // ---------------------------------------------------------------- 水镇
  const town = [[86.4, 'house_river_a', -7.4, 4.2], [92.4, 'house_river_b', -7.0, 4.2], [116.4, 'house_river_c', -7.2, 4.0], [130, 'house_river_a', -6.6, 4.0, true]];
  for (const [x, n, z, h, flip] of town) K.card('ch2/' + n, x, z, h, { y: ty(x, z), flip, block: 0.7, popAt: x - 14 });
  K.card('ch2/teahouse', td.x - 0.4, td.z - 2.6, 4.4, { y: td.y, block: 0.7 });
  K.card('b5/missing/painter_studio', stu.x, stu.z - 3.4, 4.6, { y: stu.y, castShadow: false, popAt: 90 }); // 画坊
  K.card('ch2/dye_house', dy.x, dy.z - 1.8, 3.2, { y: dy.y, castShadow: false, popAt: 80 });
  K.cell('ch2/props_water_town', G.props, 0, 3, td.x + 2.6, td.z - 1.4, 1.3, { y: td.y, shadow: false });
  drawnBridges(K, ctx);

  // 河上：慢慢漂过的运菜船
  const veg = K.cell('ch2/boats', G.boats, 3, 0, 20, 0, 1.8, { y: -0.12, shadow: false });
  let vegT = 0;
  K.hooks.push((dt) => { vegT = (vegT + dt * 0.012) % 1; const i = Math.floor(vegT * (RIVER2.length - 8)) + 2; const [x, z] = RIVER2[i]; const g = veg.group.position; g.x += (x - g.x) * Math.min(1, dt); g.z += (z + 0.6 - g.z) * Math.min(1, dt); });
  K.boat();
  // 船靠近河埠头：按 E 上岸（不必对准栈桥）
  for (const seg of BRANCH_SEGS.filter((s) => s.gate === 'boat' && s.a.y < 0.5)) {
    const it = K.item({
      x: seg.a.x, z: seg.a.z, y: seg.a.y, r: 2.2, promptY: 1.6, label: '上岸',
      use: () => { P.x = seg.b.x; P.z = seg.b.z; P.y = seg.b.y; P.vx = P.vz = 0; audio.page(); },
    });
    K.hooks.push(() => { it.busy = !P.boat; });
  }

  // 生灵：蜻蜓、青蛙、白鹅、蝉
  const flies = [];
  for (const [x, z] of [[2, -8.4], [26, 5.6], [60, -11.6], [100, 5.8], [140, -10.6]]) {
    const d = K.actor('ch2/creatures_ch2', G.creatures, 1, x, z, 0.7, { y: 1.4, shadow: false, fps: 10, pingpong: false });
    flies.push(d);
    const ph = Math.random() * 6;
    K.hooks.push(() => { const g = d.spr.group.position; g.x = x + Math.sin(K.t * 0.5 + ph) * 3; g.z = z + Math.sin(K.t * 0.8 + ph) * 0.8; g.y = 1.2 + Math.sin(K.t * 2 + ph) * 0.2; });
  }
  K.actor('ch2/creatures_ch2', G.creatures, 2, 23.2, 8.4, 0.6, { y: 0.02, shadow: false, fps: 1.5 });
  for (const [x, z] of [[150, -14.5], [154, -16.6], [162, -15.0]]) {
    const g = K.actor('ch2/creatures_ch2', G.creatures, 4, x, z, 0.8, { y: -0.02, shadow: false, fps: 2 });
    const ph = Math.random() * 6;
    K.hooks.push(() => { g.spr.group.position.x = x + Math.sin(K.t * 0.15 + ph) * 4; });
  }

  // ---------------------------------------------------------------- 引路的纸灯 & 借火
  const order = () => CHAPTERS.find((c) => !st.helped.has(c.id));
  const NPCPOS = {};
  const lamp = K.lamp(-8, -0.4, () => {
    if (!K.has('flame')) return { x: -8.4, z: -1.0 };
    const c = order();
    return c ? NPCPOS[c.id] : { x: 160, z: -6 };
  });
  const lampItem = K.item({
    x: -8.4, z: -1.0, y: 0.9, r: 2.2, promptY: 2.2, label: '借一点灯火',
    left: () => !K.has('flame'),
    use: async (it) => {
      if (K.has('flame')) return;
      P.playAction('gesture', { row: 3, face: lamp, dur: 0.9, hitAt: 0.5 });
      K.give('flame', '借来一点灯火');
      audio.chime(1);
      it.done = true;
      await ui.say(lines('v2.lamp'));
    },
  });
  K.syncs.push(() => { lampItem.done = K.has('flame'); });
  K.colorFrom('spot', -8.4, 0.9, -1.0, () => K.has('flame')); // 借到灯火，脚边先有一圈颜色
  K.hooks.push(() => { if (!K.has('flame')) { lampItem.x = lamp.x; lampItem.z = lamp.z + 0.8; } });

  // ---------------------------------------------------------------- 画中人
  const npc = (def) => { NPCPOS[def.id] = { x: def.x, z: def.z }; return K.npc(def); };
  const wupengRow = K.cell('ch2/boats', G.boats, 1, 0, 10, 0, 1.9, { y: -0.1, shadow: false });
  wupengRow.group.visible = false;
  npc({
    id: 'boatwoman', sheet: 'ch2/npc_boatwoman', x: fe.x + 0.8, z: fe.z - 0.7, y: fe.y, flip: true,
    need: () => K.has('flame'), gift: '一支橹（走上渡口的栈桥，就能乘船顺河而下）', lore: ['wupeng', 'hebutou'],
    memory: [M + 'ch2_1.jpg', '开春的一个雾天，船娘把一个背画夹的姑娘渡过了河。', '往事　一'],
    after: () => { openGate('boat'); st.items.add('oar'); wupengRow.group.visible = true; },
  });
  let wT = 0.2;
  K.hooks.push((dt) => { if (!wupengRow.group.visible) return; wT = (wT + dt * 0.008) % 1; const i = Math.floor(wT * (RIVER2.length - 10)) + 3; const [x, z] = RIVER2[i]; const g = wupengRow.group.position; g.x += (x - g.x) * Math.min(1, dt); g.z += (z - 0.8 - g.z) * Math.min(1, dt); });
  npc({
    id: 'silk_girl', sheet: 'ch2/npc_silk_girl', x: sy.x + 1.6, z: sy.z - 0.9, y: sy.y,
    need: () => K.has('mulberry'), gift: '五色丝线', lore: ['cansang', 'saosi'], bloom: 0,
    memory: [M + 'ch2_2.jpg', '她帮姑娘喂蚕，第一次知道一根丝能有多长。', '往事　二'],
    after: () => st.items.add('silk'),
  });
  npc({
    id: 'umbrella_man', sheet: 'ch2/npc_umbrella_man', x: 89.4, z: -3.4, y: 0.9,
    need: () => K.has('pomegranate'), gift: '一把油纸伞', lore: ['youzhisan'], bloom: 2,
    memory: [M + 'ch2_4.jpg', '黄梅天，老人把最后一把伞送给了在檐下躲雨的她。', '往事　三'],
    after: () => st.items.add('umbrella'),
  });
  npc({
    id: 'dyer', sheet: 'ch2/npc_dyer', x: dy.x + 1.4, z: dy.z - 0.4, y: dy.y,
    need: () => K.has('indigo'), gift: '蓝印花布斗篷纹样', lore: ['zharan', 'dianlan'], bloom: 4,
    memory: [M + 'ch2_3.jpg', '她在染坊学会了扎染，衣角沾上的蓝，一辈子没有褪。', '往事　四'],
    after: () => { st.dyes.add('indigo'); },
  });
  npc({
    id: 'storyteller', sheet: 'ch2/npc_storyteller', x: td.x + 1.4, z: td.z - 0.4, y: td.y,
    need: () => ['sound:oar', 'sound:rain', 'sound:cicada'].every((s) => K.has(s)), gift: '评弹节拍', lore: ['pingtan', 'sanxian', 'chaguan'],
    memory: [M + 'ch2_5.jpg', '想家的夜里，她坐在茶馆台下，听完了一整部书。', '往事　五'],
  });
  const dragonHead = K.cell('ch2/interact_ch2', G.interact, 0, 2, stu.x - 1.0, stu.z - 2.2, 1.7, { y: stu.y + 0.4, shadow: false, popAt: -Infinity });
  npc({
    id: 'old_painter', sheet: 'ch2/npc_old_painter', x: stu.x + 1.6, z: stu.z - 0.9, y: stu.y,
    need: () => K.colors.every((c) => K.has(c)), gift: '一支狼毫笔', lore: ['dianjing', 'wenrenhua'], bloom: 5,
    memory: [M + 'ch2_6.jpg', '临别时老画师说：画山水，心里要先有一个家。', '往事　六'],
    after: () => dragonHead.setFrame(1, 2),
  });
  const boats = [makeDragonBoat(K, 142, -11.8), makeDragonBoat(K, 145, -14.8)];
  npc({
    id: 'dragon_drummer', sheet: 'ch2/npc_dragon_drummer', x: rp.x + 1.2, z: rp.z - 0.4, y: rp.y,
    need: () => st.flags.has('drum'), gift: '纸灯跟着龙舟去了远方', lore: ['duanwu', 'longzhou'],
    memory: [M + 'ch2_7.jpg', '那年端午，她坐着这条龙舟离开了水乡。', '往事　七'],
    after: (loading) => { if (loading) for (const b of boats) b.x = 196; },
  });
  K.cell('ch2/props_water_town', G.props, 1, 3, rp.x - 1.2, rp.z - 0.6, 1.3, { y: rp.y });
  K.item({
    x: rp.x - 1.2, z: rp.z + 0.2, y: rp.y, r: 2.0, promptY: 1.8, label: () => (st.flags.has('drum') ? '再敲一回' : '擂龙舟鼓'),
    left: () => !st.flags.has('drum'),
    use: async () => {
      const ok = await K.rhythm({ beats: 8, interval: 1.0, need: 5, title: '跟着鼓点敲' });
      if (ok) { st.flags.add('drum'); ui.toast('鼓点齐了！去和鼓手说一声。'); audio.drum(8); } else ui.toast('差一点。再听一遍鼓点？');
    },
  });

  // ---------------------------------------------------------------- 采色、拾声
  K.pickup({ id: 'mulberry', x: sy.x - 2.4, z: sy.z - 1.4, y: sy.y, label: '摘桑叶', msg: '采得「桑绿」——桑叶里的颜色', sprite: ['ch2/props_water_town', G.props, 0, 0, 3.0], blob: [0, 0], bloom: 0 });
  K.pickup({ id: 'indigo', x: dy.x - 1.6, z: dy.z - 0.4, y: dy.y, label: '取靛蓝', msg: '采得「靛蓝」——染缸里的颜色', sprite: ['ch2/props_water_town', G.props, 0, 1, 1.1], blob: [1, 1], bloom: 4 });
  K.pickup({ id: 'pomegranate', x: 93.4, z: 1.6, dz: -1.4, label: '采石榴花', msg: '采得「榴红」——石榴花里的颜色', sprite: ['ch2/props_water_town', G.props, 3, 3, 3.0], blob: [2, 0], bloom: 2 });
  K.pickup({ id: 'lotus', x: lv.x - 1.6, z: lv.z + 1.4, y: 0.02, dz: -0.8, label: '采荷花', msg: '采得「荷粉」——荷花里的颜色', sprite: ['ch2/boats', G.boats, 5, 0, 1.2], blob: [3, 2], bloom: 1, shadow: false });
  K.pickup({ id: 'sound:oar', x: 66, z: laneZ(66), y: 0.12, dz: 0, r: 2.6, label: '听橹声', msg: '拾得一声「橹声」', sound: true, act: 'gesture', when: () => P.boat, notYet: '橹声要在船上才听得见。' });
  K.pickup({ id: 'sound:rain', x: 41.6, z: -2.0, y: deckY(41.6, -2.0), dz: 0, label: '听桥下雨滴', msg: '拾得一声「桥下雨」', sound: true, act: 'gesture' });
  K.cell('ch2/creatures_ch2', G.creatures, 0, 5, 71.2, 2.9, 0.5, { y: ty(71, 3) + 1.6, shadow: false });
  K.pickup({ id: 'sound:cicada', x: 71, z: 3.2, dz: -1.8, label: '听蝉鸣', msg: '拾得一声「蝉鸣」', sound: true, act: 'gesture', sprite: ['ch2/props_water_town', G.props, 2, 3, 3.6] });

  // ---------------------------------------------------------------- 点染
  const IC = ['ch2/interact_ch2', G.interact];
  K.paintable({ id: 'umbrella', sheet: IC, col: 0, row: 0, x: 87.0, z: -4.0, y: 0.9, h: 1.5, lore: ['youzhisan'] });
  K.paintable({ id: 'cloth', sheet: IC, col: 2, row: 0, x: dy.x - 1.4, z: dy.z + 1.0, y: dy.y, h: 1.8, lore: ['zharan'] });
  K.paintable({ id: 'tray', sheet: IC, col: 2, row: 1, x: sy.x - 0.4, z: sy.z - 2.3, y: sy.y, h: 1.2, lore: ['cansang'] });
  K.paintable({ id: 'boatlamp', sheet: IC, col: 0, row: 1, x: 4.0, z: -9.0, y: 0.6, h: 1.0, dz: 3.0, emissive: 0.4 });
  K.paintable({ id: 'flags', sheet: IC, col: 2, row: 2, x: rp.x - 2.4, z: rp.z + 1.0, y: rp.y, h: 2.4, lore: ['longzhou'] });
  K.paintable({ id: 'lotusp', sheet: IC, col: 0, row: 3, x: lv.x + 1.8, z: lv.z + 1.0, y: 0.02, h: 1.0, dz: -0.6 });
  K.paintable({ id: 'rope', sheet: IC, col: 2, row: 3, x: td.x - 2.2, z: td.z - 1.4, y: td.y, h: 1.2, lore: ['wucaisheng'] });
  K.cell('ch2/props_water_town', G.props, 1, 0, sy.x + 2.6, sy.z - 1.8, 0.9, { y: sy.y });
  K.cell('ch2/props_water_town', G.props, 2, 0, sy.x + 0.6, sy.z + 1.4, 0.6, { y: sy.y, shadow: false });
  K.cell('ch2/props_water_town', G.props, 3, 0, sy.x - 1.0, sy.z - 2.9, 1.5, { y: sy.y });
  K.cell('ch2/props_water_town', G.props, 1, 1, dy.x - 2.0, dy.z - 1.2, 2.6, { y: dy.y });
  K.cell('ch2/props_water_town', G.props, 1, 1, dy.x + 2.0, dy.z - 1.0, 2.6, { y: dy.y, flip: true });
  K.cell('ch2/props_water_town', G.props, 3, 1, 90.8, -4.0, 1.6, { y: 0.9, shadow: false });
  K.cell('ch2/props_water_town', G.props, 0, 2, 85.6, -4.2, 1.3, { y: 0.9, shadow: false });
  K.cell('ch2/props_water_town', G.props, 3, 2, stu.x - 2.4, stu.z - 0.9, 1.3, { y: stu.y });
  K.cell('ch2/props_water_town', G.props, 1, 2, td.x - 0.6, td.z + 1.0, 1.2, { y: td.y, block: 0.5 });

  // 端午：包粽子（茶馆门口）
  K.item({
    x: td.x - 0.6, z: td.z + 1.6, y: td.y, r: 2.2, promptY: 1.8, label: () => (K.has('zongzi') ? '再包一个粽子' : '包粽子'),
    left: () => !K.has('zongzi'),
    use: async () => {
      if (!K.has('zongzi')) await ui.say(lines('v2.zongzi'));
      const ok = await K.sequence({ title: '包　粽　子', text: '按顺序选出包粽子的步骤', sheet: 'ch2/zongzi_game', g: G.steps4, count: 4, names: ['折粽叶', '放糯米红枣', '包成三角', '彩线捆好'] });
      if (ok) { K.give('zongzi', '包好一只粽子'); inter.unlockLore('zongzi', true); inter.unlockLore('aicao'); }
    },
  });

  // ---------------------------------------------------------------- 收集：未寄出的信（藏在要绕路、要乘船才到的地方）、格心拓印
  const L = [[fe.x - 0.8, fe.z + 0.6, fe.y], [lv.x - 0.6, lv.z + 0.6, lv.y], [sy.x - 1.6, sy.z + 1.4, sy.y], [40.2, -2.0, deckY(40.2, -2.0)], [dy.x + 0.4, dy.z + 1.0, dy.y], [stu.x - 1.4, stu.z + 1.4, stu.y], [rp.x + 0.2, rp.z + 0.8, rp.y]];
  L.forEach(([x, z, y], i) => K.collect({
    set: 'letters', key: i, x, z, y, sheet: ['ch2/letters', G.letters], col: i, row: 0, h: 0.7, lift: 0.3, label: '拾起一封信',
    msg: (n) => ui.toast(`未寄出的信 ${n} / 7：「${LETTERS[i]}」`),
  }));
  // 沿河八盏熄了的灯笼：竹竿挑着，走近点亮（存档沿用 lattices）
  const LT = [[-11, -2.8], [18, -2.8], [29, -3.2], [55.6, -2.4], [70.6, -2.8], [95.0, -3.2], [112.4, -3.4], [134, -2.8]];
  const LAN = ['assets/build/cx/red_lantern.png', 'assets/build/cx/palace_lantern.png'];
  K.meta.b4[LAN[0]] = { w: 164, h: 302 }; K.meta.b4[LAN[1]] = { w: 168, h: 308 };
  const poleMat = new THREE.MeshBasicMaterial({ color: 0x7a5d3e });
  LT.forEach(([x, z], i) => {
    const y0 = ty(x, z);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 2.3, 6), poleMat);
    pole.position.set(x, y0 + 1.15, z - 0.06); scene.add(pole);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.62, 5), poleMat);
    arm.rotation.z = Math.PI / 2; arm.position.set(x + 0.28, y0 + 2.22, z - 0.06); scene.add(arm);
    const lan = K.card(LAN[i % 2], x + 0.54, z, 0.8, { y: y0 + 1.42, ground: 0, shadow: false, castShadow: false, popAt: -Infinity, tint: 0x8c8780 });
    const light = () => { lan.mat.uniforms.uTint.value.set(0xffffff); lan.mat.uniforms.uEmissive.value = 0.85; lan.setKeep(); };
    K.colorFrom('spot', x + 0.54, y0, z, () => st.lattices.has(i), { R: 3.2 });
    const it = K.item({
      x: x + 0.3, z: z + 0.5, y: y0, r: 2.0, promptY: 2.5, label: '点亮灯笼',
      use: () => {
        P.playAction('gesture', { row: 3, face: { x: x + 0.5, z }, dur: 0.8, hitAt: 0.5, onHit: () => {
          st.lattices.add(i); it.done = true; light(); audio.chime(1);
          inter.spawnFx('fx/paint_bloom.png', { x: x + 0.54, y: y0 + 1.8, z: z + 0.1, row: 2, rows: 6, height: 1.2 });
          ui.toast(`点亮一盏灯笼　${st.lattices.size} / 8`);
          inter.unlockLore('denglong', st.lattices.size === 1);
          if (st.lattices.size >= 8) K.awardDye('heqing', '荷青');
          ui.refreshJournal();
        } });
      },
    });
    K.syncs.push(() => { if (st.lattices.has(i)) { it.done = true; light(); } });
  });

  // ---------------------------------------------------------------- 水乡人家的细节：东西摆在人会用到它的地方
  // 路边草丛、野花；近水的岸边多些卵石
  for (const g of ['grass_a', 'grass_b', 'grass_c']) { S.scatter(g, -14, 172, 9, 1, 0.2, 2.4, { cx: true }); S.scatter(g, -14, 172, 9, -1, 0.2, 2.4, { cx: true }); }
  S.scatter('flower_lilac', -14, 172, 8, 1, 0.4, 3, { cx: true });
  for (const p of ['pebbles_a', 'pebbles_b', 'pebbles_c']) S.scatter(p, -14, 172, 4, -1, 0.6, 3, { cx: true, water: 'edge' });
  // 桥头：每座石拱桥两端各一对望柱
  for (const seg of SEGMENTS.filter((s) => s.t === 'bridge')) {
    for (const [x, y] of [[seg.a.x - 0.35, seg.a.y], [seg.b.x + 0.35, seg.b.y]]) for (const sd of [-1, 1]) S.addCx('stone_post', x, seg.a.z + sd * (seg.w + 0.15), { height: 0.85, y: y - 0.05, jitter: false });
  }
  // 河埠头：上岸处一排系船桩
  for (const seg of BRANCH_SEGS.filter((s) => s.gate === 'boat' && s.a.y < 0.5)) {
    const dx = seg.b.x - seg.a.x, dz = seg.b.z - seg.a.z, l = Math.hypot(dx, dz) || 1;
    S.addCx('mooring_posts', seg.b.x + (dz / l) * 1.1, seg.b.z - (dx / l) * 1.1, { height: 0.9, y: seg.b.y - 0.3 });
  }
  // 渡头：洗衣姑娘身后一副晾衣架、一口水缸、一只竹篮
  S.addCx('laundry_rack', -12.4, -6.4, { height: 1.8 });
  S.addCx('water_jar', -4.6, -4.4, { height: 0.75 });
  S.addCx('basket', -10.2, -6.0, { height: 0.45 });
  // 荷塘：几支挺出水面的荷花
  [[20.4, 8.2], [23.0, 6.0], [27.0, 9.8], [30.2, 7.4], [17.4, 6.6]].forEach(([x, z], i) => { if (waterMask(x, z) > 0.4) S.addCx(i % 2 ? 'lotus_pink' : 'lotus_white', x, z, { height: 0.85, y: -0.05 }); });
  // 岗上：一块歇脚的石凳，正对着河
  { const p = K.pathSpot(57.6, -1, 0.5); S.addCx('seat_stone', p.x + 0.8, p.z, { height: 0.55, y: p.y - 0.02 }); }
  // 水镇：人家门口的水缸、柴堆，两户之间晾着衣裳
  for (const [x, z, n, h] of [[88.4, -6.2, 'water_jar', 0.8], [94.6, -5.8, 'firewood', 0.8], [118.6, -6.0, 'water_jar', 0.75], [132.2, -5.6, 'firewood', 0.8], [126.4, -5.4, 'basket', 0.45]]) S.addCx(n, x, z, { height: h });
  S.addCx('laundry_rack', 108.4, -6.2, { height: 1.8 });
  // 镇后画坊：院角一块太湖石，一段竹篱笆
  S.addCx('taihu', stu.x - 3.6, stu.z - 1.2, { height: 1.6, y: stu.y - 0.05 });
  S.addCx('bamboo_fence', stu.x + 3.4, stu.z - 1.0, { height: 0.85, y: stu.y - 0.05 });
  // 桑园：采桑的竹篮
  S.addCx('basket', sy.x - 3.2, sy.z - 0.2, { height: 0.45, y: sy.y - 0.03 });
  // 龙舟湖：看台边晾着渔网
  S.addCx('net', rp.x - 3.8, rp.z - 1.2, { height: 1.1, y: rp.y - 0.05 });

  // ---------------------------------------------------------------- 拾遗：夏天的生灵（走近观察）与草木标本
  const CR = 'assets/build/b4/ch2/creatures_ch2.png', RL = 'assets/build/b5/ch2/river_life.png', ST5 = 'assets/build/b5/ch2/summer_trees.png';
  const L6 = 'assets/build/b6/ch2/life_summer.png', P6 = 'assets/build/b6/ch2/plants_summer.png';
  const LIFE2 = [
    { id: 'dragonfly', name: '蜻蜓', text: '蜻蜓点水，其实是在水面产卵。“小荷才露尖尖角，早有蜻蜓立上头。”' },
    { id: 'frog', name: '青蛙', text: '“稻花香里说丰年，听取蛙声一片。”一只青蛙一个夏天能吃掉上万只害虫，是稻田的好帮手。' },
    { id: 'goose', name: '白鹅', text: '“鹅，鹅，鹅，曲项向天歌。”骆宾王七岁写下《咏鹅》。水乡人家常养鹅看门。' },
    { id: 'cicada', name: '蝉', text: '蝉在地下要住好几年，才爬上树唱一个夏天。古人觉得它餐风饮露，是高洁的象征。' },
    { id: 'duck', name: '鸭群', text: '“竹外桃花三两枝，春江水暖鸭先知。”水乡的鸭子白天在河里觅食，傍晚自己游回家。' },
    { id: 'cormorant', name: '鸬鹚', text: '鸬鹚又叫鱼鹰。渔人在它脖子上套一个环，让它潜水捕鱼，是江南古老的捕鱼法。' },
  ].map((l, i) => ({ ...l, img: { s: L6, c: 6, r: 1, f: [i, 0] } }));
  const PLANT2 = [
    { id: 'lotusleaf', name: '荷叶', text: '荷叶上的细绒毛让水珠滚来滚去，不沾不湿——“出淤泥而不染”。荷叶还能包饭、煮粥，带一股清香。' },
    { id: 'mulberryleaf', name: '桑叶', text: '蚕只吃桑叶。“春蚕到死丝方尽”，一片桑园就能养活一村的丝绸。' },
    { id: 'pomflower', name: '石榴花', text: '“五月榴花照眼明。”石榴花开在端午前后，石榴多籽，寓意多子多福。' },
    { id: 'banana', name: '芭蕉叶', text: '“雨打芭蕉”是江南的声音。宽大的芭蕉叶下，正好躲一阵雷雨。' },
    { id: 'mugwort', name: '艾草', text: '端午家家门口挂艾草。艾叶有股浓香，能驱蚊虫，也能做艾青团。' },
    { id: 'calamus', name: '菖蒲', text: '菖蒲叶子像一把剑，端午和艾草一起挂在门上，叫“蒲剑”，用来辟邪。' },
  ].map((l, i) => ({ ...l, img: { s: P6, c: 6, r: 1, f: [i, 0] } }));
  const lifeDef = (id) => LIFE2.find((l) => l.id === id);
  const fly = flies[3].spr.group.position;
  K.observe({ key: 'v2:dragonfly', name: '蜻蜓', x: 100, z: 5.0, y: 0.9, r: 3.2, follow: () => ({ x: fly.x, z: Math.min(fly.z, 4.6) }) });
  K.observe({ key: 'v2:frog', name: '青蛙', x: 24.4, z: 7.4, y: 0.9, r: 2.8 });
  { const p = K.pathSpot(146, 1, 0.9); K.observe({ key: 'v2:goose', name: '白鹅', ...K.pathSpot(146, 1, 0.1), actor: ['ch2/creatures_ch2', G.creatures, 4, 1.0, { fps: 2, shadow: true }], ax: p.x, az: p.z, ay: p.y }); }
  { const p = K.pathSpot(72.8, 1, 0.1); K.observe({ key: 'v2:cicada', name: '蝉', ...p, r: 2.4 }); }
  { const ducks = scene.children; const d = K.cell(RL, [6, 2, 256, 384, 352], 4, 0, 60, laneZ(60) + 2.2, 1.2, { y: -0.02, shadow: false, popAt: -Infinity });
    K.hooks.push(() => { d.group.position.x = 60 + Math.sin(K.t * 0.1) * 2.5; });
    K.observe({ key: 'v2:duck', name: '鸭群', x: 60, z: laneZ(60), y: 0.12, r: 3.4, follow: () => ({ x: d.group.position.x, z: laneZ(d.group.position.x) }) }); }
  K.cell(RL, [6, 2, 256, 384, 352], 3, 0, rp.x + 2.6, rp.z - 1.6, 1.1, { y: rp.y, shadow: false, popAt: -Infinity });
  K.observe({ key: 'v2:cormorant', name: '鸬鹚', x: rp.x + 2.2, z: rp.z - 0.8, y: rp.y, r: 2.4 });
  K.specimen({ key: 'v2:lotusleaf', name: '荷叶', x: lv.x - 1.2, z: lv.z + 0.6, y: lv.y, label: '摘一片荷叶' });
  K.specimen({ key: 'v2:mulberryleaf', name: '桑叶', x: sy.x + 1.8, z: sy.z + 0.4, y: sy.y, label: '摘一片桑叶' });
  K.specimen({ key: 'v2:pomflower', name: '石榴花', ...K.pathSpot(95.6, 1), label: '摘一朵石榴花' });
  K.specimen({ key: 'v2:banana', name: '芭蕉叶', ...K.pathSpot(-4, 1), label: '摘一片芭蕉叶' });
  K.specimen({ key: 'v2:mugwort', name: '艾草', ...K.pathSpot(-10, -1), label: '折一枝艾草' });
  K.specimen({ key: 'v2:calamus', name: '菖蒲', x: td.x + 2.4, z: td.z - 0.6, y: td.y, label: '折一枝菖蒲' });
  K.syncs.push(() => { if (st.lattices.size >= 8) K.awardDye('heqing', '荷青'); });

  // ---------------------------------------------------------------- 风物志：走近就记下
  K.sight('shuixiang', 12, -2.0, 3.0); K.sight('hebutou', fe.x, fe.z, 2.0);
  K.sight('biluochun', td.x, td.z, 2.4); K.sight('aicao', -10, -2.4, 2.0);

  // ---------------------------------------------------------------- 终章：龙舟竞渡
  const race = { on: false };
  K.colorFrom('whole', rp.x, rp.y, rp.z, () => race.on || st.flags.has('v2done')); // 龙舟起航，整卷复色
  const startRace = () => {
    if (race.on || st.flags.has('v2done')) return;
    race.on = true;
    audio.drum(24);
    ui.toast('龙舟起航！');
    for (let k = 0; k < 10; k++) setTimeout(() => K.puff('ch2/boats', G.boats, 6, 0, 148 + Math.random() * 16, 0.02, -9 - Math.random() * 7, { height: 0.7, dur: 8, rise: 0, vx: 0.3, emissive: 0.8 }), k * 400);
    lamp.hold = true;
    setTimeout(async () => {
      await ui.say(lines('v2.finale'));
      st.flags.add('v2done');
      markDone(2);
      setTimeout(() => ui.ending('fin'), 1200);
    }, 7000);
  };
  K.hooks.push((dt) => {
    for (const b of boats) b.update(dt, race.on);
    if (race.on) { lamp.x += dt * 3.2; lamp.y += dt * 0.6; lamp.z = -12.6; }
    if (st.helped.has('dragon_drummer') && !st.flags.has('v2done') && !race.on) startRace();
  });

  // 开场
  K.hooks.push(() => { if (!st.flags.has('v2open') && P.enabled) { st.flags.add('v2open'); setTimeout(() => ui.say(lines('v2.open')), 800); } });

  return {
    title: { n: '卷二', sub: '弯河 · 盛夏', intro: '纸灯落进了一条弯弯的河。<br><br>去年开春离家的女儿，在这片水乡住了一春一夏，学画、帮人做活。端午那天，她坐上龙舟，继续往家走。你跟着那盏纸灯，走过一座座石拱桥，也摇着小船，从桥下穿过去。' },
    ui: {
      chapters: CHAPTERS,
      done: (c) => st.helped.has(c.id),
      help: [['划船', '在渡口借到橹以后，走上栈桥就上船；方向键朝前朝后，船会顺着河道走，从桥下穿过去'], ['E　上岸', '船靠近任何一处河埠头，按 E 就能上岸'], ['鼓点', '金圈压到鼓面边上时按 E / 空格（或点一下）']],
      journal: {
        vol: '卷二 · 盛夏',
        stats: () => [['画中人', `${CHAPTERS.filter((c) => st.helped.has(c.id)).length}/7`], ['点染', `${st.painted}/7`]],
        key: { title: '关键物', items: [
          { name: '一点灯火', img: { s: 'assets/build/b4/common/paper_lamp.png', c: 4, r: 2, f: [0, 0] }, has: () => K.has('flame') },
          { name: '一支橹', img: { s: 'assets/build/b4/ch2/boats.png', c: 4, r: 2, f: [2, 0] }, has: () => K.has('oar') },
          ...[['mulberry', '桑绿', [0, 0]], ['indigo', '靛蓝', [1, 1]], ['pomegranate', '榴红', [2, 0]], ['lotus', '荷粉', [3, 2]]].map(([id, n, f]) => ({ name: n, img: { s: 'assets/build/b2/items/pigments.png', c: 4, r: 3, f }, has: () => K.has(id) })),
          { name: '橹声', img: { s: 'assets/build/b4/ch2/boats.png', c: 4, r: 2, f: [1, 0] }, has: () => K.has('sound:oar') },
          { name: '桥下雨', img: { file: 'assets/build/b4/ch2/stone_bridge_small.png' }, has: () => K.has('sound:rain') },
          { name: '蝉鸣', img: { s: CR, c: 4, r: 7, f: [0, 5] }, has: () => K.has('sound:cicada') },
        ] },
        gifts: [['boatwoman', '一支橹'], ['silk_girl', '五色丝线'], ['umbrella_man', '油纸伞'], ['dyer', '蓝印花布纹样'], ['storyteller', '评弹节拍'], ['old_painter', '狼毫笔'], ['dragon_drummer', '纸灯随龙舟远去']]
          .map(([id, n]) => ({ name: n, img: { file: `assets/build/portraits/${id}.png` }, has: () => st.helped.has(id) })),
        memories: [['boatwoman', 1, '开春的一个雾天，船娘把一个背画夹的姑娘渡过了河。'], ['silk_girl', 2, '她帮姑娘喂蚕，第一次知道一根丝能有多长。'], ['umbrella_man', 4, '黄梅天，老人把最后一把伞送给了在檐下躲雨的她。'],
          ['dyer', 3, '她在染坊学会了扎染，衣角沾上的蓝，一辈子没有褪。'], ['storyteller', 5, '想家的夜里，她坐在茶馆台下，听完了一整部书。'], ['old_painter', 6, '临别时老画师说：画山水，心里要先有一个家。'], ['dragon_drummer', 7, '那年端午，她坐着这条龙舟离开了水乡。']]
          .map(([id, n, cap]) => ({ img: `${M}ch2_${n}.jpg`, caption: cap, has: () => st.helped.has(id) })),
        gather: [
          { title: '未寄出的信', note: '藏在要绕路、要乘船才到的地方', items: LETTERS.map((t, i) => ({ name: `家书${'一二三四五六七'[i]}`, img: { s: 'assets/build/b4/ch2/letters.png', c: 7, r: 1, f: [i, 0] }, text: t, has: () => st.letters.has(i) })) },
          { title: '河岸灯笼', note: '全部点亮，斗篷可染「荷青」', items: LT.map((_, i) => ({ name: `灯笼${'一二三四五六七八'[i]}`, img: { file: LAN[i % 2] }, has: () => st.lattices.has(i) })) },
          { title: '端　午', items: [
            { name: '粽子', img: { s: 'assets/build/b4/ch2/zongzi_game.png', c: 4, r: 1, f: [3, 0] }, has: () => K.has('zongzi'), text: '端午包粽子，纪念投江的屈原。箬叶包糯米、红枣，用五彩线捆好，煮出满屋清香。' },
            { name: '龙舟鼓', img: { s: 'assets/build/b4/ch2/props_water_town.png', c: 4, r: 4, f: [1, 3] }, has: () => st.flags.has('drum'), text: '龙舟上一人击鼓，众人随鼓点齐划。鼓点乱了，船就走不直。' },
          ] },
          { title: '生　灵', items: LIFE2.map((l) => ({ ...l, has: () => st.seen.has(`v2:${l.id}`) })) },
          { title: '草木标本', items: PLANT2.map((l) => ({ ...l, has: () => st.leaves.has(`v2:${l.id}`) })) },
        ],
      },
      finTitle: '卷二 · 盛夏', finSub: '龙舟远去，纸灯往秋天飞去', finImg: M + 'ch2_key.jpg',
      finStats: () => [['画中人', `${CHAPTERS.filter((c) => st.helped.has(c.id)).length}/7`], ['点染', st.painted], ['家书', `${st.letters.size}/7`], ['灯笼', `${st.lattices.size}/8`],
        ['水乡风物', `${Object.keys(LORE).filter((k) => LORE[k].cat === 'water' && st.lore.has(k)).length}/${Object.keys(LORE).filter((k) => LORE[k].cat === 'water').length}`]],
      finMissing: () => {
        const m = [];
        const left = CHAPTERS.filter((c) => !st.helped.has(c.id)).length;
        if (left) m.push(`还有 ${left} 位画中人，在等一抹颜色`);
        if (st.letters.size < 7) m.push(`还有 ${7 - st.letters.size} 封没寄出的信，有的要乘船才找得到`);
        if (st.lattices.size < 8) m.push(`河边还有 ${8 - st.lattices.size} 盏灯笼没有点亮`);
        if (!K.has('zongzi')) m.push('茶馆的先生想请你包一个粽子');
        return m;
      },
      finDone: '弯河两岸的颜色都回来了。纸灯往秋天飞去——下一卷，是麦田和远山。',
      next: 3,
    },
    update: (dt) => K.update(dt),
    ink: K.ink,
    restore: () => K.restore(),
    kit: K,
  };
}

// 路上的四座桥：三座小石拱桥、一座廊桥（前后两层，人走在中间，船从桥下穿过）
const BRIDGE_ART = {
  stone: { back: 'ch2/stone_bridge_small_back', front: 'ch2/stone_bridge_small_front', x0: 190 / 1024, x1: 835 / 1024, end: 52, apex: 132 },
  covered: { back: 'ch2/covered_bridge_back', front: 'ch2/covered_bridge_front', x0: 80 / 1024, x1: 944 / 1024, end: 56, apex: 104 },
};
function drawnBridges(K, ctx) {
  for (const seg of SEGMENTS) {
    if (seg.t !== 'bridge' || !seg.art) continue;
    const A = BRIDGE_ART[seg.art];
    const pxPerM = ((A.x1 - A.x0) * 1024) / seg.len;
    const H = 768 / pxPerM;
    const baseY = seg.a.y - A.end / pxPerM;
    const W = 1024 / pxPerM;
    const cx = (seg.a.x + seg.b.x) / 2 - ((A.x0 + A.x1) / 2 - 0.5) * W, cz = (seg.a.z + seg.b.z) / 2;
    const d = seg.w + 0.25;
    const k = Math.tan(THREE.MathUtils.degToRad(30));
    const make = (rel, dz) => {
      const card = new Card({ map: K.tex(rel), aspect: 1024 / 768, height: H, x: cx, y: baseY, z: cz + dz, edge: false, shadow: false, castShadow: false, popAt: seg.a.x - 8, flip: false });
      ctx.scene.add(card.group);
      ctx.scenery.cards.push(card);
      // 以镜头为中心做位似：画面上与放在桥中线 cz 处的整张图完全重合
      const ref = new THREE.Vector3(cx, baseY, cz);
      K.hooks.push(() => {
        const C = ctx.camera.position;
        const s = (cz + dz - C.z) / (cz - C.z);
        card.group.position.set(C.x + (ref.x - C.x) * s, C.y + (ref.y - C.y) * s, cz + dz);
        card.group.scale.setScalar(s);
      });
      return card;
    };
    make(A.back, -d);
    make(A.front, d);
  }
}

// 龙舟：船身 + 划手（4 帧），比赛时破浪向东
function makeDragonBoat(K, x, z) {
  const hull = K.card('ch2/dragon_boat_hull', x, z, 2.4, { y: -0.35, ground: 0, shadow: false, castShadow: false, edge: true, popAt: 120 });
  const rowers = K.cell('ch2/dragon_rowers', [1, 4, 3072, 768, 768], 0, 0, x, z + 0.02, 2.4, { y: -0.35, shadow: false, popAt: 120 });
  const b = { x, z, t: Math.random(), update(dt, racing) {
    if (racing) b.x += dt * (4.4 + Math.sin(b.t * 0.7) * 0.6);
    b.t += dt * (racing ? 5 : 1.2);
    hull.group.position.x = b.x; rowers.group.position.x = b.x;
    const bob = Math.sin(b.t * 1.3) * 0.04;
    hull.group.position.y = -0.35 + bob; rowers.group.position.y = -0.35 + bob;
    rowers.setFrame(0, Math.floor(b.t) % 4);
  } };
  return b;
}
