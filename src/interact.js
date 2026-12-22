// 交互：画中人（7 位）、采色、点染、拾声、召风、结局。
import * as THREE from 'three';
import { Card } from './cards.js';
import { terrainHeight, nearestPath, nearestMain, PLAZAS, OBSTACLES, walkInfo, openGate, OPEN, segHeight, SEGMENTS } from './route.js';
import { tex, GATE_GROUPS } from './world.js';
import { LORE, LEAVES, RUBBINGS, NOTES, CHAPTERS, VOL1_LEAVES, LORE_HIDDEN } from './lore.js';
import { lines as talkLines } from './dialogue.js';

const B2 = 'assets/build/b2/';
const texCache = {};
export function t2(path) {
  if (!texCache[path]) {
    const t = tex(B2 + path, false);
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
    texCache[path] = t;
  }
  return texCache[path];
}

// 角色帧尺寸：旅人在 320px 格中约 250px 高、1.3 米
export const FRAME_M = (320 / 250) * 1.3;
const NPC_M = FRAME_M * 1.6;
export const GROUND = 24 / 320;

// ---------------------------------------------------------------- 图集精灵
export class Sprite {
  constructor(scene, map, o) {
    this.cols = o.cols; this.rows = o.rows;
    this.height = o.height;
    this.card = new Card({
      map, aspect: o.aspect ?? 1, height: o.height, x: o.x, y: o.y - (o.ground ?? 0) * o.height, z: o.z,
      edge: o.edge ?? false, shadow: o.shadow ?? false, castShadow: false, shadowTex: o.shadowTex,
      popAt: o.popAt ?? -Infinity, flip: o.flip ?? false, shadowScale: o.shadowScale ?? 0.45, fog: o.fog, emissive: o.emissive, keep: o.keep,
    });
    if (o.renderOrder) this.card.mesh.renderOrder = o.renderOrder;
    scene.add(this.card.group);
    this.setFrame(0, 0);
  }
  setFrame(c, r) { this.card.setFrame(c, r, this.cols, this.rows); }
  get group() { return this.card.group; }
  dispose(scene) { scene.remove(this.card.group); }
}

// ---------------------------------------------------------------- 数据
export const PIGMENTS = [
  { id: 'green', name: '松绿', from: '松针', blob: [0, 0], src: [1, 0], bloom: 0, x: 2.5, side: -1 },
  { id: 'orange', name: '暮橘', from: '晚霞', blob: [2, 0], src: [3, 0], bloom: 1, x: 6.5, side: 1 },
  { id: 'blue', name: '黛青', from: '湖波', blob: [2, 1], src: [3, 1], bloom: 3, x: 56.5, side: 1 },
  { id: 'pink', name: '藕粉', from: '荷花', blob: [2, 2], src: [3, 2], bloom: 5, x: 61.5, side: 1 },
  { id: 'red', name: '朱红', from: '枫叶', blob: [0, 1], src: [1, 1], bloom: 2, x: 90.5, side: 1 },
  { id: 'yellow', name: '鹅黄', from: '菜花', blob: [0, 2], src: [1, 2], bloom: 4, x: 104.5, side: 1 },
];

export const GIFTS = ['樵夫的烟斗', '邮差的信封', '哑女的毛笔', '一截琴弦', '线装书', '纸灯笼', '父亲画了一笔的白纸'];

export const MEMORIES = [
  '六岁那年冬天，她追一只野兔跑进雪林，天黑了也找不到路。老樵夫顺着脚印找到她，背回木屋烤火。她盯着烟斗里那点红光看了一夜，说像爹画的灯。',
  '七岁，她写了第一封信，字歪歪扭扭，信封上画了一盏灯。送信的少年翻了两座山，把信送到海边楼阁。',
  '桥上，哑女握着她的手，教她第一次用水彩。哑女不说话，只在画角写了两个字：“慢点。”',
  '开春她要出远门，站在水榭外听琴。琴师弹了一曲《阳关三叠》送她，她听哭了，又笑着说：回来的时候，要听欢快的。',
  '老先生的书上画着海那边的城。她问那是什么，老先生说，是别人的家。她说：那我去看看别人的家，再回来画我自己的家。',
  '她走那天一大早，全村人提着灯，从村口一直送到渡口。阿婆喊：回来的时候，灯还给你点着。',
  '临走前一晚，父亲把一件赭金色的小斗篷披在她身上，什么也没说，只把楼阁上的灯又拨亮了一些。',
];

// need：'pigment:<id>' | 'whistle' | 'sounds' | 'lamp'
const NPCS = [
  { id: 'woodcutter', name: '拾柴的老樵夫', sheet: 'npc/woodcutter.png', x: 12.5, side: -1, need: 'pigment:orange', gift: 0, memory: 0,
    hint: '他的烟斗没有火光。也许林间某处，藏着一点暖橘色。' },
  { id: 'messenger', name: '送信的少年', sheet: 'npc/messenger.png', x: 33.5, side: -1, need: 'whistle', gift: 1, memory: 1,
    hint: '信被风吹散了。按 F 吹一声口哨，请风帮他把信送回来。' },
  { id: 'painter', name: '桥上写生的哑女', sheet: 'npc/painter_girl.png', x: 50.6, side: -1, need: 'pigment:green', gift: 2, memory: 2,
    hint: '她的画板上，桥还没有颜色。松林里的绿，或许用得上。' },
  { id: 'scholar', name: '晒书的老先生', sheet: 'npc/old_scholar.png', plaza: 'pavilion', need: 'pigment:blue', gift: 4, memory: 4,
    hint: '书页是空白的。湖水的颜色，能把字句找回来吗？' },
  { id: 'zither', name: '断弦的琴师', sheet: 'npc/zither_player.png', plaza: 'waterPavilion', need: 'sounds', gift: 3, memory: 3,
    hint: '琴少了一根弦。去湖边收集三种声音带给他吧。' },
  { id: 'granny', name: '做灯的阿婆', sheet: 'npc/lantern_granny.png', x: 97.2, side: -1, need: 'pigment:red', gift: 5, memory: 5,
    hint: '灯笼面上还没有画。村口的枫叶，红得正好。' },
];

// 可点染物件（paintables.png：5 行 × 2 对，每对 褪色|彩色）
const PAINTABLES = [
  { obj: 3, x: 9.5, side: 1, h: 0.95 },   // 野花
  { obj: 9, x: 46.5, side: 1, h: 2.4 },   // 桃树
  { obj: 4, x: 59.5, side: 1, h: 0.9, water: true }, // 锦鲤
  { obj: 8, x: 84.5, side: 1, h: 1.0 },   // 兰花
  { obj: 0, x: 95.2, side: -1, h: 0.9, y: 1.45, pole: true }, // 灯笼（挂在灯杆上）
  { obj: 6, wall: 0.177, h: 0.74 },          // 窗花（嵌在村口白墙上）
  { obj: 5, x: 95.0, side: 1, h: 1.5 },   // 晾晒的蓝染布
  { obj: 7, x: 126.5, plaza: 'terrace', h: 0.8 }, // 纸鹤
  { obj: 2, x: 143, side: 1, h: 1.4, y: 2.2 }, // 风筝
  { obj: 1, x: 112, side: 1, h: 1.2 },    // 纸风车
];

