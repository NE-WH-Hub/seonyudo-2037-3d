// 선유도 v2 — 지반 메시 공통 빌더 (적응형 삼각분할 · 밴드 컬러 · 호안 수직 스커트)
// 입력: grounds.json 폴리곤 + heightQuery의 거리장/높이 함수. 좌표 리터럴 없음.

import * as THREE from 'three';
import { RIVER_BED_Y } from '../config/datum.js';
import { createTerrainPBRMaterial } from '../materials/terrainMaterial.js';
import {
  getProfileSpec, getBandIndex, pointInPolygon, getHeightFromField,
} from './heightQuery.js';

// XZ 평면에서 위(+Y)를 향하도록 삼각형 정점 순서 고정
function orientUp(tri, vx, vz) {
  const [a, b, c] = tri;
  const crossY = (vz[b] - vz[a]) * (vx[c] - vx[a]) - (vx[b] - vx[a]) * (vz[c] - vz[a]);
  if (crossY < 0) return [a, c, b];
  return [a, b, c];
}

export function triangulatePolygon(pts) {
  const contour = pts.map((p) => new THREE.Vector2(p[0], p[1]));
  return THREE.ShapeUtils.triangulateShape(contour, []);
}

// 높이·색 밴드가 실제로 변하는 구역만 상세 분할한다 (평탄한 내부는 큰 삼각형 유지)
function inDetailZone(profile, field) {
  switch (profile) {
    case 'island': return field > 4.1 && field < 35.6;      // 식생 사면 (4.6 ~ 34.6) + 여유
    case 'park': return false;                               // 평탄 둔치 — 색 경계만 분할
    case 'city': return field < 17.0;                        // 제방 사면 (0 ~ 16) + 여유
    case 'north_bank': return field > 119.0 && field < 151.0; // 사면 (120 ~ 150) + 여유
    default: return false;
  }
}

// earcut 삼각망의 내부 대각선을 Delaunay 법칙으로 뒤집어 슬리버(뽀족한 삼각형)를 정돈.
// 이후 최장 모서리 이분 세분화가 폭발하지 않도록 초기 삼각망 품질을 확보한다.
function delaunayFlip(tris, vx, vz) {
  const n = tris.length;
  if (n === 0) return tris;
  let cur = tris.map((t) => t.slice());
  const maxIter = 2000;
  for (let it = 0; it < maxIter; it++) {
    const edges = new Map();
    for (let ti = 0; ti < cur.length; ti++) {
      const t = cur[ti];
      for (let e = 0; e < 3; e++) {
        const p = t[e], q = t[(e + 1) % 3], o = t[(e + 2) % 3];
        const key = p < q ? `${p},${q}` : `${q},${p}`;
        let rec = edges.get(key);
        if (!rec) { rec = []; edges.set(key, rec); }
        rec.push({ ti, p, q, o });
      }
    }
    let flipped = false;
    for (const rec of edges.values()) {
      if (rec.length !== 2) continue; // 경계 모서리는 고정
      const r1 = rec[0], r2 = rec[1];
      const a = r1.p, b = r1.q, c = r1.o;
      // r2 는 (b,a,d) 순서여야 한다
      const d = r2.o;
      if (r2.p === a && r2.q === b) continue; // 비정상
      const ax = vx[a], az = vz[a], bx = vx[b], bz = vz[b], cx = vx[c], cz = vz[c], dx = vx[d], dz = vz[d];
      const cross = (px, pz, qx, qz, rx, rz) => (qz - pz) * (rx - px) - (qx - px) * (rz - pz);
      const s1 = cross(ax, az, bx, bz, cx, cz);
      const s2 = cross(ax, az, bx, bz, dx, dz);
      if (s1 * s2 >= -1e-9) continue; // c·d 가 ab 직선의 같은 쪽 → 비볼록 사각형
      const s3 = cross(cx, cz, dx, dz, ax, az);
      const s4 = cross(cx, cz, dx, dz, bx, bz);
      if (s3 * s4 >= -1e-9) continue;
      // 마주 보는 각(∠acb + ∠adb) > 180° 이면 뒤집기
      const ang = (ox, oz, px, pz, qx, qz) => {
        const ux = px - ox, uz = pz - oz, wx = qx - ox, wz = qz - oz;
        const lu = Math.hypot(ux, uz) || 1e-9, lw = Math.hypot(wx, wz) || 1e-9;
        let cs = (ux * wx + uz * wz) / (lu * lw);
        if (cs > 1) cs = 1; else if (cs < -1) cs = -1;
        return Math.acos(cs);
      };
      const sum = ang(cx, cz, ax, az, bx, bz) + ang(dx, dz, ax, az, bx, bz);
      if (sum <= Math.PI + 1e-6) continue;
      // 대각선 ab → cd 로 교체: 새 삼각형 (a,d,c) 와 (d,b,c)
      cur[r1.ti] = orientUp([a, d, c], vx, vz);
      cur[r2.ti] = orientUp([d, b, c], vx, vz);
      flipped = true;
      break;
    }
    if (!flipped) break;
  }
  return cur;
}


