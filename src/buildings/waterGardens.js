// 선유도 v2 — 3단계: 시간의 정원·수생식물원 & 수질정화원 & 유리 온실 1동 (v3.9: 온실 2 삭제)
// · 콘크리트 격벽 수반 + 수면(반사·물결 노멀맵) + 수생식물/갈대
// · 수질정화원: 26×43.5 m 4분할 침강 수반(분할 격벽) + 유리 온실 1동(철골+반투명 유리, 장축 22 m)

import * as THREE from 'three';
import { makeRoot, addBox, addBeam, addCyl, uvBoxGeometry } from './buildKit.js';

function buildBasinWalls(group, walls, t, topY, M) {
  for (const w of walls) {
    const h = topY - w.baseY;
    const yc = (w.baseY + topY) / 2;
    const cu = (w.a[0] + w.b[0]) / 2, cv = (w.a[1] + w.b[1]) / 2;
    const alongU = Math.abs(w.b[1] - w.a[1]) < 1e-6;
    if (alongU) addBox(group, M.concrete, w.length + t, h, t, cu, yc, cv, { tile: 2.4, name: 'basin-wall' });
    else addBox(group, M.concrete, t, h, w.length + t, cu, yc, cv, { tile: 2.4, name: 'basin-wall' });
  }
}

function addWaterPlane(group, mat, w, d, y, name) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
  m.rotation.x = -Math.PI / 2;
  m.position.y = y;
  m.name = name;
  group.add(m);
  return m;
}

// 수생식물 클러스터 (잎 블레이드 InstancedMesh)
function addAquaticPlants(group, M, centers, waterY, seed) {
  const bladeGeo = new THREE.ConeGeometry(0.06, 1.0, 4, 1, true);
  bladeGeo.translate(0, 0.5, 0);
  const list = [];
  let s = seed;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  for (const c of centers) {
    const n = 5 + Math.floor(rnd() * 4);
    for (let i = 0; i < n; i++) {
      const a = rnd() * Math.PI * 2, r = rnd() * c.r;
      list.push({
        x: c.u + Math.cos(a) * r, z: c.v + Math.sin(a) * r,
        h: (c.h || 1.1) * (0.7 + rnd() * 0.7), ry: rnd() * Math.PI, lean: (rnd() - 0.5) * 0.35,
        plume: rnd() < 0.35,
      });
    }
  }
  const inst = new THREE.InstancedMesh(bladeGeo, M.leafReed, list.length);
  inst.name = 'aquatic-reeds';
  const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  const pos = new THREE.Vector3();
  list.forEach((b, i) => {
    e.set(b.lean, b.ry, b.lean * 0.6); q.setFromEuler(e);
    pos.set(b.x, waterY - 0.15, b.z);
    mtx.compose(pos, q, new THREE.Vector3(1.6, b.h, 1.6));
    inst.setMatrixAt(i, mtx);
  });
  inst.instanceMatrix.needsUpdate = true;
  inst.frustumCulled = false;
  group.add(inst);
  // 갈대 이삭 (밝은 원뿔 캡) — 일부만
  const plumeGeo = new THREE.ConeGeometry(0.09, 0.42, 5);
  const plumes = list.filter((b) => b.plume);
  const pInst = new THREE.InstancedMesh(plumeGeo, M.reedPlume, Math.max(1, plumes.length));
  pInst.count = plumes.length;
  pInst.name = 'aquatic-plumes';
  plumes.forEach((b, i) => {
    q.identity(); pos.set(b.x + b.lean * 0.25, waterY - 0.15 + b.h + 0.05, b.z);
    mtx.compose(pos, q, new THREE.Vector3(1, 1, 1));
    pInst.setMatrixAt(i, mtx);
  });
  pInst.instanceMatrix.needsUpdate = true;
  pInst.frustumCulled = false;
  group.add(pInst);
}

function addLilyPads(group, M, count, w, d, waterY, seed) {
  const padGeo = new THREE.CircleGeometry(0.42, 10);
  const inst = new THREE.InstancedMesh(padGeo, M.leafA, count);
  inst.name = 'lily-pads';
  const mtx = new THREE.Matrix4(), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));
  const pos = new THREE.Vector3();
  let s = seed;
  const rnd = () => { s = (s * 1103515245 + 12345) >>> 0; return s / 4294967296; };
  for (let i = 0; i < count; i++) {
    pos.set((rnd() - 0.5) * w, waterY + 0.012, (rnd() - 0.5) * d);
    const k = 0.7 + rnd() * 0.8;
    mtx.compose(pos, q, new THREE.Vector3(k, k, k));
    inst.setMatrixAt(i, mtx);
  }
  inst.instanceMatrix.needsUpdate = true;
  inst.frustumCulled = false;
  group.add(inst);
}

