// 선유도 v2 — 3단계: 시간의 정원·수생식물원 & 수질정화원 & 유리 온실 1동 (v3.9: 온실 2 삭제)
// · 콘크리트 격벽 수반 + 수면(반사·물결 노멀맵) + 수생식물/갈대
// · 수질정화원: 26×43.5 m 4분할 침강 수반(분할 격벽) + 유리 온실 1동(철골+반투명 유리, 장축 22 m)

import * as THREE from 'three';
import { makeRoot, addBox, addBeam, addCyl, uvBoxGeometry, uvCylGeometry } from './buildKit.js';

function buildBasinWalls(group, walls, t, topY, M) {
  for (const w of walls) {
    const h = topY - w.baseY;
    const yc = (w.baseY + topY) / 2;
    const cu = (w.a[0] + w.b[0]) / 2, cv = (w.a[1] + w.b[1]) / 2;
    const alongU = Math.abs(w.b[1] - w.a[1]) < 1e-6;
    if (alongU) addBox(group, M.concrete, w.length + t, h, t, cu, yc, cv, { tile: 2.4, name: 'basin-wall' });
    else addBox(group, M.concrete, t, h, w.length + t, cu, yc, cv, { tile: 2.4, name: 'basin-wall' });
  }
}

function addWaterPlane(group, mat, w, d, y, name) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
  m.rotation.x = -Math.PI / 2;
  m.position.y = y;
  m.name = name;
  group.add(m);
  return m;
}

// 수생식물 클러스터 (잎 블레이드 InstancedMesh)
function addAquaticPlants(group, M, centers, waterY, seed) {
  const bladeGeo = new THREE.ConeGeometry(0.06, 1.0, 4, 1, true);
  bladeGeo.translate(0, 0.5, 0);
  const list = [];
  let s = seed;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  for (const c of centers) {
    const n = 5 + Math.floor(rnd() * 4);
    for (let i = 0; i < n; i++) {
      const a = rnd() * Math.PI * 2, r = rnd() * c.r;
      list.push({
        x: c.u + Math.cos(a) * r, z: c.v + Math.sin(a) * r,
        h: (c.h || 1.1) * (0.7 + rnd() * 0.7), ry: rnd() * Math.PI, lean: (rnd() - 0.5) * 0.35,
        plume: rnd() < 0.35,
      });
    }
  }
  const inst = new THREE.InstancedMesh(bladeGeo, M.leafReed, list.length);
  inst.name = 'aquatic-reeds';
  const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  const pos = new THREE.Vector3();
  list.forEach((b, i) => {
    e.set(b.lean, b.ry, b.lean * 0.6); q.setFromEuler(e);
    pos.set(b.x, waterY - 0.15, b.z);
    mtx.compose(pos, q, new THREE.Vector3(1.6, b.h, 1.6));
    inst.setMatrixAt(i, mtx);
  });
  inst.instanceMatrix.needsUpdate = true;
  inst.frustumCulled = false;
  group.add(inst);
  // 갈대 이삭 (밝은 원뿔 캡) — 일부만
  const plumeGeo = new THREE.ConeGeometry(0.09, 0.42, 5);
  const plumes = list.filter((b) => b.plume);
  const pInst = new THREE.InstancedMesh(plumeGeo, M.reedPlume, Math.max(1, plumes.length));
  pInst.count = plumes.length;
  pInst.name = 'aquatic-plumes';
  plumes.forEach((b, i) => {
    q.identity(); pos.set(b.x + b.lean * 0.25, waterY - 0.15 + b.h + 0.05, b.z);
    mtx.compose(pos, q, new THREE.Vector3(1, 1, 1));
    pInst.setMatrixAt(i, mtx);
  });
  pInst.instanceMatrix.needsUpdate = true;
  pInst.frustumCulled = false;
  group.add(pInst);
}

function addLilyPads(group, M, count, w, d, waterY, seed) {
  const padGeo = new THREE.CircleGeometry(0.42, 10);
  const inst = new THREE.InstancedMesh(padGeo, M.leafA, count);
  inst.name = 'lily-pads';
  const mtx = new THREE.Matrix4(), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));
  const pos = new THREE.Vector3();
  let s = seed;
  const rnd = () => { s = (s * 1103515245 + 12345) >>> 0; return s / 4294967296; };
  for (let i = 0; i < count; i++) {
    pos.set((rnd() - 0.5) * w, waterY + 0.012, (rnd() - 0.5) * d);
    const k = 0.7 + rnd() * 0.8;
    mtx.compose(pos, q, new THREE.Vector3(k, k, k));
    inst.setMatrixAt(i, mtx);
  }
  inst.instanceMatrix.needsUpdate = true;
  inst.frustumCulled = false;
  group.add(inst);
}

// ── v3.7.4 시간의 정원 — 반지하 생태공원 + 상부 육교(가로 1·세로 3) + 하강 계단 2곳 ─────────────
//  · 지형(heightQuery/terrainCore hole)은 수조벽 안쪽 면을 실제로 절토(y 9.20) — 이 빌더는 그 개구부를 콘크리트 수조벽·격벽·바닥으로 마감한다.
//  · 노출 콘크리트 PBR(물자국·세월감) · 내부 십자 격벽(통행 개구부 3곳씩) · 습지 소형 수조 4곳 · 중앙 십자 목재 데크보드 + 디딤석
//  · 상부 육교: 목재 데크(상면 13.90) + 철골 보·조이스트 + 강관 기둥(3번째 세로 줄) + 양측 난간(가로 난간은 교차부 개구)
//  · 외곽 수조벽 코핑 위 추락방지 난간(육교·계단 진입부 개구) · 계단 2곳(27 디딤판 + 양측 경사 난간 + 지상 랜딩)
function tgRailRun(g, M, a, b, baseA, baseB, o) {
  const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz);
  if (L < 0.35) return;
  const h = o.h || 1.05, sp = o.spacing || 2.2;
  const n = Math.max(1, Math.round(L / sp));
  const pm = o.postMat || M.steelDark;
  for (let i = 0; i <= n; i++) {
    const t = i / n, u = a[0] + dx * t, v = a[1] + dz * t, by = baseA + (baseB - baseA) * t;
    addBox(g, pm, 0.06, h + 0.04, 0.06, u, by + (h + 0.04) / 2, v, { tile: 1.2, name: (o.name || 'tg-rail') + '-post' });
  }
  const yA = baseA + h + 0.03, yB = baseB + h + 0.03;
  addBeam(g, M.woodWarm, [a[0], yA, a[1]], [b[0], yB, b[1]], 0.085, 0.06, { tile: 1.2, name: (o.name || 'tg-rail') + '-handrail' });
  addBeam(g, M.steelSilver, [a[0], baseA + h * 0.54, a[1]], [b[0], baseB + h * 0.54, b[1]], 0.045, 0.04, { tile: 1.2, name: (o.name || 'tg-rail') + '-midrail' });
  addBeam(g, M.steelDark, [a[0], baseA + 0.09, a[1]], [b[0], baseB + 0.09, b[1]], 0.035, 0.14, { tile: 1.2, name: (o.name || 'tg-rail') + '-toe' });
}

