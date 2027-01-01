// 선유도 v2 — 3.7단계: 전 구역(9개 구역) 실사 전수 조사 + 빈 공간 일괄 채우기 — 순수 배치 레이아웃 (Three.js 의존 0)
//  · 기존 3단계 배치(교목 81 · 수양버들 10 · 갈대 297 · 관목 61 · 바위 10 · 소품)는 그대로 보존하고,
//    별도 시드(20370317)로 3.7 레이어를 추가한다(공유 PRNG 미소비 → 기존 배치 불변).
//  · 9개 구역: ① 서단 자생습초지 ② 선유마당 ③ 원형소극장·환경교실 ④ 바람의언덕·장애인주차장
//              ⑤ 카페테리아 나루·북측 호안 ⑥ 시간의 정원·수생식물원 ⑦ 녹색기둥·이야기관·선유정
//              ⑧ 환경계류·잔디마당·수질정화원 ⑨ 관리사무소·온실1·양화대교 성토부·조류전망대
//  · 모든 항목은 getGroundHeight() 로 지반에 착지하고, 산책로 회랑(trails)·건물·수조·광장·포장·계류를 침범하지 않는다.
//  · Three.js 의존 0 — 검증 하네스(quickjs)가 그대로 실행한다.

import { ANCHORS } from '../config/anchors.js';
import { WATER_Y } from '../config/datum.js';
import { getGroundHeight, getZoneAt, getFieldAt, getBridgeFillInfo } from '../terrain/heightQuery.js';
import { buildObservatoryLayout, buildYanghwaLayout } from '../bridges/bridgeGeometry.js';

export const Z37 = Object.freeze({
  seed: 20370317,
  zoneIds: ['Z1', 'Z2', 'Z3', 'Z4', 'Z5', 'Z6', 'Z7', 'Z8', 'Z9'],
  zoneNames: {
    Z1: '서단 자생습초지·선유도전망대 하부',
    Z2: '선유마당',
    Z3: '원형소극장·환경교실(네 개의 원형공간)',
    Z4: '바람의언덕·장애인주차장',
    Z5: '카페테리아 나루·북측 호안',
    Z6: '시간의 정원·수생식물원',
    Z7: '녹색기둥의 정원·이야기관·선유정',
    Z8: '환경계류·잔디마당·수질정화원',
    Z9: '관리사무소·유리 온실 1·양화대교 성토부·조류전망대',
  },
  stream: Object.freeze({ id: 'ecoStream', name: '환경계류', step: 1.25, liftWater: 0.085, bedExtra: 1.7 }),
});

// ── 유틸 ────────────────────────────────────────────────────────────────────
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const z3 = (v) => +v.toFixed(3);
const z2 = (v) => +v.toFixed(2);

function frame(center, rot) {
  const c = Math.cos(rot), s = Math.sin(rot);
  return {
    center, rot, cos: c, sin: s,
    uv: (u, v) => [center[0] + u * c + v * s, center[1] - u * s + v * c],
    inv: (x, z) => { const dx = x - center[0], dz = z - center[1]; return [dx * c - dz * s, dx * s + dz * c]; },
  };
}
function pointInPoly(x, z, P) {
  let inside = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const xi = P[i][0], zi = P[i][1], xj = P[j][0], zj = P[j][1];
    if (((zi > z) !== (zj > z)) && (x < ((xj - xi) * (z - zi)) / (zj - zi) + xi)) inside = !inside;
  }
  return inside;
}
function segDist(x, z, a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const l2 = dx * dx + dz * dz;
  let t = l2 > 0 ? ((x - a[0]) * dx + (z - a[1]) * dz) / l2 : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  return Math.hypot(x - (a[0] + t * dx), z - (a[1] + t * dz));
}
function polyDist(x, z, pts) {
  let best = Infinity;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[Math.min(pts.length - 1, i + 1)];
    const d = segDist(x, z, a, b);
    if (d < best) best = d;
  }
  return best;
}
function catmull(cps, step) {
  const P = [cps[0]].concat(cps, [cps[cps.length - 1]]);
  const out = [];
  for (let i = 1; i < P.length - 2; i++) {
    const p0 = P[i - 1], p1 = P[i], p2 = P[i + 1], p3 = P[i + 2];
    const seg = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
    const n = Math.max(1, Math.ceil(seg / step));
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      const x = 0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
      const z = 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
      out.push([x, z]);
    }
  }
  out.push([cps[cps.length - 1][0], cps[cps.length - 1][1]]);
  return out;
}

// ── 환경계류(ecoStream) 제어점 ────────────────────────────────────────────────
// 수질정화원 북서 모서리 밖 샘(源池) → riverLoop 안쪽 렌즈형 초지 → linkEast 를 작은 목교로 지나
// → 이야기관·녹색기둥 북동쪽 빈 초지(수질정화원 ↔ 이야기관 사이) → 잔디마당 북서쪽 습지 연못(끝못).
export const STREAM_CP = Object.freeze([
  [183.6, 45.2], [179.0, 43.6], [174.4, 44.0], [171.1, 42.0], [170.3, 38.6], [169.4, 36.4],
  [166.7, 35.5], [164.2, 36.5], [163.2, 40.2], [162.2, 44.3], [160.1, 48.4], [156.9, 51.9],
  [152.2, 54.4], [146.6, 56.4], [140.6, 58.0], [134.6, 57.3], [129.1, 55.4], [123.6, 53.3], [118.6, 52.8],
]);
export const STREAM_POOLS = Object.freeze([
  { id: 'streamSource', kind: 'source', x: 183.6, z: 45.2, r: 1.9 },
  { id: 'streamEnd', kind: 'end', x: 118.6, z: 52.8, r: 2.4 },
]);

// 상태 집계 도우미
function makeStats() {
  const s = {};
  for (const z of Z37.zoneIds) s[z] = { items: 0, trees: 0, shrubs: 0, grass: 0, flowers: 0, reeds: 0, rocks: 0, aquatics: 0, pads: 0, ivy: 0, vines: 0, benches: 0, lamps: 0, signs: 0, bins: 0, decor: 0 };
  return s;
}

