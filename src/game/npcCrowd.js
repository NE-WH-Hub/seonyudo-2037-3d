// 선유도 v2 — 6단계(v6.0): NPC 산책객 18명 (인스턴스드 · 8 드로우콜)
//  · 경로: mainSpine(중앙 주 산책로) 4 · riverLoop(수변 순환) 4 · 선유교(무지개다리 원호 아치) 2 · 피크닉 잔디밭 2 ·
//          시간의 정원 육교 2 · v5.1 직각 지하 6중정 4(중앙 계단 광장·대나무길·사계절 초화·수경)
//  · 다리·팔 스윙(걷기 위상) + 발밑 부드러운 그림자 · 옷/머리/피부 색과 키가 각기 다르다.
//  · 파츠 8종(몸통·머리·헤어·양팔·양다리·그림자)을 InstancedMesh 1개씩으로 그려 18명이 8 드로우콜.

import * as THREE from 'three';
import { getWalkSurface } from '../experience/walkSurface.js';
import { tgWorld } from '../terrain/timeGardenShape.js';
import { buildSeonyugyoLayout } from '../bridges/bridgeGeometry.js';

export const NPC_COUNT = 18;
export const NPC_SHADOW_Y = 0.02;

function tgPts(uvs) { return uvs.map((p) => tgWorld(p[0], p[1])); }

function seonyugyoPts() {
  const G = buildSeonyugyoLayout();
  const M = G.meta;
  const out = [];
  const push = (x, z) => out.push([x, z]);
  const sa = G.southApproach;
  for (let i = 0; i <= 4; i++) { const t = i / 4; push(sa.start[0] + (sa.end[0] - sa.start[0]) * t, sa.start[1] + (sa.end[1] - sa.start[1]) * t); }
  const C = M.archCenter, U = M.archAxisUnit;
  const hs = M.archDeckHalfSpan;
  for (let i = 1; i <= 16; i++) { const s = -hs + (2 * hs) * (i / 16); push(C[0] + U[0] * s, C[1] + U[1] * s); }
  const nb = G.northBridge;
  for (let i = 1; i <= 4; i++) { const t = i / 4; push(nb.start[0] + (nb.end[0] - nb.start[0]) * t, nb.start[1] + (nb.end[1] - nb.start[1]) * t); }
  return out;
}

