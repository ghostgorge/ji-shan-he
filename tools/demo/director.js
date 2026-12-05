// 演示视频“导演”：在游戏页面里逐帧推进、渲染，叠上字幕后把每一帧上传给 record_server。
// 用法：const D = await import('/tools/demo/director.js'); await D.init(); await D.shot('s01', fn) …
const FPS = 30, W = 1280, H = 720;
let TL = null, out = null, ctx = null;
const G = () => window.__game;

export async function init() {
  TL = await (await fetch('/demo_build/timeline.json', { cache: 'no-store' })).json();
  out = document.createElement('canvas'); out.width = W; out.height = H;
  ctx = out.getContext('2d');
  // 隐藏界面上的提示、书签、操作说明，画面只留游戏本身
  const st = document.createElement('style');
  st.textContent = '#prompt,#quest,#toast,#zone-title,#hint,#keys,.keys{display:none!important}';
  document.head.appendChild(st);
  G().ui.settings.prompts = false;
  const r = G().renderer; r.setPixelRatio(1); r.setSize(W, H); dispatchEvent(new Event('resize'));
  await import('/tools/devtest.js');
  // 录制时不弹对话、往事、结局页、提示（它们是网页层，录不进画面，还会暂停游戏）
  const ui = G().ui;
  ui.say = () => Promise.resolve(); ui.memory = () => {}; ui.memoryImg = () => {}; ui.ending = () => {}; ui.toast = () => {};
  return TL.segments.map((s) => [s.id, s.start, s.dur]);
}

const seg = (id) => TL.segments.find((s) => s.id === id);
const ease = (t) => t * t * (3 - 2 * t);

function drawText(s, k, extra) {
  // 章节签（左上）
  const fadeIn = Math.min(1, k * s.dur / 0.6), fadeOut = Math.min(1, (1 - k) * s.dur / 0.6);
  const a = Math.min(fadeIn, fadeOut);
  if (s.tag) {
    ctx.save(); ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(176,68,44,0.92)'; ctx.fillRect(52, 46, 34, 128);
    ctx.fillStyle = '#fbf3e2'; ctx.font = '22px KaiTi, STKaiti, serif'; ctx.textAlign = 'center';
    const t = s.tag.replace(/\s|·/g, '');
    [...t].forEach((c, i) => ctx.fillText(c, 69, 76 + i * 26));
    ctx.restore();
  }
  // 字幕：旁白开始后 0.3 秒出现，旁白结束后 0.5 秒淡出
  if (s.text) {
    const t = k * s.dur, on = 0.3, off = (s.voiceDur ?? s.dur) + 0.8;
    const sa = Math.min(1, Math.max(0, (t - on) / 0.4)) * Math.min(1, Math.max(0, (off - t) / 0.4));
    if (sa > 0) {
      ctx.save(); ctx.globalAlpha = sa;
      ctx.font = '30px KaiTi, STKaiti, serif'; ctx.textAlign = 'center';
      const lines = wrap(s.text, 26);
      const y0 = H - 54 - (lines.length - 1) * 42;
      const w = Math.max(...lines.map((l) => ctx.measureText(l).width)) + 60;
      const g = ctx.createLinearGradient(0, y0 - 40, 0, H);
      g.addColorStop(0, 'rgba(20,16,12,0)'); g.addColorStop(0.35, 'rgba(20,16,12,0.45)'); g.addColorStop(1, 'rgba(20,16,12,0.55)');
      ctx.fillStyle = g; ctx.fillRect(W / 2 - w / 2 - 80, y0 - 46, w + 160, H - y0 + 46);
      ctx.fillStyle = '#fbf3e2'; ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 6;
      lines.forEach((l, i) => ctx.fillText(l, W / 2, y0 + i * 42));
      ctx.restore();
    }
  }
  extra?.(ctx, k, s);
}
function wrap(text, n) {
  if (text.length <= n) return [text];
  const cut = text.lastIndexOf('，', n) > 6 ? text.lastIndexOf('，', n) + 1 : n;
  return [text.slice(0, cut), ...wrap(text.slice(cut), n)];
}

// 拍一段：每帧先调用 step(k, i)（移动人物 / 触发事件），再推进游戏 1/30 秒、渲染、合成字幕、上传
export async function shot(id, step, extra) {
  const s = seg(id);
  const n = Math.round(s.dur * FPS), base = Math.round(s.start * FPS);
  const pend = [];
  for (let i = 0; i < n; i++) {
    const k = i / n;
    step?.(k, i, s);
    window.__step(1, 1 / FPS);
    G().post.render();
    ctx.drawImage(G().renderer.domElement, 0, 0, W, H);
    drawText(s, k, extra);
    const blob = await new Promise((r) => out.toBlob(r, 'image/jpeg', 0.9));
    pend.push(fetch(`/frame?n=${base + i}`, { method: 'POST', body: blob }));
    if (pend.length > 12) await pend.shift();
  }
  await Promise.all(pend);
  return n;
}

// 片头 / 片尾的纸面卡片叠层
export function titleCard(big, small, sub) {
  return (c, k, s) => {
    const t = k * s.dur;
    const a = Math.min(1, t / 1.0) * Math.min(1, (s.dur - t) / 0.8);
    c.save();
    c.globalAlpha = a * 0.55; c.fillStyle = '#f4ecda'; c.fillRect(0, 0, W, H);
    c.globalAlpha = a;
    c.fillStyle = '#2e2a26'; c.textAlign = 'center';
    c.font = '96px KaiTi, STKaiti, serif'; c.fillText(big, W / 2, H / 2 - 10);
    c.fillStyle = '#b0442c'; c.font = '28px KaiTi, STKaiti, serif'; c.fillText(small, W / 2, H / 2 + 52);
    if (sub) { c.fillStyle = 'rgba(46,42,38,0.8)'; c.font = '22px KaiTi, STKaiti, serif'; c.fillText(sub, W / 2, H / 2 + 98); }
    // 一方朱印
    c.fillStyle = '#b0442c'; c.fillRect(W / 2 + 170, H / 2 - 92, 46, 46);
    c.fillStyle = '#fbf3e2'; c.font = '20px KaiTi, serif'; c.fillText('山', W / 2 + 193, H / 2 - 72); c.fillText('河', W / 2 + 193, H / 2 - 52);
    c.restore();
  };
}
export const lerp = (a, b, k) => a + (b - a) * ease(Math.max(0, Math.min(1, k)));
