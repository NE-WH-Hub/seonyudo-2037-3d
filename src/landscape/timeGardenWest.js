// 선유도 v2 — 5.1단계: 「시간의 정원 서측 직각 격자 지하 정원(timeGardenWest)」 Three.js 빌더
//  · 형상·배치는 timeGardenWestLayout.js 가 단일 계산(uv = 시간의 정원 로컬 축). 여기서는 makeRoot(시간의 정원 중심·회전) 로컬 프레임에서 메시·인스턴싱만 전개한다.
//  · 구성: 따뜻한 황토·마사토 바닥(9.20 전 구역) + 화강암 판석 보행 동선 + 흰자갈 길 + 화단(연석 0.30 m)
//          · 노출 콘크리트 옹벽(9.20→13.84 · 물때 띠 · 화강암 코핑) + 지상 추락방지 난간 · 직각 격벽 7면(→13.62 · 개구부 20곳 + 화강암 문틀)
//          · 시간의 정원 육교 가로줄(u=+6.2)을 연장한 직선 목재 육교(13.90 · 격벽 위) + 크로스 데크(v=−51) + **중앙 계단**(28단 · 폭 3.0 · 중간 랜딩 · 스텝 LED)
//          · 서측 하강 계단(30단 · 서측 날개 외벽 정렬 슬롯) · timeRing 아래 포털(천장 슬래브·상인방)
//          · 수경·폭포 중정: 직각 3단 캐스케이드(13.80→9.20) · L자 반영 연못(114.8 m²) · 디딤돌 11 · 최소 목교 · 수련/부들 · 남단 벽천 수조
//          · 대나무길 중정(44클러스터 · 약 156대) · 이끼·고사리 중정 · 사계절 초화·허브 중정(16화단) · 계절 들꽃 계단 정원(9화단)
//          · 전통 석등 10기 · 평상 2 · 벤치 8 · 야간 볼라드 10 · 벽면 간접등 32 · 담쟁이 덩굴 카드
//  · 시즌·야간 연동: userData.seasonRole ('bambooCulm' | 'bambooLeaf' | 'pondWater' | 'tgwFloor' | 'waterfallTint' | 'tgwBloomA/B/C') · userData.nightGlow

import * as THREE from 'three';
import { addBox, addCyl, addBeam, mergeStatic, makeRoot } from '../buildings/buildKit.js';
import { TG_SHAPE, tgWorld } from '../terrain/timeGardenShape.js';

