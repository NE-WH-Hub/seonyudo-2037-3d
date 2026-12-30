// 선유도 v2 — 3단계: 녹색기둥의 정원 (32×30 m · rot −0.576 · 6×6 기둥 36개 · 높이 5.25 m)
// · 콘크리트 기둥 36개(지반 −0.5 매립 ~ 지반 +5.25) + 상부 격자 프레임 보 + 담쟁이·이끼 표현
// · 하부 수반 4기(수면) + 정원 플랜터 4기(토양·관목) + 화강암 석재 포장

import * as THREE from 'three';
import { makeRoot, addBox, addSlab, uvBoxGeometry } from './buildKit.js';

export function buildGreenPillarGarden(L, M) {
  const g = makeRoot(L.center, L.rot, 'building-greenPillarGarden');
  g.userData = { kind: 'building', buildingId: 'greenPillarGarden' };
  const S = L.size;
  const groundY = L.groundY;

  // 1) 화강암 석재 포장
  addBox(g, M.granite, S[0], 0.50, S[1], 0, L.pavingTopY - 0.25, 0, { tile: 2.4, name: 'gp-paving' });
  // 포장 격자 줄눈 (짙은 화강암 라인)
  for (let u = -12.5; u <= 12.5 + 1e-6; u += 5.0) {
    addBox(g, M.graniteDark, 0.16, 0.02, S[1] - 1.0, u, L.pavingTopY + 0.011, 0, { tile: 2.4 });
  }
  for (let v = -12.5; v <= 12.5 + 1e-6; v += 5.0) {
    addBox(g, M.graniteDark, S[0] - 1.0, 0.02, 0.16, 0, L.pavingTopY + 0.011, v, { tile: 2.4 });
  }

  // 2) 콘크리트 기둥 36개 (InstancedMesh)
  const colH = L.columns[0].topY - L.columns[0].baseY;   // ground−0.5 ~ ground+5.25 = 5.75
  const colGeo = uvBoxGeometry(L.columns[0].size, colH, L.columns[0].size, 1.9);
  const colInst = new THREE.InstancedMesh(colGeo, M.concreteWarm, L.columns.length);
  colInst.name = 'gp-columns-36';
  const mtx = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const scl = new THREE.Vector3(1, 1, 1);
  const pos = new THREE.Vector3();
  L.columns.forEach((c, i) => {
    pos.set(c.u, (c.baseY + c.topY) / 2, c.v);
    mtx.compose(pos, q, scl);
    colInst.setMatrixAt(i, mtx);
  });
  colInst.instanceMatrix.needsUpdate = true;
  colInst.frustumCulled = false;
  g.add(colInst);

  // 기둥 머리·베이스 캡 (얇은 콘크리트 띠)
  const capGeo = uvBoxGeometry(0.86, 0.16, 0.86, 1.9);
  const capInst = new THREE.InstancedMesh(capGeo, M.concreteDark, L.columns.length * 2);
  capInst.name = 'gp-column-caps';
  L.columns.forEach((c, i) => {
    pos.set(c.u, c.topY - 0.08, c.v); mtx.compose(pos, q, scl); capInst.setMatrixAt(i * 2, mtx);
    pos.set(c.u, c.groundY + 0.12, c.v); mtx.compose(pos, q, scl); capInst.setMatrixAt(i * 2 + 1, mtx);
  });
  capInst.instanceMatrix.needsUpdate = true;
  capInst.frustumCulled = false;
  g.add(capInst);

  // 3) 담쟁이 · 이끼 표현 — 기둥 면에 붙는 잎 카드 (InstancedMesh, 시드 결정적)
  const ivyGeo = new THREE.PlaneGeometry(1.15, 1.75);
  const ivyList = [];
  L.columns.forEach((c, i) => {
    const nSide = 1 + (i % 3);
    for (let k = 0; k < nSide; k++) {
      const side = (i + k) % 4;
      const ang = side * Math.PI / 2;
      const off = 0.37 * (side % 2 === 0 ? 1 : -1);
      const along = ((i * 7 + k * 13) % 7) / 7 - 0.5;   // −0.5..0.5
      const yFrac = 0.12 + ((i * 5 + k * 11) % 10) / 10 * 0.72;
      const lu = side < 2 ? along * 0.4 : off;
      const lv = side < 2 ? off : along * 0.4;
      ivyList.push({
        u: c.u + lu, v: c.v + lv,
        y: c.baseY + 0.5 + yFrac * (c.topY - c.baseY - 0.9),
        ry: ang + (side % 2 === 0 ? 0 : Math.PI), s: 0.75 + ((i * 3 + k) % 5) / 10,
      });
    }
  });
  const ivyInst = new THREE.InstancedMesh(ivyGeo, M.leafIvy, ivyList.length);
  ivyInst.name = 'gp-ivy-cards';
  ivyList.forEach((it, i) => {
    const qq = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, it.ry, 0));
    pos.set(it.u, it.y, it.v);
    mtx.compose(pos, qq, new THREE.Vector3(it.s, it.s, it.s));
    ivyInst.setMatrixAt(i, mtx);
  });
  ivyInst.instanceMatrix.needsUpdate = true;
  ivyInst.frustumCulled = false;
  g.add(ivyInst);

  // 4) 상부 격자 프레임 보 (기둥 상단 연결 — 6+6)
  //    배치선은 레이아웃의 frameBeamOffsets(기둥 줄 ±12.5 m) 를 그대로 쓴다 → 포장·기둥 그리드 안에 정확히 안착.
  const span = L.frameSpan;
  const bw = 0.52, bh = 0.6;
  const beamY = L.beamTopY - bh / 2;
  const beamOffsets = L.frameBeamOffsets || L.columns.filter((c) => c.row === 0).map((c) => c.v);
  for (let i = 0; i < beamOffsets.length; i++) {
    const v = beamOffsets[i];
    addBox(g, M.concrete, span, bh, bw, 0, beamY, v, { tile: 2.0, name: 'gp-frame-beam-u' });
  }
  for (let j = 0; j < beamOffsets.length; j++) {
    const u = beamOffsets[j];
    addBox(g, M.concrete, bw, bh, span, u, beamY, 0, { tile: 2.0, name: 'gp-frame-beam-v' });
  }
  // 상부 프레임 위 이끼·초화 스트립 (교차하는 보 일부)
  for (let i = 1; i < beamOffsets.length; i += 2) {
    const v = beamOffsets[i];
    addBox(g, M.leafIvy, span - 2.0, 0.12, bw + 0.08, 0, L.beamTopY + 0.06, v, { tile: 2.0, name: 'gp-frame-moss' });
  }

  // 5) 수반 4기 (수면 + 콘크리트 벽)
  for (const b of L.basins) {
    const s = b.size, t = 0.28;
    const h = b.wallTopY - b.baseY;
    const yc = (b.baseY + b.wallTopY) / 2;
    addBox(g, M.concreteDark, s, h, t, b.u, yc, b.v - s / 2 + t / 2, { tile: 2.0, name: 'gp-basin-wall' });
    addBox(g, M.concreteDark, s, h, t, b.u, yc, b.v + s / 2 - t / 2, { tile: 2.0, name: 'gp-basin-wall' });
    addBox(g, M.concreteDark, t, h, s - 2 * t, b.u - s / 2 + t / 2, yc, b.v, { tile: 2.0, name: 'gp-basin-wall' });
    addBox(g, M.concreteDark, t, h, s - 2 * t, b.u + s / 2 - t / 2, yc, b.v, { tile: 2.0, name: 'gp-basin-wall' });
    const water = new THREE.Mesh(new THREE.PlaneGeometry(s - 0.64, s - 0.64), M.poolWater);
    water.rotation.x = -Math.PI / 2;
    water.position.set(b.u, b.waterY, b.v);
    water.name = 'gp-basin-water';
    g.add(water);
  }

  // 6) 정원 플랜터 4기 (토양 + 관목 블롭)
  const blobGeo = new THREE.IcosahedronGeometry(0.62, 1);
  const blobList = [];
  for (const p of L.planters) {
    const s = p.size, t = 0.26;
    const h = p.wallTopY - p.baseY;
    const yc = (p.baseY + p.wallTopY) / 2;
    addBox(g, M.concreteDark, s, h, t, p.u, yc, p.v - s / 2 + t / 2, { tile: 2.0, name: 'gp-planter-wall' });
    addBox(g, M.concreteDark, s, h, t, p.u, yc, p.v + s / 2 - t / 2, { tile: 2.0, name: 'gp-planter-wall' });
    addBox(g, M.concreteDark, t, h, s - 2 * t, p.u - s / 2 + t / 2, yc, p.v, { tile: 2.0, name: 'gp-planter-wall' });
    addBox(g, M.concreteDark, t, h, s - 2 * t, p.u + s / 2 - t / 2, yc, p.v, { tile: 2.0, name: 'gp-planter-wall' });
    addBox(g, M.soil, s - 0.56, 0.18, s - 0.56, p.u, p.soilY - 0.09, p.v, { tile: 1.4, name: 'gp-planter-soil' });
    for (let k = 0; k < 4; k++) {
      const du = ((k % 2) - 0.5) * 1.35, dv = ((k >> 1) - 0.5) * 1.35;
      blobList.push({ u: p.u + du, v: p.v + dv, y: p.soilY + 0.36 + (k % 2) * 0.1, s: 0.7 + 0.18 * ((k + 1) % 3) });
    }
  }
  const blobInst = new THREE.InstancedMesh(blobGeo, M.leafA, blobList.length);
  blobInst.name = 'gp-planter-shrubs';
  blobList.forEach((b, i) => {
    pos.set(b.u, b.y, b.v);
    mtx.compose(pos, q, new THREE.Vector3(b.s, b.s * 0.9, b.s));
    blobInst.setMatrixAt(i, mtx);
  });
  blobInst.instanceMatrix.needsUpdate = true;
  blobInst.frustumCulled = false;
  g.add(blobInst);

  return g;
}
