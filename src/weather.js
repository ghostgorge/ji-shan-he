// 天气与时辰：晴午 / 晨雾 / 黄昏 / 细雨 / 夜萤。控制雾、天光、日光、纸片染色、粒子与环境声。
import * as THREE from 'three';
import { cardUniforms } from './cards.js';
import { VOL } from './vol.js';

export const WEATHERS = {
  noon: { name: '晴午', bg: '#ece1c9', fog: '#ece1c9', near: 34, far: 120, hemiSky: '#fff3e2', hemiGround: '#b8a2b4', hemi: 1.75, sun: '#ffe2b4', sunI: 1.25, sunDir: [-16, 26, 14], light: '#ffffff', water: '#ffffff', particles: 'petals', css: 'rgba(0,0,0,0)' },
  dawn: { name: '晨雾', bg: '#e6e6de', fog: '#e4e6df', near: 14, far: 72, hemiSky: '#f3f2ec', hemiGround: '#a9aab8', hemi: 1.75, sun: '#ffe7d2', sunI: 0.7, sunDir: [-24, 14, 10], light: '#eef0ee', water: '#e8eeee', particles: 'none', css: 'rgba(230,236,236,0.12)' },
  dusk: { name: '黄昏', bg: '#efcfa6', fog: '#ecc59a', near: 30, far: 115, hemiSky: '#ffd6aa', hemiGround: '#8e6f8c', hemi: 1.55, sun: '#ffa564', sunI: 1.55, sunDir: [-26, 11, 6], light: '#ffdcb6', water: '#ffd9b4', particles: 'petals', css: 'rgba(240,150,80,0.10)' },
  rain: { name: '细雨', bg: '#d3d6cf', fog: '#cfd3cc', near: 20, far: 90, hemiSky: '#eef0ec', hemiGround: '#8f96a0', hemi: 1.6, sun: '#e6eaf0', sunI: 0.45, sunDir: [-10, 30, 10], light: '#dfe3e2', water: '#d4dcdc', particles: 'rain', css: 'rgba(120,135,140,0.12)' },
  snow: { name: '小雪', bg: '#e7e9ea', fog: '#e9ebec', near: 26, far: 110, hemiSky: '#f6f7fa', hemiGround: '#a7a9bb', hemi: 1.8, sun: '#fff0dc', sunI: 0.75, sunDir: [-18, 22, 12], light: '#f4f5f6', water: '#ffffff', particles: 'snow', css: 'rgba(220,228,240,0.10)' },
  night: { name: '夜萤', bg: '#263048', fog: '#2b3651', near: 22, far: 95, hemiSky: '#8193c7', hemiGround: '#2b2b44', hemi: 0.95, sun: '#b5c3ff', sunI: 0.55, sunDir: [14, 30, 8], light: '#7d8bb8', water: '#7484b0', particles: 'fireflies', css: 'rgba(20,30,70,0.22)' },
};
export const WEATHER_KEYS = Object.keys(WEATHERS).filter((k) => k !== 'snow');
// 各卷“随书页”时的天气：卷三是秋雨，卷四是小雪
const VOL_WEATHER = { 3: 'rain', 4: 'snow' };

const C = (h) => new THREE.Color(h);

export class Weather {
  constructor(scene, hemi, sun, waterMat) {
    Object.assign(this, { scene, hemi, sun, waterMat });
    this.key = 'noon';
    this.cur = this.snapshot(WEATHERS.noon);
    this.target = this.snapshot(WEATHERS.noon);
    this.buildParticles();
  }

  snapshot(w) {
    return {
      bg: C(w.bg), fog: C(w.fog), near: w.near, far: w.far, hemiSky: C(w.hemiSky), hemiGround: C(w.hemiGround), hemi: w.hemi,
      sun: C(w.sun), sunI: w.sunI, sunDir: new THREE.Vector3(...w.sunDir), light: C(w.light), water: C(w.water),
    };
  }

  // 自动：每次翻开书页随机一个时辰（记在手账上，可复现）
  set(key, instant = false) {
    if (key === 'auto') key = this.autoKey ||= VOL_WEATHER[VOL] ?? WEATHER_KEYS[Math.floor(Math.random() * WEATHER_KEYS.length)];
    if (VOL === 4 && key !== 'night') key = 'snow'; // 卷四一直下着小雪（夜里除外）
    this.key = key;
    const w = WEATHERS[key];
    this.target = this.snapshot(w);
    if (instant) this.cur = this.snapshot(w);
    this.mode = w.particles;
    document.getElementById('tint').style.background = w.css;
  }

  get isNight() { return this.key === 'night'; }
  get isRain() { return this.key === 'rain'; }

