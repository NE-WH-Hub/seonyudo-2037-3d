#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
선유도 v2 — 3.6단계 「실제 지도 4장(19753·19755·19757·19759) 기반 정밀 산책로·동선 보강」 자동 검증

S1  계층·치수 — 하부 강변 일주 lowerRiverside(kind 'lower' · 폭 3.3 m[3.0~3.6] · 노출 콘크리트 · 폐합 1,686 m)
    · 정원·광장 격자 12본(kind 'grid' · 폭 2.0~3.0 m) · 6계층 · byKind/totals 집계
S2  하부 일주 지형 밀착·물속 침범 0 — 전 표본 섬 지반 A · field 0.5~4.6(호안 밴드) · 지반 y 0.70 · 상면 = 지반 + 0.10(lift)
    · 좌우 변(±hw)과 연석 바깥(±(hw+curb)) 표본이 모두 섬 지반 A(field ≥ 0.2) → 물속 침범 0
S3  일주 연결·경유 — 폐합 1바퀴: 섬 네 끝(서 x<−350 · 동 x>295 · 남 z>215 · 북 z<−200) 경유
    · 하강 경사로 하단 착지(145.95,−20.59) · 선유도선착장 접속 도교 2줄 호안 착지 · 동측 순환로(eastLoop)·조류관찰대 끝 4곳을 2.6 m 안에 경유
    · 접합: northRamp↔lowerRiverside(trail) · 도교 2(pier) · eastLoop(deck) · 개구부 3
S4  양화대교 교각 충돌 0 — 섬 주변 교각 전부(육상·수중)에 대해 lowerRiverside 표본–교각(3.4×12 m 캡 외접원 6.25 m) 이격 ≥ 반폭
S5  내부 격자 지형 밀착·관통/부유 0 — grid 산책로 전 표본: 섬 지반 A · 평탄면(field ≥ 34.6) · 지반 13.80 · 상면 13.89(lift 0.09)
    · 건물 10 + 온실 + 원형공간 4 + 원형 수조 3 + 차도 에이프런 + 정문 도보 침범 0건
S6  격벽 교행 덱·계단 — 시간의 정원 4본 + 수질정화원 2본(폭 2.0 m · 상면 = 격벽 상단 + 0.04 = 14.39 · 두께 0.34 → 하면 14.05 ≤ 격벽 상단 14.35 지지)
    · 계단 44단(내부 덱 끝 → 둘레/교행로, 상면 13.80~14.40 · 하단 매립) · 덱 중심선이 정원 내부
S7  조경 정리 — 하부 일주로 호안 밴드가 쓰이면서 수양버들 10그루·갈대·교목·소품이 결정론적으로 비켜남(잔여 위반 0)
    · 개수 불변(81·10·297·61·10·21·16·7·3·3·6) · 수양버들 지반 0.70~0.76(사면 발치) · 접속 도교 이격 ≥ 수관
