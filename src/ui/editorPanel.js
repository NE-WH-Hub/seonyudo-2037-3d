// 선유도 v2 — 🛠️ 건물 편집 패널 (건물 위치·회전 실시간 조정)
// · 대상: 선유도 주요 건물 12곳 — 이야기관 · 녹색기둥의 정원 · 선유정 · 관리사무소 · 시간의 정원 · 수질정화원
//   · 유리 온실 1·2 · 수도양화검문소 · 조류관찰대 · 카페테리아 나루 · 화장실
// · 다리 편집 탭(아치 북 스프링 · 전망대 계단 · 전망대 길/경사로)은 제거했다 — 그 기본값은 anchors.js 에 구워져
//   있고, 편집 오버라이드 없이 항상 그 값 그대로 빌드된다 (verify_stage2 단언 불변).
// · 각 건물 루트 그룹(makeRoot: position=(center x, 0, center z), rotation.y=rot)의 기준값을 userData 에서 읽어
//   Δx·Δz·Δy·yaw 오프셋만 더한다. 모든 오프셋이 0 이면 기존 좌표·회전과 100% 동일(부동소수점까지 같은 값).
// · localStorage 자동 저장/복원 키: seonyudo2037.buildings.overrides.v2 (?resetEdit=1 이면 초기화)
//   v3.8.2 — 기본값에 사용자 편집 6곳이 구워졌으므로 키를 v2 로 승격. 로드 시 구버전 v1(같은 오프셋이
//   한 번 더 적용되어 이중 이동되는 것 방지)과 다리 편집 키(seonyudo2037.editor.overrides.v2 / v1)는 삭제·무시한다.
// · ☰ 메뉴 HUD 와 상호 배타(onOpenChange) · 건물 선택 시 카메라 650ms 포커스 · 청록 반투명 강조 링 표시

import * as THREE from 'three';

export const EDITOR_STORAGE_KEY = 'seonyudo2037.buildings.overrides.v2';
export const LEGACY_EDITOR_STORAGE_KEYS = ['seonyudo2037.buildings.overrides.v1', 'seonyudo2037.editor.overrides.v2', 'seonyudo2037.editor.overrides.v1'];

export const BUILDING_FIELDS = [
  { key: 'dx', label: 'Δx (동+)', min: -40, max: 40, step: 0.5, def: 0, unit: 'm', digits: 1 },
  { key: 'dz', label: 'Δz (남+)', min: -40, max: 40, step: 0.5, def: 0, unit: 'm', digits: 1 },
  { key: 'dy', label: 'Δy (높이)', min: -5, max: 5, step: 0.1, def: 0, unit: 'm', digits: 1 },
  { key: 'yawDeg', label: '회전 yaw°', min: -180, max: 180, step: 1, def: 0, unit: '°', digits: 0 },
];

// root = buildBuildings(…) 가 만든 루트 그룹 name (makeRoot 이름 규약)
export const BUILDING_TARGETS = [
  { id: 'storyHall', label: '이야기관', root: 'building-storyHall' },
  { id: 'greenPillarGarden', label: '녹색기둥의 정원', root: 'building-greenPillarGarden' },
  { id: 'seonyujeong', label: '선유정', root: 'building-seonyujeong' },
  { id: 'managementOffice', label: '관리사무소', root: 'building-managementOffice' },
  { id: 'timeGarden', label: '시간의 정원', root: 'building-timeGarden' },
  { id: 'waterPurification', label: '수질정화원', root: 'building-waterPurification' },
  { id: 'greenhouse_0', label: '유리 온실 1', root: 'building-greenhouse-0' },
  { id: 'greenhouse_1', label: '유리 온실 2', root: 'building-greenhouse-1' },
  { id: 'checkpoint', label: '수도양화검문소', root: 'building-checkpoint' },
  { id: 'birdHide', label: '조류관찰대', root: 'building-birdHide' },
  { id: 'cafeteria', label: '카페테리아 나루', root: 'building-cafeteria' },
  { id: 'restroom', label: '화장실', root: 'building-restroom' },
];

function targetOf(id) {
  for (const t of BUILDING_TARGETS) if (t.id === id) return t;
  return null;
}

