// 선유도 v2 — 5단계: 「시간의 정원 서측 통합 지하 정원(timeGardenWest)」 Three.js 빌더
//  · 형상·배치는 timeGardenWestLayout.js 가 단일 계산. 여기서는 메시·인스턴싱만 전개한다.
//  · 구성: 지하 바닥(y 9.20 · 전 구역) · 노출 콘크리트 옹벽(9.20→13.84 · 코핑) + 지상 난간 · 서측 하강 계단(30단 + 양측 난간)
//          · 시간의 정원 둘레 산책로 아래 포털(천장 슬래브 + 상인방)
//          · 위층 육교 연장부(곡선 전망 발코니/보드워크 13.90 · 전망대 · 지하 바닥까지 내려서는 기둥)
//          · 작은 폭포(13.80 → 9.50) · 계단식 실개천 · 연못 · 디딤돌 · 작은 목교
//          · 남서 한 구역 대나무길(클러스터 34) · 전통 석등 4기(밤 점등) · 목재 평상 3기 · 이끼 바위 · 고사리 · 수생식물
//  · 시즌·야간 연동: 재질 userData.seasonRole ('bambooCulm' | 'bambooLeaf' | 'pondWater' | 'tgwFloor') · userData.nightGlow

import * as THREE from 'three';
import { addBox, addCyl, addBeam, mergeStatic } from '../buildings/buildKit.js';
import { DECK_Y, DECK_HW } from './timeGardenWestLayout.js';
import { tgWorld } from '../terrain/timeGardenShape.js';
import { inWestPit } from '../terrain/westGardenShape.js';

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
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(la);
        ctx.fillStyle = `hsl(${hue.toFixed(0)}, ${sat.toFixed(0)}%, ${lit.toFixed(0)}%)`;
        ctx.beginPath(); ctx.ellipse(ll * 0.45, 0, ll * 0.52, ll * 0.115, 0, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.userData.seasonRedraw = draw;
  draw({ hue0: 82, hueSpan: 36, sat0: 42, satSpan: 22, lit0: 32, litSpan: 22, branchH: 70, branchS: 32, branchL: 28 });
  tex.needsUpdate = true;
  return tex;
}

