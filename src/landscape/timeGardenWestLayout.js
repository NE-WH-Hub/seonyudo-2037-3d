// 선유도 v2 — 5단계(2027-01-01 스케치 19782 정정): 「시간의 정원 서측 확장」 통합 지하 정원(timeGardenWest) 형상·배치 단일 정의
//  · 사용자 정정: "그리고 이부분 요청한내용은 모두지하로 연결되게 만들어달라는거다. 대나무길은 일부만 만들어줘."
//  · 노란 삼각형 영역 전체(약 4,600 m²)를 시간의 정원과 같은 깊이 y 9.20(4.60 m 절토)으로 굴착한 통합 지하 정원.
//    - 시간의 정원 서벽(v0 · u −6.2 … +6.2 · 폭 12.4 m)을 전면 개방 → 둘레 산책로(timeRing) 아래 통로(portal) →
//      서측 확장 지하 바닥 9.20 이 계단·단차 0 으로 직결.
//    - 외곽: 노출 콘크리트 옹벽(9.20 → 13.84 · 두께 0.45) + 코핑 + 지상 추락방지 난간(1.05 m). 기존 산책로 ≥ 0.85 m 이격(침범 0).
//    - 서측 가장자리 하강 계단(30단 · 단높이 0.15333 m · 디딤판 0.32 m · 폭 3.0 m · 양측 난간) 13.80 → 9.20.
//    - 대나무길(대나무숲)은 남서쪽 한 구역에만 아담하게: 클러스터 34(줄기 약 100~130대).
//    - 작은 폭포(서벽 13.80 → 9.50 · 낙차 4.30 m) · 계단식 실개천 · 연못 · 디딤돌 · 작은 목교 · 석등 4 · 목재 평상 3 · 고사리·이끼 바위.
//    - 시간의 정원 가로 육교 연장부(곡선 전망 발코니/보드워크 13.90 · 전망대)는 지하 정원 위를 가로질러 유지.
//  · 순수 JS(Three 의존 0) — 검증 스크립트(quickjs)가 그대로 실행한다.

import { yFromEL, DESIGN_EL } from '../config/datum.js';
import { pointInPolygon } from '../terrain/heightQuery.js';
import { TG_SHAPE, tgWorld, tgUV } from '../terrain/timeGardenShape.js';
import { WEST_PIT, PIT_POLY, PIT_AREA, PIT_CONN_A, PIT_CONN_B, PIT_CONN_MOUTH_A, PIT_CONN_MOUTH_B, inWestPit, distToPitEdge, pitWallEdges } from '../terrain/westGardenShape.js';

const twR2 = (v) => +v.toFixed(2);
const twR3 = (v) => +v.toFixed(3);

const GROUND = yFromEL(DESIGN_EL.parkTop);   // 13.80
const FLOOR = WEST_PIT.floorY;               // 9.20
const DECK_Y = 13.90;                        // 시간의 정원 육교·둘레 산책로 상면과 동일
const DECK_HW = 1.30;                        // 발코니·보드워크 폭 2.6 m

// ── 1) 서측 하강 계단 (지상 13.80 → 지하 9.20 · 동쪽(+x) 방향 하강) ─────────────────
const STAIR = Object.freeze({
  axis: 'x', topX: -78.5, z0: -49.5, z1: -46.5, width: 3.0, halfW: 1.5,
  topY: GROUND, bottomY: FLOOR, steps: 30, tread: 0.32, run: 9.60,
  riser: (GROUND - FLOOR) / 30,              // 0.153333…
  bottomX: -78.5 + 9.60,                     // −68.90
  bottomPadLen: 1.4,
  topLanding: { x0: -80.5, x1: -78.5, y: GROUND + 0.02 },
});

// ── 2) 위층 육교 연장부 — 곡선 전망 발코니 · 보드워크 · 전망대 (v4.0 형상 유지 · 지금은 지하 정원 위를 가로지른다) ──
const BOARDWALK_CTRL = {
  balcony: [
    [-2.83, -22.28], [-5.5, -25.9], [-9.2, -29.6], [-13.4, -35.0], [-17.8, -38.2], [-21.0, -38.8],
  ],
  returnArc: [
    [-21.0, -38.8], [-25.0, -39.2], [-26.4, -35.0], [-25.2, -28.5], [-22.6, -24.0], [-22.4, -18.0],
    [-22.6, -11.5], [-19.8, -5.5], [-16.42, -1.35],
  ],
  westSpan: [
    [-21.0, -38.8], [-27.0, -39.6], [-34.0, -39.6], [-41.0, -39.3], [-46.6, -38.9], [-49.9, -38.2],
  ],
};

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
function pointInEllipse(x, z, e) {
  const dx = x - e.x, dz = z - e.z;
  const c = Math.cos(e.rot || 0), s = Math.sin(e.rot || 0);
  const u = dx * c + dz * s, v = -dx * s + dz * c;
  return (u / e.rx) * (u / e.rx) + (v / e.rz) * (v / e.rz) <= 1;
}

