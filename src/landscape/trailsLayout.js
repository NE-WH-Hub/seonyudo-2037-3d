// 선유도 v2 — 3.5단계: 섬 전체 산책로망 순수 배치 레이아웃 (Three.js 의존 0)
// · 계층: ① 중앙 주 산책로(mainSpine) ② 외곽 수변 산책로(riverLoop) ③ 시설 연결 지선(spurs)
// · 모든 구간은 getGroundHeight(x,z) 를 횡단 5점 표본으로 읽어 지형에 밀착(부유 0 · 관통 0).
// · 기존 포장(정문 도보 gateWalk · 관리사무소 앞마당 mo-plaza)을 지나는 곳은 리본을 끊어 개구부(opening)로 두고,
//   건물 footprint·수조·차도(gateRoad)·기존 산책로와는 겹침 0 (정확한 접합부만 개구부).
// · 배치 PRNG(seed 20371230)는 소비하지 않는다 — 조경 배치는 그대로 두고 사후 결정론적 이동만 한다.

import { ANCHORS } from '../config/anchors.js';
import { yFromEL } from '../config/datum.js';
import { getGroundHeight, getZoneAt, getFieldAt, getBridgeFillInfo, ZONE_RIVER } from '../terrain/heightQuery.js';
import { buildYanghwaLayout, buildObservatoryLayout } from '../bridges/bridgeGeometry.js';
import { buildBuildingsLayout } from '../buildings/buildingLayout.js';
import { buildTrails36Layout, T36 } from './trails36Layout.js';

// ── 계층 정의: 폭·포장·연석 ────────────────────────────────────────────────────
export const TRAIL_HIERARCHY = Object.freeze({
  main: {
    id: 'main', label: '중앙 주 산책로', short: '주 산책로',
    widthRange: [4.0, 4.5], surface: '화강암 판석(블록)', curb: '화강암 연석 0.10 m',
    lift: 0.16,                         // 상면 = 지반 + 0.16 (정문 도보 landY 13.96 = 13.80 + 0.16 과 일치)
    curbH: 0.10, curbW: 0.15, shoulder: 0.60, minClear: 1.4,
  },
  river: {
    id: 'river', label: '외곽 수변 산책로', short: '수변 산책로',
    widthRange: [2.8, 3.2], surface: '황토·마사토 다짐', curb: '화강암 연석 0.10 m',
    lift: 0.10, curbH: 0.10, curbW: 0.13, shoulder: 0.50, minClear: 1.2,
  },
  spur: {
    id: 'spur', label: '시설 연결 지선', short: '연결 지선',
    widthRange: [2.4, 3.2], surface: '마사토 다짐(시설 앞 화강암)', curb: '없음(흙 어깨)',
    lift: 0.09, curbH: 0, curbW: 0, shoulder: 0.45, minClear: 0.8,
  },
  // v3.6: 하부 강변 일주 산책로(호안 밴드 y 0.70) — 콘크리트/화강암
  lower: {
    id: 'lower', label: '하부 강변 일주 산책로', short: '하부 강변', widthRange: [3.0, 3.6], surface: '노출 콘크리트 판', curb: '화강암 연석 0.10 m',
    lift: 0.10, curbH: 0.10, curbW: 0.13, shoulder: 0.45, minClear: 1.2,
  },
  // v3.6: 정원·광장 격자 산책로 — 화강암 판석(정원 둘레·교행로) / 마사토(잔디마당·서측 곡선)
  grid: {
    id: 'grid', label: '정원·광장 격자 산책로', short: '정원 격자', widthRange: [2.0, 3.0], surface: '화강암 판석 / 마사토', curb: '화강암 연석 0.08 m',
    lift: 0.09, curbH: 0.08, curbW: 0.12, shoulder: 0.35, minClear: 0.8,
  },
  // v3.9.2 → v3.6: 북측 강변 콘크리트 경사로(노란색 '내려가는 길') — 사용자 지시 "계단이 아니고 콘크리트로 덮힌 도로다"
  //  평탄면이 아닌 사면을 따라 내려가는 연속 경사면(단차 0)이라 폭·포장 규칙이 다르다.
  ramp: {
    id: 'ramp', label: '북측 강변 콘크리트 경사로', short: '강변 경사로',
    widthRange: [4.0, 5.0], surface: '노출 콘크리트 연속 경사면', curb: '화강암 연석 0.16 m + 난간',
    lift: 0.16, curbH: 0.16, curbW: 0.25, shoulder: 0.90, minClear: 1.2,
  },
});

const TRAIL_LIFT = { main: 0.16, river: 0.10, spur: 0.09, ramp: 0.16, lower: 0.10, grid: 0.09 };
const CURB_H = { main: 0.10, river: 0.10, spur: 0, ramp: 0.16, lower: 0.10, grid: 0.08 };
const CURB_W = { main: 0.15, river: 0.13, spur: 0, ramp: 0.25, lower: 0.13, grid: 0.12 };
const SHOULDER = { main: 0.60, river: 0.50, spur: 0.45, ramp: 0.90, lower: 0.45, grid: 0.35 };
const SURFACE = { main: 'granite', river: 'clay', spur: 'marl', ramp: 'concrete', lower: 'concrete', grid: 'granite' };

// ── 제어점: 계획도(위상) 기준 수동 설계 — 1 m Catmull-Rom 표본으로 전개 ────────
//  주 산책로: 정문 도보 끝(145.0, 84.7) → 이야기관·녹색기둥 정원 남측 → 시간의 정원 → 원형공간 4개 북측 큰 호(v3.7.3b) → 수조 3기 → 전망대 착지부
const CP_MAIN = [
  [145.0, 84.7], [137.5, 80.1], [129.5, 75.4], [121.0, 70.3], [113.8, 66.1], [109.3, 63.3], [106.0, 62.4],
  [103.2, 63.5], [101.4, 65.8], [99.6, 69.2], [98.0, 73.0], [96.1, 76.8], [93.8, 79.4], [90.6, 80.3],
  [87.5, 79.4], [85.2, 77.7], [83.8, 76.5], [80.4, 74.4], [75.3, 71.2], [70.2, 68.0], [65.1, 64.9],
  [60.0, 61.7], [54.9, 58.5], [49.8, 55.4], [44.8, 52.2], [39.7, 49.0], [35.6, 45.4], [31.8, 41.4],
  [28.4, 36.9], [25.7, 32.5], [22.0, 29.7], [17.5, 28.9], [13.4, 27.3], [9.2, 24.5], [5.0, 21.8],
  [0.8, 19.1], [-3.4, 16.4], [-7.6, 13.7], [-11.8, 10.9], [-15.9, 8.2], [-18.8, 6.0], [-21.2, 3.4],
  [-22.6, 0.6], [-25.4, -0.7], [-29.5, -2.0], [-35.0, -3.1], [-42.0, -3.9], [-49.0, -4.8], [-56.0, -6.4],
  [-63.0, -8.7], [-70.0, -11.6], [-77.0, -15.5],
  // v3.7.3b: 원형공간 4개가 실제 위치(원형극장 −110.5,−50.5 · 환경놀이마당 −129,−31 · 환경교실 −99,−28 · 원형쉼터 −115.5,−16)로
  //  되돌아와, 종전 서측 직선 구간(−91,−24.3 … −144.5,−45.2)이 네 원의 중심을 관통하던 것을 원형극장 북측 큰 호(반경 약 24 m)로 우회시킨다.
  //  원형쉼터 남측은 평탄면 가장자리(호안 경계)까지 여유가 없어 통과 불가 → 북측 우회가 유일한 평탄면 회랑.
  [-82.0, -24.0], [-82.0, -34.0], [-83.0, -44.0], [-86.5, -53.0], [-92.0, -61.0], [-100.0, -68.5],
  [-110.0, -74.0], [-121.0, -76.0], [-132.0, -72.0], [-142.0, -65.5], [-150.0, -59.0], [-158.0, -56.0],
  [-163.5, -62.5], [-170.0, -69.5], [-175.5, -74.8], [-180.2, -77.8],
  [-184.0, -80.0],
];