export function buildTimeGarden(L, M) {
  const g = makeRoot(L.center, L.rot, 'building-timeGarden');
  g.userData = { kind: 'building', buildingId: 'timeGarden' };
  const W = L.size[0], D = L.size[1], t = L.curbT;
  const hu = W / 2, hv = D / 2;
  const groundY = L.groundY, topY = L.topY, floorY = L.floorY, baseY = L.baseY;
  const innerU = L.sunken.innerU, innerV = L.sunken.innerV;
  const copingH = 0.10;
  const wallBodyTop = topY - copingH;                       // 콘크리트 벽체 상단 13.74 · 그 위 화강암 코핑 0.10 → 13.84

  // 1) 외곽 콘크리트 수조벽 4면 (노출 콘크리트 PBR — 물자국·거푸집 결) + 화강암 코핑
  //    v5.0: per_v0 서벽은 중앙 bay(u opening.u0…u1)를 개방해 두 조각으로 세운다 — 서측 확장 지하 정원과 직결.
  for (const w of L.walls) {
    const h = wallBodyTop - baseY, yc = (baseY + wallBodyTop) / 2;
    const alongU = Math.abs(w.b[1] - w.a[1]) < 1e-6;         // false → u 고정 벽(v 방향 길이)
    if (!alongU) {
      const l = w.length + t, mid = (w.a[1] + w.b[1]) / 2;
      addBox(g, M.concrete, t, h, l, w.a[0], yc, mid, { tile: 2.4, name: 'tg-basin-wall' });
      addBox(g, M.concreteDark, t + 0.02, 0.55, l + 0.02, w.a[0], floorY + 0.30, mid, { tile: 2.0, name: 'tg-wall-damp-band' });
      continue;
    }
    const spans = [];
    if (w.opening) {
      // 개구부 양옆 두 조각: 바깥쪽 끝은 모서리 마감(+t/2), 개구부 쪽 끝은 정확히 u0/u1
      spans.push([w.a[0] - t / 2, w.opening.u0], [w.opening.u1, w.b[0] + t / 2]);
    } else spans.push([w.a[0] - t / 2, w.b[0] + t / 2]);
    for (const [u0s, u1s] of spans) {
      const l = u1s - u0s, mid = (u0s + u1s) / 2;
      addBox(g, M.concrete, l, h, t, mid, yc, w.a[1], { tile: 2.4, name: 'tg-basin-wall' });
      addBox(g, M.concreteDark, l + 0.02, 0.55, t + 0.02, mid, floorY + 0.30, w.a[1], { tile: 2.0, name: 'tg-wall-damp-band' });
    }
  }
  // 코핑 (화강암 0.58 폭 — 안쪽 0.05 오버행 · 모서리 겹침 0 을 위해 u면은 v면 사이 길이로)
  //    v5.0: per_v0 코핑은 개구부(u0…u1)를 비워 두 조각으로.
  {
    const v0w = L.walls.find((w) => w.id === 'per_v0');
    const op = v0w && v0w.opening;
    if (op) {
      const ua = -hu - 0.065, ub = hu + 0.065;
      addBox(g, M.graniteDark, op.u0 - ua, copingH, 0.58, (ua + op.u0) / 2, topY - copingH / 2, -hv, { tile: 2.0, name: 'tg-coping' });
      addBox(g, M.graniteDark, ub - op.u1, copingH, 0.58, (op.u1 + ub) / 2, topY - copingH / 2, -hv, { tile: 2.0, name: 'tg-coping' });
    } else {
      addBox(g, M.graniteDark, W + 0.13, copingH, 0.58, 0, topY - copingH / 2, -hv, { tile: 2.0, name: 'tg-coping' });
    }
  }
  addBox(g, M.graniteDark, W + 0.13, copingH, 0.58, 0, topY - copingH / 2, hv, { tile: 2.0, name: 'tg-coping' });
  for (const su of [-1, 1]) addBox(g, M.graniteDark, 0.58, copingH, D + 0.13 - 1.16, su * hu, topY - copingH / 2, 0, { tile: 2.0, name: 'tg-coping' });

  // 2) 반지하 바닥 슬래브 (top = floorY 9.20 · 하면 baseY 8.60)
  addBox(g, M.soil, innerU * 2, floorY - baseY, innerV * 2, 0, (baseY + floorY) / 2, 0, { tile: 2.8, name: 'tg-floor-slab' });

  // 3) 내부 십자 격벽 4면 (바닥→13.62 · 통행 개구부 3곳씩 · 콘크리트)
  for (const p of L.partitions) {
    for (const b of p.boxes) {
      const len = b.a1 - b.a0, mid = (b.a0 + b.a1) / 2, h = b.y1 - b.y0, yc = (b.y0 + b.y1) / 2;
      if (p.axis === 'v') addBox(g, M.concrete, p.thickness, h, len, p.coord, yc, mid, { tile: 2.3, name: 'tg-partition' });
      else addBox(g, M.concrete, len, h, p.thickness, mid, yc, p.coord, { tile: 2.3, name: 'tg-partition' });
    }
  }

  // 4) 습지 소형 수조 4곳 (조약돌 둑 타원 + 수면 타원)
  for (const p of L.pools) {
    const bed = new THREE.Mesh(new THREE.CircleGeometry(1, 40), M.pebble);
    bed.rotation.x = -Math.PI / 2; bed.scale.set(p.ru + 0.62, p.rv + 0.62, 1);
    bed.position.set(p.u, floorY + 0.022, p.v); bed.name = 'tg-pool-bed'; bed.renderOrder = 0; g.add(bed);
    const rim = new THREE.Mesh(new THREE.CircleGeometry(1, 40), M.mud);
    rim.rotation.x = -Math.PI / 2; rim.scale.set(p.ru + 1.25, p.rv + 1.25, 1);
    rim.position.set(p.u, floorY + 0.012, p.v); rim.name = 'tg-pool-mud'; rim.renderOrder = 0; g.add(rim);
    const wat = new THREE.Mesh(new THREE.CircleGeometry(1, 44), M.pondWater);
    wat.rotation.x = -Math.PI / 2; wat.scale.set(p.ru, p.rv, 1);
    wat.position.set(p.u, p.waterY, p.v); wat.name = 'tg-pool-water'; wat.renderOrder = 1; g.add(wat);
  }

  // 5) 반지하 바닥 산책로 — 중앙 십자 목재 데크보드 · 계단 하단 화강암 패드 · 디딤석
  for (const b of L.floor.boardwalks) {
    const w = b.u1 - b.u0, d = b.v1 - b.v0;
    addBox(g, M.wood, w, 0.07, d, (b.u0 + b.u1) / 2, b.topY - 0.035, (b.v0 + b.v1) / 2, { tile: 1.6, name: 'tg-floor-boardwalk' });
    // 데크보드 이음 띠 (0.9 m 간격 얇은 woodDark)
    if (d > w) { for (let k = 1; k * 0.9 < d - 0.3; k++) addBox(g, M.woodDark, w - 0.06, 0.012, 0.05, (b.u0 + b.u1) / 2, b.topY + 0.008, b.v0 + k * 0.9, { tile: 1.4, name: 'tg-board-joint' }); }
    else { for (let k = 1; k * 0.9 < w - 0.3; k++) addBox(g, M.woodDark, 0.05, 0.012, d - 0.06, b.u0 + k * 0.9, b.topY + 0.008, (b.v0 + b.v1) / 2, { tile: 1.4, name: 'tg-board-joint' }); }
  }
  for (const p of L.floor.pads) addBox(g, M.granite, p.u1 - p.u0, 0.10, p.v1 - p.v0, (p.u0 + p.u1) / 2, p.topY - 0.05, (p.v0 + p.v1) / 2, { tile: 1.8, name: 'tg-floor-pad' });
  if (L.floor.stones.length) {
    const sg = uvCylGeometry(1, 1, 0.09, 14, 1.6);
    const inst = new THREE.InstancedMesh(sg, M.graniteDark, L.floor.stones.length);
    inst.name = `tg-stepping-stones-${L.floor.stones.length}`;
    const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), pos = new THREE.Vector3(), sc = new THREE.Vector3();
    L.floor.stones.forEach((st, i) => {
      e.set(0, (i * 1.37) % 6.283, 0); q.setFromEuler(e);
      pos.set(st.u, st.y - 0.045, st.v); sc.set(st.r, 1, st.r * 0.84);
      mtx.compose(pos, q, sc); inst.setMatrixAt(i, mtx);
    });
    inst.instanceMatrix.needsUpdate = true; inst.frustumCulled = false; g.add(inst);
  }

  // 6) 상부 육교(보행 데크교) — 가로 1줄 + 세로 3줄 (교차부는 가로 데크가 연속 · 세로 3줄이 양측면에 맞대어 끊김)
  const ov = L.overpass;
  const deckTop = ov.deckTopY, plankT = ov.plankT, beamH = ov.beamH, beamW = ov.beamW, bw = ov.width, bHalf = bw / 2;
  const beamTop = deckTop - plankT, beamBot = beamTop - beamH;
  for (const d of ov.decks) {
    const len = d.a1 - d.a0, mid = (d.a0 + d.a1) / 2;
    const isV = d.axis === 'v';
    // 목재 데크 상판 (상면 13.90) + 이음 띠
    if (isV) addBox(g, M.wood, bw, plankT, len, d.coord, deckTop - plankT / 2, mid, { tile: 1.7, name: 'tg-bridge-deck' });
    else addBox(g, M.wood, len, plankT, bw, mid, deckTop - plankT / 2, d.coord, { tile: 1.7, name: 'tg-bridge-deck' });
    for (let k = 1; k * 1.8 < len - 0.25; k++) {
      const a = d.a0 + k * 1.8;
      if (isV) addBox(g, M.woodDark, bw - 0.04, 0.012, 0.045, d.coord, deckTop + 0.007, a, { tile: 1.4, name: 'tg-bridge-plank-joint' });
      else addBox(g, M.woodDark, 0.045, 0.012, bw - 0.04, a, deckTop + 0.007, d.coord, { tile: 1.4, name: 'tg-bridge-plank-joint' });
    }
    // 철골 주거더 2본 (단면 0.16 × 0.22) + 횡조이스트
    for (const sd of [-1, 1]) {
      const off = sd * (bHalf - 0.28);
      if (isV) addBox(g, M.steelDark, beamW, beamH, len, d.coord + off, beamTop - beamH / 2, mid, { tile: 1.8, name: 'tg-bridge-girder' });
      else addBox(g, M.steelDark, len, beamH, beamW, mid, beamTop - beamH / 2, d.coord + off, { tile: 1.8, name: 'tg-bridge-girder' });
    }
    const nJ = Math.max(1, Math.round(len / 2.2));
    for (let k = 0; k <= nJ; k++) {
      const a = d.a0 + (len * k) / nJ;
      if (isV) addBox(g, M.steelDark, bw - 0.46, 0.10, 0.08, d.coord, beamTop - 0.06, a, { tile: 1.8, name: 'tg-bridge-joist' });
      else addBox(g, M.steelDark, 0.08, 0.10, bw - 0.46, a, beamTop - 0.06, d.coord, { tile: 1.8, name: 'tg-bridge-joist' });
    }
    // 양측 안전 난간 — 가로 데크는 교차부(railGaps)에서 끊는다
    const gaps = (d.railGaps || []).slice().sort((p, q) => p.c - q.c);
    for (const sd of [-1, 1]) {
      const off = sd * (bHalf - 0.075);
      let cur = d.a0 + 0.12;
      const end = d.a1 - 0.12;
      const runs = [];
      for (const gp of gaps) {
        const ga = gp.c - gp.half, gb = gp.c + gp.half;
        if (ga > cur + 0.2) runs.push([cur, Math.min(ga, end)]);
        cur = Math.max(cur, gb);
      }
      if (end > cur + 0.2) runs.push([cur, end]);
      for (const [ra, rb] of runs) {
        if (isV) tgRailRun(g, M, [d.coord + off, ra], [d.coord + off, rb], deckTop, deckTop, { h: ov.railH, name: 'tg-bridge-rail' });
        else tgRailRun(g, M, [ra, d.coord + off], [rb, d.coord + off], deckTop, deckTop, { h: ov.railH, name: 'tg-bridge-rail' });
      }
    }
    // 지지 강관 기둥 (세 번째 세로 줄 — 격벽 없는 곳): 바닥 9.20 → 보 하면 13.63
    for (const pu of (d.piers || [])) {
      for (const sd of [-1, 1]) {
        const off = sd * (bHalf - 0.28);
        const h = beamBot - floorY;
        addCyl(g, M.steelDark, 0.135, 0.15, h, pu, floorY + h / 2, d.coord + off, { tile: 1.5, radial: 10, name: 'tg-bridge-pier' });
        addBox(g, M.steelDark, 0.36, 0.05, 0.36, pu, floorY + 0.025, d.coord + off, { tile: 1.2, name: 'tg-bridge-pier-base' });
      }
      addBox(g, M.steelDark, 0.14, 0.14, bw - 0.72, pu, beamBot - 0.09, d.coord, { tile: 1.4, name: 'tg-bridge-pier-cap' });
    }
  }

  // 7) 하강 계단 2곳 — 콘크리트 27 디딤판 + 목재/강관 양측 난간 + 지상 랜딩(화강암 13.90)
  for (const s of L.stairs) {
    const land = s.landing;
    const lw = land.u1 - land.u0, ld = land.v1 - land.v0;
    addBox(g, M.granite, lw, 0.10, ld, (land.u0 + land.u1) / 2, land.topY - 0.05, (land.v0 + land.v1) / 2, { tile: 1.8, name: 'tg-stair-landing' });
    // 랜딩 가장자리 연석 띠
    if (s.runAxis === 'v') addBox(g, M.graniteDark, lw + 0.04, 0.06, 0.12, (land.u0 + land.u1) / 2, land.topY + 0.0, land.v0 + 0.06, { tile: 1.6, name: 'tg-stair-landing-curb' });
    else addBox(g, M.graniteDark, 0.12, 0.06, ld + 0.04, land.u1 - 0.06, land.topY + 0.0, (land.v0 + land.v1) / 2, { tile: 1.6, name: 'tg-stair-landing-curb' });
    for (const k of s.steps) {
      const w = k.u1 - k.u0, d = k.v1 - k.v0, h = k.topY - k.bottomY, yc = k.topY - h / 2;
      addBox(g, M.concrete, w, h, d, (k.u0 + k.u1) / 2, yc, (k.v0 + k.v1) / 2, { tile: 1.6, name: 'tg-stair-step' });
      // 디딤판 앞코 화강암 논징 (0.03 m)
      if (s.runAxis === 'v') addBox(g, M.graniteDark, w, 0.03, 0.06, (k.u0 + k.u1) / 2, k.topY + 0.012, k.v1 - 0.03, { tile: 1.4, name: 'tg-stair-nosing' });
      else addBox(g, M.graniteDark, 0.06, 0.03, d, k.u0 + 0.03, k.topY + 0.012, (k.v0 + k.v1) / 2, { tile: 1.4, name: 'tg-stair-nosing' });
    }
    // 양측 경사 난간 — 상단 랜딩(13.90) → 하단 바닥(9.20)
    const a0 = s.across[0] + 0.08, a1 = s.across[1] - 0.08;
    if (s.runAxis === 'v') {
      const vTop = s.topCoord - 0.05, vBot = s.bottomCoord + 0.02;
      for (const au of [a0, a1]) tgRailRun(g, M, [au, vTop], [au, vBot], s.topY, s.bottomY, { h: 1.02, spacing: 2.0, name: 'tg-stair-rail' });
    } else {
      const uTop = s.topCoord + 0.05, uBot = s.bottomCoord - 0.02;
      for (const av of [a0, a1]) tgRailRun(g, M, [uTop, av], [uBot, av], s.topY, s.bottomY, { h: 1.02, spacing: 2.0, name: 'tg-stair-rail' });
    }
  }

  // 7b) 덩굴원 퍼골라 (반지하 바닥 u 18.3 · v 11.0 · 2.8×3.2 m) — 목재 기둥 4 + 상부 보·슬랫 (담쟁이 카드는 zones37 buildVines)
  {
    const pu = 18.3, pv = 11.0, pw = 2.8, pd = 3.2, ph = 2.35;
    const pTop = floorY + ph;
    for (const su of [-1, 1]) for (const sv of [-1, 1]) addBox(g, M.woodDark, 0.15, ph, 0.15, pu + su * (pw / 2 - 0.12), floorY + ph / 2, pv + sv * (pd / 2 - 0.12), { tile: 1.4, name: 'tg-pergola-post' });
    for (const su of [-1, 1]) addBox(g, M.woodDark, 0.12, 0.16, pd, pu + su * (pw / 2 - 0.12), pTop + 0.08, pv, { tile: 1.4, name: 'tg-pergola-beam' });
    for (let k = 0; k < 7; k++) addBox(g, M.wood, pw + 0.35, 0.06, 0.11, pu, pTop + 0.19, pv - pd / 2 + 0.2 + (k * (pd - 0.4)) / 6, { tile: 1.4, name: 'tg-pergola-slat' });
    for (const sv of [-1, 1]) addBox(g, M.wood, pw, 0.10, 0.09, pu, pTop + 0.12, pv + sv * (pd / 2 - 0.12), { tile: 1.4, name: 'tg-pergola-purlin' });
  }

  // 8) 외곽 지상 추락방지 난간 — 수조벽 코핑 위(13.84) 둘레, 육교·계단 진입부는 개구
  for (const r of L.rimRail) {
    for (const [a, b] of r.segments) {
      if (r.fixedAxis === 'v') tgRailRun(g, M, [a, r.coord], [b, r.coord], r.baseY, r.baseY, { h: r.height, spacing: 2.1, name: 'tg-rim-rail' });
      else tgRailRun(g, M, [r.coord, a], [r.coord, b], r.baseY, r.baseY, { h: r.height, spacing: 2.1, name: 'tg-rim-rail' });
    }
  }
  return g;
}

