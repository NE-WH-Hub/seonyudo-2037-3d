// 선유도 v2 — 3.5단계: 섬 전체 산책로망 (Three.js 빌더)
// · trailsLayout.js 의 순수 레이아웃(표본·상면·개구부)을 받아 리본 솔리드로 전개한다.
// · 상면은 횡단 최고 지반 + lift, 각 변 하부는 그 변 지반 − 0.35 → 부유 0 · 관통 0.
// · 계층별 포장: 중앙 주 산책로 = 화강암 판석 + 연석 / 외곽 수변 = 황토·마사토 + 연석 / 지선 = 마사토(시설 앞 판석)
// · 기존 포장(정문 도보·관리사무소 앞마당) 위는 개구부(gap)로 비워 두고, 접합부에는 화강암 패드를 깐다.
// · 모든 조각은 재질별로 mergeStatic 병합 → 드로우콜 증가 ~6.

import * as THREE from 'three';
import { mergeStatic, addBox, addBeam, addCyl } from '../buildings/buildKit.js';
import { getGroundHeight } from '../terrain/heightQuery.js';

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

// ═════════════════════════════════════════════════════════════════════════════
// v3.9.2 → v3.6: 북측 강변 콘크리트 경사로(노란색 '내려가는 길') + 선유도선착장(빨간색 스케치)
//  사용자 지시 "계단이 아니고 콘크리트로 덮힌 도로다" — 79단 계단(디딤판·챌면) 폐기,
//  연속 노출 콘크리트 경사면(단차 0)은 일반 리본 빌더(solidStrip + 연석 + 어깨)가 그대로 전개하고,
//  여기서는 경사로 양측 난간(강관 기둥 + 목재 상단 레일 + 강관 중단 레일)만 단면을 따라 얹는다.
// ═════════════════════════════════════════════════════════════════════════════

function buildNorthRampRail(t, M) {
  const st = t.stations;
  const n = st.length;
  if (n < 3) return null;
  const root = new THREE.Group();
  root.name = 'northRamp-rail';                                  // 월드 좌표 그룹
  const off = t.hw + t.curbW / 2;                                // 연석 위
  const baseY = (s) => s.topY + t.curbH;
  const idx = [];
  for (let i = 0; i < n; i += 6) idx.push(i);
  if (idx[idx.length - 1] !== n - 1) idx.push(n - 1);
  for (const sd of [-1, 1]) {
    for (const i of idx) {
      const s = st[i];
      const px = s.x + sd * s.nx * off, pz = s.z + sd * s.nz * off;
      addBox(root, M.steelDark, 0.06, 1.02, 0.06, px, baseY(s) + 0.51, pz, { tile: 1.0, name: 'northRamp-rail-post' });
    }
    for (let k = 0; k + 1 < idx.length; k++) {
      const a = st[idx[k]], b = st[idx[k + 1]];
      const ax = a.x + sd * a.nx * off, az = a.z + sd * a.nz * off;
      const bx = b.x + sd * b.nx * off, bz = b.z + sd * b.nz * off;
      addBeam(root, M.woodWarm, [ax, baseY(a) + 1.0, az], [bx, baseY(b) + 1.0, bz], 0.08, 0.06, { tile: 1.0, name: 'northRamp-rail-top' });
      addBeam(root, M.steelSilver, [ax, baseY(a) + 0.52, az], [bx, baseY(b) + 0.52, bz], 0.04, 0.04, { tile: 1.0, name: 'northRamp-rail-mid' });
    }
  }
  return root;
}

