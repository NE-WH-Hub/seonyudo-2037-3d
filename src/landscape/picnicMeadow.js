// 선유도 v2 — 4단계 추가 요청: 「피크닉 잔디밭 & 꽃밭(picnicMeadow)」 Three.js 빌더
//  · 형상·배치는 picnicMeadowLayout.js 단일 계산. 여기서는 메시·인스턴싱만 전개.
//  · 구성: 깎은 잔디밭(밝은 잔디 결) · 곡선 꽃밭 4개소(라벤더·코스모스·튤립·들꽃 — 인스턴스 꽃/잎/이삭) · 돗자리 8장(패브릭 아틀라스)
//          · 트레이 테이블·바구니·보온병·과일·쿠션 · 삼각 그늘막 · 돔 텐트 · 우드 쉼터(기존 퍼걸러 옆) · 디딤돌 오솔길 4줄
//          · 볼라드 정원등 8기 + 스트링 라이트 3줄(전구 34) — 밤 점등(userData.nightGlow)

import * as THREE from 'three';
import { addBox, addCyl, addBeam, mergeStatic } from '../buildings/buildKit.js';
import { BLANKET_PATTERNS } from './picnicMeadowLayout.js';

const GROUND = 13.80;

function makeLawnTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#86bb56';
  g.fillRect(0, 0, 256, 256);
  // 깎은 잔디 결 (교대 줄무늬 + 잔디 입자)
  for (let i = 0; i < 8; i++) {
    g.fillStyle = i % 2 ? 'rgba(255,255,255,0.075)' : 'rgba(30,70,20,0.075)';
    g.fillRect(0, i * 32, 256, 32);
  }
  let s = 4711;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  for (let k = 0; k < 9000; k++) {
    const x = rnd() * 256, y = rnd() * 256;
    const l = rnd();
    g.strokeStyle = l > 0.5 ? 'rgba(180,225,130,0.20)' : 'rgba(50,95,36,0.20)';
    g.lineWidth = 1;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd() - 0.5) * 2, y - 2 - rnd() * 3); g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

// 돗자리 8패턴 아틀라스 (4×2 · 128×128 셀)
function makeBlanketAtlas() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 256;
  const g = c.getContext('2d');
  const cell = 128;
  function gingham(x0, y0, colA, colB, colMix, n) {
    g.fillStyle = colA; g.fillRect(x0, y0, cell, cell);
    const w = cell / n;
    g.fillStyle = colB;
    for (let i = 0; i < n; i += 2) g.fillRect(x0 + i * w, y0, w, cell);
    g.fillStyle = colMix;
    for (let j = 0; j < n; j += 2) g.fillRect(x0, y0 + j * w, cell, w);
    g.globalAlpha = 0.55; g.fillStyle = colB;
    for (let i = 0; i < n; i += 2) for (let j = 0; j < n; j += 2) g.fillRect(x0 + i * w, y0 + j * w, w, w);
    g.globalAlpha = 1;
    // 직조 질감
    g.strokeStyle = 'rgba(255,255,255,0.07)'; g.lineWidth = 1;
    for (let k = 0; k < cell; k += 4) { g.beginPath(); g.moveTo(x0, y0 + k); g.lineTo(x0 + cell, y0 + k); g.stroke(); }
  }
  function solid(x0, y0, base, stripe) {
    g.fillStyle = base; g.fillRect(x0, y0, cell, cell);
    g.fillStyle = stripe;
    for (let k = 0; k < cell; k += 22) g.fillRect(x0, y0 + k, cell, 3);
    g.fillStyle = 'rgba(0,0,0,0.06)';
    for (let k = 0; k < cell; k += 16) g.fillRect(x0 + k, y0, 2, cell);
  }
  // 타일 순서: gingham_red, gingham_yellow, sage, cream | terracotta, lavender, bluegingham, olive
  gingham(0, 0, '#f6e9e0', '#c8473b', '#e59a8d', 8);
  gingham(128, 0, '#fbf3d8', '#e7b73c', '#f4d98d', 8);
  solid(256, 0, '#a8bf9b', '#93ad86');
  solid(384, 0, '#f4ecd9', '#e8dcc2');
  solid(0, 128, '#c97a58', '#b96a49');
  solid(128, 128, '#b9a6d0', '#a895c2');
  gingham(256, 128, '#e9f0f6', '#5b8db8', '#a9c6de', 8);
  solid(384, 128, '#8d9a6b', '#7e8b5d');
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function hsl(h, s, l) { return new THREE.Color().setHSL(((h % 360) + 360) % 360 / 360, s, l); }

