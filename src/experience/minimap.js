// 선유도 v2 — 4단계: 미니맵 (우상단 컴팩트 · 접이식 · 2D Canvas)
//  · 선유도 외곽선 · 양화대교 · 선유교 · 전망대 · 주요 건물 · 원형공간 4개 · 시간의 정원 · 확장 정원(대나무 계곡)
//  · 현재 플레이어/카메라 위치 + 바라보는 방향 삼각형
//  · 미니맵의 빠른 이동 지점을 탭하거나 「빠른 이동」 목록 버튼으로 8개 구역으로 부드럽게 이동

import { ANCHORS } from '../config/anchors.js';
import { getGroundDef } from '../terrain/heightQuery.js';
import { PLACES } from './places.js';
import { PICNIC_POLY } from '../landscape/picnicMeadowLayout.js';

export function createMinimap({ root, onTravel, onToggle }) {
  const wrap = document.createElement('div');
  wrap.id = 'sy-minimap';
  wrap.className = 'sy-minimap';
  wrap.innerHTML = `
    <div class="sy-mm-head">
      <span class="sy-mm-title">🗺 미니맵</span>
      <button type="button" class="sy-mm-min" data-role="mm-collapse" aria-label="미니맵 접기">–</button>
    </div>
    <canvas class="sy-mm-canvas" data-role="mm-canvas" width="480" height="360" aria-label="선유도 미니맵"></canvas>
    <div class="sy-mm-foot">
      <button type="button" class="sy-mm-quickbtn" data-role="mm-quick" aria-expanded="false">빠른 이동 ▾</button>
    </div>
    <div class="sy-mm-quick" data-role="mm-quicklist" hidden></div>`;
  root.appendChild(wrap);
  const canvas = wrap.querySelector('[data-role="mm-canvas"]');
  const ctx = canvas.getContext('2d');
  const collapseBtn = wrap.querySelector('[data-role="mm-collapse"]');
  const quickBtn = wrap.querySelector('[data-role="mm-quick"]');
  const quickList = wrap.querySelector('[data-role="mm-quicklist"]');
  for (const p of PLACES) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'sy-mm-place';
    b.dataset.place = p.id;
    b.textContent = p.label;
    b.addEventListener('click', () => { setQuickOpen(false); onTravel(p.id); });
    quickList.appendChild(b);
  }
  let visible = true, collapsed = false, quickOpen = false;
  let W = 416, H = 312, dpr = 1;
  let view = { minX: -230, maxX: 325, minZ: -185, maxZ: 220 };
  let scale = 1, offX = 0, offY = 0;

  // ── 정적 지도 요소 ──────────────────────────────────────────────────────────
  const islandDef = getGroundDef('A_seonyudo');
  const parkDef = getGroundDef('B_yanghwa_park');
  const northDef = getGroundDef('C_north_bank');
  const islandPts = islandDef ? islandDef.pts : [];
  const buildings = [];
  {
    const a = ANCHORS.island;
    const rect = (name, center, size, rot) => buildings.push({ name, type: 'rect', c: center, w: size[0], h: size[1], rot: rot || 0 });
    rect('이야기관', a.storyHall.center, a.storyHall.size, a.storyHall.rot);
    rect('선유정', a.seonyujeong.center, a.seonyujeong.size, a.seonyujeong.rot);
    rect('카페테리아', a.cafeteria.center, [24, 15], a.cafeteria.rot);
    rect('녹색기둥', a.greenPillarGarden.center, a.greenPillarGarden.size, a.greenPillarGarden.rot);
    rect('컨서버토리', a.greenhouses.centers[0], [12.8, 26], a.greenhouses.rots[0]);
    rect('수질정화원', a.waterPurificationGarden.center, a.waterPurificationGarden.size, a.waterPurificationGarden.rot);
    rect('관리사무소', a.visitorCenter.center, [26, 16], ANCHORS.stage3.managementOffice.rot);
    rect('검문소', ANCHORS.checkpoint.center, ANCHORS.checkpoint.size, ANCHORS.checkpoint.rot);
    rect('화장실', ANCHORS.stage3.restroom.center, ANCHORS.stage3.restroom.size, ANCHORS.stage3.restroom.rot);
    rect('조류관찰대', [294.37, 111.57], [11, 5.5], 2.227);
    rect('전망대', ANCHORS.observatory.center, [ANCHORS.observatory.length, ANCHORS.observatory.width], ANCHORS.observatory.rot);
    rect('시간의 정원', a.timeGarden.center, a.timeGarden.size, a.timeGarden.rot);
  }
  const circles = ANCHORS.island.circularSpaces.items.map((c) => ({ c: c.center, r: c.radius }));
  const tg = ANCHORS.island.timeGarden;
  const tgCorners = (() => {
    const co = Math.cos(tg.rot), si = Math.sin(tg.rot), hu = tg.size[0] / 2, hv = tg.size[1] / 2;
    return [[-hu, -hv], [hu, -hv], [hu, hv], [-hu, hv]].map(([u, v]) => [tg.center[0] + u * co + v * si, tg.center[1] - u * si + v * co]);
  })();
  const tgwCorners = (() => {
    // 확장 정원 화분 타원 (대략 40각)
    const cx = -60.0, cz = -44.0, rot = 0.5235987755982988, a = 11.0, b = 8.0;
    const co = Math.cos(rot), si = Math.sin(rot);
    const pts = [];
    for (let i = 0; i < 36; i++) {
      const th = (i / 36) * Math.PI * 2;
      const u = a * Math.cos(th), v = b * Math.sin(th);
      pts.push([cx + u * co - v * si, cz + u * si + v * co]);
    }
    return pts;
  })();

  function computeView() {
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    const add = (x, z) => { if (x < minX) minX = x; if (x > maxX) maxX = x; if (z < minZ) minZ = z; if (z > maxZ) maxZ = z; };
    for (const p of islandPts) add(p[0], p[1]);
    for (const pl of PLACES) add(pl.walk.x, pl.walk.z);
    // 전망대(선유교 북단 접합부)까지 포함 — 선유교 먼 남단(far)은 지도 밖(가장자리로 잘림)
    add(ANCHORS.observatory.center[0], ANCHORS.observatory.center[1]);
    add(ANCHORS.seonyugyo.south[0] * 0.35 + ANCHORS.seonyugyo.north[0] * 0.65, ANCHORS.seonyugyo.south[1] * 0.35 + ANCHORS.seonyugyo.north[1] * 0.65);
    minX -= 12; maxX += 12; minZ -= 12; maxZ += 12;
    view = { minX, maxX, minZ, maxZ };
    const rw = view.maxX - view.minX, rh = view.maxZ - view.minZ;
    scale = Math.min(W / rw, H / rh);
    offX = (W - rw * scale) / 2 - view.minX * scale;
    offY = (H - rh * scale) / 2 - view.minZ * scale;
  }
  function resize() {
    const cssW = canvas.clientWidth || 208, cssH = canvas.clientHeight || 156;
    dpr = window.devicePixelRatio || 1;
    W = Math.round(cssW); H = Math.round(cssH);
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    computeView();
    dirty = true;
  }
  const P = (x, z) => [x * scale + offX, z * scale + offY];

  let dirty = true;
  let lastState = { x: 0, z: 0, yaw: 0, mode: 'orbit' };

  function poly(pts, fill, stroke, lw) {
    ctx.beginPath();
    for (let i = 0; i < pts.length; i++) {
      const p = P(pts[i][0], pts[i][1]);
      if (i === 0) ctx.moveTo(p[0], p[1]); else ctx.lineTo(p[0], p[1]);
    }
    ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 1; ctx.stroke(); }
  }
  function line(pts, stroke, lw) {
    ctx.beginPath();
    for (let i = 0; i < pts.length; i++) {
      const p = P(pts[i][0], pts[i][1]);
      if (i === 0) ctx.moveTo(p[0], p[1]); else ctx.lineTo(p[0], p[1]);
    }
    ctx.strokeStyle = stroke; ctx.lineWidth = lw || 2; ctx.stroke();
  }
  function rotRect(c, w, h, rot, fill, stroke) {
    const co = Math.cos(rot), si = Math.sin(rot);
    const pts = [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]].map(([u, v]) => [c[0] + u * co + v * si, c[1] - u * si + v * co]);
    poly(pts, fill, stroke, 1);
  }

  function draw() {
    const st = lastState;
    // 배경 (한강)
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#b9d5e2'); g.addColorStop(1, '#a9c7d4');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    // 양화한강공원(B) · 북측 수변(C) 흐린 면
    if (parkDef && parkDef.pts) poly(parkDef.pts, 'rgba(214,226,196,0.55)', null, 0);
    if (northDef && northDef.pts) poly(northDef.pts, 'rgba(214,226,196,0.5)', null, 0);
    // 양화대교
    line(ANCHORS.yanghwaBridge.eastDeck, '#7d848c', 4.5);
    line(ANCHORS.yanghwaBridge.westDeck, '#7d848c', 4.5);
    line(ANCHORS.yanghwaBridge.eastDeck, '#a9b0b6', 1);
    // 선유교
    line([ANCHORS.seonyugyo.far, ANCHORS.seonyugyo.south, ANCHORS.seonyugyo.archCenter, ANCHORS.seonyugyo.north], '#b98d55', 3);
    // 선유도 섬
    if (islandPts.length) poly(islandPts, '#cfe1bd', '#6f8a66', 1.4);
    // 피크닉 잔디밭 & 꽃밭(연둣빛 잔디 + 꽃밭 점)
    poly(PICNIC_POLY, 'rgba(178,222,146,0.92)', '#6f9a66', 1.1);
    ctx.fillStyle = '#c86fa8';
    for (const fp of [[-149.8, -101.0], [-123.3, -96.2], [-140.8, -84.3], [-159.0, -75.9]]) {
      const p = P(fp[0], fp[1]);
      ctx.beginPath(); ctx.arc(p[0], p[1], 1.8, 0, Math.PI * 2); ctx.fill();
    }
    // 확장 정원 화분
    poly(tgwCorners, 'rgba(126,186,172,0.92)', '#4f7f76', 1.2);
    // 시간의 정원
    poly(tgCorners, '#e2d2ae', '#7c6b4f', 1.3);
    line([tgCorners[0], tgCorners[2]], 'rgba(124,107,79,0.45)', 0.8);
    line([tgCorners[1], tgCorners[3]], 'rgba(124,107,79,0.45)', 0.8);
    // 건물
    for (const b of buildings) {
      if (b.name === '시간의 정원') continue;
      rotRect(b.c, b.w, b.h, b.rot, b.name === '전망대' ? '#d6c39c' : (b.name === '컨서버토리' ? '#a9d6d0' : '#9fa9b0'), '#5c6a72');
    }
    // 원형공간 4개
    for (const c of circles) {
      const p = P(c.c[0], c.c[1]);
      ctx.beginPath(); ctx.arc(p[0], p[1], Math.max(2.5, c.r * scale), 0, Math.PI * 2);
      ctx.fillStyle = '#ece0c4'; ctx.fill(); ctx.strokeStyle = '#8a7b62'; ctx.lineWidth = 1; ctx.stroke();
    }
    // 빠른 이동 지점
    for (const pl of PLACES) {
      const p = P(pl.walk.x, pl.walk.z);
      ctx.beginPath(); ctx.arc(p[0], p[1], 3.4, 0, Math.PI * 2);
      ctx.fillStyle = '#2f4653'; ctx.fill();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.4; ctx.stroke();
    }
    // 플레이어/카메라 위치 + 방향 삼각형
    let px = st.x, pz = st.z, yaw = st.yaw;
    if (px < view.minX || px > view.maxX || pz < view.minZ || pz > view.maxZ) {
      px = Math.max(view.minX, Math.min(view.maxX, px)); pz = Math.max(view.minZ, Math.min(view.maxZ, pz));
    }
    const pp = P(px, pz);
    const fx = Math.sin(yaw), fz = -Math.cos(yaw);
    const rx = Math.cos(yaw), rz = Math.sin(yaw);
    const S = 8;
    ctx.beginPath();
    ctx.moveTo(pp[0] + fx * S * 1.25, pp[1] + fz * S * 1.25);
    ctx.lineTo(pp[0] - fx * S * 0.6 + rx * S * 0.62, pp[1] - fz * S * 0.6 + rz * S * 0.62);
    ctx.lineTo(pp[0] - fx * S * 0.28, pp[1] - fz * S * 0.28);
    ctx.lineTo(pp[0] - fx * S * 0.6 - rx * S * 0.62, pp[1] - fz * S * 0.6 - rz * S * 0.62);
    ctx.closePath();
    ctx.fillStyle = '#e2552f'; ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.4; ctx.stroke();
    // 나침반 N
    ctx.fillStyle = 'rgba(38,50,58,0.75)';
    ctx.font = '700 9px system-ui, sans-serif';
    ctx.fillText('N', 5, 11);
    ctx.beginPath(); ctx.moveTo(9, 14); ctx.lineTo(6, 22); ctx.lineTo(12, 22); ctx.closePath(); ctx.fillStyle = 'rgba(38,50,58,0.75)'; ctx.fill();
  }

  function setVisible(v) {
    visible = !!v;
    wrap.style.display = visible ? '' : 'none';
    if (onToggle) onToggle(visible);
  }
  function setCollapsed(c) {
    collapsed = !!c;
    wrap.classList.toggle('collapsed', collapsed);
    collapseBtn.textContent = collapsed ? '+' : '–';
    if (collapsed) setQuickOpen(false);
    dirty = true;
  }
  function setQuickOpen(open) {
    quickOpen = !!open;
    quickList.hidden = !quickOpen;
    quickBtn.setAttribute('aria-expanded', quickOpen ? 'true' : 'false');
    quickBtn.textContent = quickOpen ? '빠른 이동 ▴' : '빠른 이동 ▾';
  }
  collapseBtn.addEventListener('click', () => setCollapsed(!collapsed));
  quickBtn.addEventListener('click', () => setQuickOpen(!quickOpen));
  canvas.addEventListener('click', (ev) => {
    const r = canvas.getBoundingClientRect();
    const mx = ev.clientX - r.left, my = ev.clientY - r.top;
    let best = null, bd = Infinity;
    for (const pl of PLACES) {
      const p = P(pl.walk.x, pl.walk.z);
      const d = Math.hypot(mx - p[0], my - p[1]);
      if (d < bd) { bd = d; best = pl; }
    }
    if (best && bd <= 26) onTravel(best.id);
  });
  window.addEventListener('resize', resize);
  resize();

  let lastDraw = 0;
  return {
    el: wrap, canvas,
    setVisible, setCollapsed, setQuickOpen,
    isVisible() { return visible; }, isCollapsed() { return collapsed; }, isQuickOpen() { return quickOpen; },
    update(state, now) {
      lastState = state;
      if (!visible || collapsed) return;
      if (dirty || now - lastDraw > 110) { draw(); lastDraw = now; dirty = false; }
    },
    redraw() { dirty = true; },
    snapshot() {
      return { visible, collapsed, quickOpen, places: PLACES.map((p) => p.id), canvas: [canvas.width, canvas.height], view, scale: +scale.toFixed(3) };
    },
  };
}
