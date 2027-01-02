// 선유도 v2 — 6단계(v6.1 울트라): 날씨 · 생태 · 한강 생동감 (절차 지오메트리 · 외부 에셋 0)
//  · 날씨 3종 토글(clear / rain / snow) — ☰ 메뉴 날씨 · 해시 #weather=clear|rain|snow · setWeather(key)
//      🌧️ 비  : 3D 빗줄기 파티클 1,900(카메라 주변 낙하·바람 기울기) + 수면 빗방울 파문 링 64(인스턴스드 1콜)
//               + 습윤 분위기(environment.setWeatherMood — 안개·광량·하늘/수면 색조 어둡게)
//      ❄️ 눈  : 부드럽게 흩날리는 눈송이 1,650(사인 드리프트) + 겨울 안개감(안개 1.7배·푸른 색조)
//  · 생태  : 한강 위를 선회하는 갈매기 군무 14마리(몸통+좌우 날개 인스턴스드 3콜 · 날갯짓)
//            계절 입자 620(봄 벚꽃잎 / 가을 단풍잎 / 여름 밤 반딧불 / 겨울 숨김) · 한강 수면 반짝임 스파클 460
//  · 모든 파티클은 카메라 주변에서 순환(무한 재사용) — 드로우콜 추가는 날씨별 최대 8콜 이내.

import * as THREE from 'three';

export const WEATHERS = ['clear', 'rain', 'snow'];
export const WEATHER_LABEL = { clear: '☀️ 맑음', rain: '🌧️ 비', snow: '❄️ 눈' };
export const RAIN_COUNT = 1900;
export const SNOW_COUNT = 1650;
export const RIPPLE_COUNT = 64;
export const GULL_COUNT = 14;
export const SEASONAL_COUNT = 620;
export const SPARKLE_COUNT = 460;

// 날씨별 습윤/안개 분위기 — environment.setWeatherMood 로 전달
export const WEATHER_MOOD = {
  clear: { fogMul: 1.0, sunMul: 1.0, hemiMul: 1.0, ambMul: 1.0, cloudMul: 1.0, tint: [1, 1, 1], water: [1, 1, 1] },
  rain: { fogMul: 1.55, sunMul: 0.50, hemiMul: 0.72, ambMul: 0.90, cloudMul: 2.1, tint: [0.70, 0.76, 0.84], water: [0.66, 0.72, 0.80] },
  snow: { fogMul: 1.70, sunMul: 0.78, hemiMul: 0.95, ambMul: 1.05, cloudMul: 1.9, tint: [0.86, 0.90, 0.97], water: [0.86, 0.91, 0.97] },
};

const SEASON_PARTICLES = {
  spring: { mode: 'petal', color: 0xffc0d6, size: 0.34, count: SEASONAL_COUNT },
  summer: { mode: 'firefly', color: 0xd8ff7a, size: 0.24, count: SEASONAL_COUNT },
  autumn: { mode: 'leaf', color: 0xe08a3a, size: 0.42, count: SEASONAL_COUNT },
  winter: { mode: 'none', color: 0xffffff, size: 0.3, count: 0 },
};

