// 선유도 v2 — 3단계 조경 식생 (Three.js) · v3.1 유기적 수관·알파 컷아웃 잎 카드 업그레이드
// · 교목 82그루: 느티/단풍(비대칭 다층 수관 7층 + 잎 클러스터 알파 카드 10장 + 3지 줄기) · 소나무(5단 유기적 티어 + 바늘 카드)
// · 강변 수양버들 10그루: 다층 수관 로브 + 곡선 드레이프 스트립(알파 컷아웃 텍스처) 2링
// · CC0 .glb 관목(shrub_a·shrub_b·fern)과 바위(rock) 인스턴싱 — 모든 뿌리 getGroundHeight 아래 착지
// · 성능 가드레일: 모든 부품은 InstancedMesh 재사용(드로우콜 1자리 증가), 잎 카드 텍스처는 캔버스 1회 생성.

import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

const _vmtx = new THREE.Matrix4();
const _vq = new THREE.Quaternion();
const _ve = new THREE.Euler();
const _vp = new THREE.Vector3();
const _vs = new THREE.Vector3();
const _zAxis = new THREE.Vector3(0, 0, 1);
const _yAxis = new THREE.Vector3(0, 1, 0);
const _dir = new THREE.Vector3();
const _qAlign = new THREE.Quaternion();
const _qSpin = new THREE.Quaternion();
const _color = new THREE.Color();

function setInst(inst, i, x, y, z, sx, sy, sz, rx, ry, rz) {
  _ve.set(rx || 0, ry || 0, rz || 0);
  _vq.setFromEuler(_ve);
  _vp.set(x, y, z);
  _vs.set(sx, sy, sz);
  _vmtx.compose(_vp, _vq, _vs);
  inst.setMatrixAt(i, _vmtx);
}

// Y축 회전(방위) 후 로컬 X축 기울기 순서(YXZ) — 수양버들 드레이프용
function setInstYXZ(inst, i, x, y, z, sx, sy, sz, rx, ry) {
  _ve.set(rx || 0, ry || 0, 0, 'YXZ');
  _vq.setFromEuler(_ve);
  _vp.set(x, y, z);
  _vs.set(sx, sy, sz);
  _vmtx.compose(_vp, _vq, _vs);
  inst.setMatrixAt(i, _vmtx);
}

// 결정론적 시드 PRNG (mulberry32) — 식생 디테일 변주용
function vMulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// 잎 색조 변조 (인스턴스 컬러 배수 — 밝기·따뜻함 편차)
function leafTint(h) {
  const b = 0.80 + h * 0.36;
  return [b * (0.92 + 0.14 * (1 - h)), b, b * (0.80 + 0.18 * h)];
}

// ── 절차적 알파 컷아웃 텍스처 (자체 생성 · 외부 에셋 0) ─────────────────────────
function makeCanvasTex(w, h, draw, pal) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  draw(g, w, h, pal);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  t.needsUpdate = true;
  // v4.0: 4계절 팔레트로 같은 캔버스를 다시 그릴 수 있게 그리기 함수를 붙여 둔다 (텍스처 재할당 없음 → 메모리 불변)
  t.userData.seasonCanvas = { draw: (p) => { draw(g, w, h, p); t.needsUpdate = true; } };
  return t;
}

// 활엽수 잎 클러스터 카드 — 작은 잎사귀들이 중심 밀도 높게 흩어진 알파 컷아웃
function makeLeafClusterTexture(seed, pal) {
  const P = Object.assign({ hue0: 86, hueSpan: 28, sat0: 30, satSpan: 18, lit0: 24, litSpan: 20, rim: 8 }, pal || {});
  return makeCanvasTex(256, 256, (g, W, H, pl) => {
    const Q = pl ? Object.assign({}, P, pl) : P;
    const rnd = vMulberry32(seed);
    g.clearRect(0, 0, W, H);
    const N = 230;
    for (let k = 0; k < N; k++) {
      const a = rnd() * Math.PI * 2;
      const rad = Math.pow(rnd(), 0.62) * 0.47 * W;
      const cx = W * 0.5 + Math.cos(a) * rad;
      const cy = H * 0.5 + Math.sin(a) * rad * 0.92;
      const sz = 8 + rnd() * 12;
      const rot = rnd() * Math.PI * 2;
      const hue = Q.hue0 + rnd() * Q.hueSpan;
      const sat = Q.sat0 + rnd() * Q.satSpan;
      const lit = Q.lit0 + rnd() * Q.litSpan + (1 - rad / (0.47 * W)) * Q.rim;
      g.fillStyle = `hsl(${hue.toFixed(0)}, ${sat.toFixed(0)}%, ${lit.toFixed(0)}%)`;
      g.beginPath();
      g.ellipse(cx, cy, sz, sz * (0.4 + rnd() * 0.18), rot, 0, Math.PI * 2);
      g.fill();
    }
  });
}

