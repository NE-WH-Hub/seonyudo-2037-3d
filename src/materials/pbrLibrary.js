// 선유도 v2 — 3단계 CC0 PBR 재질 라이브러리 (Three.js)
// · Poly Haven CC0 텍스처 세트(diff · normal(GL) · ARM=AO/Roughness/Metalness)로
//   MeshStandardMaterial 을 구성한다. 지오메트리 UV 는 월드 미터 기준 타일링(buildKit.uvTile).
// · 텍스처 미로드 시에도 앱이 계속 동작하도록 평면 색 폴백을 둔다.

import * as THREE from 'three';

function pbr(T, key, opt) {
  const o = Object.assign({ color: '#ffffff', roughness: 1.0, metalness: 1.0, normalScale: 1.0, ao: 0.65, side: THREE.FrontSide, flatShading: false }, opt || {});
  const set = T && T[key] && T[key].maps ? T[key].maps : null;
  if (!set || !set.diff || !set.nor || !set.arm) {
    return new THREE.MeshStandardMaterial({ color: o.color === '#ffffff' ? '#c9c6bf' : o.color, roughness: 0.88, metalness: 0.02, side: o.side, flatShading: o.flatShading });
  }
  return new THREE.MeshStandardMaterial({
    color: o.color,
    map: set.diff, normalMap: set.nor,
    roughnessMap: set.arm, metalnessMap: set.arm, aoMap: set.arm,
    roughness: o.roughness, metalness: o.metalness,
    normalScale: new THREE.Vector2(o.normalScale, o.normalScale),
    aoMapIntensity: o.ao,
    side: o.side, flatShading: o.flatShading,
    envMapIntensity: o.envMapIntensity == null ? 0.75 : o.envMapIntensity,
  });
}

function flat(color, roughness, metalness, extra) {
  return new THREE.MeshStandardMaterial(Object.assign({ color, roughness, metalness: metalness || 0, envMapIntensity: 0.8 }, extra || {}));
}

