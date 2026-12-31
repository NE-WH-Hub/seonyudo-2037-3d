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

// 유리 온실 1동 (size [u 9, v 24], eave 3.0 m, ridge 1.7 m)
function buildGreenhouse(L, gi, M) {
  const g = makeRoot(L.center, L.rot, `building-greenhouse-${gi}`);
  g.userData = { kind: 'building', buildingId: `greenhouse_${gi}` };
  const W = L.size[0], D = L.size[1];
  const halfU = W / 2, halfV = D / 2;
  const floorY = L.floorY, eaveY = L.eaveY, ridgeY = L.ridgeY;
  const wallH = eaveY - floorY;
  const rise = ridgeY - eaveY;

  // 1) 기초 슬래브(매립) + 바닥
  addBox(g, M.concreteDark, W + 0.5, floorY - L.baseY, D + 0.5, 0, (L.baseY + floorY) / 2, 0, { tile: 2.4, name: 'gh-base' });
  addBox(g, M.granite, W, 0.06, D, 0, floorY + 0.03, 0, { tile: 2.0, name: 'gh-floor' });

  // 2) 철골 기둥 (InstancedMesh)
  const postH = eaveY - L.baseY;      // ground−0.5 ~ eave (지반 매립)
  const postGeo = uvBoxGeometry(0.13, postH, 0.13, 1.6);
  const postInst = new THREE.InstancedMesh(postGeo, M.steelWhite, L.posts.length);
  postInst.name = `gh${gi}-posts`;
  const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), pos = new THREE.Vector3();
  L.posts.forEach((p, i) => {
    pos.set(p.u, (p.baseY + p.topY) / 2, p.v);
    mtx.compose(pos, q, one);
    postInst.setMatrixAt(i, mtx);
  });
  postInst.instanceMatrix.needsUpdate = true;
  postInst.frustumCulled = false;
  g.add(postInst);

  // 3) 처마 도리 (장축 v 방향 보 3열) + 지붕 골조 (9 프레임)
  const nv = Math.round(D / 3.0);
  for (const u of [-halfU, 0, halfU]) {
    addBeam(g, M.steelWhite, [u, eaveY, -halfV], [u, eaveY, halfV], 0.14, 0.16, { tile: 1.6, name: 'gh-eave-purlin' });
  }
  addBeam(g, M.steelWhite, [0, ridgeY, -halfV], [0, ridgeY, halfV], 0.16, 0.2, { tile: 1.6, name: 'gh-ridge' });
  const slopeLen = Math.hypot(halfU, rise);
  const slopeAng = Math.atan2(rise, halfU);
  for (let i = 0; i <= nv; i++) {
    const v = -halfV + (D * i) / nv;
    addBeam(g, M.steelWhite, [-halfU, eaveY, v], [0, ridgeY, v], 0.10, 0.14, { tile: 1.6, name: 'gh-rafter' });
    addBeam(g, M.steelWhite, [halfU, eaveY, v], [0, ridgeY, v], 0.10, 0.14, { tile: 1.6, name: 'gh-rafter' });
    addBeam(g, M.steelWhite, [-halfU, eaveY, v], [halfU, eaveY, v], 0.10, 0.14, { tile: 1.6, name: 'gh-tie' });
  }

  // 4) 반투명 유리 — 지붕 2면 + 측벽 + 박공면
  for (const sgn of [-1, 1]) {
    const roofPanel = addBox(g, M.glassGreen, slopeLen, 0.04, D, sgn * halfU / 2, (eaveY + ridgeY) / 2, 0, { rz: -sgn * slopeAng, name: `gh${gi}-glass-roof` });
    roofPanel.renderOrder = 2;
    // 측벽 유리 (u = ±halfU)
    const side = addBox(g, M.glassGreen, 0.04, wallH, D, sgn * halfU, floorY + wallH / 2, 0, { name: `gh${gi}-glass-side` });
    side.renderOrder = 2;
    // 측벽 하단 콘크리트 커프 (0.55 m)
    addBox(g, M.concrete, 0.16, 0.55, D, sgn * halfU, floorY + 0.275, 0, { tile: 2.0, name: 'gh-curb' });
  }
  // 박공면 유리 (v = ±halfV): 사각 + 삼각
  for (const sv of [-1, 1]) {
    const rect = addBox(g, M.glassGreen, W, wallH, 0.04, 0, floorY + wallH / 2, sv * halfV, { name: `gh${gi}-glass-gable` });
    rect.renderOrder = 2;
    const triShape = new THREE.Shape();
    triShape.moveTo(-halfU, 0); triShape.lineTo(halfU, 0); triShape.lineTo(0, rise); triShape.lineTo(-halfU, 0);
    const triGeo = new THREE.ShapeGeometry(triShape);
    const tri = new THREE.Mesh(triGeo, M.glassGreen);
    tri.position.set(0, eaveY, sv * halfV);
    if (sv < 0) tri.rotation.y = Math.PI;
    tri.renderOrder = 2;
    tri.name = `gh${gi}-glass-gable-top`;
    g.add(tri);
    // 박공면 하단 커프
    addBox(g, M.concrete, W, 0.55, 0.16, 0, floorY + 0.275, sv * halfV, { tile: 2.0, name: 'gh-curb-end' });
  }
  // 5) 출입문 (남서 박공면 v = +halfV) — 청색 유리 슬라이딩 도어
  addBox(g, M.glassBlue, 1.9, 2.35, 0.08, 0, floorY + 1.20, halfV + 0.05, { name: `gh${gi}-door` });
  addBox(g, M.steelBlue, 2.1, 0.10, 0.14, 0, floorY + 2.42, halfV + 0.06, { tile: 1.4 });
  addBox(g, M.steelBlue, 0.10, 2.4, 0.14, -1.0, floorY + 1.22, halfV + 0.06, { tile: 1.4 });
  addBox(g, M.steelBlue, 0.10, 2.4, 0.14, 1.0, floorY + 1.22, halfV + 0.06, { tile: 1.4 });

  // 6) 내부 재배 베드 2열 + 식물 블롭
  const blobGeo = new THREE.IcosahedronGeometry(0.34, 1);
  const blobs = [];
  for (const u of [-2.2, 2.2]) {
    addBox(g, M.soil, 1.9, 0.42, D - 4.0, u, floorY + 0.27, 0, { tile: 1.6, name: 'gh-bed' });
    addBox(g, M.woodDark, 1.98, 0.10, D - 3.9, u, floorY + 0.50, 0, { tile: 1.6, name: 'gh-bed-edge' });
    for (let k = 0; k < 12; k++) {
      const v = -halfV + 2.2 + k * ((D - 4.4) / 11);
      blobs.push({ u: u + ((k % 3) - 1) * 0.45, v, y: floorY + 0.62 + (k % 2) * 0.12, s: 0.75 + ((k * 7) % 5) / 10 });
    }
  }
  const blobInst = new THREE.InstancedMesh(blobGeo, M.leafA, blobs.length);
  blobInst.name = `gh${gi}-plants`;
  blobs.forEach((b, i) => {
    pos.set(b.u, b.y, b.v);
    mtx.compose(pos, q, new THREE.Vector3(b.s, b.s * 0.85, b.s));
    blobInst.setMatrixAt(i, mtx);
  });
  blobInst.instanceMatrix.needsUpdate = true;
  blobInst.frustumCulled = false;
  g.add(blobInst);
  return g;
}

export function buildGreenhouses(L, M) {
  const grp = new THREE.Group();
  grp.name = 'building-greenhouses';
  grp.userData = { kind: 'building', buildingId: 'greenhouses' };
  L.greenhouses.forEach((gh, i) => grp.add(buildGreenhouse(gh, i, M)));
  return grp;
}
