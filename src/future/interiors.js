// 선유도 v2 — 5단계(2037 미래형 확장): 핵심 건물 실내 입장 4곳 (Three.js 빌더)
//  ① cafe        — 카페테리아 나루: 바리스타 카운터 · 에스프레소 머신 · 메뉴보드 · 원목 테이블·의자 · 펜던트 조명 · 화분 · 한강 통창
//  ② story       — 이야기관: 2037 선유도 디지털 전시 월 · 역사 연표 패널 · 중앙 홀로그램 모형 · 갤러리 벤치 · 트랙 스포트라이트
//  ③ conservatory— 선유도 컨서버토리: 아치형 유리 온실 · 야자수·고사리 · 중앙 석재 수로 · 식재 베드 · 벤치 · 천창 빛줄기
//  ④ checkpoint  — 수도양화검문소: 미래형 한강 관제 라운지(커브드 모니터 월 · 관제 데스크 · 라운지 · 양화대교 파노라마 통창)
//  · 실내는 섬에서 멀리 떨어진 전용 포켓(1500, 60, 1500 + i·90)에 지어 외부 씬과 섞이지 않는다.
//  · API: buildInteriorRooms(M) → { group, rooms, snapshot() } · 각 room: { group, anchor:{pos,yaw,pitch}, bounds, colliders, update(t,night) }

import * as THREE from 'three';

export const INTERIORS = [
  { id: 'cafe', label: '카페테리아 나루', short: '나루', entrance: { x: -51.5, z: -80.5, r: 7.5 }, yaw: 46, accent: '#ffcf8a' },
  { id: 'story', label: '이야기관', short: '이야기관', entrance: { x: 87.5, z: 51.5, r: 8.5 }, yaw: 0, accent: '#7dfcff' },
  { id: 'conservatory', label: '선유도 컨서버토리', short: '컨서버토리', entrance: { x: 197.5, z: 104.5, r: 7.0 }, yaw: -128, accent: '#8bf7c4' },
  { id: 'checkpoint', label: '수도양화검문소', short: '검문소', entrance: { x: 252.0, z: 161.0, r: 8.0 }, yaw: 149, accent: '#8fb7ff' },
];

function cvs(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
function mstd(color, o) { const m = new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.75, metalness: 0.05 }, o || {})); return m; }
function box(g, mat, w, h, d, x, y, z, ry) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z); if (ry) m.rotation.y = ry; g.add(m); return m;
}
function cyl(g, mat, rt, rb, h, x, y, z, seg) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg || 14), mat);
  m.position.set(x, y, z); g.add(m); return m;
}
function plane(g, mat, w, h, x, y, z, ry, rx) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  m.position.set(x, y, z); if (ry) m.rotation.y = ry; if (rx) m.rotation.x = rx; g.add(m); return m;
}

// ── 공통 텍스처: 원목 마루 · 대리석 타일 · 잔디(외부 포켓 바닥) ─────────────────────
function woodFloorTex() {
  return cvs(512, 512, (g) => {
    g.fillStyle = '#a8764a'; g.fillRect(0, 0, 512, 512);
    let s = 7711; const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
    for (let r = 0; r < 8; r++) {
      const y = r * 64;
      const tone = 150 + rnd() * 40;
      g.fillStyle = `rgb(${tone}, ${tone * 0.68}, ${tone * 0.42})`;
      g.fillRect(0, y, 512, 62);
      g.strokeStyle = 'rgba(60,34,16,0.55)'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(0, y + 63); g.lineTo(512, y + 63); g.stroke();
      const off = rnd() * 512;
      g.beginPath(); g.moveTo(off, y); g.lineTo(off, y + 63); g.stroke();
      for (let k = 0; k < 26; k++) {
        g.strokeStyle = `rgba(84,48,22,${0.05 + rnd() * 0.12})`; g.lineWidth = 1;
        const yy = y + rnd() * 62; g.beginPath(); g.moveTo(0, yy); g.lineTo(512, yy + (rnd() - 0.5) * 4); g.stroke();
      }
    }
  });
}
function tileFloorTex(base, line) {
  return cvs(512, 512, (g) => {
    g.fillStyle = base; g.fillRect(0, 0, 512, 512);
    let s = 9917; const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
    for (let i = 0; i < 120; i++) { g.fillStyle = `rgba(${rnd() < 0.5 ? '255,255,255' : '0,0,0'},${0.02 + rnd() * 0.04})`; g.fillRect(rnd() * 512, rnd() * 512, 20 + rnd() * 80, 2 + rnd() * 3); }
    g.strokeStyle = line; g.lineWidth = 3;
    for (let k = 0; k <= 4; k++) { g.beginPath(); g.moveTo(k * 128, 0); g.lineTo(k * 128, 512); g.stroke(); g.beginPath(); g.moveTo(0, k * 128); g.lineTo(512, k * 128); g.stroke(); }
  });
}
function leafTex() {
  return cvs(256, 256, (g) => {
    g.clearRect(0, 0, 256, 256);
    for (let k = 0; k < 9; k++) {
      const a = -1.1 + k * 0.275;
      g.save(); g.translate(128, 250); g.rotate(a);
      g.fillStyle = `hsl(${98 + (k * 7) % 34}, ${44 + (k * 5) % 18}%, ${26 + (k * 9) % 16}%)`;
      g.beginPath(); g.ellipse(0, -70, 17, 76, 0, 0, Math.PI * 2); g.fill();
      g.strokeStyle = 'rgba(20,46,18,0.6)'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -140); g.stroke();
      g.restore();
    }
  });
}
function frondTex() {
  return cvs(256, 256, (g) => {
    g.clearRect(0, 0, 256, 256);
    g.strokeStyle = '#2f6a2c'; g.lineWidth = 5; g.beginPath(); g.moveTo(128, 256); g.quadraticCurveTo(120, 120, 128, 8); g.stroke();
    for (let k = 0; k < 20; k++) {
      const t = k / 19; const y = 244 - t * 232; const w = 74 * Math.sin(Math.PI * Math.min(1, t * 1.15 + 0.08));
      g.fillStyle = `hsl(${95 + (k * 5) % 26}, ${42 + (k * 3) % 16}%, ${26 + (k * 4) % 14}%)`;
      g.save(); g.translate(128, y); g.rotate(-0.95); g.beginPath(); g.ellipse(w * 0.5, 0, w * 0.5, 7, 0, 0, Math.PI * 2); g.fill(); g.restore();
      g.save(); g.translate(128, y); g.rotate(0.95); g.beginPath(); g.ellipse(w * 0.5, 0, w * 0.5, 7, 0, 0, Math.PI * 2); g.fill(); g.restore();
    }
  });
}

