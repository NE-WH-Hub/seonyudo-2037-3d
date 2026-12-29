// 선유도 v2 — 3단계 조경 식생 (Three.js)
// · 교목 82그루(느티/단풍 블롭 · 소나무 3단 원뿔) · 강변 수양버들 10그루 · 호안 갈대 293클러스터
// · CC0 .glb 관목(shrub_a·shrub_b·fern)과 바위(rock) 인스턴싱 — 모든 뿌리 getGroundHeight 아래 착지

import * as THREE from 'three';

const _vmtx = new THREE.Matrix4();
const _vq = new THREE.Quaternion();
const _ve = new THREE.Euler();
const _vp = new THREE.Vector3();
const _vs = new THREE.Vector3();

function setInst(inst, i, x, y, z, sx, sy, sz, rx, ry, rz) {
  _ve.set(rx || 0, ry || 0, rz || 0);
  _vq.setFromEuler(_ve);
  _vp.set(x, y, z);
  _vs.set(sx, sy, sz);
  _vmtx.compose(_vp, _vq, _vs);
  inst.setMatrixAt(i, _vmtx);
}

export function buildTrees(L, M) {
  const grp = new THREE.Group();
  grp.name = 'veg-trees';
  const trees = L.trees;
  // 줄기 (아래→위 원통, 바닥 원점)
  const trunkGeo = new THREE.CylinderGeometry(0.62, 1.0, 1, 7, 1);
  trunkGeo.translate(0, 0.5, 0);
  const trunkInst = new THREE.InstancedMesh(trunkGeo, M.trunk, trees.length);
  trunkInst.name = 'tree-trunks';
  const blobGeo = new THREE.IcosahedronGeometry(1, 1);
  const coneGeo = new THREE.ConeGeometry(1, 1, 8, 1);
  coneGeo.translate(0, 0.5, 0);
  const blobsA = [], blobsB = [], cones = [];
  trees.forEach((t, i) => {
    const leanX = ((i * 37) % 11 - 5) * 0.012, leanZ = ((i * 53) % 13 - 6) * 0.012;
    setInst(trunkInst, i, t.x, t.baseY, t.z, t.trunkR, t.trunkH + 0.55, t.trunkR, leanX, t.rotY, leanZ);
    const topY = t.baseY + t.trunkH + 0.55;
    if (t.type === 'pine') {
      const layers = 3;
      for (let k = 0; k < layers; k++) {
        const f = k / (layers - 1);
        const rr = t.crownR * (1.0 - 0.42 * f);
        const hh = t.crownH * (0.52 - 0.1 * f);
        cones.push({ x: t.x, y: topY - 0.4 + f * t.crownH * 0.52, z: t.z, r: rr, h: hh, rot: t.rotY + k });
      }
    } else {
      const mat = (t.type === 'maple' || t.tint > 0.62) ? blobsB : blobsA;
      const baseCrown = { x: t.x, y: topY + t.crownH * 0.36, z: t.z, rx: t.crownR, ry: t.crownH * 0.52, rz: t.crownR * (0.92 + t.tint * 0.14), rot: t.rotY };
      mat.push(baseCrown);
      const nSub = 2 + (i % 2);
      for (let k = 0; k < nSub; k++) {
        const a = t.rotY + k * 2.1 + i * 0.7;
        const d = t.crownR * 0.48;
        mat.push({
          x: t.x + Math.cos(a) * d, y: topY + t.crownH * (0.26 + 0.12 * (k % 2)), z: t.z + Math.sin(a) * d,
          rx: t.crownR * 0.62, ry: t.crownH * 0.34, rz: t.crownR * 0.62, rot: a * 1.7,
        });
      }
    }
  });
  trunkInst.instanceMatrix.needsUpdate = true;
  trunkInst.frustumCulled = false;
  grp.add(trunkInst);
  const mkBlobs = (list, mat, name) => {
    if (!list.length) return;
    const inst = new THREE.InstancedMesh(blobGeo, mat, list.length);
    inst.name = name;
    list.forEach((b, i) => setInst(inst, i, b.x, b.y, b.z, b.rx, b.ry, b.rz, 0.2, b.rot, 0.15));
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    grp.add(inst);
  };
  mkBlobs(blobsA, M.leafA, 'tree-crowns-a');
  mkBlobs(blobsB, M.leafB, 'tree-crowns-b');
  if (cones.length) {
    const inst = new THREE.InstancedMesh(coneGeo, M.leafPine, cones.length);
    inst.name = 'tree-pine-cones';
    cones.forEach((b, i) => setInst(inst, i, b.x, b.y, b.z, b.r, b.h, b.r, 0, b.rot, 0));
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    grp.add(inst);
  }
  grp.userData = { trunkCount: trees.length, blobCount: blobsA.length + blobsB.length, coneCount: cones.length };
  return grp;
}

