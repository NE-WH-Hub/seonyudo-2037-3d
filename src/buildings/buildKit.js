// 선유도 v2 — 3단계 건물 공통 빌드 키트 (Three.js)
// · 건물 로컬 좌표계: (u, y, v) — Group.rotation.y = rot, Group.position = (cx, 0, cz)
//   → world x = cx + u·cos(rot) + v·sin(rot), z = cz − u·sin(rot) + v·cos(rot) (anchors 규약과 동일)
// · 지오메트리 UV 는 월드 미터 기준(tile m 당 1회 반복) → PBR 텍스처가 늘려지지 않는다.

import * as THREE from 'three';

const _v = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _xAxis = new THREE.Vector3(1, 0, 0);

// 면별 평면 투영 UV (월드 미터 / tile)
export function uvBoxGeometry(w, h, d, tile) {
  const t = tile || 1;
  const g = new THREE.BoxGeometry(w, h, d);
  const pos = g.attributes.position, nor = g.attributes.normal, uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    const nx = Math.abs(nor.getX(i)), ny = Math.abs(nor.getY(i)), nz = Math.abs(nor.getZ(i));
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    let u, v;
    if (ny >= nx && ny >= nz) { u = x; v = z; }
    else if (nx >= nz) { u = z; v = y; }
    else { u = x; v = y; }
    uv.setXY(i, u / t, v / t);
  }
  uv.needsUpdate = true;
  return g;
}

export function uvPlaneGeometry(w, h, tile) {
  const t = tile || 1;
  const g = new THREE.PlaneGeometry(w, h);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * w) / t, (uv.getY(i) * h) / t);
  uv.needsUpdate = true;
  return g;
}

export function uvCylGeometry(rTop, rBot, h, radial, tile) {
  const t = tile || 1;
  const g = new THREE.CylinderGeometry(rTop, rBot, h, radial || 12, 1, false);
  const uv = g.attributes.uv;
  const circ = Math.PI * (rTop + rBot);
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * circ) / t, (uv.getY(i) * h) / t);
  uv.needsUpdate = true;
  return g;
}

export function makeRoot(center, rot, name) {
  const g = new THREE.Group();
  g.position.set(center[0], 0, center[1]);
  g.rotation.y = rot || 0;
  g.name = name || 'building';
  g.userData = { center: center.slice(), rot: rot || 0 };
  return g;
}

export function addBox(parent, mat, w, h, d, u, y, v, opts) {
  const o = opts || {};
  const m = new THREE.Mesh(uvBoxGeometry(w, h, d, o.tile || 2.5), mat);
  m.position.set(u, y, v);
  if (o.rx) m.rotation.x = o.rx;
  if (o.ry) m.rotation.y = o.ry;
  if (o.rz) m.rotation.z = o.rz;
  m.name = o.name || 'box';
  m.castShadow = false; m.receiveShadow = false;
  parent.add(m);
  return m;
}

export function addCyl(parent, mat, rTop, rBot, h, u, y, v, opts) {
  const o = opts || {};
  const m = new THREE.Mesh(uvCylGeometry(rTop, rBot, h, o.radial || 14, o.tile || 2.0), mat);
  m.position.set(u, y, v);
  if (o.rx) m.rotation.x = o.rx;
  if (o.ry) m.rotation.y = o.ry;
  if (o.rz) m.rotation.z = o.rz;
  m.name = o.name || 'cyl';
  parent.add(m);
  return m;
}

// a → b (로컬 [u,y,v]) 를 잇는 보. 단면 w(폭) × h(높이)
export function addBeam(parent, mat, a, b, w, h, opts) {
  const o = opts || {};
  const au = new THREE.Vector3(a[0], a[1], a[2]);
  const bu = new THREE.Vector3(b[0], b[1], b[2]);
  const dir = bu.clone().sub(au);
  const L = dir.length() || 0.001;
  const g = uvBoxGeometry(L, h, w, o.tile || 2.0);
  const m = new THREE.Mesh(g, mat);
  m.position.copy(au).add(bu).multiplyScalar(0.5);
  dir.divideScalar(L);
  _q.setFromUnitVectors(_xAxis, dir);
  m.quaternion.copy(_q);
  m.name = o.name || 'beam';
  parent.add(m);
  return m;
}

// 회전 사각형 슬래브 (평면, y 상단) — UV 월드 미터 / tile
export function addSlab(parent, mat, w, d, thickness, u, topY, v, opts) {
  const o = opts || {};
  return addBox(parent, mat, w, thickness, d, u, topY - thickness / 2, v, Object.assign({ tile: 3.0, name: 'slab' }, o));
}

export function addPlaneXZ(parent, mat, w, d, u, y, v, opts) {
  const o = opts || {};
  const m = new THREE.Mesh(uvPlaneGeometry(w, d, o.tile || 3.0), mat);
  m.rotation.x = -Math.PI / 2;
  if (o.ry) m.rotation.z = o.ry;
  m.position.set(u, y, v);
  m.name = o.name || 'plane';
  parent.add(m);
  return m;
}

