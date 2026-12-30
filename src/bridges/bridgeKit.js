// 선유도 v2 — 2단계 교량 공통 메시 키트 (Three.js)
// · InstancedMesh 박스/원통 배치 · 상단 리본/슬래브 메시 · 난간(케이블·목재) 헬퍼
// · 모든 치수는 bridgeGeometry.js 계산값을 그대로 받아 그린다 (좌표 리터럴 없음).

import * as THREE from 'three';

const UNIT_BOX = new THREE.BoxGeometry(1, 1, 1);
const UNIT_CYL = new THREE.CylinderGeometry(1, 1, 1, 12);
// 공용 단위 지오메트리 — 편집 리빌드 시 dispose 하면 안 됨(다른 그룹이 계속 사용)
UNIT_BOX.userData.shared = true;
UNIT_CYL.userData.shared = true;
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _dir = new THREE.Vector3();

// ── 편집 리빌드용 해제 — 그룹이 소유한 지오메트리만 dispose (공용 단위 지오·공유 재질은 유지) ──
// · InstancedMesh.dispose() 로 인스턴스 버퍼 해제 · 매번 새로 만든 ribbon BufferGeometry 만 dispose
export function disposeBridgeGroup(root) {
  if (!root) return;
  root.traverse((o) => {
    if (!o.isMesh) return;
    if (typeof o.dispose === 'function' && o.isInstancedMesh) o.dispose();
    const g = o.geometry;
    if (g && !(g.userData && g.userData.shared)) g.dispose();
  });
  if (typeof root.clear === 'function') root.clear();
}

export function yawForDir(dir) {
  return Math.atan2(-dir[1], dir[0]);
}

