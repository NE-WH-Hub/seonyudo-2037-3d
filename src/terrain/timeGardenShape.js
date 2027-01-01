// 선유도 v2 — v3.7.4: 시간의 정원 「반지하 생태공원 + 상부 육교(데크교) + 하강 계단」 단일 기하 정의 (순수 JS · Three 의존 0)
//  · 구 제1 약품침전지(41.0 × 41.4 m · tgsRot +57°)를 실제 지형에서 4.60 m 깊이(y 13.80 → 9.20)로 절토한 침강형 생태정원.
//  · 외곽 콘크리트 수조벽(두께 0.45 m) 안쪽 = 개구부(지형 메시 hole), 내부 십자 격벽 4면은 바닥→육교 하부(13.62)까지 서는 구조벽 + 통행 개구부.
//  · 상부 육교: 사용자 지도 19778 보라색 선 그대로 — 가로 1줄(u=+6.2, v 방향) + 세로 3줄(v=-6.4·+6.4·+15.0, u 방향).
//    상면 y 13.90 (둘레 산책로 timeRing 상면 13.89 대비 +0.01 ≤ 0.05) · 폭 2.6 m · 목재 데크 + 철골 보 + 양측 난간.
//  · 하강 계단 2곳(북서 timeStairW · 남동 timeStairE): 지상 랜딩(y 13.90)에서 27 디딤판 × 0.30 m 로 반지하 바닥(y 9.20)까지.
//  · 이 모듈의 값을 heightQuery(지형 절토) · buildingLayout · waterGardens(빌더) · trails36Layout(둘레 산책로 개구부) · 검증 스크립트가 함께 읽는다.

import { ANCHORS } from '../config/anchors.js';
import { DESIGN_EL, yFromEL } from '../config/datum.js';

const tgsA = ANCHORS.island.timeGarden;
const tgsS = ANCHORS.stage3.timeGarden;
const tgsSUN = tgsS.sunken;
const tgsOVP = tgsS.overpass;
const tgsSTR = tgsS.stairs;
const tgsDIMS = tgsS.stairDims;

const tgsRot = tgsA.rot || 0;
const tgsCos = Math.cos(tgsRot), tgsSin = Math.sin(tgsRot);
const tgsCenter = tgsA.center.slice();
const tgsW = tgsA.size[0], tgsD = tgsA.size[1];
const tgsWallT = tgsS.curbT;                                  // 0.45
const tgsHu = tgsW / 2, tgsHv = tgsD / 2;                           // 20.5 · 20.7
const tgsInnerU = tgsHu - tgsWallT / 2;                          // 20.275 (수조벽 안쪽 면)
const tgsInnerV = tgsHv - tgsWallT / 2;                          // 20.475
const tgsGroundY = yFromEL(DESIGN_EL.parkTop);             // 13.80
const tgsDepth = tgsSUN.depth;                                // 4.60
const tgsFloorY = tgsSUN.floorY;                              // 9.20 (= tgsGroundY − tgsDepth)
const tgsFloorEmbed = tgsSUN.floorEmbed;                      // 0.60 (바닥 슬래브 하면 8.60)
const tgsWallTopOffset = tgsSUN.wallTopOffset;                // 0.04 → 수조벽 상단 13.84
const tgsWallTopY = tgsGroundY + tgsWallTopOffset;               // 13.84
const tgsDeckTopY = tgsOVP.deckTopY;                          // 13.90 (육교·계단 랜딩 상면)
const tgsPlankT = tgsOVP.plankT;                              // 0.05
const tgsBeamH = tgsOVP.beamH;                                // 0.22
const tgsBeamW = tgsOVP.beamW;                                // 0.16
const tgsBeamTopY = tgsDeckTopY - tgsPlankT;                     // 13.85
const tgsBeamBotY = tgsBeamTopY - tgsBeamH;                      // 13.63
const tgsPartitionTopY = tgsBeamBotY - 0.01;                  // 13.62 (격벽 상단 = 철골 보 받침)
const tgsWaterY = tgsFloorY + tgsSUN.waterOffset;                // 9.30 (습지 소형 수조 수면)
const tgsRing = tgsOVP.ring;                                  // 둘레 산책로 중심선 u0 -22.5 · u1 22.9 · v0 -22.9 · v1 22.3
const tgsBridgeW = tgsOVP.width;                              // 2.6
const tgsBridgeHalf = tgsBridgeW / 2;                         // 1.3
const tgsRailH = tgsOVP.railH;                                // 1.05
const tgsRiser = (tgsDeckTopY - tgsFloorY) / (tgsDIMS.steps + 1);   // (13.90−9.20)/28 = 0.167857…
const tgsTread = tgsDIMS.tread;                               // 0.30
const tgsStairW = tgsDIMS.width;                              // 2.3

