// 선유도 v2 — 5단계(2037 미래형 확장): 한강 건너 네온 스카이라인 (Three.js 빌더)
//  · 배치 데이터: skylineLayout2037.js(순수 JS · 검증 가능) — 북안(합정·망원) 112동 + 남안(여의도·당산) 96동 + 랜드마크 5기.
//  · 저비용 고밀도: 본체·상부 셋백·크라운·안테나·수직 네온 엣지·홀로그램 링을 각각 InstancedMesh 1개씩으로 그린다.
//  · 고해상도 창문 발광 아틀라스(512×1024 · 16×32 창) + emissiveMap: 낮에는 유리·메탈, 밤·노을에는 창문·네온·비콘·링이 발광.
//  · setEra('2027') 이면 상위 그룹 전체를 숨긴다(자연형 선유도공원 그대로).

import * as THREE from 'three';
import { getSkyline2037 } from './skylineLayout2037.js';
import { getZoneAt } from '../terrain/heightQuery.js';

function makeWindowAtlas() {
  // 창문 그리드 8열 × 18층 — 멀리서도 뭉개지지 않는 큰 창살 + 층별 점등 리듬 (야간 네온 스카이라인)
  const W = 512, H = 1024, cols = 8, rows = 18;
  const cMap = document.createElement('canvas'); cMap.width = W; cMap.height = H;
  const cEmi = document.createElement('canvas'); cEmi.width = W; cEmi.height = H;
  const g = cMap.getContext('2d'), e = cEmi.getContext('2d');
  let s = 20370137;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const bg = g.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#3d6084'); bg.addColorStop(0.5, '#2e4c6c'); bg.addColorStop(1, '#243c56');
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  e.fillStyle = '#000'; e.fillRect(0, 0, W, H);
  const cw = W / cols, ch = H / rows;
  const litCols = ['#ffd9a0', '#ffe6c2', '#8fe6ff', '#6fd0ff', '#fff2e0', '#ffb9df', '#ffe08a', '#9be8ff'];
  for (let r = 0; r < rows; r++) {
    const y = r * ch;
    // 층 점등 패턴: 몇 개의 창이 이어서 켜진 "밴드" (사무실 층 느낌)
    const darkFloor = rnd() < 0.22;
    const bands = [];
    if (!darkFloor) {
      const n = 1 + Math.floor(rnd() * 2);
      for (let k = 0; k < n; k++) { const c0 = Math.floor(rnd() * cols); const w = 1 + Math.floor(rnd() * 3); bands.push([c0, w, litCols[Math.floor(rnd() * litCols.length)], 0.30 + rnd() * 0.34]); }
    }
    for (let c = 0; c < cols; c++) {
      const x = c * cw;
      const gl = g.createLinearGradient(x, y, x, y + ch);
      const t0 = 44 + Math.floor(rnd() * 22);
      gl.addColorStop(0, `rgba(${t0 + 22},${t0 + 52},${t0 + 82},0.95)`);
      gl.addColorStop(1, `rgba(${t0 - 10},${t0 + 20},${t0 + 48},0.95)`);
      g.fillStyle = gl; g.fillRect(x + 3, y + 4, cw - 6, ch - 8);
      // 멀리언 / 슬래브
      g.fillStyle = 'rgba(10,16,24,0.92)'; g.fillRect(x, y, 3, ch); g.fillRect(x + cw - 3, y, 3, ch); g.fillRect(x, y, cw, 5);
      let lit = null;
      for (const b of bands) { const c0 = b[0], w = b[1]; if (c >= c0 && c < c0 + w) { lit = b; break; } }
      if (lit) {
        g.globalAlpha = 0.32 + rnd() * 0.22; g.fillStyle = lit[2];
        g.fillRect(x + 5, y + 8, cw - 10, ch - 13);
        g.globalAlpha = 1;
        e.globalAlpha = lit[3] * (0.75 + rnd() * 0.35); e.fillStyle = lit[2];
        e.fillRect(x + 5, y + 8, cw - 10, ch - 13);
        e.globalAlpha = 1;
      }
    }
    g.fillStyle = 'rgba(8,12,18,0.8)'; g.fillRect(0, r * ch, W, 5);
    e.fillStyle = 'rgba(0,0,0,0.85)'; e.fillRect(0, r * ch, W, 5);
  }
  // LED 미디어 파사드 세로 네온 라인 (발광 맵 중심)
  for (let k = 0; k < 4; k++) {
    const x = Math.floor(rnd() * cols) * cw + cw * 0.5;
    const col = ['#21e6ff', '#ff3fd0', '#7dfcff', '#ffb347', '#8b7bff'][Math.floor(rnd() * 5)];
    g.globalAlpha = 0.3; g.fillStyle = col; g.fillRect(x - 2, 0, 4, H); g.globalAlpha = 1;
    e.globalAlpha = 0.55; e.fillStyle = col; e.fillRect(x - 2, 0, 4, H); e.globalAlpha = 1;
  }
  const tMap = new THREE.CanvasTexture(cMap); tMap.colorSpace = THREE.SRGBColorSpace; tMap.anisotropy = 4;
  const tEmi = new THREE.CanvasTexture(cEmi); tEmi.colorSpace = THREE.SRGBColorSpace; tEmi.anisotropy = 4;
  return { tMap, tEmi };
}

