// 纸片布景：立体书式竖起的手绘卡片。
// 支持：纸芯厚边、接触阴影、风中摆动、翻起动画、遮挡淡出、投射阴影。
import * as THREE from 'three';

export const cardUniforms = {
  uTime: { value: 0 },
  uWind: { value: 0.5 },          // 全局风力 0..1.5
  uPlayerScreen: { value: new THREE.Vector2(-999, -999) },
  uCompanionScreen: { value: new THREE.Vector2(-999, -999) }, // 同伴（卷四的女儿）也在挡她的布景上开一个透明的洞
  uFadeRadius: { value: new THREE.Vector2(60, 150) },
  uLight: { value: new THREE.Color(1, 1, 1) },   // 天气/时辰对纸片布景的整体染色
};

const vert = /* glsl */ `
  uniform float uTime;
  uniform float uWind;
  uniform float uSway;
  uniform float uFreq;
  uniform float uPhase;
  uniform float uHeight;
  varying vec2 vUv;
  #include <fog_pars_vertex>
  void main() {
    vUv = uv;
    vec3 p = position;
    float k = pow(clamp(uv.y, 0.0, 1.0), 2.0);
    float w = sin(uTime * uFreq + uPhase) * 0.6 + sin(uTime * uFreq * 2.3 + uPhase * 1.7) * 0.4;
    p.x += w * uSway * uWind * k * uHeight;
    p.z += w * uSway * uWind * k * uHeight * 0.3;
    vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }`;

const frag = /* glsl */ `
  uniform sampler2D map;
  uniform vec3 uTint;
  uniform float uSilhouette;
  uniform float uOpacity;
  uniform float uFade;
  uniform vec2 uPlayerScreen;
  uniform vec2 uCompanionScreen;
  uniform vec2 uFadeRadius;
  uniform vec4 uUvRect;
  uniform float uFlip;
  uniform vec3 uLight;
  uniform float uEmissive;
  uniform vec3 uDye;
  uniform float uDyeOn;
  varying vec2 vUv;
  #include <fog_pars_fragment>
  vec3 rgb2hsv(vec3 c){ vec4 K=vec4(0.,-1./3.,2./3.,-1.); vec4 p=mix(vec4(c.bg,K.wz),vec4(c.gb,K.xy),step(c.b,c.g));
    vec4 q=mix(vec4(p.xyw,c.r),vec4(c.r,p.yzx),step(p.x,c.r)); float d=q.x-min(q.w,q.y); float e=1e-10;
    return vec3(abs(q.z+(q.w-q.y)/(6.*d+e)), d/(q.x+e), q.x); }
  void main() {
    vec2 uv = vUv;
    if (uFlip > 0.5) uv.x = 1.0 - uv.x;
    uv = uUvRect.xy + uv * uUvRect.zw;
    vec4 t = texture2D(map, uv);
    if (t.a < 0.35) discard;
    vec3 base = t.rgb;
    if (uDyeOn > 0.5) {
      // 斗篷染色：只替换赭金色（高饱和、偏橙的亮色）
      vec3 hsv = rgb2hsv(base);
      float m = smoothstep(0.045, 0.065, hsv.x) * (1.0 - smoothstep(0.125, 0.15, hsv.x)) * smoothstep(0.38, 0.5, hsv.y) * smoothstep(0.42, 0.54, hsv.z);
      vec3 dyed = uDye * (hsv.z * 1.25) * (0.75 + 0.25 * (1.0 - hsv.y));
      base = mix(base, dyed, m);
    }
    vec3 lit = base * uTint * mix(uLight, vec3(1.0), uEmissive);
    vec3 col = mix(lit, vec3(0.93, 0.89, 0.80) * uLight, uSilhouette);
    float a = t.a * uOpacity;
    // 遮挡淡出：玩家周围局部变透明
    float d = min(distance(gl_FragCoord.xy, uPlayerScreen), distance(gl_FragCoord.xy, uCompanionScreen));
    float f = mix(0.12, 1.0, smoothstep(uFadeRadius.x, uFadeRadius.y, d));
    a *= mix(1.0, f, uFade);
    gl_FragColor = vec4(col, a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
  }`;

