// 선유도 v2 — 5단계(2037 미래형 확장) 오케스트레이터
//  · 시대 모드(2027 현재 ↔ 2037 미래 · 기본 2037): 미래 외부 요소(스카이라인·드론·UAM·홀로그램)를 통째로 켜고 끈다.
//  · 실내 입장 4곳(카페테리아 나루 · 이야기관 · 선유도 컨서버토리 · 수도양화검문소): 전용 포켓 룸 + 자체 시점·이동(드래그 시점 · WASD) + 원래 보던 자리로 정확히 복귀.
//  · 근접 시 하단 간편 버튼(🚪 실내 입장 / 🚪 나가기) · 해시(#era=2027|2037 · #interior=cafe|story|conservatory|checkpoint).

import * as THREE from 'three';
import { buildSkyline2037 } from './skyline2037.js';
import { buildFutureTraffic, HOLOGRAMS } from './futureTraffic.js';
import { buildInteriorRooms, INTERIORS } from './interiors.js';

export { HOLOGRAMS, INTERIORS };

export function createFutureWorld(opts) {
  const { scene, camera, renderer, M, controls, walker, minimap, getExpMode, setExpMode, toggleMinimap } = opts;

  // ── 외부 미래 요소(시대 토글 대상) ──────────────────────────────────────────
  const exterior = new THREE.Group(); exterior.name = 'future-exterior-2037';
  const skyline = buildSkyline2037();
  const traffic = buildFutureTraffic(scene, camera, M);
  exterior.add(skyline.group, traffic.group);
  scene.add(exterior);

  // ── 실내 4곳 ────────────────────────────────────────────────────────────────
  const interiorB = buildInteriorRooms(M);
  scene.add(interiorB.group);
  const rooms = interiorB.rooms;

  let era = '2037';
  let active = null;
  function setEra(e) {
    era = e === '2027' ? '2027' : '2037';
    exterior.visible = era === '2037' && !active;
    return era;
  }
  setEra('2037');

  // 실내에 들어가면 외부 세계(섬·한강·건물·조경)를 잠시 내려 실내 룸만 깨끗하게 그린다(원경 실루엣 혼입 방지 + 드로우콜 절감).
  const _worldHidden = new Map();
  function setWorldHidden(hide) {
    for (const c of scene.children) {
      if (c === interiorB.group) continue;
      if (c.isLight) continue;
      if (c.name === 'stage3-sky-dome') continue;
      if (c === exterior) continue;
      if (hide) {
        if (!_worldHidden.has(c)) _worldHidden.set(c, c.visible);
        c.visible = false;
      } else if (_worldHidden.has(c)) {
        c.visible = _worldHidden.get(c);
      }
    }
    if (!hide) _worldHidden.clear();
  }

  // ── 실내 상태 ────────────────────────────────────────────────────────────────
  let saved = null;
  let savedMinimap = null;
  let yaw = 0, pitch = 0;
  let bobT = 0, bobAmp = 0;
  const keys = {};
  let dragging = false, lastPX = 0, lastPY = 0, dragMoved = 0;
  const EYE = 1.65;
  const _fwd = new THREE.Vector3(), _right = new THREE.Vector3(), _tmp = new THREE.Vector3();

  // 하단 간편 버튼 (근접 시 등장)
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.id = 'sy-interior-btn';
  btn.className = 'sy-interior-btn';
  btn.hidden = true;
  document.body.appendChild(btn);
  let btnMode = null, btnId = null;
  btn.addEventListener('click', (ev) => {
    ev.preventDefault(); ev.stopPropagation();
    if (active) exitInterior(); else if (btnId) enterInterior(btnId);
  });

  function nearestInterior() {
    if (!walker || getExpMode() !== 'walk') return null;
    const p = walker.position;
    let best = null, bd = Infinity;
    for (const s of INTERIORS) {
      const d = Math.hypot(p.x - s.entrance.x, p.z - s.entrance.z);
      if (d <= s.entrance.r && d < bd) { bd = d; best = s; }
    }
    return best;
  }
  function refreshButton() {
    if (document.body.classList.contains('clean-view')) { btn.hidden = true; return; }
    if (active) {
      if (btnMode !== 'exit') { btnMode = 'exit'; btn.textContent = '🚪 나가기 · ' + rooms[active].spec.label; btn.classList.add('is-exit'); btn.dataset.action = 'exit'; }
      btn.hidden = false; btnId = null; return;
    }
    const near = nearestInterior();
    if (near) {
      if (btnMode !== 'enter' || btnId !== near.id) { btnMode = 'enter'; btnId = near.id; btn.textContent = '🚪 실내 입장 · ' + near.label; btn.classList.remove('is-exit'); btn.dataset.action = 'enter'; btn.dataset.interior = near.id; }
      btn.hidden = false;
    } else { btn.hidden = true; btnMode = null; btnId = null; }
  }

  function applyLook() {
    camera.rotation.set(pitch, yaw, 0, 'YXZ');
  }
  function collide(room, lx, lz) {
    const r = 0.34;
    const b = room.bounds;
    lx = Math.max(b.x0, Math.min(b.x1, lx));
    lz = Math.max(b.z0, Math.min(b.z1, lz));
    for (const c of room.colliders || []) {
      if (c.type === 'rect') {
        const x0 = c.x0 - r, x1 = c.x1 + r, z0 = c.z0 - r, z1 = c.z1 + r;
        if (lx > x0 && lx < x1 && lz > z0 && lz < z1) {
          const dl = lx - x0, dr = x1 - lx, dt = lz - z0, db = z1 - lz;
          const m = Math.min(dl, dr, dt, db);
          if (m === dl) lx = x0; else if (m === dr) lx = x1; else if (m === dt) lz = z0; else lz = z1;
        }
      } else if (c.type === 'circle') {
        const dx = lx - c.x, dz = lz - c.z, d = Math.hypot(dx, dz), rr = c.r + r;
        if (d < rr && d > 1e-5) { lx = c.x + dx / d * rr; lz = c.z + dz / d * rr; }
      }
    }
    return [lx, lz];
  }

  function enterInterior(id) {
    const room = rooms[id];
    if (!room) return false;
    if (active === id) return true;
    if (active) exitInterior(true);
    const wasWalk = getExpMode() === 'walk';
    const walkSnap = (wasWalk && walker) ? walker.snapshot() : null;
    if (wasWalk) setExpMode('orbit');          // 걷기 해제(카메라·키 상태 정리) 후 조망 카메라를 보관
    saved = {
      mode: wasWalk ? 'walk' : 'orbit',
      walk: walkSnap,
      camPos: camera.position.clone(), camQuat: camera.quaternion.clone(), camFov: camera.fov,
      target: controls.target.clone(),
    };
    savedMinimap = minimap && minimap.snapshot ? minimap.snapshot().visible : null;
    controls.enabled = false;
    active = id;
    exterior.visible = false;            // 실내에서는 외부 미래 요소(스카이라인·드론·UAM)를 잠시 내려 그린다
    setWorldHidden(true);
    interiorB.group.visible = true;
    for (const k of Object.keys(rooms)) rooms[k].group.visible = (k === id);
    const a = room.anchorWorld;
    camera.fov = 68; camera.updateProjectionMatrix();
    camera.position.set(a.pos[0], a.pos[1], a.pos[2]);
    yaw = (a.yaw || 0) * Math.PI / 180; pitch = a.pitch || 0;
    applyLook();
    bobT = 0; bobAmp = 0;
    document.body.classList.add('sy-interior');
    if (minimap) minimap.setVisible(false);
    refreshButton();
    if (opts.onInteriorChange) opts.onInteriorChange(id);
    return true;
  }

  function exitInterior(silent) {
    if (!active) return false;
    const id = active;
    active = null;
    for (const k of Object.keys(rooms)) rooms[k].group.visible = false;
    interiorB.group.visible = false;
    setWorldHidden(false);
    exterior.visible = era === '2037';
    document.body.classList.remove('sy-interior');
    if (minimap && savedMinimap != null) toggleMinimap(savedMinimap);
    if (saved) {
      camera.fov = saved.camFov; camera.updateProjectionMatrix();
      if (saved.mode === 'walk' && saved.walk && walker) {
        setExpMode('walk');
        walker.teleport(saved.walk.x, saved.walk.z, saved.walk.yaw * 180 / Math.PI, saved.walk.y);
        controls.enabled = false;
      } else {
        controls.enabled = true;
        camera.position.copy(saved.camPos); camera.quaternion.copy(saved.camQuat);
        controls.target.copy(saved.target);
        controls.update();
      }
      saved = null;
    }
    btn.hidden = true; btnMode = null;
    refreshButton();
    if (opts.onInteriorChange) opts.onInteriorChange(silent ? null : id, true);
    return true;
  }

  function exitToPlace(id) {
    // HUD 빠른 이동 등으로 실외로 나갈 때 — 실내였다면 조용히 닫는다
    if (active) exitInterior(true);
    return true;
  }

  // ── 입력 (실내 활성 중에만 반응) ─────────────────────────────────────────────
  const dom = renderer.domElement;
  window.addEventListener('keydown', (e) => {
    if (!active) return;
    keys[e.code] = true;
    if (e.code === 'Escape') { exitInterior(); }
    if (e.code === 'KeyW' || e.code === 'KeyA' || e.code === 'KeyS' || e.code === 'KeyD' || e.code.startsWith('Arrow')) { if (e.preventDefault) e.preventDefault(); }
  });
  window.addEventListener('keyup', (e) => { keys[e.code] = false; });
  window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
  dom.addEventListener('pointerdown', (e) => {
    if (!active) return;
    dragging = true; dragMoved = 0; lastPX = e.clientX; lastPY = e.clientY;
  });
  window.addEventListener('pointermove', (e) => {
    if (!active || !dragging) return;
    const dx = e.clientX - lastPX, dy = e.clientY - lastPY;
    lastPX = e.clientX; lastPY = e.clientY;
    dragMoved += Math.abs(dx) + Math.abs(dy);
    yaw -= dx * 0.0032;
    pitch = Math.max(-1.05, Math.min(1.05, pitch - dy * 0.0028));
    applyLook();
  });
  window.addEventListener('pointerup', () => { dragging = false; });
  dom.addEventListener('wheel', (e) => {
    if (!active) return;
    e.preventDefault();
    camera.fov = Math.max(42, Math.min(80, camera.fov + Math.sign(e.deltaY) * 3));
    camera.updateProjectionMatrix();
  }, { passive: false });

  // ── 프레임 갱신 ─────────────────────────────────────────────────────────────
  let nightCur = 0;
  function updateInterior(dt, t) {
    const room = rooms[active];
    if (!room) return;
    const pocket = room.pocket;
    let f = 0, s = 0;
    if (keys.KeyW || keys.ArrowUp) f += 1;
    if (keys.KeyS || keys.ArrowDown) f -= 1;
    if (keys.KeyD || keys.ArrowRight) s += 1;
    if (keys.KeyA || keys.ArrowLeft) s -= 1;
    let lx = camera.position.x - pocket[0], lz = camera.position.z - pocket[2];
    let moved = false;
    if (f || s) {
      const len = Math.hypot(f, s);
      const sy = Math.sin(yaw), cy = Math.cos(yaw);
      const vx = (-sy * f + cy * s) / len, vz = (-cy * f - sy * s) / len;
      const sp = (keys.ShiftLeft || keys.ShiftRight ? 5.0 : 3.1) * dt;
      const res = collide(room, lx + vx * sp, lz + vz * sp);
      lx = res[0]; lz = res[1]; moved = true;
    }
    bobAmp += ((moved ? 1 : 0) - bobAmp) * Math.min(1, dt * 8);
    if (moved) bobT += dt * 8.2;
    const bob = Math.sin(bobT) * 0.028 * bobAmp;
    camera.position.set(pocket[0] + lx, pocket[1] + EYE + bob, pocket[2] + lz);
    applyLook();
    room.update(t, dt);
  }

  function update(t, dt, night) {
    nightCur = night;
    if (era === '2037' && exterior.visible) {
      skyline.update(t, night);
      traffic.update(t, dt, night);
    }
    if (active) updateInterior(dt, t);
    refreshButton();
  }
  // era=2027 에서도 복귀 시를 대비해 초기 상태 한 번 반영
  skyline.update(0, 0); traffic.update(0, 0.016, 0);

  function snapshot() {
    return {
      era, exteriorVisible: exterior.visible,
      skyline: skyline.snapshot(),
      traffic: traffic.snapshot(),
      holograms: HOLOGRAMS.map((h) => ({ id: h.id, label: h.label, x: h.x, z: h.z, y: h.y })),
      interiors: INTERIORS.map((s) => ({ id: s.id, label: s.label, entrance: s.entrance })),
      activeInterior: active,
      interiorCamera: active ? { pos: camera.position.toArray().map((v) => +v.toFixed(2)), yaw: +(yaw * 180 / Math.PI).toFixed(1), pitch: +pitch.toFixed(2), fov: camera.fov } : null,
      roomCount: Object.keys(rooms).length,
      night: +nightCur.toFixed(3),
      btnVisible: !btn.hidden, btnText: btn.hidden ? null : btn.textContent, btnAction: btn.hidden ? null : (btn.dataset.action || null),
    };
  }

  return {
    exterior, interiorsGroup: interiorB.group, skyline, traffic, rooms,
    setEra, era: () => era,
    enterInterior, exitInterior, exitToPlace,
    isInteriorActive: () => !!active,
    currentInterior: () => active,
    update, snapshot,
    refreshButton,
    button: btn,
  };
}