// ── 선유도선착장 (부잔교 + 접속 도교 2줄) ────────────────────────────────────
function pierSignTexture(title, sub) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 168;
  const g = c.getContext('2d');
  g.fillStyle = '#1f3a45'; g.fillRect(0, 0, c.width, c.height);
  g.strokeStyle = '#c8d6dc'; g.lineWidth = 5; g.strokeRect(7, 7, c.width - 14, c.height - 14);
  g.fillStyle = '#f5f2ea'; g.font = 'bold 56px "Noto Sans KR", "Malgun Gothic", sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(title, c.width / 2, 64);
  g.fillStyle = '#b9c7ce'; g.font = '24px "Noto Sans KR", "Malgun Gothic", sans-serif';
  g.fillText(sub, c.width / 2, 124);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function addPierSign(parent, M, u, v, baseY, title, sub) {
  const g = new THREE.Group();
  g.position.set(u, baseY, v);
  addBox(g, M.signPost, 0.09, 2.35, 0.09, -0.85, 1.175, 0, { tile: 1.2, name: 'pier-sign-post' });
  addBox(g, M.signPost, 0.09, 2.35, 0.09, 0.85, 1.175, 0, { tile: 1.2, name: 'pier-sign-post' });
  const mat = new THREE.MeshStandardMaterial({ map: pierSignTexture(title, sub), roughness: 0.62, metalness: 0.08 });
  const board = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.8, 0.07), mat);
  board.position.set(0, 2.05, 0.06);
  board.name = 'pier-sign-board';
  g.add(board);
  parent.add(g);
  return g;
}

function addPierRail(parent, a, b, baseY, M, spacing, H) {
  const hgt = H || 1.05;
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const L = Math.hypot(dx, dz);
  const nPost = Math.max(1, Math.round(L / (spacing || 2.0)));
  for (let i = 0; i <= nPost; i++) {
    const t = i / nPost;
    addBox(parent, M.steelDark, 0.06, hgt + 0.04, 0.06, a[0] + dx * t, baseY + (hgt + 0.04) / 2, a[1] + dz * t, { tile: 1.0, name: 'pier-rail-post' });
  }
  addBeam(parent, M.steelDark, [a[0], baseY + hgt, a[1]], [b[0], baseY + hgt, b[1]], 0.075, 0.055, { tile: 1.0, name: 'pier-rail-top' });
  addBeam(parent, M.steelSilver, [a[0], baseY + hgt * 0.52, a[1]], [b[0], baseY + hgt * 0.52, b[1]], 0.045, 0.04, { tile: 1.0, name: 'pier-rail-mid' });
  addBeam(parent, M.steelDark, [a[0], baseY + 0.09, a[1]], [b[0], baseY + 0.09, b[1]], 0.03, 0.15, { tile: 1.0, name: 'pier-rail-toe' });
}

function buildPierBridge(b, pier, M) {
  const g = new THREE.Group();
  g.name = 'pier-bridge-' + b.id;
  g.position.set(b.start[0], 0, b.start[1]);
  g.rotation.y = Math.atan2(-b.dir[1], b.dir[0]);    // 로컬 +u = 호안 → 부잔교 · +v = 왼쪽 법선
  const L = b.length, hw = b.halfWidth;
  const y0 = b.deckYShore, y1 = b.deckYDock;
  const yAt = (u) => y0 + (y1 - y0) * (u / L);
  // 호안 착지 패드 — 호안 수변 산책로(지반 0.70) 위 2 cm
  addBox(g, M.granite, 3.6, 0.45, hw * 2 + 0.9, -1.35, y0 - 0.225, 0, { tile: 2.2, name: 'pier-bridge-landing' });
  // 경사 목재 상판 + 측면 거더
  addBeam(g, M.wood, [0, y0 - 0.06, 0], [L, y1 - 0.06, 0], hw * 2, 0.12, { tile: 1.6, name: 'pier-bridge-deck' });
  for (const sd of [-1, 1]) {
    addBeam(g, M.steelDark, [0, y0 - 0.21, sd * (hw - 0.10)], [L, y1 - 0.21, sd * (hw - 0.10)], 0.12, 0.22, { tile: 1.6, name: 'pier-bridge-girder' });
  }
  // 난간 (양측)
  const br = (pier.bridgeRails || []).find((r) => r.id === b.id);
  const us = br ? br.postsU : [0.25, L];
  for (const sd of [-1, 1]) {
    for (const u of us) {
      addBox(g, M.steelDark, 0.055, 1.05, 0.055, u, yAt(u) + 0.525, sd * (hw - 0.08), { tile: 1.0, name: 'pier-bridge-post' });
    }
    for (let i = 0; i + 1 < us.length; i++) {
      const uA = us[i], uB = us[i + 1];
      addBeam(g, M.steelDark, [uA, yAt(uA) + 1.03, sd * (hw - 0.08)], [uB, yAt(uB) + 1.03, sd * (hw - 0.08)], 0.06, 0.05, { tile: 1.0, name: 'pier-bridge-rail' });
      addBeam(g, M.steelSilver, [uA, yAt(uA) + 0.54, sd * (hw - 0.08)], [uB, yAt(uB) + 0.54, sd * (hw - 0.08)], 0.04, 0.04, { tile: 1.0, name: 'pier-bridge-midrail' });
    }
  }
  // 지지 강관 파일 2쌍
  for (const f of [0.34, 0.70]) {
    const u = L * f;
    for (const sd of [-1, 1]) {
      const top = yAt(u) - 0.12, bot = -1.6;
      addCyl(g, M.steelDark, 0.14, 0.14, top - bot, u, (top + bot) / 2, sd * (hw - 0.45), { tile: 1.5, radial: 12, name: 'pier-bridge-pile' });
    }
  }
  return g;
}

