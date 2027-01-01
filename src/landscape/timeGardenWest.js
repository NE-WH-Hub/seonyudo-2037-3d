// 선유도 v2 — 4단계: 「시간의 정원 서측 확장 정원(timeGardenWest · 대나무 계곡)」 Three.js 빌더
//  · 형상·배치는 timeGardenWestLayout.js 가 단일 계산. 여기서는 메시·인스턴싱만 전개한다.
//  · 구성: 침강 화분(바닥 12.10 · 수조벽·코핑) · 서측 하강 계단(12단 + 양측 난간) · 곡선 전망 발코니/보드워크(13.90) · 전망대
//          · 대나무숲(줄기 마디 인스턴스 + 잎 카드) · 작은 폭포(애니메이션 물줄기 + 포말) · 실개천 · 연못 · 디딤돌 · 작은 목교
//          · 마사토 오솔길 + 징검다리 · 전통 석등 4기(밤 점등) · 목재 평상 2기 · 이끼 바위 · 고사리 · 수생식물
//  · 시즌·야간 연동: 재질 userData.seasonRole ('bambooCulm' | 'bambooLeaf' | 'pondWater' | 'tgwFloor') · userData.nightGlow

import * as THREE from 'three';
import { addBox, addCyl, addBeam, mergeStatic } from '../buildings/buildKit.js';
import { BOWL, DECK_Y, DECK_HW, bowlWorld, bowlUV } from './timeGardenWestLayout.js';

