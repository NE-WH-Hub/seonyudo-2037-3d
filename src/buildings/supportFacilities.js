// 선유도 v2 — 3단계: 카페테리아 나루 · 화장실 · 원형공간 4개 · 원형 수조 3기 · 조류관찰대
// · 카페테리아: 사면 테라스 건물(기초벽 매립 + 강변 유리 파사드 + 지붕)
// · 원형공간: 원형 기단 드럼(사면 매립) + 포장·계단
// · 원형 수조: 콘크리트 벽 + 수면 (전망대 하강로 끝 앞 3기)
// · 조류관찰대: 동측 수변 목재 말뚝(수저면/지반 매립) 위 데크 + 차양 퍼골라

import * as THREE from 'three';
import { makeRoot, addBox, addBeam, addCyl, addRingWall, uvBoxGeometry, uvCylGeometry } from './buildKit.js';

function textPanel(title, sub, w, h) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#26343c'; g.fillRect(0, 0, c.width, c.height);
  g.strokeStyle = '#c8b78a'; g.lineWidth = 6; g.strokeRect(8, 8, c.width - 16, c.height - 16);
  g.fillStyle = '#f2efe6'; g.font = 'bold 58px "Noto Sans KR", "Malgun Gothic", sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(title, c.width / 2, c.height * 0.40);
  g.fillStyle = '#c8d3d8'; g.font = '30px "Noto Sans KR", "Malgun Gothic", sans-serif';
  g.fillText(sub, c.width / 2, c.height * 0.66);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({ map: t, roughness: 0.7, metalness: 0.05 });
}

