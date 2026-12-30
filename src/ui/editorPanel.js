// 선유도 v2 — 🛠️ 편집 패널 (실시간 형상 편집)
// · 대상 3개: ① 아치 북 스프링(seonyugyo) ② 전망대 계단(seonyuDeck) ③ 전망대 길/경사로(seonyuDeck)
// · 모든 값이 기본값이면 getOverrides() → null → geometry 는 기존 anchors 계산 그대로(100% 동일)
// · 값 변경 → 해당 교량 그룹만 재빌드(이전 메시 dispose 는 scene.js rebuild 콜백이 담당)
// · localStorage 자동 저장/복원 (?resetEdit=1 이면 저장값 삭제 후 기본값으로 시작 — 기본 로드는 영향 없음)
// · 저장 키 v2: 구버전 v1 저장값은 새 기본값에 이미 반영돼 있어 이중 적용을 막기 위해 로드 시 제거한다.
// · ☰ 메뉴 HUD 와 상호 배타(onOpenChange) · 탭 선택 시 카메라 부드럽게 포커스 · 반투명 강조 링 표시

import * as THREE from 'three';
import { ANCHORS } from '../config/anchors.js';

export const EDITOR_STORAGE_KEY = 'seonyudo2037.editor.overrides.v2';
export const LEGACY_EDITOR_STORAGE_KEYS = ['seonyudo2037.editor.overrides.v1'];

const TABS = ['northSpring', 'stair', 'ramp'];
const KINDS = ['seonyugyo', 'observatory'];

const OB = ANCHORS.observatory;
const STAIR_U0 = OB.stairTopUV ? OB.stairTopUV[0] : -8.0;
const STAIR_YAW0 = OB.stairYawDeg != null ? OB.stairYawDeg : 0;
const STAIR_STEPS0 = OB.stairSteps || 20;
const STAIR_RUN0 = OB.stairRun != null ? OB.stairRun : +(STAIR_STEPS0 * 0.32).toFixed(2);   // 기본 수평 길이 (anchors.stairRun)
const STAIR_W0 = OB.stairWidth || 5.2;
const STAIR_DY0 = OB.stairDy != null ? OB.stairDy : 0;
const RAMP_U0 = OB.rampStartUV ? OB.rampStartUV[0] : 0.0;
const RAMP_MID_DX0 = OB.rampMidDx != null ? OB.rampMidDx : 0;
const RAMP_MID_DZ0 = OB.rampMidDz != null ? OB.rampMidDz : 0;
const RAMP_END_DX0 = OB.rampEndDx != null ? OB.rampEndDx : 0;
const RAMP_END_DZ0 = OB.rampEndDz != null ? OB.rampEndDz : 0;
const RAMP_W0 = OB.rampWidth != null ? OB.rampWidth : 3.0;
const RAMP_DY0 = OB.rampDy != null ? OB.rampDy : 0;

