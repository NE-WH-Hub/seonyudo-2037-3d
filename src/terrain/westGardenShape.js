// 선유도 v2 — 5단계(2027-01-01 스케치 19782 정정): 「시간의 정원 서측 확장」 통합 지하 정원 단일 형상 정의 (순수 JS · Three 의존 0)
//  · 사용자 정정: "그리고 이부분 요청한내용은 모두지하로 연결되게 만들어달라는거다. 대나무길은 일부만 만들어줘."
//  · 시간의 정원(y 9.20 · 4.60 m 절토)과 같은 깊이의 지하 정원을 노란 삼각형 영역 전체에 굴착한다.
//  · 시간의 정원 v=−20.7 서벽의 중앙 bay(u −6.2 … +6.2 · 폭 12.4 m)를 전면 개방해,
//    시간의 정원 지하 바닥(9.20) → 시간의 정원 둘레 산책로(timeRing) 아래 통로(portal) → 서측 확장 지하 바닥(9.20)이
//    계단·단차 0 으로 하나로 이어진다.
//  · 외곽은 지형 메시의 진짜 개구부(hole = 옹벽 안쪽 면) — 지상(13.80)은 그대로 두고 지하만 파낸다.
//  · 폴리곤은 기존 산책로(mainSpine·riverLoop·timeRing·spurCafeteria) 가장자리에서 ≥ 0.85 m 물러서 있고,
//    옹벽 두께 0.45 m 가 그 바깥(지반 아래)으로 놓인다 → 산책로 침범 0.
//  · 이 모듈의 값을 island(지형 hole) · timeGardenWestLayout · walkSurface · 검증 스크립트가 함께 읽는다.

import { TG_SHAPE, tgWorld } from './timeGardenShape.js';

const wgR2 = (v) => +v.toFixed(2);
const wgR3 = (v) => +v.toFixed(3);

export const WEST_PIT = Object.freeze({
  floorY: 9.20,               // 시간의 정원 반지하 바닥과 같은 깊이
  rimY: 13.80,                // 공원 상부 평탄면
  depth: 4.60,
  wallTopY: 13.84,            // 옹벽 코핑 상단 (= 지반 + 0.04)
  wallBodyTopY: 13.74,        // 콘크리트 벽체 상단(코핑 0.10)
  wallT: 0.45,                // 옹벽 두께 (개구부 = 옹벽 안쪽 면)
  copingH: 0.10,
  copingOver: 0.05,
  railH: 1.05,
  // 시간의 정원 v0 서벽 개방 폭 (cross_u0 −6.2 · cross_u1 +6.2 격벽 사이 중앙 bay 와 정확히 일치)
  conn: Object.freeze({ u0: -6.2, u1: 6.2, width: 12.4, v: -TG_SHAPE.innerV }),
  // 둘레 산책로(timeRing) 아래를 지나는 통로 제원
  portal: Object.freeze({
    ringInnerV: -21.45,       // timeRing 남측 가장자리(중심선 −22.9 · hw 1.05) — 시간의 정원 벽 쪽
    ringOuterV: -23.95,       // timeRing 북서쪽 가장자리
    trailTopY: 13.89, trailBotY: 13.45,
    ceilTopY: 13.44, ceilThick: 0.34, ceilBotY: 13.10,
    lintelBotY: 12.75,
    corridorOutV: -24.85,     // 지하 정원 쪽 통로 입구(폴리곤 동쪽 경계선 · timeRing 바깥 0.9 m)
  }),
});

