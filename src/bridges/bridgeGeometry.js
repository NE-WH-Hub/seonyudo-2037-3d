// 선유도 v2 — 2단계 교량·동선 순수 기하 모듈 (Three.js 의존 0)
// · 모든 좌표·표고·경사의 단일 계산원 — Three 빌더(src/bridges/*.js)와
//   검증 스크립트(scripts/verify_stage2_bridges.py)가 이 모듈을 그대로 실행한다.
// · 높이는 datum.js의 yFromEL()로만 계산한다. 지반 높이는 heightQuery.getGroundHeight().
// · 교각·기둥·기초의 하단은 수중이면 수저면(RIVER_BED_Y), 육지면 getGroundHeight(x,z) − 0.5.

import {
  yFromEL, DESIGN_EL, OBSERVATORY_DECK_EL, RIVER_BED_Y, WATER_Y,
} from '../config/datum.js';
import { ANCHORS } from '../config/anchors.js';
import {
  getZoneAt, getGroundHeight, getFieldAt, ZONE_RIVER,
} from '../terrain/heightQuery.js';

const DEG = Math.PI / 180;
const EPS = 1e-6;
// 편집 오버라이드 값 정규화 (숫자가 아니면 기본값)
const numOr = (v, d) => (typeof v === 'number' && Number.isFinite(v) ? v : d);

// ── 2D vector helpers ────────────────────────────────────────────────────────
export const vAdd = (a, b) => [a[0] + b[0], a[1] + b[1]];
export const vSub = (a, b) => [a[0] - b[0], a[1] - b[1]];
export const vScale = (a, k) => [a[0] * k, a[1] * k];
export const vDot = (a, b) => a[0] * b[0] + a[1] * b[1];
export const vLen = (a) => Math.hypot(a[0], a[1]);
export const vNorm = (a) => { const l = vLen(a) || 1; return [a[0] / l, a[1] / l]; };
export const vLerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
export const vRotate = (a, rad) => {
  const c = Math.cos(rad), s = Math.sin(rad);
  return [a[0] * c - a[1] * s, a[0] * s + a[1] * c];
};
export const vRight = (dir) => [-dir[1], dir[0]];   // 진행 방향 오른쪽(+lat)
export const vAt = (seg, t, lat = 0) => {
  const dir = vNorm(vSub(seg[1], seg[0]));
  const r = vRight(dir);
  return vAdd(vLerp(seg[0], seg[1], t), vScale(r, lat));
};

export function polylineCum(pts) {
  const c = [0];
  for (let i = 0; i < pts.length - 1; i++) c.push(c[i] + vLen(vSub(pts[i + 1], pts[i])));
  return c;
}

// 폴리라인 위 station(호장, 시작점 0) + 횡오프셋 lat → [x,z] (오른쪽 +lat)
export function polylineAt(pts, cum, s, lat = 0) {
  const S = cum[cum.length - 1];
  const cs = Math.max(0, Math.min(S, s));
  for (let i = 0; i < pts.length - 1; i++) {
    if (cs <= cum[i + 1] + 1e-9) {
      const L = cum[i + 1] - cum[i];
      const f = L > 0 ? (cs - cum[i]) / L : 0;
      const dir = vNorm(vSub(pts[i + 1], pts[i]));
      const r = vRight(dir);
      return vAdd(vLerp(pts[i], pts[i + 1], f), vScale(r, lat));
    }
  }
  const last = pts[pts.length - 1];
  const dir = vNorm(vSub(pts[pts.length - 1], pts[pts.length - 2]));
  return vAdd(last, vScale(vRight(dir), lat));
}

export function polylineDirAt(pts, cum, s) {
  const S = cum[cum.length - 1];
  const cs = Math.max(0, Math.min(S, s));
  for (let i = 0; i < pts.length - 1; i++) {
    if (cs <= cum[i + 1] + 1e-9) return vNorm(vSub(pts[i + 1], pts[i]));
  }
  return vNorm(vSub(pts[pts.length - 1], pts[pts.length - 2]));
}

// 점 → 폴리라인 최근접 투영 { s, lat, d, point, dir }
export function projectToPolyline(pts, cum, p) {
  let best = { s: 0, lat: 0, d: Infinity, point: pts[0], dir: [1, 0] };
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1];
    const ab = vSub(b, a);
    const L2 = vDot(ab, ab);
    const t = L2 > 0 ? Math.max(0, Math.min(1, vDot(vSub(p, a), ab) / L2)) : 0;
    const q = vAdd(a, vScale(ab, t));
    const d = vLen(vSub(p, q));
    if (d < best.d) {
      const dir = vNorm(ab);
      const r = vRight(dir);
      best = { s: cum[i] + t * Math.sqrt(L2), lat: vDot(vSub(p, q), r), d, point: q, dir };
    }
  }
  return best;
}

// ── ground / support helpers ────────────────────────────────────────────────
export function supportBaseY(x, z) {
  const zone = getZoneAt(x, z);
  if (zone === ZONE_RIVER) return RIVER_BED_Y;
  return getGroundHeight(x, z) - 0.5;
}

export function sampleSupport(x, z) {
  const zone = getZoneAt(x, z);
  const inRiver = zone === ZONE_RIVER;
  const groundY = inRiver ? WATER_Y : getGroundHeight(x, z);
  const baseY = inRiver ? RIVER_BED_Y : groundY - 0.5;
  return {
    x, z, zone, groundY, baseY, inRiver,
    embedded: inRiver ? Math.abs(baseY - RIVER_BED_Y) < 1e-9 : baseY <= groundY - 0.5 + 1e-9,
  };
}

// 중심 + 축 방향(along)·직각 반폭으로 회전 사각형 4모서리
export function boxCorners(center, dir, halfAlong, halfAcross) {
  const d = vNorm(dir);
  const r = vRight(d);
  const a = vScale(d, halfAlong), b = vScale(r, halfAcross);
  return [
    vAdd(vAdd(center, a), b),
    vAdd(vSub(center, a), b),
    vSub(vSub(center, a), b),
    vSub(vAdd(center, a), b),
  ];
}

// cubic Bézier + 호장 테이블
export function cubicBezier(p0, p1, p2, p3, n = 64) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, mt = 1 - t;
    const x = mt * mt * mt * p0[0] + 3 * mt * mt * t * p1[0] + 3 * mt * t * t * p2[0] + t * t * t * p3[0];
    const z = mt * mt * mt * p0[1] + 3 * mt * mt * t * p1[1] + 3 * mt * t * t * p2[1] + t * t * t * p3[1];
    pts.push([x, z]);
  }
  const cum = polylineCum(pts);
  return { pts, cum, length: cum[cum.length - 1] };
}

// 호장 기준 t(0..1)에서의 [x,z]와 누적거리 비율
export function bezierAtArc(b, u) {
  const target = Math.max(0, Math.min(1, u)) * b.length;
  const cum = b.cum, pts = b.pts;
  for (let i = 0; i < pts.length - 1; i++) {
    if (target <= cum[i + 1] + 1e-9) {
      const L = cum[i + 1] - cum[i];
      const f = L > 0 ? (target - cum[i]) / L : 0;
      return { p: vLerp(pts[i], pts[i + 1], f), dir: vNorm(vSub(pts[i + 1], pts[i])), s: target };
    }
  }
  return { p: pts[pts.length - 1], dir: vNorm(vSub(pts[pts.length - 1], pts[pts.length - 2])), s: b.length };
}

