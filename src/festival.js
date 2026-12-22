// 海边庙会：渔港、酒肆、集市、戏台、舞狮、妈祖庙（第三批素材）
// 所有交互都以 kind: 'custom' 挂进 Interactions.items，由 it.use() 处理。
import * as THREE from 'three';
import { Card } from './cards.js';
import { Sprite, GROUND } from './interact.js';
import { terrainHeight, nearestMain, PLAZAS, OBSTACLES, waterMask } from './route.js';
import { tex } from './world.js';
import { FAIR_ITEMS, MASKS } from './lore.js';
import { lines } from './dialogue.js';
import { WINTER } from './vol.js';

const B3 = 'assets/build/b3/';
const setFlip = (card, on) => { card.mat.uniforms.uFlip.value = on ? 1 : 0; if (card.back) card.back.material.uniforms.uFlip.value = on ? 1 : 0; };
const TEX = {};
const WINTER_B = new Set(['temple_mazu', 'opera_stage', 'tavern']); // 卷四：除夕的海边，庙、戏台、酒肆覆雪
const WINTER_B5 = new Set(['market_stalls', 'harbor_props']); // 第五批：摊位积雪、渔船覆雪
function t3(name) {
  if (!TEX[name]) {
    const t = tex(WINTER && WINTER_B.has(name) ? `assets/build/b4/ch4/${name}_winter.png` : WINTER && WINTER_B5.has(name) ? `assets/build/b5/ch4/${name}_winter.png` : B3 + name + '.png', false);
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
    TEX[name] = t;
  }
  return TEX[name];
}

// 图集：列、行、单格宽高、基线
const ATLAS = {
  market_stalls: [4, 2, 640, 640, 608], vendors: [4, 8, 320, 320, 296], festival_kids: [4, 6, 320, 320, 296],
  harbor_folk: [4, 6, 320, 320, 296], harbor_props: [4, 3, 512, 512, 480], lion_dance: [4, 4, 320, 320, 296],
  lion_drummer: [4, 2, 320, 320, 296], opera_dan: [4, 2, 320, 320, 296], opera_jing: [4, 2, 320, 320, 296],
  opera_masks: [4, 2, 384, 384, 352], gulls: [4, 3, 256, 256, 232], sails: [3, 1, 768, 768, 736], coast_fx: [4, 2, 512, 256, 232],
  riddle_lanterns: [3, 1, 384, 512, 480], sugar_paintings: [3, 1, 384, 512, 480], dough_figures: [4, 1, 256, 384, 352], paper_cuts: [4, 2, 384, 384, 352],
};
const SINGLE = { temple_mazu: [1024, 768, 744], opera_stage: [1024, 768, 744], tavern: [1024, 768, 744], tea_stall: [1024, 768, 744], fisher_hut: [1024, 768, 744], temple_censer: [512, 512, 464] };

const RIDDLES = [
  { q: '麻屋子，红帐子，\n里面住着白胖子。', a: ['花生', '核桃', '红枣'], ok: 0 },
  { q: '有面没有口，有脚没有手，\n虽有四只脚，自己不会走。', a: ['板凳', '桌子', '木马'], ok: 1 },
  { q: '千条线，万条线，\n掉到水里看不见。', a: ['雨', '雪', '蛛丝'], ok: 0 },
  { q: '弯弯身子像把弓，长长胡须两边翘，\n水里游时青灰色，一下锅就满身红。', a: ['螃蟹', '龙虾', '虾'], ok: 2 },
  { q: '一个娃娃穿绿袍，头上一撮红缨毛，\n剥开衣裳看一看，满身金牙对你笑。', a: ['石榴', '玉米', '辣椒'], ok: 1 },
];
const MASK_WHO = ['关羽', '包拯', '曹操', '窦尔敦', '典韦', '程咬金', '如来'];
const MASK_TALE = [
  '红脸是关羽。他千里走单骑，过五关斩六将，只为回到结义兄长身边。红色，是一颗赤胆忠心。',
  '黑脸是包拯。额头上一弯月牙，传说他日断阳、夜断阴，铁面无私，连皇亲国戚也不放过。',
  '白脸是曹操。白色是心里藏着事、多疑多计。可戏台上的白脸，也常常是最难演的那一个。',
  '蓝脸是窦尔敦。绿林里的好汉，性子刚强，宁折不弯。蓝色，是倔强。',
  '黄脸是典韦。勇猛却暴躁，打起仗来不要命。黄色，是骁勇凶猛。',
  '绿脸是程咬金。草莽出身，三板斧打天下，粗中有细，是个福将。',
  '金脸是神佛。金色只给天上的神仙和佛祖，一出场，满台都亮了。',
];


export class Festival {
  constructor({ scene, scenery, inter, audio, ui, state, player, shadowTex }) {
    Object.assign(this, { scene, scenery, inter, audio, ui, state, player, shadowTex });
    this.anims = []; // 循环动画的精灵
    this.fx = [];
    this.gulls = [];
    this.waves = [];
    this.t = 0;
  }

