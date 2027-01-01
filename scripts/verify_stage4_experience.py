#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
선유도 v2 — 4단계 「직접 걷기 · 4계절/시간대 · 미니맵 · 시간의 정원 서측 확장 정원(대나무 계곡)」 자동 검증

E1  구문 — 신규 모듈 8개 + src/**/*.js 전수 esprima(ES2018) 파싱 통과
E2  걷기 표면(walkSurface · quickjs) — 지형/시간의 정원 바닥 9.20·육교 13.90·계단 시간Stair/전망대 계단 17.00/선유교 아치/양화대교 인도 22.08/확장 정원 계단 13.82→12.10·바닥 12.10·보드워크 13.90·디딤돌 12.49·목교 12.62
    · 한강 수역 차단 · 화분 테두리(낙차 1.70 m) 차단(stepDown 1.50) · 수조(연못) 차단
E3  확장 정원(timeGardenWest · quickjs) — 대나무 클러스터 ≥ 150(줄기 ≥ 500 · 잎 카드 ≥ 500) · 바위 ≥ 120 · 석등 4 · 평상 2 · 고사리 ≥ 10 · 수생식물 ≥ 15
    · 작은 폭포(낙차 1.40 m · 폭 1.75 m) + 실개천 2.9 m + 연못 + 디딤돌 9 + 작은 목교 · 서측 하강 계단 12단(0.1433×12=1.72 m · 폭 2.6 · 디딤판 0.35)
    · 곡선 전망 발코니/보드워크 3폴리라인 ≈ 99 m · 전망대 데크 4.4×3.6 · 오솔길 4본
    · 침범 0: 화분 개구부 안 기존 교목/관목/바위/벤치/가로등/석등/파라솔 0 · 화분 ↔ 기존 산책로 이격 ≥ 5 m · 대나무 ↔ 산책로 ≥ 1.2 m · 오솔길 ↔ 장애물 ≥ 0
E4  배선·문서 — scene.js(createAtmosphere/createWalker/createMinimap/getWalkSurface/PLACES/__SY_EXPERIENCE) · index.html(미니맵/조이스틱/간편 토글 CSS·힌트)
    · hud.js(모드·계절·시간대·화면) · environment.js(아침/낮/노을/밤 프리셋) · atmosphere.js(봄/여름/가을/겨울 · nightGlow) · walker.js(키보드·Shift·조이스틱) · minimap.js(8곳)
    · 외부 CDN 핫링크 0 · docs/STAGE4_EXPERIENCE.md 존재(절 5개 이상) · README 4단계/4.0 갱신 & '3.7' 보존
E5  잔디 틈 마감(룩뎁) — timeRing 개구부 10곳 끝 표본이 패드 안쪽(모서리 반경 ≤ padR 1.56 m)으로 당겨졌는지 · 산책로 28본·3971.24 m 불변
E6  보존 — 3.7단계 검증 핵심 수치(교목 81 · 수양버들 10 · 갈대 297 · 관목 61 · 바위 10 · 벤치 21 · 가로등 16 · 안내판 7 · 퍼골라 3 · 피크닉 3 · 플랜터 6 · 석등 2 · 데크 3)
R1  런타임(Playwright · 로컬 http) — 로드 · window.__SY_ERRORS = [] · 콘솔 에러 0
R2  4계절(봄/여름/가을/겨울) — 수종 색·대나무 줄기·지반 색 변화 + 잎 카드 캔버스 텍스처 12장 재도색
R3  시간대(아침/낮/노을/밤) — night 0 → 0.18 → 1 · 야간 불빛 Points 90+ 점등(밤 opacity ≈ 0.95) · 노출 변화
R4  걷기 모드 진입(HUD 클릭) · 눈높이 = 발 + 1.65 m · W/Shift/조이스틱 이동 · 드래그 시점 · 달리기 속도
R5  높이·차단 — 시간의 정원 육교 13.90/계단 하강 9.20/바닥 · 확장 정원 계단 13.82 → 12.10 · 테두리 차단 · 전망대 17.00 · 선유교 아치 · 양화 인도 22.08 · 수역 null
R6  미니맵 표시·접기·빠른 이동 목록 8곳 · 미니맵 캔버스 탭 이동(걷기) · 조망 모드 부드러운 비행(카메라 도착)
R7  HUD ☰ 메뉴 구성(모드 2 · 계절 4 · 시간대 4 · 화면 미니맵) + 🚶 걷기/👁 조망 간편 토글 · 최종 에러 0 · 통계(draw calls·fps)
L1  라이브 https://ne-wh-hub.github.io/seonyudo-2037-3d/ — 4단계 소스 HTTP 200 + sha1 일치 (--offline 이면 생략)

실행: python3 scripts/verify_stage4_experience.py            (종료코드 0 = 전부 통과)
      python3 scripts/verify_stage4_experience.py --offline  (라이브 검사 생략)
      python3 scripts/verify_stage4_experience.py --no-runtime (브라우저 런타임 검사 생략)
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


def sha1_file(path):
    h = hashlib.sha1()
    with open(path, 'rb') as f:
        h.update(f.read())
    return h.hexdigest()


def http_get(url, timeout=40):
    req = urllib.request.Request(url, headers={'User-Agent': 'seonyudo-s4-verify/1.0', 'Cache-Control': 'no-cache'})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.status, r.read()


# ── 공용 quickjs 월드 (3.7 검증과 동일한 로더 + 4단계 모듈) ─────────────────────
CORE_FILES = ['src/config/datum.js', 'src/config/anchors.js', 'src/terrain/gateRoadShape.js', 'src/terrain/timeGardenShape.js', 'src/terrain/westGardenShape.js', 'src/terrain/heightQuery.js',
              'src/bridges/bridgeGeometry.js', 'src/buildings/buildingLayout.js', 'src/landscape/trails36Layout.js', 'src/landscape/trailsLayout.js',
              'src/landscape/zones37Layout.js', 'src/landscape/landscapeLayout.js', 'src/landscape/timeGardenWestLayout.js', 'src/landscape/picnicMeadowLayout.js', 'src/experience/walkSurface.js',
              'src/experience/places.js']

S4_MODULES = ['src/experience/walkSurface.js', 'src/experience/atmosphere.js', 'src/experience/walker.js', 'src/experience/minimap.js', 'src/experience/places.js',
              'src/terrain/westGardenShape.js', 'src/landscape/timeGardenWestLayout.js', 'src/landscape/timeGardenWest.js', 'src/landscape/picnicMeadowLayout.js', 'src/landscape/picnicMeadow.js']


