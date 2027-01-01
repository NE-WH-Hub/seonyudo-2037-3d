// 선유도 v2 — 3.6단계: 실제 지도 4장 기반 정밀 산책로·동선 보강 (순수 배치 레이아웃 · Three.js 의존 0)
//  · 하부 강변 일주 산책로 lowerRiverside (호안 산책로 밴드 y 0.70 · 폐합 일주)
//  · 시간의 정원 · 수질정화원 직교 보행 격자(둘레 순환로 + 기존 격벽 위 내부 교행 덱 + 계단)
//  · 잔디마당 직교 산책로 · 서측 곡선 다갈래 동선(선유마당~원형극장~바람의언덕)
//  · 남측 장애인주차장(구획선·볼라드·진입로·안내판) + parkingLink
//  · Three.js 의존 0 — 검증 하네스(quickjs)가 그대로 실행한다.

import { ANCHORS } from '../config/anchors.js';

export const T36 = Object.freeze({
  lower: { id: 'lowerRiverside', label: '하부 강변 일주 산책로', hw: 1.65, width: 3.3, step: 1.25, lift: 0.10 },
  wallDeck: { hw: 1.0, width: 2.0, topOffset: 0.04, thick: 0.34, stepW: 2.2, stepOverlap: 0.02 },
  gridHw: 1.05,
  lawnHw: 1.15,
  curveHw: 1.15,
});