function buildNorthPier(pier, M) {
  const D = pier.dock;
  const root = new THREE.Group();
  root.name = 'pier-seonyudo';          // 선유도선착장
  root.position.set(D.center[0], 0, D.center[1]);
  root.rotation.y = D.rot;
  const halfL = D.length / 2, halfW = D.width / 2;
  // 1) 부체(폰툰) — 수면 아래 드래프트 포함
  addBox(root, M.concreteDark, D.length - 0.6, D.hullTopY - D.hullBottomY, D.width - 0.6, 0, (D.hullTopY + D.hullBottomY) / 2, 0, { tile: 2.6, name: 'pier-pontoon' });
  // 2) 펜더 테두리(고무·강판)
  const rimY = D.hullTopY - 0.03;
  addBox(root, M.steelDark, D.length + 0.06, 0.24, 0.26, 0, rimY, halfW - 0.13, { tile: 1.6, name: 'pier-fender-rim' });
  addBox(root, M.steelDark, D.length + 0.06, 0.24, 0.26, 0, rimY, -(halfW - 0.13), { tile: 1.6, name: 'pier-fender-rim' });
  addBox(root, M.steelDark, 0.26, 0.24, D.width - 0.52, halfL - 0.13, rimY, 0, { tile: 1.6, name: 'pier-fender-rim' });
  addBox(root, M.steelDark, 0.26, 0.24, D.width - 0.52, -(halfL - 0.13), rimY, 0, { tile: 1.6, name: 'pier-fender-rim' });
  // 3) 목재 데크
  addBox(root, M.wood, D.length - 0.3, D.deckThick, D.width - 0.3, 0, D.deckY - D.deckThick / 2, 0, { tile: 1.8, name: 'pier-deck' });
  // 데크 횡방향 이음 띠 5줄 (목재 판 이음매 표현)
  for (let k = -2; k <= 2; k++) {
    addBox(root, M.woodDark, 0.16, 0.03, D.width - 0.34, k * (D.length - 2.0) / 5, D.deckY + 0.004, 0, { tile: 1.4, name: 'pier-deck-joint' });
  }
  // 4) 안전 난간 — 호안 쪽 +v 변은 접속 도교 개구부 2곳에서 끊는다
  for (const sg of pier.railSegs) addPierRail(root, sg.a, sg.b, D.deckY, M, 2.0, 1.05);
  // 5) 계선주(볼라드) 4기
  for (const b of pier.bollards) {
    addCyl(root, M.steelDark, 0.30, 0.30, 0.05, b.u, D.deckY + 0.025, b.v, { tile: 1.0, radial: 16, name: 'pier-bollard-base' });
    addCyl(root, M.steelDark, 0.20, 0.24, 0.50, b.u, D.deckY + 0.30, b.v, { tile: 1.0, radial: 14, name: 'pier-bollard' });
    addCyl(root, M.steelDark, 0.28, 0.28, 0.07, b.u, D.deckY + 0.585, b.v, { tile: 1.0, radial: 14, name: 'pier-bollard-cap' });
  }
  // 6) 펜더 파일(강쪽 바깥) 6기 — 수면 위로 1.05 m
  for (const f of pier.fenders) {
    addCyl(root, M.steelDark, 0.16, 0.16, 2.6, f.u, -0.25, f.v, { tile: 1.5, radial: 12, name: 'pier-fender-pile' });
  }
  // 7) 대합실 셸터 (목재 기둥 4 + 지붕)
  const sh = pier.shelter;
  for (const su of [-1, 1]) for (const sv of [-1, 1]) {
    addBox(root, M.woodDark, 0.16, sh.h, 0.16, sh.u + su * (sh.w / 2 - 0.25), D.deckY + sh.h / 2, sh.v + sv * (sh.d / 2 - 0.25), { tile: 1.5, name: 'pier-shelter-post' });
  }
  for (const su of [-1, 1]) addBox(root, M.woodDark, 0.14, 0.2, sh.d + 0.2, sh.u + su * (sh.w / 2 - 0.25), D.deckY + sh.h + 0.10, sh.v, { tile: 1.5, name: 'pier-shelter-beam' });
  addBox(root, M.wood, sh.w + 0.5, 0.13, sh.d + 0.5, sh.u, D.deckY + sh.h + 0.27, sh.v, { tile: 1.6, name: 'pier-shelter-roof' });
  for (let k = 0; k < 6; k++) addBox(root, M.woodDark, sh.w + 0.7, 0.05, 0.13, sh.u, D.deckY + sh.h + 0.36, sh.v - (sh.d + 0.3) / 2 + k * (sh.d + 0.3) / 5, { tile: 1.4, name: 'pier-shelter-slat' });
  // 8) 부잔교 안내 간판
  addPierSign(root, M, pier.dockSign.u, pier.dockSign.v, D.deckY, pier.dockSign.title, pier.dockSign.sub);
  // 9) 접속 도교 2줄은 월드 좌표 그룹으로 따로 빌드한다(부잔교 루트는 도크 로컬 좌표계) — buildTrails 참조
  return root;
}