export function createMaterials(lib) {
  // 3단계: PBR 재질 라이브러리(M)가 주입되면 CC0 텍스처 재질로 교체(형상·치수는 그대로)
  if (lib && lib.M) {
    const M = lib.M;
    const paint = (color) => new THREE.MeshStandardMaterial({
      color, roughness: 0.78, metalness: 0.0, side: THREE.DoubleSide,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    });
    return {
      concrete: M.concretePale, concreteDark: M.concreteDark, concreteCap: M.concretePale,
      whiteSteel: M.steelWhite, silver: M.steelSilver, steelGrey: M.steelDark,
      asphalt: M.asphalt, asphaltBus: M.asphaltBus, sidewalk: M.granite, shoulder: M.concreteDark,
      urethane: new THREE.MeshStandardMaterial({ color: '#c57d67', roughness: 0.92, metalness: 0.0, side: THREE.DoubleSide }),
      wood: M.woodDark, woodDark: M.woodDark, woodDeck: M.wood,
      paintWhite: paint('#f5f5f1'), paintBlue: paint('#1f5fbf'), paintYellow: paint('#e0b13a'), paintOrange: paint('#ef6a1e'),
      // v3.8 정문 출입구: 붉은/황토 보도블록 · 검은 철제 문
      brickPaving: M.brickPaving || new THREE.MeshStandardMaterial({ color: '#c9765a', roughness: 0.92, metalness: 0.0, side: THREE.DoubleSide }),
      ironBlack: new THREE.MeshStandardMaterial({ color: '#1d2024', roughness: 0.55, metalness: 0.45, side: THREE.DoubleSide }),
      pathPale: M.granite,
      darkRubber: new THREE.MeshStandardMaterial({ color: '#3d3f42', roughness: 0.95, metalness: 0.0, side: THREE.DoubleSide }),
    };
  }
  const std = (color, roughness = 0.86, metalness = 0.02, extra = {}) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness, side: THREE.DoubleSide, ...extra });
  return {
    concrete: std('#d9d7d0', 0.86, 0.02),
    concreteDark: std('#b9b7ae', 0.9, 0.02),
    concreteCap: std('#e6e4de', 0.82, 0.02),
    whiteSteel: std('#f2f5f8', 0.34, 0.42),
    silver: std('#e4ebf0', 0.42, 0.28),
    steelGrey: std('#8f99a3', 0.55, 0.45),
    asphalt: std('#4e535a', 0.95, 0.0),
    asphaltBus: std('#425a75', 0.95, 0.0),
    sidewalk: std('#d4cfc4', 0.92, 0.0),
    shoulder: std('#6a6e73', 0.95, 0.0),
    urethane: std('#c57d67', 0.92, 0.0),
    wood: std('#cbb590', 0.86, 0.0),
    woodDark: std('#8e7253', 0.88, 0.0),
    woodDeck: std('#d2bd98', 0.88, 0.0),
    paintWhite: std('#f5f5f1', 0.78, 0.0, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
    paintBlue: std('#1f5fbf', 0.78, 0.0, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
    paintYellow: std('#e0b13a', 0.8, 0.0, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
    paintOrange: std('#ef6a1e', 0.7, 0.0),
    brickPaving: std('#c9765a', 0.92, 0.0),
    ironBlack: std('#1d2024', 0.55, 0.45),
    pathPale: std('#d8d4c8', 0.95, 0.0, { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }),
    darkRubber: std('#3d3f42', 0.95, 0.0),
  };
}

// ── InstancedMesh 박스 배치 ──────────────────────────────────────────────────
export class BoxBatch {
  constructor() { this.items = []; }
  add(x, y, z, sx, sy, sz, ry = 0) {
    this.items.push([x, y, z, sx, sy, sz, ry]);
    return this;
  }
  // a→b 사이를 잇는 보 (x,z 2D, y 는 중심 높이)
  addBeam(a, b, y, width, height, yB = null) {
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const L = Math.hypot(dx, dz) || 1e-6;
    const ry = Math.atan2(-dz, dx);
    const yc = yB == null ? y : (y + yB) / 2;
    const tilt = yB == null ? 0 : Math.atan2(yB - y, L);
    if (yB == null) {
      return this.add((a[0] + b[0]) / 2, yc, (a[1] + b[1]) / 2, L, height, width, ry);
    }
    // 경사 보: 피치 회전을 포함한 쿼터니언 직접 기록
    this.items.push({ beam: true, a: [a[0], y, a[1]], b: [b[0], yB, b[1]], width, height });
    return this;
  }
  build(name, material) {
    const n = this.items.length;
    if (n === 0) return null;
    const inst = new THREE.InstancedMesh(UNIT_BOX, material, n);
    inst.name = name;
    for (let i = 0; i < n; i++) {
      const it = this.items[i];
      if (it.beam) {
        const [ax, ay, az] = it.a, [bx, by, bz] = it.b;
        _p.set((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2);
        _dir.set(bx - ax, by - ay, bz - az);
        const L = _dir.length() || 1e-6;
        _dir.divideScalar(L);
        _q.setFromUnitVectors(new THREE.Vector3(1, 0, 0), _dir);
        _s.set(L, it.height, it.width);
        _m.compose(_p, _q, _s);
      } else {
        const [x, y, z, sx, sy, sz, ry] = it;
        _p.set(x, y, z);
        _q.setFromAxisAngle(_up, ry);
        _s.set(sx, sy, sz);
        _m.compose(_p, _q, _s);
      }
      inst.setMatrixAt(i, _m);
    }
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    return inst;
  }
}

// ── InstancedMesh 원통(배관·기둥) 배치 ───────────────────────────────────────
export class CylBatch {
  constructor() { this.items = []; }
  addPipe(a, b, r) {
    this.items.push({ a, b, r });
    return this;
  }
  addColumn(x, z, baseY, topY, r) {
    return this.addPipe([x, baseY, z], [x, topY, z], r);
  }
  build(name, material) {
    const n = this.items.length;
    if (n === 0) return null;
    const inst = new THREE.InstancedMesh(UNIT_CYL, material, n);
    inst.name = name;
    for (let i = 0; i < n; i++) {
      const it = this.items[i];
      _dir.set(it.b[0] - it.a[0], it.b[1] - it.a[1], it.b[2] - it.a[2]);
      const L = _dir.length() || 1e-6;
      _dir.divideScalar(L);
      _p.set((it.a[0] + it.b[0]) / 2, (it.a[1] + it.b[1]) / 2, (it.a[2] + it.b[2]) / 2);
      _q.setFromUnitVectors(_up, _dir);
      _s.set(it.r, L, it.r);
      _m.compose(_p, _q, _s);
      inst.setMatrixAt(i, _m);
    }
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    return inst;
  }
}

// ── 상단 전용 스트립 (차선·노면 오버레이) ────────────────────────────────────
// edgeA = 낮은 lat(왼쪽), edgeB = 높은 lat(오른쪽). yA/yB: 숫자 또는 배열.
export function stripMesh(edgeA, edgeB, yA, yB, material, name) {
  const n = edgeA.length;
  const pos = new Float32Array(n * 2 * 3);
  const uvs = new Float32Array(n * 2 * 2);
  const idx = [];
  let cum = 0;
  for (let i = 0; i < n; i++) {
    const ya = Array.isArray(yA) ? yA[i] : yA;
    const yb = Array.isArray(yB) ? yB[i] : yB;
    if (i > 0) cum += Math.hypot(edgeA[i][0] - edgeA[i - 1][0], edgeA[i][1] - edgeA[i - 1][1]);
    const w = Math.hypot(edgeB[i][0] - edgeA[i][0], edgeB[i][1] - edgeA[i][1]);
    pos[(2 * i) * 3] = edgeA[i][0];
    pos[(2 * i) * 3 + 1] = ya;
    pos[(2 * i) * 3 + 2] = edgeA[i][1];
    pos[(2 * i + 1) * 3] = edgeB[i][0];
    pos[(2 * i + 1) * 3 + 1] = yb;
    pos[(2 * i + 1) * 3 + 2] = edgeB[i][1];
    uvs[(2 * i) * 2] = cum / 3.2; uvs[(2 * i) * 2 + 1] = 0;
    uvs[(2 * i + 1) * 2] = cum / 3.2; uvs[(2 * i + 1) * 2 + 1] = w / 3.2;
    if (i < n - 1) {
      const a = 2 * i, b = 2 * i + 1, c = 2 * (i + 1), d = 2 * (i + 1) + 1;
      idx.push(a, b, d, a, d, c);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, material);
  mesh.name = name || 'strip';
  return mesh;
}

// ── 두께 있는 슬래브 리본 ────────────────────────────────────────────────────
// edgeA(왼쪽) · edgeB(오른쪽) [x,z] 배열, yA/yB 상단(숫자/배열), thickness 숫자/배열
export function solidRibbonMesh(edgeA, edgeB, yA, yB, thickness, material, name) {
  const n = edgeA.length;
  const pos = [];
  const idx = [];
  const th = (i) => (Array.isArray(thickness) ? thickness[i] : thickness);
  const yaAt = (i) => (Array.isArray(yA) ? yA[i] : yA);
  const ybAt = (i) => (Array.isArray(yB) ? yB[i] : yB);
  // 정점: 0..n-1 A top, n..2n-1 B top, 2n..3n-1 A bottom, 3n..4n-1 B bottom
  for (let i = 0; i < n; i++) pos.push(edgeA[i][0], yaAt(i), edgeA[i][1]);
  for (let i = 0; i < n; i++) pos.push(edgeB[i][0], ybAt(i), edgeB[i][1]);
  for (let i = 0; i < n; i++) pos.push(edgeA[i][0], yaAt(i) - th(i), edgeA[i][1]);
  for (let i = 0; i < n; i++) pos.push(edgeB[i][0], ybAt(i) - th(i), edgeB[i][1]);
  const AT = (i) => i, BT = (i) => n + i, AB = (i) => 2 * n + i, BB = (i) => 3 * n + i;
  for (let i = 0; i < n - 1; i++) {
    // top (위를 향하는 CCW)
    idx.push(AT(i), BT(i), BT(i + 1), AT(i), BT(i + 1), AT(i + 1));
    // bottom
    idx.push(AB(i), BB(i + 1), BB(i), AB(i), AB(i + 1), BB(i + 1));
    // A side
    idx.push(AT(i), AT(i + 1), AB(i + 1), AT(i), AB(i + 1), AB(i));
    // B side
    idx.push(BT(i), BB(i), BB(i + 1), BT(i), BB(i + 1), BT(i + 1));
  }
  // end caps
  idx.push(AT(0), AB(0), BB(0), AT(0), BB(0), BT(0));
  idx.push(AT(n - 1), BT(n - 1), BB(n - 1), AT(n - 1), BB(n - 1), AB(n - 1));
  // UV — 상단 A/B 정점 기준 호장(3 m 타일) × 폭
  const uvs = new Array(4 * n * 2).fill(0);
  let cum = 0;
  for (let i = 0; i < n; i++) {
    if (i > 0) cum += Math.hypot(edgeA[i][0] - edgeA[i - 1][0], edgeA[i][1] - edgeA[i - 1][1]);
    const w = Math.hypot(edgeB[i][0] - edgeA[i][0], edgeB[i][1] - edgeA[i][1]);
    uvs[(i) * 2] = cum / 3.2; uvs[(i) * 2 + 1] = 0;
    uvs[(n + i) * 2] = cum / 3.2; uvs[(n + i) * 2 + 1] = w / 3.2;
    uvs[(2 * n + i) * 2] = cum / 3.2; uvs[(2 * n + i) * 2 + 1] = 0;
    uvs[(3 * n + i) * 2] = cum / 3.2; uvs[(3 * n + i) * 2 + 1] = w / 3.2;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, material);
  mesh.name = name || 'ribbon';
  return mesh;
}

// 중심선 + 반폭으로 리본을 만든다
export function centerRibbon(centerPts, halfWidth, yPts, thickness, material, name) {
  const n = centerPts.length;
  const edgeA = [], edgeB = [];
  for (let i = 0; i < n; i++) {
    const a = centerPts[Math.max(0, i - 1)], b = centerPts[Math.min(n - 1, i + 1)];
    let dx = b[0] - a[0], dz = b[1] - a[1];
    const L = Math.hypot(dx, dz) || 1;
    dx /= L; dz /= L;
    const rx = -dz, rz = dx; // right
    const hw = Array.isArray(halfWidth) ? halfWidth[i] : halfWidth;
    edgeA.push([centerPts[i][0] - rx * hw, centerPts[i][1] - rz * hw]);
    edgeB.push([centerPts[i][0] + rx * hw, centerPts[i][1] + rz * hw]);
  }
  return solidRibbonMesh(edgeA, edgeB, yPts, yPts, thickness, material, name);
}

// ── 난간 ─────────────────────────────────────────────────────────────────────
// 포인트 배열(이미 개구부를 뺀 연속 구간) + y 배열 → 기둥·상부레일·케이블을 박스 배치에 추가
export function addRailing(batch, pts, ys, opts = {}) {
  const {
    height = 1.12, postEvery = 2.6, postSize = 0.12,
    topRail = true, topSize = 0.08, cables = [0.36, 0.64, 0.92], cableSize = 0.03,
  } = opts;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1];
    const ya = ys[i], yb = ys[i + 1];
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const L = Math.hypot(dx, dz);
    if (L < 0.05) continue;
    const nPost = Math.max(1, Math.round(L / postEvery));
    for (let k = (i === 0 ? 0 : 1); k <= nPost; k++) {
      const f = k / nPost;
      const x = a[0] + dx * f, z = a[1] + dz * f;
      const y = ya + (yb - ya) * f;
      batch.add(x, y + height / 2, z, postSize, height, postSize, 0);
    }
    if (topRail) batch.addBeam(a, b, ya + height, topSize, topSize, yb + height);
    for (const c of cables) batch.addBeam(a, b, ya + height * c, cableSize, cableSize, yb + height * c);
  }
}

export function addTimberRailing(batch, pts, ys, opts = {}) {
  const { height = 1.08, postEvery = 2.4, postSize = 0.16, rails = [0.42, 0.78, 1.06], railSize = 0.09 } = opts;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1];
    const ya = ys[i], yb = ys[i + 1];
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const L = Math.hypot(dx, dz);
    if (L < 0.05) continue;
    const nPost = Math.max(1, Math.round(L / postEvery));
    for (let k = (i === 0 ? 0 : 1); k <= nPost; k++) {
      const f = k / nPost;
      batch.add(a[0] + dx * f, ya + (yb - ya) * f + height / 2, a[1] + dz * f, postSize, height, postSize, 0);
    }
    for (const c of rails) batch.addBeam(a, b, ya + height * c, railSize, railSize, yb + height * c);
  }
}