export function buildTimeGarden(L, M) {
  const g = makeRoot(L.center, L.rot, 'building-timeGarden');
  g.userData = { kind: 'building', buildingId: 'timeGarden' };
  const W = L.size[0], D = L.size[1], t = L.curbT;
  buildBasinWalls(g, L.walls, t, L.topY, M);
  // 수면 (격벽 내부 전체)
  addWaterPlane(g, M.poolWaterLarge, W - 2 * t, D - 2 * t, L.waterY, 'timeGarden-water');
  // 격벽 위 징검다리(석재 판)·수생식물·수련잎
  addAquaticPlants(g, M, [
    { u: -14, v: -14, r: 2.4, h: 1.3 }, { u: 14, v: -13, r: 2.2, h: 1.2 }, { u: -13, v: 13, r: 2.4, h: 1.3 },
    { u: 14, v: 14, r: 2.3, h: 1.4 }, { u: 0, v: -14, r: 1.8, h: 1.2 }, { u: 0, v: 14, r: 1.8, h: 1.2 },
    { u: -15, v: 0, r: 1.6, h: 1.1 }, { u: 15, v: 0, r: 1.6, h: 1.1 },
  ], L.waterY, 77123);
  addLilyPads(g, M, 26, W - 6, D - 6, L.waterY, 991);
  // 중앙 십자 격벽 위 목재 데크 발판 (관찰 산책)
  addBox(g, M.wood, W - 2 * t - 0.4, 0.08, 1.05, 0, L.topY + 0.04, 0, { tile: 1.8, name: 'timeGarden-deck-u' });
  addBox(g, M.wood, 1.05, 0.08, D - 2 * t - 0.4, 0, L.topY + 0.04, 0, { tile: 1.8, name: 'timeGarden-deck-v' });
  // 가장자리 석재 테두리 마감
  addBox(g, M.graniteDark, W + 0.3, 0.10, 0.5, 0, L.topY + 0.02, -D / 2, { tile: 2.2, name: 'timeGarden-curb' });
  addBox(g, M.graniteDark, W + 0.3, 0.10, 0.5, 0, L.topY + 0.02, D / 2, { tile: 2.2, name: 'timeGarden-curb' });
  addBox(g, M.graniteDark, 0.5, 0.10, D + 0.3, -W / 2, L.topY + 0.02, 0, { tile: 2.2, name: 'timeGarden-curb' });
  addBox(g, M.graniteDark, 0.5, 0.10, D + 0.3, W / 2, L.topY + 0.02, 0, { tile: 2.2, name: 'timeGarden-curb' });
  return g;
}

export function buildWaterPurification(L, M) {
  const g = makeRoot(L.center, L.rot, 'building-waterPurification');
  g.userData = { kind: 'building', buildingId: 'waterPurification' };
  const W = L.size[0], D = L.size[1], t = L.curbT;
  buildBasinWalls(g, L.walls, t, L.topY, M);
  addWaterPlane(g, M.poolWaterLarge, W - 2 * t, D - 2 * t, L.waterY, 'purification-water');
  addAquaticPlants(g, M, [
    { u: -6.5, v: -15, r: 2.2, h: 1.2 }, { u: 6.5, v: -14, r: 2.2, h: 1.3 }, { u: -6.5, v: 14, r: 2.4, h: 1.2 },
    { u: 6.5, v: 15, r: 2.2, h: 1.3 }, { u: -6.5, v: 0, r: 1.6, h: 1.0 }, { u: 6.5, v: 0, r: 1.6, h: 1.0 },
  ], L.waterY, 5501);
  addLilyPads(g, M, 18, W - 6, D - 6, L.waterY, 4411);
  // 분할 격벽 위 관찰 데크
  addBox(g, M.wood, 1.1, 0.08, D - 2 * t - 0.4, 0, L.topY + 0.04, 0, { tile: 1.8, name: 'purification-deck-v' });
  addBox(g, M.wood, W - 2 * t - 0.4, 0.08, 1.1, 0, L.topY + 0.04, 0, { tile: 1.8, name: 'purification-deck-u' });
  // 가장자리 연석
  addBox(g, M.graniteDark, W + 0.3, 0.10, 0.5, 0, L.topY + 0.02, -D / 2, { tile: 2.2, name: 'purification-curb' });
  addBox(g, M.graniteDark, W + 0.3, 0.10, 0.5, 0, L.topY + 0.02, D / 2, { tile: 2.2, name: 'purification-curb' });
  addBox(g, M.graniteDark, 0.5, 0.10, D + 0.3, -W / 2, L.topY + 0.02, 0, { tile: 2.2, name: 'purification-curb' });
  addBox(g, M.graniteDark, 0.5, 0.10, D + 0.3, W / 2, L.topY + 0.02, 0, { tile: 2.2, name: 'purification-curb' });
  return g;
}

