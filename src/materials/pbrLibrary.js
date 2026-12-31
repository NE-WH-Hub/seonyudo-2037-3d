// 선유도 v2 — 3단계 CC0 PBR 재질 라이브러리 (Three.js)
// · Poly Haven CC0 텍스처 세트(diff · normal(GL) · ARM=AO/Roughness/Metalness)로
//   MeshStandardMaterial 을 구성한다. 지오메트리 UV 는 월드 미터 기준 타일링(buildKit.uvTile).
// · 텍스처 미로드 시에도 앱이 계속 동작하도록 평면 색 폴백을 둔다.

import * as THREE from 'three';

function pbr(T, key, opt) {
  const o = Object.assign({ color: '#ffffff', roughness: 1.0, metalness: 1.0, normalScale: 1.0, side: THREE.FrontSide, flatShading: false }, opt || {});
  const set = T && T[key] && T[key].maps ? T[key].maps : null;
  if (!set || !set.diff || !set.nor || !set.arm) {
    return new THREE.MeshStandardMaterial({ color: o.color === '#ffffff' ? '#c9c6bf' : o.color, roughness: 0.88, metalness: 0.02, side: o.side, flatShading: o.flatShading });
  }
  // 무광 표면은 반사 환경맵을 쓰지 않는다(전면 IBL 비용 절감) — 유리·금속·수면만 envMap.
  return new THREE.MeshStandardMaterial({
    color: o.color,
    map: set.diff, normalMap: set.nor,
    roughnessMap: set.arm, metalnessMap: set.arm,
    roughness: o.roughness, metalness: o.metalness,
    normalScale: new THREE.Vector2(o.normalScale, o.normalScale),
    side: o.side, flatShading: o.flatShading,
  });
}

