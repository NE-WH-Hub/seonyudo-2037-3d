// 선유도 v2 — 5.1단계: 「시간의 정원 서측 확장」 통합 지하 정원 **직각(직교) 격자 중정** 단일 형상 정의 (순수 JS · Three 의존 0)
//  · 사용자 요청(2027-01-02): "너무 공사판같이 이상하다. 시간의 정원과 비슷하게 직각으로 만들면 깔끔할 것 같다.
//    사이에 올라갈 수 있는 계단이 중간에 있었으면 자연스러울 것 같다. 창의적으로 만들어줘"
//  · v5.0의 비정형 30각 삼각형 구덩이(4,607 m²)를 폐기하고, **시간의 정원 로컬 좌표계(u, v)** 를 그대로 연장한
//    **직각 계단식(orthogonal stepped) 외곽**으로 재구성한다. 모든 벽·격벽·계단·수조·화단·판석이 u/v 축에 정렬된다.
//  · 외곽 = 4개 직사각형의 합집합(직각 계단식):
//      메인 블록  u −18.0 … +27.0 · v −84.0 … −24.85   (45.0 × 59.15 m)
//      서측 날개  u −30.5 … −18.0 · v −84.0 … −64.0    (12.5 × 20.0 m)
//      남측 1단  u −14.0 … +20.0 · v −95.0 … −84.0     (34.0 × 11.0 m)
//      남측 2단  u −10.0 … +15.0 · v −106.0 … −95.0    (25.0 × 11.0 m)
//    + 시간의 정원 서벽(v=−20.475) 개구부(u −6.2 … +6.2 · 폭 12.4 m)에서 둘레 산책로(timeRing) 아래 통로(v −24.85)까지의 진입 목.
//  · 외곽은 지형 메시의 진짜 개구부(hole = 옹벽 안쪽 면) — 지상(13.80)은 그대로 두고 지하(바닥 9.20 · 깊이 4.60 m)만 파낸다.
//  · 기존 산책로(mainSpine·riverLoop·timeRing)·카페테리아 나루·원형공간 4개 침범 0 (경계 여유 ≥ 0.85 m · 통로 위 timeRing 표본 예외).
//  · 이 모듈의 값을 island(지형 hole) · timeGardenWestLayout · walkSurface · minimap · 검증 스크립트가 함께 읽는다.

import { TG_SHAPE, tgWorld, tgUV } from './timeGardenShape.js';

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
  partT: 0.45,                // 내부 격벽 두께 (시간의 정원 격벽과 동일)
  partTopY: 13.62,            // 내부 격벽 상단 (육교 철골 보 하면 13.63 받침 · 시간의 정원과 동일)
  deckTopY: 13.90,            // 상부 목재 육교 상면 (시간의 정원 육교 13.90 · 둘레 산책로 13.89)
  deckPlankT: 0.05,
  deckBeamH: 0.22,
  deckBeamW: 0.16,
  deckW: 2.6,
  deckHalf: 1.3,
  deckRailH: 1.05,
  // 시간의 정원 v0 서벽 개방 폭 (cross_u0 −6.2 · cross_u1 +6.2 격벽 사이 중앙 bay 와 정확히 일치)
  conn: Object.freeze({ u0: -6.2, u1: 6.2, width: 12.4, v: -TG_SHAPE.innerV }),
  // 둘레 산책로(timeRing) 아래를 지나는 통로 제원 (v5.0 그대로 — 건축 개구부 상인방·측벽·천장)
  portal: Object.freeze({
    ringInnerV: -21.45,       // timeRing 남측 가장자리(중심선 −22.9 · hw 1.05) — 시간의 정원 벽 쪽
    ringOuterV: -23.95,       // timeRing 북서쪽 가장자리
    trailTopY: 13.89, trailBotY: 13.45,
    ceilTopY: 13.44, ceilThick: 0.34, ceilBotY: 13.10,
    lintelBotY: 12.75,
    corridorOutV: -24.85,     // 지하 정원 쪽 통로 입구(폴리곤 정북 경계선 · timeRing 바깥 0.9 m)
  }),
});

