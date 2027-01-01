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
  getZoneAt, getGroundHeight, getFieldAt, ZONE_RIVER, getNaturalGroundHeight,
} from '../terrain/heightQuery.js';
import { getGateRoadShape } from '../terrain/gateRoadShape.js';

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
    // v3.9: 정문 +1차선 포켓을 남측(추가차선 연장 끝 s 41)까지 연장 — 테이퍼드 진입은 기존(−57→−40) 그대로, 테이퍼드 종료만 36.5→41
    { id: 'gate', deck: 'west', s0: (YB.pocketGate && YB.pocketGate.s0 != null) ? YB.pocketGate.s0 : YB.pocketWest[0], s1: (YB.pocketGate && YB.pocketGate.s1 != null) ? YB.pocketGate.s1 : YB.pocketWest[1] - 11.0, s2: (YB.pocketGate && YB.pocketGate.s2 != null) ? YB.pocketGate.s2 : YB.pocketWest[1] -4.5, s3: (YB.pocketGate && YB.pocketGate.s3 != null) ? YB.pocketGate.s3 : YB.pocketWest[1], latIn: cwHalf, latOut: pocketLatOut, nose: pocketNose },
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

  // ═══ v3.8 정문 출입구 — 2026.06 로드뷰 8장 기반 (허공 교각식 고가 램프 전면 제거) ═══
  //  · 19721/19719/19727/19729: 서측(공원 쪽) +1차선 포켓 차로 옆, 도로와 같은 높이(y 22.08)의
  //    붉은/황토 보도블록 인도 → 흰 세로 철제 울타리 → 담쟁이 덮인 `선유도공원` 간판 돌담 + 검은 세로 철문
  //    + 안내판 + 버스정류장 표지판·벤치 + 주황 탄성봉(시선유도봉) 열
  //  · 19717/19715: 인도 뒤 흰 울타리 너머 유리 온실 지붕이 보이는 구도
  //  · 정문(검은 철문) 안쪽에서 성토 지형(EMBANKMENT) 사면을 그대로 따라 내려가는 완만한 지면 일체형
  //    (v3.9) 이 진입로는 차도(gateRoad)·도보(gateWalk)로 분리 신설됐다 — 교각·기둥 0기.
  const GF = Object.assign({
    s0: -44.0, s1: -17.0, outerLat: 13.4, curb: 0.22, curbH: 0.16, walkLift: 0.08, slabT: 0.9,
    fence: { lat: 13.3, height: 1.15, postEvery: 2.4, picketEvery: 0.13 },
    // v3.9.1: 정문 세트를 gateWalk 개구부(s −5.14…0.28)로 이전 — gate.s = 개구부 중심 −2.43 · 폭 5.42(= 개구부 전폭)
    gate: { s: -2.43, width: 5.42, postW: 0.42, postD: 0.5, postH: 1.6, leafH: 1.85, openDeg: 98 },
    signWall: { s: -7.54, width: 4.2, lat: 13.2, thickness: 0.36, height: 2.15, title: '선유도공원', sub: 'Seonyudo Park' },
    bench: { s: 5.05, lat: 12.35, length: 1.8 },
    busPole: { s: 6.5, lat: 12.35 },
    infoBoard: { s: 2.87, lat: 12.35, width: 1.25, height: 1.65 },
    bollardEvery: 3.1, bollardInset: 0.55,
  }, YB.gateFront || {});
  const walkY = deckY + GF.walkLift;            // 22.08 — 보도블록 상면(도로와 같은 높이)
  const curbTopY = walkY + 0.02;
  const yawOfDir = (d) => Math.atan2(-d[1], d[0]);
  const gfPk = pockets.find((pk) => pk.id === 'gate');
  // v3.9 개구부(도보·차도 출구) — 흰 세로 철제 울타리·주황 탄성봉을 비운다 (연석·블록 포장·슬래브는 연속)
  const gfOpenings = (GF.openings || []).map((o) => ({ id: o.id, s0: o.s0, s1: o.s1 }));
  const gfInOpening = (s, pad = 0) => gfOpenings.some((o) => s >= o.s0 - pad && s <= o.s1 + pad);
  // 인도 안쪽 가장자리 lat — 포켓 차로 구간은 포켓 경계(이중 실선) 밖, 그 밖은 길어깨 바깥(7.75)
  const gfInnerLat = (s) => { const e = gfPk ? gfPk.edge(s) : null; return e == null ? 7.75 : Math.max(7.75, e); };
  const gfSamples = [];
  {
    const N = Math.round((GF.s1 - GF.s0) / 1.0);
    for (let i = 0; i <= N; i++) gfSamples.push(GF.s0 + (GF.s1 - GF.s0) * (i / N));
    for (const sp of [-40.0, -33.5, -29.0]) if (sp > GF.s0 + 1e-6 && sp < GF.s1 - 1e-6) gfSamples.push(sp);
    // 포켓 테이퍼 경계(확장 포켓 s1·s2·s3)와 개구부 양단도 표본에 넣는다
    if (gfPk) for (const sp of [gfPk.s0, gfPk.s1, gfPk.s2, gfPk.s3]) if (sp > GF.s0 + 1e-6 && sp < GF.s1 - 1e-6) gfSamples.push(sp);
    for (const o of gfOpenings) for (const sp of [o.s0, o.s1]) if (sp > GF.s0 + 1e-6 && sp < GF.s1 - 1e-6) gfSamples.push(sp);
    gfSamples.sort((a, b) => a - b);
    for (let i = gfSamples.length - 1; i > 0; i--) if (Math.abs(gfSamples[i] - gfSamples[i - 1]) < 1e-6) gfSamples.splice(i, 1);
  }
  const gfInnerLine = gfSamples.map((s) => west.at(s, gfInnerLat(s)));
  const gfCurbOutLine = gfSamples.map((s) => west.at(s, gfInnerLat(s) + GF.curb));
  const gfOuterLine = gfSamples.map((s) => west.at(s, GF.outerLat));
  // 주황 탄성봉(시선유도봉) 열 — 연석 바깥 인도 가장자리 따라 (개구부는 제외)
  const gfBollards = [];
  for (let s = GF.s0 + 1.3; s < GF.s1 - 0.6; s += GF.bollardEvery) {
    if (gfInOpening(s, 0.5)) continue;
    const lat = gfInnerLat(s) + GF.curb + GF.bollardInset;
    const p = west.at(s, lat);
    gfBollards.push({ s, lat, x: p[0], z: p[1], y: walkY, groundY: walkY });
  }
  // 검은 철문 개구부 · 간판 돌담 · 흰 세로 철제 울타리 구간 (개구부에서 끊는다)
  const gateS = GF.gate.s, gateHalf = GF.gate.width / 2;
  const gateS0 = gateS - gateHalf, gateS1 = gateS + gateHalf;
  const wallS0 = GF.signWall.s - GF.signWall.width / 2, wallS1 = GF.signWall.s + GF.signWall.width / 2;
  const subtractRuns = (runs, cuts) => {
    let out = runs.map((r) => r.slice());
    for (const [c0, c1] of cuts) {
      const next = [];
      for (const [a, b] of out) {
        if (c1 <= a || c0 >= b) { next.push([a, b]); continue; }
        if (c0 > a) next.push([a, c0]);
        if (c1 < b) next.push([c1, b]);
      }
      out = next;
    }
    return out.filter(([a, b]) => b - a > 0.25);
  };
  const fenceSections = subtractRuns([[GF.s0, wallS0], [gateS1, GF.s1]], gfOpenings.map((o) => [o.s0, o.s1]));
  const gfGate = {
    s: gateS, s0: gateS0, s1: gateS1, width: GF.gate.width,
    center: west.at(gateS, GF.fence.lat), yaw: yawOfDir(west.dirAt(gateS)),
    postW: GF.gate.postW, postD: GF.gate.postD, postH: GF.gate.postH, leafH: GF.gate.leafH, openDeg: GF.gate.openDeg,
    posts: [-1, 1].map((sd) => { const p = west.at(gateS + sd * (gateHalf + GF.gate.postW / 2), GF.fence.lat); return [p[0], p[1]]; }),
    hinges: [-1, 1].map((sd) => { const p = west.at(gateS + sd * gateHalf, GF.fence.lat); return [p[0], p[1]]; }),
    ys: walkY,
  };
  const gfSignWall = {
    s: GF.signWall.s, s0: wallS0, s1: wallS1, width: GF.signWall.width, lat: GF.signWall.lat,
    thickness: GF.signWall.thickness, height: GF.signWall.height, title: GF.signWall.title, sub: GF.signWall.sub,
    center: west.at(GF.signWall.s, GF.signWall.lat), yaw: yawOfDir(west.dirAt(GF.signWall.s)), y: walkY,
    topY: walkY + GF.signWall.height,
  };
  const gfBusPole = { s: GF.busPole.s, lat: GF.busPole.lat, center: west.at(GF.busPole.s, GF.busPole.lat), yaw: yawOfDir(west.dirAt(GF.busPole.s)), y: walkY };
  const gfBench = { s: GF.bench.s, lat: GF.bench.lat, length: GF.bench.length, center: west.at(GF.bench.s, GF.bench.lat), yaw: yawOfDir(west.dirAt(GF.bench.s)), y: walkY };
  const gfInfoBoard = { s: GF.infoBoard.s, lat: GF.infoBoard.lat, width: GF.infoBoard.width, height: GF.infoBoard.height, center: west.at(GF.infoBoard.s, GF.infoBoard.lat), yaw: yawOfDir(west.dirAt(GF.infoBoard.s)), y: walkY };
  const gateFront = {
    id: 'gateFrontage', deck: 'W', s0: GF.s0, s1: GF.s1, outerLat: GF.outerLat, curb: GF.curb, curbH: GF.curbH,
    walkY, curbTopY, slabT: GF.slabT, fenceLat: GF.fence.lat, fenceHeight: GF.fence.height,
    fencePostEvery: GF.fence.postEvery, fencePicketEvery: GF.fence.picketEvery,
    sSamples: gfSamples, innerLat: gfSamples.map((s) => gfInnerLat(s)),
    innerLine: gfInnerLine, curbOutLine: gfCurbOutLine, outerLine: gfOuterLine,
    fenceSections, gate: gfGate, signWall: gfSignWall, busPole: gfBusPole, bench: gfBench, infoBoard: gfInfoBoard,
    bollards: gfBollards, deckGap: [GF.s0, GF.s1], openings: gfOpenings,
    sidewalkWidthMin: Math.min(...gfSamples.map((s) => GF.outerLat - gfInnerLat(s) - GF.curb)),
  };

  // ═══ v3.9 차도(gateRoad) → v3.7.2 재설계 — 확장 추가차선 남측 출구 → 성토 사면(EMBANKMENT) → 관리사무소 남측 앞마당(mo-plaza) ═══
  //  · 형상원: src/terrain/gateRoadShape.js — heightQuery.js 의 지반 융합 잔디 벤치와 같은 중심선·종단·플레어를 공유한다(단일 진실 소스).
  //  · 입구 플레어(v3.7.2): 첫 단면을 서측 인도 개구부선(outerLat, s 11.84…20.65)에 정확히 맞추고 — 종전에는 도로 축 수직 단면이
  //    개구부와 47° 어긋나 한쪽이 흙에 끊겨 보였다 — flareLen 13 m 곡선으로 폭 5.0 m 차도에 매끄럽게 합류한다.
  //  · 종단 S-커브(v3.7.2): 출발면 walkY 22.08 → 상단 완화곡선(topEase 6 m) → 최대 구배(≈15%) → 하단 완화곡선(sagLen 8 m) →
  //    d 62 m(관리사무소 직선 구간 초입)에서 이미 지면(y 13.88 = 공원 상부 + 0.08)에 착지 → 이후 0.2% 로 앞마당 상면 13.915 접합.
  //  · 성토: 차도가 지형 위로 뜨는 구간은 콘크리트 옹벽·에이프런 대신 지형 자체(heightQuery 의 gateRoad 벤치)가
  //    연석 바깥 어깨까지 올라와 36% 잔디 법면으로 자연 지형에 녹아든다 — 부유 틈 0 · 교각 0기.
  const GR = Object.assign({
    halfWidth: 2.5, mouthHalf: 4.4, taperLen: 22.0, curb: 0.24, curbH: 0.12,
    endU: 4.0, endLift: 0.015, batter: 0.55, apronMin: 0.45, control: [],
  }, YB.gateRoad || {});
  const GRS = getGateRoadShape();
  const roadOpen = gfOpenings.find((o) => o.id === 'road') || { s0: 11.84, s1: 20.65 };
  const roadMouthA = GRS.openA;
  const roadMouthB = GRS.openB;
  const roadMouth = GRS.mouth;
  // 관리사무소 로컬 프레임(managementOffice.js makeRoot(L.center, L.rot) 와 동일 규약) — 남측 앞마당은 v = D/2+0.1 … D/2+6.1
  const MOA = ANCHORS.island.visitorCenter, MOS = ANCHORS.stage3.managementOffice;
  const moC = Math.cos(MOS.rot), moS = Math.sin(MOS.rot);
  const moUV = (u, v) => [MOA.center[0] + u * moC + v * moS, MOA.center[1] - u * moS + v * moC];
  const moPlazaV0 = MOS.size[1] / 2 + 0.1, moPlazaV1 = MOS.size[1] / 2 + 6.1, moPlazaHalfU = 7.0;
  const roadEnd = moUV(GR.endU, moPlazaV1);
  const grCtrl = GRS.ctrl;
  const grLen = GRS.len;
  const grY0 = GRS.y0;
  const grYEnd = GRS.yEnd;                       // 13.915 = 앞마당(mo-plaza) 상면 13.90 + 0.015
  const grGrade = (grY0 - grYEnd) / grLen;       // 평균 구배(낙차/연장) — 종단은 S-커브(최대 GRS.gMax)
  const grPts = [];
  let grMaxGrade = 0, grMaxFill = 0, grFillAt = 0, grMaxFillNat = 0, grFillNatAt = 0, grMaxBank = 0, grBankAt = 0;
  for (const sp of GRS.pts) {
    const { i, x, z, d, rx, rz, hw, y } = sp;
    const gC = getGroundHeight(x, z), gL = getGroundHeight(sp.left[0], sp.left[1]), gR = getGroundHeight(sp.right[0], sp.right[1]);
    const gCnat = getNaturalGroundHeight(x, z), gLnat = getNaturalGroundHeight(sp.left[0], sp.left[1]), gRnat = getNaturalGroundHeight(sp.right[0], sp.right[1]);
    const fill = y - gC;                                  // 융합 지형 대비 차도면 높이(≈ 연석 리프트 0.04)
    const fillNat = y - gCnat;                            // 자연 지형 대비(구 '성토 높이' — 이제 잔디 법면이 부담)
    const bank = gC - gCnat;                              // 벤치가 실제로 올린 지형 높이
    if (fill > grMaxFill) { grMaxFill = fill; grFillAt = d; }
    if (fillNat > grMaxFillNat) { grMaxFillNat = fillNat; grFillNatAt = d; }
    if (bank > grMaxBank) { grMaxBank = bank; grBankAt = d; }
    grPts.push({
      i, x, z, d, rx, rz, hw, hwL: sp.hwL, hwR: sp.hwR, y, grade: sp.grade, gC, gL, gR, fill,
      gCnat, gLnat, gRnat, fillNat, bank,
      left: sp.left, right: sp.right,
    });
    if (i > 0) grMaxGrade = Math.max(grMaxGrade, Math.abs((y - grPts[i - 1].y) / Math.max(1e-9, d - grPts[i - 1].d)));
  }
  // v3.7.2: 장애인주차장 진입 apron 개구부 — 이 구간의 차도 연석은 끊는다 (apron 이 차도 노면에 바로 접합)
  const grCurbGaps = [];
  {
    const DPK = ANCHORS.island.disabledParking;
    if (DPK && DPK.center) {
      const pkc = Math.cos(DPK.rot), pks = Math.sin(DPK.rot);
      const pkUV = (u, v) => [DPK.center[0] + u * pkc + v * pks, DPK.center[1] - u * pks + v * pkc];
      let d0 = Infinity, d1 = -Infinity;
      for (const u of [-2.3, 2.3]) for (const v of [-(DPK.depth / 2) - 0.15, -(DPK.depth / 2) - 2.4]) {
        const w = pkUV(u, v);
        const q = GRS.nearest(w[0], w[1]);
        if (q.d < d0) d0 = q.d;
        if (q.d > d1) d1 = q.d;
      }
      grCurbGaps.push({ d0: Math.max(0, d0 - 0.15), d1: Math.min(grLen, d1 + 0.15) });
    }
  }
  const grStart = grPts[0], grEndPt = grPts[grPts.length - 1];
  const gateRoad = {
    id: 'gateRoad', kind: 'ground-hugging-asphalt-road',
    halfWidth: GR.halfWidth, width: GR.halfWidth * 2, mouthHalf: GR.mouthHalf, mouthWidth: roadOpen.s1 - roadOpen.s0, taperLen: GR.taperLen,
    curb: GR.curb, curbH: GR.curbH, batter: GR.batter, apronMin: GR.apronMin,
    start: [grStart.x, grStart.z], end: [grEndPt.x, grEndPt.z], startY: grStart.y, endY: grEndPt.y,
    startD: 0, length: grLen, drop: grStart.y - grEndPt.y, grade: grGrade, maxGrade: grMaxGrade,
    profile: {
      topEase: GRS.aEase, sagLen: GRS.cEase, flatStart: GRS.Dflat, gMax: GRS.gMax, gFlat: GRS.gFlat, yLand: GRS.yLand,
      flatGrade: GRS.gFlat, flatLen: grLen - GRS.Dflat,
    },
    flareLen: GRS.flareLen, bank: GRS.bank,
    maxFill: grMaxFill, maxFillD: grFillAt,
    maxFillNat: grMaxFillNat, maxFillNatD: grFillNatAt, maxBankRaise: grMaxBank, maxBankRaiseD: grBankAt,
    curbGaps: grCurbGaps,
    mouthA: roadMouthA, mouthB: roadMouthB, endUV: [GR.endU, moPlazaV1], endY0: plateauY + 0.10,
    moPlaza: { u0: -moPlazaHalfU, u1: moPlazaHalfU, v0: moPlazaV0, v1: moPlazaV1, topY: plateauY + 0.10 },
    pts: grPts, control: grCtrl,
    columns: [], bents: [], crossesRiver: false,
    drip: 'EMBANKMENT',
  };

  // ═══ v3.9 도보(gateWalk) — 확장 인도(개구부 walk) → 성토 사면 계단 → 수질정화원·관리사무소 사이를 지나는 직선 보행로 ═══
  //  · 사진의 파란 직선 2줄: 서측 덱 인도 가장자리(개구부 walk)에서 수질정화원·관리사무소 사이 복도(중심선)로
  //    곧게 내려가 SW 공원 안쪽까지 이어진다. 폭 5.0 m(halfWidth 2.5) · 양측 연석.
  //  · 상부 성토 사면(지반 21.26→13.80, 약 15 m)은 경사가 급해(≈50%) 넓은 화강암 계단(riser ≤0.16)으로 만들고,
  //    평탄면에 내려선 뒤(landY 13.86)부터는 보도블록 평지 산책로로 이어진다.
  const GW = Object.assign({ halfWidth: 2.5, curb: 0.22, curbH: 0.10, riser: 0.165, startS: -2.43, startLat: 13.4, end: [145.0, 84.7] }, YB.gateWalk || {});
  const gwStart = west.at(GW.startS, GW.startLat);
  const gwEnd = GW.end.slice();
  const gwLen = Math.hypot(gwEnd[0] - gwStart[0], gwEnd[1] - gwStart[1]);
  const gwDir = [(gwEnd[0] - gwStart[0]) / gwLen, (gwEnd[1] - gwStart[1]) / gwLen];
  const gwRight = [-gwDir[1], gwDir[0]];
  const gwTopY = walkY;
  const gwLandY = plateauY + 0.16;              // 13.96 — 평탄면 보도블록 상면 (지형 메시 곡률 오차 0.12 m 위로 올려 파묻힘 방지 · 연석 0.10 로 마감)
  const gwStep = 0.5;
  const gwN = Math.max(2, Math.ceil(gwLen / gwStep));
  const gwPts = [];
  for (let i = 0; i <= gwN; i++) {
    const d = (gwLen * i) / gwN;
    const x = gwStart[0] + gwDir[0] * d, z = gwStart[1] + gwDir[1] * d;
    gwPts.push({ i, d, x, z, g: getGroundHeight(x, z) });
  }
  let gwStairIdx = gwN;
  for (let i = 1; i < gwN; i++) if (gwPts[i].g <= gwLandY) { gwStairIdx = i; break; }
  const gwStairEnd = gwPts[gwStairIdx].d;
  const gwRise = gwTopY - gwLandY;
  const gwSteps = Math.max(1, Math.round(gwRise / GW.riser));
  const gwRiser = gwRise / gwSteps;
  // v3.7.1: 완만해진 성토 사면(폭 34 m)의 S자 종단을 따라가는 3플라이트 화강암 계단
  //  · 상단 2.2 m 플랫폼(인도와 같은 22.08) → 플라이트별 디딤판 폭: 상단 12단(넓은 0.54) · 중단 22단(0.432) · 하단 20단(0.411)
  //    사면 상단은 완만하고 중·하단이 급해지는 S-curve에 맞춰 디딤판 폭을 달리해, 디딤판 상면이 지반을 파고들지 않는다(최소 여유 ≥ 0.1 m)
  //    (균일 tread 0.478 로는 상단 플라이트가 성토 지반에 0.4 m 가랑 묻혔음)
  //  · 중간 참(여유 랜딩) 2곳 1.5 m · 총 54단 · riser 0.1504 m
  const gwTopLanding = GW.topLanding || 0;
  const gwFlightDefs = (GW.flights && GW.flights.length ? GW.flights : [{ steps: gwSteps, tread: 1 }]);
  const gwFlightsN = gwFlightDefs.length;
  const gwLandingLen = gwFlightsN > 1 ? (GW.landingLen || 0) : 0;
  const gwTreadSum = gwFlightDefs.reduce((a, f) => a + f.steps * f.tread, 0);
  const gwTreadScale = (gwStairEnd - gwTopLanding - (gwFlightsN - 1) * gwLandingLen) / gwTreadSum;
  const gwSegments = [];
  {
    let d = 0, step0 = 0;
    if (gwTopLanding > 0) {
      gwSegments.push({ index: -1, kind: 'platform', landing: true, d0: 0, d1: gwTopLanding, run: gwTopLanding, steps: 0, step0: 0, tread: 0, topY: gwTopY });
      d = gwTopLanding;
    }
    for (let f = 0; f < gwFlightsN; f++) {
      const tread = +(gwFlightDefs[f].tread * gwTreadScale).toFixed(6);
      const n = gwFlightDefs[f].steps;
      const run = n * tread;
      gwSegments.push({ index: f, kind: 'flight', landing: false, d0: d, d1: d + run, run, steps: n, step0, tread, topY: gwTopY - step0 * gwRiser, bottomY: gwTopY - (step0 + n) * gwRiser });
      d += run; step0 += n;
      if (f < gwFlightsN - 1) {
        gwSegments.push({ index: f, kind: 'landing', landing: true, d0: d, d1: d + gwLandingLen, run: gwLandingLen, steps: 0, step0, tread: 0, topY: gwTopY - step0 * gwRiser });
        d += gwLandingLen;
      }
    }
  }
  const gwFlightsList = gwSegments.filter((s) => s.kind === 'flight');
  // 디딤판·랜딩·플랫폼 상면과 지반의 여유 (음수 = 지반에 묻힘) — 단면 검증·보고용
  let gwStairMinClr = Infinity, gwLandingMinClr = Infinity;
  {
    const gmaxAt = (d) => Math.max(
      getGroundHeight(gwStart[0] + gwDir[0] * d, gwStart[1] + gwDir[1] * d),
      getGroundHeight(gwStart[0] + gwDir[0] * d - gwRight[0] * GW.halfWidth, gwStart[1] + gwDir[1] * d - gwRight[1] * GW.halfWidth),
      getGroundHeight(gwStart[0] + gwDir[0] * d + gwRight[0] * GW.halfWidth, gwStart[1] + gwDir[1] * d + gwRight[1] * GW.halfWidth),
    );
    for (const sg of gwSegments) {
      if (sg.kind === 'flight') {
        for (let k = 0; k < sg.steps; k++) {
          const clr = (sg.topY - (k + 1) * gwRiser) - gmaxAt(sg.d0 + (k + 1) * sg.tread);
          // 마지막 단은 landY 와 같은 높이로 평탄 보행로에 자연 접지(설계상 지반 여유 0.03 m) — 내부 디딤판만 최소 여유 집계
          if (sg.index === gwFlightsN - 1 && k === sg.steps - 1) continue;
          if (clr < gwStairMinClr) gwStairMinClr = clr;
        }
      } else {
        const clr = sg.topY - gmaxAt(sg.d1);
        if (clr < gwLandingMinClr) gwLandingMinClr = clr;
      }
    }
  }
  const gwStair = {
    steps: gwSteps, riser: gwRiser, tread: gwFlightsList[0].tread, run: gwStairEnd, rise: gwRise,
    slope: gwRise / gwStairEnd,
    flightCount: gwFlightsN, flightSteps: gwFlightsList[0].steps, landingLen: gwLandingLen, topLanding: gwTopLanding,
    landings: gwSegments.filter((s) => s.landing).map((s) => ({ index: s.index, kind: s.kind, d0: s.d0, d1: s.d1, y: s.topY })),
    flights: gwSegments,
    stairMinClearance: gwStairMinClr, landingMinClearance: gwLandingMinClr,
    top: [gwStart[0], gwStart[1]], foot: [gwPts[gwStairIdx].x, gwPts[gwStairIdx].z],
    topY: gwTopY, bottomY: gwLandY,
  };
  const gwMaxTerrainGrade = (() => { let m = 0; for (let i = 1; i <= gwStairIdx; i++) m = Math.max(m, (gwPts[i - 1].g - gwPts[i].g) / Math.max(1e-9, gwPts[i].d - gwPts[i - 1].d)); return m; })();
  const gateWalk = {
    id: 'gateWalk', kind: 'block-paved-walkway',
    halfWidth: GW.halfWidth, width: GW.halfWidth * 2, curb: GW.curb, curbH: GW.curbH,
    start: [gwStart[0], gwStart[1]], end: [gwEnd[0], gwEnd[1]], dir: gwDir, right: gwRight,
    startS: GW.startS, startLat: GW.startLat,
    length: gwLen, topY: gwTopY, landY: gwLandY,
    stairEndD: gwStairEnd, stair: gwStair, flatLen: gwLen - gwStairEnd,
    maxTerrainGrade: gwMaxTerrainGrade,
    pts: gwPts, columns: [], bents: [], crossesRiver: false,
    drip: 'EMBANKMENT',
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
  //    v3.8 (19723/19725): 노랑·검정 사선 방호벽 + T자형 쌍두 가로등 + `60` 속도제한 표지
  const westNorthProj = projectToPolyline(east.pts, east.cum, west.northEnd);
  const medSStart = east.absToStation(4.0);
  const medSEnd = east.absToStation(Math.min(east.length - 4, westNorthProj.s));
  // 서측 덱 정문 앞(개구부 중심)에서 중앙분리대까지의 정합 station — 그 자리에 `60` 표지 T자 가로등
  const medSignProj = projectToPolyline(east.pts, east.cum, west.at(GF.gate.s, medianLat));
  const medSignStation = Math.max(medSStart + 12, Math.min(medSEnd - 12, east.absToStation(medSignProj.s)));
  const medianLampStations = [];
  for (let k = -12; k <= 24; k++) {
    const s = medSignStation + k * 38.0;
    if (s >= medSStart + 12 && s <= medSEnd - 12) medianLampStations.push(s);
  }
  const medianSign = {
    s: medSignStation, value: 60, radius: 0.42, height: 4.65,
    point: east.at(medSignStation, medianLat),
    dir: vNorm(vSub(east.at(medSignStation - 2, medianLat), east.at(medSignStation + 2, medianLat))), // 표지 정면(접근 차량 쪽)
  };
  const median = {
    lat: medianLat, width: 0.78, height: 0.9, topY: deckY + 0.9, striped: true,
    sStart: medSStart, sEnd: medSEnd,
    stripe: { period: 1.8, colors: ['#f2c21d', '#23262a'] },
    lamps: medianLampStations.map((s) => ({ s, x: east.at(s, medianLat)[0], z: east.at(s, medianLat)[1], height: 10.2, arm: 2.35, y: deckY }) ),
    sign: { s: medianSign.s, value: 60, radius: medianSign.radius, height: medianSign.height, x: medianSign.point[0], z: medianSign.point[1], dir: medianSign.dir },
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
    gateRamp: null, gateRoad, gateWalk, gateFront, median, piers, abutments,
    getGroundHeight,
  };
}

