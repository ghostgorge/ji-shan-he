// 《山河折页》入口：渲染、镜头、开场、区段节奏、交互、天气、景深、拍照、暂停与主循环。
import * as THREE from 'three';
import { buildTerrain, buildPaths, buildPlazas, buildWater, buildLocalWater, tex } from './world.js';
import { Creatures } from './creatures.js';
import { Scenery, cardUniformsPlayer } from './scenery.js';
import { Card, cardUniforms } from './cards.js';
import { Player } from './player.js';
import { Audio } from './audio.js';
import { buildGrass } from './grass.js';
import { Interactions, DYES } from './interact.js';
import { UI } from './ui.js';
import { Festival } from './festival.js';
import { Post } from './post.js';
import { Weather, WEATHERS } from './weather.js';
import { buildWaterFx } from './waterfx.js';
import { installInk, Ink, volumeOneSources } from './ink.js';
import { NODES, PLAZAS, zoneAt, waterProximity, fbm, nearestPath, nearestMain, walkInfo, LEVEL } from './route.js';
import { VOL, GEO, WINTER, VOLUMES, openVolume, SAVE_KEY, AUTOSTART, readShelf, writeShelf, isUnlocked, markDone, cleared, volumeDone, volumeProgress } from './vol.js';
// 还没读到的卷：回到能读的最后一卷（调试时地址加 &dev=1 可以跳过）
if (!isUnlocked(VOL) && !new URLSearchParams(location.search).get('dev')) {
  let n = 1; while (n < 4 && isUnlocked(n + 1)) n++;
  openVolume(n, false);
  await new Promise(() => {});
}

const $ = (s) => document.querySelector(s);
const clamp = THREE.MathUtils.clamp;
const smooth = (a, b, v) => THREE.MathUtils.smoothstep(v, a, b);

// 标题封面：开场书页或五幅节气图，每次翻开随机一张
const VOL_COVER = { 2: 'assets/build/b4/memory/ch2_key.jpg', 3: 'assets/build/b4/memory/ch3_key.jpg', 4: 'assets/build/b4/memory/ch4_key.jpg' };
const COVERS = VOL !== 1 ? [VOL_COVER[VOL]] : ['assets/ui/key_art_book.png', ...['qingming', 'duanwu', 'qixi', 'zhongqiu', 'dongzhi'].map((n) => `assets/build/b2/concept/solar_${n}.jpg`)];
$('#cover').style.backgroundImage = `url("${VOL !== 1 ? COVERS[0] : COVERS[Math.random() < 0.4 ? 0 : 1 + Math.floor(Math.random() * 5)]}")`;

// ---------------------------------------------------------------- 渲染器
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
$('#app').appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#ece1c9');
scene.fog = new THREE.Fog(new THREE.Color('#ece1c9'), 34, 120);
const camera = new THREE.PerspectiveCamera(32, window.innerWidth / window.innerHeight, 0.5, 900);

const hemi = new THREE.HemisphereLight(0xfff3e2, 0xb8a2b4, 1.75);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffe2b4, 1.25);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 90 });
sun.shadow.bias = -0.003;
sun.shadow.normalBias = 0.12;
sun.shadow.radius = 4;
scene.add(sun, sun.target);
const post = new Post(renderer, scene, camera);
// 整页复色：每卷从一页淡墨开始，补好一个人，颜色从他脚下漫开（必须赶在第一次渲染之前装上）
installInk();
const ink = new Ink(camera, VOL);

// ---------------------------------------------------------------- 资源与世界
const textures = {
  paper: tex('assets/build/textures/paper.png'),
  dirt: tex('assets/build/textures/dirt.png'),
  gravel: tex('assets/build/textures/gravel.png'),
  stone: tex('assets/build/textures/stone.png'),
  wood: tex('assets/build/textures/wood.png'),
  moss: tex('assets/build/textures/moss.png'),
  water: tex('assets/build/textures/water.png'),
};
// 各卷的地面：卷二青石板，卷三山间土石路，卷四雪路
if (GEO === 2) textures.stone = tex('assets/build/b4/ch2/tex_bluestone.png');
if (GEO === 3) { textures.dirt = tex('assets/build/b4/ch3/tex_mountain_path.png'); textures.gravel = textures.dirt; }
if (WINTER) { textures.dirt = tex('assets/build/b4/ch4/tex_snow_path.png'); textures.moss = tex('assets/build/b4/ch4/tex_snow.png'); }
const shadowTex = tex('assets/build/fx/shadow_blob.png', false);
const meta = await (await fetch('assets/build/meta.json')).json();
if (VOL !== 1) {
  meta.b4 = await (await fetch('assets/build/b4/meta.json')).json();
  // 第五批：键名前加 b5/，与第四批放在一起查
  const b5 = await (await fetch('assets/build/b5/meta.json')).json();
  for (const [k, v] of Object.entries(b5)) meta.b4['b5/' + k] = v;
}

