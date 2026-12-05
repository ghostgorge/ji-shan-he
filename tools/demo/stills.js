// 拍无字幕的实机静帧：const S = await import('/tools/demo/stills.js'); await S.init('dusk'); tp(...); await S.snap(90001)
// 经 record_server 存到 demo_build/frames/90001.jpg（拍完要移走，免得混进视频帧）
const W = 1600, H = 900;
const G = () => window.__game;
let out, ctx;
export async function init(weather = 'noon') {
  out = document.createElement('canvas'); out.width = W; out.height = H; ctx = out.getContext('2d');
  while (!window.__game?.post) await new Promise((r) => setTimeout(r, 300)); // 等页面加载完
  await import('/tools/devtest.js');
  const r = G().renderer; r.setPixelRatio(1); r.setSize(W, H); dispatchEvent(new Event('resize'));
  await window.start(weather);
  const ui = G().ui;
  ui.settings.prompts = false;
  ui.say = () => Promise.resolve(); ui.memory = () => {}; ui.memoryImg = () => {}; ui.ending = () => {}; ui.toast = () => {};
  return Object.keys(G()).join();
}
export async function snap(n, steps = 30) {
  window.__step(steps, 1 / 30);
  G().post.render();
  const src = G().renderer.domElement;
  const k = Math.max(W / src.width, H / src.height), w = src.width * k, h = src.height * k;
  ctx.drawImage(src, (W - w) / 2, (H - h) / 2, w, h);
  const blob = await new Promise((res) => out.toBlob(res, 'image/jpeg', 0.9));
  await fetch(`/frame?n=${n}`, { method: 'POST', body: blob });
  return [n, src.width, src.height, blob.size];
}