//  수변 산책로(환형): NE 능선 → 수질정화원 서·남측 → 온실 북동 → 동측 주머니 → 관리사무소 앞마당(포장 통과)
//  → 남측 능선 → 원형공간 4개 남서쪽 평탄면 가장자리(호안 경계 안쪽 3~4 m)를 따라 서북으로 우회(v3.7.4) → 수조 3기 핀치 → 서측 전망대(J_west) → 북측 물가 → 카페테리아 나루 → 선유정 앞마당 → NE 능선
const CP_RIVER = [
  [169.5, 24.4], [172.0, 26.1], [174.6, 28.0], [177.0, 29.8], [179.0, 31.6], [182.0, 34.6], [185.0, 37.5],
  [188.0, 40.5], [191.0, 43.7], [193.4, 46.8],
  // 수질정화원 서측(로컬 u = -19.2) → 남서 모서리 → 남측(v = 24.04)
  [181.52, 49.46], [177.28, 56.25], [173.04, 63.03], [168.80, 69.82], [164.56, 76.60], [161.11, 82.11],
  [160.30, 86.44], [161.81, 88.92], [163.44, 90.10], [168.52, 93.28], [174.46, 96.99], [180.40, 100.70],
  [185.49, 103.88],
  // 동측 모서리 → v3.7.1: 확장 온실(선유도 컨서버토리) 북·동측을 돌아 완만해진 성토 사면 발끝(로컬 w≥44 m · 지반 13.80)을 따라 남측으로
  //  (구 온실 동측 호는 새 사면 성토부(w 31~45 m)를 가로질러 fill 0.37 m 까지 올라갔음 — 평탄면 회랑으로 재배치)
  [188.60, 104.20], [191.53, 102.89], [194.71, 97.80], [198.42, 91.86], [202.13, 85.93], [205.00, 80.80],
  [207.60, 77.20], [209.80, 74.20], [213.60, 73.80], [217.30, 75.40], [220.40, 78.40], [222.80, 82.00],
  [223.30, 85.50], [222.40, 88.80], [220.60, 92.20], [218.20, 95.70], [215.80, 99.20], [212.80, 102.80],
  [210.30, 106.20], [208.60, 109.00], [206.60, 112.00], [203.80, 115.60], [200.80, 119.20],
  // 정문 도보 건너(개구부) → 관리사무소 북서측(로컬 v = −11.5) → 서측 모서리 우회 → 남측 앞마당(포장 통과)
  [197.60, 122.20], [194.30, 124.20], [191.00, 123.60], [188.20, 121.20], [186.20, 117.80], [185.30, 114.90],
  [181.90, 112.80], [178.40, 110.80], [175.00, 108.70], [171.60, 106.60], [168.10, 104.60], [164.70, 102.50],
  [161.30, 100.50], [157.90, 98.40], [154.40, 96.30], [152.10, 94.40], [150.10, 97.90], [147.00, 103.00],
  [143.90, 108.20], [141.80, 111.50], [141.00, 116.00], [143.20, 118.40], [146.00, 119.60], [148.80, 119.20],
  // 앞마당 통과(개구부) → 남서 모서리 → 남측 능선
  [147.20, 121.90], [146.20, 126.50], [146.50, 131.50], [147.80, 136.50], [149.80, 141.50], [151.60, 146.20],
  [152.60, 149.60], [151.90, 152.20], [150.20, 155.00], [146.50, 153.40], [143.50, 151.80], [141.00, 150.50],
  [136.50, 148.20],
  [132.00, 145.90], [127.20, 143.50], [122.40, 141.00], [117.50, 138.50], [113.00, 136.20], [108.50, 133.90],
  [104.00, 131.60], [99.50, 128.90], [95.00, 126.20], [91.00, 123.60], [87.00, 121.00], [82.50, 118.10],
  [78.00, 115.20], [74.00, 112.60], [70.00, 110.00], [65.50, 107.00], [61.00, 104.10], [57.00, 101.50],
  [53.00, 98.90], [48.50, 96.00], [44.00, 93.10], [40.00, 90.50], [36.00, 87.90], [31.50, 85.00],
  [27.00, 82.00], [23.00, 79.40], [19.00, 76.80], [14.50, 73.90], [10.00, 71.00], [6.00, 68.40],
  [2.00, 65.80], [-2.50, 62.90], [-6.90, 60.00], [-11.00, 57.40], [-15.00, 54.80], [-19.50, 51.90],
  [-23.90, 49.00], [-28.00, 46.30], [-32.00, 43.70], [-36.40, 40.80], [-40.80, 38.00], [-45.00, 35.30],
  [-49.00, 32.70], [-53.30, 29.80], [-57.70, 27.00], [-62.00, 24.30], [-66.00, 21.60], [-70.50, 18.70],
  [-74.70, 16.00], [-79.00, 13.30], [-83.00, 10.60],
  // v3.7.4: 사용자 JSON 값으로 원형공간 4개가 영구 고정 — 원형극장(−112.5,−57 · r12.5)이 북서로 6.5 m 옮겨와 v3.7.3b의
  //  "원형극장 북측 안쪽 호(반경 약 17 m)"가 원 안을 관통하게 됐고, 원형극장 북측과 mainSpine 사이 틈도 2.4 m뿐이라 회랑이 될 수 없다.
  //  → 수변 순환로(riverLoop)는 원래 역할대로 평탄면 남서쪽 가장자리(호안 경계선에서 2~4 m 안쪽 · field 36.8~38.3)를 따라
  //  원형쉼터·환경놀이마당 남쪽을 지나 서북으로 빠지고, 기존 서측 구간(−155,−36.2)에 접합한다.
  //  (원주 최소 여유: 원형쉼터 3.38 m · 환경놀이마당 2.06 m · 원형극장— )
  [-87.00, 8.20], [-91.00, 5.60], [-95.50, 3.00], [-100.00, 0.60], [-104.50, -2.40], [-109.00, -5.60],
  [-113.50, -8.80], [-118.00, -12.20], [-122.50, -15.40], [-127.00, -18.30], [-131.50, -20.60], [-136.50, -23.00],
  [-141.50, -26.00], [-146.00, -29.20], [-150.50, -32.60], [-155.00, -36.20],
  [-158.50, -38.50], [-163.00, -41.40], [-168.00, -44.60],
  // 원형 수조 3기 핀치 → 서측 전망대(J_west)
  [-174.00, -46.20], [-177.00, -47.70], [-180.30, -50.30], [-182.80, -52.10], [-184.30, -54.80],
  [-184.40, -58.00], [-183.40, -61.20], [-182.40, -64.00], [-181.50, -66.30], [-180.60, -68.30],
  [-180.00, -70.20], [-180.40, -72.20], [-181.40, -73.80], [-182.20, -75.80], [-183.20, -77.80],
  [-184.00, -80.00],
  // 전망대 데크 남동측 → 북측 물가 능선
  [-182.20, -85.00], [-179.30, -90.30], [-175.20, -95.80], [-170.20, -101.30], [-164.80, -106.80],
  [-160.20, -111.80], [-156.50, -116.80], [-152.00, -117.00], [-148.60, -116.00], [-144.00, -113.80],
  [-139.00, -111.80], [-134.00, -109.80], [-129.00, -107.60], [-124.00, -105.40], [-119.00, -103.40],
  [-114.00, -101.80], [-109.00, -100.30], [-104.00, -98.80], [-99.00, -97.70], [-94.00, -97.00],
  [-89.00, -96.70], [-84.00, -96.80], [-80.50, -96.50],
  // 카페테리아 나루 — 평탄면(+v) 출입구 앞
  [-78.60, -93.20], [-76.80, -89.80], [-75.40, -87.40], [-73.40, -85.80], [-69.00, -83.60],
  [-64.50, -81.30], [-60.00, -79.00], [-56.00, -77.00], [-52.00, -74.90], [-49.00, -74.30],
  [-46.20, -75.40], [-43.80, -78.00], [-42.00, -80.50],
  // 북측 물가 → 선유정 앞마당(계단 하단 앞) → NE 능선
  [-39.00, -77.20], [-36.00, -74.80], [-33.00, -72.50], [-30.90, -71.00], [-27.00, -68.00],
  [-23.00, -64.80], [-19.00, -61.50], [-15.00, -58.40], [-11.00, -55.90], [-7.20, -54.00],
  [-2.50, -51.20], [2.00, -48.40], [6.50, -45.80], [11.00, -43.80], [15.50, -42.60], [20.60, -42.00],
  [25.00, -40.10], [29.00, -38.40], [33.00, -36.70], [37.00, -34.70], [41.00, -32.40], [45.00, -30.60],
  [49.90, -29.00], [54.60, -28.00], [59.80, -27.00], [65.00, -26.60], [69.00, -27.40], [72.40, -25.60],
  [75.20, -23.60], [77.40, -21.60], [80.00, -19.20], [83.00, -16.80], [86.50, -14.00], [90.40, -11.30],
  [94.80, -8.60], [99.00, -6.20], [103.00, -3.80], [106.50, -1.80], [110.00, 0.30], [114.00, 2.70],
  [118.00, 5.00], [121.40, 7.00], [124.00, 8.50], [128.00, 10.80], [130.00, 12.00], [133.00, 13.70],
  [135.80, 15.00], [138.50, 16.00], [142.00, 17.00], [145.00, 17.50], [149.00, 17.90], [153.00, 17.80],
  [157.00, 17.30], [160.00, 18.40], [163.00, 20.40], [166.00, 22.30],
];

//  동측 연결(정문 도보 끝 → NE 능선 접합) — 주 산책로와 수변 산책로를 잇는 환형 연결부
const CP_LINK_EAST = [
  [145.0, 84.7], [148.5, 79.0], [152.5, 72.5], [156.5, 66.0], [160.5, 59.0], [163.8, 52.0],
  [166.0, 45.0], [167.0, 38.0], [167.6, 31.5], [169.5, 24.4],
];

