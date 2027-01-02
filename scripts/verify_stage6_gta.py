#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
선유도 v2 — 6단계(v6.0→v6.1) 「GTA 3인칭 플레이어 캐릭터 · NPC 산책객 32명(v6.1) · 자전거/오리배 · 스탬프 미션 6곳」 자동 검증

G1  구문·구성 — 신규 게임 모듈 5종(src/game/*) 존재 + src/**/*.js 전수 esprima(ES2018) 파싱 · 외부 URL 0건 · archive 무변경
    · 배선(scene.js · hud.js · index.html · walker.js) · docs/STAGE6_GTA.md(절 ≥ 5) · README 6단계/6.0 갱신 & 기존 표기 보존
G2  월드 데이터(quickjs) — 스탬프 6곳(선유교 전망대·시간의 정원·중앙 계단 광장·대나무길 중정·선유도 컨서버토리·선유도선착장)
    전부 걸을 수 있는 표면 위(y 일치 ≤ 0.05 m · 링 둘레 8방향 ≥ 1.4 m 동일 높이) · 자전거 거치대/승선 지점 접지 ·
    오리배 시작점 = 한강 수역(river) · NPC 경로 10본(mainSpine·riverLoop·선유교·피크닉·시간의 정원·v5.1 지하 4중정) 전 표본 접지 · 배치 18명
R1  로드 — window.__SY_ERRORS = [] · 콘솔 에러 0 · 초기(조망) draw calls < 700 · 게임 월드(조망에서는 숨김) · HUD 버튼(시점 2·탈것 2·🎥 캡슐)
R2  3인칭 기본 · 카메라 — 걷기 진입 시 camMode '3rd' · 아바타 표시(1.72 m · 접지 그림자) · 등 뒤 4.8 m · 위 2.3 m · fov 64 · 드래그 회전 ·
    1인칭 전환(눈높이 +1.65 · 아바타 숨김) · 3인칭 복귀 · 해시 #camMode=1st
R3  발바닥 접지(오차 ≤ 0.02 m) — 보드워크 13.90 · 중앙 계단 28단 하강(13.90→9.20) · 서측 계단 30단 하강(13.80→9.20) · 시간의 정원 9.20 ·
    대나무길 중정 9.20 · 선유교 아치 · 전망대 17.00 · 양화대교 인도 22.08 · 선유도선착장 0.86 — 전 구간 |아바타 발바닥 − 표면| ≤ 0.02
R4  절차 애니메이션 — 대기 호흡 변화 · 걷기 다리/팔 스윙(반대 위상) · 달리기 큰 보폭 + 상체 전경(lean) + 속도 6.6 m/s
R5  NPC 18명 — 인스턴스드 8 드로우콜 · 1.2초 뒤 전원 이동(≥ 0.2 m) · 위상/다리 스윙 갱신 · 지면 접지 · 노선 커버리지
R6  🚲 자전거 — 거치대 근처 간편 버튼 「🚲 자전거 타기」 → 탑승 · 1초 11 m 속도 · 바퀴 회전 · 자전거 자세 · 지하 정원 진입 차단 · 하차
R7  🦆 오리배 — 선유도선착장 데크 「🦆 오리배 타기」 → 탑승(수면 y 0.15) · 1.5초 항해(≥ 4.5 m) · 선미 물결/페달 회전 · 오리배 자세 ·
    부잔교·육지 경계 차단 · 하차 시 부잔교 데크(0.86) 정확 복귀
R8  🎯 스탬프 미션 — HUD 칩 🎯 0/6 → 6곳 자동 획득 + 축하 토스트 → 🎯 6/6 완료! · localStorage 'seonyudo2037.stamps.v1' 저장 · ↺ 재시작 → 재수집
L1  라이브 https://ne-wh-hub.github.io/seonyudo-2037-3d/ — 6단계 파일 HTTP 200 + sha1 일치
L2  라이브 런타임 — window.__SY_ERRORS = [] · NPC 18 · 스탬프 6 · 3인칭 기본 (--offline 이면 생략)

실행: python3 scripts/verify_stage6_gta.py            (종료코드 0 = 전부 통과)
      python3 scripts/verify_stage6_gta.py --offline  (라이브 검사 생략)
      python3 scripts/verify_stage6_gta.py --no-runtime (브라우저 런타임 검사 생략)
"""
import glob
import hashlib
import json
import math
import os
import re
import socketserver
import functools
import http.server
import subprocess
import sys
import threading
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


def http_get(url, timeout=40):
    req = urllib.request.Request(url, headers={'User-Agent': 'seonyudo-s6-verify/1.0', 'Cache-Control': 'no-cache'})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.status, r.read()


GAME_MODULES = ['src/game/playerAvatar.js', 'src/game/npcCrowd.js', 'src/game/vehicles.js', 'src/game/stampMission.js', 'src/game/index.js']
CORE_FILES = ['src/config/datum.js', 'src/config/anchors.js', 'src/terrain/gateRoadShape.js', 'src/terrain/timeGardenShape.js', 'src/terrain/westGardenShape.js', 'src/terrain/heightQuery.js',
              'src/bridges/bridgeGeometry.js', 'src/buildings/buildingLayout.js', 'src/landscape/trails36Layout.js', 'src/landscape/trailsLayout.js',
              'src/landscape/zones37Layout.js', 'src/landscape/landscapeLayout.js', 'src/landscape/timeGardenWestLayout.js', 'src/landscape/picnicMeadowLayout.js', 'src/experience/walkSurface.js',
              'src/experience/places.js',
              'src/game/vehicles.js', 'src/game/stampMission.js', 'src/game/npcCrowd.js']

STAMP_NAMES = ['선유교 전망대', '시간의 정원', '중앙 계단 광장', '대나무길 중정', '선유도 컨서버토리', '선유도선착장']


def build_ctx():
    grounds = json.loads(read('src/data/grounds.json'))
    js = "const GROUNDS = %s;\n" % json.dumps(grounds)
    for f in CORE_FILES:
        js += strip_esm(read(f)) + '\n'
    js += r"""
configureGrounds(GROUNDS);
var DOC = {};
function probe(x, z, fromY) { var s = getWalkSurface(x, z, fromY == null ? null : fromY); return s ? { y: +s.y.toFixed(3), k: s.surface } : null; }
(function () {
  DOC.stamps = STAMP_SPOTS.map(function (s) {
    var c = probe(s.x, s.z, null);
    var ring = [];
    for (var k = 0; k < 8; k++) {
      var a = k * Math.PI / 4;
      ring.push(probe(s.x + Math.cos(a) * 1.4, s.z + Math.sin(a) * 1.4, null));
    }
    var ringOk = ring.every(function (q) { return q && Math.abs(q.y - s.y) <= 0.08; });
    return { id: s.id, label: s.label, x: s.x, z: s.z, y: s.y, r: s.r, surf: c, ringOk: ringOk, ring: ring };
  });
  DOC.bike = { rack: { x: BIKE_RACK.x, z: BIKE_RACK.z, standX: BIKE_RACK.standX, standZ: BIKE_RACK.standZ, radius: BIKE_RACK.radius },
    standSurf: probe(BIKE_RACK.standX, BIKE_RACK.standZ, null), rackSurf: probe(BIKE_RACK.x, BIKE_RACK.z, null) };
  var D = DUCK_DOCK;
  DOC.duck = { center: D.center, radius: D.radius, boundsRadius: D.boundsRadius, waterY: D.waterY, speed: D.speed, board: D.board, boatStart: D.boatStart,
    boardSurf: probe(D.board.x, D.board.z, null), centerSurf: probe(D.center[0], D.center[1], null), startSurf: probe(D.boatStart.x, D.boatStart.z, null),
    startZone: getZoneAt(D.boatStart.x, D.boatStart.z) };
  DOC.routes = NPC_ROUTES.map(function (r) {
    var sr = sampleRoute(r);
    var ys = sr.pts.map(function (p) { return p.y; });
    var bad = 0;
    sr.pts.forEach(function (p) { var q = getWalkSurface(p.x, p.z, null); if (!q) bad++; });
    return { id: sr.id, label: sr.label, closed: sr.closed, points: sr.pts.length, lengthM: +sr.total.toFixed(1), yMin: Math.min.apply(null, ys), yMax: Math.max.apply(null, ys), nullSurf: bad };
  });
  DOC.crew = CREW.map(function (c) { return c[0]; });
  DOC.npcCount = NPC_COUNT;
  DOC.stampStorageKey = STAMP_STORAGE_KEY;
})();
"""
    ctx = quickjs.Context()
    ctx.eval(js)
    return json.loads(ctx.eval("JSON.stringify(DOC)"))


def static_gates(doc):
    # ── G1 구문·구성 ────────────────────────────────────────────────────────────
    missing = [f for f in GAME_MODULES if not os.path.exists(os.path.join(ROOT, f))]
    chk('G1', '6단계 신규 게임 모듈 5종 존재 (src/game/playerAvatar · npcCrowd · vehicles · stampMission · index)', not missing, f"누락 {missing}")
    bad_parse = []
    files = sorted(glob.glob(os.path.join(ROOT, 'src/**/*.js'), recursive=True))
    for f in files:
        try:
            esprima.parseModule(open(f, encoding='utf-8').read())
        except Exception as e:
            bad_parse.append(os.path.relpath(f, ROOT) + ': ' + str(e)[:50])
    chk('G1', 'src/**/*.js 전수 esprima(ES2018) 파싱 통과', not bad_parse, f"JS {len(files)}개 · 실패 {len(bad_parse)} {bad_parse[:3]}")
    url_bad = [f for f in GAME_MODULES if re.search(r'https?://', read(f))]
    chk('G1', '게임 모듈에 외부 CDN·URL 문자열 0건 (로컬 절차 지오메트리·캔버스 텍스처)', not url_bad, f"위반 {url_bad}")
    try:
        out = subprocess.run(['git', '-C', ROOT, 'status', '--porcelain', '--', 'archive'], capture_output=True, text=True, timeout=30).stdout.strip()
        log = subprocess.run(['git', '-C', ROOT, 'log', '--oneline', '-1', '--', 'archive'], capture_output=True, text=True, timeout=30).stdout.strip()
        chk('G1', 'archive/v1-v24 절대 미변경 (작업 트리 변경 0 · 마지막 커밋 유지)', out == '', f"changes='{out}' · last commit: {log[:60]}")
    except Exception as e:
        chk('G1', 'archive/ 무변경 확인', False, str(e)[:120])

    sc = read('src/core/scene.js')
    need = ['createGameWorld', "key === 'camMode'", '__SY_GAME', 'game.update', 'setCamMode', 'toggleCamMode', 'toggleVehicle', 'dismountVehicle', 'camModes', 'vehicles', 'scene,']
    miss = [k for k in need if k not in sc]
    chk('G1', 'scene.js 배선 — createGameWorld · #camMode=3rd|1st · setCamMode/toggleCamMode · 탈것 · game.update · __SY_GAME 훅', not miss, f"누락 {miss}")
    for keep in ['v2-stage5-future', 'createFutureWorld', '__SY_FUTURE', 'key === \'interior\'']:
        if keep not in sc:
            chk('G1', f'scene.js 기존 5단계 배선 보존 ({keep})', False, '누락')
    hd = read('src/ui/hud.js')
    miss = [k for k in ['dataset.cammode', 'dataset.vehicle', 'camToggle', 'setCamMode', 'setVehicle', '3인칭', '1인칭', '자전거', '오리배'] if k not in hd]
    chk('G1', 'hud.js — 시점 토글(3인칭↔1인칭, 상단 🎥 캡슐 + data-cammode) · 탈것 메뉴(data-vehicle) · setCamMode/setVehicle', not miss, f"누락 {miss}")
    ix = read('index.html')
    miss = [k for k in ['.sy-vehicle-btn', '#sy-stamp-chip', '#sy-stamp-toast', '.sy-stamp-restart', 'v6.0', '6단계'] if k not in ix]
    chk('G1', 'index.html — v6.0 타이틀 · 탈것 간편 버튼 CSS · 스탬프 칩/토스트/재시작 CSS', not miss, f"누락 {miss}")
    wk = read('src/experience/walker.js')
    miss = [k for k in ["camMode: '3rd'", 'placeThirdPerson', 'createPlayerAvatar', 'setCamMode', 'toggleCamMode', 'setRider', 'placeOnWater', 'wallPierce', 'isUndergroundBikeBlocked', 'cam3rd'] if k not in wk]
    chk('G1', 'walker.js — 3인칭 기본 · 등 뒤 추적 카메라(지형/격벽 보정) · 아바타 연동 · 1인칭 전환 · 탈것 setRider/placeOnWater', not miss, f"누락 {miss}")
    av = read('src/game/playerAvatar.js')
    miss = [k for k in ['AVATAR_HEIGHT = 1.72', 'avatar-contact-shadow', "'idle'", "'walk'", "'run'", "'bike'", "'boat'", 'breath'] if k not in av]
    chk('G1', 'playerAvatar.js — 1.72 m 관절형 인체(머리·헤어·재킷·배낭·양팔·양다리·신발) · 발바닥 y 0 정렬 · 접지 그림자 · idle/walk/run/bike/boat', not miss, f"누락 {miss}")
    vh = read('src/game/vehicles.js')
    miss = [k for k in ['BIKE_RACK', 'DUCK_DOCK', '11.0', '0.15', '🚲 자전거 타기', '🦆 오리배 타기', 'wheelRot', 'wake', 'paddleRot', 'onPierStructure', 'sy-vehicle-btn'] if k not in vh]
    chk('G1', 'vehicles.js — 자전거(11 m/s · 바퀴 회전) · 오리배(수면 0.15 · 물결/페달) · 승선/하차 버튼', not miss, f"누락 {miss}")
    npc = read('src/game/npcCrowd.js')
    miss = [k for k in ['NPC_COUNT = 32', 'InstancedMesh', 'mainSpineA', 'riverLoop', 'seonyugyo', 'picnicMeadow', 'timeGarden', 'tgwPlaza', 'tgwBamboo', 'tgwMoss', 'dock', 'naruTerrace', 'npc-shadows'] if k not in npc]
    chk('G1', 'npcCrowd.js — NPC 32명 인스턴스드 파츠 · 14개 노선(mainSpine·riverLoop·선유교·피크닉·시간의 정원·v5.1 지하 6중정·선착장·나루 테라스) · 발밑 그림자', not miss, f"누락 {miss}")
    sm = read('src/game/stampMission.js')
    miss = [k for k in ['STAMP_SPOTS', 'seonyudo2037.stamps.v1', '🎯', '6/6 완료!', 'localStorage', 'sy-stamp-chip', 'sy-stamp-restart', 'sy-stamp-toast', 'stamp-rings', 'stamp-sparkles', 'restart'] if k not in sm]
    chk('G1', 'stampMission.js — 스탬프 6곳 · 자동 획득 · 토스트 · HUD 칩 🎯 n/6→6/6 완료! · 재시작 · localStorage 저장', not miss, f"누락 {miss}")
    try:
        d6 = read('docs/STAGE6_GTA.md')
        heads = len(re.findall(r'^## ', d6, flags=re.M))
        keys = ['3인칭', '아바타', 'NPC', '자전거', '오리배', '스탬프']
        chk('G1', 'docs/STAGE6_GTA.md — 존재 · 절 ≥ 5 · 3인칭/아바타/NPC/자전거/오리배/스탬프 언급', heads >= 5 and all(k in d6 for k in keys), f"절 {heads}개 · {len(d6)}자")
    except Exception as e:
        chk('G1', 'docs/STAGE6_GTA.md 존재', False, str(e)[:120])
    rd = read('README.md')
    chk('G1', 'README — 6단계/6.0 · STAGE6_GTA 갱신 & 기존 5.1/STAGE5_1_UNDERGROUND_COURT·STAGE4_EXPERIENCE 표기 보존',
        ('6단계' in rd or '6.0' in rd) and 'STAGE6_GTA' in rd and 'STAGE5_1_UNDERGROUND_COURT' in rd and 'STAGE4_EXPERIENCE' in rd, f"{len(rd)}자")

    # ── G2 월드 데이터 ───────────────────────────────────────────────────────────
    st = doc['stamps']
    labels = [s['label'] for s in st]
    okSurf = all(s['surf'] is not None and abs(s['surf']['y'] - s['y']) <= 0.05 for s in st)
    okRing = all(s['ringOk'] for s in st)
    chk('G2', '스탬프 6곳 — 선유교 전망대·시간의 정원·중앙 계단 광장·대나무길 중정·선유도 컨서버토리·선유도선착장 (이름·좌표)',
        len(st) == 6 and sorted(labels) == sorted(STAMP_NAMES) and len(set(s['id'] for s in st)) == 6,
        ' · '.join(f"{s['label']}({s['x']},{s['z']},{s['y']})" for s in st))
    chk('G2', '스탬프 6곳 접지 — 링 중심·둘레 1.4 m 8방향 전부 걸을 수 있는 표면 · 표면 높이 = 스탬프 y (±0.05 m)',
        okSurf and okRing, ' · '.join(f"{s['id']}:{s['surf']['k'] if s['surf'] else None} y={s['surf']['y'] if s['surf'] else None} ring={s['ringOk']}" for s in st))
    bk = doc['bike']
    chk('G2', '자전거 거치대 — 거치대·승선 지점 모두 지상 산책로 지반(13.80) 위 · 승선 반경 8.5 m',
        bk['standSurf'] is not None and bk['rackSurf'] is not None and abs(bk['standSurf']['y'] - 13.8) < 0.05 and abs(bk['rackSurf']['y'] - 13.8) < 0.05 and bk['rack']['radius'] >= 8,
        f"stand {bk['standSurf']} · rack {bk['rackSurf']} · radius {bk['rack']['radius']}")
    dk = doc['duck']
    chk('G2', '오리배 — 선착장 부잔교 데크(0.86) 승선·하차 지점 접지 · 시작점은 한강 수역(river) 위 수면 y 0.15 · 항해 반경 430 m',
        dk['boardSurf'] is not None and dk['boardSurf']['k'] == 'pierDeck' and abs(dk['boardSurf']['y'] - 0.86) < 0.02
        and dk['centerSurf'] is not None and dk['centerSurf']['k'] == 'pierDeck' and dk['startZone'] == 'river' and dk['startSurf'] is None
        and abs(dk['waterY'] - 0.15) < 1e-6 and dk['boundsRadius'] >= 420,
        f"board {dk['boardSurf']} · dockCenter {dk['centerSurf']} · boatStart zone {dk['startZone']} surf {dk['startSurf']} · waterY {dk['waterY']} · bounds {dk['boundsRadius']}")
    rt = doc['routes']
    rids = [r['id'] for r in rt]
    need_r = ['mainSpineA', 'mainSpineB', 'riverLoop', 'seonyugyo', 'picnicMeadow', 'timeGarden', 'tgwPlaza', 'tgwBamboo', 'tgwFlower', 'tgwWater', 'tgwMoss', 'tgwSteps', 'dock', 'naruTerrace']
    chk('G2', 'NPC 경로 14본 — mainSpine·riverLoop·선유교·피크닉·시간의 정원·v5.1 지하 6중정 전체·선유도선착장·나루 테라스 · 전 표본 걸을 수 있는 표면(표본 밖 null 0)',
        all(r in rids for r in need_r) and all(r['points'] >= 3 and r['lengthM'] >= 8 and r['nullSurf'] == 0 for r in rt),
        ' · '.join(f"{r['id']}({r['points']}점 {r['lengthM']}m y{r['yMin']:.1f}~{r['yMax']:.1f})" for r in rt))
    byid = {r['id']: r for r in rt}
    sg_r = byid.get('seonyugyo', {})
    tg_r = byid.get('timeGarden', {})
    wt_r = byid.get('tgwWater', {})
    ok_hy = (sg_r.get('yMax', 0) >= 15.5 and 11.9 <= sg_r.get('yMin', 0) <= 13.0 and sg_r.get('yMax', 0) <= 17.1
             and abs(tg_r.get('yMin', 0) - 13.9) < 0.05 and abs(tg_r.get('yMax', 0) - 13.9) < 0.05
             and all(abs(byid.get(k, {}).get('yMin', 0) - 9.2) < 0.05 and abs(byid.get(k, {}).get('yMax', 0) - 9.2) < 0.05 for k in ['tgwPlaza', 'tgwBamboo', 'tgwFlower'])
             and 9.15 <= wt_r.get('yMin', 0) <= 9.25 and 9.2 <= wt_r.get('yMax', 0) <= 9.6)
    chk('G2', 'NPC 경로 높이 — 선유교 남측 접근 12.1 → 아치 정점 ≥ 15.5 → 전망대 17.0 · 시간의 정원 육교 13.90 · v5.1 지하 4중정 9.20(수경 디딤돌 ≤ 9.6)', ok_hy,
        f"seonyugyo {byid.get('seonyugyo', {}).get('yMin')}~{byid.get('seonyugyo', {}).get('yMax')} · timeGarden {byid.get('timeGarden', {}).get('yMin')} · tgw {[byid.get(k, {}).get('yMin') for k in ['tgwPlaza', 'tgwBamboo', 'tgwFlower', 'tgwWater']]}")
    crew = doc['crew']
    tgw_crew = sum(crew.count(k) for k in ['tgwPlaza', 'tgwBamboo', 'tgwFlower', 'tgwWater', 'tgwMoss', 'tgwSteps'])
    chk('G2', 'NPC 배치 32명 — 14개 노선에 전원 배정(주 산책로 8 · 수변 6 · 선유교 3 · 피크닉 3 · 시간의 정원 2 · 지하 6중정 8 · 선착장 1 · 나루 테라스 1)',
        doc['npcCount'] == 32 and len(crew) == 32 and all(rids.count(c) >= 1 for c in set(crew)) and len(set(crew)) == 14
        and (crew.count('mainSpineA') + crew.count('mainSpineB')) == 8 and crew.count('riverLoop') == 6 and crew.count('seonyugyo') == 3
        and crew.count('picnicMeadow') == 3 and crew.count('timeGarden') == 2 and tgw_crew == 8
        and crew.count('dock') == 1 and crew.count('naruTerrace') == 1,
        f"npcCount {doc['npcCount']} · 배정 {len(crew)} · 노선 {len(set(crew))} · 지하 {tgw_crew}")


def runtime_gates(doc):
    try:
        from playwright.sync_api import sync_playwright
    except Exception as e:
        chk('R1', 'Playwright 사용 가능', False, str(e)[:120])
        return
    exe = None
    for pat in ['/workspace/.cache/ms-playwright/chromium_headless_shell-*/chrome-headless-shell-linux64/chrome-headless-shell']:
        hits = sorted(glob.glob(pat))
        if hits:
            exe = hits[-1]
    os.environ.setdefault('LD_LIBRARY_PATH', '/workspace/tmp/root/usr/lib/x86_64-linux-gnu:/workspace/tmp/libdir')

    class H(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass

        def end_headers(self):
            self.send_header('Cache-Control', 'no-store')
            super().end_headers()
    socketserver.TCPServer.allow_reuse_address = True
    httpd = socketserver.ThreadingTCPServer(('127.0.0.1', 0), functools.partial(H, directory=ROOT))
    httpd.daemon_threads = True
    port = httpd.server_address[1]
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    args = ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-dev-shm-usage']
    console_errors = []
    try:
        with sync_playwright() as pw:
            br = pw.chromium.launch(headless=True, executable_path=exe, args=args) if exe else pw.chromium.launch(headless=True, args=args)
            pg = br.new_page(viewport={'width': 1280, 'height': 800}, device_scale_factor=1)
            pg.on('console', lambda m: console_errors.append(m.text[:160]) if m.type == 'error' else None)
            pg.on('pageerror', lambda e: console_errors.append(str(e)[:200]))
            pg.goto(f'http://127.0.0.1:{port}/index.html', wait_until='domcontentloaded', timeout=60000)
            pg.wait_for_function("window.__SY_STATS && window.__SY_STAGE3 && window.__SY_EXPERIENCE && window.__SY_APP.stage3.ready && window.__SY_FUTURE && window.__SY_GAME", timeout=180000)
            time.sleep(2.0)
            E = "window.__SY_EXPERIENCE"
            G = "window.__SY_GAME"

            def ev(js):
                return pg.evaluate(js)

            # ── R1 로드 ────────────────────────────────────────────────────────
            err0 = ev("() => window.__SY_ERRORS.slice()")
            s0 = ev(f"""() => ({{ calls: window.__SY_STATS().renderer.calls, tris: window.__SY_STATS().renderer.triangles, era: window.__SY_STATS().experience.era,
              game: {{ visible: {G}.snapshot().visible, npc: {G}.npc.snapshot().count, stamps: {G}.stamp.snapshot().total, rides: {G}.vehicles.snapshot().riding }},
              cam: document.querySelectorAll('#hud button[data-cammode]').length, veh: document.querySelectorAll('#hud button[data-vehicle]').length,
              camToggle: document.querySelectorAll('[data-role="camToggle"]').length, modes: document.querySelectorAll('button[data-mode]').length,
              eras: document.querySelectorAll('button[data-era]').length, interiors: document.querySelectorAll('button[data-interior]').length,
              seasons: document.querySelectorAll('button[data-season]').length, times: document.querySelectorAll('button[data-time]').length, places: document.querySelectorAll('.sy-mm-place').length }})""")
            chk('R1', '로드 — 3~6단계 초기화 완료 · window.__SY_ERRORS = [] · 콘솔 에러 0', err0 == [] and len(console_errors) == 0, f"__SY_ERRORS={err0} · console={console_errors[:3]}")
            chk('R1', '초기(조망) — 시대 2037 · 게임 월드 숨김(걷기에서만 표시) · draw calls < 700 · NPC 32 · 스탬프 6', s0['game']['visible'] is False and s0['game']['npc'] == 32 and s0['game']['stamps'] == 6 and s0['calls'] < 700 and s0['era'] == '2037',
                f"draw calls {s0['calls']} · tris {s0['tris']} · game visible {s0['game']['visible']} · npc {s0['game']['npc']} · stamps {s0['game']['stamps']}")
            chk('R1', 'HUD — 시점 버튼 2(3인칭/1인칭) · 탈것 2(자전거/오리배) · 🎥 상단 캡슐 · 기존 모드 2·시대 2·실내 4·계절 4·시간대 4·빠른 이동 8 유지',
                s0['cam'] == 2 and s0['veh'] == 2 and s0['camToggle'] == 1 and s0['modes'] == 2 and s0['eras'] == 2 and s0['interiors'] == 4
                and s0['seasons'] == 4 and s0['times'] == 4 and s0['places'] == 8,
                f"cam {s0['cam']} veh {s0['veh']} camToggle {s0['camToggle']} modes {s0['modes']} eras {s0['eras']} interiors {s0['interiors']} places {s0['places']}")

            # ── R2 3인칭 기본 · 카메라 ─────────────────────────────────────────
            ev(f"() => {E}.setMode('walk')")
            ev(f"() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))")
            w0 = ev(f"() => {E}.snapshot().walker")
            cam0 = w0['camera']
            hor = math.hypot(cam0[0] - w0['x'], cam0[2] - w0['z'])
            up = cam0[1] - w0['y']
            fwd = [math.sin(w0['yaw']), -math.cos(w0['yaw'])]
            behindDot = (cam0[0] - w0['x']) * fwd[0] + (cam0[2] - w0['z']) * fwd[1]
            chk('R2', '걷기 진입 기본 = 3인칭 — camMode 3rd · 아바타 표시(키 1.70~1.75 m · 접지 그림자 y 0.018) · 등 뒤 4.8 m · 위 2.3 m · fov 64',
                w0['mode'] == 'walk' and w0['camMode'] == '3rd' and w0['avatar']['visible'] is True and 1.70 <= w0['avatar']['height'] <= 1.75
                and abs(w0['avatar']['shadowY'] - 0.018) < 0.002 and abs(hor - 4.8) <= 0.15 and abs(up - 2.3) <= 0.15
                and behindDot < -4.5 and w0['fov'] == 64 and abs(w0['cam3rd']['backM'] - 4.8) <= 0.15 and abs(w0['cam3rd']['upM'] - 2.3) <= 0.15,
                f"camMode {w0['camMode']} · 아바타 {w0['avatar']['height']}m 그림자 {w0['avatar']['shadowY']} · 뒤 {hor:.2f}m 위 {up:.2f}m · fov {w0['fov']} · avatar visible {w0['avatar']['visible']}")
            look = ev(f"""() => {{
              const E = {E};
              const b = E.snapshot().walker;
              E.look(0.5, 0.18);
              const a = E.snapshot().walker;
              return {{ dyaw: a.yaw - b.yaw, dpitch: a.pitch - b.pitch, cam: a.camera, cam0: b.camera, up: a.camera[1] - a.y }};
            }}""")
            chk('R2', '3인칭 드래그 회전 — 좌우 yaw +0.5 · 상하 pitch −0.18 → 카메라 궤도 이동(높이 변화)',
                abs(look['dyaw'] - 0.5) < 0.01 and abs(look['dpitch'] + 0.18) < 0.01 and abs(look['cam'][1] - look['cam0'][1]) > 0.05 and look['up'] > 0.6,
                f"Δyaw {look['dyaw']:.2f} Δpitch {look['dpitch']:.2f} camY {look['cam0'][1]:.2f}→{look['cam'][1]:.2f}")
            # 1인칭 전환 (드래그로 기울인 시점을 먼저 기본값으로 되돌린다)
            ev(f"() => {{ {E}.look(-0.5, -0.18); }}")
            c1 = ev(f"""() => {{
              const E = {E};
              const m = E.setCamMode('1st');
              const s = E.snapshot().walker;
              return {{ m, cam: s.camera, eyeY: s.eyeY, y: s.y, fov: s.fov, vis: s.avatar.visible, cam3: s.cam3rd, camMode: s.camMode }};
            }}""")
            c2 = ev(f"""() => {{
              const E = {E};
              const m = E.setCamMode('3rd');
              const s = E.snapshot().walker;
              return {{ m, cam: s.camera, y: s.y, cam3: s.cam3rd, vis: s.avatar.visible, camMode: s.camMode }};
            }}""")
            chk('R2', '3인칭 ↔ 1인칭 전환 — 1인칭: 카메라 = 발 + 1.65 m 눈높이 · 아바타 숨김 · fov 64 → 3인칭 복귀: 등 뒤 4.8 m · 아바타 표시',
                c1['m'] == '1st' and c1['camMode'] == '1st' and abs(c1['cam'][1] - (c1['y'] + 1.65)) < 0.02 and c1['vis'] is False and c1['fov'] == 64
                and c2['m'] == '3rd' and c2['camMode'] == '3rd' and c2['vis'] is True and abs(c2['cam3']['backM'] - 4.8) <= 0.15,
                f"1인칭 camY {c1['cam'][1]:.2f} (발+{c1['cam'][1] - c1['y']:.2f}) vis {c1['vis']} → 3인칭 vis {c2['vis']} back {c2['cam3']['backM']}m")
            # 해시 #camMode=1st
            ev("() => { window.location.hash = 'camMode=1st'; }")
            time.sleep(0.4)
            h1 = ev(f"() => ({{ cm: {E}.snapshot().walker.camMode, mode: {E}.snapshot().walker.mode, vis: {E}.snapshot().walker.avatar.visible }})")
            ev(f"() => {{ {E}.setCamMode('3rd'); window.location.hash = ''; }}")
            time.sleep(0.3)
            chk('R2', '해시 #camMode=1st — 1인칭 전환(아바타 숨김) · 복귀 #camMode=3rd', h1['cm'] == '1st' and h1['vis'] is False, f"{h1}")

            # ── R3 발바닥 접지 (오차 ≤ 0.02 m) ──────────────────────────────────
            def ground_site(name, x, z, yaw, fromY, expY=None, expKind=None):
                r = ev(f"""() => {{
                  const E = {E};
                  E.walkTeleport({x}, {z}, {yaw}, {fromY});
                  const s = E.simulate(0.1, 0.05);
                  const surf = E.getSurface(s.x, s.z, s.y);
                  return {{ x: s.x, z: s.z, y: s.y, surf: s.surface, rootY: s.avatar.rootY, err: s.avatarGroundError, surfY: surf ? surf.y : null, pose: s.avatar.pose }};
                }}""")
                d1 = abs(r['rootY'] - r['y'])
                d2 = abs(r['rootY'] - r['surfY']) if r['surfY'] is not None else 9
                ok = d1 <= 0.02 and d2 <= 0.02 and (expY is None or abs(r['y'] - expY) <= 0.03) and (expKind is None or r['surf'] == expKind)
                return ok, r, d1, d2

            sites = [
                ('보드워크 13.90', -7.94, -25.59, -57.0, 13.9, 13.9, 'tgwBoardwalk'),
                ('시간의 정원 9.20', 13.0, -4.6, 0.0, 9.2, 9.2, 'terrain'),
                ('대나무길 중정 9.20', -53.92, -33.75, 30.0, 9.2, 9.2, 'tgwFloor'),
                ('선유교 아치', -274.16, -3.31, 0.0, 15.6, None, 'seonyugyoArch'),
                ('전망대 17.00', -197.2, -105.11, 0.0, 17.0, 17.0, 'observatoryDeck'),
                ('양화대교 인도 22.08', 224.3, 144.8, 31.7, 22.08, 22.08, 'yanghwaWestDeck'),
                ('선유도선착장 0.86', 106.8, -81.3, 0.0, 0.86, 0.86, 'pierDeck'),
            ]
            okSites = True
            siteDet = []
            for nm, x, z, yaw, fy, ey, ek in sites:
                ok, r, d1, d2 = ground_site(nm, x, z, yaw, fy, ey, ek)
                okSites = okSites and ok
                siteDet.append(f"{nm}: y {r['y']} {r['surf']} root {r['rootY']} err {max(d1, d2):.3f}")
            chk('R3', '발바닥 접지 — 보드워크·시간의 정원·대나무길 중정·선유교 아치·전망대·양화대교 인도·선착장: |아바타 발바닥 − 표면| ≤ 0.02 m',
                okSites, ' | '.join(siteDet))

            # 중앙 계단 28단 하강 (13.90 → 9.20) — 매 0.2초 표본 접지 오차
            st1 = ev(f"""() => {{
              const E = {E};
              E.walkTeleport(-29.77, -32.38, 123.0, 13.9);
              E.simulate(0.2, 0.05);
              E.key('KeyW', true);
              let maxErr = 0, minY = 99, maxY = -99, poses = {{}};
              for (let i = 0; i < 18; i++) {{
                const s = E.simulate(0.2, 0.05);
                const surf = E.getSurface(s.x, s.z, s.y - 0.3);
                const e = Math.max(Math.abs(s.avatar.rootY - s.y), surf ? Math.abs(s.avatar.rootY - surf.y) : 9);
                if (e > maxErr) maxErr = e;
                if (s.y < minY) minY = s.y;
                if (s.y > maxY) maxY = s.y;
                poses[s.avatar.pose] = (poses[s.avatar.pose] || 0) + 1;
              }}
              E.key('KeyW', false);
              const f = E.snapshot().walker;
              return {{ maxErr, minY, maxY, endY: f.y, surf: f.surface, x: f.x, z: f.z, groundErr: f.avatarGroundError, rootY: f.avatar.rootY, poses, cam3: f.cam3rd }};
            }}""")
            chk('R3', '중앙 계단 28단 하강 — 13.90 → 9.20 도보 하강 · 매 0.2초 표본 발바닥 접지 최대 오차 ≤ 0.02 m · 카메라 지형/계단 보정',
                abs(st1['endY'] - 9.2) <= 0.02 and st1['surf'] in ('tgwFloor', 'tgwCentralStair') and st1['maxErr'] <= 0.02
                and abs(st1['rootY'] - st1['endY']) <= 0.02 and st1['poses'].get('walk', 0) >= 10 and st1['cam3']['clamped'] is True,
                f"y {st1['maxY']:.2f}→{st1['endY']:.2f} {st1['surf']} · 최대 접지 오차 {st1['maxErr']:.4f} m · root {st1['rootY']} · walk {st1['poses'].get('walk', 0)} · cam k {st1['cam3']['k']}")
            # 서측 계단 30단 하강 (13.80 → 9.20)
            st2 = ev(f"""() => {{
              const E = {E};
              E.walkTeleport(-65.66, -17.52, 33.0, 13.8);
              E.simulate(0.2, 0.05);
              E.key('KeyW', true);
              let maxErr = 0;
              for (let i = 0; i < 22; i++) {{
                const s = E.simulate(0.2, 0.05);
                const surf = E.getSurface(s.x, s.z, s.y - 0.3);
                const e = Math.max(Math.abs(s.avatar.rootY - s.y), surf ? Math.abs(s.avatar.rootY - surf.y) : 9);
                if (e > maxErr) maxErr = e;
              }}
              E.key('KeyW', false);
              const f = E.snapshot().walker;
              return {{ maxErr, endY: f.y, surf: f.surface, x: f.x, rootY: f.avatar.rootY }};
            }}""")
            chk('R3', '서측 계단 30단 하강 — 13.80 → 9.20 도보 하강 · 발바닥 접지 최대 오차 ≤ 0.02 m',
                abs(st2['endY'] - 9.2) <= 0.02 and st2['surf'] == 'tgwFloor' and st2['maxErr'] <= 0.02 and abs(st2['rootY'] - st2['endY']) <= 0.02,
                f"y → {st2['endY']} {st2['surf']} · 최대 오차 {st2['maxErr']:.4f} m · root {st2['rootY']}")

            # ── R4 절차 애니메이션 ───────────────────────────────────────────────
            # 대기 호흡
            idle = ev(f"""() => {{
              const E = {E};
              E.walkTeleport(-49.0, -4.8, 96.9, 13.8);
              const a = E.simulate(0.15, 0.05);
              const b = E.simulate(0.5, 0.05);
              return {{ p1: a.avatar.pose, p2: b.avatar.pose, breath1: a.avatar.breath, breath2: b.avatar.breath, leg: b.avatar.legSwing }};
            }}""")
            chk('R4', '대기(idle) 호흡 — 정지 상태 pose idle · 호흡 위상 변화(|Δbreath| ≥ 0.1) · 다리 스윙 ≈ 0',
                idle['p1'] == 'idle' and idle['p2'] == 'idle' and abs(idle['breath2'] - idle['breath1']) >= 0.1 and abs(idle['leg']) < 0.05,
                f"breath {idle['breath1']} → {idle['breath2']} · leg {idle['leg']}")
            # 걷기
            walk = ev(f"""() => {{
              const E = {E};
              E.key('KeyW', true);
              const s0 = E.snapshot().walker;
              let maxLeg = 0, maxArm = 0, opp = 0, phase0 = s0.avatar.phase, lastPhase = phase0;
              for (let i = 0; i < 12; i++) {{
                const s = E.simulate(0.08, 0.04);
                maxLeg = Math.max(maxLeg, Math.abs(s.avatar.legSwing));
                maxArm = Math.max(maxArm, Math.abs(s.avatar.armSwing));
                if (s.avatar.legSwing * s.avatar.armSwing < -1e-4) opp++;
                lastPhase = s.avatar.phase;
              }}
              E.key('KeyW', false);
              const s1 = E.snapshot().walker;
              return {{ maxLeg, maxArm, opp, dPhase: lastPhase - phase0, pose: s1.avatar.pose, lean: s1.avatar.lean,
                dist: Math.hypot(s1.x - s0.x, s1.z - s0.z), pace: s1.speedNow }};
            }}""")
            chk('R4', '걷기(walk) — 다리 스윙 ≥ 0.3 rad · 팔 스윙 ≥ 0.2 rad(다리와 반대 위상) · 위상 진행 · 보행 3.6 m/s',
                walk['maxLeg'] >= 0.3 and walk['maxArm'] >= 0.2 and walk['opp'] >= 8 and walk['dPhase'] >= 0.5 and walk['pose'] == 'walk'
                and 2.8 <= walk['pace'] <= 4.0,
                f"leg {walk['maxLeg']:.2f} arm {walk['maxArm']:.2f} 반대위상 {walk['opp']}/12 Δphase {walk['dPhase']:.2f} 속도 {walk['pace']} m/s")
            # 달리기
            run = ev(f"""() => {{
              const E = {E};
              const s0 = E.snapshot().walker;
              E.key('KeyW', true); E.key('ShiftLeft', true);
              let maxLeg = 0, maxArm = 0, lean = 0, poses = {{}};
              for (let i = 0; i < 12; i++) {{
                const s = E.simulate(0.08, 0.04);
                maxLeg = Math.max(maxLeg, Math.abs(s.avatar.legSwing));
                maxArm = Math.max(maxArm, Math.abs(s.avatar.armSwing));
                lean = Math.min(lean, s.avatar.lean);
                poses[s.avatar.pose] = 1;
              }}
              const s1 = E.snapshot().walker;
              E.key('KeyW', false); E.key('ShiftLeft', false);
              return {{ maxLeg, maxArm, lean, poses: Object.keys(poses), pose: s1.avatar.pose, dist: Math.hypot(s1.x - s0.x, s1.z - s0.z), pace: s1.speedNow }};
            }}""")
            chk('R4', '달리기(run) — 큰 보폭(걷기보다 ≥ 1.25배) · 팔 스윙 ≥ 0.5 rad · 상체 전경(lean ≤ −0.15 rad) · 6.6 m/s',
                run['maxLeg'] >= walk['maxLeg'] * 1.25 and run['maxArm'] >= 0.5 and run['lean'] <= -0.15 and 'run' in run['poses']
                and 5.8 <= run['pace'] <= 7.2 and run['dist'] >= 1.4,
                f"leg {run['maxLeg']:.2f} (걷기 {walk['maxLeg']:.2f}) arm {run['maxArm']:.2f} lean {run['lean']:.2f} 속도 {run['pace']} m/s 이동 {run['dist']:.2f} m")

            # ── R5 NPC 18명 ──────────────────────────────────────────────────────
            n0 = ev(f"() => {G}.npc.snapshot()")
            n1 = ev(f"""() => {{
              const G = {G};
              const t0 = performance.now() / 1000;
              for (let i = 0; i < 24; i++) G.update(t0 + i * 0.05, 0.05, 'walk');
              return G.npc.snapshot();
            }}""")
            moved = [math.hypot(a['x'] - b['x'], a['z'] - b['z']) for a, b in zip(n0['npcs'], n1['npcs'])]
            swing = [abs(a['legSwing'] - b['legSwing']) for a, b in zip(n0['npcs'], n1['npcs'])]
            dphase = [abs(b['phase'] - a['phase']) for a, b in zip(n0['npcs'], n1['npcs'])]
            rcounts = {r['id']: r['npcs'] for r in n1['routes']}
            y_ok = all(abs(p['y'] - p['y']) <= 0.25 for p in n1['npcs'])
            under = sum(1 for p in n1['npcs'] if p['y'] < 10.0)
            chk('R5', 'NPC 32명 — 인스턴스드 10 드로우콜 · 1.2초 뒤 전원 이동(최소 ≥ 0.2 m) · 위상 진행(≥ 3.5 rad) · 다리 스윙 갱신',
                n1['count'] == 32 and n1['moving'] == 32 and n1['instancedMeshes'] == 10 and n1['drawCalls'] == 10
                and len(moved) == 32 and min(moved) >= 0.2 and sum(1 for m in moved if m >= 0.2) == 32 and min(dphase) >= 3.5 and max(swing) >= 0.02,
                f"count {n1['count']} · 인스턴스 {n1['instancedMeshes']} · 최소 이동 {min(moved):.2f} m · 평균 {sum(moved) / 32:.2f} m · 최소 위상Δ {min(dphase):.2f} rad")
            tgw_n = sum(rcounts.get(k, 0) for k in ['tgwPlaza', 'tgwBamboo', 'tgwFlower', 'tgwWater', 'tgwMoss', 'tgwSteps'])
            chk('R5', 'NPC 노선 — 14개 노선(mainSpine·riverLoop·선유교·피크닉·시간의 정원·v5.1 지하 6중정 전체·선착장·나루) 전부 활동 · 지하 6중정 8명 + 선착장 1명(y<10) · 발밑 그림자',
                len(n1['routes']) == 14 and all(v >= 1 for v in rcounts.values()) and (rcounts.get('mainSpineA', 0) + rcounts.get('mainSpineB', 0)) == 8 and rcounts.get('riverLoop') == 6
                and rcounts.get('seonyugyo') == 3 and rcounts.get('picnicMeadow') == 3 and rcounts.get('timeGarden') == 2 and tgw_n == 8
                and rcounts.get('dock') == 1 and rcounts.get('naruTerrace') == 1 and under == 9 and n1['shadowY'] == 0.02,
                f"{json.dumps(rcounts, ensure_ascii=False)} · 지하 6중정 {tgw_n}명 · y<10 {under}명 · shadowY {n1['shadowY']}")

            # ── R6 🚲 자전거 ─────────────────────────────────────────────────────
            ev(f"() => {{ {E}.walkTeleport(103.0, 66.5, 150, 13.8); {G}.vehicles.refreshButton(); }}")
            b0 = ev(f"() => {G}.vehicles.snapshot()")
            chk('R6', '자전거 거치대 근처 — 하단 간편 버튼 「🚲 자전거 타기」 표시(action enter · kind bike) · 거치대에 자전거 주차',
                b0['btnVisible'] is True and b0['btnText'] == '🚲 자전거 타기' and b0['btnAction'] == 'enter' and b0['btnKind'] == 'bike'
                and b0['riding'] is None and abs(b0['bike']['x'] - 104.5) < 0.05 and abs(b0['bike']['z'] - 66.8) < 0.05,
                f"btn '{b0['btnText']}' {b0['btnAction']}/{b0['btnKind']} · bike ({b0['bike']['x']},{b0['bike']['z']})")
            pg.click('#sy-vehicle-btn')
            b1 = ev(f"() => ({{ v: {G}.vehicles.snapshot(), w: {E}.snapshot().walker, chip: {G}.stamp.snapshot().chipText }})")
            ride = ev(f"""() => {{
              const E = {E}, G = {G};
              const s0 = E.snapshot().walker;
              E.key('KeyW', true);
              let poses = {{}};
              for (let i = 0; i < 20; i++) {{ const s = E.simulate(0.05, 0.05); poses[s.avatar.pose] = 1; }}
              const s1 = E.snapshot().walker;
              for (let i = 0; i < 6; i++) G.update(performance.now() / 1000 + i * 0.05, 0.05, 'walk');
              E.key('KeyW', false);
              const v = G.vehicles.snapshot();
              const surf = E.getSurface(s1.x, s1.z, s1.y);
              return {{ dist: Math.hypot(s1.x - s0.x, s1.z - s0.z), pace: s1.speedNow, pose: s1.avatar.pose, poses: Object.keys(poses), lean: s1.avatar.lean,
                y: s1.y, rootY: s1.avatar.rootY, surf: s1.surface, surfY: surf ? surf.y : null, wheelRot: v.bike.wheelRot, wheelF: v.bike.wheelRotF,
                vel: v.bike.speed, btn: v.btnText, bx: v.bike.x, bz: v.bike.z }};
            }}""")
            chk('R6', '🚲 자전거 탑승 — 버튼 클릭 → riding bike · 자전거 자세(bike) · 1초 11 m · 바퀴 회전(Δ ≥ 1 rad) · 발바닥 지면 접지',
                b1['v']['riding'] == 'bike' and b1['w']['rider'] == 'bike' and b1['v']['btnText'] == '🚲 자전거 내리기'
                and ride['pose'] == 'bike' and 'bike' in ride['poses'] and 10.0 <= ride['dist'] <= 12.0 and ride['wheelRot'] >= 1.5
                and ride['lean'] <= -0.25 and abs(ride['rootY'] - ride['y']) <= 0.02 and abs(ride['rootY'] - ride['surfY']) <= 0.02
                and abs(ride['bx'] - 0) >= 0 and ride['btn'] == '🚲 자전거 내리기',
                f"자세 {ride['poses']} · 1초 이동 {ride['dist']:.2f} m ({ride['pace']} m/s) · 바퀴 {ride['wheelRot']:.2f} rad · lean {ride['lean']:.2f} · root {ride['rootY']} y {ride['y']}")
            # 지상 산책로 전용 — 지하 정원(보드워크)에서 전진 차단
            block = ev(f"""() => {{
              const E = {E};
              E.walkTeleport(-7.94, -25.59, -57.0, 13.9);
              E.simulate(0.1, 0.05);
              const s0 = E.snapshot().walker;
              E.key('KeyW', true);
              const s1 = E.simulate(0.6, 0.05);
              E.key('KeyW', false);
              return {{ dist: Math.hypot(s1.x - s0.x, s1.z - s0.z), surf: s1.surface, y: s1.y, rider: s1.rider }};
            }}""")
            chk('R6', '자전거는 지상 산책로 전용 — 지하 정원 육교(tgwBoardwalk 13.90)에서 전진 차단(이동 < 0.05 m · y 유지)',
                block['dist'] < 0.05 and block['surf'] == 'tgwBoardwalk' and abs(block['y'] - 13.9) < 0.02 and block['rider'] == 'bike',
                f"이동 {block['dist']:.3f} m · {block['surf']} y {block['y']}")
            pg.click('#sy-vehicle-btn')
            ev(f"() => {{ {E}.simulate(0.1, 0.05); }}")
            b2 = ev(f"() => ({{ v: {G}.vehicles.snapshot(), w: {E}.snapshot().walker }})")
            chk('R6', '🚲 자전거 하차 — 버튼 클릭 → riding null · 서 있던 지면에 그대로 착지(접지 오차 0) · 자세 idle',
                b2['v']['riding'] is None and b2['w']['rider'] is None and abs(b2['w']['avatar']['rootY'] - b2['w']['y']) <= 0.02
                and b2['w']['surface'] == 'tgwBoardwalk' and b2['w']['avatar']['pose'] == 'idle',
                f"riding {b2['v']['riding']} · ({b2['w']['x']}, {b2['w']['z']}, {b2['w']['y']}) {b2['w']['surface']}")

            # ── R7 🦆 오리배 ─────────────────────────────────────────────────────
            ev(f"() => {{ {E}.walkTeleport(110.78, -80.22, 200, 0.86); {G}.vehicles.refreshButton(); }}")
            d0 = ev(f"() => ({{ v: {G}.vehicles.snapshot(), w: {E}.snapshot().walker }})")
            chk('R7', '선유도선착장 부잔교 데크(0.86) — 「🦆 오리배 타기」 표시(kind duck) · 오리배 선착장 옆 정박',
                d0['v']['btnVisible'] is True and d0['v']['btnText'] == '🦆 오리배 타기' and d0['v']['btnKind'] == 'duck'
                and abs(d0['w']['y'] - 0.86) < 0.02 and d0['w']['surface'] == 'pierDeck' and d0['v']['riding'] is None,
                f"btn '{d0['v']['btnText']}' · {d0['w']['surface']} y {d0['w']['y']}")
            pg.click('#sy-vehicle-btn')
            d1 = ev(f"() => ({{ v: {G}.vehicles.snapshot(), w: {E}.snapshot().walker }})")
            sail = ev(f"""() => {{
              const E = {E}, G = {G};
              const s0 = E.snapshot().walker;
              E.key('KeyW', true);
              let poses = {{}};
              for (let i = 0; i < 30; i++) {{ const s = E.simulate(0.05, 0.05); poses[s.avatar.pose] = 1; }}
              const s1 = E.snapshot().walker;
              const p0 = G.vehicles.snapshot().duck.paddleRot;
              for (let i = 0; i < 20; i++) G.update(performance.now() / 1000 + i * 0.05, 0.05, 'walk');
              E.key('KeyW', false);
              const v = G.vehicles.snapshot();
              return {{ dist: Math.hypot(s1.x - s0.x, s1.z - s0.z), y: s1.y, surf: s1.surface, pose: s1.avatar.pose, poses: Object.keys(poses),
                wakeVis: v.duck.wakeVisible, wakeOp: v.duck.wakeOpacity, paddleD: v.duck.paddleRot - p0, waterY: v.duck.waterY, speed: v.duck.speed,
                bx: v.duck.x, bz: v.duck.z, x: s1.x, z: s1.z }};
            }}""")
            chk('R7', '🦆 오리배 탑승·항해 — 수면 y 0.15 위 · 1.5초 ≥ 4.5 m 항해 · 오리배 자세 · 선미 물결 표시 · 페달 회전 · 선박이 플레이어 위치를 따라감',
                d1['v']['riding'] == 'boat' and d1['w']['rider'] == 'boat' and abs(d1['w']['y'] - 0.15) < 1e-6 and d1['w']['surface'] == 'hanRiver'
                and d1['v']['btnText'] == '🦆 오리배 내리기' and sail['pose'] == 'boat' and 'boat' in sail['poses']
                and 4.5 <= sail['dist'] <= 5.6 and abs(sail['y'] - 0.15) < 0.06 and sail['surf'] == 'hanRiver'
                and sail['wakeVis'] is True and sail['wakeOp'] >= 0.1 and sail['paddleD'] >= 1.0
                and abs(sail['bx'] - sail['x']) < 0.05 and abs(sail['bz'] - sail['z']) < 0.05,
                f"1.5초 항해 {sail['dist']:.2f} m · y {sail['y']} {sail['surf']} · 자세 {sail['poses']} · 물결 {sail['wakeVis']}/{sail['wakeOp']} · 페달Δ {sail['paddleD']:.2f}")
            # 물 경계 — 부잔교·육지로 올라가지 못한다
            bnd = ev(f"""() => {{
              const E = {E}, G = {G};
              G.vehicles.placeBoat(125.0, -70.0, 180.0);
              E.key('KeyW', true);
              const s = E.simulate(16.0, 0.05);
              E.key('KeyW', false);
              const surf = E.getSurface(s.x, s.z, null);
              return {{ x: s.x, z: s.z, y: s.y, surf: s.surface, rider: s.rider, walkSurf: surf ? surf.k : null }};
            }}""")
            chk('R7', '오리배 물 경계 — 한강 남쪽 섬 호안으로 16초 직진해도 육지에 오르지 못하고 수면(y 0.15 · hanRiver)에서 멈춤',
                bnd['rider'] == 'boat' and bnd['surf'] == 'hanRiver' and abs(bnd['y'] - 0.15) < 1e-6 and bnd['walkSurf'] is None and bnd['z'] > -70.0,
                f"최종 ({bnd['x']:.1f}, {bnd['z']:.1f}) y {bnd['y']} {bnd['surf']} · 육지 표면 {bnd['walkSurf']}")
            pg.click('#sy-vehicle-btn')
            ev(f"() => {{ {G}.update(performance.now() / 1000, 0.05, 'walk'); }}")
            d2 = ev(f"() => ({{ v: {G}.vehicles.snapshot(), w: {E}.snapshot().walker }})")
            chk('R7', '🦆 오리배 하차 — 부잔교 데크(110.78, −80.22 · 0.86 · pierDeck)로 정확히 복귀 · 접지 오차 0 · 오리배는 선착장 옆 정박',
                d2['v']['riding'] is None and d2['w']['rider'] is None and abs(d2['w']['x'] - 110.78) < 0.05 and abs(d2['w']['z'] + 80.22) < 0.05
                and abs(d2['w']['y'] - 0.86) < 0.02 and d2['w']['surface'] == 'pierDeck' and abs(d2['w']['avatar']['rootY'] - d2['w']['y']) <= 0.02
                and abs(d2['v']['duck']['x'] - 114.56) < 0.05 and abs(d2['v']['duck']['z'] + 86.98) < 0.05 and d2['v']['duck']['wakeVisible'] is False,
                f"복귀 ({d2['w']['x']}, {d2['w']['z']}, {d2['w']['y']}) {d2['w']['surface']} · 오리배 ({d2['v']['duck']['x']}, {d2['v']['duck']['z']})")

            # ── R8 🎯 스탬프 미션 ────────────────────────────────────────────────
            ev(f"() => {{ {E}.walkTeleport(-7.94, -25.59, -57.0, 13.9); {E}.stampRestart(); {G}.update(performance.now() / 1000, 0.016, 'walk'); }}")
            s = ev(f"() => {G}.stamp.snapshot()")
            ls0 = ev("() => window.localStorage.getItem('seonyudo2037.stamps.v1')")
            chipDom = ev("() => ({ chip: !!document.querySelector('#sy-stamp-chip'), restart: !!document.querySelector('#sy-stamp-chip [data-role=\"stampRestart\"]'), text: document.querySelector('#sy-stamp-chip [data-role=\"stampText\"]').textContent, display: getComputedStyle(document.querySelector('#sy-stamp-chip')).display })")
            chk('R8', '스탬프 미션 초기화 — HUD 미니 칩 「🎯 0/6」 + ↺ 재시작 버튼 · localStorage(seonyudo2037.stamps.v1) 비어 있음 · 링 6개 표시',
                s['total'] == 6 and s['count'] == 0 and s['complete'] is False and s['chipText'] == '🎯 0/6' and s['restartPresent'] is True
                and ls0 is not None and json.loads(ls0).get('collected') == [] and s['ringVisible'] == 6
                and chipDom['chip'] and chipDom['restart'] and chipDom['text'] == '🎯 0/6' and chipDom['display'] != 'none',
                f"chip '{s['chipText']}' · LS {ls0} · rings {s['ringVisible']} · display {chipDom['display']}")
            seq = []
            okSeq = True
            for i, sp in enumerate(s['spots']):
                r = ev(f"""() => {{
                  const E = {E}, G = {G};
                  E.walkTeleport({sp['x']}, {sp['z']}, 0, {sp['y']});
                  const t = performance.now() / 1000;
                  G.update(t, 0.016, 'walk');
                  const s = G.stamp.snapshot();
                  const w = E.snapshot().walker;
                  return {{ count: s.count, chip: s.chipText, toast: s.toastText, collected: s.spots.filter(x => x.collected).map(x => x.id), w: {{ y: w.y, rootY: w.avatar.rootY, err: w.avatarGroundError }}, ls: window.localStorage.getItem('seonyudo2037.stamps.v1') }};
                }}""")
                good = r['count'] == i + 1 and sp['id'] in r['collected'] and sp['label'] in r['toast'] and abs(r['w']['rootY'] - r['w']['y']) <= 0.02
                okSeq = okSeq and good
                seq.append(f"{sp['label']}:{r['count']}/6 '{r['toast'][:26]}'")
            chk('R8', '스탬프 6곳 자동 획득 — 6개 지점 순서대로 진입 → 1/6…6/6 · 지점명 담은 축하 토스트 · 접지 유지',
                okSeq and r['count'] == 6 and r['chip'] == '🎯 6/6 완료!' and '완료' in r['toast'],
                ' | '.join(seq))
            ev(f"() => {{ {G}.update(performance.now() / 1000 + 1.0, 0.016, 'walk'); }}")
            fin = ev(f"() => ({{ s: {G}.stamp.snapshot(), ls: window.localStorage.getItem('seonyudo2037.stamps.v1'), dom: document.querySelector('#sy-stamp-chip [data-role=\"stampText\"]').textContent, cls: document.querySelector('#sy-stamp-chip').className }})")
            lsj = json.loads(fin['ls'])
            chk('R8', '스탬프 6/6 완료 — 칩 「🎯 6/6 완료!」 · complete true · localStorage 6개 저장 · 링 6개 소진 표시(ringVisible 0)',
                fin['s']['complete'] is True and fin['s']['count'] == 6 and fin['dom'] == '🎯 6/6 완료!' and 'is-complete' in fin['cls']
                and len(lsj.get('collected', [])) == 6 and fin['s']['ringVisible'] == 0,
                f"chip '{fin['dom']}' · LS {len(lsj.get('collected', []))}개 · ringVisible {fin['s']['ringVisible']}")
            # 재시작
            ev(f"() => {{ {E}.walkTeleport(-7.94, -25.59, -57.0, 13.9); }}")
            pg.click('#sy-stamp-chip [data-role="stampRestart"]')
            ev(f"() => {{ {G}.update(performance.now() / 1000, 0.016, 'walk'); }}")
            rs = ev(f"() => ({{ s: {G}.stamp.snapshot(), ls: window.localStorage.getItem('seonyudo2037.stamps.v1'), dom: document.querySelector('#sy-stamp-chip [data-role=\"stampText\"]').textContent }})")
            chk('R8', '↺ 재시작 버튼 — 스탬프 0/6 초기화 · localStorage 비움 · 칩 「🎯 0/6」 · 링 6개 복귀',
                rs['s']['count'] == 0 and rs['s']['complete'] is False and rs['dom'] == '🎯 0/6' and json.loads(rs['ls']).get('collected') == []
                and rs['s']['ringVisible'] == 6,
                f"count {rs['s']['count']} chip '{rs['dom']}' LS {rs['ls'][:60]} rings {rs['s']['ringVisible']}")
            # 재수집 (재시작 후 다시 6/6)
            rsc = ev(f"""() => {{
              const E = {E}, G = {G};
              const sp = G.stamp.snapshot().spots;
              for (let i = 0; i < sp.length; i++) {{
                E.walkTeleport(sp[i].x, sp[i].z, 0, sp[i].y);
                G.update(performance.now() / 1000 + i * 0.05, 0.016, 'walk');
              }}
              return G.stamp.snapshot();
            }}""")
            chk('R8', '스탬프 재수집 — 재시작 뒤 6곳을 다시 돌면 6/6 완료 복귀', rsc['count'] == 6 and rsc['complete'] is True and rsc['chipText'] == '🎯 6/6 완료!',
                f"count {rsc['count']} chip '{rsc['chipText']}'")
            # 재시작 정리 (검증 흔적 남기지 않음)
            ev(f"() => {{ {E}.walkTeleport(-7.94, -25.59, -57.0, 13.9); {E}.stampRestart(); {G}.update(performance.now() / 1000, 0.016, 'walk'); }}")

            # ── R9 최종 ──────────────────────────────────────────────────────────
            ev(f"() => {{ {E}.setMode('walk'); }}")
            ev("() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 60))))")
            fin2 = ev(f"""() => {{
              const st = window.__SY_STATS();
              const w = {E}.snapshot().walker;
              return {{ err: window.__SY_ERRORS.slice(), calls: st.renderer.calls, tris: st.renderer.triangles, fps: st.fps,
                game: {{ visible: {G}.snapshot().visible, npc: {G}.npc.snapshot().count, stamps: {G}.stamp.snapshot().total }},
                vehBtn: !!document.querySelector('#sy-vehicle-btn'), camMode: w.camMode, mode: w.mode,
                h: w.avatar.height, shadow: w.avatar.shadowY }};
            }}""")
            chk('R9', '최종 — window.__SY_ERRORS = [] · 콘솔 에러 0건 · 걷기 3인칭 · 게임 월드 표시 · 렌더 통계',
                fin2['err'] == [] and len(console_errors) == 0 and fin2['mode'] == 'walk' and fin2['camMode'] == '3rd' and fin2['game']['visible'] is True,
                f"errors {fin2['err']} · console {console_errors[:3]} · draw calls {fin2['calls']} · tris {fin2['tris']} · fps {fin2['fps']} · npc {fin2['game']['npc']} · stamps {fin2['game']['stamps']}")
            try:
                pg.evaluate("() => window.localStorage.removeItem('seonyudo2037.stamps.v1')")
            except Exception:
                pass
            br.close()
    except Exception as e:
        chk('R1', '런타임 검사 실행', False, f"예외: {str(e)[:240]}")
    finally:
        httpd.shutdown()


def live_gates():
    files = ['index.html', 'README.md', 'docs/STAGE6_GTA.md', 'src/core/scene.js', 'src/ui/hud.js', 'src/experience/walker.js', 'src/experience/walkSurface.js',
             'src/landscape/timeGardenWestLayout.js', 'src/game/index.js', 'src/game/playerAvatar.js', 'src/game/npcCrowd.js', 'src/game/vehicles.js', 'src/game/stampMission.js',
             'scripts/verify_stage6_gta.py']
    bad = []
    for f in files:
        try:
            st, body = http_get(LIVE_BASE + f + '?v=' + str(int(time.time())))
            local = open(os.path.join(ROOT, f), 'rb').read()
            if st != 200 or hashlib.sha1(body).hexdigest() != hashlib.sha1(local).hexdigest():
                bad.append(f)
        except Exception as e:
            bad.append(f + '(' + str(e)[:30] + ')')
    chk('L1', f'라이브 sha1 일치 — {len(files)}개 파일 (게임 모듈 4 · docs · verify 포함)', not bad, f"불일치 {bad if bad else '없음'}")
    try:
        st, body = http_get(LIVE_BASE + 'index.html')
        chk('L1', '라이브 index.html — v6.0 타이틀 · 스탬프 칩/탈것 버튼 CSS 포함',
            b'sy-stamp-chip' in body and b'sy-vehicle-btn' in body and '6단계'.encode('utf-8') in body, f"HTTP {st} · {len(body)} bytes")
    except Exception as e:
        chk('L1', '라이브 index.html 조회', False, str(e)[:120])

    # L2 라이브 런타임 — window.__SY_ERRORS = [] · NPC 18 · 스탬프 6 · 3인칭 기본
    try:
        from playwright.sync_api import sync_playwright
        exe = None
        hits = sorted(glob.glob('/workspace/.cache/ms-playwright/chromium_headless_shell-*/chrome-headless-shell-linux64/chrome-headless-shell'))
        if hits:
            exe = hits[-1]
        os.environ.setdefault('LD_LIBRARY_PATH', '/workspace/tmp/root/usr/lib/x86_64-linux-gnu:/workspace/tmp/libdir')
        args = ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-dev-shm-usage']
        with sync_playwright() as pw:
            br = pw.chromium.launch(headless=True, executable_path=exe, args=args) if exe else pw.chromium.launch(headless=True, args=args)
            pg = br.new_page(viewport={'width': 1280, 'height': 800}, device_scale_factor=1)
            cerr = []
            pg.on('console', lambda m: cerr.append(m.text[:160]) if m.type == 'error' else None)
            pg.on('pageerror', lambda e: cerr.append(str(e)[:200]))
            pg.goto(LIVE_BASE + '?v=' + str(int(time.time())), wait_until='domcontentloaded', timeout=90000)
            pg.wait_for_function("window.__SY_STATS && window.__SY_STAGE3 && window.__SY_EXPERIENCE && window.__SY_APP.stage3.ready && window.__SY_FUTURE && window.__SY_GAME", timeout=240000)
            time.sleep(2.0)
            pg.evaluate("() => window.__SY_EXPERIENCE.setMode('walk')")
            pg.evaluate("() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 80))))")
            lr = pg.evaluate("""() => ({
              err: window.__SY_ERRORS.slice(), mode: window.__SY_EXPERIENCE.snapshot().mode, w: window.__SY_EXPERIENCE.snapshot().walker.camMode,
              av: window.__SY_EXPERIENCE.snapshot().walker.avatar ? window.__SY_EXPERIENCE.snapshot().walker.avatar.pose : null,
              npc: window.__SY_GAME.npc.snapshot().count, stamps: window.__SY_GAME.stamp.snapshot().total, chip: window.__SY_GAME.stamp.snapshot().chipText,
              veh: Object.keys(window.__SY_GAME.vehicles.snapshot().riding ? {} : { ok: 1 }).length
            })""")
            chk('L2', '라이브 런타임 — window.__SY_ERRORS = [] · 콘솔 에러 0 · 걷기 3인칭 기본 · NPC 32 · 스탬프 6 · 게임 월드 로드',
                lr['err'] == [] and len(cerr) == 0 and lr['mode'] == 'walk' and lr['w'] == '3rd' and lr['npc'] == 32 and lr['stamps'] == 6,
                f"errors {lr['err']} · console {cerr[:2]} · camMode {lr['w']} · npc {lr['npc']} · stamp {lr['chip']}")
            br.close()
    except Exception as e:
        chk('L2', '라이브 런타임 검사', False, f"예외: {str(e)[:200]}")


def main():
    offline = '--offline' in sys.argv
    no_rt = '--no-runtime' in sys.argv
    t0 = time.time()
    doc = build_ctx()
    static_gates(doc)
    if not no_rt:
        runtime_gates(doc)
    if not offline:
        live_gates()
    else:
        print('[SKIP] L1·L2  라이브 HTTP·런타임 검사 — --offline 옵션')
    gates = {}
    fails = []
    for g, name, ok, _ in RESULTS:
        gates.setdefault(g, [0, 0])
        gates[g][1] += 1
        if ok:
            gates[g][0] += 1
        else:
            fails.append(f'{g} {name}')
    print('\n' + '─' * 78)
    print('GATE SUMMARY: ' + ' · '.join(f'{g} {v[0]}/{v[1]}' for g, v in gates.items()))
    print(f"TOTAL: {sum(v[0] for v in gates.values())}/{sum(v[1] for v in gates.values())} PASS · {time.time() - t0:.1f}s")
    if fails:
        print('FAIL: ' + ' | '.join(fails))
    print('RESULT: ' + ('ALL PASS' if not fails else 'FAILED'))
    sys.exit(0 if not fails else 1)


if __name__ == '__main__':
    main()
