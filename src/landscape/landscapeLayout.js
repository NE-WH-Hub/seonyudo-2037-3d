// 선유도 v2 — 3단계 조경·식생·소품 순수 배치 레이아웃 (Three.js 의존 0)
// · 시드 고정 PRNG → 빌더(src/landscape/*.js)와 검증 스크립트가 동일 결과를 공유.
// · 모든 배치 오브젝트는 getGroundHeight(x,z) 에 정확히 착지(부유 0), 건물·수역 제외.
// · 지반 A(선유도) 외곽 폴리곤은 grounds.json(configureGrounds)에서 파생.

import { ANCHORS } from '../config/anchors.js';
import { yFromEL, OBSERVATORY_DECK_EL, WATER_Y } from '../config/datum.js';
import { getGroundHeight, getZoneAt, getFieldAt, getGroundDef, ZONE_RIVER, getBridgeFillInfo } from '../terrain/heightQuery.js';
import { buildObservatoryLayout, buildYanghwaLayout } from '../bridges/bridgeGeometry.js';
import { buildTrailsLayout, applyTrailClearance, buildTrailsSummary, NORTH_PIER, buildNorthPierLayout } from './trailsLayout.js';
import { buildZones37Layout, buildZones37Summary, Z37 } from './zones37Layout.js';

// ── 시드 PRNG (mulberry32) ───────────────────────────────────────────────────
function lsMulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function lsSample(x, z) {
  const zone = getZoneAt(x, z);
  if (zone === ZONE_RIVER) return { zone, inRiver: true, groundY: WATER_Y, field: 0 };
  return { zone, inRiver: false, groundY: getGroundHeight(x, z), field: getFieldAt(x, z, zone) };
}

// 양화대교 교차부 성토 둔덕 정상(도로 덱 아래 · 지반 y ≥ 14.0) — 식생·바위가 도로 상판을 뚫지 않도록 배치 후 제외
function lsOnBridgeFillCrest(x, z) {
  if (getZoneAt(x, z) !== 'A_seonyudo') return false;
  if (getBridgeFillInfo(x, z).frac < 0.5) return false;
  return getGroundHeight(x, z) >= 14.0;
}

function lsInFrame(frame, x, z) {
  const dx = x - frame.center[0], dz = z - frame.center[1];
  return [dx * frame.cos - dz * frame.sin, dx * frame.sin + dz * frame.cos];
}

function lsFrame(center, rot) {
  const c = Math.cos(rot), s = Math.sin(rot);
  return {
    center, rot, cos: c, sin: s,
    uv: (u, v) => [center[0] + u * c + v * s, center[1] - u * s + v * c],
  };
}

// ── v3.7.3: 기본 조경 PRNG(seed 20371230) 스트림 보존용 레거시 제외 원 ─────────
//  원형공간 4개가 평탄면 안쪽으로 이동(anchors.js)하면서 lsExclusions 의 제외 원을 새 좌표로 바꾸면 교목·관목·바위
//  추출 순서가 달라져 공원 전역의 기존 배치가 흔들린다. 그래서 제외 원은 v3.7.2 좌표(r+1.6) 그대로 두어 스트림을 보존하고,
//  새 원형공간 자리(r+1.6)에 걸린 교목·관목·바위만 배치 후 결정론적으로 비킨다(lsClearOfCircularSpaces · 공유 PRNG 미소비).
const LEGACY_CIRCLE_EXCLUSIONS = [
  { x: -125.0, z: -12.0, r: 12.5 + 1.6 },
  { x: -97.0, z: -4.0, r: 11.0 + 1.6 },
  { x: -121.0, z: 12.0, r: 9.5 + 1.6 },
  { x: -94.0, z: 20.0, r: 8.5 + 1.6 },
];

