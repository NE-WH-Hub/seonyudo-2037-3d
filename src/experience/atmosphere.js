// 선유도 v2 — 4단계: 4계절 · 시간대(아침/낮/노을/밤) 분위기 + 야간 조명
//  · 계절(봄/여름/가을/겨울): 식생 재질 색·나뭇잎/대나무 잎 카드 텍스처 팔레트(같은 캔버스 재도색) · 대나무 줄기 · 연못 물빛 · 지반 틴트
//    → 재질 색은 실시간 lerp, 텍스처는 캔버스 재사용(메모리 증가 0 · 새 지오메트리/텍스처 생성 0)
//  · 시간대: environment.setTimeOfDay(프리셋 보간) + 야간 점등(가로등·석등·선유교 경관등 불빛 Points, 건물 창문 emissive, 등기구 emissive)
//  · Three.js 전용 — 검증 스크립트는 순수 JS 상수(SEASONS/TIME)만 별도 확인한다.

import * as THREE from 'three';

export const SEASONS = ['spring', 'summer', 'autumn', 'winter'];
export const SEASON_LABEL = { spring: '봄', summer: '여름', autumn: '가을', winter: '겨울' };

// 식생 재질(M 키) 계절 색 — summer 는 기본값(생성 시 색) 그대로
const VEG_COLORS = {
  spring: {
    leafCanopyA: '#f2a9c4', leafCanopyB: '#f8c9d8', leafCanopyPine: '#5f8f56', leafCanopyWillow: '#a8cc74',
    leafA: '#7fae5a', leafB: '#93bd68', leafPine: '#4f7a52', leafWillow: '#93b968', leafIvy: '#6f9f60',
    leafReed: '#b7c67e', reedPlume: '#f4d6de', lilyPad: '#6aa35a', lotusLeaf: '#7bb16a', duckweed: '#9cc074',
    flowerYellow: '#f5d766', flowerPink: '#f6a9c4', flowerWhite: '#fbf8f0', lotusBloom: '#f6b3c8', lotusBloomWhite: '#fbf2f4',
    irisBloom: '#9a82d4', meadow: '#d6ead0', leaves: '#d9cfc0',
  },
  autumn: {
    leafCanopyA: '#c25526', leafCanopyB: '#d99532', leafCanopyPine: '#46663f', leafCanopyWillow: '#d9b23c',
    leafA: '#c98a3c', leafB: '#d7a044', leafPine: '#4a6a44', leafWillow: '#d3aa3c', leafIvy: '#b65a2c',
    leafReed: '#c2a250', reedPlume: '#ead08a', lilyPad: '#8c8a46', lotusLeaf: '#9a8f4c', duckweed: '#b0a04c',
    flowerYellow: '#e9b24a', flowerPink: '#d47a7a', flowerWhite: '#e8dcc8', lotusBloom: '#d98a8a', lotusBloomWhite: '#eadfd2',
    irisBloom: '#8a6cb0', meadow: '#d9c48c', leaves: '#d9b27a',
  },
  winter: {
    leafCanopyA: '#8b908c', leafCanopyB: '#a7aba6', leafCanopyPine: '#40585a', leafCanopyWillow: '#9aa39a',
    leafA: '#87907c', leafB: '#98a096', leafPine: '#415a58', leafWillow: '#9aa39a', leafIvy: '#7f8c82',
    leafReed: '#cfc8b2', reedPlume: '#e6e0d2', lilyPad: '#8a9a94', lotusLeaf: '#94a09a', duckweed: '#9aaaa4',
    flowerYellow: '#d8cfc0', flowerPink: '#d8c8cc', flowerWhite: '#f2f1ee', lotusBloom: '#c8b8bc', lotusBloomWhite: '#eeeeec',
    irisBloom: '#9c98b0', meadow: '#cdd6d8', leaves: '#d5d2c8',
  },
};
export const VEG_KEYS = Object.keys(VEG_COLORS.spring);

