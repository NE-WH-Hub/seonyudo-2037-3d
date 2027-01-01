// 선유도 v2 — 1단계 뼈대 검수 HUD (작고 깔끔하게) + 4단계 체험 메뉴(모드·계절·시간대·미니맵)
// 카메라 프리셋 · 가이드 토글 4개 · 현재 좌표/EL/지반 표시
// 좌상단 ☰ 메뉴 캡슐로 접기/펼치기 — 모바일(≤768px)은 기본 접힘 · 옆에 🚶 걷기/조망 간편 토글 캡슐

export function createHud({ root, presets, toggles, onPreset, onToggle, onHoverChange, onOpenChange, experience }) {
  const ex = experience || null;
  const modeHtml = ex ? `
      <div class="hud-sec">모드</div>
      <div class="hud-grid" data-role="modes"></div>
      <div class="hud-sec">계절</div>
      <div class="hud-chips" data-role="seasons"></div>
      <div class="hud-sec">시간대</div>
      <div class="hud-chips" data-role="times"></div>${ex.eras ? `
      <div class="hud-sec">시대 <span class="hud-sec-note" data-role="eraNote">2037 미래</span></div>
      <div class="hud-chips" data-role="eras"></div>` : ''}${ex.interiors ? `
      <div class="hud-sec">실내 입장</div>
      <div class="hud-chips" data-role="interiors"></div>` : ''}` : '';
  const viewHtml = ex && ex.views ? `
      <div class="hud-sec">화면</div>
      <div class="hud-chips" data-role="views"></div>` : '';
  root.innerHTML = `
    <div class="hud-toprow">
      <button type="button" class="hud-toggle" data-role="toggle" aria-expanded="false" aria-controls="hud-card">☰ 메뉴</button>
      ${ex ? '<button type="button" class="hud-toggle hud-quick" data-role="modeToggle" aria-pressed="false" title="걷기 / 조망 전환">🚶 걷기</button>' : ''}
    </div>
    <section class="hud-card" id="hud-card" aria-label="선유도 v2 검수 HUD">
      <header class="hud-head">
        <div class="hud-headrow">
          <div class="hud-title">선유도 v2 <span>5단계 · 2037</span></div>
          <button type="button" class="hud-close" data-role="close" aria-label="메뉴 접기">✕</button>
        </div>
        <div class="hud-sub">1 unit = 1 m · kEL = 1.00 · y = EL − 2.50</div>
      </header>${modeHtml}
      <div class="hud-sec">카메라</div>
      <div class="hud-grid" data-role="presets"></div>
      <div class="hud-sec">가이드</div>
      <div class="hud-chips" data-role="toggles"></div>${viewHtml}
      <div class="hud-readout">
        <div><b>X</b> <span data-role="x">+0.0</span> <b>Z</b> <span data-role="z">+0.0</span></div>
        <div><b>EL</b> <span data-role="el">+16.30</span> · <b>y</b> <span data-role="y">+13.80</span></div>
        <div class="hud-zone" data-role="zone">지반 A · 선유도 섬</div>
      </div>
      <div class="hud-foot" data-role="stats"></div>
    </section>`;

  const $ = (sel) => root.querySelector(sel);
  const presetWrap = $('[data-role="presets"]');
  const toggleWrap = $('[data-role="toggles"]');
  const presetBtns = new Map();
  const toggleBtns = new Map();
  const modeBtns = new Map();
  const seasonBtns = new Map();
  const timeBtns = new Map();
  const viewBtns = new Map();
  const eraBtns = new Map();
  const interiorBtns = new Map();

  for (const p of presets) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'hud-btn';
    b.dataset.preset = p.id;
    b.textContent = p.label;
    b.addEventListener('click', () => onPreset(p.id));
    presetWrap.appendChild(b);
    presetBtns.set(p.id, b);
  }
  for (const t of toggles) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'hud-chip';
    b.dataset.toggle = t.id;
    b.textContent = t.label;
    b.addEventListener('click', () => onToggle(t.id));
    toggleWrap.appendChild(b);
    toggleBtns.set(t.id, b);
  }
  if (ex) {
    const modeWrap = $('[data-role="modes"]');
    for (const m of ex.modes) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'hud-btn';
      b.dataset.mode = m.id;
      b.textContent = m.label;
      b.addEventListener('click', () => ex.onMode && ex.onMode(m.id));
      modeWrap.appendChild(b);
      modeBtns.set(m.id, b);
    }
    const seasonWrap = $('[data-role="seasons"]');
    for (const s of ex.seasons) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'hud-chip';
      b.dataset.season = s.id;
      b.textContent = s.label;
      b.addEventListener('click', () => ex.onSeason && ex.onSeason(s.id));
      seasonWrap.appendChild(b);
      seasonBtns.set(s.id, b);
    }
    const timeWrap = $('[data-role="times"]');
    for (const t of ex.times) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'hud-chip';
      b.dataset.time = t.id;
      b.textContent = t.label;
      b.addEventListener('click', () => ex.onTime && ex.onTime(t.id));
      timeWrap.appendChild(b);
      timeBtns.set(t.id, b);
    }
    if (ex.views) {
      const viewWrap = $('[data-role="views"]');
      for (const v of ex.views) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'hud-chip';
        b.dataset.view = v.id;
        b.textContent = v.label;
        b.addEventListener('click', () => ex.onView && ex.onView(v.id));
        viewWrap.appendChild(b);
        viewBtns.set(v.id, b);
      }
    }
    if (ex.eras) {
      const eraWrap = $('[data-role="eras"]');
      for (const e of ex.eras) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'hud-chip';
        b.dataset.era = e.id;
        b.textContent = e.label;
        b.addEventListener('click', () => ex.onEra && ex.onEra(e.id));
        eraWrap.appendChild(b);
        eraBtns.set(e.id, b);
      }
    }
    if (ex.interiors) {
      const intWrap = $('[data-role="interiors"]');
      for (const it of ex.interiors) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'hud-chip hud-chip-wide';
        b.dataset.interior = it.id;
        b.textContent = '🚪 ' + it.label;
        b.addEventListener('click', () => ex.onInterior && ex.onInterior(it.id));
        intWrap.appendChild(b);
        interiorBtns.set(it.id, b);
      }
    }
  }
  const quickBtn = root.querySelector('[data-role="modeToggle"]');
  if (quickBtn && ex) quickBtn.addEventListener('click', () => ex.onMode && ex.onMode(ex.getMode ? (ex.getMode() === 'walk' ? 'orbit' : 'walk') : 'walk'));

  // ── 접기/펼치기 (팝업) ──────────────────────────────────────────────
  const card = root.querySelector('.hud-card');
  const toggleBtn = root.querySelector('[data-role="toggle"]');
  const closeBtn = root.querySelector('[data-role="close"]');
  const mobileQuery = window.matchMedia('(max-width: 768px)');
  let open = true;
  let hovering = false;
  if (onHoverChange) {
    card.addEventListener('pointerenter', () => { hovering = true; onHoverChange(true); });
    card.addEventListener('pointerleave', () => { hovering = false; onHoverChange(false); });
  }
  function setOpen(v) {
    open = !!v;
    card.hidden = !open;
    root.classList.toggle('is-open', open);
    root.classList.toggle('is-collapsed', !open);
    toggleBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (!open && hovering) { hovering = false; onHoverChange && onHoverChange(false); }
    if (onOpenChange) onOpenChange(open);
  }
  toggleBtn.addEventListener('click', () => setOpen(!open));
  closeBtn.addEventListener('click', () => setOpen(false));
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && open) setOpen(false); });
  // 모바일: 캔버스 탭(드래그 아님)으로도 닫기
  const canvas = document.getElementById('scene');
  let downPt = null;
  if (canvas) {
    canvas.addEventListener('pointerdown', (e) => { downPt = { x: e.clientX, y: e.clientY, id: e.pointerId }; });
    canvas.addEventListener('pointerup', (e) => {
      if (!downPt || downPt.id !== e.pointerId) return;
      const moved = Math.hypot(e.clientX - downPt.x, e.clientY - downPt.y);
      downPt = null;
      if (open && mobileQuery.matches && moved < 10 && !document.body.classList.contains('sy-walk')) setOpen(false);
    });
    canvas.addEventListener('pointercancel', () => { downPt = null; });
  }
  setOpen(!mobileQuery.matches); // 모바일은 기본 접힘, 데스크톱은 기본 펼침

  const fmt = (v) => (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(1);
  const fmt2 = (v) => (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(2);

  return {
    setOpen,
    isOpen: () => open,
    setActivePreset(id) {
      for (const [pid, btn] of presetBtns) btn.classList.toggle('active', pid === id);
    },
    setToggleState(map) {
      for (const [tid, btn] of toggleBtns) {
        const on = !!map[tid];
        btn.classList.toggle('active', on);
        btn.setAttribute('aria-pressed', on ? 'true' : 'false');
      }
    },
    setMode(id) {
      for (const [mid, btn] of modeBtns) btn.classList.toggle('active', mid === id);
      if (quickBtn) {
        const walk = id === 'walk';
        quickBtn.textContent = walk ? '👁 조망' : '🚶 걷기';
        quickBtn.setAttribute('aria-pressed', walk ? 'true' : 'false');
        quickBtn.classList.toggle('active', walk);
      }
    },
    setSeason(id) {
      for (const [sid, btn] of seasonBtns) btn.classList.toggle('active', sid === id);
    },
    setTimeOfDay(id) {
      for (const [tid, btn] of timeBtns) btn.classList.toggle('active', tid === id);
    },
    setView(id, on) {
      const btn = viewBtns.get(id);
      if (btn) { btn.classList.toggle('active', !!on); btn.setAttribute('aria-pressed', on ? 'true' : 'false'); }
    },
    setEra(id) {
      for (const [eid, btn] of eraBtns) { const on = eid === id; btn.classList.toggle('active', on); btn.setAttribute('aria-pressed', on ? 'true' : 'false'); }
      const note = root.querySelector('[data-role="eraNote"]');
      if (note) note.textContent = id === '2027' ? '자연형 선유도공원' : '네온 스카이라인 · 드론 · UAM';
    },
    setInterior(id) {
      for (const [iid, btn] of interiorBtns) { const on = iid === id; btn.classList.toggle('active', on); btn.setAttribute('aria-pressed', on ? 'true' : 'false'); }
    },
    setReadout(r) {
      $('[data-role="x"]').textContent = fmt(r.x);
      $('[data-role="z"]').textContent = fmt(r.z);
      $('[data-role="el"]').textContent = fmt2(r.el);
      $('[data-role="y"]').textContent = fmt2(r.y);
      $('[data-role="zone"]').textContent = r.label;
    },
    setStatsText(t) {
      $('[data-role="stats"]').textContent = t;
    },
  };
}