// ── ① 카페테리아 나루 ───────────────────────────────────────────────────────────
function buildCafe(M) {
  const g = new THREE.Group(); g.name = 'interior-cafe';
  const W = 22, D = 15, H = 4.4;
  const wood = mstd('#b98a5a', { roughness: 0.6 }), woodD = mstd('#6f4a2c', { roughness: 0.65 });
  const plaster = mstd('#e9dfcc', { roughness: 0.9, emissive: new THREE.Color('#3a2d1c'), emissiveIntensity: 0.10 });
  const dark = mstd('#2c3138', { roughness: 0.5, metalness: 0.5 });
  const steel = mstd('#9aa5b1', { roughness: 0.28, metalness: 0.85 });
  const ceilMat = mstd('#f1ebdf', { roughness: 0.9, emissive: new THREE.Color('#4a3f2e'), emissiveIntensity: 0.16 });
  const bulbMat = new THREE.MeshBasicMaterial({ color: '#ffe6b8' });
  const floorTex = woodFloorTex(); floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping; floorTex.repeat.set(4.4, 3);
  // 바닥·천장·벽
  const floor = plane(g, new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.7 }), W, D, 0, 0, 0, 0, -Math.PI / 2);
  floor.name = 'cafe-floor';
  box(g, ceilMat, W, 0.16, D, 0, H, 0);
  for (let k = -4; k <= 4; k++) box(g, wood, 0.18, 0.14, D, k * 2.4, H - 0.12, 0);      // 천장 원목 슬랫
  box(g, plaster, W, H, 0.24, 0, H / 2, -D / 2);                                        // 창 쪽 상단 벽
  box(g, plaster, 0.24, H, D, -W / 2, H / 2, 0); box(g, plaster, 0.24, H, D, W / 2, H / 2, 0);
  box(g, plaster, W, H, 0.24, 0, H / 2, D / 2);                                         // 입구 쪽 벽(뒤)
  // 한강 통창 (북쪽 벽 전체 · 20×3.7 m) — 2037 한강·스카이라인 캔버스
  const viewTex = cvs(1024, 192, (c, w, h) => {
    const sky = c.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#20365c'); sky.addColorStop(0.42, '#5d7fae'); sky.addColorStop(0.58, '#ffbe7a'); sky.addColorStop(0.64, '#ffd9a0');
    c.fillStyle = sky; c.fillRect(0, 0, w, h);
    // 강 건너 2037 스카이라인 실루엣
    let s = 551; const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
    let x = 0;
    while (x < w) {
      const bw = 16 + rnd() * 34, bh = 18 + rnd() * 76;
      c.fillStyle = `rgb(${26 + rnd() * 16}, ${34 + rnd() * 16}, ${52 + rnd() * 22})`;
      c.fillRect(x, 122 - bh, bw, bh);
      // 창문 불빛
      for (let k = 0; k < 9; k++) { if (rnd() < 0.7) { c.fillStyle = ['#ffdca6', '#9fe9ff', '#ffbfe6'][Math.floor(rnd() * 3)]; c.fillRect(x + 2 + rnd() * (bw - 5), 122 - bh + 4 + rnd() * (bh - 8), 3, 2.6); } }
      c.fillStyle = ['#21e6ff', '#ff3fd0', '#7dfcff'][Math.floor(rnd() * 3)]; c.globalAlpha = 0.75;
      c.fillRect(x + bw * (rnd() < 0.5 ? 0.14 : 0.82), 122 - bh, 2.4, bh); c.globalAlpha = 1;
      x += bw + 2 + rnd() * 8;
    }
    // 한강 수면 + 반사
    const water = c.createLinearGradient(0, 122, 0, h);
    water.addColorStop(0, '#ffbf80'); water.addColorStop(0.18, '#6b8fb8'); water.addColorStop(1, '#243d63');
    c.fillStyle = water; c.fillRect(0, 122, w, h - 122);
    for (let k = 0; k < 150; k++) { const rx = rnd() * w, ry = 124 + rnd() * (h - 128); c.fillStyle = rnd() < 0.5 ? 'rgba(255,210,150,0.5)' : 'rgba(140,220,255,0.35)'; c.fillRect(rx, ry, 8 + rnd() * 30, 1.6); }
    // 선유교 아치 실루엣(왼쪽)
    c.strokeStyle = '#26374d'; c.lineWidth = 3; c.beginPath(); c.moveTo(40, 124); c.quadraticCurveTo(150, 78, 268, 124); c.stroke();
    c.fillStyle = '#26374d'; c.fillRect(36, 120, 240, 5);
  });
  const windowMat = new THREE.MeshBasicMaterial({ map: viewTex });
  plane(g, windowMat, 20.4, 3.7, 0, 1.95, -D / 2 + 0.16);
  for (let k = -4; k <= 4; k++) box(g, dark, 0.10, 3.8, 0.12, k * 2.4, 1.95, -D / 2 + 0.20);     // 창 멀리언
  box(g, dark, 20.6, 0.10, 0.14, 0, 3.85, -D / 2 + 0.20); box(g, dark, 20.6, 0.12, 0.14, 0, 0.08, -D / 2 + 0.20);
  // 바리스타 카운터 (L자 · 대리석 상판 + 원목 전면)
  box(g, woodD, 9.6, 1.02, 1.3, -3.0, 0.51, -4.9);
  box(g, mstd('#e8e2d6', { roughness: 0.35 }), 9.9, 0.09, 1.5, -3.0, 1.07, -4.9);
  box(g, woodD, 1.3, 1.02, 4.6, 1.75, 0.51, -3.4);
  box(g, mstd('#e8e2d6', { roughness: 0.35 }), 1.5, 0.09, 4.9, 1.75, 1.07, -3.4);
  // 뒷선반 + 컵 + 에스프레소 머신 + 그라인더 + 디저트 쇼케이스
  box(g, wood, 8.8, 0.9, 0.5, -3.4, 0.45, -6.9);
  box(g, wood, 8.8, 0.06, 0.56, -3.4, 1.6, -6.9); box(g, wood, 8.8, 0.06, 0.56, -3.4, 2.25, -6.9);
  for (let k = 0; k < 14; k++) { cyl(g, mstd(k % 3 === 0 ? '#f3efe6' : '#cfe6ea', { roughness: 0.3 }), 0.07, 0.05, 0.14, -7.4 + k * 0.42, 1.70, -6.86, 8); }
  for (let k = 0; k < 10; k++) { cyl(g, mstd('#e6d3b3', { roughness: 0.4 }), 0.09, 0.07, 0.2, -7.2 + k * 0.52, 2.38, -6.86, 8); }
  // 에스프레소 머신(스틸 + 발광 버튼)
  box(g, steel, 1.15, 0.72, 0.62, -5.2, 1.48, -6.55); box(g, dark, 1.0, 0.12, 0.54, -5.2, 1.12, -6.42);
  box(g, new THREE.MeshBasicMaterial({ color: '#ffd27d' }), 0.06, 0.06, 0.02, -5.55, 1.62, -6.22);
  box(g, new THREE.MeshBasicMaterial({ color: '#7dfcff' }), 0.06, 0.06, 0.02, -5.38, 1.62, -6.22);
  box(g, steel, 0.44, 0.62, 0.44, -3.9, 1.42, -6.5);               // 그라인더
  cyl(g, mstd('#3b2b1e'), 0.14, 0.14, 0.24, -3.9, 1.86, -6.5, 10);
  // 디저트 쇼케이스 (유리 + 케이크)
  box(g, mstd('#cfe9f2', { roughness: 0.05, transparent: true, opacity: 0.28, metalness: 0.3 }), 2.2, 0.62, 0.72, -0.9, 1.43, -4.9);
  for (let k = 0; k < 6; k++) { cyl(g, mstd(['#f7c8a8', '#e8b04a', '#8a5a3a', '#f3e6c8'][k % 4], { roughness: 0.6 }), 0.16, 0.16, 0.13, -1.72 + k * 0.33, 1.22, -4.9, 10); }
  // 메뉴보드 (상단 발광 캔버스)
  const menuTex = cvs(768, 200, (c, w, h) => {
    c.fillStyle = '#1b2430'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#ffd27d'; c.font = '700 36px "Noto Sans KR", sans-serif'; c.fillText('NARU CAFE 2037 · 한강을 마시다', 26, 52);
    c.fillStyle = '#e8f4ff'; c.font = '500 23px "Noto Sans KR", sans-serif';
    c.fillText('아메리카노 4,500   ·   카페라떼 5,000   ·   한강 유자에이드 6,500', 26, 100);
    c.fillText('선유도 허브티 6,000   ·   바닐라 크림 라떼 5,800   ·   수제 마들렌 3,200', 26, 138);
    c.fillStyle = '#7dfcff'; c.font = '500 17px "Noto Sans KR", sans-serif';
    c.fillText('OPEN 09:00 – 22:00  ·  AIR TAXI PICK-UP 3분  ·  ROOFTOP VIEW DECK', 26, 176);
  });
  plane(g, new THREE.MeshBasicMaterial({ map: menuTex, toneMapped: false }), 7.2, 1.85, -3.4, 3.10, -6.92);
  box(g, dark, 7.42, 2.0, 0.08, -3.4, 3.10, -6.98);
  // 펜던트 조명 6개 (카운터 위 3 · 테이블 위 3)
  const pendantXs = [[-6.4, -4.9], [-3.6, -4.9], [-0.8, -4.9], [-6.8, 1.2], [-0.4, 1.6], [6.6, 1.4]];
  pendantXs.forEach(([px, pz], i) => {
    cyl(g, dark, 0.015, 0.015, H - 2.9, px, (H + 2.9) / 2, pz, 6);
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.38, 16, 1, true), mstd(i % 2 ? '#d9a34e' : '#2f3842', { roughness: 0.4, metalness: 0.6, side: THREE.DoubleSide }));
    shade.position.set(px, 2.78, pz); g.add(shade);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), bulbMat); bulb.position.set(px, 2.62, pz); g.add(bulb);
  });
  // 원목 테이블 5개 + 의자 (짝수 10개)
  const tables = [[-7.2, 1.4], [-3.4, 2.0], [0.6, 1.2], [4.4, 2.2], [7.6, 0.2]];
  tables.forEach(([tx, tz], i) => {
    cyl(g, wood, 0.62, 0.62, 0.06, tx, 0.74, tz, 20); cyl(g, dark, 0.06, 0.06, 0.72, tx, 0.36, tz, 8); cyl(g, dark, 0.3, 0.34, 0.04, tx, 0.02, tz, 14);
    for (const sd of [-1, 1]) {
      const cx = tx + sd * 0.95, cz = tz + (sd > 0 ? 0.25 : -0.25);
      box(g, woodD, 0.44, 0.06, 0.44, cx, 0.47, cz); box(g, woodD, 0.44, 0.52, 0.06, cx + sd * 0.21, 0.74, cz, 0);
      for (const [lx, lz] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]]) cyl(g, dark, 0.02, 0.02, 0.45, cx + lx, 0.225, cz + lz, 6);
    }
  });
  // 화분 (창가 2 · 입구 1)
  const leafT = leafTex();
  const plantLeaf = new THREE.MeshStandardMaterial({ map: leafT, alphaTest: 0.3, side: THREE.DoubleSide, roughness: 0.8 });
  [[-9.6, -6.2, 1.1], [9.6, -6.2, 1.25], [-10.0, 5.6, 0.9]].forEach(([px, pz, sc]) => {
    cyl(g, mstd('#c9c2b6', { roughness: 0.8 }), 0.34 * sc, 0.26 * sc, 0.62 * sc, px, 0.31 * sc, pz, 12);
    for (let k = 0; k < 4; k++) {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(0.9 * sc, 0.9 * sc), plantLeaf);
      p.position.set(px, 0.62 * sc + 0.48 * sc, pz); p.rotation.y = k * 0.8; p.rotation.x = -0.25 * (k % 2 ? 1 : -1); g.add(p);
    }
  });
  // 벽면 선반·액자 (좌·우 벽)
  box(g, wood, 0.3, 0.06, 5.2, -W / 2 + 0.3, 2.2, -1.5); box(g, wood, 0.3, 0.06, 5.2, -W / 2 + 0.3, 1.5, -1.5);
  for (let k = 0; k < 6; k++) cyl(g, mstd(['#e6d3b3', '#d9e8ee', '#b7c7a1'][k % 3], { roughness: 0.5 }), 0.09, 0.07, 0.22, -W / 2 + 0.34, 2.35, -3.6 + k * 0.82, 8);
  const art = cvs(384, 256, (c, w, h) => { c.fillStyle = '#22405a'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffcf8a'; c.beginPath(); c.arc(270, 80, 42, 0, 6.3); c.fill(); c.fillStyle = '#2e5c46'; c.fillRect(0, 170, w, 86); c.fillStyle = '#eaf6ff'; c.font = '700 30px "Noto Sans KR", sans-serif'; c.fillText('SEONYUDO 2037', 24, 48); });
  plane(g, new THREE.MeshBasicMaterial({ map: art }), 2.6, 1.7, W / 2 - 0.14, 2.5, -1.6, -Math.PI / 2);
  plane(g, new THREE.MeshBasicMaterial({ map: art }), 2.6, 1.7, W / 2 - 0.14, 2.5, 2.2, -Math.PI / 2);
  g.traverse((o) => { if (o.isMesh) o.frustumCulled = false; });
  return {
    group: g,
    anchor: { pos: [0.4, 1.65, 5.4], yaw: 0, pitch: -0.03 },
    bounds: { x0: -10.3, x1: 10.3, z0: -3.7, z1: 6.6 },
    colliders: [
      { type: 'rect', x0: -8.0, x1: 2.5, z0: -6.6, z1: -3.6 },
      { type: 'circle', x: -7.2, z: 1.4, r: 0.92 }, { type: 'circle', x: -3.4, z: 2.0, r: 0.92 }, { type: 'circle', x: 0.6, z: 1.2, r: 0.92 }, { type: 'circle', x: 4.4, z: 2.2, r: 0.92 }, { type: 'circle', x: 7.6, z: 0.2, r: 0.92 },
    ],
    update() {},
  };
}

// ── ② 이야기관 ─────────────────────────────────────────────────────────────────
function buildStory(M) {
  const g = new THREE.Group(); g.name = 'interior-story';
  const W = 24, D = 15, H = 4.7;
  const darkWall = mstd('#20262e', { roughness: 0.85, emissive: new THREE.Color('#232d38'), emissiveIntensity: 0.55 });
  const wood = mstd('#8a6038', { roughness: 0.65, emissive: new THREE.Color('#3a2612'), emissiveIntensity: 0.35 }), black = mstd('#14181d', { roughness: 0.6, metalness: 0.3, emissive: new THREE.Color('#10161d'), emissiveIntensity: 0.4 });
  const tileTex = tileFloorTex('#46505c', 'rgba(20,24,30,0.8)'); tileTex.wrapS = tileTex.wrapT = THREE.RepeatWrapping; tileTex.repeat.set(6, 4);
  plane(g, new THREE.MeshStandardMaterial({ map: tileTex, roughness: 0.28, metalness: 0.25, emissive: new THREE.Color('#2a3642'), emissiveIntensity: 0.42 }), W, D, 0, 0, 0, 0, -Math.PI / 2);
  box(g, mstd('#1c242d', { roughness: 0.8, emissive: new THREE.Color('#18202a'), emissiveIntensity: 0.5 }), W, 0.16, D, 0, H, 0);
  box(g, darkWall, W, H, 0.24, 0, H / 2, -D / 2); box(g, darkWall, W, H, 0.24, 0, H / 2, D / 2);
  box(g, darkWall, 0.24, H, D, -W / 2, H / 2, 0); box(g, darkWall, 0.24, H, D, W / 2, H / 2, 0);
  // 대형 2037 선유도 디지털 전시 월 (북벽 · 15.4×3.5 m · 고해상도 캔버스)
  const wallTex = cvs(1280, 300, (c, w, h) => {
    const bg = c.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#04202c'); bg.addColorStop(0.5, '#07364a'); bg.addColorStop(1, '#041a26');
    c.fillStyle = bg; c.fillRect(0, 0, w, h);
    // 그리드
    c.strokeStyle = 'rgba(90,220,255,0.13)'; c.lineWidth = 1;
    for (let x = 0; x < w; x += 40) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); }
    for (let y = 0; y < h; y += 40) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
    // 제목
    c.fillStyle = '#eafcff'; c.font = '800 54px "Noto Sans KR", sans-serif'; c.fillText('선유도 2037 — 물과 시간의 섬', 36, 74);
    c.fillStyle = '#7dfcff'; c.font = '600 22px "Noto Sans KR", sans-serif'; c.fillText('SEONYUDO · STORY HALL · DIGITAL EXHIBITION WALL', 38, 112);
    // 등고선 지도 모티프(오른쪽)
    c.strokeStyle = 'rgba(125,252,255,0.75)'; c.lineWidth = 2;
    for (let k = 0; k < 7; k++) { c.beginPath(); c.ellipse(1070, 160, 60 + k * 22, 24 + k * 13, 0.3, 0, Math.PI * 2); c.stroke(); }
    c.fillStyle = '#21e6ff'; c.beginPath(); c.arc(1070, 160, 6, 0, 6.3); c.fill();
    // 데이터 컬럼
    const cols = [['수면 반영', '62%'], ['식생 1,200종', '+18%'], ['방문객/일', '24,800'], ['탄소 흡수', '98 t']];
    cols.forEach(([k, v], i) => {
      c.fillStyle = 'rgba(8,60,80,0.7)'; c.fillRect(40 + i * 190, 150, 172, 108);
      c.strokeStyle = 'rgba(125,252,255,0.5)'; c.strokeRect(40 + i * 190, 150, 172, 108);
      c.fillStyle = '#9fe9ff'; c.font = '500 18px "Noto Sans KR", sans-serif'; c.fillText(k, 52 + i * 190, 182);
      c.fillStyle = '#ffffff'; c.font = '700 34px "Noto Sans KR", sans-serif'; c.fillText(v, 52 + i * 190, 232);
    });
    // 파도 라인
    c.strokeStyle = 'rgba(125,252,255,0.45)'; c.lineWidth = 2;
    c.beginPath();
    for (let x = 0; x <= w - 330; x += 8) { const y = 282 + Math.sin(x * 0.03) * 6; if (x === 0) c.moveTo(x, y); else c.lineTo(x, y); }
    c.stroke();
  });
  const wallMat = new THREE.MeshBasicMaterial({ map: wallTex, toneMapped: false });
  const wallPlane = plane(g, wallMat, 15.6, 3.66, -2.4, 2.25, -D / 2 + 0.15);
  wallPlane.name = 'story-exhibition-wall';
  box(g, black, 16.0, 4.0, 0.10, -2.4, 2.25, -D / 2 + 0.05);
  // 사이드 패널 2 (좌: 생태 · 우: 비전)
  const sideTex = (title, lines, col) => cvs(384, 384, (c, w, h) => {
    c.fillStyle = '#062430'; c.fillRect(0, 0, w, h); c.strokeStyle = col; c.lineWidth = 4; c.strokeRect(8, 8, w - 16, h - 16);
    c.fillStyle = col; c.font = '700 30px "Noto Sans KR", sans-serif'; c.fillText(title, 26, 56);
    c.fillStyle = '#dff8ff'; c.font = '500 19px "Noto Sans KR", sans-serif';
    lines.forEach((ln, i) => c.fillText(ln, 26, 108 + i * 38));
    c.strokeStyle = col; c.globalAlpha = 0.5;
    for (let k = 0; k < 8; k++) { c.beginPath(); c.arc(w - 86, 258, 16 + k * 9, 0.4, 2.5); c.stroke(); }
    c.globalAlpha = 1;
  });
  plane(g, new THREE.MeshBasicMaterial({ map: sideTex('수변 생태', ['• 수질정화원 → 환경계류', '• 자생습초지 3,400 m²', '• 철새 78종 · 수생식물 240종', '• 2037 통합 지하 정원 y 9.20'], '#8bf7c4'), toneMapped: false }), 3.1, 3.1, 6.55, 2.35, -D / 2 + 0.16);
  plane(g, new THREE.MeshBasicMaterial({ map: sideTex('시간의 정원', ['• 1978 양화정수장 가동', '• 2002 선유도공원 개장', '• 2026 3D 디지털 트윈', '• 2037 스마트 에코 아일랜드'], '#7dfcff'), toneMapped: false }), 3.1, 3.1, 10.0, 2.35, -D / 2 + 0.16);
  // 전시 월 상·하단 코브 라이트
  const cov = new THREE.MeshBasicMaterial({ color: '#7dfcff', toneMapped: false });
  box(g, cov, 15.8, 0.05, 0.08, -2.4, 4.28, -D / 2 + 0.22); box(g, cov, 15.8, 0.04, 0.08, -2.4, 0.30, -D / 2 + 0.22);
  // 연표 조명 (서벽 패널 위/아래)
  box(g, new THREE.MeshBasicMaterial({ color: '#ffb347', toneMapped: false }), 0.06, 0.05, 11.0, -W / 2 + 0.24, 3.30, 0.5);
  // 역사 연표 패널 (동벽 · 11×1.9 m)
  const tlTex = cvs(1024, 190, (c, w, h) => {
    c.fillStyle = '#0b1c26'; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#7dfcff'; c.lineWidth = 3; c.beginPath(); c.moveTo(30, 96); c.lineTo(w - 30, 96); c.stroke();
    const ev = [['1978', '양화정수장'], ['1987', '양화대교 확장'], ['2002', '선유도공원'], ['2026', '3D 디지털 트윈'], ['2031', '스마트 생태망'], ['2037', '에어택시 시대']];
    ev.forEach(([y, t], i) => {
      const x = 60 + i * 168;
      c.fillStyle = i >= 4 ? '#ffb347' : '#7dfcff'; c.beginPath(); c.arc(x, 96, 9, 0, 6.3); c.fill();
      c.fillStyle = '#eafcff'; c.font = '700 26px "Noto Sans KR", sans-serif'; c.fillText(y, x - 26, 60);
      c.fillStyle = '#bfeefa'; c.font = '500 18px "Noto Sans KR", sans-serif'; c.fillText(t, x - 44, 136);
    });
  });
  plane(g, new THREE.MeshBasicMaterial({ map: tlTex }), 11.0, 2.05, 0, 2.2, 0, 0).visible = false; // (예비 · 벽면 배치용)
  plane(g, new THREE.MeshBasicMaterial({ map: tlTex }), 11.0, 2.05, -W / 2 + 0.14, 2.2, 0.5, Math.PI / 2);
  // 서벽 수직 정원 패널
  const vgTex = cvs(512, 320, (c, w, h) => {
    c.fillStyle = '#0c2a1c'; c.fillRect(0, 0, w, h);
    let s = 331; const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
    for (let k = 0; k < 260; k++) { c.fillStyle = `hsl(${88 + rnd() * 46}, ${40 + rnd() * 28}%, ${20 + rnd() * 22}%)`; c.beginPath(); c.ellipse(rnd() * w, rnd() * h, 7 + rnd() * 13, 4 + rnd() * 8, rnd() * 3, 0, 6.3); c.fill(); }
  });
  plane(g, new THREE.MeshBasicMaterial({ map: vgTex }), 6.4, 3.6, W / 2 - 0.14, 2.2, 1.0, -Math.PI / 2);
  // 천장 트랙 스포트라이트 8개 (검은 레일 + 발광 헤드)
  for (const zz of [-4.2, -1.2]) box(g, black, 18, 0.08, 0.10, -1.5, H - 0.22, zz);
  for (let k = 0; k < 8; k++) {
    const sx = -8.4 + k * 2.3, sz = k < 4 ? -4.2 : -1.2;
    cyl(g, black, 0.09, 0.11, 0.24, sx, H - 0.36, sz, 8);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.095, 10), new THREE.MeshBasicMaterial({ color: '#eafcff', toneMapped: false }));
    lens.position.set(sx, H - 0.48, sz); lens.rotation.x = Math.PI / 2; g.add(lens);
  }
  // 중앙 홀로그램 모형 (받침대 + 부유하는 선유도 미니어처 + 회전 링)
  const pedX = 6.4, pedZ = 0.9;
  cyl(g, black, 1.15, 1.3, 0.86, pedX, 0.43, pedZ, 24);
  cyl(g, mstd('#2a3742', { roughness: 0.4, metalness: 0.5 }), 1.05, 1.05, 0.06, pedX, 0.89, pedZ, 24);
  const holoMat = new THREE.MeshBasicMaterial({ color: '#5fe9ff', transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const mini = new THREE.Group(); mini.position.set(pedX, 1.95, pedZ);
  const isl = new THREE.Mesh(new THREE.SphereGeometry(0.62, 18, 10), new THREE.MeshBasicMaterial({ color: '#39d9a0', transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false }));
  isl.scale.set(1.0, 0.12, 0.56); mini.add(isl);
  const towerG = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.5, 6), holoMat); towerG.position.set(0.18, 0.3, 0.02); mini.add(towerG);
  [[0.42], [-0.24]].forEach(([r]) => {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.012, 6, 40), holoMat);
    ring.rotation.x = Math.PI / 2; ring.position.y = 0.1; mini.add(ring);
  });
  const scan = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 1.05, 1.4, 20, 1, true), new THREE.MeshBasicMaterial({ color: '#4fe6ff', transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  scan.position.set(pedX, 1.5, pedZ); g.add(scan);
  g.add(mini);
  // 갤러리 벤치 3개 (원목 · 전시 월 마주보게)
  [[-6.8, -1.4], [-1.6, -1.4], [2.6, -1.4]].forEach(([bx, bz]) => {
    box(g, wood, 2.6, 0.10, 0.62, bx, 0.46, bz); box(g, black, 0.12, 0.42, 0.54, bx - 1.0, 0.21, bz); box(g, black, 0.12, 0.42, 0.54, bx + 1.0, 0.21, bz);
  });
  g.traverse((o) => { if (o.isMesh) o.frustumCulled = false; });
  return {
    group: g,
    anchor: { pos: [-0.6, 1.65, 5.2], yaw: 0, pitch: -0.02 },
    bounds: { x0: -11.2, x1: 11.2, z0: -4.9, z1: 6.7 },
    colliders: [
      { type: 'circle', x: pedX, z: pedZ, r: 1.65 },
      { type: 'rect', x0: -8.2, x1: -5.4, z0: -1.85, z1: -0.95 }, { type: 'rect', x0: -3.0, x1: -0.2, z0: -1.85, z1: -0.95 }, { type: 'rect', x0: 1.2, x1: 4.0, z0: -1.85, z1: -0.95 },
    ],
    update(t) { mini.rotation.y = t * 0.5; mini.position.y = 1.95 + Math.sin(t * 1.2) * 0.06; scan.rotation.y = t * 0.7; },
  };
}

// ── ③ 선유도 컨서버토리 ─────────────────────────────────────────────────────────
function buildConservatory(M) {
  const g = new THREE.Group(); g.name = 'interior-conservatory';
  const W = 24, D = 16, R = W / 2, HWall = 2.6;   // 아치 반지름 12 · 벽 2.6 + 반원 천장
  const steel = mstd('#e6ecef', { roughness: 0.35, metalness: 0.5, emissive: new THREE.Color('#4a5560'), emissiveIntensity: 0.35 });
  const glass = new THREE.MeshStandardMaterial({ color: '#d8f2ff', roughness: 0.05, metalness: 0.15, transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false, emissive: new THREE.Color('#3a6a82'), emissiveIntensity: 0.32 });
  const glassMat = glass;
  // 바닥: 자갈 산책로(중앙 3.2 m) + 식재 베드 흙
  const gravelTex = cvs(256, 256, (c, w, h) => { c.fillStyle = '#b9b3a2'; c.fillRect(0, 0, w, h); let s = 71; const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; for (let k = 0; k < 900; k++) { c.fillStyle = `rgba(${90 + rnd() * 120},${90 + rnd() * 110},${80 + rnd() * 100},0.5)`; c.beginPath(); c.arc(rnd() * w, rnd() * h, 1.2 + rnd() * 2.4, 0, 6.3); c.fill(); } });
  gravelTex.wrapS = gravelTex.wrapT = THREE.RepeatWrapping; gravelTex.repeat.set(6, 5);
  plane(g, new THREE.MeshStandardMaterial({ map: gravelTex, roughness: 0.95 }), W, D, 0, 0.01, 0, 0, -Math.PI / 2);
  const soil = mstd('#3d2f24', { roughness: 0.98 });
  box(g, soil, 8.6, 0.34, 12.6, -6.6, 0.17, 0); box(g, soil, 8.6, 0.34, 12.6, 6.6, 0.17, 0);
  box(g, mstd('#5a5148', { roughness: 0.8 }), 9.0, 0.40, 12.8, -6.6, 0.20, 0); box(g, mstd('#5a5148', { roughness: 0.8 }), 9.0, 0.40, 12.8, 6.6, 0.20, 0);
  // 중앙 석재 수로 (폭 1.3 m · 반짝이는 물 · 건널 판석 2곳)
  box(g, mstd('#7c7a72', { roughness: 0.9 }), 1.9, 0.10, 15.4, 0, 0.05, 0);
  const waterTex = cvs(128, 512, (c, w, h) => { const gr = c.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, '#2f8fb0'); gr.addColorStop(0.5, '#7fe0f2'); gr.addColorStop(1, '#2f8fb0'); c.fillStyle = gr; c.fillRect(0, 0, w, h); for (let k = 0; k < 90; k++) { c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect((k * 37) % w, (k * 53) % h, 18 + (k % 5) * 6, 1.6); } });
  waterTex.wrapS = waterTex.wrapT = THREE.RepeatWrapping; waterTex.repeat.set(1, 5);
  const waterMat = new THREE.MeshStandardMaterial({ map: waterTex, color: '#9fe8f5', roughness: 0.1, metalness: 0.2, emissive: new THREE.Color('#1b5d74'), emissiveIntensity: 0.3 });
  plane(g, waterMat, 1.3, 15.2, 0, 0.115, 0, 0, -Math.PI / 2);
  for (const cz of [-2.6, 3.2]) box(g, mstd('#c9c4b8', { roughness: 0.85 }), 2.2, 0.12, 0.9, 0, 0.16, cz);
  // 아치 유리 온실 구조 — 강철 리브 7 + 종선 5 + 반원 유리 셸 + 맞배 유리 벽
  for (let k = 0; k < 8; k++) {
    const z = -D / 2 + 0.3 + k * ((D - 0.6) / 7);
    const arch = new THREE.Mesh(new THREE.TorusGeometry(R, 0.09, 6, 30, Math.PI), steel);
    arch.position.set(0, HWall, z); g.add(arch);
    for (const sx of [-1, 1]) box(g, steel, 0.16, HWall, 0.16, sx * R, HWall / 2, z);
  }
  // 종선(퍼린) — 천창 정중앙(카메라 바로 위)을 가로지르지 않도록 중앙부는 비워 시원하게 트인다
  for (const a of [0.3, 0.68, 1.06, 2.08, 2.46, 2.84]) {
    const y = HWall + Math.sin(a) * R, x = Math.cos(a) * R;
    box(g, steel, 0.08, 0.08, D, x, y, 0);
  }
  box(g, steel, 0.10, 0.12, D, R, HWall, 0); box(g, steel, 0.10, 0.12, D, -R, HWall, 0);   // 좌우 처마 들보
  // 아치 유리 셸 — 반원통 스트립을 직접 생성(위쪽 반원 · z −D/2…D/2)
  {
    const segs = 28;
    const sp = [], si = [];
    for (let k = 0; k < segs; k++) {
      const a0 = (k / segs) * Math.PI, a1 = ((k + 1) / segs) * Math.PI;
      const x0 = Math.cos(a0) * R, y0 = HWall + Math.sin(a0) * R;
      const x1 = Math.cos(a1) * R, y1 = HWall + Math.sin(a1) * R;
      const base = sp.length / 3;
      sp.push(x0, y0, -D / 2, x1, y1, -D / 2, x1, y1, D / 2, x0, y0, D / 2);
      si.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
    sg.setIndex(si); sg.computeVertexNormals();
    const shellMesh = new THREE.Mesh(sg, glass); shellMesh.name = 'conservatory-glass-shell'; shellMesh.renderOrder = 2;
    g.add(shellMesh);
  }
  // 양 끝 유리 벽 (반원 + 사각)
  for (const zz of [-D / 2, D / 2]) {
    const semi = new THREE.Mesh(new THREE.CircleGeometry(R, 28, 0, Math.PI), glass); semi.position.set(0, HWall, zz); g.add(semi);
    box(g, glass, W, HWall, 0.04, 0, HWall / 2, zz);
  }
  // 식재 베드: 야자수 8 (굽은 줄기 + 깃잎 7장) · 고사리·관엽 인스턴스 · 꽃 포인트
  const frond = frondTex(); const frondMat = new THREE.MeshStandardMaterial({ map: frond, alphaTest: 0.28, side: THREE.DoubleSide, roughness: 0.8 });
  const leafT = leafTex(); const leafMat = new THREE.MeshStandardMaterial({ map: leafT, alphaTest: 0.3, side: THREE.DoubleSide, roughness: 0.8 });
  const trunkMat = mstd('#8a7554', { roughness: 0.9 });
  const palms = [[-5.8, -4.6, 5.6, 0.12], [-7.6, -1.2, 6.4, -0.08], [-5.0, 1.4, 5.2, 0.10], [-7.2, 4.6, 6.0, -0.10], [5.6, -4.2, 5.8, -0.10], [7.4, -0.8, 6.6, 0.08], [5.2, 2.2, 5.4, -0.12], [7.0, 4.8, 5.8, 0.09]];
  palms.forEach(([px, pz, ph, lean], pi) => {
    let x = px, z = pz; const segs = 5;
    for (let k = 0; k < segs; k++) {
      const y0 = 0.38 + (k / segs) * ph, y1 = 0.38 + ((k + 1) / segs) * ph;
      const nx = px + lean * Math.pow((k + 1) / segs, 2) * 2.2, nz = pz + lean * 0.6 * Math.pow((k + 1) / segs, 2) * 2.2;
      const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.18 - k * 0.022, 0.21 - k * 0.022, y1 - y0 + 0.05, 8), trunkMat);
      seg.position.set((x + nx) / 2, (y0 + y1) / 2, (z + nz) / 2); seg.rotation.z = -(nx - x) / (y1 - y0); seg.rotation.x = (nz - z) / (y1 - y0);
      g.add(seg); x = nx; z = nz;
    }
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * Math.PI * 2 + pi * 0.6;
      const f = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6), frondMat);
      f.position.set(x + Math.cos(a) * 0.9, ph + 0.55, z + Math.sin(a) * 0.9);
      f.rotation.y = -a + Math.PI / 2; f.rotation.z = -0.75 - (k % 2) * 0.25; f.rotation.x = -0.35; g.add(f);
    }
  });
  // 고사리·관엽 클럼프 (인스턴스드 leaf 카드)
  {
    const inst = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.15, 1.15), leafMat, 180);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), e = new THREE.Euler();
    let seed = 4041; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    for (let i = 0; i < 180; i++) {
      const side = i % 2 ? 1 : -1;
      const bx = side * (2.9 + rnd() * 8.4), bz = -6.0 + rnd() * 12.0;
      e.set(-0.2 - rnd() * 0.3, rnd() * 6.28, 0); q.setFromEuler(e);
      p.set(bx, 0.42 + rnd() * 0.5, bz); const sc = 0.7 + rnd() * 0.95; s.set(sc, sc, sc);
      m4.compose(p, q, s); inst.setMatrixAt(i, m4);
    }
    inst.instanceMatrix.needsUpdate = true; inst.frustumCulled = false; g.add(inst);
  }
  // 꽃 포인트 (작은 구체 인스턴스 60)
  {
    const inst = new THREE.InstancedMesh(new THREE.SphereGeometry(0.07, 6, 5), new THREE.MeshBasicMaterial({ color: '#ff9ad5' }), 60);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(1, 1, 1);
    let seed = 88; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    for (let i = 0; i < 60; i++) { const side = i % 2 ? 1 : -1; p.set(side * (3.0 + rnd() * 8.2), 0.55 + rnd() * 0.3, -5.8 + rnd() * 11.6); m4.compose(p, q, s); inst.setMatrixAt(i, m4); }
    inst.instanceMatrix.needsUpdate = true; inst.frustumCulled = false; g.add(inst);
  }
  // 벤치 2 · 정원등 3
  [[-1.6, 5.0, 0.0], [1.6, -5.0, 0.0]].forEach(([bx, bz]) => { box(g, mstd('#8a6038', { roughness: 0.6 }), 2.2, 0.10, 0.55, bx, 0.48, bz); box(g, steel, 0.1, 0.44, 0.5, bx - 0.9, 0.22, bz); box(g, steel, 0.1, 0.44, 0.5, bx + 0.9, 0.22, bz); });
  const lampMat = new THREE.MeshBasicMaterial({ color: '#ffe9b8' });
  [[-2.0, -6.3], [2.0, 0.2], [-2.0, 6.3]].forEach(([lx, lz]) => { cyl(g, steel, 0.04, 0.05, 1.0, lx, 0.5, lz, 8); const b = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), lampMat); b.position.set(lx, 1.06, lz); g.add(b); });
  // 실외 포켓 바닥(잔디) — 유리 너머로 하늘·잔디만 보이게
  const grassG = new THREE.Mesh(new THREE.CircleGeometry(90, 24), mstd('#5f8f4a', { roughness: 1 }));
  grassG.rotation.x = -Math.PI / 2; grassG.position.y = -0.06; g.add(grassG);
  g.traverse((o) => { if (o.isMesh && o !== grassG) o.frustumCulled = false; });
  return {
    group: g,
    anchor: { pos: [0, 1.65, 6.2], yaw: 0, pitch: 0.05 },
    bounds: { x0: -1.7, x1: 1.7, z0: -6.6, z1: 7.0 },
    colliders: [{ type: 'rect', x0: -11.5, x1: -2.1, z0: -7.0, z1: 7.0 }, { type: 'rect', x0: 2.1, x1: 11.5, z0: -7.0, z1: 7.0 }],
    update(t) { waterTex.offset.y = -t * 0.06; waterMat.emissiveIntensity = 0.26 + 0.10 * Math.sin(t * 1.4); },
  };
}