// 소나무 바늘 다발 카드 — 바늘 모양 방사형 스프릭
function makeNeedleSprigTexture(seed, pal) {
  const P = Object.assign({ hue0: 128, hueSpan: 24, sat0: 34, satSpan: 14, lit0: 18, litSpan: 16 }, pal || {});
  return makeCanvasTex(256, 256, (g, W, H, pl) => {
    const Q = pl ? Object.assign({}, P, pl) : P;
    const rnd = vMulberry32(seed);
    g.clearRect(0, 0, W, H);
    const cx = W * 0.5, cy = H * 0.5;
    const sprigs = 34;
    for (let s = 0; s < sprigs; s++) {
      const a = rnd() * Math.PI * 2;
      const len = W * (0.20 + rnd() * 0.24);
      const ox = cx + Math.cos(a) * len * 0.42, oy = cy + Math.sin(a) * len * 0.42;
      const spread = 0.30 + rnd() * 0.22;
      const hue = Q.hue0 + rnd() * Q.hueSpan;
      const lit = Q.lit0 + rnd() * Q.litSpan;
      g.strokeStyle = `hsl(${hue.toFixed(0)}, ${Q.sat0 + rnd() * Q.satSpan}%, ${lit.toFixed(0)}%)`;
      g.lineWidth = 1.7 + rnd() * 1.4;
      g.lineCap = 'round';
      for (let n = -2; n <= 2; n++) {
        const aa = a + n * spread * 0.42;
        const l2 = len * (0.7 + rnd() * 0.4);
        g.beginPath();
        g.moveTo(ox, oy);
        g.lineTo(ox + Math.cos(aa) * l2, oy + Math.sin(aa) * l2);
        g.stroke();
      }
    }
  });
}

// 수양버들 드레이프 카드 — 위에서 아래로 늘어진 가는 가지와 잎
function makeWillowDrapeTexture(seed, pal) {
  const P = Object.assign({ hue0: 80, hueSpan: 22, sat0: 34, satSpan: 14, lit0: 24, litSpan: 18, strokeHue: 76, strokeSat: 32, strokeLit: 26 }, pal || {});
  return makeCanvasTex(128, 256, (g, W, H, pl) => {
    const Q = pl ? Object.assign({}, P, pl) : P;
    const rnd = vMulberry32(seed);
    g.clearRect(0, 0, W, H);
    const strands = 7;
    for (let s = 0; s < strands; s++) {
      const x0 = W * (0.08 + 0.84 * (s + 0.5) / strands) + (rnd() - 0.5) * 6;
      let x = x0;
      g.strokeStyle = `hsl(${Q.strokeHue + rnd() * 16}, ${Q.strokeSat + rnd() * 10}%, ${Q.strokeLit + rnd() * 12}%)`;
      g.lineWidth = 1.7;
      g.beginPath();
      g.moveTo(x, 0);
      const steps = 26;
      for (let i = 1; i <= steps; i++) {
        x += (rnd() - 0.5) * 3.2;
        g.lineTo(x, (i / steps) * H * 0.985);
      }
      g.stroke();
      for (let i = 0; i < 38; i++) {
        const t = 0.03 + 0.95 * rnd();
        const yy = t * H * 0.98;
        const px = x0 + Math.sin(t * 9.0 + s) * 5.0 + (rnd() - 0.5) * 7;
        const sz = 4.5 + rnd() * 5.0;
        g.fillStyle = `hsl(${Q.hue0 + rnd() * Q.hueSpan}, ${Q.sat0 + rnd() * Q.satSpan}%, ${Q.lit0 + rnd() * Q.litSpan}%)`;
        g.beginPath();
        g.ellipse(px, yy, sz * 0.5, sz * 1.75, (rnd() - 0.5) * 0.7, 0, Math.PI * 2);
        g.fill();
      }
    }
  });
}

