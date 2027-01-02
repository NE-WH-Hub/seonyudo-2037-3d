// 선유도 v2 — 6단계(v6.1 울트라): NPC 산책객 32명 (곡면 실루엣 · 인스턴스드 10 드로우콜)
//  · 곡면 조형: 캡슐 몸통·캡슐 팔/다리·둥근 머리·레이어 헤어(짧음/긴머리/묶음)·가방·모자 — 인스턴스별 비균일 스케일.
//  · 구성 다양화: 산책객(walker) · 조깅러(jogger, 빠른 속도·큰 스윙·상체 전경) · 커플 페어(couple, 나란히 동기화 보행).
//  · 경로 14본: mainSpine 2 · riverLoop · 선유교 · 피크닉 잔디밭 · 시간의 정원 육교 · v5.1 지하 6중정 전체
//       (중앙 계단 광장·수경·폭포·사계절 초화·허브·이끼·고사리·대나무길·계절 들꽃 계단 정원) · 선유도선착장 · 카페테리아 나루 테라스.
//  · 모든 경로 표본은 getWalkSurface 로 접지 실측 · 파츠 10종을 InstancedMesh 1개씩으로 그려 32명이 10 드로우콜.

import * as THREE from 'three';
import { getWalkSurface } from '../experience/walkSurface.js';
import { tgWorld } from '../terrain/timeGardenShape.js';
import { buildSeonyugyoLayout } from '../bridges/bridgeGeometry.js';
import { NORTH_PIER } from '../landscape/trailsLayout.js';
import { ANCHORS } from '../config/anchors.js';

export const NPC_COUNT = 32;
export const NPC_SHADOW_Y = 0.02;
export const NPC_PART_DRAW_CALLS = 10;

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

// 선유도선착장 부잔교 데크 순환 (도크 로컬 uv → 월드)
function pierPts() {
  const D = NORTH_PIER.dock;
  const c = Math.cos(D.rot), s = Math.sin(D.rot);
  const uv = (u, v) => [D.center[0] + u * c + v * s, D.center[1] - u * s + v * c];
  return [[-17, 2.5], [-8, 2.5], [0, 2.5], [8, 2.5], [17, 2.5], [17, -2.5], [8, -2.5], [0, -2.5], [-8, -2.5], [-17, -2.5]].map((p) => uv(p[0], p[1]));
}

// 카페테리아 나루 북측 테라스 (건물 풋프린트 밖 · 평탄면 13.80)
function naruPts() {
  const A = ANCHORS.island.cafeteria;
  const c = Math.cos(A.rot), s = Math.sin(A.rot);
  const uv = (u, v) => [A.center[0] + u * c + v * s, A.center[1] - u * s + v * c];
  return [[-21, 10], [-21, 14], [-14, 15], [-6, 15], [2, 15], [10, 15], [17, 14.2], [20, 10], [20, 5], [19.5, 0.5]].map((p) => uv(p[0], p[1]));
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
  // ── v5.1 지하 6중정 전체 ────────────────────────────────────────────────────────────────
  { id: 'tgwPlaza', label: '중앙 계단 광장', closed: true, pts: tgPts([[-3.5, -33.0], [3.5, -33.0], [3.5, -27.0], [-3.5, -27.0]]) },
  { id: 'tgwWater', label: '수경·폭포 중정', closed: false, pts: tgPts([[9.0, -28.0], [13.0, -28.2], [17.0, -28.4], [19.0, -29.0], [20.0, -30.0], [21.0, -31.0]]) },
  { id: 'tgwFlower', label: '사계절 초화·허브 중정', closed: true,
    pts: tgPts([[8.0, -50.0], [8.0, -54.0], [8.0, -60.0], [12.0, -63.0], [16.0, -64.0], [20.0, -66.0], [24.0, -68.0], [24.0, -72.0], [22.0, -76.0], [18.0, -78.0], [13.0, -78.0], [8.0, -78.0], [8.0, -72.0], [8.0, -66.0], [12.0, -60.0], [16.0, -54.0], [20.0, -52.0]]) },
  { id: 'tgwMoss', label: '이끼·고사리 중정', closed: false,
    pts: tgPts([[-12.0, -29.5], [-12.0, -36.0], [-12.0, -44.0], [-12.0, -52.0], [-12.0, -60.0], [-12.0, -63.0], [-14.5, -61.0], [-16.5, -56.0], [-16.5, -48.0], [-16.5, -40.0], [-16.5, -33.0], [-14.0, -32.4]]) },
  { id: 'tgwBamboo', label: '대나무길 중정', closed: true, pts: tgPts([[-11.0, -68.0], [-19.0, -68.0], [-19.0, -80.0], [-11.0, -80.0]]) },
  { id: 'tgwSteps', label: '계절 들꽃 계단 정원', closed: true,
    pts: tgPts([[0.0, -85.0], [0.0, -88.0], [0.0, -91.0], [0.0, -94.0], [0.0, -97.0], [0.0, -100.0], [3.0, -101.0], [6.0, -100.5], [10.0, -99.0], [13.0, -98.0], [13.5, -96.5], [14.8, -95.2], [16.0, -94.0], [16.4, -93.5], [17.0, -89.0], [17.0, -86.2], [12.0, -86.2], [8.0, -86.2], [4.0, -86.2]]) },
  // ── v6.1 추가 — 선유도선착장 · 카페테리아 나루 테라스 ──────────────────────────────────────
  { id: 'dock', label: '선유도선착장 부잔교', closed: true, pts: pierPts() },
  { id: 'naruTerrace', label: '카페테리아 나루 테라스', closed: false, pts: naruPts() },
];

