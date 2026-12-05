// 水面贴片：河面水流纹、湖面涟漪与反光、海边浪峰与潮沫。随时间漂移、明灭、涨落。
import * as THREE from 'three';
import { cardUniforms } from './cards.js';
import { riverMask, lakeMask, seaMask } from './route.js';
import { tex } from './world.js';

const AP = 'assets/build/ap/overlays/water/';
const SIZES = {
  river_current: [568, 221], ripple_rings: [587, 223], reflection_glints: [547, 266],
  wave_crests: [601, 162], tidal_foam: [538, 335], foam_mottles: [536, 175],
};

export function buildWaterFx(scene) {
  const mats = {};
  const mat = (name) => (mats[name] ||= new THREE.MeshBasicMaterial({
    map: (() => { const t = tex(AP + name + '.png', false); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t; })(),
    transparent: true, depthWrite: false, fog: true, opacity: 0.8,
  }));
  const items = [];
  const add = (name, x, z, w, o = {}) => {
    const [iw, ih] = SIZES[name];
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w * ih / iw), mat(name).clone());
    m.rotation.x = -Math.PI / 2;
    if (o.rot) m.rotation.z = o.rot;
    m.position.set(x, 0.04, z);
    m.renderOrder = 0;
    scene.add(m);
    items.push({ m, name, x, z, w, ph: Math.random() * 10, ...o });
  };
  const rnd = (() => { let s = 7; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })();

  // 河：顺着水流方向的水纹
  for (let z = -34; z < 26; z += 4.5) {
    const x = 44 + Math.sin(z * 0.12) * 1.6;
    if (riverMask(x, z) > 0.6) add('river_current', x, z, 3.2, { rot: Math.PI / 2, flow: 0.6 });
  }
  // 湖：涟漪与反光
  for (let i = 0; i < 40 && items.filter((v) => v.name !== 'river_current').length < 16; i++) {
    const x = 52 + rnd() * 38, z = -24 + rnd() * 22;
    if (lakeMask(x, z) < 0.9) continue;
    add(rnd() < 0.55 ? 'ripple_rings' : 'reflection_glints', x, z, 2.2 + rnd() * 2.2, { pulse: true });
  }
  // 海：浪峰、潮沫随潮水进退
  for (let x = 118; x < 172; x += 3.6 + rnd() * 2) {
    let z = -4;
    while (z > -30 && seaMask(x, z) < 0.55) z -= 0.5;
    add(rnd() < 0.5 ? 'tidal_foam' : 'foam_mottles', x, z + 0.4, 3.2 + rnd() * 1.6, { tide: true, baseZ: z + 0.4 });
    add('wave_crests', x + 1.2, z - 3 - rnd() * 3, 3.6 + rnd() * 2, { tide: true, baseZ: z - 3, swell: true });
  }
  for (let i = 0; i < 10; i++) add('reflection_glints', 120 + rnd() * 50, -16 - rnd() * 18, 3 + rnd() * 3, { pulse: true });

  return function update(t) {
    const light = cardUniforms.uLight.value;
    for (const it of items) {
      const m = it.m;
      m.material.color.copy(light);
      if (it.flow) {
        m.position.z = it.z + ((t * it.flow + it.ph) % 4.5) - 2.25;
        m.material.opacity = 0.55 * Math.sin(((t * it.flow + it.ph) % 4.5) / 4.5 * Math.PI);
      } else if (it.pulse) {
        const k = ((t * 0.22 + it.ph) % 1);
        if (it.name === 'ripple_rings') m.scale.setScalar(0.6 + k * 0.8);
        m.material.opacity = 0.7 * Math.sin(k * Math.PI);
      } else if (it.tide) {
        const s = Math.sin(t * 0.35 + it.x * 0.15);
        m.position.z = it.baseZ + s * (it.swell ? 1.2 : 0.7);
        m.material.opacity = it.swell ? 0.55 + s * 0.2 : 0.45 + (s * 0.5 + 0.5) * 0.4;
      }
    }
  };
}