// 월드 ↔ 로컬 (u = 화단 폭/북동 축 · v = 화단 길이/남동 축)
export function tgWorld(u, v) {
  return [tgsCenter[0] + u * tgsCos + v * tgsSin, tgsCenter[1] - u * tgsSin + v * tgsCos];
}
export function tgUV(x, z) {
  const dx = x - tgsCenter[0], dz = z - tgsCenter[1];
  return [dx * tgsCos - dz * tgsSin, dx * tgsSin + dz * tgsCos];
}
// 반지하 내부(수조벽 안쪽 면 기준) — 경계선 위 점은 바깥(지상 13.80)으로 본다.
export function isSunkenInterior(x, z) {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return false;
  const dx = x - tgsCenter[0], dz = z - tgsCenter[1];
  // 빠른 바운딩 박스 거르기 (회전 사각형 외접원 반지름 ≈ 29.2 m)
  if (dx * dx + dz * dz > 900) return false;
  const u = dx * tgsCos - dz * tgsSin, v = dx * tgsSin + dz * tgsCos;
  return Math.abs(u) < tgsInnerU - 1e-6 && Math.abs(v) < tgsInnerV - 1e-6;
}
// 지형 메시 hole 4모서리(월드) — 수조벽 안쪽 면의 수직면과 정확히 맞물린다.
export function timeGardenHoleCorners() {
  return [[-tgsInnerU, -tgsInnerV], [tgsInnerU, -tgsInnerV], [tgsInnerU, tgsInnerV], [-tgsInnerU, tgsInnerV]].map(([u, v]) => tgWorld(u, v));
}

// ── 내부 격벽 4면 (기존 십자 격벽) — 바닥→tgsPartitionTopY 구조벽 + 통행 개구부 3곳씩 ────────
//   축 'v' = u 고정·v 방향 벽 (cross_u0 · cross_u1) / 축 'u' = v 고정·u 방향 벽 (cross_v0 · cross_v1)
//   cross_v 벽은 cross_u 벽에 맞닿는 3구간으로 나눠 겹침(코플래너 z-fight) 0.
const openSpec = tgsSUN.partitionOpenings;
function tgsPartitions() {
  const t = tgsWallT, out = [];
  const spans = (axis, coord) => {
    if (axis === 'v') return [[-tgsInnerV, tgsInnerV]];
    const w0 = Math.abs(coord), a = -tgsInnerU, b = tgsInnerU;
    return [[a, -6.425], [-5.975, 5.975], [6.425, b]];
  };
  const walls = [
    { id: 'cross_u0', axis: 'v', coord: tgsS.crossU[0] },
    { id: 'cross_u1', axis: 'v', coord: tgsS.crossU[1] },
    { id: 'cross_v0', axis: 'u', coord: tgsS.crossV[0] },
    { id: 'cross_v1', axis: 'u', coord: tgsS.crossV[1] },
  ];
  for (const w of walls) {
    const openings = (openSpec[w.id] || []).map((o) => ({ at: o.at, w: o.w, h: o.h }));
    const boxes = [];
    for (const [a0, a1] of spans(w.axis, w.coord)) {
      // 이 구간에 들어오는 개구부만 (개구부 폭이 구간 안에 온전히 들어야 함)
      const ops = openings.filter((o) => o.at - o.w / 2 >= a0 - 1e-6 && o.at + o.w / 2 <= a1 + 1e-6).sort((p, q) => p.at - q.at);
      let cur = a0;
      for (const o of ops) {
        const oa = o.at - o.w / 2, ob = o.at + o.w / 2;
        if (oa - cur > 0.06) boxes.push({ a0: +cur.toFixed(3), a1: +oa.toFixed(3), y0: +(tgsFloorY - 0.15).toFixed(3), y1: tgsPartitionTopY, kind: 'solid' });
        boxes.push({ a0: +oa.toFixed(3), a1: +ob.toFixed(3), y0: +(tgsFloorY + o.h).toFixed(3), y1: tgsPartitionTopY, kind: 'lintel' });
        cur = ob;
      }
      if (a1 - cur > 0.06) boxes.push({ a0: +cur.toFixed(3), a1: +a1.toFixed(3), y0: +(tgsFloorY - 0.15).toFixed(3), y1: tgsPartitionTopY, kind: 'solid' });
    }
    out.push({ id: w.id, axis: w.axis, coord: w.coord, thickness: t, topY: tgsPartitionTopY, baseY: tgsFloorY - 0.15, openings, boxes });
  }
  return out;
}