// ── 제외 구역: 건물·정원·광장 footprint (rect: 로컬 u,v 반폭 / circle: 반경) ─────
function lsExclusions(L) {
  const rects = [];
  const circles = [];
  const addRect = (frame, w, l, margin) => rects.push({ frame, hu: w / 2 + margin, hv: l / 2 + margin });
  const S3 = ANCHORS.stage3;
  const IS = ANCHORS.island;
  addRect(L.storyHall.frame, S3.storyHall.apron.u1 - S3.storyHall.apron.u0, S3.storyHall.apron.v1 - S3.storyHall.apron.v0, 1.5);
  // apron 은 비대칭 → 중심 보정
  rects[rects.length - 1].frame = lsFrame(
    [(L.storyHall.frame.center[0] + ((S3.storyHall.apron.u0 + S3.storyHall.apron.u1) / 2) * L.storyHall.frame.cos + ((S3.storyHall.apron.v0 + S3.storyHall.apron.v1) / 2) * L.storyHall.frame.sin),
      (L.storyHall.frame.center[1] - ((S3.storyHall.apron.u0 + S3.storyHall.apron.u1) / 2) * L.storyHall.frame.sin + ((S3.storyHall.apron.v0 + S3.storyHall.apron.v1) / 2) * L.storyHall.frame.cos)],
    L.storyHall.frame.rot,
  );
  addRect(L.greenPillars.frame, L.greenPillars.size[0], L.greenPillars.size[1], 1.6);
  addRect(L.seonyujeong.frame, L.seonyujeong.size[0], L.seonyujeong.size[1], 1.6);
  addRect(L.managementOffice.frame, L.managementOffice.size[0], L.managementOffice.size[1], 2.2);
  addRect(L.checkpoint.frame, L.checkpoint.size[0], L.checkpoint.size[1], 1.8);
  addRect(L.timeGarden.frame, L.timeGarden.size[0], L.timeGarden.size[1], 2.0);
  addRect(L.waterPurification.frame, L.waterPurification.size[0], L.waterPurification.size[1], 1.8);
  for (const g of L.waterPurification.greenhouses) addRect(g.frame, g.size[0], g.size[1], 1.8);
  // v3.9: 유리 온실 2 삭제 — 교목·관목·바위 배치 PRNG 열을 v3.8.2 와 1:1 로 보존하기 위해 삭제된 온실 2 자리의 제외 사각형만 그대로 둔다
  // v3.7.1: 온실 1 확장(12.8×26)과 무관하게 삭제된 온실 2는 당시 크기(8×22) 그대로 — PRNG 열 보존
  for (const g of (IS.greenhouses.removed || [])) addRect(lsFrame(g.center.slice(), g.rot), (g.size && g.size[0]) || 8.0, (g.size && g.size[1]) || 22.0, 1.8);
  addRect(L.cafeteria.frame, L.cafeteria.size[0], L.cafeteria.size[1], 2.0);
  addRect(L.restroom.frame, L.restroom.size[0], L.restroom.size[1], 1.8);
  addRect(L.birdHide.frame, L.birdHide.size[0], L.birdHide.size[1], 1.2);
  const madang = IS.seonyuMadang;
  addRect(lsFrame(madang.center.slice(), madang.rot), madang.size[0], madang.size[1], 1.5);
  const ob = buildObservatoryLayout();
  addRect(lsFrame(ob.meta.center.slice(), ob.meta.rot), ob.meta.length, ob.meta.width, 2.2);
  // v3.8: 정문 고가 램프는 제거됐지만, 배치 PRNG 순서(교목·관목·바위·갈대 위치)를 그대로 보존하기 위해
  //      기존 램프 회랑 제외 원 5기(중심·반지름 동일)는 그대로 둔다 (서·중앙 구역 조경 불변).
  const legacyGateCorridor = [[239.768, 111.051], [226.299, 115.34], [212.906, 119.874], [199.229, 123.426], [186.583, 123.793]];
  for (const c of legacyGateCorridor) circles.push({ x: c[0], z: c[1], r: 3.0 / 2 + 2.4 });
  // v3.9: 정문 차도(gateRoad) + 도보(gateWalk) 회랑 — PRNG 순서를 바꾸지 않기 위해
  //      lsExcluded(ex) 에는 넣지 않고, 배치 후 lsClearOfObservatory 에서 침범 교목만 재배치한다.
  const yb = buildYanghwaLayout();
  const gr = yb.gateRoad, gw = yb.gateWalk;
  const gateRoadClear = {
    halfExtra: 1.2,
    pts: gr.pts.filter((_, i) => i % 2 === 0 || i === gr.pts.length - 1).map((p) => ({ x: p.x, z: p.z, hw: p.hw })),
    walkExtra: 1.0,
    walkPts: gw.pts.filter((_, i) => i % 4 === 0 || i === gw.pts.length - 1).map((p) => ({ x: p.x, z: p.z })),
    walkHalf: gw.halfWidth,
    rects: [],
  };
  for (const c of LEGACY_CIRCLE_EXCLUSIONS) circles.push({ x: c.x, z: c.z, r: c.r });
  for (const b of L.circularBasins.basins) circles.push({ x: b.center[0], z: b.center[1], r: b.radius + 1.4 });
  // 전망대 하강로(경사로·계단) · 원형 수조 여유 — 교목 배치 후 재배치 검사(lsClearOfObservatory) 전용.
  // 기존 trees/shrubs/rocks 배치의 PRNG 열을 바꾸지 않기 위해 위 rects·circles 에는 넣지 않는다.
  // v3.7.1: 확장 온실(선유도 컨서버토리) 주변 비움 — 온실 OBB + 남서 포털 앞마당(파르테르·진입축) 밖으로 교목 수관을 비킨다.
  //  기존 rects/circles 를 그대로 둬서 교목 PRNG 열은 보존하고, 배치 후 결정론적 재배치만 수행한다.
  const ghC = L.waterPurification.greenhouses[0];
  const cons = ghC ? {
    cx: ghC.center[0], cz: ghC.center[1], cos: Math.cos(ghC.rot), sin: Math.sin(ghC.rot),
    hu: ghC.size[0] / 2, hv: ghC.size[1] / 2,
    fore: { u0: -9.0, u1: 10.0, v0: -20.0, v1: -13.0 },
  } : null;
  const obsClear = {
    rampHalf: ob.ramp.width / 2,
    rampPts: ob.ramp.pts.map((p) => ({ x: p.x, z: p.z })),
    landing: ob.ramp.end.slice(),
    stairHalf: ob.stair.width / 2,
    stair: [ob.stair.top.slice(), ob.stair.foot.slice()],
    basins: L.circularBasins.basins.map((b) => ({ x: b.center[0], z: b.center[1], r: b.radius })),
    cons,
  };
  return { rects, circles, obsClear, gateRoadClear };
}

// ── 전망대 경사로·계단·원형 수조 여유 ────────────────────────────────────────
// 수관이 경사로·계단·원형 수조를 침범하는 교목만 원위치 근처의 유효 위치로 재배치한다.
// 공유 PRNG(rand)를 소비하지 않으므로 나머지 교목·관목·바위 배치는 그대로 유지된다.
function lsObsClearance(ex, x, z) {
  const oc = ex.obsClear;
  let dRamp = Infinity;
  for (const p of oc.rampPts) { const d = Math.hypot(x - p.x, z - p.z); if (d < dRamp) dRamp = d; }
  dRamp -= oc.rampHalf;
  let dStair = Infinity;
  for (let k = 0; k <= 12; k++) {
    const t = k / 12;
    const sx = oc.stair[0][0] + (oc.stair[1][0] - oc.stair[0][0]) * t;
    const sz = oc.stair[0][1] + (oc.stair[1][1] - oc.stair[0][1]) * t;
    const d = Math.hypot(x - sx, z - sz);
    if (d < dStair) dStair = d;
  }
  dStair -= oc.stairHalf;
  let dBasin = Infinity;
  for (const b of oc.basins) { const d = Math.hypot(x - b.x, z - b.z) - b.r; if (d < dBasin) dBasin = d; }
  // v3.9: 정문 차도(가변 폭 출구 포함)+연석·에이프런과 도보 회랑까지의 여유 (원 안이면 음수/0)
  const gc = ex.gateRoadClear;
  let dRoad = Infinity;
  for (const p of gc.pts) { const d = Math.hypot(x - p.x, z - p.z) - (p.hw + gc.halfExtra); if (d < dRoad) dRoad = d; }
  for (const p of gc.walkPts) { const d = Math.hypot(x - p.x, z - p.z) - (gc.walkHalf + gc.walkExtra); if (d < dRoad) dRoad = d; }
  for (const rc of gc.rects) {
    const dx = Math.max(rc.x0 - x, 0, x - rc.x1), dz = Math.max(rc.z0 - z, 0, z - rc.z1);
    const d = Math.hypot(dx, dz);
    if (d < dRoad) dRoad = d;
  }
  // v3.7.1: 확장 온실 OBB + 남서 포털 앞마당(파르테르) 이격 (음수 = 안쪽)
  let dCons = Infinity;
  if (oc.cons) {
    const cs = oc.cons;
    const dx0 = x - cs.cx, dz0 = z - cs.cz;
    const uu = dx0 * cs.cos - dz0 * cs.sin, vv = dx0 * cs.sin + dz0 * cs.cos;
    const dObb = Math.max(Math.abs(uu) - cs.hu, Math.abs(vv) - cs.hv);
    const f = cs.fore;
    const insideF = uu >= f.u0 && uu <= f.u1 && vv >= f.v0 && vv <= f.v1;
    const dFore = insideF
      ? -Math.min(uu - f.u0, f.u1 - uu, vv - f.v0, f.v1 - vv)
      : Math.hypot(Math.max(f.u0 - uu, 0, uu - f.u1), Math.max(f.v0 - vv, 0, vv - f.v1));
    dCons = Math.min(dObb, dFore);
  }
  return { dRamp, dStair, dBasin, dRoad, dCons };
}

function lsCanopyReach(t) { return t.crownR * (t.type === 'pine' ? 1.1 : 1.45); }