// 원기둥/원통 수직 (중심 y = yCenter)
export function addColumn(parent, mat, r, baseY, topY, u, v, opts) {
  const o = opts || {};
  const h = topY - baseY;
  return addCyl(parent, mat, o.rTop == null ? r : o.rTop, r, h, u, baseY + h / 2, v, Object.assign({ tile: 2.0, name: 'column' }, o));
}

// 위도 w×d 사각형의 테두리 4면 (두께 t, 높이 h, 밑변 yBase, 윗변 yTop) — 벽/난간/파라펫
export function addRingWall(parent, mat, w, d, t, yBase, yTop, u, v, opts) {
  const h = yTop - yBase;
  const yc = (yBase + yTop) / 2;
  const o = opts || {};
  addBox(parent, mat, w, h, t, u, yc, v - d / 2 + t / 2, o);
  addBox(parent, mat, w, h, t, u, yc, v + d / 2 - t / 2, o);
  addBox(parent, mat, t, h, d - 2 * t, u - w / 2 + t / 2, yc, v, o);
  addBox(parent, mat, t, h, d - 2 * t, u + w / 2 - t / 2, yc, v, o);
}

// 위도 w×d 사각형 띠(창/파사드) — 4면 중 지정 면만. face: '+u' | '-u' | '+v' | '-v'
export function addFacadeBand(parent, mat, face, length, height, yc, offset, opts) {
  const o = opts || {};
  const t = o.thickness == null ? 0.08 : o.thickness;
  if (face === '+v') return addBox(parent, mat, length, height, t, o.u || 0, yc, offset, Object.assign({ tile: 4.0 }, o));
  if (face === '-v') return addBox(parent, mat, length, height, t, o.u || 0, yc, offset, Object.assign({ tile: 4.0 }, o));
  if (face === '+u') return addBox(parent, mat, t, height, length, offset, yc, o.v || 0, Object.assign({ tile: 4.0 }, o));
  return addBox(parent, mat, t, height, length, offset, yc, o.v || 0, Object.assign({ tile: 4.0 }, o));
}

// ── 정적 메시 일괄 병합 (드로우콜 최적화) ──────────────────────────────────────
// 건물 그룹 안의 일반 Mesh 를 재질별로 하나의 BufferGeometry 로 합친다.
// InstancedMesh 는 그대로 유지(개별 재배치)하고, 그룹 좌표계 기준으로 다시 붙인다.
export function mergeStatic(root) {
  root.updateMatrixWorld(true);
  const invRoot = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const buckets = new Map();
  const keep = [];
  const _m4 = new THREE.Matrix4();
  const _nm = new THREE.Matrix3();
  const _v = new THREE.Vector3();
  const _n = new THREE.Vector3();
  root.traverse((o) => {
    if (o === root || !o.isMesh) return;
    if (o.isInstancedMesh) { keep.push(o); return; }
    const mat = o.material;
    if (!mat || Array.isArray(mat)) { keep.push(o); return; }
    const g = o.geometry;
    const p = g.attributes && g.attributes.position;
    if (!p) return;
    let b = buckets.get(mat.uuid);
    if (!b) { b = { material: mat, pos: [], nor: [], uv: [], idx: [], vcount: 0 }; buckets.set(mat.uuid, b); }
    _m4.multiplyMatrices(invRoot, o.matrixWorld);
    _nm.getNormalMatrix(_m4);
    const nrm = g.attributes.normal, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      _v.fromBufferAttribute(p, i).applyMatrix4(_m4);
      b.pos.push(_v.x, _v.y, _v.z);
      if (nrm) { _n.fromBufferAttribute(nrm, i).applyMatrix3(_nm).normalize(); b.nor.push(_n.x, _n.y, _n.z); }
      else b.nor.push(0, 1, 0);
      if (uv) b.uv.push(uv.getX(i), uv.getY(i));
      else b.uv.push(0, 0);
    }
    if (g.index) {
      for (let i = 0; i < g.index.count; i++) b.idx.push(g.index.getX(i) + b.vcount);
    } else {
      for (let i = 0; i < p.count; i++) b.idx.push(b.vcount + i);
    }
    b.vcount += p.count;
  });
  // InstancedMesh 는 루트 기준 상대 변환으로 재부착
  for (const k of keep) {
    const rel = new THREE.Matrix4().multiplyMatrices(invRoot, k.matrixWorld);
    rel.decompose(k.position, k.quaternion, k.scale);
  }
  root.clear();
  for (const k of keep) root.add(k);
  let mergedCount = 0;
  for (const b of buckets.values()) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(b.nor, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv, 2));
    geo.setIndex(b.idx);
    geo.computeBoundingSphere();
    geo.computeBoundingBox();
    const mesh = new THREE.Mesh(geo, b.material);
    mesh.name = `${root.name || 'group'}-merged-${mergedCount++}`;
    mesh.frustumCulled = true;
    root.add(mesh);
  }
  root.userData.mergedBuckets = mergedCount;
  return root;
}
