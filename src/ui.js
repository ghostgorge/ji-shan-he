// 界面：开始/结束书页、交互提示、消息、往事画面、知识卡、主线书签、Esc 手账（手账 / 拾遗 / 风物志 / 翻回书页 / 外观 / 设置 / 操作说明）、拍照。
import { PIGMENTS, GIFTS, MEMORIES, TOTALS, DYES } from './interact.js';
import { ZONES } from './route.js';
import { LORE, CATEGORIES, CHAPTERS, RUBBINGS, NOTES, FAIR_ITEMS, LORE_HIDDEN, loreVol, VOL1_LEAVES } from './lore.js';
import { SPEAKERS } from './dialogue.js';

const $ = (s) => document.querySelector(s);
const B2 = 'assets/build/b2/';
const DEFAULTS = { master: 0.9, music: 0.7, ambience: 0.8, sfx: 0.9, prompts: true, camSpeed: 1, weather: 'auto', dof: 1, shadow: 2, quest: true };
const CN = '一二三四五六七八九十';
const CREATURES = ['squirrel', 'egret', 'cat', 'firefly', 'crab', 'snail', 'butterfly', 'koi', 'sparrow'];

// 风物志图片：整张图或图集中的一格
export function imgStyle(img) {
  if (!img) return '';
  if (img.file) return `background-image:url('${img.file}');background-size:contain`;
  const { s, c, r, f } = img;
  const px = c > 1 ? (f[0] / (c - 1)) * 100 : 0, py = r > 1 ? (f[1] / (r - 1)) * 100 : 0;
  return `background-image:url('${s}');background-size:${c * 100}% ${r * 100}%;background-position:${px}% ${py}%`;
}

export class UI {
  constructor(state, hooks) {
    this.state = state;
    this.hooks = hooks;
    this.paused = false;
    this.modal = null;
    this.photoFrame = 0;
    this.settings = { ...DEFAULTS };
    try { Object.assign(this.settings, JSON.parse(localStorage.getItem('shanhai.settings') || '{}')); } catch { /* 存储不可用时用默认值 */ }
    this.buildPause();
    this.buildJournal();
    this.bindSettings();
    this.buildFin();
    this.buildTitle();
    this.loadVoices(); // 一开始就把对话小像和配音读进内存
    $('#memory').addEventListener('click', () => this.closeMemory());
    $('#lorecard').addEventListener('click', () => $('#lorecard').classList.remove('show'));
    $('#lorepage').addEventListener('click', () => $('#lorepage').classList.remove('show'));
  }

  save() { try { localStorage.setItem('shanhai.settings', JSON.stringify(this.settings)); } catch { /* 忽略 */ } }

  // ---------------- 开始：合上的书 → 翻开 → 选一项
  buildTitle() {
    const t = $('#title');
    t.querySelector('[data-start="new"]').onclick = (e) => { e.stopPropagation(); this.hooks.onStart?.(false); };
    const cont = t.querySelector('[data-start="continue"]');
    cont.disabled = !this.hooks.hasSave?.();
    cont.onclick = (e) => { e.stopPropagation(); if (!cont.disabled) this.hooks.onStart?.(true); };
    t.querySelector('[data-start="lore"]').onclick = (e) => { e.stopPropagation(); this.openLoreIndex(); };
    // 书架：四卷书，点一卷就翻开那一卷
    const V = this.hooks.volumes?.() ?? [];
    const cur = this.hooks.currentVolume?.() ?? 1;
    t.querySelector('.shelf').innerHTML = V.map((v, i) =>
      `<button class="vol ${v.id === cur ? 'on' : ''} ${this.hooks.isUnlocked?.(v.id) ? '' : 'locked'}" data-vol="${v.id}" title="${v.n}《${v.title}》">` +
      `<i style="background-position:${(i / 3) * 100}% 0">${this.hooks.volumeDone?.(v.id) ? `<em class="done" style="background-position:${(i / 3) * 100}% 0"></em>` : ''}</i><span>${v.n}</span><small>${v.season} · ${v.title}</small></button>`).join('');
    t.querySelectorAll('.shelf .vol').forEach((b) => {
      b.onclick = (e) => {
        e.stopPropagation(); const n = +b.dataset.vol; if (n === cur) return;
        if (!this.hooks.isUnlocked?.(n)) { this.toast(`先读完${V[n - 2].n}，才能翻开${V[n - 1].n}`); return; }
        this.hooks.onOpenVolume?.(n);
      };
    });
    const info = this.hooks.titleInfo?.();
    if (info) {
      t.querySelector('.lp .sub').textContent = info.sub;
      t.querySelector('.lp .intro').innerHTML = info.intro;
      t.querySelector('[data-start="new"]').textContent = `翻开${info.n}`;
    }
    const open = () => { if (!t.classList.contains('open')) { t.classList.add('open'); this.hooks.onBookOpen?.(); } };
    t.addEventListener('pointerdown', open);
    this.openTitleBook = open;
  }