function fieldOf(key) {
  for (const f of BUILDING_FIELDS) if (f.key === key) return f;
  return null;
}

function zeroOffsets() {
  const out = {};
  for (const f of BUILDING_FIELDS) out[f.key] = f.def;
  return out;
}

function fmtField(f, v) {
  const d = f.digits != null ? f.digits : 1;
  let s;
  if (Math.abs(v) < 1e-9) s = (0).toFixed(d);
  else if (v < 0) s = '−' + Math.abs(v).toFixed(d);
  else s = '+' + v.toFixed(d);
  if (!f.unit) return s;
  return f.unit === '°' ? s + '°' : s + ' ' + f.unit;
}

const DEG = Math.PI / 180;

export function createEditorPanel(opts) {
  const toggleRoot = opts.toggleRoot;
  const cardRoot = opts.cardRoot;
  const scene = opts.scene || null;
  const getBuildingsRoot = opts.getBuildingsRoot || (() => null);
  const groundAt = opts.groundAt || null;
  const flyTo = opts.flyTo || null;
  const onOpenChange = opts.onOpenChange || null;

  const state = {
    building: BUILDING_TARGETS[0].id,
    offsets: {},
  };
  for (const t of BUILDING_TARGETS) state.offsets[t.id] = zeroOffsets();

  // ── 구버전(다리 편집) 저장값 제거 — 새 건물 편집 키와 충돌하지 않도록 삭제·무시 ──
  try {
    for (const k of LEGACY_EDITOR_STORAGE_KEYS) window.localStorage.removeItem(k);
  } catch (e) { /* 무시 */ }

  // ── localStorage 복원 (?resetEdit=1 이면 삭제) ─────────────────────────────
  let resetParam = false;
  try { resetParam = new URLSearchParams(window.location.search).get('resetEdit') === '1'; } catch (e) { resetParam = false; }
  if (resetParam) {
    try { window.localStorage.removeItem(EDITOR_STORAGE_KEY); } catch (e) { /* 무시 */ }
  } else {
    loadStored();
  }
  function loadStored() {
    let raw = null;
    try { raw = window.localStorage.getItem(EDITOR_STORAGE_KEY); } catch (e) { raw = null; }
    if (!raw) return false;
    let d = null;
    try { d = JSON.parse(raw); } catch (e) { return false; }
    if (!d || typeof d !== 'object' || !d.buildings || typeof d.buildings !== 'object') return false;
    let any = false;
    for (const t of BUILDING_TARGETS) {
      const src = d.buildings[t.id];
      if (!src || typeof src !== 'object') continue;
      for (const f of BUILDING_FIELDS) {
        const v = src[f.key];
        if (typeof v === 'number' && Number.isFinite(v)) {
          const clamped = Math.max(f.min, Math.min(f.max, v));
          state.offsets[t.id][f.key] = clamped;
          if (Math.abs(clamped) > 1e-9) any = true;
        }
      }
    }
    return any;
  }

  // ── DOM ─────────────────────────────────────────────────────────────────
  let btn = null;
  if (toggleRoot) {
    btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'hud-toggle editor-toggle';
    btn.dataset.role = 'editor-toggle';
    btn.setAttribute('aria-expanded', 'false');
    btn.setAttribute('aria-controls', 'editor-card');
    btn.textContent = '🛠️ 편집';
    btn.addEventListener('click', () => setOpen(!open));
    toggleRoot.appendChild(btn);
  }

  const card = document.createElement('section');
  card.className = 'editor-card';
  card.id = 'editor-card';
  card.hidden = true;
  card.setAttribute('aria-label', '선유도 v2 건물 편집 패널');
  const optHtml = BUILDING_TARGETS.map((t) => '<option value="' + t.id + '">' + t.label + '</option>').join('');
  const chipHtml = BUILDING_TARGETS.map((t) => '<button type="button" class="editor-chip" data-bid="' + t.id + '">' + t.label + '</button>').join('');
  card.innerHTML =
    '<header class="editor-head">' +
      '<div class="hud-headrow">' +
        '<div class="hud-title">🛠️ 건물 편집 <span>위치 · 회전 실시간 조정</span></div>' +
        '<button type="button" class="hud-close" data-role="editor-close" aria-label="편집 닫기">✕</button>' +
      '</div>' +
    '</header>' +
    '<div class="editor-bpick">' +
      '<label class="ed-label" for="editor-building-select">건물 선택</label>' +
      '<select class="editor-bsel" id="editor-building-select" data-role="building-select" aria-label="편집할 건물 선택">' + optHtml + '</select>' +
      '<div class="editor-chips" data-role="building-chips" role="group" aria-label="건물 목록">' + chipHtml + '</div>' +
    '</div>' +
    '<div class="editor-rows" data-role="rows"></div>' +
    '<div class="editor-readout" data-role="readout"></div>' +
    '<div class="editor-actions">' +
      '<button type="button" data-role="reset-building">↺ 이 건물 원래대로</button>' +
      '<button type="button" data-role="reset-all">전체 초기화</button>' +
      '<button type="button" class="primary" data-role="copy-json">📋 설정 복사(JSON)</button>' +
    '</div>' +
    '<textarea class="editor-json" data-role="json" readonly hidden aria-label="건물 편집 설정 JSON"></textarea>' +
    '<div class="editor-toast" data-role="toast" hidden></div>';
  if (cardRoot) cardRoot.appendChild(card);

  const rowsEl = card.querySelector('[data-role="rows"]');
  const readoutEl = card.querySelector('[data-role="readout"]');
  const jsonEl = card.querySelector('[data-role="json"]');
  const toastEl = card.querySelector('[data-role="toast"]');
  const selEl = card.querySelector('[data-role="building-select"]');
  const chipEls = Array.prototype.slice.call(card.querySelectorAll('.editor-chip'));
  const closeBtn = card.querySelector('[data-role="editor-close"]');
  const resetBuildingBtn = card.querySelector('[data-role="reset-building"]');
  const resetAllBtn = card.querySelector('[data-role="reset-all"]');
  const copyBtn = card.querySelector('[data-role="copy-json"]');

  selEl.addEventListener('change', () => selectBuilding(selEl.value));
  for (const c of chipEls) c.addEventListener('click', () => selectBuilding(c.dataset.bid));
  closeBtn.addEventListener('click', () => setOpen(false));
  resetBuildingBtn.addEventListener('click', () => resetBuilding(state.building));
  resetAllBtn.addEventListener('click', () => resetAll());
  copyBtn.addEventListener('click', copyJson);

  // ── 반투명 강조 링 (편집 패널 열렸을 때만, 선택 건물만 — 청록 바닥 링) ─────
  const hlRoot = new THREE.Group();
  hlRoot.name = 'editor-highlight';
  hlRoot.visible = false;
  if (scene) scene.add(hlRoot);
  const HL_GEOM = new THREE.TorusGeometry(1, 0.011, 8, 72);
  const hlMat = new THREE.MeshBasicMaterial({
    color: 0x22d3ee, transparent: true, opacity: 0.62,
    depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
  });
  const ringH = new THREE.Mesh(HL_GEOM, hlMat);
  ringH.rotation.x = -Math.PI / 2;
  ringH.renderOrder = 998;
  ringH.frustumCulled = false;
  hlRoot.add(ringH);

  // ── 건물 루트 그룹 조회·적용 ─────────────────────────────────────────────────
  function findRoot(id) {
    const t = targetOf(id);
    const grp = getBuildingsRoot ? getBuildingsRoot() : null;
    if (!t || !grp) return null;
    return grp.getObjectByName(t.root) || null;
  }
  function baseOf(obj) {
    const u = obj.userData || {};
    if (u.center && Array.isArray(u.center)) return { cx: u.center[0], cz: u.center[1], rot: u.rot || 0 };
    // userData.center 가 없는 경우 — 현재 트랜스폼을 기준값으로 고정
    u.center = [obj.position.x, obj.position.z];
    u.rot = obj.rotation.y || 0;
    return { cx: u.center[0], cz: u.center[1], rot: u.rot };
  }
  // 오프셋 적용 — 모두 0 이면 makeRoot 원래 값 그대로 (부동소수점 동일)
  function applyBuilding(id) {
    const obj = findRoot(id);
    if (!obj) return false;
    const base = baseOf(obj);
    const o = state.offsets[id];
    const zero = Math.abs(o.dx) < 1e-9 && Math.abs(o.dz) < 1e-9 && Math.abs(o.dy) < 1e-9 && Math.abs(o.yawDeg) < 1e-9;
    if (zero) {
      obj.position.set(base.cx, 0, base.cz);
      obj.rotation.y = base.rot;
    } else {
      obj.position.set(base.cx + o.dx, o.dy, base.cz + o.dz);
      obj.rotation.y = base.rot + o.yawDeg * DEG;
    }
    return true;
  }
  function applyAll() {
    for (const t of BUILDING_TARGETS) applyBuilding(t.id);
  }

  // ── 상태 helpers ─────────────────────────────────────────────────────────
  let open = false;

  function isModified(id) {
    const o = state.offsets[id];
    for (const f of BUILDING_FIELDS) if (Math.abs(o[f.key] - f.def) > 1e-9) return true;
    return false;
  }
  function hasAnyOverride() {
    for (const t of BUILDING_TARGETS) if (isModified(t.id)) return true;
    return false;
  }
  function changedBuildings() {
    const out = {};
    for (const t of BUILDING_TARGETS) {
      if (!isModified(t.id)) continue;
      const o = state.offsets[t.id];
      out[t.id] = { label: t.label, dx: o.dx, dz: o.dz, dy: o.dy, yawDeg: o.yawDeg };
    }
    return out;
  }
  function getOverrides() {
    if (!hasAnyOverride()) return null;
    return changedBuildings();
  }
  function buildExport() {
    return {
      version: 1,
      tool: 'seonyudo-2037-3d building editor',
      buildings: changedBuildings(),
    };
  }
  function save() {
    try {
      if (hasAnyOverride()) window.localStorage.setItem(EDITOR_STORAGE_KEY, JSON.stringify(buildExport()));
      else window.localStorage.removeItem(EDITOR_STORAGE_KEY);
    } catch (e) { /* 저장소 차단 시 무시 */ }
  }

  // ── 값 변경 ─────────────────────────────────────────────────────────────────
  function setField(id, key, raw) {
    const f = fieldOf(key);
    if (!f || !targetOf(id)) return null;
    let v = Number(raw);
    if (!Number.isFinite(v)) return null;
    v = Math.max(f.min, Math.min(f.max, v));
    if (f.digits === 0) v = Math.round(v);
    else v = Math.round(v * 10000) / 10000;
    state.offsets[id][key] = v;
    applyBuilding(id);
    syncFieldsUi(id);
    syncChipUi();
    updateReadout();
    refreshHighlight();
    save();
    return v;
  }
  function nudgeField(id, f, dir) {
    const cur = state.offsets[id][f.key];
    const next = Math.round((cur + dir * f.step) / f.step) * f.step;
    setField(id, f.key, next);
  }
  function clearJsonBox() {
    if (!jsonEl.hidden) { jsonEl.hidden = true; jsonEl.value = ''; }
  }
  function resetBuilding(id) {
    if (!targetOf(id)) return;
    state.offsets[id] = zeroOffsets();
    applyBuilding(id);
    renderRows();
    syncChipUi();
    updateReadout();
    refreshHighlight();
    clearJsonBox();
    save();
  }
  function resetAll() {
    for (const t of BUILDING_TARGETS) state.offsets[t.id] = zeroOffsets();
    applyAll();
    renderRows();
    syncChipUi();
    updateReadout();
    refreshHighlight();
    clearJsonBox();
    save();
  }

  // ── 렌더 ─────────────────────────────────────────────────────────────────
  function renderRows() {
    const id = state.building;
    rowsEl.innerHTML = '';
    for (const f of BUILDING_FIELDS) {
      const row = document.createElement('div');
      row.className = 'ed-row';
      row.dataset.field = f.key;

      const head = document.createElement('div');
      head.className = 'ed-head';
      const lab = document.createElement('span');
      lab.className = 'ed-label';
      lab.textContent = f.label;
      const val = document.createElement('span');
      val.className = 'ed-val';
      val.textContent = fmtField(f, state.offsets[id][f.key]);
      head.appendChild(lab);
      head.appendChild(val);

      const ctrl = document.createElement('div');
      ctrl.className = 'ed-ctrl';
      const minus = document.createElement('button');
      minus.type = 'button';
      minus.className = 'ed-step';
      minus.dataset.step = '-1';
      minus.textContent = '−';
      minus.setAttribute('aria-label', f.label + ' 줄이기');
      const range = document.createElement('input');
      range.type = 'range';
      range.className = 'ed-range';
      range.dataset.key = f.key;
      range.min = String(f.min);
      range.max = String(f.max);
      range.step = String(f.step);
      range.value = String(state.offsets[id][f.key]);
      range.setAttribute('aria-label', f.label);
      const plus = document.createElement('button');
      plus.type = 'button';
      plus.className = 'ed-step';
      plus.dataset.step = '1';
      plus.textContent = '+';
      plus.setAttribute('aria-label', f.label + ' 늘리기');

      range.addEventListener('input', () => setField(id, f.key, parseFloat(range.value)));
      minus.addEventListener('click', () => nudgeField(id, f, -1));
      plus.addEventListener('click', () => nudgeField(id, f, 1));

      ctrl.appendChild(minus);
      ctrl.appendChild(range);
      ctrl.appendChild(plus);
      row.appendChild(head);
      row.appendChild(ctrl);
      rowsEl.appendChild(row);
    }
  }

  function syncFieldsUi(id) {
    if (id !== state.building) return;
    const rows = rowsEl.querySelectorAll('.ed-row');
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const key = row.dataset.field;
      const f = fieldOf(key);
      if (!f) continue;
      const val = row.querySelector('.ed-val');
      const range = row.querySelector('.ed-range');
      const v = state.offsets[id][key];
      if (val) val.textContent = fmtField(f, v);
      if (range && document.activeElement !== range) range.value = String(v);
    }
  }

  function syncChipUi() {
    selEl.value = state.building;
    for (const c of chipEls) {
      const on = c.dataset.bid === state.building;
      c.classList.toggle('active', on);
      c.setAttribute('aria-pressed', on ? 'true' : 'false');
      c.classList.toggle('modified', isModified(c.dataset.bid));
    }
  }

  function updateReadout() {
    const t = targetOf(state.building);
    const o = state.offsets[state.building];
    const obj = findRoot(state.building);
    let text = t.label;
    if (obj) {
      const base = baseOf(obj);
      text = t.label + ' · 기본 (' + base.cx.toFixed(1) + ', ' + base.cz.toFixed(1) + ') · ' + (base.rot / DEG).toFixed(1) + '°' +
        ' → 현재 (' + (base.cx + o.dx).toFixed(1) + ', ' + (base.cz + o.dz).toFixed(1) + ') · ' + ((base.rot + o.yawDeg * DEG) / DEG).toFixed(1) + '°' +
        ' · Δy ' + fmtField(fieldOf('dy'), o.dy);
    } else {
      text += ' · 건물 로딩 중…';
    }
    if (isModified(state.building)) text += ' · ● 수정됨';
    readoutEl.textContent = text;
  }

  // ── 강조 링 ─────────────────────────────────────────────────────────────────
  const _box = new THREE.Box3();
  const _c = new THREE.Vector3();
  const _s = new THREE.Vector3();
  function measure(obj) {
    _box.setFromObject(obj);
    _box.getCenter(_c);
    _box.getSize(_s);
    const gy = groundAt ? groundAt(_c.x, _c.z) : _box.min.y;
    return { cx: _c.x, cy: _c.y, cz: _c.z, minY: _box.min.y, maxY: _box.max.y, sx: _s.x, sy: _s.y, sz: _s.z, gy };
  }
  function refreshHighlight() {
    if (!open) { hlRoot.visible = false; return; }
    const obj = findRoot(state.building);
    if (!obj) { hlRoot.visible = false; return; }
    const m = measure(obj);
    const r = Math.max(4.5, Math.max(m.sx, m.sz) * 0.5 + 1.6);
    ringH.position.set(m.cx, m.gy + 0.35, m.cz);
    ringH.scale.set(r, r, r);
    hlRoot.visible = true;
  }
  function update(camera) {
    // 바닥 링은 카메라와 무관하게 고정 — update 훅은 호환용으로 유지한다.
    if (!open || !hlRoot.visible || !camera) return;
  }

  // ── 카메라 포커스 (건물 선택 시 — 650ms 부드럽게) ───────────────────────────
  function focusView(id) {
    if (!flyTo) return;
    const obj = findRoot(id || state.building);
    if (!obj) return;
    const m = measure(obj);
    const r = Math.max(4.5, Math.max(m.sx, m.sz) * 0.5 + 1.6);
    const dist = Math.max(26, r * 2.4 + 8);
    const target = [m.cx, m.gy + Math.max(2.0, m.sy * 0.28), m.cz];
    flyTo({
      position: [m.cx + dist * 0.72, target[1] + dist * 0.60, m.cz + dist * 0.72],
      target, fov: 40, dur: 650,
    });
  }

  function selectBuilding(id, doFocus) {
    if (!targetOf(id)) return;
    state.building = id;
    renderRows();
    syncChipUi();
    updateReadout();
    refreshHighlight();
    if (doFocus !== false) focusView(id);
  }

  // ── 열기/닫기 ─────────────────────────────────────────────────────────────
  function setOpen(v) {
    const next = !!v;
    if (open === next) { if (next) refreshHighlight(); return; }
    open = next;
    card.hidden = !open;
    if (btn) btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    document.body.classList.toggle('editor-open', open);
    if (open) {
      if (onOpenChange) onOpenChange(true);
      applyAll();
      renderRows();
      syncChipUi();
      updateReadout();
      refreshHighlight();
      focusView(state.building);
    } else {
      refreshHighlight();
      if (onOpenChange) onOpenChange(false);
    }
  }

  // ── 복사 / 토스트 ─────────────────────────────────────────────────────────
  let toastTimer = 0;
  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.hidden = false;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toastEl.hidden = true; toastTimer = 0; }, 3200);
  }
  function legacyCopy() {
    let ok = false;
    try { jsonEl.focus(); jsonEl.select(); ok = document.execCommand('copy'); } catch (e) { ok = false; }
    return ok;
  }
  function copyJson() {
    const text = JSON.stringify(buildExport(), null, 2);
    jsonEl.value = text;
    jsonEl.hidden = false;
    const done = () => showToast('✓ 설정 JSON 복사됨 — 채팅에 붙여넣어 주세요');
    const fail = () => showToast('클립보드 차단됨 — 아래 JSON을 길게 눌러 복사해 주세요');
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done, () => { if (legacyCopy()) done(); else fail(); });
        return;
      }
    } catch (e) { /* fallthrough */ }
    if (legacyCopy()) done(); else fail();
  }

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && open) setOpen(false);
  });

  // ── 초기화 ────────────────────────────────────────────────────────────────
  renderRows();
  syncChipUi();
  updateReadout();

  function refresh() {
    applyAll();
    renderRows();
    syncChipUi();
    updateReadout();
    refreshHighlight();
  }

  const api = {
    setOpen,
    isOpen: () => open,
    selectBuilding,
    listTargets: () => BUILDING_TARGETS.map((t) => ({ id: t.id, label: t.label, root: t.root })),
    getState: () => ({ building: state.building, offsets: JSON.parse(JSON.stringify(state.offsets)) }),
    getBuildingOffsets: getOverrides,
    getOverrides,
    setField: (id, key, v) => setField(id, key, v),
    nudgeField: (id, key, dir) => { const f = fieldOf(key); if (f) nudgeField(id, f, dir); },
    resetBuilding,
    resetAll,
    applyAll,
    exportJSON: buildExport,
    focus: (id) => focusView(id || state.building),
    update,
    refresh,
    storageKey: EDITOR_STORAGE_KEY,
    fields: BUILDING_FIELDS,
  };
  window.__SY_EDITOR = api;
  return api;
}