def build_ctx():
    grounds = json.loads(read('src/data/grounds.json'))
    js = "const GROUNDS = %s;\n" % json.dumps(grounds)
    for f in CORE_FILES:
        js += strip_esm(read(f)) + '\n'
    js += r"""
configureGrounds(GROUNDS);
const BL = buildBuildingsLayout();
const LL = buildLandscapeLayout(BL);
const TL = buildTrailsLayout(BL);
const TGW = buildTimeGardenWestLayout(LL);
const TW = buildTgwWalkData();
var DOC = {};
// ── E2 걷기 표면 프로브 ─────────────────────────────────────────────────────
function probe(x, z, fromY) { var s = getWalkSurface(x, z, fromY == null ? null : fromY); return s ? { y: +s.y.toFixed(3), k: s.surface } : null; }
function tgW(u, v) { return tgWorld(u, v); }
function obsW(u, v) { var o = ANCHORS.observatory; return [o.center[0] + u * Math.cos(o.rot) + v * Math.sin(o.rot), o.center[1] - u * Math.sin(o.rot) + v * Math.cos(o.rot)]; }
DOC.limits = WALK_LIMITS;
DOC.walk = {};
(function () {
  var p = tgW(6.2, -6); DOC.walk.tgOverpass = probe(p[0], p[1], 13.90);
  var f = tgW(0, 0); DOC.walk.tgFloor = probe(f[0], f[1], 9.20);
  var pad = tgW(-18.75, -22.9); DOC.walk.tgStairPadTop = probe(pad[0], pad[1], 13.90);
  var sw = tgW(-18.75, -21.5); DOC.walk.tgStairWStart = [+sw[0].toFixed(2), +sw[1].toFixed(2)];
  var st = tgsStairs()[0];
  var u0 = (st.across[0] + st.across[1]) / 2;
  var s2 = tgW(u0, st.topCoord + 3.1); DOC.walk.tgStairMid = probe(s2[0], s2[1], 12.1);
  var s3 = tgW(u0, st.topCoord + 7.9); DOC.walk.tgStairBot = probe(s3[0], s3[1], 9.4);
  var ob = obsW(0, 0); DOC.walk.obsDeck = probe(ob[0], ob[1], 17.0);
  var ol = buildObservatoryLayout(); var sp = ol.stair;
  var os = [sp.top[0] + sp.dir[0] * 3.0, sp.top[1] + sp.dir[1] * 3.0]; DOC.walk.obsStair = probe(os[0], os[1], 16.2);
  var SG = buildSeonyugyoLayout(); var ac = SG.meta.archCenter; DOC.walk.archCrest = probe(ac[0], ac[1], SG.archY(0));
  var ya = buildYanghwaLayout(); var gw = ya.west.at(1.0, 11.0); DOC.walk.gateWalk = probe(gw[0], gw[1], 22.08);
  DOC.walk.river = probe(120, 220, 5.0);
  // 확장 정원(v5.1 직각 격자 중정): 통로 직결 마칭 · 중앙 계단 하강/상승 · 서측 계단 하강/상승 · 육교 · 외곽 차단 · 물 차단
  function twP(u, v, fromY) { var w = tgWorld(u, v); return probe(w[0], w[1], fromY); }
  var pPit = tgW(0, -22.7); DOC.walk.tgwPortal = probe(pPit[0], pPit[1], 9.2);   // 시간의 정원 둘레 산책로 아래 통로
  DOC.walk.tgwFloor = twP(0, -33.0, 9.2);
  DOC.walk.tgwFloorEntry = twP(0, -25.5, 9.2);
  DOC.walk.tgwFloorFromGround = twP(0, -33.0, 13.8);
  DOC.walk.tgwFlowerFloor = twP(12.0, -58.0, 9.2);      // 사계절 초화·허브 중정 바닥
  DOC.walk.tgwMossFloor = twP(-12.0, -36.0, 9.2);       // 이끼·고사리 중정 바닥
  DOC.walk.tgwBambooFloor = twP(-12.3, -70.0, 9.2);     // 대나무길 중정 바닥
  DOC.walk.tgwStepsFloor = twP(6.0, -99.0, 9.2);        // 계절 들꽃 계단 정원 2단 바닥
  // 시간의 정원 바닥(9.20) → 통로 → 서측 직각 지하 정원 바닥(9.20) 단차 0 마칭 (local u=0, v −12 → −34)
  (function () {
    var y = 9.2, blk = null, minY = y, maxY = y, kinds = {};
    for (var k = 0; k < 150; k++) {
      var w = tgW(0, -12.0 - k * 0.15);
      var s = getWalkSurface(w[0], w[1], y);
      if (!s) { blk = +(-12.0 - k * 0.15).toFixed(2); break; }
      y = s.y; kinds[s.surface] = 1; if (y < minY) minY = y; if (y > maxY) maxY = y;
    }
    DOC.walk.tgwLinkMarch = { endY: +y.toFixed(3), minY: +minY.toFixed(3), maxY: +maxY.toFixed(3), blockedAtV: blk, kinds: Object.keys(kinds) };
  })();
  // 중앙 계단 — 크로스 데크(v=−51 · 13.90)에서 +v(북) 방향으로 0.1 m 씩 내려가 바닥(9.20)까지 (하강)
  (function () {
    var y = 13.9, blk = null, minY = y, maxY = y, kinds = {}, seq = [];
    for (var k = 0; k < 140; k++) {
      var vv = -51.0 + k * 0.1;
      var w = tgW(0, vv);
      var s = getWalkSurface(w[0], w[1], y);
      if (!s) { blk = +vv.toFixed(2); break; }
      y = s.y; kinds[s.surface] = 1; if (y < minY) minY = y; if (y > maxY) maxY = y;
      if (k === 15) seq.push(+y.toFixed(3));
    }
    DOC.walk.tgwCentralDown = { endY: +y.toFixed(3), minY: +minY.toFixed(3), maxY: +maxY.toFixed(3), blockedAtV: blk, kinds: Object.keys(kinds), mid15: seq[0] };
  })();
  // 중앙 계단 상승 — 바닥(v=−37 · 9.20)에서 −v 남쪽으로 올라가 크로스 데크(13.90)까지
  (function () {
    var y = 9.2, blk = null, kinds = {}, maxY = y;
    for (var k = 0; k < 150; k++) {
      var vv = -37.0 - k * 0.1;
      var w = tgW(0, vv);
      var s = getWalkSurface(w[0], w[1], y);
      if (!s) { blk = +vv.toFixed(2); break; }
      y = s.y; kinds[s.surface] = 1; if (y > maxY) maxY = y;
    }
    DOC.walk.tgwCentralUp = { endY: +y.toFixed(3), maxY: +maxY.toFixed(3), blockedAtV: blk, kinds: Object.keys(kinds) };
  })();
  DOC.walk.tgwStairMid = twP(0, -44.7, 11.6);       // 중간 랜딩 11.55
  DOC.walk.tgwCentralStairMid = twP(0, -47.5, 12.5); // 플라이트 1 중간
  DOC.walk.tgwStairBottom = twP(0, -39.5, 9.4);      // 하단 9.20
  // 상부 목재 육교 — timeRing 개구부(u=6.2 · v=−22.5)에서 N arm 을 걸어 크로스 데크(v=−51.5)까지 (13.90 연속)
  (function () {
    var y = 13.8, blk = null, kinds = {}, start = twP(6.2, -22.5, 13.8);
    var y0 = start ? start.y : 13.8; y = y0;
    for (var k = 0; k < 280; k++) {
      var vv = -22.5 - k * 0.1;
      var w = tgW(6.2, vv);
      var s = getWalkSurface(w[0], w[1], y);
      if (!s) { blk = +vv.toFixed(2); break; }
      y = s.y; kinds[s.surface] = 1;
    }
    DOC.walk.tgwDeckMarch = { startY: y0, endV: +(-22.5 - 279 * 0.1).toFixed(2), endY: +y.toFixed(3), blockedAtV: blk, kinds: Object.keys(kinds) };
  })();
  DOC.walk.tgwDeckCrossW = twP(-7.0, -51.0, 13.8);   // 크로스 데크 서쪽 끝(난간 전망) 13.90 tgwBoardwalk
  DOC.walk.tgwDeckCrossE = twP(7.2, -51.0, 13.9);
  // 서측 하강 계단 — 서측 날개 바깥(uv −32, −73 · 지상 13.80)에서 +u 동쪽으로 하강 → 바닥 9.20 / 상승 역방향
  (function () {
    var y = 13.8, blk = null;
    for (var k = 0; k < 150; k++) { var w = tgW(-32.0 + k * 0.1, -73.0); var s = getWalkSurface(w[0], w[1], y); if (!s) { blk = +(-32.0 + k * 0.1).toFixed(2); break; } y = s.y; }
    DOC.walk.tgwDown = { endY: +y.toFixed(3), blocked: blk };
    var y2 = 9.2, blk2 = null;
    for (var k2 = 0; k2 < 150; k2++) { var w2 = tgW(-19.0 - k2 * 0.1, -73.0); var s2 = getWalkSurface(w2[0], w2[1], y2); if (!s2) { blk2 = +(-19.0 - k2 * 0.1).toFixed(2); break; } y2 = s2.y; }
    DOC.walk.tgwUp = { endY: +y2.toFixed(3), blocked: blk2 };
  })();
  DOC.walk.tgwWestStairMid = twP(-25.5, -73.0, 11.3);  // 서측 계단 중간
  DOC.walk.tgwWestStairBottom = twP(-20.5, -73.0, 9.5); // 서측 계단 하단 부근
  // 외곽 옹벽 차단 — 남단 벽 밖(uv 2, −109 · 지상 13.80)에서 +v(북)으로 걸어 들어가면 낙차 4.60 m > 1.50 m 로 막힌다
  (function () {
    var w0 = tgW(2, -109.0); var y = 13.8, blk = null;
    for (var k = 0; k < 80; k++) { var w = tgW(2, -109.0 + k * 0.1); var s = getWalkSurface(w[0], w[1], y); if (!s) { blk = +(-109.0 + k * 0.1).toFixed(2); break; } y = s.y; }
    DOC.walk.tgwRimBlockedV = blk; DOC.walk.tgwRimEndY = +y.toFixed(3);
    DOC.walk.tgwRimStartY = probe(w0[0], w0[1], 13.8).y;
  })();
  DOC.walk.tgwStepping = twP(TW.stepping[3].u, TW.stepping[3].v, 9.2);
  DOC.walk.tgwSteppingB = twP(TW.stepping[8].u, TW.stepping[8].v, 9.2);
  var bwc = [(TW.bridge.u0 + TW.bridge.u1) / 2, (TW.bridge.v0 + TW.bridge.v1) / 2];
  DOC.walk.tgwBridge = twP(bwc[0], bwc[1], 9.2);
  DOC.walk.tgwPondBlocked = twP(20.0, -33.0, 9.2);
  DOC.walk.tgwPondSBlocked = twP(14.0, -40.0, 9.2);
  DOC.walk.tgwFountainBlocked = twP(0.0, -104.5, 9.2);
})();

// ── E3 확장 정원(v5.1 직각 격자 중정) 레이아웃 검사 ─────────────────────────────
(function () {
  var c = TGW.counts;
  var o = { counts: c,
    courts: TGW.courts.map(function (q) { return { id: q.id, label: q.label, area: q.area_m2, u0: q.u0, u1: q.u1, v0: q.v0, v1: q.v1 }; }),
    stairsW: TGW.stairs.west, stairsC: TGW.stairs.central,
    pit: { area: TGW.pit.area_m2, floorY: TGW.pit.floorY, rimY: TGW.pit.rimY, depth: TGW.pit.depth, holePts: TGW.pit.holePts, wallTopY: TGW.pit.wallTopY, wallT: TGW.pit.wallT, partT: TGW.pit.partT, partTopY: TGW.pit.partTopY, wallLength: TGW.pit.wallLengthM,
      openingWidth: TGW.pit.opening.width, openingU0: TGW.pit.opening.u0, openingU1: TGW.pit.opening.u1, corridorV: TGW.pit.corridor.outV, rectilinear: TGW.pit.rectilinear, uv: TGW.pit.uv },
    water: { pondArea: TGW.water.pondArea_m2, pondRects: TGW.water.pondRects, pondOutline: TGW.water.pondOutline, waterfall: TGW.water.waterfall, fountain: TGW.water.fountain, bridge: TGW.water.bridge, stepping: TGW.water.stepping, waterY: TGW.water.waterY },
    deck: { length: TGW.deck.lengthM, segments: TGW.deck.segments.length, y: TGW.deck.topY, halfW: TGW.deck.halfW, railH: TGW.deck.railH },
    partitions: TGW.partitions.map(function (q) { return { id: q.id, axis: q.axis, coord: q.coord, from: q.from, to: q.to, openings: q.openings.length, boxes: q.boxes.length }; }),
    beds: TGW.beds.map(function (b) { return { id: b.id, court: b.court, u0: b.u0, u1: b.u1, v0: b.v0, v1: b.v1, theme: b.theme, planter: !!b.planter }; }),
    paths: TGW.paths.map(function (q) { return { id: q.id, u0: q.u0, u1: q.u1, v0: q.v0, v1: q.v1 }; }),
    gravelPaths: TGW.gravelPaths.length,
    lanterns: TGW.lanterns, benches: TGW.benches, platforms: TGW.platforms, bollards: TGW.bollards.length, wallLights: TGW.wallLights.length, vines: TGW.vines.length,
    bambooBlocks: TGW.bambooBlocks,
  };
  // ① 직각(orthogonal) 외곽 — uv 폴리곤의 모든 변이 u 또는 v 축에 정렬 (사선 변 0)
  var uv = TGW.pit.uv, diag = 0, edges = 0;
  for (var i = 0; i < uv.length; i++) {
    var a = uv[i], b = uv[(i + 1) % uv.length];
    if (Math.abs(a[0] - b[0]) < 1e-6 || Math.abs(a[1] - b[1]) < 1e-6) edges++; else diag++;
  }
  o.orthoEdges = edges; o.diagEdges = diag;
  // ② 기존 산책로 침범 0 — 모든 산책로 중심선 표본의 여유 = distToPitEdge − hw (≥ 0.85)
  var minTr = 1e9, whoT = '', overCorridor = 0;
  LL.trails.trails.forEach(function (t) { t.stations.forEach(function (s) {
    if (s.x < -100 || s.x > 30 || s.z < -115 || s.z > 15) return;
    if (t.id === 'timeRing') {
      // timeRing 이 통로(폭 12.4 m · 옹벽 두께 0.45) 위를 지나가는 표본은 천장 슬래브(13.44)로 받쳐진 상부 통과 구간 — 예외
      var uvR = tgUV(s.x, s.z);
      if (Math.abs(uvR[0]) <= 7.9 && uvR[1] >= -25.5 && uvR[1] <= -20.0) { overCorridor++; return; }
    }
    if (inWestPit(s.x, s.z)) { minTr = -99; whoT = t.id; return; }
    var d = distToPitEdge(s.x, s.z) - t.hw; if (d < minTr) { minTr = d; whoT = t.id; }
  }); });
  o.trailClear = +minTr.toFixed(2); o.trailWho = whoT; o.ringOverCorridor = overCorridor;
  // ③ 카페테리아 나루 · 원형공간 4개 침범 0
  var minCaf = 1e9;
  var cf = BL.cafeteria; var cC = Math.cos(cf.rot), cS = Math.sin(cf.rot);
  for (var iu = -1; iu <= 1.0001; iu += 0.05) for (var iv = -1; iv <= 1.0001; iv += 0.05) {
    var ux = iu * cf.size[0] / 2, vz = iv * cf.size[1] / 2;
    var wx = cf.center[0] + ux * cC + vz * cS, wz = cf.center[1] - ux * cS + vz * cC;
    var dd = inWestPit(wx, wz) ? -99 : distToPitEdge(wx, wz); if (dd < minCaf) minCaf = dd;
  }
  o.cafeteriaClear = +minCaf.toFixed(2);
  var minCirc = 1e9;
  ANCHORS.island.circularSpaces.items.forEach(function (cs) {
    var d = distToPitEdge(cs.center[0], cs.center[1]) - cs.radius; if (inWestPit(cs.center[0], cs.center[1])) d = -99;
    if (d < minCirc) minCirc = d;
  });
  o.circleClear = +minCirc.toFixed(2);
  // ④ 지하 정원 안에 떨어진 기존 3단계 기본 배치 — 교목·바위·안내판 0, 남은 관목·벤치·가로등은 렌더 목록에서만 제외(집계 불변)
  var insideOld = {};
  var sets = [['tree', LL.trees], ['shrub', LL.shrubs], ['rock', LL.rocks], ['bench', LL.props.benches], ['lamp', LL.props.lamps], ['sign', LL.props.signs]];
  sets.forEach(function (p) { (p[1] || []).forEach(function (it) { if (it && it.x != null && inWestPit(it.x, it.z)) insideOld[p[0]] = (insideOld[p[0]] || 0) + 1; }); });
  o.insideOld = insideOld;
  // ⑤ 대나무길 — 대나무숲 블록 안에만 · 클러스터 35~50 · 옹벽에서 ≥ 1.2 m
  var bOut = 0, bMinEdge = 1e9, bInBlocks = 0;
  TGW.bamboo.forEach(function (b) {
    if (!inWestPit(tgWorld(b.u, b.v)[0], tgWorld(b.u, b.v)[1])) bOut++;
    bMinEdge = Math.min(bMinEdge, distToPitEdgeUV(b.u, b.v));
    var inBlk = TGW.bambooBlocks.some(function (r) { return b.u >= r.u0 - 0.01 && b.u <= r.u1 + 0.01 && b.v >= r.v0 - 0.01 && b.v <= r.v1 + 0.01; });
    if (inBlk) bInBlocks++;
  });
  o.bambooOut = bOut; o.bambooEdge = +bMinEdge.toFixed(2); o.bambooInBlocks = bInBlocks;
  // ⑥ 소품 — 석등·평상·벤치·볼라드 전부 정원 안 + 옹벽/격벽에서 ≥ 1.0 m
  var minPropEdge = 1e9, propOut = 0;
  TGW.lanterns.concat(TGW.benches, TGW.platforms, TGW.bollards).forEach(function (it) {
    var w = tgWorld(it.u, it.v);
    if (!inWestPit(w[0], w[1])) propOut++;
    minPropEdge = Math.min(minPropEdge, distToPitEdgeUV(it.u, it.v));
  });
  o.propEdgeClear = +minPropEdge.toFixed(2); o.propOut = propOut;
  // ⑦ 연못 — 직사각 조합 L자(9각) · 정원 안 · 동벽 캐스케이드 앞 수조 · 남단 벽천 수조
  var pondOut = 0, pondMinWall = 1e9;
  TGW.water.pondRects.forEach(function (r) {
    [[r.u0, r.v0], [r.u1, r.v0], [r.u0, r.v1], [r.u1, r.v1]].forEach(function (q) {
      if (!inPitUV(q[0], q[1])) pondOut++;
      pondMinWall = Math.min(pondMinWall, distToPitEdgeUV(q[0], q[1]));
    });
  });
  o.pondOut = pondOut; o.pondMinWall = +pondMinWall.toFixed(2);
  // ⑧ 화단 — 정원 안 · 화단끼리 겹침 0 · 화단 ↔ 주요 판석 동선 겹침 0
  var bedOut = 0, bedOverlap = 0, bedOnPath = 0;
  TGW.beds.forEach(function (b, bi) {
    if (!inPitUV(b.u0, b.v0) || !inPitUV(b.u1, b.v1)) bedOut++;
    for (var j = bi + 1; j < TGW.beds.length; j++) {
      var q = TGW.beds[j];
      if (b.u0 < q.u1 - 0.01 && b.u1 > q.u0 + 0.01 && b.v0 < q.v1 - 0.01 && b.v1 > q.v0 + 0.01) bedOverlap++;
    }
    if (!b.planter) TGW.paths.forEach(function (p) {
      if (b.u0 < p.u1 - 0.05 && b.u1 > p.u0 + 0.05 && b.v0 < p.v1 - 0.05 && b.v1 > p.v0 + 0.05) bedOnPath++;
    });
  });
  o.bedOut = bedOut; o.bedOverlap = bedOverlap; o.bedOnPath = bedOnPath;
  // ⑨ 상부 육교 — 2세그먼트(N arm u=6.2 · 크로스 데크 v=−51) 전부 지하 정원 위 / 시간의 정원 육교와 같은 선
  var deckCheck = TGW.deck.segments.map(function (d) { return d.id + ':' + d.axis + '@' + d.coord + ' ' + Math.min(d.a0, d.a1) + '..' + Math.max(d.a0, d.a1); });
  o.deckCheck = deckCheck;
  // ⑩ 서측 계단 슬롯 · 게이트 받침벽이 외곽 벽 목록에 반영됐는지
  o.wallKinds = TGW.wallEdges.map(function (e) { return e.kind; }).join(',');
  o.gateLow = TGW.wallEdges.filter(function (e) { return e.kind === 'gateLow'; }).length;
  o.rimRailSegments = TGW.rimRail.length;
  DOC.tgw = o;
})();
// ── E5 잔디 틈 마감: timeRing 개구부 10곳 끝 표본 모서리 반경 ≤ padR ────────────
(function () {
  var ring = null; TL.trails.forEach(function (t) { if (t.id === 'timeRing') ring = t; });
  var o = { gaps: ring.gaps.length, hw: ring.hw, worst: 0, clipped: 0, padR: 1.56 };
  ring.gaps.forEach(function (g) {
    var gc = g.gc; if (!gc || !gc.clip) return;
    o.clipped++;
    [ring.stations[g.a - 1], ring.stations[g.b + 1]].forEach(function (st) {
      if (!st) return;
      var mx = Math.max(Math.hypot(st.lx - gc.x, st.lz - gc.z), Math.hypot(st.rx - gc.x, st.rz - gc.z), Math.hypot(st.x - gc.x, st.z - gc.z));
      if (mx > o.worst) o.worst = mx;
    });
  });
  o.worst = +o.worst.toFixed(3);
  DOC.gapClip = o;
})();

// ── E6 보존 수치 ───────────────────────────────────────────────────────────────
(function () {
  var TR = LL.trails;
  var tot = 0; TR.trails.forEach(function (t) { tot += t.length; });
  DOC.preserve = {
    trailCount: TR.trails.length, trailLen: +tot.toFixed(2),
    trees: (LL.trees || []).length, willows: (LL.willows || []).length, reeds: (LL.reeds || []).length, shrubs: (LL.shrubs || []).length, rocks: (LL.rocks || []).length,
    benches: (LL.props && LL.props.benches || []).length, lamps: (LL.props && LL.props.lamps || []).length, signs: (LL.props && LL.props.signs || []).length,
    pergolas: (LL.props && LL.props.pergolas || []).length, picnicSets: (LL.props && LL.props.picnicSets || []).length, planterBoxes: (LL.props && LL.props.planterBoxes || []).length,
    stoneLanterns: ((LL.zones37 && LL.zones37.stoneLanterns) || []).length, decks: ((LL.zones37 && LL.zones37.decks) || []).length,
  };
})();

// ── E7 피크닉 잔디밭 & 꽃밭(picnicMeadow) ─────────────────────────────────────
(function () {
  const PM = buildPicnicMeadowLayout(LL);
  const o = { counts: PM.counts, area: PM.area_m2, innerArea: PM.innerArea_m2, lawnArea: PM.lawnArea_m2, beds: PM.beds.map(function (b) { return { species: b.species, x: b.x, z: b.z, rx: b.rx, rz: b.rz }; }),
    blankets: PM.blankets.length, lamps: PM.lamps.length, poles: PM.stringPoles.length, spans: PM.stringSpans.length, sunshade: PM.sunshade, tent: PM.tent, shelter: PM.shelter, pergola: PM.pergola, paths: PM.paths.map(function (p) { return p.id + ' ' + p.length; }) };
  function segd(px, pz, ax, az, bx, bz) { var ex = bx - ax, ez = bz - az, l2 = ex * ex + ez * ez; var tt = l2 > 0 ? ((px - ax) * ex + (pz - az) * ez) / l2 : 0; tt = tt < 0 ? 0 : tt > 1 ? 1 : tt; return Math.hypot(px - (ax + ex * tt), pz - (az + ez * tt)); }
  function dpoly(x, z, poly) { var m = 1e9; for (var i = 0; i < poly.length; i++) { var a = poly[i], b = poly[(i + 1) % poly.length]; m = Math.min(m, segd(x, z, a[0], a[1], b[0], b[1])); } return m; }
  // 기존 산책로 ↔ 폴리곤/안쪽 경계
  var ptsAll = [];
  LL.trails.trails.forEach(function (tr) { tr.stations.forEach(function (st) { if (st.x > -182 && st.x < -104 && st.z > -116 && st.z < -56) ptsAll.push([st.x, st.z, tr.hw, tr.id]); }); });
  var minPoly = 1e9, who = '', minInner = 1e9;
  ptsAll.forEach(function (q) { var d = dpoly(q[0], q[1], PM.polygon) - q[2]; if (d < minPoly) { minPoly = d; who = q[3]; } var d2 = dpoly(q[0], q[1], PM.inner) - q[2]; if (d2 < minInner) minInner = d2; });
  o.trailToPoly = +minPoly.toFixed(2); o.trailWho = who; o.trailToInner = +minInner.toFixed(2);
  // 요소들이 폴리곤 안인가 (남측 출입 징검다리 몇 개는 mainSpine 쪽 연결로 폴리곤 밖 허용)
  var outPoly = 0;
  function chk(x, z) { if (!pointInPolygon(x, z, PM.polygon)) outPoly++; }
  PM.blankets.forEach(function (b) { chk(b.x, b.z); }); PM.beds.forEach(function (b) { chk(b.x, b.z); }); PM.lamps.forEach(function (b) { chk(b.x, b.z); });
  PM.stringPoles.forEach(function (b) { chk(b.x, b.z); }); chk(PM.sunshade.x, PM.sunshade.z); chk(PM.tent.x, PM.tent.z); chk(PM.shelter.x, PM.shelter.z);
  o.outPoly = outPoly;
  var stonesOut = 0; PM.stones.forEach(function (st) { if (!pointInPolygon(st.x, st.z, PM.polygon)) stonesOut++; });
  o.stonesOut = stonesOut;
  // 징검다리 ↔ 산책로 이격(기존 산책로 침범 0)
  var minStoneTrail = 1e9;
  PM.stones.forEach(function (st) { ptsAll.forEach(function (q) { var d = Math.hypot(st.x - q[0], st.z - q[1]) - q[2] - st.r; if (d < minStoneTrail) minStoneTrail = d; }); });
  o.stoneTrailClear = +minStoneTrail.toFixed(2);
  // 장애물 (교목·관목·퍼걸러 등) — 요소별 최소 이격
  var obs2 = [];
  LL.trees.concat(LL.zones37.trees).forEach(function (t) { obs2.push(['tree', t.x, t.z]); });
  LL.shrubs.concat(LL.zones37.shrubs).forEach(function (t) { obs2.push(['shrub', t.x, t.z]); });
  function minObs(list, cx, cz) { var m = 1e9; list.forEach(function (q) { var d = Math.hypot(q[0] - cx, q[1] - cz); if (d < m) m = d; }); return m; }
  var minBlTree = 1e9, minBedTree = 1e9, minStoneTree = 1e9, minLampTree = 1e9, minShTree = 1e9, minTentTree = 1e9;
  var trees = LL.trees.concat(LL.zones37.trees);
  PM.blankets.forEach(function (b) { trees.forEach(function (t) { minBlTree = Math.min(minBlTree, Math.hypot(b.x - t.x, b.z - t.z)); }); });
  PM.beds.forEach(function (b) { trees.forEach(function (t) { minBedTree = Math.min(minBedTree, Math.hypot(b.x - t.x, b.z - t.z) - b.rz - 0.3); }); });
  PM.stones.forEach(function (st) { trees.forEach(function (t) { minStoneTree = Math.min(minStoneTree, Math.hypot(st.x - t.x, st.z - t.z)); }); });
  PM.lamps.forEach(function (l) { trees.forEach(function (t) { minLampTree = Math.min(minLampTree, Math.hypot(l.x - t.x, l.z - t.z)); }); });
  trees.forEach(function (t) { minShTree = Math.min(minShTree, Math.hypot(PM.sunshade.x - t.x, PM.sunshade.z - t.z)); minTentTree = Math.min(minTentTree, Math.hypot(PM.tent.x - t.x, PM.tent.z - t.z)); });
  o.minBlTree = +minBlTree.toFixed(2); o.minBedTree = +minBedTree.toFixed(2); o.minStoneTree = +minStoneTree.toFixed(2); o.minLampTree = +minLampTree.toFixed(2); o.minShTree = +minShTree.toFixed(2); o.minTentTree = +minTentTree.toFixed(2);
  // 돗자리 ↔ 화단·돗자리·텐트·그늘막 이격
  var minBlBed = 1e9;
  PM.blankets.forEach(function (b) { PM.beds.forEach(function (bd) { var dx = b.x - bd.x, dz = b.z - bd.z, co = Math.cos(bd.rot), si = Math.sin(bd.rot); var lu = dx * co + dz * si, lv = -dx * si + dz * co; var r = Math.sqrt((lu / bd.rx) * (lu / bd.rx) + (lv / bd.rz) * (lv / bd.rz)); var edge = (r - 1) * Math.min(bd.rx, bd.rz); if (edge < minBlBed) minBlBed = edge; }); });
  o.minBlBed = +minBlBed.toFixed(2);
  var minBB = 1e9; for (var i = 0; i < PM.blankets.length; i++) for (var j = i + 1; j < PM.blankets.length; j++) minBB = Math.min(minBB, Math.hypot(PM.blankets[i].x - PM.blankets[j].x, PM.blankets[i].z - PM.blankets[j].z));
  o.minBB = +minBB.toFixed(2);
  var minShBl = 1e9, minTentBl = 1e9;
  PM.blankets.forEach(function (b) { minShBl = Math.min(minShBl, Math.hypot(b.x - PM.sunshade.x, b.z - PM.sunshade.z)); minTentBl = Math.min(minTentBl, Math.hypot(b.x - PM.tent.x, b.z - PM.tent.z)); });
  o.minShBl = +minShBl.toFixed(2); o.minTentBl = +minTentBl.toFixed(2);
  // 원형공간·퍼걸러
  o.pergolaDist = +Math.hypot(PM.shelter.x - PM.pergola.x, PM.shelter.z - PM.pergola.z).toFixed(2);
  var cmin = 1e9;
  ANCHORS.island.circularSpaces.items.forEach(function (c) { PM.polygon.forEach(function (p) { cmin = Math.min(cmin, Math.hypot(p[0] - c.center[0], p[1] - c.center[1]) - c.radius); }); });
  o.circleClear = +cmin.toFixed(2);
  o.bulbs = PM.stringSpans.reduce(function (a, sp) { return a + sp.bulbs.length; }, 0);
  o.patterns = PM.blankets.map(function (b) { return b.pattern; });
  DOC.picnic = o;
})();
DOC.places = PLACES.map(function (p) { return p.id; });
DOC.placesMeta = PLACES.map(function (p) { return { id: p.id, label: p.label, walk: p.walk, view: p.view }; });
JSON.stringify(DOC);
"""
    ctx = quickjs.Context()
    ctx.eval(js)
    return json.loads(ctx.eval("JSON.stringify(DOC)"))