function lsClearOfObservatory(trees, ex, shrubs, rocks) {
  const moved = [];
  const valid = (t, x, z) => {
    const s = lsSample(x, z);
    if (s.inRiver || s.zone !== 'A_seonyudo' || s.field < 7.0) return null;
    if (lsExcluded(ex, x, z)) return null;
    const reach = lsCanopyReach(t);
    const c = lsObsClearance(ex, x, z);
    const margin = Math.min(c.dRamp, c.dStair, c.dBasin, c.dRoad, c.dCons) - (reach + 2.5); // 재배치 위치는 수관 도달 + 2.5 m 여유 (기존 위반 판정 1.0/0.5 m 보다 훨씬 바깥)
    if (margin < 0) return null;
    let dTree = Infinity;
    for (const o of trees) { if (o === t) continue; const d = Math.hypot(o.x - x, o.z - z); if (d < dTree) dTree = d; }
    if (dTree < 5.0) return null;
    for (const sh of shrubs) if (Math.hypot(sh.x - x, sh.z - z) < 2.4) return null;
    for (const rk of rocks) if (Math.hypot(rk.x - x, rk.z - z) < 3.0) return null;
    return { s, margin: Math.min(margin, dTree - 5.0) };
  };
  for (const t of trees) {
    const reach = lsCanopyReach(t);
    const c = lsObsClearance(ex, t.x, t.z);
    if (c.dRamp >= reach + 1.0 && c.dStair >= reach + 1.0 && c.dBasin >= reach + 0.5 && c.dRoad >= reach + 1.0 && c.dCons >= reach + 1.0) continue;
    // 원위치에서 가장 가까운 반지름(0.5 m 간격·36방위, 최대 24 m)부터 — 같은 반지름에서는 여유(margin)가 가장 큰 자리
    let best = null;
    for (let r = 3.0; r <= 24.0 + 1e-9 && !best; r += 0.5) {
      for (let a = 0; a < 36; a++) {
        const ang = (a / 36) * Math.PI * 2;
        const x = t.x + Math.cos(ang) * r, z = t.z + Math.sin(ang) * r;
        const v = valid(t, x, z);
        if (v && (!best || v.margin > best.margin + 1e-9)) best = { x, z, r, ...v };
      }
    }
    if (!best) continue;
    moved.push({ id: t.id, type: t.type, from: [+t.x.toFixed(3), +t.z.toFixed(3)], to: [+best.x.toFixed(3), +best.z.toFixed(3)], radius: best.r });
    t.x = best.x; t.z = best.z;
    t.groundY = best.s.groundY; t.baseY = best.s.groundY - 0.35; t.field = best.s.field;
  }
  return moved;
}

function lsExcluded(ex, x, z) {
  for (const r of ex.rects) {
    const uv = lsInFrame(r.frame, x, z);
    if (Math.abs(uv[0]) <= r.hu && Math.abs(uv[1]) <= r.hv) return true;
  }
  for (const c of ex.circles) {
    if (Math.hypot(x - c.x, z - c.z) <= c.r) return true;
  }
  return false;
}

// ── v3.7.3: 새 원형공간 자리 비우기 ──────────────────────────────────────────
//  LEGACY_CIRCLE_EXCLUSIONS 로 기본 배치(PRNG 스트림)를 그대로 둔 채, 새 원형공간 4곳의 원주(r+1.6)에
//  걸린 교목·관목·바위만 가까운 유효 자리로 결정론적으로 비킨다(공유 PRNG 미소비 · 개수 불변).
function lsInExRects(ex, x, z) {
  for (const r of ex.rects) {
    const uv = lsInFrame(r.frame, x, z);
    if (Math.abs(uv[0]) <= r.hu && Math.abs(uv[1]) <= r.hv) return true;
  }
  return false;
}

function lsCircleClearAt(circs, x, z) {
  let m = Infinity;
  for (const c of circs) { const d = Math.hypot(x - c.x, z - c.z) - c.r; if (d < m) m = d; }
  return m;
}

function lsClearOfCircularSpaces(trees, shrubs, rocks, trails, L, ex) {
  const circs = L.circularSpaces.items.map((c) => ({ x: c.center[0], z: c.center[1], r: c.radius + 1.6 }));
  const trailGapAt = (x, z) => {
    let best = Infinity;
    for (const t of trails) {
      for (const st of t.stations) { const d = Math.hypot(x - st.x, z - st.z) - t.hw; if (d < best) best = d; }
    }
    return best;
  };
  const moved = [];
  const relocate = (item, kind) => {
    const padT = kind === 'trees' ? 0.9 : 0.6;                 // 산책로 회랑 여유(applyTrailClearance 와 같은 pad)
    const minD = kind === 'trees' ? 5.0 : (kind === 'shrubs' ? 2.4 : 3.0);
    const peers = kind === 'trees' ? trees : (kind === 'shrubs' ? shrubs : rocks);
    const valid = (x, z) => {
      const s = lsSample(x, z);
      if (s.inRiver || s.zone !== 'A_seonyudo' || s.field < 7.0) return null;
      if (lsInExRects(ex, x, z)) return null;
      const mCirc = lsCircleClearAt(circs, x, z);
      if (mCirc < 0) return null;
      const mTrail = trailGapAt(x, z) - padT;
      if (mTrail < 0) return null;
      for (const o of peers) { if (o !== item && Math.hypot(o.x - x, o.z - z) < minD) return null; }
      for (const o of shrubs) if (kind !== 'shrubs' && Math.hypot(o.x - x, o.z - z) < 2.4) return null;
      for (const o of rocks) if (kind !== 'rocks' && Math.hypot(o.x - x, o.z - z) < 3.0) return null;
      return { s, margin: Math.min(mCirc, mTrail) };
    };
    let best = null;
    for (let r = 2.0; r <= 30.0 + 1e-9 && !best; r += 0.5) {
      for (let a = 0; a < 36; a++) {
        const ang = (a / 36) * Math.PI * 2;
        const x = item.x + Math.cos(ang) * r, z = item.z + Math.sin(ang) * r;
        const v = valid(x, z);
        if (v && (!best || v.margin > best.margin + 1e-9)) best = { x, z, r, ...v };
      }
    }
    if (!best) return false;
    moved.push({ id: item.id, type: item.type || item.model, kind, by: 'circle', from: [+item.x.toFixed(3), +item.z.toFixed(3)], to: [+best.x.toFixed(3), +best.z.toFixed(3)], radius: best.r });
    item.x = best.x; item.z = best.z;
    item.groundY = best.s.groundY;
    if (item.baseY !== undefined) item.baseY = best.s.groundY - 0.35;
    if (item.y !== undefined) item.y = best.s.groundY;
    return true;
  };
  for (const t of trees) if (lsCircleClearAt(circs, t.x, t.z) < 0) relocate(t, 'trees');
  for (const s of shrubs) if (lsCircleClearAt(circs, s.x, s.z) < 0) relocate(s, 'shrubs');
  for (const rk of rocks) if (lsCircleClearAt(circs, rk.x, rk.z) < 0) relocate(rk, 'rocks');
  return moved;
}