// v3.9: gatePath(단일 진입로) 폐기 — gateRoad(차도)·gateWalk(도보) 는 각 layout 의 pts(left·right·y·gC·hw)를 그대로 쓴다.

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
      gateFront: {
        s0: yb.gateFront.s0, s1: yb.gateFront.s1, outerLat: yb.gateFront.outerLat, curb: yb.gateFront.curb,
        walkY: rnd(yb.gateFront.walkY), fenceLat: yb.gateFront.fenceLat, fenceHeight: yb.gateFront.fenceHeight,
        fenceSections: yb.gateFront.fenceSections.map((r) => r.map((v) => rnd(v, 2))),
        gate: { s: yb.gateFront.gate.s, s0: rnd(yb.gateFront.gate.s0), s1: rnd(yb.gateFront.gate.s1), width: yb.gateFront.gate.width, center: r2(yb.gateFront.gate.center) },
        signWall: { s: yb.gateFront.signWall.s, width: yb.gateFront.signWall.width, height: yb.gateFront.signWall.height, lat: yb.gateFront.signWall.lat, center: r2(yb.gateFront.signWall.center), title: yb.gateFront.signWall.title },
        busPole: { s: yb.gateFront.busPole.s, center: r2(yb.gateFront.busPole.center) },
        bench: { s: yb.gateFront.bench.s, center: r2(yb.gateFront.bench.center) },
        infoBoard: { s: yb.gateFront.infoBoard.s, center: r2(yb.gateFront.infoBoard.center) },
        bollards: yb.gateFront.bollards.length, deckGap: yb.gateFront.deckGap.map((v) => rnd(v, 2)),
        openings: yb.gateFront.openings.map((o) => ({ id: o.id, s0: rnd(o.s0, 2), s1: rnd(o.s1, 2) })),
        sidewalkWidthMin: rnd(yb.gateFront.sidewalkWidthMin, 2),
      },
      gateRoad: {
        start: r2(yb.gateRoad.start), end: r2(yb.gateRoad.end), startY: rnd(yb.gateRoad.startY), endY: rnd(yb.gateRoad.endY),
        length: rnd(yb.gateRoad.length), drop: rnd(yb.gateRoad.drop), grade: rnd(yb.gateRoad.grade, 4), maxGrade: rnd(yb.gateRoad.maxGrade, 4),
        halfWidth: yb.gateRoad.halfWidth, mouthHalf: yb.gateRoad.mouthHalf, mouthWidth: rnd(yb.gateRoad.mouthWidth, 2), width: yb.gateRoad.halfWidth * 2,
        maxFill: rnd(yb.gateRoad.maxFill), endUV: yb.gateRoad.endUV, moPlaza: yb.gateRoad.moPlaza,
        flareLen: yb.gateRoad.flareLen, profile: yb.gateRoad.profile, bank: yb.gateRoad.bank,
        maxFillNat: rnd(yb.gateRoad.maxFillNat), maxBankRaise: rnd(yb.gateRoad.maxBankRaise), maxBankRaiseD: rnd(yb.gateRoad.maxBankRaiseD),
        curbGaps: yb.gateRoad.curbGaps.map((g) => ({ d0: rnd(g.d0, 2), d1: rnd(g.d1, 2) })),
        columns: yb.gateRoad.columns.length, bents: yb.gateRoad.bents.length, crossesRiver: yb.gateRoad.crossesRiver,
        pts: yb.gateRoad.pts.filter((_, i) => i % 5 === 0 || i === yb.gateRoad.pts.length - 1).map((p) => ({ x: rnd(p.x, 2), z: rnd(p.z, 2), y: rnd(p.y), gC: rnd(p.gC), d: rnd(p.d), hw: rnd(p.hw), fill: rnd(p.fill) })),
        left: yb.gateRoad.pts.filter((_, i) => i % 5 === 0 || i === yb.gateRoad.pts.length - 1).map((p) => p.left.map((v) => rnd(v, 2))),
        right: yb.gateRoad.pts.filter((_, i) => i % 5 === 0 || i === yb.gateRoad.pts.length - 1).map((p) => p.right.map((v) => rnd(v, 2))),
      },
      gateWalk: {
        start: r2(yb.gateWalk.start), end: r2(yb.gateWalk.end), topY: rnd(yb.gateWalk.topY), landY: rnd(yb.gateWalk.landY),
        length: rnd(yb.gateWalk.length), halfWidth: yb.gateWalk.halfWidth, width: yb.gateWalk.width, curb: yb.gateWalk.curb,
        stairEndD: rnd(yb.gateWalk.stairEndD, 2), flatLen: rnd(yb.gateWalk.flatLen, 2), maxTerrainGrade: rnd(yb.gateWalk.maxTerrainGrade, 4),
        stair: { steps: yb.gateWalk.stair.steps, riser: rnd(yb.gateWalk.stair.riser, 4), tread: rnd(yb.gateWalk.stair.tread, 4), run: rnd(yb.gateWalk.stair.run, 2), rise: rnd(yb.gateWalk.stair.rise, 3), slope: rnd(yb.gateWalk.stair.slope, 4), top: r2(yb.gateWalk.stair.top), foot: r2(yb.gateWalk.stair.foot), topY: rnd(yb.gateWalk.stair.topY), bottomY: rnd(yb.gateWalk.stair.bottomY), flightCount: yb.gateWalk.stair.flightCount, flightSteps: yb.gateWalk.stair.flightSteps, landingLen: yb.gateWalk.stair.landingLen, topLanding: yb.gateWalk.stair.topLanding, stairMinClearance: rnd(yb.gateWalk.stair.stairMinClearance, 3), landingMinClearance: rnd(yb.gateWalk.stair.landingMinClearance, 3), landings: yb.gateWalk.stair.landings.map((l) => ({ index: l.index, kind: l.kind, d0: rnd(l.d0, 2), d1: rnd(l.d1, 2), y: rnd(l.y) })), flights: yb.gateWalk.stair.flights.filter((f) => f.kind === 'flight').map((f) => ({ index: f.index, steps: f.steps, tread: rnd(f.tread, 4), d0: rnd(f.d0, 2), d1: rnd(f.d1, 2), topY: rnd(f.topY), bottomY: rnd(f.bottomY) })) },
        columns: yb.gateWalk.columns.length, bents: yb.gateWalk.bents.length, crossesRiver: yb.gateWalk.crossesRiver,
        pts: yb.gateWalk.pts.filter((_, i) => i % 10 === 0 || i === yb.gateWalk.pts.length - 1).map((p) => ({ x: rnd(p.x, 2), z: rnd(p.z, 2), d: rnd(p.d), g: rnd(p.g) })),
      },
      pierCount: yb.piers.length, piersInRiver: yb.piers.filter((p) => p.inRiver).length,
      abutments: yb.abutments.map((a) => ({ id: a.id, zone: a.zone, endZone: a.endZone, embedded: a.embedded, baseY: rnd(a.baseY), groundY: rnd(a.groundY), endField: rnd(a.endField) })),
      median: { lat: yb.median.lat, sStart: rnd(yb.median.sStart), sEnd: rnd(yb.median.sEnd), striped: true, height: yb.median.height, lamps: yb.median.lamps.length, sign: { s: rnd(yb.median.sign.s), value: yb.median.sign.value, x: rnd(yb.median.sign.x), z: rnd(yb.median.sign.z) } },
    },
  };
}
