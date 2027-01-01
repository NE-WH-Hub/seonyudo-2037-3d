// 선유도 v2 — 2단계: 양화대교 8차선(4+4) + 포켓 2곳 + 진입·순환로 동선
// · 상판 EL +24.50 (y +22.00, anchors.deckELProvisional) — 1:1 표고
// · 동측 덱(4차선) · 서측 덱(4차선) · 중앙분리대 · 양측 인도(바깥 3.55 m)
// · +1차선 테이퍼드 포켓(이중 흰 실선): ① 서측 덱 정문 버스정류장 버스베이(−57…−29) ② 동측 덱 수도양화검문소 정차대(−42…+14)
// · 남단(지반 B) ↔ 선유도 상공(성토 통과) ↔ 북단 연장(지반 C, field ≥ 10 m 육지 안착)
// · v3.8 정문 출입구(2026.06 로드뷰 8장): 도로 높이 붉은 보도블록 인도 · 흰 세로 철제 울타리 · `선유도공원` 간판 돌담
//   · 검은 세로 철문 · 주황 탄성봉 · 버스정류장·벤치·안내판
//   · v3.9.1: 정문 세트(검은 철문·돌기둥·간판 돌담·안내판·벤치·버스정류장)를 gateWalk 개구부(빨간 네모 s −5.14…0.28)로 통째 이전
//     — 옛 자리(s −44…−28)에는 흰 세로 철제 울타리·주황 탄성봉이 끊김 없이 이어지고, 철문을 지나면 곧장 화강암 계단→직선 도보로 이어진다.
//   · v3.7 까지의 허공 교각식 고가 램프(gateRamp·gateRoad)는 전면 제거
// · 중앙분리대: 노랑·검정 사선 방호벽 + 상단 레일 + T자형 쌍두 가로등 + `60` 속도제한 표지
// · 검문소 직접 진입 데크(난간 개구부) + 검문소 기준 풋프린트 플레이트 + 동측 순환로 연결선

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

// 경로 가장자리에서 지반 아래까지 내려가는 사면 스커트(에이프런) — 진행 방향(i 증가) 기준
// outSign>0 이면 오른쪽(+right)이, <0 이면 왼쪽(−right)이 바깥면. 위에서 아래로 향하는 쿼드 스트립.
function apronMesh(topPts, topYs, botPts, botYs, outSign, material, name) {
  const n = topPts.length;
  const pos = [], uvs = [], idx = [];
  let cum = 0;
  for (let i = 0; i < n; i++) {
    if (i > 0) cum += Math.hypot(topPts[i][0] - topPts[i - 1][0], topPts[i][1] - topPts[i - 1][1]);
    const h = Math.max(0, topYs[i] - botYs[i]);
    pos.push(topPts[i][0], topYs[i], topPts[i][1]);
    pos.push(botPts[i][0], botYs[i], botPts[i][1]);
    uvs.push(cum / 3.2, 0, cum / 3.2, h / 3.2);
  }
  for (let i = 0; i < n - 1; i++) {
    if (topYs[i] - botYs[i] < 0.05 && topYs[i + 1] - botYs[i + 1] < 0.05) continue;
    const t0 = 2 * i, b0 = 2 * i + 1, t1 = 2 * i + 2, b1 = 2 * i + 3;
    if (outSign > 0) idx.push(t0, b0, b1, t0, b1, t1);
    else idx.push(t0, b1, b0, t0, t1, b1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, material);
  m.name = name || 'apron';
  return m;
}

// 지형을 따라 흐르는 연회색 산책로 리본 (지반 높이 + offset)
function drapeRibbon(points, width, yOffset, material, name, step = 2.0) {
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
    g.add(centerRibbon(seg.pts, width / 2, seg.ys, 0.10, material, `${name}-${i}`));
  });
  return g;
}