function shapeFromPoly(poly, y) {
  const sh = new THREE.Shape();
  poly.forEach((p, i) => { if (i === 0) sh.moveTo(p[0], -p[1]); else sh.lineTo(p[0], -p[1]); });
  sh.closePath();
  const geo = new THREE.ShapeGeometry(sh, 1);
  const pos = geo.attributes.position, uv = geo.attributes.uv;
  // ShapeGeometry: (x, y, 0) → rotateX(−90°) 후 (x, 0, y)?  y 는 −z 로 넣었으므로 월드 z = −shapeY
  for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i) / 2.4, -pos.getY(i) / 2.4);
  geo.rotateX(-Math.PI / 2);   // shape (x, y) → world (x, 0, −y) = (x, 0, z)
  geo.translate(0, y, 0);
  geo.computeVertexNormals();
  return geo;
}

function ellipseBlob(cx, cz, rx, rz, rot, y, n, wobble, seed) {
  const pts = [];
  let s = seed;
  for (let i = 0; i < n; i++) {
    const th = (i / n) * Math.PI * 2;
    s = (s * 1664525 + 1013904223) >>> 0;
    const k = 1 + wobble * Math.sin(th * 3 + seed) * 0.5 + wobble * 0.5 * Math.sin(th * 5 + seed * 0.7);
    const lu = Math.cos(th) * rx * k, lv = Math.sin(th) * rz * k;
    pts.push([cx + lu * Math.cos(rot) - lv * Math.sin(rot), cz + lu * Math.sin(rot) + lv * Math.cos(rot)]);
  }
  return shapeFromPoly(pts, y);
}