// ── 상부 육교(보행 데크교) — 가로 1줄 + 세로 3줄 ─────────────────────────────────────────
//   교차부는 가로(u=+6.2) 데크가 연속으로 지나고, 세로 3줄은 가로 데크 양측면(u = 6.2 ± 1.3)에서 정확히 맞대어 끊긴다.
//   → 겹침 0 · 코플래너 0, 가로 데크가 교차 플랫폼 역할. 가로 난간은 교차 구간(v_k ± 1.4)에서 개구.
export function tgsOverpass() {
  const decks = [];
  const crossings = tgsOVP.verticals.map((v) => v.v);           // [-6.4, 6.4, 15.0]
  const h = tgsOVP.horizontal;
  decks.push({
    id: 'timeBridgeH', axis: 'v', coord: h.u, a0: h.v0, a1: h.v1,
    topY: tgsDeckTopY, bottomY: tgsBeamBotY, width: tgsBridgeW, support: 'partition',
    railGaps: crossings.map((v) => ({ c: v, half: tgsBridgeHalf + 0.1 })),
    crossingV: crossings,
  });
  for (const v of tgsOVP.verticals) {
    const uc = h.u;
    const segs = [[v.u0, +(uc - tgsBridgeHalf).toFixed(3)], [+(uc + tgsBridgeHalf).toFixed(3), v.u1]];
    for (let i = 0; i < segs.length; i++) {
      decks.push({
        id: `${v.id}_${i === 0 ? 'w' : 'e'}`, axis: 'u', coord: v.v, a0: segs[i][0], a1: segs[i][1],
        topY: tgsDeckTopY, bottomY: tgsBeamBotY, width: tgsBridgeW, support: v.support || 'wall',
        piers: (v.piersU || []).filter((u) => u >= segs[i][0] + 0.3 && u <= segs[i][1] - 0.3),
        railGaps: [],
      });
    }
  }
  return decks;
}

