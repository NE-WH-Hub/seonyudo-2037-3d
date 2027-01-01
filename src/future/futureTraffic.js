// 선유도 v2 — 5단계(2037 미래형 확장): 자율 드론 · UAM 에어택시 · 홀로그램 안내 키오스크 (Three.js 빌더)
//  · 순찰/생태/배달 드론 14기: 8자·타원 순찰, 4로터 회전, 하단 LED·탐조 빔(밤 점등).
//  · UAM 에어택시 10기: 한강 상공 지정 항로(y 45~72 m · 북수로/남수로/횡단/섬 선회) 왕복·순환 비행, 내비게이션 라이트 + 발광 궤적 리본.
//  · 홀로그램 안내 키오스크 4기: 선유교 전망대 · 시간의 정원 · 선유도 컨서버토리 · 선유도선착장 (고해상도 캔버스 UI · 부유·회전·스캔라인).
//  · setEra('2027') 이면 상위 그룹 전체를 숨긴다.

import * as THREE from 'three';

export const HOLOGRAMS = [
  { id: 'viewpoint', label: '선유교 전망대', x: -193, z: -95, y: 13.8, rotY: 0.55, accent: '#21e6ff',
    lines: ['선유교 전망대 · SEONYU BRIDGE VIEW', '한강 파노라마 360° · 일몰 명소', '현재 관측 거리 1.9 km · 시정 14 km'] },
  { id: 'timeGarden', label: '시간의 정원', x: 37.0, z: 18.0, y: 13.8, rotY: 0.25, accent: '#7dfcff',
    lines: ['시간의 정원 · GARDEN OF TIME', '2037 통합 지하 정원 y 9.20 m', '동선: 지하 직결 통로 → 연못 · 폭포'] },
  { id: 'conservatory', label: '선유도 컨서버토리', x: 198.5, z: 106.5, y: 13.8, rotY: -0.6, accent: '#8bf7c4',
    lines: ['선유도 컨서버토리 · CONSERVATORY', '열대 · 수변 식물 1,200종 보전', '중앙 수로 · 아치 유리 온실 2037'] },
  { id: 'dock', label: '선유도선착장', x: 104.5, z: -75.5, y: 0.86, rotY: -0.35, accent: '#ffb347',
    lines: ['선유도선착장 · FERRY PIER', '한강 유람선 · 수상택시 10분 간격', '2037 UAM 승강장 연계 (에어택시)'] },
];