// ── 유리 온실 1동 (v3.7.1 리디자인) — 「선유도 컨서버토리」 비대칭 멀티베이 현대 유리 온실 ─────────────────
//  · 하이 아트리움: 박공 유리동(처마 4.5 · 용마루 7.4 m) + 노출 흰 철골 포털 트러스 9프레임 + 슬림 멀리언 + 용마루 천창 루버
//  · 동측 로우 윙: 계단식(2단) 글래스 루프 저층부(다크 스틸 프레임) — 높은 메인 홀에 붙는 낮은 온실동
//  · 노출 콘크리트 기단 · 화강암 바닥 · 내부 식재 베드·야자/관엽·중앙 석재 수로(작은 물길)·화강암 벤치
//  · 남서(공원 쪽) 목재/스틸 포털 캐노피 + 청색 유리 슬라이딩 주출입문, 북동 박공 서비스 출입문
function buildGreenhouse(L, gi, M) {
  const g = makeRoot(L.center, L.rot, `building-greenhouse-${gi}`);
  g.userData = { kind: 'building', buildingId: `greenhouse_${gi}` };
  const W = L.size[0], D = L.size[1];
  const halfU = W / 2, halfV = D / 2;
  const floorY = L.floorY, eaveY = L.eaveY, ridgeY = L.ridgeY, baseY = L.baseY;
  const A = L.atrium, WG = L.wing, LT = L.lantern, PT = L.portal;
  const cA = (A.u0 + A.u1) / 2;                 // 아트리움(용마루) 중심 u
  const hallW = A.u1 - A.u0, hallL = A.v1 - A.v0;
  const rise = ridgeY - eaveY;
  const qt = M.steelWhite, qd = M.steelDark, glass = M.glassGreen;

  // 1) 기단(노출 콘크리트 매립 슬래브) + 화강암 바닥
  addBox(g, M.concreteDark, W, floorY - baseY, D, 0, (baseY + floorY) / 2, 0, { tile: 2.4, name: 'gh-base' });
  addBox(g, M.granite, W - 0.5, 0.06, D - 0.5, 0, floorY + 0.03, 0, { tile: 2.0, name: 'gh-floor' });
  // 기단 노출 콘크리트 띠 (건물 둘레 0.22 m — 지반 위 0.28 m)
  for (const sgn of [-1, 1]) {
    addBox(g, M.concrete, W - 0.44, 0.34, 0.22, 0, floorY + 0.11, sgn * (halfV - 0.11), { tile: 2.0, name: 'gh-plinth-v' });
    addBox(g, M.concrete, 0.22, 0.34, D - 0.44, sgn * (halfU - 0.11), floorY + 0.11, 0, { tile: 2.0, name: 'gh-plinth-u' });
  }

  // 2) 철골 기둥 (레이아웃 posts — atrium=흰 철골 · wing=다크 스틸 · portal=다크 스틸)
  L.posts.forEach((p) => {
    const mat = p.role === 'atrium' ? qt : qd;
    addBox(g, mat, p.size || 0.18, p.topY - p.baseY, p.size || 0.18, p.u, (p.baseY + p.topY) / 2, p.v, { tile: 1.6, name: `gh-post-${p.role}` });
  });

  // 3) 아트리움 — 노출 흰 철골 포털 트러스 9프레임 (기둥은 위에서 생성)
  {
    const nF = L.posts.filter((p) => p.role === 'atrium').length / 2 - 1;
    const vFrames = [];
    for (let iv = 0; iv <= nF; iv++) vFrames.push(A.v0 + ((A.v1 - A.v0) * iv) / nF);
    for (const v of vFrames) {
      // 처마보·평보·킹포스트·중간 수평재·수직 스트럿 (W 트러스)
      addBeam(g, qt, [A.u0, eaveY - 0.10, v], [A.u1, eaveY - 0.10, v], 0.10, 0.14, { tile: 1.6, name: 'gh-tie' });
      addBeam(g, qt, [cA, eaveY - 0.05, v], [cA, ridgeY - 0.12, v], 0.11, 0.12, { tile: 1.6, name: 'gh-kingpost' });
      const midY = eaveY + rise * 0.52;
      const uL = A.u0 + (cA - A.u0) * 0.52, uR = A.u1 - (A.u1 - cA) * 0.52;
      addBeam(g, qt, [uL, midY, v], [uR, midY, v], 0.07, 0.10, { tile: 1.6, name: 'gh-midtie' });
      addBeam(g, qt, [uL, eaveY - 0.06, v], [uL, midY, v], 0.06, 0.09, { tile: 1.6, name: 'gh-strut' });
      addBeam(g, qt, [uR, eaveY - 0.06, v], [uR, midY, v], 0.06, 0.09, { tile: 1.6, name: 'gh-strut' });
    }
    // 종방향 부재 — 처마 도리 2열 · 중도리 2열 · 용마루보
    for (const u of [A.u0, A.u1]) addBeam(g, qt, [u, eaveY, A.v0], [u, eaveY, A.v1], 0.15, 0.17, { tile: 1.6, name: 'gh-eave-purlin' });
    addBeam(g, qt, [cA, ridgeY, A.v0], [cA, ridgeY, A.v1], 0.16, 0.20, { tile: 1.6, name: 'gh-ridge' });
    for (const sgn of [-1, 1]) {
      const u = sgn < 0 ? A.u0 + (cA - A.u0) * 0.5 : A.u1 - (A.u1 - cA) * 0.5;
      addBeam(g, qt, [u, eaveY + rise * 0.5, A.v0], [u, eaveY + rise * 0.5, A.v1], 0.07, 0.10, { tile: 1.6, name: 'gh-purlin' });
    }
    // 슬림 멀리언 — 지붕면(처마→용마루) 1.09 m 간격 · 측벽 수직(1.09 m) + 중간 횡창대
    const nM = Math.round(hallL / 1.09);
    for (let k = 1; k < nM; k++) {
      const v = A.v0 + (hallL * k) / nM;
      addBeam(g, qt, [A.u0, eaveY + 0.02, v], [cA, ridgeY - 0.02, v], 0.055, 0.075, { tile: 1.8, name: 'gh-roof-mullion' });
      addBeam(g, qt, [A.u1, eaveY + 0.02, v], [cA, ridgeY - 0.02, v], 0.055, 0.075, { tile: 1.8, name: 'gh-roof-mullion' });
      for (const u of [A.u0, A.u1]) addBox(g, qt, 0.07, eaveY - 0.42 - floorY, 0.07, u, (floorY + 0.42 + eaveY) / 2, v, { tile: 1.8, name: 'gh-wall-mullion' });
    }
    for (const u of [A.u0, A.u1]) addBeam(g, qt, [u, floorY + (eaveY - floorY) * 0.55, A.v0], [u, floorY + (eaveY - floorY) * 0.55, A.v1], 0.06, 0.08, { tile: 1.8, name: 'gh-transom' });

    // 반투명 유리 — 지붕 2면 + 측벽 + 박공면(사각 + 삼각)
    const slopeLen = Math.hypot(hallW / 2, rise), slopeAng = Math.atan2(rise, hallW / 2);
    const vMid = (A.v0 + A.v1) / 2;
    for (const sgn of [-1, 1]) {
      const uMid = sgn < 0 ? (A.u0 + cA) / 2 : (A.u1 + cA) / 2;
      const roofPanel = addBox(g, glass, slopeLen, 0.04, hallL, uMid, (eaveY + ridgeY) / 2, vMid, { rz: -sgn * slopeAng, name: `gh${gi}-glass-roof` });
      roofPanel.renderOrder = 2;
      const side = addBox(g, glass, 0.04, eaveY - floorY, hallL, sgn < 0 ? A.u0 : A.u1, floorY + (eaveY - floorY) / 2, vMid, { name: `gh${gi}-glass-side` });
      side.renderOrder = 2;
      addBox(g, M.concreteDark, 0.16, 0.55, hallL, sgn < 0 ? A.u0 : A.u1, floorY + 0.275, vMid, { tile: 2.0, name: 'gh-curb' });
    }
    for (const sv of [-1, 1]) {
      const vEdge = sv < 0 ? A.v0 : A.v1;
      const rect = addBox(g, glass, hallW, eaveY - floorY, 0.04, cA, floorY + (eaveY - floorY) / 2, vEdge, { name: `gh${gi}-glass-gable` });
      rect.renderOrder = 2;
      const triShape = new THREE.Shape();
      triShape.moveTo(-hallW / 2, 0); triShape.lineTo(hallW / 2, 0); triShape.lineTo(0, rise); triShape.lineTo(-hallW / 2, 0);
      const tri = new THREE.Mesh(new THREE.ShapeGeometry(triShape), glass);
      tri.position.set(cA, eaveY, vEdge);
      if (sv < 0) tri.rotation.y = Math.PI;
      tri.renderOrder = 2;
      tri.name = `gh${gi}-glass-gable-top`;
      g.add(tri);
      addBox(g, M.concreteDark, hallW, 0.55, 0.16, cA, floorY + 0.275, vEdge, { tile: 2.0, name: 'gh-curb-end' });
    }

    // 용마루 천창 루버 (raised lantern) — 유리 측판 + 유리 캡 + 다크 스틸 수평 루버 슬랫
    {
      const lv0 = LT.v0, lv1 = LT.v1, lLen = lv1 - lv0, lMid = (lv0 + lv1) / 2;
      const topY = ridgeY + LT.rise;
      for (const sgn of [-1, 1]) {
        const side = addBox(g, glass, 0.04, LT.rise, lLen, cA + sgn * LT.halfW, ridgeY + LT.rise / 2, lMid, { name: 'gh-lantern-glass' });
        side.renderOrder = 2;
        const cap = addBox(g, glass, LT.halfW + 0.34, 0.04, lLen, cA + sgn * (LT.halfW + 0.34) / 2, topY + 0.06, lMid, { rz: -sgn * 0.16, name: 'gh-lantern-cap' });
        cap.renderOrder = 2;
        for (let k = 0; k < 5; k++) addBox(g, qd, 0.035, 0.035, lLen, cA + sgn * (LT.halfW + 0.045), ridgeY + 0.14 + k * 0.155, lMid, { tile: 1.6, name: 'gh-lantern-louver' });
        addBox(g, qd, 0.07, 0.07, lLen, cA + sgn * (LT.halfW + 0.04), topY + 0.02, lMid, { tile: 1.6, name: 'gh-lantern-rail' });
      }
      addBox(g, qd, 0.12, 0.07, lLen + 0.2, cA, topY + 0.10, lMid, { tile: 1.6, name: 'gh-lantern-ridge' });
      // 천창 양끝 — 통유리 + 슬림 다크 스틸 틀 (종전 통판은 검은 상자처럼 보여서 유리로 교체)
      for (const sv of [-1, 1]) {
        const ev = sv < 0 ? lv0 : lv1;
        const eg = addBox(g, glass, LT.halfW * 2, LT.rise, 0.04, cA, ridgeY + LT.rise / 2, ev, { name: 'gh-lantern-end-glass' });
        eg.renderOrder = 2;
        addBox(g, qd, LT.halfW * 2 + 0.06, 0.06, 0.08, cA, ridgeY + 0.03, ev, { tile: 1.6, name: 'gh-lantern-end-sill' });
        addBox(g, qd, LT.halfW * 2 + 0.06, 0.06, 0.08, cA, topY - 0.02, ev, { tile: 1.6, name: 'gh-lantern-end-head' });
        for (const sgn of [-1, 1]) addBox(g, qd, 0.05, LT.rise, 0.07, cA + sgn * LT.halfW, ridgeY + LT.rise / 2, ev, { tile: 1.6, name: 'gh-lantern-end-post' });
      }
    }
  }

  // 4) 동측 계단식 글래스 윙 — 2단 셰드 루프(낮은 외측 베이 + 중간 베이), 다크 스틸 프레임
  {
    const wLen = WG.v1 - WG.v0, wMid = (WG.v0 + WG.v1) / 2;
    const uM = WG.midU;                            // 두 단의 경계 u
    const yOuter = floorY + WG.eaveH, yMid = floorY + WG.midH, yHigh = floorY + WG.highH;
    const bay1 = uM - WG.u0, bay2 = WG.u1 - uM;
    const ang1 = Math.atan2(yMid - yOuter, bay1), len1 = Math.hypot(bay1, yMid - yOuter);
    const ang2 = Math.atan2(yHigh - yMid, bay2), len2 = Math.hypot(bay2, yHigh - yMid);
    // 셰드 유리 지붕 2단
    const p1 = addBox(g, glass, len1, 0.04, wLen, (WG.u0 + uM) / 2, (yOuter + yMid) / 2, wMid, { rz: ang1, name: 'gh-wing-roof-1' });
    p1.renderOrder = 2;
    const p2 = addBox(g, glass, len2, 0.04, wLen, (uM + WG.u1) / 2, (yMid + yHigh) / 2, wMid, { rz: ang2, name: 'gh-wing-roof-2' });
    p2.renderOrder = 2;
    // 다크 스틸 종방향 보 — 외측 처마 · 단 경계 · 홀 접합부(상단)
    addBeam(g, qd, [WG.u0, yOuter, WG.v0], [WG.u0, yOuter, WG.v1], 0.12, 0.15, { tile: 1.6, name: 'gh-wing-eave' });
    addBeam(g, qd, [uM, yMid, WG.v0], [uM, yMid, WG.v1], 0.11, 0.13, { tile: 1.6, name: 'gh-wing-step' });
    addBeam(g, qd, [WG.u1, yHigh, WG.v0], [WG.u1, yHigh, WG.v1], 0.12, 0.15, { tile: 1.6, name: 'gh-wing-head' });
    // 횡방향 다크 스틸 라프터 9프레임 + 멀리언
    const nR = Math.round(wLen / 2.2);
    for (let k = 0; k <= nR; k++) {
      const v = WG.v0 + (wLen * k) / nR;
      addBeam(g, qd, [WG.u0, yOuter, v], [uM, yMid, v], 0.08, 0.11, { tile: 1.8, name: 'gh-wing-rafter' });
      addBeam(g, qd, [uM, yMid, v], [WG.u1, yHigh, v], 0.08, 0.11, { tile: 1.8, name: 'gh-wing-rafter' });
      if (k > 0 && k < nR) {
        addBox(g, qd, 0.065, yOuter - 0.30 - floorY, 0.065, WG.u0, (floorY + 0.30 + yOuter) / 2, v, { tile: 1.8, name: 'gh-wing-mullion' });
        addBeam(g, qd, [WG.u0, yOuter + 0.02, v], [uM, yMid - 0.02, v], 0.05, 0.07, { tile: 1.8, name: 'gh-wing-mullion-top' });
        addBeam(g, qd, [uM, yMid + 0.02, v], [WG.u1, yHigh - 0.02, v], 0.05, 0.07, { tile: 1.8, name: 'gh-wing-mullion-top' });
      }
    }
    // 외측 유리벽 + 콘크리트 커프 + 중간 횡창대
    const wGlass = addBox(g, glass, 0.04, yOuter - floorY, wLen, WG.u0, floorY + (yOuter - floorY) / 2, wMid, { name: 'gh-wing-glass' });
    wGlass.renderOrder = 2;
    addBox(g, M.concreteDark, 0.16, 0.55, wLen, WG.u0, floorY + 0.275, wMid, { tile: 2.0, name: 'gh-wing-curb' });
    addBeam(g, qd, [WG.u0, floorY + (yOuter - floorY) * 0.55, WG.v0], [WG.u0, floorY + (yOuter - floorY) * 0.55, WG.v1], 0.055, 0.075, { tile: 1.8, name: 'gh-wing-transom' });
    // 윙 양끝 박공 유리 (사다리꼴: u=WG.u0→uM→WG.u1 따라 높이 상승)
    for (const sv of [-1, 1]) {
      const vEdge = sv < 0 ? WG.v0 : WG.v1;
      const sh = new THREE.Shape();
      const pts = [[WG.u0, 0], [WG.u1, 0], [WG.u1, WG.highH], [uM, WG.midH], [WG.u0, WG.eaveH]];
      sh.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) sh.lineTo(pts[i][0], pts[i][1]); sh.lineTo(pts[0][0], pts[0][1]);
      const gm = new THREE.Mesh(new THREE.ShapeGeometry(sh), glass);
      // Shape XY 평면 → 로컬 (u,y) 평면: x=u, y=높이, z=vEdge (유리 DoubleSide)
      gm.position.set(0, floorY, vEdge);
      gm.renderOrder = 2;
      gm.name = 'gh-wing-gable';
      g.add(gm);
      addBox(g, M.concreteDark, WG.u1 - WG.u0, 0.55, 0.16, (WG.u0 + WG.u1) / 2, floorY + 0.275, vEdge, { tile: 2.0, name: 'gh-wing-curb-end' });
    }
  }

  // 5) 남서 목재/스틸 포털 캐노피 + 청색 유리 슬라이딩 주출입문
  {
    const pU = (PT.u0 + PT.u1) / 2, pW = PT.u1 - PT.u0, pL = PT.v1 - PT.v0, pV = (PT.v0 + PT.v1) / 2;
    const topY = floorY + PT.h;
    // 포털 목재 데크
    addBox(g, M.woodWarm, pW - 0.3, 0.06, pL - 0.25, pU, floorY + 0.065, pV, { tile: 1.6, name: 'gh-portal-deck' });
    // 목재 지붕 슬랫 캐노피 (폭 방향 슬랫 8열 + 스틸 테두리 보)
    for (let k = 0; k < 8; k++) {
      const v = PT.v0 + 0.2 + (k * (pL - 0.4)) / 7;
      addBox(g, M.woodWarm, pW + 0.5, 0.14, 0.13, pU, topY + 0.06, v, { tile: 1.6, name: 'gh-portal-slat' });
    }
    for (const sgn of [-1, 1]) addBeam(g, qd, [PT.u0 + (PT.u1 - PT.u0) / 2 + sgn * (pW / 2 + 0.2), topY + 0.14, PT.v0 + 0.15], [PT.u0 + (PT.u1 - PT.u0) / 2 + sgn * (pW / 2 + 0.2), topY + 0.14, PT.v1], 0.10, 0.14, { tile: 1.6, name: 'gh-portal-edge' });
    for (const v of [PT.v0 + 0.12, PT.v1]) addBeam(g, qd, [PT.u0 - 0.2, topY + 0.02, v], [PT.u1 + 0.2, topY + 0.02, v], 0.10, 0.14, { tile: 1.6, name: 'gh-portal-beam' });
    // 주출입문 — 청색 유리 슬라이딩 도어 (SW 박공 v=A.v0 중앙)
    const du = (PT.u0 + PT.u1) / 2;
    addBox(g, M.glassBlue, 2.7, 2.55, 0.08, du, floorY + 1.31, A.v0 - 0.05, { name: `gh${gi}-door` });
    addBox(g, qd, 2.95, 0.12, 0.16, du, floorY + 2.65, A.v0 - 0.07, { tile: 1.4, name: 'gh-door-head' });
    for (const sgn of [-1, 1]) addBox(g, qd, 0.12, 2.7, 0.16, du + sgn * 1.42, floorY + 1.34, A.v0 - 0.07, { tile: 1.4, name: 'gh-door-jamb' });
    addBox(g, qd, 0.06, 2.55, 0.12, du, floorY + 1.31, A.v0 - 0.09, { tile: 1.4, name: 'gh-door-mullion' });
    // 북동 박공 서비스 출입문 (v=A.v1 · 용마루 u=cA)
    addBox(g, M.glassBlue, 1.7, 2.3, 0.08, cA, floorY + 1.19, A.v1 + 0.05, { name: `gh${gi}-door-ne` });
    addBox(g, qd, 1.9, 0.10, 0.14, cA, floorY + 2.40, A.v1 + 0.06, { tile: 1.4, name: 'gh-door-ne-head' });
    for (const sgn of [-1, 1]) addBox(g, qd, 0.10, 2.35, 0.14, cA + sgn * 0.9, floorY + 1.22, A.v1 + 0.06, { tile: 1.4, name: 'gh-door-ne-jamb' });
  }

  // 6) 내부 — 중앙 석재 수로(작은 물길) · 식재 베드 3열 · 야자/관엽 · 화강암 벤치
  {
    const rillU = cA;                                 // 아트리움 중앙(용마루 아래) 수로
    const rv0 = A.v0 + 1.6, rv1 = A.v1 - 1.4, rLen = rv1 - rv0, rMid = (rv0 + rv1) / 2;
    addBox(g, M.graniteDark, 1.24, 0.10, rLen + 0.5, rillU, floorY + 0.055, rMid, { tile: 1.6, name: 'gh-rill-edge' });
    addBox(g, M.poolWaterShallow, 0.94, 0.02, rLen, rillU, floorY + 0.115, rMid, { tile: 1.4, name: 'gh-rill-water' });
    // 수로 징검다리 화강암 판 4장
    for (let k = 0; k < 4; k++) addBox(g, M.granite, 1.5, 0.07, 0.62, rillU, floorY + 0.15, rv0 + 2.4 + k * 4.6, { tile: 1.4, name: 'gh-rill-step' });

    // 식재 베드 — 아트리움 좌·우 2열 + 동측 윙 1열
    const beds = [
      { u: (A.u0 + rillU) / 2 - 0.06, w: 1.62, v0: rv0, v1: rv1, mat: 'main' },
      { u: (A.u1 + rillU) / 2 + 0.06, w: 1.62, v0: rv0, v1: rv1, mat: 'main' },
      { u: (WG.u0 + WG.u1) / 2, w: 1.7, v0: WG.v0 + 1.0, v1: WG.v1 - 1.0, mat: 'wing' },
    ];
    const blobGeo = new THREE.IcosahedronGeometry(0.34, 1);
    const blobSets = { leafA: [], leafB: [], leafPine: [] };
    beds.forEach((b, bi) => {
      const len = b.v1 - b.v0, vc = (b.v0 + b.v1) / 2, top = floorY + 0.52;
      addBox(g, M.soil, b.w, 0.42, len, b.u, floorY + 0.27, vc, { tile: 1.6, name: 'gh-bed' });
      addBox(g, M.woodDark, b.w + 0.09, 0.10, len + 0.09, b.u, top, vc, { tile: 1.6, name: 'gh-bed-edge' });
      const n = Math.round(len / 1.05);
      for (let k = 0; k < n; k++) {
        const v = b.v0 + 0.7 + (k * (len - 1.4)) / Math.max(1, n - 1);
        const kind = (k + bi) % 5 === 2 ? 'leafPine' : ((k + bi) % 2 ? 'leafA' : 'leafB');
        const s = 0.72 + ((k * 7 + bi * 3) % 7) / 10;
        const u = b.u + (((k % 3) - 1) * 0.38);
        blobSets[kind].push({ u, v, y: top + 0.32 + (k % 2) * 0.14 + s * 0.16, s });
      }
      // 키 큰 관엽(야자) — 베드마다 1~2그루: 줄기 + 부채꼴 잎 7장
      const palms = bi < 2 ? [b.v0 + len * 0.27, b.v0 + len * 0.72] : [b.v0 + len * 0.34, b.v0 + len * 0.68];
      palms.forEach((pv, pi) => {
        const ph = (bi === 2 ? 2.2 : 3.0) + ((bi + pi) % 2) * 0.55;
        const pu = b.u + (pi ? 0.18 : -0.16);
        addCyl(g, M.trunk, 0.09, 0.13, ph, pu, top + ph / 2, pv, { radial: 6, tile: 1.2, name: 'gh-palm-trunk' });
        const cy = top + ph - 0.05;
        for (let f = 0; f < 7; f++) {
          const a = (f / 7) * Math.PI * 2 + pi * 0.7;
          const frond = addBox(g, f % 2 ? M.leafB : M.leafA, 0.22, 0.035, 1.30, pu + Math.sin(a) * 0.62, cy + 0.16, pv + Math.cos(a) * 0.62, { tile: 1.0, name: 'gh-palm-frond' });
          frond.rotation.y = a;
          frond.rotation.x = -0.40;
        }
      });
    });
    // 블롭 식재 InstancedMesh (leafA · leafB · leafPine)
    const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), pos = new THREE.Vector3();
    for (const [kind, list] of Object.entries(blobSets)) {
      if (!list.length) continue;
      const mat = kind === 'leafA' ? M.leafA : kind === 'leafB' ? M.leafB : M.leafPine;
      const inst = new THREE.InstancedMesh(blobGeo, mat, list.length);
      inst.name = `gh${gi}-plants-${kind}`;
      list.forEach((b, i) => {
        pos.set(b.u, b.y, b.v);
        mtx.compose(pos, q, new THREE.Vector3(b.s * 1.15, b.s * 1.0, b.s * 1.15));
        inst.setMatrixAt(i, mtx);
      });
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      g.add(inst);
    }
    // 화강암 벤치 2기 (수로 옆)
    addBox(g, M.graniteDark, 2.2, 0.44, 0.52, (A.u0 + rillU) / 2 - 0.06, floorY + 0.28, A.v0 + 2.2, { tile: 1.6, name: 'gh-bench' });
    addBox(g, M.graniteDark, 2.2, 0.44, 0.52, (A.u1 + rillU) / 2 + 0.06, floorY + 0.28, A.v1 - 2.0, { tile: 1.6, name: 'gh-bench' });
  }
  return g;
}

export function buildGreenhouses(L, M) {
  const grp = new THREE.Group();
  grp.name = 'building-greenhouses';
  grp.userData = { kind: 'building', buildingId: 'greenhouses' };
  L.greenhouses.forEach((gh, i) => grp.add(buildGreenhouse(gh, i, M)));
  return grp;
}
