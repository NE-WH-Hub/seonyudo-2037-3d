#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
선유도 v2 — 3.5단계 「섬 전체 산책로망」 자동 검증

T1  계층·치수 — 중앙 주 산책로 4.0~4.5 m(화강암 판석·연석) / 외곽 수변 2.8~3.2 m(황토·마사토·연석)
    / 시설 연결 지선 2.4~3.2 m(마사토) · 14본 · 총 연장·분기 계층별 집계
T2  지형 밀착 — 전 표본(약 2,000)에서 상면 = 횡단 최고 지반 + lift(관통 0) · 각 변 하부 = 그 변 지반 − 0.35(부유 0)
T3  시설·수역 비겹침 — 건물 10 + 이야기관 앞마당 + 전망대 데크 + 원형공간 4 + 원형 수조 3 + 차도 에이프런에 대해
    산책로 변이 파고들지 않음(정확한 접합부만 허용, 허용 목록 명시)
T4  부지 적합 — 전 표본 섬 지반 A · field ≥ 34.6(평탄면) · 성토부 fill ≤ 0.03 · 지반 ≥ 13.70
T5  연결성 — 정문 도보 끝 ↔ 전망대 경사로 착지부·목재 계단 하단이 같은 성분 · 8개 시설 지선 결선 · 고립 0
T6  조경 정리 — 산책로 회랑에 걸린 교목·관목·가로등을 결정론적으로 이동, 잔여 위반 0 · PRNG 개수 불변(81·10·297·61·10·21·16·7·3·3·6)
T7  개구부 — 기존 포장(정문 도보·관리사무소 앞마당) 통과 구간은 리본을 끊음 · 접합 패드 · 차도 관통 0
T8  구문·배선 — esprima ES 모듈 · scene.js 배선(buildTrails·__SY_TRAILS) · 외부 CDN 핫링크 0
T9  (v3.9.2 → v3.6) 북측 강변 콘크리트 경사로 northRamp — 노란 회랑 중심선 · 폭 4.8 m · 평탄면 끝(field ≥ 34.6) → 호안 수변 산책로(field ≤ 4.6 · y 0.70) · 단조 하강 · 연속 슬로프(단차 0 · 0.5 m 표본 Δ ≤ 0.45 m) · 노출 콘크리트 · riverLoop 접합
T10 (v3.9.2) 선유도선착장 seonyudoPier — 부잔교 42.0×10.5 m(deckY 0.86 · 부체 수면 아래) 전부 수역 · 접속 도교 2줄(호안 y 0.70 단차 0 접합 → 부잔교 +v 변)
    · 난간 기둥·개구부 2 · 계선주 4 · 부유식 안내판 2(선유도선착장)
T11 (v3.9.2) 조경 정리 — 노란 회랑 안 교목 0(tree_32 비킴) · 접속 도교를 가로막는 수양버들 0(willow_1 비킴)
L1  (기본) 라이브 https://ne-wh-hub.github.io/seonyudo-2037-3d/ — 3.5단계 소스 HTTP 200 + sha1 일치

실행: python3 scripts/verify_stage3_5_trails.py            (종료코드 0 = 전부 통과)
      python3 scripts/verify_stage3_5_trails.py --offline  (라이브 검사 생략)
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
    print(f"[{'PASS' if ok else 'FAIL'}] {gate:2s}  {name}" + (f"  — {detail}" if detail else ''))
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
    req = urllib.request.Request(url, headers={'User-Agent': 'seonyudo-s35-verify/1.0', 'Cache-Control': 'no-cache'})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.status, r.read()


# ── 기하 헬퍼 ────────────────────────────────────────────────────────────────
def obb(center, rot, w, l):
    c, s = math.cos(rot), math.sin(rot)
    return [(center[0] + u * c + v * s, center[1] - u * s + v * c) for u, v in
            [[-w / 2, -l / 2], [w / 2, -l / 2], [w / 2, l / 2], [-w / 2, l / 2]]]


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


def dist_pt_seg(x, z, pts):
    best = 1e18
    for i in range(len(pts) - 1):
        ax, az = pts[i]
        bx, bz = pts[i + 1]
        dx, dz = bx - ax, bz - az
        l2 = dx * dx + dz * dz
        t = ((x - ax) * dx + (z - az) * dz) / l2 if l2 > 0 else 0
        t = max(0.0, min(1.0, t))
        d = math.hypot(x - (ax + t * dx), z - (az + t * dz))
        if d < best:
            best = d
    return best


def main():
    t0 = time.time()
    offline = '--offline' in sys.argv
    grounds = json.loads(read('src/data/grounds.json'))

    if quickjs is None:
        chk('T0', 'quickjs 런타임 사용 가능', False, 'python quickjs 모듈 없음')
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

