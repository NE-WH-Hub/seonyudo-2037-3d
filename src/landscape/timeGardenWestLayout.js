// 선유도 v2 — 5.1단계: 「시간의 정원 서측 통합 지하 정원」 **직각 격자 중정 + 중앙 계단** 형상·배치 단일 정의 (순수 JS · Three 의존 0)
//  · v5.0의 비정형 삼각형 구덩이·곡선 보드워크를 폐기하고, 시간의 정원 로컬 축(u, v)을 그대로 연장한
//    직각(orthogonal) 격자 중정 6개(중앙 계단 광장 · 수경·폭포 · 사계절 초화·허브 · 이끼·고사리 · 대나무길 · 계절 들꽃 계단 정원)로 재구성.
//  · 외벽·격벽·계단·수조·화단·판석·담쟁이·등기구 전부 u/v 축 정렬.
//  · 시간의 정원 서벽(v0 · u −6.2 … +6.2 · 폭 12.4 m) → 둘레 산책로(timeRing) 아래 통로(v −24.85) → 중앙 계단 광장(9.20) 단차 0 직결.
//  · 중앙 계단(폭 3.0 m · 28단 × 0.167857 m · 디딤판 0.30 m · 중간 랜딩 1.6 m · 상단 13.90 육교 데크 → 하단 9.20)
//    = 시간의 정원 육교 가로줄(u=+6.2)을 그대로 연장한 직선 목재 육교(격벽 위 13.90) + 크로스 데크(v=−51) 한가운데.
//  · 서측 하강 계단(30단 · 0.153333 × 0.32 · 폭 3.0 m)은 서측 날개 외벽(u=−30.5)과 나란히 정렬한 직각 슬롯.
//  · 이 모듈의 값을 timeGardenWest.js(빌더) · walkSurface.js(걷기) · 검증 스크립트(quickjs)가 함께 읽는다.

import { yFromEL, DESIGN_EL } from '../config/datum.js';
import { TG_SHAPE, tgWorld, tgUV } from '../terrain/timeGardenShape.js';
import {
  WEST_PIT, GRID, PIT_UV, PIT_POLY, PIT_AREA, PIT_CONN_A, PIT_CONN_B, PIT_CONN_MOUTH_A, PIT_CONN_MOUTH_B,
  inPitUV, inWestPit, distToPitEdgeUV, pitWallEdgesUV,
} from '../terrain/westGardenShape.js';

const twR2_ = (v) => +v.toFixed(2);
const twR3_ = (v) => +v.toFixed(3);

const TW_GROUND = yFromEL(DESIGN_EL.parkTop);   // 13.80
const TW_FLOOR = WEST_PIT.floorY;               // 9.20
const TW_DECK_Y = WEST_PIT.deckTopY;            // 13.90
const TW_DECK_HALF = WEST_PIT.deckHalf;         // 1.30
const TW_PART_TOP = WEST_PIT.partTopY;          // 13.62
const TW_PART_T = WEST_PIT.partT;               // 0.45
const TW_G = GRID;

// ── 1) 서측 하강 계단 (서측 날개 외벽 u=−30.5 슬롯 · +u 동쪽으로 하강 · 13.80 → 9.20) ─────────────
const TW_STAIR_W = Object.freeze({
  id: 'tgwWestStairs', axis: 'u',
  topU: TW_G.uWing,                 // −30.5 (외벽 안쪽 면 = 슬롯 상단)
  v0: -74.5, v1: -71.5, width: 3.0, halfW: 1.5,
  topY: TW_GROUND, bottomY: TW_FLOOR, steps: 30, tread: 0.32, run: 9.60,
  riser: (TW_GROUND - TW_FLOOR) / 30,  // 0.153333…
  bottomU: TW_G.uWing + 9.60,       // −20.90
  bottomPadLen: 1.4,
  topLanding: { u0: TW_G.uWing - 2.0, u1: TW_G.uWing, v0: -74.5, v1: -71.5, y: TW_GROUND + 0.02 },
});

// ── 2) 중앙 계단 (중앙 계단 광장 한가운데 · 육교 크로스 데크 13.90 → 바닥 9.20 · +v(북) 방향 하강) ──
//   폭 3.0 m · 2플라이트 × 14단 (단높이 · 디딤판 모두 시간의 정원 계단과 동일 0.167857 / 0.30) · 중간 랜딩 1.6 m
const TW_STAIR_C = Object.freeze({
  id: 'tgwCentralStair', axis: 'v',
  u0: -1.5, u1: 1.5, width: 3.0, halfW: 1.5,
  vTop: -49.7,                   // 크로스 데크(v −52.3…−49.7) 북쪽 가장자리 = 계단 꼭대기
  topY: TW_DECK_Y, bottomY: TW_FLOOR, drop: TW_DECK_Y - TW_FLOOR,   // 4.70
  stepsPerFlight: 14, flights: 2, steps: 28,
  riser: (TW_DECK_Y - TW_FLOOR) / 28,  // 0.167857…
  tread: 0.30, flightRun: 14 * 0.30, landingRun: 1.6,
  landingY: TW_DECK_Y - 14 * ((TW_DECK_Y - TW_FLOOR) / 28),      // 11.55
  run: 14 * 0.30 * 2 + 1.6,      // 10.00
  vBottom: -49.7 + 10.0,         // −39.70
  padLen: 1.4,                   // 하단 판석 패드 v −39.70 … −38.30
  vPadEnd: -49.7 + 10.0 + 1.4,   // −38.30
  cheekT: 0.28, cheekH: 0.30,    // 양측 콘크리트 체크벽(폭 0.28 · 계단면 위로 0.30 돌출)
});

// ── 3) 상부 목재 육교 (시간의 정원 육교와 동일 제원 · 격벽 상단 13.62 위에 얹힌다) ─────────────────
//   · N arm  : u=+6.2 (시간의 정원 가로 육교 timeBridgeH 와 같은 선) · v −22.9(timeRing 개구부) → −49.7
//   · Cross  : v=−51.0 (pvc 격벽) · u −7.5 … +7.5 · 중앙 계단 상단(북쪽 난간 중앙 개구) · 동쪽으로 N arm 과 이어짐
const TW_DECK_SEGS = [
  {
    id: 'tgwDeckCross', axis: 'u', coord: TW_G.vCross, a0: -7.5, a1: 7.5, half: TW_DECK_HALF, topY: TW_DECK_Y,
    railGaps: { v1: [{ c: 0.0, half: 1.75 }, { c: 6.2, half: 1.4 }], v0: [] },   // v1(+v) 면: 계단 입구 · N arm 합류부
  },
  {
    id: 'tgwDeckN', axis: 'v', coord: TW_G.uC1, a0: -49.7, a1: -22.9, half: TW_DECK_HALF, topY: TW_DECK_Y,
    railGaps: { u0: [], u1: [] },
  },
];

// ── 4) 내부 격벽 (노출 콘크리트 · 바닥 → 13.62 · 개구부 2.6×2.35 m · 시간의 정원 격벽과 동일) ────────
//   axis 'v' = u 고정·v 방향 벽 / axis 'u' = v 고정·u 방향 벽
const TW_PARTITION_DEFS = [
  { id: 'pu0', axis: 'v', coord: TW_G.uC0, from: TW_G.vTop, to: TW_G.vB1, openings: [
    { at: -33.0, w: 2.6, h: 2.35 }, { at: -52.0, w: 2.6, h: 2.35 },          // 이끼·고사리 중정
    { at: -73.0, w: 2.6, h: 2.35 }, { at: -79.5, w: 2.6, h: 2.35 },          // 대나무길 중정
  ] },
  { id: 'pu1', axis: 'v', coord: TW_G.uC1, from: TW_G.vTop, to: TW_G.vB1, openings: [
    { at: -30.0, w: 2.6, h: 2.35 }, { at: -42.0, w: 2.6, h: 2.35 },          // 수경·폭포 중정
    { at: -55.5, w: 2.6, h: 2.35 }, { at: -66.0, w: 2.6, h: 2.35 }, { at: -75.5, w: 2.6, h: 2.35 },   // 사계절 초화·허브 중정
  ] },
  { id: 'pvc', axis: 'u', coord: TW_G.vCross, from: TW_G.uC0, to: TW_G.uC1, openings: [
    { at: -4.15, w: 2.2, h: 2.35 }, { at: 4.15, w: 2.2, h: 2.35 },           // 중앙 계단 양옆 통로
  ] },
  { id: 'pvw2', axis: 'u', coord: TW_G.vWing, from: TW_G.uW, to: TW_G.uC0, openings: [
    { at: -12.3, w: 2.8, h: 2.6 },                                           // 이끼·고사리 → 대나무길
  ] },
  { id: 'pve', axis: 'u', coord: TW_G.vWater, from: TW_G.uC1, to: TW_G.uE, openings: [
    { at: 8.2, w: 2.6, h: 2.35 }, { at: 16.6, w: 3.0, h: 2.6 }, { at: 24.6, w: 2.6, h: 2.35 },   // 수경 → 사계절 초화·허브
  ] },
  { id: 'pvs1', axis: 'u', coord: TW_G.vB1, from: -14.0, to: 20.0, openings: [
    { at: -9.0, w: 2.6, h: 2.35 }, { at: 0.0, w: 3.0, h: 2.6 }, { at: 16.6, w: 2.8, h: 2.6 },      // → 계절 들꽃 계단 정원
  ] },
  { id: 'pvs2', axis: 'u', coord: TW_G.vB2, from: -10.0, to: 15.0, openings: [
    { at: -5.0, w: 2.6, h: 2.35 }, { at: 8.0, w: 2.6, h: 2.35 },                                    // 1단 → 2단
  ] },
];