  // ---------------- 提示与消息
  prompt(text, x, y) {
    const el = $('#prompt');
    if (!text || !this.settings.prompts || this.paused || this.modal) { el.classList.remove('show'); return; }
    el.textContent = text;
    el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`;
    el.classList.add('show');
  }

  toast(text) {
    const box = $('#toasts');
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = text;
    box.appendChild(el);
    requestAnimationFrame(() => el.classList.add('show'));
    setTimeout(() => { el.classList.remove('show'); setTimeout(() => el.remove(), 900); }, 4000);
    while (box.children.length > 3) box.firstChild.remove();
  }

  flip() { const f = $('#flip'); f.classList.remove('go'); void f.offsetWidth; f.classList.add('go'); }

  // 角落里的知识卡（不打断行走）
  loreCard(id) {
    const L = LORE[id];
    const el = $('#lorecard');
    el.querySelector('.img').setAttribute('style', imgStyle(L.img));
    el.querySelector('.cat').textContent = `风物志 · ${CATEGORIES[L.cat]}`;
    el.querySelector('.t').textContent = L.title;
    el.querySelector('.x').textContent = L.text;
    el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
    clearTimeout(this.loreT);
    this.loreT = setTimeout(() => el.classList.remove('show'), 9000);
  }

  // ---------------- 主线书签（右上角）
  quest() {
    const el = $('#quest');
    if (!this.settings.quest) { el.classList.remove('show'); return; }
    const st = this.state;
    const CH = this.chapters(), done = this.chapterDone();
    const cur = CH.find((c) => !done(c));
    const n = CH.filter(done).length;
    el.querySelector('.seals').innerHTML = CH.map((c) => `<i class="${done(c) ? 'on' : ''}"></i>`).join('');
    if (cur) {
      el.querySelector('.n').textContent = `${cur.n}　${cur.title}`;
      el.querySelector('.g').textContent = cur.goal;
    } else {
      el.querySelector('.n').textContent = '七折俱全';
      el.querySelector('.g').textContent = '书已经补好了。还有一些岔路和拾遗，等你慢慢走。';
    }
    el.querySelector('.p').textContent = `已补 ${n} / ${CH.length}　·　风物志 ${[...st.lore].filter((k) => LORE[k] && !LORE_HIDDEN.includes(LORE[k].cat)).length} / ${TOTALS.lore}`;
    // 不常驻：进度变化时亮出几秒，站定发呆时再浮出来，一走动就收起
    el.classList.add('show');
    clearTimeout(this.questT);
    this.questT = setTimeout(() => { if (!this.questHold) el.classList.remove('show'); }, 7000);
  }
  questIdle(on) {
    if (on === !!this.questHold) return;
    this.questHold = on;
    const el = $('#quest');
    if (on && this.settings.quest) el.classList.add('show');
    else if (!on) { clearTimeout(this.questT); this.questT = setTimeout(() => { if (!this.questHold) el.classList.remove('show'); }, 900); }
  }

  // ---------------- 各卷：主线七折与完成判定（卷一用 lore.js 里的 CHAPTERS）
  chapters() { return this.vol?.chapters ?? CHAPTERS; }
  chapterDone() {
    const st = this.state;
    return this.vol?.done ?? ((c) => (c.id === 'father' ? st.memories.has(6) : st.helped.has(c.id)));
  }

  // 任意一张往事画面（卷二起用）
  memoryImg(src, caption, idx) {
    const m = $('#memory');
    m.querySelector('img').src = src;
    m.querySelector('.cap').textContent = caption;
    m.querySelector('.idx').textContent = idx;
    m.classList.add('show');
    this.modal = 'memory';
    this.hooks.onPause?.(true, 'modal');
  }

  // ---------------- 往事画面
  memory(i) {
    const m = $('#memory');
    m.querySelector('img').src = `${B2}memory/scene_${i + 1}.jpg`;
    m.querySelector('.cap').textContent = MEMORIES[i];
    m.querySelector('.idx').textContent = `往事　${CN[i]}`;
    m.classList.add('show');
    this.modal = 'memory';
    this.hooks.onPause?.(true, 'modal');
  }

  closeMemory() {
    if (this.modal !== 'memory') return;
    $('#memory').classList.remove('show');
    this.modal = null;
    this.hooks.onPause?.(this.paused, 'modal');
  }

  // ---------------- 对话（半身像 + 逐字显示 + 可选配音）
  // seq：[{ who, text, id }]，返回 Promise，全部说完（或 Esc 跳过）后 resolve
  say(seq) {
    if (!seq?.length) return Promise.resolve();
    if (this.sayDone) this.endSay();
    const el = $('#dialog');
    const portrait = el.querySelector('.portrait'), img = portrait.querySelector('img');
    const nameEl = el.querySelector('.name'), textEl = el.querySelector('.text');
    img.onerror = () => portrait.classList.remove('on'); // 万一读不到图，就只留空框，不显示破图标
    this.loadVoices();
    this.prompt(null);
    return new Promise((resolve) => {
      let i = -1, typing = null, shown = 0, full = '';
      const show = () => {
        i += 1;
        if (i >= seq.length) { this.endSay(); return; }
        const l = seq[i], sp = SPEAKERS[l.who] ?? { name: l.who };
        const thought = /^（.*）$/.test(l.text);
        el.classList.toggle('right', sp.side === 'right');
        el.classList.toggle('narr', !!sp.narrator);
        nameEl.textContent = sp.narrator ? '' : sp.name;
        textEl.classList.toggle('thought', thought);
        if (!sp.narrator) {
          const src = this.portraitSrc(l.who);
          if (img.getAttribute('src') !== src) { portrait.classList.remove('on'); img.src = src; void portrait.offsetWidth; }
          portrait.classList.add('on');
          this.sayRefresh = () => { const s2 = this.portraitSrc(l.who); if (img.getAttribute('src') !== s2) img.src = s2; };
        } else portrait.classList.remove('on');
        full = l.text; shown = 0; textEl.textContent = '';
        clearInterval(typing);
        typing = setInterval(() => {
          shown += 1;
          textEl.textContent = full.slice(0, shown);
          if (shown >= full.length) { clearInterval(typing); typing = null; }
        }, 45);
        this.playVoice(l.id);
      };
      const next = () => {
        if (typing) { clearInterval(typing); typing = null; textEl.textContent = full; return; }
        show();
      };
      this.sayKey = (e) => {
        if (e.repeat) return;
        if (e.code === 'KeyE' || e.code === 'Enter') { e.preventDefault(); next(); }
        // 空格 / Esc：直接退出这段对话
        if (e.code === 'Space' || e.code === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); this.endSay(); }
      };
      this.sayDone = () => { clearInterval(typing); resolve(); };
      el.onclick = next;
      addEventListener('keydown', this.sayKey, true);
      el.classList.add('show');
      this.modal = 'dialog';
      this.hooks.onPause?.(true, 'modal');
      show();
    });
  }

  endSay() {
    const el = $('#dialog');
    el.classList.remove('show');
    el.querySelector('.portrait').classList.remove('on');
    removeEventListener('keydown', this.sayKey, true);
    this.voice?.pause();
    const done = this.sayDone; this.sayDone = null;
    if (this.modal === 'dialog') { this.modal = null; this.hooks.onPause?.(this.paused, 'modal'); }
    done?.();
  }

  // 对话素材预载：半身像与配音在游戏开始时一次读进内存（blob URL），
  // 之后即使本地服务器停了、或网络抖动，对话也不会缺图、缺声。
  loadVoices() {
    if (this.media) return this.media;
    this.portraitUrl = {};
    this.voiceUrl = {};
    const blob = (url) => fetch(url, { cache: 'force-cache' }).then((r) => (r.ok ? r.blob() : null)).then((b) => (b ? URL.createObjectURL(b) : null)).catch(() => null);
    const portraits = Promise.all(Object.keys(SPEAKERS).filter((k) => !SPEAKERS[k].narrator).map(async (k) => {
      const u = await blob(`assets/build/portraits/${k}.png`);
      if (u) this.portraitUrl[k] = u;
    }));
    const voices = fetch('assets/voice/manifest.json', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : [])).catch(() => [])
      .then((ids) => Promise.all(ids.map(async (id) => {
        const u = await blob(`assets/voice/${id}.mp3`);
        if (u) this.voiceUrl[id] = u;
      })));
    this.media = Promise.all([portraits, voices]).then(() => {
      this.measureVoices(); // 后台量一遍每句配音的响度，播放时统一音量
      // 预载完成时若正好在对话中：补上当前这句的小像与配音
      if (this.modal === 'dialog') { this.sayRefresh?.(); if (!this.voice) this.playVoice(this.curVoiceId); }
    });
    return this.media;
  }
  portraitSrc(who) { return this.portraitUrl?.[who] ?? `assets/build/portraits/${who}.png`; }
  // 每句配音的响度（RMS）：不同声音录出来大小不一（女儿的声音偏小），播放时按响度补成一样大
  async measureVoices() {
    this.voiceRms ??= {};
    let ctx;
    try { ctx = new OfflineAudioContext(1, 1, 22050); } catch { return; }
    for (const [id, url] of Object.entries(this.voiceUrl ?? {})) {
      if (this.voiceRms[id]) continue;
      try {
        const buf = await ctx.decodeAudioData(await (await fetch(url)).arrayBuffer());
        const d = buf.getChannelData(0);
        let s = 0, n = 0;
        for (let i = 0; i < d.length; i += 4) { const v = d[i]; if (Math.abs(v) > 0.01) { s += v * v; n += 1; } } // 只算有声的部分
        this.voiceRms[id] = n ? Math.sqrt(s / n) : 0.1;
      } catch { /* 解不开就按原音量 */ }
      await new Promise((r) => setTimeout(r, 0));
    }
  }
  playVoice(id) {
    this.curVoiceId = id;
    this.voice?.pause();
    this.voice = null;
    const url = id && this.voiceUrl?.[id];
    if (!url) return;
    const a = new Audio(url);
    const vol = Math.min(1, (this.settings.master ?? 0.9) * (this.settings.sfx ?? 0.9) * 1.1);
    const rms = this.voiceRms?.[id];
    const norm = rms ? Math.max(0.5, Math.min(5, 0.11 / rms)) : 1;
    try {
      this.vctx ??= new AudioContext();
      if (this.vctx.state === 'suspended') this.vctx.resume();
      const src = this.vctx.createMediaElementSource(a), g = this.vctx.createGain();
      g.gain.value = vol * norm;
      src.connect(g).connect(this.vctx.destination);
    } catch { a.volume = vol; }
    a.play().catch(() => {});
    this.voice = a;
  }

  // ---------------- 小游戏书页：灯谜、脸谱等“选一个”的小互动
  // o: { title, text, choices: [{ label, sub, img }], cols, onPick(i) → { text, ok, done } }
  mini(o) {
    const el = $('#mini');
    this.miniOpts = o;
    el.querySelector('.t').textContent = o.title;
    el.querySelector('.x').textContent = o.text ?? '';
    const res = el.querySelector('.res');
    res.textContent = ''; res.className = 'res';
    const box = el.querySelector('.choices');
    box.style.gridTemplateColumns = `repeat(${o.cols ?? o.choices.length}, minmax(0, 1fr))`;
    box.innerHTML = o.choices.map((c, i) => `<button data-i="${i}">${c.img ? `<i style="${imgStyle(c.img)}"></i>` : ''}<b>${i < 9 ? `<em>${i + 1}</em>` : ''}${c.label}</b>${c.sub ? `<small>${c.sub}</small>` : ''}</button>`).join('');
    const pick = (i) => {
      if (this.miniLocked) return;
      const r = o.onPick?.(i) ?? {};
      if (r.text) { res.textContent = r.text; res.className = `res show ${r.ok ? 'ok' : 'no'}`; }
      box.querySelectorAll('button').forEach((b, k) => b.classList.toggle('on', k === i));
      if (r.done) { this.miniLocked = true; setTimeout(() => this.closeMini(), r.wait ?? 1600); }
    };
    box.querySelectorAll('button').forEach((b) => { b.onclick = () => pick(+b.dataset.i); });
    el.querySelector('.close').onclick = () => this.closeMini();
    this.miniKey = (e) => {
      const d = e.code.startsWith('Digit') ? +e.code.slice(5) - 1 : -1;
      if (d >= 0 && d < o.choices.length) pick(d);
    };
    addEventListener('keydown', this.miniKey);
    this.miniLocked = false;
    el.classList.add('show');
    this.modal = 'mini';
    this.hooks.onPause?.(true, 'modal');
  }

  closeMini() {
    if (this.modal !== 'mini') return;
    $('#mini').classList.remove('show');
    removeEventListener('keydown', this.miniKey);
    this.modal = null;
    this.hooks.onPause?.(this.paused, 'modal');
    const o = this.miniOpts; this.miniOpts = null;
    o?.onClose?.();
  }

  ending(kind) {
    if (kind === 'lamp') {
      const el = $('#ending');
      el.classList.add('show');
      this.modal = 'ending';
      this.hooks.onPause?.(true, 'modal');
      const close = () => {
        el.classList.remove('show');
        this.modal = null;
        this.hooks.onPause?.(this.paused, 'modal');
        removeEventListener('keydown', onKey);
      };
      const onKey = (e) => { if (e.code === 'KeyE' || e.code === 'Space' || e.code === 'Enter') close(); };
      setTimeout(() => { addEventListener('keydown', onKey); el.onclick = close; }, 1500);
      return;
    }
    // 终点：摊开的手账，左页是七折与朱印，右页是这一程的收获与去向
    const st = this.state, T = TOTALS;
    const fin = $('#fin');
    const done = this.chapterDone();
    fin.querySelector('.chapters').innerHTML = this.chapters().map((c) => `<li class="${done(c) ? 'on' : ''}"><b>${c.n}</b><span>${c.title}</span><i></i></li>`).join('');
    fin.querySelector('.stats').innerHTML =
      `<span>画中人 ${st.helped.size}/${T.npcs}</span><span>点染 ${st.painted}/${T.paint}</span><span>折页 ${st.folds.size}/${T.folds}</span>` +
      `<span>影戏 ${st.shadows.size}/${T.shadows}</span><span>拓印 ${st.rubs.size}/${T.rubs}</span><span>落叶 ${st.leaves.size}/${T.leaves}</span>` +
      `<span>短签 ${st.notes.size}/${T.notes}</span><span>生灵 ${st.seen.size}/${T.creatures}</span><span>风物志 ${st.lore.size}/${T.lore}</span><span>河灯 ${st.lanterns}</span>`;
    const miss = [];
    if (st.helped.size < T.npcs) miss.push(`还有 ${T.npcs - st.helped.size} 位画中人，在等一抹颜色`);
    if (st.folds.size < T.folds) miss.push(`还有 ${T.folds - st.folds.size} 页折页平躺着，后面藏着岔路`);
    if (st.rubs.size < T.rubs) miss.push(`还有 ${T.rubs - st.rubs.size} 块碑上的纹样没有拓下`);
    if (st.notes.size < T.notes) miss.push(`风之短签还差 ${T.notes - st.notes.size} 张，诗还没拼完整`);
    if (!st.memories.has(6)) miss.push('露台上，有人在等一盏灯');
    fin.querySelector('.missing').innerHTML = miss.length ? miss.slice(0, 4).join('<br>') : '这一卷山河，都被你重新画上了颜色。';
    // 卷二起：各卷自己的收获与去向
    const V = this.vol;
    if (V) {
      fin.querySelector('.stats').innerHTML = V.finStats().map(([k, v]) => `<span>${k} ${v}</span>`).join('');
      const miss2 = V.finMissing();
      fin.querySelector('.missing').innerHTML = miss2.length ? miss2.slice(0, 4).join('<br>') : V.finDone;
    }
    fin.querySelector('.t').textContent = V?.finTitle ?? '寄山河';
    fin.querySelector('.s').textContent = V?.finSub ?? '这一程，走到了海边';
    if (V?.finImg) fin.querySelector('.bg').src = V.finImg;
    const nx = fin.querySelector('[data-fin="next"]');
    const nextVol = V ? V.next : 2;
    nx.style.display = nextVol ? '' : 'none';
    if (nextVol) { nx.textContent = `翻开${['', '卷一', '卷二', '卷三', '卷四'][nextVol]}`; nx.onclick = () => this.hooks.onOpenVolume?.(nextVol); }
    fin.querySelector('.pages').classList.remove('show');
    fin.classList.add('show');
    this.modal = 'fin';
    this.hooks.onPause?.(true, 'modal');
  }

  closeFin() {
    $('#fin').classList.remove('show');
    this.modal = null;
    this.hooks.onPause?.(this.paused, 'modal');
  }

  buildFin() {
    const fin = $('#fin');
    fin.querySelector('[data-fin="stay"]').onclick = () => this.closeFin();
    fin.querySelector('[data-fin="restart"]').onclick = () => this.hooks.onRestart?.();
    fin.querySelector('[data-fin="pages"]').onclick = () => {
      const box = fin.querySelector('.pages');
      box.innerHTML = '';
      box.appendChild(this.pageList(() => this.closeFin()));
      box.classList.add('show');
    };
  }

  pageList(after) {
    const wrap = document.createElement('div');
    wrap.className = 'pagelist';
    const reached = this.hooks.reachedX?.() ?? 0;
    for (const z of ZONES) {
      const b = document.createElement('button');
      const open = reached >= z.x0 || z.id === 'forest';
      b.disabled = !open;
      b.innerHTML = `<span>${z.name.replace(/\s/g, '')}</span><small>${open ? this.zoneHint(z.id) : '还没走到'}</small>`;
      b.onclick = () => { after?.(); this.hooks.onTeleport?.(z); };
      wrap.appendChild(b);
    }
    return wrap;
  }

  zoneHint(id) {
    const left = this.hooks.zoneLeft?.(id) ?? 0;
    return left ? `尚有 ${left} 处` : '已走遍';
  }

  // ---------------- 拍照
  photo(on) {
    this.photoOn = on;
    document.body.classList.toggle('photo', on);
    $('#photo').classList.toggle('show', on);
    this.setFrame(this.photoFrame);
  }
  setFrame(i) {
    this.photoFrame = (i + 4) % 4;
    $('#photo .frame').style.backgroundPosition = `${(this.photoFrame % 2) * 100}% ${Math.floor(this.photoFrame / 2) * 100}%`;
  }
  flash() { const p = $('#photo'); p.classList.remove('flash'); void p.offsetWidth; p.classList.add('flash'); }

  // ---------------- Esc 手账
  buildPause() {
    const root = $('#pause');
    root.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => this.tab(b.dataset.tab)));
    root.querySelector('[data-act="resume"]').addEventListener('click', () => this.togglePause(false));
    root.querySelector('[data-act="close"]').addEventListener('click', () => this.togglePause(false));
    root.querySelector('[data-act="restart"]').addEventListener('click', () => {
      if (confirm('合上书、重新翻开？这一趟的收集会清空。')) this.hooks.onRestart?.();
    });
  }

  tab(name) {
    document.querySelectorAll('#pause [data-tab]').forEach((b) => b.classList.toggle('on', b.dataset.tab === name));
    document.querySelectorAll('#pause .panel').forEach((p) => p.classList.toggle('on', p.dataset.panel === name));
    if (name === 'journal' || name === 'gather') this.refreshJournal();
    if (name === 'lore') this.refreshLore();
    if (name === 'pages') { const box = $('#p-pages'); box.innerHTML = ''; box.appendChild(this.pageList(() => this.togglePause(false))); }
    if (name === 'looks') this.refreshDyes();
    if (name === 'volumes') this.refreshVolumes();
    if (name === 'saves') this.refreshSaves();
    if (name === 'help') $('#help-vol').innerHTML = (this.vol?.help ?? []).map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('');
  }

  // 存档页：三个存档位
  refreshSaves() {
    const box = $('#s-slots');
    const V = this.hooks.volumes?.() ?? [], cur = this.hooks.currentVolume?.() ?? 1;
    $('#s-vol').textContent = V[cur - 1] ? `${V[cur - 1].n} · ${V[cur - 1].season}` : '';
    const fmt = (t) => { const d = new Date(t); const p = (n) => String(n).padStart(2, '0'); return `${d.getMonth() + 1}月${d.getDate()}日 ${p(d.getHours())}:${p(d.getMinutes())}`; };
    const slots = this.hooks.saveSlots?.() ?? [null, null, null];
    box.innerHTML = slots.map((m, i) => `<div class="slot ${m ? '' : 'empty'}"><b>存档${CN[i]}</b>` +
      `<span>${m ? `${m.zone}　·　已补 ${m.helped} / ${m.total}<small>${fmt(m.t)}</small>` : '（空）'}</span>` +
      `<button data-save="${i}">${m ? '覆盖保存' : '保存到这里'}</button><button data-load="${i}" ${m ? '' : 'disabled'}>读取</button></div>`).join('');
    box.querySelectorAll('[data-save]').forEach((b) => b.addEventListener('click', () => {
      const i = +b.dataset.save;
      if (slots[i] && !confirm(`覆盖存档${CN[i]}？`)) return;
      if (this.hooks.saveSlot?.(i)) { this.toast(`已存进存档${CN[i]}`); this.refreshSaves(); }
    }));
    box.querySelectorAll('[data-load]').forEach((b) => b.addEventListener('click', () => {
      const i = +b.dataset.load;
      if (confirm(`读取存档${CN[i]}？当前没保存的进度会丢掉。`)) this.hooks.loadSlot?.(i);
    }));
  }

  // 四卷读完后：Esc 手账里可以翻开任意一卷
  refreshVolumes() {
    const box = $('#p-volumes');
    const V = this.hooks.volumes?.() ?? [], cur = this.hooks.currentVolume?.() ?? 1;
    const free = this.hooks.cleared?.();
    box.innerHTML = V.map((v, i) => {
      const open = this.hooks.isUnlocked?.(v.id) ?? true;
      const p = this.hooks.volumeProgress?.(v.id) ?? { helped: 0 };
      const done = this.hooks.volumeDone?.(v.id);
      const prog = !open ? '未读到' : done ? '读完了' : p.started ? `七折 ${p.helped}/7` : '还没翻开';
      return `<button class="vol ${v.id === cur ? 'on' : ''} ${open ? '' : 'locked'}" data-vol="${v.id}"><i style="background-position:${(i / 3) * 100}% 0">${done ? `<em class="done" style="background-position:${(i / 3) * 100}% 0"></em>` : ''}</i><b>${v.n}</b><small>${v.season} · ${v.title}</small><span class="prog">${prog}</span></button>`;
    }).join('');
    $('#vol-note').textContent = free ? '四卷书都读完了。想翻开哪一卷，就从哪一卷走起（各卷的进度分别保存）。' : '第一次要按卷一到卷四的顺序读：读完一卷，下一卷才会翻开。四卷都读完后，可以从任意一卷走起。';
    box.querySelectorAll('.vol').forEach((b) => { b.onclick = () => {
      const n = +b.dataset.vol; if (n === cur) return;
      if (!(this.hooks.isUnlocked?.(n) ?? true)) { this.toast(`先读完${V[n - 2].n}，才能翻开${V[n - 1].n}`); return; }
      this.hooks.onOpenVolume?.(n);
    }; });
  }

  togglePause(force) {
    if (this.modal === 'memory') { this.closeMemory(); return; }
    if (this.modal === 'mini') { this.closeMini(); return; }
    if ($('#lorepage').classList.contains('show')) { $('#lorepage').classList.remove('show'); return; }
    if (this.modal) return;
    this.paused = force ?? !this.paused;
    $('#pause').classList.toggle('show', this.paused);
    if (this.paused) this.tab('journal');
    this.hooks.onPause?.(this.paused, 'menu');
  }

  buildJournal() {
    // 手账、拾遗每次打开时按当前卷重画（见 refreshJournal）；这里只建外观页
    $('#l-dyes').innerHTML = DYES.map((d, i) => `<button class="dye" data-id="${d.id}"><i ${i < 8 ? `style="background-position:${(i % 4) / 3 * 100}% ${Math.floor(i / 4) * 100}%"` : `class="sw" style="background:${d.color} !important"`}></i><b>${d.name}</b><small>${d.how}</small></button>`).join('');
    document.querySelectorAll('#l-dyes .dye').forEach((b) => b.addEventListener('click', () => {
      if (!this.state.dyes.has(b.dataset.id)) return;
      this.state.dye = b.dataset.id;
      this.hooks.onDye?.(b.dataset.id);
      this.refreshDyes();
    }));
  }

  refreshDyes() {
    document.querySelectorAll('#l-dyes .dye').forEach((b) => {
      b.classList.toggle('locked', !this.state.dyes.has(b.dataset.id));
      b.classList.toggle('on', this.state.dye === b.dataset.id);
    });
  }

  // ---------------- 本卷手账 / 拾遗：内容由当前卷提供（卷一用下面的 vol1Journal）
  journalSpec() { return this.vol?.journal ?? this.vol1Journal(); }

  vol1Journal() {
    const st = this.state, T = TOTALS;
    const L = (id) => ({ name: LORE[id].title, img: LORE[id].img, lore: id });
    return {
      vol: '卷一 · 春',
      stats: () => [['画中人', `${this.chapters().filter(this.chapterDone()).length}/7`], ['点染', `${st.painted}/${T.paint}`], ['折页', `${st.folds.size}/${T.folds}`],
        ['影戏', `${st.shadows.size}/${T.shadows}`], ['拾声', `${st.sounds.size}/${T.sounds}`], ['河灯', `${st.lanterns}/${T.lanterns}`]],
      key: { title: '颜　料', items: PIGMENTS.map((p) => ({ name: p.name, sub: p.from, img: { s: `${B2}items/pigments.png`, c: 4, r: 3, f: p.blob }, has: () => st.pigments.has(p.id) })) },
      gifts: GIFTS.map((g, i) => ({ name: g, img: { s: `${B2}items/gifts.png`, c: 4, r: 2, f: [i % 4, Math.floor(i / 4)] }, has: () => st.gifts.has(i) })),
      memories: MEMORIES.map((m, i) => ({ img: `${B2}memory/scene_${i + 1}.jpg`, has: () => st.memories.has(i), open: () => this.memory(i) })),
      gather: [
        { title: '拓　印', note: '碑上拓下的纹样', items: RUBBINGS.map((id) => ({ ...L(id), has: () => st.rubs.has(id) })) },
        { title: '庙会小玩意', note: '海边庙会的摊子上做的', items: FAIR_ITEMS.map((f) => ({ name: f.name, img: f.img, has: () => st.fair?.has(f.id) })) },
        { title: '风之短签', poem: NOTES.map((l, i) => ({ text: l, has: () => st.notes.has(i) })) },
        { title: '生　灵', life: true, items: CREATURES.map((id) => ({ ...L(id), has: () => st.seen.has(id) })) },
        { title: '草木标本', plant: true, items: VOL1_LEAVES.map((id) => ({ ...L(id), has: () => st.leaves.has(id) })) },
      ],
    };
  }

  refreshJournal() {
    const J = this.journalSpec();
    const ico = (i) => `<i class="hi" style="background-position:${(i / 7) * 100}% 0"></i>`;
    const done = this.chapterDone();
    $('#j-vol').textContent = J.vol ?? '';
    $('#j-ch-h').innerHTML = `${ico(0)}七　折`;
    // 每卷的拾遗、手账页右下角一枚季节水印（春桃、夏荷、秋穗、冬梅）
    const mark = ['spring', 'summer', 'autumn', 'winter'][(this.hooks.currentVolume?.() ?? 1) - 1];
    for (const p of ['journal', 'gather']) { const el = document.querySelector(`#pause .panel[data-panel="${p}"]`); el.classList.add('mark'); el.style.backgroundImage = `url('assets/build/b6/ui/mark_${mark}.png')`; }
    $('#g-vol').textContent = J.vol ?? '';
    $('#j-chapters').innerHTML = this.chapters().map((c) => `<li data-id="${c.id}" class="${done(c) ? 'on' : ''} ${c.bio ? 'bio' : ''}"><b>${c.n}</b><span>${c.title}${c.who ? `　<small>${c.who}</small>` : ''}</span><i class="seal"></i></li>`).join('');
    document.querySelectorAll('#j-chapters li.bio').forEach((li) => li.addEventListener('click', () => {
      const c = this.chapters().find((q) => q.id === li.dataset.id);
      if (c) this.showCard(c.who, c.bio, { file: `assets/build/portraits/${c.id}.png` }, '画中人');
    }));
    $('#j-stats').innerHTML = (J.stats?.() ?? []).map(([k, v]) => `<span>${k} <b>${v}</b></span>`).join('') + `<span>今日书页 <b>${this.hooks.weatherName?.() ?? ''}</b></span>`;
    this._cells = [];
    const cell = (it, opts = {}) => {
      const got = !!it.has?.();
      const k = this._cells.push(it) - 1;
      const pic = it.color ? `<i class="swatch" style="background:${it.color}"></i>` : `<i class="spr" style="${imgStyle(it.img)}"></i>`;
      const name = got || opts.showName ? it.name : '？';
      const can = got && (it.lore || it.text || it.open);
      return `<button class="cell ${got ? 'got' : ''} ${can ? 'clickable' : ''}" data-k="${k}">${pic}<span>${name}</span></button>`;
    };
    const count = (items) => `${items.filter((i) => i.has?.()).length} / ${items.length}`;
    const sec = (title, items, cls, opts) => (items?.length ? `<h3>${opts?.icon !== undefined ? ico(opts.icon) : ''}${title}　<small>${count(items)}</small></h3><div class="grid ${cls}">${items.map((i) => cell(i, opts)).join('')}</div>` : '');
    const mems = (J.memories ?? []).map((m, i) => {
      const got = !!m.has() && !m.todo;
      const k = this._cells.push({ ...m, memIdx: i }) - 1;
      const pic = m.todo ? `<span class="todo">${m.has() ? '这一幅还在画' : ''}</span>` : `<img alt="" src="${m.img}">`;
      return `<button class="mem ${got ? 'got' : ''}" data-k="${k}">${pic}<span>往事${CN[i]}</span></button>`;
    }).join('');
    $('#j-body').innerHTML =
      sec(J.key?.title ?? '关键物', J.key?.items, 'six', { showName: true, icon: 1 }) +
      sec('回　礼', J.gifts, 'seven', { showName: true, icon: 2 }) +
      `<h3>${ico(3)}往　事　<small>${count((J.memories ?? []).filter((m) => !m.todo))}</small></h3><div class="grid mems">${mems}</div>`;
    const G = J.gather ?? [];
    $('#g-stats').innerHTML = G.map((g) => `<span>${g.title.replace(/　/g, '')} <b>${(g.items ?? g.poem).filter((i) => i.has()).length}</b>/${(g.items ?? g.poem).length}</span>`).join('');
    $('#g-body').innerHTML = G.map((g) => {
      if (g.poem) return `<h3>${ico(4)}${g.title}　<small>${count(g.poem)}</small></h3><div class="poem">${g.poem.map((l) => `<p class="${l.has() ? 'got' : ''}">${l.has() ? l.text : '……'}</p>`).join('')}</div>`;
      const icon = /生/.test(g.title) ? 5 : /草木/.test(g.title) ? 6 : 4;
      return sec(g.title + (g.note ? `　<small>${g.note}</small>` : ''), g.items, g.items.length > 9 ? 'eight' : 'nine', { icon });
    }).join('');
    document.querySelectorAll('#j-body [data-k], #g-body [data-k]').forEach((b) => b.addEventListener('click', () => {
      const it = this._cells[+b.dataset.k];
      if (!it?.has?.() || it.todo) return;
      if (it.open) { this.togglePause(false); it.open(); return; }
      if (it.memIdx !== undefined) { this.togglePause(false); this.memoryImg(it.img, it.caption ?? '', `往事${CN[it.memIdx]}`); return; }
      if (it.lore && LORE[it.lore]) this.showLore(it.lore);
      else if (it.text) this.showCard(it.name, it.text, it.img, it.cat ?? (J.vol ?? ''));
    }));
    this.quest();
  }