// ── 홀로그램 UI 캔버스 (512×320 · 투명 배경 · 시안 UI) ────────────────────────────
function makeHoloTexture(def, seed) {
  const W = 512, H = 320;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  const accent = def.accent || '#21e6ff';
  g.clearRect(0, 0, W, H);
  // 패널 바탕 (반투명 유리 + 좌우 그라디언트)
  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, 'rgba(4,26,38,0.72)'); bg.addColorStop(0.55, 'rgba(6,42,60,0.62)'); bg.addColorStop(1, 'rgba(4,22,34,0.78)');
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  const glow = g.createRadialGradient(W * 0.5, H * 0.45, 20, W * 0.5, H * 0.45, W * 0.62);
  glow.addColorStop(0, 'rgba(80,220,255,0.22)'); glow.addColorStop(1, 'rgba(80,220,255,0)');
  g.fillStyle = glow; g.fillRect(0, 0, W, H);
  // 그리드
  g.strokeStyle = 'rgba(120,235,255,0.13)'; g.lineWidth = 1;
  for (let x = 24; x < W; x += 32) { g.beginPath(); g.moveTo(x, 12); g.lineTo(x, H - 12); g.stroke(); }
  for (let y = 24; y < H; y += 32) { g.beginPath(); g.moveTo(12, y); g.lineTo(W - 12, y); g.stroke(); }
  // 외곽 프레임 + 모서리 브래킷
  g.strokeStyle = accent; g.globalAlpha = 0.85; g.lineWidth = 2.5;
  g.strokeRect(10, 10, W - 20, H - 20);
  g.lineWidth = 5;
  for (const [cx, cy, sx, sy] of [[10, 10, 1, 1], [W - 10, 10, -1, 1], [10, H - 10, 1, -1], [W - 10, H - 10, -1, -1]]) {
    g.beginPath(); g.moveTo(cx + sx * 34, cy); g.lineTo(cx, cy); g.lineTo(cx, cy + sy * 34); g.stroke();
  }
  g.globalAlpha = 1;
  // 헤더
  g.fillStyle = accent; g.fillRect(28, 30, 6, 34);
  g.fillStyle = '#eaffff'; g.font = '700 29px "Noto Sans KR", "Malgun Gothic", sans-serif'; g.textBaseline = 'middle';
  g.fillText(def.label, 44, 47);
  g.fillStyle = accent; g.font = '600 13px "Noto Sans KR", sans-serif';
  g.fillText('SEOUL · SEONYUDO 2037 · HOLO GUIDE', 44, 76);
  // 구분선
  g.strokeStyle = accent; g.globalAlpha = 0.55; g.lineWidth = 1.5; g.beginPath(); g.moveTo(28, 92); g.lineTo(W - 28, 92); g.stroke(); g.globalAlpha = 1;
  // 본문 정보줄
  g.font = '500 17px "Noto Sans KR", sans-serif'; g.fillStyle = '#c9f6ff';
  def.lines.forEach((ln, i) => { g.fillStyle = accent; g.fillText('▸', 30, 118 + i * 30); g.fillStyle = '#d8fbff'; g.fillText(ln, 50, 118 + i * 30); });
  // 미니 바 그래프 (하단 왼쪽) — 결정론 막대
  let s = seed * 7919 + 13;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  for (let k = 0; k < 14; k++) {
    const bh = 12 + rnd() * 46;
    g.fillStyle = k % 4 === 0 ? accent : 'rgba(125,252,255,0.45)';
    g.fillRect(34 + k * 13, 288 - bh, 8, bh);
  }
  // 미니 레이더 (하단 오른쪽)
  const rx = 436, ry = 232, rr = 52;
  g.strokeStyle = accent; g.globalAlpha = 0.75; g.lineWidth = 1.6;
  g.beginPath(); g.arc(rx, ry, rr, 0, Math.PI * 2); g.stroke();
  g.beginPath(); g.arc(rx, ry, rr * 0.62, 0, Math.PI * 2); g.stroke();
  g.globalAlpha = 0.5; g.beginPath(); g.moveTo(rx - rr, ry); g.lineTo(rx + rr, ry); g.moveTo(rx, ry - rr); g.lineTo(rx, ry + rr); g.stroke();
  g.globalAlpha = 0.9; g.fillStyle = accent;
  for (let k = 0; k < 5; k++) { const a = rnd() * 6.283, d = rnd() * rr * 0.82; g.beginPath(); g.arc(rx + Math.cos(a) * d, ry + Math.sin(a) * d, 2.6, 0, 6.283); g.fill(); }
  g.globalAlpha = 0.9; g.strokeStyle = accent; g.lineWidth = 2.5; g.beginPath(); g.moveTo(rx, ry); g.arc(rx, ry, rr * 0.9, -0.6, -0.25); g.stroke();
  g.globalAlpha = 1;
  // 스캔라인
  g.fillStyle = 'rgba(0,0,0,0.16)';
  for (let y = 12; y < H - 12; y += 4) g.fillRect(11, y, W - 22, 1.4);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

// 홀로그램 받침대 기하(합성) — 원형 2단 석재 + 발광 링 소켓
function makeKioskBaseGroup(M, accent) {
  const g = new THREE.Group();
  const stone = (M && M.graniteDark) || new THREE.MeshStandardMaterial({ color: '#5b626b', roughness: 0.8 });
  const steel = (M && M.steelDark) || new THREE.MeshStandardMaterial({ color: '#39424c', roughness: 0.5, metalness: 0.6 });
  const b1 = new THREE.Mesh(new THREE.CylinderGeometry(0.86, 1.02, 0.16, 20), stone); b1.position.y = 0.08; g.add(b1);
  const b2 = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.68, 0.26, 20), steel); b2.position.y = 0.29; g.add(b2);
  const b3 = new THREE.Mesh(new THREE.CylinderGeometry(0.40, 0.40, 1.34, 18, 1, true), steel); b3.position.y = 1.08; g.add(b3);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.50, 0.44, 0.14, 20), stone); cap.position.y = 1.82; g.add(cap);
  const em = new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.50, 0.03, 8, 28), em); ring.rotation.x = Math.PI / 2; ring.position.y = 1.76; g.add(ring);
  g.userData.emissive = em;
  return g;
}

