// 布景摆放：按区段放置纸片树木、岩石、芦苇、建筑和前景虚化枝叶。
import * as THREE from 'three';
import { Card } from './cards.js';
import { nearestPath, nearestMain, terrainHeight, waterMask, PLAZAS, OBSTACLES, BUILDINGS, PADS, poolLevel, FALLS_POOL, MAIN, BRANCH_SEGS, WATER_Y } from './route.js';

// Codex 补充素材的默认高度（米）与摆动
const CX = {
  red_lantern: [0.8, 0.02], palace_lantern: [0.95, 0.02], wind_chime: [1.0, 0.03], laundry_rack: [2.0, 0.015], firewood: [1.0], water_jar: [1.0],
  basket: [0.6], millstone: [1.2], bench: [0.7], stone_lion: [1.4], chimney: [3.4],
  stone_rail: [1.0], stone_post: [1.2], white_wall: [2.1], wall_post: [2.5], rubble_wall: [1.0], corridor_rail: [0.9],
  boat: [1.2], net: [1.3], mooring_posts: [1.3], stone_table: [1.0], stele: [1.6], stone_lantern: [1.7],
  tidepool_a: [1.0], tidepool_b: [1.0], scallop: [0.35], snail_shell: [0.35], clam: [0.35], conch: [0.4], starfish: [0.35], driftwood: [0.7], anchor: [1.1], sail_a: [3.2], sail_b: [3.2],
  willow_a: [6.0, 0.022], willow_b: [5.4, 0.022], maple_red: [4.6, 0.012], maple_orange: [4.4, 0.012], ginkgo: [5.0, 0.012], plum: [3.6, 0.012],
  grass_a: [0.7, 0.05], grass_b: [0.7, 0.05], grass_c: [0.7, 0.05], grass_d: [0.7, 0.05], violet: [0.5, 0.04], flower_white: [0.55, 0.04], flower_yellow: [0.55, 0.04], flower_lilac: [0.6, 0.04],
  mushroom_a: [0.5], mushroom_b: [0.5], mossstone_a: [0.9], mossstone_b: [1.1], reeds_a: [1.4, 0.07], reeds_b: [1.4, 0.07], lilypads: [0.5], lotus_pink: [0.95, 0.02], lotus_white: [0.95, 0.02],
  pebbles_a: [0.5], pebbles_b: [0.5], pebbles_c: [0.5], pebbles_d: [0.5], boulder_a: [1.4], boulder_b: [1.5], boulder_c: [1.5], boulder_d: [1.4], poolrock: [1.0], taihu: [2.2], reef: [1.3], seat_stone: [0.8],
  stream: [3.2], waterfall: [5.2], trunk_a: [4.4, 0.006], trunk_b: [4.6, 0.006], trunk_c: [4.2, 0.006],
  fg_willow: [3.6, 0.03], fg_bamboo: [3.4, 0.03], fg_maple: [3.0, 0.03], fg_grass: [2.0, 0.05],
};
const CX_OCCLUDE = new Set(['willow_a', 'willow_b', 'maple_red', 'maple_orange', 'ginkgo', 'plum', 'trunk_a', 'trunk_b', 'trunk_c', 'white_wall', 'wall_post', 'chimney']);
import { tex } from './world.js';
import { WINTER } from './vol.js';

// 卷四：卷一的布景换成雪后的版本；花草荷叶在冬天不出现
const WINTER_MAP = {
  pine: 'pine_winter', rock: 'rock_winter', house: 'house_winter', tower: 'tower_winter', hex_pavilion: 'hex_pavilion_winter',
  water_pavilion: 'water_pavilion_winter', maple_red: 'maple_winter', maple_orange: 'maple_winter', willow_a: 'willow_winter',
  willow_b: 'willow_winter', ginkgo: 'ginkgo_winter', plum: 'plum_winter', mossstone_a: 'mossstone_winter', mossstone_b: 'mossstone_winter',
  taihu: 'taihu_winter', white_wall: 'white_wall_winter', boulder_c: 'rock_winter',
};
const WINTER_HIDE = /^(lotus_|lilypads|flower_|violet|mushroom_|fern|grass_|butterfly)/;

let _bsm = null;
function buildingShadowMat(map) {
  return (_bsm ||= new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, opacity: 0.42, color: 0x6e5a66 }));
}

