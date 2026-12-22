// 卷四《归》：卷一那条路的冬天。女儿和你一起走回家；卷一的七位画中人在雪里等她、帮她；冬至、除夕、团圆。
import { Kit, G, NPC_H } from './kit.js';
import { PLAZAS, terrainHeight, walkInfo, nearestMain, openGate } from '../route.js';
import { GATE_GROUPS } from '../world.js';
import { lines } from '../dialogue.js';
import { LORE } from '../lore.js';
import { readShelf, writeShelf, markDone } from '../vol.js';

const M = 'assets/build/b4/memory/';
const CHAPTERS = [
  { id: 'woodcutter_winter', n: '第一折', title: '雪松林 · 一捆柴', goal: '雪松林里，老樵夫在等她' },
  { id: 'messenger_winter', n: '第二折', title: '冰河 · 一封回信', goal: '河谷边，送信的少年揣着一封信' },
  { id: 'painter_winter', n: '第三折', title: '雪桥 · 一幅画', goal: '石桥头，哑女在画雪景' },
  { id: 'scholar_winter', n: '第四折', title: '木亭 · 一副春联', goal: '木亭里，老先生在写春联' },
  { id: 'zither_winter', n: '第五折', title: '水榭 · 一曲梅花', goal: '水榭里，琴师在煮雪烹茶' },
  { id: 'granny_winter', n: '第六折', title: '雪村 · 一路灯笼', goal: '村口，阿婆把灯笼一路挂到了楼阁' },
  { id: 'father_winter', n: '第七折', title: '楼阁 · 回家', goal: '登上临海楼阁，父亲提着灯在等' },
];
const GIFTS = { woodcutter_winter: '一捆柴', messenger_winter: '父亲的回信', painter_winter: '《雪桥图》', scholar_winter: '一副春联', zither_winter: '一曲《梅花三弄》', granny_winter: '一路灯笼' };
const LORE_OF = { woodcutter_winter: ['weilu'], messenger_winter: ['hongyan'], painter_winter: ['hanjiang'], scholar_winter: ['chunlian', 'menshen'], zither_winter: ['meihua3', 'zhuxue'], granny_winter: ['shousui'] };