// ── 하강 계단 2곳 — 북서(timeStairW: v+ 방향 하강) · 남동(timeStairE: u− 방향 하강) ─────────
export function tgsStairs() {
  const n = tgsDIMS.steps;
  const out = [];
  for (const st of tgsSTR) {
    const steps = [];
    for (let k = 1; k <= n; k++) {
      const topY = +(tgsDeckTopY - k * tgsRiser).toFixed(4);
      let u0, u1, v0, v1;
      if (st.runAxis === 'v') {
        u0 = st.across[0]; u1 = st.across[1];
        const va = st.topCoord + (k - 1) * tgsTread, vb = st.topCoord + k * tgsTread;
        v0 = Math.min(va, vb); v1 = Math.max(va, vb);
      } else {
        v0 = st.across[0]; v1 = st.across[1];
        const ua = st.topCoord - (k - 1) * tgsTread, ub = st.topCoord - k * tgsTread;
        u0 = Math.min(ua, ub); u1 = Math.max(ua, ub);
      }
      steps.push({ i: k, u0: +u0.toFixed(3), u1: +u1.toFixed(3), v0: +v0.toFixed(3), v1: +v1.toFixed(3), topY, bottomY: +(tgsFloorY - 0.05).toFixed(3) });
    }
    const run = n * tgsTread;
    const bottomCoord = st.runAxis === 'v' ? st.topCoord + run : st.topCoord - run;
    out.push({
      id: st.id, runAxis: st.runAxis, across: st.across.slice(), topCoord: st.topCoord,
      dir: st.runAxis === 'v' ? [0, 1] : [-1, 0],
      landing: Object.assign({ topY: tgsDeckTopY }, st.landing),
      ringGap: st.ringGap.slice(),
      steps, stepCount: n, rise: +tgsRiser.toFixed(6), tread: tgsTread, run: +run.toFixed(2),
      topY: tgsDeckTopY, bottomY: tgsFloorY, bottomCoord: +bottomCoord.toFixed(3),
      width: tgsStairW, length: +run.toFixed(2),
    });
  }
  return out;
}

// ── 외곽 지상 난간: 수조벽 상단(코핑 13.84) 둘레 — 육교·계단 진입부는 깔끔히 개구 ─────────
export function tgsRimRail() {
  const sides = [
    // v5.0: 서벽(v0) 중앙 bay(u −6.2 … +6.2) 전면 개방 — 서측 통합 지하 정원과 단차 0 직결(westGardenShape.js)
    { id: 'v0', fixedAxis: 'v', coord: -tgsHv, from: -tgsHu, to: tgsHu, openings: [[-20.05, -17.45], [tgsS.crossU[0], tgsS.crossU[1]], [4.8, 7.6]] },
    { id: 'v1', fixedAxis: 'v', coord: tgsHv, from: -tgsHu, to: tgsHu, openings: [[4.8, 7.6]] },
    { id: 'u0', fixedAxis: 'u', coord: -tgsHu, from: -tgsHv, to: tgsHv, openings: [[-7.8, -5.0], [5.0, 7.8], [13.6, 16.4]] },
    { id: 'u1', fixedAxis: 'u', coord: tgsHu, from: -tgsHv, to: tgsHv, openings: [[-7.8, -5.0], [5.0, 7.8], [13.6, 16.4], [17.8, 20.3]] },
  ];
  return sides.map((s) => {
    const ops = s.openings.slice().sort((a, b) => a[0] - b[0]);
    const segs = [];
    let cur = s.from;
    for (const [a, b] of ops) {
      if (a - cur > 0.35) segs.push([+cur.toFixed(2), +a.toFixed(2)]);
      cur = b;
    }
    if (s.to - cur > 0.35) segs.push([+cur.toFixed(2), +s.to.toFixed(2)]);
    return { id: 'rim_' + s.id, fixedAxis: s.fixedAxis, coord: s.coord, baseY: tgsWallTopY, height: tgsRailH, openings: s.openings.map((o) => o.slice()), segments: segs };
  });
}

// ── 반지하 바닥 습지 소형 수조 4곳(방향원·고사리원·이끼원·덩굴원 구획별 1곳) ──────────────
export const TG_POOLS = Object.freeze((tgsSUN.pools || []).map((p) => ({ id: p.id, u: p.u, v: p.v, ru: p.ru, rv: p.rv, label: p.label || p.id })));

