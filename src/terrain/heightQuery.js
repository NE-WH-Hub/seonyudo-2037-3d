// 선유도 v2 — 단일 지반 높이/구역 조회 (getGroundHeight / getZoneAt)
// 모든 바닥 높이의 단일 공급원. 순수 JS (Three.js 의존 0) → 검증 하네스에서도 그대로 실행.
// · 지반 A  선유도 섬        : M.W.L y=0.00 · 산책로 EL+3.20(y+0.70, 폭 4.6m) · 식생 사면(폭 30m) · 공원 상부 EL+16.30(y+13.80)
// · 지반 B  양화한강공원 둔치 : EL+6.50(y+4.00) 평탄면 + 강변 산책로 띠(폭 4.6m)
// · 지반 B′ 남측 도심 지반    : B 와 맞닿는 내륙 경계(seam)에서 16m 완만 사면으로 EL+6.50→EL+12.0(y+9.50)
// · 지반 C  북측 합정·망원 수변: 해안선에서 120m 수변 둔치 EL+6.50(y+4.00) → 30m 사면 → 배후 EL+12.0(y+9.50)

import { yFromEL, elFromY, WATER_Y, DESIGN_EL } from '../config/datum.js';
import { ANCHORS } from '../config/anchors.js';
import { gateRoadBankProfile } from './gateRoadShape.js';
import { isSunkenInterior, TG_SHAPE } from './timeGardenShape.js';

export const ZONE_RIVER = 'river';

// ── 양화대교 교차부 성토 둔덕 (단일 진실 소스) ────────────────────────────────
// 선유도 섬 상부에서 양화대교(동·서 덱 8차선 + 인도)와 겹치는 구간만 흙을 도로 상판 높이까지 성토한 둔덕.
//   · 정상(crest): 덱 바깥 가장자리(outerEdgeLat 11.3 m)까지 · 높이 = 양화대교 상판(y 22.00) − 0.45 m = y 21.55
//   · 서쪽(공원 쪽) 사면(v3.7.1): 정상 가장자리 → +34.0 m 폭 smoothstep 하강 → 공원 상부 평탄면(y 13.80),
//     즉 덱 중심선에서 45.3 m 부터 기존 평탄면 (확장 온실·수질정화원·관리사무소·서·중앙 공원은 그대로 13.80)
//     사용자 요청(19765 노란 빗금) "기울기를 완만하게" — 종전 18.0 m(최대 경사 64.6%) → 34.0 m(최대 34.2%, 평균 22.8%, 약 1.89배 연장)
//   · 동쪽(검문소·섬 끝 쪽) 사면: 정상 가장자리 → 검문소 동측 벽면(덱 중심선에서 22.09 m)에서 평탄면 도달 (폭 10.79 m)
//   · 외곽 호안 사면(폭 30 m)에서는 기존 호안 프로파일과 같은 비율(shore)로 비례해 산책로 y 0.70 · 수면으로 이어짐
//     (경계 정점 y 0.70 불변 → 호안 스커트·산책로·조류관찰대 불변)
//   · 검문소 건물 풋프린트(8.4×34.4 m · rot −0.51) 안은 평탄면 유지: 1F 플레이트 상면 13.92·3F(y 22.00)↔대교 진입 데크
//     단차 0.000 m 불변. 성토는 검문소 서·북·남쪽 기단까지 차오르고(서쪽 벽면이 옹벽) 동쪽 벽면은 13.80 에서 끝난다.
// 순수 JS(Three 의존 0) — 지형 메시 정점 높이(island.js heightFn → getHeightInZone)와 getGroundHeight 가 같은 식을 쓴다.
export const EMBANKMENT = Object.freeze({
  CREST_BELOW_DECK: 0.45,
  CREST_LAT: ANCHORS.yanghwaBridge.outerEdgeLat != null ? ANCHORS.yanghwaBridge.outerEdgeLat : 11.3,
  WEST_SLOPE_WIDTH: 34.0,
});

