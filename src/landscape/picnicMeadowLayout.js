// 선유도 v2 — 4단계 추가 요청: 「피크닉 잔디밭 & 꽃밭(picnicMeadow)」 형상·배치 단일 정의 (순수 JS · Three 의존 0)
//  · 사용자 스케치 19785: 선유교 전망대 동측 ~ riverLoop 남측 ~ mainSpine 북서측 사이의 빈 잔디 구역
//    (스케치의 노란 테두리를 5개 지형 기준점 — 원형 수조 3기·원형극장·환경놀이마당 — 으로 호모그래피 역변환한 월드 폴리곤, 면적 ≈ 1,354 m²).
//  · 구성
//      ① 밝고 매끈한 피크닉 잔디(깎은 잔디 결 텍스처) — 중심부 넓은 잔디밭 + 중앙 동선 여유(막는 시설 없음)
//      ② 유려한 곡선형 꽃밭 화단 4개소 — 라벤더 · 코스모스 · 튤립 · 들꽃 혼합(계절 색조 연동)
//      ③ 피크닉 돗자리 8장(깅엄체크·크림·세이지·테라코타·라벤더·블루 등 8패턴 아틀라스) + 트레이 테이블·바구니·보온병·과일·쿠션
//      ④ 아담한 삼각 그늘막 1동 · 원형(돔) 텐트 1동 · 기존 퍼걸러 옆 우드 쉼터 1동
//      ⑤ 디딤돌 오솔길 4줄(강변 riverLoop · 퍼걸러/쉼터 · mainSpine 남측 · 중앙 → 동측)
//      ⑥ 정원등(볼라드) 8기 + 스트링 라이트 3줄(기둥 4 · 전구) — 밤 모드 점등
//  · 기존 riverLoop·mainSpine·기존 교목/관목/석등/퍼걸러/원형극장 침범 0 (배치 시 수치 검사).

import { yFromEL, DESIGN_EL } from '../config/datum.js';
import { pointInPolygon } from '../terrain/heightQuery.js';

const pmR2 = (v) => +v.toFixed(2);
const pmR3 = (v) => +v.toFixed(3);
const PM_GROUND = yFromEL(DESIGN_EL.parkTop);   // 13.80

// 스케치 노란 테두리 (호모그래피 역변환 · 월드) — 기존 산책로 가장자리에 닿는 원본 경계
export const PICNIC_POLY = [
  [-154.5, -107.5], [-148.3, -107.0], [-144.1, -105.8], [-137.0, -103.8], [-128.0, -101.8], [-119.3, -101.0],
  [-113.6, -96.0], [-112.6, -93.4], [-113.3, -89.2], [-130.0, -86.0], [-133.0, -83.6], [-136.3, -79.8],
  [-139.0, -77.8], [-141.3, -76.2], [-144.2, -73.9], [-148.2, -71.0], [-154.8, -66.9], [-156.0, -66.0],
  [-163.0, -74.0], [-167.8, -77.6], [-171.8, -82.5], [-171.0, -89.0], [-166.8, -94.0], [-163.2, -98.0],
  [-157.0, -104.5],
];
// 안쪽 작업 경계 — 산책로 가장자리에서 1.9 m 물러선 폴리곤 (riverLoop·mainSpine 침범 0)
export const PICNIC_INNER = [
  [-154.8, -104.6], [-148.2, -104.6], [-143.6, -103.3], [-137.0, -101.4], [-128.0, -99.5], [-120.4, -98.8],
  [-116.0, -94.9], [-115.1, -93.0], [-115.6, -90.8], [-129.6, -88.0], [-132.4, -84.6], [-135.3, -80.9],
  [-138.2, -78.8], [-140.7, -76.9], [-143.6, -74.6], [-147.6, -71.9], [-154.0, -68.4], [-156.4, -68.6],
  [-161.9, -74.9], [-166.4, -78.5], [-170.0, -83.0], [-169.3, -88.4], [-165.4, -93.2], [-161.9, -97.0], [-156.7, -103.4],
];

function pmSegd(px, pz, ax, az, bx, bz) {
  const ex = bx - ax, ez = bz - az, l2 = ex * ex + ez * ez;
  let t = l2 > 0 ? ((px - ax) * ex + (pz - az) * ez) / l2 : 0;
  if (t < 0) t = 0; else if (t > 1) t = 1;
  return Math.hypot(px - (ax + ex * t), pz - (az + ez * t));
}
function pmDistPoly(x, z, poly) {
  let m = Infinity;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    const d = pmSegd(x, z, a[0], a[1], b[0], b[1]);
    if (d < m) m = d;
  }
  return m;
}
function pmDistPolyline(x, z, pts) {
  let m = Infinity;
  for (let i = 0; i < pts.length - 1; i++) m = Math.min(m, pmSegd(x, z, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]));
  return m;
}
function pmPolyArea(poly) {
  let a = 0;
  for (let i = 0; i < poly.length; i++) { const p = poly[i], q = poly[(i + 1) % poly.length]; a += p[0] * q[1] - q[0] * p[1]; }
  return Math.abs(a / 2);
}
function pmSampleCurve(ctrl, step) {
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
  return out;
}
function pmRand32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// 들꽃 화단 종류
export const BED_SPECIES = ['lavender', 'cosmos', 'tulip', 'wildflower'];
export const BED_LABEL = { lavender: '라벤더', cosmos: '코스모스', tulip: '튤립', wildflower: '들꽃 혼합' };
// 돗자리 패턴 8종 (아틀라스 4×2)
export const BLANKET_PATTERNS = ['gingham_red', 'gingham_yellow', 'sage', 'cream', 'terracotta', 'lavender', 'bluegingham', 'olive'];

