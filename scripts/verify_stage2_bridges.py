#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
선유도 v2 리빌드 — 2단계 교량·전망대·양화대교 동선 자동 검증 (S1~S6)

S1  선유교 원호 아치 실측 — R 127.5 · L 120 · f 15 · crest EL 18.106(y 15.606) · 스프링 EL 6.50(y 4.00)
S2  선유교 평면 교차각 0° (항공 일직선) — 아치 주경간 축 = 접근로 축 · 스프링~북측 목재교 접합 일직선 (anchors.js · __SY_BRIDGES 기록)
S3  선유교 기초·접속 — 남 스프링 지반 B(inPark) · 북 스프링 지반 A(inIsland) 내부 매립 착지(부유 0)
    · 남측 접근(B′ far → B south → 접속교량) · 북측 목재교 → 전망대 서측 모서리 단차 0.000 m
    · 모든 교각: 수중 → 수저면 −6.50 / 육지 → getGroundHeight − 0.50
S4  전망대 데크(111.30×14.0) — y > 공원 상부(+13.80, +3.20 m) · 하강로 2개(경사로 ≤12% · 목재 계단)
    양단 단차 ≤ 0.05 m · 모든 지지 기둥 지반 − 0.50 착지
S5  양화대교 — 8차선(4+4) · 포켓 2곳(+1차선 테이퍼드) · 남단(B)·북단(C, field ≥10 m) 육지 안착(부유 0)
    교각(수중→수저면 / 육지→지반−0.5) · 정문 경사로 · 검문소 진입 데크(난간 개구부) · 풋프린트 플레이트 · 동측 순환로 연결
S6  전수 유한값(NaN/Inf 0건) · JS 모듈 구문 · window.__SY_BRIDGES 요약 스키마

실행: python3 scripts/verify_stage2_bridges.py   (종료코드 0 = 전부 통과)
"""
import json
import math
import os
import re
import sys
import time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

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


def pip(x, z, ring):
    inside = False
    n = len(ring)
    j = n - 1
    for i in range(n):
        xi, zi = ring[i]
        xj, zj = ring[j]
        if ((zi > z) != (zj > z)) and (x < (xj - xi) * (z - zi) / (zj - zi) + xi):
            inside = not inside
        j = i
    return inside


def main():
    t0 = time.time()
    grounds = json.loads(read('src/data/grounds.json'))
    rings = {}
    for g in grounds['grounds']:
        p = g['points']
        if len(p) > 1 and p[0] == p[-1]:
            p = p[:-1]
        rings[g['id']] = p

    if quickjs is None:
        chk('S0', 'quickjs 런타임 사용 가능', False, 'python quickjs 모듈 없음')
        return 1

    datum_src = strip_esm(read('src/config/datum.js'))
    anchors_src = strip_esm(read('src/config/anchors.js'))
    grs_src = strip_esm(read('src/terrain/gateRoadShape.js'))
    tgs_src = strip_esm(read('src/terrain/timeGardenShape.js'))
    hq_src = strip_esm(read('src/terrain/heightQuery.js'))
    bg_src = strip_esm(read('src/bridges/bridgeGeometry.js'))

    js = f"""