function makeCanvas(size, draw) {
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  const g = c.getContext('2d');
  draw(g, size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function rainTexture() {
  return makeCanvas(32, (g) => {
    const grd = g.createLinearGradient(0, 0, 0, 32);
    grd.addColorStop(0, 'rgba(255,255,255,0)');
    grd.addColorStop(0.35, 'rgba(220,236,255,0.85)');
    grd.addColorStop(0.85, 'rgba(255,255,255,0.95)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd;
    g.fillRect(13, 0, 6, 32);
  });
}
function flakeTexture() {
  return makeCanvas(64, (g) => {
    const grd = g.createRadialGradient(32, 32, 1, 32, 32, 30);
    grd.addColorStop(0, 'rgba(255,255,255,1)');
    grd.addColorStop(0.45, 'rgba(244,250,255,0.72)');
    grd.addColorStop(1, 'rgba(240,248,255,0)');
    g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
  });
}
function sparkleTexture() {
  return makeCanvas(64, (g) => {
    const grd = g.createRadialGradient(32, 32, 1, 32, 32, 31);
    grd.addColorStop(0, 'rgba(255,255,255,1)');
    grd.addColorStop(0.22, 'rgba(230,248,255,0.55)');
    grd.addColorStop(1, 'rgba(220,244,255,0)');
    g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
    g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(32, 5); g.lineTo(32, 59); g.moveTo(5, 32); g.lineTo(59, 32); g.stroke();
  });
}
function petalTexture() {
  return makeCanvas(64, (g) => {
    g.translate(32, 32); g.rotate(-0.5);
    g.fillStyle = 'rgba(255,255,255,0.95)';
    g.beginPath(); g.ellipse(0, 0, 16, 9, 0, 0, Math.PI * 2); g.fill();
    g.globalCompositeOperation = 'destination-out';
    g.fillStyle = 'rgba(0,0,0,0.55)';
    g.beginPath(); g.ellipse(0, -5, 12, 3.5, 0, 0, Math.PI * 2); g.fill();
  });
}
function leafTexture() {
  return makeCanvas(64, (g) => {
    g.translate(32, 32);
    g.fillStyle = 'rgba(255,255,255,0.96)';
    // 단풍잎 5갈래 실루엣
    g.beginPath();
    for (let k = 0; k < 5; k++) {
      const a0 = -Math.PI / 2 + (k - 2) * 0.62;
      const r1 = k === 2 ? 24 : (k === 1 || k === 3 ? 20 : 14);
      g.lineTo(Math.cos(a0) * r1, Math.sin(a0) * r1);
      const a1 = a0 + 0.31;
      g.lineTo(Math.cos(a1) * 7, Math.sin(a1) * 7);
    }
    g.closePath(); g.fill();
  });
}
function fireflyTexture() {
  return makeCanvas(64, (g) => {
    const grd = g.createRadialGradient(32, 32, 1, 32, 32, 30);
    grd.addColorStop(0, 'rgba(255,255,230,1)');
    grd.addColorStop(0.25, 'rgba(220,255,120,0.75)');
    grd.addColorStop(1, 'rgba(190,255,90,0)');
    g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
  });
}
function ringTexture() {
  return makeCanvas(64, (g) => {
    g.strokeStyle = 'rgba(255,255,255,0.9)';
    g.lineWidth = 5;
    g.beginPath(); g.arc(32, 32, 24, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.35)';
    g.lineWidth = 2;
    g.beginPath(); g.arc(32, 32, 16, 0, Math.PI * 2); g.stroke();
  });
}
function gullWingGeometry() {
  const g = new THREE.BufferGeometry();
  const v = new Float32Array([
    0.0, 0.0, -0.10, 0.0, 0.0, 0.10, 0.30, 0.05, 0.02,
    0.30, 0.05, 0.02, 0.0, 0.0, 0.10, 0.30, 0.05, 0.02,
    0.30, 0.05, 0.02, 0.62, 0.02, 0.10, 0.58, -0.04, -0.02,
    0.30, 0.05, 0.02, 0.62, 0.02, 0.10, 0.30, 0.05, 0.02,
  ]);
  g.setAttribute('position', new THREE.BufferAttribute(v, 3));
  g.computeVertexNormals();
  return g;
}

export function createAmbientFX({ scene, camera, walker, getSeason, getNight, env } = {}) {
  const root = new THREE.Group();
  root.name = 'game-ambient-fx-v61';
  if (scene) scene.add(root);

  const state = { weather: 'clear', season: 'summer', night: 0, gulls: GULL_COUNT, weatherChanges: 0, seasonSwaps: 0 };

  // ── 🌧️ 비 (Points 1,900 — 카메라 주변 박스 순환) ───────────────────────────────────────────
  const RAIN_HALF = 26, RAIN_H = 24;
  const rainPos = new Float32Array(RAIN_COUNT * 3);
  const rainSeed = new Float32Array(RAIN_COUNT);
  for (let i = 0; i < RAIN_COUNT; i++) {
    rainPos[i * 3] = (Math.random() - 0.5) * RAIN_HALF * 2;
    rainPos[i * 3 + 1] = Math.random() * RAIN_H;
    rainPos[i * 3 + 2] = (Math.random() - 0.5) * RAIN_HALF * 2;
    rainSeed[i] = 0.7 + Math.random() * 0.9;
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  const rainMat = new THREE.PointsMaterial({ map: rainTexture(), color: 0xdcebff, size: 1.12, transparent: true, opacity: 0.72, depthWrite: false, blending: THREE.NormalBlending, sizeAttenuation: true, fog: false });
  const rain = new THREE.Points(rainGeo, rainMat);
  rain.name = 'fx-rain-streaks';
  rain.frustumCulled = false;
  rain.renderOrder = 5;
  rain.visible = false;
  root.add(rain);

  // ── ❄️ 눈 (Points 1,650 — 사인 드리프트) ──────────────────────────────────────────────────
  const SNOW_HALF = 19, SNOW_H = 22;
  const snowPos = new Float32Array(SNOW_COUNT * 3);
  const snowSeed = new Float32Array(SNOW_COUNT * 2);
  for (let i = 0; i < SNOW_COUNT; i++) {
    snowPos[i * 3] = (Math.random() - 0.5) * SNOW_HALF * 2;
    snowPos[i * 3 + 1] = Math.random() * SNOW_H;
    snowPos[i * 3 + 2] = (Math.random() - 0.5) * SNOW_HALF * 2;
    snowSeed[i * 2] = 0.8 + Math.random() * 1.5;
    snowSeed[i * 2 + 1] = Math.random() * Math.PI * 2;
  }
  const snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
  const snowMat = new THREE.PointsMaterial({ map: flakeTexture(), color: 0xffffff, size: 0.50, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.NormalBlending, sizeAttenuation: true, fog: false });
  const snow = new THREE.Points(snowGeo, snowMat);
  snow.name = 'fx-snowflakes';
  snow.frustumCulled = false;
  snow.renderOrder = 5;
  snow.visible = false;
  root.add(snow);

  // ── 빗방울 파문 링 (InstancedMesh 64 · 1콜) ────────────────────────────────────────────────
  const rippleGeo = new THREE.PlaneGeometry(1, 1);
  rippleGeo.rotateX(-Math.PI / 2);
  const rippleMat = new THREE.MeshBasicMaterial({ map: ringTexture(), color: 0xdff2ff, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
  const ripples = new THREE.InstancedMesh(rippleGeo, rippleMat, RIPPLE_COUNT);
  ripples.name = 'fx-rain-ripples';
  ripples.frustumCulled = false;
  ripples.renderOrder = 4;
  ripples.visible = false;
  root.add(ripples);
  const rippleData = [];
  for (let i = 0; i < RIPPLE_COUNT; i++) rippleData.push({ x: 0, z: 0, age: Math.random() * 1.1, max: 0.7 + Math.random() * 0.6, live: false });
  let rippleEmit = 0;

  // ── 한강 수면 반짝임 (Points 460 · 카메라 추적) ────────────────────────────────────────────
  const spPos = new Float32Array(SPARKLE_COUNT * 3);
  const spSeed = new Float32Array(SPARKLE_COUNT);
  for (let i = 0; i < SPARKLE_COUNT; i++) {
    spPos[i * 3] = (Math.random() - 0.5) * 52;
    spPos[i * 3 + 1] = 0.05;
    spPos[i * 3 + 2] = (Math.random() - 0.5) * 52;
    spSeed[i] = Math.random() * Math.PI * 2;
  }
  const spGeo = new THREE.BufferGeometry();
  spGeo.setAttribute('position', new THREE.BufferAttribute(spPos, 3));
  const spMat = new THREE.PointsMaterial({ map: sparkleTexture(), color: 0xe4f4ff, size: 0.34, transparent: true, opacity: 0.26, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, sizeAttenuation: true, fog: false });
  const sparkles = new THREE.Points(spGeo, spMat);
  sparkles.name = 'fx-river-sparkles';
  sparkles.frustumCulled = false;
  sparkles.renderOrder = 4;
  root.add(sparkles);

  // ── 갈매기 군무 14마리 (몸통 + 좌우 날개 = 인스턴스드 3콜) ─────────────────────────────────
  const gullBodyGeo = new THREE.CapsuleGeometry(0.09, 0.34, 4, 8);
  gullBodyGeo.rotateX(Math.PI / 2);
  const gullMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7, metalness: 0.02, side: THREE.DoubleSide });
  const gullBodies = new THREE.InstancedMesh(gullBodyGeo, gullMat, GULL_COUNT);
  gullBodies.name = 'fx-gull-bodies';
  const gullWingGeo = gullWingGeometry();
  const gullWingMat = new THREE.MeshStandardMaterial({ color: 0xe8edf2, roughness: 0.72, metalness: 0.02, side: THREE.DoubleSide });
  const gullWingL = new THREE.InstancedMesh(gullWingGeo, gullWingMat, GULL_COUNT);
  gullWingL.name = 'fx-gulls-wing-l';
  const gullWingR = new THREE.InstancedMesh(gullWingGeo, gullWingMat, GULL_COUNT);
  gullWingR.name = 'fx-gulls-wing-r';
  const gullMeshes = [gullBodies, gullWingL, gullWingR];
  for (let i = 0; i < gullMeshes.length; i++) { gullMeshes[i].frustumCulled = false; root.add(gullMeshes[i]); }
  // 2개 무리(7 + 7) — ① 선유도선착장 앞 한강 수면 상공 ② 공원 잔디밭·중앙 산책로 상공(시야 깊이감)
  const FLOCKS = [
    { cx: 108, cz: -122, r0: 30, r1: 46, h: 13, w: 0.20 },
    { cx: 42, cz: 38, r0: 32, r1: 50, h: 30, w: -0.16 },
  ];
  const gulls = [];
  for (let i = 0; i < GULL_COUNT; i++) {
    const f = FLOCKS[i % FLOCKS.length];
    gulls.push({
      cx: f.cx, cz: f.cz, r: f.r0 + ((i * 17) % 100) / 100 * (f.r1 - f.r0), h: f.h + ((i * 29) % 100) / 100 * 9,
      w: f.w * (0.85 + ((i * 11) % 10) / 20), a0: (i * 2.399) % (Math.PI * 2), flap: 4.6 + ((i * 7) % 5) * 0.5, ph: i * 0.9,
    });
  }

  // ── 계절 입자 620 (봄 벚꽃잎 · 가을 단풍잎 · 여름 밤 반딧불) ────────────────────────────────
  const seaPos = new Float32Array(SEASONAL_COUNT * 3);
  const seaSeed = new Float32Array(SEASONAL_COUNT * 3);
  for (let i = 0; i < SEASONAL_COUNT; i++) {
    seaPos[i * 3] = (Math.random() - 0.5) * 46;
    seaPos[i * 3 + 1] = Math.random() * 13;
    seaPos[i * 3 + 2] = (Math.random() - 0.5) * 46;
    seaSeed[i * 3] = 0.5 + Math.random() * 1.1;
    seaSeed[i * 3 + 1] = Math.random() * Math.PI * 2;
    seaSeed[i * 3 + 2] = 0.4 + Math.random() * 0.8;
  }
  const seaGeo = new THREE.BufferGeometry();
  seaGeo.setAttribute('position', new THREE.BufferAttribute(seaPos, 3));
  const seaMat = new THREE.PointsMaterial({ map: petalTexture(), color: 0xffc0d6, size: 0.34, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.NormalBlending, sizeAttenuation: true, fog: false });
  const seasonal = new THREE.Points(seaGeo, seaMat);
  seasonal.name = 'fx-seasonal-particles';
  seasonal.frustumCulled = false;
  seasonal.renderOrder = 5;
  root.add(seasonal);
  const seaTex = { petal: petalTexture(), leaf: leafTexture(), firefly: fireflyTexture() };

  function applySeason(season, night) {
    const cfg = SEASON_PARTICLES[season] || SEASON_PARTICLES.summer;
    state.season = season;
    if (cfg.mode === 'none') { seasonal.visible = false; return; }
    if (cfg.mode === 'firefly') {
      // 여름 반딧불 — 밤에만 빛난다(낮에는 옅은 꽃가루)
      seasonal.visible = night > 0.22;
      seaMat.map = seaTex.firefly; seaMat.color.setHex(night > 0.22 ? 0xd8ff7a : 0xf2f2d8);
      seaMat.size = night > 0.22 ? 0.34 : 0.16;
      seaMat.opacity = night > 0.22 ? 0.95 : 0.35;
      seaMat.blending = night > 0.22 ? THREE.AdditiveBlending : THREE.NormalBlending;
      seaMat.needsUpdate = true;
      return;
    }
    seasonal.visible = true;
    seaMat.map = seaTex[cfg.mode];
    seaMat.color.setHex(cfg.color);
    seaMat.size = cfg.size;
    seaMat.opacity = 0.9;
    seaMat.blending = THREE.NormalBlending;
    seaMat.needsUpdate = true;
  }
  applySeason('summer', 0);

  function setWeather(key) {
    if (WEATHERS.indexOf(key) < 0) return false;
    if (state.weather === key) return true;
    state.weather = key;
    state.weatherChanges++;
    rain.visible = key === 'rain';
    snow.visible = key === 'snow';
    ripples.visible = key === 'rain';
    if (env && env.setWeatherMood) env.setWeatherMood(WEATHER_MOOD[key]);
    if (key === 'rain') {
      for (let i = 0; i < RIPPLE_COUNT; i++) rippleData[i].live = false;
    }
    return true;
  }
  // 초기 분위기 = 맑음
  if (env && env.setWeatherMood) env.setWeatherMood(WEATHER_MOOD.clear);

  // ── 임시 행렬 ────────────────────────────────────────────────────────────────────────────
  const _m = new THREE.Matrix4(), _loc = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _e = new THREE.Euler();

  let frames = 0;
  function update(t, dt) {
    const d = Math.min(0.1, Math.max(0.001, dt || 0.016));
    const cam = camera ? camera.position : null;
    const camX = cam ? cam.x : 0, camY = cam ? cam.y : 14, camZ = cam ? cam.z : 0;
    const season = getSeason ? getSeason() : state.season;
    const night = getNight ? getNight() : 0;
    state.night = night;
    if (season !== state.season || frames % 20 === 0) {
      if (season !== state.season) state.seasonSwaps++;
      applySeason(season, night);
    }
    frames++;

    // 비 — 카메라 주변 박스에서 낙하(초당 ~26 m) + 바람 기울기
    if (state.weather === 'rain') {
      const fall = 26 * d, drift = 6.5 * d;
      for (let i = 0; i < RAIN_COUNT; i++) {
        const k = i * 3;
        const sp = rainSeed[i];
        rainPos[k + 1] -= fall * sp;
        rainPos[k] += drift * sp;
        if (rainPos[k + 1] < 0) {
          rainPos[k + 1] += RAIN_H;
          rainPos[k] = (Math.random() - 0.5) * RAIN_HALF * 2;
          rainPos[k + 2] = (Math.random() - 0.5) * RAIN_HALF * 2;
        }
        if (rainPos[k] > RAIN_HALF) rainPos[k] -= RAIN_HALF * 2;
      }
      rainGeo.attributes.position.needsUpdate = true;
      rain.position.set(camX, camY - 8, camZ);
    }

    // 눈 — 부드러운 낙하 + 사인 흩날림
    if (state.weather === 'snow') {
      for (let i = 0; i < SNOW_COUNT; i++) {
        const k = i * 3;
        const sp = snowSeed[i * 2], ph = snowSeed[i * 2 + 1];
        snowPos[k + 1] -= (1.3 + sp * 0.9) * d;
        snowPos[k] += Math.sin(t * 0.9 + ph) * 0.75 * d + 0.5 * d;
        snowPos[k + 2] += Math.cos(t * 0.7 + ph * 1.3) * 0.55 * d;
        if (snowPos[k + 1] < 0) {
          snowPos[k + 1] += SNOW_H;
          snowPos[k] = (Math.random() - 0.5) * SNOW_HALF * 2;
          snowPos[k + 2] = (Math.random() - 0.5) * SNOW_HALF * 2;
        }
        if (snowPos[k] > SNOW_HALF) snowPos[k] -= SNOW_HALF * 2;
        if (snowPos[k + 2] > SNOW_HALF) snowPos[k + 2] -= SNOW_HALF * 2;
        else if (snowPos[k + 2] < -SNOW_HALF) snowPos[k + 2] += SNOW_HALF * 2;
      }
      snowGeo.attributes.position.needsUpdate = true;
      snow.position.set(camX, Math.max(0.2, camY - 10), camZ);
    }

    // 빗방울 파문 링 — 수면(y 0.04) 위에 생성 → 확장하며 소멸
    if (state.weather === 'rain') {
      rippleEmit += d * 42;
      let emit = Math.floor(rippleEmit);
      rippleEmit -= emit;
      for (let i = 0; i < RIPPLE_COUNT; i++) {
        const r = rippleData[i];
        r.age += d;
        if (r.age >= r.max || !r.live) {
          if (!r.live && emit > 0) {
            emit--;
            const a = Math.random() * Math.PI * 2, rad = 4 + Math.random() * 26;
            r.x = camX + Math.cos(a) * rad; r.z = camZ + Math.sin(a) * rad;
            r.age = 0; r.max = 0.65 + Math.random() * 0.6; r.live = true;
          } else if (r.age >= r.max) {
            r.live = false; r.age = 0;
            _m.makeScale(0, 0, 0); ripples.setMatrixAt(i, _m); continue;
          }
        }
        if (r.live) {
          const f = Math.min(1, r.age / r.max);
          const sc = 0.35 + f * 2.6;
          _m.makeScale(sc, 1, sc);
          _m.setPosition(r.x, 0.04, r.z);
          ripples.setMatrixAt(i, _m);
        } else {
          _m.makeScale(0, 0, 0); ripples.setMatrixAt(i, _m);
        }
      }
      ripples.instanceMatrix.needsUpdate = true;
      rippleMat.opacity = 0.55;
    }

    // 수면 스파클 — 카메라 추적 + 반짝임 위상
    sparkles.position.set(camX, 0.06, camZ);
    spMat.opacity = 0.17 + 0.09 * Math.sin(t * 2.1) + state.night * 0.07;
    spMat.size = 0.32 + 0.06 * Math.sin(t * 1.3);

    // 갈매기 군무 — 한강 위 선회 + 날갯짓
    for (let i = 0; i < GULL_COUNT; i++) {
      const g = gulls[i];
      const ang = g.a0 + t * g.w;
      const px = g.cx + Math.cos(ang) * g.r, pz = g.cz + Math.sin(ang) * g.r;
      const py = g.h + Math.sin(t * 0.8 + g.ph) * 1.4;
      // 접선 방향 (원운동 속도 벡터)
      const vx = -Math.sin(ang) * g.w, vz = Math.cos(ang) * g.w;
      const vlen = Math.hypot(vx, vz) || 1;
      const rotY = Math.atan2(-(vx / vlen), -(vz / vlen));
      const bank = (g.w > 0 ? 1 : -1) * 0.22;
      _p.set(px, py, pz);
      _e.set(0, rotY, bank);
      _q.setFromEuler(_e);
      _s.set(1.18, 1.18, 1.18);
      _m.compose(_p, _q, _s);
      gullBodies.setMatrixAt(i, _m);
      // 날갯짓 (위상별 ±0.75 rad)
      const flap = Math.sin(t * g.flap + g.ph) * 0.75 + 0.08;
      // 오른쪽 날개 (+X)
      _e.set(0, rotY, bank + flap);
      _q.setFromEuler(_e);
      _s.set(1.18, 1.18, 1.18);
      _m.compose(_p, _q, _s);
      gullWingR.setMatrixAt(i, _m);
      // 왼쪽 날개 (X 미러 + 반대 롤)
      _e.set(0, rotY, bank - flap);
      _q.setFromEuler(_e);
      _s.set(-1.18, 1.18, 1.18);
      _m.compose(_p, _q, _s);
      gullWingL.setMatrixAt(i, _m);
    }
    gullBodies.instanceMatrix.needsUpdate = true;
    gullWingL.instanceMatrix.needsUpdate = true;
    gullWingR.instanceMatrix.needsUpdate = true;

    // 계절 입자 — 카메라 주변 부유(벚꽃잎·단풍잎은 낙하, 반딧불은 배회)
    if (seasonal.visible) {
      const mode = (SEASON_PARTICLES[season] || SEASON_PARTICLES.spring).mode;
      const firefly = mode === 'firefly';
      for (let i = 0; i < SEASONAL_COUNT; i++) {
        const k = i * 3;
        const sp = seaSeed[k], ph = seaSeed[k * 1 + 1], dr = seaSeed[k + 2];
        if (firefly) {
          seaPos[k] += Math.sin(t * 0.5 + ph) * dr * 0.5 * d + Math.cos(t * 0.23 + ph) * 0.35 * d;
          seaPos[k + 1] += Math.sin(t * 0.7 + ph * 2.1) * 0.28 * d;
          seaPos[k + 2] += Math.cos(t * 0.43 + ph) * dr * 0.5 * d;
          if (seaPos[k + 1] < 0.3) seaPos[k + 1] += 0.3;
          if (seaPos[k + 1] > 5.5) seaPos[k + 1] = 0.4;
        } else {
          seaPos[k + 1] -= (0.55 + sp * 0.55) * d;
          seaPos[k] += (Math.sin(t * 1.1 + ph) * 0.9 + 0.55) * d;
          seaPos[k + 2] += Math.cos(t * 0.8 + ph * 1.4) * 0.7 * d;
          if (seaPos[k + 1] < 0) {
            seaPos[k + 1] += 13;
            seaPos[k] = (Math.random() - 0.5) * 46;
            seaPos[k + 2] = (Math.random() - 0.5) * 46;
          }
        }
        if (seaPos[k] > 23) seaPos[k] -= 46;
        else if (seaPos[k] < -23) seaPos[k] += 46;
        if (seaPos[k + 2] > 23) seaPos[k + 2] -= 46;
        else if (seaPos[k + 2] < -23) seaPos[k + 2] += 46;
      }
      seaGeo.attributes.position.needsUpdate = true;
      seasonal.position.set(camX, Math.max(0.5, camY - 5.5), camZ);
      seaMat.opacity = firefly ? (0.72 + 0.24 * Math.sin(t * 3.0)) : 0.9;
    }
  }

  function snapshot() {
    return {
      ready: true, weather: state.weather, weatherLabel: WEATHER_LABEL[state.weather], weatherChanges: state.weatherChanges,
      weathers: WEATHERS.slice(),
      rain: { visible: rain.visible, drops: RAIN_COUNT, speed: 26, opacity: +rainMat.opacity.toFixed(2) },
      snow: { visible: snow.visible, flakes: SNOW_COUNT, opacity: +snowMat.opacity.toFixed(2) },
      ripples: { visible: ripples.visible, count: RIPPLE_COUNT },
      gulls: { count: GULL_COUNT, flocks: FLOCKS.length, meshes: 3, flapping: true },
      seasonal: { visible: seasonal.visible, count: seasonal.visible ? SEASONAL_COUNT : 0, season: state.season, mode: (SEASON_PARTICLES[state.season] || SEASON_PARTICLES.spring).mode },
      sparkles: { count: SPARKLE_COUNT, opacity: +spMat.opacity.toFixed(2) },
      rainDrops: RAIN_COUNT, snowFlakes: SNOW_COUNT, gullCount: GULL_COUNT, seasonalParticles: SEASONAL_COUNT, sparkleCount: SPARKLE_COUNT, rippleCount: RIPPLE_COUNT,
      mood: WEATHER_MOOD[state.weather],
      drawCalls: (state.weather === 'rain' ? 2 : (state.weather === 'snow' ? 1 : 0)) + 5,
    };
  }

  return { root, group: root, rain, snow, ripples, sparkles, seasonal, gulls, setWeather, update, snapshot, get weather() { return state.weather; } };
}
