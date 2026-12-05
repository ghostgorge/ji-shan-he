// 小生灵：各有各的习性。靠近按 E“观察”，写进风物志。
import * as THREE from 'three';
import { Sprite, t2 } from './interact.js';
import { terrainHeight, walkInfo } from './route.js';
import { tex } from './world.js';

const A = '../cx/creatures_a.png', Bs = '../cx/creatures_b.png';
// sheet：图集；row：行；h：卡片高度（米）；kind：行为
const SPECIES = {
  squirrel: { sheet: A, row: 0, h: 0.8, kind: 'perch', fps: 3 },
  egret: { sheet: A, row: 1, h: 1.7, kind: 'flee', fps: 1.2, flyFps: 7, fly: 1 },
  cat: { sheet: A, row: 3, walkRow: 2, h: 0.9, kind: 'cat', fps: 2 },
  firefly: { sheet: A, row: 4, h: 0.45, kind: 'hover', fps: 5, night: true },
  crab: { sheet: Bs, row: 0, h: 0.55, kind: 'scuttle', fps: 6 },
  snail: { sheet: Bs, row: 1, h: 0.45, kind: 'crawl', fps: 1.2 },
  butterfly: { sheet: Bs, row: 2, h: 0.55, kind: 'flutter', fps: 9, day: true },
  koi: { sheet: Bs, row: 3, h: 1.0, kind: 'swim', fps: 4 },
  sparrow: { sheet: Bs, row: 4, h: 0.5, kind: 'flee', fps: 2.5, flyFps: 10, fly: 0.6 },
};

const PLACES = [
  ['squirrel', 13.8, -17.6], ['squirrel', -2.4, -4.8], ['squirrel', 21.6, -3.6],
  ['egret', 40.4, -16.0, { y: 0.05 }], ['egret', 57.4, -7.2, { y: 0.05 }], ['egret', 67.8, -16.0], ['egret', 153.2, -9.6, { y: 0.05 }],
  ['cat', 98.4, -3.9],
  ['sparrow', 101.4, -9.8], ['sparrow', 95.4, 3.1], ['sparrow', 104.4, 2.9],
  ['crab', 149.2, -9.0], ['crab', 152.4, -5.2],
  ['snail', 9.4, -18.2], ['snail', 33.0, -11.8],
  ['butterfly', 12, -19], ['butterfly', 34, -1.8], ['butterfly', 61, 3.4], ['butterfly', 100, -13], ['butterfly', 126, -2.2],
  ['koi', 68, -9], ['koi', 74, -12.5], ['koi', 61, -6.6], ['koi', 11.6, -23.6, { r: 0.8 }], ['koi', 61.2, -17.6, { r: 1.2 }],
  ['firefly', 4, -4.4], ['firefly', 14, -12], ['firefly', 64, 3.2], ['firefly', 100, -12.4], ['firefly', 31, -9],
];

export class Creatures {
  constructor(scene, shadowTex) {
    this.scene = scene;
    this.shadowTex = shadowTex;
    this.list = [];
  }

  build() {
    for (const [sp, x, z, o = {}] of PLACES) {
      const S = SPECIES[sp];
      const y = o.y ?? terrainHeight(x, z);
      const c = { sp, S, home: { x, z, y }, x, z, y, t: Math.random() * 10, state: 'idle', ph: Math.random() * 6.28, r: o.r ?? 1.8 };
      if (S.kind === 'swim') {
        // 锦鲤：平贴在水面上的俯视图
        const tx = t2(S.sheet).clone();
        tx.repeat.set(0.25, 0.2);
        tx.offset.set(0, 1 - (S.row + 1) * 0.2);
        const m = new THREE.Mesh(new THREE.PlaneGeometry(S.h, S.h), new THREE.MeshBasicMaterial({ map: tx, transparent: true, depthWrite: false, alphaTest: 0.1 }));
        m.rotation.x = -Math.PI / 2;
        m.position.set(x, (o.water ?? 0) + (sp === 'koi' && Math.hypot(x - 11.6, z + 23.6) < 3 ? 0 : 0) + 0.03, z);
        m.renderOrder = 0;
        this.scene.add(m);
        c.mesh = m; c.tex = tx;
        c.waterY = Math.hypot(x - 11.6, z + 23.6) < 3 ? null : 0.03;
      } else {
        c.spr = new Sprite(this.scene, t2(S.sheet), { cols: 4, rows: 5, height: S.h, x, y, z, ground: 0.1, shadow: S.kind !== 'hover' && S.kind !== 'flutter', shadowTex: this.shadowTex, edge: true, shadowScale: 0.5, emissive: S.kind === 'hover' ? 1 : 0 });
        c.spr.setFrame(0, S.row);
      }
      this.list.push(c);
    }
    // 观瀑台水潭里的锦鲤，水面高度单独取
    import('./route.js').then(({ poolLevel }) => { for (const c of this.list) if (c.waterY === null) c.mesh.position.y = poolLevel() + 0.03; });
  }

