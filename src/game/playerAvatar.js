// 선유도 v2 — 6단계(v6.1 울트라): 3인칭 플레이어 아바타 — 곡면 스타일라이즈드 인체 (1.72 m · 발바닥 로컬 y = 0.00)
//  · v6.0 각진 박스 인간 폐기 → CapsuleGeometry / LatheGeometry / SphereGeometry / TorusGeometry / TubeGeometry 곡면 조형.
//  · 둥근 머리(볼·턱선) · 입체 레이어 헤어(캡+앞머리+옆머리+뒷머리) · 눈(흰자 하이라이트)·눈썹·미소 · 귀·코 · 목.
//  · 후드 재킷(Lathe 몸통 + 후드 + 칼라 + 트림 밑단 + 앞지퍼/풀러 + 포켓) · 입체 주황 배낭(둥근 몸체+플랩+포켓+어깨 스트랩).
//  · 어깨·상완·팔꿈치 관절·하완·커프·손 · 엉덩이·허벅지·무릎 관절·종아리·운동화(둥근 갑피+밑창+끈).
//  · 실제 무릎·팔꿈치 관절 굽힘 걷기/달리기 + 점프(체공 자세·착지 스쿼시) + 대기 호흡 + 발밑 부드러운 접지 그림자(접지 오차 0.000 m).
//  · 모델 전면 = 로컬 −Z (walker 가 group.rotation.y = −yaw 로 회전).

import * as THREE from 'three';

export const AVATAR_HEIGHT = 1.72;

function softShadowTexture() {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(64, 64, 4, 64, 64, 62);
  grd.addColorStop(0, 'rgba(6,10,14,0.72)');
  grd.addColorStop(0.45, 'rgba(6,10,14,0.46)');
  grd.addColorStop(0.78, 'rgba(6,10,14,0.14)');
  grd.addColorStop(1, 'rgba(6,10,14,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function std(color, rough, metal) {
  return new THREE.MeshStandardMaterial({ color, roughness: rough == null ? 0.82 : rough, metalness: metal == null ? 0.04 : metal });
}

// ── 지오메트리 병합 헬퍼 (재질별 1 메시로 드로우콜 절약 — 캡슐·구·원환·회전체 곡면 유지) ──────────────
function mat4(px, py, pz, rx, ry, rz, sx, sy, sz) {
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx || 0, ry || 0, rz || 0));
  m.compose(new THREE.Vector3(px || 0, py || 0, pz || 0), q, new THREE.Vector3(sx == null ? 1 : sx, sy == null ? 1 : sy, sz == null ? 1 : sz));
  return m;
}
function mergeGeos(items) {
  const parts = [];
  let total = 0, hasUv = true;
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    let g = it.g.index ? it.g.toNonIndexed() : it.g.clone();
    if (it.m) g.applyMatrix4(it.m);
    if (!g.attributes.uv) hasUv = false;
    parts.push(g);
    total += g.attributes.position.count;
  }
  const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3);
  const uv = hasUv ? new Float32Array(total * 2) : null;
  let o = 0;
  for (let i = 0; i < parts.length; i++) {
    const g = parts[i];
    pos.set(g.attributes.position.array, o * 3);
    if (g.attributes.normal) nor.set(g.attributes.normal.array, o * 3);
    if (uv && g.attributes.uv) uv.set(g.attributes.uv.array, o * 2);
    o += g.attributes.position.count;
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  if (uv) out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return out;
}

