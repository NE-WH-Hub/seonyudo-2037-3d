// 선유도 v2 — 3단계 지반 PBR 표면 재질 · v3.1 텍스처 반복 격자(바둑판) 해소
// · 지반 적응형 삼각망의 aTex 속성(0=화강암 포장 / 1=식생 사면 흙·풀 / 2=잔디)으로
//   CC0 PBR 알베도 텍스처 3종을 블렌딩하고, 구역색(vertexColors)을 옅게 곱해 밴드 팔레트를 유지한다.
// · UV 는 지반 빌더가 uv = (x/6, z/6) 로 공급.
// · v3.1: 같은 텍스처를 3중 스케일(6 m / 14 m / 2.3 m)·회전 오프셋으로 샘플링해 저주파
//   macro noise 로 블렌딩하고, ~30~80 m 저주파 색조·명도 변조를 더해 규칙적 격자 반복을 지운다.

import * as THREE from 'three';

export function createTerrainPBRMaterial(textures) {
  const g = textures && textures.granite && textures.granite.maps;
  const gs = textures && textures.soil && textures.soil.maps;
  const gg = textures && textures.grass && textures.grass.maps;
  if (!g || !gs || !gg || !g.diff || !gs.diff || !gg.diff) return null;
  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.95,
    metalness: 0.0,
  });
  mat.userData.isTerrainPBR = true;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTerrainPaving = { value: g.diff };
    shader.uniforms.uTerrainMid = { value: gs.diff };
    shader.uniforms.uTerrainHigh = { value: gg.diff };
    shader.vertexShader = 'attribute float aTex;\nvarying float vTerrainTex;\nvarying vec2 vTerrainUv;\nvarying vec3 vTerrainWorld;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\n  vTerrainTex = aTex;\n  vTerrainUv = uv;\n  vTerrainWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;',
    );
    shader.fragmentShader = [
      'uniform sampler2D uTerrainPaving;',
      'uniform sampler2D uTerrainMid;',
      'uniform sampler2D uTerrainHigh;',
      'varying float vTerrainTex;',
      'varying vec2 vTerrainUv;',
      'varying vec3 vTerrainWorld;',
      'float syHash21(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }',
      'float syNoise2(vec2 p) {',
      '  vec2 i = floor(p), f = fract(p);',
      '  vec2 u = f * f * (3.0 - 2.0 * f);',
      '  float a = syHash21(i), b = syHash21(i + vec2(1.0, 0.0)), c = syHash21(i + vec2(0.0, 1.0)), d = syHash21(i + vec2(1.0, 1.0));',
      '  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);',
      '}',
      'float syFbm2(vec2 p) {',
      '  float s = 0.0, a = 0.5;',
      '  for (int k = 0; k < 4; k++) { s += a * syNoise2(p); p = mat2(1.62, 1.18, -1.18, 1.62) * p + vec2(3.7, 1.9); a *= 0.5; }',
      '  return s;',
      '}',
      'vec2 syRot2(vec2 p, float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c) * p; }',
      'vec3 syTerrainSample(float t, vec2 uv) {',
      '  vec3 a = texture2D(uTerrainPaving, uv).rgb;',
      '  vec3 b = texture2D(uTerrainMid, uv).rgb;',
      '  vec3 c = texture2D(uTerrainHigh, uv).rgb;',
      '  vec3 col = mix(a, b, smoothstep(0.28, 0.72, t));',
      '  return mix(col, c, smoothstep(1.28, 1.72, t));',
      '}',
      '',
    ].join('\n') + shader.fragmentShader.replace(
      '#include <map_fragment>',
      [
        '#include <map_fragment>',
        'float syT = vTerrainTex;',
        'vec2 syW = vTerrainWorld.xz;',
        // 도메인 워프 — 저주파 노이즈로 UV 를 완만히 비틀어 타일 격자가 일자인(∼行·列)으로 나란히 서지 못하게 한다
        'vec2 syWarp = vec2(syFbm2(syW * 0.021 + vec2(3.3, 8.8)), syFbm2(syW * 0.021 + vec2(9.1, 1.4))) - 0.5;',
        // 3중 스케일 × 서로 다른 회전 오프셋 샘플 (6 m · 13.9 m · 2.3 m) — 층마다 위상까지 어긋나게 워프
        'vec3 syA = syTerrainSample(syT, syRot2(vTerrainUv + syWarp * 0.85 + vec2(0.113, 0.527), 0.42));',
        'vec3 syB = syTerrainSample(syT, syRot2((vTerrainUv + syWarp * 2.0) * 0.43 + vec2(0.271, 0.613), -0.95));',
        'vec3 syC = syTerrainSample(syT, syRot2(vTerrainUv * 2.63 + syWarp * 0.35 + vec2(0.417, 0.193), 2.07));',
        // 저주파 macro noise — 블렌드 가중과 명도·색조를 지역마다 완만하게 바꿔 반복을 숨긴다
        'float syM1 = syFbm2(syW * 0.045 + vec2(1.7, 4.3));',
        'float syM2 = syFbm2(syW * 0.11 + vec2(8.1, 2.6));',
        'float syM3 = syFbm2(syW * 0.0127 + vec2(5.2, 9.4));',
        'float syM4 = syFbm2(syW * 0.026 + vec2(6.4, 0.8));',
        'float syW1 = smoothstep(0.30, 0.70, syM1);',
        'vec3 syTcol = mix(syA, syB, 0.44 + 0.42 * syW1);',
        'syTcol = mix(syTcol, syC, 0.18 + 0.22 * syM2);',
        'float syLum = 0.76 + 0.48 * syM3;',
        'vec3 syTint = mix(vec3(0.90, 1.01, 0.85), vec3(1.09, 1.01, 0.90), syM2);',
        'syTint *= mix(vec3(0.95, 0.97, 1.02), vec3(1.05, 1.02, 0.97), syM4);',
        'syTcol *= syLum * syTint;',
        'diffuseColor.rgb = syTcol * 1.55;',
      ].join('\n'),
    );
  };
  mat.customProgramCacheKey = () => 'sy-terrain-pbr-v3-detile-warp';
  return mat;
}
