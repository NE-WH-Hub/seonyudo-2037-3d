// 선유도 v2 — 4단계: 직접 걷기 컨트롤러 + 6단계(v6.0): GTA식 3인칭 추적 카메라 · 플레이어 아바타 · 자전거/오리배 탑승
//  · 데스크톱: W A S D · 화살표 이동 · 마우스(또는 터치) 드래그 시점 회전 · Shift 뛰기 · 걷기 진입 기본값 = 3인칭(캐릭터 추적 카메라)
//  · 모바일: 좌하단 반투명 가상 조이스틱(이동) + 화면 우측 드래그(시점 회전)
//  · 높이: walkSurface.getWalkSurface(x, z, footY) — 지형·산책로·선유교·전망대 계단·시간의 정원 반지하/계단/육교·직각 지하 정원·선유도선착장
//  · 3인칭: 캐릭터 등 뒤 4.8 m · 위 2.3 m 기본(드래그로 상하 회전) · 지형/지하 옹벽/격벽을 뚫지 않도록 거리·높이 보정
//  · 1인칭 전환: setCamMode('1st' | '3rd') / toggleCamMode() · 해시 #camMode=1st|3rd
//  · 탈것: setRider('bike' | 'boat' | null) — 자전거는 지상 산책로 전용 11 m/s, 오리배는 한강 수면(y 0.15) 위 항해
//  · 오를 수 없는 단차(+0.55 m 초과)·떨어질 수 없는 낙차(−1.5 m 초과)는 벽/난간으로 보고 이동을 막는다(한강·수조 추락 방지).

import * as THREE from 'three';
import { WALK_LIMITS } from './walkSurface.js';
import { tgUV, tgsTimeGardenStructure } from '../terrain/timeGardenShape.js';
import { buildTgwWalkData } from '../landscape/timeGardenWestLayout.js';
import { buildBuildingsLayout } from '../buildings/buildingLayout.js';
import { createPlayerAvatar } from '../game/playerAvatar.js';

const _fwd = new THREE.Vector3();
const _camDir = new THREE.Vector3();

// ── 3인칭 카메라 격벽 충돌 박스 — 선분 표본으로 벽을 뚫지 않는다 ────────────────────────────────
//   [axis, coord, a0, a1, y0, y1] — 모두 시간의 정원 로컬 uv(tgUV) 프레임
//   · v5.1 서측 직각 지하 정원 격벽(buildTgwWalkData().partitions)
//   · v6.1 시간의 정원 내부 십자 격벽(tgsTimeGardenStructure().partitions) 추가
const TGW_WALLS = [];
(function buildTgwWalls() {
  const parts = (buildTgwWalkData().partitions) || [];
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i];
    for (let j = 0; j < p.boxes.length; j++) {
      const b = p.boxes[j];
      TGW_WALLS.push([p.axis, p.coord, b.a0, b.a1, b.y0, b.y1]);
    }
  }
  try {
    const tgParts = (tgsTimeGardenStructure().partitions) || [];
    for (let i = 0; i < tgParts.length; i++) {
      const p = tgParts[i];
      for (let j = 0; j < p.boxes.length; j++) {
        const b = p.boxes[j];
        TGW_WALLS.push([p.axis, p.coord, b.a0, b.a1, b.y0, b.y1]);
      }
    }
  } catch (e) { /* 시간의 정원 격벽을 못 읽어도 기존 충돌은 유지 */ }
})();

