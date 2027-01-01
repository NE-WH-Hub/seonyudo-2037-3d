// 선유도 v2 — 4단계: 「시간의 정원 서측 확장 정원(timeGardenWest)」 형상·배치 단일 정의 (순수 JS · Three 의존 0)
//  · 사용자 스케치 19782: 카페테리아 나루 남측(riverLoop 안쪽) ~ mainSpine 북동측 ~ 시간의 정원 서벽 사이의 빈 삼각형 잔디 구역.
//  · 구성
//      ① 침강 「대나무 계곡」 화분(ellipse a 11.0 × b 8.0 m · rot 0.30 rad · 중심 −58.5, −52.5 · 바닥 y 12.10 = 지반 −1.70)
//         — 지형 메시에 개구부(hole) 를 내고 그 안에 바닥·수조벽·폭포 절벽·연못을 만든다.
//      ② 서측 하강 계단(12단 × 0.1417 · tread 0.35 · 폭 2.6 m · 양측 난간) — 화분 서쪽 가장자리에서 바닥/연못가로 내려온다.
//         · 접근 마사토 길: mainSpine(카페테리아 나루↔원형공간 사이) 에서 계단 상단까지.
//      ③ 작은 폭포 + 계단식 실개천 + 연못 + 디딤돌 + 작은 목교.
//      ④ 굽이치는 오솔길(마사토 + 징검다리): 화분 밖 둘레길(계단 상단 → 북쪽 대나무숲 → 전망대) + 화분 안 길.
//      ⑤ 곡선 전망 발코니(가로 육교 연장부): 시간의 정원 북서쪽 벽 밖 둘레 산책로(timeRing)의 기존 랜딩 패드 2곳
//         (육교 가로줄 북서 끝 · 서측 하강 계단 랜딩)을 잇는 C자 곡선 데크(상면 13.90) → 서쪽 전망대(폭포 위 절벽 끝)까지 이어진다.
//      ⑥ 대나무숲(~170 클러스터) · 전통 석등 4기 · 목재 평상 2기 · 이끼 바위 · 고사리 · 수생식물.
//  · 기존 산책로(mainSpine·riverLoop·timeRing) · 기존 교목/관목/바위/벤치/가로등 · 카페테리아 · 원형공간 침범 0 (배치 시 수치 검사).

import { ANCHORS } from '../config/anchors.js';
import { yFromEL, DESIGN_EL } from '../config/datum.js';
import { getGroundHeight, pointInPolygon } from '../terrain/heightQuery.js';

const tgR2 = (v) => +v.toFixed(2);
const tgR3 = (v) => +v.toFixed(3);

// ── 1) 화분(bowl) 상수 ──────────────────────────────────────────────────────
const BOWL = Object.freeze({
  center: [-60.0, -44.0],
  rot: 0.5235987755982988,
  cos: Math.cos(0.5235987755982988), sin: Math.sin(0.5235987755982988),
  a: 11.0, b: 8.0,              // 타원 반장축(u)·반단축(v)
  wallT: 0.50,                  // 수조벽 두께
  rimY: yFromEL(DESIGN_EL.parkTop),   // 13.80 (지반 평탄면)
  depth: 1.70,
  floorY: 12.10,                // 13.80 − 1.70
  copingTop: 13.88,             // 코핑 상면
  copingOver: 0.10,             // 코핑 바깥 내밀기
  // 서측 하강 계단 (로컬 u: 서→동 방향 하강)
  stair: Object.freeze({
    width: 2.6, halfW: 1.3, notchHalf: 1.35,
    topLandingU0: -14.0, topU0: -12.0,   // 상단 랜딩 [−14.0, −12.0] (지반 13.80)
    topY: 13.82,                          // 상단 랜딩·첫 단 상면 (지반 13.80 + 포장 0.02)
    steps: 12, tread: 0.35, run: 4.20,   // 디딤판 12단 → u_end = −7.80
    endU: -7.80, bottomPadLen: 1.0,
    riser: (13.82 - 12.10) / 12,
  }),
});

function bowlWorld(u, v) {
  const c = BOWL.center, co = BOWL.cos, si = BOWL.sin;
  return [c[0] + u * co - v * si, c[1] + u * si + v * co];
}
function bowlUV(x, z) {
  const dx = x - BOWL.center[0], dz = z - BOWL.center[1];
  return [dx * BOWL.cos + dz * BOWL.sin, -dx * BOWL.sin + dz * BOWL.cos];
}
// 타원 내부(0..1 미만) 판정 — 개구부(구멍) 안쪽
function bowlEllipseVal(x, z) {
  const uv = bowlUV(x, z);
  return (uv[0] / BOWL.a) * (uv[0] / BOWL.a) + (uv[1] / BOWL.b) * (uv[1] / BOWL.b);
}
// 개구부(hole = 수조벽 안쪽 면 + 서측 계단 노치) 안쪽인가 — walkSurface 가 지반 후보를 지우는 데 사용
function inBowlHole(x, z) {
  const uv = bowlUV(x, z);
  const u = uv[0], v = uv[1];
  if (Math.abs(v) <= BOWL.stair.notchHalf + 1e-6 && u <= -BOWL.a * Math.sqrt(Math.max(0, 1 - (BOWL.stair.notchHalf / BOWL.b) * (BOWL.stair.notchHalf / BOWL.b))) + 1e-6 && u >= BOWL.stair.topU0 - 0.05) return true;
  return (u / BOWL.a) * (u / BOWL.a) + (v / BOWL.b) * (v / BOWL.b) < 1 - 1e-9;
}
// 지형 메시 개구부(hole) 폴리곤(월드) — 서쪽에 계단 노치가 달린 타원
function tgwHoleCorners() {
  const S = BOWL.stair;
  const delta = Math.asin(Math.min(1, S.notchHalf / BOWL.b));
  const uc = BOWL.a * Math.cos(delta);
  const pts = [];
  const N = 44;
  for (let k = 0; k <= N; k++) {
    const th = (Math.PI - delta) - (k * (2 * Math.PI - 2 * delta)) / N;
    pts.push(bowlWorld(BOWL.a * Math.cos(th), BOWL.b * Math.sin(th)));
  }
  // 노치: 마지막 점(−uc, −notchHalf) → 노치 바깥 (−topU0? u=topU0) → +notchHalf → 첫 점(−uc, +notchHalf)
  pts.push(bowlWorld(S.topU0 - 0.02, -S.notchHalf));
  pts.push(bowlWorld(S.topU0 - 0.02, S.notchHalf));
  return pts.map((p) => [tgR2(p[0]), tgR2(p[1])]);
}