// ── 유기적 수관 지오메트리 ───────────────────────────────────────────────────
// 정이십면체 구를 방사 노이즈로 변형(정점 병합 → 매끄러운 법선) + 아래 어두운 정점 AO
function makeCanopyBlob(detail, seed, amp) {
  let geo = new THREE.IcosahedronGeometry(1, detail);
  geo = mergeVertices(geo, 1e-4);
  const pos = geo.attributes.position;
  const col = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const n = Math.sin(x * 3.3 + seed) * 0.46 + Math.sin(y * 4.1 + seed * 1.7) * 0.28
      + Math.sin(z * 3.7 - seed * 0.9) * 0.2 + Math.sin((x + y) * 6.1 + seed * 2.3) * 0.16;
    const r = 1.0 + amp * n;
    x *= r; y *= r; z *= r;
    pos.setXYZ(i, x, y, z);
    const shade = 0.56 + 0.36 * Math.min(1, Math.max(0, y * 0.5 + 0.55));
    col[i * 3] = shade; col[i * 3 + 1] = shade; col[i * 3 + 2] = shade * 0.96;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.computeVertexNormals();
  return geo;
}

// 소나무 티어 — 원뿔을 방사 노이즈로 주름잡은 유기적 스커트
function makePineTierGeometry(seed) {
  const geo = new THREE.ConeGeometry(1, 1, 12, 4, false);
  geo.translate(0, 0.5, 0);
  const pos = geo.attributes.position;
  const col = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const a = Math.atan2(z, x);
    const rr = Math.hypot(x, z);
    const k = 1.0 + 0.17 * Math.sin(a * 3.0 + seed + y * 4.5) + 0.09 * Math.sin(a * 6.0 - seed * 1.7 + y * 2.0);
    const rimDrop = rr > 0.3 && y < 0.03 ? 0.07 * Math.sin(a * 4.0 + seed) : 0.0;
    const ny = Math.max(0, Math.min(1, y + rimDrop * 0.5 + 0.02 * Math.sin(a * 2.0 + seed)));
    pos.setXYZ(i, x * k, ny, z * k);
    const shade = 0.56 + 0.44 * Math.min(1, Math.max(0, y * 0.85 + 0.18));
    col[i * 3] = shade; col[i * 3 + 1] = shade; col[i * 3 + 2] = shade * 0.96;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.computeVertexNormals();
  return geo;
}

// 수양버들 드레이프 곡면 — 위(y=0)에서 아래(y=-1)로 늘어지며 바깥(+z)으로 완만히 굽는다
function makeWillowDrapeGeometry() {
  const geo = new THREE.PlaneGeometry(1, 1, 2, 10);
  geo.translate(0, -0.5, 0);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i);
    const v = -y;                                       // 0 위 → 1 아래
    const px = x * (1 - 0.32 * v);
    const pz = 0.17 * v * v + 0.045 * Math.sin(v * 5.0 + x * 3.0);
    pos.setXYZ(i, px, y, pz);
  }
  geo.computeVertexNormals();
  return geo;
}