// ═════════════════════════════════════════════════════════════════════════════
// 1. 선유교 — 원호 아치 R127.5 · L120 · f15 + 평면 교차각 0°(항공 일직선) + 남측 접근·램프·북측 목재 접속교
// ═════════════════════════════════════════════════════════════════════════════
export function buildSeonyugyoLayout(ov = null) {
  const SG = ANCHORS.seonyugyo;
  const OB = ANCHORS.observatory;
  const south = SG.south.slice();
  const north = SG.north.slice();
  const far = SG.far.slice();
  const C = SG.archCenter.slice();
  const span = vLen(vSub(north, south));
  const ua = vNorm(vSub(north, south));            // 접근로 축(남→북) 단위벡터
  const ra = vRight(ua);
  const rotationDeg = SG.archRotationDeg != null ? SG.archRotationDeg : -SG.skewDeg;
  const ur = vRotate(ua, rotationDeg * DEG);       // 아치 주경간 축(교차각 0° = 접근로 축과 동일)
  const rr = vRight(ur);
  const tC = vDot(vSub(C, south), ua);             // 아치 중심의 접근로 축 호장 (178.82 m)

  const R = SG.archR;
  const L = SG.archSpan;
  const rise = SG.archRise;
  const crestEL = SG.crestEL;
  const approachEL = SG.approachEL;
  const springBaseEL = SG.springBaseEL;
  const arcStartEL = SG.arcStartEL;
  const crestY = yFromEL(crestEL);
  const approachY = yFromEL(approachEL);
  const springBaseY = yFromEL(springBaseEL);
  const archStartY = yFromEL(arcStartEL);

  // 원호: EL(s) = crest − R + sqrt(R² − s²), s=0 정점, s=±60 스프링
  const archEL = (s) => crestEL - R + Math.sqrt(Math.max(0, R * R - s * s));
  const archY = (s) => yFromEL(archEL(s));
  const halfSpan = L / 2; // 60
  // 접속교량 평탄 데크(EL approachEL)와 원호가 만나는 |s| — 설계 분할 59.337/2 = 29.669
  const archDeckHalf = Math.sqrt(R * R - Math.pow(R - (crestEL - approachEL), 2));

  const springSouth = vAdd(C, vScale(ur, -halfSpan));
  const springNorthBase = vAdd(C, vScale(ur, halfSpan));
  // ── 편집 오버라이드: 아치 북 스프링 (미지정·0 이면 기존 계산과 100% 동일) ──
  //    dx·dz: 북 스프링(기초·아치 북단) 평면 이동, dy: 높이(EL) 오프셋, yawDeg: 북단 회전
  const NSOV = ov && ov.northSpring ? ov.northSpring : null;
  const nsDx = NSOV ? numOr(NSOV.dx, 0) : 0;
  const nsDz = NSOV ? numOr(NSOV.dz, 0) : 0;
  const nsDy = NSOV ? numOr(NSOV.dy, 0) : 0;
  const nsYawDeg = NSOV ? numOr(NSOV.yawDeg, 0) : 0;
  const nsActive = Math.abs(nsDx) > 1e-9 || Math.abs(nsDz) > 1e-9 || Math.abs(nsDy) > 1e-9 || Math.abs(nsYawDeg) > 1e-9;
  const springBaseELNorth = nsActive ? springBaseEL + nsDy : springBaseEL;
  const springBaseYNorth = nsActive ? yFromEL(springBaseELNorth) : springBaseY;
  const springNorth = nsActive ? [springNorthBase[0] + nsDx, springNorthBase[1] + nsDz] : springNorthBase;
  const urNorth = nsActive && nsYawDeg !== 0 ? vRotate(ur, nsYawDeg * DEG) : ur;
  const archEndSouth = vAdd(C, vScale(ur, -archDeckHalf));
  const archEndNorth = vAdd(C, vScale(ur, archDeckHalf));

  // ── 남측 접근: 시내 램프(far→south) · 기존 육교(south→P_appS) · 접속교량(P_appS→archEndSouth)
  const approachLen = SG.approachLength != null ? SG.approachLength : 44.7;
  // 접속교량은 아치 끝(회전축)에서 접근로 축까지 44.7 m 로 되돌아온다.
  const latOffsetAtArchEnd = vDot(vSub(archEndSouth, C), ra); // +3.62 m (오른쪽)
  const tArchEndSouthOnApproach = vDot(vSub(archEndSouth, south), ua);
  const tApproachSouth = tArchEndSouthOnApproach - Math.sqrt(Math.max(0, approachLen * approachLen - latOffsetAtArchEnd * latOffsetAtArchEnd));
  const appSouth = vAdd(south, vScale(ua, tApproachSouth));
  const southApproachLen = vLen(vSub(archEndSouth, appSouth));

  const farY = getGroundHeight(far[0], far[1]);
  const cityRampLen = vLen(vSub(south, far));
  const cityRamp = {
    id: 'cityRamp', start: far, end: south, axis: vNorm(vSub(south, far)),
    startY: farY, endY: approachY, length: cityRampLen,
    slope: (approachY - farY) / cityRampLen,
    startZone: getZoneAt(far[0], far[1]), endZone: getZoneAt(south[0], south[1]),
  };

  const existingBridge = {
    id: 'existingBridge', start: south, end: appSouth, y: approachY,
    length: vLen(vSub(appSouth, south)),
  };
  const southApproach = {
    id: 'southApproach', start: appSouth, end: archEndSouth, y: approachY,
    length: southApproachLen, width: SG.deckWidth,
  };

  // ── 북측 접속 목재교: archEndNorth → 전망대 남단 서측 모서리(접합면 u=−L/2, v=−2.5)
  const OR = OB.rot, OC = OB.center;
  const obsUV = (u, v) => [
    OC[0] + u * Math.cos(OR) + v * Math.sin(OR),
    OC[1] - u * Math.sin(OR) + v * Math.cos(OR),
  ];
  const connUV = OB.northConnectionUV || [-OB.length / 2, -2.5];
  const obsConn = obsUV(connUV[0], connUV[1]);
  const obsDeckY = yFromEL(OBSERVATORY_DECK_EL);
  const northLen = vLen(vSub(obsConn, archEndNorth));
  const northSlope = (obsDeckY - approachY) / northLen;
  const northDir = vNorm(vSub(obsConn, archEndNorth));
  const northBridge = {
    id: 'northTimberBridge', start: archEndNorth, end: obsConn, dir: northDir,
    startY: approachY, endY: obsDeckY, length: northLen, slope: northSlope,
    width: SG.deckWidth, obsConnectionUV: connUV.slice(),
  };

  // ── 스프링라인 콘크리트 기초 2기 (남: 지반 B 내부 / 북: 지반 A 내부)
  const foundationSize = { along: 4.4, across: 3.8, topCap: 0.45 };
  const foundations = [
    { id: 'springSouth', label: '선유교 남측 스프링 기초', center: springSouth, dir: ur, topYBase: springBaseY },
    { id: 'springNorth', label: '선유교 북측 스프링 기초', center: springNorth, dir: urNorth, topYBase: springBaseYNorth },
  ].map((f) => {
    const s = sampleSupport(f.center[0], f.center[1]);
    const corners = boxCorners(f.center, f.dir, foundationSize.along / 2, foundationSize.across / 2);
    const cornerZones = corners.map((c) => getZoneAt(c[0], c[1]));
    const groundY = s.groundY;
    const baseY = groundY - 1.5;                 // 지반 내부 매립 (≥ 0.5 m 이상)
    const capTopY = f.topYBase + foundationSize.topCap;
    return {
      id: f.id, label: f.label, center: f.center, dir: f.dir,
      topY: f.topYBase, capTopY, baseY, groundY,
      zone: s.zone, inRiver: s.inRiver,
      inPark: s.zone === 'B_yanghwa_park',
      inIsland: s.zone === 'A_seonyudo',
      inNorthBank: s.zone === 'C_north_bank',
      embedded: baseY <= groundY - 0.5 + EPS,
      corners, cornerZones,
      cornersOnLand: cornerZones.every((z) => z === s.zone),
      size: foundationSize,
    };
  });

  // ── 흰 원형강관 삼각 지지대 (스프링 파일캡 위: 수직 1 + 경사 2)
  function makeFrame(id, spring, capTopY, bridgeSeg, bridgeY0, bridgeY1) {
    const seg = [bridgeSeg[0], bridgeSeg[1]];
    const segLen = vLen(vSub(seg[1], seg[0]));
    const dir = vNorm(vSub(seg[1], seg[0]));
    const proj = projectToPolyline(seg, [0, segLen], spring);
    const yAt = (sAlong) => bridgeY0 + (bridgeY1 - bridgeY0) * Math.max(0, Math.min(1, sAlong / segLen));
    const structDepth = 1.3;
    const attach = (sAlong) => {
      const p = vAdd(seg[0], vScale(dir, Math.max(0, Math.min(segLen, sAlong))));
      return [p[0], yAt(sAlong) - structDepth, p[1]];
    };
    const base = [spring[0], capTopY, spring[1]];
    const d1 = Math.max(6, proj.s - 10.5);
    const d2 = Math.min(segLen - 1, proj.s + 10.5);
    const pipes = [
      { from: base, to: attach(proj.s), kind: 'vertical' },
      { from: base, to: attach(d1), kind: 'inclined' },
      { from: base, to: attach(d2), kind: 'inclined' },
    ].map((p) => ({ ...p, radius: 0.22, length: Math.hypot(p.to[0] - p.from[0], p.to[1] - p.from[1], p.to[2] - p.from[2]) }));
    return { id, spring, capTopY, pipes, projectionS: proj.s, segLen };
  }
  const frames = [
    makeFrame('frameSouth', springSouth, foundations[0].capTopY, [appSouth, archEndSouth], approachY, approachY),
    makeFrame('frameNorth', springNorth, foundations[1].capTopY, [archEndNorth, obsConn], approachY, obsDeckY),
  ];

  // ── 교각 목록 (남측 램프·육교·접속교량·북측 목재교)
  const piers = [];
  const addPier = (bridgeId, x, z, topY, idx) => {
    const s = sampleSupport(x, z);
    piers.push({
      id: `${bridgeId}_${idx}`, bridge: bridgeId, x, z, topY,
      baseY: s.baseY, groundY: s.groundY, zone: s.zone, inRiver: s.inRiver, embedded: s.embedded,
      height: topY - s.baseY,
    });
  };
  // 시내 램프: 5기
  [0.10, 0.28, 0.46, 0.64, 0.82].forEach((t, i) => {
    const p = vLerp(far, south, t);
    addPier('cityRamp', p[0], p[1], farY + (approachY - farY) * t - 0.6, i);
  });
  // 기존 육교: 20 m 간격 5기
  for (let k = 1; k <= 5; k++) {
    const s = Math.min(existingBridge.length - 4, k * 20 * (existingBridge.length / 105));
    const p = vAdd(south, vScale(ua, s));
    addPier('existingBridge', p[0], p[1], approachY - 0.6, k - 1);
  }
  // 남측 접속교량: 3기 (육지 1 + 수중 2)
  [0.22, 0.52, 0.80].forEach((t, i) => {
    const p = vLerp(appSouth, archEndSouth, t);
    addPier('southApproach', p[0], p[1], approachY - 0.6, i);
  });
  // 북측 목재교: 4기
  [0.14, 0.38, 0.62, 0.84].forEach((t, i) => {
    const p = vLerp(archEndNorth, obsConn, t);
    const y = approachY + (obsDeckY - approachY) * t;
    addPier('northTimberBridge', p[0], p[1], y - 0.5, i);
  });

  // 북 스프링 오버라이드 워프: s > archDeckHalf 구간만 북 스프링(이동·높이·회전)으로 부드럽게 휘어
  // 남측·보행 구간 |s| ≤ archDeckHalf 은 고정 → 북측 접속 목재교 연결점 archEndNorth 도 고정.
  // 미오버라이드(nsActive=false)면 기존 식 그대로 반환한다.
  const archPoint = (s) => {
    const bx = C[0] + s * ur[0], bz = C[1] + s * ur[1];
    if (!nsActive || s <= archDeckHalf) {
      return { x: bx, z: bz, EL: archEL(s), y: archY(s) };
    }
    let w = (s - archDeckHalf) / (halfSpan - archDeckHalf);
    w = Math.max(0, Math.min(1, w));
    w = w * w * (3 - 2 * w);
    const q = [bx - springNorthBase[0], bz - springNorthBase[1]];
    const qr = nsYawDeg !== 0 ? vRotate(q, nsYawDeg * DEG * w) : q;
    const EL = archEL(s) + nsDy * w;
    return {
      x: springNorthBase[0] + qr[0] + nsDx * w,
      z: springNorthBase[1] + qr[1] + nsDz * w,
      EL, y: yFromEL(EL),
    };
  };

  // 아치 거더 샘플 (s ∈ [−60, +60])
  const archSamples = [];
  const ARCH_N = 60;
  for (let i = 0; i <= ARCH_N; i++) {
    const s = -halfSpan + (2 * halfSpan * i) / ARCH_N;
    const a = archPoint(s);
    archSamples.push({ s, x: a.x, z: a.z, EL: a.EL, y: a.y });
  }
  const archWalkSamples = [];
  const NW = 40;
  for (let i = 0; i <= NW; i++) {
    const s = -archDeckHalf + (2 * archDeckHalf * i) / NW;
    const a = archPoint(s);
    archWalkSamples.push({ s, x: a.x, z: a.z, EL: a.EL, y: a.y });
  }

  return {
    meta: {
      name: SG.name,
      approachAxisUnit: ua, rightAxisUnit: ra,
      archAxisUnit: ur, archRightUnit: rr,
      archCenter: C, tCenterAlongApproach: tC,
      approachSpan: span,
      skewDeg: SG.skewDeg, archRotationDeg: rotationDeg,
      archR: R, archSpan: L, archRise: rise,
      crestEL, crestY, approachEL, approachY,
      springBaseEL, springBaseY, arcStartEL, arcStartY: archStartY,
      archDeckHalfSpan: archDeckHalf,
      archWalkLength: 2 * archDeckHalf,
      deckWidth: SG.deckWidth, deckHeight: SG.deckHeight, walkWidth: SG.walkWidth,
      springSouth, springNorth, springNorthBase, springBaseELNorth, springBaseYNorth,
      archEndSouth, archEndNorth,
    },
    overrides: ov || null,
    arcStartEL, archDeckHalf,
    archEL, archY, // 검증 스크립트가 직접 호출
    cityRamp, existingBridge, southApproach, northBridge,
    foundations, frames, piers, archSamples, archWalkSamples,
  };
}