buildTerrain(scene, textures);
buildPaths(scene, textures);
buildPlazas(scene, textures);
const waterMat = buildWater(scene, textures);
buildLocalWater(scene, waterMat);
if (!WINTER && GEO !== 3) buildGrass(scene);
const updateWaterFx = buildWaterFx(scene);
const scenery = new Scenery(scene, meta, shadowTex);
if (GEO === 1) scenery.build();
const weather = new Weather(scene, hemi, sun, waterMat);

// 远处的薄雾与山脊层：不带纸边、随雾退远（空气透视）
async function depthLayer(path, o) {
  const t = await new THREE.TextureLoader().loadAsync(path);
  t.colorSpace = THREE.SRGBColorSpace;
  const card = new Card({
    map: t, aspect: t.image.width / t.image.height, height: o.height, x: o.x, y: o.y, z: o.z,
    edge: false, shadow: false, castShadow: false, popAt: o.popAt ?? -Infinity, tint: o.tint, flip: o.flip ?? false,
  });
  card.setOpacity(o.opacity ?? 1);
  scene.add(card.group);
  scenery.cards.push(card);
  return card;
}
const AP = 'assets/build/ap/overlays/depth/';
if (GEO === 1) {
  const layers = await Promise.all([
    depthLayer(AP + 'far_ridge.png', { x: 20, y: 8, z: -104, height: 15, tint: 0xf2f0ea }),
    depthLayer(AP + 'far_ridge.png', { x: 92, y: 8, z: -108, height: 15, tint: 0xf2f0ea, flip: true }),
    depthLayer(AP + 'forest_foothills.png', { x: 6, y: 5, z: -50, height: 8, opacity: 0.9 }),
    depthLayer(AP + 'lake_fog.png', { x: 70, y: 0.1, z: -24, height: 2.6, opacity: 0.75, popAt: Infinity }),
    depthLayer('assets/build/backdrop/mist.png', { x: 16, y: 9, z: -30, height: 2.6, opacity: 0.6 }),
  ]);
  scenery.gate(47.5, 3.6, [layers[3]]);
} else if (GEO === 2) {
  await Promise.all([
    depthLayer(AP + 'far_ridge.png', { x: 30, y: 4, z: -104, height: 12, tint: 0xf2f0ea }),
    depthLayer(AP + 'far_ridge.png', { x: 120, y: 4, z: -108, height: 12, tint: 0xf2f0ea, flip: true }),
    depthLayer('assets/build/backdrop/mist.png', { x: 60, y: 3, z: -40, height: 3, opacity: 0.5 }),
  ]);
}

// 天幕：远在镜头前方、地平线对齐视线高度的山湖 / 海天长卷（只有镜头放低时才看得到）
function skyBand(path, horizonFrac) {
  const t = tex(path, false);
  const mat = new THREE.MeshBasicMaterial({ map: t, fog: false, transparent: true, depthWrite: false, toneMapped: false });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
  mesh.renderOrder = -5;
  mesh.userData.h = horizonFrac;
  scene.add(mesh);
  return mesh;
}
const skyInland = skyBand('assets/build/backdrop/lake_mountains.png', 0.78);
const skySea = skyBand('assets/build/backdrop/sea_horizon.png', 0.54);
function updateSky() {
  const D = 520;
  const hfov = Math.atan(Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect);
  for (const m of [skyInland, skySea]) {
    const aspect = m.material.map.image ? m.material.map.image.width / m.material.map.image.height : 2.5;
    const W = 2 * D * Math.tan(hfov) * 1.35, H = W / aspect;
    m.scale.set(W, H, 1);
    m.position.set(camera.position.x, camera.position.y + (m.userData.h - 0.5) * H, camera.position.z - D);
    m.material.color.copy(cardUniforms.uLight.value);
  }
  const sea = GEO === 1 ? smooth(104, 120, player.x) : 0;
  skySea.material.opacity = sea;
  skyInland.material.opacity = 1 - sea * 0.85;
}