  // 供交互系统查询：可观察的对象
  get items() {
    return this.list.filter((c) => c.state !== 'gone');
  }

  update(dt, player, weather) {
    for (const c of this.list) {
      const S = c.S;
      c.t += dt;
      const dP = Math.hypot(player.x - c.x, player.z - c.z);
      let frame = Math.floor(c.t * S.fps) % 4, row = S.row, flip = false;
      const hide = (S.night && !weather.isNight) || (S.day && (weather.isNight || weather.isRain));
      if (c.spr) c.spr.group.visible = !hide;
      if (hide) { c.hidden = true; continue; }
      c.hidden = false;

      switch (S.kind) {
        case 'perch': {
          // 松鼠：抱着松果啃，人靠得太近就停一下
          if (dP < 1.6) frame = 0;
          break;
        }
        case 'flee': {
          if (c.state === 'idle') {
            frame = Math.floor(c.t * S.fps) % 2;
            // 跑着冲过来会惊飞；放慢脚步走近，它就让你看
            const scared = (dP < 4 && player.speed > 3.0) || dP < 0.9;
            if (scared && !c.observing) { c.state = 'fly'; c.vx = Math.sign(c.x - player.x || 1) * 3.2; c.vy = 2.2 * S.fly; c.ft = 0; }
          } else if (c.state === 'fly') {
            c.ft += dt;
            frame = 2 + (Math.floor(c.t * S.flyFps) % 2);
            c.x += c.vx * dt; c.y += c.vy * dt; c.z -= dt * 1.5;
            flip = c.vx < 0;
            if (c.ft > 4) { c.state = 'away'; c.ft = 0; if (c.spr) c.spr.group.visible = false; }
          } else if (c.state === 'away') {
            c.ft += dt;
            if (c.spr) c.spr.group.visible = false;
            if (c.ft > 12 && Math.hypot(player.x - c.home.x, player.z - c.home.z) > 9) { c.state = 'idle'; Object.assign(c, { x: c.home.x, y: c.home.y, z: c.home.z }); }
            continue;
          }
          break;
        }
        case 'cat': {
          if (c.follow && dP > 1.6 && Math.abs(player.x - 102) < 22) {
            const sp = Math.min(3.6, (dP - 1.4) * 2.2);
            c.x += ((player.x - c.x) / dP) * sp * dt;
            c.z += ((player.z - c.z) / dP) * sp * dt;
            const w = walkInfo(c.x, c.z);
            c.y += ((w ? w.y : terrainHeight(c.x, c.z)) - c.y) * Math.min(1, dt * 10);
            row = S.walkRow; frame = Math.floor(c.t * 8) % 4; flip = player.x < c.x;
            c.lastFlip = flip;
          } else { frame = Math.floor(c.t * S.fps) % 4; flip = !!c.lastFlip; }
          break;
        }
        case 'hover': {
          c.x = c.home.x + Math.sin(c.t * 0.5 + c.ph) * 1.2;
          c.z = c.home.z + Math.cos(c.t * 0.4 + c.ph) * 0.8;
          c.y = c.home.y + 0.8 + Math.sin(c.t * 1.3 + c.ph) * 0.35;
          break;
        }
        case 'flutter': {
          const a = c.t * 0.7 + c.ph;
          const nx = c.home.x + Math.sin(a) * 1.8, nz = c.home.z + Math.sin(a * 2) * 0.9;
          flip = nx < c.x;
          c.x = nx; c.z = nz;
          c.y = c.home.y + 0.9 + Math.sin(c.t * 2.3 + c.ph) * 0.3;
          break;
        }
        case 'scuttle': {
          const s = Math.sin(c.t * 0.5 + c.ph);
          c.x = c.home.x + s * 1.1;
          frame = Math.abs(Math.cos(c.t * 0.5 + c.ph)) > 0.15 ? frame : 0;
          break;
        }
        case 'crawl': {
          c.x = c.home.x + Math.sin(c.t * 0.05 + c.ph) * 0.5;
          break;
        }
        case 'swim': {
          const a = c.t * 0.35 + c.ph;
          c.x = c.home.x + Math.cos(a) * c.r * 1.2;
          c.z = c.home.z + Math.sin(a) * c.r;
          c.mesh.position.x = c.x; c.mesh.position.z = c.z;
          c.mesh.rotation.z = -a + Math.PI; // 头朝游动方向
          c.tex.offset.x = (Math.floor(c.t * S.fps) % 4) * 0.25;
          continue;
        }
      }
      if (c.spr) {
        c.spr.card.mat.uniforms.uFlip.value = flip ? 1 : 0;
        if (c.spr.card.back) c.spr.card.back.material.uniforms.uFlip.value = flip ? 1 : 0;
        c.spr.setFrame(frame, row);
        c.spr.group.position.set(c.x, c.y - 0.1 * S.h, c.z);
      }
    }
  }
}
export { tex };