// ── v3.9.2: 북측 강변 하강 계단 (노란색 '내려가는 길') + 선유도선착장 (빨간색 스케치) ──────
// 사용자 첨부 19752 사진(선유도 상공에서 북동쪽 능선을 내려다본 부감)을 카메라 역투영해 얻은 실측 좌표.
//  · 노란 두 줄: 왼줄 (119.17,3.93)→(136.27,−22.57) · 오른줄 (135.03,11.50)→(152.12,−13.37) — 회랑 폭 ≈ 20 m.
//    회랑 중심선을 따라 폭 4.8 m(hw 2.4) 계단이 외곽 수변 산책로(riverLoop)에서 호안 수변 산책로(y 0.70)까지 사면을 내려간다.
//  · 빨간 스케치: 부잔교 외곽 (84.9,−88.9)·(92.2,−94.4)·(127.5,−76.7)·(122.5,−65.2) → 길이 42.0 m · 폭 10.5 m · 중심 (106.8,−81.3) · rot −0.51 rad.
//    접속 도교 2줄은 스케치 두 다리(서 (97.2,−74.3)→(103.0,−83.9) · 동 (112.9,−68.7)→(117.8,−76.0))의 방향을 따라 호안 수변 산책로(y 0.70)에서 부잔교 +v 변으로 잇는다.
export const NORTH_RAMP = Object.freeze({
  id: 'northRamp', label: '북측 강변 콘크리트 경사로',
  a: [127.10, 7.70],     // 평탄면 끝(외곽 수변 산책로 바로 북측 · field 35.75)
  b: [145.95, -20.59],   // 호안 수변 산책로 착지(field 1.81 · 지반 y 0.70)
  hw: 2.4,               // 폭 4.8 m
  step: 0.5,             // 표본 간격 0.5 m (연속 콘크리트 경사면 · 단차 0)
  maxStepRise: 0.45,     // 0.5 m 표본 간 최대 상승(연속 경사 상한 — 단차 아님)
});
// 사용자가 노란 펜으로 표시한 회랑(왼줄 → 오른줄) — 계단은 이 안에 놓이고, 회랑 안 교목은 결정론적으로 옆으로 비킨다.
export const NORTH_RAMP_CORRIDOR = Object.freeze([
  [119.17, 3.93], [123.34, -3.24], [127.41, -9.33], [130.68, -14.39], [133.02, -19.15], [136.27, -22.57],
  // 호안 수변 산책로 밴드와 계단 착지부 끝너머(호안 끝)까지 — 계단 축 ±2.5 m · 끝단 +1.0 m
  [144.42, -22.81], [148.58, -20.04],
  [152.12, -13.37], [150.07, -10.10], [147.08, -4.86], [143.29, -0.12], [138.45, 5.51], [135.03, 11.50],
]);
export const NORTH_PIER = Object.freeze({
  id: 'seonyudoPier', name: '선유도선착장',
  dock: { center: [106.8, -81.3], rot: -0.51, length: 42.0, width: 10.5, deckY: 0.86, deckThick: 0.12, hullTopY: 0.74, hullBottomY: -0.34 },
  bridgeWidth: 2.8,
  bridges: [
    { id: 'pierBridgeW', label: '서측 접속 도교', shore: [93.84, -68.77], dockU: -4.78, deckYShore: 0.72 },
    { id: 'pierBridgeE', label: '동측 접속 도교', shore: [108.19, -61.58], dockU: 11.72, deckYShore: 0.72 },
  ],
  bollardU: [-15.0, -5.0, 5.0, 15.0],
  fenderU: [-17.5, -10.5, -3.5, 3.5, 10.5, 17.5],
  shelter: { u: -13.5, v: 0.4, w: 6.2, d: 3.4, h: 2.8 },
  dockSign: { u: -8.6, v: 3.5 },
  shoreSign: { bridge: 'pierBridgeW', along: -0.6, lateral: -2.5 },
  railInset: 0.16, railH: 1.05, railSpacing: 2.0, bridgeRailSpacing: 1.8,
});

//  지선: [id, 이름, 제어점, 반폭, 연결 대상 시설]
const SPUR_DEFS = [
  { id: 'spurObsRamp', label: '전망대 무장애 경사로 착지부', hw: 1.55, target: 'obsRampLanding', surface: 'granite',
    cps: [[-180.0, -70.2], [-182.0, -69.3], [-184.0, -68.6], [-185.5, -68.5]] },
  { id: 'spurObsStair', label: '전망대 목재 계단 착지부', hw: 1.55, target: 'obsStairFoot', surface: 'granite',
    cps: [[-184.0, -80.0], [-184.8, -83.5], [-186.0, -87.0], [-187.26, -89.94]] },
  { id: 'spurStoryHall', label: '이야기관 앞마당(남동 입구)', hw: 1.5, target: 'storyHallApron', surface: 'granite',
    cps: [[83.8, 76.5], [85.6, 74.2], [87.45, 71.68]] },
  { id: 'spurGreenPillars', label: '녹색기둥의 정원 남서 입구', hw: 1.5, target: 'greenPillars', surface: 'marl',
    cps: [[48.12, 54.33], [50.6, 50.5], [52.8, 47.1], [54.34, 44.68]] },
  // v3.7.4: 시간의 정원이 반지하 생태공원으로 절토되며 진입로는 둘레 산책로(timeRing, u=-22.5)에서 끝난다 — 육교·계단으로 연결.
  { id: 'spurTimeGarden', label: '시간의 정원 북서 입구', hw: 1.5, target: 'timeGarden', surface: 'granite',
    cps: [[-1.43, 17.63], [0.2, 15.1], [0.75, 14.27]] },
  { id: 'spurTimeGardenSE', label: '시간의 정원 동측 십자 통로', hw: 1.45, target: 'timeGarden', surface: 'marl',
    cps: [[22.0, 30.2], [25.0, 25.0], [28.5, 20.5], [31.0, 16.8], [32.11, 13.2], [30.5, 12.2], [29.2, 11.3]] },
  { id: 'spurRestroom', label: '화장실 남측 출입구', hw: 1.45, target: 'restroom', surface: 'marl',
    cps: [[-29.5, 45.3], [-29.3, 40.5], [-29.2, 35.2], [-29.2, 33.2]] },
  { id: 'spurSeonyujeong', label: '선유정 8단 계단 하단', hw: 1.3, target: 'seonyujeongStairFoot', surface: 'marl',
    cps: [[77.4, -21.6], [78.3, -22.9], [79.07, -24.09]] },
  { id: 'spurCafeteria', label: '카페테리아 나루 평탄면 출입구', hw: 1.5, target: 'cafeteriaEntrance', surface: 'granite',
    cps: [[-62.68, -80.36], [-61.5, -82.5], [-60.41, -84.82]] },
  { id: 'spurGreenhouse', label: '유리 온실 1 북동 출입구', hw: 1.35, target: 'greenhouse1', surface: 'granite',
    cps: [[216.40, 74.95], [215.60, 77.40], [214.20, 80.90]] },
  { id: 'spurCheckpoint', label: '정문 계단 착지부 ↔ 수변 순환로 연결(조류관찰대 방면)', hw: 1.4, target: 'gateWalkStairFoot', surface: 'granite',
    cps: [[203.20, 120.20], [204.20, 117.20], [205.20, 114.40], [206.00, 112.40]] },
  // v3.7.3b: v3.7.3에서 안쪽 잔디밭으로 옮긴 원형공간 광장으로 향하던 spurCircularSpaces는 실제 위치 복귀와 함께 폐기 —
  //  원형공간 4개는 이제 주 산책로(mainSpine)·외곽 수변 순환로(riverLoop)의 북측 호가 바로 옆을 지나고, 동측 회랑(원주 여유 2.3~6 m)으로
  //  직접 접근하므로 별도 지선이 필요 없다(4개 원 사이 실제 틈은 0.3~2 m로 지선 폭 2.7 m가 들어갈 수 없다).
];

// ── 유틸 ────────────────────────────────────────────────────────────────────
function tMulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Catmull-Rom 표본화 (1 m 간격 상한) — closed 이면 순환
export function catmullRom(cps, step, closed) {
  const P = closed ? [cps[cps.length - 1]].concat(cps, [cps[0], cps[1]]) : [cps[0]].concat(cps, [cps[cps.length - 1]]);
  const out = [];
  const n0 = closed ? 1 : 1;
  const limit = closed ? P.length - 2 : P.length - 2;
  for (let i = n0; i < limit; i++) {
    const p0 = P[i - 1], p1 = P[i], p2 = P[i + 1], p3 = P[i + 2];
    const seg = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
    const n = Math.max(1, Math.ceil(seg / step));
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      const x = 0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
      const z = 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
      out.push([x, z]);
    }
  }
  out.push(closed ? [cps[0][0], cps[0][1]] : [cps[cps.length - 1][0], cps[cps.length - 1][1]]);
  return out;
}

