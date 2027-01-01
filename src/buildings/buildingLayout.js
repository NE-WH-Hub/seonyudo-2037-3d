// 선유도 v2 — 3단계 건물·정원 순수 기하 레이아웃 (Three.js 의존 0)
// · 모든 건물·기둥·온실·검문소·수조의 좌표/표고/착지 기준의 단일 계산원.
// · Three 빌더(src/buildings/*.js)와 검증 스크립트(scripts/verify_stage3_buildings.py)가
//   이 모듈을 그대로 실행한다.
// · 앵커는 anchors.js (island.* · checkpoint · stage3.*), 높이는 datum.yFromEL()만 사용.
// · 착지 규칙: 육지 → baseY = getGroundHeight(x,z) − 0.5 이하, 수중 → RIVER_BED_Y.

import { yFromEL, DESIGN_EL, OBSERVATORY_DECK_EL, RIVER_BED_Y, WATER_Y } from '../config/datum.js';
import { ANCHORS } from '../config/anchors.js';
import { getGroundHeight, getZoneAt, getFieldAt, ZONE_RIVER } from '../terrain/heightQuery.js';
import { tgsTimeGardenStructure } from '../terrain/timeGardenShape.js';
import { buildYanghwaLayout, buildObservatoryLayout, vNorm, vRight, vAdd, vScale } from '../bridges/bridgeGeometry.js';

const BL_EPS = 1e-6;
const BL_R2D = 180 / Math.PI;

function blFrame(center, rot) {
  const c = Math.cos(rot), s = Math.sin(rot);
  return {
    center, rot, cos: c, sin: s,
    uv: (u, v) => [center[0] + u * c + v * s, center[1] - u * s + v * c],
  };
}

function blSample(x, z) {
  const zone = getZoneAt(x, z);
  if (zone === ZONE_RIVER) {
    return { x, z, zone, inRiver: true, groundY: WATER_Y, field: 0, baseRefY: RIVER_BED_Y };
  }
  const g = getGroundHeight(x, z);
  return { x, z, zone, inRiver: false, groundY: g, field: getFieldAt(x, z, zone), baseRefY: g };
}

function blRectInfo(frame, w, l) {
  const corners = [
    frame.uv(-w / 2, -l / 2), frame.uv(w / 2, -l / 2),
    frame.uv(w / 2, l / 2), frame.uv(-w / 2, l / 2),
  ].map((p) => blSample(p[0], p[1]));
  const center = blSample(frame.center[0], frame.center[1]);
  const gs = corners.map((c) => c.groundY);
  return {
    center, corners,
    groundCenterY: center.groundY,
    minCornerGroundY: Math.min.apply(null, gs),
    maxCornerGroundY: Math.max.apply(null, gs),
    allZoneA: center.zone === 'A_seonyudo' && corners.every((c) => c.zone === 'A_seonyudo'),
    allPlateau: center.field >= 34.6 && corners.every((c) => c.field >= 34.6 - 1e-6),
  };
}

function blBaseY(corners, center, embed) {
  let minRef = center.inRiver ? center.baseRefY : center.groundY;
  for (const c of corners) {
    const ref = c.inRiver ? c.baseRefY : c.groundY;
    if (ref < minRef) minRef = ref;
  }
  return minRef - embed;
}

// ── 1. 선유도이야기관 (52×15 · rot 1.014 rad = −58.1° 회전 규약) ────────────────
export function layoutStoryHall() {
  const A = ANCHORS.island.storyHall, S = ANCHORS.stage3.storyHall;
  const frame = blFrame(A.center.slice(), A.rot);
  const W = A.size[0], D = A.size[1];
  const rect = blRectInfo(frame, W, D);
  const groundY = yFromEL(S.groundEL);       // EL +16.20
  const midY = yFromEL(S.midEL);             // EL +18.00
  const roofY = yFromEL(S.roofEL);           // EL +19.70
  const baseY = blBaseY(rect.corners, rect.center, S.plinth.embed);
  const apronTopY = Math.max(rect.maxCornerGroundY, rect.groundCenterY) + S.apron.topOffset;
  const apronBaseY = apronTopY - S.apron.thickness;
  const apronCorners = [
    frame.uv(S.apron.u0, S.apron.v0), frame.uv(S.apron.u1, S.apron.v0),
    frame.uv(S.apron.u1, S.apron.v1), frame.uv(S.apron.u0, S.apron.v1),
  ].map((p) => blSample(p[0], p[1]));

  // PV 모듈 72개 (4행 × 18열) — 경사 22°, 로컬 +v(동남) 방향
  const pv = [];
  const tilt = S.pv.tiltDeg / BL_R2D;
  for (let r = 0; r < S.pv.rows; r++) {
    for (let c = 0; c < S.pv.cols; c++) {
      const u = S.pv.colU0 + c * S.pv.colStep;
      const v = S.pv.rowV[r];
      const p = frame.uv(u, v);
      pv.push({
        id: `pv_${r}_${c}`, row: r, col: c, u, v,
        x: p[0], z: p[1], y: roofY + S.pv.lift, tilt,
        w: S.pv.moduleU, h: S.pv.moduleV,
      });
    }
  }

  // 동측 앞마당 녹슨 코르텐 강판 경사벽 2면 — 하단 매립
  const corten = S.cortenWalls.map((w) => {
    const t = w.tiltDeg / BL_R2D;
    const hHalf = w.height / 2;
    const bottomU = w.u, bottomV = w.v;
    const bottomY = rect.groundCenterY - w.embed;
    const centerU = bottomU, centerV = bottomV + hHalf * Math.sin(t);
    const centerY = bottomY + hHalf * Math.cos(t);
    const topY = bottomY + w.height * Math.cos(t);
    const topV = bottomV + w.height * Math.sin(t);
    const bp = frame.uv(centerU, centerV);
    return {
      id: w.id, u: centerU, v: centerV, x: bp[0], z: bp[1], y: centerY,
      length: w.length, height: w.height, thickness: w.thickness, tilt: t,
      bottomY, bottomV, topY, topV,
      baseGroundY: rect.groundCenterY, embedded: bottomY <= rect.groundCenterY - w.embed + BL_EPS,
      bottomEdgeWorld: frame.uv(w.u, w.v), topEdgeWorld: frame.uv(w.u, topV),
    };
  });

  return {
    id: 'storyHall', center: A.center.slice(), rot: A.rot, size: [W, D], frame,
    groundEL: S.groundEL, midEL: S.midEL, roofEL: S.roofEL,
    groundY, midY, roofY, baseY,
    heightToRoof: roofY - groundY,
    rect, apron: {
      u0: S.apron.u0, u1: S.apron.u1, v0: S.apron.v0, v1: S.apron.v1,
      topY: apronTopY, baseY: apronBaseY, thickness: S.apron.thickness,
      corners: apronCorners, allZoneA: apronCorners.every((c) => c.zone === 'A_seonyudo'),
      embedded: apronBaseY <= rect.groundCenterY - 0.25 + BL_EPS,
    },
    plinth: { marginU: S.plinth.marginU, marginV: S.plinth.marginV, baseY, topY: groundY, embedded: baseY <= rect.minCornerGroundY - 0.4 + BL_EPS },
    pv, pvCount: pv.length,
    louver: Object.assign({}, S.louver, { x: frame.uv(S.louver.u, S.louver.v)[0], z: frame.uv(S.louver.u, S.louver.v)[1], y: roofY + S.louver.size[1] / 2 }),
    corten, cortenCount: corten.length,
  };
}