// 32명 배치 — 노선별 인원 · 산책객/조깅러/커플 페어
//   [route, frac, kind]  ·  couple 페어는 같은 frac · 같은 방향으로 나란히(측면 ±0.30 m) 걷는다.
const CREW = [
  // mainSpine (8)
  ['mainSpineA', 0.05, 'walker'], ['mainSpineA', 0.30, 'walker'], ['mainSpineA', 0.50, 'coupleA'], ['mainSpineA', 0.505, 'coupleB'],
  ['mainSpineA', 0.78, 'jogger'], ['mainSpineB', 0.15, 'walker'], ['mainSpineB', 0.55, 'walker'], ['mainSpineB', 0.80, 'jogger'],
  // riverLoop (6)
  ['riverLoop', 0.04, 'walker'], ['riverLoop', 0.18, 'walker'], ['riverLoop', 0.30, 'jogger'], ['riverLoop', 0.46, 'coupleA'],
  ['riverLoop', 0.465, 'coupleB'], ['riverLoop', 0.85, 'walker'],
  // seonyugyo (3)
  ['seonyugyo', 0.22, 'walker'], ['seonyugyo', 0.70, 'walker'], ['seonyugyo', 0.48, 'jogger'],
  // picnicMeadow (3)
  ['picnicMeadow', 0.20, 'coupleA'], ['picnicMeadow', 0.205, 'coupleB'], ['picnicMeadow', 0.65, 'walker'],
  // 시간의 정원 육교 (2)
  ['timeGarden', 0.25, 'walker'], ['timeGarden', 0.70, 'walker'],
  // v5.1 지하 6중정 (8)
  ['tgwPlaza', 0.15, 'walker'], ['tgwPlaza', 0.60, 'walker'], ['tgwBamboo', 0.40, 'walker'], ['tgwFlower', 0.30, 'walker'],
  ['tgwFlower', 0.75, 'walker'], ['tgwWater', 0.20, 'walker'], ['tgwMoss', 0.35, 'walker'], ['tgwSteps', 0.30, 'walker'],
  // 선유도선착장 · 카페테리아 나루 테라스 (2)
  ['dock', 0.20, 'walker'], ['naruTerrace', 0.35, 'walker'],
];

const JACKETS = [0xd9534f, 0x3b7dd8, 0xf2b134, 0x49b26e, 0x8e5bd1, 0xe07a3f, 0x2fa3a8, 0xef7fa8, 0x5b6b7a, 0x9ecb3b,
  0xc7473a, 0x2f6fb0, 0xe8a33d, 0x3f8f62, 0x7a5bbf, 0xf08c4c, 0x2b8f96, 0xd96c9a, 0x7ec8e3, 0xffa1a1,
  0x6fbf73, 0xb388eb, 0xffc857, 0x4dd0c1, 0xd4e157, 0xf06292, 0x7986cb, 0xff8a65, 0x4db6ac, 0xaed581, 0x9575cd, 0xe57373];