// ── π형 횡단면 거더 (상부 슬래브 4.3 m × 0.16 · 웹 0.16×2 · 하단 플랜지 0.41 · 횡리브 1.225 m) ──
// pts: 중심선 [x,z] 배열, ys: 보행면 상단 y 배열(또는 숫자)
// railBatch: 난간 박스 배치, ribBatch: 횡리브 박스 배치 (둘 다 BoxBatch)
export function addPiGirder({
  group, name = 'pi-girder', pts, ys, width = 4.3, walkWidth = 3.0,
  slabT = 0.16, webT = 0.16, inner = 2.16, flangeW = 0.41, webD = 0.52, ribSpacing = 1.225,
  concreteMat, surfaceMat, surfaceOffset = 0.018, ribBatch, railBatch, railOpts = null, railInset = 0.0,
}) {
  const n = pts.length;
  const yAt = (i) => (Array.isArray(ys) ? ys[i] : ys);
  const dirs = [];
  const rights = [];
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
    let dx = b[0] - a[0], dz = b[1] - a[1];
    const L = Math.hypot(dx, dz) || 1;
    dx /= L; dz /= L;
    dirs.push([dx, dz]);
    rights.push([-dz, dx]);
  }
  const offsetLine = (lat) => {
    const out = [];
    for (let i = 0; i < n; i++) {
      out.push([pts[i][0] + rights[i][0] * lat, pts[i][1] + rights[i][1] * lat]);
    }
    return out;
  };
  const ysArr = pts.map((_, i) => yAt(i));
  // 1) 상부 슬래브
  const slab = centerRibbon(pts, width / 2, ysArr, slabT, concreteMat, `${name}-slab`);
  group.add(slab);
  // 2) 양측 웹 + 하단 플랜지
  const wLat = inner / 2 + webT / 2;
  for (const sgn of [-1, 1]) {
    const c = offsetLine(sgn * wLat);
    const yWeb = ysArr.map((y) => y - slabT);
    group.add(centerRibbon(c, webT / 2, yWeb, webD, concreteMat, `${name}-web-${sgn}`));
    const yFl = ysArr.map((y) => y - slabT - webD);
    group.add(centerRibbon(c, flangeW / 2, yFl, 0.08, concreteMat, `${name}-flange-${sgn}`));
  }
  // 3) 횡리브 (호장 기준 ribSpacing 간격)
  if (ribBatch) {
    let cum = 0;
    let next = ribSpacing * 0.5;
    for (let i = 0; i < n - 1; i++) {
      const dx = pts[i + 1][0] - pts[i][0], dz = pts[i + 1][1] - pts[i][1];
      const segL = Math.hypot(dx, dz) || 1e-9;
      while (next <= cum + segL + 1e-9) {
        const f = (next - cum) / segL;
        const cx = pts[i][0] + dx * f, cz = pts[i][1] + dz * f;
        const cy = yAt(i) + (yAt(i + 1) - yAt(i)) * f - slabT - 0.07;
        const dir = [dx / segL, dz / segL];
        const right = [-dir[1], dir[0]];
        ribBatch.add(cx, cy, cz, width - 0.24, 0.14, 0.09, yawForDir(right));
        next += ribSpacing;
      }
      cum += segL;
    }
  }
  // 4) 보행면 (우레탄 등)
  if (surfaceMat) {
    group.add(centerRibbon(pts, walkWidth / 2, ysArr.map((y) => y + surfaceOffset), 0.02, surfaceMat, `${name}-surface`));
  }
  // 5) 양측 난간
  if (railBatch) {
    for (const sgn of [-1, 1]) {
      const lat = sgn * (walkWidth / 2 - railInset);
      const line = offsetLine(lat);
      addRailing(railBatch, line, ysArr, railOpts || {});
    }
  }
  return group;
}