// ── 2. 녹색기둥의 정원 (32×30 · 6×6 기둥 36개 · 높이 5.25) ───────────────────
export function layoutGreenPillars() {
  const A = ANCHORS.island.greenPillarGarden, S = ANCHORS.stage3.greenPillars;
  const frame = blFrame(A.center.slice(), A.rot);
  const rect = blRectInfo(frame, A.size[0], A.size[1]);
  const groundY = rect.groundCenterY;
  const pavingTopY = groundY + S.pavingOffset;
  const pavingBaseY = pavingTopY - S.pavingThickness;
  const columns = [];
  const half = (S.cols - 1) / 2;
  for (let r = 0; r < S.rows; r++) {
    for (let c = 0; c < S.cols; c++) {
      const u = (c - half) * S.spacing;
      const v = (r - half) * S.spacing;
      const p = frame.uv(u, v);
      const s = blSample(p[0], p[1]);
      columns.push({
        id: `gp_${r}_${c}`, row: r, col: c, u, v, x: p[0], z: p[1],
        groundY: s.groundY, baseY: s.groundY - S.embed, topY: s.groundY + S.height,
        height: S.height, size: S.columnSize,
        embedded: s.groundY - S.embed <= s.groundY - S.embed + BL_EPS,
      });
    }
  }
  const frameSpan = (S.cols - 1) * S.spacing + S.beamOverhang * 2;
  // 상부 격자 프레임 보의 배치선 — 기둥 줄(±12.5 m)과 1:1 일치해야 한다 (오프셋에 spacing 을 이중 곱하지 말 것)
  const frameBeamOffsets = [];
  for (let r = 0; r < S.rows; r++) frameBeamOffsets.push((r - half) * S.spacing);
  const frameBeamMaxOff = Math.max.apply(null, frameBeamOffsets.map((o) => Math.abs(o)));
  const frameBeamWithoutOK = frameBeamOffsets.every((o) => columns.some((c) => Math.abs(c.v - o) < 1e-9));
  const frameBeamWithinFootprint = (frameSpan / 2 <= A.size[0] / 2 - 0.2) && (frameBeamMaxOff + S.beamWidth / 2 <= A.size[1] / 2 - 0.2) && frameBeamWithoutOK;
  const basins = (S.basins || []).map((b, i) => {
    const p = frame.uv(b.u, b.v);
    const s = blSample(p[0], p[1]);
    return {
      id: `gpBasin_${i}`, u: b.u, v: b.v, x: p[0], z: p[1],
      size: S.featureSize, wallTopY: s.groundY + 0.46, baseY: s.groundY - 0.45,
      waterY: s.groundY + S.basinWaterOffset, groundY: s.groundY,
    };
  });
  const planters = (S.planters || []).map((b, i) => {
    const p = frame.uv(b.u, b.v);
    const s = blSample(p[0], p[1]);
    return {
      id: `gpPlanter_${i}`, u: b.u, v: b.v, x: p[0], z: p[1],
      size: S.featureSize, wallTopY: s.groundY + 0.42, baseY: s.groundY - 0.45,
      soilY: s.groundY + 0.34, groundY: s.groundY,
    };
  });
  return {
    id: 'greenPillarGarden', center: A.center.slice(), rot: A.rot, size: A.size.slice(), frame,
    groundY, pavingTopY, pavingBaseY, pavingEmbedded: pavingBaseY <= groundY - 0.4 + BL_EPS,
    height: S.height, spacing: S.spacing, rows: S.rows, cols: S.cols,
    columns, columnCount: columns.length,
    frameSpan, frameBeamOffsets, frameHalf: half * S.spacing, frameBeamWithinFootprint, beamTopY: groundY + S.height, beamBottomY: groundY + S.height - S.beamDepth,
    basins, planters, rect,
    allColumnsEmbedded: columns.every((c) => c.baseY <= c.groundY - S.embed + BL_EPS && c.topY > c.groundY),
  };
}

// ── 3. 선유정 (전통 정자 · 화강암 기단 + 12 목조 기둥 + 기와지붕) ──────────────
// 2026-12-31 (v3.8.2): 사용자 편집 JSON dy +1.1 반영 — 기단 상면 = 중심 지반 + 0.10 + dy(1.1) = y 15.00.
//   기단 하면은 새 위치 지반(최저 모서리 − 0.8 m)에 다시 정착시켜 부유 0 · 매립 유지.
export function layoutSeonyujeong() {
  const A = ANCHORS.island.seonyujeong, S = ANCHORS.stage3.seonyujeong;
  const frame = blFrame(A.center.slice(), A.rot);
  const rect = blRectInfo(frame, A.size[0], A.size[1]);
  const groundY = rect.groundCenterY;
  const dy = A.dy || 0;
  const podiumW = S.podiumSize[0], podiumD = S.podiumSize[1];
  const podiumRect = blRectInfo(frame, podiumW, podiumD);
  const podiumTopY = groundY + S.podiumTopOffset + dy;
  const podiumBaseY = podiumRect.minCornerGroundY - S.podiumEmbed;
  const columns = [];
  for (let i = 0; i < S.colU.length; i++) {
    for (let j = 0; j < S.colV.length; j++) {
      const u = S.colU[i], v = S.colV[j];
      const p = frame.uv(u, v);
      columns.push({
        id: `sj_col_${i}_${j}`, u, v, x: p[0], z: p[1],
        baseY: podiumTopY, topY: podiumTopY + S.columnHeight, radius: S.columnRadius,
      });
    }
  }
  const eaveY = podiumTopY + S.columnHeight + 0.12;
  const ridgeY = eaveY + S.roofRise;
  const eaveHalfU = S.colU[S.colU.length - 1] + S.columnRadius + S.eaveOverU;
  const eaveHalfV = S.colV[S.colV.length - 1] + S.columnRadius + S.eaveOverV;
  // 계단 착지 지반 — 기단 로컬 −v 쪽 계단 바로 앞. 기단 상면이 지면보다 높으면 계단 디딤 수를 늘려 지면까지 내린다.
  const stairFoot = frame.uv(0, -podiumD / 2 - 0.63);
  const stairGroundY = blSample(stairFoot[0], stairFoot[1]).groundY;
  const stairRise = podiumTopY - stairGroundY;
  const stairSteps = stairRise > 0.3 ? Math.max(2, Math.ceil(stairRise / 0.16)) : 2;   // ≤0.3 m 이면 기존 2단(0.12 m 간격) 그대로
  const stairTread = 0.42;
  const stairFootV = -podiumD / 2 - 0.21 - (stairSteps - 1) * stairTread - 0.21;
  return {
    id: 'seonyujeong', center: A.center.slice(), rot: A.rot, size: A.size.slice(), frame,
    groundY, dy, podiumW, podiumD, podiumTopY, podiumBaseY,
    podiumMinGroundY: podiumRect.minCornerGroundY,
    podiumEmbedded: podiumBaseY <= podiumRect.minCornerGroundY - S.podiumEmbed + BL_EPS,
    podiumTopAboveGround: podiumTopY - podiumRect.maxCornerGroundY,
    stairGroundY, stairRise, stairSteps, stairTread, stairFootV,
    columns, columnCount: columns.length,
    columnHeight: S.columnHeight, eaveY, ridgeY, eaveHalfU, eaveHalfV, ridgeHalf: S.ridgeHalf,
    roofRise: S.roofRise, rect, podiumRect,
  };
}

// ── 4. 관리사무소 (적벽돌 · 1F EL 16.40 → 지붕 20.20 → 중앙 코어 23.29) ───────
export function layoutManagementOffice() {
  const A = ANCHORS.island.visitorCenter, S = ANCHORS.stage3.managementOffice;
  const frame = blFrame(A.center.slice(), S.rot);
  const rect = blRectInfo(frame, S.size[0], S.size[1]);
  const groundY = rect.groundCenterY;
  const floor1Y = yFromEL(S.floor1EL);     // 13.90
  const roofY = yFromEL(S.roofEL);         // 17.70
  const coreTopY = yFromEL(S.coreEL);      // 20.79
  const baseY = Math.min(floor1Y - 0.10, rect.minCornerGroundY - S.embed);
  const slabBottomY = roofY - S.slabT;
  return {
    id: 'managementOffice', center: A.center.slice(), rot: S.rot, size: S.size.slice(), frame,
    groundY, floor1EL: S.floor1EL, roofEL: S.roofEL, coreEL: S.coreEL,
    floor1Y, roofY, coreTopY, slabBottomY, baseY,
    wallTopY: slabBottomY, parapetTopY: roofY + S.parapet,
    coreSize: S.coreSize, coreRect: blRectInfo(frame, S.coreSize[0], S.coreSize[1]),
    rect, embedded: baseY <= rect.minCornerGroundY - S.embed + BL_EPS,
    allZoneA: rect.allZoneA, allPlateau: rect.allPlateau,
    coreTopWorld: (() => { const p = frame.uv(0, 0); return [p[0], coreTopY, p[1]]; })(),
  };
}

