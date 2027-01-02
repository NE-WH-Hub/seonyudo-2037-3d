// 선유도 v2 — 6단계(v6.0): 탈것 2종 — ① 🚲 따릉이 자전거(거치대) ② 🦆 한강 오리배(선유도선착장)
//  · 자전거: 지상 산책로 전용(지하 정원·계단 진입 차단) · 11 m/s · 바퀴 회전 애니메이션 · 하차 시 현재 지면에 그대로 선다.
//  · 오리배: 한강 수면(y 0.15) 위에서 선유도선착장·선유교 주변을 항해(3.4 m/s) · 선미 물결/페달 회전 · 하차 시 선착장 부잔교 데크(0.86)로 정확히 복귀.
//  · 승선: 근처에서 하단 간편 버튼(🚲 자전거 타기 / 🦆 오리배 타기) 또는 ☰ 메뉴 → 탈것(어디서든 승선 지점으로 이동해 탑승).
//  · 비주얼은 병합 지오메트리 12메시(자전거 5 + 거치대 1 + 오리배 6)로 드로우콜을 아낀다.

import * as THREE from 'three';
import { getZoneAt, ZONE_RIVER } from '../terrain/heightQuery.js';
import { NORTH_PIER, buildNorthPierLayout } from '../landscape/trailsLayout.js';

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

// ── 지오메트리 병합 헬퍼 ─────────────────────────────────────────────────────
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
  const parts = [];
  let total = 0;
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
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
function tubePart(a, b, thick, thick2) {
  const tb = tubeMatrix(a, b);
  const g = new THREE.BoxGeometry(thick, 1, thick2 || thick);
  return { g, m: tb.m.clone().multiply(new THREE.Matrix4().makeScale(1, tb.len, 1)) };
}