/**
 * 지반 상면(상단 표면) 적응형 삼각망 생성
 * @param {object} def  groundDef (heightQuery.getAllGroundDefs() 원소)
 * @param {object} opts { fieldFn, colors:{zone,clay}, maxEdge, coarseEdge, bandEdgeMax, maxPasses, curvatureTol }
 */
export function buildAdaptiveGround(def, opts) {
  const {
    fieldFn,
    heightFn,               // (x,z) → 지반 높이 (단일 진실 소스: heightQuery.getHeightInZone) — 성토 둔덕 포함
    colors,                 // { zone: {bandKey:hex}, clay: {bandKey:hex} }
    maxEdge = 6.5,
    coarseEdge = 60.0,
    bandEdgeMax = 6.0,
    maxPasses = 12,
    curvatureTol = 0.35,
    edgeLenOverride = {},
    detailEdgeFn = null,           // (x,z) → 국소 최대 모서리 길이(Infinity = 제한 없음). v3.7.2 gateRoad 법면 세분화
    onPass = null,
    holes = [],                    // v3.7.4: 내부 개구부(구멍) 폴리곤 배열 — 각 항목은 월드 [x,z] 점 배열 (시간의 정원 반지하 수조 개구부)
    normalHeightFn = null,         // v3.7.4: 법선 중심차분 전용 높이 함수(개구부 가장자리 법선이 절토면에 끌리지 않도록 지상 높이만 사용)
  } = opts;
  const spec = getProfileSpec(def.profile);
  const profile = def.profile;

  const vx = [], vz = [], vy = [], vf = [], vi = [];
  const heightAt = typeof heightFn === 'function' ? heightFn : (x, z, f) => getHeightFromField(profile, f);
  const addVertex = (x, z) => {
    const f = fieldFn(x, z);
    const h = heightAt(x, z, f);
    const b = getBandIndex(profile, f);
    vx.push(x); vz.push(z); vy.push(h); vf.push(f); vi.push(b);
    return vx.length - 1;
  };

  for (const p of def.pts) addVertex(p[0], p[1]);
  // v3.7.4: 내부 개구부(hole) — 수조벽 안쪽 면 사각형을 삼각망의 진짜 구멍으로 넣는다(earcut holes).
  //   hole 경계 정점은 heightFn 이 지상 높이(13.80)를 돌려주므로 지형면은 개구부 주변에서 평탄하게 유지되고,
  //   개구부 안쪽은 메시 삼각형 자체가 없다(가짜 박스 아님 — 실제 절토 개구).
  const holePts = (holes || []).map((h) => h.map((p) => [p[0], p[1]]));
  for (const h of holePts) for (const p of h) addVertex(p[0], p[1]);

  let tris = [];
  const faceList = (typeof THREE.ShapeUtils.triangulateShape === 'function')
    ? THREE.ShapeUtils.triangulateShape(
      def.pts.map((p) => new THREE.Vector2(p[0], p[1])),
      holePts.map((h) => h.map((p) => new THREE.Vector2(p[0], p[1]))),
    )
    : triangulatePolygon(def.pts);
  for (const face of faceList) {
    const t = orientUp([face[0], face[1], face[2]], vx, vz);
    // 면적 0 퇴화 삼각형 제거
    const area2 = (vz[t[1]] - vz[t[0]]) * (vx[t[2]] - vx[t[0]]) - (vx[t[1]] - vx[t[0]]) * (vz[t[2]] - vz[t[0]]);
    if (Math.abs(area2) > 1e-6) tris.push(t);
  }
  tris = delaunayFlip(tris, vx, vz);

  const edgeKey = (a, b) => (a < b ? `${a},${b}` : `${b},${a}`);
  const edgeLen = (a, b) => Math.hypot(vx[b] - vx[a], vz[b] - vz[a]);

  // splitMap 에 표시된 모서리를 새 정점으로 분할하고 적합(conforming) 삼각망으로 재구성
  const applySplits = (curTris, splitMap) => {
    for (const rec of splitMap.values()) {
      const x = vx[rec.a] + (vx[rec.b] - vx[rec.a]) * rec.t;
      const z = vz[rec.a] + (vz[rec.b] - vz[rec.a]) * rec.t;
      rec.idx = addVertex(x, z);
    }
    const next = [];
    const pushTri = (tri) => {
      if (tri[0] !== tri[1] && tri[1] !== tri[2] && tri[0] !== tri[2]) next.push(orientUp(tri, vx, vz));
    };
    for (const tri of curTris) {
      const [A, B, C] = tri;
      const m0 = splitMap.get(edgeKey(A, B));
      const m1 = splitMap.get(edgeKey(B, C));
      const m2 = splitMap.get(edgeKey(C, A));
      const f = (m0 ? 1 : 0) | (m1 ? 2 : 0) | (m2 ? 4 : 0);
      if (f === 0) { next.push(tri); continue; }
      const i0 = m0 ? m0.idx : -1, i1 = m1 ? m1.idx : -1, i2 = m2 ? m2.idx : -1;
      if (f === 1) { pushTri([A, i0, C]); pushTri([i0, B, C]); }
      else if (f === 2) { pushTri([A, B, i1]); pushTri([A, i1, C]); }
      else if (f === 4) { pushTri([A, B, i2]); pushTri([i2, B, C]); }
      else if (f === 3) { pushTri([A, i0, i1]); pushTri([i0, B, i1]); pushTri([A, i1, C]); }
      else if (f === 6) { pushTri([B, i1, i2]); pushTri([i1, C, i2]); pushTri([B, i2, A]); }
      else if (f === 5) { pushTri([C, i2, i0]); pushTri([i2, A, i0]); pushTri([C, i0, B]); }
      else {
        pushTri([A, i0, i2]); pushTri([B, i1, i0]); pushTri([C, i2, i1]); pushTri([i0, i1, i2]);
      }
    }
    return next;
  };

  let passes = 0;

  // Phase 1 — 전역 조대 균등 분할 (모든 모서리 ≤ coarseEdge).
  // 밴드 경계가 수백 m 대각선을 가로지를 때 생기는 연쇄 분할 폭발을 막는다.
  for (let k = 0; k < 16; k++) {
    const splitMap = new Map();
    for (const tri of tris) {
      for (let e = 0; e < 3; e++) {
        const p = tri[e], q = tri[(e + 1) % 3];
        const key = edgeKey(p, q);
        if (splitMap.has(key)) continue;
        if (edgeLen(p, q) > coarseEdge) {
          let a = p, b = q;
          if (a > b) { const tmp = a; a = b; b = tmp; }
          splitMap.set(key, { a, b, t: 0.5, idx: -1 });
        }
      }
    }
    if (splitMap.size === 0) break;
    if (onPass) onPass(passes, vx.length, tris.length, splitMap.size, { phase: 1 });
    tris = applySplits(tris, splitMap);
    passes++;
  }

  const decideSplit = (a, b) => {
    const ia = vi[a], ib = vi[b];
    const len = edgeLen(a, b);
    if (len < 1e-4) return -1;
    const mx = (vx[a] + vx[b]) * 0.5, mz = (vz[a] + vz[b]) * 0.5;

    // 1) 밴드 경계 처리 — 끝점이나 중점이 서로 다른 밴드면 4 m 이하로 중점 이분
    //    (정확한 임계점 분할은 공유 정점 메시에서 말단 연쇄 분할이 폭발하므로 쓰지 않는다)
    const fm = fieldFn(mx, mz);
    const bm = getBandIndex(def.profile, fm);
    if (ia !== ib || bm !== ia || bm !== ib) {
      return len > bandEdgeMax ? 0.5 : -1;
    }

    // 2) 상세 구역(사면·제방)의 최대 모서리 길이 제한 — 중점 기준
    const lim = (ia in edgeLenOverride) ? edgeLenOverride[ia] : maxEdge;
    if (inDetailZone(def.profile, fm) && len > lim) return 0.5;
    if (detailEdgeFn) { const dl = detailEdgeFn(mx, mz); if (len > dl) return 0.5; }

    // 3) 곡률(높이 비선형성) 검사 — 큰 삼각형이 사면을 가로지르는 경우 분할
    const hm = heightAt(mx, mz, fm);
    if (Math.abs(hm - (vy[a] + vy[b]) * 0.5) > curvatureTol && len > 0.5) return 0.5;
    return -1;
  };

  // 적응형 세분화 — 밴드 경계 · 상세 구역 최대 모서리 · 곡률
  for (let k = 0; k < maxPasses; k++) {
    const splitMap = new Map();
    let nBand = 0, nLen = 0, nCurv = 0;
    for (const tri of tris) {
      for (let e = 0; e < 3; e++) {
        const p = tri[e], q = tri[(e + 1) % 3];
        const key = edgeKey(p, q);
        if (splitMap.has(key)) continue;
        const tt = decideSplit(p, q);
        if (tt > 0 && tt < 1) {
          let a = p, b = q, t = tt;
          const mx = (vx[a] + vx[b]) * 0.5, mz = (vz[a] + vz[b]) * 0.5;
          const fm = fieldFn(mx, mz);
          const bm = getBandIndex(def.profile, fm);
          if (vi[a] !== vi[b] || bm !== vi[a] || bm !== vi[b]) nBand++;
          else if (inDetailZone(def.profile, fm) && edgeLen(a, b) > ((vi[a] in edgeLenOverride) ? edgeLenOverride[vi[a]] : maxEdge)) nLen++;
          else nCurv++;
          if (a > b) { const tmp = a; a = b; b = tmp; t = 1 - t; }
          splitMap.set(key, { a, b, t, idx: -1 });
        }
      }
    }
    if (splitMap.size === 0) break;
    if (onPass) {
      const bc = spec.bands.map(() => 0);
      for (let i = 0; i < vi.length; i++) bc[vi[i]]++;
      let maxCross = 0, maxLen = 0;
      for (const tri of tris) for (let e = 0; e < 3; e++) {
        const p = tri[e], q = tri[(e + 1) % 3];
        const L = edgeLen(p, q);
        if (L > maxLen) maxLen = L;
        if (vi[p] !== vi[q] && L > maxCross) maxCross = L;
      }
      onPass(passes, vx.length, tris.length, splitMap.size, { phase: 2, band: nBand, len: nLen, curv: nCurv, bandCounts: bc, maxLen: +maxLen.toFixed(1), maxCross: +maxCross.toFixed(1) });
    }
    // 잔여 분할이 미미하면(전체의 0.05% 이하) 중단 — 비용 대비 시각 효과 없음
    if (splitMap.size <= 12) break;
    tris = applySplits(tris, splitMap);
    passes++;
  }

  // 잔여 밴드 경계 가로지름(삼각형 내부 혼색) 통계
  let straddle = 0;
  for (const t of tris) {
    if (vi[t[0]] !== vi[t[1]] || vi[t[1]] !== vi[t[2]]) straddle++;
  }

  const n = vx.length;
  const positions = new Float32Array(n * 3);
  const colZone = new Float32Array(n * 3);
  const colClay = new Float32Array(n * 3);
  const uvArr = new Float32Array(n * 2);
  const aTexArr = new Float32Array(n);
  const TEX_BY_PROFILE = { island: [0, 1, 2], park: [0, 2], city: [1, 2], north_bank: [0, 1, 1, 2] };
  const texMap = TEX_BY_PROFILE[profile] || [2, 2, 2, 2];
  const cZone = spec.bands.map((b) => new THREE.Color(colors.zone[b] || '#cccccc'));
  const cClay = spec.bands.map((b) => new THREE.Color(colors.clay[b] || '#e0dbcf'));
  for (let i = 0; i < n; i++) {
    positions[i * 3] = vx[i];
    positions[i * 3 + 1] = vy[i];
    positions[i * 3 + 2] = vz[i];
    // 양화대교 교차부 성토 둔덕(선유도 profile)은 밴드 컬러·텍스처를 식생 사면(1)으로 표시 —
    // 초본 평탄면과 구분되는 경사 띠가 탑다운에서도 뚜렷하다 (삼각망 세분화 기준 vi 는 그대로).
    let vb = vi[i];
    if (profile === 'island') {
      const baseH = getHeightFromField(profile, vf[i]);
      if (vy[i] - baseH > 0.5) vb = 1;
    }
    const cz = cZone[vb], cc = cClay[vb];
    colZone[i * 3] = cz.r; colZone[i * 3 + 1] = cz.g; colZone[i * 3 + 2] = cz.b;
    colClay[i * 3] = cc.r; colClay[i * 3 + 1] = cc.g; colClay[i * 3 + 2] = cc.b;
    uvArr[i * 2] = vx[i] / 6.0; uvArr[i * 2 + 1] = vz[i] / 6.0;
    aTexArr[i] = texMap[vb] == null ? 2 : texMap[vb];
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colZone.slice(), 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));
  geometry.setAttribute('aTex', new THREE.BufferAttribute(aTexArr, 1));
  geometry.setIndex(tris.flat());
  // 표면 법선은 높이장의 중심차분 기울기로 직접 계산 — 삼각망 배열에 따른 음영 줄무늬를 없앤다
  const normals = new Float32Array(n * 3);
  const nEps = 1.5;
  for (let i = 0; i < n; i++) {
    if (profile === 'park') { normals[i * 3 + 1] = 1; continue; }
    const x = vx[i], z = vz[i];
    const nH = normalHeightFn || heightAt;
    const hxp = nH(x + nEps, z, fieldFn(x + nEps, z));
    const hxm = nH(x - nEps, z, fieldFn(x - nEps, z));
    const hzp = nH(x, z + nEps, fieldFn(x, z + nEps));
    const hzm = nH(x, z - nEps, fieldFn(x, z - nEps));
    const nx = -(hxp - hxm) / (2 * nEps);
    const nz = -(hzp - hzm) / (2 * nEps);
    const ny = 1.0;
    const L = Math.hypot(nx, ny, nz);
    normals[i * 3] = nx / L; normals[i * 3 + 1] = ny / L; normals[i * 3 + 2] = nz / L;
  }
  geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geometry.computeBoundingSphere();

  let minY = Infinity, maxY = -Infinity;
  for (let i = 0; i < n; i++) { if (vy[i] < minY) minY = vy[i]; if (vy[i] > maxY) maxY = vy[i]; }

  return {
    geometry,
    colZone,
    colClay,
    stats: {
      id: def.id, vertices: n, triangles: tris.length, passes, straddle,
      yMin: minY, yMax: maxY,
    },
  };
}