function tangentAt(pts, i, closed) {
  const n = pts.length;
  const a = pts[closed ? (i - 1 + n) % n : Math.max(0, i - 1)];
  const b = pts[closed ? (i + 1) % n : Math.min(n - 1, i + 1)];
  let dx = b[0] - a[0], dz = b[1] - a[1];
  const L = Math.hypot(dx, dz) || 1;
  return [dx / L, dz / L];
}

function frame(center, rot) {
  const c = Math.cos(rot), s = Math.sin(rot);
  return { center, rot, cos: c, sin: s, uv: (u, v) => [center[0] + u * c + v * s, center[1] - u * s + v * c], inv: (x, z) => { const dx = x - center[0], dz = z - center[1]; return [dx * c - dz * s, dx * s + dz * c]; } };
}

// 기존 포장(정문 도보 · 관리사무소 앞마당) 폴리곤 — 개구부(포장 통과) 판정용
function existingPavement(LB) {
  const YB = buildYanghwaLayout();
  const gw = YB.gateWalk;
  const half = gw.halfWidth + 0.35;               // 연석 바깥까지
  const gwp = [];
  const N = 60;
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    gwp.push([gw.start[0] + (gw.end[0] - gw.start[0]) * t, gw.start[1] + (gw.end[1] - gw.start[1]) * t]);
  }
  const walk = ribbonPoly(gwp, half);
  const mo = LB.managementOffice;
  const moF = frame(mo.center, mo.rot);
  const u0 = -7.0, u1 = 7.0, v0 = 8.1, v1 = 14.1;
  const plaza = [moF.uv(u0, v0), moF.uv(u1, v0), moF.uv(u1, v1), moF.uv(u0, v1)];
  // 차도(gateRoad) — 겹침 금지 대상(개구부 아님). 에이프런(성토 사면) 포함
  const gr = YB.gateRoad;
  const roadPts = gr.pts.map((p) => [p.x, p.z]);
  const roadHalf = gr.pts.map((p) => p.hw + 0.24 + Math.max(0.45, 0.55 * Math.max(0, p.y - p.gC)));
  const road = ribbonPoly(roadPts, roadHalf);
  return { walk, plaza, road, walkHalf: half, plazaRect: [u0, u1, v0, v1], moF, YB };
}

function ribbonPoly(pts, halfs) {
  const n = pts.length, A = [], B = [];
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
    let dx = b[0] - a[0], dz = b[1] - a[1];
    const L = Math.hypot(dx, dz) || 1;
    const nx = -dz / L, nz = dx / L;
    const h = Array.isArray(halfs) ? halfs[i] : halfs;
    A.push([pts[i][0] + nx * h, pts[i][1] + nz * h]);
    B.push([pts[i][0] - nx * h, pts[i][1] - nz * h]);
  }
  return A.concat(B.reverse());
}

export function pointInPoly(x, z, P) {
  let inside = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const xi = P[i][0], zi = P[i][1], xj = P[j][0], zj = P[j][1];
    if (((zi > z) !== (zj > z)) && (x < ((xj - xi) * (z - zi)) / (zj - zi) + xi)) inside = !inside;
  }
  return inside;
}

export function distToPolyline(x, z, pts) {
  let best = Infinity;
  for (let i = 0; i < pts.length - 1; i++) {
    const ax = pts[i][0], az = pts[i][1], bx = pts[i + 1][0], bz = pts[i + 1][1];
    const dx = bx - ax, dz = bz - az;
    const l2 = dx * dx + dz * dz;
    let t = l2 > 0 ? ((x - ax) * dx + (z - az) * dz) / l2 : 0;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const d = Math.hypot(x - (ax + t * dx), z - (az + t * dz));
    if (d < best) best = d;
  }
  return best;
}

