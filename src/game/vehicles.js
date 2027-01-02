// 선유도 v2 — 6단계(v6.1 울트라): 탈것 2종 — ① 🚲 따릉이 자전거(거치대) ② 🦆 한강 오리배(선유도선착장)
//  · v6.0 각진 박스 조형 폐기 → 곡선 조형 전면 리모델링 (Lathe · TubeGeometry · Capsule · Torus · Sphere · Extrude 곡면).
//  · 자전거: 곡선 튜빙 스텝스루 프레임(화이트+민트 따릉이 포인트) · 앞바구니(곡면 통) · 안장 · 곡선 핸들바/그립 ·
//           머드가드 · 림+스포크 8선 바퀴 · 페달/크랭크 · 야간 전조등/후미등 점등(밤 시간대 emissive).
//  · 오리배: 유선형 Lathe 오리 선체 · 접힌 입체 날개 · 솟은 둥근 꼬리 · 곡선 Tube 목+둥근 머리+주황 부리+반짝이는 눈 ·
//           내부 벤치/페달/핸들/아치 캐노피 · 회전 물레방아 패들 · 선미 풍성한 물보라/V자 잔물결 트레일 ·
//           선유교·양화대교 수중 교각 원형 충돌 회피.
//  · 승선/하차 규칙·버튼·물 경계·복귀 좌표는 v6.0 계약 그대로 보존.

import * as THREE from 'three';
import { getZoneAt, ZONE_RIVER } from '../terrain/heightQuery.js';
import { NORTH_PIER, buildNorthPierLayout } from '../landscape/trailsLayout.js';
import { buildSeonyugyoLayout, buildYanghwaLayout } from '../bridges/bridgeGeometry.js';

// 선유도선착장 부잔교·접속 도교 위인가 — 오리배는 이 구조물을 뚫고 지나가지 못한다(수면만 항해)
const PIER_BRIDGES = buildNorthPierLayout().bridges;
function onPierStructure(x, z) {
  const D = NORTH_PIER.dock;
  const c = Math.cos(D.rot), s = Math.sin(D.rot);
  const dx = x - D.center[0], dz = z - D.center[1];
  const u = dx * c - dz * s, v = dx * s + dz * c;
  if (Math.abs(u) <= D.length / 2 + 0.35 && Math.abs(v) <= D.width / 2 + 0.35) return true;
  for (let i = 0; i < PIER_BRIDGES.length; i++) {
    const b = PIER_BRIDGES[i];
    const ex = b.end[0] - b.start[0], ez = b.end[1] - b.start[1];
    const l2 = ex * ex + ez * ez;
    const tRaw = l2 > 0 ? ((x - b.start[0]) * ex + (z - b.start[1]) * ez) / l2 : 0;
    if (tRaw < -0.02 || tRaw > 1.02) continue;
    const tt = Math.max(0, Math.min(1, tRaw));
    if (Math.hypot(x - (b.start[0] + ex * tt), z - (b.start[1] + ez * tt)) <= b.width / 2 + 0.35) return true;
  }
  return false;
}

// ── v6.1 수중 교각 원형 충돌체 (선유교 4기 · 양화대교 39기 inRiver) ──────────────────────────────
//   ※ 모듈 로드 시점에는 지반(GROUNDS) 미설정 → inRiver 판정이 부정확하므로 createVehicles() 안에서 지연 구축한다.
export const BOAT_RADIUS = 1.0;
export const PIER_COLLIDERS = [];
let pierBuilt = false;
export function buildPierColliders() {
  if (pierBuilt) return PIER_COLLIDERS;
  pierBuilt = true;
  PIER_COLLIDERS.length = 0;
  try {
    const sg = buildSeonyugyoLayout().piers || [];
    for (let i = 0; i < sg.length; i++) {
      const p = sg[i];
      if (p.inRiver) PIER_COLLIDERS.push({ bridge: 'seonyugyo', id: p.id, x: +p.x.toFixed(2), z: +p.z.toFixed(2), r: 1.9 });
    }
  } catch (e) { /* 교각 없이도 항해는 동작 */ }
  try {
    const yb = buildYanghwaLayout().piers || [];
    for (let i = 0; i < yb.length; i++) {
      const p = yb[i];
      if (p.inRiver) PIER_COLLIDERS.push({ bridge: 'yanghwa', id: p.id, x: +p.x.toFixed(2), z: +p.z.toFixed(2), r: 2.6 });
    }
  } catch (e) { /* noop */ }
  return PIER_COLLIDERS;
}
export function onBridgePier(x, z) {
  if (!pierBuilt) buildPierColliders();
  for (let i = 0; i < PIER_COLLIDERS.length; i++) {
    const c = PIER_COLLIDERS[i];
    const dx = x - c.x, dz = z - c.z;
    const rr = c.r + BOAT_RADIUS;
    if (dx * dx + dz * dz < rr * rr) return c;
  }
  return null;
}
// 교각 경계에 막혀 접촉 중인지(통행 차단 경계 + margin) — 스냅샷·검증용
export function onBridgePierNear(x, z, margin) {
  if (!pierBuilt) buildPierColliders();
  const m = margin || 0;
  for (let i = 0; i < PIER_COLLIDERS.length; i++) {
    const c = PIER_COLLIDERS[i];
    const dx = x - c.x, dz = z - c.z;
    const rr = c.r + BOAT_RADIUS + m;
    if (dx * dx + dz * dz < rr * rr) return c;
  }
  return null;
}

export const BIKE_RACK = Object.freeze({
  id: 'bikeRack', label: '따릉이 자전거 거치대',
  x: 104.5, z: 66.8, y: 13.8, yaw: 0.9,
  standX: 103.0, standZ: 66.5, standYawDeg: 150, fromY: 13.8, radius: 8.5,
});

export const DUCK_DOCK = Object.freeze({
  id: 'duckDock', label: '선유도선착장',
  center: [106.8, -81.3], radius: 19.0,
  board: { x: 110.78, z: -80.22, yawDeg: 200, fromY: 0.86 },
  boatStart: { x: 114.56, z: -86.98, y: 0.15, yawDeg: 20 },
  waterY: 0.15, speed: 3.4, boundsRadius: 430,
});