// ── 지하 정원 바닥 텍스처 (노출 콘크리트 판석 + 물때·이끼 얼룩 · 절차적 캔버스) ─────────────────
function makePitFloorTexture() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = '#8d9184';
  g.fillRect(0, 0, 512, 512);
  let s = 424242;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  // 큰 판석 줄눈 (4×4 · 2 m 격자 → 타일 8 m)
  g.strokeStyle = 'rgba(60,64,58,0.45)';
  g.lineWidth = 2;
  for (let k = 0; k <= 4; k++) {
    const p = (k / 4) * 512;
    g.beginPath(); g.moveTo(p, 0); g.lineTo(p, 512); g.stroke();
    g.beginPath(); g.moveTo(0, p); g.lineTo(512, p); g.stroke();
  }
  // 이끼·물때 얼룩
  for (let i = 0; i < 190; i++) {
    const x = rnd() * 512, y = rnd() * 512, r = 14 + rnd() * 60;
    const grd = g.createRadialGradient(x, y, 1, x, y, r);
    const moss = rnd() < 0.55;
    grd.addColorStop(0, moss ? 'rgba(96,116,72,0.30)' : 'rgba(70,76,70,0.22)');
    grd.addColorStop(1, 'rgba(90,100,80,0)');
    g.fillStyle = grd;
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  // 미세 결
  for (let i = 0; i < 900; i++) {
    g.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(30,34,30,0.07)';
    g.fillRect(rnd() * 512, rnd() * 512, 1.5, 1.5);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1 / 8, 1 / 8);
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
    float wob = sin(y * 11.0 - uTime * 4.2 + x * 5.0) * 0.6 + sin(y * 23.0 - uTime * 6.5) * 0.4;
    float streak = smoothstep(0.15, 0.95, sin(x * 34.0 + wob * 1.4) * 0.5 + 0.5);
    float flow = fract(y * 2.6 - uTime * 1.55 + sin(x * 15.0) * 0.10);
    float fall = smoothstep(0.0, 0.30, flow) * smoothstep(1.0, 0.55, flow);
    float edge = smoothstep(0.0, 0.16, x) * smoothstep(1.0, 0.84, x);
    vec3 col = mix(uTint * 0.82, vec3(1.0), streak * 0.85);
    float a = (0.50 + 0.42 * streak) * mix(0.62, 1.0, fall) * edge;
    a = max(a, edge * smoothstep(0.20, 0.0, y) * 0.92);
    gl_FragColor = vec4(col, clamp(a, 0.0, 1.0));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

function tangentAt(pts, i) {
  const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const l = Math.hypot(dx, dz) || 1;
  return [dx / l, dz / l];
}

// 중심선 pts([[x,z]...]) 를 따라 폭 width 로 띠(윗면 + 측면 + 아랫면) 지오메트리
function ribbonGeo(pts, width, yTop, thick, tile, yBottomFn) {
  const pos = [], uv = [], nor = [], idx = [];
  const hw = width / 2;
  let acc = 0;
  const rows = [];
  for (let i = 0; i < pts.length; i++) {
    const t = tangentAt(pts, i);
    const nx = -t[1], nz = t[0];
    if (i > 0) acc += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    const l = [pts[i][0] + nx * hw, pts[i][1] + nz * hw];
    const r = [pts[i][0] - nx * hw, pts[i][1] - nz * hw];
    rows.push({ c: pts[i], l, r, nx, nz, s: acc });
  }
  const pushQuad = (a, b, c, d, n) => {
    const base = pos.length / 3;
    pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2], d[0], d[1], d[2]);
    for (let k = 0; k < 4; k++) nor.push(n[0], n[1], n[2]);
    uv.push(a[3], a[4], b[3], b[4], c[3], c[4], d[3], d[4]);
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  };
  for (let i = 0; i < rows.length - 1; i++) {
    const a = rows[i], b = rows[i + 1];
    const ya = yTop, yb = yTop;
    const yLos = yBottomFn ? yBottomFn(a.c) : yTop - thick;
    const yLosB = yBottomFn ? yBottomFn(b.c) : yTop - thick;
    const ua = a.s / tile, ub = b.s / tile, vw = width / tile;
    pushQuad([a.l[0], ya, a.l[1], ua, 0], [a.r[0], ya, a.r[1], ua, vw], [b.r[0], yb, b.r[1], ub, vw], [b.l[0], yb, b.l[1], ub, 0], [0, 1, 0]);
    pushQuad([a.l[0], yLos, a.l[1], ua, 0], [a.l[0], ya, a.l[1], ua, thick / tile], [b.l[0], yb, b.l[1], ub, thick / tile], [b.l[0], yLosB, b.l[1], ub, 0], [a.nx, 0, a.nz]);
    pushQuad([a.r[0], ya, a.r[1], ua, 0], [a.r[0], yLos, a.r[1], ua, thick / tile], [b.r[0], yLosB, b.r[1], ub, thick / tile], [b.r[0], yb, b.r[1], ub, 0], [-a.nx, 0, -a.nz]);
    pushQuad([a.r[0], yLos, a.r[1], ua, 0], [a.l[0], yLos, a.l[1], ua, vw], [b.l[0], yLosB, b.l[1], ub, vw], [b.r[0], yLosB, b.r[1], ub, 0], [0, -1, 0]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

function trimPolyline(pts, cuts, startCut, endCut) {
  let a = pts.slice();
  const near = (p, c, r) => Math.hypot(p[0] - c[0], p[1] - c[1]) < r;
  let changed = true;
  while (changed && a.length > 2) {
    changed = false;
    for (let i = 0; i < cuts.length; i++) {
      const c = cuts[i];
      if (near(a[0], c.pt, c.r)) { a.shift(); changed = true; }
      else if (near(a[a.length - 1], c.pt, c.r)) { a.pop(); changed = true; }
    }
  }
  if (startCut > 0 && a.length > 2) {
    let acc = 0;
    for (let i = 1; i < a.length; i++) {
      const d = Math.hypot(a[i][0] - a[i - 1][0], a[i][1] - a[i - 1][1]);
      if (acc + d > startCut) {
        const t = (startCut - acc) / d;
        a[0] = [a[i - 1][0] + (a[i][0] - a[i - 1][0]) * t, a[i - 1][1] + (a[i][1] - a[i - 1][1]) * t];
        break;
      }
      acc += d;
      if (i === a.length - 1) a = a.slice(-2);
    }
  }
  if (endCut > 0 && a.length > 2) {
    let acc = 0;
    for (let i = a.length - 2; i >= 0; i--) {
      const d = Math.hypot(a[i + 1][0] - a[i][0], a[i + 1][1] - a[i][1]);
      if (acc + d > endCut) {
        const t = (endCut - acc) / d;
        const q = [a[i + 1][0] + (a[i][0] - a[i + 1][0]) * t, a[i + 1][1] + (a[i][1] - a[i + 1][1]) * t];
        a = a.slice(0, i + 1); a.push(q);
        break;
      }
      acc += d;
    }
  }
  const out = [a[0]];
  for (let i = 1; i < a.length; i++) {
    const q = out[out.length - 1];
    if (Math.hypot(a[i][0] - q[0], a[i][1] - q[1]) > 1e-3) out.push(a[i]);
  }
  return out;
}

// 수면용 평평한 띠 지오메트리 (윗면만)
function flatStripGeo(pts, width, y, tile) {
  const pos = [], uv = [], idx = [];
  const hw = width / 2;
  let acc = 0;
  for (let i = 0; i < pts.length; i++) {
    const t = tangentAt(pts, i);
    const nx = -t[1], nz = t[0];
    if (i > 0) acc += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    pos.push(pts[i][0] + nx * hw, y, pts[i][1] + nz * hw, pts[i][0] - nx * hw, y, pts[i][1] - nz * hw);
    uv.push(acc / tile, 0, acc / tile, width / tile);
    if (i > 0) { const k = (i - 1) * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

export function buildTimeGardenWest(layout, models, M) {
  const W = layout;
  const group = new THREE.Group();
  group.name = 'zones-timeGardenWest';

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
  const pathMat = M.soil.clone();
  pathMat.color = new THREE.Color('#b08a66');
  pathMat.name = 'tgw-path-clay';
  const floorMat = new THREE.MeshStandardMaterial({ map: makePitFloorTexture(), color: '#a9ad9c', roughness: 0.92, metalness: 0.02 });
  floorMat.name = 'tgw-pit-floor';
  floorMat.userData.seasonRole = 'tgwFloor';
  const wallMat = M.concrete.clone();
  wallMat.name = 'tgw-pit-wall';
  const copingMat = M.graniteDark.clone();
  copingMat.name = 'tgw-pit-coping';
  const rockMat = M.concreteDark.clone();
  rockMat.color = new THREE.Color('#9fa29b');
  rockMat.name = 'tgw-rock-stone';
  const glowMat = new THREE.MeshStandardMaterial({ color: '#ffeccb', emissive: new THREE.Color('#ffd08a'), emissiveIntensity: 0.42, roughness: 0.4, metalness: 0.0 });
  glowMat.name = 'tgw-lantern-glow';
  glowMat.userData.nightGlow = { day: 0.42, night: 2.6 };
  const foamMat = new THREE.MeshBasicMaterial({ map: makeFoamTexture(), transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending });
  foamMat.name = 'tgw-fall-foam';
  const fallMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uTint: { value: new THREE.Color('#bfe0f2') } },
    vertexShader: WATERFALL_VERT, fragmentShader: WATERFALL_FRAG,
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
  });
  fallMat.name = 'tgw-waterfall';
  fallMat.userData.seasonRole = 'waterfallTint';

  const pit = W.pit, stairs = W.stairs, water = W.water, bw = W.boardwalk;
  const FLOOR = pit.floorY;

  // ── 1) 지하 정원 바닥 (폴리곤 ShapeGeometry · y 9.20) ──────────────────────────
  {
    const shape = new THREE.Shape();
    pit.polygon.forEach((p, i) => { if (i === 0) shape.moveTo(p[0], -p[1]); else shape.lineTo(p[0], -p[1]); });
    shape.closePath();
    const geo = new THREE.ShapeGeometry(shape);
    const m = new THREE.Mesh(geo, floorMat);
    m.rotation.x = -Math.PI / 2;
    m.position.y = FLOOR;
    m.name = 'tgw-pit-floor';
    m.receiveShadow = true;
    group.add(m);
  }

  // ── 2) 외곽 옹벽(9.20 → 13.84) + 코핑 ──────────────────────────────────────────
  {
    const g = new THREE.Group(); g.name = 'tgw-pit-walls';
    const t = pit.wallT, bodyTop = pit.wallBodyTopY, topY = pit.wallTopY, copingH = pit.copingH;
    for (const e of W.wallEdges) {
      if (e.kind === 'open') continue;
      const mx = (e.a[0] + e.b[0]) / 2, mz = (e.a[1] + e.b[1]) / 2;
      const cx = mx + e.nx * (t / 2), cz = mz + e.nz * (t / 2);
      if (e.kind === 'portal') {
        // 통로 좌우 벽 — 둘레 산책로(하부 13.45) 아래 천장 슬래브(13.44)까지만
        const h = 13.44 - FLOOR;
        addBox(g, wallMat, e.len + t, h, t, cx, FLOOR + h / 2, cz, { tile: 2.4, ry: e.ry, name: 'tgw-portal-wall' });
      } else {
        const h = bodyTop - FLOOR;
        // 모서리 채움(+t): 길이 방향 양 끝을 t/2 씩 연장
        addBox(g, wallMat, e.len + t, h, t, cx, FLOOR + h / 2, cz, { tile: 2.4, ry: e.ry, name: 'tgw-pit-wall' });
        // 물때 띠(하단 0.55 m — 짙은 콘크리트)
        addBox(g, M.concreteDark, e.len + t + 0.02, 0.55, t + 0.03, cx, FLOOR + 0.275, cz, { tile: 2.0, ry: e.ry, name: 'tgw-wall-damp' });
        // 코핑(화강암 0.58 폭 × 0.10)
        const cw = t + 0.13;
        addBox(g, copingMat, e.len + cw, copingH, cw, cx, bodyTop + copingH / 2, cz, { tile: 2.0, ry: e.ry, name: 'tgw-pit-coping' });
      }
    }
    // 지상 추락방지 난간 — 옹벽 코핑 위(13.84) · 높이 1.05 · 계단 입구는 열어 둔다
    for (const r of W.rimRail) {
      const dx = r.b[0] - r.a[0], dz = r.b[1] - r.a[1], L = Math.hypot(dx, dz);
      if (L < 0.4) continue;
      const postMat = M.steelDark;
      const n = Math.max(1, Math.round(L / 2.2));
      const baseY = r.kind === 'stairCheek' ? topY : topY;
      for (let i = 0; i <= n; i++) {
        const tt = i / n;
        addBox(g, postMat, 0.06, 1.09, 0.06, r.a[0] + dx * tt, baseY + 0.545, r.a[1] + dz * tt, { tile: 1.2, name: 'tgw-rim-rail-post' });
      }
      addBeam(g, M.woodWarm, [r.a[0], baseY + 1.07, r.a[1]], [r.b[0], baseY + 1.07, r.b[1]], 0.085, 0.06, { tile: 1.2, name: 'tgw-rim-rail-hand' });
      addBeam(g, M.steelSilver, [r.a[0], baseY + 0.58, r.a[1]], [r.b[0], baseY + 0.58, r.b[1]], 0.045, 0.04, { tile: 1.2, name: 'tgw-rim-rail-mid' });
    }
    mergeStatic(g);
    group.add(g);
  }

  // ── 3) 서측 하강 계단(30단 · 13.80 → 9.20) + 날개벽 + 양측 난간 + 상·하단 랜딩 ─────────
  {
    const g = new THREE.Group(); g.name = 'tgw-west-stairs';
    const s = stairs, zc = (s.z0 + s.z1) / 2, W_ = s.width;
    // 상단 랜딩(지상 13.80 → 상면 13.82 · 화강암)
    {
      const lm = s.topLanding, len = lm.x1 - lm.x0;
      addBox(g, M.granite, len, 0.20, W_ + 0.4, (lm.x0 + lm.x1) / 2, lm.y - 0.10, zc, { tile: 2.4, name: 'tgw-stair-top-landing' });
    }
    // 디딤판 30단 (콘크리트 · 상면 y = topY − (k+1)·riser)
    for (let k = 0; k < s.steps; k++) {
      const xc = s.topX + (k + 0.5) * s.tread;
      const top = s.topY - (k + 1) * s.riser;
      const bottom = FLOOR - 0.55;
      const h = Math.max(0.2, top - bottom);
      addBox(g, M.granite, s.tread + 0.02, h, W_, xc, top - h / 2, zc, { tile: 2.2, name: 'tgw-stair-step' });
      addBox(g, M.graniteDark, s.tread + 0.02, 0.03, W_, xc, top + 0.012, zc, { tile: 1.4, name: 'tgw-stair-nosing' });
    }
    // 하단 패드(9.20 → 9.24)
    addBox(g, M.granite, s.bottomPadLen + 0.25, 0.16, W_ + 0.3, s.bottomX + s.bottomPadLen / 2, FLOOR + 0.06, zc, { tile: 2.4, name: 'tgw-stair-bottom-pad' });
    // 계단 슬롯 양측 날개벽 (발치 9.20 → 코핑 13.84)
    for (const zz of [s.z0, s.z1]) {
      const zcWall = zz + (zz === s.z0 ? -0.18 : 0.18);
      const h = pit.wallBodyTopY - FLOOR;
      addBox(g, wallMat, s.run + 0.3, h, 0.36, s.topX + s.run / 2 - 0.05, FLOOR + h / 2, zcWall, { tile: 2.2, name: 'tgw-stair-cheek' });
      addBox(g, copingMat, s.run + 0.42, pit.copingH, 0.52, s.topX + s.run / 2 - 0.05, pit.wallBodyTopY + pit.copingH / 2, zcWall, { tile: 2.0, name: 'tgw-stair-cheek-coping' });
      // 난간 (기둥 + 경사 손잡이)
      const n = 6;
      for (let i = 0; i <= n; i++) {
        const tt = i / n;
        const x = s.topX + 0.1 + tt * (s.run - 0.2);
        const baseY = s.topY - tt * (s.topY - s.bottomY);
        addBox(g, M.woodDark, 0.09, 1.06, 0.09, x, baseY + 0.53, zz, { tile: 1.2, name: 'tgw-stair-rail-post' });
      }
      for (const hRail of [1.04, 0.56]) {
        addBeam(g, M.woodDark, [s.topX + 0.08, s.topY + hRail, zz], [s.bottomX - 0.02, s.bottomY + hRail, zz], 0.075, 0.07, { tile: 1.2, name: 'tgw-stair-rail' });
      }
    }
    mergeStatic(g);
    group.add(g);
  }

  // ── 4) 포털 — 시간의 정원 둘레 산책로 아래 통로(천장 슬래브 + 상인방) ───────────────────
  {
    const g = new THREE.Group(); g.name = 'tgw-portal';
    const P = W.portal, tgRot = P.tgRot;
    const c1 = tgWorld(P.ceil.u, P.ceil.v);
    addBox(g, wallMat, P.ceil.lenU, P.ceil.thick, P.ceil.lenV, c1[0], P.ceil.topY - P.ceil.thick / 2, c1[1], { tile: 2.4, ry: tgRot, name: 'tgw-portal-ceiling' });
    const c2 = tgWorld(P.lintel.u, P.lintel.v);
    const lh = P.lintel.y1 - P.lintel.y0;
    addBox(g, M.concreteDark, P.lintel.lenU, lh, P.lintel.lenV, c2[0], P.lintel.y0 + lh / 2, c2[1], { tile: 2.2, ry: tgRot, name: 'tgw-portal-lintel' });
    // 상인방 하단 모서리 화강암 띠 (문틀 느낌)
    addBox(g, copingMat, P.lintel.lenU + 0.1, 0.10, 0.10, c2[0], P.lintel.y0 - 0.04, c2[1], { tile: 1.8, ry: tgRot, name: 'tgw-portal-lintel-trim' });
    mergeStatic(g);
    group.add(g);
  }

  // ── 5) 곡선 전망 발코니 · 보드워크(가로 육교 연장부) · 전망대 (지하 정원 위 13.90) ─────────
  {
    const g = new THREE.Group(); g.name = 'tgw-boardwalk';
    const node = bw.balcony[bw.balcony.length - 1];
    const cuts = [{ pt: node, r: 1.35 }];
    const br1 = trimPolyline(bw.balcony, cuts, 0.9, 0);
    const br2 = trimPolyline(bw.returnArc, cuts, 0, 0.9);
    const br3 = trimPolyline(bw.westSpan, cuts, 0, 0);
    const deckMat = M.wood;
    for (const [pts, nm] of [[br1, 'tgw-deck-balcony'], [br2, 'tgw-deck-return'], [br3, 'tgw-deck-westspan']]) {
      if (pts.length < 2) continue;
      const geo = ribbonGeo(pts, DECK_HW * 2, DECK_Y, 0.14, 1.6);
      const m = new THREE.Mesh(geo, deckMat); m.name = nm; g.add(m);
    }
    {
      const geo = new THREE.CylinderGeometry(1.75, 1.75, 0.16, 24, 1, false);
      const uvA = geo.attributes.uv;
      for (let i = 0; i < uvA.count; i++) uvA.setXY(i, uvA.getX(i) * 6, uvA.getY(i) * 1.5);
      const m = new THREE.Mesh(geo, deckMat);
      m.position.set(node[0], DECK_Y - 0.08, node[1]);
      m.name = 'tgw-deck-node';
      g.add(m);
    }
    // 전망대 데크
    {
      const ov = bw.overlook;
      addBox(g, deckMat, ov.len, 0.18, ov.wid, ov.x, DECK_Y - 0.09, ov.z, { tile: 1.6, ry: -ov.rot, name: 'tgw-overlook-deck' });
      const c = Math.cos(ov.rot), s = Math.sin(ov.rot);
      const corner = (lu, lv) => [ov.x + lu * c + lv * s, ov.z - lu * s + lv * c];
      const hl = ov.len / 2 - 0.08, hw = ov.wid / 2 - 0.08;
      const sides = [
        [corner(hl, -hw), corner(hl, hw)],
        [corner(-hl, -hw), corner(hl, -hw)],
        [corner(-hl, hw), corner(hl, hw)],
      ];
      for (const [a, b] of sides) {
        const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const nPost = Math.max(2, Math.round(L / 1.3));
        for (let i = 0; i <= nPost; i++) {
          const t = i / nPost;
          addBox(g, M.woodDark, 0.08, 1.05, 0.08, a[0] + (b[0] - a[0]) * t, DECK_Y + 0.525, a[1] + (b[1] - a[1]) * t, { tile: 1.0, name: 'tgw-overlook-post' });
        }
        addBeam(g, M.steelSilver, [a[0], DECK_Y + 1.04, a[1]], [b[0], DECK_Y + 1.04, b[1]], 0.07, 0.06, { tile: 1.0, name: 'tgw-overlook-rail' });
        addBeam(g, M.steelSilver, [a[0], DECK_Y + 0.56, a[1]], [b[0], DECK_Y + 0.56, b[1]], 0.045, 0.045, { tile: 1.0, name: 'tgw-overlook-mid' });
      }
      for (const [lu, lv] of [[-hl, -hw], [hl, -hw], [-hl, hw], [hl, hw]]) {
        const p = corner(lu, lv);
        const baseY = inWestPit(p[0], p[1]) ? FLOOR - 0.1 : pit.rimY - 0.4;
        const h = DECK_Y - 0.2 - baseY;
        addCyl(g, M.steelDark, 0.13, 0.15, h, p[0], baseY + h / 2, p[1], { radial: 8, tile: 1.6, name: 'tgw-overlook-column' });
      }
    }
    // 발코니 난간 + 지지 기둥 (세 폴리라인 · 지하 바닥까지 내려서는 기둥)
    for (const [pts, nm] of [[br1, 'balcony'], [br2, 'return'], [br3, 'westspan']]) {
      if (pts.length < 2) continue;
      for (const side of [-1, 1]) {
        let acc = 0;
        for (let i = 0; i < pts.length; i++) {
          const t = tangentAt(pts, i);
          const nx = -t[1] * side, nz = t[0] * side;
          const px = pts[i][0] + nx * (DECK_HW - 0.06), pz = pts[i][1] + nz * (DECK_HW - 0.06);
          if (i === 0) { addBox(g, M.woodDark, 0.08, 1.05, 0.08, px, DECK_Y + 0.525, pz, { tile: 1.0, name: 'tgw-deck-post-' + nm }); continue; }
          const q = pts[i - 1];
          acc += Math.hypot(pts[i][0] - q[0], pts[i][1] - q[1]);
          if (acc >= 1.9 || i === pts.length - 1) {
            acc = 0;
            addBox(g, M.woodDark, 0.08, 1.05, 0.08, px, DECK_Y + 0.525, pz, { tile: 1.0, name: 'tgw-deck-post-' + nm });
          }
        }
        for (const hRail of [1.04, 0.56]) {
          const line = pts.map((p, i) => {
            const t = tangentAt(pts, i);
            return [p[0] - t[1] * side * (DECK_HW - 0.06), DECK_Y + hRail, p[1] + t[0] * side * (DECK_HW - 0.06)];
          });
          for (let i = 0; i < line.length - 1; i++) {
            addBeam(g, hRail > 1 ? M.woodWarm : M.steelSilver, line[i], line[i + 1], hRail > 1 ? 0.085 : 0.045, hRail > 1 ? 0.07 : 0.045, { tile: 1.0, name: 'tgw-deck-rail-' + nm });
          }
        }
      }
      let acc = 0;
      for (let i = 0; i < pts.length; i++) {
        if (i > 0) acc += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
        if (i === 0 || acc >= 4.6 || i === pts.length - 1) {
          if (i !== 0) acc = 0;
          const t = tangentAt(pts, i);
          for (const side of [-1, 1]) {
            const px = pts[i][0] - t[1] * side * (DECK_HW - 0.25), pz = pts[i][1] + t[0] * side * (DECK_HW - 0.25);
            const baseY = inWestPit(px, pz) ? FLOOR - 0.1 : pit.rimY - 0.4;
            const h = DECK_Y - 0.14 - baseY;
            addCyl(g, M.steelDark, 0.095, 0.11, h, px, baseY + h / 2, pz, { radial: 8, tile: 1.6, name: 'tgw-deck-column' });
          }
        }
      }
    }
    for (const pts of [br1, br2, br3]) {
      if (pts.length < 2) continue;
      for (let i = 0; i < pts.length - 1; i++) {
        addBeam(g, M.woodDark, [pts[i][0], DECK_Y - 0.20, pts[i][1]], [pts[i + 1][0], DECK_Y - 0.20, pts[i + 1][1]], 0.16, 0.16, { tile: 1.4, name: 'tgw-deck-beam' });
      }
    }
    mergeStatic(g);
    group.add(g);
  }

  // ── 6) 지하 바닥 오솔길 + 징검다리·디딤돌 ────────────────────────────────────────
  {
    const g = new THREE.Group(); g.name = 'tgw-paths';
    for (const p of W.paths) {
      const geo = ribbonGeo(p.pts, p.width, FLOOR + 0.045, 0.07, 1.4);
      const m = new THREE.Mesh(geo, pathMat);
      m.name = 'tgw-path-' + p.id;
      g.add(m);
    }
    group.add(g);
    const stones = W.flagstones.concat(W.stepping.map((s) => ({ x: s.x, z: s.z, y: s.y, r: s.r, ry: s.ry, surface: 'stepping' })));
    if (stones.length) {
      const geo = new THREE.CylinderGeometry(1, 1, 1, 9);
      const inst = new THREE.InstancedMesh(geo, M.graniteDark, stones.length);
      inst.name = 'tgw-flagstones-' + stones.length;
      const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), p3 = new THREE.Vector3(), s3 = new THREE.Vector3(), e = new THREE.Euler();
      stones.forEach((s, i) => {
        e.set(0, s.ry || 0, 0); q.setFromEuler(e);
        p3.set(s.x, s.y - 0.026, s.z);
        const h = s.surface === 'stepping' ? 0.10 : 0.05;
        s3.set(s.r, h, s.r * 0.82);
        mtx.compose(p3, q, s3);
        inst.setMatrixAt(i, mtx);
      });
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      group.add(inst);
    }
  }

  // ── 7) 수경: 연못 · 물웅덩이 · 계단식 실개천 · 폭포 물줄기 · 포말 · 목교 ──────────────
  let foamMesh = null;
  {
    const g = new THREE.Group(); g.name = 'tgw-water';
    // 연못 (회전 타원 팬)
    const P = water.pond;
    const pos = [], uv = [], idx = [];
    pos.push(P.x, P.y, P.z); uv.push(P.x / 3, P.z / 3);
    const co = Math.cos(P.rot || 0), si = Math.sin(P.rot || 0);
    for (let i = 0; i < 44; i++) {
      const th = (i / 44) * Math.PI * 2;
      const lu = Math.cos(th) * P.rx, lv = Math.sin(th) * P.rz;
      const x = P.x + lu * co - lv * si, z = P.z + lu * si + lv * co;
      pos.push(x, P.y, z); uv.push(x / 3, z / 3);
    }
    for (let i = 0; i < 44; i++) idx.push(0, 1 + ((i + 1) % 44), 1 + i);
    const pg = new THREE.BufferGeometry();
    pg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    pg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    pg.setIndex(idx); pg.computeVertexNormals();
    const pm = new THREE.Mesh(pg, pondMat); pm.name = 'tgw-pond'; pm.renderOrder = 1; g.add(pm);
    // 폭포 물웅덩이
    const S = water.splash;
    const sg = new THREE.CircleGeometry(S.r, 26);
    const suv = sg.attributes.uv; for (let i = 0; i < suv.count; i++) suv.setXY(i, suv.getX(i) * S.r * 2 / 3, suv.getY(i) * S.r * 2 / 3);
    const sm = new THREE.Mesh(sg, pondMat); sm.rotation.x = -Math.PI / 2; sm.position.set(S.x, S.y, S.z); sm.name = 'tgw-splash-pool'; sm.renderOrder = 1; g.add(sm);
    // 계단식 실개천 — 수면 높이별 2단
    const st = water.stream;
    const hi = st.filter((p) => p.y >= 9.495 && p.x > S.x + S.r - 0.4).map((p) => [p.x, p.z]);
    const lo = st.filter((p) => p.y < 9.495).map((p) => [p.x, p.z]);
    // 위쪽 단(첫 점은 물웅덩이 안쪽에서 시작)
    const hiPts = [[S.x + S.r - 0.3, S.z], ...hi];
    if (hiPts.length >= 2) {
      const m1 = new THREE.Mesh(flatStripGeo(hiPts, water.streamHalfW * 2, 9.50, 1.2), pondMat);
      m1.name = 'tgw-stream-upper'; m1.renderOrder = 1; g.add(m1);
    }
    if (lo.length >= 2) {
      const m2 = new THREE.Mesh(flatStripGeo(lo, water.streamHalfW * 2, 9.48, 1.2), pondMat);
      m2.name = 'tgw-stream-lower'; m2.renderOrder = 1; g.add(m2);
    }
    // 단차 돌턱 (실개천 9.50 → 9.48 · 0.02 m 소폭)
    {
      const w0 = st[2], w1 = st[3];
      const cx = (w0.x + w1.x) / 2, cz = (w0.z + w1.z) / 2;
      const dx = w1.x - w0.x, dz = w1.z - w0.z, l = Math.hypot(dx, dz) || 1;
      addBox(g, M.graniteDark, 0.22, 0.26, water.streamHalfW * 2 + 0.1, cx, 9.48 + 0.10, cz, { tile: 1.2, ry: Math.atan2(-dz, dx), name: 'tgw-stream-sill' });
    }
    // 폭포 물줄기 (서벽 앞 커튼 · +x 동쪽을 향함)
    const F = water.waterfall;
    const h = F.topY - F.bottomY;
    const fg = new THREE.PlaneGeometry(F.width, h, 1, 6);
    const fallMesh = new THREE.Mesh(fg, fallMat);
    fallMesh.position.set(F.x, (F.topY + F.bottomY) / 2, F.z);
    fallMesh.rotation.y = Math.PI / 2;
    fallMesh.rotation.x = 0.05;
    fallMesh.name = 'tgw-waterfall-sheet';
    fallMesh.renderOrder = 2;
    g.add(fallMesh);
    // 포말
    const foamG = new THREE.PlaneGeometry(3.0, 2.4);
    foamMesh = new THREE.Mesh(foamG, foamMat);
    foamMesh.rotation.x = -Math.PI / 2;
    foamMesh.position.set(F.x + 0.9, S.y + 0.03, S.z);
    foamMesh.name = 'tgw-waterfall-foam';
    foamMesh.renderOrder = 3;
    g.add(foamMesh);
    group.add(g);

    // 작은 목교 (실개천 횡단)
    const bg = new THREE.Group(); bg.name = 'tgw-stream-bridge';
    const B = water.bridge;
    const bc = [B.x, B.z];
    const ry = -B.rot;
    addBox(bg, M.wood, B.length, 0.10, B.width, bc[0], B.deckY - 0.05, bc[1], { tile: 1.3, ry, name: 'tgw-bridge-deck' });
    for (const sd of [-1, 1]) {
      const offV = sd * (B.width / 2 - 0.09);
      const wx = bc[0] + Math.sin(ry) * offV, wz = bc[1] + Math.cos(ry) * offV;
      addBox(bg, M.woodDark, B.length + 0.2, 0.20, 0.10, wx, B.deckY - 0.20, wz, { tile: 1.2, ry, name: 'tgw-bridge-stringer' });
      for (const e of [-1, 1]) {
        const px = bc[0] + Math.cos(ry) * e * (B.length / 2 - 0.12) + Math.sin(ry) * offV;
        const pz = bc[1] - Math.sin(ry) * e * (B.length / 2 - 0.12) + Math.cos(ry) * offV;
        addBox(bg, M.woodDark, 0.09, 0.92, 0.09, px, B.deckY + 0.46, pz, { tile: 1.0, ry, name: 'tgw-bridge-post' });
      }
      const a0 = [bc[0] + Math.cos(ry) * (-B.length / 2 + 0.12) + Math.sin(ry) * offV, B.deckY + 0.90, bc[1] - Math.sin(ry) * (-B.length / 2 + 0.12) + Math.cos(ry) * offV];
      const a1 = [bc[0] + Math.cos(ry) * (B.length / 2 - 0.12) + Math.sin(ry) * offV, B.deckY + 0.90, bc[1] - Math.sin(ry) * (B.length / 2 - 0.12) + Math.cos(ry) * offV];
      addBeam(bg, M.wood, a0, a1, 0.08, 0.06, { tile: 1.0, name: 'tgw-bridge-handrail' });
    }
    mergeStatic(bg);
    group.add(bg);
  }

  // ── 8) 바위 (인스턴스) ──────────────────────────────────────────────────────
  {
    const geo = new THREE.IcosahedronGeometry(1, 1);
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
      p3.set(r.x, r.y, r.z); s3.set(r.sx, r.sy, r.sz);
      mtx.compose(p3, q, s3);
      inst.setMatrixAt(i, mtx);
      const g = r.kind === 'floor' || r.kind === 'pond' ? 0.84 : 0.92;
      col.setRGB(g * (0.92 + r.tone * 0.14), g * (0.96 + r.tone * 0.10), g * (0.86 + r.tone * 0.12));
      inst.setColorAt(i, col);
    });
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    inst.frustumCulled = false;
    group.add(inst);
  }

  // ── 9) 대나무길: 줄기(마디 있는 실린더) + 잎 카드 ────────────────────────────────
  {
    const radial = 5, nodes = 9;
    const rings = [[0, 0.98]];
    for (let k = 0; k < nodes; k++) {
      const yn = 0.07 + k * 0.098;
      rings.push([yn - 0.009, 1.0], [yn + 0.009, 1.22]);
    }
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
    for (let r = 0; r < rings.length - 1; r++) {
      for (let s = 0; s < radial; s++) {
        const a = r * radial + s, b = r * radial + ((s + 1) % radial);
        const c = (r + 1) * radial + s, d = (r + 1) * radial + ((s + 1) % radial);
        cidx.push(a, c, b, b, c, d);
      }
    }
    const culmGeo = new THREE.BufferGeometry();
    culmGeo.setAttribute('position', new THREE.Float32BufferAttribute(cp, 3));
    culmGeo.setAttribute('normal', new THREE.Float32BufferAttribute(cn, 3));
    culmGeo.setAttribute('uv', new THREE.Float32BufferAttribute(cuv, 2));
    culmGeo.setIndex(cidx);
    const culms = [];
    for (const b of W.bamboo) for (const c of b.culms) culms.push(Object.assign({ baseY: b.baseY }, c));
    const inst = new THREE.InstancedMesh(culmGeo, culmMat, culms.length);
    inst.name = 'tgw-bamboo-culms-' + culms.length;
    const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), p3 = new THREE.Vector3(), s3 = new THREE.Vector3(), e = new THREE.Euler('YXZ');
    const col = new THREE.Color();
    culms.forEach((c, i) => {
      e.set(c.leanZ, c.rotY, -c.leanX);
      q.setFromEuler(e);
      p3.set(c.x, c.baseY - 0.05, c.z);
      s3.set(c.r, c.h, c.r);
      mtx.compose(p3, q, s3);
      inst.setMatrixAt(i, mtx);
      col.setRGB(0.88 + c.tone * 0.22, 0.94 + c.tone * 0.12, 0.80 + (1 - c.tone) * 0.14);
      inst.setColorAt(i, col);
    });
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    inst.frustumCulled = false;
    group.add(inst);

    const cardGeo = new THREE.PlaneGeometry(1, 1);
    const cards = W.bambooCanopy;
    const inst2 = new THREE.InstancedMesh(cardGeo, leafMat, cards.length);
    inst2.name = 'tgw-bamboo-leaves-' + cards.length;
    const e2 = new THREE.Euler();
    cards.forEach((c, i) => {
      e2.set(c.tilt, c.rotY, 0);
      q.setFromEuler(e2);
      p3.set(c.x, c.y, c.z);
      s3.set(c.w, c.h, 1);
      mtx.compose(p3, q, s3);
      inst2.setMatrixAt(i, mtx);
      const t = c.tone;
      col.setRGB(0.86 + t * 0.24, 0.94 + t * 0.12, 0.82 + (1 - t) * 0.12);
      inst2.setColorAt(i, col);
    });
    inst2.instanceMatrix.needsUpdate = true;
    if (inst2.instanceColor) inst2.instanceColor.needsUpdate = true;
    inst2.frustumCulled = false;
    group.add(inst2);
  }

  // ── 10) 전통 석등 4기 (밤 점등) + 목재 평상 3기 ───────────────────────────────────
  const lightPoints = [];
  {
    const g = new THREE.Group(); g.name = 'tgw-lanterns';
    for (const l of W.lanterns) {
      const y = l.y, ry = l.rotY || 0;
      addBox(g, M.graniteDark, 0.66, 0.16, 0.66, l.x, y + 0.08, l.z, { tile: 1.2, ry, name: 'tgw-lantern-base' });
      addCyl(g, M.graniteDark, 0.11, 0.14, 0.66, l.x, y + 0.16 + 0.33, l.z, { radial: 8, tile: 1.2, name: 'tgw-lantern-post' });
      addBox(g, M.granite, 0.52, 0.10, 0.52, l.x, y + 0.87, l.z, { tile: 1.2, ry, name: 'tgw-lantern-shelf' });
      for (const su of [-1, 1]) for (const sv of [-1, 1]) {
        const ox = su * 0.19, oz = sv * 0.19;
        const wx = l.x + ox * Math.cos(ry) + oz * Math.sin(ry), wz = l.z - ox * Math.sin(ry) + oz * Math.cos(ry);
        addBox(g, M.granite, 0.065, 0.44, 0.065, wx, y + 1.14, wz, { tile: 1.0, ry, name: 'tgw-lantern-pillar' });
      }
      const roof = new THREE.Mesh(new THREE.ConeGeometry(0.47, 0.32, 4, 1), M.graniteDark);
      roof.position.set(l.x, y + 1.60, l.z); roof.rotation.y = ry + Math.PI / 4; roof.name = 'tgw-lantern-roof';
      g.add(roof);
      const fin = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), M.granite);
      fin.position.set(l.x, y + 1.80, l.z); fin.name = 'tgw-lantern-finial'; g.add(fin);
      lightPoints.push([l.x, y + 1.36, l.z]);
    }
    mergeStatic(g);
    group.add(g);
    const gg = new THREE.Group(); gg.name = 'tgw-lantern-glow';
    for (const l of W.lanterns) addBox(gg, glowMat, 0.34, 0.40, 0.34, l.x, l.y + 1.13, l.z, { tile: 0.8, ry: l.rotY || 0, name: 'tgw-lantern-light' });
    mergeStatic(gg);
    group.add(gg);
    const bg = new THREE.Group(); bg.name = 'tgw-benches';
    for (const b of W.benches) {
      const ry = b.rotY || 0, y = b.y;
      addBox(bg, M.wood, b.len, 0.11, b.depth, b.x, y + b.h - 0.055, b.z, { tile: 1.4, ry, name: 'tgw-bench-top' });
      for (const su of [-1, 1]) for (const sv of [-1, 1]) {
        const ox = su * (b.len / 2 - 0.16), oz = sv * (b.depth / 2 - 0.10);
        const wx = b.x + ox * Math.cos(ry) + oz * Math.sin(ry), wz = b.z - ox * Math.sin(ry) + oz * Math.cos(ry);
        addBox(bg, M.woodDark, 0.13, b.h - 0.11, 0.13, wx, y + (b.h - 0.11) / 2, wz, { tile: 1.1, ry, name: 'tgw-bench-leg' });
      }
    }
    mergeStatic(bg);
    group.add(bg);
  }

  // ── 11) 고사리 · 수생식물 ──────────────────────────────────────────────────────
  if (models && models.fern && models.fern.geometry && W.ferns.length) {
    const inst = new THREE.InstancedMesh(models.fern.geometry, models.fern.material, W.ferns.length);
    inst.name = 'tgw-ferns-' + W.ferns.length;
    const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), p3 = new THREE.Vector3(), s3 = new THREE.Vector3(), e = new THREE.Euler();
    W.ferns.forEach((f, i) => {
      e.set(0, f.rotY, 0); q.setFromEuler(e);
      p3.set(f.x, f.y, f.z); s3.set(f.scale, f.scale, f.scale);
      mtx.compose(p3, q, s3);
      inst.setMatrixAt(i, mtx);
    });
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    group.add(inst);
  }
  {
    const pads = W.aquatics.filter((a) => a.kind === 'lily' || a.kind === 'lotus');
    const blades = W.aquatics.filter((a) => a.kind === 'blade');
    const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), p3 = new THREE.Vector3(), s3 = new THREE.Vector3(), e = new THREE.Euler();
    if (pads.length) {
      const geo = new THREE.CircleGeometry(1, 12); geo.rotateX(-Math.PI / 2);
      const inst = new THREE.InstancedMesh(geo, M.lilyPad, pads.length);
      inst.name = 'tgw-aquatic-pads-' + pads.length;
      pads.forEach((p, i) => { e.set(0, i * 1.3, 0); q.setFromEuler(e); p3.set(p.x, p.y, p.z); s3.set(p.s, 1, p.s); mtx.compose(p3, q, s3); inst.setMatrixAt(i, mtx); });
      inst.instanceMatrix.needsUpdate = true; inst.frustumCulled = false; group.add(inst);
    }
    if (blades.length) {
      const geo = new THREE.ConeGeometry(0.05, 1, 4, 1, true); geo.translate(0, 0.5, 0);
      const inst = new THREE.InstancedMesh(geo, M.leafReed, blades.length);
      inst.name = 'tgw-aquatic-blades-' + blades.length;
      blades.forEach((p, i) => { e.set(0, i * 1.7, 0); q.setFromEuler(e); p3.set(p.x, p.y, p.z); s3.set(1.1, p.h, 1.1); mtx.compose(p3, q, s3); inst.setMatrixAt(i, mtx); });
      inst.instanceMatrix.needsUpdate = true; inst.frustumCulled = false; group.add(inst);
    }
  }

  function update(t) {
    fallMat.uniforms.uTime.value = t;
    foamMat.opacity = 0.42 + 0.16 * Math.sin(t * 5.2) + 0.08 * Math.sin(t * 8.7);
  }

  group.userData = {
    kind: 'timeGardenWest',
    layout: W,
    lightPoints,
    materials: { culmMat, leafMat, pondMat, pathMat, floorMat, wallMat, glowMat, foamMat, fallMat, leafTex },
    update,
  };
  return { group, update, lightPoints, materials: group.userData.materials };
}