const start = { x: NODES[1].x - 2, z: NODES[1].z + 0.3 };
const player = new Player(scene, shadowTex, start);
const audio = new Audio();
// 脚步：声音 + 沙上的脚印、跑动时扬起的尘
const prints = [];
const PART = (() => { const t = tex('assets/build/cx/particles.png', false); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t; })();
function footprint(x, z, y, ang, row, col, size = 0.42, life = 9) {
  const t = PART.clone();
  t.repeat.set(0.25, 0.25);
  t.offset.set(col * 0.25, 1 - (row + 1) * 0.25);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, opacity: 0.75 }));
  m.rotation.set(-Math.PI / 2, 0, ang);
  m.position.set(x, y + 0.03, z);
  m.renderOrder = 1;
  scene.add(m);
  prints.push({ m, t: 0, life, rise: row === 3 ? 0.5 : 0, grow: row !== 0 });
  if (prints.length > 60) { const p = prints.shift(); scene.remove(p.m); p.m.material.map.dispose(); }
}
let stepSide = 1;
player.onStep = (s, run, scale) => {
  audio.step(s, run, scale);
  stepSide = -stepSide;
  const ang = Math.atan2(-player.facing.x, -player.facing.y);
  const ox = -player.facing.y * 0.12 * stepSide, oz = player.facing.x * 0.12 * stepSide;
  if (s === 'sand' || s === 'wetsand' || (s === 'soft' && weather.isRain)) footprint(player.x + ox, player.z + oz, player.y, ang, 0, (stepSide > 0 ? 0 : 1) + (s === 'wetsand' ? 2 : 0), 0.4, 12);
  else if (run && (s === 'soft' || s === 'gravel') && Math.random() < 0.5) footprint(player.x, player.z + 0.2, player.y + 0.1, 0, 3, Math.floor(Math.random() * 4), 0.6, 0.9);
};
function updatePrints(dt) {
  for (let i = prints.length - 1; i >= 0; i--) {
    const p = prints[i];
    p.t += dt;
    const k = p.t / p.life;
    p.m.material.opacity = 0.75 * (1 - k * k);
    if (p.rise) { p.m.rotation.x = 0; p.m.position.y += p.rise * dt; }
    if (p.grow) p.m.scale.setScalar(1 + k * 0.8);
    if (k >= 1) { scene.remove(p.m); p.m.material.map.dispose(); prints.splice(i, 1); }
  }
  // 细雨：脚边的地面上不时漾开一圈涟漪
  if (weather.isRain && game.started && Math.random() < dt * 5) {
    const a = Math.random() * 6.28, d = 1 + Math.random() * 5;
    const x = player.x + Math.cos(a) * d, z = player.z + Math.sin(a) * d * 0.7;
    const w = walkInfo(x, z);
    if (w) footprint(x, z, w.y, 0, 2, Math.floor(Math.random() * 4), 0.8, 1.6);
  }
}