// ── 3) 수경(폭포 · 계단식 실개천 · 연못 · 디딤돌 · 목교) — 월드 좌표 ───────────────────
const WATER = Object.freeze({
  pond: { x: -61.0, z: -58.0, rx: 9.6, rz: 6.4, rot: 0.45, y: 9.48 },
  splash: { x: -74.9, z: -64.0, r: 2.1, y: 9.50 },
  // 계단식 실개천: 폭포 물웅덩이 동쪽 → 연못 서쪽 끝 (수면 높이 9.50 → 9.48 두 단)
  stream: [
    { x: -72.9, z: -64.0, y: 9.50 }, { x: -72.2, z: -63.8, y: 9.50 }, { x: -71.4, z: -63.5, y: 9.50 },
    { x: -70.6, z: -63.1, y: 9.48 }, { x: -69.9, z: -62.7, y: 9.48 }, { x: -69.2, z: -62.3, y: 9.48 },
  ],
  streamHalfW: 0.75,
  // 작은 폭포: 서벽 안쪽 면에서 13.80 → 9.50 로 낙하 (낙차 4.30 m)
  waterfall: { x: -77.15, z: -64.0, topY: GROUND, bottomY: 9.50, width: 2.6, faceX: -77.62 },
  // 작은 목교: 실개천을 건너 폭포 앞 노크로 가는 자리
  bridge: { x: -71.45, z: -63.45, rot: 1.929, length: 3.2, width: 1.6, deckY: 9.63 },
  // 디딤돌: 연못 북동 → 남서 횡단 11개
  stepping: { from: [-59.4, -66.4], to: [-62.3, -50.2], n: 11, r: 0.44, y: 9.55 },
});

// ── 4) 지하 정원 바닥 오솔길 (판석·마사토 리본 · 월드) ─────────────────────────────────
const TGW_PATH_CTRL = [
  // ① 통로 입구(시간의 정원) → 계단 하단까지 — 지하 정원 남쪽 주 동선
  { id: 'entry', label: '진입 오솔길 (통로 → 서측 계단)', width: 2.4,
    ctrl: [[-8.6, -15.4], [-15.0, -19.6], [-24.0, -25.6], [-34.0, -31.6], [-44.0, -37.6], [-53.0, -43.5], [-62.0, -47.4], [-67.6, -48.0]] },
  // ② 대나무길 — 남서 대나무숲 한 구역을 가로지른다
  { id: 'bambooWalk', label: '대나무길 (남서 대나무숲)', width: 1.9,
    ctrl: [[-34.0, -31.6], [-43.0, -33.4], [-52.0, -30.6], [-61.0, -28.4], [-70.0, -27.4], [-74.0, -28.6]] },
  // ③ 연못 둘레길 — 계단 하단 → 연못 동쪽·북쪽 → 목교 남단
  { id: 'pondLoop', label: '연못 둘레 오솔길', width: 2.0,
    ctrl: [[-53.0, -43.5], [-48.4, -48.8], [-47.6, -55.5], [-50.2, -62.5], [-55.4, -66.8], [-62.4, -69.4], [-68.4, -67.6], [-70.8, -65.1]] },
  // ④ 폭포 앞 노크 — 목교를 건너 폭포·물웅덩이를 바라보는 자리
  { id: 'fallNook', label: '폭포 앞 오솔길', width: 1.7,
    ctrl: [[-73.0, -61.8], [-74.4, -60.6], [-75.2, -58.8]] },
];

// ── 5) 대나무숲 구역(남서 한 곳만) · 석등 4 · 목재 평상 3 ─────────────────────────────
const BAMBOO_ZONE = Object.freeze({ x: -64.0, z: -30.0, rx: 13.4, rz: 8.2, rot: -0.22, target: 34 });
const LANTERNS_WORLD = [
  { id: 'tgwLanternStair', x: -65.8, z: -45.5, rotY: 0.3 },
  { id: 'tgwLanternEntry', x: -33.0, z: -28.6, rotY: 1.1 },
  { id: 'tgwLanternPond', x: -50.6, z: -59.4, rotY: 0.6 },
  { id: 'tgwLanternBamboo', x: -56.6, z: -30.6, rotY: 2.0 },
];
const BENCHES_WORLD = [
  { id: 'tgwBenchPond', x: -55.6, z: -46.4, rotY: 0.65, len: 2.1, depth: 0.62, h: 0.46 },
  { id: 'tgwBenchBamboo', x: -64.2, z: -36.6, rotY: 0.45, len: 2.0, depth: 0.60, h: 0.44 },
  { id: 'tgwBenchEntry', x: -20.6, z: -27.6, rotY: 0.75, len: 1.9, depth: 0.58, h: 0.44 },
];

// ── 6) 포털(시간의 정원 둘레 산책로 아래 통로) — 시간의 정원 로컬 좌표 ────────────────────
const TG_ROT = TG_SHAPE.rot;
const PORTAL = Object.freeze({
  // 천장 슬래브(둘레 산책로 하부 13.45 아래): local u −6.65…+6.65 · v −24.05…−21.35
  ceil: { u: 0, v: -22.7, lenU: 13.3, lenV: 2.7, topY: WEST_PIT.portal.ceilTopY, thick: WEST_PIT.portal.ceilThick },
  // 입구 상인방(린텔): local v −25.05…−24.45 · y 12.75…13.44
  lintel: { u: 0, v: -24.75, lenU: 13.3, lenV: 0.6, y0: WEST_PIT.portal.lintelBotY, y1: WEST_PIT.portal.ceilTopY },
});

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