// ── 지하 정원 외곽 폴리곤(월드 x,z · 30점 · CCW) ───────────────────────────────────
//  [0..8]  서·남 경계 — mainSpine 안쪽(≥0.85 m)
//  [9..12] 동쪽 경계 — timeRing 바깥 0.9 m (time garden local v=−24.85) → 통로 입구 mA(12)
//  [13,14] 통로 안쪽 끝 A·B = 시간의 정원 서벽 개구부(u −6.2…+6.2, v=−20.475)
//  [15..18] 통로 입구 mB(15) → timeRing 바깥 경계
//  [19..29] 북·서 경계 — riverLoop 안쪽(≥0.85 m) → 서벽
//  개구부 A→B 는 벽이 없는 유일한 열린 변(edge 13)이다.
export const PIT_POLY = Object.freeze([
  [-79.3, -25.54], [-77.63, -21.28], [-72.49, -15.93], [-62.51, -11.67], [-52.13, -8.45], [-41.64, -7.1],
  [-31.06, -5.48], [-25.89, -4.08], [-21.25, -3.2], [-19.51, -0.07], [-17.64, -3.04], [-14.38, -8.07],
  [-11.22, -12.93], [-7.55, -10.55], [-0.8, -20.95], [-4.46, -23.33], [-1.31, -28.2], [1.96, -33.23],
  [5.47, -38.63], [-2.23, -47.91], [-16.13, -56.13], [-30.58, -67.67], [-35.4, -71.3], [-41.44, -75.56],
  [-48.75, -70.39], [-54.97, -73.69], [-63.24, -77.35], [-77.0, -84.44], [-81.88, -94.44], [-77.39, -70.01],
]);

const openA = tgWorld(WEST_PIT.conn.u0, -TG_SHAPE.innerV);
const openB = tgWorld(WEST_PIT.conn.u1, -TG_SHAPE.innerV);
export const PIT_CONN_A = Object.freeze(openA.map(wgR3));                       // 서벽 개구부 서단(통로 안쪽 끝)
export const PIT_CONN_B = Object.freeze(openB.map(wgR3));                       // 서벽 개구부 동단
export const PIT_CONN_MOUTH_A = Object.freeze(tgWorld(WEST_PIT.conn.u0, WEST_PIT.portal.corridorOutV).map(wgR3));
export const PIT_CONN_MOUTH_B = Object.freeze(tgWorld(WEST_PIT.conn.u1, WEST_PIT.portal.corridorOutV).map(wgR3));

function polyArea(poly) {
  let a = 0;
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i], q = poly[(i + 1) % poly.length];
    a += p[0] * q[1] - q[0] * p[1];
  }
  return Math.abs(a / 2);
}
export const PIT_AREA = wgR2(polyArea(PIT_POLY));

// 점 → 닫힌 폴리곤 경계 최단 거리
export function distToPitEdge(x, z, poly) {
  const P = poly || PIT_POLY;
  let best = Infinity;
  for (let i = 0; i < P.length; i++) {
    const a = P[i], b = P[(i + 1) % P.length];
    const ex = b[0] - a[0], ez = b[1] - a[1];
    const l2 = ex * ex + ez * ez;
    let t = l2 > 0 ? ((x - a[0]) * ex + (z - a[1]) * ez) / l2 : 0;
    if (t < 0) t = 0; else if (t > 1) t = 1;
    const d = Math.hypot(x - (a[0] + ex * t), z - (a[1] + ez * t));
    if (d < best) best = d;
  }
  return best;
}

// 점이 지하 정원(통로 포함) 안쪽인가 — 경계선 위 점은 바깥(지상)으로 본다.
export function inWestPit(x, z) {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return false;
  if (x < -83 || x > 8 || z < -96 || z > 3) return false;
  const poly = PIT_POLY;
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0], zi = poly[i][1], xj = poly[j][0], zj = poly[j][1];
    if (((zi > z) !== (zj > z)) && (x < ((xj - xi) * (z - zi)) / (zj - zi) + xi)) inside = !inside;
  }
  if (inside && distToPitEdge(x, z) < 0.02) return false;
  return inside;
}

