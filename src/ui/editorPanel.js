// 선유도 v2 — 🛠️ 건물 + 원형공간 편집 패널 (위치·회전·크기 실시간 조정)
// · 대상 ① 선유도 주요 건물 11곳 — 이야기관 · 녹색기둥의 정원 · 선유정 · 관리사무소 · 시간의 정원 · 수질정화원
//   · 유리 온실 1(v3.9: 온실 2 삭제) · 수도양화검문소 · 조류관찰대 · 카페테리아 나루 · 화장실
// · 대상 ② 원형공간 4개 (v3.7.3b 신규) — 원형극장 · 환경놀이마당 · 환경교실 · 원형쉼터
//   각 원형공간 전용: Δx(−50~+50 m · 0.5) · Δz(−50~+50 m · 0.5) · Δy(−5~+5 m · 0.1) · 반경 r(3.0~25.0 m · 0.5)
//   반경 r 을 바꾸면 원판·테두리 링·외곽 원통 기단·원형극장 계단 2단·환경놀이마당 기둥 4개·환경교실 데크가
//   같은 비율(r / 기본 반지름)로 수평 스케일된다(circularSpace-0..3 자식 그룹 · v3.7.3b 부터 mergeStatic 제외).
//   항목 선택 시 카메라 자동 이동 + 현재 반경에 맞춘 청록 바닥 강조 링 표시.
// · 다리 편집 탭(아치 북 스프링 · 전망대 계단 · 전망대 길/경사로)은 제거했다 — 그 기본값은 anchors.js 에 구워져
//   있고, 편집 오버라이드 없이 항상 그 값 그대로 빌드된다 (verify_stage2 단언 불변).
// · 각 건물 루트 그룹(makeRoot: position=(center x, 0, center z), rotation.y=rot)의 기준값을 userData 에서 읽어
//   Δx·Δz·Δy·yaw 오프셋만 더한다. 모든 오프셋이 0 이면 기존 좌표·회전과 100% 동일(부동소수점까지 같은 값).
// · localStorage 자동 저장/복원 키:
//     건물    seonyudo2037.buildings.overrides.v2  (v3.8.2 기본값에 사용자 편집 6곳이 구워져 키를 v2 로 승격)
//     원형공간 seonyudo2037.circular.overrides.v2  (v3.7.4: 사용자 JSON 값 4개를 anchors.js 기본값에 구워 키를 v2 로 승격 —
//              초기화 시 구 v1 키(seonyudo2037.circular.overrides.v1)는 무조건 삭제해 이중 이동·축소 0)
//   로드 시 구버전 건물 v1·다리 편집 키는 삭제·무시한다.
// · ☰ 메뉴 HUD 와 상호 배타(onOpenChange) · 선택 시 카메라 650ms 포커스 · 청록 반투명 강조 링 표시
// · 📋 설정 복사(JSON) — { version, tool, buildings, circularSpaces } : 원형공간 4개의 dx·dz·dy·radius·center 포함

import * as THREE from 'three';

export const EDITOR_STORAGE_KEY = 'seonyudo2037.buildings.overrides.v2';
export const CIRCULAR_STORAGE_KEY = 'seonyudo2037.circular.overrides.v2';
export const LEGACY_EDITOR_STORAGE_KEYS = ['seonyudo2037.buildings.overrides.v1', 'seonyudo2037.editor.overrides.v2', 'seonyudo2037.editor.overrides.v1'];
// v3.7.4: 원형공간 키 v1 은 폐기 — 사용자 JSON 값이 기본값으로 구워졌으므로 남아 있으면 이중 적용된다 → 초기화 시 무조건 삭제
export const LEGACY_CIRCULAR_STORAGE_KEYS = ['seonyudo2037.circular.overrides.v1'];

export const BUILDING_FIELDS = [
  { key: 'dx', label: 'Δx (동+)', min: -40, max: 40, step: 0.5, def: 0, unit: 'm', digits: 1 },
  { key: 'dz', label: 'Δz (남+)', min: -40, max: 40, step: 0.5, def: 0, unit: 'm', digits: 1 },
  { key: 'dy', label: 'Δy (높이)', min: -5, max: 5, step: 0.1, def: 0, unit: 'm', digits: 1 },
  { key: 'yawDeg', label: '회전 yaw°', min: -180, max: 180, step: 1, def: 0, unit: '°', digits: 0 },
];