// ═════════════════════════════════════════════════════════════════════════════
// 2. 선유도 전망대 (111.30 × 14.0 m) + 하강로 2개 (무장애 경사로 · 목재 계단)
// ═════════════════════════════════════════════════════════════════════════════
export function buildObservatoryLayout(ov = null) {
  const OB = ANCHORS.observatory;
  const YB = ANCHORS.yanghwaBridge;
  const C = OB.center.slice();
  const L = OB.length;
  const W = OB.width;
  const rot = OB.rot;
  const deckEL = OBSERVATORY_DECK_EL;
  const deckY = yFromEL(deckEL);
  const plateauY = getGroundHeight(C[0], C[1]);
  const slopeDir = [Math.cos(rot), -Math.sin(rot)];   // 로컬 +u (남서→북동)
  const crossDir = [Math.sin(rot), Math.cos(rot)];    // 로컬 +v (동남쪽 가장자리)
  const uv = (u, v) => [
    C[0] + u * Math.cos(rot) + v * Math.sin(rot),
    C[1] - u * Math.sin(rot) + v * Math.cos(rot),
  ];

  const corners = {
    SW: uv(-L / 2, -W / 2), SE: uv(-L / 2, W / 2),
    NW: uv(L / 2, -W / 2), NE: uv(L / 2, W / 2),
  };
  const edgeMidE = uv(0, W / 2);
  const edgeMidW = uv(0, -W / 2);

  // ── 지지 기둥 (데크 양쪽 가장자리, 약 12 m 간격) — 모두 지반 − 0.5 까지
  const columns = [];
  let colIdx = 0;
  for (let u = -L / 2 + 5.5; u <= L / 2 - 5.5 + 1e-6; u += 11.2) {
    for (const v of [-(W / 2 - 2.0), (W / 2 - 2.0)]) {
      const p = uv(u, v);
      const s = sampleSupport(p[0], p[1]);
      columns.push({
        id: `obsCol_${colIdx++}`, owner: 'deck', u, v, x: p[0], z: p[1],
        topY: deckY - 0.55, baseY: s.baseY, groundY: s.groundY, zone: s.zone, inRiver: s.inRiver,
        embedded: s.embedded, height: deckY - 0.55 - s.baseY,
      });
    }
  }

  // ── 편집 오버라이드 (미지정이면 anchors 기본값 — 사용자 편집 JSON 기본값 반영) ──
  const OVS = ov && ov.stair ? ov.stair : null;
  const OVR = ov && ov.ramp ? ov.ramp : null;

  // ── 하강로 1: 무장애 경사로 (동측 가장자리 → 남동 방향 S-곡선 → 공원 상부)
  const rampU = OVR ? numOr(OVR.u, OB.rampStartUV[0]) : OB.rampStartUV[0];
  const p0 = uv(rampU, OB.rampStartUV[1]);
  const outN = crossDir;                                 // 동측 가장자리 바깥 법선
  const p1Base = vAdd(p0, vScale(outN, 9.0));
  const p3Base = [-171.0, -80.0];
  const dSE = vNorm([1, 1]);
  const rampEndDx = OVR ? numOr(OVR.endDx, OB.rampEndDx || 0) : (OB.rampEndDx || 0);
  const rampEndDz = OVR ? numOr(OVR.endDz, OB.rampEndDz || 0) : (OB.rampEndDz || 0);
  const rampMidDx = OVR ? numOr(OVR.midDx, OB.rampMidDx || 0) : (OB.rampMidDx || 0);
  const rampMidDz = OVR ? numOr(OVR.midDz, OB.rampMidDz || 0) : (OB.rampMidDz || 0);
  const p3 = (rampEndDx !== 0 || rampEndDz !== 0) ? [p3Base[0] + rampEndDx, p3Base[1] + rampEndDz] : p3Base;
  const p2Base = vSub(p3, vScale(dSE, 10.0));
  // 중간 곡선 제어점: p1·p2 두 핸들을 같은 (midDx, midDz) 만큼 이동 → 곡선 중앙부가 그 방향으로 휜다
  const p1 = (rampMidDx !== 0 || rampMidDz !== 0) ? [p1Base[0] + rampMidDx, p1Base[1] + rampMidDz] : p1Base;
  const p2 = (rampMidDx !== 0 || rampMidDz !== 0) ? [p2Base[0] + rampMidDx, p2Base[1] + rampMidDz] : p2Base;
  const rampBez = cubicBezier(p0, p1, p2, p3, 64);
  const rampLen = rampBez.length;
  const rampDrop = deckY - plateauY;
  const rampGrade = rampDrop / rampLen;
  const rampWidth = OVR ? numOr(OVR.width, OB.rampWidth || 3.0) : (OB.rampWidth || 3.0);
  const rampDy = OVR ? numOr(OVR.dy, OB.rampDy || 0) : (OB.rampDy || 0);
  const rampStartY = rampDy !== 0 ? deckY + rampDy : deckY;
  const rampPts = rampBez.pts.map((p, i) => {
    const u = i / (rampBez.pts.length - 1);
    const sArc = rampBez.cum[i] / rampLen;
    return { u, x: p[0], z: p[1], y: rampStartY - rampDrop * sArc, s: rampBez.cum[i] };
  });
  const rampEnd = rampPts[rampPts.length - 1];
  const rampEndGroundY = getGroundHeight(rampEnd.x, rampEnd.z);
  const rampColumns = [];
  [0.16, 0.38, 0.60, 0.82].forEach((t, i) => {
    const u = t;
    const q = bezierAtArc(rampBez, u);
    const s = sampleSupport(q.p[0], q.p[1]);
    rampColumns.push({
      id: `rampCol_${i}`, owner: 'ramp', x: q.p[0], z: q.p[1],
      topY: rampStartY - rampDrop * u - 0.35, baseY: s.baseY, groundY: s.groundY,
      zone: s.zone, inRiver: s.inRiver, embedded: s.embedded,
      height: rampStartY - rampDrop * u - 0.35 - s.baseY,
    });
  });
  const ramp = {
    id: 'descentRamp', kind: 'accessible-ramp',
    bezier: { p0, p1, p2, p3 }, pts: rampPts, width: rampWidth,
    start: p0, end: [rampEnd.x, rampEnd.z], startY: rampStartY, endY: rampEnd.y,
    endGroundY: rampEndGroundY, length: rampLen, drop: rampDrop,
    averageGrade: rampGrade, maxGrade: rampGrade, // 호장 선형 배분 → 최대 = 평균
    columns: rampColumns,
    allPlateau: rampPts.every((q) => getZoneAt(q.x, q.z) === 'A_seonyudo' && getFieldAt(q.x, q.z, 'A_seonyudo') >= 34.6 - 1e-6),
  };

  // ── 하강로 2: 넓은 목재 계단 (경사로 바로 옆 동측 가장자리에서 직선 하강)
  const stairUVBase = OB.stairTopUV || [-8.0, W / 2];
  const stairU = OVS ? numOr(OVS.u, stairUVBase[0]) : stairUVBase[0];
  const stairUV = [stairU, stairUVBase[1]];
  const stairTop = uv(stairUV[0], stairUV[1]);
  const stairYawDeg = OVS ? numOr(OVS.yawDeg, OB.stairYawDeg || 0) : (OB.stairYawDeg || 0);
  const stairDir = stairYawDeg !== 0 ? vRotate(dSE, stairYawDeg * DEG) : dSE;
  const stairW = OVS ? numOr(OVS.width, OB.stairWidth || 5.2) : (OB.stairWidth || 5.2);
  const stairN = OVS ? Math.max(1, Math.round(numOr(OVS.steps, OB.stairSteps || 20))) : (OB.stairSteps || 20);
  const stairDy = OVS ? numOr(OVS.dy, OB.stairDy || 0) : (OB.stairDy || 0);
  const stairTopY = stairDy !== 0 ? deckY + stairDy : deckY;
  const stairBottomY = stairDy !== 0 ? plateauY + stairDy : plateauY;
  const totalDrop = stairTopY - stairBottomY;        // 기본 3.20
  const riser = totalDrop / stairN;                  // 기본 0.145 (3.20 / 22단)
  const stairRunOverride = OVS ? numOr(OVS.run, OB.stairRun || stairN * 0.32) : (OB.stairRun || stairN * 0.32);
  const stairRun = stairRunOverride;                 // 기본 6.80
  const tread = stairRun / stairN;                   // 기본 0.309
  const topLanding = 1.5;
  const bottomLanding = 1.6;
  const stairTotal = topLanding + stairRun + bottomLanding; // 기본 9.90
  const stepTopY = (k) => stairTopY - riser * (k + 1);
  const stairFoot = vAdd(stairTop, vScale(stairDir, stairTotal));
  const stairFootGroundY = getGroundHeight(stairFoot[0], stairFoot[1]);
  const stair = {
    id: 'descentStair', kind: 'timber-stair',
    top: stairTop, foot: stairFoot, dir: stairDir, width: stairW,
    topY: stairTopY, bottomY: stairBottomY, bottomGroundY: stairFootGroundY,
    steps: stairN, riser, tread, topLanding, bottomLanding, run: stairRun, totalRun: stairTotal,
    stepTopY, // 함수 (검증용)
    // 계단 지지대: 상단·중간·하단 (양쪽)
    columns: [1.2, topLanding + stairRun * 0.5, stairTotal - 1.0].flatMap((dAlong, i) => {
      const yTop = stairTopY - Math.min(totalDrop, Math.max(0, (dAlong - topLanding) / stairRun) * totalDrop) - 0.35;
      return [-1, 1].map((side) => {
        const c = vAdd(vAdd(stairTop, vScale(stairDir, dAlong)), vScale(vRight(stairDir), side * (stairW / 2 - 0.35)));
        const s = sampleSupport(c[0], c[1]);
        return {
          id: `stairCol_${i}_${side}`, owner: 'stair', x: c[0], z: c[1], topY: yTop,
          baseY: s.baseY, groundY: s.groundY, zone: s.zone, inRiver: s.inRiver,
          embedded: s.embedded, height: yTop - s.baseY,
        };
      });
    }),
    allPlateau: true,
  };
  for (let k = 0; k <= stairN; k++) {
    const d = topLanding + k * tread;
    const p = vAdd(stairTop, vScale(stairDir, d));
    const f = getFieldAt(p[0], p[1], 'A_seonyudo');
    if (getZoneAt(p[0], p[1]) !== 'A_seonyudo' || f < 34.6 - 1e-6) stair.allPlateau = false;
  }
  const footCheck = getFieldAt(stairFoot[0], stairFoot[1], 'A_seonyudo');
  if (getZoneAt(stairFoot[0], stairFoot[1]) !== 'A_seonyudo' || footCheck < 34.6 - 1e-6) stair.allPlateau = false;

  const allColumns = columns.concat(rampColumns, stair.columns);
  const connection = {
    uv: (OB.northConnectionUV || [-L / 2, -2.5]).slice(),
    point: uv((OB.northConnectionUV || [-L / 2, -2.5])[0], (OB.northConnectionUV || [-L / 2, -2.5])[1]),
    y: deckY,
  };

  // 라일링 개구부(데크 가장자리에서 열리는 구간): 동측 경사로 시작 · 동측 계단 상단 · 남서 접합면
  const gaps = {
    east: [
      { u0: rampU - rampWidth / 2 - 0.05, u1: rampU + rampWidth / 2 + 0.05, kind: 'ramp' },
      { u0: stairU - stairW / 2, u1: stairU + stairW / 2, kind: 'stair' },
    ],
    south: [{ v0: connection.uv[1] - 2.3, v1: connection.uv[1] + 2.3, kind: 'timberBridge' }],
  };

  return {
    meta: {
      name: OB.name, center: C, length: L, width: W, rot,
      deckEL, deckY, plateauY, clearance: deckY - plateauY,
      slopeDir, crossDir,
      corners, edgeMidE, edgeMidW, connection,
    },
    overrides: ov || null,
    uv, corners, edgeMidE, edgeMidW,
    ramp, stair, columns, gaps, connection,
    allColumns,
    yaw: rot,
  };
}

