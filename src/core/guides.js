// 검수 가이드 — 좌표 그리드(20 m / 100 m) · 등고선 · 실측 앵커 검수 핀(라벨)
// 모두 토글 가능한 보조 레이어. 지형·수면 본체와 분리.

import * as THREE from 'three';
import { DATUM, WATER_Y, yFromEL } from '../config/datum.js';
import { getZoneAt, getHeightInZone, getGroundHeight, ZONE_RIVER } from '../terrain/heightQuery.js';

export function createGrid() {
  const group = new THREE.Group();
  group.name = 'guide-grid';
  const W = DATUM.world;
  const y = WATER_Y + 0.06;
  const major = [], minor = [];
  const x0 = Math.ceil(W.xmin / 20) * 20, z0 = Math.ceil(W.zmin / 20) * 20;
  for (let x = x0; x <= W.xmax; x += 20) {
    const arr = x % 100 === 0 ? major : minor;
    arr.push(x, y, W.zmin, x, y, W.zmax);
  }
  for (let z = z0; z <= W.zmax; z += 20) {
    const arr = z % 100 === 0 ? major : minor;
    arr.push(W.xmin, y, z, W.xmax, y, z);
  }
  const mk = (arr, opacity) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3));
    const m = new THREE.LineBasicMaterial({ color: '#5f7f8f', transparent: true, opacity, depthWrite: false });
    const l = new THREE.LineSegments(g, m);
    l.renderOrder = 2;
    return l;
  };
  const minorLines = mk(minor, 0.14);
  const majorLines = mk(major, 0.34);
  minorLines.name = 'grid_minor_20m';
  majorLines.name = 'grid_major_100m';
  group.add(minorLines, majorLines);

  // 원점(0,0) 십자 강조
  const cg = new THREE.BufferGeometry();
  cg.setAttribute('position', new THREE.Float32BufferAttribute([
    -18, y + 0.04, 0, 18, y + 0.04, 0,
    0, y + 0.04, -18, 0, y + 0.04, 18,
  ], 3));
  const cross = new THREE.LineSegments(cg, new THREE.LineBasicMaterial({ color: '#9a4b2c', transparent: true, opacity: 0.7, depthWrite: false }));
  cross.renderOrder = 2;
  group.add(cross);
  return group;
}

// 등고선 (marching squares) — 지반별 5 m 격자, EL 5.0 / 7.5 / 10.0 / 12.5 / 15.0 m
export function createContours(groundDefs) {
  const group = new THREE.Group();
  group.name = 'guide-contours';
  const LEVELS = [5.0, 7.5, 10.0, 12.5, 15.0].map((el) => yFromEL(el));
  const CELL = 5.0;
  const segments = [];
  let cells = 0;

  for (const def of groundDefs) {
    if (def.profile === 'park') continue; // 평탄면(y 일정) → 등고선 없음
    const b = def.bbox;
    const nx = Math.ceil((b.maxX - b.minX) / CELL);
    const nz = Math.ceil((b.maxZ - b.minZ) / CELL);
    // 격자 코너 높이 (지반 밖은 NaN)
    const hs = new Float32Array((nx + 1) * (nz + 1)).fill(NaN);
    for (let iz = 0; iz <= nz; iz++) {
      const z = b.minZ + iz * CELL;
      for (let ix = 0; ix <= nx; ix++) {
        const x = b.minX + ix * CELL;
        if (getZoneAt(x, z) === def.id) hs[iz * (nx + 1) + ix] = getHeightInZone(x, z, def.id);
      }
    }
    const at = (ix, iz) => hs[iz * (nx + 1) + ix];
    for (let iz = 0; iz < nz; iz++) {
      for (let ix = 0; ix < nx; ix++) {
        const h0 = at(ix, iz), h1 = at(ix + 1, iz), h2 = at(ix + 1, iz + 1), h3 = at(ix, iz + 1);
        if (Number.isNaN(h0) || Number.isNaN(h1) || Number.isNaN(h2) || Number.isNaN(h3)) continue;
        const mn = Math.min(h0, h1, h2, h3), mx = Math.max(h0, h1, h2, h3);
        if (mx - mn < 1e-4) continue;
        const xa = b.minX + ix * CELL, xb = xa + CELL, za = b.minZ + iz * CELL, zb = za + CELL;
        for (const L of LEVELS) {
          if (L <= mn || L >= mx) continue;
          const c = [];
          // edge 01 (bottom), 12 (right), 23 (top), 30 (left)
          if ((h0 < L) !== (h1 < L)) { const t = (L - h0) / (h1 - h0); c.push([xa + (xb - xa) * t, za]); }
          if ((h1 < L) !== (h2 < L)) { const t = (L - h1) / (h2 - h1); c.push([xb, za + (zb - za) * t]); }
          if ((h2 < L) !== (h3 < L)) { const t = (L - h2) / (h3 - h2); c.push([xb + (xa - xb) * t, zb]); }
          if ((h3 < L) !== (h0 < L)) { const t = (L - h3) / (h0 - h3); c.push([xa, zb + (za - zb) * t]); }
          if (c.length === 2) {
            segments.push(c[0][0], L + 0.06, c[0][1], c[1][0], L + 0.06, c[1][1]);
            cells++;
          } else if (c.length === 4) {
            segments.push(c[0][0], L + 0.06, c[0][1], c[1][0], L + 0.06, c[1][1]);
            segments.push(c[2][0], L + 0.06, c[2][1], c[3][0], L + 0.06, c[3][1]);
          }
        }
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(segments, 3));
  const m = new THREE.LineBasicMaterial({ color: '#5f5a48', transparent: true, opacity: 0.42, depthWrite: false });
  const lines = new THREE.LineSegments(g, m);
  lines.name = 'contours_EL_5_15';
  lines.renderOrder = 2;
  group.add(lines);
  group.userData = { segments, cells, levelsEL: [5.0, 7.5, 10.0, 12.5, 15.0] };
  return group;
}

const FONT_STACK = '"Noto Sans KR","Malgun Gothic","Apple SD Gothic Neo",system-ui,sans-serif';

function makeLabelSprite(text, opts = {}) {
  const {
    color = '#2c3438', border = 'rgba(60,75,85,0.45)', bg = 'rgba(255,255,255,0.92)',
    fontSize = 40, padX = 20, padY = 12, heightFactor = 0.024, accent = null,
  } = opts;
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  const font = `600 ${fontSize}px ${FONT_STACK}`;
  ctx.font = font;
  const tw = Math.ceil(ctx.measureText(text).width);
  canvas.width = tw + padX * 2 + (accent ? 20 : 0);
  canvas.height = fontSize + padY * 2;
  const c = canvas.getContext('2d');
  c.clearRect(0, 0, canvas.width, canvas.height);
  // pill
  const r = 18;
  c.beginPath();
  c.roundRect(1.5, 1.5, canvas.width - 3, canvas.height - 3, r);
  c.fillStyle = bg; c.fill();
  c.lineWidth = 3; c.strokeStyle = border; c.stroke();
  if (accent) { c.fillStyle = accent; c.fillRect(12, 14, 8, canvas.height - 28); }
  c.font = font;
  c.fillStyle = color;
  c.textBaseline = 'middle';
  c.textAlign = 'left';
  c.fillText(text, padX + (accent ? 14 : 0), canvas.height / 2 + 2);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: true, depthWrite: false, sizeAttenuation: true });
  const sprite = new THREE.Sprite(mat);
  sprite.userData.aspect = canvas.width / canvas.height;
  sprite.userData.heightFactor = heightFactor;
  sprite.renderOrder = 5;
  return sprite;
}