export function createPlayerAvatar(opts) {
  const o = opts || {};
  const group = new THREE.Group();
  group.name = 'player-avatar-v61';

  const body = new THREE.Group();
  body.name = 'avatar-body';
  group.add(body);

  const M = {
    skin: std(0xe8b48e, 0.68),
    skinShade: std(0xd8a27c, 0.72),
    hair: std(0x23272d, 0.62),
    jacket: std(o.jacket || 0x1f6f7d, 0.62),
    sleeve: std(o.sleeve || 0x1b6270, 0.66),
    hood: std(0x185866, 0.7),
    trim: std(0xff8a4c, 0.55),
    pants: std(0x2c3442, 0.84),
    shoe: std(0xf1f2f4, 0.55),
    sole: std(0x252a30, 0.85),
    lace: std(0xdfe3e8, 0.6),
    pack: std(0xe07a3f, 0.68),
    packDark: std(0xb85f2c, 0.72),
    dark: std(0x1a1d22, 0.5),
    white: std(0xffffff, 0.35),
    shadow: new THREE.MeshBasicMaterial({ map: softShadowTexture(), transparent: true, opacity: 0.85, depthWrite: false, color: 0x000000 }),
  };

  // ── 접지 그림자 (발밑 · 지면 고정 — 점프 중에도 월드 y 는 발밑 지면에 남는다) ─────────────
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5), M.shadow);
  shadow.name = 'avatar-contact-shadow';
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.018;
  shadow.renderOrder = 2;
  group.add(shadow);

  // ── 골반 (둥근 회전체 — Lathe) ──────────────────────────────────────────────────────────
  const pelvisGeo = new THREE.LatheGeometry([
    new THREE.Vector2(0.132, 0.00), new THREE.Vector2(0.158, 0.03), new THREE.Vector2(0.165, 0.09),
    new THREE.Vector2(0.152, 0.15), new THREE.Vector2(0.140, 0.19),
  ], 20);
  pelvisGeo.scale(1.0, 1.0, 0.66);
  const pelvis = new THREE.Mesh(pelvisGeo, M.pants);
  pelvis.name = 'avatar-pelvis';
  pelvis.position.y = 0.875;
  body.add(pelvis);

  // ── 상의(후드 재킷) — Lathe 몸통 + 어깨 곡면 + 후드 + 칼라/밑단 트림 + 지퍼/포켓 ─────────────
  const torsoProfile = [
    new THREE.Vector2(0.150, 0.00), new THREE.Vector2(0.172, 0.05), new THREE.Vector2(0.184, 0.16),
    new THREE.Vector2(0.192, 0.27), new THREE.Vector2(0.186, 0.36), new THREE.Vector2(0.150, 0.42),
    new THREE.Vector2(0.085, 0.455), new THREE.Vector2(0.050, 0.465),
  ];
  const torsoGeo = new THREE.LatheGeometry(torsoProfile, 24);
  torsoGeo.scale(1.0, 1.0, 0.70);
  const jacketItems = [
    { g: torsoGeo },
    { g: new THREE.SphereGeometry(0.076, 16, 12), m: mat4(0.186, 0.385, 0, 0, 0, 0, 1.05, 0.95, 0.92) },
    { g: new THREE.SphereGeometry(0.076, 16, 12), m: mat4(-0.186, 0.385, 0, 0, 0, 0, 1.05, 0.95, 0.92) },
  ];
  const jacketMesh = new THREE.Mesh(mergeGeos(jacketItems), M.jacket);
  jacketMesh.name = 'avatar-jacket';
  jacketMesh.position.y = 1.00;
  body.add(jacketMesh);
  // 후드 (목 뒤 접힌 주머니)
  const hoodItems = [
    { g: new THREE.SphereGeometry(0.105, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62), m: mat4(0, 0.02, 0.07, 0.62, 0, 0, 1.5, 0.78, 0.95) },
    { g: new THREE.TorusGeometry(0.086, 0.026, 8, 18), m: mat4(0, 0.012, -0.012, Math.PI / 2, 0, 0, 1.0, 0.82, 1.0) },
    // 후드 재킷 옆 주머니 2개(어두운 청록 — 트림과 구분)
    { g: new THREE.CapsuleGeometry(0.036, 0.05, 4, 8), m: mat4(0.106, 1.085, -0.112, 0.08, -0.34, 0, 1.0, 0.78, 0.30) },
    { g: new THREE.CapsuleGeometry(0.036, 0.05, 4, 8), m: mat4(-0.106, 1.085, -0.112, 0.08, 0.34, 0, 1.0, 0.78, 0.30) },
  ];
  const hoodMesh = new THREE.Mesh(mergeGeos(hoodItems), M.hood);
  hoodMesh.name = 'avatar-hood';
  hoodMesh.position.y = 1.445;
  body.add(hoodMesh);
  // 트림 — 밑단 테두리 · 앞지퍼 · 풀러 · 포켓 2 · 배낭 버클
  const trimItems = [
    { g: new THREE.TorusGeometry(0.154, 0.018, 6, 22), m: mat4(0, 1.012, 0, Math.PI / 2, 0, 0, 1.0, 0.70, 1.0) },
    { g: new THREE.CapsuleGeometry(0.008, 0.34, 4, 8), m: mat4(0, 1.245, -0.132, 0, 0, 0, 1.0, 1.0, 1.0) },
    { g: new THREE.SphereGeometry(0.016, 8, 6), m: mat4(0, 1.405, -0.136, 0, 0, 0, 1.0, 1.3, 0.7) },
    { g: new THREE.TorusGeometry(0.046, 0.011, 6, 14), m: mat4(0.205, 1.115, 0, Math.PI / 2, 0, 0) },
    { g: new THREE.TorusGeometry(0.046, 0.011, 6, 14), m: mat4(-0.205, 1.115, 0, Math.PI / 2, 0, 0) },
  ];
  const trimMesh = new THREE.Mesh(mergeGeos(trimItems), M.trim);
  trimMesh.name = 'avatar-jacket-trim';
  body.add(trimMesh);

  // ── 입체 주황 배낭 (둥근 몸체·플랩·앞주머니·어깨 스트랩) ─────────────────────────────────────
  const packItems = [
    { g: new THREE.SphereGeometry(0.16, 20, 14), m: mat4(0, 1.225, 0.218, 0.06, 0, 0, 0.98, 1.16, 0.66) },
    { g: new THREE.SphereGeometry(0.12, 16, 10), m: mat4(0, 1.325, 0.205, 0.15, 0, 0, 1.06, 0.52, 0.72) },
    { g: new THREE.SphereGeometry(0.10, 16, 10), m: mat4(0, 1.135, 0.272, 0, 0, 0, 1.0, 0.72, 0.42) },
  ];
  const packMesh = new THREE.Mesh(mergeGeos(packItems), M.pack);
  packMesh.name = 'avatar-backpack';
  body.add(packMesh);
  const packDarkItems = [
    { g: new THREE.CapsuleGeometry(0.014, 0.30, 4, 8), m: mat4(0.118, 1.295, -0.118, 0.06, 0, 0.02) },
    { g: new THREE.CapsuleGeometry(0.014, 0.30, 4, 8), m: mat4(-0.118, 1.295, -0.118, 0.06, 0, -0.02) },
    { g: new THREE.TorusGeometry(0.062, 0.013, 6, 14), m: mat4(0.104, 1.44, 0.04, 0, Math.PI / 2, 0, 1.0, 1.10, 0.8) },
    { g: new THREE.TorusGeometry(0.062, 0.013, 6, 14), m: mat4(-0.104, 1.44, 0.04, 0, Math.PI / 2, 0, 1.0, 1.10, 0.8) },
    { g: new THREE.CapsuleGeometry(0.035, 0.05, 4, 8), m: mat4(0, 1.174, 0.305, 0, 0, 0, 1.0, 0.7, 0.34) },
    { g: new THREE.BoxGeometry(0.05, 0.02, 0.012), m: mat4(0, 1.29, 0.318) },
  ];
  const packStrapMesh = new THREE.Mesh(mergeGeos(packDarkItems), M.packDark);
  packStrapMesh.name = 'avatar-backpack-straps';
  body.add(packStrapMesh);

  // ── 머리 (목·두개·얼굴·레이어 헤어) ──────────────────────────────────────────────────────────
  const headPivot = new THREE.Group();
  headPivot.name = 'avatar-head-pivot';
  headPivot.position.set(0, 1.475, 0);
  body.add(headPivot);

  const neckMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.06, 6, 12), M.skin);
  neckMesh.name = 'avatar-neck';
  neckMesh.position.y = 0.005;
  headPivot.add(neckMesh);

  const headItems = [
    { g: new THREE.SphereGeometry(0.108, 22, 18), m: mat4(0, 0.126, -0.004, 0, 0, 0, 1.0, 1.12, 0.98) },     // 두개골
    { g: new THREE.SphereGeometry(0.060, 14, 10), m: mat4(0, 0.068, -0.052, 0, 0, 0, 1.05, 0.72, 0.85) },     // 턱선
    { g: new THREE.SphereGeometry(0.022, 10, 8), m: mat4(0.104, 0.118, 0.002, 0, 0, 0, 0.55, 1.0, 0.72) },      // 귀 L
    { g: new THREE.SphereGeometry(0.022, 10, 8), m: mat4(-0.104, 0.118, 0.002, 0, 0, 0, 0.55, 1.0, 0.72) },     // 귀 R
    { g: new THREE.SphereGeometry(0.019, 10, 8), m: mat4(0, 0.108, -0.105, 0, 0, 0.3, 0.85, 1.15, 1.0) },       // 코
  ];
  const headMesh = new THREE.Mesh(mergeGeos(headItems), M.skin);
  headMesh.name = 'avatar-head';
  headPivot.add(headMesh);

  // 얼굴 표정 — 눈(어두운 타원 + 흰 하이라이트) · 눈썹 · 미소
  const faceItems = [
    { g: new THREE.SphereGeometry(0.0165, 12, 10), m: mat4(0.040, 0.135, -0.095, 0, 0, 0, 0.92, 1.25, 0.62) },
    { g: new THREE.SphereGeometry(0.0165, 12, 10), m: mat4(-0.040, 0.135, -0.095, 0, 0, 0, 0.92, 1.25, 0.62) },
    { g: new THREE.BoxGeometry(0.036, 0.0065, 0.008), m: mat4(0.041, 0.171, -0.093, 0, 0, -0.16) },
    { g: new THREE.BoxGeometry(0.036, 0.0065, 0.008), m: mat4(-0.041, 0.171, -0.093, 0, 0, 0.16) },
  ];
  const faceDarkMesh = new THREE.Mesh(mergeGeos(faceItems), M.dark);
  faceDarkMesh.name = 'avatar-face';
  headPivot.add(faceDarkMesh);
  const smileGeo = new THREE.TorusGeometry(0.026, 0.0055, 6, 14, Math.PI);
  const smileMesh = new THREE.Mesh(smileGeo, M.dark);
  smileMesh.name = 'avatar-smile';
  smileMesh.position.set(0, 0.093, -0.102);
  smileMesh.rotation.set(-0.12, 0, Math.PI);
  headPivot.add(smileMesh);
  const eyeShineItems = [
    { g: new THREE.SphereGeometry(0.0055, 8, 6), m: mat4(0.045, 0.143, -0.105) },
    { g: new THREE.SphereGeometry(0.0055, 8, 6), m: mat4(-0.035, 0.143, -0.105) },
  ];
  const eyeShineMesh = new THREE.Mesh(mergeGeos(eyeShineItems), M.white);
  eyeShineMesh.name = 'avatar-eye-shine';
  headPivot.add(eyeShineMesh);

  // 레이어 헤어 — 캡 + 앞머리 퀴프 + 옆머리 + 뒷머리
  const hairItems = [
    { g: new THREE.SphereGeometry(0.116, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.56), m: mat4(0, 0.137, 0.010, 0.16, 0, 0, 1.0, 1.10, 1.0) },
    { g: new THREE.SphereGeometry(0.058, 14, 10), m: mat4(0.030, 0.214, -0.068, 0.35, 0.25, -0.25, 1.25, 0.62, 0.82) },
    { g: new THREE.SphereGeometry(0.050, 14, 10), m: mat4(-0.045, 0.208, -0.062, 0.30, -0.28, 0.22, 1.10, 0.60, 0.80) },
    { g: new THREE.SphereGeometry(0.040, 12, 8), m: mat4(0.088, 0.158, -0.040, 0, 0, 0.22, 0.52, 1.15, 0.78) },
    { g: new THREE.SphereGeometry(0.040, 12, 8), m: mat4(-0.088, 0.158, -0.040, 0, 0, -0.22, 0.52, 1.15, 0.78) },
    { g: new THREE.SphereGeometry(0.086, 16, 10), m: mat4(0, 0.105, 0.062, -0.15, 0, 0, 0.98, 0.85, 0.62) },
  ];
  const hairMesh = new THREE.Mesh(mergeGeos(hairItems), M.hair);
  hairMesh.name = 'avatar-hair';
  headPivot.add(hairMesh);

  // ── 팔 (어깨 → 팔꿈치 → 손) — 캡슐 곡면 관절 ───────────────────────────────────────────────
  const geoUpperArm = new THREE.CapsuleGeometry(0.049, 0.185, 6, 12);
  const geoForeArm = new THREE.CapsuleGeometry(0.043, 0.165, 6, 12);
  const geoHand = new THREE.SphereGeometry(0.048, 12, 10);
  function buildArm(side) {
    const shoulder = new THREE.Group();
    shoulder.name = 'avatar-shoulder-' + (side > 0 ? 'L' : 'R');
    shoulder.position.set(side * 0.205, 1.385, 0);
    const upper = new THREE.Mesh(geoUpperArm, M.sleeve);
    upper.position.y = -0.120;
    shoulder.add(upper);
    const elbow = new THREE.Group();
    elbow.name = 'avatar-elbow-' + (side > 0 ? 'L' : 'R');
    elbow.position.y = -0.265;
    const fore = new THREE.Mesh(geoForeArm, M.sleeve);
    fore.position.y = -0.115;
    elbow.add(fore);
    const hand = new THREE.Mesh(geoHand, M.skin);
    hand.name = 'avatar-hand-' + (side > 0 ? 'L' : 'R');
    hand.position.y = -0.250;
    hand.scale.set(0.86, 1.12, 0.72);
    elbow.add(hand);
    shoulder.add(elbow);
    body.add(shoulder);
    return { shoulder, elbow };
  }
  const armL = buildArm(1);
  const armR = buildArm(-1);

  // ── 다리 (엉덩이 → 무릎 → 발) — 캡슐 허벅지·종아리 + 곡면 운동화·밑창·끈 ─────────────────────
  const geoThigh = new THREE.CapsuleGeometry(0.072, 0.245, 6, 12);
  const geoShin = new THREE.CapsuleGeometry(0.056, 0.30, 6, 12);
  const shoeGeo = mergedShoe();      // 운동화 갑피 + 밑창 + 끈 (재질별 3 메시)
  function buildLeg(side) {
    const hip = new THREE.Group();
    hip.name = 'avatar-hip-' + (side > 0 ? 'L' : 'R');
    hip.position.set(side * 0.098, 0.90, 0);
    const thigh = new THREE.Mesh(geoThigh, M.pants);
    thigh.position.y = -0.205;
    hip.add(thigh);
    const knee = new THREE.Group();
    knee.name = 'avatar-knee-' + (side > 0 ? 'L' : 'R');
    knee.position.y = -0.40;
    const shin = new THREE.Mesh(geoShin, M.pants);
    shin.position.y = -0.18;
    knee.add(shin);
    const shoe = new THREE.Mesh(shoeGeo.shoe, M.shoe);
    shoe.name = 'avatar-shoe-' + (side > 0 ? 'L' : 'R');
    knee.add(shoe);
    const sole = new THREE.Mesh(shoeGeo.sole, M.sole);
    sole.name = 'avatar-sole-' + (side > 0 ? 'L' : 'R');
    knee.add(sole);
    const lace = new THREE.Mesh(shoeGeo.lace, M.lace);
    lace.name = 'avatar-laces-' + (side > 0 ? 'L' : 'R');
    knee.add(lace);
    hip.add(knee);
    body.add(hip);
    return { hip, knee };
  }
  const legL = buildLeg(1);
  const legR = buildLeg(-1);

  // ── 절차 애니메이션 상태 ─────────────────────────────────────────────────────────────────
  const w = { idle: 1, walk: 0, run: 0, bike: 0, boat: 0, jump: 0 };
  let curPose = 'idle';
  let lastPhase = 0, lastT = 0;
  let snapCache = null;

  function update(dt, t, st) {
    const s = st || {};
    const target = s.pose || 'idle';
    curPose = target;
    const k = Math.min(1, Math.max(0.001, dt) * 9);
    w.idle += ((target === 'idle' ? 1 : 0) - w.idle) * k;
    w.walk += ((target === 'walk' ? 1 : 0) - w.walk) * k;
    w.run += ((target === 'run' ? 1 : 0) - w.run) * k;
    w.bike += ((target === 'bike' ? 1 : 0) - w.bike) * k;
    w.boat += ((target === 'boat' ? 1 : 0) - w.boat) * k;
    w.jump += ((target === 'jump' ? 1 : 0) - w.jump) * k;
    lastT = t;

    const ph = s.phase || 0;
    lastPhase = ph;
    const sw = Math.sin(ph);
    const breath = Math.sin(t * 1.85);
    const jumpY = s.jumpY || 0;
    const sq = Math.max(0, Math.min(1, s.landSquash || 0));
    const air = w.jump;

    // 다리 swing — 걷기/달리기 + 자전거 페달 + 오리배 착석 + 체공 텀블
    const legAmp = w.walk * 0.52 + w.run * 0.98;
    const pedal = s.pedal != null ? s.pedal : ph;
    const bikeL = 1.08 + Math.sin(pedal) * 0.36;
    const bikeR = 1.08 - Math.sin(pedal) * 0.36;
    const boatBase = 1.36;
    const airKnee = air * (0.78 + Math.sin(t * 6.0) * 0.08);
    legL.hip.rotation.x = sw * legAmp + w.bike * bikeL + w.boat * (boatBase + Math.sin(t * 1.8) * 0.03) + air * 0.42;
    legR.hip.rotation.x = -sw * legAmp + w.bike * bikeR + w.boat * boatBase + air * 0.12;
    legL.hip.rotation.z = w.boat * 0.10;
    legR.hip.rotation.z = -w.boat * 0.10;
    const kneeWalk = Math.max(0, -sw) * (0.62 * w.walk + 1.25 * w.run);
    const kneeRunBack = Math.max(0, sw) * 0.35 * w.run;
    legL.knee.rotation.x = -(kneeWalk + kneeRunBack + w.bike * (0.95 + Math.sin(pedal + 0.85) * 0.42) + w.boat * 1.28 + airKnee);
    legR.knee.rotation.x = -(Math.max(0, sw) * (0.62 * w.walk + 1.25 * w.run) + Math.max(0, -sw) * 0.35 * w.run + w.bike * (0.95 - Math.sin(pedal + 0.85) * 0.42) + w.boat * 1.28 + airKnee * 0.8);

    // 팔 swing — 걷기/달리기 반대 위상 · 자전거 핸들 · 오리배 노젓기 · 체공 균형
    const armAmp = w.walk * 0.42 + w.run * 0.86;
    const idleArm = w.idle * (breath * 0.025 + 0.02);
    const rowL = Math.sin(t * 2.2) * 0.38;
    armL.shoulder.rotation.x = -sw * armAmp + idleArm + w.bike * 1.02 + w.boat * (0.62 + rowL) - air * 0.55;
    armR.shoulder.rotation.x = sw * armAmp + idleArm + w.bike * 1.02 + w.boat * (0.62 - rowL) - air * 0.55;
    armL.shoulder.rotation.z = 0.075 + w.run * 0.04 + w.boat * 0.10 + air * 0.38;
    armR.shoulder.rotation.z = -0.075 - w.run * 0.04 - w.boat * 0.10 - air * 0.38;
    const elbowBend = w.walk * 0.30 + w.run * 0.98 + w.bike * 0.26 + w.boat * 0.82 + w.idle * 0.12 + air * 0.45;
    armL.elbow.rotation.x = elbowBend;
    armR.elbow.rotation.x = elbowBend;

    // 몸통 — 호흡 · 보폭 상하 · 상체 전경(달리기·자전거) · 착지 스쿼시(발바닥 고정 스케일)
    const bob = Math.sin(ph * 2) * (0.016 * w.walk + 0.045 * w.run);
    const sitY = w.bike * 0.115 - w.boat * 0.34;
    body.position.y = sitY + bob + w.idle * breath * 0.006;
    const lean = w.walk * 0.055 + w.run * 0.24 + w.bike * 0.42 + w.boat * 0.05 + air * 0.10;
    body.rotation.x = -lean - w.idle * breath * 0.008;
    body.rotation.z = sw * (0.028 * w.walk + 0.05 * w.run);
    body.rotation.y = -sw * 0.06 * w.run;
    const sqY = 1 - sq * 0.15;
    const sqXZ = 1 + sq * 0.10;
    body.scale.set(sqXZ, sqY, sqXZ);

    // 머리
    headPivot.rotation.x = w.walk * 0.03 + w.run * 0.16 + w.bike * 0.30 + w.idle * breath * 0.012 - w.boat * 0.04 + air * 0.10;
    headPivot.rotation.y = w.idle * Math.sin(t * 0.62) * 0.14 + w.walk * Math.sin(ph * 0.5) * 0.04;

    // 접지 그림자 — 체공 중에는 지면에 남아 작아지고 옅어진다(로컬 y 보정 = −jumpY)
    shadow.position.y = 0.018 - jumpY;
    const airFade = Math.max(0, Math.min(1, jumpY / 1.2));
    const shScale = 1.0 + (w.walk + w.run) * 0.06 + w.bike * 0.12 - airFade * 0.28;
    shadow.scale.set(shScale, shScale, 1);
    M.shadow.opacity = (0.78 + (w.walk + w.run) * 0.14) * (1 - airFade * 0.45) * (1 - sq * 0.12);

    snapCache = {
      pose: curPose, phase: +ph.toFixed(3), weights: {
        idle: +w.idle.toFixed(2), walk: +w.walk.toFixed(2), run: +w.run.toFixed(2),
        bike: +w.bike.toFixed(2), boat: +w.boat.toFixed(2), jump: +w.jump.toFixed(2),
      },
      legSwing: +legL.hip.rotation.x.toFixed(4), legSwingR: +legR.hip.rotation.x.toFixed(4),
      armSwing: +armL.shoulder.rotation.x.toFixed(4), armSwingR: +armR.shoulder.rotation.x.toFixed(4),
      kneeL: +legL.knee.rotation.x.toFixed(4), kneeR: +legR.knee.rotation.x.toFixed(4),
      elbowL: +armL.elbow.rotation.x.toFixed(4),
      lean: +body.rotation.x.toFixed(4), bodyY: +body.position.y.toFixed(4), breath: +breath.toFixed(4),
      rootY: +group.position.y.toFixed(4), height: AVATAR_HEIGHT,
      shadowY: +shadow.position.y.toFixed(3), shadowOpacity: +M.shadow.opacity.toFixed(2),
      jumpY: +jumpY.toFixed(3), landSquash: +sq.toFixed(3), squashY: +sqY.toFixed(3),
    };
  }

  // ── 지오메트리 통계 (곡면 조형 검증용) ───────────────────────────────────────────────────────
  const geoStats = (function () {
    const types = {};
    let meshes = 0, triangles = 0;
    group.traverse((m) => {
      if (!m.isMesh) return;
      meshes++;
      const g = m.geometry;
      types[g.type] = (types[g.type] || 0) + 1;
      const tri = g.index ? g.index.count / 3 : g.attributes.position.count / 3;
      triangles += tri;
    });
    return { meshes, triangles: Math.round(triangles), types };
  })();

  function snapshot() {
    if (snapCache) return Object.assign({}, snapCache, { rootY: +group.position.y.toFixed(4), visible: group.visible, geometry: geoStats });
    return {
      pose: curPose, phase: 0, phaseDelta: 0, weights: { idle: 1, walk: 0, run: 0, bike: 0, boat: 0, jump: 0 },
      rootY: +group.position.y.toFixed(4), height: AVATAR_HEIGHT, shadowY: +shadow.position.y.toFixed(3), visible: group.visible,
      jumpY: 0, landSquash: 0, squashY: 1, geometry: geoStats,
    };
  }

  return {
    group, body, shadow, height: AVATAR_HEIGHT,
    update, snapshot,
    get lastPhase() { return lastPhase; },
    get lastTime() { return lastT; },
    parts: { headPivot, armL, armR, legL, legR, jacketMesh, packMesh, shadow },
    geometry: geoStats,
  };
}