// ── 정문 출입구 전용 캔버스 텍스처·메시 헬퍼 (v3.8) ───────────────────────────
function makeCanvasTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function seededRand(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// 노랑·검정 사선 방호벽 텍스처 (uv: u=호장/period, v=높이/period)
function makeStripeTexture() {
  const t = makeCanvasTexture(128, 128, (g, w, h) => {
    g.fillStyle = '#f2c21d'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#24272b';
    const band = w / 4;
    for (let i = -h - w; i < w + h; i += band * 2) {
      g.beginPath();
      g.moveTo(i, 0); g.lineTo(i + band, 0); g.lineTo(i + band + h, h); g.lineTo(i + h, h);
      g.closePath(); g.fill();
    }
    // 약간의 마모·얼룩 (깔끔한 가독성 유지 범위)
    const r = seededRand(20377);
    for (let k = 0; k < 90; k++) {
      g.fillStyle = `rgba(60,60,60,${0.04 + r() * 0.06})`;
      g.fillRect(r() * w, r() * h, 1 + r() * 3, 1 + r() * 2);
    }
  });
  t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.RepeatWrapping;
  return t;
}

// `60` 원형 속도제한 표지
function makeSpeedSignTexture(value) {
  return makeCanvasTexture(256, 256, (g, w, h) => {
    g.fillStyle = '#f7f7f4';
    g.beginPath(); g.arc(w / 2, h / 2, w * 0.49, 0, Math.PI * 2); g.fill();
    g.lineWidth = w * 0.115; g.strokeStyle = '#d2232a';
    g.beginPath(); g.arc(w / 2, h / 2, w * 0.425, 0, Math.PI * 2); g.stroke();
    g.fillStyle = '#16181b';
    g.font = `bold ${Math.round(h * 0.44)}px "Noto Sans KR", "Malgun Gothic", Arial, sans-serif`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(String(value), w / 2, h / 2 + h * 0.035);
  });
}

// 담쟁이 덮인 회색 콘크리트/돌담 `선유도공원` 간판 벽 텍스처 (19727)
function makeSignWallTexture(title, sub) {
  return makeCanvasTexture(1024, 512, (g, w, h) => {
    const r = seededRand(31027);
    // 1) 노출 콘크리트/화강암 블록 벽
    g.fillStyle = '#9ea4a3'; g.fillRect(0, 0, w, h);
    for (let k = 0; k < 900; k++) {
      const v = 140 + Math.floor(r() * 50);
      g.fillStyle = `rgba(${v},${v + 3},${v + 1},${0.05 + r() * 0.08})`;
      g.fillRect(r() * w, r() * h, 8 + r() * 38, 6 + r() * 26);
    }
    // 블록 줄눈 (4단 · 엇갈림)
    g.strokeStyle = 'rgba(70,74,74,0.55)'; g.lineWidth = 3;
    for (let row = 0; row <= 4; row++) {
      const y = (h / 4) * row;
      g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke();
      const off = (row % 2) * 76;
      for (let x = off; x < w; x += 152) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, Math.min(h, y + h / 4)); g.stroke(); }
    }
    // 상단 코핑 그림자
    g.fillStyle = 'rgba(40,44,44,0.28)'; g.fillRect(0, 0, w, 16);
    // 2) 담쟁이 덩굴 — 왼쪽 38% + 상단 띠 (19727)
    const leaf = (x, y, rad, col) => {
      g.fillStyle = col;
      g.beginPath(); g.ellipse(x, y, rad, rad * 0.72, r() * Math.PI, 0, Math.PI * 2); g.fill();
    };
    const ivyCols = ['#2f5a2c', '#3a6a33', '#457a3a', '#2a4f27', '#548a45', '#3f7038'];
    for (let k = 0; k < 520; k++) {
      const fx = r();
      // 왼쪽 덩굴 덩어리 (x 0..0.4) + 위쪽 가장자리로 번지는 띠
      let x, y;
      if (fx < 0.82) {
        const u = r();
        const edge = 0.36 + 0.10 * Math.sin(u * 9.0) + 0.05 * Math.sin(u * 23.0);
        x = u * w; if (u > edge) continue;
        y = r() * h;
        if (u > edge - 0.12 && r() < 0.5) continue;
      } else {
        x = r() * w * 0.62; y = r() * h * 0.22;
      }
      leaf(x, y, 10 + r() * 16, ivyCols[Math.floor(r() * ivyCols.length)]);
    }
    // 덩굴 줄기
    g.strokeStyle = 'rgba(60,48,34,0.55)'; g.lineWidth = 3;
    for (let k = 0; k < 16; k++) {
      const x0 = 30 + r() * 300;
      g.beginPath(); g.moveTo(x0, 0);
      let x = x0, y = 0;
      while (y < h * (0.55 + r() * 0.45)) { x += (r() - 0.5) * 46; y += 16 + r() * 26; g.lineTo(x, y); }
      g.stroke();
    }
    // 3) 문구 — 오른쪽 60%: 작은 원형 휘장 + `선유도공원` + `Seonyudo Park`
    const cx = w * 0.64;
    g.fillStyle = '#2e3a35';
    g.beginPath(); g.arc(w * 0.425, h * 0.47, 30, 0, Math.PI * 2); g.lineWidth = 6; g.strokeStyle = '#2e3a35'; g.stroke();
    g.beginPath(); g.arc(w * 0.425, h * 0.47, 16, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#20282a';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = 'bold 122px "Noto Sans KR", "Malgun Gothic", "NanumGothic", sans-serif';
    g.fillText(title, cx + 22, h * 0.46);
    g.fillStyle = '#2b3336';
    g.font = 'bold 50px "Noto Sans KR", "Malgun Gothic", Arial, sans-serif';
    g.fillText(sub, cx + 22, h * 0.68);
    // 글자 음각 하이라이트
    g.strokeStyle = 'rgba(255,255,255,0.22)'; g.lineWidth = 2;
  });
}