// 직선(직교) 폴리라인 표본화 — Catmull-Rom 없이 제어점 사이를 직선으로 잇는다 (v3.6 정원 격자)
export function straightPoly(cps, step, closed) {
  const P = closed ? cps.concat([cps[0]]) : cps;
  const out = [];
  for (let i = 0; i < P.length - 1; i++) {
    const a = P[i], b = P[i + 1];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const n = Math.max(1, Math.ceil(L / step));
    for (let k = 0; k < n; k++) { const t = k / n; out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
  }
  out.push(closed ? [cps[0][0], cps[0][1]] : [cps[cps.length - 1][0], cps[cps.length - 1][1]]);
  return out;
}

// ── 산책로 1본 전개: 표본 + 지형 밀착 상면/하부 + 개구부 ─────────────────────
function buildTrail(def, pav) {
  const kind = def.kind;
  const hw = def.hw;
  const lift = TRAIL_LIFT[kind];
  const closed = !!def.closed;
  const raw = def.straight ? straightPoly(def.cps, def.step || 1.0, closed) : catmullRom(def.cps, def.step || 1.0, closed);
  if (closed) raw.pop();                    // 닫힌 순환: 마지막 표본 = 첫 표본 중복 제거 (접선은 wrap 계산)
  const pts = raw;
  const n = pts.length;
  const stations = [];
  let cum = 0;
  let prev = null;
  const crossOff = [-1, -0.5, 0, 0.5, 1];
  let trimmed = 0;
  for (let i = 0; i < n; i++) {
    const x = pts[i][0], z = pts[i][1];
    if (prev) cum += Math.hypot(x - prev[0], z - prev[1]);
    prev = [x, z];
    const t = tangentAt(pts, i, closed);
    const nx = -t[1], nz = t[0];            // 왼쪽 법선
    const zone = getZoneAt(x, z);
    const inIsland = zone !== ZONE_RIVER;
    const field = inIsland ? getFieldAt(x, z, zone) : 0;
    const gC = getGroundHeight(x, z);
    const fill = getBridgeFillInfo(x, z).frac;
    // 횡단 5점 지반 — 최고점 기준 상면(컷·필), 각 변 하부는 그 변 지반 아래로 매립
    let gMax = gC, gL = gC, gR = gC;
    for (const o of crossOff) {
      const sx = x + nx * hw * o, sz = z + nz * hw * o;
      const g = getGroundHeight(sx, sz);
      if (g > gMax) gMax = g;
      if (o <= -0.999) gL = g;
      if (o >= 0.999) gR = g;
    }
    const topY = gMax + lift;
    stations.push({
      i, x, z, s: cum, tx: t[0], tz: t[1], nx, nz,
      groundY: gC, groundMax: gMax, groundL: gL, groundR: gR,
      topY, botL: Math.min(gL, topY) - 0.35, botR: Math.min(gR, topY) - 0.35,
      field, zone, fill, inIsland,
      lx: x + nx * hw, lz: z + nz * hw, rx: x - nx * hw, rz: z - nz * hw,
    });
  }
  // 시설 footprint 에 닿는 지선 끝은 건물 벽면에 리본 변이 닿도록 정확히 자른다 (건물 관통 0)
  if (def.targetFrame) {
    const tf = def.targetFrame;
    const sd = (x, z) => {
      const uv = tf.inv(x, z);
      const dx = Math.abs(uv[0]) - tf.hu, dz = Math.abs(uv[1]) - tf.hv;
      return dx <= 0 && dz <= 0 ? Math.max(dx, dz) : Math.hypot(Math.max(dx, 0), Math.max(dz, 0));
    };
    let keep = stations.length;
    for (let i = stations.length - 1; i >= 4; i--) {
      if (sd(stations[i].x, stations[i].z) - hw < 0.06) keep = i; else break;
    }
    if (keep < stations.length) {
      stations.length = keep;
      trimmed = stations.length;
    }
  }
  // 절단 반영: 호장 재계산
  const m = stations.length;
  if (trimmed) { let acc = 0; for (let i = 1; i < m; i++) { acc += Math.hypot(stations[i].x - stations[i - 1].x, stations[i].z - stations[i - 1].z); stations[i].s = acc; } }
  // 개구부: 기존 포장 위를 지나는 구간은 리본을 끊는다 (정확한 접합부만)
  const gaps = [];
  let cur = null;
  for (const st of stations) {
    let kindGap = null;
    let gapCircleHit = null;
    if (pointInPoly(st.x, st.z, pav.walk)) kindGap = 'walkway';
    else if (pointInPoly(st.x, st.z, pav.plaza)) kindGap = 'plaza';
    else if (pav.gapCircles) {
      for (const gc of pav.gapCircles) {
        if ((gc.trailIds || []).indexOf(def.id) >= 0 && Math.hypot(st.x - gc.x, st.z - gc.z) < gc.r) { kindGap = gc.kind; gapCircleHit = gc; break; }
      }
    }
    if (kindGap) {
      if (cur && cur.kind === kindGap) { cur.b = st.i; }
      else { if (cur) gaps.push(cur); cur = { a: st.i, b: st.i, kind: kindGap, gc: gapCircleHit }; }
    } else if (cur) { gaps.push(cur); cur = null; }
  }
  if (cur) gaps.push(cur);
  // 닫힌 순환에서 개구부가 시작점을 가로지르면 하나로 합친다
  if (closed && gaps.length >= 2 && gaps[0].a === 0 && gaps[gaps.length - 1].b === m - 1) {
    const last = gaps.pop();
    gaps[0].a = last.a;
  }
  // v4.0 (룩뎁 마감): 시간의 정원 둘레 산책로(timeRing) 개구부 끝 표본을 접합 패드 중심 쪽으로 당겨(반경 R_cut)
  //   패드(1.56 m) 밖으로 남던 리본 모서리 쐐기 잔디 틈을 없앤다. 표본 수·호장(s)·개구부 수는 그대로.
  for (const g of gaps) {
    const gc = g.gc;
    if (!gc || !gc.clip) continue;
    const rc = Math.sqrt(Math.max(0.01, gc.padR * gc.padR - hw * hw)) - 0.03;
    const snap = (idx) => {
      if (idx < 0 || idx >= stations.length) return;
      const st = stations[idx];
      const ox = st.x, oz = st.z;
      const dx = ox - gc.x, dz = oz - gc.z;
      const d = Math.hypot(dx, dz) || 1;
      if (Math.abs(d - rc) < 1e-6) return;
      const nx = gc.x + (dx / d) * rc, nz = gc.z + (dz / d) * rc;
      // 기존 좌우 에지에서 법선을 복원해 새 중심에 다시 건다
      const enx = (st.lx - ox) / hw, enz = (st.lz - oz) / hw;
      st.x = nx; st.z = nz;
      st.lx = nx + enx * hw; st.lz = nz + enz * hw;
      st.rx = nx - enx * hw; st.rz = nz - enz * hw;
    };
    snap(g.a - 1);
    snap(g.b + 1);
  }
  // 리본 구간(개구부 제외)
  const segments = [];
  let segStart = 0;
  for (const g of gaps) {
    if (g.a - segStart >= 2) segments.push([segStart, g.a - 1]);
    segStart = g.b + 1;
  }
  if (m - 1 - segStart >= 2) segments.push([segStart, m - 1]);
  const length = stations[m - 1].s;
  return {
    id: def.id, label: def.label, kind, hw, width: +(hw * 2).toFixed(2), closed,
    riser: def.riser || null,
    surface: def.surface || SURFACE[kind], lift, curbH: CURB_H[kind], curbW: CURB_W[kind], shoulder: SHOULDER[kind],
    stations, length: +length.toFixed(2), gaps, segments, target: def.target || null,
    minField: Math.min.apply(null, stations.map((s) => s.field)),
    maxGround: Math.max.apply(null, stations.map((s) => s.groundMax)),
    minGround: Math.min.apply(null, stations.map((s) => s.groundY)),
    maxFill: Math.max.apply(null, stations.map((s) => s.fill)),
    start: [stations[0].x, stations[0].z], end: [stations[stations.length - 1].x, stations[stations.length - 1].z],
    trimmed,
  };
}

// ── 접합부(정확한 개구부) ────────────────────────────────────────────────────
function findJunctions(trails, pav) {
  const out = [];
  const add = (x, z, ids, kind, label) => {
    for (const j of out) if (Math.hypot(j.x - x, j.z - z) < 3.2 && j.kind === kind) { for (const id of ids) if (j.trailIds.indexOf(id) < 0) j.trailIds.push(id); return; }
    out.push({ id: `J${out.length}`, x: +x.toFixed(2), z: +z.toFixed(2), r: 2.6, trailIds: ids.slice(), kind, label });
  };
  // 끝점 ↔ 다른 산책로(또는 기존 포장) 접합
  for (const t of trails) {
    if (t.closed) continue;                 // 폐합 순환로는 다른 산책로 끝점이 닿을 때만 접합으로 잡힌다
    for (const [x, z, tag] of [[t.start[0], t.start[1], 'start'], [t.end[0], t.end[1], 'end']]) {
      if (t.closed && tag === 'end') continue;
      let best = null;
      for (const o of trails) {
        if (o === t) continue;
        for (const st of o.stations) {
          const d = Math.hypot(st.x - x, st.z - z);
          if (d < 3.2 && (!best || d < best.d)) best = { d, id: o.id };
        }
      }
      if (best) {
        // 정확한 접합점: 상대 산책로 중심선 위로 투영
        add(x, z, [t.id, best.id], 'trail', `${t.id}↔${best.id}`);
        continue;
      }
      if (pointInPoly(x, z, pav.walk)) add(x, z, [t.id], 'walkway', `${t.id}↔gateWalk`);
      else if (pointInPoly(x, z, pav.plaza)) add(x, z, [t.id], 'plaza', `${t.id}↔moPlaza`);
      else {
        const dw = Math.min.apply(null, t.stations.map((s) => distToPolyline(s.x, s.z, pav.walk.map((p) => p))));
        if (dw < 4.0) add(x, z, [t.id], 'walkway', `${t.id}↔gateWalk`);
        else if (t.target) add(x, z, [t.id], 'facility', `${t.id} → ${t.target}`);
        else add(x, z, [t.id], 'end', `${t.id} 끝`);
      }
    }
  }
  // v3.6: 외부 접합(도교 호안 착지·eastLoop·조류관찰대) — 수동 등록
  for (const ej of (pav.extraJunctions || [])) {
    const ex = out.find((j) => j.kind === ej.kind && Math.hypot(j.x - ej.x, j.z - ej.z) < 2.5);
    if (ex) { for (const id of ej.trailIds) if (ex.trailIds.indexOf(id) < 0) ex.trailIds.push(id); }
    else out.push({ id: `J${out.length}`, x: +ej.x.toFixed(2), z: +ej.z.toFixed(2), r: ej.r || 2.6, trailIds: ej.trailIds.slice(), kind: ej.kind, label: ej.label });
  }
  // v3.6: 산책로끼리 중심선이 실제로 교차하는 지점(끝점이 아닌 십자 교차) 자동 검출 — 격자 교차로 접합 패드
  const CELL = 2.0;
  const grid = new Map();
  for (const t of trails) {
    for (const st of t.stations) {
      const k = `${Math.floor(st.x / CELL)},${Math.floor(st.z / CELL)}`;
      let arr = grid.get(k); if (!arr) { arr = []; grid.set(k, arr); }
      arr.push({ t: t.id, x: st.x, z: st.z });
    }
  }
  const crossSeen = new Set();
  for (const t of trails) {
    for (const st of t.stations) {
      const cx = Math.floor(st.x / CELL), cz = Math.floor(st.z / CELL);
      for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
        const arr = grid.get(`${cx + dx},${cz + dz}`); if (!arr) continue;
        for (const o of arr) {
          if (o.t === t.id) continue;
          if (Math.hypot(o.x - st.x, o.z - st.z) > 0.75) continue;
          const key = t.id < o.t ? `${t.id}|${o.t}` : `${o.t}|${t.id}`;
          if (crossSeen.has(key)) continue;
          crossSeen.add(key);
          const mx = (st.x + o.x) / 2, mz = (st.z + o.z) / 2;
          if (out.some((j) => j.kind === 'trail' && j.trailIds.indexOf(t.id) >= 0 && j.trailIds.indexOf(o.t) >= 0 && Math.hypot(j.x - mx, j.z - mz) < 4.0)) continue;
          out.push({ id: `J${out.length}`, x: +mx.toFixed(2), z: +mz.toFixed(2), r: 2.6, trailIds: [t.id, o.t], kind: 'trail', label: `${t.id}↔${o.t}` });
        }
      }
    }
  }
  // v3.6: 하부 강변 일주 접합 패드는 호안 폭(1.45 m)에 맞춰 작게 — 부유·수역 침범 방지
  for (const j of out) if (j.kind === 'trail' && j.trailIds.indexOf('lowerRiverside') >= 0) j.r = 1.5;
  return out;
}

// ── v3.9.2: 선유도선착장 레이아웃 (순수 JS) ─────────────────────────────────────
// 부잔교 본체(부유식 폰툰 데크) + 접속 도교 2줄 + 난간·계선주·안내판 위치를 계산한다.
// builders(trails.js)와 검증 스크립트가 같은 값을 공유한다.
function segPosts(a, b, spacing) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const n = Math.max(1, Math.round(L / spacing));
  const out = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    out.push([+(a[0] + (b[0] - a[0]) * t).toFixed(3), +(a[1] + (b[1] - a[1]) * t).toFixed(3)]);
  }
  return out;
}