const GROUNDS = {json.dumps(grounds, ensure_ascii=False)};
{datum_src}
{anchors_src}
{grs_src}
{tgs_src}
{hq_src}
{bg_src}
configureGrounds(GROUNDS);
const sg = buildSeonyugyoLayout();
const ob = buildObservatoryLayout();
const yb = buildYanghwaLayout();
const summary = buildBridgeSummary();
const j = (o) => JSON.parse(JSON.stringify(o));
function finiteScan(o, seen) {{
  if (typeof o === 'number') return Number.isFinite(o);
  if (typeof o === 'function' || o == null) return true;
  if (typeof o !== 'object') return true;
  if (seen.has(o)) return true; seen.add(o);
  if (Array.isArray(o)) {{ for (const v of o) if (!finiteScan(v, seen)) return false; return true; }}
  for (const k of Object.keys(o)) if (!finiteScan(o[k], seen)) return false;
  return true;
}}
const far = ANCHORS.seonyugyo.far, south = ANCHORS.seonyugyo.south, north = ANCHORS.seonyugyo.north;
const cpProj = projectToPolyline(yb.east.pts, yb.east.cum, ANCHORS.checkpoint.center);
const out = {{
  anchors: ANCHORS,
  datum: {{ OBSERVATORY_DECK_EL, obsDeckY: yFromEL(OBSERVATORY_DECK_EL), parkTopY: yFromEL(DESIGN_EL.parkTop), riverBedY: RIVER_BED_Y, kEL: KEL }},
  summary: j(summary),
  ground: {{
    far: getGroundHeight(far[0], far[1]), south: getGroundHeight(south[0], south[1]),
    north: getGroundHeight(north[0], north[1]), archCenter: getGroundHeight(ANCHORS.seonyugyo.archCenter[0], ANCHORS.seonyugyo.archCenter[1]),
  }},
  sg: {{
    meta: j(sg.meta), cityRamp: j(sg.cityRamp), existingBridge: j(sg.existingBridge),
    southApproach: j(sg.southApproach), northBridge: j(sg.northBridge),
    foundations: j(sg.foundations), frames: j(sg.frames), piers: j(sg.piers),
    archEL: {{ crest: sg.archEL(0), spring: sg.archEL(60), springNeg: sg.archEL(-60), deckEnd: sg.archEL(sg.archDeckHalf), mid: sg.archEL(10) }},
    archY: {{ crest: sg.archY(0), spring: sg.archY(60), deckEnd: sg.archY(sg.archDeckHalf) }},
    archSamplesN: sg.archSamples.length, walkSamplesN: sg.archWalkSamples.length,
    archMinY: Math.min(...sg.archSamples.map(s => s.y)), archMaxY: Math.max(...sg.archSamples.map(s => s.y)),
  }},
  ob: {{
    meta: j(ob.meta), ramp: j(ob.ramp), stair: j(ob.stair), columns: j(ob.columns),
    gaps: j(ob.gaps), connection: j(ob.connection), allColumns: j(ob.allColumns),
    rampColumns: j(ob.ramp.columns), stairColumns: j(ob.stair.columns),
  }},
  yb: {{
    meta: j(yb.meta), pockets: j(yb.pockets), cpAccess: j(yb.cpAccess), checkpointPlate: j(yb.checkpointPlate),
    cpLink: j(yb.cpLink), eastLoop: j(yb.eastLoop), gateFront: j(yb.gateFront), gateRoad: j(yb.gateRoad), gateWalk: j(yb.gateWalk), median: j(yb.median),
    piers: j(yb.piers), abutments: j(yb.abutments),
    cpProjLat: cpProj.lat, cpProjStation: yb.east.absToStation(cpProj.s),
    cpAccessLatOut: yb.cpAccess.latOut,
    gateStartExpected: yb.west.at(ANCHORS.yanghwaBridge.gateFront.gate.s, yb.gateFront.fenceLat),
    gateRoadStartExpected: (function() {{ const o = yb.gateFront.openings.filter(function(q){{ return q.id === 'road'; }})[0]; return yb.west.at((o.s0 + o.s1) / 2, yb.gateFront.outerLat); }})(),
    gateRoadOpenEnds: (function() {{ const o = yb.gateFront.openings.filter(function(q){{ return q.id === 'road'; }})[0]; return [yb.west.at(o.s0, yb.gateFront.outerLat), yb.west.at(o.s1, yb.gateFront.outerLat)]; }})(),
    gateRoadEndExpected: (function() {{ const MOS = ANCHORS.stage3.managementOffice, C = ANCHORS.island.visitorCenter.center; const c = Math.cos(MOS.rot), s = Math.sin(MOS.rot); const u = yb.gateRoad.endUV[0], v = yb.gateRoad.endUV[1]; return [C[0] + u * c + v * s, C[1] - u * s + v * c]; }})(),
    gateWalkStartExpected: yb.west.at(ANCHORS.yanghwaBridge.gateWalk.startS, ANCHORS.yanghwaBridge.gateWalk.startLat),
    // v3.9: gateRoad·gateWalk 는 자체 pts(left·right·hw·y·gC) 보유 — floatProbe: 가장자리 지반 대비 부양(≤0 이면 매립·밀착)
    gateRoadFloatProbe: yb.gateRoad.pts.map(p => Math.round((p.y - 0.30 - Math.max(p.gL, p.gR)) * 1000) / 1000),
    // v3.7.2: 차도 노면 아래 지형 침범 검사(음수 = 지형이 노면 아래)
    gateRoadTerrainOverProbe: yb.gateRoad.pts.map(p => Math.round((p.gC - p.y) * 1000) / 1000),
    gateWalkLandProbe: yb.gateWalk.pts.filter(p => p.d >= yb.gateWalk.stairEndD).map(p => Math.round((yb.gateWalk.landY - p.g) * 1000) / 1000),
    pocketEdgeSamples: yb.pockets.map(pk => [pk.s0, pk.s1, (pk.s1 + pk.s2) / 2, pk.s2, pk.s3].map(s => ({{ s: s, edge: pk.edge(s) }}))),
    eastSouthZone: yb.east.southZone, eastNorthZone: yb.east.northZone,
    westSouthZone: yb.west.southZone, westNorthZone: yb.west.northZone,
    eastNorthField: yb.east.northField, westNorthField: yb.west.northField,
    eastSouthField: yb.east.southField, westSouthField: yb.west.southField,
    pocketSpecs: yb.pockets.map(pk => ({{ id: pk.id, deck: pk.deck, s0: pk.s0, s1: pk.s1, s2: pk.s2, s3: pk.s3, latIn: pk.latIn, latOut: pk.latOut, nose: pk.nose }})),
  }},
  finite: finiteScan({{ summary: summary, sgm: sg.meta, sgp: sg.piers, sgf: sg.foundations, sgn: sg.northBridge, sgc: sg.cityRamp, sgs: sg.southApproach, sge: sg.existingBridge,
    obm: ob.meta, obr: ob.ramp, obs: ob.stair, obc: ob.allColumns,
    ybm: yb.meta, ybp: yb.piers, yba: yb.abutments, ybpk: yb.pockets, ybc: yb.cpAccess, ybpl: yb.checkpointPlate, ybl: yb.cpLink, ybloop: yb.eastLoop, ybgf: yb.gateFront, ybgr: yb.gateRoad, ybgw: yb.gateWalk, ybmd: yb.median }}, new Set()),
}};
JSON.stringify(out);
"""
    ctx = quickjs.Context()
    D = json.loads(ctx.eval(js))
    SG = D['sg']; SGM = SG['meta']; OB = D['ob']; OBM = OB['meta']; YB = D['yb']; YBM = YB['meta']
    AN = D['anchors']; DAT = D['datum']; G = D['ground']

    # ─────────────────────────────── S1 ───────────────────────────────
    chk('S1', '선유교 원호 아치 실측 상수 — R=127.5 · L=120 · f=15 (f/L=1/8) · crest EL 18.106 · 접속 EL 14.606 · 스프링 EL 6.50',
        SGM['archR'] == 127.5 and SGM['archSpan'] == 120.0 and SGM['archRise'] == 15.0
        and SGM['crestEL'] == 18.106 and SGM['approachEL'] == 14.606 and SGM['springBaseEL'] == 6.5
        and abs(SGM['archR'] - math.sqrt(60.0 ** 2 + (127.5 - 15.0) ** 2)) < 1e-6,
        f"R={SGM['archR']} L={SGM['archSpan']} f={SGM['archRise']} crest={SGM['crestEL']} approach={SGM['approachEL']}")
    chk('S1', '원호 표고 — 정점 EL 18.106(y 15.606) · 양단 s=±60 EL 3.106 · 접속교 교차 |s|=29.669(59.338 m) EL 14.606',
        abs(SG['archEL']['crest'] - 18.106) < 1e-6 and abs(SG['archEL']['spring'] - 3.106) < 1e-6
        and abs(SG['archEL']['springNeg'] - 3.106) < 1e-6
        and abs(SG['archEL']['deckEnd'] - 14.606) < 1e-6
        and abs(SGM['archDeckHalfSpan'] - 29.669007) < 1e-5
        and abs(SGM['archWalkLength'] - 59.337) < 1e-2
        and abs(SGM['crestY'] - 15.606) < 1e-6 and abs(SGM['approachY'] - 12.106) < 1e-6
        and abs(SGM['springBaseY'] - 4.0) < 1e-9
        and SG['archSamplesN'] >= 60 and SG['walkSamplesN'] >= 40
        and abs(SG['archMinY'] - SG['archY']['spring']) < 1e-9 and abs(SG['archMaxY'] - 15.606) < 1e-6,
        f"crestEL={SG['archEL']['crest']:.3f} y={SGM['crestY']:.3f} · springEL={SG['archEL']['spring']:.3f} y={SG['archY']['spring']:.3f} · deckHalf={SGM['archDeckHalfSpan']:.3f}")

    # ─────────────────────────────── S2 ───────────────────────────────
    ua = SGM['approachAxisUnit']; ur = SGM['archAxisUnit']
    dot = max(-1.0, min(1.0, ua[0] * ur[0] + ua[1] * ur[1]))
    angle = math.degrees(math.acos(dot))
    an_skew = AN['seonyugyo'].get('skewDeg')
    an_rot = AN['seonyugyo'].get('archRotationDeg')
    sum_skew = D['summary']['seonyugyo']['skewDeg']
    sum_rot = D['summary']['seonyugyo']['archRotationDeg']
    # 항공 일직선 정렬: 기존 육교 → 남측 접속교량 → 아치(스프링·양단) → 북측 목재교 → 전망대 접합까지 접근로 축(ua) 기준 횡오차
    C0 = SGM['archCenter']
    ra0 = [-ua[1], ua[0]]
    def lat0(p): return (p[0] - C0[0]) * ra0[0] + (p[1] - C0[1]) * ra0[1]
    align_pts = {
        '기존 육교 시작': SG['existingBridge']['start'], '접속교량 시작': SG['southApproach']['start'],
        '접속교량 끝(아치 남단)': SG['southApproach']['end'],
        '아치 남 스프링': SGM['springSouth'], '아치 북 스프링': SGM['springNorth'],
        '아치 남단': SGM['archEndSouth'], '아치 북단(목재교 시작)': SGM['archEndNorth'],
        '북측 목재교 끝(전망대 접합)': SG['northBridge']['end'],
    }
    align_lat = {k: abs(lat0(v)) for k, v in align_pts.items()}
    max_align_name = max(align_lat, key=align_lat.get)
    max_align = align_lat[max_align_name]
    chk('S2', '선유교 평면 교차각 0°(항공 일직선) — 아치 주경간 축 = 접근로 축 · 전 구간 횡오차 ≤ 0.10 m (2026-12-30 사용자 요청)',
        abs(angle - 0.0) <= 0.01 and abs(SGM['archRotationDeg']) < 1e-9
        and an_skew == 0.0 and an_rot == 0.0 and sum_skew == 0.0 and sum_rot == 0.0
        and AN['seonyugyo'].get('archSkew', {}).get('magnitudeDeg') == 0.0
        and max_align <= 0.10,
        f"계산 교차각={angle:.4f}° · archRotationDeg={SGM['archRotationDeg']}° · anchors skewDeg={an_skew} · 일직선 최대 횡오차={max_align:.3f} m ({max_align_name})")
    # 스프링 = 아치중심 ± 60·ur
    exp_s = [C0[0] - 60 * ur[0], C0[1] - 60 * ur[1]]
    exp_n = [C0[0] + 60 * ur[0], C0[1] + 60 * ur[1]]
    d_s = math.hypot(SGM['springSouth'][0] - exp_s[0], SGM['springSouth'][1] - exp_s[1])
    d_n = math.hypot(SGM['springNorth'][0] - exp_n[0], SGM['springNorth'][1] - exp_n[1])
    chk('S2', '아치 주경간 축 회전·오프셋 일관 — 스프링 = archCenter ± 60·u_arch (오차 < 1e−6 m)',
        d_s < 1e-5 and d_n < 1e-5,
        f"남 {SGM['springSouth']} · 북 {SGM['springNorth']} · Δs={d_s:.2e} Δn={d_n:.2e}")

    # ─────────────────────────────── S3 ───────────────────────────────
    fs = {f['id']: f for f in SG['foundations']}
    south_f, north_f = fs['springSouth'], fs['springNorth']
    south_corners_in = all(pip(c[0], c[1], rings['B_yanghwa_park']) for c in south_f['corners'])
    north_corners_in = all(pip(c[0], c[1], rings['A_seonyudo']) for c in north_f['corners'])
    chk('S3', '선유교 남측 스프링 기초 — 지반 B(양화한강공원 둔치) 내부 매립 착지 (inPark · 부유 0건)',
        south_f['zone'] == 'B_yanghwa_park' and south_f['inPark'] and south_f['inIsland'] is False
        and south_f['embedded'] and south_corners_in and south_f['cornersOnLand']
        and south_f['baseY'] <= south_f['groundY'] - 0.5 + 1e-9
        and abs(south_f['topY'] - 4.0) < 1e-9,
        f"center={south_f['center']} zone={south_f['zone']} topY={south_f['topY']:.2f} baseY={south_f['baseY']:.2f} groundY={south_f['groundY']:.2f} cornersIn={south_corners_in}")
    chk('S3', '선유교 북측 스프링 기초 — 지반 A(선유도 섬) 내부 매립 착지 (inIsland · 부유 0건)',
        north_f['zone'] == 'A_seonyudo' and north_f['inIsland'] and north_f['inPark'] is False
        and north_f['embedded'] and north_corners_in and north_f['cornersOnLand']
        and north_f['baseY'] <= north_f['groundY'] - 0.5 + 1e-9
        and abs(north_f['topY'] - 4.0) < 1e-9
        and pip(north_f['center'][0], north_f['center'][1], rings['A_seonyudo']),
        f"center={north_f['center']} zone={north_f['zone']} topY={north_f['topY']:.2f} baseY={north_f['baseY']:.2f} groundY={north_f['groundY']:.2f} cornersIn={north_corners_in}")
    chk('S3', '아치 중심은 수로(수면 위) — 아치가 한강 수로를 횡단하고 양 스프링만 육지 착지',
        D['ground']['archCenter'] == 0.0 and not pip(C0[0], C0[1], rings['B_yanghwa_park']) and not pip(C0[0], C0[1], rings['A_seonyudo']),
        f"archCenter={C0} groundY={D['ground']['archCenter']}")

    # 남측 접근: far(B′) → south(B) → 접속교량 → 아치 남단
    city = SG['cityRamp']; exist = SG['existingBridge']; sa = SG['southApproach']; nb = SG['northBridge']
    chk('S3', '남측 접근 램프·교량 연속 — far(B′) → south(B) → 기존 육교 → 접속교량(44.7 m) → 아치 (단차 ≤0.005 m)',
        abs(city['startY'] - G['far']) < 0.005 and city['startZone'] == 'B2_south_city' and city['endZone'] == 'B_yanghwa_park'
        and abs(city['endY'] - exist['y']) < 0.001 and abs(exist['y'] - sa['y']) < 0.001
        and abs(sa['y'] - SGM['approachY']) < 0.001 and abs(sa['length'] - 44.7) < 0.01
        and abs(SG['archY']['deckEnd'] - sa['y']) < 0.001
        and abs(city['slope']) <= 0.12 and city['length'] > 100,
        f"farY={city['startY']:.3f}(ground {G['far']:.3f}) · southY={city['endY']:.3f} · 접속 {sa['length']:.2f} m · 도시램프 경사 {city['slope']*100:.2f}%")
    chk('S3', '북측 접속 목재교 → 전망대 남단 서측 모서리 합류 — 단차 0.000 m · 경사 11.48% ≤ 12%',
        abs(nb['startY'] - SGM['approachY']) < 0.001 and abs(nb['startY'] - SG['archY']['deckEnd']) < 0.001
        and abs(nb['endY'] - OBM['deckY']) < 1e-6 and abs(nb['endY'] - 17.0) < 1e-6
        and abs(nb['slope']) <= 0.12 and 40.0 <= nb['length'] <= 46.0
        and math.hypot(nb['end'][0] - OBM['connection']['point'][0], nb['end'][1] - OBM['connection']['point'][1]) < 1e-6,
        f"startY={nb['startY']:.3f} endY={nb['endY']:.3f} deckY={OBM['deckY']:.3f} slope={nb['slope']*100:.2f}% length={nb['length']:.2f} m")
    # 프레임 (흰 원형강관 삼각 지지대) — 스프링 2기 × 3관
    chk('S3', '흰 원형강관 삼각 지지대 — 남·북 스프링 각 3관(수직 1 + 경사 2), 반지름 0.22 m',
        len(SG['frames']) == 2 and all(len(fr['pipes']) == 3 for fr in SG['frames'])
        and all(abs(p['radius'] - 0.22) < 1e-9 and p['length'] > 2 for fr in SG['frames'] for p in fr['pipes']),
        ' | '.join(f"{fr['id']}: {len(fr['pipes'])}관 · projS={fr['projectionS']:.1f}" for fr in SG['frames']))
    # 교각: 수중 → 수저면, 육지 → ground−0.5
    spiers = SG['piers']
    sp_ok = all(
        math.isfinite(p['baseY']) and p['embedded']
        and (abs(p['baseY'] - (-6.5)) < 1e-9 if p['inRiver'] else abs(p['baseY'] - (p['groundY'] - 0.5)) < 1e-6)
        and p['baseY'] < p['topY']
        for p in spiers
    )
    chk('S3', '선유교 교각 — 수중은 수저면(y −6.50) · 육지는 getGroundHeight(x,z) − 0.50까지 박힘 (부유 0)',
        sp_ok and len(spiers) >= 14 and any(p['inRiver'] for p in spiers) and any(not p['inRiver'] for p in spiers),
        f"교각 {len(spiers)}기 · 수중 {sum(1 for p in spiers if p['inRiver'])}기 · 육지 {sum(1 for p in spiers if not p['inRiver'])}기")

    # ─────────────────────────────── S4 ───────────────────────────────
    chk('S4', '전망대 데크 — 111.30 × 14.0 m · EL +19.50 (y +17.00) · 공원 상부(y +13.80) 대비 +3.20 m 높음',
        OBM['length'] == 111.3 and OBM['width'] == 14.0
        and DAT['OBSERVATORY_DECK_EL'] == 19.5 and abs(DAT['obsDeckY'] - 17.0) < 1e-9
        and abs(OBM['deckY'] - 17.0) < 1e-9 and abs(OBM['plateauY'] - 13.8) < 0.01
        and OBM['deckY'] > OBM['plateauY'] and abs(OBM['clearance'] - 3.2) < 0.01,
        f"deckEL={OBM['deckEL']} deckY={OBM['deckY']:.2f} plateauY={OBM['plateauY']:.2f} clearance=+{OBM['clearance']:.2f} m")
    R = OB['ramp']; S = OB['stair']; OBAN = AN['observatory']
    # 2026-12-30 사용자 편집 JSON 기본값 반영(anchors): 경사로 u −11.5 · mid(−4, +0.5) · end(−14.5, +11.5)
    #   계단 u −6.5 · yaw −9° · run 6.8 · 폭 7 · 22단 · Δy +0.10 (상·하단 +0.10 m 평행 이동)
    ramp_uv = OBAN.get('rampStartUV', [0.0, 7.0])
    _obc = OBM['center']; _obr = OBM['rot']
    ramp_start_anchor = [_obc[0] + ramp_uv[0] * math.cos(_obr) + ramp_uv[1] * math.sin(_obr),
                         _obc[1] - ramp_uv[0] * math.sin(_obr) + ramp_uv[1] * math.cos(_obr)]
    stair_dy = OBAN.get('stairDy', 0.0)
    chk('S4', '하강로 1 (무장애 경사로) — 동측 가장자리(u −11.5) → 남동, 양단 단차 ≤0.05 m · 평균 경사 ≤ 12% · 전 구간 공원 상부',
        abs(R['startY'] - OBM['deckY']) < 1e-6 and abs(R['endY'] - OBM['plateauY']) < 0.05
        and abs(R['endGroundY'] - OBM['plateauY']) < 0.05 and abs(R['endY'] - R['endGroundY']) < 0.05
        and abs(R['start'][0] - ramp_start_anchor[0]) < 1e-6 and abs(R['start'][1] - ramp_start_anchor[1]) < 1e-6
        and R['averageGrade'] <= 0.12 and R['maxGrade'] <= 0.12 and R['allPlateau']
        and abs(R['drop'] - 3.2) < 0.01 and abs(R['width'] - OBAN.get('rampWidth', 3.0)) < 1e-9,
        f"u={ramp_uv[0]} · start={R['start']} end={R['end']} length={R['length']:.2f} m · 경사 {R['averageGrade']*100:.2f}% (max {R['maxGrade']*100:.2f}%) · endGround={R['endGroundY']:.2f}")
    chk('S4', '하강로 2 (넓은 목재 계단) — 경사로 옆 동측 가장자리 → 공원 상부 직선 하강 · 22단 · 폭 7 m · Δy +0.10',
        abs(S['topY'] - (OBM['deckY'] + stair_dy)) < 1e-6 and abs(S['bottomY'] - (OBM['plateauY'] + stair_dy)) < 0.05
        and abs(S['bottomGroundY'] - OBM['plateauY']) < 0.05 and abs((S['bottomY'] - S['bottomGroundY']) - stair_dy) < 0.05
        and S['steps'] == OBAN.get('stairSteps', 20) and abs(S['riser'] * S['steps'] - (S['topY'] - S['bottomY'])) < 1e-6
        and abs(S['width'] - OBAN.get('stairWidth', 5.2)) < 1e-9 and S['allPlateau'] and S['totalRun'] > 8,
        f"top={S['top']} foot={S['foot']} steps={S['steps']}·{S['riser']:.3f}m · 폭 {S['width']} m · Δy {stair_dy:+.2f} m · totalRun={S['totalRun']:.2f} m")
    # 하강로 2개 서로 옆 (동측 가장자리, 경사로 시작과 계단 상단 거리)
    gap_e = math.hypot(R['start'][0] - S['top'][0], R['start'][1] - S['top'][1])
    chk('S4', '하강로 2개 배치 — 경사로 동측 가장자리(u −11.5) · 계단 경사로 바로 옆 (중심 간격 3~8.5 m)',
        3.0 <= gap_e <= 8.5,
        f"중심 간격 {gap_e:.2f} m · 계단 상단 u=anchor stairTopUV={AN['observatory'].get('stairTopUV')}")
    # 전망대·하강로 모든 지지 기둥
    ocols = OB['allColumns']
    oc_ok = all(
        c['embedded'] and math.isfinite(c['baseY'])
        and (abs(c['baseY'] - (-6.5)) < 1e-9 if c['inRiver'] else abs(c['baseY'] - (c['groundY'] - 0.5)) < 1e-6)
        and c['baseY'] < c['topY']
        for c in ocols
    )
    chk('S4', '전망대·경사로·계단 모든 지지 기둥 — getGroundHeight(x,z) − 0.50 착지 (부유 0)',
        oc_ok and len(ocols) >= 20 and len(OB['columns']) >= 16 and len(OB['rampColumns']) >= 4 and len(OB['stairColumns']) >= 4,
        f"데크 {len(OB['columns'])}기 · 경사로 {len(OB['rampColumns'])}기 · 계단 {len(OB['stairColumns'])}기 · 합계 {len(ocols)}기")

    # ─────────────────────────────── S5 ───────────────────────────────
    chk('S5', '양화대교 8차선(4+4) — 덱 2개 × 4차선 · 차로폭 3.5 m · 상판 EL +24.50 (y +22.00)',
        YBM['laneCount'] == 8 and YBM['lanesPerDeck'] == 4 and YBM['laneWidth'] == 3.5
        and YBM['carriagewayHalfWidth'] == 7.0 and YBM['deckEL'] == 24.5 and abs(YBM['deckY'] - 22.0) < 1e-9
        and AN['yanghwaBridge'].get('pocketEast') == [-42.0, 14.0] and AN['yanghwaBridge'].get('pocketWest') == [-57.0, 41.0]
        and AN['yanghwaBridge'].get('pocketGate') == {'s0': -57.0, 's1': -40.0, 's2': 36.5, 's3': 41.0},
        f"laneCount={YBM['laneCount']} deckEL={YBM['deckEL']} deckY={YBM['deckY']:.2f}")
    # 포켓 2곳
    pks = {p['id']: p for p in YB['pockets']}
    edges = {YBM['name']: 0}
    pk_ok = True
    pk_notes = []
    for i, pk in enumerate(YB['pockets']):
        es = YB['pocketEdgeSamples'][i]
        e0, e1, emid, e2, e3 = [x['edge'] for x in es]
        plus_one_lane = abs((pk['latOut'] - pk['latIn']) - 3.5) < 0.1
        tapered = abs(e0 - pk['nose']) < 1e-6 and abs(e1 - pk['latOut']) < 1e-6 and abs(emid - pk['latOut']) < 1e-6 and abs(e2 - pk['latOut']) < 1e-6 and abs(e3 - pk['nose']) < 1e-6
        pk_ok = pk_ok and plus_one_lane and tapered
        pk_notes.append(f"{pk['id']}({pk['deck']}): s {pk['s0']:g}…{pk['s3']:g} lat {pk['latIn']:g}→{pk['latOut']:g} nose {pk['nose']:g}")
    chk('S5', '+1차선 테이퍼드 포켓 2곳 — ① 서측 정문 +1차선(−57…+41, v3.9 추가차선 연장: 종료 테이퍼 36.5→41) ② 동측 검문소 정차대(−42…+14)',
        len(YB['pockets']) == 2 and pks['gate']['deck'] == 'west' and pks['cp']['deck'] == 'east'
        and pks['gate']['s0'] == -57.0 and pks['gate']['s1'] == -40.0 and pks['gate']['s2'] == 36.5 and pks['gate']['s3'] == 41.0
        and pks['cp']['s0'] == -42.0 and pks['cp']['s3'] == 14.0
        and pk_ok,
        ' | '.join(pk_notes))
    # 남↔북 완전 연결: 남단 B, 북단 C field ≥ 10
    cross_ok = (YB['eastSouthZone'] == 'B_yanghwa_park' and YB['westSouthZone'] == 'B_yanghwa_park'
                and YB['eastNorthZone'] == 'C_north_bank' and YB['westNorthZone'] == 'C_north_bank'
                and YB['eastNorthField'] >= 10.0 and YB['westNorthField'] >= 10.0)
    chk('S5', '남↔북 완전 연결 — 남단 지반 B(B′/B) · 북단 지반 C 육지 안착(field ≥ 10 m) · 부유 0건',
        cross_ok and YBM['eastNorthExtension'] > 20 and YBM['westNorthExtension'] > 20,
        f"동측 남단 {YB['eastSouthZone']} · 북단 {YB['eastNorthZone']} field={YB['eastNorthField']:.1f} (연장 {YBM['eastNorthExtension']:.1f} m) · 서측 북단 field={YB['westNorthField']:.1f} (연장 {YBM['westNorthExtension']:.1f} m)")
    # 교대(abutment) 4기 지반 매립
    ab_ok = (len(YB['abutments']) == 4 and all(a['embedded'] for a in YB['abutments'])
             and all(a['endZone'] == a['zone'] for a in YB['abutments'])
             and all(a['zone'] in ('B_yanghwa_park', 'B2_south_city', 'C_north_bank') for a in YB['abutments']))
    chk('S5', '양화대교 남·북단 교대 4기 — 육지 지반에 base(ground − 0.50)까지 매립 착지',
        ab_ok,
        ' | '.join(f"{a['id']}:{a['zone']} base={a['baseY']:.2f}" for a in YB['abutments']))
    # 양화대교 교각 49기
    ypiers = YB['piers']
    yp_ok = all(
        math.isfinite(p['baseY']) and p['embedded']
        and (abs(p['baseY'] - (-6.5)) < 1e-9 if p['inRiver'] else abs(p['baseY'] - (p['groundY'] - 0.5)) < 1e-6)
        and p['baseY'] < p['topY']
        for p in ypiers
    )
    chk('S5', '양화대교 교각 — 수중은 수저면(y −6.50) · 육지(섬·둔치·북안)는 getGroundHeight − 0.50 (부유 0)',
        yp_ok and len(ypiers) >= 40 and any(p['inRiver'] for p in ypiers) and any(not p['inRiver'] for p in ypiers),
        f"교각 {len(ypiers)}기 · 수중 {sum(1 for p in ypiers if p['inRiver'])}기 · 육지 {sum(1 for p in ypiers if not p['inRiver'])}기")
    # 정문 출입구 전면(확장 추가차선 v3.9) + 차도(gateRoad) + 도보(gateWalk) — v3.8 단일 gatePath 폐기
    FA = YB['gateFront']
    GR = YB['gateRoad']
    GW = YB['gateWalk']
    GATE = FA['gate']
    WALL = FA['signWall']
    gs_exp = YB['gateStartExpected']
    OPEN = {o['id']: o for o in FA['openings']}
    gr_pts = GR['pts']
    gr_ok_pts = all(math.isfinite(p['y']) and math.isfinite(p['gC']) and math.isfinite(p['x']) and math.isfinite(p['z']) and math.isfinite(p['fill']) for p in gr_pts)
    gr_float_probe = YB['gateRoadFloatProbe']          # pts: y − 0.30(슬래브) − max(gL,gR)
    gr_float_max = max(gr_float_probe)
    gr_over_max = max(YB['gateRoadTerrainOverProbe'])        # 지형 − 노면 최대(음수 = 지형이 항상 노면 아래)
    gw_land_probe = YB['gateWalkLandProbe']            # 평탄면 보행로: landY − 지반
    gw_pts_all = GW['pts']
    gw_land_ok = all(-1e-6 <= v <= 0.16 + 1e-6 for v in gw_land_probe) and max(gw_land_probe) > 0.15 and len(gw_land_probe) > 50
    gw_straight = None
    chk('S5', '정문 출입구 전면(로드뷰 19721·19719·19727·19729 · v3.9 추가차선 연장 · v3.9.1 정문 세트를 gateWalk 개구부로 이전) — 서측 포켓(−57…41) 옆 도로 높이 보도블록 인도 y 22.08(연석 0.22·최소 폭 ≥2.5 m) · s −44…+41 · 흰 세로 철제 울타리(개구부 2곳: 도보·차도, 옛 정문 자리 s −44…−9.64 는 울타리 연속) · `선유도공원` 간판 돌담(개구부 서쪽 −9.64…−5.44) · 검은 철문(개구부 5.42 m = 도보 개구부 전폭 s −5.14…0.28) · 주황 탄성봉 21기 · 안내판/벤치/버스정류장(개구부 동쪽 +2.87/+5.05/+6.5)',
        abs(FA['walkY'] - (YBM['deckY'] + 0.08)) < 1e-6 and abs(FA['curb'] - 0.22) < 1e-9
        and FA['s0'] == -44.0 and abs(FA['s1'] - 41.0) < 1e-9 and FA['outerLat'] > 13.0
        and FA['sidewalkWidthMin'] >= 2.5 and abs(FA['fenceLat'] - 13.3) < 1e-9
        and len(FA['fenceSections']) == 3 and len(FA['bollards']) >= 18
        and abs((GATE['s1'] - GATE['s0']) - 5.42) < 1e-6 and GATE['width'] == 5.42
        and math.hypot(GATE['center'][0] - gs_exp[0], GATE['center'][1] - gs_exp[1]) < 1e-6
        and abs(GATE['s'] + 2.43) < 1e-9
        and abs(GATE['s0'] - OPEN['walk']['s0']) < 1e-6 and abs(GATE['s1'] - OPEN['walk']['s1']) < 1e-6
        and WALL['title'] == '선유도공원' and WALL['width'] >= 4.0 and WALL['height'] >= 2.0
        and WALL['s1'] <= GATE['s0'] and WALL['s1'] >= GATE['s0'] - 0.42
        and abs(WALL['s0'] - FA['fenceSections'][0][1]) < 0.01
        and any(sc[0] <= -38.0 and sc[1] >= -22.0 for sc in FA['fenceSections'])
        and abs(FA['fenceSections'][1][0] - GATE['s1']) < 0.01 and abs(FA['fenceSections'][1][1] - OPEN['road']['s0']) < 0.01
        and abs(FA['fenceSections'][2][0] - OPEN['road']['s1']) < 0.01 and abs(FA['fenceSections'][2][1] - 41.0) < 1e-6
        and 2.0 < FA['infoBoard']['s'] < 4.0 and 4.4 < FA['bench']['s'] < 6.2 and 6.2 < FA['busPole']['s'] < 7.4
        and FA['infoBoard']['s'] + 0.625 < FA['bench']['s'] - 0.9 and FA['bench']['s'] + 0.9 < FA['busPole']['s'] - 0.15
        and FA['deckGap'] == [FA['s0'], FA['s1']]
        and abs((OPEN['walk']['s1'] - OPEN['walk']['s0']) - 5.42) < 1e-6
        and abs((OPEN['road']['s1'] - OPEN['road']['s0']) - 8.81) < 1e-6
        and all(not any(sc[0] - 1e-6 <= o['s0'] < sc[1] or sc[0] < o['s1'] <= sc[1] for sc in FA['fenceSections']) for o in FA['openings'])
        and all(not any(o['s0'] <= b['s'] <= o['s1'] for o in FA['openings']) for b in FA['bollards']),
        f"인도 s {FA['s0']}…{FA['s1']} · outerLat {FA['outerLat']} · y {FA['walkY']:.2f} · 최소 폭 {FA['sidewalkWidthMin']:.2f} m · 울타리 lat {FA['fenceLat']} "
        f"· 구간 {FA['fenceSections']} · 탄성봉 {len(FA['bollards'])}기 || 개구부 {[(o['id'], o['s0'], o['s1']) for o in FA['openings']]} "
        f"|| 철문 s {GATE['s0']:.2f}…{GATE['s1']:.2f} (폭 {GATE['width']}) || 간판 돌담 `{WALL['title']}` {WALL['width']}×{WALL['height']} m s {WALL['s0']:.2f}…{WALL['s1']:.2f} "
        f"|| 안내판 {FA['infoBoard']['s']} · 벤치 {FA['bench']['s']} · 버스정류장 {FA['busPole']['s']}")
    # 차도(gateRoad) — v3.9 → v3.7.2 재설계: 입구 플레어 + 종단 S-커브(하단 지면 평탄 착지) + 지형 융합 잔디 법면
    gr_start_exp = YB['gateRoadStartExpected']
    gr_end_exp = YB['gateRoadEndExpected']
    gr_open = YB['gateRoadOpenEnds']               # [s 11.84(북) 끝, s 20.65(남) 끝] at outerLat
    gr_prof = GR['profile']
    gr_pts_sorted = sorted(gr_pts, key=lambda p: p['d'])
    gr_flat = [p for p in gr_pts if p['d'] >= gr_prof['flatStart'] - 1e-6]
    gr_flat_grade_max = max(
        abs((gr_pts_sorted[i + 1]['y'] - gr_pts_sorted[i]['y']) / max(1e-9, gr_pts_sorted[i + 1]['d'] - gr_pts_sorted[i]['d']))
        for i in range(len(gr_pts_sorted) - 1) if gr_pts_sorted[i]['d'] >= gr_prof['flatStart'] - 1e-6)
    gr_mono = all(gr_pts_sorted[i + 1]['y'] <= gr_pts_sorted[i]['y'] + 1e-9 for i in range(len(gr_pts_sorted) - 1) if gr_pts_sorted[i + 1]['d'] <= gr_prof['flatStart'] + 1e-6)
    gr_desc_ranges = [p for p in gr_pts_sorted if p['d'] <= gr_prof['flatStart'] + 1e-6]
    gr_side_fill_max = max(p['fill'] for p in gr_pts if p['d'] >= 7.0)      # 성토 정상(total 21.55) 구간 밖 — 융합 지형 대비 차도면 높이(연석 리프트)
    gr_mouth_w = math.hypot(GR['mouthA'][0] - GR['mouthB'][0], GR['mouthA'][1] - GR['mouthB'][1])
    gr_d0 = sorted(gr_pts, key=lambda p: p['d'])[0]
    gr_d0_left_err = math.hypot(gr_d0['left'][0] - gr_open[1][0], gr_d0['left'][1] - gr_open[1][1])
    gr_d0_right_err = math.hypot(gr_d0['right'][0] - gr_open[0][0], gr_d0['right'][1] - gr_open[0][1])
    chk('S5', '차도(gateRoad · v3.9 → v3.7.2 재설계) — 확장 추가차선 출구 개구부(s 11.84…20.65)에 첫 단면을 정확히 맞춘 곡선 플레어(13 m) → 종단 S-커브(상단 완화 6 m · 최대 구배 ≤16% · 하단 완화 8 m) → d 62 m 에서 지면+0.08(y 13.88) 평탄 착지(구간 0.2%) → 관리사무소 남측 앞마당(mo-plaza) 접합 · 지형 융합 잔디 법면(36% — 콘크리트 성토벽 0) · 폭 5.0 m(출구 8.81 m) · 교각 0기',
        math.hypot(GR['start'][0] - gr_start_exp[0], GR['start'][1] - gr_start_exp[1]) < 0.05
        and math.hypot(GR['end'][0] - gr_end_exp[0], GR['end'][1] - gr_end_exp[1]) < 0.05
        and abs(GR['startY'] - FA['walkY']) < 1e-6
        and abs(GR['endY'] - (DAT['parkTopY'] + 0.10 + 0.015)) < 1e-6 and abs(GR['endY'] - GR['moPlaza']['topY'] - 0.015) < 1e-6
        and 75.0 <= GR['length'] <= 85.0 and GR['drop'] >= 8.0
        and GR['grade'] <= 0.12 and GR['maxGrade'] <= 0.16 and abs(GR['grade'] - GR['maxGrade']) > 0.01
        and abs(GR['maxGrade'] - gr_prof['gMax']) <= 0.002 and 0.13 <= gr_prof['gMax'] <= 0.16
        and 3.0 <= gr_prof['topEase'] <= 10.0 and 5.0 <= gr_prof['sagLen'] <= 14.0 and 55.0 <= gr_prof['flatStart'] <= 68.0
        and abs(gr_prof['yLand'] - (DAT['parkTopY'] + 0.08)) < 1e-6
        and gr_mono and len(gr_flat) >= 20
        and all(DAT['parkTopY'] + 0.04 <= p['y'] <= DAT['parkTopY'] + 0.115 + 1e-6 for p in gr_flat)
        and gr_flat_grade_max <= 0.005
        and GR['halfWidth'] == 2.5 and abs(GR['width'] - 5.0) < 1e-9 and GR['mouthHalf'] == 4.4
        and abs(GR['mouthWidth'] - (OPEN['road']['s1'] - OPEN['road']['s0'])) < 1e-6 and abs(gr_mouth_w - GR['mouthWidth']) < 0.01
        and GR['flareLen'] == 13.0
        and len(GR['curbGaps']) == 1 and 64.0 <= GR['curbGaps'][0]['d0'] <= 68.0 and 69.0 <= GR['curbGaps'][0]['d1'] <= 74.0
        and gr_d0_left_err < 0.01 and gr_d0_right_err < 0.01
        and abs(GR['moPlaza']['u1'] - GR['moPlaza']['u0'] - 14.0) < 1e-9 and abs(GR['moPlaza']['v1'] - 14.1) < 1e-9
        and len(GR['columns']) == 0 and len(GR['bents']) == 0 and GR['crossesRiver'] is False
        and gr_ok_pts and len(gr_pts) >= 120
        and GR['maxFill'] <= 0.60 and gr_side_fill_max <= 0.25
        and 2.0 <= GR['maxFillNat'] <= 3.0 and 2.0 <= GR['maxBankRaise'] <= 3.0
        and (GR['maxFillNat'] - GR['maxBankRaise']) >= 0.16 - 1e-6 and (GR['maxFillNat'] - GR['maxBankRaise']) <= 0.22
        and gr_over_max <= -0.10
        and GR['bank']['slope'] == 0.36 and GR['bank']['cutSlope'] == 0.55 and GR['bank']['capY'] == 21.55
        and gr_float_max < GR['maxFill'] + 0.2
        and all(p['hw'] >= 2.5 - 1e-9 for p in gr_pts) and gr_pts[0]['hw'] == 4.4 and gr_pts[-1]['hw'] == 2.5,
        f"start={GR['start']} → end={GR['end']} · L={GR['length']:.2f} m · 낙차 {GR['drop']:.3f} m · 평균 경사 {GR['grade']*100:.2f}% (최대 {GR['maxGrade']*100:.2f}% @ d {gr_prof['flatStart']-gr_prof['sagLen']:.0f}…) "
        f"· 완화 상 {gr_prof['topEase']:.0f} m / 하 {gr_prof['sagLen']:.0f} m · d {gr_prof['flatStart']:.0f} m 착지 y {gr_prof['yLand']:.2f} → 평탄 {gr_prof['flatLen']:.1f} m(구배 {gr_flat_grade_max*100:.2f}%) "
        f"· 폭 {GR['width']} m(출구 {GR['mouthWidth']:.2f} m · 플레어 {GR['flareLen']:.0f} m) · 첫 단면 개구부 일치 오차 L {gr_d0_left_err*1000:.1f} mm / R {gr_d0_right_err*1000:.1f} mm · 장애인주차장 연석 개구부 d {GR['curbGaps'][0]['d0']:.1f}–{GR['curbGaps'][0]['d1']:.1f} m "
        f"· 최대 성토높이(융합 지형 대비) {GR['maxFill']:.2f} m(d={GR['maxFillD']:.1f}) · 자연 지형 대비 최대 {GR['maxFillNat']:.2f} m(d={GR['maxFillNatD']:.1f}, 잔디 법면 36% 가 부담) "
        f"· 절토·성토 클램프(지형−노면 최대 {gr_over_max:+.2f} m · 성토 정상 21.55 캡) · 기둥 0기·벤트 0기 · 슬래브 하면−지반 최대 {gr_float_max:+.2f} m")
    # 도보(gateWalk) — 확장 인도 출구 → 성토 사면 화강암 계단 → 수질정화원·관리사무소 사이 보도블록 보행로
    gw_dx, gw_dz = GW['end'][0] - GW['start'][0], GW['end'][1] - GW['start'][1]
    gw_len = math.hypot(gw_dx, gw_dz)
    gw_perp = max(abs((p['x'] - GW['start'][0]) * (-gw_dz / gw_len) + (p['z'] - GW['start'][1]) * (gw_dx / gw_len)) for p in gw_pts_all)
    gw_fl = [f for f in GW['stair']['flights'] if f['kind'] == 'flight']
    chk('S5', '도보(gateWalk · v3.9 → v3.7.1) — 확장 인도 개구부(s −5.14…0.28)에서 완만해진 성토 사면을 상단 플랫폼 2.2 m + 3플라이트 화강암 계단(12·22·20단=54단 · 플라이트별 tread 0.540→0.432→0.411 · riser 0.150 · 중간 랜딩 2곳 1.5 m · 디딤판 상면 최소 지반 여유 ≥ 0.10 m)으로 내려가 평탄면(13.96) 보도블록 보행로(폭 5.0 m·양측 연석) → SW 공원 — 수질정화원·관리사무소 사이 통과',
        math.hypot(GW['start'][0] - YB['gateWalkStartExpected'][0], GW['start'][1] - YB['gateWalkStartExpected'][1]) < 0.05
        and abs(GW['topY'] - FA['walkY']) < 1e-6 and abs(GW['landY'] - (DAT['parkTopY'] + 0.16)) < 1e-6
        and GW['halfWidth'] == 2.5 and GW['width'] == 5.0 and GW['curb'] == 0.22
        and 95.0 <= GW['length'] <= 102.0
        and gw_perp < 0.05
        and 52 <= GW['stair']['steps'] <= 56 and GW['stair']['riser'] <= 0.16
        and GW['stair']['flightCount'] == 3 and len(gw_fl) == 3
        and [f['steps'] for f in gw_fl] == [12, 22, 20] and sum(f['steps'] for f in gw_fl) == GW['stair']['steps']
        and abs(GW['stair']['topLanding'] - 2.2) < 1e-9 and abs(GW['stair']['landingLen'] - 1.5) < 1e-9
        and len([l for l in GW['stair']['landings'] if l['kind'] == 'landing']) == 2
        and all(abs(l['d1'] - l['d0'] - 1.5) < 1e-6 for l in GW['stair']['landings'] if l['kind'] == 'landing')
        and any(l['kind'] == 'platform' and abs(l['d0']) < 1e-9 and abs(l['d1'] - 2.2) < 1e-6 and abs(l['y'] - GW['topY']) < 1e-6 for l in GW['stair']['landings'])
        and all(0.30 <= f['tread'] <= 0.75 for f in gw_fl)
        and gw_fl[0]['tread'] > gw_fl[1]['tread'] > gw_fl[2]['tread']
        and abs(sum(f['steps'] * f['tread'] for f in gw_fl) + GW['stair']['topLanding'] + 2 * GW['stair']['landingLen'] - GW['stair']['run']) < 0.03
        and GW['stair']['stairMinClearance'] >= 0.10 and GW['stair']['landingMinClearance'] >= 0.02
        and abs(GW['stair']['topY'] - GW['topY']) < 1e-9 and abs(GW['stair']['bottomY'] - GW['landY']) < 1e-9
        and abs(GW['stair']['rise'] - (GW['topY'] - GW['landY'])) < 1e-9
        and 27.0 <= GW['stairEndD'] <= 31.5 and GW['flatLen'] >= 65.0
        and GW['maxTerrainGrade'] >= 0.28 and GW['maxTerrainGrade'] <= 0.40
        and len(GW['columns']) == 0 and len(GW['bents']) == 0 and GW['crossesRiver'] is False
        and gw_land_ok and len(gw_pts_all) >= 100,
        f"start={GW['start']} → end={GW['end']} · L={GW['length']:.2f} m · 폭 {GW['width']} m · 계단 {GW['stair']['steps']}단 riser {GW['stair']['riser']:.4f} "
        f"· 플라이트 tread " + '/'.join(f"{f['tread']:.3f}" for f in gw_fl) + f" ({'/'.join(str(f['steps']) for f in gw_fl)}단) "
        f"· 계단 구간 d 0…{GW['stairEndD']:.2f} m (평균 경사 {GW['stair']['slope']*100:.1f}% · 지반 최대 {GW['maxTerrainGrade']*100:.1f}% · 최소 지반여유 {GW['stair']['stairMinClearance']:.2f}/{GW['stair']['landingMinClearance']:.2f} m) "
        f"· 상단 플랫폼 {GW['stair']['topLanding']:.1f} m + 랜딩 2곳 {GW['stair']['landingLen']:.1f} m · 평탄 보행로 {GW['flatLen']:.2f} m "
        f"· 직선 이탈 최대 {gw_perp:.4f} m · 평탄부 landY−지반 {min(gw_land_probe):+.3f}…{max(gw_land_probe):+.3f}")
    # 검문소 직접 진입 데크 + 난간 개구부
    CA = YB['cpAccess']
    chk('S5', '검문소 직접 진입 데크 — 동측 덱 난간 개구부(폭 5.0 m) · 검문소 가까운 면까지 · 상판과 같은 높이',
        abs((CA['s1'] - CA['s0']) - 5.0) < 1e-6 and CA['s0'] >= -42.0 and CA['s1'] <= 14.0
        and abs((CA['s0'] + CA['s1']) / 2 - YB['cpProjStation']) < 0.05
        and abs(CA['latOut'] - YB['cpAccessLatOut']) < 1e-6 and CA['latOut'] < YB['cpProjLat']
        and abs(CA['y'] - YBM['deckY']) < 1e-6 and len(CA.get('columns', [])) == 2
        and all(c['embedded'] and abs(c['baseY'] - (c['groundY'] - 0.5)) < 1e-6 for c in CA['columns']),
        f"s {CA['s0']:.2f}…{CA['s1']:.2f} (CP s={YB['cpProjStation']:.2f}) · lat {CA['latIn']}→{CA['latOut']:.2f} (CP lat={YB['cpProjLat']:.2f}) · y={CA['y']:.2f}")
    # 검문소 풋프린트 플레이트
    PL = YB['checkpointPlate']
    chk('S5', '검문소 기준 풋프린트 플레이트 — 8.4 × 34.4 m · rot −0.51 · center (260.2, 173.5) · 지반 A 공원 상부 위 얇은 슬래브',
        abs(PL['center'][0] - 260.2) < 1e-9 and abs(PL['center'][1] - 173.5) < 1e-9
        and PL['size'] == [8.4, 34.4] and abs(PL['rot'] - (-0.51)) < 1e-9
        and PL['zone'] == 'A_seonyudo' and 0.15 < PL['thickness'] <= 1.0 and PL['topY'] > PL['groundY']
        and PL.get('embedded') is True and PL['baseY'] <= PL['minCornerGroundY'] + 1e-6,
        f"center={PL['center']} size={PL['size']} rot={PL['rot']} topY={PL['topY']:.2f} baseY={PL['baseY']:.2f} thickness={PL['thickness']:.2f} minCornerGround={PL['minCornerGroundY']:.2f} zone={PL['zone']}")
    # 동측 순환로 연결선 + 동편 순환로
    cl = YB['cpLink']; el = YB['eastLoop']
    cl_ok = len(cl['points']) >= 4 and all(p['zone'] == 'A_seonyudo' for p in cl['points']) and cl['length'] > 15
    el_ok = len(el['points']) >= 20 and sum(1 for p in el['points'] if p['zone'] == 'A_seonyudo') >= 20 and el['length'] > 100
    chk('S5', '동측 순환로 연결선 — 검문소 동측(u 4.2→28.2) → 동편 순환로 · 폭 4.6 m · 지반 A 사면/평탄 위 drape',
        cl_ok and el_ok,
        f"연결선 {cl['length']:.1f} m · {len(cl['points'])}점 / 동편 순환로 {el['length']:.1f} m · {len(el['points'])}점")
    chk('S5', '중앙분리대 (v3.8 · 19723/19725) — 노랑·검정 사선 방호벽 0.78×0.9 m · 상단 레일 · T자 쌍두 가로등 · `60` 속도제한 표지 · 바깥 인도 · 파란 버스전용차선(안쪽 1차선)',
        abs(YBM['medianLat'] + 7.7) < 1e-9 and abs(YB['median']['width'] - 0.78) < 1e-9
        and abs(YB['median']['height'] - 0.9) < 1e-9 and YB['median'].get('striped') is True
        and YB['median']['sEnd'] > YB['median']['sStart'] + 500
        and len(YB['median']['lamps']) >= 20 and YB['median']['sign']['value'] == 60
        and -60.0 < YB['median']['sign']['s'] < 60.0
        and abs(YBM['outerEdge'] - 11.3) < 1e-9,
        f"median lat={YBM['medianLat']} s {YB['median']['sStart']:.1f}…{YB['median']['sEnd']:.1f} · 높이 {YB['median']['height']} m · 가로등 {len(YB['median']['lamps'])}기 · 60 표지 s={YB['median']['sign']['s']:.1f} · outerEdge={YBM['outerEdge']}")

    # ─────────────────────────────── S6 ───────────────────────────────
    chk('S6', '전수 유한값 NaN/Inf 0건 — 선유교·전망대·양화대교 기하 전체',
        D['finite'] is True,
        'buildBridgeSummary + 3개 레이아웃 전수 스캔')
    # JS 구문 검사 (신규 2단계 파일 포함)
    js_files = sorted(os.path.join(dp, f) for dp, _, fs2 in os.walk(os.path.join(ROOT, 'src')) for f in fs2 if f.endswith('.js'))
    syn_fail = []
    if esprima is None:
        syn_fail.append('esprima missing')
    else:
        for f in js_files:
            try:
                esprima.parseModule(open(f, encoding='utf-8').read())
            except Exception as e:
                syn_fail.append(f"{os.path.relpath(f, ROOT)}: {e}")
    chk('S6', f'2단계 JS ES 모듈 구문 검사(esprima) — src/**/*.js {len(js_files)}개 파일',
        len(syn_fail) == 0, '전부 통과' if not syn_fail else '; '.join(syn_fail[:3]))
    # __SY_BRIDGES 요약 스키마
    sm = D['summary']
    schema_ok = (
        all(k in sm for k in ('seonyugyo', 'observatory', 'yanghwa'))
        and all(k in sm['seonyugyo'] for k in ('skewDeg', 'archRotationDeg', 'springSouth', 'springNorth', 'foundations', 'northBridge'))
        and all(k in sm['observatory'] for k in ('deckEL', 'deckY', 'ramp', 'stair', 'connection'))
        and all(k in sm['yanghwa'] for k in ('deckEL', 'deckY', 'laneCount', 'pockets', 'cpAccess', 'checkpointPlate', 'gateFront', 'gateRoad', 'gateWalk', 'abutments'))
        and sm['yanghwa']['median'].get('striped') is True and sm['yanghwa']['gateRoad']['columns'] == 0 and sm['yanghwa']['gateWalk']['columns'] == 0
        and sm['seonyugyo']['foundations'][0]['inPark'] is True
        and sm['seonyugyo']['foundations'][1]['inIsland'] is True
        and sm['yanghwa']['east']['northEnd']['inNorthBank'] is True
        and sm['yanghwa']['west']['northEnd']['inNorthBank'] is True
    )
    chk('S6', 'window.__SY_BRIDGES 요약 스키마 — 좌표/EL/기초 inPark·inIsland·inNorthBank 결과 포함',
        schema_ok,
        f"seonyugyo.skewDeg={sm['seonyugyo']['skewDeg']} · foundations={[ (f['id'], f['zone']) for f in sm['seonyugyo']['foundations'] ]}")

    passed = sum(1 for r in RESULTS if r[2])
    total = len(RESULTS)
    gates = {}
    for g, _, ok, _ in RESULTS:
        gates.setdefault(g, [0, 0])
        gates[g][1] += 1
        if ok:
            gates[g][0] += 1
    print('\n' + '─' * 78)
    print('GATE SUMMARY: ' + ' · '.join(f"{k} {v[0]}/{v[1]}" for k, v in gates.items()))
    print(f"TOTAL: {passed}/{total} PASS · {time.time() - t0:.1f}s")
    print('RESULT:', 'ALL PASS' if passed == total else f'{total - passed} FAILED')
    return 0 if passed == total else 1


if __name__ == '__main__':
    sys.exit(main())
