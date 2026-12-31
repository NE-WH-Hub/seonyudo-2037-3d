// 선유도 v2 — 3.5단계: 섬 전체 산책로망 (Three.js 빌더)
// · trailsLayout.js 의 순수 레이아웃(표본·상면·개구부)을 받아 리본 솔리드로 전개한다.
// · 상면은 횡단 최고 지반 + lift, 각 변 하부는 그 변 지반 − 0.35 → 부유 0 · 관통 0.
// · 계층별 포장: 중앙 주 산책로 = 화강암 판석 + 연석 / 외곽 수변 = 황토·마사토 + 연석 / 지선 = 마사토(시설 앞 판석)
// · 기존 포장(정문 도보·관리사무소 앞마당) 위는 개구부(gap)로 비워 두고, 접합부에는 화강암 패드를 깐다.
// · 모든 조각은 재질별로 mergeStatic 병합 → 드로우콜 증가 ~6.

import * as THREE from 'three';
import { mergeStatic } from '../buildings/buildKit.js';

const UV_TILE = 3.2;

// 감기 방향 보정: 첫 삼각형(상면)의 기하 법선이 -y 면 전체 인덱스를 뒤집는다 (뒷면 컬링·조명 오류 방지)
function fixWinding(geo) {
  const idx = geo.index;
  const pos = geo.attributes.position;
  if (!idx || idx.count < 6) return geo;
  const a = idx.getX(0), b = idx.getX(1), c = idx.getX(2);
  const ax = pos.getX(a), ay = pos.getY(a), az = pos.getZ(a);
  const bx = pos.getX(b), by = pos.getY(b), bz = pos.getZ(b);
  const cx = pos.getX(c), cy = pos.getY(c), cz = pos.getZ(c);
  const ux = bx - ax, uy = by - ay, uz = bz - az;
  const vx = cx - ax, vy = cy - ay, vz = cz - az;
  const ny = uz * vx - ux * vz;
  if (ny < 0) {
    const arr = idx.array;
    for (let i = 0; i + 2 < arr.length; i += 3) {
      const t = arr[i + 1]; arr[i + 1] = arr[i + 2]; arr[i + 2] = t;
    }
    idx.needsUpdate = true;
  }
  geo.computeVertexNormals();
  return geo;
}


// 한 구간의 솔리드 스트립: 좌·우 상단 + 좌·우 하단(변별 매립 깊이)
function solidStrip(st, i0, i1, halfWidth, topPad, botDepth, uOpts) {
  const n = i1 - i0 + 1;
  const pos = [], uv = [], idx = [];
  const toff = topPad || 0;
  let cum = st[i0].s;
  const us = [];
  for (let k = 0; k < n; k++) us.push((st[i0 + k].s - cum) / UV_TILE);
  for (let k = 0; k < n; k++) {
    const s = st[i0 + k];
    const hw = Array.isArray(halfWidth) ? halfWidth[i0 + k] : halfWidth;
    const lx = s.x + s.nx * hw, lz = s.z + s.nz * hw;
    const rx = s.x - s.nx * hw, rz = s.z - s.nz * hw;
    const ty = s.topY + toff;
    const bl = Math.min(s.botL, ty) - (botDepth || 0);
    const br = Math.min(s.botR, ty) - (botDepth || 0);
    pos.push(lx, ty, lz);            // 0: LT
    pos.push(rx, ty, rz);            // 1: RT
    pos.push(lx, bl, lz);            // 2: LB
    pos.push(rx, br, rz);            // 3: RB
    const w = Math.hypot(rx - lx, rz - lz);
    uv.push(us[k], 0, us[k], w / UV_TILE, us[k], 0, us[k], w / UV_TILE);
  }
  const V = (k, c) => k * 4 + c;
  for (let k = 0; k < n - 1; k++) {
    // 상면 (위 방향)
    idx.push(V(k, 0), V(k, 1), V(k + 1, 1), V(k, 0), V(k + 1, 1), V(k + 1, 0));
    // 좌측면
    idx.push(V(k, 0), V(k + 1, 0), V(k + 1, 2), V(k, 0), V(k + 1, 2), V(k, 2));
    // 우측면
    idx.push(V(k, 1), V(k, 3), V(k + 1, 3), V(k, 1), V(k + 1, 3), V(k + 1, 1));
    // 하면
    idx.push(V(k, 2), V(k + 1, 2), V(k + 1, 3), V(k, 2), V(k + 1, 3), V(k, 3));
  }
  // 단면 캡
  idx.push(V(0, 0), V(0, 2), V(0, 3), V(0, 0), V(0, 3), V(0, 1));
  idx.push(V(n - 1, 0), V(n - 1, 1), V(n - 1, 3), V(n - 1, 0), V(n - 1, 3), V(n - 1, 2));
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  return fixWinding(geo);
}