// 경로 표본 · 호길이 표
function buildRoute(pts, closed) {
  const P = pts.map((p) => new THREE.Vector3(p[0], p[1], p[2]));
  if (closed) P.push(P[0].clone());
  const cum = [0];
  for (let i = 1; i < P.length; i++) cum.push(cum[i - 1] + P[i].distanceTo(P[i - 1]));
  return { P, cum, len: cum[cum.length - 1], closed: !!closed };
}
const _v = new THREE.Vector3(), _v2 = new THREE.Vector3();
function routeAt(R, s, out) {
  const L = R.len;
  if (R.closed) { s = ((s % L) + L) % L; }
  else { const m = ((s % (2 * L)) + 2 * L) % (2 * L); s = m <= L ? m : 2 * L - m; }
  let lo = 0, hi = R.cum.length - 1;
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (R.cum[mid] <= s) lo = mid; else hi = mid; }
  const t = (s - R.cum[lo]) / Math.max(1e-6, R.cum[hi] - R.cum[lo]);
  out.copy(R.P[lo]).lerp(R.P[hi], t);
  return t;
}
function routeTangent(R, s, out) {
  routeAt(R, s, _v);
  routeAt(R, s + 2.5, _v2);
  out.copy(_v2).sub(_v);
  if (out.lengthSq() < 1e-6) out.set(0, 0, 1);
  out.normalize();
  return out;
}