// ── 교목 82그루 ──────────────────────────────────────────────────────────────
// opts.lite (v3.7): 수백 그루를 감당하도록 저해상도 수관·적은 로브/카드로 경량 전개(먼 거리용).
//                   기본값(false)은 기존 3단계 교목 그대로.
export function buildTrees(L, M, opts) {
  const lite = !!(opts && opts.lite);
  const grp = new THREE.Group();
  grp.name = 'veg-trees';
  const trees = L.trees;

  const trunkGeo = new THREE.CylinderGeometry(0.56, 1.0, 1, lite ? 6 : 8, 1);
  trunkGeo.translate(0, 0.5, 0);
  const branchGeo = new THREE.CylinderGeometry(0.34, 0.62, 1, 6, 1);
  branchGeo.translate(0, 0.5, 0);
  const blobMainGeo = makeCanopyBlob(lite ? 1 : 2, 1.7, 0.21);
  const blobSubGeo = makeCanopyBlob(lite ? 0 : 1, 4.3, 0.27);
  const pineGeo = makePineTierGeometry(2.1);
  const cardGeo = new THREE.PlaneGeometry(1, 1);

  // 알파 컷아웃 잎 카드 재질 (인스턴스 컬러로 색조 변주)
  const cardMatA = new THREE.MeshStandardMaterial({ map: makeLeafClusterTexture(11), roughness: 0.9, metalness: 0.0, side: THREE.DoubleSide, alphaTest: 0.42 });
  const cardMatB = new THREE.MeshStandardMaterial({ map: makeLeafClusterTexture(29), roughness: 0.9, metalness: 0.0, side: THREE.DoubleSide, alphaTest: 0.42 });
  const cardMatPine = new THREE.MeshStandardMaterial({ map: makeNeedleSprigTexture(7), roughness: 0.92, metalness: 0.0, side: THREE.DoubleSide, alphaTest: 0.36 });

  const trunkInst = new THREE.InstancedMesh(trunkGeo, M.trunk, trees.length);
  trunkInst.name = 'tree-trunks';

  const branches = [];
  const lobesMain = [], lobesSubA = [], lobesSubB = [];
  const pineTiers = [];
  const cardsA = [], cardsB = [], cardsPine = [];

  trees.forEach((t, i) => {
    const tr = vMulberry32(1000 + i * 7919);              // 그루별 독립 결정론 변주
    const leanX = ((i * 37) % 11 - 5) * 0.012, leanZ = ((i * 53) % 13 - 6) * 0.012;
    setInst(trunkInst, i, t.x, t.baseY, t.z, t.trunkR, t.trunkH + 0.55, t.trunkR, leanX, t.rotY, leanZ);
    const topY = t.baseY + t.trunkH + 0.55;
    const cR = t.crownR, cH = t.crownH;

    if (t.type === 'pine') {
      const tiers = lite ? 3 : 5;
      for (let k = 0; k < tiers; k++) {
        const f = k / (tiers - 1);
        const rr = cR * (1.0 - 0.54 * f) * (0.90 + 0.20 * tr());
        const hh = cH * (0.46 - 0.17 * f) * (0.9 + 0.2 * tr());
        const yy = topY - 0.55 + f * cH * 0.60;
        const tint = leafTint(tr());
        pineTiers.push({
          x: t.x + (tr() - 0.5) * 0.4, y: yy, z: t.z + (tr() - 0.5) * 0.4, r: rr, h: hh,
          rx: (tr() - 0.5) * 0.16, ry: tr() * Math.PI * 2, rz: (tr() - 0.5) * 0.16, tint,
        });
      }
      // 바늘 스프릭 카드 6장 — 티어 사이 실루엣을 부드럽게
      for (let k = 0; k < (lite ? 3 : 6); k++) {
        const a = t.rotY + k * 1.047 + tr() * 0.6;
        const d = cR * (0.30 + tr() * 0.40);
        const yy = topY + 0.10 + tr() * cH * 0.66;
        const size = cR * (0.80 + tr() * 0.50);
        const tint = leafTint(tr());
        cardsPine.push({
          x: t.x + Math.cos(a) * d, y: yy, z: t.z + Math.sin(a) * d,
          dx: Math.cos(a) * 0.85, dy: 0.25 + tr() * 0.35, dz: Math.sin(a) * 0.85,
          w: size, h: size * (0.85 + tr() * 0.25), spin: tr() * Math.PI * 2, tint,
        });
      }
      return;
    }

    // ── 활엽수: 비대칭 다층 수관 (메인 1 + 서브 8) + 3지 + 잎 카드 12장 ──
    const useB = (t.type === 'maple' || t.tint > 0.62);
    const cy = topY + cH * 0.40;
    const tMain = leafTint(t.tint);
    lobesMain.push({
      x: t.x, y: cy + cH * 0.05, z: t.z, sx: cR * 0.64, sy: cH * 0.46, sz: cR * 0.62,
      rx: (tr() - 0.5) * 0.32, ry: t.rotY, rz: (tr() - 0.5) * 0.32, tint: tMain, toB: useB,
    });
    const nSub = lite ? 5 : 8;
    for (let k = 0; k < nSub; k++) {
      const a = t.rotY + k * 2.399 + (tr() - 0.5) * 0.7;
      const d = cR * (0.26 + tr() * 0.36);
      const hf = 0.08 + tr() * 0.52;
      const s = 0.40 + tr() * 0.22;
      const tint = leafTint(tr());
      const entry = {
        x: t.x + Math.cos(a) * d, y: topY + cH * hf + cH * 0.12, z: t.z + Math.sin(a) * d,
        sx: cR * s, sy: cH * (0.24 + tr() * 0.14), sz: cR * s * (0.85 + tr() * 0.30),
        rx: (tr() - 0.5) * 1.1, ry: a + tr(), rz: (tr() - 0.5) * 1.1, tint,
      };
      if (useB ? (tr() < 0.78) : (tr() < 0.28)) lobesSubB.push(entry); else lobesSubA.push(entry);
    }
    for (let k = 0; k < (lite ? 2 : 3); k++) {
      const a = t.rotY + k * 2.1 + tr() * 0.5;
      const tilt = 0.55 + tr() * 0.35;
      const len = cR * (0.55 + tr() * 0.30);
      branches.push({
        x: t.x, y: topY - 0.3, z: t.z,
        dx: Math.cos(a) * Math.sin(tilt), dy: Math.cos(tilt), dz: Math.sin(a) * Math.sin(tilt),
        len, r: 0.15 + tr() * 0.08,
      });
    }
    for (let k = 0; k < (lite ? 7 : 12); k++) {
      const a = tr() * Math.PI * 2;
      const elv = (tr() - 0.32) * 1.15;
      const dx = Math.cos(a) * Math.cos(elv), dz = Math.sin(a) * Math.cos(elv);
      const dy = Math.sin(elv) * 0.9 + 0.18;
      const rad = cR * (0.62 + tr() * 0.36);
      const size = cR * (0.85 + tr() * 0.55);
      const tint = leafTint(tr());
      const card = {
        x: t.x + dx * rad, y: cy + dy * cH * 0.42 + cH * 0.08, z: t.z + dz * rad,
        dx, dy: dy * 0.85 + 0.12, dz, w: size, h: size * (0.82 + tr() * 0.26),
        spin: tr() * Math.PI * 2, tint,
      };
      if (useB ? (tr() < 0.72) : (tr() < 0.38)) cardsB.push(card); else cardsA.push(card);
    }
  });

  trunkInst.instanceMatrix.needsUpdate = true;
  trunkInst.frustumCulled = false;
  grp.add(trunkInst);

  // 가지 (줄기 상단 → 수관 로브)
  if (branches.length) {
    const brInst = new THREE.InstancedMesh(branchGeo, M.trunk, branches.length);
    brInst.name = 'tree-branches';
    branches.forEach((b, i) => {
      _dir.set(b.dx, b.dy, b.dz).normalize();
      _qAlign.setFromUnitVectors(_yAxis, _dir);
      _vp.set(b.x, b.y, b.z);
      _vs.set(b.r, b.len, b.r);
      _vmtx.compose(_vp, _qAlign, _vs);
      brInst.setMatrixAt(i, _vmtx);
    });
    brInst.instanceMatrix.needsUpdate = true;
    brInst.frustumCulled = false;
    grp.add(brInst);
  }

  const mkLobes = (list, geo, mat, name) => {
    if (!list.length) return;
    const inst = new THREE.InstancedMesh(geo, mat, list.length);
    inst.name = name;
    list.forEach((b, i) => {
      _ve.set(b.rx || 0, b.ry || 0, b.rz || 0);
      _vq.setFromEuler(_ve);
      _vp.set(b.x, b.y, b.z);
      _vs.set(b.sx, b.sy, b.sz);
      _vmtx.compose(_vp, _vq, _vs);
      inst.setMatrixAt(i, _vmtx);
      if (b.tint) inst.setColorAt(i, _color.setRGB(b.tint[0], b.tint[1], b.tint[2]));
    });
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    inst.frustumCulled = false;
    grp.add(inst);
  };
  mkLobes(lobesMain.filter((b) => !b.toB), blobMainGeo, M.leafCanopyA, 'tree-crown-main-a');
  mkLobes(lobesMain.filter((b) => b.toB), blobMainGeo, M.leafCanopyB, 'tree-crown-main-b');
  mkLobes(lobesSubA, blobSubGeo, M.leafCanopyA, 'tree-crown-sub-a');
  mkLobes(lobesSubB, blobSubGeo, M.leafCanopyB, 'tree-crown-sub-b');

  if (pineTiers.length) {
    const inst = new THREE.InstancedMesh(pineGeo, M.leafCanopyPine, pineTiers.length);
    inst.name = 'tree-pine-tiers';
    pineTiers.forEach((b, i) => {
      _ve.set(b.rx, b.ry, b.rz);
      _vq.setFromEuler(_ve);
      _vp.set(b.x, b.y, b.z);
      _vs.set(b.r, b.h, b.r);
      _vmtx.compose(_vp, _vq, _vs);
      inst.setMatrixAt(i, _vmtx);
      if (b.tint) inst.setColorAt(i, _color.setRGB(b.tint[0], b.tint[1], b.tint[2]));
    });
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    inst.frustumCulled = false;
    grp.add(inst);
  }

  const mkCards = (list, mat, name) => {
    if (!list.length) return;
    const inst = new THREE.InstancedMesh(cardGeo, mat, list.length);
    inst.name = name;
    list.forEach((c, i) => {
      _dir.set(c.dx, c.dy, c.dz).normalize();
      _qAlign.setFromUnitVectors(_zAxis, _dir);
      _qSpin.setFromAxisAngle(_zAxis, c.spin);
      _vq.copy(_qAlign).multiply(_qSpin);
      _vp.set(c.x, c.y, c.z);
      _vs.set(c.w, c.h, 1);
      _vmtx.compose(_vp, _vq, _vs);
      inst.setMatrixAt(i, _vmtx);
      if (c.tint) inst.setColorAt(i, _color.setRGB(c.tint[0], c.tint[1], c.tint[2]));
    });
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    inst.frustumCulled = false;
    grp.add(inst);
  };
  mkCards(cardsA, cardMatA, 'tree-leaf-cards-a');
  mkCards(cardsB, cardMatB, 'tree-leaf-cards-b');
  mkCards(cardsPine, cardMatPine, 'tree-needle-cards');

  grp.userData = {
    trunkCount: trees.length,
    branchCount: branches.length,
    blobCount: lobesMain.length + lobesSubA.length + lobesSubB.length,
    coneCount: pineTiers.length,
    cardCount: cardsA.length + cardsB.length + cardsPine.length,
  };
  return grp;
}