// 연석: 안쪽 면(hw)에서 바깥(hw + w)까지, 상면 = 산책로 상면 + h, 하부 = 상면 − 0.32 (지반 매립)
function curbStrip(st, i0, i1, side, hw, w, h) {
  const n = i1 - i0 + 1;
  const pos = [], uv = [], idx = [];
  const startS = st[i0].s;
  for (let k = 0; k < n; k++) {
    const s = st[i0 + k];
    const sgn = side;
    const ix = s.x + sgn * s.nx * hw, iz = s.z + sgn * s.nz * hw;
    const ox = s.x + sgn * s.nx * (hw + w), oz = s.z + sgn * s.nz * (hw + w);
    const ty = s.topY + h;
    const by = s.topY - 0.32;
    pos.push(ix, ty, iz);   // 0 IT
    pos.push(ox, ty, oz);   // 1 OT
    pos.push(ix, by, iz);   // 2 IB
    pos.push(ox, by, oz);   // 3 OB
    const u = (s.s - startS) / UV_TILE;
    uv.push(u, 0, u, w / UV_TILE, u, 0, u, w / UV_TILE);
  }
  const V = (k, c) => k * 4 + c;
  for (let k = 0; k < n - 1; k++) {
    // 상면
    idx.push(V(k, 0), V(k, 1), V(k + 1, 1), V(k, 0), V(k + 1, 1), V(k + 1, 0));
    // 안쪽면
    idx.push(V(k, 0), V(k + 1, 0), V(k + 1, 2), V(k, 0), V(k + 1, 2), V(k, 2));
    // 바깥면
    idx.push(V(k, 1), V(k, 3), V(k + 1, 3), V(k, 1), V(k + 1, 3), V(k + 1, 1));
  }
  idx.push(V(0, 0), V(0, 3), V(0, 2), V(0, 0), V(0, 1), V(0, 3));
  idx.push(V(n - 1, 0), V(n - 1, 2), V(n - 1, 3), V(n - 1, 0), V(n - 1, 3), V(n - 1, 1));
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  return fixWinding(geo);
}