// 잎 카드 텍스처 팔레트 (같은 캔버스 재도색)
const TEX_PALETTES = {
  leaf: {
    spring: { hue0: 328, hueSpan: 40, sat0: 40, satSpan: 26, lit0: 58, litSpan: 22, rim: 10 },
    summer: { hue0: 86, hueSpan: 28, sat0: 30, satSpan: 18, lit0: 24, litSpan: 20, rim: 8 },
    autumn: { hue0: 12, hueSpan: 42, sat0: 58, satSpan: 24, lit0: 34, litSpan: 22, rim: 10 },
    winter: { hue0: 38, hueSpan: 24, sat0: 10, satSpan: 8, lit0: 62, litSpan: 20, rim: 8 },
  },
  needle: {
    spring: { hue0: 108, hueSpan: 24, sat0: 36, satSpan: 14, lit0: 24, litSpan: 18 },
    summer: { hue0: 128, hueSpan: 24, sat0: 34, satSpan: 14, lit0: 18, litSpan: 16 },
    autumn: { hue0: 96, hueSpan: 26, sat0: 34, satSpan: 14, lit0: 22, litSpan: 16 },
    winter: { hue0: 150, hueSpan: 20, sat0: 20, satSpan: 10, lit0: 30, litSpan: 16 },
  },
  willow: {
    spring: { hue0: 72, hueSpan: 24, sat0: 44, satSpan: 16, lit0: 40, litSpan: 18, strokeHue: 72, strokeSat: 34, strokeLit: 30 },
    summer: { hue0: 80, hueSpan: 22, sat0: 34, satSpan: 14, lit0: 24, litSpan: 18, strokeHue: 76, strokeSat: 32, strokeLit: 26 },
    autumn: { hue0: 40, hueSpan: 16, sat0: 52, satSpan: 16, lit0: 44, litSpan: 18, strokeHue: 40, strokeSat: 34, strokeLit: 28 },
    winter: { hue0: 52, hueSpan: 14, sat0: 14, satSpan: 8, lit0: 56, litSpan: 18, strokeHue: 40, strokeSat: 14, strokeLit: 40 },
  },
  ivy: {
    spring: { hue0: 92, hueSpan: 36, sat0: 38, satSpan: 20, lit0: 36, litSpan: 20, strokeH: 80, strokeS: 28, strokeL: 28 },
    summer: { hue0: 88, hueSpan: 44, sat0: 30, satSpan: 20, lit0: 20, litSpan: 20, strokeH: 80, strokeS: 28, strokeL: 26 },
    autumn: { hue0: 22, hueSpan: 38, sat0: 50, satSpan: 22, lit0: 34, litSpan: 20, strokeH: 36, strokeS: 30, strokeL: 26 },
    winter: { hue0: 60, hueSpan: 26, sat0: 14, satSpan: 8, lit0: 48, litSpan: 20, strokeH: 40, strokeS: 14, strokeL: 32 },
  },
  bamboo: {
    spring: { hue0: 86, hueSpan: 30, sat0: 46, satSpan: 20, lit0: 40, litSpan: 20, branchH: 78, branchS: 34, branchL: 34 },
    summer: { hue0: 82, hueSpan: 36, sat0: 42, satSpan: 22, lit0: 32, litSpan: 22, branchH: 70, branchS: 32, branchL: 28 },
    autumn: { hue0: 36, hueSpan: 28, sat0: 56, satSpan: 18, lit0: 38, litSpan: 20, branchH: 42, branchS: 36, branchL: 30 },
    winter: { hue0: 66, hueSpan: 24, sat0: 16, satSpan: 10, lit0: 52, litSpan: 20, branchH: 44, branchS: 16, branchL: 38 },
  },
};