function twPartitionBoxes(p) {
  const baseY = TW_FLOOR - 0.15, topY = TW_PART_TOP;
  const ops = p.openings.slice().sort((a, b) => a.at - b.at);
  const boxes = [];
  let cur = p.from;
  for (const o of ops) {
    const oa = o.at - o.w / 2, ob = o.at + o.w / 2;
    if (oa - cur > 0.06) boxes.push({ a0: twR3_(cur), a1: twR3_(oa), y0: twR3_(baseY), y1: twR3_(topY), kind: 'solid' });
    boxes.push({ a0: twR3_(oa), a1: twR3_(ob), y0: twR3_(TW_FLOOR + o.h), y1: twR3_(topY), kind: 'lintel' });
    cur = ob;
  }
  if (p.to - cur > 0.06) boxes.push({ a0: twR3_(cur), a1: twR3_(p.to), y0: twR3_(baseY), y1: twR3_(topY), kind: 'solid' });
  return boxes;
}

// ── 5) 외곽 옹벽(개구부 = 안쪽 면) · 슬롯 컷 · 게이트(육교 진입부 낮은 받침벽) · 난간 ────────────────
const TW_STAIR_SLOT = [TW_STAIR_W.v0, TW_STAIR_W.v1];                 // v −74.5 … −71.5 (west wall u=−30.5)
const TW_DECK_GATE = [TW_G.uC1, TW_G.uC1 + TW_DECK_HALF + 0.4];   // u 6.2 … 7.9 (정북 외벽 v=−24.85 — 통로 동쪽 입구 모서리부터)
function twIsWestWallEdge(e) { return e.axis === 'v' && Math.abs(e.a[0] - TW_G.uWing) < 0.01 && Math.min(e.a[1], e.b[1]) <= TW_STAIR_W.v0 + 0.01 && Math.max(e.a[1], e.b[1]) >= TW_STAIR_W.v1 - 0.01; }
function twIsTopGateEdge(e) { return e.axis === 'u' && Math.abs(e.a[1] - TW_G.vTop) < 0.01 && Math.abs(e.b[1] - TW_G.vTop) < 0.01 && Math.min(e.a[0], e.b[0]) <= TW_DECK_GATE[0] + 0.01 && Math.max(e.a[0], e.b[0]) >= TW_DECK_GATE[1] - 0.01; }

function twBuildWallEdges() {
  const raw = pitWallEdgesUV();
  const out = [];
  for (const e of raw) {
    if (e.kind !== 'wall') { out.push(Object.assign({ id: 'edge' + out.length }, e)); continue; }
    if (twIsWestWallEdge(e)) {
      // u=−30.5 서벽 — 계단 슬롯 v −74.5…−71.5 만큼 끊어 두 조각 (a.y → b.y 방향 정규화)
      const lo = [TW_G.uWing, TW_STAIR_W.v0], hi = [TW_G.uWing, TW_STAIR_W.v1];
      const aLow = e.a[1] < e.b[1] ? e.a : e.b, aHigh = e.a[1] < e.b[1] ? e.b : e.a;
      const put = (p, q) => out.push({ id: 'edge' + out.length, i: e.i, a: p, b: q, len: twR3_(Math.hypot(q[0] - p[0], q[1] - p[1])), ry: twR3_(Math.atan2(-(q[1] - p[1]), q[0] - p[0])), nu: e.nu, nv: e.nv, kind: 'wall', axis: e.axis });
      put(aLow, lo); put(hi, aHigh);
      continue;
    }
    if (twIsTopGateEdge(e)) {
      // 정북 외벽(v=−24.85) — 육교 진입 게이트 u 4.5…7.9 는 낮은 받침벽(13.62 · 코핑·난간 없음)
      const aLow = e.a[0] < e.b[0] ? e.a : e.b, aHigh = e.a[0] < e.b[0] ? e.b : e.a;
      const g0 = [TW_DECK_GATE[0], TW_G.vTop], g1 = [TW_DECK_GATE[1], TW_G.vTop];
      if (Math.hypot(g0[0] - aLow[0], g0[1] - aLow[1]) > 0.05) out.push({ id: 'edge' + out.length, i: e.i, a: aLow, b: g0, len: twR3_(Math.hypot(g0[0] - aLow[0], g0[1] - aLow[1])), ry: e.ry, nu: e.nu, nv: e.nv, kind: 'wall', axis: e.axis });
      out.push({ id: 'gateLow', i: e.i, a: g0, b: g1, len: twR3_(Math.hypot(g1[0] - g0[0], g1[1] - g0[1])), ry: e.ry, nu: e.nu, nv: e.nv, kind: 'gateLow', axis: e.axis });
      if (Math.hypot(aHigh[0] - g1[0], aHigh[1] - g1[1]) > 0.05) out.push({ id: 'edge' + out.length, i: e.i, a: g1, b: aHigh, len: twR3_(Math.hypot(aHigh[0] - g1[0], aHigh[1] - g1[1])), ry: e.ry, nu: e.nu, nv: e.nv, kind: 'wall', axis: e.axis });
      continue;
    }
    out.push(Object.assign({ id: 'edge' + out.length }, e));
  }
  return out;
}

// ── 6) 중정(court) 구획 — 직각 격자 ──────────────────────────────────────────────────────────────
const TW_COURTS = [
  { id: 'stair', label: '중앙 계단 광장', u0: -6.2, u1: 6.2, v0: -84.0, v1: -24.85 },
  { id: 'water', label: '수경·폭포 중정', u0: 6.2, u1: 27.0, v0: -48.0, v1: -24.85 },
  { id: 'flower', label: '사계절 초화·허브 중정', u0: 6.2, u1: 27.0, v0: -84.0, v1: -48.0 },
  { id: 'moss', label: '이끼·고사리 중정', u0: -18.0, u1: -6.2, v0: -64.0, v1: -24.85 },
  { id: 'bamboo', label: '대나무길 중정', u0: -30.5, u1: -6.2, v0: -84.0, v1: -64.0 },
  { id: 'steps', label: '계절 들꽃 계단 정원', u0: -14.0, u1: 20.0, v0: -106.0, v1: -84.0, rects: [[-14, 20, -95, -84], [-10, 15, -106, -95]] },
];

// ── 7) 화강암 판석 보행 동선 (uv 직사각형 · 상면 TW_FLOOR + 0.06) ─────────────────────────────────────
const twPath = (id, u0, u1, v0, v1, extra) => Object.assign({ id, u0, u1, v0, v1, top: TW_FLOOR + 0.06, kind: 'granite' }, extra || {});
const TW_PATHS = [
  // 진입 통로(시간의 정원 개구부 → timeRing 아래 → 중앙 계단 광장) — 바닥 연속 판석
  twPath('corridorFloor', -6.2, 6.2, -24.85, -20.475, { top: TW_FLOOR + 0.05 }),
  // ① 중앙 계단 광장
  twPath('cArrival', -4.8, 4.8, -28.8, -24.85),
  twPath('cAxisN', -1.7, 1.7, -38.3, -28.8),
  twPath('cStairPad', -2.0, 2.0, -39.7, -38.3),
  twPath('cSideW', -5.35, -2.85, -53.6, -38.3),
  twPath('cSideE', 2.85, 5.35, -53.6, -38.3),
  twPath('cCrossPadS', -5.35, 5.35, -53.6, -52.3),
  twPath('cAxisS', -1.5, 1.5, -84.3, -53.6),
  // ⑥ 계절 들꽃 계단 정원 (1단 · 2단)
  twPath('sAxis', -1.5, 1.5, -102.4, -84.3),
  twPath('sEastAxis', 15.4, 17.8, -94.3, -84.3),
  twPath('sGalleryN', -13.6, 19.6, -86.6, -84.3),
  twPath('sGalleryS', -13.6, 19.6, -94.8, -92.8),
  twPath('sGallery2', -9.6, 14.6, -97.2, -95.3),
  twPath('sPlaza', -6.4, 6.4, -105.9, -102.4),
  // ② 수경·폭포 중정
  twPath('wEntryN', 6.4, 11.9, -31.2, -28.8, { top: TW_FLOOR + 0.05 }),
  twPath('wEntryS', 6.4, 10.2, -43.1, -40.9, { top: TW_FLOOR + 0.05 }),
  twPath('wBankN', 11.9, 22.6, -30.8, -28.6),
  twPath('wBankW', 10.2, 12.4, -44.2, -30.8),
  twPath('wBankS1', 16.2, 22.6, -37.2, -35.1),
  twPath('wBankS2', 22.6, 26.9, -38.4, -36.5),
  // ③ 사계절 초화·허브 중정
  twPath('fGalleryN', 6.4, 26.9, -50.4, -48.3),
  twPath('fAxis', 15.4, 17.8, -84.3, -50.4),
  twPath('fCross1', 6.4, 26.9, -56.5, -54.5),
  twPath('fBand2', 6.4, 26.9, -68.8, -63.2),
  twPath('fCross3', 6.4, 26.9, -77.5, -75.5),
  twPath('fPlazaPad', 13.4, 19.8, -67.0, -65.0, { top: TW_FLOOR + 0.07 }),
  // ⑤ 대나무길 중정 — 계단 하단 광장(테라스)
  twPath('bTerrace', -30.25, -6.4, -75.4, -70.6),
];
// 흰자갈·마사토 길 (좌우에 낮은 화강암 연석)
const TW_GRAVEL_PATHS = [
  { id: 'mNS', u0: -13.0, u1: -11.0, v0: -63.9, v1: -29.0 },
  { id: 'mEW1', u0: -17.4, u1: -6.4, v0: -34.0, v1: -32.0 },
  { id: 'mEW2', u0: -17.4, u1: -6.4, v0: -53.0, v1: -51.0 },
  { id: 'bNS', u0: -13.3, u1: -11.3, v0: -83.7, v1: -63.9 },
  { id: 'bPadS', u0: -11.3, u1: -6.4, v0: -80.6, v1: -78.4 },
];
// 바닥 피복(낙엽·이끼·마사토) 직사각형 오버레이
const TW_GROUND_COVER = [
  { id: 'mossFloor', kind: 'leaves', u0: -17.8, u1: -6.4, v0: -63.9, v1: -25.1 },
  { id: 'bambooFloor', kind: 'leaves', u0: -30.25, u1: -6.4, v0: -83.8, v1: -64.0 },
];