export async function build(ctx) {
  const K = new Kit(ctx);
  const { ui, state: st, inter, audio, player: P } = ctx;
  const plaza = (n) => PLAZAS.find((p) => p.name === n);
  const spot = (x, side, off) => { const n = nearestMain(x, 0); const z = n.pz + side * (n.seg.w + off); return { x, z, y: terrainHeight(x, z) }; };
  P.lantern = true; // 旅人提着父亲画的那盏纸灯
  // 卷一里折起来的观海石阶、湖心长桥，冬天回来时都已经立着：直接打开，山坡上的观海台走得上去
  for (const g of ['fold:3', 'fold:4']) {
    openGate(g);
    const grp = GATE_GROUPS[g]; if (grp) { grp.visible = true; grp.position.y = 0; }
    const br = ctx.scenery.bridges?.[g];
    if (br) for (const c of [br.back, br.front]) { c.popAt = -Infinity; c.raised = 1; c.vel = 0; c.applyRaise(); }
  }
  audio.zoneMusic = { forest: 'winter', valley: 'winter', bridge: 'winter', lake: 'winter', waterside: 'winter', village: 'village', tower: 'winter', coast: 'festival' };
  const NPCPOS = {};

  // ---------------------------------------------------------------- 卷一的画中人：冬装，彩色，给她送东西
  const defs = [
    ['woodcutter_winter', spot(12.5, -1, 0.55)],
    ['messenger_winter', spot(33.5, -1, 0.55)],
    ['painter_winter', spot(50.6, -1, 0.55)],
    ['scholar_winter', (() => { const p = plaza('pavilion'); return { x: p.x + 1.6, z: p.z - 0.4, y: p.y }; })()],
    ['zither_winter', (() => { const p = plaza('waterPavilion'); return { x: p.x + 1.6, z: p.z - 0.4, y: p.y }; })()],
    ['granny_winter', spot(97.2, -1, 0.55)],
  ];
  const npcs = {};
  // 卷四的往事：第一次和这几位说完话时翻开
  const MEM4 = {
    granny_winter: ['ch4_1.jpg', '小时候，父亲把她扛在肩上，在楼阁上看了一整夜的灯。', '往事　一'],
    messenger_winter: ['ch4_2.jpg', '十八岁离家那天，父亲站在码头上，一直挥手。', '往事　二'],
    zither_winter: ['ch4_3.jpg', '在异乡的灯下，她给家里写了一封又一封信。', '往事　三'],
    woodcutter_winter: ['ch4_5.jpg', '除夕前夜，她在回乡的船上，望见海边亮起了一盏灯。', '往事　五'],
    scholar_winter: ['ch4_6.jpg', '小时候过年，她踮着脚，帮父亲把春联贴上门。', '往事　六'],
    painter_winter: ['ch4_7.jpg', '一家人围着年夜饭，父亲一直往她碗里夹菜。', '往事　七'],
  };
  for (const [id, pos] of defs) {
    NPCPOS[id] = pos;
    const a = K.actor(`ch4/npc_${id}`, G.npc3, 0, pos.x, pos.z, NPC_H, { y: pos.y, block: 0.45, popAt: -Infinity });
    (ctx.scenery.followers ??= []).push(() => pos);
    npcs[id] = a;
    a.spr.card.setKeep(); // 这一卷是真的：人都有颜色，褪色的只是冬天
    K.colorFrom('person', pos.x, pos.y, pos.z, () => st.helped.has(id));
    K.item({
      x: pos.x, z: pos.z + 0.6, y: pos.y, r: 2.8, promptY: 2.9,
      label: () => (st.helped.has(id) ? '再说说话' : '打个招呼'),
      left: () => !st.helped.has(id),
      use: async (it) => {
        if (it.busy) return;
        it.busy = true;
        K.play(a, 1, 1.4, 2);
        await ui.say(lines(`${id}.talk`));
        if (!st.helped.has(id)) {
          await K.play(a, 2, 1.4);
          st.helped.add(id);
          st.items.add('gift:' + id);
          ui.toast(`她收下了「${GIFTS[id]}」`);
          (LORE_OF[id] ?? []).forEach((l, k) => setTimeout(() => inter.unlockLore(l, k === 0), 600 + k * 400));
          const ch = CHAPTERS.find((c) => c.id === id);
          setTimeout(() => ui.toast(`${ch.n}「${ch.title}」补全了`), 1800);
          if (id === 'zither_winter') audio.restore();
          if (MEM4[id]) setTimeout(() => ui.memoryImg(M + MEM4[id][0], MEM4[id][1], MEM4[id][2]), 2600);
          ui.refreshJournal();
        }
        it.busy = false;
      },
    });
  }

  // ---------------------------------------------------------------- 女儿：跟在你身后，一起走
  const D = K.actor('common/daughter_now', G.char, 2, P.x - 1.5, P.z - 0.5, NPC_H, { block: undefined, fps: 6, pingpong: false, popAt: -Infinity, shadowScale: 0.4 });
  const dg = { x: P.x - 1.5, z: P.z - 0.4, y: P.y, vx: 0, vz: 0, hidden: false };
  D.spr.card.setKeep();
  // 手里那盏灯照到哪里，哪里就有颜色
  K.colorFrom('spot', P.x, P.y, P.z, () => true, { R: 3.4, follow: () => P });
  const trail = [];
  const comp = () => (dg.hidden ? null : { x: dg.x, y: dg.y, z: dg.z });
  (ctx.scenery.followers ??= []).push(comp);
  ctx.scenery.companion = comp;
  K.hooks.push((dt) => {
    if (dg.hidden) { D.spr.group.visible = false; return; }
    D.spr.group.visible = true;
    // 踩着旅人走过的脚印走（不抄近路），过桥时就不会从桥下水里穿过去
    const last = trail[trail.length - 1];
    const jump = last ? Math.hypot(P.x - last.x, P.z - last.z) : 0;
    if (jump > 3) trail.length = 0; // 旅人被传送（翻回书页、读档）：脚印重新记
    if (!trail.length || jump > 0.2) { trail.push({ x: P.x, z: P.z, y: P.y }); if (trail.length > 400) trail.shift(); }
    let tgt = trail[0], acc = 0;
    for (let i = trail.length - 1; i > 0; i--) { acc += Math.hypot(trail[i].x - trail[i - 1].x, trail[i].z - trail[i - 1].z); if (acc >= 1.6) { tgt = trail[i - 1]; break; } }
    if (acc < 1.6) tgt = trail[0];
    const tx = tgt.x, tz = tgt.z;
    const dx = tx - dg.x, dz = tz - dg.z, d = Math.hypot(dx, dz);
    const sp = d > 0.15 ? Math.min(d * 3, 6) : 0;
    dg.vx = d > 0.01 ? (dx / d) * sp : 0; dg.vz = d > 0.01 ? (dz / d) * sp : 0;
    dg.x += dg.vx * dt; dg.z += dg.vz * dt;
    if (d > 14) { dg.x = tx; dg.z = tz; trail.length = 0; trail.push({ x: P.x, z: P.z, y: P.y }); } // 落得太远（传送、过场）：直接跟上
    const w = walkInfo(dg.x, dg.z, tgt.y);
    dg.y += ((w?.y ?? tgt.y) - dg.y) * Math.min(1, dt * 10);
    const g = D.spr.group.position;
    g.set(dg.x, dg.y - (24 / 320) * NPC_H, dg.z);
    const moving = sp > 0.3;
    D.row = moving ? (dg.vz < -0.6 ? 1 : 0) : 2;
    D.fps = moving ? 7 : 2.4;
    D.pingpong = !moving;
    D.spr.card.mat.uniforms.uFlip.value = dg.vx < -0.1 || (!moving && P.x < dg.x) ? 1 : 0;
  });

  // ---------------------------------------------------------------- 冬天的村子：春联、灯笼、窗花、雪狮、冰灯；冬至包饺子、画消寒图
  const sq = plaza('square');
  const NY = ['ch4/new_year_items', G.props];
  K.cell(...NY, 2, 3, sq.x - 3.2, sq.z + 1.6, 1.4, { y: sq.y, block: 0.5 });  // 雪狮
  K.cell(...NY, 3, 3, sq.x + 3.0, sq.z + 1.8, 1.2, { y: sq.y, emissive: 0.6, block: 0.4 }); // 冰灯
  K.cell(...NY, 3, 2, sq.x - 1.8, sq.z - 1.6, 0.9, { y: sq.y, emissive: 0.5 }); // 炭火盆
  K.sight('nianhua', sq.x + 1.0, sq.z, 3.2); // 村口抱鲤鱼的胖娃娃年画
  K.sight('menshen', 103.6, 2.2, 2.4); K.sight('fuzi', 100, -4.4, 2.6); K.sight('dongzhi', sq.x, sq.z, 3.0);
  // 冬至：包饺子
  K.item({
    x: sq.x - 1.8, z: sq.z - 0.8, y: sq.y, r: 2.2, promptY: 1.6, label: () => (K.has('dumpling') ? '再包几个饺子' : '冬至包饺子'),
    left: () => !K.has('dumpling'),
    use: async () => {
      const ok = await K.sequence({ title: '包　饺　子', text: '冬至大如年。按顺序选出包饺子的步骤', sheet: 'ch4/dumplings_game', g: G.steps4, count: 4, names: ['擀皮', '放馅', '捏褶', '下锅'] });
      if (ok) { K.give('dumpling', '一锅饺子浮起来了'); inter.unlockLore('jiaozi', true); inter.unlockLore('laba'); }
    },
  });
  // 九九消寒图：挂在村口白墙上，每天染一瓣
  K.card('ch4/nine_nine_chart', sq.x + 4.6, sq.z - 2.6, 1.4, { y: sq.y + 0.9, shadow: false, castShadow: false, edge: true, ground: 0, popAt: -Infinity });
  K.item({
    x: sq.x + 4.0, z: sq.z - 1.6, y: sq.y, r: 2.2, promptY: 2.6, label: () => (st.flags.has('jiujiu') ? '看看消寒图' : '画九九消寒图'),
    left: () => !st.flags.has('jiujiu'),
    use: () => {
      const shelf = readShelf();
      if (!shelf.jiujiu) { shelf.jiujiu = Date.now(); writeShelf(shelf); }
      st.flags.add('jiujiu');
      const days = Math.min(81, 1 + Math.floor((Date.now() - shelf.jiujiu) / 86400000));
      inter.unlockLore('jiujiu', true);
      audio.chime(1);
      ui.memoryImg('assets/build/b4/ch4/nine_nine_chart.png', `从冬至起，每天染一瓣梅花。今天染到第 ${days} 瓣，还有 ${81 - days} 天，春天就到了。`, '九九消寒图');
    },
  });

  // ---------------------------------------------------------------- 提灯暖雪：灯光照过的地方，雪下露出颜色
  const melt = [];
  K.hooks.push(() => {
    if (!P.enabled || P.speed < 0.6 || Math.random() > 0.05) return;
    const x = P.x + (Math.random() - 0.5) * 2.4, z = P.z + 0.6 + Math.random() * 0.8;
    const w = walkInfo(x, z);
    if (!w) return;
    // 平铺在地上的一小片暖色（原来是立着的贴片，会像白雾一样挡在人身上）
    const m = K.flat('ch4/winter_fx', G.fx, Math.floor(Math.random() * 4), 1, x, z, 1.1, { y: w.y + 0.02, opacity: 0, rot: Math.random() * 0.6 - 0.3 });
    m.renderOrder = 0;
    melt.push({ m, t: 0 });
  });
  K.hooks.push((dt) => {
    for (let i = melt.length - 1; i >= 0; i--) {
      const f = melt[i]; f.t += dt;
      const k = f.t / 3.2;
      f.m.material.opacity = 0.75 * Math.min(1, k / 0.15) * (k > 0.6 ? Math.max(0, 1 - (k - 0.6) / 0.4) : 1);
      if (k >= 1) { ctx.scene.remove(f.m); f.m.geometry.dispose(); f.m.material.map.dispose(); f.m.material.dispose(); melt.splice(i, 1); }
    }
  });
  // 卷一点染过的地方越多，这一卷开头的雪下露出越多颜色
  let v1 = null;
  try { v1 = JSON.parse(localStorage.getItem('shanhai.save') || 'null'); } catch { /* 无存档 */ }
  const paintedV1 = (v1?.painted ?? 0) + (v1?.helped?.length ?? 0);

  // ---------------------------------------------------------------- 拾遗：窗花（8，集齐得「梅红」）、年货（6）、冬天的生灵与草木
  // 窗花：贴在路边人家的窗上，走近揭下收好
  const CUTS = ['鱼与莲', '喜鹊登梅', '蝴蝶', '玉兔', '团花', '窗花四角', '灯笼', '海浪与帆船'];
  const PC = 'assets/build/b3/paper_cuts.png', G_PC = [4, 2, 384, 384, 352];
  // 贴在哪里：村口两户的窗、院门两边的白墙、楼阁、酒肆、戏台、妈祖庙（fx, fy 是在那张画上的相对位置）
  const findCard = (name, x) => ctx.scenery.cards.find((c) => (c.mat.uniforms.map?.value?.image?.src ?? '').includes(name) && Math.abs(c.group.position.x - x) < 1.5);
  const SPOTS = [['house_winter', 92.4, -0.275, 0.28], ['wall', 95.8, -5.6, 1.8 + 1.0], ['wall', 104.2, -5.6, 1.8 + 1.0], ['house_winter', 106.8, 0.275, 0.28],
    ['tower_winter', 123, -0.12, 0.3], ['tavern_winter', 139.2, 0.18, 0.35], ['opera_stage_winter', 158.2, -0.3, 0.3], ['temple_mazu_winter', 164.6, 0.25, 0.32]];
  const cutN = () => [...st.lattices].filter((k) => k < 8).length;
  const cutItems = [];
  const placeCut = (i) => {
    const [n, x, fx, fy] = SPOTS[i];
    let cx, cy, cz;
    if (n === 'wall') { cx = x; cz = fx; cy = fy; } else {
      const c = findCard(n, x); if (!c) return false;
      cx = c.group.position.x + c.w * fx; cy = c.group.position.y + c.h * fy; cz = c.group.position.z + 0.05;
    }
    const spr = K.cell(PC, G_PC, i % 4, Math.floor(i / 4), cx, cz, 0.5, { y: cy, shadow: false, edge: false, popAt: -Infinity });
    spr.card.mesh.renderOrder = 2;
    const nm = nearestMain(cx, cz), side = Math.sign(cz - nm.pz) || -1;
    const at = K.pathSpot(cx, side, 0.1);
    const it = K.item({ x: at.x, z: at.z, y: at.y, r: 2.4, promptY: 2.2, label: '揭下窗花',
      use: () => P.playAction('gesture', { row: 3, face: { x: cx, z: cz }, dur: 0.8, hitAt: 0.5, onHit: () => {
        st.lattices.add(i); it.done = true; spr.group.visible = false; audio.page();
        ui.toast(`揭下一张窗花「${CUTS[i]}」　${cutN()} / 8`); inter.unlockLore('jianzhi', cutN() === 1);
        if (cutN() >= 8) K.awardDye('meihong', '梅红');
        ui.refreshJournal();
      } }) });
    cutItems.push({ i, it, spr });
    if (st.lattices.has(i)) { it.done = true; spr.group.visible = false; }
    return true;
  };
  // 庙会、酒肆这些房子比本卷布景晚搭起来：每帧试一次，找到了再贴
  const waiting = new Set(SPOTS.map((_, i) => i));
  K.hooks.push(() => { for (const i of [...waiting]) if (placeCut(i)) waiting.delete(i); });
  K.syncs.push(() => { for (const c of cutItems) if (st.lattices.has(c.i)) { c.it.done = true; c.spr.group.visible = false; } if (cutN() >= 8) K.awardDye('meihong', '梅红'); });
  // 年货：村里人家、庙会、亭子里放着的（第六批的年货图）
  const NY6 = 'assets/build/b6/ch4/new_year_goods.png', G6 = [6, 1, 256, 256, 222];
  const NYG = [['饺子', 'jiaozi'], ['腊八粥', 'laba'], ['汤圆', null], ['冰糖葫芦', 'tanghulu'], ['压岁钱', 'yasuiqian'], ['春联', 'chunlian']];
  // 饺子在村口阿婆和孩子们身边；腊八粥在老先生的亭子里；汤圆在琴师煮茶的水榭；冰糖葫芦在庙会上；压岁钱在楼阁上父亲身边；春联在村口人家的门前
  const NYP = [() => ({ x: sq.x - 1.4, z: sq.z + 1.2, y: sq.y }), () => { const p = plaza('pavilion'); return { x: p.x + 0.6, z: p.z + 0.2, y: p.y }; },
    () => { const p = plaza('waterPavilion'); return { x: p.x + 0.4, z: p.z + 0.2, y: p.y }; }, () => { const p = plaza('fair'); return { x: p.x + 2.4, z: p.z + 0.6, y: p.y }; },
    () => { const p = plaza('terrace'); return { x: p.x + 1.4, z: p.z - 0.6, y: p.y }; }, () => ({ x: 92.6, z: -0.6, y: walkInfo(92.6, -0.6)?.y ?? terrainHeight(92.6, -0.6) })];
  NYG.forEach(([n, lore], i) => { const p = NYP[i](); K.collect({ set: 'letters', key: i, x: p.x, z: p.z, y: p.y, sheet: [NY6, G6], col: i, row: 0, h: i === 5 ? 0.7 : 0.55, lift: 0.02, still: true, label: `收下${n}`, lore: lore ?? undefined, msg: (k) => ui.toast(`年货「${n}」　${k} / 6`) }); });
  // 生灵：第六批的冬天图鉴，静静待在路边
  const L6 = 'assets/build/b6/ch4/life_winter.png', P6 = 'assets/build/b6/ch4/plants_winter.png';
  const LIFE4 = [
    { id: 'magpie', name: '喜鹊', x: 10, h: 0.6, text: '喜鹊叫，喜事到。腊月里喜鹊在光秃秃的树上搭窝，人们说它是来报春的。' },
    { id: 'jackdaw', name: '寒鸦', x: 30, h: 0.55, text: '“寒鸦飞数点，流水绕孤村。”冬天的寒鸦成群落在田野和村边的树上。' },
    { id: 'harew', name: '雪兔', x: 20, h: 0.6, text: '雪兔冬天换上一身白毛，蹲在雪地里，几乎看不出来。' },
    { id: 'avadavat', name: '梅花雀', x: 94, h: 0.45, text: '梅花雀身上点点白斑，像落了一身梅花。冬天常在村边的草籽堆里跳来跳去。' },
    { id: 'mandarin', name: '鸳鸯', x: 60.6, h: 0.5, pos: { x: 60.2, z: -4.6, y: 0.02 }, side: -1, text: '鸳鸯总是成双成对，古人用它比喻相守不离。冬天的湖面结了冰，它们就挨着冰缝边那一小片活水浮着。' },
    { id: 'leopardcat', name: '狸猫', x: 146, h: 0.6, text: '野地里的狸猫（豹猫）冬天毛更厚，身上一块块斑点。它夜里出来，在渔港边找鱼吃。' },
  ].map((l, i) => ({ ...l, img: { s: L6, c: 6, r: 1, f: [i, 0] }, f: i }));
  for (const L of LIFE4) {
    const q = L.pos ?? K.pathSpot(L.x + 0.6, 1, 1.0);
    K.cell(L6, G6, L.f, 0, q.x, q.z, L.h, { y: q.y, popAt: -Infinity, shadow: !L.pos });
    K.observe({ key: `v4:${L.id}`, name: L.name, ...K.pathSpot(L.x, L.side ?? 1, 0.1) });
  }
  // 草木：一枝梅、腊梅、松针、南天竹、水仙、冬青（插在雪里的小卡片）
  K.meta.b4['ch4/plum_winter'] = K.meta.b4['ch4/plum_winter'] ?? { w: 450, h: 419 };
  const PLANT4 = [
    { id: 'plum', name: '梅花', x: 113, text: '“墙角数枝梅，凌寒独自开。”梅花在最冷的时候开，和松、竹并称“岁寒三友”。' },
    { id: 'wintersweet', name: '腊梅', x: 24, text: '腊梅腊月开花，花瓣像涂了一层蜡，香气清冷，能飘出很远。' },
    { id: 'leaf_pine', name: '松针', x: 14, lore: 'leaf_pine' },
    { id: 'nandina', name: '南天竹', x: 95.4, side: -1, off: 1.0, text: '南天竹冬天结一串串红果，雪里格外显眼。过年人家插一枝在瓶里，图个红火。' },
    { id: 'narcissus', name: '水仙', x: 105.2, side: -1, off: 0.25, text: '水仙只用一盆清水就能开花，正好赶在春节，人称“凌波仙子”。' },
    { id: 'holly', name: '冬青', x: 70, text: '冬青四季常绿，冬天结红果。古人把它的枝叶插在门上，过年时添一点绿意。' },
  ].map((l, i) => ({ ...l, img: { s: P6, c: 6, r: 1, f: [i, 0] }, f: i }));
  for (const L of PLANT4) {
    const p = K.pathSpot(L.x, L.side ?? -1, L.off ?? 0.2);
    if (L.id === 'plum') { const q = K.pathSpot(L.x, -1, 1.6); K.card('ch4/plum_winter', q.x, q.z, 2.4, { y: q.y, popAt: -Infinity }); }
    K.specimen({ key: `v4:${L.id}`, name: L.name, ...p, sprite: L.id === 'plum' ? null : [P6, G6, L.f, 0, 0.55], lift: 0, label: L.id === 'plum' ? '折一枝梅' : `采${L.name}` });
  }

  // ---------------------------------------------------------------- 楼阁：父亲与团圆
  const tr = plaza('terrace');
  const fpos = { x: tr.x + 0.4, z: tr.z - 0.9, y: tr.y };
  NPCPOS.father_winter = fpos;
  (ctx.scenery.followers ??= []).push(() => fpos);
  const father = K.actor('ch4/npc_father_winter', G.npc3, 0, fpos.x, fpos.z, NPC_H, { y: fpos.y, block: 0.7, popAt: -Infinity });
  const reunion = K.actor('ch4/reunion', G.reunion, 0, fpos.x - 0.3, fpos.z + 0.1, NPC_H, { y: fpos.y, popAt: -Infinity, fps: 2 });
  reunion.spr.group.visible = false;
  father.spr.card.setKeep(); reunion.spr.card.setKeep();
  K.colorFrom('whole', fpos.x, fpos.y, fpos.z, () => reunion.spr.group.visible); // 团圆，整本书复色
  const fireworks = async () => {
    for (let k = 0; k < 14; k++) {
      setTimeout(() => {
        const x = tr.x + 4 + Math.random() * 18, y = tr.y + 7 + Math.random() * 5, z = tr.z - 14 - Math.random() * 10;
        K.puff('ch4/winter_fx', G.fx, Math.floor(Math.random() * 4), 2, x, y, z, { height: 4 + Math.random() * 3, dur: 2.6, rise: -0.3, emissive: 1, opacity: 0.95, fadeIn: 0.05 });
        audio.firecracker(4);
      }, k * 520);
    }
  };
  const ending = async () => {
    if (st.flags.has('v4done') || ending.busy) return;
    ending.busy = true;
    P.enabled = false;
    await ui.say(lines('father_winter.meet'));
    father.spr.group.visible = false; dg.hidden = true;
    reunion.spr.group.visible = true;
    audio.restore();
    for (let r = 0; r < 4; r++) await K.play(reunion, r, 2.2, 2);
    reunion.row = 3;
    st.helped.add('father_winter');
    inter.unlockLore('tuanyuan', true);
    fireworks();
    await ui.say(lines('v4.end'));
    ui.memoryImg(M + 'ch4_4.jpg', '推开家门，屋里的灯一直亮着。', '往事　四');
    audio.swell();
    st.flags.add('v4done');
    markDone(4);
    P.enabled = true;
    ending.busy = false;
    setTimeout(() => ui.ending('fin'), 6000);
  };
  K.item({
    x: fpos.x, z: fpos.z + 0.6, y: fpos.y, r: 2.8, promptY: 2.9,
    label: () => (st.flags.has('v4done') ? '看看海' : '回家'),
    left: () => !st.flags.has('v4done'),
    use: () => { if (st.flags.has('v4done')) { fireworks(); return; } ending(); },
  });
  K.syncs.push(() => {
    for (const [id, a] of Object.entries(npcs)) a.row = 0;
    if (st.flags.has('v4done')) { father.spr.group.visible = false; reunion.spr.group.visible = true; reunion.row = 3; dg.hidden = true; }
  });

  // ---------------------------------------------------------------- 除夕的海边：团圆饭
  const fair = plaza('fair');
  K.card('ch4/family_table', fair.x - 0.4, fair.z + 1.0, 2.0, { y: fair.y, ground: 0.03, block: 0.9, castShadow: false });
  K.item({
    x: fair.x - 0.4, z: fair.z + 2.2, y: fair.y, r: 2.4, promptY: 1.6, label: '吃年夜饭',
    use: async () => {
      await ui.say(lines('v4.dinner'));
      inter.unlockLore('nianyefan', true);
      setTimeout(() => inter.unlockLore('yasuiqian'), 700);
      ui.toast('一桌饭，一家人。');
      fireworks();
    },
  });
  K.sight('shousui', fair.x, fair.z, 3.4);
  K.sight('hanjiang', 44, 0, 3.0);

  // ---------------------------------------------------------------- 开场
  K.hooks.push(() => {
    if (!st.flags.has('v4open') && P.enabled) {
      st.flags.add('v4open');
      setTimeout(async () => {
        await ui.say(lines('v4.open'));
        if (paintedV1 > 0) ui.toast(`卷一里你点染过的颜色，在雪下一处处亮了起来（${paintedV1} 处）`);
      }, 800);
    }
  });

  return {
    title: { n: '卷四', sub: '归 · 冬', intro: '下雪了。<br><br>她走在卷一那条路上，只是这一次是真的：雪松林、冰河、雪村、楼阁。你提着父亲画的那盏灯，陪她一步一步走回家。' },
    ownFin: true,
    ui: {
      chapters: CHAPTERS,
      done: (c) => st.helped.has(c.id),
      help: [['提灯暖雪', '提着父亲画的纸灯走过雪地，灯光照过的地方会露出颜色'], ['E　揭窗花', '路边人家的窗上贴着窗花，走近按 E 揭下收好']],
      journal: {
        vol: '卷四 · 冬',
        stats: () => [['相逢', `${CHAPTERS.filter((c) => st.helped.has(c.id)).length}/7`]],
        key: { title: '关键物', items: [
          { name: '纸灯', img: { s: 'assets/build/b4/common/paper_lamp.png', c: 4, r: 2, f: [0, 0] }, has: () => true },
          { name: '冬至饺子', img: { s: 'assets/build/b4/ch4/new_year_items.png', c: 4, r: 4, f: [0, 2] }, has: () => K.has('dumpling') },
          { name: '九九消寒图', img: { file: 'assets/build/b4/ch4/nine_nine_chart.png' }, has: () => st.flags.has('jiujiu') },
          { name: '年夜饭', img: { file: 'assets/build/b4/ch4/family_table.png' }, has: () => st.lore.has('nianyefan') },
        ] },
        gifts: [...Object.entries(GIFTS), ['father_winter', '团圆']].map(([id, n]) => ({ name: n, img: { file: `assets/build/portraits/${id}.png` }, has: () => st.helped.has(id) })),
        memories: [
          { img: `${M}ch4_1.jpg`, caption: MEM4.granny_winter[1], has: () => st.helped.has('granny_winter') },
          { img: `${M}ch4_2.jpg`, caption: MEM4.messenger_winter[1], has: () => st.helped.has('messenger_winter') },
          { img: `${M}ch4_3.jpg`, caption: MEM4.zither_winter[1], has: () => st.helped.has('zither_winter') },
          { img: `${M}ch4_4.jpg`, caption: '推开家门，屋里的灯一直亮着。', has: () => st.flags.has('v4done') },
          ...['woodcutter_winter', 'scholar_winter', 'painter_winter'].map((id) => ({ img: `${M}${MEM4[id][0]}`, caption: MEM4[id][1], has: () => st.helped.has(id) })),
        ],
        gather: [
          { title: '窗　花', note: '揭齐八张，斗篷可染「梅红」', items: CUTS.map((n, i) => ({ name: n, img: { s: PC, c: 4, r: 2, f: [i % 4, Math.floor(i / 4)] }, lore: 'jianzhi', has: () => st.lattices.has(i) })) },
          { title: '年　货', items: NYG.map(([n, lore], i) => ({ name: n, img: { s: NY6, c: 6, r: 1, f: [i, 0] }, lore: lore ?? undefined, text: lore ? undefined : '正月十五吃汤圆，圆圆满满。北方叫元宵，南方叫汤圆。', has: () => st.letters.has(i) })) },
          { title: '生　灵', items: LIFE4.map((l) => ({ ...l, has: () => st.seen.has(`v4:${l.id}`) })) },
          { title: '草木标本', items: PLANT4.map((l) => ({ ...l, has: () => st.leaves.has(`v4:${l.id}`) })) },
        ],
      },
      finTitle: '卷四 · 归', finSub: '爸，我到家了。', finImg: M + 'ending_v4.jpg',
      finStats: () => [['相逢', `${CHAPTERS.filter((c) => st.helped.has(c.id)).length}/7`], ['冬至', K.has('dumpling') ? '饺子' : '—'], ['消寒图', st.flags.has('jiujiu') ? '已画' : '—'],
        ['冬至与年俗', `${Object.keys(LORE).filter((k) => LORE[k].cat === 'winter' && st.lore.has(k)).length}/${Object.keys(LORE).filter((k) => LORE[k].cat === 'winter').length}`]],
      finMissing: () => {
        const m = [];
        const left = CHAPTERS.filter((c) => !st.helped.has(c.id)).length;
        if (left) m.push(`路上还有 ${left} 位老朋友，在雪里等她`);
        if (!K.has('dumpling')) m.push('村口的冬至饺子还没包');
        if (!st.flags.has('jiujiu')) m.push('村口白墙上的九九消寒图，还没画第一瓣');
        return m;
      },
      finDone: '四卷书都补好了。九九消寒图会一天天染红，等春天来，再翻开这本书。',
      next: null,
    },
    update: (dt) => K.update(dt),
    ink: K.ink,
    restore: () => K.restore(),
    kit: K,
  };
}
