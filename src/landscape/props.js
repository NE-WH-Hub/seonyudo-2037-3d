// 선유도 v2 — 3단계 조경 소품 (Three.js)
// · CC0 .glb 벤치·야외 테이블·플랜터 박스 인스턴싱 · 가로등 16기 · 한글 안내판 7기
// · 전망대 데크 북쪽 절반 원형 수목 플랜터 3기 · 목재 퍼골라 3기

import * as THREE from 'three';
import { addBox, addBeam, addCyl, uvBoxGeometry, uvCylGeometry } from '../buildings/buildKit.js';

const _pmtx = new THREE.Matrix4();
const _pq = new THREE.Quaternion();
const _pe = new THREE.Euler();
const _pp = new THREE.Vector3();
const _ps = new THREE.Vector3();

function setInst(inst, i, x, y, z, sx, sy, sz, ry, rx, rz) {
  _pe.set(rx || 0, ry || 0, rz || 0);
  _pq.setFromEuler(_pe);
  _pp.set(x, y, z);
  _ps.set(sx, sy, sz);
  _pmtx.compose(_pp, _pq, _ps);
  inst.setMatrixAt(i, _pmtx);
}

export function signTexture(title, sub) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 168;
  const g = c.getContext('2d');
  g.fillStyle = '#24323a'; g.fillRect(0, 0, c.width, c.height);
  g.strokeStyle = '#b9a97c'; g.lineWidth = 5; g.strokeRect(7, 7, c.width - 14, c.height - 14);
  g.fillStyle = '#f3f0e8'; g.font = 'bold 58px "Noto Sans KR", "Malgun Gothic", sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(title, c.width / 2, 64);
  g.fillStyle = '#b9c7ce'; g.font = '26px "Noto Sans KR", "Malgun Gothic", sans-serif';
  g.fillText(sub, c.width / 2, 124);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export function buildBenchInstances(L, models) {
  const grp = new THREE.Group();
  grp.name = 'props-benches';
  const model = models.bench;
  if (!model) return grp;
  const list = L.props.benches;
  const sc = 1.55;
  const inst = new THREE.InstancedMesh(model.geometry, model.material, list.length);
  inst.name = `glb-bench-${list.length}`;
  list.forEach((b, i) => setInst(inst, i, b.x, b.y, b.z, sc, sc, sc, b.rotY));
  inst.instanceMatrix.needsUpdate = true;
  inst.frustumCulled = false;
  grp.add(inst);
  grp.userData = { count: list.length };
  return grp;
}

export function buildPicnicInstances(L, models) {
  const grp = new THREE.Group();
  grp.name = 'props-picnicSets';
  const model = models.picnic_set;
  if (!model) return grp;
  const list = L.props.picnicSets;
  const sc = 1.35;
  const inst = new THREE.InstancedMesh(model.geometry, model.material, list.length);
  inst.name = `glb-picnic-${list.length}`;
  list.forEach((b, i) => setInst(inst, i, b.x, b.y, b.z, sc, sc, sc, b.rotY));
  inst.instanceMatrix.needsUpdate = true;
  inst.frustumCulled = false;
  grp.add(inst);
  return grp;
}

export function buildPlanterBoxInstances(L, models, M) {
  const grp = new THREE.Group();
  grp.name = 'props-planterBoxes';
  const model = models.planter;
  const list = L.props.planterBoxes;
  if (!model) return grp;
  const inst = new THREE.InstancedMesh(model.geometry, model.material, list.length);
  inst.name = `glb-planter-${list.length}`;
  list.forEach((b, i) => setInst(inst, i, b.x, b.y, b.z, b.scale, b.scale, b.scale, b.rotY));
  inst.instanceMatrix.needsUpdate = true;
  inst.frustumCulled = false;
  grp.add(inst);
  // 플랜터 박스 안 소토 + 관목 블롭
  const soilGeo = new THREE.BoxGeometry(1.28, 0.12, 0.5);
  const soilInst = new THREE.InstancedMesh(soilGeo, M.soil, list.length);
  soilInst.name = 'planter-soil';
  const blobGeo = new THREE.IcosahedronGeometry(0.26, 1);
  const blobInst = new THREE.InstancedMesh(blobGeo, M.leafA, list.length * 3);
  blobInst.name = 'planter-shrubs';
  list.forEach((b, i) => {
    setInst(soilInst, i, b.x, b.y + 0.56, b.z, 1, 1, 1, b.rotY);
    const c = Math.cos(b.rotY), sn = Math.sin(b.rotY);
    for (let k = 0; k < 3; k++) {
      const lu = (k - 1) * 0.42, lv = (k % 2 ? 0.06 : -0.06);
      const s = 0.85 + 0.25 * ((k + i) % 3);
      setInst(blobInst, i * 3 + k, b.x + lu * c + lv * sn, b.y + 0.82, b.z - lu * sn + lv * c, s, s, s, k * 1.3);
    }
  });
  soilInst.instanceMatrix.needsUpdate = true;
  blobInst.instanceMatrix.needsUpdate = true;
  soilInst.frustumCulled = false; blobInst.frustumCulled = false;
  grp.add(soilInst, blobInst);
  return grp;
}