  // ---------------------------------------------------------------- 摆放工具
  side(x, s, off) {
    const n = nearestMain(x, 0);
    const z = n.pz + s * (n.seg.w + off);
    return { x, z, y: terrainHeight(x, z) };
  }

  // 单张：建筑与大件
  single(name, x, z, height, o = {}) {
    const [w, h, base] = SINGLE[name];
    const y = (o.y ?? terrainHeight(x, z)) - ((h - base) / h) * height;
    const card = new Card({
      map: t3(name), aspect: w / h, height, x, y, z, edge: o.edge ?? true, shadow: o.shadow ?? true, shadowTex: this.shadowTex,
      castShadow: o.castShadow ?? true, popAt: o.popAt ?? x - 10, flip: o.flip ?? false, shadowScale: o.shadowScale ?? 0.9, emissive: o.emissive,
    });
    card.occluder = !!o.occluder;
    this.scene.add(card.group);
    this.scenery.cards.push(card);
    if (o.block) for (let dx = -card.w * 0.42; dx <= card.w * 0.42; dx += 0.8) OBSTACLES.push({ x: x + dx, z: z - 0.2, r: o.block });
    return card;
  }

  // 图集中的一格
  cell(name, col, row, x, z, height, o = {}) {
    const [cols, rows, cw, ch, base] = ATLAS[name];
    const spr = new Sprite(this.scene, t3(name), {
      cols, rows, aspect: cw / ch, height, x, y: o.y ?? terrainHeight(x, z), z, ground: (ch - base) / ch,
      shadow: o.shadow ?? true, shadowTex: this.shadowTex, edge: o.edge ?? true, shadowScale: o.shadowScale ?? 0.5,
      popAt: o.popAt ?? x - 8, flip: o.flip ?? false, emissive: o.emissive, fog: o.fog, renderOrder: o.renderOrder,
    });
    spr.setFrame(col, row);
    spr.card.occluder = !!o.occluder;
    this.scenery.cards.push(spr.card);
    if (o.block) OBSTACLES.push({ x, z: z - 0.2, r: o.block });
    return spr;
  }

  // 会动的人物：idle 行循环，play() 播一行
  actor(name, x, z, height, row, o = {}) {
    const spr = this.cell(name, 0, row, x, z, height, { shadowScale: 0.35, ...o, block: undefined });
    const a = { spr, row, t: Math.random() * 3, fps: o.fps ?? 2.6, play: null, pingpong: o.pingpong ?? true, x, z };
    this.anims.push(a);
    if (o.block !== undefined) OBSTACLES.push({ x, z: z - 0.2, r: o.block });
    return a;
  }
  play(a, row, dur, loops = 1) {
    return new Promise((res) => { a.play = { row, dur, loops, t: 0, done: res }; });
  }

  item(o) {
    const it = { kind: 'custom', y: terrainHeight(o.x, o.z), r: 2.6, done: false, ...o };
    this.inter.items.push(it);
    return it;
  }

  // 帧动画特效（漂起、渐隐）
  puff(name, col, row, x, y, z, { height = 1, dur = 2, rise = 0.5, vx = 0, fall = 0, spin = 0, opacity = 1, fadeIn = 0.15 } = {}) {
    const [cols, rows, cw, ch] = ATLAS[name];
    const spr = new Sprite(this.scene, t3(name), { cols, rows, aspect: cw / ch, height, x, y, z, renderOrder: 3, keep: true });
    spr.setFrame(col, row);
    this.fx.push({ spr, t: 0, dur, rise, vx, fall, spin, opacity, fadeIn, vy: rise });
    return spr;
  }