// ── 5. 수도양화검문소 (8.4×34.4 · 3층 · 3F = 양화대교 진입 데크 y 22.00 직결) ──
export function layoutCheckpoint() {
  const CP = ANCHORS.checkpoint, S = ANCHORS.stage3.checkpoint;
  const yb = buildYanghwaLayout();
  const plate = yb.checkpointPlate;
  const acc = yb.cpAccess;
  const frame = blFrame(CP.center.slice(), CP.rot);
  const W = CP.size[0], D = CP.size[1];
  const rect = blRectInfo(frame, W, D);
  const plateTopY = plate.topY;                       // 13.92
  const bodyTopY = plateTopY + S.bodyTopOffset;       // 24.52
  const roofBottomY = bodyTopY - S.roofSlabT;         // 24.18
  const floor1Y = plateTopY;
  // 2F = 1F 와 3F 의 중간 (3F 는 데크 y 로 고정)
  const floor3Y = yFromEL(S.floor3EL);                // 22.00
  const floor2Y = floor1Y + (floor3Y - floor1Y) * 0.5;
  const doorTopY = floor3Y + S.doorHeight;
  const canopyY = doorTopY + S.canopyAboveDoor + S.canopyT / 2;
  // 3F 출입문은 대교 진입 데크(건물 가까운 면 = 로컬 u = −W/2) 정면
  const doorCenterV = 0.0;
  const doorThresholdY = floor3Y;
  const stepToBridge = doorThresholdY - acc.y;
  // 진입 데크 착지점 (건물 가까운 면 중심)
  const doorPoint = frame.uv(-W / 2, doorCenterV);
  const accLandingPoint = yb.east.at((acc.s0 + acc.s1) / 2, acc.latOut);
  const doorToLandingDist = Math.hypot(doorPoint[0] - accLandingPoint[0], doorPoint[1] - accLandingPoint[1]);
  const accDir = yb.east.dirAt((acc.s0 + acc.s1) / 2);
  return {
    id: 'checkpoint', center: CP.center.slice(), rot: CP.rot, size: [W, D], frame,
    plateTopY, plateBaseY: plate.baseY, plateEmbedded: plate.embedded,
    bodyTopY, roofBottomY, floor1Y, floor2Y, floor3Y, floorEL3: S.floor3EL,
    height: bodyTopY - plateTopY,
    door: {
      v: doorCenterV, width: S.doorWidth, height: S.doorHeight,
      v0: doorCenterV - S.doorWidth / 2, v1: doorCenterV + S.doorWidth / 2,
      bottomY: doorThresholdY, topY: doorTopY,
      thresholdY: doorThresholdY, stepToBridge,
      faceU: -W / 2, point: doorPoint,
    },
    canopy: {
      u0: -W / 2 - S.canopyDepth, u1: -W / 2 + 0.1, v0: -S.canopyWidth / 2, v1: S.canopyWidth / 2,
      y: canopyY, thickness: S.canopyT,
    },
    access: { y: acc.y, latOut: acc.latOut, s0: acc.s0, s1: acc.s1, landingCenter: accLandingPoint, dir: accDir },
    doorToLandingDist, stepToBridgeAbs: Math.abs(stepToBridge),
    clearHeight3F: roofBottomY - floor3Y,
    tower: { v0: S.towerV[0], v1: S.towerV[1], topY: S.towerTopY },
    parapetTopY: bodyTopY + 0.45,
    rect, embeddedOnPlate: plateTopY <= plate.topY + BL_EPS,
    plateAllZoneA: plate.zone === 'A_seonyudo',
    windowBands: S.windowBands.map((b) => ({ y0: floor1Y + b[0], y1: floor1Y + b[1] })),
  };
}

// ── 6. 시간의 정원 & 수생식물원 (v3.7.4: 반지하 생태공원 + 상부 육교 + 하강 계단) ──────────
//  2027-01-01 (v3.7.4): 사용자 지도 19778(노랑=시간의 정원 · 보라=가로 1줄·세로 3줄) 기반 전면 리빌드.
//   · 지반(y 13.80)에서 4.60 m 절토한 반지하 생태정원(바닥 9.20 · 수조벽 안쪽 개구부 innerU 20.275 × innerV 20.475).
//   · 외곽 콘크리트 수조벽 4면 (baseY 8.60 → topY 13.84 코핑) · 내부 십자 격벽 4면(구조벽 + 통행 개구부 3곳씩)
//   · 상부 육교(데크교): 가로 1줄(timeBridgeH u=+6.2) + 세로 3줄(v=-6.4·+6.4·+15.0) — 상면 13.90 · 폭 2.6 m
//   · 하강 계단 2곳(북서 timeStairW · 남동 timeStairE) 27 디딤판 + 지상 랜딩(13.90) · 외곽 추락방지 난간
//   · 반지하 바닥: 습지 소형 수조 4곳(수면 9.30) · 중앙 십자 목재 데크보드 · 디딤석 4줄
//  기하 단일 진실 소스: src/terrain/timeGardenShape.js (heightQuery 지형 절토와 같은 값)
export function layoutTimeGarden() {
  const A = ANCHORS.island.timeGarden, S = ANCHORS.stage3.timeGarden;
  const rot = A.rot || 0;
  const frame = blFrame(A.center.slice(), rot);
  const W = A.size[0], D = A.size[1];
  const st = tgsTimeGardenStructure();
  const T = st.tg;
  const t = S.curbT, hu = W / 2, hv = D / 2;
  const groundY = T.groundY;                 // 13.80 공원 상부 평탄면
  const topY = T.wallTopY;                   // 13.84 수조벽 상단(코핑)
  const floorY = T.floorY;                   // 9.20 반지하 바닥
  const baseY = floorY - T.floorEmbed;       // 8.60 바닥 슬래브 하면
  const waterY = T.waterY;                   // 9.30 습지 소형 수조 수면
  // 외곽 수조벽 4면 — 두께 curbT=0.45, baseY→topY (개구부는 수조벽 안쪽 면 innerU·innerV)
  const walls = [
    { id: 'per_u0', a: [-hu, -hv], b: [-hu, hv], kind: 'perimeter' },
    { id: 'per_u1', a: [hu, -hv], b: [hu, hv], kind: 'perimeter' },
    // v5.0: 서벽(v0) 중앙 bay(u −6.2 … +6.2 · crossU) 전면 개방 — 서측 확장 지하 정원(9.20)과 계단·단차 0 직결
    { id: 'per_v0', a: [-hu, -hv], b: [hu, -hv], kind: 'perimeter', opening: { u0: S.crossU[0], u1: S.crossU[1] } },
    { id: 'per_v1', a: [-hu, hv], b: [hu, hv], kind: 'perimeter' },
  ].map((w) => {
    const L = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]);
    const o = {
      id: w.id, kind: w.kind, a: w.a.slice(), b: w.b.slice(), length: L, thickness: t,
      topY, minGroundY: groundY, baseY, embedded: baseY <= groundY - S.embed + BL_EPS,
      innerFace: w.id === 'per_u0' ? -T.innerU : w.id === 'per_u1' ? T.innerU : w.id === 'per_v0' ? -T.innerV : T.innerV,
    };
    if (w.opening) o.opening = { u0: w.opening.u0, u1: w.opening.u1 };
    return o;
  });
  // 풋프린트 네 모서리의 구역·거리장(지반 높이는 절토 전 평탄면 13.80 기준 — 개구부 안은 y 9.20)
  const rect = blRectInfo(frame, W, D);
  const cornerChecks = [[-hu, -hv], [hu, -hv], [hu, hv], [-hu, hv]].map(([u, v]) => {
    const p = frame.uv(u, v);
    const zone = getZoneAt(p[0], p[1]);
    const field = zone === ZONE_RIVER ? 0 : getFieldAt(p[0], p[1], zone);
    return { zone, field };
  });
  const allZoneA = cornerChecks.every((c) => c.zone === 'A_seonyudo');
  const allPlateau = cornerChecks.every((c) => c.field >= 34.6 - 1e-6);
  const overpass = {
    count: st.overpass.length,
    horizontalCount: st.overpass.filter((d) => d.axis === 'v').length,
    verticalLines: S.overpass.verticals.map((v) => v.v),
    deckTopY: T.deckTopY, plankT: T.plankT, beamH: T.beamH, beamW: T.beamW, width: T.bridgeW, railH: T.railH,
    clearAboveFloor: +(T.deckTopY - T.floorY).toFixed(3),
    stepToRing: +(T.deckTopY - (groundY + 0.09)).toFixed(3),          // 0.01 ≤ 0.05 (timeRing 상면 13.89)
    decks: st.overpass.map((d) => ({
      id: d.id, axis: d.axis, coord: d.coord, a0: d.a0, a1: d.a1, length: +(d.a1 - d.a0).toFixed(2),
      topY: d.topY, bottomY: d.bottomY, clearAboveFloor: +(d.topY - floorY).toFixed(3), width: d.width,
      support: d.support, piers: (d.piers || []).slice(), railGaps: d.railGaps || [],
    })),
  };
  const stairs = st.stairs.map((s) => ({
    id: s.id, runAxis: s.runAxis, across: s.across.slice(), topCoord: s.topCoord, dir: s.dir.slice(),
    landing: Object.assign({}, s.landing), ringGap: s.ringGap.slice(),
    stepCount: s.stepCount, rise: s.rise, tread: s.tread, run: s.run, width: s.width, length: s.length,
    topY: s.topY, bottomY: s.bottomY, bottomCoord: s.bottomCoord,
    steps: s.steps.map((k) => ({ i: k.i, u0: k.u0, u1: k.u1, v0: k.v0, v1: k.v1, topY: k.topY, bottomY: k.bottomY })),
  }));
  return {
    id: 'timeGarden', center: A.center.slice(), rot, size: [W, D], frame,
    groundY, topY, floorY, baseY, waterY,
    curbH: T.wallTopOffset, curbT: t, basinDepthNominal: S.basinDepthNominal, depth: T.depth,
    sunken: { depth: T.depth, floorY, floorEmbed: T.floorEmbed, innerU: T.innerU, innerV: T.innerV, wallTopY: T.wallTopY, partitionTopY: T.partitionTopY, waterY, baseY },
    rect, walls, wallCount: walls.length,
    partitions: st.partitions, partitionCount: st.partitions.length,
    partitionOpeningsTotal: st.partitions.reduce((a, p) => a + p.openings.length, 0),
    overpass, stairs, stairCount: stairs.length,
    rimRail: st.rimRail, pools: st.pools, poolCount: st.pools.length, floor: st.floor,
    allZoneA, allPlateau,
    waterAboveGround: waterY > floorY + BL_EPS, waterBelowCurb: waterY < topY,
    baseEmbedded: baseY <= groundY - T.floorEmbed + BL_EPS,
    holeCorners: st.holeCorners,
  };
}