export function buildLamps(L, M) {
  const grp = new THREE.Group();
  grp.name = 'props-lamps';
  const list = L.props.lamps;
  const H = 3.6;
  const baseGeo = uvCylGeometry(0.17, 0.22, 0.34, 10, 1.2);
  const poleGeo = uvCylGeometry(0.055, 0.075, H, 8, 1.2);
  const armGeo = new THREE.BoxGeometry(0.66, 0.07, 0.07);
  const headGeo = new THREE.BoxGeometry(0.36, 0.42, 0.36);
  const capGeo = new THREE.BoxGeometry(0.46, 0.07, 0.46);
  const baseInst = new THREE.InstancedMesh(baseGeo, M.steelDark, list.length);
  const poleInst = new THREE.InstancedMesh(poleGeo, M.steelDark, list.length);
  const armInst = new THREE.InstancedMesh(armGeo, M.steelDark, list.length);
  const headInst = new THREE.InstancedMesh(headGeo, M.lampGlow, list.length);
  const capInst = new THREE.InstancedMesh(capGeo, M.steelDark, list.length);
  [baseInst, poleInst, armInst, headInst, capInst].forEach((m, i) => { m.name = `lamp-part-${i}`; m.frustumCulled = false; });
  list.forEach((l, i) => {
    const ry = (i * 1.13) % (Math.PI * 2);
    setInst(baseInst, i, l.x, l.y + 0.17, l.z, 1, 1, 1, ry);
    setInst(poleInst, i, l.x, l.y + 0.34 + H / 2 - 0.1, l.z, 1, 1, 1, ry);
    const ax = Math.cos(ry) * 0.3, az = -Math.sin(ry) * 0.3;
    setInst(armInst, i, l.x + ax, l.y + H + 0.22, l.z + az, 1, 1, 1, ry);
    setInst(headInst, i, l.x + ax * 1.95, l.y + H + 0.02, l.z + az * 1.95, 1, 1, 1, ry);
    setInst(capInst, i, l.x + ax * 1.95, l.y + H + 0.27, l.z + az * 1.95, 1, 1, 1, ry);
  });
  [baseInst, poleInst, armInst, headInst, capInst].forEach((m) => { m.instanceMatrix.needsUpdate = true; grp.add(m); });
  grp.userData = { count: list.length };
  return grp;
}

export function buildSigns(L, M) {
  const grp = new THREE.Group();
  grp.name = 'props-signs';
  for (const s of L.props.signs) {
    const g = new THREE.Group();
    g.position.set(s.x, s.y, s.z);
    g.rotation.y = s.rotY;
    g.userData = { kind: 'sign', name: s.id };
    // 기둥 2개 (지반 매립 0.25)
    addBox(g, M.signPost, 0.09, 1.85, 0.09, -0.85, 0.625, 0, { tile: 1.2, name: 'sign-post' });
    addBox(g, M.signPost, 0.09, 1.85, 0.09, 0.85, 0.625, 0, { tile: 1.2, name: 'sign-post' });
    const mat = new THREE.MeshStandardMaterial({ map: signTexture(s.title, s.sub), roughness: 0.62, metalness: 0.08 });
    const board = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.78, 0.07), mat);
    board.position.set(0, 1.62, 0.05);
    board.rotation.x = -0.14;
    board.name = 'sign-board';
    g.add(board);
    grp.add(g);
  }
  return grp;
}