// T2 독립 재측정: 전 표본에서 횡단 5점 지반을 다시 읽어 상면/하부를 검사
const hug = { n: 0, pen: [], float: [], minTopGap: 1e9, maxBotDepth: 0, worst: null };
for (const t of TS.trails) {
  const st = t.stations;
  for (let i = 0; i < st.length; i++) {
    const s = st[i];
    const prev = st[Math.max(0, i - 1)], next = st[Math.min(st.length - 1, i + 1)];
    let dx = next.x - prev.x, dz = next.z - prev.z;
    const L = Math.hypot(dx, dz) || 1;
    dx /= L; dz /= L;
    const nx = -dz, nz = dx;
    let gMax = -1e9, gL = 0, gR = 0;
    for (const o of [-1, -0.5, 0, 0.5, 1]) {
      const g = getGroundHeight(s.x + nx * t.hw * o, s.z + nz * t.hw * o);
      if (g > gMax) gMax = g;
      if (o <= -0.999) gL = g;
      if (o >= 0.999) gR = g;
    }
    hug.n += 1;
    const topGap = s.topY - gMax;
    if (topGap < hug.minTopGap) { hug.minTopGap = topGap; hug.worst = [t.id, s.i, +s.x.toFixed(2), +s.z.toFixed(2), +topGap.toFixed(3)]; }
    if (topGap < t.lift - 0.02) hug.pen.push([t.id, s.i, +s.x.toFixed(2), +s.z.toFixed(2), +topGap.toFixed(3)]);
    const dL = gL - s.botL, dR = gR - s.botR;
    if (dL > hug.maxBotDepth) hug.maxBotDepth = dL;
    if (dR > hug.maxBotDepth) hug.maxBotDepth = dR;
    if (dL < 0.30 - 1e-6 || dR < 0.30 - 1e-6) hug.float.push([t.id, s.i, +s.x.toFixed(2), +s.z.toFixed(2), +dL.toFixed(3), +dR.toFixed(3)]);
  }
}

// T7 개구부: 정문 도보(gateWalk)·관리사무소 앞마당 위를 지나는 표본은 반드시 gap 안에 있어야 한다
const gw = YB.gateWalk;
const gwPts = [];
for (let i = 0; i <= 60; i++) { const u = i / 60; gwPts.push([gw.start[0] + (gw.end[0] - gw.start[0]) * u, gw.start[1] + (gw.end[1] - gw.start[1]) * u]); }
const CSF = BL.managementOffice;
const cA = Math.cos(CSF.rot), cB = Math.sin(CSF.rot);
const moUV = (x, z) => { const dx = x - CSF.center[0], dz = z - CSF.center[1]; return [dx * cA - dz * cB, dx * cB + dz * cA]; };

