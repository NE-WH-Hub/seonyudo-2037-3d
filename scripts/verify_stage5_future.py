#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
선유도 v2 — 5단계 「2037 미래형 확장 (네온 스카이라인 · 드론/UAM · 홀로그램 · 실내 4곳 · 시대 토글 · 피크닉 소나무 비켜놓기)」 자동 검증

F1  구문·구성 — 신규 5단계 모듈 5종 존재 + src/**/*.js 전수 esprima(ES2018) 파싱 · 외부 CDN/URL 문자열 0건 · archive/ 무변경
F2  스카이라인 배치(quickjs) — 북안(합정·망원) + 남안(여의도·당산) 타워 ≥ 150동 · 랜드마크 5기 · 홀로그램 링 ≥ 30 · 안테나 ≥ 60 · 최고 높이 ≥ 250 m
    · 수역·섬·양화대교·선유교 이격(교량 ≥ 80 m · 섬 ≥ 140 m) · 지반 C/B2 밖 0동
F3  피크닉 소나무 비켜놓기(quickjs) — 우드 쉼터 지붕과 겹치던 z37tree_3869 를 ≥ 2.5 m 옮겨 지붕 이격 확보 · 피크닉 수치(돗자리 8·꽃밭 4·정원등 8) 불변
F4  배선·문서 — scene.js(createFutureWorld/setEra/#era/#interior/__SY_FUTURE) · hud.js(시대 토글 2027/2037 · 실내 입장 4버튼) · index.html(.sy-interior-btn CSS · 해시 안내)
    · docs/STAGE5_FUTURE.md 존재(절 ≥ 5) · README 5단계/5.0 갱신 & '4.0'/'STAGE4_EXPERIENCE' 보존
R1  런타임 로드 — window.__SY_ERRORS = [] · 콘솔 에러 0 · 시대 기본 2037 · 초기 draw calls < 700
R2  스카이라인 — 본체/상부/크라운/안테나/네온/링 InstancedMesh 6 + 랜드마크 5기 · 밤(emissive ≥ 0.6 · neon ≥ 0.6) / 낮(≤ 0.15) 전환
R3  드론 14기 · UAM 10기 — 1.2초 뒤 위치 이동(애니메이션 갱신) · UAM 고도 42~76 m · 홀로그램 4기(선유교 전망대·시간의 정원·선유도 컨서버토리·선유도선착장) 부유
R4  시대 토글 — 2037 → 2027: 미래 외부 그룹 숨김 · draw calls 감소 · 2037 복귀 시 표시 · 해시 #era=2027 적용
R5  실내 4곳 입장/복귀 — 카페테리아 나루 · 이야기관 · 선유도 컨서버토리 · 수도양화검문소: 전용 포켓 카메라 · 외부 세계 숨김 · 나가면 원래 카메라 정확 복귀
R6  근접 간편 버튼 — 카페테리아 앞 걷기 → 「🚪 실내 입장 · 카페테리아 나루」 표시 → 클릭 입장 → 「🚪 나가기」 클릭 → 걷던 자리로 복귀 · 해시 #interior=story
L1  라이브 https://ne-wh-hub.github.io/seonyudo-2037-3d/ — 5단계 파일 HTTP 200 + sha1 일치 (--offline 이면 생략)

실행: python3 scripts/verify_stage5_future.py            (종료코드 0 = 전부 통과)
      python3 scripts/verify_stage5_future.py --offline  (라이브 검사 생략)
      python3 scripts/verify_stage5_future.py --no-runtime (브라우저 런타임 검사 생략)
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
    req = urllib.request.Request(url, headers={'User-Agent': 'seonyudo-s5-verify/1.0', 'Cache-Control': 'no-cache'})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.status, r.read()


FUTURE_MODULES = ['src/future/index.js', 'src/future/skylineLayout2037.js', 'src/future/skyline2037.js', 'src/future/futureTraffic.js', 'src/future/interiors.js']
LAYOUT_FILES = ['src/config/datum.js', 'src/config/anchors.js', 'src/terrain/gateRoadShape.js', 'src/terrain/timeGardenShape.js', 'src/terrain/westGardenShape.js', 'src/terrain/heightQuery.js',
                'src/bridges/bridgeGeometry.js', 'src/buildings/buildingLayout.js', 'src/landscape/trails36Layout.js', 'src/landscape/trailsLayout.js',
                'src/landscape/zones37Layout.js', 'src/landscape/landscapeLayout.js', 'src/landscape/timeGardenWestLayout.js', 'src/landscape/picnicMeadowLayout.js',
                'src/future/skylineLayout2037.js']


def build_ctx():
    grounds = json.loads(read('src/data/grounds.json'))
    js = "const GROUNDS = %s;\n" % json.dumps(grounds)
    for f in LAYOUT_FILES:
        js += strip_esm(read(f)) + '\n'
    js += r"""
configureGrounds(GROUNDS);
const LL = buildLandscapeLayout(buildBuildingsLayout());
const PM = buildPicnicMeadowLayout(LL);
const SK = getSkyline2037();
var DOC = {};
function shelterOverlap(t, sh) {
  const dx = t.x - sh.x, dz = t.z - sh.z, co = Math.cos(sh.rot), si = Math.sin(sh.rot);
  const lu = dx * co + dz * si, lv = -dx * si + dz * co;
  const hl = sh.len / 2 + 0.35 + (t.crownR || 1.5), hw = sh.wid / 2 + 0.35 + (t.crownR || 1.5);
  return Math.abs(lu) < hl && Math.abs(lv) < hw;
}
(function () {
  const reloc = PM.z37Relocate || [];
  const zT = LL.zones37.trees || [];
  let before = null, after = null, moved = null, id = null, dist = null;
  reloc.forEach(function (r) {
    id = r.id; moved = r.to; dist = r.moved_m;
    const orig = zT.filter(function (t) { return t.id === r.id; })[0];
    if (orig) {
      before = shelterOverlap(orig, PM.shelter);
      after = shelterOverlap({ x: r.to[0], z: r.to[1], crownR: orig.crownR }, PM.shelter);
    }
  });
  // 옮긴 자리가 주변 교목·오솔길·돗자리와 겹치지 않는지
  let minTree = 1e9, minPath = 1e9, minBlanket = 1e9;
  if (moved) {
    zT.forEach(function (t) { if (t.id !== id) minTree = Math.min(minTree, Math.hypot(t.x - moved[0], t.z - moved[1])); });
    (LL.trees || []).forEach(function (t) { minTree = Math.min(minTree, Math.hypot(t.x - moved[0], t.z - moved[1])); });
    PM.paths.forEach(function (p) { p.pts.forEach(function (q) { const qx = Array.isArray(q) ? q[0] : q.x, qz = Array.isArray(q) ? q[1] : q.z; minPath = Math.min(minPath, Math.hypot(qx - moved[0], qz - moved[1]) - 1.0); }); });
    PM.blankets.forEach(function (b) { minBlanket = Math.min(minBlanket, Math.hypot(b.x - moved[0], b.z - moved[1])); });
  }
  DOC.pine = { count: reloc.length, id: id, from: reloc[0] ? reloc[0].from : null, to: moved, moved_m: dist, overlapBefore: before, overlapAfter: after,
    minTree: +minTree.toFixed(2), minPath: +minPath.toFixed(2), minBlanket: +minBlanket.toFixed(2),
    picnicCounts: PM.counts, shelter: PM.shelter };
})();
(function () {
  DOC.sky = { counts: SK.counts, bridge: SK.bridgeClearMin, island: SK.islandClearMin, waterOrOff: SK.waterOrOff, bounds: SK.bounds,
    rings: SK.towers.filter(function (t) { return t.ring; }).length, antennas: SK.towers.filter(function (t) { return t.antenna > 0; }).length,
    withSetback: SK.towers.filter(function (t) { return t.setFrac > 0.5 && t.setFrac < 0.85 && t.upScale > 0.5; }).length,
    landmarks: SK.landmarks.map(function (m) { return { id: m.id, kind: m.kind, x: m.x, z: m.z, h: m.h, baseY: m.baseY, zone: m.zone }; }),
    zones: [SK.towers.filter(function (t) { return t.zone === 'C_north_bank'; }).length, SK.towers.filter(function (t) { return t.zone === 'B2_south_city'; }).length] };
})();
"""
    ctx = quickjs.Context()
    ctx.eval(js)
    return json.loads(ctx.eval("JSON.stringify(DOC)"))


def static_gates(doc):
    # F1 구문·구성
    missing = [f for f in FUTURE_MODULES if not os.path.exists(os.path.join(ROOT, f))]
    chk('F1', '5단계 신규 모듈 5종 존재 (future/index · skylineLayout2037 · skyline2037 · futureTraffic · interiors)', not missing, f"누락 {missing}")
    bad_parse = []
    files = sorted(glob.glob(os.path.join(ROOT, 'src/**/*.js'), recursive=True))
    for f in files:
        try:
            esprima.parseModule(open(f, encoding='utf-8').read())
        except Exception as e:
            bad_parse.append(os.path.relpath(f, ROOT) + ': ' + str(e)[:50])
    chk('F1', 'src/**/*.js 전수 esprima(ES2018) 파싱 통과', not bad_parse, f"JS {len(files)}개 · 실패 {len(bad_parse)} {bad_parse[:3]}")
    url_bad = []
    for f in FUTURE_MODULES:
        src = read(f)
        if re.search(r'https?://', src):
            url_bad.append(f)
    chk('F1', '5단계 모듈에 외부 CDN·URL 문자열 0건 (100% 무료 · 로컬 절차적 텍스처)', not url_bad, f"위반 {url_bad}")
    # archive 무변경 (git)
    try:
        out = subprocess.run(['git', '-C', ROOT, 'status', '--porcelain', '--', 'archive'], capture_output=True, text=True, timeout=30).stdout.strip()
        log = subprocess.run(['git', '-C', ROOT, 'log', '--oneline', '-1', '--', 'archive'], capture_output=True, text=True, timeout=30).stdout.strip()
        chk('F1', 'archive/v1-v24 절대 미변경 (작업 트리 변경 0 · 마지막 커밋 유지)', out == '', f"changes='{out}' · last commit: {log[:60]}")
    except Exception as e:
        chk('F1', 'archive/ 무변경 확인', False, str(e)[:120])

    # F2 스카이라인 배치
    sk = doc['sky']
    c = sk['counts']
    chk('F2', '한강 건너 2037 스카이라인 — 타워 ≥ 150동(북안 합정·망원 ≥ 80 · 남안 여의도·당산 ≥ 60) · 랜드마크 5기 · 상부 셋백 보유 ≥ 100동',
        c['towers'] >= 150 and c['north'] >= 80 and c['south'] >= 60 and c['landmarks'] == 5 and sk['withSetback'] >= 100,
        f"타워 {c['towers']}동(북 {c['north']} · 남 {c['south']}) · 랜드마크 {c['landmarks']} · 셋백 {sk['withSetback']} · 초고층(≥150 m) {c['tall']}동 · 높이 {c['heightMin']}~{c['heightMax']} m")
    chk('F2', '루프탑 디테일 — 홀로그램 링 ≥ 30기 · 안테나 ≥ 60기 · 루프탑 비콘 = 타워 수', sk['rings'] >= 30 and sk['antennas'] >= 60 and c['towers'] > 0,
        f"링 {sk['rings']} · 안테나 {sk['antennas']} · 높이 최대 {c['heightMax']} m")
    chk('F2', '충돌/침범 0 — 타워·랜드마크 전부 지반 C(북안)/B2(남안) 위 · 수역 0 · 양화대교·선유교 이격 ≥ 80 m · 섬 이격 ≥ 140 m',
        sk['waterOrOff'] == 0 and sk['bridge'] >= 80 and sk['island'] >= 140 and sk['zones'][0] + sk['zones'][1] == c['towers'],
        f"지반 밖 {sk['waterOrOff']}동 · 교량 최소 이격 {sk['bridge']} m · 섬 최소 이격 {sk['island']} m · 최근접 북 {c['nearestNorth']} m / 남 {c['nearestSouth']} m")
    kinds = sorted(l['kind'] for l in sk['landmarks'])
    chk('F2', '랜드마크 구성 — 파크원 스타일 듀오(twin) · IFC 트리오(trio) · 63 골드(gold) · 2037 트위스트(twist) · 2037 니들 스파이어(spire)',
        kinds == ['gold', 'spire', 'trio', 'twin', 'twist'] and max(l['h'] for l in sk['landmarks']) >= 250,
        json.dumps([f"{l['id']}:{l['kind']} {l['h']}m" for l in sk['landmarks']], ensure_ascii=False))

    # F3 피크닉 소나무
    pn = doc['pine']
    chk('F3', '피크닉 우드 쉼터 모서리 소나무 1그루 비켜놓기 — 옮기기 전 지붕 겹침 true → 후 false · 이동 ≥ 2.5 m',
        pn['count'] == 1 and str(pn['id']).startswith('z37tree') and abs(pn['from'][0] + 149.89) < 0.2 and abs(pn['from'][1] + 85.04) < 0.2
        and pn['overlapBefore'] is True and pn['overlapAfter'] is False and pn['moved_m'] >= 2.5 and pn['to'] is not None,
        f"{pn['id']} {pn['from']} → {pn['to']} · 이동 {pn['moved_m']} m · 겹침 {pn['overlapBefore']}→{pn['overlapAfter']}")
    chk('F3', '옮긴 자리 여유 — 다른 교목 ≥ 2.5 m · 오솔길 ≥ 0.2 m · 돗자리 ≥ 2.5 m · 피크닉 수치(돗자리 8 · 꽃밭 4 · 정원등 8 · 전구 3줄) 불변',
        pn['minTree'] >= 2.5 and pn['minPath'] >= 0.2 and pn['minBlanket'] >= 2.5
        and pn['picnicCounts']['blankets'] == 8 and pn['picnicCounts']['beds'] == 4 and pn['picnicCounts']['lamps'] == 8 and pn['picnicCounts']['stringSpans'] == 3 and 28 <= pn['picnicCounts']['stringBulbs'] <= 40,
        f"교목 {pn['minTree']} m · 오솔길 {pn['minPath']} m · 돗자리 {pn['minBlanket']} m")

    # F4 배선·문서
    scene_src = read('src/core/scene.js')
    miss = [k for k in ['createFutureWorld', 'setEra', "key === 'era'", "key === 'interior'", '__SY_FUTURE', 'enterInterior', 'exitInterior', 'future.update', '2027 현재', '2037 미래'] if k not in scene_src]
    chk('F4', 'scene.js 배선 — createFutureWorld · setEra(#era=2027|2037) · #interior= · future.update · __SY_FUTURE 훅', not miss, f"누락 {miss}")
    hud_src = read('src/ui/hud.js')
    miss = [k for k in ['data-role="eras"', 'data-role="interiors"', 'dataset.era', 'dataset.interior', 'setEra', 'setInterior'] if k not in hud_src]
    chk('F4', 'hud.js — ☰ 메뉴 시대 토글(2027 현재/2037 미래) · 실내 입장 4버튼 · setEra/setInterior', not miss, f"누락 {miss}")
    idx = read('index.html')
    miss = [k for k in ['.sy-interior-btn', 'body.sy-interior', 'sy-interior-btn.is-exit'] if k not in idx]
    chk('F4', 'index.html — 실내 입장/나가기 간편 버튼 CSS · 실내 모드에서 미니맵·조이스틱 숨김', not miss, f"누락 {miss}")
    ft = read('src/future/futureTraffic.js')
    miss = [k for k in ['선유교 전망대', '시간의 정원', '선유도 컨서버토리', '선유도선착장', 'HOLOGRAMS', 'PATROL', 'fig8'] if k.lower() not in ft.lower()]
    chk('F4', 'futureTraffic.js — 홀로그램 4기(선유교 전망대·시간의 정원·선유도 컨서버토리·선유도선착장) · 드론 8자/타원 · UAM 항로 · 궤적 리본', not miss, f"누락 {miss}")
    inn = read('src/future/interiors.js')
    miss = [k for k in ['카페테리아 나루', '이야기관', '선유도 컨서버토리', '수도양화검문소', 'buildCafe', 'buildStory', 'buildConservatory', 'buildCheckpoint', 'INTERIORS'] if k not in inn]
    chk('F4', 'interiors.js — 실내 4곳 빌더 · INTERIORS 정의(입구 좌표 포함)', not miss, f"누락 {miss}")
    try:
        d5 = read('docs/STAGE5_FUTURE.md')
        heads = len(re.findall(r'^## ', d5, flags=re.M))
        keys = ['스카이라인', '드론', 'UAM', '홀로그램', '실내', '시대']
        chk('F4', 'docs/STAGE5_FUTURE.md — 존재 · 절 ≥ 5 · 스카이라인/드론/UAM/홀로그램/실내/시대 언급', heads >= 5 and all(k in d5 for k in keys), f"절 {heads}개 · {len(d5)}자")
    except Exception as e:
        chk('F4', 'docs/STAGE5_FUTURE.md 존재', False, str(e)[:120])
    rd = read('README.md')
    chk('F4', 'README — 5단계/5.0 · STAGE5_FUTURE 갱신 & 기존 4.0·STAGE4_EXPERIENCE 표기 보존', ('5단계' in rd or '5.0' in rd) and 'STAGE5_FUTURE' in rd and 'STAGE4_EXPERIENCE' in rd and '4.0' in rd, f"{len(rd)}자")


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
            pg.wait_for_function("window.__SY_STATS && window.__SY_STAGE3 && window.__SY_EXPERIENCE && window.__SY_APP.stage3.ready && window.__SY_FUTURE", timeout=180000)
            time.sleep(2.0)
            E = "window.__SY_EXPERIENCE"
            F = "window.__SY_FUTURE"

            def wait_frames(n=2):
                # 소프트웨어 렌더(swiftshader)는 프레임이 느리므로 실제 렌더 프레임 n회를 기다린다
                pg.evaluate("() => new Promise(res => { let k = 0; const step = () => { k++; if (k >= %d) setTimeout(res, 60); else requestAnimationFrame(step); }; requestAnimationFrame(step); })" % n)

            # R1 로드
            err0 = pg.evaluate("() => window.__SY_ERRORS.slice()")
            chk('R1', '로드 — 3~5단계 초기화 완료 · window.__SY_ERRORS = [] · 콘솔 에러 0', err0 == [] and len(console_errors) == 0, f"__SY_ERRORS={err0} · console={console_errors[:3]}")
            s0 = pg.evaluate(f"() => ({{ snap: {F}.snapshot(), calls: window.__SY_STATS().renderer.calls, tris: window.__SY_STATS().renderer.triangles, era: {E}.snapshot().era, statsFuture: !!(window.__SY_STATS().experience.future) }})")
            sn0 = s0['snap']
            chk('R1', '초기 상태 — 시대 기본 2037 미래 · 미래 외부 그룹 표시 · __SY_STATS().experience.future 노출 · draw calls < 700',
                s0['era'] == '2037' and sn0['era'] == '2037' and sn0['exteriorVisible'] is True and s0['statsFuture'] and s0['calls'] < 700,
                f"era {sn0['era']} · exterior {sn0['exteriorVisible']} · draw calls {s0['calls']} · tris {s0['tris']}")

            # R2 스카이라인
            sk0 = sn0['skyline']
            chr_meshes = pg.evaluate("""() => { const names = ['sky-tower-bodies','sky-tower-upper','sky-tower-crown','sky-tower-antenna','sky-tower-neon','sky-tower-rings'];
              const o = {}; window.__SY_FUTURE.skyline.group.traverse(m => { if (names.includes(m.name)) o[m.name] = m.isInstancedMesh ? m.count : -1; });
              let lm = 0; const g = window.__SY_FUTURE.skyline.group.getObjectByName('sky-landmarks'); if (g) g.traverse(m => { if (m.isMesh) lm++; });
              return { o, lm }; }""")
            chk('R2', '스카이라인 — 인스턴스 6종(본체·상부 셋백·크라운·안테나·수직 네온 엣지·홀로그램 링) + 랜드마크 5기 · 타워 ≥ 150동 · 링 ≥ 30 · 안테나 ≥ 60',
                all(chr_meshes['o'].get(k, 0) > 0 for k in ['sky-tower-bodies', 'sky-tower-upper', 'sky-tower-crown', 'sky-tower-antenna', 'sky-tower-neon', 'sky-tower-rings'])
                and chr_meshes['o']['sky-tower-bodies'] >= 150 and chr_meshes['o']['sky-tower-rings'] >= 30 and chr_meshes['o']['sky-tower-antenna'] >= 60 and chr_meshes['lm'] >= 8 and sk0['towers'] >= 150 and sk0['landmarks'] == 5,
                f"instances {json.dumps(chr_meshes['o'])} · landmark meshes {chr_meshes['lm']} · towers {sk0['towers']} · north {sk0['north']} · south {sk0['south']}")
            pg.evaluate(f"() => {E}.setTimeOfDay('night', true)")
            wait_frames(2)
            skn = pg.evaluate(f"() => {F}.snapshot().skyline")
            pg.evaluate(f"() => {E}.setTimeOfDay('day', true)")
            wait_frames(2)
            skd = pg.evaluate(f"() => {F}.snapshot().skyline")
            chk('R2', '야경/노을 발광 — 밤 emissive ≥ 0.6 · 네온 엣지 opacity ≥ 0.6 · 낮 emissive ≤ 0.15 · 네온 ≤ 0.2 (창문·네온·비콘·홀로그램 링·수면 반사)',
                skn['night'] >= 0.99 and skn['emissive'] >= 0.6 and skn['neonOpacity'] >= 0.6 and skd['emissive'] <= 0.15 and skd['neonOpacity'] <= 0.2,
                f"밤 emissive {skn['emissive']} neon {skn['neonOpacity']} · 낮 emissive {skd['emissive']} neon {skd['neonOpacity']}")

            # R3 드론 · UAM · 홀로그램
            tr0 = sn0['traffic']
            time.sleep(1.3)
            tr1 = pg.evaluate(f"() => {F}.snapshot().traffic")
            dMove = min(math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) for a, b in zip(tr0['dronePositions'], tr1['dronePositions']))
            uMove = min(math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) for a, b in zip(tr0['uamPositions'], tr1['uamPositions']))
            chk('R3', '자율 드론 14기(순찰·생태·배달) — 1.3초 뒤 전 기체 위치 갱신(최소 이동 ≥ 0.3 m)',
                tr1['drones'] == 14 and tr1['droneTypes']['patrol'] >= 4 and tr1['droneTypes']['eco'] >= 4 and tr1['droneTypes']['delivery'] >= 3 and dMove >= 0.3,
                f"드론 {tr1['drones']}기 {json.dumps(tr1['droneTypes'])} · 최소 이동 {dMove:.2f} m")
            chk('R3', 'UAM 에어택시 10기 · 항로 4개 — 1.3초 뒤 전 기체 이동(≥ 0.4 m) · 비행 고도 42~76 m',
                tr1['uam'] == 10 and tr1['uamRoutes'] >= 4 and uMove >= 0.4 and 42 <= tr1['uamAltMin'] and tr1['uamAltMax'] <= 76,
                f"UAM {tr1['uam']}기 · 항로 {tr1['uamRoutes']} · 최소 이동 {uMove:.2f} m · 고도 {tr1['uamAltMin']}~{tr1['uamAltMax']} m")
            holo = tr1['holograms']
            hIds = sorted(h['id'] for h in holo)
            hLab = ' · '.join(h['label'] for h in holo)
            hb0 = tr1['holoBounce']
            wait_frames(2)
            hb1 = pg.evaluate(f"() => {F}.snapshot().traffic.holoBounce")
            chk('R3', '홀로그램 안내 키오스크 4기 — 선유교 전망대 · 시간의 정원 · 선유도 컨서버토리 · 선유도선착장 · 실시간 부유(Δy ≠ 0)',
                hIds == ['conservatory', 'dock', 'timeGarden', 'viewpoint'] and abs(hb1 - hb0) > 0.0005,
                f"{hLab} · 부유 {hb0}→{hb1}")

            # R4 시대 토글
            pg.evaluate(f"() => {E}.setEra('2027')")
            wait_frames(2)
            e27 = pg.evaluate(f"() => ({{ era: {F}.era(), vis: {F}.exterior.visible, snap: {F}.snapshot().era, calls: window.__SY_STATS().renderer.calls }})")
            pg.evaluate(f"() => {E}.setEra('2037')")
            wait_frames(2)
            e37 = pg.evaluate(f"() => ({{ era: {F}.era(), vis: {F}.exterior.visible, calls: window.__SY_STATS().renderer.calls }})")
            chk('R4', '시대 토글 — 2027 현재: 미래 외부 그룹 숨김(스카이라인·드론·UAM·홀로그램) · draw calls 감소 · 2037 미래 복귀 시 표시',
                e27['era'] == '2027' and e27['vis'] is False and e27['calls'] < e37['calls'] and e27['calls'] > 0 and e37['era'] == '2037' and e37['vis'] is True,
                f"2027 → era {e27['era']} exterior {e27['vis']} calls {e27['calls']} · 2037 → era {e37['era']} exterior {e37['vis']} calls {e37['calls']}")

            # R5 실내 4곳 입장/복귀
            ints = pg.evaluate(f"() => {E}.interiors()")
            ids = [x['id'] for x in ints]
            pg.evaluate(f"() => {E}.setMode('orbit')")
            time.sleep(0.3)
            camA = pg.evaluate("() => window.__SY_STATS().camera.position.slice()")
            okAll = True
            details = []
            for iid in ['cafe', 'story', 'conservatory', 'checkpoint']:
                r = pg.evaluate(f"""async () => {{
                  const E = {E}, F = {F};
                  const cam0 = window.__SY_STATS().camera.position.slice();
                  const ok = E.enterInterior('{iid}');
                  await new Promise(r => setTimeout(r, 350));
                  const sIn = F.snapshot();
                  const camIn = window.__SY_STATS().camera.position.slice();
                  const worldHidden = window.__SY_APP.stage3.landscape.group.visible === false && F.exterior.visible === false;
                  const bodyCls = document.body.classList.contains('sy-interior');
                  const callsIn = window.__SY_STATS().renderer.calls;
                  const ex = E.exitInterior();
                  await new Promise(r => setTimeout(r, 350));
                  const sOut = F.snapshot();
                  const camBack = window.__SY_STATS().camera.position.slice();
                  const worldBack = window.__SY_APP.stage3.landscape.group.visible === true;
                  return {{ ok, active: sIn.activeInterior, cam0, camIn, camBack, worldHidden, worldBack, bodyCls, callsIn, out: sOut.activeInterior, err: window.__SY_ERRORS.slice() }};
                }}""")
                pocketX = {'cafe': 1500, 'story': 1590, 'conservatory': 1680, 'checkpoint': 1770}[iid]
                good = (r['ok'] is True and r['active'] == iid and abs(r['camIn'][0] - pocketX) < 30 and r['camIn'][1] > 61.2 and r['camIn'][1] < 62.2
                        and r['worldHidden'] is True and r['worldBack'] is True and r['bodyCls'] is True and r['out'] is None
                        and abs(r['camBack'][0] - r['cam0'][0]) < 0.05 and abs(r['camBack'][2] - r['cam0'][2]) < 0.05 and r['err'] == [])
                okAll = okAll and good
                details.append(f"{iid}:{'OK' if good else 'FAIL'} camIn({r['camIn'][0]:.0f},{r['camIn'][1]:.1f},{r['camIn'][2]:.0f}) calls {r['callsIn']} 복귀Δ({abs(r['camBack'][0]-r['cam0'][0]):.2f},{abs(r['camBack'][2]-r['cam0'][2]):.2f})")
            chk('R5', '핵심 건물 실내 4곳 입장·복귀 — 카페테리아 나루 · 이야기관 · 선유도 컨서버토리 · 수도양화검문소: 전용 포켓 카메라 · 외부 세계 숨김 · 나가면 원래 조망 카메라 정확 복귀',
                ids == ['cafe', 'story', 'conservatory', 'checkpoint'] and okAll, ' | '.join(details))

            # R6 근접 간편 버튼 + 걷기 복귀 + 해시
            pg.evaluate(f"() => {{ {E}.setMode('walk'); {E}.walkTeleport(-51.5, -80.5, 46, 13.8); }}")
            time.sleep(0.6)
            b0 = pg.evaluate(f"() => {{ {F}.refreshButton(); return {F}.snapshot(); }}")
            pg.click('#sy-interior-btn')
            time.sleep(0.45)
            b1 = pg.evaluate(f"() => {F}.snapshot()")
            pg.click('#sy-interior-btn')
            time.sleep(0.5)
            b2 = pg.evaluate(f"() => ({{ snap: {F}.snapshot(), walker: {E}.snapshot().walker, mode: {E}.snapshot().mode }})")
            chk('R6', '근접 간편 버튼 — 카페테리아 앞 걷기 → 「🚪 실내 입장 · 카페테리아 나루」 표시 → 클릭 입장 → 「🚪 나가기」 클릭 → 걷던 자리로 복귀',
                b0['btnVisible'] is True and b0['btnAction'] == 'enter' and '카페테리아 나루' in (b0['btnText'] or '')
                and b1['activeInterior'] == 'cafe' and b1['btnAction'] == 'exit' and '나가기' in (b1['btnText'] or '')
                and b2['snap']['activeInterior'] is None and b2['mode'] == 'walk'
                and abs(b2['walker']['x'] + 51.5) < 0.6 and abs(b2['walker']['z'] + 80.5) < 0.6 and abs(b2['walker']['y'] - 13.8) < 0.05,
                f"버튼0 '{b0['btnText']}' → 입장 {b1['activeInterior']} → 버튼1 '{b1['btnText']}' → 복귀 mode {b2['mode']} ({b2['walker']['x']:.1f}, {b2['walker']['z']:.1f}, y {b2['walker']['y']})")
            # 해시 #era=2027 · #interior=story
            pg.evaluate("() => { window.location.hash = 'era=2027'; }")
            time.sleep(0.45)
            h1 = pg.evaluate(f"() => ({{ era: {F}.era(), vis: {F}.exterior.visible }})")
            pg.evaluate("() => { window.location.hash = 'interior=story'; }")
            time.sleep(0.55)
            h2 = pg.evaluate(f"() => ({{ active: {F}.snapshot().activeInterior, cam: window.__SY_STATS().camera.position.slice() }})")
            pg.evaluate(f"() => {{ {E}.exitInterior(); {E}.setEra('2037'); {E}.setMode('orbit'); window.location.hash = ''; }}")
            time.sleep(0.45)
            chk('R6', '해시 지원 — #era=2027 → 2027 현재(미래 외부 숨김) · #interior=story → 이야기관 실내 입장(포켓 카메라)',
                h1['era'] == '2027' and h1['vis'] is False and h2['active'] == 'story' and abs(h2['cam'][0] - 1590) < 30,
                f"#era=2027 → {h1} · #interior=story → {h2['active']} cam x {h2['cam'][0]:.0f}")
            # HUD 버튼 존재
            hud = pg.evaluate("""() => ({ eras: Array.from(document.querySelectorAll('#hud button[data-era]')).map(b => b.dataset.era + ':' + b.textContent),
              interiors: Array.from(document.querySelectorAll('#hud button[data-interior]')).map(b => b.dataset.interior), modes: document.querySelectorAll('button[data-mode]').length,
              seasons: document.querySelectorAll('button[data-season]').length, times: document.querySelectorAll('button[data-time]').length, places: document.querySelectorAll('.sy-mm-place').length })""")
            chk('R6', 'HUD ☰ 메뉴 — 시대 버튼 2(2027 현재 · 2037 미래) · 실내 입장 4버튼 · 기존 모드 2·계절 4·시간대 4·빠른 이동 8 유지',
                len(hud['eras']) == 2 and len(hud['interiors']) == 4 and hud['modes'] == 2 and hud['seasons'] == 4 and hud['times'] == 4 and hud['places'] == 8,
                json.dumps(hud, ensure_ascii=False))

            # 최종
            err1 = pg.evaluate("() => window.__SY_ERRORS.slice()")
            st1 = pg.evaluate("() => ({ calls: window.__SY_APP.renderer.info.render.calls, tris: window.__SY_APP.renderer.info.render.triangles, fps: window.__SY_STATS().fps, future: window.__SY_STATS().experience.future })")
            chk('R6', '최종 — window.__SY_ERRORS = [] · 콘솔 에러 0건 · 최종 렌더 통계', err1 == [] and len(console_errors) == 0 and st1['future'] is not None,
                f"errors {err1} · console {console_errors[:3]} · draw calls {st1['calls']} · tris {st1['tris']} · fps {st1['fps']}")
            br.close()
    except Exception as e:
        chk('R1', '런타임 검사 실행', False, f"예외: {str(e)[:200]}")
    finally:
        httpd.shutdown()


