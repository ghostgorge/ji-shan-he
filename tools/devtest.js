// 开发用：在浏览器控制台里 `await import('/tools/devtest.js')` 后，可用 tp / use / skip 快速走查一卷。
const R = await import('/src/route.js');
window.__R = R;
window.sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const G = () => window.__game;
window.start = async (weather = 'noon') => {
  G().ui.settings.weather = weather;
  G().weather.set(weather, true);
  G().ui.hooks.onStart(false);
  document.querySelector('#title').style.display = 'none';
  G().game.paused = false;
  __step(330);
  await skip(8);
};
window.tp = (x, z, y) => {
  const p = G().player;
  const c = R.constrain(x, z, 0.28, y);
  p.x = c.x; p.z = c.z;
  p.y = R.walkInfo(p.x, p.z, y)?.y ?? p.y;
  p.vx = p.vz = 0; p.action = null;
  G().game.idleT = 0;
  G().game.revealX = Math.max(G().game.revealX, p.x + 26);
  __step(200);
  return [+p.x.toFixed(1), +p.y.toFixed(2), +p.z.toFixed(1)];
};
window.skip = async (n = 30) => {
  for (let k = 0; k < n; k++) {
    if (G().ui.modal === 'dialog') G().ui.endSay();
    if (G().ui.modal === 'memory') G().ui.closeMemory();
    await sleep(30); __step(20);
  }
};
window.use = async (x, z, y) => {
  await skip(4); tp(x, z, y); __step(3);
  const I = G().inter;
  const l = I.focus ? I.labelFor(I.focus) : null;
  I.interact();
  await skip(24);
  return l;
};
// 按住方向键走一会儿
window.walk = async (code, frames = 60) => { G().keys.add(code); for (let i = 0; i < frames / 6; i++) { __step(6); await sleep(8); } G().keys.delete(code); __step(10); const p = G().player; return [+p.x.toFixed(1), +p.y.toFixed(2), +p.z.toFixed(1), p.boat]; };
export default true;