export function createMarkers(annotations) {
  const group = new THREE.Group();
  group.name = 'guide-anchor-markers';
  const labels = [];
  const pinMat = new THREE.MeshBasicMaterial({ color: '#b4512c' });
  const pinMatSlate = new THREE.MeshBasicMaterial({ color: '#3d5664' });
  const stemMat = new THREE.LineBasicMaterial({ color: '#7a5a44', transparent: true, opacity: 0.75 });

  const addPin = (x, z, label, opts = {}) => {
    const { kind = 'bridge', height = 15.0, priority = 50 } = opts;
    const gy = getZoneAt(x, z) === ZONE_RIVER ? WATER_Y : getGroundHeight(x, z);
    const mat = kind === 'origin' || kind === 'facility' ? pinMatSlate : pinMat;
    const head = new THREE.Mesh(new THREE.SphereGeometry(3.0, 12, 10), mat);
    head.position.set(x, gy + height, z);
    head.renderOrder = 4;
    group.add(head);
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.Float32BufferAttribute([x, gy + 0.15, z, x, gy + height - 2.0, z], 3));
    const stem = new THREE.Line(sg, stemMat);
    stem.renderOrder = 4;
    group.add(stem);
    // 바닥 링
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(4.6, 6.4, 28),
      new THREE.MeshBasicMaterial({ color: kind === 'origin' ? '#3d5664' : '#b4512c', transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, gy + 0.25, z);
    ring.renderOrder = 4;
    group.add(ring);

    const sp = makeLabelSprite(label, { accent: kind === 'origin' ? '#3d5664' : '#b4512c', heightFactor: 0.021 });
    sp.position.set(x, gy + height + 8.0, z);
    sp.center.set(0.5, 0.0);
    sp.userData.priority = priority;
    group.add(sp);
    labels.push(sp);
  };

  for (const a of annotations) addPin(a.x, a.z, a.label, { kind: a.kind, height: a.height, priority: a.priority });
  group.userData = { labels };
  return group;
}

// 라벨 스프라이트: 카메라 거리 비례 스케일 + 화면 겹침 시 우선순위 낮은 라벨 숨김
const _proj = new THREE.Vector3();
export function updateLabelScale(labels, camera, viewportW, viewportH) {
  camera.updateMatrixWorld();
  const order = labels.slice().sort((a, b) => (b.userData.priority || 0) - (a.userData.priority || 0));
  const placed = [];
  const tanHalf = Math.tan((camera.fov * Math.PI) / 360);
  for (const sp of order) {
    const d = camera.position.distanceTo(sp.position);
    const h = Math.max(4.0, d * sp.userData.heightFactor);
    sp.scale.set(h * sp.userData.aspect, h, 1);
    _proj.copy(sp.position).project(camera);
    if (_proj.z < -1 || _proj.z > 1 || Math.abs(_proj.x) > 1.08 || Math.abs(_proj.y) > 1.12) {
      sp.visible = false; continue;
    }
    const sx = (_proj.x * 0.5 + 0.5) * viewportW;
    const sy = (-_proj.y * 0.5 + 0.5) * viewportH;
    const pxH = (h / (2 * d * tanHalf)) * viewportH;
    const pxW = pxH * sp.userData.aspect;
    const rect = { x0: sx - pxW * 0.5 - 4, x1: sx + pxW * 0.5 + 4, y0: sy - pxH - 2, y1: sy + 2 };
    let hit = false;
    for (const r of placed) {
      if (rect.x0 < r.x1 && rect.x1 > r.x0 && rect.y0 < r.y1 && rect.y1 > r.y0) { hit = true; break; }
    }
    if (hit) { sp.visible = false; continue; }
    sp.visible = true;
    placed.push(rect);
  }
}