// ── 대나무 잎 카드 텍스처 (256×256 알파 컷아웃 · 계절 팔레트로 같은 캔버스 재도색) ─────────────
function makeBambooLeafTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  function draw(pal) {
    ctx.clearRect(0, 0, 256, 256);
    let s = 90210;
    const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
    for (let b = 0; b < 4; b++) {
      const bx = 30 + b * 58 + rnd() * 14;
      const ang = (rnd() - 0.5) * 0.7;
      const len = 150 + rnd() * 60;
      ctx.strokeStyle = `hsl(${pal.branchH}, ${pal.branchS}%, ${pal.branchL}%)`;
      ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(bx, 250); ctx.lineTo(bx + Math.sin(ang) * len, 250 - Math.cos(ang) * len); ctx.stroke();
      for (let k = 0; k < 15; k++) {
        const t = 0.16 + 0.82 * (k / 14);
        const px = bx + Math.sin(ang) * len * t, py = 250 - Math.cos(ang) * len * t;
        const side = k % 2 ? 1 : -1;
        const la = ang + side * (0.65 + rnd() * 0.45);
        const ll = 44 + rnd() * 30;
        const hue = pal.hue0 + rnd() * pal.hueSpan;
        const sat = pal.sat0 + rnd() * pal.satSpan;
        const lit = pal.lit0 + rnd() * pal.litSpan;
        ctx.save(); ctx.translate(px, py); ctx.rotate(la);
        ctx.fillStyle = `hsl(${hue.toFixed(0)}, ${sat.toFixed(0)}%, ${lit.toFixed(0)}%)`;
        ctx.beginPath(); ctx.ellipse(ll * 0.45, 0, ll * 0.52, ll * 0.115, 0, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  draw({ hue0: 82, hueSpan: 36, sat0: 42, satSpan: 22, lit0: 32, litSpan: 22, branchH: 70, branchS: 32, branchL: 28 });
  tex.userData.seasonCanvas = { draw: (pal) => { draw(pal); tex.needsUpdate = true; } };
  tex.needsUpdate = true;
  return tex;
}

// ── 담쟁이 덩굴 카드 텍스처 (256×384 알파 컷아웃 · 계절 팔레트 재도색 — 덩굴원과 같은 기법) ────────
function makeIvyTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 384;
  const g = c.getContext('2d');
  function h32(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function draw(Q) {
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
      const hue = Q.hue0 + rnd() * Q.hueSpan, sat = Q.sat0 + rnd() * Q.satSpan, lit = Q.lit0 + rnd() * Q.litSpan;
      g.fillStyle = `hsl(${hue.toFixed(0)}, ${sat.toFixed(0)}%, ${lit.toFixed(0)}%)`;
      g.beginPath(); g.ellipse(cx, cy, rx, ry, rot, 0, Math.PI * 2); g.fill();
      g.strokeStyle = `hsla(${(hue + 12).toFixed(0)}, 30%, ${(lit + 14).toFixed(0)}%, 0.55)`;
      g.lineWidth = 1;
      g.beginPath(); g.moveTo(cx - Math.cos(rot) * rx * 0.8, cy - Math.sin(rot) * rx * 0.8); g.lineTo(cx + Math.cos(rot) * rx * 0.8, cy + Math.sin(rot) * ry * 0.0 + ry * 0.0); g.stroke();
    }
  }
  draw({ hue0: 88, hueSpan: 44, sat0: 30, satSpan: 20, lit0: 20, litSpan: 20, strokeH: 80, strokeS: 28, strokeL: 26 });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  t.userData.seasonCanvas = { draw: (p) => { draw(p); t.needsUpdate = true; } };
  t.needsUpdate = true;
  return t;
}

// ── 지하 정원 바닥 텍스처 — 따뜻한 황토·마사토 (회색 판석 타일 폐기 · 시간의 정원 흙바닥과 어우러지는 톤) ──
function makeClayFloorTexture() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = '#ead9bd';
  g.fillRect(0, 0, 512, 512);
  let s = 424242;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  // 부드러운 흙결·모래 얼룩 (경계 이음새 없는 유기적 무늬 — 격자 줄눈 없음)
  for (let i = 0; i < 240; i++) {
    const x = rnd() * 512, y = rnd() * 512, r = 16 + rnd() * 74;
    const grd = g.createRadialGradient(x, y, 1, x, y, r);
    const t = rnd();
    grd.addColorStop(0, t < 0.5 ? 'rgba(255,247,228,0.20)' : (t < 0.82 ? 'rgba(170,132,86,0.16)' : 'rgba(120,128,92,0.14)'));
    grd.addColorStop(1, 'rgba(210,190,150,0)');
    g.fillStyle = grd;
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  // 잔모래·자갈 입자
  for (let i = 0; i < 1400; i++) {
    const x = rnd() * 512, y = rnd() * 512, r = 0.7 + rnd() * 1.3;
    g.fillStyle = rnd() < 0.5 ? 'rgba(255,250,236,0.22)' : 'rgba(110,86,58,0.18)';
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  // 옅은 마른 풀결
  for (let i = 0; i < 160; i++) {
    const x = rnd() * 512, y = rnd() * 512, a = rnd() * Math.PI, l = 4 + rnd() * 9;
    g.strokeStyle = 'rgba(140,120,80,0.12)'; g.lineWidth = 1;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

function makeFoamTexture() {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(64, 64, 4, 64, 64, 62);
  grd.addColorStop(0, 'rgba(255,255,255,0.95)');
  grd.addColorStop(0.45, 'rgba(235,248,255,0.55)');
  grd.addColorStop(1, 'rgba(230,245,255,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const WATERFALL_VERT = /* glsl */`
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;
const WATERFALL_FRAG = /* glsl */`
  uniform float uTime;
  uniform vec3 uTint;
  varying vec2 vUv;
  void main() {
    float x = vUv.x, y = vUv.y;
    float wob = sin(y * 9.0 - uTime * 3.6 + x * 6.0) * 0.6 + sin(y * 21.0 - uTime * 5.8) * 0.4;
    float streak = smoothstep(0.32, 0.95, sin(x * 44.0 + wob * 1.1) * 0.5 + 0.5);
    float flow = fract(y * 2.2 - uTime * 1.35 + sin(x * 13.0) * 0.12);
    float fall = smoothstep(0.0, 0.28, flow) * smoothstep(1.0, 0.55, flow);
    float edge = smoothstep(0.0, 0.14, x) * smoothstep(1.0, 0.86, x);
    vec3 col = mix(uTint * 0.78, vec3(0.93, 0.98, 1.0), streak * 0.52);
    float a = (0.34 + 0.40 * streak) * mix(0.55, 1.0, fall) * edge;
    a = max(a, edge * smoothstep(0.16, 0.0, y) * 0.90);
    gl_FragColor = vec4(col, clamp(a, 0.0, 1.0));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

// CC0 GLB 모델 스케일 표 (zones37.js MODEL_SCALE37 과 동일 규약)
const MODEL_SCALE = {
  grass_a: 3.4, grass_b: 2.4, grass_c: 6.5,
  flower_a: 2.2, flower_b: 2.2, flower_c: 0.42, flower_d: 2.4, dandelion: 2.6,
  shrub_c: 1.5, shrub_d: 3.5, nettle: 4.2, weed: 4.5, moss: 22.0,
  rock_b: 9.0, rock_moss: 0.62, boulder: 0.95, stone: 7.0,
};

export function buildTimeGardenWest(layout, models, M) {
  const W = layout;
  const root = makeRoot([TG_SHAPE.center[0], TG_SHAPE.center[1]], TG_SHAPE.rot, 'zones-timeGardenWest');
  const group = new THREE.Group();
  group.name = 'zones-timeGardenWest-root';
  root.add(group);
  const struct = new THREE.Group();
  struct.name = 'tgw-struct';
  const add = (o) => { if (o) struct.add(o); };

  // ── 재질 ────────────────────────────────────────────────────────────────
  const leafTex = makeBambooLeafTexture();
  const culmMat = new THREE.MeshStandardMaterial({ color: '#6f9a42', roughness: 0.55, metalness: 0.02 });
  culmMat.name = 'tgw-bamboo-culm';
  culmMat.userData.seasonRole = 'bambooCulm';
  const leafMat = new THREE.MeshStandardMaterial({ map: leafTex, alphaTest: 0.36, side: THREE.DoubleSide, roughness: 0.86, metalness: 0.0 });
  leafMat.name = 'tgw-bamboo-leaf';
  leafMat.userData.seasonRole = 'bambooLeaf';
  leafMat.userData.seasonTex = leafTex;
  const pondMat = M.pondWater.clone();
  pondMat.name = 'tgw-pond-water';
  pondMat.userData.seasonRole = 'pondWater';
  const floorMat = new THREE.MeshStandardMaterial({ map: makeClayFloorTexture(), color: '#c2a06f', roughness: 0.94, metalness: 0.01 });
  floorMat.name = 'tgw-pit-floor';
  floorMat.userData.seasonRole = 'tgwFloor';
  const wallMat = M.concrete.clone(); wallMat.name = 'tgw-pit-wall';
  const partMat = M.concrete.clone(); partMat.name = 'tgw-partition';
  const copingMat = M.graniteDark.clone(); copingMat.name = 'tgw-pit-coping';
  const trimMat = M.granite.clone(); trimMat.name = 'tgw-opening-trim';
  const gravelMat = M.pebble.clone(); gravelMat.color = new THREE.Color('#e6dfd0'); gravelMat.name = 'tgw-white-gravel';
  const leafCoverMat = M.leaves.clone(); leafCoverMat.color = new THREE.Color('#93a874'); leafCoverMat.name = 'tgw-moss-ground';
  const bedSoilMat = M.bedSoil.clone(); bedSoilMat.name = 'tgw-bed-soil';
  const rockMat = M.graniteDark.clone(); rockMat.color = new THREE.Color('#a4a79c'); rockMat.name = 'tgw-rock-stone';
  const stairMat = M.concretePale.clone(); stairMat.name = 'tgw-stair';
  stairMat.userData = {};
  const glowMat = new THREE.MeshStandardMaterial({ color: '#ffeccb', emissive: new THREE.Color('#ffd08a'), emissiveIntensity: 0.42, roughness: 0.4, metalness: 0.0 });
  glowMat.name = 'tgw-lantern-glow';
  glowMat.userData.nightGlow = { day: 0.42, night: 2.6 };
  const ledMat = new THREE.MeshStandardMaterial({ color: '#e8f1ff', emissive: new THREE.Color('#bfe0ff'), emissiveIntensity: 0.16, roughness: 0.35, metalness: 0.0 });
  ledMat.name = 'tgw-step-led';
  ledMat.userData.nightGlow = { day: 0.16, night: 2.3 };
  const bloomMatA = new THREE.MeshStandardMaterial({ color: '#ef86ae', roughness: 0.72, metalness: 0.0 });
  bloomMatA.name = 'tgw-bloom-a'; bloomMatA.userData.seasonRole = 'tgwBloomA';
  const bloomMatB = new THREE.MeshStandardMaterial({ color: '#f2d24a', roughness: 0.72, metalness: 0.0 });
  bloomMatB.name = 'tgw-bloom-b'; bloomMatB.userData.seasonRole = 'tgwBloomB';
  const bloomMatC = new THREE.MeshStandardMaterial({ color: '#d8c8f5', roughness: 0.72, metalness: 0.0 });
  bloomMatC.name = 'tgw-bloom-c'; bloomMatC.userData.seasonRole = 'tgwBloomC';
  const foamMat = new THREE.MeshBasicMaterial({ map: makeFoamTexture(), transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending });
  foamMat.name = 'tgw-fall-foam';
  const fallMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uTint: { value: new THREE.Color('#bfe0f2') } },
    vertexShader: WATERFALL_VERT, fragmentShader: WATERFALL_FRAG,
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
  });
  fallMat.name = 'tgw-waterfall';
  fallMat.userData.seasonRole = 'waterfallTint';

  const FLOOR = W.pit.floorY, DECK_Y = W.deck.topY, PART_TOP = W.pit.partTopY, T = W.pit.wallT;
  const lightPoints = [];

  // ── 1) 바닥 (황토·마사토 · ShapeGeometry) ────────────────────────────────────────
  {
    const shape = new THREE.Shape();
    W.pit.uv.forEach((p, i) => { if (i === 0) shape.moveTo(p[0], -p[1]); else shape.lineTo(p[0], -p[1]); });
    shape.closePath();
    const geo = new THREE.ShapeGeometry(shape);
    const uvA = geo.attributes.uv;
    for (let i = 0; i < uvA.count; i++) uvA.setXY(i, uvA.getX(i) / 6.0, uvA.getY(i) / 6.0);
    uvA.needsUpdate = true;
    const m = new THREE.Mesh(geo, floorMat);
    m.rotation.x = -Math.PI / 2;
    m.position.y = FLOOR;
    m.name = 'tgw-pit-floor';
    m.receiveShadow = true;
    add(m);
  }

  // ── 2) 바닥 포장: 판석 동선 · 흰자갈 길 · 피복 · 화단 ────────────────────────────────
  {
    const g = new THREE.Group(); g.name = 'tgw-surfaces';
    // 2a) 화강암 판석 동선
    for (const p of W.paths) {
      const w = p.u1 - p.u0, d = p.v1 - p.v0, th = 0.10;
      addBox(g, trimMat, w, th, d, (p.u0 + p.u1) / 2, p.top - th / 2, (p.v0 + p.v1) / 2, { tile: 1.9, name: 'tgw-path' });
      // 판석 이음 띠 (1.2 m 간격 · 얇은 graniteDark)
      if (w > d) { for (let k = 1; k * 1.2 < w - 0.2; k++) addBox(g, copingMat, 0.03, 0.012, d - 0.04, p.u0 + k * 1.2, p.top + 0.006, (p.v0 + p.v1) / 2, { tile: 1.2, name: 'tgw-path-joint' }); }
      else { for (let k = 1; k * 1.2 < d - 0.2; k++) addBox(g, copingMat, w - 0.04, 0.012, 0.03, (p.u0 + p.u1) / 2, p.top + 0.006, p.v0 + k * 1.2, { tile: 1.2, name: 'tgw-path-joint' }); }
    }
    // 2b) 흰자갈 길 + 낮은 화강암 연석
    for (const gp of W.gravelPaths) {
      const w = gp.u1 - gp.u0, d = gp.v1 - gp.v0, top = FLOOR + 0.060;
      addBox(g, gravelMat, w, 0.09, d, (gp.u0 + gp.u1) / 2, top - 0.045, (gp.v0 + gp.v1) / 2, { tile: 1.3, name: 'tgw-gravel-path' });
      const ct = FLOOR + 0.105, ch = 0.11;
      addBox(g, copingMat, w + 0.20, ch, 0.10, (gp.u0 + gp.u1) / 2, ct - ch / 2, gp.v0 - 0.05, { tile: 1.4, name: 'tgw-gravel-curb' });
      addBox(g, copingMat, w + 0.20, ch, 0.10, (gp.u0 + gp.u1) / 2, ct - ch / 2, gp.v1 + 0.05, { tile: 1.4, name: 'tgw-gravel-curb' });
      addBox(g, copingMat, 0.10, ch, d, gp.u0 - 0.05, ct - ch / 2, (gp.v0 + gp.v1) / 2, { tile: 1.4, name: 'tgw-gravel-curb' });
      addBox(g, copingMat, 0.10, ch, d, gp.u1 + 0.05, ct - ch / 2, (gp.v0 + gp.v1) / 2, { tile: 1.4, name: 'tgw-gravel-curb' });
    }
    // 2c) 바닥 피복(이끼·낙엽 마사토)
    for (const gc of W.groundCover) {
      addBox(g, leafCoverMat, gc.u1 - gc.u0, 0.03, gc.v1 - gc.v0, (gc.u0 + gc.u1) / 2, FLOOR + 0.015, (gc.v0 + gc.v1) / 2, { tile: 2.6, name: 'tgw-ground-cover' });
    }
    // 2d) 화단(화강암 연석 0.14 × 0.30 + 토양)
    for (const b of W.beds) {
      const w = b.u1 - b.u0, d = b.v1 - b.v0, h = 0.30, ct = 0.14;
      const cx = (b.u0 + b.u1) / 2, cz = (b.v0 + b.v1) / 2;
      addBox(g, copingMat, w + ct, h, ct, cx, FLOOR + h / 2 - 0.02, b.v0 - ct / 2 + 0.02, { tile: 1.5, name: 'tgw-bed-curb' });
      addBox(g, copingMat, w + ct, h, ct, cx, FLOOR + h / 2 - 0.02, b.v1 + ct / 2 - 0.02, { tile: 1.5, name: 'tgw-bed-curb' });
      addBox(g, copingMat, ct, h, d, b.u0 - ct / 2 + 0.02, FLOOR + h / 2 - 0.02, cz, { tile: 1.5, name: 'tgw-bed-curb' });
      addBox(g, copingMat, ct, h, d, b.u1 + ct / 2 - 0.02, FLOOR + h / 2 - 0.02, cz, { tile: 1.5, name: 'tgw-bed-curb' });
      addBox(g, bedSoilMat, Math.max(0.2, w - ct), 0.27, Math.max(0.2, d - ct), cx, FLOOR + 0.135, cz, { tile: 1.6, name: 'tgw-bed-soil' });
    }
    add(g);
  }

  // ── 3) 외곽 옹벽 · 코핑 · 격벽 · 문틀 · 연못 연석 ────────────────────────────────────
  {
    const g = new THREE.Group(); g.name = 'tgw-walls';
    for (const e of W.wallEdges) {
      if (e.kind === 'open') continue;
      const alongU = Math.abs(e.b[0] - e.a[0]) >= Math.abs(e.b[1] - e.a[1]);
      const cx = (e.a[0] + e.b[0]) / 2 + e.nu * (T / 2), cz = (e.a[1] + e.b[1]) / 2 + e.nv * (T / 2);
      if (e.kind === 'portal') {
        const h = 13.44 - FLOOR;
        if (alongU) addBox(g, wallMat, e.len + T, h, T, cx, FLOOR + h / 2, cz, { tile: 2.4, name: 'tgw-portal-wall' });
        else addBox(g, wallMat, T, h, e.len + T, cx, FLOOR + h / 2, cz, { tile: 2.4, name: 'tgw-portal-wall' });
      } else if (e.kind === 'gateLow') {
        const h = PART_TOP - FLOOR;
        addBox(g, wallMat, e.len + 0.1, h, T, cx, FLOOR + h / 2, cz, { tile: 2.4, name: 'tgw-gate-low' });
        addBox(g, M.concreteDark, e.len + 0.12, 0.50, T + 0.02, cx, FLOOR + 0.27, cz, { tile: 2.0, name: 'tgw-wall-damp' });
      } else {
        const h = W.pit.wallBodyTopY - FLOOR;
        if (alongU) {
          addBox(g, wallMat, e.len + T, h, T, cx, FLOOR + h / 2, cz, { tile: 2.4, name: 'tgw-pit-wall' });
          addBox(g, M.concreteDark, e.len + T + 0.02, 0.55, T + 0.03, cx, FLOOR + 0.275, cz, { tile: 2.0, name: 'tgw-wall-damp' });
          addBox(g, copingMat, e.len + T + 0.13, W.pit.copingH, T + 0.13, cx, W.pit.wallBodyTopY + W.pit.copingH / 2, cz, { tile: 2.0, name: 'tgw-pit-coping' });
        } else {
          addBox(g, wallMat, T, h, e.len + T, cx, FLOOR + h / 2, cz, { tile: 2.4, name: 'tgw-pit-wall' });
          addBox(g, M.concreteDark, T + 0.03, 0.55, e.len + T + 0.02, cx, FLOOR + 0.275, cz, { tile: 2.0, name: 'tgw-wall-damp' });
          addBox(g, copingMat, T + 0.13, W.pit.copingH, e.len + T + 0.13, cx, W.pit.wallBodyTopY + W.pit.copingH / 2, cz, { tile: 2.0, name: 'tgw-pit-coping' });
        }
      }
    }
    // 내부 격벽 7면 (바닥 → 13.62 · 개구부 문틀)
    for (const p of W.partitions) {
      for (const b of p.boxes) {
        const len = b.a1 - b.a0, mid = (b.a0 + b.a1) / 2, h = b.y1 - b.y0, yc = (b.y0 + b.y1) / 2;
        if (p.axis === 'v') addBox(g, partMat, p.thickness, h, len, p.coord, yc, mid, { tile: 2.3, name: 'tgw-partition' });
        else addBox(g, partMat, len, h, p.thickness, mid, yc, p.coord, { tile: 2.3, name: 'tgw-partition' });
      }
      for (const o of p.openings) {
        // 개구부 화강암 문틀: 상인방 띠 + 양쪽 잼
        const yL = FLOOR + o.h - 0.06;
        if (p.axis === 'v') {
          addBox(g, trimMat, p.thickness + 0.08, 0.12, o.w + 0.34, p.coord, yL, o.at, { tile: 1.6, name: 'tgw-opening-trim' });
          addBox(g, trimMat, p.thickness + 0.08, o.h, 0.11, p.coord, FLOOR + o.h / 2, o.at - o.w / 2 - 0.055, { tile: 1.6, name: 'tgw-opening-trim' });
          addBox(g, trimMat, p.thickness + 0.08, o.h, 0.11, p.coord, FLOOR + o.h / 2, o.at + o.w / 2 + 0.055, { tile: 1.6, name: 'tgw-opening-trim' });
        } else {
          addBox(g, trimMat, o.w + 0.34, 0.12, p.thickness + 0.08, o.at, yL, p.coord, { tile: 1.6, name: 'tgw-opening-trim' });
          addBox(g, trimMat, 0.11, o.h, p.thickness + 0.08, o.at - o.w / 2 - 0.055, FLOOR + o.h / 2, p.coord, { tile: 1.6, name: 'tgw-opening-trim' });
          addBox(g, trimMat, 0.11, o.h, p.thickness + 0.08, o.at + o.w / 2 + 0.055, FLOOR + o.h / 2, p.coord, { tile: 1.6, name: 'tgw-opening-trim' });
        }
      }
    }
    // 연못 · 남단 수조 화강암 연석 (상단 9.44)
    const cy = FLOOR + 0.12, chh = 0.24, cw = 0.22;
    for (let i = 0; i < W.water.pondOutline.length; i++) {
      const a = W.water.pondOutline[i], b = W.water.pondOutline[(i + 1) % W.water.pondOutline.length];
      const du = b[0] - a[0], dv = b[1] - a[1], L = Math.hypot(du, dv);
      if (Math.abs(du) >= Math.abs(dv)) addBox(g, copingMat, L + cw, chh, cw, (a[0] + b[0]) / 2, cy, a[1], { tile: 1.5, name: 'tgw-pond-curb' });
      else addBox(g, copingMat, cw, chh, L + cw, a[0], cy, (a[1] + b[1]) / 2, { tile: 1.5, name: 'tgw-pond-curb' });
    }
    {
      const F = W.water.fountain, cx = (F.u0 + F.u1) / 2, cz = (F.v0 + F.v1) / 2, w = F.u1 - F.u0, d = F.v1 - F.v0;
      addBox(g, copingMat, w + cw, chh, cw, cx, cy, F.v0, { tile: 1.5, name: 'tgw-fountain-curb' });
      addBox(g, copingMat, w + cw, chh, cw, cx, cy, F.v1, { tile: 1.5, name: 'tgw-fountain-curb' });
      addBox(g, copingMat, cw, chh, d, F.u0, cy, cz, { tile: 1.5, name: 'tgw-fountain-curb' });
      addBox(g, copingMat, cw, chh, d, F.u1, cy, cz, { tile: 1.5, name: 'tgw-fountain-curb' });
      // 벽천 배경 석판 · 물받이 돌턱 3단 · 상단 물받이 홈
      addBox(g, copingMat, F.width + 0.5, F.topY - FLOOR - 0.08, 0.12, F.uC, FLOOR + (F.topY - FLOOR - 0.08) / 2 + 0.05, -106.0 + 0.055, { tile: 1.8, name: 'tgw-fountain-backdrop' });
      for (const ly of [12.65, 11.35, 10.20]) addBox(g, copingMat, F.width + 0.36, 0.14, 0.46, F.uC, ly, -105.70, { tile: 1.6, name: 'tgw-fountain-lip' });
      addBox(g, copingMat, F.width + 0.5, 0.22, 0.30, F.uC, 13.69, -105.80, { tile: 1.6, name: 'tgw-fountain-weir' });
    }
    // 동벽 캐스케이드 배경 석판 · 물받이 돌턱 3단 · 상단 물받이 홈
    {
      const F = W.water.waterfall;
      addBox(g, copingMat, 0.12, F.topY - FLOOR - 0.06, F.width + 0.5, 26.99, FLOOR + (F.topY - FLOOR - 0.06) / 2, F.vC, { tile: 1.8, name: 'tgw-cascade-backdrop' });
      for (const ly of F.lips) addBox(g, copingMat, 0.56, 0.14, F.width + 0.36, 26.69, ly, F.vC, { tile: 1.6, name: 'tgw-cascade-lip' });
      addBox(g, copingMat, 0.30, 0.22, F.width + 0.5, 26.85, 13.69, F.vC, { tile: 1.6, name: 'tgw-cascade-weir' });
    }
    add(g);
  }

  // ── 4) 지상 추락방지 난간 (코핑 위 13.84 · 높이 1.05 — 시간의 정원 난간과 동일 제원) ─────────
  {
    const g = new THREE.Group(); g.name = 'tgw-rim-rails';
    const railRun = (a, b, baseY, o) => {
      const du = b[0] - a[0], dv = b[1] - a[1], L = Math.hypot(du, dv);
      if (L < 0.4) return;
      const h = o.h || 1.05, sp = o.spacing || 2.2, n = Math.max(1, Math.round(L / sp));
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        addBox(g, M.steelDark, 0.06, h + 0.04, 0.06, a[0] + du * t, baseY + (h + 0.04) / 2, a[1] + dv * t, { tile: 1.2, name: (o.name || 'tgw-rim-rail') + '-post' });
      }
      addBeam(g, M.woodWarm, [a[0], baseY + h + 0.03, a[1]], [b[0], baseY + h + 0.03, b[1]], 0.085, 0.06, { tile: 1.2, name: (o.name || 'tgw-rim-rail') + '-handrail' });
      addBeam(g, M.steelSilver, [a[0], baseY + h * 0.54, a[1]], [b[0], baseY + h * 0.54, b[1]], 0.045, 0.04, { tile: 1.2, name: (o.name || 'tgw-rim-rail') + '-midrail' });
      addBeam(g, M.steelDark, [a[0], baseY + 0.09, a[1]], [b[0], baseY + 0.09, b[1]], 0.035, 0.14, { tile: 1.2, name: (o.name || 'tgw-rim-rail') + '-toe' });
    };
    for (const r of W.rimRail) railRun(r.a, r.b, r.baseY, { h: W.pit.railH, spacing: 2.15, name: 'tgw-rim-rail' });
    add(g);
  }

  // ── 5) 시간의 정원 둘레 산책로 아래 포털 (천장 슬래브 + 상인방 + 화강암 띠) ──────────────────
  {
    const g = new THREE.Group(); g.name = 'tgw-portal';
    const P = W.portal;
    addBox(g, wallMat, P.ceil.lenU, P.ceil.thick, P.ceil.lenV, P.ceil.u, P.ceil.topY - P.ceil.thick / 2, P.ceil.v, { tile: 2.4, name: 'tgw-portal-ceiling' });
    const lh = P.lintel.y1 - P.lintel.y0;
    addBox(g, M.concreteDark, P.lintel.lenU, lh, P.lintel.lenV, P.lintel.u, P.lintel.y0 + lh / 2, P.lintel.v, { tile: 2.2, name: 'tgw-portal-lintel' });
    addBox(g, trimMat, P.lintel.lenU + 0.1, 0.10, 0.10, P.lintel.u, P.lintel.y0 - 0.04, P.lintel.v, { tile: 1.8, name: 'tgw-portal-lintel-trim' });
    add(g);
  }

  // ── 6) 서측 하강 계단 (30단 · 13.80 → 9.20) + 날개벽 + 난간 + 상·하단 랜딩 ──────────────────
  const ledBoxes = [];    // 스텝 LED (야간 발광 — night 그룹에서 별도 병합)
  {
    const g = new THREE.Group(); g.name = 'tgw-west-stairs';
    const s = W.stairs.west, vc = (s.v0 + s.v1) / 2, Wd = s.width;
    // 상단 랜딩(지상 13.82)
    {
      const lm = s.topLanding, len = lm.u1 - lm.u0;
      addBox(g, trimMat, len, 0.20, Wd + 0.4, (lm.u0 + lm.u1) / 2, lm.y - 0.10, vc, { tile: 2.4, name: 'tgw-stair-top-landing' });
    }
    for (let k = 0; k < s.steps; k++) {
      const uc = s.topU + (k + 0.5) * s.tread;
      const top = s.topY - (k + 1) * s.riser;
      const bottom = FLOOR - 0.55;
      const h = Math.max(0.2, top - bottom);
      addBox(g, stairMat, s.tread + 0.02, h, Wd, uc, top - h / 2, vc, { tile: 2.2, name: 'tgw-stair-step' });
      addBox(g, copingMat, s.tread + 0.02, 0.03, Wd, uc, top + 0.012, vc, { tile: 1.4, name: 'tgw-stair-nosing' });
      ledBoxes.push({ w: 0.03, h: 0.025, d: Wd - 0.25, u: uc - s.tread / 2 + 0.035, y: top - 0.03, v: vc });
    }
    addBox(g, trimMat, s.bottomPadLen + 0.25, 0.16, Wd + 0.3, s.bottomU + s.bottomPadLen / 2, FLOOR + 0.06, vc, { tile: 2.4, name: 'tgw-stair-bottom-pad' });
    for (const vv of [s.v0, s.v1]) {
      const vcWall = vv + (vv === s.v0 ? -0.18 : 0.18);
      const h = W.pit.wallBodyTopY - FLOOR;
      addBox(g, wallMat, s.run + 0.3, h, 0.36, s.topU + s.run / 2 - 0.05, FLOOR + h / 2, vcWall, { tile: 2.2, name: 'tgw-stair-cheek' });
      addBox(g, copingMat, s.run + 0.42, W.pit.copingH, 0.52, s.topU + s.run / 2 - 0.05, W.pit.wallBodyTopY + W.pit.copingH / 2, vcWall, { tile: 2.0, name: 'tgw-stair-cheek-coping' });
      const n = 6;
      for (let i = 0; i <= n; i++) {
        const tt = i / n;
        const u = s.topU + 0.1 + tt * (s.run - 0.2);
        const baseY = s.topY - tt * (s.topY - s.bottomY);
        addBox(g, M.woodDark, 0.09, 1.06, 0.09, u, baseY + 0.53, vv, { tile: 1.2, name: 'tgw-stair-rail-post' });
      }
      for (const hRail of [1.04, 0.56]) {
        addBeam(g, M.woodDark, [s.topU + 0.08, s.topY + hRail, vv], [s.bottomU - 0.02, s.bottomY + hRail, vv], 0.075, 0.07, { tile: 1.2, name: 'tgw-stair-rail' });
      }
    }
    add(g);
  }

  // ── 7) 중앙 계단 (28단 · 2플라이트 · 중간 랜딩 1.6 m · 폭 3.0 m · 스텝 LED) + 체크벽 + 난간 ─────
  {
    const g = new THREE.Group(); g.name = 'tgw-central-stair';
    const s = W.stairs.central;
    const cx = (s.u0 + s.u1) / 2;
    // 플라이트 1 (vTop → vTop+4.2)
    for (let k = 0; k < s.stepsPerFlight; k++) {
      const v0 = s.vTop + k * s.tread, vc = v0 + s.tread / 2;
      const top = s.topY - (k + 1) * s.riser;
      const h = Math.max(0.2, top - (FLOOR - 0.18));
      addBox(g, stairMat, s.width, h, s.tread + 0.02, cx, top - h / 2, vc, { tile: 1.9, name: 'tgw-central-stair-step' });
      addBox(g, copingMat, s.width, 0.03, 0.06, cx, top + 0.012, v0 + s.tread - 0.03, { tile: 1.4, name: 'tgw-central-stair-nosing' });
      ledBoxes.push({ w: s.width - 0.3, h: 0.025, d: 0.03, u: cx, y: top - 0.03, v: v0 + s.tread - 0.045 });
    }
    // 중간 랜딩 (1.6 m · 화강암)
    {
      const vc = s.vTop + s.flightRun + s.landingRun / 2;
      addBox(g, trimMat, s.width + 0.28, 0.24, s.landingRun, cx, s.landingY - 0.12, vc, { tile: 1.9, name: 'tgw-central-stair-landing' });
      addBox(g, copingMat, s.width + 0.28, 0.03, 0.08, cx, s.landingY + 0.012, s.vTop + s.flightRun + 0.04, { tile: 1.4, name: 'tgw-central-stair-landing-edge' });
    }
    // 플라이트 2 (vTop+5.8 → vTop+10.0)
    for (let k = 0; k < s.stepsPerFlight; k++) {
      const v0 = s.vTop + s.flightRun + s.landingRun + k * s.tread, vc = v0 + s.tread / 2;
      const top = s.landingY - (k + 1) * s.riser;
      const h = Math.max(0.2, top - (FLOOR - 0.18));
      addBox(g, stairMat, s.width, h, s.tread + 0.02, cx, top - h / 2, vc, { tile: 1.9, name: 'tgw-central-stair-step' });
      addBox(g, copingMat, s.width, 0.03, 0.06, cx, top + 0.012, v0 + s.tread - 0.03, { tile: 1.4, name: 'tgw-central-stair-nosing' });
      ledBoxes.push({ w: s.width - 0.3, h: 0.025, d: 0.03, u: cx, y: top - 0.03, v: v0 + s.tread - 0.045 });
    }
    // 하단 판석 패드 (v −39.70 … −38.10)
    addBox(g, trimMat, s.width + 1.0, 0.16, 1.6, cx, FLOOR + 0.06 - 0.08, s.vBottom + 0.8, { tile: 2.2, name: 'tgw-central-stair-pad' });
    // 양측 콘크리트 체크(경사 스트링거) + 난간 — 플라이트·랜딩·플라이트
    for (const su of [-1, 1]) {
      const uu = cx + su * (s.halfW + s.cheekT / 2);
      // 경사 콘크리트 체크 2본 + 랜딩 체크
      addBeam(g, partMat, [uu, s.topY - 0.18, s.vTop], [uu, s.landingY - 0.18, s.vTop + s.flightRun], s.cheekT, 0.52, { tile: 1.9, name: 'tgw-central-stair-cheek' });
      addBeam(g, partMat, [uu, s.landingY - 0.18, s.vTop + s.flightRun], [uu, s.landingY - 0.18, s.vTop + s.flightRun + s.landingRun], s.cheekT, 0.52, { tile: 1.9, name: 'tgw-central-stair-cheek' });
      addBeam(g, partMat, [uu, s.landingY - 0.18, s.vTop + s.flightRun + s.landingRun], [uu, s.bottomY - 0.18, s.vBottom], s.cheekT, 0.52, { tile: 1.9, name: 'tgw-central-stair-cheek' });
      // 난간 (손잡이 1.02 · 중간대 0.52) + 기둥
      const railPts = [
        [s.topY, s.vTop], [s.landingY, s.vTop + s.flightRun], [s.landingY, s.vTop + s.flightRun + s.landingRun], [s.bottomY, s.vBottom],
      ];
      for (const hr of [1.02, 0.52]) {
        addBeam(g, hr > 0.8 ? M.woodWarm : M.steelSilver, [uu, railPts[0][0] + hr, railPts[0][1]], [uu, railPts[1][0] + hr, railPts[1][1]], hr > 0.8 ? 0.085 : 0.045, hr > 0.8 ? 0.065 : 0.04, { tile: 1.1, name: 'tgw-central-stair-rail' });
        addBeam(g, hr > 0.8 ? M.woodWarm : M.steelSilver, [uu, railPts[1][0] + hr, railPts[1][1]], [uu, railPts[2][0] + hr, railPts[2][1]], hr > 0.8 ? 0.085 : 0.045, hr > 0.8 ? 0.065 : 0.04, { tile: 1.1, name: 'tgw-central-stair-rail' });
        addBeam(g, hr > 0.8 ? M.woodWarm : M.steelSilver, [uu, railPts[2][0] + hr, railPts[2][1]], [uu, railPts[3][0] + hr, railPts[3][1]], hr > 0.8 ? 0.085 : 0.045, hr > 0.8 ? 0.065 : 0.04, { tile: 1.1, name: 'tgw-central-stair-rail' });
      }
      const postVs = [s.vTop + 0.12, s.vTop + s.flightRun * 0.5, s.vTop + s.flightRun, s.vTop + s.flightRun + s.landingRun, s.vTop + s.flightRun + s.landingRun + s.flightRun * 0.5, s.vBottom - 0.05];
      for (const pv of postVs) {
        let by;
        if (pv <= s.vTop + s.flightRun) by = s.topY - ((pv - s.vTop) / s.flightRun) * (s.topY - s.landingY);
        else if (pv <= s.vTop + s.flightRun + s.landingRun) by = s.landingY;
        else by = s.landingY - ((pv - (s.vTop + s.flightRun + s.landingRun)) / s.flightRun) * (s.landingY - s.bottomY);
        addBox(g, M.woodDark, 0.08, 1.05, 0.08, uu, by + 0.50, pv, { tile: 1.1, name: 'tgw-central-stair-post' });
      }
    }
    add(g);
  }

  // ── 8) 상부 목재 육교 — N arm(u=6.2) + 크로스 데크(v=−51) · 격벽 위 13.90 · 시간의 정원 육교와 동일 제원 ──
  {
    const g = new THREE.Group(); g.name = 'tgw-deck';
    const D = W.deck, deckTop = D.topY, plankT = D.plankT, beamH = D.beamH, beamW = D.beamW, bHalf = D.halfW;
    const beamTop = deckTop - plankT;
    const railRun = (a, b, baseY, o) => {
      const du = b[0] - a[0], dv = b[1] - a[1], L = Math.hypot(du, dv);
      if (L < 0.4) return;
      const h = o.h || D.railH, n = Math.max(1, Math.round(L / 2.1));
      for (let i = 0; i <= n; i++) { const t = i / n; addBox(g, M.steelDark, 0.06, h + 0.04, 0.06, a[0] + du * t, baseY + (h + 0.04) / 2, a[1] + dv * t, { tile: 1.2, name: (o.name || 'tgw-deck-rail') + '-post' }); }
      addBeam(g, M.woodWarm, [a[0], baseY + h + 0.03, a[1]], [b[0], baseY + h + 0.03, b[1]], 0.085, 0.06, { tile: 1.2, name: (o.name || 'tgw-deck-rail') + '-handrail' });
      addBeam(g, M.steelSilver, [a[0], baseY + h * 0.54, a[1]], [b[0], baseY + h * 0.54, b[1]], 0.045, 0.04, { tile: 1.2, name: (o.name || 'tgw-deck-rail') + '-midrail' });
      addBeam(g, M.steelDark, [a[0], baseY + 0.09, a[1]], [b[0], baseY + 0.09, b[1]], 0.035, 0.14, { tile: 1.2, name: (o.name || 'tgw-deck-rail') + '-toe' });
    };
    for (const d of D.segments) {
      const a0 = Math.min(d.a0, d.a1), a1 = Math.max(d.a0, d.a1), len = a1 - a0, mid = (a0 + a1) / 2, bw = bHalf * 2;
      const isV = d.axis === 'v';
      if (isV) addBox(g, M.wood, bw, plankT, len, d.coord, deckTop - plankT / 2, mid, { tile: 1.7, name: 'tgw-deck-plank' });
      else addBox(g, M.wood, len, plankT, bw, mid, deckTop - plankT / 2, d.coord, { tile: 1.7, name: 'tgw-deck-plank' });
      for (let k = 1; k * 1.8 < len - 0.25; k++) {
        const a = a0 + k * 1.8;
        if (isV) addBox(g, M.woodDark, bw - 0.04, 0.012, 0.045, d.coord, deckTop + 0.007, a, { tile: 1.4, name: 'tgw-deck-joint' });
        else addBox(g, M.woodDark, 0.045, 0.012, bw - 0.04, a, deckTop + 0.007, d.coord, { tile: 1.4, name: 'tgw-deck-joint' });
      }
      for (const sd of [-1, 1]) {
        const off = sd * (bHalf - 0.28);
        if (isV) addBox(g, M.steelDark, beamW, beamH, len, d.coord + off, beamTop - beamH / 2, mid, { tile: 1.8, name: 'tgw-deck-girder' });
        else addBox(g, M.steelDark, len, beamH, beamW, mid, beamTop - beamH / 2, d.coord + off, { tile: 1.8, name: 'tgw-deck-girder' });
      }
      const nJ = Math.max(1, Math.round(len / 2.2));
      for (let k = 0; k <= nJ; k++) {
        const a = a0 + (len * k) / nJ;
        if (isV) addBox(g, M.steelDark, bw - 0.46, 0.10, 0.08, d.coord, beamTop - 0.06, a, { tile: 1.8, name: 'tgw-deck-joist' });
        else addBox(g, M.steelDark, 0.08, 0.10, bw - 0.46, a, beamTop - 0.06, d.coord, { tile: 1.8, name: 'tgw-deck-joist' });
      }
      // 양측 난간 (railGaps: 면별 개구)
      const sides = isV ? [['u0', d.coord - bHalf + 0.075], ['u1', d.coord + bHalf - 0.075]] : [['v0', d.coord - bHalf + 0.075], ['v1', d.coord + bHalf - 0.075]];
      for (const [sname, offc] of sides) {
        const gaps = ((d.railGaps || {})[sname] || []).slice().sort((p, q) => p.c - q.c);
        let cur = a0 + 0.12; const end = a1 - 0.12; const runs = [];
        for (const gp of gaps) { const ga = gp.c - gp.half, gb = gp.c + gp.half; if (ga > cur + 0.2) runs.push([cur, Math.min(ga, end)]); cur = Math.max(cur, gb); }
        if (end > cur + 0.2) runs.push([cur, end]);
        for (const [ra, rb] of runs) {
          if (isV) railRun([offc, ra], [offc, rb], deckTop, { h: D.railH, name: 'tgw-deck-rail' });
          else railRun([ra, offc], [rb, offc], deckTop, { h: D.railH, name: 'tgw-deck-rail' });
        }
      }
      // 크로스 데크 단부 난간 (동·서 끝마감)
      if (!isV) {
        railRun([a0 + 0.07, d.coord - bHalf + 0.06], [a0 + 0.07, d.coord + bHalf - 0.06], deckTop, { h: D.railH, name: 'tgw-deck-rail' });
        railRun([a1 - 0.07, d.coord + bHalf - 0.06], [a1 - 0.07, d.coord - bHalf + 0.06], deckTop, { h: D.railH, name: 'tgw-deck-rail' });
      } else {
        railRun([d.coord, a0 + 0.07], [d.coord, a0 + 0.07], deckTop, { h: D.railH, name: 'tgw-deck-rail' });
      }
    }
    add(g);
  }

  // ── 9) 수경: 반영 연못 · 벽천 수조 · 폭포 셰이더(동벽 캐스케이드 + 남단 벽천) · 포말 · 목교 ──────
  let foamMeshes = [];
  {
    const g = new THREE.Group(); g.name = 'tgw-water';
    // L자 반영 연못
    {
      const shape = new THREE.Shape();
      W.water.pondOutline.forEach((p, i) => { if (i === 0) shape.moveTo(p[0], -p[1]); else shape.lineTo(p[0], -p[1]); });
      shape.closePath();
      const geo = new THREE.ShapeGeometry(shape);
      const uvA = geo.attributes.uv;
      for (let i = 0; i < uvA.count; i++) uvA.setXY(i, uvA.getX(i) / 3.0, uvA.getY(i) / 3.0);
      uvA.needsUpdate = true;
      const m = new THREE.Mesh(geo, pondMat);
      m.rotation.x = -Math.PI / 2; m.position.y = W.water.waterY; m.name = 'tgw-pond'; m.renderOrder = 1; g.add(m);
    }
    // 남단 벽천 수조
    {
      const F = W.water.fountain, w = F.u1 - F.u0, d = F.v1 - F.v0;
      const geo = new THREE.PlaneGeometry(w, d);
      const uvA = geo.attributes.uv;
      for (let i = 0; i < uvA.count; i++) uvA.setXY(i, uvA.getX(i) * w / 3.0, uvA.getY(i) * d / 3.0);
      const m = new THREE.Mesh(geo, pondMat);
      m.rotation.x = -Math.PI / 2; m.position.set((F.u0 + F.u1) / 2, W.water.waterY, (F.v0 + F.v1) / 2); m.name = 'tgw-fountain-basin'; m.renderOrder = 1; g.add(m);
    }
    // 동벽 캐스케이드 물줄기 (13.80 → 9.40 · 폭 3.4 · -u 서쪽을 향함)
    {
      const F = W.water.waterfall, h = F.topY - F.bottomY;
      const geo = new THREE.PlaneGeometry(F.width, h, 1, 6);
      const m = new THREE.Mesh(geo, fallMat);
      m.position.set(F.sheetU, (F.topY + F.bottomY) / 2, F.vC);
      m.rotation.y = -Math.PI / 2;
      m.name = 'tgw-waterfall-sheet'; m.renderOrder = 2; g.add(m);
      const foam = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 2.6), foamMat);
      foam.rotation.x = -Math.PI / 2; foam.position.set(F.foam.u, W.water.waterY + 0.03, F.foam.v); foam.name = 'tgw-waterfall-foam'; foam.renderOrder = 3; g.add(foam);
      foamMeshes.push(foam);
    }
    // 남단 벽천 물줄기 (13.80 → 9.42 · 폭 2.6 · +v 북쪽을 향함)
    {
      const F = W.water.fountain, h = F.topY - F.bottomY;
      const geo = new THREE.PlaneGeometry(F.width, h, 1, 6);
      const m = new THREE.Mesh(geo, fallMat);
      m.position.set(F.uC, (F.topY + F.bottomY) / 2, F.sheetV);
      m.name = 'tgw-fountain-sheet'; m.renderOrder = 2; g.add(m);
      const foam = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.8), foamMat);
      foam.rotation.x = -Math.PI / 2; foam.position.set(F.foam.u, W.water.waterY + 0.03, F.foam.v); foam.name = 'tgw-fountain-foam'; foam.renderOrder = 3; g.add(foam);
      foamMeshes.push(foam);
    }
    add(g);

    // 최소 목재 다리 (긴 반영 연못 단면 · u 17.0…19.2 · v −35.6…−30.2 · 상면 9.58)
    {
      const bg = new THREE.Group(); bg.name = 'tgw-minimal-bridge';
      const B = W.water.bridge;
      const cx = (B.u0 + B.u1) / 2, cz = (B.v0 + B.v1) / 2, w = B.u1 - B.u0, len = B.v1 - B.v0;
      addBox(bg, M.wood, w, 0.10, len, cx, B.deckY - 0.05, cz, { tile: 1.3, name: 'tgw-bridge-deck' });
      for (let k = 1; k * 0.9 < len - 0.4; k++) addBox(bg, M.woodDark, w - 0.06, 0.012, 0.05, cx, B.deckY + 0.007, B.v0 + k * 0.9, { tile: 1.3, name: 'tgw-bridge-joint' });
      for (const sd of [-1, 1]) {
        addBox(bg, M.woodDark, 0.12, 0.20, len + 0.2, cx + sd * (w / 2 - 0.10), B.deckY - 0.16, cz, { tile: 1.2, name: 'tgw-bridge-stringer' });
        addBox(bg, M.woodDark, 0.07, 0.11, len, cx + sd * (w / 2 - 0.06), B.deckY + 0.05, cz, { tile: 1.1, name: 'tgw-bridge-curb' });
        for (const e of [-1, 1]) addBox(bg, M.woodDark, 0.11, 1.05, 0.11, cx + sd * (w / 2 - 0.08), B.deckY + 0.36, cz + e * (len / 2 - 0.14), { tile: 1.1, name: 'tgw-bridge-post' });
        addBeam(bg, M.woodWarm, [cx + sd * (w / 2 - 0.08), B.deckY + 0.86, B.v0 + 0.14], [cx + sd * (w / 2 - 0.08), B.deckY + 0.86, B.v1 - 0.14], 0.075, 0.06, { tile: 1.1, name: 'tgw-bridge-handrail' });
      }
      add(bg);
    }
  }

  // ── 10) 디딤돌 (화강암 디딤돌 11) ──────────────────────────────────────────────────
  {
    const st = W.water.stepping;
    const inst = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 12), trimMat, st.length);
    inst.name = 'tgw-stepping-' + st.length;
    const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), p3 = new THREE.Vector3(), s3 = new THREE.Vector3(), e = new THREE.Euler();
    st.forEach((s, i) => { e.set(0, s.ry || 0, 0); q.setFromEuler(e); p3.set(s.u, s.y - 0.03, s.v); s3.set(s.r, 0.10, s.r * 0.85); mtx.compose(p3, q, s3); inst.setMatrixAt(i, mtx); });
    inst.instanceMatrix.needsUpdate = true; inst.frustumCulled = false;
    add(inst);
  }

  // ── 11) 암석 (절차적 인스턴스) ───────────────────────────────────────────────────────
  {
    const geo = new THREE.IcosahedronGeometry(1, 2);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      const k = 1 + 0.20 * Math.sin(x * 4.1 + y * 2.7) + 0.13 * Math.sin(z * 5.3 - x * 1.9);
      pos.setXYZ(i, x * k, y * k * 0.82, z * k);
    }
    geo.computeVertexNormals();
    const inst = new THREE.InstancedMesh(geo, rockMat, W.rocks.length);
    inst.name = 'tgw-rocks-' + W.rocks.length;
    const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), p3 = new THREE.Vector3(), s3 = new THREE.Vector3(), e = new THREE.Euler();
    const col = new THREE.Color();
    W.rocks.forEach((r, i) => {
      e.set((r.tone - 0.5) * 0.3, r.ry, (r.tone - 0.5) * 0.25); q.setFromEuler(e);
      p3.set(r.u, r.y, r.v); s3.set(r.s, r.h, r.s * 0.86);
      mtx.compose(p3, q, s3); inst.setMatrixAt(i, mtx);
      const gsh = 0.84 + r.tone * 0.16;
      col.setRGB(gsh * 0.94, gsh * 0.97, gsh * 0.88); inst.setColorAt(i, col);
    });
    inst.instanceMatrix.needsUpdate = true; if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    inst.frustumCulled = false;
    add(inst);
  }

  // ── 12) 대나무길 — 줄기(마디 실린더) + 잎 카드 ───────────────────────────────────────
  {
    const radial = 5, nodes = 9;
    const rings = [[0, 0.98]];
    for (let k = 0; k < nodes; k++) { const yn = 0.07 + k * 0.098; rings.push([yn - 0.009, 1.0], [yn + 0.009, 1.22]); }
    rings.push([0.985, 0.86], [1.0, 0.55]);
    const cp = [], cn = [], cuv = [], cidx = [];
    for (let r = 0; r < rings.length; r++) {
      const y = rings[r][0], rad = rings[r][1];
      for (let s = 0; s < radial; s++) {
        const a = (s / radial) * Math.PI * 2;
        cp.push(Math.cos(a) * rad, y, Math.sin(a) * rad);
        cn.push(Math.cos(a), 0.08, Math.sin(a));
        cuv.push(s / radial, y * 6);
      }
    }
    for (let r = 0; r < rings.length - 1; r++) for (let s = 0; s < radial; s++) {
      const a = r * radial + s, b = r * radial + ((s + 1) % radial), c = (r + 1) * radial + s, d = (r + 1) * radial + ((s + 1) % radial);
      cidx.push(a, c, b, b, c, d);
    }
    const culmGeo = new THREE.BufferGeometry();
    culmGeo.setAttribute('position', new THREE.Float32BufferAttribute(cp, 3));
    culmGeo.setAttribute('normal', new THREE.Float32BufferAttribute(cn, 3));
    culmGeo.setAttribute('uv', new THREE.Float32BufferAttribute(cuv, 2));
    culmGeo.setIndex(cidx);
    const culms = [];
    for (const b of W.bamboo) for (const c of b.culms) culms.push({ u: b.u + c.du, v: b.v + c.dv, baseY: b.baseY, h: c.h, r: c.r, leanU: c.leanU, leanV: c.leanV, rotY: c.rotY, tone: c.tone });
    const inst = new THREE.InstancedMesh(culmGeo, culmMat, culms.length);
    inst.name = 'tgw-bamboo-culms-' + culms.length;
    const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), p3 = new THREE.Vector3(), s3 = new THREE.Vector3(), e = new THREE.Euler('YXZ');
    const col = new THREE.Color();
    culms.forEach((c, i) => {
      e.set(c.leanV, c.rotY, -c.leanU); q.setFromEuler(e);
      p3.set(c.u, c.baseY - 0.05, c.v); s3.set(c.r, c.h, c.r);
      mtx.compose(p3, q, s3); inst.setMatrixAt(i, mtx);
      col.setRGB(0.88 + c.tone * 0.22, 0.94 + c.tone * 0.12, 0.80 + (1 - c.tone) * 0.14); inst.setColorAt(i, col);
    });
    inst.instanceMatrix.needsUpdate = true; if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    inst.frustumCulled = false;
    add(inst);

    const cardGeo = new THREE.PlaneGeometry(1, 1);
    const cards = W.bambooCanopy;
    const inst2 = new THREE.InstancedMesh(cardGeo, leafMat, cards.length);
    inst2.name = 'tgw-bamboo-leaves-' + cards.length;
    const e2 = new THREE.Euler();
    cards.forEach((c, i) => {
      e2.set(c.tilt, c.rotY, 0); q.setFromEuler(e2);
      p3.set(c.u, c.y, c.v); s3.set(c.w, c.h, 1);
      mtx.compose(p3, q, s3); inst2.setMatrixAt(i, mtx);
      const t = c.tone; col.setRGB(0.86 + t * 0.24, 0.94 + t * 0.12, 0.82 + (1 - t) * 0.12); inst2.setColorAt(i, col);
    });
    inst2.instanceMatrix.needsUpdate = true; if (inst2.instanceColor) inst2.instanceColor.needsUpdate = true;
    inst2.frustumCulled = false;
    add(inst2);
  }

  // ── 13) CC0 GLB 식생 인스턴싱 (모델별 1 InstancedMesh) ──────────────────────────────────
  {
    const byModel = new Map();
    for (const it of W.glb) { if (!byModel.has(it.model)) byModel.set(it.model, []); byModel.get(it.model).push(it); }
    const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), p3 = new THREE.Vector3(), s3 = new THREE.Vector3(), e = new THREE.Euler();
    for (const [key, items] of byModel) {
      const model = models && models[key];
      if (!model || !model.geometry) continue;
      const inst = new THREE.InstancedMesh(model.geometry, model.material, items.length);
      inst.name = `tgw-glb-${key}-${items.length}`;
      items.forEach((it, i) => {
        const sc = (it.scale == null ? 1 : it.scale) * (MODEL_SCALE[key] || 1);
        e.set(0, it.rotY || 0, 0); q.setFromEuler(e); p3.set(it.u, it.y, it.v); s3.set(sc, sc, sc);
        mtx.compose(p3, q, s3); inst.setMatrixAt(i, mtx);
      });
      inst.instanceMatrix.needsUpdate = true; inst.frustumCulled = false;
      add(inst);
    }
  }

  // ── 14) 화단 블룸 (계절 색조 3색 인스턴스) ────────────────────────────────────────────
  {
    const geo = new THREE.OctahedronGeometry(1, 0);
    const mats = [bloomMatA, bloomMatB, bloomMatC];
    const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), p3 = new THREE.Vector3(), s3 = new THREE.Vector3(), e = new THREE.Euler();
    for (let ci = 0; ci < 3; ci++) {
      const items = W.blooms.filter((b) => b.c === ci);
      if (!items.length) continue;
      const inst = new THREE.InstancedMesh(geo, mats[ci], items.length);
      inst.name = `tgw-blooms-${ci}-${items.length}`;
      items.forEach((b, i) => {
        e.set(0, (i * 0.7) % 6.28, 0); q.setFromEuler(e); p3.set(b.u, b.y, b.v); s3.set(b.s, b.s * 0.85, b.s);
        mtx.compose(p3, q, s3); inst.setMatrixAt(i, mtx);
      });
      inst.instanceMatrix.needsUpdate = true; inst.frustumCulled = false;
      add(inst);
    }
  }

  // ── 15) 수생식물 (수련·연꽃 패드 · 부들/갈대 잎) ─────────────────────────────────────────
  {
    const pads = W.aquatics.filter((a) => a.kind === 'lily' || a.kind === 'lotus');
    const blades = W.aquatics.filter((a) => a.kind === 'blade');
    const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), p3 = new THREE.Vector3(), s3 = new THREE.Vector3(), e = new THREE.Euler();
    if (pads.length) {
      const geo = new THREE.CircleGeometry(1, 12); geo.rotateX(-Math.PI / 2);
      const inst = new THREE.InstancedMesh(geo, M.lilyPad, pads.length);
      inst.name = 'tgw-aquatic-pads-' + pads.length;
      pads.forEach((p, i) => { e.set(0, p.rot || i * 1.3, 0); q.setFromEuler(e); p3.set(p.u, p.y, p.v); s3.set(p.s, 1, p.s); mtx.compose(p3, q, s3); inst.setMatrixAt(i, mtx); });
      inst.instanceMatrix.needsUpdate = true; inst.frustumCulled = false; add(inst);
    }
    if (blades.length) {
      const geo = new THREE.ConeGeometry(0.05, 1, 4, 1, true); geo.translate(0, 0.5, 0);
      const inst = new THREE.InstancedMesh(geo, M.leafReed, blades.length);
      inst.name = 'tgw-aquatic-blades-' + blades.length;
      blades.forEach((p, i) => { e.set(0, p.rot || i * 1.7, 0); q.setFromEuler(e); p3.set(p.u, p.y, p.v); s3.set(1.1, p.h, 1.1); mtx.compose(p3, q, s3); inst.setMatrixAt(i, mtx); });
      inst.instanceMatrix.needsUpdate = true; inst.frustumCulled = false; add(inst);
    }
  }

  // ── 16) 전통 석등 10기 · 평상 2 · 벤치 8 · 볼라드 몸체 ─────────────────────────────────────
  {
    const g = new THREE.Group(); g.name = 'tgw-lanterns-props';
    for (const l of W.lanterns) {
      const y = l.y, ry = l.rotY || 0;
      addBox(g, copingMat, 0.66, 0.16, 0.66, l.u, y + 0.08, l.v, { tile: 1.2, ry, name: 'tgw-lantern-base' });
      addCyl(g, copingMat, 0.11, 0.14, 0.66, l.u, y + 0.16 + 0.33, l.v, { radial: 8, tile: 1.2, name: 'tgw-lantern-post' });
      addBox(g, trimMat, 0.52, 0.10, 0.52, l.u, y + 0.87, l.v, { tile: 1.2, ry, name: 'tgw-lantern-shelf' });
      for (const su of [-1, 1]) for (const sv of [-1, 1]) {
        const ox = su * 0.19, oz = sv * 0.19;
        const wu = l.u + ox * Math.cos(ry) + oz * Math.sin(ry), wv = l.v - ox * Math.sin(ry) + oz * Math.cos(ry);
        addBox(g, trimMat, 0.065, 0.44, 0.065, wu, y + 1.14, wv, { tile: 1.0, ry, name: 'tgw-lantern-pillar' });
      }
      const roof = new THREE.Mesh(new THREE.ConeGeometry(0.47, 0.32, 4, 1), copingMat);
      roof.position.set(l.u, y + 1.60, l.v); roof.rotation.y = ry + Math.PI / 4; roof.name = 'tgw-lantern-roof'; g.add(roof);
      const fin = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), trimMat);
      fin.position.set(l.u, y + 1.80, l.v); fin.name = 'tgw-lantern-finial'; g.add(fin);
    }
    for (const b of W.benches) {
      const ry = b.rotY || 0, y = b.y;
      addBox(g, M.wood, b.len, 0.11, b.depth, b.u, y + b.h - 0.055, b.v, { tile: 1.4, ry, name: 'tgw-bench-top' });
      for (const su of [-1, 1]) for (const sv of [-1, 1]) {
        const ox = su * (b.len / 2 - 0.16), oz = sv * (b.depth / 2 - 0.10);
        const wu = b.u + ox * Math.cos(ry) + oz * Math.sin(ry), wv = b.v - ox * Math.sin(ry) + oz * Math.cos(ry);
        addBox(g, M.woodDark, 0.13, b.h - 0.11, 0.13, wu, y + (b.h - 0.11) / 2, wv, { tile: 1.1, ry, name: 'tgw-bench-leg' });
      }
    }
    for (const p of W.platforms) {
      const y = p.y, cx = p.u, cz = p.v;
      addBox(g, M.wood, p.w, 0.10, p.d, cx, y + p.h - 0.05, cz, { tile: 1.4, ry: p.rotY || 0, name: 'tgw-platform-top' });
      for (let k = 1; k * 0.5 < p.d - 0.25; k++) addBox(g, M.woodDark, p.w - 0.08, 0.012, 0.05, cx, y + p.h + 0.006, cz - p.d / 2 + k * 0.5, { tile: 1.2, name: 'tgw-platform-joint' });
      for (const su of [-1, 1]) for (const sv of [-1, 1]) addBox(g, M.woodDark, 0.16, p.h - 0.10, 0.16, cx + su * (p.w / 2 - 0.14), y + (p.h - 0.10) / 2, cz + sv * (p.d / 2 - 0.14), { tile: 1.1, name: 'tgw-platform-leg' });
    }
    for (const b of W.bollards) {
      addCyl(g, M.steelDark, 0.055, 0.07, 0.70, b.u, b.y + 0.35, b.v, { radial: 8, tile: 1.1, name: 'tgw-bollard' });
      addCyl(g, copingMat, 0.11, 0.11, 0.05, b.u, b.y + 0.025, b.v, { radial: 8, tile: 1.1, name: 'tgw-bollard-base' });
    }
    add(g);
  }

  // ── 17) 야간 발광 (석등 불빛 · 볼라드 캡 · 벽면 간접등 · 계단 스텝 LED) ─────────────────────
  {
    const g = new THREE.Group(); g.name = 'tgw-night';
    for (const l of W.lanterns) {
      addBox(g, glowMat, 0.34, 0.40, 0.34, l.u, l.y + 1.13, l.v, { tile: 0.8, ry: l.rotY || 0, name: 'tgw-lantern-light' });
      const w = tgWorld(l.u, l.v); lightPoints.push([r3n(w[0]), r3n(l.y + 1.36), r3n(w[1])]);
    }
    for (const b of W.bollards) {
      addBox(g, glowMat, 0.13, 0.11, 0.13, b.u, b.y + 0.63, b.v, { tile: 0.8, name: 'tgw-bollard-glow' });
      const w = tgWorld(b.u, b.v); lightPoints.push([r3n(w[0]), r3n(b.y + 0.72), r3n(w[1])]);
    }
    for (const wl of W.wallLights) {
      const alongV = wl.face === '+u' || wl.face === '-u';
      addBox(g, ledMat, alongV ? 0.10 : 0.46, 0.10, alongV ? 0.46 : 0.10, wl.u, wl.y, wl.v, { tile: 0.9, name: 'tgw-wall-light' });
      const w = tgWorld(wl.u, wl.v); lightPoints.push([r3n(w[0]), r3n(wl.y + 0.25), r3n(w[1])]);
    }
    for (const l of ledBoxes) addBox(g, ledMat, l.w, l.h, l.d, l.u, l.y, l.v, { tile: 0.8, name: 'tgw-step-led' });
    // 계단 LED 대표 점 (야간 Points)
    for (const [u, y, v] of [[0, 13.72, -48.6], [0, 11.5, -44.7], [0, 9.32, -39.9], [-29.6, 13.65, -73.0], [-25.5, 11.3, -73.0], [-21.3, 9.32, -73.0]]) {
      const w = tgWorld(u, v); lightPoints.push([r3n(w[0]), r3n(y), r3n(w[1])]);
    }
    add(g);
  }

  // ── 18) 담쟁이 덩굴 카드 인스턴스 ───────────────────────────────────────────────────────
  {
    const ivyTex = makeIvyTexture();
    const ivyMat = new THREE.MeshStandardMaterial({ map: ivyTex, alphaTest: 0.36, side: THREE.DoubleSide, roughness: 0.9, metalness: 0.0 });
    ivyMat.name = 'tgw-ivy-vine';
    const list = W.vines;
    if (list.length) {
      const inst = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), ivyMat, list.length);
      inst.name = `tgw-vines-${list.length}`;
      const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), p3 = new THREE.Vector3(), s3 = new THREE.Vector3(), e = new THREE.Euler();
      const col = new THREE.Color();
      list.forEach((it, i) => {
        e.set(0, it.ry, 0); q.setFromEuler(e); p3.set(it.u, it.y, it.v); s3.set(it.w, it.h, 1);
        mtx.compose(p3, q, s3); inst.setMatrixAt(i, mtx);
        inst.setColorAt(i, col.setRGB(it.tint[0], it.tint[1], it.tint[2]));
      });
      inst.instanceMatrix.needsUpdate = true; if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
      inst.frustumCulled = false;
      add(inst);
    }
  }

  // 전체 정적 메시를 재질별 1메시로 병합 (단일 struct 루트 — 드로우콜 최소화) · 수면/폭포/포말은 renderOrder 복원
  mergeStatic(struct);
  struct.traverse((o) => {
    if (!o.isMesh) return;
    if (o.material === pondMat) o.renderOrder = 1;
    else if (o.material === fallMat) o.renderOrder = 2;
    else if (o.material === foamMat) o.renderOrder = 3;
  });
  group.add(struct);

  function update(t) {
    fallMat.uniforms.uTime.value = t;
    foamMat.opacity = 0.42 + 0.16 * Math.sin(t * 5.2) + 0.08 * Math.sin(t * 8.7);
  }
  function r3n(v) { return +v.toFixed(3); }

  const materials = {
    culmMat, leafMat, pondMat, floorMat, wallMat, glowMat, ledMat, foamMat, fallMat, leafTex,
    bloomMatA, bloomMatB, bloomMatC, gravelMat,
  };
  root.userData = { kind: 'timeGardenWest', layout: W, lightPoints, materials, update };
  const publicGroup = root;
  publicGroup.name = 'zones-timeGardenWest';
  return { group: publicGroup, update, lightPoints, materials };
}