  // ---------------------------------------------------------------- 布景
  build() {
    const st = this.state;
    const P = (name) => PLAZAS.find((p) => p.name === name);
    const fair = P('fair'), yard = P('templeyard'), pier = P('pierhead');

    // —— 渔家：压石屋顶的小屋、补网的老渔夫、晒网与晒鱼架
    // 渔家小屋原在观海台山坡后面，只露出半个屋顶，去掉
    this.cell('harbor_props', 2, 0, 133.2, -6.8, 1.9, { block: 0.5 });
    this.cell('harbor_props', 3, 0, 136.4, -8.0, 1.8, { block: 0.5 });
    this.cell('harbor_props', 2, 1, 136.2, -5.4, 0.9, { block: 0.35 });
    this.fisher = this.actor('harbor_folk', 136.0, -2.5, 2.45, 1, { block: 0.45, fps: 2 });
    this.item({ x: 136.0, z: -2.3, promptY: 2.5, label: '搭话', use: (it) => this.talk(it, this.fisher, 1, 'fisher', ['yujia']) });

    // —— 临街酒肆与掌柜
    this.single('tavern', 139.2, -7.4, 4.4, { block: 0.8 });
    this.cell('harbor_props', 2, 2, 141.3, -7.1, 0.9, { y: terrainHeight(140.9, -7) + 2.2, shadow: false, castShadow: false });
    this.keeper = this.actor('harbor_folk', 141.0, -3.4, 2.45, 4, { block: 0.4 });
    this.item({ x: 141.0, z: -3.4, promptY: 2.5, label: '进店坐坐', use: (it) => this.talk(it, this.keeper, 5, 'keeper', ['jiuqi', 'zhongguojie']) });

    // —— 集市：每个摊位占一格，摊主站在摊子旁边留出的空地上，人和摊子互不遮挡
    // 北侧（路后）：糖画、剪纸；南侧（路前，离路远一些、矮一些）：包子、灯谜、糖葫芦、卖鱼、风筝、面人
    const N = (x, off = 1.3) => this.side(x, -1, off), S = (x) => this.side(x, 1, 2.1);
    const stall = (col, row, s, h, o = {}) => this.cell('market_stalls', col, row, s.x, s.z, h, { shadowScale: 0.8, ...o, block: undefined });
    const blockStall = (s, w) => { for (let dx = -w / 2 + 0.4; dx <= w / 2 - 0.3; dx += 0.7) OBSTACLES.push({ x: s.x + dx, z: s.z - 0.15, r: 0.5 }); };
    const sSugar = N(145.2), sCut = N(154.3, 1.0);
    stall(0, 0, sSugar, 2.8); blockStall(sSugar, 2.2);
    stall(2, 0, sCut, 2.8); blockStall(sCut, 2.2);
    this.sugarMan = this.actor('vendors', sSugar.x - 2.05, sSugar.z + 0.1, 2.2, 0, { block: 0.35 });
    this.cutGran = this.actor('vendors', sCut.x - 2.05, sCut.z + 0.1, 2.2, 4, { block: 0.35 });
    const sBun = S(138.8), sRiddle = S(141.9), sHulu = S(145.0), sFish = S(148.6), sKite = S(154.2), sDough = S(158.0);
    for (const [c, r, s] of [[0, 1, sBun], [3, 0, sRiddle], [1, 1, sFish], [3, 1, sKite], [1, 0, sDough]]) { stall(c, r, s, 2.5, { occluder: true }); blockStall(s, 2.0); }
    this.cell('market_stalls', 2, 1, sHulu.x, sHulu.z, 2.2, { occluder: true, block: 0.5 });
    this.auntie = this.actor('vendors', sFish.x + 1.95, sFish.z - 0.1, 2.2, 6, { block: 0.35, occluder: true });
    this.doughMan = this.actor('vendors', sDough.x + 1.95, sDough.z - 0.1, 2.2, 2, { block: 0.35, occluder: true });
    this.item({ x: this.sugarMan.x + 0.3, z: this.sugarMan.z + 0.5, promptY: 2.5, label: () => this.leftOf('sugar') ? '转个糖画' : '再看师傅画一个', left: () => this.leftOf('sugar') > 0, use: (it) => this.craft(it, this.sugarMan, 1, 'sugar', 'sugar_paintings', 'tanghua') });
    this.item({ x: this.cutGran.x + 0.3, z: this.cutGran.z + 0.5, promptY: 2.5, label: () => this.leftOf('cut') ? '求一张剪纸' : '看婆婆剪纸', left: () => this.leftOf('cut') > 0, use: (it) => this.craft(it, this.cutGran, 5, 'cut', 'paper_cuts', 'jianzhi') });
    this.item({ x: this.doughMan.x, z: this.doughMan.z - 0.9, promptY: 2.5, label: () => this.leftOf('dough') ? '捏个面人' : '看爷爷捏面人', left: () => this.leftOf('dough') > 0, use: (it) => this.craft(it, this.doughMan, 3, 'dough', 'dough_figures', 'miansu') });
    this.item({ x: this.auntie.x, z: this.auntie.z - 0.9, promptY: 2.5, label: '买条鱼', use: (it) => this.talk(it, this.auntie, 7, 'auntie', ['yujia']) });
    this.item({ x: sRiddle.x, z: sRiddle.z - 1.3, promptY: 2.2, label: () => (this.state.riddles.size < RIDDLES.length ? `猜灯谜（${this.state.riddles.size}/${RIDDLES.length}）` : '再看看灯谜'), left: () => this.state.riddles.size < RIDDLES.length, use: () => this.riddle() });
    this.inter.sights?.push({ id: 'tanghulu', x: sHulu.x, z: sHulu.z - 1.8, r: 2.2 });
    // 鱼篓木桶放在卖鱼摊左侧
    this.cell('harbor_props', 2, 1, sFish.x - 1.75, sFish.z - 0.1, 0.8, { block: 0.35, occluder: true });
    // —— 渔港：上岸的木渔船、码头边的舢板、系缆桩与海鸥、渔家姑娘
    this.cell('harbor_props', 0, 0, 144.4, -6.9, 1.9, { block: 0.8 });
    this.cell('harbor_props', 1, 0, 146.6, -12.8, 1.8, { y: -0.12, shadow: false });
    this.girl = this.actor('harbor_folk', 147.2, -7.6, 2.3, 2, { block: 0.35 });
    const posts = [[147.5, -16.0], [149.6, -16.1], [150.4, -11.2]];
    for (const [x, z] of posts) this.cell('harbor_props', 1, 1, x, z, 0.9, { y: pier.y - 0.05, block: 0.25, shadowScale: 0.4 });
    for (const [x, z] of posts.slice(0, 2)) {
      const g = this.cell('gulls', 0, 0, x, z + 0.05, 0.75, { y: pier.y + 0.62, shadow: false });
      this.gulls.push({ spr: g, perch: true, t: Math.random() * 4, x, z });
    }
    for (let k = 0; k < 3; k++) {
      const g = this.cell('gulls', 0, 1, 150, -14, 0.9, { shadow: false, edge: false, fog: true });
      this.gulls.push({ spr: g, perch: false, t: k * 2.1, cx: 146 + k * 7, cz: -18 - k * 3, r: 3 + k, h: 4.2 + k * 0.8, w: 0.35 + k * 0.08 });
    }
    // 远海三艘帆船（替换旧的帆影）
    this.cell('sails', 1, 0, 140, -34, 5.2, { y: -0.4, shadow: false, edge: false, popAt: 110 });
    this.cell('sails', 0, 0, 158, -46, 7.2, { y: -0.6, shadow: false, edge: false, popAt: 110 });
    this.cell('sails', 2, 0, 176, -58, 6, { y: -0.6, shadow: false, edge: false, popAt: 110 });
    this.inter.sights?.push({ id: 'fuchuan', x: pier.x, z: pier.z, r: 2.2 });

    // —— 庙会广场：舞狮、鼓手锣手、采青竹竿、看鞭炮的孩子
    this.drummer = this.actor('lion_drummer', fair.x + 2.3, fair.z + 1.5, 2.4, 0, { block: 0.5, fps: 3 });
    this.gongBoy = this.actor('lion_drummer', fair.x + 3.5, fair.z + 1.0, 2.2, 1, { block: 0.35, fps: 3 });
    this.pole = this.cell('harbor_props', 3, 1, fair.x - 2.4, fair.z - 3.2, 3.2, { block: 0.3, shadowScale: 0.3 });
    this.lion = this.actor('lion_dance', fair.x + 2.1, fair.z - 1.0, 2.4, 0, { fps: 3 });
    this.lion.home = { x: this.lion.x, z: this.lion.z };
    this.kids = [[fair.x - 1.2, fair.z + 2.7], [fair.x + 0.6, fair.z + 3.0]].map(([x, z], k) => this.actor('festival_kids', x, z, 1.9, 4, { block: 0.3, flip: k === 1 }));
    this.item({ x: this.drummer.x - 0.5, z: this.drummer.z + 0.7, promptY: 2.5, label: '请狮子采青', use: (it) => this.lionDance(it) });
    this.cell('harbor_props', 1, 2, fair.x + 3.0, fair.z - 2.3, 1.6, { block: 0.25 });
    this.inter.sights?.push({ id: 'miaohui', x: fair.x - 0.2, z: fair.z + 2.6, r: 2.8 });

    // —— 戏台：花旦与花脸，台前可以坐下看戏；台侧有一副空白脸谱可以勾画
    const stageX = 158.2, stageZ = -13.8, stageY = terrainHeight(stageX, stageZ);
    this.stage = this.single('opera_stage', stageX, stageZ, 5.4, { block: 0.9 });
    const floor = stageY + 5.4 * (744 - 604) / 768;
    this.dan = this.actor('opera_dan', stageX - 1.1, stageZ + 0.15, 2.1, 0, { y: floor, shadow: false, fps: 2.2 });
    this.jing = this.actor('opera_jing', stageX + 1.2, stageZ + 0.12, 2.25, 0, { y: floor, shadow: false, fps: 2 });
    this.item({ x: stageX - 0.4, z: -10.6, promptY: 1.6, label: '坐下看戏', use: () => this.watch() });
    this.maskPos = { x: 161.0, z: -10.7 };
    this.post(this.maskPos.x + 0.35, this.maskPos.z - 0.1);
    this.mask = this.cell('opera_masks', 0, 0, this.maskPos.x, this.maskPos.z, 0.75, { y: terrainHeight(this.maskPos.x, this.maskPos.z) + 1.05, shadow: false });
    this.item({ x: this.maskPos.x - 0.3, z: this.maskPos.z + 0.6, promptY: 2.2, label: () => (this.leftOf('mask') ? '勾画脸谱' : '换一副脸谱'), left: () => this.leftOf('mask') > 0, use: () => this.paintMask() });
    this.cell('harbor_props', 0, 2, stageX - 4.0, stageZ + 1.6, 1.4, { block: 0.5 });
    this.cell('harbor_props', 3, 2, stageX, stageZ + 0.25, 1.6, { y: stageY + 4.0, shadow: false });

    // —— 妈祖庙与香炉（香烟袅袅）
    const tz = -12.6;
    this.single('temple_mazu', 164.6, tz, 5.0, { block: 0.9 });
    this.censer = this.single('temple_censer', yard.x, yard.z - 1.1, 1.15, { block: 0.45, castShadow: false, popAt: 150 });
    this.cell('harbor_props', 2, 2, 166.6, tz + 0.25, 0.9, { y: terrainHeight(166.6, tz) + 2.4, shadow: false });
    this.smoke = [0, 1, 2].map((k) => ({ t: k / 3, spr: this.cell('coast_fx', 2, 1, yard.x, yard.z - 1.05, 1.4, { y: terrainHeight(yard.x, yard.z) + 1.0, shadow: false, edge: false }) }));
    this.item({ x: yard.x, z: yard.z - 0.2, promptY: 1.8, label: '上一炷香', use: (it) => this.incense(it) });

    // —— 路边茶寮
    const tea = S(164.4);
    this.single('tea_stall', tea.x, tea.z + 0.6, 3.2, { occluder: true, block: 0.6 });
    this.item({ x: tea.x - 0.4, z: tea.z - 1.0, promptY: 2.0, label: '喝碗粗茶', use: (it) => this.teaBreak(it) });

    // —— 街上跑来跑去的糖葫芦孩子
    const run = this.side(146, 1, -0.9);
    this.huluKid = this.actor('festival_kids', run.x, run.z, 1.9, 1, { fps: 7, pingpong: false, shadowScale: 0.3 });
    this.huluKid.dir = 1;

    // —— 海岸：浪线、沙纹
    this.buildCoast();

    this.restore();
  }