// ---------------------------------------------------------------- 状态、界面、交互
const state = {
  pigments: new Set(), gifts: new Set(), memories: new Set(), sounds: new Set(), helped: new Set(), painted: 0, cheer: false,
  folds: new Set(), shadows: new Set(), lanterns: 0, dyes: new Set(['ochre']), dye: 'ochre',
  rubs: new Set(), leaves: new Set(), notes: new Set(), seen: new Set(), lore: new Set(), paintedIds: new Set(),
  fair: new Set(), riddles: new Set(), items: new Set(), letters: new Set(), lattices: new Set(), flags: new Set(),
};
for (const id of readShelf().dyes || []) state.dyes.add(id); // 别的卷得到的斗篷染色，这一卷也能换
const SET_KEYS = ['pigments', 'gifts', 'memories', 'sounds', 'helped', 'folds', 'shadows', 'dyes', 'rubs', 'leaves', 'notes', 'seen', 'lore', 'paintedIds', 'fair', 'riddles', 'items', 'letters', 'lattices', 'flags'];
function readSave() { try { return JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); } catch { return null; } }
function buildSave() {
  const s = { v: 1, painted: state.painted, lanterns: state.lanterns, dye: state.dye, maxX: game.maxX, pos: [player.x, player.z] };
  for (const k of SET_KEYS) s[k] = [...state[k]];
  return s;
}
// 手动存档：每卷三个存档位（自动存档照旧每 5 秒一次）
const slotKey = (i) => `${SAVE_KEY}.slot${i}`;
function readSlot(i) { try { return JSON.parse(localStorage.getItem(slotKey(i)) || 'null'); } catch { return null; } }
function writeSave() {
  if (!game.started || !player.enabled) return;
  const s = buildSave();
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(s)); } catch { /* 存储不可用时不存档 */ }
  // 风物志跨卷共用
  const shelf = readShelf();
  shelf.lore = [...new Set([...(shelf.lore || []), ...state.lore])];
  shelf.dyes = [...new Set([...(shelf.dyes || []), ...state.dyes])]; // 斗篷染色四卷共用
  writeShelf(shelf);
}
function loadSave(s) {
  for (const k of SET_KEYS) if (s[k]) state[k] = new Set(s[k]);
  for (const id of readShelf().lore || []) state.lore.add(id);
  for (const id of readShelf().dyes || []) state.dyes.add(id);
  state.painted = s.painted || 0; state.lanterns = s.lanterns || 0; state.dye = s.dye || 'ochre';
  game.maxX = s.maxX ?? game.maxX;
  if (VOL === 1) inter.restoreFrom(state);
  festival?.restore();
  volume?.restore?.(state);
  ink.sync(true);
  if (state.dye !== 'ochre') player.setDye(DYES.find((d) => d.id === state.dye)?.color);
  if (s.pos) {
    const w = walkInfo(s.pos[0], s.pos[1]);
    if (w) { player.x = s.pos[0]; player.z = s.pos[1]; player.y = w.y; game.revealX = player.x + 26; }
  }
  ui.refreshJournal();
}
const game = {
  started: false, controlAt: Infinity, t: 0, opening: 0, zone: null, terrace: false, finShown: false, maxX: start.x,
  revealX: -40, hintHidden: false, paused: false, modal: false, photo: false, camSpeed: 1, sitT: 0,
};
const keys = new Set();

let volume = null; // 卷二～卷四的内容模块（见 volumes/）
const ui = new UI(state, {
  onPause(p, src) {
    if (src === 'menu') game.paused = p; else game.modal = p;
    audio.pause(game.paused || game.modal);
    document.body.classList.toggle('paused', game.paused || game.modal);
    if (game.paused || game.modal) { keys.clear(); writeSave(); }
  },
  onRestart() { try { localStorage.removeItem(SAVE_KEY); } catch { /* 忽略 */ } location.reload(); },
  hasSave: () => !!readSave(),
  volumes: () => VOLUMES,
  currentVolume: () => VOL,
  isUnlocked: (n) => isUnlocked(n),
  volumeProgress: (n) => volumeProgress(n),
  volumeDone: (n) => volumeDone(n),
  cleared: () => cleared(),
  onOpenVolume(n) { writeSave(); openVolume(n, true); },
  saveSlots: () => [0, 1, 2].map((i) => readSlot(i)?.meta ?? null),
  saveSlot(i) {
    if (!game.started) return false;
    const s = buildSave();
    const chapters = ui.chapters(), done = ui.chapterDone();
    s.meta = { t: Date.now(), zone: zoneAt(player.x).name.replace(/\s/g, ''), helped: chapters.filter(done).length, total: chapters.length, vol: VOL };
    try { localStorage.setItem(slotKey(i), JSON.stringify(s)); writeSave(); return true; } catch { return false; }
  },
  loadSlot(i) {
    const s = readSlot(i);
    if (!s) return;
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(s)); } catch { return; }
    openVolume(VOL, true); // 重新翻开这一卷，从存档的位置接着走
  },
  saveNow() { writeSave(); },
  titleInfo: () => (VOL === 1 ? null : volume?.title),
  onStart(cont) {
    if (cont) { const s = readSave(); if (s) loadSave(s); }
    beginOpening();
  },
  onBookOpen() { audio.start(); audio.setVolumes(ui.settings); audio.page(); },
  onSettings(s) {
    audio.setVolumes(s);
    game.camSpeed = s.camSpeed;
    weather.set(s.weather);
    audio.setWeather(weather.key);
    post.setLevel(s.dof);
    applyShadows(s.shadow);
  },
  onTeleport: (z) => teleport(z),
  reachedX: () => game.maxX,
  zoneLeft: (id) => inter.items.filter((i) => (i.kind === 'custom' ? !!i.left?.() : !i.done) && i.kind !== 'lantern' && zoneAt(i.x).id === id).length,
  onDye(id) { player.setDye(DYES.find((d) => d.id === id).color); },
  weatherName: () => WEATHERS[weather.key].name,
});