// ── 지형 메시용 단일 병합 개구부(hole) ────────────────────────────────────────────
//  시간의 정원 사각형(수조벽 안쪽 면) 경계의 v=−20.475 변에서 u −6.2 … +6.2 구간을 열어,
//  그 틈으로 지하 정원 폴리곤의 나머지 외곽선을 이어 붙인 하나의 단순 폴리곤.
//  → earcut 에 서로 닿는 두 구멍을 넘기지 않는다(개구부가 실제로 한 몸으로 뚫린다).
export function sunkenUnifiedHoleCorners() {
  const tg = TG_SHAPE;
  const c0 = tgWorld(-tg.innerU, -tg.innerV);
  const c1 = tgWorld(tg.innerU, -tg.innerV);
  const c2 = tgWorld(tg.innerU, tg.innerV);
  const c3 = tgWorld(-tg.innerU, tg.innerV);
  const A = tgWorld(WEST_PIT.conn.u0, -tg.innerV);
  const B = tgWorld(WEST_PIT.conn.u1, -tg.innerV);
  const poly = PIT_POLY;
  const iA = poly.findIndex((p) => Math.abs(p[0] - openA[0]) < 0.015 && Math.abs(p[1] - openA[1]) < 0.015);
  const iB = poly.findIndex((p) => Math.abs(p[0] - openB[0]) < 0.015 && Math.abs(p[1] - openB[1]) < 0.015);
  if (iA < 0 || iB < 0) return [c0, c1, c2, c3].map((p) => [wgR3(p[0]), wgR3(p[1])]);
  // A 에서 뒤쪽(poly 인덱스 감소 방향)으로 돌아 iB 직전까지 → B. (A→B 열린 변은 뺀다)
  const ring = [[A[0], A[1]]];
  let k = (iA - 1 + poly.length) % poly.length;
  let guard = 0;
  while (k !== iB && guard++ < poly.length + 2) {
    ring.push([poly[k][0], poly[k][1]]);
    k = (k - 1 + poly.length) % poly.length;
  }
  ring.push([B[0], B[1]]);
  const out = [[c0[0], c0[1]]].concat(ring, [[c1[0], c1[1]], [c2[0], c2[1]], [c3[0], c3[1]]]);
  return out.map((p) => [wgR3(p[0]), wgR3(p[1])]);
}

// 옹벽·난간용 가장자리 목록 — open(개구부 A→B · 벽 없음) / portal(통로 좌우 벽 · 천장 낮음) / wall
export function pitWallEdges() {
  const poly = PIT_POLY;
  const n = poly.length;
  let area2 = 0;
  for (let i = 0; i < n; i++) { const a = poly[i], b = poly[(i + 1) % n]; area2 += a[0] * b[1] - b[0] * a[1]; }
  const ccw = area2 > 0;
  const mA = PIT_CONN_MOUTH_A, mB = PIT_CONN_MOUTH_B;
  const near = (p, q) => Math.abs(p[0] - q[0]) < 0.02 && Math.abs(p[1] - q[1]) < 0.02;
  const edges = [];
  for (let i = 0; i < n; i++) {
    const a = poly[i], b = poly[(i + 1) % n];
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const len = Math.hypot(dx, dz);
    if (len < 1e-6) continue;
    let nx = dz / len, nz = -dx / len;
    if (!ccw) { nx = -nx; nz = -nz; }
    // 바깥쪽인지 확인 (중점 + n*0.12 가 폴리곤 밖)
    const mx = (a[0] + b[0]) / 2 + nx * 0.12, mz = (a[1] + b[1]) / 2 + nz * 0.12;
    if (inWestPit(mx, mz)) { nx = -nx; nz = -nz; }
    let kind = 'wall';
    if ((near(a, openA) && near(b, openB)) || (near(a, openB) && near(b, openA))) kind = 'open';
    else if ((near(a, mA) && near(b, openA)) || (near(a, openA) && near(b, mA))) kind = 'portal';
    else if ((near(a, mB) && near(b, openB)) || (near(a, openB) && near(b, mB))) kind = 'portal';
    edges.push({ i, a: a.slice(), b: b.slice(), len: wgR3(len), ry: wgR3(Math.atan2(-dz, dx)), nx: wgR3(nx), nz: wgR3(nz), kind });
  }
  return edges;
}
