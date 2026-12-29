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
  uniform float uOpacity;
  varying vec3 vWorldPos;
  #include <fog_pars_fragment>
  void main() {
    vec3 V = normalize(cameraPosition - vWorldPos);
    float fres = pow(clamp(1.0 - max(V.y, 0.0), 0.0, 1.0), 2.6);
    vec2 p = vWorldPos.xz;
    float t = uTime;
    float w1 = sin(p.x * 0.032 + p.y * 0.010 + t * 0.28);
    float w2 = sin(p.y * 0.047 - p.x * 0.011 - t * 0.20);
    float w3 = sin((p.x + p.y) * 0.115 + t * 0.50);
    float rip = w1 * 0.55 + w2 * 0.30 + w3 * 0.15;
    vec3 base = mix(uDeep, uShallow, clamp(0.46 + 0.20 * rip, 0.0, 1.0));
    base += uSky * smoothstep(0.55, 1.0, rip) * 0.05;
    vec3 col = mix(base, uSky, clamp(fres * 0.50, 0.0, 0.50));
    float alpha = mix(uOpacity, uOpacity + 0.06, fres);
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
      uDeep: { value: new THREE.Color('#6f9bb0') },
      uShallow: { value: new THREE.Color('#9ec2d0') },
      uSky: { value: new THREE.Color('#e9f0f4') },
      uOpacity: { value: 0.86 },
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
  };
  return group;
}