export function buildObsPlanters(L, M) {
  const grp = new THREE.Group();
  grp.name = 'props-obsPlanters';
  const rimMat = M.concretePale;
  for (const p of L.props.obsPlanters) {
    const g = new THREE.Group();
    g.position.set(p.x, 0, p.z);
    g.userData = { kind: 'obsPlanter', id: p.id };
    const y0 = p.deckY;          // 데크 상면에 정확히 착지
    const r = p.radius, h = p.rimH;
    const wall = new THREE.Mesh(uvCylGeometry(r, r, h, 28, 1.8), rimMat);
    wall.position.y = y0 + h / 2;
    wall.name = 'obs-planter-wall';
    g.add(wall);
    const rim = new THREE.Mesh(new THREE.RingGeometry(r - 0.24, r, 32), M.concreteDark);
    rim.rotation.x = -Math.PI / 2;
    rim.position.y = y0 + h + 0.005;
    g.add(rim);
    const soil = new THREE.Mesh(new THREE.CircleGeometry(r - 0.22, 28), M.soil);
    soil.rotation.x = -Math.PI / 2;
    soil.position.y = y0 + h - 0.08;
    soil.name = 'obs-planter-soil';
    g.add(soil);
    // 소형 교목 1주 + 관목 블롭
    const trunkH = 2.5;
    const trunk = new THREE.Mesh(uvCylGeometry(0.09, 0.13, trunkH, 8, 1.4), M.trunk);
    trunk.position.set(0, y0 + h - 0.08 + trunkH / 2, 0);
    g.add(trunk);
    const blobGeo = new THREE.IcosahedronGeometry(1, 1);
    const crownDefs = [[0, 1.35, 1.15, 1.0], [0.75, 0.95, 0.85, 0.85], [-0.7, 1.0, 0.8, 0.8], [0.1, 0.9, -0.8, 0.75]];
    crownDefs.forEach((c, i) => {
      const b = new THREE.Mesh(blobGeo, i % 2 ? M.leafB : M.leafA);
      b.position.set(c[0], y0 + h + trunkH + c[1], c[2]);
      b.scale.set(c[3], c[3] * 0.82, c[3]);
      b.rotation.y = i * 1.3;
      g.add(b);
    });
    const lowBlob = new THREE.Mesh(blobGeo, M.leafPine);
    lowBlob.position.set(0.9, y0 + h + 0.12, 0.85); lowBlob.scale.set(0.55, 0.42, 0.55);
    g.add(lowBlob);
    const lowBlob2 = new THREE.Mesh(blobGeo, M.leafPine);
    lowBlob2.position.set(-0.95, y0 + h + 0.12, 0.55); lowBlob2.scale.set(0.5, 0.4, 0.5);
    g.add(lowBlob2);
    grp.add(g);
  }
  return grp;
}

export function buildPergolas(L, M) {
  const grp = new THREE.Group();
  grp.name = 'props-pergolas';
  for (const p of L.props.pergolas) {
    const g = new THREE.Group();
    g.position.set(p.x, p.y, p.z);
    g.rotation.y = p.rotY;
    g.userData = { kind: 'pergola', id: p.id };
    const W = p.size[0], D = p.size[1], H = p.height;
    for (const su of [-1, 1]) {
      for (const sv of [-1, 1]) {
        addBox(g, M.woodDark, 0.17, H + 0.4, 0.17, su * (W / 2 - 0.3), (H + 0.4) / 2 - 0.4, sv * (D / 2 - 0.25), { tile: 1.5, name: 'pergola-post' });
      }
    }
    for (const sv of [-1, 1]) addBox(g, M.woodDark, W + 0.5, 0.2, 0.16, 0, H + 0.12, sv * (D / 2 - 0.25), { tile: 1.5, name: 'pergola-beam' });
    for (let k = 0; k <= 7; k++) {
      const u = -(W / 2 + 0.1) + (W + 0.2) * (k / 7);
      addBox(g, M.wood, 0.09, 0.1, D + 0.6, u, H + 0.28, 0, { tile: 1.5, name: 'pergola-slat' });
    }
    // 낮은 화단 벤치 (양쪽)
    addBox(g, M.graniteDark, W - 0.8, 0.42, 0.45, 0, 0.21, -D / 2 + 0.42, { tile: 1.8, name: 'pergola-bench' });
    addBox(g, M.wood, W - 0.9, 0.08, 0.5, 0, 0.46, -D / 2 + 0.42, { tile: 1.5, name: 'pergola-bench-top' });
    grp.add(g);
  }
  return grp;
}
