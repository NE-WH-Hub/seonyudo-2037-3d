// 선유도 v3.7.2 — 양화대교→공원 진입 차도(gateRoad) 단일 형상원 (순수 JS · Three 의존 0)
//  · heightQuery.js(지형 융합 벤치 = 잔디 성토 법면)와 bridgeGeometry.js(gateRoad 레이아웃)가
//    같은 중심선·종단·폭·입구 플레어를 공유한다 (단일 진실 소스).
//  · v3.7.2 재설계:
//      ① 입구 플레어 — 차도 첫 단면을 양화대교 서측 인도 개구부선(outerLat, s 11.84…20.65)에
//         정확히 맞추고(기존: 도로 축에 수직인 단면이 개구부와 47° 어긋나 한쪽이 끊겨 보였음),
//         flareLen 에 걸쳐 곡선으로 5 m 차도 폭에 매끄럽게 합류한다.
//      ② 종단 S-커브 — 교량 출구 y 22.08(walkY) 에서 상단 완화곡선(topEase) → 최대 구배(≈15%) →
//         하단 완화곡선(sagLen)으로 관리사무소 직선 구간 초입(flatStart)에서 이미 지면(y 13.88 =
//         parkTop + 0.08)에 착지, 그 뒤 앞마당 접합(13.915)까지 0.2% 로 평탄하다.
//      ③ 지반 융합 벤치 — 차도가 지형 위에 뜬 구간은 지형 자체가 차도 어깨(연석 바깥 0.45 m)까지
//         올라와 36% 잔디 법면으로 자연 지형에 녹아든다 (콘크리트 옹벽·에이프런 없음).
import { ANCHORS } from '../config/anchors.js';
import { yFromEL, DESIGN_EL } from '../config/datum.js';

const grsClamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const grsSmooth = (t) => { if (t <= 0) return 0; if (t >= 1) return 1; return t * t * (3 - 2 * t); };
const grsVNorm = (a) => { const l = Math.hypot(a[0], a[1]) || 1; return [a[0] / l, a[1] / l]; };

function grsPolyCum(pts) {
  const c = [0];
  for (let i = 0; i < pts.length - 1; i++) c.push(c[i] + Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]));
  return c;
}
function grsPolyAt(pts, cum, s, lat = 0) {
  const S = cum[cum.length - 1];
  const cs = Math.max(0, Math.min(S, s));
  for (let i = 0; i < pts.length - 1; i++) {
    if (cs <= cum[i + 1] + 1e-9) {
      const L = cum[i + 1] - cum[i];
      const f = L > 0 ? (cs - cum[i]) / L : 0;
      const dx = pts[i + 1][0] - pts[i][0], dz = pts[i + 1][1] - pts[i][1];
      const dir = grsVNorm([dx, dz]);
      const rx = -dir[1], rz = dir[0];
      const x = pts[i][0] + dx * f + rx * lat, z = pts[i][1] + dz * f + rz * lat;
      return [x, z];
    }
  }
  const n = pts.length;
  const dir = grsVNorm([pts[n - 1][0] - pts[n - 2][0], pts[n - 1][1] - pts[n - 2][1]]);
  return [pts[n - 1][0] - dir[1] * lat, pts[n - 1][1] + dir[0] * lat];
}

let GRS_CACHE = null;