export function buildZones37Layout(ctx) {
  const LB = ctx.LB, trails = ctx.trails;
  const old = ctx.layout || {};
  const oldProps = old.props || {};
  const pav = trails.pavement && trails.pavement.poly ? trails.pavement.poly : null;
  const YB = pav && pav.YB ? pav.YB : buildYanghwaLayout();
  const OB = buildObservatoryLayout();
  const stats = makeStats();
  const note = (zone, key, n) => { stats[zone][key] += (n == null ? 1 : n); stats[zone].items += 1; };

  // ── 프레임 ────────────────────────────────────────────────────────────────
  const S3 = ANCHORS.stage3, IS = ANCHORS.island;
  const fStory = frame(LB.storyHall.center, LB.storyHall.rot);
  const ap = S3.storyHall.apron;
  const apC = fStory.uv((ap.u0 + ap.u1) / 2, (ap.v0 + ap.v1) / 2);
  const fApron = frame(apC, LB.storyHall.rot);
  const fGP = frame(LB.greenPillars.center, LB.greenPillars.rot);
  const fSJ = frame(LB.seonyujeong.center, LB.seonyujeong.rot);
  const fMO = frame(LB.managementOffice.center, LB.managementOffice.rot);
  const fCP = frame(LB.checkpoint.center, LB.checkpoint.rot);
  const fTG = frame(LB.timeGarden.center, LB.timeGarden.rot);
  const fWP = frame(LB.waterPurification.center, LB.waterPurification.rot);
  const gh0 = LB.waterPurification.greenhouses[0];
  const fGH = frame(gh0.center, gh0.rot);
  const fCAF = frame(LB.cafeteria.center, LB.cafeteria.rot);
  const fRM = frame(LB.restroom.center, LB.restroom.rot);
  const fBH = frame(LB.birdHide.center, LB.birdHide.rot);
  const fMad = frame(IS.seonyuMadang.center, IS.seonyuMadang.rot);
  const fPark = frame(trails.parking.center, trails.parking.rot);
  const fOB = frame(OB.meta.center, OB.meta.rot);

  // ── 제외 영역(건물·수조·광장·데크) ──────────────────────────────────────────
  const foots = [
    { name: 'storyHall', f: fStory, hu: 26.0, hv: 7.5 },
    { name: 'storyApron', f: fApron, hu: 32.0, hv: 16.75 },
    { name: 'greenPillars', f: fGP, hu: 16.0, hv: 15.0 },
    { name: 'seonyujeong', f: fSJ, hu: 9.2, hv: 9.2 },
    { name: 'managementOffice', f: fMO, hu: 13.0, hv: 8.0 },
    { name: 'moPlaza', f: fMO, hu: 7.0, hv: 3.0, vOff: 11.1 },
    { name: 'checkpoint', f: fCP, hu: 4.2, hv: 17.2 },
    { name: 'timeGarden', f: fTG, hu: 20.5, hv: 20.7 },
    { name: 'waterPurification', f: fWP, hu: 13.0, hv: 21.75 },
    { name: 'greenhouse0', f: fGH, hu: 6.8, hv: 13.4 },
    // v3.7.1: 확장 온실 남서 포털 앞마당(파르테르·진입축) — 식생 산포에서 비워 둔다 (로컬 u −10.5…11.5 · v −20…−13)
    { name: 'greenhouseForecourt', f: fGH, hu: 11.0, hv: 3.5, vOff: -16.5 },
    { name: 'cafeteria', f: fCAF, hu: 12.0, hv: 7.5 },
    { name: 'cafeTerrace', f: fCAF, hu: 11.5, hv: 3.5, vOff: -11.0 },
    { name: 'restroom', f: fRM, hu: 4.5, hv: 3.0 },
    { name: 'birdHide', f: fBH, hu: 5.5, hv: 2.75 },
    { name: 'seonyuMadang', f: fMad, hu: 12.0, hv: 9.5 },
    { name: 'parkingPad', f: fPark, hu: 5.4, hv: 2.5 },
    { name: 'parkingApron', f: fPark, hu: 2.3, hv: 0.7, vOff: -2.95 },
    { name: 'observatoryDeck', f: fOB, hu: OB.meta.length / 2 + 1.0, hv: OB.meta.width / 2 + 1.0 },
  ];
  // v3.7.3: 원형공간 4개 제외 원은 하드코딩 대신 ANCHORS(→ LB.circularSpaces)에서 그대로 읽는다 (이동 시 자동 동기)
  const circs = (LB.circularSpaces && LB.circularSpaces.items ? LB.circularSpaces.items : []).map((c) => ({ name: c.name, x: c.center[0], z: c.center[1], r: c.radius }));
  for (const b of (LB.circularBasins && LB.circularBasins.basins ? LB.circularBasins.basins : [])) circs.push({ name: b.id, x: b.center[0], z: b.center[1], r: b.radius + 0.4 });
  // 선유도선착장(부잔교 + 접속 도교 2줄)
  const pier = trails.pier;
  const pierDock = pier && pier.dock ? { f: frame(pier.dock.center, pier.dock.rot), hu: pier.dock.halfL || pier.dock.length / 2, hv: pier.dock.halfW || pier.dock.width / 2 } : null;
  const pierBridges = pier && pier.bridges ? pier.bridges.map((b) => ({ a: b.start, b: b.end, hw: b.halfWidth })) : [];

  // 전망대 경사로·계단 (캡슐형 장애물)
  const obsRamp = { pts: OB.ramp.pts, hw: OB.ramp.width / 2 };
  const obsStair = { a: OB.stair.top, b: OB.stair.foot, hw: OB.stair.width / 2 };

  // 정문 도보·차도·광장 (기존 포장)
  const gateWalk = { a: YB.gateWalk.start, b: YB.gateWalk.end, hw: YB.gateWalk.halfWidth + (YB.gateWalk.curb || 0.22) };
  const gateRoadPts = YB.gateRoad.pts;

  function inFoot(x, z, m) {
    for (let i = 0; i < foots.length; i++) {
      const fp = foots[i];
      const uv = fp.f.inv(x, z);
      const vv = uv[1] - (fp.vOff || 0);
      if (Math.abs(uv[0]) <= fp.hu + m && Math.abs(vv) <= fp.hv + m) return fp.name;
    }
    for (let i = 0; i < circs.length; i++) {
      const c = circs[i];
      if (Math.hypot(x - c.x, z - c.z) <= c.r + m) return c.name;
    }
    if (pierDock) {
      const uv = pierDock.f.inv(x, z);
      if (Math.abs(uv[0]) <= pierDock.hu + m && Math.abs(uv[1]) <= pierDock.hv + m) return 'pierDock';
    }
    for (let i = 0; i < pierBridges.length; i++) {
      if (segDist(x, z, pierBridges[i].a, pierBridges[i].b) <= pierBridges[i].hw + m) return 'pierBridge';
    }
    return null;
  }
  function onPavement(x, z, m) {
    if (pav) {
      if (pointInPoly(x, z, pav.walk) || pointInPoly(x, z, pav.plaza) || pointInPoly(x, z, pav.road)) return true;
      if (m > 0) {
        if (distPolylineXY(x, z, pav.walk) < m || distPolylineXY(x, z, pav.plaza) < m || distPolylineXY(x, z, pav.road) < m) return true;
      }
    }
    if (segDist(x, z, gateWalk.a, gateWalk.b) <= gateWalk.hw + m) return true;
    for (let i = 0; i < gateRoadPts.length - 1; i++) {
      const a = gateRoadPts[i], b = gateRoadPts[i + 1];
      const hw = Math.max(a.hw, b.hw) + 0.24 + Math.max(0.45, 0.55 * Math.max(0, Math.max(a.y, b.y) - Math.min(a.gC, b.gC)));
      if (segDist(x, z, [a.x, a.z], [b.x, b.z]) <= hw + m) return true;
    }
    return false;
  }
  function distPolylineXY(x, z, P) {
    let best = Infinity;
    for (let i = 0; i < P.length; i++) {
      const a = P[i], b = P[(i + 1) % P.length];
      const d = segDist(x, z, a, b);
      if (d < best) best = d;
    }
    return best;
  }
  function obsClearAt(x, z) {
    let d = Infinity;
    for (let i = 0; i < obsRamp.pts.length - 1; i++) {
      const p = obsRamp.pts[i], q = obsRamp.pts[i + 1];
      const dd = segDist(x, z, [p.x, p.z], [q.x, q.z]) - obsRamp.hw;
      if (dd < d) d = dd;
    }
    const ds = segDist(x, z, obsStair.a, obsStair.b) - obsStair.hw;
    if (ds < d) d = ds;
    return d;
  }

  // ── 산책로 회랑 인덱스 (8 m 격자) ───────────────────────────────────────────
  const CELL = 8;
  const tmap = new Map();
  const tadd = (x, z, hw, id) => {
    const k = Math.floor(x / CELL) + ',' + Math.floor(z / CELL);
    let a = tmap.get(k); if (!a) { a = []; tmap.set(k, a); }
    a.push({ x, z, hw, id });
  };
  for (const t of trails.trails) { const hw = t.hw; for (const s of t.stations) tadd(s.x, s.z, hw == null ? s.hw : hw, t.id); }
  for (const e of (trails.clearanceExtras || [])) { const hw = e.hw; for (const s of e.stations) tadd(s.x, s.z, hw == null ? s.hw : hw, e.id); }
  function trailClear(x, z) {
    const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL);
    let best = Infinity, id = null;
    for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
      const a = tmap.get((cx + di) + ',' + (cz + dj));
      if (!a) continue;
      for (let k = 0; k < a.length; k++) {
        const p = a[k];
        const d = Math.hypot(x - p.x, z - p.z) - p.hw;
        if (d < best) { best = d; id = p.id; }
      }
    }
    return { d: best, id };
  }

  // ── 환경계류 표본 ───────────────────────────────────────────────────────────
  const spts = catmull(STREAM_CP, Z37.stream.step);
  const streamStations = [];
  {
    let acc = 0;
    for (let i = 0; i < spts.length; i++) {
      const p = spts[i];
      if (i > 0) acc += Math.hypot(p[0] - spts[i - 1][0], p[1] - spts[i - 1][1]);
      const a = spts[Math.max(0, i - 1)], b = spts[Math.min(spts.length - 1, i + 1)];
      let tx = b[0] - a[0], tz = b[1] - a[1]; const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl;
      const s = acc;
      const hw = 1.10 + 0.22 * Math.sin(s * 0.23 + 0.7) * Math.sin(s * 0.23 + 0.7);
      const g = getGroundHeight(p[0], p[1]);
      streamStations.push({
        i, x: z3(p[0]), z: z3(p[1]), s: z2(s), tx: +tx.toFixed(4), tz: +tz.toFixed(4),
        nx: +(-tz).toFixed(4), nz: +tx.toFixed(4),
        hw: +hw.toFixed(3), groundY: z3(g), waterY: z3(g + Z37.stream.liftWater),
      });
    }
  }
  const streamLen = streamStations.length ? streamStations[streamStations.length - 1].s : 0;
  // 계류 회랑 인덱스 (계류 중심선 + 양 끝못 원)
  const smap = new Map();
  for (const s of streamStations) {
    const k = Math.floor(s.x / CELL) + ',' + Math.floor(s.z / CELL);
    let a = smap.get(k); if (!a) { a = []; smap.set(k, a); }
    a.push({ x: s.x, z: s.z, hw: s.hw });
  }
  for (const p of STREAM_POOLS) {
    const k = Math.floor(p.x / CELL) + ',' + Math.floor(p.z / CELL);
    let a = smap.get(k); if (!a) { a = []; smap.set(k, a); }
    a.push({ x: p.x, z: p.z, hw: p.r });
  }
  function streamClear(x, z) {
    const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL);
    let best = Infinity;
    for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
      const a = smap.get((cx + di) + ',' + (cz + dj));
      if (!a) continue;
      for (let k = 0; k < a.length; k++) {
        const d = Math.hypot(x - a[k].x, z - a[k].z) - a[k].hw;
        if (d < best) best = d;
      }
    }
    return best;
  }
  // 호안 밴드(수변) 표본 — 섬 외곽선에서 안쪽(무게중심 방향)으로 depth 만큼 들어온 점
  const ring37 = ctx.islandRing || [];
  const centroid37 = ctx.islandCentroid || [0, 0];
  function shorePoint(rand, depthMin, depthMax, filter) {
    const n = ring37.length;
    if (!n) return null;
    for (let k = 0; k < 60; k++) {
      const i = Math.floor(rand() * n), j = (i + 1) % n;
      const p = ring37[i], q = ring37[j], t = rand();
      const ex = p[0] + (q[0] - p[0]) * t, ez = p[1] + (q[1] - p[1]) * t;
      if (filter && !filter(ex, ez)) continue;
      const dx = centroid37[0] - ex, dz = centroid37[1] - ez;
      const L = Math.hypot(dx, dz) || 1;
      const d = depthMin + rand() * (depthMax - depthMin);
      return [ex + dx / L * d, ez + dz / L * d];
    }
    return null;
  }

  // 계류 ↔ linkEast 교차점 → 작은 목교
  let streamBridge = null;
  {
    const le = trails.trails.find((t) => t.id === 'linkEast');
    if (le) {
      let best = { d: Infinity };
      for (let i = 1; i < streamStations.length - 1; i++) {
        const s = streamStations[i];
        for (let k = 0; k < le.stations.length - 1; k++) {
          const a = le.stations[k], b = le.stations[k + 1];
          const d = segDist(s.x, s.z, [a.x, a.z], [b.x, b.z]);
          if (d < best.d) best = { d, i, a: [a.x, a.z], b: [b.x, b.z], hw: le.hw };
        }
      }
      if (best.d < 1.4) {
        const s = streamStations[best.i];
        let dx = best.b[0] - best.a[0], dz = best.b[1] - best.a[1]; const L = Math.hypot(dx, dz) || 1; dx /= L; dz /= L;
        streamBridge = {
          id: 'ecoStreamBridge', label: '환경계류 목교', x: s.x, z: s.z, rot: +Math.atan2(-dz, dx).toFixed(4),
          tangent: [+dx.toFixed(4), +dz.toFixed(4)], length: 5.6, width: 2.3,
          deckTopY: 13.89 + 0.20, station: s.i, s: s.s, crossDist: z2(best.d),
        };
      }
    }
  }
  // 디딤돌(징검다리) 3곳 — 계류 위를 횡단
  const steppingStones = [];
  for (const frac of [0.42, 0.60, 0.80]) {
    const idx = Math.max(2, Math.min(streamStations.length - 3, Math.round(frac * (streamStations.length - 1))));
    if (streamBridge && Math.abs(streamStations[idx].s - streamBridge.s) < 6.5) continue;
    const s = streamStations[idx];
    const n = 4;
    for (let k = 0; k < n; k++) {
      const lat = (-1 + (2 * k + 0.5) / n) * (s.hw - 0.18) * 1.05;
      const along = ((k % 2) ? 0.20 : -0.20);
      steppingStones.push({
        id: `stepping_${steppingStones.length}`, s: s.s, k,
        x: z3(s.x + s.nx * lat + s.tx * along), z: z3(s.z + s.nz * lat + s.tz * along),
        y: z3(s.waterY + 0.075), r: k === 0 || k === n - 1 ? 0.36 : 0.40, rotY: +((k * 1.3) % 6.28).toFixed(3),
      });
    }
  }

  // ── 기존 배치 간격 기준점 ──────────────────────────────────────────────────
  const oldPts = [];
  for (const t of (old.trees || [])) oldPts.push({ x: t.x, z: t.z, r: 3.4 });
  for (const w of (old.willows || [])) oldPts.push({ x: w.x, z: w.z, r: 4.6 });
  for (const s of (old.shrubs || [])) oldPts.push({ x: s.x, z: s.z, r: 0.8 });
  for (const r of (old.rocks || [])) oldPts.push({ x: r.x, z: r.z, r: 1.4 });
  for (const b of (oldProps.benches || [])) oldPts.push({ x: b.x, z: b.z, r: 1.6 });
  for (const l of (oldProps.lamps || [])) oldPts.push({ x: l.x, z: l.z, r: 0.9 });
  for (const sg of (oldProps.signs || [])) oldPts.push({ x: sg.x, z: sg.z, r: 1.4 });
  for (const pg of (oldProps.pergolas || [])) oldPts.push({ x: pg.x, z: pg.z, r: 3.4 });
  for (const ps of (oldProps.picnicSets || [])) oldPts.push({ x: ps.x, z: ps.z, r: 2.0 });
  for (const pb of (oldProps.planterBoxes || [])) oldPts.push({ x: pb.x, z: pb.z, r: 1.4 });
  for (const op of (oldProps.obsPlanters || [])) oldPts.push({ x: op.x, z: op.z, r: 3.2 });
  function nearOld(x, z, extra) {
    for (let i = 0; i < oldPts.length; i++) {
      const p = oldPts[i];
      if (Math.hypot(x - p.x, z - p.z) < p.r + extra) return true;
    }
    return false;
  }

  // ── 출력 컨테이너 ───────────────────────────────────────────────────────────
  const out = {
    stream: {
      id: 'ecoStream', name: '환경계류', length: z2(streamLen), cps: STREAM_CP.map((p) => [p[0], p[1]]),
      stations: streamStations, pools: STREAM_POOLS.map((p) => ({ id: p.id, kind: p.kind, x: p.x, z: p.z, r: p.r, waterY: z3(getGroundHeight(p.x, p.z) + Z37.stream.liftWater) })),
      bridge: streamBridge, stepping: steppingStones,
      minHw: z3(Math.min.apply(null, streamStations.map((s) => s.hw))), maxHw: z3(Math.max.apply(null, streamStations.map((s) => s.hw))),
    },
    trees: [], willows: [], reeds: [], shrubs: [], grass: [], flowers: [], rocks: [], aquatics: [], pads: [], ivy: [], vines: [],
    benches: [], lamps: [], signs: [], bins: [], parasols: [], tables: [], potted: [], decks: [], stoneLanterns: [],
    bikeRacks: [], binoculars: [], beds: [], decals: [],
    stats,
  };
  let seq = 0;
  const nid = (p) => `${p}${seq++}`;
  out._dropped = [];
  const drop = (k, x, z, zone) => { out._dropped.push([k, Math.round(x), Math.round(z), zone]); };

  // ── 간격 그리드(새 항목끼리) ────────────────────────────────────────────────
  function makeGrid(cell) {
    const m = new Map();
    const key = (x, z) => Math.floor(x / cell) + ',' + Math.floor(z / cell);
    return {
      add(x, z) { const k = key(x, z); let a = m.get(k); if (!a) { a = []; m.set(k, a); } a.push([x, z]); },
      any(x, z, r) {
        const cx = Math.floor(x / cell), cz = Math.floor(z / cell);
        for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
          const a = m.get((cx + di) + ',' + (cz + dj)); if (!a) continue;
          for (let k = 0; k < a.length; k++) if (Math.hypot(x - a[k][0], z - a[k][1]) < r) return true;
        }
        return false;
      },
    };
  }
  const gTrees = makeGrid(8), gShrubs = makeGrid(4), gGrass = makeGrid(2.2), gFlowers = makeGrid(1.8), gReeds = makeGrid(2.4), gRocks = makeGrid(2.4), gProps = makeGrid(3);

  // ── 착지 검사 ───────────────────────────────────────────────────────────────
  function landOK(x, z, minField) {
    const zone = getZoneAt(x, z);
    if (zone !== 'A_seonyudo') return null;
    const field = getFieldAt(x, z, zone);
    if (field < minField) return null;
    return { zone, field, groundY: getGroundHeight(x, z) };
  }
  function fillFrac(x, z) { return getBridgeFillInfo(x, z).frac; }

  // ── 추가 함수: 교목 ─────────────────────────────────────────────────────────
  const treeTypes = ['zelkova', 'maple', 'pine'];
  // 모델 배합 — 경량 모델 위주로 배치해 삼각형 예산을 지킨다(고해상 기존 shrub_a/b/fern 은 소량).
  const MIX_SHRUB = ['shrub_d', 'shrub_c', 'shrub_d', 'shrub_c', 'nettle', 'weed', 'moss', 'shrub_d', 'shrub_c', 'shrub_d', 'weed', 'moss', 'shrub_c', 'nettle', 'shrub_d', 'moss', 'shrub_d', 'shrub_c', 'shrub_d', 'shrub_c', 'nettle', 'weed', 'moss', 'shrub_d', 'shrub_c', 'shrub_d', 'weed', 'moss', 'shrub_c', 'nettle', 'shrub_d', 'moss', 'shrub_d', 'shrub_c', 'shrub_d', 'shrub_c', 'nettle', 'weed', 'moss', 'shrub_d', 'shrub_c', 'shrub_d', 'weed', 'moss', 'shrub_c', 'nettle', 'shrub_d', 'moss', 'fern'];
  const MIX_GRASS = ['grass_b', 'grass_b', 'grass_b', 'grass_b', 'grass_b', 'grass_b', 'grass_b', 'grass_b', 'grass_b', 'grass_b', 'grass_b', 'grass_b', 'grass_b', 'grass_b', 'grass_b', 'grass_b', 'grass_b', 'grass_b', 'grass_b', 'grass_c'];
  const MIX_FLOWER = ['flower_a', 'flower_b', 'flower_d', 'dandelion', 'flower_c', 'flower_a', 'flower_d', 'dandelion', 'flower_b', 'flower_a'];
  function addTree(zone, x, z, type, rand, opt) {
    const o = opt || {};
    const land = landOK(x, z, o.minField == null ? 8.0 : o.minField);
    if (!land) return false;
    if (o.allowFill) {
      const fr = fillFrac(x, z);
      if (fr > (o.maxFill == null ? 0.42 : o.maxFill) || land.groundY > (o.maxGround == null ? 18.2 : o.maxGround)) return false;
    } else if (fillFrac(x, z) > 0.02) return false;
    const tc = trailClear(x, z);
    if (tc.d < (o.trailGap == null ? 1.35 : o.trailGap)) return false;
    if (streamClear(x, z) < (o.streamGap == null ? 3.4 : o.streamGap)) return false;
    if (inFoot(x, z, o.footMargin == null ? 2.2 : o.footMargin)) return false;
    if (onPavement(x, z, 0.9)) return false;
    if (obsClearAt(x, z) < 3.0) return false;
    if (nearOld(x, z, 0.6)) return false;
    if (gTrees.any(x, z, o.spacing == null ? 4.7 : o.spacing)) return false;
    const kScale = o.scale == null ? 1 : o.scale;
    const k = (0.85 + rand() * 0.45) * kScale;
    const h = ((type === 'pine' ? 5.5 : 4.6) + rand() * 3.2) * kScale;
    const tt = o.typeOverride ? type : (type === 'random' ? treeTypes[Math.floor(rand() * 3)] : type);
    const t = {
      id: nid('z37tree_'), type: tt, x: z3(x), z: z3(z), zone,
      groundY: z3(land.groundY), baseY: z3(land.groundY - 0.35), field: z3(land.field),
      trunkH: z3(h * 0.46), trunkR: z3(0.20 + rand() * 0.14),
      crownR: z3((tt === 'pine' ? 2.0 : 2.5) * k + rand() * 0.9),
      crownH: z3(h * (tt === 'pine' ? 0.62 : 0.58)),
      rotY: z3(rand() * Math.PI * 2), tint: +rand().toFixed(3),
    };
    out.trees.push(t);
    gTrees.add(x, z);
    note(zone, 'trees');
    return true;
  }
  // 구역별 거리(마스크) 안에서 count 개를 뽑을 때까지 시도
  function scatterTrees(zone, count, tries, mask, type, rand, opt) {
    let n = 0;
    for (let i = 0; i < tries && n < count; i++) {
      const p = mask(rand);
      if (!p) continue;
      if (addTree(zone, p[0], p[1], type, rand, opt)) n++;
    }
    return n;
  }

  // ── 추가 함수: 수양버들 ─────────────────────────────────────────────────────
  function addWillow(zone, x, z, k, rand) {
    const zoneId = getZoneAt(x, z);
    if (zoneId !== 'A_seonyudo') return false;
    const field = getFieldAt(x, z, zoneId);
    if (field < 4.55 || field > 5.75) return false;              // 호안 밴드 바깥 사면 발치(지반 0.70~0.90)
    const g = getGroundHeight(x, z);
    if (g < 0.70 || g > 0.95) return false;
    if (trailClear(x, z).d < 0.75) return false;
    if (streamClear(x, z) < 3.0) return false;
    if (inFoot(x, z, 1.5)) return false;
    if (onPavement(x, z, 0.6)) return false;
    for (const w of out.willows) if (Math.hypot(w.x - x, w.z - z) < 8.5) return false;
    for (const w of (old.willows || [])) if (Math.hypot(w.x - x, w.z - z) < 8.5) return false;
    // 도교·계단 착지부 이격 (기존 규칙)
    if (pierBridges.some((b) => segDist(x, z, b.a, b.b) < 4.5)) return false;
    if (Math.hypot(x - 290.8, z - 115.0) < 5.0) return false;
    if (Math.hypot(x - 145.95, z + 20.59) < 5.5) return false;
    for (const t of out.trees) if (Math.hypot(t.x - x, t.z - z) < 3.5) return false;
    for (const t of (old.trees || [])) if (Math.hypot(t.x - x, t.z - z) < 3.5) return false;
    const px = (rand() - 0.5) * 2, pz = (rand() - 0.5) * 2;
    const w = {
      id: nid('z37willow_'), x: z3(x), z: z3(z), zone, groundY: z3(g), baseY: z3(g - 0.4), field: z3(field),
      trunkH: z3(3.5 + (k % 3) * 0.5), trunkR: 0.33, crownR: z3(3.4 + (k % 2) * 0.6),
      droop: z3(3.2 + (k % 3) * 0.45), rotY: z3((k * 1.37) % (Math.PI * 2)),
      leanX: z3(px * 0.08), leanZ: z3(pz * 0.08),
    };
    out.willows.push(w);
    note(zone, 'trees');
    return true;
  }

  // ── 추가 함수: 갈대·억새 군락 ────────────────────────────────────────────────
  function addReed(zone, x, z, rand, opt) {
    const o = opt || {};
    const land = landOK(x, z, o.minField == null ? 5.2 : o.minField);
    if (!land) return false;
    let inWater = false;
    if (o.streamBank) {
      const sc = streamClear(x, z);
      if (sc < (o.bankMin == null ? 0.25 : o.bankMin) || sc > (o.bankMax == null ? 2.6 : o.bankMax)) return false;
      inWater = sc < 0;
    } else {
      if (streamClear(x, z) < 0.4) return false;
    }
    if (!o.allowFill && fillFrac(x, z) > 0.02) return false;
    if (trailClear(x, z).d < (o.trailGap == null ? 0.55 : o.trailGap)) return false;
    if (inFoot(x, z, o.footMargin == null ? 0.9 : o.footMargin)) return false;
    if (onPavement(x, z, 0.35)) return false;
    if (obsClearAt(x, z) < 0.6) return false;
    if (nearOld(x, z, -0.2)) return false;
    if (gReeds.any(x, z, o.spacing == null ? 0.95 : o.spacing)) return false;
    if (gTrees.any(x, z, 0.55)) return false;
    const hMax = o.hMax == null ? 1.9 : o.hMax;
    const hMin = o.hMin == null ? 1.0 : o.hMin;
    const r = {
      id: nid('z37reed_'), x: z3(x), z: z3(z), zone, inRiver: false,
      groundY: z3(land.groundY), baseY: z3(land.groundY - 0.2),
      height: z3(hMin + rand() * (hMax - hMin)), radius: z3(0.42 + rand() * 0.3),
      blades: 5 + Math.floor(rand() * 4), rotY: z3(rand() * Math.PI * 2), tint: +rand().toFixed(3),
    };
    out.reeds.push(r);
    gReeds.add(x, z);
    note(zone, 'reeds');
    return true;
  }

  // ── 추가 함수: GLB 초본·관목·들꽃·바위 ───────────────────────────────────────
  function addModelItem(listName, statKey, grid, zone, model, x, z, rand, opt) {
    const o = opt || {};
    const land = landOK(x, z, o.minField == null ? 5.2 : o.minField);
    if (!land) return false;
    if (o.allowFill) {
      const fr = fillFrac(x, z);
      if (fr > (o.maxFill == null ? 0.9 : o.maxFill) || land.groundY > (o.maxGround == null ? 20.5 : o.maxGround)) return false;
    } else if (fillFrac(x, z) > 0.02) return false;
    if (trailClear(x, z).d < (o.trailGap == null ? 0.55 : o.trailGap)) return false;
    if (streamClear(x, z) < (o.streamGap == null ? 0.45 : o.streamGap)) return false;
    if (inFoot(x, z, o.footMargin == null ? 0.7 : o.footMargin)) return false;
    if (onPavement(x, z, 0.3)) return false;
    if (obsClearAt(x, z) < (o.obsGap == null ? 0.5 : o.obsGap)) return false;
    if (nearOld(x, z, -0.25)) return false;
    if (grid.any(x, z, o.spacing == null ? 1.0 : o.spacing)) return false;
    if (o.noTree && gTrees.any(x, z, 0.8)) return false;
    const sc = (o.scaleMin == null ? 0.8 : o.scaleMin) + rand() * ((o.scaleMax == null ? 1.3 : o.scaleMax) - (o.scaleMin == null ? 0.8 : o.scaleMin));
    const it = { id: nid('z37' + statKey + '_'), model, x: z3(x), z: z3(z), y: z3(land.groundY), groundY: z3(land.groundY), scale: +sc.toFixed(3), rotY: z3(rand() * Math.PI * 2), zone };
    if (o.tint != null) it.tint = o.tint;
    out[listName].push(it);
    grid.add(x, z);
    note(zone, statKey);
    return true;
  }
  function scatterModel(listName, statKey, grid, zone, models, count, tries, mask, rand, opt) {
    let n = 0;
    for (let i = 0; i < tries && n < count; i++) {
      const p = mask(rand); if (!p) continue;
      const m = Array.isArray(models) ? models[Math.floor(rand() * models.length)] : models;
      const oo = Object.assign({}, opt || {});
      if (opt && opt.scales && opt.scales[m]) { oo.scaleMin = opt.scales[m][0]; oo.scaleMax = opt.scales[m][1]; }
      if (addModelItem(listName, statKey, grid, zone, m, p[0], p[1], rand, oo)) n++;
    }
    return n;
  }

  // ── 추가 함수: 소품 (벤치·가로등·안내판·쓰레기통 등) ─────────────────────────
  function propOK(x, z, gap, opt) {
    const o = opt || {};
    const land = landOK(x, z, o.minField == null ? 5.0 : o.minField);
    if (!land) return null;
    if (!o.allowSlope && fillFrac(x, z) > 0.02) return null;
    if (trailClear(x, z).d < (o.trailGap == null ? Math.min(gap, 0.85) : o.trailGap)) return null;
    if (streamClear(x, z) < (o.streamGap == null ? Math.min(gap, 0.9) : o.streamGap)) return null;
    if (inFoot(x, z, o.footMargin == null ? 0.25 : o.footMargin)) return null;
    if (onPavement(x, z, 0.15)) return null;
    if (obsClearAt(x, z) < 0.6) return null;
    if (nearOld(x, z, 0.15)) return null;
    if (gProps.any(x, z, o.spacing == null ? 1.5 : o.spacing)) return null;
    return land;
  }
  function relocate(gap, o, x, z) {
    // 지정 자리가 회랑·화단에 걸리면 가까운 유효 자리를 찾는다(반경 0.4→3.6 m · 12방위)
    const maxR = o.search == null ? 4.4 : o.search;
    for (let r = 0.4; r <= maxR + 1e-9; r += 0.4) {
      for (let a = 0; a < 12; a++) {
        const ang = (a / 12) * Math.PI * 2 + r * 0.7;
        const nx = x + Math.cos(ang) * r, nz = z + Math.sin(ang) * r;
        const land = propOK(nx, nz, gap, o);
        if (land) return { x: nx, z: nz, land };
      }
    }
    return null;
  }
  function addBench(zone, x, z, rotY, label, opt) {
    const o = opt || {};
    let land = o.y != null ? null : propOK(x, z, 1.2, o);
    if (o.y == null && !land && !o.noRelocate) { const r = relocate(1.2, o, x, z); if (r) { x = r.x; z = r.z; land = r.land; } }
    if (o.y == null && !land) { drop('bench', x, z, zone); return null; }
    const y = o.y != null ? o.y : land.groundY;
    const b = { id: nid('z37bench_'), x: z3(x), z: z3(z), y: z3(y), groundY: z3(y), rotY: z3(rotY), label: label || 'zone37', zone };
    out.benches.push(b); gProps.add(x, z); note(zone, 'benches');
    return b;
  }
  function addLamp(zone, x, z, opt) {
    const o = opt || {};
    let land = o.y != null ? null : propOK(x, z, 0.9, o);
    if (o.y == null && !land && !o.noRelocate) { const r = relocate(0.9, o, x, z); if (r) { x = r.x; z = r.z; land = r.land; } }
    if (o.y == null && !land) { drop('lamp', x, z, zone); return null; }
    const y = o.y != null ? o.y : land.groundY;
    const l = { id: nid('z37lamp_'), x: z3(x), z: z3(z), y: z3(y), groundY: z3(y), label: 'zone37', zone, height: 3.6 };
    out.lamps.push(l); gProps.add(x, z); note(zone, 'lamps');
    return l;
  }
  function addSign(zone, x, z, rotY, title, sub, opt) {
    const o = opt || {};
    let land = o.y != null ? null : propOK(x, z, 1.1, o);
    if (o.y == null && !land && !o.noRelocate) { const r = relocate(1.1, o, x, z); if (r) { x = r.x; z = r.z; land = r.land; } }
    if (o.y == null && !land) { drop('sign', x, z, zone); return null; }
    const y = o.y != null ? o.y : land.groundY;
    const s = { id: nid('z37sign_'), x: z3(x), z: z3(z), y: z3(y), rotY: z3(rotY), title, sub, zone };
    out.signs.push(s); gProps.add(x, z); note(zone, 'signs');
    return s;
  }
  function addBin(zone, x, z, opt) {
    const o = opt || {};
    let land = o.y != null ? null : propOK(x, z, 1.0, o);
    if (o.y == null && !land && !o.noRelocate) { const r = relocate(1.0, o, x, z); if (r) { x = r.x; z = r.z; land = r.land; } }
    if (o.y == null && !land) { drop('bin', x, z, zone); return null; }
    const y = o.y != null ? o.y : land.groundY;
    const b = { id: nid('z37bin_'), x: z3(x), z: z3(z), y: z3(y), rotY: z3((((seq * 37) % 100) / 100) * 6.28), zone };
    out.bins.push(b); gProps.add(x, z); note(zone, 'bins');
    return b;
  }
  function addPotted(zone, x, z, model, scale, opt) {
    const o = opt || {};
    let land = o.y != null ? null : propOK(x, z, 0.8, o);
    if (o.y == null && !land && !o.noRelocate) { const r = relocate(0.8, o, x, z); if (r) { x = r.x; z = r.z; land = r.land; } }
    if (o.y == null && !land) { drop('pot', x, z, zone); return null; }
    const y = o.y != null ? o.y : land.groundY;
    const p = { id: nid('z37pot_'), model, x: z3(x), z: z3(z), y: z3(y), scale: scale || 1, rotY: z3((((seq * 53) % 100) / 100) * 6.28), zone };
    out.potted.push(p); gProps.add(x, z); note(zone, 'decor');
    return p;
  }
  function addDecal(zone, kind, cx, cz, rot, rx, rz, opt) {
    const o = opt || {};
    const g = o.y != null ? o.y : getGroundHeight(cx, cz);
    const d = { id: nid('z37decal_'), kind, cx: z3(cx), cz: z3(cz), rot: z3(rot), rx: z3(rx), rz: z3(rz), y: z3(g + (o.lift == null ? 0.035 : o.lift)), zone };
    out.decals.push(d); note(zone, 'decor');
    return d;
  }
  function addDeck(zone, id, cx, cz, rot, w, d, topY, opt) {
    const o = opt || {};
    const l = getGroundHeight(cx, cz);
    const dk = { id: id || nid('z37deck_'), cx: z3(cx), cz: z3(cz), rot: z3(rot), w, d, topY: z3(topY), thick: o.thick == null ? 0.22 : o.thick, groundY: z3(l), postDrop: z3(Math.max(0, topY - l) + 0.5), roof: !!o.roof, rail: !!o.rail, zone };
    out.decks.push(dk); gProps.add(cx, cz); note(zone, 'decor');
    return dk;
  }
  function addBed(zone, cx, cz, rot, w, d, topY, opt) {
    const o = opt || {};
    const l = getGroundHeight(cx, cz);
    const b = { id: nid('z37bed_'), cx: z3(cx), cz: z3(cz), rot: z3(rot), w, d, topY: z3(topY == null ? l + 0.42 : topY), groundY: z3(l), zone };
    out.beds.push(b); gProps.add(cx, cz); note(zone, 'decor');
    return b;
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 구역 1 — 서단 자생습초지 & 선유도전망대 하부
  // ═══════════════════════════════════════════════════════════════════════════
  {
    const rand = mulberry32(Z37.seed + 101);
    const maskWest = (rnd) => [-356 + rnd() * 124, -205 + rnd() * 208];        // x −356..−232
    // ① 억새·갈대 대군락 — 12개 습초지 패치 중심 주변에 밀집
    const patches = [
      [-332, -178, 8], [-322, -150, 7], [-338, -120, 7], [-318, -92, 8], [-300, -60, 7], [-326, -40, 7],
      [-292, -128, 8], [-306, -166, 8], [-276, -86, 8], [-348, -164, 6], [-284, -176, 7], [-340, -70, 7],
      [-262, -150, 7], [-252, -64, 7], [-312, -136, 6], [-330, -156, 6], [-268, -118, 7], [-240, -152, 6],
      [-240, -92, 6], [-334, -104, 6], [-322, -52, 6], [-256, -176, 6], [-298, -42, 6], [-352, -140, 5],
    ];
    for (const [px, pz, pr] of patches) {
      let placed = 0;
      for (let t = 0; t < 210 && placed < 24; t++) {
        const a = rand() * Math.PI * 2, rr = Math.sqrt(rand()) * pr;
        const x = px + Math.cos(a) * rr, z = pz + Math.sin(a) * rr;
        if (addReed('Z1', x, z, rand, { hMin: 1.45, hMax: 2.7, spacing: 0.62, minField: 5.4, trailGap: 0.7 })) placed++;
      }
    }
    // ② 습초지 초본·들꽃
    scatterModel('grass', 'grass', gGrass, 'Z1', MIX_GRASS, 99, 700, maskWest, rand, { minField: 5.4, trailGap: 0.5, spacing: 0.75, scales: { grass_a: [1.0, 1.9], grass_b: [1.2, 2.2], grass_c: [1.1, 2.0] } });
    scatterModel('flowers', 'flowers', gFlowers, 'Z1', MIX_FLOWER, 49, 500, maskWest, rand, { minField: 5.6, trailGap: 0.45, spacing: 1.0, scales: { flower_a: [1.0, 1.8], flower_b: [1.1, 1.9], flower_c: [1.0, 1.7], flower_d: [1.0, 1.8], dandelion: [1.2, 2.0] } });
    scatterModel('shrubs', 'shrubs', gShrubs, 'Z1', MIX_SHRUB, 34, 500, maskWest, rand, { minField: 5.8, trailGap: 0.65, spacing: 1.5, scales: { shrub_a: [0.8, 1.3], shrub_b: [1.4, 2.4], fern: [1.1, 1.8], shrub_c: [0.9, 1.5], shrub_d: [0.9, 1.6], nettle: [0.8, 1.4], weed: [0.7, 1.2], moss: [1.0, 1.7] } });
    // ③ 수변 버드나무 열식 — 서·남·북 서단 호안 사면 발치
    {
      let n = 0;
      for (let t = 0; t < 400 && n < 6; t++) {
        const p = shorePoint(rand, 4.85, 5.25, (ex, ez) => ex < -232);
        if (p && addWillow('Z1', p[0], p[1], n, rand)) n++;
      }
    }
    // ④ 서단 교목 군락 (능선 가장자리 — 습초지 중심은 열어 둠)
    scatterTrees('Z1', 26, 400, (rnd) => [-356 + rnd() * 116, -206 + rnd() * 200], 'random', rand, { minField: 8.5, spacing: 4.9 });
    // ⑤ 자연석·이끼 바위
    scatterModel('rocks', 'rocks', gRocks, 'Z1', ['rock_b', 'rock_moss', 'boulder', 'rock_b'], 16, 300, maskWest, rand, { minField: 5.6, trailGap: 0.8, spacing: 2.2, scaleMin: 1.0, scaleMax: 2.2 });
    // ⑥ 목재 데크 전망 쉽터 + 벤치·안내판·가로등
    {
      const dk = addDeck('Z1', 'wetlandDeck', -301.0, -121.0, 0.42, 7.2, 3.4, 14.16, { rail: true, thick: 0.2 });
      if (dk) {
        addBench('Z1', -301.2, -120.6, 0.42 + Math.PI, 'wetland-deck', { y: dk.topY + 0.02, spacing: 0.2, trailGap: 0, streamGap: 0, footMargin: 0, trailGap2: 0 });
        addSign('Z1', -298.0, -118.4, 0.42 + Math.PI * 0.5, '자생습초지', 'Native Wetland Meadow', { trailGap: 0.8 });
      }
      const b2 = addBench('Z1', -327.0, -108.0, 2.2, 'wetland-edge');
      addLamp('Z1', -293.5, -112.0, {});
      addLamp('Z1', -318.0, -70.0, {});
      addBin('Z1', -297.5, -114.5, {});
      addDecal('Z1', 'mud', -320.0, -140.0, 0.3, 21, 11.5, { lift: 0.028 });
      addDecal('Z1', 'meadow', -305.0, -110.0, 0.1, 12, 7, { lift: 0.022 });
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 구역 2 — 선유마당 (전망대 동측 광장 & 진입부)
  // ═══════════════════════════════════════════════════════════════════════════
  {
    const rand = mulberry32(Z37.seed + 202);
    // 광장 외곽 녹음 열식 (느티·단풍) — 광장 로컬 uv
    const ringUV = [[-15.5, -11.5], [15.5, -11.5], [-16.5, -3.5], [16.5, 3.5], [-15.5, 5.5], [15.5, 11.5], [-10.5, 16.0], [10.5, 16.0], [-10.5, -16.0], [10.5, -16.0], [-17.5, 8.5], [17.5, -8.5]];
    let tn = 0;
    for (const uv of ringUV) {
      const p = fMad.uv(uv[0], uv[1]);
      if (addTree('Z2', p[0], p[1], tn % 3 === 2 ? 'maple' : 'zelkova', rand, { minField: 8.0 })) tn++;
    }
    // 그늘 벤치 6기 (광장 가장자리 바깥, 광장 중앙을 향해)
    const benchUV = [[-14.6, -7.5], [14.6, -7.5], [-14.6, 7.5], [14.6, 7.5], [-6.0, 12.2], [6.0, -12.2]];
    for (const uv of benchUV) {
      const p = fMad.uv(uv[0], uv[1]);
      const inward = uv[0] < 0 ? Math.PI / 2 : (uv[0] > 0 ? -Math.PI / 2 : 0);
      addBench('Z2', p[0], p[1], fMad.rot + inward, 'madang');
    }
    addLamp('Z2', ...fMad.uv(-8.8, 12.4), {});
    addLamp('Z2', ...fMad.uv(8.8, -12.4), {});
    addLamp('Z2', ...fMad.uv(13.0, 12.4), {});
    // v3.7.4: 원형극장이 북서(−112.5,−57 · r12.5)로 고정되며 광장 남서 모서리(구 안내판 자리 uv −12.6,12.6 = −109.5,−64.3)가 원 안에 들어갔다
    // → 선유마당 안내판을 원과 겹치지 않는 북서 모서리(uv −13.0,−12.6)로 옮김.
    addSign('Z2', ...fMad.uv(-13.0, -12.6), fMad.rot, '선유마당', 'Seonyu Madang · Open Plaza');
    addBin('Z2', ...fMad.uv(11.0, 12.2), {});
    addBin('Z2', ...fMad.uv(-11.5, -12.3), {});
    // 광장 둘레 화단·관목·들꽃 (광장 테두리 밖 13–20 m 띠)
    const maskMad = (rnd) => { const a = rnd() * Math.PI * 2, rr = 13.0 + rnd() * 8.5; const p = fMad.uv(Math.cos(a) * rr, Math.sin(a) * rr * 0.82); return p; };
    scatterModel('flowers', 'flowers', gFlowers, 'Z2', MIX_FLOWER, 22, 300, maskMad, rand, { minField: 8.0, spacing: 0.9, scales: { flower_a: [1.0, 1.7], flower_b: [1.0, 1.7], flower_d: [1.0, 1.7], dandelion: [1.2, 1.9] } });
    scatterModel('shrubs', 'shrubs', gShrubs, 'Z2', MIX_SHRUB, 11, 200, maskMad, rand, { minField: 8.0, spacing: 1.5, scales: { shrub_a: [0.8, 1.25], shrub_b: [1.4, 2.2], shrub_c: [0.9, 1.4], shrub_d: [0.9, 1.5], weed: [0.7, 1.2] } });
    scatterModel('grass', 'grass', gGrass, 'Z2', MIX_GRASS, 30, 300, maskMad, rand, { minField: 8.0, spacing: 0.7, scales: { grass_a: [0.9, 1.4], grass_b: [1.0, 1.8] } });
  }

  // ═══════════════════════════════════════════════════════════════
  // 구역 3 — 원형소극장 · 환경교실 · 환경놀이마당 · 원형쉼터 (네 개의 원형공간)
  //  v3.7.3: 원형공간 4개가 평탄면 안쪽으로 이동(anchors.js) → 이 구역의 둘레 식생·벤치·탁자·안내판·가로등·화분·쓰레기통도
  //  모두 LB.circularSpaces(새 중심)에서 상대 위치로 계산해 따라간다(하드코딩 좌표 없음).
  // ═══════════════════════════════════════════════════════════════
  {
    const rand = mulberry32(Z37.seed + 303);
    const CS = LB.circularSpaces.items;
    const circles = [
      { name: 'theater', x: CS[0].center[0], z: CS[0].center[1], r: CS[0].radius },
      { name: 'play', x: CS[1].center[0], z: CS[1].center[1], r: CS[1].radius },
      { name: 'class', x: CS[2].center[0], z: CS[2].center[1], r: CS[2].radius },
      { name: 'shelter', x: CS[3].center[0], z: CS[3].center[1], r: CS[3].radius },
    ];
    const TH = circles[0], PL = circles[1], CL = circles[2], SH = circles[3];
    function ringMask(c, r0, r1) {
      return (rnd) => { const a = rnd() * Math.PI * 2, rr = r0 + rnd() * (r1 - r0); return [c.x + Math.cos(a) * rr, c.z + Math.sin(a) * rr]; };
    }
    for (const c of circles) {
      // 극장·교실 주변 관목 띄 + 들꽃 + 초본
      scatterModel('shrubs', 'shrubs', gShrubs, 'Z3', MIX_SHRUB, c.name === 'theater' ? 18 : 12, 260, ringMask(c, c.r + 1.6, c.r + 6.5), rand, { minField: 6.0, spacing: 1.4, trailGap: 0.65, scales: { shrub_a: [0.8, 1.3], shrub_b: [1.4, 2.4], fern: [1.1, 1.9], shrub_c: [0.9, 1.5], shrub_d: [0.9, 1.6], nettle: [0.8, 1.4], weed: [0.7, 1.2] } });
      scatterModel('flowers', 'flowers', gFlowers, 'Z3', MIX_FLOWER, c.name === 'theater' ? 20 : 14, 220, ringMask(c, c.r + 1.7, c.r + 6.0), rand, { minField: 6.0, spacing: 0.85, scales: { flower_a: [1.0, 1.7], flower_b: [1.0, 1.7], flower_c: [1.0, 1.6], flower_d: [1.0, 1.7], dandelion: [1.2, 1.9] } });
      scatterModel('grass', 'grass', gGrass, 'Z3', MIX_GRASS, c.name === 'theater' ? 27 : 17, 300, ringMask(c, c.r + 1.5, c.r + 6.5), rand, { minField: 6.0, spacing: 0.7, scales: { grass_a: [0.9, 1.4], grass_b: [1.0, 1.8], grass_c: [1.0, 1.5] } });
      // 원형 극장 객석 뒤 사면(동·남쪽) 교목: 바람막이 숲
      if (c.name === 'theater' || c.name === 'class' || c.name === 'play') {
        let n = 0;
        for (let t = 0; t < 60 && n < 4; t++) {
          const p = ringMask(c, c.r + 7.0, c.r + 15.0)(rand);
          if (addTree('Z3', p[0], p[1], 'random', rand, { minField: 8.5 })) n++;
        }
      }
    }
    // 원형극장 무대 디테일 벤치 6기 (객석 가장자리 바깥 둘레, 중심을 향함)
    for (const ang of [2.55, 3.35, 3.95, 0.35, 1.05, 1.75]) {
      const r = TH.r + 2.4;
      const x = TH.x + Math.cos(ang) * r, z = TH.z + Math.sin(ang) * r;
      // 중심을 향하는 방향: rotY 규약(uv 프레임) — 로컬 +v 가 world 로 (sin=−?) : rot = atan2 방식 대신 프레임 정합
      addBench('Z3', x, z, Math.atan2(-(Math.cos(ang)), Math.sin(ang)) + Math.PI / 2 * 0, 'theater');
    }
    // 환경교실 앞 학습 테이블 6기 (glb picnic_table) — 환경교실 원주 바깥(둘레 r+3.0) 상대 배치
    for (const ang of [0.8, 2.4, 3.6, 4.6, 5.5, 0.1]) {
      const r = CL.r + 3.0;
      const x = CL.x + Math.cos(ang) * r, z = CL.z + Math.sin(ang) * r;
      const ry = +(ang + 0.4).toFixed(3);
      const land = propOK(x, z, 0.9, { minField: 5.6, spacing: 1.6 });
      if (land) { out.tables.push({ id: nid('z37table_'), model: 'picnic_table', x: z3(x), z: z3(z), y: z3(land.groundY), rotY: z3(ry), zone: 'Z3' }); gProps.add(x, z); note('Z3', 'decor'); }
    }
    // 환경놀이마당·원형쉼터 벤치 + 안내판(원주 상대 좌표)
    addBench('Z3', ...(() => { const a = 0.6; return [PL.x + Math.cos(a) * (PL.r + 2.6), PL.z + Math.sin(a) * (PL.r + 2.6)]; })(), 0.6, 'play');
    addBench('Z3', ...(() => { const a = 3.7; return [PL.x + Math.cos(a) * (PL.r + 2.6), PL.z + Math.sin(a) * (PL.r + 2.6)]; })(), 3.7, 'play');
    addBench('Z3', ...(() => { const a = 2.0; return [SH.x + Math.cos(a) * (SH.r + 2.5), SH.z + Math.sin(a) * (SH.r + 2.5)]; })(), 2.0, 'shelter');
    addBench('Z3', ...(() => { const a = 5.0; return [SH.x + Math.cos(a) * (SH.r + 2.5), SH.z + Math.sin(a) * (SH.r + 2.5)]; })(), 5.0, 'shelter');
    addSign('Z3', TH.x + 13.8, TH.z - 10.5, 0.9, '원형소극장 · 환경교실', 'Circular Theater & Eco Classroom · 4 Circular Spaces');
    addSign('Z3', PL.x - 4.2, PL.z + 12.3, 1.2, '환경놀이마당', 'Eco Play Yard');
    addLamp('Z3', TH.x - 14.0, TH.z - 7.0, {});
    addLamp('Z3', CL.x + 11.0, CL.z + 12.0, {});
    addLamp('Z3', TH.x - 11.5, TH.z + 16.0, {});
    addLamp('Z3', PL.x + 14.5, PL.z + 7.0, {});
    for (const [dx, dz] of [[TH.x - 8.5, TH.z + 13.5], [CL.x + 9.5, CL.z - 10.5], [SH.x + 9.5, SH.z + 6.5], [TH.x - 14.5, TH.z + 6.5]]) addPotted('Z3', dx, dz, 'pot_clay', 1.15);
    for (const [dx, dz] of [[TH.x + 14.5, TH.z + 6.5], [CL.x + 9.0, CL.z - 14.0], [PL.x + 13.0, PL.z + 3.0], [SH.x + 12.0, SH.z - 5.0]]) addBin('Z3', dx, dz, {});
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 구역 4 — 바람의언덕 & 남측 장애인주차장 주변
  // ═══════════════════════════════════════════════════════════════════════════
  {
    const rand = mulberry32(Z37.seed + 404);
    const hillC = [-60.0, 8.0];
    // ① 바람의언덕 숲 — 남쪽(강변) 시야는 열어 두고 북·동·서쪽 사면에 밀식
    const maskWind = (rnd) => {
      const a = rnd() * Math.PI * 2, rr = 5.5 + Math.sqrt(rnd()) * 23.0;
      const x = hillC[0] + Math.cos(a) * rr, z = hillC[1] + Math.sin(a) * rr * 0.9;
      if (z > 12.0 && x > -78 && x < -46) return null;          // 남측 조망 축(강변 방향)은 비움
      return [x, z];
    };
    scatterTrees('Z4', 30, 420, maskWind, 'random', rand, { minField: 8.0, spacing: 4.7 });
    scatterModel('grass', 'grass', gGrass, 'Z4', MIX_GRASS, 79, 520, (rnd) => [hillC[0] - 26 + rnd() * 52, hillC[1] - 20 + rnd() * 38], rand, { minField: 7.5, spacing: 0.75, scales: { grass_a: [0.95, 1.7], grass_b: [1.1, 2.0], grass_c: [1.1, 1.9] } });
    scatterModel('flowers', 'flowers', gFlowers, 'Z4', MIX_FLOWER, 29, 360, (rnd) => [hillC[0] - 25 + rnd() * 50, hillC[1] - 18 + rnd() * 36], rand, { minField: 7.5, spacing: 1.0, scales: { flower_a: [1.0, 1.7], flower_b: [1.1, 1.8], flower_c: [1.0, 1.6], flower_d: [1.0, 1.7], dandelion: [1.2, 2.0] } });
    scatterModel('shrubs', 'shrubs', gShrubs, 'Z4', MIX_SHRUB, 15, 220, (rnd) => [hillC[0] - 26 + rnd() * 52, hillC[1] - 20 + rnd() * 38], rand, { minField: 7.5, spacing: 1.5, scales: { shrub_a: [0.8, 1.3], shrub_b: [1.4, 2.3], fern: [1.1, 1.8], shrub_c: [0.9, 1.5], shrub_d: [0.9, 1.6] } });
    // 바람의언덕 쉼터 벤치 4 · 가로등 3 · 안내판
    for (const [x, z, ry] of [[-47.5, -2.5, -0.6], [-50.0, 15.5, 0.5], [-70.5, 2.0, 2.2], [-68.0, 20.0, 3.6]]) addBench('Z4', x, z, ry, 'wind-hill');
    addLamp('Z4', -52.0, -10.5, {});
    addLamp('Z4', -45.5, 9.0, {});
    addLamp('Z4', -74.0, 12.0, {});
    addSign('Z4', -50.5, 8.5, 0.6, '바람의언덕', 'Baram-ui Eondeok · Wind Hill');
    addBin('Z4', -48.5, 5.5, {});
    // ② 장애인주차장 주변 — 화단·화분·조명·벤치
    for (const [u, v, ry] of [[-7.2, -1.0, 0], [7.2, 1.8, Math.PI], [0.0, 4.6, Math.PI / 2]]) {
      const p = fPark.uv(u, v);
      addBench('Z4', p[0], p[1], fPark.rot + ry, 'parking');
    }
    addLamp('Z4', ...fPark.uv(-6.8, 3.2), {});
    addLamp('Z4', ...fPark.uv(6.8, -3.4), {});
    addPotted('Z4', ...fPark.uv(-4.4, 3.4), 'pot_clay', 1.2);
    addPotted('Z4', ...fPark.uv(4.4, 3.4), 'pot_clay', 1.2);
    addBin('Z4', ...fPark.uv(6.4, 3.6), {});
    for (const [u, v, rot] of [[-8.6, 0.0, 0.3], [8.6, -0.5, -0.2], [0.0, 5.2, 0.1]]) {
      const p = fPark.uv(u, v);
      addBed('Z4', p[0], p[1], fPark.rot + rot, 3.2, 1.1, 13.8 + 0.40);
    }
    const maskPark = (rnd) => { const a = rnd() * Math.PI * 2, rr = 6.5 + rnd() * 7.5; const p = fPark.uv(Math.cos(a) * rr, Math.sin(a) * rr); return p; };
    scatterModel('flowers', 'flowers', gFlowers, 'Z4', MIX_FLOWER, 20, 260, maskPark, rand, { minField: 8.0, spacing: 0.9, scales: { flower_a: [1.0, 1.7], flower_b: [1.0, 1.7], flower_c: [1.0, 1.6], flower_d: [1.0, 1.7] } });
    scatterModel('shrubs', 'shrubs', gShrubs, 'Z4', MIX_SHRUB, 8, 180, maskPark, rand, { minField: 8.0, spacing: 1.5, scales: { shrub_a: [0.8, 1.3], shrub_b: [1.4, 2.2], shrub_c: [0.9, 1.5], shrub_d: [0.9, 1.5] } });
    let pn = 0;
    for (let t = 0; t < 80 && pn < 5; t++) {
      const a = rand() * 6.283, rr = 9 + rand() * 9;
      const p = fPark.uv(Math.cos(a) * rr, Math.sin(a) * rr);
      if (addTree('Z4', p[0], p[1], 'random', rand, { minField: 8.5 })) pn++;
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 구역 5 — 카페테리아 나루 & 북측 호안
  // ═══════════════════════════════════════════════════════════════════════════
  {
    const rand = mulberry32(Z37.seed + 505);
    // ① 카페 야외 테라스 데크 (강 쪽 −v 방향, 카페 바닥 y 14.30 과 같은 높이)
    const deckTop = LB.cafeteria.floorY - 0.02;
    const tc = fCAF.uv(0, -11.05);
    const dk = addDeck('Z5', 'cafeTerrace', tc[0], tc[1], LB.cafeteria.rot, 23.0, 6.9, deckTop, { thick: 0.26, rail: true });
    // 테라스 위 파라솔 8기 + 테이블(야외 테이블 세트·목재 피크닉 탁자) + 벤치
    const paraUV = [[-9.2, -10.5], [-5.4, -12.6], [-1.6, -10.2], [2.2, -12.4], [6.0, -10.4], [9.4, -12.2], [-7.4, -8.9], [7.8, -8.9]];
    let pn = 0;
    for (const uv of paraUV) {
      const p = fCAF.uv(uv[0], uv[1]);
      out.parasols.push({ id: nid('z37parasol_'), x: z3(p[0]), z: z3(p[1]), y: z3(deckTop), rotY: z3(rand() * 6.28), color: (pn % 2 ? '#b9583f' : '#ece2c8'), zone: 'Z5' });
      note('Z5', 'decor'); pn++;
      const t = fCAF.uv(uv[0] + 0.15, uv[1] + 0.25);
      out.tables.push({ id: nid('z37table_'), model: 'picnic_table', x: z3(t[0]), z: z3(t[1]), y: z3(deckTop), rotY: z3(LB.cafeteria.rot + (pn * 0.7) % 3.0), zone: 'Z5' });
      note('Z5', 'decor');
    }
    addBench('Z5', ...fCAF.uv(-10.4, -8.3), LB.cafeteria.rot, 'cafe-terrace', { y: deckTop });
    addBench('Z5', ...fCAF.uv(10.4, -8.3), LB.cafeteria.rot, 'cafe-terrace', { y: deckTop });
    // 카페 입구(북쪽 +v) 화분·벤치·가로등·안내판·쓰레기통
    for (const uv of [[-10.5, 8.3], [-7.4, 8.6], [7.4, 8.6], [10.5, 8.3], [-4.0, 9.4], [4.0, 9.4]]) {
      const p = fCAF.uv(uv[0], uv[1]);
      addPotted('Z5', p[0], p[1], (pn % 2 ? 'potted_a' : 'pot_clay'), 1.25);
      pn++;
    }
    addBench('Z5', ...fCAF.uv(-13.4, 6.0), LB.cafeteria.rot + Math.PI / 2, 'cafe-entry');
    addBench('Z5', ...fCAF.uv(13.4, 4.0), LB.cafeteria.rot - Math.PI / 2, 'cafe-entry');
    addLamp('Z5', ...fCAF.uv(-13.8, 8.8), {});
    addLamp('Z5', ...fCAF.uv(13.8, 8.8), {});
    addSign('Z5', ...fCAF.uv(13.6, 9.6), LB.cafeteria.rot, '카페테리아 나루', 'Cafeteria Naru · Riverside Terrace');
    addBin('Z5', ...fCAF.uv(-12.8, 9.4), {});
    addBin('Z5', ...fCAF.uv(12.8, 6.0), {});
    for (const uv of [[-9.4, -8.2], [0.0, -8.4], [9.4, -8.2]]) { const p = fCAF.uv(uv[0], uv[1]); addLamp('Z5', p[0], p[1], { y: deckTop, trailGap: 0, streamGap: 0, footMargin: 0 }); }
    // 카페 주변 교목
    scatterTrees('Z5', 10, 260, (rnd) => {
      const a = rnd() * 6.283, rr = 17 + rnd() * 15;
      const x = -57 + Math.cos(a) * rr, z = -91.5 + Math.sin(a) * rr * 0.8;
      const uv = fCAF.inv(x, z);
      if (uv[1] < -7.5 && Math.abs(uv[0]) < 17 && uv[1] > -30) return null;     // 테라스 강쪽 전면 시야는 열어 둠
      return [x, z];
    }, 'random', rand, { minField: 8.0 });
    // ② 북측 강변 수양버들·갈대 밀집
    {
      const northFilter = (ex, ez) => (ez < -25 && ex > -170 && ex < 135 && ez > -190);
      let wn = 0;
      for (let t = 0; t < 600 && wn < 8; t++) {
        const p = shorePoint(rand, 4.85, 5.25, northFilter);
        if (p && addWillow('Z5', p[0], p[1], 30 + wn, rand)) wn++;
      }
      // 북측 호안 갈대 — 호안 밴드 바깥 사면 발치(field 5.2~11) 를 따라
      let rn = 0;
      for (let t = 0; t < 900 && rn < 96; t++) {
        const p = shorePoint(rand, 5.25, 11.5, northFilter);
        if (p && addReed('Z5', p[0], p[1], rand, { minField: 5.25, trailGap: 0.6, hMin: 1.15, hMax: 2.15, spacing: 0.95 })) rn++;
      }
      const maskNorth = (rnd) => shorePoint(rnd, 5.1, 13.0, northFilter) || [0, 0];
      scatterModel('grass', 'grass', gGrass, 'Z5', MIX_GRASS, 48, 520, maskNorth, rand, { minField: 5.1, trailGap: 0.5, spacing: 0.75, scales: { grass_a: [1.0, 1.8], grass_b: [1.1, 2.0], grass_c: [1.1, 2.0] } });
      scatterModel('flowers', 'flowers', gFlowers, 'Z5', MIX_FLOWER, 18, 300, maskNorth, rand, { minField: 5.2, trailGap: 0.5, spacing: 1.0, scales: { flower_a: [1.0, 1.6], flower_b: [1.0, 1.7], flower_d: [1.0, 1.7], dandelion: [1.2, 1.9] } });
      scatterModel('shrubs', 'shrubs', gShrubs, 'Z5', MIX_SHRUB, 18, 300, maskNorth, rand, { minField: 5.2, trailGap: 0.6, spacing: 1.4, scales: { fern: [1.1, 1.8], shrub_c: [0.9, 1.5], shrub_d: [0.9, 1.5], nettle: [0.8, 1.4], weed: [0.7, 1.2] } });
      scatterModel('rocks', 'rocks', gRocks, 'Z5', ['boulder', 'rock_moss', 'rock_b'], 12, 180, maskNorth, rand, { minField: 5.3, trailGap: 0.9, spacing: 2.4, scaleMin: 1.2, scaleMax: 2.4 });
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 구역 6 — 시간의 정원 & 수생식물원 (v3.7.4: 반지하 생태공원 + 상부 육교 + 하강 계단)
  // ═══════════════════════════════════════════════════════════════════════════
  {
    const rand = mulberry32(Z37.seed + 606);
    const TG = LB.timeGarden;
    const TGs = TG.sunken;
    const innerU = TGs.innerU, innerV = TGs.innerV, floorY = TG.floorY, waterY = TG.waterY;
    const pools = TG.pools;
    const PERG = { u: 18.3, v: 11.0, w: 2.8, d: 3.2 };
    const wuNear = (v) => Math.abs(Math.abs(v) - 6.4) < 0.9;      // 격벽 교차부(v=±6.4) 회피
    const wvNear = (u) => Math.abs(Math.abs(u) - 6.2) < 0.9;      // 격벽 교차부(u=±6.2) 회피
    // 반지하 바닥 장애물 — 계단(랜딩+디딤판), 목재 데크보드·패드, 디딤석, 교각, 퍼골라
    const tgDeckRects = TG.floor.boardwalks.map((q) => ({ u0: q.u0, u1: q.u1, v0: q.v0, v1: q.v1 }))
      .concat(TG.floor.pads.map((q) => ({ u0: q.u0, u1: q.u1, v0: q.v0, v1: q.v1 })))
      .concat(TG.stairs.map((s) => ({ u0: s.landing.u0, u1: s.landing.u1, v0: s.landing.v0, v1: s.landing.v1 })))
      .concat(TG.stairs.map((s) => {
        let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
        for (const k of s.steps) { u0 = Math.min(u0, k.u0); u1 = Math.max(u1, k.u1); v0 = Math.min(v0, k.v0); v1 = Math.max(v1, k.v1); }
        return { u0, u1, v0, v1 };
      }))
      .concat([{ u0: PERG.u - PERG.w / 2, u1: PERG.u + PERG.w / 2, v0: PERG.v - PERG.d / 2, v1: PERG.v + PERG.d / 2 }]);
    const tgStones = TG.floor.stones;
    const tgPiers = [{ u: -14, v: 15 }, { u: -3, v: 15 }, { u: 12, v: 15 }, { u: 18.5, v: 15 }];
    function tgBlocked(u, v, margin) {
      const m = margin == null ? 0.25 : margin;
      if (Math.abs(u) > innerU - 0.30 - m || Math.abs(v) > innerV - 0.30 - m) return true;
      for (const wu of [-6.2, 6.2]) if (Math.abs(u - wu) < 0.225 + Math.min(0.35, m)) return true;
      for (const wv of [-6.4, 6.4]) if (Math.abs(v - wv) < 0.225 + Math.min(0.35, m)) return true;
      for (const p of pools) { const a2 = (u - p.u) / (p.ru + m + 0.08), b2 = (v - p.v) / (p.rv + m + 0.08); if (a2 * a2 + b2 * b2 < 1) return true; }
      for (const r of tgDeckRects) if (u > r.u0 - m && u < r.u1 + m && v > r.v0 - m && v < r.v1 + m) return true;
      for (const st of tgStones) if (Math.hypot(u - st.u, v - st.v) < st.r + 0.42 + m) return true;
      for (const p of tgPiers) if (Math.abs(u - p.u) < 0.42 + m && Math.abs(v - p.v) < 1.45 + m) return true;
      return false;
    }
    const gTGS = { trees: makeGrid(4.6), shrubs: makeGrid(2.4), grass: makeGrid(1.8), flowers: makeGrid(1.4), rocks: makeGrid(1.8), aq: makeGrid(0.95) };
    function addTgModel(listName, statKey, model, u, v, rand2, opt) {
      const o = opt || {};
      const m = o.margin == null ? 0.25 : o.margin;
      if (tgBlocked(u, v, m)) return false;
      const grid = gTGS[listName];
      if (grid && grid.any(u, v, o.spacing == null ? 0.85 : o.spacing)) return false;
      const p = fTG.uv(u, v);
      const gy = getGroundHeight(p[0], p[1]);
      if (Math.abs(gy - floorY) > 0.02) return false;
      const sMin = o.scaleMin == null ? 0.85 : o.scaleMin, sMax = o.scaleMax == null ? 1.4 : o.scaleMax;
      const sc = sMin + rand2() * (sMax - sMin);
      const it = { id: nid('z37' + statKey + '_'), model, x: z3(p[0]), z: z3(p[1]), y: z3(gy), groundY: z3(gy), scale: +sc.toFixed(3), rotY: z3(rand2() * Math.PI * 2), zone: 'Z6', sunken: true, u: z3(u), v: z3(v) };
      out[listName].push(it); grid.add(u, v); note('Z6', statKey);
      return true;
    }
    function addTgTree(u, v, type, rand2) {
      if (tgBlocked(u, v, 0.65)) return false;
      if (gTGS.trees.any(u, v, 4.4)) return false;
      const p = fTG.uv(u, v); const gy = getGroundHeight(p[0], p[1]);
      if (Math.abs(gy - floorY) > 0.02) return false;
      const k = 0.55 + rand2() * 0.15;
      const tt = type === 'random' ? treeTypes[Math.floor(rand2() * 3)] : type;
      const h = ((tt === 'pine' ? 5.5 : 4.6) + rand2() * 2.0) * k;
      const t = {
        id: nid('z37tree_'), type: tt, x: z3(p[0]), z: z3(p[1]), zone: 'Z6', sunken: true, u: z3(u), v: z3(v),
        groundY: z3(gy), baseY: z3(gy - 0.35), field: z3(getFieldAt(p[0], p[1], 'A_seonyudo')),
        trunkH: z3(h * 0.46), trunkR: z3(0.14 + rand2() * 0.08),
        crownR: z3((tt === 'pine' ? 1.45 : 1.85) * k + rand2() * 0.45),
        crownH: z3(h * (tt === 'pine' ? 0.62 : 0.58)), rotY: z3(rand2() * Math.PI * 2), tint: +rand2().toFixed(3),
      };
      out.trees.push(t); gTGS.trees.add(u, v); note('Z6', 'trees');
      return true;
    }
    function scatterTg(listName, statKey, models, count, tries, mask, rand2, opt) {
      let n = 0;
      for (let i = 0; i < tries && n < count; i++) {
        const p = mask(rand2); if (!p) continue;
        const m = Array.isArray(models) ? models[Math.floor(rand2() * models.length)] : models;
        const oo = Object.assign({}, opt || {});
        if (opt && opt.scales && opt.scales[m]) { oo.scaleMin = opt.scales[m][0]; oo.scaleMax = opt.scales[m][1]; }
        if (addTgModel(listName, statKey, m, p[0], p[1], rand2, oo)) n++;
      }
      return n;
    }
    function scatterTgTrees(count, tries, mask, rand2) {
      let n = 0; const types = ['zelkova', 'maple', 'pine'];
      for (let i = 0; i < tries && n < count; i++) {
        const p = mask(rand2); if (!p) continue;
        if (addTgTree(p[0], p[1], types[Math.floor(rand2() * 3)], rand2)) n++;
      }
      return n;
    }
    // ① 반지하 습지 소형 수조 4곳 수생식물 — 연꽃 8 · 수련 12 · 부들/갈대 28 · 창포 16 · 부레옥잠 12 = 76클러스터
    function addTgAquatic(kind, p, u, v, s, h) {
      const w = fTG.uv(u, v);
      const a = {
        id: nid('z37aq_'), basin: 'time', pool: p.id, kind, u: z3(u), v: z3(v), x: z3(w[0]), z: z3(w[1]),
        y: z3(waterY + 0.012), h: h || 1, s: z3(s), rotY: z3(rand() * 6.28), zone: 'Z6', sunken: true,
      };
      out.aquatics.push(a); note('Z6', 'aquatics');
      return a;
    }
    function scatterAquatic(p, kind, count, sMin, sMax, hFn) {
      let n = 0;
      for (let t = 0; t < count * 80 && n < count; t++) {
        const ang = rand() * Math.PI * 2, rr = Math.sqrt(rand()) * 0.92;
        const u = p.u + Math.cos(ang) * p.ru * rr, v = p.v + Math.sin(ang) * p.rv * rr;
        if (gTGS.aq.any(u, v, 0.88)) continue;
        addTgAquatic(kind, p, u, v, sMin + rand() * (sMax - sMin), hFn());
        gTGS.aq.add(u, v); n++;
      }
      return n;
    }
    const aqPlan = [
      { pool: 'poolNW', lotus: 2, lily: 3, blade: 7, iris: 4, float: 3 },
      { pool: 'poolNE', lotus: 2, lily: 3, blade: 9, iris: 4, float: 3 },
      { pool: 'poolSW', lotus: 2, lily: 3, blade: 6, iris: 4, float: 3 },
      { pool: 'poolSE', lotus: 2, lily: 3, blade: 6, iris: 4, float: 3 },
    ];
    for (const ap of aqPlan) {
      const p = pools.find((q) => q.id === ap.pool); if (!p) continue;
      scatterAquatic(p, 'lotus', ap.lotus, 0.95, 1.25, () => 0.5 + rand() * 0.1);
      scatterAquatic(p, 'lily', ap.lily, 1.0, 1.6, () => 1);
      scatterAquatic(p, 'blade', ap.blade, 0.95, 1.35, () => 1.05 + rand() * 0.55);
      scatterAquatic(p, 'iris', ap.iris, 0.95, 1.35, () => 0.72 + rand() * 0.35);
      scatterAquatic(p, 'float', ap.float, 0.8, 1.3, () => 1);
    }
    note('Z6', 'pads', out.aquatics.filter((a) => a.basin === 'time' && (a.kind === 'lily' || a.kind === 'lotus')).reduce((acc, a) => acc + (a.kind === 'lily' ? 7 : 5), 0));

    // ② 사분면 주제정원 식생 — 방향원(NW) · 고사리원(NE) · 이끼원(SW) · 덩굴원(SE) + 중앙 십자 둘레
    const mkReg = (u0, u1, v0, v1) => (rnd) => [u0 + rnd() * (u1 - u0), v0 + rnd() * (v1 - v0)];
    const mNW = mkReg(-19.7, -6.9, -19.9, -6.9);
    const mNE = mkReg(6.9, 19.7, -19.9, -6.9);
    const mSW = mkReg(-19.7, -6.9, 6.9, 19.9);
    const mSE = mkReg(6.9, 19.7, 6.9, 19.9);
    const mCC = (rnd) => { // 중앙 십자 둘레(벽 안쪽 4개 중앙 방 + 교차부 여백)
      for (let k = 0; k < 20; k++) { const u = -5.6 + rnd() * 11.2, v = -19.7 + rnd() * 39.4; if (Math.abs(u) > 1.25 || Math.abs(v) < 1.4) return [u, v]; }
      return [0, 0];
    };
    const mCE = (rnd) => { // 중앙 열의 동/서 가장자리(방향원·고사리원과 이웃한 중앙 방)
      for (let k = 0; k < 20; k++) { const u = -5.6 + rnd() * 11.2, v = (rnd() < 0.5 ? -1 : 1) * (1.4 + rnd() * 18.2); if (Math.abs(u) > 1.2) return [u, v]; }
      return [3, 3];
    };
    const FLOWER_MIX_TG = ['flower_c', 'flower_b', 'flower_a', 'flower_d', 'flower_c', 'flower_b', 'dandelion', 'flower_a'];
    // 방향원 — 보라·노랑 들꽃 + 향기 관목 + 작은 교목
    scatterTg('flowers', 'flowers', FLOWER_MIX_TG, 54, 900, mNW, rand, { spacing: 0.82, scales: { flower_a: [1.0, 1.6], flower_b: [1.0, 1.6], flower_c: [0.9, 1.5], flower_d: [1.0, 1.6], dandelion: [1.1, 1.7] } });
    scatterTg('shrubs', 'shrubs', ['shrub_c', 'shrub_d', 'nettle', 'weed', 'moss', 'shrub_c', 'shrub_d'], 20, 500, mNW, rand, { spacing: 1.25, scales: { shrub_c: [0.9, 1.35], shrub_d: [0.8, 1.25], nettle: [0.7, 1.2], weed: [0.6, 1.05], moss: [0.9, 1.4] } });
    scatterTg('grass', 'grass', MIX_GRASS, 10, 300, mNW, rand, { spacing: 0.95, scales: { grass_a: [0.95, 1.5], grass_b: [1.0, 1.5], grass_c: [1.0, 1.5] } });
    scatterTg('rocks', 'rocks', ['rock_b', 'rock_moss'], 2, 120, mNW, rand, { spacing: 1.9, scaleMin: 0.8, scaleMax: 1.4 });
    scatterTgTrees(2, 220, mNW, rand);
    // 고사리원 — fern GLB 고밀도 군락 + 이끼·바위 + 작은 교목
    scatterTg('shrubs', 'shrubs', 'fern', 26, 800, mNE, rand, { spacing: 0.95, scaleMin: 1.05, scaleMax: 1.75 });
    scatterTg('shrubs', 'shrubs', ['moss', 'shrub_d', 'shrub_c'], 8, 400, mNE, rand, { spacing: 1.3, scales: { moss: [0.9, 1.4], shrub_c: [0.85, 1.25], shrub_d: [0.75, 1.15] } });
    scatterTg('rocks', 'rocks', ['rock_moss', 'boulder', 'rock_b', 'rock_moss'], 8, 260, mNE, rand, { spacing: 1.8, scaleMin: 0.85, scaleMax: 1.8 });
    scatterTg('flowers', 'flowers', ['flower_a', 'flower_d', 'flower_c'], 16, 400, mNE, rand, { spacing: 0.9, scales: { flower_a: [0.95, 1.5], flower_c: [0.9, 1.4], flower_d: [0.95, 1.5] } });
    scatterTg('grass', 'grass', MIX_GRASS, 12, 300, mNE, rand, { spacing: 0.95, scales: { grass_a: [0.95, 1.5], grass_b: [0.95, 1.45], grass_c: [0.95, 1.45] } });
    scatterTgTrees(2, 220, mNE, rand);
    // 이끼원 — 이끼 지피 고밀도 + 이끼 바위 + 자연석 + 작은 교목
    scatterTg('shrubs', 'shrubs', 'moss', 26, 900, mSW, rand, { spacing: 0.95, scaleMin: 1.0, scaleMax: 1.7 });
    scatterTg('shrubs', 'shrubs', ['shrub_d', 'shrub_c', 'weed'], 6, 320, mSW, rand, { spacing: 1.35, scales: { shrub_c: [0.85, 1.2], shrub_d: [0.75, 1.1], weed: [0.6, 1.0] } });
    scatterTg('rocks', 'rocks', ['rock_moss', 'boulder', 'rock_b', 'rock_moss'], 12, 320, mSW, rand, { spacing: 1.75, scaleMin: 0.85, scaleMax: 1.9 });
    scatterTg('grass', 'grass', MIX_GRASS, 12, 300, mSW, rand, { spacing: 0.95, scales: { grass_a: [0.95, 1.45], grass_b: [0.95, 1.45], grass_c: [0.95, 1.45] } });
    scatterTgTrees(2, 220, mSW, rand);
    // 덩굴원 — 콘크리트 벽·퍼골라를 타고 오르는 담쟁이/덩굴 카드 + 밑층 관목·초본
    scatterTg('shrubs', 'shrubs', ['nettle', 'weed', 'shrub_d', 'shrub_c', 'nettle', 'weed'], 18, 600, mSE, rand, { spacing: 1.2, scales: { shrub_c: [0.9, 1.35], shrub_d: [0.8, 1.2], nettle: [0.75, 1.25], weed: [0.65, 1.1] } });
    scatterTg('grass', 'grass', MIX_GRASS, 14, 320, mSE, rand, { spacing: 0.9, scales: { grass_a: [0.95, 1.5], grass_b: [1.0, 1.5], grass_c: [0.95, 1.45] } });
    scatterTg('flowers', 'flowers', ['flower_c', 'flower_d', 'flower_b'], 10, 260, mSE, rand, { spacing: 0.95, scales: { flower_b: [0.95, 1.45], flower_c: [0.9, 1.4], flower_d: [0.95, 1.45] } });
    scatterTg('rocks', 'rocks', ['rock_b', 'rock_moss'], 3, 100, mSE, rand, { spacing: 1.9, scaleMin: 0.8, scaleMax: 1.5 });
    scatterTgTrees(1, 160, mSE, rand);
    // 중앙 십자 둘레 — 초본·들꽃·관목·자연석 + 작은 교목
    scatterTg('flowers', 'flowers', FLOWER_MIX_TG, 14, 400, mCE, rand, { spacing: 0.9, scales: { flower_a: [0.95, 1.5], flower_b: [0.95, 1.5], flower_c: [0.9, 1.4], flower_d: [0.95, 1.5], dandelion: [1.1, 1.6] } });
    scatterTg('grass', 'grass', MIX_GRASS, 12, 300, mCE, rand, { spacing: 0.95, scales: { grass_a: [0.95, 1.5], grass_b: [0.95, 1.45], grass_c: [0.95, 1.45] } });
    scatterTg('shrubs', 'shrubs', ['shrub_c', 'shrub_d', 'moss', 'nettle', 'shrub_d', 'weed'], 8, 300, mCE, rand, { spacing: 1.4, scales: { shrub_c: [0.85, 1.25], shrub_d: [0.8, 1.15], moss: [0.9, 1.35], nettle: [0.7, 1.1], weed: [0.6, 1.0] } });
    scatterTg('rocks', 'rocks', ['rock_moss', 'rock_b', 'boulder'], 3, 120, mCE, rand, { spacing: 1.9, scaleMin: 0.8, scaleMax: 1.5 });
    scatterTgTrees(1, 160, mCE, rand);

    // ③ 덩굴원 담쟁이·덩굴 카드 — 수조벽 안쪽 면 4면 + 내부 격벽 4면 양측 + 퍼골라 기둥
    const vineTints = [[0.86, 1.0, 0.78], [0.78, 0.96, 0.72], [0.96, 1.02, 0.70], [0.82, 0.92, 0.74], [0.95, 0.88, 0.66], [0.70, 0.88, 0.66]];
    function addVine(u, v, y, faceRy, w, h) {
      const p = fTG.uv(u, v);
      out.vines.push({
        x: z3(p[0]), y: z3(y), z: z3(p[1]), w: z3(w), h: z3(h),
        ry: +(fTG.rot + faceRy).toFixed(4), tint: vineTints[Math.floor(rand() * vineTints.length)], zone: 'Z6', sunken: true,
      });
      note('Z6', 'vines');
    }
    // 면(面) 로컬 회전: +u벽 안쪽면 법선 −u → −π/2 · −u벽 → +π/2 · +v벽 → π · −v벽 → 0
    const faceRy = { pu: -Math.PI / 2, mu: Math.PI / 2, pv: Math.PI, mv: 0 };
    // 외곽 수조벽 안쪽 면 — 4면 각 12장 (계단·격벽 자리 회피)
    for (const side of ['mu', 'pu', 'mv', 'pv']) {
      let placed = 0;
      for (let t = 0; t < 300 && placed < 12; t++) {
        const a = -18.6 + rand() * 37.2;             // 벽을 따라가는 좌표 (v 또는 u)
        if (side === 'mu' || side === 'pu') {
          if (Math.abs(Math.abs(a) - 6.2) < 0.7) continue;         // 격벽 교차부
          if (side === 'mu' && a > -20.3 && a < -11.3) continue;    // 서측 계단 뒤
          if (side === 'pu' && a > 10.3 && a < 19.3) continue;      // 동측 계단 뒤
        } else {
          if (Math.abs(Math.abs(a) - 6.4) < 0.7) continue;
          if (side === 'pv' && a > 10.2 && a < 19.3) continue;      // 동측 계단 뒤
        }
        const w = 0.95 + rand() * 0.55, h = 1.15 + rand() * 1.35;
        const cy = floorY + 0.65 + h / 2 + rand() * 1.3;
        if (cy + h / 2 > TG.topY - 0.5) continue;
        const pos = (side === 'mu') ? [-innerU + 0.05, a] : (side === 'pu') ? [innerU - 0.05, a] : (side === 'mv') ? [a, -innerV + 0.05] : [a, innerV - 0.05];
        addVine(pos[0], pos[1], cy, faceRy[side], w, h); placed++;
      }
    }
    // 내부 격벽 4면 양측 — 개구부(±12.6·0 / ±13.2·0) 회피
    for (const wu of [-6.2, 6.2]) {
      for (const sgn of [-1, 1]) {
        let placed = 0;
        for (let t = 0; t < 160 && placed < 6; t++) {
          const a = -18.8 + rand() * 37.6;
          if (Math.abs(Math.abs(a) - 12.6) < 1.5 || Math.abs(a) < 1.5) continue;   // 개구부
          if (wvNear(a)) continue;
          const w = 0.8 + rand() * 0.45, h = 0.95 + rand() * 1.1;
          const cy = floorY + 0.6 + h / 2 + rand() * 1.4;
          if (cy + h / 2 > 12.9) continue;
          addVine(wu + sgn * (0.225 + 0.05), a, cy, sgn > 0 ? faceRy.mu : faceRy.pu, w, h); placed++;
        }
      }
    }
    for (const wv of [-6.4, 6.4]) {
      for (const sgn of [-1, 1]) {
        let placed = 0;
        for (let t = 0; t < 160 && placed < 6; t++) {
          const a = -18.8 + rand() * 37.6;
          if (Math.abs(a - 13.2) < 1.5 || Math.abs(a + 13.2) < 1.5 || Math.abs(a) < 1.5) continue;   // 개구부
          if (wuNear(a)) continue;
          const w = 0.8 + rand() * 0.45, h = 0.95 + rand() * 1.1;
          const cy = floorY + 0.6 + h / 2 + rand() * 1.4;
          if (cy + h / 2 > 12.9) continue;
          addVine(a, wv + sgn * (0.225 + 0.05), cy, sgn > 0 ? faceRy.pv : faceRy.mv, w, h); placed++;
        }
      }
    }
    // 퍼골라 기둥·보 덩굴 8장
    for (let k = 0; k < 8; k++) {
      const su = k % 2 ? 1 : -1, sv = Math.floor(k / 2) % 2 ? 1 : -1;
      const u = PERG.u + su * (PERG.w / 2 - 0.12), v = PERG.v + sv * (PERG.d / 2 - 0.12);
      const h = 1.15 + rand() * 0.5, w = 0.72 + rand() * 0.3;
      addVine(u, v, floorY + 1.25 + h / 2 + (k >= 4 ? 0.75 : 0), (k % 2 ? 1 : -1) * (Math.PI / 2) + (k >= 4 ? Math.PI / 4 : 0), w, h);
    }

    // ④ 반지하 바닥 데칼(흙·초지·낙엽) 6장
    const decalSpecs = [
      ['leaves', -13.2, -9.8, 0.35, 2.5, 1.7], ['meadow', 13.2, -18.2, 0.1, 3.0, 1.4],
      ['mud', -16.6, 15.4, 0.5, 2.3, 2.0], ['leaves', 8.6, 15.6, 0.2, 1.8, 1.9],
      ['meadow', -3.0, -13.2, 0.0, 2.0, 2.6], ['mud', 3.2, 13.6, 0.4, 2.1, 2.3],
    ];
    for (const d of decalSpecs) {
      const w = fTG.uv(d[1], d[2]);
      addDecal('Z6', d[0], w[0], w[1], fTG.rot + d[3], d[4], d[5], { lift: 0.035 });
    }
    // ⑤ 반지하 바닥 벤치 4기 · 안내판 2기 (지반 = floorY 9.20)
    addBench('Z6', ...fTG.uv(1.95, -4.4), fTG.rot + Math.PI / 2, 'time-sunken-boardwalk', { y: floorY });
    addBench('Z6', ...fTG.uv(-1.95, 4.4), fTG.rot + Math.PI / 2, 'time-sunken-boardwalk', { y: floorY });
    addBench('Z6', ...fTG.uv(8.35, -13.2), fTG.rot - Math.PI / 2, 'time-sunken-fern-pond', { y: floorY });
    addBench('Z6', ...fTG.uv(-10.2, 11.0), fTG.rot + Math.PI / 2, 'time-sunken-moss-pond', { y: floorY });
    addSign('Z6', ...fTG.uv(-17.0, -10.55), fTG.rot + Math.PI, '시간의 정원 반지하 생태공원', 'Sunken Ecological Garden', { y: floorY });
    addSign('Z6', ...fTG.uv(9.6, 16.9), fTG.rot - Math.PI / 2, '고사리원 · 이끼원 · 덩굴원', 'Fern · Moss · Vine Garden', { y: floorY });

    // ⑥ 둘레 순환로 바깥 — 벤치·가로등·화분·관목·들꽃·초본 (기존 그대로)
    for (const [u, v] of [[-25.6, -15.0], [25.6, -15.0], [-25.6, 15.0], [25.6, 15.0], [0.0, 26.6], [0.0, -26.6]]) {
      const p = fTG.uv(u, v);
      addBench('Z6', p[0], p[1], fTG.rot + (Math.abs(u) > 20 ? (u < 0 ? Math.PI / 2 : -Math.PI / 2) : 0), 'time-garden-ring');
    }
    for (const [u, v] of [[-26.0, -26.4], [26.0, -26.4], [-26.0, 26.4], [26.0, 26.4]]) { const p = fTG.uv(u, v); addLamp('Z6', p[0], p[1], {}); }
    addPotted('Z6', ...fTG.uv(-24.6, 6.0), 'potted_a', 1.3);
    addPotted('Z6', ...fTG.uv(24.6, -6.0), 'potted_a', 1.3);
    addPotted('Z6', ...fTG.uv(-6.6, 25.4), 'pot_clay', 1.2);
    addBin('Z6', ...fTG.uv(8.5, 25.0), {});
    addBin('Z6', ...fTG.uv(-25.2, 18.0), {});
    // 시간의 정원 외곽 초화·관목 띠 (둘레 26~40 m)
    scatterModel('flowers', 'flowers', gFlowers, 'Z6', MIX_FLOWER, 36, 420, (rnd) => { const a = rnd() * 6.283, rr = 26.5 + rnd() * 12; const p = fTG.uv(Math.cos(a) * rr * 1.02, Math.sin(a) * rr); return p; }, rand, { minField: 8.0, spacing: 0.95, scales: { flower_a: [1.0, 1.7], flower_b: [1.0, 1.7], flower_c: [1.0, 1.6], flower_d: [1.0, 1.7], dandelion: [1.2, 1.9] } });
    scatterModel('grass', 'grass', gGrass, 'Z6', MIX_GRASS, 37, 360, (rnd) => { const a = rnd() * 6.283, rr = 26.5 + rnd() * 12; const p = fTG.uv(Math.cos(a) * rr * 1.02, Math.sin(a) * rr); return p; }, rand, { minField: 8.0, spacing: 0.75, scales: { grass_a: [0.95, 1.6], grass_b: [1.0, 1.8], grass_c: [1.0, 1.6] } });
    scatterModel('shrubs', 'shrubs', gShrubs, 'Z6', MIX_SHRUB, 18, 260, (rnd) => { const a = rnd() * 6.283, rr = 26.5 + rnd() * 12; const p = fTG.uv(Math.cos(a) * rr * 1.02, Math.sin(a) * rr); return p; }, rand, { minField: 8.0, spacing: 1.5, scales: { shrub_a: [0.8, 1.3], shrub_b: [1.4, 2.2], fern: [1.1, 1.8], shrub_c: [0.9, 1.4], shrub_d: [0.9, 1.5], moss: [1.0, 1.6] } });
    scatterTrees('Z6', 14, 300, (rnd) => { const a = rnd() * 6.283, rr = 30 + rnd() * 16; const p = fTG.uv(Math.cos(a) * rr * 1.02, Math.sin(a) * rr); return p; }, 'random', rand, { minField: 8.5 });
    // 수조벽 코핑 위 이끼 (y 13.85 = 코핑 13.84 + 0.01 · 안쪽 20.5/20.7 중심선 위)
    for (let k = 0; k < 20; k++) {
      const side = k % 4, t = ((Math.floor(k / 4) + 0.5) / 5 - 0.5) * 0.84;
      let u, v;
      if (side === 0) { u = t * (LB.timeGarden.size[0] - 1.6); v = -LB.timeGarden.size[1] / 2; }
      else if (side === 1) { u = t * (LB.timeGarden.size[0] - 1.6); v = LB.timeGarden.size[1] / 2; }
      else if (side === 2) { u = -LB.timeGarden.size[0] / 2; v = t * (LB.timeGarden.size[1] - 1.6); }
      else { u = LB.timeGarden.size[0] / 2; v = t * (LB.timeGarden.size[1] - 1.6); }
      const p = fTG.uv(u, v);
      out.shrubs.push({ id: nid('z37shrubs_'), model: 'moss', x: z3(p[0]), z: z3(p[1]), y: z3(LB.timeGarden.topY + 0.01), groundY: z3(getGroundHeight(p[0], p[1])), scale: +((0.9 + rand() * 0.5)).toFixed(3), rotY: z3(rand() * 6.28), zone: 'Z6', coping: true });
      note('Z6', 'shrubs');
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 구역 7 — 녹색기둥의 정원 · 이야기관 · 선유정
  // ═══════════════════════════════════════════════════════════════════════════
  {
    const rand = mulberry32(Z37.seed + 707);
    const gp = LB.greenPillars;
    // ① 기둥 36개 담쟁이 — 4면 × 3~4단 잎 카드(총 ~470장), 기둥별 결정론
    {
      const cols = gp.columns, half = (cols[0].size || 0.72) / 2;
      const tints = [[0.88, 1.0, 0.78], [0.78, 0.96, 0.72], [0.96, 1.02, 0.70], [1.05, 0.98, 0.66], [0.86, 0.95, 0.74], [1.08, 0.86, 0.62]];
      for (let i = 0; i < cols.length; i++) {
        const c = cols[i];
        const bands = 3 + (i % 3 === 0 ? 1 : 0);
        for (let side = 0; side < 4; side++) {
          for (let b = 0; b < bands; b++) {
            if ((i * 7 + side * 5 + b * 3) % 11 === 0) continue;       // 군데군데 빈 면(자연스러운 결)
            const yFrac = (b + 0.5) / bands + ((i * 3 + side) % 5 - 2) * 0.02;
            const y = c.groundY + 0.28 + Math.max(0.02, Math.min(0.98, yFrac)) * (c.topY - c.groundY - 0.55);
            const off = half + 0.045;
            let dx = 0, dz = 0, ry = 0;
            // side 0: +u 면, 1: −u 면, 2: +v 면, 3: −v 면 (프레임 로컬 → world)
            const n = [[1, 0], [-1, 0], [0, 1], [0, -1]][side];
            const w = fGP.uv(c.u + n[0] * off, c.v + n[1] * off);
            // 평면 카드가 면에 평행하도록: 면 법선 방향 → 카드의 로컬 z 가 법선
            dx = n[0] * fGP.cos + n[1] * fGP.sin;
            dz = -n[0] * fGP.sin + n[1] * fGP.cos;
            ry = Math.atan2(dx, dz);
            const tint = tints[(i * 5 + side * 3 + b + (i % 4)) % tints.length];
            const sc = 1.0 + ((i * 11 + side * 7 + b * 5) % 7) * 0.055;
            out.ivy.push({
              id: nid('z37ivy_'), col: i, side, band: b, x: z3(w[0]), y: z3(y), z: z3(w[1]), ry: z3(ry),
              w: z3(1.02 * sc), h: z3(1.72 * sc), tint: tint.map((t) => +t.toFixed(2)), zone: 'Z7',
            });
            note('Z7', 'ivy');
          }
        }
      }
      // 기둥 아래 이끼·담쟁이 관목 + 화단 초화 (플랜터 안)
      for (const p of gp.planters) {
        for (let k = 0; k < 5; k++) {
          const du = ((k % 3) - 1) * 0.95 + (rand() - 0.5) * 0.3, dv = (Math.floor(k / 3) - 0.5) * 1.4 + (rand() - 0.5) * 0.3;
          const w = fGP.uv(p.u + du, p.v + dv);
          out.flowers.push({ id: nid('z37flowers_'), model: k % 2 ? 'flower_a' : 'flower_d', x: z3(w[0]), z: z3(w[1]), y: z3(p.soilY + 0.02), groundY: z3(p.soilY + 0.02), scale: +(0.95 + rand() * 0.35).toFixed(3), rotY: z3(rand() * 6.28), zone: 'Z7' });
          note('Z7', 'flowers');
        }
      }
      // 기둥 정원 바깥 벤치 4기 추가(총 8기) + 가로등 2 + 화분·화단
      for (const [u, v, ry] of [[-9.0, -18.8, 0], [9.0, 18.8, Math.PI], [-19.8, -9.5, Math.PI / 2], [19.8, 9.5, -Math.PI / 2]]) {
        const p = fGP.uv(u, v);
        addBench('Z7', p[0], p[1], fGP.rot + ry, 'green-pillars');
      }
      addLamp('Z7', ...fGP.uv(-19.0, 15.0), {});
      addLamp('Z7', ...fGP.uv(19.0, -15.0), {});
      for (const [u, v] of [[-18.4, -15.6], [18.4, 15.6], [-18.4, 15.6], [15.0, -18.6]]) addPotted('Z7', ...fGP.uv(u, v), 'potted_a', 1.25);
      // 정원 둘레 초화·관목 띠 (건물 바깥 20~30 m)
      scatterModel('flowers', 'flowers', gFlowers, 'Z7', MIX_FLOWER, 17, 260, (rnd) => { const a = rnd() * 6.283, rr = 19.5 + rnd() * 9; return fGP.uv(Math.cos(a) * rr * 1.05, Math.sin(a) * rr); }, rand, { minField: 8.0, spacing: 1.0, scales: { flower_a: [1.0, 1.6], flower_b: [1.0, 1.6], flower_d: [1.0, 1.6] } });
      scatterModel('shrubs', 'shrubs', gShrubs, 'Z7', MIX_SHRUB, 15, 220, (rnd) => { const a = rnd() * 6.283, rr = 19.5 + rnd() * 9; return fGP.uv(Math.cos(a) * rr * 1.05, Math.sin(a) * rr); }, rand, { minField: 8.0, spacing: 1.5, scales: { shrub_a: [0.8, 1.3], shrub_b: [1.4, 2.2], fern: [1.1, 1.8], shrub_c: [0.9, 1.5], shrub_d: [0.9, 1.5] } });
    }
    // ② 이야기관 앞마당 — 조경 화단·벤치·가로등·자전거 거치대·화분
    {
      const apronTop = LB.storyHall.apron.topY;
      // 앞마당(아래쪽 +v) 경계 화단 2줄 + 벤치 4 + 화분 8 + 가로등 2 + 쓰레기통 2
      for (const [u, v, ry] of [[-12.0, -8.6, Math.PI], [12.0, -8.6, Math.PI], [-27.5, 2.0, Math.PI / 2], [27.5, 2.0, -Math.PI / 2]]) {
        const p = fStory.uv(u, v);
        addBench('Z7', p[0], p[1], fStory.rot + ry, 'story-hall', { y: apronTop });
      }
      for (const uv of [[-29.0, 20.0], [-24.0, 20.6], [-17.0, 20.8], [17.0, 20.8], [24.0, 20.6], [29.0, 20.0]]) {
        const p = fStory.uv(uv[0], uv[1]);
        addPotted('Z7', p[0], p[1], (Math.round(uv[0]) % 2 === 0 ? 'potted_a' : 'pot_clay'), 1.3, { y: apronTop });
      }
      for (const uv of [[-15.5, 21.2], [15.5, 21.2]]) { const p = fStory.uv(uv[0], uv[1]); addLamp('Z7', p[0], p[1], { y: apronTop }); }
      for (const uv of [[-3.0, 21.4], [4.0, 21.4]]) { const p = fStory.uv(uv[0], uv[1]); addBin('Z7', p[0], p[1], { y: apronTop }); }
      // 자전거 거치대 (아래쪽 왼편 모서리)
      {
        const p = fStory.uv(-29.6, 4.0);
        out.bikeRacks.push({ id: nid('z37bike_'), x: z3(p[0]), z: z3(p[1]), y: z3(apronTop), rotY: z3(fStory.rot), hoops: 5, zone: 'Z7' });
        note('Z7', 'decor');
      }
      // 앞마당 둘레 화단(에이프런 바깥 띠) — 관목·들꽃·초본
      const maskFore = (rnd) => { const a = rnd() * 6.283; const rr = 33.5 + rnd() * 9; return fStory.uv(Math.cos(a) * rr * 1.0, Math.sin(a) * rr * 0.62 + 5.0); };
      scatterModel('flowers', 'flowers', gFlowers, 'Z7', MIX_FLOWER, 26, 320, maskFore, rand, { minField: 8.0, spacing: 0.95, scales: { flower_a: [1.0, 1.7], flower_b: [1.0, 1.7], flower_c: [1.0, 1.6], flower_d: [1.0, 1.7], dandelion: [1.2, 1.9] } });
      scatterModel('shrubs', 'shrubs', gShrubs, 'Z7', MIX_SHRUB, 16, 240, maskFore, rand, { minField: 8.0, spacing: 1.5, scales: { shrub_a: [0.8, 1.3], shrub_b: [1.4, 2.2], fern: [1.1, 1.8], shrub_c: [0.9, 1.4], shrub_d: [0.9, 1.5], moss: [1.0, 1.6] } });
      scatterModel('grass', 'grass', gGrass, 'Z7', MIX_GRASS, 26, 260, maskFore, rand, { minField: 8.0, spacing: 0.75, scales: { grass_a: [0.9, 1.5], grass_b: [1.0, 1.8] } });
      scatterTrees('Z7', 8, 140, maskFore, 'random', rand, { minField: 8.5 });
    }
    // ③ 선유정 뒤 언덕 — 소나무·참나무류 군락 + 전통 석등 + 벤치 + 숲바닥 낙엽
    {
      const sj = LB.seonyujeong;
      // 소나무 우세 군락 — 동·북·서 뒤편 언덕(남쪽 하강로·계단은 비움)
      let n = 0;
      for (let t = 0; t < 420 && n < 26; t++) {
        const a = rand() * 6.283, rr = 13.0 + Math.sqrt(rand()) * 19.0;
        const x = sj.center[0] + Math.cos(a) * rr, z = sj.center[1] + Math.sin(a) * rr * 0.9;
        // 남동쪽(계단·하강로 방향)은 피함
        const type = rand() < 0.58 ? 'pine' : (rand() < 0.5 ? 'zelkova' : 'maple');
        if (addTree('Z7', x, z, type, rand, { minField: 8.5 })) n++;
      }
      // 전통 석등 2기 — 정자 계단 양옆(로컬 프레임 stairFootV 근처)
      for (const lu of [-4.4, 4.4]) {
        const p = fSJ.uv(lu, sj.stairFootV - 2.2);
        out.stoneLanterns.push({ id: nid('z37lantern_'), x: z3(p[0]), z: z3(p[1]), y: z3(getGroundHeight(p[0], p[1])), rotY: z3(sj.rot), zone: 'Z7' });
        note('Z7', 'decor');
      }
      // 정자 앞 벤치 2기 (기단 밖 좌·우)
      for (const lu of [-11.8, 11.8]) {
        const p = fSJ.uv(lu, -3.0);
        addBench('Z7', p[0], p[1], sj.rot + (lu < 0 ? Math.PI / 2 : -Math.PI / 2), 'seonyujeong');
      }
      addLamp('Z7', ...fSJ.uv(-12.4, sj.stairFootV - 5.0), {});
      addLamp('Z7', ...fSJ.uv(12.4, sj.stairFootV - 5.0), {});
      addPotted('Z7', ...fSJ.uv(-8.4, sj.stairFootV - 1.2), 'pot_clay', 1.2);
      addPotted('Z7', ...fSJ.uv(8.4, sj.stairFootV - 1.2), 'pot_clay', 1.2);
      // 숲바닥 낙엽·이끼 데칼 + 관목·초본·바위
      addDecal('Z7', 'leaves', sj.center[0] + 3.0, sj.center[1] - 15.5, 0.4, 13, 9.5, { lift: 0.03 });
      const maskSJ = (rnd) => { const a = rnd() * 6.283, rr = 12.5 + rnd() * 21; return [sj.center[0] + Math.cos(a) * rr, sj.center[1] + Math.sin(a) * rr * 0.9]; };
      scatterModel('shrubs', 'shrubs', gShrubs, 'Z7', MIX_SHRUB, 22, 320, maskSJ, rand, { minField: 8.0, spacing: 1.5, scales: { shrub_a: [0.8, 1.3], shrub_b: [1.4, 2.3], fern: [1.1, 1.9], shrub_c: [0.9, 1.5], shrub_d: [0.9, 1.6], moss: [1.0, 1.8], nettle: [0.8, 1.4] } });
      scatterModel('grass', 'grass', gGrass, 'Z7', MIX_GRASS, 30, 300, maskSJ, rand, { minField: 7.5, spacing: 0.75, scales: { grass_a: [0.95, 1.6], grass_b: [1.0, 1.8], grass_c: [1.0, 1.7] } });
      scatterModel('flowers', 'flowers', gFlowers, 'Z7', MIX_FLOWER, 15, 220, maskSJ, rand, { minField: 7.5, spacing: 1.0, scales: { flower_a: [1.0, 1.6], flower_b: [1.0, 1.6], flower_d: [1.0, 1.6], dandelion: [1.2, 1.9] } });
      scatterModel('rocks', 'rocks', gRocks, 'Z7', ['rock_moss', 'rock_b', 'boulder'], 10, 140, maskSJ, rand, { minField: 7.5, spacing: 2.4, scaleMin: 1.0, scaleMax: 2.2 });
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 구역 8 — 환경계류 · 잔디마당 · 수질정화원
  // ═══════════════════════════════════════════════════════════════════════════
  {
    const rand = mulberry32(Z37.seed + 808);
    // ① 환경계류 — 계류변 자연석·이끼돌·큰 바위 + 계류 식생(갈대·붓꽃·초본·관목)
    {
      const st = streamStations;
      // 계류 둑 자연석 — 좌우 교대, 1.32 m 간격
      let rn = 0;
      for (let i = 2; i < st.length - 2; i++) {
        const s = st[i];
        for (const side of [-1, 1]) {
          if ((i + (side > 0 ? 1 : 0)) % 2 !== 0) continue;
          const o = (s.hw + 0.12 + rand() * 0.55) * side;
          const x = s.x + s.nx * o + s.tx * (rand() - 0.5) * 0.6;
          const z = s.z + s.nz * o + s.tz * (rand() - 0.5) * 0.6;
          if (trailClear(x, z).d < 0.45) continue;
          if (inFoot(x, z, 0.6)) continue;
          const model = (rn % 5 === 0) ? 'rock_moss' : ((rn % 3 === 0) ? 'boulder' : ((rn % 4 === 0) ? 'stone' : 'rock_b'));
          const sc = model === 'boulder' ? 0.55 + rand() * 0.55 : (model === 'rock_moss' ? 0.45 + rand() * 0.5 : 0.45 + rand() * 0.7);
          const g = getGroundHeight(x, z);
          const rock = { id: nid('z37rocks_'), model, x: z3(x), z: z3(z), y: z3(g - sc * 0.14), groundY: z3(g), scale: +sc.toFixed(3), rotY: z3(rand() * 6.28), sink: 0.14, zone: 'Z8', kind: 'bank' };
          out.rocks.push(rock); gRocks.add(x, z); note('Z8', 'rocks'); rn++;
        }
      }
      // 샘·끝못 둘레 큰 바위 (각 8~10)
      for (const pool of STREAM_POOLS) {
        const n = pool.kind === 'end' ? 11 : 8;
        for (let k = 0; k < n; k++) {
          const a = (k / n) * 6.283 + rand() * 0.3;
          const rr = pool.r + 0.15 + rand() * 0.5;
          const x = pool.x + Math.cos(a) * rr, z = pool.z + Math.sin(a) * rr;
          if (trailClear(x, z).d < 0.45) continue;
          if (inFoot(x, z, 0.6)) continue;
          const model = k % 3 === 0 ? 'boulder' : (k % 2 ? 'rock_moss' : 'rock_b');
          const sc = model === 'boulder' ? 0.8 + rand() * 0.7 : 0.6 + rand() * 0.6;
          const g = getGroundHeight(x, z);
          out.rocks.push({ id: nid('z37rocks_'), model, x: z3(x), z: z3(z), y: z3(g - sc * 0.14), groundY: z3(g), scale: +sc.toFixed(3), rotY: z3(rand() * 6.28), sink: 0.14, zone: 'Z8', kind: 'pool' });
          gRocks.add(x, z); note('Z8', 'rocks');
        }
      }
      // (v3.7) 샘→정원 벽 사이 미끄럼돌은 riverLoop 산책로 회랑과 겹쳐 제외 — 샘 둘레 큰 바위가 원천을 감싼다
      // 계류 둑 갈대·부들 (bank 0.15~2.4 m)
      let rd = 0;
      for (let t = 0; t < 900 && rd < 126; t++) {
        const s = st[Math.floor(rand() * st.length)];
        const side = rand() < 0.5 ? -1 : 1;
        const dist = s.hw + 0.15 + rand() * 2.4;
        const x = s.x + s.nx * dist * side + s.tx * (rand() - 0.5) * 1.4, z = s.z + s.nz * dist * side + s.tz * (rand() - 0.5) * 1.4;
        if (addReed('Z8', x, z, rand, { minField: 5.4, trailGap: 0.5, hMin: 0.85, hMax: 1.9, spacing: 0.85 })) rd++;
      }
      // 계류변 초본·붓꽃·들꽃·관목 (streamClear 기준 띠)
      let gn = 0;
      for (let t = 0; t < 900 && gn < 86; t++) {
        const s = st[Math.floor(rand() * st.length)];
        const side = rand() < 0.5 ? -1 : 1;
        const dist = s.hw + 0.55 + rand() * 3.6;
        const x = s.x + s.nx * dist * side + s.tx * (rand() - 0.5) * 1.6, z = s.z + s.nz * dist * side + s.tz * (rand() - 0.5) * 1.6;
        const m = MIX_GRASS[Math.floor(rand() * MIX_GRASS.length)];
        if (addModelItem('grass', 'grass', gGrass, 'Z8', m, x, z, rand, { minField: 5.4, trailGap: 0.5, streamGap: 0.15, spacing: 0.7, scaleMin: 0.9, scaleMax: 1.7 })) gn++;
      }
      let fn = 0;
      for (let t = 0; t < 700 && fn < 42; t++) {
        const s = st[Math.floor(rand() * st.length)];
        const side = rand() < 0.5 ? -1 : 1;
        const dist = s.hw + 0.35 + rand() * 3.4;
        const x = s.x + s.nx * dist * side + s.tx * (rand() - 0.5) * 1.6, z = s.z + s.nz * dist * side + s.tz * (rand() - 0.5) * 1.6;
        const m = MIX_FLOWER[Math.floor(rand() * MIX_FLOWER.length)];
        if (addModelItem('flowers', 'flowers', gFlowers, 'Z8', m, x, z, rand, { minField: 5.4, trailGap: 0.5, streamGap: 0.12, spacing: 0.8, scaleMin: 0.95, scaleMax: 1.7 })) fn++;
      }
      let sn = 0;
      for (let t = 0; t < 500 && sn < 24; t++) {
        const s = st[Math.floor(rand() * st.length)];
        const side = rand() < 0.5 ? -1 : 1;
        const dist = s.hw + 1.1 + rand() * 3.8;
        const x = s.x + s.nx * dist * side + s.tx * (rand() - 0.5) * 1.8, z = s.z + s.nz * dist * side + s.tz * (rand() - 0.5) * 1.8;
        const m = MIX_SHRUB[Math.floor(rand() * MIX_SHRUB.length)];
        if (addModelItem('shrubs', 'shrubs', gShrubs, 'Z8', m, x, z, rand, { minField: 5.4, trailGap: 0.65, streamGap: 0.55, spacing: 1.25, scaleMin: 0.85, scaleMax: 1.5 })) sn++;
      }
      // 계류 물 위 수생식물 (끝못·샘 둘레 수련·부들)
      for (const pool of STREAM_POOLS) {
        for (let k = 0; k < 3; k++) {
          const a = rand() * 6.283, rr = (pool.r - 0.8) * Math.sqrt(rand());
          out.aquatics.push({ id: nid('z37aq_'), basin: 'stream', kind: k === 0 ? 'lily' : 'blade', x: z3(pool.x + Math.cos(a) * rr), z: z3(pool.z + Math.sin(a) * rr), y: z3(getGroundHeight(pool.x, pool.z) + Z37.stream.liftWater + 0.012), h: 0.8 + rand() * 0.5, s: +(0.7 + rand() * 0.5).toFixed(3), rotY: z3(rand() * 6.28), zone: 'Z8' });
          note('Z8', 'aquatics');
        }
      }
      // 계류 둔덕 흙·풀 데칼
      addDecal('Z8', 'mud', 151.5, 49.5, 0.2, 17, 8.5, { lift: 0.024 });
      addDecal('Z8', 'meadow', 133.0, 44.0, -0.3, 14, 7.5, { lift: 0.022 });
      // 계류 벤치 2기 (둑 바깥, 계류를 바라봄) + 안내판
      addBench('Z8', 157.5, 57.5, 2.6, 'eco-stream');
      addBench('Z8', 139.0, 61.5, -0.25, 'eco-stream');
      addSign('Z8', 161.8, 52.6, 2.1, '환경계류', 'Eco Stream · Water Purification Flow');
      addLamp('Z8', 148.5, 52.0, {});
      addLamp('Z8', 127.0, 58.0, {});
    }
    // ② 잔디마당 — 가장자리 그늘나무 열식 + 벤치·탁자·가로등·쓰레기통·안내판 (중앙 잔디는 열어 둠)
    {
      // 잔디 마당 열린 중심: x 111..144, z 84..124 (나무 금지)
      const inLawnCore = (x, z) => x > 111 && x < 144 && z > 84 && z < 124;
      const lawnMask = (rnd) => {
        // 잔디마당 경계 띠: x 100..158, z 58..148 바깥 테두리
        const x = 98 + rnd() * 64, z = 56 + rnd() * 96;
        if (inLawnCore(x, z)) return null;
        // 중심에서 너무 먼 외곽(보도 너머)은 제외
        if (x > 152.5 || x < 101.5 || z > 146 || z < 60) return null;
        return [x, z];
      };
      scatterTrees('Z8', 24, 520, lawnMask, 'random', rand, { minField: 8.0, spacing: 4.6 });
      // 잔디마당 가장자리 벤치 10기 (마당을 향해)
      for (const [x, z, ry] of [[108.0, 86.5, -0.1], [108.0, 108.0, -0.2], [146.0, 84.0, 0.15], [147.0, 108.5, 0.2], [117.0, 81.0, 0.0], [137.0, 81.5, 0.05], [118.5, 130.0, Math.PI], [136.5, 131.0, Math.PI], [108.5, 121.0, -0.2], [146.5, 123.0, 0.2]]) addBench('Z8', x, z, ry, 'lawn');
      for (const [x, z] of [[112.5, 78.0], [143.0, 77.0], [114.0, 134.0], [142.5, 135.0]]) addLamp('Z8', x, z, {});
      for (const [x, z] of [[110.0, 97.0], [146.0, 97.0], [120.0, 128.5], [134.0, 76.5]]) addBin('Z8', x, z, {});
      addSign('Z8', 129.0, 76.0, Math.PI, '잔디마당', 'Lawn Garden · Picnic Green');
      // 피크닉 탁자 6기 — 가장자리 그늘 아래
      for (const [x, z, ry] of [[114.0, 86.0, 0.3], [140.5, 88.0, -0.4], [114.0, 119.0, 0.2], [140.0, 118.0, -0.2], [126.0, 134.0, 0.1], [124.0, 80.0, 0.0]]) {
        const land = propOK(x, z, 1.3, { minField: 8.0, spacing: 2.4 });
        if (land) { out.tables.push({ id: nid('z37table_'), model: 'picnic_table', x: z3(x), z: z3(z), y: z3(land.groundY), rotY: z3(ry), zone: 'Z8' }); gProps.add(x, z); note('Z8', 'decor'); }
      }
      // 잔디마당 둘레 관목 띠·화단
      scatterModel('shrubs', 'shrubs', gShrubs, 'Z8', MIX_SHRUB, 27, 360, lawnMask, rand, { minField: 8.0, spacing: 1.6, scales: { shrub_a: [0.8, 1.3], shrub_b: [1.4, 2.2], fern: [1.1, 1.8], shrub_c: [0.9, 1.5], shrub_d: [0.9, 1.5], weed: [0.7, 1.2] } });
      scatterModel('flowers', 'flowers', gFlowers, 'Z8', MIX_FLOWER, 30, 360, lawnMask, rand, { minField: 8.0, spacing: 1.0, scales: { flower_a: [1.0, 1.7], flower_b: [1.0, 1.7], flower_c: [1.0, 1.6], flower_d: [1.0, 1.7], dandelion: [1.2, 1.9] } });
      scatterModel('grass', 'grass', gGrass, 'Z8', MIX_GRASS, 37, 340, lawnMask, rand, { minField: 8.0, spacing: 0.75, scales: { grass_a: [0.9, 1.5], grass_b: [1.0, 1.8] } });
    }
    // ③ 수질정화원 — 수조 수생식물 대폭 강화 + 주변 목재 데크 쉼터·안내판·벤치
    {
      const WU = LB.waterPurification.size[0] / 2, WV = LB.waterPurification.size[1] / 2;   // 13 · 21.75
      const uc = [-6.5, 6.5], vc = [-10.9, 10.9];
      const cellMask = (cu, cv, du, dv) => (rnd) => {
        const u = cu + (rnd() * 2 - 1) * du, v = cv + (rnd() * 2 - 1) * dv;
        if (Math.abs(u) < 1.45) return null;      // 중앙 격벽·데크
        if (Math.abs(v) < 1.45) return null;
        return [u, v];
      };
      function addW(kind, u, v, s, h) {
        const p = fWP.uv(u, v);
        out.aquatics.push({ id: nid('z37aq_'), basin: 'water', kind, u: z3(u), v: z3(v), x: z3(p[0]), z: z3(p[1]), y: z3(LB.waterPurification.waterY + 0.012), h: h || 1, s: z3(s), rotY: z3(rand() * 6.28), zone: 'Z8' });
        note('Z8', 'aquatics');
      }
      addW('lotus', -7.0, -11.0, 1.1, 0.55); addW('lotus', 7.2, -10.6, 1.1, 0.55); addW('lotus', -7.2, 11.2, 1.15, 0.55); addW('lotus', 7.0, 10.8, 1.1, 0.55);
      addW('lotus', -3.4, -4.5, 0.85, 0.5); addW('lotus', 3.6, 4.2, 0.85, 0.5); addW('lotus', 3.4, -14.5, 0.9, 0.5); addW('lotus', -3.6, 14.5, 0.9, 0.5);
      for (let k = 0; k < 14; k++) {
        const cu = uc[k % 2], cv = vc[Math.floor(k / 2) % 2];
        const m = cellMask(cu, cv, 4.0, 7.6)(rand); if (!m) continue;
        addW('lily', m[0], m[1], 1.0 + rand() * 0.8, 1);
      }
      let bn = 0;
      for (let t = 0; t < 520 && bn < 52; t++) {
        const cu = uc[t % 2], cv = vc[Math.floor(t / 2) % 2];
        const m = cellMask(cu, cv, 4.9, 9.3)(rand); if (!m) continue;
        addW('blade', m[0], m[1], 1.0 + rand() * 0.55, 1.15 + rand() * 0.85); bn++;
      }
      let ir = 0;
      for (let t = 0; t < 400 && ir < 26; t++) {
        const cu = uc[t % 2], cv = vc[Math.floor(t / 2) % 2];
        const m = cellMask(cu, cv, 4.9, 9.3)(rand); if (!m) continue;
        addW('iris', m[0], m[1], 1.0 + rand() * 0.55, 0.75 + rand() * 0.45); ir++;
      }
      for (let k = 0; k < 20; k++) {
        const cu = uc[k % 2], cv = vc[Math.floor(k / 2) % 2];
        const m = cellMask(cu, cv, 4.4, 8.2)(rand); if (!m) continue;
        addW('float', m[0], m[1], 0.8 + rand() * 0.6, 1);
      }
      note('Z8', 'pads', out.aquatics.filter((a) => a.basin === 'water' && (a.kind === 'lily' || a.kind === 'lotus')).reduce((acc, a) => acc + (a.kind === 'lily' ? 7 : 5), 0));
      // 주변 목재 데크 쉼터 (관찰 쉼터) — 수질정화원 북동쪽 가장자리 바깥
      const ds = fWP.uv(0, -25.4);      // 정원 북쪽 바깥 (uv +v = 남서쪽 → −v = 북동)
      const dk = addDeck('Z8', 'purificationShelter', ds[0], ds[1], LB.waterPurification.rot, 6.4, 3.8, getGroundHeight(ds[0], ds[1]) + 0.34, { roof: true, rail: false });
      addBench('Z8', ...[fWP.uv(-1.4, -25.2)[0], fWP.uv(-1.4, -25.2)[1]], LB.waterPurification.rot, 'purification-shelter', { y: dk.topY + 0.02 });
      addBench('Z8', ...fWP.uv(-17.4, 5.5), Math.PI / 2 + LB.waterPurification.rot, 'purification');
      addBench('Z8', ...fWP.uv(-17.4, -6.5), Math.PI / 2 + LB.waterPurification.rot, 'purification');
      addLamp('Z8', ...fWP.uv(-16.6, 15.0), {});
      addLamp('Z8', ...fWP.uv(16.6, -6.0), {});
      addPotted('Z8', ...fWP.uv(15.8, 10.5), 'potted_a', 1.3);
      addPotted('Z8', ...fWP.uv(-15.4, -15.0), 'pot_clay', 1.2);
      addBin('Z8', ...fWP.uv(15.6, 1.8), {});
      const maskWP = (rnd) => { const a = rnd() * 6.283, rr = 26 + rnd() * 10; return fWP.uv(Math.cos(a) * rr * 1.1, Math.sin(a) * rr * 0.72); };
      scatterModel('flowers', 'flowers', gFlowers, 'Z8', MIX_FLOWER, 20, 260, maskWP, rand, { minField: 8.0, spacing: 1.0, scales: { flower_a: [1.0, 1.6], flower_b: [1.0, 1.6], flower_c: [1.0, 1.6], flower_d: [1.0, 1.6], dandelion: [1.2, 1.9] } });
      scatterModel('grass', 'grass', gGrass, 'Z8', MIX_GRASS, 24, 240, maskWP, rand, { minField: 8.0, spacing: 0.75, scales: { grass_a: [0.9, 1.5], grass_b: [1.0, 1.8], grass_c: [1.0, 1.6] } });
      scatterModel('shrubs', 'shrubs', gShrubs, 'Z8', MIX_SHRUB, 15, 220, maskWP, rand, { minField: 8.0, spacing: 1.5, scales: { shrub_a: [0.8, 1.3], shrub_b: [1.4, 2.2], fern: [1.1, 1.8], shrub_c: [0.9, 1.4], shrub_d: [0.9, 1.5], moss: [1.0, 1.6] } });
      scatterTrees('Z8', 10, 200, maskWP, 'random', rand, { minField: 8.5 });
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 구역 9 — 관리사무소 · 유리 온실 1 · 양화대교 성토부 · 조류전망대
  // ═══════════════════════════════════════════════════════════════════════════
  {
    const rand = mulberry32(Z37.seed + 909);
    // ① 관리사무소 주변 — 화단·자전거 거치대·조명·벤치·화분·쓰레기통
    {
      for (const uv of [[-6.2, -11.0, 0], [6.6, -11.4, 0]]) { const p = fMO.uv(uv[0], uv[1]); addBench('Z9', p[0], p[1], fMO.rot, 'management'); }
      addLamp('Z9', ...fMO.uv(-15.6, 6.5), {});
      addLamp('Z9', ...fMO.uv(15.6, -2.0), {});
      for (const [u, v, model] of [[-9.0, 12.6, 'potted_a'], [9.0, 12.6, 'potted_a'], [-12.0, 13.4, 'pot_clay'], [12.0, 13.4, 'pot_clay']]) addPotted('Z9', ...fMO.uv(u, v), model, 1.3);
      addBin('Z9', ...fMO.uv(11.2, 14.8), {});
      addBin('Z9', ...fMO.uv(-11.2, 14.8), {});
      addBin('Z9', ...fMO.uv(3.4, 4.0), {});
      // 자전거 거치대 — 관리사무소 앞 광장 동쪽 가장자리
      //   v3.7.2: 종전 자리 uv(10.4, 15.4)=(161.5, 132.0) 은 차도(gateRoad) 중심선 0.8 m 안 — 차도가 지면까지 내려오면서
      //   아스팔트에 묻히게 되어, 차도·광장·산책로에서 모두 떨어진 동남쪽 잔디 가장자리 uv(9.2, 9.6)=(163.5, 126.4) 로 옮겼다.
      {
        const p = fMO.uv(9.2, 9.6);
        out.bikeRacks.push({ id: nid('z37bike_'), x: z3(p[0]), z: z3(p[1]), y: z3(getGroundHeight(p[0], p[1])), rotY: z3(fMO.rot), hoops: 5, zone: 'Z9' });
        note('Z9', 'decor');
      }
      // 화단 3기 (건물 서·동·남측)
      for (const [u, v, rot, w, d] of [[-16.2, 2.0, 0.1, 3.4, 1.2], [16.4, 4.0, -0.1, 3.4, 1.2], [-4.0, 16.2, 0.0, 4.0, 1.1]]) {
        const p = fMO.uv(u, v);
        addBed('Z9', p[0], p[1], fMO.rot + rot, w, d);
      }
      const maskMO = (rnd) => { const a = rnd() * 6.283, rr = 15 + rnd() * 10; return fMO.uv(Math.cos(a) * rr * 1.1, Math.sin(a) * rr * 0.8); };
      scatterModel('flowers', 'flowers', gFlowers, 'Z9', MIX_FLOWER, 29, 320, maskMO, rand, { minField: 8.0, spacing: 0.9, scales: { flower_a: [1.0, 1.7], flower_b: [1.0, 1.7], flower_c: [1.0, 1.6], flower_d: [1.0, 1.7] } });
      scatterModel('shrubs', 'shrubs', gShrubs, 'Z9', MIX_SHRUB, 10, 180, maskMO, rand, { minField: 8.0, spacing: 1.5, scales: { shrub_a: [0.8, 1.3], shrub_b: [1.4, 2.2], fern: [1.1, 1.8], shrub_c: [0.9, 1.5], shrub_d: [0.9, 1.5] } });
      scatterModel('grass', 'grass', gGrass, 'Z9', MIX_GRASS, 20, 220, maskMO, rand, { minField: 8.0, spacing: 0.75, scales: { grass_a: [0.9, 1.5], grass_b: [1.0, 1.8] } });
      let tn = 0;
      for (let t = 0; t < 140 && tn < 6; t++) { const a = rand() * 6.283, rr = 17 + rand() * 11; const p = fMO.uv(Math.cos(a) * rr * 1.1, Math.sin(a) * rr * 0.8); if (addTree('Z9', p[0], p[1], 'random', rand, { minField: 8.5 })) tn++; }
    }
    // ② 유리 온실 1(선유도 컨서버토리) 주변 — 남서 포털 앞 파르테르 화단 4기·화분·벤치·조명·안내판
    //    v3.7.1: 확장(12.8×26.0)으로 건물 밖으로 밀려난 화단·벤치·화분은 포털 앞 광장과 남서 잔디 쪽으로 재배치
    {
      for (const [u, v, rot, w, d] of [[0.4, -14.9, 0.0, 3.6, 1.5], [5.8, -14.9, 0.0, 3.6, 1.5], [0.4, -17.6, 0.0, 3.6, 1.5], [5.8, -17.6, 0.0, 3.6, 1.5]]) {
        const p = fGH.uv(u, v);
        addBed('Z9', p[0], p[1], gh0.rot + rot, w, d);
      }
      for (let k = 0; k < 6; k++) {
        const p = fGH.uv(k % 2 ? 7.4 : -1.6, -13.9 - Math.floor(k / 2) * 2.0);
        addPotted('Z9', p[0], p[1], k % 2 ? 'potted_a' : 'pot_clay', 1.25);
      }
      const maskGH = (rnd) => {
        const a = rnd() * 6.283, rx = 9.0 + rnd() * 6.5, rv = 14.4 + rnd() * 7.5;
        const u = Math.cos(a) * rx, v = Math.sin(a) * rv;
        if (v < -13.4 && u > -10.5 && u < 11.5) return null;      // 남서 포털 앞마당(파르테르·진입축)은 열어 둔다
        return fGH.uv(u, v);
      };
      scatterModel('flowers', 'flowers', gFlowers, 'Z9', MIX_FLOWER, 22, 280, maskGH, rand, { minField: 8.0, spacing: 0.9, scales: { flower_a: [1.0, 1.7], flower_b: [1.0, 1.7], flower_c: [1.0, 1.6], flower_d: [1.0, 1.7], dandelion: [1.2, 1.9] } });
      scatterModel('shrubs', 'shrubs', gShrubs, 'Z9', MIX_SHRUB, 8, 160, maskGH, rand, { minField: 8.0, spacing: 1.5, scales: { shrub_a: [0.8, 1.3], shrub_b: [1.4, 2.2], fern: [1.1, 1.8], shrub_c: [0.9, 1.5], shrub_d: [0.9, 1.5] } });
      addBench('Z9', ...fGH.uv(-1.9, -14.2), gh0.rot, 'greenhouse');
      addBench('Z9', ...fGH.uv(8.1, -14.2), gh0.rot + Math.PI, 'greenhouse');
      addLamp('Z9', ...fGH.uv(-2.0, -12.6), {});
      addSign('Z9', ...fGH.uv(8.4, -12.6), gh0.rot, '유리 온실 · 선유도 컨서버토리', 'Seonyudo Conservatory · Glasshouse');
      scatterTrees('Z9', 6, 120, maskGH, 'random', rand, { minField: 8.5 });
    }
    // ③ 양화대교 성토 사면 녹화 — 낮은 관목·초본·작은 나무(시야 안 가리게 frac 0.05~0.42)
    {
      const fillMask = (rnd) => [-40 + rnd() * 300, -10 + rnd() * 250];
      let sn = 0;
      for (let t = 0; t < 900 && sn < 60; t++) {
        const p = fillMask(rand); const x = p[0], z = p[1];
        const land = landOK(x, z, 6.5); if (!land) continue;
        const fr = fillFrac(x, z); if (fr < 0.03 || fr > 0.95) continue;
        if (land.groundY > 20.8) continue;
        const m = MIX_SHRUB[Math.floor(rand() * MIX_SHRUB.length)];
        if (addModelItem('shrubs', 'shrubs', gShrubs, 'Z9', m, x, z, rand, { allowFill: true, maxFill: 0.95, maxGround: 20.8, minField: 6.5, trailGap: 0.7, spacing: 1.7, scaleMin: 0.75, scaleMax: 1.25, footMargin: 0.8 })) sn++;
      }
      let gn = 0;
      for (let t = 0; t < 900 && gn < 86; t++) {
        const p = fillMask(rand); const x = p[0], z = p[1];
        const m = MIX_GRASS[Math.floor(rand() * MIX_GRASS.length)];
        if (addModelItem('grass', 'grass', gGrass, 'Z9', m, x, z, rand, { allowFill: true, maxFill: 0.95, maxGround: 20.8, minField: 6.5, trailGap: 0.55, spacing: 0.85, scaleMin: 0.85, scaleMax: 1.5, footMargin: 0.7 })) gn++;
      }
      let fn = 0;
      for (let t = 0; t < 600 && fn < 24; t++) {
        const p = fillMask(rand); const x = p[0], z = p[1];
        const m = MIX_FLOWER[Math.floor(rand() * MIX_FLOWER.length)];
        if (addModelItem('flowers', 'flowers', gFlowers, 'Z9', m, x, z, rand, { allowFill: true, maxFill: 0.8, maxGround: 19.5, minField: 6.5, trailGap: 0.6, spacing: 1.1, scaleMin: 0.9, scaleMax: 1.5, footMargin: 0.8 })) fn++;
      }
      // 작은 나무 — 낮은 사면(frac ≤ 0.42 · 지반 ≤ 18.2)에만. 도로 덱·검문소·차도 침범 금지.
      let tn = 0;
      for (let t = 0; t < 700 && tn < 18; t++) {
        const p = fillMask(rand); const x = p[0], z = p[1];
        if (addTree('Z9', x, z, rand() < 0.4 ? 'pine' : 'maple', rand, { allowFill: true, maxFill: 0.42, maxGround: 18.2, minField: 8.5, scale: 0.72, spacing: 4.6, footMargin: 2.5 })) tn++;
      }
    }
    // ④ 조류전망대 — 갈대숲·초본·망원경·안내판·데크 마감 주변
    {
      const bh = LB.birdHide;
      const bhFilter = (ex, ez) => Math.hypot(ex - 294.4, ez - 111.6) < 46 && ex > 218;
      const maskBH = (rnd) => {
        const p = shorePoint(rnd, 5.3, 22.0, bhFilter);
        if (p) return p;
        const a = rnd() * 6.283, rr = 6.5 + rnd() * 16;
        return [bh.center[0] + Math.cos(a) * rr * 0.85, bh.center[1] + Math.sin(a) * rr];
      };
      let rn = 0;
      for (let t = 0; t < 1400 && rn < 112; t++) {
        const p = shorePoint(rand, 5.3, 24.0, bhFilter);
        if (p && addReed('Z9', p[0], p[1], rand, { minField: 5.3, trailGap: 0.65, hMin: 1.15, hMax: 2.3, spacing: 0.92 })) rn++;
      }
      scatterModel('grass', 'grass', gGrass, 'Z9', MIX_GRASS, 44, 480, maskBH, rand, { minField: 5.6, trailGap: 0.55, spacing: 0.8, scales: { grass_a: [1.0, 1.8], grass_b: [1.1, 2.0], grass_c: [1.1, 2.0] } });
      scatterModel('flowers', 'flowers', gFlowers, 'Z9', MIX_FLOWER, 16, 240, maskBH, rand, { minField: 5.8, trailGap: 0.55, spacing: 1.0, scales: { flower_a: [1.0, 1.6], flower_b: [1.0, 1.7], flower_d: [1.0, 1.7], dandelion: [1.2, 1.9] } });
      scatterModel('shrubs', 'shrubs', gShrubs, 'Z9', MIX_SHRUB, 14, 220, maskBH, rand, { minField: 5.8, trailGap: 0.65, spacing: 1.5, scales: { fern: [1.1, 1.8], shrub_c: [0.9, 1.5], shrub_d: [0.9, 1.5], nettle: [0.8, 1.4], weed: [0.7, 1.2] } });
      scatterModel('rocks', 'rocks', gRocks, 'Z9', ['boulder', 'rock_moss', 'rock_b'], 10, 140, maskBH, rand, { minField: 5.6, trailGap: 0.9, spacing: 2.4, scaleMin: 1.1, scaleMax: 2.3 });
      // 망원경 2기 — 조류관찰대 데크 위 (데크 상면 y 0.70)
      const dkY = bh.deckY;
      for (const lu of [-2.4, 2.2]) {
        const p = fBH.uv(lu, 0.3);
        out.binoculars.push({ id: nid('z37binoc_'), x: z3(p[0]), z: z3(p[1]), y: z3(dkY + 0.02), rotY: z3(bh.rot + (lu < 0 ? 0.5 : -0.5)), pedestalH: 0.95, zone: 'Z9' });
        note('Z9', 'decor');
      }
      addBench('Z9', ...fBH.uv(0.0, -1.6), bh.rot + Math.PI, 'birdhide', { y: dkY + 0.02 });
      addSign('Z9', 287.2, 119.6, 2.35, '조류전망대 · 망원경', 'Bird Observatory · Tidal Flat & Migratory Birds');
      addLamp('Z9', 283.0, 105.0, {});
      addLamp('Z9', 271.0, 130.0, {});
      scatterTrees('Z9', 10, 220, maskBH, 'random', rand, { minField: 8.5 });
      // 동단 검문소 뒤 능선 숲 (양화대교 동쪽 사면 위)
      let en = 0;
      for (let t = 0; t < 260 && en < 12; t++) {
        const x = 225 + rand() * 75, z = 135 + rand() * 80;
        if (addTree('Z9', x, z, 'random', rand, { minField: 8.5 })) en++;
      }
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 전 구역 공통 밀도 — 남은 빈 땅에 교목·관목·들꽃·초본을 고르게 채운다
  // ═══════════════════════════════════════════════════════════════════════════
  {
    const rand = mulberry32(Z37.seed + 1234);
    const openKeepOut = (x, z) => {
      // 잔디마당 중심 · 선유마당 중심 · 계류 회랑 · 주요 광장은 열어 둔다
      if (x > 111 && x < 144 && z > 84 && z < 124) return true;                       // 잔디마당 중앙 잔디
      const uvM = fMad.inv(x, z); if (Math.abs(uvM[0]) < 14.5 && Math.abs(uvM[1]) < 11.5) return true;
      if (streamClear(x, z) < 4.2) return true;
      // 서단 습초지 중심부는 초지로 유지(교목은 가장자리에만)
      if (x < -240 && z > -190 && z < -30) return true;
      // 원형극장·교실 원 내부
      for (const c of circs) if (Math.hypot(x - c.x, z - c.z) < c.r + 2.0) return true;
      return false;
    };
    const bbox = ctx.islandBBox || [-360, -216, 305, 225];
    const globalTreeMask = (rnd) => {
      const x = bbox[0] + rnd() * (bbox[2] - bbox[0]), z = bbox[1] + rnd() * (bbox[3] - bbox[1]);
      if (openKeepOut(x, z)) return null;
      return [x, z];
    };
    // 남은 빈 땅 교목 — 총 교목(기존 81 + 3.7)이 ~430~480 수준이 될 때까지
    let tn = 0;
    for (let t = 0; t < 5200 && tn < 150; t++) {
      const p = globalTreeMask(rand); if (!p) continue;
      if (addTree('Z' + (1 + (Math.floor(rand() * 9))), p[0], p[1], 'random', rand, { minField: 8.0, spacing: 5.0 })) tn++;
    }
    // 남은 빈 땅 관목(밑층) — 숲 아래·가장자리
    let sn = 0;
    for (let t = 0; t < 2600 && sn < 90; t++) {
      const p = globalTreeMask(rand); if (!p) continue;
      const x = p[0] + (rand() - 0.5) * 4, z = p[1] + (rand() - 0.5) * 4;
      const m = MIX_SHRUB[Math.floor(rand() * MIX_SHRUB.length)];
      if (addModelItem('shrubs', 'shrubs', gShrubs, 'Z' + (1 + Math.floor(rand() * 9)), m, x, z, rand, { minField: 7.2, trailGap: 0.7, spacing: 1.6, scaleMin: 0.8, scaleMax: 1.35 })) sn++;
    }
    // 남은 빈 땅 초본·들꽃 (초지 결)
    let gn = 0;
    for (let t = 0; t < 2200 && gn < 112; t++) {
      const p = globalTreeMask(rand); if (!p) continue;
      const m = MIX_GRASS[Math.floor(rand() * MIX_GRASS.length)];
      if (addModelItem('grass', 'grass', gGrass, 'Z' + (1 + Math.floor(rand() * 9)), m, p[0], p[1], rand, { minField: 6.5, trailGap: 0.5, spacing: 0.8, scaleMin: 0.85, scaleMax: 1.6 })) gn++;
    }
    let fn = 0;
    for (let t = 0; t < 1400 && fn < 72; t++) {
      const p = globalTreeMask(rand); if (!p) continue;
      const m = MIX_FLOWER[Math.floor(rand() * MIX_FLOWER.length)];
      if (addModelItem('flowers', 'flowers', gFlowers, 'Z' + (1 + Math.floor(rand() * 9)), m, p[0], p[1], rand, { minField: 6.5, trailGap: 0.5, spacing: 0.95, scaleMin: 0.9, scaleMax: 1.6 })) fn++;
    }
    // 남은 빈 땅 자연석
    let rn = 0;
    for (let t = 0; t < 500 && rn < 18; t++) {
      const p = globalTreeMask(rand); if (!p) continue;
      const m = ['rock_b', 'rock_moss', 'boulder', 'rock_b'][Math.floor(rand() * 4)];
      if (addModelItem('rocks', 'rocks', gRocks, 'Z' + (1 + Math.floor(rand() * 9)), m, p[0], p[1], rand, { minField: 6.5, trailGap: 0.9, spacing: 2.6, scaleMin: 0.8, scaleMax: 1.9 })) rn++;
    }
  }

  // ── 요약 · 반환 ────────────────────────────────────────────────────────────
  const counts = {
    trees: out.trees.length, willows: out.willows.length, reeds: out.reeds.length, shrubs: out.shrubs.length,
    grass: out.grass.length, flowers: out.flowers.length, rocks: out.rocks.length, aquatics: out.aquatics.length,
    pads: Object.keys(stats).reduce((a, k) => a + stats[k].pads, 0), ivy: out.ivy.length, vines: out.vines.length, benches: out.benches.length, lamps: out.lamps.length,
    signs: out.signs.length, bins: out.bins.length, parasols: out.parasols.length, tables: out.tables.length,
    potted: out.potted.length, decks: out.decks.length, stoneLanterns: out.stoneLanterns.length,
    bikeRacks: out.bikeRacks.length, binoculars: out.binoculars.length, beds: out.beds.length, decals: out.decals.length,
    stepping: steppingStones.length,
  };
  out.counts = counts;
  out.seed = Z37.seed;
  out.stream.bridge = streamBridge;
  return out;
}

// 검증용 요약 (__SY_ZONES37 · verify_stage3_7_zones.py)
export function buildZones37Summary(Z) {
  if (!Z) return null;
  const c = Z.counts || {};
  return {
    seed: Z.seed, zones: Z37.zoneIds, zoneNames: Z37.zoneNames,
    counts: Object.assign({}, c),
    stats: Z.stats,
    stream: {
      id: Z.stream.id, name: Z.stream.name, length: z2(Z.stream.length), stations: Z.stream.stations.length,
      minHw: Z.stream.minHw, maxHw: Z.stream.maxHw,
      cps: Z.stream.cps, pools: Z.stream.pools, bridge: Z.stream.bridge, stepping: Z.stream.stepping,
      stationsRun: Z.stream.stations.map((s) => [s.x, s.z, s.hw, s.groundY, s.waterY]),
    },
    decks: Z.decks.map((d) => ({ id: d.id, x: d.cx, z: d.cz, rot: d.rot, w: d.w, d: d.d, topY: d.topY, zone: d.zone })),
    parasols: Z.parasols.length, tables: Z.tables.length, potted: Z.potted.length, bins: Z.bins.length,
    bikeRacks: Z.bikeRacks.length, stoneLanterns: Z.stoneLanterns.length, binoculars: Z.binoculars.length,
    beds: Z.beds.map((b) => ({ id: b.id, x: b.cx, z: b.cz, w: b.w, d: b.d, zone: b.zone })),
    decals: Z.decals.map((d) => ({ id: d.id, kind: d.kind, x: d.cx, z: d.cz, rx: d.rx, rz: d.rz, zone: d.zone })),
    dropped: (Z._dropped || []).slice(),
  };
}