// ── 8) 화단(raised bed) — 화강암 연석 0.14 × 0.30 m · 토양 상면 9.47 ───────────────────────────────
const TW_BED_CURB = 0.14, TW_BED_H = 0.30, TW_BED_SOIL_TOP = TW_FLOOR + 0.27;
const TW_BEDS = [];
function twAddBed(id, court, u0, u1, v0, v1, theme, tint) {
  TW_BEDS.push({ id, court, u0: twR2_(u0), u1: twR2_(u1), v0: twR2_(v0), v1: twR2_(v1), theme, tint: tint == null ? TW_BEDS.length % 4 : tint });
}

// ── 9) 수경 (수경·폭포 중정 + 남단 벽천) ───────────────────────────────────────────────────────────
const TW_WATER_Y = TW_FLOOR + 0.135;       // 9.335
const TW_POND_RECTS = [
  { u0: 22.6, u1: 26.9, v0: -36.4, v1: -29.8 },    // 폭포 앞 큰 수조 (basin)
  { u0: 12.4, u1: 22.6, v0: -35.0, v1: -31.0 },    // 긴 반영 연못 (long arm)
  { u0: 12.4, u1: 16.2, v0: -43.0, v1: -31.0 },    // 남쪽 L자 팔 (south arm)
];
const TW_POND_OUTLINE = [
  [12.4, -43.0], [16.2, -43.0], [16.2, -35.0], [22.6, -35.0], [22.6, -36.4],
  [26.9, -36.4], [26.9, -29.8], [22.6, -29.8], [22.6, -31.0], [12.4, -31.0],
];
const TW_WATERFALL = Object.freeze({
  uFace: 26.90, vC: -32.7, width: 3.4, topY: TW_GROUND, bottomY: 9.40, drop: TW_GROUND - 9.40,
  v0: -34.4, v1: -31.0, sheetU: 26.78,
  lips: [12.65, 11.35, 10.20],     // 직각 캐스케이드 3단 물받이 돌턱
  foam: { u: 25.9, v: -32.7, r: 2.2 },
});
// ── 디딤돌 · 최소 목재 다리 (결정론적 고정값 — walkData 가 레이아웃 호출 없이도 읽는다) ───────────
const TW_STEPPING = (() => {
  const out = [];
  // A: 긴 반영 연못 동쪽 단면 (u=21.3) — 6개
  for (let k = 0; k < 6; k++) {
    const t = k / 5;
    out.push({ u: twR2_(21.3 + (k % 2 ? 0.12 : -0.10)), v: twR2_(-30.6 - t * 4.8), r: k % 2 ? 0.44 : 0.40, y: twR3_(TW_FLOOR + 0.30), ry: twR3_(k * 1.1) });
  }
  // B: 남쪽 L자 팔 단면 (v=−39.0) — 5개
  for (let k = 0; k < 5; k++) {
    const t = k / 4;
    out.push({ u: twR2_(12.0 + t * 4.6), v: twR2_(-39.0 + (k % 2 ? 0.12 : -0.10)), r: k % 2 ? 0.43 : 0.40, y: twR3_(TW_FLOOR + 0.30), ry: twR3_(k * 1.5) });
  }
  return out;
})();
const TW_BRIDGE = Object.freeze({ u0: 17.0, u1: 19.2, v0: -35.6, v1: -30.2, deckY: TW_FLOOR + 0.38, len: 5.4, wid: 2.2 });   // 최소 목재 다리

const TW_FOUNTAIN = Object.freeze({
  u0: -2.4, u1: 2.4, v0: -105.7, v1: -103.4,      // 남측 2단 끝 · 중앙 축 종점 수조
  sheetV: -105.90, width: 2.6, topY: TW_GROUND, bottomY: 9.42, uC: 0.0,
  foam: { u: 0.0, v: -104.7, r: 1.3 },
});

// ── 유틸 ──────────────────────────────────────────────────────────────────────────────────────
function twRand32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function twInRect(u, v, r, m) {
  const mm = m || 0;
  return u >= r.u0 - mm && u <= r.u1 + mm && v >= r.v0 - mm && v <= r.v1 + mm;
}
function twDistToRect(u, v, r) {
  const du = Math.max(r.u0 - u, 0, u - r.u1), dv = Math.max(r.v0 - v, 0, v - r.v1);
  return Math.hypot(du, dv);
}
function twPointInOutline(u, v, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0], vi = poly[i][1], xj = poly[j][0], vj = poly[j][1];
    if (((vi > v) !== (vj > v)) && (u < ((xj - xi) * (v - vi)) / (vj - vi) + xi)) inside = !inside;
  }
  return inside;
}
function twPondDist(u, v) {
  // 연못(직사각 조합) 바깥 거리 (음수 = 안)
  let inside = false, best = Infinity;
  for (const r of TW_POND_RECTS) { if (twInRect(u, v, r)) inside = true; best = Math.min(best, twDistToRect(u, v, r)); }
  return inside ? -best : best;
}
function twStairCFootprint(u, v, m) {
  const mm = m || 0;
  return u >= TW_STAIR_C.u0 - TW_STAIR_C.cheekT - mm && u <= TW_STAIR_C.u1 + TW_STAIR_C.cheekT + mm && v <= TW_STAIR_C.vTop + mm && v >= TW_STAIR_C.vPadEnd - mm;
}
function twStairWFootprint(u, v, m) {
  const mm = m || 0;
  return v >= TW_STAIR_W.v0 - 0.36 - mm && v <= TW_STAIR_W.v1 + 0.36 + mm && u >= TW_STAIR_W.topU - 2.0 - mm && u <= TW_STAIR_W.bottomU + TW_STAIR_W.bottomPadLen + mm;
}