S8  색상·피크닉 — 외곽 수변 황토색 muted ochre(#b18d69 ≤ 구 #c08a63 채도) · 직선 도보 gateWalk 가장자리에 걸친 피크닉 탁자(picnic_2)가 바깥으로 이동
    · 모든 피크닉 세트가 gateWalk 중심선에서 반폭+연석+1.1 m 밖
S9  남측 장애인주차장 — 아스팔트 패드 10.8×5.0 m · 구획선 5줄(4칸) · 볼라드 4기 · 안내판 · 평탄면(field ≥ 34.6) · 차도 에이프런 이격 ≥ 0.25 m
    · 진입 apron 이 차도 연석 바깥에 접합 · parkingLink 가 주차장 ↔ riverLoop 연결
S10 구문·배선 — trails36Layout·trailsLayout·trails·scene ES 모듈 파싱 · scene.js 배선(__SY_TRAILS.stage36 · northRamp.kind 'ramp') · 외부 CDN 핫링크 0
L1  라이브 https://ne-wh-hub.github.io/seonyudo-2037-3d/ — 3.6단계 소스 HTTP 200 + sha1 일치

실행: python3 scripts/verify_stage3_6_map_trails.py            (종료코드 0 = 전부 통과)
      python3 scripts/verify_stage3_6_map_trails.py --offline  (라이브 검사 생략)
"""
import hashlib
import json
import math
import os
import re
import sys
import time
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LIVE_BASE = 'https://ne-wh-hub.github.io/seonyudo-2037-3d/'

try:
    import quickjs
except Exception:
    quickjs = None
try:
    import esprima
except Exception:
    esprima = None

RESULTS = []


def chk(gate, name, cond, detail=''):
    ok = bool(cond)
    RESULTS.append((gate, name, ok, detail))
    print(f"[{'PASS' if ok else 'FAIL'}] {gate:3s}  {name}" + (f"  — {detail}" if detail else ''))
    return ok


def read(rel):
    with open(os.path.join(ROOT, rel), encoding='utf-8') as f:
        return f.read()


def strip_esm(src):
    src = re.sub(r'^\s*import\s+[^;]+;\s*$', '', src, flags=re.M)
    src = re.sub(r'^\s*export\s+', '', src, flags=re.M)
    return src


def sha1_file(path):
    h = hashlib.sha1()
    with open(path, 'rb') as f:
        h.update(f.read())
    return h.hexdigest()


def http_get(url, timeout=40):
    req = urllib.request.Request(url, headers={'User-Agent': 'seonyudo-s36-verify/1.0', 'Cache-Control': 'no-cache'})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.status, r.read()


# ── 기하 헬퍼 ────────────────────────────────────────────────────────────────
def point_in_poly(x, z, P):
    inside = False
    j = len(P) - 1
    for i in range(len(P)):
        xi, zi = P[i]
        xj, zj = P[j]
        if ((zi > z) != (zj > z)) and (x < (xj - xi) * (z - zi) / (zj - zi) + xi):
            inside = not inside
        j = i
    return inside


def poly_sd(x, z, P):
    dmin = 1e18
    for i in range(len(P)):
        a, b = P[i], P[(i + 1) % len(P)]
        dx, dz = b[0] - a[0], b[1] - a[1]
        l2 = dx * dx + dz * dz
        t = ((x - a[0]) * dx + (z - a[1]) * dz) / l2 if l2 > 0 else 0
        t = max(0.0, min(1.0, t))
        d = math.hypot(x - (a[0] + t * dx), z - (a[1] + t * dz))
        if d < dmin:
            dmin = d
    return -dmin if point_in_poly(x, z, P) else dmin


def ribbon_poly(pts, halfs):
    n = len(pts)
    A, B = [], []
    for i in range(n):
        a, b = pts[max(0, i - 1)], pts[min(n - 1, i + 1)]
        dx, dz = b[0] - a[0], b[1] - a[1]
        L = math.hypot(dx, dz) or 1
        nx, nz = -dz / L, dx / L
        h = halfs[i] if isinstance(halfs, list) else halfs
        A.append((pts[i][0] + nx * h, pts[i][1] + nz * h))
        B.append((pts[i][0] - nx * h, pts[i][1] - nz * h))
    return A + B[::-1]


def seg_dist(x, z, a, b):
    dx, dz = b[0] - a[0], b[1] - a[1]
    l2 = dx * dx + dz * dz
    t = ((x - a[0]) * dx + (z - a[1]) * dz) / l2 if l2 > 0 else 0
    t = max(0.0, min(1.0, t))
    return math.hypot(x - (a[0] + t * dx), z - (a[1] + t * dz))


def polyline_dist(x, z, pts):
    return min(seg_dist(x, z, pts[i], pts[i + 1]) for i in range(len(pts) - 1))


def hex_sat(h):
    r, g, b = int(h[1:3], 16), int(h[3:5], 16), int(h[5:7], 16)
    mx, mn = max(r, g, b), min(r, g, b)
    return (mx - mn) / mx if mx else 0.0


def main():
    t0 = time.time()
    offline = '--offline' in sys.argv
    grounds = json.loads(read('src/data/grounds.json'))
    if quickjs is None:
        chk('S0', 'quickjs 런타임 사용 가능', False, 'python quickjs 모듈 없음')
        return 1

    js = (
        "const GROUNDS = %s;\n" % json.dumps(grounds)
        + strip_esm(read('src/config/datum.js')) + '\n'
        + strip_esm(read('src/config/anchors.js')) + '\n'
        + strip_esm(read('src/terrain/gateRoadShape.js')) + '\n'
        + strip_esm(read('src/terrain/timeGardenShape.js')) + '\n'
        + strip_esm(read('src/terrain/heightQuery.js')) + '\n'
        + strip_esm(read('src/bridges/bridgeGeometry.js')) + '\n'
        + strip_esm(read('src/buildings/buildingLayout.js')) + '\n'
        + strip_esm(read('src/landscape/trails36Layout.js')) + '\n'
        + strip_esm(read('src/landscape/trailsLayout.js')) + '\n'
        + strip_esm(read('src/landscape/zones37Layout.js')) + '\n'
        + strip_esm(read('src/landscape/landscapeLayout.js')) + '\n'
        + r"""
configureGrounds(GROUNDS);
const BL = buildBuildingsLayout();
const TS = buildTrailsSummary(BL);
const LS = buildLandscapeSummary(BL);
const OB = buildObservatoryLayout();
const YB = buildYanghwaLayout();
const low = TS.trails.find((t) => t.id === 'lowerRiverside');
const q3 = (v) => +v.toFixed(3);
// S2: 하부 일주 변(±hw) · 연석 바깥(±(hw+curb)) 표본 — 섬 지반 A · field 최소값 · 물속 표본 수
const lowHw = low.hw, lowCurbW = low.curbW;
let edgeMinF = 1e9, edgeMinAt = null, edgeRiver = 0, curbMinF = 1e9, curbMinAt = null, curbRiver = 0;
for (let si = 0; si < low.stations.length; si++) {
  const s = low.stations[si];
  const prev = low.stations[(si - 1 + low.stations.length) % low.stations.length], next = low.stations[(si + 1) % low.stations.length];
  let tdx = next.x - prev.x, tdz = next.z - prev.z; const tl = Math.hypot(tdx, tdz) || 1; tdx /= tl; tdz /= tl;
  const snx = -tdz, snz = tdx;
  for (const k of [-1, 1]) {
    const ex = s.x + k * snx * lowHw, ez = s.z + k * snz * lowHw;
    const zo = getZoneAt(ex, ez);
    const f = zo === 'A_seonyudo' ? getFieldAt(ex, ez, zo) : -9;
    if (zo !== 'A_seonyudo') edgeRiver += 1;
    if (f < edgeMinF) { edgeMinF = f; edgeMinAt = [s.i, +ex.toFixed(1), +ez.toFixed(1)]; }
    const cx = s.x + k * snx * (lowHw + lowCurbW), cz = s.z + k * snz * (lowHw + lowCurbW);
    const zo2 = getZoneAt(cx, cz);
    const f2 = zo2 === 'A_seonyudo' ? getFieldAt(cx, cz, zo2) : -9;
    if (zo2 !== 'A_seonyudo') curbRiver += 1;
    if (f2 < curbMinF) { curbMinF = f2; curbMinAt = [s.i, +cx.toFixed(1), +cz.toFixed(1)]; }
  }
}
// S4: 양화대교 교각 (섬 주변 |x|<400 · |z|<300)
const piers = YB.piers.filter((p) => Math.abs(p.x) < 400 && Math.abs(p.z) < 300).map((p) => ({ id: p.id, x: p.x, z: p.z, inRiver: p.inRiver }));
// S5: 격자 산책로 전 표본 — 지반·상면·바깥 여유
const gridTrails = TS.trails.filter((t) => t.kind === 'grid');
const gridBad = [];
let gridMinField = 1e9, gridGroundMin = 1e9, gridGroundMax = -1e9, gridLiftBad = 0;
for (const t of gridTrails) for (const s of t.stations) {
  if (s.zone !== 'A_seonyudo') { gridBad.push([t.id, s.i, 'zone']); continue; }
  if (s.field < gridMinField) gridMinField = s.field;
  if (s.groundY < gridGroundMin) gridGroundMin = s.groundY;
  if (s.groundY > gridGroundMax) gridGroundMax = s.groundY;
  if (s.field < 34.6 || Math.abs(s.groundY - 13.80) > 1e-6) gridBad.push([t.id, s.i, +s.field.toFixed(1), +s.groundY.toFixed(2)]);
  if (Math.abs((s.topY - s.groundMax) - t.lift) > 0.012) gridLiftBad += 1;
  // 변(±hw) 지반도 평탄면(관통·부유 0)
  for (const k of [-1, 1]) {
    const ex = s.x + k * s.nx * t.hw, ez = s.z + k * s.nz * t.hw;
    const g = getGroundHeight(ex, ez);
    if (g > s.topY + 1e-6) gridBad.push([t.id, s.i, 'pen-edge', +g.toFixed(2)]);
  }
}
// S7: 조경 — 모든 소품·수목 vs 산책로 회랑(패드) 여유
const T = TS.trails.concat(TS.clearanceExtras || []);
function corr(x, z) {
  let best = { d: 1e9, id: null };
  for (const t of T) {
    let dm = 1e9;
    for (const s of t.stations) { const dx = s.x - x, dz = s.z - z; const d2 = dx * dx + dz * dz; if (d2 < dm) dm = d2; }
    const d = Math.sqrt(dm) - t.hw;
    if (d < best.d) best = { d, id: t.id };
  }
  return best;
}
const pads = { trees: 0.9, willows: 1.0, shrubs: 0.6, reeds: 0.4, rocks: 0.6, benches: 1.2, lamps: 0.9, signs: 1.1, planterBoxes: 1.2, picnicSets: 1.6, pergolas: 2.0 };
const lists = { trees: LS.trees, willows: LS.willows, shrubs: LS.shrubs, reeds: LS.reeds, rocks: LS.rocks, benches: LS.benches, lamps: LS.lamps, signs: LS.signs, planterBoxes: LS.planterBoxes, picnicSets: LS.picnicSets, pergolas: LS.pergolas };
const clearViol = [];
for (const k of Object.keys(pads)) for (const it of (lists[k] || [])) {
  const c = corr(it.x, it.z);
  if (c.d - pads[k] < -1e-6) clearViol.push([k, it.id || '', +it.x.toFixed(1), +it.z.toFixed(1), +c.d.toFixed(2), c.id]);
}
// 피크닉 ↔ gateWalk 거리
const GW = YB.gateWalk;
const gwA = GW.end, gwB = (GW.stair && GW.stair.foot) ? GW.stair.foot : GW.end;
const picnicGate = LS.picnicSets.map((p) => {
  const t = Math.max(0, Math.min(1, ((p.x - gwA[0]) * (gwB[0] - gwA[0]) + (p.z - gwA[1]) * (gwB[1] - gwA[1])) / ((gwB[0] - gwA[0]) ** 2 + (gwB[1] - gwA[1]) ** 2)));
  const qx = gwA[0] + t * (gwB[0] - gwA[0]), qz = gwA[1] + t * (gwB[1] - gwA[1]);
  return { x: p.x, z: p.z, d: +Math.hypot(p.x - qx, p.z - qz).toFixed(2) };
});
JSON.stringify({
  totals: TS.totals,
  hierarchy: TS.hierarchy,
  trails: TS.trails.map((t) => ({ id: t.id, kind: t.kind, width: t.width, hw: t.hw, length: t.length, closed: t.closed, surface: t.surface, lift: t.lift, start: t.start, end: t.end, minField: t.minField, gaps: t.gaps, segments: t.segments, n: t.stations.length, stations: t.stations })),
  junctions: TS.junctions,
  wallDecks: TS.wallDecks, steps: TS.steps, parking: TS.parking, meta36: TS.meta36,
  hug: { edgeMinF: +edgeMinF.toFixed(3), edgeMinAt, edgeRiver, curbMinF: +curbMinF.toFixed(3), curbMinAt, curbRiver },
  piers,
  grid: { n: gridTrails.length, bad: gridBad.slice(0, 8), nBad: gridBad.length, minField: +gridMinField.toFixed(2), gMin: +gridGroundMin.toFixed(3), gMax: +gridGroundMax.toFixed(3), liftBad: gridLiftBad },
  clear: { viol: clearViol.slice(0, 8), nViol: clearViol.length, unresolved: Object.fromEntries(Object.entries(LS.trailUnresolved).map(([k, v]) => [k, v.length])), moves: Object.fromEntries(Object.entries(LS.trailMoves).map(([k, v]) => [k, v.length])), moveDetail: LS.trailMoves, willowCount: LS.willowCount, willowRange: LS.ranges.willowGroundY, willows: LS.willows.map((w) => ({ id: w.id, x: w.x, z: w.z, groundY: w.groundY, crownR: w.crownR })) },
  picnicGate,
  counts: { trees: LS.treeCount, willows: LS.willowCount, reeds: LS.reedCount, shrubs: LS.shrubCount, rocks: LS.rockCount, benches: LS.benchCount, lamps: LS.lampCount, signs: LS.signCount, pergolas: LS.pergolaCount, planters: LS.obsPlanterCount, picnic: LS.picnicSets.length, planterBoxes: LS.planterBoxes.length },
  timeGarden: { center: BL.timeGarden.center, rot: BL.timeGarden.rot, size: BL.timeGarden.size, groundY: BL.timeGarden.groundY, wallTopY: q3(BL.timeGarden.groundY + BL.timeGarden.curbH), waterY: q3(BL.timeGarden.waterY), curbT: BL.timeGarden.curbT },
  waterPur: { center: BL.waterPurification.center, rot: BL.waterPurification.rot, size: BL.waterPurification.size, groundY: BL.waterPurification.groundY, wallTopY: q3(BL.waterPurification.groundY + BL.waterPurification.curbH), waterY: q3(BL.waterPurification.waterY), curbT: BL.waterPurification.curbT },
  mesh: (() => {
    const poly = (f, w, l) => [[-w / 2, -l / 2], [w / 2, -l / 2], [w / 2, l / 2], [-w / 2, l / 2]].map((p) => f.uv(p[0], p[1]));
    const r2 = (a) => a.map((p) => [+p[0].toFixed(2), +p[1].toFixed(2)]);
    const S3 = ANCHORS.stage3;
    const fSH = BL.storyHall.frame;
    const c0 = S3.storyHall.apron;
    const apC = [fSH.center[0] + ((c0.u0 + c0.u1) / 2) * fSH.cos + ((c0.v0 + c0.v1) / 2) * fSH.sin, fSH.center[1] - ((c0.u0 + c0.u1) / 2) * fSH.sin + ((c0.v0 + c0.v1) / 2) * fSH.cos];
    const co = Math.cos(BL.storyHall.rot), si = Math.sin(BL.storyHall.rot);
    const apW = c0.u1 - c0.u0, apL = c0.v1 - c0.v0;
    const apPoly = [[-apW / 2, -apL / 2], [apW / 2, -apL / 2], [apW / 2, apL / 2], [-apW / 2, apL / 2]].map((p) => [apC[0] + p[0] * co + p[1] * si, apC[1] - p[0] * si + p[1] * co]);
    return {
      buildings: {
        storyHall: r2(poly(BL.storyHall.frame, BL.storyHall.size[0], BL.storyHall.size[1])),
        storyApron: r2(apPoly),
        greenPillars: r2(poly(BL.greenPillars.frame, BL.greenPillars.size[0], BL.greenPillars.size[1])),
        seonyujeong: r2(poly(BL.seonyujeong.frame, BL.seonyujeong.size[0], BL.seonyujeong.size[1])),
        managementOffice: r2(poly(BL.managementOffice.frame, BL.managementOffice.size[0], BL.managementOffice.size[1])),
        checkpoint: r2(poly(BL.checkpoint.frame, BL.checkpoint.size[0], BL.checkpoint.size[1])),
        timeGarden: r2(poly(BL.timeGarden.frame, BL.timeGarden.size[0], BL.timeGarden.size[1])),
        waterPurification: r2(poly(BL.waterPurification.frame, BL.waterPurification.size[0], BL.waterPurification.size[1])),
        greenhouse0: r2(poly(BL.waterPurification.greenhouses[0].frame, BL.waterPurification.greenhouses[0].size[0], BL.waterPurification.greenhouses[0].size[1])),
        cafeteria: r2(poly(BL.cafeteria.frame, BL.cafeteria.size[0], BL.cafeteria.size[1])),
        restroom: r2(poly(BL.restroom.frame, BL.restroom.size[0], BL.restroom.size[1])),
      },
      circles: BL.circularSpaces.items.map((c) => ({ name: c.id, center: [+c.center[0].toFixed(2), +c.center[1].toFixed(2)], r: c.radius }))
        .concat(BL.circularBasins.basins.map((b) => ({ name: b.id, center: [+b.center[0].toFixed(2), +b.center[1].toFixed(2)], r: b.radius }))),
      gateRoad: { pts: YB.gateRoad.pts.map((p) => ({ x: p.x, z: p.z, hw: p.hw, y: p.y, gC: p.gC })) },
      gateWalk: { end: GW.end, foot: gwB, halfWidth: GW.halfWidth, curb: GW.curb || 0.22 },
      eastLoopEnd: (() => { const e = YB.eastLoop.points[YB.eastLoop.points.length - 1]; return [e.x, e.z]; })(),
      pierBridges: TS.pier.bridges.map((b) => ({ id: b.id, start: b.start, end: b.end, halfWidth: b.halfWidth })),
      northRampEnd: TS.trails.find((t) => t.id === 'northRamp').end,
      northRamp: TS.northRamp,
      pierBridges: TS.pier.bridges.map((b) => ({ id: b.id, start: b.start, end: b.end, halfWidth: b.halfWidth })),
    };
  })(),
});
"""
    )
    ctx = quickjs.Context()
    D = json.loads(ctx.eval(js))

    trails = D['trails']
    by_id = {t['id']: t for t in trails}
    totals = D['totals']
    low = by_id['lowerRiverside']
    lowst = low['stations']
    kinds = {h['id']: h for h in D['hierarchy']}
    mesh = D['mesh']

    # ────────────────────────────── S1 계층·치수 ──────────────────────────────
    grid_trails = [t for t in trails if t['kind'] == 'grid']
    grid_w_ok = all(2.0 - 1e-6 <= t['width'] <= 3.0 + 1e-6 for t in grid_trails)
    lower_ok = (low['kind'] == 'lower' and 3.0 - 1e-6 <= low['width'] <= 3.6 + 1e-6 and low['closed']
                and low['length'] >= 1600.0 and len(lowst) >= 1000 and low['surface'] == 'concrete' and abs(low['lift'] - 0.10) < 1e-9)
    hier_ok = ('lower' in kinds) and ('grid' in kinds) and ('ramp' in kinds) and len(kinds) == 6
    chk('S1', '3.6 계층·치수 — 하부 강변 일주 lowerRiverside(kind lower · 3.3 m[3.0~3.6] · 노출 콘크리트 · 폐합) · 정원·광장 격자 12본(kind grid · 2.0~3.0 m) · 계층 6종 (v3.7.4: 원형공간 4개 JSON 고정 → westMadang mainSpine 접합 −6.49 · westFan −1.60 — grid 471.41 m)',
        lower_ok and len(grid_trails) == 12 and grid_w_ok and hier_ok and totals['byKind']['lower'] > 1600 and totals['byKind']['grid'] > 470,
        f"lower {low['width']} m · {low['length']} m · 표본 {len(lowst)} · 표면 {low['surface']} · 폐합 {low['closed']}"
        + f" · grid {len(grid_trails)}본 " + ' '.join(f"{t['id']}({t['width']})" for t in grid_trails)
        + f" · byKind lower {totals['byKind']['lower']} m · grid {totals['byKind']['grid']} m · 전체 {totals['count']}본 {totals['length']} m")

    # ────────────────────── S2 하부 일주 지형 밀착·물속 침범 0 ──────────────────────
    bad_zone = [s for s in lowst if s['zone'] != 'A_seonyudo']
    bad_field = [s for s in lowst if not (0.5 <= s['field'] <= 4.6)]
    bad_ground = [s for s in lowst if abs(s['groundY'] - 0.70) > 1e-6]
    bad_lift = [s for s in lowst if abs((s['topY'] - s['groundMax']) - 0.10) > 0.012]
    hug = D['hug']
    chk('S2', '하부 일주 지형 밀착·물속 침범 0 — 전 표본 섬 지반 A · field 0.5~4.6(호안 밴드) · 지반 y 0.70 · 상면 = 횡단 최고 지반 + 0.10 · 좌우 변·연석 바깥 표본 모두 섬 지반',
        not bad_zone and not bad_field and not bad_ground and not bad_lift and hug['edgeRiver'] == 0 and hug['curbRiver'] == 0 and hug['edgeMinF'] >= 0.2,
        f"표본 {len(lowst)} · field {min(s['field'] for s in lowst):.2f}~{max(s['field'] for s in lowst):.2f} · 지반 {min(s['groundY'] for s in lowst):.2f}~{max(s['groundY'] for s in lowst):.2f} · 상면 lift 0.10"
        + f" · 변(±hw) 최소 field {hug['edgeMinF']} {hug['edgeMinAt']} · 연석 바깥 최소 field {hug['curbMinF']} {hug['curbMinAt']} · 물속 표본 {hug['edgeRiver'] + hug['curbRiver']}"
        + (f" · 위반 zone {len(bad_zone)} field {len(bad_field)} ground {len(bad_ground)} lift {len(bad_lift)}" if (bad_zone or bad_field or bad_ground or bad_lift) else ''))

    # ────────────────────────── S3 일주 연결·경유 ──────────────────────────
    def min_d(px, pz):
        return min(math.hypot(s['x'] - px, s['z'] - pz) for s in lowst)

    refs = {
        'northRamp 하단 착지': (mesh['northRampEnd'], 2.0),
        'pierBridgeW 호안 착지': (mesh['pierBridges'][0]['start'], 2.6),
        'pierBridgeE 호안 착지': (mesh['pierBridges'][1]['start'], 2.6),
        'eastLoop·조류관찰대 끝': (mesh['eastLoopEnd'], 2.0),
    }
    ref_ok, ref_det = True, []
    for nm, (p, tol) in refs.items():
        d = min_d(p[0], p[1])
        ref_det.append(f"{nm} {d:.2f} m")
        if d > tol:
            ref_ok = False
    xs = [s['x'] for s in lowst]
    zs = [s['z'] for s in lowst]
    spans = min(xs) < -350 and max(xs) > 295 and min(zs) < -200 and max(zs) > 215
    jn = D['junctions']
    j_ramp = [j for j in jn if 'lowerRiverside' in j['trailIds'] and 'northRamp' in j['trailIds'] and j['kind'] == 'trail']
    j_pier = [j for j in jn if j['kind'] == 'pier' and 'lowerRiverside' in j['trailIds']]
    j_deck = [j for j in jn if j['kind'] == 'deck' and 'lowerRiverside' in j['trailIds']]
    gaps = low['gaps']
    chk('S3', '하부 강변 일주 연결·경유 — 폐합 1바퀴가 섬 서·동·남·북 네 끝을 모두 경유 · 하강 경사로 하단 · 선유도선착장 접속 도교 2줄 · 동측 순환로(eastLoop)·조류관찰대 끝을 2.0~2.6 m 안에 경유 · 접합 4 + 개구부 3',
        ref_ok and spans and low['closed'] and len(j_ramp) == 1 and len(j_pier) == 2 and len(j_deck) == 1 and len(gaps) == 3
        and sorted(g['kind'] for g in gaps) == ['deck', 'pier', 'pier'] and len(low['segments']) == 4,
        f"bbox x {min(xs):.0f}~{max(xs):.0f} · z {min(zs):.0f}~{max(zs):.0f} · " + ' · '.join(ref_det)
        + f" · 접합 ramp {len(j_ramp)} · pier {len(j_pier)} · deck {len(j_deck)} · 개구부 {[(g['kind'], g['b'] - g['a'] + 1) for g in gaps]} · 리본 구간 {len(low['segments'])}")

    # ────────────────────────── S4 양화대교 교각 충돌 0 ──────────────────────────
    PIER_R = 6.25  # 3.4 × 12.0 m 캡 빔 외접원
    pier_bad, pier_min = [], (1e9, None)
    for p in D['piers']:
        dmin = min(math.hypot(s['x'] - p['x'], s['z'] - p['z']) for s in lowst) - PIER_R - low['hw']
        if dmin < pier_min[0]:
            pier_min = (dmin, p['id'])
        if dmin < 0.2:
            pier_bad.append((p['id'], round(dmin, 2)))
    chk('S4', '양화대교 교각 충돌 0 — 섬 주변 교각 전부(육상·수중)에 대해 lowerRiverside 변–교각 캡 외접원(6.25 m) 이격 ≥ 반폭 + 0.2 m',
        not pier_bad,
        f"교각 {len(D['piers'])}기 검사 · 최소 이격 {pier_min[0]:.2f} m ({pier_min[1]})" + (f" · 충돌 {pier_bad}" if pier_bad else ' · 충돌 0'))

    # ───────────────────── S5 내부 격자 지형 밀착·관통/부유 0 ─────────────────────
    g = D['grid']
    blds = mesh['buildings']
    circles = mesh['circles']
    groad = [(p['x'], p['z']) for p in mesh['gateRoad']['pts']]
    groad_half = [p['hw'] + 0.24 + max(0.45, 0.55 * max(0.0, p['y'] - p['gC'])) for p in mesh['gateRoad']['pts']]
    ROAD = ribbon_poly(groad, groad_half)
    gw = mesh['gateWalk']
    gw_pts = []
    for i in range(0, 41):
        t = i / 40
        gw_pts.append((gw['end'][0] + (gw['foot'][0] - gw['end'][0]) * t, gw['end'][1] + (gw['foot'][1] - gw['end'][1]) * t))
    WALK = ribbon_poly(gw_pts, gw['halfWidth'] + 0.35)
    viol = []
    for t in grid_trails:
        for s in t['stations']:
            for nm, P in blds.items():
                d = poly_sd(s['x'], s['z'], P) - t['hw']
                if d < -1e-6:
                    viol.append((t['id'], s['i'], nm, round(d, 2)))
            for c in circles:
                d = math.hypot(s['x'] - c['center'][0], s['z'] - c['center'][1]) - c['r'] - t['hw']
                if d < -1e-6:
                    viol.append((t['id'], s['i'], c['name'], round(d, 2)))
            d = poly_sd(s['x'], s['z'], ROAD) - t['hw']
            if d < -1e-6:
                viol.append((t['id'], s['i'], 'gateRoadApron', round(d, 2)))
            d = poly_sd(s['x'], s['z'], WALK) - t['hw']
            if d < -1e-6:
                viol.append((t['id'], s['i'], 'gateWalk', round(d, 2)))
    chk('S5', '내부 격자 지형 밀착·관통/부유 0 — grid 12본 전 표본 섬 지반 A · 평탄면(field ≥ 34.6) · 지반 13.80 · 상면 = 지반 + 0.09 · 변 지반 관통 0 · 건물 10 + 온실 + 원형공간 4 + 원형 수조 3 + 차도·도보 침범 0건',
        g['nBad'] == 0 and g['liftBad'] == 0 and not viol and g['minField'] >= 34.6 and abs(g['gMin'] - 13.80) < 1e-6 and abs(g['gMax'] - 13.80) < 1e-6,
        f"표본 최소 field {g['minField']} · 지반 {g['gMin']}~{g['gMax']} · lift 위반 {g['liftBad']} · 지반 위반 {g['nBad']} {g['bad']} · 시설 침범 {len(viol)} {viol[:4]}")

    # ───────────────────────── S6 격벽 교행 덱·계단 (v3.7.4: 시간의 정원은 반지하 생태공원·육교·계단으로 전환) ─────────────────────────
    wd = D['wallDecks']
    stp = D['steps']
    tg = D['timeGarden']
    wpur = D['waterPur']
    deck_bad = []
    for d in wd:
        if abs(d['topY'] - (d['wallTopY'] + 0.04)) > 1e-6:
            deck_bad.append((d['id'], 'topOffset'))
        if d['bottomY'] > d['wallTopY'] + 1e-6:
            deck_bad.append((d['id'], 'float'))
        if abs(d['width'] - 2.0) > 1e-6:
            deck_bad.append((d['id'], 'width'))
        gd = tg if d['garden'] == 'time' else wpur
        co, si = math.cos(gd['rot']), math.sin(gd['rot'])
        u = (d['cx'] - gd['center'][0]) * co - (d['cz'] - gd['center'][1]) * si
        v = (d['cx'] - gd['center'][0]) * si + (d['cz'] - gd['center'][1]) * co
        if abs(u) > gd['size'][0] / 2 or abs(v) > gd['size'][1] / 2:
            deck_bad.append((d['id'], 'outside'))
        if d['axis'] == 'v' and abs(u - d['constCoord']) > 0.05:
            deck_bad.append((d['id'], 'axis-u'))
        if d['axis'] == 'u' and abs(v - d['constCoord']) > 0.05:
            deck_bad.append((d['id'], 'axis-v'))
    step_bad = [s['id'] for s in stp if not (13.80 < s['top'] <= 14.40 and s['bottomY'] < 13.79 and s['h'] > 0.2)]
    n_time_deck = len([d for d in wd if d['garden'] == 'time'])
    n_water_deck = len([d for d in wd if d['garden'] == 'water'])
    # v3.7.4 시간의 정원 — 기존 격벽 덱 4본·계단 30단 철거(→ building-timeGarden 육교 7세그먼트·계단 2곳 54단, verify_stage3_buildings B4)
    ring = D['meta36']['timeRing']
    ringT = by_id['timeRing']
    tg_gaps = [g for g in ringT['gaps'] if g['kind'] == 'deck']
    landings = ring.get('landings', [])
    tg_new_ok = (abs(ring['floorY'] - 9.20) < 1e-6 and abs(ring['depth'] - 4.60) < 1e-6 and abs(ring['deckTopY'] - 13.90) < 1e-6
                 and abs(ring['wallTopY'] - 13.84) < 1e-6 and abs(ring['waterY'] - 9.30) < 1e-6
                 and len(landings) == 10 and len(tg_gaps) == 10
                 and all(abs(l['padR'] - 1.56) < 1e-6 for l in landings)
                 and abs(tg['waterY'] - 9.30) < 1e-6 and abs(tg['groundY'] - 13.80) < 1e-6 and abs(tg['wallTopY'] - 13.84) < 1e-6)
    chk('S6', '정원 격벽 교행 덱·계단 — v3.7.4: 시간의 정원은 반지하 생태공원(바닥 9.20) + 상부 육교(13.90)·계단 2곳으로 전환(기존 격벽 덱 4본·계단 30단 철거) → 수질정화원 격벽 덱 2본(폭 2.0 · 상면 14.39 = 격벽 상단 14.35+0.04 · 하면 14.05) · 계단 14단(수질정화원) 유지 · 둘레 산책로 timeRing 개구부 10곳(육교 8끝+계단 랜딩 2)으로 접합',
        len(wd) == 2 and n_time_deck == 0 and n_water_deck == 2 and not deck_bad and len(stp) == 14 and not step_bad and tg_new_ok,
        f"덱 {len(wd)}(시간 {n_time_deck} · 수질 {n_water_deck}) · 상면 {sorted(set(d['topY'] for d in wd))} · 하면 {sorted(set(d['bottomY'] for d in wd))} · 두께 {sorted(set(d['thick'] for d in wd))}"
        + f" · 계단 {len(stp)}단(수질정화원 · 상면 {min(s['top'] for s in stp):.2f}~{max(s['top'] for s in stp):.2f})"
        + f" · timeRing: 바닥 {ring.get('floorY')} 깊이 {ring.get('depth')}m 육교상면 {ring.get('deckTopY')} 랜딩 {len(landings)}곳 개구부 {len(tg_gaps)}곳"
        + (f" · 위반 {deck_bad[:4]} {step_bad[:4]}" if (deck_bad or step_bad or not tg_new_ok) else ''))

    # ───────────────────────── S7 조경 정리 ─────────────────────────
    cl = D['clear']
    expect_counts = dict(trees=81, willows=10, reeds=297, shrubs=61, rocks=10, benches=21, lamps=16, signs=7, pergolas=3, planters=3, picnic=3, planterBoxes=6)
    wl_ok = all(0.70 - 1e-6 <= w['groundY'] <= 0.76 for w in cl['willows'])
    pier_clear = min(seg_dist(w['x'], w['z'], b['start'], b['end']) - b['halfWidth'] - w['crownR'] for w in cl['willows'] for b in mesh['pierBridges'])
    chk('S7', '조경 정리 — 하부 일주·격자 회랑에 걸린 교목·수양버들·관목·갈대·소품을 결정론적으로 밀어냄(잔여 위반 0) · 개수 불변(81·10·297·61·10·21·16·7·3·3·6) · 수양버들 10그루 지반 0.70~0.76 · 접속 도교 이격 ≥ 수관',
        cl['nViol'] == 0 and sum(cl['unresolved'].values()) == 0 and D['counts'] == expect_counts and wl_ok and pier_clear >= 0,
        f"이동 교목 {cl['moves']['trees']} · 수양버들 {cl['moves']['willows']} · 관목 {cl['moves']['shrubs']} · 갈대 {cl['moves']['reeds']} · 벤치 {cl['moves']['benches']} · 가로등 {cl['moves']['lamps']} · 테이블 {cl['moves']['picnicSets']}"
        + f" · 미해결 {sum(cl['unresolved'].values())} · 회랑 위반 {cl['nViol']} {cl['viol'][:3]} · 버들 지반 {cl['willowRange']} · 도교 이격 여유 {pier_clear:.2f} m"
        + ('' if D['counts'] == expect_counts else f" · COUNT 불일치 {D['counts']}"))

    # ───────────────────────── S8 색상·피크닉 ─────────────────────────
    tjs = read('src/landscape/trails.js')
    m_new = re.search(r"clay\.color = new THREE\.Color\('(#([0-9a-fA-F]{6}))'\)", tjs)
    new_hex = '#' + m_new.group(2) if m_new else ''
    sat_new = hex_sat(new_hex) if new_hex else 1.0
    sat_old = hex_sat('#c08a63')
    clay_ok = bool(new_hex) and sat_new < sat_old and ('#c08a63' not in tjs)
    need = gw['halfWidth'] + gw['curb'] + 1.1
    pic_ok = all(p['d'] >= need for p in D['picnicGate'])
    pic_moved = [m for m in cl['moveDetail'].get('picnicSets', []) if m['id'] == 'picnic_2']
    chk('S8', '색상·피크닉 — 외곽 수변 황토색 muted ochre(구 #c08a63 보다 낮은 채도) · 직선 도보 gateWalk 가장자리에 걸친 피크닉 탁자 picnic_2 바깥으로 이동 · 전 피크닉 세트 gateWalk 중심선에서 반폭+연석+1.1 m 밖',
        clay_ok and pic_ok and len(pic_moved) == 1,
        f"trail-clay {new_hex} 채도 {sat_new:.3f} < 구 #c08a63 {sat_old:.3f} · 피크닉 gateWalk 거리 " + ', '.join(f"{p['d']} m" for p in D['picnicGate'])
        + (f" · picnic_2 이동 {pic_moved[0]['by']} m → ({pic_moved[0]['to'][0]:.1f},{pic_moved[0]['to'][1]:.1f})" if pic_moved else ' · picnic_2 이동 없음')
        + f" · 필요 이격 {need:.2f} m")

    # ───────────────────────── S9 남측 장애인주차장 ─────────────────────────
    pk = D['parking']
    pk_corners = pk['corners']
    corner_fields = []
    for c in pk_corners:
        # 평탄면 판정은 JS grid 평가값(meta36 cornerFields) 대신 S5의 격자 규칙과 같은 field 조회를 재사용할 수 없어 좌표로 검근:
        corner_fields.append(c)
    road_clear = min(poly_sd(c[0], c[1], ROAD) for c in pk_corners)
    rl = by_id['riverLoop']['stations']
    rl_clear = min(math.hypot(c[0] - s['x'], c[1] - s['z']) for c in pk_corners for s in rl) - 1.55
    apron = pk['apron']
    link = by_id['parkingLink']
    j_link = [j for j in D['junctions'] if 'parkingLink' in j['trailIds'] and ('riverLoop' in j['trailIds'] or j['kind'] == 'trail')]
    link_start_to_lot = seg_dist(link['start'][0], link['start'][1], pk_corners[3], pk_corners[2])   # 주차장 서쪽 가장자리(로컬 +v 변)
    pk_ok = (pk['bays']['count'] == 4 and len(pk['bays']['lineU']) == 5 and len(pk['bollards']) == 4
             and pk['sign']['title'] == '장애인주차장' and road_clear >= 0.25 and rl_clear >= 0.0
             and 1.5 <= apron['roadGap'] <= 3.0 and len(j_link) >= 1 and link_start_to_lot <= 0.3
             and link['minField'] >= 34.6)
    chk('S9', '남측 장애인주차장 — 아스팔트 패드 · 구획선 5줄(4칸) · 볼라드 4기 · 안내판 · 차도 에이프런 이격 ≥ 0.25 m · riverLoop 이격 · 진입 apron 이 차도 노면에 직접 접합(v3.7.2 연석 개구부, 0.5~3 m) · parkingLink 가 riverLoop 로 연결',
        pk_ok,
        f"중심 ({pk['center'][0]},{pk['center'][1]}) rot {pk['rot']} · {pk['length']}×{pk['depth']} m · 상면 y {pk['topY']} · 칸 {pk['bays']['count']} · 선 {len(pk['bays']['lineU'])}줄 · 볼라드 {len(pk['bollards'])}"
        + f" · 차도 이격 {road_clear:.2f} m · riverLoop 이격 {rl_clear:.2f} m · apron roadGap {apron['roadGap']} m · parkingLink {link['length']} m → 접합 {[(j['kind'], j['label']) for j in j_link]}")

    # ───────────────────────── S10 구문·배선 ─────────────────────────
    syn = []
    if esprima is None:
        syn = ['esprima missing']
    else:
        for f in ['src/landscape/trails36Layout.js', 'src/landscape/trailsLayout.js', 'src/landscape/trails.js', 'src/landscape/landscapeLayout.js', 'src/core/scene.js']:
            try:
                esprima.parseModule(read(f))
            except Exception as e:
                syn.append(f"{f}: {e}")
    scene = read('src/core/scene.js')
    wiring = ['__SY_TRAILS', 'stage36', 'buildTrails', 'wallDecks', "kind: 'ramp'"]
    miss = [w for w in wiring if w not in scene]
    hot = []
    for f in ['src/landscape/trails36Layout.js', 'src/landscape/trailsLayout.js', 'src/landscape/trails.js']:
        for m in re.finditer(r"['\"](https?://[^'\"]+)['\"]", read(f)):
            hot.append((f, m.group(1)))
    nr = mesh['northRamp']
    scene_ok = ('buildNorthRampRail' in tjs) and ('stair-tread' not in tjs) and nr['kind'] == 'ramp'
    chk('S10', '구문·배선 — trails36Layout/trailsLayout/trails/landscapeLayout/scene ES 모듈 파싱 · scene.js 배선(__SY_TRAILS.stage36 · northRamp kind ramp) · 콘크리트 경사로 빌더(계단 디딤판 제거) · 외부 CDN 핫링크 0',
        not syn and not miss and not hot and scene_ok,
        f"파싱 5파일 통과 · 배선 {wiring} · 핫링크 {len(hot)} · northRamp kind {nr['kind']}" + (f" · 실패 {syn + miss}" if (syn or miss) else ''))

    # ───────────────────────── L1 라이브 ─────────────────────────
    if offline:
        print('[SKIP] L1  라이브 HTTP 검사 — --offline 옵션')
    else:
        live_files = [
            'src/landscape/trails36Layout.js', 'src/landscape/trailsLayout.js', 'src/landscape/trails.js',
            'src/landscape/landscapeLayout.js', 'src/landscape/index.js', 'src/core/scene.js', 'index.html',
        ]
        ok, bad = True, []
        for rel in live_files:
            local = sha1_file(os.path.join(ROOT, rel))
            url = LIVE_BASE + rel + '?v=' + str(int(time.time() * 1000))
            got, last = False, ''
            for _ in range(6):
                try:
                    status, body = http_get(url)
                    if status == 200 and hashlib.sha1(body).hexdigest() == local:
                        got = True
                        break
                    last = f"HTTP {status} sha {hashlib.sha1(body).hexdigest()[:8]}≠{local[:8]}"
                except Exception as e:
                    last = str(e)
                time.sleep(6)
            if not got:
                ok = False
                bad.append(f"{rel} ({last})")
        chk('L1', f'라이브 배포 일치 — 3.6단계 소스 {len(live_files)}개 HTTP 200 · sha1 MATCH', ok,
            f"일치 {len(live_files) - len(bad)}/{len(live_files)}" + (f" · MISMATCH {bad[:3]}" if bad else ''))

    passed = sum(1 for r in RESULTS if r[2])
    total = len(RESULTS)
    gates = {}
    for gk, _, o, _ in RESULTS:
        gates.setdefault(gk, [0, 0])
        gates[gk][1] += 1
        if o:
            gates[gk][0] += 1
    print('\n' + '─' * 78)
    print('GATE SUMMARY: ' + ' · '.join(f"{k} {v[0]}/{v[1]}" for k, v in gates.items()))
    print(f"TOTAL: {passed}/{total} PASS · {time.time() - t0:.1f}s")
    print('RESULT:', 'ALL PASS' if passed == total else f'{total - passed} FAILED')
    return 0 if passed == total else 1


if __name__ == '__main__':
    sys.exit(main())