// v6.1 주요 건물 풋프린트(회전 사각 프리즘) — 카메라가 건물 벽을 통과하지 않도록 보호
//   { cx, cz, c, s, hu, hv, y0, y1 }  ·  uv = (dx*c − dz*s, dx*s + dz*c)
const CAM_BOXES = [];
(function buildCamBoxes() {
  try {
    const B = buildBuildingsLayout();
    const num = (a) => (typeof a === 'number' && Number.isFinite(a));
    const push = (id, b) => {
      if (!b || !b.center || !b.size) return;
      const y0 = num(b.groundY) ? b.groundY : (num(b.floorY) ? b.floorY : (num(b.plateTopY) ? b.plateTopY : (num(b.floor1Y) ? b.floor1Y : (b.rect && num(b.rect.minCornerGroundY) ? b.rect.minCornerGroundY : 0))));
      let y1 = num(b.roofY) ? b.roofY : (num(b.roofTopY) ? b.roofTopY : (num(b.ridgeY) ? b.ridgeY : (num(b.beamTopY) ? b.beamTopY : (num(b.bodyTopY) ? b.bodyTopY : (num(b.wallTopY) ? b.wallTopY : (num(b.topY) ? b.topY : y0 + 8))))));
      if (!(y1 > y0 + 1.2)) y1 = y0 + Math.max(3, num(b.height) ? b.height : 8);
      const rot = b.rot || 0;
      CAM_BOXES.push({ id, cx: b.center[0], cz: b.center[1], c: Math.cos(rot), s: Math.sin(rot), hu: b.size[0] / 2, hv: b.size[1] / 2, y0: y0 - 6, y1 });
    };
    push('storyHall', B.storyHall);
    push('greenPillars', B.greenPillars);
    push('seonyujeong', B.seonyujeong);
    push('managementOffice', B.managementOffice);
    push('checkpoint', B.checkpoint);
    push('cafeteria', B.cafeteria);
    push('restroom', B.restroom);
    if (B.waterPurification && B.waterPurification.greenhouses) {
      for (let i = 0; i < B.waterPurification.greenhouses.length; i++) {
        const g = B.waterPurification.greenhouses[i];
        push(g.id || ('greenhouse' + i), { center: g.center, size: g.size, rot: g.rot, groundY: g.groundY, roofY: num(g.ridgeY) ? g.ridgeY : g.eaveY });
      }
    }
  } catch (e) { /* 건물 박스 없이도 걷기·카메라는 동작 */ }
})();

// 점프 상수 — 가벼운 체공(정점 ≈ 0.88 m · 약 0.75 s) + 착지 스쿼시
const JUMP_V = 4.7;
const JUMP_GRAVITY = 12.5;
const LAND_SQUASH_T = 0.22;
// v6.1 오리배 착석 높이 — 아바타 그룹 원점(발) = 수면 + 0.02 → 힙 높이 0.69 ≈ 좌석 상면 0.65
const BOAT_SIT_OFFSET = 0.02;

function isUndergroundBikeBlocked(surf) {
  if (!surf) return true;
  const k = surf.surface || '';
  if (k.indexOf('tgw') === 0 || k.indexOf('time') === 0) return true;
  if (surf.y > 9.0 && surf.y < 9.6) return true;
  return false;
}