// 부드러운 원형 발광 점 스프라이트
function makeDotTex() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 64;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 1, 32, 32, 31);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.85)');
  gr.addColorStop(0.72, 'rgba(255,255,255,0.2)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function buildFutureTraffic(scene, camera, M) {
  const dotTex = makeDotTex();
  const group = new THREE.Group();
  group.name = 'future-traffic-2037';

  // ════════════════════════════════════════════════════════════════════════════
  //  1) 드론 14기 — 순찰 · 생태 · 배달
  // ════════════════════════════════════════════════════════════════════════════
  const DRONE_DEFS = [
    { type: 'patrol', kind: 'fig8', cx: -120, cz: -40, rx: 70, rz: 42, y: 30, speed: 0.19, phase: 0.0 },
    { type: 'patrol', kind: 'ellipse', cx: 40, cz: 10, rx: 85, rz: 58, y: 34, speed: 0.15, phase: 1.2 },
    { type: 'eco', kind: 'fig8', cx: 130, cz: -60, rx: 62, rz: 46, y: 27, speed: 0.21, phase: 2.1 },
    { type: 'eco', kind: 'ellipse', cx: -170, cz: 50, rx: 58, rz: 40, y: 26, speed: 0.18, phase: 0.7 },
    { type: 'delivery', kind: 'fig8', cx: 42, cz: 8, rx: 9, rz: 6, y: 25.0, speed: 0.42, phase: 0.35 },   // 시간의 정원 광장 저공 배달 순찰(홀로그램 키오스크 곁)
    { type: 'delivery', kind: 'ellipse', cx: 90, cz: 110, rx: 62, rz: 48, y: 32, speed: 0.20, phase: 4.2 },
    { type: 'patrol', kind: 'fig8', cx: 20, cz: -100, rx: 80, rz: 40, y: 36, speed: 0.17, phase: 5.1 },
    { type: 'eco', kind: 'ellipse', cx: -70, cz: -10, rx: 46, rz: 34, y: 23, speed: 0.25, phase: 1.8 },
    { type: 'patrol', kind: 'fig8', cx: 200, cz: 30, rx: 70, rz: 52, y: 35, speed: 0.16, phase: 2.6 },
    { type: 'delivery', kind: 'ellipse', cx: -210, cz: -30, rx: 55, rz: 44, y: 29, speed: 0.22, phase: 0.4 },
    { type: 'eco', kind: 'fig8', cx: 60, cz: 60, rx: 54, rz: 36, y: 25, speed: 0.23, phase: 3.7 },
    { type: 'patrol', kind: 'ellipse', cx: -20, cz: 30, rx: 100, rz: 66, y: 38, speed: 0.13, phase: 5.6 },
    { type: 'delivery', kind: 'fig8', cx: 150, cz: 130, rx: 58, rz: 42, y: 31, speed: 0.21, phase: 1.1 },
    { type: 'eco', kind: 'ellipse', cx: -130, cz: -120, rx: 60, rz: 38, y: 24, speed: 0.20, phase: 4.9 },
  ];
  const ND = DRONE_DEFS.length;
  const droneBodyMat = new THREE.MeshStandardMaterial({ color: '#d8dee6', roughness: 0.35, metalness: 0.45, emissive: new THREE.Color('#213447'), emissiveIntensity: 0.2 });
  droneBodyMat.name = 'drone-body';
  const droneAccentMat = new THREE.MeshStandardMaterial({ color: '#2b3440', roughness: 0.4, metalness: 0.6 });
  droneAccentMat.name = 'drone-rotor';
  const droneBody = new THREE.InstancedMesh(new THREE.BoxGeometry(0.95, 0.26, 0.95), droneBodyMat, ND);
  const droneArm = new THREE.InstancedMesh(new THREE.BoxGeometry(1.45, 0.08, 0.12), droneAccentMat, ND * 2);
  const rotorGeo = new THREE.CylinderGeometry(0.30, 0.30, 0.035, 10);
  const droneRotor = new THREE.InstancedMesh(rotorGeo, new THREE.MeshStandardMaterial({ color: '#aeb9c6', roughness: 0.3, metalness: 0.6, transparent: true, opacity: 0.85 }), ND * 4);
  const beamGeo = new THREE.ConeGeometry(1.25, 8.0, 14, 1, true); beamGeo.translate(0, -4.0, 0);
  const beamMat = new THREE.MeshBasicMaterial({ color: '#5fdcff', transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
  beamMat.name = 'drone-search-beam';
  const droneBeam = new THREE.InstancedMesh(beamGeo, beamMat, ND);
  // 드론 LED (전면 시안 · 후면 마젠타) — Points 1개
  const dLedPos = new Float32Array(ND * 2 * 3), dLedCol = new Float32Array(ND * 2 * 3);
  // 배달 드론 화물 상자
  const cargoIdx = [];
  DRONE_DEFS.forEach((d, i) => { if (d.type === 'delivery') cargoIdx.push(i); });
  const droneCargo = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, 0.36, 0.44), new THREE.MeshStandardMaterial({ color: '#ffb347', roughness: 0.5, metalness: 0.2 }), cargoIdx.length);
  [droneBody, droneArm, droneRotor, droneBeam, droneCargo].forEach((m) => { m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); });
  droneBody.name = 'drones-body'; droneArm.name = 'drones-arms'; droneRotor.name = 'drones-rotors'; droneBeam.name = 'drones-beams'; droneCargo.name = 'drones-cargo';
  const dLedGeo = new THREE.BufferGeometry();
  dLedGeo.setAttribute('position', new THREE.BufferAttribute(dLedPos, 3));
  dLedGeo.setAttribute('color', new THREE.BufferAttribute(dLedCol, 3));
  const dLedMat = new THREE.PointsMaterial({ size: 3.4, map: dotTex, alphaTest: 0.01, sizeAttenuation: true, vertexColors: true, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false });
  dLedMat.name = 'drone-leds';
  const droneLeds = new THREE.Points(dLedGeo, dLedMat); droneLeds.frustumCulled = false; droneLeds.name = 'drones-led-points';
  group.add(droneBody, droneArm, droneRotor, droneBeam, droneCargo, droneLeds);

  const droneState = [];
  function dronePos(d, t, out) {
    const a = t * d.speed + d.phase;
    if (d.kind === 'fig8') {
      out.set(d.cx + d.rx * Math.sin(a), d.y + Math.sin(a * 2.0) * 1.6, d.cz + d.rz * Math.sin(a * 2) * 0.5);
    } else {
      out.set(d.cx + d.rx * Math.cos(a), d.y + Math.sin(a * 1.5) * 1.4, d.cz + d.rz * Math.sin(a));
    }
    return out;
  }
  function updateDrones(t, dt) {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(1, 1, 1), e = new THREE.Euler();
    const p = new THREE.Vector3(), pNext = new THREE.Vector3();
    for (let i = 0; i < ND; i++) {
      const d = DRONE_DEFS[i];
      dronePos(d, t, p); dronePos(d, t + 0.08, pNext);
      const yaw = Math.atan2(pNext.x - p.x, pNext.z - p.z);
      // 이동 방향으로 기울임
      const tilt = d.kind === 'fig8' ? 0.14 : 0.06;
      e.set(tilt * Math.sin(t * 1.3 + i), yaw, tilt * 0.6 * Math.cos(t * 1.1 + i), 'YXZ');
      q.setFromEuler(e);
      m.compose(p, q, s); droneBody.setMatrixAt(i, m);
      // 팔 2개 · 로터 4개
      for (let k = 0; k < 2; k++) {
        const armE = new THREE.Euler(0, yaw + k * Math.PI / 2, 0);
        const aq = new THREE.Quaternion().setFromEuler(armE);
        m.compose(p, aq, s); droneArm.setMatrixAt(i * 2 + k, m);
      }
      for (let k = 0; k < 4; k++) {
        const ang = yaw + Math.PI / 4 + k * Math.PI / 2;
        const ox = Math.sin(ang) * 0.72, oz = Math.cos(ang) * 0.72;
        const rp = new THREE.Vector3(p.x + ox, p.y + 0.16, p.z + oz);
        const spin = new THREE.Euler(0, t * (34 + i * 3.1) + k * 1.7, 0);
        const rq = new THREE.Quaternion().setFromEuler(spin);
        m.compose(rp, rq, s); droneRotor.setMatrixAt(i * 4 + k, m);
      }
      // 탐조 빔 (아래로)
      const bE = new THREE.Euler(Math.PI, yaw, 0, 'YXZ'); // 콘 끝이 아래로 향하도록
      const bq = new THREE.Quaternion().setFromEuler(bE);
      const bp = new THREE.Vector3(p.x, p.y - 0.2, p.z);
      m.compose(bp, bq, s); droneBeam.setMatrixAt(i, m);
      // LED 좌표 (전면 / 후면)
      dLedPos[(i * 2) * 3] = p.x + Math.sin(yaw) * 0.5; dLedPos[(i * 2) * 3 + 1] = p.y + 0.08; dLedPos[(i * 2) * 3 + 2] = p.z + Math.cos(yaw) * 0.5;
      dLedPos[(i * 2 + 1) * 3] = p.x - Math.sin(yaw) * 0.5; dLedPos[(i * 2 + 1) * 3 + 1] = p.y + 0.08; dLedPos[(i * 2 + 1) * 3 + 2] = p.z - Math.cos(yaw) * 0.5;
      const cFront = i % 3 === 0 ? [1.0, 0.72, 0.25] : [0.35, 0.92, 1.0];
      const cRear = [1.0, 0.28, 0.72];
      dLedCol.set(cFront, (i * 2) * 3); dLedCol.set(cRear, (i * 2 + 1) * 3);
      if (i === 0) { droneState[0] = [p.x, p.y, p.z]; }
      droneState[i] = [p.x, p.y, p.z, yaw];
    }
    droneBody.instanceMatrix.needsUpdate = true; droneArm.instanceMatrix.needsUpdate = true;
    droneRotor.instanceMatrix.needsUpdate = true; droneBeam.instanceMatrix.needsUpdate = true;
    dLedGeo.attributes.position.needsUpdate = true; dLedGeo.attributes.color.needsUpdate = true;
  }
  // 배달 드론 화물 상자 위치(매 프레임 드론 행렬에서 유도)
  function updateCargo() {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(1, 1, 1);
    cargoIdx.forEach((di, k) => {
      const st = droneState[di];
      if (!st) return;
      q.setFromEuler(new THREE.Euler(0, st[3], 0));
      p.set(st[0], st[1] - 0.34, st[2]);
      m.compose(p, q, s); droneCargo.setMatrixAt(k, m);
    });
    droneCargo.instanceMatrix.needsUpdate = true;
  }

  // ════════════════════════════════════════════════════════════════════════════
  //  2) UAM 에어택시 10기 — 한강 상공 항로 (y 45~72 m)
  // ════════════════════════════════════════════════════════════════════════════
  const ROUTES = [
    buildRoute([[-860, 64, -280], [-420, 66, -330], [-60, 68, -380], [320, 70, -440], [700, 68, -520], [1040, 64, -640]], false),   // 북수로 종단
    buildRoute([[-800, 52, 320], [-380, 50, 336], [0, 52, 330], [360, 56, 368], [720, 58, 452], [1040, 56, 620]], false),             // 남수로 종단
    buildRoute([[-160, 72, -500], [-60, 74, -270], [50, 72, -50], [150, 68, 150], [170, 64, 430]], false),                            // 한강 횡단
    buildRoute((() => { const out = []; for (let k = 0; k < 28; k++) { const a = (k / 28) * Math.PI * 2; out.push([-20 + Math.cos(a) * 430, 46 + Math.sin(a * 2) * 3, -20 + Math.sin(a) * 380]); } return out; })(), true), // 섬 선회
  ];
  const TAXI_DEFS = [
    { r: 0, s0: 120, speed: 34, color: '#e8f6ff' }, { r: 0, s0: 700, speed: 30, color: '#8ff3ff' }, { r: 0, s0: 1420, speed: 38, color: '#ffffff' },
    { r: 1, s0: 80, speed: 32, color: '#ffe9c8' }, { r: 1, s0: 620, speed: 36, color: '#e8f6ff' }, { r: 1, s0: 1300, speed: 28, color: '#8ff3ff' },
    { r: 2, s0: 180, speed: 30, color: '#ffd0ee' }, { r: 2, s0: 760, speed: 33, color: '#e8f6ff' },
    { r: 3, s0: 0, speed: 26, color: '#e8f6ff' }, { r: 3, s0: 1300, speed: 29, color: '#8ff3ff' },
  ];
  const NT = TAXI_DEFS.length;
  const taxiFuseGeo = new THREE.CylinderGeometry(0.42, 0.30, 3.5, 10); taxiFuseGeo.rotateX(Math.PI / 2);
  const taxiMat = new THREE.MeshStandardMaterial({ color: '#eef4fa', roughness: 0.28, metalness: 0.5, emissive: new THREE.Color('#2b6f8a'), emissiveIntensity: 0.25 });
  taxiMat.name = 'uam-fuselage';
  const taxiFuse = new THREE.InstancedMesh(taxiFuseGeo, taxiMat, NT);
  const taxiWing = new THREE.InstancedMesh(new THREE.BoxGeometry(5.0, 0.10, 0.86).translate(0, 0, -0.15), new THREE.MeshStandardMaterial({ color: '#cfd9e4', roughness: 0.3, metalness: 0.55 }), NT);
  const taxiCanopy = new THREE.InstancedMesh(new THREE.SphereGeometry(0.40, 10, 8).scale(0.86, 0.72, 1.55), new THREE.MeshStandardMaterial({ color: '#0c2a3a', roughness: 0.08, metalness: 0.2, emissive: new THREE.Color('#2ad4ff'), emissiveIntensity: 0.5 }), NT);
  const taxiTail = new THREE.InstancedMesh(new THREE.BoxGeometry(0.12, 0.85, 0.72), taxiMat, NT);
  taxiFuse.name = 'uam-fuselages'; taxiWing.name = 'uam-wings'; taxiCanopy.name = 'uam-canopies'; taxiTail.name = 'uam-tails';
  [taxiFuse, taxiWing, taxiCanopy, taxiTail].forEach((m) => { m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); });
  group.add(taxiFuse, taxiWing, taxiCanopy, taxiTail);
  // 내비게이션 라이트: 기당 4개 (좌 red · 우 green · 꼬리 white · 상단 cyan)
  const tLedPos = new Float32Array(NT * 4 * 3), tLedCol = new Float32Array(NT * 4 * 3);
  for (let i = 0; i < NT; i++) {
    tLedCol.set([1.0, 0.18, 0.22], (i * 4) * 3); tLedCol.set([0.2, 1.0, 0.4], (i * 4 + 1) * 3);
    tLedCol.set([1.0, 0.96, 0.82], (i * 4 + 2) * 3); tLedCol.set([0.3, 0.9, 1.0], (i * 4 + 3) * 3);
  }
  const tLedGeo = new THREE.BufferGeometry();
  tLedGeo.setAttribute('position', new THREE.BufferAttribute(tLedPos, 3));
  tLedGeo.setAttribute('color', new THREE.BufferAttribute(tLedCol, 3));
  const tLedMat = new THREE.PointsMaterial({ size: 6.0, map: dotTex, alphaTest: 0.01, sizeAttenuation: true, vertexColors: true, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false });
  tLedMat.name = 'uam-nav-lights';
  const taxiLeds = new THREE.Points(tLedGeo, tLedMat); taxiLeds.frustumCulled = false; taxiLeds.name = 'uam-nav-light-points';
  group.add(taxiLeds);
  // 발광 궤적 리본 (LineSegments 1개 · 기당 20점 히스토리)
  const TRAIL = 20;
  const trailPos = new Float32Array(NT * (TRAIL - 1) * 2 * 3);
  const trailCol = new Float32Array(NT * (TRAIL - 1) * 2 * 3);
  const trailGeo = new THREE.BufferGeometry();
  trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPos, 3));
  trailGeo.setAttribute('color', new THREE.BufferAttribute(trailCol, 3));
  const trailMat = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  trailMat.name = 'uam-trails';
  const trails = new THREE.LineSegments(trailGeo, trailMat); trails.frustumCulled = false; trails.name = 'uam-trail-lines';
  group.add(trails);
  const trailHist = [];
  for (let i = 0; i < NT; i++) trailHist.push([]);
  const taxiState = new Array(NT).fill(null);
  const _tp = new THREE.Vector3(), _tt = new THREE.Vector3();

  function updateTaxis(t, dt) {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(1, 1, 1), e = new THREE.Euler(0, 0, 0, 'YXZ');
    for (let i = 0; i < NT; i++) {
      const d = TAXI_DEFS[i], R = ROUTES[d.r];
      const sDist = d.s0 + t * d.speed;
      routeAt(R, sDist, _tp);
      routeTangent(R, sDist, _tt);
      const yaw = Math.atan2(_tt.x, _tt.z);
      const pitch = Math.asin(Math.max(-0.5, Math.min(0.5, _tt.y)));
      // 선회 기울임(좌우)
      const tn = routeTangent(R, sDist + 6, new THREE.Vector3());
      const yaw2 = Math.atan2(tn.x, tn.z);
      let dy = yaw2 - yaw; while (dy > Math.PI) dy -= Math.PI * 2; while (dy < -Math.PI) dy += Math.PI * 2;
      const roll = Math.max(-0.35, Math.min(0.35, -dy * 4.0));
      const bob = Math.sin(t * 1.4 + i * 1.3) * 0.35;
      _tp.y += bob;
      e.set(-pitch, yaw, roll, 'YXZ'); q.setFromEuler(e);
      m.compose(_tp, q, s);
      taxiFuse.setMatrixAt(i, m); taxiWing.setMatrixAt(i, m); taxiCanopy.setMatrixAt(i, m); taxiTail.setMatrixAt(i, m);
      // 내비게이션 라이트
      const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
      const fwd = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
      const base = i * 4 * 3;
      tLedPos.set([_tp.x - right.x * 2.5, _tp.y - 0.05, _tp.z - right.z * 2.5], base);
      tLedPos.set([_tp.x + right.x * 2.5, _tp.y - 0.05, _tp.z + right.z * 2.5], base + 3);
      tLedPos.set([_tp.x - fwd.x * 1.85, _tp.y + 0.02, _tp.z - fwd.z * 1.85], base + 6);
      tLedPos.set([_tp.x, _tp.y + 0.42, _tp.z], base + 9);
      taxiState[i] = [_tp.x, _tp.y, _tp.z, yaw];
      // 궤적 히스토리
      const h = trailHist[i];
      if (!h.length) { for (let k = 0; k < TRAIL; k++) h.push([_tp.x, _tp.y, _tp.z]); }
      h.shift(); h.push([_tp.x, _tp.y, _tp.z]);
      const cc = new THREE.Color(d.color);
      let o = i * (TRAIL - 1) * 2 * 3;
      for (let k = 0; k < TRAIL - 1; k++) {
        const a = h[k], b = h[k + 1];
        trailPos[o] = a[0]; trailPos[o + 1] = a[1]; trailPos[o + 2] = a[2];
        trailPos[o + 3] = b[0]; trailPos[o + 4] = b[1]; trailPos[o + 5] = b[2];
        const f0 = (k / (TRAIL - 1)) * 0.85, f1 = ((k + 1) / (TRAIL - 1)) * 0.85;
        trailCol[o] = cc.r * f0; trailCol[o + 1] = cc.g * f0; trailCol[o + 2] = cc.b * f0;
        trailCol[o + 3] = cc.r * f1; trailCol[o + 4] = cc.g * f1; trailCol[o + 5] = cc.b * f1;
        o += 6;
      }
    }
    [taxiFuse, taxiWing, taxiCanopy, taxiTail].forEach((mm) => { mm.instanceMatrix.needsUpdate = true; });
    tLedGeo.attributes.position.needsUpdate = true;
    trailGeo.attributes.position.needsUpdate = true; trailGeo.attributes.color.needsUpdate = true;
  }

  // ════════════════════════════════════════════════════════════════════════════
  //  3) 홀로그램 안내 키오스크 4기
  // ════════════════════════════════════════════════════════════════════════════
  const holoGroup = new THREE.Group(); holoGroup.name = 'future-holograms-2037';
  const holoItems = [];
  HOLOGRAMS.forEach((def, i) => {
    const g = new THREE.Group(); g.position.set(def.x, def.y, def.z); g.rotation.y = def.rotY;
    const base = makeKioskBaseGroup(M, def.accent);
    g.add(base);
    const tex = makeHoloTexture(def, i + 1);
    const paneMat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.94, side: THREE.DoubleSide, depthWrite: false, fog: false, toneMapped: false });
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 2.63), paneMat);
    pane.position.y = 3.42; pane.name = 'holo-pane-' + def.id;
    pane.renderOrder = 5;
    g.add(pane);
    // 회전 링 (기둥 위 · 발광)
    const ringMatH = new THREE.MeshBasicMaterial({ color: def.accent, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    const ringGeo = new THREE.TorusGeometry(0.86, 0.028, 6, 32);
    const ringA = new THREE.Mesh(ringGeo, ringMatH); ringA.position.y = 2.02; ringA.rotation.x = Math.PI / 2; g.add(ringA);
    const ringB = new THREE.Mesh(ringGeo, ringMatH); ringB.position.y = 2.02; ringB.rotation.set(Math.PI / 2, 0.4, 0); g.add(ringB);
    // 반사판(수직 빛기둥)
    const beamMatH = new THREE.MeshBasicMaterial({ color: def.accent, transparent: true, opacity: 0.10, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.55, 1.6, 16, 1, true), beamMatH); beam.position.y = 2.75; g.add(beam);
    // 바닥 광원 점
    holoGroup.add(g);
    holoItems.push({ def, group: g, pane, paneMat, tex, ringA, ringB, ringMatH, beamMatH, baseEm: base.userData.emissive, paneY: 3.42 });
  });
  group.add(holoGroup);
  // 키오스크 표시등 (Points 1개)
  const hLedPos = new Float32Array(HOLOGRAMS.length * 3), hLedCol = new Float32Array(HOLOGRAMS.length * 3);
  HOLOGRAMS.forEach((def, i) => {
    hLedPos.set([def.x, def.y + 3.42, def.z], i * 3);
    const cc = new THREE.Color(def.accent); hLedCol.set([cc.r, cc.g, cc.b], i * 3);
  });
  const hLedGeo = new THREE.BufferGeometry(); hLedGeo.setAttribute('position', new THREE.BufferAttribute(hLedPos, 3)); hLedGeo.setAttribute('color', new THREE.BufferAttribute(hLedCol, 3));
  const hLedMat = new THREE.PointsMaterial({ size: 11, map: dotTex, alphaTest: 0.01, sizeAttenuation: true, vertexColors: true, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false });
  const holoGlow = new THREE.Points(hLedGeo, hLedMat); holoGlow.name = 'holo-glow-points'; holoGlow.frustumCulled = false; group.add(holoGlow);

  // ── 시간 반영 ─────────────────────────────────────────────────────────────
  let nightCur = 0;
  let prevT = 0;
  function setNight(n) {
    nightCur = Math.max(0, Math.min(1, n));
    beamMat.opacity = 0.24 * nightCur;
    droneBeam.visible = nightCur > 0.03;
    dLedMat.opacity = 0.55 + 0.45 * nightCur;
    tLedMat.opacity = 0.6 + 0.4 * nightCur;
    trailMat.opacity = 0.16 + 0.46 * nightCur;
    droneBodyMat.emissiveIntensity = 0.10 + 0.45 * nightCur;
    taxiMat.emissiveIntensity = 0.15 + 0.55 * nightCur;
    hLedMat.opacity = 0.35 + 0.55 * nightCur;
  }
  function update(t, dt, night) {
    setNight(night);
    updateDrones(t, dt);
    updateCargo();
    updateTaxis(t, dt);
    for (let i = 0; i < holoItems.length; i++) {
      const h = holoItems[i];
      // 실시간 미세 부유 · 좌우 스캔 회전 · 스캔라인 스크롤 · 링 회전
      const bob = Math.sin(t * 1.3 + i * 1.7) * 0.07;
      h.pane.position.y = h.paneY + bob;
      h.pane.rotation.y = Math.sin(t * 0.45 + i * 0.9) * 0.12;
      h.tex.offset.y = (t * 0.09 + i * 0.2) % 1;
      h.ringA.rotation.z = t * 0.9 + i;
      h.ringB.rotation.z = -t * 1.25 + i * 2;
      const fl = 0.86 + 0.14 * Math.sin(t * 7.3 + i * 2.1) * Math.sin(t * 2.1 + i);
      h.paneMat.opacity = 0.80 + 0.14 * fl;
      h.ringMatH.opacity = (0.55 + 0.4 * nightCur) * fl;
      h.beamMatH.opacity = 0.08 + 0.10 * nightCur;
      h.baseEm.opacity = 0.55 + 0.45 * fl;
    }
    prevT = t;
  }
  update(0, 0.016, 0);

  function snapshot() {
    return {
      drones: ND, droneTypes: { patrol: DRONE_DEFS.filter((d) => d.type === 'patrol').length, eco: DRONE_DEFS.filter((d) => d.type === 'eco').length, delivery: DRONE_DEFS.filter((d) => d.type === 'delivery').length },
      dronePositions: droneState.map((d) => [+d[0].toFixed(2), +d[1].toFixed(2), +d[2].toFixed(2)]),
      uam: NT, uamRoutes: ROUTES.length,
      uamPositions: taxiState.map((d) => d ? [+d[0].toFixed(2), +d[1].toFixed(2), +d[2].toFixed(2)] : null),
      uamAltMin: +Math.min(...taxiState.map((d) => d[1] - 0)).toFixed(1), uamAltMax: +Math.max(...taxiState.map((d) => d[1])).toFixed(1),
      holograms: HOLOGRAMS.map((h) => ({ id: h.id, label: h.label, x: h.x, z: h.z, y: h.y })),
      holoBounce: +holoItems[0].pane.position.y.toFixed(3),
      night: +nightCur.toFixed(3), beamOpacity: +beamMat.opacity.toFixed(3),
    };
  }
  return { group, update, setNight, snapshot, drones: DRONE_DEFS, taxis: TAXI_DEFS };
}