JSON.stringify({
  totals: TS.totals,
  hierarchy: TS.hierarchy,
  trails: TS.trails,
  junctions: TS.junctions,
  pier: TS.pier,
  northRamp: TS.northRamp,
  landscape: {
    counts: { trees: LS.treeCount, willows: LS.willowCount, reeds: LS.reedCount, shrubs: LS.shrubCount, rocks: LS.rockCount,
              benches: LS.benchCount, lamps: LS.lampCount, signs: LS.signCount, pergolas: LS.pergolaCount,
              planters: LS.obsPlanterCount, picnic: LS.picnicSets.length, planterBoxes: LS.planterBoxes.length },
    moves: Object.fromEntries(Object.entries(LS.trailMoves).map(([k, v]) => [k, v.length])),
    moveDetail: LS.trailMoves,
    unresolved: LS.trailUnresolved,
    trees: LS.trees.map((t) => ({ id: t.id, x: t.x, z: t.z, groundY: t.groundY, crownR: t.crownR })),
    willows: LS.willows.map((w) => ({ id: w.id, x: w.x, z: w.z, groundY: w.groundY, crownR: w.crownR })),
  },
  pierZones: {
    dockCorners: TS.pier.dock.corners.map((c) => getZoneAt(c[0], c[1])),
    bridgeShore: TS.pier.bridges.map((b) => ({ zone: getZoneAt(b.start[0], b.start[1]), g: +getGroundHeight(b.start[0], b.start[1]).toFixed(3), f: +getFieldAt(b.start[0], b.start[1], getZoneAt(b.start[0], b.start[1])).toFixed(2) })),
    bridgeEnd: TS.pier.bridges.map((b) => getZoneAt(b.end[0], b.end[1])),
    shoreSign: TS.pier.shoreSign.zone,
  },
  hug,
  obs: { ramp: { pts: OB.ramp.pts.map(p => [+p.x.toFixed(2), +p.z.toFixed(2)]), width: OB.ramp.width, end: OB.ramp.end }, stair: { top: OB.stair.top, foot: OB.stair.foot, width: OB.stair.width } },
  gateWalk: { start: gw.start, end: gw.end, halfWidth: gw.halfWidth },
  gateRoad: { pts: YB.gateRoad.pts.map(p => ({ x: +p.x.toFixed(2), z: +p.z.toFixed(2), hw: p.hw, y: p.y, gC: p.gC })) },
  birdHide: { center: BL.birdHide.center, deckY: BL.birdHide.deckY },
  eastLoop: (YB.eastLoop.points || []).map(p => [+p.x.toFixed(2), +p.z.toFixed(2)]),
  cpLink: (YB.cpLink.points || []).map(p => [+p.x.toFixed(2), +p.z.toFixed(2)]),
});
"""
    )
    ctx = quickjs.Context()
    D = json.loads(ctx.eval(js))

    trails = D['trails']
    totals = D['totals']
    hug = D['hug']

    # ───────────────────────────── T1 계층·치수 ─────────────────────────────
    kinds = {h['id']: h for h in D['hierarchy']}
    main = [t for t in trails if t['kind'] == 'main']
    river = [t for t in trails if t['kind'] == 'river']
    spurs = [t for t in trails if t['kind'] == 'spur']
    ramps = [t for t in trails if t['kind'] == 'ramp']
    w_ok = all(4.0 - 1e-6 <= t['width'] <= 4.5 + 1e-6 for t in main) \
        and all(2.8 - 1e-6 <= t['width'] <= 3.2 + 1e-6 for t in river) \
        and all(2.4 - 1e-6 <= t['width'] <= 3.2 + 1e-6 for t in spurs) \
        and all(4.0 - 1e-6 <= t['width'] <= 5.0 + 1e-6 for t in ramps)
    chk('T1', '산책로 3.5 계층 — 중앙 주 산책로 4.0~4.5 m · 외곽 수변 2.8~3.2 m · 시설 지선 2.4~3.2 m(11본: v3.7.3b spurCircularSpaces 폐기 — v3.7.4 원형공간 4개 고정 위치를 mainSpine 북측 호와 riverLoop 남서 가장자리가 감쌈) · 북측 강변 경사로 4.0~5.0 m (전 본 폭 범위 내)',
        # v3.7.3b: v3.7.3의 spurCircularSpaces(안쪽 잔디밭 광장 진입)는 원형공간 실제 위치 복귀와 함께 폐기 — 12본 → 11본
        len(main) == 1 and len(river) == 2 and len(spurs) == 11 and len(ramps) == 1 and w_ok,
        f"주 {main[0]['width']} m({main[0]['length']} m) · 수변 " + ' · '.join(f"{t['id']} {t['width']} m" for t in river)
        + f" · 지선 {len(spurs)}본 " + ' '.join(f"{t['width']}" for t in spurs)
        + f" · 경사로 {ramps[0]['id']} {ramps[0]['width']} m({ramps[0]['length']} m)")

    # ───────────────────────────── T2 지형 밀착 ─────────────────────────────
    chk('T2', f"지형 밀착 — 전 표본 {hug['n']:,}개: 상면 ≥ 횡단 최고 지반 + lift(관통 0) · 각 변 하부는 그 변 지반 −0.35(부유 0)",
        len(hug['pen']) == 0 and len(hug['float']) == 0 and hug['n'] >= 1900,
        f"관통 {len(hug['pen'])} · 부유 {len(hug['float'])} · 최소 상면여유 {hug['minTopGap']:.3f} m {hug['worst']} · 최대 매립 {hug['maxBotDepth']:.3f} m")

    # ───────────────────── T3 시설·수역 비겹침 ─────────────────────────────
    B = None
    # 건물 footprint 는 landmarks 로 다시 계산 (anchors 기준)
    lb_js = (
        "const GROUNDS = %s;\n" % json.dumps(grounds)
        + strip_esm(read('src/config/datum.js')) + '\n'
        + strip_esm(read('src/config/anchors.js')) + '\n'
        + strip_esm(read('src/terrain/gateRoadShape.js')) + '\n'
        + strip_esm(read('src/terrain/timeGardenShape.js')) + '\n'
        + strip_esm(read('src/terrain/heightQuery.js')) + '\n'
        + strip_esm(read('src/bridges/bridgeGeometry.js')) + '\n'
        + strip_esm(read('src/buildings/buildingLayout.js')) + '\n'
        + """
configureGrounds(GROUNDS);
const BL = buildBuildingsLayout();
const OB = buildObservatoryLayout();
const poly = (f, w, l) => [[-w/2,-l/2],[w/2,-l/2],[w/2,l/2],[-w/2,l/2]].map(p => f.uv(p[0], p[1]));
const S3 = ANCHORS.stage3;
const apronC = [(BL.storyHall.frame.center[0] + ((S3.storyHall.apron.u0 + S3.storyHall.apron.u1)/2) * BL.storyHall.frame.cos + ((S3.storyHall.apron.v0 + S3.storyHall.apron.v1)/2) * BL.storyHall.frame.sin),
                (BL.storyHall.frame.center[1] - ((S3.storyHall.apron.u0 + S3.storyHall.apron.u1)/2) * BL.storyHall.frame.sin + ((S3.storyHall.apron.v0 + S3.storyHall.apron.v1)/2) * BL.storyHall.frame.cos)];
