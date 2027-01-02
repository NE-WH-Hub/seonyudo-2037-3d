// 선유도 v2 — 6단계(v6.1 울트라): WebAudio 환경음 엔진 (외부 mp3 0 · 순수 합성 · 기본 OFF)
//  · ☰ 메뉴 → 사운드 토글 또는 상단 🔇/🔊 캡슐(data-role="soundToggle" / "soundQuick") 로 켠다.
//  · 합성음: 한강 물결(저역 통과 노이즈 + 느린 LFO) · 바람(대역 통과 노이즈) · 비(고역 통과 노이즈 — 날씨 rain 일 때만) ·
//           걷기/달리기 발소리(짧은 노이즈 버스트 + 저역 펄스) · 자전거 벨(B 키 — 2음 벨) · 스탬프 획득 차임벨(3음 상승).
//  · AudioContext 는 사용자 제스처(토글 클릭) 또는 init() 시에만 생성한다 — 로드 시 자동재생 없음.
//  · 모든 WebAudio 호출은 try/catch — 미지원/헤드리스 환경에서도 오류 0.

export const SOUND_STRIDE = { walk: 0.82, run: 1.18 };

export function createSoundEngine({ getWeather, getSeason, walker } = {}) {
  const AC = (typeof window !== 'undefined') ? (window.AudioContext || window.webkitAudioContext || null) : null;
  const state = {
    supported: !!AC, enabled: false, ready: false, ctx: null,
    master: null, rainGain: null, waterGain: null, windGain: null,
    noiseBuf: null, lfoNodes: [],
    events: { steps: 0, bells: 0, chimes: 0, rainTicks: 0, enables: 0 },
    strideAcc: 0, lastError: null, rainTarget: 0, rainCur: 0,
  };

  function noiseBuffer(ctx) {
    const len = Math.floor(ctx.sampleRate * 2.0);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      // 부드러운 핑크빛 노이즈 (물결·바람 질감)
      b0 = 0.99765 * b0 + w * 0.0990460; b1 = 0.96300 * b1 + w * 0.2965164; b2 = 0.57000 * b2 + w * 1.0526913;
      d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.22;
    }
    return buf;
  }

  function loopNoise(ctx, buf, filterType, freq, q) {
    const src = ctx.createBufferSource();
    src.buffer = buf; src.loop = true;
    const flt = ctx.createBiquadFilter();
    flt.type = filterType; flt.frequency.value = freq; flt.Q.value = q || 0.7;
    src.connect(flt);
    return { src, flt };
  }

  function buildGraph() {
    const ctx = state.ctx;
    state.noiseBuf = noiseBuffer(ctx);
    const master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);
    state.master = master;

    // 한강 물결 — 저역 통과 노이즈 + 느린 LFO 로 출렁임
    const water = loopNoise(ctx, state.noiseBuf, 'lowpass', 560, 0.6);
    const waterGain = ctx.createGain(); waterGain.gain.value = 0.085;
    water.flt.connect(waterGain); waterGain.connect(master); water.src.start();
    const lfoW = ctx.createOscillator(); lfoW.frequency.value = 0.11;
    const lfoWG = ctx.createGain(); lfoWG.gain.value = 0.035;
    lfoW.connect(lfoWG); lfoWG.connect(waterGain.gain); lfoW.start();
    state.waterGain = waterGain; state.lfoNodes.push(lfoW);

    // 바람 — 대역 통과 노이즈 + 느린 LFO
    const wind = loopNoise(ctx, state.noiseBuf, 'bandpass', 470, 0.5);
    const windGain = ctx.createGain(); windGain.gain.value = 0.032;
    wind.flt.connect(windGain); windGain.connect(master); wind.src.start();
    const lfoA = ctx.createOscillator(); lfoA.frequency.value = 0.07;
    const lfoAG = ctx.createGain(); lfoAG.gain.value = 0.014;
    lfoA.connect(lfoAG); lfoAG.connect(windGain.gain); lfoA.start();
    state.windGain = windGain; state.lfoNodes.push(lfoA);

    // 비 — 고역 통과 노이즈 (날씨 rain 일 때만 게인 상승)
    const rain = loopNoise(ctx, state.noiseBuf, 'highpass', 1700, 0.5);
    const rainGain = ctx.createGain(); rainGain.gain.value = 0;
    rain.flt.connect(rainGain); rainGain.connect(master); rain.src.start();
    state.rainGain = rainGain;

    state.ready = true;
  }

  function ensureContext() {
    if (!state.supported) return null;
    if (state.ctx) return state.ctx;
    try {
      state.ctx = new AC();
      buildGraph();
    } catch (e) {
      state.lastError = String((e && e.message) || e);
      state.ctx = null; state.ready = false;
    }
    return state.ctx;
  }

  function setEnabled(on) {
    const want = !!on;
    if (want) {
      const ctx = ensureContext();
      if (!ctx) { state.enabled = false; return false; }
      try { if (ctx.state === 'suspended' && ctx.resume) { const p = ctx.resume(); if (p && p.catch) p.catch(function () {}); } } catch (e) { /* noop */ }
      state.enabled = true;
      state.events.enables++;
      try {
        const now = ctx.currentTime;
        state.master.gain.cancelScheduledValues(now);
        state.master.gain.setTargetAtTime(0.9, now, 0.25);
      } catch (e) { /* noop */ }
    } else {
      state.enabled = false;
      if (state.ctx && state.master) {
        try {
          const now = state.ctx.currentTime;
          state.master.gain.cancelScheduledValues(now);
          state.master.gain.setTargetAtTime(0.0, now, 0.12);
        } catch (e) { /* noop */ }
      }
    }
    return state.enabled;
  }
  function toggle() { return setEnabled(!state.enabled); }

  // ── 일회성 합성음 ────────────────────────────────────────────────────────────────────────────
  function playStep(running, terrain) {
    const ctx = state.ctx;
    if (!ctx || !state.enabled || !state.noiseBuf) return;
    try {
      const now = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = state.noiseBuf;
      src.playbackRate.value = 0.8 + Math.random() * 0.5;
      const flt = ctx.createBiquadFilter();
      flt.type = 'lowpass'; flt.frequency.value = (terrain === 'wood' ? 520 : 380) + Math.random() * 140; flt.Q.value = 0.9;
      const g = ctx.createGain();
      const amp = running ? 0.26 : 0.16;
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(amp, now + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, now + (running ? 0.13 : 0.10));
      src.connect(flt); flt.connect(g); g.connect(state.master);
      src.start(now, Math.random() * 1.2, 0.16);
      src.stop(now + 0.18);
      // 저역 펄스(발 디딤)
      const osc = ctx.createOscillator();
      const og = ctx.createGain();
      osc.type = 'sine'; osc.frequency.setValueAtTime(running ? 105 : 88, now);
      osc.frequency.exponentialRampToValueAtTime(46, now + 0.07);
      og.gain.setValueAtTime(0.0001, now);
      og.gain.exponentialRampToValueAtTime(running ? 0.18 : 0.11, now + 0.01);
      og.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
      osc.connect(og); og.connect(state.master);
      osc.start(now); osc.stop(now + 0.10);
    } catch (e) { /* noop */ }
  }

  function bellStrike(now, freq, when, dur, vol) {
    const ctx = state.ctx;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine'; osc.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, now + when);
    g.gain.exponentialRampToValueAtTime(vol, now + when + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, now + when + dur);
    osc.connect(g); g.connect(state.master);
    osc.start(now + when); osc.stop(now + when + dur + 0.02);
  }
  function playBell() {
    state.events.bells++;
    const ctx = state.ctx;
    if (!ctx || !state.enabled) return false;
    try {
      const now = ctx.currentTime;
      // 따릉이 벨 — "따르릉" 두 번 타격 (2음 화음)
      bellStrike(now, 1568.0, 0.00, 0.42, 0.16);
      bellStrike(now, 2093.0, 0.00, 0.36, 0.10);
      bellStrike(now, 1568.0, 0.16, 0.46, 0.13);
      bellStrike(now, 2093.0, 0.16, 0.40, 0.08);
    } catch (e) { /* noop */ }
    return true;
  }

  function playChime() {
    state.events.chimes++;
    const ctx = state.ctx;
    if (!ctx || !state.enabled) return false;
    try {
      const now = ctx.currentTime;
      // 스탬프 획득 — 맑은 3음 상승 차임 (C6 → E6 → G6)
      const notes = [1046.5, 1318.5, 1568.0];
      for (let i = 0; i < notes.length; i++) {
        const f = notes[i];
        bellStrike(now, f, i * 0.085, 0.62, 0.14);
        bellStrike(now, f * 2, i * 0.085, 0.30, 0.035);
      }
    } catch (e) { /* noop */ }
    return true;
  }

  // B 키 — 자전거 벨 (걷기 모드에서만)
  function onKeyDown(e) {
    if (!e || e.code !== 'KeyB' || e.repeat) return;
    const tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (walker && walker.isWalking && !walker.isWalking()) return;
    playBell();
  }
  if (typeof window !== 'undefined') window.addEventListener('keydown', onKeyDown);

  // ── 프레임 갱신 — 비 게인 · 발소리 ────────────────────────────────────────────────────────────
  function update(dt, info) {
    const d = Math.min(0.1, Math.max(0.001, dt || 0.016));
    const weather = getWeather ? getWeather() : 'clear';
    state.rainTarget = weather === 'rain' ? 0.085 : (weather === 'snow' ? 0.006 : 0);
    if (state.ready && state.ctx && state.rainGain) {
      state.rainCur += (state.rainTarget - state.rainCur) * Math.min(1, d * 2.5);
      try {
        if (state.enabled) state.rainGain.gain.setTargetAtTime(state.rainCur, state.ctx.currentTime, 0.2);
        else state.rainGain.gain.setTargetAtTime(0, state.ctx.currentTime, 0.1);
      } catch (e) { /* noop */ }
      if (state.enabled) state.events.rainTicks++;
    }
    // 발소리 — 걷기 지상 이동 거리 누적
    if (state.enabled) {
      let moving = false, running = false, rider = null, speed = 0, surface = 'terrain';
      if (info) {
        moving = !!info.moving; running = !!info.running; rider = info.rider || null; speed = info.speed || 0; surface = info.surface || 'terrain';
      } else if (walker && walker.position) {
        moving = (walker.speedNow || 0) > 0.3;
        const snap = walker.snapshot ? walker.snapshot() : null;
        running = !!(snap && snap.running);
        rider = walker.position.rider || null;
        speed = walker.speedNow || 0;
        surface = walker.position.surface || 'terrain';
      }
      if (moving && !rider && speed > 0.3) {
        state.strideAcc += speed * d;
        const stride = running ? SOUND_STRIDE.run : SOUND_STRIDE.walk;
        if (state.strideAcc >= stride) {
          state.strideAcc -= stride;
          state.events.steps++;
          const wood = surface.indexOf('pier') === 0 || surface.indexOf('tgwBoardwalk') === 0 || surface.indexOf('timeOverpass') === 0;
          playStep(running, wood ? 'wood' : surface);
        }
      } else {
        state.strideAcc = Math.min(state.strideAcc, SOUND_STRIDE.walk * 0.5);
      }
    }
  }

  function init() {
    const ctx = ensureContext();
    return !!(ctx && state.ready);
  }

  function snapshot() {
    return {
      supported: state.supported, enabled: state.enabled, ready: state.ready,
      contextState: state.ctx ? state.ctx.state : 'none',
      nodes: state.master ? ['master', 'water', 'wind', 'rain'] : [],
      events: Object.assign({}, state.events),
      strideAcc: +state.strideAcc.toFixed(2),
      rainTarget: state.rainTarget, rainCur: +state.rainCur.toFixed(4),
      masterGain: state.master ? +state.master.gain.value.toFixed(3) : 0,
      lastError: state.lastError,
      defaultOff: true, synth: 'webaudio',
    };
  }

  return { state, init, setEnabled, toggle, update, playBell, playChime, playStep, snapshot, get enabled() { return state.enabled; }, get ready() { return state.ready; } };
}
