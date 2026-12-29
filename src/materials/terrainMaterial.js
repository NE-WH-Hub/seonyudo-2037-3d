// 선유도 v2 — 3단계 지반 PBR 표면 재질
// · 지반 적응형 삼각망의 aTex 속성(0=화강암 포장 / 1=식생 사면 흙·풀 / 2=잔디)으로
//   CC0 PBR 알베도 텍스처 3종을 블렌딩하고, 구역색(vertexColors)을 옅게 곱해 밴드 팔레트를 유지한다.
// · UV 는 지반 빌더가 uv = (x/6, z/6) 로 공급.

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
    envMapIntensity: 0.55,
  });
  mat.userData.isTerrainPBR = true;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTerrainPaving = { value: g.diff };
    shader.uniforms.uTerrainMid = { value: gs.diff };
    shader.uniforms.uTerrainHigh = { value: gg.diff };
    shader.vertexShader = 'attribute float aTex;\nvarying float vTerrainTex;\nvarying vec2 vTerrainUv;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\n  vTerrainTex = aTex;\n  vTerrainUv = uv;',
    );
    shader.fragmentShader = 'uniform sampler2D uTerrainPaving;\nuniform sampler2D uTerrainMid;\nuniform sampler2D uTerrainHigh;\nvarying float vTerrainTex;\nvarying vec2 vTerrainUv;\n' + shader.fragmentShader.replace(
      '#include <map_fragment>',
      `#include <map_fragment>
      vec3 syTp = texture2D(uTerrainPaving, vTerrainUv).rgb;
      vec3 syTm = texture2D(uTerrainMid, vTerrainUv).rgb;
      vec3 syTh = texture2D(uTerrainHigh, vTerrainUv).rgb;
      vec3 syTcol = mix(syTp, syTm, smoothstep(0.28, 0.72, vTerrainTex));
      syTcol = mix(syTcol, syTh, smoothstep(1.28, 1.72, vTerrainTex));
      diffuseColor.rgb = syTcol * 1.42;`,
    );
  };
  mat.customProgramCacheKey = () => 'sy-terrain-pbr-v1';
  return mat;
}