const EMB_DECK_EL = ANCHORS.yanghwaBridge.deckEL != null ? ANCHORS.yanghwaBridge.deckEL : ANCHORS.yanghwaBridge.deckELProvisional;
const EMB_CREST_Y = yFromEL(EMB_DECK_EL) - EMBANKMENT.CREST_BELOW_DECK;   // 22.00 − 0.45 = 21.55
const EMB_CP = ANCHORS.checkpoint;
const EMB_CP_COS = Math.cos(EMB_CP.rot), EMB_CP_SIN = Math.sin(EMB_CP.rot);
const EMB_PAD_HU = EMB_CP.size[0] / 2, EMB_PAD_HV = EMB_CP.size[1] / 2;

// 폴리라인 세그먼트(닫지 않음) — 점까지 거리와 부호 있는 횡오프셋(lat, 오른쪽 +)
function embSegs(pts) {
  const segs = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1];
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const l2 = dx * dx + dz * dz;
    segs.push({ ax: a[0], az: a[1], dx, dz, l2, il: 1 / Math.sqrt(l2 || 1) });
  }
  return segs;
}
const EMB_EAST_SEGS = embSegs(ANCHORS.yanghwaBridge.eastDeck);
const EMB_WEST_SEGS = embSegs(ANCHORS.yanghwaBridge.westDeck);

function embNearest(x, z, segs) {
  let best = Infinity, blat = 0;
  for (let i = 0; i < segs.length; i++) {
    const s = segs[i];
    let t = s.l2 > 0 ? ((x - s.ax) * s.dx + (z - s.az) * s.dz) / s.l2 : 0;
    if (t < 0) t = 0; else if (t > 1) t = 1;
    const qx = s.ax + t * s.dx, qz = s.az + t * s.dz;
    const d2 = (x - qx) * (x - qx) + (z - qz) * (z - qz);
    if (d2 < best) { best = d2; blat = (s.dx * (z - s.az) - s.dz * (x - s.ax)) * s.il; }
  }
  return [Math.sqrt(best), blat];
}

// 검문소 중심의 동측 덱 기준 횡오프셋(≈17.89) + 건물 반폭(4.2) = 동측 사면 발끝(≈22.09)
const EMB_CP_LAT = embNearest(EMB_CP.center[0], EMB_CP.center[1], EMB_EAST_SEGS)[1];
const EMB_EAST_TOE = EMB_CP_LAT + EMB_PAD_HU;
const EMB_WEST_TOE = EMBANKMENT.CREST_LAT + EMBANKMENT.WEST_SLOPE_WIDTH;

// 점 → 양화대교 성토 프로파일 { frac: 0..1, dist: 덱 중심선까지 거리, side: 'E' | 'W' }
// frac = 1 이면 정상(도로 덱 아래), 0 이면 성토 없음(기존 지형 그대로)
export function getBridgeFillInfo(x, z) {
  const e = embNearest(x, z, EMB_EAST_SEGS);
  const w = embNearest(x, z, EMB_WEST_SEGS);
  let dist, lat, side;
  if (e[0] <= w[0]) { dist = e[0]; lat = e[1]; side = lat >= 0 ? 'E' : 'W'; }
  else { dist = w[0]; lat = w[1]; side = lat >= 0 ? 'W' : 'E'; }
  if (dist <= EMBANKMENT.CREST_LAT) return { frac: 1, dist, side };
  const toe = side === 'E' ? EMB_EAST_TOE : EMB_WEST_TOE;
  if (dist >= toe) return { frac: 0, dist, side };
  return { frac: 1 - smoothstep((dist - EMBANKMENT.CREST_LAT) / (toe - EMBANKMENT.CREST_LAT)), dist, side };
}

// 검문소 건물 풋프린트(로컬 u·v) 판정 — 이 안쪽은 평탄면(y 13.80) 유지
export function isCheckpointPad(x, z) {
  const dx = x - EMB_CP.center[0], dz = z - EMB_CP.center[1];
  const u = dx * EMB_CP_COS - dz * EMB_CP_SIN;
  const v = dx * EMB_CP_SIN + dz * EMB_CP_COS;
  return Math.abs(u) <= EMB_PAD_HU + 1e-6 && Math.abs(v) <= EMB_PAD_HV + 1e-6;
}

