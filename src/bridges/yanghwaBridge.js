// 선유도 v2 — 2단계: 양화대교 8차선(4+4) + 포켓 2곳 + 진입·순환로 동선
// · 상판 EL +24.50 (y +22.00, anchors.deckELProvisional) — 1:1 표고
// · 동측 덱(4차선) · 서측 덱(4차선) · 중앙분리대 · 양측 인도(바깥 3.55 m)
// · +1차선 테이퍼드 포켓: ① 서측 덱 정문 버스정류장 버스베이(−57…−29) ② 동측 덱 수도양화검문소 정차대(−42…+14)
// · 남단(지반 B) ↔ 선유도 상공(성토 통과) ↔ 북단 연장(지반 C, field ≥ 10 m 육지 안착)
// · 정문 진출입 경사로(서측 게이트 포켓 → 공원 상부) · 검문소 직접 진입 데크(난간 개구부)
//   + 검문소 기준 풋프린트 플레이트 + 동측 순환로 연결선

import * as THREE from 'three';
import {
  buildYanghwaLayout, vAdd, vSub, vScale, vNorm, vRight, projectToPolyline,
} from './bridgeGeometry.js';
import { getGroundHeight, getZoneAt, ZONE_RIVER } from '../terrain/heightQuery.js';
import {
  createMaterials, BoxBatch, CylBatch, stripMesh, solidRibbonMesh, centerRibbon,
  addRailing, yawForDir, addDeckRailing,
} from './bridgeKit.js';

function uniqueSorted(arr) {
  const a = arr.slice().sort((p, q) => p - q);
  const out = [];
  for (const v of a) if (!out.length || Math.abs(v - out[out.length - 1]) > 1e-4) out.push(v);
  return out;
}

// sA..sB 구간의 상대 station 목록 (폴리라인 정점 포함)
function stationList(deck, sA, sB) {
  const list = [sA, sB];
  for (let i = 0; i < deck.pts.length; i++) {
    const s = deck.absToStation(deck.cum[i]);
    if (s > sA + 1e-4 && s < sB - 1e-4) list.push(s);
  }
  return uniqueSorted(list);
}

function latStripMesh(deck, sList, latA, latB, y, material, name) {
  const edgeA = sList.map((s) => deck.at(s, latA));
  const edgeB = sList.map((s) => deck.at(s, latB));
  return stripMesh(edgeA, edgeB, y, y, material, name);
}

function dashMesh(deck, lat, sMin, sMax, y, width, material, name, dash = 4.0, gap = 5.0) {
  const pos = [], idx = [];
  let vcount = 0;
  for (let s = sMin + 1.5; s + dash < sMax; s += dash + gap) {
    const a0 = deck.at(s, lat - width / 2), b0 = deck.at(s, lat + width / 2);
    const a1 = deck.at(s + dash, lat - width / 2), b1 = deck.at(s + dash, lat + width / 2);
    pos.push(a0[0], y, a0[1], b0[0], y, b0[1], b1[0], y, b1[1], a1[0], y, a1[1]);
    idx.push(vcount, vcount + 1, vcount + 2, vcount, vcount + 2, vcount + 3);
    vcount += 4;
  }
  if (vcount === 0) return null;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, material);
  m.name = name;
  return m;
}

// 지형을 따라 흐르는 연회색 산책로 리본 (지반 높이 + offset)
function drapeRibbon(points, width, yOffset, material, name, step = 2.0) {
  // 수역에 걸린 지점은 잘라내고 연속 구간별 리본을 만든다
  const segs = [];
  let cur = [], curY = [];
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i], b = points[i + 1];
    const L = Math.hypot(b.x - a.x, b.z - a.z);
    const n = Math.max(1, Math.ceil(L / step));
    for (let k = (i === 0 ? 0 : 1); k <= n; k++) {
      const f = k / n;
      const x = a.x + (b.x - a.x) * f, z = a.z + (b.z - a.z) * f;
      if (getZoneAt(x, z) === ZONE_RIVER) {
        if (cur.length > 1) segs.push({ pts: cur, ys: curY });
        cur = []; curY = [];
        continue;
      }
      cur.push([x, z]);
      curY.push(getGroundHeight(x, z) + yOffset);
    }
  }
  if (cur.length > 1) segs.push({ pts: cur, ys: curY });
  const g = new THREE.Group();
  g.name = name;
  segs.forEach((seg, i) => {
    const m = centerRibbon(seg.pts, width / 2, seg.ys, 0.10, material, `${name}-${i}`);
    g.add(m);
  });
  return g;
}

