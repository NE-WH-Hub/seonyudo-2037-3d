#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
선유도 v2 리빌드 — 1단계 지반·좌표 자동 검증 (G1~G7)

G1  grounds.json 스키마 · 정점 수/닫힘 · 면적 재계산 일치 · 공유 경계(seam) 일치
G2  지반 A·B·B′·C 상호 면적 겹침 0 (경계 공유만 허용)
G3  부유 0건 — 앵커·시설 footprint 중심이 지반 내부/경계 위 (아치 스프링 남·북, 검문소,
    남측 도심 건물 7개, far, 섬 시설 전수, 양화대교 남/북단, 지하철2호선 북안)
G4  yFromEL 1:1 일치 (kEL = 1.0) · 설계 표고표 · 구 상수(WORLD_SCALE / kEL 0.42) 부재
G5  경계 단차 연속성 — B↔B′ 공유 경계, 선유도 호안→산책로→사면→상부, 북측 수변 밴드/사면
G6  수평 datum 회귀 — 원점 (0,0) ↔ 37.5435°N 126.9000°E, 방위, 월드 범위, 수면/수저면
G7  JS 구문(esprima) · JSON 유효 · heightQuery 런타임 유한성(NaN/Inf 0건) 및 구역/높이 회귀
G8  양화대교 교차부 성토 둔덕 — 정상 21.55(상판−0.45) · 서 34 m(v3.7.1 완만화)/동 10.79 m 사면 · 검문소 패드 13.80·서벽 기단 접합 · 확장 온실 자리 13.80 보존

