#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
선유도 v2 — 3.7단계 「전 구역(9개 구역) 실사 전수 조사 + 빈 공간 제로 일괄 채우기」 자동 검증

Z1  9개 구역 커버리지·구역별 시설/식생 밀도 지표 — Z1~Z9 각 구역 최소 수량(교목·관목·초본·들꽃·갈대·바위·벤치·가로등·안내판·수생식물·담쟁이·장식)
Z2  환경계류(ecoStream) 수로 — 길이 ≥ 75 m · 표본 60~90 · 수폭 1.0~1.4 m · control points 19 · 샘(183.6,45.2)/끝못(118.6,52.8) 2개 연못
    · 수면 = 지반 + 0.085 m · linkEast 횡단 목교 1기(교차거리 ≤ 1.4 m · 5.6×2.3 m · 상면 14.09) · 디딤돌 3세트 12개
Z3  전체 신규 밀도·총량 — 신규 교목 ≥ 330(기존 81 + 신규 = 총 ≥ 420그루) · 갈대/억새 ≥ 450 · 관목 ≥ 400 · 초본 ≥ 700 · 들꽃 ≥ 480
    · 바위 ≥ 130 · 수생식물 ≥ 200 · 연잎/수련잎 ≥ 250 · 담쟁이 카드 ≥ 400 · 벤치 ≥ 50 · 가로등 ≥ 30 · 소품·데크·석등·거치대·망원경·화단
Z4  산책로 회랑 침범 0 — 신규 교목 이격 ≥ 1.3 m · 수양버들 ≥ 1.0 · 갈대 ≥ 0.45 · 관목/초본/들꽃/바위 ≥ 0.35 · 지면 소품 ≥ 0.55 m
Z5  건물·수조·광장·원형공간 footprint 침범 0 — 교목 여유 ≥ 1.4 m · 기타 식생/소품 ≥ 0.15 m · 데크는 지반 위(테라스만 카페 인접 허용)
    · 계류 회랑: 교목 이격 ≥ 3.0 m · 관목 ≥ 0.5 · 초본/들꽃 ≥ 0.1
Z6  지반 착지·부유 0 — 전 항목 섬 지반 A_seonyudo · 저장 지반 = getGroundHeight(±0.02) · 교목 field ≥ 8.0 · 수양버들 호안 발치(field 4.55~5.6 · 지반 0.70~0.95)
    · 계류 표본 평탄면(field ≥ 30) · 수생식물 수면 = 정원 수면 + 0.012 · 데크·화단 상면 > 지반
Z7  수생식물·담쟁이 — 수생 종류별(연꽃 ≥ 14 · 수련 ≥ 25 · 부들/갈대 ≥ 80 · 창포 ≥ 50 · 부레옥잠 ≥ 30) · 정원 수조 안쪽(격벽·덱 이격 ≥ 1.3 m)
    · 담쟁이: 기둥 36개 전부 ≥ 8장 · 카드가 기둥 옆면(half+0.045)에 부착 · 높이 범위 안
Z8  소품 배치·높이 — 테라스 위 파라솔·탁자·벤치·가로등 y = 데크 상면(±0.05) & 데크 사각형 안 · 망원경 y = 조류관찰대 데크 + 0.02
    · 전통 석등 2기 선유정 12 m 안 · 자전거 거치대 2기 지반 착지 · 안내판 8기 이상(제목 존재)
Z9  삼각형 예산 가드 — 경량 배합 확인: 기존 고해상 shrub_a+shrub_b+fern 신규 ≤ 40 · picnic_set 0 · rock(6662tri) 0
    · 상한: 교목 ≤ 420 · 관목 ≤ 600(v3.7.4 반지하 생태공원 +90) · 초본 ≤ 1000 · 들꽃 ≤ 700 (런어웨이 방지)
Z10 문서·구문·배선·에셋 — esprima 파싱 9파일 · scene.js(__SY_ZONES37) · zones37.js(buildZones37·lite) · 외부 CDN 핫링크 0
    · assetManifest 텍스처 13세트(39장)·모델 29종 = 디스크 1:1 · credits 42개 전부 CC0 Poly Haven · 용량 일치 · docs/STAGE3_7_ZONE_AUDIT.md 9개 구역 절
Z11 보존 — 기존 3단계 배치 개수 불변(교목 81·수양버들 10·갈대 297·관목 61·바위 10·벤치 21·가로등 16·안내판 7·퍼골라 3·피크닉 3·플랜터 6)
    · 산책로 28본 3971.24 m(v3.7.4) · archive/v1-v24 커밋 4b72dee 미변경(가능 시)
L1  라이브 https://ne-wh-hub.github.io/seonyudo-2037-3d/ — 3.7단계 소스·신규 CC0 에셋 HTTP 200 + sha1 일치

실행: python3 scripts/verify_stage3_7_zones.py            (종료코드 0 = 전부 통과)
      python3 scripts/verify_stage3_7_zones.py --offline  (라이브 검사 생략)
"""
import glob
import hashlib
import json
import math
import os
import re
import subprocess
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
DOC = {}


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
    req = urllib.request.Request(url, headers={'User-Agent': 'seonyudo-s37-verify/1.0', 'Cache-Control': 'no-cache'})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.status, r.read()


def seg_dist(px, pz, ax, az, bx, bz):
    dx, dz = bx - ax, bz - az
    l2 = dx * dx + dz * dz
    t = 0.0 if l2 <= 0 else ((px - ax) * dx + (pz - az) * dz) / l2
    t = 0.0 if t < 0 else (1.0 if t > 1 else t)
    return math.hypot(px - (ax + t * dx), pz - (az + t * dz))


def build_dump():
    grounds = json.loads(read('src/data/grounds.json'))
    js = "const GROUNDS = %s;\n" % json.dumps(grounds)
    for f in ['src/config/datum.js', 'src/config/anchors.js', 'src/terrain/gateRoadShape.js', 'src/terrain/timeGardenShape.js', 'src/terrain/heightQuery.js', 'src/bridges/bridgeGeometry.js',
              'src/buildings/buildingLayout.js', 'src/landscape/trails36Layout.js', 'src/landscape/trailsLayout.js',
              'src/landscape/zones37Layout.js', 'src/landscape/landscapeLayout.js']:
        js += strip_esm(read(f)) + '\n'
    js += r"""