// 원형공간 4개 전용 필드 (v3.7.3b) — radius 의 기본값은 각 원의 기본 반지름(userData.baseRadius), def: null 표시
export const CIRCULAR_FIELDS = [
  { key: 'dx', label: 'Δx (동+)', min: -50, max: 50, step: 0.5, def: 0, unit: 'm', digits: 1 },
  { key: 'dz', label: 'Δz (남+)', min: -50, max: 50, step: 0.5, def: 0, unit: 'm', digits: 1 },
  { key: 'dy', label: 'Δy (높이)', min: -5, max: 5, step: 0.1, def: 0, unit: 'm', digits: 1 },
  { key: 'radius', label: '반경 r (크기)', min: 3.0, max: 25.0, step: 0.5, def: null, unit: 'm', digits: 1 },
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
  { id: 'checkpoint', label: '수도양화검문소', root: 'building-checkpoint' },
  { id: 'birdHide', label: '조류관찰대', root: 'building-birdHide' },
  { id: 'cafeteria', label: '카페테리아 나루', root: 'building-cafeteria' },
  { id: 'restroom', label: '화장실', root: 'building-restroom' },
];

// 원형공간 4개 — buildCircularSpaces() 가 만든 buildings-circularSpaces 그룹의 자식 circularSpace-0..3
export const CIRCULAR_TARGETS = [
  { id: 'circular_0', label: '원형극장', root: 'circularSpace-0', index: 0 },
  { id: 'circular_1', label: '환경놀이마당', root: 'circularSpace-1', index: 1 },
  { id: 'circular_2', label: '환경교실', root: 'circularSpace-2', index: 2 },
  { id: 'circular_3', label: '원형쉼터', root: 'circularSpace-3', index: 3 },
];
// userData 가 없을 때(방어) 쓰는 기본 반지름 — anchors.js 기본값(v3.7.4)과 동일
const CIRCULAR_FALLBACK_RADIUS = [12.5, 11.0, 9.0, 8.0];

function targetOf(id) {
  for (const t of BUILDING_TARGETS) if (t.id === id) return t;
  return null;
}
function circularTargetOf(id) {
  for (const t of CIRCULAR_TARGETS) if (t.id === id) return t;
  return null;
}

function fieldOf(key) {
  for (const f of BUILDING_FIELDS) if (f.key === key) return f;
  return null;
}
function circularFieldOf(key) {
  for (const f of CIRCULAR_FIELDS) if (f.key === key) return f;
  return null;
}

function zeroOffsets() {
  const out = {};
  for (const f of BUILDING_FIELDS) out[f.key] = f.def;
  return out;
}
function zeroCircular() {
  return { dx: 0, dz: 0, dy: 0, radius: null };
}