// 섬 상부 기준 높이(baseH)에 더할 성토 높이 — 호안 사면 비율(shore)에 비례해 수면·산책로로 자연스럽게 이어짐
// v3.7.2: gateRoad 지반 융합 벤치(차도 성토 = 잔디 법면)도 같은 단일 진실 소스에서 합산한다.
//   · 벤치는 공원 상부(shore≈1) 구간에만 정의되고, 성토 정상(21.55)을 넘지 않는다.
function islandFillExtra(x, z, baseH, withBank = true) {
  const yW = yFromEL(DESIGN_EL.walkway);
  const yT = yFromEL(DESIGN_EL.parkTop);
  const shore = (baseH - yW) / (yT - yW);      // 0(산책로 y 0.70) → 1(공원 상부 y 13.80)
  if (shore <= 0) return 0;
  let extra = 0;
  if (!isCheckpointPad(x, z)) {
    const info = getBridgeFillInfo(x, z);
    if (info.frac > 0) extra = (EMB_CREST_Y - yT) * info.frac * Math.min(1, shore);
  }
  if (withBank) {
    const bp = gateRoadBankProfile(x, z);
    if (bp != null) {
      const nat = baseH + extra;
      extra = Math.min(Math.max(nat, bp.down), bp.up) - baseH;   // 성토(≤ down) · 절토(≥ up) · 그 사이는 자연 지형
    }
  }
  return extra;
}

// HUD·검증용: 섬 상부에서 성토로 더해진 높이 (0 = 성토 영향 없음)
export function getIslandFillExtra(x, z, withBank = true) {
  if (getZoneAt(x, z) !== 'A_seonyudo') return 0;
  const def = state.byId.get('A_seonyudo');
  if (!def) return 0;
  return islandFillExtra(x, z, heightForProfile('island', fieldOfDef(def, x, z)), withBank);
}

export const PROFILE_CONST = Object.freeze({
  ISLAND_WALKWAY_WIDTH: 4.6,
  ISLAND_SLOPE_WIDTH: 30.0,
  PARK_WALKWAY_WIDTH: 4.6,
  CITY_EMBANKMENT_WIDTH: 16.0,
  NORTH_WALKWAY_WIDTH: 4.6,
  NORTH_LOW_BAND_WIDTH: 120.0,
  NORTH_SLOPE_WIDTH: 30.0,
});

const PROFILE_SPEC = {
  island: {
    thresholds: [PROFILE_CONST.ISLAND_WALKWAY_WIDTH, PROFILE_CONST.ISLAND_WALKWAY_WIDTH + PROFILE_CONST.ISLAND_SLOPE_WIDTH],
    bands: ['walkway', 'slope', 'plateau'],
    detailBands: [0, 1],
  },
  park: {
    thresholds: [PROFILE_CONST.PARK_WALKWAY_WIDTH],
    bands: ['walkway', 'park'],
    detailBands: [0],
  },
  city: {
    thresholds: [PROFILE_CONST.CITY_EMBANKMENT_WIDTH],
    bands: ['embankment', 'city'],
    detailBands: [0],
  },
  north_bank: {
    thresholds: [
      PROFILE_CONST.NORTH_WALKWAY_WIDTH,
      PROFILE_CONST.NORTH_LOW_BAND_WIDTH,
      PROFILE_CONST.NORTH_LOW_BAND_WIDTH + PROFILE_CONST.NORTH_SLOPE_WIDTH,
    ],
    bands: ['walkway', 'waterfront', 'slope', 'plateau'],
    detailBands: [2],
  },
};

const state = {
  configured: false,
  grounds: [],
  byId: new Map(),
  shared: new Map(),
};

