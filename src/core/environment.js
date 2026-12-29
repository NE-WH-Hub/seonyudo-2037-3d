// 선유도 v2 — 3단계 대기·조명 환경
// · 절차적 스카이돔(맑은 낮 시간대 · 태양 고도 약 45°) + PMREM 환경맵(scene.environment)
// · DirectionalLight(태양) + HemisphereLight(하늘/지면) + 부드러운 거리 안개(FogExp2)
// · 안개 밀도는 카메라~타깃 거리에 따라 동적으로 조절(탑다운 광역 시야는 맑게, 근경은 대기감 있게)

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
  varying vec3 vDir;
  void main() {
    vec3 d = normalize(vDir);
    float h = clamp(d.y, -1.0, 1.0);
    vec3 col = mix(uHorizon, uZenith, pow(max(h, 0.0), 0.52));
    col = mix(col, uGround, smoothstep(0.0, -0.22, h));
    float sd = max(dot(d, normalize(uSunDir)), 0.0);
    col += uSunColor * (smoothstep(0.99955, 0.99992, sd) * 2.6 + pow(sd, 48.0) * 0.38);
    // 옅은 고층 구름 띠 (절차적)
    float band = sin(d.x * 7.0 + d.z * 4.0) * 0.5 + 0.5;
    float cloud = smoothstep(0.06, 0.22, h) * (1.0 - smoothstep(0.30, 0.62, h)) * smoothstep(0.55, 0.9, band) * 0.16;
    col = mix(col, vec3(1.0), cloud);
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function createEnvironment(scene, renderer) {
  const sunDir = new THREE.Vector3(-0.58, 0.70, 0.42).normalize();
  const uniforms = {
    uZenith: { value: new THREE.Color('#6aa1d6') },
    uHorizon: { value: new THREE.Color('#e4edf2') },
    uGround: { value: new THREE.Color('#a9b4b2') },
    uSunDir: { value: sunDir.clone() },
    uSunColor: { value: new THREE.Color('#fff0d2') },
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

  return {
    sky, sun, hemi, fill, ambient, fog, envTexture, sunDir,
    update(camera, target) {
      const d = camera.position.distanceTo(target);
      const k = THREE.MathUtils.smoothstep(d, 260, 1700);
      fog.density = THREE.MathUtils.lerp(0.00034, 0.000085, k);
    },
  };
}