// ── ④ 수도양화검문소 ────────────────────────────────────────────────────────────
function buildCheckpoint(M) {
  const g = new THREE.Group(); g.name = 'interior-checkpoint';
  const W = 19, D = 13, H = 4.0;
  const slate = mstd('#5d6f85', { roughness: 0.8, emissive: new THREE.Color('#46586e'), emissiveIntensity: 0.9 });
  const dark = mstd('#394656', { roughness: 0.55, metalness: 0.4, emissive: new THREE.Color('#2c3948'), emissiveIntensity: 0.8 });
  const steel = mstd('#a9b8c8', { roughness: 0.3, metalness: 0.8, emissive: new THREE.Color('#566678'), emissiveIntensity: 0.6 });
  const tileTex = tileFloorTex('#5c6a7a', 'rgba(18,24,32,0.8)'); tileTex.wrapS = tileTex.wrapT = THREE.RepeatWrapping; tileTex.repeat.set(5, 3.5);
  plane(g, new THREE.MeshStandardMaterial({ map: tileTex, roughness: 0.25, metalness: 0.3, emissive: new THREE.Color('#44525f'), emissiveIntensity: 0.8 }), W, D, 0, 0, 0, 0, -Math.PI / 2);
  box(g, mstd('#48545f', { roughness: 0.85, emissive: new THREE.Color('#3a464f'), emissiveIntensity: 0.9 }), W, 0.16, D, 0, H, 0);
  box(g, slate, W, H, 0.24, 0, H / 2, -D / 2); box(g, slate, W, H, 0.24, 0, H / 2, D / 2);
  box(g, slate, 0.24, H, D, -W / 2, H / 2, 0); box(g, slate, 0.24, H, D, W / 2, H / 2, 0);
  // 천장 코브 조명 3줄
  const cove = new THREE.MeshBasicMaterial({ color: '#dcf2ff', toneMapped: false });
  for (const zz of [-3.6, -1.4, 0.8, 3.0]) {
    box(g, cove, W - 4.0, 0.06, 0.9, 0, H - 0.10, zz);                              // 천장 LED 패널
    box(g, mstd('#2f3a46', { roughness: 0.6 }), W - 3.8, 0.05, 1.1, 0, H - 0.06, zz);
  }
  // 커브드 모니터 월 (북벽 · 5면 · 2.5×1.45 m · 각기 다른 관제 화면)
  const screenDrawers = [
    (c, w, h) => { // 양화대교 차량 CCTV
      c.fillStyle = '#0a1a12'; c.fillRect(0, 0, w, h);
      c.strokeStyle = '#2d6b4a'; c.lineWidth = 2; c.strokeRect(10, 10, w - 20, h - 20);
      for (let k = 0; k < 4; k++) { c.strokeStyle = 'rgba(180,255,210,0.5)'; c.setLineDash([22, 18]); c.beginPath(); c.moveTo(0, 80 + k * 26); c.lineTo(w, 80 + k * 26); c.stroke(); c.setLineDash([]); }
      let s = 31; const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
      for (let k = 0; k < 16; k++) { const yy = 66 + Math.floor(rnd() * 4) * 26; c.fillStyle = rnd() < 0.5 ? '#ffd27d' : '#ff5b5b'; c.fillRect(rnd() * w, yy - 6, 15, 8); }
      c.fillStyle = '#b9ffd6'; c.font = '600 20px monospace'; c.fillText('CAM-01 YANGHWA BRIDGE', 16, 34); c.fillText('LIVE 2037-01-01 23:00', 16, h - 18);
    },
    (c, w, h) => { // 교통 흐름 그래프
      c.fillStyle = '#081a26'; c.fillRect(0, 0, w, h);
      c.strokeStyle = 'rgba(125,252,255,0.3)'; c.lineWidth = 1;
      for (let x = 20; x < w; x += 30) { c.beginPath(); c.moveTo(x, 20); c.lineTo(x, h - 20); c.stroke(); }
      for (let y = 20; y < h; y += 30) { c.beginPath(); c.moveTo(20, y); c.lineTo(w - 20, y); c.stroke(); }
      c.strokeStyle = '#7dfcff'; c.lineWidth = 3; c.beginPath(); for (let x = 24; x < w - 24; x += 8) { const y = 160 + Math.sin(x * 0.05) * 34 - x * 0.22; if (x === 24) c.moveTo(x, y); else c.lineTo(x, y); } c.stroke();
      c.strokeStyle = '#ffb347'; c.lineWidth = 2.5; c.beginPath(); for (let x = 24; x < w - 24; x += 8) { const y = 190 + Math.cos(x * 0.07) * 22; if (x === 24) c.moveTo(x, y); else c.lineTo(x, y); } c.stroke();
      c.fillStyle = '#eafcff'; c.font = '700 22px "Noto Sans KR", sans-serif'; c.fillText('실시간 교통량 · 8차선', 20, 44);
    },
    (c, w, h) => { // 한강 수계 지도
      c.fillStyle = '#06182a'; c.fillRect(0, 0, w, h);
      c.strokeStyle = '#2f7fb0'; c.lineWidth = 26; c.beginPath(); c.moveTo(0, 190); c.bezierCurveTo(140, 120, 260, 230, w, 140); c.stroke();
      c.fillStyle = '#39d98a'; c.beginPath(); c.ellipse(w * 0.5, 176, 42, 22, 0.2, 0, 6.3); c.fill();
      c.fillStyle = '#eafcff'; c.font = '700 22px "Noto Sans KR", sans-serif'; c.fillText('한강 · 선유도 수계', 20, 44);
      c.fillStyle = '#7dfcff'; c.font = '500 18px monospace'; c.fillText('수위 4.2 m · 유량 1,180 m³/s', 20, h - 20);
    },
    (c, w, h) => { // UAM 관제
      c.fillStyle = '#0a1226'; c.fillRect(0, 0, w, h);
      c.strokeStyle = 'rgba(125,252,255,0.35)'; c.lineWidth = 2;
      for (let k = 0; k < 3; k++) { c.beginPath(); c.ellipse(w / 2, h / 2 + 20, 60 + k * 44, 34 + k * 22, 0, 0, 6.3); c.stroke(); }
      c.fillStyle = '#ffb347'; for (let k = 0; k < 7; k++) { c.beginPath(); c.arc(w / 2 + Math.cos(k * 1.3) * (30 + k * 12), h / 2 + 20 + Math.sin(k * 1.7) * (16 + k * 7), 5, 0, 6.3); c.fill(); }
      c.fillStyle = '#eafcff'; c.font = '700 22px "Noto Sans KR", sans-serif'; c.fillText('UAM 에어택시 관제', 20, 44);
    },
    (c, w, h) => { // 상태 보드
      c.fillStyle = '#0d2416'; c.fillRect(0, 0, w, h);
      c.fillStyle = '#bfffdc'; c.font = '700 30px "Noto Sans KR", sans-serif'; c.fillText('수도양화검문소', 22, 54);
      c.fillStyle = '#7dfcff'; c.font = '600 20px "Noto Sans KR", sans-serif'; c.fillText('YANGHWA CHECKPOINT · 2037', 22, 88);
      c.fillStyle = '#eafcff'; c.font = '500 20px "Noto Sans KR", sans-serif';
      ['• 8차선 본선 · 버스베이 1차선', '• 선유도 진출입로 통제', '• 비상 차로 전환 준비 완료', '• 도로 상태 양호 · 시정 14 km'].forEach((t, i) => c.fillText(t, 22, 136 + i * 36));
    },
  ];
  const scrGeo = new THREE.PlaneGeometry(2.5, 1.44);
  for (let k = 0; k < 5; k++) {
    const t = k - 2;
    const tex = cvs(384, 220, screenDrawers[k]);
    const m = new THREE.Mesh(scrGeo, new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
    const sx = t * 2.52, sy = 2.28, sz = -D / 2 + 0.42 + t * t * 0.13, ry = -t * 0.115;
    m.position.set(sx, sy, sz); m.rotation.y = ry; m.name = 'checkpoint-screen-' + k;
    g.add(m);
    box(g, dark, 2.6, 1.54, 0.08, sx, sy, sz - 0.055, ry);
  }
  // 모니터 월 상·하단 LED 띠
  const ledCyan = new THREE.MeshBasicMaterial({ color: '#7dfcff', toneMapped: false });
  box(g, ledCyan, 12.4, 0.045, 0.06, 0, 3.16, -D / 2 + 0.62); box(g, ledCyan, 12.4, 0.04, 0.06, 0, 1.40, -D / 2 + 0.62);
  // 관제 데스크 앞 LED 라인
  box(g, new THREE.MeshBasicMaterial({ color: '#39d9a0', toneMapped: false }), 10.4, 0.035, 0.05, 0, 0.74, -2.06);
  // 관제 데스크 (3단 커브) + 소형 모니터 4 + 의자 2
  for (const [dx, dz, ry] of [[-3.3, -2.6, 0.25], [0, -3.2, 0], [3.3, -2.6, -0.25]]) {
    box(g, dark, 3.5, 0.10, 0.95, dx, 0.78, dz, ry); box(g, steel, 3.3, 0.72, 0.12, dx, 0.40, dz + 0.42, ry); box(g, dark, 0.16, 0.74, 0.8, dx - 1.5, 0.38, dz, ry); box(g, dark, 0.16, 0.74, 0.8, dx + 1.5, 0.38, dz, ry);
  }
  [[-4.2, -2.5], [-2.4, -2.5], [-0.9, -3.0], [0.9, -3.0]].forEach(([sx, sz], i) => {
    const t = cvs(256, 150, (c, w, h) => { c.fillStyle = '#07131c'; c.fillRect(0, 0, w, h); c.fillStyle = '#7dfcff'; c.font = '600 16px monospace'; c.fillText('LANE ' + (1 + i) + ' · 62 km/h', 12, 24); c.strokeStyle = '#39d9a0'; c.lineWidth = 2; c.beginPath(); for (let x = 10; x < w - 10; x += 7) { const y = 108 + Math.sin(x * 0.09 + i) * 18; if (x === 10) c.moveTo(x, y); else c.lineTo(x, y); } c.stroke(); });
    const mm = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.5), new THREE.MeshBasicMaterial({ map: t, toneMapped: false }));
    mm.position.set(sx, 1.06, sz + 0.18); mm.rotation.x = -0.12; g.add(mm);
  });
  [[-3.3, -1.35], [3.3, -1.35]].forEach(([cx, cz]) => { box(g, dark, 0.62, 0.08, 0.62, cx, 0.5, cz); box(g, dark, 0.62, 0.72, 0.08, cx, 0.86, cz + 0.3); cyl(g, steel, 0.05, 0.05, 0.46, cx, 0.25, cz, 8); cyl(g, steel, 0.27, 0.27, 0.05, cx, 0.05, cz, 10); });
  // 양화대교 파노라마 통창 (동벽 · 11×3.2 m)
  const panoTex = cvs(1024, 300, (c, w, h) => {
    const sky = c.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#0a1a33'); sky.addColorStop(0.55, '#274b78'); sky.addColorStop(0.72, '#ff9d5c'); sky.addColorStop(1, '#132844');
    c.fillStyle = sky; c.fillRect(0, 0, w, h);
    c.fillStyle = '#182433'; c.fillRect(0, 150, w, 10);                                   // 교량 상판
    for (let k = 0; k < 30; k++) { c.fillStyle = '#101a26'; c.fillRect(20 + k * 34, 160, 8, 70); }
    for (let k = 0; k < 26; k++) { c.fillStyle = k % 3 ? '#ffd27d' : '#ff6b5b'; c.fillRect((k * 61) % w, 138, 22, 5); }
    c.strokeStyle = '#16202c'; c.lineWidth = 6; c.beginPath(); c.moveTo(0, 120); c.quadraticCurveTo(w * 0.5, 40, w, 120); c.stroke();
    for (let k = 0; k < 9; k++) { c.strokeStyle = 'rgba(24,32,44,0.85)'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(k * 120, 118 - Math.sin(k / 8 * Math.PI) * 46); c.lineTo(k * 120, 150); c.stroke(); }
    for (let k = 0; k < 40; k++) { c.fillStyle = 'rgba(255,170,90,0.25)'; c.fillRect((k * 53) % w, 232 + (k * 17) % 50, 40, 2); }
  });
  plane(g, new THREE.MeshBasicMaterial({ map: panoTex }), 11.2, 3.25, W / 2 - 0.16, 2.05, 0.6, -Math.PI / 2);
  for (let k = -2; k <= 2; k++) box(g, dark, 0.10, 3.3, 0.12, W / 2 - 0.20, 2.05, 0.6 + k * 2.24);
  // 라운지(남서쪽) — 소파 · 낮은 테이블 · 러그 · 플로어 램프 · 화분
  const fabric = mstd('#56718d', { roughness: 0.95, emissive: new THREE.Color('#2c3d4f'), emissiveIntensity: 0.5 }), fabricD = mstd('#3d546b', { roughness: 0.95, emissive: new THREE.Color('#243342'), emissiveIntensity: 0.5 });
  box(g, fabric, 3.6, 0.42, 1.0, -5.6, 0.30, 3.4); box(g, fabricD, 3.6, 0.62, 0.28, -5.6, 0.72, 3.86);
  box(g, fabricD, 0.28, 0.56, 1.0, -7.5, 0.52, 3.4); box(g, fabricD, 0.28, 0.56, 1.0, -3.7, 0.52, 3.4);
  box(g, mstd('#2a2f36', { roughness: 0.4 }), 1.0, 0.36, 0.62, -2.4, 0.18, 3.4); box(g, steel, 1.1, 0.04, 0.72, -2.4, 0.40, 3.4);
  const rugTex = cvs(256, 256, (c, w, h) => { c.fillStyle = '#2b3f52'; c.fillRect(0, 0, w, h); c.strokeStyle = '#7dfcff'; c.globalAlpha = 0.5; c.lineWidth = 4; c.strokeRect(14, 14, w - 28, h - 28); c.strokeRect(34, 34, w - 68, h - 68); });
  plane(g, new THREE.MeshStandardMaterial({ map: rugTex, roughness: 1 }), 5.4, 3.2, -5.0, 0.02, 3.2, 0, -Math.PI / 2);
  cyl(g, steel, 0.03, 0.03, 1.7, -7.9, 0.85, 4.9, 8); cyl(g, steel, 0.34, 0.34, 0.05, -7.9, 0.03, 4.9, 12);
  const shade = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.34, 14, 1, true), new THREE.MeshBasicMaterial({ color: '#ffe2a8', side: THREE.DoubleSide })); shade.position.set(-7.9, 1.74, 4.9); g.add(shade);
  cyl(g, mstd('#bfc7cf', { roughness: 0.7 }), 0.32, 0.25, 0.6, 8.2, 0.3, 4.9, 12);
  const leafPlant = new THREE.MeshStandardMaterial({ map: leafTex(), alphaTest: 0.3, side: THREE.DoubleSide, roughness: 0.8 });
  for (let k = 0; k < 4; k++) { const p = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.0), leafPlant); p.position.set(8.2, 1.15, 4.9); p.rotation.y = k * 0.8; p.rotation.x = k % 2 ? 0.25 : -0.25; g.add(p); }
  // 벽면 명판 (남벽)
  const plateTex = cvs(640, 150, (c, w, h) => { c.fillStyle = '#101820'; c.fillRect(0, 0, w, h); c.strokeStyle = '#8fb7ff'; c.lineWidth = 3; c.strokeRect(6, 6, w - 12, h - 12); c.fillStyle = '#eaf4ff'; c.font = '700 34px "Noto Sans KR", sans-serif'; c.fillText('수도양화검문소 · 한강 관제 라운지', 22, 60); c.fillStyle = '#8fb7ff'; c.font = '500 20px "Noto Sans KR", sans-serif'; c.fillText('YANGHWA CHECKPOINT · RIVER CONTROL LOUNGE 2037', 22, 104); });
  plane(g, new THREE.MeshBasicMaterial({ map: plateTex }), 4.6, 1.1, 2.2, 2.3, D / 2 - 0.15, Math.PI);
  g.traverse((o) => { if (o.isMesh) o.frustumCulled = false; });
  return {
    group: g,
    anchor: { pos: [0.2, 1.65, 4.3], yaw: 0, pitch: -0.02 },
    bounds: { x0: -8.4, x1: 8.4, z0: -3.9, z1: 5.5 },
    colliders: [
      { type: 'rect', x0: -5.4, x1: 5.4, z0: -3.9, z1: -2.0 },
      { type: 'rect', x0: -7.8, x1: -3.4, z0: 2.7, z1: 4.0 }, { type: 'circle', x: -2.4, z: 3.4, r: 0.75 },
    ],
    update() {},
  };
}