  // 风物志：按卷分页，未解锁的只留一个轮廓；生灵、草木、纹样不在这里（见拾遗）
  refreshLore() {
    const st = this.state;
    const cur = this.hooks.currentVolume?.() ?? 1;
    if (this.loreTab === undefined) this.loreTab = cur;
    const TABS = [[1, '卷一 · 春'], [2, '卷二 · 盛夏'], [3, '卷三 · 秋'], [4, '卷四 · 冬'], [0, '通　用']];
    const visible = Object.keys(LORE).filter((k) => !LORE_HIDDEN.includes(LORE[k].cat));
    const tabs = $('#lore-tabs');
    tabs.innerHTML = TABS.map(([v, n]) => {
      const ids = visible.filter((k) => loreVol(k) === v);
      return `<button data-v="${v}" class="${v === this.loreTab ? 'on' : ''}">${n} <small>${ids.filter((k) => st.lore.has(k)).length}/${ids.length}</small></button>`;
    }).join('');
    tabs.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => { this.loreTab = +b.dataset.v; this.refreshLore(); }));
    const box = $('#lore-list');
    const mine = visible.filter((k) => loreVol(k) === this.loreTab);
    const cats = [...new Set(mine.map((k) => LORE[k].cat))];
    box.innerHTML = cats.map((cat) => {
      const ids = mine.filter((k) => LORE[k].cat === cat);
      const got = ids.filter((k) => st.lore.has(k)).length;
      return `<h3>${this.loreTab === 0 ? '通　用' : CATEGORIES[cat]}　<small>${got} / ${ids.length}</small></h3><div class="grid lores">` +
        ids.map((k) => `<button class="lc ${st.lore.has(k) ? 'got' : ''}" data-lore="${k}"><i style="${imgStyle(LORE[k].img)}"></i><span>${st.lore.has(k) ? LORE[k].title : '？'}</span></button>`).join('') + '</div>';
    }).join('');
    box.querySelectorAll('.lc').forEach((b) => b.addEventListener('click', () => { if (st.lore.has(b.dataset.lore)) this.showLore(b.dataset.lore); }));
    $('#lore-count').textContent = `${visible.filter((k) => st.lore.has(k)).length} / ${visible.length}`;
  }

  // 拾遗里没有风物志条目的物件（卷二～卷四的生灵、标本、信……）：用同一张知识卡显示
  showCard(title, text, img, cat = '') {
    const el = $('#lorepage');
    el.querySelector('.img').setAttribute('style', imgStyle(img));
    el.querySelector('.cat').textContent = cat;
    el.querySelector('.t').textContent = title;
    el.querySelector('.x').textContent = text;
    el.classList.add('show');
  }

  showLore(id) {
    const L = LORE[id];
    const el = $('#lorepage');
    el.querySelector('.img').setAttribute('style', imgStyle(L.img));
    el.querySelector('.cat').textContent = CATEGORIES[L.cat];
    el.querySelector('.t').textContent = L.title;
    el.querySelector('.x').textContent = L.text;
    el.classList.add('show');
  }

  // 开始界面里也能翻风物志（只看已经认识的）
  openLoreIndex() {
    this.refreshLore();
    $('#pause').classList.add('show', 'standalone');
    this.tab('lore');
    const close = () => { $('#pause').classList.remove('show', 'standalone'); $('#pause [data-act="resume"]').removeEventListener('click', close); };
    $('#pause [data-act="resume"]').addEventListener('click', close);
  }

  bindSettings() {
    const s = this.settings;
    document.querySelectorAll('#pause [data-set]').forEach((el) => {
      const k = el.dataset.set;
      if (el.type === 'checkbox') el.checked = !!s[k]; else el.value = s[k];
      el.addEventListener('input', () => {
        s[k] = el.type === 'checkbox' ? el.checked : parseFloat(el.value);
        this.save();
        this.hooks.onSettings?.(s);
        this.quest();
      });
    });
    document.querySelectorAll('#pause [data-seg]').forEach((seg) => {
      const k = seg.dataset.seg;
      const sync = () => seg.querySelectorAll('button').forEach((b) => b.classList.toggle('on', String(s[k]) === b.dataset.v));
      seg.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => {
        s[k] = k === 'weather' ? b.dataset.v : +b.dataset.v;
        sync(); this.save();
        this.hooks.onSettings?.(s);
      }));
      sync();
    });
    this.hooks.onSettings?.(s);
  }
}