// 폴리라인을 [ax, az, dx, dz, len2] 평면 배열로 미리 굽는다 (거리 계산 고속화)
function buildEdges(pts, closed) {
  const n = closed ? pts.length : pts.length - 1;
  const arr = new Float64Array(n * 5);
  for (let i = 0; i < n; i++) {
    const a = pts[i];
    const b = closed ? pts[(i + 1) % pts.length] : pts[i + 1];
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const k = i * 5;
    arr[k] = a[0]; arr[k + 1] = a[1]; arr[k + 2] = dx; arr[k + 3] = dz; arr[k + 4] = dx * dx + dz * dz;
  }
  return arr;
}

function distToEdges(x, z, edges) {
  let best = Infinity;
  for (let i = 0; i < edges.length; i += 5) {
    const ax = edges[i], az = edges[i + 1], dx = edges[i + 2], dz = edges[i + 3], l2 = edges[i + 4];
    let t = l2 > 0 ? ((x - ax) * dx + (z - az) * dz) / l2 : 0;
    if (t < 0) t = 0; else if (t > 1) t = 1;
    const px = ax + t * dx - x, pz = az + t * dz - z;
    const d = px * px + pz * pz;
    if (d < best) best = d;
  }
  return Math.sqrt(best);
}

function pointInDef(x, z, def) {
  const e = def.edgesClosed;
  let inside = false;
  for (let i = 0; i < e.length; i += 5) {
    const xi = e[i], zi = e[i + 1], dx = e[i + 2], dz = e[i + 3];
    const zj = zi + dz;
    if (((zi > z) !== (zj > z)) && (x < xi + dx * (z - zi) / dz)) inside = !inside;
  }
  return inside;
}

export function configureGrounds(data) {
  if (!data || !Array.isArray(data.grounds)) throw new Error('grounds.json: grounds[] 가 없습니다');
  const grounds = [];
  const byId = new Map();
  for (const g of data.grounds) {
    const raw = g.points;
    if (!Array.isArray(raw) || raw.length < 3) throw new Error(`ground ${g.id}: points 부족`);
    const pts = (raw.length > 1 && raw[0][0] === raw[raw.length - 1][0] && raw[0][1] === raw[raw.length - 1][1])
      ? raw.slice(0, -1)
      : raw.slice();
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const p of pts) {
      if (p[0] < minX) minX = p[0];
      if (p[0] > maxX) maxX = p[0];
      if (p[1] < minZ) minZ = p[1];
      if (p[1] > maxZ) maxZ = p[1];
    }
    const def = {
      id: g.id, code: g.code || g.id, name: g.name || g.id, profile: g.profile || 'park',
      source: g.source || '', pts, area_m2: g.area_m2 || 0,
      bbox: { minX, maxX, minZ, maxZ },
      raw,
      spec: PROFILE_SPEC[g.profile],
      edgesClosed: buildEdges(pts, true),
    };
    if (!def.spec) throw new Error(`ground ${g.id}: 알 수 없는 profile ${g.profile}`);
    if (def.profile === 'park') {
      const r = g.waterfront_index_range;
      if (!Array.isArray(r)) throw new Error('park: waterfront_index_range 필요');
      def.frontierPts = pts.slice(r[0], r[1] + 1);
      def.frontierEdges = buildEdges(def.frontierPts, false);
    }
    grounds.push(def);
    byId.set(def.id, def);
  }
  // B2 seam = B 내륙 경계 (B2 앞선 seam_index_range)
  for (const g of data.grounds) {
    if (g.profile === 'city') {
      const host = byId.get(g.seam_ground);
      if (!host) throw new Error(`city: seam_ground ${g.seam_ground} 없음`);
      const r = g.seam_index_range;
      byId.get(g.id).seamPts = host.pts.slice(r[0], r[1] + 1);
      byId.get(g.id).seamEdges = buildEdges(byId.get(g.id).seamPts, false);
    }
    if (g.profile === 'north_bank') {
      if (!Array.isArray(g.shoreline) || g.shoreline.length < 2) throw new Error('north_bank: shoreline 필요');
      byId.get(g.id).shorePts = g.shoreline.map((p) => [p[0], p[1]]);
      byId.get(g.id).shoreEdges = buildEdges(byId.get(g.id).shorePts, false);
    }
  }
  // 구역 체크 순서: A → B → B′ → C (공유 경계선은 B 가 먼저 잡힌다 — 높이는 양쪽 모두 4.00 m 로 연속)
  state.grounds = grounds;
  state.byId = byId;
  state.configured = true;
  return true;
}