// ── 메인 레이아웃 ──────────────────────────────────────────────────────────────────────────────
export function buildTimeGardenWestLayout(L) {
  const rand = twRand32(20370102);

  // ① 외곽 벽 · 난간
  const wallEdges = twBuildWallEdges();
  const wallsLen = wallEdges.filter((e) => e.kind === 'wall' || e.kind === 'gateLow').reduce((a, e) => a + e.len, 0);
  const rimRail = [];
  for (const e of wallEdges) {
    if (e.kind !== 'wall') continue;
    rimRail.push({
      id: 'rim' + rimRail.length, kind: 'rim',
      a: [twR2_(e.a[0] + e.nu * 0.225), twR2_(e.a[1] + e.nv * 0.225)],
      b: [twR2_(e.b[0] + e.nu * 0.225), twR2_(e.b[1] + e.nv * 0.225)],
      baseY: WEST_PIT.wallTopY,
    });
  }

  // ② 격벽
  const partitions = TW_PARTITION_DEFS.map((p) => {
    const boxes = twPartitionBoxes(p);
    return {
      id: p.id, axis: p.axis, coord: p.coord, from: p.from, to: p.to, thickness: TW_PART_T,
      topY: TW_PART_TOP, baseY: TW_FLOOR - 0.15, openings: p.openings.map((o) => Object.assign({}, o)), boxes,
    };
  });

  // ③ 화단 배치
  TW_BEDS.length = 0;
  // ① 중앙 계단 광장 — 계단 양옆 화단 2 + 남측 축 양옆 화단 4
  twAddBed('stFlankW', 'stair', -5.7, -2.2, -37.6, -29.8, 'fernLow', 2);
  twAddBed('stFlankE', 'stair', 2.2, 5.7, -37.6, -29.8, 'fernLow', 3);
  twAddBed('stSW1', 'stair', -5.5, -2.2, -66.8, -55.2, 'flower', 0);
  twAddBed('stSW2', 'stair', -5.5, -2.2, -82.8, -68.4, 'flower', 1);
  twAddBed('stSE1', 'stair', 2.2, 5.5, -66.8, -55.2, 'flower', 2);
  twAddBed('stSE2', 'stair', 2.2, 5.5, -82.8, -68.4, 'flower', 3);
  // ③ 사계절 초화·허브 중정 — 4줄 × 좌우 × 2 = 16 화단 (04 계절 테마 순환)
  {
    const rows = [[-54.4, -50.5], [-63.1, -56.6], [-75.4, -68.9], [-83.9, -77.6]];
    const blocks = [[6.9, 14.8], [18.4, 26.3]];
    let bi = 0;
    for (let ri = 0; ri < rows.length; ri++) {
      for (let si = 0; si < 2; si++) {
        for (let k = 0; k < 2; k++) {
          const u0 = blocks[si][0] + k * 4.3, u1 = u0 + 3.6;
          const v0 = rows[ri][0] + 0.4, v1 = rows[ri][1] - 0.4;
          twAddBed('fl_' + ri + '_' + si + '_' + k, 'flower', u0, u1, v0, v1, 'herbFlower', (ri + si + k) % 4);
          bi++;
        }
      }
    }
  }
  // ⑥ 계절 들꽃 계단 정원 — 1단 4 + 2단 5 = 9 화단
  twAddBed('sp1W1', 'steps', -13.2, -8.2, -92.4, -87.0, 'meadow', 0);
  twAddBed('sp1W2', 'steps', -7.7, -2.7, -92.4, -87.0, 'meadow', 1);
  twAddBed('sp1M1', 'steps', 2.3, 8.3, -92.4, -87.0, 'meadow', 2);
  twAddBed('sp1M2', 'steps', 8.8, 14.8, -92.4, -87.0, 'meadow', 3);
  twAddBed('sp2W', 'steps', -9.2, -2.0, -100.8, -98.2, 'meadow', 1);
  twAddBed('sp2E1', 'steps', 2.0, 9.2, -100.8, -98.2, 'meadow', 2);
  twAddBed('sp2E2', 'steps', 9.6, 14.4, -100.8, -98.2, 'meadow', 0);
  twAddBed('sp2CW', 'steps', -9.2, -6.9, -105.8, -102.8, 'meadow', 3);
  twAddBed('sp2CE', 'steps', 6.9, 9.2, -105.8, -102.8, 'meadow', 1);

  // ④ 스테핑 스톤 · 목교 (모듈 상수 TW_STEPPING · TW_BRIDGE)
  const stepping = TW_STEPPING, bridge = TW_BRIDGE;

  // ⑤ 수생식물 · 수련
  const aquatics = [];
  {
    // 큰 수조(B)의 수련·연꽃 (폭포 낙하선 v −32.7±0.9 와 포말 회피)
    const rnd = twRand32(7711);
    let n = 0, tries = 0;
    while (n < 20 && tries++ < 300) {
      const u = 23.2 + rnd() * 3.2, v = -35.9 + rnd() * 5.5;
      if (!twInRect(u, v, TW_POND_RECTS[0], -0.35)) continue;
      if (Math.abs(v - TW_WATERFALL.vC) < 1.0 && u > 25.0) continue;
      aquatics.push({ kind: n % 6 === 0 ? 'lotus' : 'lily', u: twR2_(u), v: twR2_(v), y: twR3_(TW_WATER_Y + 0.012), s: twR3_(0.26 + rnd() * 0.22), rot: twR3_(rnd() * 6.28) });
      n++;
    }
    // 긴 팔(L) 서쪽 6 + 남쪽 팔(S) 5
    n = 0; tries = 0;
    while (n < 7 && tries++ < 200) {
      const u = 13.0 + rnd() * 3.0, v = -36.0 - rnd() * 6.2;
      if (!twInRect(u, v, TW_POND_RECTS[2], -0.4)) continue;
      if (Math.abs(u - 14.3) < 0.9 && Math.abs(v + 39.0) < 0.9) continue;      // 디딤돌 선 회피
      aquatics.push({ kind: n % 5 === 0 ? 'lotus' : 'lily', u: twR2_(u), v: twR2_(v), y: twR3_(TW_WATER_Y + 0.012), s: twR3_(0.24 + rnd() * 0.2), rot: twR3_(rnd() * 6.28) });
      n++;
    }
    n = 0; tries = 0;
    while (n < 5 && tries++ < 200) {
      const u = 16.8 + rnd() * 5.0, v = -34.6 + rnd() * 3.2;
      if (!twInRect(u, v, TW_POND_RECTS[1], -0.4)) continue;
      if (Math.abs(u - 18.1) < 1.2) continue;                                  // 목교 회피
      if (Math.abs(u - 21.3) < 0.8) continue;                                  // 디딤돌 회피
      aquatics.push({ kind: n % 4 === 0 ? 'lotus' : 'lily', u: twR2_(u), v: twR2_(v), y: twR3_(TW_WATER_Y + 0.012), s: twR3_(0.24 + rnd() * 0.18), rot: twR3_(rnd() * 6.28) });
      n++;
    }
    // 부들·갈대 잎 (연못 가장자리)
    const blades = [
      [-31.35, 13.2], [-31.35, 16.1], [-34.25, 22.2], [-42.6, 12.9], [-42.6, 15.7], [-30.15, 23.4], [-30.15, 26.0],
      [-36.15, 25.9], [-29.95, 22.9], [-35.7, 13.0], [-41.9, 16.1], [-31.5, 19.9], [-35.2, 16.4], [-42.2, 14.2],
    ];
    for (const [v, u] of blades) {
      const rects = TW_POND_RECTS.find((r) => twInRect(u, v, r, 0.28));
      if (!rects) continue;
      aquatics.push({ kind: 'blade', u: twR2_(u), v: twR2_(v), y: twR3_(TW_FLOOR + 0.02), h: twR3_(0.75 + rnd() * 0.6), s: twR3_(0.5 + rnd() * 0.35), rot: twR3_(rnd() * 6.28) });
    }
  }

  // ⑥ 화단 식재용 블룸 (계절 색조 3색 인스턴스) — 화단 내부에 규칙적으로
  const blooms = [];   // { u, v, y, c(0..2), s }
  function fillBlooms(bed, count, colors, rnd) {
    const su = Math.max(0.3, bed.u1 - bed.u0 - 0.4), sv = Math.max(0.3, bed.v1 - bed.v0 - 0.4);
    for (let k = 0; k < count; k++) {
      const u = bed.u0 + 0.2 + rnd() * su, v = bed.v0 + 0.2 + rnd() * sv;
      blooms.push({ u: twR2_(u), v: twR2_(v), y: twR3_(TW_BED_SOIL_TOP + 0.16 + rnd() * 0.16), c: colors[Math.floor(rnd() * colors.length)], s: twR3_(0.06 + rnd() * 0.07) });
    }
  }

  // ⑦ GLB 식생 인스턴스 (모델별 1 InstancedMesh) — { model, u, v, y, scale, rotY }
  const glb = [];
  const fernList = [];   // 별칭(집계·호환)
  function addGlb(model, u, v, scale, y, rotY) {
    const it = { model, u: twR2_(u), v: twR2_(v), y: twR3_(y == null ? TW_FLOOR : y), scale: twR3_(scale), rotY: twR3_(rotY == null ? rand() * 6.28 : rotY) };
    glb.push(it); if (model === 'fern') fernList.push(it);
    return it;
  }
  // 연석·길·연못 등을 피하는 식재 판정
  function plantClear(u, v, margin, skipBed) {
    const m = margin == null ? 0.35 : margin;
    if (!inPitUV(u, v) || distToPitEdgeUV(u, v) < 0.30 + m) return false;
    for (const p of TW_PATHS) if (twDistToRect(u, v, p) < m) return false;
    for (const gp of TW_GRAVEL_PATHS) if (twDistToRect(u, v, gp) < m) return false;
    if (!skipBed) for (const b of TW_BEDS) if (twDistToRect(u, v, b) < m * 0.6) return false;
    if (twPondDist(u, v) < 0.25 + m) return false;
    if (twStairCFootprint(u, v, m + 0.2)) return false;
    if (twStairWFootprint(u, v, m)) return false;
    if (twInRect(u, v, TW_FOUNTAIN, 0.3 + m)) return false;
    return true;
  }
  function scatterGlb(model, u0, u1, v0, v1, count, opts) {
    const o = opts || {};
    const sMin = o.scaleMin == null ? 0.9 : o.scaleMin, sMax = o.scaleMax == null ? 1.4 : o.scaleMax;
    const sp = o.spacing == null ? 0.8 : o.spacing;
    const list = [];              // 호출 1회 내에서만 종간 이격 (서로 다른 수종은 섞여 식재된다)
    let n = 0, tries = 0;
    while (n < count && tries++ < count * 60) {
      const u = u0 + rand() * (u1 - u0), v = v0 + rand() * (v1 - v0);
      if (o.filter && !o.filter(u, v)) continue;
      if (!plantClear(u, v, o.margin == null ? 0.3 : o.margin, o.inBed)) continue;
      let ok = true;
      for (const q of list) if (Math.hypot(q.u - u, q.v - v) < sp) { ok = false; break; }
      if (!ok) continue;
      const sc = sMin + rand() * (sMax - sMin);
      addGlb(model, u, v, o.scaleMul ? sc * o.scaleMul : sc, o.y, null);
      list.push({ u, v }); n++;
    }
    return n;
  }

  // ── ① 중앙 계단 광장 식재 ─────────────────────────────────────────────────────
  for (const bed of TW_BEDS.filter((b) => b.court === 'stair')) {
    if (bed.id.startsWith('stFlank')) {
      scatterGlb('fern', bed.u0 + 0.2, bed.u1 - 0.2, bed.v0 + 0.2, bed.v1 - 0.2, 5, { filter: (u, v) => twInRect(u, v, bed, -0.25), inBed: true, margin: -0.05, spacing: 1.15, scaleMin: 0.9, scaleMax: 1.35, group: 'bed' });
      scatterGlb('moss', bed.u0 + 0.2, bed.u1 - 0.2, bed.v0 + 0.2, bed.v1 - 0.2, 4, { filter: (u, v) => twInRect(u, v, bed, -0.25), inBed: true, margin: -0.05, spacing: 1.1, scaleMin: 1.0, scaleMax: 1.5, group: 'bed' });
      fillBlooms(bed, 26, [2, 2, 1], rand);
    } else {
      // 사계절 초화(축 양옆 긴 화단) — 관목성 초화 + 꽃 + 블룸
      scatterGlb('flower_c', bed.u0 + 0.25, bed.u1 - 0.25, bed.v0 + 0.25, bed.v1 - 0.25, 5, { filter: (u, v) => twInRect(u, v, bed, -0.2), inBed: true, margin: -0.05, spacing: 0.9, group: 'bed' });
      scatterGlb('flower_a', bed.u0 + 0.25, bed.u1 - 0.25, bed.v0 + 0.25, bed.v1 - 0.25, 4, { filter: (u, v) => twInRect(u, v, bed, -0.2), inBed: true, margin: -0.05, spacing: 0.8, group: 'bed' });
      scatterGlb('flower_d', bed.u0 + 0.25, bed.u1 - 0.25, bed.v0 + 0.25, bed.v1 - 0.25, 4, { filter: (u, v) => twInRect(u, v, bed, -0.2), inBed: true, margin: -0.05, spacing: 0.8, group: 'bed' });
      scatterGlb('grass_b', bed.u0 + 0.25, bed.u1 - 0.25, bed.v0 + 0.25, bed.v1 - 0.25, 3, { filter: (u, v) => twInRect(u, v, bed, -0.2), inBed: true, margin: -0.05, spacing: 0.9, group: 'bed' });
      fillBlooms(bed, 52, [0, 1, 2], rand);
    }
  }

  // ── ② 수경·폭포 중정 — 바위 · 잔디/이끼 둑 · 연못가 식생 ───────────────────────────
  const rocks = [];    // 절차적 인스턴스 암석 { u, v, y, su, sv, h, ry, tone }
  function addRock(u, v, s, h, tone, ry) {
    rocks.push({ u: twR2_(u), v: twR2_(v), y: twR3_(TW_FLOOR + (h || s * 0.55) * 0.5), s: twR3_(s), h: twR3_(h || s * 0.6), ry: twR3_(ry == null ? rand() * 6.28 : ry), tone: twR3_(tone == null ? rand() : tone) });
  }
  {
    // 연못 모서리·가장자리 정원석 (물 밖 0.15)
    const spots = [[12.0, -30.5], [22.2, -30.4], [26.4, -36.9], [22.2, -36.9], [16.5, -43.35], [12.05, -43.3], [16.6, -35.35], [12.1, -30.7], [25.6, -37.4], [17.0, -36.2]];
    for (const [u, v] of spots) { if (twPondDist(u, v) < 0.1) continue; addRock(u, v, 0.44 + rand() * 0.3, 0.34 + rand() * 0.24, rand(), rand() * 6.28); }
    // 폭포 발치 바위 (수조 안, 물 위로 머리 내민 돌 3)
    addRock(26.25, -35.6, 0.6, 0.55, 0.3, 0.4); addRock(26.3, -29.9, 0.55, 0.5, 0.35, 1.4); addRock(26.45, -32.0, 0.45, 0.42, 0.3, 2.2);
  }
  scatterGlb('fern', 7.0, 26.3, -47.4, -25.3, 16, { margin: 0.35, spacing: 1.15, scaleMin: 0.95, scaleMax: 1.5, group: 'loose' });
  scatterGlb('moss', 7.0, 26.3, -47.4, -25.3, 12, { filter: (u, v) => twPondDist(u, v) > 0.4, margin: 0.4, spacing: 1.4, scaleMin: 1.0, scaleMax: 1.6, group: 'loose' });
  scatterGlb('grass_a', 7.0, 26.3, -47.4, -25.3, 12, { filter: (u, v) => twPondDist(u, v) > 0.25, margin: 0.3, spacing: 1.1, group: 'loose' });
  scatterGlb('flower_b', 7.0, 26.3, -47.4, -25.3, 10, { filter: (u, v) => twPondDist(u, v) > 0.4, margin: 0.35, spacing: 1.0, group: 'loose' });
  scatterGlb('flower_a', 7.0, 26.3, -47.4, -25.3, 7, { filter: (u, v) => twPondDist(u, v) > 0.4, margin: 0.35, spacing: 1.1, group: 'loose' });
  scatterGlb('rock_moss', 7.0, 26.3, -47.4, -25.3, 6, { filter: (u, v) => twPondDist(u, v) > 0.7, margin: 0.5, spacing: 2.2, scaleMin: 0.55, scaleMax: 0.95, group: 'loose' });

  // ── ③ 사계절 초화·허브 중정 식재 ────────────────────────────────────────────────────
  {
    const herbModels = ['flower_a', 'flower_b', 'flower_c', 'flower_d'];
    for (const bed of TW_BEDS.filter((b) => b.court === 'flower')) {
      const t = bed.tint;
      // 화단별 4계절 테마 — 봄(0)·여름(1)·가을(2)·겨울(3) 색조 순환
      const flowers = [[0, 0, 2], [1, 2, 1], [2, 0, 2], [1, 1, 2]][t];
      for (const fi of flowers) {
        scatterGlb(herbModels[fi], bed.u0 + 0.2, bed.u1 - 0.2, bed.v0 + 0.2, bed.v1 - 0.2, 5, { filter: (u, v) => twInRect(u, v, bed, -0.22), inBed: true, margin: -0.05, spacing: 0.95, group: 'bed' });
      }
      scatterGlb('grass_b', bed.u0 + 0.2, bed.u1 - 0.2, bed.v0 + 0.2, bed.v1 - 0.2, 3, { filter: (u, v) => twInRect(u, v, bed, -0.22), inBed: true, margin: -0.05, spacing: 1.1, group: 'bed' });
      scatterGlb('dandelion', bed.u0 + 0.2, bed.u1 - 0.2, bed.v0 + 0.2, bed.v1 - 0.2, 2, { filter: (u, v) => twInRect(u, v, bed, -0.22), inBed: true, margin: -0.05, spacing: 1.3, group: 'bed' });
      fillBlooms(bed, 54, [[0, 1, 2], [1, 0, 2], [2, 1, 0], [2, 2, 0]][t], rand);
    }
    // 중앙 플라자 화분(사계절 초화) — (16.6, −66.0) 1.8×1.8 연석 화단
    twAddBed('flPlazaPlanter', 'flower', 15.7, 17.5, -66.9, -65.1, 'herbFlower', 1);
    TW_BEDS[TW_BEDS.length - 1].planter = true;   // 광장 판석 위 중앙 화분 — 판석 동선 겹침 면제
    scatterGlb('flower_a', 15.85, 17.35, -66.75, -65.25, 4, { filter: (u, v) => twInRect(u, v, { u0: 15.7, u1: 17.5, v0: -66.9, v1: -65.1 }, -0.15), inBed: true, margin: -0.05, spacing: 0.6, group: 'bed' });
    scatterGlb('flower_d', 15.85, 17.35, -66.75, -65.25, 4, { filter: (u, v) => twInRect(u, v, { u0: 15.7, u1: 17.5, v0: -66.9, v1: -65.1 }, -0.15), inBed: true, margin: -0.05, spacing: 0.6, group: 'bed' });
    fillBlooms({ u0: 15.7, u1: 17.5, v0: -66.9, v1: -65.1 }, 18, [0, 1, 2], rand);
  }

  // ── ④ 이끼·고사리 중정 — 정원석 군락 · 고사리 · 이끼 ─────────────────────────────────
  {
    // 층층이 놓인 정원석 군락 6곳 (작은 직각 배치)
    const clusters = [
      [-15.9, -29.4], [-8.2, -36.6], [-16.1, -43.0], [-8.3, -46.4], [-15.8, -56.4], [-8.2, -61.0],
    ];
    for (let ci = 0; ci < clusters.length; ci++) {
      const [cu, cv] = clusters[ci];
      addRock(cu, cv, 0.82 + rand() * 0.3, 1.05 + rand() * 0.45, rand(), rand() * 6.28);
      addRock(cu + 0.72, cv + 0.22, 0.5 + rand() * 0.2, 0.55 + rand() * 0.2, rand(), rand() * 6.28);
      addRock(cu - 0.30, cv - 0.72, 0.42 + rand() * 0.18, 0.40 + rand() * 0.2, rand(), rand() * 6.28);
      if (ci % 2 === 0) addRock(cu + 0.4, cv - 0.62, 0.36 + rand() * 0.15, 0.32 + rand() * 0.15, rand(), rand() * 6.28);
    }
    scatterGlb('fern', -17.5, -6.6, -63.6, -25.4, 40, { margin: 0.35, spacing: 1.15, scaleMin: 1.0, scaleMax: 1.7, group: 'loose' });
    scatterGlb('moss', -17.5, -6.6, -63.6, -25.4, 22, { margin: 0.35, spacing: 1.35, scaleMin: 1.1, scaleMax: 1.9, group: 'loose' });
    scatterGlb('rock_moss', -17.5, -6.6, -63.6, -25.4, 7, { margin: 0.55, spacing: 2.8, scaleMin: 0.55, scaleMax: 1.0, group: 'loose' });
    scatterGlb('grass_b', -17.5, -6.6, -63.6, -25.4, 12, { margin: 0.35, spacing: 1.3, group: 'loose' });
    scatterGlb('flower_d', -17.5, -6.6, -63.6, -25.4, 7, { margin: 0.4, spacing: 1.8, group: 'loose' });
  }

  // ── ⑤ 대나무길 중정 — 대나무숲 44클러스터 (3~4대 · 약 145~155대) ───────────────────────
  const BAMBOO_BLOCKS = [
    { u0: -29.8, u1: -13.9, v0: -70.0, v1: -64.7 },     // 북서 블록
    { u0: -29.8, u1: -13.9, v0: -83.6, v1: -76.1 },     // 남서 블록
    { u0: -10.9, u1: -6.8, v0: -78.0, v1: -64.7 },      // 동쪽 띠
    { u0: -10.9, u1: -6.8, v0: -83.6, v1: -81.0 },      // 남동 모서리
  ];
  const bamboo = [];
  const BAMBOO_TARGET = 44;
  {
    const cand = [];
    for (const B of BAMBOO_BLOCKS) {
      for (let u = B.u0 + 0.3; u <= B.u1 - 0.3; u += 1.55) {
        for (let v = B.v0 + 0.3; v <= B.v1 - 0.3; v += 1.55) {
          const ju = u + (rand() - 0.5) * 0.6, jv = v + (rand() - 0.5) * 0.6;
          if (!twInRect(ju, jv, B, -0.2)) continue;
          // 계단·테라스(수정된 bTerrace)·광로·화단 침범 금지
          const nearPath = TW_PATHS.some((p) => twDistToRect(ju, jv, p) < 1.0) || TW_GRAVEL_PATHS.some((p) => twDistToRect(ju, jv, p) < 0.6);
          if (nearPath) continue;
          if (distToPitEdgeUV(ju, jv) < 1.2) continue;
          if (twStairWFootprint(ju, jv, 0.9)) continue;
          cand.push([twR3_(ju), twR3_(jv)]);
        }
      }
    }
    for (let i = cand.length - 1; i > 0; i--) { const k = Math.floor(rand() * (i + 1)); const tmp = cand[i]; cand[i] = cand[k]; cand[k] = tmp; }
    for (const c of cand) {
      if (bamboo.length >= BAMBOO_TARGET) break;
      let ok = true;
      for (const b of bamboo) if (Math.hypot(c[0] - b.u, c[1] - b.v) < 1.42) { ok = false; break; }
      if (!ok) continue;
      const nCulms = 3 + Math.floor(rand() * 2);          // 3~4대
      const culms = [];
      for (let k = 0; k < nCulms; k++) {
        const a = rand() * Math.PI * 2, rad = k === 0 ? 0 : 0.24 + rand() * 0.42;
        culms.push({
          du: twR2_(Math.cos(a) * rad), dv: twR2_(Math.sin(a) * rad),
          h: twR3_(5.2 + rand() * 2.4 - (k === 0 ? 0 : 0.6)), r: twR3_(0.062 + rand() * 0.038),
          leanU: twR3_((rand() - 0.5) * 0.15), leanV: twR3_((rand() - 0.5) * 0.15), rotY: twR3_(rand() * Math.PI * 2), tone: twR3_(rand()),
        });
      }
      bamboo.push({ id: `tgwBamboo_${bamboo.length}`, u: c[0], v: c[1], baseY: TW_FLOOR, culms, cards: 4 + Math.floor(rand() * 2) });
    }
  }
  const bambooCanopy = [];
  for (const b of bamboo) {
    for (let k = 0; k < b.cards; k++) {
      const a = (k / b.cards) * Math.PI * 2 + (b.u + b.v) * 0.37;
      bambooCanopy.push({
        u: twR2_(b.u + Math.cos(a) * (0.15 + 0.12 * k)), v: twR2_(b.v + Math.sin(a) * (0.15 + 0.12 * k)),
        y: twR3_(TW_FLOOR + 3.4 + ((k * 0.83 + b.u * 0.11) % 1) * 3.0),
        rotY: twR3_(a), tilt: twR3_((((k * 37) % 10) / 10 - 0.5) * 0.5),
        w: twR3_(2.4 + ((k * 13) % 7) * 0.16), h: twR3_(1.45 + ((k * 7) % 5) * 0.10), tone: twR3_((Math.abs(b.u) * 0.31 + k * 0.21) % 1),
      });
    }
  }
  // 대나무 밑 지피(이끼·풀·고사리) — 고정 명소 자리 피해 산포
  scatterGlb('moss', -29.8, -6.8, -83.6, -64.6, 14, { filter: (u, v) => inPitUV(u, v), margin: 0.4, spacing: 1.7, scaleMin: 1.0, scaleMax: 1.6, group: 'loose' });
  scatterGlb('fern', -29.8, -6.8, -83.6, -64.6, 9, { filter: (u, v) => inPitUV(u, v), margin: 0.45, spacing: 2.0, scaleMin: 0.9, scaleMax: 1.4, group: 'loose' });
  scatterGlb('grass_b', -29.8, -6.8, -83.6, -64.6, 9, { filter: (u, v) => inPitUV(u, v), margin: 0.4, spacing: 1.7, group: 'loose' });

  // ── ⑥ 계절 들꽃 계단 정원 식재 ──────────────────────────────────────────────────────
  {
    for (const bed of TW_BEDS.filter((b) => b.court === 'steps')) {
      const t = bed.tint;
      const mix = [['flower_a', 'flower_c', 'dandelion'], ['flower_b', 'flower_c', 'dandelion'], ['flower_c', 'flower_d', 'flower_a'], ['flower_d', 'flower_b', 'grass_c']][t];
      for (let mi = 0; mi < mix.length; mi++) {
        scatterGlb(mix[mi], bed.u0 + 0.2, bed.u1 - 0.2, bed.v0 + 0.2, bed.v1 - 0.2, 5, { filter: (u, v) => twInRect(u, v, bed, -0.2), inBed: true, margin: -0.05, spacing: 1.0, group: 'bed' });
      }
      scatterGlb('grass_a', bed.u0 + 0.2, bed.u1 - 0.2, bed.v0 + 0.2, bed.v1 - 0.2, 5, { filter: (u, v) => twInRect(u, v, bed, -0.2), inBed: true, margin: -0.05, spacing: 1.0, group: 'bed' });
      scatterGlb('grass_c', bed.u0 + 0.2, bed.u1 - 0.2, bed.v0 + 0.2, bed.v1 - 0.2, 2, { filter: (u, v) => twInRect(u, v, bed, -0.2), inBed: true, margin: -0.05, spacing: 1.5, group: 'bed' });
      fillBlooms(bed, Math.round((bed.u1 - bed.u0) * (bed.v1 - bed.v0) * 7), [0, 1, 2], rand);
    }
    // 갤러리 주변 잔디·들꽃 (화단 밖 바닥)
    scatterGlb('flower_c', -13.4, 19.4, -94.6, -84.6, 18, { filter: (u, v) => inPitUV(u, v), margin: 0.4, spacing: 1.4, group: 'loose' });
    scatterGlb('grass_a', -13.4, 19.4, -94.6, -84.6, 14, { filter: (u, v) => inPitUV(u, v), margin: 0.4, spacing: 1.4, group: 'loose' });
    scatterGlb('flower_b', -9.4, 14.4, -106.0, -95.2, 14, { filter: (u, v) => inPitUV(u, v), margin: 0.4, spacing: 1.4, group: 'loose' });
    scatterGlb('grass_a', -9.4, 14.4, -106.0, -95.2, 12, { filter: (u, v) => inPitUV(u, v), margin: 0.4, spacing: 1.4, group: 'loose' });
  }

  // ⑧ 소품 — 석등 · 평상 · 벤치 · 볼라드 · 벽면 간접등 ───────────────────────────────────
  const lanterns = [   // 전통 석등 10기 (밤 점등 · 대나무길 중정에 4기)
    { id: 'tgwLanternW1', court: 'water', u: 9.6, v: -32.0, rotY: 0.4 },
    { id: 'tgwLanternW2', court: 'water', u: 24.2, v: -39.6, rotY: 0.9 },
    { id: 'tgwLanternM1', court: 'moss', u: -9.6, v: -30.6, rotY: 0.3 },
    { id: 'tgwLanternM2', court: 'moss', u: -15.6, v: -49.6, rotY: 1.2 },
    { id: 'tgwLanternB1', court: 'bamboo', u: -14.3, v: -69.4, rotY: 0.2 },
    { id: 'tgwLanternB2', court: 'bamboo', u: -10.2, v: -77.2, rotY: 1.1 },
    { id: 'tgwLanternB3', court: 'bamboo', u: -25.8, v: -69.6, rotY: 2.0 },
    { id: 'tgwLanternB4', court: 'bamboo', u: -27.4, v: -78.2, rotY: 0.7 },
    { id: 'tgwLanternS1', court: 'steps', u: -5.4, v: -102.7, rotY: 0.5 },
    { id: 'tgwLanternS2', court: 'steps', u: 5.4, v: -102.7, rotY: 1.4 },
  ].map((l) => Object.assign({ y: TW_FLOOR }, l));
  const platforms = [   // 목재 평상 2기 (대나무길 중정)
    { id: 'tgwDeckBench1', u: -16.8, v: -80.4, w: 2.2, d: 1.8, h: 0.42, rotY: 0 },
    { id: 'tgwDeckBench2', u: -26.6, v: -67.8, w: 2.2, d: 1.8, h: 0.42, rotY: 0 },
  ].map((b) => Object.assign({ y: TW_FLOOR }, b));
  const benches = [   // 목재 벤치 8기
    { id: 'tgwBenchF1', court: 'flower', u: 16.6, v: -64.1, len: 1.8, depth: 0.6, h: 0.44, rotY: 0 },
    { id: 'tgwBenchF2', court: 'flower', u: 16.6, v: -67.9, len: 1.8, depth: 0.6, h: 0.44, rotY: 0 },
    { id: 'tgwBenchF3', court: 'flower', u: 15.0, v: -66.0, len: 1.8, depth: 0.6, h: 0.44, rotY: Math.PI / 2 },
    { id: 'tgwBenchF4', court: 'flower', u: 18.2, v: -66.0, len: 1.8, depth: 0.6, h: 0.44, rotY: Math.PI / 2 },
    { id: 'tgwBenchW1', court: 'water', u: 14.6, v: -28.1, len: 1.9, depth: 0.58, h: 0.44, rotY: 0 },
    { id: 'tgwBenchS1', court: 'steps', u: -4.2, v: -104.4, len: 1.9, depth: 0.58, h: 0.44, rotY: Math.PI / 2 },
    { id: 'tgwBenchS2', court: 'steps', u: 4.2, v: -104.4, len: 1.9, depth: 0.58, h: 0.44, rotY: Math.PI / 2 },
    { id: 'tgwBenchM1', court: 'moss', u: -9.4, v: -44.2, len: 1.9, depth: 0.58, h: 0.44, rotY: Math.PI / 2 },
  ].map((b) => Object.assign({ y: TW_FLOOR }, b));
  const bollards = [   // 야간 볼라드 10기
    { id: 'bl1', court: 'moss', u: -9.6, v: -37.6 }, { id: 'bl2', court: 'moss', u: -14.4, v: -45.0 },
    { id: 'bl3', court: 'moss', u: -9.6, v: -56.4 }, { id: 'bl4', court: 'moss', u: -14.4, v: -34.6 },
    { id: 'bl5', court: 'water', u: 11.2, v: -39.2 }, { id: 'bl6', court: 'water', u: 23.6, v: -37.6 },
    { id: 'bl7', court: 'steps', u: -2.6, v: -88.0 }, { id: 'bl8', court: 'steps', u: 2.6, v: -88.0 },
    { id: 'bl9', court: 'bamboo', u: -13.0, v: -66.6 }, { id: 'bl10', court: 'bamboo', u: -20.6, v: -76.6 },
  ].map((b) => Object.assign({ y: TW_FLOOR }, b));

  // 벽면 간접등(루버) — 외곽 벽 안쪽 면 발치에서 위를 비추는 소형 등기구
  const wallLights = [];
  {
    const addWallLight = (u, v, face) => wallLights.push({ u: twR2_(u), v: twR2_(v), face, y: twR3_(TW_FLOOR + 0.42) });
    // 정북 외벽(v=−24.85) 안쪽 → face '−v'
    for (const u of [-14.0, -9.4, -3.2, 3.2, 9.4, 13.0, 19.6, 25.0]) addWallLight(u, -25.15, '-v');
    // 동측 외벽(u=27) → '−u'
    for (const v of [-27.6, -37.8, -44.1, -52.5, -60.0, -69.5, -80.5]) addWallLight(26.7, v, '-u');
    // 서측 외벽(u=−18) → '+u'
    for (const v of [-27.8, -38.2, -46.0, -58.5, -62.6]) addWallLight(-17.7, v, '+u');
    // 서측 날개 외벽(u=−30.5) → '+u'
    for (const v of [-66.2, -69.0, -77.6, -81.4]) addWallLight(-30.2, v, '+u');
    // 남측 외벽(v=−106) → '+v'
    for (const u of [-7.4, 7.4]) addWallLight(u, -105.65, '+v');
    // 남측 1·2단 측벽
    addWallLight(-13.7, -88.2, '+u'); addWallLight(19.7, -88.2, '-u'); addWallLight(-13.7, -92.0, '+u'); addWallLight(19.7, -92.0, '-u');
    addWallLight(-9.7, -100.0, '+u'); addWallLight(14.7, -100.0, '-u');
  }

  // ⑨ 담쟁이 덩굴 카드(vines) — 외곽 벽 안쪽 면 + 격벽 양면 (시간의 정원 덩굴원과 같은 절차적 알파 카드)
  const vines = [];
  {
    const vr = twRand32(88420);
    const tints = [[0.86, 1.0, 0.78], [0.78, 0.96, 0.72], [0.96, 1.02, 0.70], [0.82, 0.92, 0.74], [0.95, 0.88, 0.66], [0.70, 0.88, 0.66]];
    const addVine = (u, v, y, face, w, h) => {
      // face: 벽 안쪽 면 법선 방향 'u+' | 'u-' | 'v+' | 'v-' → 카드 평면 회전
      const ry = face === 'u+' ? Math.PI / 2 : face === 'u-' ? -Math.PI / 2 : face === 'v+' ? 0 : Math.PI;
      vines.push({ u: twR2_(u), v: twR2_(v), y: twR3_(y), w: twR3_(w), h: twR3_(h), ry: twR3_(ry), tint: tints[Math.floor(vr() * tints.length)] });
    };
    // 외곽 벽 안쪽 면 — 벽마다 일정 간격 + 우연 변주
    for (const e of wallEdges) {
      if (e.kind !== 'wall' || e.len < 2.2) continue;
      const toIn = (t, off) => [e.a[0] + (e.b[0] - e.a[0]) * t - e.nu * off, e.a[1] + (e.b[1] - e.a[1]) * t - e.nv * off];
      // 면 법선(안쪽) — 벽 축에서 유도
      let face;
      if (Math.abs(e.nu) > Math.abs(e.nv)) face = e.nu > 0 ? 'u-' : 'u+';   // 바깥 법선이 +u → 안쪽 면은 −u 를 봄
      else face = e.nv > 0 ? 'v-' : 'v+';
      const n = Math.max(1, Math.floor(e.len / 3.4));
      for (let k = 0; k < n; k++) {
        if (vr() < 0.22) continue;
        const t = (k + 0.3 + vr() * 0.45) / n;
        const w = 1.5 + vr() * 1.2, h = 1.7 + vr() * 1.5;
        const p = toIn(t, 0.05);
        addVine(p[0], p[1], TW_FLOOR + h * 0.5 + vr() * 0.5, face, w, h);
      }
    }
    // 내부 격벽 양면 — 개구부를 피해 성기게
    for (const p of partitions) {
      const axisLen = Math.abs(p.to - p.from), n = Math.max(1, Math.floor(axisLen / 4.2));
      for (let k = 0; k < n; k++) {
        if (vr() < 0.45) continue;
        const a = p.from + (k + 0.25 + vr() * 0.5) * (axisLen / n);
        // 개구부 근처 제외
        let nearOp = false;
        for (const o of p.openings) if (Math.abs(a - o.at) < o.w * 0.5 + 0.7) { nearOp = true; break; }
        if (nearOp) continue;
        const w = 1.4 + vr() * 1.0, h = 1.6 + vr() * 1.4;
        for (const sd of [-1, 1]) {
          if (sd === 1 && vr() < 0.55) continue;
          if (p.axis === 'v') addVine(p.coord + sd * (p.thickness / 2 + 0.045), a, TW_FLOOR + h * 0.5 + vr() * 0.4, sd > 0 ? 'u+' : 'u-', w, h);
          else addVine(a, p.coord + sd * (p.thickness / 2 + 0.045), TW_FLOOR + h * 0.5 + vr() * 0.4, sd > 0 ? 'v+' : 'v-', w, h);
        }
      }
    }
  }

  // ⑩ 수생식물 블룸 없음 · 집계
  const courtsOut = TW_COURTS.map((c) => {
    let area;
    if (c.rects) area = c.rects.reduce((a, r) => a + (r[1] - r[0]) * (r[3] - r[2]), 0);
    else area = (c.u1 - c.u0) * (c.v1 - c.v0);
    return { id: c.id, label: c.label, u0: c.u0, u1: c.u1, v0: c.v0, v1: c.v1, area_m2: twR2_(area) };
  });
  const culmTotal = bamboo.reduce((a, b) => a + b.culms.length, 0);
  const glbCounts = {};
  for (const g of glb) glbCounts[g.model] = (glbCounts[g.model] || 0) + 1;
  const deckLen = TW_DECK_SEGS.reduce((a, d) => a + Math.abs(d.a1 - d.a0), 0);

  const layout = {
    id: 'timeGardenWest',
    label: '시간의 정원 서측 직각 격자 지하 정원',
    pit: {
      uv: PIT_UV.map((p) => p.slice()), polygon: PIT_POLY.map((p) => p.slice()), area_m2: PIT_AREA,
      floorY: TW_FLOOR, rimY: TW_GROUND, depth: WEST_PIT.depth,
      wallTopY: WEST_PIT.wallTopY, wallBodyTopY: WEST_PIT.wallBodyTopY, wallT: WEST_PIT.wallT, copingH: WEST_PIT.copingH,
      railH: WEST_PIT.railH, partT: TW_PART_T, partTopY: TW_PART_TOP, deckTopY: TW_DECK_Y,
      holePts: PIT_UV.length, center: [TG_SHAPE.center[0], TG_SHAPE.center[1]],
      opening: { a: PIT_CONN_A.slice(), b: PIT_CONN_B.slice(), width: WEST_PIT.conn.width, u0: WEST_PIT.conn.u0, u1: WEST_PIT.conn.u1 },
      corridor: { mouthA: PIT_CONN_MOUTH_A.slice(), mouthB: PIT_CONN_MOUTH_B.slice(), outV: WEST_PIT.portal.corridorOutV },
      wallLengthM: twR2_(wallsLen), rectilinear: true,
    },
    grid: TW_G, wallEdges, rimRail, partitions, courts: courtsOut,
    portal: {
      ceil: { u: 0, v: -22.7, lenU: 13.3, lenV: 2.7, topY: WEST_PIT.portal.ceilTopY, thick: WEST_PIT.portal.ceilThick },
      lintel: { u: 0, v: -24.75, lenU: 13.3, lenV: 0.6, y0: WEST_PIT.portal.lintelBotY, y1: WEST_PIT.portal.ceilTopY },
      tgRot: TG_SHAPE.rot, ringGapU0: WEST_PIT.conn.u0, ringGapU1: WEST_PIT.conn.u1,
    },
    stairs: {
      west: {
        id: TW_STAIR_W.id, axis: 'u', topU: TW_STAIR_W.topU, v0: TW_STAIR_W.v0, v1: TW_STAIR_W.v1, width: TW_STAIR_W.width, halfW: TW_STAIR_W.halfW,
        steps: TW_STAIR_W.steps, riser: twR3_(TW_STAIR_W.riser), tread: TW_STAIR_W.tread, run: TW_STAIR_W.run, bottomU: twR2_(TW_STAIR_W.bottomU),
        topY: TW_STAIR_W.topY, bottomY: TW_STAIR_W.bottomY, drop: twR2_(TW_STAIR_W.topY - TW_STAIR_W.bottomY), bottomPadLen: TW_STAIR_W.bottomPadLen,
        topLanding: TW_STAIR_W.topLanding, topCenterUV: [twR2_(TW_STAIR_W.topU), twR2_((TW_STAIR_W.v0 + TW_STAIR_W.v1) / 2)], bottomCenterUV: [twR2_(TW_STAIR_W.bottomU), twR2_((TW_STAIR_W.v0 + TW_STAIR_W.v1) / 2)],
      },
      central: {
        id: TW_STAIR_C.id, axis: 'v', u0: TW_STAIR_C.u0, u1: TW_STAIR_C.u1, width: TW_STAIR_C.width, halfW: TW_STAIR_C.halfW,
        vTop: TW_STAIR_C.vTop, vBottom: TW_STAIR_C.vBottom, vPadEnd: TW_STAIR_C.vPadEnd, topY: TW_STAIR_C.topY, bottomY: TW_STAIR_C.bottomY, drop: twR2_(TW_STAIR_C.drop),
        flights: TW_STAIR_C.flights, stepsPerFlight: TW_STAIR_C.stepsPerFlight, steps: TW_STAIR_C.steps, riser: twR3_(TW_STAIR_C.riser), tread: TW_STAIR_C.tread,
        flightRun: twR2_(TW_STAIR_C.flightRun), landingRun: TW_STAIR_C.landingRun, landingY: twR3_(TW_STAIR_C.landingY), run: twR2_(TW_STAIR_C.run), padLen: TW_STAIR_C.padLen,
        cheekT: TW_STAIR_C.cheekT, cheekH: TW_STAIR_C.cheekH,
        topCenterUV: [0, TW_STAIR_C.vTop], bottomCenterUV: [0, TW_STAIR_C.vBottom],
      },
    },
    deck: {
      topY: TW_DECK_Y, halfW: TW_DECK_HALF, plankT: WEST_PIT.deckPlankT, beamH: WEST_PIT.deckBeamH, beamW: WEST_PIT.deckBeamW, railH: WEST_PIT.deckRailH,
      segments: TW_DECK_SEGS.map((d) => Object.assign({}, d)), lengthM: twR2_(deckLen),
    },
    water: {
      waterY: twR3_(TW_WATER_Y), pondRects: TW_POND_RECTS.map((p) => Object.assign({}, p)), pondOutline: TW_POND_OUTLINE.map((p) => p.slice()),
      waterfall: Object.assign({}, TW_WATERFALL), fountain: Object.assign({}, TW_FOUNTAIN),
      stepping: stepping.map((s) => Object.assign({}, s)), bridge: Object.assign({}, bridge),
      pondArea_m2: twR2_(TW_POND_RECTS.reduce((a, p) => a + (p.u1 - p.u0) * (p.v1 - p.v0), 0)),
    },
    paths: TW_PATHS.map((p) => Object.assign({}, p)), gravelPaths: TW_GRAVEL_PATHS.map((p) => Object.assign({}, p)),
    groundCover: TW_GROUND_COVER.map((p) => Object.assign({}, p)), beds: TW_BEDS.map((b) => Object.assign({}, b)),
    bamboo, bambooCanopy, bambooBlocks: BAMBOO_BLOCKS.map((b) => Object.assign({}, b)),
    rocks, glb, blooms, aquatics, lanterns, platforms, benches, bollards, wallLights, vines,
    counts: {
      courts: courtsOut.length, bedCount: TW_BEDS.length, beds: TW_BEDS.length,
      bambooClusters: bamboo.length, bambooCulms: culmTotal, bambooCards: bambooCanopy.length,
      rocksInstanced: rocks.length, glbTotal: glb.length, glbByModel: glbCounts, ferns: fernList.length,
      blooms: blooms.length, aquatics: aquatics.length, steppingStones: stepping.length,
      paths: TW_PATHS.length, pathRects: TW_PATHS.length, gravelPaths: TW_GRAVEL_PATHS.length,
      lanterns: lanterns.length, benches: benches.length, platforms: platforms.length, bollards: bollards.length,
      wallLights: wallLights.length, vines: vines.length,
      stepLeds: TW_STAIR_C.steps + TW_STAIR_W.steps,
      deckSegments: TW_DECK_SEGS.length, deckLengthM: twR2_(deckLen), wallEdges: wallEdges.length, wallLengthM: twR2_(wallsLen), rimRailSegments: rimRail.length,
      partitions: partitions.length, partitionOpenings: partitions.reduce((a, p) => a + p.openings.length, 0),
      stairSteps: TW_STAIR_W.steps + TW_STAIR_C.steps,
    },
  };
  return layout;
}