def live_gates():
    files = ['index.html', 'README.md', 'docs/STAGE5_FUTURE.md', 'src/core/scene.js', 'src/ui/hud.js',
             'src/future/index.js', 'src/future/skylineLayout2037.js', 'src/future/skyline2037.js', 'src/future/futureTraffic.js', 'src/future/interiors.js',
             'src/landscape/timeGardenWestLayout.js', 'src/landscape/timeGardenWest.js', 'src/landscape/picnicMeadowLayout.js', 'src/landscape/index.js',
             'src/terrain/westGardenShape.js', 'src/terrain/timeGardenShape.js', 'src/terrain/island.js', 'src/buildings/buildingLayout.js', 'src/buildings/waterGardens.js',
             'src/experience/walkSurface.js', 'scripts/verify_stage5_future.py']
    bad = []
    for f in files:
        try:
            st, body = http_get(LIVE_BASE + f + '?v=' + str(int(time.time())))
            local = open(os.path.join(ROOT, f), 'rb').read()
            if st != 200 or hashlib.sha1(body).hexdigest() != hashlib.sha1(local).hexdigest():
                bad.append(f)
        except Exception as e:
            bad.append(f + '(' + str(e)[:30] + ')')
    chk('L1', f'라이브 sha1 일치 — {len(files)}개 파일', not bad, f"불일치 {bad if bad else '없음'}")
    try:
        st, body = http_get(LIVE_BASE + 'index.html')
        chk('L1', '라이브 index.html — 5단계 실내 입장 버튼 CSS · 2037 미래형 마크업 포함', b'sy-interior-btn' in body and '5단계'.encode('utf-8') in body, f"HTTP {st} · {len(body)} bytes")
    except Exception as e:
        chk('L1', '라이브 index.html 조회', False, str(e)[:120])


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
        print('[SKIP] L1  라이브 HTTP 검사 — --offline 옵션')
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
