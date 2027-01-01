// 선유도 v2 — 3.7단계: 전 구역(9개 구역) 빈 공간 채우기 — Three.js 빌더
//  · vegetation.js 의 교목·수양버들·갈대 빌더를 그대로 재사용(별도 목록) + 신규 CC0 .glb 22종 인스턴싱
//  · 환경계류(ecoStream): 자갈·흙 바닥 리본 + 수면 리본 + 양 끝못 + 디딤돌 + 작은 목교(linkEast 횡단)
//  · 수생식물(연꽃·수련·부들·창포), 기둥 담쟁이 잎 카드(절차적 알파 텍스처), 파라솔·화분·탁자·쓰레기통·망원경
//  · 목재 데크(습초지 전망대·카페 테라스·수질정화원 쉼터)·화단·숲바닥 데칼·전통 석등·자전거 거치대
//  · 성능: 모든 대량 요소는 InstancedMesh, 정적 소품은 mergeStatic 대상.

import * as THREE from 'three';
import { addBox, addBeam, addCyl, uvBoxGeometry, uvCylGeometry } from '../buildings/buildKit.js';
import { buildTrees, buildWillows, buildReeds } from './vegetation.js';
import { signTexture } from './props.js';
import { Z37 } from './zones37Layout.js';

// .glb 원본 실측 스케일 보정 (Poly Haven 자산은 자연 단위가 제각각)
const MODEL_SCALE37 = {
  grass_a: 3.4, grass_b: 2.4, grass_c: 6.5,
  flower_a: 2.2, flower_b: 2.2, flower_c: 0.42, flower_d: 2.4, dandelion: 2.6,
  shrub_c: 1.5, shrub_d: 3.5, nettle: 4.2, weed: 4.5, moss: 22.0,
  rock_b: 9.0, rock_moss: 0.62, boulder: 0.95, stone: 7.0,
  potted_a: 1.35, pot_clay: 1.9, picnic_table: 0.88, trash_can: 1.15, binoculars: 2.6,
};
export const MODEL_SCALE_37 = MODEL_SCALE37;

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const _c = new THREE.Color();

function setInst(inst, i, x, y, z, sx, sy, sz, ry, rx, rz) {
  _e.set(rx || 0, ry || 0, rz || 0);
  _q.setFromEuler(_e);
  _p.set(x, y, z);
  _s.set(sx, sy, sz);
  _m.compose(_p, _q, _s);
  inst.setMatrixAt(i, _m);
}
function h32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ── CC0 .glb 인스턴싱 (모델별 1 InstancedMesh) ───────────────────────────────
function buildGlbInstances(name, list, models) {
  const grp = new THREE.Group();
  grp.name = name;
  if (!list || !list.length) return grp;
  const byModel = new Map();
  for (const it of list) { if (!byModel.has(it.model)) byModel.set(it.model, []); byModel.get(it.model).push(it); }
  for (const [key, items] of byModel) {
    const model = models[key];
    if (!model || !model.geometry) continue;
    const inst = new THREE.InstancedMesh(model.geometry, model.material, items.length);
    inst.name = `z37-${key}-${items.length}`;
    inst.userData = { model: key, count: items.length };
    items.forEach((it, i) => {
      const sc = (it.scale == null ? 1 : it.scale) * (MODEL_SCALE37[key] || 1);
      setInst(inst, i, it.x, it.y, it.z, sc, sc, sc, it.rotY || 0);
    });
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    grp.add(inst);
  }
  return grp;
}