// 경로 정의 — [x, z] 월드 좌표(높이는 walkSurface 로 표본)
export const NPC_ROUTES = [
  { id: 'mainSpineA', label: '중앙 주 산책로(동)', closed: false,
    pts: [[106.0, 62.4], [99.6, 69.2], [90.6, 80.3], [83.8, 76.5], [70.2, 68.0], [54.9, 58.5], [39.7, 49.0], [25.7, 32.5], [13.4, 27.3], [0.8, 19.1], [-11.8, 10.9], [-22.6, 0.6], [-35.0, -3.1], [-49.0, -4.8], [-63.0, -8.7], [-77.0, -15.5]] },
  { id: 'mainSpineB', label: '중앙 주 산책로(서)', closed: false,
    pts: [[-82.0, -24.0], [-82.0, -34.0], [-86.5, -53.0], [-100.0, -68.5], [-110.0, -74.0], [-121.0, -76.0], [-132.0, -72.0], [-142.0, -65.5], [-150.0, -59.0], [-158.0, -56.0], [-170.0, -69.5], [-180.2, -77.8], [-184.0, -80.0]] },
  { id: 'riverLoop', label: '외곽 수변 산책로', closed: false,
    pts: [[169.5, 24.4], [182.0, 34.6], [193.4, 46.8], [177.28, 56.25], [164.56, 76.6], [168.52, 93.28], [180.40, 100.7], [191.53, 102.89], [202.13, 85.93], [209.80, 74.2], [220.40, 78.4], [223.30, 85.5], [218.20, 95.7], [208.60, 109.0], [197.60, 122.2], [186.20, 117.8], [175.00, 108.7], [154.40, 96.3], [143.90, 108.2], [148.80, 119.2], [146.50, 131.5], [150.20, 155.0], [136.50, 148.2], [117.50, 138.5], [99.50, 128.9], [82.50, 118.1], [65.50, 107.0], [48.50, 96.0], [31.50, 85.0], [14.50, 73.9], [-2.50, 62.9], [-19.50, 51.9], [-36.40, 40.8], [-53.30, 29.8], [-70.50, 18.7]] },
  { id: 'seonyugyo', label: '선유교', closed: false, special: 'seonyugyo', pts: seonyugyoPts() },
  { id: 'picnicMeadow', label: '피크닉 잔디밭', closed: true,
    pts: [[-150.5, -97.8], [-138.0, -95.5], [-127.0, -93.5], [-122.5, -91.5], [-131.0, -86.0], [-136.0, -81.0], [-142.0, -77.0], [-148.6, -72.5], [-154.0, -70.6], [-159.0, -77.0], [-164.0, -83.0], [-162.0, -90.0], [-156.0, -98.5]] },
  { id: 'timeGarden', label: '시간의 정원 육교', closed: false,
    pts: tgPts([[-18.0, -6.4], [-10.0, -6.4], [-2.0, -6.4], [6.0, -6.4], [14.0, -6.4], [20.0, -6.4]]) },
  { id: 'tgwPlaza', label: '중앙 계단 광장', closed: true, pts: tgPts([[-3.5, -33.0], [3.5, -33.0], [3.5, -27.0], [-3.5, -27.0]]) },
  { id: 'tgwBamboo', label: '대나무길 중정', closed: true, pts: tgPts([[-11.0, -68.0], [-19.0, -68.0], [-19.0, -80.0], [-11.0, -80.0]]) },
  { id: 'tgwFlower', label: '사계절 초화·허브 중정', closed: true, pts: tgPts([[10.0, -60.0], [20.0, -60.0], [20.0, -70.0], [10.0, -70.0]]) },
  { id: 'tgwWater', label: '수경·폭포 중정', closed: false, pts: tgPts([[9.0, -28.0], [13.0, -28.2], [17.0, -28.4], [19.0, -29.0], [20.0, -30.0], [21.0, -31.0]]) },
];

// 18명 배치 — 노선별 인원(4/4/4/2/2/2/4… 합 18) · 다양한 속도·색·키
const CREW = [
  ['mainSpineA', 0.06], ['mainSpineA', 0.32], ['mainSpineA', 0.64], ['mainSpineB', 0.35],
  ['riverLoop', 0.04], ['riverLoop', 0.28], ['riverLoop', 0.52], ['riverLoop', 0.76],
  ['seonyugyo', 0.22], ['seonyugyo', 0.72],
  ['picnicMeadow', 0.20], ['picnicMeadow', 0.70],
  ['timeGarden', 0.25], ['timeGarden', 0.70],
  ['tgwPlaza', 0.15], ['tgwBamboo', 0.40], ['tgwFlower', 0.60], ['tgwWater', 0.20],
];

const JACKETS = [0xd9534f, 0x3b7dd8, 0xf2b134, 0x49b26e, 0x8e5bd1, 0xe07a3f, 0x2fa3a8, 0xef7fa8, 0x5b6b7a, 0x9ecb3b,
  0xc7473a, 0x2f6fb0, 0xe8a33d, 0x3f8f62, 0x7a5bbf, 0xf08c4c, 0x2b8f96, 0xd96c9a];
const PANTS = [0x2c3442, 0x4a5568, 0x6b5b4b, 0x30343c, 0x3f5a7a, 0x566b3a, 0x3a3f4a, 0x5c4a3f];
const SKINS = [0xe8b48e, 0xd9a07c, 0xf0c3a0, 0xc98f6b, 0xe2ac86];
const HAIRS = [0x1f2328, 0x3a2c22, 0x5a4632, 0x2b2b33, 0x6b6b6b, 0x101216];