// ── 대나무 잎 카드 텍스처 (256×256 알파 컷아웃 · 계절 팔레트로 같은 캔버스 재도색) ─────────────
function makeBambooLeafTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  function draw(pal) {
    ctx.clearRect(0, 0, 256, 256);
    let s = 90210;
    const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
    // 가는 가지 3줄 + 길쭉한 대나무 잎(피침형) 다발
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
    a = max(a, edge * smoothstep(0.20, 0.0, y) * 0.92);   // 아래 물보라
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
    const nx = -t[1], nz = t[0];                    // 왼쪽 법선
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
    // 윗면
    pushQuad([a.l[0], ya, a.l[1], ua, 0], [a.r[0], ya, a.r[1], ua, vw], [b.r[0], yb, b.r[1], ub, vw], [b.l[0], yb, b.l[1], ub, 0], [0, 1, 0]);
    // 왼쪽 옆면
    pushQuad([a.l[0], yLos, a.l[1], ua, 0], [a.l[0], ya, a.l[1], ua, thick / tile], [b.l[0], yb, b.l[1], ub, thick / tile], [b.l[0], yLosB, b.l[1], ub, 0], [a.nx, 0, a.nz]);
    // 오른쪽 옆면
    pushQuad([a.r[0], ya, a.r[1], ua, 0], [a.r[0], yLos, a.r[1], ua, thick / tile], [b.r[0], yLosB, b.r[1], ub, thick / tile], [b.r[0], yb, b.r[1], ub, 0], [-a.nx, 0, -a.nz]);
    // 아랫면
    pushQuad([a.r[0], yLos, a.r[1], ua, 0], [a.l[0], yLos, a.l[1], ua, vw], [b.l[0], yLosB, b.l[1], ub, vw], [b.r[0], yLosB, b.r[1], ub, 0], [0, -1, 0]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

// 폴리라인을 자른다: 시작/끝에서 dist 만큼, 그리고 지정 점 주변 반경 cuts 만큼 제거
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
  // 연속 중복점 제거 (0 길이 빔 → NaN 방지)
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
  const floorMat = M.soil.clone();
  floorMat.color = new THREE.Color('#7f8e5e');
  floorMat.name = 'tgw-floor-earth';
  floorMat.userData.seasonRole = 'tgwFloor';
  const wallMat = M.granite.clone();
  wallMat.side = THREE.DoubleSide;
  wallMat.name = 'tgw-bowl-granite';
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
  fallMat.userData.seasonRole = 'waterfall';

  const bowl = W.bowl, stairs = W.stairs, water = W.water, bw = W.boardwalk;

  // ── 1) 침강 화분: 수조벽 · 코핑 · 바닥 ───────────────────────────────────────
  {
    const a = bowl.a, b = bowl.b, wallT = bowl.wallT;
    const delta = Math.asin(Math.min(1, BOWL.stair.notchHalf / b));
    const th0 = Math.PI + delta, th1 = Math.PI * 3 - delta;     // 서쪽 노치를 뺀 나머지 호
    const N = 72;
    // 벽·코핑 프로파일 (반지름 오프셋, y)
    const prof = [
      [0.0, bowl.floorY], [0.0, bowl.copingTop - 0.06], [-0.05, bowl.copingTop],
      [wallT * 0.5 + BOWL.copingOver, bowl.copingTop], [wallT * 0.5 + BOWL.copingOver, bowl.rimY - 0.25],
    ];
    const pos = [], uvs = [], idx = [];
    const rows = prof.length;
    for (let i = 0; i <= N; i++) {
      const th = th0 + (th1 - th0) * (i / N);
      const cx = Math.cos(th), sx = Math.sin(th);
      for (let j = 0; j < rows; j++) {
        const ra = a + prof[j][0], rb = b + prof[j][0];
        const w = bowlWorld(ra * cx, rb * sx);
        pos.push(w[0], prof[j][1], w[1]);
        uvs.push((i / N) * 38, prof[j][1] * 0.5);
      }
    }
    for (let i = 0; i < N; i++) {
      for (let j = 0; j < rows - 1; j++) {
        const p0 = i * rows + j, p1 = (i + 1) * rows + j, p2 = (i + 1) * rows + j + 1, p3 = i * rows + j + 1;
        idx.push(p0, p1, p2, p0, p2, p3);
      }
    }
    const wallGeo = new THREE.BufferGeometry();
    wallGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    wallGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    wallGeo.setIndex(idx);
    wallGeo.computeVertexNormals();
    const wallMesh = new THREE.Mesh(wallGeo, wallMat);
    wallMesh.name = 'tgw-bowl-wall';
    group.add(wallMesh);
    // 노치 양옆 수조벽 마감 (계단 옆 벽면)
    const notchG = new THREE.Group(); notchG.name = 'tgw-bowl-notch-cheeks';
    for (const sgn of [-1, 1]) {
      const v = sgn * (BOWL.stair.notchHalf + 0.0);
      const uc = (BOWL.stair.topU0 + (-a * Math.cos(delta))) / 2;
      const len = Math.abs(BOWL.stair.topU0 - (-a * Math.cos(delta))) + 0.1;
      const w = bowlWorld(uc, v);
      addBox(notchG, wallMat, len, bowl.copingTop - bowl.floorY + 0.3, 0.36, w[0], (bowl.copingTop + bowl.floorY) / 2 - 0.15, w[1], { tile: 2.2, ry: -bowl.rot, name: 'tgw-notch-cheek' });
    }
    mergeStatic(notchG);
    group.add(notchG);

    // 바닥 (타원 팬 · y floorY)
    const fp = bowl.floorY, fc = bowlWorld(0, 0);
    const M_N = 48;
    const fpos2 = [fc[0], fp, fc[1]], fuv2 = [fc[0] / 3, fc[1] / 3], fidx2 = [];
    for (let i = 0; i < M_N; i++) {
      const th = (i / M_N) * Math.PI * 2;
      const w = bowlWorld((a - 0.02) * Math.cos(th), (b - 0.02) * Math.sin(th));
      fpos2.push(w[0], fp, w[1]); fuv2.push(w[0] / 3, w[1] / 3);
    }
    for (let i = 0; i < M_N; i++) {
      const i0 = 1 + i, i1 = 1 + ((i + 1) % M_N);
      fidx2.push(0, i1, i0);
    }
    const floorGeo = new THREE.BufferGeometry();
    floorGeo.setAttribute('position', new THREE.Float32BufferAttribute(fpos2, 3));
    floorGeo.setAttribute('uv', new THREE.Float32BufferAttribute(fuv2, 2));
    floorGeo.setIndex(fidx2);
    floorGeo.computeVertexNormals();
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.name = 'tgw-bowl-floor';
    group.add(floorMesh);
  }

  // ── 2) 서측 하강 계단 + 난간 ────────────────────────────────────────────────
  {
    const g = new THREE.Group(); g.name = 'tgw-west-stairs';
    const s = stairs, st = BOWL.stair;
    const ry = -bowl.rot;
    const wOf = (u, v) => bowlWorld(u, v);
    // 상단 랜딩 (지반 13.80 → 13.82 상면)
    {
      const uc = (st.topLandingU0 + st.topU0) / 2, len = st.topU0 - st.topLandingU0;
      const c = wOf(uc, 0);
      addBox(g, M.granite, len, 0.24, s.width, c[0], s.topY - 0.12, c[1], { tile: 2.4, ry, name: 'tgw-stair-top-landing' });
    }
    // 디딤판 12단
    for (let k = 0; k < s.steps; k++) {
      const uc = st.topU0 + (k + 0.5) * s.tread;
      const top = s.topY - (k + 1) * s.riser;
      const h = top - (bowl.floorY - 0.5);
      const c = wOf(uc, 0);
      addBox(g, M.granite, s.tread + 0.02, h, s.width, c[0], top - h / 2, c[1], { tile: 2.2, ry, name: 'tgw-stair-step' });
    }
    // 하단 패드 (바닥 12.10 → 12.12)
    {
      const c = wOf(st.endU + st.bottomPadLen / 2, 0);
      addBox(g, M.granite, st.bottomPadLen + 0.3, 0.2, s.width + 0.3, c[0], bowl.floorY + 0.02 - 0.10, c[1], { tile: 2.4, ry, name: 'tgw-stair-bottom-pad' });
    }
    // 양측 난간 (기둥 + 경사 손잡이/중간레일)
    for (const sgn of [-1, 1]) {
      const v = sgn * (s.halfW - 0.08);
      const n = 5;
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        const u = st.topU0 + 0.05 + t * (st.run - 0.1);
        const baseY = s.topY - t * (s.topY - s.bottomY);
        const w = wOf(u, v);
        addBox(g, M.woodDark, 0.09, 1.06, 0.09, w[0], baseY + 0.53, w[1], { tile: 1.2, ry, name: 'tgw-stair-rail-post' });
      }
      for (const hRail of [1.04, 0.56]) {
        const a0 = wOf(st.topU0 + 0.05, v), b0 = wOf(st.topU0 + s.run - 0.05, v);
        const ya = s.topY - (hRail === 1.04 ? 0.0 : 0.0) + hRail;
        const yb = s.bottomY + hRail;
        addBeam(g, M.woodDark, [a0[0], ya, a0[1]], [b0[0], yb, b0[1]], 0.075, 0.07, { tile: 1.2, name: 'tgw-stair-rail' });
      }
    }
    mergeStatic(g);
    group.add(g);
  }

  // ── 3) 곡선 전망 발코니 · 보드워크(가로 육교 연장부) · 전망대 ──────────────────
  {
    const g = new THREE.Group(); g.name = 'tgw-boardwalk';
    const node = bw.balcony[bw.balcony.length - 1];          // 굽이 노드 (−21.0,−38.8)
    const padA = bw.balcony[0], padB = bw.returnArc[bw.returnArc.length - 1];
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
    // 굽이 노드 원형 접합 데크
    {
      const geo = new THREE.CylinderGeometry(1.75, 1.75, 0.16, 24, 1, false);
      const uvA = geo.attributes.uv;
      for (let i = 0; i < uvA.count; i++) uvA.setXY(i, uvA.getX(i) * 6, uvA.getY(i) * 1.5);
      const m = new THREE.Mesh(geo, deckMat);
      m.position.set(node[0], DECK_Y - 0.08, node[1]);
      m.name = 'tgw-deck-node';
      g.add(m);
    }
    // 전망대 데크 (폭포 절벽 위)
    {
      const ov = bw.overlook;
      addBox(g, deckMat, ov.len, 0.18, ov.wid, ov.x, DECK_Y - 0.09, ov.z, { tile: 1.6, ry: -ov.rot, name: 'tgw-overlook-deck' });
      // 난간: 진행 방향(ov.rot) 기준 3면 (뒤쪽 입구는 열어 둔다)
      const c = Math.cos(ov.rot), s = Math.sin(ov.rot);
      const corner = (lu, lv) => [ov.x + lu * c + lv * s, ov.z - lu * s + lv * c];
      const hl = ov.len / 2 - 0.08, hw = ov.wid / 2 - 0.08;
      const sides = [
        [corner(hl, -hw), corner(hl, hw)],       // 앞(전망)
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
      // 지지 기둥 4기
      for (const [lu, lv] of [[-hl, -hw], [hl, -hw], [-hl, hw], [hl, hw]]) {
        const p = corner(lu, lv);
        addCyl(g, M.steelDark, 0.11, 0.13, DECK_Y - bowl.floorY - 0.2, p[0], (DECK_Y + bowl.floorY) / 2 - 0.1, p[1], { radial: 8, tile: 1.6, name: 'tgw-overlook-column' });
      }
    }
    // 발코니 난간 + 지지 기둥 (세 폴리라인)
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
        // 손잡이·중간레일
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
      // 지지 기둥 (약 4.5 m 간격 · 양쪽)
      let acc = 0;
      for (let i = 0; i < pts.length; i++) {
        if (i > 0) acc += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
        if (i === 0 || acc >= 4.6 || i === pts.length - 1) {
          if (i !== 0) acc = 0;
          const t = tangentAt(pts, i);
          for (const side of [-1, 1]) {
            const px = pts[i][0] - t[1] * side * (DECK_HW - 0.25), pz = pts[i][1] + t[0] * side * (DECK_HW - 0.25);
            // 화분 개구부 위면 바닥까지, 아니면 지반
            const ev = (bowlUV(px, pz)[0] / bowl.a) * (bowlUV(px, pz)[0] / bowl.a) + (bowlUV(px, pz)[1] / bowl.b) * (bowlUV(px, pz)[1] / bowl.b);
            const baseY = ev < 1 ? bowl.floorY - 0.1 : bowl.rimY - 0.4;
            const h = DECK_Y - 0.14 - baseY;
            addCyl(g, M.steelDark, 0.085, 0.10, h, px, baseY + h / 2, pz, { radial: 8, tile: 1.6, name: 'tgw-deck-column' });
          }
        }
      }
    }
    // 하부 보 (deck 아래 종보) — 미관
    for (const pts of [br1, br2, br3]) {
      if (pts.length < 2) continue;
      for (let i = 0; i < pts.length - 1; i++) {
        addBeam(g, M.woodDark, [pts[i][0], DECK_Y - 0.20, pts[i][1]], [pts[i + 1][0], DECK_Y - 0.20, pts[i + 1][1]], 0.16, 0.16, { tile: 1.4, name: 'tgw-deck-beam' });
      }
    }
    mergeStatic(g);
    group.add(g);
  }

  // ── 4) 오솔길(마사토) + 징검다리·디딤돌 ──────────────────────────────────────
  {
    const g = new THREE.Group(); g.name = 'tgw-paths';
    for (const p of W.paths) {
      const baseY = p.floor ? bowl.floorY : bowl.rimY;
      const geo = ribbonGeo(p.pts, p.width, baseY + 0.045, 0.10, 1.4);
      const m = new THREE.Mesh(geo, pathMat);
      m.name = 'tgw-path-' + p.id;
      g.add(m);
    }
    group.add(g);
    // 징검다리 + 연못 디딤돌 (1 인스턴스 메시)
    const stones = W.flagstones.concat(W.stepping.map((s) => ({ x: s.x, z: s.z, y: s.y, r: s.r, ry: s.ry, surface: 'stepping' })));
    if (stones.length) {
      const geo = new THREE.CylinderGeometry(1, 1, 1, 9);
      const inst = new THREE.InstancedMesh(geo, M.graniteDark, stones.length);
      inst.name = 'tgw-flagstones-' + stones.length;
      const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), p3 = new THREE.Vector3(), s3 = new THREE.Vector3(), e = new THREE.Euler();
      stones.forEach((s, i) => {
        e.set(0, s.ry || 0, 0); q.setFromEuler(e);
        p3.set(s.x, s.y - 0.026, s.z);
        const h = s.surface === 'stepping' ? 0.06 : 0.052;
        s3.set(s.r, h, s.r * 0.82);
        mtx.compose(p3, q, s3);
        inst.setMatrixAt(i, mtx);
      });
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      group.add(inst);
    }
  }

  // ── 5) 수경: 연못 · 실개천 · 물웅덩이 · 폭포 물줄기 · 포말 · 목교 ─────────────
  let waterFallMesh = null, foamMesh = null;
  {
    const g = new THREE.Group(); g.name = 'tgw-water';
    // 연못 (타원 팬)
    const P = water.pond;
    const pos = [], uv = [], idx = [];
    const pc = bowlWorld(P.u, P.v);
    pos.push(pc[0], P.y, pc[1]); uv.push(pc[0] / 3, pc[1] / 3);
    for (let i = 0; i < 40; i++) {
      const th = (i / 40) * Math.PI * 2;
      const w = bowlWorld(P.u + P.ru * Math.cos(th), P.v + P.rv * Math.sin(th));
      pos.push(w[0], P.y, w[1]); uv.push(w[0] / 3, w[1] / 3);
    }
    for (let i = 0; i < 40; i++) idx.push(0, 1 + ((i + 1) % 40), 1 + i);
    const pg = new THREE.BufferGeometry();
    pg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    pg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    pg.setIndex(idx); pg.computeVertexNormals();
    const pm = new THREE.Mesh(pg, pondMat); pm.name = 'tgw-pond'; pm.renderOrder = 1; g.add(pm);
    // 물웅덩이 (폭포 아래)
    const S = water.splash;
    const sc = bowlWorld(S.u, S.v);
    const sg = new THREE.CircleGeometry(S.r, 26);
    const suv = sg.attributes.uv; for (let i = 0; i < suv.count; i++) suv.setXY(i, suv.getX(i) * S.r * 2 / 3, suv.getY(i) * S.r * 2 / 3);
    const sm = new THREE.Mesh(sg, pondMat); sm.rotation.x = -Math.PI / 2; sm.position.set(sc[0], S.y, sc[1]); sm.name = 'tgw-splash-pool'; sm.renderOrder = 1; g.add(sm);
    // 실개천 리본 (수면 한 겹)
    const streamPts = water.stream.map((p) => [p.x, p.z]);
    const stg = flatStripGeo(streamPts, water.streamHalfW * 2, water.stream[0].y, 1.2);
    const stm = new THREE.Mesh(stg, pondMat); stm.name = 'tgw-stream'; stm.renderOrder = 1; g.add(stm);

    // 폭포 물줄기 (기울어진 커튼)
    const F = water.waterfall;
    const h = F.topY - F.bottomY;
    const fg = new THREE.PlaneGeometry(F.width, h, 1, 6);
    waterFallMesh = new THREE.Mesh(fg, fallMat);
    const fc = bowlWorld(F.u, F.v);
    waterFallMesh.position.set(fc[0], (F.topY + F.bottomY) / 2, fc[1]);
    // 법선이 화분 안쪽(−u 방향)을 보도록 회전
    waterFallMesh.rotation.y = Math.atan2(-Math.cos(bowl.rot), -Math.sin(bowl.rot));
    waterFallMesh.rotation.x = 0.14;       // 위에서 아래로 살짝 밖으로 흐르는 기울기
    waterFallMesh.name = 'tgw-waterfall-sheet';
    waterFallMesh.renderOrder = 2;
    g.add(waterFallMesh);
    // 포말 (폭포 아래 물보라 · 가산 혼합)
    const foamG = new THREE.PlaneGeometry(2.6, 1.8);
    foamMesh = new THREE.Mesh(foamG, foamMat);
    const fcen = bowlWorld(F.u - 0.75, F.v);
    foamMesh.rotation.x = -Math.PI / 2;
    foamMesh.position.set(fcen[0], water.splash.y + 0.02, fcen[1]);
    foamMesh.name = 'tgw-waterfall-foam';
    foamMesh.renderOrder = 3;
    g.add(foamMesh);
    group.add(g);

    // 작은 목교
    const bg = new THREE.Group(); bg.name = 'tgw-stream-bridge';
    const B = water.bridge;
    const bc = B.center;
    const ry = -(B.dirDeg * Math.PI / 180);
    addBox(bg, M.wood, B.length, 0.10, B.width, bc[0], B.deckY - 0.05, bc[1], { tile: 1.3, ry, name: 'tgw-bridge-deck' });
    for (const sd of [-1, 1]) {
      const offU = 0, offV = sd * (B.width / 2 - 0.09);
      const c = Math.cos(-ry), s = Math.sin(-ry);
      // 로컬 v(폭) 방향 오프셋을 월드로: rotation.y=ry 일 때 로컬 +z → (sin ry, cos ry)? 브리지 박스 축은 x=길이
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

  // 폭포 절벽 코어 (암반 벽체 — 바위 인스턴스 뒤를 막는 회색 암석면)
  {
    const Cc = water.cliff;
    const vm = (Cc.v0 + Cc.v1) / 2, vlen = Cc.v1 - Cc.v0;
    const ucen = 9.95;
    const cw = bowlWorld(ucen, vm);
    const h = Cc.topY - bowl.floorY + 0.5;
    const slabMesh = new THREE.Mesh(new THREE.BoxGeometry(2.5, h, vlen + 0.7), rockMat);
    // 상자 로컬 x → 로컬 u축, 로컬 z → 로컬 v축 (rotation.y = −bowl.rot)
    slabMesh.position.set(cw[0], bowl.floorY + h / 2 - 0.25, cw[1]);
    slabMesh.rotation.y = -bowl.rot;
    slabMesh.name = 'tgw-cliff-core';
    const uvA = slabMesh.geometry.attributes.uv;
    for (let i = 0; i < uvA.count; i++) uvA.setXY(i, uvA.getX(i) * 2.2, uvA.getY(i) * 1.2);
    group.add(slabMesh);
  }

  // ── 6) 바위 (인스턴스) ──────────────────────────────────────────────────────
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
      const g = r.kind === 'outer' ? 1.0 : (r.kind === 'floor' || r.kind === 'pond' ? 0.82 : 0.9);
      col.setRGB(g * (0.92 + r.tone * 0.14), g * (0.96 + r.tone * 0.10), g * (0.86 + r.tone * 0.12));
      inst.setColorAt(i, col);
    });
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    inst.frustumCulled = false;
    group.add(inst);
  }

  // ── 7) 대나무숲: 줄기(마디 있는 실린더) + 잎 카드 ────────────────────────────
  {
    // 줄기 지오메트리 — 높이 1 정규화, 9개 마디(링 2줄) + 베이스/톱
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

    // 잎 카드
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

  // ── 8) 전통 석등 4기 (밤 점등) + 목재 평상 2기 ─────────────────────────────────
  const lightPoints = [];
  {
    const g = new THREE.Group(); g.name = 'tgw-lanterns';
    for (const l of W.lanterns) {
      const y = l.y, ry = l.rotY || 0;
      addBox(g, M.graniteDark, 0.66, 0.16, 0.66, l.x, y + 0.08, l.z, { tile: 1.2, ry, name: 'tgw-lantern-base' });
      addCyl(g, M.graniteDark, 0.11, 0.14, 0.66, l.x, y + 0.16 + 0.33, l.z, { radial: 8, tile: 1.2, name: 'tgw-lantern-post' });
      addBox(g, M.granite, 0.52, 0.10, 0.52, l.x, y + 0.87, l.z, { tile: 1.2, ry, name: 'tgw-lantern-shelf' });
      // 네 모서리 기둥
      for (const su of [-1, 1]) for (const sv of [-1, 1]) {
        const ox = su * 0.19, oz = sv * 0.19;
        const wx = l.x + ox * Math.cos(ry) + oz * Math.sin(ry), wz = l.z - ox * Math.sin(ry) + oz * Math.cos(ry);
        addBox(g, M.granite, 0.065, 0.44, 0.065, wx, y + 1.14, wz, { tile: 1.0, ry, name: 'tgw-lantern-pillar' });
      }
      // 지붕 (4각 추녀)
      const roof = new THREE.Mesh(new THREE.ConeGeometry(0.47, 0.32, 4, 1), M.graniteDark);
      roof.position.set(l.x, y + 1.60, l.z); roof.rotation.y = ry + Math.PI / 4; roof.name = 'tgw-lantern-roof';
      g.add(roof);
      const fin = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), M.granite);
      fin.position.set(l.x, y + 1.80, l.z); fin.name = 'tgw-lantern-finial'; g.add(fin);
      lightPoints.push([l.x, y + 1.36, l.z]);
    }
    mergeStatic(g);
    group.add(g);
    // 불빛 상자 (점등 재질 · 별도 병합)
    const gg = new THREE.Group(); gg.name = 'tgw-lantern-glow';
    for (const l of W.lanterns) addBox(gg, glowMat, 0.34, 0.40, 0.34, l.x, l.y + 1.13, l.z, { tile: 0.8, ry: l.rotY || 0, name: 'tgw-lantern-light' });
    mergeStatic(gg);
    group.add(gg);
    // 평상
    const bg = new THREE.Group(); bg.name = 'tgw-benches';
    for (const b of W.benches) {
      const ry = b.rotY || 0, y = b.y;
      addBox(bg, M.wood, b.len, 0.11, b.depth, b.x, y + b.h - 0.055, b.z, { tile: 1.4, ry, name: 'tgw-bench-top' });
      for (const su of [-1, 1]) for (const sv of [-1, 1]) {
        const ox = su * (b.len / 2 - 0.16), oz = sv * (b.depth / 2 - 0.14);
        const wx = b.x + ox * Math.cos(ry) + oz * Math.sin(ry), wz = b.z - ox * Math.sin(ry) + oz * Math.cos(ry);
        addBox(bg, M.woodDark, 0.13, b.h - 0.11, 0.13, wx, y + (b.h - 0.11) / 2, wz, { tile: 1.1, ry, name: 'tgw-bench-leg' });
      }
    }
    mergeStatic(bg);
    group.add(bg);
  }

  // ── 9) 고사리 · 수생식물 ────────────────────────────────────────────────────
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

  // ── 애니메이션 (폭포 물줄기 · 포말) ─────────────────────────────────────────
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