export function makeCardMaterial(map, opts = {}) {
  return new THREE.ShaderMaterial({
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
      map: { value: map },
      uTint: { value: new THREE.Color(opts.tint ?? 0xffffff) },
      uSilhouette: { value: opts.silhouette ? 1 : 0 },
      uOpacity: { value: opts.opacity ?? 1 },
      uFade: { value: 0 },
      uSway: { value: opts.sway ?? 0 },
      uFreq: { value: opts.freq ?? 1 },
      uPhase: { value: opts.phase ?? Math.random() * 6.28 },
      uHeight: { value: opts.height ?? 1 },
      uUvRect: { value: new THREE.Vector4(0, 0, 1, 1) },
      uFlip: { value: 0 },
      uEmissive: { value: opts.emissive ?? 0 },
      uInkKeep: { value: opts.keep || opts.emissive > 0.5 ? 1 : 0 }, // 1 = 不随书页褪色（旅人、灯火、特效，见 ink.js）
      uDye: { value: new THREE.Color(1, 1, 1) },
      uDyeOn: { value: 0 },
      uLight: cardUniforms.uLight,
      uTime: cardUniforms.uTime,
      uWind: cardUniforms.uWind,
      uPlayerScreen: cardUniforms.uPlayerScreen,
      uCompanionScreen: cardUniforms.uCompanionScreen,
      uFadeRadius: cardUniforms.uFadeRadius,
    },
    vertexShader: vert,
    fragmentShader: frag,
    transparent: true,
    fog: opts.fog ?? true,
    side: THREE.DoubleSide,
  });
}

const planeCache = new Map();
function basePlane() {
  // 底边中心为原点的单位平面
  if (!planeCache.has('p')) {
    const g = new THREE.PlaneGeometry(1, 1, 1, 6);
    g.translate(0, 0.5, 0);
    planeCache.set('p', g);
  }
  return planeCache.get('p');
}

const shadowTexCache = {};

const casterCache = new Map();
export function shadowCasterMaterial(map) {
  if (!casterCache.has(map)) {
    casterCache.set(map, new THREE.MeshBasicMaterial({
      map, alphaTest: 0.5, side: THREE.DoubleSide, colorWrite: false, depthWrite: false,
    }));
  }
  return casterCache.get(map);
}

