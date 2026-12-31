// 선유도 v2 — 3단계 CC0 에셋 매니페스트 (Poly Haven · CC0 1.0 · https://polyhaven.com/license)
// · 모든 파일은 저장소 내부 assets/ 에 번들(외부 CDN 핫링크 0).
// · 상세 출처·원본 URL·용량은 assets/credits.json (scripts/fetch_stage3_assets.py 산출).

export const STAGE3_LICENSE = 'CC0 1.0 Universal (Poly Haven — https://polyhaven.com/license)';
// 에셋 캐시 무효화 태그 (에셋 재생성 시 갱신)
export const STAGE3_ASSET_VERSION = '2026-12-31-s3.7c';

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
  // ── v3.7 추가 CC0 텍스처 5세트 (scripts/fetch_stage3_7_assets.py) ──
  pebble: {
    label: '하천 자갈·조약돌 (환경계류 바닥)', maxPx: 1024, source: 'https://polyhaven.com/a/ganges_river_pebbles',
    diff: 'assets/textures/pebble_diff.webp', nor: 'assets/textures/pebble_nor.webp', arm: 'assets/textures/pebble_arm.webp',
  },
  mud: {
    label: '습지·계류 둔덕의 젖은 흙·돌', maxPx: 1024, source: 'https://polyhaven.com/a/brown_mud_rocks_01',
    diff: 'assets/textures/mud_diff.webp', nor: 'assets/textures/mud_nor.webp', arm: 'assets/textures/mud_arm.webp',
  },
  leaves: {
    label: '숲바닥 낙엽·이끼', maxPx: 1024, source: 'https://polyhaven.com/a/forest_leaves_02',
    diff: 'assets/textures/leaves_diff.webp', nor: 'assets/textures/leaves_nor.webp', arm: 'assets/textures/leaves_arm.webp',
  },
  meadow: {
    label: '야생초지 잔디·풀', maxPx: 1024, source: 'https://polyhaven.com/a/leafy_grass',
    diff: 'assets/textures/meadow_diff.webp', nor: 'assets/textures/meadow_nor.webp', arm: 'assets/textures/meadow_arm.webp',
  },
  rockmoss: {
    label: '이끼 낀 자연석', maxPx: 1024, source: 'https://polyhaven.com/a/mossy_rock',
    diff: 'assets/textures/rockmoss_diff.webp', nor: 'assets/textures/rockmoss_nor.webp', arm: 'assets/textures/rockmoss_arm.webp',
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
  // ── v3.7 추가 CC0 모델 22종 (scripts/fetch_stage3_7_assets.py) ──
  grass_a: { url: 'assets/models/grass_a.glb', label: '긴 풀포기 (grass_medium_01 · 알파)', source: 'https://polyhaven.com/a/grass_medium_01' },
  grass_b: { url: 'assets/models/grass_b.glb', label: '여린 풀포기 (grass_medium_02 · 알파)', source: 'https://polyhaven.com/a/grass_medium_02' },
  grass_c: { url: 'assets/models/grass_c.glb', label: '뭉쳐 자라는 억새·잔디 포기 (grass_bermuda_01 · 알파)', source: 'https://polyhaven.com/a/grass_bermuda_01' },
  flower_a: { url: 'assets/models/flower_a.glb', label: '노란 들꽃 (celandine_01 · 알파)', source: 'https://polyhaven.com/a/celandine_01' },
  flower_b: { url: 'assets/models/flower_b.glb', label: '주황 들꽃 (flower_ursinia · 알파)', source: 'https://polyhaven.com/a/flower_ursinia' },
  flower_c: { url: 'assets/models/flower_c.glb', label: '가자니아 (flower_gazania · 알파)', source: 'https://polyhaven.com/a/flower_gazania' },
  flower_d: { url: 'assets/models/flower_d.glb', label: '보라빛 작은 꽃 (periwinkle_plant)', source: 'https://polyhaven.com/a/periwinkle_plant' },
  dandelion: { url: 'assets/models/dandelion.glb', label: '민들레 (dandelion_01 · 알파)', source: 'https://polyhaven.com/a/dandelion_01' },
  shrub_c: { url: 'assets/models/shrub_c.glb', label: '꽃 피는 관목 군락 (shrub_01 · 알파)', source: 'https://polyhaven.com/a/shrub_01' },
  shrub_d: { url: 'assets/models/shrub_d.glb', label: '둥근 관목 (shrub_04 · 알파)', source: 'https://polyhaven.com/a/shrub_04' },
  nettle: { url: 'assets/models/nettle.glb', label: '쐐기풀·수변 잡초 (nettle_plant · 알파)', source: 'https://polyhaven.com/a/nettle_plant' },
  weed: { url: 'assets/models/weed.glb', label: '야생 잡초 (weed_plant_02 · 알파)', source: 'https://polyhaven.com/a/weed_plant_02' },
  moss: { url: 'assets/models/moss.glb', label: '이끼 덩어리 (moss_01 · 알파)', source: 'https://polyhaven.com/a/moss_01' },
  rock_b: { url: 'assets/models/rock_b.glb', label: '계류 자연석 (rock_09)', source: 'https://polyhaven.com/a/rock_09' },
  rock_moss: { url: 'assets/models/rock_moss.glb', label: '이끼 낀 돌 (rock_moss_set_01)', source: 'https://polyhaven.com/a/rock_moss_set_01' },
  boulder: { url: 'assets/models/boulder.glb', label: '큰 호안 바위 (boulder_01)', source: 'https://polyhaven.com/a/boulder_01' },
  stone: { url: 'assets/models/stone.glb', label: '조약돌·자갈 무리 (stone_01)', source: 'https://polyhaven.com/a/stone_01' },
  potted_a: { url: 'assets/models/potted_a.glb', label: '화분 식물 (potted_plant_01)', source: 'https://polyhaven.com/a/potted_plant_01' },
  pot_clay: { url: 'assets/models/pot_clay.glb', label: '점토 화분 (planter_pot_clay)', source: 'https://polyhaven.com/a/planter_pot_clay' },
  picnic_table: { url: 'assets/models/picnic_table.glb', label: '목재 피크닉 탁자 (wooden_picnic_table)', source: 'https://polyhaven.com/a/wooden_picnic_table' },
  trash_can: { url: 'assets/models/trash_can.glb', label: '공원 쓰레기통 (metal_trash_can)', source: 'https://polyhaven.com/a/metal_trash_can' },
  binoculars: { url: 'assets/models/binoculars.glb', label: '조류전망대 망원경 (vintage_binocular)', source: 'https://polyhaven.com/a/vintage_binocular' },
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