  buildParticles() {
    // 雨丝
    const N = 1400;
    const rp = new Float32Array(N * 6);
    for (let i = 0; i < N; i++) {
      const x = (Math.random() - 0.5) * 60, y = Math.random() * 26, z = (Math.random() - 0.5) * 50;
      rp.set([x, y, z, x - 0.08, y - 0.7, z + 0.05], i * 6);
    }
    const rg = new THREE.BufferGeometry();
    rg.setAttribute('position', new THREE.BufferAttribute(rp, 3));
    this.rain = new THREE.LineSegments(rg, new THREE.LineBasicMaterial({ color: 0x9aa6ad, transparent: true, opacity: 0.45, depthWrite: false }));
    this.rain.frustumCulled = false;
    this.rain.visible = false;
    this.scene.add(this.rain);

    // 萤火 / 花瓣：圆点精灵
    const M = 260;
    const pp = new Float32Array(M * 3), seed = new Float32Array(M);
    for (let i = 0; i < M; i++) {
      pp.set([(Math.random() - 0.5) * 50, Math.random() * 4, (Math.random() - 0.5) * 34], i * 3);
      seed[i] = Math.random() * 100;
    }
    const pg = new THREE.BufferGeometry();
    pg.setAttribute('position', new THREE.BufferAttribute(pp, 3));
    pg.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
    this.dotMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 }, uColor: { value: C('#ffe08a') }, uSize: { value: 9 }, uMode: { value: 0 }, uOrigin: { value: new THREE.Vector3() } },
      vertexShader: /* glsl */ `
        attribute float seed; uniform float uTime; uniform float uSize; uniform float uMode; uniform vec3 uOrigin;
        varying float vA;
        void main() {
          vec3 p = position;
          if (uMode < 0.5) {
            // 萤火：缓慢游走、明灭
            p += vec3(sin(uTime * 0.4 + seed) * 1.6, sin(uTime * 0.7 + seed * 1.7) * 0.6 + 0.8, cos(uTime * 0.35 + seed * 0.6) * 1.4);
            vA = smoothstep(0.2, 1.0, sin(uTime * 1.8 + seed * 3.1) * 0.5 + 0.5);
          } else {
            // 花瓣：随风斜落，循环
            float fall = mod(uTime * 0.55 + seed, 6.0);
            p.y = 5.5 - fall;
            p.x += fall * 1.4 + sin(uTime + seed) * 0.4;
            vA = 0.8 * smoothstep(0.0, 0.6, fall) * (1.0 - smoothstep(5.0, 6.0, fall));
          }
          p += uOrigin;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_PointSize = uSize * (24.0 / -mv.z);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor; varying float vA;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          float a = smoothstep(0.5, 0.0, d);
          gl_FragColor = vec4(uColor * a, a * vA);
        }`,
    });
    this.dots = new THREE.Points(pg, this.dotMat);
    this.dots.frustumCulled = false;
    this.scene.add(this.dots);
  }

  update(dt, t, player, scene) {
    const k = 1 - Math.exp(-dt * 1.2);
    const c = this.cur, g = this.target;
    for (const key of ['bg', 'fog', 'hemiSky', 'hemiGround', 'sun', 'light', 'water']) c[key].lerp(g[key], k);
    for (const key of ['near', 'far', 'hemi', 'sunI']) c[key] += (g[key] - c[key]) * k;
    c.sunDir.lerp(g.sunDir, k);

    scene.background.copy(c.bg);
    scene.fog.color.copy(c.fog);
    // 走到海边时把雾推远，让海平线露出来
    const coast = THREE.MathUtils.smoothstep(player.x, 112, 124);
    scene.fog.near = c.near + coast * 40;
    scene.fog.far = c.far + coast * 420;
    this.hemi.color.copy(c.hemiSky);
    this.hemi.groundColor.copy(c.hemiGround);
    this.hemi.intensity = c.hemi;
    this.sun.color.copy(c.sun);
    this.sun.intensity = c.sunI;
    this.sunOffset = c.sunDir;
    cardUniforms.uLight.value.copy(c.light);
    this.waterMat.uniforms.uLight.value.copy(c.water);

    this.rain.visible = this.mode === 'rain';
    if (this.rain.visible) {
      const pos = this.rain.geometry.attributes.position;
      for (let i = 0; i < pos.count; i += 2) {
        let y = pos.getY(i) - dt * 22;
        if (y < -2) y += 28;
        pos.setY(i, y); pos.setY(i + 1, y - 0.7);
      }
      pos.needsUpdate = true;
      this.rain.position.set(player.x, player.y, player.z);
    }
    this.dots.visible = this.mode === 'fireflies' || this.mode === 'petals' || this.mode === 'snow' || VOL === 4;
    const u = this.dotMat.uniforms;
    u.uTime.value = t;
    u.uOrigin.value.set(player.x, player.y, player.z);
    if (this.mode === 'snow' || (VOL === 4 && this.mode === 'fireflies')) { u.uMode.value = 1; u.uColor.value.set('#ffffff'); u.uSize.value = 10; this.dotMat.blending = THREE.NormalBlending; }
    else if (this.mode === 'fireflies') { u.uMode.value = 0; u.uColor.value.set('#ffe48a'); u.uSize.value = 10; this.dotMat.blending = THREE.AdditiveBlending; }
    else { u.uMode.value = 1; u.uColor.value.set(this.key === 'dusk' ? '#ffd2b0' : '#f6dfe6'); u.uSize.value = 7; this.dotMat.blending = THREE.NormalBlending; }
  }
}