// ── 7. 수질정화원 (26×43.5 → 2분할 수반) + 유리 온실 1동 ─────────────────────
export function layoutWaterPurification() {
  const A = ANCHORS.island.waterPurificationGarden, S = ANCHORS.stage3.waterPurification;
  const rot = A.rot || 0;
  const frame = blFrame(A.center.slice(), rot);
  const W = A.size[0], D = A.size[1];
  const rect = blRectInfo(frame, W, D);
  const groundY = rect.groundCenterY;
  const topY = groundY + S.curbH;
  const waterY = groundY + S.waterOffset;
  const t = S.curbT;
  const hu = W / 2, hv = D / 2;
  const wallsSpec = [
    { id: 'per_u0', a: [-hu, -hv], b: [-hu, hv], kind: 'perimeter' },
    { id: 'per_u1', a: [hu, -hv], b: [hu, hv], kind: 'perimeter' },
    { id: 'per_v0', a: [-hu, -hv], b: [hu, -hv], kind: 'perimeter' },
    { id: 'per_v1', a: [-hu, hv], b: [hu, hv], kind: 'perimeter' },
    { id: 'split_u', a: [S.splitU, -hv + t], b: [S.splitU, hv - t], kind: 'cross' },
    { id: 'split_v', a: [-hu + t, S.splitV], b: [hu - t, S.splitV], kind: 'cross' },
  ];
  const walls = wallsSpec.map((w) => {
    const L = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]);
    const n = Math.max(2, Math.ceil(L / 8));
    let minG = Infinity;
    for (let k = 0; k <= n; k++) {
      const f = k / n;
      const p = frame.uv(w.a[0] + (w.b[0] - w.a[0]) * f, w.a[1] + (w.b[1] - w.a[1]) * f);
      const s = blSample(p[0], p[1]);
      if (s.groundY < minG) minG = s.groundY;
    }
    return {
      id: w.id, kind: w.kind, a: w.a.slice(), b: w.b.slice(), length: L, thickness: t,
      topY, minGroundY: minG, baseY: minG - S.embed,
    };
  });

  // 유리 온실 1동(v3.7.1 리디자인: 선유도 컨서버토리) — anchors.island.greenhouses (centers 1 · rots[동별] · size [12.8, 26.0])
  //  · 비대칭 멀티베이: 하이 아트리움(박공 · 용마루 천창 루버 · 노출 철골 트러스) + 동측 계단식 글래스 윙 + 남서 목재/스틸 포털
  //  · area 12.8×26.0 = 332.8 m² (구 8×22 = 176 m² 의 1.891배) · 로컬 u∈[-6.4, 6.4], v∈[-13, 13]
  const GH = ANCHORS.island.greenhouses, GS = ANCHORS.stage3.greenhouses;
  const ghRots = GH.rots || GH.centers.map(() => GH.rot);
  const greenhouses = GH.centers.map((c, gi) => {
    const fr = blFrame(c.slice(), ghRots[gi]);
    const r = blRectInfo(fr, GS.size[0], GS.size[1]);
    const baseY = Math.min(r.minCornerGroundY, r.groundCenterY) - GS.embed;
    const floorY = r.groundCenterY + GS.floorOffset;
    const eaveY = floorY + GS.eaveH;
    const ridgeY = floorY + GS.ridgeH;
    const AT = GS.atrium, WG = GS.wing, PT = GS.portal;
    const posts = [];
    const pushPost = (role, u, v, topY, size) => {
      const p = fr.uv(u, v);
      const s = blSample(p[0], p[1]);
      posts.push({ id: `gh${gi}_post_${posts.length}`, role, u, v, x: p[0], z: p[1], groundY: s.groundY, baseY: s.groundY - GS.embed, topY, size: size || GS.postSize, inRiver: s.inRiver });
    };
    // 아트리움 철골 포털 프레임 기둥 (u=AT.u0 · AT.u1 양열, v 방향 9프레임)
    const nA = Math.max(2, Math.round((AT.v1 - AT.v0) / GS.postSpacing));
    for (let iv = 0; iv <= nA; iv++) {
      const v = AT.v0 + ((AT.v1 - AT.v0) * iv) / nA;
      pushPost('atrium', AT.u0, v, eaveY);
      pushPost('atrium', AT.u1, v, eaveY);
    }
    // 동측 윙(계단식 저층부) 외측 다크 스틸 기둥 (u=WG.u0)
    const nW = Math.max(2, Math.round((WG.v1 - WG.v0) / 2.2));
    for (let iv = 0; iv <= nW; iv++) {
      const v = WG.v0 + ((WG.v1 - WG.v0) * iv) / nW;
      pushPost('wing', WG.u0, v, floorY + WG.highH);
    }
    // 남서 포털 캐노피 기둥 2기
    pushPost('portal', PT.u0 + 0.25, PT.v0 + 0.28, floorY + PT.h);
    pushPost('portal', PT.u1 - 0.25, PT.v0 + 0.28, floorY + PT.h);
    // 월드 좌표 풋프린트 네 모서리(지반 안착 확인용)
    const floodCorners = [[-GS.size[0] / 2, -GS.size[1] / 2], [GS.size[0] / 2, -GS.size[1] / 2], [GS.size[0] / 2, GS.size[1] / 2], [-GS.size[0] / 2, GS.size[1] / 2]];
    return {
      id: `greenhouse_${gi}`, center: c.slice(), rot: ghRots[gi], size: GS.size.slice(), frame: fr,
      groundY: r.groundCenterY, minCornerGroundY: r.minCornerGroundY, baseY, floorY, eaveY, ridgeY,
      atrium: AT, wing: WG, lantern: GS.lantern, portal: PT,
      rect: r, posts, postCount: posts.length,
      allPostsEmbedded: posts.every((p) => p.baseY <= p.groundY - GS.embed + BL_EPS),
      allZoneA: r.allZoneA,
      floorToRidge: ridgeY - floorY, eaveToRidge: ridgeY - eaveY,
      floorAboveGround: floorY - r.maxCornerGroundY,
      footprintM2: +(GS.size[0] * GS.size[1]).toFixed(2),
    };
  });

  return {
    id: 'waterPurification', center: A.center.slice(), rot, size: [W, D], frame,
    groundY, topY, waterY, curbH: S.curbH, curbT: S.curbT, basinDepthNominal: S.basinDepthNominal,
    walls, wallCount: walls.length, rect,
    allZoneA: rect.allZoneA, allPlateau: rect.allPlateau,
    waterAboveGround: waterY > groundY + BL_EPS, waterBelowCurb: waterY < topY,
    wallsEmbedded: walls.every((w) => w.baseY <= w.minGroundY - S.embed + BL_EPS),
    greenhouses, greenhouseCount: greenhouses.length,
  };
}