// ── 카페테리아 나루 ───────────────────────────────────────────────────────────
export function buildCafeteria(L, M) {
  const g = makeRoot(L.center, L.rot, 'building-cafeteria');
  g.userData = { kind: 'building', buildingId: 'cafeteria' };
  const W = L.size[0], D = L.size[1];
  const fY = L.floorY, wTop = L.wallTopY, rTop = L.roofTopY;
  const wallH = wTop - fY;
  const front = -D / 2;   // 하강 사면(강 쪽) 유리 파사드

  // 1) 사면 기초벽 (baseY → floorY, 지반 매립)
  const podH = fY - L.baseY;
  addBox(g, M.concreteDark, W, podH, D, 0, L.baseY + podH / 2, 0, { tile: 3.0, name: 'cafe-retaining-base' });
  // 강쪽(전면) 부벽 5개
  for (let i = 0; i < 5; i++) {
    const u = -W / 2 + 2.4 + i * ((W - 4.8) / 4);
    addBox(g, M.concrete, 0.7, podH, 0.8, u, L.baseY + podH / 2, front - 0.15, { tile: 2.5, name: 'cafe-buttress' });
  }

  // 2) 목조·유리 매스
  addBox(g, M.wood, W, wallH, 0.35, 0, fY + wallH / 2, D / 2 - 0.175, { tile: 2.2, name: 'cafe-wall-back' });
  for (const sgn of [-1, 1]) {
    addBox(g, M.wood, 0.35, wallH, D - 0.7, sgn * (W / 2 - 0.175), fY + wallH / 2, 0, { tile: 2.2, name: 'cafe-wall-side' });
    addBox(g, M.wood, 2.6, wallH, 0.35, sgn * (W / 2 - 1.3), fY + wallH / 2, front + 0.175, { tile: 2.2, name: 'cafe-wall-pier' });
  }
  // 전면 유리 커튼월 (u −9.4 … 9.4)
  const glW = 18.8;
  addBox(g, M.glassBlueDark, glW, wallH - 0.55, 0.08, 0, fY + 0.25 + (wallH - 0.55) / 2, front + 0.12, { tile: 4.0, name: 'cafe-glass-front' });
  addBox(g, M.woodDark, glW, 0.28, 0.30, 0, fY + 0.14, front + 0.14, { tile: 1.8, name: 'cafe-sill' });
  addBox(g, M.woodDark, glW, 0.26, 0.30, 0, wTop - 0.13, front + 0.14, { tile: 1.8, name: 'cafe-head' });
  for (let u = -glW / 2; u <= glW / 2 + 1e-6; u += 2.35) {
    addBox(g, M.woodDark, 0.12, wallH - 0.5, 0.2, u, fY + 0.25 + (wallH - 0.5) / 2, front + 0.12, { tile: 1.8, name: 'cafe-mullion' });
  }
  // 출입문
  addBox(g, M.glassBlue, 2.4, 2.25, 0.06, 0, fY + 1.12, front + 0.04, { tile: 4.0, name: 'cafe-door' });
  // 사이드 창
  for (const sgn of [-1, 1]) {
    addBox(g, M.glassBlueDark, 0.08, 1.7, 7.0, sgn * (W / 2 + 0.02), fY + 2.1, 0.2, { tile: 4.0, name: 'cafe-side-window' });
  }
  // 3) 바닥·지붕 슬래브 (오버행 1.3 m)
  addBox(g, M.granite, W - 0.7, 0.08, D - 0.7, 0, fY + 0.04, 0, { tile: 2.2, name: 'cafe-floor' });
  const ov = 1.3;
  addBox(g, M.concretePale, W + 2 * ov, 0.38, D + 2 * ov, 0, rTop - 0.19, 0, { tile: 3.0, name: 'cafe-roof-slab' });
  addBox(g, M.woodDark, W + 2 * ov + 0.06, 0.22, 0.18, 0, rTop - 0.26, front - ov - 0.02, { tile: 1.8, name: 'cafe-fascia' });
  addBox(g, M.woodDark, W + 2 * ov + 0.06, 0.22, 0.18, 0, rTop - 0.26, D / 2 + ov + 0.02, { tile: 1.8, name: 'cafe-fascia' });
  addBox(g, M.woodDark, 0.18, 0.22, D + 2 * ov, -W / 2 - ov - 0.02, rTop - 0.26, 0, { tile: 1.8, name: 'cafe-fascia' });
  addBox(g, M.woodDark, 0.18, 0.22, D + 2 * ov, W / 2 + ov + 0.02, rTop - 0.26, 0, { tile: 1.8, name: 'cafe-fascia' });
  addRingWall(g, M.concrete, W + 2 * ov - 0.4, D + 2 * ov - 0.4, 0.22, rTop, rTop + 0.42, 0, 0, { tile: 2.2, name: 'cafe-roof-parapet' });
  addBox(g, M.graniteDark, W + 2 * ov - 1.4, 0.04, D + 2 * ov - 1.4, 0, rTop + 0.03, 0, { tile: 2.4, name: 'cafe-roof-deck' });
  // 4) 전면 캐노피 (유리 파사드 위 그늘)
  addBox(g, M.woodDark, glW + 1.0, 0.14, 2.2, 0, wTop + 0.10, front - 1.05, { tile: 1.8, name: 'cafe-canopy' });
  for (const u of [-glW / 2 + 0.4, 0, glW / 2 - 0.4]) {
    addBeam(g, M.woodDark, [u, wTop + 0.05, front - 0.05], [u, wTop + 0.05, front - 2.0], 0.12, 0.14, { tile: 1.8, name: 'cafe-canopy-rib' });
  }
  // 간판
  const sign = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.7, 0.08), textPanel('카페테리아 나루', 'CAFETERIA NARU', 3.2, 0.7));
  sign.position.set(0, wTop - 0.02, front - 0.15);
  sign.name = 'cafe-sign';
  g.add(sign);
  return g;
}