export const EDITOR_SPECS = {
  northSpring: {
    label: '아치 북 스프링', kind: 'seonyugyo',
    fields: [
      { key: 'dx', label: 'Δx (동+)', min: -25, max: 25, step: 0.5, def: 0, unit: 'm', digits: 1 },
      { key: 'dz', label: 'Δz (남+)', min: -25, max: 25, step: 0.5, def: 0, unit: 'm', digits: 1 },
      { key: 'dy', label: 'Δy (높이)', min: -5, max: 5, step: 0.25, def: 0, unit: 'm', digits: 2 },
      { key: 'yawDeg', label: '회전 yaw°', min: -30, max: 30, step: 1, def: 0, unit: '°', digits: 0 },
    ],
  },
  stair: {
    label: '전망대 계단', kind: 'observatory',
    fields: [
      { key: 'u', label: '데크 위치 u', min: -45, max: 45, step: 0.5, def: STAIR_U0, unit: 'm', digits: 1 },
      { key: 'yawDeg', label: '방향 yaw°', min: -60, max: 60, step: 1, def: STAIR_YAW0, unit: '°', digits: 0 },
      { key: 'run', label: '수평 길이 run', min: 4, max: 25, step: 0.1, def: STAIR_RUN0, unit: 'm', digits: 1 },
      { key: 'width', label: '폭 width', min: 2, max: 10, step: 0.2, def: STAIR_W0, unit: 'm', digits: 1 },
      { key: 'steps', label: '단수 steps', min: 10, max: 40, step: 1, def: STAIR_STEPS0, unit: '단', digits: 0 },
      { key: 'dy', label: '높이 오프셋 Δy', min: -3, max: 3, step: 0.1, def: STAIR_DY0, unit: 'm', digits: 1 },
    ],
  },
  ramp: {
    label: '전망대 길(경사로)', kind: 'observatory',
    fields: [
      { key: 'u', label: '시작 위치 u', min: -45, max: 45, step: 0.5, def: RAMP_U0, unit: 'm', digits: 1 },
      { key: 'midDx', label: '중간 Δx', min: -25, max: 25, step: 0.5, def: RAMP_MID_DX0, unit: 'm', digits: 1 },
      { key: 'midDz', label: '중간 Δz', min: -25, max: 25, step: 0.5, def: RAMP_MID_DZ0, unit: 'm', digits: 1 },
      { key: 'endDx', label: '착지 Δx', min: -30, max: 30, step: 0.5, def: RAMP_END_DX0, unit: 'm', digits: 1 },
      { key: 'endDz', label: '착지 Δz', min: -30, max: 30, step: 0.5, def: RAMP_END_DZ0, unit: 'm', digits: 1 },
      { key: 'width', label: '폭 width', min: 1.5, max: 6, step: 0.1, def: RAMP_W0, unit: 'm', digits: 1 },
      { key: 'dy', label: '높이 오프셋 Δy', min: -3, max: 3, step: 0.1, def: RAMP_DY0, unit: 'm', digits: 1 },
    ],
  },
};

function fieldSpec(tab, key) {
  const spec = EDITOR_SPECS[tab];
  if (!spec) return null;
  for (let i = 0; i < spec.fields.length; i++) if (spec.fields[i].key === key) return spec.fields[i];
  return null;
}

function defaultTabState(tab) {
  const out = {};
  for (const f of EDITOR_SPECS[tab].fields) out[f.key] = f.def;
  return out;
}

function fmtField(f, v) {
  const d = f.digits != null ? f.digits : 1;
  let s;
  if (v === 0) s = (0).toFixed(d);
  else if (v < 0) s = '−' + Math.abs(v).toFixed(d);
  else s = '+' + v.toFixed(d);
  if (!f.unit) return s;
  return f.unit === '단' ? s + '단' : s + ' ' + f.unit;
}

function cloneState(src) {
  const out = {};
  for (const t of TABS) {
    out[t] = {};
    for (const f of EDITOR_SPECS[t].fields) out[t][f.key] = src[t][f.key];
  }
  return out;
}