// 어깨(에이프런): 연석 바깥 → 지반에 눕는 완만한 띠 (지면과 이음매 없이)
function shoulderStrip(st, i0, i1, side, hw, width) {
  const n = i1 - i0 + 1;
  const pos = [], uv = [], idx = [];
  const startS = st[i0].s;
  for (let k = 0; k < n; k++) {
    const s = st[i0 + k];
    const ix = s.x + side * s.nx * hw, iz = s.z + side * s.nz * hw;
    const ox = s.x + side * s.nx * (hw + width), oz = s.z + side * s.nz * (hw + width);
    const iy = s.topY - 0.02;
    const oy = Math.min(s.groundL, s.groundR, s.groundY) - 0.02;
    pos.push(ix, iy, iz);          // 0 inner top
    pos.push(ox, oy, oz);          // 1 outer top
    pos.push(ix, iy - 0.22, iz);   // 2 inner bottom
    pos.push(ox, oy - 0.22, oz);   // 3 outer bottom
    const u = (s.s - startS) / UV_TILE;
    uv.push(u, 0, u, width / UV_TILE, u, 0, u, width / UV_TILE);
  }
  const V = (k, c) => k * 4 + c;
  for (let k = 0; k < n - 1; k++) {
    idx.push(V(k, 0), V(k, 1), V(k + 1, 1), V(k, 0), V(k + 1, 1), V(k + 1, 0));
    idx.push(V(k, 1), V(k, 3), V(k + 1, 3), V(k, 1), V(k + 1, 3), V(k + 1, 1));
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  return fixWinding(geo);
}

function padMesh(trails, j, y, M) {
  let gMax = -Infinity;
  for (const t of trails) {
    if (j.trailIds.indexOf(t.id) < 0) continue;
    for (const s of t.stations) {
      if (Math.hypot(s.x - j.x, s.z - j.z) < j.r + 1.0) gMax = Math.max(gMax, s.groundMax, s.topY);
    }
  }
  if (!Number.isFinite(gMax)) gMax = 13.9;
  const geo = new THREE.CylinderGeometry(j.r, j.r + 0.12, 0.6, 24, 1, false);
  const m = new THREE.Mesh(geo, M);
  m.position.set(j.x, y + 0.004 - 0.30, j.z);
  m.name = `trail-junction-${j.id}`;
  return m;
}

export function buildTrails(trailsLayout, M) {
  const group = new THREE.Group();
  group.name = 'landscape-trails';
  const clay = M.soil.clone();
  clay.color = new THREE.Color('#c08a63');     // 황토·마사토
  clay.name = 'trail-clay';
  const clayDark = M.soil.clone();
  clayDark.color = new THREE.Color('#a9764f');
  clayDark.name = 'trail-marl';
  const mats = { granite: M.granite, clay, marl: clayDark };
  const buckets = { granite: new THREE.Group(), clay: new THREE.Group(), marl: new THREE.Group(), curb: new THREE.Group(), shoulder: new THREE.Group(), pad: new THREE.Group() };
  buckets.granite.name = 'trail-body-granite';
  buckets.clay.name = 'trail-body-clay';
  buckets.marl.name = 'trail-body-marl';
  buckets.curb.name = 'trail-curbs';
  buckets.shoulder.name = 'trail-shoulders';
  buckets.pad.name = 'trail-junction-pads';

  const T = trailsLayout.trails;
  for (const t of T) {
    const bodyMat = t.surface === 'granite' ? 'granite' : t.surface === 'clay' ? 'clay' : 'marl';
    for (const [i0, i1] of t.segments) {
      if (i1 - i0 < 1) continue;
      const geo = solidStrip(t.stations, i0, i1, t.hw, 0, 0);
      const m = new THREE.Mesh(geo, mats[bodyMat]);
      m.name = `${t.id}-body-${i0}`;
      buckets[bodyMat].add(m);
      if (t.curbH > 0) {
        for (const side of [-1, 1]) {
          const cg = curbStrip(t.stations, i0, i1, side, t.hw, t.curbW, t.curbH);
          const cm = new THREE.Mesh(cg, M.graniteDark);
          cm.name = `${t.id}-curb-${side > 0 ? 'l' : 'r'}-${i0}`;
          buckets.curb.add(cm);
        }
      }
      if (t.shoulder > 0) {
        for (const side of [-1, 1]) {
          const sg = shoulderStrip(t.stations, i0, i1, side, t.hw + t.curbW, t.shoulder);
          const sm = new THREE.Mesh(sg, mats[bodyMat]);
          sm.name = `${t.id}-shoulder-${side > 0 ? 'l' : 'r'}-${i0}`;
          buckets.shoulder.add(sm);
        }
      }
    }
  }
  // 접합 패드 (정확한 개구부) — 산책로 상면보다 4 mm 위
  for (const j of trailsLayout.junctions) {
    if (j.kind !== 'trail') continue;
    let top = -Infinity;
    for (const t of T) {
      if (j.trailIds.indexOf(t.id) < 0) continue;
      for (const s of t.stations) if (Math.hypot(s.x - j.x, s.z - j.z) < j.r + 1.0) top = Math.max(top, s.topY);
    }
    const pad = padMesh(T, j, top + 0.004, M.granite);
    buckets.pad.add(pad);
  }
  for (const key of Object.keys(buckets)) {
    const b = buckets[key];
    if (!b.children.length) continue;
    mergeStatic(b);
    for (const c of b.children.slice()) {
      c.name = `${b.name}-merged`;
      group.add(c);
    }
  }
  // 통계
  let tris = 0;
  group.traverse((o) => { if (o.isMesh && o.geometry && o.geometry.index) tris += o.geometry.index.count / 3; });
  return {
    group,
    materials: { clay, marl: clayDark },
    summary: {
      ready: true,
      drawGroups: group.children.length,
      triangles: Math.round(tris),
      trails: T.length,
    },
  };
}