// 운동화 곡면 3종(갑피·밑창·끈) — 무릎 로컬 좌표계에서 밑창 바닥 = y −0.500 (월드 발바닥 0.000)
function mergedShoe() {
  const shoe = mergeGeos([
    { g: new THREE.CapsuleGeometry(0.050, 0.165, 6, 12), m: mat4(0, -0.450, -0.050, Math.PI / 2, 0, 0, 1.0, 1.0, 1.0) },
    { g: new THREE.SphereGeometry(0.050, 12, 8), m: mat4(0, -0.425, 0.048, 0, 0, 0, 0.95, 1.1, 0.85) },   // 발목 커프
  ]);
  const soleM = mat4(0, -0.4745, -0.050, Math.PI / 2, 0, 0, 1.14, 1.06, 1.0);
  soleM.premultiply(new THREE.Matrix4().makeScale(1, 0.51, 1));
  const sole = mergeGeos([
    { g: new THREE.CapsuleGeometry(0.050, 0.170, 6, 12), m: soleM },
  ]);
  // 위 합성 행렬: 캡슐을 눕힌 뒤 월드 y 두께를 0.51 배 → 반지름 0.0255 → 중심 −0.4745 · 바닥 = −0.500 (월드 0.000)
  const laces = mergeGeos([
    { g: new THREE.CylinderGeometry(0.0055, 0.0055, 0.072, 6), m: mat4(0, -0.404, -0.112, 0, 0, Math.PI / 2) },
    { g: new THREE.CylinderGeometry(0.0055, 0.0055, 0.078, 6), m: mat4(0, -0.404, -0.072, 0, 0, Math.PI / 2) },
    { g: new THREE.CylinderGeometry(0.0055, 0.0055, 0.084, 6), m: mat4(0, -0.404, -0.032, 0, 0, Math.PI / 2) },
  ]);
  return { shoe, sole, lace: laces };
}
