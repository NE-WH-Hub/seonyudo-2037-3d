// 선유도 v2 — 6단계(v6.0): 3인칭 플레이어 아바타 (절차적 관절형 인체 · 1.72 m · 발바닥 로컬 y = 0.00)
//  · 머리·헤어·목·재킷 상의·배낭·골반·양팔(상박/전박/손)·양다리(허벅지/정강이/신발) 관절 피벗.
//  · 발바닥 = 로컬 y 0.00 정확 정렬(그룹 원점 = 발바닥) + 발밑 부드러운 원형 접지 그림자(contact shadow disc).
//  · 상태별 절차 애니메이션: idle(호흡) · walk(팔·다리 스윙) · run(큰 보폭 + 상체 전경) · bike(자전거 탑승) · boat(오리배 착석).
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

export function createPlayerAvatar(opts) {
  const o = opts || {};
  const group = new THREE.Group();
  group.name = 'player-avatar-v60';

  const body = new THREE.Group();
  body.name = 'avatar-body';
  group.add(body);

  const M = {
    skin: std(0xe6b48e, 0.72),
    hair: std(0x23272d, 0.7),
    jacket: std(o.jacket || 0x1f6f7d, 0.66),
    sleeve: std(o.sleeve || 0x1b6270, 0.68),
    trim: std(0xff8a4c, 0.6),
    pants: std(0x2c3442, 0.86),
    shoe: std(0xf1f2f4, 0.62),
    sole: std(0x252a30, 0.85),
    pack: std(0xe07a3f, 0.72),
    shadow: new THREE.MeshBasicMaterial({ map: softShadowTexture(), transparent: true, opacity: 0.85, depthWrite: false, color: 0x000000 }),
  };

  // ── 접지 그림자 (발밑 · 월드 지면 높이 0.018 m) ─────────────────────────────
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5), M.shadow);
  shadow.name = 'avatar-contact-shadow';
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.018;
  shadow.renderOrder = 2;
  group.add(shadow);

  // ── 골반 ────────────────────────────────────────────────────────────────
  const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.17, 0.205), M.pants);
  pelvis.name = 'avatar-pelvis';
  pelvis.position.y = 0.995;
  body.add(pelvis);

  // ── 상의(재킷) + 트림 + 배낭 ──────────────────────────────────────────────
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.41, 0.39, 0.225), M.jacket);
  torso.name = 'avatar-jacket';
  torso.position.y = 1.255;
  body.add(torso);
  const trim = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.39, 0.235), M.trim);
  trim.name = 'avatar-jacket-trim';
  trim.position.set(0.085, 1.255, 0);
  body.add(trim);
  const collar = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.06, 0.24), M.sleeve);
  collar.name = 'avatar-collar';
  collar.position.y = 1.455;
  body.add(collar);
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.33, 0.125), M.pack);
  pack.name = 'avatar-backpack';
  pack.position.set(0, 1.25, 0.17);
  body.add(pack);

  // ── 머리(목·얼굴·헤어) ───────────────────────────────────────────────────
  const headPivot = new THREE.Group();
  headPivot.name = 'avatar-head-pivot';
  headPivot.position.set(0, 1.455, 0);
  body.add(headPivot);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.062, 0.09, 10), M.skin);
  neck.name = 'avatar-neck';
  neck.position.y = 0.03;
  headPivot.add(neck);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.115, 18, 14), M.skin);
  head.name = 'avatar-head';
  head.position.y = 0.155;
  headPivot.add(head);
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.123, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.56), M.hair);
  hair.name = 'avatar-hair';
  hair.position.set(0, 0.165, 0.012);
  hair.rotation.x = 0.12;
  headPivot.add(hair);

  // ── 팔 (어깨 → 팔꿈치 → 손) ───────────────────────────────────────────────
  const geoUpperArm = new THREE.BoxGeometry(0.105, 0.30, 0.115);
  const geoForeArm = new THREE.BoxGeometry(0.09, 0.27, 0.098);
  const geoHand = new THREE.SphereGeometry(0.05, 10, 8);
  function buildArm(side) {
    const shoulder = new THREE.Group();
    shoulder.name = 'avatar-shoulder-' + (side > 0 ? 'L' : 'R');
    shoulder.position.set(side * 0.255, 1.40, 0);
    const upper = new THREE.Mesh(geoUpperArm, M.sleeve);
    upper.position.y = -0.15;
    shoulder.add(upper);
    const elbow = new THREE.Group();
    elbow.position.y = -0.30;
    const fore = new THREE.Mesh(geoForeArm, M.sleeve);
    fore.position.y = -0.135;
    elbow.add(fore);
    const hand = new THREE.Mesh(geoHand, M.skin);
    hand.position.y = -0.295;
    elbow.add(hand);
    shoulder.add(elbow);
    body.add(shoulder);
    return { shoulder, elbow };
  }
  const armL = buildArm(1);
  const armR = buildArm(-1);

  // ── 다리 (엉덩이 → 무릎 → 발) ─────────────────────────────────────────────
  const geoThigh = new THREE.BoxGeometry(0.158, 0.44, 0.18);
  const geoShin = new THREE.BoxGeometry(0.132, 0.40, 0.148);
  const geoShoe = new THREE.BoxGeometry(0.13, 0.082, 0.27);
  function buildLeg(side) {
    const hip = new THREE.Group();
    hip.name = 'avatar-hip-' + (side > 0 ? 'L' : 'R');
    hip.position.set(side * 0.105, 0.92, 0);
    const thigh = new THREE.Mesh(geoThigh, M.pants);
    thigh.position.y = -0.22;
    hip.add(thigh);
    const knee = new THREE.Group();
    knee.position.y = -0.44;
    const shin = new THREE.Mesh(geoShin, M.pants);
    shin.position.y = -0.20;
    knee.add(shin);
    const shoe = new THREE.Mesh(geoShoe, M.shoe);
    shoe.position.set(0, -0.439, -0.045);   // 신발 바닥 = 로컬 y 0.000
    knee.add(shoe);
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.134, 0.022, 0.276), M.sole);
    sole.position.set(0, -0.469, -0.045);   // 밑창 바닥 = 로컬 y 0.000
    knee.add(sole);
    hip.add(knee);
    body.add(hip);
    return { hip, knee };
  }
  const legL = buildLeg(1);
  const legR = buildLeg(-1);

  // ── 절차 애니메이션 상태 ─────────────────────────────────────────────────
  const w = { idle: 1, walk: 0, run: 0, bike: 0, boat: 0 };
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
    lastT = t;

    const ph = s.phase || 0;
    lastPhase = ph;
    const sw = Math.sin(ph);
    const breath = Math.sin(t * 1.85);

    // 다리 swing — 걷기/달리기
    const legAmp = w.walk * 0.52 + w.run * 0.98;
    const pedal = s.pedal != null ? s.pedal : ph;
    const bikeL = 1.08 + Math.sin(pedal) * 0.36;
    const bikeR = 1.08 - Math.sin(pedal) * 0.36;
    const boatBase = 1.36;
    legL.hip.rotation.x = sw * legAmp + w.bike * bikeL + w.boat * (boatBase + Math.sin(t * 1.8) * 0.03);
    legR.hip.rotation.x = -sw * legAmp + w.bike * bikeR + w.boat * boatBase;
    legL.hip.rotation.z = w.boat * 0.10;
    legR.hip.rotation.z = -w.boat * 0.10;
    const kneeWalk = Math.max(0, -sw) * (0.62 * w.walk + 1.25 * w.run);
    const kneeRunBack = Math.max(0, sw) * 0.35 * w.run;
    legL.knee.rotation.x = -(kneeWalk + kneeRunBack + w.bike * (0.95 + Math.sin(pedal + 0.85) * 0.42) + w.boat * 1.28);
    legR.knee.rotation.x = -(Math.max(0, sw) * (0.62 * w.walk + 1.25 * w.run) + Math.max(0, -sw) * 0.35 * w.run + w.bike * (0.95 - Math.sin(pedal + 0.85) * 0.42) + w.boat * 1.28);

    // 팔 swing — 걷기/달리기 반대 위상 · 자전거 핸들 · 오리배 노젓기
    const armAmp = w.walk * 0.42 + w.run * 0.86;
    const idleArm = w.idle * (breath * 0.025 + 0.02);
    const rowL = Math.sin(t * 2.2) * 0.38;
    armL.shoulder.rotation.x = -sw * armAmp + idleArm + w.bike * 1.02 + w.boat * (0.62 + rowL);
    armR.shoulder.rotation.x = sw * armAmp + idleArm + w.bike * 1.02 + w.boat * (0.62 - rowL);
    armL.shoulder.rotation.z = 0.075 + w.run * 0.04 + w.boat * 0.10;
    armR.shoulder.rotation.z = -0.075 - w.run * 0.04 - w.boat * 0.10;
    const elbowBend = w.walk * 0.30 + w.run * 0.98 + w.bike * 0.26 + w.boat * 0.82 + w.idle * 0.12;
    armL.elbow.rotation.x = elbowBend;
    armR.elbow.rotation.x = elbowBend;

    // 몸통 — 호흡 · 보폭 상하 · 상체 전경(달리기·자전거)
    const bob = Math.sin(ph * 2) * (0.016 * w.walk + 0.045 * w.run);
    const sitY = w.bike * 0.115 - w.boat * 0.34;
    body.position.y = sitY + bob + w.idle * breath * 0.006;
    const lean = w.walk * 0.055 + w.run * 0.24 + w.bike * 0.42 + w.boat * 0.05;
    body.rotation.x = -lean - w.idle * breath * 0.008;
    body.rotation.z = sw * (0.028 * w.walk + 0.05 * w.run);
    body.rotation.y = -sw * 0.06 * w.run;

    // 머리
    headPivot.rotation.x = w.walk * 0.03 + w.run * 0.16 + w.bike * 0.30 + w.idle * breath * 0.012 - w.boat * 0.04;
    headPivot.rotation.y = w.idle * Math.sin(t * 0.62) * 0.14 + w.walk * Math.sin(ph * 0.5) * 0.04;

    // 접지 그림자 — 이동 중에는 살짝 커지고 진해진다
    const shScale = 1.0 + (w.walk + w.run) * 0.06 + w.bike * 0.12;
    shadow.scale.set(shScale, shScale, 1);
    M.shadow.opacity = 0.78 + (w.walk + w.run) * 0.14;

    snapCache = {
      pose: curPose, phase: +ph.toFixed(3), weights: { idle: +w.idle.toFixed(2), walk: +w.walk.toFixed(2), run: +w.run.toFixed(2), bike: +w.bike.toFixed(2), boat: +w.boat.toFixed(2) },
      legSwing: +legL.hip.rotation.x.toFixed(4), legSwingR: +legR.hip.rotation.x.toFixed(4),
      armSwing: +armL.shoulder.rotation.x.toFixed(4), armSwingR: +armR.shoulder.rotation.x.toFixed(4),
      kneeL: +legL.knee.rotation.x.toFixed(4),
      lean: +body.rotation.x.toFixed(4), bodyY: +body.position.y.toFixed(4), breath: +breath.toFixed(4),
      rootY: +group.position.y.toFixed(4), height: AVATAR_HEIGHT,
      shadowY: +shadow.position.y.toFixed(3), shadowOpacity: +M.shadow.opacity.toFixed(2),
    };
  }

  function snapshot() {
    if (snapCache) return Object.assign({}, snapCache, { rootY: +group.position.y.toFixed(4), visible: group.visible });
    return { pose: curPose, phase: 0, phaseDelta: 0, weights: { idle: 1, walk: 0, run: 0, bike: 0, boat: 0 }, rootY: +group.position.y.toFixed(4), height: AVATAR_HEIGHT, shadowY: +shadow.position.y.toFixed(3), visible: group.visible };
  }

  return {
    group, body, shadow, height: AVATAR_HEIGHT,
    update, snapshot,
    get lastPhase() { return lastPhase; },
    get lastTime() { return lastT; },
    parts: { headPivot, armL, armR, legL, legR, torso, pack },
  };
}