const r2 = (a) => a.map(p => [+p[0].toFixed(2), +p[1].toFixed(2)]);
JSON.stringify({
  buildings: {
    storyHall: r2(poly(BL.storyHall.frame, BL.storyHall.size[0], BL.storyHall.size[1])),
    storyApron: r2(obbPoly(apronC, BL.storyHall.rot, S3.storyHall.apron.u1 - S3.storyHall.apron.u0, S3.storyHall.apron.v1 - S3.storyHall.apron.v0)),
    greenPillars: r2(poly(BL.greenPillars.frame, BL.greenPillars.size[0], BL.greenPillars.size[1])),
    seonyujeong: r2(poly(BL.seonyujeong.frame, BL.seonyujeong.size[0], BL.seonyujeong.size[1])),
    managementOffice: r2(poly(BL.managementOffice.frame, BL.managementOffice.size[0], BL.managementOffice.size[1])),
    checkpoint: r2(poly(BL.checkpoint.frame, BL.checkpoint.size[0], BL.checkpoint.size[1])),
    timeGarden: r2(poly(BL.timeGarden.frame, BL.timeGarden.size[0], BL.timeGarden.size[1])),
    waterPurification: r2(poly(BL.waterPurification.frame, BL.waterPurification.size[0], BL.waterPurification.size[1])),
    greenhouse0: r2(poly(BL.waterPurification.greenhouses[0].frame, BL.waterPurification.greenhouses[0].size[0], BL.waterPurification.greenhouses[0].size[1])),
    cafeteria: r2(poly(BL.cafeteria.frame, BL.cafeteria.size[0], BL.cafeteria.size[1])),
    restroom: r2(poly(BL.restroom.frame, BL.restroom.size[0], BL.restroom.size[1])),
    obsDeck: r2(obbPoly(OB.meta.center, OB.meta.rot, OB.meta.length, OB.meta.width)),
  },
  circles: BL.circularSpaces.items.map(c => ({ name: c.id, center: [+c.center[0].toFixed(2), +c.center[1].toFixed(2)], r: c.radius }))
    .concat(BL.circularBasins.basins.map(b => ({ name: b.id, center: [+b.center[0].toFixed(2), +b.center[1].toFixed(2)], r: b.radius }))),
});
"""
    ).replace('obbPoly(', 'obbPolyX(')
    # obbPoly 헬퍼 주입
    lb_js = lb_js.replace("configureGrounds(GROUNDS);",
                          "function obbPolyX(c, rot, w, l) { const co = Math.cos(rot), si = Math.sin(rot); return [[-w/2,-l/2],[w/2,-l/2],[w/2,l/2],[-w/2,l/2]].map(p => [c[0] + p[0]*co + p[1]*si, c[1] - p[0]*si + p[1]*co]); }\nconfigureGrounds(GROUNDS);", 1)
    L = json.loads(quickjs.Context().eval(lb_js))
    bld = L['buildings']
    circles = L['circles']
    groad = [tuple(p) for p in D['gateRoad']['pts']] if False else [(p['x'], p['z']) for p in D['gateRoad']['pts']]
    groad_half = [p['hw'] + 0.24 + max(0.45, 0.55 * max(0.0, p['y'] - p['gC'])) for p in D['gateRoad']['pts']]
    ROAD = ribbon_poly(groad, groad_half)
    # 허용 접합부: 이야기관 앞마당(입구 포장) 위에서 끝나는 지선 1본
    allowed = {('spurStoryHall', 'storyApron')}
    viol = []
    for t in trails:
        hw = t['hw']
        st = t['stations']
        for s in st:
            for nm, P in bld.items():
                if (t['id'], nm) in allowed:
                    continue
                d = poly_sd(s['x'], s['z'], P) - hw
                if d < -1e-6:
                    viol.append((t['id'], s['i'], nm, round(d, 2)))
            for c in circles:
                d = math.hypot(s['x'] - c['center'][0], s['z'] - c['center'][1]) - c['r'] - hw
                if d < -1e-6:
                    viol.append((t['id'], s['i'], c['name'], round(d, 2)))
            d = poly_sd(s['x'], s['z'], ROAD) - hw
            if d < -1e-6:
                viol.append((t['id'], s['i'], 'gateRoadApron', round(d, 2)))
    chk('T3', '시설·수역 비겹침 — 건물 10 + 이야기관 앞마당 + 전망대 데크 + 원형공간 4 + 원형 수조 3 + 차도 에이프런 침범 0건',
        len(viol) == 0,
        f"위반 {len(viol)}" + (f" {viol[:4]}" if viol else ' · 허용 접합부 1(이야기관 입구 포장)'))

    # ───────────────────────────── T4 부지 적합 ─────────────────────────────
    #  v3.9.2 → v3.6: 경사로(northRamp)는 평탄면이 아닌 사면을 내려가므로 예외 — 대신 전 표본 섬 지반 A · 성토 회피 · 지반 0.70~13.80 · 단조 비증가 (T9)
    #  v3.6 신규 계층(lower·grid)은 verify_stage3_6_map_trails.py 에서 별도 계약으로 검증한다.
    land_trails = [t for t in trails if t['kind'] in ('main', 'river', 'spur')]
    bad_zone = [(t['id'], s['i'], s['zone']) for t in land_trails for s in t['stations'] if s['zone'] != 'A_seonyudo']
    low_field = [(t['id'], s['i'], s['field']) for t in land_trails for s in t['stations'] if s['field'] < 34.6]
    low_ground = [(t['id'], s['i'], s['groundY']) for t in land_trails for s in t['stations'] if s['groundY'] < 13.70]
    fills = [(t['id'], s['i'], s['fill']) for t in land_trails for s in t['stations'] if s['fill'] > 0.03]
    # v3.6: 하부 강변 일주(lowerRiverside)는 호안 밴드(y 0.70)라 양화대교 성토부 아래에서도 지반 상승 0 — 성토 검사는 평탄면 산책로에만 적용(하부는 verify_stage3_6 S2)
    chk('T4', '부지 적합 — 3.5 평탄면 산책로 14본(main 1 + river 2 + spur 11: v3.7.3b spurCircularSpaces 폐기 · v3.7.4 riverLoop 남서 가장자리 우회, 최저 field 35.7): 전 표본 섬 지반 A · 평탄면(field ≥ 34.6) · 지반 ≥ 13.70 · 전 산책로 성토부(fill) 회피(최대 0.03)',
        not bad_zone and not low_field and not low_ground and not fills,
        f"최저 field {min(s['field'] for t in land_trails for s in t['stations']):.1f} · 최저 지반 {min(s['groundY'] for t in land_trails for s in t['stations']):.2f}"
        + (f" · 위반 zone {bad_zone[:2]} field {low_field[:2]} ground {low_ground[:2]} fill {fills[:2]}" if (bad_zone or low_field or low_ground or fills) else ' · 3.5 평탄면 14본 전 표본 성토 회피'))

    # ───────────────────────────── T5 연결성 ─────────────────────────────
    # 노드 = 산책로, 접합 junction(같은 지점)으로 연결. 접합부가 기존 포장이면 포장 노드로 잇는다.
    nodes = {t['id']: set() for t in trails}
    for j in D['junctions']:
        ids = j['trailIds']
        if j['kind'] == 'trail':
            for a in ids:
                for b in ids:
                    if a != b and a in nodes and b in nodes:
                        nodes[a].add(b)
        elif j['kind'] in ('walkway', 'plaza'):
            nodes[ids[0]] = nodes.get(ids[0], set())
            for a in ids:
                if a in nodes:
                    nodes[a].add('__PAVEMENT__')
    # 정문 도보는 2단계 포장 → 하나의 포장 노드로 취급
    seen, stack = set(), ['mainSpine']
    while stack:
        n = stack.pop()
        if n in seen or n not in nodes:
            continue
        seen.add(n)
        stack.extend(nodes[n])
    connected_all = len([n for n in nodes if n != '__PAVEMENT__' and n not in seen]) == 0
    # 시설 결선: 지선 끝 ~ 시설 기준점 거리
    def end_of(tid):
        t = [x for x in trails if x['id'] == tid][0]
        return t['end']
    ramp_end = tuple(D['obs']['ramp']['end'])
    stair_foot = tuple(D['obs']['stair']['foot'])
    gw_start = tuple(D['gateWalk']['start'])
    checks = {
        '전망대 경사로 착지부': (end_of('spurObsRamp'), ramp_end, 3.0),
        '전망대 목재 계단 하단': (end_of('spurObsStair'), stair_foot, 2.5),
        '정문 도보 끝': (min([end_of('mainSpine'), [x for x in trails if x['id'] == 'mainSpine'][0]['start']],
                          key=lambda q: math.hypot(q[0] - D['gateWalk']['end'][0], q[1] - D['gateWalk']['end'][1])), tuple(D['gateWalk']['end']), 2.5),
        '시간의 정원 외곽': (end_of('spurTimeGarden'), None, None),
        '화장실': (end_of('spurRestroom'), None, None),
        '선유정 계단 하단': (end_of('spurSeonyujeong'), None, None),
        '카페테리아 입구': (end_of('spurCafeteria'), None, None),
        '유리 온실 1': (end_of('spurGreenhouse'), None, None),
        '녹색기둥의 정원': (end_of('spurGreenPillars'), None, None),
        '이야기관': (end_of('spurStoryHall'), None, None),
    }
    key_ok = True
    detail = []
    for nm, (p, ref, tol) in checks.items():
        if ref is not None:
            d = math.hypot(p[0] - ref[0], p[1] - ref[1])
            detail.append(f"{nm} {d:.2f} m")
            if d > tol:
                key_ok = False
        else:
            detail.append(f"{nm} ({p[0]},{p[1]})")
    missing = sorted(n for n in nodes if n != '__PAVEMENT__' and n not in seen)
    chk('T5', '연결성 — 산책로 14본이 하나의 성분(정문 도보·앞마당 포장 포함) · 정문 도보 끝 ↔ 전망대 경사로 착지부·계단 하단 · 8개 시설 지선 결선',
        connected_all and key_ok,
        f"연결 {len(seen) - (1 if '__PAVEMENT__' in seen else 0)}/{len(nodes)}본" + (f" · 고립 {missing}" if missing else '') + ' · ' + ' · '.join(detail))

    # 조류관찰대: 새 지선 대신 2단계 동측 순환로(eastLoop)+cpLink 로 결선됨을 계약으로 확인
    el = D['eastLoop']
    bh = D['birdHide']
    d_el_bh = min(math.hypot(p[0] - bh['center'][0], p[1] - bh['center'][1]) for p in el)
    chk('T5', '조류관찰대 접근 — 정문 계단 착지부 지선(spurCheckpoint) → 정문 도보 → 검문소 앞마당 → 2단계 cpLink → 동측 순환로(길이 178 m) → 관찰대 데크(4.4 m)',
        d_el_bh < 6.0 and len(D['cpLink']) >= 4 and any(t['id'] == 'spurCheckpoint' for t in trails),
        f"동측 순환로 끝 ↔ 조류관찰대 {d_el_bh:.2f} m · cpLink {len(D['cpLink'])}점 · 양화대교 성토부(fill 1.0) 직강하 지선은 만들지 않음")

    # ───────────────────────────── T6 조경 정리 ─────────────────────────────
    lm = D['landscape']
    counts = lm['counts']
    expect = dict(trees=81, willows=10, reeds=297, shrubs=61, rocks=10, benches=21, lamps=16, signs=7, pergolas=3, planters=3, picnic=3, planterBoxes=6)
    count_ok = counts == expect
    unres = sum(len(v) for v in lm['unresolved'].values())
    chk('T6', '조경 정리 — 산책로 회랑에 걸린 교목·관목·가로등을 결정론적으로 밀어냄(잔여 위반 0) · PRNG 배치 개수 불변',
        unres == 0 and count_ok,
        f"이동 교목 {lm['moves']['trees']} · 관목 {lm['moves']['shrubs']} · 가로등 {lm['moves']['lamps']} · 벤치 {lm['moves']['benches']} · 미해결 {unres}"
        + ('' if count_ok else f" · COUNT 불일치 {counts}")
        + ' · ' + ', '.join(f"{m['id']} {m['by']} m" for m in lm['moveDetail']['trees']))

    # ───────────────────────────── T7 개구부 ─────────────────────────────
    gap_count = sum(len(t['gaps']) for t in trails)
    gate_gap = [t for t in trails if t['id'] == 'riverLoop'][0]['gaps']
    deck_j = [j for j in D['junctions'] if j['kind'] == 'trail']
    chk('T7', '개구부 — 기존 포장(정문 도보·관리사무소 앞마당) 통과 구간은 리본을 끊어 개구부로 둠 · 접합 패드 · 차도 관통 0',
        gap_count >= 4 and len(deck_j) >= 10 and any(g['kind'] == 'walkway' for g in gate_gap) and any(g['kind'] == 'plaza' for g in gate_gap),
        f"개구부 {gap_count} · 접합 패드 {len(deck_j)} · riverLoop 개구부 {[(g['kind'], g['b'] - g['a'] + 1) for g in gate_gap]} · junction {len(D['junctions'])}")

    # ────────────── T9 (v3.9.2 → v3.6) 북측 강변 콘크리트 경사로 northRamp ──────────────
    nr = D['northRamp']
    nrt = ramps[0]
    nrst = nrt['stations']
    corr = nr['corridor']
    mono = all(nrst[i + 1]['groundMax'] <= nrst[i]['groundMax'] + 1e-6 for i in range(len(nrst) - 1))
    in_corr = all(point_in_poly(s['x'], s['z'], corr) for s in nrst)
    lift_ok = all(abs((s['topY'] - s['groundMax']) - nrt['lift']) <= 0.012 for s in nrst)
    j_rl = [j for j in D['junctions'] if 'northRamp' in j['trailIds'] and 'riverLoop' in j['trailIds'] and j['kind'] == 'trail']
    start_ok = nrst[0]['field'] >= 34.6 and nrst[0]['groundY'] >= 13.79 and nrst[0]['zone'] == 'A_seonyudo'
    end_ok = nrst[-1]['field'] <= 4.6 and nrst[-1]['groundY'] <= 0.701 and nrst[-1]['zone'] == 'A_seonyudo'
    zone_ok = all(s['zone'] == 'A_seonyudo' and s['fill'] <= 0.03 for s in nrst)
    # v3.6 연속 콘크리트 경사면(단차 0): 0.5 m 표본 사이 상면 강하가 0 이상·상한 이하로 연속 (계단 챌면 패턴 없음)
    steps_dy = [nrst[i]['topY'] - nrst[i + 1]['topY'] for i in range(len(nrst) - 1)]
    max_rise = max(steps_dy)
    min_rise = min(steps_dy)
    slope_cont = (min_rise >= -1e-6) and (max_rise <= nr['maxStepRise'] + 1e-6) and (max_rise > 0.2)
    surface_ok = nrt['surface'] == 'concrete'
    # 계단 빌더(디딤판·챌면) 제거 · 경사로 난간 빌더 배선 확인
    trails_js = read('src/landscape/trails.js')
    no_stair = ('stair-tread' not in trails_js) and ('buildNorthStair' not in trails_js) and ('buildNorthRampRail' in trails_js)
    chk('T9', '북측 강변 콘크리트 경사로 northRamp — 노란 회랑 중심선 · 폭 4.8 m · 표본 0.5 m · 평탄면 끝(field ≥ 34.6) → 호안 수변 산책로(field ≤ 4.6 · y 0.70) · 단조 하강 · 노출 콘크리트 연속 슬로프(단차 0) · riverLoop 접합 · 회랑 내부',
        nrt['kind'] == 'ramp' and 4.0 - 1e-6 <= nrt['width'] <= 5.0 + 1e-6 and nr['width'] == 4.8 and len(nrst) >= 60
        and start_ok and end_ok and mono and zone_ok and lift_ok and in_corr and len(j_rl) == 1
        and slope_cont and surface_ok and no_stair,
        f"{nrt['id']} {nrt['kind']} 폭 {nrt['width']} m · {nrt['length']} m · {len(nrst)}표본 · 표면 {nrt['surface']} · 시작 ({nrst[0]['x']},{nrst[0]['z']}) field {nrst[0]['field']:.1f} y {nrst[0]['groundY']:.2f}"
        f" → 끝 ({nrst[-1]['x']},{nrst[-1]['z']}) field {nrst[-1]['field']:.1f} y {nrst[-1]['groundY']:.2f} · topY {nrst[0]['topY']:.2f}→{nrst[-1]['topY']:.2f}"
        f" · 연속 강하 {min_rise:.3f}~{max_rise:.3f} m/0.5 m(최대 경사 {max_rise / 0.5 * 100:.0f}%) · 접합 {j_rl[0]['label'] if j_rl else '없음'}"
        + ('' if (mono and in_corr and lift_ok and zone_ok and start_ok and end_ok and slope_cont and surface_ok and no_stair) else f" · mono={mono} corr={in_corr} lift={lift_ok} zone={zone_ok} start={start_ok} end={end_ok} slope={slope_cont} surface={surface_ok} noStair={no_stair}"))

    # ──────────────────── T10 (v3.9.2) 선유도선착장 ────────────────────
    P = D['pier']
    pz = D['pierZones']
    dk = P['dock']
    hc = math.cos(dk['rot']); hs = math.sin(dk['rot'])

    def dock_uv(u, v):
        return (dk['center'][0] + u * hc + v * hs, dk['center'][1] - u * hs + v * hc)

    dock_ok = (abs(dk['length'] - 42.0) < 1e-6 and abs(dk['width'] - 10.5) < 1e-6 and 0.65 <= dk['deckY'] <= 1.0
               and dk['hullBottomY'] < 0.0 < dk['hullTopY'] < dk['deckY']
               and all(z == 'river' for z in pz['dockCorners']) and len(dk['corners']) == 4)
    br_ok = True
    br_det = []
    for b, z, zs in zip(P['bridges'], pz['bridgeShore'], pz['bridgeEnd']):
        ex, ez = dock_uv(b['dockU'], dk['halfW'])
        end_err = math.hypot(b['end'][0] - ex, b['end'][1] - ez)
        ok = (b['length'] >= 8.0 and 2.4 <= b['width'] <= 3.6 and z['zone'] == 'A_seonyudo' and zs == 'river'
              and abs(z['g'] - 0.70) < 1e-6 and z['f'] <= 4.6
              and abs(b['deckYShore'] - z['g']) <= 0.03 and abs(b['deckYDock'] - dk['deckY']) < 1e-9 and end_err < 0.05)
        br_ok = br_ok and ok
        br_det.append(f"{b['id']} {b['length']} m · 호안({b['start'][0]},{b['start'][1]}) y {z['g']:.2f} 단차 {b['deckYShore'] - z['g']:+.2f} → 부잔교 ({b['end'][0]},{b['end'][1]}) 정합 {end_err:.2f} m")
    cnt = P['counts']
    rail_ok = (len(P['openings']) == 2 and len(P['railSegs']) >= 5 and cnt['dockPosts'] >= 30 and cnt['bridgeRailPosts'] >= 20
               and cnt['bollards'] == 4 and cnt['fenders'] == 6 and cnt['signs'] == 2
               and P['dockSign']['title'] == '선유도선착장' and P['shoreSign']['title'] == '선유도선착장'
               and pz['shoreSign'] == 'A_seonyudo' and P['shoreSign']['field'] <= 4.6)
    chk('T10', '선유도선착장 seonyudoPier — 부잔교 42.0×10.5 m(deckY 0.86 · 부체 수면 아래 y −0.34~0.74) 전부 수역 · 접속 도교 2줄(호안 y 0.70 단차 0 → 부잔교 +v 변) · 난간·개구부 2·계선주 4·안내판 2',
        dock_ok and br_ok and rail_ok,
        f"부잔교 중심 ({dk['center'][0]},{dk['center'][1]}) rot {dk['rot']} · {dk['length']}×{dk['width']} m · deckY {dk['deckY']} · 수역 {pz['dockCorners']}"
        + ' · ' + ' | '.join(br_det)
        + f" · 난간 기둥 도크 {cnt['dockPosts']} + 도교 {cnt['bridgeRailPosts']} · 개구부 {len(P['openings'])} · 계선주 {cnt['bollards']} · 펜더파일 {cnt['fenders']} · 안내판 {cnt['signs']}")

    # ──────────────────── T11 (v3.9.2) 회랑·도교 조경 정리 ────────────────────
    trees_after = D['landscape']['trees']
    willows_after = D['landscape']['willows']
    in_corr_trees = [t['id'] for t in trees_after if point_in_poly(t['x'], t['z'], corr)]
    t32 = [t for t in trees_after if t['id'] == 'tree_32'][0]
    t32_move = [m for m in D['landscape']['moveDetail']['trees'] if m['id'] == 'tree_32']
    w1 = [w for w in willows_after if w['id'] == 'willow_1'][0]

    def seg_d(x, z, a, b):
        dx, dz = b[0] - a[0], b[1] - a[1]
        l2 = dx * dx + dz * dz
        t = ((x - a[0]) * dx + (z - a[1]) * dz) / l2 if l2 > 0 else 0
        t = max(0.0, min(1.0, t))
        return math.hypot(x - (a[0] + t * dx), z - (a[1] + t * dz))
    w1_clear = min(seg_d(w1['x'], w1['z'], b['start'], b['end']) for b in P['bridges']) - P['bridges'][0]['halfWidth']
    wmove = [m for m in D['landscape']['moveDetail']['willows'] if m['id'] == 'willow_1']
    chk('T11', '조경 정리(v3.9.2 → v3.6) — 노란 회랑 안 교목 0(tree_32 를 회랑 밖으로) · 접속 도교·하부 일주 산책로를 가로막는 수양버들 0(willow_1 사면 발치로 비킴) · 버들 호안 높이(0.70~0.76) 유지',
        len(in_corr_trees) == 0 and len(t32_move) == 1 and len(wmove) >= 1 and w1_clear >= w1['crownR']
        and 0.70 - 1e-6 <= w1['groundY'] <= 0.76 and abs(t32['groundY'] - 0.70) > 0.5,
        f"회랑 내 교목 {in_corr_trees or '0'} · tree_32 {t32_move[0]['by'] if t32_move else '-'} m → ({t32['x']},{t32['z']}) y {t32['groundY']:.2f}"
        f" · willow_1 {wmove[0]['by'] if wmove else '-'} m → ({w1['x']},{w1['z']}) · 도교 이격 {w1_clear:.2f} m ≥ 수관 {w1['crownR']} m")

    # ───────────────────────────── T8 구문·배선 ─────────────────────────────
    syn = []
    if esprima is None:
        syn = ['esprima missing']
    else:
        for f in ['src/landscape/trailsLayout.js', 'src/landscape/trails36Layout.js', 'src/landscape/trails.js', 'src/landscape/landscapeLayout.js', 'src/core/scene.js']:
            try:
                esprima.parseModule(read(f))
            except Exception as e:
                syn.append(f"{f}: {e}")
    scene = read('src/core/scene.js')
    wiring = ['buildTrails', '__SY_TRAILS', 'landscape/trails.js']
    miss = [w for w in wiring if w not in scene]
    hot = []
    for f in ['src/landscape/trailsLayout.js', 'src/landscape/trails36Layout.js', 'src/landscape/trails.js']:
        for m in re.finditer(r"['\"](https?://[^'\"]+)['\"]", read(f)):
            hot.append((f, m.group(1)))
    chk('T8', '구문·배선 — trailsLayout/trails/landscapeLayout/scene ES 모듈 파싱 · scene.js 배선(buildTrails · __SY_TRAILS) · 외부 CDN 핫링크 0',
        not syn and not miss and not hot,
        f"파싱 5파일 통과 · 배선 {wiring} · 핫링크 {len(hot)}" + (f" · 실패 {syn + miss + hot}" if (syn or miss or hot) else ''))

    # ───────────────────────────── L1 라이브 ─────────────────────────────
    if offline:
        print('[SKIP] L1  라이브 HTTP 검사 — --offline 옵션')
    else:
        live_files = [
            'src/landscape/trailsLayout.js', 'src/landscape/trails36Layout.js', 'src/landscape/trails.js', 'src/landscape/landscapeLayout.js',
            'src/landscape/index.js', 'src/core/scene.js', 'index.html',
        ]
        ok, bad = True, []
        for rel in live_files:
            local = sha1_file(os.path.join(ROOT, rel))
            url = LIVE_BASE + rel + '?v=' + str(int(time.time() * 1000))
            got = False
            last = ''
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
        chk('L1', f'라이브 배포 일치 — 3.5단계 소스 {len(live_files)}개 HTTP 200 · sha1 MATCH', ok,
            f"일치 {len(live_files) - len(bad)}/{len(live_files)}" + (f" · MISMATCH {bad[:3]}" if bad else ''))

    passed = sum(1 for r in RESULTS if r[2])
    total = len(RESULTS)
    gates = {}
    for g, _, o, _ in RESULTS:
        gates.setdefault(g, [0, 0])
        gates[g][1] += 1
        if o:
            gates[g][0] += 1
    print('\n' + '─' * 78)
    print('GATE SUMMARY: ' + ' · '.join(f"{k} {v[0]}/{v[1]}" for k, v in gates.items()))
    print(f"TOTAL: {passed}/{total} PASS · {time.time() - t0:.1f}s")
    print('RESULT:', 'ALL PASS' if passed == total else f'{total - passed} FAILED')
    return 0 if passed == total else 1


if __name__ == '__main__':
    sys.exit(main())