function grsBuild() {
  const YB = ANCHORS.yanghwaBridge;
  const GR = YB.gateRoad || {};
  const GF = YB.gateFront || {};
  const deckEL = YB.deckEL != null ? YB.deckEL : YB.deckELProvisional;
  const deckY = yFromEL(deckEL);
  const walkLift = GF.walkLift != null ? GF.walkLift : 0.08;
  const walkY = deckY + walkLift;                                     // 22.08
  const parkTop = yFromEL(DESIGN_EL.parkTop);                         // 13.80
  const crestY = deckY - 0.45;                                        // 21.55 (성토 정상)
  const outerLat = GF.outerLat != null ? GF.outerLat : 13.4;

  // 서측 덱 프레임 — bridgeGeometry 의 west.at(s,lat) 와 동일 규약(앵커 폴리라인, 기준점 index)
  const westPts = YB.westDeck.map((p) => p.slice());
  const westCum = grsPolyCum(westPts);
  const refIdx = YB.deckRefWestIndex != null ? YB.deckRefWestIndex : 6;
  const refS = westCum[refIdx];
  const westAt = (s, lat = 0) => grsPolyAt(westPts, westCum, refS + s, lat);

  const roadOpen = (GF.openings || []).find((o) => o.id === 'road') || { s0: 11.84, s1: 20.65 };
  const openA = westAt(roadOpen.s0, outerLat);      // 개구부 북(낮은 s) 끝 = 차도 오른쪽(+lat) 끝
  const openB = westAt(roadOpen.s1, outerLat);      // 개구부 남(높은 s) 끝 = 차도 왼쪽(−lat) 끝
  const mouth = [(openA[0] + openB[0]) / 2, (openA[1] + openB[1]) / 2];

  // 끝점 — 관리사무소 남측 앞마당(mo-plaza) 남측 가장자리 (기존 규약 그대로)
  const MOS = ANCHORS.stage3.managementOffice, VC = ANCHORS.island.visitorCenter;
  const moC = Math.cos(MOS.rot), moS = Math.sin(MOS.rot);
  const moPlazaV1 = MOS.size[1] / 2 + 6.1;
  const endU = GR.endU != null ? GR.endU : 4.0;
  const roadEnd = [VC.center[0] + endU * moC + moPlazaV1 * moS, VC.center[1] - endU * moS + moPlazaV1 * moC];

  const halfW = GR.halfWidth != null ? GR.halfWidth : 2.5;
  const mouthHalf = GR.mouthHalf != null ? GR.mouthHalf : 4.4;
  const taperLen = GR.taperLen != null ? GR.taperLen : 22.0;
  const curb = GR.curb != null ? GR.curb : 0.24;
  const flareLen = GR.flareLen != null ? GR.flareLen : 13.0;

  // ── 중심선 (Catmull-Rom, 기존과 동일 표본) ───────────────────────────────
  const ctrl = [mouth].concat((GR.control || []).map((p) => [p[0], p[1]]), [roadEnd]);
  const cr = (p0, p1, p2, p3, t) => {
    const t2 = t * t, t3 = t2 * t;
    return 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
  };
  const XZ = [];
  {
    const ext = [ctrl[0]].concat(ctrl, [ctrl[ctrl.length - 1]]);
    for (let i = 1; i < ext.length - 2; i++) {
      for (let k = 0; k < 10; k++) {
        const t = k / 10;
        XZ.push([cr(ext[i - 1][0], ext[i][0], ext[i + 1][0], ext[i + 2][0], t), cr(ext[i - 1][1], ext[i][1], ext[i + 1][1], ext[i + 2][1], t)]);
      }
    }
    XZ.push(ctrl[ctrl.length - 1]);
  }
  const N = XZ.length;
  const D = [0];
  for (let i = 1; i < N; i++) D.push(D[i - 1] + Math.hypot(XZ[i][0] - XZ[i - 1][0], XZ[i][1] - XZ[i - 1][1]));
  const L = D[N - 1];
  const dirs = [], rights = [];
  for (let i = 0; i < N; i++) {
    const a = XZ[Math.max(0, i - 1)], b = XZ[Math.min(N - 1, i + 1)];
    const d = grsVNorm([b[0] - a[0], b[1] - a[1]]);
    dirs.push(d); rights.push([-d[1], d[0]]);
  }
  const hwAt = (d) => {
    const t = grsClamp(d / taperLen, 0, 1);
    const f = 1 - t * t * (3 - 2 * t);
    return halfW + (mouthHalf - halfW) * f;
  };

  // ── 종단 프로파일 ─────────────────────────────────────────────────────────
  const PR = Object.assign({ topEase: 6.0, flatStart: 62.0, sagLen: 8.0, landLift: 0.08 }, GR.profile || {});
  const y0 = walkY;
  const yEnd = parkTop + 0.10 + (GR.endLift != null ? GR.endLift : 0.015);   // 13.915 (앞마당 상면 + 0.015)
  const yLand = parkTop + PR.landLift;                                      // 13.88 (지면 + 0.08)
  const Dflat = grsClamp(PR.flatStart, 20, L - 4);
  const aEase = Math.max(0.5, PR.topEase);
  const cEase = Math.max(0.5, PR.sagLen);
  const bSag = Math.max(aEase, Dflat - cEase);
  const gMax = (y0 - yLand) / Math.max(1e-6, Dflat - (aEase + cEase) / 2);
  const gFlat = (yEnd - yLand) / Math.max(1e-6, L - Dflat);

  // ∫0^d grade(t) dt — 상단 완화(smoothstep 0→1) · 일정 · 하단 완화(smoothstep 1→0)
  const dropAt = (d) => {
    const dd = grsClamp(d, 0, L);
    if (dd <= aEase) { const u = dd / aEase; return gMax * aEase * (u * u * u - (u * u * u * u) / 2); }
    if (dd <= bSag) return gMax * (aEase / 2 + (dd - aEase));
    if (dd <= Dflat) {
      const u = (dd - bSag) / cEase;
      return gMax * (aEase / 2 + (bSag - aEase) + cEase * (u - u * u * u + (u * u * u * u) / 2));
    }
    return (y0 - yLand) - gFlat * (dd - Dflat);   // (d > Dflat 구간은 yAt 이 직접 계산)
  };
  const yAt = (d) => {
    if (d <= Dflat) return y0 - dropAt(d);
    return yLand + gFlat * (d - Dflat);
  };
  const gradeAt = (d) => {
    if (d <= 0 || d >= Dflat) return d >= Dflat ? gFlat : 0;
    if (d < aEase) return gMax * grsSmooth(d / aEase);
    if (d <= bSag) return gMax;
    return gMax * (1 - grsSmooth((d - bSag) / cEase));
  };

  // ── 입구 플레어 — 첫 단면을 개구부선(openB…openA)에 맞추고 flareLen 에 걸쳐 소멸 ──
  const c0 = XZ[0], r0 = rights[0], hw0 = hwAt(0);
  const left0 = [c0[0] - r0[0] * hw0, c0[1] - r0[1] * hw0];
  const right0 = [c0[0] + r0[0] * hw0, c0[1] + r0[1] * hw0];
  const corrL = [openB[0] - left0[0], openB[1] - left0[1]];
  const corrR = [openA[0] - right0[0], openA[1] - right0[1]];
  const flareW = (d) => { const t = grsClamp(1 - d / flareLen, 0, 1); return t * t; };

  // ── 지반 융합 벤치(잔디 성토 법면) ────────────────────────────────────────
  const BK = Object.assign({ shoulderW: 0.45, slope: 0.36, roundW: 1.0, under: 0.04, underUnder: 0.16, cutSlope: 0.55, capY: crestY }, GR.bank || {});

  const pts = [];
  let gMaxActual = 0;
  for (let i = 0; i < N; i++) {
    const d = D[i], w = flareW(d), hw = hwAt(d);
    const x = XZ[i][0], z = XZ[i][1], rx = rights[i][0], rz = rights[i][1];
    const left = [x - rx * hw + corrL[0] * w, z - rz * hw + corrL[1] * w];
    const right = [x + rx * hw + corrR[0] * w, z + rz * hw + corrR[1] * w];
    const hwL = Math.hypot(left[0] - x, left[1] - z);
    const hwR = Math.hypot(right[0] - x, right[1] - z);
    pts.push({
      i, x, z, d, dir: dirs[i], rx, rz, hw, y: yAt(d), grade: gradeAt(d),
      left, right, hwL, hwR, flareW: w,
    });
    if (i > 0) gMaxActual = Math.max(gMaxActual, Math.abs((yAt(d) - yAt(D[i - 1])) / Math.max(1e-9, d - D[i - 1])));
  }

  // ── 차도 리본(아스팔트 다각형) 경계 — 왼쪽 가장자리 0→N−1 + 끝 단면 + 오른쪽 가장자리 N−1→0 + 입구 단면 ──
  const PX = new Float64Array(N), PZ = new Float64Array(N), PD = new Float64Array(N), PHW = new Float64Array(N), PY = new Float64Array(N);
  const LGX = new Float64Array(N), LGZ = new Float64Array(N), RGX = new Float64Array(N), RGZ = new Float64Array(N);
  const BX = [], BZ = [];
  for (let i = 0; i < N; i++) {
    PX[i] = pts[i].x; PZ[i] = pts[i].z; PD[i] = pts[i].d; PHW[i] = pts[i].hw; PY[i] = pts[i].y;
    LGX[i] = pts[i].left[0]; LGZ[i] = pts[i].left[1]; RGX[i] = pts[i].right[0]; RGZ[i] = pts[i].right[1];
    BX.push(LGX[i]); BZ.push(LGZ[i]);
  }
  for (let i = N - 1; i >= 0; i--) { BX.push(RGX[i]); BZ.push(RGZ[i]); }
  const BN = BX.length;
  let bx0 = Infinity, bx1 = -Infinity, bz0 = Infinity, bz1 = -Infinity;
  for (let i = 0; i < BN; i++) {
    if (BX[i] < bx0) bx0 = BX[i]; if (BX[i] > bx1) bx1 = BX[i];
    if (BZ[i] < bz0) bz0 = BZ[i]; if (BZ[i] > bz1) bz1 = BZ[i];
  }
  const maxY = Math.max(...PY);
  const bankMargin = (Math.min(maxY - BK.under, BK.capY + 0.2) - (parkTop - 0.5)) / Math.max(0.05, BK.slope) + curb + BK.shoulderW + BK.roundW + 2.5;
  bx0 -= bankMargin; bx1 += bankMargin; bz0 -= bankMargin; bz1 += bankMargin;

  // 점 → 중심선 최근접(호장 d · 횡거리 r) — 보고·진단용
  function nearest(x, z) {
    let bestD2 = Infinity, bd = 0, br = 0;
    for (let i = 0; i < N - 1; i++) {
      const ax = PX[i], az = PZ[i], ex = PX[i + 1] - ax, ez = PZ[i + 1] - az;
      const l2 = ex * ex + ez * ez;
      let t = l2 > 0 ? ((x - ax) * ex + (z - az) * ez) / l2 : 0;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const dx = x - (ax + ex * t), dz = z - (az + ez * t);
      const d2 = dx * dx + dz * dz;
      if (d2 < bestD2) {
        bestD2 = d2;
        bd = PD[i] + (PD[i + 1] - PD[i]) * t;
        const crs = ex * dz - ez * dx;                          // + = 진행 오른쪽(+lat)
        br = Math.sqrt(d2) * (crs >= 0 ? 1 : -1);
      }
    }
    return { d: bd, r: br };
  }

  function inRoad(x, z) {
    let c = false;
    for (let i = 0, j = BN - 1; i < BN; j = i++) {
      const zi = BZ[i], zj = BZ[j];
      if (((zi > z) !== (zj > z)) && (x < (BX[j] - BX[i]) * (z - zi) / (zj - zi) + BX[i])) c = !c;
    }
    return c;
  }
  function boundaryDist(x, z) {
    let best = Infinity;
    for (let i = 0; i < BN; i++) {
      const j = (i + 1) % BN;
      const ax = BX[i], az = BZ[i], ex = BX[j] - ax, ez = BZ[j] - az;
      const l2 = ex * ex + ez * ez;
      let t = l2 > 0 ? ((x - ax) * ex + (z - az) * ez) / l2 : 0;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const dx = x - (ax + ex * t), dz = z - (az + ez * t);
      const d2 = dx * dx + dz * dz;
      if (d2 < best) best = d2;
    }
    return Math.sqrt(best);
  }
  // 가장 가까운 횡단면(왼쪽 가장자리 → 오른쪽 가장자리 선분) — 플레어로 기울어진 단면까지 그대로 따라간다
  function nearestCross(x, z) {
    let best = Infinity, bi = 0, bt = 0;
    for (let i = 0; i < N; i++) {
      const ax = LGX[i], az = LGZ[i], ex = RGX[i] - ax, ez = RGZ[i] - az;
      const l2 = ex * ex + ez * ez;
      let t = l2 > 0 ? ((x - ax) * ex + (z - az) * ez) / l2 : 0;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const dx = x - (ax + ex * t), dz = z - (az + ez * t);
      const d2 = dx * dx + dz * dz;
      if (d2 < best) { best = d2; bi = i; bt = t; }
    }
    return { i: bi, t: bt, dist: Math.sqrt(best) };
  }
  // 리본 정보: 부호 있는 바깥거리 e(안쪽 음수) · 최근접 단면 i · 보수적 노면 높이 y(이웃 단면 최솟값)
  function ribbon(x, z) {
    if (x < bx0 || x > bx1 || z < bz0 || z > bz1) return null;
    const inside = inRoad(x, z);
    const dist = boundaryDist(x, z);
    const nc = nearestCross(x, z);
    const i0 = Math.max(0, nc.i - 1), i1 = Math.min(N - 1, nc.i + 1);
    let yMin = PY[nc.i];
    if (PY[i0] < yMin) yMin = PY[i0];
    if (PY[i1] < yMin) yMin = PY[i1];
    // 최근접 단면 높이와 이웃 최솟값의 중간 — 실제 리본 높이보다 최대 0.04 m 낮게(보수적) 잡아 노면 뚫림을 막는다
    const y = 0.5 * (PY[nc.i] + yMin);
    return { e: inside ? -dist : dist, i: nc.i, t: nc.t, y };
  }
  const slopeDrop = (s) => {
    if (s <= 0) return 0;
    const u = Math.min(1, s / BK.roundW);
    return s <= BK.roundW
      ? BK.slope * BK.roundW * (u * u * u - (u * u * u * u) / 2)
      : BK.slope * (BK.roundW / 2 + (s - BK.roundW));
  };

  // v3.7.2 절토·성토 공용 지반 프로파일 — 차도 리본 경계에서의 바깥거리 e 로 정의한다:
  //   e ≤ 0        아스팔트 아래           → 노면 − underUnder(0.16)  (지형이 노면을 뚫지 않도록 깊게)
  //   0 < e ≤ curb 연석 아래               → 노면 − underUnder → −under 로 상승 (연석 메시에 가려진다)
  //   e ≤ curb+shoulderW 어깨              → 노면 − under(0.04) 평평 — 잔디가 연석 옆면 아래에 맞물린다
  //   그 바깥                              → roundW 완화 + slope(36%) 성토 잔디 법면(하강) / cutSlope(55%) 절토 잔디 비탈(상승)
  //   성토 정상(21.55) 위로는 올리지 않는다 (G8 정상 불변)
  //  heightQuery 는 terrain = clamp(자연 지형, down, up) 로 쓴다.
  function bankProfile(x, z) {
    const rb = ribbon(x, z);
    if (!rb) return null;
    const e = rb.e, y = rb.y;
    const e0 = curb + BK.shoulderW;
    let base;
    if (e <= 0) base = y - BK.underUnder;
    else if (e <= curb) base = y - BK.underUnder + (BK.underUnder - BK.under) * (e / curb);
    else base = y - BK.under;
    let down, up;
    if (e <= e0) { down = base; up = base; }
    else {
      const s = e - e0;
      down = base - slopeDrop(s);
      up = base + BK.cutSlope * s;
    }
    if (down > BK.capY) down = BK.capY;
    if (up > BK.capY) up = BK.capY;
    if (up <= parkTop - 0.5) return null;
    return { down, up, e, y, i: rb.i, base };
  }
  function bankTarget(x, z) {
    const bp = bankProfile(x, z);
    return bp ? bp.down : null;
  }

  // v3.7.2 지형 메시 세분화용 — 차도·잔디 법면 영향권이면 짧은 최대 모서리(1.8 m)를 돌려준다.
  //  (거친 삼각형 하나가 차도 위를 가로지르면 그 평면이 아스팔트를 뚫고 올라온다 — terrainCore detailEdgeFn)
  function detailEdge(x, z) {
    if (x < bx0 || x > bx1 || z < bz0 || z > bz1) return Infinity;
    const nc = nearestCross(x, z);
    const i0 = Math.max(0, nc.i - 1), i1 = Math.min(N - 1, nc.i + 1);
    let y = PY[nc.i];
    if (PY[i0] < y) y = PY[i0];
    if (PY[i1] < y) y = PY[i1];
    const fillH = Math.max(0, Math.min(y - BK.under, BK.capY + 0.2) - (parkTop - 0.2));
    const eLim = curb + BK.shoulderW + BK.roundW + 0.8 + Math.min(8.5, fillH / BK.slope) + 0.6;
    return nc.dist <= eLim ? 1.8 : Infinity;
  }

  return {
    mouth, openA, openB, roadEnd, ctrl, pts, len: L, N,
    halfW, mouthHalf, hws: hwAt, curb,
    y0, yEnd, yLand, parkTop, crestY, gMax, gFlat, Dflat, aEase, cEase, bSag,
    gMaxActual, yAt, gradeAt, flareLen, corrL, corrR, flareW,
    bank: { shoulderW: BK.shoulderW, slope: BK.slope, roundW: BK.roundW, under: BK.under, underUnder: BK.underUnder, cutSlope: BK.cutSlope, capY: BK.capY },
    bankTarget, bankProfile, nearest, detailEdge,
  };
}

export function getGateRoadShape() {
  if (!GRS_CACHE) GRS_CACHE = grsBuild();
  return GRS_CACHE;
}

// heightQuery 용 — 지반 융합 목표 높이(절대 y) 또는 null
export function gateRoadBankTarget(x, z) {
  return getGateRoadShape().bankTarget(x, z);
}

// heightQuery 용 — 절토·성토 공용 프로파일 { down, up } 또는 null
export function gateRoadBankProfile(x, z) {
  return getGateRoadShape().bankProfile(x, z);
}

// island 지형 메시 세분화용 — 영향권이면 최대 모서리 길이(1.8 m), 밖이면 Infinity
export function gateRoadDetailEdge(x, z) {
  return getGateRoadShape().detailEdge(x, z);
}