// 확장 정원 자체 재질(seasonRole) 계절 색
const ROLE_COLORS = {
  bambooCulm: { spring: '#84ad50', summer: '#6f9a42', autumn: '#c3a044', winter: '#9aa674' },
  bambooLeafTint: { spring: '#ffffff', summer: '#ffffff', autumn: '#ffe9cf', winter: '#eef4f8' },
  pondWater: { spring: '#4e8f8a', summer: '#3f7570', autumn: '#4a7c78', winter: '#8fb6c4' },
  tgwFloor: { spring: '#d2b183', summer: '#c9a56f', autumn: '#cba269', winter: '#c2b6a2' },
  // v5.1 직각 격자 중정 — 화단 블룸 3색(계절 색조 연동)
  tgwBloomA: { spring: '#f6bcd4', summer: '#ef86ae', autumn: '#e39a52', winter: '#d5ccc4' },
  tgwBloomB: { spring: '#f8ed9a', summer: '#f2d24a', autumn: '#ecb43a', winter: '#cfc8b8' },
  tgwBloomC: { spring: '#ece7ff', summer: '#d8c8f5', autumn: '#cba2da', winter: '#cfccd2' },
  waterfallTint: { spring: '#cfe9f4', summer: '#bfe0f2', autumn: '#f2dcc0', winter: '#dcecf4' },
  // 피크닉 잔디밭 & 꽃밭(4단계 추가)
  picnicLawn: { spring: '#b9dd8c', summer: '#9fce72', autumn: '#c3bd76', winter: '#c8d2c4' },
  flowerTuft: { spring: '#7fb85a', summer: '#6fae52', autumn: '#a3983f', winter: '#93a08f' },
  picnicBloom: { spring: '#ffffff', summer: '#ffffff', autumn: '#efd4b0', winter: '#b9b3ae' },
};
// GLB·기타 재질 공통 틴트(곱) — 계절 색조
const GLB_TINT = {
  spring: new THREE.Color(1.05, 1.03, 0.99),
  summer: new THREE.Color(1.0, 1.0, 1.0),
  autumn: new THREE.Color(1.20, 0.95, 0.66),
  winter: new THREE.Color(0.89, 0.95, 1.02),
};
const TERRAIN_TINT = {
  spring: new THREE.Color(1.0, 1.012, 0.985),
  summer: new THREE.Color(1.0, 1.0, 1.0),
  autumn: new THREE.Color(1.02, 0.965, 0.90),
  winter: new THREE.Color(0.90, 0.95, 1.03),
};