function shadowTexture() {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 64;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(32, 32, 2, 32, 32, 31);
  grd.addColorStop(0, 'rgba(8,12,16,0.62)');
  grd.addColorStop(0.55, 'rgba(8,12,16,0.32)');
  grd.addColorStop(1, 'rgba(8,12,16,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function sampleRoute(def) {
  const raw = def.pts;
  const P = raw.map((p) => ({ x: p[0], z: p[1] }));
  if (def.closed && (P[0].x !== P[P.length - 1].x || P[0].z !== P[P.length - 1].z)) P.push({ x: P[0].x, z: P[0].z });
  const pts = [];
  let lastY = 13.8;
  for (let i = 0; i < P.length; i++) {
    const a = P[i];
    const prev = i > 0 ? P[i - 1] : null;
    if (prev) {
      const len = Math.hypot(a.x - prev.x, a.z - prev.z);
      const n = Math.max(1, Math.round(len / 2.4));
      for (let k = 1; k <= n; k++) {
        const t = k / n;
        const x = prev.x + (a.x - prev.x) * t, z = prev.z + (a.z - prev.z) * t;
        const s = getWalkSurface(x, z, null);
        if (s) lastY = s.y;
        pts.push({ x, z, y: lastY });
      }
    } else {
      const s = getWalkSurface(a.x, a.z, null);
      if (s) lastY = s.y;
      pts.push({ x: a.x, z: a.z, y: lastY });
    }
  }
  if (def.closed) pts.pop();   // 닫힌 경로 — 마지막 점 = 첫 점 중복 제거
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z));
  const segLen = def.closed ? Math.hypot(pts[0].x - pts[pts.length - 1].x, pts[0].z - pts[pts.length - 1].z) : 0;
  const total = cum[cum.length - 1] + segLen;
  return { id: def.id, label: def.label, closed: !!def.closed, pts, cum, total };
}

function posAt(route, s) {
  const total = route.total;
  if (route.closed) { s = ((s % total) + total) % total; } else { s = Math.max(0, Math.min(total, s)); }
  const pts = route.pts, cum = route.cum, n = pts.length;
  let lo = 0, hi = n - 1;
  while (lo < hi - 1) { const mid = (lo + hi) >> 1; if (cum[mid] <= s) lo = mid; else hi = mid; }
  const a = pts[lo];
  let b, segEnd;
  if (lo < n - 1) { b = pts[lo + 1]; segEnd = cum[lo + 1]; }
  else { b = route.closed ? pts[0] : pts[n - 1]; segEnd = total; }
  const sl = Math.max(1e-5, segEnd - cum[lo]);
  const t = Math.max(0, Math.min(1, (s - cum[lo]) / sl));
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t, dx: b.x - a.x, dz: b.z - a.z };
}