// ── 하부 강변 일주 산책로 중심선 — 우호님 실제 지도 4장(19753·19755·19757·19759)의 남·북 수변 길을 따라
//    섬 외곽선 안쪽 2.35 m(호안 산책로 밴드 field 0.2~4.6 의 한가운데)를 한 바퀴 도는 폐합 곡선.
//    서단 자생습초지 곡선 → 선유도전망대·선유교 하부 → 북측 하강 계단 착지부 → 선유도선착장 도교 2줄 호안 →
//    NE 능선 → 양화대교 북측 하부 통과 → 동단 조류전망대 우회 → 양화대교 남측 하부 통과 → 남측 능선 →
//    장애인주차장 앞 → 서단.
export const LOWER_RIVERSIDE_CP = Object.freeze([
  [-325.5, -213.5], [-320.5, -213.8], [-315.5, -213.6], [-310.5, -213.1], [-305.5, -212.4], [-300.6, -211.5],
  [-295.5, -210.4], [-291.0, -208.7], [-286.5, -207.0], [-282.0, -205.2], [-277.5, -203.5], [-273.0, -201.8],
  [-268.5, -200.0], [-264.0, -198.3], [-259.5, -196.5], [-255.0, -194.8], [-250.5, -193.1], [-246.0, -191.3],
  [-241.5, -189.6], [-237.0, -187.9], [-232.5, -186.1], [-228.0, -184.4], [-223.5, -182.7], [-219.0, -180.9],
  [-214.5, -179.2], [-210.0, -177.5], [-205.5, -175.7], [-201.0, -174.0], [-196.5, -172.3], [-192.0, -170.5],
  [-187.5, -168.8], [-183.0, -167.1], [-178.5, -165.3], [-174.0, -163.6], [-169.5, -161.8], [-165.0, -160.1],
  [-160.5, -158.4], [-156.0, -156.6], [-151.5, -154.9], [-147.0, -153.2], [-142.5, -151.4], [-138.0, -149.7],
  [-133.5, -148.0], [-129.0, -146.2], [-124.5, -144.5], [-120.0, -142.8], [-115.5, -141.0], [-111.0, -139.3],
  [-106.5, -137.5], [-102.0, -135.8], [-97.5, -134.1], [-92.5, -132.6], [-87.5, -132.4], [-82.5, -133.1],
  [-77.5, -134.3], [-73.0, -135.9], [-68.0, -137.1], [-63.5, -135.4], [-60.2, -132.0], [-56.0, -129.2],
  [-51.5, -127.5], [-46.5, -126.3], [-41.5, -126.2], [-36.5, -125.0], [-32.4, -122.5], [-29.0, -119.1],
  [-25.5, -115.7], [-22.0, -112.2], [-18.5, -108.8], [-15.0, -105.4], [-11.6, -102.0], [-8.0, -98.5],
  [-4.5, -95.3], [-0.6, -92.0], [3.0, -88.9], [7.5, -86.5], [12.0, -84.6], [16.5, -82.6],
  [21.0, -80.7], [25.5, -78.7], [30.0, -76.8], [34.5, -74.8], [39.0, -72.9], [43.4, -71.0],
  [48.0, -69.0], [52.4, -67.0], [56.7, -64.5], [61.4, -63.0], [66.5, -62.5], [71.5, -63.7],
  [75.0, -67.3], [78.1, -71.0], [80.5, -75.5], [84.6, -74.5], [89.0, -72.3], [93.5, -70.0],
  [98.0, -67.7], [102.4, -65.5], [107.0, -63.2], [111.3, -61.0], [115.5, -58.8], [119.8, -56.5],
  [120.0, -52.5], [118.1, -48.0], [116.6, -43.0], [116.7, -38.0], [120.5, -34.8], [125.0, -32.2],
  [129.5, -29.6], [133.9, -27.0], [138.0, -24.6], [142.5, -22.0], [146.8, -19.5], [151.5, -18.0],
  [156.5, -18.6], [161.5, -18.6], [166.2, -18.0], [171.0, -16.3], [175.5, -13.8], [180.0, -11.3],
  [184.5, -8.8], [188.4, -6.0], [192.5, -3.0], [196.5, -0.1], [200.5, 2.8], [204.0, 6.2],
  [207.5, 9.6], [210.9, 13.0], [214.4, 16.5], [217.8, 20.0], [220.9, 24.0], [223.9, 28.0],
  [227.0, 32.0], [230.0, 35.9], [233.0, 39.8], [236.0, 43.7], [238.9, 47.5], [242.0, 51.5],
  [245.0, 55.4], [248.0, 59.3], [251.0, 63.2], [254.0, 67.0], [257.0, 71.0], [260.0, 74.9],
  [263.0, 78.8], [266.0, 82.7], [269.0, 86.5], [272.0, 90.5], [275.0, 94.4], [278.0, 98.3],
  [281.0, 102.2], [284.0, 106.0], [287.0, 109.9], [290.0, 113.8], [293.0, 117.7], [296.1, 121.5],
  [298.9, 125.5], [300.9, 130.0], [302.2, 135.0], [302.7, 140.0], [302.4, 145.0], [302.1, 150.0],
  [301.8, 155.0], [301.5, 160.0], [301.1, 165.0], [300.7, 170.0], [299.7, 175.0], [298.2, 180.0],
  [296.2, 184.5], [294.0, 189.0], [291.9, 193.5], [289.8, 198.0], [287.5, 202.5], [284.7, 206.5],
  [281.1, 210.0], [277.0, 212.8], [272.5, 215.2], [268.0, 217.1], [263.5, 218.6], [258.5, 220.1],
  [253.5, 221.1], [248.5, 221.8], [243.5, 222.4], [238.5, 222.6], [233.5, 222.6], [228.5, 221.9],
  [223.5, 220.7], [219.0, 219.2], [214.5, 217.6], [210.0, 216.1], [205.5, 214.5], [201.0, 212.9],
  [196.5, 211.4], [192.0, 209.8], [187.5, 208.2], [183.0, 206.7], [178.5, 205.1], [174.0, 203.6],
  [169.5, 202.0], [165.0, 200.4], [160.5, 198.9], [156.0, 197.3], [151.5, 195.7], [147.0, 193.6],
  [142.5, 191.3], [138.0, 189.0], [133.5, 186.7], [129.2, 184.5], [124.5, 182.1], [120.0, 179.8],
  [115.5, 177.5], [111.0, 175.2], [106.7, 173.0], [102.0, 170.6], [97.5, 168.3], [93.0, 166.0],
  [88.5, 163.7], [84.1, 161.5], [80.1, 159.0], [76.0, 156.4], [72.0, 153.8], [68.0, 151.2],
  [64.0, 148.6], [60.0, 146.0], [56.0, 143.4], [52.0, 140.8], [48.0, 138.2], [44.0, 135.6],
  [40.0, 133.0], [36.0, 130.4], [32.0, 127.8], [28.0, 125.2], [24.0, 122.6], [20.0, 120.0],
  [16.0, 117.4], [12.0, 114.8], [8.0, 112.2], [4.0, 109.6], [0.0, 107.0], [-4.0, 104.4],
  [-8.0, 101.8], [-12.0, 99.2], [-16.0, 96.6], [-20.0, 94.0], [-24.0, 91.4], [-28.0, 88.8],
  [-32.0, 86.2], [-36.0, 83.6], [-40.0, 81.0], [-44.0, 78.4], [-48.0, 75.8], [-52.0, 73.2],
  [-56.0, 70.6], [-60.0, 68.0], [-64.0, 65.4], [-68.0, 62.8], [-72.0, 60.2], [-76.0, 57.6],
  [-80.0, 55.0], [-84.0, 52.4], [-88.0, 49.9], [-92.0, 47.3], [-96.0, 44.7], [-100.0, 42.1],
  [-104.0, 39.5], [-108.0, 36.9], [-112.0, 34.3], [-116.0, 31.7], [-120.0, 29.1], [-124.0, 26.5],
  [-128.0, 23.9], [-132.0, 21.3], [-136.0, 18.7], [-140.0, 16.1], [-144.0, 13.5], [-148.0, 10.9],
  [-152.0, 8.3], [-156.0, 5.7], [-160.0, 3.1], [-164.0, 0.5], [-168.0, -2.1], [-172.0, -4.7],
  [-176.0, -7.3], [-180.0, -9.9], [-184.0, -12.5], [-188.0, -15.1], [-192.0, -17.7], [-196.0, -20.3],
  [-200.0, -22.9], [-204.0, -25.5], [-208.0, -28.1], [-212.0, -30.7], [-216.0, -33.3], [-220.0, -35.9],
  [-224.0, -38.5], [-228.0, -41.1], [-232.0, -43.7], [-236.0, -46.3], [-240.0, -48.9], [-244.0, -51.5],
  [-248.0, -54.1], [-252.0, -56.7], [-256.0, -59.3], [-260.0, -61.9], [-264.0, -64.5], [-268.0, -67.1],
  [-272.0, -69.7], [-276.0, -72.3], [-280.0, -74.8], [-284.0, -77.6], [-288.0, -80.8], [-292.0, -84.0],
  [-295.7, -87.0], [-299.4, -90.0], [-303.1, -93.0], [-306.8, -96.5], [-310.2, -100.0], [-313.7, -103.5],
  [-317.2, -107.0], [-320.7, -110.5], [-323.9, -114.5], [-327.0, -118.5], [-330.0, -122.5], [-333.0, -126.5],
  [-336.0, -130.5], [-339.0, -134.4], [-342.0, -138.4], [-345.0, -142.4], [-348.0, -146.3], [-351.0, -150.3],
  [-354.0, -154.4], [-356.1, -159.0], [-357.3, -164.0], [-357.6, -169.0], [-357.3, -174.0], [-356.6, -179.0],
  [-355.8, -184.0], [-354.6, -189.0], [-352.6, -193.5], [-350.0, -197.9], [-347.0, -201.7], [-343.2, -205.0],
  [-339.0, -207.9], [-334.5, -210.5], [-330.0, -212.3],
]);

