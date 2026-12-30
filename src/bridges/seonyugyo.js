// 선유도 v2 — 2단계: 선유교 (원호 아치 R127.5 · L120 · f15 + 평면 교차각 0° 항공 일직선)
// · 주경간 아치: 원호 거더 s ∈ [−60, +60], 정점 EL +18.106 (y +15.606), 스프링 EL +6.50 (y +4.00)
// · 아치 위 보행(우레탄 3.0 m) |s| ≤ 29.669 (59.337 m) — 양측 접속교량 평탄 데크 EL +14.606 (y +12.106)
// · 남측: 시내 램프(far→south) + 기존 육교(south→접속부) + 접속교량(44.7 m)
// · 북측: 접속 목재교(42.62 m, 11.48% 상승) → 전망대 남단 서측 모서리 접합 (단차 0.000 m)
// · 양측 스프링라인 콘크리트 기초(지반 내부 매립) + 흰 원형강관 삼각 지지대

import * as THREE from 'three';
import { buildSeonyugyoLayout, vAdd, vSub, vScale, vNorm, vRight } from './bridgeGeometry.js';
import { ANCHORS } from '../config/anchors.js';
import {
  createMaterials, BoxBatch, CylBatch, addPiGirder, centerRibbon, solidRibbonMesh,
  addRailing, addTimberRailing, yawForDir,
} from './bridgeKit.js';

function offsetPolyline(pts, lat) {
  const n = pts.length;
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
    const d = vNorm(vSub(b, a));
    const r = vRight(d);
    out.push(vAdd(pts[i], vScale(r, lat)));
  }
  return out;
}