export function buildTrails(trailsLayout, M) {
  const group = new THREE.Group();
  group.name = 'landscape-trails';
  // v3.6: 외곽 황토색을 쨍한 주황이 아닌 차분한 실제 마사토/황토 톤(muted ochre)으로 조정
  const clay = M.soil.clone();
  clay.color = new THREE.Color('#b18d69');     // 외곽 수변 황토·마사토 (muted ochre)
  clay.name = 'trail-clay';
  const clayDark = M.soil.clone();
  clayDark.color = new THREE.Color('#987b60'); // 지선·격자 마사토
  clayDark.name = 'trail-marl';
  // v3.6: 하부 강변 일주 산책로 · 북측 강변 경사로 — 노출 콘크리트 (맑은 회백색 · 텍스처 원색이 갈색이라 색지도는 빼고
  //  콘크리트 노멀맵의 거푸집 결만 남긴다 → 흙길과 확실히 구분되는 매끈한 콘크리트 도로면)
  const concrete = M.concrete.clone();
  concrete.map = null;
  concrete.color = new THREE.Color('#d9d7d2');
  concrete.roughness = 0.86;
  concrete.metalness = 0.0;
  concrete.name = 'trail-concrete';
  const mats = { granite: M.granite, clay, marl: clayDark, concrete };
  const buckets = { granite: new THREE.Group(), clay: new THREE.Group(), marl: new THREE.Group(), concrete: new THREE.Group(), curb: new THREE.Group(), shoulder: new THREE.Group(), pad: new THREE.Group() };
  buckets.granite.name = 'trail-body-granite';
  buckets.clay.name = 'trail-body-clay';
  buckets.marl.name = 'trail-body-marl';
  buckets.concrete.name = 'trail-body-concrete';
  buckets.curb.name = 'trail-curbs';
  buckets.shoulder.name = 'trail-shoulders';
  buckets.pad.name = 'trail-junction-pads';

  const T = trailsLayout.trails;
  let rampTrail = null;
  for (const t of T) {
    if (t.kind === 'ramp') rampTrail = t;                  // v3.6: 경사로는 일반 리본 빌더로 전개 + 아래에서 난간만 얹는다
    const bodyMat = t.surface === 'granite' ? 'granite' : t.surface === 'clay' ? 'clay' : t.surface === 'concrete' ? 'concrete' : 'marl';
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
    if (!(j.kind === 'trail' || j.kind === 'pier' || j.kind === 'deck')) continue;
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
  // ── v3.6: 북측 강변 콘크리트 경사로 난간 (경사면 본체·연석·어깨는 위 리본 빌더가 이미 전개) ──
  if (rampTrail) {
    const rr = buildNorthRampRail(rampTrail, M);
    if (rr) { group.add(rr); mergeStatic(rr); }
  }
  // ── v3.9.2: 선유도선착장 (빨간색 스케치 — 부잔교 + 접속 도교 2줄) ──
  if (trailsLayout.pier) {
    const pier = trailsLayout.pier;
    const pg = buildNorthPier(pier, M);      // 부잔교 본체 — 도크 로컬 좌표계
    group.add(pg);
    mergeStatic(pg);
    // 접속 도교 2줄 — 월드 좌표계(호안 착지점 원점)
    for (const b of pier.bridges) {
      const bg = buildPierBridge(b, pier, M);
      group.add(bg);
      mergeStatic(bg);
    }
    // 호안 안내판 — 서측 도교 착지 옆 호안 산책로 (월드 좌표계)
    const ss = pier.shoreSign;
    if (ss) {
      const sg2 = new THREE.Group();
      sg2.name = 'pier-sign-shore';
      sg2.position.set(ss.x, ss.y, ss.z);
      sg2.rotation.y = ss.rotY;
      addPierSign(sg2, M, 0, 0, 0, ss.title, ss.sub);
      group.add(sg2);
      mergeStatic(sg2);
    }
  }
  // ── v3.6: 정원 격벽 위 교행 덱 (시간의 정원 4본 · 수질정화원 2본) + 계단 ──────────────
  if (trailsLayout.wallDecks && trailsLayout.wallDecks.length) {
    const wdGroup = new THREE.Group(); wdGroup.name = 'trail-wall-decks';
    for (const d of trailsLayout.wallDecks) {
      const t = d.thick, top = d.topY;
      addBox(wdGroup, M.granite, d.len, t, d.width, d.cx, top - t / 2, d.cz, { tile: 2.2, ry: d.rot, name: 'wall-deck-' + d.id });
      // 양쪽 가장자리 낮은 연석 (0.12 × 0.07) — 덱 상면 위
      for (const sd of [-1, 1]) {
        const off = sd * (d.width / 2 - 0.075);
        const ox = d.cx + Math.sin(d.rot) * off, oz = d.cz + Math.cos(d.rot) * off;
        addBox(wdGroup, M.graniteDark, d.len, 0.07, 0.15, ox, top + 0.035, oz, { tile: 1.6, ry: d.rot, name: 'wall-deck-curb-' + d.id });
      }
    }
    mergeStatic(wdGroup);
    group.add(wdGroup);
    const wsGroup = new THREE.Group(); wsGroup.name = 'trail-wall-steps';
    for (const st of trailsLayout.steps) {
      addBox(wsGroup, M.graniteDark, st.along, st.h, st.across, st.cx, st.y, st.cz, { tile: 1.5, ry: st.rot, name: 'wall-step-' + st.id });
    }
    mergeStatic(wsGroup);
    group.add(wsGroup);
  }
  // ── v3.6: 남측 장애인주차장 (아스팔트 패드·구획선·볼라드·안내판) ──────────────────────
  let parkingGroup = null;
  if (trailsLayout.parking) {
    const pk = trailsLayout.parking;
    parkingGroup = new THREE.Group(); parkingGroup.name = 'parking-disabled';
    parkingGroup.position.set(pk.center[0], 0, pk.center[1]);
    parkingGroup.rotation.y = pk.rot;
    const padMat = M.concreteDark.clone(); padMat.color = new THREE.Color('#c4c2bb'); padMat.name = 'parking-pad-mat';
    const lineMat = new THREE.MeshStandardMaterial({ color: '#f4f2ea', roughness: 0.82, metalness: 0.0 });
    lineMat.name = 'parking-line-paint';
    const bandMat = new THREE.MeshStandardMaterial({ color: '#e8c23f', roughness: 0.7 });
    bandMat.name = 'parking-bollard-band';
    addBox(parkingGroup, padMat, pk.length, pk.padThick, pk.depth, 0, pk.topY - pk.padThick / 2, 0, { tile: 2.4, name: 'parking-pad' });
    const ap = pk.apron; const apLen = ap.v1 - ap.v0, apMid = (ap.v0 + ap.v1) / 2, apW = ap.u1 - ap.u0;
    addBox(parkingGroup, padMat, apW, 0.46, apLen, 0, ap.topY - 0.23, apMid, { tile: 2.4, name: 'parking-apron' });
    // 주차 구획선 — 세로 5줄 + 뒤쪽 가로 1줄
    const B = pk.bays; const vMid = (B.v0 + B.v1) / 2;
    for (const u of B.lineU) addBox(parkingGroup, lineMat, B.lineW, 0.02, B.bayD, u, pk.topY + 0.012, vMid, { tile: 1.0, name: 'parking-bay-line' });
    addBox(parkingGroup, lineMat, (B.lineU[B.lineU.length - 1] - B.lineU[0]) + B.lineW, 0.02, B.lineW, 0, pk.topY + 0.012, B.v1, { tile: 1.0, name: 'parking-bay-back' });
    // 볼라드 4기 (강관 0.075 m · 0.92 m · 황색 반사띠)
    for (const b of pk.bollards) {
      addCyl(parkingGroup, M.steelDark, b.r, b.r, b.h, b.u, 13.80 + b.h / 2, b.v, { tile: 1.0, radial: 12, name: 'parking-bollard' });
      addCyl(parkingGroup, bandMat, b.r + 0.012, b.r + 0.012, 0.10, b.u, 13.80 + b.h - 0.14, b.v, { tile: 1.0, radial: 12, name: 'parking-bollard-band' });
    }
    group.add(parkingGroup);
    mergeStatic(parkingGroup);
    // 안내판 — 월드 좌표 그룹
    if (pk.sign) {
      const sg = new THREE.Group(); sg.name = 'parking-sign';
      sg.position.set(pk.sign.x, pk.sign.baseY, pk.sign.z); sg.rotation.y = pk.sign.rotY;
      addPierSign(sg, M, 0, 0, 0, pk.sign.title, pk.sign.sub);
      group.add(sg);
      mergeStatic(sg);
    }
  }
  // 통계
  let tris = 0;
  group.traverse((o) => { if (o.isMesh && o.geometry && o.geometry.index) tris += o.geometry.index.count / 3; });
  return {
    group,
    materials: { clay, marl: clayDark, concrete },
    summary: {
      ready: true,
      drawGroups: group.children.length,
      triangles: Math.round(tris),
      trails: T.length,
    },
  };
}