export function isConfigured() { return state.configured; }
export function getAllGroundDefs() { return state.grounds.slice(); }
export function getGroundDef(id) { return state.byId.get(id) || null; }
export function getProfileSpec(profile) { return PROFILE_SPEC[profile]; }
export function getBandThresholds(profile) { return PROFILE_SPEC[profile].thresholds; }
export function getBandKeys(profile) { return PROFILE_SPEC[profile].bands; }
export function getDetailBands(profile) { return PROFILE_SPEC[profile].detailBands; }

export function smoothstep(t) {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  return t * t * (3 - 2 * t);
}

export function pointInPolygon(x, z, pts) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const xi = pts[i][0], zi = pts[i][1];
    const xj = pts[j][0], zj = pts[j][1];
    if (((zi > z) !== (zj > z)) && (x < ((xj - xi) * (z - zi)) / (zj - zi) + xi)) inside = !inside;
  }
  return inside;
}

// 점 → 열린 폴리라인 최단 거리
export function distToPolyline(x, z, pts) {
  let best = Infinity;
  for (let i = 0; i < pts.length - 1; i++) {
    const ax = pts[i][0], az = pts[i][1];
    const dx = pts[i + 1][0] - ax, dz = pts[i + 1][1] - az;
    const l2 = dx * dx + dz * dz;
    let t = l2 > 0 ? ((x - ax) * dx + (z - az) * dz) / l2 : 0;
    if (t < 0) t = 0; else if (t > 1) t = 1;
    const px = ax + t * dx, pz = az + t * dz;
    const d = Math.hypot(x - px, z - pz);
    if (d < best) best = d;
  }
  return best;
}

// 점 → 닫힌 폴리곤 경계 최단 거리
export function distToPolygonBoundary(x, z, pts) {
  let best = Infinity;
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[(i + 1) % n];
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const l2 = dx * dx + dz * dz;
    let t = l2 > 0 ? ((x - a[0]) * dx + (z - a[1]) * dz) / l2 : 0;
    if (t < 0) t = 0; else if (t > 1) t = 1;
    const px = a[0] + t * dx, pz = a[1] + t * dz;
    const d = Math.hypot(x - px, z - pz);
    if (d < best) best = d;
  }
  return best;
}

// 지반별 기준 거리장(scalar field): 밴드·높이 모두 이 값 하나로 결정된다.
function fieldOfDef(def, x, z) {
  switch (def.profile) {
    case 'island': return distToEdges(x, z, def.edgesClosed);
    case 'park': return distToEdges(x, z, def.frontierEdges);
    case 'city': return distToEdges(x, z, def.seamEdges);
    case 'north_bank': return distToEdges(x, z, def.shoreEdges);
    default: return 0;
  }
}

export function getFieldAt(x, z, zoneId) {
  const def = state.byId.get(zoneId);
  if (!def) return 0;
  return fieldOfDef(def, x, z);
}

export function getBandIndex(profile, field) {
  const th = PROFILE_SPEC[profile].thresholds;
  let idx = 0;
  while (idx < th.length && field >= th[idx]) idx++;
  return idx;
}

export function getBandAt(x, z, zoneId) {
  const def = state.byId.get(zoneId);
  if (!def) return 'water';
  return def.spec.bands[getBandIndex(def.profile, fieldOfDef(def, x, z))];
}

export function getZoneAt(x, z) {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return ZONE_RIVER;
  for (const g of state.grounds) {
    const b = g.bbox;
    if (x < b.minX || x > b.maxX || z < b.minZ || z > b.maxZ) continue;
    if (pointInDef(x, z, g)) return g.id;
  }
  return ZONE_RIVER;
}

