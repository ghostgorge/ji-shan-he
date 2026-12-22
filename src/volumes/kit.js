// 卷二～卷四共用的“布景与交互工具箱”：
// 纸片布景（单图 / 图集）、会动的人物、画中人（褪色 → 复色 → 往事 → 回礼）、采色、拾声、点染、收集物、引路的纸灯、小船。
import * as THREE from 'three';
import { Card } from '../cards.js';
import { Sprite, FRAME_M, GROUND } from '../interact.js';
import { terrainHeight, OBSTACLES, walkInfo, openGate, nearestMain } from '../route.js';
import { readShelf, writeShelf } from '../vol.js';
import { tex } from '../world.js';
import { lines } from '../dialogue.js';

const B4 = 'assets/build/b4/';
export const NPC_H = FRAME_M * 1.6;
const setFlip = (card, on) => { card.mat.uniforms.uFlip.value = on ? 1 : 0; if (card.back) card.back.material.uniforms.uFlip.value = on ? 1 : 0; };

// 常用图集规格：[列, 行, 格宽, 格高, 底边基线（格内，从上往下的像素）]
export const G = {
  npc: [4, 5, 320, 320, 296], npc3: [4, 3, 320, 320, 296], char: [4, 6, 320, 320, 296], reunion: [4, 4, 320, 320, 296],
  interact: [4, 4, 384, 384, 352], props: [4, 4, 512, 512, 480], items8: [4, 2, 512, 512, 480], steps4: [4, 1, 512, 512, 480],
  boats: [4, 2, 768, 512, 480], creatures: [4, 7, 256, 256, 232], letters: [7, 1, 256, 512, 480], lamp: [4, 2, 256, 256, 232],
  bells: [4, 2, 384, 384, 352], geese: [4, 3, 256, 256, 232], horses: [4, 3, 384, 384, 352], teas: [6, 2, 256, 384, 352],
  feathers: [6, 2, 256, 256, 232], fx: [4, 3, 512, 512, 480], snow: [4, 2, 512, 512, 480], sky: [4, 2, 256, 256, 232], plank: [2, 1, 768, 768, 720],
  masks: [4, 2, 384, 384, 352],
};

export class Kit {
  constructor(ctx) {
    Object.assign(this, ctx);
    this.T = {};
    this.anims = [];
    this.fx = [];
    this.npcs = [];
    this.hooks = [];
    this.ink = [];   // 会把颜色还给书页的地方（见 ink.js）
    this.syncs = []; // 读档后重新同步画面（画中人颜色、点染、拾物、通路）
    this.t = 0;
    this.st = ctx.state;
  }

  tex(rel) {
    if (!this.T[rel]) {
      const t = tex(rel.startsWith('assets/') ? rel : rel.startsWith('b5/') ? `assets/build/${rel}.png` : B4 + rel + '.png', false);
      t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
      this.T[rel] = t;
    }
    return this.T[rel];
  }
  size(rel) { return this.meta.b4[rel] ?? { w: 1024, h: 768 }; }

  // 单张图（建筑、大件）：ground 为底边留白占画高的比例
  card(rel, x, z, height, o = {}) {
    const m = this.size(rel);
    const ground = o.ground ?? 0.031;
    const y0 = o.y ?? terrainHeight(x, z);
    const card = new Card({
      map: this.tex(rel), aspect: m.w / m.h, height, x, y: y0 - ground * height, z, edge: o.edge ?? true,
      shadow: o.shadow ?? true, shadowTex: this.shadowTex, castShadow: o.castShadow ?? true, popAt: o.popAt ?? x - 10,
      flip: o.flip ?? false, shadowScale: o.shadowScale ?? 0.9, emissive: o.emissive, tint: o.tint, fog: o.fog, keep: o.keep,
    });
    card.occluder = !!o.occluder;
    this.scene.add(card.group);
    this.scenery.cards.push(card);
    if (o.block) for (let dx = -card.w * 0.4; dx <= card.w * 0.4; dx += 0.8) OBSTACLES.push({ x: x + dx, z: z - 0.2, r: o.block });
    if (o.opacity !== undefined) card.setOpacity(o.opacity);
    return card;
  }