// ── 강변 수양버들 10그루 ─────────────────────────────────────────────────────
export function buildWillows(L, M) {
  const grp = new THREE.Group();
  grp.name = 'veg-willows';
  const ws = L.willows;
  const trunkGeo = new THREE.CylinderGeometry(0.52, 1.0, 1, 9, 1);
  trunkGeo.translate(0, 0.5, 0);
  const trunkInst = new THREE.InstancedMesh(trunkGeo, M.trunk, ws.length);
  trunkInst.name = 'willow-trunks';

  const lobeGeo = makeCanopyBlob(1, 6.1, 0.3);
  const drapeGeo = makeWillowDrapeGeometry();
  const drapeMat = new THREE.MeshStandardMaterial({
    map: makeWillowDrapeTexture(5), roughness: 0.9, metalness: 0.0,
    side: THREE.DoubleSide, alphaTest: 0.38,
  });
  const cardGeo = new THREE.PlaneGeometry(1, 1);
  const crownCardMat = new THREE.MeshStandardMaterial({
    map: makeLeafClusterTexture(53), roughness: 0.9, metalness: 0.0,
    side: THREE.DoubleSide, alphaTest: 0.42,
  });
  const lobes = [], drapes = [], crownCards = [];

  ws.forEach((w, i) => {
    const tr = vMulberry32(5000 + i * 6151);
    const topY = w.baseY + w.trunkH + 0.4;
    const stem = w.trunkH + 0.5;
    setInst(trunkInst, i, w.x, w.baseY, w.z, w.trunkR, stem, w.trunkR, w.leanX, w.rotY, w.leanZ);
    const cx = w.x + w.leanX * stem * 0.9, cz = w.z + w.leanZ * stem * 0.9;

    // 수관 코어 로브 5개 (작고 비대칭 — 돔 대신 울퉁불퉁한 잎뭉치)
    for (let k = 0; k < 5; k++) {
      const a = k * 2.399 + tr() * Math.PI * 2 * 0.25 + w.rotY;
      const d = k === 0 ? 0 : w.crownR * (0.26 + tr() * 0.26);
      const yy = topY + 0.15 + (k === 0 ? 0.28 : tr() * 0.5);
      const tint = leafTint(tr());
      lobes.push({
        x: cx + Math.cos(a) * d, y: yy, z: cz + Math.sin(a) * d,
        sx: w.crownR * (k === 0 ? 0.56 : 0.34 + tr() * 0.14),
        sy: w.crownR * (k === 0 ? 0.28 : 0.20 + tr() * 0.10),
        sz: w.crownR * (k === 0 ? 0.52 : 0.32 + tr() * 0.14),
        rx: (tr() - 0.5) * 0.6, ry: tr() * Math.PI * 2, rz: (tr() - 0.5) * 0.6, tint,
      });
    }
    // 수관 상면 잎 클러스터 카드 14장 — 매끈한 돔 실루엣을 잎 결로 감싼다
    for (let k = 0; k < 14; k++) {
      const a = tr() * Math.PI * 2;
      const elv = (tr() - 0.25) * 1.1;
      const dx = Math.cos(a) * Math.cos(elv), dz = Math.sin(a) * Math.cos(elv);
      const dy = Math.sin(elv) * 0.8 + 0.30;
      const rad = w.crownR * (0.42 + tr() * 0.34);
      const size = w.crownR * (0.72 + tr() * 0.46);
      const tint = leafTint(tr());
      crownCards.push({
        x: cx + dx * rad, y: topY + 0.30 + dy * w.crownR * 0.30, z: cz + dz * rad,
        dx, dy: dy * 0.9 + 0.2, dz, w: size, h: size * (0.82 + tr() * 0.22),
        spin: tr() * Math.PI * 2, tint,
      });
    }
    // 곡선 드레이프 스트립 3링 (바깥 14 + 중간 10 + 상면 6)
    for (let ring = 0; ring < 3; ring++) {
      const n = ring === 0 ? 14 : (ring === 1 ? 10 : 6);
      const rr = w.crownR * (ring === 0 ? 0.92 : (ring === 1 ? 0.62 : 0.30));
      for (let k = 0; k < n; k++) {
        const a = (k / n) * Math.PI * 2 + ring * 0.31 + w.rotY + (tr() - 0.5) * 0.2;
        const dx = Math.cos(a), dz = Math.sin(a);
        const len = w.droop * (ring === 0 ? (0.84 + tr() * 0.30) : (ring === 1 ? (0.56 + tr() * 0.30) : (0.34 + tr() * 0.20)));
        const width = (ring === 0 ? 1.45 : (ring === 1 ? 1.25 : 1.0)) * (0.85 + tr() * 0.35);
        const tint = leafTint(tr());
        drapes.push({
          x: cx + dx * rr, y: topY + 0.42 - ring * 0.12 + (tr() - 0.5) * 0.22, z: cz + dz * rr,
          rx: -(0.05 + tr() * 0.16), ry: Math.atan2(dx, dz), w: width, len, tint,
        });
      }
    }
  });

  trunkInst.instanceMatrix.needsUpdate = true;
  trunkInst.frustumCulled = false;
  grp.add(trunkInst);

  if (lobes.length) {
    const lobeInst = new THREE.InstancedMesh(lobeGeo, M.leafCanopyWillow, lobes.length);
    lobeInst.name = 'willow-crown-lobes';
    lobes.forEach((b, i) => {
      _ve.set(b.rx, b.ry, b.rz);
      _vq.setFromEuler(_ve);
      _vp.set(b.x, b.y, b.z);
      _vs.set(b.sx, b.sy, b.sz);
      _vmtx.compose(_vp, _vq, _vs);
      lobeInst.setMatrixAt(i, _vmtx);
      if (b.tint) lobeInst.setColorAt(i, _color.setRGB(b.tint[0], b.tint[1], b.tint[2]));
    });
    lobeInst.instanceMatrix.needsUpdate = true;
    if (lobeInst.instanceColor) lobeInst.instanceColor.needsUpdate = true;
    lobeInst.frustumCulled = false;
    grp.add(lobeInst);
  }
  if (drapes.length) {
    const drapeInst = new THREE.InstancedMesh(drapeGeo, drapeMat, drapes.length);
    drapeInst.name = 'willow-droop-drapes';
    drapes.forEach((s, i) => {
      setInstYXZ(drapeInst, i, s.x, s.y, s.z, s.w, s.len, s.len, s.rx, s.ry);
      if (s.tint) drapeInst.setColorAt(i, _color.setRGB(s.tint[0], s.tint[1], s.tint[2]));
    });
    drapeInst.instanceMatrix.needsUpdate = true;
    if (drapeInst.instanceColor) drapeInst.instanceColor.needsUpdate = true;
    drapeInst.frustumCulled = false;
    grp.add(drapeInst);
  }
  if (crownCards.length) {
    const cardInst = new THREE.InstancedMesh(cardGeo, crownCardMat, crownCards.length);
    cardInst.name = 'willow-crown-cards';
    crownCards.forEach((c, i) => {
      _dir.set(c.dx, c.dy, c.dz).normalize();
      _qAlign.setFromUnitVectors(_zAxis, _dir);
      _qSpin.setFromAxisAngle(_zAxis, c.spin);
      _vq.copy(_qAlign).multiply(_qSpin);
      _vp.set(c.x, c.y, c.z);
      _vs.set(c.w, c.h, 1);
      _vmtx.compose(_vp, _vq, _vs);
      cardInst.setMatrixAt(i, _vmtx);
      if (c.tint) cardInst.setColorAt(i, _color.setRGB(c.tint[0], c.tint[1], c.tint[2]));
    });
    cardInst.instanceMatrix.needsUpdate = true;
    if (cardInst.instanceColor) cardInst.instanceColor.needsUpdate = true;
    cardInst.frustumCulled = false;
    grp.add(cardInst);
  }
  grp.userData = { willowCount: ws.length, lobeCount: lobes.length, strandCount: drapes.length, cardCount: crownCards.length };
  return grp;
}