// ── 섬 외곽 폴리곤 헬퍼 ──────────────────────────────────────────────────────
function lsIslandRing() {
  const def = getGroundDef('A_seonyudo');
  return def ? def.pts : [];
}

function lsShorePoint(ring, idx, inwardDist) {
  const n = ring.length;
  const p = ring[(idx % n + n) % n];
  const prev = ring[(idx - 1 + n) % n], next = ring[(idx + 1) % n];
  let tx = next[0] - prev[0], tz = next[1] - prev[1];
  const tl = Math.hypot(tx, tz) || 1;
  tx /= tl; tz /= tl;
  // 후보 법선 2개 중 지반 A 내부로 들어가는 쪽을 안쪽 법선으로
  let nx = -tz, nz = tx;
  const a = lsSample(p[0] + nx * 3, p[1] + nz * 3);
  if (!(a.zone === 'A_seonyudo')) { nx = -nx; nz = -nz; }
  const out = lsSample(p[0] - nx * 3, p[1] - nz * 3);
  return {
    edge: p.slice(), inward: [nx, nz], outward: [-nx, -nz],
    x: p[0] + nx * inwardDist, z: p[1] + nz * inwardDist,
    edgeOut: out,
  };
}

// ── 1. 교목 군락 (섬 상부·사면) ───────────────────────────────────────────────
function layoutTrees(ex, rand) {
  const ring = lsIslandRing();
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const p of ring) { if (p[0] < minX) minX = p[0]; if (p[0] > maxX) maxX = p[0]; if (p[1] < minZ) minZ = p[1]; if (p[1] > maxZ) maxZ = p[1]; }
  const trees = [];
  const types = ['zelkova', 'maple', 'pine'];
  const minDist = 5.0;
  let attempts = 0;
  // 군락 중심 14곳을 먼저 잡고 주변에 5~7그루씩 흩뿌린다
  const groveCenters = [];
  let gcTry = 0;
  while (groveCenters.length < 14 && gcTry < 1500) {
    gcTry++;
    const x = minX + rand() * (maxX - minX), z = minZ + rand() * (maxZ - minZ);
    const s = lsSample(x, z);
    if (s.inRiver || s.field < 12) continue;
    if (lsExcluded(ex, x, z)) continue;
    if (groveCenters.some((g) => Math.hypot(g.x - x, g.z - z) < 26)) continue;
    groveCenters.push({ x, z });
  }
  const tryPlace = (x, z, type) => {
    const s = lsSample(x, z);
    if (s.inRiver || s.field < 7.0) return false;
    if (lsExcluded(ex, x, z)) return false;
    if (trees.some((t) => Math.hypot(t.x - x, t.z - z) < minDist)) return false;
    const k = 0.85 + rand() * 0.45;
    const h = (type === 'pine' ? 5.5 : 4.6) + rand() * 3.2;
    trees.push({
      id: `tree_${trees.length}`, type, x, z,
      groundY: s.groundY, baseY: s.groundY - 0.35, field: s.field,
      trunkH: h * 0.46, trunkR: 0.20 + rand() * 0.14,
      crownR: (type === 'pine' ? 2.0 : 2.5) * k + rand() * 0.9,
      crownH: h * (type === 'pine' ? 0.62 : 0.58),
      rotY: rand() * Math.PI * 2, tint: +rand().toFixed(3),
    });
    return true;
  };
  for (const g of groveCenters) {
    let placed = 0;
    let localTry = 0;
    const target = 4 + Math.floor(rand() * 3);
    while (placed < target && localTry < 120) {
      localTry++;
      const a = rand() * Math.PI * 2, d = 3.2 + rand() * 13.5;
      const type = types[Math.floor(rand() * types.length)];
      if (tryPlace(g.x + Math.cos(a) * d, g.z + Math.sin(a) * d, type)) placed++;
    }
  }
  attempts = 0;
  while (trees.length < 82 && attempts < 3000) {
    attempts++;
    const x = minX + rand() * (maxX - minX), z = minZ + rand() * (maxZ - minZ);
    const type = types[Math.floor(rand() * types.length)];
    tryPlace(x, z, type);
  }
  return trees;
}

// ── 2. 강변 수양버들 (호안 산책로 가장자리) ─────────────────────────────────
function layoutWillows(ex) {
  const ring = lsIslandRing();
  const n = ring.length;
  const preferred = [10, 16, 22, 27, 31, 36, 42, 47, 52, 57, 61, 66, 71, 76, 84, 90, 96, 101, 106, 110];
  const out = [];
  for (let k = 0; k < preferred.length && out.length < 10; k++) {
    const sp = lsShorePoint(ring, preferred[k] % n, 2.6);
    const s = lsSample(sp.x, sp.z);
    if (s.zone !== 'A_seonyudo' || s.field > 4.4) continue;
    if (lsExcluded(ex, sp.x, sp.z)) continue;
    if (out.some((w) => Math.hypot(w.x - sp.x, w.z - sp.z) < 14)) continue;
    out.push({
      id: `willow_${out.length}`, x: sp.x, z: sp.z,
      groundY: s.groundY, baseY: s.groundY - 0.4, field: s.field,
      trunkH: 3.6 + (k % 3) * 0.5, trunkR: 0.34, crownR: 3.6 + (k % 2) * 0.6,
      droop: 3.4 + (k % 3) * 0.5, rotY: (k * 1.37) % (Math.PI * 2),
      leanX: sp.outward[0] * 0.16, leanZ: sp.outward[1] * 0.16,
    });
  }
  return out;
}

// ── 3. 호안 산책로 갈대 (갈대 tuft) ───────────────────────────────────────────
function layoutReeds(rand) {
  const ring = lsIslandRing();
  const n = ring.length;
  const out = [];
  const N = 360;
  for (let k = 0; k < N; k++) {
    const segIdx = Math.floor((k / N) * n);
    const p0 = ring[segIdx], p1 = ring[(segIdx + 1) % n];
    const t = rand();
    const ex0 = p0[0] + (p1[0] - p0[0]) * t, ez0 = p0[1] + (p1[1] - p0[1]) * t;
    const tx = p1[0] - p0[0], tz = p1[1] - p0[1];
    const tl = Math.hypot(tx, tz) || 1;
    let nx = -tz / tl, nz = tx / tl;
    const probe = lsSample(ex0 + nx * 3, ez0 + nz * 3);
    if (!(probe.zone === 'A_seonyudo')) { nx = -nx; nz = -nz; }
    const waterEdge = rand() < 0.30;
    const dist = waterEdge ? -(rand() * 0.9) : (0.5 + rand() * 3.4);
    const x = ex0 + nx * dist, z = ez0 + nz * dist;
    const s = lsSample(x, z);
    if (!waterEdge && (s.zone !== 'A_seonyudo' || s.field > 4.2)) continue;
    if (waterEdge && s.zone !== ZONE_RIVER) continue;
    if (out.some((r) => Math.hypot(r.x - x, r.z - z) < 1.15)) continue;
    out.push({
      id: `reed_${out.length}`, x, z, inRiver: s.inRiver,
      groundY: s.groundY, baseY: s.groundY - 0.25,
      height: 1.05 + rand() * 0.85, radius: 0.42 + rand() * 0.24,
      blades: 5 + Math.floor(rand() * 4), rotY: rand() * Math.PI * 2,
      tint: +rand().toFixed(3),
    });
  }
  return out;
}