export function buildWillows(L, M) {
  const grp = new THREE.Group();
  grp.name = 'veg-willows';
  const ws = L.willows;
  const trunkGeo = new THREE.CylinderGeometry(0.62, 1.0, 1, 8, 1);
  trunkGeo.translate(0, 0.5, 0);
  const trunkInst = new THREE.InstancedMesh(trunkGeo, M.trunk, ws.length);
  trunkInst.name = 'willow-trunks';
  const crownGeo = new THREE.IcosahedronGeometry(1, 1);
  const crownInst = new THREE.InstancedMesh(crownGeo, M.leafWillow, ws.length * 2);
  crownInst.name = 'willow-crowns';
  // 처지는 가지 커튼 (세로 평면 스트립) — 둘레 8장 × 2링
  const strandGeo = new THREE.PlaneGeometry(0.9, 1, 1, 4);
  strandGeo.translate(0, -0.5, 0);   // 위쪽이 원점, 아래로 처짐
  const strands = [];
  ws.forEach((w, i) => {
    const topY = w.baseY + w.trunkH + 0.4;
    setInst(trunkInst, i, w.x, w.baseY, w.z, w.trunkR, w.trunkH + 0.5, w.trunkR, w.leanX, w.rotY, w.leanZ);
    setInst(crownInst, i * 2, w.x + w.leanX * 2, topY + 0.55, w.z + w.leanZ * 2, w.crownR, w.crownR * 0.52, w.crownR, 0, w.rotY, 0);
    setInst(crownInst, i * 2 + 1, w.x + w.leanX * 2, topY + 1.25, w.z + w.leanZ * 2, w.crownR * 0.68, w.crownR * 0.42, w.crownR * 0.68, 0, w.rotY + 1, 0);
    const cx = w.x + w.leanX * 2, cz = w.z + w.leanZ * 2;
    for (let ring = 0; ring < 2; ring++) {
      const rr = w.crownR * (ring === 0 ? 0.92 : 0.62);
      const n = ring === 0 ? 9 : 6;
      for (let k = 0; k < n; k++) {
        const a = (k / n) * Math.PI * 2 + ring * 0.35 + i;
        const sx = cx + Math.cos(a) * rr, sz = cz + Math.sin(a) * rr;
        strands.push({ x: sx, y: topY + 0.55 - ring * 0.2, z: sz, ry: -a + Math.PI / 2, h: w.droop * (0.95 + 0.35 * ((k + ring) % 3) / 2), w: 1.15 });
      }
    }
  });
  trunkInst.instanceMatrix.needsUpdate = true;
  crownInst.instanceMatrix.needsUpdate = true;
  trunkInst.frustumCulled = false; crownInst.frustumCulled = false;
  grp.add(trunkInst, crownInst);
  const strandInst = new THREE.InstancedMesh(strandGeo, M.leafWillow, strands.length);
  strandInst.name = 'willow-droop-strands';
  strands.forEach((s, i) => setInst(strandInst, i, s.x, s.y, s.z, s.w, s.h, 1, 0, s.ry, 0));
  strandInst.instanceMatrix.needsUpdate = true;
  strandInst.frustumCulled = false;
  grp.add(strandInst);
  grp.userData = { willowCount: ws.length, strandCount: strands.length };
  return grp;
}

export function buildReeds(L, M) {
  const grp = new THREE.Group();
  grp.name = 'veg-reeds';
  const reeds = L.reeds;
  const bladeGeo = new THREE.ConeGeometry(0.045, 1, 4, 1, true);
  bladeGeo.translate(0, 0.5, 0);
  const blades = [];
  reeds.forEach((r, i) => {
    for (let k = 0; k < r.blades; k++) {
      const a = (k / r.blades) * Math.PI * 2 + r.rotY;
      const rad = r.radius * (0.25 + 0.75 * ((k * 37) % 10) / 10);
      blades.push({
        x: r.x + Math.cos(a) * rad, z: r.z + Math.sin(a) * rad,
        y: r.baseY, h: r.height * (0.72 + 0.5 * (((k * 13 + i) % 7) / 7)),
        rz: Math.cos(a) * 0.12, rx: Math.sin(a) * 0.12, ry: r.rotY,
      });
    }
  });
  const inst = new THREE.InstancedMesh(bladeGeo, M.leafReed, blades.length);
  inst.name = 'reed-blades';
  blades.forEach((b, i) => setInst(inst, i, b.x, b.y, b.z, 1.5, b.h, 1.5, b.rx, b.ry, b.rz));
  inst.instanceMatrix.needsUpdate = true;
  inst.frustumCulled = false;
  grp.add(inst);
  // 갈대 이삭
  const plumeGeo = new THREE.ConeGeometry(0.075, 0.34, 5);
  const plumeInst = new THREE.InstancedMesh(plumeGeo, M.reedPlume, reeds.length);
  plumeInst.name = 'reed-plumes';
  reeds.forEach((r, i) => setInst(plumeInst, i, r.x, r.baseY + r.height + 0.1, r.z, 1, 1, 1, 0, r.rotY, 0));
  plumeInst.instanceMatrix.needsUpdate = true;
  plumeInst.frustumCulled = false;
  grp.add(plumeInst);
  grp.userData = { reedClusters: reeds.length, bladeCount: blades.length };
  return grp;
}

// CC0 .glb 관목·고사리 인스턴싱
export function buildShrubInstances(L, models, name) {
  const grp = new THREE.Group();
  grp.name = name || 'veg-shrubs';
  for (const key of ['shrub_a', 'shrub_b', 'fern']) {
    const model = models[key];
    const list = L.shrubs.filter((s) => s.model === key);
    if (!model || !list.length) continue;
    const inst = new THREE.InstancedMesh(model.geometry, model.material, list.length);
    inst.name = `glb-${key}-${list.length}`;
    inst.userData = { model: key, count: list.length };
    list.forEach((s, i) => setInst(inst, i, s.x, s.y, s.z, s.scale, s.scale, s.scale, 0, s.rotY, 0));
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    grp.add(inst);
  }
  return grp;
}

export function buildRockInstances(L, models) {
  const grp = new THREE.Group();
  grp.name = 'veg-rocks';
  const model = models.rock;
  if (!model || !L.rocks.length) return grp;
  const inst = new THREE.InstancedMesh(model.geometry, model.material, L.rocks.length);
  inst.name = `glb-rock-${L.rocks.length}`;
  L.rocks.forEach((r, i) => setInst(inst, i, r.x, r.y, r.z, r.scale, r.scale, r.scale, 0, r.rotY, 0));
  inst.instanceMatrix.needsUpdate = true;
  inst.frustumCulled = false;
  grp.add(inst);
  return grp;
}