export function buildNorthPierLayout() {
  const D = NORTH_PIER.dock;
  const c = Math.cos(D.rot), s = Math.sin(D.rot);
  const uv = (u, v) => [D.center[0] + u * c + v * s, D.center[1] - u * s + v * c];
  const r2 = (v) => +v.toFixed(2);
  const halfL = D.length / 2, halfW = D.width / 2;
  const corners = [uv(-halfL, -halfW), uv(halfL, -halfW), uv(halfL, halfW), uv(-halfL, halfW)].map((p) => [r2(p[0]), r2(p[1])]);
  const bridges = NORTH_PIER.bridges.map((b) => {
    const end = uv(b.dockU, halfW);
    const dx = end[0] - b.shore[0], dz = end[1] - b.shore[1];
    const len = Math.hypot(dx, dz);
    const dir = [dx / len, dz / len];
    const nrm = [-dir[1], dir[0]];
    return {
      id: b.id, label: b.label, start: [r2(b.shore[0]), r2(b.shore[1])], end: [r2(end[0]), r2(end[1])],
      dockU: b.dockU, width: NORTH_PIER.bridgeWidth, halfWidth: NORTH_PIER.bridgeWidth / 2,
      length: +len.toFixed(2), dir: [+dir[0].toFixed(4), +dir[1].toFixed(4)], normal: [+nrm[0].toFixed(4), +nrm[1].toFixed(4)],
      deckYShore: b.deckYShore, deckYDock: D.deckY,
      shoreGroundY: +getGroundHeight(b.shore[0], b.shore[1]).toFixed(3),
      shoreField: +getFieldAt(b.shore[0], b.shore[1], getZoneAt(b.shore[0], b.shore[1])).toFixed(2),
      shoreZone: getZoneAt(b.shore[0], b.shore[1]),
    };
  });
  // 부잔교 +v 변의 접속 도교 개구부(난간이 끊기는 곳)
  const openHalf = NORTH_PIER.bridgeWidth / 2 + 0.3;
  const openings = bridges.map((b) => ({ id: b.id, dockU: b.dockU, u0: +(b.dockU - openHalf).toFixed(2), u1: +(b.dockU + openHalf).toFixed(2) })).sort((a, b) => a.u0 - b.u0);
  // 난간 구간(로컬 u,v) — -v 변(강쪽)·±u 변은 연속, +v 변(호안쪽)은 개구부 2곳에서 끊는다
  const ins = NORTH_PIER.railInset;
  const uMin = -halfL + ins, uMax = halfL - ins, vMin = -halfW + ins, vMax = halfW - ins;
  const railSegs = [
    { a: [uMin, vMin], b: [uMax, vMin] },
    { a: [uMax, vMin], b: [uMax, vMax] },
    { a: [uMin, vMax], b: [uMin, vMin] },
  ];
  let cur = uMin;
  for (const o of openings) {
    if (o.u0 - cur > 0.6) railSegs.push({ a: [cur, vMax], b: [o.u0, vMax] });
    cur = o.u1;
  }
  if (uMax - cur > 0.6) railSegs.push({ a: [cur, vMax], b: [uMax, vMax] });
  let dockPosts = [];
  for (const sg of railSegs) {
    for (const p of segPosts(sg.a, sg.b, NORTH_PIER.railSpacing)) {
      if (!dockPosts.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < 0.25)) dockPosts.push(p);
    }
  }
  // 접속 도교 난간 기둥(양측) — 도교 로컬 u(0=호안 착지, L=부잔교 변) 기준
  const bridgeRails = bridges.map((b) => {
    const n = Math.max(2, Math.round(b.length / NORTH_PIER.bridgeRailSpacing));
    const us = [];
    for (let i = 0; i <= n; i++) us.push(+(0.25 + (b.length - 0.25) * (i / n)).toFixed(3));
    return { id: b.id, postsU: us, sides: [-1, 1] };
  });
  const bollards = NORTH_PIER.bollardU.map((u, i) => ({ id: `pierBollard_${i}`, u, v: -(halfW - 0.62), world: uv(u, -(halfW - 0.62)).map(r2) }));
  const fenders = NORTH_PIER.fenderU.map((u, i) => ({ id: `pierFender_${i}`, u, v: -(halfW + 0.34), world: uv(u, -(halfW + 0.34)).map(r2) }));
  const shelter = { u: NORTH_PIER.shelter.u, v: NORTH_PIER.shelter.v, w: NORTH_PIER.shelter.w, d: NORTH_PIER.shelter.d, h: NORTH_PIER.shelter.h, world: uv(NORTH_PIER.shelter.u, NORTH_PIER.shelter.v).map(r2) };
  const dockSign = { u: NORTH_PIER.dockSign.u, v: NORTH_PIER.dockSign.v, title: '선유도선착장', sub: 'Seonyudo Pier · 한강나들목', world: uv(NORTH_PIER.dockSign.u, NORTH_PIER.dockSign.v).map(r2) };
  // 호안 안내판 — 서측 접속 도교 착지 옆 호안 산책로
  const bw = bridges.find((b) => b.id === NORTH_PIER.shoreSign.bridge) || bridges[0];
  const ssx = bw.start[0] + bw.dir[0] * NORTH_PIER.shoreSign.along + bw.normal[0] * NORTH_PIER.shoreSign.lateral;
  const ssz = bw.start[1] + bw.dir[1] * NORTH_PIER.shoreSign.along + bw.normal[1] * NORTH_PIER.shoreSign.lateral;
  const shoreZone = getZoneAt(ssx, ssz);
  const shoreSign = {
    x: r2(ssx), z: r2(ssz), y: r2(getGroundHeight(ssx, ssz)), zone: shoreZone,
    field: shoreZone === 'river' ? -1 : +getFieldAt(ssx, ssz, shoreZone).toFixed(2),
    rotY: Math.atan2(-bw.dir[0], -bw.dir[1]),   // 호안 쪽에서 도교를 바라보도록
    title: '선유도선착장', sub: 'Seonyudo Pier',
  };
  return {
    id: NORTH_PIER.id, name: NORTH_PIER.name,
    dock: { center: D.center.slice(), rot: D.rot, length: D.length, width: D.width, deckY: D.deckY, deckThick: D.deckThick,
      hullTopY: D.hullTopY, hullBottomY: D.hullBottomY, corners, halfL, halfW },
    bridges, openings, railSegs: railSegs.map((sg) => ({ a: sg.a, b: sg.b })), dockPosts, bridgeRails,
    bollards, fenders, shelter, dockSign, shoreSign,
    counts: { bridges: bridges.length, dockPosts: dockPosts.length, bridgeRailPosts: bridgeRails.reduce((a, b) => a + b.postsU.length * 2, 0), bollards: bollards.length, fenders: fenders.length, signs: 2 },
  };
}

// ── 통합 레이아웃 ───────────────────────────────────────────────────────────
export function buildTrailsLayout(buildingsLayout) {
  const LB = buildingsLayout || buildBuildingsLayout();
  const pav = existingPavement(LB);
  const defs = [
    { id: 'mainSpine', label: '중앙 주 산책로', kind: 'main', hw: 2.1, cps: CP_MAIN },
    { id: 'riverLoop', label: '외곽 수변 산책로', kind: 'river', hw: 1.55, cps: CP_RIVER, closed: true },
    { id: 'linkEast', label: '동측 연결 산책로', kind: 'river', hw: 1.5, cps: CP_LINK_EAST },
    // v3.9.2 → v3.6: 북측 강변 콘크리트 경사로 — 외곽 수변 산책로 ↔ 호안 수변 산책로(노란색 '내려가는 길')
    { id: NORTH_RAMP.id, label: NORTH_RAMP.label, kind: 'ramp', hw: NORTH_RAMP.hw, cps: [NORTH_RAMP.a.slice(), NORTH_RAMP.b.slice()], step: NORTH_RAMP.step, surface: 'concrete' },
  ];
  for (const s of SPUR_DEFS) defs.push({ id: s.id, label: s.label, kind: 'spur', hw: s.hw, cps: s.cps, target: s.target, surface: s.surface });
  // v3.6: 실제 지도 4장 기반 정밀 산책로·동선 (하부 강변 일주 · 정원 격자 · 잔디마당 · 서측 곡선 · 장애인주차장)
  const pier = buildNorthPierLayout();
  const T36L = buildTrails36Layout({ LB, YB: pav.YB, pier });
  for (const d of T36L.defs) defs.push(d);
  pav.gapCircles = T36L.gapCircles; pav.extraJunctions = T36L.extraJunctions;
  const targetFrames = {
    greenPillars: { inv: frame(LB.greenPillars.center, LB.greenPillars.rot).inv, hu: LB.greenPillars.size[0] / 2, hv: LB.greenPillars.size[1] / 2 },
    timeGarden: { inv: frame(LB.timeGarden.center, LB.timeGarden.rot).inv, hu: LB.timeGarden.size[0] / 2, hv: LB.timeGarden.size[1] / 2 },
    restroom: { inv: frame(LB.restroom.center, LB.restroom.rot).inv, hu: LB.restroom.size[0] / 2, hv: LB.restroom.size[1] / 2 },
    cafeteriaEntrance: { inv: frame(LB.cafeteria.center, LB.cafeteria.rot).inv, hu: LB.cafeteria.size[0] / 2, hv: LB.cafeteria.size[1] / 2 },
    greenhouse1: { inv: frame(LB.waterPurification.greenhouses[0].center, LB.waterPurification.greenhouses[0].rot).inv, hu: LB.waterPurification.greenhouses[0].size[0] / 2, hv: LB.waterPurification.greenhouses[0].size[1] / 2 },
  };
  for (const d of defs) if (d.target && targetFrames[d.target]) d.targetFrame = targetFrames[d.target];
  const trails = defs.map((d) => buildTrail(d, pav));
  const junctions = findJunctions(trails, pav);
  const byKind = { main: 0, river: 0, spur: 0, ramp: 0, lower: 0, grid: 0 };
  for (const t of trails) byKind[t.kind] += t.length;
  const total = trails.reduce((a, t) => a + t.length, 0);
  return {
    seed: 20371230,
    trails, junctions, pier,
    wallDecks: T36L.wallDecks, steps: T36L.steps, parking: T36L.parking, clearanceExtras: T36L.clearanceExtras,
    gapCircles: T36L.gapCircles, extraJunctions: T36L.extraJunctions, meta36: T36L.meta,
    pavement: { gateWalkHalf: +pav.walkHalf.toFixed(2), plazaRect: pav.plazaRect, poly: pav },
    totals: {
      count: trails.length,
      length: +total.toFixed(2),
      byKind: { main: +byKind.main.toFixed(2), river: +byKind.river.toFixed(2), spur: +byKind.spur.toFixed(2), ramp: +byKind.ramp.toFixed(2), lower: +byKind.lower.toFixed(2), grid: +byKind.grid.toFixed(2) },
      junctionCount: junctions.length,
      openingCount: trails.reduce((a, t) => a + t.gaps.length, 0),
      stationCount: trails.reduce((a, t) => a + t.stations.length, 0),
      pier: { bridges: pier.bridges.length, dockLengthM: pier.dock.length, dockWidthM: pier.dock.width, deckY: pier.dock.deckY },
      t36: { wallDecks: T36L.wallDecks.length, steps: T36L.steps.length, parkingBays: T36L.parking.bays.count, bollards: T36L.parking.bollards.length },
    },
  };
}