function rng(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const PROP = {
  pine: { h: [4.0, 6.0], sway: 0.014, freq: 0.9, occluder: true },
  reeds: { h: [1.3, 1.9], sway: 0.07, freq: 2.4 },
  fern: { h: [0.8, 1.2], sway: 0.035, freq: 1.7 },
  rock: { h: [1.2, 2.4] },
  scholar_rock: { h: [1.2, 1.6] },
  // 建筑本身画有屋檐阴影与台基：不再投下整张卡片的影子，只在台基下垫一片柔和的地影
  hex_pavilion: { h: [5.4, 5.4], occluder: true, building: true },
  water_pavilion: { h: [4.6, 4.6], occluder: true, building: true },
  house: { h: [4.6, 4.6], occluder: true, building: true },
  corridor: { h: [4.0, 4.0], occluder: true, building: true },
  tower: { h: [8.6, 8.6], occluder: true, building: true },
  // 前景枝叶：清晰的原画，靠景深虚化；只露出画面底边
  fg_pine: { h: [3.4, 4.4], sway: 0.03, freq: 1.1, fg: true, src: 'assets/build/ap/sprites/nature/foreground_pine_branch.png', aspect: 487 / 342 },
  fg_reeds: { h: [2.6, 3.2], sway: 0.06, freq: 2.2, fg: true, src: 'assets/build/props/reeds.png', metaName: 'reeds' },
  fg_fern: { h: [1.8, 2.4], sway: 0.04, freq: 1.6, fg: true, src: 'assets/build/props/fern.png', metaName: 'fern' },
};

export class Scenery {
  constructor(scene, meta, shadowTex) {
    this.scene = scene;
    this.meta = meta;
    this.shadowTex = shadowTex;
    this.cards = [];
    this.textures = {};
    this.gates = []; // { px, delay, cards, fired, t }
    this.r = rng(20261125);
  }

  texFor(name) {
    if (WINTER && WINTER_MAP[name]) {
      const key = 'w:' + name;
      if (!this.textures[key]) {
        const t = tex(`assets/build/b4/ch4/${WINTER_MAP[name]}.png`, false);
        t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
        this.textures[key] = t;
      }
      return this.textures[key];
    }
    if (!this.textures[name]) {
      const t = tex(PROP[name]?.src ?? `assets/build/props/${name}.png`, false);
      t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
      this.textures[name] = t;
    }
    return this.textures[name];
  }

  add(name, x, z, o = {}) {
    const p = PROP[name] || {};
    const m = (WINTER && WINTER_MAP[name] && this.meta.b4?.[`ch4/${WINTER_MAP[name]}`]) || this.meta.props[p.metaName ?? name] || { w: 1, h: 1 };
    const r = this.r;
    const height = o.height ?? p.h[0] + (p.h[1] - p.h[0]) * r();
    const y = o.y ?? terrainHeight(x, z) - 0.05;
    const card = new Card({
      map: this.texFor(name),
      aspect: p.aspect ?? m.w / m.h,
      height, x, y, z,
      sway: p.sway ?? 0,
      freq: (p.freq ?? 1) * (0.85 + r() * 0.3),
      popAt: o.popAt ?? x - 2,
      shadowTex: this.shadowTex,
      edge: !p.fg,
      shadow: !p.fg && o.shadow !== false,
      castShadow: !p.fg && !p.building && o.castShadow !== false,
      flip: o.flip ?? r() < 0.5,
      tint: o.tint,
      shadowScale: o.shadowScale ?? (p.building ? 0.95 : undefined),
      shadowDepth: p.building ? height * 0.62 : undefined,
      shadowZ: p.building ? -height * 0.22 : undefined,
    });
    if (p.building && card.shadowMesh) card.shadowMesh.material = buildingShadowMat(this.shadowTex);
    if (WINTER && WINTER_HIDE.test(name)) card.group.visible = false;
    card.occluder = o.occluder ?? !!p.occluder;
    card.fg = !!p.fg;
    if (p.fg) card.group.renderOrder = 5;
    this.scene.add(card.group);
    this.cards.push(card);
    return card;
  }

  // Codex 补充素材（assets/build/cx）
  addCx(name, x, z, o = {}) {
    const [h0, sway = 0] = CX[name] ?? [1];
    const wn = WINTER && WINTER_MAP[name];
    const m = (wn && this.meta.b4?.[`ch4/${wn}`]) || this.meta.cx[name];
    const key = 'cx:' + name;
    if (!this.textures[key]) {
      const t = tex(wn ? `assets/build/b4/ch4/${wn}.png` : `assets/build/cx/${name}.png`, false);
      t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
      this.textures[key] = t;
    }
    const r = this.r;
    const height = (o.height ?? h0) * (o.jitter === false ? 1 : 0.9 + r() * 0.2);
    const y = o.y ?? terrainHeight(x, z) - 0.04;
    const card = new Card({
      map: this.textures[key], aspect: m.w / m.h, height, x, y, z,
      sway, freq: 0.9 + r() * 0.8, popAt: o.popAt ?? x - 3, shadowTex: this.shadowTex,
      edge: o.edge ?? true, shadow: o.shadow ?? height > 0.45, castShadow: o.castShadow ?? (height > 1.2 && !o.y),
      flip: o.flip ?? r() < 0.5, shadowScale: o.shadowScale, emissive: o.emissive, fog: o.fog,
    });
    card.occluder = o.occluder ?? CX_OCCLUDE.has(name);
    card.fg = !!o.fg;
    if (o.fg) card.group.renderOrder = 5;
    if (WINTER && WINTER_HIDE.test(name)) card.group.visible = false;
    this.scene.add(card.group);
    this.cards.push(card);
    if (o.block) OBSTACLES.push({ x, z: z - 0.2, r: o.block });
    return card;
  }

  // 沿主路两侧随机散布，避开路面与水面
  scatter(name, x0, x1, count, side, dmin, dmax, opts = {}) {
    const r = this.r;
    const out = [];
    let tries = 0;
    while (out.length < count && tries++ < count * 30) {
      const x = x0 + (x1 - x0) * r();
      const n = nearestMain(x, 0);
      if (!n) continue;
      const pz = n.pz;
      const off = dmin + (dmax - dmin) * r();
      const z = side < 0 ? pz - n.seg.w - off : pz + n.seg.w + off;
      const nn = nearestPath(x, z);
      if (nn.d < nn.seg.w + 0.5) continue;
      // 大树离岔路远一些，不挡住走在岔路上的人
      if (name === 'pine' && nn.seg.branch && nn.d < nn.seg.w + 3.2) continue;
      if (name === 'pine' && PLAZAS.some((p) => p.branch && Math.hypot(x - p.x, z - p.z) < p.r + 3.5)) continue;
      if (PLAZAS.some((p) => Math.hypot(x - p.x, z - p.z) < p.r + 1)) continue;
      if (PADS.some((p) => !p.soft && Math.hypot((x - p.x) / (p.rx + 1), (z - p.z) / (p.rz + 1.5)) < 1)) continue;
      if (terrainHeight(x, z) < WATER_Y + 0.3) continue; // 不种在溪沟、谷底的水里
      const wm = waterMask(x, z);
      if (opts.water === 'edge') { if (wm < 0.05 || wm > 0.6) continue; }
      else if (wm > 0.05) continue;
      out.push(opts.cx ? this.addCx(name, x, z, opts) : this.add(name, x, z, opts));
    }
    return out;
  }

  // 在一个圆形区域里散布（岔路、平台周围）
  ring(name, cx, cz, r0, r1, count, opts = {}) {
    const r = this.r;
    const out = [];
    let tries = 0;
    while (out.length < count && tries++ < count * 40) {
      const a = r() * Math.PI * 2, d = r0 + (r1 - r0) * r();
      const x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d * (opts.flat ?? 1);
      if (opts.north && z > cz + 0.5) continue; // 只种在背后（北侧），不挡住镜头
      const nn = nearestPath(x, z);
      if (nn && nn.d < nn.seg.w + (name === 'pine' ? 3.2 : 0.4)) continue;
      if (PLAZAS.some((p) => Math.hypot(x - p.x, z - p.z) < p.r + 0.3)) continue;
      if (terrainHeight(x, z) < WATER_Y + 0.3 && opts.water !== 'any') continue;
      const wm = waterMask(x, z);
      if (opts.water === 'edge') { if (wm < 0.05 || wm > 0.7) continue; } else if (opts.water !== 'any' && wm > 0.05) continue;
      out.push(opts.cx === false ? this.add(name, x, z, opts) : this.addCx(name, x, z, opts));
    }
    return out;
  }

  gate(px, delay, cards) {
    cards.forEach((c) => { c.popAt = Infinity; });
    this.gates.push({ px, delay, cards, fired: false, t: 0 });
  }

  build() {
    const r = this.r;
    // ---- 松林山径
    this.scatter('pine', -16, 30, 30, -1, 1.2, 6);
    this.scatter('pine', -16, 30, 22, -1, 6, 14);
    this.scatter('pine', -16, 24, 7, +1, 3.0, 6);
    this.scatter('fern', -14, 30, 34, -1, 0.1, 2.2);
    this.scatter('fern', -14, 30, 16, +1, 0.1, 1.6);
    this.scatter('rock', -12, 32, 6, -1, 0.4, 5);
    // 路的起点：松树与岩石把路口收住
    this.add('pine', -14.5, -1.2, { height: 5.6 });
    this.add('rock', -13.2, 1.6, { height: 1.8 });
    // 林间望桥的取景框：路口两棵大松
    this.add('pine', 23.6, -6.4, { height: 6.4 }); // 原先挡在溪口岔路正中，挪到路旁
    this.add('pine', 30, 6.2, { height: 6.2 });

    // ---- 河谷
    this.scatter('rock', 30, 52, 8, -1, 0.3, 6);
    this.scatter('rock', 30, 52, 4, +1, 0.3, 3);
    this.scatter('reeds', 36, 52, 18, -1, 0.2, 9, { water: 'edge' });
    this.scatter('reeds', 36, 52, 10, +1, 0.2, 5, { water: 'edge' });
    this.scatter('pine', 30, 40, 5, -1, 3, 12);
    this.add('scholar_rock', 35, -3.4);

    // ---- 湖岸·木亭（过桥后依次显露）
    const lakeReeds = [
      ...this.scatter('reeds', 52, 90, 26, -1, 0.0, 6, { water: 'edge' }),
      ...this.scatter('reeds', 52, 90, 10, +1, 0.2, 2.5),
    ];
    const lakeTrees = this.scatter('pine', 52, 90, 3, +1, 3.2, 6);
    // 亭与水榭立在平台后半部，背后加障碍，玩家只能在亭前驻足
    const pav = PLAZAS.find((p) => p.name === 'pavilion');
    const pavilion = this.add('hex_pavilion', pav.x, pav.z - pav.r * 0.55, { y: pav.y - 0.02, flip: false, popAt: 0, height: 5.0 });
    OBSTACLES.push({ x: pav.x, z: pav.z - pav.r * 0.9, r: 2.4 });
    const wp = PLAZAS.find((p) => p.name === 'waterPavilion');
    const waterPav = this.add('water_pavilion', wp.x, wp.z - wp.r * 0.5, { y: wp.y - 0.45, flip: false, popAt: 0, height: 4.6, shadowScale: 0.6 });
    OBSTACLES.push({ x: wp.x, z: wp.z - wp.r * 0.95, r: 2.3 });
    const farPines = this.scatter('pine', 56, 92, 10, -1, 9, 20);
    this.gate(47.5, 0.2, lakeReeds);
    this.gate(47.5, 1.2, [pavilion, ...lakeTrees]);
    this.gate(47.5, 2.4, [waterPav]);
    this.gate(47.5, 3.4, farPines);

    // ---- 村落回廊：房屋沿街北侧坐在平整的地基上，南侧只放矮篱、晾衣与孩子，不挡街道
    for (const b of BUILDINGS) {
      this.add(b.name, b.x, b.z, { y: b.y - 0.02, flip: !!b.flip, height: b.h, popAt: b.x - 4 });
    }
    this.buildVillageWalls();
    this.buildFences();
    this.scatter('pine', 84, 116, 7, -1, 9, 16);
    this.scatter('fern', 88, 116, 10, +1, 0.1, 1.2);
    this.scatter('rock', 88, 116, 3, +1, 1.5, 3);

    // ---- 临海楼阁
    const tr = PLAZAS.find((p) => p.name === 'terrace');
    this.add('tower', tr.x - 2.0, tr.z - 1.4, { y: tr.y - 0.02, flip: false, height: 7.6 });
    OBSTACLES.push({ x: tr.x - 2.0, z: tr.z - 2.4, r: 1.6 });
    this.scatter('pine', 110, 122, 3, +1, 1.5, 4);
    this.scatter('fern', 110, 130, 8, +1, 0.1, 1.5);

    // ---- 潮汐海岸
    // 海岸成了庙会街市，礁石只留在街尾
    this.scatter('rock', 166, 174, 3, -1, 1.5, 5);
    this.scatter('rock', 165, 174, 3, +1, 1.5, 4);

    // 前景枝叶已去掉：坐下远眺时会挡在人物前面
    this.garden();
    // 两座手绘石拱桥：主路石桥、湖心长桥（后者要先折页才立起）
    this.drawnBridge(MAIN.find((s) => s.t === 'bridge'), { pitchDeg: 28, camDist: 20.6 });
    this.bridges = { 'fold:4': this.drawnBridge(BRANCH_SEGS.find((s) => s.gate === 'fold:4'), { gated: true, pitchDeg: 26.5, camDist: 21.4 }) };
  }

  // 两层手绘石拱桥：后层（远侧栏杆、桥面、拱身）在人物身后，前层（近侧栏杆）在人物身前。
  // 画中桥面中线两端距画布底 150px、正中距底 360px（见 assets/batch3/bridge_layout.json）。
  drawnBridge(seg, { gated = false, pitchDeg = 27, camDist = 21 } = {}) {
    if (!this.bridgeTex) {
      const mk = (n) => { const t = tex(WINTER ? `assets/build/b4/ch4/${n}_winter.png` : `assets/build/b3/${n}.png`, false); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t; };
      this.bridgeTex = { back: mk('bridge_back'), front: mk('bridge_front') };
    }
    const pxPerM = 1920 / seg.len;
    const H = 768 / pxPerM;
    const baseY = seg.a.y - 150 / pxPerM;
    const cx = (seg.a.x + seg.b.x) / 2, cz = (seg.a.z + seg.b.z) / 2;
    const k = Math.tan(THREE.MathUtils.degToRad(pitchDeg));
    const d = seg.w + 0.25; // 两层分别退到桥的两侧之外，人物始终夹在中间
    const make = (map, dz) => {
      const f = (camDist - dz) / camDist; // 沿视线前后挪动后，用缩放与高度补偿，让两层在画面上仍然重合
      const card = new Card({
        map, aspect: 2048 / 768, height: H * f, x: cx, y: baseY + dz * k, z: cz + dz,
        edge: false, shadow: false, castShadow: false, popAt: gated ? Infinity : seg.a.x - 6, flip: false,
      });
      this.scene.add(card.group);
      this.cards.push(card);
      return card;
    };
    const back = make(this.bridgeTex.back, -d);
    const front = make(this.bridgeTex.front, d);
    // 桥两端各压一块平石，让桥头与路面自然衔接
    return { back, front };
  }

  // 观海台北沿的石栏：左转角 + 两段直栏 + 右转角，两端望柱收头
  lookoutRails(lo) {
    const mk = (n) => { const t = tex(`assets/build/b3/${n}.png`, false); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t; };
    const H = 1.05; // 栏杆整体高度（米），每 384px 对应 H
    const y = lo.y - (24 / 384) * H; // 底线距画布底 24px
    const z = lo.z - lo.r + 0.35;
    const put = (n, w, x, zz) => {
      const card = new Card({ map: mk(n), aspect: w / 384, height: H, x, y, z: zz, edge: false, shadow: true, shadowTex: this.shadowTex, castShadow: true, popAt: -Infinity, flip: false, shadowScale: 0.9 });
      this.scene.add(card.group);
      this.cards.push(card);
    };
    const seg = (768 / 384) * H; // 一段直栏的宽度
    const corner = (512 / 384) * H;
    put('rail_straight', 768, lo.x - seg / 2, z);
    put('rail_straight', 768, lo.x + seg / 2, z);
    put('rail_corner', 512, lo.x - seg - corner / 2 + 0.05, z + 0.45);
    put('rail_corner_mirror', 512, lo.x + seg + corner / 2 - 0.05, z + 0.45);
    put('rail_post', 192, lo.x - seg - corner + 0.1, z + 0.9);
    put('rail_post', 192, lo.x + seg + corner - 0.1, z + 0.9);
    // 栏杆挡住，人不会走出平台边
    for (let i = -3; i <= 3; i++) OBSTACLES.push({ x: lo.x + i * 0.75, z: z - 0.25, r: 0.4 });
  }

  // 村口：手绘的白墙黛瓦，中间留门洞通往后院，门前一对石狮
  buildVillageWalls() {
    const sq = PLAZAS.find((p) => p.name === 'square');
    const z = sq.z - sq.r - 0.6, y = sq.y;
    const segs = [];
    for (const [x, flip] of [[96.9, false], [103.1, true]]) {
      segs.push(this.addCx('white_wall', x, z, { y: y - 0.05, height: 2.1, jitter: false, flip, popAt: 84, block: 0 }));
      for (const dx of [-1.2, 0, 1.2]) OBSTACLES.push({ x: x + dx, z: z - 0.2, r: 0.6 });
    }
    for (const x of [98.75, 101.25]) {
      this.addCx('wall_post', x, z + 0.05, { y: y - 0.05, height: 2.5, jitter: false, flip: false, popAt: 84 });
      this.addCx('palace_lantern', x, z + 0.25, { y: y + 1.35, height: 0.85, jitter: false, flip: false, popAt: 84, emissive: 0.85, shadow: false });
      OBSTACLES.push({ x, z: z - 0.1, r: 0.3 });
    }
    this.addCx('stone_lion', 98.1, z + 0.75, { y: y - 0.04, height: 1.3, jitter: false, flip: false, popAt: 84, block: 0.4 });
    this.addCx('stone_lion', 101.9, z + 0.75, { y: y - 0.04, height: 1.3, jitter: false, flip: true, popAt: 84, block: 0.4 });
    this.wall = { x0: 95.2, x1: 104.8, z: z + 0.04, y, h: 2.1, shadowXs: [96.0, 97.8, 102.2, 104.0] };
  }

  // 园林布景：把每一处岔路、平台布置成一个小景
  garden() {
    const A = (name, x, z, o = {}) => this.addCx(name, x, z, o);
    const r = this.r;
    // —— 路口以西的林子，把路的起点收进林中
    this.ring('pine', -19, -1, 3, 10, 10, { cx: false });
    this.ring('fern', -17, 0, 1, 6, 8, { cx: false });
    A('trunk_b', -16.5, 3.2);
    // —— 林间曲径 → 观瀑台
    const falls = PLAZAS.find((p) => p.name === 'falls');
    const lvl = poolLevel();
    A('waterfall', FALLS_POOL.x, FALLS_POOL.z - 1.7, { y: lvl - 0.2, height: 5.4, flip: false, jitter: false });
    for (const [x, z] of [[9.6, -23.4], [13.6, -23.2]]) A(r() < 0.5 ? 'mossstone_a' : 'mossstone_b', x, z);
    A('lotus_white', FALLS_POOL.x + 0.8, FALLS_POOL.z + 0.6, { y: lvl - 0.05, height: 0.8, shadow: false });
    A('seat_stone', falls.x - 2.0, falls.z - 1.2);
    A('maple_orange', falls.x + 3.6, falls.z - 2.6);
    A('trunk_a', falls.x - 4.2, falls.z - 3.4);
    this.ring('pine', 9, -12, 4.5, 10, 5, { cx: false });
    this.ring('fern', 9.5, -11, 1.2, 4, 8, { cx: false });
    this.ring('mushroom_a', 9, -12, 1.2, 5, 4);
    this.ring('mushroom_b', 11, -17, 3, 5, 3);
    this.ring('mossstone_a', 8, -9, 1.5, 4, 3);
    this.ring('flower_white', 11, -18, 3, 5, 4);
    // —— 林中路边
    this.scatter('mushroom_a', -8, 24, 6, -1, 0.4, 3, { cx: true });
    this.scatter('flower_lilac', -8, 26, 6, 1, 0.3, 2.2, { cx: true });
    this.scatter('violet', -8, 26, 6, -1, 0.3, 2.5, { cx: true });
    // —— 溪口石滩（水口）
    A('stream', 30.6, -21.8, { y: terrainHeight(30.6, -21.8) - 0.3, height: 3.4, flip: false, jitter: false });
    A('maple_red', 26.2, -8.6);
    A('maple_orange', 35.6, -4.4);
    A('maple_red', 29.4, 5.6);
    this.ring('reeds_a', 32.4, -8.2, 1.2, 3.2, 6, { water: 'edge' });
    const shoal = PLAZAS.find((p) => p.name === 'shoal');
    this.ring('pebbles_a', shoal.x + 1.4, shoal.z, 2.6, 4, 3, { water: 'any' });
    this.ring('pebbles_c', shoal.x, shoal.z, 2.6, 4, 3);
    A('boulder_c', shoal.x - 2.6, shoal.z - 1.8);
    this.ring('reeds_b', 41, -14, 1, 4, 6, { water: 'edge' });
    this.scatter('flower_yellow', 26, 40, 8, 1, 0.3, 2.5, { cx: true });
    // —— 石桥两岸
    this.scatter('pebbles_b', 38, 50, 5, 1, 0.5, 3, { cx: true });
    // —— 湖岸：南岸垂柳，西岸小径通湖心岛
    for (const x of [56.5, 69.5, 84.5]) { const n = nearestMain(x, 0); A(r() < 0.5 ? 'willow_a' : 'willow_b', x, n.pz + n.seg.w + 3.2); }
    A('willow_a', 50.2, -4.4);
    A('willow_b', 50.4, -10.6);
    A('mooring_posts', 54.6, -6.2, { y: -0.2 });
    A('net', 50.4, -7.4);
    A('boat', 55.8, -9.4, { y: -0.18, shadow: false });
    A('boat', 75.6, -3.9, { y: -0.18, shadow: false, flip: true });
    A('mooring_posts', 74.2, -3.4, { y: -0.2 });
    A('stone_lantern', 63.0, -6.0, { block: 0.35 });
    const isle = PLAZAS.find((p) => p.name === 'isle');
    A('stone_table', isle.x + 0.4, isle.z - 1.6, { block: 0.7 });
    A('stone_lantern', isle.x + 2.4, isle.z - 1.8, { block: 0.35 });
    A('plum', isle.x - 2.0, isle.z - 2.4);
    A('taihu', isle.x + 2.6, isle.z + 0.6, { block: 0.6 });
    for (const [x, z, n] of [[60.6, -16.6, 'lotus_pink'], [66.8, -10.8, 'lotus_white'], [67.2, -16.6, 'lotus_pink'], [58.4, -4.6, 'lotus_pink'], [78, -7.4, 'lotus_white'], [70.6, -6.0, 'lotus_pink']]) {
      A(n, x, z, { y: -0.05, shadow: false, castShadow: false });
      A('lilypads', x + 0.9, z + 0.4, { y: -0.08, shadow: false, castShadow: false, height: 0.45 });
    }
    // —— 村落：后院（合院）与街巷
    const yard = PLAZAS.find((p) => p.name === 'yard');
    A('millstone', yard.x - 2.0, yard.z - 1.4, { block: 0.55 });
    A('water_jar', yard.x + 2.1, yard.z - 1.6, { block: 0.45 });
    A('firewood', yard.x + 3.0, yard.z + 0.2, { block: 0.4 });
    A('laundry_rack', yard.x - 2.6, yard.z + 1.6);
    A('basket', yard.x + 1.4, yard.z + 1.8);
    A('ginkgo', yard.x - 4.6, yard.z - 3.8);
    A('plum', yard.x + 4.4, yard.z - 3.6);
    A('taihu', yard.x - 3.2, yard.z - 2.6, { height: 1.8, block: 0.5 });
    A('chimney', 94.0, -13.6, { y: 1.7 });
    A('chimney', 106.2, -14.0, { y: 1.7 });
    A('bench', 103.6, 3.9);
    A('basket', 91.0, 3.6);
    A('red_lantern', 90.6, -0.4, { y: 1.8 + 2.4, shadow: false, emissive: 0.85 });
    A('red_lantern', 108.8, -0.3, { y: 1.8 + 2.4, shadow: false, emissive: 0.85 });
    this.scatter('flower_white', 86, 112, 6, 1, 0.8, 3, { cx: true });
    // —— 观海台
    const lo = PLAZAS.find((p) => p.name === 'lookout');
    // 一棵迎客松立在台西侧的岩顶上，根扎在土里，不悬在海面
    this.add('pine', lo.x - 2.6, lo.z + 1.0, { y: terrainHeight(lo.x - 2.6, lo.z + 1.0) - 0.08, height: 4.2, flip: false })
    // —— 海岸与潮池
    const pools = PLAZAS.find((p) => p.name === 'pools');
    A('tidepool_a', pools.x - 2.0, pools.z - 1.8);
    A('tidepool_b', pools.x + 2.2, pools.z - 1.6);
    A('reef', 146.4, -9.8, { y: -0.3 });
    A('starfish', pools.x + 1.0, pools.z + 1.9);
    A('scallop', 141.6, 2.6); A('conch', 156.4, -1.2); A('clam', 145.4, 2.4); A('snail_shell', 160.4, -2.2);
    A('driftwood', 138.6, -2.2);
    A('anchor', 167.4, -6.2);
    // 一些地上的花与蘑菇，让草地更丰富
    this.scatter('violet', 52, 90, 5, 1, 0.5, 2.5, { cx: true });
  }

  // 街道南侧的竹篱：低矮、断续，不挡视线
  buildFences() {
    const post = new THREE.MeshLambertMaterial({ color: 0xb89c6a });
    const r = this.r;
    const runs = [[88.5, 93.5], [96.5, 99], [103, 108.5]];
    for (const [a, b] of runs) {
      const pts = [];
      for (let x = a; x <= b + 1e-6; x += 0.55) {
        const n = nearestMain(x, 0);
        const z = n.pz + n.seg.w + 0.75;
        const y = terrainHeight(x, z);
        const hgt = 0.75 + r() * 0.15;
        const p = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, hgt, 5), post);
        p.position.set(x, y + hgt / 2, z);
        p.castShadow = true;
        this.scene.add(p);
        pts.push(new THREE.Vector3(x, y, z));
      }
      for (const hy of [0.32, 0.62]) {
        for (let k = 0; k < pts.length - 1; k++) {
          const A = pts[k], B = pts[k + 1];
          const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, A.distanceTo(B) + 0.05, 4), post);
          rail.position.set((A.x + B.x) / 2, (A.y + B.y) / 2 + hy, (A.z + B.z) / 2);
          rail.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize());
          this.scene.add(rail);
        }
      }
    }
  }

  update(dt, player, revealX, camera, size) {
    for (const g of this.gates) {
      if (!g.fired && player.x > g.px) { g.fired = true; g.t = 0; }
      if (g.fired) {
        g.t += dt;
        if (g.t >= g.delay && !g.done) {
          g.done = true;
          g.cards.forEach((c, i) => { c.pendingPop = i * 0.05; });
        }
      }
    }
    for (const c of this.cards) {
      if (c.pendingPop !== undefined) {
        c.pendingPop -= dt;
        if (c.pendingPop <= 0) { c.popAt = -Infinity; c.pendingPop = undefined; }
      }
      c.update(dt, player.x, revealX);
    }
    // 遮挡淡出：挡住旅人的布景淡出；同伴、画中人被挡住时也一样（人物总在最前面）
    const who = [player];
    for (const f of this.followers ?? []) { const p = f(); if (p && Math.abs(p.x - player.x) < 18) who.push(p); }
    const shots = who.map((p) => ({ p, s: cardUniformsPlayer(p, camera, size) }));
    for (const c of this.cards) {
      let want = 0;
      if (c.occluder && c.raised > 0.5) {
        for (const { p, s } of shots) {
          if (c.group.position.z <= p.z + 0.3 || Math.abs(c.group.position.x - p.x) >= c.w) continue;
          const rc = c.screenRect(camera, size);
          if (s.x > rc.x0 - 20 && s.x < rc.x1 + 20 && s.y > rc.y0 - 20 && s.y < rc.y1 + 20) { want = 1; break; }
        }
      }
      c.fade += (want - c.fade) * Math.min(1, dt * 6);
    }
  }
}

const _v = new THREE.Vector3();
export function cardUniformsPlayer(player, camera, size) {
  _v.set(player.x, player.y + 0.7, player.z).project(camera);
  return { x: (_v.x * 0.5 + 0.5) * size.x, y: (_v.y * 0.5 + 0.5) * size.y };
}
