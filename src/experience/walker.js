// 선유도 v2 — 4단계: 1인칭 직접 걷기 컨트롤러 (데스크톱 키보드·마우스 / 모바일 조이스틱·드래그)
//  · 데스크톱: W A S D · 화살표 이동 · 마우스(또는 터치) 드래그 시점 회전 · Shift 뛰기
//  · 모바일: 좌하단 반투명 가상 조이스틱(이동) + 화면 우측 드래그(시점 회전)
//  · 높이: walkSurface.getWalkSurface(x, z, footY) — 지형·산책로·선유교·전망대 계단·시간의 정원 반지하/계단/육교·확장 정원 계단/바닥/보드워크
//  · 오를 수 없는 단차(+0.55 m 초과)·떨어질 수 없는 낙차(−1.5 m 초과)는 벽/난간으로 보고 이동을 막는다(한강·수조 추락 방지).

import * as THREE from 'three';
import { WALK_LIMITS } from './walkSurface.js';

const _fwd = new THREE.Vector3();

export function createWalker({ camera, domElement, controls, getSurface, onModeChange, spawn }) {
  const state = {
    mode: 'orbit',
    x: spawn ? spawn.x : 0, z: spawn ? spawn.z : 20, footY: 13.8,
    yaw: spawn ? spawn.yaw : 0, pitch: -0.04,
    surface: 'terrain', moving: false, bob: 0,
    savedFov: camera.fov,
  };
  const keys = Object.create(null);
  const joy = { active: false, id: null, x: 0, y: 0 };
  let drag = null;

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

  // ── 키보드 ────────────────────────────────────────────────────────────────
  function onKeyDown(e) {
    if (state.mode !== 'walk') return;
    const tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    keys[e.code] = true;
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
  }
  function onPointerUp(ev) { if (drag && drag.id === ev.pointerId) drag = null; }
  domElement.addEventListener('pointerdown', onPointerDown);
  domElement.addEventListener('pointermove', onPointerMove);
  domElement.addEventListener('pointerup', onPointerUp);
  domElement.addEventListener('pointercancel', onPointerUp);

  function setBodyClass() {
    document.body.classList.toggle('sy-walk', state.mode === 'walk');
  }
  function applyCamera() {
    camera.position.set(state.x, state.footY + WALK_LIMITS.eyeHeight + state.bob, state.z);
    camera.rotation.set(state.pitch, -state.yaw, 0, 'YXZ');
  }

  function enter(opts) {
    const o = opts || {};
    if (state.mode === 'walk') return state.mode;
    state.savedFov = camera.fov;
    let x = o.x != null ? o.x : camera.position.x;
    let z = o.z != null ? o.z : camera.position.z;
    let surf = getSurface(x, z, null);
    if (!surf) {
      // 카메라가 수역/구조물 밖이면 기준점(확장 정원 입구)으로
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
    state.mode = 'walk';
    controls.enabled = false;
    camera.fov = o.fov != null ? o.fov : 64;
    camera.updateProjectionMatrix();
    applyCamera();
    setBodyClass();
    if (onModeChange) onModeChange('walk');
    return state.mode;
  }

  function exit() {
    if (state.mode !== 'walk') return state.mode;
    state.mode = 'orbit';
    state.bob = 0;
    drag = null;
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

  function teleport(x, z, yawDeg, fromY) {
    const surf = getSurface(x, z, fromY != null ? fromY : null);
    if (!surf) return false;
    state.x = x; state.z = z; state.footY = surf.y; state.surface = surf.surface;
    if (yawDeg != null) state.yaw = (yawDeg * Math.PI) / 180;
    if (state.mode === 'walk') applyCamera();
    return true;
  }

  function tryStep(nx, nz) {
    const surf = getSurface(nx, nz, state.footY);
    if (!surf) return false;
    state.x = nx; state.z = nz; state.footY = surf.y; state.surface = surf.surface;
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
    const speed = running ? 6.6 : 3.6;
    state.moving = mag > 0.04;
    if (state.moving) {
      const fx = Math.sin(state.yaw), fz = -Math.cos(state.yaw);     // 전방
      const rx = Math.cos(state.yaw), rz = Math.sin(state.yaw);      // 우측
      let dx = (fx * f + rx * r) * speed * dt;
      let dz = (fz * f + rz * r) * speed * dt;
      const dist = Math.hypot(dx, dz);
      const steps = Math.max(1, Math.ceil(dist / 0.2));
      const sx = dx / steps, sz = dz / steps;
      for (let i = 0; i < steps; i++) {
        if (tryStep(state.x + sx, state.z + sz)) continue;
        // 벽·난간에 막히면 축 방향 슬라이드
        if (Math.abs(sx) > 1e-5 && tryStep(state.x + sx, state.z)) { /* slid x */ }
        else if (Math.abs(sz) > 1e-5 && tryStep(state.x, state.z + sz)) { /* slid z */ }
        else break;
      }
      state.bob += dt * (running ? 12.5 : 8.5);
    } else {
      state.bob += dt * 2.0;
    }
    const bobAmp = state.moving ? 0.035 : 0.006;
    state.bob = state.bob; // phase
    applyCamera();
    camera.position.y += Math.sin(state.bob) * bobAmp;
  }

  function targetPos() {
    // environment.update(camera, target) 용 — 걷기 중에는 시선 방향 30 m 앞 지점
    const fx = Math.sin(state.yaw) * Math.cos(state.pitch), fz = -Math.cos(state.yaw) * Math.cos(state.pitch);
    return new THREE.Vector3(camera.position.x + fx * 30, camera.position.y + Math.sin(state.pitch) * 30, camera.position.z + fz * 30);
  }

  function snapshot() {
    return {
      mode: state.mode, x: +state.x.toFixed(2), z: +state.z.toFixed(2), y: +state.footY.toFixed(3),
      eyeY: +(state.footY + WALK_LIMITS.eyeHeight).toFixed(3), yaw: +state.yaw.toFixed(3), pitch: +state.pitch.toFixed(3),
      surface: state.surface, moving: state.moving, joystick: { active: joy.active, x: +joy.x.toFixed(2), y: +joy.y.toFixed(2) },
      keys: Object.keys(keys).filter((k) => keys[k]),
      camera: [+camera.position.x.toFixed(2), +camera.position.y.toFixed(2), +camera.position.z.toFixed(2)],
      fov: camera.fov,
    };
  }

  setBodyClass();
  return {
    enter, exit, toggle, setMode, teleport, update, snapshot, targetPos,
    isWalking() { return state.mode === 'walk'; },
    get position() { return { x: state.x, z: state.z, y: state.footY, yaw: state.yaw, pitch: state.pitch, surface: state.surface }; },
    setJoystick(x, y) { joy.active = true; joy.x = x; joy.y = y; joyKnob.style.transform = `translate(${(x * JOY_R).toFixed(1)}px, ${(y * JOY_R).toFixed(1)}px)`; },
    releaseJoystick() { joy.active = false; joy.x = 0; joy.y = 0; joyKnob.style.transform = 'translate(0px, 0px)'; },
    key(code, down) { keys[code] = !!down; },
    look(dx, dy) { state.yaw += dx; state.pitch = Math.max(-1.12, Math.min(1.12, state.pitch - dy)); if (state.mode === 'walk') applyCamera(); },
  };
}
