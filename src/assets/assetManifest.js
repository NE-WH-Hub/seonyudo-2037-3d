// 선유도 v2 — 3단계 CC0 에셋 매니페스트 (Poly Haven · CC0 1.0 · https://polyhaven.com/license)
// · 모든 파일은 저장소 내부 assets/ 에 번들(외부 CDN 핫링크 0).
// · 상세 출처·원본 URL·용량은 assets/credits.json (scripts/fetch_stage3_assets.py 산출).

export const STAGE3_LICENSE = 'CC0 1.0 Universal (Poly Haven — https://polyhaven.com/license)';
// 에셋 캐시 무효화 태그 (에셋 재생성 시 갱신)
export const STAGE3_ASSET_VERSION = '2026-12-30-s3.3';

export const STAGE3_TEXTURE_SETS = Object.freeze({
  concrete: {
    label: '노출 콘크리트', maxPx: 1024, source: 'https://polyhaven.com/a/concrete_wall_006',
    diff: 'assets/textures/concrete_diff.webp', nor: 'assets/textures/concrete_nor.webp', arm: 'assets/textures/concrete_arm.webp',
  },
  brick: {
    label: '적벽돌 (0.5B 점토벽돌)', maxPx: 1024, source: 'https://polyhaven.com/a/red_brick_03',
    diff: 'assets/textures/brick_diff.webp', nor: 'assets/textures/brick_nor.webp', arm: 'assets/textures/brick_arm.webp',
  },
  corten: {
    label: '녹슨 코르텐 강판', maxPx: 1024, source: 'https://polyhaven.com/a/rust_coarse_01',
    diff: 'assets/textures/corten_diff.webp', nor: 'assets/textures/corten_nor.webp', arm: 'assets/textures/corten_arm.webp',
  },
  wood: {
    label: '목재 데크 플랭크', maxPx: 1024, source: 'https://polyhaven.com/a/weathered_planks',
    diff: 'assets/textures/wood_diff.webp', nor: 'assets/textures/wood_nor.webp', arm: 'assets/textures/wood_arm.webp',
  },
  asphalt: {
    label: '아스팔트', maxPx: 512, source: 'https://polyhaven.com/a/asphalt_02',
    diff: 'assets/textures/asphalt_diff.webp', nor: 'assets/textures/asphalt_nor.webp', arm: 'assets/textures/asphalt_arm.webp',
  },
  grass: {
    label: '공원 잔디', maxPx: 512, source: 'https://polyhaven.com/a/aerial_grass_rock',
    diff: 'assets/textures/grass_diff.webp', nor: 'assets/textures/grass_nor.webp', arm: 'assets/textures/grass_arm.webp',
  },
  soil: {
    label: '식생 사면 흙·풀', maxPx: 512, source: 'https://polyhaven.com/a/forrest_ground_01',
    diff: 'assets/textures/soil_diff.webp', nor: 'assets/textures/soil_nor.webp', arm: 'assets/textures/soil_arm.webp',
  },
  granite: {
    label: '화강암 보도석', maxPx: 512, source: 'https://polyhaven.com/a/granite_tile',
    diff: 'assets/textures/granite_diff.webp', nor: 'assets/textures/granite_nor.webp', arm: 'assets/textures/granite_arm.webp',
  },
});

export const STAGE3_MODEL_FILES = Object.freeze({
  bench: { url: 'assets/models/bench.glb', label: '공원 벤치 (painted_wooden_bench)', source: 'https://polyhaven.com/a/painted_wooden_bench' },
  planter: { url: 'assets/models/planter.glb', label: '목재 플랜터 박스 (planter_box_01)', source: 'https://polyhaven.com/a/planter_box_01' },
  rock: { url: 'assets/models/rock.glb', label: '바위 (rock_07)', source: 'https://polyhaven.com/a/rock_07' },
  shrub_a: { url: 'assets/models/shrub_a.glb', label: '관목 군락 (shrub_02 · 알파 컷아웃)', source: 'https://polyhaven.com/a/shrub_02' },
  shrub_b: { url: 'assets/models/shrub_b.glb', label: '어린 관목 (shrub_03 · 알파 컷아웃)', source: 'https://polyhaven.com/a/shrub_03' },
  fern: { url: 'assets/models/fern.glb', label: '고사리 (fern_02 · 알파 컷아웃)', source: 'https://polyhaven.com/a/fern_02' },
  picnic_set: { url: 'assets/models/picnic_set.glb', label: '야외 테이블·의자 세트 (outdoor_table_chair_set_01)', source: 'https://polyhaven.com/a/outdoor_table_chair_set_01' },
});

export const STAGE3_CREDITS_URL = 'assets/credits.json';

export function stage3AssetUrls() {
  const urls = [STAGE3_CREDITS_URL];
  for (const k of Object.keys(STAGE3_TEXTURE_SETS)) {
    const t = STAGE3_TEXTURE_SETS[k];
    urls.push(t.diff, t.nor, t.arm);
  }
  for (const k of Object.keys(STAGE3_MODEL_FILES)) urls.push(STAGE3_MODEL_FILES[k].url);
  return urls;
}