// ── 조경 소품·식생 정리: 산책로 중심선에서 결정론적으로 밀어낸다 ─────────────
// 공유 PRNG 를 소비하지 않으므로 기존 배치 순서·개수는 그대로다.
function trailCorridorDist(trails, x, z) {
  // v3.6: 폐합 순환로(riverLoop·lowerRiverside·timeRing)에서 첫 표본 기준 조기 종료가 오판하던 문제 수정 —
  //  표본을 stride 간격으로 훑어 최근접 후보를 찾고 그 주변 ±stride 만 정밀 확인한다(정확도 유지·고속).
  let best = { d: Infinity, id: null, hw: 0 };
  for (const t of trails) {
    const st = t.stations, n = st.length;
    if (!n) continue;
    const stride = n > 24 ? 3 : 1;
    let bi = 0, bd2 = Infinity;
    for (let i = 0; i < n; i += stride) {
      const dx = st[i].x - x, dz = st[i].z - z, d2 = dx * dx + dz * dz;
      if (d2 < bd2) { bd2 = d2; bi = i; }
    }
    let dmin2 = bd2;
    for (let k = -stride; k <= stride; k++) {
      const j = (bi + k + n) % n;
      const dx = st[j].x - x, dz = st[j].z - z, d2 = dx * dx + dz * dz;
      if (d2 < dmin2) dmin2 = d2;
    }
    const d = Math.sqrt(dmin2) - t.hw;
    if (d < best.d) best = { d, id: t.id, hw: t.hw };
  }
  return best;
}

function obsClearanceGeom(LB) {
  const ob = buildObservatoryLayout();
  const basins = (LB && LB.circularBasins && LB.circularBasins.basins ? LB.circularBasins.basins : []).map((b) => ({ x: b.center[0], z: b.center[1], r: b.radius }));
  return {
    basins,
    rampHalf: ob.ramp.width / 2,
    rampPts: ob.ramp.pts.map((p) => ({ x: p.x, z: p.z })),
    stairHalf: ob.stair.width / 2,
    stair: [ob.stair.top.slice(), ob.stair.foot.slice()],
  };
}
function obsClearAt(geom, x, z) {
  let dR = Infinity;
  for (const p of geom.rampPts) { const d = Math.hypot(x - p.x, z - p.z); if (d < dR) dR = d; }
  dR -= geom.rampHalf;
  let dS = Infinity;
  for (let k = 0; k <= 20; k++) {
    const t = k / 20;
    const sx = geom.stair[0][0] + (geom.stair[1][0] - geom.stair[0][0]) * t;
    const sz = geom.stair[0][1] + (geom.stair[1][1] - geom.stair[0][1]) * t;
    const d = Math.hypot(x - sx, z - sz);
    if (d < dS) dS = d;
  }
  dS -= geom.stairHalf;
  let dB = Infinity;
  for (const b of geom.basins) { const d = Math.hypot(x - b.x, z - b.z) - b.r; if (d < dB) dB = d; }
  return Math.min(dR, dS, dB);
}

function distToPoly(x, z, P) {
  let dmin = Infinity;
  for (let i = 0; i < P.length; i++) {
    const a = P[i], b = P[(i + 1) % P.length];
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const l2 = dx * dx + dz * dz;
    let t = l2 > 0 ? ((x - a[0]) * dx + (z - a[1]) * dz) / l2 : 0;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const d = Math.hypot(x - (a[0] + t * dx), z - (a[1] + t * dz));
    if (d < dmin) dmin = d;
  }
  return pointInPoly(x, z, P) ? -dmin : dmin;
}

function validSpot(trails, LB, x, z, minField, obsGeom, pav, reach, maxGround, bandCorridorOk) {
  const zone = getZoneAt(x, z);
  if (zone === ZONE_RIVER) return null;
  const field = getFieldAt(x, z, zone);
  if (field < minField) return null;
  // v3.9.2: 노란 회랑(북측 하강 계단 표시 구역) 안에는 어떤 소품도 두지 않는다 — 회랑 경계에서 1.2 m 밖
  if (distToPoly(x, z, NORTH_RAMP_CORRIDOR) < 1.2 && !(bandCorridorOk && field <= 4.6)) return null;
  // v3.6: 호안 산책로 밴드(field ≤ 4.6, 지반 y 0.70)는 양화대교 성토부 바로 아래라도 성토 높이 0 —
  //      성토 회피는 밴드 바깥(field > 4.6)에서만 적용한다.
  const g = getGroundHeight(x, z);
  if (field > 4.6 && getBridgeFillInfo(x, z).frac > 0.02 && g > 0.85) return null;
  if (maxGround != null && g > maxGround + 1e-9) return null;
  if (obsGeom && obsClearAt(obsGeom, x, z) < (reach || 0) + 0.55) return null;
  if (pav) {
    if (distToPoly(x, z, pav.road) < 1.6) return null;
    if (distToPoly(x, z, pav.walk) < 1.2) return null;
    if (pav.gapCircles) for (const gc of pav.gapCircles) if (Math.hypot(x - gc.x, z - gc.z) < 2.2) return null;
  }
  return { groundY: g, field, zone };
}

// 시설 footprint(건물·광장·수조) 밖인지 — 조경 소품은 이미 footprint 밖에 있으므로 이동 시에도 유지
function outsideFootprints(LB, x, z) {
  const tests = [
    [LB.storyHall, 68.5], [LB.greenPillars, 68.5], [LB.seonyujeong, 68.5],
    [LB.managementOffice, 68.5], [LB.timeGarden, 68.5], [LB.waterPurification, 68.5],
  ];
  // v3.6: 식재 제외 여유(건물 +1.9 m · lsExclusions 의 1.6~2.2 m 마진과 같은 결) — 이동한 교목·소품이 건물 기단 여유를 침범하지 않게
  const M = 1.95;
  for (const [b, _] of tests) {
    const f = frame(b.center, b.rot);
    const uv = f.inv(x, z);
    if (Math.abs(uv[0]) <= b.size[0] / 2 + M && Math.abs(uv[1]) <= b.size[1] / 2 + M) return false;
  }
  for (const g of (LB.waterPurification.greenhouses || [])) {
    const f = frame(g.center, g.rot);
    const uv = f.inv(x, z);
    if (Math.abs(uv[0]) <= g.size[0] / 2 + M && Math.abs(uv[1]) <= g.size[1] / 2 + M) return false;
  }
  return true;
}