export function buildWaterPurification(L, M) {
  const g = makeRoot(L.center, L.rot, 'building-waterPurification');
  g.userData = { kind: 'building', buildingId: 'waterPurification' };
  const W = L.size[0], D = L.size[1], t = L.curbT;
  buildBasinWalls(g, L.walls, t, L.topY, M);
  addWaterPlane(g, M.poolWaterLarge, W - 2 * t, D - 2 * t, L.waterY, 'purification-water');
  addAquaticPlants(g, M, [
    { u: -6.5, v: -15, r: 2.2, h: 1.2 }, { u: 6.5, v: -14, r: 2.2, h: 1.3 }, { u: -6.5, v: 14, r: 2.4, h: 1.2 },
    { u: 6.5, v: 15, r: 2.2, h: 1.3 }, { u: -6.5, v: 0, r: 1.6, h: 1.0 }, { u: 6.5, v: 0, r: 1.6, h: 1.0 },
  ], L.waterY, 5501);
  addLilyPads(g, M, 18, W - 6, D - 6, L.waterY, 4411);
  // 분할 격벽 위 관찰 데크
  addBox(g, M.wood, 1.1, 0.08, D - 2 * t - 0.4, 0, L.topY + 0.04, 0, { tile: 1.8, name: 'purification-deck-v' });
  addBox(g, M.wood, W - 2 * t - 0.4, 0.08, 1.1, 0, L.topY + 0.04, 0, { tile: 1.8, name: 'purification-deck-u' });
  // 가장자리 연석
  addBox(g, M.graniteDark, W + 0.3, 0.10, 0.5, 0, L.topY + 0.02, -D / 2, { tile: 2.2, name: 'purification-curb' });
  addBox(g, M.graniteDark, W + 0.3, 0.10, 0.5, 0, L.topY + 0.02, D / 2, { tile: 2.2, name: 'purification-curb' });
  addBox(g, M.graniteDark, 0.5, 0.10, D + 0.3, -W / 2, L.topY + 0.02, 0, { tile: 2.2, name: 'purification-curb' });
  addBox(g, M.graniteDark, 0.5, 0.10, D + 0.3, W / 2, L.topY + 0.02, 0, { tile: 2.2, name: 'purification-curb' });
  return g;
}