  // 平铺在地面 / 水面上的一格（荷叶、涟漪、晒场上的麦子）
  flat(rel, g, col, row, x, z, size, o = {}) {
    const [cols, rows] = g;
    const t = this.tex(rel).clone();
    t.repeat.set(1 / cols, 1 / rows);
    t.offset.set(col / cols, 1 - (row + 1) / rows);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, alphaTest: 0.05, opacity: o.opacity ?? 1 }));
    m.rotation.set(-Math.PI / 2, 0, o.rot ?? 0);
    m.position.set(x, o.y ?? terrainHeight(x, z) + 0.03, z);
    m.renderOrder = 1;
    this.scene.add(m);
    return m;
  }

  // 图集中的一格
  cell(rel, g, col, row, x, z, height, o = {}) {
    const [cols, rows, cw, ch, base] = g;
    const spr = new Sprite(this.scene, this.tex(rel), {
      cols, rows, aspect: cw / ch, height, x, y: o.y ?? terrainHeight(x, z), z, ground: (ch - base) / ch,
      shadow: o.shadow ?? true, shadowTex: this.shadowTex, edge: o.edge ?? true, shadowScale: o.shadowScale ?? 0.5,
      popAt: o.popAt ?? x - 8, flip: o.flip ?? false, emissive: o.emissive, fog: o.fog, renderOrder: o.renderOrder, keep: o.keep,
    });
    spr.setFrame(col, row);
    spr.card.occluder = !!o.occluder;
    this.scenery.cards.push(spr.card);
    if (o.block) OBSTACLES.push({ x, z: z - 0.2, r: o.block });
    if (o.opacity !== undefined) spr.card.setOpacity(o.opacity);
    return spr;
  }

  // 会循环动作的人物 / 动物
  actor(rel, g, row, x, z, height, o = {}) {
    const spr = this.cell(rel, g, 0, row, x, z, height, { shadowScale: 0.35, ...o, block: undefined });
    const a = { spr, row, t: Math.random() * 3, fps: o.fps ?? 2.6, play: null, pingpong: o.pingpong ?? true, x, z, cols: g[0] };
    // 人物、动物画在最前：脚下的台阶、坡地不再切掉下半身
    const m = spr.card.mat; m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -12;
    this.anims.push(a);
    if (o.block) OBSTACLES.push({ x, z: z - 0.2, r: o.block });
    return a;
  }
  play(a, row, dur, loops = 1) { return new Promise((res) => { a.play = { row, dur, loops, t: 0, done: res }; }); }

  item(o) {
    const it = { kind: 'custom', y: o.y ?? terrainHeight(o.x, o.z), r: 2.6, done: false, ...o };
    this.inter.items.push(it);
    return it;
  }
  sight(id, x, z, r = 2.4) { this.inter.sights.push({ id, x, z, r }); }

  puff(rel, g, col, row, x, y, z, { height = 1, dur = 2, rise = 0.5, vx = 0, spin = 0, opacity = 1, fadeIn = 0.15, emissive } = {}) {
    const [cols, rows, cw, ch] = g;
    const spr = new Sprite(this.scene, this.tex(rel), { cols, rows, aspect: cw / ch, height, x, y, z, renderOrder: 3, emissive, keep: true });
    spr.setFrame(col, row);
    this.fx.push({ spr, t: 0, dur, vy: rise, rise, vx, spin, opacity, fadeIn });
    return spr;
  }

  // 登记一处色源：on() 为真时，颜色从这里漫开。kind：'spot' 一小圈 / 'person' 画中人 / 'whole' 整卷
  colorFrom(kind, x, y, z, on, o = {}) { this.ink.push({ kind, x, y, z, on, ...o }); }

  has(id) { return this.st.items.has(id); }
  give(id, msg) {
    if (this.st.items.has(id)) return false;
    this.st.items.add(id);
    if (msg) this.ui.toast(msg);
    this.ui.refreshJournal();
    return true;
  }

  // ---------------------------------------------------------------- 画中人
  // def: { id, sheet, x, z, y, need: () => bool, after(), memory: [src, caption], gift, lore: [], flip, h }
  npc(def) {
    const y = def.y ?? terrainHeight(def.x, def.z);
    const a = this.actor(def.sheet, G.npc, 0, def.x, def.z, def.h ?? NPC_H, { y, flip: def.flip, fps: 2.4, block: 0.45, popAt: -Infinity });
    const n = { def, a, y, busy: false };
    (this.scenery.followers ??= []).push(() => ({ x: def.x, y, z: def.z })); // 挡住画中人的树也淡出
    a.row = this.st.helped.has(def.id) ? 1 : 0;
    this.npcs.push(n);
    this.colorFrom('person', def.x, y, def.z, () => n.coloring || this.st.helped.has(def.id), { id: def.id });
    this.syncs.push(() => { a.row = this.st.helped.has(def.id) ? 1 : 0; if (this.st.helped.has(def.id)) def.after?.(true); });
    this.item({
      x: def.x, z: def.z + 0.6, y, r: def.r ?? 2.8, promptY: 2.9,
      label: () => (this.st.helped.has(def.id) ? '搭话' : def.need() ? '点染' : '端详'),
      left: () => !this.st.helped.has(def.id),
      use: (it) => this.talkNpc(n, it),
    });
    return n;
  }

  async talkNpc(n, it) {
    if (n.busy) return;
    const { def } = n, st = this.st;
    const P = this.player;
    if (st.helped.has(def.id)) { n.busy = true; await this.ui.say(lines(`${def.id}.after`)); n.busy = false; return; }
    if (!def.need()) { this.audio.page(); await this.ui.say(lines(`${def.id}.ask`)); return; }
    n.busy = true;
    await this.ui.say(lines(`${def.id}.thanks`));
    P.playAction('paint', { face: { x: def.x, z: def.z }, dur: 0.75 });
    await this.restoreNpc(n);
    n.busy = false;
  }

  async restoreNpc(n) {
    const { def, a } = n, st = this.st;
    n.coloring = true;
    this.inter.spawnFx('fx/paint_bloom.png', { x: def.x, y: n.y + 0.8, z: def.z + 0.3, row: def.bloom ?? 3, rows: 6, height: 2.6, dur: 1.1 });
    this.audio.restore();
    await this.play(a, 2, 1.6);
    a.row = 1;
    this.inter.spawnFx('fx/memory_glow.png', { x: def.x, y: n.y + 0.2, z: def.z + 0.3, height: 3.2, dur: 1.6 });
    await this.play(a, 3, 1.5);
    st.helped.add(def.id);
    def.after?.();
    (def.lore ?? []).forEach((id, k) => setTimeout(() => this.inter.unlockLore(id, k === 0), 500 + k * 400));
    this.inter.unlockLore('yinzhang');
    const ch = this.ui.chapters().find((c) => c.id === def.id);
    if (ch) setTimeout(() => this.ui.toast(`${ch.n}「${ch.title}」补全了，手账上多了一枚朱印`), 300);
    if (def.gift) setTimeout(() => this.ui.toast(`收下「${def.gift}」`), 2400);
    this.ui.refreshJournal();
    if (def.memory) this.ui.memoryImg(def.memory[0], def.memory[1], def.memory[2] ?? '往事');
  }

  // ---------------------------------------------------------------- 采色 / 拾声 / 拾物
  // def: { id, x, z, y, label, msg, sprite: [rel, g, col, row, h], glow, need, act }
  pickup(def) {
    const y = def.y ?? terrainHeight(def.x, def.z);
    let spr = null;
    if (def.sprite) { const [rel, g, c, r, h] = def.sprite; spr = this.cell(rel, g, c, r, def.x, def.z, h, { y: y + (def.lift ?? 0), shadow: def.shadow ?? true, popAt: -Infinity, keep: !def.sound }); }
    if (!def.sound) this.colorFrom('spot', def.x, y, def.z, () => this.has(def.id));
    const blob = def.blob ? new Sprite(this.scene, this.tex('assets/build/b2/items/pigments.png'), { cols: 4, rows: 3, height: 0.5, x: def.x, y: y + 1.2, z: def.z + 0.05, keep: true }) : null;
    blob?.setFrame(def.blob[0], def.blob[1]);
    const it = this.item({
      x: def.x, z: def.z + (def.dz ?? 0.4), y, r: def.r ?? 2.4, promptY: def.promptY ?? 1.8, label: def.label,
      left: () => !this.has(def.id) && (def.when?.() ?? true),
      use: (it2) => {
        if (this.has(def.id)) { if (def.again) def.again(); return; }
        if (def.when && !def.when()) { if (def.notYet) this.ui.toast(def.notYet); return; }
        this.player.playAction(def.act ?? 'paint', {
          face: { x: def.x, z: def.z }, dur: 0.7, hitAt: 0.5, row: def.act === 'gesture' ? 3 : undefined, onHit: () => {
            this.give(def.id, def.msg);
            if (!def.again) it2.done = true; // 拾过就不再提示
            this.audio.chime(def.sound ? 1 : 0);
            if (blob) { blob.dispose(this.scene); }
            if (def.bloom !== undefined) this.inter.spawnFx('fx/paint_bloom.png', { x: def.x, y: y + 0.6, z: def.z + 0.1, row: def.bloom, rows: 6, height: 1.8 });
            if (def.sound) for (let k = 0; k < 3; k++) setTimeout(() => this.inter.spawnFx('fx/music_notes.png', { x: def.x, y: y + 1, z: def.z + 0.2, height: 0.9, rise: 0.6, dur: 1.4 }), k * 300);
            def.after?.();
            (def.lore ?? []).forEach((id) => this.inter.unlockLore(id, true));
          },
        });
      },
    });
    if (blob) this.hooks.push(() => { if (!this.has(def.id)) blob.group.position.y = y + 1.1 + Math.sin(this.t * 1.6 + def.x) * 0.08; });
    this.syncs.push(() => { if (blob) blob.group.visible = !this.has(def.id); if (this.has(def.id)) { if (!def.again) it.done = true; def.after?.(true); } });
    return { it, spr };
  }

  // 点染：褪色 / 彩色左右并排的物件
  paintable(def) {
    const [rel, g] = def.sheet;
    const y = def.y ?? terrainHeight(def.x, def.z);
    const id = `p:${def.id}`;
    const spr = this.cell(rel, g, def.col, def.row, def.x, def.z, def.h, { y, shadow: def.shadow ?? false, popAt: -Infinity, emissive: def.emissive });
    const done = () => this.st.paintedIds.has(id);
    this.syncs.push(() => { spr.setFrame(def.col + (done() ? 1 : 0), def.row); spr.card.setKeep(done()); });
    this.item({
      x: def.x, z: def.z + (def.dz ?? 0.6), y, r: def.r ?? 2.4, promptY: def.promptY ?? 1.6,
      label: () => (done() ? '端详' : this.anyColor() ? '点染' : '端详'),
      left: () => !done(),
      use: () => {
        if (done()) { if (def.lore) this.inter.unlockLore(def.lore[0], true); return; }
        if (!this.anyColor()) { this.ui.toast(def.hint ?? '它褪了色。先去采一点颜色吧。'); return; }
        this.player.playAction('paint', {
          face: { x: def.x, z: def.z }, dur: 0.75, onHit: () => {
            this.st.paintedIds.add(id);
            this.st.painted += 1;
            spr.setFrame(def.col + 1, def.row);
            spr.card.setKeep();
            this.inter.spawnFx('fx/paint_bloom.png', { x: def.x, y: y + def.h * 0.5, z: def.z + 0.2, row: def.bloom ?? 1, rows: 6, height: 1.6 });
            this.audio.chime(1);
            (def.lore ?? []).forEach((l, k) => setTimeout(() => this.inter.unlockLore(l, k === 0), k * 400));
            def.after?.();
            this.ui.refreshJournal();
          },
        });
      },
    });
    return spr;
  }
  anyColor() { return (this.colors ?? []).some((c) => this.has(c)); }

  // 收集物：拾起后消失（信、格心、雁羽……）
  collect(def) {
    const y = def.y ?? terrainHeight(def.x, def.z);
    const spr = this.cell(def.sheet[0], def.sheet[1], def.col, def.row, def.x, def.z, def.h ?? 0.6, { y: y + (def.lift ?? 0.25), shadow: false, popAt: -Infinity });
    const it = this.item({
      x: def.x, z: def.z + 0.3, y, r: 2.0, promptY: 1.3, label: def.label,
      left: () => !this.st[def.set].has(def.key),
      use: () => {
        this.player.playAction('gesture', {
          row: 3, face: { x: def.x, z: def.z }, dur: 0.8, hitAt: 0.5, onHit: () => {
            const set = this.st[def.set];
            set.add(def.key);
            if (!def.keep) spr.group.visible = false;
            else this.inter.spawnFx('fx/paint_bloom.png', { x: def.x, y: y + 0.6, z: def.z + 0.2, row: 2, rows: 6, height: 1.4 });
            it.done = true;
            this.audio.page();
            def.msg?.(set.size);
            if (def.lore) this.inter.unlockLore(def.lore, set.size === 1);
            this.ui.refreshJournal();
          },
        });
      },
    });
    if (!def.keep && !def.still) this.hooks.push(() => { if (spr.group.visible) { spr.group.position.y = y + (def.lift ?? 0.25) + Math.sin(this.t * 1.8 + def.x) * 0.08; } });
    this.syncs.push(() => { const got = this.st[def.set].has(def.key); it.done = got; if (!def.keep) spr.group.visible = !got; });
  }

  restore() { for (const f of this.syncs) f(); }

  // ---------------------------------------------------------------- 拾遗：生灵观察、草木标本、集齐得染色
  // 路边某处（主路边缘），用来放玩家走得到的交互点
  pathSpot(x, side = -1, off = 0.3) {
    const n = nearestMain(x, 0);
    const z = n.pz + side * (n.seg.w + off);
    return { x, z, y: walkInfo(x, n.pz)?.y ?? terrainHeight(x, z) };
  }

  // def: { key, name, x, z, y, r, follow: () => ({x, z}), actor: [rel, g, row, h, o] }
  observe(def) {
    let a = null;
    if (def.actor) { const [rel, g, row, h, o = {}] = def.actor; a = this.actor(rel, g, row, def.ax ?? def.x, def.az ?? def.z, h, { y: def.ay ?? def.y, popAt: -Infinity, ...o }); }
    const it = this.item({
      x: def.x, z: def.z, y: def.y ?? terrainHeight(def.x, def.z), r: def.r ?? 2.6, promptY: def.promptY ?? 1.4, label: `观察${def.name}`,
      use: (it2) => {
        this.player.playAction('gesture', { row: 3, face: { x: it2.x, z: it2.z - 0.5 }, dur: 0.9, hitAt: 0.5, onHit: () => {
          this.st.seen.add(def.key); it2.done = true; this.audio.page();
          this.ui.toast(`观察了「${def.name}」，记进拾遗`);
          this.ui.refreshJournal(); this.checkSets?.();
        } });
      },
    });
    if (def.follow) this.hooks.push(() => { const p = def.follow(); it.x = p.x; it.z = p.z; if (p.y !== undefined) it.y = p.y; });
    this.syncs.push(() => { it.done = this.st.seen.has(def.key); });
    return { it, a };
  }

  // def: { key, name, x, z, y, sprite: [rel, g, col, row, h], label }
  specimen(def) {
    const y = def.y ?? terrainHeight(def.x, def.z);
    const spr = def.sprite ? this.cell(def.sprite[0], def.sprite[1], def.sprite[2], def.sprite[3], def.x, def.z, def.sprite[4], { y: y + (def.lift ?? 0.1), shadow: false, popAt: -Infinity }) : null;
    const it = this.item({
      x: def.x, z: def.z + 0.3, y, r: def.r ?? 2.0, promptY: 1.2, label: def.label ?? `拾一片${def.name}`,
      use: (it2) => {
        this.player.playAction('gesture', { row: 3, face: { x: def.x, z: def.z }, dur: 0.8, hitAt: 0.5, onHit: () => {
          this.st.leaves.add(def.key); it2.done = true; if (spr) spr.group.visible = false;
          this.audio.page(); this.ui.toast(`夹进一张「${def.name}」标本`);
          this.ui.refreshJournal(); this.checkSets?.();
        } });
      },
    });
    if (spr) this.hooks.push(() => { if (spr.group.visible) spr.group.position.y = y + (def.lift ?? 0.1) + Math.sin(this.t * 1.5 + def.x) * 0.04; });
    this.syncs.push(() => { const g = this.st.leaves.has(def.key); it.done = g; if (spr) spr.group.visible = !g; });
    return it;
  }

  // 斗篷染色：得到后四卷共用（存进书架）
  awardDye(id, name) {
    if (this.st.dyes.has(id)) return;
    this.st.dyes.add(id);
    const s = readShelf(); s.dyes = [...new Set([...(s.dyes || []), id])]; writeShelf(s);
    setTimeout(() => this.ui.toast(`集齐了！斗篷可以染成「${name}」了（Esc → 外观）`), 1600);
  }

  // ---------------------------------------------------------------- 引路的纸灯（父亲画的那盏）
  lamp(x, z, target, o = {}) {
    const spr = this.cell('common/paper_lamp', G.lamp, 0, 0, x, z, 0.8, { y: terrainHeight(x, z) + 1.6, shadow: false, edge: false, emissive: 0.9, popAt: -Infinity });
    this.lampObj = { spr, x, z, y: terrainHeight(x, z) + 1.6, target, row: 0, lit: true, home: { x, z, y: o.y }, follow: false };
    return this.lampObj;
  }

  // ---------------------------------------------------------------- 每帧
  update(dt) {
    this.t += dt;
    const P = this.player;
    for (const a of this.anims) {
      if (a.play) {
        const p = a.play;
        p.t += dt;
        const k = (p.t / p.dur) * p.loops;
        a.spr.setFrame(Math.min(a.cols - 1, Math.floor((k % 1) * a.cols)), p.row);
        if (p.t >= p.dur) { a.play = null; p.done?.(); }
      } else if (!a.still) {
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
        if (w.y) a.spr.group.position.y = w.y;
        setFlip(a.spr.card, w.to.x < w.from.x);
        if (w.t >= w.dur) { a.walk = null; w.done?.(); }
      }
    }
    for (const h of this.hooks) h(dt);
    // 纸灯：在前方轻轻飘，指向下一个目标
    const L = this.lampObj;
    if (L) {
      // 纸灯停在自己的位置上轻轻飘（不再一路跟着旅人）；follow 为真时才在前方引路
      let gx = L.home.x, gz = L.home.z;
      if (L.follow) {
        const tgt = L.target?.() ?? { x: P.x + 3, z: P.z - 1 };
        const dir = Math.sign(tgt.x - P.x) || 1;
        const near = Math.hypot(tgt.x - P.x, tgt.z - P.z) < 5;
        gx = near ? tgt.x : P.x + dir * 2.6; gz = near ? tgt.z + 0.6 : P.z - 0.8;
      }
      const gy = (L.home.y ?? (walkInfo(gx, gz)?.y ?? terrainHeight(gx, gz)) + 1.7) + Math.sin(this.t * 1.3) * 0.15;
      if (!L.hold) {
        L.x += (gx - L.x) * Math.min(1, dt * 1.6); L.z += (gz - L.z) * Math.min(1, dt * 1.6); L.y += (gy - L.y) * Math.min(1, dt * 1.6);
      }
      L.spr.group.position.set(L.x, L.y, L.z);
      L.spr.setFrame(Math.floor(this.t * 3) % 4, L.row);
      L.spr.group.rotation.z = Math.sin(this.t * 1.1) * 0.08;
    }
    // 小船：人在水路上时，脚下有一条小划子
    if (this.boatSpr) {
      const on = P.boat;
      this.boatSpr.group.visible = on;
      if (on) {
        this.boatSpr.group.position.set(P.x - P.facing.x * 0.1, -0.08, P.z - 0.08);
        setFlip(this.boatSpr.card, P.facing.x < 0);
        this.boatSpr.group.rotation.z = Math.sin(this.t * 1.7) * 0.02;
      }
    }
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
      f.spr.card.setOpacity((k > 0.7 ? 1 - (k - 0.7) / 0.3 : 1) * Math.min(1, k / f.fadeIn) * f.opacity);
    }
  }

  boat(rel = 'ch2/boats', col = 2) {
    this.boatSpr = this.cell(rel, G.boats, col, 0, 0, 0, 1.55, { y: 0, shadow: false, popAt: -Infinity });
    this.boatSpr.group.visible = false;
    this.boatSpr.card.mesh.renderOrder = 1; // 船在人后面：旅人盘腿坐在船上
  }

  // 节拍小游戏（龙舟鼓等）：beats 个节拍，在圈缩到最小时按 E / 空格
  rhythm({ beats = 8, interval = 0.75, need = 6, title = '跟着鼓点敲' } = {}) {
    return new Promise((resolve) => {
      let el = document.getElementById('rhythm');
      if (!el) {
        el = document.createElement('div');
        el.id = 'rhythm';
        el.innerHTML = '<div class="t"></div><div class="ring"><i></i><b></b></div><div class="n"></div>';
        document.body.appendChild(el);
      }
      el.querySelector('.t').textContent = title;
      el.classList.add('show');
      this.ui.hooks.onPause?.(true, 'modal');
      this.ui.modal = 'rhythm';
      this.ui.prompt(null); // 小游戏时不留"E 擂龙舟鼓"的提示
      const ring = el.querySelector('.ring i'), cnt = el.querySelector('.n');
      const END = 0.62; // 圈收到这个大小时正好压在鼓面边上
      let i = 0, hits = 0, t0 = performance.now(), judged = false;
      const total = beats;
      const beat = () => {
        if (i >= total) return finish();
        t0 = performance.now(); judged = false;
        ring.style.transition = 'none'; ring.style.transform = 'scale(2.0)'; ring.style.opacity = '1';
        void ring.offsetWidth;
        ring.style.transition = `transform ${interval}s linear`; ring.style.transform = `scale(${END})`;
        cnt.textContent = `${hits} / ${total}`;
        this.timer = setTimeout(() => { if (!judged) { ring.style.opacity = '0.3'; } i++; beat(); }, interval * 1000 + 320);
      };
      const onKey = (e) => {
        if (e.type === 'keydown' && e.code !== 'KeyE' && e.code !== 'Space') return;
        e.preventDefault(); e.stopPropagation();
        if (judged || e.repeat) return;
        judged = true;
        const d = Math.abs((performance.now() - t0) / 1000 - interval);
        const good = d < 0.3;
        if (good) { hits++; this.audio.drum(1); ring.style.opacity = '0'; el.classList.add('hit'); setTimeout(() => el.classList.remove('hit'), 120); }
        cnt.textContent = `${hits} / ${total}`;
      };
      const finish = () => {
        removeEventListener('keydown', onKey, true); removeEventListener('pointerdown', onKey, true);
        clearTimeout(this.timer);
        setTimeout(() => {
          el.classList.remove('show');
          this.ui.modal = null;
          this.ui.hooks.onPause?.(this.ui.paused, 'modal');
          resolve(hits >= need);
        }, 500);
      };
      addEventListener('keydown', onKey, true); addEventListener('pointerdown', onKey, true);
      cnt.textContent = '准备……';
      setTimeout(beat, 1200);
    });
  }

  // 按顺序点选的小游戏（包粽子、做月饼、包饺子）
  sequence({ title, text, sheet, g, count = 4, names }) {
    return new Promise((resolve) => {
      const order = [...Array(count).keys()];
      const shuffled = [...order].sort(() => Math.random() - 0.5);
      let step = 0;
      const open = () => this.ui.mini({
        title, text: `${text}\n（第 ${step + 1} 步，共 ${count} 步）`, cols: count,
        choices: shuffled.map((k) => ({ label: names[k], img: { s: B4 + sheet + '.png', c: g[0], r: g[1], f: [k % g[0], Math.floor(k / g[0])] } })),
        onPick: (i) => {
          const k = shuffled[i];
          if (k !== step) return { text: '顺序不太对，再想想？', ok: false };
          step++;
          if (step >= count) return { text: '做好了！', ok: true, done: true };
          setTimeout(() => { this.ui.closeMini(); open(); }, 450);
          return { text: `${names[k]}——好。`, ok: true };
        },
        onClose: () => { if (step >= count) resolve(true); else if (!this.ui.miniOpts) { /* 中途合上 */ } },
      });
      const origClose = this.ui.closeMini.bind(this.ui);
      open();
      const iv = setInterval(() => { if (this.ui.modal !== 'mini') { clearInterval(iv); resolve(step >= count); } }, 300);
      void origClose;
    });
  }
}