/**
 * 외곽 호안 수직 스커트 (지반 상면 경계 → 수저면 y=-6.50)
 * 지반마다 다른 외곽 옹벽/호안면. 노멀은 항상 지반 바깥쪽.
 */
export function buildSkirt(def, heightFn) {
  const pts = def.pts;
  const n = pts.length;
  const positions = [];
  const colors = [];

  const pushTri = (a, b, c, nx, nz) => {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const wx = c[0] - a[0], wy = c[1] - a[1], wz = c[2] - a[2];
    const cx = uy * wz - uz * wy;
    const cz = uz * wx - ux * wz;
    if (cx * nx + cz * nz < 0) { const tmp = b; b = c; c = tmp; }
    for (const p of [a, b, c]) {
      positions.push(p[0], p[1], p[2]);
      colors.push(1, 1, 1); // 흰색 정점 컬러 × material.color 로 팔레트 토글
    }
  };

  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[(i + 1) % n];
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const len = Math.hypot(dx, dz);
    if (len < 1e-6) continue;
    // 이웃 정점 높이를 경계면 위에서 선형 보간 (세그먼트 내부를 더 촘촘히 나눠 곡면 대응)
    const ha = heightFn(a[0], a[1]);
    const hb = heightFn(b[0], b[1]);
    // 바깥 방향 노멀 결정: 안쪽 0.75m 지점 테스트
    const mx = (a[0] + b[0]) * 0.5, mz = (a[1] + b[1]) * 0.5;
    let nx = dz / len, nz = -dx / len;
    if (pointInPolygon(mx + nx * 0.75, mz + nz * 0.75, def.pts)) { nx = -nx; nz = -nz; }

    const segs = Math.max(1, Math.min(8, Math.ceil(len / 25)));
    for (let s = 0; s < segs; s++) {
      const t0 = s / segs, t1 = (s + 1) / segs;
      const x0 = a[0] + dx * t0, z0 = a[1] + dz * t0, y0 = ha + (hb - ha) * t0;
      const x1 = a[0] + dx * t1, z1 = a[1] + dz * t1, y1 = ha + (hb - ha) * t1;
      const topA = [x0, y0, z0], topB = [x1, y1, z1];
      const botA = [x0, RIVER_BED_Y, z0], botB = [x1, RIVER_BED_Y, z1];
      pushTri(topA, botA, botB, nx, nz);
      pushTri(topA, botB, topB, nx, nz);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return { geometry, triangles: positions.length / 9 };
}

export function createSurfaceMaterial(textures) {
  if (textures) {
    const pbr = createTerrainPBRMaterial(textures);
    if (pbr) return pbr;
  }
  return new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.94,
    metalness: 0.0,
    flatShading: false,
  });
}

export function createSkirtMaterial(colorHex) {
  return new THREE.MeshStandardMaterial({
    vertexColors: true,
    color: colorHex || '#b6afa2',
    roughness: 0.96,
    metalness: 0.0,
  });
}
