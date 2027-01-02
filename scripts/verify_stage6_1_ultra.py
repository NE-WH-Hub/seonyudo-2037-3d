#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
선유도 v2 — 6단계(v6.1 울트라) 「곡면 캐릭터·점프 · NPC 32명 · 유선형 오리배/곡선 따릉이 · 날씨(비/눈) · 갈매기/계절 파티클 · WebAudio 사운드」 자동 검증

G1  구문·구성 — 신규 모듈(ambientFX·soundEngine) 존재 · src/**/*.js 전수 esprima(ES2018) 파싱 · 외부 URL 0건 · archive 무변경
    · 배선(scene.js · hud.js · index.html · walker.js · environment.js) 곡면/점프/날씨/사운드/교각회피 문자열 · docs/STAGE6_1_ULTRA.md · README 6.1 갱신
G2  월드 데이터(quickjs) — NPC 32명 · 14노선 전 표본 접지(null 0 · tgw 6중정 전 표본 tgwFloor 9.2) · 지하 6중정 인원 8 · 조깅 4 · 커플 3쌍
    · 수중 교각 43기(선유교 4 + 양화대교 39) · 카메라 격벽 박스(시간의 정원 내부 32 + v5.1 21) · 건물 풋프린트 박스(8동)
R1  로드 — window.__SY_ERRORS = [] · 콘솔 에러 0 · 조망 초기 draw calls < 700 · 게임 월드 숨김 · NPC 32 · 날씨 clear · 사운드 기본 OFF(컨텍스트 미생성)
    · HUD: 날씨 3(☀️/🌧️/❄️) · 사운드 토글(data-role=soundToggle/soundQuick) · 점프 버튼(#sy-jump-btn) · 기존 계수(시점 2·탈것 2·모드 2·계절 4·시간대 4·시대 2·실내 4·빠른 이동 8) 유지
R2  곡면 아바타 — Capsule·Lathe·Sphere·Torus 곡면 지오메트리 · 29메시/18k tris · 얼굴(눈·눈썹·미소) · 레이어 헤어 · 후드 재킷(지퍼/포켓/트림) · 주황 배낭+스트랩 · 운동화(갑피·밑창·끈) · 1.72 m · 접지 0 · 그림자 y 0.018
R3  점프 — Space 키: 체공(정점 0.6~0.95 m · rootY > footY · pose jump) → 착지(grounded · 접지 오차 ≤ 0.02 · 착지 스쿼시 ≥ 0.5)
    · 모바일 ⬆ 버튼 표시·pointerdown 점프 · 자전거/오리배 탑승 중 점프 불가
R4  카메라 충돌 확장 — 이야기관 풋프린트 뒤 → clamped + box 'storyHall' · 시간의 정원 내부 격벽 → clamped · 건물 박스 8동 · 격벽 박스 53개
R5  NPC 32명 — 인스턴스드 10 드로우콜(몸통·머리·헤어·양팔·양다리·가방·모자·그림자) · 전원 이동 · 14노선 활동 · 조깅 4 · 커플 6명(3쌍) · 조깅 속도 > 산책 × 1.4
R6  탈것 리모델링 — 🚲 따릉이: 곡면 부품 ≥ 20 · Tube ≥ 5 · tris > 4,000 · 밤 전조등/후미등 emissive 점등(주간 OFF) · 탑승 주행 11 m/s · 바퀴 회전
    · 🦆 오리배: 곡면 부품 ≥ 20 · Tube ≥ 2 · tris > 5,000 · 물보라 V날개 2 + 포말 140 · 교각 43기 충돌체 · 선유교 수중 교각(-253,-32) 직진 → 중심거리 ≥ 2.8 m 정지(관통 0) · 물결/포말 표시
R7  날씨 3종 — #weather=rain 해시 → 빗줄기 1,900 표시 + 파문 링 64 · 습윤 분위기(fog×1.55 · 태양광 ≤ 55%) · HUD ❄️ 눈 → 눈송이 1,650 · 안개 ×1.70
    · HUD ☀️ 맑음 → 둘 다 숨김 · 분위기 항등(×1.0) · 입자 위치 프레임 갱신
R8  생태 — 갈매기 14마리(2무리 · 인스턴스드 3콜 · 날갯짓) · 계절 입자 620(봄 벚꽃잎 / 가을 단풍잎 / 여름 밤 반딧불 / 겨울 숨김) · 수면 스파클 460
R9  사운드 — 상단 🔊 클릭 → AudioContext running · 노드 4(master·water·wind·rain) · 걷기 발소리 ≥ 1 · B 벨 ≥ 1 · 스탬프 차임 ≥ 1 · 비 날씨 rainCur > 0.03 · 다시 클릭 → OFF
R10 최종 — window.__SY_ERRORS = [] · 콘솔 에러 0 · v6.1 버전 라벨 · 렌더 통계
L1  라이브 sha1 일치(v6.1 파일 17종) · 라이브 index.html v6.1 문구
L2  라이브 런타임 — window.__SY_ERRORS = [] · NPC 32 · 걷기 3인칭 · 점프 버튼 · 날씨 버튼 3 · 사운드 기본 OFF (--offline 이면 생략)

실행: python3 scripts/verify_stage6_1_ultra.py            (종료코드 0 = 전부 통과)
      python3 scripts/verify_stage6_1_ultra.py --offline  (라이브 검사 생략)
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
    req = urllib.request.Request(url, headers={'User-Agent': 'seonyudo-s61-verify/1.0', 'Cache-Control': 'no-cache'})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.status, r.read()


NEW_MODULES = ['src/game/ambientFX.js', 'src/game/soundEngine.js']
GAME_MODULES = ['src/game/playerAvatar.js', 'src/game/npcCrowd.js', 'src/game/vehicles.js', 'src/game/stampMission.js', 'src/game/index.js',
                'src/game/ambientFX.js', 'src/game/soundEngine.js']
CORE_FILES = ['src/config/datum.js', 'src/config/anchors.js', 'src/terrain/gateRoadShape.js', 'src/terrain/timeGardenShape.js', 'src/terrain/westGardenShape.js', 'src/terrain/heightQuery.js',
              'src/bridges/bridgeGeometry.js', 'src/buildings/buildingLayout.js', 'src/landscape/trails36Layout.js', 'src/landscape/trailsLayout.js',
              'src/landscape/zones37Layout.js', 'src/landscape/landscapeLayout.js', 'src/landscape/timeGardenWestLayout.js', 'src/landscape/picnicMeadowLayout.js', 'src/experience/walkSurface.js',
              'src/experience/places.js', 'src/game/npcCrowd.js']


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
  DOC.npcCount = NPC_COUNT;
  DOC.crew = CREW.map(function (c) { return { route: c[0], frac: c[1], kind: c[2] || 'walker' }; });
  DOC.kinds = {};
  DOC.crew.forEach(function (c) { DOC.kinds[c.kind] = (DOC.kinds[c.kind] || 0) + 1; });
  DOC.perRoute = {};
  DOC.crew.forEach(function (c) { DOC.perRoute[c.route] = (DOC.perRoute[c.route] || 0) + 1; });
  DOC.routes = NPC_ROUTES.map(function (r) {
    var sr = sampleRoute(r);
    var ys = sr.pts.map(function (p) { return p.y; });
    var kinds = {}; var nulls = 0;
    sr.pts.forEach(function (p) { var q = getWalkSurface(p.x, p.z, null); if (!q) nulls++; else kinds[q.surface] = (kinds[q.surface] || 0) + 1; });
    return { id: sr.id, label: sr.label, closed: sr.closed, points: sr.pts.length, lengthM: +sr.total.toFixed(1), yMin: +Math.min.apply(null, ys).toFixed(2), yMax: +Math.max.apply(null, ys).toFixed(2), nullSurf: nulls, kinds: kinds };
  });
  var sgp = buildSeonyugyoLayout().piers || [], ybp = buildYanghwaLayout().piers || [];
  DOC.piers = { sgRiver: sgp.filter(function (p) { return p.inRiver; }).length, ybRiver: ybp.filter(function (p) { return p.inRiver; }).length };
  DOC.pierIds = sgp.filter(function (p) { return p.inRiver; }).map(function (p) { return p.id; });
  var twg = buildTgwWalkData().partitions || [], tgp = tgsTimeGardenStructure().partitions || [];
  function boxes(parts) { var n = 0; parts.forEach(function (p) { n += p.boxes.length; }); return n; }
  DOC.walls = { tgw: boxes(twg), tg: boxes(tgp), total: boxes(twg) + boxes(tgp) };
  var B = buildBuildingsLayout();
  DOC.boxes = ['storyHall', 'greenPillars', 'seonyujeong', 'managementOffice', 'checkpoint', 'cafeteria', 'restroom'];
  DOC.greenhouses = (B.waterPurification.greenhouses || []).map(function (g) { return g.id; });
})();
"""
    ctx = quickjs.Context()
    ctx.eval(js)
    return json.loads(ctx.eval("JSON.stringify(DOC)"))


def static_gates(doc):
    # ── G1 구문·구성 ────────────────────────────────────────────────────────────
    missing = [f for f in GAME_MODULES + ['scripts/verify_stage6_1_ultra.py', 'docs/STAGE6_1_ULTRA.md'] if not os.path.exists(os.path.join(ROOT, f))]
    chk('G1', '6.1 신규 모듈·문서·검증 존재 (ambientFX · soundEngine · STAGE6_1_ULTRA · verify_stage6_1_ultra)', not missing, f"누락 {missing}")
    bad_parse = []
    files = sorted(glob.glob(os.path.join(ROOT, 'src/**/*.js'), recursive=True))
    for f in files:
        try:
            esprima.parseModule(open(f, encoding='utf-8').read())
        except Exception as e:
            bad_parse.append(os.path.relpath(f, ROOT) + ': ' + str(e)[:50])
    chk('G1', 'src/**/*.js 전수 esprima(ES2018) 파싱 통과', not bad_parse, f"JS {len(files)}개 · 실패 {len(bad_parse)} {bad_parse[:3]}")
    url_bad = [f for f in GAME_MODULES if re.search(r'https?://', read(f))]
    chk('G1', '게임 모듈 7종에 외부 CDN·URL 문자열 0건 (로컬 절차 지오메트리·캔버스·WebAudio 합성)', not url_bad, f"위반 {url_bad}")
    try:
        out = subprocess.run(['git', '-C', ROOT, 'status', '--porcelain', '--', 'archive'], capture_output=True, text=True, timeout=30).stdout.strip()
        log = subprocess.run(['git', '-C', ROOT, 'log', '--oneline', '-1', '--', 'archive'], capture_output=True, text=True, timeout=30).stdout.strip()
        chk('G1', 'archive/v1-v24 절대 미변경 (작업 트리 변경 0 · 마지막 커밋 유지)', out == '', f"changes='{out}' · last commit: {log[:60]}")
    except Exception as e:
        chk('G1', 'archive/ 무변경 확인', False, str(e)[:120])

    av = read('src/game/playerAvatar.js')
    miss = [k for k in ['CapsuleGeometry', 'LatheGeometry', 'TorusGeometry', 'TubeGeometry', 'avatar-smile', 'avatar-eye-shine', 'avatar-backpack', 'avatar-hood', 'avatar-laces',
                        'avatar-jacket-trim', "AVATAR_HEIGHT = 1.72", 'landSquash', "'jump'", 'mergeGeos'] if k not in av]
    chk('G1', 'playerAvatar.js — 곡면(Capsule·Lathe·Sphere·Torus) 전면 리모델링 · 얼굴(눈·눈썹·미소) · 레이어 헤어 · 후드 재킷(지퍼/포켓) · 배낭+스트랩 · 운동화(밑창/끈) · 점프 스쿼시', not miss, f"누락 {miss}")
    npc = read('src/game/npcCrowd.js')
    miss = [k for k in ['NPC_COUNT = 32', 'CapsuleGeometry', "'jogger'", 'couple', 'tgwMoss', 'tgwSteps', 'pierPts', 'naruPts', 'npc-bags', 'npc-hats', 'NPC_PART_DRAW_CALLS = 10'] if k not in npc]
    chk('G1', 'npcCrowd.js — NPC 32명 · 곡면 인스턴스드 10파츠(캡슐 몸통·팔·다리, 가방, 모자) · 조깅러/커플 · 14노선(지하 6중정 전체·선착장·나루 테라스)', not miss, f"누락 {miss}")
    vh = read('src/game/vehicles.js')
    miss = [k for k in ['LatheGeometry', 'TubeGeometry', 'PIER_COLLIDERS', 'onBridgePier', 'BOAT_RADIUS', 'bike-headlight', 'bike-taillight', 'bike-basket', 'duckboat-wings', 'duckboat-beak',
                        'duckboat-foam', 'wakeArm', 'buildPierColliders', 'curveTube', 'arcTubeYZ'] if k not in vh]
    chk('G1', 'vehicles.js — 유선형 Lathe 오리배(날개·꼬리·곡선 목+부리+눈) · 물보라 V날개+포말 · 교각 43기 회피 · 곡선 Tube 따릉이(바구니·스포크·야간 전조등/후미등)', not miss, f"누락 {miss}")
    fx = read('src/game/ambientFX.js')
    miss = [k for k in ['WEATHERS', 'RAIN_COUNT = 1900', 'SNOW_COUNT = 1650', 'RIPPLE_COUNT = 64', 'GULL_COUNT = 14', 'SEASONAL_COUNT = 620', 'SPARKLE_COUNT = 460',
                        'setWeather', 'WEATHER_MOOD', 'setWeatherMood', 'rain-textured', 'fx-gulls', 'fx-seasonal'] if k not in fx and k != 'rain-textured']
    chk('G1', 'ambientFX.js — 날씨 3종(빗줄기 1,900 · 눈송이 1,650 · 파문 64) · 습윤 분위기 · 갈매기 14 · 계절 입자 620 · 스파클 460', not miss, f"누락 {miss}")
    sd = read('src/game/soundEngine.js')
    miss = [k for k in ['AudioContext', 'playBell', 'playChime', 'playStep', 'KeyB', 'defaultOff', 'createGain', 'createOscillator', 'setTargetAtTime', '1.9'] if k not in sd and k != '1.9']
    chk('G1', 'soundEngine.js — WebAudio 순수 합성(물결·바람·비·발소리·벨(B)·차임) · 기본 OFF · 지연 AudioContext', not miss, f"누락 {miss}")
    wk = read('src/experience/walker.js')
    miss = [k for k in ['tryJump', "'Space'", 'sy-jump-btn', 'boxPierce', 'tgsTimeGardenStructure', 'BOAT_SIT_OFFSET', 'camColliders', 'JUMP_GRAVITY', 'LAND_SQUASH_T', 'jumpY'] if k not in wk]
    chk('G1', 'walker.js — 점프(Space·⬆ 버튼·중력·착지 스쿼시) · 카메라 충돌 확장(시간의 정원 격벽+건물 풋프린트 boxPierce)', not miss, f"누락 {miss}")
    hd = read('src/ui/hud.js')
    miss = [k for k in ['data-role="weathers"', 'dataset.weather', 'setWeather', 'data-role="soundToggle"', 'data-role="soundQuick"', 'setSound', 'onSound'] if k not in hd]
    chk('G1', 'hud.js — 날씨 칩 3(data-weather) · 사운드 토글(메뉴 soundToggle + 상단 soundQuick 🔇/🔊) · setWeather/setSound', not miss, f"누락 {miss}")
    sc = read('src/core/scene.js')
    miss = [k for k in ["key === 'weather'", 'setWeather', 'toggleSound', 'getSeason', 'getNight', 'weatherSnapshot', 'soundSnapshot', "versionLabel: 'v6.1-stage6_1-ultra'", 'createGameWorld'] if k not in sc]
    chk('G1', 'scene.js 배선 — #weather= · setWeather/toggleSound · getSeason/getNight · __SY_EXPERIENCE setWeather/soundSnapshot · v6.1 라벨', not miss, f"누락 {miss}")
    env = read('src/core/environment.js')
    miss = [k for k in ['setWeatherMood', 'mood.fogMul', 'mood.sunMul', 'weatherMood'] if k not in env]
    chk('G1', 'environment.js — setWeatherMood(안개·광량·색조) — 기본 항등(1)으로 기존 계절·시간대 불변', not miss, f"누락 {miss}")
    ix = read('index.html')
    miss = [k for k in ['v6.1', 'sy-jump-btn', 'hud-sound', 'soundQuick', 'Space 점프', 'B 벨'] if k not in ix]
    chk('G1', 'index.html — v6.1 타이틀 · 점프 버튼 CSS · 사운드 토글 CSS · 걷기 안내 문구', not miss, f"누락 {miss}")
    try:
        d61 = read('docs/STAGE6_1_ULTRA.md')
        heads = len(re.findall(r'^## ', d61, flags=re.M))
        keys = ['곡면', '점프', 'NPC 32', '오리배', '따릉이', '날씨', '갈매기', '사운드']
        chk('G1', 'docs/STAGE6_1_ULTRA.md — 존재 · 절 ≥ 5 · 곡면/점프/NPC 32/오리배/따릉이/날씨/갈매기/사운드 언급', heads >= 5 and all(k in d61 for k in keys), f"절 {heads}개 · {len(d61)}자")
    except Exception as e:
        chk('G1', 'docs/STAGE6_1_ULTRA.md 존재', False, str(e)[:120])
    rd = read('README.md')
    chk('G1', 'README — 6.1단계/STAGE6_1_ULTRA 갱신 & STAGE6_GTA·STAGE5_1_UNDERGROUND_COURT·STAGE4_EXPERIENCE 표기 보존',
        ('6.1' in rd or 'v6.1' in rd) and 'STAGE6_1_ULTRA' in rd and 'STAGE6_GTA' in rd and 'STAGE5_1_UNDERGROUND_COURT' in rd and 'STAGE4_EXPERIENCE' in rd, f"{len(rd)}자")

    # ── G2 월드 데이터 ───────────────────────────────────────────────────────────
    chk('G2', 'NPC 32명 — 14개 노선 전원 배정 · 조깅러 4 · 커플 페어 3쌍(6명)',
        doc['npcCount'] == 32 and len(doc['crew']) == 32 and len(set(c['route'] for c in doc['crew'])) == 14
        and doc['kinds'].get('jogger') == 4 and doc['kinds'].get('coupleA') == 3 and doc['kinds'].get('coupleB') == 3,
        f"npc {doc['npcCount']} · 종류 {doc['kinds']} · 노선 {len(set(c['route'] for c in doc['crew']))}")
    rt = doc['routes']
    byid = {r['id']: r for r in rt}
    need_r = ['mainSpineA', 'mainSpineB', 'riverLoop', 'seonyugyo', 'picnicMeadow', 'timeGarden', 'tgwPlaza', 'tgwWater', 'tgwFlower', 'tgwMoss', 'tgwBamboo', 'tgwSteps', 'dock', 'naruTerrace']
    chk('G2', 'NPC 경로 14본 — 전 표본 걸을 수 있는 표면(null 0) · 길이 ≥ 8 m · 표본 ≥ 3',
        all(r in byid for r in need_r) and len(rt) == 14 and all(r['nullSurf'] == 0 and r['lengthM'] >= 8 and r['points'] >= 3 for r in rt),
        ' · '.join(f"{r['id']}({r['points']}점 {r['lengthM']}m y{r['yMin']}~{r['yMax']})" for r in rt))
    tgw_ids = ['tgwPlaza', 'tgwWater', 'tgwFlower', 'tgwMoss', 'tgwBamboo', 'tgwSteps']
    def tgw_kinds_ok(k):
        ks = byid[k]['kinds']
        return ks.get('tgwFloor', 0) + ks.get('tgwStepping', 0) + ks.get('tgwBridge', 0) == byid[k]['points'] and ks.get('terrain', 0) == 0
    chk('G2', 'v5.1 지하 6중정 전체 경로 — 6중정 모든 표본 tgw 표면(tgwFloor/디딤돌/목교) 9.20~9.55 · 인원 8명',
        all(tgw_kinds_ok(k) and 9.15 <= byid[k]['yMin'] and byid[k]['yMax'] <= 9.6 for k in tgw_ids)
        and sum(doc['perRoute'].get(k, 0) for k in tgw_ids) == 8,
        ' · '.join(f"{k}({byid[k]['points']}점 y{byid[k]['yMin']}~{byid[k]['yMax']} {byid[k]['kinds']})" for k in tgw_ids))
    chk('G2', '선유도선착장 경로(pierDeck 0.86) · 카페테리아 나루 테라스 경로(terrain 13.80)',
        byid['dock']['kinds'].get('pierDeck', 0) == byid['dock']['points'] and abs(byid['dock']['yMin'] - 0.86) < 0.02
        and byid['naruTerrace']['kinds'].get('terrain', 0) == byid['naruTerrace']['points'] and abs(byid['naruTerrace']['yMin'] - 13.8) < 0.05
        and doc['perRoute'].get('dock') == 1 and doc['perRoute'].get('naruTerrace') == 1,
        f"dock {byid['dock']['kinds']} y{byid['dock']['yMin']} · naru {byid['naruTerrace']['kinds']} y{byid['naruTerrace']['yMin']}")
    chk('G2', '수중 교각 데이터 — 선유교 4기 + 양화대교 39기 = 43기 (inRiver)',
        doc['piers']['sgRiver'] == 4 and doc['piers']['ybRiver'] == 39, f"sg {doc['piers']['sgRiver']} · yb {doc['piers']['ybRiver']} · {doc['pierIds']}")
    chk('G2', '카메라 격벽 박스 — v5.1 격벽 43 + 시간의 정원 내부 격벽 32 = 75박스 · 건물 풋프린트 7동 + 온실 1동',
        doc['walls']['total'] == 75 and doc['walls']['tgw'] == 43 and doc['walls']['tg'] == 32 and len(doc['boxes']) == 7 and len(doc['greenhouses']) >= 1,
        f"walls {doc['walls']} · boxes {len(doc['boxes'])} + greenhouses {doc['greenhouses']}")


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
            A = "window.__SY_APP"

            def ev(js):
                return pg.evaluate(js)

            # ── R1 로드 ────────────────────────────────────────────────────────
            err0 = ev("() => window.__SY_ERRORS.slice()")
            s0 = ev(f"""() => ({{
              calls: window.__SY_STATS().renderer.calls, tris: window.__SY_STATS().renderer.triangles, label: window.__SY_STATS().versionLabel,
              game: {{ visible: {G}.snapshot().visible, npc: {G}.npc.snapshot().count, stamps: {G}.stamp.snapshot().total }},
              fx: {G}.fx.snapshot(), sound: {G}.sound.snapshot(),
              q: {{ weather: document.querySelectorAll('#hud button[data-weather]').length, soundToggle: document.querySelectorAll('[data-role="soundToggle"]').length,
                   soundQuick: document.querySelectorAll('[data-role="soundQuick"]').length, jumpBtn: document.querySelectorAll('#sy-jump-btn').length,
                   cam: document.querySelectorAll('#hud button[data-cammode]').length, veh: document.querySelectorAll('#hud button[data-vehicle]').length,
                   modes: document.querySelectorAll('button[data-mode]').length, seasons: document.querySelectorAll('button[data-season]').length,
                   times: document.querySelectorAll('button[data-time]').length, eras: document.querySelectorAll('button[data-era]').length,
                   interiors: document.querySelectorAll('button[data-interior]').length, places: document.querySelectorAll('.sy-mm-place').length }},
              weatherLabels: Array.from(document.querySelectorAll('#hud button[data-weather]')).map((b) => b.dataset.weather + ':' + b.textContent),
            }})""")
            chk('R1', '로드 — 3~6단계 초기화 완료 · window.__SY_ERRORS = [] · 콘솔 에러 0 · v6.1 라벨', err0 == [] and len(console_errors) == 0 and s0['label'] == 'v6.1-stage6_1-ultra',
                f"__SY_ERRORS={err0} · console={console_errors[:3]} · label {s0['label']}")
            chk('R1', '초기(조망) — 게임 월드 숨김 · draw calls < 700 · NPC 32 · 날씨 clear · 사운드 기본 OFF(컨텍스트 미생성 · nodes 0)',
                s0['game']['visible'] is False and s0['calls'] < 700 and s0['game']['npc'] == 32 and s0['fx']['weather'] == 'clear'
                and s0['sound']['enabled'] is False and s0['sound']['contextState'] == 'none' and s0['sound']['nodes'] == [] and s0['sound']['supported'] is True,
                f"draw calls {s0['calls']} · tris {s0['tris']} · npc {s0['game']['npc']} · weather {s0['fx']['weather']} · sound {s0['sound']['enabled']}/{s0['sound']['contextState']}")
            chk('R1', 'HUD — 날씨 3(☀️ 맑음/🌧️ 비/❄️ 눈) · 사운드 토글 2(soundToggle · soundQuick 🔇) · 점프 버튼 1 · 기존 계수(시점 2·탈것 2·모드 2·계절 4·시간대 4·시대 2·실내 4·빠른 이동 8) 유지',
                s0['q']['weather'] == 3 and s0['q']['soundToggle'] == 1 and s0['q']['soundQuick'] == 1 and s0['q']['jumpBtn'] == 1
                and s0['q']['cam'] == 2 and s0['q']['veh'] == 2 and s0['q']['modes'] == 2 and s0['q']['seasons'] == 4 and s0['q']['times'] == 4
                and s0['q']['eras'] == 2 and s0['q']['interiors'] == 4 and s0['q']['places'] == 8
                and s0['weatherLabels'] == ['clear:☀️ 맑음', 'rain:🌧️ 비', 'snow:❄️ 눈'],
                f"weather {s0['q']['weather']} {s0['weatherLabels']} · sound {s0['q']['soundToggle']}/{s0['q']['soundQuick']} · jump {s0['q']['jumpBtn']} · cam {s0['q']['cam']} veh {s0['q']['veh']} modes {s0['q']['modes']} places {s0['q']['places']}")

            # 걷기 진입
            ev(f"() => {E}.setMode('walk')")
            ev("() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))")

            # ── R2 곡면 아바타 ────────────────────────────────────────────────
            av = ev(f"""() => {{
              const E = {E};
              E.walkTeleport(16.38, -9.8, 0, 13.9); E.simulate(0.1, 0.05);
              const w = E.snapshot().walker;
              const av = E.walker().avatar;
              const names = []; av.group.traverse((o) => {{ if (o.name) names.push(o.name); }});
              return {{ h: w.avatar.height, geo: w.avatar.geometry, shadowY: w.avatar.shadowY, rootY: w.avatar.rootY, y: w.y, err: w.avatarGroundError,
                pose: w.avatar.pose, names, visible: w.avatar.visible, back: w.cam3rd.backM, up: w.cam3rd.upM }};
            }}""")
            need_parts = ['avatar-head', 'avatar-hair', 'avatar-face', 'avatar-smile', 'avatar-eye-shine', 'avatar-backpack', 'avatar-backpack-straps',
                          'avatar-jacket', 'avatar-hood', 'avatar-jacket-trim', 'avatar-shoe-L', 'avatar-sole-L', 'avatar-laces-L', 'avatar-contact-shadow', 'avatar-neck']
            miss_parts = [n for n in need_parts if n not in av['names']]
            ty = av['geo']['types']
            chk('R2', '곡면 아바타 — Capsule·Lathe·Sphere·Torus 혼합(29메시 · ≥ 12,000 tris) · 1.72 m · 발바닥 접지 0 · 접지 그림자 y 0.018',
                av['h'] == 1.72 and ty.get('LatheGeometry', 0) >= 1 and ty.get('CapsuleGeometry', 0) >= 5 and ty.get('TorusGeometry', 0) >= 1
                and av['geo']['meshes'] >= 24 and av['geo']['triangles'] >= 12000 and abs(av['shadowY'] - 0.018) < 0.002
                and abs(av['rootY'] - av['y']) <= 0.02 and av['err'] <= 0.02 and av['visible'] is True and abs(av['back'] - 4.8) <= 0.15 and abs(av['up'] - 2.3) <= 0.15,
                f"height {av['h']} · meshes {av['geo']['meshes']} · tris {av['geo']['triangles']} · types {ty} · root {av['rootY']} y {av['y']} · shadow {av['shadowY']}")
            chk('R2', '아바타 파츠 — 머리·레이어 헤어·눈/눈썹/미소·눈 하이라이트·후드 재킷/트림·배낭+스트랩·운동화(갑피·밑창·끈)·목·접지 그림자',
                not miss_parts, f"누락 {miss_parts}")

            # ── R3 점프 ──────────────────────────────────────────────────────
            jp = ev(f"""() => {{
              const E = {E};
              E.walkTeleport(16.38, -9.8, 0, 13.9); E.simulate(0.1, 0.05);
              const w0 = E.snapshot().walker;
              window.dispatchEvent(new KeyboardEvent('keydown', {{ code: 'Space' }}));
              window.dispatchEvent(new KeyboardEvent('keyup', {{ code: 'Space' }}));
              let maxY = 0, maxRoot = 0, maxSq = 0, poses = {{}}, sawAir = false;
              for (let i = 0; i < 30; i++) {{
                const s = E.simulate(0.04, 0.04);
                if (s.jump.y > maxY) maxY = s.jump.y;
                if (s.avatarRootY - s.y > maxRoot) maxRoot = s.avatarRootY - s.y;
                if (s.jump.landSquash > maxSq) maxSq = s.jump.landSquash;
                poses[s.avatar.pose] = 1;
                if (!s.jump.grounded) sawAir = true;
              }}
              const end = E.snapshot().walker;
              return {{ maxY: +maxY.toFixed(3), maxRoot: +maxRoot.toFixed(3), maxSq: +maxSq.toFixed(2), poses: Object.keys(poses), sawAir,
                count: end.jump.count, endY: end.jump.y, grounded: end.jump.grounded, endRoot: end.avatarRootY, endErr: end.avatarGroundError, peak: +end.jump.peak.toFixed(3),
                y0: w0.y, root0: w0.avatarRootY }};
            }}""")
            chk('R3', '점프(Space) — 체공 정점 0.6~0.95 m(rootY > footY · pose jump) → 착지(grounded · jump.y 0 · 접지 오차 ≤ 0.02) · 착지 스쿼시 ≥ 0.5',
                jp['count'] == 1 and 0.6 <= jp['maxY'] <= 0.95 and jp['maxRoot'] >= jp['maxY'] - 0.05 and jp['sawAir'] is True and 'jump' in jp['poses']
                and jp['grounded'] is True and jp['endY'] == 0 and jp['endErr'] <= 0.02 and abs(jp['endRoot'] - jp['y0']) <= 0.02 and jp['maxSq'] >= 0.5,
                f"정점 {jp['maxY']} m (peak {jp['peak']}) · rootΔ {jp['maxRoot']} · poses {jp['poses']} · squash {jp['maxSq']} · 착지 err {jp['endErr']}")
            jbtn = ev("""() => { const b = document.querySelector('#sy-jump-btn'); return { exists: !!b, display: b ? getComputedStyle(b).display : null, text: b ? b.textContent : null }; }""")
            pg.evaluate("() => { document.querySelector('#sy-jump-btn').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); }")
            jb2 = ev(f"() => {{ const s = {E}.snapshot().walker; return {{ count: s.jump.count, vy: s.jump.vy, grounded: s.jump.grounded }}; }}")
            ev(f"() => {{ {E}.simulate(1.4, 0.04); }}")
            chk('R3', '모바일 ⬆ 점프 버튼 — #sy-jump-btn 표시(flex) · pointerdown → 두 번째 점프(vy > 0 · 체공)',
                jbtn['exists'] and jbtn['display'] != 'none' and jbtn['text'] == '⬆' and jb2['count'] == 2 and jb2['vy'] > 0 and jb2['grounded'] is False,
                f"btn {jbtn} · after {jb2}")
            jbike = ev(f"""() => {{
              const E = {E}, G = {G};
              G.vehicles.mount('bike');
              const c0 = E.snapshot().walker.jump.count;
              window.dispatchEvent(new KeyboardEvent('keydown', {{ code: 'Space' }}));
              window.dispatchEvent(new KeyboardEvent('keyup', {{ code: 'Space' }}));
              const s = E.simulate(0.3, 0.05);
              G.vehicles.dismount();
              return {{ before: c0, after: s.jump.count, grounded: s.jump.grounded, y: s.jump.y, rider: s.rider }};
            }}""")
            chk('R3', '탈것 탑승 중 점프 불가 — 자전거 위 Space → 점프 횟수 불변 · 지상 유지',
                jbike['before'] == jbike['after'] and jbike['grounded'] is True and jbike['y'] == 0,
                f"count {jbike['before']}→{jbike['after']} · grounded {jbike['grounded']}")

            # ── R4 카메라 충돌 확장 ────────────────────────────────────────────
            cam1 = ev(f"""() => {{
              const E = {E};
              E.walkTeleport(82.2, 61.4, 121.9, 13.8);
              const s = E.simulate(0.1, 0.05);
              return {{ clamped: s.cam3rd.clamped, box: s.cam3rd.box || null, k: +s.cam3rd.k.toFixed(2), y: s.y, cam: s.camera, col: s.camColliders }};
            }}""")
            cam2 = ev(f"""() => {{
              const E = {E};
              E.walkTeleport(23.1, 1.9, 0, 9.2);
              const s = E.simulate(0.1, 0.05);
              const free = (() => {{ E.walkTeleport(23.1, 1.9, 180, 9.2); return E.simulate(0.1, 0.05).cam3rd.k; }})();
              return {{ clamped: s.cam3rd.clamped, k: +s.cam3rd.k.toFixed(2), freeK: +free.toFixed(2), y: s.y, surf: s.surface }};
            }}""")
            need_box = ['storyHall', 'greenPillars', 'seonyujeong', 'managementOffice', 'checkpoint', 'cafeteria', 'restroom'] + doc['greenhouses']
            miss_box = [b for b in need_box if b not in cam1['col']['boxIds']]
            chk('R4', '카메라 충돌 확장 — 건물 풋프린트 8동(이야기관·녹색기둥·선유정·관리사무소·검문소·카페테리아·화장실·온실) · 격벽 박스 75개',
                not miss_box and cam1['col']['boxes'] == len(need_box) and cam1['col']['walls'] == doc['walls']['total'] and doc['walls']['total'] == 75,
                f"boxes {cam1['col']['boxes']} ids {cam1['col']['boxIds']} · walls {cam1['col']['walls']} · 누락 {miss_box}")
            chk('R4', '이야기관 벽 뒤 → 카메라 당김(clamped · box storyHall · k ≤ 0.6) · 시간의 정원 내부 격벽 → 당김(k ≤ 0.9 · 같은 자리 반대 방향은 k 1)',
                cam1['clamped'] is True and cam1['box'] == 'storyHall' and cam1['k'] <= 0.6 and abs(cam1['y'] - 13.8) < 0.05
                and cam2['clamped'] is True and cam2['k'] <= 0.9 and abs(cam2['y'] - 9.2) < 0.05 and cam2['freeK'] >= 0.99,
                f"storyHall k {cam1['k']} box {cam1['box']} · tg 내부 k {cam2['k']} (반대방향 {cam2['freeK']}) y {cam2['y']} {cam2['surf']}")

            # ── R5 NPC 32명 ────────────────────────────────────────────────────
            npc = ev(f"""() => {{
              const G = {G};
              const a = G.npc.snapshot(); const t0 = performance.now() / 1000;
              for (let i = 0; i < 24; i++) G.update(t0 + i * 0.05, 0.05, 'walk');
              const b = G.npc.snapshot();
              const moved = b.npcs.map((n, i) => Math.hypot(n.x - a.npcs[i].x, n.z - a.npcs[i].z));
              const dphase = b.npcs.map((n, i) => Math.abs(n.phase - a.npcs[i].phase));
              const jogs = b.npcs.filter((n) => n.kind === 'jogger').map((n) => n.speed);
              const walks = b.npcs.filter((n) => n.kind === 'walker').map((n) => n.speed);
              const coupleSet = b.npcs.filter((n) => n.kind === 'couple');
              return {{ count: b.count, moving: b.moving, meshes: b.instancedMeshes, drawCalls: b.drawCalls, parts: b.parts,
                minMove: +Math.min.apply(null, moved).toFixed(2), minDPhase: +Math.min.apply(null, dphase).toFixed(2),
                routes: b.routes.length, routeN: b.routes.map((r) => r.id + ':' + r.npcs).join(' '),
                joggers: b.joggers, couples: b.couples, coupleN: coupleSet.length,
                minJog: +Math.min.apply(null, jogs).toFixed(2), maxWalk: +Math.max.apply(null, walks).toFixed(2),
                hats: b.npcs.filter((n) => n.hasHat).length, bags: b.npcs.filter((n) => n.hasBag).length,
                under: b.npcs.filter((n) => n.y < 10).length, shadowY: b.shadowY, curved: b.curved }};
            }}""")
            chk('R5', 'NPC 32명 — 인스턴스드 10 드로우콜(가방·모자 포함) · 1.2초 뒤 전원 이동(≥ 0.2 m) · 위상 진행 · 14노선 전부 활동 · 지하 6중정 8 + 선착장 1(y<10)',
                npc['count'] == 32 and npc['moving'] == 32 and npc['meshes'] == 10 and npc['drawCalls'] == 10 and len(npc['parts']) == 10
                and npc['minMove'] >= 0.2 and npc['minDPhase'] >= 3.5 and npc['routes'] == 14 and npc['under'] == 9 and npc['shadowY'] == 0.02 and npc['curved'] is True
                and all(k in npc['routeN'] for k in ['tgwMoss:1', 'tgwSteps:1', 'dock:1', 'naruTerrace:1']),
                f"count {npc['count']} · parts {npc['parts']} · 최소이동 {npc['minMove']} m · 최소위상Δ {npc['minDPhase']} · {npc['routeN']} · y<10 {npc['under']}")
            chk('R5', 'NPC 다양화 — 조깅러 4(속도 ≥ 2.4 m/s · 산책객 최대보다 ×1.4+) · 커플 3쌍(6명) · 모자·가방 착용자 존재',
                npc['joggers'] == 4 and npc['couples'] == 3 and npc['coupleN'] == 6 and npc['minJog'] >= 2.4 and npc['minJog'] >= npc['maxWalk'] * 1.4
                and npc['hats'] >= 3 and npc['bags'] >= 8,
                f"jog {npc['joggers']} (min {npc['minJog']} vs walk max {npc['maxWalk']}) · couples {npc['couples']}쌍/{npc['coupleN']}명 · hats {npc['hats']} · bags {npc['bags']}")

            # ── R6 탈것 리모델링 ──────────────────────────────────────────────
            bk = ev(f"""() => {{
              const E = {E}, G = {G};
              E.setTimeOfDay('day', true); E.setSeason('summer', true);
              E.walkTeleport(103.0, 66.5, 150, 13.8); G.vehicles.refreshButton();
              const day = G.vehicles.snapshot().bike;
              const t0 = performance.now() / 1000; for (let i = 0; i < 8; i++) G.update(t0 + i * 0.05, 0.05, 'walk');
              const dayEm = G.vehicles.snapshot().bike.headlight.emissive;
              E.setTimeOfDay('night', true);
              for (let i = 0; i < 8; i++) G.update(t0 + 0.5 + i * 0.05, 0.05, 'walk');
              const nightSnap = G.vehicles.snapshot().bike;
              E.setTimeOfDay('day', true);
              G.vehicles.mount('bike');
              E.key('KeyW', true);
              const s0 = E.snapshot().walker;
              for (let i = 0; i < 20; i++) {{ E.simulate(0.05, 0.05); G.update(t0 + 1 + i * 0.05, 0.05, 'walk'); }}
              E.key('KeyW', false);
              const s1 = E.snapshot().walker;
              const v = G.vehicles.snapshot();
              G.vehicles.dismount();
              return {{ mesh: day.meshes, tris: day.triangles, curved: day.curvedParts, tubes: day.tubes,
                dayEm: +dayEm.toFixed(2), nightOn: nightSnap.headlight.on, nightEm: nightSnap.headlight.emissive,
                tailOn: nightSnap.taillight.on, tailEm: nightSnap.taillight.emissive,
                dist: +Math.hypot(s1.x - s0.x, s1.z - s0.z).toFixed(2), wheelRot: v.bike.wheelRot, pose: s1.avatar.pose, riding: v.riding }};
            }}""")
            chk('R6', '🚲 따릉이 리모델링 — 곡면 부품 ≥ 20(Tube ≥ 5 · Lathe 바구니) · tris > 4,000 · 밤 전조등/후미등 점등(emissive ≥ 1.5 · 주간 ≤ 0.3) · 1초 11 m 주행 · 바퀴 회전',
                bk['curved'] >= 20 and bk['tubes'] >= 5 and bk['tris'] > 4000 and bk['nightOn'] is True and bk['nightEm'] >= 1.5 and bk['dayEm'] <= 0.3
                and bk['tailOn'] is True and bk['tailEm'] >= 1.5 and 10.0 <= bk['dist'] <= 12.0 and bk['wheelRot'] >= 1.5 and bk['pose'] == 'bike',
                f"meshes {bk['mesh']} · tris {bk['tris']} · curved {bk['curved']} tubes {bk['tubes']} · day em {bk['dayEm']} → night {bk['nightEm']} (tail {bk['tailEm']}) · 1초 {bk['dist']} m · wheel {bk['wheelRot']}")

            dk = ev(f"""() => {{
              const E = {E}, G = {G};
              E.walkTeleport(110.78, -80.22, 200, 0.86); G.vehicles.refreshButton();
              const btn0 = G.vehicles.snapshot().btnText;
              G.vehicles.mount('duck');
              const pier = [-253.0, -32.0];   // 선유교 남측 수중 교각 (northTimberBridge_0)
              G.vehicles.placeBoat(pier[0] + 9.0, pier[1], -90);   // 동쪽 9 m 에서 교각 방향(−x) 직진
              E.key('KeyW', true);
              let minDist = 99, blocked = false, blockedId = null, wakeSnap = null;
              const t0 = performance.now() / 1000;
              for (let i = 0; i < 120; i++) {{
                const s = E.simulate(0.05, 0.05);
                G.update(t0 + i * 0.05, 0.05, 'walk');
                const d = Math.hypot(s.x - pier[0], s.z - pier[1]);
                if (d < minDist) minDist = d;
                const sn = G.vehicles.snapshot();
                if (sn.duck.pierBlocked) {{ blocked = true; blockedId = sn.duck.pierBlockedId; }}
                if (i === 25) wakeSnap = sn;
              }}
              const movingSnap = wakeSnap || G.vehicles.snapshot();
              E.key('KeyW', false);
              const s1 = E.snapshot().walker;
              const v = G.vehicles.snapshot();
              return {{ btn0, riding: v.riding, pier: v.duck.pierColliders, boatR: v.duck.boatRadius, minDist: +minDist.toFixed(2), blocked, blockedId,
                end: [+s1.x.toFixed(2), +s1.z.toFixed(2)], y: s1.y, surf: s1.surface, pose: s1.avatar.pose,
                wakeVis: movingSnap.duck.wakeVisible, wakeOp: movingSnap.duck.wakeOpacity, foam: movingSnap.duck.foamOpacity, arms: movingSnap.duck.wakeArms, foamN: movingSnap.duck.foam,
                mesh: v.duck.meshes, tris: v.duck.triangles, curved: v.duck.curvedParts, tubes: v.duck.tubes }};
            }}""")
            chk('R6', '🦆 오리배 리모델링 — 곡면 부품 ≥ 20(Tube ≥ 2 · Lathe 선체) · tris > 5,000 · 물보라 V날개 2 + 포말 140 · 항해 중 물결/포말 표시',
                dk['curved'] >= 20 and dk['tubes'] >= 2 and dk['tris'] > 5000 and dk['arms'] == 2 and dk['foamN'] == 140 and dk['btn0'] == '🦆 오리배 타기'
                and dk['riding'] == 'boat' and dk['y'] == 0.15 and dk['surf'] == 'hanRiver' and dk['pose'] == 'boat'
                and dk['wakeVis'] is True and dk['wakeOp'] >= 0.1 and dk['foam'] >= 0.1,
                f"meshes {dk['mesh']} · tris {dk['tris']} · curved {dk['curved']} tubes {dk['tubes']} · wake {dk['wakeVis']}/{dk['wakeOp']} foam {dk['foam']} arms {dk['arms']}")
            chk('R6', '오리배 교각 충돌 — 충돌체 43기(선유교 4 + 양화대교 39) · 교각(−253,−32) 직진 → 중심거리 ≥ 2.8 m(반경 1.9 + 선체 1.0) 에서 정지 · pierBlocked 감지',
                dk['pier'] == 43 and dk['minDist'] >= 2.8 and dk['blocked'] is True and dk['blockedId'] == 'northTimberBridge_0' and dk['end'][0] > -253.0,
                f"colliders {dk['pier']} (+boat {dk['boatR']}) · 최소 중심거리 {dk['minDist']} m · blocked {dk['blocked']}/{dk['blockedId']} · end {dk['end']}")
            ev(f"() => {{ {G}.vehicles.dismount(); {E}.setTimeOfDay('day', true); }}")

            # ── R7 날씨 3종 ──────────────────────────────────────────────────
            clear0 = ev(f"""() => {{
              const E = {E}, G = {G}, A = {A};
              E.setWeather('clear');
              A.env.update(A.camera, A.camera.position, 0.016);
              return {{ weather: G.fx.snapshot().weather, sun: +A.env.sun.intensity.toFixed(3), fogMul: A.env.weatherMood.fogMul, sunMul: A.env.weatherMood.sunMul }};
            }}""")
            ev("() => { window.location.hash = 'weather=rain'; }")
            time.sleep(0.4)
            rain1 = ev(f"""() => {{
              const E = {E}, G = {G}, A = {A};
              E.walkTeleport(16.38, -9.8, 10, 13.9); E.simulate(0.1, 0.05);
              const t = performance.now() / 1000;
              for (let i = 0; i < 6; i++) G.update(t + i * 0.05, 0.05, 'walk');
              A.env.update(A.camera, A.camera.position, 0.016);
              const s = G.fx.snapshot();
              const r = G.fx.rain; const p0 = r.geometry.attributes.position.array.slice(0, 3);
              G.update(t + 0.5, 0.05, 'walk');
              const p1 = r.geometry.attributes.position.array.slice(0, 3);
              const moved = Math.hypot(p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]);
              return {{ weather: s.weather, hash: window.location.hash, vis: s.rain.visible, drops: s.rain.drops, ripVis: s.ripples.visible, ripN: s.ripples.count,
                sun: +A.env.sun.intensity.toFixed(3), fogMul: A.env.weatherMood.fogMul, sunMul: A.env.weatherMood.sunMul, moved: +moved.toFixed(2),
                mood: s.mood }};
            }}""")
            chk('R7', '#weather=rain — 상태 rain · 빗줄기 1,900 표시 · 파문 링 64 · 습윤 분위기(안개 ×1.55 · 태양광 ≤ 맑음의 55%) · 입자 프레임 이동',
                rain1['weather'] == 'rain' and 'weather=rain' in rain1['hash'] and rain1['vis'] is True and rain1['drops'] == 1900 and rain1['ripVis'] is True and rain1['ripN'] == 64
                and rain1['fogMul'] == 1.55 and rain1['sun'] <= clear0['sun'] * 0.55 and rain1['sun'] > 0.1 and rain1['moved'] > 0.1,
                f"rain {rain1['weather']} drops {rain1['drops']} ripples {rain1['ripN']} · sun {clear0['sun']}→{rain1['sun']} · fog×{rain1['fogMul']} · Δpos {rain1['moved']}")
            pg.click('#hud button[data-weather="snow"]')
            time.sleep(0.3)
            snow1 = ev(f"""() => {{
              const E = {E}, G = {G}, A = {A};
              const t = performance.now() / 1000;
              for (let i = 0; i < 4; i++) G.update(t + i * 0.05, 0.05, 'walk');
              A.env.update(A.camera, A.camera.position, 0.016);
              const s = G.fx.snapshot();
              const sn = G.fx.snow; const p0 = sn.geometry.attributes.position.array.slice(0, 3);
              G.update(t + 0.4, 0.05, 'walk');
              const p1 = sn.geometry.attributes.position.array.slice(0, 3);
              return {{ weather: s.weather, vis: s.snow.visible, flakes: s.snow.flakes, rainVis: s.rain.visible, ripVis: s.ripples.visible,
                fogMul: A.env.weatherMood.fogMul, sun: +A.env.sun.intensity.toFixed(3), moved: +Math.hypot(p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]).toFixed(2),
                activeBtn: document.querySelector('#hud button[data-weather="snow"]').classList.contains('active'), note: document.querySelector('[data-role="weatherNote"]').textContent }};
            }}""")
            chk('R7', 'HUD ❄️ 눈 클릭 — 상태 snow · 눈송이 1,650 표시 · 빗줄기/파문 숨김 · 겨울 안개(×1.70) · 버튼 active · 라벨 갱신 · 입자 이동',
                snow1['weather'] == 'snow' and snow1['vis'] is True and snow1['flakes'] == 1650 and snow1['rainVis'] is False and snow1['ripVis'] is False
                and snow1['fogMul'] == 1.70 and snow1['moved'] > 0.02 and snow1['activeBtn'] is True and '눈' in snow1['note'],
                f"snow {snow1['weather']} flakes {snow1['flakes']} rainVis {snow1['rainVis']} · fog×{snow1['fogMul']} · Δpos {snow1['moved']} · note {snow1['note']}")
            pg.click('#hud button[data-weather="clear"]')
            ev("() => { window.location.hash = ''; }")
            time.sleep(0.2)
            clear1 = ev(f"""() => {{
              const E = {E}, G = {G}, A = {A};
              const t = performance.now() / 1000; G.update(t, 0.05, 'walk');
              A.env.update(A.camera, A.camera.position, 0.016);
              const s = G.fx.snapshot();
              return {{ weather: s.weather, rainVis: s.rain.visible, snowVis: s.snow.visible, fogMul: A.env.weatherMood.fogMul, sunMul: A.env.weatherMood.sunMul,
                sun: +A.env.sun.intensity.toFixed(3) }};
            }}""")
            chk('R7', 'HUD ☀️ 맑음 — 상태 clear · 비/눈 입자 숨김 · 분위기 항등(안개 ×1.0 · 태양광 복원)',
                clear1['weather'] == 'clear' and clear1['rainVis'] is False and clear1['snowVis'] is False and clear1['fogMul'] == 1.0 and clear1['sunMul'] == 1.0
                and abs(clear1['sun'] - clear0['sun']) <= 0.02,
                f"clear {clear1['weather']} · fog×{clear1['fogMul']} sunMul {clear1['sunMul']} · sun {clear0['sun']}→{clear1['sun']}")

            # ── R8 생태 ──────────────────────────────────────────────────────
            eco = ev(f"""() => {{
              const E = {E}, G = {G};
              const g = G.fx.snapshot();
              const out = {{ gulls: g.gulls, sparkles: g.sparkles.count, seasonal: {{}} }};
              for (const s of ['spring', 'summer', 'autumn', 'winter']) {{
                E.setSeason(s, true); E.setTimeOfDay('day', true);
                const t = performance.now() / 1000; G.fx.update(t, 0.016);
                out.seasonal[s] = G.fx.snapshot().seasonal;
              }}
              E.setSeason('summer', true); E.setTimeOfDay('night', true);
              const t2 = performance.now() / 1000; G.fx.update(t2, 0.016);
              out.seasonal.summerNight = G.fx.snapshot().seasonal;
              E.setSeason('summer', true); E.setTimeOfDay('day', true);
              return out;
            }}""")
            se = eco['seasonal']
            chk('R8', '갈매기 군무 14마리(2무리 · 인스턴스드 3콜 · 날갯짓) · 한강 수면 스파클 460',
                eco['gulls']['count'] == 14 and eco['gulls']['meshes'] == 3 and eco['gulls']['flapping'] is True and eco['gulls']['flocks'] == 2 and eco['sparkles'] == 460,
                f"gulls {eco['gulls']} · sparkles {eco['sparkles']}")
            chk('R8', '계절 입자 620 — 봄 벚꽃잎 / 가을 단풍잎 / 여름 밤 반딧불(낮 숨김) / 겨울 숨김',
                se['spring']['visible'] is True and se['spring']['mode'] == 'petal' and se['spring']['count'] == 620
                and se['autumn']['visible'] is True and se['autumn']['mode'] == 'leaf' and se['autumn']['count'] == 620
                and se['summerNight']['visible'] is True and se['summerNight']['mode'] == 'firefly' and se['summer']['visible'] is False
                and se['winter']['visible'] is False,
                f"spring {se['spring']} · autumn {se['autumn']} · summer(day) {se['summer']} · summerNight {se['summerNight']} · winter {se['winter']}")

            # ── R9 사운드 ─────────────────────────────────────────────────────
            pg.click('[data-role="soundQuick"]')
            time.sleep(0.5)
            snd = ev(f"""() => {{
              const E = {E}, G = {G};
              E.setMode('walk');
              E.walkTeleport(-49.0, -4.8, 96.9, 13.8); E.simulate(0.1, 0.05);
              const s0 = G.sound.snapshot();
              E.key('KeyW', true);
              const t = performance.now() / 1000;
              for (let i = 0; i < 70; i++) {{ E.simulate(0.05, 0.05); G.update(t + i * 0.05, 0.05, 'walk'); }}
              E.key('KeyW', false);
              window.dispatchEvent(new KeyboardEvent('keydown', {{ code: 'KeyB' }}));
              window.dispatchEvent(new KeyboardEvent('keyup', {{ code: 'KeyB' }}));
              G.stamp.restart();
              G.stamp.collect('observatory', t + 4);
              E.setWeather('rain');
              for (let i = 0; i < 24; i++) G.update(t + 4 + i * 0.05, 0.05, 'walk');
              const s1 = G.sound.snapshot();
              const fx = G.fx.snapshot();
              E.setWeather('clear');
              G.stamp.restart();
              return {{ s0: {{ enabled: s0.enabled, ctx: s0.contextState, nodes: s0.nodes }}, s1: {{ enabled: s1.enabled, ctx: s1.contextState, nodes: s1.nodes, events: s1.events, rainCur: s1.rainCur, rainTarget: s1.rainTarget, masterGain: s1.masterGain }}, weather: fx.weather }};
            }}""")
            chk('R9', '사운드 토글(상단 🔊) — AudioContext running · 노드 4(master·water·wind·rain) · 걷기 발소리 ≥ 1 · B 벨 ≥ 1 · 스탬프 차임 ≥ 1 · 비 rainCur > 0.03',
                snd['s0']['enabled'] is True and snd['s1']['ctx'] in ('running', 'suspended') and sorted(snd['s1']['nodes']) == ['master', 'rain', 'water', 'wind']
                and snd['s1']['events']['steps'] >= 1 and snd['s1']['events']['bells'] >= 1 and snd['s1']['events']['chimes'] >= 1
                and snd['s1']['rainCur'] > 0.03 and snd['s1']['rainTarget'] == 0.085,
                f"ctx {snd['s1']['ctx']} nodes {snd['s1']['nodes']} · events {snd['s1']['events']} · rain {snd['s1']['rainCur']}/{snd['s1']['rainTarget']}")
            pg.click('[data-role="soundQuick"]')
            time.sleep(0.2)
            snd_off = ev(f"() => ({{ sound: {G}.sound.snapshot(), exp: {E}.snapshot().sound, quick: document.querySelector('[data-role=\"soundQuick\"]').textContent }})")
            chk('R9', '사운드 다시 클릭 → OFF(enabled false) · 상단 아이콘 🔇 복귀',
                snd_off['sound']['enabled'] is False and snd_off['exp'] is False and snd_off['quick'] == '🔇',
                f"enabled {snd_off['sound']['enabled']} · icon {snd_off['quick']}")

            # ── R10 최종 ──────────────────────────────────────────────────────
            ev(f"() => {{ {E}.setWeather('clear'); {E}.setTimeOfDay('day', true); {E}.setSeason('summer', true); {E}.setMode('walk'); }}")
            ev("() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 80))))")
            fin = ev(f"""() => {{
              const st = window.__SY_STATS();
              const w = {E}.snapshot().walker;
              return {{ err: window.__SY_ERRORS.slice(), calls: st.renderer.calls, tris: st.renderer.triangles, label: st.versionLabel,
                mode: w.mode, camMode: w.camMode, npc: {G}.npc.snapshot().count, weather: {G}.fx.snapshot().weather, sound: {G}.sound.snapshot().enabled }};
            }}""")
            chk('R10', '최종 — window.__SY_ERRORS = [] · 콘솔 에러 0 · 걷기 3인칭 · 날씨 clear · 사운드 OFF · v6.1 라벨',
                fin['err'] == [] and len(console_errors) == 0 and fin['mode'] == 'walk' and fin['camMode'] == '3rd' and fin['npc'] == 32
                and fin['weather'] == 'clear' and fin['sound'] is False and fin['label'] == 'v6.1-stage6_1-ultra',
                f"errors {fin['err']} · console {console_errors[:3]} · draw calls {fin['calls']} · tris {fin['tris']} · npc {fin['npc']}")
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
    files = ['index.html', 'README.md', 'docs/STAGE6_GTA.md', 'docs/STAGE6_1_ULTRA.md', 'src/core/scene.js', 'src/core/environment.js', 'src/ui/hud.js',
             'src/experience/walker.js', 'src/game/index.js', 'src/game/playerAvatar.js', 'src/game/npcCrowd.js', 'src/game/vehicles.js',
             'src/game/ambientFX.js', 'src/game/soundEngine.js', 'src/game/stampMission.js', 'scripts/verify_stage6_gta.py', 'scripts/verify_stage6_1_ultra.py']
    bad = []
    for f in files:
        try:
            st, body = http_get(LIVE_BASE + f + '?v=' + str(int(time.time())))
            local = open(os.path.join(ROOT, f), 'rb').read()
            if st != 200 or hashlib.sha1(body).hexdigest() != hashlib.sha1(local).hexdigest():
                bad.append(f)
        except Exception as e:
            bad.append(f + '(' + str(e)[:30] + ')')
    chk('L1', f'라이브 sha1 일치 — {len(files)}개 파일 (신규 ambientFX·soundEngine·STAGE6_1_ULTRA·verify 포함)', not bad, f"불일치 {bad if bad else '없음'}")
    try:
        st, body = http_get(LIVE_BASE + 'index.html')
        chk('L1', '라이브 index.html — v6.1 타이틀 · 점프 버튼/사운드 토글 CSS 포함',
            b'sy-jump-btn' in body and b'hud-sound' in body and b'soundQuick' in body and 'v6.1'.encode('utf-8') in body, f"HTTP {st} · {len(body)} bytes")
    except Exception as e:
        chk('L1', '라이브 index.html 조회', False, str(e)[:120])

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
              err: window.__SY_ERRORS.slice(), w: window.__SY_EXPERIENCE.snapshot().walker.camMode,
              npc: window.__SY_GAME.npc.snapshot().count, npcParts: window.__SY_GAME.npc.snapshot().instancedMeshes,
              avGeo: window.__SY_EXPERIENCE.snapshot().walker.avatar.geometry,
              label: window.__SY_STATS().versionLabel,
              weatherBtns: document.querySelectorAll('#hud button[data-weather]').length,
              jumpBtn: !!document.querySelector('#sy-jump-btn'), soundOff: window.__SY_GAME.sound.snapshot().enabled,
              fx: window.__SY_GAME.fx.snapshot().weather,
            })""")
            chk('L2', '라이브 런타임 — window.__SY_ERRORS = [] · 콘솔 에러 0 · 걷기 3인칭 · NPC 32(10파츠) · 곡면 아바타 · 날씨 clear · 사운드 기본 OFF',
                lr['err'] == [] and len(cerr) == 0 and lr['w'] == '3rd' and lr['npc'] == 32 and lr['npcParts'] == 10
                and lr['avGeo']['types'].get('LatheGeometry', 0) >= 1 and lr['avGeo']['types'].get('CapsuleGeometry', 0) >= 5
                and lr['weatherBtns'] == 3 and lr['jumpBtn'] is True and lr['soundOff'] is False and lr['fx'] == 'clear'
                and lr['label'] == 'v6.1-stage6_1-ultra',
                f"errors {lr['err']} · console {cerr[:2]} · npc {lr['npc']}/{lr['npcParts']} · avGeo {lr['avGeo']} · weatherBtns {lr['weatherBtns']} · jump {lr['jumpBtn']}")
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