// ── 4. 관목·고사리 (CC0 .glb 인스턴스) / 바위 ─────────────────────────────────
function layoutShrubs(ex, trees, rand) {
  const ring = lsIslandRing();
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const p of ring) { if (p[0] < minX) minX = p[0]; if (p[0] > maxX) maxX = p[0]; if (p[1] < minZ) minZ = p[1]; if (p[1] > maxZ) maxZ = p[1]; }
  const out = [];
  const kinds = [
    { model: 'shrub_a', count: 26, scale: [0.75, 1.25], field: [6.5, 110] },
    { model: 'shrub_b', count: 24, scale: [1.5, 2.8], field: [6.5, 110] },
    { model: 'fern', count: 12, scale: [1.2, 2.1], field: [8.0, 110] },
  ];
  for (const kd of kinds) {
    let placed = 0, tries = 0;
    while (placed < kd.count && tries < 4000) {
      tries++;
      const x = minX + rand() * (maxX - minX), z = minZ + rand() * (maxZ - minZ);
      const s = lsSample(x, z);
      if (s.inRiver || s.field < kd.field[0] || s.field > kd.field[1]) continue;
      if (lsExcluded(ex, x, z)) continue;
      if (trees.some((t) => Math.hypot(t.x - x, t.z - z) < 2.4)) continue;
      if (out.some((o) => Math.hypot(o.x - x, o.z - z) < 2.2)) continue;
      const sc = kd.scale[0] + rand() * (kd.scale[1] - kd.scale[0]);
      out.push({
        id: `veg_${out.length}`, model: kd.model, x, z, groundY: s.groundY, y: s.groundY,
        scale: +sc.toFixed(3), rotY: rand() * Math.PI * 2, field: s.field,
      });
      placed++;
    }
  }
  return out;
}

function layoutRocks(ex, trees, rand) {
  const ring = lsIslandRing();
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const p of ring) { if (p[0] < minX) minX = p[0]; if (p[0] > maxX) maxX = p[0]; if (p[1] < minZ) minZ = p[1]; if (p[1] > maxZ) maxZ = p[1]; }
  const out = [];
  let tries = 0;
  while (out.length < 10 && tries < 3000) {
    tries++;
    const x = minX + rand() * (maxX - minX), z = minZ + rand() * (maxZ - minZ);
    const s = lsSample(x, z);
    if (s.inRiver || s.field < 5.2 || s.field > 26) continue;
    if (lsExcluded(ex, x, z)) continue;
    if (trees.some((t) => Math.hypot(t.x - x, t.z - z) < 3.0)) continue;
    if (out.some((o) => Math.hypot(o.x - x, o.z - z) < 4.5)) continue;
    const sc = 1.5 + rand() * 1.9;
    out.push({
      id: `rock_${out.length}`, model: 'rock', x, z, groundY: s.groundY,
      scale: +sc.toFixed(3), rotY: rand() * Math.PI * 2, sink: 0.22,
      y: s.groundY - 0.22 * sc * 0.28,
    });
  }
  return out;
}