// ── 반지하 바닥 산책로: 중앙 십자 목재 데크보드 + 디딤석 4줄 + 계단 하단 패드 ─────────────
export const TG_FLOOR_PLAN = Object.freeze({
  topOffset: 0.07,
  boardwalks: [
    { id: 'floorWalkNS', u0: -0.8, u1: 0.8, v0: -19.9, v1: 19.9 },
    { id: 'floorWalkEW0', u0: -19.9, u1: -0.8, v0: -0.8, v1: 0.8 },
    { id: 'floorWalkEW1', u0: 0.8, u1: 19.9, v0: -0.8, v1: 0.8 },
  ],
  pads: [
    { id: 'stairPadW', u0: -19.9, u1: -17.6, v0: -11.85, v1: -10.95 },
    { id: 'stairPadE', u0: 9.95, u1: 10.8, v0: 17.9, v1: 20.2 },
  ],
  stepping: [
    { id: 'floorStonesW', pts: [[-18.75, -10.3], [-18.75, -1.5]] },
    { id: 'floorStonesE', pts: [[10.25, 18.6], [8.6, 16.0], [6.2, 12.6], [3.4, 9.6], [1.3, 7.1]] },
    { id: 'floorStonesNE', pts: [[0.95, -10.0], [6.2, -12.6], [8.6, -12.2]] },
    { id: 'floorStonesSW', pts: [[-11.0, 0.95], [-13.2, 6.2], [-13.6, 8.0]] },
  ],
  stoneR: 0.34,
  stoneStep: 0.85,
});
// 디딤석 위치 목록(로컬 uv) — 빌더·식재 회피·검증 공용
export function tgsFloorSteppingStones() {
  const out = [];
  for (const sp of TG_FLOOR_PLAN.stepping) {
    const pts = sp.pts;
    let idx = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const n = Math.max(1, Math.round(L / TG_FLOOR_PLAN.stoneStep));
      for (let k = (i === 0 ? 0 : 1); k <= n; k++) {
        const t = k / n;
        out.push({ id: `${sp.id}_${idx++}`, path: sp.id, u: +(a[0] + (b[0] - a[0]) * t).toFixed(3), v: +(a[1] + (b[1] - a[1]) * t).toFixed(3) });
      }
    }
  }
  return out;
}

export const TG_SHAPE = Object.freeze({
  center: tgsCenter, rot: tgsRot, cos: tgsCos, sin: tgsSin, W: tgsW, D: tgsD, hu: tgsHu, hv: tgsHv,
  wallT: tgsWallT, innerU: tgsInnerU, innerV: tgsInnerV,
  groundY: tgsGroundY, depth: tgsDepth, floorY: tgsFloorY, floorEmbed: tgsFloorEmbed,
  wallTopOffset: tgsWallTopOffset, wallTopY: tgsWallTopY,
  deckTopY: tgsDeckTopY, plankT: tgsPlankT, beamH: tgsBeamH, beamW: tgsBeamW, beamTopY: tgsBeamTopY, beamBotY: tgsBeamBotY,
  partitionTopY: tgsPartitionTopY,
  waterY: tgsWaterY, ring: tgsRing, bridgeW: tgsBridgeW, bridgeHalf: tgsBridgeHalf, railH: tgsRailH,
  riser: tgsRiser, tread: tgsTread, stairW: tgsStairW,
  stoneR: TG_FLOOR_PLAN.stoneR,
});

export function tgsTimeGardenStructure() {
  return {
    tg: TG_SHAPE,
    partitions: tgsPartitions(),
    overpass: tgsOverpass(),
    stairs: tgsStairs(),
    rimRail: tgsRimRail(),
    pools: TG_POOLS.map((p) => ({ id: p.id, u: p.u, v: p.v, ru: p.ru, rv: p.rv, waterY: tgsWaterY, label: p.label })),
    floor: {
      topOffset: TG_FLOOR_PLAN.topOffset,
      boardwalks: TG_FLOOR_PLAN.boardwalks.map((b) => Object.assign({ topY: +(tgsFloorY + TG_FLOOR_PLAN.topOffset).toFixed(3) }, b)),
      pads: TG_FLOOR_PLAN.pads.map((p) => Object.assign({ topY: +(tgsFloorY + TG_FLOOR_PLAN.topOffset).toFixed(3) }, p)),
      stones: tgsFloorSteppingStones().map((s) => ({ id: s.id, path: s.path, u: s.u, v: s.v, y: +(tgsFloorY + 0.045).toFixed(3), r: TG_FLOOR_PLAN.stoneR })),
    },
    holeCorners: timeGardenHoleCorners(),
  };
}
