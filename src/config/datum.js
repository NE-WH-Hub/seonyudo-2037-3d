// 선유도 v2 — 단일 좌표·표고 기준 (Single Source of Truth)
// 1 unit = 1 m (수평·수직 동일) · kEL = 1.0 · y = EL − 2.50 (M.W.L EL +2.50 → y 0.00)
// 방위: +X 동(East) / +Z 남(South) → −Z 북(North)

export const DATUM = Object.freeze({
  unit: '1 unit = 1 m',
  kEL: 1.0,
  MWL_EL: 2.50,          // 한강 평수위 (y = 0.00)
  HWL_EL: 13.84,         // 한강 홍수위 200년 빈도 (y = +11.34)
  riverBedEL: -4.00,     // 수저면 가정 (y = -6.50)
  origin: Object.freeze({ lat: 37.5435, lon: 126.9000 }), // 선유도 중심부
  axes: '+X East / +Z South (-Z North)',
  rotationY: 'x = cx + u·cos(ry) + v·sin(ry) ; z = cz − u·sin(ry) + v·cos(ry)',
  world: Object.freeze({
    xmin: -1000, xmax: 1100,
    zmin: -1100, zmax: 1150,
    ymin: -6.50, ymax: 23.50,
  }),
});

export const KEL = DATUM.kEL;
export const MWL_EL = DATUM.MWL_EL;
export const HWL_EL = DATUM.HWL_EL;
export const WATER_Y = 0.00;                                  // M.W.L EL +2.50
export const RIVER_BED_Y = (DATUM.riverBedEL - DATUM.MWL_EL) * DATUM.kEL; // -6.50

// 설계 표고 (EL, m) — 2단계 실측 확정 전까지 stage1 설계도 값
export const DESIGN_EL = Object.freeze({
  walkway: 3.20,       // 선유도 수변 산책로 상단 (M.W.L +0.70)
  dutch: 6.50,         // 양화한강공원 둔치 · 선유교 스프링라인 기초 · 북측 수변 밴드
  city: 12.00,         // 남측 도심 지반 (잠정) · 북측 배후 도심 (잠정)
  parkTop: 16.30,      // 선유도 공원 상부 평탄면 (16.20~16.40)
  seonyugyoArcStart: 3.106,
  seonyugyoCrest: 18.106,
  seonyugyoApproach: 14.606,
});

// 2단계 전망대 데크 표고 — 가정치(사용자 승인: 공원 상부 +16.30보다 높게, 하강로 방향 유지)
// 공원 상부 EL +16.30 대비 +3.20 m 위 → y = +17.00 m
export const OBSERVATORY_DECK_EL = 19.50;
export const OBSERVATORY_CLEARANCE_EL = OBSERVATORY_DECK_EL - DESIGN_EL.parkTop; // +3.20

// EL(표고, m) → world y(m). kEL = 1.0 (연직 압축 없음)
export function yFromEL(el) {
  return (el - DATUM.MWL_EL) * DATUM.kEL;
}

// world y(m) → EL(표고, m)
export function elFromY(y) {
  return y / DATUM.kEL + DATUM.MWL_EL;
}

const M_PER_DEG_LAT = 111320;
const M_PER_DEG_LON = M_PER_DEG_LAT * Math.cos((DATUM.origin.lat * Math.PI) / 180);

// 위경도 → 로컬 미터 (x 동+, z 남+)
export function latLonToLocal(lat, lon) {
  return {
    x: (lon - DATUM.origin.lon) * M_PER_DEG_LON,
    z: -(lat - DATUM.origin.lat) * M_PER_DEG_LAT,
  };
}

// 로컬 미터 → 위경도
export function localToLatLon(x, z) {
  return {
    lat: DATUM.origin.lat - z / M_PER_DEG_LAT,
    lon: DATUM.origin.lon + x / M_PER_DEG_LON,
  };
}

export function inWorld(x, z) {
  const w = DATUM.world;
  return x >= w.xmin && x <= w.xmax && z >= w.zmin && z <= w.zmax;
}