export function buildPicnicMeadow(layout, models, M) {
  const W = layout;
  const group = new THREE.Group();
  group.name = 'zones-picnicMeadow';

  // ── 재질 ────────────────────────────────────────────────────────────────
  const lawnTex = makeLawnTexture();
  const lawnMat = new THREE.MeshStandardMaterial({ map: lawnTex, color: '#ffffff', roughness: 0.95, metalness: 0.0 });
  lawnMat.name = 'pm-lawn';
  lawnMat.userData.seasonRole = 'picnicLawn';
  const soilMat = M.soil.clone(); soilMat.color = new THREE.Color('#5c4636'); soilMat.name = 'pm-bed-soil';
  const tuftMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9, metalness: 0.0 });
  tuftMat.name = 'pm-flower-tuft';
  tuftMat.userData.seasonRole = 'flowerTuft';
  const bloomMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.72, metalness: 0.0 });
  bloomMat.name = 'pm-bloom';
  bloomMat.userData.seasonRole = 'picnicBloom';
  const spikeMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.78, metalness: 0.0 });
  spikeMat.name = 'pm-bloom-spike';
  spikeMat.userData.seasonRole = 'picnicBloom';
  const blanketMat = new THREE.MeshStandardMaterial({ map: makeBlanketAtlas(), roughness: 0.94, metalness: 0.0, side: THREE.DoubleSide });
  blanketMat.name = 'pm-blanket';
  const clothMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.92, metalness: 0.0 });
  clothMat.name = 'pm-cloth';    // 쿠션·돗자리 소품 천
  const fruitMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.5, metalness: 0.0 });
  fruitMat.name = 'pm-fruit';
  const glowMat = new THREE.MeshStandardMaterial({ color: '#ffeccb', emissive: new THREE.Color('#ffd08a'), emissiveIntensity: 0.32, roughness: 0.4 });
  glowMat.name = 'pm-lantern-glow';
  glowMat.userData.nightGlow = { day: 0.32, night: 2.5 };
  const bulbMat = new THREE.MeshStandardMaterial({ color: '#fff1d0', emissive: new THREE.Color('#ffe0a0'), emissiveIntensity: 0.22, roughness: 0.35 });
  bulbMat.name = 'pm-string-bulb';
  bulbMat.userData.nightGlow = { day: 0.22, night: 3.0 };
  // 그늘막·텐트 캔버스 (크림 + 스트라이프 / 솔기)
  function canvasTex(kind) {
    const c = document.createElement('canvas'); c.width = 128; c.height = 128;
    const g = c.getContext('2d');
    if (kind === 'sail') {
      g.fillStyle = '#f4ead6'; g.fillRect(0, 0, 128, 128);
      g.fillStyle = '#d9a066';
      for (let i = 0; i < 4; i++) g.fillRect(i * 32 + 16, 0, 14, 128);
    } else if (kind === 'tent') {
      g.fillStyle = '#e9dcc3'; g.fillRect(0, 0, 128, 128);
      g.strokeStyle = 'rgba(120,95,70,0.35)'; g.lineWidth = 2;
      for (let i = 0; i < 128; i += 22) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 128); g.stroke(); }
      g.fillStyle = 'rgba(180,140,95,0.35)'; g.fillRect(0, 86, 128, 8);
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  }
  const sailMat = new THREE.MeshStandardMaterial({ map: canvasTex('sail'), side: THREE.DoubleSide, roughness: 0.9 });
  sailMat.name = 'pm-sunshade-sail';
  const tentMat = new THREE.MeshStandardMaterial({ map: canvasTex('tent'), roughness: 0.88 });
  tentMat.name = 'pm-tent-canvas';
  const stoneMat = new THREE.MeshStandardMaterial({ color: '#c9c3b4', roughness: 0.92, metalness: 0.0 });
  stoneMat.name = 'pm-stepping-stone';
  const darkMat = new THREE.MeshStandardMaterial({ color: '#3a332c', roughness: 0.9 });
  darkMat.name = 'pm-dark';

  // ── 1) 피크닉 잔디 (밝고 매끈한 깎은 잔디) ────────────────────────────────────
  {
    const geo = shapeFromPoly(W.lawnCore, W.groundY + 0.024);
    const m = new THREE.Mesh(geo, lawnMat);
    m.name = 'pm-lawn-surface';
    m.receiveShadow = false;
    group.add(m);
  }
  // 화단 흙(멀치) 바닥
  {
    const g = new THREE.Group(); g.name = 'pm-bed-soil';
    W.beds.forEach((b, i) => {
      const geo = ellipseBlob(b.x, b.z, b.rx + 0.22, b.rz + 0.22, b.rot, W.groundY + 0.035, 26, 0.10, 311 + i * 7);
      const m = new THREE.Mesh(geo, soilMat);
      m.name = 'pm-bed-' + b.species;
      g.add(m);
    });
    group.add(g);
  }

  // ── 2) 꽃밭 인스턴스 (잎 다발 · 꽃 · 꽃이삭) ──────────────────────────────────
  {
    const tufts = [], blooms = [], spikes = [];
    W.beds.forEach((b) => {
      for (const t of b.tufts) tufts.push(t);
      for (const t of b.blooms) blooms.push(Object.assign({ bed: b.species }, t));
      for (const t of b.spikes) spikes.push(Object.assign({ bed: b.species }, t));
    });
    const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), p3 = new THREE.Vector3(), s3 = new THREE.Vector3(), e = new THREE.Euler();
    const col = new THREE.Color();
    // 잎 다발 (낮은 돔)
    {
      const geo = new THREE.IcosahedronGeometry(1, 0);
      const inst = new THREE.InstancedMesh(geo, tuftMat, tufts.length);
      inst.name = 'pm-flower-tufts-' + tufts.length;
      tufts.forEach((t, i) => {
        e.set(0, i * 1.37, 0); q.setFromEuler(e);
        p3.set(t.x, W.groundY + 0.05 + t.h * 0.32, t.z); s3.set(t.s, t.h * 0.62, t.s);
        mtx.compose(p3, q, s3); inst.setMatrixAt(i, mtx);
        col.setHSL(0.27 + ((i * 7) % 10) * 0.006, 0.50, 0.23 + ((i * 3) % 7) * 0.016);
        inst.setColorAt(i, col);
      });
      inst.instanceMatrix.needsUpdate = true; if (inst.instanceColor) inst.instanceColor.needsUpdate = true; inst.frustumCulled = false;
      group.add(inst);
    }
    // 꽃 (코스모스·들꽃) — 납작한 구
    {
      const geo = new THREE.IcosahedronGeometry(1, 0);
      const inst = new THREE.InstancedMesh(geo, bloomMat, blooms.length);
      inst.name = 'pm-blooms-' + blooms.length;
      blooms.forEach((b, i) => {
        e.set(0.2 * Math.sin(i), i * 2.1, 0.2 * Math.cos(i * 1.3)); q.setFromEuler(e);
        p3.set(b.x, b.y, b.z); s3.set(b.s, b.s * 0.42, b.s);
        mtx.compose(p3, q, s3); inst.setMatrixAt(i, mtx);
        if (b.species === 'cosmos') {
          const t = b.tone;
          if (t < 0.38) col.set('#f486b8'); else if (t < 0.66) col.set('#f9b6d2'); else if (t < 0.84) col.set('#ffffff'); else col.set('#c2437f');
        } else {
          const t = b.tone;
          if (t < 0.25) col.set('#f7d94a'); else if (t < 0.5) col.set('#ffffff'); else if (t < 0.72) col.set('#b07fe0'); else if (t < 0.88) col.set('#f28a3c'); else col.set('#e25a6a');
        }
        inst.setColorAt(i, col);
      });
      inst.instanceMatrix.needsUpdate = true; if (inst.instanceColor) inst.instanceColor.needsUpdate = true; inst.frustumCulled = false;
      group.add(inst);
    }
    // 꽃이삭 (라벤더·튤립) — 원뿔
    {
      const geo = new THREE.ConeGeometry(1, 1, 5); geo.translate(0, 0.5, 0);
      const inst = new THREE.InstancedMesh(geo, spikeMat, spikes.length);
      inst.name = 'pm-spikes-' + spikes.length;
      spikes.forEach((s, i) => {
        e.set(0.08 * Math.sin(i * 1.7), i * 0.9, 0.08 * Math.cos(i)); q.setFromEuler(e);
        p3.set(s.x, W.groundY + 0.16 + (s.species === 'lavender' ? 0.12 : 0.08), s.z);
        const hh = s.species === 'lavender' ? s.h + 0.16 : s.h * 1.15;
        s3.set(s.r, hh, s.r);
        mtx.compose(p3, q, s3); inst.setMatrixAt(i, mtx);
        if (s.species === 'lavender') {
          col.setHSL(0.74 + s.tone * 0.05, 0.46 + s.tone * 0.12, 0.52 + s.tone * 0.12);
        } else {
          const t = s.tone;
          if (t < 0.3) col.set('#e8463a'); else if (t < 0.55) col.set('#f28a2e'); else if (t < 0.78) col.set('#f6c93c'); else col.set('#ef7ba8');
        }
        inst.setColorAt(i, col);
      });
      inst.instanceMatrix.needsUpdate = true; if (inst.instanceColor) inst.instanceColor.needsUpdate = true; inst.frustumCulled = false;
      group.add(inst);
    }
  }

  // ── 3) 돗자리 8장 (패브릭 아틀라스 · 한 메시) ─────────────────────────────────
  {
    const pos = [], uv = [], nor = [], idx = [];
    const NX = 6, NY = 5;
    W.blankets.forEach((b, bi) => {
      const tile = BLANKET_PATTERNS.indexOf(b.pattern) % 8;
      const tx = tile % 4, ty = Math.floor(tile / 4);
      const co = Math.cos(b.rot), si = Math.sin(b.rot);
      const base = pos.length / 3;
      for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
        const u = i / (NX - 1), v = j / (NY - 1);
        const lu = (u - 0.5) * b.w, lv = (v - 0.5) * b.d;
        // 살짝 물결·모서리 들뜸
        const edge = Math.min(u, 1 - u, v, 1 - v) < 0.01 ? 1 : 0;
        const y = W.groundY + 0.048 + 0.018 * Math.sin(u * 9 + bi) * Math.sin(v * 7 + bi * 2) + edge * 0.012;
        const x = b.x + lu * co - lv * si, z = b.z + lu * si + lv * co;
        pos.push(x, y, z); nor.push(0, 1, 0);
        uv.push((tx + 0.02 + u * 0.96) / 4, 1 - (ty + 0.98 - v * 0.96) / 2);
      }
      for (let j = 0; j < NY - 1; j++) for (let i = 0; i < NX - 1; i++) {
        const a = base + j * NX + i, c = a + 1, d = a + NX, e = d + 1;
        idx.push(a, d, c, c, d, e);
      }
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, blanketMat); m.name = 'pm-blankets-' + W.blankets.length;
    group.add(m);
  }

  // ── 4) 피크닉 소품: 트레이 테이블 · 바구니 · 보드 · 보온병 · 쿠션 · 과일 ──────
  const lightPoints = [];
  {
    const woodG = new THREE.Group(); woodG.name = 'pm-picnic-wood';
    const metalG = new THREE.Group(); metalG.name = 'pm-picnic-metal';
    const cushions = [], fruits = [];
    const cushionCols = ['#d8694a', '#e9c768', '#7fa5c4', '#b9a6d0'];
    for (const bl of W.blankets) {
      const yTop = W.groundY + 0.06;
      for (const p of bl.props) {
        if (p.kind === 'tray') {
          // 낮은 원목 트레이 테이블
          addBox(woodG, M.wood, 0.66, 0.055, 0.44, p.x, yTop + 0.115, p.z, { tile: 0.9, ry: -p.rot, name: 'pm-tray-top' });
          for (const su of [-1, 1]) for (const sv of [-1, 1]) {
            const ox = su * 0.25, oz = sv * 0.15;
            const wx = p.x + ox * Math.cos(p.rot) + oz * Math.sin(p.rot), wz = p.z - ox * Math.sin(p.rot) + oz * Math.cos(p.rot);
            addBox(woodG, M.woodDark, 0.055, 0.095, 0.055, wx, yTop + 0.0475, wz, { tile: 0.7, ry: -p.rot, name: 'pm-tray-leg' });
          }
        } else if (p.kind === 'basket') {
          addBox(woodG, M.woodWarm, 0.46, 0.24, 0.32, p.x, yTop + 0.12, p.z, { tile: 0.8, ry: -p.rot, name: 'pm-basket' });
          addBox(woodG, M.woodDark, 0.48, 0.035, 0.34, p.x, yTop + 0.245, p.z, { tile: 0.8, ry: -p.rot, name: 'pm-basket-rim' });
          // 손잡이 아치
          const co = Math.cos(p.rot), si = Math.sin(p.rot);
          const hl = 0.19, hh = 0.24;
          const A = [p.x - hl * co, yTop + 0.26, p.z + hl * si], B = [p.x + hl * co, yTop + 0.26, p.z - hl * si];
          const Mm = [p.x, yTop + 0.26 + hh, p.z];
          addBeam(woodG, M.woodDark, A, Mm, 0.045, 0.035, { tile: 0.7, name: 'pm-basket-handle' });
          addBeam(woodG, M.woodDark, Mm, B, 0.045, 0.035, { tile: 0.7, name: 'pm-basket-handle' });
        } else if (p.kind === 'board') {
          addBox(woodG, M.woodWarm, 0.56, 0.03, 0.38, p.x, yTop + 0.035, p.z, { tile: 0.8, ry: -p.rot, name: 'pm-board' });
        } else if (p.kind === 'thermos') {
          addCyl(metalG, M.steelSilver, 0.048, 0.052, 0.25, p.x, yTop + 0.125, p.z, { radial: 10, tile: 0.6, name: 'pm-thermos' });
          addCyl(metalG, M.steelDark, 0.036, 0.04, 0.055, p.x, yTop + 0.277, p.z, { radial: 10, tile: 0.6, name: 'pm-thermos-cap' });
        } else if (p.kind === 'cushion') {
          cushions.push({ x: p.x, z: p.z, rot: p.rot, y: yTop + 0.046, color: cushionCols[p.color % cushionCols.length] });
        }
      }
    }
    mergeStatic(woodG); group.add(woodG);
    mergeStatic(metalG); group.add(metalG);
    // 쿠션 인스턴스
    {
      const geo = new THREE.BoxGeometry(0.42, 0.095, 0.42, 1, 1, 1);
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
        // 둥근 쿠션 느낌: 모서리 쪽을 살짝 오므림
        const k = 1 - 0.10 * (Math.abs(x) > 0.2 && Math.abs(z) > 0.2 ? 1 : 0);
        pos.setXYZ(i, x * k, y * (Math.abs(x) > 0.2 && Math.abs(z) > 0.2 ? 0.7 : 1), z * k);
      }
      geo.computeVertexNormals();
      const inst = new THREE.InstancedMesh(geo, clothMat, cushions.length);
      inst.name = 'pm-cushions-' + cushions.length;
      const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), p3 = new THREE.Vector3(), s3 = new THREE.Vector3(), e = new THREE.Euler(), col = new THREE.Color();
      cushions.forEach((c, i) => {
        e.set(0.05 * Math.sin(i * 2.3), c.rot, 0.04 * Math.cos(i * 1.7)); q.setFromEuler(e);
        p3.set(c.x, c.y, c.z); s3.set(1, 1, 1);
        mtx.compose(p3, q, s3); inst.setMatrixAt(i, mtx);
        inst.setColorAt(i, col.set(c.color));
      });
      inst.instanceMatrix.needsUpdate = true; if (inst.instanceColor) inst.instanceColor.needsUpdate = true; inst.frustumCulled = false;
      group.add(inst);
    }
    // 과일 (트레이 위)
    W.fruits.forEach((f) => fruits.push(f));
    {
      const geo = new THREE.SphereGeometry(1, 8, 6);
      const inst = new THREE.InstancedMesh(geo, fruitMat, fruits.length);
      inst.name = 'pm-fruits-' + fruits.length;
      const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), p3 = new THREE.Vector3(), s3 = new THREE.Vector3(), e = new THREE.Euler(), col = new THREE.Color();
      fruits.forEach((f, i) => {
        e.set(0, i, 0); q.setFromEuler(e);
        p3.set(f.x, W.groundY + 0.06 + f.y, f.z); s3.set(f.r, f.r, f.r);
        mtx.compose(p3, q, s3); inst.setMatrixAt(i, mtx);
        inst.setColorAt(i, col.set(f.color));
      });
      inst.instanceMatrix.needsUpdate = true; if (inst.instanceColor) inst.instanceColor.needsUpdate = true; inst.frustumCulled = false;
      group.add(inst);
    }
  }

  // ── 5) 삼각 그늘막 ────────────────────────────────────────────────────────────
  {
    const S = W.sunshade;
    const g = new THREE.Group(); g.name = 'pm-sunshade';
    const side = S.side, R = side / Math.sqrt(3);       // 외접원 반지름
    const co = Math.cos(S.rot), si = Math.sin(S.rot);
    const top = [];
    for (let k = 0; k < 3; k++) {
      const a = S.rot + Math.PI / 2 + k * (Math.PI * 2 / 3);
      const px = S.x + Math.cos(a) * R, pz = S.z + Math.sin(a) * R;
      addCyl(g, M.woodDark, 0.045, 0.055, S.poleH, px, W.groundY + S.poleH / 2, pz, { radial: 8, tile: 1.2, name: 'pm-sunshade-pole' });
      addCyl(g, M.steelDark, 0.07, 0.09, 0.06, px, W.groundY + 0.03, pz, { radial: 8, tile: 1.0, name: 'pm-sunshade-foot' });
      top.push([px, W.groundY + S.poleH + 0.02, pz]);
    }
    // 처짐 있는 삼각 캔버스 (무게중심 격자)
    const pos = [], uv = [], idx = [];
    const N = 5;
    const gridI = {};
    let vi = 0;
    for (let i = 0; i <= N; i++) for (let j = 0; j <= N - i; j++) {
      const k = N - i - j;
      const w = [i / N, j / N, k / N];
      const x = w[0] * top[0][0] + w[1] * top[1][0] + w[2] * top[2][0];
      const y0 = w[0] * top[0][1] + w[1] * top[1][1] + w[2] * top[2][1];
      const z = w[0] * top[0][2] + w[1] * top[1][2] + w[2] * top[2][2];
      const sag = 0.42 * (w[0] * w[1] + w[1] * w[2] + w[2] * w[0]) * 3;
      pos.push(x, y0 - sag, z);
      uv.push(w[0] + w[2] * 0.5, w[1] + w[2] * 0.5);
      gridI[i + '_' + j] = vi++;
    }
    for (let i = 0; i < N; i++) for (let j = 0; j < N - i; j++) {
      const a = gridI[i + '_' + j], b = gridI[(i + 1) + '_' + j], c = gridI[i + '_' + (j + 1)];
      idx.push(a, b, c);
      if (j < N - i - 1) idx.push(b, gridI[(i + 1) + '_' + (j + 1)], c);
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    sg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    sg.setIndex(idx); sg.computeVertexNormals();
    const sm = new THREE.Mesh(sg, sailMat); sm.name = 'pm-sunshade-sail'; g.add(sm);
    mergeStatic(g);
    group.add(g);
    lightPoints.push([S.x, W.groundY + 1.5, S.z]);
  }

  // ── 6) 돔 텐트 ────────────────────────────────────────────────────────────────
  {
    const T = W.tent;
    const g = new THREE.Group(); g.name = 'pm-tent';
    const geo = new THREE.SphereGeometry(T.r, 22, 10, 0, Math.PI * 2, 0, Math.PI / 2);
    geo.scale(1, T.h / T.r, 1);
    const dome = new THREE.Mesh(geo, tentMat);
    dome.position.set(T.x, W.groundY + 0.02, T.z); dome.rotation.y = T.rot; dome.name = 'pm-tent-dome';
    g.add(dome);
    // 출입문 (어두운 아치 · 앞쪽 −z 로컬 → rot 적용)
    const dg = new THREE.CircleGeometry(0.62, 14, 0, Math.PI);
    const door = new THREE.Mesh(dg, darkMat);
    const fx = T.x - Math.sin(T.rot) * (T.r - 0.03), fz = T.z - Math.cos(T.rot) * (T.r - 0.03);
    door.position.set(fx, W.groundY + 0.03, fz); door.rotation.y = T.rot; door.name = 'pm-tent-door';
    g.add(door);
    // 입구 매트
    addBox(g, clothMat, 0.95, 0.025, 0.7, T.x - Math.sin(T.rot) * (T.r + 0.42), W.groundY + 0.036, T.z - Math.cos(T.rot) * (T.r + 0.42), { tile: 1.0, ry: -T.rot, name: 'pm-tent-mat' });
    mergeStatic(g);
    group.add(g);
  }

  // ── 7) 우드 쉼터 (기존 퍼걸러 옆) ──────────────────────────────────────────────
  {
    const Sh = W.shelter;
    const g = new THREE.Group(); g.name = 'pm-shelter';
    const ry = -Sh.rot;
    const co = Math.cos(Sh.rot), si = Math.sin(Sh.rot);
    const at = (u, v) => [Sh.x + u * co - v * si, Sh.z + u * si + v * co];
    const hl = Sh.len / 2, hw = Sh.wid / 2, y = W.groundY;
    // 바닥 데크 (낮은 목재 플랫폼)
    addBox(g, M.wood, Sh.len + 0.5, 0.14, Sh.wid + 0.5, Sh.x, y + 0.09, Sh.z, { tile: 1.3, ry, name: 'pm-shelter-deck' });
    for (const su of [-1, 1]) for (const sv of [-1, 1]) {
      const p = at(su * hl, sv * hw);
      addBox(g, M.woodDark, 0.13, Sh.postH, 0.13, p[0], y + 0.16 + Sh.postH / 2, p[1], { tile: 1.1, ry, name: 'pm-shelter-post' });
    }
    // 상부 테두리 보 + 지붕 서까래
    for (const sv of [-1, 1]) {
      const a = at(-hl, sv * hw), b = at(hl, sv * hw);
      addBeam(g, M.woodDark, [a[0], y + 0.16 + Sh.postH, a[1]], [b[0], y + 0.16 + Sh.postH, b[1]], 0.12, 0.16, { tile: 1.2, name: 'pm-shelter-beam' });
    }
    for (let k = 0; k <= 8; k++) {
      const u = -hl + 0.15 + (k / 8) * (Sh.len - 0.3);
      const a = at(u, -(hw + 0.28)), b = at(u, hw + 0.28);
      addBeam(g, M.wood, [a[0], y + 0.16 + Sh.postH + 0.15, a[1]], [b[0], y + 0.16 + Sh.postH + 0.15, b[1]], 0.075, 0.085, { tile: 1.2, name: 'pm-shelter-slat' });
    }
    // 벤치 (안쪽 뒤편)
    const bk = at(0.0, -hw + 0.32);
    addBox(g, M.wood, Sh.len - 0.9, 0.09, 0.46, bk[0], y + 0.16 + 0.46, bk[1], { tile: 1.2, ry, name: 'pm-shelter-bench' });
    for (const su of [-1, 1]) {
      const p = at(su * (hl - 0.6), -hw + 0.32);
      addBox(g, M.woodDark, 0.1, 0.44, 0.4, p[0], y + 0.16 + 0.23, p[1], { tile: 1.0, ry, name: 'pm-shelter-bench-leg' });
    }
    mergeStatic(g);
    group.add(g);
    lightPoints.push([at(0, hw - 0.4)[0], y + 2.2, at(0, hw - 0.4)[1]]);
  }

  // ── 8) 디딤돌 오솔길 ──────────────────────────────────────────────────────────
  {
    const geo = new THREE.CylinderGeometry(1, 1, 1, 9);
    const inst = new THREE.InstancedMesh(geo, stoneMat, W.stones.length);
    inst.name = 'pm-stepping-stones-' + W.stones.length;
    const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), p3 = new THREE.Vector3(), s3 = new THREE.Vector3(), e = new THREE.Euler();
    W.stones.forEach((s, i) => {
      e.set(0, s.ry, 0); q.setFromEuler(e);
      p3.set(s.x, W.groundY + 0.026, s.z); s3.set(s.r * 0.9, 0.05, s.r * 0.78);
      mtx.compose(p3, q, s3); inst.setMatrixAt(i, mtx);
    });
    inst.instanceMatrix.needsUpdate = true; inst.frustumCulled = false;
    group.add(inst);
  }

  // ── 9) 볼라드 정원등 8기 + 스트링 라이트 3줄 ────────────────────────────────────
  let bulbInst = null;
  {
    const g = new THREE.Group(); g.name = 'pm-lamps';
    for (const l of W.lamps) {
      addCyl(g, M.steelDark, 0.052, 0.066, 0.8, l.x, W.groundY + 0.4, l.z, { radial: 8, tile: 0.9, name: 'pm-lamp-post' });
      addCyl(g, M.steelDark, 0.085, 0.085, 0.035, l.x, W.groundY + 0.83, l.z, { radial: 8, tile: 0.9, name: 'pm-lamp-cap' });
      lightPoints.push([l.x, W.groundY + 0.9, l.z]);
    }
    // 스트링 라이트 기둥
    const poles = W.stringPoles;
    for (const p of poles) {
      addCyl(g, M.steelDark, 0.042, 0.055, p.h, p.x, W.groundY + p.h / 2, p.z, { radial: 8, tile: 1.2, name: 'pm-string-pole' });
      addCyl(g, M.steelDark, 0.075, 0.09, 0.05, p.x, W.groundY + 0.025, p.z, { radial: 8, tile: 1.0, name: 'pm-string-pole-foot' });
      addCyl(g, M.steelDark, 0.06, 0.06, 0.03, p.x, W.groundY + p.h + 0.02, p.z, { radial: 8, tile: 1.0, name: 'pm-string-pole-cap' });
    }
    // 전선 (처짐 사슬 · 가는 보)
    for (const sp of W.stringSpans) {
      const a = poles.filter((p) => p.id === sp.a)[0], b = poles.filter((p) => p.id === sp.b)[0];
      if (!a || !b) continue;
      const SEG = 6;
      let prev = null;
      for (let k = 0; k <= SEG; k++) {
        const t = k / SEG;
        const sag = 0.52 * Math.sin(Math.PI * t);
        const pt = [a.x + (b.x - a.x) * t, W.groundY + a.h - 0.04 - sag, a.z + (b.z - a.z) * t];
        if (prev) addBeam(g, darkMat, prev, pt, 0.02, 0.02, { tile: 0.8, name: 'pm-string-wire' });
        prev = pt;
      }
    }
    mergeStatic(g);
    group.add(g);
    // 정원등 발광 캡 (별도 병합 · 점등 재질)
    {
      const gg = new THREE.Group(); gg.name = 'pm-lamp-glow';
      for (const l of W.lamps) addBox(gg, glowMat, 0.15, 0.13, 0.15, l.x, W.groundY + 0.745, l.z, { tile: 0.8, ry: l.rotY, name: 'pm-lamp-lantern' });
      mergeStatic(gg);
      group.add(gg);
    }
    // 스트링 전구 (인스턴스)
    const bulbs = [];
    for (const sp of W.stringSpans) for (const b of sp.bulbs) bulbs.push(b);
    if (bulbs.length) {
      const geo = new THREE.SphereGeometry(0.062, 8, 6);
      bulbInst = new THREE.InstancedMesh(geo, bulbMat, bulbs.length);
      bulbInst.name = 'pm-string-bulbs-' + bulbs.length;
      const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), p3 = new THREE.Vector3(), s3 = new THREE.Vector3();
      bulbs.forEach((b, i) => { p3.set(b.x, b.y - 0.08, b.z); s3.set(1, 1.15, 1); mtx.compose(p3, q, s3); bulbInst.setMatrixAt(i, mtx); });
      bulbInst.instanceMatrix.needsUpdate = true; bulbInst.frustumCulled = false;
      group.add(bulbInst);
    }
  }

  function update(t) {
    // 전구 미세 깜빡임(낮에는 영향 미미)
    if (bulbInst) bulbInst.visible = true;
  }

  group.userData = {
    kind: 'picnicMeadow',
    layout: W,
    lightPoints,
    materials: { picnicLawn: lawnMat, flowerTuft: tuftMat, picnicBloom: [bloomMat, spikeMat], glowMat, bulbMat },
    update,
  };
  return { group, update, lightPoints, materials: group.userData.materials };
}