export function createWalker({ camera, domElement, controls, getSurface, onModeChange, spawn, scene, avatar }) {
  const state = {
    mode: 'orbit',
    x: spawn ? spawn.x : 0, z: spawn ? spawn.z : 20, footY: 13.8,
    yaw: spawn ? spawn.yaw : 0, pitch: -0.03,
    camMode: '3rd',                 // v6.0: 걷기 진입 기본 = 3인칭 추적 카메라
    rider: null,                    // null | 'bike' | 'boat'
    riderCfg: null,
    surface: 'terrain', moving: false, running: false, bob: 0, phase: 0, speedNow: 0,
    savedFov: camera.fov,
    cam3rd: { backM: 4.8, upM: 2.3, distM: 5.32, clamped: false, k: 1 },
    bobY: 0,
    jumpY: 0, vy: 0, grounded: true, jumpCount: 0, landT: 0, landSquash: 0,   // v6.1: 점프(체공)·착지 스쿼시
  };
  const keys = Object.create(null);
  const joy = { active: false, id: null, x: 0, y: 0 };
  let drag = null;

  // ── v6.0 플레이어 아바타 (발바닥 로컬 y = 0.00 · 접지 그림자 포함) ─────────────
  const av = avatar || createPlayerAvatar({});
  if (scene && !av.group.parent) scene.add(av.group);
  av.group.visible = false;

  // ── 가상 조이스틱 DOM ──────────────────────────────────────────────────────
  const joyRoot = document.createElement('div');
  joyRoot.id = 'sy-joystick';
  joyRoot.setAttribute('aria-label', '이동 조이스틱');
  joyRoot.innerHTML = '<div class="sy-joy-base"><div class="sy-joy-knob"></div></div>';
  document.body.appendChild(joyRoot);
  const joyKnob = joyRoot.querySelector('.sy-joy-knob');
  const joyBase = joyRoot.querySelector('.sy-joy-base');
  const JOY_R = 46;
  function setJoyFromEvent(ev) {
    const r = joyBase.getBoundingClientRect();
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    let dx = (ev.clientX - cx) / (r.width / 2), dy = (ev.clientY - cy) / (r.height / 2);
    const len = Math.hypot(dx, dy);
    if (len > 1) { dx /= len; dy /= len; }
    joy.x = dx; joy.y = dy;
    joyKnob.style.transform = `translate(${(dx * JOY_R).toFixed(1)}px, ${(dy * JOY_R).toFixed(1)}px)`;
  }
  function joyEnd(ev) {
    if (joy.id !== ev.pointerId) return;
    joy.active = false; joy.id = null; joy.x = 0; joy.y = 0;
    joyKnob.style.transform = 'translate(0px, 0px)';
  }
  joyBase.addEventListener('pointerdown', (ev) => {
    if (state.mode !== 'walk') return;
    ev.preventDefault(); ev.stopPropagation();
    joy.active = true; joy.id = ev.pointerId;
    try { joyBase.setPointerCapture(ev.pointerId); } catch (e) { /* noop */ }
    setJoyFromEvent(ev);
  });
  joyBase.addEventListener('pointermove', (ev) => { if (joy.active && joy.id === ev.pointerId) { ev.preventDefault(); setJoyFromEvent(ev); } });
  joyBase.addEventListener('pointerup', joyEnd);
  joyBase.addEventListener('pointercancel', joyEnd);

  // ── v6.1 점프 — Space 키 · 모바일 ⬆ 버튼 (걷기 지상에서만 · 자전거/오리배 탑승 중 불가) ────────
  function tryJump() {
    if (state.mode !== 'walk') return false;
    if (state.rider) return false;
    if (!state.grounded) return false;
    state.vy = JUMP_V; state.grounded = false; state.jumpCount++;
    state.landT = 0; state.landSquash = 0;
    return true;
  }
  const jumpBtn = document.createElement('button');
  jumpBtn.type = 'button';
  jumpBtn.id = 'sy-jump-btn';
  jumpBtn.className = 'sy-jump-btn';
  jumpBtn.setAttribute('aria-label', '점프');
  jumpBtn.textContent = '⬆';
  document.body.appendChild(jumpBtn);
  jumpBtn.addEventListener('pointerdown', (ev) => { ev.preventDefault(); ev.stopPropagation(); tryJump(); });
  jumpBtn.addEventListener('click', (ev) => { ev.preventDefault(); ev.stopPropagation(); });

  // ── 키보드 ────────────────────────────────────────────────────────────────
  function onKeyDown(e) {
    if (state.mode !== 'walk') return;
    const tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    keys[e.code] = true;
    if (e.code === 'Space' && !e.repeat) tryJump();
    if (e.code === 'ArrowUp' || e.code === 'ArrowDown' || e.code === 'ArrowLeft' || e.code === 'ArrowRight' || e.code === 'Space') e.preventDefault();
  }
  function onKeyUp(e) { keys[e.code] = false; }
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  // ── 드래그 시점 회전 (마우스·터치 공용) ──────────────────────────────────────
  function onPointerDown(ev) {
    if (state.mode !== 'walk' || ev.target !== domElement) return;
    drag = { id: ev.pointerId, x: ev.clientX, y: ev.clientY };
    try { domElement.setPointerCapture(ev.pointerId); } catch (e) { /* noop */ }
  }
  function onPointerMove(ev) {
    if (!drag || drag.id !== ev.pointerId || state.mode !== 'walk') return;
    const dx = ev.clientX - drag.x, dy = ev.clientY - drag.y;
    drag.x = ev.clientX; drag.y = ev.clientY;
    const sens = ev.pointerType === 'touch' ? 0.0042 : 0.0030;
    state.yaw += dx * sens;
    state.pitch = Math.max(-1.12, Math.min(1.12, state.pitch - dy * sens * 0.88));
    applyCamera();
  }
  function onPointerUp(ev) { if (drag && drag.id === ev.pointerId) drag = null; }
  domElement.addEventListener('pointerdown', onPointerDown);
  domElement.addEventListener('pointermove', onPointerMove);
  domElement.addEventListener('pointerup', onPointerUp);
  domElement.addEventListener('pointercancel', onPointerUp);

  function setBodyClass() {
    document.body.classList.toggle('sy-walk', state.mode === 'walk');
    document.body.classList.toggle('sy-3rd', state.mode === 'walk' && state.camMode === '3rd');
  }

  // ── 지하 격벽 관통 검사: 플레이어(u,v) → 카메라(u,v) 선분이 고체 벽 박스를 지나는가 ─────
  function wallPierce(fromX, fromZ, fromY, toX, toZ, toY) {
    const uvA = tgUV(fromX, fromZ), uvB = tgUV(toX, toZ);
    const N = 10;
    for (let i = 1; i <= N; i++) {
      const f = i / N;
      const u = uvA[0] + (uvB[0] - uvA[0]) * f, v = uvA[1] + (uvB[1] - uvA[1]) * f;
      const y = fromY + (toY - fromY) * f;
      for (let w = 0; w < TGW_WALLS.length; w++) {
        const W = TGW_WALLS[w];
        if (y < W[4] || y > W[5]) continue;
        if (W[0] === 'v') {
          if (Math.abs(u - W[1]) < 0.26 && v >= W[2] && v <= W[3]) return (i - 0.5) / N;
        } else {
          if (Math.abs(v - W[1]) < 0.26 && u >= W[2] && u <= W[3]) return (i - 0.5) / N;
        }
      }
    }
    return -1;
  }

  // ── v6.1 건물 풋프린트 관통 검사: 플레이어 → 카메라 선분이 회전 사각 프리즘을 지나는가 ──────────
  function boxPierce(fromX, fromZ, fromY, toX, toZ, toY) {
    const N = 10;
    for (let b = 0; b < CAM_BOXES.length; b++) {
      const B = CAM_BOXES[b];
      if (fromY > B.y1 + 1.5 && toY > B.y1 + 1.5) continue;
      if (fromY < B.y0 - 1.5 && toY < B.y0 - 1.5) continue;
      const dx0 = fromX - B.cx, dz0 = fromZ - B.cz;
      for (let i = 1; i <= N; i++) {
        const f = i / N;
        const x = fromX + (toX - fromX) * f, z = fromZ + (toZ - fromZ) * f, y = fromY + (toY - fromY) * f;
        if (y < B.y0 || y > B.y1) continue;
        const dx = x - B.cx, dz = z - B.cz;
        const u = dx * B.c - dz * B.s, v = dx * B.s + dz * B.c;
        if (Math.abs(u) <= B.hu + 0.28 && Math.abs(v) <= B.hv + 0.28) {
          return { f: (i - 0.5) / N, box: B.id };
        }
      }
    }
    return null;
  }

  // ── 3인칭 카메라 배치 (지형·옹벽·격벽·건물 풋프린트 보정) ─────────────────────
  const _look = new THREE.Vector3();
  function placeThirdPerson() {
    const boat = state.rider === 'boat';
    const tx = state.x, tz = state.z;
    const ty = state.footY + 1.35 + (boat ? 0.12 : 0);
    const fx = Math.sin(state.yaw), fz = -Math.cos(state.yaw);
    const baseBack = 4.8, baseUp = 2.3 - 1.35;              // 기본: 등 뒤 4.8 m · 발바닥 위 2.3 m
    const baseR = Math.hypot(baseBack, baseUp);             // 5.32
    const baseEl = Math.atan2(baseUp, baseBack);            // 0.1955 rad
    let el = baseEl - (state.pitch + 0.03) * 0.9;
    if (el < -0.32) el = -0.32; else if (el > 1.12) el = 1.12;
    const horiz = baseR * Math.cos(el), vert = baseR * Math.sin(el);
    const factors = [1, 0.86, 0.72, 0.58, 0.46, 0.34, 0.24, 0.15];
    state.cam3rd.box = null;
    let chosen = null;
    for (let i = 0; i < factors.length; i++) {
      const kf = factors[i];
      const cx = tx - fx * horiz * kf, cz = tz - fz * horiz * kf;
      let cy = ty + vert * kf;
      let ok = true;
      if (!boat) {
        const s = getSurface(cx, cz, null);
        if (s) {
          if (s.y - state.footY > 1.35) ok = false;                       // 카메라 뒤가 더 높은 지면/옹벽 → 막힘
          else cy = Math.max(cy, s.y + 0.42);                              // 같은 높이면 지면 위로 올린다
        } else {
          cy = Math.max(cy, state.footY + 0.6);                            // 물/허공 위(선유교 등) — 최소 높이만 보장
        }
        if (ok && state.footY < 13.2) {
          const hit = wallPierce(tx, tz, ty, cx, cz, cy);
          if (hit > 0 && kf > hit) ok = false;                             // 지하 격벽을 뚫으면 더 가까이 당긴다
        }
        if (ok) {
          const bh = boxPierce(tx, tz, ty, cx, cz, cy);
          if (bh && kf > bh.f) { ok = false; state.cam3rd.box = bh.box; }     // 건물 벽을 뚫으면 더 가까이 당긴다
        }
      }
      if (ok) { chosen = { x: cx, y: cy, z: cz, k: kf }; break; }
    }
    if (!chosen) {
      const kf = factors[factors.length - 1];
      const cx = tx - fx * horiz * kf, cz = tz - fz * horiz * kf;
      chosen = { x: cx, y: Math.max(ty + vert * kf, state.footY + 0.35), z: cz, k: kf };
    }
    camera.position.set(chosen.x, chosen.y, chosen.z);
    _look.set(tx, ty, tz);
    camera.lookAt(_look);
    state.cam3rd = {
      backM: +(horiz * chosen.k).toFixed(3), upM: +(chosen.y - state.footY).toFixed(3),
      distM: +(Math.hypot(horiz * chosen.k, chosen.y - ty)).toFixed(3), clamped: chosen.k < 0.999, k: chosen.k,
      box: chosen.k < 0.999 ? (state.cam3rd.box || null) : null,
    };
  }

  function applyCamera() {
    const eyeY = state.footY + WALK_LIMITS.eyeHeight;
    if (state.camMode === '1st') {
      camera.position.set(state.x, eyeY + state.bobY + state.jumpY, state.z);
      camera.rotation.set(state.pitch, -state.yaw, 0, 'YXZ');
      state.cam3rd = { backM: 0, upM: 0, distM: 0, clamped: false, k: 0 };
    } else {
      placeThirdPerson();
    }
    avatarPlace();
  }

  function avatarPlace() {
    if (state.mode !== 'walk') return;
    const boat = state.rider === 'boat';
    const yVis = state.footY + (boat ? BOAT_SIT_OFFSET : 0) + state.jumpY;
    let ax = state.x, az = state.z;
    if (boat) { ax += -Math.sin(state.yaw) * 0.20; az += Math.cos(state.yaw) * 0.20; }   // 오리배 — 좌석 쪽으로 살짝 뒤에 앉는다
    av.group.position.set(ax, yVis, az);
    av.group.rotation.y = -state.yaw;
  }

  function enter(opts) {
    const o = opts || {};
    if (state.mode === 'walk') return state.mode;
    state.savedFov = camera.fov;
    let x = o.x != null ? o.x : camera.position.x;
    let z = o.z != null ? o.z : camera.position.z;
    let surf = getSurface(x, z, null);
    if (!surf) {
      // 카메라가 수역/구조물 밖이면 기준점(기본 걷기 시작점)으로
      x = spawn.x; z = spawn.z; surf = getSurface(x, z, null);
    }
    if (!surf) return state.mode;
    state.x = x; state.z = z; state.footY = surf.y; state.surface = surf.surface;
    if (o.yaw != null) state.yaw = o.yaw;
    else {
      // 현재 카메라가 보는 수평 방향 유지
      camera.getWorldDirection(_fwd);
      state.yaw = Math.atan2(_fwd.x, -_fwd.z);
    }
    state.pitch = o.pitch != null ? o.pitch : -0.03;
    state.jumpY = 0; state.vy = 0; state.grounded = true; state.landT = 0; state.landSquash = 0;
    state.mode = 'walk';
    controls.enabled = false;
    camera.fov = o.fov != null ? o.fov : 64;
    camera.updateProjectionMatrix();
    av.group.visible = state.camMode === '3rd';
    applyCamera();
    setBodyClass();
    if (onModeChange) onModeChange('walk');
    return state.mode;
  }

  function exit() {
    if (state.mode !== 'walk') return state.mode;
    state.mode = 'orbit';
    state.bob = 0; state.bobY = 0; state.rider = null; state.riderCfg = null; state.moving = false; state.speedNow = 0;
    state.jumpY = 0; state.vy = 0; state.grounded = true; state.landT = 0; state.landSquash = 0;
    drag = null;
    av.group.visible = false;
    camera.fov = state.savedFov || 40;
    camera.rotation.set(0, 0, 0, 'XYZ');
    camera.updateProjectionMatrix();
    controls.enabled = true;
    const fx = Math.sin(state.yaw), fz = -Math.cos(state.yaw);
    controls.target.set(state.x + fx * 16, state.footY + 1.4, state.z + fz * 16);
    controls.update();
    setBodyClass();
    if (onModeChange) onModeChange('orbit');
    return state.mode;
  }
  function toggle() { return state.mode === 'walk' ? exit() : enter(); }
  function setMode(m) { return m === 'walk' ? enter() : exit(); }

  function setCamMode(m) {
    state.camMode = m === '1st' ? '1st' : '3rd';
    if (state.mode === 'walk') {
      av.group.visible = state.camMode === '3rd';
      applyCamera();
      setBodyClass();
    }
    return state.camMode;
  }
  function toggleCamMode() { return setCamMode(state.camMode === '3rd' ? '1st' : '3rd'); }

  function teleport(x, z, yawDeg, fromY) {
    const surf = getSurface(x, z, fromY != null ? fromY : null);
    if (!surf) return false;
    state.x = x; state.z = z; state.footY = surf.y; state.surface = surf.surface;
    state.jumpY = 0; state.vy = 0; state.grounded = true; state.landT = 0; state.landSquash = 0;
    if (yawDeg != null) state.yaw = (yawDeg * Math.PI) / 180;
    if (state.mode === 'walk') applyCamera();
    return true;
  }

  // 오리배 — 물 위 좌표로 직접 이동(수면 y 0.15)
  function placeOnWater(x, z, yawDeg, y) {
    state.x = x; state.z = z; state.footY = y != null ? y : 0.15;
    if (yawDeg != null) state.yaw = (yawDeg * Math.PI) / 180;
    if (state.mode === 'walk') applyCamera();
    return true;
  }

  function setRider(kind, cfg) {
    if (!kind) {
      state.rider = null; state.riderCfg = null;
      return state.rider;
    }
    state.rider = kind;
    state.riderCfg = cfg || null;
    if (kind === 'boat') {
      if (cfg && cfg.y != null) state.footY = cfg.y;
      state.surface = 'hanRiver';
    }
    return state.rider;
  }

  function tryStep(nx, nz) {
    const surf = getSurface(nx, nz, state.footY);
    if (!surf) return false;
    if (state.rider === 'bike' && isUndergroundBikeBlocked(surf)) return false;   // 자전거: 지상 산책로 전용
    state.x = nx; state.z = nz; state.footY = surf.y; state.surface = surf.surface;
    return true;
  }

  function tryFloat(nx, nz) {
    const cfg = state.riderCfg;
    if (!cfg) return false;
    if (cfg.waterAt && !cfg.waterAt(nx, nz)) return false;
    if (cfg.boundsAt && !cfg.boundsAt(nx, nz)) return false;
    state.x = nx; state.z = nz; state.footY = cfg.y != null ? cfg.y : 0.15; state.surface = 'hanRiver';
    return true;
  }

  function update(dt, t) {
    if (state.mode !== 'walk') return;
    let f = 0, r = 0, running = false;
    if (keys.KeyW || keys.ArrowUp) f += 1;
    if (keys.KeyS || keys.ArrowDown) f -= 1;
    if (keys.KeyD || keys.ArrowRight) r += 1;
    if (keys.KeyA || keys.ArrowLeft) r -= 1;
    if (keys.ShiftLeft || keys.ShiftRight) running = true;
    if (joy.active) {
      // 조이스틱: 위(−y) = 전진, 오른쪽(+x) = 우측 평행이동
      f += -joy.y; r += joy.x;
      const mag = Math.hypot(joy.x, joy.y);
      if (mag > 0.94) running = true;
    }
    const mag = Math.hypot(f, r);
    if (mag > 1) { f /= mag; r /= mag; }
    const isBoat = state.rider === 'boat';
    const isBike = state.rider === 'bike';
    const speed = isBoat ? ((state.riderCfg && state.riderCfg.speed) || 3.4) : (isBike ? 11.0 : (running ? 6.6 : 3.6));
    state.moving = mag > 0.04;
    state.running = running;
    const startX = state.x, startZ = state.z;
    if (state.moving) {
      const fx = Math.sin(state.yaw), fz = -Math.cos(state.yaw);     // 전방
      const rx = Math.cos(state.yaw), rz = Math.sin(state.yaw);      // 우측
      let dx = (fx * f + rx * r) * speed * dt;
      let dz = (fz * f + rz * r) * speed * dt;
      const dist = Math.hypot(dx, dz);
      const steps = Math.max(1, Math.ceil(dist / 0.2));
      const sx = dx / steps, sz = dz / steps;
      for (let i = 0; i < steps; i++) {
        if (isBoat) {
          if (tryFloat(state.x + sx, state.z + sz)) continue;
          if (Math.abs(sx) > 1e-5 && tryFloat(state.x + sx, state.z)) { /* slid x */ }
          else if (Math.abs(sz) > 1e-5 && tryFloat(state.x, state.z + sz)) { /* slid z */ }
          else break;
        } else {
          if (tryStep(state.x + sx, state.z + sz)) continue;
          // 벽·난간에 막히면 축 방향 슬라이드
          if (Math.abs(sx) > 1e-5 && tryStep(state.x + sx, state.z)) { /* slid x */ }
          else if (Math.abs(sz) > 1e-5 && tryStep(state.x, state.z + sz)) { /* slid z */ }
          else break;
        }
      }
      if (isBoat) state.phase += dt * 3.2;
      else if (isBike) state.phase += dt * 8.5;
      else state.phase += dt * (running ? 12.5 : 8.5);
    } else {
      state.bob += dt * 2.0;
    }
    if (state.moving || isBoat) state.bob += dt * (isBike ? 11.0 : (running ? 12.5 : 8.5));
    state.speedNow = Math.hypot(state.x - startX, state.z - startZ) / Math.max(1e-4, dt);

    // v6.1 점프 — 수직 속도 적분 · 착지 순간 스쿼시
    if (!state.grounded) {
      state.vy -= JUMP_GRAVITY * dt;
      state.jumpY += state.vy * dt;
      if (state.jumpY <= 0) {
        state.jumpY = 0; state.vy = 0; state.grounded = true; state.landT = LAND_SQUASH_T;
      }
    } else if (state.landT > 0) {
      state.landT = Math.max(0, state.landT - dt);
    }
    state.landSquash = state.landT > 0 ? Math.max(0, Math.min(1, state.landT / LAND_SQUASH_T)) : 0;

    // 1인칭 카메라 보빙 (3인칭은 카메라 고정 추적)
    if (!isBoat && !isBike) {
      const bobAmp = state.moving ? 0.035 : 0.006;
      state.bobY = Math.sin(state.bob) * bobAmp;
    } else state.bobY = 0;

    // 아바타 자세 갱신 — 체공 중에는 jump 자세(가벼운 다리 텀블) · 착지 스쿼시 전달
    let pose = 'idle';
    if (isBoat) pose = 'boat';
    else if (isBike) pose = 'bike';
    else if (!state.grounded) pose = 'jump';
    else if (state.moving) pose = running ? 'run' : 'walk';
    av.update(dt, t, { pose, phase: state.phase, pedal: state.phase, jumpY: state.jumpY, landSquash: state.landSquash });
    applyCamera();
  }

  function targetPos() {
    // environment.update(camera, target) 용 — 카메라 시선 방향 30 m 앞 지점
    camera.getWorldDirection(_camDir);
    return new THREE.Vector3(camera.position.x + _camDir.x * 30, camera.position.y + _camDir.y * 30, camera.position.z + _camDir.z * 30);
  }

  function snapshot() {
    const boatOff = state.rider === 'boat' ? BOAT_SIT_OFFSET : 0;
    const avSnap = av ? av.snapshot() : null;
    const avRootY = av ? av.group.position.y : state.footY;
    return {
      mode: state.mode, x: +state.x.toFixed(2), z: +state.z.toFixed(2), y: +state.footY.toFixed(3),
      eyeY: +(state.footY + WALK_LIMITS.eyeHeight).toFixed(3), yaw: +state.yaw.toFixed(3), pitch: +state.pitch.toFixed(3),
      surface: state.surface, moving: state.moving, running: state.running, speedNow: +state.speedNow.toFixed(2),
      camMode: state.camMode, rider: state.rider,
      avatar: avSnap, avatarRootY: +avRootY.toFixed(4), avatarGroundError: +(Math.abs((avRootY - boatOff - state.jumpY) - state.footY)).toFixed(4),
      jump: { y: +state.jumpY.toFixed(3), vy: +state.vy.toFixed(2), grounded: state.grounded, count: state.jumpCount, landSquash: +state.landSquash.toFixed(2), peak: JUMP_V * JUMP_V / (2 * JUMP_GRAVITY) },
      camColliders: { walls: TGW_WALLS.length, boxes: CAM_BOXES.length, boxIds: CAM_BOXES.map((b) => b.id) },
      cam3rd: Object.assign({}, state.cam3rd), camY: +camera.position.y.toFixed(3),
      joystick: { active: joy.active, x: +joy.x.toFixed(2), y: +joy.y.toFixed(2) },
      keys: Object.keys(keys).filter((k) => keys[k]),
      camera: [+camera.position.x.toFixed(2), +camera.position.y.toFixed(2), +camera.position.z.toFixed(2)],
      fov: camera.fov,
    };
  }

  setBodyClass();
  return {
    enter, exit, toggle, setMode, teleport, update, snapshot, targetPos,
    setCamMode, toggleCamMode, placeOnWater, setRider, tryJump, jumpBtn,
    isWalking() { return state.mode === 'walk'; },
    get camMode() { return state.camMode; },
    get rider() { return state.rider; },
    get speedNow() { return state.speedNow; },
    get avatar() { return av; },
    get position() { return { x: state.x, z: state.z, y: state.footY, yaw: state.yaw, pitch: state.pitch, surface: state.surface, rider: state.rider, camMode: state.camMode }; },
    setJoystick(x, y) { joy.active = true; joy.x = x; joy.y = y; joyKnob.style.transform = `translate(${(x * JOY_R).toFixed(1)}px, ${(y * JOY_R).toFixed(1)}px)`; },
    releaseJoystick() { joy.active = false; joy.x = 0; joy.y = 0; joyKnob.style.transform = 'translate(0px, 0px)'; },
    key(code, down) { keys[code] = !!down; },
    look(dx, dy) { state.yaw += dx; state.pitch = Math.max(-1.12, Math.min(1.12, state.pitch - dy)); if (state.mode === 'walk') applyCamera(); },
  };
}