function _waterBlockers() {
  const stepping = [];
  {
    const S = WATER.stepping;
    for (let k = 0; k < S.n; k++) {
      const t = k / (S.n - 1);
      const x = S.from[0] + (S.to[0] - S.from[0]) * t + (k % 2 ? 0.20 : -0.20) * Math.sin(t * Math.PI);
      const z = S.from[1] + (S.to[1] - S.from[1]) * t;
      stepping.push({ x: twR2(x), z: twR2(z), y: S.y, r: twR3(S.r * (0.86 + ((k * 3) % 4) * 0.08)), ry: twR3(k * 1.4) });
    }
  }
  return stepping;
}

// ── 통합 레이아웃 (기존 조경 레이아웃 L 을 받아 침범 0 검사) ─────────────────────────────
export function buildTimeGardenWestLayout(L) {
  const rand = tgwRand32(20370102);

  const edges = pitWallEdges();
  // 계단이 통과하는 서벽(edge 29→0)은 계단 폭만큼 끊어 옹벽을 세운다
  const wallEdges = [];
  for (const e of edges) {
    if (e.kind === 'open') { wallEdges.push({ id: 'open', a: e.a, b: e.b, kind: 'open', len: e.len, ry: e.ry, nx: e.nx, nz: e.nz }); continue; }
    // 서벽(거의 남-북 방향 · z 범위가 계단 밴드를 가로지름)은 계단 폭만큼 끊어 옹벽을 세운다
    const crossesStair = Math.min(e.a[1], e.b[1]) < STAIR.z0 && Math.max(e.a[1], e.b[1]) > STAIR.z1 && Math.abs(e.b[1] - e.a[1]) > Math.abs(e.b[0] - e.a[0]);
    if (crossesStair) {
      const cut = (zc) => {
        const t = (zc - e.a[1]) / (e.b[1] - e.a[1]);
        return [twR3(e.a[0] + (e.b[0] - e.a[0]) * t), zc];
      };
      const pA = e.a[1] < e.b[1] ? cut(STAIR.z0) : cut(STAIR.z1);
      const pB = e.a[1] < e.b[1] ? cut(STAIR.z1) : cut(STAIR.z0);
      const seg = (p, q) => {
        const dx = q[0] - p[0], dz = q[1] - p[1], len = Math.hypot(dx, dz);
        return { a: p, b: q, len: twR3(len), ry: twR3(Math.atan2(-dz, dx)), nx: e.nx, nz: e.nz, kind: 'wall' };
      };
      wallEdges.push(Object.assign(seg(e.a, pA), { id: 'w' + wallEdges.length }));
      wallEdges.push(Object.assign(seg(pB, e.b), { id: 'w' + wallEdges.length }));
    } else {
      wallEdges.push(Object.assign({}, e, { id: 'w' + wallEdges.length }));
    }
  }

  // ── 위층 보드워크 표본 ─────────────────────────────────────────────────────
  const balcony = sampleCurve(BOARDWALK_CTRL.balcony, 0.75);
  const returnArc = sampleCurve(BOARDWALK_CTRL.returnArc, 0.75);
  const westSpan = sampleCurve(BOARDWALK_CTRL.westSpan, 0.75);
  const ovEnd = westSpan[westSpan.length - 1], ovPrev = westSpan[westSpan.length - 2];
  const ovDir = Math.atan2(ovEnd[1] - ovPrev[1], ovEnd[0] - ovPrev[0]);
  const overlook = { x: twR2(ovEnd[0]), z: twR2(ovEnd[1]), rot: +ovDir.toFixed(4), len: 4.4, wid: 3.6, y: DECK_Y };
  const boardwalkPts = [balcony, returnArc, westSpan];

  // ── 오솔길 표본 ────────────────────────────────────────────────────────────
  const paths = [];
  for (const p of TGW_PATH_CTRL) {
    const pts = sampleCurve(p.ctrl, 0.8);
    paths.push({ id: p.id, label: p.label, width: p.width, surface: 'clay', pts, length: twR2(curveLength(pts)) });
  }
  function pathClear(x, z) {
    let m = Infinity;
    for (const p of paths) { const d = distToPolyline2(x, z, p.pts) - p.width * 0.5; if (d < m) m = d; }
    return m;
  }
  function deckClear(x, z) {
    let m = Infinity;
    for (const c of boardwalkPts) { const d = distToPolyline2(x, z, c) - DECK_HW; if (d < m) m = d; }
    return m;
  }
  function waterClear(x, z) {
    const dx = x - WATER.pond.x, dz = z - WATER.pond.z, co = Math.cos(WATER.pond.rot), si = Math.sin(WATER.pond.rot);
    const lu = dx * co + dz * si, lv = -dx * si + dz * co;
    const r = Math.sqrt((lu / WATER.pond.rx) * (lu / WATER.pond.rx) + (lv / WATER.pond.rz) * (lv / WATER.pond.rz));
    let m = (r - 1) * Math.min(WATER.pond.rx, WATER.pond.rz);
    m = Math.min(m, Math.hypot(x - WATER.splash.x, z - WATER.splash.z) - WATER.splash.r);
    const sp = WATER.stream.map((p) => [p.x, p.z]);
    m = Math.min(m, distToPolyline2(x, z, sp) - WATER.streamHalfW);
    return m;
  }
  const edgeClear = (x, z) => distToPitEdge(x, z);

  // ── 대나무길 (남서 한 구역 · 클러스터 34) ─────────────────────────────────────
  const bamboo = [];
  {
    const Z = BAMBOO_ZONE;
    const cand = [];
    for (let x = Z.x - Z.rx; x <= Z.x + Z.rx; x += 1.6) {
      for (let z = Z.z - Z.rz; z <= Z.z + Z.rz; z += 1.6) {
        const jx = x + (rand() - 0.5) * 1.0, jz = z + (rand() - 0.5) * 1.0;
        if (!pointInEllipse(jx, jz, Z)) continue;
        if (!inWestPit(jx, jz) || edgeClear(jx, jz) < 1.6) continue;
        if (pathClear(jx, jz) < 0.8) continue;
        if (deckClear(jx, jz) < 1.0) continue;
        if (waterClear(jx, jz) < 1.5) continue;
        cand.push([twR3(jx), twR3(jz)]);
      }
    }
    for (let i = cand.length - 1; i > 0; i--) { const k = Math.floor(rand() * (i + 1)); const tmp = cand[i]; cand[i] = cand[k]; cand[k] = tmp; }
    for (const c of cand) {
      if (bamboo.length >= Z.target) break;
      let ok = true;
      for (const l of LANTERNS_WORLD) if (Math.hypot(c[0] - l.x, c[1] - l.z) < 1.8) { ok = false; break; }
      for (const b of BENCHES_WORLD) if (Math.hypot(c[0] - b.x, c[1] - b.z) < 1.9) { ok = false; break; }
      if (!ok) continue;
      for (const b of bamboo) if (Math.hypot(c[0] - b.x, c[1] - b.z) < 1.55) { ok = false; break; }
      if (!ok) continue;
      const nCulms = 3 + Math.floor(rand() * 2);           // 3~4대
      const culms = [];
      for (let k = 0; k < nCulms; k++) {
        const a = rand() * Math.PI * 2;
        const rad = k === 0 ? 0 : 0.24 + rand() * 0.42;
        const cx = c[0] + Math.cos(a) * rad, cz = c[1] + Math.sin(a) * rad;
        const h = 5.4 + rand() * 2.6 - (k === 0 ? 0 : 0.6);
        culms.push({ x: twR2(cx), z: twR2(cz), h: twR3(h), r: twR3(0.062 + rand() * 0.038), leanX: twR3((rand() - 0.5) * 0.16), leanZ: twR3((rand() - 0.5) * 0.16), rotY: twR3(rand() * Math.PI * 2), tone: twR3(rand()) });
      }
      bamboo.push({ id: `tgwBamboo_${bamboo.length}`, x: c[0], z: c[1], baseY: FLOOR, culms, cards: 4 + Math.floor(rand() * 2) });
    }
  }
  const bambooCanopy = [];
  for (const b of bamboo) {
    for (let k = 0; k < b.cards; k++) {
      const a = (k / b.cards) * Math.PI * 2 + (b.x + b.z) * 0.37;
      bambooCanopy.push({
        x: twR2(b.x + Math.cos(a) * (0.15 + 0.12 * k)), z: twR2(b.z + Math.sin(a) * (0.15 + 0.12 * k)),
        y: twR3(FLOOR + 3.4 + ((k * 0.83 + b.x * 0.11) % 1) * 3.2),
        rotY: twR3(a), tilt: twR3((((k * 37) % 10) / 10 - 0.5) * 0.5),
        w: twR3(2.4 + ((k * 13) % 7) * 0.16), h: twR3(1.45 + ((k * 7) % 5) * 0.10), tone: twR3((b.x * 0.31 + k * 0.21) % 1),
      });
    }
  }

  // ── 바위: 옹벽 발치 · 폭포 절벽 · 연못가 · 실개천 · 물웅덩이 · 바닥 이끼돌 ──────────────
  const rocks = [];
  {
    // 1) 옹벽 발치(안쪽) — 3.2 m 간격
    for (const e of wallEdges) {
      if (e.kind === 'open') continue;
      const n = Math.max(1, Math.round(e.len / 3.4));
      for (let k = 0; k < n; k++) {
        const t = (k + 0.5) / n;
        const x = e.a[0] + (e.b[0] - e.a[0]) * t + e.nx * -0.95, z = e.a[1] + (e.b[1] - e.a[1]) * t + e.nz * -0.95;
        if (!inWestPit(x, z) || edgeClear(x, z) < 0.55) continue;
        if (pathClear(x, z) < 0.6) continue;
        if (waterClear(x, z) < 0.3) continue;
        if (Math.hypot(x - STAIR.topX - 5, z - (STAIR.z0 + STAIR.z1) / 2) < 7 && z > STAIR.z0 - 1.5 && z < STAIR.z1 + 1.5) continue;
        const sc = 0.40 + ((k * 7) % 5) * 0.07;
        rocks.push({ kind: 'floor', x: twR2(x), z: twR2(z), y: twR3(FLOOR + sc * 0.22), sx: twR3(sc * 1.2), sy: twR3(sc * 0.8), sz: twR3(sc), ry: twR3(k * 1.9 + e.a[0]), tone: ((k * 3) % 5) / 5 });
      }
    }
    // 2) 폭포 절벽 바위 — 서벽 폭포 양옆·아래 (4단 티어)
    {
      const F = WATER.waterfall;
      let i = 0;
      for (let tier = 0; tier < 4; tier++) {
        for (let dz = -2.2; dz <= 2.2 + 1e-6; dz += 0.74) {
          if (Math.abs(dz) < 1.3) continue;                       // 물줄기 자리 비움
          const x = F.x + 0.30 + tier * 0.30 + ((i * 13) % 5) * 0.05;
          const z = F.z + dz + ((i * 7) % 3 - 1) * 0.08;
          const sc = 0.42 + ((i * 5) % 5) * 0.07;
          rocks.push({ kind: 'cliff', x: twR2(x), z: twR2(z), y: twR3(Math.min(FLOOR + 0.34 + tier * 0.46, 13.0)), sx: twR3(sc * 1.0), sy: twR3(sc * 0.95), sz: twR3(sc * 1.15), ry: twR3(i * 2.3), tone: ((i * 3) % 7) / 7 });
          i++;
        }
      }
    }
    // 3) 연못 가장자리 바위 (실개천 합류부·디딤돌 양끝 비움)
    {
      const P = WATER.pond;
      let i = 0;
      for (let k = 0; k < 30; k++) {
        const th = (k / 30) * Math.PI * 2;
        const x = P.x + P.rx * 1.045 * Math.cos(th) * Math.cos(P.rot) - P.rz * 1.045 * Math.sin(th) * Math.sin(P.rot);
        const z = P.z + P.rx * 1.045 * Math.cos(th) * Math.sin(P.rot) + P.rz * 1.045 * Math.sin(th) * Math.cos(P.rot);
        if (Math.hypot(x - (-69.0), z - (-62.2)) < 2.2) continue;                       // 실개천 합류부
        if (Math.hypot(x - WATER.stepping.from[0], z - WATER.stepping.from[1]) < 1.6) continue;
        if (Math.hypot(x - WATER.stepping.to[0], z - WATER.stepping.to[1]) < 1.6) continue;
        if (pathClear(x, z) < 0.4) continue;
        const sc = 0.34 + ((k * 5) % 4) * 0.08;
        rocks.push({ kind: 'pond', x: twR2(x), z: twR2(z), y: twR3(P.y - 0.16 + sc * 0.2), sx: twR3(sc * 1.15), sy: twR3(sc * 0.7), sz: twR3(sc), ry: twR3(k * 1.9), tone: ((i * 3) % 5) / 5 });
        i++;
      }
    }
    // 4) 실개천 · 물웅덩이 가장자리
    {
      const st = WATER.stream;
      let i = 0;
      for (let k = 0; k < st.length - 1; k++) {
        const a = st[k], b = st[k + 1];
        const du = b.x - a.x, dv = b.z - a.z, l = Math.hypot(du, dv) || 1;
        const nx = -dv / l, nz = du / l;
        for (const side of [-1, 1]) {
          const x = (a.x + b.x) / 2 + nx * side * (WATER.streamHalfW + 0.30), z = (a.z + b.z) / 2 + nz * side * (WATER.streamHalfW + 0.30);
          if (Math.hypot(x - WATER.bridge.x, z - WATER.bridge.z) < 2.0) continue;
          const sc = 0.28 + ((i * 7) % 4) * 0.07;
          rocks.push({ kind: 'stream', x: twR2(x), z: twR2(z), y: twR3(WATER.stream[0].y - 0.14 + sc * 0.2), sx: twR3(sc * 1.1), sy: twR3(sc * 0.62), sz: twR3(sc), ry: twR3(i * 1.3), tone: ((i * 3) % 5) / 5 });
          i++;
        }
      }
      const S = WATER.splash;
      for (let k = 0; k < 12; k++) {
        const th = -1.15 + (k / 11) * 2.3;
        if (Math.abs(th) < 0.30) continue;                        // 실개천 출구 비움
        const x = S.x + Math.cos(th) * (S.r + 0.35), z = S.z + Math.sin(th) * (S.r + 0.35);
        if (x < WATER.waterfall.faceX + 0.2) continue;
        const sc = 0.30 + ((k * 3) % 3) * 0.07;
        rocks.push({ kind: 'pond', x: twR2(x), z: twR2(z), y: twR3(S.y - 0.14 + sc * 0.2), sx: twR3(sc * 1.1), sy: twR3(sc * 0.7), sz: twR3(sc), ry: twR3(k * 2.1), tone: ((k * 2) % 5) / 5 });
      }
    }
    // 5) 바닥 이끼돌 (산발 · 오솔길·대나무·물 피함)
    {
      const spots = [[-40.0, -44.5], [-44.5, -32.0], [-38.0, -27.0], [-58.5, -38.5], [-70.0, -35.0], [-74.5, -42.0], [-75.5, -52.5], [-72.5, -55.5], [-45.5, -62.5], [-63.0, -72.5], [-41.0, -55.5], [-28.5, -35.5], [-70.5, -72.5], [-58.0, -34.0]];
      spots.forEach((p, k) => {
        if (!inWestPit(p[0], p[1]) || edgeClear(p[0], p[1]) < 1.0) return;
        if (pathClear(p[0], p[1]) < 0.8 || waterClear(p[0], p[1]) < 0.6) return;
        for (const b of bamboo) if (Math.hypot(p[0] - b.x, p[1] - b.z) < 1.0) return;
        const sc = 0.32 + ((k * 5) % 4) * 0.07;
        rocks.push({ kind: 'floor', x: p[0], z: p[1], y: twR3(FLOOR + sc * 0.22), sx: twR3(sc * 1.2), sy: twR3(sc * 0.78), sz: twR3(sc), ry: twR3(k * 1.9), tone: ((k * 3) % 5) / 5 });
      });
    }
  }

  // ── 디딤돌(연못 단면) · 징검다리(오솔길 위) ────────────────────────────────────
  const stepping = _waterBlockers();
  const flagstones = [];
  {
    const put = (pts, every) => {
      let acc = every * 0.5;
      for (let i = 1; i < pts.length; i++) {
        const ax = pts[i - 1][0], az = pts[i - 1][1], bx = pts[i][0], bz = pts[i][1];
        const d = Math.hypot(bx - ax, bz - az);
        acc += d;
        while (acc >= every) {
          acc -= every;
          const t = 1 - acc / d;
          flagstones.push({ x: twR3(ax + (bx - ax) * t), z: twR3(az + (bz - az) * t), y: twR3(FLOOR + 0.025), r: twR3(0.33 + ((flagstones.length * 7) % 4) * 0.035), ry: twR3(flagstones.length * 1.3), surface: 'path' });
        }
      }
    };
    for (const p of paths) put(p.pts, 1.25);
  }

  // ── 고사리(옹벽 발치·바위 주변·대나무숲 밑) · 수생식물 ─────────────────────────────
  const ferns = [];
  {
    const rnd = tgwRand32(7702);
    let tries = 0;
    while (ferns.length < 26 && tries++ < 400) {
      const x = -77 + rnd() * 70, z = -73 + rnd() * 60;
      if (!inWestPit(x, z) || edgeClear(x, z) < 0.9) continue;
      if (pathClear(x, z) < 0.5 || waterClear(x, z) < 0.4) continue;
      if (Math.hypot(x - STAIR.topX - 5, z - (STAIR.z0 + STAIR.z1) / 2) < 6.5 && z > STAIR.z0 - 1.0 && z < STAIR.z1 + 1.0) continue;
      if (deckClear(x, z) < 0.2) continue;
      let ok = true;
      for (const f of ferns) if (Math.hypot(x - f.x, z - f.z) < 2.4) { ok = false; break; }
      if (!ok) continue;
      ferns.push({ x: twR2(x), z: twR2(z), y: twR3(FLOOR), scale: twR3(0.52 + rnd() * 0.42), rotY: twR3(rnd() * 6.28) });
    }
  }
  const aquatics = [];
  {
    const P = WATER.pond;
    const rnd = tgwRand32(7701);
    const co = Math.cos(P.rot), si = Math.sin(P.rot);
    for (let k = 0; k < 22; k++) {
      const a = rnd() * Math.PI * 2, rr = Math.sqrt(rnd()) * 0.74;
      const lu = Math.cos(a) * P.rx * rr, lv = Math.sin(a) * P.rz * rr;
      const x = P.x + lu * co - lv * si, z = P.z + lu * si + lv * co;
      // 디딤돌 선 회피
      if (distToPolyline2(x, z, [WATER.stepping.from, WATER.stepping.to]) < 1.1) continue;
      aquatics.push({ kind: k % 5 === 0 ? 'lotus' : 'lily', x: twR2(x), z: twR2(z), y: twR3(P.y + 0.012 + (k % 3) * 0.002), s: twR3(0.28 + rnd() * 0.22) });
    }
    for (let k = 0; k < 18; k++) {
      const a = 0.4 + (k / 18) * 5.5;
      const lu = Math.cos(a) * P.rx * (0.90 + rnd() * 0.06), lv = Math.sin(a) * P.rz * (0.90 + rnd() * 0.06);
      const x = P.x + lu * co - lv * si, z = P.z + lu * si + lv * co;
      aquatics.push({ kind: 'blade', x: twR2(x), z: twR2(z), y: twR3(FLOOR), h: twR3(0.8 + rnd() * 0.6), s: twR3(0.55 + rnd() * 0.4) });
    }
  }

  // ── 지상 추락방지 난간(옹벽 코핑 위 13.84 · 높이 1.05) ─────────────────────────
  //  개구부 A→B · 통로 벽(portal)은 제외. 계단 입구(서벽 z −49.5…−46.5)도 열어 둔다.
  const rimRail = [];
  for (const e of wallEdges) {
    if (e.kind !== 'wall') continue;
    // 계단 슬롯 위 난간은 계단 양쪽 날개벽 위로 따로(cheeks)
    rimRail.push({ a: [twR2(e.a[0] + e.nx * 0.225), twR2(e.a[1] + e.nz * 0.225)], b: [twR2(e.b[0] + e.nx * 0.225), twR2(e.b[1] + e.nz * 0.225)], kind: 'rim' });
  }
  // 계단 날개벽 위 난간(양측 · x topX → bottomX)
  for (const zz of [STAIR.z0, STAIR.z1]) {
    rimRail.push({ a: [STAIR.topX, zz], b: [twR2(STAIR.bottomX), zz], kind: 'stairCheek' });
  }

  // ── 집계 ────────────────────────────────────────────────────────────────────
  const culmTotal = bamboo.reduce((a, b) => a + b.culms.length, 0);
  const wallsLen = wallEdges.filter((e) => e.kind !== 'open').reduce((a, e) => a + e.len, 0);
  const layout = {
    id: 'timeGardenWest',
    label: '시간의 정원 서측 통합 지하 정원',
    pit: {
      polygon: PIT_POLY.map((p) => p.slice()), area_m2: PIT_AREA, floorY: FLOOR, rimY: GROUND, depth: WEST_PIT.depth,
      wallTopY: WEST_PIT.wallTopY, wallBodyTopY: WEST_PIT.wallBodyTopY, wallT: WEST_PIT.wallT, copingH: WEST_PIT.copingH,
      railH: WEST_PIT.railH, holePts: 0, center: [-36.0, -40.0],
      opening: { a: PIT_CONN_A.slice(), b: PIT_CONN_B.slice(), width: WEST_PIT.conn.width, u0: WEST_PIT.conn.u0, u1: WEST_PIT.conn.u1 },
      corridor: { mouthA: PIT_CONN_MOUTH_A.slice(), mouthB: PIT_CONN_MOUTH_B.slice(), outV: WEST_PIT.portal.corridorOutV },
      wallLengthM: twR2(wallsLen),
    },
    wallEdges, rimRail,
    portal: Object.assign({}, PORTAL, { tgRot: TG_ROT, ringGapU0: WEST_PIT.conn.u0, ringGapU1: WEST_PIT.conn.u1 }),
    stairs: {
      id: 'tgwWestStairs', axis: 'x', topX: STAIR.topX, z0: STAIR.z0, z1: STAIR.z1, width: STAIR.width, halfW: STAIR.halfW,
      steps: STAIR.steps, riser: twR3(STAIR.riser), tread: STAIR.tread, run: STAIR.run, bottomX: twR2(STAIR.bottomX),
      topY: STAIR.topY, bottomY: STAIR.bottomY, bottomPadLen: STAIR.bottomPadLen, topLanding: STAIR.topLanding,
      dir: [1, 0], topCenter: [STAIR.topX, (STAIR.z0 + STAIR.z1) / 2], bottomCenter: [twR2(STAIR.bottomX), (STAIR.z0 + STAIR.z1) / 2],
    },
    boardwalk: {
      y: DECK_Y, halfW: DECK_HW,
      balcony: balcony.map((p) => [twR3(p[0]), twR3(p[1])]),
      returnArc: returnArc.map((p) => [twR3(p[0]), twR3(p[1])]),
      westSpan: westSpan.map((p) => [twR3(p[0]), twR3(p[1])]),
      overlook, length: twR2(curveLength(balcony) + curveLength(returnArc) + curveLength(westSpan)),
    },
    water: {
      pond: Object.assign({}, WATER.pond),
      splash: Object.assign({}, WATER.splash),
      stream: WATER.stream.map((p) => Object.assign({}, p)),
      streamHalfW: WATER.streamHalfW,
      waterfall: Object.assign({}, WATER.waterfall, { drop: twR2(WATER.waterfall.topY - WATER.waterfall.bottomY) }),
      bridge: Object.assign({}, WATER.bridge),
      stepping: WATER.stepping,
    },
    paths: paths.map((p) => ({ id: p.id, label: p.label, width: p.width, surface: p.surface, floor: true, length: p.length, pts: p.pts.map((q) => [twR3(q[0]), twR3(q[1])]) })),
    lanterns: LANTERNS_WORLD.map((l) => Object.assign({}, l, { y: FLOOR })),
    benches: BENCHES_WORLD.map((b) => Object.assign({}, b, { y: FLOOR })),
    bamboo, bambooCanopy, bambooZone: BAMBOO_ZONE, rocks, stepping, flagstones, ferns, aquatics,
    counts: {
      bambooClusters: bamboo.length, bambooCulms: culmTotal, bambooCards: bambooCanopy.length,
      rocks: rocks.length, lanterns: LANTERNS_WORLD.length, benches: BENCHES_WORLD.length,
      ferns: ferns.length, aquatics: aquatics.length, steppingStones: stepping.length, flagstones: flagstones.length,
      paths: paths.length, pathLength: twR2(paths.reduce((a, p) => a + p.length, 0)),
      boardwalkLength: twR2(curveLength(balcony) + curveLength(returnArc) + curveLength(westSpan)),
      stairSteps: STAIR.steps, wallEdges: wallEdges.length, wallLengthM: twR2(wallsLen), rimRailSegments: rimRail.length,
    },
  };
  layout.pit.holePts = PIT_POLY.length;
  return layout;
}