  // 读档时恢复脸谱
  restore() {
    const masks = FAIR_ITEMS.filter((f) => f.set === 'mask' && this.state.fair.has(f.id));
    if (masks.length) { const i = +masks[masks.length - 1].id.slice(4); this.mask.setFrame((i + 1) % 4, Math.floor((i + 1) / 4)); }
  }

  post(x, z) {
    const mat = new THREE.MeshLambertMaterial({ color: 0x6d5038 });
    const y = terrainHeight(x, z);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 1.6, 6), mat);
    m.position.set(x, y + 0.8, z);
    m.castShadow = true;
    this.scene.add(m);
    OBSTACLES.push({ x, z, r: 0.25 });
  }

  buildCoast() {
    // 沿海岸线找水陆交界，摆一排白浪线；沙滩上铺几片退潮沙纹
    for (let x = 136; x <= 170; x += 3.4) {
      let zEdge = null;
      for (let z = -3; z > -24; z -= 0.25) if (waterMask(x, z) > 0.5) { zEdge = z; break; }
      if (zEdge === null) continue;
      if (Math.abs(x - 148.8) < 2 || (x > 153 && x < 168 && zEdge < -9)) continue; // 码头、戏台和庙所在的小岬不铺
      const spr = this.cell('coast_fx', Math.floor(Math.random() * 4), 0, x, zEdge + 0.3, 0.6, { y: -0.08, shadow: false, edge: false });
      this.waves.push({ spr, x, z: zEdge + 0.3, ph: Math.random() * 6 });
    }
    const geo = new THREE.PlaneGeometry(1, 0.5);
    for (const [x, z, c] of [[141.5, -5.0, 0], [152.4, -4.6, 1], [160.4, -6.4, 0], [137.8, -4.6, 1]]) {
      const t = t3('coast_fx').clone();
      t.repeat.set(0.25, 0.5); t.offset.set(c * 0.25, 0);
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: 0.45, depthWrite: false }));
      m.rotation.x = -Math.PI / 2;
      m.scale.set(3.2, 3.2, 1);
      m.position.set(x, terrainHeight(x, z) + 0.03, z);
      m.renderOrder = 1;
      this.scene.add(m);
    }
  }

  // ---------------------------------------------------------------- 交互
  leftOf(set) { return FAIR_ITEMS.filter((f) => f.set === set && !this.state.fair.has(f.id)).length; }

  face(target) { return { x: target.x, z: target.z }; }

  async talk(it, a, row, who, lore) {
    if (it.busy) return;
    it.busy = true;
    this.player.playAction('gesture', { row: 0, face: a, dur: 0.9, hitAt: 0.4 });
    it.n = (it.n ?? -1) + 1;
    await this.ui.say(lines(`${who}.talk`));
    lore.forEach((id, k) => setTimeout(() => this.inter.unlockLore(id, k === 0), 900 + k * 300));
    await this.play(a, row, 1.6, 2);
    it.busy = false;
  }

  // 糖画、面人、剪纸：摊主做一件小玩意送你，收进手账
  async craft(it, a, row, set, sheet, lore) {
    if (it.busy) return;
    it.busy = true;
    await this.ui.say(lines(`${set}.give`));
    const st = this.state;
    this.player.playAction('gesture', { row: 3, face: a, dur: 0.9, hitAt: 0.5 });
    this.audio.chime(0);
    await this.play(a, row, 1.6, 2);
    const all = FAIR_ITEMS.filter((f) => f.set === set);
    const miss = all.filter((f) => !st.fair.has(f.id));
    const pick = (miss.length ? miss : all)[Math.floor(Math.random() * (miss.length || all.length))];
    const i = all.indexOf(pick);
    const [cols] = ATLAS[sheet];
    const P = this.player;
    this.puff(sheet, i % cols, Math.floor(i / cols), P.x + 0.4, P.y + 1.6, P.z + 0.3, { height: 1.0, dur: 2.6, rise: 0.25, opacity: 1 });
    const made = lines(`${set}.${pick.id}`);
    if (made.length) await this.ui.say(made);
    const first = !st.fair.has(pick.id);
    st.fair.add(pick.id);
    this.audio.chime(1);
    this.ui.toast(first ? `收下「${pick.name}」　庙会小玩意 ${st.fair.size} / ${FAIR_ITEMS.length}` : `又得了一件「${pick.name}」，手账里已经有了`);
    this.inter.unlockLore(lore, true);
    this.inter.unlockLore('miaohui');
    this.ui.refreshJournal();
    it.busy = false;
  }

  riddle() {
    const st = this.state;
    const left = RIDDLES.map((r, i) => i).filter((i) => !st.riddles.has(i));
    const i = left.length ? left[0] : Math.floor(Math.random() * RIDDLES.length);
    const R = RIDDLES[i];
    this.ui.mini({
      title: `灯　谜　${left.length ? `${RIDDLES.length - left.length + 1} / ${RIDDLES.length}` : ''}`,
      text: `${R.q}\n（打一物）`,
      choices: R.a.map((a, k) => ({ label: a, img: { s: `${B3}riddle_lanterns.png`, c: 3, r: 1, f: [k, 0] } })),
      onPick: (k) => {
        if (k !== R.ok) { this.audio.page(); return { text: '摊主笑着摇摇头：“再想想？”', ok: false }; }
        const fresh = !st.riddles.has(i);
        st.riddles.add(i);
        this.audio.chime(1);
        if (fresh && st.riddles.size === RIDDLES.length) {
          setTimeout(() => {
            this.inter.unlockLore('dengmi', true);
            if (!st.fair.has('cut6')) { st.fair.add('cut6'); this.ui.toast('五条灯谜全猜中！摊主送你一张「剪纸灯笼」'); }
            this.ui.refreshJournal();
          }, 600);
        } else this.inter.unlockLore('dengmi');
        return { text: `猜中了！谜底是「${R.a[R.ok]}」。${fresh ? '摊主揭下谜条递给你。' : ''}`, ok: true, done: true };
      },
    });
  }

  paintMask() {
    const st = this.state;
    if (!st.pigments.size) { this.ui.toast('一副白生生的脸谱，还没上色。先去路上采一点颜色吧。'); return; }
    this.ui.mini({
      title: '勾　脸　谱',
      text: '戏台边的空白脸谱。颜色就是性格——你想给它画哪一种？',
      cols: 4,
      choices: MASKS.map(([c, m], i) => ({ label: `${c}脸`, sub: `${m} · ${MASK_WHO[i]}`, img: { s: `${B3}opera_masks.png`, c: 4, r: 2, f: [(i + 1) % 4, Math.floor((i + 1) / 4)] } })),
      onPick: (i) => {
        this.mask.setFrame((i + 1) % 4, Math.floor((i + 1) / 4));
        const id = `mask${i}`, fresh = !st.fair.has(id);
        st.fair.add(id);
        this.audio.chime(1);
        this.inter.spawnFx('fx/paint_bloom.png', { x: this.maskPos.x, y: terrainHeight(this.maskPos.x, this.maskPos.z) + 1.0, z: this.maskPos.z + 0.2, row: [4, 5, 1, 3, 0, 0, 2][i] ?? 0, rows: 6, height: 1.3 });
        setTimeout(() => { this.inter.unlockLore('lianpu', true); this.ui.refreshJournal(); }, 400);
        return { text: `${MASK_TALE[i]}${fresh ? `（脸谱 ${FAIR_ITEMS.filter((f) => f.set === 'mask' && st.fair.has(f.id)).length} / 7）` : ''}`, ok: true, done: true, wait: 4200 };
      },
    });
  }

  watch() {
    // 坐下就开锣，唱一段
    this.inter.gesture(4);
    this.ui.toast('锣鼓一响，花旦甩着水袖出场了。');
  }

  async lionDance(it) {
    if (it.busy || this.lionBusy) return;
    it.busy = true; this.lionBusy = true;
    await this.ui.say(lines('drummer.lion'));
    const L = this.lion;
    this.player.playAction('gesture', { row: 2, face: this.drummer, dur: 0.9, hitAt: 0.4, onHit: () => this.audio.clap() });
    this.audio.drum(16);
    this.drummer.fps = this.gongBoy.fps = 7;
    this.kids.forEach((k) => { k.row = 5; });
    // 小步走到竹竿下
    L.walk = { from: { ...L.home }, to: { x: this.pole.group.position.x + 0.9, z: this.pole.group.position.z + 0.6 }, t: 0, dur: 2.4 };
    await this.play(L, 1, 2.4, 3);
    L.walk = null;
    await this.play(L, 0, 1.0, 1); // 试探
    // 起身腾跃，叼下青
    const leap = this.play(L, 2, 1.6, 1);
    setTimeout(() => {
      this.audio.firecracker(18);
      const p = this.pole.group.position;
      for (let k = 0; k < 7; k++) this.puff('coast_fx', 3, 1, p.x - 0.8 + Math.random() * 1.6, p.y + 2.6, p.z + 0.4, { height: 0.8, dur: 2.2, rise: -0.6, vx: (Math.random() - 0.5) * 1.2, spin: (Math.random() - 0.5) * 3 });
    }, 900);
    await leap;
    L.flip = this.player.x < L.spr.group.position.x;
    await this.play(L, 3, 1.6, 2); // 叩首行礼
    L.walk = { from: { x: L.spr.group.position.x, z: L.spr.group.position.z }, to: { ...L.home }, t: 0, dur: 2.0 };
    await this.play(L, 1, 2.0, 3);
    L.walk = null;
    this.drummer.fps = this.gongBoy.fps = 3;
    this.kids.forEach((k) => { k.row = 4; });
    ['wushi', 'caiqing', 'luogu'].forEach((id, k) => setTimeout(() => this.inter.unlockLore(id, k === 0), k * 400));
    this.ui.toast('狮子采了青，朝你点点头。“青”谐音“财”，好彩头！');
    this.ui.refreshJournal();
    it.busy = false; this.lionBusy = false;
  }

  incense(it) {
    if (it.busy) return;
    it.busy = true;
    const c = this.censer.group.position;
    this.player.playAction('gesture', {
      row: 3, face: { x: c.x, z: c.z }, dur: 1.4, hitAt: 0.6, onHit: () => {
        for (let k = 0; k < 4; k++) setTimeout(() => this.puff('coast_fx', 2, 1, c.x + (Math.random() - 0.5) * 0.3, c.y + 1.0, c.z + 0.1, { height: 1.6, dur: 3.2, rise: 0.5, opacity: 0.7 }), k * 450);
        this.audio.chime(1);
        this.audio.gong(undefined, 0.5);
        this.ui.toast('三炷清香插进铜鼎。愿出海的人，都平平安安地回来。');
        this.inter.unlockLore('mazu', true);
        setTimeout(() => this.inter.unlockLore('xianglu'), 700);
        it.busy = false;
      },
    });
  }

  teaBreak(it) {
    this.inter.gesture(4);
    this.ui.toast('茶寮的老伯给你倒了一碗粗茶。坐一会儿，听听海。');
    this.inter.unlockLore('chaliao', true);
  }

  // 结局之后再来庙会：鞭炮齐鸣，狮子来拜
  finale() {
    if (this.finaleT && this.t - this.finaleT < 40) return;
    this.finaleT = this.t;
    this.audio.firecracker(40);
    this.audio.drum(16);
    const f = PLAZAS.find((p) => p.name === 'fair');
    for (let k = 0; k < 16; k++) setTimeout(() => this.puff('coast_fx', 3, 1, f.x - 3 + Math.random() * 6, f.y + 3.2 + Math.random(), f.z - 1 + Math.random() * 2, { height: 0.8, dur: 2.6, rise: -0.7, vx: (Math.random() - 0.5), spin: (Math.random() - 0.5) * 3 }), k * 120);
    this.kids.forEach((k) => { k.row = 5; });
    setTimeout(() => this.kids.forEach((k) => { k.row = 4; }), 4000);
    this.ui.toast('鞭炮噼啪响起——海边的庙会，为你开锣了。');
    this.inter.unlockLore('baozhu', true);
  }

  // ---------------------------------------------------------------- 每帧
  update(dt) {
    this.t += dt;
    const P = this.player;
    // 人物循环动画
    for (const a of this.anims) {
      if (a.play) {
        const p = a.play;
        p.t += dt;
        const k = (p.t / p.dur) * p.loops;
        a.spr.setFrame(Math.min(3, Math.floor((k % 1) * 4)), p.row);
        if (p.t >= p.dur) { a.play = null; p.done?.(); }
      } else {
        a.t += dt * a.fps;
        const seq = a.pingpong ? [0, 1, 2, 3, 2, 1] : [0, 1, 2, 3];
        a.spr.setFrame(seq[Math.floor(a.t) % seq.length], a.row);
      }
      if (a.walk) {
        const w = a.walk;
        w.t = Math.min(w.dur, w.t + dt);
        const k = w.t / w.dur;
        a.spr.group.position.x = w.from.x + (w.to.x - w.from.x) * k;
        a.spr.group.position.z = w.from.z + (w.to.z - w.from.z) * k;
        setFlip(a.spr.card, w.to.x < w.from.x);
      } else if (a.flip !== undefined) setFlip(a.spr.card, a.flip);
    }
    // 糖葫芦孩子沿街来回跑
    const K = this.huluKid;
    if (K) {
      const g = K.spr.group.position;
      g.x += K.dir * dt * 1.6;
      if (g.x > 156) K.dir = -1; else if (g.x < 139.5) K.dir = 1;
      const s = this.side(g.x, 1, -0.9);
      g.z = s.z; g.y = s.y - GROUND * 1.9;
      setFlip(K.spr.card, K.dir < 0);
      if (Math.hypot(g.x - P.x, g.z - P.z) < 1.2) g.z += 1.0; // 绕开你
    }
    // 戏：有人坐在台前就唱
    const sitting = P.sitting && Math.hypot(P.x - 157.8, P.z + 10.6) < 3.5;
    if (sitting) {
      this.dan.row = 1; this.jing.row = Math.floor(this.t / 4) % 2;
      this.operaT = (this.operaT ?? 0) - dt;
      if (this.operaT <= 0) {
        this.operaT = 5.5;
        this.audio.opera();
        this.audio.gong(undefined, 0.4);
      }
      this.sitStage = (this.sitStage ?? 0) + dt;
      if (this.sitStage > 3 && !this.state.lore.has('jingju')) {
        ['jingju', 'dan', 'jing', 'xitai'].forEach((id, k) => setTimeout(() => this.inter.unlockLore(id, k === 0), k * 500));
      }
    } else { this.dan.row = 0; this.jing.row = 0; this.sitStage = 0; this.operaT = 0; }
    // 香烟：一缕一缕往上飘
    for (const s of this.smoke) {
      s.t = (s.t + dt * 0.22) % 1;
      const g = s.spr.group.position;
      g.y = this.censer.group.position.y + 0.9 + s.t * 1.6;
      g.x = this.censer.group.position.x + Math.sin(this.t * 0.7 + s.t * 5) * 0.15;
      s.spr.card.setOpacity(Math.sin(s.t * Math.PI) * 0.55);
    }
    // 海鸥
    for (const gl of this.gulls) {
      gl.t += dt;
      if (gl.perch) {
        gl.spr.setFrame(Math.floor(gl.t * 1.2) % 4, 0);
        continue;
      }
      const a = gl.t * gl.w;
      const g = gl.spr.group.position;
      g.x = gl.cx + Math.cos(a) * gl.r * 1.6;
      g.z = gl.cz + Math.sin(a) * gl.r * 0.5;
      g.y = gl.h + Math.sin(gl.t * 0.8) * 0.4;
      const flap = Math.floor(gl.t / 2.5) % 2 === 0;
      gl.spr.setFrame(Math.floor(gl.t * (flap ? 7 : 3)) % 4, flap ? 1 : 2);
      setFlip(gl.spr.card, -Math.sin(a) < 0);
    }
    // 浪线：一推一退
    for (const w of this.waves) {
      const k = Math.sin(this.t * 0.9 + w.ph);
      w.spr.group.position.z = w.z + k * 0.25;
      w.spr.card.setOpacity(0.55 + 0.35 * k);
    }
    // 特效
    for (let i = this.fx.length - 1; i >= 0; i--) {
      const f = this.fx[i];
      f.t += dt;
      const k = f.t / f.dur;
      if (k >= 1) { f.spr.dispose(this.scene); this.fx.splice(i, 1); continue; }
      const g = f.spr.group;
      g.position.y += f.vy * dt;
      if (f.rise < 0) f.vy = Math.max(-1.2, f.vy - dt * 0.6);
      g.position.x += f.vx * dt;
      if (f.spin) g.rotation.z += f.spin * dt;
      const fade = (k > 0.7 ? 1 - (k - 0.7) / 0.3 : 1) * Math.min(1, k / f.fadeIn);
      f.spr.card.setOpacity(fade * f.opacity);
    }
    // 结局之后走进庙会广场：开锣
    if (this.state.memories.has(6)) {
      const f = PLAZAS.find((p) => p.name === 'fair');
      const d = Math.hypot(P.x - f.x, P.z - f.z);
      if (d < 4 && !this.inFair) { this.inFair = true; this.finale(); }
      if (d > 9) this.inFair = false;
    }
  }
}