// ── 5. 소품: 벤치 · 야외 테이블 · 플랜터 박스 · 가로등 · 안내판 ───────────────
function layoutProps(rand) {
  const L3 = ANCHORS.stage3, IS = ANCHORS.island;
  const ob = buildObservatoryLayout();
  const deckY = yFromEL(OBSERVATORY_DECK_EL);
  const obsUV = ob.uv;
  const storyF = lsFrame(IS.storyHall.center, IS.storyHall.rot);
  const pillarF = lsFrame(IS.greenPillarGarden.center, IS.greenPillarGarden.rot);
  const timeF = lsFrame(IS.timeGarden.center, IS.timeGarden.rot || 0);
  const purF = lsFrame(IS.waterPurificationGarden.center, IS.waterPurificationGarden.rot || 0);
  const visF = lsFrame(IS.visitorCenter.center, L3.managementOffice.rot);
  const seonyF = lsFrame(IS.seonyujeong.center, IS.seonyujeong.rot || 0);
  const cpF = lsFrame(ANCHORS.checkpoint.center, ANCHORS.checkpoint.rot);
  const madF = lsFrame(IS.seonyuMadang.center, IS.seonyuMadang.rot);
  const apronTop = yFromEL(16.30) + L3.storyHall.apron.topOffset;

  const benches = [];
  const addBench = (x, z, rotY, y, label) => {
    const s = lsSample(x, z);
    if (y == null && (s.inRiver || s.zone !== 'A_seonyudo')) return false;
    benches.push({ id: `bench_${benches.length}`, x, z, rotY, y: y == null ? s.groundY : y, groundY: y == null ? s.groundY : y, label: label || 'ground' });
    return true;
  };
  // 전망대 데크 위 벤치 2 (남쪽 절반 = 로컬 u<0)
  for (const [u, v, side] of [[-14, -4.6, 0], [-30, -4.6, 0], [-14, 4.6, 1], [-30, 4.6, 1]]) {
    const p = obsUV(u, v);
    addBench(p[0], p[1], ob.meta.rot + (side ? Math.PI : 0), deckY, 'observatory-deck');
  }
  // 시간의 정원 남·북 가장자리 (커브 밖 2.2 m)
  for (const [u, v, ry] of [[-12, 23.2, Math.PI], [0, 23.2, Math.PI], [12, 23.2, Math.PI], [-12, -23.2, 0], [10, -23.2, 0]]) {
    const p = timeF.uv(u, v);
    addBench(p[0], p[1], ry + timeF.rot, null, 'time-garden');
  }
  // 이야기관 동측 앞마당 (코르텐 벽 바깥)
  for (const [u, v, ry] of [[-12, 19.6, Math.PI], [12, 19.6, Math.PI]]) {
    const p = storyF.uv(u, v);
    addBench(p[0], p[1], ry + storyF.rot, apronTop, 'story-hall');
  }
  // 수질정화원 서측 / 관리사무소 남측 / 검문소 진입 앞 / 선유마당
  {
    let p = purF.uv(-16.2, 6); addBench(p[0], p[1], Math.PI / 2 + purF.rot, null, 'purification');
    p = purF.uv(-16.2, -8); addBench(p[0], p[1], Math.PI / 2 + purF.rot, null, 'purification');
    p = visF.uv(-4, 12.0); addBench(p[0], p[1], Math.PI + visF.rot, null, 'management');
    p = visF.uv(0.5, 12.0); addBench(p[0], p[1], Math.PI + visF.rot, null, 'management');   // v3.9: 차도(gateRoad) 접합부(u 2.9…5.1 · v 11.9…14.1)를 비켜 광장 안쪽으로
    p = madF.uv(-4, 11.0); addBench(p[0], p[1], Math.PI + madF.rot, null, 'madang');
    p = madF.uv(5, 11.0); addBench(p[0], p[1], Math.PI + madF.rot, null, 'madang');
  }
  // 녹색기둥의 정원 바깥 4면 중앙
  for (const [u, v, ry] of [[0, -17.6, 0], [0, 17.6, Math.PI], [-17.6, 0, Math.PI / 2], [17.6, 0, -Math.PI / 2]]) {
    const p = pillarF.uv(u, v);
    addBench(p[0], p[1], pillarF.rot + ry, null, 'green-pillars');
  }

  // 야외 테이블 세트 3곳
  const picnicSets = [];
  for (const [x, z, ry, label] of [[-88.5, -72.5, 0.5, 'madang'], [36.5, -22.0, -0.4, 'time-garden-east'], [176.0, 101.0, 0.2, 'management-north']]) {
    const s = lsSample(x, z);
    picnicSets.push({ id: `picnic_${picnicSets.length}`, x, z, y: s.groundY, rotY: ry, label, zone: s.zone, field: s.field });
  }

  // 플랜터 박스 (CC0 glb) 6기 — 이야기관 앞마당·관리사무소 광장
  const planterBoxes = [];
  for (const [u, v] of [[-22, 10.2], [22, 10.2], [-22, -9.4], [22, -9.4]]) {
    const p = storyF.uv(u, v);
    planterBoxes.push({ id: `planterBox_${planterBoxes.length}`, x: p[0], z: p[1], y: apronTop, rotY: storyF.rot, scale: 1.55, label: 'story-hall' });
  }
  for (const [u, v] of [[-9, 11.0], [9, 11.0]]) {
    const p = visF.uv(u, v);
    const s = lsSample(p[0], p[1]);
    planterBoxes.push({ id: `planterBox_${planterBoxes.length}`, x: p[0], z: p[1], y: s.groundY, rotY: visF.rot, scale: 1.55, label: 'management' });
  }

  // 가로등 16기 (지면 + 전망대 데크 2기)
  const lamps = [];
  const addLamp = (x, z, y, label) => {
    const s = lsSample(x, z);
    lamps.push({ id: `lamp_${lamps.length}`, x, z, y: y == null ? s.groundY : y, groundY: y == null ? s.groundY : y, label: label || 'ground', height: 3.6, zone: s.zone });
  };
  {
    let p;
    p = storyF.uv(-26.5, 10.6); addLamp(p[0], p[1], apronTop, 'story-hall');
    p = storyF.uv(26.5, 10.6); addLamp(p[0], p[1], apronTop, 'story-hall');
    p = pillarF.uv(-17.8, -15.8); addLamp(p[0], p[1], null, 'green-pillars');
    p = pillarF.uv(17.8, 15.8); addLamp(p[0], p[1], null, 'green-pillars');
    p = timeF.uv(-22.0, 22.8); addLamp(p[0], p[1], null, 'time-garden');
    p = timeF.uv(22.0, 22.8); addLamp(p[0], p[1], null, 'time-garden');
    p = timeF.uv(-22.0, -31.0); addLamp(p[0], p[1], null, 'time-garden');
    p = purF.uv(14.8, 20.5); addLamp(p[0], p[1], null, 'purification');
    p = purF.uv(14.8, -20.5); addLamp(p[0], p[1], null, 'purification');
    p = visF.uv(-11.5, 11.2); addLamp(p[0], p[1], null, 'management');
    p = visF.uv(11.5, 11.2); addLamp(p[0], p[1], null, 'management');
    p = madF.uv(-9, 11.4); addLamp(p[0], p[1], null, 'madang');
    // v2.1: 검문소 서측은 양화대교 성토 둔덕(서쪽 벽면이 옹벽) — 가로등을 동측 1F 출입문 앞으로 옮겼다
    p = cpF.uv(6.2, -5.6); addLamp(p[0], p[1], null, 'checkpoint');
    p = obsUV(8, 5.6); addLamp(p[0], p[1], deckY, 'observatory-deck');
    p = obsUV(-26, -5.6); addLamp(p[0], p[1], deckY, 'observatory-deck');
    addLamp(288.0, 118.5, null, 'bird-hide');
  }

  // 안내판 7기 (한글 표기 CanvasTexture)
  const signs = [];
  const addSign = (x, z, ry, title, sub, yOverride) => {
    const s = lsSample(x, z);
    signs.push({ id: `sign_${signs.length}`, x, z, y: yOverride == null ? s.groundY : yOverride, rotY: ry, title, sub, zone: s.zone });
  };
  {
    let p = storyF.uv(-6.0, 9.4); addSign(p[0], p[1], storyF.rot + Math.PI, '선유도이야기관', 'Story Hall · PV 72 · Corten Wall', apronTop);
    p = pillarF.uv(0, 16.9); addSign(p[0], p[1], pillarF.rot + Math.PI, '녹색기둥의 정원', 'Green Pillar Garden · 6×6');
    p = timeF.uv(0, 22.8); addSign(p[0], p[1], timeF.rot, '시간의 정원 · 수생식물원', 'Time Garden & Aquatic Plants');
    p = purF.uv(0, -23.2); addSign(p[0], p[1], purF.rot, '수질정화원 · 유리 온실', 'Water Purification Garden');
    p = visF.uv(0, 10.6); addSign(p[0], p[1], visF.rot, '관리사무소', 'Management Office');
    p = seonyF.uv(0, -17.6); addSign(p[0], p[1], seonyF.rot, '선유정', 'Seonyujeong Pavilion');
    addSign(288.5, 118.0, 2.2, '조류관찰대', 'Bird Observatory');
  }

  // 전망대 북쪽 절반 원형 수목 플랜터 3기 (데크 위)
  const obsPlanters = [12, 28, 44].map((u, i) => {
    const p = obsUV(u, -3.4);
    return { id: `obsPlanter_${i}`, u, v: -3.4, x: p[0], z: p[1], y: deckY, deckY, radius: 3.0, rimH: 0.5 };
  });

  // 퍼골라 3기 (목재)
  const pergolas = [];
  for (const [x, z, ry, label] of [[-88.0, -78.5, 0.35, 'madang'], [40.0, -30.0, -0.3, 'time-garden'], [-158.5, -90.5, 0.7, 'basins']]) {
    const s = lsSample(x, z);
    pergolas.push({ id: `pergola_${pergolas.length}`, x, z, y: s.groundY, groundY: s.groundY, rotY: ry, size: [6.0, 4.0], height: 2.7, label, zone: s.zone, field: s.field });
  }

  return { benches, picnicSets, planterBoxes, lamps, signs, obsPlanters, pergolas, deckY };
}

// ── v3.9.2: 선유도선착장 접속 도교·호안 착지부 — 수양버들 1그루를 호안 산책로를 따라 비킨다 ───────
// 공유 PRNG(rand)를 소비하지 않는다 — 버드나무 배치는 그대로 두고 사후 결정론적 이동만 한다.
function lsSegDist(x, z, a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const l2 = dx * dx + dz * dz;
  let t = l2 > 0 ? ((x - a[0]) * dx + (z - a[1]) * dz) / l2 : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  return Math.hypot(x - (a[0] + t * dx), z - (a[1] + t * dz));
}