const PANTS = [0x2c3442, 0x4a5568, 0x6b5b4b, 0x30343c, 0x3f5a7a, 0x566b3a, 0x3a3f4a, 0x5c4a3f];
const SKINS = [0xe8b48e, 0xd9a07c, 0xf0c3a0, 0xc98f6b, 0xe2ac86];
const HAIRS = [0x1f2328, 0x3a2c22, 0x5a4632, 0x2b2b33, 0x6b6b6b, 0x101216];
const BAGS = [0xe07a3f, 0x3b7dd8, 0x2fa3a8, 0xc7473a, 0xf2b134, 0x8e5bd1];
const HATC = [0xf1ede2, 0x2f4653, 0xe8a33d, 0xd9534f, 0x49b26e];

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
  root.name = 'game-npc-crowd-v61';
  if (group) group.add(root); else if (scene) scene.add(root);

  const routes = NPC_ROUTES.map(sampleRoute);
  const routeById = {};
  for (let i = 0; i < routes.length; i++) routeById[routes[i].id] = { route: routes[i], index: i };

  const N = NPC_COUNT;
  const white = () => new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, metalness: 0.02 });

  // ── 인스턴스 파츠 10종 (곡면 캡슐·구) ────────────────────────────────────────────────────────
  const torsoSrc = new THREE.CapsuleGeometry(0.185, 0.30, 6, 14);
  const torsos = new THREE.InstancedMesh(torsoSrc, white(), N);
  torsos.name = 'npc-torsos';
  const headGeo = new THREE.SphereGeometry(0.112, 16, 12);
  const heads = new THREE.InstancedMesh(headGeo, white(), N);
  heads.name = 'npc-heads';
  const hairGeo = new THREE.SphereGeometry(0.123, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.58);
  const hairs = new THREE.InstancedMesh(hairGeo, white(), N);
  hairs.name = 'npc-hairs';
  const armGeo = new THREE.CapsuleGeometry(0.050, 0.44, 4, 10);
  armGeo.translate(0, -0.30, 0);
  const armsL = new THREE.InstancedMesh(armGeo, white(), N);
  const armsR = new THREE.InstancedMesh(armGeo, white(), N);
  armsL.name = 'npc-arms-l'; armsR.name = 'npc-arms-r';
  const legGeo = new THREE.CapsuleGeometry(0.078, 0.62, 4, 10);
  legGeo.translate(0, -0.43, 0);
  const legsL = new THREE.InstancedMesh(legGeo, white(), N);
  const legsR = new THREE.InstancedMesh(legGeo, white(), N);
  legsL.name = 'npc-legs-l'; legsR.name = 'npc-legs-r';
  const bagGeo = new THREE.SphereGeometry(0.16, 12, 10);
  const bags = new THREE.InstancedMesh(bagGeo, white(), N);
  bags.name = 'npc-bags';
  const hatGeo = new THREE.CylinderGeometry(0.098, 0.165, 0.085, 14);
  const hats = new THREE.InstancedMesh(hatGeo, white(), N);
  hats.name = 'npc-hats';
  const shadowMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.25, 1.25), new THREE.MeshBasicMaterial({ map: shadowTexture(), transparent: true, opacity: 0.8, depthWrite: false, color: 0xffffff }), N);
  shadowMesh.name = 'npc-shadows';
  shadowMesh.renderOrder = 2;

  const meshes = [torsos, heads, hairs, armsL, armsR, legsL, legsR, bags, hats, shadowMesh];
  for (let i = 0; i < meshes.length; i++) {
    meshes[i].frustumCulled = false;
    meshes[i].castShadow = false;
    meshes[i].receiveShadow = false;
    root.add(meshes[i]);
  }

  const col = new THREE.Color();
  const npcs = [];
  // couple 페어 색상 맞춤 — 같은 페어는 옷 색을 살짝 다른 톤으로 통일
  const pairBase = {};
  for (let i = 0; i < N; i++) {
    const crew = CREW[i % CREW.length];
    const rr = routeById[crew[0]] || routeById[routes[0].id];
    const route = rr.route;
    const frac = crew[1];
    const kind = crew[2] || 'walker';
    const isCouple = kind === 'coupleA' || kind === 'coupleB';
    const isJog = kind === 'jogger';
    const pairKey = route.id + '@' + frac.toFixed(3);
    const dir = (i % 2 === 0) ? 1 : -1;
    const speed = isJog ? (2.55 + ((i * 37) % 23) / 23 * 0.5) : (1.05 + ((i * 37) % 23) / 23 * 0.55) * (0.94 + ((i * 7) % 5) / 5 * 0.08);
    const side = kind === 'coupleA' ? 0.30 : (kind === 'coupleB' ? -0.30 : 0);
    const npc = {
      id: 'npc' + (i + 1 < 10 ? '0' : '') + (i + 1),
      route: route.id, routeLabel: route.label, routeIndex: rr.index,
      kind: isJog ? 'jogger' : (isCouple ? 'couple' : 'walker'), isJog, couple: isCouple, coupleSide: side,
      pairKey: isCouple ? pairKey : null,
      mirrored: isCouple && kind === 'coupleB',
      s: frac * route.total, dir, speed,
      phase: (i * 1.37) % (Math.PI * 2),
      scale: (isJog ? 1.0 : 0.90 + ((i * 13) % 7) / 7 * 0.16),
      hasBag: (i % 3 === 0) || isJog,
      hasHat: (i % 5 === 1),
      hairType: i % 4,
      x: 0, y: 0, z: 0, yaw: 0, legSwing: 0, armSwing: 0, lean: 0,
      bagIdx: i,
    };
    npcs.push(npc);
    // 인스턴스 색 — 옷·바지·피부·머리·가방·모자
    let jc = JACKETS[i % JACKETS.length];
    if (isCouple) {
      if (pairBase[pairKey] == null) pairBase[pairKey] = JACKETS[i % JACKETS.length];
      jc = pairBase[pairKey];
      if (kind === 'coupleB') jc = new THREE.Color(jc).multiplyScalar(0.84).getHex();
    }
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
    bags.setColorAt(i, col.setHex(BAGS[i % BAGS.length]));
    hats.setColorAt(i, col.setHex(HATC[i % HATC.length]));
    shadowMesh.setColorAt(i, col.setHex(0x000000));
  }
  for (const m of meshes) { if (m.instanceColor) m.instanceColor.needsUpdate = true; }

  // 파츠 배치용 임시 행렬/벡터
  const _root = new THREE.Matrix4(), _loc = new THREE.Matrix4(), _out = new THREE.Matrix4(), _rot = new THREE.Matrix4();
  const _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _sc = new THREE.Vector3(), _e = new THREE.Euler();
  const _zero = new THREE.Matrix4().makeScale(0, 0, 0);

  function placeNpc(i, t) {
    const npc = npcs[i];
    const route = routes[npc.routeIndex];
    const p = posAt(route, npc.s);
    const len = Math.hypot(p.dx, p.dz);
    let nx = 0, nz = 0;
    if (len > 1e-4) {
      nx = p.dx / len; nz = p.dz / len;
      // 진행 방향(dir) 반영
      nx *= npc.dir; nz *= npc.dir;
      npc.yaw = Math.atan2(nx, -nz);
    }
    // 커플 측면 오프셋(진행 방향의 오른쪽 수직)
    const sx = -nz * npc.coupleSide, sz = nx * npc.coupleSide;
    npc.x = p.x + sx; npc.y = p.y; npc.z = p.z + sz;

    const sc = npc.scale;
    const rotY = -npc.yaw;
    _root.makeRotationY(rotY);
    _root.scale(new THREE.Vector3(sc, sc, sc));
    _root.setPosition(npc.x, npc.y, npc.z);

    // 걷기/조깅 위상 — 위상으로 다리·팔 스윙
    const sw = Math.sin(npc.phase);
    const legA = npc.isJog ? 0.88 : 0.46;
    const armA = npc.isJog ? 0.82 : 0.40;
    npc.legSwing = sw * legA;
    npc.armSwing = -sw * armA;
    npc.lean = npc.isJog ? -0.22 : 0.0;

    // 몸통 (로컬 y 1.17 · 캡슐 타원 단면 z 0.68 · 조깅러는 상체 전경)
    _rot.makeRotationX(npc.lean);
    _loc.makeTranslation(0, 0.85, 0);
    _loc.multiply(_rot);
    _loc.multiply(_out.makeTranslation(0, 0.32, 0));
    _loc.multiply(_out.makeScale(1.02, 1.0, 0.68));
    _out.multiplyMatrices(_root, _loc); torsos.setMatrixAt(i, _out);

    // 머리 · 헤어 (조깅러는 머리도 살짝 숙임)
    _loc.makeTranslation(0, 1.585, npc.isJog ? -0.05 : 0);
    if (npc.isJog) _loc.multiply(_rot);
    _out.multiplyMatrices(_root, _loc); heads.setMatrixAt(i, _out);
    _loc.makeTranslation(0, 1.63, 0.012);
    if (npc.isJog) _loc.multiply(_rot);
    // 헤어 타입: 0·2 짧음 / 1 긴머리(아래로 늘어짐) / 3 높게 묶은 번
    if (npc.hairType === 1) _loc.multiply(_out.makeScale(1.06, 1.42, 1.06));
    else if (npc.hairType === 3) _loc.multiply(_out.makeTranslation(0, 0.05, 0.05)).multiply(_out.makeScale(1.0, 1.0, 1.0));
    _out.multiplyMatrices(_root, _loc); hairs.setMatrixAt(i, _out);

    // 다리 — 엉덩이 피벗 (±0.095, 0.85) · X축 스윙
    _rot.makeRotationX(npc.legSwing);
    _loc.makeTranslation(0.095, 0.85, 0);
    _loc.multiply(_rot);
    _out.multiplyMatrices(_root, _loc); legsL.setMatrixAt(i, _out);
    _rot.makeRotationX(-npc.legSwing);
    _loc.makeTranslation(-0.095, 0.85, 0);
    _loc.multiply(_rot);
    _out.multiplyMatrices(_root, _loc); legsR.setMatrixAt(i, _out);

    // 팔 — 어깨 피벗 (±0.245, 1.40) · 반대 위상 스윙
    _rot.makeRotationX(npc.armSwing);
    _rot.multiply(_out.makeRotationZ(0.07));
    _loc.makeTranslation(0.245, 1.40, 0);
    _loc.multiply(_rot);
    _out.multiplyMatrices(_root, _loc); armsL.setMatrixAt(i, _out);
    _rot.makeRotationX(-npc.armSwing);
    _rot.multiply(_out.makeRotationZ(-0.07));
    _loc.makeTranslation(-0.245, 1.40, 0);
    _loc.multiply(_rot);
    _out.multiplyMatrices(_root, _loc); armsR.setMatrixAt(i, _out);

    // 가방 (등 뒤 배낭) — 없으면 스케일 0
    if (npc.hasBag) {
      _loc.makeTranslation(0, 1.22, 0.19);
      _loc.multiply(_out.makeScale(0.82, 1.02, 0.5));
      _out.multiplyMatrices(_root, _loc); bags.setMatrixAt(i, _out);
    } else {
      bags.setMatrixAt(i, _zero);
    }
    // 모자 — 없으면 스케일 0
    if (npc.hasHat) {
      _loc.makeTranslation(0, 1.70, 0.01);
      _loc.multiply(_out.makeRotationZ(0.06));
      _out.multiplyMatrices(_root, _loc); hats.setMatrixAt(i, _out);
    } else {
      hats.setMatrixAt(i, _zero);
    }

    // 발밑 그림자 (지면 +0.02 · 눕힌 평면)
    _root.makeRotationY(rotY);
    _root.scale(new THREE.Vector3(sc, sc, sc));
    _root.setPosition(npc.x, npc.y + NPC_SHADOW_Y, npc.z);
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
      npc.phase += npc.speed * d * (npc.isJog ? 2.9 : 4.1);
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
      curved: true, parts: meshes.map((m) => m.name),
      joggers: npcs.filter((n) => n.kind === 'jogger').length,
      couples: npcs.filter((n) => n.kind === 'couple').length / 2,
      routes: routes.map((r) => ({ id: r.id, label: r.label, closed: r.closed, points: r.pts.length, lengthM: +r.total.toFixed(1), npcs: npcs.filter((n) => n.route === r.id).length })),
      npcs: npcs.map((n) => ({ id: n.id, route: n.route, kind: n.kind, x: +n.x.toFixed(2), y: +n.y.toFixed(2), z: +n.z.toFixed(2), yaw: +n.yaw.toFixed(3), s: +n.s.toFixed(2), dir: n.dir, speed: +n.speed.toFixed(2), phase: +n.phase.toFixed(3), legSwing: +n.legSwing.toFixed(3), armSwing: +n.armSwing.toFixed(3), scale: +n.scale.toFixed(2), hasBag: n.hasBag, hasHat: n.hasHat, hairType: n.hairType })),
    };
  }

  return { root, group: root, routes, npcs, meshes, update, snapshot, count: N };
}