// ── 8. 카페테리아 나루 (남서 수변 사면 테라스 건물) ───────────────────────────
// 2026-12-31 (v3.8.2): 새 위치(−57.0, −91.5 · rot −27°) 지반 실측 기준으로 높이 재정착.
//   · 풋프린트 네 모서리 지반: 12.564 / 13.257 / 13.800 / 13.800 (중심 13.800)
//   · 기초 하면 baseY = 최저 모서리 − embed(0.5) = 12.064 → 부유 0
//   · 바닥 상면 floorY = 최고 모서리 + 0.5 = 14.30 (floorEL 16.80) → 지반에 묻히지 않음(플린스 0.5 m 노출)
export function layoutCafeteria() {
  const A = ANCHORS.island.cafeteria, S = ANCHORS.stage3.cafeteria;
  const frame = blFrame(A.center.slice(), A.rot);
  const rect = blRectInfo(frame, S.size[0], S.size[1]);
  const floorY = yFromEL(S.floorEL);
  const baseY = blBaseY(rect.corners, rect.center, S.embed);
  const wallTopY = floorY + S.wallH;
  const roofTopY = wallTopY + S.slabT;
  return {
    id: 'cafeteria', center: A.center.slice(), rot: A.rot, size: S.size.slice(), frame,
    floorEL: S.floorEL, floorY, baseY, wallTopY, roofTopY,
    rect, minCornerGroundY: rect.minCornerGroundY, maxCornerGroundY: rect.maxCornerGroundY,
    allZoneA: rect.allZoneA,
    baseEmbedded: baseY <= rect.minCornerGroundY - S.embed + BL_EPS,
    baseEmbedDepth: rect.minCornerGroundY - baseY,
    floorAboveMaxGround: floorY - rect.maxCornerGroundY,
    roofAboveMaxGround: roofTopY - rect.maxCornerGroundY,
    visibleFacadeHeight: roofTopY - rect.minCornerGroundY,
    embeddedRatioNote: '사면 테라스 건물 — 북측(상방)은 사면에 매립, 남측은 기둥/기초벽',
  };
}

// ── 9. 화장실 ────────────────────────────────────────────────────────────────
export function layoutRestroom() {
  const S = ANCHORS.stage3.restroom;
  const frame = blFrame(S.center.slice(), S.rot);
  const rect = blRectInfo(frame, S.size[0], S.size[1]);
  const floorY = rect.groundCenterY + 0.12;
  const baseY = blBaseY(rect.corners, rect.center, S.embed);
  return {
    id: 'restroom', center: S.center.slice(), rot: S.rot, size: S.size.slice(), frame,
    floorY, baseY, roofY: floorY + S.height, height: S.height, rect,
    allZoneA: rect.allZoneA, allPlateau: rect.allPlateau,
    baseEmbedded: baseY <= rect.minCornerGroundY - S.embed + BL_EPS,
  };
}

// ── 10. 원형공간 4개 (원형극장 · 환경놀이마당 · 환경교실 · 원형쉼터) ──────────
// 2027-01-01 (v3.7.3 → v3.7.3b): 4곳을 실제 사진·지도 위치(S-Map 10 m 실측)로 되돌림 — 중심 1점이 아니라 외주 32점을 전부 검사한다.
//   · topY = maxRingG + 0.07 → 외주 최고 지반보다 0.07 m 높음(반달처럼 지형에 묻히는 외주 0건 · rimClearance 0.07)
//   · baseY = minRingG − 0.8 → 외주 최저 지반보다 0.8 m 아래까지 기단 드럼이 내려가 공중 부유 0건(baseEmbedMin 0.8)
//   · onSlope = 중심·외주 최소 지반이 평탄면(y 13.80 − 0.05) 아래이거나 외주 최고가 +0.05 초과·수역이면 true
//   · v3.7.3b 실측: 4곳 모두 중심 13.80 · 외주 13.79~13.80(원형쉼터 남서 외주 1점 13.79 · field 34.1 가장자리) → onSlope false
//   · 원형공간 4개는 buildBuildings 에서 mergeStatic 제외 → 🛠️ 편집 패널이 circularSpace-i 자식 그룹을 개별 이동·반경 스케일
const CIRCULAR_RING_N = 32;
export function layoutCircularSpaces() {
  const items = ANCHORS.island.circularSpaces.items;
  const parkTopY = yFromEL(DESIGN_EL.parkTop);
  const out = items.map((it, idx) => {
    const c = blSample(it.center[0], it.center[1]);
    let minG = c.inRiver ? WATER_Y : c.groundY;
    let maxG = c.inRiver ? WATER_Y : c.groundY;
    let minField = c.inRiver ? 0 : c.field;
    let ringInRiver = 0;
    for (let k = 0; k < CIRCULAR_RING_N; k++) {
      const a = (k / CIRCULAR_RING_N) * Math.PI * 2;
      const s = blSample(it.center[0] + Math.cos(a) * it.radius, it.center[1] + Math.sin(a) * it.radius);
      const g = s.inRiver ? WATER_Y : s.groundY;
      if (s.inRiver) ringInRiver++;
      if (g < minG) minG = g;
      if (g > maxG) maxG = g;
      if (!s.inRiver && s.field < minField) minField = s.field;
    }
    const topY = maxG + 0.07;
    const baseY = minG - 0.8;
    return {
      id: `circular_${idx}`, name: it.name, center: it.center.slice(), radius: it.radius,
      groundY: c.groundY, topY, minGroundY: minG, maxGroundY: maxG, baseY, field: c.field, minRingField: minField,
      ringN: CIRCULAR_RING_N, ringInRiver,
      rimClearance: +(topY - maxG).toFixed(3),           // 최소 상면−외주 지반 여유(반달 매립 0: > 0)
      baseEmbedMin: +(minG - baseY).toFixed(3),          // 최소 기단 매립 깊이(부유 0: ≥ 0.5)
      onSlope: (c.inRiver ? WATER_Y : c.groundY) < parkTopY - 0.05 || minG < parkTopY - 0.05 || maxG > parkTopY + 0.05 || ringInRiver > 0,
      embedded: baseY <= minG - 0.5 + BL_EPS,
    };
  });
  return { items: out, count: out.length };
}

