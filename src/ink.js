// 整页复色：书页起初只剩淡墨，补好一个画中人，颜色就从他脚下向四周漫开。四卷都用，各卷的色源由自己登记。
// 做法：所有材质（标准材质、卡片、草、水、天幕）都会引用 three 的雾效代码段，
// 所以把“褪色”写进那几段，不必逐个改材质。
import * as THREE from 'three';
import { cardUniforms } from './cards.js';

const MAX = 8;                       // 同时参与计算的色圈（取离旅人最近的几个）

// 边缘洇痕用的噪声：三层叠加（大的指状洇痕、中等起伏、细碎毛边），40 米一循环。
// 预先算成一张图，每个像素只取一次样，比在着色器里现算省得多
function noiseTexture(size = 256) {
  const rnd = (() => { let v = 20; return () => ((v = (v * 16807) % 2147483647) / 2147483647); })();
  const sum = new Float32Array(size * size);
  for (const [cells, amp] of [[8, 0.5], [25, 0.32], [92, 0.18]]) {
    const g = Float32Array.from({ length: cells * cells }, rnd);
    const at = (x, y) => g[(y % cells) * cells + (x % cells)];
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const u = x / size * cells, v = y / size * cells, i = Math.floor(u), j = Math.floor(v);
      let a = u - i, b = v - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b);
      sum[y * size + x] += amp * ((at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b);
    }
  }
  const t = new THREE.DataTexture(Uint8Array.from(sum, (v) => Math.round(v * 255)), size, size, THREE.RedFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

const shared = {
  uInkNoise: { value: null },
  uInkC: { value: Array.from({ length: MAX }, () => new THREE.Vector4(0, 0, -99, 0)) }, // x, z, 半径, 脚下高度
  uInkN: { value: 0 },
  uInkOn: { value: 1 },              // 全书复色之后关掉，不再占性能
  uInkFar: { value: 0 },             // 远山与天幕：随补好的人数慢慢回色
  uInkTint: { value: new THREE.Color(1, 1, 1) },
  uInkLift: { value: 0.2 },         // 淡墨提亮多少（夜里少提一些）
  uInkCam: { value: new THREE.Matrix4() },
};

const varyings = /* glsl */ `
  varying vec3 vInkW;`;

const fragHead = /* glsl */ `
  uniform vec4 uInkC[${MAX}];
  uniform int uInkN;
  uniform float uInkOn, uInkFar, uInkKeep, uInkLift;
  uniform vec3 uInkTint;
  uniform sampler2D uInkNoise;
  varying vec3 vInkW;
  vec3 inkWash(vec3 col) {
    // 离最近的色圈边缘有多远（正数在圈内）。前后方向压缩一半，斜俯视的镜头里看起来才是圆的
    float s = -99.0, r = 1.0;
    for (int i = 0; i < ${MAX}; i++) {
      if (i >= uInkN) break;
      vec4 c = uInkC[i];
      vec2 d = vInkW.xz - c.xy;
      d.y *= 0.5;
      float v = c.z - length(d) - max(0.0, vInkW.y - c.w) * 0.35; // 颜色从脚下往上爬
      if (v > s) { s = v; r = c.z; }
    }
    float amt = step(0.0, s);
    if (abs(s) < 4.6) {
      // 边缘像水彩洇开，参差不齐
      vec2 q = vInkW.xz + vec2(vInkW.y * 0.8, vInkW.y * 0.5);
      float n = texture2D(uInkNoise, q * 0.025).r;
      amt = smoothstep(-0.45, 0.45, s + (n - 0.5) * 2.0 * min(4.0, r * 0.35));
    }
    amt = mix(amt, uInkFar, smoothstep(40.0, 90.0, -vInkW.z));
    if (amt > 0.995) return col;
    // 淡墨：按眼睛看到的明暗提亮，像墨色化在宣纸上；重墨仍然是墨
    float l = sqrt(max(0.0, dot(col, vec3(0.2126, 0.7152, 0.0722))));
    l = l * (1.0 + uInkLift * smoothstep(0.12, 0.5, l) * (1.0 - smoothstep(0.55, 1.05, l)));
    vec3 ink = l * l * uInkTint;
    ink = mix(ink, col, 0.08);                                        // 还剩一点点旧颜色
    vec3 outc = mix(ink, col, amt);
    return outc * (1.0 - 0.16 * amt * (1.0 - amt) * 4.0);             // 颜料在边上积得深一些
  }`;

let installed = false;

// 给一个编译中的材质接上共用的数据
export function wireInk(sh) {
  if (!installed) return;
  Object.assign(sh.uniforms, shared);
  if (!sh.uniforms.uInkKeep) sh.uniforms.uInkKeep = { value: 0 };
}

export function installInk() {
  if (installed) return;
  installed = true;
  shared.uInkNoise.value = noiseTexture();
  const C = THREE.ShaderChunk;
  C.fog_pars_vertex += `\n  uniform mat4 uInkCam;${varyings}`;
  C.fog_vertex += '\n  vInkW = (uInkCam * mvPosition).xyz;';
  C.fog_pars_fragment += fragHead;
  C.fog_fragment = `if (uInkOn > 0.5 && uInkKeep < 0.5) gl_FragColor.rgb = inkWash(gl_FragColor.rgb);\n${C.fog_fragment}`;
  THREE.Material.prototype.onBeforeCompile = function (sh) { wireInk(sh); };
}

export const inkUniforms = shared;

// 各卷淡墨的冷暖（乘在灰度上）：春是素纸，夏带一点水气的青，秋偏赭，冬是冷雪
const WASH = {
  1: [1.03, 0.96, 0.80],
  2: [0.98, 0.98, 0.84],
  3: [1.06, 0.95, 0.76],
  4: [0.90, 0.95, 1.00],
};
const KIND = {
  spot: { R: 4, dur: 2.2 },                   // 颜料、灯火：脚边一小圈
  person: { R: 14, dur: 5 },                  // 补好一个画中人
  whole: { R: 420, dur: 9, whole: true },     // 这一卷的最后一笔：整本书
};

// 卷一的色源：颜料、画中人、父亲（他画下最后一笔）
export function volumeOneSources(items) {
  const kinds = { pigment: 'spot', npc: 'person', father: 'whole' };
  return items.filter((it) => kinds[it.kind]).map((it) => ({
    kind: kinds[it.kind], x: it.x, y: it.y, z: it.z,
    on: it.kind === 'father' ? () => it.anim.row === 1 : () => it.done,
  }));
}

export class Ink {
  // vol：第几卷，决定淡墨的冷暖
  constructor(camera, vol = 1) {
    // 色源 { kind: 'spot' | 'person' | 'whole', x, y, z, on(), R?, follow?() }。
    // 该不该有颜色只看 on()，而 on() 只看进度，所以旧存档读进来也对；follow 让色圈跟着东西走（卷四手里的灯）
    this.sources = [];
    this.circles = new Map(); // 色源 → { x, y, z, R, dur, t }
    this.far = 0;
    this.time = 0;
    this.wash = WASH[vol] ?? WASH[1];
    shared.uInkCam.value = camera.matrixWorld;
  }

  // instant：读档时直接铺满，不再演一遍
  sync(instant = false) {
    for (const s of this.sources) {
      if (this.circles.has(s) || !s.on()) continue;
      const k = KIND[s.kind];
      this.circles.set(s, { x: s.x, y: s.y, z: s.z, t: 0, person: s.kind === 'person', ...k, R: s.R ?? k.R });
    }
    if (!instant) return;
    for (const c of this.circles.values()) c.t = c.dur;
    this.far = this.farTarget();
  }

  farTarget() {
    const all = [...this.circles.values()];
    if (all.some((c) => c.whole)) return 1;
    return Math.min(0.6, all.filter((c) => c.person).length * 0.1);
  }

  // reach：离旅人多远以内的色圈才参与计算；开场镜头飞得远，要放宽
  update(dt, player, reach = 30) {
    this.time += dt;
    this.sync();
    const list = [];
    let whole = false;
    for (const [s, c] of this.circles) {
      c.t = Math.min(c.dur, c.t + dt);
      const k = c.t / c.dur;
      if (s.follow) { const p = s.follow(); c.x = p.x; c.y = p.y; c.z = p.z; }
      // 画中人：先快后慢地洇开；整本书：由慢到快，一口气铺到海平线
      c.r = c.whole ? c.R * (0.05 * k + 0.95 * k * k * k) : c.R * (1 - Math.pow(1 - k, 3));
      if (s.follow) c.r += Math.sin(this.time * 1.7) * 0.12; // 灯火轻轻地晃
      if (c.whole && k >= 1) whole = true;
      c.near = c.r - Math.hypot(c.x - player.x, (c.z - player.z) * 0.5);
      if (c.near > -reach) list.push(c);
    }
    // 整个落在大圈里的小圈（多半是颜料）不用再算一遍
    for (let i = list.length - 1; i >= 0; i--) {
      const c = list[i];
      if (list.some((d) => d !== c && d.r > c.r && Math.hypot(d.x - c.x, (d.z - c.z) * 0.5) + c.r < d.r)) list.splice(i, 1);
    }
    list.sort((a, b) => b.near - a.near);
    const n = Math.min(MAX, list.length);
    for (let i = 0; i < n; i++) shared.uInkC.value[i].set(list[i].x, list[i].z, list[i].r, list[i].y);
    shared.uInkN.value = n;
    this.far += (this.farTarget() - this.far) * Math.min(1, dt * 0.6);
    shared.uInkFar.value = this.far;
    shared.uInkOn.value = whole && this.far > 0.98 ? 0 : 1;
    // 淡墨也跟着天色走：夜里偏冷、黄昏偏暖，但比原来淡一半
    const L = cardUniforms.uLight.value, l = Math.max(0.05, L.r * 0.2126 + L.g * 0.7152 + L.b * 0.0722), W = this.wash;
    shared.uInkTint.value.setRGB(W[0] * (0.5 + 0.5 * L.r / l), W[1] * (0.5 + 0.5 * L.g / l), W[2] * (0.5 + 0.5 * L.b / l));
    shared.uInkLift.value = 0.2 * Math.min(1, l);
  }
}