// ── 직각 격자 기준선 (시간의 정원 로컬 u·v) ─────────────────────────────────────────
//  u0/u1 은 시간의 정원 crossU(−6.2 / +6.2) 와 같은 격자선을 서쪽으로 그대로 연장한 축이다.
export const GRID = Object.freeze({
  uW: -18.0,        // 메인 블록 서측 외벽 (격자선)
  uE: 27.0,         // 메인 블록 동측 외벽
  uC0: -6.2,        // 중앙 계단 광장 서측 격벽 (= 시간의 정원 cross_u0)
  uC1: 6.2,         // 중앙 계단 광장 동측 격벽 (= 시간의 정원 cross_u1 · 가로 육교 u=+6.2 연장)
  uWing: -30.5,     // 서측 날개 외벽 (서측 하강 계단 슬롯)
  vTop: -24.85,     // 정북 외벽 (timeRing 바깥 0.90 m)
  vB1: -84.0,       // 메인 블록 남측 외벽 = 남측 1단 경계
  vB2: -95.0,       // 남측 1단 / 2단 경계
  vB3: -106.0,      // 남측 2단 끝 외벽
  vWing: -64.0,     // 서측 날개 북측 외벽 = 이끼·고사리 중정 / 대나무길 중정 경계
  vCross: -51.0,    // 중앙 계단 크로스 육교 격벽 (중앙 계단 상단)
  vWater: -48.0,    // 수경·폭포 중정 / 사계절 초화·허브 중정 격벽
});

// ── 지하 정원 외곽 폴리곤 (시간의 정원 로컬 uv · 직각 18각 · 시계 방향) ────────────────
//  [0]→[1] 정북 외벽 서단→통로 서쪽 입구 · [1]→[2] 통로 서벽 · [2]→[3] 시간의 정원 서벽 열린 변(벽 없음)
//  [3]→[4] 통로 동벽 · [4]→[5] 정북 외벽 동단 → 동측 외벽 → 남측 3단 계단식 외곽 → 서측 날개 → 메인 블록 서벽.
export const PIT_UV = Object.freeze([
  [-18.0, -24.85],   // 0  정북 서단
  [-6.2, -24.85],    // 1  통로 입구 서
  [-6.2, -20.475],   // 2  A — 시간의 정원 서벽 개구부 서단
  [6.2, -20.475],    // 3  B — 시간의 정원 서벽 개구부 동단 (2→3 열린 변)
  [6.2, -24.85],     // 4  통로 입구 동
  [27.0, -24.85],    // 5  정북 동단
  [27.0, -84.0],     // 6  동측 외벽 남단
  [20.0, -84.0],     // 7  남측 1단 동단
  [20.0, -95.0],     // 8
  [15.0, -95.0],     // 9  남측 2단 동단
  [15.0, -106.0],    // 10
  [-10.0, -106.0],   // 11 남측 2단 서단
  [-10.0, -95.0],    // 12
  [-14.0, -95.0],    // 13 남측 1단 서단
  [-14.0, -84.0],    // 14
  [-30.5, -84.0],    // 15 서측 날개 남서
  [-30.5, -64.0],    // 16 서측 날개 북서
  [-18.0, -64.0],    // 17 메인 블록 서벽 만나는 곳
]);

export const PIT_POLY = Object.freeze(PIT_UV.map((p) => tgWorld(p[0], p[1]).map(wgR3)));   // 월드 x,z (지형 hole)
export const PIT_CONN_A = Object.freeze(tgWorld(WEST_PIT.conn.u0, WEST_PIT.conn.v).map(wgR3));
export const PIT_CONN_B = Object.freeze(tgWorld(WEST_PIT.conn.u1, WEST_PIT.conn.v).map(wgR3));
export const PIT_CONN_MOUTH_A = Object.freeze(tgWorld(WEST_PIT.conn.u0, WEST_PIT.portal.corridorOutV).map(wgR3));
export const PIT_CONN_MOUTH_B = Object.freeze(tgWorld(WEST_PIT.conn.u1, WEST_PIT.portal.corridorOutV).map(wgR3));

function uvArea(poly) {
  let a = 0;
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i], q = poly[(i + 1) % poly.length];
    a += p[0] * q[1] - q[0] * p[1];
  }
  return Math.abs(a / 2);
}
export const PIT_AREA = wgR2(uvArea(PIT_UV));
// uv → 월드 좌표 변환 헬퍼 (레이아웃·검증 공용)
export function wgWorld(u, v) { return tgWorld(u, v); }
export function wgUV(x, z) { return tgUV(x, z); }

// 월드 점 → 닫힌 폴리곤 경계 최단 거리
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

// uv 좌표 점 → uv 폴리곤 경계까지의 거리 (m — 강체 회전이므로 월드 거리와 같다)
export function distToPitEdgeUV(u, v, polyUV) {
  const P = polyUV || PIT_UV;
  let best = Infinity;
  for (let i = 0; i < P.length; i++) {
    const a = P[i], b = P[(i + 1) % P.length];
    const ex = b[0] - a[0], ez = b[1] - a[1];
    const l2 = ex * ex + ez * ez;
    let t = l2 > 0 ? ((u - a[0]) * ex + (v - a[1]) * ez) / l2 : 0;
    if (t < 0) t = 0; else if (t > 1) t = 1;
    const d = Math.hypot(u - (a[0] + ex * t), v - (a[1] + ez * t));
    if (d < best) best = d;
  }
  return best;
}