function fmtField(f, v) {
  const d = f.digits != null ? f.digits : 1;
  if (v == null || !Number.isFinite(v)) v = 0;
  let s;
  if (Math.abs(v) < 1e-9) s = (0).toFixed(d);
  else if (v < 0) s = '−' + Math.abs(v).toFixed(d);
  else s = '+' + v.toFixed(d);
  if (!f.unit) return s;
  return f.unit === '°' ? s + '°' : s + ' ' + f.unit;
}
function fmtValue(f, v) {
  // 반경 r 처럼 절대값을 그대로 보여주는 필드
  const d = f.digits != null ? f.digits : 1;
  const x = (v == null || !Number.isFinite(v)) ? 0 : v;
  return x.toFixed(d) + (f.unit && f.unit !== '°' ? ' ' + f.unit : (f.unit || ''));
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
    mode: 'building',            // 'building' | 'circular'
    building: BUILDING_TARGETS[0].id,
    circularId: CIRCULAR_TARGETS[0].id,
    offsets: {},
    circular: {},
  };
  for (const t of BUILDING_TARGETS) state.offsets[t.id] = zeroOffsets();
  for (const t of CIRCULAR_TARGETS) state.circular[t.id] = zeroCircular();

  // ── 구버전(다리 편집 · 원형공간 v1) 저장값 제거 — 새 건물·원형공간 편집 키와 충돌하지 않도록 삭제·무시 ──
  try {
    for (const k of LEGACY_EDITOR_STORAGE_KEYS) window.localStorage.removeItem(k);
    for (const k of LEGACY_CIRCULAR_STORAGE_KEYS) window.localStorage.removeItem(k);
  } catch (e) { /* 무시 */ }

  // ── localStorage 복원 (?resetEdit=1 이면 삭제) ─────────────────────────────
  let resetParam = false;
  try { resetParam = new URLSearchParams(window.location.search).get('resetEdit') === '1'; } catch (e) { resetParam = false; }
  if (resetParam) {
    try { window.localStorage.removeItem(EDITOR_STORAGE_KEY); window.localStorage.removeItem(CIRCULAR_STORAGE_KEY); } catch (e) { /* 무시 */ }
  } else {
    loadStored();
    loadCircularStored();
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
  function loadCircularStored() {
    let raw = null;
    try { raw = window.localStorage.getItem(CIRCULAR_STORAGE_KEY); } catch (e) { raw = null; }
    if (!raw) return false;
    let d = null;
    try { d = JSON.parse(raw); } catch (e) { return false; }
    if (!d || typeof d !== 'object') return false;
    // 저장 형식: { version:2, tool, circularSpaces: { circular_0: {dx,dz,dy,radius}, … } }
    const src = (d.circularSpaces && typeof d.circularSpaces === 'object') ? d.circularSpaces
      : (d.circular && typeof d.circular === 'object' ? d.circular : null);
    if (!src) return false;
    let any = false;
    for (const t of CIRCULAR_TARGETS) {
      const s = src[t.id] || src[t.root] || null;
      if (!s || typeof s !== 'object') continue;
      for (const f of CIRCULAR_FIELDS) {
        const v = s[f.key];
        if (typeof v !== 'number' || !Number.isFinite(v)) continue;
        if (f.key === 'radius') {
          const clamped = Math.max(f.min, Math.min(f.max, v));
          state.circular[t.id].radius = clamped;
          any = true;
        } else {
          const clamped = Math.max(f.min, Math.min(f.max, v));
          state.circular[t.id][f.key] = clamped;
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
  card.setAttribute('aria-label', '선유도 v2 건물·원형공간 편집 패널');
  const optHtml = BUILDING_TARGETS.map((t) => '<option value="' + t.id + '">' + t.label + '</option>').join('');
  const chipHtml = BUILDING_TARGETS.map((t) => '<button type="button" class="editor-chip" data-bid="' + t.id + '">' + t.label + '</button>').join('');
  const circOptHtml = CIRCULAR_TARGETS.map((t) => '<option value="' + t.id + '">' + t.label + '</option>').join('');
  const circChipHtml = CIRCULAR_TARGETS.map((t) => '<button type="button" class="editor-chip circ" data-cid="' + t.id + '">' + t.label + '</button>').join('');
  card.innerHTML =
    '<header class="editor-head">' +
      '<div class="hud-headrow">' +
        '<div class="hud-title">🛠️ 건물 · 원형공간 편집 <span>위치 · 크기 실시간 조정</span></div>' +
        '<button type="button" class="hud-close" data-role="editor-close" aria-label="편집 닫기">✕</button>' +
      '</div>' +
    '</header>' +
    '<div class="editor-bpick">' +
      '<label class="ed-label" for="editor-building-select">건물 선택</label>' +
      '<select class="editor-bsel" id="editor-building-select" data-role="building-select" aria-label="편집할 건물 선택">' + optHtml + '</select>' +
      '<div class="editor-chips" data-role="building-chips" role="group" aria-label="건물 목록">' + chipHtml + '</div>' +
    '</div>' +
    '<div class="editor-bpick editor-cpick">' +
      '<label class="ed-label" for="editor-circular-select">🏛️ 원형공간 4개 (이동 Δx·Δz·Δy · 반경 r)</label>' +
      '<select class="editor-bsel" id="editor-circular-select" data-role="circular-select" aria-label="편집할 원형공간 선택">' + circOptHtml + '</select>' +
      '<div class="editor-chips editor-chips-circ" data-role="circular-chips" role="group" aria-label="원형공간 목록">' + circChipHtml + '</div>' +
    '</div>' +
    '<div class="editor-rows" data-role="rows"></div>' +
    '<div class="editor-readout" data-role="readout"></div>' +
    '<div class="editor-actions">' +
      '<button type="button" data-role="reset-building">↺ 이 항목 원래대로</button>' +
      '<button type="button" data-role="reset-all">전체 초기화</button>' +
      '<button type="button" class="primary" data-role="copy-json">📋 설정 복사(JSON)</button>' +
    '</div>' +
    '<textarea class="editor-json" data-role="json" readonly hidden aria-label="건물·원형공간 편집 설정 JSON"></textarea>' +
    '<div class="editor-toast" data-role="toast" hidden></div>';
  if (cardRoot) cardRoot.appendChild(card);

  const rowsEl = card.querySelector('[data-role="rows"]');
  const readoutEl = card.querySelector('[data-role="readout"]');
  const jsonEl = card.querySelector('[data-role="json"]');
  const toastEl = card.querySelector('[data-role="toast"]');
  const selEl = card.querySelector('[data-role="building-select"]');
  const cselEl = card.querySelector('[data-role="circular-select"]');
  const chipEls = Array.prototype.slice.call(card.querySelectorAll('.editor-chip[data-bid]'));
  const cchipEls = Array.prototype.slice.call(card.querySelectorAll('.editor-chip[data-cid]'));
  const closeBtn = card.querySelector('[data-role="editor-close"]');
  const resetBuildingBtn = card.querySelector('[data-role="reset-building"]');
  const resetAllBtn = card.querySelector('[data-role="reset-all"]');
  const copyBtn = card.querySelector('[data-role="copy-json"]');

  selEl.addEventListener('change', () => selectBuilding(selEl.value));
  for (const c of chipEls) c.addEventListener('click', () => selectBuilding(c.dataset.bid));
  cselEl.addEventListener('change', () => selectCircular(cselEl.value));
  for (const c of cchipEls) c.addEventListener('click', () => selectCircular(c.dataset.cid));
  closeBtn.addEventListener('click', () => setOpen(false));
  resetBuildingBtn.addEventListener('click', () => resetActive());
  resetAllBtn.addEventListener('click', () => resetAll());
  copyBtn.addEventListener('click', copyJson);

  // ── 반투명 강조 링 (편집 패널 열렸을 때만, 선택 항목만 — 청록 바닥 링) ─────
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
    applyAllCircular();
  }

  // ── 원형공간 4개 조회·적용 (v3.7.3b) ────────────────────────────────────────
  //  circularSpace-i 자식 그룹: position=(center x, 0, center z), scale=(r/r0, 1, r/r0) → 반경만 수평 스케일(높이 유지).
  function findCircular(id) {
    const t = circularTargetOf(id);
    const grp = getBuildingsRoot ? getBuildingsRoot() : null;
    if (!t || !grp) return null;
    return grp.getObjectByName(t.root) || null;
  }
  function circularBase(id) {
    const t = circularTargetOf(id);
    const obj = findCircular(id);
    const u = (obj && obj.userData) ? obj.userData : {};
    const fb = CIRCULAR_FALLBACK_RADIUS[t ? t.index : 0];
    const cx = (u.baseCenter && u.baseCenter.length === 2) ? u.baseCenter[0] : (obj ? obj.position.x : 0);
    const cz = (u.baseCenter && u.baseCenter.length === 2) ? u.baseCenter[1] : (obj ? obj.position.z : 0);
    const r0 = (typeof u.baseRadius === 'number' && u.baseRadius > 0) ? u.baseRadius : fb;
    return { cx, cz, r0 };
  }
  function circularRadius(id) {
    const o = state.circular[id];
    const b = circularBase(id);
    return (o && o.radius != null) ? o.radius : b.r0;
  }
  function applyCircular(id) {
    const obj = findCircular(id);
    if (!obj) return false;
    const b = circularBase(id);
    const o = state.circular[id];
    const r = (o.radius != null) ? o.radius : b.r0;
    const s = r / b.r0;
    const zero = Math.abs(o.dx) < 1e-9 && Math.abs(o.dz) < 1e-9 && Math.abs(o.dy) < 1e-9 && Math.abs(s - 1) < 1e-9;
    if (zero) {
      obj.position.set(b.cx, 0, b.cz);
      obj.scale.set(1, 1, 1);
    } else {
      obj.position.set(b.cx + o.dx, o.dy, b.cz + o.dz);
      obj.scale.set(s, 1, s);
    }
    return true;
  }
  function applyAllCircular() {
    for (const t of CIRCULAR_TARGETS) applyCircular(t.id);
  }

  // ── 상태 helpers ─────────────────────────────────────────────────────────
  let open = false;

  function isModified(id) {
    const o = state.offsets[id];
    for (const f of BUILDING_FIELDS) if (Math.abs(o[f.key] - f.def) > 1e-9) return true;
    return false;
  }
  function isCircularModified(id) {
    const o = state.circular[id];
    if (!o) return false;
    for (const f of CIRCULAR_FIELDS) {
      if (f.key === 'radius') {
        if (o.radius != null && Math.abs(o.radius - circularBase(id).r0) > 1e-6) return true;
      } else if (Math.abs(o[f.key] - f.def) > 1e-9) return true;
    }
    return false;
  }
  function hasAnyOverride() {
    for (const t of BUILDING_TARGETS) if (isModified(t.id)) return true;
    for (const t of CIRCULAR_TARGETS) if (isCircularModified(t.id)) return true;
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
  // 원형공간 4개 현재 값 — 기본값 그대로인 항목도 모두 내보낸다(기본 좌표·반경 굽기용)
  function allCircular() {
    const out = {};
    for (const t of CIRCULAR_TARGETS) {
      const o = state.circular[t.id];
      const b = circularBase(t.id);
      out[t.id] = {
        name: t.label,
        dx: o.dx, dz: o.dz, dy: o.dy,
        radius: +circularRadius(t.id).toFixed(2),
        baseRadius: +b.r0.toFixed(2),
        scale: +(circularRadius(t.id) / b.r0).toFixed(4),
        baseCenter: [+b.cx.toFixed(2), +b.cz.toFixed(2)],
        center: [+(b.cx + o.dx).toFixed(2), +(b.cz + o.dz).toFixed(2)],
        modified: isCircularModified(t.id),
      };
    }
    return out;
  }
  function changedCircular() {
    const out = {};
    for (const t of CIRCULAR_TARGETS) {
      if (!isCircularModified(t.id)) continue;
      const o = state.circular[t.id];
      const b = circularBase(t.id);
      out[t.id] = {
        name: t.label,
        dx: o.dx, dz: o.dz, dy: o.dy,
        radius: +circularRadius(t.id).toFixed(2),
        baseRadius: +b.r0.toFixed(2),
        center: [+(b.cx + o.dx).toFixed(2), +(b.cz + o.dz).toFixed(2)],
      };
    }
    return out;
  }
  function getOverrides() {
    const b = changedBuildings();
    const c = changedCircular();
    if (!Object.keys(b).length && !Object.keys(c).length) return null;
    return { buildings: b, circularSpaces: c };
  }
  function buildExport() {
    return {
      version: 2,
      tool: 'seonyudo-2037-3d building editor',
      buildings: changedBuildings(),
      circularSpaces: allCircular(),
    };
  }
  function save() {
    try {
      if (Object.keys(changedBuildings()).length) window.localStorage.setItem(EDITOR_STORAGE_KEY, JSON.stringify({
        version: 1, tool: 'seonyudo-2037-3d building editor', buildings: changedBuildings(),
      }));
      else window.localStorage.removeItem(EDITOR_STORAGE_KEY);
    } catch (e) { /* 저장소 차단 시 무시 */ }
    try {
      const cc = changedCircular();
      if (Object.keys(cc).length) window.localStorage.setItem(CIRCULAR_STORAGE_KEY, JSON.stringify({
        version: 2, tool: 'seonyudo-2037-3d circular space editor', circularSpaces: cc,
      }));
      else window.localStorage.removeItem(CIRCULAR_STORAGE_KEY);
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
    if (state.mode === 'building' && state.building === id) { syncFieldsUi(id); }
    syncChipUi();
    updateReadout();
    refreshHighlight();
    save();
    return v;
  }
  function setCircularField(id, key, raw) {
    const f = circularFieldOf(key);
    if (!f || !circularTargetOf(id)) return null;
    let v = Number(raw);
    if (!Number.isFinite(v)) return null;
    v = Math.max(f.min, Math.min(f.max, v));
    v = Math.round(v * 10000) / 10000;
    if (key === 'radius') state.circular[id].radius = v;
    else state.circular[id][key] = v;
    applyCircular(id);
    if (state.mode === 'circular' && state.circularId === id) syncFieldsUi(id);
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
  function nudgeCircularField(id, f, dir) {
    const cur = (f.key === 'radius') ? circularRadius(id) : state.circular[id][f.key];
    const next = Math.round((cur + dir * f.step) / f.step) * f.step;
    setCircularField(id, f.key, next);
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
  function resetCircular(id) {
    if (!circularTargetOf(id)) return;
    state.circular[id] = zeroCircular();
    applyCircular(id);
    renderRows();
    syncChipUi();
    updateReadout();
    refreshHighlight();
    clearJsonBox();
    save();
  }
  function resetActive() {
    if (state.mode === 'circular') resetCircular(state.circularId);
    else resetBuilding(state.building);
  }
  function resetAll() {
    for (const t of BUILDING_TARGETS) state.offsets[t.id] = zeroOffsets();
    for (const t of CIRCULAR_TARGETS) state.circular[t.id] = zeroCircular();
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
    rowsEl.innerHTML = '';
    if (state.mode === 'circular') {
      const id = state.circularId;
      for (const f of CIRCULAR_FIELDS) {
        const isRadius = f.key === 'radius';
        const cur = isRadius ? circularRadius(id) : state.circular[id][f.key];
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
        val.textContent = isRadius ? fmtValue(f, cur) : fmtField(f, cur);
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
        range.value = String(cur);
        range.setAttribute('aria-label', f.label);
        const plus = document.createElement('button');
        plus.type = 'button';
        plus.className = 'ed-step';
        plus.dataset.step = '1';
        plus.textContent = '+';
        plus.setAttribute('aria-label', f.label + ' 늘리기');

        range.addEventListener('input', () => setCircularField(id, f.key, parseFloat(range.value)));
        minus.addEventListener('click', () => nudgeCircularField(id, f, -1));
        plus.addEventListener('click', () => nudgeCircularField(id, f, 1));

        ctrl.appendChild(minus);
        ctrl.appendChild(range);
        ctrl.appendChild(plus);
        row.appendChild(head);
        row.appendChild(ctrl);
        rowsEl.appendChild(row);
      }
      return;
    }
    const id = state.building;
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
    const rows = rowsEl.querySelectorAll('.ed-row');
    if (state.mode === 'circular') {
      if (id !== state.circularId) return;
      for (let i = 0; i < rows.length; i++) {
        const row = rows[i];
        const key = row.dataset.field;
        const f = circularFieldOf(key);
        if (!f) continue;
        const isRadius = key === 'radius';
        const v = isRadius ? circularRadius(id) : state.circular[id][key];
        const val = row.querySelector('.ed-val');
        const range = row.querySelector('.ed-range');
        if (val) val.textContent = isRadius ? fmtValue(f, v) : fmtField(f, v);
        if (range && document.activeElement !== range) range.value = String(v);
      }
      return;
    }
    if (id !== state.building) return;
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
    const bMode = state.mode === 'building';
    const cMode = state.mode === 'circular';
    selEl.value = state.building;
    cselEl.value = state.circularId;
    for (const c of chipEls) {
      const on = bMode && c.dataset.bid === state.building;
      c.classList.toggle('active', on);
      c.setAttribute('aria-pressed', on ? 'true' : 'false');
      c.classList.toggle('modified', isModified(c.dataset.bid));
    }
    for (const c of cchipEls) {
      const on = cMode && c.dataset.cid === state.circularId;
      c.classList.toggle('active', on);
      c.setAttribute('aria-pressed', on ? 'true' : 'false');
      c.classList.toggle('modified', isCircularModified(c.dataset.cid));
    }
    card.dataset.mode = state.mode;
  }

  function updateReadout() {
    if (state.mode === 'circular') {
      const t = circularTargetOf(state.circularId);
      const o = state.circular[state.circularId];
      const b = circularBase(state.circularId);
      const obj = findCircular(state.circularId);
      const r = circularRadius(state.circularId);
      let text = t.label;
      if (obj) {
        text = t.label + ' · 기본 (' + b.cx.toFixed(1) + ', ' + b.cz.toFixed(1) + ') r ' + b.r0.toFixed(1) +
          ' → 현재 (' + (b.cx + o.dx).toFixed(1) + ', ' + (b.cz + o.dz).toFixed(1) + ') · 반경 r ' + r.toFixed(1) + ' m' +
          ' (' + (r / b.r0).toFixed(2) + '×) · Δy ' + fmtField(circularFieldOf('dy'), o.dy);
      } else {
        text += ' · 원형공간 로딩 중…';
      }
      if (isCircularModified(state.circularId)) text += ' · ● 수정됨';
      readoutEl.textContent = text;
      return;
    }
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
  // 원형공간 현재 중심·지반·반경 (강조 링을 현재 반경에 맞춘 동적 크기로)
  function circularMeasure(id) {
    const b = circularBase(id);
    const o = state.circular[id];
    const cx = b.cx + o.dx, cz = b.cz + o.dz;
    const r = circularRadius(id);
    const gy = groundAt ? groundAt(cx, cz) : 13.8;
    return { cx, cz, gy, r };
  }
  function refreshHighlight() {
    if (!open) { hlRoot.visible = false; return; }
    if (state.mode === 'circular') {
      const m = circularMeasure(state.circularId);
      const r = Math.max(1.5, m.r + 0.35);
      ringH.position.set(m.cx, m.gy + 0.35 + state.circular[state.circularId].dy, m.cz);
      ringH.scale.set(r, r, r);
      hlRoot.visible = true;
      return;
    }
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

  // ── 카메라 포커스 (선택 시 — 650ms 부드럽게) ───────────────────────────────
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
  function focusCircular(id) {
    if (!flyTo) return;
    const m = circularMeasure(id || state.circularId);
    const r = Math.max(3.0, m.r + 0.35);
    const dist = Math.max(24, r * 2.4 + 8);
    const target = [m.cx, m.gy + Math.max(1.8, r * 0.16), m.cz];
    flyTo({
      position: [m.cx + dist * 0.72, target[1] + dist * 0.60, m.cz + dist * 0.72],
      target, fov: 40, dur: 650,
    });
  }

  function selectBuilding(id, doFocus) {
    if (!targetOf(id)) return;
    state.mode = 'building';
    state.building = id;
    renderRows();
    syncChipUi();
    updateReadout();
    refreshHighlight();
    if (doFocus !== false) focusView(id);
  }
  function selectCircular(id, doFocus) {
    if (!circularTargetOf(id)) return;
    state.mode = 'circular';
    state.circularId = id;
    renderRows();
    syncChipUi();
    updateReadout();
    refreshHighlight();
    if (doFocus !== false) focusCircular(id);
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
      if (state.mode === 'circular') focusCircular(state.circularId); else focusView(state.building);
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
    selectCircular,
    listTargets: () => BUILDING_TARGETS.map((t) => ({ id: t.id, label: t.label, root: t.root })),
    listCircularTargets: () => CIRCULAR_TARGETS.map((t) => ({ id: t.id, label: t.label, root: t.root })),
    getState: () => ({ mode: state.mode, building: state.building, circularId: state.circularId,
      offsets: JSON.parse(JSON.stringify(state.offsets)), circular: JSON.parse(JSON.stringify(state.circular)) }),
    getBuildingOffsets: () => changedBuildings(),
    getCircularOffsets: changedCircular,
    getOverrides,
    setField: (id, key, v) => setField(id, key, v),
    nudgeField: (id, key, dir) => { const f = fieldOf(key); if (f) nudgeField(id, f, dir); },
    setCircularField: (id, key, v) => setCircularField(id, key, v),
    nudgeCircularField: (id, key, dir) => { const f = circularFieldOf(key); if (f) nudgeCircularField(id, f, dir); },
    getCircularState: allCircular,
    resetBuilding,
    resetCircular,
    resetAll,
    applyAll,
    applyAllCircular,
    exportJSON: buildExport,
    focus: (id) => { if (state.mode === 'circular') focusCircular(id || state.circularId); else focusView(id || state.building); },
    update,
    refresh,
    storageKey: EDITOR_STORAGE_KEY,
    circularStorageKey: CIRCULAR_STORAGE_KEY,
    fields: BUILDING_FIELDS,
    circularFields: CIRCULAR_FIELDS,
  };
  window.__SY_EDITOR = api;
  return api;
}