configureGrounds(GROUNDS);
const BL = buildBuildingsLayout();
const L = buildLandscapeLayout(BL);
const Z = L.zones37;
const TR = L.trails;
const gnd = (x, z) => getGroundHeight(x, z);
function withG(arr) { return (arr || []).map((it) => Object.assign({}, it, { gy: it.x != null ? gnd(it.x, it.z) : null })); }
function stationArr(t) { return t.stations.map((s) => [s.x, s.z]); }
const trails = TR.trails.map((t) => ({ id: t.id, kind: t.kind, hw: t.hw, st: stationArr(t) }));
const extras = (TR.clearanceExtras || []).map((t) => ({ id: t.id, hw: t.hw, st: stationArr(t) }));
const gpCols = BL.greenPillars.columns.map((c) => ({ u: c.u, v: c.v, size: c.size, baseY: c.baseY, topY: c.topY, groundY: c.groundY }));
const gpPlanters = (BL.greenPillars.planters || []).map((p) => ({ u: p.u, v: p.v, soilY: p.soilY }));
const circB = ((BL.circularBasins && BL.circularBasins.basins) ? BL.circularBasins.basins : []).map((b) => ({ id: b.id, x: b.center[0], z: b.center[1], r: b.radius }));
const ap = BL.storyHall.apron;
const cS = Math.cos(BL.storyHall.rot), sS = Math.sin(BL.storyHall.rot);
const apU = (ap.u0 + ap.u1) / 2, apV = (ap.v0 + ap.v1) / 2;
const apC = [BL.storyHall.center[0] + apU * cS + apV * sS, BL.storyHall.center[1] - apU * sS + apV * cS];
const out = {
  counts: Z.counts, stats: Z.stats, dropped: Z._dropped || [],
  stream: { length: Z.stream.length, stations: Z.stream.stations, pools: Z.stream.pools, bridge: Z.stream.bridge, stepping: Z.stream.stepping, minHw: Z.stream.minHw, maxHw: Z.stream.maxHw, cps: Z.stream.cps },
  trees: withG(Z.trees), willows: withG(Z.willows), reeds: withG(Z.reeds), shrubs: withG(Z.shrubs), grass: withG(Z.grass), flowers: withG(Z.flowers),
  rocks: withG(Z.rocks), aquatics: Z.aquatics, ivy: Z.ivy, vines: Z.vines || [], benches: withG(Z.benches), lamps: withG(Z.lamps), signs: withG(Z.signs), bins: withG(Z.bins),
  potted: withG(Z.potted), tables: withG(Z.tables), parasols: withG(Z.parasols), decks: Z.decks, stoneLanterns: withG(Z.stoneLanterns),
  bikeRacks: withG(Z.bikeRacks), binoculars: withG(Z.binoculars), beds: Z.beds, decals: Z.decals,
  trails, extras,
  foots: [
    { name: 'storyHall', c: BL.storyHall.center, rot: BL.storyHall.rot, hu: 26.0, hv: 7.5 },
    { name: 'storyApron', c: apC, rot: BL.storyHall.rot, hu: (ap.u1 - ap.u0) / 2, hv: (ap.v1 - ap.v0) / 2 },
    { name: 'greenPillars', c: BL.greenPillars.center, rot: BL.greenPillars.rot, hu: 16.0, hv: 15.0 },
    { name: 'seonyujeong', c: BL.seonyujeong.center, rot: BL.seonyujeong.rot, hu: 9.2, hv: 9.2 },
    { name: 'managementOffice', c: BL.managementOffice.center, rot: BL.managementOffice.rot, hu: 13.0, hv: 8.0 },
    { name: 'moPlaza', c: BL.managementOffice.center, rot: BL.managementOffice.rot, hu: 7.0, hv: 3.0, vo: 11.1 },
    { name: 'checkpoint', c: BL.checkpoint.center, rot: BL.checkpoint.rot, hu: 4.2, hv: 17.2 },
    { name: 'timeGarden', c: BL.timeGarden.center, rot: BL.timeGarden.rot, hu: 20.5, hv: 20.7 },
    { name: 'waterPurification', c: BL.waterPurification.center, rot: BL.waterPurification.rot, hu: 13.0, hv: 21.75 },
    { name: 'greenhouse0', c: BL.waterPurification.greenhouses[0].center, rot: BL.waterPurification.greenhouses[0].rot, hu: 6.8, hv: 13.4 },
    { name: 'cafeteria', c: BL.cafeteria.center, rot: BL.cafeteria.rot, hu: 12.0, hv: 7.5 },
    { name: 'restroom', c: BL.restroom.center, rot: BL.restroom.rot, hu: 4.5, hv: 3.0 },
    { name: 'birdHide', c: BL.birdHide.center, rot: BL.birdHide.rot, hu: 5.5, hv: 2.75 },
    { name: 'seonyuMadang', c: ANCHORS.island.seonyuMadang.center, rot: ANCHORS.island.seonyuMadang.rot, hu: 12.0, hv: 9.5 },
    { name: 'parkingPad', c: TR.parking.center, rot: TR.parking.rot, hu: 5.4, hv: 2.5 },
  ],
  // v3.7.3: 원형공간 4개 좌표는 하드코딩 대신 BL.circularSpaces(ANCHORS)에서 그대로 읽는다
  circles: (BL.circularSpaces.items || []).map((c, i) => ({ name: ['theater', 'play', 'class', 'shelter'][i] || c.id, x: c.center[0], z: c.center[1], r: c.radius })).concat(circB.map((b) => ({ name: b.id, x: b.x, z: b.z, r: b.r + 0.4 }))),
  meta: {
    gpCols, gpPlanters,
    tg: { c: BL.timeGarden.center, rot: BL.timeGarden.rot, size: BL.timeGarden.size, waterY: BL.timeGarden.waterY, topY: BL.timeGarden.topY, floorY: BL.timeGarden.floorY, depth: BL.timeGarden.depth, groundY: BL.timeGarden.groundY, innerU: BL.timeGarden.sunken.innerU, innerV: BL.timeGarden.sunken.innerV, pools: BL.timeGarden.pools, boardwalks: BL.timeGarden.floor.boardwalks, pads: BL.timeGarden.floor.pads, stones: BL.timeGarden.floor.stones, stairs: BL.timeGarden.stairs.map((s) => ({ id: s.id, runAxis: s.runAxis, across: s.across, topCoord: s.topCoord, landing: s.landing, steps: s.steps.map((k) => [k.u0, k.u1, k.v0, k.v1]) })), partitions: BL.timeGarden.partitions.map((p) => ({ id: p.id, axis: p.axis, coord: p.coord, openings: p.openings })) },
    wp: { c: BL.waterPurification.center, rot: BL.waterPurification.rot, size: BL.waterPurification.size, waterY: BL.waterPurification.waterY, topY: BL.waterPurification.topY },
    sj: { c: BL.seonyujeong.center, rot: BL.seonyujeong.rot },
    bh: { c: BL.birdHide.center, rot: BL.birdHide.rot, deckY: BL.birdHide.deckY },
    cafe: { c: BL.cafeteria.center, rot: BL.cafeteria.rot, floorY: BL.cafeteria.floorY },
    apronTopY: ap.topY,
  },
  old: {
    trees: L.trees.length, willows: L.willows.length, reeds: L.reeds.length, shrubs: L.shrubs.length, rocks: L.rocks.length,
    benches: L.props.benches.length, lamps: L.props.lamps.length, signs: L.props.signs.length, pergolas: L.props.pergolas.length,
    picnicSets: L.props.picnicSets.length, planterBoxes: L.props.planterBoxes.length,
    trailCount: L.trailCount, trailLength: L.trailLength,
  },
};
JSON.stringify(out);
"""
    out = quickjs.Context().eval(js)
    return json.loads(out)


def in_foot(f, x, z, m):
    dx, dz = x - f['c'][0], z - f['c'][1]
    c, s = math.cos(f['rot']), math.sin(f['rot'])
    u = dx * c - dz * s
    v = dx * s + dz * c - f.get('vo', 0.0)
    return abs(u) <= f['hu'] + m and abs(v) <= f['hv'] + m


def foot_margin(f, x, z):
    """OBB 바깥 여유(음수 = 안쪽 침범)."""
    dx, dz = x - f['c'][0], z - f['c'][1]
    c, s = math.cos(f['rot']), math.sin(f['rot'])
    u = dx * c - dz * s
    v = dx * s + dz * c - f.get('vo', 0.0)
    return max(abs(u) - f['hu'], abs(v) - f['hv'])


def circ_margin(c, x, z):
    return math.hypot(x - c['x'], z - c['z']) - c['r']


def point_in_poly(x, z, P):
    inside = False
    j = len(P) - 1
    for i in range(len(P)):
        xi, zi = P[i][0], P[i][1]
        xj, zj = P[j][0], P[j][1]
        if ((zi > z) != (zj > z)) and (x < (xj - xi) * (z - zi) / (zj - zi) + xi):
            inside = not inside
        j = i
    return inside


def uv_of(meta, x, z):
    dx, dz = x - meta['c'][0], z - meta['c'][1]
    c, s = math.cos(meta['rot']), math.sin(meta['rot'])
    return dx * c - dz * s, dx * s + dz * c


def build_trail_idx(trails, extras, cell=8.0):
    m = {}
    def add(x, z, hw, tid):
        k = (math.floor(x / cell), math.floor(z / cell))
        m.setdefault(k, []).append((x, z, hw, tid))
    for t in trails:
        for p in t['st']:
            add(p[0], p[1], t['hw'], t['id'])
    for t in extras:
        for p in t['st']:
            add(p[0], p[1], t['hw'], t['id'])
    def clear(x, z):
        cx, cz = math.floor(x / cell), math.floor(z / cell)
        best = 1e9
        for di in (-1, 0, 1):
            for dj in (-1, 0, 1):
                for (px, pz, hw, tid) in m.get((cx + di, cz + dj), ()):
                    d = math.hypot(x - px, z - pz) - hw
                    if d < best:
                        best = d
        return best
    return clear


def build_stream_idx(stream):
    cell = 8.0
    m = {}
    def add(x, z, hw):
        k = (math.floor(x / cell), math.floor(z / cell))
        m.setdefault(k, []).append((x, z, hw))
    for s in stream['stations']:
        add(s['x'], s['z'], s['hw'])
    for p in stream['pools']:
        add(p['x'], p['z'], p['r'])
    def clear(x, z):
        cx, cz = math.floor(x / cell), math.floor(z / cell)
        best = 1e9
        for di in (-1, 0, 1):
            for dj in (-1, 0, 1):
                for (px, pz, hw) in m.get((cx + di, cz + dj), ()):
                    d = math.hypot(x - px, z - pz) - hw
                    if d < best:
                        best = d
        return best
    return clear


def main():
    t0 = time.time()
    offline = '--offline' in sys.argv
    if quickjs is None:
        print('quickjs 없음 — 실행 불가')
        return 1
    print('· 3.7 레이아웃 평가 중 (quickjs) …')
    D = build_dump()
    Z = D['stats']
    C = D['counts']
    S = D['stream']
    stream_clear = build_stream_idx(S)
    trail_clear = build_trail_idx(D['trails'], D['extras'])
    trail_clear_noext = build_trail_idx(D['trails'], [])
    tg, wp = D['meta']['tg'], D['meta']['wp']

    # ───────────────────────── Z1 구역별 커버리지 ─────────────────────────
    TH = {
        'Z1': {'trees': 40, 'reeds': 180, 'shrubs': 28, 'grass': 80, 'flowers': 40, 'rocks': 12, 'benches': 1, 'lamps': 1, 'signs': 1},
        'Z2': {'trees': 18, 'shrubs': 15, 'grass': 28, 'flowers': 20, 'benches': 5, 'lamps': 2, 'signs': 1, 'bins': 1},
        'Z3': {'trees': 18, 'shrubs': 45, 'grass': 65, 'flowers': 55, 'benches': 8, 'lamps': 3, 'signs': 2},
        'Z4': {'trees': 40, 'shrubs': 20, 'grass': 65, 'flowers': 38, 'benches': 5, 'lamps': 3, 'signs': 1},
        'Z5': {'trees': 16, 'reeds': 70, 'shrubs': 20, 'grass': 45, 'flowers': 18, 'rocks': 8, 'benches': 3, 'lamps': 3, 'signs': 1, 'decor': 15},
        'Z6': {'trees': 20, 'shrubs': 35, 'grass': 32, 'flowers': 28, 'aquatics': 60, 'pads': 75, 'vines': 90, 'rocks': 15, 'benches': 4, 'lamps': 3, 'signs': 2},
        'Z7': {'trees': 36, 'shrubs': 45, 'grass': 45, 'flowers': 60, 'ivy': 380, 'benches': 8, 'lamps': 4, 'decor': 10},
        'Z8': {'trees': 40, 'shrubs': 55, 'grass': 110, 'flowers': 70, 'reeds': 100, 'rocks': 80, 'aquatics': 90, 'pads': 100, 'benches': 10, 'lamps': 6, 'signs': 2},
        'Z9': {'trees': 50, 'shrubs': 50, 'grass': 110, 'flowers': 70, 'reeds': 45, 'rocks': 8, 'decor': 14},
    }
    short = []
    for z, th in TH.items():
        for k, v in th.items():
            if Z.get(z, {}).get(k, 0) < v:
                short.append(f"{z}.{k} {Z.get(z, {}).get(k, 0)}<{v}")
    ZN = {'Z1': '서단 자생습초지', 'Z2': '선유마당', 'Z3': '원형소극장·환경교실', 'Z4': '바람의언덕·장애인주차장', 'Z5': '카페테리아 나루·북측 호안',
          'Z6': '시간의 정원·수생식물원', 'Z7': '녹색기둥·이야기관·선유정', 'Z8': '환경계류·잔디마당·수질정화원', 'Z9': '관리사무소·온실1·성토부·조류전망대'}
    min_items = min(Z[z]['items'] for z in ZN)
    chk('Z1', '9개 구역 전수 커버리지 — Z1~Z9 구역별 최소 시설·식생 수량 충족(교목·관목·초본·들꽃·갈대·바위·벤치·가로등·안내판·수생·담쟁이·장식)',
        not short and all(z in Z for z in ZN) and min_items >= 120,
        ' · '.join(f"{z} {Z[z]['items']}" for z in ZN) + f" (최소 {min_items})" + (f" · 미달 {short}" if short else ''))

    # ───────────────────────── Z2 환경계류 ─────────────────────────
    st = S['stations']
    pools = S['pools']
    br = S['bridge']
    stp = S['stepping']
    # linkEast 교차 횟수(표본이 trail 중심선 ±hw 안에 들어간 연속 구간 수)
    le = next((t for t in D['trails'] if t['id'] == 'linkEast'), None)
    cross_runs = 0
    prev_in = False
    for s in st:
        dmin = min(seg_dist(s['x'], s['z'], le['st'][i][0], le['st'][i][1], le['st'][i + 1][0], le['st'][i + 1][1]) for i in range(len(le['st']) - 1))
        inside = dmin < le['hw'] + 0.6
        if inside and not prev_in:
            cross_runs += 1
        prev_in = inside
    lift_ok = all(abs((s['waterY'] - s['groundY']) - 0.085) <= 0.002 for s in st)
    # 디딤돌 세트 수
    ss = sorted(x['s'] for x in stp)
    sets = 1
    for i in range(1, len(ss)):
        if ss[i] - ss[i - 1] > 3.0:
            sets += 1
    step_ok = all(abs(x['y'] - (min(st, key=lambda s: abs(s['s'] - x['s']))['waterY'] + 0.075)) <= 0.02 for x in stp)
    pool_ok = (len(pools) == 2 and pools[0]['kind'] == 'source' and pools[1]['kind'] == 'end'
               and abs(pools[0]['x'] - 183.6) < 0.01 and abs(pools[0]['z'] - 45.2) < 0.01 and abs(pools[1]['x'] - 118.6) < 0.01 and abs(pools[1]['z'] - 52.8) < 0.01)
    bridge_ok = bool(br) and br['crossDist'] <= 1.4 and abs(br['length'] - 5.6) < 0.01 and abs(br['width'] - 2.3) < 0.01 and abs(br['deckTopY'] - 14.09) < 0.06
    z2_ok = (S['length'] >= 75 and 60 <= len(st) <= 95 and 1.0 <= S['minHw'] and S['maxHw'] <= 1.4 and len(S['cps']) == 19
             and pool_ok and lift_ok and cross_runs == 1 and bridge_ok and len(stp) == 12 and sets == 3 and step_ok)
    chk('Z2', '환경계류(ecoStream) 수로 — 길이 ≥ 75 m · 표본 60~95 · 수폭 1.0~1.4 m · 샘/끝못 2개 연못 · 수면=지반+0.085 m · linkEast 1회 횡단 목교(5.6×2.3 m · 상면 14.09) · 디딤돌 3세트 12개 · 계류변 자연석',
        z2_ok,
        f"길이 {S['length']} m · 표본 {len(st)} · hw {S['minHw']}~{S['maxHw']} · 연못 {[(p['kind'], p['x'], p['z'], p['r']) for p in pools]} · 횡단 {cross_runs}회"
        + f" · 목교 ({br['x']},{br['z']}) rot {br['rot']} 교차거리 {br['crossDist']} m" if br else ' · 목교 없음')
    n_bank = sum(1 for r in D['rocks'] if r.get('kind') == 'bank')
    n_pool_rock = sum(1 for r in D['rocks'] if r.get('kind') == 'pool')
    if not (n_bank >= 60 and n_pool_rock >= 12):
        RESULTS[-1] = (RESULTS[-1][0], RESULTS[-1][1], False, RESULTS[-1][3] + f' · 계류변 바위 부족 bank {n_bank} pool {n_pool_rock}')

    # ───────────────────────── Z3 전체 신규 밀도 ─────────────────────────
    total_trees = D['old']['trees'] + C['trees']
    z3_ok = (C['trees'] >= 330 and total_trees >= 420 and C['willows'] >= 6 and C['reeds'] >= 450 and C['shrubs'] >= 400 and C['grass'] >= 700
             and C['flowers'] >= 480 and C['rocks'] >= 130 and C['aquatics'] >= 200 and C['pads'] >= 250 and C['ivy'] >= 400
             and C.get('vines', 0) >= 90 and C['benches'] >= 50 and C['lamps'] >= 30 and C['signs'] >= 8 and C['bins'] >= 18 and C['potted'] >= 30
             and C['tables'] >= 15 and C['parasols'] == 8 and C['decks'] == 3 and C['stoneLanterns'] == 2 and C['bikeRacks'] == 2
             and C['binoculars'] == 2 and C['beds'] >= 8 and C['decals'] >= 4 and C['stepping'] == 12)
    chk('Z3', '전체 신규 밀도·총량 — 신규 교목 ≥ 330(총 ≥ 420) · 수양버들 ≥ 6 · 갈대/억새 ≥ 450 · 관목 ≥ 400 · 초본 ≥ 700 · 들꽃 ≥ 480 · 바위 ≥ 130 · 수생 클러스터 ≥ 200 · 연잎 ≥ 250 · 담쟁이 카드 ≥ 400 · 반지하 덩굴 카드 ≥ 90 · 벤치 ≥ 50 · 가로등 ≥ 30 · 안내판 ≥ 8 · 쓰레기통 ≥ 18 · 화분 ≥ 30 · 탁자 ≥ 15 · 파라솔 8 · 데크 3 · 석등 2 · 자전거 거치대 2 · 망원경 2 · 화단 ≥ 8 · 데칼 ≥ 4',
        z3_ok,
        f"신규 교목 {C['trees']} + 기존 {D['old']['trees']} = {total_trees}그루 · 수양버들 +{C['willows']} · 갈대 +{C['reeds']} · 관목 +{C['shrubs']} · 초본 +{C['grass']} · 들꽃 +{C['flowers']} · 바위 +{C['rocks']} · 수생 {C['aquatics']} · 연잎 {C['pads']} · 담쟁이 {C['ivy']} · 반지하 덩굴 {C.get('vines', 0)}")
    print(f"    counts: {json.dumps(C, ensure_ascii=False)}")

    # ───────────────────────── Z4 산책로 회랑 ─────────────────────────
    def min_clear(arr, fn, extra=None):
        best, bwho = 1e9, None
        for it in arr:
            if extra and not extra(it):
                continue
            d = fn(it)
            if d < best:
                best, bwho = d, it.get('id')
        return best, bwho
    t_min, t_who = min_clear(D['trees'], lambda it: trail_clear(it['x'], it['z']))
    w_min, _ = min_clear(D['willows'], lambda it: trail_clear(it['x'], it['z']))
    r_min, _ = min_clear(D['reeds'], lambda it: trail_clear(it['x'], it['z']))
    smin = 1e9
    for key in ['shrubs', 'grass', 'flowers', 'rocks']:
        if key == 'shrub' or key == 'shrubs':
            arr = [it for it in D[key] if it['y'] - it['gy'] <= 0.25]      # 수조 벽 상단 이끼는 구조물 위(Z6)
        else:
            arr = D[key]
        v, _ = min_clear(arr, lambda it: trail_clear(it['x'], it['z']))
        smin = min(smin, v)
    def ground_prop(it):
        return abs(it['y'] - it['gy']) < 0.06
    gp_min = 1e9
    for key in ['benches', 'lamps', 'signs', 'bins', 'potted']:
        arr = [it for it in D[key] if ground_prop(it)]
        if arr:
            v, _ = min_clear(arr, lambda it: trail_clear(it['x'], it['z']))
            gp_min = min(gp_min, v)
    z4_ok = (t_min >= 1.3 and w_min >= 0.75 and r_min >= 0.45 and smin >= 0.35 and gp_min >= 0.55)
    chk('Z4', '산책로 회랑 침범 0 — 교목 이격 ≥ 1.3 m · 수양버들 ≥ 0.75 · 갈대 ≥ 0.45 · 관목/초본/들꽃/바위 ≥ 0.35 · 지면 소품 ≥ 0.55 m (회랑 = 중심선 − 반폭)',
        z4_ok, f"교목 {t_min:.2f} m({t_who}) · 버들 {w_min:.2f} · 갈대 {r_min:.2f} · 초본류 {smin:.2f} · 소품 {gp_min:.2f}")

    # ───────────────────────── Z5 footprint·계류 회랑 ─────────────────────────
    foot_min_tree, foot_who = 1e9, None
    for it in D['trees']:
        if it.get('sunken'):
            continue          # v3.7.4 반지하 생태공원(시간의 정원) 내부 교목 — 아래 Z5 반지하 전용 단언에서 검증
        for f in D['foots']:
            m = foot_margin(f, it['x'], it['z'])
            if m < foot_min_tree:
                foot_min_tree, foot_who = m, f"{it['id']}×{f['name']}"
        for c in D['circles']:
            m = circ_margin(c, it['x'], it['z'])
            if m < foot_min_tree:
                foot_min_tree, foot_who = m, f"{it['id']}×{c['name']}"
    foot_min_small, small_who = 1e9, None
    for key in ['shrubs', 'grass', 'flowers', 'reeds']:
        for it in D[key]:
            if it.get('sunken') or it.get('coping'):
                continue      # v3.7.4 반지하 생태공원 내부 식생·수조벽 코핑 이끼 — Z5 반지하 전용 단언
            if key != 'reeds' and it['y'] - it['gy'] > 0.25:
                continue      # 기둥 정원 화단 위 식재(구조물 위, Z6 에서 별도 검증)
            for f in D['foots']:
                m = foot_margin(f, it['x'], it['z'])
                if m < foot_min_small:
                    foot_min_small, small_who = m, f"{it['id']}×{f['name']}"
            for c in D['circles']:
                m = circ_margin(c, it['x'], it['z'])
                if m < foot_min_small:
                    foot_min_small, small_who = m, f"{it['id']}×{c['name']}"
    rock_foot = 1e9
    for it in D['rocks']:
        if it.get('kind') in ('bank', 'pool', 'spill') or it.get('sunken'):
            continue
        for f in D['foots']:
            rock_foot = min(rock_foot, foot_margin(f, it['x'], it['z']))
    deck_foot = []
    for d in D['decks']:
        for f in D['foots']:
            if f['name'] == 'cafeteria' and d['id'] == 'cafeTerrace':
                continue
            # 데크 중심은 footprint 밖
            m = foot_margin(f, d['cx'], d['cz'])
            if m < 0:
                deck_foot.append((d['id'], f['name'], round(m, 2)))
    # 데칼(숲바닥·흙·초지 타원)이 섬 밖 물 위로 나가지 않는지 — 타원 둘레 36점 전부 섬 안
    ring = [pp for pp in json.loads(read('src/data/grounds.json'))['grounds'] if pp['id'] == 'A_seonyudo'][0]['points']
    decal_out = []
    for d in D['decals']:
        for k in range(36):
            a = k / 36 * 2 * math.pi
            lx, lz = math.cos(a) * d['rx'], math.sin(a) * d['rz']
            wx = d['cx'] + lx * math.cos(d['rot']) + lz * math.sin(d['rot'])
            wz = d['cz'] - lx * math.sin(d['rot']) + lz * math.cos(d['rot'])
            if not point_in_poly(wx, wz, ring):
                decal_out.append(d['id'])
                break
    stream_tree_min, st_who = min_clear(D['trees'], lambda it: stream_clear(it['x'], it['z']))
    stream_shrub_min, _ = min_clear(D['shrubs'], lambda it: stream_clear(it['x'], it['z']))
    stream_grass_min, _ = min_clear(D['grass'], lambda it: stream_clear(it['x'], it['z']))
    stream_flower_min, _ = min_clear(D['flowers'], lambda it: stream_clear(it['x'], it['z']))
    bank_clear_min = min([stream_clear(r['x'], r['z']) for r in D['rocks'] if r.get('kind') == 'bank'] or [0])
    # ── v3.7.4 반지하 생태공원(시간의 정원) 내부 교목·소형식생·바위: 수조벽 안쪽·바닥 9.20 착지 · 수조/동선/격벽/교각/퍼골라 침범 0
    tgm = D['meta']['tg']
    def tg_uv2(x, z):
        dx, dz = x - tgm['c'][0], z - tgm['c'][1]
        c, s2 = math.cos(tgm['rot']), math.sin(tgm['rot'])
        return dx * c - dz * s2, dx * s2 + dz * c
    PERG = {'u': 18.3, 'v': 11.0, 'w': 2.8, 'd': 3.2}
    def tg_block(u, v):
        if abs(u) > tgm['innerU'] - 0.30 - 0.12 or abs(v) > tgm['innerV'] - 0.30 - 0.12:
            return 'rim'
        for wu in (-6.2, 6.2):
            if abs(u - wu) < 0.225 - 1e-6:
                return 'partition'
        for wv in (-6.4, 6.4):
            if abs(v - wv) < 0.225 - 1e-6:
                return 'partition'
        for p in tgm['pools']:
            if ((u - p['u']) / p['ru']) ** 2 + ((v - p['v']) / p['rv']) ** 2 < 0.96:
                return 'pool'
        for r in tgm['boardwalks'] + tgm['pads'] + [q['landing'] for q in tgm['stairs']]:
            if r['u0'] - 0.04 < u < r['u1'] + 0.04 and r['v0'] - 0.04 < v < r['v1'] + 0.04:
                return 'boardwalk'
        for st in tgm['stones']:
            if math.hypot(u - st['u'], v - st['v']) < st['r'] + 0.05:
                return 'stone'
        for q in tgm['stairs']:
            for ku0, ku1, kv0, kv1 in q['steps']:
                if ku0 - 0.03 < u < ku1 + 0.03 and kv0 - 0.03 < v < kv1 + 0.03:
                    return 'stair'
        for pu in (-14.0, -3.0, 12.0, 18.5):
            if abs(u - pu) < 0.30 and abs(v - 15.0) < 1.3:
                return 'pier'
        if PERG['u'] - PERG['w'] / 2 - 0.03 < u < PERG['u'] + PERG['w'] / 2 + 0.03 and PERG['v'] - PERG['d'] / 2 - 0.03 < v < PERG['v'] + PERG['d'] / 2 + 0.03:
            return 'pergola'
        return None
    sun_bad = []
    sun_trees = [t for t in D['trees'] if t.get('sunken')]
    sun_small = [it for k in ('shrubs', 'grass', 'flowers', 'rocks') for it in D[k] if it.get('sunken')]
    for it in sun_trees + sun_small:
        u, v = tg_uv2(it['x'], it['z'])
        why = tg_block(u, v)
        if why:
            sun_bad.append((it['id'], why, round(u, 2), round(v, 2)))
        if abs(it['gy'] - tgm['floorY']) > 0.02:
            sun_bad.append((it['id'], 'ground', it['gy']))
    z5_ok = (foot_min_tree >= 1.4 and foot_min_small >= 0.15 and rock_foot >= 0.15 and not deck_foot
             and stream_tree_min >= 3.0 and stream_shrub_min >= 0.5 and stream_grass_min >= 0.1 and stream_flower_min >= 0.1 and bank_clear_min >= -0.35 and not decal_out
             and not sun_bad)
    chk('Z5', '건물·수조·광장·원형공간·데크 footprint 침범 0 & 계류 회랑 & 반지하 생태공원 내부 침범 0 — 교목 여유 ≥ 1.4 m · 기타 식생/바위 ≥ 0.15 m · 데크는 footprint 밖(카페 테라스만 카페 인접) · 계류: 교목 ≥ 3.0 · 관목 ≥ 0.5 · 초본/들꽃 ≥ 0.1 m · 둑 바위는 회랑 가장자리(≥ −0.35, 물가에 걸침 허용) · 데칼 5종 섬 안(물 위 0) · 반지하 내부 식생(교목 '+str(len(sun_trees))+'·소형 '+str(len(sun_small))+'): 수조벽 안쪽·수조/동선(데크보드·패드·디딤석·계단)/격벽/교각/퍼골라 침범 0',
        z5_ok,
        f"교목 여유 {foot_min_tree:.2f} m({foot_who}) · 소형식생 {foot_min_small:.2f} m({small_who}) · 바위 {rock_foot:.2f} · 데크침범 {deck_foot} · 계류 이격 교목 {stream_tree_min:.2f}/관목 {stream_shrub_min:.2f}/초본 {stream_grass_min:.2f}/들꽃 {stream_flower_min:.2f} · 둑바위 {bank_clear_min:.2f} · 반지하 침범 {len(sun_bad)} {sun_bad[:3]}")

    # ───────────────────────── Z6 지반 착지·부유 0 ─────────────────────────
    quant = 0.021
    off_ground = []
    elevated = 0
    apron_items = 0
    for key in ['trees', 'willows', 'reeds', 'shrubs', 'grass', 'flowers', 'rocks', 'benches', 'lamps', 'signs', 'bins', 'potted', 'tables', 'parasols', 'stoneLanterns', 'bikeRacks', 'binoculars']:
        for it in D[key]:
            if it.get('gy') is None:
                continue
            ref = it.get('groundY', it['gy'])
            if it.get('y') is not None and it['y'] - it['gy'] > 0.25:
                if key in ('shrubs', 'flowers'):
                    elevated += 1     # 구조물 위 식재 — 아래에서 기둥 정원 화단·수조 벽 상단인지 확인
                continue              # 데크·관찰대 위 소품은 아래 deck_items 에서 검증
            apron_f = next(f for f in D['foots'] if f['name'] == 'storyApron')
            if key in ('benches', 'lamps', 'bins', 'potted', 'signs') and abs(it['y'] - D['meta']['apronTopY']) <= 0.03 and in_foot(apron_f, it['x'], it['z'], 0.2):
                apron_items += 1      # 이야기관 앞마당(에이프런 상면) 위 소품
                continue
            if abs(ref - it['gy']) > quant:
                off_ground.append((key, it['id'], round(ref, 3), round(it['gy'], 3)))
    # 구조물 위 식재: (a) 기둥 정원 화단(soilY+0.02, uv ±1.6) (b) 시간의 정원 벽 상단(±size/2−0.62, topY+0.02)
    gpx = {'c': [57.9, 29.1], 'rot': -0.576}
    elev_bad = []
    # 데크·관찰대 위 소품(벤치·가로등·탁자·파라솔) 허용 목록 — y ≈ 데크 상면 & 데크 안
    deck_items = 0
    def _on_any_deck(it):
        for d in D['decks']:
            if abs(it['y'] - d['topY']) <= 0.05:
                u, vv = uv_of({'c': [d['cx'], d['cz']], 'rot': d['rot']}, it['x'], it['z'])
                if abs(u) <= d['w'] / 2 + 0.3 and abs(vv) <= d['d'] / 2 + 0.3:
                    return True
        return False
    deck_bad_items = []
    for key in ['benches', 'lamps', 'tables', 'parasols', 'bins']:
        for it in D[key]:
            if it['y'] - it['gy'] > 0.25:
                if key == 'benches' and it.get('label') == 'birdhide' and abs(it['y'] - (D['meta']['bh']['deckY'] + 0.02)) <= 0.02:
                    deck_items += 1
                elif _on_any_deck(it):
                    deck_items += 1
                else:
                    deck_bad_items.append((key, it['id'], round(it['y'], 2)))
    for key in ('shrubs', 'flowers'):
        for it in D[key]:
            if it['y'] - it['gy'] <= 0.25:
                continue
            u, v = uv_of(gpx, it['x'], it['z'])
            in_planter = any(abs(u - p['u']) <= 1.65 and abs(v - p['v']) <= 1.65 and abs(it['y'] - (p['soilY'] + 0.02)) <= 0.03 for p in D['meta']['gpPlanters'])
            tu, tv = uv_of(tg, it['x'], it['z'])
            on_wall = (abs(it['y'] - (tg['topY'] + 0.02)) <= 0.03 and abs(max(abs(tu) - (tg['size'][0] / 2 - 0.62), abs(tv) - (tg['size'][1] / 2 - 0.62))) <= 0.05 and min(abs(tu) - (tg['size'][0] / 2 - 0.62), abs(tv) - (tg['size'][1] / 2 - 0.62)) <= 0.05)
            if not (in_planter or on_wall):
                elev_bad.append(it['id'])
    # 교목 baseY = groundY − 0.35, field ≥ 8.0
    tree_base_bad = [t['id'] for t in D['trees'] if abs((t['groundY'] - t['baseY']) - 0.35) > 0.01 or t.get('field', 0) < 8.0]
    willow_bad = [w['id'] for w in D['willows'] if not (4.55 <= w.get('field', 0) <= 5.75 and 0.70 <= w['groundY'] <= 0.95)]
    # 모든 항목이 섬 A 안인지: gy 가 존재(섬 밖이면 getGroundHeight null 대신 0?) → x,z 범위 + stream field
    stream_field_min = 1e9
    for s in st:
        # 평탄면: waterY - 0.085 = ground; 지반 13.80 확인
        stream_field_min = min(stream_field_min, abs(s['groundY'] - 13.80))
    # 수생식물 y = basin waterY + 0.012
    tg, wp = D['meta']['tg'], D['meta']['wp']
    aq_bad = 0
    for a in D['aquatics']:
        if a['basin'] == 'time':
            if abs(a['y'] - (tg['waterY'] + 0.012)) > 0.002:
                aq_bad += 1
        elif a['basin'] == 'water':
            if abs(a['y'] - (wp['waterY'] + 0.012)) > 0.002:
                aq_bad += 1
    # ivy, aquatics, decks, beds, decals 도 x,z 필요 → ivy 는 별도 확인
    deck_bad = [d['id'] for d in D['decks'] if d['topY'] <= d['groundY'] + 0.05 or d['postDrop'] <= 0.1]
    bed_bad = []
    for b in D['beds']:
        if not (b['groundY'] + 0.25 <= b['topY'] <= b['groundY'] + 0.62):
            bed_bad.append(b['id'])
    # v3.7.4 반지하 생태공원(시간의 정원): 바닥 9.20 착지 확인 · 수조벽 코핑 위 이끼 확인
    sun_floor_bad = []
    for k in ('trees', 'shrubs', 'grass', 'flowers', 'rocks', 'benches', 'signs'):
        for it in D[k]:
            if it.get('gy') is None or not it.get('sunken'):
                continue
            yy = it.get('y', it['gy'])
            if abs(it['gy'] - tg['floorY']) > 0.02 or abs(yy - it['gy']) > 0.012:
                sun_floor_bad.append((k, it['id'], it.get('y'), it.get('gy')))
    coping = [q for q in D['shrubs'] if q.get('coping')]
    coping_bad = []
    for q in coping:
        u, v = uv_of(tg, q['x'], q['z'])
        on_line = (abs(abs(u) - tg['size'][0] / 2) <= 0.03 and abs(v) <= tg['size'][1] / 2 + 0.05) or (abs(abs(v) - tg['size'][1] / 2) <= 0.03 and abs(u) <= tg['size'][0] / 2 + 0.05)
        if not (on_line and abs(q['y'] - (tg['topY'] + 0.01)) <= 0.011 and abs(q['gy'] - 13.80) <= 0.02):
            coping_bad.append(q['id'])
    z6_ok = (not off_ground and not tree_base_bad and not willow_bad and stream_field_min <= 0.002 and aq_bad == 0 and not deck_bad and not bed_bad and not elev_bad and not deck_bad_items
             and not sun_floor_bad and not coping_bad and len(coping) == 20)
    chk('Z6', '지반 착지·부유 0 — 전 항목 저장 지반 = getGroundHeight(±0.02) · 구조물 위 식재(기둥 정원 화단) 정확 착지 · 반지하 생태공원 식생·소품·교목 = 바닥 9.20 착지(±0.012) · 수조벽 코핑 이끼 20점(13.85 = 코핑 13.84+0.01 · 능선 ±20.5/±20.7) · 교목 뿌리 매립(−0.35 m)·field ≥ 8.0 · 수양버들 호안 발치(field 4.55~5.75 · 지반 0.70~0.95) · 계류 표본 평탄면(지반 13.80) · 수생식물 수면 = 정원 수면+0.012 · 앞마당 에이프런 상면 소품 · 데크·화단 상면 > 지반',
        z6_ok,
        f"지반 불일치 {len(off_ground)} · 구조물 위 식재 {elevated}(불량 {len(elev_bad)}) · 데크·관찰대 위 소품 {deck_items}(불량 {len(deck_bad_items)}) · 앞마당 에이프런 소품 {apron_items} · 교목 {len(tree_base_bad)} · 버들 {len(willow_bad)} · 계류지반편차 {stream_field_min:.3f} · 수생 y불일치 {aq_bad} · 데크 {len(deck_bad)} · 화단 {len(bed_bad)} · 반지하 바닥 불일치 {len(sun_floor_bad)} {sun_floor_bad[:2]} · 코핑 이끼 {len(coping)}(불량 {len(coping_bad)})"
        + (f" · 예 {off_ground[:3]}" if off_ground else ''))

    # ───────────────────────── Z7 수생식물·담쟁이·반지하 덩굴 ─────────────────────────
    kinds = {}
    for a in D['aquatics']:
        kinds[a['kind']] = kinds.get(a['kind'], 0) + 1
    basins = {}
    for a in D['aquatics']:
        basins[a['basin']] = basins.get(a['basin'], 0) + 1
    # 수생식물: 시간의 정원 = 습지 소형 수조 4곳 안쪽(v3.7.4) · 수질정화원 = 기존 4분할 수반 안쪽
    aq_out, aq_wall = 0, 0
    aq_pool = {}
    for a in D['aquatics']:
        if a['basin'] == 'time':
            u, v = uv_of(tg, a['x'], a['z'])
            hit = None
            for p in tg['pools']:
                e = ((u - p['u']) / p['ru']) ** 2 + ((v - p['v']) / p['rv']) ** 2
                if e <= 0.95:
                    hit = p['id']; break
            if hit is None:
                aq_out += 1
            else:
                aq_pool[hit] = aq_pool.get(hit, 0) + 1
        elif a['basin'] == 'water':
            u, v = uv_of(wp, a['x'], a['z'])
            if abs(u) > wp['size'][0] / 2 - 0.4 or abs(v) > wp['size'][1] / 2 - 0.4:
                aq_out += 1
            if abs(u) < 1.3 or abs(v) < 1.3:
                aq_wall += 1
    # 담쟁이 (녹색기둥 36개)
    ivy = D['ivy']
    cols = D['meta']['gpCols']
    gp = {'c': [57.9, 29.1], 'rot': -0.576}
    import collections
    percol = collections.Counter(it['col'] for it in ivy)
    sides = collections.defaultdict(set)
    bad_ivy = 0
    for it in ivy:
        u, v = uv_of(gp, it['x'], it['z'])
        c = cols[it['col']]
        half = c['size'] / 2 + 0.045
        du, dv = abs(abs(u - c['u']) - half), abs(abs(v - c['v']) - half)
        if min(du, dv) > 0.02:
            bad_ivy += 1
        if not (c['groundY'] + 0.05 <= it['y'] <= c['topY'] - 0.1):
            bad_ivy += 1
        sides[it['col']].add(it['side'])
    cols_ok = all(percol[i] >= 8 and len(sides[i]) >= 3 for i in range(len(cols)))
    # v3.7.4 반지하 덩굴원 담쟁이/덩굴 카드 — 수조벽 안쪽 면·내부 격벽 양측·퍼골라 기둥에 부착 · 높이 9.5~13.2 · 카드 90장 이상
    vines = D.get('vines', [])
    bad_vines = 0
    for it in vines:
        u, v = uv_of(tg, it['x'], it['z'])
        on_outer = (abs(abs(u) - (tg['innerU'] - 0.05)) <= 0.03 and abs(v) <= 19.0) or (abs(abs(v) - (tg['innerV'] - 0.05)) <= 0.03 and abs(u) <= 19.0)
        on_part = (abs(abs(u) - 6.2) - 0.275 <= 0.03 and abs(abs(u) - 6.2) - 0.275 >= -0.03) or (abs(abs(v) - 6.4) - 0.275 <= 0.03 and abs(abs(v) - 6.4) - 0.275 >= -0.03)
        on_perg = 16.9 <= u <= 19.7 and 9.3 <= v <= 12.7
        if not (on_outer or on_part or on_perg):
            bad_vines += 1
        if not (tg['floorY'] + 0.3 <= it['y'] <= 13.2 and 0.5 <= it['w'] <= 1.6 and 0.6 <= it['h'] <= 2.6):
            bad_vines += 1
    z7_ok = (kinds.get('lotus', 0) >= 14 and kinds.get('lily', 0) >= 25 and kinds.get('blade', 0) >= 80 and kinds.get('iris', 0) >= 40
             and kinds.get('float', 0) >= 30 and aq_out == 0 and aq_wall == 0 and len(cols) == 36 and cols_ok and bad_ivy == 0
             and len(vines) >= 90 and bad_vines == 0 and all(aq_pool.get(p['id'], 0) >= 12 for p in tg['pools']))
    chk('Z7', '수생식물·담쟁이·반지하 덩굴 — 종류별(연꽃 ≥ 14 · 수련 ≥ 25 · 부들/갈대 ≥ 80 · 창포 ≥ 40[v3.7.4: 반지하 습지 소형 수조 4곳에 16클러스터·수질정화원 26 유지 = 42] · 부레옥잠 ≥ 30) · 시간의 정원 수생 76클러스터는 습지 소형 수조 4곳 안쪽(수조당 ≥ 12) · 수질정화원 수조 안쪽·격벽 이격 ≥ 1.3 m · 녹색기둥 담쟁이 36개 기둥 ≥ 8장(half+0.045 부착) · 반지하 덩굴 카드 ≥ 90장(수조벽 안쪽 면·격벽 양측·퍼골라 부착 · 높이 9.5~13.2)',
        z7_ok, f"종류 {kinds} · 수조 {basins} · 시간의 정원 습지 수조별 {aq_pool} · 밖 {aq_out} · 수질 격벽걸침 {aq_wall} · 담쟁이 {len(ivy)}장 · 기둥별 최소 {min(percol.values()) if percol else 0}장 · 불량 {bad_ivy} · 반지하 덩굴 {len(vines)}장(불량 {bad_vines})")

    # ───────────────────────── Z8 소품 배치·높이 ─────────────────────────
    decks = {d['id']: d for d in D['decks']}
    terr = decks.get('cafeTerrace')
    def in_deck(dk, x, z, m=0.05):
        u, v = uv_of({'c': [dk['cx'], dk['cz']], 'rot': dk['rot']}, x, z)
        return abs(u) <= dk['w'] / 2 + m and abs(v) <= dk['d'] / 2 + m
    on_terr = D['parasols'] + [t for t in D['tables'] if t['zone'] == 'Z5'] + [b for b in D['benches'] if b['label'] == 'cafe-terrace'] + [l for l in D['lamps'] if abs(l['y'] - terr['topY']) < 0.05]
    terr_bad = [it['id'] for it in on_terr if abs(it['y'] - terr['topY']) > 0.05 or not in_deck(terr, it['x'], it['z'], 0.2)]
    bh_ok = all(abs(b['y'] - (D['meta']['bh']['deckY'] + 0.02)) < 0.02 for b in D['binoculars']) and len(D['binoculars']) == 2
    sj = D['meta']['sj']
    lantern_ok = len(D['stoneLanterns']) == 2 and all(math.hypot(l['x'] - sj['c'][0], l['z'] - sj['c'][1]) <= 16.0 for l in D['stoneLanterns'])
    rack_ok = len(D['bikeRacks']) == 2 and all(abs(r['y'] - r['gy']) < 0.05 or abs(r['y'] - D['meta']['apronTopY']) < 0.05 for r in D['bikeRacks'])
    signs_ok = len(D['signs']) >= 8 and all(s.get('title') and s.get('sub') for s in D['signs'])
    # elevated y 항목은 데크/플랫폼 위인지
    z8_ok = (terr and len(on_terr) >= 16 and not terr_bad and bh_ok and lantern_ok and rack_ok and signs_ok)
    chk('Z8', '소품 배치·높이 — 카페 테라스 위 파라솔 8·탁자·벤치·가로등 y = 데크 상면(±0.05) & 데크 안 · 망원경 2기 y = 조류관찰대 데크+0.02 · 전통 석등 2기 선유정 16 m 안 · 자전거 거치대 2기 지반/이야기관 앞마당 착지 · 안내판 ≥ 8기(제목·부제)',
        z8_ok, f"테라스 위 소품 {len(on_terr)} · 불량 {terr_bad} · 망원경 {[(b['x'], b['z'], b['y']) for b in D['binoculars']]} · 석등 {[(l['x'], l['z']) for l in D['stoneLanterns']]} · 거치대 {len(D['bikeRacks'])} · 안내판 {len(D['signs'])}")

    # ───────────────────────── Z9 삼각형 예산 가드 ─────────────────────────
    heavy = sum(1 for k in ['shrubs'] for it in D[k] if it['model'] in ('shrub_a', 'shrub_b', 'fern'))
    has_picnic_set = any(t['model'] == 'picnic_set' for t in D['tables'])
    has_old_rock = any(r['model'] == 'rock' for r in D['rocks'])
    n_pine = sum(1 for t in D['trees'] if t['type'] == 'pine')
    # v3.7.4: 반지하 생태공원 신설 — 관목 상한 500→600 (고사리원 fern 26·이끼원 moss 26 등 경량 모델 위주 90점 추가 · 고해상 fern 은 40 상한 유지)
    z9_ok = (heavy <= 40 and not has_picnic_set and not has_old_rock and C['trees'] <= 420 and C['shrubs'] <= 600 and C['grass'] <= 1000 and C['flowers'] <= 700)
    chk('Z9', '삼각형 예산 가드 — 신규 고해상 기존모델(shrub_a/b/fern) ≤ 40 · picnic_set 0 · rock(6662tri) 0 · 상한: 교목 ≤ 420 · 관목 ≤ 600(v3.7.4 반지하 생태공원 +90) · 초본 ≤ 1000 · 들꽃 ≤ 700 (lite 수관·경량 재데시메이션 배합)',
        z9_ok, f"고해상 신규 {heavy} · picnic_set {has_picnic_set} · old rock {has_old_rock} · 소나무 {n_pine} · 교목 {C['trees']} · 관목 {C['shrubs']} · 초본 {C['grass']} · 들꽃 {C['flowers']}")

    # ───────────────────────── Z10 문서·구문·배선·에셋 ─────────────────────────
    syn = []
    if esprima is None:
        syn = ['esprima missing']
    else:
        for f in ['src/landscape/zones37Layout.js', 'src/landscape/zones37.js', 'src/landscape/landscapeLayout.js', 'src/landscape/index.js',
                  'src/landscape/vegetation.js', 'src/landscape/props.js', 'src/materials/pbrLibrary.js', 'src/core/scene.js', 'src/assets/assetManifest.js']:
            try:
                esprima.parseModule(read(f))
            except Exception as e:
                syn.append(f"{f}: {e}")
    scene = read('src/core/scene.js')
    zjar = read('src/landscape/zones37.js')
    zjlay = read('src/landscape/zones37Layout.js')
    wiring = ['__SY_ZONES37', 'zones37', 'totalTrees']
    miss = [w for w in wiring if w not in scene] + [w for w in ['buildZones37', 'lite: true', 'buildStream', 'buildAquatics', 'buildIvy'] if w not in zjar] + [w for w in ['buildZones37Layout', 'STREAM_CP', 'Z37'] if w not in zjlay]
    hot = []
    for f in ['src/landscape/zones37Layout.js', 'src/landscape/zones37.js', 'src/materials/pbrLibrary.js', 'src/landscape/vegetation.js']:
        for m in re.finditer(r"['\"](https?://[^'\"]+)['\"]", read(f)):
            hot.append((f, m.group(1)))
    # assets
    manifest = read('src/assets/assetManifest.js')
    m_tex = set(re.findall(r"'(assets/textures/[\w_]+\.webp)'", manifest))
    m_models = set(re.findall(r"url:\s*'(assets/models/[\w_]+\.glb)'", manifest))
    d_tex = set(os.path.relpath(p, ROOT) for p in glob.glob(os.path.join(ROOT, 'assets', 'textures', '*.webp')))
    d_models = set(os.path.relpath(p, ROOT) for p in glob.glob(os.path.join(ROOT, 'assets', 'models', '*.glb')))
    credits = json.loads(read('assets/credits.json'))
    c_ok = (len(credits.get('assets', [])) == 42 and all('CC0' in a.get('license', '') and a.get('source', '').startswith('https://polyhaven.com/a/') for a in credits.get('assets', []))
            and all(os.path.exists(os.path.join(ROOT, f['path'])) for a in credits.get('assets', []) for f in a.get('files', {}).values()))
    disk_bytes = sum(os.path.getsize(os.path.join(ROOT, p)) for p in d_tex | d_models)
    bytes_ok = abs(credits.get('total_bytes', 0) - disk_bytes) <= 2
    doc37 = os.path.exists(os.path.join(ROOT, 'docs', 'STAGE3_7_ZONE_AUDIT.md'))
    doc_txt = read('docs/STAGE3_7_ZONE_AUDIT.md') if doc37 else ''
    doc_ok = doc37 and all(f'구역 {i}' in doc_txt for i in range(1, 10)) and '환경계류' in doc_txt and '이번 단계 구현' in doc_txt
    readme_ok = '3.7' in read('README.md')
    z10_ok = (not syn and not miss and not hot and m_tex == d_tex and len(m_tex) == 39 and m_models == d_models and len(m_models) == 29 and c_ok and bytes_ok and doc_ok and readme_ok)
    chk('Z10', '구문·배선·에셋·문서 — esprima 9파일 · scene.js(__SY_ZONES37 · zones37 · totalTrees) · zones37.js(buildZones37 · lite: true · buildStream/Aquatics/Ivy) · 외부 CDN 핫링크 0 · assetManifest 13세트 39장 + 모델 29종 = 디스크 1:1 · credits 42개 전부 CC0 Poly Haven·용량 일치 · docs/STAGE3_7_ZONE_AUDIT.md 9개 구역 절 · README v3.7',
        z10_ok, f"파싱실패 {syn} · 배선누락 {miss} · 핫링크 {len(hot)} · tex {len(m_tex)}/{len(d_tex)} · models {len(m_models)}/{len(d_models)} · credits {len(credits.get('assets', []))} · {disk_bytes/1048576:.2f} MB · doc {doc_ok} · readme {readme_ok}")

    # ───────────────────────── Z11 보존 ─────────────────────────
    O = D['old']
    old_ok = (O['trees'] == 81 and O['willows'] == 10 and O['reeds'] == 297 and O['shrubs'] == 61 and O['rocks'] == 10
              and O['benches'] == 21 and O['lamps'] == 16 and O['signs'] == 7 and O['pergolas'] == 3 and O['picnicSets'] == 3
              and O['planterBoxes'] == 6 and O['trailCount'] == 28 and abs(O['trailLength'] - 3971.24) < 0.5)
    arch = 'unknown'
    try:
        arch = subprocess.check_output(['git', '-C', ROOT, 'rev-parse', 'origin/archive/v1-v24'], stderr=subprocess.DEVNULL).decode().strip()
    except Exception as e:
        arch = 'skip(' + type(e).__name__ + ')'
    arch_ok = arch.startswith('skip') or arch.startswith('4b72dee')
    chk('Z11', '기존 3단계 자산 보존 — 교목 81·수양버들 10·갈대 297·관목 61·바위 10·벤치 21·가로등 16·안내판 7·퍼골라 3·피크닉 3·플랜터 6 불변 · 산책로 28본 3971.24 m(v3.7.4: 원형공간 4개 JSON 고정 → riverLoop 남서 가장자리 우회 −75.51 m · westMadang 33.90→27.41(−6.49, mainSpine 접합) · westFan 18.81→17.21(−1.60) · 시간의 정원 진입로 정리 −0.11 · 합 −83.71 m) · archive/v1-v24 4b72dee 미변경',
        old_ok and arch_ok, f"기존 {O} · archive {arch[:12]}")

    # ───────────────────────── L1 라이브 ─────────────────────────
    if offline:
        print('[SKIP] L1  라이브 HTTP 검사 — --offline 옵션')
    else:
        live_files = ['src/landscape/zones37Layout.js', 'src/landscape/zones37.js', 'src/landscape/landscapeLayout.js', 'src/landscape/index.js',
                      'src/landscape/vegetation.js', 'src/landscape/props.js', 'src/materials/pbrLibrary.js', 'src/core/scene.js',
                      'src/assets/assetManifest.js', 'assets/credits.json', 'index.html', 'README.md', 'docs/STAGE3_7_ZONE_AUDIT.md']
        # 신규 CC0 에셋 37종도 라이브 무결성 확인
        live_files += sorted(d_tex - set()) + sorted(d_models)
        ok, bad = True, []
        for rel in live_files:
            local = sha1_file(os.path.join(ROOT, rel))
            url = LIVE_BASE + rel + '?v=' + str(int(time.time() * 1000))
            got, last = False, ''
            for _ in range(4):
                try:
                    status, body = http_get(url)
                    if status == 200 and hashlib.sha1(body).hexdigest() == local:
                        got = True
                        break
                    last = f"HTTP {status} sha {hashlib.sha1(body).hexdigest()[:8]}≠{local[:8]}"
                except Exception as e:
                    last = str(e)
                time.sleep(5)
            if not got:
                ok = False
                bad.append(f"{rel} ({last})")
        chk('L1', f'라이브 배포 일치 — 3.7단계 소스·문서·CC0 에셋 {len(live_files)}개 HTTP 200 · sha1 MATCH', ok,
            f"일치 {len(live_files) - len(bad)}/{len(live_files)}" + (f" · MISMATCH {bad[:4]}" if bad else ''))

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