// ── 걷기(1인칭) 표면 질의용 — 레이아웃 L 없이도 계산되는 고정 형상 (walkSurface.js 가 사용 · uv 좌표) ──
let twWalkCache = null;
export function buildTgwWalkData() {
  if (twWalkCache) return twWalkCache;
  twWalkCache = {
    pit: { polygon: PIT_POLY, uv: PIT_UV, floorY: TW_FLOOR, rimY: TW_GROUND, depth: WEST_PIT.depth, area_m2: PIT_AREA },
    decks: TW_DECK_SEGS.map((d) => {
      const a = Math.min(d.a0, d.a1), b = Math.max(d.a0, d.a1);
      if (d.axis === 'u') return { u0: a, u1: b, v0: d.coord - d.half, v1: d.coord + d.half, y: TW_DECK_Y };
      return { u0: d.coord - d.half, u1: d.coord + d.half, v0: a, v1: b, y: TW_DECK_Y };
    }),
    westStair: {
      topU: TW_STAIR_W.topU, v0: TW_STAIR_W.v0, v1: TW_STAIR_W.v1, steps: TW_STAIR_W.steps, tread: TW_STAIR_W.tread, run: TW_STAIR_W.run,
      riser: TW_STAIR_W.riser, topY: TW_STAIR_W.topY, bottomY: TW_STAIR_W.bottomY, width: TW_STAIR_W.width, halfW: TW_STAIR_W.halfW,
      bottomU: TW_STAIR_W.bottomU, bottomPadLen: TW_STAIR_W.bottomPadLen, topLandingU0: TW_STAIR_W.topLanding.u0,
    },
    centralStair: {
      u0: TW_STAIR_C.u0, u1: TW_STAIR_C.u1, halfW: TW_STAIR_C.halfW, vTop: TW_STAIR_C.vTop, vBottom: TW_STAIR_C.vBottom, vPadEnd: TW_STAIR_C.vPadEnd,
      steps: TW_STAIR_C.steps, stepsPerFlight: TW_STAIR_C.stepsPerFlight, riser: TW_STAIR_C.riser, tread: TW_STAIR_C.tread,
      flightRun: TW_STAIR_C.flightRun, landingRun: TW_STAIR_C.landingRun, landingY: TW_STAIR_C.landingY, run: TW_STAIR_C.run, padLen: TW_STAIR_C.padLen,
      topY: TW_STAIR_C.topY, bottomY: TW_STAIR_C.bottomY,
    },
    pondRects: TW_POND_RECTS.map((p) => Object.assign({}, p)),
    pondOutline: TW_POND_OUTLINE.map((p) => p.slice()),
    fountain: Object.assign({}, TW_FOUNTAIN),
    stepping: TW_STEPPING.map((s) => ({ u: s.u, v: s.v, r: s.r, y: s.y })),
    bridge: { u0: TW_BRIDGE.u0, u1: TW_BRIDGE.u1, v0: TW_BRIDGE.v0, v1: TW_BRIDGE.v1, deckY: TW_BRIDGE.deckY },
    // v6.0: 3인칭 추적 카메라가 지하 격벽을 뚫지 않도록 격벽 고체 박스(uv · y 구간)를 공개한다.
    partitions: TW_PARTITION_DEFS.map((p) => ({
      id: p.id, axis: p.axis, coord: p.coord,
      boxes: twPartitionBoxes(p).map((b) => ({ a0: b.a0, a1: b.a1, y0: b.y0, y1: b.y1 })),
    })),
  };
  return twWalkCache;
}