// ═════════════════════════════════════════════════════════════════════════════
// 3. 양화대교 — 8차선(4+4) + 포켓 2곳 + 진입·순환로 동선 + 북단 연장·교각
// ═════════════════════════════════════════════════════════════════════════════
export function buildYanghwaLayout() {
  const YB = ANCHORS.yanghwaBridge;
  const CP = ANCHORS.checkpoint;
  const deckEL = YB.deckEL != null ? YB.deckEL : YB.deckELProvisional;
  const deckY = yFromEL(deckEL);
  const plateauY = getGroundHeight(CP.center[0], CP.center[1]); // 선유도 공원 상부 y +13.80

  // 북측 연장: 마지막 구간 방향으로 진행하며 지반 C field ≥ target(10 m) 되는 지점까지
  function extendToLand(pts, atStart, targetField) {
    const a = atStart ? pts[0] : pts[pts.length - 1];
    const b = atStart ? pts[1] : pts[pts.length - 2];
    const dir = vNorm(vSub(a, b)); // 끝에서 바깥 방향
    let ext = 0;
    for (; ext <= 600; ext += 0.5) {
      const p = vAdd(a, vScale(dir, ext));
      if (getZoneAt(p[0], p[1]) === 'C_north_bank' && getFieldAt(p[0], p[1], 'C_north_bank') >= targetField) {
        return { point: p, ext, dir };
      }
    }
    return { point: vAdd(a, vScale(dir, ext)), ext, dir };
  }

  const targetField = YB.northLandingField != null ? YB.northLandingField : 10.0;
  const eastPtsBase = YB.eastDeck.map((p) => p.slice());   // 남→북
  const westPtsBase = YB.westDeck.map((p) => p.slice());   // 북→남
  const eastExt = extendToLand(eastPtsBase, false, targetField);
  const westExt = extendToLand(westPtsBase, true, targetField);
  const eastPts = eastPtsBase.concat([eastExt.point]);
  const westPts = [westExt.point].concat(westPtsBase);
  const eastCum = polylineCum(eastPts);
  const westCum = polylineCum(westPts);
  const ew = { eastPtsBase, westPtsBase, eastExt, westExt };

  // 기준 정점(포켓 station 0) 찾기
  function makeDeck(id, pts, cum, refPoint, ext) {
    let refIdx = 0, best = Infinity;
    for (let i = 0; i < pts.length; i++) {
      const d = vLen(vSub(pts[i], refPoint));
      if (d < best) { best = d; refIdx = i; }
    }
    const refS = cum[refIdx];
    const length = cum[cum.length - 1];
    const southEnd = id === 'east' ? pts[0] : pts[pts.length - 1];
    const northEnd = id === 'east' ? pts[pts.length - 1] : pts[0];
    const sZone = getZoneAt(southEnd[0], southEnd[1]);
    const nZone = getZoneAt(northEnd[0], northEnd[1]);
    return {
      id, pts, cum, refIdx, refS, refPoint, length,
      stationToAbs: (s) => refS + s,
      absToStation: (sa) => sa - refS,
      southEnd, northEnd, southZone: sZone, northZone: nZone,
      southField: getFieldAt(southEnd[0], southEnd[1], sZone),
      northField: nZone === 'C_north_bank' ? getFieldAt(northEnd[0], northEnd[1], nZone) : 0,
      extension: ext,
      at: (s, lat = 0) => polylineAt(pts, cum, refS + s, lat),
      dirAt: (s) => polylineDirAt(pts, cum, refS + s),
    };
  }
  const east = makeDeck('east', eastPts, eastCum, YB.eastDeck[YB.deckRefEastIndex], eastExt);
  const west = makeDeck('west', westPts, westCum, YB.westDeck[YB.deckRefWestIndex], westExt);

  // ── 차로·횡단면 상수
  const laneW = YB.laneWidth || 3.5;
  const lanesPerDeck = YB.lanesPerDeck || 4;
  const cwHalf = YB.carriagewayHalfWidth || laneW * lanesPerDeck / 2; // 7.0
  const outerEdge = YB.outerEdgeLat || 11.3;
  const innerEdge = YB.innerEdgeLat || -7.3;
  const pocketLatOut = YB.pocketLatOut || 10.45;
  const pocketNose = YB.pocketNoseLat || 8.5;
  const medianLat = -(YB.deckCenterGap || 15.4) / 2; // −7.7 (동측 덱 기준 중앙분리대 중심)

  // ── 포켓 2곳 (+1차선 테이퍼드)
  const pocketSpecs = [
    { id: 'gate', deck: 'west', s0: YB.pocketWest[0], s1: YB.pocketWest[1] - 11.0, s2: YB.pocketWest[1] - 4.5, s3: YB.pocketWest[1], latIn: cwHalf, latOut: pocketLatOut, nose: pocketNose },
    { id: 'cp', deck: 'east', s0: YB.pocketEast[0], s1: YB.pocketEast[0] + 10.0, s2: YB.pocketEast[1] - 12.0, s3: YB.pocketEast[1], latIn: cwHalf, latOut: pocketLatOut, nose: pocketNose },
  ];
  const ss = (t) => { const a = Math.max(0, Math.min(1, t)); return a * a * (3 - 2 * a); };
  const pocketEdge = (pk, s) => {
    if (s < pk.s0 || s > pk.s3) return null;
    if (s < pk.s1) return pk.nose + (pk.latOut - pk.nose) * ss((s - pk.s0) / (pk.s1 - pk.s0));
    if (s <= pk.s2) return pk.latOut;
    return pk.latOut - (pk.latOut - pk.nose) * ss((s - pk.s2) / (pk.s3 - pk.s2));
  };
  const pockets = pocketSpecs.map((pk) => {
    const deck = pk.deck === 'east' ? east : west;
    const midS = (pk.s1 + pk.s2) / 2;
    const pMid = deck.at(midS, pk.latOut);
    const pIn = deck.at(midS, pk.latIn);
    return { ...pk, midStation: midS, center: deck.at(midS, (pk.latIn + pk.latOut) / 2), edge: (s) => pocketEdge(pk, s) };
  });

  // ── 검문소 접근 데크 · 풋프린트 플레이트 · 순환로 연결
  const cpProj = projectToPolyline(east.pts, east.cum, CP.center);
  const cpStation = east.absToStation(cpProj.s);       // ≈ −11.38
  const cpLat = cpProj.lat;                            // ≈ +17.89
  const cpCenter = CP.center.slice();
  const cpRot = CP.rot;
  const cpSize = CP.size;                              // [8.4 (u, 데크쪽), 34.4 (v, 데크 평행)]
  const cpNearLat = cpLat - cpSize[0] / 2;             // ≈ 13.69 (건물 가까운 면)
  const cpAccess = {
    id: 'checkpointAccessDeck',
    openingHalf: (YB.checkpointAccess && YB.checkpointAccess.openingHalf) || 2.5,
    s0: cpStation - ((YB.checkpointAccess && YB.checkpointAccess.openingHalf) || 2.5),
    s1: cpStation + ((YB.checkpointAccess && YB.checkpointAccess.openingHalf) || 2.5),
    latIn: (YB.checkpointAccess && YB.checkpointAccess.latIn) || 9.7,
    latOut: cpNearLat,
    y: deckY,
    stations: [cpStation - 2.5, cpStation, cpStation + 2.5],
    endpoints: [east.at(cpStation - 2.5, cpNearLat), east.at(cpStation + 2.5, cpNearLat)],
  };
  // 지원 기둥 2기 (바깥 모서리)
  cpAccess.columns = [-1, 1].map((side, i) => {
    const p = east.at(cpStation + side * 2.2, cpNearLat - 0.4);
    const s = sampleSupport(p[0], p[1]);
    return { id: `cpAccessCol_${i}`, owner: 'checkpointAccess', x: p[0], z: p[1], topY: deckY - 0.45, baseY: s.baseY, groundY: s.groundY, zone: s.zone, inRiver: s.inRiver, embedded: s.embedded, height: deckY - 0.45 - s.baseY };
  });
  const cpUV = (u, v) => [cpCenter[0] + u * Math.cos(cpRot) + v * Math.sin(cpRot), cpCenter[1] - u * Math.sin(cpRot) + v * Math.cos(cpRot)];
  const cpCorners = [cpUV(-cpSize[0] / 2, -cpSize[1] / 2), cpUV(cpSize[0] / 2, -cpSize[1] / 2), cpUV(cpSize[0] / 2, cpSize[1] / 2), cpUV(-cpSize[0] / 2, cpSize[1] / 2)];
  const cpPlateGroundY = getGroundHeight(cpCenter[0], cpCenter[1]);
  const cpCornerGrounds = cpCorners.map((c) => getGroundHeight(c[0], c[1]));
  const cpMinCornerGround = Math.min(...cpCornerGrounds);
  const cpPlateTopY = cpPlateGroundY + 0.12;
  const cpPlateBaseY = Math.min(cpPlateTopY - ((YB.checkpointPlate && YB.checkpointPlate.thickness) || 0.25), cpMinCornerGround - 0.25);
  const checkpointPlate = {
    id: 'checkpointFootprintPlate', center: cpCenter, rot: cpRot, size: cpSize.slice(),
    thickness: cpPlateTopY - cpPlateBaseY,
    topY: cpPlateTopY, baseY: cpPlateBaseY, groundY: cpPlateGroundY,
    minCornerGroundY: cpMinCornerGround, cornerGrounds: cpCornerGrounds,
    embedded: cpPlateBaseY <= cpMinCornerGround + 1e-6,
    corners: cpCorners,
    zone: getZoneAt(cpCenter[0], cpCenter[1]),
    purpose: '3단계 수도양화검문소 건물 본체 전 기준 풋프린트 슬래브',
  };

  // 동측 순환로 연결선: CP-local u,v → 지반 높이를 따라가는 ribbon (검문소 동측 → 동편 순환로)
  const cpLinkUV = YB.cpLinkUV || [[4.2, 6.6], [11.8, 6.6], [17.2, 6.35], [22.4, 6.8], [28.2, 7.6]];
  const cpLinkPts = cpLinkUV.map((uvp) => {
    const p = cpUV(uvp[0], uvp[1]);
    const zone = getZoneAt(p[0], p[1]);
    return { u: uvp[0], v: uvp[1], x: p[0], z: p[1], zone, y: zone === ZONE_RIVER ? WATER_Y : getGroundHeight(p[0], p[1]) };
  });
  const cpLink = {
    id: 'checkpointEastLoopLink', points: cpLinkPts, width: YB.cpLinkWidth || 4.6,
    length: (() => { let L = 0; for (let i = 0; i < cpLinkPts.length - 1; i++) L += Math.hypot(cpLinkPts[i + 1].x - cpLinkPts[i].x, cpLinkPts[i + 1].z - cpLinkPts[i].z); return L; })(),
  };

  // 동편 순환로 (지반 높이를 따라가는 ribbon, V14_LOOP 참조 정렬을 1:1 지형에 맞춰 drape)
  const loopBase = YB.eastLoop || [];
  const eastLoopPts = loopBase.map((p) => {
    const zone = getZoneAt(p[0], p[1]);
    return { x: p[0], z: p[1], zone, y: zone === ZONE_RIVER ? WATER_Y : getGroundHeight(p[0], p[1]) };
  });
  const eastLoop = {
    id: 'eastLoopWalk', points: eastLoopPts, width: YB.eastLoopWidth || 4.6,
    length: (() => { let L = 0; for (let i = 0; i < eastLoopPts.length - 1; i++) L += Math.hypot(eastLoopPts[i + 1].x - eastLoopPts[i].x, eastLoopPts[i + 1].z - eastLoopPts[i].z); return L; })(),
  };

  // ── 정문 진출입 경사로: westDeck 게이트 포켓(버스베이) → 공원 상부(관리사무소 북동 광장)
  //    v3.1: 온실 2동·수질정화원을 북측으로 우회해 관리사무소 북동 광장(182, 122)에 착지
  const GR = YB.gateRamp || { deck: 'W', station: -35.06, lat: 10.9, width: 3.0, landing: [182.0, 122.0], leave: 10.0, approach: [15.5, 10.0] };
  const gateDeck = GR.deck === 'W' ? west : east;
  const gateStart = gateDeck.at(GR.station, GR.lat);
  const gateStartDir = gateDeck.dirAt(GR.station);
  const gateStartRight = vRight(gateStartDir);
  const gateLanding = GR.landing.slice();
  const gateP0 = gateStart;
  const gateP1 = vAdd(gateP0, vScale(gateStartRight, GR.leave != null ? GR.leave : 10.0));
  const gateP3 = gateLanding;
  const gateP2 = [gateP3[0] + (GR.approach ? GR.approach[0] : 15.5), gateP3[1] + (GR.approach ? GR.approach[1] : 10.0)];
  const gateBez = cubicBezier(gateP0, gateP1, gateP2, gateP3, 72);
  const gateLen = gateBez.length;
  const gateDrop = deckY - plateauY;
  const gateGrade = gateDrop / gateLen;
  const gatePts = gateBez.pts.map((p, i) => {
    const u = i / (gateBez.pts.length - 1);
    const sArc = gateBez.cum[i] / gateLen;
    return { u, x: p[0], z: p[1], y: deckY - gateDrop * sArc, s: gateBez.cum[i] };
  });
  const gateEnd = gatePts[gatePts.length - 1];
  const gateEndGroundY = getGroundHeight(gateEnd.x, gateEnd.z);
  const gateWidth = GR.width || 3.0;
  const gateColumns = [];
  [0.15, 0.35, 0.55, 0.75, 0.93].forEach((t, i) => {
    const q = bezierAtArc(gateBez, t);
    const s = sampleSupport(q.p[0], q.p[1]);
    gateColumns.push({
      id: `gateRampCol_${i}`, owner: 'gateRamp', x: q.p[0], z: q.p[1],
      topY: deckY - gateDrop * t - 0.35, baseY: s.baseY, groundY: s.groundY,
      zone: s.zone, inRiver: s.inRiver, embedded: s.embedded,
      height: deckY - gateDrop * t - 0.35 - s.baseY,
    });
  });
  const gateRamp = {
    id: 'gateAccessRamp', kind: 'park-gate-ramp',
    deck: gateDeck.id, station: GR.station, start: gateStart, end: gateLanding,
    bezier: { p0: gateP0, p1: gateP1, p2: gateP2, p3: gateP3 }, pts: gatePts,
    width: gateWidth, startY: deckY, endY: gateEnd.y, endGroundY: gateEndGroundY,
    length: gateLen, drop: gateDrop, averageGrade: gateGrade, maxGrade: gateGrade,
    columns: gateColumns,
    crossesRiver: gatePts.some((q) => getZoneAt(q.x, q.z) === ZONE_RIVER),
  };

  // ── 정문 진입 차도 (v3.7) — 인도(게이트 경사로)와 나란히 분리된 아스팔트 차량 진입로 ──
  //    · 서측 덱 정문 포켓 남단(차로 가장자리 lat 7.0 ↔ 바깥 가장자리 11.3 횡단 진입 목)에서 출발하는 3차 베지어
  //    · 덱 위 평탄 구간(포켓·인도 횡단)은 성토 정상 가장자리(lat flatLat)까지 유지 → 그 뒤부터 완만 하강(≤12%)
  //    · 인도 곡선 남측을 나란히 달리며(가장자리 이격 > 0), 착지: 공원 평탄면(y 13.80) 관리사무소 앞 차량 광장
  //    · 인도는 별도 보행 정문 광장으로 연결 — 두 길은 중앙대(gateMedian)로 분리
  const GRD = (YB.gateRoad) || {};
  const roadWidth = GRD.width != null ? GRD.width : 4.0;
  const roadHalf = roadWidth / 2;
  const roadCurb = GRD.curb != null ? GRD.curb : 0.22;
  const roadCurbH = GRD.curbH != null ? GRD.curbH : 0.16;
  const roadSlabT = GRD.slabT != null ? GRD.slabT : 0.45;
  const roadHalfTotal = roadHalf + roadCurb;
  const roadStartStation = GRD.startStation != null ? GRD.startStation : -30.4;
  const roadStartLat = GRD.startLat != null ? GRD.startLat : 9.22;
  const roadFlatLat = GRD.flatLat != null ? GRD.flatLat : 10.6;
  const roadStartY = GRD.startY != null ? GRD.startY : deckY + 0.10;
  const roadEndY = GRD.endY != null ? GRD.endY : plateauY + 0.06;
  const roadP0 = west.at(roadStartStation, roadStartLat);
  const roadH1 = (GRD.h1Deg != null ? GRD.h1Deg : 188.0) * DEG;
  const roadH2 = (GRD.h2Deg != null ? GRD.h2Deg : 226.0) * DEG;
  const roadP1 = vAdd(roadP0, vScale([Math.cos(roadH1), Math.sin(roadH1)], GRD.k1 != null ? GRD.k1 : 11.0));
  const roadP3 = (GRD.landing || [179.64, 125.95]).slice();
  const roadP2 = vSub(roadP3, vScale([Math.cos(roadH2), Math.sin(roadH2)], GRD.k2 != null ? GRD.k2 : 16.0));
  const roadBez = cubicBezier(roadP0, roadP1, roadP2, roadP3, 72);
  const roadCumZ = roadBez.cum;
  const roadLen = roadBez.length;
  let roadFlatLen = 0;
  for (let i = 0; i < roadBez.pts.length; i++) {
    const pr = projectToPolyline(west.pts, west.cum, roadBez.pts[i]);
    if (pr.lat >= roadFlatLat) { roadFlatLen = roadCumZ[i]; break; }
  }
  const roadPts = roadBez.pts.map((c, i) => {
    const s = roadCumZ[i];
    const y = s <= roadFlatLen ? roadStartY : roadStartY - (roadStartY - roadEndY) * (s - roadFlatLen) / Math.max(1e-9, roadLen - roadFlatLen);
    return { u: s / roadLen, x: c[0], z: c[1], y, s };
  });
  const roadDrop = roadStartY - roadEndY;
  const roadGrade = roadDrop / (roadLen - roadFlatLen);
  const roadEnd = roadPts[roadPts.length - 1];
  const roadEndGroundY = getGroundHeight(roadEnd.x, roadEnd.z);
  const roadXZ = roadPts.map((p) => [p.x, p.z]);
  const roadRights = roadPts.map((p, i) => {
    const a = roadPts[Math.max(0, i - 1)], b = roadPts[Math.min(roadPts.length - 1, i + 1)];
    const dx = b.x - a.x, dz = b.z - a.z, dl = Math.hypot(dx, dz) || 1;
    return [-dz / dl, dx / dl];                  // 진행 오른쪽(북측) 단위법선
  });
  const roadDirAt = (i) => vNorm(vSub([roadPts[Math.min(roadPts.length - 1, i + 1)].x, roadPts[Math.min(roadPts.length - 1, i + 1)].z], [roadPts[Math.max(0, i - 1)].x, roadPts[Math.max(0, i - 1)].z]));
  const roadYAt = (x, z) => {
    const pr = projectToPolyline(roadXZ, roadCumZ, [x, z]);
    const cs = Math.max(0, Math.min(roadLen, pr.s));
    for (let i = 0; i < roadPts.length - 1; i++) {
      if (cs <= roadPts[i + 1].s + 1e-9) {
        const f = (cs - roadPts[i].s) / Math.max(1e-9, roadPts[i + 1].s - roadPts[i].s);
        return roadPts[i].y + (roadPts[i + 1].y - roadPts[i].y) * f;
      }
    }
    return roadEnd.y;
  };
  // 인도·차도 사이 분리 중앙대 — 인도 남측 가장자리(1.5) ↔ 차도 북측 연석 바깥(halfTotal)을 잇는 가변 폭 띠
  const gateLefts = gatePts.map((p, i) => {
    const a = gatePts[Math.max(0, i - 1)], b = gatePts[Math.min(gatePts.length - 1, i + 1)];
    const dx = b.x - a.x, dz = b.z - a.z, dl = Math.hypot(dx, dz) || 1;
    return [dz / dl, -dx / dl];                  // 진행 왼쪽(남측) 단위법선
  });
  const medEdgeA = [], medEdgeB = [], medYA = [], medYB = [];
  let medStartIdx = -1, medEndIdx = -1;
  for (let i = 0; i < gatePts.length; i++) {
    let kBest = 0, dBest = Infinity;
    for (let k = 0; k < roadPts.length; k++) { const d = Math.hypot(gatePts[i].x - roadPts[k].x, gatePts[i].z - roadPts[k].z); if (d < dBest) { dBest = d; kBest = k; } }
    const pxN = roadPts[kBest].x + roadRights[kBest][0] * roadHalfTotal, pzN = roadPts[kBest].z + roadRights[kBest][1] * roadHalfTotal;
    const ax = gatePts[i].x + gateLefts[i][0] * (gateWidth / 2), az = gatePts[i].z + gateLefts[i][1] * (gateWidth / 2);
    const gap = Math.hypot(pxN - ax, pzN - az);
    // 중앙대 후보 구간: 인도가 덱을 벗어난 뒤(~s 7 m)부터 착지 전(~s len−8 m), 이격 0.4~2.4 m
    if (gatePts[i].s >= 7.0 && gatePts[i].s <= gateLen - 8.0 && gap >= 0.4 && gap <= 2.4 && dBest < 12) {
      medEdgeA.push([ax, az]); medEdgeB.push([pxN, pzN]);
      medYA.push(gatePts[i].y + 0.20); medYB.push(gatePts[i].y + 0.20);
      if (medStartIdx < 0) medStartIdx = i;
      medEndIdx = i;
    } else if (medStartIdx >= 0 && medEdgeA.length > 1 && !(gatePts[i].s <= gateLen - 8.0)) {
      break;
    }
  }
  const medCount = medEdgeA.length;
  let medianWidthSum = 0, medianMin = Infinity, medianMax = 0;
  for (let i = 0; i < medCount; i++) { const w = Math.hypot(medEdgeB[i][0] - medEdgeA[i][0], medEdgeB[i][1] - medEdgeA[i][1]); medianWidthSum += w; if (w < medianMin) medianMin = w; if (w > medianMax) medianMax = w; }
  const gateMedian = {
    edgeA: medEdgeA, edgeB: medEdgeB, ysA: medYA, ysB: medYB,
    count: medCount, thickness: 0.72,
    width: medCount ? medianWidthSum / medCount : 0, minWidth: medCount ? medianMin : 0, maxWidth: medianMax,
  };
  // 차도 남측(외곽) 가드레일 — 덱을 벗어난 지점부터 착지 전까지
  let iGuard = roadPts.findIndex((p) => p.s >= roadFlatLen - 0.1);
  if (iGuard < 1) iGuard = 1;
  const guardLine = [], guardYs = [];
  for (let i = iGuard; i < roadPts.length; i++) {
    guardLine.push([roadPts[i].x - roadRights[i][0] * (roadHalfTotal - 0.05), roadPts[i].z - roadRights[i][1] * (roadHalfTotal - 0.05)]);
    guardYs.push(roadPts[i].y);
  }
  // 교각 벤트 (도로 슬래브 하부 — 2주식 + 가로 캡보)
  const bents = [];
  [0.14, 0.25, 0.36, 0.47, 0.58, 0.69, 0.80, 0.91].forEach((t, bi) => {
    const s = t * roadLen;
    let k = 0;
    while (k < roadPts.length - 2 && roadPts[k + 1].s < s) k++;
    const f = (s - roadPts[k].s) / Math.max(1e-9, roadPts[k + 1].s - roadPts[k].s);
    const cx = roadPts[k].x + (roadPts[k + 1].x - roadPts[k].x) * f;
    const cz = roadPts[k].z + (roadPts[k + 1].z - roadPts[k].z) * f;
    const cy = roadPts[k].y + (roadPts[k + 1].y - roadPts[k].y) * f;
    const dir = roadDirAt(k);
    const r = [-dir[1], dir[0]];
    const cols = [];
    for (const side of [-1, 1]) {
      const x = cx + r[0] * side * 1.5, z = cz + r[1] * side * 1.5;
      const sup = sampleSupport(x, z);
      const topY = cy - roadSlabT - 0.02;
      if (topY - sup.baseY > 0.25) cols.push({ x, z, topY, baseY: sup.baseY, groundY: sup.groundY, zone: sup.zone, inRiver: sup.inRiver, embedded: sup.embedded, height: topY - sup.baseY });
    }
    if (cols.length) bents.push({ id: `gateRoadBent_${bi}`, owner: 'gateRoad', x: cx, z: cz, y: cy, dir, clearance: cy - roadSlabT - getGroundHeight(cx, cz), cols });
  });
  const roadColumns = bents.flatMap((bt) => bt.cols);
  // 차량 광장(아스팔트) · 보행 정문 광장(화강암) · 상징 안내판 · 볼라드
  const FCT = GRD.forecourt || { x0: 168.2, x1: 182.4, z0: 122.9, z1: 131.2 };
  const forecourtTopY = plateauY + 0.06;
  const forecourt = {
    id: 'gateVehicleForecourt', kind: 'vehicle-forecourt',
    x0: FCT.x0, x1: FCT.x1, z0: FCT.z0, z1: FCT.z1,
    center: [(FCT.x0 + FCT.x1) / 2, (FCT.z0 + FCT.z1) / 2], size: [FCT.x1 - FCT.x0, FCT.z1 - FCT.z0],
    topY: forecourtTopY, thickness: 0.08, zone: getZoneAt((FCT.x0 + FCT.x1) / 2, (FCT.z0 + FCT.z1) / 2),
    parkingBayCount: 2,
  };
  {
    // 장애인·방문자 주차면 2칸 — 남서쪽 열(흰 선: 구분 3본 + 뒤쪽 마감 1본). 차도 착지부는 동쪽에 비워 둔다
    const bx0 = 170.0, bx1 = 176.6, bz0 = 126.4, bz1 = 130.8, n = 2;
    forecourt.bays = { x0: bx0, x1: bx1, z0: bz0, z1: bz1, count: n };
    forecourt.bayLines = [];
    for (let i = 0; i <= n; i++) {
      const x = bx0 + (bx1 - bx0) * (i / n);
      forecourt.bayLines.push({ a: [x, bz0], b: [x, bz1] });
    }
    forecourt.bayLines.push({ a: [bx0, bz1], b: [bx1, bz1] });
  }
  const PLZ = GRD.plaza || { main: { x0: 174.0, x1: 183.0, z0: 119.3, z1: 122.9 }, link: { x0: 167.5, x1: 174.0, z0: 121.6, z1: 123.4 } };
  const walkPlaza = {
    id: 'gateWalkPlaza', kind: 'pedestrian-plaza',
    main: { ...PLZ.main }, link: { ...PLZ.link },
    topY: plateauY + 0.04, thickness: 0.12,
  };
  const SG = GRD.sign || { x: 177.6, z: 122.75, rotY: 0, title: '선유도공원', sub: 'Seonyudo Park · 정문' };
  const entranceSign = { x: SG.x, z: SG.z, y: walkPlaza.topY, rotY: SG.rotY || 0, title: SG.title || '선유도공원', sub: SG.sub || 'Seonyudo Park' };
  const bollards = (GRD.bollards || []).map((b) => ({ x: b[0], z: b[1], y: forecourtTopY, zone: getZoneAt(b[0], b[1]) }));
  // 덱 바깥 난간 개구부(차도 진입 목이 횡단하는 구간)
  let gapS0 = Infinity, gapS1 = -Infinity;
  for (let s = -45; s <= -20; s += 0.2) {
    const p = west.at(s, outerEdge);
    if (projectToPolyline(roadXZ, roadCumZ, p).d <= roadHalfTotal + 0.18) { if (s < gapS0) gapS0 = s; if (s > gapS1) gapS1 = s; }
  }
  const roadDeckGap = Number.isFinite(gapS0) ? [gapS0 - 0.15, gapS1 + 0.15] : null;
  // 인도↔차도 최소 이격(가장자리 기준) 및 덱 위 진입 목 위치
  const gateXZ = gatePts.map((p) => [p.x, p.z]);
  const gateCumZ = polylineCum(gateXZ);
  let roadSeparation = Infinity;
  for (const p of roadPts) roadSeparation = Math.min(roadSeparation, projectToPolyline(gateXZ, gateCumZ, [p.x, p.z]).d - gateWidth / 2 - roadHalf);
  const roadStartProj = projectToPolyline(west.pts, west.cum, roadP0);
  const roadEdgeS0 = vSub(roadP0, vScale(roadRights[0], roadHalfTotal));
  const roadEdgeN0 = vAdd(roadP0, vScale(roadRights[0], roadHalfTotal));
  const projS0 = projectToPolyline(west.pts, west.cum, roadEdgeS0);
  const projN0 = projectToPolyline(west.pts, west.cum, roadEdgeN0);
  const startEdges = {
    south: roadEdgeS0, north: roadEdgeN0,
    southDeck: { station: west.absToStation(projS0.s), lat: projS0.lat },
    northDeck: { station: west.absToStation(projN0.s), lat: projN0.lat },
  };
  const gateRoad = {
    id: 'gateVehicleRoad', kind: 'park-gate-road',
    deck: 'W', width: roadWidth, halfWidth: roadHalf, curb: roadCurb, curbH: roadCurbH, slabT: roadSlabT,
    halfTotal: roadHalfTotal, flatLat: roadFlatLat,
    bezier: { p0: roadP0, p1: roadP1, p2: roadP2, p3: roadP3 },
    start: roadP0.slice(), startDeck: { station: west.absToStation(roadStartProj.s), lat: roadStartProj.lat }, startEdges,
    end: [roadEnd.x, roadEnd.z], startY: roadStartY, endY: roadEnd.y, endGroundY: roadEndGroundY,
    length: roadLen, flatLen: roadFlatLen, drop: roadDrop, averageGrade: roadGrade, maxGrade: roadGrade,
    pts: roadPts, dirAt: roadDirAt, yAt: roadYAt,
    median: gateMedian, guardrail: { pts: guardLine, ys: guardYs }, bents, columns: roadColumns,
    forecourt, walkPlaza, entranceSign, bollards, deckGap: roadDeckGap,
    separation: roadSeparation,
    crossesRiver: roadPts.some((q) => getZoneAt(q.x, q.z) === ZONE_RIVER),
  };

  // ── 교각: 두 덱 본선을 따라 약 46 m 간격 + 양단 교대(abutment)
  //    v2.1: 양화대교 교차부 성토 둔덕(상판−0.45 m)에 파묻혀 노출 높이 ≤ 0.2 m 인 육지 교각은 생략
  //    (yanghwaBridge.js 빌더의 `if (h <= 0.2) continue` 와 동일 기준 — 지반 매립/부유 0 단언 유지)
  const piers = [];
  const addPier = (deckId, x, z, topY, idx) => {
    const s = sampleSupport(x, z);
    if (!s.inRiver && topY - s.baseY <= 0.2) return;
    piers.push({
      id: `${deckId}_pier_${idx}`, bridge: deckId, x, z, topY,
      baseY: s.baseY, groundY: s.groundY, zone: s.zone, inRiver: s.inRiver, embedded: s.embedded,
      height: topY - s.baseY,
    });
  };
  const PIER_SPACING = 46.0;
  for (const deck of [east, west]) {
    let k = 0;
    for (let sa = 24; sa <= deck.length - 18; sa += PIER_SPACING) {
      const p = polylineAt(deck.pts, deck.cum, sa, 0);
      addPier(deck.id, p[0], p[1], deckY - 1.2, k++);
    }
  }
  // 양단 교대(abutment): 남단·북단 (지반에 박힘)
  const abutments = [];
  const addAbut = (deck, endPt, endDirOut, id) => {
    const center = vAdd(endPt, vScale(endDirOut, -1.5)); // 덱 안쪽 1.5 m
    const s = sampleSupport(center[0], center[1]);
    abutments.push({
      id, bridge: deck.id, center, topY: deckY - 1.2, baseY: s.groundY - 0.5,
      groundY: s.groundY, zone: s.zone, inRiver: s.inRiver,
      embedded: s.groundY - 0.5 <= s.groundY - 0.5 + 1e-9 && !s.inRiver,
      endPoint: endPt, endZone: getZoneAt(endPt[0], endPt[1]),
      endField: getZoneAt(endPt[0], endPt[1]) === ZONE_RIVER ? 0 : getFieldAt(endPt[0], endPt[1], getZoneAt(endPt[0], endPt[1])),
    });
  };
  addAbut(east, east.southEnd, vScale(east.dirAt(east.absToStation(0)), -1), 'eastSouthAbutment');
  addAbut(east, east.northEnd, eastExt.dir, 'eastNorthAbutment');
  addAbut(west, west.southEnd, vScale(west.dirAt(west.absToStation(0)), -1), 'westSouthAbutment');
  addAbut(west, west.northEnd, westExt.dir, 'westNorthAbutment');

  // ── 중앙분리대: 동측 덱 왼쪽 가장자리(lat −7.7)를 따라 서측 덱이 존재하는 구간
  const westNorthProj = projectToPolyline(east.pts, east.cum, west.northEnd);
  const median = {
    lat: medianLat, width: 0.78, height: 0.9,
    sStart: east.absToStation(4.0),
    sEnd: east.absToStation(Math.min(east.length - 4, westNorthProj.s)),
  };

  // ── 차선 수: 덱 2 × 4차선 = 8차선
  const laneCount = 2 * lanesPerDeck;

  const endInfo = (p) => {
    const zone = getZoneAt(p[0], p[1]);
    return {
      x: p[0], z: p[1], zone,
      inSouthLand: zone === 'B_yanghwa_park' || zone === 'B2_south_city',
      inIsland: zone === 'A_seonyudo',
      inNorthBank: zone === 'C_north_bank',
      field: zone === ZONE_RIVER ? 0 : getFieldAt(p[0], p[1], zone),
      groundY: zone === ZONE_RIVER ? WATER_Y : getGroundHeight(p[0], p[1]),
    };
  };

  return {
    meta: {
      name: YB.name,
      deckEL, deckY, deckELProvisional: YB.deckELProvisional,
      laneCount, lanesPerDeck, laneWidth: laneW, carriagewayHalfWidth: cwHalf,
      outerEdge, innerEdge, medianLat, deckCenterGap: YB.deckCenterGap,
      eastLen: east.length, westLen: west.length,
      eastNorthExtension: eastExt.ext, westNorthExtension: westExt.ext,
      eastSouth: endInfo(east.southEnd), eastNorth: endInfo(east.northEnd),
      westSouth: endInfo(west.southEnd), westNorth: endInfo(west.northEnd),
    },
    east, west, eastExt, westExt,
    pockets, cpAccess, checkpointPlate, cpLink, cpLinkUV, eastLoop,
    gateRamp, gateRoad, median, piers, abutments,
    getGroundHeight,
  };
}