function heightForProfile(profile, d) {
  switch (profile) {
    case 'island': {
      const yW = yFromEL(DESIGN_EL.walkway);   // +0.70
      const yT = yFromEL(DESIGN_EL.parkTop);   // +13.80
      const t = smoothstep((d - PROFILE_CONST.ISLAND_WALKWAY_WIDTH) / PROFILE_CONST.ISLAND_SLOPE_WIDTH);
      return yW + (yT - yW) * t;
    }
    case 'park':
      return yFromEL(DESIGN_EL.dutch);          // +4.00
    case 'city': {
      const yP = yFromEL(DESIGN_EL.dutch);      // +4.00 (B 와 맞닿는 경계)
      const yC = yFromEL(DESIGN_EL.city);       // +9.50
      return yP + (yC - yP) * smoothstep(d / PROFILE_CONST.CITY_EMBANKMENT_WIDTH);
    }
    case 'north_bank': {
      const yL = yFromEL(DESIGN_EL.dutch);      // +4.00
      const yC = yFromEL(DESIGN_EL.city);       // +9.50
      const t = smoothstep((d - PROFILE_CONST.NORTH_LOW_BAND_WIDTH) / PROFILE_CONST.NORTH_SLOPE_WIDTH);
      return yL + (yC - yL) * t;
    }
    default:
      return WATER_Y;
  }
}

// 거리장 값(field)으로 직접 높이 계산 (메시 빌더가 필드 재계산 없이 사용)
export function getHeightFromField(profile, field) {
  return heightForProfile(profile, field);
}

// 구역 id 를 직접 지정해 높이 조회 (경계선 처리용)
// 선유도(profile 'island')는 양화대교 교차부 성토 둔덕 + v3.7.2 gateRoad 잔디 성토 벤치 높이를 같은 식으로 더한다.
export function getHeightInZone(x, z, zoneId, withBank = true, ignoreSunken = false) {
  const def = state.byId.get(zoneId);
  if (!def) return WATER_Y;
  // v3.7.4: 시간의 정원 반지하 생태공원 — 수조벽 안쪽면(개구부) 안은 실제 지형을 y 9.20(깊이 4.60 m)로 절토.
  //   경계선(수조벽 안쪽 면) 위 점은 strict inside 에서 제외 → 지상 13.80 유지(지형 메시 hole 모서리 = 13.80).
  if (!ignoreSunken && def.profile === 'island' && isSunkenInterior(x, z)) return TG_SHAPE.floorY;
  const base = heightForProfile(def.profile, fieldOfDef(def, x, z));
  if (def.profile === 'island') return base + islandFillExtra(x, z, base, withBank);
  return base;
}

// 통합 높이 조회: 지반 내부 → 지반 높이, 수역 → 수면 y=0.00
export function getGroundHeight(x, z) {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return WATER_Y;
  const zone = getZoneAt(x, z);
  if (zone === ZONE_RIVER) return WATER_Y;
  return getHeightInZone(x, z, zone);
}

// v3.7.2: gateRoad 지반 융합 벤치를 제외한 '자연 지형' 높이 (비교·보고용 — 검증 단일 진실 아님)
export function getNaturalGroundHeight(x, z) {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return WATER_Y;
  const zone = getZoneAt(x, z);
  if (zone === ZONE_RIVER) return WATER_Y;
  return getHeightInZone(x, z, zone, false);
}

// v3.7.2: gateRoad 벤치 진단 — 자연 지형 · 융합 지형 · 벤치 목표 · 성토 높이
//  roadBank: 경사 법면이 실제로 지형을 올린 높이(0 = 영향 없음)
export function getGateRoadBankInfo(x, z) {
  if (getZoneAt(x, z) !== 'A_seonyudo') return null;
  const nat = getNaturalGroundHeight(x, z);
  const fused = getGroundHeight(x, z);
  const bp = gateRoadBankProfile(x, z);
  return { naturalY: nat, fusedY: fused, targetY: bp ? bp.down : null, cutCapY: bp ? bp.up : null, raise: fused - nat };
}

export function getElevation(x, z) {
  return elFromY(getGroundHeight(x, z));
}