const PATH_CTRL = [
  // ① 강변 riverLoop 쪽 → 중앙 광장
  { id: 'pmPathN', label: '피크닉 길 (riverLoop → 중앙)', ctrl: [[-119.2, -100.2], [-125.5, -96.6], [-132.5, -93.6], [-139.2, -91.2]] },
  // ② 기존 퍼걸러·우드 쉼터 → 중앙
  { id: 'pmPathW', label: '피크닉 길 (퍼걸러·쉼터 → 중앙)', ctrl: [[-156.7, -89.6], [-152.4, -88.8], [-146.2, -88.2], [-139.2, -91.2]] },
  // ③ 중앙 → mainSpine 남측 출입
  { id: 'pmPathS', label: '피크닉 길 (중앙 → mainSpine 남측)', ctrl: [[-139.2, -91.2], [-140.0, -85.4], [-143.2, -78.6], [-144.6, -71.6], [-144.6, -67.8]] },
  // ④ 중앙 → 동측 꽃밭
  { id: 'pmPathE', label: '피크닉 길 (중앙 → 동측)', ctrl: [[-139.2, -91.2], [-134.4, -91.8], [-127.6, -92.0], [-121.2, -92.8]] },
];

const OVERLOOK = null;

export function buildPicnicMeadowLayout(L) {
  const rand = pmRand32(20370102);
  // ── 기존 장애물 (작업 반경만) ─────────────────────────────────────────────
  const obs = [];
  const addObs = (arr, kind, r) => { for (const o of (arr || [])) if (o && o.x > -182 && o.x < -104 && o.z > -116 && o.z < -56) obs.push({ kind, x: o.x, z: o.z, r }); };
  addObs(L.trees, 'tree', 1.55); addObs(L.zones37 ? L.zones37.trees : [], 'tree', 1.55);
  addObs(L.shrubs, 'shrub', 0.70); addObs(L.zones37 ? L.zones37.shrubs : [], 'shrub', 0.70);
  addObs(L.rocks, 'rock', 1.0); addObs(L.zones37 ? L.zones37.rocks : [], 'rock', 1.0);
  addObs(L.props ? L.props.benches : [], 'bench', 1.2); addObs(L.zones37 ? L.zones37.benches : [], 'bench', 1.2);
  addObs(L.props ? L.props.lamps : [], 'lamp', 0.7); addObs(L.zones37 ? L.zones37.lamps : [], 'lamp', 0.7);
  addObs(L.props ? L.props.signs : [], 'sign', 0.9); addObs(L.zones37 ? L.zones37.signs : [], 'sign', 0.9);
  addObs(L.zones37 ? L.zones37.bins : [], 'bin', 0.7); addObs(L.zones37 ? L.zones37.potted : [], 'potted', 0.9);
  addObs(L.zones37 ? L.zones37.tables : [], 'table', 0.9); addObs(L.props ? L.props.pergolas : [], 'pergola', 2.3);
  const obstacleClear = (x, z, extra) => {
    let m = Infinity;
    for (let i = 0; i < obs.length; i++) {
      const o = obs[i];
      if (Math.abs(o.x - x) > 6 || Math.abs(o.z - z) > 6) continue;
      const d = Math.hypot(o.x - x, o.z - z) - o.r - (extra || 0);
      if (d < m) m = d;
    }
    return m;
  };
  // 기존 산책로 표본
  const trailPts = [];
  for (const t of (L.trails ? L.trails.trails : [])) {
    for (const s of t.stations) if (s.x > -182 && s.x < -104 && s.z > -116 && s.z < -56) trailPts.push({ x: s.x, z: s.z, hw: t.hw, id: t.id });
  }
  const trailClear = (x, z) => {
    let m = Infinity;
    for (let i = 0; i < trailPts.length; i++) { const p = trailPts[i]; const d = Math.hypot(x - p.x, z - p.z) - p.hw; if (d < m) m = d; }
    return m;
  };

  const inInner = (x, z) => pointInPolygon(x, z, PICNIC_INNER);
  const CX = -143.0, CZ = -88.5;
  const shelterP0 = [-154.0, -86.0];

  // ── 1) 피크닉 잔디(밝고 매끈한 깎은 잔디) — 안쪽 경계에서 3.2 m 더 물러선 코어 ──────────
  const LAWN_CORE = [
    [-152.6, -101.4], [-148.0, -101.6], [-143.6, -100.4], [-137.6, -98.6], [-130.2, -96.8], [-124.0, -95.8],
    [-120.6, -93.8], [-120.2, -91.6], [-128.8, -90.0], [-131.8, -86.4], [-134.8, -82.6], [-138.0, -80.0],
    [-141.2, -77.8], [-144.6, -75.4], [-148.4, -72.8], [-152.6, -70.4], [-154.4, -71.6], [-158.4, -76.4],
    [-162.6, -79.8], [-165.6, -83.6], [-165.2, -87.6], [-161.8, -91.6], [-158.4, -95.0], [-154.4, -100.0],
  ];
  const inCore = (x, z) => pointInPolygon(x, z, LAWN_CORE);

  // ── 2) 꽃밭 화단 4개소 (가장자리 유려한 곡선형 · 경계 접선 방향 타원) ──────────────
  const beds = [];
  {
    const tangentAt = (x, z) => {
      let bd = Infinity, bp = null;
      for (let i = 0; i < PICNIC_INNER.length; i++) {
        const a = PICNIC_INNER[i], b = PICNIC_INNER[(i + 1) % PICNIC_INNER.length];
        const d = pmSegd(x, z, a[0], a[1], b[0], b[1]);
        if (d < bd) { bd = d; bp = [a, b]; }
      }
      return Math.atan2(bp[1][1] - bp[0][1], bp[1][0] - bp[0][0]);
    };
    const reserved = [[shelterP0[0], shelterP0[1]]];
    const ellipseOk = (c, rx, rz, rot) => {
      for (let k = 0; k < 24; k++) {
        const th = (k / 24) * Math.PI * 2;
        const ex = Math.cos(th) * (rx + 0.35), ez = Math.sin(th) * (rz + 0.35);
        const x = c[0] + ex * Math.cos(rot) - ez * Math.sin(rot), z = c[1] + ex * Math.sin(rot) + ez * Math.cos(rot);
        if (!inInner(x, z)) return false;
        if (trailClear(x, z) < 1.65) return false;
        if (obstacleClear(x, z, 0.85) < 0) return false;
        for (let j = 0; j < reserved.length; j++) if (Math.hypot(x - reserved[j][0], z - reserved[j][1]) < 2.6) return false;
        for (let j = 0; j < beds.length; j++) {
          const bb = beds[j];
          const ddx = x - bb.x, ddz = z - bb.z, co = Math.cos(bb.rot), si = Math.sin(bb.rot);
          const lu = ddx * co + ddz * si, lv = -ddx * si + ddz * co;
          if ((lu / (bb.rx + 1.0)) * (lu / (bb.rx + 1.0)) + (lv / (bb.rz + 1.0)) * (lv / (bb.rz + 1.0)) < 1) return false;
        }
      }
      // 기존 화단 중심과 충분히 이격
      for (let j = 0; j < beds.length; j++) if (Math.hypot(c[0] - beds[j].x, c[1] - beds[j].z) < Math.max(rx, beds[j].rx) * 1.9) return false;
      return true;
    };
    const valid = [];
    for (let x = -169; x <= -115; x += 1.0) for (let z = -103; z <= -70; z += 1.0) {
      const cx = pmR2(x + (rand() - 0.5) * 0.7), cz = pmR2(z + (rand() - 0.5) * 0.7);
      if (!inInner(cx, cz)) continue;
      const dEdge = pmDistPoly(cx, cz, PICNIC_INNER);
      if (dEdge < 2.7 || dEdge > 7.5) continue;
      if (trailClear(cx, cz) < 2.3) continue;
      if (obstacleClear(cx, cz, 1.15) < 0) continue;
      const rot = tangentAt(cx, cz);
      const rx = 3.6 + rand() * 0.9, rz = 1.45 + rand() * 0.4;
      if (!ellipseOk([cx, cz], rx, rz, rot)) continue;
      valid.push({ x: cx, z: cz, rx: pmR2(rx), rz: pmR2(rz), rot: pmR3(rot), score: 0 });
    }
    // 가장 먼 점 선택(4개) — 경계를 따라 고르게 분포
    const chosen = [];
    while (chosen.length < 4 && valid.length) {
      let bi = 0, bs = -1;
      for (let i = 0; i < valid.length; i++) {
        let md = 1e9;
        for (const c of chosen) md = Math.min(md, Math.hypot(valid[i].x - c.x, valid[i].z - c.z));
        if (md > bs) { bs = md; bi = i; }
      }
      const pick = valid.splice(bi, 1)[0];
      // 앞서 고른 화단과 겹치지 않는지 최종 확인
      let ok = true;
      for (const bb of chosen) {
        const d = Math.hypot(pick.x - bb.x, pick.z - bb.z);
        if (d < pick.rx + bb.rx + 0.8) { ok = false; break; }
      }
      if (!ok) continue;
      chosen.push(pick);
      // 새 화단 주변 후보 제거
      for (let i = valid.length - 1; i >= 0; i--) {
        const v = valid[i];
        const ddx = v.x - pick.x, ddz = v.z - pick.z, co = Math.cos(pick.rot), si = Math.sin(pick.rot);
        const lu = ddx * co + ddz * si, lv = -ddx * si + ddz * co;
        if ((lu / (pick.rx + 2.6)) * (lu / (pick.rx + 2.6)) + (lv / (pick.rz + 2.6)) * (lv / (pick.rz + 2.6)) < 1) valid.splice(i, 1);
      }
    }
    // 경계 둘레 순서(중심 기준 각도)로 정렬해 종 배정
    chosen.sort((p, q) => Math.atan2(p.z - CZ, p.x - CX) - Math.atan2(q.z - CZ, q.x - CX));
    chosen.forEach((c, i) => beds.push({ x: c.x, z: c.z, rx: c.rx, rz: c.rz, rot: c.rot, species: BED_SPECIES[i % 4] }));
    // 화단별 꽃 인스턴스 생성 (결정론)
    for (const b of beds) {
      b.label = BED_LABEL[b.species];
      const co = Math.cos(b.rot), si = Math.sin(b.rot);
      const tufts = [], blooms = [], spikes = [];
      const N = 140;
      for (let i = 0; i < N; i++) {
        const a = rand() * Math.PI * 2, rr = Math.sqrt(rand()) * 0.93;
        const lu = Math.cos(a) * b.rx * rr, lv = Math.sin(a) * b.rz * rr;
        if ((lu / b.rx) * (lu / b.rx) + (lv / b.rz) * (lv / b.rz) > 0.86) continue;
        const x = b.x + lu * co - lv * si, z = b.z + lu * si + lv * co;
        const h = 0.22 + rand() * 0.2;
        tufts.push({ x: pmR2(x), z: pmR2(z), s: pmR3(0.17 + rand() * 0.11), h: pmR3(h * 0.8) });
        if (b.species === 'lavender') {
          const n = 4 + Math.floor(rand() * 4);
          for (let k = 0; k < n; k++) {
            const ox = (rand() - 0.5) * 0.28, oz = (rand() - 0.5) * 0.28;
            spikes.push({ x: pmR2(x + ox), z: pmR2(z + oz), h: pmR3(0.42 + rand() * 0.26), r: pmR3(0.04 + rand() * 0.02), tone: pmR3(rand()), species: 'lavender' });
          }
        } else if (b.species === 'cosmos') {
          const n = 2 + Math.floor(rand() * 2);
          for (let k = 0; k < n; k++) {
            blooms.push({ x: pmR2(x + (rand() - 0.5) * 0.22), z: pmR2(z + (rand() - 0.5) * 0.22), y: pmR3(PM_GROUND + 0.5 + rand() * 0.35), s: pmR3(0.085 + rand() * 0.05), tone: pmR3(rand()), species: 'cosmos' });
          }
        } else if (b.species === 'tulip') {
          const n = 2 + Math.floor(rand() * 2);
          for (let k = 0; k < n; k++) {
            spikes.push({ x: pmR2(x + (rand() - 0.5) * 0.18), z: pmR2(z + (rand() - 0.5) * 0.18), h: pmR3(0.34 + rand() * 0.14), r: pmR3(0.045 + rand() * 0.02), tone: pmR3(rand()), species: 'tulip' });
          }
        } else {
          for (let k = 0; k < 3; k++) {
            blooms.push({ x: pmR2(x + (rand() - 0.5) * 0.26), z: pmR2(z + (rand() - 0.5) * 0.26), y: pmR3(PM_GROUND + 0.34 + rand() * 0.34), s: pmR3(0.07 + rand() * 0.04), tone: pmR3(rand()), species: 'wildflower' });
          }
        }
      }
      b.tufts = tufts; b.blooms = blooms; b.spikes = spikes;
      b.count = tufts.length + blooms.length + spikes.length;
      b.area_m2 = pmR2(Math.PI * b.rx * b.rz);
    }
  }

  // ── 3) 우드 쉼터 (기존 퍼걸러 (−158.5,−90.5) 옆) ─────────────────────────────
  const pergola = { x: -158.5, z: -90.5 };
  const shelter = { id: 'pmShelter', x: shelterP0[0], z: shelterP0[1], rot: 0.62, len: 3.6, wid: 2.9, postH: 2.45, roofH: 0.18 };

  // ── 4) 디딤돌 오솔길 4줄 ─────────────────────────────────────────────────────
  const paths = [];
  for (const p of PATH_CTRL) {
    const pts = pmSampleCurve(p.ctrl, 0.85);
    paths.push({ id: p.id, label: p.label, pts: pts.map((q) => [pmR3(q[0]), pmR3(q[1])]), length: null });
  }
  const stones = [];
  for (const p of paths) {
    let acc = 0.42;
    for (let i = 1; i < p.pts.length; i++) {
      const ax = p.pts[i - 1][0], az = p.pts[i - 1][1], bx = p.pts[i][0], bz = p.pts[i][1];
      const d = Math.hypot(bx - ax, bz - az);
      acc += d;
      while (acc >= 0.86) {
        acc -= 0.86;
        const t = 1 - acc / d;
        const x = ax + (bx - ax) * t, z = az + (bz - az) * t;
        if (obstacleClear(x, z, 0.05) < 0) continue;        // 교목·관목 밑은 비움
        stones.push({ x: pmR3(x), z: pmR3(z), r: pmR3(0.36 + ((stones.length * 7) % 4) * 0.035), ry: pmR3(stones.length * 1.3), path: p.id });
      }
    }
    let len = 0; for (let i = 1; i < p.pts.length; i++) len += Math.hypot(p.pts[i][0] - p.pts[i - 1][0], p.pts[i][1] - p.pts[i - 1][1]);
    p.length = pmR2(len);
  }
  const pathClear = (x, z) => {
    let m = Infinity;
    for (const p of paths) { const d = pmDistPolyline(x, z, p.pts) - 0.45; if (d < m) m = d; }
    return m;
  };
  const stoneClear = (x, z) => {
    let m = Infinity;
    for (const s of stones) { const d = Math.hypot(x - s.x, z - s.z) - s.r; if (d < m) m = d; }
    return m;
  };

  // ── 5) 피크닉 돗자리 8장 + 소품 ─────────────────────────────────────────────
  const blanketRot = [0.22, -0.35, 0.48, -0.12, 0.30, -0.42, 0.10, -0.25];
  const blanketSize = [[2.2, 1.85], [2.0, 1.7], [2.3, 1.9], [2.05, 1.75], [2.15, 1.8], [1.95, 1.7], [2.25, 1.9], [2.0, 1.72]];
  const blankets = [];
  {
    const cands = [];
    for (let x = -166; x <= -118; x += 1.1) for (let z = -101; z <= -72; z += 1.1) {
      const jx = pmR2(x + (rand() - 0.5) * 0.8), jz = pmR2(z + (rand() - 0.5) * 0.8);
      if (!inCore(jx, jz)) continue;
      if (obstacleClear(jx, jz, 1.15) < 0) continue;
      if (pathClear(jx, jz) < 0.55) continue;
      if (Math.hypot(jx - shelter.x, jz - shelter.z) < 3.2) continue;
      // 화단 여유
      let ok = true;
      for (const b of beds) {
        const dx = jx - b.x, dz = jz - b.z, co = Math.cos(b.rot), si = Math.sin(b.rot);
        const lu = dx * co + dz * si, lv = -dx * si + dz * co;
        if ((lu / (b.rx + 1.75)) * (lu / (b.rx + 1.75)) + (lv / (b.rz + 1.75)) * (lv / (b.rz + 1.75)) < 1) { ok = false; break; }
      }
      if (!ok) continue;
      // 경계 여유
      if (pmDistPoly(jx, jz, PICNIC_INNER) < 1.6) continue;
      cands.push([jx, jz]);
    }
    for (let i = cands.length - 1; i > 0; i--) { const k = Math.floor(rand() * (i + 1)); const tmp = cands[i]; cands[i] = cands[k]; cands[k] = tmp; }
    // 중앙 근처 ~ 분산
    const target = [[-149.5, -87.5], [-145.6, -90.2], [-141.2, -92.4], [-135.4, -91.6], [-131.2, -88.6], [-140.2, -86.2], [-149.0, -92.6], [-146.4, -80.8]];
    for (let bi = 0; bi < 8; bi++) {
      let best = null, bs = 1e9;
      for (const c of cands) {
        let ok = true;
        for (const bl of blankets) if (Math.hypot(c[0] - bl.x, c[1] - bl.z) < 2.5) { ok = false; break; }
        if (!ok) continue;
        const s = Math.hypot(c[0] - target[bi][0], c[1] - target[bi][1]);
        if (s < bs) { bs = s; best = c; }
      }
      if (!best) continue;
      const rot = blanketRot[bi], sz = blanketSize[bi];
      const co = Math.cos(rot), si = Math.sin(rot);
      const bl = {
        id: 'pmBlanket_' + (bi + 1), x: best[0], z: best[1], rot: pmR3(rot), w: sz[0], d: sz[1], pattern: BLANKET_PATTERNS[bi % BLANKET_PATTERNS.length],
        // 세트 소품 (로컬 u: 긴 변 방향, v: 짧은 변 방향)
        tray: bi % 3 !== 2, basket: bi % 4 !== 3, thermos: bi % 2 === 0, board: bi !== 5, cushions: bi % 3 === 0 ? 3 : 2,
      };
      bl.props = [];
      const ux = co, uz = si, vx = -si, vz = co;   // 로컬 u,v 월드 축
      const at = (u, v) => [pmR2(bl.x + u * ux + v * vx), pmR2(bl.z + u * uz + v * vz)];
      if (bl.tray) bl.props.push({ kind: 'tray', x: at(0.15, 0.1)[0], z: at(0.15, 0.1)[1], rot: bl.rot + 0.12 });
      if (bl.basket) bl.props.push({ kind: 'basket', x: at(-0.62, -0.35)[0], z: at(-0.62, -0.35)[1], rot: bl.rot - 0.3 });
      if (bl.thermos) bl.props.push({ kind: 'thermos', x: at(-0.42, -0.28)[0], z: at(-0.42, -0.28)[1], rot: 0 });
      if (bl.board) bl.props.push({ kind: 'board', x: at(0.5, -0.42)[0], z: at(0.5, -0.42)[1], rot: bl.rot + 0.25 });
      for (let k = 0; k < bl.cushions; k++) {
        const cu = k === 0 ? 0.62 : (k === 1 ? -0.05 : 0.78);
        const cv = k === 1 ? 0.52 : (k === 0 ? 0.48 : -0.05);
        bl.props.push({ kind: 'cushion', x: at(cu, cv)[0], z: at(cu, cv)[1], rot: bl.rot + (k - 1) * 0.5, color: (bi + k) % 4 });
      }
      blankets.push(bl);
    }
  }
  // 세트별 과일·접시 (트레이 위)
  const fruits = [];
  blankets.forEach((bl, i) => {
    if (!bl.tray) return;
    const tr = bl.props.find((p) => p.kind === 'tray');
    const cols = ['#e8802e', '#d84432', '#f0c03a', '#7fae3c', '#b23a48'];
    for (let k = 0; k < 3; k++) {
      const a = k * 1.1 + i;
      fruits.push({ x: pmR2(tr.x + Math.cos(a) * 0.1), z: pmR2(tr.z + Math.sin(a) * 0.1), y: 0.135, r: pmR3(0.045 + (k % 2) * 0.012), color: cols[(i + k) % cols.length] });
    }
  });

  // ── 6) 삼각 그늘막 1동 · 원형 텐트 1동 ────────────────────────────────────────
  const sunshade = { id: 'pmSunshade', side: 3.3, poleH: 2.55, x: 0, z: 0, rot: 0 };
  const tent = { id: 'pmTent', r: 1.5, h: 1.7, x: 0, z: 0, rot: 0 };
  {
    const fitsSpot = (x, z, rad, minBlanket) => {
      if (!inInner(x, z)) return false;
      if (pmDistPoly(x, z, PICNIC_INNER) < rad + 0.7) return false;
      if (obstacleClear(x, z, rad * 0.55) < 0) return false;
      for (const b of beds) {
        const dx = x - b.x, dz = z - b.z, co = Math.cos(b.rot), si = Math.sin(b.rot);
        const lu = dx * co + dz * si, lv = -dx * si + dz * co;
        if ((lu / (b.rx + rad + 0.4)) * (lu / (b.rx + rad + 0.4)) + (lv / (b.rz + rad + 0.4)) * (lv / (b.rz + rad + 0.4)) < 1) return false;
      }
      if (pathClear(x, z) < rad * 0.75 + 0.25) return false;
      if (Math.hypot(x - shelter.x, z - shelter.z) < rad + 3.0) return false;
      for (const bl of blankets) if (Math.hypot(x - bl.x, z - bl.z) < rad + minBlanket) return false;
      return true;
    };
    let best = null, bs = 1e9;
    for (let x = -168; x <= -118; x += 0.9) for (let z = -102; z <= -72; z += 0.9) {
      if (!fitsSpot(x, z, 1.95, 2.3)) continue;
      const s = Math.hypot(x - (-146.8), z - (-95.6));
      if (s < bs) { bs = s; best = [pmR2(x), pmR2(z)]; }
    }
    if (best) { sunshade.x = best[0]; sunshade.z = best[1]; sunshade.rot = 0.35; }
    best = null; bs = 1e9;
    for (let x = -168; x <= -118; x += 0.9) for (let z = -102; z <= -72; z += 0.9) {
      if (!fitsSpot(x, z, 1.75, 2.2)) continue;
      if (Math.hypot(x - sunshade.x, z - sunshade.z) < 7.0) continue;
      const s = Math.hypot(x - (-135.0), z - (-84.0));
      if (s < bs) { bs = s; best = [pmR2(x), pmR2(z)]; }
    }
    if (best) { tent.x = best[0]; tent.z = best[1]; tent.rot = -0.5; }
  }

  // ── 7) 정원등(볼라드) 8기 + 스트링 라이트 3줄 ──────────────────────────────────
  const lamps = [];
  {
    const cand = [];
    // 오솔길가·화단가 후보
    for (let x = -168; x <= -116; x += 1.4) for (let z = -102; z <= -71; z += 1.4) {
      if (!inCore(x, z)) continue;
      const dPath = pathClear(x, z);
      if (dPath < -0.3 || dPath > 1.9) continue;
      if (obstacleClear(x, z, 0.45) < 0) continue;
      if (stoneClear(x, z) < 0.35) continue;
      if (Math.hypot(x - shelter.x, z - shelter.z) < 2.4) continue;
      if (Math.hypot(x - sunshade.x, z - sunshade.z) < 2.2 || Math.hypot(x - tent.x, z - tent.z) < 2.0) continue;
      let ok = true;
      for (const bl of blankets) if (Math.hypot(x - bl.x, z - bl.z) < 1.55) { ok = false; break; }
      if (!ok) continue;
      // 화단 여유
      for (const b of beds) {
        const dx = x - b.x, dz = z - b.z, co = Math.cos(b.rot), si = Math.sin(b.rot);
        const lu = dx * co + dz * si, lv = -dx * si + dz * co;
        if ((lu / (b.rx + 0.7)) ** 2 + (lv / (b.rz + 0.7)) ** 2 < 1) { ok = false; break; }
      }
      if (!ok) continue;
      cand.push([pmR2(x), pmR2(z)]);
    }
    for (let i = cand.length - 1; i > 0; i--) { const k = Math.floor(rand() * (i + 1)); const t = cand[i]; cand[i] = cand[k]; cand[k] = t; }
    for (const c of cand) {
      if (lamps.length >= 8) break;
      let ok = true;
      for (const l of lamps) if (Math.hypot(c[0] - l.x, c[1] - l.z) < 4.9) { ok = false; break; }
      if (!ok) continue;
      lamps.push({ id: 'pmLamp_' + (lamps.length + 1), x: c[0], z: c[1], rotY: pmR3(rand() * 6.28) });
    }
  }
  // 스트링 라이트: 중앙 피크닉 클러스터 위 3줄 (기둥 4기)
  const stringPoles = [];
  const stringSpans = [];
  {
    const want = [[-151.8, -92.8], [-146.0, -94.6], [-140.2, -95.2], [-133.6, -93.6]];
    for (const w of want) {
      let best = null, bs = 1e9;
      for (let x = w[0] - 2.4; x <= w[0] + 2.4; x += 0.4) for (let z = w[1] - 2.4; z <= w[1] + 2.4; z += 0.4) {
        if (!inCore(x, z)) continue;
        if (obstacleClear(x, z, 0.5) < 0) continue;
        if (stoneClear(x, z) < 0.4) continue;
        if (pathClear(x, z) < -0.1) continue;
        let ok = true;
        for (const bl of blankets) if (Math.hypot(x - bl.x, z - bl.z) < 1.5) { ok = false; break; }
        for (const b of beds) {
          const dx = x - b.x, dz = z - b.z, co = Math.cos(b.rot), si = Math.sin(b.rot);
          const lu = dx * co + dz * si, lv = -dx * si + dz * co;
          if ((lu / (b.rx + 0.8)) ** 2 + (lv / (b.rz + 0.8)) ** 2 < 1) { ok = false; break; }
        }
        for (const l of lamps) if (Math.hypot(x - l.x, z - l.z) < 1.2) { ok = false; break; }
        if (!ok) continue;
        const s = Math.hypot(x - w[0], z - w[1]);
        if (s < bs) { bs = s; best = [pmR2(x), pmR2(z)]; }
      }
      if (best) stringPoles.push({ id: 'pmPole_' + (stringPoles.length + 1), x: best[0], z: best[1], h: 2.9 });
    }
    for (let i = 0; i < stringPoles.length - 1; i++) {
      const a = stringPoles[i], b = stringPoles[i + 1];
      const L2 = Math.hypot(b.x - a.x, b.z - a.z);
      if (L2 > 11 || L2 < 2.5) continue;
      const n = Math.max(6, Math.round(L2 / 0.5));
      const bulbs = [];
      for (let k = 1; k < n; k++) {
        const t = k / n;
        const sag = 0.52 * Math.sin(Math.PI * t);
        bulbs.push({ x: pmR3(a.x + (b.x - a.x) * t), y: pmR3(PM_GROUND + a.h - 0.06 - sag), z: pmR3(a.z + (b.z - a.z) * t) });
      }
      stringSpans.push({ id: 'pmSpan_' + (stringSpans.length + 1), a: a.id, b: b.id, length: pmR2(L2), bulbs });
    }
  }

  // ── v5.0 마감: 우드 쉼터 모서리 앞 소나무 1그루가 지붕과 겹친다 — 주변 빈자리로 자연스럽게 비켜 옮긴다 ──
  const z37Relocate = [];
  {
    function pathClearPM(x, z) {
      let m = Infinity;
      for (const p of paths) {
        for (let i = 0; i < p.pts.length - 1; i++) {
          const ax = p.pts[i][0], az = p.pts[i][1], bx = p.pts[i + 1][0], bz = p.pts[i + 1][1];
          const ex = bx - ax, ez = bz - az, l2 = ex * ex + ez * ez;
          let t = l2 > 0 ? ((x - ax) * ex + (z - az) * ez) / l2 : 0;
          if (t < 0) t = 0; else if (t > 1) t = 1;
          const d = Math.hypot(x - (ax + ex * t), z - (az + ez * t)) - 1.5;
          if (d < m) m = d;
        }
      }
      return m;
    }
    const zT = ((L.zones37 && L.zones37.trees) || []);
    for (const t of zT) {
      if (Math.hypot(t.x - shelter.x, t.z - shelter.z) > 5.2) continue;
      const dx = t.x - shelter.x, dz = t.z - shelter.z, co = Math.cos(shelter.rot), si = Math.sin(shelter.rot);
      const lu = dx * co + dz * si, lv = -dx * si + dz * co;
      const cr = t.crownR || 1.5;
      const hl = shelter.len / 2 + 0.35 + cr, hw = shelter.wid / 2 + 0.35 + cr;
      if (Math.abs(lu) > hl || Math.abs(lv) > hw) continue;   // 쉼터 지붕 + 수관 반경과 겹치는 교목만
      const others = [];
      zT.forEach((o) => { if (o !== t) others.push([o.x, o.z, o.crownR || 1.6]); });
      ((L.trees) || []).forEach((o) => others.push([o.x, o.z, o.crownR || 1.6]));
      let best = null, bestD = 1e9;
      for (let r = 2.8; r <= 9.2 && !best; r += 0.35) {
        for (let k = 0; k < 28; k++) {
          const a = (k / 28) * Math.PI * 2;
          const x = t.x + Math.cos(a) * r, z = t.z + Math.sin(a) * r;
          if (Math.hypot(x - shelter.x, z - shelter.z) < 4.7 + cr) continue;
          if (Math.hypot(x - pergola.x, z - pergola.z) < 4.2) continue;
          if (pathClearPM(x, z) < 0) continue;
          let ok = true;
          for (const bl of blankets) if (Math.hypot(x - bl.x, z - bl.z) < 2.7) { ok = false; break; }
          if (!ok) continue;
          for (const b of beds) {
            const bdx = x - b.x, bdz = z - b.z, bco = Math.cos(b.rot), bsi = Math.sin(b.rot);
            const blu = bdx * bco + bdz * bsi, blv = -bdx * bsi + bdz * bco;
            if ((blu / (b.rx + 1.5)) ** 2 + (blv / (b.rz + 1.5)) ** 2 < 1) { ok = false; break; }
          }
          if (!ok) continue;
          for (const o of others) if (Math.hypot(x - o[0], z - o[1]) < 2.5 + o[2] * 0.45) { ok = false; break; }
          if (!ok) continue;
          for (const l of lamps) if (Math.hypot(x - l.x, z - l.z) < 1.9) { ok = false; break; }
          if (!ok) continue;
          for (const sp of stringPoles) if (Math.hypot(x - sp.x, z - sp.z) < 1.9) { ok = false; break; }
          if (!ok) continue;
          if (Math.hypot(x - sunshade.x, z - sunshade.z) < 3.3 || Math.hypot(x - tent.x, z - tent.z) < 3.3) continue;
          const d0 = Math.hypot(x - t.x, z - t.z);
          if (d0 < bestD) { bestD = d0; best = [pmR2(x), pmR2(z)]; }
        }
      }
      if (best) z37Relocate.push({ id: t.id, type: t.type || 'pine', from: [pmR2(t.x), pmR2(t.z)], to: best, moved_m: pmR2(bestD), reason: '우드 쉼터 모서리 지붕 겹침 해소' });
    }
  }

  // ── 집계 ────────────────────────────────────────────────────────────────────
  const bowls = { tufts: 0, blooms: 0, spikes: 0 };
  for (const b of beds) { bowls.tufts += b.tufts.length; bowls.blooms += b.blooms.length; bowls.spikes += b.spikes.length; }
  const layout = {
    id: 'picnicMeadow',
    label: '피크닉 잔디밭 & 꽃밭',
    groundY: PM_GROUND,
    polygon: PICNIC_POLY.map((p) => p.slice()),
    inner: PICNIC_INNER.map((p) => p.slice()),
    lawnCore: LAWN_CORE.map((p) => p.slice()),
    area_m2: pmR2(pmPolyArea(PICNIC_POLY)),
    innerArea_m2: pmR2(pmPolyArea(PICNIC_INNER)),
    lawnArea_m2: pmR2(pmPolyArea(LAWN_CORE)),
    beds, blankets, paths, stones, fruits, sunshade, tent, shelter, lamps, stringPoles, stringSpans, pergola, z37Relocate,
    counts: {
      beds: beds.length, bedArea: pmR2(beds.reduce((a, b) => a + b.area_m2, 0)),
      flowers: bowls.tufts + bowls.blooms + bowls.spikes, flowerTufts: bowls.tufts, blooms: bowls.blooms, spikes: bowls.spikes,
      blankets: blankets.length, trays: blankets.filter((b) => b.tray).length, baskets: blankets.filter((b) => b.basket).length,
      thermoses: blankets.filter((b) => b.thermos).length, boards: blankets.filter((b) => b.board).length,
      cushions: blankets.reduce((a, b) => a + b.cushions, 0), fruits: fruits.length,
      sunshades: 1, tents: 1, shelters: 1, lamps: lamps.length,
      stringPoles: stringPoles.length, stringSpans: stringSpans.length, stringBulbs: stringSpans.reduce((a, s) => a + s.bulbs.length, 0),
      paths: paths.length, pathLength: pmR2(paths.reduce((a, p) => a + p.length, 0)), stones: stones.length,
    },
  };
  return layout;
}