export function buildSeonyugyo(matLib, overrides = null) {
  const L = buildSeonyugyoLayout(overrides);
  const M = createMaterials(matLib);
  const group = new THREE.Group();
  group.name = 'bridges-seonyugyo';

  const concreteBatch = new BoxBatch();
  const capBatch = new BoxBatch();
  const whiteCyl = new CylBatch();
  const silverBatch = new BoxBatch();
  const woodBatch = new BoxBatch();
  const woodDeckParts = new THREE.Group();
  woodDeckParts.name = 'seonyugyo-north-timber-deck';

  const SG = { deckHeight: 1.3 };

  // ── 1) 주경간 원호 아치 (π형 단면) ─────────────────────────────────────────
  const arch = new THREE.Group();
  arch.name = 'seonyugyo-arch-main';
  const archC = L.archSamples.map((s) => [s.x, s.z]);
  const archY = L.archSamples.map((s) => s.y);
  const archRibBatch = new BoxBatch();
  addPiGirder({
    group: arch, name: 'seonyugyo-arch', pts: archC, ys: archY,
    width: 4.3, walkWidth: 3.0, concreteMat: M.concrete, surfaceMat: null,
    ribBatch: archRibBatch, railBatch: null,
  });
  // 보행면은 |s| ≤ archDeckHalf 구간에만 (우레탄)
  const walkC = L.archWalkSamples.map((s) => [s.x, s.z]);
  const walkY = L.archWalkSamples.map((s) => s.y);
  arch.add(centerRibbon(walkC, 1.5, walkY.map((y) => y + 0.02), 0.02, M.urethane, 'seonyugyo-walk-urethane'));
  // 아치 보행 구간 은색 케이블 난간 ±1.5 m
  for (const sgn of [-1, 1]) {
    const line = offsetPolyline(walkC, sgn * 1.5);
    addRailing(silverBatch, line, walkY.map((y) => y + 0.02), { height: 1.12, postEvery: 2.4 });
  }
  group.add(arch);

  // ── 2) 남측 접속부: 접속교량 · 기존 육교 (평탄 EL +14.606, π형 + 우레탄 + 은색 난간) ──
  const southParts = new THREE.Group();
  southParts.name = 'seonyugyo-south-approach';
  // 접속교량 44.7 m
  addPiGirder({
    group: southParts, name: 'seonyugyo-south-approach', pts: [L.southApproach.start, L.southApproach.end],
    ys: [L.meta.approachY, L.meta.approachY], concreteMat: M.concrete, surfaceMat: M.urethane,
    ribBatch: concreteBatch, railBatch: silverBatch,
  });
  // 기존 육교 (south → appSouth)
  addPiGirder({
    group: southParts, name: 'seonyugyo-existing-bridge', pts: [L.existingBridge.start, L.existingBridge.end],
    ys: [L.meta.approachY, L.meta.approachY], concreteMat: M.concrete, surfaceMat: M.urethane,
    ribBatch: concreteBatch, railBatch: silverBatch,
  });
  // 시내 램프 (far → south, y 9.50 → 12.106)
  addPiGirder({
    group: southParts, name: 'seonyugyo-city-ramp', pts: [L.cityRamp.start, L.cityRamp.end],
    ys: [L.cityRamp.startY, L.cityRamp.endY], concreteMat: M.concrete, surfaceMat: M.urethane,
    ribBatch: concreteBatch, railBatch: silverBatch,
  });
  // 시내 램프 시작부 소형 콘크리트 앵커 블록 (지반 B′ 위 착지)
  {
    const p = L.cityRamp.start;
    const s = L.cityRamp.axis;
    capBatch.add(p[0], L.cityRamp.startY - 1.0, p[1], 3.0, 2.0, 5.2, yawForDir(s));
  }
  group.add(southParts);

  // ── 3) 북측 접속 목재교 (archEndNorth → 전망대 남단 서측 모서리, y 12.106 → 17.00) ──
  const NB = L.northBridge;
  const nDir = NB.dir;
  const nRight = vRight(nDir);
  const nbPts = [NB.start, NB.end];
  const nbYs = [NB.startY, NB.endY];
  const nbHalf = NB.width / 2;
  // 목재 상판 (두께 0.22) + 상·하부 종/횡 들보
  woodDeckParts.add(centerRibbon(nbPts, nbHalf, nbYs, 0.22, M.woodDeck, 'seonyugyo-north-timber-slab'));
  for (const sgn of [-1, 1]) {
    const edge = offsetPolyline(nbPts, sgn * (nbHalf - 0.18));
    woodDeckParts.add(centerRibbon(edge, 0.16, nbYs.map((y) => y - 0.22), 0.3, M.woodDark, `seonyugyo-north-beam-${sgn}`));
    const railLine = offsetPolyline(nbPts, sgn * (nbHalf - 0.12));
    addTimberRailing(woodBatch, railLine, nbYs, { height: 1.08, postEvery: 2.2 });
  }
  // 하부 횡들보 (2.0 m 간격)
  for (let d = 1.2; d < NB.length - 0.5; d += 2.0) {
    const t = d / NB.length;
    const p = vAdd(NB.start, vScale(nDir, d));
    const y = NB.startY + (NB.endY - NB.startY) * t - 0.34;
    woodBatch.add(p[0], y, p[1], NB.width - 0.2, 0.18, 0.16, yawForDir(nRight));
  }
  // 전망대 접합 랜딩 플레이트 (단차 0.000 — 데크 상면과 같은 y, 가장자리 방향 정렬)
  {
    const conn = NB.end;
    // 전망대 남단 모서리 방향(전망대 로컬 +v)
    const obRot = ANCHORS.observatory.rot;
    const deckEdgeDir = [Math.sin(obRot), Math.cos(obRot)];
    const plateHalfW = 2.45, depth = 1.3;
    const edgePts = [
      vAdd(conn, vScale(deckEdgeDir, -plateHalfW)),
      vAdd(conn, vScale(deckEdgeDir, plateHalfW)),
    ];
    const backDir = vScale(vSub(NB.start, NB.end), 1 / NB.length);
    const pA = [edgePts[0], edgePts[1]];
    const pB = [vAdd(edgePts[0], vScale(backDir, depth)), vAdd(edgePts[1], vScale(backDir, depth))];
    // 데크 가장자리에서 접속교 쪽으로 1.3 m 뻗은 목재 플레이트 (데크 상면과 같은 y = 17.000)
    woodDeckParts.add(solidRibbonMesh(pA, pB, [NB.endY, NB.endY], [NB.endY, NB.endY], 0.08, M.woodDeck, 'seonyugyo-north-landing-plate'));
  }
  group.add(woodDeckParts);

  // ── 4) 스프링라인 콘크리트 기초 2기 (매립 착지) ─────────────────────────────
  for (const f of L.foundations) {
    const h = f.capTopY - f.baseY;
    capBatch.add(f.center[0], f.baseY + h / 2, f.center[1], f.size.along, h, f.size.across, yawForDir(f.dir));
    // 상단 파일캡 슬래브
    capBatch.add(f.center[0], f.capTopY - 0.16, f.center[1], f.size.along + 0.5, 0.32, f.size.across + 0.4, yawForDir(f.dir));
  }

  // ── 5) 흰 원형강관 삼각 지지대 (수직 1 + 경사 2) ────────────────────────────
  for (const fr of L.frames) {
    for (const pipe of fr.pipes) whiteCyl.addPipe(pipe.from, pipe.to, pipe.radius);
  }

  // ── 6) 교각 (수중 → 수저면 −6.5 / 육지 → 지반 −0.5) ─────────────────────────
  const bridgeDirs = {
    cityRamp: L.cityRamp.axis,
    existingBridge: L.meta.approachAxisUnit,
    southApproach: vNorm(vSub(L.southApproach.end, L.southApproach.start)),
    northTimberBridge: NB.dir,
  };
  for (const p of L.piers) {
    const d = bridgeDirs[p.bridge] || [1, 0];
    const h = p.topY - p.baseY;
    if (h <= 0.2) continue;
    concreteBatch.add(p.x, p.baseY + h / 2, p.z, 1.9, h, 2.6, yawForDir(d));
    // 교각 머리 캡
    concreteBatch.add(p.x, p.topY + 0.05, p.z, 2.4, 0.5, 3.2, yawForDir(d));
  }

  // ── 7) 배치 메시 추가 ────────────────────────────────────────────────────────
  const meshes = [
    concreteBatch.build('seonyugyo-concrete-piers-ribs', M.concrete),
    capBatch.build('seonyugyo-foundations', M.concreteCap),
    whiteCyl.build('seonyugyo-white-steel-frames', M.whiteSteel),
    silverBatch.build('seonyugyo-silver-railings', M.silver),
    woodBatch.build('seonyugyo-north-timber-frame', M.woodDark),
    archRibBatch.build('seonyugyo-arch-ribs', M.concrete),
  ];
  for (const m of meshes) if (m) group.add(m);

  group.userData = {
    kind: 'bridge',
    layout: L,
    overrides: overrides || null,
    piers: L.piers.length,
    foundations: L.foundations.map((f) => ({ id: f.id, zone: f.zone, inPark: f.inPark, inIsland: f.inIsland, embedded: f.embedded })),
  };
  return group;
}
