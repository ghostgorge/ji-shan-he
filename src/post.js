// 后处理：移轴式景深（立体书的微缩感）。焦点跟随旅人所在的屏幕高度，上下两端逐渐虚化。
// 不依赖深度缓冲，所以纸片布景的镂空边缘不会出现光晕。
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const BlurShader = {
  uniforms: {
    tDiffuse: { value: null },
    uDir: { value: new THREE.Vector2(1, 0) },
    uRes: { value: new THREE.Vector2(1, 1) },
    uFocus: { value: 0.45 },     // 焦点（屏幕 y，0 底 1 顶）
    uBand: { value: 0.16 },      // 清晰带半宽
    uStrength: { value: 1.0 },   // 0 关闭
    uNear: { value: 1.25 },      // 下方（近景）虚化倍数
  },
  vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse; uniform vec2 uDir; uniform vec2 uRes;
    uniform float uFocus, uBand, uStrength, uNear;
    varying vec2 vUv;
    void main() {
      float d = vUv.y - uFocus;
      float k = smoothstep(uBand, uBand + 0.32, abs(d)) * (d < 0.0 ? uNear : 1.0);
      float r = k * uStrength * 6.0;
      if (r < 0.05) { gl_FragColor = texture2D(tDiffuse, vUv); return; }
      vec2 step = uDir / uRes * r;
      vec4 c = texture2D(tDiffuse, vUv) * 0.2270270270;
      c += texture2D(tDiffuse, vUv + step * 1.3846153846) * 0.3162162162;
      c += texture2D(tDiffuse, vUv - step * 1.3846153846) * 0.3162162162;
      c += texture2D(tDiffuse, vUv + step * 3.2307692308) * 0.0702702703;
      c += texture2D(tDiffuse, vUv - step * 3.2307692308) * 0.0702702703;
      gl_FragColor = c;
    }`,
};

export class Post {
  constructor(renderer, scene, camera) {
    this.renderer = renderer;
    this.composer = new EffectComposer(renderer);
    this.composer.addPass(new RenderPass(scene, camera));
    this.h = new ShaderPass(BlurShader);
    this.v = new ShaderPass(BlurShader);
    this.v.uniforms.uDir.value.set(0, 1);
    this.composer.addPass(this.h);
    this.composer.addPass(this.v);
    this.composer.addPass(new OutputPass());
    this.strength = 1;
    this.resize();
  }

  resize() {
    const s = this.renderer.getDrawingBufferSize(new THREE.Vector2());
    this.composer.setSize(innerWidth, innerHeight);
    this.composer.setPixelRatio(this.renderer.getPixelRatio());
    for (const p of [this.h, this.v]) p.uniforms.uRes.value.copy(s);
  }

  // level：0 关 / 1 柔和 / 2 明显
  setLevel(level) {
    this.strength = [0, 0.55, 1.2][level] ?? 0.55;
    for (const p of [this.h, this.v]) p.uniforms.uStrength.value = this.strength;
    this.h.enabled = this.v.enabled = this.strength > 0;
  }

  setFocus(y01, band = 0.16) {
    for (const p of [this.h, this.v]) {
      p.uniforms.uFocus.value += (y01 - p.uniforms.uFocus.value) * 0.15;
      p.uniforms.uBand.value = band;
    }
  }

  render() { this.composer.render(); }
}