function applyShadows(level) {
  const on = level > 0;
  const size = level === 2 ? 2048 : 1024;
  const type = level === 2 ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
  if (renderer.shadowMap.enabled === on && sun.shadow.mapSize.x === size && renderer.shadowMap.type === type) return;
  renderer.shadowMap.enabled = on;
  renderer.shadowMap.type = type;
  sun.shadow.mapSize.set(size, size);
  sun.shadow.map?.dispose(); sun.shadow.map = null;
  scene.traverse((o) => { if (o.material) [].concat(o.material).forEach((m) => { m.needsUpdate = true; }); });
}

const inter = new Interactions({
  scene, player, audio, ui, shadowTex, state, wall: scenery.wall, meta, bridges: scenery.bridges,
  onEnding() { markDone(1); ui.ending('lamp'); },
});
if (VOL === 1) inter.build(); else inter.buildBase();
// 庙会：卷一的海边；卷四是除夕的海边（冬天的庙会）
const festival = GEO === 1 ? new Festival({ scene, scenery, inter, audio, ui, state, player, shadowTex }) : null;
festival?.build();
const creatures = new Creatures(scene, shadowTex);
if (VOL === 1) { creatures.build(); inter.creatures = creatures; }
// 卷二～卷四：各卷自己的内容（画中人、收集、小游戏、终章）
volume = VOL === 1 ? null : await (await import(`./volumes/v${VOL}.js`)).build({
  scene, scenery, inter, ui, state, audio, player, shadowTex, weather, meta, textures, festival, camera, depthLayer,
});
if (volume) ui.vol = volume.ui;
ink.sources = volume ? volume.ink : volumeOneSources(inter.items);
if (volume?.title) ui.buildTitle();
setInterval(writeSave, 5000);
weather.set(ui.settings.weather, true);

