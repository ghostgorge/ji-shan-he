// 程序化音频：按材质变化的脚步、水声、海浪、风、林鸟、五声音阶小曲；以及按区段切换的背景音乐。
const MUSIC_KEYS = ['forest', 'lake', 'village', 'tower', 'festival', 'shuixiang', 'shan', 'winter'];
const MUSIC_ZONE = { forest: 'forest', valley: 'forest', bridge: 'lake', lake: 'lake', waterside: 'lake', village: 'village', tower: 'tower', coast: 'festival' };
export class Audio {
  constructor() {
    this.ctx = null;
    this.ready = false;
    this.wind = 0.5;
  }

  start() {
    if (this.ctx) { this.ctx.resume(); return; }
    const ctx = (this.ctx = new (window.AudioContext || window.webkitAudioContext)());
    this.master = ctx.createGain();
    this.master.gain.value = 0.0;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18; comp.ratio.value = 3;
    this.master.connect(comp).connect(ctx.destination);
    this.master.gain.linearRampToValueAtTime(this.vol?.master ?? 0.9, ctx.currentTime + 2.5);
    // 分组音量：音效 / 音乐 / 环境声
    this.sfx = ctx.createGain(); this.music = ctx.createGain(); this.amb = ctx.createGain();
    for (const g of [this.sfx, this.music, this.amb]) g.connect(this.master);
    if (this.vol) this.setVolumes(this.vol);

    // 噪声源
    const len = ctx.sampleRate * 3;
    const white = ctx.createBuffer(1, len, ctx.sampleRate);
    const brown = ctx.createBuffer(1, len, ctx.sampleRate);
    const w = white.getChannelData(0), b = brown.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      w[i] = Math.random() * 2 - 1;
      last = (last + 0.02 * w[i]) / 1.02;
      b[i] = last * 3.5;
    }
    this.white = white;

    const loop = (buf) => { const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.start(); return s; };

    // 溪流 / 湖水
    this.water = ctx.createGain(); this.water.gain.value = 0;
    const wf = ctx.createBiquadFilter(); wf.type = 'bandpass'; wf.frequency.value = 900; wf.Q.value = 0.6;
    const wf2 = ctx.createBiquadFilter(); wf2.type = 'lowpass'; wf2.frequency.value = 2600;
    loop(white).connect(wf).connect(wf2).connect(this.water).connect(this.amb);
    const wlfo = ctx.createOscillator(); wlfo.frequency.value = 0.7;
    const wlg = ctx.createGain(); wlg.gain.value = 300; wlfo.connect(wlg).connect(wf.frequency); wlfo.start();
    // 潺潺声：随机的小气泡
    this.bubbleGain = 0;

    // 海浪
    this.sea = ctx.createGain(); this.sea.gain.value = 0;
    const sf = ctx.createBiquadFilter(); sf.type = 'lowpass'; sf.frequency.value = 700;
    const seaAmp = ctx.createGain(); seaAmp.gain.value = 0.5;
    loop(brown).connect(sf).connect(seaAmp).connect(this.sea).connect(this.amb);
    const slfo = ctx.createOscillator(); slfo.frequency.value = 0.09;
    const slg = ctx.createGain(); slg.gain.value = 0.45; slfo.connect(slg).connect(seaAmp.gain); slfo.start();
    const sflfo = ctx.createOscillator(); sflfo.frequency.value = 0.09;
    const sflg = ctx.createGain(); sflg.gain.value = 500; sflfo.connect(sflg).connect(sf.frequency); sflfo.start();

    // 风
    this.windGain = ctx.createGain(); this.windGain.gain.value = 0.05;
    this.windFilter = ctx.createBiquadFilter(); this.windFilter.type = 'bandpass'; this.windFilter.Q.value = 1.2; this.windFilter.frequency.value = 500;
    loop(white).connect(this.windFilter).connect(this.windGain).connect(this.amb);