// 声源（sound_sources.png：3 行 × 2 对）
const SOUNDS = [
  { obj: 2, name: '蛙鸣', x: 57.8, side: -1, water: true, kind: 'frog' },
  { obj: 4, name: '石泉', x: 71.5, side: 1, kind: 'drip' },
  { obj: 1, name: '风铃', x: 77.5, side: 1, kind: 'chime' },
];

// 风动物件（wind_objects.png：每种两行，先褪色后彩色，各 4 帧）
const WINDERS = [
  { obj: 1, x: 41.2, z: -5.5, h: 2.6 },          // 水车
  { obj: 0, x: 99.0, side: 1, off: 3.2, h: 2.2 }, // 风车
  { obj: 2, x: 72, z: -12, h: 2.6, water: true }, // 小船
  { obj: 4, x: 153.6, z: -7.6, h: 0.95, y: 5.4, kite: true },      // 风筝（海边）
];

// 斗篷染色（traveler_cloak_dyes.png：4 列 × 2 行，第 0 格为赭金原色）
export const DYES = [
  { id: 'ochre', name: '赭金', color: null, how: '原本的颜色' },
  { id: 'pine', name: '松绿', color: '#4f7a52', how: '在观瀑台的碑上拓下云纹' },
  { id: 'bluegrey', name: '黛青', color: '#6f8fa3', how: '在溪口石滩的碑上拓下水波纹' },
  { id: 'vermilion', name: '朱红', color: '#c0462e', how: '在海边立起一段折页石阶' },
  { id: 'lotuspink', name: '藕粉', color: '#d98aa0', how: '在湖上立起一座折页长桥' },
  { id: 'moonwhite', name: '月白', color: '#ece6d6', how: '立起湖岸尽头的萤火墙' },
  { id: 'inkgold', name: '墨金', color: '#3f3934', how: '照亮村口白墙上的四幕影戏' },
  { id: 'indigo', name: '蓝染', color: '#3d5f9a', how: '在湖边放出五盏河灯' },
  { id: 'heqing', name: '荷青', color: '#6f9a82', how: '卷二：点亮河岸的八盏灯笼' },
  { id: 'maijin', name: '麦金', color: '#c79a3e', how: '卷三：拾齐七根雁羽' },
  { id: 'meihong', name: '梅红', color: '#b4405a', how: '卷四：揭下八张窗花' },
];

// 折页（foldables.png：2 列 × 5 行，左平面、右立体）
// 小桥、长桥、石阶立起后，对应的岔路才能通行；照壁与松树立在院中、林间。
const FOLDABLES = [
  { row: 4, name: '湖心长桥', bridge: [[50.9, -13.2], [60.9, -13.2]], gate: 'fold:4', h: 3.4, dye: 'lotuspink', lore: 'huxin', water: true, drawn: true },
  { row: 1, name: '后院照壁', x: 100, z: -14.3, h: 2.3, dye: 'moonwhite', lore: 'zhaobi' },
  { row: 3, name: '观海石阶', stairs: [127.2, -7.2], gate: 'fold:3', h: 1.9, dye: 'vermilion', lore: 'jiejing' },
];

// 拓印：碑与石狮上的纹样
const RUB_SPOTS = [
  { id: 'songwen', x: -3.0, z: -3.9 }, { id: 'yunwen', x: 14.2, z: -19.9 }, { id: 'shuibo', x: 35.4, z: -15.9 },
  { id: 'qiaowen', x: 50.6, z: 3.0, at: [50.6, 2.0] }, { id: 'lianwen', x: 62.0, z: -16.1 }, { id: 'huiwen', x: 98.1, z: -5.05, lion: true, at: [99.2, -5.0] },
  { id: 'hewen', x: 132.6, z: -14.8, at: [131.9, -13.6] }, { id: 'langhua', x: 152.6, z: -8.9, at: [151.8, -7.6] },
];
// 落叶标本（leaves.png 4×3，与 LEAVES 顺序一致）
const LEAF_SPOTS = [
  [9.2, -11.4], [34.2, -11.2], [102.8, -9.2], [51.6, -6.0], [89.6, -0.5], [49.6, 2.7],
  [38.4, -12.4], [62.2, -12.2], [153.2, -7.8], [88.8, 3.9], [116.8, -4.4], [-11.4, -2.8],
];
// 风之短签
const NOTE_SPOTS = [[-8.6, -3.2], [10.0, -21.4], [38.8, -13.2], [64.8, -11.9], [98.4, -12.6], [132.4, -12.3], [149.2, -8.8]];
// 走近就会写进风物志的地方
const SIGHTS = [
  { id: 'jieqi', x: -8, z: 0.3, r: 6 }, { id: 'qujing', x: 8.6, z: -9.2, r: 3 }, { id: 'gongqiao', x: 44, z: 0, r: 3 },
  { id: 'ting', x: 66, z: -3.6, r: 3.6 }, { id: 'kuangjing', x: 66, z: -2.4, r: 1.6 }, { id: 'xie', x: 81.5, z: -3.4, r: 3.3 },
  { id: 'beishan', x: 99, z: 0.5, r: 6 }, { id: 'shishi', x: 100, z: -5.0, r: 2.0 }, { id: 'shimo', x: 98.4, z: -12.6, r: 2.0 },
  { id: 'shuigang', x: 101.8, z: -12.8, r: 2.0 }, { id: 'chuiyan', x: 100, z: -11.4, r: 3.0 }, { id: 'taihu', x: 63.6, z: -13.6, r: 3.0 },
  { id: 'lou', x: 125, z: -5, r: 3.6 }, { id: 'huxin', x: 63.6, z: -13.6, r: 3.0 },
  { id: 'shuikou', x: 37.2, z: -14.4, r: 2.6 }, { id: 'tingbu', x: 31.6, z: -10.0, r: 2.2 }, { id: 'jiejing', x: 131.4, z: -13.6, r: 2.5 },
];
// 点染物件对应的风物志条目（paintables 的 obj 序号）
const PAINT_LORE = { 0: 'denglong', 1: 'fengche', 2: 'fengzheng', 5: 'lanran', 6: 'huachuang', 7: 'zhihe' };

// 影戏（shadow_play.png：4 列 × 2 行，每对 未亮|亮起）
const SHADOWS = [
  { col: 0, row: 0, cap: '影子里，小女孩追着一只蝴蝶跑过田埂。' },
  { col: 2, row: 0, cap: '影子里，她站在船头，风把斗篷吹得鼓鼓的。' },
  { col: 0, row: 1, cap: '影子里，她在灯下读书，读到了海。' },
  { col: 2, row: 1, cap: '影子里，父女俩在海边牵着手。' },
];