// ── 화장실 ────────────────────────────────────────────────────────────────────
export function buildRestroom(L, M) {
  const g = makeRoot(L.center, L.rot, 'building-restroom');
  g.userData = { kind: 'building', buildingId: 'restroom' };
  const W = L.size[0], D = L.size[1];
  const fY = L.floorY, rY = L.roofY;
  const wallH = rY - 0.28 - fY;
  addBox(g, M.concreteDark, W + 0.5, fY - L.baseY, D + 0.5, 0, (L.baseY + fY) / 2, 0, { tile: 2.4, name: 'wc-plinth' });
  addBox(g, M.concreteWarm, W, wallH, D, 0, fY + wallH / 2, 0, { tile: 2.4, name: 'wc-body' });
  // 목재 루버 띠 (상부)
  for (const [face, len, posFn] of [
    ['+v', W, (k) => [-(W / 2) + 0.3 + k * ((W - 0.6) / 16), D / 2 + 0.04]],
    ['-v', W, (k) => [-(W / 2) + 0.3 + k * ((W - 0.6) / 16), -D / 2 - 0.04]],
  ]) {
    for (let k = 0; k <= 16; k++) {
      const p = posFn(k);
      addBox(g, M.woodDark, 0.08, 1.0, 0.08, p[0], fY + wallH - 0.62, p[1], { tile: 1.6, name: 'wc-louver' });
    }
  }
  for (const sgn of [-1, 1]) {
    for (let k = 0; k <= 9; k++) {
      addBox(g, M.woodDark, 0.08, 1.0, 0.08, sgn * (W / 2 + 0.04), fY + wallH - 0.62, -D / 2 + 0.3 + k * ((D - 0.6) / 9), { tile: 1.6, name: 'wc-louver' });
    }
  }
  // 문 2개 (전면 +v)
  for (const u of [-2.6, 2.6]) {
    addBox(g, M.steelDark, 1.1, 2.15, 0.08, u, fY + 1.10, D / 2 + 0.04, { tile: 1.8, name: 'wc-door' });
    addBox(g, M.glassBlueDark, 0.55, 0.6, 0.05, u, fY + 1.65, D / 2 + 0.09, { tile: 1.8 });
  }
  // 지붕 + 평지붕 마감
  addBox(g, M.concretePale, W + 0.9, 0.28, D + 0.9, 0, rY - 0.14, 0, { tile: 2.4, name: 'wc-roof' });
  addBox(g, M.graniteDark, W + 0.2, 0.04, D + 0.2, 0, rY + 0.02, 0, { tile: 2.2 });
  const sign = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.42, 0.06), textPanel('화장실', 'RESTROOM', 1.5, 0.42));
  sign.position.set(0, fY + 2.45, D / 2 + 0.08);
  g.add(sign);
  return g;
}

// ── 원형공간 4개 ─────────────────────────────────────────────────────────────
export function buildCircularSpaces(L, M) {
  const grp = new THREE.Group();
  grp.name = 'buildings-circularSpaces';
  grp.userData = { kind: 'building', buildingId: 'circularSpaces' };
  const ringT = 0.35;
  L.items.forEach((c, idx) => {
    const g = new THREE.Group();
    g.position.set(c.center[0], 0, c.center[1]);
    g.name = `circularSpace-${idx}`;
    // v3.7.3b: 🛠️ 편집 패널이 원형공간별로 이동(Δx·Δz·Δy)·크기(반경 r)를 실시간 적용할 수 있도록
    //  기준값(중심·기본 반지름·기본 상면/기단 높이)을 userData 에 보존한다 (mergeStatic 대상에서 제외됨).
    g.userData = { kind: 'circularSpace', circularId: `circular_${idx}`, circularIndex: idx, name: c.name,
      baseCenter: [c.center[0], c.center[1]], baseRadius: c.radius, baseTopY: c.topY, baseBaseY: c.baseY };
    const h = c.topY - c.baseY;
    const yc = (c.baseY + c.topY) / 2;
    // 외곽 원통 기단 (사면 매립)
    const drumMat = M.concreteDark;
    const drum = new THREE.Mesh(uvCylGeometry(c.radius, c.radius, h, 36, 2.4), drumMat);
    drum.position.y = yc;
    drum.name = 'circ-drum';
    g.add(drum);
    // 상면 포장 디스크
    const topMat = idx === 2 ? M.wood : (idx === 1 ? M.soil : M.granite);
    const disc = new THREE.Mesh(new THREE.CircleGeometry(c.radius - ringT, 36), topMat);
    disc.rotation.x = -Math.PI / 2;
    disc.position.y = c.topY + 0.012;
    disc.name = 'circ-top';
    g.add(disc);
    // 테두리 링
    const ring = new THREE.Mesh(new THREE.RingGeometry(c.radius - ringT, c.radius, 40), M.graniteDark);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = c.topY + 0.02;
    ring.name = 'circ-rim';
    g.add(ring);
    if (idx === 0) {
      // 원형극장: 안쪽 계단 2단
      for (let k = 1; k <= 2; k++) {
        const rr = c.radius - k * 2.1;
        const step = new THREE.Mesh(new THREE.CylinderGeometry(rr, rr, 0.36 * k, 32), k % 2 ? M.granite : M.concreteWarm);
        step.position.y = c.topY + 0.18 * k;
        g.add(step);
      }
    } else if (idx === 1) {
      // 환경놀이마당: 원형 모래·목재 놀이기구 기둥 4개
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * Math.PI * 2 + 0.4, rr = c.radius * 0.45;
        addCyl(g, M.woodWarm, 0.16, 0.18, 1.6, Math.cos(a) * rr, c.topY + 0.8, Math.sin(a) * rr, { tile: 1.5, name: 'play-post' });
      }
    } else if (idx === 2) {
      // 환경교실: 목재 데크 위 평상 1기
      addBox(g, M.woodDark, 3.0, 0.42, 2.0, 0, c.topY + 0.22, 0, { tile: 1.8, name: 'class-bench' });
    }
    grp.add(g);
  });
  return grp;
}

