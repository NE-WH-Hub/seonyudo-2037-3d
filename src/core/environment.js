// 선유도 v2 — 3단계 대기·조명 환경 (+ 4단계: 시간대 4종 프리셋 · 부드러운 전환)
// · 절차적 스카이돔(맑은 낮 시간대 · 태양 고도 약 45°) + PMREM 환경맵(scene.environment)
// · DirectionalLight(태양) + HemisphereLight(하늘/지면) + 부드러운 거리 안개(FogExp2)
// · 안개 밀도는 카메라~타깃 거리에 따라 동적으로 조절(탑다운 광역 시야는 맑게, 근경은 대기감 있게)
// · v4.0: 아침/낮/노을/밤 프리셋(setTimeOfDay) — 하늘·태양·반구광·안개·노출을 실시간 보간(lerp)

import * as THREE from 'three';

const SKY_VERT = /* glsl */`
  varying vec3 vDir;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vDir = normalize(wp.xyz - cameraPosition);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const SKY_FRAG = /* glsl */`
  uniform vec3 uZenith;
  uniform vec3 uHorizon;
  uniform vec3 uGround;
  uniform vec3 uSunDir;
  uniform vec3 uSunColor;
  uniform vec3 uCloud;
  uniform float uCloudAmt;
  uniform float uStars;
  varying vec3 vDir;
  float hash(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
  void main() {
    vec3 d = normalize(vDir);
    float h = clamp(d.y, -1.0, 1.0);
    vec3 col = mix(uHorizon, uZenith, pow(max(h, 0.0), 0.52));
    col = mix(col, uGround, smoothstep(0.0, -0.22, h));
    float sd = max(dot(d, normalize(uSunDir)), 0.0);
    col += uSunColor * (smoothstep(0.99955, 0.99992, sd) * 2.6 + pow(sd, 48.0) * 0.38);
    // 옅은 고층 구름 띠 (절차적)
    float band = sin(d.x * 7.0 + d.z * 4.0) * 0.5 + 0.5;
    float cloud = smoothstep(0.06, 0.22, h) * (1.0 - smoothstep(0.30, 0.62, h)) * smoothstep(0.55, 0.9, band) * 0.16 * uCloudAmt;
    col = mix(col, uCloud, cloud);
    // 밤 별 (uStars > 0 일 때만)
    if (uStars > 0.01 && h > 0.02) {
      vec3 cell = floor(d * 190.0);
      float st = step(0.9972, hash(cell)) * (0.55 + 0.45 * sin(uStars * 6.0 + hash(cell + 3.1) * 31.0));
      col += vec3(0.85, 0.9, 1.0) * st * uStars * smoothstep(0.02, 0.2, h);
    }
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

// ── 시간대 프리셋 (4종) ─────────────────────────────────────────────────────
export const TIME_PRESETS = {
  morning: {
    label: '아침', sunDir: [-0.74, 0.34, 0.42], sunColor: '#ffd7ae', sunInt: 2.15,
    hemiSky: '#cfe0f2', hemiGround: '#9a927e', hemiInt: 1.02,
    ambColor: '#fff2e2', ambInt: 0.17,
    zenith: '#7fa8d8', horizon: '#f6dcc4', ground: '#b7b0a6', cloud: '#fff3e4', cloudAmt: 1.1, stars: 0,
    fogColor: '#eadfd3', fogK: 1.16, exposure: 1.08, night: 0,
    waterDeep: '#7ea6b8', waterShallow: '#b8ccd2', waterSky: '#f8e6d2',
  },
  day: {
    label: '낮', sunDir: [-0.58, 0.70, 0.42], sunColor: '#fff1da', sunInt: 2.55,
    hemiSky: '#d2e4f5', hemiGround: '#9a947e', hemiInt: 1.05,
    ambColor: '#ffffff', ambInt: 0.18,
    zenith: '#6aa1d6', horizon: '#e4edf2', ground: '#a9b4b2', cloud: '#ffffff', cloudAmt: 1.0, stars: 0,
    fogColor: '#d6e3eb', fogK: 1.0, exposure: 1.12, night: 0,
    waterDeep: '#7ea6b8', waterShallow: '#a8c7d3', waterSky: '#eef4f7',
  },
  sunset: {
    label: '노을', sunDir: [-0.92, 0.13, 0.20], sunColor: '#ff9752', sunInt: 2.35,
    hemiSky: '#ffd0a8', hemiGround: '#7c665a', hemiInt: 0.86,
    ambColor: '#ffe2c8', ambInt: 0.16,
    zenith: '#4f639c', horizon: '#ffb175', ground: '#8a7a80', cloud: '#ffc9a0', cloudAmt: 1.35, stars: 0.02,
    fogColor: '#efb188', fogK: 1.42, exposure: 1.15, night: 0.18,
    waterDeep: '#6a6388', waterShallow: '#d9997c', waterSky: '#ffc79e',
  },
  night: {
    label: '밤', sunDir: [0.34, 0.62, -0.70], sunColor: '#a9c0f0', sunInt: 0.95,
    hemiSky: '#4a628c', hemiGround: '#232c3a', hemiInt: 1.02,
    ambColor: '#9db2dc', ambInt: 0.24,
    zenith: '#0c1730', horizon: '#22365c', ground: '#101a2c', cloud: '#2a3b5c', cloudAmt: 0.6, stars: 1.0,
    fogColor: '#16223c', fogK: 1.35, exposure: 1.32, night: 1,
    waterDeep: '#1a2c4c', waterShallow: '#2c4668', waterSky: '#33496e',
  },
};

const _c = new THREE.Color();
function lerpColor(cur, target, k) {
  cur.r += (target.r - cur.r) * k;
  cur.g += (target.g - cur.g) * k;
  cur.b += (target.b - cur.b) * k;
}

export function createEnvironment(scene, renderer) {
  const sunDir = new THREE.Vector3(-0.58, 0.70, 0.42).normalize();
  const uniforms = {
    uZenith: { value: new THREE.Color('#6aa1d6') },
    uHorizon: { value: new THREE.Color('#e4edf2') },
    uGround: { value: new THREE.Color('#a9b4b2') },
    uSunDir: { value: sunDir.clone() },
    uSunColor: { value: new THREE.Color('#fff0d2') },
    uCloud: { value: new THREE.Color('#ffffff') },
    uCloudAmt: { value: 1.0 },
    uStars: { value: 0.0 },
  };
  const skyMat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: SKY_VERT,
    fragmentShader: SKY_FRAG,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
  const skyGeo = new THREE.SphereGeometry(4300, 32, 16);
  const sky = new THREE.Mesh(skyGeo, skyMat);
  sky.name = 'stage3-sky-dome';
  sky.frustumCulled = false;
  sky.renderOrder = -10;
  scene.add(sky);

  // PMREM 환경맵 — 같은 스카이돔 + 지면 반사(아래 절반)로 하늘광 IBL 생성
  let envTexture = null;
  try {
    const envScene = new THREE.Scene();
    const envSky = new THREE.Mesh(new THREE.SphereGeometry(100, 24, 12), skyMat);
    envScene.add(envSky);
    const groundMat = new THREE.MeshBasicMaterial({ color: '#8a9578', side: THREE.DoubleSide });
    const ground = new THREE.Mesh(new THREE.CircleGeometry(95, 24), groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -6;
    envScene.add(ground);
    const pmrem = new THREE.PMREMGenerator(renderer);
    const rt = pmrem.fromScene(envScene, 0.035);
    envTexture = rt.texture;
    // scene.environment 전역 IBL 은 전면 소비가 커서 사용하지 않는다 — 반사가 필요한
    // 유리·금속·PV·수면 재질에만 envMap 으로 직접 연결(pbrLibrary).
    pmrem.dispose();
  } catch (e) {
    if (window.__SY_ERRORS) window.__SY_ERRORS.push('environment: ' + (e && e.message ? e.message : e));
  }

  // FogExp2 — 근경 대기감 / 광역 시야는 맑게
  const fogColor = new THREE.Color('#d6e3eb');
  const fog = new THREE.FogExp2(fogColor.getHex(), 0.00011);
  scene.fog = fog;
  scene.background = new THREE.Color('#d6e3eb');

  // Lights (태양 + 하늘/지면 반구 + 약한 앰비언트 — 그림자 맵은 비활성)
  const hemi = new THREE.HemisphereLight('#d2e4f5', '#9a947e', 1.05);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight('#fff1da', 2.55);
  sun.position.copy(sunDir).multiplyScalar(900);
  sun.target.position.set(40, 0, 20);
  scene.add(sun, sun.target);
  const fill = null;
  const ambient = new THREE.AmbientLight('#ffffff', 0.18);
  scene.add(ambient);

  // ── 시간대 전환 상태 (현재값 → 목표값 보간) ─────────────────────────────────
  const cur = {
    sunDir: sunDir.clone(), sunColor: sun.color.clone(), sunInt: 2.55,
    hemiSky: hemi.color.clone(), hemiGround: hemi.groundColor.clone(), hemiInt: 1.05,
    ambColor: ambient.color.clone(), ambInt: 0.18,
    zenith: uniforms.uZenith.value.clone(), horizon: uniforms.uHorizon.value.clone(), ground: uniforms.uGround.value.clone(),
    cloud: uniforms.uCloud.value.clone(), cloudAmt: 1.0, stars: 0,
    fog: fog.color.clone(), fogK: 1.0, exposure: 1.12, night: 0,
    waterDeep: new THREE.Color('#7ea6b8'), waterShallow: new THREE.Color('#a8c7d3'), waterSky: new THREE.Color('#eef4f7'),
  };
  const target = {};       // 목표 색 (THREE.Color) / 수치
  function readPreset(p) {
    return {
      sunDir: new THREE.Vector3().fromArray(p.sunDir).normalize(), sunColor: new THREE.Color(p.sunColor), sunInt: p.sunInt,
      hemiSky: new THREE.Color(p.hemiSky), hemiGround: new THREE.Color(p.hemiGround), hemiInt: p.hemiInt,
      ambColor: new THREE.Color(p.ambColor), ambInt: p.ambInt,
      zenith: new THREE.Color(p.zenith), horizon: new THREE.Color(p.horizon), ground: new THREE.Color(p.ground),
      cloud: new THREE.Color(p.cloud), cloudAmt: p.cloudAmt, stars: p.stars,
      fog: new THREE.Color(p.fogColor), fogK: p.fogK, exposure: p.exposure, night: p.night,
      waterDeep: new THREE.Color(p.waterDeep), waterShallow: new THREE.Color(p.waterShallow), waterSky: new THREE.Color(p.waterSky),
    };
  }
  let currentTime = 'day';
  let waterToneSink = null;       // river.userData.setTone 훅 (scene 이 연결)
  Object.assign(target, readPreset(TIME_PRESETS.day));

  // ── v6.1 날씨 분위기(습윤/안개) — 기본은 항등(1,1,1) → 기존 계절·시간대 색 계약 불변 ────────────
  const mood = {
    fogMul: 1, sunMul: 1, hemiMul: 1, ambMul: 1, cloudMul: 1,
    tint: new THREE.Color(1, 1, 1), water: new THREE.Color(1, 1, 1),
  };
  const _moodC = new THREE.Color(), _moodW = { deep: new THREE.Color(), shallow: new THREE.Color(), sky: new THREE.Color() };
  function setWeatherMood(m) {
    if (!m) return;
    mood.fogMul = m.fogMul != null ? m.fogMul : 1;
    mood.sunMul = m.sunMul != null ? m.sunMul : 1;
    mood.hemiMul = m.hemiMul != null ? m.hemiMul : 1;
    mood.ambMul = m.ambMul != null ? m.ambMul : 1;
    mood.cloudMul = m.cloudMul != null ? m.cloudMul : 1;
    if (m.tint) mood.tint.setRGB(m.tint[0], m.tint[1], m.tint[2]); else mood.tint.setRGB(1, 1, 1);
    if (m.water) mood.water.setRGB(m.water[0], m.water[1], m.water[2]); else mood.water.setRGB(1, 1, 1);
  }
  function isIdentity(c) { return c.r === 1 && c.g === 1 && c.b === 1; }
  function moodColor(dst, src) {
    if (isIdentity(mood.tint)) dst.copy(src);
    else { _moodC.copy(src); _moodC.r *= mood.tint.r; _moodC.g *= mood.tint.g; _moodC.b *= mood.tint.b; dst.copy(_moodC); }
  }

  function setTimeOfDay(key, instant) {
    const p = TIME_PRESETS[key];
    if (!p) return false;
    currentTime = key;
    Object.assign(target, readPreset(p));
    if (instant) {
      for (const k of Object.keys(cur)) {
        if (typeof cur[k] === 'number') cur[k] = target[k];
        else cur[k].copy(target[k]);
      }
      applyToScene(1);
    }
    return true;
  }
  function applyToScene(k) {
    sun.color.copy(cur.sunColor); sun.intensity = cur.sunInt * mood.sunMul;
    sun.position.copy(cur.sunDir).multiplyScalar(900).add(sun.target.position);
    hemi.color.copy(cur.hemiSky); hemi.groundColor.copy(cur.hemiGround); hemi.intensity = cur.hemiInt * mood.hemiMul;
    ambient.color.copy(cur.ambColor); ambient.intensity = cur.ambInt * mood.ambMul;
    moodColor(uniforms.uZenith.value, cur.zenith); moodColor(uniforms.uHorizon.value, cur.horizon); moodColor(uniforms.uGround.value, cur.ground);
    uniforms.uSunDir.value.copy(cur.sunDir); uniforms.uSunColor.value.copy(cur.sunColor);
    uniforms.uCloud.value.copy(cur.cloud); uniforms.uCloudAmt.value = cur.cloudAmt * mood.cloudMul; uniforms.uStars.value = cur.stars;
    moodColor(fog.color, cur.fog); scene.background.copy(fog.color);
    renderer.toneMappingExposure = cur.exposure;
    if (waterToneSink) {
      if (isIdentity(mood.water)) waterToneSink({ deep: cur.waterDeep, shallow: cur.waterShallow, sky: cur.waterSky });
      else {
        _moodW.deep.copy(cur.waterDeep).multiply(mood.water); _moodW.shallow.copy(cur.waterShallow).multiply(mood.water); _moodW.sky.copy(cur.waterSky).multiply(mood.water);
        waterToneSink(_moodW);
      }
    }
  }

  return {
    sky, sun, hemi, fill, ambient, fog, envTexture, sunDir,
    TIME_PRESETS,
    setTimeOfDay, setWeatherMood,
    getTimeOfDay() { return currentTime; },
    get night() { return cur.night; },
    get weatherMood() {
      return {
        fogMul: mood.fogMul, sunMul: mood.sunMul, hemiMul: mood.hemiMul, ambMul: mood.ambMul, cloudMul: mood.cloudMul,
        tint: [+mood.tint.r.toFixed(3), +mood.tint.g.toFixed(3), +mood.tint.b.toFixed(3)],
        water: [+mood.water.r.toFixed(3), +mood.water.g.toFixed(3), +mood.water.b.toFixed(3)],
        sunIntensity: +sun.intensity.toFixed(3), hemiIntensity: +hemi.intensity.toFixed(3), fogDensity: +fog.density.toFixed(6),
      };
    },
    setWaterToneSink(fn) { waterToneSink = fn; applyToScene(1); },
    update(camera, targetPos, dt) {
      // 시간대 색 보간
      const k = dt ? Math.min(1, 1 - Math.exp(-dt * 2.2)) : 1;
      if (k < 1) {
        lerpColor(cur.sunColor, target.sunColor, k); cur.sunInt += (target.sunInt - cur.sunInt) * k;
        lerpColor(cur.sunDir, target.sunDir, k); cur.sunDir.normalize();
        lerpColor(cur.hemiSky, target.hemiSky, k); lerpColor(cur.hemiGround, target.hemiGround, k); cur.hemiInt += (target.hemiInt - cur.hemiInt) * k;
        lerpColor(cur.ambColor, target.ambColor, k); cur.ambInt += (target.ambInt - cur.ambInt) * k;
        lerpColor(cur.zenith, target.zenith, k); lerpColor(cur.horizon, target.horizon, k); lerpColor(cur.ground, target.ground, k);
        lerpColor(cur.cloud, target.cloud, k); cur.cloudAmt += (target.cloudAmt - cur.cloudAmt) * k; cur.stars += (target.stars - cur.stars) * k;
        lerpColor(cur.fog, target.fog, k); cur.fogK += (target.fogK - cur.fogK) * k;
        cur.exposure += (target.exposure - cur.exposure) * k; cur.night += (target.night - cur.night) * k;
        lerpColor(cur.waterDeep, target.waterDeep, k); lerpColor(cur.waterShallow, target.waterShallow, k); lerpColor(cur.waterSky, target.waterSky, k);
      }
      applyToScene(k);
      const d = camera.position.distanceTo(targetPos);
      const kk = THREE.MathUtils.smoothstep(d, 260, 1700);
      fog.density = THREE.MathUtils.lerp(0.00034, 0.000085, kk) * cur.fogK * mood.fogMul;
    },
  };
}