// ── 4곳 조립 ───────────────────────────────────────────────────────────────────
const POCKET_BASE = [1500, 60, 1500];
export function buildInteriorRooms(M) {
  const group = new THREE.Group(); group.name = 'future-interiors-2037';
  group.visible = false;
  const rooms = {};
  const builders = { cafe: buildCafe, story: buildStory, conservatory: buildConservatory, checkpoint: buildCheckpoint };
  INTERIORS.forEach((spec, i) => {
    const room = builders[spec.id](M);
    const px = POCKET_BASE[0] + i * 90, py = POCKET_BASE[1], pz = POCKET_BASE[2];
    room.group.position.set(px, py, pz);
    room.group.visible = false;
    group.add(room.group);
    rooms[spec.id] = Object.assign({}, room, {
      spec, pocket: [px, py, pz],
      anchorWorld: { pos: [px + room.anchor.pos[0], py + room.anchor.pos[1], pz + room.anchor.pos[2]], yaw: room.anchor.yaw, pitch: room.anchor.pitch },
    });
  });
  return {
    group, rooms,
    snapshot() { return { count: INTERIORS.length, ids: INTERIORS.map((s) => s.id), labels: INTERIORS.map((s) => s.label), entrances: INTERIORS.map((s) => ({ id: s.id, x: s.entrance.x, z: s.entrance.z, r: s.entrance.r })) }; },
  };
}