// ── 원형 수조 3기 ────────────────────────────────────────────────────────────
export function buildCircularBasins(L, M) {
  const grp = new THREE.Group();
  grp.name = 'buildings-circularBasins';
  grp.userData = { kind: 'building', buildingId: 'circularBasins' };
  const wallMat = M.concreteDark.clone();
  wallMat.side = THREE.DoubleSide;
  L.basins.forEach((b, idx) => {
    const g = new THREE.Group();
    g.position.set(b.center[0], 0, b.center[1]);
    g.name = `circularBasin-${idx}`;
    const h = b.wallTopY - b.baseY;
    const yc = (b.baseY + b.wallTopY) / 2;
    const outer = new THREE.Mesh(uvCylGeometry(b.radius, b.radius, h, 32, 2.2), wallMat);
    outer.position.y = yc;
    g.add(outer);
    const inner = new THREE.Mesh(uvCylGeometry(b.radius - b.wallT, b.radius - b.wallT, h - 0.1, 32, 2.2), wallMat);
    inner.position.y = yc;
    g.add(inner);
    const rim = new THREE.Mesh(new THREE.RingGeometry(b.radius - b.wallT, b.radius, 36), M.concretePale);
    rim.rotation.x = -Math.PI / 2;
    rim.position.y = b.wallTopY + 0.005;
    g.add(rim);
    const water = new THREE.Mesh(new THREE.CircleGeometry(b.radius - b.wallT - 0.02, 32), M.poolWaterShallow);
    water.rotation.x = -Math.PI / 2;
    water.position.y = b.waterY;
    water.name = 'basin-water';
    g.add(water);
    // 분수 주춧돌
    addCyl(g, M.graniteDark, 0.28, 0.34, 0.6, 0, b.waterY + 0.1, 0, { tile: 1.5, name: 'basin-spout' });
    grp.add(g);
  });
  return grp;
}