// ── 유리 온실 1동 (v3.7.1 리디자인) — 「선유도 컨서버토리」 비대칭 멀티베이 현대 유리 온실 ─────────────────
//  · 하이 아트리움: 박공 유리동(처마 4.5 · 용마루 7.4 m) + 노출 흰 철골 포털 트러스 9프레임 + 슬림 멀리언 + 용마루 천창 루버
//  · 동측 로우 윙: 계단식(2단) 글래스 루프 저층부(다크 스틸 프레임) — 높은 메인 홀에 붙는 낮은 온실동
//  · 노출 콘크리트 기단 · 화강암 바닥 · 내부 식재 베드·야자/관엽·중앙 석재 수로(작은 물길)·화강암 벤치
//  · 남서(공원 쪽) 목재/스틸 포털 캐노피 + 청색 유리 슬라이딩 주출입문, 북동 박공 서비스 출입문
function buildGreenhouse(L, gi, M) {
  const g = makeRoot(L.center, L.rot, `building-greenhouse-${gi}`);
  g.userData = { kind: 'building', buildingId: `greenhouse_${gi}` };
  const W = L.size[0], D = L.size[1];
  const halfU = W / 2, halfV = D / 2;
  const floorY = L.floorY, eaveY = L.eaveY, ridgeY = L.ridgeY, baseY = L.baseY;
  const A = L.atrium, WG = L.wing, LT = L.lantern, PT = L.portal;
  const cA = (A.u0 + A.u1) / 2;                 // 아트리움(용마루) 중심 u
  const hallW = A.u1 - A.u0, hallL = A.v1 - A.v0;
  const rise = ridgeY - eaveY;
  const qt = M.steelWhite, qd = M.steelDark, glass = M.glassGreen;

  // 1) 기단(노출 콘크리트 매립 슬래브) + 화강암 바닥
  addBox(g, M.concreteDark, W, floorY - baseY, D, 0, (baseY + floorY) / 2, 0, { tile: 2.4, name: 'gh-base' });
  addBox(g, M.granite, W - 0.5, 0.06, D - 0.5, 0, floorY + 0.03, 0, { tile: 2.0, name: 'gh-floor' });
  // 기단 노출 콘크리트 띠 (건물 둘레 0.22 m — 지반 위 0.28 m)
  for (const sgn of [-1, 1]) {
    addBox(g, M.concrete, W - 0.44, 0.34, 0.22, 0, floorY + 0.11, sgn * (halfV - 0.11), { tile: 2.0, name: 'gh-plinth-v' });
    addBox(g, M.concrete, 0.22, 0.34, D - 0.44, sgn * (halfU - 0.11), floorY + 0.11, 0, { tile: 2.0, name: 'gh-plinth-u' });
  }

  // 2) 철골 기둥 (레이아웃 posts — atrium=흰 철골 · wing=다크 스틸 · portal=다크 스틸)
  L.posts.forEach((p) => {
    const mat = p.role === 'atrium' ? qt : qd;
    addBox(g, mat, p.size || 0.18, p.topY - p.baseY, p.size || 0.18, p.u, (p.baseY + p.topY) / 2, p.v, { tile: 1.6, name: `gh-post-${p.role}` });
  });

  // 3) 아트리움 — 노출 흰 철골 포털 트러스 9프레임 (기둥은 위에서 생성)
  {
    const nF = L.posts.filter((p) => p.role === 'atrium').length / 2 - 1;
    const vFrames = [];
    for (let iv = 0; iv <= nF; iv++) vFrames.push(A.v0 + ((A.v1 - A.v0) * iv) / nF);
    for (const v of vFrames) {
      // 처마보·평보·킹포스트·중간 수평재·수직 스트럿 (W 트러스)
      addBeam(g, qt, [A.u0, eaveY - 0.10, v], [A.u1, eaveY - 0.10, v], 0.10, 0.14, { tile: 1.6, name: 'gh-tie' });
      addBeam(g, qt, [cA, eaveY - 0.05, v], [cA, ridgeY - 0.12, v], 0.11, 0.12, { tile: 1.6, name: 'gh-kingpost' });
      const midY = eaveY + rise * 0.52;
      const uL = A.u0 + (cA - A.u0) * 0.52, uR = A.u1 - (A.u1 - cA) * 0.52;
      addBeam(g, qt, [uL, midY, v], [uR, midY, v], 0.07, 0.10, { tile: 1.6, name: 'gh-midtie' });
      addBeam(g, qt, [uL, eaveY - 0.06, v], [uL, midY, v], 0.06, 0.09, { tile: 1.6, name: 'gh-strut' });
      addBeam(g, qt, [uR, eaveY - 0.06, v], [uR, midY, v], 0.06, 0.09, { tile: 1.6, name: 'gh-strut' });
    }
    // 종방향 부재 — 처마 도리 2열 · 중도리 2열 · 용마루보
    for (const u of [A.u0, A.u1]) addBeam(g, qt, [u, eaveY, A.v0], [u, eaveY, A.v1], 0.15, 0.17, { tile: 1.6, name: 'gh-eave-purlin' });
    addBeam(g, qt, [cA, ridgeY, A.v0], [cA, ridgeY, A.v1], 0.16, 0.20, { tile: 1.6, name: 'gh-ridge' });
    for (const sgn of [-1, 1]) {
      const u = sgn < 0 ? A.u0 + (cA - A.u0) * 0.5 : A.u1 - (A.u1 - cA) * 0.5;
      addBeam(g, qt, [u, eaveY + rise * 0.5, A.v0], [u, eaveY + rise * 0.5, A.v1], 0.07, 0.10, { tile: 1.6, name: 'gh-purlin' });
    }
    // 슬림 멀리언 — 지붕면(처마→용마루) 1.09 m 간격 · 측벽 수직(1.09 m) + 중간 횡창대
    const nM = Math.round(hallL / 1.09);
    for (let k = 1; k < nM; k++) {
      const v = A.v0 + (hallL * k) / nM;
      addBeam(g, qt, [A.u0, eaveY + 0.02, v], [cA, ridgeY - 0.02, v], 0.055, 0.075, { tile: 1.8, name: 'gh-roof-mullion' });
      addBeam(g, qt, [A.u1, eaveY + 0.02, v], [cA, ridgeY - 0.02, v], 0.055, 0.075, { tile: 1.8, name: 'gh-roof-mullion' });
      for (const u of [A.u0, A.u1]) addBox(g, qt, 0.07, eaveY - 0.42 - floorY, 0.07, u, (floorY + 0.42 + eaveY) / 2, v, { tile: 1.8, name: 'gh-wall-mullion' });
    }
    for (const u of [A.u0, A.u1]) addBeam(g, qt, [u, floorY + (eaveY - floorY) * 0.55, A.v0], [u, floorY + (eaveY - floorY) * 0.55, A.v1], 0.06, 0.08, { tile: 1.8, name: 'gh-transom' });

    // 반투명 유리 — 지붕 2면 + 측벽 + 박공면(사각 + 삼각)
    const slopeLen = Math.hypot(hallW / 2, rise), slopeAng = Math.atan2(rise, hallW / 2);
    const vMid = (A.v0 + A.v1) / 2;
    for (const sgn of [-1, 1]) {
      const uMid = sgn < 0 ? (A.u0 + cA) / 2 : (A.u1 + cA) / 2;
      const roofPanel = addBox(g, glass, slopeLen, 0.04, hallL, uMid, (eaveY + ridgeY) / 2, vMid, { rz: -sgn * slopeAng, name: `gh${gi}-glass-roof` });
      roofPanel.renderOrder = 2;
      const side = addBox(g, glass, 0.04, eaveY - floorY, hallL, sgn < 0 ? A.u0 : A.u1, floorY + (eaveY - floorY) / 2, vMid, { name: `gh${gi}-glass-side` });
      side.renderOrder = 2;
      addBox(g, M.concreteDark, 0.16, 0.55, hallL, sgn < 0 ? A.u0 : A.u1, floorY + 0.275, vMid, { tile: 2.0, name: 'gh-curb' });
    }
    for (const sv of [-1, 1]) {
      const vEdge = sv < 0 ? A.v0 : A.v1;
      const rect = addBox(g, glass, hallW, eaveY - floorY, 0.04, cA, floorY + (eaveY - floorY) / 2, vEdge, { name: `gh${gi}-glass-gable` });
      rect.renderOrder = 2;
      const triShape = new THREE.Shape();
      triShape.moveTo(-hallW / 2, 0); triShape.lineTo(hallW / 2, 0); triShape.lineTo(0, rise); triShape.lineTo(-hallW / 2, 0);
      const tri = new THREE.Mesh(new THREE.ShapeGeometry(triShape), glass);
      tri.position.set(cA, eaveY, vEdge);
      if (sv < 0) tri.rotation.y = Math.PI;
      tri.renderOrder = 2;
      tri.name = `gh${gi}-glass-gable-top`;
      g.add(tri);
      addBox(g, M.concreteDark, hallW, 0.55, 0.16, cA, floorY + 0.275, vEdge, { tile: 2.0, name: 'gh-curb-end' });
    }

    // 용마루 천창 루버 (raised lantern) — 유리 측판 + 유리 캡 + 다크 스틸 수평 루버 슬랫
    {
      const lv0 = LT.v0, lv1 = LT.v1, lLen = lv1 - lv0, lMid = (lv0 + lv1) / 2;
      const topY = ridgeY + LT.rise;
      for (const sgn of [-1, 1]) {
        const side = addBox(g, glass, 0.04, LT.rise, lLen, cA + sgn * LT.halfW, ridgeY + LT.rise / 2, lMid, { name: 'gh-lantern-glass' });
        side.renderOrder = 2;
        const cap = addBox(g, glass, LT.halfW + 0.34, 0.04, lLen, cA + sgn * (LT.halfW + 0.34) / 2, topY + 0.06, lMid, { rz: -sgn * 0.16, name: 'gh-lantern-cap' });
        cap.renderOrder = 2;
        for (let k = 0; k < 5; k++) addBox(g, qd, 0.035, 0.035, lLen, cA + sgn * (LT.halfW + 0.045), ridgeY + 0.14 + k * 0.155, lMid, { tile: 1.6, name: 'gh-lantern-louver' });
        addBox(g, qd, 0.07, 0.07, lLen, cA + sgn * (LT.halfW + 0.04), topY + 0.02, lMid, { tile: 1.6, name: 'gh-lantern-rail' });
      }
      addBox(g, qd, 0.12, 0.07, lLen + 0.2, cA, topY + 0.10, lMid, { tile: 1.6, name: 'gh-lantern-ridge' });
      // 천창 양끝 — 통유리 + 슬림 다크 스틸 틀 (종전 통판은 검은 상자처럼 보여서 유리로 교체)
      for (const sv of [-1, 1]) {
        const ev = sv < 0 ? lv0 : lv1;
        const eg = addBox(g, glass, LT.halfW * 2, LT.rise, 0.04, cA, ridgeY + LT.rise / 2, ev, { name: 'gh-lantern-end-glass' });
        eg.renderOrder = 2;
        addBox(g, qd, LT.halfW * 2 + 0.06, 0.06, 0.08, cA, ridgeY + 0.03, ev, { tile: 1.6, name: 'gh-lantern-end-sill' });
        addBox(g, qd, LT.halfW * 2 + 0.06, 0.06, 0.08, cA, topY - 0.02, ev, { tile: 1.6, name: 'gh-lantern-end-head' });
        for (const sgn of [-1, 1]) addBox(g, qd, 0.05, LT.rise, 0.07, cA + sgn * LT.halfW, ridgeY + LT.rise / 2, ev, { tile: 1.6, name: 'gh-lantern-end-post' });
      }
    }
  }

  // 4) 동측 계단식 글래스 윙 — 2단 셰드 루프(낮은 외측 베이 + 중간 베이), 다크 스틸 프레임
  {
    const wLen = WG.v1 - WG.v0, wMid = (WG.v0 + WG.v1) / 2;
    const uM = WG.midU;                            // 두 단의 경계 u
    const yOuter = floorY + WG.eaveH, yMid = floorY + WG.midH, yHigh = floorY + WG.highH;
    const bay1 = uM - WG.u0, bay2 = WG.u1 - uM;
    const ang1 = Math.atan2(yMid - yOuter, bay1), len1 = Math.hypot(bay1, yMid - yOuter);
    const ang2 = Math.atan2(yHigh - yMid, bay2), len2 = Math.hypot(bay2, yHigh - yMid);
    // 셰드 유리 지붕 2단
    const p1 = addBox(g, glass, len1, 0.04, wLen, (WG.u0 + uM) / 2, (yOuter + yMid) / 2, wMid, { rz: ang1, name: 'gh-wing-roof-1' });
    p1.renderOrder = 2;
    const p2 = addBox(g, glass, len2, 0.04, wLen, (uM + WG.u1) / 2, (yMid + yHigh) / 2, wMid, { rz: ang2, name: 'gh-wing-roof-2' });
    p2.renderOrder = 2;
    // 다크 스틸 종방향 보 — 외측 처마 · 단 경계 · 홀 접합부(상단)
    addBeam(g, qd, [WG.u0, yOuter, WG.v0], [WG.u0, yOuter, WG.v1], 0.12, 0.15, { tile: 1.6, name: 'gh-wing-eave' });
    addBeam(g, qd, [uM, yMid, WG.v0], [uM, yMid, WG.v1], 0.11, 0.13, { tile: 1.6, name: 'gh-wing-step' });
    addBeam(g, qd, [WG.u1, yHigh, WG.v0], [WG.u1, yHigh, WG.v1], 0.12, 0.15, { tile: 1.6, name: 'gh-wing-head' });
    // 횡방향 다크 스틸 라프터 9프레임 + 멀리언
    const nR = Math.round(wLen / 2.2);
    for (let k = 0; k <= nR; k++) {
      const v = WG.v0 + (wLen * k) / nR;
      addBeam(g, qd, [WG.u0, yOuter, v], [uM, yMid, v], 0.08, 0.11, { tile: 1.8, name: 'gh-wing-rafter' });
      addBeam(g, qd, [uM, yMid, v], [WG.u1, yHigh, v], 0.08, 0.11, { tile: 1.8, name: 'gh-wing-rafter' });
      if (k > 0 && k < nR) {
        addBox(g, qd, 0.065, yOuter - 0.30 - floorY, 0.065, WG.u0, (floorY + 0.30 + yOuter) / 2, v, { tile: 1.8, name: 'gh-wing-mullion' });
        addBeam(g, qd, [WG.u0, yOuter + 0.02, v], [uM, yMid - 0.02, v], 0.05, 0.07, { tile: 1.8, name: 'gh-wing-mullion-top' });
        addBeam(g, qd, [uM, yMid + 0.02, v], [WG.u1, yHigh - 0.02, v], 0.05, 0.07, { tile: 1.8, name: 'gh-wing-mullion-top' });
      }
    }
    // 외측 유리벽 + 콘크리트 커프 + 중간 횡창대
    const wGlass = addBox(g, glass, 0.04, yOuter - floorY, wLen, WG.u0, floorY + (yOuter - floorY) / 2, wMid, { name: 'gh-wing-glass' });
    wGlass.renderOrder = 2;
    addBox(g, M.concreteDark, 0.16, 0.55, wLen, WG.u0, floorY + 0.275, wMid, { tile: 2.0, name: 'gh-wing-curb' });
    addBeam(g, qd, [WG.u0, floorY + (yOuter - floorY) * 0.55, WG.v0], [WG.u0, floorY + (yOuter - floorY) * 0.55, WG.v1], 0.055, 0.075, { tile: 1.8, name: 'gh-wing-transom' });
    // 윙 양끝 박공 유리 (사다리꼴: u=WG.u0→uM→WG.u1 따라 높이 상승)
    for (const sv of [-1, 1]) {
      const vEdge = sv < 0 ? WG.v0 : WG.v1;
      const sh = new THREE.Shape();
      const pts = [[WG.u0, 0], [WG.u1, 0], [WG.u1, WG.highH], [uM, WG.midH], [WG.u0, WG.eaveH]];
      sh.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) sh.lineTo(pts[i][0], pts[i][1]); sh.lineTo(pts[0][0], pts[0][1]);
      const gm = new THREE.Mesh(new THREE.ShapeGeometry(sh), glass);
      // Shape XY 평면 → 로컬 (u,y) 평면: x=u, y=높이, z=vEdge (유리 DoubleSide)
      gm.position.set(0, floorY, vEdge);
      gm.renderOrder = 2;
      gm.name = 'gh-wing-gable';
      g.add(gm);
      addBox(g, M.concreteDark, WG.u1 - WG.u0, 0.55, 0.16, (WG.u0 + WG.u1) / 2, floorY + 0.275, vEdge, { tile: 2.0, name: 'gh-wing-curb-end' });
    }
  }

  // 5) 남서 목재/스틸 포털 캐노피 + 청색 유리 슬라이딩 주출입문
  {
    const pU = (PT.u0 + PT.u1) / 2, pW = PT.u1 - PT.u0, pL = PT.v1 - PT.v0, pV = (PT.v0 + PT.v1) / 2;
    const topY = floorY + PT.h;
    // 포털 목재 데크
    addBox(g, M.woodWarm, pW - 0.3, 0.06, pL - 0.25, pU, floorY + 0.065, pV, { tile: 1.6, name: 'gh-portal-deck' });
    // 목재 지붕 슬랫 캐노피 (폭 방향 슬랫 8열 + 스틸 테두리 보)
    for (let k = 0; k < 8; k++) {
      const v = PT.v0 + 0.2 + (k * (pL - 0.4)) / 7;
      addBox(g, M.woodWarm, pW + 0.5, 0.14, 0.13, pU, topY + 0.06, v, { tile: 1.6, name: 'gh-portal-slat' });
    }
    for (const sgn of [-1, 1]) addBeam(g, qd, [PT.u0 + (PT.u1 - PT.u0) / 2 + sgn * (pW / 2 + 0.2), topY + 0.14, PT.v0 + 0.15], [PT.u0 + (PT.u1 - PT.u0) / 2 + sgn * (pW / 2 + 0.2), topY + 0.14, PT.v1], 0.10, 0.14, { tile: 1.6, name: 'gh-portal-edge' });
    for (const v of [PT.v0 + 0.12, PT.v1]) addBeam(g, qd, [PT.u0 - 0.2, topY + 0.02, v], [PT.u1 + 0.2, topY + 0.02, v], 0.10, 0.14, { tile: 1.6, name: 'gh-portal-beam' });
    // 주출입문 — 청색 유리 슬라이딩 도어 (SW 박공 v=A.v0 중앙)
    const du = (PT.u0 + PT.u1) / 2;
    addBox(g, M.glassBlue, 2.7, 2.55, 0.08, du, floorY + 1.31, A.v0 - 0.05, { name: `gh${gi}-door` });
    addBox(g, qd, 2.95, 0.12, 0.16, du, floorY + 2.65, A.v0 - 0.07, { tile: 1.4, name: 'gh-door-head' });
    for (const sgn of [-1, 1]) addBox(g, qd, 0.12, 2.7, 0.16, du + sgn * 1.42, floorY + 1.34, A.v0 - 0.07, { tile: 1.4, name: 'gh-door-jamb' });
    addBox(g, qd, 0.06, 2.55, 0.12, du, floorY + 1.31, A.v0 - 0.09, { tile: 1.4, name: 'gh-door-mullion' });
    // 북동 박공 서비스 출입문 (v=A.v1 · 용마루 u=cA)
    addBox(g, M.glassBlue, 1.7, 2.3, 0.08, cA, floorY + 1.19, A.v1 + 0.05, { name: `gh${gi}-door-ne` });
    addBox(g, qd, 1.9, 0.10, 0.14, cA, floorY + 2.40, A.v1 + 0.06, { tile: 1.4, name: 'gh-door-ne-head' });
    for (const sgn of [-1, 1]) addBox(g, qd, 0.10, 2.35, 0.14, cA + sgn * 0.9, floorY + 1.22, A.v1 + 0.06, { tile: 1.4, name: 'gh-door-ne-jamb' });
  }

  // 6) 내부 — 중앙 석재 수로(작은 물길) · 식재 베드 3열 · 야자/관엽 · 화강암 벤치
  {
    const rillU = cA;                                 // 아트리움 중앙(용마루 아래) 수로
    const rv0 = A.v0 + 1.6, rv1 = A.v1 - 1.4, rLen = rv1 - rv0, rMid = (rv0 + rv1) / 2;
    addBox(g, M.graniteDark, 1.24, 0.10, rLen + 0.5, rillU, floorY + 0.055, rMid, { tile: 1.6, name: 'gh-rill-edge' });
    addBox(g, M.poolWaterShallow, 0.94, 0.02, rLen, rillU, floorY + 0.115, rMid, { tile: 1.4, name: 'gh-rill-water' });
    // 수로 징검다리 화강암 판 4장
    for (let k = 0; k < 4; k++) addBox(g, M.granite, 1.5, 0.07, 0.62, rillU, floorY + 0.15, rv0 + 2.4 + k * 4.6, { tile: 1.4, name: 'gh-rill-step' });

    // 식재 베드 — 아트리움 좌·우 2열 + 동측 윙 1열
    const beds = [
      { u: (A.u0 + rillU) / 2 - 0.06, w: 1.62, v0: rv0, v1: rv1, mat: 'main' },
      { u: (A.u1 + rillU) / 2 + 0.06, w: 1.62, v0: rv0, v1: rv1, mat: 'main' },
      { u: (WG.u0 + WG.u1) / 2, w: 1.7, v0: WG.v0 + 1.0, v1: WG.v1 - 1.0, mat: 'wing' },
    ];
    const blobGeo = new THREE.IcosahedronGeometry(0.34, 1);
    const blobSets = { leafA: [], leafB: [], leafPine: [] };
    beds.forEach((b, bi) => {
      const len = b.v1 - b.v0, vc = (b.v0 + b.v1) / 2, top = floorY + 0.52;
      addBox(g, M.soil, b.w, 0.42, len, b.u, floorY + 0.27, vc, { tile: 1.6, name: 'gh-bed' });
      addBox(g, M.woodDark, b.w + 0.09, 0.10, len + 0.09, b.u, top, vc, { tile: 1.6, name: 'gh-bed-edge' });
      const n = Math.round(len / 1.05);
      for (let k = 0; k < n; k++) {
        const v = b.v0 + 0.7 + (k * (len - 1.4)) / Math.max(1, n - 1);
        const kind = (k + bi) % 5 === 2 ? 'leafPine' : ((k + bi) % 2 ? 'leafA' : 'leafB');
        const s = 0.72 + ((k * 7 + bi * 3) % 7) / 10;
        const u = b.u + (((k % 3) - 1) * 0.38);
        blobSets[kind].push({ u, v, y: top + 0.32 + (k % 2) * 0.14 + s * 0.16, s });
      }
      // 키 큰 관엽(야자) — 베드마다 1~2그루: 줄기 + 부채꼴 잎 7장
      const palms = bi < 2 ? [b.v0 + len * 0.27, b.v0 + len * 0.72] : [b.v0 + len * 0.34, b.v0 + len * 0.68];
      palms.forEach((pv, pi) => {
        const ph = (bi === 2 ? 2.2 : 3.0) + ((bi + pi) % 2) * 0.55;
        const pu = b.u + (pi ? 0.18 : -0.16);
        addCyl(g, M.trunk, 0.09, 0.13, ph, pu, top + ph / 2, pv, { radial: 6, tile: 1.2, name: 'gh-palm-trunk' });
        const cy = top + ph - 0.05;
        for (let f = 0; f < 7; f++) {
          const a = (f / 7) * Math.PI * 2 + pi * 0.7;
          const frond = addBox(g, f % 2 ? M.leafB : M.leafA, 0.22, 0.035, 1.30, pu + Math.sin(a) * 0.62, cy + 0.16, pv + Math.cos(a) * 0.62, { tile: 1.0, name: 'gh-palm-frond' });
          frond.rotation.y = a;
          frond.rotation.x = -0.40;
        }
      });
    });
    // 블롭 식재 InstancedMesh (leafA · leafB · leafPine)
    const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), pos = new THREE.Vector3();
    for (const [kind, list] of Object.entries(blobSets)) {
      if (!list.length) continue;
      const mat = kind === 'leafA' ? M.leafA : kind === 'leafB' ? M.leafB : M.leafPine;
      const inst = new THREE.InstancedMesh(blobGeo, mat, list.length);
      inst.name = `gh${gi}-plants-${kind}`;
      list.forEach((b, i) => {
        pos.set(b.u, b.y, b.v);
        mtx.compose(pos, q, new THREE.Vector3(b.s * 1.15, b.s * 1.0, b.s * 1.15));
        inst.setMatrixAt(i, mtx);
      });
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      g.add(inst);
    }
    // 화강암 벤치 2기 (수로 옆)
    addBox(g, M.graniteDark, 2.2, 0.44, 0.52, (A.u0 + rillU) / 2 - 0.06, floorY + 0.28, A.v0 + 2.2, { tile: 1.6, name: 'gh-bench' });
    addBox(g, M.graniteDark, 2.2, 0.44, 0.52, (A.u1 + rillU) / 2 + 0.06, floorY + 0.28, A.v1 - 2.0, { tile: 1.6, name: 'gh-bench' });
  }
  return g;
}

export function buildGreenhouses(L, M) {
  const grp = new THREE.Group();
  grp.name = 'building-greenhouses';
  grp.userData = { kind: 'building', buildingId: 'greenhouses' };
  L.greenhouses.forEach((gh, i) => grp.add(buildGreenhouse(gh, i, M)));
  return grp;
}