function glowTexture() {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 64;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(32, 32, 1, 32, 32, 31);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.25, 'rgba(255,236,196,0.85)');
  grd.addColorStop(0.6, 'rgba(255,206,130,0.28)');
  grd.addColorStop(1, 'rgba(255,190,100,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function createAtmosphere(opts) {
  const { scene, env, matLib, landscape, terrainMat, lightSources } = opts;
  const M = matLib ? matLib.M : null;
  const state = { season: 'summer', timeOfDay: 'day' };

  // ── 계절 색 타깃 ───────────────────────────────────────────────────────────
  const targets = [];          // { color, target, summer, seasonColors: {spring, autumn, winter} }
  const addColorTarget = (color, seasonColors, summerHex) => {
    const summer = summerHex ? new THREE.Color(summerHex) : color.clone();
    targets.push({ color, summer, target: summer.clone(), seasonColors: {
      spring: new THREE.Color(seasonColors.spring || '#' + summer.getHexString()),
      autumn: new THREE.Color(seasonColors.autumn || '#' + summer.getHexString()),
      winter: new THREE.Color(seasonColors.winter || '#' + summer.getHexString()),
    } });
  };
  if (M) {
    for (const k of VEG_KEYS) {
      if (!M[k] || !M[k].color) continue;
      addColorTarget(M[k].color, { spring: VEG_COLORS.spring[k], autumn: VEG_COLORS.autumn[k], winter: VEG_COLORS.winter[k] }, '#' + M[k].color.getHexString());
    }
  }
  // 확장 정원 재질(seasonRole)
  const tgwMats = (landscape && landscape.timeGardenWest && landscape.timeGardenWest.materials) || {};
  const roleTargets = {};
  const trackRole = (mat, role, prop) => {
    if (!mat) return;
    if (Array.isArray(mat)) { for (const mm of mat) trackRole(mm, role, prop); return; }
    const rc = ROLE_COLORS[role];
    if (!rc) return;
    const isUniform = prop === 'uniform';
    const cur = isUniform ? mat.uniforms.uTint.value : mat.color;
    const summerHex = '#' + cur.getHexString();
    const t = { color: cur, summer: cur.clone(), target: cur.clone(), seasonColors: {
      spring: new THREE.Color(role === 'bambooLeafTint' ? rc.spring : (rc.spring || summerHex)),
      autumn: new THREE.Color(role === 'bambooLeafTint' ? rc.autumn : (rc.autumn || summerHex)),
      winter: new THREE.Color(role === 'bambooLeafTint' ? rc.winter : (rc.winter || summerHex)),
    } };
    targets.push(t);
    roleTargets[role] = t;
  };
  if (tgwMats.culmMat) trackRole(tgwMats.culmMat, 'bambooCulm');
  if (tgwMats.leafMat) trackRole(tgwMats.leafMat, 'bambooLeafTint');
  if (tgwMats.pondMat) trackRole(tgwMats.pondMat, 'pondWater');
  if (tgwMats.floorMat) trackRole(tgwMats.floorMat, 'tgwFloor');
  if (tgwMats.fallMat) trackRole(tgwMats.fallMat, 'waterfallTint', 'uniform');
  if (tgwMats.bloomMatA) trackRole(tgwMats.bloomMatA, 'tgwBloomA');
  if (tgwMats.bloomMatB) trackRole(tgwMats.bloomMatB, 'tgwBloomB');
  if (tgwMats.bloomMatC) trackRole(tgwMats.bloomMatC, 'tgwBloomC');
  // 피크닉 잔디밭 & 꽃밭 재질
  const pmMats = (opts.picnicMeadow && opts.picnicMeadow.materials) || {};
  if (pmMats.picnicLawn) trackRole(pmMats.picnicLawn, 'picnicLawn');
  if (pmMats.flowerTuft) trackRole(pmMats.flowerTuft, 'flowerTuft');
  if (pmMats.picnicBloom) trackRole(pmMats.picnicBloom, 'picnicBloom');
  let terrainTarget = null;
  if (terrainMat && terrainMat.color) {
    addColorTarget(terrainMat.color, {}, '#' + terrainMat.color.getHexString());
    terrainTarget = targets[targets.length - 1];
  }

  // ── 잎 카드 텍스처(캔버스) 수집 ──────────────────────────────────────────────
  const canvasTextures = [];   // { role, tex }
  if (landscape && landscape.group) {
    const seen = new Set();
    landscape.group.traverse((o) => {
      if (!o.isMesh || !o.material) return;
      const mat = Array.isArray(o.material) ? o.material[0] : o.material;
      if (!mat || !mat.map || !mat.map.userData || !mat.map.userData.seasonCanvas) return;
      const tex = mat.map;
      if (seen.has(tex)) return;
      seen.add(tex);
      let role = 'leaf';
      const nm = (o.name || '') + ' ' + (mat.name || '');
      if (nm.indexOf('needle') >= 0) role = 'needle';
      else if (nm.indexOf('willow') >= 0 && nm.indexOf('card') >= 0) role = 'leaf';
      else if (nm.indexOf('droop') >= 0 || nm.indexOf('drape') >= 0) role = 'willow';
      else if (nm.indexOf('ivy') >= 0 || nm.indexOf('vine') >= 0) role = 'ivy';
      else if (nm.indexOf('bamboo-leaf') >= 0 || nm === 'tgw-bamboo-leaf') role = 'bamboo';
      canvasTextures.push({ role, tex });
    });
  }

  // ── GLB·기타 메시 재질 틴트 ──────────────────────────────────────────────────
  const glbTargets = [];
  if (landscape && landscape.group) {
    const trackedMats = new Set();
    if (M) for (const k of Object.keys(M)) if (M[k] && M[k].isMaterial) trackedMats.add(M[k]);
    const seen = new Set();
    landscape.group.traverse((o) => {
      if (!o.isInstancedMesh || !o.material) return;
      const mat = Array.isArray(o.material) ? o.material[0] : o.material;
      if (!mat || !mat.color || !mat.isMeshStandardMaterial) return;
      if (trackedMats.has(mat) || seen.has(mat)) return;
      if (mat.userData && (mat.userData.seasonRole || mat.userData.nightGlow)) return;
      seen.add(mat);
      glbTargets.push({ color: mat.color, summer: mat.color.clone(), target: mat.color.clone() });
    });
  }

  // ── 야간 조명 타깃 ───────────────────────────────────────────────────────────
  const nightTargets = [];     // { mat, day, night, baseEmissive, nightEmissive }
  const addNightMat = (mat, dayInt, nightInt, nightEmissiveHex) => {
    if (!mat) return;
    nightTargets.push({
      mat, day: dayInt, night: nightInt, cur: dayInt,
      baseEmissive: mat.emissive ? mat.emissive.clone() : null,
      nightEmissive: nightEmissiveHex ? new THREE.Color(nightEmissiveHex) : null,
    });
  };
  if (M) {
    addNightMat(M.lampGlow, 0.55, 2.9, '#ffe1a8');
    addNightMat(M.lanternGlow, 0.50, 2.7, '#ffd896');
    addNightMat(M.glassBlue, 0.0, 0.95, '#ffd49a');
    addNightMat(M.glassBlueDark, 0.0, 0.85, '#ffcf8f');
    addNightMat(M.glassGreen, 0.0, 0.55, '#ffdca8');
  }
  if (tgwMats.glowMat) {
    const ng = tgwMats.glowMat.userData.nightGlow || { day: 0.42, night: 2.6 };
    addNightMat(tgwMats.glowMat, ng.day, ng.night, '#ffd08a');
  }
  // 우리가 만든 야간 불빛 재질이 있는 메시가 있으면 함께(확장 정원 석등)
  if (landscape && landscape.group) {
    landscape.group.traverse((o) => {
      if (!o.isMesh || !o.material || !o.material.userData || !o.material.userData.nightGlow) return;
      if (nightTargets.some((n) => n.mat === o.material)) return;
      const ng = o.material.userData.nightGlow;
      addNightMat(o.material, ng.day, ng.night, null);
    });
  }

  // ── 야간 불빛 Points (가로등 · 석등 · 선유교 경관등) ─────────────────────────
  let nightPoints = null;
  let nightMat = null;
  {
    const src = lightSources || [];
    if (src.length) {
      const pos = new Float32Array(src.length * 3);
      const col = new Float32Array(src.length * 3);
      for (let i = 0; i < src.length; i++) {
        const s = src[i];
        pos[i * 3] = s.x; pos[i * 3 + 1] = s.y; pos[i * 3 + 2] = s.z;
        const c = s.color || [1.0, 0.86, 0.62];
        col[i * 3] = c[0]; col[i * 3 + 1] = c[1]; col[i * 3 + 2] = c[2];
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      nightMat = new THREE.PointsMaterial({
        map: glowTexture(), size: 5.2, sizeAttenuation: true, vertexColors: true,
        transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
      });
      nightMat.name = 'night-glow-points';
      nightPoints = new THREE.Points(g, nightMat);
      nightPoints.name = 'night-lights';
      nightPoints.frustumCulled = false;
      nightPoints.renderOrder = 4;
      nightPoints.visible = false;
      scene.add(nightPoints);
    }
  }

  let nightCur = 0;

  function applySeasonTargets(key) {
    for (const t of targets) {
      if (key === 'summer') t.target.copy(t.summer);
      else t.target.copy(t.seasonColors[key]);
    }
    for (const g of glbTargets) tgtMul(g.target, g.summer, GLB_TINT[key]);
    if (terrainTarget) terrainTarget.target.copy(TERRAIN_TINT[key]);
    // 텍스처는 같은 캔버스에 즉시 재도색
    for (const ct of canvasTextures) {
      const pal = TEX_PALETTES[ct.role] && TEX_PALETTES[ct.role][key];
      if (pal) ct.tex.userData.seasonCanvas.draw(pal);
    }
  }
  function tgtMul(target, base, mul) {
    target.setRGB(Math.min(1.6, base.r * mul.r), Math.min(1.6, base.g * mul.g), Math.min(1.6, base.b * mul.b));
  }

  function setSeason(key, instant) {
    if (SEASONS.indexOf(key) < 0) return false;
    state.season = key;
    applySeasonTargets(key);
    if (key === 'summer') for (const g of glbTargets) g.target.copy(g.summer);
    if (key === 'summer') { /* terrain target = summer */ }
    if (instant) {
      for (const t of targets) t.color.copy(t.target);
      for (const g of glbTargets) g.color.copy(g.target);
      for (const n of nightTargets) { n.cur = nightCur > 0.5 ? n.night : n.day; applyNightMat(n); }
    }
    return true;
  }
  function applyNightMat(n) {
    n.mat.emissiveIntensity = n.cur;
    if (n.mat.emissive) {
      if (n.nightEmissive && nightCur > 0.001) {
        if (!n._savedEmissive) n._savedEmissive = n.baseEmissive.clone();
        n.mat.emissive.copy(n._savedEmissive).lerp(n.nightEmissive, nightCur);
      }
    }
  }
  function setTimeOfDay(key, instant) {
    if (!env || !env.TIME_PRESETS || !env.TIME_PRESETS[key]) return false;
    state.timeOfDay = key;
    env.setTimeOfDay(key, instant);
    if (instant && env.night != null) {
      nightCur = env.night;
      applyNight(1);
    }
    return true;
  }
  function applyNight(k) {
    // k: 보간 계수
    const targetNight = env.night;
    nightCur += (targetNight - nightCur) * (k == null ? 1 : k);
    for (const n of nightTargets) {
      const want = n.day + (n.night - n.day) * nightCur;
      n.cur = want;
      applyNightMat(n);
    }
    if (nightMat) {
      nightMat.opacity = 0.95 * nightCur;
      if (nightPoints) nightPoints.visible = nightCur > 0.02;
    }
  }

  const _tmp = new THREE.Color();
  function update(dt) {
    const k = dt ? Math.min(1, 1 - Math.exp(-dt * 2.4)) : 1;
    for (const t of targets) t.color.lerp(t.target, k);
    for (const g of glbTargets) g.color.lerp(g.target, k);
    applyNight(k);
  }

  // 초기 상태 = 여름 · 낮 (기본 씬과 동일)
  setSeason('summer', true);

  return {
    state,
    setSeason, setTimeOfDay, update,
    get night() { return nightCur; },
    snapshot() {
      return {
        season: state.season, seasonLabel: SEASON_LABEL[state.season],
        timeOfDay: state.timeOfDay,
        night: +nightCur.toFixed(3),
        nightLights: !!(nightPoints && nightPoints.visible),
        nightPointCount: nightPoints ? nightPoints.geometry.attributes.position.count : 0,
        seasonTargets: targets.length, glbTargets: glbTargets.length, canvasTextures: canvasTextures.length,
        nightMaterials: nightTargets.length,
        glowOpacity: nightMat ? +nightMat.opacity.toFixed(3) : 0,
        leafCanopyA: M ? '#' + M.leafCanopyA.color.getHexString() : null,
        culm: tgwMats.culmMat ? '#' + tgwMats.culmMat.color.getHexString() : null,
        terrain: terrainMat ? '#' + terrainMat.color.getHexString() : null,
        picnicLawn: pmMats.picnicLawn ? '#' + pmMats.picnicLawn.color.getHexString() : null,
      };
    },
  };
}