// ── 2) 곡선 발코니 · 보드워크 · 전망대 ────────────────────────────────────────
// Catmull-Rom 표본 (x,z) — 폐합 아님
function sampleCurve(ctrl, step) {
  const P = [ctrl[0]].concat(ctrl, [ctrl[ctrl.length - 1]]);
  const out = [];
  for (let i = 1; i < P.length - 2; i++) {
    const p0 = P[i - 1], p1 = P[i], p2 = P[i + 1], p3 = P[i + 2];
    const segLen = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
    const n = Math.max(2, Math.ceil(segLen / step));
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      const cr = (a, b, c, d) => 0.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push([cr(p0[0], p1[0], p2[0], p3[0]), cr(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  out.push(ctrl[ctrl.length - 1].slice());
  // 등간격 재표본
  const res = [out[0].slice()];
  let acc = 0;
  for (let i = 1; i < out.length; i++) {
    const d = Math.hypot(out[i][0] - out[i - 1][0], out[i][1] - out[i - 1][1]);
    acc += d;
    if (acc >= step) { res.push(out[i].slice()); acc = 0; }
  }
  const last = ctrl[ctrl.length - 1];
  const lp = res[res.length - 1];
  if (Math.hypot(last[0] - lp[0], last[1] - lp[1]) > 0.2) res.push(last.slice());
  return res;
}
function curveLength(pts) {
  let L = 0;
  for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  return L;
}
function distToPolyline2(x, z, pts) {
  let best = Infinity;
  for (let i = 0; i < pts.length - 1; i++) {
    const ax = pts[i][0], az = pts[i][1], bx = pts[i + 1][0], bz = pts[i + 1][1];
    const ex = bx - ax, ez = bz - az, l2 = ex * ex + ez * ez;
    let t = l2 > 0 ? ((x - ax) * ex + (z - az) * ez) / l2 : 0;
    if (t < 0) t = 0; else if (t > 1) t = 1;
    const d = Math.hypot(x - (ax + ex * t), z - (az + ez * t));
    if (d < best) best = d;
  }
  return best;
}

const DECK_Y = 13.90;              // 시간의 정원 육교 상면과 동일
const DECK_HW = 1.30;              // 발코니·보드워크 폭 2.6 m

const BOARDWALK_CTRL = {
  // C자 발코니: 육교 가로줄 북서 끝 랜딩(J47) → 서쪽으로 부풀었다가 → 서측 하강 계단 랜딩(J55)
  balcony: [
    [-2.83, -22.28], [-5.5, -25.9], [-9.2, -29.6], [-13.4, -35.0], [-17.8, -38.2], [-21.0, -38.8],
  ],
  // 발코니 굽이 → 서측 하강 계단 랜딩으로 되돌아오는 호
  returnArc: [
    [-21.0, -38.8], [-25.0, -39.2], [-26.4, -35.0], [-25.2, -28.5], [-22.6, -24.0], [-22.4, -18.0],
    [-22.6, -11.5], [-19.8, -5.5], [-16.42, -1.35],
  ],
  // 굽이 → 서쪽 전망대(폭포 절벽 위)로 이어지는 가로 육교 연장부
  westSpan: [
    [-21.0, -38.8], [-27.0, -39.6], [-34.0, -39.6], [-41.0, -39.3], [-46.6, -38.9], [-49.9, -38.2],
  ],
};

// ── 3) 수경(폭포 · 실개천 · 연못 · 디딤돌 · 목교) — 화분 로컬 좌표 ──────────────
const WATER = Object.freeze({
  pond: { u: -2.0, v: 1.8, ru: 5.2, rv: 3.4, y: 12.44 },
  splash: { u: 6.4, v: -1.0, r: 1.65, y: 12.46 },
  // 실개천: 폭포 아래 물웅덩이 → 연못 동쪽 가장자리 (로컬 uv)
  stream: [[5.2, -0.95], [4.4, -0.35], [3.6, 0.45], [3.05, 1.35], [2.85, 1.9]],
  streamHalfW: 0.62,
  y: 12.455,
  waterfall: { u: 7.18, v: -1.0, topY: 13.86, bottomY: 12.46, width: 1.75 },
  cliff: { u0: 7.55, u1: 10.6, v0: -3.7, v1: 1.7, topY: 13.90 },
  // 작은 목교: 화분 안 오솔길이 실개천을 건너는 자리 (로컬 uv 중심 · 방향)
  bridge: { u: 4.15, v: 0.15, dirDeg: 48, length: 2.7, width: 1.45, deckY: 12.62 },
  // 디딤돌: 연못 북→남 단면 (로컬 uv 시작·끝)
  stepping: { from: [-2.35, -1.95], to: [-1.25, 5.55], n: 9, r: 0.36, y: 12.49 },
});

// 화분 안·밖 오솔길 (월드 좌표 제어점) — 마사토 + 징검다리
const PATHS_WORLD = [
  // ① mainSpine(카페테리아 나루 ↔ 원형공간 사이) → 서측 계단 상단
  { id: 'approach', label: '서측 계단 진입 마사토 길', width: 2.0, surface: 'clay', floor: false,
    ctrl: [[-84.6, -49.2], [-81.6, -48.3], [-78.4, -47.6], [-75.3, -49.3], [-72.6, -51.0]] },
  // ② 계단 상단 → 화분 북쪽 둘레 → 전망대 아래 동쪽 (대나무숲 오솔길)
  { id: 'rimLoop', label: '대나무숲 둘레 오솔길', width: 1.8, surface: 'clay', floor: false,
    ctrl: [[-72.4, -51.1], [-68.6, -55.8], [-61.2, -57.0], [-53.4, -55.6], [-50.2, -51.4]] },
];
// 화분 안 길 (로컬 uv)
const PATHS_LOCAL = [
  { id: 'bowlPath', label: '대나무 계곡 안 오솔길', width: 1.7, surface: 'clay', floor: true,
    ctrl: [[-7.8, 0.0], [-5.8, -2.6], [-3.4, -4.0], [-0.4, -4.4], [2.4, -3.9], [3.6, -2.4], [4.15, 0.15], [5.2, 1.3], [6.2, 1.0]] },
  { id: 'pondSpur', label: '연못 디딤돌 진입 길', width: 1.3, surface: 'clay', floor: true,
    ctrl: [[-5.8, -2.6], [-4.4, -1.6], [-2.6, -2.2]] },
];

// 석등 4기 (월드) — 4단계 밤 모드에서 점등
const LANTERNS_WORLD = [
  { id: 'tgwLanternStair', x: -71.4, z: -52.8, rotY: 0.3 },
  { id: 'tgwLanternNorth', x: -59.6, z: -58.9, rotY: 0.9 },
  { id: 'tgwLanternOverlook', x: -45.6, z: -41.4, rotY: 1.9 },
  { id: 'tgwLanternBamboo', x: -27.8, z: -26.6, rotY: 2.6 },
];
// 목재 평상 2기 (월드)
const BENCHES_WORLD = [
  { id: 'tgwBenchGrove', x: -63.6, z: -58.8, rotY: 0.55, len: 1.9, depth: 1.05, h: 0.42 },
  { id: 'tgwBenchLawn', x: -38.0, z: -34.6, rotY: 1.35, len: 1.7, depth: 0.95, h: 0.40 },
];

// 고사리 · 수생식물 (고정 시드)
function tgwRand32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ── 통합 레이아웃 (기존 조경 레이아웃 L 을 받아 침범 0 검사) ──────────────────
export function buildTimeGardenWestLayout(L) {
  const rand = tgwRand32(20370101);
  const ground = BOWL.rimY;

  // 기존 장애물(트리·관목·바위·벤치·가로등·안내판) — L 에서 수집
  const obstacles = [];
  for (const t of (L.trees || [])) obstacles.push({ kind: 'tree', x: t.x, z: t.z, r: 1.75 });
  for (const t of (L.zones37 ? L.zones37.trees : [])) obstacles.push({ kind: 'tree', x: t.x, z: t.z, r: 1.75 });
  for (const t of (L.shrubs || [])) obstacles.push({ kind: 'shrub', x: t.x, z: t.z, r: 0.85 });
  for (const t of (L.zones37 ? L.zones37.shrubs : [])) obstacles.push({ kind: 'shrub', x: t.x, z: t.z, r: 0.85 });
  for (const t of (L.rocks || [])) obstacles.push({ kind: 'rock', x: t.x, z: t.z, r: 1.5 });
  for (const t of (L.zones37 ? L.zones37.rocks : [])) obstacles.push({ kind: 'rock', x: t.x, z: t.z, r: 1.5 });
  for (const t of (L.props ? L.props.benches : [])) obstacles.push({ kind: 'bench', x: t.x, z: t.z, r: 1.5 });
  for (const t of (L.zones37 ? L.zones37.benches : [])) obstacles.push({ kind: 'bench', x: t.x, z: t.z, r: 1.5 });
  for (const t of (L.props ? L.props.lamps : [])) obstacles.push({ kind: 'lamp', x: t.x, z: t.z, r: 1.0 });
  for (const t of (L.zones37 ? L.zones37.lamps : [])) obstacles.push({ kind: 'lamp', x: t.x, z: t.z, r: 1.0 });
  for (const t of (L.props ? L.props.signs : [])) obstacles.push({ kind: 'sign', x: t.x, z: t.z, r: 1.2 });
  for (const t of (L.zones37 ? L.zones37.signs : [])) obstacles.push({ kind: 'sign', x: t.x, z: t.z, r: 1.2 });
  for (const t of (L.zones37 ? (L.zones37.bins || []) : [])) obstacles.push({ kind: 'bin', x: t.x, z: t.z, r: 1.0 });
  for (const t of (L.zones37 ? (L.zones37.stoneLanterns || []) : [])) obstacles.push({ kind: 'lantern', x: t.x, z: t.z, r: 1.4 });
  for (const t of (L.zones37 ? (L.zones37.parasols || []) : [])) obstacles.push({ kind: 'parasol', x: t.x, z: t.z, r: 1.2 });

  // 산책로(기존) — 중심선 표본 + 여유
  const trailPts = [];
  // 확장 정원 작업 반경(바깥 14 m 여유) 밖 표본은 버린다 — 배치 계산 속도
  for (const t of (L.trails ? L.trails.trails : [])) {
    const hw = t.hw;
    for (let i = 0; i < t.stations.length; i++) {
      const s = t.stations[i];
      if (s.x < -93 || s.x > 10 || s.z < -86 || s.z > 14) continue;
      trailPts.push({ x: s.x, z: s.z, hw });
    }
  }
  function trailClear(x, z) {
    let m = Infinity;
    for (let i = 0; i < trailPts.length; i++) {
      const p = trailPts[i];
      const d = Math.abs(x - p.x) + Math.abs(z - p.z);
      if (d > 12) continue;
      const dd = Math.hypot(x - p.x, z - p.z) - p.hw;
      if (dd < m) m = dd;
    }
    return m;
  }
  // 시간의 정원(수조 + 둘레 산책로 + 그 바깥 여유) 침범 금지 — 링은 L.trails.timeRing 이 이미 포함

  // 발코니·보드워크 표본
  const balcony = sampleCurve(BOARDWALK_CTRL.balcony, 0.75);
  const returnArc = sampleCurve(BOARDWALK_CTRL.returnArc, 0.75);
  const westSpan = sampleCurve(BOARDWALK_CTRL.westSpan, 0.75);
  for (const c of [balcony, returnArc, westSpan]) for (const p of c) p.push(0);   // [x,z,0]
  // 전망대(폭포 절벽 위 데크): 중심·방향(보드워크 마지막 진행 방향)
  const ovEnd = westSpan[westSpan.length - 1];
  const ovPrev = westSpan[westSpan.length - 2];
  const ovDir = Math.atan2(ovEnd[1] - ovPrev[1], ovEnd[0] - ovPrev[0]);
  const overlook = { x: tgR2(ovEnd[0]), z: tgR2(ovEnd[1]), rot: +ovDir.toFixed(4), len: 4.4, wid: 3.6, y: DECK_Y };

  // 화분 안·밖 길 표본
  const paths = [];
  for (const p of PATHS_WORLD) {
    const pts = sampleCurve(p.ctrl, 0.8);
    paths.push({ id: p.id, label: p.label, width: p.width, surface: p.surface, floor: false, pts, length: tgR2(curveLength(pts)) });
  }
  for (const p of PATHS_LOCAL) {
    const wpts = p.ctrl.map((uv) => bowlWorld(uv[0], uv[1]));
    const pts = sampleCurve(wpts, 0.8);
    paths.push({ id: p.id, label: p.label, width: p.width, surface: p.surface, floor: true, pts, length: tgR2(curveLength(pts)) });
  }
  function pathClear(x, z) {
    let m = Infinity;
    for (const p of paths) {
      const d = distToPolyline2(x, z, p.pts) - p.width * 0.5;
      if (d < m) m = d;
    }
    return m;
  }
  function deckClear(x, z) {
    let m = Infinity;
    for (const c of [balcony, returnArc, westSpan]) {
      const d = distToPolyline2(x, z, c) - DECK_HW;
      if (d < m) m = d;
    }
    // 전망대 사각형
    const dx = x - overlook.x, dz = z - overlook.z;
    const c = Math.cos(overlook.rot), s = Math.sin(overlook.rot);
    const lu = dx * c + dz * s, lv = -dx * s + dz * c;
    const dOv = Math.max(Math.abs(lu) - overlook.len / 2, Math.abs(lv) - overlook.wid / 2);
    if (dOv < m) m = dOv;
    return m;
  }

  // 기존 식생·소품 침범 최소 여유 (배치 후 검증용) — 작업 반경 안 장애물만
  const obsNear = obstacles.filter((o) => o.x >= -96 && o.x <= 12 && o.z >= -88 && o.z <= 16);
  function obstacleClear(x, z) {
    let m = Infinity;
    for (let i = 0; i < obsNear.length; i++) {
      const o = obsNear[i];
      if (Math.abs(o.x - x) > 8 || Math.abs(o.z - z) > 8) continue;
      const d = Math.hypot(o.x - x, o.z - z) - o.r + 0.6;
      if (d < m) m = d;
    }
    return m;
  }

  // ── 대나무숲 배치 ────────────────────────────────────────────────────────
  // 후보장: 화분 주변 + 시간의 정원 앞 잔디 + 북쪽 riverLoop 안쪽 — 규칙적 지터 그리드(결정론)
  const bamboo = [];
  const inLawn = (x, z) => pointInPolygon(x, z, LAWN_POLY);
  const okSpot = (x, z, minTrail) => {
    if (!inLawn(x, z)) return false;
    if (trailClear(x, z) < minTrail) return false;
    // 화분 + 여유(바위 테두리 1.4 m) 밖
    const uv = bowlUV(x, z);
    const ev = (uv[0] / (BOWL.a + 1.5)) * (uv[0] / (BOWL.a + 1.5)) + (uv[1] / (BOWL.b + 1.5)) * (uv[1] / (BOWL.b + 1.5));
    if (ev < 1.0) return false;
    if (deckClear(x, z) < 0.75) return false;
    if (pathClear(x, z) < 0.55) return false;
    if (obstacleClear(x, z) < 0) return false;
    // 카페테리아·원형공간
    for (const c of CIRC_NOGO) if (Math.hypot(x - c[0], z - c[1]) < c[2]) return false;
    // 확장 정원 자체 시설(석등·평상·전망대) 회피
    for (const l of LANTERNS_WORLD) if (Math.hypot(x - l.x, z - l.z) < 1.5) return false;
    for (const b of BENCHES_WORLD) if (Math.hypot(x - b.x, z - b.z) < 1.6) return false;
    if (Math.hypot(x - overlook.x, z - overlook.z) < 3.1) return false;
    for (const b of bamboo) if (Math.hypot(x - b.x, z - b.z) < 1.75) return false;
    return true;
  };
  const xs = [], zs = [];
  for (let x = -88; x <= 2; x += 2.1) for (let z = -78; z <= 6; z += 2.1) { xs.push(x); zs.push(z); }
  // 셔플(결정론) — 균일하게 퍼지도록
  const cells = [];
  for (let i = 0; i < xs.length; i++) for (let j = 0; j < zs.length; j++) cells.push([xs[i] + (rand() - 0.5) * 1.5, zs[j] + (rand() - 0.5) * 1.5]);
  for (let i = cells.length - 1; i > 0; i--) { const k = Math.floor(rand() * (i + 1)); const tmp = cells[i]; cells[i] = cells[k]; cells[k] = tmp; }
  let tries = 0;
  for (let i = 0; i < cells.length && bamboo.length < 168 && tries < 6000; i++, tries++) {
    const x = tgR3(cells[i][0]), z = tgR3(cells[i][1]);
    // 밀도 구배: 화분 둘레·북동 대나무숲은 울창, 서쪽 끝은 듬성
    const dc = Math.hypot(x - BOWL.center[0], z - BOWL.center[1]);
    const dens = dc < 19 ? 1.0 : (dc < 30 ? 0.72 : 0.42);
    if (rand() > dens) continue;
    if (!okSpot(x, z, 1.55)) continue;
    const nCulms = 3 + Math.floor(rand() * 3);          // 3~5대
    const culms = [];
    for (let k = 0; k < nCulms; k++) {
      const a = rand() * Math.PI * 2;
      const rad = k === 0 ? 0 : 0.22 + rand() * 0.42;
      const cx = x + Math.cos(a) * rad, cz = z + Math.sin(a) * rad;
      const h = 5.6 + rand() * 2.8 - (k === 0 ? 0 : 0.6);
      culms.push({ x: tgR2(cx), z: tgR2(cz), h: tgR3(h), r: tgR3(0.062 + rand() * 0.038), leanX: tgR3((rand() - 0.5) * 0.16), leanZ: tgR3((rand() - 0.5) * 0.16), rotY: tgR3(rand() * Math.PI * 2), tone: tgR3(rand()) });
    }
    bamboo.push({ id: `tgwBamboo_${bamboo.length}`, x, z, baseY: ground, culms, cards: 5 + Math.floor(rand() * 3) });
  }
  // 대나무 잎 카드 배치(클러스터 상단 1/3)
  const bambooCanopy = [];
  for (const b of bamboo) {
    for (let k = 0; k < b.cards; k++) {
      const a = (k / b.cards) * Math.PI * 2 + (b.x + b.z) * 0.37;
      bambooCanopy.push({
        x: tgR2(b.x + Math.cos(a) * (0.15 + 0.12 * k)), z: tgR2(b.z + Math.sin(a) * (0.15 + 0.12 * k)),
        y: tgR3(ground + 3.2 + ((k * 0.83 + b.x * 0.11) % 1) * 3.7),
        rotY: tgR3(a), tilt: tgR3((((k * 37) % 10) / 10 - 0.5) * 0.5),
        w: tgR3(2.5 + ((k * 13) % 7) * 0.16), h: tgR3(1.5 + ((k * 7) % 5) * 0.10), tone: tgR3((b.x * 0.31 + k * 0.21) % 1),
      });
    }
  }

  // ── 바위: 화분 테두리 링 · 폭포 절벽 · 연못가 · 실개천 · 길가 ────────────────
  const rocks = [];
  // 1) 화분 테두리(rim) 바위 — 계단 노치 구간은 비운다
  {
    const N = 46;
    for (let k = 0; k < N; k++) {
      const th = (k / N) * Math.PI * 2;
      // 서쪽 노치(θ≈π ± 0.22) 제외
      let dth = Math.abs(Math.atan2(Math.sin(th - Math.PI), Math.cos(th - Math.PI)));
      if (dth < 0.20) continue;
      const rr = 1.042 + ((k * 7) % 5) * 0.012;
      const uv = [BOWL.a * rr * Math.cos(th), BOWL.b * rr * Math.sin(th)];
      const w = bowlWorld(uv[0], uv[1]);
      const sc = 0.42 + ((k * 11) % 7) * 0.065;
      rocks.push({ kind: 'rim', x: tgR2(w[0]), z: tgR2(w[1]), y: tgR3(BOWL.copingTop - 0.12 + sc * 0.18), sx: tgR3(sc * (0.9 + ((k * 3) % 4) * 0.12)), sy: tgR3(sc * (0.55 + ((k * 5) % 3) * 0.1)), sz: tgR3(sc * (0.85 + ((k * 9) % 5) * 0.09)), ry: tgR3(k * 1.7), tone: (k * 5) % 7 / 7 });
    }
  }
  // 2) 폭포 절벽 바위 — 화분 동쪽 안쪽 절벽면 (2~3단)
  {
    const C = WATER.cliff;
    let i = 0;
    for (let v = C.v0; v <= C.v1 + 1e-6; v += 0.92) {
      for (let tier = 0; tier < 4; tier++) {
        const u = 7.35 + tier * 0.38 + ((i * 13) % 5) * 0.05;
        const w = bowlWorld(u, v + ((i * 7) % 3 - 1) * 0.14);
        const sc = 0.46 + ((i * 5) % 5) * 0.07;
        const y = BOWL.floorY + 0.30 + tier * 0.44 + ((i * 3) % 3) * 0.05;
        rocks.push({ kind: 'cliff', x: tgR2(w[0]), z: tgR2(w[1]), y: tgR3(Math.min(y, C.topY - 0.18)), sx: tgR3(sc * 1.05), sy: tgR3(sc * 0.82), sz: tgR3(sc * 1.15), ry: tgR3(i * 2.3), tone: (i * 3) % 7 / 7 });
        i++;
      }
    }
    // 폭포 좌우 협곡 바위 (물줄기 양옆)
    for (const v of [-2.05, 0.08]) {
      for (let tier = 0; tier < 3; tier++) {
        const w = bowlWorld(WATER.waterfall.u - 0.05 + tier * 0.22, v + (tier % 2 ? 0.08 : -0.08));
        const sc = 0.46 + tier * 0.08;
        rocks.push({ kind: 'cliffEdge', x: tgR2(w[0]), z: tgR2(w[1]), y: tgR3(BOWL.floorY + 0.36 + tier * 0.46), sx: tgR3(sc * 0.95), sy: tgR3(sc * 1.05), sz: tgR3(sc * 1.1), ry: tgR3(tier * 1.3 + v), tone: 0.5 });
      }
    }
  }
  // 3) 연못·물웅덩이 가장자리 바위
  {
    let i = 0;
    const P = WATER.pond;
    for (let k = 0; k < 22; k++) {
      const th = (k / 22) * Math.PI * 2 + 0.15;
      if (Math.abs(Math.atan2(Math.sin(th - 0.15), Math.cos(th - 0.15))) < 0.22) continue;   // 실개천 합류부 비움
      const rr = 1.04;
      const w = bowlWorld(P.u + P.ru * rr * Math.cos(th), P.v + P.rv * rr * Math.sin(th));
      const sc = 0.34 + ((k * 5) % 4) * 0.08;
      rocks.push({ kind: 'pond', x: tgR2(w[0]), z: tgR2(w[1]), y: tgR3(WATER.pond.y - 0.14 + sc * 0.2), sx: tgR3(sc * 1.15), sy: tgR3(sc * 0.7), sz: tgR3(sc), ry: tgR3(k * 1.9), tone: (i * 3) % 5 / 5 });
      i++;
    }
    // 물웅덩이(폭포 아래) 가장자리
    const S = WATER.splash;
    for (let k = 0; k < 9; k++) {
      const th = -0.6 + (k / 8) * 2.4;
      const w = bowlWorld(S.u + S.r * 1.03 * Math.cos(th), S.v + S.r * 1.03 * Math.sin(th));
      const sc = 0.32 + ((k * 3) % 3) * 0.07;
      rocks.push({ kind: 'pond', x: tgR2(w[0]), z: tgR2(w[1]), y: tgR3(S.y - 0.12 + sc * 0.2), sx: tgR3(sc * 1.1), sy: tgR3(sc * 0.7), sz: tgR3(sc), ry: tgR3(k * 2.1), tone: (k * 2) % 5 / 5 });
    }
  }
  // 4) 실개천변 바위 · 화분 안 바닥 자연석
  {
    const st = WATER.stream;
    let i = 0;
    for (let k = 0; k < st.length - 1; k++) {
      const a = st[k], b = st[k + 1];
      for (const side of [-1, 1]) {
        const u = (a[0] + b[0]) / 2, v = (a[1] + b[1]) / 2;
        const du = b[0] - a[0], dv = b[1] - a[1];
        const l = Math.hypot(du, dv) || 1;
        const nx = -dv / l, nz = du / l;
        for (let j = 0; j < 2; j++) {
          const w = bowlWorld(u + nx * side * (0.78 + j * 0.42), v + nz * side * (0.78 + j * 0.42));
          const sc = 0.30 + ((i * 7) % 4) * 0.08;
          rocks.push({ kind: 'stream', x: tgR2(w[0]), z: tgR2(w[1]), y: tgR3(WATER.y - 0.1 + sc * 0.18), sx: tgR3(sc * 1.1), sy: tgR3(sc * 0.62), sz: tgR3(sc), ry: tgR3(i * 1.3), tone: (i * 3) % 5 / 5 });
          i++;
        }
      }
    }
    // 화분 안 북서쪽 바닥 자연석 (대나무숲 아래)
    const inner = [[-8.6, -3.4], [-9.0, -5.2], [-6.0, -5.4], [-4.8, -1.4], [-7.4, 3.4], [-4.6, 4.6], [0.6, -5.6], [5.8, -4.4], [1.0, 4.8], [6.0, 3.4]];
    inner.forEach((uv, k) => {
      const w = bowlWorld(uv[0], uv[1]);
      const sc = 0.34 + ((k * 5) % 4) * 0.07;
      rocks.push({ kind: 'floor', x: tgR2(w[0]), z: tgR2(w[1]), y: tgR3(BOWL.floorY + sc * 0.22), sx: tgR3(sc * 1.2), sy: tgR3(sc * 0.78), sz: tgR3(sc), ry: tgR3(k * 1.9), tone: (k * 3) % 5 / 5 });
    });
  }
  // 5) 길가·대나무숲 자연석(화분 밖, 지반 착지)
  {
    const rimRocks = [[-68.6, -60.4], [-59.2, -65.2], [-50.8, -62.2], [-45.4, -57.4], [-73.6, -51.4], [-77.4, -52.4], [-65.2, -47.2], [-44.6, -46.4], [-76.2, -58.4], [-53.4, -46.2], [-41.2, -51.0], [-33.4, -41.0]];
    rimRocks.forEach((p, k) => {
      if (!inLawn(p[0], p[1])) return;
      const sc = 0.42 + ((k * 7) % 5) * 0.07;
      rocks.push({ kind: 'outer', x: p[0], z: p[1], y: tgR3(ground + sc * 0.22), sx: tgR3(sc * 1.25), sy: tgR3(sc * 0.8), sz: tgR3(sc), ry: tgR3(k * 1.7), tone: (k * 3) % 5 / 5 });
    });
  }

  // ── 디딤돌 (연못 단면) ─────────────────────────────────────────────────────
  const stepping = [];
  {
    const S = WATER.stepping;
    for (let k = 0; k < S.n; k++) {
      const t = k / (S.n - 1);
      const u = S.from[0] + (S.to[0] - S.from[0]) * t + (k % 2 ? 0.22 : -0.22) * Math.sin(t * Math.PI);
      const v = S.from[1] + (S.to[1] - S.from[1]) * t;
      const w = bowlWorld(u, v);
      stepping.push({ x: tgR2(w[0]), z: tgR2(w[1]), y: S.y, r: tgR3(S.r * (0.88 + ((k * 3) % 4) * 0.07)), ry: tgR3(k * 1.4) });
    }
  }
  // ── 징검다리 (오솔길 위) ────────────────────────────────────────────────────
  const flagstones = [];
  {
    const put = (pts, y, every, surface) => {
      let acc = every * 0.5;
      for (let i = 1; i < pts.length; i++) {
        const ax = pts[i - 1][0], az = pts[i - 1][1], bx = pts[i][0], bz = pts[i][1];
        const d = Math.hypot(bx - ax, bz - az);
        acc += d;
        while (acc >= every) {
          acc -= every;
          const t = 1 - acc / d;
          flagstones.push({ x: tgR3(ax + (bx - ax) * t), z: tgR3(az + (bz - az) * t), y: tgR3(y), r: tgR3(0.33 + ((flagstones.length * 7) % 4) * 0.035), ry: tgR3(flagstones.length * 1.3), surface });
        }
      }
    };
    for (const p of paths) put(p.pts, (p.floor ? BOWL.floorY : ground) + 0.052, p.id === 'pondSpur' ? 0.7 : 1.15, p.id);
  }

  // ── 고사리 (화분 안 바위 주변·연못가) · 수생식물 ─────────────────────────────
  const ferns = [];
  {
    const spots = [[-8.2, 4.2], [-9.2, 1.2], [-7.4, -4.8], [-3.2, -5.6], [1.6, -5.4], [5.4, -4.0], [6.8, 2.6], [4.2, 4.4], [0.6, 5.6], [-5.4, 5.4], [-9.6, 5.2], [2.2, -0.4], [6.0, -3.0], [-0.6, 4.4]];
    for (const uv of spots) {
      const w = bowlWorld(uv[0], uv[1]);
      if (bowlEllipseVal(w[0], w[1]) > 0.88) continue;
      ferns.push({ x: tgR2(w[0]), z: tgR2(w[1]), y: tgR3(BOWL.floorY), scale: tgR3(0.55 + ((ferns.length * 5) % 4) * 0.1), rotY: tgR3(ferns.length * 1.7) });
    }
  }
  const aquatics = [];
  {
    const P = WATER.pond;
    const rnd = tgwRand32(7701);
    for (let k = 0; k < 18; k++) {
      const a = rnd() * Math.PI * 2, rr = Math.sqrt(rnd()) * 0.72;
      const u = P.u + Math.cos(a) * P.ru * rr, v = P.v + Math.sin(a) * P.rv * rr;
      // 디딤돌 선 회피
      if (Math.abs(u - (-1.8)) < 0.9) continue;
      const w = bowlWorld(u, v);
      aquatics.push({ kind: k % 4 === 0 ? 'lotus' : 'lily', x: tgR2(w[0]), z: tgR2(w[1]), y: tgR3(P.y + 0.012 + (k % 3) * 0.002), s: tgR3(0.26 + rnd() * 0.22) });
    }
    // 물가 부들·창포 잎
    for (let k = 0; k < 14; k++) {
      const a = 0.6 + (k / 14) * 5.2;
      const rr = 0.9 + rnd() * 0.08;
      const u = P.u + Math.cos(a) * P.ru * rr, v = P.v + Math.sin(a) * P.rv * rr;
      const w = bowlWorld(u, v);
      aquatics.push({ kind: 'blade', x: tgR2(w[0]), z: tgR2(w[1]), y: tgR3(BOWL.floorY), h: tgR3(0.8 + rnd() * 0.6), s: tgR3(0.55 + rnd() * 0.4) });
    }
  }

  // ── 집계 ────────────────────────────────────────────────────────────────────
  const culmTotal = bamboo.reduce((a, b) => a + b.culms.length, 0);
  const layout = {
    id: 'timeGardenWest',
    label: '시간의 정원 서측 확장 정원(대나무 계곡)',
    bowl: {
      center: BOWL.center.slice(), rot: BOWL.rot, a: BOWL.a, b: BOWL.b, wallT: BOWL.wallT,
      rimY: BOWL.rimY, floorY: BOWL.floorY, depth: BOWL.depth, copingTop: BOWL.copingTop,
      area_m2: tgR2(Math.PI * BOWL.a * BOWL.b), holeCorners: tgwHoleCorners(),
    },
    stairs: {
      id: 'tgwWestStairs', width: BOWL.stair.width, halfW: BOWL.stair.halfW,
      steps: BOWL.stair.steps, riser: tgR3(BOWL.stair.riser), tread: BOWL.stair.tread, run: BOWL.stair.run,
      topY: BOWL.stair.topY, bottomY: BOWL.floorY,
      // 월드 변환을 위한 로컬 축 정보
      local: { topLandingU0: BOWL.stair.topLandingU0, topU0: BOWL.stair.topU0, endU: BOWL.stair.endU, bottomPadLen: BOWL.stair.bottomPadLen },
      top: bowlWorld(BOWL.stair.topU0, 0).map(tgR2), topLandingCenter: bowlWorld((BOWL.stair.topLandingU0 + BOWL.stair.topU0) / 2, 0).map(tgR2),
      bottom: bowlWorld(BOWL.stair.endU, 0).map(tgR2),
      dir: [tgR3(BOWL.cos), tgR3(BOWL.sin)],   // 하강 방향(로컬 +u → 월드)
    },
    water: {
      pond: Object.assign({}, WATER.pond, { center: bowlWorld(WATER.pond.u, WATER.pond.v).map(tgR2) }),
      splash: Object.assign({}, WATER.splash, { center: bowlWorld(WATER.splash.u, WATER.splash.v).map(tgR2) }),
      stream: WATER.stream.map((uv, i) => ({ u: uv[0], v: uv[1], x: tgR2(bowlWorld(uv[0], uv[1])[0]), z: tgR2(bowlWorld(uv[0], uv[1])[1]), y: tgR3(WATER.y) })),
      streamHalfW: WATER.streamHalfW,
      waterfall: Object.assign({}, WATER.waterfall, { center: bowlWorld(WATER.waterfall.u, WATER.waterfall.v).map(tgR2) }),
      cliff: Object.assign({}, WATER.cliff),
      bridge: Object.assign({}, WATER.bridge, { center: bowlWorld(WATER.bridge.u, WATER.bridge.v).map(tgR2) }),
      stepping: WATER.stepping,
    },
    boardwalk: {
      y: DECK_Y, halfW: DECK_HW,
      balcony: balcony.map((p) => [tgR3(p[0]), tgR3(p[1])]),
      returnArc: returnArc.map((p) => [tgR3(p[0]), tgR3(p[1])]),
      westSpan: westSpan.map((p) => [tgR3(p[0]), tgR3(p[1])]),
      overlook,
      length: tgR2(curveLength(balcony) + curveLength(returnArc) + curveLength(westSpan)),
    },
    paths: paths.map((p) => ({ id: p.id, label: p.label, width: p.width, surface: p.surface, floor: p.floor, length: p.length, pts: p.pts.map((q) => [tgR3(q[0]), tgR3(q[1])]) })),
    lanterns: LANTERNS_WORLD.map((l) => Object.assign({}, l, { y: tgR3(ground) })),
    benches: BENCHES_WORLD.map((b) => Object.assign({}, b, { y: tgR3(ground) })),
    bamboo, bambooCanopy, rocks, stepping, flagstones, ferns, aquatics,
    counts: {
      bambooClusters: bamboo.length, bambooCulms: culmTotal, bambooCards: bambooCanopy.length,
      rocks: rocks.length, lanterns: LANTERNS_WORLD.length, benches: BENCHES_WORLD.length,
      ferns: ferns.length, aquatics: aquatics.length, steppingStones: stepping.length, flagstones: flagstones.length,
      paths: paths.length, pathLength: tgR2(paths.reduce((a, p) => a + p.length, 0)),
      boardwalkLength: tgR2(curveLength(balcony) + curveLength(returnArc) + curveLength(westSpan)),
    },
  };
  return layout;
}

// ── 확장 정원이 들어가는 빈 삼각형 잔디 구역 경계(월드) — 기존 산책로/시설 안쪽 ─────────
//  mainSpine(남서) · riverLoop(북) · 시간의 정원 둘레(timeRing, 동) 사이. 안쪽으로 1.8 m 물러선 폴리곤.
const LAWN_POLY = [
  [-80.5, -25.2], [-78.6, -20.6], [-72.9, -15.0], [-62.8, -10.8], [-52.3, -7.5], [-41.8, -5.9], [-31.3, -4.5],
  [-26.2, -3.2], [-23.2, -1.6], [-20.2, 1.8], [-19.6, -1.2], [4.6, -35.6], [6.6, -34.2], [8.2, -39.2],
  [11.8, -41.2], [8.2, -42.9], [-1.6, -49.0], [-15.2, -57.3], [-29.6, -69.0], [-34.4, -72.6],
  [-42.2, -76.6], [-48.0, -72.9], [-54.6, -74.4], [-62.6, -78.6], [-74.6, -86.0], [-80.6, -96.0],
  [-80.6, -70.0], [-80.4, -25.8],
];
// 카페테리아 나루 · 원형공간 4개 (침범 금지 원: [x,z,r])
const CIRC_NOGO = (() => {
  const out = [[-57.0, -91.5, 17.5]];
  const cs = ANCHORS.island.circularSpaces.items;
  for (const c of cs) out.push([c.center[0], c.center[1], c.radius + 2.4]);
  return out;
})();

export { BOWL, WATER, LAWN_POLY, CIRC_NOGO, bowlWorld, bowlUV, bowlEllipseVal, inBowlHole, tgwHoleCorners, DECK_Y, DECK_HW };

// 걷기(1인칭) 표면 질의용 — 레이아웃 L 없이도 계산되는 고정 형상 (walkSurface.js 가 사용)
let _tgwWalk = null;
export function buildTgwWalkData() {
  if (_tgwWalk) return _tgwWalk;
  const balcony = sampleCurve(BOARDWALK_CTRL.balcony, 1.0);
  const returnArc = sampleCurve(BOARDWALK_CTRL.returnArc, 1.0);
  const westSpan = sampleCurve(BOARDWALK_CTRL.westSpan, 1.0);
  const ovEnd = westSpan[westSpan.length - 1], ovPrev = westSpan[westSpan.length - 2];
  const ovRot = Math.atan2(ovEnd[1] - ovPrev[1], ovEnd[0] - ovPrev[0]);
  const S = BOWL.stair;
  const stepping = [];
  {
    const SS = WATER.stepping;
    for (let k = 0; k < SS.n; k++) {
      const t = k / (SS.n - 1);
      const u = SS.from[0] + (SS.to[0] - SS.from[0]) * t + (k % 2 ? 0.22 : -0.22) * Math.sin(t * Math.PI);
      const v = SS.from[1] + (SS.to[1] - SS.from[1]) * t;
      const w = bowlWorld(u, v);
      stepping.push({ x: tgR2(w[0]), z: tgR2(w[1]), y: SS.y, r: tgR3(SS.r * (0.88 + ((k * 3) % 4) * 0.07)) });
    }
  }
  _tgwWalk = {
    bowl: { center: BOWL.center.slice(), a: BOWL.a, b: BOWL.b, wallT: BOWL.wallT, rimY: BOWL.rimY, floorY: BOWL.floorY, cos: BOWL.cos, sin: BOWL.sin },
    deckY: DECK_Y, deckHalfW: DECK_HW,
    boardwalk: [balcony, returnArc, westSpan],
    node: { x: BOARDWALK_CTRL.balcony[BOARDWALK_CTRL.balcony.length - 1][0], z: BOARDWALK_CTRL.balcony[BOARDWALK_CTRL.balcony.length - 1][1], r: 1.76 },
    overlook: { x: ovEnd[0], z: ovEnd[1], rot: ovRot, len: 4.4, wid: 3.6 },
    stairs: { topLandingU0: S.topLandingU0, topU0: S.topU0, endU: S.endU, bottomPadLen: S.bottomPadLen, steps: S.steps, tread: S.tread, run: S.run, riser: S.riser, topY: S.topY, width: S.width, halfW: S.halfW },
    pond: { u: WATER.pond.u, v: WATER.pond.v, ru: WATER.pond.ru, rv: WATER.pond.rv, y: WATER.pond.y },
    splash: { u: WATER.splash.u, v: WATER.splash.v, r: WATER.splash.r, y: WATER.splash.y },
    stream: WATER.stream.map((p) => [p[0], p[1]]),
    streamHalfW: WATER.streamHalfW,
    bridge: { center: bowlWorld(WATER.bridge.u, WATER.bridge.v), rot: WATER.bridge.dirDeg * Math.PI / 180, len: WATER.bridge.length, wid: WATER.bridge.width, deckY: WATER.bridge.deckY },
    stepping,
  };
  return _tgwWalk;
}

// 검증 요약 (verify_stage4_experience.py · __SY_TGW)
export function buildTimeGardenWestSummary(layout) {
  if (!layout) return null;
  const c = layout.counts;
  return {
    ready: true, id: layout.id, label: layout.label,
    bowl: { center: layout.bowl.center, rot: layout.bowl.rot, a: layout.bowl.a, b: layout.bowl.b, depth: layout.bowl.depth, rimY: layout.bowl.rimY, floorY: layout.bowl.floorY, area_m2: layout.bowl.area_m2, holePts: layout.bowl.holeCorners.length },
    stairs: { id: layout.stairs.id, steps: layout.stairs.steps, riser: layout.stairs.riser, tread: layout.stairs.tread, run: layout.stairs.run, topY: layout.stairs.topY, bottomY: layout.stairs.bottomY, width: layout.stairs.width, top: layout.stairs.top, bottom: layout.stairs.bottom },
    water: { pond: { center: layout.water.pond.center, ru: layout.water.pond.ru, rv: layout.water.pond.rv, y: layout.water.pond.y }, waterfall: { center: layout.water.waterfall.center, topY: layout.water.waterfall.topY, bottomY: layout.water.waterfall.bottomY, width: layout.water.waterfall.width }, streamLengthM: tgR2(curveLength(layout.water.stream.map((p) => [p.x, p.z]))), bridge: layout.water.bridge, stepping: layout.stairs ? layout.water.stepping : null },
    boardwalk: { y: layout.boardwalk.y, halfW: layout.boardwalk.halfW, length: layout.boardwalk.length, overlook: layout.boardwalk.overlook, balconyPts: layout.boardwalk.balcony.length, returnArcPts: layout.boardwalk.returnArc.length, westSpanPts: layout.boardwalk.westSpan.length },
    paths: layout.paths.map((p) => ({ id: p.id, width: p.width, length: p.length, floor: p.floor })),
    counts: c,
  };
}