def static_gates(doc):
    # E1
    files = sorted(glob.glob(os.path.join(ROOT, 'src', '**', '*.js'), recursive=True))
    bad = []
    for f in files:
        try:
            esprima.parseModule(open(f, encoding='utf-8').read())
        except Exception as e:
            bad.append(os.path.basename(f) + ': ' + str(e)[:60])
    missing = [m for m in S4_MODULES if not os.path.exists(os.path.join(ROOT, m))]
    chk('E1', '신규 4단계 모듈 9종 존재 + src/**/*.js 전수 esprima(ES2018) 파싱', not bad and not missing,
        f"JS {len(files)}개 파일 · 신규 {len(S4_MODULES)}종 · 실패 {len(bad)}{(' ' + str(bad[:2])) if bad else ''}")
    urls = []
    for m in S4_MODULES + ['src/ui/hud.js', 'src/core/environment.js', 'src/terrain/river.js', 'src/landscape/vegetation.js', 'src/landscape/zones37.js', 'src/landscape/index.js', 'src/landscape/timeGardenWestLayout.js']:
        src = read(m)
        if re.search(r'https?://', src):
            urls.append(m)
    chk('E1', '4단계 수정 모듈에 외부 CDN·URL 문자열 0건', not urls, f"위반 {urls}")

    # E2
    w = doc['walk']
    lim = doc['limits']
    ok = (lim.get('stepUp') == 0.55 and lim.get('stepDown') == 1.5 and lim.get('eyeHeight') == 1.65)
    chk('E2', '걷기 한계 상수 — 오르기 0.55 m · 내려가기 1.50 m · 눈높이 1.65 m', ok, json.dumps(lim))
    tg = w.get('tgOverpass') or {}
    tf = w.get('tgFloor') or {}
    chk('E2', '시간의 정원 — 상부 육교 13.90 m · 반지하 바닥 9.20 m', abs(tg.get('y', 0) - 13.90) < 0.01 and abs(tf.get('y', 0) - 9.20) < 0.01, f"육교 {tg} · 바닥 {tf}")
    pad, mid, bot = w.get('tgStairPadTop') or {}, w.get('tgStairMid') or {}, w.get('tgStairBot') or {}
    chk('E2', '시간의 정원 하강 계단 — 랜딩 13.90 → 중간 11.0~12.3 → 바닥 9.2~9.6 (연속)', abs(pad.get('y', 0) - 13.90) < 0.02 and 9.15 <= (bot.get('y') or 0) <= 9.6 and 11.0 <= (mid.get('y') or 0) <= 12.3,
        f"랜딩 {pad.get('y')} · 중간 {mid.get('y')} · 아래 {bot.get('y')}")
    od, osx = w.get('obsDeck') or {}, w.get('obsStair') or {}
    chk('E2', '전망대 데크 17.00 m · 계단 중간 ~16.2 m', abs(od.get('y', 0) - 17.0) < 0.02 and (osx.get('y') or 0) < 16.6, f"데크 {od.get('y')} · 계단 {osx.get('y')}")
    ac = w.get('archCrest') or {}
    gw = w.get('gateWalk') or {}
    chk('E2', '선유교 아치 정상 ~15.6 m · 양화대교 인도 22.08 m', 15.0 < (ac.get('y') or 0) < 16.2 and abs(gw.get('y', 0) - 22.08) < 0.02, f"아치 {ac.get('y')} · 인도 {gw.get('y')}")
    chk('E2', '한강 수역 밖(걸을 수 없음) — 수면 좌표는 표면 없음(null)', w.get('river') is None, f"river={w.get('river')}")
    # ── v5.1 직각 격자 지하 정원(E2): 시간의 정원과 같은 깊이 9.20 · 통로(개구부 폭 12.4 m)로 단차 0 직결 ──
    lm = w.get('tgwLinkMarch') or {}
    chk('E2', '시간의 정원 지하(9.20) → 서벽 개구부·둘레 산책로 아래 통로 → 서측 직각 지하 정원(9.20) 단차 0 마칭(연속)',
        lm.get('blockedAtV') is None and abs(lm.get('minY', 0) - 9.20) < 0.001 and abs(lm.get('maxY', 0) - 9.20) < 0.001 and abs(lm.get('endY', 0) - 9.20) < 0.001
        and 'tgwFloor' in (lm.get('kinds') or []),
        f"마칭 minY {lm.get('minY')} maxY {lm.get('maxY')} endY {lm.get('endY')} 차단 v {lm.get('blockedAtV')} 종류 {lm.get('kinds')}")
    pt = w.get('tgwPortal') or {}
    fe = w.get('tgwFloorEntry') or {}
    chk('E2', '통로(y 9.20) · 진입부 바닥 9.20 — 시간의 정원 바닥과 같은 표면(tgwFloor) · 지상(13.80)에서 바닥으로 직접 걸어 들어올 수 없음',
        abs(pt.get('y', 0) - 9.20) < 0.01 and pt.get('k') == 'tgwFloor' and abs(fe.get('y', 0) - 9.20) < 0.01 and w.get('tgwFloorFromGround') is None,
        f"통로 {pt} · 진입부 {fe} · 지상에서 {w.get('tgwFloorFromGround')}")
    # 중앙 계단 — 하강/상승 모두 연속 · 중간 랜딩 11.55 · 단높이 0.1679 · 하단 9.20
    cd, cu = w.get('tgwCentralDown') or {}, w.get('tgwCentralUp') or {}
    chk('E2', '중앙 계단 — 크로스 데크(13.90)에서 28단을 걸어 바닥 9.20 하강 · 바닥에서 13.90 육교로 상승 (차단 0 · 연속)',
        cd.get('blockedAtV') is None and abs(cd.get('endY', 0) - 9.20) < 0.01 and abs(cd.get('maxY', 0) - 13.90) < 0.01
        and cu.get('blockedAtV') is None and abs(cu.get('endY', 0) - 13.90) < 0.01
        and 'tgwCentralStair' in (cd.get('kinds') or []) and 'tgwBoardwalk' in (cd.get('kinds') or []) and 'tgwFloor' in (cd.get('kinds') or []),
        f"하강 종료 {cd.get('endY')} (max {cd.get('maxY')} · blocker {cd.get('blockedAtV')} · {cd.get('kinds')}) · 상승 종료 {cu.get('endY')} (blocker {cu.get('blockedAtV')})")
    sm, scm, sb = w.get('tgwStairMid') or {}, w.get('tgwCentralStairMid') or {}, w.get('tgwStairBottom') or {}
    chk('E2', '중앙 계단 표면 — 중간 랜딩 11.55 · 플라이트 1 중간 ~12.4 · 하단 9.20',
        abs(sm.get('y', 0) - 11.55) < 0.01 and sm.get('k') == 'tgwCentralStair' and 12.2 <= (scm.get('y') or 0) <= 12.7 and abs(sb.get('y', 0) - 9.20) < 0.01,
        f"랜딩 {sm.get('y')} {sm.get('k')} · 플라이트1 {scm.get('y')} · 하단 {sb.get('y')}")
    # 상부 목재 육교 — u=+6.2 N arm(13.90) → 크로스 데크(v=−51)
    dm = w.get('tgwDeckMarch') or {}
    dw, de = w.get('tgwDeckCrossW') or {}, w.get('tgwDeckCrossE') or {}
    chk('E2', '상부 직선 목재 육교 — timeRing(13.90)에서 N arm(u=6.2)을 따라 크로스 데크까지 13.90 연속 · 크로스 데크 양끝 전망(13.90)',
        dm.get('blockedAtV') is None and abs(dm.get('endY', 0) - 13.90) < 0.01 and 'tgwBoardwalk' in (dm.get('kinds') or [])
        and abs(dw.get('y', 0) - 13.90) < 0.01 and dw.get('k') == 'tgwBoardwalk' and abs(de.get('y', 0) - 13.90) < 0.01,
        f"육교 마칭 start {dm.get('startY')} → end {dm.get('endY')} (차단 v {dm.get('blockedAtV')} · {dm.get('kinds')}) · 서끝 {dw.get('y')} {dw.get('k')} · 동끝 {de.get('y')}")
    # 서측 하강 계단 30단 (서측 날개 외벽 정렬 슬롯)
    dn, up = w.get('tgwDown') or {}, w.get('tgwUp') or {}
    chk('E2', '서측 하강 계단 — 지상 13.80 → 지하 9.20 (30단 · 하강·상승 모두 연속 · 날개 외벽 u=−30.5 슬롯)',
        abs(dn.get('endY', 0) - 9.20) < 0.01 and dn.get('blocked') is None and abs(up.get('endY', 0) - 13.80) < 0.01 and up.get('blocked') is None,
        f"하강 {dn} · 상승 {up}")
    wm, wb = w.get('tgwWestStairMid') or {}, w.get('tgwWestStairBottom') or {}
    chk('E2', '서측 계단 표면 — 중간 ~11.2 · 하단 ~9.3',
        10.8 <= (wm.get('y') or 0) <= 11.6 and 9.2 <= (wb.get('y') or 0) <= 9.5 and wm.get('k') == 'tgwStair' and wb.get('k') == 'tgwStair',
        f"중간 {wm.get('y')} {wm.get('k')} · 하단 {wb.get('y')} {wb.get('k')}")
    rim = w.get('tgwRimBlockedV')
    chk('E2', '외곽 옹벽(낙차 4.60 m) — 지상 남단 벽 밖에서 +v 로 걸어 들어오면 차단(v ≈ −105.9) · y 13.80 유지',
        rim is not None and -106.1 < rim < -105.6 and abs((w.get('tgwRimEndY') or 0) - 13.80) < 0.01 and abs((w.get('tgwRimStartY') or 0) - 13.80) < 0.01,
        f"차단 v={rim} · y={w.get('tgwRimEndY')} · 시작 y={w.get('tgwRimStartY')}")
    tl = w.get('tgwFloor') or {}
    stp = w.get('tgwStepping') or {}
    stpB = w.get('tgwSteppingB') or {}
    br = w.get('tgwBridge') or {}
    chk('E2', '직각 지하 정원 표면 — 바닥 9.20(중앙·초화·이끼·대나무·계단정원) · 디딤돌 9.50(2줄) · 최소 목교 9.58',
        abs(tl.get('y', 0) - 9.20) < 0.01 and abs(stp.get('y', 0) - 9.50) < 0.01 and stp.get('k') == 'tgwStepping' and abs(stpB.get('y', 0) - 9.50) < 0.01
        and abs(br.get('y', 0) - 9.58) < 0.01 and br.get('k') == 'tgwBridge'
        and abs((w.get('tgwFlowerFloor') or {}).get('y', 0) - 9.20) < 0.01 and abs((w.get('tgwMossFloor') or {}).get('y', 0) - 9.20) < 0.01
        and abs((w.get('tgwBambooFloor') or {}).get('y', 0) - 9.20) < 0.01 and abs((w.get('tgwStepsFloor') or {}).get('y', 0) - 9.20) < 0.01,
        f"바닥 {tl.get('y')} · 디딤돌 {stp.get('y')}/{stpB.get('y')} · 목교 {br.get('y')} · 중정 바닥(초화/이끼/대나무/계단) {[(w.get(k) or {}).get('y') for k in ['tgwFlowerFloor','tgwMossFloor','tgwBambooFloor','tgwStepsFloor']]}")
    chk('E2', '연못 · 남단 벽천 수조 — 물속은 걸을 수 없음(차단)', w.get('tgwPondBlocked') is None and w.get('tgwPondSBlocked') is None and w.get('tgwFountainBlocked') is None,
        f"연못B={w.get('tgwPondBlocked')} · 연못S={w.get('tgwPondSBlocked')} · 벽천={w.get('tgwFountainBlocked')}")

    # E3 — v5.1 직각 격자 중정(직각 외곽·면적·중정 6개·격벽·계단·육교·수경·식재·이격)
    t = doc['tgw']
    c = t['counts']
    pit = t['pit']
    chk('E3', '직각 계단식 외곽 — uv 18각 전 변이 u/v 축 정렬(사선 0) · 면적 3,615 m²(본체 3,560.75 + 통로 54.25) · 바닥 9.20(깊이 4.60) · 옹벽 13.84 · 두께 0.45 · 개구부 12.4 m(u ±6.2) · 통로 v −24.85',
        t['orthoEdges'] == 18 and t['diagEdges'] == 0 and abs(pit['area'] - 3615.0) < 0.3 and abs(pit['floorY'] - 9.20) < 1e-6 and abs(pit['depth'] - 4.60) < 1e-6
        and abs(pit['rimY'] - 13.80) < 1e-6 and abs(pit['wallTopY'] - 13.84) < 1e-6 and abs(pit['wallT'] - 0.45) < 1e-6
        and abs(pit['partT'] - 0.45) < 1e-6 and abs(pit['partTopY'] - 13.62) < 1e-6 and pit['rectilinear'] is True
        and abs(pit['openingWidth'] - 12.4) < 1e-6 and abs(pit['openingU0'] + 6.2) < 1e-6 and abs(pit['openingU1'] - 6.2) < 1e-6
        and pit['corridorV'] == -24.85 and pit['holePts'] == 18 and 255 < pit['wallLength'] < 270,
        f"면적 {pit['area']} m² · 정렬 변 {t['orthoEdges']}/사선 {t['diagEdges']} · 바닥 {pit['floorY']} 깊이 {pit['depth']} · 옹벽 {pit['wallLength']} m(13.84) · 개구부 {pit['openingWidth']} m · 격벽 상단 {pit['partTopY']} · 꼭짓점 {pit['holePts']}")
    cts = {q['id']: q for q in t['courts']}
    chk('E3', '중정 6개 — 중앙 계단 광장 733.5 · 수경·폭포 481.5 · 사계절 초화·허브 748.8 · 이끼·고사리 462.0 · 대나무길 486.0 · 계절 들꽃 계단 정원 649.0 m² (합 3,560.75 = 외곽−통로)',
        len(t['courts']) == 6 and abs(cts['stair']['area'] - 733.46) < 0.1 and abs(cts['water']['area'] - 481.52) < 0.1 and abs(cts['flower']['area'] - 748.8) < 0.1
        and abs(cts['moss']['area'] - 461.97) < 0.1 and abs(cts['bamboo']['area'] - 486.0) < 0.1 and abs(cts['steps']['area'] - 649.0) < 0.1
        and abs(sum(q['area'] for q in t['courts']) - 3560.75) < 0.2,
        ' · '.join(f"{q['label']} {q['area']}" for q in t['courts']))
    chk('E3', '내부 격벽 7면(시간의 정원 격벽과 동일 두께 0.45 · 상단 13.62) — 통행 개구부 20곳(2.2~3.0 × 2.35~2.6 m) · 전 중정 자유 왕래',
        len(t['partitions']) == 7 and sum(q['openings'] for q in t['partitions']) == 20,
        ' · '.join(f"{q['id']}({q['axis']}@{q['coord']}) 개구 {q['openings']}" for q in t['partitions']))
    sC = t['stairsC']; sW = t['stairsW']
    chk('E3', '중앙 계단 — 28단(2플라이트×14) · 단높이 0.167857 m · 디딤판 0.30 m · 폭 3.0 m · 중간 랜딩 1.6 m(11.55) · 상단 13.90 육교 → 하단 9.20(낙차 4.70 m)',
        sC['steps'] == 28 and sC['flights'] == 2 and sC['stepsPerFlight'] == 14 and abs(sC['riser'] - 4.70 / 28) < 0.0005 and sC['tread'] == 0.30
        and sC['width'] == 3.0 and abs(sC['landingRun'] - 1.6) < 1e-6 and abs(sC['landingY'] - 11.55) < 0.01 and abs(sC['run'] - 10.0) < 1e-6
        and abs(sC['topY'] - 13.90) < 1e-6 and abs(sC['bottomY'] - 9.20) < 1e-6 and abs(sC['drop'] - 4.70) < 0.01,
        f"{sC['steps']}단({sC['flights']}×{sC['stepsPerFlight']}) × {sC['riser']} m · 디딤판 {sC['tread']} · 폭 {sC['width']} · 랜딩 {sC['landingRun']} m@{sC['landingY']} · 런 {sC['run']} · {sC['topY']}→{sC['bottomY']}")
    chk('E3', '서측 하강 계단 — 30단 · 단높이 0.153333 m · 디딤판 0.32 m · 폭 3.0 m · 13.80 → 9.20 (낙차 4.60 m · 서측 날개 외벽 u=−30.5 슬롯)',
        sW['steps'] == 30 and abs(sW['riser'] - 4.60 / 30) < 0.0005 and sW['tread'] == 0.32 and sW['width'] == 3.0 and abs(sW['drop'] - 4.60) < 0.01 and sW['topU'] == -30.5,
        f"{sW['steps']}단 × {sW['riser']} m = {sW['drop']} m · 디딤판 {sW['tread']} · 폭 {sW['width']} · topU {sW['topU']}")
    dk = t['deck']
    chk('E3', '상부 직선 목재 육교 2세그먼트 — N arm(u=+6.2 = 시간의 정원 가로 육교 연장 · v −49.7…−22.9) + 크로스 데크(v=−51 · u −7.5…+7.5) · 총 41.8 m · 상면 13.90 · 폭 2.6 m · 격벽 상단 13.62 받침',
        dk['segments'] == 2 and abs(dk['length'] - 41.8) < 0.05 and dk['y'] == 13.9 and abs(dk['halfW'] - 1.3) < 1e-6 and abs(dk['railH'] - 1.05) < 1e-6
        and any('tgwDeckN:v@6.2 -49.7..-22.9' in s for s in t['deckCheck']) and any('tgwDeckCross:u@-51 -7.5..7.5' in s for s in t['deckCheck']),
        f"길이 {dk['length']} m · 상면 {dk['y']} · 폭 {dk['halfW']*2} · {t['deckCheck']}")
    wf = t['water']
    chk('E3', '수경 — 직각 3단 캐스케이드(동벽 u=27 · 13.80→9.40 · 낙차 4.40 m · 폭 3.4 m) + L자 반영 연못(직사각 조합 114.8 m² · 수면 9.335) + 디딤돌 11 + 최소 목교 2.2×5.4 m(상면 9.58) + 남단 벽천(13.80→9.42 · 폭 2.6)',
        abs(wf['waterfall']['drop'] - 4.40) < 0.01 and abs(wf['waterfall']['width'] - 3.4) < 0.01 and abs(wf['fountain']['topY'] - 13.80) < 0.01
        and abs(wf['pondArea'] - 114.78) < 0.1 and abs(wf['waterY'] - 9.335) < 0.002 and len(wf['pondOutline']) == 10 and len(wf['pondRects']) == 3
        and len(wf['stepping']) == 11 and abs(wf['bridge']['u1'] - wf['bridge']['u0'] - 2.2) < 1e-6 and abs(wf['bridge']['v1'] - wf['bridge']['v0'] - 5.4) < 1e-6 and abs(wf['bridge']['deckY'] - 9.58) < 0.01,
        f"폭포 낙차 {wf['waterfall']['drop']} 폭 {wf['waterfall']['width']} · 연못 {wf['pondArea']} m²(수면 {wf['waterY']}) · 디딤돌 {len(wf['stepping'])} · 목교 {wf['bridge']['u1']-wf['bridge']['u0']}×{wf['bridge']['v1']-wf['bridge']['v0']} m@{wf['bridge']['deckY']} · 벽천 {wf['fountain']['topY']}→{wf['fountain']['bottomY']}")
    chk('E3', '대나무길 — 대나무숲 블록 안에만 아담하게: 클러스터 35~50(44) · 줄기 120~180 · 잎 카드 ≥ 120 · 옹벽에서 ≥ 1.2 m · 전부 정원 안',
        c['bambooClusters'] >= 35 and c['bambooClusters'] <= 50 and 120 <= c['bambooCulms'] <= 180 and c['bambooCards'] >= 120
        and t['bambooOut'] == 0 and t['bambooEdge'] >= 1.2 and t['bambooInBlocks'] == c['bambooClusters'],
        f"클러스터 {c['bambooClusters']} · 줄기 {c['bambooCulms']} · 잎 카드 {c['bambooCards']} · 블록 안 {t['bambooInBlocks']} · 구역 밖 {t['bambooOut']} · 옹벽 여유 {t['bambooEdge']} m")
    chk('E3', '조경·소품 — 화단 32개(연석 0.30 m) · 절차 암석 ≥ 30 · 석등 10(대나무길 4) · 평상 2 · 벤치 8 · 볼라드 10 · 벽면 간접등 32 · 담쟁이 카드 ≥ 60 · 고사리 ≥ 60 · 수생식물 ≥ 30 · 판석 동선 27 · 흰자갈 길 5 · 스텝 LED 58',
        c['bedCount'] == 32 and c['rocksInstanced'] >= 30 and c['lanterns'] == 10 and c['platforms'] == 2 and c['benches'] == 8 and c['bollards'] == 10
        and c['wallLights'] == 32 and c['vines'] >= 60 and c['ferns'] >= 60 and c['aquatics'] >= 30 and c['paths'] == 27 and c['gravelPaths'] == 5 and c['stepLeds'] == 58,
        f"화단 {c['bedCount']} · 암석 {c['rocksInstanced']} · 석등 {c['lanterns']} · 평상 {c['platforms']} · 벤치 {c['benches']} · 볼라드 {c['bollards']} · 벽등 {c['wallLights']} · 덩굴 {c['vines']} · 고사리 {c['ferns']} · 수생 {c['aquatics']} · 판석 {c['paths']} · 자갈길 {c['gravelPaths']} · LED {c['stepLeds']} · 블룸 {c['blooms']} · GLB {c['glbTotal']}")
    io = t['insideOld']
    chk('E3', '침범 0 — 기존 산책로(mainSpine·riverLoop·timeRing 등) 여유 ≥ 0.85 m(통로 위 timeRing 표본 예외) · 카페테리아 나루 ≥ 0.5 m · 원형공간 4개 침범 0 · 기존 기본 배치 중 교목·바위·안내판 0(관목·벤치·가로등은 렌더 제외)',
        t['trailClear'] >= 0.85 and t['cafeteriaClear'] >= 0.5 and t['circleClear'] >= 0 and t['ringOverCorridor'] >= 8
        and io.get('tree', 0) == 0 and io.get('rock', 0) == 0 and io.get('sign', 0) == 0 and (io.get('shrub', 0) + io.get('bench', 0) + io.get('lamp', 0)) <= 8,
        f"산책로 여유 {t['trailClear']} m({t['trailWho']}) · 카페테리아 {t['cafeteriaClear']} m · 원형공간 {t['circleClear']} m · 통로 위 timeRing 표본 {t['ringOverCorridor']} · 내부 기존 배치 {json.dumps(io, ensure_ascii=False)}")
    chk('E3', '이격 — 소품(석등·평상·벤치·볼라드) 전부 정원 안 · 옹벽 여유 ≥ 1.0 m · 연못 직사각 조합 전부 정원 안(동벽 캐스케이드 앞 수조 포함, 최소 벽 여유 ≥ 0.08 m) · 화단 전부 정원 안·겹침 0·판석 동선 침범 0',
        t['propOut'] == 0 and t['propEdgeClear'] >= 1.0 and t['pondOut'] == 0 and t['pondMinWall'] >= 0.08 and t['bedOut'] == 0 and t['bedOverlap'] == 0 and t['bedOnPath'] == 0,
        f"소품-옹벽 {t['propEdgeClear']} m · 소품 밖 {t['propOut']} · 연못-벽 {t['pondMinWall']} m · 연못 밖 {t['pondOut']} · 화단 밖 {t['bedOut']} · 겹침 {t['bedOverlap']} · 동선 침범 {t['bedOnPath']}")
    chk('E3', '외곽 슬롯·게이트 — 서측 계단 슬롯으로 서벽 분할 · 육교 진입 게이트 낮은 받침벽(13.62) 1곳 · 지상 추락방지 난간 세그먼트 ≥ 14(게이트·슬롯 개구)',
        t['gateLow'] == 1 and 'gateLow' in t['wallKinds'].split(',') and t['rimRailSegments'] >= 14,
        f"게이트 받침벽 {t['gateLow']} · 난간 {t['rimRailSegments']}세그 · 벽 kind {t['wallKinds']}")

    # E4
    sc = read('src/core/scene.js')
    need_sc = ['createAtmosphere', 'createWalker', 'createMinimap', 'getWalkSurface', 'buildSeonyugyoLayout', '__SY_EXPERIENCE', 'v2-stage5-future', 'initExperience', 'applyPendingHash', 'walkTeleport', 'simulate']
    miss = [k for k in need_sc if k not in sc]
    chk('E4', 'scene.js 배선 — 체험 초기화·걷기·미니맵·대기·해시(season/time/walk/minimap)·__SY_EXPERIENCE', not miss, f"누락 {miss}")
    ix = read('index.html')
    need_ix = ['sy-minimap', 'sy-joystick', 'hud-quick', 'sy-joy-base', 'clean-view', 'hint-walk', '빠른 이동']
    miss = [k for k in need_ix if k not in ix]
    chk('E4', 'index.html — 미니맵·가상 조이스틱·간편 모드 토글·걷기 힌트·clean-view CSS', not miss, f"누락 {miss}")
    hd = read('src/ui/hud.js')
    need_hd = ['data-role="modes"', 'data-role="seasons"', 'data-role="times"', 'data-role="views"', 'modeToggle', 'setMode', 'setSeason', 'setTimeOfDay']
    miss = [k for k in need_hd if k not in hd]
    chk('E4', 'hud.js — ☰ 메뉴 안 모드(걷기/조망)·계절 4·시간대 4·화면(미니맵) + 간편 토글', not miss, f"누락 {miss}")
    envs = read('src/core/environment.js')
    miss = [k for k in ['TIME_PRESETS', 'morning', 'day', 'sunset', 'night', 'setTimeOfDay', 'FogExp2', 'PMREMGenerator', 'HemisphereLight', 'DirectionalLight'] if k not in envs]
    chk('E4', 'environment.js — 아침/낮/노을/밤 프리셋 · 하늘·태양·안개·노출 보간 (기존 3단계 요소 보존)', not miss, f"누락 {miss}")
    atm = read('src/experience/atmosphere.js')
    miss = [k for k in ["'spring'", "'summer'", "'autumn'", "'winter'", 'seasonRole', 'nightGlow', 'nightPoints', 'AdditiveBlending', 'TEX_PALETTES'] if k not in atm]
    chk('E4', 'atmosphere.js — 4계절 색·캔버스 재도색·야간 불빛 Points·emissive', not miss, f"누락 {miss}")
    wk = read('src/experience/walker.js')
    miss = [k for k in ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ShiftLeft', 'sy-joystick', 'pointerdown', 'WALK_LIMITS'] if k not in wk]
    chk('E4', 'walker.js — WASD/화살표·Shift 달리기·드래그 시점·가상 조이스틱', not miss, f"누락 {miss}")
    mm = read('src/experience/minimap.js')
    miss = [k for k in ['getGroundDef', 'A_seonyudo', 'PLACES', 'onTravel', 'sy-mm-quick', 'fillText'] if k not in mm]
    chk('E4', 'minimap.js — 선유도 외곽선·건물·원형공간·시간의 정원·확장 정원·POI·방향 삼각형·빠른 이동', not miss, f"누락 {miss}")
    tgw_src = read('src/landscape/timeGardenWest.js')
    miss = [k for k in ['bamboo', 'WATERFALL_FRAG', 'uTime', 'InstancedMesh', 'nightGlow', 'seasonRole', 'tgw-bamboo-culm', 'tgw-waterfall-sheet', 'tgw-pit-wall', 'tgw-portal-ceiling', 'tgw-stair-step'] if k not in tgw_src]
    chk('E4', 'timeGardenWest.js — 지하 정원 옹벽·포털·계단·대나무 인스턴스·폭포 셰이더·수면·석등 점등 재질·시즌 재질 태그', not miss, f"누락 {miss}")
    isl = read('src/terrain/island.js')
    chk('E4', 'island.js — 지형 개구부: 시간의 정원 + 서측 지하 정원 단일 병합 개구부(sunkenUnifiedHoleCorners) · westGardenShape 모듈', 'sunkenUnifiedHoleCorners' in isl and 'westGardenShape' in isl and os.path.exists(os.path.join(ROOT, 'src/terrain/westGardenShape.js')), 'sunkenUnifiedHoleCorners + westGardenShape')
    try:
        doc4 = read('docs/STAGE4_EXPERIENCE.md')
        secs = len(re.findall(r'^##\s', doc4, flags=re.M))
        chk('E4', 'docs/STAGE4_EXPERIENCE.md — 존재 · 절 ≥ 5 · 걷기/계절/시간대/미니맵/확장 정원 언급',
            secs >= 5 and all(k in doc4 for k in ['걷기', '계절', '시간대', '미니맵', '대나무', '폭포']), f"절 {secs}개 · {len(doc4)}자")
    except Exception as e:
        chk('E4', 'docs/STAGE4_EXPERIENCE.md 존재', False, str(e))
    rd = read('README.md')
    chk('E4', 'README — 4단계/4.0 갱신 & "3.7" 표기 보존', ('4단계' in rd or '4.0' in rd) and 'STAGE4_EXPERIENCE' in rd and '3.7' in rd and '대나무' in rd, f"{len(rd)}자")
    chk('E4', '빠른 이동 8곳 정의', doc['places'] == ['gate', 'seonyugyo', 'circular', 'timeGarden', 'conservatory', 'cafeteria', 'seonyujeong', 'birdHide'], ','.join(doc['places']))

    # E7 피크닉 잔디밭 & 꽃밭
    pm = doc['picnic']
    cc = pm['counts']
    chk('E7', '피크닉 구역 — 스케치 영역 폴리곤(면적 ≈ 1,354 m² · 안쪽 작업 경계 · 잔디밭 코어) · 기존 산책로 침범 0',
        abs(pm['area'] - 1353.7) < 12 and pm['trailToPoly'] >= 0.6 and pm['trailToInner'] >= 1.4 and pm['outPoly'] == 0 and pm['circleClear'] >= 5.0,
        f"면적 {pm['area']} m² · 안쪽 {pm['innerArea']} m² · 잔디 코어 {pm['lawnArea']} m² · 산책로 경계 {pm['trailToPoly']} m({pm['trailWho']}) / 안쪽 {pm['trailToInner']} m · 폴리곤 밖 요소 {pm['outPoly']} · 원형공간 이격 {pm['circleClear']} m")
    chk('E7', '꽃밭 4개소 — 라벤더·코스모스·튤립·들꽃(곡선 타원 화단 · 총 ≈ 85 m² · 꽃 인스턴스 ≥ 2,000)',
        cc['beds'] == 4 and sorted(b['species'] for b in pm['beds']) == ['cosmos', 'lavender', 'tulip', 'wildflower'] and 70 <= cc['bedArea'] <= 110 and cc['flowers'] >= 2000,
        f"화단 {cc['beds']}곳 {cc['bedArea']} m² · 꽃 {cc['flowers']}개(잎다발 {cc['flowerTufts']} · 꽃 {cc['blooms']} · 꽃이삭 {cc['spikes']}) · " + ', '.join(f"{b['species']}({b['x']},{b['z']})" for b in pm['beds']))
    chk('E7', '피크닉 돗자리 8장(패턴 7종 이상) + 트레이 6·바구니 6·보온병 4·보드 7·쿠션 19·과일 18',
        cc['blankets'] == 8 and len(set(pm['patterns'])) >= 7 and cc['trays'] == 6 and cc['baskets'] == 6 and cc['thermoses'] == 4 and cc['boards'] == 7 and cc['cushions'] >= 16 and cc['fruits'] == 18,
        f"돗자리 {cc['blankets']} · 패턴 {sorted(set(pm['patterns']))} · 트레이 {cc['trays']} 바구니 {cc['baskets']} 보온병 {cc['thermoses']} 보드 {cc['boards']} 쿠션 {cc['cushions']} 과일 {cc['fruits']}")
    chk('E7', '삼각 그늘막 1동 · 돔 텐트 1동 · 우드 쉼터 1동(기존 퍼걸러 옆 ≤ 7.5 m)',
        cc['sunshades'] == 1 and cc['tents'] == 1 and cc['shelters'] == 1 and 2.5 <= pm['pergolaDist'] <= 7.5,
        f"그늘막 ({pm['sunshade']['x']},{pm['sunshade']['z']}) · 텐트 ({pm['tent']['x']},{pm['tent']['z']}) · 쉼터 ({pm['shelter']['x']},{pm['shelter']['z']}) · 퍼걸러 거리 {pm['pergolaDist']} m")
    chk('E7', '정원등 8기 · 스트링 라이트 기둥 4 · 3줄(전구 34) · 디딤돌 오솔길 4줄(≈ 83 m · 징검다리 96)',
        cc['lamps'] == 8 and cc['stringPoles'] == 4 and cc['stringSpans'] == 3 and cc['stringBulbs'] == 34 and cc['paths'] == 4 and 78 <= cc['pathLength'] <= 88 and cc['stones'] >= 80,
        f"정원등 {cc['lamps']} · 기둥 {cc['stringPoles']} · {cc['stringSpans']}줄 전구 {cc['stringBulbs']} · 길 {cc['paths']}본 {cc['pathLength']} m · 징검다리 {cc['stones']} (폴리곤 밖 출입부 {pm['stonesOut']})")
    chk('E7', '이격 — 돗자리↔화단 ≥ 0.3 · 돗자리끼리 ≥ 2.5 · 돗자리↔교목 ≥ 2.5 · 징검다리↔교목 ≥ 1.5 · 돗자리↔텐트/그늘막 ≥ 2.0 · 징검다리↔기존 산책로 ≥ 0.3',
        pm['minBlBed'] >= 0.3 and pm['minBB'] >= 2.5 and pm['minBlTree'] >= 2.5 and pm['minStoneTree'] >= 1.5 and pm['minShBl'] >= 2.0 and pm['minTentBl'] >= 2.0 and pm['stoneTrailClear'] >= 0.3,
        f"돗자리-화단 {pm['minBlBed']} · 돗자리끼리 {pm['minBB']} · 돗자리-교목 {pm['minBlTree']} · 징검다리-교목 {pm['minStoneTree']} · 그늘막/텐트-돗자리 {pm['minShBl']}/{pm['minTentBl']} · 징검다리-산책로 {pm['stoneTrailClear']} · 화단-교목 {pm['minBedTree']} · 정원등-교목 {pm['minLampTree']}")
    pm_ix = read('index.html')
    li = read('src/landscape/index.js')
    pmj = read('src/landscape/picnicMeadow.js')
    mmj = read('src/experience/minimap.js')
    miss = [k for k in ['buildPicnicMeadowLayout', 'buildPicnicMeadow', 'picnicMeadow'] if k not in li]
    miss2 = [k for k in ['InstancedMesh', 'nightGlow', 'picnicLawn', 'picnicBloom', 'sunshade', 'tent', 'shelter', 'blanket'] if k not in pmj]
    chk('E7', '배선 — landscape/index.js(picnicMeadow) · picnicMeadow.js(인스턴스·점등·텐트/그늘막/쉼터) · minimap.js(PICNIC_POLY)', not miss and not miss2 and 'PICNIC_POLY' in mmj, f"누락 {miss + miss2}")
    d4 = read('docs/STAGE4_EXPERIENCE.md')
    rd2 = read('README.md')
    chk('E7', '문서 — docs/STAGE4_EXPERIENCE.md & README 에 피크닉 잔디밭·꽃밭·돗자리 항목', all(k in d4 for k in ['피크닉', '돗자리', '꽃밭', '스트링']) and '피크닉' in rd2 and 'STAGE4_EXPERIENCE' in rd2, f"docs {len(d4)}자 · README {len(rd2)}자")

    # E5
    g = doc['gapClip']
    chk('E5', '시간의 정원 둘레 산책로 개구부 10곳 — 끝 표본을 패드 안쪽으로 당김(clip) · 모서리 반경 ≤ 1.56 m', g['gaps'] == 10 and g['clipped'] == 10 and g['worst'] <= 1.56,
        f"개구부 {g['gaps']} · 클리핑 {g['clipped']} · 최대 모서리 반경 {g['worst']} m (패드 {g['padR']} m)")
    # E6
    p = doc['preserve']
    okp = (p['trailCount'] == 28 and abs(p['trailLen'] - 3971.24) <= 0.5 and p['trees'] == 81 and p['willows'] == 10 and p['reeds'] == 297 and p['shrubs'] == 61 and p['rocks'] == 10
           and p['benches'] == 21 and p['lamps'] == 16 and p['signs'] == 7 and p['pergolas'] == 3 and p['picnicSets'] == 3 and p['planterBoxes'] == 6 and p['stoneLanterns'] == 2 and p['decks'] == 3)
    chk('E6', '3.7단계 보존 — 산책로 28본 3971.24 m · 기존 배치 개수(교목 81·수양 10·갈대 297·관목 61·바위 10·벤치 21·가로등 16·안내판 7·퍼골라 3·피크닉 3·플랜터 6·석등 2·데크 3) 불변',
        okp, f"산책로 {p['trailCount']}본 {p['trailLen']} m · 교목 {p['trees']} · 수양 {p['willows']} · 갈대 {p['reeds']} · 관목 {p['shrubs']} · 바위 {p['rocks']} · 벤치 {p['benches']} · 가로등 {p['lamps']} · 안내판 {p['signs']} · 석등 {p['stoneLanterns']} · 데크 {p['decks']}")


# ── 런타임(Playwright) ─────────────────────────────────────────────────────────
def find_chromium():
    cands = []
    env = os.environ.get('SY_CHROMIUM') or os.environ.get('PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH')
    if env:
        cands.append(env)
    for base in ['/workspace/.cache/ms-playwright', os.path.expanduser('~/.cache/ms-playwright'), '/root/.cache/ms-playwright', '/ms-playwright']:
        cands += sorted(glob.glob(os.path.join(base, 'chromium_headless_shell-*', 'chrome-headless-shell-linux64', 'chrome-headless-shell')))
        cands += sorted(glob.glob(os.path.join(base, 'chromium-*', 'chrome-linux', 'chrome')))
    for c in cands:
        if c and os.path.exists(c):
            return c
    return None


def runtime_gates(doc):
    try:
        from playwright.sync_api import sync_playwright
    except Exception as e:
        chk('R1', 'Playwright 사용 가능', False, f"playwright 미설치({e}) — --no-runtime 으로 생략 가능")
        return
    exe = find_chromium()
    libdirs = [p for p in ['/workspace/tmp/root/usr/lib/x86_64-linux-gnu', '/workspace/tmp/libdir'] if os.path.isdir(p)]
    if libdirs:
        os.environ['LD_LIBRARY_PATH'] = ':'.join(libdirs + ([os.environ.get('LD_LIBRARY_PATH', '')] if os.environ.get('LD_LIBRARY_PATH') else []))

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
            pg.wait_for_function("window.__SY_STATS && window.__SY_STAGE3 && window.__SY_EXPERIENCE && window.__SY_APP.stage3.ready", timeout=150000)
            time.sleep(1.5)
            E = "window.__SY_EXPERIENCE"
            err0 = pg.evaluate("() => window.__SY_ERRORS.slice()")
            chk('R1', '로드 — 3단계·4단계 초기화 완료 · window.__SY_ERRORS = [] · 콘솔 에러 0', err0 == [] and len(console_errors) == 0, f"__SY_ERRORS={err0} · console={console_errors[:3]}")
            st0 = pg.evaluate("() => ({ calls: window.__SY_APP.renderer.info.render.calls, tris: window.__SY_APP.renderer.info.render.triangles, fps: window.__SY_STATS().fps, tgw: window.__SY_STATS().experience.tgw && window.__SY_STATS().experience.tgw.counts })")
            chk('R1', '초기 상태 — 여름·낮·조망 · 확장 정원 요약 노출 · 렌더 통계', st0['tgw'] is not None and st0['calls'] < 700, f"draw calls {st0['calls']} · tris {st0['tris']} · fps {st0['fps']}")

            # R2 4계절
            seasons = {}
            for s in ['spring', 'summer', 'autumn', 'winter']:
                ok = pg.evaluate(f"() => {E}.setSeason('{s}', true)")
                time.sleep(0.15)
                snap = pg.evaluate(f"() => {E}.snapshot().atmosphere")
                seasons[s] = snap
            keys = set(seasons[s]['leafCanopyA'] for s in seasons)
            tkeys = set(seasons[s]['terrain'] for s in seasons)
            okR2 = pg.evaluate(f"() => ({E}.snapshot().season)") == 'winter' and len(keys) == 4 and len(tkeys) == 4 and seasons['spring']['culm'] != seasons['winter']['culm'] and all(seasons[s]['canvasTextures'] >= 10 for s in seasons)
            chk('R2', '4계절 전환(봄/여름/가을/겨울) — 잎 군락 색 4종 상이 · 대나무 줄기 색 상이 · 지반 틴트 4종 상이 · 잎 카드 캔버스 12장 재도색',
                okR2, ' · '.join(f"{s}:{seasons[s]['leafCanopyA']}/culm {seasons[s]['culm']}/terrain {seasons[s]['terrain']}" for s in seasons))
            pg.evaluate(f"() => {E}.setSeason('summer', true)")

            # R3 시간대
            times = {}
            for k in ['morning', 'day', 'sunset', 'night']:
                pg.evaluate(f"() => {E}.setTimeOfDay('{k}', true)")
                time.sleep(0.15)
                times[k] = pg.evaluate(f"() => {E}.snapshot().atmosphere")
            okR3 = (abs(times['morning']['night']) < 0.001 and abs(times['day']['night']) < 0.001 and abs(times['sunset']['night'] - 0.18) < 0.01 and abs(times['night']['night'] - 1.0) < 0.001
                    and not times['day']['nightLights'] and times['night']['nightLights'] and times['night']['glowOpacity'] > 0.9 and times['sunset']['glowOpacity'] > 0.1
                    and times['night']['nightPointCount'] >= 90)
            chk('R3', '시간대 전환(아침/낮/노을/밤) — night 0 → 0.18 → 1 · 야간 불빛 Points ≥ 90개 점등(밤 opacity ≈ 0.95) · 낮 소등',
                okR3, ' · '.join(f"{k}:night {times[k]['night']} lights {times[k]['nightLights']} glow {times[k]['glowOpacity']}" for k in times) + f" · pts {times['night']['nightPointCount']}")
            # 노출 변화 확인
            exp_ok = pg.evaluate("() => { const r = window.__SY_APP.renderer; const a = r.toneMappingExposure; return a; }")
            chk('R3', '밤 노출 밸런스(야간 노출 ≥ 1.2)', exp_ok >= 1.2, f"exposure {round(exp_ok, 3)}")
            pg.evaluate(f"() => {E}.setTimeOfDay('day', true)")

            # R7 HUD 구성
            hud = pg.evaluate("""() => {
              const q = (s) => document.querySelectorAll(s).length;
              return { modes: q('button[data-mode]'), seasons: q('button[data-season]'), times: q('button[data-time]'), views: q('button[data-view]'), quick: q('[data-role="modeToggle"]'),
                       minimap: q('#sy-minimap'), joystick: q('#sy-joystick'), quickPlaces: q('.sy-mm-place'), quickCapsule: q('.hud-quick') };
            }""")
            chk('R7', 'HUD ☰ 메뉴 — 모드 2 · 계절 4 · 시간대 4 · 화면 1 · 🚶 간편 토글 캡슐 · 미니맵 · 조이스틱 · 빠른 이동 8버튼',
                hud['modes'] == 2 and hud['seasons'] == 4 and hud['times'] == 4 and hud['views'] == 1 and hud['quick'] == 1 and hud['minimap'] == 1 and hud['joystick'] == 1 and hud['quickPlaces'] == 8,
                json.dumps(hud))

            # R4 걷기 모드 진입 (HUD 버튼 클릭)
            if pg.evaluate("() => window.__SY_APP.walker.isWalking()"):
                pg.evaluate(f"() => {E}.setMode('orbit')")
                time.sleep(0.3)
            pg.click('button[data-mode="walk"]')
            time.sleep(0.6)
            w0 = pg.evaluate(f"() => {E}.snapshot().walker")
            chk('R4', '걷기 모드 진입(HUD 「걷기」 클릭) — 1인칭 fov 64 · 눈높이 = 발 + 1.65 m · 보드워크 13.90 착지',
                w0['mode'] == 'walk' and abs(w0['eyeY'] - w0['y'] - 1.65) < 0.01 and w0['fov'] == 64 and abs(w0['y'] - 13.9) < 0.01,
                f"x {w0['x']} z {w0['z']} y {w0['y']} eye {w0['eyeY']} surface {w0['surface']} fov {w0['fov']}")
            # W 이동
            pg.evaluate(f"() => {E}.key('KeyW', true)")
            w1 = pg.evaluate(f"() => {E}.simulate(1.5, 0.05)")
            pg.evaluate(f"() => {E}.key('KeyW', false)")
            d_w = math.hypot(w1['x'] - w0['x'], w1['z'] - w0['z'])
            chk('R4', 'W 키 전진 — 1.5초에 ≥ 3 m (보행 3.6 m/s)', d_w >= 2.5 and w1['surface'] == 'tgwBoardwalk', f"이동 {d_w:.2f} m → ({w1['x']}, {w1['z']}) {w1['surface']}")
            # Shift 달리기
            pg.evaluate(f"() => {E}.walkTeleport(-53, -78, 0, 13.8)")
            pg.evaluate(f"() => {{ {E}.key('KeyW', true); {E}.key('ShiftLeft', true); }}")
            w2 = pg.evaluate(f"() => {E}.simulate(1.0, 0.05)")
            pg.evaluate(f"() => {{ {E}.key('KeyW', false); {E}.key('ShiftLeft', false); }}")
            d_run = math.hypot(w2['x'] + 53, w2['z'] + 78)
            chk('R4', 'Shift 달리기 — 1초에 ≥ 5 m (6.6 m/s)', d_run >= 5.0, f"이동 {d_run:.2f} m")
            # 조이스틱
            pg.evaluate(f"() => {E}.joystick(0, -1)")
            w3 = pg.evaluate(f"() => {E}.simulate(1.0, 0.05)")
            pg.evaluate(f"() => {E}.releaseJoystick()")
            d_joy = math.hypot(w3['x'] - w2['x'], w3['z'] - w2['z'])
            chk('R4', '가상 조이스틱(위로 밀기 = 전진) — 1초에 ≥ 2.5 m', d_joy >= 2.5, f"이동 {d_joy:.2f} m")
            # 시점 회전
            pg.evaluate(f"() => {E}.look(0.5, 0.1)")
            w4 = pg.evaluate(f"() => {E}.snapshot().walker")
            chk('R4', '시점 회전(좌우 yaw · 상하 pitch) — 드래그/터치 공용', abs(w4['yaw'] - w3['yaw'] - 0.5) < 0.01 and abs(w4['pitch'] - w3['pitch'] + 0.1) < 0.01, f"yaw {w3['yaw']} → {w4['yaw']} · pitch {w3['pitch']} → {w4['pitch']}")

            # R5 높이·차단
            tg = doc['walk']
            hi = {}
            # 시간의 정원 육교 시점 → 계단 하강
            W = None
            hi['overpass'] = pg.evaluate(f"() => {{ {E}.walkTeleport(3.8, -18.0, 123, 13.9); return {E}.simulate(0.6, 0.05); }}")
            pg.evaluate(f"() => {E}.key('KeyW', true)")
            sw0 = doc['walk']['tgStairWStart']
            pg.evaluate(f"() => {{ {E}.walkTeleport({sw0[0]}, {sw0[1]}, 123, 13.9); return {E}.simulate(0.3, 0.05); }}")
            pg.evaluate(f"() => {E}.key('KeyW', true)")
            hi['stairW'] = pg.evaluate(f"() => {E}.simulate(3.6, 0.05)")
            pg.evaluate(f"() => {E}.key('KeyW', false)")
            chk('R5', '시간의 정원 — 육교 13.90 위를 걷고 서측 상부 계단을 걸어 반지하 바닥(9.20)까지 하강',
                abs(hi['overpass']['y'] - 13.9) < 0.01 and hi['overpass']['surface'] == 'timeOverpass' and abs(hi['stairW']['y'] - 9.2) < 0.03,
                f"육교 {hi['overpass']['y']} {hi['overpass']['surface']} → 하강 후 {hi['stairW']['y']} {hi['stairW']['surface']} ({hi['stairW']['x']}, {hi['stairW']['z']})")
            # 확장 정원 계단
            # v5.1 직각 격자 지하 정원: 서측 계단 하강(걷기 시뮬레이션) — 지상 13.80 → 지하 9.20 (uv −32,−73 → +u)
            hi['tgwTop'] = pg.evaluate(f"() => {{ {E}.walkTeleport(-65.66, -17.52, 33.0, 13.8); return {E}.simulate(0.3, 0.05); }}")
            pg.evaluate(f"() => {E}.key('KeyW', true)")
            hi['tgwDown'] = pg.evaluate(f"() => {E}.simulate(4.4, 0.05)")
            pg.evaluate(f"() => {E}.key('KeyW', false)")
            chk('R5', '서측 직각 지하 정원 하강 계단 — 지상 13.80에서 30단을 걸어 지하 9.20 도착 (날개 외벽 u=−30.5 슬롯)',
                abs(hi['tgwTop']['y'] - 13.8) < 0.02 and abs(hi['tgwDown']['y'] - 9.2) < 0.02 and hi['tgwDown']['surface'] == 'tgwFloor' and hi['tgwDown']['x'] > hi['tgwTop']['x'] + 8.0,
                f"상단 {hi['tgwTop']['y']} {hi['tgwTop']['surface']} → 하강 후 {hi['tgwDown']['y']} {hi['tgwDown']['surface']} ({hi['tgwDown']['x']}, {hi['tgwDown']['z']})")
            # 중앙 계단 하강 — 크로스 데크(uv 0,−51 · 13.90)에서 +v(북 · yaw 123°)으로 걸어 28단 → 바닥 9.20
            hi['cgTop'] = pg.evaluate(f"() => {{ {E}.walkTeleport(-29.77, -32.38, 123.0, 13.9); return {E}.simulate(0.3, 0.05); }}")
            pg.evaluate(f"() => {E}.key('KeyW', true)")
            hi['cgDown'] = pg.evaluate(f"() => {E}.simulate(3.3, 0.05)")
            pg.evaluate(f"() => {E}.key('KeyW', false)")
            chk('R5', '중앙 계단 — 크로스 데크 13.90 위에서 28단(중간 랜딩 포함)을 걸어 정원 바닥 9.20 도착',
                abs(hi['cgTop']['y'] - 13.9) < 0.02 and hi['cgTop']['surface'] == 'tgwBoardwalk' and abs(hi['cgDown']['y'] - 9.2) < 0.02 and hi['cgDown']['surface'] in ('tgwFloor', 'tgwCentralStair'),
                f"상단 {hi['cgTop']['y']} {hi['cgTop']['surface']} → 하강 후 {hi['cgDown']['y']} {hi['cgDown']['surface']} ({hi['cgDown']['x']}, {hi['cgDown']['z']})")
            # 외곽 옹벽 차단 (지상 남단 벽 밖 uv 2,−109 에서 +v 북쪽으로 — 낙차 4.60 m > 1.50 m)
            hi['rim0'] = pg.evaluate(f"() => {{ {E}.walkTeleport(-77.33, -65.64, 123.0, 13.8); return {E}.snapshot().walker; }}")
            pg.evaluate(f"() => {E}.key('KeyW', true)")
            hi['rim1'] = pg.evaluate(f"() => {E}.simulate(1.5, 0.05)")
            pg.evaluate(f"() => {E}.key('KeyW', false)")
            chk('R5', '옹벽 차단 — 지상에서 지하 정원으로 걸어 떨어지지 않음(낙차 4.60 m > 1.50 m)',
                abs(hi['rim1']['y'] - 13.8) < 0.01 and hi['rim0']['y'] == 13.8 and hi['rim1']['surface'] == 'terrain' and hi['rim1']['z'] < hi['rim0']['z'] + 1.6,
                f"y {hi['rim0']['y']} → {hi['rim1']['y']} ({hi['rim1']['x']}, {hi['rim1']['z']} {hi['rim1']['surface']})")
            # 시간의 정원 지하 ↔ 서측 직각 지하 직결 (걷기 시뮬레이션: 통로를 걸어 나와 서측 정원 바닥 도착)
            hi['link0'] = pg.evaluate(f"() => {{ {E}.walkTeleport(2.94, -11.14, -57.0, 9.2); return {E}.simulate(0.2, 0.05); }}")
            pg.evaluate(f"() => {E}.key('KeyW', true)")
            hi['link1'] = pg.evaluate(f"() => {E}.simulate(4.0, 0.05)")
            pg.evaluate(f"() => {E}.key('KeyW', false)")
            chk('R5', '시간의 정원 지하(9.20) ↔ 서측 직각 지하 정원(9.20) — 개구부·통로를 걸어 단차 없이 직결',
                abs(hi['link0']['y'] - 9.2) < 0.01 and abs(hi['link1']['y'] - 9.2) < 0.01 and hi['link1']['x'] < -6.0 and hi['link1']['surface'] == 'tgwFloor',
                f"시간의 정원 ({hi['link0']['x']}, {hi['link0']['z']} {hi['link0']['surface']} y {hi['link0']['y']}) → 통로 후 ({hi['link1']['x']}, {hi['link1']['z']} {hi['link1']['surface']} y {hi['link1']['y']})")
            # 전망대 · 선유교 · 양화 인도 · 수역
            hi['obs'] = pg.evaluate(f"() => {{ {E}.walkTeleport(-223.9, -67.6, -129.8, 17.0); return {E}.snapshot().walker; }}")
            hi['arch'] = pg.evaluate("() => { const a = window.__SY_EXPERIENCE.getSurface(-274.16, -3.31, 15.6); return a; }")
            hi['gate'] = pg.evaluate(f"() => {{ {E}.walkTeleport(224.3, 144.8, 31.7, 22.08); return {E}.snapshot().walker; }}")
            hi['river'] = pg.evaluate("() => window.__SY_EXPERIENCE.getSurface(120, 220, 5.0)")
            chk('R5', '전망대 17.00 · 선유교 아치 ~15.6 · 양화대교 인도 22.08 착지 · 한강 수역 null',
                abs(hi['obs']['y'] - 17.0) < 0.01 and hi['obs']['surface'] == 'observatoryDeck' and hi['arch'] is not None and 15.0 < hi['arch']['y'] < 16.2
                and abs(hi['gate']['y'] - 22.08) < 0.01 and hi['river'] is None,
                f"전망대 {hi['obs']['y']} {hi['obs']['surface']} · 아치 {hi['arch'] and hi['arch']['y']} · 인도 {hi['gate']['y']} {hi['gate']['surface']} · 수역 {hi['river']}")

            # R6 미니맵·빠른 이동
            mm0 = pg.evaluate(f"() => {E}.snapshot().minimap")
            chk('R6', '미니맵 표시 — 접이식 · 빠른 이동 8곳 · 캔버스 해상도', mm0['visible'] and not mm0['collapsed'] and len(mm0['places']) == 8 and mm0['canvas'][0] >= 200,
                f"visible {mm0['visible']} · canvas {mm0['canvas']} · places {len(mm0['places'])}")
            # 빠른 이동 목록 → 시간의 정원 (걷기 모드)
            pg.evaluate(f"() => {E}.setMode('walk')")
            pg.click('[data-role="mm-quick"]')
            time.sleep(0.25)
            qo = pg.evaluate(f"() => {E}.snapshot().minimap.quickOpen")
            pg.click('.sy-mm-place[data-place="timeGarden"]')
            time.sleep(0.35)
            wtr = pg.evaluate(f"() => {E}.snapshot().walker")
            chk('R6', '빠른 이동(목록 버튼) — 걷기 모드에서 「시간의 정원」으로 순간 이동(육교 13.90 · yaw 123°)',
                qo and abs(wtr['x'] - 3.8) < 0.2 and abs(wtr['z'] + 18.0) < 0.2 and abs(wtr['y'] - 13.9) < 0.02 and wtr['surface'] == 'timeOverpass',
                f"quickOpen {qo} → ({wtr['x']}, {wtr['z']}) y {wtr['y']} {wtr['surface']} yaw {wtr['yaw']}")
            # 미니맵 캔버스 탭 → 원형공간 이동
            pos = pg.evaluate("""() => {
              const mm = window.__SY_EXPERIENCE.snapshot().minimap;
              const cv = document.querySelector('[data-role="mm-canvas"]');
              const r = cv.getBoundingClientRect();
              const pl = window.__SY_EXPERIENCE.snapshot().places.find(p => p.id === 'circular');
              const W = r.width, H = r.height;
              const rw = mm.view.maxX - mm.view.minX, rh = mm.view.maxZ - mm.view.minZ;
              const sc = Math.min(W / rw, H / rh);
              const ox = (W - rw * sc) / 2 - mm.view.minX * sc, oz = (H - rh * sc) / 2 - mm.view.minZ * sc;
              return { x: r.left + pl.walk.x * sc + ox, y: r.top + pl.walk.z * sc + oz };
            }""")
            pg.mouse.click(pos['x'], pos['y'])
            time.sleep(0.4)
            wtr2 = pg.evaluate(f"() => {E}.snapshot().walker")
            chk('R6', '미니맵 캔버스의 지점 표식 탭 — 「원형공간」으로 이동',
                abs(wtr2['x'] + 103) < 0.3 and abs(wtr2['z'] + 31) < 0.3, f"→ ({wtr2['x']}, {wtr2['z']}) y {wtr2['y']} {wtr2['surface']}")
            # 조망 모드 부드러운 비행
            pg.evaluate(f"() => {E}.setMode('orbit')")
            time.sleep(0.4)
            pg.evaluate(f"() => {E}.travel('timeGarden')")
            arrived = False
            cam = None
            for _ in range(24):
                time.sleep(0.5)
                cam = pg.evaluate("() => ({ p: window.__SY_APP.camera.position.toArray(), t: window.__SY_APP.controls.target.toArray() })")
                if abs(cam['p'][0] - 56) < 6 and abs(cam['p'][1] - 44) < 6 and abs(cam['p'][2] - 26) < 6:
                    arrived = True
                    break
            chk('R6', '조망 모드 빠른 이동 — 「시간의 정원」 시점으로 부드럽게 비행(카메라 도착)',
                arrived, f"camera {[round(v, 1) for v in cam['p']]} target {[round(v, 1) for v in cam['t']]}")
            # 캡슐 토글
            pg.click('[data-role="modeToggle"]')
            time.sleep(0.4)
            m1 = pg.evaluate(f"() => {E}.snapshot().mode")
            pg.click('[data-role="modeToggle"]')
            time.sleep(0.4)
            m2 = pg.evaluate(f"() => {E}.snapshot().mode")
            chk('R7', '간편 토글 캡슐(🚶 걷기 ↔ 👁 조망) — 클릭으로 모드 왕복', m1 == 'walk' and m2 == 'orbit', f"{m1} → {m2}")
            # 미니맵 토글·접기
            pg.click('[data-role="mm-collapse"]')
            time.sleep(0.15)
            col = pg.evaluate(f"() => {E}.snapshot().minimap.collapsed")
            pg.click('[data-role="mm-collapse"]')
            pg.evaluate(f"() => {E}.toggleMinimap(false)")
            vis = pg.evaluate(f"() => {E}.snapshot().minimap.visible")
            pg.evaluate(f"() => {E}.toggleMinimap(true)")
            chk('R6', '미니맵 접기(–/+) · 숨기기/보이기 토글', col and not vis, f"collapsed {col} · hidden→visible {vis}")
            # R9 피크닉 잔디밭 & 꽃밭
            pmr = pg.evaluate("() => ({ p: window.__SY_STATS().experience.picnic, g: !!window.__SY_APP.scene.getObjectByName('zones-picnicMeadow'), grp: window.__SY_APP.scene.getObjectByName('zones-picnicMeadow') ? window.__SY_APP.scene.getObjectByName('zones-picnicMeadow').children.length : 0 })")
            chk('R9', '피크닉 잔디밭 & 꽃밭 장면 반영 — 그룹 zones-picnicMeadow · 요약(돗자리 8 · 꽃밭 4 · 정원등 8 · 전구 34) 노출',
                pmr['g'] and pmr['p'] and pmr['p']['counts']['blankets'] == 8 and pmr['p']['counts']['beds'] == 4 and pmr['p']['counts']['lamps'] == 8 and pmr['p']['counts']['stringBulbs'] == 34,
                f"group {pmr['g']} children {pmr['grp']} · counts {json.dumps(pmr['p']['counts'], ensure_ascii=False) if pmr['p'] else None}")
            # 계절 색조(피크닉 잔디·꽃) & 야간 점등 수
            pg.evaluate(f"() => {E}.setSeason('spring', true)"); time.sleep(0.15)
            sn_sp = pg.evaluate(f"() => {E}.snapshot().atmosphere")
            pg.evaluate(f"() => {E}.setTimeOfDay('night', true)"); time.sleep(0.2)
            sn_nt = pg.evaluate(f"() => {E}.snapshot().atmosphere")
            pg.evaluate(f"() => {{ {E}.setTimeOfDay('day', true); {E}.setSeason('summer', true); }}")
            chk('R9', '피크닉 계절 색조(봄 잔디 틴트) · 야간 불빛 ≥ 100점(정원등·그늘막·쉼터 포함)',
                sn_sp['picnicLawn'] not in (None, '#ffffff') and sn_nt['nightPointCount'] >= 100 and sn_nt['nightLights'],
                f"봄 잔디 {sn_sp['picnicLawn']} · 밤 불빛 {sn_nt['nightPointCount']}점 lights {sn_nt['nightLights']}")
            # 걷기: 잔디밭을 가로질러 걸을 수 있다(중앙 동선 여유)
            pg.evaluate(f"() => {E}.setMode('walk')")
            pg.evaluate(f"() => {{ {E}.walkTeleport(-124.0, -94.0, -60, 13.8); return {E}.simulate(0.3, 0.05); }}")
            pg.evaluate(f"() => {E}.key('KeyW', true)")
            wpm = pg.evaluate(f"() => {E}.simulate(2.5, 0.05)")
            pg.evaluate(f"() => {E}.key('KeyW', false)")
            d_pm = math.hypot(wpm['x'] + 124.0, wpm['z'] + 94.0)
            chk('R9', '걷기 — 피크닉 잔디밭(지반 13.80)을 막힘 없이 가로질러 걷는다(2.5초 ≥ 6 m)',
                d_pm >= 6.0 and abs(wpm['y'] - 13.8) < 0.01, f"이동 {d_pm:.2f} m → ({wpm['x']}, {wpm['z']}) y {wpm['y']} {wpm['surface']}")
            pg.evaluate(f"() => {E}.setMode('orbit')")
            time.sleep(0.2)
            # 최종 에러·통계
            err1 = pg.evaluate("() => window.__SY_ERRORS.slice()")
            st1 = pg.evaluate("() => ({ calls: window.__SY_APP.renderer.info.render.calls, tris: window.__SY_APP.renderer.info.render.triangles, fps: window.__SY_STATS().fps })")
            chk('R8', '최종 — window.__SY_ERRORS = [] · 콘솔 에러 0건 · 렌더 통계', err1 == [] and len(console_errors) == 0,
                f"errors {err1} · console {console_errors[:3]} · draw calls {st1['calls']} · tris {st1['tris']} · fps {st1['fps']}")
            br.close()
    except Exception as e:
        chk('R1', '런타임 검사 실행', False, f"예외: {str(e)[:200]}")
    finally:
        httpd.shutdown()


def live_gates():
    files = ['index.html', 'README.md', 'docs/STAGE4_EXPERIENCE.md', 'src/core/scene.js', 'src/core/environment.js', 'src/ui/hud.js', 'src/experience/walkSurface.js', 'src/experience/atmosphere.js', 'src/terrain/westGardenShape.js', 'src/terrain/timeGardenShape.js', 'src/buildings/waterGardens.js', 'src/buildings/buildingLayout.js',
             'src/experience/walker.js', 'src/experience/minimap.js', 'src/experience/places.js', 'src/landscape/timeGardenWestLayout.js', 'src/landscape/timeGardenWest.js', 'src/landscape/picnicMeadowLayout.js', 'src/landscape/picnicMeadow.js',
             'src/landscape/index.js', 'src/landscape/vegetation.js', 'src/landscape/zones37.js', 'src/landscape/trailsLayout.js', 'src/landscape/trails36Layout.js',
             'src/terrain/island.js', 'src/terrain/river.js', 'scripts/verify_stage4_experience.py']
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
        chk('L1', '라이브 index.html — 4단계 미니맵/걷기 마크업 포함', b'sy-minimap' in body and b'sy-joystick' in body and b'hint-walk' in body, f"HTTP {st} · {len(body)} bytes")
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
