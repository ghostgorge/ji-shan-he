// 旅人：八向移动、起步/收步、急转身换重心、上下台阶专用帧、点染/召风等动作、脚步事件。
import * as THREE from 'three';
import { makeCardMaterial } from './cards.js';
import { walkInfo, constrain, laneDir } from './route.js';
import { tex } from './world.js';
import { WINTER } from './vol.js';

const WALK = 2.2, RUN = 4.6;
const ACCEL_T = 0.085, RUN_ACCEL_T = 0.16, STOP_T = 0.1;
const TURN_RATE = Math.PI * 4; // 720°/s
const CELL = { w: 224, h: 256, base: 248, charH: 222 };
const CHAR_HEIGHT = 1.3;

const DIRS = ['down', 'downright', 'right', 'upright', 'up'];
const DIR_ROW = { down: 0, downright: 1, right: 2, upright: 3, up: 4 };
const ROW = { idle: 0, walk: 1, run: 2, special: 3 };
const SPECIAL = { start: 0, brake: 1, turn: 2, stepUp: 3 };

export class Player {
  constructor(scene, shadowTex, start) {
    this.x = start.x; this.z = start.z;
    const info = walkInfo(this.x, this.z);
    this.y = info ? info.y : 0;
    this.vx = 0; this.vz = 0;
    this.facing = new THREE.Vector2(0.6, 0.8).normalize();
    this.state = 'idle';
    this.phase = 0;
    this.idleT = 0; this.stopT = 0; this.turnT = 0; this.startT = 0; this.brakeT = 0;
    this.lastFrame = -1; this.lastKey = '';
    this.surface = info ? info.surface : 'soft';
    this.onStep = null;
    this.input = { x: 0, z: 0, run: false };
    this.enabled = false;
    this.squash = 0; this.lean = 0;
    this.action = null; // { name, t, dur, onDone, onHit, hit }
    this.stair = null;

    const load = (name, rows) => {
      const t = tex(`assets/build/character/${name}.png`, false);
      t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
      const d = t.clone();
      d.repeat.set(0.25, 1 / rows);
      return { tex: t, depth: d, rows };
    };
    this.sheets = {};
    for (const d of DIRS) this.sheets[d] = load(`traveler_${d}`, 4);
    this.sheets.stairs = load('traveler_stairs', 2);
    this.sheets.paint = load('traveler_paint', 5);
    this.sheets.whistle = load('traveler_whistle', 5);
    this.sheets.fold = load('traveler_fold', 5);
    this.sheets.hum = load('traveler_hum', 5);
    this.sheets.gesture = load('traveler_gestures', 6); // 作揖 / 招手 / 拍手 / 指向 / 坐下 / 放河灯（右下方向）
    // 卷二：坐在小船上摇橹（朝右 / 朝右上 / 停桨 / 伸手）；卷四：冬装（右下走 / 右上走 / 待机 / 提灯走）
    this.sheets.row = load('traveler_row', 4);
    if (WINTER) this.sheets.winter = load('traveler_winter', 4);
    this.boat = false;
    this.lantern = false;

    const h = CHAR_HEIGHT * CELL.h / CELL.charH, w = h * CELL.w / CELL.h;
    this.mat = makeCardMaterial(this.sheets.downright.tex, { height: h, keep: true });
    const geo = new THREE.PlaneGeometry(w, h);
    geo.translate(0, h / 2 - (CELL.h - CELL.base) / CELL.h * h, 0);
    this.mesh = new THREE.Mesh(geo, this.mat);
    // 人物在纸片布景之后再画：正常的遮挡仍由深度决定，淡出中的遮挡物（不写深度）不会盖住人物
    this.mesh.renderOrder = 2;
    this.depthMat = new THREE.MeshBasicMaterial({
      map: this.sheets.downright.depth, alphaTest: 0.5, side: THREE.DoubleSide, colorWrite: false, depthWrite: false,
    });
    this.caster = new THREE.Mesh(geo, this.depthMat);
    this.caster.castShadow = true;
    this.group = new THREE.Group();
    this.group.add(this.mesh, this.caster);
    const sh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.95, 0.42),
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.6, color: 0x705868 }),
    );
    sh.rotation.x = -Math.PI / 2;
    sh.renderOrder = 1;
    this.blob = sh;
    scene.add(sh, this.group);
    this.sync();
  }

  get speed() { return Math.hypot(this.vx, this.vz); }

  // 播放动作（点染、召风）。hitAt：动作进行到该比例时触发 onHit
  // row：手势图集的行；hold：播到最后一帧后保持，直到玩家移动（坐下）；loops：循环次数（哼唱）
  playAction(name, { dur = 0.75, hitAt = 0.55, onHit, onDone, face, row, hold = false, loops = 1 } = {}) {
    if (this.action) return false;
    if (face) {
      const dx = face.x - this.x, dz = face.z - this.z;
      const l = Math.hypot(dx, dz);
      if (l > 0.01) this.facing.set(dx / l, dz / l);
    }
    this.action = { name, t: 0, dur, hitAt, onHit, onDone, hit: false, row, hold, loops };
    return true;
  }

  // 斗篷染色（color 为 null 时恢复赭金原色）
  setDye(color) {
    this.mat.uniforms.uDyeOn.value = color ? 1 : 0;
    if (color) this.mat.uniforms.uDye.value.set(color);
  }

  get sitting() { return this.action?.hold && this.action.t >= this.action.dur; }

  update(dt) {
    let inp = this.enabled ? this.input : { x: 0, z: 0, run: false };
    if (this.action) {
      const a = this.action;
      a.t += dt;
      if (!a.hit && a.t >= a.dur * a.hitAt) { a.hit = true; a.onHit?.(); }
      const moving = Math.hypot(inp.x, inp.z) > 0;
      const total = a.dur * a.loops;
      if (a.hold && a.t >= a.dur && !moving) { inp = { x: 0, z: 0, run: false }; }
      else if (a.t >= total || (moving && (a.hold || a.t > total * 0.7))) {
        if (!a.hit) { a.hit = true; a.onHit?.(); }
        this.action = null; a.onDone?.();
      } else inp = { x: 0, z: 0, run: false };
    }
    let ix = inp.x, iz = inp.z;
    // 摇船：顺着河道走——方向键大致朝前就往下游，朝后就往上游，转弯时自动贴着河道
    if (this.boat && (ix || iz)) {
      const d = laneDir(this.x, this.z);
      if (d) {
        const l0 = Math.hypot(ix, iz), dot = (ix * d.x + iz * d.z) / l0;
        if (Math.abs(dot) > 0.4) this.laneSign = Math.sign(dot);
        // 方向键横着河道时：那边有码头就靠过去，没有就顺着刚才的方向继续摇
        const probe = walkInfo(this.x + (ix / l0) * 1.3, this.z + (iz / l0) * 1.3, this.y);
        const toDock = Math.abs(dot) <= 0.4 && probe && probe.type !== 'boat' && Math.abs(probe.y - this.y) < 1.0;
        if (!toDock) { const sg = this.laneSign ?? 1; ix = d.x * sg; iz = d.z * sg; }
      }
    }
    const il = Math.hypot(ix, iz);
    if (il > 0) { ix /= il; iz /= il; }
    const moving = il > 0;
    const maxS = inp.run ? RUN : WALK;

    if (moving) {
      const want = Math.atan2(iz, ix), cur = Math.atan2(this.facing.y, this.facing.x);
      const diff = Math.atan2(Math.sin(want - cur), Math.cos(want - cur));
      if (Math.abs(diff) > (Math.PI * 2) / 3 && this.speed > 1.2) { this.turnT = 0.16; this.squash = 0.1; }
      const step = TURN_RATE * dt;
      const na = Math.abs(diff) < step || this.speed < 0.3 ? want : cur + Math.sign(diff) * step;
      this.facing.set(Math.cos(na), Math.sin(na));
    }

    const tau = moving ? (inp.run ? RUN_ACCEL_T : ACCEL_T) : STOP_T;
    const k = 1 - Math.exp(-dt / tau);
    const brake = this.turnT > 0 ? 0.55 : 1;
    this.vx += (ix * maxS * brake - this.vx) * k;
    this.vz += (iz * maxS * brake - this.vz) * k;
    if (!moving && this.speed < 0.04) { this.vx = 0; this.vz = 0; }

    const c = constrain(this.x + this.vx * dt, this.z + this.vz * dt, 0.28, this.y);
    const rx = c.x - this.x, rz = c.z - this.z;
    if (dt > 0) {
      const ax = rx / dt, az = rz / dt;
      if (Math.hypot(ax - this.vx, az - this.vz) > 0.01) { this.vx = this.vx * 0.3 + ax * 0.7; this.vz = this.vz * 0.3 + az * 0.7; }
    }
    const moved = Math.hypot(rx, rz);
    this.x = c.x; this.z = c.z;

    // 高度：台阶处每一级都有一次清楚的抬脚/落脚
    const info = walkInfo(this.x, this.z, this.y);
    let climbing = 0;
    if (info) {
      const dy = info.y - this.y;
      climbing = dy;
      this.y += dy * Math.min(1, dt * (info.stair ? 11 : 16));
      this.surface = info.surface;
      this.stair = info.stair ? info : null;
      this.boat = info.type === 'boat';
    }

    const spd = this.speed;
    const prev = this.state;
    if (spd > 3.2) this.state = 'run';
    else if (spd > 0.25 && moving) this.state = 'walk';
    else if (spd > 0.25 && !moving) this.state = prev === 'idle' ? 'idle' : 'stop';
    else if (prev === 'stop' && this.stopT < 0.26) this.state = 'stop';
    else this.state = moving ? 'walk' : 'idle';
    if (this.state === 'stop' && prev !== 'stop') { this.stopT = 0; this.brakeFromRun = prev === 'run'; }
    if ((this.state === 'walk' || this.state === 'run') && prev === 'idle') { this.startT = 0.1; this.phase = 0.12; }
    this.climbDir = Math.sign(climbing) * (Math.abs(climbing) > 0.03 ? 1 : 0) || this.climbDir || 1;

    const stride = this.state === 'run' ? 2.5 : 1.45;
    this.phase += moved / stride;
    this.turnT = Math.max(0, this.turnT - dt);
    this.startT = Math.max(0, this.startT - dt);
    this.squash = Math.max(0, this.squash - dt * 0.9);
    this.idleT += dt; this.stopT += dt;
    const targetLean = THREE.MathUtils.clamp(this.vx * 0.012, -0.05, 0.05);
    this.lean += (targetLean - this.lean) * Math.min(1, dt * 8);

    this.animate();
    this.sync();
  }

  dirFromFacing() {
    const a = ((THREE.MathUtils.radToDeg(Math.atan2(this.facing.y, this.facing.x)) % 360) + 360) % 360;
    if (a < 22.5 || a >= 337.5) return ['right', false];
    if (a < 67.5) return ['downright', false];
    if (a < 112.5) return ['down', false];
    if (a < 157.5) return ['downright', true];
    if (a < 202.5) return ['right', true];
    if (a < 247.5) return ['upright', true];
    if (a < 292.5) return ['up', false];
    return ['upright', false];
  }

  animate() {
    let [dir, flip] = this.dirFromFacing();
    let sheet = this.sheets[dir], row, frame, key;
    const moving = this.state === 'walk' || this.state === 'run';

    if (this.action) {
      const a = this.action;
      sheet = this.sheets[a.name];
      if (a.row !== undefined) { row = a.row; flip = this.facing.x < 0; }
      else row = DIR_ROW[dir];
      const p = a.t / a.dur;
      frame = a.loops > 1 ? Math.floor(p * 4) % 4 : Math.min(3, Math.floor(p * 4));
      key = 'act' + a.name;
    } else if (this.boat) {
      // 小船：摇橹（朝右 / 朝右上），停下时停桨
      sheet = this.sheets.row;
      flip = this.facing.x < 0;
      if (moving) { row = this.facing.y < -0.35 ? 1 : 0; frame = Math.floor(this.phase * 2.2) % 4; key = 'row'; }
      else { row = 2; frame = Math.floor(this.idleT * 2.4) % 4; key = 'rowidle'; }
    } else if (WINTER) {
      // 冬装：右下 / 右上两个朝向，待机搓手，提灯时换提灯走（上下台阶也一样穿冬装，不换回春天的台阶图）
      sheet = this.sheets.winter;
      flip = this.facing.x < 0;
      if (moving) {
        row = this.facing.y < -0.35 ? 1 : (this.lantern ? 3 : 0);
        frame = Math.floor((this.phase % 1) * 4) % 4;
        key = this.state;
        if ((frame !== this.lastFrame || key !== this.lastKey) && (frame === 0 || frame === 2) && this.onStep) this.onStep(this.surface, this.state === 'run');
      } else { row = 2; frame = [0, 1, 2, 3, 2, 1][Math.floor(this.idleT * 3.2) % 6]; key = 'idle'; }
    } else if (this.stair && moving) {
      // 台阶：按所在级数交替两帧，上/下各一组；朝向分右下与右上两组
      sheet = this.sheets.stairs;
      row = this.facing.y >= -0.25 ? 0 : 1;
      flip = this.facing.x < 0;
      frame = (this.climbDir > 0 ? 0 : 2) + (this.stair.step % 2);
      key = 'stair';
      if (frame !== this.lastFrame && this.onStep) this.onStep(this.surface, false, 0.9);
    } else if (this.turnT > 0) {
      row = ROW.special; frame = SPECIAL.turn; key = 'turn';
    } else if (this.startT > 0 && moving) {
      row = ROW.special; frame = SPECIAL.start; key = 'start';
    } else if (moving) {
      row = this.state === 'run' ? ROW.run : ROW.walk;
      frame = Math.floor((this.phase % 1) * 4) % 4;
      key = this.state;
      if ((frame !== this.lastFrame || key !== this.lastKey) && (frame === 0 || frame === 2) && this.onStep) this.onStep(this.surface, this.state === 'run');
    } else if (this.state === 'stop') {
      row = ROW.special; frame = SPECIAL.brake; key = 'brake';
      if (this.lastKey !== 'brake' && this.onStep) this.onStep(this.surface, false, 0.7);
    } else {
      row = ROW.idle;
      const seq = [0, 1, 2, 3, 2, 1];
      frame = seq[Math.floor(this.idleT * 3.2) % seq.length];
      key = 'idle';
    }
    if (this.state !== 'idle') this.idleT = 0;
    this.lastFrame = frame; this.lastKey = key;

    if (this.mat.uniforms.map.value !== sheet.tex) {
      this.mat.uniforms.map.value = sheet.tex;
      this.depthMat.map = sheet.depth;
    }
    const rh = 1 / sheet.rows;
    this.mat.uniforms.uFlip.value = flip ? 1 : 0;
    this.mat.uniforms.uUvRect.value.set(frame * 0.25, 1 - (row + 1) * rh, 0.25, rh);
    sheet.depth.repeat.set(flip ? -0.25 : 0.25, rh);
    sheet.depth.offset.set(flip ? (frame + 1) * 0.25 : frame * 0.25, 1 - (row + 1) * rh);
    this.dir = dir; this.row = row; this.frame = frame; this.animKey = key;
  }

  sync() {
    const walking = (this.state === 'walk' || this.state === 'run') && !this.stair;
    const bob = walking ? Math.abs(Math.sin(this.phase * Math.PI * 2)) * (this.state === 'run' ? 0.05 : 0.025) : 0;
    this.group.position.set(this.x, this.y + bob + (this.boat ? 0.14 : 0), this.z); // 船上：坐在船板上，不陷进船舷
    const s = this.squash;
    this.mesh.scale.set(1 + s * 0.6, 1 - s, 1);
    this.mesh.rotation.z = -this.lean;
    this.caster.scale.copy(this.mesh.scale);
    this.blob.position.set(this.x, this.y + 0.03, this.z + 0.05);
    const bs = 1 - bob * 2;
    this.blob.scale.set(bs, bs, 1);
  }
}