// ═════════════════════════════════════════════════════════════════════════════
// 전체 요약 (window.__SY_BRIDGES 용 — JSON 직렬화 가능)
// ═════════════════════════════════════════════════════════════════════════════
export function buildBridgeSummary() {
  const sg = buildSeonyugyoLayout();
  const ob = buildObservatoryLayout();
  const yb = buildYanghwaLayout();
  const rnd = (v, d = 3) => (Number.isFinite(v) ? +v.toFixed(d) : v);
  const r2 = (p) => [rnd(p[0], 2), rnd(p[1], 2)];
  return {
    seonyugyo: {
      skewDeg: sg.meta.skewDeg, archRotationDeg: sg.meta.archRotationDeg,
      approachAxisUnit: sg.meta.approachAxisUnit.map((v) => rnd(v, 5)),
      archAxisUnit: sg.meta.archAxisUnit.map((v) => rnd(v, 5)),
      archCenter: r2(sg.meta.archCenter),
      archR: sg.meta.archR, archSpan: sg.meta.archSpan, archRise: sg.meta.archRise,
      crestEL: sg.meta.crestEL, crestY: rnd(sg.meta.crestY), approachEL: sg.meta.approachEL, approachY: rnd(sg.meta.approachY),
      springBaseEL: sg.meta.springBaseEL, springBaseY: rnd(sg.meta.springBaseY),
      archDeckHalfSpan: rnd(sg.meta.archDeckHalfSpan),
      archWalkLength: rnd(sg.meta.archWalkLength),
      springSouth: r2(sg.meta.springSouth), springNorth: r2(sg.meta.springNorth),
      archEndSouth: r2(sg.meta.archEndSouth), archEndNorth: r2(sg.meta.archEndNorth),
      cityRamp: { start: r2(sg.cityRamp.start), end: r2(sg.cityRamp.end), startY: rnd(sg.cityRamp.startY), endY: rnd(sg.cityRamp.endY), slopePct: rnd(sg.cityRamp.slope * 100, 2), length: rnd(sg.cityRamp.length) },
      southApproach: { start: r2(sg.southApproach.start), end: r2(sg.southApproach.end), y: rnd(sg.southApproach.y), length: rnd(sg.southApproach.length) },
      northBridge: { start: r2(sg.northBridge.start), end: r2(sg.northBridge.end), startY: rnd(sg.northBridge.startY), endY: rnd(sg.northBridge.endY), slopePct: rnd(sg.northBridge.slope * 100, 2), length: rnd(sg.northBridge.length) },
      foundations: sg.foundations.map((f) => ({
        id: f.id, center: r2(f.center), topY: rnd(f.topY), capTopY: rnd(f.capTopY), baseY: rnd(f.baseY), groundY: rnd(f.groundY),
        zone: f.zone, inPark: f.inPark, inIsland: f.inIsland, inNorthBank: f.inNorthBank,
        embedded: f.embedded, cornersOnLand: f.cornersOnLand, cornerZones: f.cornerZones,
      })),
      frames: sg.frames.map((fr) => ({ id: fr.id, pipes: fr.pipes.length, projectionS: rnd(fr.projectionS), capTopY: rnd(fr.capTopY) })),
      pierCount: sg.piers.length,
      piersInRiver: sg.piers.filter((p) => p.inRiver).length,
      piersOnLand: sg.piers.filter((p) => !p.inRiver).length,
    },
    observatory: {
      center: r2(ob.meta.center), length: ob.meta.length, width: ob.meta.width, rot: ob.meta.rot,
      deckEL: ob.meta.deckEL, deckY: rnd(ob.meta.deckY), plateauY: rnd(ob.meta.plateauY), clearance: rnd(ob.meta.clearance),
      corners: Object.fromEntries(Object.entries(ob.corners).map(([k, v]) => [k, r2(v)])),
      connection: { uv: ob.connection.uv.map((v) => rnd(v)), point: r2(ob.connection.point), y: rnd(ob.connection.y) },
      ramp: {
        start: r2(ob.ramp.start), end: r2(ob.ramp.end), startY: rnd(ob.ramp.startY), endY: rnd(ob.ramp.endY), endGroundY: rnd(ob.ramp.endGroundY),
        length: rnd(ob.ramp.length), drop: rnd(ob.ramp.drop), avgGradePct: rnd(ob.ramp.averageGrade * 100, 2), maxGradePct: rnd(ob.ramp.maxGrade * 100, 2),
        width: ob.ramp.width, allPlateau: ob.ramp.allPlateau, columns: ob.ramp.columns.length,
      },
      stair: {
        top: r2(ob.stair.top), foot: r2(ob.stair.foot), topY: rnd(ob.stair.topY), bottomY: rnd(ob.stair.bottomY), bottomGroundY: rnd(ob.stair.bottomGroundY),
        steps: ob.stair.steps, riser: rnd(ob.stair.riser), tread: rnd(ob.stair.tread), totalRun: rnd(ob.stair.totalRun), width: ob.stair.width,
        allPlateau: ob.stair.allPlateau, columns: ob.stair.columns.length,
      },
      columnCount: ob.allColumns.length,
    },
    yanghwa: {
      deckEL: yb.meta.deckEL, deckY: rnd(yb.meta.deckY), laneCount: yb.meta.laneCount,
      lanesPerDeck: yb.meta.lanesPerDeck, laneWidth: yb.meta.laneWidth,
      carriagewayHalfWidth: yb.meta.carriagewayHalfWidth, outerEdge: yb.meta.outerEdge, medianLat: yb.meta.medianLat,
      east: {
        length: rnd(yb.meta.eastLen), northExtension: rnd(yb.meta.eastNorthExtension),
        southEnd: { ...yb.meta.eastSouth, x: rnd(yb.meta.eastSouth.x), z: rnd(yb.meta.eastSouth.z), field: rnd(yb.meta.eastSouth.field), groundY: rnd(yb.meta.eastSouth.groundY) },
        northEnd: { ...yb.meta.eastNorth, x: rnd(yb.meta.eastNorth.x), z: rnd(yb.meta.eastNorth.z), field: rnd(yb.meta.eastNorth.field), groundY: rnd(yb.meta.eastNorth.groundY) },
      },
      west: {
        length: rnd(yb.meta.westLen), northExtension: rnd(yb.meta.westNorthExtension),
        southEnd: { ...yb.meta.westSouth, x: rnd(yb.meta.westSouth.x), z: rnd(yb.meta.westSouth.z), field: rnd(yb.meta.westSouth.field), groundY: rnd(yb.meta.westSouth.groundY) },
        northEnd: { ...yb.meta.westNorth, x: rnd(yb.meta.westNorth.x), z: rnd(yb.meta.westNorth.z), field: rnd(yb.meta.westNorth.field), groundY: rnd(yb.meta.westNorth.groundY) },
      },
      pockets: yb.pockets.map((pk) => ({ id: pk.id, deck: pk.deck, s0: pk.s0, s1: pk.s1, s2: pk.s2, s3: pk.s3, latIn: pk.latIn, latOut: pk.latOut, nose: pk.nose, center: r2(pk.center) })),
      cpAccess: { s0: rnd(yb.cpAccess.s0), s1: rnd(yb.cpAccess.s1), latIn: yb.cpAccess.latIn, latOut: rnd(yb.cpAccess.latOut), y: rnd(yb.cpAccess.y), columns: yb.cpAccess.columns.length },
      checkpointPlate: { center: r2(yb.checkpointPlate.center), rot: yb.checkpointPlate.rot, size: yb.checkpointPlate.size, topY: rnd(yb.checkpointPlate.topY), baseY: rnd(yb.checkpointPlate.baseY), groundY: rnd(yb.checkpointPlate.groundY), minCornerGroundY: rnd(yb.checkpointPlate.minCornerGroundY), thickness: rnd(yb.checkpointPlate.thickness), embedded: yb.checkpointPlate.embedded, zone: yb.checkpointPlate.zone },
      cpLink: { length: rnd(yb.cpLink.length), width: yb.cpLink.width, points: yb.cpLink.points.map((p) => ({ x: rnd(p.x), z: rnd(p.z), y: rnd(p.y), zone: p.zone })) },
      eastLoop: { length: rnd(yb.eastLoop.length), width: yb.eastLoop.width },
      gateRamp: {
        start: r2(yb.gateRamp.start), end: r2(yb.gateRamp.end), startY: rnd(yb.gateRamp.startY), endY: rnd(yb.gateRamp.endY), endGroundY: rnd(yb.gateRamp.endGroundY),
        length: rnd(yb.gateRamp.length), drop: rnd(yb.gateRamp.drop), avgGradePct: rnd(yb.gateRamp.averageGrade * 100, 2), maxGradePct: rnd(yb.gateRamp.maxGrade * 100, 2),
        width: yb.gateRamp.width, crossesRiver: yb.gateRamp.crossesRiver, columns: yb.gateRamp.columns.length,
      },
      gateRoad: {
        start: r2(yb.gateRoad.start), startDeck: { station: rnd(yb.gateRoad.startDeck.station), lat: rnd(yb.gateRoad.startDeck.lat) },
        startEdges: { southDeck: { station: rnd(yb.gateRoad.startEdges.southDeck.station), lat: rnd(yb.gateRoad.startEdges.southDeck.lat) }, northDeck: { station: rnd(yb.gateRoad.startEdges.northDeck.station), lat: rnd(yb.gateRoad.startEdges.northDeck.lat) } },
        end: r2(yb.gateRoad.end), startY: rnd(yb.gateRoad.startY), endY: rnd(yb.gateRoad.endY), endGroundY: rnd(yb.gateRoad.endGroundY),
        length: rnd(yb.gateRoad.length), flatLen: rnd(yb.gateRoad.flatLen), drop: rnd(yb.gateRoad.drop), averageGradePct: rnd(yb.gateRoad.averageGrade * 100, 2), maxGradePct: rnd(yb.gateRoad.maxGrade * 100, 2),
        width: yb.gateRoad.width, curb: yb.gateRoad.curb, halfTotal: rnd(yb.gateRoad.halfTotal), flatLat: yb.gateRoad.flatLat, separation: rnd(yb.gateRoad.separation, 2),
        median: { count: yb.gateRoad.median.count, width: rnd(yb.gateRoad.median.width, 2), minWidth: rnd(yb.gateRoad.median.minWidth, 2), maxWidth: rnd(yb.gateRoad.median.maxWidth, 2) },
        crossesRiver: yb.gateRoad.crossesRiver, bents: yb.gateRoad.bents.length, columns: yb.gateRoad.columns.length,
        deckGap: yb.gateRoad.deckGap ? yb.gateRoad.deckGap.map((v) => rnd(v, 2)) : null,
        forecourt: { center: r2(yb.gateRoad.forecourt.center), size: yb.gateRoad.forecourt.size.map((v) => rnd(v, 2)), topY: rnd(yb.gateRoad.forecourt.topY), zone: yb.gateRoad.forecourt.zone, bays: yb.gateRoad.forecourt.parkingBayCount },
        plaza: { main: yb.gateRoad.walkPlaza.main, link: yb.gateRoad.walkPlaza.link, topY: rnd(yb.gateRoad.walkPlaza.topY) },
        sign: { x: rnd(yb.gateRoad.entranceSign.x), z: rnd(yb.gateRoad.entranceSign.z), y: rnd(yb.gateRoad.entranceSign.y), title: yb.gateRoad.entranceSign.title },
        bollards: yb.gateRoad.bollards.length,
      },
      pierCount: yb.piers.length, piersInRiver: yb.piers.filter((p) => p.inRiver).length,
      abutments: yb.abutments.map((a) => ({ id: a.id, zone: a.zone, endZone: a.endZone, embedded: a.embedded, baseY: rnd(a.baseY), groundY: rnd(a.groundY), endField: rnd(a.endField) })),
      median: { lat: yb.median.lat, sStart: rnd(yb.median.sStart), sEnd: rnd(yb.median.sEnd) },
    },
  };
}