// 폴리라인 구간을 station 간격으로 잘라 포인트 배열 생성 (데크 가장자리용)
export function sampleDeckEdge(deck, lat, sA, sB) {
  const pts = [];
  const a = Math.min(sA, sB), b = Math.max(sA, sB);
  // relStation → abs
  const absA = deck.refS + a, absB = deck.refS + b;
  pts.push(deck.at(a, lat));
  for (let i = 0; i < deck.pts.length; i++) {
    const cs = deck.cum[i];
    if (cs > absA + 1e-6 && cs < absB - 1e-6) {
      // 이 정점의 lat 오프셋 위치 (인접 방향 평균)
      const dir = deck.dirAt(deck.absToStation(cs));
      const rx = -dir[1], rz = dir[0];
      pts.push([deck.pts[i][0] + rx * lat, deck.pts[i][1] + rz * lat]);
    }
  }
  pts.push(deck.at(b, lat));
  return pts;
}

// 데크 난간을 개구부(상대 station 구간)를 빼고 배치
export function addDeckRailing(batch, deck, lat, y, gaps, opts = {}) {
  const sMin = deck.absToStation(0), sMax = deck.absToStation(deck.length);
  const sorted = (gaps || []).slice().sort((p, q) => p[0] - q[0]);
  let cur = sMin;
  const ranges = [];
  for (const [g0, g1] of sorted) {
    if (g0 > cur + 0.05) ranges.push([cur, Math.min(g0, sMax)]);
    cur = Math.max(cur, g1);
  }
  if (cur < sMax - 0.05) ranges.push([cur, sMax]);
  for (const [a, b] of ranges) {
    const pts = sampleDeckEdge(deck, lat, a, b);
    const ys = pts.map(() => y);
    addRailing(batch, pts, ys, opts);
  }
}