function flat(color, roughness, metalness, extra) {
  return new THREE.MeshStandardMaterial(Object.assign({ color, roughness, metalness: metalness || 0 }, extra || {}));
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

export function createStage3Materials(textures, envTexture) {
  const waterNormalBase = createWaterNormalTexture(128);
  const waterTextures = [];
  const env = envTexture || null;
  const poolWater = (opts) => {
    const o = Object.assign({ repeat: 3, color: '#3a6e75', opacity: 0.9 }, opts || {});
    const nrm = waterNormalBase.clone();
    nrm.needsUpdate = true;
    nrm.repeat.set(o.repeat, o.repeat);
    waterTextures.push(nrm);
    return new THREE.MeshStandardMaterial({
      color: o.color, roughness: 0.07, metalness: 0.45, transparent: true, opacity: o.opacity,
      normalMap: nrm, normalScale: new THREE.Vector2(0.55, 0.55),
      envMap: env, envMapIntensity: 1.7, depthWrite: false,
    });
  };

  // 알베도 텍스처 없이 색 + 노멀 + ARM(거칠기) 만 쓰는 틴트 재질 (쿨그레이 콘크리트 등)
  const tinted = (key, color) => {
    const set = textures && textures[key] && textures[key].maps ? textures[key].maps : null;
    if (!set || !set.nor || !set.arm) return new THREE.MeshStandardMaterial({ color, roughness: 0.86, metalness: 0.02 });
    return new THREE.MeshStandardMaterial({ color, normalMap: set.nor, roughnessMap: set.arm, metalnessMap: set.arm, roughness: 1.0, metalness: 1.0, normalScale: new THREE.Vector2(0.85, 0.85) });
  };

  const M = {
    // 콘크리트 계열 (노출 콘크리트)
    concrete: pbr(textures, 'concrete', { color: '#f2f0ea', normalScale: 0.9 }),
    concretePale: pbr(textures, 'concrete', { color: '#fcfbf8', normalScale: 0.8 }),
    concreteDark: pbr(textures, 'concrete', { color: '#c9c7c0', normalScale: 0.9 }),
    concreteBlue: tinted('concrete', '#c8d2d8'),   // 검문소 회백 콘크리트 (쿨그레이 프리캐스트 — 노멀·ARM 만 사용)
    concreteWarm: pbr(textures, 'concrete', { color: '#f4efe6', normalScale: 0.9 }),
    // 화강암
    granite: pbr(textures, 'granite', { color: '#f6f4ef', normalScale: 0.7 }),
    graniteDark: pbr(textures, 'granite', { color: '#cfccc5', normalScale: 0.7 }),
    // 적벽돌
    brick: pbr(textures, 'brick', { color: '#ffffff', normalScale: 1.1 }),
    // v3.8 정문 보도블록 (붉은/황토 점토블록 포장 — 적벽돌 텍스처에 따뜻한 황토 틴트)
    brickPaving: pbr(textures, 'brick', { color: '#d9a184', normalScale: 0.9 }),
    // 코르텐 강판
    corten: pbr(textures, 'corten', { color: '#f8efe4', normalScale: 1.2 }),
    // 목재
    wood: pbr(textures, 'wood', { color: '#f2e5c9', normalScale: 0.9 }),
    woodDark: pbr(textures, 'wood', { color: '#b59670', normalScale: 0.9 }),
    woodWarm: pbr(textures, 'wood', { color: '#e8c896', normalScale: 0.9 }),
    // 아스팔트
    asphalt: pbr(textures, 'asphalt', { color: '#c9ccd0', normalScale: 0.8 }),
    asphaltBus: pbr(textures, 'asphalt', { color: '#93b4d8', normalScale: 0.8 }),
    // 토양
    soil: pbr(textures, 'soil', { color: '#cdbba3', normalScale: 0.9 }),
    // 지붕 기와 (콘크리트 텍스처 어두운 틴트)
    roofTile: pbr(textures, 'concrete', { color: '#5e636b', normalScale: 0.8 }),
    roofTileRidge: pbr(textures, 'concrete', { color: '#474b53', normalScale: 0.8 }),
    // 유리 · 금속 · PV (envMap 반사)
    glassBlue: flat('#5d8fb3', 0.12, 0.55, { transparent: true, opacity: 0.74, side: THREE.DoubleSide, envMap: env, envMapIntensity: 1.25 }),
    glassBlueDark: flat('#3a6083', 0.14, 0.6, { transparent: true, opacity: 0.84, side: THREE.DoubleSide, envMap: env, envMapIntensity: 1.2 }),
    glassGreen: flat('#d8efe9', 0.08, 0.2, { transparent: true, opacity: 0.32, side: THREE.DoubleSide, depthWrite: false, envMap: env, envMapIntensity: 1.3 }),
    pvPanel: flat('#13233a', 0.2, 0.55, { envMap: env, envMapIntensity: 1.5 }),
    pvBack: flat('#4a515a', 0.7, 0.3),
    steelWhite: flat('#f3f5f7', 0.32, 0.55, { envMap: env, envMapIntensity: 0.9 }),
    steelSilver: flat('#d2dae0', 0.28, 0.6, { envMap: env, envMapIntensity: 1.0 }),
    steelDark: flat('#4c545b', 0.45, 0.5, { envMap: env, envMapIntensity: 0.8 }),
    steelBlue: flat('#376d9c', 0.4, 0.5, { envMap: env, envMapIntensity: 0.9 }),
    // 식생 · 목재 기둥
    trunk: pbr(textures, 'soil', { color: '#a08a72', normalScale: 0.8 }),
    leafA: flat('#4b743c', 0.88, 0.0, { flatShading: true }),
    leafB: flat('#628b46', 0.88, 0.0, { flatShading: true }),
    leafPine: flat('#3e5c40', 0.9, 0.0, { flatShading: true }),
    leafWillow: flat('#6d8749', 0.86, 0.0, { side: THREE.DoubleSide }),
    // v3.1 교목·수양버들 유기적 수관 (정점 AO 그라디언트 × 인스턴스 색조 변주 — 매끄러운 법선)
    leafCanopyA: flat('#436935', 0.92, 0.0, { vertexColors: true }),
    leafCanopyB: flat('#557d3f', 0.92, 0.0, { vertexColors: true }),
    leafCanopyPine: flat('#39583f', 0.93, 0.0, { vertexColors: true }),
    leafCanopyWillow: flat('#5f7a40', 0.9, 0.0, { vertexColors: true }),
    leafIvy: flat('#467040', 0.9, 0.0, { side: THREE.DoubleSide }),
    leafReed: flat('#9aa062', 0.88, 0.0, { side: THREE.DoubleSide }),
    reedPlume: flat('#dccfa8', 0.9, 0.0, { side: THREE.DoubleSide }),
    // 소품
    lampPole: flat('#424a51', 0.5, 0.5, { envMap: env, envMapIntensity: 0.7 }),
    lampGlow: flat('#fff3d6', 0.35, 0.1, { emissive: new THREE.Color('#ffe9b8'), emissiveIntensity: 0.55 }),
    signPost: flat('#4f575e', 0.5, 0.55),
    benchWood: pbr(textures, 'wood', { color: '#c49a6c' }),
    // 수반 수면
    poolWater: poolWater({ repeat: 2.5 }),
    poolWaterLarge: poolWater({ repeat: 5, color: '#3f717a' }),
    poolWaterShallow: poolWater({ repeat: 3, color: '#568a80', opacity: 0.82 }),
    // ── v3.7 추가 CC0 PBR 재질 (새 텍스처 5세트 활용) ──
    pebble: pbr(textures, 'pebble', { color: '#ded7c8', normalScale: 1.0 }),
    pebbleDark: pbr(textures, 'pebble', { color: '#a89c8a', normalScale: 1.1 }),
    mud: pbr(textures, 'mud', { color: '#b7ac97', normalScale: 1.0 }),
    leaves: pbr(textures, 'leaves', { color: '#cfc3a6', normalScale: 1.0 }),
    meadow: pbr(textures, 'meadow', { color: '#cfe2b2', normalScale: 0.9 }),
    rockmoss: pbr(textures, 'rockmoss', { color: '#e8eadc', normalScale: 1.1 }),
    // 계류·연못 물 (얕은 물결 노멀맵)
    streamWater: poolWater({ repeat: 2, color: '#4b8078', opacity: 0.88 }),
    pondWater: poolWater({ repeat: 2.2, color: '#3f7570', opacity: 0.9 }),
    // 수생식물 · 꽃 · 소품
    lilyPad: flat('#4c7e42', 0.62, 0.0, { side: THREE.DoubleSide }),
    lotusLeaf: flat('#56874a', 0.66, 0.0, { side: THREE.DoubleSide }),
    lotusBloom: flat('#f0a8bd', 0.72, 0.0, { emissive: new THREE.Color('#5a2333'), emissiveIntensity: 0.12 }),
    lotusBloomWhite: flat('#f7eef0', 0.72, 0.0),
    irisBloom: flat('#8a6cc8', 0.7, 0.0),
    duckweed: flat('#7fa85a', 0.7, 0.0, { side: THREE.DoubleSide }),
    parasolCream: flat('#ece2c8', 0.82, 0.0, { side: THREE.DoubleSide }),
    parasolRust: flat('#b9583f', 0.82, 0.0, { side: THREE.DoubleSide }),
    flowerYellow: flat('#f2cf4a', 0.75, 0.0),
    flowerPink: flat('#e890ab', 0.75, 0.0),
    flowerWhite: flat('#f4f1e6', 0.75, 0.0),
    lanternGlow: flat('#ffe7b0', 0.4, 0.0, { emissive: new THREE.Color('#ffdf9e'), emissiveIntensity: 0.5 }),
    bedSoil: pbr(textures, 'soil', { color: '#8f7a60', normalScale: 1.0 }),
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