export function buildYanghwaBridge(matLib) {
  const L = buildYanghwaLayout();
  const M = createMaterials(matLib);
  const group = new THREE.Group();
  group.name = 'bridges-yanghwa';

  const deckY = L.meta.deckY;
  const cwHalf = L.meta.carriagewayHalfWidth;   // 7.0
  const outerEdge = L.meta.outerEdge;           // 11.3
  const innerEdge = L.meta.innerEdge;           // -7.3
  const tSurf = 0.02;                           // 노면 오버레이 높이 오프셋

  const pierBatch = new BoxBatch();
  const concreteBatch = new BoxBatch();
  const railBatch = new BoxBatch();
  const colCyl = new CylBatch();

  const deckGroups = [];

  // ── 1) 두 덱: 슬래브 · 노면 · 차선 · 포켓 · 난간 ────────────────────────────
  for (const deck of [L.east, L.west]) {
    const g = new THREE.Group();
    g.name = `yanghwa-deck-${deck.id}`;
    const sMin = deck.absToStation(0), sMax = deck.absToStation(deck.length);
    const allS = stationList(deck, sMin, sMax);

    // 슬래브 (두께 1.2)
    const slabA = allS.map((s) => deck.at(s, innerEdge));
    const slabB = allS.map((s) => deck.at(s, outerEdge));
    g.add(solidRibbonMesh(slabA, slabB, deckY, deckY, 1.2, M.concreteDark, `yanghwa-slab-${deck.id}`));

    // 4차선 차도 아스팔트 (lat −7.0 … +7.0)
    g.add(latStripMesh(deck, allS, -cwHalf, cwHalf, deckY + tSurf, M.asphalt, `yanghwa-asphalt-${deck.id}`));
    // 버스전용차선 바깥 1차선 (+3.5 … +7.0) 푸른 회색 면 + 파란 경계선
    g.add(latStripMesh(deck, allS, 3.5, cwHalf, deckY + tSurf + 0.01, M.asphaltBus, `yanghwa-buslane-${deck.id}`));
    g.add(latStripMesh(deck, allS, 3.5 - 0.17, 3.5 + 0.17, deckY + tSurf + 0.04, M.paintBlue, `yanghwa-busline-${deck.id}`));
    // 길어깨(7.0…7.75) · 바깥 인도(7.75…11.3) · 안쪽 연석(−7.3…−7.0)
    g.add(latStripMesh(deck, allS, cwHalf, 7.75, deckY + tSurf, M.shoulder, `yanghwa-shoulder-${deck.id}`));
    g.add(latStripMesh(deck, allS, 7.75, outerEdge, deckY + tSurf + 0.005, M.sidewalk, `yanghwa-sidewalk-${deck.id}`));
    g.add(latStripMesh(deck, allS, innerEdge, -cwHalf, deckY + tSurf + 0.01, M.concreteCap, `yanghwa-innercurb-${deck.id}`));

    // 차선 도색: 가장자리 흰 실선 · 내측 점선 (−3.5, 0)
    g.add(latStripMesh(deck, allS, -cwHalf + 0.06, -cwHalf + 0.20, deckY + tSurf + 0.04, M.paintWhite, `yanghwa-edge-line-in-${deck.id}`));
    g.add(latStripMesh(deck, allS, cwHalf - 0.20, cwHalf - 0.06, deckY + tSurf + 0.04, M.paintWhite, `yanghwa-edge-line-out-${deck.id}`));
    for (const lat of [-3.5, 0.0]) {
      const dm = dashMesh(deck, lat, sMin, sMax, deckY + tSurf + 0.04, 0.15, M.paintWhite, `yanghwa-dashes-${deck.id}-${lat}`);
      if (dm) g.add(dm);
    }

    // 포켓 2곳 (+1차선 테이퍼드) — 해당 덱에만
    for (const pk of L.pockets) {
      if (pk.deck !== deck.id) continue;
      const ss = [];
      for (let s = pk.s0; s < pk.s3 - 1e-6; s += 1.5) ss.push(Math.min(s, pk.s3));
      ss.push(pk.s3);
      const sList = uniqueSorted(ss.concat([pk.s1, pk.s2]));
      // 포켓 아스팔트 (lat 7.0 → edge(s))
      const pA = sList.map((s) => deck.at(s, pk.latIn));
      const pB = sList.map((s) => deck.at(s, pk.edge(s)));
      g.add(stripMesh(pA, pB, deckY + tSurf + 0.018, deckY + tSurf + 0.018, M.asphalt, `yanghwa-pocket-${pk.id}`));
      // 포켓 경계 흰 실선
      const lA = sList.map((s) => deck.at(s, pk.edge(s) - 0.09));
      const lB = sList.map((s) => deck.at(s, pk.edge(s) + 0.09));
      g.add(stripMesh(lA, lB, deckY + tSurf + 0.05, deckY + tSurf + 0.05, M.paintWhite, `yanghwa-pocket-line-${pk.id}`));
    }

    // 바깥 인도 난간 (개구부: 동측 검문소 진입 / 서측 정문 보행 경사로 + 차도 진입 목)
    const gaps = [];
    if (deck.id === 'east') gaps.push([L.cpAccess.s0, L.cpAccess.s1]);
    if (deck.id === 'west') {
      const r0 = L.gateRamp.station - L.gateRamp.width / 2 - 0.15;
      const r1 = L.gateRamp.station + L.gateRamp.width / 2 + 0.15;
      gaps.push([r0, r1]);
      if (L.gateRoad.deckGap) {
        const [g0, g1] = L.gateRoad.deckGap;
        if (g0 <= r1 + 0.8) { gaps.pop(); gaps.push([Math.min(r0, g0), Math.max(r1, g1)]); } // 인도 개구부와 붙어 있으면 하나로 합침
        else gaps.push([g0, g1]);
      }
    }
    addDeckRailing(railBatch, deck, outerEdge - 0.12, deckY + 0.02, gaps, { height: 1.15, postEvery: 2.8 });

    // 동측 덱은 서측 덱보다 북으로 더 길다 — 중앙분리대가 끝난 뒤 안쪽 가장자리 난간
    if (deck.id === 'east') {
      const sA = L.median.sEnd, sB = sMax;
      if (sB > sA + 1) {
        const pts = [deck.at(sA, innerEdge + 0.15), deck.at((sA + sB) / 2, innerEdge + 0.15), deck.at(sB, innerEdge + 0.15)];
        addRailing(railBatch, pts, [deckY + 0.02, deckY + 0.02, deckY + 0.02], { height: 1.15, postEvery: 2.8 });
      }
    }
    deckGroups.push(g);
    group.add(g);
  }

  // ── 2) 중앙분리대 (동측 덱 lat −7.7, 폭 0.78 · 높이 0.9) ────────────────────
  {
    const md = L.median;
    const sL = stationList(L.east, md.sStart, md.sEnd);
    const half = md.width / 2;
    const eA = sL.map((s) => L.east.at(s, md.lat - half));
    const eB = sL.map((s) => L.east.at(s, md.lat + half));
    group.add(solidRibbonMesh(eA, eB, deckY + md.height, deckY + md.height, md.height, M.concreteCap, 'yanghwa-median-barrier'));
  }

  // ── 3) 교각 (수중 → 수저면 −6.5 / 육지 → 지반 −0.5) · 양단 교대 ──────────────
  for (const p of L.piers) {
    const deck = p.bridge === 'east' ? L.east : L.west;
    const proj = projectToPolyline(deck.pts, deck.cum, [p.x, p.z]);
    const h = p.topY - p.baseY;
    if (h <= 0.2) continue;
    pierBatch.add(p.x, p.baseY + h / 2, p.z, 2.8, h, 10.5, yawForDir(proj.dir));
    // 교각 상단 캡 빔
    pierBatch.add(p.x, p.topY - 0.35, p.z, 3.4, 0.9, 12.0, yawForDir(proj.dir));
  }
  for (const a of L.abutments) {
    const deck = a.bridge === 'east' ? L.east : L.west;
    const dir = a.id.includes('North') ? deck.dirAt(deck.absToStation(deck.length)) : deck.dirAt(deck.absToStation(0));
    const h = a.topY - a.baseY;
    concreteBatch.add(a.center[0], a.baseY + h / 2, a.center[1], 5.0, h, 16.5, yawForDir(dir));
  }

  // ── 4) 정문 진출입 경사로 (서측 게이트 포켓 → 관리사무소 북동 광장) ──────────
  const gate = new THREE.Group();
  gate.name = 'yanghwa-gate-access-ramp';
  {
    const G = L.gateRamp;
    const gC = G.pts.map((p) => [p.x, p.z]);
    const gY = G.pts.map((p) => p.y);
    gate.add(centerRibbon(gC, G.width / 2, gY, 0.32, M.sidewalk, 'gate-ramp-slab'));
    const gRail = new BoxBatch();
    for (const sgn of [-1, 1]) {
      const line = [], ys = [];
      for (let i = 0; i < G.pts.length; i++) {
        const a = G.pts[Math.max(0, i - 1)], b = G.pts[Math.min(G.pts.length - 1, i + 1)];
        const d = vNorm([b.x - a.x, b.z - a.z]);
        const r = vRight(d);
        line.push([G.pts[i].x + r[0] * sgn * (G.width / 2 - 0.06), G.pts[i].z + r[1] * sgn * (G.width / 2 - 0.06)]);
        ys.push(G.pts[i].y);
      }
      addRailing(gRail, line, ys, { height: 1.05, postEvery: 2.6, cables: [0.35, 0.62, 0.9] });
    }
    const rm = gRail.build('gate-ramp-railing', M.silver);
    if (rm) gate.add(rm);
    for (const c of G.columns) colCyl.addColumn(c.x, c.z, c.baseY, c.topY, 0.3);
    // 끝단 착지 판 (공원 상부 13.80)
    const endP = G.pts[G.pts.length - 1], prev = G.pts[G.pts.length - 2];
    const dEnd = vNorm([endP.x - prev.x, endP.z - prev.z]);
    gate.add(centerRibbon([[endP.x, endP.z], vAdd([endP.x, endP.z], vScale(dEnd, 0.7))], G.width / 2 + 0.15, [G.endY, G.endY - 0.01], 0.1, M.concrete, 'gate-ramp-end-landing'));
    // 시작부 문턱 판 (덱 인도와 같은 높이)
    const stP = G.pts[0], stN = G.pts[1];
    const dSt = vNorm([stN.x - stP.x, stN.z - stP.z]);
    gate.add(centerRibbon([vSub([stP.x, stP.z], vScale(dSt, 0.5)), [stP.x, stP.z]], G.width / 2, [G.startY, G.startY], 0.1, M.concrete, 'gate-ramp-start-threshold'));
  }
  group.add(gate);

  // ── 4b) 정문 진입 차도 (v3.7) — 인도와 나란히 분리된 아스팔트 차량 진입로 · 중앙분리대 · 가드레일 · 차량/보행 광장 ──
  const gateRoadGrp = new THREE.Group();
  gateRoadGrp.name = 'yanghwa-gate-road';
  {
    const R = L.gateRoad;
    const n = R.pts.length;
    const ys = R.pts.map((p) => p.y);
    const top = (dy) => ys.map((y) => y + dy);
    // 진행 방향 오른쪽(북측) 법선 기준 오프셋 라인 (+lat = 북측, −lat = 남측)
    const rightLine = (lat) => R.pts.map((p, i) => {
      const d = R.dirAt(i);
      const rx = -d[1], rz = d[0];
      return [p.x + rx * lat, p.z + rz * lat];
    });
    const south = (lat) => rightLine(-lat);
    const north = (lat) => rightLine(lat);
    const hw = R.halfWidth, ct = R.curb, tot = R.halfTotal;

    // 1) 콘크리트 슬래브 + 아스팔트 포장 + 양측 연석
    gateRoadGrp.add(solidRibbonMesh(south(tot), north(tot), ys, ys, R.slabT, M.concrete, 'gate-road-slab'));
    gateRoadGrp.add(stripMesh(south(hw), north(hw), top(0.02), top(0.02), M.asphalt, 'gate-road-asphalt'));
    gateRoadGrp.add(solidRibbonMesh(south(tot), south(hw), top(R.curbH), top(R.curbH), 0.55, M.concreteCap, 'gate-road-curb-s'));
    gateRoadGrp.add(solidRibbonMesh(north(hw), north(tot), top(R.curbH), top(R.curbH), 0.55, M.concreteCap, 'gate-road-curb-n'));
    // 2) 차선 도장: 가장자리 흰 실선(±(hw−0.28…hw−0.14)) · 중앙 황색 실선(폭 0.14)
    gateRoadGrp.add(stripMesh(south(hw - 0.14), south(hw - 0.28), top(0.045), top(0.045), M.paintWhite, 'gate-road-edge-line-s'));
    gateRoadGrp.add(stripMesh(north(hw - 0.28), north(hw - 0.14), top(0.045), top(0.045), M.paintWhite, 'gate-road-edge-line-n'));
    gateRoadGrp.add(stripMesh(south(0.07), north(0.07), top(0.045), top(0.045), M.paintYellow, 'gate-road-center-line'));

    // 3) 분리 중앙대 (인도 남측 가장자리 ↔ 차도 북측 연석 바깥 — 가변 폭 콘크리트 띠 + 센터 인레이)
    gateRoadGrp.add(solidRibbonMesh(R.median.edgeA, R.median.edgeB, R.median.ysA, R.median.ysB, R.median.thickness, M.concreteCap, 'gate-road-median'));
    if (R.median.count >= 4) {
      const inA = R.median.edgeA.map((p, i) => {
        const q = R.median.edgeB[i]; const dx = q[0] - p[0], dz = q[1] - p[1]; const L = Math.hypot(dx, dz) || 1;
        return [p[0] + (dx / L) * 0.16, p[1] + (dz / L) * 0.16];
      });
      const inB = R.median.edgeB.map((p, i) => {
        const q = R.median.edgeA[i]; const dx = q[0] - p[0], dz = q[1] - p[1]; const L = Math.hypot(dx, dz) || 1;
        return [p[0] + (dx / L) * 0.16, p[1] + (dz / L) * 0.16];
      });
      gateRoadGrp.add(stripMesh(inA, inB, R.median.ysA.map((y) => y + 0.012), R.median.ysB.map((y) => y + 0.012), M.concreteDark, 'gate-road-median-inlay'));
    }

    // 4) 가드레일 (차도 남측 외곽) · 교각 벤트 (2주식 + 캡보) · 볼라드
    const roadRail = new BoxBatch();
    addRailing(roadRail, R.guardrail.pts, R.guardrail.ys, { height: 1.05, postEvery: 2.4, cables: [0.36, 0.66, 0.96] });
    const rrm = roadRail.build('gate-road-guardrail', M.silver);
    if (rrm) gateRoadGrp.add(rrm);
    const bentBatch = new BoxBatch();
    for (const bt of R.bents) {
      bentBatch.add(bt.x, bt.y - R.slabT - 0.22, bt.z, 0.74, 0.42, 4.5, yawForDir(bt.dir));
      for (const c of bt.cols) colCyl.addColumn(c.x, c.z, c.baseY, c.topY, 0.32);
    }
    const bm = bentBatch.build('gate-road-bents', M.concrete);
    if (bm) gateRoadGrp.add(bm);
    const bollCyl = new CylBatch();
    const bollBand = new CylBatch();
    for (const b of R.bollards) {
      bollCyl.addColumn(b.x, b.z, b.y, b.y + 0.85, 0.10);
      bollBand.addColumn(b.x, b.z, b.y + 0.66, b.y + 0.78, 0.105);
    }
    const bc = bollCyl.build('gate-road-bollards', M.steelGrey);
    if (bc) gateRoadGrp.add(bc);
    const bb = bollBand.build('gate-road-bollard-bands', M.paintWhite);
    if (bb) gateRoadGrp.add(bb);

    // 5) 차량 광장(아스팔트 — 장애인·방문자 주차면 3칸) — 차도 착지부(13.86)와 같은 높이
    const F = R.forecourt;
    const fcx = (F.x0 + F.x1) / 2;
    gateRoadGrp.add(centerRibbon([[fcx, F.z0], [fcx, F.z1]], (F.x1 - F.x0) / 2, [F.topY, F.topY], F.thickness, M.asphalt, 'gate-road-forecourt'));
    const bayLines = new BoxBatch();
    for (const ln of F.bayLines) bayLines.addBeam(ln.a, ln.b, F.topY + 0.022, 0.12, 0.012);
    const bl = bayLines.build('gate-road-bay-lines', M.paintWhite);
    if (bl) gateRoadGrp.add(bl);
    // 차량 광장 가장자리 연석 (남측·동측 — 잔디와 구분)
    const fCurb = new BoxBatch();
    fCurb.add(fcx, F.topY + 0.04, F.z1 - 0.12, F.x1 - F.x0, 0.18, 0.24, 0);
    fCurb.add(F.x1 - 0.12, F.topY + 0.04, (F.z0 + F.z1) / 2, 0.24, 0.18, F.z1 - F.z0, 0);
    const fcm = fCurb.build('gate-road-forecourt-curb', M.concreteCap);
    if (fcm) gateRoadGrp.add(fcm);

    // 6) 보행 정문 광장(화강암 — 인도 착지부 ↔ 관리사무소 앞 광장 연결) + 상징 안내판
    const P = R.walkPlaza;
    for (const [key, rc] of [['main', P.main], ['link', P.link]]) {
      const pcx = (rc.x0 + rc.x1) / 2;
      gateRoadGrp.add(centerRibbon([[pcx, rc.z0], [pcx, rc.z1]], (rc.x1 - rc.x0) / 2, [P.topY, P.topY], P.thickness, M.sidewalk, `gate-walk-plaza-${key}`));
    }
    // 상징 안내판 (선유도공원 — 정문)
    {
      const S = R.entranceSign;
      const sg = new THREE.Group();
      sg.name = 'gate-entrance-sign';
      sg.position.set(S.x, S.y, S.z);
      sg.rotation.y = S.rotY;
      const c = document.createElement('canvas');
      c.width = 640; c.height = 200;
      const g2 = c.getContext('2d');
      g2.fillStyle = '#24323a'; g2.fillRect(0, 0, c.width, c.height);
      g2.strokeStyle = '#b9a97c'; g2.lineWidth = 6; g2.strokeRect(8, 8, c.width - 16, c.height - 16);
      g2.fillStyle = '#f3f0e8'; g2.font = 'bold 82px "Noto Sans KR", "Malgun Gothic", sans-serif';
      g2.textAlign = 'center'; g2.textBaseline = 'middle';
      g2.fillText(S.title, c.width / 2, 82);
      g2.fillStyle = '#b9c7ce'; g2.font = '30px "Noto Sans KR", "Malgun Gothic", sans-serif';
      g2.fillText(S.sub, c.width / 2, 154);
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      const signMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.62, metalness: 0.08 });
      const postMat = M.steelGrey;
      const postGeo = new THREE.BoxGeometry(0.14, 2.5, 0.14);
      for (const su of [-1.15, 1.15]) {
        const post = new THREE.Mesh(postGeo, postMat);
        post.position.set(su, 1.15, 0);
        post.name = 'gate-sign-post';
        sg.add(post);
      }
      const board = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.92, 0.12), signMat);
      board.position.set(0, 2.0, 0.09);
      board.rotation.x = -0.08;
      board.name = 'gate-sign-board';
      sg.add(board);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(2.92, 0.1, 0.32), postMat);
      cap.position.set(0, 2.56, 0.07);
      cap.name = 'gate-sign-cap';
      sg.add(cap);
      gateRoadGrp.add(sg);
    }
  }
  group.add(gateRoadGrp);

  // ── 5) 수도양화검문소 직접 진입 데크 (난간 개구부) ────────────────────────────
  const cpAccess = new THREE.Group();
  cpAccess.name = 'checkpoint-access-deck';
  {
    const A = L.cpAccess;
    const eA0 = L.east.at(A.s0, A.latIn), eA1 = L.east.at(A.s1, A.latIn);
    const eB0 = L.east.at(A.s0, A.latOut), eB1 = L.east.at(A.s1, A.latOut);
    cpAccess.add(solidRibbonMesh([eA0, eA1], [eB0, eB1], A.y, A.y, 0.42, M.sidewalk, 'cp-access-deck-slab'));
    // 세 변 난간 (덱 쪽은 트여 있음 — 개구부)
    const cRail = new BoxBatch();
    addRailing(cRail, [eB0, eB1], [A.y, A.y], { height: 1.1, postEvery: 2.0 });
    addRailing(cRail, [eA0, eB0], [A.y, A.y], { height: 1.1, postEvery: 1.6 });
    addRailing(cRail, [eA1, eB1], [A.y, A.y], { height: 1.1, postEvery: 1.6 });
    const crm = cRail.build('cp-access-railing', M.silver);
    if (crm) cpAccess.add(crm);
    for (const c of A.columns) colCyl.addColumn(c.x, c.z, c.baseY, c.topY, 0.3);
    // 검문소 접합부 랜딩 (건물 가까운 면 쪽으로 0.5 m)
    const dOut = vRight(L.east.dirAt((A.s0 + A.s1) / 2));
    cpAccess.add(solidRibbonMesh(
      [L.east.at(A.s0, A.latOut), L.east.at(A.s1, A.latOut)],
      [vAdd(eB0, vScale(dOut, 0.5)), vAdd(eB1, vScale(dOut, 0.5))],
      A.y, A.y, 0.42, M.concreteCap, 'cp-access-landing',
    ));
  }
  group.add(cpAccess);

  // ── 6) 검문소 기준 풋프린트 플레이트 (3단계 건물 전 얇은 슬래브) ──────────────
  {
    const P = L.checkpointPlate;
    const c = P.center, r = P.rot, su = P.size[0] / 2, sv = P.size[1] / 2;
    const cpUV = (u, v) => [c[0] + u * Math.cos(r) + v * Math.sin(r), c[1] - u * Math.sin(r) + v * Math.cos(r)];
    const A0 = cpUV(-su, -sv), A1 = cpUV(-su, sv);
    const B0 = cpUV(su, -sv), B1 = cpUV(su, sv);
    group.add(solidRibbonMesh([A0, A1], [B0, B1], P.topY, P.topY, P.thickness, M.concreteCap, 'checkpoint-footprint-plate'));
    // 얇은 테두리 (풋프린트 윤곽)
    const border = new BoxBatch();
    const ph = 0.06;
    border.addBeam(A0, A1, P.topY + 0.01, 0.22, ph);
    border.addBeam(B0, B1, P.topY + 0.01, 0.22, ph);
    border.addBeam(A0, B0, P.topY + 0.01, 0.22, ph);
    border.addBeam(A1, B1, P.topY + 0.01, 0.22, ph);
    const bm = border.build('checkpoint-plate-border', M.concreteDark);
    if (bm) group.add(bm);
  }

  // ── 7) 동측 순환로 연결선 (검문소 동측 → 동편 순환로) + 동편 순환로 ──────────
  group.add(drapeRibbon(L.cpLink.points, L.cpLink.width, 0.07, M.pathPale, 'checkpoint-east-loop-link', 1.8));
  group.add(drapeRibbon(L.eastLoop.points, L.eastLoop.width, 0.07, M.pathPale, 'yanghwa-east-loop-walk', 2.2));

  // ── 8) 배치 메시 추가 ────────────────────────────────────────────────────────
  const meshes = [
    pierBatch.build('yanghwa-piers', M.concrete),
    concreteBatch.build('yanghwa-abutments', M.concreteCap),
    railBatch.build('yanghwa-silver-railing', M.silver),
    colCyl.build('yanghwa-access-columns', M.concrete),
  ];
  for (const m of meshes) if (m) group.add(m);

  group.userData = {
    kind: 'yanghwa',
    layout: L,
    deckY,
    pierCount: L.piers.length,
    piersInRiver: L.piers.filter((p) => p.inRiver).length,
  };
  return group;
}