export function buildPicnicMeadowSummary(layout) {
  if (!layout) return null;
  return {
    ready: true, id: layout.id, label: layout.label,
    area_m2: layout.area_m2, innerArea_m2: layout.innerArea_m2, lawnArea_m2: layout.lawnArea_m2,
    lawnCorePts: layout.lawnCore.length, polyPts: layout.polygon.length,
    beds: layout.beds.map((b) => ({ species: b.species, label: b.label, x: b.x, z: b.z, rx: b.rx, rz: b.rz, rot: b.rot, area_m2: b.area_m2, items: b.count })),
    blankets: layout.blankets.map((b) => ({ id: b.id, x: b.x, z: b.z, rot: b.rot, w: b.w, d: b.d, pattern: b.pattern, props: b.props.length })),
    paths: layout.paths.map((p) => ({ id: p.id, length: p.length, pts: p.pts.length })),
    sunshade: layout.sunshade, tent: layout.tent, shelter: layout.shelter,
    lamps: layout.lamps.map((l) => ({ id: l.id, x: l.x, z: l.z })),
    stringPoles: layout.stringPoles, stringSpans: layout.stringSpans.map((s) => ({ id: s.id, length: s.length, bulbs: s.bulbs.length })),
    z37Relocate: layout.z37Relocate || [],
    counts: layout.counts,
  };
}