// ---------------------------------------------------------------- 输入
const KEYMAP = { KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right' };
addEventListener('keydown', (e) => {
  if (KEYMAP[e.code] || e.code.startsWith('Shift') || e.code === 'Space' || e.code === 'Tab') e.preventDefault();
  if (!game.started) {
    // 开始界面：任意键翻开封面；翻开后回车 = 翻开新的一卷
    if (!$('#title').classList.contains('open')) ui.openTitleBook();
    else if (e.code === 'Enter' && $('#pause').classList.contains('show') === false) ui.hooks.onStart(false);
    return;
  }
  if (game.photo) {
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') ui.setFrame(ui.photoFrame - 1);
    if (e.code === 'ArrowRight' || e.code === 'KeyD') ui.setFrame(ui.photoFrame + 1);
    if (e.code === 'Space' || e.code === 'Enter') savePhoto();
    if (e.code === 'KeyP' || e.code === 'Escape') setPhoto(false);
    return;
  }
  if (e.code === 'Escape' || e.code === 'Tab') { ui.togglePause(); return; }
  if (game.modal === true && ui.modal === 'memory' && (e.code === 'KeyE' || e.code === 'Space' || e.code === 'Enter')) { ui.closeMemory(); return; }
  if (game.paused || game.modal) return;
  keys.add(e.code);
  if (e.repeat) return;
  if (!player.enabled) return;
  if (e.code === 'KeyE') inter.interact();
  if (e.code === 'KeyF') inter.whistle();
  if (e.code === 'KeyQ') inter.hum();
  if (e.code === 'KeyP') setPhoto(true);
  const digit = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5'].indexOf(e.code);
  if (digit >= 0) inter.gesture(digit);
  if (e.code === 'Backquote') $('#hud').classList.toggle('show');
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => { keys.clear(); if (game.started && !game.paused && !game.modal && !game.photo) ui.togglePause(true); });

function readInput() {
  let x = 0, z = 0;
  for (const k of keys) {
    const m = KEYMAP[k];
    if (m === 'up') z -= 1; else if (m === 'down') z += 1; else if (m === 'left') x -= 1; else if (m === 'right') x += 1;
  }
  player.input.x = clamp(x, -1, 1);
  player.input.z = clamp(z, -1, 1);
  player.input.run = keys.has('ShiftLeft') || keys.has('ShiftRight');
}

// ---------------------------------------------------------------- 拍照
function setPhoto(on) {
  game.photo = on;
  keys.clear();
  ui.photo(on);
}
function savePhoto() {
  post.render();
  const src = renderer.domElement;
  const ch = src.height, cw = Math.round(ch * 9 / 16), sx = Math.round((src.width - cw) / 2);
  const out = document.createElement('canvas');
  out.width = cw; out.height = ch;
  const g = out.getContext('2d');
  g.drawImage(src, sx, 0, cw, ch, 0, 0, cw, ch);
  const paper = new Image(), frame = new Image();
  paper.src = 'assets/build/textures/paper.png';
  frame.src = 'assets/build/b2/ui/photo_frames.png';
  Promise.all([paper.decode(), frame.decode()]).then(() => {
    g.globalCompositeOperation = 'multiply';
    g.globalAlpha = 0.35;
    g.fillStyle = g.createPattern(paper, 'repeat');
    g.fillRect(0, 0, cw, ch);
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = 1;
    const fw = frame.width / 2, fh = frame.height / 2, i = ui.photoFrame;
    g.drawImage(frame, (i % 2) * fw, Math.floor(i / 2) * fh, fw, fh, 0, 0, cw, ch);
    // 朱印
    const s = Math.round(cw * 0.11);
    g.fillStyle = 'rgba(176,68,44,0.88)';
    g.fillRect(cw - s * 1.6, ch - s * 2.2, s, s * 1.3);
    g.fillStyle = '#fbf3e2';
    g.font = `${Math.round(s * 0.42)}px KaiTi, STKaiti, serif`;
    g.textAlign = 'center';
    g.fillText('山河', cw - s * 1.1, ch - s * 1.62);
    g.fillText('折页', cw - s * 1.1, ch - s * 1.08);
    out.toBlob((b) => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(b);
      const d = new Date();
      a.download = `寄山河-${zoneAt(player.x).name.replace(/\s|·/g, '')}-${d.getMonth() + 1}${d.getDate()}-${d.getHours()}${d.getMinutes()}${d.getSeconds()}.png`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    });
    ui.flash();
    audio.page();
  });
}

// ---------------------------------------------------------------- 翻回书页
function teleport(zone) {
  ui.flip();
  audio.page();
  setTimeout(() => {
    const x = zone.id === 'forest' ? start.x : zone.x0 + 2.5;
    const n = nearestMain(x, 0);
    player.x = n.px; player.z = n.pz;
    player.y = walkInfo(player.x, player.z)?.y ?? player.y;
    player.vx = player.vz = 0;
    player.action = null;
    game.revealX = Math.max(game.revealX, player.x + 26);
    const t = cameraTarget();
    cam.pos.copy(t.pos); cam.look.copy(t.look); cam.vel.set(0, 0, 0); cam.lookVel.set(0, 0, 0);
    game.zone = null;
  }, 450);
}

// ---------------------------------------------------------------- 镜头
// [x, 俯角, 距离]：松林收拢、湖岸打开、露台压低把海平线留作收尾
const CAM_KEYS = LEVEL.cam ?? [
  [-99, 33, 18.5], [26, 33, 18.5], [36, 30, 19.5], [50, 26, 21.5], [88, 27, 21],
  [100, 30, 19.5], [114, 26, 21], [121, 11, 27], [130, 12, 26], [138, 18, 24], [170, 20, 24],
];
function camParams(x) {
  for (let i = 0; i < CAM_KEYS.length - 1; i++) {
    const [x0, p0, d0] = CAM_KEYS[i], [x1, p1, d1] = CAM_KEYS[i + 1];
    if (x < x1) { const t = smooth(x0, x1, x); return { pitch: p0 + (p1 - p0) * t, dist: d0 + (d1 - d0) * t }; }
  }
  const l = CAM_KEYS[CAM_KEYS.length - 1];
  return { pitch: l[1], dist: l[2] };
}
const cam = { pos: new THREE.Vector3(), vel: new THREE.Vector3(), look: new THREE.Vector3(), lookVel: new THREE.Vector3() };
function springTo(cur, vel, target, omega, dt) {
  const x = cur.clone().sub(target);
  const exp = Math.exp(-omega * dt);
  const tmp = vel.clone().add(x.clone().multiplyScalar(omega)).multiplyScalar(dt);
  vel.sub(tmp.clone().multiplyScalar(omega)).multiplyScalar(exp);
  cur.copy(target.clone().add(x.add(tmp).multiplyScalar(exp)));
}
function cameraTarget() {
  const p = camParams(player.x);
  // 坐下歇久了：镜头慢慢放低、拉远，像一幅全景插页
  const v = smooth(1.2, 5, game.sitT);
  const pitchDeg = p.pitch + (10 - p.pitch) * v * (p.pitch > 10 ? 1 : 0);
  const dist = p.dist * (1 + v * 0.55);
  const pitch = THREE.MathUtils.degToRad(pitchDeg);
  const look = new THREE.Vector3(
    player.x + clamp(player.vx * 0.45, -1.6, 1.6),
    player.y + 0.8 + v * 1.5,
    player.z + clamp(player.vz * 0.3, -1, 1) - (game.terrace ? 3 : 0) - v * 4,
  );
  const pos = look.clone().add(new THREE.Vector3(0, Math.sin(pitch) * dist, Math.cos(pitch) * dist));
  return { look, pos };
}

// ---------------------------------------------------------------- 节奏
function showZone(z) {
  const el = $('#zone-title');
  el.querySelector('.name').textContent = z.name.replace(/\s/g, '');
  el.classList.add('show');
  clearTimeout(showZone.t);
  showZone.t = setTimeout(() => el.classList.remove('show'), 4200);
}
function beginOpening() {
  if (!game.ready || game.started) return;
  game.started = true;
  audio.start();
  audio.setVolumes(ui.settings);
  audio.setWeather(weather.key);
  $('#title').classList.add('hide');
  ui.quest();
  game.opening = 0.0001;
  game.controlAt = 2.6;
  setTimeout(() => ui.toast(`今日书页：${WEATHERS[weather.key].name}`), 3200);
}
const OPEN_DUR = 3.6;
function openingCamera(t) {
  const e = 1 - Math.pow(1 - smooth(0, 1, t / OPEN_DUR), 3);
  const target = cameraTarget();
  const from = new THREE.Vector3(player.x + 46, player.y + 46, player.z + 30);
  const fromLook = new THREE.Vector3(player.x + 30, player.y, player.z - 6);
  cam.pos.lerpVectors(from, target.pos, e);
  cam.look.lerpVectors(fromLook, target.look, e);
  game.revealX = -40 + (player.x + 26 + 40) * smooth(0.05, 0.85, t / OPEN_DUR);
}

// ---------------------------------------------------------------- 主循环
const size = new THREE.Vector2();
const clock = new THREE.Clock();
let fpsAcc = 0, fpsN = 0, fps = 0;

function frame() {
  const dt = Math.min(clock.getDelta(), 1 / 20);
  if (game.paused || game.modal || game.photo) {
    if (game.photo) { cardUniforms.uTime.value += dt; weather.update(dt, game.t += dt, player, scene); }
    // 对话、往事盖在画面上时，颜色照样往外漫（菜单里才停）
    if (!game.paused && !game.photo) ink.update(dt, player);
    updateSky();
    post.render();
  } else tick(dt);
  requestAnimationFrame(frame);
}
window.__step = (n = 1, dt = 1 / 60) => { for (let i = 0; i < n; i++) if (!game.paused && !game.modal) tick(dt); clock.getDelta(); };

function tick(dt) {
  game.t += dt;
  renderer.getDrawingBufferSize(size);

  const gust = Math.max(0, fbm(game.t * 0.11, 3.7) - 0.45) * 2.6;
  const wind = (0.45 + 0.25 * Math.sin(game.t * 0.21) + gust) * (weather.isRain ? 1.3 : 1) + inter.windBoost;
  cardUniforms.uWind.value = wind;
  cardUniforms.uTime.value = game.t;
  waterMat.uniforms.uTime.value = game.t;
  updateWaterFx(game.t);

  readInput();
  if (game.started && game.opening > game.controlAt && !player.enabled && !inter.father.busy) player.enabled = true;
  player.update(dt);
  game.maxX = Math.max(game.maxX, player.x);
  game.sitT = player.sitting ? game.sitT + dt : 0;
  // 久立不动：先在右上角露出主线书签，再过一会儿自己坐下歇歇（手势 5）
  const busy = player.action || keys.size || !player.enabled || inter.father.busy || game.opening < OPEN_DUR;
  game.idleT = busy || player.speed > 0.2 ? 0 : (game.idleT || 0) + dt;
  if (player.speed > 0.8) ui.questIdle(false);
  else if (game.idleT > 3.5) ui.questIdle(true);
  if (game.idleT > 12) { inter.gesture(4); game.idleT = 0; }
  if (!game.hintHidden && player.enabled) {
    $('#hint').classList.add('show');
    if (player.speed > 0.5) game.hintTimer = (game.hintTimer || 0) + dt;
    if (game.hintTimer > 6) { $('#hint').classList.remove('show'); game.hintHidden = true; }
  }

  if (game.opening > 0 && game.opening < OPEN_DUR) {
    game.opening += dt;
    openingCamera(game.opening);
    cam.vel.set(0, 0, 0); cam.lookVel.set(0, 0, 0);
  } else {
    if (game.opening >= OPEN_DUR) game.opening += dt;
    const tgt = cameraTarget();
    const slow = game.sitT > 0 ? 0.35 : 1;
    springTo(cam.pos, cam.vel, tgt.pos, 3.2 * game.camSpeed * slow, dt);
    springTo(cam.look, cam.lookVel, tgt.look, 3.8 * game.camSpeed * slow, dt);
    if (game.started) game.revealX = Math.max(game.revealX, player.x + 26);
  }
  if (!game.started) openingCamera(0);
  camera.position.copy(cam.pos);
  camera.lookAt(cam.look);

  weather.update(dt, game.t, player, scene);
  const so = weather.sunOffset || new THREE.Vector3(-16, 26, 14);
  sun.position.set(player.x + so.x, player.y + so.y, player.z + so.z);
  sun.target.position.set(player.x, player.y, player.z - 4);
  updateSky();

  const ps = cardUniformsPlayer(player, camera, size);
  cardUniforms.uPlayerScreen.value.set(ps.x, ps.y);
  const comp = scenery.companion?.();
  if (comp) { const cs = cardUniformsPlayer(comp, camera, size); cardUniforms.uCompanionScreen.value.set(cs.x, cs.y); } else cardUniforms.uCompanionScreen.value.set(-999, -999);
  const sc = size.y / 1080;
  cardUniforms.uFadeRadius.value.set(70 * sc, 170 * sc);
  post.setFocus(ps.y / size.y - 0.02, game.sitT > 1 ? 0.32 : 0.24);

  scenery.update(dt, player, game.revealX, camera, size);
  if (game.started) inter.update(dt, camera, size);
  inter.updateMinis(dt);
  festival?.update(dt);
  volume?.update(dt);
  if (VOL === 1) creatures.update(dt, player, weather);
  ink.update(dt, player, game.opening < OPEN_DUR + 1 ? 200 : 30);
  updatePrints(dt);

  const zone = zoneAt(player.x);
  if (player.enabled && zone !== game.zone) { game.zone = zone; showZone(zone); }
  const terrace = PLAZAS.find((p) => p.name === 'terrace');
  game.terrace = !!terrace && Math.hypot(player.x - terrace.x, player.z - terrace.z) < terrace.r + 0.3;
  // 终点：不是“完”，而是一处可以回头继续收集的地方
  if (player.x > 169.5 && !game.finShown && player.enabled && !volume?.ownFin) { game.finShown = true; ui.ending('fin'); }
  if (player.x < 162) game.finShown = false;

  if (audio.ready) {
    game.proxT = (game.proxT || 0) - dt;
    if (game.proxT <= 0) { game.prox = waterProximity(player.x, player.z); game.proxT = 0.25; }
    audio.update(dt, game.prox, zone.id, wind, game.terrace || game.sitT > 2);
  }

  post.render();

  fpsAcc += dt; fpsN++;
  if (fpsAcc > 0.5) { fps = fpsN / fpsAcc; fpsAcc = 0; fpsN = 0; }
  if ($('#hud').classList.contains('show')) {
    $('#hud').textContent = `fps ${fps.toFixed(0)}\npos ${player.x.toFixed(1)}, ${player.y.toFixed(2)}, ${player.z.toFixed(1)}\n` +
      `anim ${player.animKey} ${player.dir} f${player.frame}\nweather ${weather.key}\nzone ${zone.id}`;
  }
}

addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  post.resize();
});

// 调试：?x=80 直接跳到路线上某处；?w=night 指定天气
const qs = new URLSearchParams(location.search);
if (qs.get('w')) { weather.set(qs.get('w'), true); }
if (qs.get('x')) {
  const n = nearestMain(parseFloat(qs.get('x')), 0);
  player.x = n.px; player.z = n.pz;
  player.y = walkInfo(player.x, player.z)?.y ?? player.y;
  game.revealX = player.x + 26;
  game.maxX = player.x;
  player.update(0);
}

openingCamera(0);
game.ready = true;
$('#title').classList.add('ready');
// 从书架翻开另一卷：直接进入（有存档就接着走）
if (AUTOSTART) { const s = readSave(); ui.hooks.onStart(!!s); }
window.__game = { game, player, scenery, camera, keys, scene, renderer, inter, state, ui, weather, post, festival, audio, volume, ink };
frame();
