// 走查整页复色（四卷通用）。先开 record_server，再在控制台：
//   const K = await import('/tools/demo/inkcheck.js'); K.tour('noon')          拍一组：开场、几位画中人补色前后、整卷复色
//   K.tour('auto', [0, 2])                                                     只看第 1、3 位
// 图存到 demo_build/frames/900xx.jpg，结果写在 window.__done
const S = await import('/tools/demo/stills.js');
const R = await import('/src/route.js');
const G = () => window.__game;
export const go = (x, z, y) => { // 比 devtest 的 tp 快：镜头用大步长追上
  const p = G().player, c = R.constrain(x, z, 0.28, y);
  p.x = c.x; p.z = c.z; p.y = R.walkInfo(p.x, p.z, y)?.y ?? p.y; p.vx = p.vz = 0; p.action = null;
  G().game.idleT = 0; G().game.revealX = Math.max(G().game.revealX, p.x + 26);
  __step(45, 1 / 20);
};
const wait = async (sec) => { for (let i = 0; i < sec * 4; i++) { __step(5, 1 / 20); await sleep(4); } };
export const light = (s) => { s.on = () => true; };
export const people = () => G().ink.sources.filter((s) => s.kind === 'person').sort((a, b) => a.x - b.x);
export const uniforms = (await import('/src/ink.js')).inkUniforms;
export async function init(weather) { await S.init(weather); G().weather.set(weather, true); }
export async function tour(weather = 'noon', pick = [0, 2, 4], base = 90001) {
  window.__done = null;
  try {
    await init(weather);
    let n = base;
    const log = people().map((s) => `(${s.x.toFixed(0)},${s.z.toFixed(0)},y${s.y.toFixed(1)})`);
    await S.snap(n++, 4);
    for (const i of pick) {
      const s = people()[i];
      go(s.x - 3, s.z + 2.2, s.y); await S.snap(n++, 2);
      light(s); await wait(5); await S.snap(n++, 2);
    }
    const w = G().ink.sources.find((s) => s.kind === 'whole');
    go(w.x - 2, w.z + 2, w.y); await S.snap(n++, 2);
    light(w); await wait(3.5); await S.snap(n++, 1); await wait(6); await S.snap(n++, 1);
    window.__done = `ok ${log.join(' ')} on=${uniforms.uInkOn.value} n=${G().ink.circles.size}/${G().ink.sources.length}`;
  } catch (e) { window.__done = 'ERR ' + e.stack; }
}

// 按真实操作走关键几步（按 E 互动，对话自动略过），记下每一步之后的色圈
export async function play(weather = 'noon') {
  window.__done = null; const log = [];
  const g = G(), st = g.state, U = uniforms;
  const now = () => `圈${g.ink.circles.size} 半径[${[...g.ink.circles.values()].map((c) => c.r?.toFixed(1)).join(' ')}] 远${U.uInkFar.value.toFixed(2)} 开${U.uInkOn.value}`;
  const use = async (x, z, y, sec = 4) => {
    go(x, z, y); __step(2);
    const f = g.inter.focus, l = f ? g.inter.labelFor(f) : null;
    g.inter.interact(); await wait(sec); log.push(`${l} → ${now()}`);
  };
  const at = (kind, i) => g.ink.sources.filter((s) => s.kind === kind)[i];
  try {
    await init(weather); await wait(1); log.push(`开场 ${now()}`);
    const vol = Number(new URLSearchParams(location.search).get('vol'));
    if (vol === 1) {
      let p = at('spot', 1); await use(p.x, p.z - 1, p.y, 2); // 暮橘：樵夫要的颜色
      p = at('person', 0); await use(p.x, p.z + 1.4, p.y, 6);
      // 真的弹出对话框，看画面停住时颜色是否还在漫
      g.ink.circles.get(p).t = 0; g.game.modal = true; await sleep(1500);
      log.push(`对话中过 1.5 秒，半径 ${g.ink.circles.get(p).r.toFixed(1)}`); g.game.modal = false;
      p = at('whole', 0); await use(p.x, p.z + 1.4, p.y, 16);
    } else if (vol === 2) {
      await use(-8.4, -0.4, 0.9, 1.5);
      let p = at('person', 0); await use(p.x - 0.4, p.z + 1.2, p.y, 6);
      await use(18.3, -1.8, 0.9, 2);
      st.flags.add('drum'); p = at('person', 6); await use(p.x - 0.4, p.z + 1.2, p.y, 6); await wait(9);
    } else if (vol === 3) {
      let p = at('spot', 0); await use(p.x, p.z + 0.8, p.y, 2);
      p = at('person', 0); await use(p.x - 0.4, p.z + 1.2, p.y, 6);
      for (const s of g.ink.sources) if (s.id) st.helped.add(s.id);
      p = at('whole', 0); await use(p.x - 0.6, p.z + 1.4, p.y, 11);
    } else if (vol === 4) {
      let p = at('person', 0); await use(p.x, p.z + 1.4, p.y, 9);
      p = at('whole', 0); await use(p.x, p.z + 1.6, p.y, 14); await wait(12);
    }
    log.push(`旗 ${[...st.flags].join()} 已补 ${[...st.helped].join()} 能动 ${g.player.enabled}`);
    log.push('存档 ' + g.ui.hooks.saveSlot(2));
    window.__done = log.join('\n');
  } catch (e) { window.__done = log.join('\n') + '\nERR ' + e.stack; }
}
export function load() {
  G().ui.hooks.onStart(true); document.querySelector('#title').style.display = 'none'; __step(2);
  const v = [...G().ink.circles.values()];
  return `读档：圈${v.length} 半径[${v.map((c) => c.r.toFixed(1)).join(' ')}] 远${uniforms.uInkFar.value.toFixed(2)} 开${uniforms.uInkOn.value}`;
}

// 开关效果各测几轮，取中位数（毫秒 / 帧）
export async function bench() {
  const gl = G().renderer.getContext(), px = new Uint8Array(4), U = uniforms, a = [], b = [];
  const run = (n) => { const t = performance.now(); for (let i = 0; i < n; i++) { G().post.render(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); } return (performance.now() - t) / n; };
  run(8);
  for (let k = 0; k < 7; k++) { U.uInkOn.value = 0; run(2); a.push(run(10)); U.uInkOn.value = 1; run(2); b.push(run(10)); await sleep(2); }
  const med = (v) => [...v].sort((x, y) => x - y)[3].toFixed(1);
  return `关 ${med(a)} 开 ${med(b)} 圈${U.uInkN.value}`;
}
// 某一卷补了三个人时的帧率
export async function perf() {
  window.__done = null;
  try { await init('noon'); const v = people(); [1, 2, 3].forEach((i) => light(v[i])); go(v[2].x - 2, v[2].z + 2, v[2].y); await wait(5); window.__done = await bench(); } catch (e) { window.__done = 'ERR ' + e.stack; }
}