// 河灯（river_lanterns.png 中亮起的那一格）
const LANTERN_FRAMES = [[1, 0], [3, 0], [1, 1], [3, 1], [1, 2], [3, 2], [1, 3], [3, 3], [1, 4]];

// ---------------------------------------------------------------- 交互系统
export class Interactions {
  constructor({ scene, player, audio, ui, shadowTex, state, onEnding, wall, meta, bridges }) {
    Object.assign(this, { scene, player, audio, ui, shadowTex, state, onEnding, wall, meta, bridges });
    this.creatures = null;
    this.items = [];
    this.fx = [];
    this.windBoost = 0;
    this.focus = null;
    this.sights = [...SIGHTS];
  }

  // 卷二起：只保留通用的交互框架（提示、手势、哼唱、召风、风物志、特效），内容由各卷模块挂进 items
  buildBase() {
    this.winders = []; this.kids = []; this.minis = []; this.lanterns = [];
    this.sights = []; // 卷一的“走近就记下”的风物志点不带到别的卷
    this.father = { kind: 'father', busy: false, done: true, x: 1e9, z: 1e9, anim: {} };
    this.sail = { group: { visible: false }, setFrame() {} };
  }

  spot(x, side, off = 1.0) {
    const n = nearestMain(x, 0);
    const z = n.pz + side * (n.seg.w + off);
    return { x, z, y: terrainHeight(x, z) };
  }