// 트위스트 타워용 비틀린 사각 프리즘 지오메트리
function twistBoxGeometry(w, h, d, twist, segs) {
  const g = new THREE.BoxGeometry(w, h, d, 1, segs || 28, 1);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const t = (y + h / 2) / h;
    const a = twist * t;
    const x = pos.getX(i), z = pos.getZ(i);
    const ca = Math.cos(a), sa = Math.sin(a);
    pos.setXYZ(i, x * ca - z * sa, y, x * sa + z * ca);
  }
  g.computeVertexNormals();
  return g;
}

// 부드러운 원형 발광 점 스프라이트 (사각형 포인트 방지)
function makeDotTexture() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 64;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 1, 32, 32, 31);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.32, 'rgba(255,255,255,0.85)');
  gr.addColorStop(0.7, 'rgba(255,255,255,0.22)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function buildSkyline2037() {
  const SK = getSkyline2037();
  const group = new THREE.Group();
  group.name = 'future-skyline-2037';

  // ── 재질: 유리 커튼월(창문 아틀라스) · 네온 · 크라운 · 안테나 · 링 ──────────────
  const atlas = makeWindowAtlas();
  const dotTex = makeDotTexture();
  const towerMat = new THREE.MeshStandardMaterial({
    map: atlas.tMap, emissiveMap: atlas.tEmi, emissive: new THREE.Color('#ffffff'), emissiveIntensity: 0.12,
    roughness: 0.34, metalness: 0.55, color: '#ffffff',
  });
  towerMat.name = 'sky-glass-windows';
  const crownMat = new THREE.MeshStandardMaterial({ color: '#9fb4c8', roughness: 0.3, metalness: 0.7, emissive: new THREE.Color('#2c6f8f'), emissiveIntensity: 0.15 });
  crownMat.name = 'sky-crown';
  const neonMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  neonMat.name = 'sky-neon-edges';
  const ringMat = new THREE.MeshBasicMaterial({ color: '#8df3ff', transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
  ringMat.name = 'sky-holo-rings';
  const antMat = new THREE.MeshStandardMaterial({ color: '#7f95aa', roughness: 0.5, metalness: 0.6 });
  antMat.name = 'sky-antenna';

  const unitBox = new THREE.BoxGeometry(1, 1, 1); unitBox.translate(0, 0.5, 0);
  const towers = SK.towers;
  const N = towers.length;

  // ── 1) 본체(하부 샤프트) · 2) 상부 셋백 · 3) 크라운 · 4) 안테나 · 5) 수직 네온 엣지 ──
  const bodyMesh = new THREE.InstancedMesh(unitBox, towerMat, N);
  const upperMesh = new THREE.InstancedMesh(unitBox, towerMat, N);
  const crownMesh = new THREE.InstancedMesh(unitBox, crownMat, N);
  const ants = towers.filter((t) => t.antenna > 0);
  const antennaMesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.5, 0.8, 1, 6), antMat, Math.max(1, ants.length));
  const neonMesh = new THREE.InstancedMesh(unitBox, neonMat, N * 2);
  const ringGeo = new THREE.TorusGeometry(1, 0.055, 8, 28); ringGeo.rotateX(Math.PI / 2);
  const ringTowers = towers.filter((t) => t.ring);
  const ringMesh = new THREE.InstancedMesh(ringGeo, ringMat, Math.max(1, ringTowers.length));
  bodyMesh.name = 'sky-tower-bodies'; upperMesh.name = 'sky-tower-upper'; crownMesh.name = 'sky-tower-crown';
  antennaMesh.name = 'sky-tower-antenna'; neonMesh.name = 'sky-tower-neon'; ringMesh.name = 'sky-tower-rings';

  const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), p3 = new THREE.Vector3(), s3 = new THREE.Vector3(), e = new THREE.Euler();
  const col = new THREE.Color(), c2 = new THREE.Color();
  let ai = 0, ri = 0;
  for (let i = 0; i < N; i++) {
    const t = towers[i];
    const hBody = t.h * t.setFrac, hUp = t.h - hBody;
    const ry = t.rot || 0;
    // 하부 샤프트
    e.set(0, ry, 0); q.setFromEuler(e);
    p3.set(t.x, t.baseY, t.z); s3.set(t.w, hBody, t.d);
    mtx.compose(p3, q, s3); bodyMesh.setMatrixAt(i, mtx);
    col.set(t.tint); bodyMesh.setColorAt(i, col);
    // 상부 셋백
    const upW = t.w * t.upScale, upD = t.d * t.upScale;
    p3.set(t.x, t.baseY + hBody, t.z); s3.set(upW, hUp, upD);
    mtx.compose(p3, q, s3); upperMesh.setMatrixAt(i, mtx);
    bodyMesh.getColorAt(i, col); upperMesh.setColorAt(i, col);
    // 크라운 캡
    const cy = t.crown ? t.baseY + t.h : t.baseY + t.h - 1.2;
    p3.set(t.x, cy, t.z); s3.set(t.crown ? upW * 0.72 : upW * 0.5, t.crown ? 4.2 : 1.4, t.crown ? upD * 0.72 : upD * 0.5);
    mtx.compose(p3, q, s3); crownMesh.setMatrixAt(i, mtx);
    // 안테나
    if (t.antenna > 0) {
      p3.set(t.x, cy + 3.6, t.z); s3.set(1.3, t.antenna, 1.3);
      mtx.compose(p3, q, s3); antennaMesh.setMatrixAt(ai++, mtx);
    }
    // 수직 네온 엣지 2줄 (서로 반대 모서리 · 전체 높이)
    const ox = t.w / 2 - 0.4, oz = t.d / 2 - 0.4;
    for (let k = 0; k < 2; k++) {
      const sx = k === 0 ? 1 : -1, sz = k === 0 ? 1 : -1;
      const lx = ox * sx, lz = oz * sz;
      const wx = t.x + lx * Math.cos(ry) + lz * Math.sin(ry);
      const wz = t.z - lx * Math.sin(ry) + lz * Math.cos(ry);
      p3.set(wx, t.baseY, wz); s3.set(1.15, t.h * 0.985, 1.15);
      mtx.compose(p3, q, s3); neonMesh.setMatrixAt(i * 2 + k, mtx);
      col.set(t.neon); neonMesh.setColorAt(i * 2 + k, col);
    }
    // 루프탑 홀로그램 링 (초고층)
    if (t.ring) {
      const rr = Math.max(upW, upD) * 1.15;
      p3.set(t.x, t.baseY + t.h + 9 + (i % 3) * 3, t.z); s3.set(rr, 1, rr);
      mtx.compose(p3, q, s3); ringMesh.setMatrixAt(ri++, mtx);
      c2.set(t.neon); ringMesh.setColorAt(ri - 1, c2);
    }
  }
  [bodyMesh, upperMesh, crownMesh, antennaMesh, neonMesh, ringMesh].forEach((m) => { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; m.frustumCulled = false; });
  antennaMesh.count = ants.length; ringMesh.count = ringTowers.length;
  group.add(bodyMesh, upperMesh, crownMesh, antennaMesh, neonMesh, ringMesh);

  // ── 6) 루프탑 항공장애등 · 워터프런트 라인 라이트 (Points 2개) ─────────────────────
  const beaconPos = new Float32Array((N + 5) * 3), beaconCol = new Float32Array((N + 5) * 3);
  towers.forEach((t, i) => {
    beaconPos[i * 3] = t.x; beaconPos[i * 3 + 1] = t.baseY + t.h + (t.antenna > 0 ? t.antenna + 3 : 5.5); beaconPos[i * 3 + 2] = t.z;
    beaconCol[i * 3] = 1.0; beaconCol[i * 3 + 1] = 0.24; beaconCol[i * 3 + 2] = 0.30;
  });
  SK.landmarks.forEach((m, k) => {
    const i = N + k;
    beaconPos[i * 3] = m.x; beaconPos[i * 3 + 1] = m.baseY + m.h + 8; beaconPos[i * 3 + 2] = m.z;
    beaconCol[i * 3] = 0.45; beaconCol[i * 3 + 1] = 0.95; beaconCol[i * 3 + 2] = 1.0;
  });
  const bGeo = new THREE.BufferGeometry();
  bGeo.setAttribute('position', new THREE.BufferAttribute(beaconPos, 3));
  bGeo.setAttribute('color', new THREE.BufferAttribute(beaconCol, 3));
  const beaconMat = new THREE.PointsMaterial({ size: 5.0, map: dotTex, alphaTest: 0.01, sizeAttenuation: true, vertexColors: true, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false });
  beaconMat.name = 'sky-beacons';
  const beacons = new THREE.Points(bGeo, beaconMat); beacons.name = 'sky-rooftop-beacons'; beacons.frustumCulled = false;
  group.add(beacons);

  // 한강 수면 위 도시 빛 반사 필드 — 스카이라인 앞 물가에 네온 빛기둥이 물결처럼 번진다(Points 1개 · 밤·노을 점등)
  {
    const palette = ['#21e6ff', '#ff3fd0', '#7dfcff', '#ffb347', '#8b7bff', '#39ffd0', '#ffd9a0'];
    const rows = [];
    let seed = 991; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    // 북안 군락 앞: x 140..1030 · z −150 … −430 (수역만)
    for (let x = 140; x <= 1030; x += 15) {
      const col = palette[Math.floor(rnd() * palette.length)];
      const n = 4 + Math.floor(rnd() * 4);
      for (let k = 0; k < n; k++) {
        const z = -140 - k * 52 - rnd() * 30;
        if (getZoneAt(x + (rnd() - 0.5) * 8, z) !== 'river') continue;
        rows.push([x + (rnd() - 0.5) * 10, 0.35, z, col, 0.75 + rnd() * 0.25]);
      }
    }
    // 남안 군락 앞: x 120..690 · z 270 … 470 (수역만)
    for (let x = 120; x <= 690; x += 15) {
      const col = palette[Math.floor(rnd() * palette.length)];
      const n = 3 + Math.floor(rnd() * 4);
      for (let k = 0; k < n; k++) {
        const z = 262 + k * 46 + rnd() * 26;
        if (getZoneAt(x + (rnd() - 0.5) * 8, z) !== 'river') continue;
        rows.push([x + (rnd() - 0.5) * 10, 0.35, z, col, 0.7 + rnd() * 0.3]);
      }
    }
    const pos = new Float32Array(rows.length * 3), cols = new Float32Array(rows.length * 3);
    const tmp = new THREE.Color();
    rows.forEach((r, i) => { pos[i * 3] = r[0]; pos[i * 3 + 1] = r[1]; pos[i * 3 + 2] = r[2]; tmp.set(r[3]); const f = r[4]; cols[i * 3] = tmp.r * f; cols[i * 3 + 1] = tmp.g * f; cols[i * 3 + 2] = tmp.b * f; });
    const g2 = new THREE.BufferGeometry(); g2.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g2.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    const wm = new THREE.PointsMaterial({ size: 13, map: dotTex, alphaTest: 0.01, sizeAttenuation: true, vertexColors: true, transparent: true, opacity: 0.0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false });
    wm.name = 'sky-water-reflections';
    const wp = new THREE.Points(g2, wm); wp.name = 'sky-water-reflection-points'; wp.frustumCulled = false;
    group.add(wp);
    var waterLights = wp, waterLightsMat = wm;
  }

  // ── 7) 랜드마크 5기 (파크원 스타일 듀오 · IFC 트리오 · 63 골드 · 트위스트 · 니들 스파이어) ──
  const lmGroup = new THREE.Group(); lmGroup.name = 'sky-landmarks';
  const lmGlass = new THREE.MeshStandardMaterial({ map: atlas.tMap, emissiveMap: atlas.tEmi, emissive: new THREE.Color('#ffffff'), emissiveIntensity: 0.12, roughness: 0.28, metalness: 0.62 });
  lmGlass.name = 'sky-landmark-glass';
  const lmGold = new THREE.MeshStandardMaterial({ color: '#d9a94e', roughness: 0.24, metalness: 0.82, emissive: new THREE.Color('#ffb347'), emissiveIntensity: 0.05 });
  lmGold.name = 'sky-landmark-gold';
  const lmNeon = new THREE.MeshBasicMaterial({ color: '#7dfcff', transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  lmNeon.name = 'sky-landmark-neon';
  const lmStems = [];
  const addLmBox = (mat, w, h, d, x, y, z, ry) => {
    const m = new THREE.Mesh(unitBox, mat);
    m.position.set(x, y, z); m.scale.set(w, h, d); m.rotation.y = ry || 0;
    lmGroup.add(m); return m;
  };
  const addStem = (x, y0, y1, z, sx, sz, mat) => {
    const m = new THREE.Mesh(unitBox, mat || lmNeon);
    m.position.set(x, y0, z); m.scale.set(sx, y1 - y0, sz || sx);
    lmGroup.add(m); return m;
  };
  for (const m of SK.landmarks) {
    const { x, z, baseY } = m;
    if (m.kind === 'twin') {
      addLmBox(lmGlass, m.w, m.h, m.d, x - m.w * 0.62, baseY, z, 0);
      addLmBox(lmGlass, m.w * 0.86, m.h2, m.d * 0.9, x + m.w * 0.62, baseY, z, 0);
      addLmBox(crownMat, m.w * 0.9, 4.5, m.d * 0.9, x - m.w * 0.62, baseY + m.h, z, 0);
      addLmBox(crownMat, m.w * 0.78, 4.5, m.d * 0.8, x + m.w * 0.62, baseY + m.h2, z, 0);
      // 스카이 브리지 (두 타워 70% 높이)
      addLmBox(lmNeon, m.w * 1.24 + 3, 2.6, 3.2, x, baseY + m.h * 0.70, z, 0);
      addStem(x - m.w * 0.62 - m.w * 0.42, baseY, baseY + m.h, z, 1.3, 1.3, lmNeon);
      addStem(x + m.w * 0.62 + m.w * 0.34, baseY, baseY + m.h2, z, 1.3, 1.3, lmNeon);
      addStem(x - m.w * 0.62, baseY + m.h, baseY + m.h + 26, z, 1.1, 1.1, antMat);
      addStem(x + m.w * 0.62, baseY + m.h2, baseY + m.h2 + 20, z, 1.1, 1.1, antMat);
      lmStems.push([x - m.w * 0.62, baseY + m.h + 27, z], [x + m.w * 0.62, baseY + m.h2 + 21, z]);
    } else if (m.kind === 'trio') {
      const off = [[-m.w * 1.15, -m.d * 1.15, m.h], [m.w * 0.25, -m.d * 0.9, m.h * 0.9], [m.w * 1.2, m.d * 0.8, m.h2]];
      off.forEach(([ox, oz, hh], k) => {
        addLmBox(lmGlass, m.w * (k === 0 ? 1.15 : 0.98), hh, m.d, x + ox, baseY, z + oz, 0);
        addLmBox(crownMat, m.w * 0.74, 4.0, m.d * 0.74, x + ox, baseY + hh, z + oz, 0);
        addStem(x + ox - m.w * 0.52, baseY, baseY + hh, z + oz, 1.2, 1.2, lmNeon);
        addStem(x + ox, baseY + hh, baseY + hh + 16 + k * 4, z + oz, 1.0, 1.0, antMat);
        lmStems.push([x + ox, baseY + hh + 17 + k * 4, z + oz]);
      });
    } else if (m.kind === 'gold') {
      const geo = new THREE.CylinderGeometry(m.w * 0.16, m.w * 0.66, m.h, 4, 1);
      const mesh = new THREE.Mesh(geo, lmGold);
      mesh.position.set(x, baseY + m.h / 2, z); mesh.rotation.y = Math.PI / 4; mesh.name = 'lm-gold63';
      lmGroup.add(mesh);
      addStem(x, baseY + m.h, baseY + m.h + 30, z, 1.6, 1.6, lmGold);
      addStem(x - 0.2, baseY + 2, baseY + m.h, z, 1.2, 1.2, lmNeon);
      lmStems.push([x, baseY + m.h + 31, z]);
    } else if (m.kind === 'twist') {
      const geo = twistBoxGeometry(m.w, m.h, m.d, 1.45, 30);
      const mesh = new THREE.Mesh(geo, lmGlass);
      mesh.position.set(x, baseY + m.h / 2, z); mesh.name = 'lm-twist';
      lmGroup.add(mesh);
      addStem(x, baseY + m.h, baseY + m.h + 34, z, 1.6, 1.6, antMat);
      addStem(x - m.w * 0.52, baseY, baseY + m.h, z, 1.3, 1.3, lmNeon);
      addStem(x + m.w * 0.52, baseY, baseY + m.h, z, 1.3, 1.3, lmNeon);
      lmStems.push([x, baseY + m.h + 35, z]);
    } else if (m.kind === 'spire') {
      const geo = new THREE.CylinderGeometry(1.6, m.w * 0.62, m.h * 0.72, 6, 1);
      const mesh = new THREE.Mesh(geo, lmGlass);
      mesh.position.set(x, baseY + m.h * 0.36, z); mesh.name = 'lm-spire';
      lmGroup.add(mesh);
      addStem(x, baseY + m.h * 0.72, baseY + m.h + 22, z, 1.4, 1.4, antMat);
      addStem(x - 0.3, baseY + 2, baseY + m.h * 0.72, z, 1.2, 1.2, lmNeon);
      lmStems.push([x, baseY + m.h + 23, z]);
    }
  }
  group.add(lmGroup);

  // 랜드마크 꼭대기 비콘 (Points 1개)
  {
    const pos = new Float32Array(lmStems.length * 3), cols = new Float32Array(lmStems.length * 3);
    lmStems.forEach((s, i) => { pos[i * 3] = s[0]; pos[i * 3 + 1] = s[1]; pos[i * 3 + 2] = s[2]; cols[i * 3] = 0.5; cols[i * 3 + 1] = 0.95; cols[i * 3 + 2] = 1.0; });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    const pm = new THREE.PointsMaterial({ size: 10, map: dotTex, alphaTest: 0.01, sizeAttenuation: true, vertexColors: true, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false });
    pm.name = 'sky-landmark-beacons';
    const pts = new THREE.Points(g, pm); pts.name = 'sky-landmark-beacon-points'; pts.frustumCulled = false;
    group.add(pts);
  }

  // ── 시간대·야간 반응 ──────────────────────────────────────────────────────
  let nightCur = 0;        // 0(낮) → 1(밤)
  function setNight(n) {
    nightCur = Math.max(0, Math.min(1, n));
    towerMat.emissiveIntensity = 0.06 + 0.78 * nightCur;
    lmGlass.emissiveIntensity = 0.06 + 0.78 * nightCur;
    lmGold.emissiveIntensity = 0.05 + 0.75 * nightCur;
    crownMat.emissiveIntensity = 0.10 + 0.85 * nightCur;
    neonMat.opacity = 0.14 + 0.72 * nightCur;
    lmNeon.opacity = 0.18 + 0.68 * nightCur;
    ringMat.opacity = 0.80 * nightCur;
    ringMesh.visible = nightCur > 0.04;
    waterLightsMat.opacity = 0.9 * nightCur;
    waterLights.visible = nightCur > 0.04;
    beaconMat.opacity = 0.30 + 0.70 * nightCur;
  }
  function update(t, night) {
    setNight(night);
    // 비콘 점멸 · 홀로그램 링 회전 · 수면 라이트 일렁임
    beaconMat.size = 4.2 + 1.8 * nightCur + 0.9 * Math.sin(t * 2.6);
    ringMat.opacity = nightCur * (0.72 + 0.22 * Math.sin(t * 1.8));
    if (ringMesh.count) {
      // 개별 인스턴스 회전은 생략(가벼움) — 전체 스케일 미세 호흡
      const sc = 1 + 0.03 * Math.sin(t * 1.4);
      ringMesh.scale.set(sc, 1, sc);
    }
    waterLightsMat.size = 13.5 + 2.6 * Math.sin(t * 1.1);
  }
  setNight(0);

  return {
    group, update, setNight,
    snapshot: () => ({
      towers: SK.counts.towers, landmarks: SK.counts.landmarks, north: SK.counts.north, south: SK.counts.south,
      tall: SK.counts.tall, heightMin: SK.counts.heightMin, heightMax: SK.counts.heightMax,
      rings: ringTowers.length, antennas: ants.length, beacons: towers.length,
      bridgeClearMin: SK.bridgeClearMin, islandClearMin: SK.islandClearMin, waterOrOff: SK.waterOrOff,
      night: +nightCur.toFixed(3), emissive: +towerMat.emissiveIntensity.toFixed(3), neonOpacity: +neonMat.opacity.toFixed(3),
      meshes: 13, instanced: 6,
    }),
    materials: { towerMat, neonMat, ringMat, crownMat, lmGold },
  };
}