// ── 11. 원형 수조 3기 (전망대 남동 하강로 끝 앞) ─────────────────────────────
export function layoutCircularBasins() {
  const OB = ANCHORS.observatory;
  const S = ANCHORS.stage3.circularBasins;
  const ob = buildObservatoryLayout();
  const rampEnd = ob.ramp.end.slice();     // 하강로 끝 (공원 상부)
  const dSE = vNorm([1, 1]);               // 남동 방향
  const dPerp = vRight(dSE);               // (−0.707, 0.707) → 남서
  const basins = S.offsets.map((o, i) => {
    const p = vAdd(rampEnd, vAdd(vScale(dSE, o.along), vScale(dPerp, o.lat)));
    const s = blSample(p[0], p[1]);
    return {
      id: `circBasin_${i}`, center: [p[0], p[1]], radius: S.radius, wallT: S.wallT,
      groundY: s.groundY, field: s.field, zone: s.zone,
      wallTopY: s.groundY + S.wallH, baseY: s.groundY - S.embed,
      waterY: s.groundY + S.waterOffset,
      embedded: s.groundY - S.embed <= s.groundY - S.embed + BL_EPS,
      onPlateau: s.zone === 'A_seonyudo' && s.field >= 34.6,
    };
  });
  return { id: 'circularBasins', rampEnd, count: basins.length, basins };
}

// ── 12. 조류관찰대 (동측 수변 · 목재 말뚝 위 데크) ────────────────────────────
export function layoutBirdHide() {
  const S = ANCHORS.stage3.birdHide;
  const A = S.shoreA, B = S.shoreB;
  const edge = [A[0] + (B[0] - A[0]) * S.shoreT, A[1] + (B[1] - A[1]) * S.shoreT];
  const shoreDir = vNorm([B[0] - A[0], B[1] - A[1]]);   // A→B (남서 해안선 방향)
  const outward = [-shoreDir[1], shoreDir[0]];          // 강쪽(북동) 바깥 법선 = 로컬 +v
  // 로컬 +u = shoreDir, 로컬 +v = outward 인 rot (three rotation.y 규약)
  const rot = Math.atan2(-shoreDir[1], shoreDir[0]);
  const center = [edge[0] + outward[0] * S.deckOffset, edge[1] + outward[1] * S.deckOffset];
  const frame = blFrame(center, rot);
  const W = S.deckSize[0], D = S.deckSize[1];
  const inner = blSample(frame.uv(0, -D / 2)[0], frame.uv(0, -D / 2)[1]);
  const deckY = inner.groundY + S.deckOffsetFromGround;
  const piles = [];
  for (let i = 0; i < S.pileRows; i++) {
    for (let j = 0; j < S.pileCols; j++) {
      const u = -W / 2 + 0.9 + (i * (W - 1.8)) / Math.max(1, S.pileRows - 1);
      const v = -D / 2 + 0.35 + (j * (D - 0.95)) / Math.max(1, S.pileCols - 1);
      const p = frame.uv(u, v);
      const s = blSample(p[0], p[1]);
      piles.push({
        id: `bh_pile_${i}_${j}`, u, v, x: p[0], z: p[1], zone: s.zone, inRiver: s.inRiver,
        groundY: s.groundY, baseRefY: s.baseRefY, baseY: s.baseRefY - S.embed,
        topY: deckY - 0.05,
      });
    }
  }
  const corners = [[-W / 2, -D / 2], [W / 2, -D / 2], [W / 2, D / 2], [-W / 2, D / 2]].map((uv) => blSample(frame.uv(uv[0], uv[1])[0], frame.uv(uv[0], uv[1])[1]));
  return {
    id: 'birdHide', center, rot, size: [W, D], frame, edgePoint: edge, outward, shoreDir,
    deckY, innerGroundY: inner.groundY, stepFromWalkway: deckY - inner.groundY,
    piles, pileCount: piles.length,
    allPilesEmbedded: piles.every((p) => p.baseY <= p.baseRefY - S.embed + BL_EPS && p.topY > p.baseY),
    pilesInRiver: piles.filter((p) => p.inRiver).length,
    pilesOnLand: piles.filter((p) => !p.inRiver).length,
    corners,
  };
}

// ── 전체 레이아웃 ────────────────────────────────────────────────────────────
export function buildBuildingsLayout() {
  const storyHall = layoutStoryHall();
  const greenPillars = layoutGreenPillars();
  const seonyujeong = layoutSeonyujeong();
  const managementOffice = layoutManagementOffice();
  const checkpoint = layoutCheckpoint();
  const timeGarden = layoutTimeGarden();
  const waterPurification = layoutWaterPurification();
  const cafeteria = layoutCafeteria();
  const restroom = layoutRestroom();
  const circularSpaces = layoutCircularSpaces();
  const circularBasins = layoutCircularBasins();
  const birdHide = layoutBirdHide();
  return {
    storyHall, greenPillars, seonyujeong, managementOffice, checkpoint,
    timeGarden, waterPurification, cafeteria, restroom, circularSpaces, circularBasins, birdHide,
  };
}