// ── 호안 갈대 (기존 유지) ────────────────────────────────────────────────────
export function buildReeds(L, M) {
  const grp = new THREE.Group();
  grp.name = 'veg-reeds';
  const reeds = L.reeds;
  const bladeGeo = new THREE.ConeGeometry(0.045, 1, 4, 1, true);
  bladeGeo.translate(0, 0.5, 0);
  const blades = [];
  reeds.forEach((r, i) => {
    for (let k = 0; k < r.blades; k++) {
      const a = (k / r.blades) * Math.PI * 2 + r.rotY;
      const rad = r.radius * (0.25 + 0.75 * ((k * 37) % 10) / 10);
      blades.push({
        x: r.x + Math.cos(a) * rad, z: r.z + Math.sin(a) * rad,
        y: r.baseY, h: r.height * (0.72 + 0.5 * (((k * 13 + i) % 7) / 7)),
        rz: Math.cos(a) * 0.12, rx: Math.sin(a) * 0.12, ry: r.rotY,
      });
    }
  });
  const inst = new THREE.InstancedMesh(bladeGeo, M.leafReed, blades.length);
  inst.name = 'reed-blades';
  blades.forEach((b, i) => setInst(inst, i, b.x, b.y, b.z, 1.5, b.h, 1.5, b.rx, b.ry, b.rz));
  inst.instanceMatrix.needsUpdate = true;
  inst.frustumCulled = false;
  grp.add(inst);
  // 갈대 이삭
  const plumeGeo = new THREE.ConeGeometry(0.075, 0.34, 5);
  const plumeInst = new THREE.InstancedMesh(plumeGeo, M.reedPlume, reeds.length);
  plumeInst.name = 'reed-plumes';
  reeds.forEach((r, i) => setInst(plumeInst, i, r.x, r.baseY + r.height + 0.1, r.z, 1, 1, 1, 0, r.rotY, 0));
  plumeInst.instanceMatrix.needsUpdate = true;
  plumeInst.frustumCulled = false;
  grp.add(plumeInst);
  grp.userData = { reedClusters: reeds.length, bladeCount: blades.length };
  return grp;
}