// 남서 대나무 구역 외 기존 시설물 자리(확장 정원 자체 시설은 배치 시 직접 회피)
function heapClear() { return Infinity; }

// ── 걷기(1인칭) 표면 질의용 — 레이아웃 L 없이도 계산되는 고정 형상 (walkSurface.js 가 사용) ──
let _tgwWalk = null;
export function buildTgwWalkData() {
  if (_tgwWalk) return _tgwWalk;
  const balcony = sampleCurve(BOARDWALK_CTRL.balcony, 1.0);
  const returnArc = sampleCurve(BOARDWALK_CTRL.returnArc, 1.0);
  const westSpan = sampleCurve(BOARDWALK_CTRL.westSpan, 1.0);
  const ovEnd = westSpan[westSpan.length - 1], ovPrev = westSpan[westSpan.length - 2];
  const ovRot = Math.atan2(ovEnd[1] - ovPrev[1], ovEnd[0] - ovPrev[0]);
  _tgwWalk = {
    pit: { polygon: PIT_POLY, floorY: FLOOR, rimY: GROUND, depth: WEST_PIT.depth, area_m2: PIT_AREA },
    deckY: DECK_Y, deckHalfW: DECK_HW,
    boardwalk: [balcony, returnArc, westSpan],
    node: { x: BOARDWALK_CTRL.balcony[BOARDWALK_CTRL.balcony.length - 1][0], z: BOARDWALK_CTRL.balcony[BOARDWALK_CTRL.balcony.length - 1][1], r: 1.76 },
    overlook: { x: ovEnd[0], z: ovEnd[1], rot: ovRot, len: 4.4, wid: 3.6 },
    stairs: { topX: STAIR.topX, z0: STAIR.z0, z1: STAIR.z1, steps: STAIR.steps, tread: STAIR.tread, run: STAIR.run, riser: STAIR.riser, topY: STAIR.topY, bottomY: STAIR.bottomY, width: STAIR.width, halfW: STAIR.halfW, bottomX: STAIR.bottomX, bottomPadLen: STAIR.bottomPadLen },
    pond: Object.assign({}, WATER.pond),
    splash: Object.assign({}, WATER.splash),
    stream: WATER.stream.map((p) => [p.x, p.z]),
    streamHalfW: WATER.streamHalfW,
    bridge: { center: [WATER.bridge.x, WATER.bridge.z], rot: WATER.bridge.rot, len: WATER.bridge.length, wid: WATER.bridge.width, deckY: WATER.bridge.deckY },
    stepping: _waterBlockers(),
    opening: { a: PIT_CONN_A, b: PIT_CONN_B, mouthA: PIT_CONN_MOUTH_A, mouthB: PIT_CONN_MOUTH_B },
  };
  return _tgwWalk;
}