export function applyTrailClearance(layout, items) {
  // v3.6: 하부 강변 일주 산책로 + 장애인주차장 부지(clearanceExtras)까지 정리 회랑에 포함
  const trails = layout.trails.concat(layout.clearanceExtras || []);
  const LB = items.buildingsLayout || buildBuildingsLayout();
  const pierLay = buildNorthPierLayout();
  const pierSegDist = (x, z) => {
    let best = Infinity;
    for (const b of pierLay.bridges) {
      const dx = b.end[0] - b.start[0], dz = b.end[1] - b.start[1], l2 = dx * dx + dz * dz;
      let t = l2 > 0 ? ((x - b.start[0]) * dx + (z - b.start[1]) * dz) / l2 : 0; t = Math.max(0, Math.min(1, t));
      const d = Math.hypot(x - (b.start[0] + t * dx), z - (b.start[1] + t * dz)) - b.halfWidth;
      if (d < best) best = d;
    }
    return best;
  };
  const moves = { trees: [], willows: [], shrubs: [], reeds: [], rocks: [], benches: [], lamps: [], signs: [], planterBoxes: [], picnicSets: [], pergolas: [] };
  // pad = 산책로 변에서 소품 중심까지 필요한 여유 (수관은 산책로 위를 덮어도 된다 — 줄기·뿌리만 비킨다)
  const specs = [
    ['trees', () => 0.9, 34.6, 12.0, null],
    // v3.6: 하부 호안 수양버들 — 줄기 1.0 m 여유. 호안 밴드 바깥 사면 발치(field 4.75~, 지반 ≤ 1.25)로 비킨다
    ['willows', () => 1.0, 4.75, 18.0, 1.25],
    ['shrubs', () => 0.6, 12.0, 6.0, null],
    ['reeds', () => 0.4, 1.0, 10.0, 0.85],
    ['rocks', () => 0.6, 12.0, 6.0, null],
    ['benches', () => 1.2, 34.6, 12.0, null],
    ['lamps', () => 0.9, 34.6, 12.0, null],
    ['signs', () => 1.1, 34.6, 12.0, null],
    ['planterBoxes', () => 1.2, 34.6, 12.0, null],
    ['picnicSets', () => 1.6, 34.6, 16.0, null],
    ['pergolas', () => 2.0, 34.6, 6.0, null],
  ];
  const unresolved = { trees: [], willows: [], shrubs: [], reeds: [], rocks: [], benches: [], lamps: [], signs: [], planterBoxes: [], picnicSets: [], pergolas: [] };
  const obsGeom = obsClearanceGeom(LB);
  const pav = layout.pavement && layout.pavement.poly ? layout.pavement.poly : null;
  for (const [key, padFn, minField, maxR, maxGround] of specs) {
    const list = items[key] || [];
    for (const it of list) {
      const pad = padFn(it);
      const c = trailCorridorDist(trails, it.x, it.z);
      // v3.9.2: 교목이 사용자가 표시한 노란 회랑 안이면 산책로에서 멀어도 옆으로 비킨다
      const inCorridor = key === 'trees' && distToPoly(it.x, it.z, NORTH_RAMP_CORRIDOR) < pad + 0.4;
      if (c.d - pad >= 0 && !inCorridor) continue;
      // 회랑 밖으로 비키는 교목은 사면(경사지)에 내려놓을 수 있다 — 일반 충돌 교목은 기존처럼 평탄면(field ≥ 34.6)만
      const useMinField = inCorridor && c.d - pad >= 0 ? 4.5 : minField;
      let best = null;
      for (let r = 0.6; r <= maxR + 1e-9; r += 0.4) {
        for (let a = 0; a < 16; a++) {
          const ang = (a / 16) * Math.PI * 2 + (it.id ? (it.id.length % 7) * 0.11 : 0);
          const x = it.x + Math.cos(ang) * r, z = it.z + Math.sin(ang) * r;
          if (key === 'willows') {
            // 선유도선착장 접속 도교 2줄 · 동단 조류관찰대 · 하강 계단 착지부와 이격 (v3.9.2 회랑 정리와 동일 기준)
            if (pierSegDist(x, z) < (it.crownR || 3) + 1.0) continue;
            if (Math.hypot(x - 290.8, z - 115.0) < 4.5) continue;
            if (Math.hypot(x - 145.95, z + 20.59) < 5.0) continue;
          }
          const v = validSpot(trails, LB, x, z, useMinField, obsGeom, pav, key === 'trees' ? (it.crownR || 2) * (it.type === 'pine' ? 1.1 : 1.45) : 0, maxGround, key === 'reeds');
          if (!v) continue;
          if (!outsideFootprints(LB, x, z)) continue;
          const cc = trailCorridorDist(trails, x, z);
          if (cc.d - pad < 0.15) continue;
          let ok = true;
          for (const o of list) { if (o !== it && Math.hypot(o.x - x, o.z - z) < (key === 'trees' ? 3.0 : 1.2)) { ok = false; break; } }
          if (!ok) continue;
          const score = r + Math.abs(cc.d - pad) * 0.1;
          if (!best || score < best.score) best = { x, z, score, groundY: v.groundY, field: v.field };
        }
        if (best) break;
      }
      if (!best) { unresolved[key].push({ id: it.id, x: +it.x.toFixed(2), z: +it.z.toFixed(2), need: +(pad - c.d).toFixed(2), trail: c.id }); continue; }
      moves[key].push({ id: it.id || `${key}_${list.indexOf(it)}`, from: [+it.x.toFixed(3), +it.z.toFixed(3)], to: [+best.x.toFixed(3), +best.z.toFixed(3)], trail: c.id, by: +Math.hypot(best.x - it.x, best.z - it.z).toFixed(2) });
      it.x = best.x; it.z = best.z;
      if (it.groundY !== undefined) {
        it.groundY = best.groundY;
        if (it.baseY !== undefined) it.baseY = best.groundY - (it.type === 'pine' ? 0.35 : 0.35);
        if (it.y !== undefined && key !== 'benches' && key !== 'lamps') it.y = best.groundY;
      }
      if (it.y !== undefined && (key === 'benches' || key === 'lamps')) it.y = best.groundY;
    }
  }
  return { moves, unresolved };
}

// ── 검증용 요약 ─────────────────────────────────────────────────────────────
/** 검증용 요약 */
export function buildTrailsSummary(buildingsLayout) {
  const L = buildTrailsLayout(buildingsLayout);
  const r2 = (v) => +v.toFixed(2);
  const r3 = (v) => +v.toFixed(3);
  return {
    seed: L.seed,
    totals: L.totals,
    pier: L.pier,
    northRamp: { id: NORTH_RAMP.id, kind: 'ramp', label: NORTH_RAMP.label, a: NORTH_RAMP.a.slice(), b: NORTH_RAMP.b.slice(), hw: NORTH_RAMP.hw, width: +(NORTH_RAMP.hw * 2).toFixed(2), maxStepRise: NORTH_RAMP.maxStepRise, corridor: NORTH_RAMP_CORRIDOR.map((p) => p.slice()) },
    hierarchy: Object.keys(TRAIL_HIERARCHY).map((k) => ({ id: k, ...TRAIL_HIERARCHY[k] })),
    junctions: L.junctions.map((j) => ({ id: j.id, x: j.x, z: j.z, r: j.r, kind: j.kind, label: j.label, trailIds: j.trailIds })),
    wallDecks: L.wallDecks.map((d) => ({ id: d.id, garden: d.garden, cx: d.cx, cz: d.cz, rot: d.rot, len: d.len, width: d.width, topY: d.topY, thick: d.thick, bottomY: d.bottomY, wallTopY: d.wallTopY, axis: d.axis, constCoord: d.constCoord, a0: d.a0, a1: d.a1 })),
    steps: L.steps.map((d) => ({ id: d.id, cx: d.cx, cz: d.cz, rot: d.rot, along: d.along, across: d.across, top: d.top, bottomY: d.bottomY, h: d.h, axis: d.axis, constCoord: d.constCoord })),
    parking: L.parking,
    gapCircles: L.gapCircles,
    clearanceExtras: (L.clearanceExtras || []).map((e) => ({ id: e.id, hw: e.hw, stations: e.stations.map((sp) => [r2(sp.x), r2(sp.z)]) })),
    meta36: L.meta36,
    trails: L.trails.map((t) => ({
      id: t.id, label: t.label, kind: t.kind, width: t.width, hw: t.hw, closed: t.closed,
      length: t.length, surface: t.surface, lift: t.lift, curbH: t.curbH, curbW: t.curbW, shoulder: t.shoulder,
      start: t.start.map(r2), end: t.end.map(r2),
      minField: r3(t.minField), minGround: r3(t.minGround), maxGround: r3(t.maxGround), maxFill: r3(t.maxFill),
      gaps: t.gaps.map((g) => ({ a: g.a, b: g.b, kind: g.kind })),
      segments: t.segments,
      target: t.target,
      stations: t.stations.map((s) => ({ i: s.i, x: r2(s.x), z: r2(s.z), topY: r3(s.topY), groundY: r3(s.groundY), groundMax: r3(s.groundMax), groundL: r3(s.groundL), groundR: r3(s.groundR), botL: r3(s.botL), botR: r3(s.botR), field: r3(s.field), fill: r3(s.fill), zone: s.zone })),
    })),
  };
}