// ── 조류관찰대 ───────────────────────────────────────────────────────────────
export function buildBirdHide(L, M) {
  const g = makeRoot(L.center, L.rot, 'building-birdHide');
  g.userData = { kind: 'building', buildingId: 'birdHide' };
  const W = L.size[0], D = L.size[1];
  const deckY = L.deckY;

  // 1) 목재 말뚝 6기 (수저면 −6.5 → baseY −7.0 매립, 상단 deckY−0.05)
  for (const p of L.piles) {
    addCyl(g, M.woodDark, 0.20, 0.22, p.topY - p.baseY, p.u, (p.baseY + p.topY) / 2, p.v, { radial: 12, tile: 1.6, name: 'bh-pile' });
  }
  // 말뚝 머리 연결 가로보 2열
  for (const p of [L.piles[0], L.piles[L.piles.length - 1]]) {
    addBox(g, M.woodDark, W + 0.5, 0.22, 0.20, 0, deckY - 0.28, p.v, { tile: 1.6, name: 'bh-waler' });
  }
  // 2) 데크 상판 (상면 y 0.70 == 호안 산책로 높이 · 단차 0)
  addBox(g, M.wood, W, 0.26, D, 0, deckY - 0.13, 0, { tile: 1.8, name: 'bh-deck' });
  // 데크 프레임 가장자리
  addBox(g, M.woodDark, W + 0.16, 0.16, 0.16, 0, deckY - 0.30, -D / 2 - 0.02, { tile: 1.6, name: 'bh-fascia' });
  addBox(g, M.woodDark, W + 0.16, 0.16, 0.16, 0, deckY - 0.30, D / 2 + 0.02, { tile: 1.6, name: 'bh-fascia' });
  addBox(g, M.woodDark, 0.16, 0.16, D + 0.16, -W / 2 - 0.02, deckY - 0.30, 0, { tile: 1.6, name: 'bh-fascia' });
  addBox(g, M.woodDark, 0.16, 0.16, D + 0.16, W / 2 + 0.02, deckY - 0.30, 0, { tile: 1.6, name: 'bh-fascia' });

  // 3) 목재 난간 — 삼면 (안쪽 −v 는 산책로에서 진입 개방)
  const railH = 1.06;
  const post = (u, v) => addBox(g, M.woodDark, 0.12, railH, 0.12, u, deckY + railH / 2, v, { tile: 1.5, name: 'bh-rail-post' });
  const railRun = (a, b) => {
    for (const hy of [railH - 0.05, railH * 0.56]) addBeam(g, M.woodDark, [a[0], deckY + hy, a[1]], [b[0], deckY + hy, b[1]], 0.10, 0.09, { tile: 1.5, name: 'bh-rail' });
  };
  const u0 = -W / 2 + 0.12, u1 = W / 2 - 0.12, v0 = -D / 2 + 0.12, v1 = D / 2 - 0.12;
  for (let i = 0; i <= 5; i++) { const u = u0 + (u1 - u0) * (i / 5); post(u, v1); }
  for (let i = 0; i <= 2; i++) { const v = v0 + (v1 - v0) * (i / 2); post(u0, v); post(u1, v); }
  railRun([u0, v1], [u1, v1]);
  railRun([u0, v0], [u0, v1]);
  railRun([u1, v0], [u1, v1]);
  // 진입부 좌우 짧은 난간 (중앙 4 m 개구부)
  post(-1.9, v0); post(1.9, v0);
  railRun([u0, v0], [-1.9, v0]);
  railRun([1.9, v0], [u1, v0]);

  // 4) 차양 퍼골라 (4주 + 슬랫 지붕)
  const pH = 2.35;
  const pu = W / 2 - 0.55, pv = D / 2 - 0.55;
  for (const su of [-1, 1]) {
    for (const sv of [-1, 1]) addBox(g, M.woodDark, 0.16, pH, 0.16, su * pu, deckY + pH / 2, sv * pv, { tile: 1.5, name: 'bh-pergola-post' });
  }
  for (const su of [-1, 1]) addBox(g, M.woodDark, 0.14, 0.22, D + 0.2, su * pu, deckY + pH + 0.11, 0, { tile: 1.5, name: 'bh-pergola-beam' });
  for (let k = 0; k <= 10; k++) {
    const u = -(pu) + (2 * pu) * (k / 10);
    addBox(g, M.wood, 0.09, 0.10, D + 0.5, u, deckY + pH + 0.27, 0, { tile: 1.5, name: 'bh-pergola-slat' });
  }
  // 해설판 (기울어진 안내 패널)
  const panelMat = textPanel('조류관찰대', 'BIRD OBSERVATORY · 한강 철새', 1.9, 0.95);
  const panel = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.95, 0.06), panelMat);
  panel.position.set(-3.2, deckY + 1.25, v1 - 1.15);
  panel.rotation.x = -0.35;
  panel.name = 'bh-info-panel';
  g.add(panel);
  addBox(g, M.woodDark, 0.10, 1.0, 0.10, -3.85, deckY + 0.5, v1 - 1.25, { tile: 1.5 });
  addBox(g, M.woodDark, 0.10, 1.0, 0.10, -2.55, deckY + 0.5, v1 - 1.25, { tile: 1.5 });
  // 관찰용 벤치 (데크 위 고정)
  addBox(g, M.wood, 3.6, 0.10, 0.55, 2.8, deckY + 0.46, v1 - 0.9, { tile: 1.6, name: 'bh-bench-seat' });
  addBox(g, M.woodDark, 0.22, 0.44, 0.5, 1.4, deckY + 0.22, v1 - 0.9, { tile: 1.6 });
  addBox(g, M.woodDark, 0.22, 0.44, 0.5, 4.2, deckY + 0.22, v1 - 0.9, { tile: 1.6 });
  return g;
}