  build() {
    const S = this.scene;
    // 颜料
    for (const p of PIGMENTS) {
      const s = this.spot(p.x, p.side, 0.9);
      const src = new Sprite(S, t2('items/pigments.png'), { cols: 4, rows: 3, height: 0.9, x: s.x, y: s.y, z: s.z, shadow: true, shadowTex: this.shadowTex, edge: true, keep: true });
      src.setFrame(p.src[0], p.src[1]);
      const blob = new Sprite(S, t2('items/pigments.png'), { cols: 4, rows: 3, height: 0.55, x: s.x, y: s.y + 1.05, z: s.z + 0.05, keep: true });
      blob.setFrame(p.blob[0], p.blob[1]);
      this.items.push({ kind: 'pigment', data: p, x: s.x, z: s.z, y: s.y, src, blob, r: 2.5, label: '采色', done: false });
    }
    // 画中人
    for (const n of NPCS) {
      let pos;
      if (n.plaza) {
        const p = PLAZAS.find((q) => q.name === n.plaza);
        pos = { x: p.x + 1.6, z: p.z - 0.4, y: p.y };
      } else {
        pos = this.spot(n.x, n.side, 0.55);
        OBSTACLES.push({ x: pos.x, z: pos.z - 0.3, r: 0.6 });
      }
      const spr = new Sprite(S, t2(n.sheet), { cols: 4, rows: 5, height: NPC_M, x: pos.x, y: pos.y, z: pos.z, ground: GROUND, shadow: true, shadowTex: this.shadowTex, edge: true, shadowScale: 0.35 });
      this.items.push({ kind: 'npc', data: n, ...pos, spr, r: 2.9, done: false, anim: { row: 0, t: Math.random() * 3, play: null } });
    }
    // 父亲（露台）
    const tr = PLAZAS.find((p) => p.name === 'terrace');
    const fpos = { x: tr.x + 0.4, z: tr.z - 0.9, y: tr.y }; // 坐在露台前沿，不被观海石阶挡住
    OBSTACLES.push({ x: fpos.x, z: fpos.z - 0.3, r: 0.75 });
    const fspr = new Sprite(S, t2('npc/father.png'), { cols: 4, rows: 5, height: NPC_M, x: fpos.x, y: fpos.y, z: fpos.z, ground: GROUND, shadow: true, shadowTex: this.shadowTex, edge: true, shadowScale: 0.4 });
    this.father = { kind: 'father', data: { name: '望海的老人' }, ...fpos, spr: fspr, r: 2.6, done: false, anim: { row: 0, t: 0, play: null } };
    this.items.push(this.father);
    // 可点染物件
    const W = this.wall;
    for (const p of PAINTABLES) {
      let s, y;
      if (p.plaza) { const q = PLAZAS.find((v) => v.name === p.plaza); s = { x: p.x, z: q.z - 0.6, y: q.y }; }
      else if (p.wall) { s = { x: W.x0 + (W.x1 - W.x0) * p.wall, z: W.z + 0.03, y: W.y }; }
      else s = this.spot(p.x, p.side, p.water ? 1.6 : 0.8);
      if (p.wall) y = W.y + 0.6; // 白墙粉壁的下沿
      else y = p.water ? 0.02 : s.y + (p.y ?? 0);
      if (p.pole) this.lanternPole(s.x, s.y, s.z);
      const spr = new Sprite(S, t2('interact/paintables.png'), { cols: 4, rows: 5, height: p.h, x: s.x, y, z: s.z + (p.wall ? 0 : 0), shadow: !p.y && !p.water && !p.wall, shadowTex: this.shadowTex, edge: !p.wall, emissive: p.obj === 0 ? 0.85 : 0 });
      if (p.wall) { s.z += 2.5; s.x = Math.max((W.x0 + W.x1) / 2 - 2.4, Math.min(s.x, (W.x0 + W.x1) / 2 + 2.4)); }
      const col = (p.obj % 2) * 2, row = Math.floor(p.obj / 2);
      spr.setFrame(col, row);
      this.items.push({ kind: 'paint', data: p, x: s.x, z: s.z, y: s.y, spr, col, row, r: 2.5, label: '点染', done: false });
    }
    // 声源
    for (const p of SOUNDS) {
      const s = this.spot(p.x, p.side, p.water ? 1.4 : 0.8);
      const spr = new Sprite(S, t2('interact/sound_sources.png'), { cols: 4, rows: 3, height: 1.2, x: s.x, y: p.water ? 0.02 : s.y, z: s.z, shadow: !p.water, shadowTex: this.shadowTex, edge: true });
      const col = (p.obj % 2) * 2, row = Math.floor(p.obj / 2);
      spr.setFrame(col, row);
      this.items.push({ kind: 'sound', data: p, x: s.x, z: s.z, y: s.y, spr, col, row, r: 2.6, label: '拾声', done: false });
    }
    // 风动物件（一直有颜色，起风时转得更快）
    this.winders = WINDERS.map((w) => {
      const s = w.z !== undefined ? { x: w.x, z: w.z, y: terrainHeight(w.x, w.z) } : this.spot(w.x, w.side, w.off);
      const y = w.water ? -0.1 : s.y + (w.y ?? 0);
      const spr = new Sprite(S, t2('interact/wind_objects.png'), { cols: 4, rows: 10, height: w.h, x: s.x, y, z: s.z, shadow: !w.water && !w.y, shadowTex: this.shadowTex, edge: true });
      return { ...w, spr, row: w.obj * 2 + 1, t: Math.random() * 4, base: s };
    });
    // 海边放风筝的孩子：一根细线牵着风筝
    const kw = this.winders.find((w) => w.kite);
    if (kw) {
      const s = { x: 151.0, z: -2.9 };
      s.y = terrainHeight(s.x, s.z);
      kw.kid = new Sprite(S, t2('../b3/festival_kids.png'), { cols: 4, rows: 6, height: FRAME_M * 1.15, x: s.x, y: s.y, z: s.z, ground: GROUND, shadow: true, shadowTex: this.shadowTex, edge: true });
      kw.kidPos = s;
      kw.line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), new THREE.LineBasicMaterial({ color: 0x5a4a3a, transparent: true, opacity: 0.7 }));
      kw.line.frustumCulled = false;
      S.add(kw.line);
      OBSTACLES.push({ x: s.x, z: s.z - 0.2, r: 0.35 });
    }
    // 帆（结局时在海平线上亮起）
    this.sail = new Sprite(S, t2('interact/sail_signal.png'), { cols: 4, rows: 1, height: 6, x: 136, y: -1.2, z: -42, fog: false });
    this.sail.group.visible = false;
    // 村里的孩子（装饰，阿婆复色后欢呼）
    this.kids = [0, 1, 2].map((k) => {
      const s = this.spot(101 + k * 1.6, 1, 1.0 + (k % 2) * 0.5);
      const spr = new Sprite(S, t2('npc/village_kids.png'), { cols: 4, rows: 12, height: FRAME_M, x: s.x, y: s.y, z: s.z, ground: GROUND, shadow: true, shadowTex: this.shadowTex, edge: true });
      return { spr, base: k * 4, t: Math.random() * 3, row: 0 };
    });
    // 结局时出现在海边礁石上的小纸人
    this.minis = [];

    // 折页：平躺在地上的一页，按 E 折起来
    for (const f of FOLDABLES) {
      // 书页平放的位置、立起后的位置、玩家站着折页的位置
      let page, stand, raisedAt, baseY;
      if (f.bridge) {
        const [[ax, az], [bx, bz]] = f.bridge;
        const seg = SEGMENTS.find((s) => s.gate === f.gate);
        page = { x: (ax + bx) / 2, z: (az + bz) / 2 };
        stand = { x: ax - (bx - ax) * 0.12, z: az - (bz - az) * 0.12 };
        baseY = Math.min(seg.a.y, seg.b.y);
        raisedAt = f.drawn ? null : { x: page.x, z: page.z - (f.water ? 1.6 : 0.5), y: baseY - (f.water ? 2.0 : 0.4) };
      } else if (f.stairs) {
        const [sx, sz] = f.stairs;
        page = { x: sx + 0.6, z: sz - 0.9 };
        stand = { x: sx, z: sz };
        baseY = 4.2;
      } else {
        page = { x: f.x, z: f.z };
        stand = { x: f.x, z: f.z + 1.2 };
        baseY = terrainHeight(f.x, f.z);
        raisedAt = { x: f.x, z: f.z - 0.3, y: baseY };
      }
      const y = f.water ? 0.03 : (f.stairs ? baseY : terrainHeight(page.x, page.z)) + 0.03;
      const flatTex = t2('interact/foldables.png').clone();
      flatTex.repeat.set(0.5, 0.2);
      flatTex.offset.set(0, 1 - (f.row + 1) * 0.2);
      const w = f.h * 1.3;
      const flat = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 0.75), new THREE.MeshBasicMaterial({ map: flatTex, transparent: true, depthWrite: false, alphaTest: 0.05 }));
      flat.rotation.x = -Math.PI / 2;
      flat.position.set(page.x, y + 0.02, page.z);
      flat.renderOrder = 1;
      S.add(flat);
      let raised = null;
      if (raisedAt) {
        raised = new Sprite(S, t2('interact/foldables.png'), { cols: 2, rows: 5, aspect: 512 / 384, height: f.h * 1.15, x: raisedAt.x, y: raisedAt.y, z: raisedAt.z, shadow: !f.water && !f.bridge, shadowTex: this.shadowTex, edge: true, popAt: Infinity });
        raised.setFrame(1, f.row);
        if (!f.bridge) OBSTACLES.push({ x: raisedAt.x, z: raisedAt.z - 0.3, r: f.h * 0.5 });
      }
      this.items.push({ kind: 'fold', data: f, x: stand.x, z: stand.z, y: baseY, flat, raised, r: 2.4, label: '折页', done: false });
    }

    // 拓印：碑（石狮）上的纹样
    for (const s of RUB_SPOTS) {
      let spr = null;
      if (!s.lion) {
        spr = this.cxSprite('stele', s.x, s.z, 1.6);
        OBSTACLES.push({ x: s.x, z: s.z - 0.2, r: 0.45 });
      }
      const [ix, iz] = s.at ?? [s.x, s.z + 0.9];
      this.items.push({ kind: 'rub', data: s, x: ix, z: iz, y: terrainHeight(ix, iz), spr, r: 2.2, label: '拓印', done: false });
    }
    // 落叶标本
    LEAF_SPOTS.forEach(([x, z], i) => {
      if (!VOL1_LEAVES.includes(LEAVES[i])) return;
      const y = terrainHeight(x, z);
      const spr = new Sprite(S, t2('../cx/leaves.png'), { cols: 4, rows: 3, height: 0.5, x, y: y + 0.15, z, edge: true });
      spr.setFrame(i % 4, Math.floor(i / 4));
      this.items.push({ kind: 'leaf', data: { id: LEAVES[i], i }, x, z, y, spr, r: 2.0, label: '拾叶', done: false });
    });
    // 风之短签：被风吹到各处的小纸条
    NOTE_SPOTS.forEach(([x, z], i) => {
      const y = terrainHeight(x, z);
      const spr = this.cxSprite(`note_${i + 1}`, x, z, 0.55, y + 0.5);
      this.items.push({ kind: 'note', data: { i }, x, z, y, spr, r: 2.0, label: '拾签', done: false });
    });

    // 影戏：村口白墙上的四幅圆窗，要用阿婆送的纸灯笼去照
    // 每面墙两幅；站在广场里、面朝那面墙，一次照亮两幅
    const panels = SHADOWS.map((sh, i) => {
      const spr = new Sprite(S, t2('interact/shadow_play.png'), { cols: 4, rows: 2, height: 0.62, x: W.shadowXs[i], y: W.y + 0.66, z: W.z + 0.02, emissive: 0 });
      spr.setFrame(sh.col, sh.row);
      return { sh, spr, i };
    });
    for (const [side, x] of [[0, 97.7], [1, 102.3]]) {
      this.items.push({ kind: 'shadow', data: { panels: panels.slice(side * 2, side * 2 + 2) }, x, z: -3.5, y: W.y, r: 1.8, label: '照影', done: false });
    }

    // 放河灯：湖岸栈道上的一处石埠
    const ls = this.spot(73.6, -1, -0.2);
    this.lanternSpot = { kind: 'lantern', data: { name: '放河灯' }, x: ls.x, z: ls.z + 0.4, y: ls.y, r: 2.0, label: '放河灯', done: false };
    this.items.push(this.lanternSpot);
    this.lanterns = [];

    // 村街上另外两盏一直亮着的灯笼
    for (const x of [101.8, 105.6]) {
      const s = this.spot(x, 1, 0.35);
      this.lanternPole(s.x, s.y, s.z);
      const spr = new Sprite(S, t2('interact/paintables.png'), { cols: 4, rows: 5, height: 0.85, x: s.x, y: s.y + 1.5, z: s.z, edge: true, emissive: 0.85 });
      spr.setFrame(1, 0);
    }
  }

  // 灯杆：竖杆 + 横担，灯笼挂在横担下
  lanternPole(x, y, z) {
    const mat = new THREE.MeshLambertMaterial({ color: 0x6d5038 });
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 2.7, 6), mat);
    post.position.set(x - 0.55, y + 1.35, z - 0.05);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.06, 0.06), mat);
    arm.position.set(x - 0.25, y + 2.62, z - 0.05);
    post.castShadow = arm.castShadow = true;
    this.scene.add(post, arm);
    OBSTACLES.push({ x: x - 0.55, z: z - 0.05, r: 0.2 });
  }

  unlockDye(id) {
    const st = this.state;
    if (st.dyes.has(id)) return;
    st.dyes.add(id);
    const d = DYES.find((v) => v.id === id);
    setTimeout(() => this.ui.toast(`斗篷新染色「${d.name}」已收进手账，可在 Esc → 外观 中更换`), 1800);
  }

  // Codex 补充素材的单张精灵
  cxSprite(name, x, z, height, y) {
    const m = this.meta.cx[name];
    return new Sprite(this.scene, t2(`../cx/${name}.png`), { cols: 1, rows: 1, aspect: m.w / m.h, height, x, y: y ?? terrainHeight(x, z) - 0.04, z, shadow: true, shadowTex: this.shadowTex, edge: true });
  }

  // 风物志：解锁一条知识；card 为真时在角落弹出知识卡
  unlockLore(id, card = false) {
    const st = this.state;
    if (!LORE[id] || st.lore.has(id)) return;
    st.lore.add(id);
    if (card) this.ui.loreCard(id);
    else {
      // 一次走近好几处时合成一条消息
      (this.loreQ ||= []).push(LORE[id].title);
      clearTimeout(this.loreQT);
      this.loreQT = setTimeout(() => { this.ui.toast(`风物志新增${this.loreQ.map((t) => `「${t}」`).join('')}　Esc 手账中查看`); this.loreQ = []; }, 700);
    }
    this.ui.refreshJournal();
  }

  // 把一个已完成的物件画成“完成后”的样子（交互时调用，读档时也调用）
  doneVisual(it, animate = false) {
    it.done = true;
    switch (it.kind) {
      case 'pigment': it.blob.group.visible = false; break;
      case 'paint': it.spr.setFrame(it.col + 1, it.row); it.spr.card.setKeep(); break;
      case 'sound': it.spr.setFrame(it.col + 1, it.row); it.spr.card.setKeep(); break;
      case 'npc': it.anim.row = 1; it.spr.setFrame(0, 1); break;
      case 'shadow':
        for (const p of it.data.panels) { p.spr.setFrame(p.sh.col + 1, p.sh.row); p.spr.card.mat.uniforms.uEmissive.value = 0.9; p.spr.card.setKeep(); }
        break;
      case 'fold': {
        it.flat.visible = false;
        const f = it.data;
        if (f.gate) openGate(f.gate);
        if (it.raised) {
          it.raised.card.popAt = -Infinity;
          if (!animate) { it.raised.card.raised = 1; it.raised.card.vel = 0; it.raised.card.applyRaise(); }
        }
        // 第三批的两层手绘桥：折起后从书页里立起
        const br = f.gate && this.bridges?.[f.gate];
        if (br) for (const card of [br.back, br.front]) { card.popAt = -Infinity; if (!animate) { card.raised = 1; card.vel = 0; card.applyRaise(); } }
        const g = f.gate && GATE_GROUPS[f.gate];
        if (g) { g.visible = true; g.position.y = animate ? -2.6 : 0; this.rising = animate ? g : this.rising; }
        break;
      }
      case 'rub': if (it.spr) it.spr.card.mat.uniforms.uTint.value.set(0xfff4dc); break;
      case 'leaf': case 'note': it.spr.group.visible = false; break;
      default: break;
    }
  }

  // 读档：按存下来的进度把世界恢复原样
  restoreFrom(st) {
    for (const it of this.items) {
      const d = it.data;
      const done =
        (it.kind === 'pigment' && st.pigments.has(d.id)) || (it.kind === 'npc' && st.helped.has(d.id)) ||
        (it.kind === 'sound' && st.sounds.has(d.kind)) || (it.kind === 'paint' && st.paintedIds?.has(this.items.indexOf(it))) ||
        (it.kind === 'fold' && st.folds.has(d.row)) || (it.kind === 'shadow' && d.panels.every((p) => st.shadows.has(p.i))) ||
        (it.kind === 'rub' && st.rubs.has(d.id)) || (it.kind === 'leaf' && st.leaves.has(d.id)) || (it.kind === 'note' && st.notes.has(d.i));
      if (done) this.doneVisual(it);
    }
    if (st.memories.has(6)) { this.father.done = true; this.father.anim.row = 1; this.placeMinis(); this.sail.group.visible = true; this.sail.setFrame(3, 0); }
    if (st.helped.has('granny')) st.cheer = true;
  }

  have(need) {
    const st = this.state;
    if (need.startsWith('pigment:')) return st.pigments.has(need.slice(8));
    if (need === 'sounds') return st.sounds.size >= 3;
    return false;
  }

  // 每帧：动画、最近的可交互物、提示
  update(dt, camera, size) {
    this.windBoost = Math.max(0, this.windBoost - dt * 0.35);
    const P = this.player;
    let best = null, bd = Infinity;
    for (const it of this.items) {
      const d = Math.hypot(it.x - P.x, it.z - P.z);
      const now = performance.now() / 1000;
      if (it.kind === 'fold' && it.raised) it.raised.card.update(dt, 0, 0);
      if (it.kind === 'pigment' && !it.done) it.blob.group.position.y = it.y + 1.0 + Math.sin(now * 1.6 + it.x) * 0.08;
      if (it.kind === 'leaf' && !it.done) it.spr.group.position.y = it.y + 0.12 + Math.abs(Math.sin(now * 1.4 + it.x)) * 0.12;
      if (it.kind === 'note' && !it.done) { it.spr.group.position.y = it.y + 0.45 + Math.sin(now * 2 + it.z) * 0.12; it.spr.group.rotation.z = Math.sin(now * 1.7 + it.x) * 0.15; }
      if (it.kind === 'npc' || it.kind === 'father') this.animateNpc(it, dt);
      if (it.done && it.kind !== 'npc' && it.kind !== 'father') continue;
      if (it.kind === 'npc' && (it.anim.play || it.busy)) continue;
      if (it.kind === 'father' && (it.done || it.busy)) continue;
      if (it.kind === 'custom' && it.busy) continue;
      if (d < it.r && d < bd) { bd = d; best = it; }
    }
    // 小生灵：未观察过的才提示（猫在被观察后会跟着你）
    if (this.creatures) {
      for (const c of this.creatures.list) {
        if (c.hidden || (c.S.kind === 'flee' && c.state !== 'idle')) continue;
        if (this.state.seen.has(c.sp) && c.sp !== 'cat') continue;
        if (c.sp === 'cat' && c.follow) continue;
        const d = Math.hypot(c.x - P.x, c.z - P.z);
        if (d < 2.6 && d < bd) { bd = d; best = { kind: 'creature', c, x: c.x, z: c.z, y: c.y, r: 2.6 }; }
      }
    }
    this.focus = best;
    // 走近就写进风物志的地方
    for (const s of this.sights) if (!this.state.lore.has(s.id) && Math.hypot(s.x - P.x, s.z - P.z) < s.r) this.unlockLore(s.id);
    // 观海石阶从地面升起
    if (this.rising) {
      this.rising.position.y = Math.min(0, this.rising.position.y + dt * 2.2);
      if (this.rising.position.y >= 0) this.rising = null;
    }
    // 风动物件
    for (const w of this.winders) {
      w.t += dt * (2.2 + this.windBoost * 7);
      w.spr.setFrame(Math.floor(w.t) % 4, w.row);
      if (w.obj === 2) w.spr.group.position.x = w.base.x + Math.sin(performance.now() / 4000) * 1.5 + this.windBoost * 0.8;
      if (w.obj === 4) {
        const t = performance.now() / 1000;
        const g = w.spr.group.position;
        g.y = w.base.y + w.y + Math.sin(t * 1.1) * 0.25 + this.windBoost * 1.2;
        g.x = w.base.x + Math.sin(t * 0.37) * 0.6;
        if (w.kid) {
          w.kidT = (w.kidT || 0) + dt * 2.5;
          w.kid.setFrame(Math.floor(w.kidT) % 4, 3);
          const p = w.line.geometry.attributes.position;
          p.setXYZ(0, w.kidPos.x + 0.25, w.kidPos.y + 0.95, w.kidPos.z + 0.05);
          p.setXYZ(1, g.x, g.y + w.h * 0.25, g.z);
          p.needsUpdate = true;
        }
      }
    }
    for (const k of this.kids) {
      k.t += dt * 3;
      k.spr.setFrame(Math.floor(k.t) % 4, k.base + (this.state.cheer ? 3 : 0));
    }
    // 特效
    for (let i = this.fx.length - 1; i >= 0; i--) {
      const f = this.fx[i];
      f.t += dt;
      const k = f.t / f.dur;
      if (k >= 1) { f.spr.dispose(this.scene); this.fx.splice(i, 1); continue; }
      if (f.fps) f.spr.setFrame(Math.floor(f.t * f.fps) % f.frames, f.row);
      else f.spr.setFrame(Math.min(f.frames - 1, Math.floor(k * f.frames)), f.row);
      f.spr.group.position.y += (f.rise ?? 0) * dt;
      if (f.vx) f.spr.group.position.x += f.vx * dt;
      const fadeIn = f.fadeIn ? Math.min(1, k / f.fadeIn) : 1;
      f.spr.card.setOpacity((k > 0.7 ? 1 - (k - 0.7) / 0.3 : 1) * fadeIn * (f.opacity ?? 1));
    }
    // 河灯：缓缓漂向湖心，轻轻起伏
    for (const L of this.lanterns) {
      L.t += dt;
      const g = L.spr.group.position;
      g.z += (L.tz - g.z) * dt * 0.05;
      g.x += Math.sin(L.t * 0.3 + L.ph) * dt * 0.12;
      g.y = 0.02 + Math.sin(L.t * 1.6 + L.ph) * 0.025;
    }
    // 提示
    if (best) {
      const v = new THREE.Vector3(best.x, best.y + (best.promptY ?? (best.kind === 'npc' || best.kind === 'father' ? 2.9 : 1.9)), best.z).project(camera);
      const label = this.labelFor(best);
      this.ui.prompt(label, (v.x * 0.5 + 0.5) * innerWidth, (1 - (v.y * 0.5 + 0.5)) * innerHeight);
    } else this.ui.prompt(null);
  }

  labelFor(it) {
    if (it.kind === 'npc') {
      if (it.data.need === 'whistle') return 'F　召风';
      if (it.done) return 'E　搭话';
      return this.have(it.data.need) ? 'E　点染' : 'E　端详';
    }
    if (it.kind === 'father') return 'E　点灯';
    if (it.kind === 'paint') return this.state.pigments.size ? 'E　点染' : 'E　端详';
    if (it.kind === 'shadow') return this.state.gifts.has(5) ? 'E　照影' : 'E　端详';
    if (it.kind === 'lantern') return `E　放河灯（${this.state.lanterns}）`;
    if (it.kind === 'creature') return it.c.sp === 'cat' ? 'E　逗逗它' : 'E　观察';
    if (it.kind === 'custom') return 'E　' + (typeof it.label === 'function' ? it.label() : it.label);
    return 'E　' + it.label;
  }

  animateNpc(it, dt) {
    const a = it.anim;
    a.t += dt;
    if (a.play) {
      const p = a.play;
      p.t += dt;
      const f = Math.min(3, Math.floor((p.t / p.dur) * 4));
      it.spr.setFrame(f, p.row);
      if (p.t >= p.dur) { a.play = null; p.done?.(); }
      return;
    }
    const seq = [0, 1, 2, 3, 2, 1];
    it.spr.setFrame(seq[Math.floor(a.t * 2.6) % seq.length], a.row);
  }

  play(it, row, dur) {
    return new Promise((res) => { it.anim.play = { row, dur, t: 0, done: res }; });
  }

  spawnFx(sheet, { x, y, z, row = 0, cols = 4, rows = 1, frames = 4, dur = 0.9, height = 1.6, rise = 0, vx = 0, fps, fadeIn, opacity, ground = 0 }) {
    const spr = new Sprite(this.scene, t2(sheet), { cols, rows, height, x, y, z, renderOrder: 3, ground, keep: true });
    this.fx.push({ spr, row, frames, dur, t: 0, rise, vx, fps, fadeIn, opacity });
  }

  // ---- 玩家按 E
  interact() {
    const it = this.focus;
    const P = this.player;
    if (P.sitting) P.action = null; // 坐着时按 E：先站起来再互动
    if (!it || P.action) return;
    const st = this.state;
    if (it.kind === 'custom') { it.use(it); return; }
    if (it.kind === 'pigment') {
      P.playAction('paint', {
        face: it, dur: 0.6, hitAt: 0.5, onHit: () => {
          it.done = true;
          st.pigments.add(it.data.id);
          it.blob.dispose(this.scene);
          this.spawnFx('fx/paint_bloom.png', { x: it.x, y: it.y + 0.6, z: it.z + 0.1, row: it.data.bloom, rows: 6, height: 1.8 });
          this.audio.chime(0);
          this.ui.toast(`采得「${it.data.name}」　——　${it.data.from}里的颜色`);
          this.ui.refreshJournal();
        },
      });
    } else if (it.kind === 'paint') {
      if (!st.pigments.size) { this.ui.toast('它褪了色。先去采一点颜色吧。'); return; }
      P.playAction('paint', {
        face: it, dur: 0.75, onHit: () => {
          this.doneVisual(it);
          st.painted += 1;
          st.paintedIds.add(this.items.indexOf(it));
          if (PAINT_LORE[it.data.obj]) this.unlockLore(PAINT_LORE[it.data.obj], true);
          const pig = PIGMENTS.find((p) => st.pigments.has(p.id));
          this.spawnFx('fx/paint_bloom.png', { x: it.x, y: it.y + 0.2, z: it.z + 0.2, row: pig.bloom, rows: 6, height: 2.0 });
          this.audio.chime(1);
          this.ui.toast(`点染 ${st.painted} / ${PAINTABLES.length}`);
          this.ui.refreshJournal();
        },
      });
    } else if (it.kind === 'sound') {
      P.playAction('paint', {
        face: it, dur: 0.6, onHit: () => {
          it.done = true;
          this.doneVisual(it);
          st.sounds.add(it.data.kind);
          if (it.data.kind === 'chime') this.unlockLore('fengling', true);
          this.spawnFx('fx/music_notes.png', { x: it.x, y: it.y + 1.2, z: it.z + 0.2, height: 1.4, rise: 0.6, dur: 1.4 });
          this.audio.sound(it.data.kind);
          this.ui.toast(`拾得「${it.data.name}」　${st.sounds.size} / 3`);
          this.ui.refreshJournal();
        },
      });
    } else if (it.kind === 'npc') {
      const n = it.data;
      if (it.done) { it.busy = true; this.ui.say(talkLines(`${n.id}.after`)).then(() => { it.busy = false; }); return; }
      if (n.need === 'whistle' || !this.have(n.need)) { this.audio.page(); this.ui.say(talkLines(`${n.id}.ask`)); return; }
      this.ui.say(talkLines(`${n.id}.thanks`)).then(() => P.playAction('paint', { face: it, dur: 0.75, onHit: () => this.restore(it) }));
    } else if (it.kind === 'father') {
      this.ui.say(talkLines('father.meet')).then(() => this.ending(it));
    } else if (it.kind === 'fold') {
      P.playAction('fold', {
        face: { x: it.data.bridge ? it.data.bridge[1][0] : it.x, z: it.data.bridge ? it.data.bridge[1][1] : it.z - 1 }, dur: 1.0, hitAt: 0.7, onHit: () => {
          st.folds.add(it.data.row);
          this.doneVisual(it, true);
          this.audio.fold();
          this.spawnFx('fx/paper_crane.png', { x: it.x + 0.4, y: it.y + 0.6, z: it.z + 0.3, rows: 2, frames: 4, row: 1, fps: 6, dur: 2.4, height: 1.3, rise: 1.2, vx: 1.0 });
          this.ui.toast(it.data.gate ? `立起「${it.data.name}」，前面的路通了　折页 ${st.folds.size} / ${FOLDABLES.length}` : `立起「${it.data.name}」　折页 ${st.folds.size} / ${FOLDABLES.length}`);
          this.unlockDye(it.data.dye);
          if (it.data.lore) this.unlockLore(it.data.lore);
          this.ui.refreshJournal();
        },
      });
    } else if (it.kind === 'shadow') {
      if (!st.gifts.has(5)) { this.ui.toast('墙上有一圈淡淡的圆窗。要是有一盏灯来照一照……（村里做灯的阿婆）'); return; }
      P.playAction('paint', {
        face: { x: it.x, z: it.z - 2 }, dur: 0.8, onHit: () => {
          for (const p of it.data.panels) st.shadows.add(p.i);
          this.doneVisual(it);
          this.audio.chime(1);
          it.data.panels.forEach((p, k) => setTimeout(() => this.ui.toast(p.sh.cap), k * 2600));
          this.unlockLore('piying');
          if (st.shadows.size >= SHADOWS.length) this.unlockDye('inkgold');
          this.ui.refreshJournal();
        },
      });
    } else if (it.kind === 'rub') {
      P.playAction('paint', {
        face: it.data.lion ? { x: it.data.x, z: it.data.z } : { x: it.x, z: it.z - 1 }, dur: 1.1, hitAt: 0.6, onHit: () => {
          st.rubs.add(it.data.id);
          this.doneVisual(it);
          this.audio.page();
          this.unlockLore('tuoyin');
          this.unlockLore(it.data.id, true);
          // 拓下云纹与水波纹，各得一种斗篷染色
          const RUB_DYE = { yunwen: 'pine', shuibo: 'bluegrey' };
          if (RUB_DYE[it.data.id]) this.unlockDye(RUB_DYE[it.data.id]);
          this.ui.toast(`拓得「${LORE[it.data.id].title}」　拓印 ${st.rubs.size} / ${RUB_SPOTS.length}`);
          this.ui.refreshJournal();
        },
      });
    } else if (it.kind === 'leaf') {
      P.playAction('gesture', {
        row: 4, dur: 0.7, hitAt: 0.6, onHit: () => {
          st.leaves.add(it.data.id);
          this.doneVisual(it);
          this.audio.chime(0);
          this.unlockLore(it.data.id, true);
          this.ui.toast(`夹进手账的落叶：「${LORE[it.data.id].title}」　${st.leaves.size} / ${VOL1_LEAVES.length}`);
          this.ui.refreshJournal();
        },
      });
    } else if (it.kind === 'note') {
      P.playAction('gesture', {
        row: 3, face: it, dur: 0.8, hitAt: 0.5, onHit: () => {
          st.notes.add(it.data.i);
          this.doneVisual(it);
          this.audio.page();
          this.ui.toast(`风之短签：「${NOTES[it.data.i]}」　${st.notes.size} / ${NOTES.length}`);
          this.ui.refreshJournal();
        },
      });
    } else if (it.kind === 'creature') {
      const c = it.c;
      c.observing = true;
      P.playAction('gesture', {
        row: c.sp === 'cat' ? 1 : 3, face: c, dur: 0.9, hitAt: 0.5, onHit: () => {
          c.observing = false;
          st.seen.add(c.sp);
          this.unlockLore(c.sp, true);
          if (c.sp === 'cat') { c.follow = true; this.ui.toast('小猫伸了个懒腰，跟在了你身后。'); }
          else this.ui.toast(`静静看了一会儿「${LORE[c.sp].title}」`);
          this.ui.refreshJournal();
        },
      });
    } else if (it.kind === 'lantern') {
      P.playAction('gesture', {
        row: 5, face: { x: it.x, z: it.z - 3 }, dur: 1.3, hitAt: 0.75, onHit: () => {
          const fr = LANTERN_FRAMES[st.lanterns % LANTERN_FRAMES.length];
          const spr = new Sprite(this.scene, t2('interact/river_lanterns.png'), { cols: 4, rows: 5, height: 0.55, x: it.x + (Math.random() - 0.5), y: 0.02, z: it.z - 1.6, emissive: 0.9 });
          spr.setFrame(fr[0], fr[1]);
          this.lanterns.push({ spr, t: 0, ph: Math.random() * 6, tz: -6 - Math.random() * 16 });
          if (this.lanterns.length > 14) this.lanterns.shift().spr.dispose(this.scene);
          st.lanterns += 1;
          this.audio.plop();
          this.unlockLore('hedeng', st.lanterns === 1);
          this.ui.toast(st.lanterns === 1 ? '一盏河灯，慢慢漂向湖心。' : `河灯 ${st.lanterns} 盏`);
          if (st.lanterns >= 5) this.unlockDye('indigo');
          this.ui.refreshJournal();
        },
      });
    }
  }

  // ---- 手势与哼唱（数字键 1–5，Q）
  gesture(i) {
    const P = this.player;
    if (P.action) return;
    const dur = [1.1, 1.0, 0.9, 1.0, 1.2][i];
    P.playAction('gesture', { row: i, dur, hold: i === 4, hitAt: 0.5, onHit: () => { if (i === 2) this.audio.clap(); } });
  }

  hum() {
    const P = this.player;
    if (P.action) return;
    P.playAction('hum', { dur: 0.8, loops: 3, hitAt: 0.05, onHit: () => this.audio.hum() });
    for (let k = 0; k < 3; k++) setTimeout(() => this.spawnFx('fx/music_notes.png', { x: P.x + 0.3, y: P.y + 1.2, z: P.z + 0.2, height: 1.0, rise: 0.7, dur: 1.4, vx: 0.3 }), k * 700);
  }

  // ---- 玩家按 F：召风
  whistle() {
    const P = this.player;
    if (P.action) return;
    P.playAction('whistle', {
      dur: 0.9, hitAt: 0.45, onHit: () => {
        this.windBoost = 1.6;
        this.audio.whistle();
        const dir = P.facing.x >= 0 ? 1 : -1;
        this.spawnFx('fx/wind_gust.png', { x: P.x - dir * 1.5, y: P.y + 0.4, z: P.z + 0.6, height: 2.4, dur: 1.2, vx: dir * 5 });
        const m = this.items.find((i) => i.kind === 'npc' && i.data.need === 'whistle' && !i.done);
        if (m && Math.hypot(m.x - P.x, m.z - P.z) < 7) setTimeout(() => this.restore(m), 500);
      },
    });
  }

  async restore(it) {
    const n = it.data, st = this.state;
    if (it.done || it.anim.play) return;
    it.done = true;
    const bloomRow = n.need.startsWith('pigment:') ? PIGMENTS.find((p) => p.id === n.need.slice(8)).bloom : 3;
    this.spawnFx('fx/paint_bloom.png', { x: it.x, y: it.y + 0.8, z: it.z + 0.3, row: bloomRow, rows: 6, height: 2.6, dur: 1.1 });
    this.audio.restore();
    await this.play(it, 2, 1.6);
    it.anim.row = 1;
    this.spawnFx('fx/memory_glow.png', { x: it.x, y: it.y + 0.2, z: it.z + 0.3, height: 3.2, dur: 1.6 });
    // 往事重演：记忆里的小女孩，半透明地从画中人身边走过
    this.spawnFx('memory/daughter_child.png', { x: it.x - 1.8, y: it.y, z: it.z + 0.9, rows: 4, row: 1, frames: 4, fps: 6, dur: 2.8, height: FRAME_M, vx: 1.3, fadeIn: 0.2, opacity: 0.75, ground: GROUND });
    await this.play(it, 3, 1.5);
    st.helped.add(n.id);
    // 补全一折，在手账上盖一枚朱印
    const ch = CHAPTERS.findIndex((c) => c.id === n.id);
    if (ch >= 0) setTimeout(() => this.ui.toast(`${CHAPTERS[ch].n}「${CHAPTERS[ch].title}」补全了，手账上多了一枚朱印`), 400);
    this.unlockLore('yinzhang');
    const NPC_LORE = { painter: 'wenfang', zither: 'guqin', granny: 'denglong', messenger: 'jieqi' };
    if (NPC_LORE[n.id]) this.unlockLore(NPC_LORE[n.id], true);
    st.gifts.add(n.gift);
    st.memories.add(n.memory);
    if (n.id === 'granny') st.cheer = true;
    this.ui.toast(`${n.name}送你「${GIFTS[n.gift]}」`);
    this.ui.refreshJournal();
    if (n.need === 'whistle') await this.ui.say(talkLines(`${n.id}.thanks`));
    this.ui.memory(n.memory);
  }

  async ending(it) {
    if (it.busy) return;
    it.busy = true;
    const P = this.player, st = this.state;
    P.enabled = false;
    this.audio.restore();
    await this.play(it, 2, 1.8);
    it.anim.row = 1;
    this.sail.group.visible = true;
    for (let f = 0; f < 4; f++) { this.sail.setFrame(f, 0); await wait(550); }
    this.audio.swell();
    P.group.visible = false; P.blob.visible = false;
    await this.play(it, 3, 2.6);
    it.spr.setFrame(3, 3);
    st.memories.add(6); st.gifts.add(6);
    it.done = true;
    this.placeMinis();
    this.ui.refreshJournal();
    await wait(600);
    this.onEnding?.();
    P.group.visible = true; P.blob.visible = true;
    it.anim.row = 1;
    P.enabled = true;
  }

  placeMinis() {
    const helped = this.items.filter((i) => i.kind === 'npc' && i.done);
    helped.forEach((it, k) => {
      const x = 146 + k * 2.4, z = -6.5 - (k % 2) * 1.2;
      const spr = new Sprite(this.scene, t2(it.data.sheet), { cols: 4, rows: 5, height: 2.35, x, y: terrainHeight(x, z), z, ground: GROUND, shadow: true, shadowTex: this.shadowTex, edge: true });
      this.minis.push({ spr, t: k * 0.7 });
    });
  }

  updateMinis(dt) {
    for (const m of this.minis) { m.t += dt * 2.5; m.spr.setFrame(Math.floor(m.t) % 4, 4); }
  }
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
export const TOTALS = {
  paint: PAINTABLES.length, sounds: SOUNDS.length, npcs: NPCS.length, folds: FOLDABLES.length, shadows: SHADOWS.length, lanterns: 5,
  rubs: RUB_SPOTS.length, leaves: VOL1_LEAVES.length, notes: NOTE_SPOTS.length, creatures: 9, lore: Object.keys(LORE).filter((k) => !LORE_HIDDEN.includes(LORE[k].cat)).length,
};
export { walkInfo };