// 검증 요약 (verify_stage4_experience.py · __SY_STATS().experience.tgw)
export function buildTimeGardenWestSummary(layout) {
  if (!layout) return null;
  const c = layout.counts;
  return {
    ready: true, id: layout.id, label: layout.label,
    pit: {
      area_m2: layout.pit.area_m2, floorY: layout.pit.floorY, rimY: layout.pit.rimY, depth: layout.pit.depth,
      holePts: layout.pit.holePts, openingWidth: layout.pit.opening.width, corridorV: layout.pit.corridor.outV,
      wallLengthM: layout.pit.wallLengthM,
    },
    stairs: { id: layout.stairs.id, steps: layout.stairs.steps, riser: layout.stairs.riser, tread: layout.stairs.tread, run: layout.stairs.run, topY: layout.stairs.topY, bottomY: layout.stairs.bottomY, width: layout.stairs.width, topCenter: layout.stairs.topCenter, bottomCenter: layout.stairs.bottomCenter },
    water: { pond: layout.water.pond, waterfall: layout.water.waterfall, streamPts: layout.water.stream.length, streamLengthM: twR2(curveLength(layout.water.stream.map((p) => [p.x, p.z]))), bridge: layout.water.bridge, stepping: layout.water.stepping },
    boardwalk: { y: layout.boardwalk.y, halfW: layout.boardwalk.halfW, length: layout.boardwalk.length, overlook: layout.boardwalk.overlook },
    paths: layout.paths.map((p) => ({ id: p.id, width: p.width, length: p.length, floor: true })),
    counts: c,
  };
}

export { DECK_Y, DECK_HW };
export { WEST_PIT, PIT_POLY, PIT_AREA, inWestPit };