export function createNpcCrowd({ scene, group } = {}) {
  const root = new THREE.Group();
  root.name = 'game-npc-crowd-v60';
  if (group) group.add(root); else if (scene) scene.add(root);

  const routes = NPC_ROUTES.map(sampleRoute);
  const routeById = {};
  for (let i = 0; i < routes.length; i++) routeById[routes[i].id] = { route: routes[i], index: i };

  const N = NPC_COUNT;
  const white = () => new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.82, metalness: 0.02 });

  // ── 인스턴스 파츠 (8 드로우콜) ────────────────────────────────────────────────
  const torsoSrc = new THREE.BoxGeometry(0.40, 0.52, 0.22);
  const torsos = new THREE.InstancedMesh(torsoSrc, white(), N);
  torsos.name = 'npc-torsos';
  const headGeo = new THREE.SphereGeometry(0.115, 14, 10);
  const heads = new THREE.InstancedMesh(headGeo, white(), N);
  heads.name = 'npc-heads';
  const hairGeo = new THREE.SphereGeometry(0.122, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.56);
  const hairs = new THREE.InstancedMesh(hairGeo, white(), N);
  hairs.name = 'npc-hairs';
  const armGeo = new THREE.BoxGeometry(0.095, 0.62, 0.11);
  armGeo.translate(0, -0.31, 0);
  const armsL = new THREE.InstancedMesh(armGeo, white(), N);
  const armsR = new THREE.InstancedMesh(armGeo, white(), N);
  armsL.name = 'npc-arms-l'; armsR.name = 'npc-arms-r';
  const legGeo = new THREE.BoxGeometry(0.15, 0.88, 0.17);
  legGeo.translate(0, -0.44, 0);
  const legsL = new THREE.InstancedMesh(legGeo, white(), N);
  const legsR = new THREE.InstancedMesh(legGeo, white(), N);
  legsL.name = 'npc-legs-l'; legsR.name = 'npc-legs-r';
  const shadowMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.25, 1.25), new THREE.MeshBasicMaterial({ map: shadowTexture(), transparent: true, opacity: 0.8, depthWrite: false, color: 0xffffff }), N);
  shadowMesh.name = 'npc-shadows';
  shadowMesh.renderOrder = 2;

  const meshes = [torsos, heads, hairs, armsL, armsR, legsL, legsR, shadowMesh];
  for (let i = 0; i < meshes.length; i++) {
    meshes[i].frustumCulled = false;
    meshes[i].castShadow = false;
    meshes[i].receiveShadow = false;
    root.add(meshes[i]);
  }

  const col = new THREE.Color();
  const npcs = [];
  for (let i = 0; i < N; i++) {
    const crew = CREW[i % CREW.length];
    const rr = routeById[crew[0]] || routeById[routes[0].id];
    const route = rr.route;
    const frac = crew[1];
    const speed = 1.05 + ((i * 37) % 23) / 23 * 0.55;
    const npc = {
      id: 'npc' + (i + 1 < 10 ? '0' : '') + (i + 1),
      route: route.id, routeLabel: route.label, routeIndex: rr.index,
      s: frac * route.total, dir: (i % 2 === 0) ? 1 : -1, speed,
      phase: (i * 1.37) % (Math.PI * 2),
      scale: 0.92 + ((i * 13) % 7) / 7 * 0.14,
      x: 0, y: 0, z: 0, yaw: 0, legSwing: 0, armSwing: 0,
    };
    npcs.push(npc);
    // 인스턴스 색 — 옷·바지·피부·머리
    const jc = JACKETS[i % JACKETS.length];
    const pc = PANTS[(i * 3) % PANTS.length];
    const sc = SKINS[i % SKINS.length];
    const hc = HAIRS[(i * 2) % HAIRS.length];
    torsos.setColorAt(i, col.setHex(jc));
    armsL.setColorAt(i, col.setHex(jc).multiplyScalar(0.86));
    armsR.setColorAt(i, col.setHex(jc).multiplyScalar(0.86));
    legsL.setColorAt(i, col.setHex(pc));
    legsR.setColorAt(i, col.setHex(pc));
    heads.setColorAt(i, col.setHex(sc));
    hairs.setColorAt(i, col.setHex(hc));
    shadowMesh.setColorAt(i, col.setHex(0x000000).lerp(new THREE.Color(0xffffff), 0.0));  // 검정 그림자
  }
  for (const m of meshes) { if (m.instanceColor) m.instanceColor.needsUpdate = true; }

  // 파츠 배치용 임시 행렬
  const _root = new THREE.Matrix4(), _loc = new THREE.Matrix4(), _out = new THREE.Matrix4(), _rot = new THREE.Matrix4();
  const _zero = new THREE.Matrix4().makeScale(0, 0, 0);

  function placeNpc(i, t) {
    const npc = npcs[i];
    const route = routes[npc.routeIndex];
    const p = posAt(route, npc.s);
    npc.x = p.x; npc.y = p.y; npc.z = p.z;
    if (Math.hypot(p.dx, p.dz) > 1e-4) {
      const yaw = Math.atan2(p.dx, -p.dz);
      npc.yaw = yaw;
    }
    const sc = npc.scale;
    const rotY = -npc.yaw;
    _root.makeRotationY(rotY);
    _root.scale(new THREE.Vector3(sc, sc, sc));
    _root.setPosition(p.x, p.y, p.z);

    // 걷기 위상 — 위상으로 다리·팔 스윙
    const sw = Math.sin(npc.phase);
    const legA = 0.46, armA = 0.40;
    npc.legSwing = sw * legA;
    npc.armSwing = -sw * armA;

    // 몸통 (로컬 y 1.18)
    _loc.makeTranslation(0, 1.18, 0);
    _out.multiplyMatrices(_root, _loc); torsos.setMatrixAt(i, _out);
    // 머리 (1.59) · 헤어 (1.635)
    _loc.makeTranslation(0, 1.59, 0);
    _out.multiplyMatrices(_root, _loc); heads.setMatrixAt(i, _out);
    _loc.makeTranslation(0, 1.64, 0.012);
    _out.multiplyMatrices(_root, _loc); hairs.setMatrixAt(i, _out);

    // 다리 — 엉덩이 피벗 (±0.10, 0.88) · X축 스윙
    _rot.makeRotationX(npc.legSwing);
    _loc.makeTranslation(0.10, 0.88, 0);
    _loc.multiply(_rot);
    _out.multiplyMatrices(_root, _loc); legsL.setMatrixAt(i, _out);
    _rot.makeRotationX(-npc.legSwing);
    _loc.makeTranslation(-0.10, 0.88, 0);
    _loc.multiply(_rot);
    _out.multiplyMatrices(_root, _loc); legsR.setMatrixAt(i, _out);

    // 팔 — 어깨 피벗 (±0.255, 1.40) · 반대 위상 스윙
    _rot.makeRotationX(npc.armSwing);
    _loc.makeTranslation(0.255, 1.40, 0);
    _loc.multiply(_rot);
    _out.multiplyMatrices(_root, _loc); armsL.setMatrixAt(i, _out);
    _rot.makeRotationX(-npc.armSwing);
    _loc.makeTranslation(-0.255, 1.40, 0);
    _loc.multiply(_rot);
    _out.multiplyMatrices(_root, _loc); armsR.setMatrixAt(i, _out);

    // 발밑 그림자 (지면 +0.02 · 눕힌 평면)
    _root.makeRotationY(rotY);
    _root.scale(new THREE.Vector3(sc, sc, sc));
    _root.setPosition(p.x, p.y + NPC_SHADOW_Y, p.z);
    _loc.makeRotationX(-Math.PI / 2);
    _out.multiplyMatrices(_root, _loc); shadowMesh.setMatrixAt(i, _out);
  }

  let movingSeen = 0;
  function update(dt, t) {
    const d = Math.min(0.1, Math.max(0.001, dt || 0.016));
    for (let i = 0; i < N; i++) {
      const npc = npcs[i];
      const route = routes[npc.routeIndex];
      npc.s += npc.dir * npc.speed * d;
      if (route.closed) {
        if (npc.s > route.total) npc.s -= route.total;
        else if (npc.s < 0) npc.s += route.total;
      } else {
        if (npc.s >= route.total) { npc.s = route.total; npc.dir = -1; }
        else if (npc.s <= 0) { npc.s = 0; npc.dir = 1; }
      }
      npc.phase += npc.speed * d * 4.1;
      placeNpc(i, t);
    }
    for (let m = 0; m < meshes.length; m++) meshes[m].instanceMatrix.needsUpdate = true;
    movingSeen = N;
  }
  // 초기 배치
  for (let i = 0; i < N; i++) placeNpc(i, 0);
  for (let m = 0; m < meshes.length; m++) meshes[m].instanceMatrix.needsUpdate = true;

  function snapshot() {
    return {
      count: N, moving: movingSeen, instancedMeshes: meshes.length, drawCalls: meshes.length, shadowY: NPC_SHADOW_Y,
      routes: routes.map((r) => ({ id: r.id, label: r.label, closed: r.closed, points: r.pts.length, lengthM: +r.total.toFixed(1), npcs: npcs.filter((n) => n.route === r.id).length })),
      npcs: npcs.map((n) => ({ id: n.id, route: n.route, x: +n.x.toFixed(2), y: +n.y.toFixed(2), z: +n.z.toFixed(2), yaw: +n.yaw.toFixed(3), s: +n.s.toFixed(2), dir: n.dir, speed: +n.speed.toFixed(2), phase: +n.phase.toFixed(3), legSwing: +n.legSwing.toFixed(3), armSwing: +n.armSwing.toFixed(3), scale: +n.scale.toFixed(2) })),
    };
  }

  return { root, group: root, routes, npcs, meshes, update, snapshot, count: N };
}