    this.nextBird = 2; this.nextNote = 4; this.nextBubble = 0;
    this.t = 0;
    this.ready = true;
    this.loadMusic();
  }

  // ---- 背景音乐（ElevenLabs 生成，assets/music/*.mp3）：解码进内存，按区段交叉淡入淡出
  loadMusic() {
    this.bgm = this.ctx.createGain();
    this.bgm.gain.value = 0.62;
    this.bgm.connect(this.music);
    this.tracks = {};
    this.playing = null;
    for (const k of MUSIC_KEYS) {
      fetch(`assets/music/${k}.mp3`).then((r) => (r.ok ? r.arrayBuffer() : null))
        .then((ab) => ab && this.ctx.decodeAudioData(ab))
        .then((buf) => { if (buf) { this.tracks[k] = { buf }; this.musicReady = true; } })
        .catch(() => {});
    }
  }

  setTrack(key) {
    if (!this.tracks?.[key] || this.playing === key) return;
    const ctx = this.ctx, now = ctx.currentTime;
    const old = this.playing && this.tracks[this.playing];
    if (old?.src) {
      old.gain.gain.cancelScheduledValues(now);
      old.gain.gain.setValueAtTime(old.gain.gain.value, now);
      old.gain.gain.linearRampToValueAtTime(0.0001, now + 4);
      const s = old.src; setTimeout(() => { try { s.stop(); } catch { /* 已停 */ } }, 4300);
      old.src = null;
    }
    const tr = this.tracks[key];
    const src = ctx.createBufferSource();
    src.buffer = tr.buf; src.loop = true;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(1, now + 4);
    src.connect(g).connect(this.bgm);
    // 同一首曲子再次回来时，接着上次停下的地方往下放
    const off = (tr.offset ?? 0) % tr.buf.duration;
    src.start(now, off);
    tr.src = src; tr.gain = g; tr.startedAt = now - off;
    if (old) old.offset = now - (old.startedAt ?? now);
    this.playing = key;
  }

  // 每帧更新：proximity 为到各水域的距离，zone 为当前区段 id，wind 为全局风力
  update(dt, prox, zone, wind, calm) {
    if (!this.ready) return;
    const now = this.ctx.currentTime;
    this.t += dt;
    const near = (d, r) => Math.max(0, 1 - d / r);
    const waterAmt = Math.max(near(prox.river, 26) ** 1.5, near(prox.lake, 12) * 0.6);
    this.water.gain.setTargetAtTime(waterAmt * 0.22, now, 0.4);
    this.sea.gain.setTargetAtTime(near(prox.sea, 24) ** 1.2 * 0.5, now, 0.6);
    this.windGain.gain.setTargetAtTime(0.025 + wind * 0.05, now, 0.5);
    this.windFilter.frequency.setTargetAtTime(380 + wind * 520, now, 0.6);

    // 溪水气泡
    this.nextBubble -= dt;
    if (this.nextBubble <= 0 && waterAmt > 0.05) {
      this.nextBubble = 0.05 + Math.random() * 0.18;
      this.bubble(waterAmt);
    }
    // 林鸟（夜里换成虫鸣，雨里鸟少）
    this.nextBird -= dt;
    if (this.nextBird <= 0) {
      this.nextBird = (this.weather === 'night' ? 0.6 : 2.5) + Math.random() * (this.weather === 'rain' ? 12 : 5);
      if (this.weather === 'night') this.cricket();
      else {
        if (zone === 'forest' || zone === 'valley' || zone === 'lake') this.bird(zone === 'forest' ? 1 : 0.5);
        if (zone === 'coast' || zone === 'tower') this.gull();
      }
    }
    // 背景音乐：按区段换曲；坐下远眺时略压低，留给环境声
    if (this.musicReady) {
      this.setTrack(this.zoneMusic?.[zone] ?? MUSIC_ZONE[zone] ?? 'forest');
      this.bgm.gain.setTargetAtTime(calm ? 0.42 : 0.62, now, 1.5);
    }
    // 小曲：古琴般的五声音阶，稀疏地落下（背景音乐读入后就不再叠加）
    this.nextNote -= dt;
    if (this.nextNote <= 0 && !this.musicReady) {
      this.nextNote = calm ? 1.2 + Math.random() * 1.6 : 2.4 + Math.random() * 3.5;
      this.pluck(calm);
    }
  }

  env(g, t, a, peak, d) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  }

  setVolumes(v) {
    this.vol = v;
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(v.master, t, 0.1);
    this.music.gain.setTargetAtTime(v.music, t, 0.1);
    this.amb.gain.setTargetAtTime(v.ambience, t, 0.1);
    this.sfx.gain.setTargetAtTime(v.sfx, t, 0.1);
  }

  pause(p) {
    if (!this.ctx) return;
    if (p) this.ctx.suspend(); else this.ctx.resume();
  }

  noiseBurst(t, dur, filterType, freq, q, peak, attack = 0.004, dest = this.sfx) {
    const ctx = this.ctx;
    const s = ctx.createBufferSource(); s.buffer = this.white;
    s.playbackRate.value = 0.8 + Math.random() * 0.4;
    const f = ctx.createBiquadFilter(); f.type = filterType; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain();
    this.env(g, t, attack, peak, dur);
    s.connect(f).connect(g).connect(dest);
    s.start(t, Math.random() * 2, attack + dur + 0.05);
  }

  tone(t, f0, f1, dur, peak, type = 'sine', attack = 0.004, dest = this.sfx) {
    const ctx = this.ctx;
    const o = ctx.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = ctx.createGain();
    this.env(g, t, attack, peak, dur);
    o.connect(g).connect(dest);
    o.start(t); o.stop(t + attack + dur + 0.05);
  }

  // ---- 交互音
  chime(kind = 0) {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    const base = kind === 0 ? [587.33, 880] : [659.25, 987.77, 1318.5];
    base.forEach((f, i) => this.tone(t + i * 0.09, f, f, 1.4, 0.05, 'sine', 0.003));
  }

  restore() {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    [293.66, 369.99, 440, 587.33, 739.99].forEach((f, i) => this.tone(t + i * 0.16, f, f * 0.999, 2.4, 0.045, 'triangle', 0.003, this.music));
  }

  page() {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    this.noiseBurst(t, 0.18, 'bandpass', 3200, 0.8, 0.05, 0.03);
  }

  whistle() {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    this.tone(t, 1300, 2100, 0.45, 0.05, 'sine', 0.05);
    this.tone(t + 0.42, 2000, 1500, 0.35, 0.04, 'sine', 0.02);
    this.noiseBurst(t + 0.25, 1.6, 'bandpass', 600, 0.7, 0.18, 0.4);
  }

  fold() {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    this.noiseBurst(t, 0.12, 'bandpass', 2600, 1.2, 0.08, 0.01);
    this.noiseBurst(t + 0.16, 0.2, 'bandpass', 1800, 1.0, 0.07, 0.02);
    this.tone(t + 0.3, 740, 740, 1.2, 0.04, 'sine', 0.003);
  }

  plop() {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    this.tone(t, 420, 160, 0.18, 0.08, 'sine', 0.003);
    this.noiseBurst(t + 0.02, 0.2, 'lowpass', 900, 0.7, 0.05, 0.01);
  }

  // ---- 庙会：锣鼓、鞭炮、一句戏腔
  drum(n = 8) {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    const pat = [0, 0.32, 0.48, 0.8, 1.12, 1.28, 1.44, 1.76];
    for (let i = 0; i < n; i++) {
      const s = t + pat[i % 8] + Math.floor(i / 8) * 1.92;
      this.tone(s, 120, 52, 0.32, 0.22, 'sine', 0.002);
      this.noiseBurst(s, 0.08, 'lowpass', 500, 0.8, 0.08, 0.002);
      if (i % 4 === 3) this.gong(s + 0.08, 0.6);
    }
  }
  gong(at, peak = 1) {
    if (!this.ready) return;
    const t = at ?? this.ctx.currentTime;
    [[540, 0.04], [813, 0.025], [1170, 0.018], [1630, 0.01]].forEach(([f, g]) => this.tone(t, f, f * 0.985, 1.4, g * peak, 'triangle', 0.002));
    this.noiseBurst(t, 0.5, 'bandpass', 3400, 1.5, 0.05 * peak, 0.002);
  }
  firecracker(n = 26) {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    let s = t;
    for (let i = 0; i < n; i++) {
      s += 0.05 + Math.random() * 0.11;
      this.noiseBurst(s, 0.05, 'highpass', 900 + Math.random() * 900, 0.7, 0.16 + Math.random() * 0.06, 0.001);
      this.tone(s, 300, 90, 0.05, 0.05, 'square', 0.001);
    }
  }
  opera() {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    // 京胡似的一句拖腔：五声音阶上的滑音与颤音
    const line = [[587.33, 0.5], [659.25, 0.35], [587.33, 0.3], [493.88, 0.6], [440, 0.35], [493.88, 0.9]];
    let s = t;
    for (const [f, d] of line) {
      const o = this.ctx.createOscillator(); o.type = 'sawtooth';
      o.frequency.setValueAtTime(f * 0.97, s); o.frequency.linearRampToValueAtTime(f, s + 0.08);
      const lfo = this.ctx.createOscillator(); lfo.frequency.value = 5.5;
      const lg = this.ctx.createGain(); lg.gain.value = f * 0.012;
      lfo.connect(lg).connect(o.frequency);
      const flt = this.ctx.createBiquadFilter(); flt.type = 'bandpass'; flt.frequency.value = 1400; flt.Q.value = 1.4;
      const g = this.ctx.createGain();
      this.env(g, s, 0.04, 0.035, d);
      o.connect(flt).connect(g).connect(this.music);
      o.start(s); lfo.start(s); o.stop(s + d + 0.1); lfo.stop(s + d + 0.1);
      s += d * 0.92;
    }
    this.noiseBurst(t, 0.05, 'bandpass', 2600, 2, 0.08, 0.001);
    this.noiseBurst(t + 0.18, 0.05, 'bandpass', 2600, 2, 0.06, 0.001);
  }

  clap() {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    for (let i = 0; i < 2; i++) this.noiseBurst(t + i * 0.22, 0.05, 'bandpass', 1400, 1.2, 0.12, 0.002);
  }

  hum() {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    const notes = [293.66, 329.63, 369.99, 440, 493.88];
    let tt = t;
    for (let i = 0; i < 5; i++) {
      const f = notes[Math.floor(Math.random() * notes.length)];
      const d = 0.35 + Math.random() * 0.25;
      this.tone(tt, f, f * 1.003, d + 0.2, 0.035, 'sine', 0.06, this.music);
      this.tone(tt, f * 2, f * 2, d, 0.008, 'triangle', 0.06, this.music);
      tt += d;
    }
  }

  // 天气环境声：细雨沙沙、夜里虫鸣
  setWeather(key) {
    if (!this.ready) return;
    if (!this.rainGain) {
      const ctx = this.ctx;
      this.rainGain = ctx.createGain(); this.rainGain.gain.value = 0;
      const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 1500;
      const s = ctx.createBufferSource(); s.buffer = this.white; s.loop = true; s.start();
      s.connect(f).connect(this.rainGain).connect(this.amb);
    }
    this.weather = key;
    this.rainGain.gain.setTargetAtTime(key === 'rain' ? 0.09 : 0, this.ctx.currentTime, 0.8);
  }

  cricket() {
    const t = this.ctx.currentTime;
    for (let i = 0; i < 3; i++) this.tone(t + i * 0.07, 4300, 4200, 0.04, 0.012, 'sine', 0.003, this.amb);
  }

  sound(kind) {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    if (kind === 'frog') for (let i = 0; i < 3; i++) this.tone(t + i * 0.22, 180, 120, 0.12, 0.12, 'sawtooth', 0.01);
    if (kind === 'drip') for (let i = 0; i < 4; i++) this.tone(t + i * 0.35, 900 + Math.random() * 600, 1700, 0.08, 0.06, 'sine', 0.002);
    if (kind === 'chime') [1318.5, 1760, 1975.5, 2637].forEach((f, i) => this.tone(t + i * 0.12, f, f, 1.8, 0.035, 'sine', 0.002));
  }

  step(surface, run, scale = 1) {
    if (!this.ready) return;
    const t = this.ctx.currentTime + 0.005;
    const v = (run ? 1.25 : 1) * scale * (0.8 + Math.random() * 0.4);
    switch (surface) {
      case 'soft': // 松针、泥土
        this.noiseBurst(t, 0.09, 'lowpass', 700 + Math.random() * 300, 0.7, 0.16 * v, 0.01);
        this.noiseBurst(t + 0.02, 0.05, 'bandpass', 2400, 2, 0.03 * v);
        break;
      case 'gravel':
        for (let i = 0; i < 6; i++) this.noiseBurst(t + i * 0.012 + Math.random() * 0.01, 0.02, 'bandpass', 1800 + Math.random() * 2200, 2.5, 0.09 * v);
        this.noiseBurst(t, 0.07, 'lowpass', 600, 0.7, 0.08 * v);
        break;
      case 'stone':
        this.noiseBurst(t, 0.035, 'highpass', 1500, 0.8, 0.09 * v);
        this.tone(t, 260 + Math.random() * 40, 160, 0.05, 0.06 * v, 'triangle');
        break;
      case 'wood':
        this.tone(t, 150 + Math.random() * 20, 95, 0.14, 0.2 * v, 'sine');
        this.tone(t, 420, 300, 0.06, 0.05 * v, 'triangle');
        this.noiseBurst(t, 0.05, 'bandpass', 700, 1.5, 0.08 * v);
        break;
      case 'sand':
        this.noiseBurst(t, 0.13, 'lowpass', 480, 0.6, 0.15 * v, 0.02);
        break;
      case 'wetsand':
        this.noiseBurst(t, 0.12, 'lowpass', 380, 0.6, 0.14 * v, 0.02);
        this.noiseBurst(t + 0.04, 0.08, 'bandpass', 320, 4, 0.06 * v, 0.01);
        break;
    }
  }

  bubble(amt) {
    const t = this.ctx.currentTime;
    const f = 500 + Math.random() * 900;
    this.tone(t, f, f * (1.4 + Math.random() * 0.5), 0.05 + Math.random() * 0.04, 0.012 * amt, 'sine', 0.002);
  }

  bird(amt) {
    const t = this.ctx.currentTime;
    const base = 2600 + Math.random() * 1400;
    const n = 2 + Math.floor(Math.random() * 3);
    for (let i = 0; i < n; i++) {
      const tt = t + i * (0.11 + Math.random() * 0.05);
      this.tone(tt, base * (1 + Math.random() * 0.2), base * (0.75 + Math.random() * 0.5), 0.07, 0.025 * amt, 'sine', 0.006);
    }
  }

  gull() {
    const t = this.ctx.currentTime;
    this.tone(t, 1400, 900, 0.35, 0.012, 'triangle', 0.05);
  }

  pluck(calm) {
    const t = this.ctx.currentTime;
    // D 宫五声音阶
    const scale = [293.66, 329.63, 369.99, 440.0, 493.88, 587.33, 659.25, 739.99];
    const f = scale[Math.floor(Math.random() * scale.length)] * (Math.random() < 0.3 ? 0.5 : 1);
    const peak = calm ? 0.05 : 0.03;
    this.tone(t, f, f * 0.998, 2.2, peak, 'triangle', 0.003, this.music);
    this.tone(t, f * 2, f * 2, 0.9, peak * 0.25, 'sine', 0.003, this.music);
    if (Math.random() < 0.35) this.tone(t + 0.18, f * 1.5, f * 1.498, 1.6, peak * 0.6, 'triangle', 0.003, this.music);
  }

  // 收尾的长音
  swell() {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    for (const [f, p] of [[146.83, 0.05], [220, 0.035], [293.66, 0.03], [440, 0.015]]) {
      const o = this.ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(p, t + 2.5);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 9);
      o.connect(g).connect(this.music); o.start(t); o.stop(t + 9.2);
    }
  }
}