// 검증용 요약 (좌표·표고·착지 불린만 — JSON 직렬화 가능)
export function buildBuildingsSummary() {
  const L = buildBuildingsLayout();
  const r3 = (v) => (Number.isFinite(v) ? +v.toFixed(3) : v);
  const r2 = (p) => [r3(p[0]), r3(p[1])];
  return {
    storyHall: {
      center: L.storyHall.center, rot: L.storyHall.rot, size: L.storyHall.size,
      groundEL: L.storyHall.groundEL, midEL: L.storyHall.midEL, roofEL: L.storyHall.roofEL,
      groundY: r3(L.storyHall.groundY), midY: r3(L.storyHall.midY), roofY: r3(L.storyHall.roofY),
      baseY: r3(L.storyHall.baseY), heightToRoof: r3(L.storyHall.heightToRoof),
      pvCount: L.storyHall.pvCount, cortenCount: L.storyHall.cortenCount, pv: L.storyHall.pv.map((p) => ({ row: p.row, col: p.col, x: r3(p.x), z: r3(p.z), y: r3(p.y), tilt: r3(p.tilt) })),
      corten: L.storyHall.corten.map((c) => ({ id: c.id, length: c.length, height: c.height, bottomY: r3(c.bottomY), topY: r3(c.topY), baseGroundY: r3(c.baseGroundY), embedded: c.embedded, bottomEdge: r2(c.bottomEdgeWorld), topEdge: r2(c.topEdgeWorld) })),
      apron: { topY: r3(L.storyHall.apron.topY), baseY: r3(L.storyHall.apron.baseY), allZoneA: L.storyHall.apron.allZoneA, embedded: L.storyHall.apron.embedded },
      plinth: { baseY: r3(L.storyHall.plinth.baseY), topY: r3(L.storyHall.plinth.topY), embedded: L.storyHall.plinth.embedded },
      rect: { allZoneA: L.storyHall.rect.allZoneA, minCornerGroundY: r3(L.storyHall.rect.minCornerGroundY), corners: L.storyHall.rect.corners.map((c) => r2([c.x, c.z])) },
      louver: { x: r3(L.storyHall.louver.x), z: r3(L.storyHall.louver.z), y: r3(L.storyHall.louver.y) },
    },
    greenPillars: {
      center: L.greenPillars.center, rot: L.greenPillars.rot, size: L.greenPillars.size,
      groundY: r3(L.greenPillars.groundY), pavingTopY: r3(L.greenPillars.pavingTopY), pavingBaseY: r3(L.greenPillars.pavingBaseY),
      pavingEmbedded: L.greenPillars.pavingEmbedded,
      height: L.greenPillars.height, spacing: L.greenPillars.spacing, rows: L.greenPillars.rows, cols: L.greenPillars.cols,
      columnCount: L.greenPillars.columnCount, allColumnsEmbedded: L.greenPillars.allColumnsEmbedded,
      columns: L.greenPillars.columns.map((c) => ({ id: c.id, u: c.u, v: c.v, x: r3(c.x), z: r3(c.z), baseY: r3(c.baseY), topY: r3(c.topY), groundY: r3(c.groundY), h: r3(c.topY - c.groundY) })),
      frameSpan: r3(L.greenPillars.frameSpan), beamTopY: r3(L.greenPillars.beamTopY), beamBottomY: r3(L.greenPillars.beamBottomY),
      frameBeamOffsets: L.greenPillars.frameBeamOffsets, frameHalf: r3(L.greenPillars.frameHalf), frameBeamWithinFootprint: L.greenPillars.frameBeamWithinFootprint,
      basins: L.greenPillars.basins.map((b) => ({ x: r3(b.x), z: r3(b.z), waterY: r3(b.waterY), groundY: r3(b.groundY), baseY: r3(b.baseY), wallTopY: r3(b.wallTopY) })),
      planters: L.greenPillars.planters.map((b) => ({ x: r3(b.x), z: r3(b.z), soilY: r3(b.soilY), groundY: r3(b.groundY), baseY: r3(b.baseY) })),
      rectAllZoneA: L.greenPillars.rect.allZoneA,
    },
    seonyujeong: {
      center: L.seonyujeong.center, rot: L.seonyujeong.rot, size: L.seonyujeong.size,
      groundY: r3(L.seonyujeong.groundY), dy: L.seonyujeong.dy, podiumW: L.seonyujeong.podiumW, podiumD: L.seonyujeong.podiumD,
      podiumTopY: r3(L.seonyujeong.podiumTopY), podiumBaseY: r3(L.seonyujeong.podiumBaseY),
      podiumMinGroundY: r3(L.seonyujeong.podiumMinGroundY), podiumEmbedded: L.seonyujeong.podiumEmbedded,
      podiumTopAboveGround: r3(L.seonyujeong.podiumTopAboveGround), stairGroundY: r3(L.seonyujeong.stairGroundY),
      stairRise: r3(L.seonyujeong.stairRise), stairSteps: L.seonyujeong.stairSteps, stairFootV: r3(L.seonyujeong.stairFootV),
      columnCount: L.seonyujeong.columnCount, columnHeight: L.seonyujeong.columnHeight,
      eaveY: r3(L.seonyujeong.eaveY), ridgeY: r3(L.seonyujeong.ridgeY),
      columns: L.seonyujeong.columns.map((c) => ({ x: r3(c.x), z: r3(c.z), baseY: r3(c.baseY), topY: r3(c.topY) })),
      minCornerGroundY: r3(L.seonyujeong.rect.minCornerGroundY), allZoneA: L.seonyujeong.rect.allZoneA,
    },
    managementOffice: {
      center: L.managementOffice.center, rot: L.managementOffice.rot, size: L.managementOffice.size,
      groundY: r3(L.managementOffice.groundY), floor1EL: L.managementOffice.floor1EL, roofEL: L.managementOffice.roofEL, coreEL: L.managementOffice.coreEL,
      floor1Y: r3(L.managementOffice.floor1Y), roofY: r3(L.managementOffice.roofY), coreTopY: r3(L.managementOffice.coreTopY),
      baseY: r3(L.managementOffice.baseY), wallTopY: r3(L.managementOffice.wallTopY), parapetTopY: r3(L.managementOffice.parapetTopY),
      coreSize: L.managementOffice.coreSize, embedded: L.managementOffice.embedded,
      allZoneA: L.managementOffice.allZoneA, allPlateau: L.managementOffice.allPlateau,
      minCornerGroundY: r3(L.managementOffice.rect.minCornerGroundY),
    },
    checkpoint: {
      center: L.checkpoint.center, rot: L.checkpoint.rot, size: L.checkpoint.size,
      plateTopY: r3(L.checkpoint.plateTopY), plateBaseY: r3(L.checkpoint.plateBaseY), plateEmbedded: L.checkpoint.plateEmbedded,
      floor1Y: r3(L.checkpoint.floor1Y), floor2Y: r3(L.checkpoint.floor2Y), floor3Y: r3(L.checkpoint.floor3Y), floorEL3: L.checkpoint.floorEL3,
      bodyTopY: r3(L.checkpoint.bodyTopY), roofBottomY: r3(L.checkpoint.roofBottomY), height: r3(L.checkpoint.height),
      door: { v: L.checkpoint.door.v, width: L.checkpoint.door.width, height: L.checkpoint.door.height, v0: L.checkpoint.door.v0, v1: L.checkpoint.door.v1, bottomY: r3(L.checkpoint.door.bottomY), topY: r3(L.checkpoint.door.topY), thresholdY: r3(L.checkpoint.door.thresholdY), stepToBridge: r3(L.checkpoint.door.stepToBridge), faceU: L.checkpoint.door.faceU, point: r2(L.checkpoint.door.point) },
      canopy: { u0: L.checkpoint.canopy.u0, u1: L.checkpoint.canopy.u1, v0: L.checkpoint.canopy.v0, v1: L.checkpoint.canopy.v1, y: r3(L.checkpoint.canopy.y), thickness: L.checkpoint.canopy.thickness },
      access: { y: r3(L.checkpoint.access.y), latOut: r3(L.checkpoint.access.latOut), s0: r3(L.checkpoint.access.s0), s1: r3(L.checkpoint.access.s1), landingCenter: r2(L.checkpoint.access.landingCenter) },
      doorToLandingDist: r3(L.checkpoint.doorToLandingDist), stepToBridgeAbs: r3(L.checkpoint.stepToBridgeAbs),
      clearHeight3F: r3(L.checkpoint.clearHeight3F), tower: L.checkpoint.tower, parapetTopY: r3(L.checkpoint.parapetTopY),
      embeddedOnPlate: L.checkpoint.embeddedOnPlate, plateAllZoneA: L.checkpoint.plateAllZoneA,
      windowBands: L.checkpoint.windowBands.map((b) => ({ y0: r3(b.y0), y1: r3(b.y1) })),
    },
    timeGarden: {
      center: L.timeGarden.center, rot: L.timeGarden.rot, size: L.timeGarden.size, groundY: r3(L.timeGarden.groundY), topY: r3(L.timeGarden.topY), baseY: r3(L.timeGarden.baseY), floorY: r3(L.timeGarden.floorY), depth: r3(L.timeGarden.depth), waterY: r3(L.timeGarden.waterY),
      curbH: L.timeGarden.curbH, curbT: L.timeGarden.curbT, basinDepthNominal: L.timeGarden.basinDepthNominal,
      sunken: { depth: r3(L.timeGarden.sunken.depth), floorY: r3(L.timeGarden.sunken.floorY), innerU: r3(L.timeGarden.sunken.innerU), innerV: r3(L.timeGarden.sunken.innerV), wallTopY: r3(L.timeGarden.sunken.wallTopY), partitionTopY: r3(L.timeGarden.sunken.partitionTopY), waterY: r3(L.timeGarden.sunken.waterY), baseY: r3(L.timeGarden.sunken.baseY) },
      wallCount: L.timeGarden.wallCount, walls: L.timeGarden.walls.map((w) => ({ id: w.id, length: r3(w.length), baseY: r3(w.baseY), minGroundY: r3(w.minGroundY), topY: r3(w.topY), embedded: w.embedded, innerFace: r3(w.innerFace) })),
      partitionCount: L.timeGarden.partitionCount, partitionOpeningsTotal: L.timeGarden.partitionOpeningsTotal,
      partitions: L.timeGarden.partitions.map((p) => ({ id: p.id, axis: p.axis, coord: p.coord, thickness: p.thickness, topY: r3(p.topY), baseY: r3(p.baseY), openings: p.openings.map((o) => ({ at: o.at, w: o.w, h: o.h })), boxes: p.boxes.map((b) => ({ a0: r3(b.a0), a1: r3(b.a1), y0: r3(b.y0), y1: r3(b.y1), kind: b.kind })) })),
      overpass: {
        count: L.timeGarden.overpass.count, horizontalCount: L.timeGarden.overpass.horizontalCount, verticalLines: L.timeGarden.overpass.verticalLines.slice(),
        deckTopY: r3(L.timeGarden.overpass.deckTopY), plankT: L.timeGarden.overpass.plankT, beamH: L.timeGarden.overpass.beamH, beamW: L.timeGarden.overpass.beamW,
        width: L.timeGarden.overpass.width, railH: L.timeGarden.overpass.railH, clearAboveFloor: r3(L.timeGarden.overpass.clearAboveFloor), stepToRing: r3(L.timeGarden.overpass.stepToRing),
        decks: L.timeGarden.overpass.decks.map((d) => ({ id: d.id, axis: d.axis, coord: r3(d.coord), a0: r3(d.a0), a1: r3(d.a1), length: d.length, topY: r3(d.topY), bottomY: r3(d.bottomY), clearAboveFloor: r3(d.clearAboveFloor), width: d.width, support: d.support, piers: d.piers.slice(), railGaps: d.railGaps.map((g) => ({ c: g.c, half: g.half })) })),
      },
      stairs: L.timeGarden.stairs.map((s) => ({ id: s.id, runAxis: s.runAxis, across: s.across.slice(), topCoord: s.topCoord, dir: s.dir.slice(), landing: { u0: s.landing.u0, u1: s.landing.u1, v0: s.landing.v0, v1: s.landing.v1, topY: r3(s.landing.topY) }, ringGap: s.ringGap.slice(), stepCount: s.stepCount, rise: s.rise, tread: s.tread, run: s.run, width: s.width, length: s.length, topY: r3(s.topY), bottomY: r3(s.bottomY), bottomCoord: s.bottomCoord, steps: s.steps.map((k) => ({ i: k.i, u0: k.u0, u1: k.u1, v0: k.v0, v1: k.v1, topY: r3(k.topY), bottomY: r3(k.bottomY) })) })),
      rimRail: L.timeGarden.rimRail.map((r) => ({ id: r.id, fixedAxis: r.fixedAxis, coord: r.coord, baseY: r3(r.baseY), height: r.height, openings: r.openings.map((o) => o.slice()), segments: r.segments.map((sg) => sg.slice()) })),
      pools: L.timeGarden.pools.map((p) => ({ id: p.id, u: p.u, v: p.v, ru: p.ru, rv: p.rv, waterY: r3(p.waterY), label: p.label })),
      poolCount: L.timeGarden.poolCount,
      floor: { topOffset: L.timeGarden.floor.topOffset, boardwalks: L.timeGarden.floor.boardwalks.map((b) => ({ id: b.id, u0: b.u0, u1: b.u1, v0: b.v0, v1: b.v1, topY: b.topY })), pads: L.timeGarden.floor.pads.map((b) => ({ id: b.id, u0: b.u0, u1: b.u1, v0: b.v0, v1: b.v1, topY: b.topY })), stones: L.timeGarden.floor.stones.map((s2) => ({ id: s2.id, path: s2.path, u: s2.u, v: s2.v, y: s2.y, r: s2.r })) },
      holeCorners: L.timeGarden.holeCorners.map((p) => r2(p)),
      allZoneA: L.timeGarden.allZoneA, allPlateau: L.timeGarden.allPlateau,
      waterAboveGround: L.timeGarden.waterAboveGround, waterBelowCurb: L.timeGarden.waterBelowCurb, baseEmbedded: L.timeGarden.baseEmbedded,
    },
    waterPurification: {
      center: L.waterPurification.center, rot: L.waterPurification.rot, size: L.waterPurification.size, groundY: r3(L.waterPurification.groundY), topY: r3(L.waterPurification.topY), waterY: r3(L.waterPurification.waterY),
      curbH: L.waterPurification.curbH, curbT: L.waterPurification.curbT, basinDepthNominal: L.waterPurification.basinDepthNominal,
      wallCount: L.waterPurification.wallCount, wallsEmbedded: L.waterPurification.wallsEmbedded,
      walls: L.waterPurification.walls.map((w) => ({ id: w.id, length: r3(w.length), baseY: r3(w.baseY), minGroundY: r3(w.minGroundY), topY: r3(w.topY) })),
      allZoneA: L.waterPurification.allZoneA, allPlateau: L.waterPurification.allPlateau,
      waterAboveGround: L.waterPurification.waterAboveGround, waterBelowCurb: L.waterPurification.waterBelowCurb,
      greenhouses: L.waterPurification.greenhouses.map((g) => ({
        id: g.id, center: g.center, rot: g.rot, size: g.size,
        groundY: r3(g.groundY), minCornerGroundY: r3(g.minCornerGroundY), baseY: r3(g.baseY), floorY: r3(g.floorY), eaveY: r3(g.eaveY), ridgeY: r3(g.ridgeY),
        postCount: g.postCount, allPostsEmbedded: g.allPostsEmbedded, allZoneA: g.allZoneA,
        floorToRidge: r3(g.floorToRidge), eaveToRidge: r3(g.eaveToRidge), floorAboveGround: r3(g.floorAboveGround), footprintM2: g.footprintM2,
        posts: g.posts.map((p) => ({ baseY: r3(p.baseY), groundY: r3(p.groundY), topY: r3(p.topY), inRiver: p.inRiver })),
      })),
      greenhouseCount: L.waterPurification.greenhouseCount,
    },
    cafeteria: {
      center: L.cafeteria.center, rot: L.cafeteria.rot, size: L.cafeteria.size,
      floorEL: L.cafeteria.floorEL, floorY: r3(L.cafeteria.floorY), baseY: r3(L.cafeteria.baseY), wallTopY: r3(L.cafeteria.wallTopY), roofTopY: r3(L.cafeteria.roofTopY),
      minCornerGroundY: r3(L.cafeteria.minCornerGroundY), maxCornerGroundY: r3(L.cafeteria.maxCornerGroundY),
      allZoneA: L.cafeteria.allZoneA, baseEmbedded: L.cafeteria.baseEmbedded,
      baseEmbedDepth: r3(L.cafeteria.baseEmbedDepth), floorAboveMaxGround: r3(L.cafeteria.floorAboveMaxGround),
      roofAboveMaxGround: r3(L.cafeteria.roofAboveMaxGround), visibleFacadeHeight: r3(L.cafeteria.visibleFacadeHeight),
    },
    restroom: {
      center: L.restroom.center, rot: L.restroom.rot, size: L.restroom.size, floorY: r3(L.restroom.floorY), baseY: r3(L.restroom.baseY), roofY: r3(L.restroom.roofY),
      allZoneA: L.restroom.allZoneA, allPlateau: L.restroom.allPlateau, baseEmbedded: L.restroom.baseEmbedded, minCornerGroundY: r3(L.restroom.rect.minCornerGroundY),
    },
    circularSpaces: L.circularSpaces.items.map((c) => ({ id: c.id, name: c.name, center: c.center, radius: c.radius, groundY: r3(c.groundY), topY: r3(c.topY), minGroundY: r3(c.minGroundY), maxGroundY: r3(c.maxGroundY), baseY: r3(c.baseY), field: r3(c.field), minRingField: r3(c.minRingField), ringN: c.ringN, ringInRiver: c.ringInRiver, rimClearance: c.rimClearance, baseEmbedMin: c.baseEmbedMin, embedded: c.embedded, onSlope: c.onSlope })),
    circularBasins: { rampEnd: r2(L.circularBasins.rampEnd), count: L.circularBasins.count, basins: L.circularBasins.basins.map((b) => ({ id: b.id, center: r2(b.center), radius: b.radius, groundY: r3(b.groundY), wallTopY: r3(b.wallTopY), baseY: r3(b.baseY), waterY: r3(b.waterY), field: r3(b.field), onPlateau: b.onPlateau })) },
    birdHide: {
      center: r2(L.birdHide.center), rot: r3(L.birdHide.rot), size: L.birdHide.size, deckY: r3(L.birdHide.deckY), innerGroundY: r3(L.birdHide.innerGroundY), stepFromWalkway: r3(L.birdHide.stepFromWalkway),
      pileCount: L.birdHide.pileCount, allPilesEmbedded: L.birdHide.allPilesEmbedded, pilesInRiver: L.birdHide.pilesInRiver, pilesOnLand: L.birdHide.pilesOnLand,
      piles: L.birdHide.piles.map((p) => ({ x: r3(p.x), z: r3(p.z), zone: p.zone, baseY: r3(p.baseY), baseRefY: r3(p.baseRefY), topY: r3(p.topY), groundY: r3(p.groundY) })),
      corners: L.birdHide.corners.map((c) => ({ x: r3(c.x), z: r3(c.z), zone: c.zone, groundY: r3(c.groundY) })),
    },
  };
}