// ── 계류(환경계류) ────────────────────────────────────────────────────────────
function ribbonGeometry(stations, halfFn, yFn, uTile, vTile) {
  const pos = [], uv = [], idx = [];
  for (let i = 0; i < stations.length; i++) {
    const s = stations[i];
    const w = halfFn(s);
    const y = yFn(s);
    pos.push(s.x + s.nx * w, y, s.z + s.nz * w);          // L
    pos.push(s.x - s.nx * w, y, s.z - s.nz * w);          // R
    uv.push(s.s * uTile, 0, s.s * uTile, vTile);
    if (i < stations.length - 1) {
      const a = i * 2, b = i * 2 + 1, c = (i + 1) * 2, d = (i + 1) * 2 + 1;
      idx.push(a, c, b, c, d, b);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function buildStream(Z, M) {
  const grp = new THREE.Group();
  grp.name = 'z37-stream';
  const S = Z.stream, st = S.stations;
  if (!st || st.length < 3) return grp;
  // ① 흙 둔덕 띠 → ② 자갈·조약돌 바닥 → ③ 수면
  const mudG = ribbonGeometry(st, (s) => s.hw + 2.9, (s) => s.groundY + 0.022, 0.22, 1.4);
  const mud = new THREE.Mesh(mudG, M.mud); mud.name = 'stream-mud-band'; grp.add(mud);
  const bedG = ribbonGeometry(st, (s) => s.hw + 0.85, (s) => s.groundY + 0.05, 0.42, 1.25);
  const bed = new THREE.Mesh(bedG, M.pebble); bed.name = 'stream-pebble-bed'; grp.add(bed);
  const watG = ribbonGeometry(st, (s) => s.hw * 0.985, (s) => s.waterY, 0.22, 1.0);
  const wat = new THREE.Mesh(watG, M.streamWater); wat.name = 'stream-water'; wat.renderOrder = 1; grp.add(wat);
  // ④ 양 끝 못 (샘·끝못)
  for (const p of S.pools) {
    const ring = new THREE.Mesh(new THREE.CircleGeometry(p.r + 0.75, 26), M.pebble);
    ring.rotation.x = -Math.PI / 2; ring.position.set(p.x, p.waterY - 0.055, p.z); ring.name = 'pool-bed'; grp.add(ring);
    const w = new THREE.Mesh(new THREE.CircleGeometry(p.r, 26), M.pondWater);
    w.rotation.x = -Math.PI / 2; w.position.set(p.x, p.waterY, p.z); w.name = 'pool-water'; w.renderOrder = 1; grp.add(w);
  }
  // ⑤ 디딤돌(징검다리) — 화강암 납작 원판
  if (Z.stream.stepping && Z.stream.stepping.length) {
    const sg = uvCylGeometry(1, 1, 0.16, 12, 1.0);
    const inst = new THREE.InstancedMesh(sg, M.graniteDark, Z.stream.stepping.length);
    inst.name = 'stream-stepping-stones';
    Z.stream.stepping.forEach((s, i) => setInst(inst, i, s.x, s.y - 0.08, s.z, s.r, 1, s.r * 0.82, s.rotY));
    inst.instanceMatrix.needsUpdate = true; inst.frustumCulled = false;
    grp.add(inst);
  }
  // ⑥ 작은 목교 (linkEast 가 계류를 건너는 지점) — 아치형 3분 데크 + 난간
  const b = S.bridge;
  if (b) {
    const g = new THREE.Group(); g.name = 'stream-bridge';
    g.position.set(b.x, 13.89, b.z); g.rotation.y = b.rot;
    const L = b.length, W = b.width, rise = 0.22, th = 0.14;
    addBox(g, M.wood, L * 0.38, th, W, 0, 0.06 + rise, 0, { tile: 1.4, name: 'bridge-deck-mid' });
    for (const sgn of [-1, 1]) {
      addBox(g, M.wood, L * 0.36, th, W, sgn * L * 0.33, 0.06 + rise * 0.62, 0, { tile: 1.4, rz: -sgn * 0.115, name: 'bridge-deck-side' });
      addBox(g, M.woodDark, L * 0.36, 0.2, 0.14, sgn * L * 0.33, -0.01 + rise * 0.62, W / 2 - 0.09, { tile: 1.4, rz: -sgn * 0.115, name: 'bridge-stringer' });
      addBox(g, M.woodDark, L * 0.36, 0.2, 0.14, sgn * L * 0.33, -0.01 + rise * 0.62, -W / 2 + 0.09, { tile: 1.4, rz: -sgn * 0.115, name: 'bridge-stringer' });
      // 난간 기둥·손잡이
      for (const px of [sgn * (L / 2 - 0.15), sgn * L * 0.16]) {
        addBox(g, M.woodDark, 0.1, 0.98, 0.1, px, 0.5 + rise * (Math.abs(px) > L * 0.25 ? 0.45 : 0.9), W / 2 - 0.09, { tile: 1.2, name: 'bridge-rail-post' });
        addBox(g, M.woodDark, 0.1, 0.98, 0.1, px, 0.5 + rise * (Math.abs(px) > L * 0.25 ? 0.45 : 0.9), -W / 2 + 0.09, { tile: 1.2, name: 'bridge-rail-post' });
      }
    }
    for (const sv of [-1, 1]) {
      addBox(g, M.wood, L * 0.96, 0.09, 0.1, 0, 1.0 + rise, sv * (W / 2 - 0.09), { tile: 1.2, name: 'bridge-handrail' });
      addBox(g, M.woodDark, L * 0.96, 0.06, 0.06, 0, 0.54 + rise * 0.8, sv * (W / 2 - 0.09), { tile: 1.2, name: 'bridge-midrail' });
    }
    grp.add(g);
  }
  grp.userData = { length: S.length, stations: st.length, stepping: Z.stream.stepping ? Z.stream.stepping.length : 0, bridge: !!b };
  return grp;
}

// ── 수생식물 (연꽃·수련·부들·창포·부레옥잠) ───────────────────────────────────
function buildAquatics(Z, M) {
  const grp = new THREE.Group(); grp.name = 'z37-aquatics';
  const pads = [], reedBlades = [], plumes = [], blossoms = [], blossomsW = [], irisFlowers = [], duck = [];
  Z.aquatics.forEach((a, ai) => {
    const rnd = h32(1000 + ai * 97);
    const y0 = a.y;
    if (a.kind === 'lily') {
      const n = 6 + (ai % 4) * 2;
      for (let k = 0; k < n; k++) {
        const ang = rnd() * 6.283, rad = Math.sqrt(rnd()) * a.s * 1.55;
        const r = 0.22 + rnd() * 0.26;
        pads.push({ x: a.x + Math.cos(ang) * rad, y: y0 + 0.004 + k * 0.0012, z: a.z + Math.sin(ang) * rad, r: r * a.s, ry: rnd() * 6.283 });
      }
      if (ai % 3 === 0) {
        const ang = rnd() * 6.283, rad = rnd() * a.s * 0.9;
        blossoms.push({ x: a.x + Math.cos(ang) * rad, y: y0 + 0.10, z: a.z + Math.sin(ang) * rad, s: 0.16 + rnd() * 0.08 });
      }
    } else if (a.kind === 'lotus') {
      const nl = 4 + (ai % 3);
      for (let k = 0; k < nl; k++) {
        const ang = (k / nl) * 6.283 + rnd() * 0.6, rad = (0.35 + rnd() * 0.55) * a.s * 1.2;
        pads.push({ x: a.x + Math.cos(ang) * rad, y: y0 + 0.006 + k * 0.0015, z: a.z + Math.sin(ang) * rad, r: (0.46 + rnd() * 0.16) * a.s, ry: rnd() * 6.283 });
      }
      const nb = 1 + (ai % 2);
      for (let k = 0; k < nb; k++) {
        const ang = rnd() * 6.283, rad = rnd() * a.s * 0.35;
        const item = { x: a.x + Math.cos(ang) * rad, y: y0 + 0.2 + rnd() * 0.08, z: a.z + Math.sin(ang) * rad, s: 0.19 + rnd() * 0.07 };
        if (ai % 3 === 0) blossomsW.push(item); else blossoms.push(item);
      }
    } else if (a.kind === 'float') {
      const n = 8 + (ai % 4) * 2;
      for (let k = 0; k < n; k++) {
        const ang = rnd() * 6.283, rad = Math.sqrt(rnd()) * a.s * 1.25;
        duck.push({ x: a.x + Math.cos(ang) * rad, y: y0 + 0.003 + k * 0.0008, z: a.z + Math.sin(ang) * rad, r: (0.09 + rnd() * 0.11) * a.s });
      }
    } else if (a.kind === 'iris') {
      const n = 5 + (ai % 3) * 2;
      for (let k = 0; k < n; k++) {
        const ang = rnd() * 6.283, rad = rnd() * a.s * 0.45;
        const h = a.h * (0.72 + rnd() * 0.5);
        const bx = a.x + Math.cos(ang) * rad, bz = a.z + Math.sin(ang) * rad;
        reedBlades.push({ x: bx, y: y0 - 0.04, z: bz, h: h, w: 0.055, rx: (rnd() - 0.5) * 0.24, rz: (rnd() - 0.5) * 0.24, ry: rnd() * 6.283 });
        if (k % 2 === 0) irisFlowers.push({ x: bx + (rnd() - 0.5) * 0.1, y: y0 + h * 0.86, z: bz + (rnd() - 0.5) * 0.1, s: 0.12 + rnd() * 0.07 });
      }
    } else { // blade — 부들·갈대
      const n = 6 + (ai % 3) * 2;
      for (let k = 0; k < n; k++) {
        const ang = rnd() * 6.283, rad = rnd() * a.s * 0.5;
        const h = a.h * (0.68 + rnd() * 0.55);
        const bx = a.x + Math.cos(ang) * rad, bz = a.z + Math.sin(ang) * rad;
        reedBlades.push({ x: bx, y: y0 - 0.05, z: bz, h: h, w: 0.062, rx: (rnd() - 0.5) * 0.2, rz: (rnd() - 0.5) * 0.2, ry: rnd() * 6.283 });
        if (rnd() < 0.34) plumes.push({ x: bx, y: y0 - 0.05 + h + 0.02, z: bz, s: 1.0 + rnd() * 0.4, ry: rnd() * 6.283 });
      }
    }
  });
  // 잎판(수련잎·연잎)
  if (pads.length) {
    const geo = new THREE.CircleGeometry(1, 11);
    geo.rotateX(-Math.PI / 2);
    const inst = new THREE.InstancedMesh(geo, M.lilyPad, pads.length);
    inst.name = `aquatic-pads-${pads.length}`;
    pads.forEach((p, i) => setInst(inst, i, p.x, p.y, p.z, p.r, 1, p.r, p.ry));
    inst.instanceMatrix.needsUpdate = true; inst.frustumCulled = false; grp.add(inst);
  }
  if (duck.length) {
    const geo = new THREE.CircleGeometry(1, 8);
    geo.rotateX(-Math.PI / 2);
    const inst = new THREE.InstancedMesh(geo, M.duckweed, duck.length);
    inst.name = `aquatic-duckweed-${duck.length}`;
    duck.forEach((p, i) => setInst(inst, i, p.x, p.y, p.z, p.r, 1, p.r, i * 1.3));
    inst.instanceMatrix.needsUpdate = true; inst.frustumCulled = false; grp.add(inst);
  }
  // 부들·창포 잎 블레이드
  if (reedBlades.length) {
    const geo = new THREE.ConeGeometry(1, 1, 4, 1, true);
    geo.translate(0, 0.5, 0);
    const inst = new THREE.InstancedMesh(geo, M.leafReed, reedBlades.length);
    inst.name = `aquatic-blades-${reedBlades.length}`;
    reedBlades.forEach((b, i) => setInst(inst, i, b.x, b.y, b.z, b.w * 1.5, b.h, b.w * 1.5, b.ry, b.rx, b.rz));
    inst.instanceMatrix.needsUpdate = true; inst.frustumCulled = false; grp.add(inst);
  }
  if (plumes.length) {
    const geo = new THREE.ConeGeometry(0.075, 0.38, 5);
    const inst = new THREE.InstancedMesh(geo, M.reedPlume, plumes.length);
    inst.name = `aquatic-plumes-${plumes.length}`;
    plumes.forEach((p, i) => setInst(inst, i, p.x, p.y + 0.14, p.z, p.s, p.s, p.s, p.ry));
    inst.instanceMatrix.needsUpdate = true; inst.frustumCulled = false; grp.add(inst);
  }
  const mkBloom = (list, mat, name) => {
    if (!list.length) return;
    const geo = new THREE.IcosahedronGeometry(1, 1);
    const inst = new THREE.InstancedMesh(geo, mat, list.length);
    inst.name = `${name}-${list.length}`;
    list.forEach((p, i) => setInst(inst, i, p.x, p.y, p.z, p.s, p.s * 0.62, p.s, i * 0.7));
    inst.instanceMatrix.needsUpdate = true; inst.frustumCulled = false; grp.add(inst);
  };
  mkBloom(blossoms, M.lotusBloom, 'aquatic-lotus-blooms');
  mkBloom(blossomsW, M.lotusBloomWhite, 'aquatic-lotus-white');
  mkBloom(irisFlowers, M.irisBloom, 'aquatic-iris-blooms');
  grp.userData = { pads: pads.length, blades: reedBlades.length, plumes: plumes.length, blossoms: blossoms.length + blossomsW.length, iris: irisFlowers.length, duckweed: duck.length };
  return grp;
}

// ── 기둥 담쟁이 (절차적 알파 잎 카드 텍스처) ──────────────────────────────────
function makeIvyTexture(pal) {
  const P = Object.assign({ hue0: 88, hueSpan: 44, sat0: 30, satSpan: 20, lit0: 20, litSpan: 20, strokeH: 80, strokeS: 28, strokeL: 26 }, pal || {});
  const c = document.createElement('canvas');
  c.width = 256; c.height = 384;
  const g = c.getContext('2d');
  function draw(pl) {
    const Q = pl ? Object.assign({}, P, pl) : P;
    const rnd = h32(3701);
    g.clearRect(0, 0, 256, 384);
    for (let s = 0; s < 4; s++) {
      let x = 38 + s * 60 + rnd() * 16, y = 384;
      g.strokeStyle = `hsla(${Q.strokeH}, ${Q.strokeS}%, ${Q.strokeL}%, 0.9)`;
      g.lineWidth = 2.2;
      g.beginPath(); g.moveTo(x, y);
      while (y > 0) { x += (rnd() - 0.5) * 22; y -= 18 + rnd() * 14; g.lineTo(Math.max(12, Math.min(244, x)), y); }
      g.stroke();
    }
    for (let k = 0; k < 230; k++) {
      const cx = 14 + rnd() * 228, cy = 10 + rnd() * 364;
      const rx = 9 + rnd() * 12, ry = rx * (0.78 + rnd() * 0.45);
      const rot = rnd() * Math.PI * 2;
      const hue = Q.hue0 + rnd() * Q.hueSpan;
      const sat = Q.sat0 + rnd() * Q.satSpan;
      const lit = Q.lit0 + rnd() * Q.litSpan;
      g.fillStyle = `hsl(${hue.toFixed(0)}, ${sat.toFixed(0)}%, ${lit.toFixed(0)}%)`;
      g.beginPath(); g.ellipse(cx, cy, rx, ry, rot, 0, Math.PI * 2); g.fill();
      g.strokeStyle = `hsla(${(hue + 12).toFixed(0)}, 30%, ${(lit + 14).toFixed(0)}%, 0.55)`;
      g.lineWidth = 1;
      g.beginPath(); g.moveTo(cx - Math.cos(rot) * rx * 0.8, cy - Math.sin(rot) * rx * 0.8); g.lineTo(cx + Math.cos(rot) * rx * 0.8, cy + Math.sin(rot) * rx * 0.8); g.stroke();
    }
  }
  draw(null);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  t.needsUpdate = true;
  t.userData.seasonCanvas = { draw: (p) => { draw(p); t.needsUpdate = true; } };
  return t;
}

function buildIvy(Z, M) {
  const grp = new THREE.Group(); grp.name = 'z37-ivy';
  if (!Z.ivy || !Z.ivy.length) return grp;
  const mat = new THREE.MeshStandardMaterial({ map: makeIvyTexture(), alphaTest: 0.36, side: THREE.DoubleSide, roughness: 0.9, metalness: 0.0 });
  const geo = new THREE.PlaneGeometry(1, 1);
  const inst = new THREE.InstancedMesh(geo, mat, Z.ivy.length);
  inst.name = `z37-ivy-cards-${Z.ivy.length}`;
  Z.ivy.forEach((it, i) => {
    setInst(inst, i, it.x, it.y, it.z, it.w, it.h, 1, it.ry, 0, 0);
    const t = it.tint || [1, 1, 1];
    inst.setColorAt(i, _c.setRGB(t[0], t[1], t[2]));
  });
  inst.instanceMatrix.needsUpdate = true;
  if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  inst.frustumCulled = false;
  grp.add(inst);
  grp.userData = { cards: Z.ivy.length };
  return grp;
}

// ── v3.7.4 반지하 생태공원 덩굴원 — 수조벽·격벽·퍼골라 담쟁이/덩굴 카드 ─────────────
function buildVines(Z, M) {
  const grp = new THREE.Group(); grp.name = 'z37-vines';
  const list = Z.vines || [];
  if (!list.length) return grp;
  const mat = new THREE.MeshStandardMaterial({ map: makeIvyTexture(), alphaTest: 0.36, side: THREE.DoubleSide, roughness: 0.9, metalness: 0.0 });
  const geo = new THREE.PlaneGeometry(1, 1);
  const inst = new THREE.InstancedMesh(geo, mat, list.length);
  inst.name = `z37-vine-cards-${list.length}`;
  list.forEach((it, i) => {
    setInst(inst, i, it.x, it.y, it.z, it.w, it.h, 1, it.ry, 0, 0);
    const t = it.tint || [1, 1, 1];
    inst.setColorAt(i, _c.setRGB(t[0], t[1], t[2]));
  });
  inst.instanceMatrix.needsUpdate = true;
  if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  inst.frustumCulled = false;
  grp.add(inst);
  grp.userData = { cards: list.length };
  return grp;
}

// ── 벤치 (glb 인스턴싱 · 기존과 같은 1.55 배율) ───────────────────────────────
function buildBenches37(Z, models) {
  const grp = new THREE.Group(); grp.name = 'z37-benches';
  const model = models.bench;
  const list = Z.benches || [];
  if (!model || !list.length) return grp;
  const inst = new THREE.InstancedMesh(model.geometry, model.material, list.length);
  inst.name = `z37-bench-${list.length}`;
  list.forEach((b, i) => setInst(inst, i, b.x, b.y, b.z, 1.55, 1.55, 1.55, b.rotY || 0));
  inst.instanceMatrix.needsUpdate = true; inst.frustumCulled = false;
  grp.add(inst);
  return grp;
}

// ── 가로등 (기존 조명 빌더와 동일 형상) ─────────────────────────────────────────
function buildLamps37(Z, M) {
  const grp = new THREE.Group(); grp.name = 'z37-lamps';
  const list = Z.lamps || [];
  if (!list.length) return grp;
  const H = 3.6;
  const baseGeo = uvCylGeometry(0.17, 0.22, 0.34, 10, 1.2);
  const poleGeo = uvCylGeometry(0.055, 0.075, H, 8, 1.2);
  const armGeo = new THREE.BoxGeometry(0.66, 0.07, 0.07);
  const headGeo = new THREE.BoxGeometry(0.36, 0.42, 0.36);
  const capGeo = new THREE.BoxGeometry(0.46, 0.07, 0.46);
  const parts = [baseGeo, poleGeo, armGeo, headGeo, capGeo].map((g, i) => {
    const m = new THREE.InstancedMesh(g, i === 3 ? M.lampGlow : M.steelDark, list.length);
    m.name = `z37-lamp-part-${i}`; m.frustumCulled = false; return m;
  });
  list.forEach((l, i) => {
    const ry = (i * 1.13) % (Math.PI * 2);
    setInst(parts[0], i, l.x, l.y + 0.17, l.z, 1, 1, 1, ry);
    setInst(parts[1], i, l.x, l.y + 0.34 + H / 2 - 0.1, l.z, 1, 1, 1, ry);
    const ax = Math.cos(ry) * 0.3, az = -Math.sin(ry) * 0.3;
    setInst(parts[2], i, l.x + ax, l.y + H + 0.22, l.z + az, 1, 1, 1, ry);
    setInst(parts[3], i, l.x + ax * 1.95, l.y + H + 0.02, l.z + az * 1.95, 1, 1, 1, ry);
    setInst(parts[4], i, l.x + ax * 1.95, l.y + H + 0.27, l.z + az * 1.95, 1, 1, 1, ry);
  });
  parts.forEach((m) => { m.instanceMatrix.needsUpdate = true; grp.add(m); });
  grp.userData = { count: list.length };
  return grp;
}

// ── 안내판 (한글 CanvasTexture — props.js signTexture 재사용) ────────────────────
function buildSigns37(Z, M) {
  const grp = new THREE.Group(); grp.name = 'z37-signs';
  for (const s of (Z.signs || [])) {
    const g = new THREE.Group();
    g.position.set(s.x, s.y, s.z);
    g.rotation.y = s.rotY || 0;
    g.userData = { kind: 'sign', name: s.id };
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

// ── 파라솔 (카페 테라스) ────────────────────────────────────────────────────────
function buildParasols(Z, M) {
  const grp = new THREE.Group(); grp.name = 'z37-parasols';
  for (const p of (Z.parasols || [])) {
    const g = new THREE.Group(); g.position.set(p.x, p.y, p.z); g.rotation.y = p.rotY || 0; g.name = 'z37-parasol';
    addCyl(g, M.steelDark, 0.035, 0.045, 2.35, 0, 1.175, 0, { radial: 8, tile: 1.0 });
    addCyl(g, M.steelDark, 0.22, 0.26, 0.06, 0, 0.03, 0, { radial: 12, tile: 1.0 });
    const mat = p.color === '#b9583f' ? M.parasolRust : M.parasolCream;
    const canopy = new THREE.Mesh(new THREE.ConeGeometry(1.55, 0.52, 8, 1, true), mat);
    canopy.position.y = 2.36; canopy.name = 'parasol-canopy';
    g.add(canopy);
    const fin = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.22, 6), M.steelDark);
    fin.position.y = 2.72; g.add(fin);
    grp.add(g);
  }
  grp.userData = { count: (Z.parasols || []).length };
  return grp;
}

// ── 목재 데크 (습초지 전망대 · 카페 테라스 · 수질정화원 쉼터) ────────────────────
function buildDecks(Z, M) {
  const grp = new THREE.Group(); grp.name = 'z37-decks';
  for (const d of (Z.decks || [])) {
    const g = new THREE.Group(); g.position.set(d.cx, 0, d.cz); g.rotation.y = d.rot; g.name = `z37-deck-${d.id}`;
    g.userData = { kind: 'deck', id: d.id };
    const W = d.w, D = d.d, topY = d.topY, th = d.thick || 0.22;
    // 상판(플랭크) + 하부 장선
    addBox(g, M.wood, W, th, D, 0, topY - th / 2, 0, { tile: 1.6, name: 'deck-deck' });
    for (const sv of [-1, 1]) addBox(g, M.woodDark, W, 0.18, 0.14, 0, topY - th - 0.08, sv * (D / 2 - 0.25), { tile: 1.4, name: 'deck-joist' });
    // 기둥 (네 모서리 + 긴 변 중간) — 지반까지 내려 꽂는다 (사면 데크는 넉넉히 길게)
    const px = [-(W / 2 - 0.25), W / 2 - 0.25];
    const pz = [-(D / 2 - 0.25), D / 2 - 0.25];
    const postH = Math.max(0.8, (d.postDrop || 1.0) + 1.6);
    for (const x of px) for (const z of pz) {
      addBox(g, M.woodDark, 0.16, postH, 0.16, x, topY - th - postH / 2, z, { tile: 1.3, name: 'deck-post' });
    }
    if (d.rail) {
      const hr = 0.96;
      for (const sv of [-1, 1]) {
        addBox(g, M.wood, W, 0.08, 0.09, 0, topY + hr, sv * (D / 2 - 0.06), { tile: 1.4, name: 'deck-rail' });
        addBox(g, M.woodDark, W, 0.05, 0.06, 0, topY + hr * 0.52, sv * (D / 2 - 0.06), { tile: 1.4, name: 'deck-midrail' });
        for (let k = 0; k <= Math.round(W / 1.5); k++) {
          const x = -W / 2 + 0.06 + (k / Math.round(W / 1.5)) * (W - 0.12);
          addBox(g, M.woodDark, 0.09, hr, 0.09, x, topY + hr / 2, sv * (D / 2 - 0.06), { tile: 1.3, name: 'deck-rail-post' });
        }
      }
    }
    if (d.roof) {
      const rh = 2.5;
      for (const x of [-(W / 2 - 0.3), W / 2 - 0.3]) for (const z of [-(D / 2 - 0.3), D / 2 - 0.3]) {
        addBox(g, M.woodDark, 0.14, rh, 0.14, x, topY + rh / 2, z, { tile: 1.3, name: 'deck-roof-post' });
      }
      for (const sv of [-1, 1]) addBox(g, M.woodDark, W + 0.3, 0.16, 0.14, 0, topY + rh, sv * (D / 2 - 0.3), { tile: 1.4, name: 'deck-roof-beam' });
      const n = Math.round((W + 0.4) / 0.55);
      for (let k = 0; k <= n; k++) {
        const x = -(W + 0.4) / 2 + (k / n) * (W + 0.4);
        addBox(g, M.wood, 0.1, 0.09, D + 0.5, x, topY + rh + 0.16, 0, { tile: 1.4, name: 'deck-roof-slat' });
      }
    }
    grp.add(g);
  }
  return grp;
}

// ── 전통 석등 (선유정 앞) ────────────────────────────────────────────────────────
function buildStoneLanterns(Z, M) {
  const grp = new THREE.Group(); grp.name = 'z37-lanterns';
  for (const l of (Z.stoneLanterns || [])) {
    const g = new THREE.Group(); g.position.set(l.x, l.y, l.z); g.rotation.y = l.rotY || 0; g.name = 'z37-stoneLantern';
    addBox(g, M.graniteDark, 0.78, 0.22, 0.78, 0, 0.09, 0, { tile: 1.2, name: 'lantern-base' });
    addCyl(g, M.graniteDark, 0.15, 0.19, 1.0, 0, 0.70, 0, { radial: 8, tile: 1.2 });
    addBox(g, M.granite, 0.56, 0.12, 0.56, 0, 1.26, 0, { tile: 1.2, name: 'lantern-plate' });
    addBox(g, M.lanternGlow, 0.36, 0.36, 0.36, 0, 1.50, 0, { tile: 1.2, name: 'lantern-glow' });
    for (const [ux, uz] of [[-0.24, -0.24], [0.24, -0.24], [-0.24, 0.24], [0.24, 0.24]]) addBox(g, M.graniteDark, 0.08, 0.42, 0.08, ux, 1.51, uz, { tile: 1.0, name: 'lantern-pillar' });
    const roof = new THREE.Mesh(new THREE.ConeGeometry(0.62, 0.42, 4, 1), M.roofTile);
    roof.position.y = 1.93; roof.rotation.y = Math.PI / 4; roof.name = 'lantern-roof'; g.add(roof);
    addCyl(g, M.graniteDark, 0.07, 0.09, 0.22, 0, 2.22, 0, { radial: 6, tile: 1.0 });
    grp.add(g);
  }
  return grp;
}

// ── 자전거 거치대 (반원호 강관 5개) ──────────────────────────────────────────────
function buildBikeRacks(Z, M) {
  const grp = new THREE.Group(); grp.name = 'z37-bikeRacks';
  const total = (Z.bikeRacks || []).reduce((a, r) => a + (r.hoops || 5), 0);
  if (!total) return grp;
  const geo = new THREE.TorusGeometry(0.36, 0.042, 6, 14, Math.PI);
  const inst = new THREE.InstancedMesh(geo, M.steelSilver, total);
  inst.name = `z37-bike-hoops-${total}`;
  // Torus 반원(0..π) → 위로 솟은 호. 호 중심 y = 지면 + 0.36
  let j = 0;
  for (const r of Z.bikeRacks) {
    const n = r.hoops || 5;
    for (let k = 0; k < n; k++) {
      const lu = (k - (n - 1) / 2) * 0.66;
      const wx = r.x + lu * Math.cos(r.rotY), wz = r.z - lu * Math.sin(r.rotY);
      setInst(inst, j++, wx, r.y + 0.36, wz, 1, 1, 1, r.rotY);
    }
  }
  inst.instanceMatrix.needsUpdate = true; inst.frustumCulled = false;
  grp.add(inst);
  return grp;
}

// ── 화단 (목재 테두리 + 흙 + 초화 블롭) ──────────────────────────────────────────
function buildBeds(Z, M) {
  const grp = new THREE.Group(); grp.name = 'z37-beds';
  const blobs = [], blooms = [];
  (Z.beds || []).forEach((b, bi) => {
    const g = new THREE.Group(); g.position.set(b.cx, 0, b.cz); g.rotation.y = b.rot; g.name = `z37-bed-${bi}`;
    const h = 0.42, W = b.w, D = b.d;
    const topY = b.topY;
    addBox(g, M.woodDark, W, h, 0.14, 0, topY - h / 2, -D / 2 + 0.07, { tile: 1.4, name: 'bed-edge' });
    addBox(g, M.woodDark, W, h, 0.14, 0, topY - h / 2, D / 2 - 0.07, { tile: 1.4, name: 'bed-edge' });
    addBox(g, M.woodDark, 0.14, h, D - 0.28, -W / 2 + 0.07, topY - h / 2, 0, { tile: 1.4, name: 'bed-edge' });
    addBox(g, M.woodDark, 0.14, h, D - 0.28, W / 2 - 0.07, topY - h / 2, 0, { tile: 1.4, name: 'bed-edge' });
    addBox(g, M.bedSoil, W - 0.26, 0.1, D - 0.26, 0, topY - 0.06, 0, { tile: 1.2, name: 'bed-soil' });
    const rnd = h32(700 + bi * 53);
    const n = Math.max(4, Math.round(W * D * 1.1));
    for (let k = 0; k < n; k++) {
      const lu = (rnd() - 0.5) * (W - 0.6), lv = (rnd() - 0.5) * (D - 0.5);
      const wx = b.cx + lu * Math.cos(b.rot) + lv * Math.sin(b.rot);
      const wz = b.cz - lu * Math.sin(b.rot) + lv * Math.cos(b.rot);
      const s = 0.22 + rnd() * 0.22;
      blobs.push({ x: wx, y: topY + 0.06 + s * 0.4, z: wz, s, i: k });
      if (k % 2 === 0) blooms.push({ x: wx + (rnd() - 0.5) * 0.25, y: topY + 0.2 + rnd() * 0.16, z: wz + (rnd() - 0.5) * 0.25, s: 0.07 + rnd() * 0.05, c: k % 3 });
    }
    grp.add(g);
  });
  if (blobs.length) {
    const geo = new THREE.IcosahedronGeometry(1, 1);
    const instA = new THREE.InstancedMesh(geo, M.leafA, blobs.length);
    instA.name = `bed-shrub-blobs-${blobs.length}`;
    blobs.forEach((p, i) => setInst(instA, i, p.x, p.y, p.z, p.s, p.s * 0.82, p.s, i * 1.3));
    instA.instanceMatrix.needsUpdate = true; instA.frustumCulled = false; grp.add(instA);
  }
  if (blooms.length) {
    const geo = new THREE.IcosahedronGeometry(1, 0);
    const mats = [M.flowerPink, M.flowerYellow, M.flowerWhite];
    mats.forEach((mat, ci) => {
      const list = blooms.filter((b) => b.c === ci);
      if (!list.length) return;
      const inst = new THREE.InstancedMesh(geo, mat, list.length);
      inst.name = `bed-blooms-${ci}-${list.length}`;
      list.forEach((p, i) => setInst(inst, i, p.x, p.y, p.z, p.s, p.s * 0.8, p.s, i * 0.9));
      inst.instanceMatrix.needsUpdate = true; inst.frustumCulled = false; grp.add(inst);
    });
  }
  return grp;
}

// ── 숲바닥·초지 데칼 (ground + 2~3.5 cm) ─────────────────────────────────────────
function buildDecals(Z, M) {
  const grp = new THREE.Group(); grp.name = 'z37-decals';
  for (const d of (Z.decals || [])) {
    const mat = d.kind === 'leaves' ? M.leaves : (d.kind === 'meadow' ? M.meadow : M.mud);
    const geo = new THREE.CircleGeometry(1, 26);
    const m = new THREE.Mesh(geo, mat);
    m.rotation.x = -Math.PI / 2;
    m.rotation.z = -d.rot;
    m.scale.set(d.rx, d.rz, 1);
    m.position.set(d.cx, d.y, d.cz);
    m.name = `z37-decal-${d.kind}`;
    m.renderOrder = 0;
    grp.add(m);
  }
  return grp;
}

function buildBinoculars(Z, models, M) {
  const grp = new THREE.Group(); grp.name = 'z37-binoculars';
  for (const b of (Z.binoculars || [])) {
    const g = new THREE.Group(); g.position.set(b.x, b.y, b.z); g.rotation.y = b.rotY || 0; g.name = 'z37-binocular-stand';
    // 강관 받침대 + 상판
    addCyl(g, M.steelDark, 0.05, 0.06, b.pedestalH || 0.95, 0, (b.pedestalH || 0.95) / 2, 0, { radial: 10, tile: 1.0 });
    addCyl(g, M.steelDark, 0.2, 0.24, 0.05, 0, 0.025, 0, { radial: 12, tile: 1.0 });
    addBox(g, M.steelDark, 0.34, 0.05, 0.24, 0, (b.pedestalH || 0.95) + 0.02, 0, { tile: 1.0, name: 'binocular-plate' });
    const model = models.binoculars;
    if (model) {
      const mesh = new THREE.Mesh(model.geometry, model.material);
      const sc = MODEL_SCALE37.binoculars || 1;
      mesh.scale.set(sc, sc, sc);
      mesh.position.set(0, (b.pedestalH || 0.95) + 0.05 - (model.geometry.boundingBox ? model.geometry.boundingBox.min.y * sc : 0), 0.02);
      mesh.name = 'binocular-model';
      g.add(mesh);
    }
    grp.add(g);
  }
  return grp;
}

// ── 통합 빌더 ────────────────────────────────────────────────────────────────────
export function buildZones37(Z, models, M, opts) {
  const group = new THREE.Group();
  group.name = 'zones37-stage37';
  if (!Z) return group;
  const t = buildTrees({ trees: Z.trees || [] }, M, { lite: true }); t.name = 'z37-trees'; group.add(t);
  const w = buildWillows({ willows: Z.willows || [] }, M); w.name = 'z37-willows'; group.add(w);
  const r = buildReeds({ reeds: Z.reeds || [] }, M); r.name = 'z37-reeds'; group.add(r);
  group.add(buildGlbInstances('z37-shrubs', Z.shrubs, models));
  group.add(buildGlbInstances('z37-grass', Z.grass, models));
  group.add(buildGlbInstances('z37-flowers', Z.flowers, models));
  group.add(buildGlbInstances('z37-rocks', Z.rocks, models));
  group.add(buildGlbInstances('z37-potted', Z.potted, models));
  group.add(buildGlbInstances('z37-tables', Z.tables, models));
  group.add(buildGlbInstances('z37-bins', Z.bins, models));
  group.add(buildStream(Z, M));
  group.add(buildAquatics(Z, M));
  group.add(buildIvy(Z, M));
  group.add(buildVines(Z, M));
  group.add(buildBenches37(Z, models));
  group.add(buildLamps37(Z, M));
  group.add(buildSigns37(Z, M));
  group.add(buildParasols(Z, M));
  group.add(buildDecks(Z, M));
  group.add(buildStoneLanterns(Z, M));
  group.add(buildBikeRacks(Z, M));
  group.add(buildBeds(Z, M));
  group.add(buildDecals(Z, M));
  group.add(buildBinoculars(Z, models, M));
  group.userData = { kind: 'zones37', counts: Z.counts };
  void opts;
  return group;
}