function wakeTexture() {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 256;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 128, 256);
  const grd = g.createLinearGradient(0, 0, 0, 256);
  grd.addColorStop(0, 'rgba(255,255,255,0.85)');
  grd.addColorStop(0.35, 'rgba(235,250,255,0.45)');
  grd.addColorStop(1, 'rgba(235,250,255,0)');
  g.fillStyle = grd;
  g.beginPath();
  g.moveTo(52, 4); g.lineTo(76, 4); g.lineTo(126, 250); g.lineTo(2, 250); g.closePath();
  g.fill();
  g.globalCompositeOperation = 'destination-out';
  g.beginPath(); g.moveTo(60, 10); g.lineTo(68, 10); g.lineTo(88, 250); g.lineTo(40, 250); g.closePath(); g.fillStyle = 'rgba(0,0,0,0.5)'; g.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createVehicles({ scene, walker, getMode, setMode }) {
  const group = new THREE.Group();
  group.name = 'game-vehicles-v60';
  scene.add(group);

  const mat = {
    frame: new THREE.MeshStandardMaterial({ color: 0x2fa64b, roughness: 0.55, metalness: 0.25 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x24282d, roughness: 0.7, metalness: 0.25 }),
    light: new THREE.MeshStandardMaterial({ color: 0xe9edf0, roughness: 0.62, metalness: 0.08 }),
    steel: new THREE.MeshStandardMaterial({ color: 0x8d979e, roughness: 0.45, metalness: 0.55 }),
    hull: new THREE.MeshStandardMaterial({ color: 0xf5efe0, roughness: 0.6, metalness: 0.05 }),
    duck: new THREE.MeshStandardMaterial({ color: 0xffcf33, roughness: 0.55, metalness: 0.05 }),
    accent: new THREE.MeshStandardMaterial({ color: 0x2e6fb3, roughness: 0.68, metalness: 0.05 }),
    wake: new THREE.MeshBasicMaterial({ map: wakeTexture(), transparent: true, opacity: 0.0, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, color: 0xffffff }),
  };

  // ── 🚲 자전거 (원점 = 지면 · 전면 −Z) ─────────────────────────────────────────
  const bike = new THREE.Group();
  bike.name = 'vehicle-bike';
  group.add(bike);
  const wheelR = 0.34;
  const bikeFrameItems = [
    tubePart([0, 0.30, 0.06], [0, 0.90, 0.27], 0.055),            // seat tube
    tubePart([0, 0.30, 0.06], [0, 0.80, -0.42], 0.06),            // down tube
    tubePart([0, 0.84, 0.20], [0, 0.88, -0.42], 0.05),            // top tube (sloped)
    tubePart([0, 0.84, -0.44], [0, wheelR, -0.52], 0.05),         // fork
    tubePart([0, 0.30, 0.06], [0, wheelR, 0.52], 0.042),          // chainstay
    tubePart([0, 0.62, 0.20], [0, wheelR, 0.52], 0.038),          // seat stay
    tubePart([0, 0.90, 0.27], [0, 1.00, 0.30], 0.035),            // seat post
    tubePart([0, 0.88, -0.42], [0, 1.04, -0.46], 0.04),           // stem / handlebar post
    tubePart([-0.28, 1.05, -0.47], [0.28, 1.05, -0.47], 0.04),    // handlebar
    tubePart([0, 0.54, 0.30], [0, 0.74, 0.52], 0.035),             // rear rack strut
    { g: new THREE.BoxGeometry(0.18, 0.035, 0.40), m: M4(0, 0.75, 0.48, 0.12, 0, 0) },   // rear rack
    { g: new THREE.BoxGeometry(0.42, 0.22, 0.03), m: M4(0, 0.74, 0.74, 0.1, 0, 0) },     // rear basket
    { g: new THREE.BoxGeometry(0.42, 0.03, 0.20), m: M4(0, 0.63, 0.66) },
  ];
  const bikeDarkItems = [
    { g: new THREE.BoxGeometry(0.14, 0.055, 0.27), m: M4(0, 1.01, 0.31) },                         // saddle
    { g: new THREE.CylinderGeometry(0.055, 0.055, 0.42, 10), m: M4(0, 1.05, -0.47, 0, 0, Math.PI / 2) },  // grip bar
    { g: new THREE.CylinderGeometry(0.075, 0.075, 0.05, 12), m: M4(0, 0.30, 0.06, 0, 0, Math.PI / 2) },     // crank hub
    { g: new THREE.BoxGeometry(0.03, 0.03, 0.20), m: M4(0.10, 0.22, 0.02, 0.5, 0, 0) },            // crank arm L
    { g: new THREE.BoxGeometry(0.03, 0.03, 0.20), m: M4(-0.10, 0.38, 0.10, -0.5, 0, 0) },          // crank arm R
    { g: new THREE.BoxGeometry(0.12, 0.025, 0.07), m: M4(0.14, 0.17, -0.04) },                     // pedal L
    { g: new THREE.BoxGeometry(0.12, 0.025, 0.07), m: M4(-0.14, 0.43, 0.16) },                     // pedal R
    { g: new THREE.BoxGeometry(0.05, 0.05, 0.34), m: M4(0, 0.40, 0.36) },                          // rear fender
  ];
  const frameMesh = new THREE.Mesh(mergeParts(bikeFrameItems), mat.frame);
  frameMesh.name = 'bike-frame'; bike.add(frameMesh);
  const darkMesh = new THREE.Mesh(mergeParts(bikeDarkItems), mat.dark);
  darkMesh.name = 'bike-dark'; bike.add(darkMesh);
  const basketMesh = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.22, 0.26), mat.light);
  basketMesh.name = 'bike-basket'; basketMesh.position.set(0, 0.88, -0.66); bike.add(basketMesh);

  function buildWheel(name) {
    const wg = new THREE.Group();
    wg.name = name;
    const torus = new THREE.Mesh(new THREE.TorusGeometry(wheelR, 0.038, 8, 20), mat.dark);
    torus.rotation.y = Math.PI / 2;
    wg.add(torus);
    const spokeGeo = mergeParts([
      { g: new THREE.BoxGeometry(0.016, wheelR * 2 - 0.05, 0.016), m: M4(0, 0, 0, 0, 0, 0) },
      { g: new THREE.BoxGeometry(0.016, wheelR * 2 - 0.05, 0.016), m: M4(0, 0, 0, Math.PI / 4, 0, 0) },
      { g: new THREE.BoxGeometry(0.016, wheelR * 2 - 0.05, 0.016), m: M4(0, 0, 0, -Math.PI / 4, 0, 0) },
    ]);
    const spokes = new THREE.Mesh(spokeGeo, mat.steel);
    wg.add(spokes);
    return wg;
  }
  const wheelF = buildWheel('bike-wheel-front'); wheelF.position.set(0, wheelR, -0.52); bike.add(wheelF);
  const wheelRg = buildWheel('bike-wheel-rear'); wheelRg.position.set(0, wheelR, 0.52); bike.add(wheelRg);

  // ── 자전거 거치대 (따릉이 스탠드) ────────────────────────────────────────────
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
    { g: new THREE.BoxGeometry(0.54, 0.70, 0.06), m: M4(1.45, 0.85, 0) },     // 안내판
    { g: new THREE.BoxGeometry(0.08, 0.85, 0.08), m: M4(1.45, 0.42, 0) },
  ]);
  const rackMesh = new THREE.Mesh(rackGeo, mat.steel);
  rackMesh.name = 'bike-rack-mesh'; rack.add(rackMesh);
  const rackSign = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.18, 0.07), mat.frame);
  rackSign.name = 'bike-rack-sign'; rackSign.position.set(1.45, 1.0, 0.01); rack.add(rackSign);
  rack.position.set(BIKE_RACK.x, BIKE_RACK.y, BIKE_RACK.z);
  rack.rotation.y = -BIKE_RACK.yaw;
  group.add(rack);

  // ── 🦆 한강 오리배 (원점 = 수면 · 전면 −Z) ─────────────────────────────────────
  const boat = new THREE.Group();
  boat.name = 'vehicle-duckboat';
  group.add(boat);
  const hullMesh = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.62, 3.0), mat.hull);
  hullMesh.name = 'duckboat-hull'; hullMesh.position.y = 0.14; boat.add(hullMesh);
  const duckGeo = mergeParts([
    { g: new THREE.CylinderGeometry(0.20, 0.27, 0.78, 12), m: M4(0, 0.82, -1.14, -0.26, 0, 0) },
    { g: new THREE.SphereGeometry(0.36, 18, 14), m: M4(0, 1.22, -1.30) },
    { g: new THREE.BoxGeometry(0.30, 0.12, 0.36), m: M4(0, 1.12, -1.74, 0.12, 0, 0) },
  ]);
  const duckMesh = new THREE.Mesh(duckGeo, mat.duck);
  duckMesh.name = 'duckboat-duck'; boat.add(duckMesh);
  const boatAccentGeo = mergeParts([
    { g: new THREE.BoxGeometry(1.36, 0.13, 0.74), m: M4(0, 0.56, 0.10) },
    { g: new THREE.BoxGeometry(1.36, 0.30, 0.10), m: M4(0, 0.74, 0.48) },
    { g: new THREE.BoxGeometry(0.42, 0.26, 0.05), m: M4(0, 0.30, -1.58, 0.12, 0, 0) },
  ]);
  const boatAccent = new THREE.Mesh(boatAccentGeo, mat.accent);
  boatAccent.name = 'duckboat-seat'; boat.add(boatAccent);
  const boatDarkGeo = mergeParts([
    { g: new THREE.SphereGeometry(0.055, 8, 6), m: M4(-0.15, 1.30, -1.62) },
    { g: new THREE.SphereGeometry(0.055, 8, 6), m: M4(0.15, 1.30, -1.62) },
    { g: new THREE.BoxGeometry(1.84, 0.10, 3.04), m: M4(0, -0.15, 0) },
  ]);
  const boatDark = new THREE.Mesh(boatDarkGeo, mat.dark);
  boatDark.name = 'duckboat-trim'; boat.add(boatDark);
  const paddle = new THREE.Group();
  paddle.name = 'duckboat-paddle';
  paddle.position.set(0, 0.08, 1.02);
  const paddleGeo = mergeParts([
    { g: new THREE.CylinderGeometry(0.20, 0.20, 0.52, 12), m: M4(0, 0, 0, 0, 0, Math.PI / 2) },
    { g: new THREE.BoxGeometry(0.52, 0.10, 0.07), m: M4(0, 0.20, 0) },
    { g: new THREE.BoxGeometry(0.52, 0.10, 0.07), m: M4(0, -0.20, 0) },
    { g: new THREE.BoxGeometry(0.52, 0.07, 0.10), m: M4(0, 0, 0.20, 0, 0, 0) },
    { g: new THREE.BoxGeometry(0.52, 0.07, 0.10), m: M4(0, 0, -0.20, 0, 0, 0) },
  ]);
  const paddleMesh = new THREE.Mesh(paddleGeo, mat.dark);
  paddle.add(paddleMesh); boat.add(paddle);
  const wake = new THREE.Mesh(new THREE.PlaneGeometry(2.9, 5.4), mat.wake);
  wake.name = 'duckboat-wake';
  wake.rotation.x = -Math.PI / 2;
  wake.position.set(0, 0.025, 3.2);
  wake.renderOrder = 3;
  boat.add(wake);

  // ── 상태 ──────────────────────────────────────────────────────────────────
  const state = { riding: null, wheelRot: 0, paddleRot: 0, wakeT: 0, boatBobT: 0 };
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
        waterAt: (x, z) => getZoneAt(x, z) === ZONE_RIVER && !onPierStructure(x, z),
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
      // 하차 — 선착장 부잔교 데크의 안전한 승선 지점으로 정확히 복귀하고 오리배는 선착장 옆에 정박시킨다
      walker.teleport(DUCK_DOCK.board.x, DUCK_DOCK.board.z, DUCK_DOCK.board.yawDeg, DUCK_DOCK.board.fromY);
      boat.position.set(DUCK_DOCK.boatStart.x, DUCK_DOCK.waterY, DUCK_DOCK.boatStart.z);
      boat.rotation.y = -DUCK_DOCK.boatStart.yawDeg * Math.PI / 180;
      boat.rotation.z = 0;
      mat.wake.opacity = 0; wake.visible = false;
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
      const moving = spd > 0.15;
      mat.wake.opacity += ((moving ? 0.62 + Math.sin(t * 8.0) * 0.10 : 0.0) - mat.wake.opacity) * Math.min(1, dt * 6);
      wake.visible = mat.wake.opacity > 0.02;
      const ws = 1 + Math.sin(t * 5.0) * 0.05;
      wake.scale.set(ws, 1, 1);
    } else {
      state.boatBobT += dt;
      boat.position.set(DUCK_DOCK.boatStart.x, DUCK_DOCK.waterY + Math.sin(t * 1.3) * 0.025, DUCK_DOCK.boatStart.z);
      boat.rotation.y = -DUCK_DOCK.boatStart.yawDeg * Math.PI / 180;
      boat.rotation.z = Math.sin(t * 0.9) * 0.02;
      state.paddleRot += dt * 0.4;
      paddle.rotation.x = state.paddleRot;
      mat.wake.opacity += (0 - mat.wake.opacity) * Math.min(1, dt * 6);
      wake.visible = mat.wake.opacity > 0.02;
    }
    refreshButton();
  }

  let lastSpeed = 0;
  function setSpeed(spd) { lastSpeed = spd || 0; }

  function snapshot() {
    const p = walkerPos();
    return {
      riding: state.riding,
      nearest: findBoardable(),
      bike: {
        visible: bike.visible, x: +bike.position.x.toFixed(2), y: +bike.position.y.toFixed(2), z: +bike.position.z.toFixed(2),
        wheelRot: +state.wheelRot.toFixed(3), wheelRotF: +wheelF.rotation.x.toFixed(3), wheelRotR: +wheelRg.rotation.x.toFixed(3),
        speed: 11.0, meshes: [frameMesh, darkMesh, basketMesh].length + 2,
      },
      duck: {
        visible: boat.visible, x: +boat.position.x.toFixed(2), y: +boat.position.y.toFixed(2), z: +boat.position.z.toFixed(2),
        paddleRot: +state.paddleRot.toFixed(3), paddleX: +paddle.rotation.x.toFixed(3),
        wakeVisible: wake.visible, wakeOpacity: +mat.wake.opacity.toFixed(3),
        speed: DUCK_DOCK.speed, waterY: DUCK_DOCK.waterY,
      },
      btnVisible: !btn.hidden, btnText: btn.hidden ? null : btn.textContent, btnAction: btn.hidden ? null : (btn.dataset.action || null),
      btnKind: btn.hidden ? null : (btn.dataset.kind || null),
      player: p ? { x: +p.x.toFixed(2), y: +p.y.toFixed(2), z: +p.z.toFixed(2), surface: p.surface, rider: p.rider } : null,
      rack: { x: BIKE_RACK.x, z: BIKE_RACK.z, standX: BIKE_RACK.standX, standZ: BIKE_RACK.standZ, radius: BIKE_RACK.radius },
      dock: { center: DUCK_DOCK.center.slice(), radius: DUCK_DOCK.radius, board: Object.assign({}, DUCK_DOCK.board), boatStart: Object.assign({}, DUCK_DOCK.boatStart) },
    };
  }

  return { group, bike, boat, rack, btn, mount, dismount, toggle, placeBoat, update, setSpeed, refreshButton, snapshot, get riding() { return state.riding; } };
}