실행: python3 scripts/verify_stage1_ground.py   (종료코드 0 = 전부 통과)
"""
import glob
import json
import math
import os
import re
import sys
import time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

try:
    import esprima
except Exception:
    esprima = None
try:
    import quickjs
except Exception:
    quickjs = None

RESULTS = []


def chk(gate, name, cond, detail=''):
    ok = bool(cond)
    RESULTS.append((gate, name, ok, detail))
    print(f"[{'PASS' if ok else 'FAIL'}] {gate:2s}  {name}" + (f"  — {detail}" if detail else ''))
    return ok


def read(rel):
    with open(os.path.join(ROOT, rel), encoding='utf-8') as f:
        return f.read()


# ────────────────────────────── geometry ──────────────────────────────
def unique_ring(points):
    if len(points) > 1 and points[0] == points[-1]:
        return points[:-1]
    return list(points)


def shoelace_area(points):
    p = unique_ring(points)
    s = 0.0
    n = len(p)
    for i in range(n):
        x1, z1 = p[i]
        x2, z2 = p[(i + 1) % n]
        s += x1 * z2 - x2 * z1
    return abs(s) * 0.5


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


def dist_to_polyline(x, z, pts):
    best = 1e18
    for i in range(len(pts) - 1):
        ax, az = pts[i]
        bx, bz = pts[i + 1]
        dx, dz = bx - ax, bz - az
        l2 = dx * dx + dz * dz
        t = 0.0 if l2 == 0 else max(0.0, min(1.0, ((x - ax) * dx + (z - az) * dz) / l2))
        d = math.hypot(x - (ax + t * dx), z - (az + t * dz))
        if d < best:
            best = d
    return best


def dist_to_boundary(x, z, ring):
    n = len(ring)
    best = 1e18
    for i in range(n):
        a = ring[i]
        b = ring[(i + 1) % n]
        dx, dz = b[0] - a[0], b[1] - a[1]
        l2 = dx * dx + dz * dz
        t = 0.0 if l2 == 0 else max(0.0, min(1.0, ((x - a[0]) * dx + (z - a[1]) * dz) / l2))
        d = math.hypot(x - (a[0] + t * dx), z - (a[1] + t * dz))
        if d < best:
            best = d
    return best


def just_inside(x, z, ring, dist=1.0):
    """경계점에서 폴리곤 안쪽으로 향하는 단위 노멀 (파이프라인)."""
    n = len(ring)
    best = 1e18
    ba = bb = None
    for i in range(n):
        a, b = ring[i], ring[(i + 1) % n]
        dx, dz = b[0] - a[0], b[1] - a[1]
        l2 = dx * dx + dz * dz
        if l2 == 0:
            continue
        t = max(0.0, min(1.0, ((x - a[0]) * dx + (z - a[1]) * dz) / l2))
        d = math.hypot(x - (a[0] + t * dx), z - (a[1] + t * dz))
        if d < best:
            best = d
            ba, bb = a, b
    dx, dz = bb[0] - ba[0], bb[1] - ba[1]
    L = math.hypot(dx, dz) or 1.0
    nx, nz = dz / L, -dx / L
    if not pip(x + nx * 0.9, z + nz * 0.9, ring):
        nx, nz = -nx, -nz
    return nx, nz


# ────────────────────────────── JS / JSON readers ──────────────────────────────
def extract_json_object(txt, anchor):
    i = txt.index('{', txt.index(anchor))
    depth = 0
    instr = False
    esc = False
    j = i
    while j < len(txt):
        c = txt[j]
        if instr:
            if esc:
                esc = False
            elif c == '\\':
                esc = True
            elif c == '"':
                instr = False
        else:
            if c == '"':
                instr = True
            elif c == '{':
                depth += 1
            elif c == '}':
                depth -= 1
                if depth == 0:
                    break
        j += 1
    return json.loads(txt[i:j + 1])


def strip_esm(src):
    src = re.sub(r'^\s*import\s+[^;]+;\s*$', '', src, flags=re.M)
    src = re.sub(r'^\s*export\s+', '', src, flags=re.M)
    return src


def main():
    t_start = time.time()
    grounds_data = json.loads(read('src/data/grounds.json'))
    datum_src = read('src/config/datum.js')
    anchors_src = read('src/config/anchors.js')
    anchors = extract_json_object(anchors_src, 'const ANCHORS = Object.freeze(')
    hq_src = read('src/terrain/heightQuery.js')
    grs_src = read('src/terrain/gateRoadShape.js')
    tgs_src = read('src/terrain/timeGardenShape.js')

    G = {g['id']: g for g in grounds_data['grounds']}
    R = {k: unique_ring(v['points']) for k, v in G.items()}
    ids = list(G.keys())

    # ─────────────────────────────── G1 ───────────────────────────────
    schema_ok = (
        isinstance(grounds_data.get('grounds'), list) and len(grounds_data['grounds']) == 4
        and set(ids) == {'A_seonyudo', 'B_yanghwa_park', 'B2_south_city', 'C_north_bank'}
        and isinstance(grounds_data.get('datum'), dict)
    )
    for g in grounds_data['grounds']:
        for key in ('id', 'code', 'name', 'profile', 'source', 'points', 'area_m2'):
            schema_ok = schema_ok and (key in g)
    chk('G1', 'grounds.json 스키마 (4개 지반: A·B·B′·C)', schema_ok,
        'ids=' + ','.join(ids))

    finite_ok = True
    counts_ok = True
    for g in grounds_data['grounds']:
        for p in g['points']:
            if not (isinstance(p, list) and len(p) == 2 and all(isinstance(v, (int, float)) and math.isfinite(v) for v in p)):
                finite_ok = False
        raw = g['points']
        closed = raw[0] == raw[-1]
        u = unique_ring(raw)
        # 설계 기대: A 114점(닫힘, 고유 113) / B 85점(닫힘, 고유 84) / B′ 21점 / C 37점
        exp_raw = {'A_seonyudo': 114, 'B_yanghwa_park': 85, 'B2_south_city': 21, 'C_north_bank': 37}[g['id']]
        exp_closed = g['id'] in ('A_seonyudo', 'B_yanghwa_park')
        counts_ok = counts_ok and len(raw) == exp_raw and closed == exp_closed
    chk('G1', '모든 좌표 유한 실수 · 정점 수/닫힘 (A114닫힘·B85닫힘·B′21·C37)', finite_ok and counts_ok,
        'A=%d B=%d B′=%d C=%d (raw)' % tuple(len(G[k]['points']) for k in ids))

    areas = {k: shoelace_area(G[k]['points']) for k in ids}
    area_ok = all(abs(areas[k] - G[k]['area_m2']) <= 1.0 for k in ids)
    area_blueprint_ok = (abs(areas['A_seonyudo'] - 117243.9) <= 1.0 and abs(areas['B_yanghwa_park'] - 242789.0) <= 1.0)
    chk('G1', '면적 재계산 일치 · A 11.72 ha / B 24.28 ha (OSM) / B′·C 설계 폴리곤',
        area_ok and area_blueprint_ok,
        ', '.join(f"{k}={areas[k] / 1e4:.2f}ha" for k in ids))

    B = R['B_yanghwa_park']
    B2 = R['B2_south_city']
    Cdef = G['C_north_bank']
    seam_ok = (B2[:18] == B[53:71]) and (len(Cdef['shoreline']) == 35) and G['B_yanghwa_park']['waterfront_index_range'] == [0, 53]
    chk('G1', '공유 경계 정합 — B2 앞 18점 == B[53..70] · C shoreline 35점 · B waterfront 0..53', seam_ok,
        f"B2[0]={B2[0]} B2[17]={B2[17]}")

    # ─────────────────────────────── G2 ───────────────────────────────
    # 쌍별 겹침: 공유 경계(±0.5 m)를 뺀 내부 교집합 점 0
    def overlap_scan(id1, id2, step):
        r1, r2 = R[id1], R[id2]
        b1 = (min(p[0] for p in r1), max(p[0] for p in r1), min(p[1] for p in r1), max(p[1] for p in r1))
        b2 = (min(p[0] for p in r2), max(p[0] for p in r2), min(p[1] for p in r2), max(p[1] for p in r2))
        x0, x1 = max(b1[0], b2[0]), min(b1[1], b2[1])
        z0, z1 = max(b1[2], b2[2]), min(b1[3], b2[3])
        if x0 > x1 or z0 > z1:
            return 0, 0
        samples = 0
        hits = []
        x = x0 + step * 0.5
        while x < x1:
            z = z0 + step * 0.5
            while z < z1:
                samples += 1
                if pip(x, z, r1) and pip(x, z, r2):
                    if dist_to_boundary(x, z, r1) > 0.5 and dist_to_boundary(x, z, r2) > 0.5:
                        hits.append((round(x, 1), round(z, 1)))
                z += step
            x += step
        return samples, len(hits)

    total_ov = 0
    ov_details = []
    for i in range(4):
        for j in range(i + 1, 4):
            a, b = ids[i], ids[j]
            step = 5.0 if a == 'B_yanghwa_park' and b == 'B2_south_city' else 4.0
            samples, ov = overlap_scan(a, b, step)
            total_ov += ov
            if samples:
                ov_details.append(f"{G[a]['code']}×{G[b]['code']}:{ov}/{samples}")
    chk('G2', '지반 상호 내부 겹침 0 (A·B·B′·C, 경계 공유만)', total_ov == 0,
        ', '.join(ov_details))

    # ─────────────────────────────── G3 ───────────────────────────────
    SG, YB, OB, CP, IS = anchors['seonyugyo'], anchors['yanghwaBridge'], anchors['observatory'], anchors['checkpoint'], anchors['island']
    checks = [
        ('선유교 아치 남측 스프링', SG['archSpringSouth'], 'B_yanghwa_park', 'in'),
        ('선유교 아치 북측 스프링', SG['archSpringNorth'], 'A_seonyudo', 'in'),
        ('수도양화검문소 중심', CP['center'], 'A_seonyudo', 'in'),
        ('선유교 접근로 끝 far', SG['far'], 'B2_south_city', 'in'),
        ('선유교 남단 south', SG['south'], 'B_yanghwa_park', 'in'),
        ('선유교 북단 north', SG['north'], 'A_seonyudo', 'edge'),
        ('양화대교 남단 동측', YB['southEastEnd'], 'B_yanghwa_park', 'in'),
        ('양화대교 남단 서측', YB['southWestEnd'], 'B_yanghwa_park', 'in'),
        ('양화대교 북단 OSM', YB['osmNorthEnd'], 'C_north_bank', 'edge'),
        ('지하철2호선 북안', YB['subway2North'], 'C_north_bank', 'edge'),
        ('선유도전망대 중심', OB['center'], 'A_seonyudo', 'in'),
        ('원점 (0,0)', anchors['origin'], 'A_seonyudo', 'in'),
        ('이야기관', IS['storyHall']['center'], 'A_seonyudo', 'in'),
        ('선유정', IS['seonyujeong']['center'], 'A_seonyudo', 'in'),
        ('카페테리아나루', IS['cafeteria']['center'], 'A_seonyudo', 'in'),
        ('관리사무소', IS['visitorCenter']['center'], 'A_seonyudo', 'in'),
        ('녹색기둥의 정원', IS['greenPillarGarden']['center'], 'A_seonyudo', 'in'),
        ('온실 1', IS['greenhouses']['centers'][0], 'A_seonyudo', 'in'),
        ('선유마당', IS['seonyuMadang']['center'], 'A_seonyudo', 'in'),
        ('시간의정원', IS['timeGarden']['center'], 'A_seonyudo', 'in'),
        ('수질정화원', IS['waterPurificationGarden']['center'], 'A_seonyudo', 'in'),
    ]
    for it in IS['circularSpaces']['items']:
        checks.append((it['name'], it['center'], 'A_seonyudo', 'in'))
    south_city_buildings = anchors['southCityBuildings']
    city_checks = [(b['name'] + ' 중심', b['center'], 'B2_south_city', 'in') for b in south_city_buildings]

    floating = []
    for label, pt, gid, mode in checks + city_checks:
        x, z = pt
        ring = R[gid]
        ok = pip(x, z, ring)
        if mode == 'edge':
            ok = ok or dist_to_boundary(x, z, ring) <= 0.6
        # 다른 지반 안에 있으면 실패
        if ok:
            for other in ids:
                if other != gid and pip(x, z, R[other]):
                    ok = False
        if not ok:
            floating.append(f"{label} not in {gid}")

    buildings_ok = (
        len(south_city_buildings) == 7
        and any('코오롱' in b['name'] for b in south_city_buildings)
        and any(abs(b['height'] - 59.0) < 1e-6 for b in south_city_buildings)
        and any(abs(b['height'] - 37.0) < 1e-6 for b in south_city_buildings)
    )
    chk('G3', '부유 0건 — 앵커·시설 footprint 중심 지반 포함 (아치 스프링·검문소·far·건물 7개 등)',
        len(floating) == 0 and buildings_ok,
        f"검사 {len(checks) + len(city_checks)}점 · 위반 {len(floating)}건" + (' | ' + '; '.join(floating[:4]) if floating else ''))
    chk('G3', '남측 도심 건물 7개 (코오롱디지털타워 59 m + 37 m 타워 포함) 전수 B′ 내부',
        buildings_ok and all(pip(b['center'][0], b['center'][1], R['B2_south_city']) for b in south_city_buildings),
        ', '.join(b['name'] if '코오롱' in b['name'] else f"{b['height']:.0f}m" for b in south_city_buildings))
    chk('G3', '선유교 아치 중심은 수로(지반 밖) — 물 위에 뜬 요소 아님',
        not any(pip(SG['archCenter'][0], SG['archCenter'][1], R[k]) for k in ids),
        f"archCenter={SG['archCenter']}")

    # ─────────────────────────────── probes for JS runtime ───────────────────────────────
    probes = []

    def add_probe(pid, x, z, meta=None):
        probes.append({'id': pid, 'x': round(float(x), 4), 'z': round(float(z), 4), 'meta': meta or {}})
        return len(probes) - 1

    # 기본 고정 프로브
    # v3.7.4: 원점 (0,0) 은 시간의 정원 반지하 생태공원 내부 — 지형을 4.60 m 절토해 y 9.20(바닥).
    add_probe('origin', 0, 0, {'zone': 'A_seonyudo', 'y': 9.20, 'band': 'plateau', 'sunken': True})
    add_probe('island_plateau_east', 138, 79, {'zone': 'A_seonyudo', 'y': 13.80, 'band': 'plateau'})
    add_probe('island_arch_spring_south', SG['archSpringSouth'][0], SG['archSpringSouth'][1], {'zone': 'B_yanghwa_park', 'y': 4.0})
    add_probe('island_checkpoint', CP['center'][0], CP['center'][1], {'zone': 'A_seonyudo', 'y': 13.80})
    add_probe('far_b2', SG['far'][0], SG['far'][1], {'zone': 'B2_south_city', 'y': 9.50, 'band': 'city'})
    add_probe('b_park_center', 0, 300, {'zone': 'B_yanghwa_park', 'y': 4.0, 'band': 'park'})
    add_probe('b2_plateau', -500, 900, {'zone': 'B2_south_city', 'y': 9.50, 'band': 'city'})
    add_probe('river_east', 450, 0, {'zone': 'river', 'y': 0.0, 'band': 'water'})
    add_probe('river_mid_north', 500, -100, {'zone': 'river', 'y': 0.0, 'band': 'water'})

    # ── G8 양화대교 교차부 성토 둔덕 — 참조 구현 (heightQuery.js EMBANKMENT / islandFillExtra 와 동일 식) ──
    #    정상: 덱 바깥 가장자리 11.3 m 까지 · 높이 = 상판(y 22.00) − 0.45 = 21.55
    #    서쪽 사면: 11.3 → 45.3 m (폭 34 m — v3.7.1 사용자 요청 "기울기를 완만하게"로 18→34 m) smoothstep 하강 → 공원 상부 13.80
    #    동쪽 사면: 11.3 → 검문소 동측 벽면(22.09 m, 폭 10.79 m) 하강 → 평탄면 13.80
    #    외곽 호안 사면에서는 호안 프로파일 비율(shore)에 비례 · 검문소 풋프린트(8.4×34.4 m) 안은 평탄 유지
    def _signed_nearest(x, z, pts):
        best = 1e18; blat = 0.0
        for i in range(len(pts) - 1):
            ax, az = pts[i]; bx, bz = pts[i + 1]
            dx, dz = bx - ax, bz - az; l2 = dx * dx + dz * dz
            t = 0.0 if l2 == 0 else max(0.0, min(1.0, ((x - ax) * dx + (z - az) * dz) / l2))
            qx, qz = ax + t * dx, az + t * dz
            d2 = (x - qx) ** 2 + (z - qz) ** 2
            if d2 < best:
                best = d2; L = math.sqrt(l2) or 1.0
                blat = (dx * (z - az) - dz * (x - ax)) / L
        return math.sqrt(best), blat

    _YB8 = anchors['yanghwaBridge']; _CP8 = anchors['checkpoint']
    EMB_CREST_Y = _YB8['deckEL'] - 2.50 - 0.45      # EL 24.50 → world y 22.00 − 0.45 = 21.55
    EMB_CREST_LAT = _YB8['outerEdgeLat']
    EMB_WEST_SLOPE = 34.0
    _cp8_lat = _signed_nearest(_CP8['center'][0], _CP8['center'][1], _YB8['eastDeck'])[1]
    EMB_EAST_TOE = _cp8_lat + _CP8['size'][0] / 2

    def _emb_frac(x, z):
        de, le = _signed_nearest(x, z, _YB8['eastDeck'])
        dw, lw = _signed_nearest(x, z, _YB8['westDeck'])
        if de <= dw:
            dist, lat, side = de, le, ('E' if le >= 0 else 'W')
        else:
            dist, lat, side = dw, lw, ('W' if lw >= 0 else 'E')
        if dist <= EMB_CREST_LAT:
            return 1.0
        toe = EMB_EAST_TOE if side == 'E' else EMB_CREST_LAT + EMB_WEST_SLOPE
        if dist >= toe:
            return 0.0
        t = (dist - EMB_CREST_LAT) / (toe - EMB_CREST_LAT)
        return 1.0 - t * t * (3 - 2 * t)

    def _emb_ref(x, z):
        ring = R['A_seonyudo']
        if not pip(x, z, ring):
            return None
        d = dist_to_boundary(x, z, ring)
        t = max(0.0, min(1.0, (d - 4.6) / 30.0)); s = t * t * (3 - 2 * t)
        base = 0.70 + (13.80 - 0.70) * s
        c8, s8 = math.cos(_CP8['rot']), math.sin(_CP8['rot'])
        dx, dz = x - _CP8['center'][0], z - _CP8['center'][1]
        u = dx * c8 - dz * s8; v = dx * s8 + dz * c8
        if abs(u) <= _CP8['size'][0] / 2 + 1e-6 and abs(v) <= _CP8['size'][1] / 2 + 1e-6:
            return base
        f = _emb_frac(x, z)
        if f <= 0 or s <= 0:
            return base
        return base + (EMB_CREST_Y - 13.80) * f * s

    emb_probes = {}
    def add_emb_probe(pid, x, z):
        add_probe(pid, x, z, {'emb': True})
        emb_probes[pid] = (x, z)

    # 정상(양화대교 덱 아래·덱 사이) — 21.55
    add_emb_probe('emb_crest_e', 256.9, 146.2)      # 동측 덱 중심선(섬 안, 평탄 구간)
    add_emb_probe('emb_crest_w', 246.65, 134.05)    # 서측 덱 중심선
    add_emb_probe('emb_crest_mid', 244.6, 150.1)    # 두 덱 사이(중앙분리대 아래)
    # 서쪽 사면 — W[5]=(255.1,122.3) 바깥(서) 법선 방향 거리 15 / 20 / 25 / 30 / 40 / 45.3(발끝) / 48 m
    _wn8 = (-0.8019650455197473, -0.59737096160134)
    for dd in [15.0, 20.0, 25.0, 30.0, 40.0, 45.3, 48.0]:
        add_emb_probe(f'emb_west_d{dd}', 255.1 + _wn8[0] * dd, 122.3 + _wn8[1] * dd)
    # 동쪽 사면 — E[3]=(251.0,154.4) 바깥(동) 법선 방향 13 / 22.1(발끝) / 25 m
    _en8 = (0.836628137936323, 0.547771265048835)
    for dd, nm in [(13.0, 'emb_east_d13'), (22.1, 'emb_east_toe'), (25.0, 'emb_east_d25')]:
        add_emb_probe(nm, 251.0 + _en8[0] * dd, 154.4 + _en8[1] * dd)
    # 검문소 기단(패드) — 중심 · 서벽 바깥(u −4.5) · 동벽 바깥(u +4.5) · 패드 안(u +3.5)
    _c8c, _c8s = math.cos(_CP8['rot']), math.sin(_CP8['rot'])
    def _cp8uv(u, v):
        return (_CP8['center'][0] + u * _c8c + v * _c8s, _CP8['center'][1] - u * _c8s + v * _c8c)
    for nm, uv8 in [('emb_cp_center', (0, 0)), ('emb_cp_west_out', (-4.5, 0)),
                    ('emb_cp_east_out', (4.5, 0)), ('emb_cp_pad_e', (3.5, 0))]:
        add_emb_probe(nm, *_cp8uv(*uv8))
    # 공원 서·중앙 대표점 — 성토 영향 0 (13.80 그대로)
    _ISa = anchors['island']
    add_emb_probe('emb_park_gh1', *_ISa['greenhouses']['centers'][0])
    add_emb_probe('emb_park_purif', *_ISa['waterPurificationGarden']['center'])
    add_emb_probe('emb_park_mgmt', *_ISa['visitorCenter']['center'])
    # v3.7.4: 원점(0,0)이 시간의 정원 반지하 절토면이 되어, 공원 중앙 평탄면 대표점을 추가한다.
    add_emb_probe('emb_park_central', -25.0, -10.0)

    # 선유도 남측 호안 → 산책로 → 사면 → 상부 단면 프로파일
    ia, ib = 80, 81  # seonyudo_outline edge (81.9,163.0) → (149.7,197.6)
    midx, midz = (R['A_seonyudo'][ia][0] + R['A_seonyudo'][ib][0]) * 0.5, (R['A_seonyudo'][ia][1] + R['A_seonyudo'][ib][1]) * 0.5
    nx, nz = just_inside(midx, midz, R['A_seonyudo'])
    island_profile = []
    for d in [0.3, 2.3, 4.55, 4.65, 10.0, 20.0, 34.55, 34.65, 45.0, 60.0]:
        x, z = midx + nx * d, midz + nz * d
        if pip(x, z, R['A_seonyudo']):
            idx = add_probe(f'island_profile_d{d}', x, z, {'d': d})
            island_profile.append((d, idx))
    # B 강변 산책로 (waterfront edge 22→23)
    wa, wb = 22, 23
    wmx = (B[wa][0] + B[wb][0]) * 0.5
    wmz = (B[wa][1] + B[wb][1]) * 0.5
    wnx, wnz = just_inside(wmx, wmz, B)
    for d in [2.0, 8.0]:
        x, z = wmx + wnx * d, wmz + wnz * d
        if pip(x, z, B):
            add_probe(f'park_walkway_d{d}', x, z, {'d': d})
    # B ↔ B′ 공유 경계 연속성 프로브 (17개 세그먼트 중앙 + 양쪽 0.10 m)
    seam_probe_pairs = []
    for i in range(17):
        a, b = B[53 + i], B[54 + i]
        sx, sz = (a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5
        dx, dz = b[0] - a[0], b[1] - a[1]
        L = math.hypot(dx, dz) or 1.0
        px, pz = dz / L, -dx / L
        if not pip(sx + px * 0.5, sz + pz * 0.5, B2):
            px, pz = -px, -pz
        bx, bz = sx + px * 0.10, sz + pz * 0.10
        ax, az = sx - px * 0.10, sz - pz * 0.10
        if pip(bx, bz, B2) and pip(ax, az, B):
            add_probe(f'seam_b2_{i}', bx, bz, {'seam': True})
            add_probe(f'seam_b_{i}', ax, az, {'seam': True})
            seam_probe_pairs.append((f'seam_b2_{i}', f'seam_b_{i}'))
    # C 북측 수변: 여러 해안선 세그먼트에서 안쪽 프로파일
    shore = Cdef['shoreline']
    C_ring = R['C_north_bank']
    c_profiles = []
    for si in [1, 5, 9, 14, 19, 24, 27, 30]:
        if si + 1 >= len(shore):
            continue
        a, b = shore[si], shore[si + 1]
        sx, sz = (a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5
        dx, dz = b[0] - a[0], b[1] - a[1]
        L = math.hypot(dx, dz) or 1.0
        px, pz = dz / L, -dx / L
        if not pip(sx + px * 0.9, sz + pz * 0.9, C_ring):
            px, pz = -px, -pz
        prof = []
        for d in [2.0, 50.0, 119.95, 120.05, 135.0, 149.95, 150.05, 170.0]:
            x, z = sx + px * d, sz + pz * d
            if pip(x, z, C_ring):
                idx = add_probe(f'c_s{si}_d{d}', x, z, {'d': d, 'si': si})
                prof.append((d, idx))
        if len(prof) >= 6:
            c_profiles.append((si, prof))
    # 해안선 바로 옆 경계 연속성 (±0.05 m@밴드경계)용 — 최소 한 프로파일에 4.6 부근 추가
    if c_profiles:
        si0 = c_profiles[0][0]
        a, b = shore[si0], shore[si0 + 1]
        sx, sz = (a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5
        dx, dz = b[0] - a[0], b[1] - a[1]
        L = math.hypot(dx, dz) or 1.0
        px, pz = dz / L, -dx / L
        if not pip(sx + px * 0.9, sz + pz * 0.9, C_ring):
            px, pz = -px, -pz
        for d in [4.55, 4.65]:
            add_probe(f'c_edge_d{d}', sx + px * d, sz + pz * d, {'d': d})

    # ─────────────────────────────── quickjs runtime ───────────────────────────────
    runtime = None
    if quickjs is None:
        chk('G7', 'quickjs 런타임 사용 가능', False, 'python quickjs 모듈 없음')
    else:
        datum_js = strip_esm(datum_src)
        anchors_js = strip_esm(anchors_src)
        hq_js = strip_esm(hq_src)
        grs_js = strip_esm(grs_src)
        js = f"""