function makeBusSignTexture() {
  return makeCanvasTexture(256, 320, (g, w, h) => {
    g.fillStyle = '#1c4e9c'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#f4f7fb';
    g.fillRect(40, 54, 176, 106);                 // 차체
    g.beginPath(); g.arc(78, 172, 22, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(178, 172, 22, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#1c4e9c';
    g.fillRect(56, 70, 62, 40); g.fillRect(130, 70, 70, 40);  // 창
    g.fillStyle = '#f4f7fb';
    g.font = 'bold 46px "Noto Sans KR", "Malgun Gothic", sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('버스정류장', w / 2, 238);
    g.font = 'bold 28px Arial, sans-serif';
    g.fillText('BUS STOP', w / 2, 286);
  });
}

function makeTimetableTexture() {
  return makeCanvasTexture(256, 320, (g, w, h) => {
    g.fillStyle = '#f6f6f2'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#1c4e9c'; g.fillRect(0, 0, w, 54);
    g.fillStyle = '#ffffff'; g.font = 'bold 30px "Noto Sans KR", "Malgun Gothic", sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('버스 운행 안내', w / 2, 29);
    g.strokeStyle = '#8b96a0'; g.lineWidth = 2;
    const r = seededRand(7741);
    for (let i = 0; i < 9; i++) {
      const y = 78 + i * 26;
      g.fillStyle = i % 3 === 0 ? '#1c4e9c' : '#5b646d';
      g.fillRect(16, y, 40 + r() * 30, 9);
      for (let k = 0; k < 4; k++) { g.fillStyle = '#7c858d'; g.fillRect(84 + k * 42, y, 26 + r() * 10, 9); }
    }
  });
}

function makeInfoBoardTexture(title, sub) {
  return makeCanvasTexture(512, 680, (g, w, h) => {
    g.fillStyle = '#f4f4ef'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#3d5b46'; g.lineWidth = 14; g.strokeRect(8, 8, w - 16, h - 16);
    g.fillStyle = '#2f5b3c';
    g.fillRect(24, 24, w - 48, 118);
    g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = 'bold 76px "Noto Sans KR", "Malgun Gothic", sans-serif';
    g.fillText(title, w / 2, 86);
    g.fillStyle = '#38403c'; g.font = 'bold 34px "Noto Sans KR", "Malgun Gothic", sans-serif';
    g.fillText(sub, w / 2, 190);
    const r = seededRand(5512);
    for (let i = 0; i < 12; i++) {
      const y = 246 + i * 32;
      g.fillStyle = i % 4 === 0 ? '#2f5b3c' : '#6c7570';
      g.fillRect(44, y, 90 + r() * 70, 10);
      g.fillStyle = '#8d948f';
      g.fillRect(190, y, 120 + r() * 190, 9);
      g.fillRect(330, y + 0, 60 + r() * 90, 9);
    }
  });
}

// 노랑·검정 사선 방호벽 리본 메시 (측면 UV 정확 — 전용)
function stripedBarrierMesh(edgeA, edgeB, baseY, topY, period, material, name) {
  const n = edgeA.length;
  const pos = [], uvs = [], idx = [];
  const cum = [0];
  for (let i = 1; i < n; i++) cum.push(cum[i - 1] + Math.hypot(edgeA[i][0] - edgeA[i - 1][0], edgeA[i][1] - edgeA[i - 1][1]));
  const H = topY - baseY;
  const pushStrip = (la, ya, lb, yb, uvFn) => {
    const base = pos.length / 3;
    for (let i = 0; i < n; i++) {
      pos.push(la[i][0], ya(i), la[i][1]); uvs.push(...uvFn(i, 0));
      pos.push(lb[i][0], yb(i), lb[i][1]); uvs.push(...uvFn(i, 1));
    }
    for (let i = 0; i < n - 1; i++) {
      const a = base + 2 * i, b = a + 1, c = a + 2, d = a + 3;
      idx.push(a, b, d, a, d, c);
    }
  };
  const yT = () => topY, yB = () => baseY;
  pushStrip(edgeA, yT, edgeB, yT, (i, k) => [cum[i] / period, k * 0.5 * (H / period)]);   // 상면
  pushStrip(edgeA, yT, edgeA, yB, (i, k) => [cum[i] / period, (1 - k) * H / period]);    // 측면 A
  pushStrip(edgeB, yT, edgeB, yB, (i, k) => [cum[i] / period, (1 - k) * H / period]);    // 측면 B
  const addCap = (pa, pb) => {
    const base = pos.length / 3;
    pos.push(pa[0], topY, pa[1], pb[0], topY, pb[1], pb[0], baseY, pb[1], pa[0], baseY, pa[1]);
    uvs.push(0, 0, 0.5 * H / period, 0, 0.5 * H / period, H / period, 0, H / period);
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  };
  addCap(edgeA[0], edgeB[0]); addCap(edgeA[n - 1], edgeB[n - 1]);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, material);
  m.name = name;
  return m;
}

// callee-정합: path edge 라인의 solid 리본 두께 — 양 가장자리 지반 아래로 최소 0.25 m 매립
function edgeThickness(eA, eB, minT) {
  const out = [];
  for (let i = 0; i < eA.pts.length; i++) {
    const top = Math.max(eA.ys[i], eB.ys[i]);
    const g = Math.min(eA.gYs[i], eB.gYs[i]);
    out.push(Math.max(minT, top - g + 0.25));
  }
  return out;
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
    // v3.8 (19723/19725): 버스전용차선 — 중앙분리대 쪽 안쪽 1차선(−7.0 … −3.5) 푸른 회색 면 + 파란 경계선
    g.add(latStripMesh(deck, allS, -cwHalf, -3.5, deckY + tSurf + 0.01, M.asphaltBus, `yanghwa-buslane-${deck.id}`));
    g.add(latStripMesh(deck, allS, -3.5 - 0.17, -3.5 + 0.17, deckY + tSurf + 0.04, M.paintBlue, `yanghwa-busline-${deck.id}`));
    // 길어깨(7.0…7.75) · 바깥 인도(7.75…11.3) · 안쪽 연석(−7.3…−7.0)
    g.add(latStripMesh(deck, allS, cwHalf, 7.75, deckY + tSurf, M.shoulder, `yanghwa-shoulder-${deck.id}`));
    g.add(latStripMesh(deck, allS, 7.75, outerEdge, deckY + tSurf + 0.005, M.sidewalk, `yanghwa-sidewalk-${deck.id}`));
    g.add(latStripMesh(deck, allS, innerEdge, -cwHalf, deckY + tSurf + 0.01, M.concreteCap, `yanghwa-innercurb-${deck.id}`));

    // 차선 도색: 가장자리 흰 실선 · 내측 점선 (0, +3.5 — −3.5 는 파란 버스전용선)
    g.add(latStripMesh(deck, allS, -cwHalf + 0.06, -cwHalf + 0.20, deckY + tSurf + 0.04, M.paintWhite, `yanghwa-edge-line-in-${deck.id}`));
    g.add(latStripMesh(deck, allS, cwHalf - 0.20, cwHalf - 0.06, deckY + tSurf + 0.04, M.paintWhite, `yanghwa-edge-line-out-${deck.id}`));
    for (const lat of [0.0, 3.5]) {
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
      // v3.8: 포켓 경계 이중 흰 실선 (19721/19719 로드뷰 — 이중 실선으로 분리되는 +1차선 포켓 · 포켓 가장자리 안쪽 2본)
      for (const off of [-0.36, -0.13]) {
        const lA = sList.map((s) => deck.at(s, pk.edge(s) + off - 0.065));
        const lB = sList.map((s) => deck.at(s, pk.edge(s) + off + 0.065));
        g.add(stripMesh(lA, lB, deckY + tSurf + 0.05, deckY + tSurf + 0.05, M.paintWhite, `yanghwa-pocket-line-${pk.id}-${off < -0.2 ? 'a' : 'b'}`));
      }
    }

    // 바깥 인도 난간 (개구부: 동측 검문소 진입 / 서측 정문 출입구 전면 — 흰 세로 철제 울타리로 이어짐)
    const gaps = [];
    if (deck.id === 'east') gaps.push([L.cpAccess.s0, L.cpAccess.s1]);
    if (deck.id === 'west') {
      const dg = L.gateFront.deckGap;
      gaps.push([dg[0], dg[1]]);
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

  // ── 2) 중앙분리대 (v3.8 · 19723/19725) — 노랑·검정 사선 방호벽 + 상단 레일 + T자 쌍두 가로등 + `60` 표지 ──
  {
    const md = L.median;
    const sL = stationList(L.east, md.sStart, md.sEnd);
    const half = md.width / 2;
    const eA = sL.map((s) => L.east.at(s, md.lat - half));
    const eB = sL.map((s) => L.east.at(s, md.lat + half));
    const stripeMat = new THREE.MeshStandardMaterial({ map: makeStripeTexture(), roughness: 0.82, metalness: 0.05, side: THREE.DoubleSide });
    group.add(stripedBarrierMesh(eA, eB, deckY, deckY + md.height, md.stripe.period, stripeMat, 'yanghwa-median-barrier-striped'));

    // 상단 금속 레일 + 지주
    const topRail = new BoxBatch();
    const railY = deckY + md.height;
    for (let i = 0; i < sL.length - 1; i++) {
      const a = L.east.at(sL[i], md.lat), b = L.east.at(sL[i + 1], md.lat);
      topRail.addBeam(a, b, railY + 0.42, 0.07, 0.07);
    }
    for (let s = md.sStart + 1.2; s < md.sEnd; s += 4.2) {
      const p = L.east.at(s, md.lat);
      topRail.add(p[0], railY + 0.21, p[1], 0.08, 0.42, 0.08, yawForDir(L.east.dirAt(s)));
    }
    const trm = topRail.build('yanghwa-median-toprail', M.silver);
    if (trm) group.add(trm);

    // T자형 쌍두 가로등 (중앙분리대 위) + 첫 기둥의 `60` 속도제한 표지
    const lampCyl = new CylBatch();
    const lampBox = new BoxBatch();
    for (const lp of md.lamps) {
      const dir = L.east.dirAt(lp.s);
      const rt = [-dir[1], dir[0]];
      const baseY = deckY + md.height - 0.15;
      const topY = deckY + lp.height;
      lampCyl.addColumn(lp.x, lp.z, baseY, topY, 0.085);
      lampCyl.addColumn(lp.x, lp.z, baseY, baseY + 0.55, 0.16);
      for (const sgn of [-1, 1]) {
        const ax = lp.x + rt[0] * sgn * lp.arm, az = lp.z + rt[1] * sgn * lp.arm;
        lampBox.addBeam([lp.x, lp.z], [ax, az], topY - 0.06, 0.09, 0.12, topY + 0.26);
        lampBox.add(ax + rt[0] * sgn * 0.30, topY + 0.25, az + rt[1] * sgn * 0.30, 0.80, 0.12, 0.30, yawForDir([rt[0] * sgn, rt[1] * sgn]));
      }
    }
    const lcm = lampCyl.build('yanghwa-median-lamp-poles', M.silver);
    if (lcm) group.add(lcm);
    const lbm = lampBox.build('yanghwa-median-lamp-arms', M.silver);
    if (lbm) group.add(lbm);

    // `60` 원형 속도제한 표지 — 정문 앞 T자 가로등 기둥에 부착 (19723)
    {
      const S = md.sign;
      const geo = new THREE.CircleGeometry(S.radius, 28);
      const mat = new THREE.MeshStandardMaterial({ map: makeSpeedSignTexture(S.value), roughness: 0.6, metalness: 0.05, side: THREE.DoubleSide });
      const sign = new THREE.Mesh(geo, mat);
      sign.name = 'yanghwa-median-speed-sign-60';
      const nrm = [-S.dir[0], -S.dir[1]];
      sign.position.set(S.x + nrm[0] * 0.14, deckY + S.height, S.z + nrm[1] * 0.14);
      sign.rotation.y = Math.atan2(nrm[0], nrm[1]);
      group.add(sign);
    }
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

  // ── 4) 정문 출입구 전면 (v3.8 · 19721/19719/19727/19729/19717/19715 · v3.9.1 정문 세트 이전) ──────────
  //    도로 높이(y 22.08) 붉은/황토 보도블록 인도 · 연석 · 주황 탄성봉 · 흰 세로 철제 울타리
  //    · 담쟁이 덮인 `선유도공원` 간판 돌담 · 검은 세로 철문(열림) · 버스정류장 표지판·벤치·안내판
  //    · v3.9.1: 세트 전체가 gateWalk 입구 개구부(s −5.14…0.28)로 이동 — 옛 자리 s −44…−28 은 울타리·탄성봉으로 연속 마감
  const gateFrontGrp = new THREE.Group();
  gateFrontGrp.name = 'yanghwa-gate-frontage';
  {
    const F = L.gateFront;
    const yW = F.walkY;
    // 1) 보도블록 인도 슬래브(교량 덱 바깥 확장 포함) + 붉은/황토 블록 포장 + 연석
    gateFrontGrp.add(solidRibbonMesh(F.curbOutLine, F.outerLine, yW, yW, F.slabT, M.concrete, 'gate-front-sidewalk-slab'));
    gateFrontGrp.add(stripMesh(F.curbOutLine, F.outerLine, yW + 0.012, yW + 0.012, M.brickPaving, 'gate-front-brick-paving'));
    gateFrontGrp.add(solidRibbonMesh(F.innerLine, F.curbOutLine, F.curbTopY, F.curbTopY, 0.34, M.concreteCap, 'gate-front-curb'));

    // 2) 흰 세로 철제 울타리 — 인도 뒤편(공원 경계) · 문 개구부/간판 돌담 자리는 비움 + 양단 되돌이 울타리
    const fenceBatch = new BoxBatch();
    const fenceLat = F.fenceLat, fh = F.fenceHeight;
    const addFenceRun = (sA, sB) => {
      const len = sB - sA;
      const nPost = Math.max(1, Math.round(len / F.fencePostEvery));
      for (let i = 0; i <= nPost; i++) {
        const s = sA + (len * i) / nPost;
        const p = L.west.at(s, fenceLat);
        fenceBatch.add(p[0], yW + (fh + 0.06) / 2, p[1], 0.08, fh + 0.06, 0.08, yawForDir(L.west.dirAt(s)));
      }
      const segN = Math.max(1, Math.ceil(len / 1.6));
      for (let i = 0; i < segN; i++) {
        const s0 = sA + (len * i) / segN, s1 = sA + (len * (i + 1)) / segN;
        const a = L.west.at(s0, fenceLat), b = L.west.at(s1, fenceLat);
        fenceBatch.addBeam(a, b, yW + fh - 0.04, 0.05, 0.06);
        fenceBatch.addBeam(a, b, yW + 0.16, 0.045, 0.05);
      }
      for (let s = sA + 0.07; s < sB; s += F.fencePicketEvery) {
        const p = L.west.at(s, fenceLat);
        fenceBatch.add(p[0], yW + 0.12 + (fh - 0.2) / 2, p[1], 0.032, fh - 0.2, 0.032, yawForDir(L.west.dirAt(s)));
      }
    };
    for (const [sA, sB] of F.fenceSections) if (sB - sA > 0.4) addFenceRun(sA, sB);
    // 양단 되돌이 울타리 (덱 가장자리 11.25 ↔ 울타리 13.3)
    for (const sEnd of [F.s0, F.s1]) {
      const a = L.west.at(sEnd, 11.25), b = L.west.at(sEnd, fenceLat);
      fenceBatch.addBeam(a, b, yW + fh - 0.04, 0.05, 0.06);
      fenceBatch.addBeam(a, b, yW + 0.16, 0.045, 0.05);
      for (let k = 0; k <= 6; k++) {
        const f = k / 6;
        const x = a[0] + (b[0] - a[0]) * f, z = a[1] + (b[1] - a[1]) * f;
        fenceBatch.add(x, yW + 0.12 + (fh - 0.2) / 2, z, 0.032, fh - 0.2, 0.032, yawForDir(L.west.dirAt(sEnd)));
      }
    }
    const fenceMesh = fenceBatch.build('gate-front-white-fence', M.whiteSteel);
    if (fenceMesh) gateFrontGrp.add(fenceMesh);

    // 3) 검은 세로 철문 — 회색 돌기둥 2기 + 활짝 열린 철제 문짝 2짝(검은 세로 창살)
    const GT = F.gate;
    const gatePostBatch = new BoxBatch();
    for (const [px, pz] of GT.posts) {
      gatePostBatch.add(px, yW + GT.postH / 2, pz, GT.postD, GT.postH, GT.postW, GT.yaw + Math.PI / 2);
      gatePostBatch.add(px, yW + GT.postH + 0.05, pz, GT.postD + 0.12, 0.1, GT.postW + 0.12, GT.yaw + Math.PI / 2);
    }
    // 돌기둥 옆 짧은 돌담 (간판 벽 ↔ 문 개구부)
    const gatePostMesh = gatePostBatch.build('gate-front-stone-posts', M.concreteCap);
    if (gatePostMesh) gateFrontGrp.add(gatePostMesh);

    const gs = GT.s;
    const gateDir = L.west.dirAt(gs);
    const latDir = vRight(gateDir);
    const leafW = GT.width / 2 - 0.08;
    for (const sd of [-1, 1]) {
      const hinge = L.west.at(gs + sd * (GT.width / 2 - 0.02), F.fenceLat);
      const closedDir = [gateDir[0] * sd, gateDir[1] * sd];
      const th = (GT.openDeg * Math.PI) / 180;
      const leafDir = vNorm([closedDir[0] * Math.cos(th) + latDir[0] * Math.sin(th), closedDir[1] * Math.cos(th) + latDir[1] * Math.sin(th)]);
      const leaf = new BoxBatch();
      // v3.8.1: 창살을 가늘게(0.035→0.024 m)·간격을 넓게(0.14→0.21 m) — 원거리에서 판처럼 뭉치던 실루엣을 풀어
      // 창살 사이로 뒤쪽 숲·진입로가 비쳐 보이게 한다 (19729 대조).
      const bars = Math.round(leafW / 0.21);
      for (let b = 0; b <= bars; b++) {
        const u = (leafW * b) / bars;
        leaf.add(u, GT.leafH / 2, 0, 0.024, GT.leafH, 0.024, 0);
      }
      leaf.add(leafW / 2, GT.leafH - 0.045, 0, leafW, 0.06, 0.045, 0);
      leaf.add(leafW / 2, 0.10, 0, leafW, 0.055, 0.045, 0);
      leaf.add(leafW / 2, GT.leafH * 0.52, 0, leafW, 0.035, 0.035, 0);
      const lm = leaf.build(`gate-front-iron-leaf-${sd < 0 ? 'a' : 'b'}`, M.ironBlack);
      if (lm) {
        lm.position.set(hinge[0], yW + 0.02, hinge[1]);
        lm.rotation.y = Math.atan2(-leafDir[1], leafDir[0]);
        gateFrontGrp.add(lm);
      }
    }

    // 4) 담쟁이 덮인 회색 돌담 `선유도공원 Seonyudo Park` 간판 벽 (19727)
    {
      const SW = F.signWall;
      const sg = new THREE.Group();
      sg.name = 'gate-front-sign-wall';
      sg.position.set(SW.center[0], yW, SW.center[1]);
      sg.rotation.y = SW.yaw;
      const body = new THREE.Mesh(new THREE.BoxGeometry(SW.width, SW.height, SW.thickness), M.concrete);
      body.position.set(0, SW.height / 2, 0);
      body.name = 'gate-sign-wall-body';
      sg.add(body);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(SW.width + 0.16, 0.1, SW.thickness + 0.16), M.concreteCap);
      cap.position.set(0, SW.height + 0.05, 0);
      cap.name = 'gate-sign-wall-cap';
      sg.add(cap);
      const faceMat = new THREE.MeshStandardMaterial({ map: makeSignWallTexture(SW.title, SW.sub), roughness: 0.86, metalness: 0.02 });
      const face = new THREE.Mesh(new THREE.PlaneGeometry(SW.width, SW.height), faceMat);
      face.name = 'gate-sign-wall-face';
      face.position.set(0, SW.height / 2, -SW.thickness / 2 - 0.004);
      face.rotation.y = Math.PI;
      sg.add(face);
      gateFrontGrp.add(sg);
    }

    // 5) 버스정류장 표지판 폴 (19727) — 기둥 + 정류장 표지 + 시간표 패널
    {
      const BP = F.busPole;
      const grp = new THREE.Group();
      grp.name = 'gate-front-bus-stop';
      grp.position.set(BP.center[0], yW, BP.center[1]);
      grp.rotation.y = BP.yaw;
      const poleMat = M.steelGrey;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 3.05, 12), poleMat);
      pole.position.set(0, 1.525, 0); pole.name = 'bus-stop-pole';
      grp.add(pole);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.12, 12), poleMat);
      base.position.set(0, 0.06, 0); grp.add(base);
      const signMat = new THREE.MeshStandardMaterial({ map: makeBusSignTexture(), roughness: 0.6, metalness: 0.08, side: THREE.DoubleSide });
      const board = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.70, 0.06), signMat);
      board.position.set(0, 2.78, -0.05); board.name = 'bus-stop-sign'; grp.add(board);
      const ttMat = new THREE.MeshStandardMaterial({ map: makeTimetableTexture(), roughness: 0.7, metalness: 0.04, side: THREE.DoubleSide });
      const tt = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.58, 0.045), ttMat);
      tt.position.set(0, 1.72, -0.05); tt.name = 'bus-stop-timetable'; grp.add(tt);
      gateFrontGrp.add(grp);
    }

    // 6) 벤치 (19727 — 정류장 옆 · 간판 벽 앞 · 도로 쪽을 향함)
    {
      const BN = F.bench;
      const grp = new THREE.Group();
      grp.name = 'gate-front-bench';
      grp.position.set(BN.center[0], yW, BN.center[1]);
      grp.rotation.y = BN.yaw;
      const wood = M.benchWood || M.woodDeck || M.wood;
      const steel = M.steelGrey;
      const L2 = BN.length;
      // 좌판 3슬랫 · 등받이 2슬랫 (로컬 +x = 도로 진행(+s), −z = 도로 쪽)
      for (const dz of [-0.14, 0.0, 0.14]) {
        const s = new THREE.Mesh(new THREE.BoxGeometry(L2, 0.055, 0.11), wood);
        s.position.set(0, 0.45, dz); s.name = 'bench-seat'; grp.add(s);
      }
      for (const dy of [0.68, 0.86]) {
        const bk = new THREE.Mesh(new THREE.BoxGeometry(L2, 0.10, 0.05), wood);
        bk.position.set(0, dy, 0.24 + (dy - 0.68) * 0.25); bk.rotation.x = 0.16; bk.name = 'bench-back'; grp.add(bk);
      }
      for (const u of [-L2 / 2 + 0.22, L2 / 2 - 0.22]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.45, 0.42), steel);
        leg.position.set(u, 0.225, 0.02); leg.name = 'bench-leg'; grp.add(leg);
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.52, 0.06), steel);
        post.position.set(u, 0.68, 0.27); post.rotation.x = 0.16; post.name = 'bench-back-post'; grp.add(post);
      }
      gateFrontGrp.add(grp);
    }

    // 7) 안내판 (19729 — 문 오른쪽 · 흰 판넬 + 짙은 녹색 테두리)
    {
      const IB = F.infoBoard;
      const grp = new THREE.Group();
      grp.name = 'gate-front-info-board';
      grp.position.set(IB.center[0], yW, IB.center[1]);
      grp.rotation.y = IB.yaw;
      const postMat = M.steelGrey;
      for (const u of [-IB.width / 2 + 0.08, IB.width / 2 - 0.08]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.15, 0.06), postMat);
        post.position.set(u, 1.075, 0.0); post.name = 'info-board-post'; grp.add(post);
      }
      const mat = new THREE.MeshStandardMaterial({ map: makeInfoBoardTexture('선유도공원', '이용 안내 · Visitor Guide'), roughness: 0.7, metalness: 0.04, side: THREE.DoubleSide });
      const panel = new THREE.Mesh(new THREE.BoxGeometry(IB.width, IB.height, 0.06), mat);
      panel.position.set(0, 1.28, -0.045); panel.name = 'info-board-panel'; grp.add(panel);
      gateFrontGrp.add(grp);
    }

    // 8) 주황 탄성봉(시선유도봉) 열 — 연석 따라 (19719/19717/19715)
    {
      const ob = new CylBatch();
      const wb = new CylBatch();
      for (const b of F.bollards) {
        ob.addColumn(b.x, b.z, b.y, b.y + 0.82, 0.068);
        wb.addColumn(b.x, b.z, b.y + 0.30, b.y + 0.42, 0.073);
        wb.addColumn(b.x, b.z, b.y + 0.54, b.y + 0.66, 0.073);
      }
      const om = ob.build('gate-front-orange-bollards', M.paintOrange);
      if (om) gateFrontGrp.add(om);
      const wm = wb.build('gate-front-orange-bollard-bands', M.paintWhite);
      if (wm) gateFrontGrp.add(wm);
      // 바닥 받침
      const base = new BoxBatch();
      for (const b of F.bollards) base.add(b.x, b.y + 0.03, b.z, 0.24, 0.06, 0.24, yawForDir(L.west.dirAt(b.s)));
      const bm = base.build('gate-front-bollard-bases', M.darkRubber);
      if (bm) gateFrontGrp.add(bm);
    }
  }
  group.add(gateFrontGrp);

  // ── 4b) 차도(gateRoad · v3.9 → v3.7.2) — 확장 추가차선 출구 → 성토 사면 → 관리사무소 남측 앞마당(mo-plaza) ──
  //      · 아스팔트 5 m(출구 개구부 폭 8.81 m) + 양측 연석 + 흰 가장자리선·노란 중심선
  //      · v3.7.2 입구 플레어: 첫 단면이 개구부선(outerLat)에 일치 — 연석·도색이 플레어 가장자리(중심→가장자리 연장선)를 따라간다
  //      · v3.7.2 성토: 콘크리트 에이프런 폐기 — 지형 융합 잔디 법면(heightQuery gateRoad 벤치)이 연석 바깥 어깨까지 올라온다
  const gateRoadGrp = new THREE.Group();
  gateRoadGrp.name = 'yanghwa-gate-road';
  {
    const R = L.gateRoad;
    const ys = R.pts.map((p) => p.y);
    const leftPts = R.pts.map((p) => p.left);
    const rightPts = R.pts.map((p) => p.right);
    const curb = R.curb, curbH = R.curbH;
    // 1) 아스팔트 노면 슬래브 (0.30 두께)
    gateRoadGrp.add(solidRibbonMesh(leftPts, rightPts, ys, ys, 0.30, M.asphalt, 'gate-road-asphalt'));
    // 2) 양측 연석 (노면 가장자리 밖 curb 폭 · curbH 높이) — 플레어 구간에서도 가장자리 연장선을 따라간다
    const edgeAt = (p, sgn, extra) => {
      const E = sgn < 0 ? p.left : p.right;
      const d = Math.hypot(E[0] - p.x, E[1] - p.z) || 1;
      const k = (d + extra) / d;
      return [p.x + (E[0] - p.x) * k, p.z + (E[1] - p.z) * k];
    };
    const ysCurb = ys.map((y) => y + curbH);
    // v3.7.2: 연석 개구부(curbGaps — 장애인주차장 진입 apron 자리)는 연석을 끊어 차도 노면과 apron 이 바로 만나게 한다
    const gaps = R.curbGaps || [];
    const inGap = (p) => gaps.some((g) => p.d > g.d0 && p.d < g.d1);
    for (const sgn of [-1, 1]) {
      let run = [];
      const flush = () => {
        if (run.length >= 2) {
          const a = run.map((p) => edgeAt(p, sgn, 0.0)), b = run.map((p) => edgeAt(p, sgn, curb));
          const yc = run.map((p) => p.y + curbH);
          const th = run.map((p) => Math.max(0.30, (p.y + curbH) - Math.min(p.gL, p.gR, p.gC) + 0.45));
          gateRoadGrp.add(solidRibbonMesh(sgn < 0 ? a : b, sgn < 0 ? b : a, yc, yc, th, M.concreteCap, `gate-road-curb-${sgn < 0 ? 'l' : 'r'}-${run[0].i}`));
        }
        run = [];
      };
      for (const p of R.pts) {
        if (inGap(p)) flush(); else run.push(p);
      }
      flush();
    }
    // 3) 차선 도색 — 흰 가장자리선(양측, 폭 0.15 m: 가장자리 안쪽 0.27…0.42) · 노란 중심선(폭 0.15)
    const paintEdge = (sgn, insetA, insetB, mat, name) => {
      const pA = R.pts.map((p) => edgeAt(p, sgn, -insetA));
      const pB = R.pts.map((p) => edgeAt(p, sgn, -insetB));
      const yP = R.pts.map((p) => p.y + 0.012);
      gateRoadGrp.add(stripMesh(pA, pB, yP, yP, mat, name));
    };
    paintEdge(-1, 0.42, 0.27, M.paintWhite, 'gate-road-edge-line-l');
    paintEdge(1, 0.27, 0.42, M.paintWhite, 'gate-road-edge-line-r');
    {
      const pA = R.pts.map((p) => [p.x - p.rx * 0.075, p.z - p.rz * 0.075]);
      const pB = R.pts.map((p) => [p.x + p.rx * 0.075, p.z + p.rz * 0.075]);
      const yP = R.pts.map((p) => p.y + 0.012);
      gateRoadGrp.add(stripMesh(pA, pB, yP, yP, M.paintYellow, 'gate-road-center-line'));
    }
  }
  group.add(gateRoadGrp);

  // ── 4c) 도보(gateWalk · v3.9 → v3.7.1) — 확장 인도 출구 → 완만해진 성토 사면 3플라이트 화강암 계단 + 중간 참 2곳 → 보도블록 보행로 ──
  const gateWalkGrp = new THREE.Group();
  gateWalkGrp.name = 'yanghwa-gate-walkway';
  {
    const W = L.gateWalk;
    const hw = W.halfWidth, curb = W.curb, curbH = W.curbH;
    const dir = W.dir, right = W.right;
    const yaw = yawForDir(dir);
    const ptAt = (d, off = 0) => [W.start[0] + dir[0] * d + right[0] * off, W.start[1] + dir[1] * d + right[1] * off];
    // 1) 상부 성토 사면 계단 — 플라이트별 넓은 화강암 디딤판(Instanced 박스) · 각 디딤판은 지반 −0.45 m 까지 매립(부유 0)
    {
      const batch = new BoxBatch();
      for (const fl of W.stair.flights) {
        if (fl.landing) continue;
        for (let k = 0; k < fl.steps; k++) {
          const gStep = fl.step0 + k;
          const dm = fl.d0 + (k + 0.5) * fl.tread;
          const topY = W.topY - (gStep + 1) * W.stair.riser;
          const [cx, cz] = ptAt(dm, 0);
          const gmin = Math.min(
            getGroundHeight(cx, cz),
            getGroundHeight(cx - right[0] * hw, cz - right[1] * hw),
            getGroundHeight(cx + right[0] * hw, cz + right[1] * hw),
          );
          const h = Math.max(0.32, topY - (gmin - 0.45));
          batch.add(cx, topY - h / 2, cz, fl.tread + 0.03, h, hw * 2, yaw);
        }
      }
      const sm = batch.build('gate-walk-stairs', M.sidewalk);
      if (sm) gateWalkGrp.add(sm);
    }
    // 1b) 중간 참(여유 랜딩) 2곳 — 화강암 판석 슬래브, 같은 폭·지반까지 매립
    if (W.stair.landings.length) {
      const lbatch = new BoxBatch();
      for (const ld of W.stair.landings) {
        const [cx, cz] = ptAt((ld.d0 + ld.d1) / 2, 0);
        const gmin = Math.min(
          getGroundHeight(cx, cz),
          getGroundHeight(cx - right[0] * hw, cz - right[1] * hw),
          getGroundHeight(cx + right[0] * hw, cz + right[1] * hw),
        );
        const h = Math.max(0.32, ld.y - (gmin - 0.45));
        lbatch.add(cx, ld.y - h / 2, cz, ld.d1 - ld.d0 + 0.02, h, hw * 2, yaw);
      }
      const lm = lbatch.build('gate-walk-mid-landings', M.sidewalk);   // 계단(디딤판)과 동일한 화강암 재질 — 밝은 콘크리트(shoulder)는 역광에서 흰 판처럼 떠 보여 통일
      if (lm) gateWalkGrp.add(lm);
    }
    // 2) 평탄면 보행로 — 보도블록(화강암) 리본 · 폭 5.0 m · landY 13.86 · 0.35 두께
    {
      const flat = W.pts.filter((p) => p.d >= W.stairEndD - 1e-6);
      const a = flat.map((p) => [p.x - right[0] * hw, p.z - right[1] * hw]);
      const b = flat.map((p) => [p.x + right[0] * hw, p.z + right[1] * hw]);
      const y = flat.map(() => W.landY);
      gateWalkGrp.add(solidRibbonMesh(a, b, y, y, 0.35, M.sidewalk, 'gate-walk-paving'));
      // 평탄면 양측 연석
      for (const sgn of [-1, 1]) {
        const c0 = flat.map((p) => [p.x + sgn * right[0] * hw, p.z + sgn * right[1] * hw]);
        const c1 = flat.map((p) => [p.x + sgn * right[0] * (hw + curb), p.z + sgn * right[1] * (hw + curb)]);
        const yc = flat.map(() => W.landY + curbH);
        gateWalkGrp.add(solidRibbonMesh(sgn < 0 ? c0 : c1, sgn < 0 ? c1 : c0, yc, yc, 0.42, M.concreteCap, `gate-walk-curb-flat-${sgn < 0 ? 'l' : 'r'}`));
      }
    }
    // 3) 사면 계단·랜딩 양측 챙벽(연석) — 플라이트/랜딩 단면을 따라 하강, 하단은 지반 −0.45 매립
    {
      const st = W.pts.filter((p) => p.d <= W.stairEndD + 1e-6);
      const yPitch = (p) => {
        for (const fl of W.stair.flights) {
          if (p.d >= fl.d0 - 1e-6 && p.d <= fl.d1 + 1e-6) {
            if (fl.landing) return fl.topY + 0.02;
            const k = Math.min(fl.steps, Math.max(0, Math.ceil((p.d - fl.d0) / fl.tread)));
            return fl.topY - k * W.stair.riser + 0.02;
          }
        }
        return W.landY + 0.02;
      };
      for (const sgn of [-1, 1]) {
        const c0 = st.map((p) => [p.x + sgn * right[0] * hw, p.z + sgn * right[1] * hw]);
        const c1 = st.map((p) => [p.x + sgn * right[0] * (hw + curb), p.z + sgn * right[1] * (hw + curb)]);
        const yc = st.map(yPitch);
        const th = st.map((p, i) => Math.max(0.30, yc[i] - (getGroundHeight(c1[i][0], c1[i][1]) - 0.45)));
        gateWalkGrp.add(solidRibbonMesh(sgn < 0 ? c0 : c1, sgn < 0 ? c1 : c0, yc, yc, th, M.concreteCap, `gate-walk-curb-stair-${sgn < 0 ? 'l' : 'r'}`));
      }
    }
    // 4) 계단 첫 단 앞 안내선(흰색 경계 스트립) — 인도 블록 포장과 계단의 이음매를 선명하게
    {
      const a = ptAt(W.stairEndD).map((v) => v);
      const e0 = [a[0] - right[0] * hw, a[1] - right[1] * hw], e1 = [a[0] + right[0] * hw, a[1] + right[1] * hw];
      const e0b = [a[0] - right[0] * hw + dir[0] * 0.18, a[1] - right[1] * hw + dir[1] * 0.18];
      const e1b = [a[0] + right[0] * hw + dir[0] * 0.18, a[1] + right[1] * hw + dir[1] * 0.18];
      gateWalkGrp.add(stripMesh([e0, e0b], [e1, e1b], [W.landY + 0.012, W.landY + 0.012], [W.landY + 0.012, W.landY + 0.012], M.paintWhite, 'gate-walk-landing-line'));
    }
  }
  group.add(gateWalkGrp);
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