export class Card {
  /**
   * @param {object} o
   *  map, aspect (w/h), height, x, y, z, sway, freq, occluder, popAt, edge, shadow, castShadow, flip
   */
  constructor(o) {
    this.o = o;
    const h = o.height, w = h * o.aspect;
    this.w = w; this.h = h;
    this.group = new THREE.Group();
    this.group.position.set(o.x, o.y, o.z);
    this.pivot = new THREE.Group(); // 翻起动画的转轴（底边）
    this.group.add(this.pivot);

    this.mat = makeCardMaterial(o.map, { sway: o.sway ?? 0, freq: o.freq ?? 1, height: h, tint: o.tint, fog: o.fog, emissive: o.emissive, keep: o.keep });
    if (o.flip) this.mat.uniforms.uFlip.value = 1;
    this.mesh = new THREE.Mesh(basePlane(), this.mat);
    this.mesh.scale.set(w, h, 1);
    this.pivot.add(this.mesh);

    if (o.edge !== false) {
      // 纸芯厚边：稍大的米白剪影，向后右下偏移
      this.back = new THREE.Mesh(basePlane(), makeCardMaterial(o.map, { silhouette: true, sway: o.sway ?? 0, freq: o.freq ?? 1, height: h, fog: o.fog }));
      this.back.material.uniforms.uPhase.value = this.mat.uniforms.uPhase.value;
      this.back.material.uniforms.uFlip.value = this.mat.uniforms.uFlip.value;
      this.back.scale.set(w * 1.018, h * 1.012, 1);
      this.back.position.set(w * 0.006, -h * 0.004, -0.035);
      this.pivot.add(this.back);
    }

    if (o.castShadow !== false) {
      // 阴影投射体：主画面不可见，只参与阴影深度（带镂空）
      this.caster = new THREE.Mesh(basePlane(), shadowCasterMaterial(o.map));
      this.caster.castShadow = true;
      this.caster.scale.set(w, h, 1);
      this.caster.renderOrder = -10;
      this.pivot.add(this.caster);
    }

    if (o.shadow !== false) {
      // 底部接触阴影
      const s = shadowTexCache.mat ||= new THREE.MeshBasicMaterial({
        map: o.shadowTex, transparent: true, depthWrite: false, opacity: 0.55, color: 0x806878,
      });
      const sh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), s);
      sh.rotation.x = -Math.PI / 2;
      sh.scale.set(w * (o.shadowScale ?? 0.75), o.shadowDepth ?? Math.min(w, 3) * 0.32, 1);
      sh.position.set(0, 0.03, o.shadowZ ?? 0.05);
      sh.renderOrder = 1;
      this.group.add(sh);
      this.shadowMesh = sh;
    }

    // 翻起动画
    this.popAt = o.popAt ?? -Infinity;
    this.raised = this.popAt === -Infinity ? 1 : 0;
    this.vel = 0;
    this.applyRaise();
    this.fade = 0;
  }

  // 图集取帧：rect = [u0, v0, w, h]
  setUv(u0, v0, w, h) {
    this.mat.uniforms.uUvRect.value.set(u0, v0, w, h);
    if (this.back) this.back.material.uniforms.uUvRect.value.set(u0, v0, w, h);
  }

  setFrame(col, row, cols, rows) {
    this.setUv(col / cols, 1 - (row + 1) / rows, 1 / cols, 1 / rows);
  }

  // 不随书页褪色
  setKeep(on = true) { this.mat.uniforms.uInkKeep.value = on ? 1 : 0; }

  setOpacity(a) {
    this.mat.uniforms.uOpacity.value = a;
    if (this.back) this.back.material.uniforms.uOpacity.value = a;
  }

  applyRaise() {
    const r = this.raised;
    this.pivot.rotation.x = -(1 - r) * Math.PI * 0.5;
    if (this.shadowMesh) this.shadowMesh.material.opacity = 0.55;
    this.pivot.visible = r > 0.001 || this.popAt === -Infinity;
  }

  update(dt, playerX, revealX) {
    // 玩家走近时从书页里竖起（弹簧带一点回弹）
    const target = revealX >= this.popAt ? 1 : 0;
    if (this.raised !== target || Math.abs(this.vel) > 1e-3) {
      const k = 90, c = 11;
      const acc = (target - this.raised) * k - this.vel * c;
      this.vel += acc * dt;
      this.raised += this.vel * dt;
      if (target === 1 && Math.abs(this.raised - 1) < 1e-3 && Math.abs(this.vel) < 1e-3) { this.raised = 1; this.vel = 0; }
      this.raised = Math.max(0, Math.min(1.08, this.raised));
      this.applyRaise();
    }
    this.mat.uniforms.uFade.value = this.fade;
    if (this.back) this.back.material.uniforms.uFade.value = this.fade;
    // 正在淡出的遮挡物不再写深度：否则它会按绘制顺序时而挡掉人物、时而在人物身上蒙一层灰影
    const fading = this.fade > 0.02;
    if (fading !== this.fadingNow) {
      this.fadingNow = fading;
      this.mat.depthWrite = !fading;
      if (this.back) this.back.material.depthWrite = !fading;
    }
  }

  // 屏幕空间包围盒（用于遮挡判断）
  screenRect(camera, size) {
    const g = this.group.position;
    const pts = [
      new THREE.Vector3(g.x - this.w / 2, g.y, g.z),
      new THREE.Vector3(g.x + this.w / 2, g.y, g.z),
      new THREE.Vector3(g.x - this.w / 2, g.y + this.h, g.z),
      new THREE.Vector3(g.x + this.w / 2, g.y + this.h, g.z),
    ];
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const p of pts) {
      p.project(camera);
      const sx = (p.x * 0.5 + 0.5) * size.x, sy = (p.y * 0.5 + 0.5) * size.y;
      x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy);
    }
    return { x0, x1, y0, y1 };
  }
}
