// 선유도 v2 — 2단계: 선유도 전망대 (111.30 × 14.0 m) + 하강로 2개
// · 데크 상면 EL +19.50 (y +17.00) — 공원 상부 EL +16.30 (y +13.80) 대비 +3.20 m (사용자 승인)
// · 하강로 1: 동측 정중앙 → 남동 방향 S-곡선 무장애 경사로 (호장 29.43 m · 평균 10.87% · 폭 3.0 m)
// · 하강로 2: 경사로 바로 옆 동측 가장자리 → 직선 목재 계단 (폭 5.2 m · 20단 · 단높이 0.16 m · 디딤 0.32 m)
// · 모든 지지 기둥: 지반 높이 − 0.5 m 까지 착지

import * as THREE from 'three';
import { buildObservatoryLayout, vAdd, vScale, vSub, vNorm, vRight } from './bridgeGeometry.js';
import {
  createMaterials, BoxBatch, CylBatch, solidRibbonMesh, centerRibbon,
  addRailing, addTimberRailing, yawForDir,
} from './bridgeKit.js';

export function buildSeonyuDeck(matLib, overrides = null) {
  const L = buildObservatoryLayout(overrides);
  const M = createMaterials(matLib);
  const group = new THREE.Group();
  group.name = 'bridges-seonyu-deck';

  const OB = L.meta;
  const { center: C, length: DL, width: DW, rot, deckY } = OB;
  const uv = L.uv;
  const uDir = OB.slopeDir;     // 로컬 +u (남서→북동)
  const vDir = OB.crossDir;     // 로컬 +v (동남쪽)
  const deckPts = [uv(-DL / 2, 0), uv(DL / 2, 0)];

  // ── 1) 전망대 데크 슬래브 (목재 플랭크 톤) + 둘레 파시아 ─────────────────────
  const deck = new THREE.Group();
  deck.name = 'observatory-deck-111x14';
  deck.add(centerRibbon(deckPts, DW / 2, deckY, 0.55, M.woodDeck, 'observatory-deck-slab'));

  const fasciaBatch = new BoxBatch();
  const frameBatch = new BoxBatch();
  // 둘레 파시아 (4변)
  fasciaBatch.addBeam(uv(-DL / 2, -DW / 2), uv(DL / 2, -DW / 2), deckY - 0.28, 0.22, 0.56);
  fasciaBatch.addBeam(uv(-DL / 2, DW / 2), uv(DL / 2, DW / 2), deckY - 0.28, 0.22, 0.56);
  fasciaBatch.addBeam(uv(-DL / 2, -DW / 2), uv(-DL / 2, DW / 2), deckY - 0.28, 0.22, 0.56);
  fasciaBatch.addBeam(uv(DL / 2, -DW / 2), uv(DL / 2, DW / 2), deckY - 0.28, 0.22, 0.56);
  // 하부 종들보 2열 + 횡들보 (4.5 m 간격)
  for (const v of [-(DW / 2 - 1.4), DW / 2 - 1.4]) {
    frameBatch.addBeam(uv(-DL / 2 + 0.4, v), uv(DL / 2 - 0.4, v), deckY - 0.55 - 0.18, 0.26, 0.36);
  }
  for (let u = -DL / 2 + 2.5; u <= DL / 2 - 2.5 + 1e-6; u += 4.8) {
    frameBatch.add(uv(u, 0)[0], deckY - 0.55 - 0.16, uv(u, 0)[1], DW - 0.5, 0.32, 0.22, yawForDir(vDir));
  }
  // 데크 안쪽 2차 표면 라인(짧은 중앙 워크 톤) — 좌우 2.6 m 경계 목재 라인
  for (const v of [-2.6, 2.6]) {
    frameBatch.addBeam(uv(-DL / 2 + 1.2, v), uv(DL / 2 - 1.2, v), deckY + 0.012, 0.1, 0.02);
  }

  // ── 2) 데크 난간 (개구부: 동측 경사로 시작 · 동측 계단 상단 · 남서 접합면) ──────
  const railBatch = new BoxBatch();
  const railH = { height: 1.12, postEvery: 2.6 };
  // 동측 가장자리 (v = +W/2, u 축)
  const eastEdge = (a, b) => {
    const segs = [];
    const cuts = L.gaps.east.slice().sort((p, q) => p.u0 - q.u0);
    let cur = a;
    for (const g of cuts) {
      if (g.u0 > cur + 0.05) segs.push([cur, Math.min(g.u0, b)]);
      cur = Math.max(cur, g.u1);
    }
    if (cur < b - 0.05) segs.push([cur, b]);
    for (const [u0, u1] of segs) addRailing(railBatch, [uv(u0, DW / 2), uv(u1, DW / 2)], [deckY, deckY], railH);
  };
  eastEdge(-DL / 2, DL / 2);
  // 서측 가장자리
  addRailing(railBatch, [uv(-DL / 2, -DW / 2), uv(DL / 2, -DW / 2)], [deckY, deckY], railH);
  // 남서 끝단 (u = -L/2, v 축) — 접속 목재교 개구부 제외
  {
    const cuts = L.gaps.south.slice().sort((p, q) => p.v0 - q.v0);
    let cur = -DW / 2;
    for (const g of cuts) {
      if (g.v0 > cur + 0.05) addRailing(railBatch, [uv(-DL / 2, cur), uv(-DL / 2, Math.min(g.v0, DW / 2))], [deckY, deckY], railH);
      cur = Math.max(cur, g.v1);
    }
    if (cur < DW / 2 - 0.05) addRailing(railBatch, [uv(-DL / 2, cur), uv(-DL / 2, DW / 2)], [deckY, deckY], railH);
  }
  // 북동 끝단
  addRailing(railBatch, [uv(DL / 2, -DW / 2), uv(DL / 2, DW / 2)], [deckY, deckY], railH);
  deck.add(fasciaBatch.build('observatory-fascia', M.concreteDark) || new THREE.Group());
  deck.add(frameBatch.build('observatory-under-frames', M.woodDark) || new THREE.Group());
  deck.add(railBatch.build('observatory-silver-railing', M.silver) || new THREE.Group());
  group.add(deck);

  // ── 3) 지지 기둥 (데크 + 하강로) ────────────────────────────────────────────
  const colCyl = new CylBatch();
  for (const c of L.columns) colCyl.addColumn(c.x, c.z, c.baseY, c.topY, 0.38);
  for (const c of L.ramp.columns) colCyl.addColumn(c.x, c.z, c.baseY, c.topY, 0.28);
  for (const c of L.stair.columns) colCyl.addColumn(c.x, c.z, c.baseY, c.topY, 0.24);
  // 기둥 머리/베이스 캡 박스 (작게)
  const colCapBatch = new BoxBatch();
  for (const c of L.allColumns) {
    colCapBatch.add(c.x, c.baseY + 0.12, c.z, 0.9, 0.24, 0.9, 0);
  }

  // ── 4) 하강로 1: 무장애 경사로 ──────────────────────────────────────────────
  const rampGroup = new THREE.Group();
  rampGroup.name = 'descent-ramp-accessible';
  const R = L.ramp;
  const rC = R.pts.map((p) => [p.x, p.z]);
  const rY = R.pts.map((p) => p.y);
  rampGroup.add(centerRibbon(rC, R.width / 2, rY, 0.32, M.sidewalk, 'ramp-slab'));
  // 난간 양쪽 (은색)
  const rampRail = new BoxBatch();
  for (const sgn of [-1, 1]) {
    const line = [];
    const ys = [];
    for (let i = 0; i < R.pts.length; i++) {
      const a = R.pts[Math.max(0, i - 1)], b = R.pts[Math.min(R.pts.length - 1, i + 1)];
      const d = vNorm([b.x - a.x, b.z - a.z]);
      const r = vRight(d);
      line.push([R.pts[i].x + r[0] * sgn * (R.width / 2 - 0.06), R.pts[i].z + r[1] * sgn * (R.width / 2 - 0.06)]);
      ys.push(R.pts[i].y);
    }
    addRailing(rampRail, line, ys, { height: 1.05, postEvery: 2.6, cables: [0.35, 0.62, 0.9] });
  }
  rampGroup.add(rampRail.build('ramp-silver-railing', M.silver) || new THREE.Group());
  // 경사로 끝단 착지 판 (공원 상부 y = 13.80 접지)
  {
    const endP = R.pts[R.pts.length - 1];
    const prev = R.pts[R.pts.length - 2];
    const dEnd = vNorm([endP.x - prev.x, endP.z - prev.z]);
    rampGroup.add(centerRibbon([[endP.x, endP.z], vAdd([endP.x, endP.z], vScale(dEnd, 0.5))], R.width / 2 + 0.12, [R.endY, R.endY - 0.015], 0.1, M.concrete, 'ramp-end-landing'));
  }
  group.add(rampGroup);

  // ── 5) 하강로 2: 목재 계단 ──────────────────────────────────────────────────
  const stairGroup = new THREE.Group();
  stairGroup.name = 'descent-stair-timber';
  const S = L.stair;
  const sDir = S.dir;
  const sRight = vRight(sDir);
  const woodSteps = new BoxBatch();
  const stairRail = new BoxBatch();
  const yawStair = yawForDir(sDir);
  // 상단 착지부 (데크와 같은 y 17.00)
  {
    const c = vAdd(S.top, vScale(sDir, S.topLanding / 2));
    woodSteps.add(c[0], S.topY - 0.09 - 0.11, c[1], S.topLanding, 0.22, S.width, yawStair);
  }
  // 20단 계단 (디딤 0.32 · 단높이 0.16)
  for (let k = 0; k < S.steps; k++) {
    const d = S.topLanding + (k + 0.5) * S.tread;
    const c = vAdd(S.top, vScale(sDir, d));
    const top = S.stepTopY(k);
    woodSteps.add(c[0], top - 0.10, c[1], S.tread + 0.02, 0.20, S.width, yawStair);
  }
  // 하단 착지부 (공원 상부 y 13.80)
  {
    const d = S.topLanding + S.run + S.bottomLanding / 2;
    const c = vAdd(S.top, vScale(sDir, d));
    woodSteps.add(c[0], S.bottomY - 0.11, c[1], S.bottomLanding, 0.22, S.width, yawStair);
  }
  // 양측 경사 사이드 스트링거
  for (const sgn of [-1, 1]) {
    const off = vScale(sRight, sgn * (S.width / 2 - 0.12));
    const a = vAdd(vAdd(S.top, off), vScale(sDir, 0.1));
    const b = vAdd(vAdd(S.top, off), vScale(sDir, S.totalRun - 0.1));
    woodSteps.addBeam(a, b, S.topY - 0.22, 0.2, 0.42, S.bottomY - 0.12);
    // 목재 난간
    addTimberRailing(stairRail, [a, b], [S.topY, S.bottomY], { height: 1.06, postEvery: 2.2, rails: [0.4, 0.74, 1.04] });
  }
  stairGroup.add(woodSteps.build('stair-timber-steps', M.woodDeck) || new THREE.Group());
  stairGroup.add(stairRail.build('stair-timber-railing', M.woodDark) || new THREE.Group());
  group.add(stairGroup);

  // ── 6) 기둥 메시 추가 ───────────────────────────────────────────────────────
  const cols = colCyl.build('observatory-columns', M.concrete);
  if (cols) group.add(cols);
  const caps = colCapBatch.build('observatory-column-footings', M.concreteDark);
  if (caps) group.add(caps);

  group.userData = {
    kind: 'observatory',
    layout: L,
    overrides: overrides || null,
    deckEL: OB.deckEL, deckY, plateauY: OB.plateauY,
    ramp: { length: R.length, avgGrade: R.averageGrade, maxGrade: R.maxGrade, allPlateau: R.allPlateau },
    stair: { steps: S.steps, topY: S.topY, bottomY: S.bottomY, allPlateau: S.allPlateau },
  };
  return group;
}
