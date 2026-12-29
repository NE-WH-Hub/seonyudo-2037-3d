// 선유도 v2 — 단일 지반 높이/구역 조회 (getGroundHeight / getZoneAt)
// 모든 바닥 높이의 단일 공급원. 순수 JS (Three.js 의존 0) → 검증 하네스에서도 그대로 실행.
// · 지반 A  선유도 섬        : M.W.L y=0.00 · 산책로 EL+3.20(y+0.70, 폭 4.6m) · 식생 사면(폭 30m) · 공원 상부 EL+16.30(y+13.80)
// · 지반 B  양화한강공원 둔치 : EL+6.50(y+4.00) 평탄면 + 강변 산책로 띠(폭 4.6m)
// · 지반 B′ 남측 도심 지반    : B 와 맞닿는 내륙 경계(seam)에서 16m 완만 사면으로 EL+6.50→EL+12.0(y+9.50)
// · 지반 C  북측 합정·망원 수변: 해안선에서 120m 수변 둔치 EL+6.50(y+4.00) → 30m 사면 → 배후 EL+12.0(y+9.50)

import { yFromEL, elFromY, WATER_Y, DESIGN_EL } from '../config/datum.js';

export const ZONE_RIVER = 'river';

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
export function getHeightInZone(x, z, zoneId) {
  const def = state.byId.get(zoneId);
  if (!def) return WATER_Y;
  return heightForProfile(def.profile, fieldOfDef(def, x, z));
}

// 통합 높이 조회: 지반 내부 → 지반 높이, 수역 → 수면 y=0.00
export function getGroundHeight(x, z) {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return WATER_Y;
  const zone = getZoneAt(x, z);
  if (zone === ZONE_RIVER) return WATER_Y;
  const def = state.byId.get(zone);
  return heightForProfile(def.profile, fieldOfDef(def, x, z));
}

export function getElevation(x, z) {
  return elFromY(getGroundHeight(x, z));
}