// CC0 .glb 관목·고사리 인스턴싱
export function buildShrubInstances(L, models, name) {
  const grp = new THREE.Group();
  grp.name = name || 'veg-shrubs';
  for (const key of ['shrub_a', 'shrub_b', 'fern']) {
    const model = models[key];
    const list = L.shrubs.filter((s) => s.model === key);
    if (!model || !list.length) continue;
    const inst = new THREE.InstancedMesh(model.geometry, model.material, list.length);
    inst.name = `glb-${key}-${list.length}`;
    inst.userData = { model: key, count: list.length };
    list.forEach((s, i) => setInst(inst, i, s.x, s.y, s.z, s.scale, s.scale, s.scale, 0, s.rotY, 0));
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    grp.add(inst);
  }
  return grp;
}

export function buildRockInstances(L, models) {
  const grp = new THREE.Group();
  grp.name = 'veg-rocks';
  const model = models.rock;
  if (!model || !L.rocks.length) return grp;
  const inst = new THREE.InstancedMesh(model.geometry, model.material, L.rocks.length);
  inst.name = `glb-rock-${L.rocks.length}`;
  L.rocks.forEach((r, i) => setInst(inst, i, r.x, r.y, r.z, r.scale, r.scale, r.scale, 0, r.rotY, 0));
  inst.instanceMatrix.needsUpdate = true;
  inst.frustumCulled = false;
  grp.add(inst);
  return grp;
}