// ── 지오메트리 병합 헬퍼 ─────────────────────────────────────────────────────────────────────
function M4(px, py, pz, rx, ry, rz, sx, sy, sz) {
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx || 0, ry || 0, rz || 0));
  m.compose(new THREE.Vector3(px || 0, py || 0, pz || 0), q, new THREE.Vector3(sx == null ? 1 : sx, sy == null ? 1 : sy, sz == null ? 1 : sz));
  return m;
}
function tubeMatrix(a, b) {
  const va = new THREE.Vector3(a[0], a[1], a[2]), vb = new THREE.Vector3(b[0], b[1], b[2]);
  const dir = vb.clone().sub(va);
  const len = dir.length();
  const mid = va.clone().add(vb).multiplyScalar(0.5);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  const m = new THREE.Matrix4();
  m.compose(mid, q, new THREE.Vector3(1, 1, 1));
  return { m, len };
}
function mergeParts(items) {
  const CURVED_T = { TubeGeometry: 1, LatheGeometry: 1, CapsuleGeometry: 1, SphereGeometry: 1, TorusGeometry: 1 };
  const parts = [];
  let total = 0;
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    const gt = it.g && it.g.type;
    if (gt && CURVED_T[gt]) CURVED.curved++;
    if (gt === 'TubeGeometry') CURVED.tubes++;
    let g = it.g.index ? it.g.toNonIndexed() : it.g.clone();
    if (it.m) g.applyMatrix4(it.m);
    parts.push(g);
    total += g.attributes.position.count;
  }
  const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), uv = new Float32Array(total * 2);
  let o = 0;
  for (let i = 0; i < parts.length; i++) {
    const g = parts[i];
    pos.set(g.attributes.position.array, o * 3);
    if (g.attributes.normal) nor.set(g.attributes.normal.array, o * 3);
    if (g.attributes.uv) uv.set(g.attributes.uv.array, o * 2);
    o += g.attributes.position.count;
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return out;
}
// 두 점 사이 곡면 캡슐(둥근 봉) — 상완 파이프 대체
function rod(a, b, r, r2) {
  const tb = tubeMatrix(a, b);
  const g = new THREE.CapsuleGeometry(r, Math.max(0.01, tb.len - r * 1.2), 4, 8);
  return { g, m: tb.m };
}
// 점열을 따라가는 곡선 튜브 (CatmullRom)
function curveTube(pts, radius, seg, radial) {
  const v = pts.map((p) => new THREE.Vector3(p[0], p[1], p[2]));
  const curve = new THREE.CatmullRomCurve3(v, false, 'catmullrom', 0.5);
  return new THREE.TubeGeometry(curve, seg || 14, radius, radial || 7, false);
}
// 원호 튜브 (YZ 평면 — 바퀴 머드가드)
function arcTubeYZ(cy, cz, R, a0, a1, radius, n) {
  const pts = [];
  const N = n || 8;
  for (let i = 0; i <= N; i++) {
    const a = a0 + (a1 - a0) * (i / N);
    pts.push([0, cy + Math.sin(a) * R, cz + Math.cos(a) * R]);
  }
  return curveTube(pts, radius, N + 2, 6);
}

// ── 곡면 조형 카운터 (검증용) ────────────────────────────────────────────────────────────────
const CURVED = { curved: 0, tubes: 0 };

function wakeTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 256, 256);
  // 가운데 포말 + V자 잔물결 두 줄
  const grd = g.createLinearGradient(0, 0, 0, 256);
  grd.addColorStop(0, 'rgba(255,255,255,0.95)');
  grd.addColorStop(0.30, 'rgba(235,250,255,0.55)');
  grd.addColorStop(1, 'rgba(235,250,255,0)');
  g.fillStyle = grd;
  g.beginPath();
  g.moveTo(104, 2); g.lineTo(152, 2); g.lineTo(214, 254); g.lineTo(42, 254); g.closePath();
  g.fill();
  g.strokeStyle = 'rgba(255,255,255,0.85)';
  g.lineCap = 'round';
  for (let s = 0; s < 2; s++) {
    g.lineWidth = s === 0 ? 9 : 5;
    g.beginPath();
    g.moveTo(96 + s * 10, 6); g.quadraticCurveTo(60 + s * 12, 120, 18 + s * 14, 246);
    g.stroke();
    g.beginPath();
    g.moveTo(160 - s * 10, 6); g.quadraticCurveTo(196 - s * 12, 120, 238 - s * 14, 246);
    g.stroke();
  }
  // 중앙 거품 결
  g.globalCompositeOperation = 'destination-out';
  g.fillStyle = 'rgba(0,0,0,0.42)';
  g.beginPath(); g.moveTo(118, 16); g.lineTo(138, 16); g.lineTo(168, 250); g.lineTo(88, 250); g.closePath(); g.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function softDotTexture(inner, outer) {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 64;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(32, 32, 1, 32, 32, 31);
  grd.addColorStop(0, inner || 'rgba(255,255,255,0.95)');
  grd.addColorStop(0.45, outer || 'rgba(235,250,255,0.42)');
  grd.addColorStop(1, 'rgba(235,250,255,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function createVehicles({ scene, walker, getMode, setMode, getNight }) {
  buildPierColliders();   // 지반 설정 이후 지연 구축 (선유교 4 + 양화대교 39 = 43기)
  const group = new THREE.Group();
  group.name = 'game-vehicles-v61';
  scene.add(group);

  const mat = {
    frame: new THREE.MeshStandardMaterial({ color: 0xf1f4f2, roughness: 0.40, metalness: 0.32 }),   // 따릉이 화이트 프레임
    mint: new THREE.MeshStandardMaterial({ color: 0x22b46b, roughness: 0.42, metalness: 0.22 }),     // 따릉이 민트 포인트
    dark: new THREE.MeshStandardMaterial({ color: 0x24282d, roughness: 0.68, metalness: 0.25 }),
    light: new THREE.MeshStandardMaterial({ color: 0xe9edf0, roughness: 0.55, metalness: 0.08, side: THREE.DoubleSide }),
    steel: new THREE.MeshStandardMaterial({ color: 0x8d979e, roughness: 0.40, metalness: 0.62 }),
    hull: new THREE.MeshStandardMaterial({ color: 0xf7f1e3, roughness: 0.52, metalness: 0.05 }),
    duck: new THREE.MeshStandardMaterial({ color: 0xffcf33, roughness: 0.50, metalness: 0.04 }),
    wing: new THREE.MeshStandardMaterial({ color: 0xf0b627, roughness: 0.56, metalness: 0.04 }),
    beak: new THREE.MeshStandardMaterial({ color: 0xff8a1f, roughness: 0.46, metalness: 0.04 }),
    eye: new THREE.MeshStandardMaterial({ color: 0x14171c, roughness: 0.2, metalness: 0.1 }),
    accent: new THREE.MeshStandardMaterial({ color: 0x2e6fb3, roughness: 0.62, metalness: 0.06 }),
    canopy: new THREE.MeshStandardMaterial({ color: 0xf3e6c4, roughness: 0.6, metalness: 0.05 }),
    headlight: new THREE.MeshStandardMaterial({ color: 0xfff6d8, roughness: 0.25, metalness: 0.1, emissive: 0xffe9a8, emissiveIntensity: 0.15 }),
    taillight: new THREE.MeshStandardMaterial({ color: 0xff5a4a, roughness: 0.3, metalness: 0.1, emissive: 0xff2a1a, emissiveIntensity: 0.15 }),
    wakeArm: null,
    wake: new THREE.MeshBasicMaterial({ map: wakeTexture(), transparent: true, opacity: 0.0, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, color: 0xffffff }),
    foam: new THREE.PointsMaterial({ map: softDotTexture(), size: 0.42, transparent: true, opacity: 0.0, depthWrite: false, blending: THREE.AdditiveBlending, color: 0xffffff, sizeAttenuation: true }),
  };

  // ════════════════════════════════════════════════════════════════════════════════════════════
  //  🚲 따릉이 자전거 (원점 = 지면 · 전면 −Z)
  // ════════════════════════════════════════════════════════════════════════════════════════════
  const bike = new THREE.Group();
  bike.name = 'vehicle-bike';
  group.add(bike);
  const wheelR = 0.34;
  const FW = [0, wheelR, -0.54], RW = [0, wheelR, 0.54];       // 앞·뒤 바퀴 축
  const BB = [0, 0.30, 0.06];                                    // 크랭크 축
  const HEAD_TOP = [0, 0.99, -0.43], HEAD_BOT = [0, 0.70, -0.47];
  const SEAT_TOP = [0, 0.88, 0.22];

  // 곡선 프레임 (화이트) — 스텝스루 다운튜브 · 시트튜브 · 헤드튜브 · 스템 · 체인스테이 · 시트스테이 · 포크
  const frameItems = [
    { g: curveTube([HEAD_BOT, [0, 0.55, -0.28], [0, 0.37, -0.06], BB], 0.030, 16, 8) },               // 곡선 다운튜브
    { g: curveTube([BB, [0, 0.52, 0.12], [0, 0.74, 0.18], SEAT_TOP], 0.026, 10, 8) },                 // 시트튜브
    { g: curveTube([SEAT_TOP, [0, 0.98, 0.24], [0, 1.00, 0.27]], 0.017, 6, 6) },                       // 시트포스트
    rod(HEAD_TOP, HEAD_BOT, 0.030),                                                             // 헤드튜브
    { g: curveTube([HEAD_TOP, [0, 1.05, -0.46], [0, 1.09, -0.52]], 0.024, 8, 7) },                     // 스템
    { g: curveTube([[-0.30, 1.055, -0.45], [-0.22, 1.085, -0.53], [-0.08, 1.10, -0.57], [0.08, 1.10, -0.57], [0.22, 1.085, -0.53], [0.30, 1.055, -0.45]], 0.019, 20, 7) },   // 곡선 핸들바
    rod([0.055, 0.70, -0.47], [0.055, 0.34, -0.54], 0.022),                                     // 포크 L
    rod([-0.055, 0.70, -0.47], [-0.055, 0.34, -0.54], 0.022),                                   // 포크 R
    rod([0.060, 0.30, 0.06], [0.060, 0.34, 0.54], 0.019),                                       // 체인스테이 L
    rod([-0.060, 0.30, 0.06], [-0.060, 0.34, 0.54], 0.019),                                     // 체인스테이 R
    rod([0.055, 0.80, 0.21], [0.055, 0.34, 0.54], 0.017),                                       // 시트스테이 L
    rod([-0.055, 0.80, 0.21], [-0.055, 0.34, 0.54], 0.017),                                     // 시트스테이 R
    rod([0.058, 0.34, 0.55], [0.068, 0.700, 0.64], 0.012),                                      // 리어랙 스트럿 L
    rod([-0.058, 0.34, 0.55], [-0.068, 0.700, 0.64], 0.012),                                    // 리어랙 스트럿 R
    rod([0.055, 0.78, 0.25], [0.068, 0.712, 0.60], 0.012),                                      // 리어랙 상단 지지 L
    rod([-0.055, 0.78, 0.25], [-0.068, 0.712, 0.60], 0.012),                                    // 리어랙 상단 지지 R
    { g: new THREE.CapsuleGeometry(0.022, 0.30, 4, 8), m: M4(0, 0.712, 0.72, Math.PI / 2, 0, 0, 3.0, 1.0, 0.8) },   // 리어랙 플레이트
  ];
  const frameMesh = new THREE.Mesh(mergeParts(frameItems), mat.frame);
  frameMesh.name = 'bike-frame'; bike.add(frameMesh);

  // 민트 포인트 — 머드가드(원호 튜브 2) · 앞바구니 림 · 체인가드 · 헤드 배지
  const mintItems = [
    { g: arcTubeYZ(FW[1], FW[2], 0.368, Math.PI * 0.10, Math.PI * 0.78, 0.016, 8) },                  // 앞 머드가드
    { g: arcTubeYZ(RW[1], RW[2], 0.368, Math.PI * 0.28, Math.PI * 0.98, 0.016, 8) },                  // 뒤 머드가드
    { g: new THREE.TorusGeometry(0.175, 0.014, 6, 18), m: M4(0, 0.985, -0.66, Math.PI / 2, 0, 0, 1.0, 1.05, 1.0) },   // 바구니 림
    { g: curveTube([[0.045, 0.30, 0.06], [0.070, 0.32, 0.20], [0.070, 0.33, 0.40], [0.055, 0.34, 0.52]], 0.030, 10, 6) },   // 체인가드
    { g: new THREE.SphereGeometry(0.045, 12, 8), m: M4(0, 0.86, -0.455, 0, 0, 0, 1.0, 1.25, 0.5) },   // 헤드 배지
  ];
  const mintMesh = new THREE.Mesh(mergeParts(mintItems), mat.mint);
  mintMesh.name = 'bike-mint'; bike.add(mintMesh);

  // 다크 — 안장 · 그립 · 크랭크/페달 · 타이어
  const darkItems = [
    { g: new THREE.SphereGeometry(0.105, 14, 10), m: M4(0, 1.025, 0.29, 0, 0, 0, 0.92, 0.34, 1.72) },   // 안장
    rod([-0.302, 1.053, -0.45], [-0.262, 1.070, -0.50], 0.024),                                 // 그립 L
    rod([0.302, 1.053, -0.45], [0.262, 1.070, -0.50], 0.024),                                   // 그립 R
    { g: new THREE.CylinderGeometry(0.045, 0.045, 0.10, 12), m: M4(BB[0], BB[1], BB[2], 0, 0, Math.PI / 2) },   // 크랭크 허브
    { g: new THREE.CapsuleGeometry(0.014, 0.18, 4, 6), m: M4(0.075, 0.205, 0.02, 0.62, 0, 0) },        // 크랭크 L
    { g: new THREE.CapsuleGeometry(0.014, 0.18, 4, 6), m: M4(-0.075, 0.395, 0.11, -0.62, 0, 0) },      // 크랭크 R
    { g: new THREE.CapsuleGeometry(0.032, 0.08, 4, 8), m: M4(0.125, 0.155, -0.055, 0, Math.PI / 2, 0) },   // 페달 L
    { g: new THREE.CapsuleGeometry(0.032, 0.08, 4, 8), m: M4(-0.125, 0.445, 0.175, 0, Math.PI / 2, 0) },   // 페달 R
    { g: new THREE.TorusGeometry(wheelR, 0.030, 8, 30), m: M4(FW[0], FW[1], FW[2], 0, Math.PI / 2, 0) },   // 앞 타이어
    { g: new THREE.TorusGeometry(wheelR, 0.030, 8, 30), m: M4(RW[0], RW[1], RW[2], 0, Math.PI / 2, 0) },   // 뒤 타이어
  ];
  const darkMesh = new THREE.Mesh(mergeParts(darkItems), mat.dark);
  darkMesh.name = 'bike-dark'; bike.add(darkMesh);

  // 앞바구니 — 곡면 통(Lathe) + 바닥
  const basketProfile = [
    new THREE.Vector2(0.135, 0.000), new THREE.Vector2(0.155, 0.070), new THREE.Vector2(0.172, 0.150), new THREE.Vector2(0.176, 0.205),
  ];
  const basketGeo = new THREE.LatheGeometry(basketProfile, 18);
  const basketMesh = new THREE.Mesh(basketGeo, mat.light);
  basketMesh.name = 'bike-basket';
  basketMesh.position.set(0, 0.785, -0.655);
  basketMesh.scale.set(1.0, 1.0, 0.86);
  bike.add(basketMesh);
  const basketBottom = new THREE.Mesh(new THREE.CircleGeometry(0.135, 16), mat.light);
  basketBottom.name = 'bike-basket-bottom';
  basketBottom.rotation.x = -Math.PI / 2;
  basketBottom.position.set(0, 0.787, -0.655);
  bike.add(basketBottom);

  // 바퀴 (림 + 스포크 8선 + 허브 — steel) — 그룹 rotation.x 로 회전
  function buildWheel(name, center) {
    const wg = new THREE.Group();
    wg.name = name;
    wg.position.set(center[0], center[1], center[2]);
    const spokeLen = (wheelR - 0.035) * 2;
    const spokeItems = [{ g: new THREE.CylinderGeometry(0.030, 0.030, 0.075, 10), m: M4(0, 0, 0, 0, 0, Math.PI / 2) }];
    for (let k = 0; k < 4; k++) {
      spokeItems.push({ g: new THREE.CylinderGeometry(0.006, 0.006, spokeLen, 4), m: M4(0, 0, 0, (k * Math.PI) / 4 + 0.2, 0, 0) });
    }
    const spokes = new THREE.Mesh(mergeParts(spokeItems), mat.steel);
    spokes.name = name + '-spokes';
    wg.add(spokes);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(wheelR - 0.032, 0.013, 6, 30), mat.steel);
    rim.name = name + '-rim';
    rim.rotation.y = Math.PI / 2;
    wg.add(rim);
    bike.add(wg);
    return wg;
  }
  const wheelF = buildWheel('bike-wheel-front', FW);
  const wheelRg = buildWheel('bike-wheel-rear', RW);

  // 야간 전조등 · 후미등 (밤 시간대 emissive 점등)
  const headlightMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.048, 0.075, 14), mat.headlight);  headlightMesh.name = 'bike-headlight';
  headlightMesh.rotation.x = Math.PI / 2;
  headlightMesh.position.set(0, 0.735, -0.80);
  bike.add(headlightMesh);
  const taillightMesh = new THREE.Mesh(new THREE.SphereGeometry(0.032, 12, 8), mat.taillight);
  taillightMesh.name = 'bike-taillight';
  taillightMesh.scale.set(1.1, 1.25, 0.6);
  taillightMesh.position.set(0, 0.724, 0.905);
  bike.add(taillightMesh);

  const bikeCurvedSnapshot = { curved: CURVED.curved + 1, tubes: CURVED.tubes };   // + 바구니 Lathe 1 (직접 생성분 · 나머지 곡면은 mergeParts 가 집계)

  // ── 자전거 거치대 (따릉이 스탠드) — v6.0 유지 ───────────────────────────────────────────
  const rack = new THREE.Group();
  rack.name = 'bike-rack';
  const rackGeo = mergeParts([
    { g: new THREE.BoxGeometry(2.4, 0.08, 0.12), m: M4(0, 0.42, -0.55) },
    { g: new THREE.BoxGeometry(2.4, 0.08, 0.12), m: M4(0, 0.42, 0.55) },
    { g: new THREE.BoxGeometry(0.10, 0.46, 0.10), m: M4(-1.15, 0.23, -0.55) },
    { g: new THREE.BoxGeometry(0.10, 0.46, 0.10), m: M4(1.15, 0.23, -0.55) },
    { g: new THREE.BoxGeometry(0.10, 0.46, 0.10), m: M4(-1.15, 0.23, 0.55) },
    { g: new THREE.BoxGeometry(0.10, 0.46, 0.10), m: M4(1.15, 0.23, 0.55) },
    { g: new THREE.BoxGeometry(0.06, 0.62, 0.06), m: M4(0, 0.75, -0.55) },
    { g: new THREE.BoxGeometry(0.06, 0.62, 0.06), m: M4(0, 0.75, 0.55) },
    { g: new THREE.BoxGeometry(1.7, 0.06, 0.08), m: M4(0, 1.06, -0.55) },
    { g: new THREE.BoxGeometry(1.7, 0.06, 0.08), m: M4(0, 1.06, 0.55) },
    { g: new THREE.BoxGeometry(0.54, 0.70, 0.06), m: M4(1.45, 0.85, 0) },
    { g: new THREE.BoxGeometry(0.08, 0.85, 0.08), m: M4(1.45, 0.42, 0) },
  ]);
  const rackMesh = new THREE.Mesh(rackGeo, mat.steel);
  rackMesh.name = 'bike-rack-mesh'; rack.add(rackMesh);
  const rackSign = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.18, 0.07), mat.mint);
  rackSign.name = 'bike-rack-sign'; rackSign.position.set(1.45, 1.0, 0.01); rack.add(rackSign);
  rack.position.set(BIKE_RACK.x, BIKE_RACK.y, BIKE_RACK.z);
  rack.rotation.y = -BIKE_RACK.yaw;
  group.add(rack);

  // ════════════════════════════════════════════════════════════════════════════════════════════
  //  🦆 한강 오리배 (원점 = 수면 · 전면 −Z)
  // ════════════════════════════════════════════════════════════════════════════════════════════
  const boat = new THREE.Group();
  boat.name = 'vehicle-duckboat';
  group.add(boat);

  // 유선형 오리 선체 — Lathe 회전체(종축 Z 로 눕힘 · 세로 0.40 배 타원 단면)
  const hullProfile = [
    [-1.68, 0.08], [-1.58, 0.40], [-1.34, 0.66], [-0.95, 0.80], [-0.35, 0.86],
    [0.30, 0.86], [0.90, 0.78], [1.38, 0.58], [1.72, 0.28], [1.86, 0.03],
  ].map((p) => new THREE.Vector2(p[1], p[0]));
  const hullGeo = new THREE.LatheGeometry(hullProfile, 28);
  hullGeo.rotateX(-Math.PI / 2);        // Lathe +Y(길이) → 월드 −Z(전방)
  hullGeo.scale(1.0, 0.42, 1.0);         // 세로 타원 단면 (반폭 0.86 · 반높이 0.36)
  const hullMesh = new THREE.Mesh(hullGeo, mat.hull);
  hullMesh.name = 'duckboat-hull';
  hullMesh.position.y = 0.16;
  boat.add(hullMesh);

  // 오리 목(곡선 Tube) + 머리(둥근 구) + 부리 + 꼬리 — 노란 곡면
  const neckGeo = curveTube([[0, 0.42, -0.92], [0, 0.66, -0.99], [0, 0.94, -1.10], [0, 1.18, -1.28], [0, 1.32, -1.40]], 0.165, 16, 12);
  const duckItems = [
    { g: neckGeo },
    { g: new THREE.SphereGeometry(0.335, 24, 18), m: M4(0, 1.375, -1.43, 0.18, 0, 0, 0.95, 1.0, 1.06) },   // 머리
    { g: new THREE.SphereGeometry(0.30, 18, 12), m: M4(0, 0.66, 1.56, -0.62, 0, 0, 0.95, 0.92, 1.18) },      // 솟은 둥근 꼬리
    { g: new THREE.SphereGeometry(0.15, 14, 10), m: M4(0, 0.86, 1.70, -0.9, 0, 0, 0.72, 0.65, 1.25) },       // 꼬리 끝 깃
    { g: new THREE.SphereGeometry(0.20, 16, 12), m: M4(0, 1.295, -1.52, 0, 0, 0, 1.0, 0.72, 0.95) },          // 볼턱
  ];
  const duckMesh = new THREE.Mesh(mergeParts(duckItems), mat.duck);
  duckMesh.name = 'duckboat-duck'; boat.add(duckMesh);

  // 접힌 입체 날개 (좌우 — 몸통 옆으로 곡면 스케일)
  const wingItems = [
    { g: new THREE.SphereGeometry(0.28, 18, 12), m: M4(0.70, 0.52, 0.16, 0, 0.22, -0.32, 0.34, 0.95, 2.05) },
    { g: new THREE.SphereGeometry(0.28, 18, 12), m: M4(-0.70, 0.52, 0.16, 0, -0.22, 0.32, 0.34, 0.95, 2.05) },
    { g: new THREE.SphereGeometry(0.16, 14, 10), m: M4(0.60, 0.60, 0.72, 0.35, 0.3, -0.5, 0.42, 0.62, 1.0) },
    { g: new THREE.SphereGeometry(0.16, 14, 10), m: M4(-0.60, 0.60, 0.72, 0.35, -0.3, 0.5, 0.42, 0.62, 1.0) },
  ];
  const wingMesh = new THREE.Mesh(mergeParts(wingItems), mat.wing);
  wingMesh.name = 'duckboat-wings'; boat.add(wingMesh);

  // 주황 부리 (윗부리 + 아랫부리 — 둥근 곡면) · 반짝이는 눈(어두운 구 + 흰 하이라이트)
  const beakItems = [
    { g: new THREE.SphereGeometry(0.16, 18, 12), m: M4(0, 1.345, -1.78, 0.10, 0, 0, 1.42, 0.50, 1.18) },
    { g: new THREE.SphereGeometry(0.12, 14, 10), m: M4(0, 1.262, -1.75, -0.10, 0, 0, 1.30, 0.30, 1.05) },
  ];
  const beakMesh = new THREE.Mesh(mergeParts(beakItems), mat.beak);
  beakMesh.name = 'duckboat-beak'; boat.add(beakMesh);
  const eyeItems = [
    { g: new THREE.SphereGeometry(0.062, 14, 10), m: M4(0.225, 1.455, -1.665, 0, 0, 0, 0.75, 1.0, 1.0) },
    { g: new THREE.SphereGeometry(0.062, 14, 10), m: M4(-0.225, 1.455, -1.665, 0, 0, 0, 0.75, 1.0, 1.0) },
  ];
  const eyeMesh = new THREE.Mesh(mergeParts(eyeItems), mat.eye);
  eyeMesh.name = 'duckboat-eyes'; boat.add(eyeMesh);
  const shineItems = [
    { g: new THREE.SphereGeometry(0.022, 8, 6), m: M4(0.252, 1.484, -1.706) },
    { g: new THREE.SphereGeometry(0.022, 8, 6), m: M4(-0.198, 1.484, -1.706) },
  ];
  const shineMesh = new THREE.Mesh(mergeParts(shineItems), mat.eyeHl || (mat.eyeHl = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2, emissive: 0xffffff, emissiveIntensity: 0.25 })));
  shineMesh.name = 'duckboat-eye-shine'; boat.add(shineMesh);

  // 내부 — 좌석 데크(파랑) · 벤치 · 등받이 · 발판 · 핸들 · 아치 캐노피
  const cabinItems = [
    { g: new THREE.CapsuleGeometry(0.48, 1.35, 6, 16), m: M4(0, 0.435, 0.06, Math.PI / 2, 0, 0, 1.0, 1.0, 0.26) },   // 내부 바닥(둥근)
    { g: new THREE.CapsuleGeometry(0.20, 0.62, 6, 12), m: M4(0, 0.50, 0.24, 0, 0, Math.PI / 2, 1.0, 1.0, 0.55) },      // 벤치 시트
    { g: new THREE.CapsuleGeometry(0.17, 0.60, 6, 12), m: M4(0, 0.70, 0.50, 0.16, 0, Math.PI / 2, 1.0, 1.0, 0.45) },   // 등받이
    { g: new THREE.CapsuleGeometry(0.07, 0.42, 4, 8), m: M4(0, 0.27, -0.34, 0, 0, Math.PI / 2) },                       // 페달 바
  ];
  const cabinMesh = new THREE.Mesh(mergeParts(cabinItems), mat.accent);
  cabinMesh.name = 'duckboat-seat'; boat.add(cabinMesh);

  const trimItems = [
    { g: curveTube([[-0.30, 0.74, -0.56], [-0.16, 0.80, -0.64], [0, 0.82, -0.66], [0.16, 0.80, -0.64], [0.30, 0.74, -0.56]], 0.026, 12, 8) },   // 핸들바
    rod([0, 0.52, -0.60], [0, 0.80, -0.66], 0.028),                                                             // 핸들 기둥
    { g: new THREE.CapsuleGeometry(0.10, 0.9, 4, 10), m: M4(0, 0.32, 0.02, 0, 0, Math.PI / 2, 1.0, 1.0, 0.3) },          // 바닥 트림
  ];
  const trimMesh = new THREE.Mesh(mergeParts(trimItems), mat.dark);
  trimMesh.name = 'duckboat-trim'; boat.add(trimMesh);

  // 선택적 아치 캐노피 (뒤쪽 2개의 얇은 곡선 아치 — 시야를 가리지 않음)
  const archItems = [
    { g: new THREE.TorusGeometry(0.64, 0.030, 8, 22, Math.PI), m: M4(0, 0.50, 0.58, 0, 0, 0, 1.05, 0.95, 1.0) },
    { g: new THREE.TorusGeometry(0.64, 0.030, 8, 22, Math.PI), m: M4(0, 0.50, 0.10, 0, 0, 0, 1.05, 0.95, 1.0) },
    { g: new THREE.CapsuleGeometry(0.024, 1.16, 4, 8), m: M4(0, 1.105, 0.34, Math.PI / 2, 0, 0) },
  ];
  const archMesh = new THREE.Mesh(mergeParts(archItems), mat.canopy);
  archMesh.name = 'duckboat-canopy'; boat.add(archMesh);

  // 물레방아 패들 (선미 · X축 회전 — 8 날개 + 허브)
  const paddle = new THREE.Group();
  paddle.name = 'duckboat-paddle';
  paddle.position.set(0, 0.10, 1.04);
  const paddleGeo = (function () {
    const items = [
      { g: new THREE.CylinderGeometry(0.09, 0.09, 0.64, 12), m: M4(0, 0, 0, 0, 0, Math.PI / 2) },
      { g: new THREE.TorusGeometry(0.36, 0.025, 6, 20), m: M4(0, 0, 0, 0, Math.PI / 2, 0) },
    ];
    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI) / 4;
      items.push({ g: new THREE.BoxGeometry(0.56, 0.035, 0.16), m: M4(0, Math.cos(a) * 0.33, Math.sin(a) * 0.33, a, 0, 0) });
    }
    return mergeParts(items);
  })();
  const paddleMesh = new THREE.Mesh(paddleGeo, mat.dark);
  paddle.add(paddleMesh); boat.add(paddle);

  // 선미 물보라 · V자 잔물결 트레일 (메인 + 좌우 V날개 + 포말 파티클 140)
  const wake = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 6.4), mat.wake);
  wake.name = 'duckboat-wake';
  wake.rotation.x = -Math.PI / 2;
  wake.position.set(0, 0.025, 4.05);
  wake.renderOrder = 3;
  boat.add(wake);
  const wakeL = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 5.4), mat.wake);
  wakeL.name = 'duckboat-wake-v-left';
  wakeL.rotation.x = -Math.PI / 2;
  wakeL.rotation.z = 0.34;
  wakeL.position.set(-0.95, 0.030, 3.7);
  wakeL.renderOrder = 3;
  boat.add(wakeL);
  const wakeR = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 5.4), mat.wake);
  wakeR.name = 'duckboat-wake-v-right';
  wakeR.rotation.x = -Math.PI / 2;
  wakeR.rotation.z = -0.34;
  wakeR.position.set(0.95, 0.030, 3.7);
  wakeR.renderOrder = 3;
  boat.add(wakeR);
  // V자 잔물결 날개는 부드럽게(본체 물보라의 55% 불투명도)
  mat.wakeArm = mat.wake.clone(); mat.wakeArm.opacity = 0;
  wakeL.material = mat.wakeArm; wakeR.material = mat.wakeArm;
  const FOAM_N = 140;
  const foamSeeds = [];
  const foamPos = new Float32Array(FOAM_N * 3);
  for (let i = 0; i < FOAM_N; i++) {
    foamSeeds.push({ a: (i * 2.399) % (Math.PI * 2), r: 0.3 + ((i * 37) % 100) / 100 * 0.8, ph: (i * 0.61) % 1, sp: 0.6 + ((i * 13) % 10) / 10 * 0.8 });
    foamPos[i * 3 + 1] = -999;
  }
  const foamGeo = new THREE.BufferGeometry();
  foamGeo.setAttribute('position', new THREE.BufferAttribute(foamPos, 3));
  const foam = new THREE.Points(foamGeo, mat.foam);
  foam.name = 'duckboat-foam';
  foam.frustumCulled = false;
  foam.renderOrder = 4;
  boat.add(foam);

  // ── 상태 ──────────────────────────────────────────────────────────────────────────────────
  const boatCurvedSnapshot = { curved: (CURVED.curved - (bikeCurvedSnapshot.curved - 1)) + 1, tubes: CURVED.tubes - bikeCurvedSnapshot.tubes };   // + Lathe 선체 1
  const state = { riding: null, wheelRot: 0, paddleRot: 0, wakeT: 0, boatBobT: 0, night: 0, wakeAmt: 0, pierBlocked: false };
  let nearest = null;

  // 하단 간편 버튼
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.id = 'sy-vehicle-btn';
  btn.className = 'sy-vehicle-btn';
  btn.hidden = true;
  document.body.appendChild(btn);
  let btnMode = null, btnKind = null;
  btn.addEventListener('click', (ev) => {
    ev.preventDefault(); ev.stopPropagation();
    if (state.riding) dismount();
    else if (btnKind) mount(btnKind);
  });

  function walkerPos() { return walker ? walker.position : null; }
  function isWalk() { return getMode ? getMode() === 'walk' : true; }

  function findBoardable() {
    if (!walker || !isWalk() || state.riding) return null;
    const p = walkerPos();
    if (!p || p.surface === 'hanRiver') return null;
    const dBike = Math.hypot(p.x - BIKE_RACK.x, p.z - BIKE_RACK.z);
    const dDock = Math.hypot(p.x - DUCK_DOCK.center[0], p.z - DUCK_DOCK.center[1]);
    const cand = [];
    if (dBike <= BIKE_RACK.radius) cand.push({ kind: 'bike', d: dBike });
    if (dDock <= DUCK_DOCK.radius && p.y < 3.0) cand.push({ kind: 'duck', d: dDock });
    if (!cand.length) return null;
    cand.sort((a, b) => a.d - b.d);
    return cand[0].kind;
  }

  function refreshButton() {
    const clean = document.body.classList.contains('clean-view');
    const interior = document.body.classList.contains('sy-interior');
    if (clean || interior || !isWalk()) { if (!btn.hidden) btn.hidden = true; btnMode = null; btnKind = null; return; }
    if (state.riding) {
      const kind = state.riding;
      if (btnMode !== 'exit' || btnKind !== kind) {
        btnMode = 'exit'; btnKind = kind;
        btn.textContent = kind === 'bike' ? '🚲 자전거 내리기' : '🦆 오리배 내리기';
        btn.dataset.action = 'exit'; btn.dataset.kind = kind;
      }
      btn.hidden = false;
      return;
    }
    const near = findBoardable();
    nearest = near;
    if (near) {
      if (btnMode !== 'enter' || btnKind !== near) {
        btnMode = 'enter'; btnKind = near;
        btn.textContent = near === 'bike' ? '🚲 자전거 타기' : '🦆 오리배 타기';
        btn.dataset.action = 'enter'; btn.dataset.kind = near;
      }
      btn.hidden = false;
    } else { btn.hidden = true; btnMode = null; btnKind = null; }
  }

  function waterAt(x, z) {
    return getZoneAt(x, z) === ZONE_RIVER && !onPierStructure(x, z) && !onBridgePier(x, z);
  }

  function mount(kind) {
    if (!walker) return false;
    if (state.riding === kind) return true;
    if (state.riding) dismount();
    if (!isWalk() && setMode) setMode('walk');
    if (kind === 'bike') {
      const p = walkerPos();
      if (!p || Math.hypot(p.x - BIKE_RACK.standX, p.z - BIKE_RACK.standZ) > BIKE_RACK.radius) {
        walker.teleport(BIKE_RACK.standX, BIKE_RACK.standZ, BIKE_RACK.standYawDeg, BIKE_RACK.fromY);
      }
      state.riding = 'bike';
      state.wheelRot = 0;
      walker.setRider('bike');
    } else if (kind === 'duck') {
      if (!isWalk() && setMode) setMode('walk');
      state.riding = 'boat';
      state.paddleRot = 0;
      walker.setRider('boat', {
        waterAt: waterAt,
        boundsAt: (x, z) => Math.hypot(x - DUCK_DOCK.center[0], z - DUCK_DOCK.center[1]) <= DUCK_DOCK.boundsRadius,
        speed: DUCK_DOCK.speed, y: DUCK_DOCK.waterY,
      });
      walker.placeOnWater(DUCK_DOCK.boatStart.x, DUCK_DOCK.boatStart.z, DUCK_DOCK.boatStart.yawDeg, DUCK_DOCK.waterY);
    } else return false;
    refreshButton();
    return true;
  }

  function dismount() {
    if (!state.riding || !walker) return false;
    const was = state.riding;
    state.riding = null;
    walker.setRider(null);
    if (was === 'boat') {
      walker.teleport(DUCK_DOCK.board.x, DUCK_DOCK.board.z, DUCK_DOCK.board.yawDeg, DUCK_DOCK.board.fromY);
      boat.position.set(DUCK_DOCK.boatStart.x, DUCK_DOCK.waterY, DUCK_DOCK.boatStart.z);
      boat.rotation.y = -DUCK_DOCK.boatStart.yawDeg * Math.PI / 180;
      boat.rotation.z = 0;
      mat.wake.opacity = 0; mat.foam.opacity = 0; wake.visible = false; wakeL.visible = false; wakeR.visible = false; foam.visible = false;
      state.wakeAmt = 0;
    }
    refreshButton();
    return true;
  }

  function toggle(kind) {
    if (state.riding === kind) return dismount();
    if (state.riding) dismount();
    return mount(kind);
  }

  function placeBoat(x, z, yawDeg) {
    if (state.riding !== 'boat') return false;
    return walker.placeOnWater(x, z, yawDeg, DUCK_DOCK.waterY);
  }

  function update(t, dt) {
    const p = walkerPos();
    const riding = state.riding;
    // ── 야간 라이트 (밤 시간대 = 전조등/후미등 점등) ─────────────────────────────────────────
    const night = getNight ? Math.max(0, Math.min(1, getNight())) : 0;
    state.night = night;
    const lightK = 0.12 + night * 2.6;
    mat.headlight.emissiveIntensity = lightK;
    mat.taillight.emissiveIntensity = 0.12 + night * 2.2;

    // 자전거: 탑승 중이면 플레이어 발밑, 아니면 거치대에 주차
    if (riding === 'bike' && p) {
      bike.position.set(p.x, p.y, p.z);
      bike.rotation.y = -p.yaw;
      const spd = lastSpeed;
      state.wheelRot += (spd * dt) / wheelR;
      wheelF.rotation.x = state.wheelRot;
      wheelRg.rotation.x = state.wheelRot;
    } else {
      bike.position.set(BIKE_RACK.x, BIKE_RACK.y, BIKE_RACK.z);
      bike.rotation.y = -BIKE_RACK.yaw;
    }
    // 오리배: 탑승 중이면 수면 위 플레이어 위치, 아니면 선착장 옆 정박(부유)
    if (riding === 'boat' && p) {
      state.boatBobT += dt;
      boat.position.set(p.x, p.y + Math.sin(t * 1.6) * 0.02, p.z);
      boat.rotation.y = -p.yaw;
      boat.rotation.z = Math.sin(t * 1.1) * 0.025;
      const spd = lastSpeed;
      state.paddleRot += (0.6 + spd * 0.9) * dt;
      paddle.rotation.x = state.paddleRot;
      state.wakeT += dt;
      state.pierBlocked = !!onBridgePierNear(p.x, p.z, 0.35);
    } else {
      state.boatBobT += dt;
      boat.position.set(DUCK_DOCK.boatStart.x, DUCK_DOCK.waterY + Math.sin(t * 1.3) * 0.025, DUCK_DOCK.boatStart.z);
      boat.rotation.y = -DUCK_DOCK.boatStart.yawDeg * Math.PI / 180;
      boat.rotation.z = Math.sin(t * 0.9) * 0.02;
      state.paddleRot += dt * 0.4;
      paddle.rotation.x = state.paddleRot;
      state.pierBlocked = false;
    }
    // 물보라/트레일 불투명도 — 이동 중에만(승선 중 속도 기반)
    const moving = riding === 'boat' && lastSpeed > 0.15;
    state.wakeAmt += ((moving ? 1 : 0) - state.wakeAmt) * Math.min(1, dt * 6);
    const wk = moving ? 0.62 + Math.sin(t * 8.0) * 0.10 : 0.0;
    mat.wake.opacity += (wk - mat.wake.opacity) * Math.min(1, dt * 6);
    mat.wakeArm.opacity = mat.wake.opacity * 0.55;
    mat.wakeArm.map = mat.wake.map;
    mat.foam.opacity = mat.wake.opacity * 1.15;
    const wv = mat.wake.opacity > 0.02;
    wake.visible = wv; wakeL.visible = wv; wakeR.visible = wv;
    foam.visible = wv;
    const ws = 1 + Math.sin(t * 5.0) * 0.05;
    wake.scale.set(ws, 1 + state.wakeAmt * 0.12, 1);
    wakeL.scale.set(1, 1 + state.wakeAmt * 0.10, 1);
    wakeR.scale.set(1, 1 + state.wakeAmt * 0.10, 1);
    // 포말 파티클 — 선미 뒤로 흩날리며 사라지는 물보라
    if (foam.visible) {
      for (let i = 0; i < FOAM_N; i++) {
        const s = foamSeeds[i];
        const a = s.ph + t * s.sp * 0.9;
        const age = a - Math.floor(a);
        const back = 1.5 + age * 6.2 * (0.6 + state.wakeAmt * 0.6);
        const spread = 0.25 + age * 1.5 * s.r;
        foamPos[i * 3] = Math.cos(s.a + t * 0.6) * spread * 0.9;
        foamPos[i * 3 + 1] = 0.06 + age * 0.34 * s.r;
        foamPos[i * 3 + 2] = back;
      }
      foamGeo.attributes.position.needsUpdate = true;
    }
    refreshButton();
  }

  let lastSpeed = 0;
  function setSpeed(spd) { lastSpeed = spd || 0; }

  // 메시 통계 — 곡면 조형 검증용
  const stats = { bikeMeshes: 0, bikeTriangles: 0, boatMeshes: 0, boatTriangles: 0 };
  (function countStats() {
    bike.traverse((o) => {
      if (!o.isMesh) return;
      stats.bikeMeshes++;
      const g = o.geometry;
      stats.bikeTriangles += g.index ? g.index.count / 3 : g.attributes.position.count / 3;
    });
    boat.traverse((o) => {
      if (!o.isMesh) return;
      stats.boatMeshes++;
      const g = o.geometry;
      stats.boatTriangles += g.index ? g.index.count / 3 : g.attributes.position.count / 3;
    });
    stats.bikeTriangles = Math.round(stats.bikeTriangles);
    stats.boatTriangles = Math.round(stats.boatTriangles);
    stats.bikeCurved = bikeCurvedSnapshot.curved; stats.bikeTubes = bikeCurvedSnapshot.tubes;
    stats.boatCurved = boatCurvedSnapshot.curved; stats.boatTubes = boatCurvedSnapshot.tubes;
  })();

  function snapshot() {
    const p = walkerPos();
    const pierNow = (state.riding === 'boat' && p) ? onBridgePierNear(p.x, p.z, 0.35) : null;
    return {
      riding: state.riding,
      nearest: findBoardable(),
      bike: {
        visible: bike.visible, x: +bike.position.x.toFixed(2), y: +bike.position.y.toFixed(2), z: +bike.position.z.toFixed(2),
        wheelRot: +state.wheelRot.toFixed(3), wheelRotF: +wheelF.rotation.x.toFixed(3), wheelRotR: +wheelRg.rotation.x.toFixed(3),
        speed: 11.0, meshes: stats.bikeMeshes, triangles: stats.bikeTriangles, curvedParts: stats.bikeCurved, tubes: stats.bikeTubes,
        headlight: { name: headlightMesh.name, emissive: +mat.headlight.emissiveIntensity.toFixed(2), on: state.night > 0.05, night: +state.night.toFixed(2) },
        taillight: { name: taillightMesh.name, emissive: +mat.taillight.emissiveIntensity.toFixed(2), on: state.night > 0.05 },
      },
      duck: {
        visible: boat.visible, x: +boat.position.x.toFixed(2), y: +boat.position.y.toFixed(2), z: +boat.position.z.toFixed(2),
        paddleRot: +state.paddleRot.toFixed(3), paddleX: +paddle.rotation.x.toFixed(3),
        wakeVisible: wake.visible, wakeOpacity: +mat.wake.opacity.toFixed(3),
        wakeArms: 2, foam: FOAM_N, foamOpacity: +mat.foam.opacity.toFixed(3),
        speed: DUCK_DOCK.speed, waterY: DUCK_DOCK.waterY,
        meshes: stats.boatMeshes, triangles: stats.boatTriangles, curvedParts: stats.boatCurved, tubes: stats.boatTubes,
        pierColliders: PIER_COLLIDERS.length, boatRadius: BOAT_RADIUS,
        pierBlocked: !!pierNow, pierBlockedId: pierNow ? pierNow.id : null,
      },
      btnVisible: !btn.hidden, btnText: btn.hidden ? null : btn.textContent, btnAction: btn.hidden ? null : (btn.dataset.action || null),
      btnKind: btn.hidden ? null : (btn.dataset.kind || null),
      player: p ? { x: +p.x.toFixed(2), y: +p.y.toFixed(2), z: +p.z.toFixed(2), surface: p.surface, rider: p.rider } : null,
      rack: { x: BIKE_RACK.x, z: BIKE_RACK.z, standX: BIKE_RACK.standX, standZ: BIKE_RACK.standZ, radius: BIKE_RACK.radius },
      dock: { center: DUCK_DOCK.center.slice(), radius: DUCK_DOCK.radius, board: Object.assign({}, DUCK_DOCK.board), boatStart: Object.assign({}, DUCK_DOCK.boatStart) },
    };
  }

  return { group, bike, boat, rack, btn, mount, dismount, toggle, placeBoat, update, setSpeed, refreshButton, snapshot, onBridgePier, onBridgePierNear, waterAt, get riding() { return state.riding; } };
}