function frame(center, rot) {
  const c = Math.cos(rot), s = Math.sin(rot);
  return { center, rot, cos: c, sin: s, uv: (u, v) => [center[0] + u * c + v * s, center[1] - u * s + v * c] };
}
const r2 = (v) => +v.toFixed(2);
const r3 = (v) => +v.toFixed(3);

// ── 3.6단계 전체 레이아웃 ────────────────────────────────────────────────────
// ctx = { LB: buildBuildingsLayout(), YB: buildYanghwaLayout(), pier: buildNorthPierLayout() }
export function buildTrails36Layout(ctx) {
  const LB = ctx.LB, YB = ctx.YB, pier = ctx.pier;
  const tg = LB.timeGarden, wp = LB.waterPurification;
  const fT = frame(tg.center, tg.rot), fW = frame(wp.center, wp.rot);
  const tgHu = tg.size[0] / 2, tgHv = tg.size[1] / 2;     // 20.5 · 20.7
  const wpHu = wp.size[0] / 2, wpHv = wp.size[1] / 2;     // 13.0 · 21.75
  const tgWallTop = r3(tg.topY);                          // 13.84 (수조벽 코핑 상단) — v3.7.4 반지하 수조
  const wpWallTop = r3(wp.groundY + wp.curbH);            // 14.35
  const deckTopT = r3(tg.overpass.deckTopY);              // 13.90 육교 상면 (timeRing 상면 13.89 + 0.01)
  const deckTopW = r3(wpWallTop + T36.wallDeck.topOffset);   // 14.39
  const gridTop = 13.89;                                   // 지반 13.80 + grid lift 0.09

  const defs = [];
  const extraJunctions = [];
  const gapCircles = [];
  const wallDecks = [];
  const steps = [];
  const clearanceExtras = [];

  // ── 1) 하부 강변 일주 산책로 (폐합) ────────────────────────────────────────
  defs.push({
    id: T36.lower.id, label: T36.lower.label, kind: 'lower', hw: T36.lower.hw,
    cps: LOWER_RIVERSIDE_CP, closed: true, step: T36.lower.step, surface: 'concrete',
  });

  // 하부 일주 ↔ 선유도선착장 도교 2줄 · 동단 조류관찰대(eastLoop) — 호안 착지부 개구부 + 접합 패드
  const pb = pier.bridges;
  const lowLinks = [
    { id: 'pierBridgeW', kind: 'pier', x: pb[0].start[0], z: pb[0].start[1], label: 'lowerRiverside↔선유도선착장 서측 도교 호안 착지' },
    { id: 'pierBridgeE', kind: 'pier', x: pb[1].start[0], z: pb[1].start[1], label: 'lowerRiverside↔선유도선착장 동측 도교 호안 착지' },
    { id: 'eastLoop', kind: 'deck', x: 290.8, z: 115.0, label: 'lowerRiverside↔동측 순환로(eastLoop)·조류관찰대' },
  ];
  for (const L of lowLinks) {
    gapCircles.push({ id: L.id, kind: L.kind, x: L.x, z: L.z, r: 1.45, padR: 1.7, trailIds: [T36.lower.id] });
    extraJunctions.push({ kind: L.kind, label: L.label, x: L.x, z: L.z, r: 1.7, trailIds: [T36.lower.id] });
  }

  // ── 2) 시간의 정원 · 수생식물원 — 둘레 순환로 (닫힌 직교 사각형) + 내부 격벽 덱 ───────
  const tr = { u0: -22.5, u1: 22.9, v0: -22.9, v1: 22.3 };       // 둘레 순환로 중심선 (현관 벽면에서 1.2~1.4 m 밖)
  const ringT = [[tr.u0, tr.v0], [tr.u1, tr.v0], [tr.u1, tr.v1], [tr.u0, tr.v1]].map((p) => fT.uv(p[0], p[1]));
  defs.push({ id: 'timeRing', label: '시간의 정원 둘레 순환로', kind: 'grid', hw: T36.gridHw, cps: ringT, closed: true, straight: true, surface: 'granite' });
  // 주 산책로(mainSpine) ↔ 둘레 순환로 북·남 서측 연결 (2본)
  defs.push({ id: 'timeLinkN', label: '시간의 정원 북서 연결로', kind: 'grid', hw: T36.gridHw, cps: [fT.uv(-25.4, tr.v0), fT.uv(tr.u0, tr.v0)], straight: true, surface: 'granite' });
  defs.push({ id: 'timeLinkS', label: '시간의 정원 남서 연결로', kind: 'grid', hw: T36.gridHw, cps: [fT.uv(-25.4, tr.v1), fT.uv(tr.u0, tr.v1)], straight: true, surface: 'granite' });

  const deckHw = T36.wallDeck.hw, stepW = T36.wallDeck.stepW;
  const pushDeck = (id, garden, f, axis, constCoord, a0, a1, topY, wallTopY, thick) => {
    const mid = (a0 + a1) / 2;
    const c = axis === 'v' ? f.uv(constCoord, mid) : f.uv(mid, constCoord);
    const rot = axis === 'v' ? f.rot - Math.PI / 2 : f.rot;
    const d = {
      id, garden, cx: r2(c[0]), cz: r2(c[1]), rot: +rot.toFixed(5), len: +Math.abs(a1 - a0).toFixed(2), width: deckHw * 2,
      topY, thick, bottomY: r3(topY - thick), wallTopY, axis, constCoord, a0: +a0.toFixed(2), a1: +a1.toFixed(2),
      center: [r2(c[0]), r2(c[1])],
    };
    wallDecks.push(d);
    return d;
  };
  // 계단(내부 덱 끝 → 둘레 순환로): axis 방향 start→end 로 n 단 하강
  const pushSteps = (id, f, axis, constCoord, start, end, top0, top1, n, bottomY) => {
    const dir = Math.sign(end - start) || 1;
    for (let k = 0; k < n; k++) {
      const a = start + (end - start) * (k / n), b = start + (end - start) * ((k + 1) / n);
      const mid = (a + b) / 2;
      const top = top0 + (top1 - top0) * ((k + 1) / n);
      const c = axis === 'v' ? f.uv(constCoord, mid) : f.uv(mid, constCoord);
      const rot = axis === 'v' ? f.rot - Math.PI / 2 : f.rot;
      const along = Math.abs(b - a) + T36.wallDeck.stepOverlap;
      const h = top - bottomY;
      steps.push({
        id: `${id}_${k}`, cx: r2(c[0]), cz: r2(c[1]), rot: +rot.toFixed(5), along: +along.toFixed(3), across: stepW,
        top: r3(top), bottomY: r3(bottomY), h: r3(h), y: r3(top - h / 2), axis, constCoord, s: +mid.toFixed(2), deckEnd: dir > 0 ? 'max' : 'min',
      });
    }
  };

  // v3.7.4: 시간의 정원은 반지하 생태공원 + 상부 육교(가로 1·세로 3)로 전면 리빌드 —
  //   기존 격벽 덱 4본·계단 8곳(30단)은 철거됐다(육교·계단은 building-timeGarden 빌더가 담당).
  //   둘레 순환로(timeRing)는 육교 8개 끝 + 하강 계단 랜딩 2곳이 만나는 자리에서 리본을 끊어(개구부) 접합 패드로 잇는다.
  //   → 육교 상면 13.90 vs 둘레 산책로 상면 13.89 = 단차 0.01 m(≤ 0.05), z-fight 0.
  const tDeckLift = T36.wallDeck.thick;
  const tgLandings = [
    ['bridgeH_N', fT.uv(6.2, tr.v0), '시간의 정원 육교 가로줄 북서 끝'], ['bridgeH_S', fT.uv(6.2, tr.v1), '시간의 정원 육교 가로줄 남동 끝'],
    ['bridgeV0_W', fT.uv(tr.u0, -6.4), '시간의 정원 육교 세로줄1 서끝'], ['bridgeV0_E', fT.uv(tr.u1, -6.4), '시간의 정원 육교 세로줄1 동끝'],
    ['bridgeV1_W', fT.uv(tr.u0, 6.4), '시간의 정원 육교 세로줄2 서끝'], ['bridgeV1_E', fT.uv(tr.u1, 6.4), '시간의 정원 육교 세로줄2 동끝'],
    ['bridgeV2_W', fT.uv(tr.u0, 15.0), '시간의 정원 육교 세로줄3 서끝'], ['bridgeV2_E', fT.uv(tr.u1, 15.0), '시간의 정원 육교 세로줄3 동끝'],
    ['stairW', fT.uv(-18.75, tr.v0), '시간의 정원 서측 하강 계단 랜딩'], ['stairE', fT.uv(tr.u1, 19.05), '시간의 정원 동측 하강 계단 랜딩'],
  ];
  for (const [lid, p, label] of tgLandings) {
    // v3.7.4: 둘레 산책로 표본 간격(1 m)에서 개구 반경 1.32 m 는 가장자리 표본(1.89 m)까지 남겨 패드(1.56 m) 밖으로 쐐기 틈이 보였다
    //  → 개구 반경 1.0 m(제거 표본 ≤ 0.91 m · 남는 첫 표본 ≈ 1.06~1.40 m)로 조이고, 패드 1.56 m 가 절단면을 완전히 덮는다.
    gapCircles.push({ id: 'tg_' + lid, kind: 'deck', x: r2(p[0]), z: r2(p[1]), r: 1.0, padR: 1.56, clip: true, trailIds: ['timeRing'] });
    extraJunctions.push({ kind: 'deck', label, x: r2(p[0]), z: r2(p[1]), r: 1.56, trailIds: ['timeRing'] });
  }

  // ── 3) 수질정화원 · 환경계류 — 북측 순환로 + 내부 격벽 덱·동서 교행로 ───────────────
  // 북측 순환로: riverLoop 북서 대각(-13.4,-25.8) → 북변(v=-23.5) → riverLoop 북동(riverLoop 새 정렬 206.0,79.0 · 로컬 17.2,-7.9)
  const wn = [fW.uv(-10.6, -28.3), fW.uv(-11.4, -25.6), fW.uv(-11.4, -23.1), fW.uv(13.9, -23.1), fW.uv(17.2, -7.9)];
  defs.push({ id: 'waterNorth', label: '수질정화원 북측 순환로', kind: 'grid', hw: T36.gridHw, cps: wn, straight: true, surface: 'granite' });
  defs.push({ id: 'waterCrossW', label: '수질정화원 서측 교행로', kind: 'grid', hw: T36.gridHw, cps: [fW.uv(-17.8, 0), fW.uv(-14.2, 0)], straight: true, surface: 'granite' });
  defs.push({ id: 'waterCrossE', label: '수질정화원 동측 교행로', kind: 'grid', hw: T36.gridHw, cps: [fW.uv(14.2, 0), fW.uv(17.3, 0)], straight: true, surface: 'granite' });
  pushDeck('waterDeckU', 'water', fW, 'v', 0, -(wpHv - 0.225), wpHv - 0.225, deckTopW, wpWallTop, tDeckLift);
  pushDeck('waterDeckV', 'water', fW, 'u', 0, -(wpHu - 0.225), wpHu - 0.225, deckTopW, wpWallTop, tDeckLift);
  pushSteps('waterStepUN', fW, 'v', 0, -(wpHv - 0.225), -23.1 + T36.gridHw, deckTopW, gridTop, 3, 13.35);
  pushSteps('waterStepUS', fW, 'v', 0, +(wpHv - 0.225), 24.0 - 1.55, deckTopW, gridTop, 3, 13.35);
  pushSteps('waterStepVW', fW, 'u', 0, -(wpHu - 0.225), -14.2, deckTopW, gridTop, 4, 13.35);
  pushSteps('waterStepVE', fW, 'u', 0, +(wpHu - 0.225), 14.2, deckTopW, gridTop, 4, 13.35);

  // ── 4) 잔디마당 직교 산책로 — 이야기관(서) ↔ 관리사무소(동) 사이 ────────────────────
  //  남-북: 주 산책로(127, 73.9) → 남측 수변 순환로(127, 143.4)
  defs.push({ id: 'lawnNS', label: '잔디마당 남-북 산책로', kind: 'grid', hw: T36.lawnHw, cps: [[127.0, 73.9], [127.0, 143.4]], straight: true, surface: 'marl' });
  //  동-서 + 서측 북측 다리: 수변 순환로(148.7, 100) → 서(104, 100) → 북(104, 63.2)(주 산책로)
  defs.push({ id: 'lawnEW', label: '잔디마당 동-서 산책로', kind: 'grid', hw: T36.lawnHw, cps: [[148.7, 100.0], [104.0, 100.0], [104.0, 63.2]], straight: true, surface: 'marl' });

  // ── 5) 서측 곡선 다갈래 동선 — 선유마당 ~ 원형극장 ~ 바람의언덕 ─────────────────────
  //  westMadang: 북측 수변 순환로(-101.5,-98.25) → 선유마당(-102,-80.5) → 남측 → 주 산책로(mainSpine) 남서 회랑(−102.5,−70.9)
  //   v3.7.4: 원형극장이 북서(−112.5,−57 · r12.5)로 고정되며 riverLoop가 남서쪽 가장자리로 재배치됐다.
  //   → riverLoop 북측 호로 내려가던 끝 구간을 끊고, 바로 앞에서 도를 지나는 주 산책로(mainSpine) 북측 호에 직접 접합한다.
  defs.push({
    id: 'westMadang', label: '선유마당~원형극장 곡선 산책로', kind: 'grid', hw: T36.curveHw,
    cps: [[-101.5, -98.25], [-102.0, -90.0], [-102.0, -80.5], [-102.0, -74.8], [-102.25, -72.0], [-102.5, -70.9]],
    surface: 'marl',
  });
  //  westFan: 선유마당~원형극장 회랑(−102,−73.5) → 주 산책로(−92,−61)
  //   v3.7.4: 원형극장이 6.5 m 북서로 옮기며 v3.7.3b의 가운데 제어점(−101.5,−66.5 · −98.5,−63.5)이 원주 여유 0.82~0.88 m로
  //   바짝 붙었다 → 제어점을 동쪽으로 1 m 가량 물려 원주 여유 ≥ 1.6 m 확보.
  defs.push({
    id: 'westFan', label: '선유마당~중앙 주 산책로 연결로', kind: 'grid', hw: T36.curveHw,
    cps: [[-102.0, -73.5], [-101.6, -71.6], [-100.8, -68.8], [-99.2, -66.2], [-97.1, -63.4], [-94.5, -61.5], [-92.0, -61.0]],
    surface: 'marl',
  });
  //  westWind: 주 산책로(-57,-6.8) → 바람의언덕 → 남측 수변 순환로(-62,24.3)
  defs.push({
    id: 'westWind', label: '바람의언덕 산책로', kind: 'grid', hw: T36.curveHw,
    cps: [[-57.0, -6.8], [-56.0, 0.5], [-57.5, 8.0], [-60.5, 15.0], [-62.5, 20.5], [-62.0, 24.3]],
    surface: 'marl',
  });

  // ── 6) 남측 장애인주차장 + 연결로 ───────────────────────────────────────────────
  //  gateRoad 종점 앞마당 남서쪽 · 관리사무소 남측 — 도로(동) · riverLoop(서) 사이의 평탄한 쐐기 부지.
  //  v3.7.2: 주차장 앵커를 ANCHORS.island.disabledParking 으로 옮겨(bridgeGeometry 연석 개구부와 공유).
  const DPA = ANCHORS.island.disabledParking || {};
  const P = { cx: DPA.center ? DPA.center[0] : 156.3, cz: DPA.center ? DPA.center[1] : 138.9, rot: DPA.rot != null ? DPA.rot : -1.06, len: DPA.length != null ? DPA.length : 10.8, depth: DPA.depth != null ? DPA.depth : 5.0, bays: 4, bayW: 2.5, bayD: 4.7, lineW: 0.14, topY: 13.86, padThick: 0.5 };
  const fP = frame([P.cx, P.cz], P.rot);
  // 진입 apron(v3.7.2): 차도가 지면까지 내려오고 연석이 개구부로 끊긴 자리 — apron 양 모서리가 차도 노면 안쪽까지 닿도록 잇는다.
  const roadPts = YB.gateRoad.pts.map((p) => ({ x: p.x, z: p.z, hw: p.hw, y: p.y, gC: p.gC }));
  const roadNearest = (x, z) => {
    let best = Infinity, bh = 2.5, by = 13.9;
    for (let i = 0; i < roadPts.length - 1; i++) {
      const a = roadPts[i], b = roadPts[i + 1];
      const dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz;
      let t = l2 > 0 ? ((x - a.x) * dx + (z - a.z) * dz) / l2 : 0; t = Math.max(0, Math.min(1, t));
      const d = Math.hypot(a.x + t * dx - x, a.z + t * dz - z);
      if (d < best) { best = d; bh = a.hw + (b.hw - a.hw) * t; by = a.y + (b.y - a.y) * t; }
    }
    return { dist: best, hw: bh, y: by };
  };
  const apronU0 = -2.3, apronU1 = 2.3;
  const apronV1 = -(P.depth / 2) + 0.02;
  let apronRun = 0.75;
  for (let run = 0.5; run <= 3.1; run += 0.05) {
    const c0 = fP.uv(apronU0, -(P.depth / 2) - run), c1 = fP.uv(apronU1, -(P.depth / 2) - run);
    const q0 = roadNearest(c0[0], c0[1]), q1 = roadNearest(c1[0], c1[1]);
    apronRun = run;
    if (q0.dist <= q0.hw - 0.08 && q1.dist <= q1.hw - 0.08) break;      // 양 모서리가 차도 노면 안쪽에 닿으면 끝
  }
  const apronV0 = -(P.depth / 2) - apronRun;
  const bayLineU = [];
  const bayStartU = -((P.bays * P.bayW) / 2);
  for (let k = 0; k <= P.bays; k++) bayLineU.push(+(bayStartU + k * P.bayW).toFixed(2));
  const bay = { u0: bayStartU, u1: -bayStartU, v0: -(P.depth / 2) + 0.15, v1: -(P.depth / 2) + 0.15 + P.bayD };
  const parking = {
    id: 'disabledParking', label: '장애인주차장',
    center: [P.cx, P.cz], rot: P.rot, length: P.len, depth: P.depth, topY: P.topY, padThick: P.padThick,
    apron: { u0: apronU0, u1: apronU1, v0: apronV0, v1: apronV1, topY: P.topY + 0.02, roadGap: +apronRun.toFixed(2) },
    bays: { count: P.bays, lineU: bayLineU, lineW: P.lineW, v0: +bay.v0.toFixed(2), v1: +bay.v1.toFixed(2), bayW: P.bayW, bayD: P.bayD },
    // 볼라드 4기 — 진입 apron 양옆, 주차장 가장자리 쪽(차도 연석 개구부 앞) — 차량 동선은 apron 중앙을 비운다
    bollards: [[-2.55, -(P.depth / 2) - 0.12], [2.55, -(P.depth / 2) - 0.12], [-2.55, -(P.depth / 2) - 0.50], [2.55, -(P.depth / 2) - 0.50]].map((uv, i) => {
      const w = fP.uv(uv[0], uv[1]); return { id: `parkingBollard_${i}`, u: uv[0], v: +uv[1].toFixed(2), x: r2(w[0]), z: r2(w[1]), groundY: 13.80, h: 0.92, r: 0.075 };
    }),
    // 안내판 — 주차장 동측 모서리, 도로 쪽을 향해
    sign: (() => { const w = fP.uv(P.len / 2 + 0.7, P.depth / 2 - 0.6); return { u: P.len / 2 + 0.7, v: P.depth / 2 - 0.6, x: r2(w[0]), z: r2(w[1]), baseY: 13.80, rotY: +(P.rot + Math.PI / 2).toFixed(4), title: '장애인주차장', sub: 'Disabled Parking' }; })(),
    // 코너(월드) — 검증용
    corners: [[-P.len / 2, -P.depth / 2], [P.len / 2, -P.depth / 2], [P.len / 2, P.depth / 2], [-P.len / 2, P.depth / 2]].map((uv) => fP.uv(uv[0], uv[1]).map(r2)),
    frame: { cx: P.cx, cz: P.cz, rot: P.rot },
  };
  // 주차장 연결로: 주차장 서측 가장자리 → riverLoop(149.8,141.5)
  const lotW = fP.uv(0, P.depth / 2);
  defs.push({ id: 'parkingLink', label: '장애인주차장 연결로', kind: 'grid', hw: 1.1, cps: [[r2(lotW[0]), r2(lotW[1])], [149.9, 141.7]], straight: true, surface: 'granite' });
  // 조경 정리용 확장 corridor (주차장 부지 전체 — 수목·소품이 주차장 안에 남지 않도록)
  clearanceExtras.push({
    id: 'disabledParkingPad', hw: 3.1,
    stations: [-1, -0.5, 0, 0.5, 1].map((t) => { const w = fP.uv((t * P.len) / 2, 0); return { x: w[0], z: w[1] }; }),
  });

  return {
    defs, extraJunctions, gapCircles, wallDecks, steps, parking, clearanceExtras,
    meta: {
      lower: { id: T36.lower.id, width: T36.lower.width, hw: T36.lower.hw, cpCount: LOWER_RIVERSIDE_CP.length },
      timeRing: { u0: tr.u0, u1: tr.u1, v0: tr.v0, v1: tr.v1, hu: tgHu, hv: tgHv, wallTopY: r3(tg.topY), deckTopY: r3(tg.overpass.deckTopY), waterY: r3(tg.waterY), gridTop, floorY: r3(tg.floorY), depth: r3(tg.depth), landings: tgLandings.map(([lid, p]) => ({ id: lid, x: r2(p[0]), z: r2(p[1]), padR: 1.56 })) },
      water: { hu: wpHu, hv: wpHv, wallTopY: wpWallTop, deckTopY: deckTopW, waterY: r3(wp.waterY), gridTop },
      parking: { center: [P.cx, P.cz], rot: P.rot, length: P.len, depth: P.depth, apron: parking.apron, cornerFields: parking.corners },
    },
  };
}