// 절차적 수면 노멀맵 (타일링 가능한 파형 노이즈) — 수영장/수반/수질정화원 공용
export function createWaterNormalTexture(size) {
  const n = size || 128;
  const data = new Uint8Array(n * n * 4);
  const h = (x, y) => {
    const fx = (x / n) * Math.PI * 2, fy = (y / n) * Math.PI * 2;
    return Math.sin(fx * 3 + fy * 1) * 0.5 + Math.sin(fx * 1 - fy * 4) * 0.43 + Math.sin((fx + fy) * 5) * 0.25 + Math.sin(fx * 7 - fy * 2) * 0.12;
  };
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const dx = h((x + 1) % n, y) - h((x - 1 + n) % n, y);
      const dy = h(x, (y + 1) % n) - h(x, (y - 1 + n) % n);
      const nx = -dx * 0.9, ny = -dy * 0.9, nz = 1.0;
      const L = Math.hypot(nx, ny, nz);
      const i = (y * n + x) * 4;
      data[i] = Math.round(((nx / L) * 0.5 + 0.5) * 255);
      data[i + 1] = Math.round(((ny / L) * 0.5 + 0.5) * 255);
      data[i + 2] = Math.round(((nz / L) * 0.5 + 0.5) * 255);
      data[i + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, n, n, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

export function createStage3Materials(textures) {
  const waterNormalBase = createWaterNormalTexture(128);
  const waterTextures = [];
  const poolWater = (opts) => {
    const o = Object.assign({ repeat: 3, color: '#3a6e75', opacity: 0.9 }, opts || {});
    const nrm = waterNormalBase.clone();
    nrm.needsUpdate = true;
    nrm.repeat.set(o.repeat, o.repeat);
    waterTextures.push(nrm);
    return new THREE.MeshStandardMaterial({
      color: o.color, roughness: 0.07, metalness: 0.45, transparent: true, opacity: o.opacity,
      normalMap: nrm, normalScale: new THREE.Vector2(0.55, 0.55),
      envMapIntensity: 1.7, depthWrite: false,
    });
  };

  const M = {
    // 콘크리트 계열 (노출 콘크리트)
    concrete: pbr(textures, 'concrete', { color: '#e2e0d9', ao: 0.7 }),
    concretePale: pbr(textures, 'concrete', { color: '#f0efea', ao: 0.6 }),
    concreteDark: pbr(textures, 'concrete', { color: '#a9a79f', ao: 0.75 }),
    concreteBlue: pbr(textures, 'concrete', { color: '#cdd7db', ao: 0.65 }),   // 검문소 회백 콘크리트
    concreteWarm: pbr(textures, 'concrete', { color: '#d6cdbd', ao: 0.7 }),
    // 화강암
    granite: pbr(textures, 'granite', { color: '#eceae4', ao: 0.55, normalScale: 0.8 }),
    graniteDark: pbr(textures, 'granite', { color: '#b3b0a8', ao: 0.6, normalScale: 0.8 }),
    // 적벽돌
    brick: pbr(textures, 'brick', { color: '#ffffff', ao: 0.75, normalScale: 1.1 }),
    // 코르텐 강판
    corten: pbr(textures, 'corten', { color: '#f2e2d0', ao: 0.7, normalScale: 1.2, envMapIntensity: 0.9 }),
    // 목재
    wood: pbr(textures, 'wood', { color: '#e8d8bb', ao: 0.6 }),
    woodDark: pbr(textures, 'wood', { color: '#9d8161', ao: 0.65 }),
    woodWarm: pbr(textures, 'wood', { color: '#d9b483', ao: 0.6 }),
    // 아스팔트
    asphalt: pbr(textures, 'asphalt', { color: '#b9bdc2', ao: 0.7 }),
    asphaltBus: pbr(textures, 'asphalt', { color: '#7c9dc4', ao: 0.7 }),
    // 토양
    soil: pbr(textures, 'soil', { color: '#b8a48d', ao: 0.75 }),
    // 지붕 기와 (콘크리트 텍스처 어두운 틴트)
    roofTile: pbr(textures, 'concrete', { color: '#4a4f57', ao: 0.8, metalness: 0.04 }),
    roofTileRidge: pbr(textures, 'concrete', { color: '#383c43', ao: 0.8, metalness: 0.04 }),
    // 유리 · 금속 · PV
    glassBlue: flat('#3f6f92', 0.12, 0.62, { transparent: true, opacity: 0.72, side: THREE.DoubleSide, envMapIntensity: 1.45 }),
    glassBlueDark: flat('#26455e', 0.14, 0.68, { transparent: true, opacity: 0.82, side: THREE.DoubleSide, envMapIntensity: 1.4 }),
    glassGreen: flat('#cfe9e2', 0.08, 0.22, { transparent: true, opacity: 0.34, side: THREE.DoubleSide, envMapIntensity: 1.6, depthWrite: false }),
    pvPanel: flat('#0f1b2c', 0.2, 0.6, { envMapIntensity: 1.7 }),
    pvBack: flat('#3a4048', 0.7, 0.3),
    steelWhite: flat('#eef1f4', 0.32, 0.6),
    steelSilver: flat('#c7d0d6', 0.28, 0.66),
    steelDark: flat('#434a50', 0.45, 0.55),
    steelBlue: flat('#2f5f8a', 0.4, 0.5),
    // 식생 · 목재 기둥
    trunk: pbr(textures, 'soil', { color: '#8a745d', ao: 0.8 }),
    leafA: flat('#5f8a4c', 0.88, 0.0, { flatShading: true }),
    leafB: flat('#7ca557', 0.88, 0.0, { flatShading: true }),
    leafPine: flat('#47684a', 0.9, 0.0, { flatShading: true }),
    leafWillow: flat('#8aa85e', 0.86, 0.0, { side: THREE.DoubleSide }),
    leafIvy: flat('#4f7d43', 0.9, 0.0, { side: THREE.DoubleSide }),
    leafReed: flat('#a3a86a', 0.88, 0.0, { side: THREE.DoubleSide }),
    reedPlume: flat('#d9c9a0', 0.9, 0.0, { side: THREE.DoubleSide }),
    // 소품
    lampPole: flat('#3b4248', 0.5, 0.5),
    lampGlow: flat('#fff3d6', 0.35, 0.1, { emissive: new THREE.Color('#ffe9b8'), emissiveIntensity: 0.55 }),
    signPost: flat('#4a5157', 0.5, 0.55),
    benchWood: pbr(textures, 'wood', { color: '#b98a5f', ao: 0.6 }),
    // 수반 수면
    poolWater: poolWater({ repeat: 2.5 }),
    poolWaterLarge: poolWater({ repeat: 5, color: '#356069' }),
    poolWaterShallow: poolWater({ repeat: 3, color: '#4b7b72', opacity: 0.82 }),
  };

  return {
    M,
    waterTextures,
    update(time) {
      for (let i = 0; i < waterTextures.length; i++) {
        const t = waterTextures[i];
        t.offset.x = (time * 0.012 * (i % 2 ? -1 : 1)) % 1;
        t.offset.y = (time * 0.009 + i * 0.13) % 1;
      }
    },
  };
}
