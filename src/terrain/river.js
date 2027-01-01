// 한강 수면 (y = 0.00 = M.W.L EL +2.50) + 수저면 (y = -6.50 = EL -4.00)
// 반투명·프레넬 반사 느낌의 절차적 물 셰이더 (외부 텍스처 0)

import * as THREE from 'three';
import { WATER_Y, RIVER_BED_Y } from '../config/datum.js';

const WATER_VERT = /* glsl */`
  varying vec3 vWorldPos;
  #include <fog_pars_vertex>
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vec4 mvPosition = viewMatrix * wp;
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }
`;

const WATER_FRAG = /* glsl */`
  uniform float uTime;
  uniform vec3 uDeep;
  uniform vec3 uShallow;
  uniform vec3 uSky;
  uniform vec3 uGridColor;
  uniform float uGrid;
  uniform float uOpacity;
  varying vec3 vWorldPos;
  #include <fog_pars_fragment>
  float syGrid(vec2 coord, float scale) {
    vec2 c = coord / scale;
    vec2 g = abs(fract(c - 0.5) - 0.5) / fwidth(c);
    return 1.0 - min(min(g.x, g.y), 1.0);
  }
  void main() {
    vec3 V = normalize(cameraPosition - vWorldPos);
    float fres = pow(clamp(1.0 - max(V.y, 0.0), 0.0, 1.0), 2.6);
    vec2 p = vWorldPos.xz;
    float t = uTime;
    float dist = length(cameraPosition - vWorldPos);
    float fade = exp(-dist * 0.0008); // 원경에서는 잔물결을 평탄화해 타일 무늬를 없앤다
    float w1 = sin(p.x * 0.018 + p.y * 0.006 + t * 0.22);
    float w2 = sin(p.y * 0.026 - p.x * 0.007 - t * 0.17);
    float w3 = sin((p.x + p.y) * 0.061 + t * 0.35);
    float rip = (w1 * 0.55 + w2 * 0.30 + w3 * 0.15) * fade;
    vec3 base = mix(uDeep, uShallow, clamp(0.52 + 0.06 * rip, 0.0, 1.0));
    base += uSky * smoothstep(0.45, 1.0, rip) * 0.02;
    vec3 col = mix(base, uSky, clamp(fres * 0.45, 0.0, 0.45));
    // 좌표 그리드 (20 m / 100 m) — 수면 위에만 그려지고 픽셀 파생 AA 로 선명하게
    if (uGrid > 0.5) {
      float gmaj = syGrid(p, 100.0) * exp(-dist * 0.00005);
      float gmin = syGrid(p, 20.0) * exp(-dist * 0.00016);
      col = mix(col, uGridColor, clamp(0.22 * gmaj + 0.07 * gmin, 0.0, 0.8));
    }
    float alpha = mix(uOpacity, uOpacity + 0.05, fres);
    gl_FragColor = vec4(col, alpha);
    #include <fog_fragment>
  }
`;

export function buildRiver() {
  const group = new THREE.Group();
  group.name = 'river-hangang';

  const uniforms = THREE.UniformsUtils.merge([
    THREE.UniformsLib.fog,
    {
      uTime: { value: 0 },
      uDeep: { value: new THREE.Color('#7ea6b8') },
      uShallow: { value: new THREE.Color('#a8c7d3') },
      uSky: { value: new THREE.Color('#eef4f7') },
      uGridColor: { value: new THREE.Color('#547282') },
      uGrid: { value: 1 },
      uOpacity: { value: 0.88 },
    },
  ]);

  const waterMat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: WATER_VERT,
    fragmentShader: WATER_FRAG,
    transparent: true,
    depthWrite: false,
    fog: true,
  });

  const waterGeo = new THREE.PlaneGeometry(8000, 8000, 1, 1);
  const water = new THREE.Mesh(waterGeo, waterMat);
  water.rotation.x = -Math.PI / 2;
  water.position.set(0, WATER_Y, 0);
  water.renderOrder = 1;
  water.name = 'han_river_water_MWL';
  water.receiveShadow = false;

  const bedMat = new THREE.MeshStandardMaterial({
    color: '#55697a',
    roughness: 1.0,
    metalness: 0.0,
  });
  const bed = new THREE.Mesh(new THREE.PlaneGeometry(5000, 5000, 1, 1), bedMat);
  bed.rotation.x = -Math.PI / 2;
  bed.position.set(0, RIVER_BED_Y, 0);
  bed.name = 'han_river_bed';
  bed.receiveShadow = true;

  group.add(bed, water);
  group.userData = {
    water, bed,
    waterY: WATER_Y, bedY: RIVER_BED_Y,
    update(time) { uniforms.uTime.value = time; },
    setGrid(on) { uniforms.uGrid.value = on ? 1 : 0; },
    // v4.0: 시간대(아침/낮/노을/밤) 수면 색조 — environment 가 보간한 색을 그대로 받는다
    setTone(tone) {
      if (!tone) return;
      if (tone.deep) uniforms.uDeep.value.copy(tone.deep);
      if (tone.shallow) uniforms.uShallow.value.copy(tone.shallow);
      if (tone.sky) uniforms.uSky.value.copy(tone.sky);
    },
  };
  return group;
}