// 검증 요약 (verify_stage4_experience.py · __SY_STATS().experience.tgw)
export function buildTimeGardenWestSummary(layout) {
  if (!layout) return null;
  return {
    ready: true, id: layout.id, label: layout.label,
    pit: {
      area_m2: layout.pit.area_m2, floorY: layout.pit.floorY, rimY: layout.pit.rimY, depth: layout.pit.depth,
      holePts: layout.pit.holePts, openingWidth: layout.pit.opening.width, corridorV: layout.pit.corridor.outV,
      wallLengthM: layout.pit.wallLengthM, rectilinear: true,
    },
    courts: layout.courts.map((c) => ({ id: c.id, label: c.label, area_m2: c.area_m2, u0: c.u0, u1: c.u1, v0: c.v0, v1: c.v1 })),
    stairs: { west: layout.stairs.west, central: layout.stairs.central },
    deck: { y: layout.deck.topY, halfW: layout.deck.halfW, lengthM: layout.deck.lengthM, segments: layout.deck.segments.length },
    water: { waterY: layout.water.waterY, pondArea_m2: layout.water.pondArea_m2, waterfall: layout.water.waterfall, fountain: layout.water.fountain, stepping: layout.water.stepping.length, bridge: layout.water.bridge },
    counts: layout.counts,
  };
}

export { TW_DECK_Y, TW_DECK_HALF, TW_STAIR_W, TW_STAIR_C, TW_POND_RECTS, TW_POND_OUTLINE, TW_WATER_Y };
export { WEST_PIT, PIT_POLY, PIT_AREA, inWestPit };