function lsClearOfNorthPier(willows, trees) {
  const pier = buildNorthPierLayout();
  const bridges = pier.bridges;
  const halfB = NORTH_PIER.bridgeWidth / 2;
  const clearOf = (x, z, margin) => {
    let best = Infinity;
    for (const b of bridges) {
      const d = lsSegDist(x, z, b.start, b.end) - halfB;
      if (d < best) best = d;
    }
    return best - margin;
  };
  const moved = [];
  for (const w of willows) {
    // 도교 중심선까지 여유 < 수관 반지름 + 1.0 m → 도교를 가로막는 버들
    if (clearOf(w.x, w.z, 1.0) >= (w.crownR || 3)) continue;
    let best = null;
    for (let r = 0.8; r <= 18.0 + 1e-9 && !best; r += 0.4) {
      for (let a = 0; a < 24; a++) {
        const ang = (a / 24) * Math.PI * 2;
        const x = w.x + Math.cos(ang) * r, z = w.z + Math.sin(ang) * r;
        const zone = getZoneAt(x, z);
        if (zone !== 'A_seonyudo') continue;
        const field = getFieldAt(x, z, zone);
        if (field < 1.0 || field > 4.2) continue;                       // 호안 수변 산책로 밴드(y 0.70)
        if (Math.abs(getGroundHeight(x, z) - 0.70) > 1e-6) continue;
        if (clearOf(x, z, 1.0) < (w.crownR || 3) + 1.0) continue;        // 도교·본체와 이격
        if (willows.some((o) => o !== w && Math.hypot(o.x - x, o.z - z) < 5.0)) continue;
        if (trees.some((t) => Math.hypot(t.x - x, t.z - z) < 3.5)) continue;
        if (Math.abs(x - w.x) + Math.abs(z - w.z) < 1e-9) continue;
        best = { x, z, r };
        break;
      }
    }
    if (!best) continue;
    moved.push({ id: w.id, from: [+w.x.toFixed(3), +w.z.toFixed(3)], to: [+best.x.toFixed(3), +best.z.toFixed(3)], by: +best.r.toFixed(2) });
    w.x = best.x; w.z = best.z;
    w.groundY = getGroundHeight(best.x, best.z);
    if (w.baseY !== undefined) w.baseY = w.groundY - 0.35;
  }
  return moved;
}

// ── v3.6: 직선 도보(gateWalk) 가장자리에 살짝 걸친 피크닉 탁자 1세트를 바깥으로 민다 ──────────
//  공유 PRNG 미소비 · 결정론적. gateWalk 평탄 포장 구간(end → stair.foot)에서 여유 = 반폭 + 연석 + 1.35 m.
function lsClearOfGateWalk(picnicSets) {
  const YB = buildYanghwaLayout();
  const gw = YB.gateWalk;
  const a = gw.end, b = (gw.stair && gw.stair.foot) ? gw.stair.foot : gw.end;
  const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1;
  const need = gw.halfWidth + (gw.curb || 0.22) + 1.35;
  const moved = [];
  for (const p of picnicSets) {
    const t = Math.max(0, Math.min(1, ((p.x - a[0]) * dx + (p.z - a[1]) * dz) / l2));
    const qx = a[0] + t * dx, qz = a[1] + t * dz;
    let ex = p.x - qx, ez = p.z - qz; const d = Math.hypot(ex, ez);
    if (d >= need) continue;
    if (d < 1e-6) { ex = -dz / Math.sqrt(l2); ez = dx / Math.sqrt(l2); } else { ex /= d; ez /= d; }
    const nx = qx + ex * need, nz = qz + ez * need;
    moved.push({ id: p.id || `picnic_${moved.length}`, from: [+p.x.toFixed(3), +p.z.toFixed(3)], to: [+nx.toFixed(3), +nz.toFixed(3)], by: +(need - d).toFixed(2) });
    p.x = nx; p.z = nz;
  }
  return moved;
}

// ── 통합 조경 레이아웃 ───────────────────────────────────────────────────────
export function buildLandscapeLayout(Lbuildings) {
  const rand = lsMulberry32(20371230);
  // 건물 레이아웃은 호출자가 넘기거나 여기서 계산 (순환 import 방지 위해 동적 주입 X — 고정 배치 사용)
  const ex = lsExclusions(Lbuildings);
  // 배치 PRNG 순서는 그대로 두고(기존 교목·관목 위치 보존), 성토 둔덕 정상에 걸린 것만 사후 제외
  const treesRaw = layoutTrees(ex, rand);
  const willows = layoutWillows(ex);
  const reeds = layoutReeds(rand);
  const shrubsRaw = layoutShrubs(ex, treesRaw, rand);
  const rocksRaw = layoutRocks(ex, treesRaw, rand);
  const trees = treesRaw.filter((t) => !lsOnBridgeFillCrest(t.x, t.z));
  const shrubs = shrubsRaw.filter((s) => !lsOnBridgeFillCrest(s.x, s.z));
  const rocks = rocksRaw.filter((r) => !lsOnBridgeFillCrest(r.x, r.z));
  // 2026-12-30: 경사로 착지부에 걸린 활엽수(또는 수관이 경사로·계단·원형 수조를 침범하는 교목)만 재배치
  const relocatedTrees = lsClearOfObservatory(trees, ex, shrubs, rocks);
  const props = layoutProps(rand);
  // 3.5단계: 산책로 회랑에 걸린 교목·관목·소품만 결정론적으로 밀어낸다 (공유 PRNG 미소비 → 배치 순서·개수 불변)
  const trails = buildTrailsLayout(Lbuildings);
  const trailClear = applyTrailClearance(trails, {
    trees, willows, shrubs, reeds, rocks,
    benches: props.benches, lamps: props.lamps, signs: props.signs,
    planterBoxes: props.planterBoxes, picnicSets: props.picnicSets, pergolas: props.pergolas,
    buildingsLayout: Lbuildings,
  });
  const trailMoves = trailClear.moves;
  // v3.7.3: 새 원형공간 자리(r+1.6)에 걸린 교목·관목·바위를 결정론적으로 비킨다(공유 PRNG 미소비 · 레거시 제외 원으로 스트림 보존)
  const circleCleared = lsClearOfCircularSpaces(trees, shrubs, rocks, trails.trails.concat(trails.clearanceExtras || []), Lbuildings, ex);
  for (const mv of circleCleared) if (mv.kind === 'trees') relocatedTrees.push(mv);
  // v3.9.2: 선유도선착장 접속 도교를 가로막는 수양버들 1그루를 호안 산책로를 따라 비킨다
  const pierWillowMoves = lsClearOfNorthPier(willows, trees);
  // v3.6: 직선 도보 가장자리에 걸친 피크닉 탁자 1세트 바깥으로
  const picnicGateMoves = lsClearOfGateWalk(props.picnicSets);
  // v3.7: 전 구역(9개 구역) 실사 기반 빈 공간 일괄 채우기 레이어 — 별도 시드, 기존 배치 불변
  const ring37 = lsIslandRing();
  let cx37 = 0, cz37 = 0;
  for (const p of ring37) { cx37 += p[0]; cz37 += p[1]; }
  if (ring37.length) { cx37 /= ring37.length; cz37 /= ring37.length; }
  const minX37 = ring37.reduce((a, p) => Math.min(a, p[0]), Infinity), maxX37 = ring37.reduce((a, p) => Math.max(a, p[0]), -Infinity);
  const minZ37 = ring37.reduce((a, p) => Math.min(a, p[1]), Infinity), maxZ37 = ring37.reduce((a, p) => Math.max(a, p[1]), -Infinity);
  const zones37 = buildZones37Layout({
    LB: Lbuildings, trails,
    layout: { trees, willows, reeds, shrubs, rocks, props },
    islandRing: ring37, islandCentroid: [cx37, cz37], islandBBox: [minX37, minZ37, maxX37, maxZ37],
  });
  const circNow = Lbuildings.circularSpaces.items.map((c) => ({ x: c.center[0], z: c.center[1], r: c.radius + 1.6 }));
  const treesValid = trees.every((t) => t.groundY >= 0 && !lsInExRects(ex, t.x, t.z) && lsCircleClearAt(circNow, t.x, t.z) >= 0);
  const willowsValid = willows.every((w) => w.groundY >= 0 && !lsExcluded(ex, w.x, w.z));
  return {
    seed: 20371230,
    trees, treeCount: trees.length, treesValid,
    relocatedTrees,
    circleCleared,
    willows, willowCount: willows.length, willowsValid,
    reeds, reedCount: reeds.length,
    shrubs, shrubCount: shrubs.length,
    rocks, rockCount: rocks.length,
    props,
    trails, trailMoves, trailUnresolved: trailClear.unresolved, pierWillowMoves, picnicGateMoves,
    trailCount: trails.trails.length, trailLength: trails.totals.length,
    zones37,
    zone37Count: zones37.counts.trees + zones37.counts.shrubs + zones37.counts.grass + zones37.counts.flowers + zones37.counts.reeds,
    benchCount: props.benches.length,
    lampCount: props.lamps.length,
    signCount: props.signs.length,
    pergolaCount: props.pergolas.length,
    obsPlanterCount: props.obsPlanters.length,
  };
}