const GROUNDS = {json.dumps(grounds_data, ensure_ascii=False)};
{datum_js}
{anchors_js}
{grs_js}
{strip_esm(tgs_src)}
{hq_js}
const __probes = {json.dumps(probes, ensure_ascii=False)};
const out = {{}};
const t0 = Date.now();
configureGrounds(GROUNDS);
out.datum = {{
  KEL: KEL, MWL_EL: MWL_EL, HWL_EL: HWL_EL, WATER_Y: WATER_Y, RIVER_BED_Y: RIVER_BED_Y,
  DATUM: DATUM,
  originLocal: latLonToLocal(DATUM.origin.lat, DATUM.origin.lon),
  roundtrip: localToLatLon(137.5, -212.25),
  inWorld: [inWorld(-1000, -1100), inWorld(1100, 1150), inWorld(1101, 0)],
  el: [elFromY(0), elFromY(13.8)],
  yChecks: [2.50, 13.84, 3.20, 6.50, 12.00, 16.30, 18.106, 14.606, 3.106].map(el => ({{ el: el, y: yFromEL(el), want: el - 2.50, diff: Math.abs(yFromEL(el) - (el - 2.50)) }}))
}};
out.probes = __probes.map(p => {{
  const zone = getZoneAt(p.x, p.z);
  const y = getGroundHeight(p.x, p.z);
  const band = zone === 'river' ? 'water' : getBandAt(p.x, p.z, zone);
  const field = zone === 'river' ? null : getFieldAt(p.x, p.z, zone);
  return {{ id: p.id, x: p.x, z: p.z, meta: p.meta, zone: zone, y: y, el: y + 2.5, band: band, field: field,
    finite: Number.isFinite(y) && Number.isFinite(zone === 'river' ? 0 : field) }};
}});
let bad = 0, n = 0, hmin = 1e9, hmax = -1e9, cnt = {{}};
for (let x = -1000; x <= 1100; x += 10) for (let z = -1100; z <= 1150; z += 10) {{
  const zone = getZoneAt(x, z); const h = getGroundHeight(x, z); n++;
  if (!Number.isFinite(h) || h < -0.001 || h > 21.56) bad++;
  if (h < hmin) hmin = h; if (h > hmax) hmax = h;
  cnt[zone] = (cnt[zone] || 0) + 1;
}}
out.gridWorld = {{ n: n, bad: bad, hmin: hmin, hmax: hmax, cnt: cnt }};
let bad2 = 0, n2 = 0, hmin2 = 1e9, hmax2 = -1e9;
for (let x = -360; x <= 305; x += 4) for (let z = -216; z <= 225; z += 4) {{
  if (getZoneAt(x, z) !== 'A_seonyudo') continue;
  const h = getGroundHeight(x, z); n2++;
  if (!Number.isFinite(h) || h < 0.699 || h > 21.56) bad2++;
  if (h < hmin2) hmin2 = h; if (h > hmax2) hmax2 = h;
}}
out.gridIsland = {{ n: n2, bad: bad2, hmin: hmin2, hmax: hmax2 }};
out.ms = Date.now() - t0;
JSON.stringify(out);
"""
        ctx = quickjs.Context()
        runtime = json.loads(ctx.eval(js))
    probe_map = {p['id']: p for p in runtime['probes']} if runtime else {}

    # ─────────────────────────────── G4 ───────────────────────────────
    datum = runtime['datum'] if runtime else {}
    chk('G4', 'datum.js 상수 — kEL = 1.0 · MWL_EL = 2.50 · HWL_EL = 13.84 · RIVER_BED_Y = -6.50',
        bool(runtime) and datum['KEL'] == 1.0 and datum['MWL_EL'] == 2.5 and datum['HWL_EL'] == 13.84
        and abs(datum['RIVER_BED_Y'] + 6.5) < 1e-9 and datum['WATER_Y'] == 0.0,
        f"kEL={datum.get('KEL')} MWL={datum.get('MWL_EL')} HWL={datum.get('HWL_EL')} bedY={datum.get('RIVER_BED_Y')}")
    yc = datum.get('yChecks', [])
    y_ok = len(yc) == 9 and all(c['diff'] < 1e-9 for c in yc)
    chk('G4', 'yFromEL(el) = el − 2.50 (kEL 1:1) — 9개 표고 전수 일치 (오차 < 1e−9)',
        y_ok,
        'MWL→0.00, HWL→11.34, 산책로3.2→0.70, 둔치6.5→4.00, 도심12→9.50, 상부16.3→13.80, crest18.106→15.606')
    # 설계 표고 → 월드 y 대조
    expected_y = {
        'origin': 9.20, 'island_plateau_east': 13.80, 'island_arch_spring_south': 4.00,
        'island_checkpoint': 13.80, 'far_b2': 9.50, 'b_park_center': 4.00, 'b2_plateau': 9.50,
        'river_east': 0.0, 'river_mid_north': 0.0,
    }
    y_match_err = []
    for pid, want in expected_y.items():
        p = probe_map.get(pid)
        if not p or abs(p['y'] - want) > 0.05:
            y_match_err.append(f"{pid}={None if not p else round(p['y'], 3)}≠{want}")
    chk('G4', '지반 상면 EL 표 일치 (±0.05 m) — 선유도 상부 y+13.80 · 둔치 y+4.00 · 도심 y+9.50 · 수면 y0.00 · 시간의 정원 반지하 원점 y+9.20(v3.7.4 절토)',
        len(y_match_err) == 0 and probe_map.get('origin', {}).get('zone') == 'A_seonyudo',
        ', '.join(y_match_err) if y_match_err else 'probe 10점 OK · origin(시간의 정원 반지하) 9.20 · island_plateau_east 13.80')

    # 구 상수 부재 (WORLD_SCALE · kEL 0.42)
    legacy_hits = []
    for rel in ['index.html'] + sorted(glob.glob(os.path.join(ROOT, 'src/**/*.js'), recursive=True)):
        relp = os.path.relpath(rel, ROOT) if os.path.isabs(rel) else rel
        txt = read(relp)
        if re.search(r'WORLD_SCALE', txt) or re.search(r'\bkEL\b\s*[:=]\s*0\.42', txt):
            legacy_hits.append(relp)
    chk('G4', '구 상수 부재 — WORLD_SCALE 0건 · kEL = 0.42 0건', len(legacy_hits) == 0,
        'grep 0건' if not legacy_hits else ','.join(legacy_hits))

    # ─────────────────────────────── G5 ───────────────────────────────
    # 1) 선유도 호안 단면 프로파일
    island_prof_vals = [(d, probe_map[f'island_profile_d{d}']) for d, _ in island_profile]
    prof_ok = True
    prof_detail = []
    for d, p in island_prof_vals:
        if d <= 4.6:
            ok = abs(p['y'] - 0.70) <= 0.05 and p['band'] == 'walkway'
            want = 0.70
        elif d >= 34.6:
            ok = abs(p['y'] - 13.80) <= 0.05 and p['band'] == 'plateau'
            want = 13.80
        else:
            ok = p['band'] == 'slope' and 0.70 < p['y'] < 13.80
            want = None
        prof_ok = prof_ok and ok
        prof_detail.append(f"d{d}:{p['y']:.2f}({p['band']})")
    # 밴드 경계 ±0.05 m 연속성
    def pair_diff(p1, p2):
        return abs(probe_map[p1]['y'] - probe_map[p2]['y'])
    cont_ok = True
    cont_notes = []
    for lo, hi, label in [('island_profile_d4.55', 'island_profile_d4.65', '선유도 산책로↔사면'),
                          ('island_profile_d34.55', 'island_profile_d34.65', '선유도 사면↔상부')]:
        if lo in probe_map and hi in probe_map:
            diff = pair_diff(lo, hi)
            cont_ok = cont_ok and diff <= 0.05
            cont_notes.append(f"{label}:Δ{diff:.4f}")
    chk('G5', '선유도 호안 단면 — 산책로 y+0.70(폭4.6) → 사면 → 상부 y+13.80 (경계 단차 ≤0.05 m)',
        prof_ok and cont_ok and len(island_profile) >= 8,
        ' '.join(prof_detail) + ' | ' + ', '.join(cont_notes))

    # 2) B ↔ B′ 공유 경계 단차
    seam_diffs = [abs(probe_map[k2]['y'] - probe_map[k1]['y']) for k1, k2 in seam_probe_pairs]
    seam_ok2 = len(seam_diffs) >= 12 and max(seam_diffs) <= 0.05
    chk('G5', "B(둔치 y+4.00) ↔ B′(도심 y+9.50) 공유 경계 단차 ≤0.05 m (16 m 사면 시작점)",
        seam_ok2,
        f"쌍 {len(seam_diffs)}개 · 최대 Δ{max(seam_diffs) if seam_diffs else 'n/a':.4f} m" if seam_diffs else '프로브 없음')

    # 3) C 북측 수변 밴드/사면 연속성
    c_ok = False
    c_detail = []
    if runtime and c_profiles:
        # 선택된 첫 번째 프로파일 기준으로 밴드/높이 검증
        best = None
        for si, prof in c_profiles:
            pm = {d: probe_map[f'c_s{si}_d{d}'] for d, _ in prof}
            if all(d in pm for d in [2.0, 50.0, 120.05, 135.0, 150.05]):
                best = (si, pm)
                break
        if best:
            si, pm = best
            ok = (
                abs(pm[2.0]['y'] - 4.0) <= 0.05 and pm[2.0]['band'] == 'walkway'
                and abs(pm[50.0]['y'] - 4.0) <= 0.05 and pm[50.0]['band'] == 'waterfront'
                and abs(pm[120.05]['y'] - 4.0) <= 0.05
                and pm[135.0]['band'] == 'slope' and 4.0 < pm[135.0]['y'] < 9.5
                and abs(pm[150.05]['y'] - 9.5) <= 0.05 and pm[150.05]['band'] == 'plateau'
            )
            # 밴드 경계(120/150) 연속성
            edge_ok = True
            for key_lo, key_hi in [('c_s%d_d119.95' % si, 'c_s%d_d120.05' % si), ('c_s%d_d149.95' % si, 'c_s%d_d150.05' % si)]:
                if key_lo in probe_map and key_hi in probe_map:
                    dlt = abs(probe_map[key_lo]['y'] - probe_map[key_hi]['y'])
                    edge_ok = edge_ok and dlt <= 0.05
                    c_detail.append(f"{key_lo.split('_d')[1]}↔{key_hi.split('_d')[1]}:Δ{dlt:.4f}")
            c_ok = ok and edge_ok
            c_detail = [f"seg{si} d2:{pm[2.0]['y']:.2f}({pm[2.0]['band']})",
                        f"d50:{pm[50.0]['y']:.2f}", f"d120.05:{pm[120.05]['y']:.2f}",
                        f"d135:{pm[135.0]['y']:.2f}", f"d150.05:{pm[150.05]['y']:.2f}"] + c_detail
    chk('G5', '북측 수변 — 해안 산책로·수변 둔치 120 m(y+4.00) → 30 m 사면 → 배후(y+9.50), 경계 단차 ≤0.05 m',
        c_ok, ' '.join(c_detail) if c_detail else '프로브 부족')

    # ─────────────────────────────── G6 ───────────────────────────────
    if runtime:
        d = datum['DATUM']
        origin_ok = abs(datum['originLocal']['x']) < 1e-6 and abs(datum['originLocal']['z']) < 1e-6
        rt = datum['roundtrip']
        rt_m = {'lat': 37.5435 - (-212.25) / 111320.0, 'lon': 126.9 + 137.5 / (111320.0 * math.cos(math.radians(37.5435)))}
        rt_ok = abs(rt['lat'] - rt_m['lat']) < 1e-9 and abs(rt['lon'] - rt_m['lon']) < 1e-9
        world = d['world']
        world_ok = (world['xmin'] == -1000 and world['xmax'] == 1100 and world['zmin'] == -1100 and world['zmax'] == 1150)
        axes_ok = ('+X' in d['axes'] and 'East' in d['axes'] and '+Z' in d['axes'] and 'South' in d['axes'])
        chk('G6', '수평 datum 회귀 — 원점 (0,0) ↔ 37.5435°N 126.9000°E · 역변환 왕복 · +X동/+Z남 · 월드 X[-1000,1100] Z[-1100,1150]',
            origin_ok and rt_ok and world_ok and axes_ok and datum['inWorld'] == [True, True, False],
            f"originLocal=({datum['originLocal']['x']:.6f},{datum['originLocal']['z']:.6f}) world=({world['xmin']}..{world['xmax']}, {world['zmin']}..{world['zmax']})")
        # 지반별 대표 구역/밴드 회귀
        zr = {pid: (p['zone'], p['band']) for pid, p in probe_map.items() if pid in expected_y}
        zones_ok = (
            probe_map['origin']['zone'] == 'A_seonyudo' and probe_map['origin']['band'] == 'plateau'
            and probe_map['far_b2']['zone'] == 'B2_south_city' and probe_map['b_park_center']['zone'] == 'B_yanghwa_park'
            and probe_map['river_east']['zone'] == 'river'
        )
        chk('G6', '구역/밴드 회귀 — 원점 A·평탄면 / far B′·도심 / 둔치 B·둔치 / 수역 river',
            zones_ok, ' '.join(f"{k}:{v[0].split('_')[0]}/{v[1]}" for k, v in zr.items()))
    else:
        chk('G6', '수평 datum 회귀', False, 'quickjs 없음')

    # ─────────────────────────────── G7 ───────────────────────────────
    js_files = sorted(glob.glob(os.path.join(ROOT, 'src', '**', '*.js'), recursive=True))
    syntax_fail = []
    if esprima is None:
        syntax_fail.append('esprima missing')
    else:
        for f in js_files:
            relp = os.path.relpath(f, ROOT)
            try:
                esprima.parseModule(open(f, encoding='utf-8').read())
            except Exception as e:
                syntax_fail.append(f'{relp}: {e}')
        html = read('index.html')
        m = re.search(r'<script type="module">(.*?)</script>', html, re.S)
        try:
            esprima.parseModule(m.group(1) if m else '')
        except Exception as e:
            syntax_fail.append(f'index.html module: {e}')
        m_map = re.search(r'<script type="importmap">(.*?)</script>', html, re.S)
        try:
            im = json.loads(m_map.group(1))
            if 'three' not in im.get('imports', {}):
                syntax_fail.append('importmap: three 누락')
        except Exception as e:
            syntax_fail.append(f'importmap: {e}')
    total_lines = sum(len(open(f, encoding='utf-8').read().splitlines()) for f in js_files) + len(read('index.html').splitlines())
    chk('G7', f'JS ES 모듈 구문 검사 (esprima) — {len(js_files) + 1}개 파일 · 총 {total_lines}줄', len(syntax_fail) == 0,
        '전부 통과' if not syntax_fail else '; '.join(syntax_fail[:3]))

    if runtime:
        gw = runtime['gridWorld']
        gi = runtime['gridIsland']
        chk('G7', 'heightQuery 런타임 NaN/Inf 0건 — 월드 10 m 격자 + 선유도 4 m 격자',
            gw['bad'] == 0 and gi['bad'] == 0,
            f"world {gw['n']}점 (y {gw['hmin']:.2f}..{gw['hmax']:.2f}, bad {gw['bad']}) · island {gi['n']}점 (y {gi['hmin']:.2f}..{gi['hmax']:.2f}, bad {gi['bad']}) · {runtime['ms']} ms")
        counts = gw['cnt']
        chk('G7', '전 지반·수역 커버리지 (A·B·B′·C·river 모두 조회됨)',
            all(counts.get(k, 0) > 0 for k in ids + ['river']),
            ' '.join(f"{k.split('_')[0]}:{v}" for k, v in counts.items()))
        prob_ok = all(p['finite'] for p in runtime['probes'])
        chk('G7', f'프로브 {len(runtime["probes"])}점 전수 유한값 · 구역 판정 일관', prob_ok,
            f"프로브 {len(runtime['probes'])}점 (profile+seam+C+고정)")
    else:
        chk('G7', 'heightQuery 런타임 NaN/Inf 0건', False, 'quickjs 없음')

    # ─────────────────────────────── G8 양화대교 교차부 성토 둔덕 ───────────────────────────────
    if runtime:
        gw = runtime['gridWorld']; gi = runtime['gridIsland']
        crest_ids = ['emb_crest_e', 'emb_crest_w', 'emb_crest_mid']
        crest_vals = [probe_map[k]['y'] for k in crest_ids if k in probe_map]
        crest_ok = (len(crest_vals) == 3 and abs(EMB_CREST_Y - 21.55) < 1e-9
                    and all(abs(v - EMB_CREST_Y) <= 0.02 for v in crest_vals)
                    and abs(gi['hmax'] - EMB_CREST_Y) <= 0.02 and abs(gw['hmax'] - EMB_CREST_Y) <= 0.02)
        chk('G8', '양화대교 교차부 성토 정상 — 덱 바로 아래·덱 사이(y 21.55 = 상판 22.00 − 0.45) · 섬 최고점 y 21.55',
            crest_ok,
            f"정상 프로브 {[round(v, 2) for v in crest_vals]} · 섬 4 m 격자 hmax {gi['hmax']:.2f} · 월드 hmax {gw['hmax']:.2f}")

        # 사면: 참조 구현(_emb_ref)과 ±0.03 m 일치 · 단조 하강 · 발끝(서 45.3 m · 동 22.1 m)에서 평탄면 13.80
        slope_ids = ['emb_crest_w', 'emb_west_d15.0', 'emb_west_d20.0', 'emb_west_d25.0', 'emb_west_d30.0', 'emb_west_d40.0', 'emb_west_d45.3', 'emb_west_d48.0',
                     'emb_crest_e', 'emb_east_d13']
        ref_errs = []
        for pid, (x, z) in emb_probes.items():
            want = _emb_ref(x, z); got = probe_map[pid]['y']
            if want is None or abs(got - want) > 0.03:
                ref_errs.append(f"{pid} {got:.3f}≠{round(want, 3) if want is not None else None}")
        wv = [probe_map[f'emb_west_d{d}']['y'] for d in [15.0, 20.0, 25.0, 30.0, 40.0, 45.3, 48.0]]
        mono = all(wv[i] > wv[i + 1] - 1e-9 for i in range(len(wv) - 1)) and abs(wv[-1] - 13.80) <= 0.02 and abs(wv[-2] - 13.80) <= 0.02
        ev = {k: probe_map[k]['y'] for k in ['emb_east_d13', 'emb_east_toe', 'emb_east_d25']}
        east_ok = (ev['emb_east_d13'] < EMB_CREST_Y and abs(ev['emb_east_d13'] - _emb_ref(*emb_probes['emb_east_d13'])) <= 0.03
                   and _emb_frac(*emb_probes['emb_east_toe']) <= 1e-3 and _emb_frac(*emb_probes['emb_east_d25']) == 0.0
                   and ev['emb_east_toe'] >= 13.5)
        chk('G8', '성토 사면 — 서쪽 34 m 폭(11.3→45.3 m · v3.7.1 완만화) · 동쪽 10.79 m 폭(11.3→22.09 m 검문소 동벽) smoothstep 하강 → 공원 상부 13.80',
            len(ref_errs) == 0 and mono and east_ok,
            f"서쪽 d15·20·25·30·40·45.3·48 m = {[round(v, 2) for v in wv]} · 동쪽 d13={ev['emb_east_d13']:.2f} → 발끝 {ev['emb_east_toe']:.2f} (d25 {ev['emb_east_d25']:.2f})"
            + (f" · 불일치 {'; '.join(ref_errs[:3])}" if ref_errs else ''))

        # 검문소 패드(평탄 유지) · 서벽 기단 성토 접합 · 공원 서·중앙 대원 13.80 그대로
        cp_ok = (abs(probe_map['emb_cp_center']['y'] - 13.80) <= 0.02 and abs(probe_map['emb_cp_pad_e']['y'] - 13.80) <= 0.02
                 and abs(probe_map['emb_cp_east_out']['y'] - 13.80) <= 0.02 and probe_map['emb_cp_west_out']['y'] > 20.0
                 and abs(probe_map['emb_cp_west_out']['y'] - _emb_ref(*emb_probes['emb_cp_west_out'])) <= 0.03)
        park_ok = all(abs(probe_map[k]['y'] - 13.80) <= 0.02 for k in ['emb_park_gh1', 'emb_park_purif', 'emb_park_mgmt', 'emb_park_central'])
        chk('G8', '검문소 패드·서벽 기단 접합 — 중심·동벽 13.80(3F↔데크 단차 0 유지) · 서벽 바깥 성토 > 20 m · 공원 서·중앙 13.80 그대로',
            cp_ok and park_ok,
            f"검문소 중심 {probe_map['emb_cp_center']['y']:.2f} · 패드 {probe_map['emb_cp_pad_e']['y']:.2f} · 동벽 밖 {probe_map['emb_cp_east_out']['y']:.2f} · 서벽 밖 {probe_map['emb_cp_west_out']['y']:.2f} · 온실 {probe_map['emb_park_gh1']['y']:.2f} · 수질정화원 {probe_map['emb_park_purif']['y']:.2f} · 관리사무소 {probe_map['emb_park_mgmt']['y']:.2f} · 중앙 {probe_map['emb_park_central']['y']:.2f}")
    else:
        chk('G8', '양화대교 교차부 성토 둔덕', False, 'quickjs 없음')

    # ─────────────────────────────── summary ───────────────────────────────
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
    print(f"TOTAL: {passed}/{total} PASS · {time.time() - t_start:.1f}s")
    print('RESULT:', 'ALL PASS' if passed == total else f'{total - passed} FAILED')
    return 0 if passed == total else 1


if __name__ == '__main__':
    sys.exit(main())