export function createEditorPanel(opts) {
  const toggleRoot = opts.toggleRoot;
  const cardRoot = opts.cardRoot;
  const scene = opts.scene || null;
  const getLayout = opts.getLayout || null;
  const rebuild = opts.rebuild || null;
  const flyTo = opts.flyTo || null;
  const onOpenChange = opts.onOpenChange || null;

  const state = {
    tab: 'northSpring',
    northSpring: defaultTabState('northSpring'),
    stair: defaultTabState('stair'),
    ramp: defaultTabState('ramp'),
  };
  const dirty = { seonyugyo: false, observatory: false };

  // ── 구버전(v1) 저장값 제거 — 새 기본값(anchors)과 이중 적용 방지 ─────────────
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
    if (!d || typeof d !== 'object') return false;
    let any = false;
    for (const t of TABS) {
      const src = d[t];
      if (!src || typeof src !== 'object') continue;
      for (const f of EDITOR_SPECS[t].fields) {
        const v = src[f.key];
        if (typeof v === 'number' && Number.isFinite(v)) {
          const clamped = Math.max(f.min, Math.min(f.max, v));
          state[t][f.key] = clamped;
          if (Math.abs(clamped - f.def) > 1e-9) any = true;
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
  card.setAttribute('aria-label', '선유도 v2 편집 패널');
  card.innerHTML =
    '<header class="editor-head">' +
      '<div class="hud-headrow">' +
        '<div class="hud-title">🛠️ 편집 <span>실시간 형상 조정</span></div>' +
        '<button type="button" class="hud-close" data-role="editor-close" aria-label="편집 닫기">✕</button>' +
      '</div>' +
    '</header>' +
    '<div class="editor-tabs" role="tablist">' +
      '<button type="button" class="editor-tab" data-tab="northSpring" role="tab">아치 북 스프링</button>' +
      '<button type="button" class="editor-tab" data-tab="stair" role="tab">전망대 계단</button>' +
      '<button type="button" class="editor-tab" data-tab="ramp" role="tab">전망대 길</button>' +
    '</div>' +
    '<div class="editor-rows" data-role="rows"></div>' +
    '<div class="editor-readout" data-role="readout"></div>' +
    '<div class="editor-actions">' +
      '<button type="button" data-role="reset-tab">↺ 원래대로</button>' +
      '<button type="button" data-role="reset-all">전체 초기화</button>' +
      '<button type="button" class="primary" data-role="copy-json">📋 설정 복사(JSON)</button>' +
    '</div>' +
    '<textarea class="editor-json" data-role="json" readonly hidden aria-label="편집 설정 JSON"></textarea>' +
    '<div class="editor-toast" data-role="toast" hidden></div>';
  if (cardRoot) cardRoot.appendChild(card);

  const rowsEl = card.querySelector('[data-role="rows"]');
  const readoutEl = card.querySelector('[data-role="readout"]');
  const jsonEl = card.querySelector('[data-role="json"]');
  const toastEl = card.querySelector('[data-role="toast"]');
  const tabBtns = Array.prototype.slice.call(card.querySelectorAll('.editor-tab'));
  const closeBtn = card.querySelector('[data-role="editor-close"]');
  const resetTabBtn = card.querySelector('[data-role="reset-tab"]');
  const resetAllBtn = card.querySelector('[data-role="reset-all"]');
  const copyBtn = card.querySelector('[data-role="copy-json"]');

  for (const b of tabBtns) {
    b.addEventListener('click', () => selectTab(b.dataset.tab));
  }
  closeBtn.addEventListener('click', () => setOpen(false));
  resetTabBtn.addEventListener('click', () => resetTab(state.tab));
  resetAllBtn.addEventListener('click', () => resetAll());
  copyBtn.addEventListener('click', copyJson);

  // ── 반투명 강조 링 (편집 패널 열렸을 때만, 선택 대상만) ─────────────────────
  const hlRoot = new THREE.Group();
  hlRoot.name = 'editor-highlight';
  hlRoot.visible = false;
  if (scene) scene.add(hlRoot);
  const HL_GEOM = new THREE.TorusGeometry(1, 0.03, 8, 64);
  const hl = {};
  function makeHighlight(name) {
    const mat = new THREE.MeshBasicMaterial({
      color: 0x22d3ee, transparent: true, opacity: 0.55,
      depthTest: false, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
    });
    const ringH = new THREE.Mesh(HL_GEOM, mat);
    ringH.rotation.x = -Math.PI / 2;
    ringH.renderOrder = 999;
    ringH.frustumCulled = false;
    const ringV = new THREE.Mesh(HL_GEOM, mat);
    ringV.renderOrder = 999;
    ringV.frustumCulled = false;
    const g = new THREE.Group();
    g.name = 'editor-hl-' + name;
    g.visible = false;
    g.add(ringH);
    g.add(ringV);
    hlRoot.add(g);
    return { group: g, ringH, ringV, mat };
  }
  for (const t of TABS) hl[t] = makeHighlight(t);

  // ── 상태 helpers ─────────────────────────────────────────────────────────
  let open = false;

  function hasAnyOverride() {
    for (const t of TABS) {
      for (const f of EDITOR_SPECS[t].fields) {
        if (Math.abs(state[t][f.key] - f.def) > 1e-9) return true;
      }
    }
    return false;
  }

  function getOverrides() {
    if (!hasAnyOverride()) return null;
    const st = state;
    return {
      northSpring: { dx: st.northSpring.dx, dz: st.northSpring.dz, dy: st.northSpring.dy, yawDeg: st.northSpring.yawDeg },
      stair: { u: st.stair.u, yawDeg: st.stair.yawDeg, run: st.stair.run, width: st.stair.width, steps: st.stair.steps, dy: st.stair.dy },
      ramp: { u: st.ramp.u, midDx: st.ramp.midDx, midDz: st.ramp.midDz, endDx: st.ramp.endDx, endDz: st.ramp.endDz, width: st.ramp.width, dy: st.ramp.dy },
    };
  }

  function buildExport() {
    return {
      version: 1,
      tool: 'seonyudo-2037-3d editor',
      northSpring: { dx: state.northSpring.dx, dz: state.northSpring.dz, dy: state.northSpring.dy, yawDeg: state.northSpring.yawDeg },
      stair: { u: state.stair.u, yawDeg: state.stair.yawDeg, run: state.stair.run, width: state.stair.width, steps: state.stair.steps, dy: state.stair.dy },
      ramp: { u: state.ramp.u, midDx: state.ramp.midDx, midDz: state.ramp.midDz, endDx: state.ramp.endDx, endDz: state.ramp.endDz, width: state.ramp.width, dy: state.ramp.dy },
    };
  }

  function save() {
    try {
      if (hasAnyOverride()) window.localStorage.setItem(EDITOR_STORAGE_KEY, JSON.stringify(buildExport()));
      else window.localStorage.removeItem(EDITOR_STORAGE_KEY);
    } catch (e) { /* 저장소 차단 시 무시 */ }
  }

  // ── 리빌드 스케줄 (rAF 로 합치기) ──────────────────────────────────────────
  let rafId = 0;
  function scheduleRebuild() {
    if (rafId) return;
    rafId = requestAnimationFrame(() => { rafId = 0; flush(); });
  }
  function flush() {
    if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
    let did = false;
    for (const kind of KINDS) {
      if (!dirty[kind]) continue;
      dirty[kind] = false;
      if (rebuild) rebuild(kind);
      did = true;
    }
    save();
    updateReadout();
    refreshHighlight();
    return did;
  }

  // ── 값 변경 ─────────────────────────────────────────────────────────────────
  function setField(tab, key, raw) {
    const f = fieldSpec(tab, key);
    if (!f) return null;
    let v = Number(raw);
    if (!Number.isFinite(v)) return null;
    v = Math.max(f.min, Math.min(f.max, v));
    if (f.digits === 0) v = Math.round(v);
    else v = Math.round(v * 10000) / 10000;
    state[tab][key] = v;
    dirty[EDITOR_SPECS[tab].kind] = true;
    syncFieldsUi(tab);
    updateReadout();
    scheduleRebuild();
    return v;
  }
  function nudgeField(tab, f, dir) {
    const cur = state[tab][f.key];
    const next = Math.round((cur + dir * f.step) / f.step) * f.step;
    setField(tab, f.key, next);
  }
  function resetTabState(tab) {
    for (const f of EDITOR_SPECS[tab].fields) state[tab][f.key] = f.def;
  }
  function resetTab(tab) {
    if (!tab || TABS.indexOf(tab) < 0) tab = state.tab;
    resetTabState(tab);
    dirty[EDITOR_SPECS[tab].kind] = true;
    renderRows();
    flush();
  }
  function resetAll() {
    for (const t of TABS) resetTabState(t);
    dirty.seonyugyo = true;
    dirty.observatory = true;
    renderRows();
    flush();
  }

  // ── 렌더 ─────────────────────────────────────────────────────────────────
  function renderRows() {
    const tab = state.tab;
    const spec = EDITOR_SPECS[tab];
    rowsEl.innerHTML = '';
    for (const f of spec.fields) {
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
      val.textContent = fmtField(f, state[tab][f.key]);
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
      range.value = String(state[tab][f.key]);
      range.setAttribute('aria-label', f.label);
      const plus = document.createElement('button');
      plus.type = 'button';
      plus.className = 'ed-step';
      plus.dataset.step = '1';
      plus.textContent = '+';
      plus.setAttribute('aria-label', f.label + ' 늘리기');

      range.addEventListener('input', () => setField(tab, f.key, parseFloat(range.value)));
      minus.addEventListener('click', () => nudgeField(tab, f, -1));
      plus.addEventListener('click', () => nudgeField(tab, f, 1));

      ctrl.appendChild(minus);
      ctrl.appendChild(range);
      ctrl.appendChild(plus);
      row.appendChild(head);
      row.appendChild(ctrl);
      rowsEl.appendChild(row);
    }
    for (const b of tabBtns) b.classList.toggle('active', b.dataset.tab === tab);
  }

  function syncFieldsUi(tab) {
    if (tab !== state.tab) return;
    const rows = rowsEl.querySelectorAll('.ed-row');
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const key = row.dataset.field;
      const f = fieldSpec(tab, key);
      if (!f) continue;
      const val = row.querySelector('.ed-val');
      const range = row.querySelector('.ed-range');
      const v = state[tab][key];
      if (val) val.textContent = fmtField(f, v);
      if (range && document.activeElement !== range) range.value = String(v);
    }
  }

  function updateReadout() {
    const tab = state.tab;
    const kind = EDITOR_SPECS[tab].kind;
    const layout = getLayout ? getLayout(kind) : null;
    let text = '';
    if (!layout) {
      text = '형상 불러오는 중…';
    } else if (tab === 'northSpring') {
      const m = layout.meta;
      const sn = m.springNorth;
      const yawTotal = (m.archRotationDeg || 0) + state.northSpring.yawDeg;
      text = '스프링 중심 X ' + sn[0].toFixed(1) + ' · Z ' + sn[1].toFixed(1) +
        ' · 기초 EL ' + m.springBaseELNorth.toFixed(2) +
        ' · 아치축 ' + yawTotal.toFixed(1) + '°';
    } else if (tab === 'stair') {
      const S = layout.stair;
      text = '수평 ' + S.totalRun.toFixed(2) + ' m · 단높이 ' + S.riser.toFixed(3) + ' m · 디딤 ' + S.tread.toFixed(3) + ' m' +
        ' · 하강 ' + (S.topY - S.bottomY).toFixed(2) + ' m';
      if (!S.allPlateau) text += ' · ⚠ 착지면이 평탄면 밖';
    } else {
      const R = layout.ramp;
      text = '길이 ' + R.length.toFixed(2) + ' m · 경사도 ' + (R.averageGrade * 100).toFixed(2) + '%' +
        ' · 높이차 ' + R.drop.toFixed(2) + ' m';
      if (!R.allPlateau) text += ' · ⚠ 착지면이 평탄면 밖';
    }
    readoutEl.textContent = text;
  }

  function refreshHighlight() {
    let anyVisible = false;
    for (const t of TABS) hl[t].group.visible = false;
    if (open) {
      const tab = state.tab;
      const kind = EDITOR_SPECS[tab].kind;
      const layout = getLayout ? getLayout(kind) : null;
      if (layout) {
        const obj = hl[tab];
        let cx = 0, cy = 0, cz = 0, r = 5;
        if (tab === 'northSpring') {
          const m = layout.meta;
          cx = m.springNorth[0];
          cz = m.springNorth[1];
          cy = layout.foundations[1].capTopY + 0.6;
          r = 5.2;
        } else if (tab === 'stair') {
          const S = layout.stair;
          const half = S.totalRun * 0.5;
          cx = S.top[0] + S.dir[0] * half;
          cz = S.top[1] + S.dir[1] * half;
          cy = (S.topY + S.bottomY) * 0.5 + 0.3;
          r = Math.max(4.2, S.width * 0.5 + 1.6);
        } else {
          const R = layout.ramp;
          const mid = R.pts[Math.floor(R.pts.length / 2)];
          cx = mid.x;
          cz = mid.z;
          cy = mid.y + 0.5;
          r = Math.max(4.4, R.width * 0.5 + 2.6);
        }
        obj.ringH.position.set(cx, cy, cz);
        obj.ringV.position.set(cx, cy, cz);
        obj.ringH.scale.set(r, r, r);
        obj.ringV.scale.set(r, r, r);
        obj.group.visible = true;
        anyVisible = true;
      }
    }
    hlRoot.visible = anyVisible;
  }

  function update(camera) {
    if (!open || !hlRoot.visible || !camera) return;
    for (const t of TABS) {
      const o = hl[t];
      if (o.group.visible) o.ringV.lookAt(camera.position);
    }
  }

  // ── 카메라 포커스 (탭 선택 시) ─────────────────────────────────────────────
  function focusView(tab) {
    if (!flyTo) return;
    const t = tab || state.tab;
    const kind = EDITOR_SPECS[t].kind;
    const layout = getLayout ? getLayout(kind) : null;
    if (!layout) return;
    if (t === 'northSpring') {
      const m = layout.meta;
      const sn = m.springNorth;
      const ty = m.springBaseYNorth + 2.2;
      const target = [sn[0] - 4, ty, sn[1] + 2];
      flyTo({ position: [target[0] - 52, target[1] + 26, target[2] + 58], target, fov: 40 });
    } else if (t === 'stair') {
      const S = layout.stair;
      const half = S.totalRun * 0.5;
      const cx = S.top[0] + S.dir[0] * half;
      const cz = S.top[1] + S.dir[1] * half;
      const cy = (S.topY + S.bottomY) * 0.5 + 0.5;
      flyTo({ position: [cx + 46, cy + 22, cz + 46], target: [cx, cy, cz], fov: 42 });
    } else {
      const R = layout.ramp;
      const mid = R.pts[Math.floor(R.pts.length / 2)];
      const target = [mid.x, mid.y + 0.3, mid.z];
      flyTo({ position: [target[0] + 50, target[1] + 24, target[2] + 50], target, fov: 42 });
    }
  }

  function selectTab(tab) {
    if (TABS.indexOf(tab) < 0) return;
    state.tab = tab;
    renderRows();
    updateReadout();
    refreshHighlight();
    focusView(tab);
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
      updateReadout();
      refreshHighlight();
      focusView(state.tab);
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
    try {
      jsonEl.focus();
      jsonEl.select();
      ok = document.execCommand('copy');
    } catch (e) { ok = false; }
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
        navigator.clipboard.writeText(text).then(done, () => {
          if (legacyCopy()) done(); else fail();
        });
        return;
      }
    } catch (e) { /* fallthrough */ }
    if (legacyCopy()) done(); else fail();
  }

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && open) setOpen(false);
  });

  renderRows();
  updateReadout();

  const api = {
    setOpen,
    isOpen: () => open,
    selectTab,
    getState: () => {
      const s = cloneState(state);
      s.tab = state.tab;
      return s;
    },
    getOverrides,
    setField: (tab, key, v) => { const r = setField(tab, key, v); flush(); return r; },
    flush,
    refresh: () => { updateReadout(); refreshHighlight(); },
    resetTab,
    resetAll,
    exportJSON: buildExport,
    focus: (t) => focusView(t || state.tab),
    update,
    storageKey: EDITOR_STORAGE_KEY,
  };
  window.__SY_EDITOR = api;
  return api;
}