export function inPitUV(u, v) {
  const poly = PIT_UV;
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0], zi = poly[i][1], xj = poly[j][0], zj = poly[j][1];
    if (((zi > v) !== (zj > v)) && (u < ((xj - xi) * (v - zi)) / (zj - zi) + xi)) inside = !inside;
  }
  return inside;
}

// 점이 지하 정원(통로 포함) 안쪽인가 — 경계선 위 점은 바깥(지상)으로 본다.
export function inWestPit(x, z) {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return false;
  if (x < -96 || x > 10 || z < -90 || z > 4) return false;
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
  const poly = PIT_UV;
  const iA = poly.findIndex((p) => Math.abs(p[0] - WEST_PIT.conn.u0) < 1e-6 && Math.abs(p[1] - (-tg.innerV)) < 1e-3);
  const iB = poly.findIndex((p) => Math.abs(p[0] - WEST_PIT.conn.u1) < 1e-6 && Math.abs(p[1] - (-tg.innerV)) < 1e-3);
  if (iA < 0 || iB < 0) return [c0, c1, c2, c3].map((p) => [wgR3(p[0]), wgR3(p[1])]);
  // A 에서 뒤쪽(poly 인덱스 감소 방향)으로 돌아 iB 직전까지 → B. (A→B 열린 변은 뺀다)
  const ring = [[A[0], A[1]]];
  let k = (iA - 1 + poly.length) % poly.length;
  let guard = 0;
  while (k !== iB && guard++ < poly.length + 2) {
    const p = tgWorld(poly[k][0], poly[k][1]);
    ring.push([p[0], p[1]]);
    k = (k - 1 + poly.length) % poly.length;
  }
  ring.push([B[0], B[1]]);
  const out = [[c0[0], c0[1]]].concat(ring, [[c1[0], c1[1]], [c2[0], c2[1]], [c3[0], c3[1]]]);
  return out.map((p) => [wgR3(p[0]), wgR3(p[1])]);
}

// uv 폴리곤 가장자리 — 바깥쪽 법선(nu,nv) · 방향 · kind('open' | 'portal' | 'wall') · uv 끝점
export function pitWallEdgesUV() {
  const poly = PIT_UV;
  const n = poly.length;
  let area2 = 0;
  for (let i = 0; i < n; i++) { const a = poly[i], b = poly[(i + 1) % n]; area2 += a[0] * b[1] - b[0] * a[1]; }
  const ccw = area2 > 0;
  const A = [WEST_PIT.conn.u0, -TG_SHAPE.innerV], B = [WEST_PIT.conn.u1, -TG_SHAPE.innerV];
  const mA = [WEST_PIT.conn.u0, WEST_PIT.portal.corridorOutV], mB = [WEST_PIT.conn.u1, WEST_PIT.portal.corridorOutV];
  const near = (p, q) => Math.abs(p[0] - q[0]) < 0.02 && Math.abs(p[1] - q[1]) < 0.02;
  const edges = [];
  for (let i = 0; i < n; i++) {
    const a = poly[i], b = poly[(i + 1) % n];
    const du = b[0] - a[0], dv = b[1] - a[1];
    const len = Math.hypot(du, dv);
    if (len < 1e-6) continue;
    let nu = dv / len, nv = -du / len;
    if (ccw) { nu = -nu; nv = -nv; }
    const mu = (a[0] + b[0]) / 2 + nu * 0.12, mv = (a[1] + b[1]) / 2 + nv * 0.12;
    if (inPitUV(mu, mv)) { nu = -nu; nv = -nv; }
    let kind = 'wall';
    if ((near(a, A) && near(b, B)) || (near(a, B) && near(b, A))) kind = 'open';
    else if ((near(a, mA) && near(b, A)) || (near(a, A) && near(b, mA))) kind = 'portal';
    else if ((near(a, mB) && near(b, B)) || (near(a, B) && near(b, mB))) kind = 'portal';
    edges.push({
      i, a: [a[0], a[1]], b: [b[0], b[1]], len: wgR3(len),
      ry: wgR3(Math.atan2(-dv, du)), nu: wgR3(nu), nv: wgR3(nv), kind,
      axis: Math.abs(du) >= Math.abs(dv) ? 'u' : 'v',     // 'u' = v 고정 수평벽(길이 u 방향) · 'v' = u 고정 수직벽
    });
  }
  return edges;
}

// 옹벽·난간용 가장자리 목록 (월드 좌표 — 기존 검증 호환)
export function pitWallEdges() {
  return pitWallEdgesUV().map((e) => {
    const wa = tgWorld(e.a[0], e.a[1]), wb = tgWorld(e.b[0], e.b[1]);
    return { i: e.i, a: wa.map(wgR3), b: wb.map(wgR3), len: e.len, ry: e.ry, nx: e.nu, nz: e.nv, kind: e.kind };
  });
}