// 검증용 요약
export function buildLandscapeSummary(Lbuildings) {
  const L = buildLandscapeLayout(Lbuildings);
  const TS = buildTrailsSummary(Lbuildings);
  const r3 = (v) => (Number.isFinite(v) ? +v.toFixed(3) : v);
  const r2 = (v) => +v.toFixed(2);
  const minMax = (arr, k) => (arr.length ? [r3(Math.min.apply(null, arr.map((o) => o[k]))), r3(Math.max.apply(null, arr.map((o) => o[k])))] : [0, 0]);
  return {
    seed: L.seed,
    trails: TS.totals,
    trailDetail: TS.trails.map((t) => ({ id: t.id, kind: t.kind, width: t.width, length: t.length, start: t.start, end: t.end, minField: t.minField, maxFill: t.maxFill, gaps: t.gaps.length, target: t.target })),
    trailJunctions: TS.junctions,
    trailUnresolved: L.trailUnresolved,
    pierWillowMoves: L.pierWillowMoves,
    picnicGateMoves: L.picnicGateMoves || [],
    trailMoves: {
      trees: L.trailMoves.trees, willows: (L.trailMoves.willows || []).concat(L.pierWillowMoves || []),
      shrubs: L.trailMoves.shrubs, reeds: L.trailMoves.reeds,
      rocks: L.trailMoves.rocks, benches: L.trailMoves.benches, lamps: L.trailMoves.lamps,
      signs: L.trailMoves.signs, planterBoxes: L.trailMoves.planterBoxes,
      picnicSets: L.trailMoves.picnicSets, pergolas: L.trailMoves.pergolas,
    },
    treeCount: L.treeCount, treesValid: L.treesValid,
    relocatedTrees: L.relocatedTrees,
    circleCleared: L.circleCleared || [],
    willowCount: L.willowCount, willowsValid: L.willowsValid,
    reedCount: L.reedCount, shrubCount: L.shrubCount, rockCount: L.rockCount,
    benchCount: L.benchCount, lampCount: L.lampCount, signCount: L.signCount,
    pergolaCount: L.pergolaCount, obsPlanterCount: L.obsPlanterCount,
    zones37: buildZones37Summary(L.zones37),
    trees: L.trees.map((t) => ({ id: t.id, type: t.type, x: r3(t.x), z: r3(t.z), groundY: r3(t.groundY), baseY: r3(t.baseY), crownR: r3(t.crownR), crownH: r3(t.crownH) })),
    willows: L.willows.map((w) => ({ id: w.id, x: r3(w.x), z: r3(w.z), groundY: r3(w.groundY), baseY: r3(w.baseY), crownR: r3(w.crownR), droop: r3(w.droop) })),
    reeds: L.reeds.map((r) => ({ x: r3(r.x), z: r3(r.z), groundY: r3(r.groundY), baseY: r3(r.baseY), inRiver: r.inRiver, height: r3(r.height) })),
    shrubs: L.shrubs.map((s) => ({ model: s.model, x: r3(s.x), z: r3(s.z), groundY: r3(s.groundY), y: r3(s.y), scale: s.scale })),
    rocks: L.rocks.map((s) => ({ x: r3(s.x), z: r3(s.z), groundY: r3(s.groundY), y: r3(s.y), scale: s.scale })),
    benches: L.props.benches.map((b) => ({ x: r3(b.x), z: r3(b.z), y: r3(b.y), label: b.label })),
    picnicSets: L.props.picnicSets.map((p) => ({ x: r3(p.x), z: r3(p.z), y: r3(p.y), zone: p.zone })),
    planterBoxes: L.props.planterBoxes.map((p) => ({ x: r3(p.x), z: r3(p.z), y: r3(p.y) })),
    lamps: L.props.lamps.map((p) => ({ x: r3(p.x), z: r3(p.z), y: r3(p.y), label: p.label, zone: p.zone })),
    signs: L.props.signs.map((p) => ({ x: r3(p.x), z: r3(p.z), y: r3(p.y), title: p.title, zone: p.zone })),
    pergolas: L.props.pergolas.map((p) => ({ x: r3(p.x), z: r3(p.z), y: r3(p.y), zone: p.zone, field: r3(p.field) })),
    obsPlanters: L.props.obsPlanters.map((p) => ({ x: r3(p.x), z: r3(p.z), y: r3(p.y), deckY: r3(p.deckY), radius: p.radius })),
    ranges: {
      treeGroundY: minMax(L.trees, 'groundY'), treeBaseY: minMax(L.trees, 'baseY'),
      reedGroundY: minMax(L.reeds, 'groundY'),
      willowGroundY: minMax(L.willows, 'groundY'),
    },
  };
}
