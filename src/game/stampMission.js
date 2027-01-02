// 선유도 v2 — 6단계(v6.0): 2037 선유도 스탬프 투어 미니 미션 6곳 (src/game/stampMission.js)
//  · 6개 상징 지점에 반짝이는 시안/골드 웨이포인트 링(인스턴스드 3 드로우콜: 링·빛기둥·스파클).
//  · 플레이어가 반경 내(수평 r · 수직 ±1.8 m) 진입하면 자동 스탬프 획득 + 축하 토스트 + HUD 미니 칩 🎯 n/6 → 6/6 완료!
//  · localStorage 'seonyudo2037.stamps.v1' 저장 · ↺ 재시작 버튼.

import * as THREE from 'three';

export const STAMP_STORAGE_KEY = 'seonyudo2037.stamps.v1';
export const STAMP_SPOTS = [
  { id: 'observatory', label: '선유교 전망대', x: -197.2, z: -105.11, y: 17.0, r: 3.6 },
  { id: 'timeGarden', label: '시간의 정원', x: 13.0, z: -4.6, y: 9.2, r: 3.6 },
  { id: 'centralPlaza', label: '중앙 계단 광장', x: -14.68, z: -22.57, y: 9.2, r: 3.6 },
  { id: 'bambooCourt', label: '대나무길 중정', x: -53.92, z: -33.75, y: 9.2, r: 3.6 },
  { id: 'conservatory', label: '선유도 컨서버토리', x: 200.0, z: 100.4, y: 13.8, r: 3.8 },
  { id: 'dock', label: '선유도선착장', x: 106.8, z: -81.3, y: 0.86, r: 4.2 },
];
export const STAMP_VERTICAL_TOL = 1.8;

const CYAN = 0x4ff3ff;
const GOLD = 0xffd15c;

function beamTexture() {
  const c = document.createElement('canvas');
  c.width = 16; c.height = 128;
  const g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 128, 0, 0);
  grd.addColorStop(0, 'rgba(255,255,255,0.95)');
  grd.addColorStop(0.35, 'rgba(255,255,255,0.42)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 16, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createStampMission({ scene, walker, getMode, onCollect } = {}) {
  const N = STAMP_SPOTS.length;
  const group = new THREE.Group();
  group.name = 'game-stamp-mission-v60';
  if (scene) scene.add(group);

  // ── 인스턴스드 링 (수평 토러스) ─────────────────────────────────────────────
  const ringGeo = new THREE.TorusGeometry(1.65, 0.09, 10, 48);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.98, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const rings = new THREE.InstancedMesh(ringGeo, ringMat, N);
  rings.name = 'stamp-rings';
  rings.frustumCulled = false;
  group.add(rings);
  // 링 안쪽 얇은 이중 링
  const ring2Geo = new THREE.TorusGeometry(1.18, 0.05, 8, 40);
  ring2Geo.rotateX(-Math.PI / 2);
  const rings2 = new THREE.InstancedMesh(ring2Geo, ringMat, N);
  rings2.name = 'stamp-rings-inner';
  rings2.frustumCulled = false;
  group.add(rings2);

  // ── 빛기둥 (수직 그라디언트 원통) ────────────────────────────────────────────
  const beamGeo = new THREE.CylinderGeometry(1.5, 1.5, 3.8, 24, 1, true);
  beamGeo.translate(0, 1.9, 0);
  const beamMat = new THREE.MeshBasicMaterial({ map: beamTexture(), color: 0xffffff, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
  const beams = new THREE.InstancedMesh(beamGeo, beamMat, N);
  beams.name = 'stamp-beams';
  beams.frustumCulled = false;
  group.add(beams);

  // ── 스파클 (Points 1콜) ─────────────────────────────────────────────────────
  const SPARKS = 10;
  const sparkGeo = new THREE.BufferGeometry();
  const sparkPos = new Float32Array(N * SPARKS * 3);
  const sparkCol = new Float32Array(N * SPARKS * 3);
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
  sparkGeo.setAttribute('color', new THREE.BufferAttribute(sparkCol, 3));
  const sparkMat = new THREE.PointsMaterial({ size: 0.26, vertexColors: true, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, sizeAttenuation: true });
  const sparks = new THREE.Points(sparkGeo, sparkMat);
  sparks.name = 'stamp-sparkles';
  sparks.frustumCulled = false;
  group.add(sparks);

  const col = new THREE.Color();
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _e = new THREE.Euler();
  for (let i = 0; i < N; i++) {
    rings.setColorAt(i, col.setHex(CYAN));
    rings2.setColorAt(i, col.setHex(GOLD));
    beams.setColorAt(i, col.setHex(CYAN));
    for (let k = 0; k < SPARKS; k++) {
      const o = (i * SPARKS + k) * 3;
      sparkCol[o] = k % 2 === 0 ? 0.42 : 1.0; sparkCol[o + 1] = k % 2 === 0 ? 0.95 : 0.84; sparkCol[o + 2] = k % 2 === 0 ? 1.0 : 0.45;
    }
  }
  if (rings.instanceColor) rings.instanceColor.needsUpdate = true;
  if (rings2.instanceColor) rings2.instanceColor.needsUpdate = true;
  if (beams.instanceColor) beams.instanceColor.needsUpdate = true;

  // ── 상태 · 저장 ────────────────────────────────────────────────────────────
  const collected = new Set();
  const collectAt = new Array(N).fill(-1);   // 획득 시각(애니메이션용)
  let count = 0, complete = false;
  let lastToast = '', toastTimer = null, lastCollectT = 0;

  function load() {
    try {
      const raw = window.localStorage.getItem(STAMP_STORAGE_KEY);
      if (!raw) return;
      const obj = JSON.parse(raw);
      const arr = (obj && Array.isArray(obj.collected)) ? obj.collected : [];
      for (let i = 0; i < arr.length; i++) {
        const s = STAMP_SPOTS.find((x) => x.id === arr[i]);
        if (s && !collected.has(s.id)) { collected.add(s.id); collectAt[STAMP_SPOTS.indexOf(s)] = 0; }
      }
      count = collected.size;
      complete = count >= N;
    } catch (e) { /* 저장소를 쓸 수 없으면 무시 */ }
  }
  function save() {
    try {
      window.localStorage.setItem(STAMP_STORAGE_KEY, JSON.stringify({ version: 1, collected: Array.from(collected), updatedAt: new Date().toISOString() }));
      return true;
    } catch (e) { return false; }
  }

  // ── HUD 미니 칩 + 토스트 ────────────────────────────────────────────────────
  const chip = document.createElement('div');
  chip.id = 'sy-stamp-chip';
  chip.className = 'sy-stamp-chip';
  chip.innerHTML = '<span class="sy-stamp-text" data-role="stampText">🎯 0/6</span><button type="button" class="sy-stamp-restart" data-role="stampRestart" aria-label="스탬프 투어 다시 시작" title="스탬프 투어 다시 시작">↺</button>';
  document.body.appendChild(chip);
  const chipText = chip.querySelector('[data-role="stampText"]');
  const restartBtn = chip.querySelector('[data-role="stampRestart"]');

  const toast = document.createElement('div');
  toast.id = 'sy-stamp-toast';
  toast.className = 'sy-stamp-toast';
  toast.hidden = true;
  document.body.appendChild(toast);

  function refreshChip() {
    chipText.textContent = complete ? '🎯 6/6 완료!' : ('🎯 ' + count + '/' + N);
    chip.classList.toggle('is-complete', complete);
    chip.setAttribute('data-count', String(count));
    restartBtn.hidden = false;
  }
  function showToast(msg, ms) {
    lastToast = msg;
    toast.textContent = msg;
    toast.hidden = false;
    toast.classList.remove('is-show');
    // 강제 리플로우 후 등장 클래스
    void toast.offsetWidth;
    toast.classList.add('is-show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toast.classList.remove('is-show'); toast.hidden = true; }, ms || 2600);
  }

  function syncCount() { count = collected.size; complete = count >= N; refreshChip(); }

  function collect(id, t) {
    const idx = STAMP_SPOTS.findIndex((s) => s.id === id);
    if (idx < 0) return false;
    const spot = STAMP_SPOTS[idx];
    if (collected.has(id)) return false;
    collected.add(id);
    collectAt[idx] = (t != null ? t : lastCollectT) || 0;
    lastCollectT = collectAt[idx];
    save();
    syncCount();
    if (complete) showToast('🎉 스탬프 투어 완료! ' + spot.label + ' (6/6) · 2037 선유도 마스터!', 3600);
    else showToast('🏅 스탬프 획득! ' + spot.label + ' (' + count + '/' + N + ')', 2600);
    if (onCollect) { try { onCollect(id, complete); } catch (e) { /* noop */ } }
    return true;
  }

  function restart() {
    collected.clear();
    for (let i = 0; i < N; i++) collectAt[i] = -1;
    count = 0; complete = false;
    save();
    refreshChip();
    showToast('🔄 스탬프 투어를 다시 시작했습니다 (0/' + N + ')', 2000);
    return true;
  }

  restartBtn.addEventListener('click', (ev) => { ev.preventDefault(); ev.stopPropagation(); restart(); });

  load();
  refreshChip();

  // ── 프레임 갱신 ────────────────────────────────────────────────────────────
  let ringVisible = 0;
  function update(dt, t, player, active) {
    lastCollectT = t;
    // 자동 획득 판정 — 걷기 모드에서 플레이어가 반경 안에 들어오면
    if (active && player) {
      for (let i = 0; i < N; i++) {
        if (collected.has(STAMP_SPOTS[i].id)) continue;
        const s = STAMP_SPOTS[i];
        const d = Math.hypot(player.x - s.x, player.z - s.z);
        if (d <= s.r && Math.abs(player.y - s.y) <= STAMP_VERTICAL_TOL) {
          collect(s.id, t);
        }
      }
    }
    ringVisible = 0;
    for (let i = 0; i < N; i++) {
      const s = STAMP_SPOTS[i];
      const got = collected.has(s.id);
      let scale = 1, yOff = 0, spin = 0, alpha = 1;
      if (got) {
        const at = collectAt[i];
        const age = at > 0 ? Math.max(0, t - at) : 99;
        if (age < 0.75) { scale = 1 + age * 2.2; alpha = Math.max(0, 1 - age / 0.75); yOff = age * 0.8; }
        else { scale = 0; alpha = 0; }
      } else {
        yOff = Math.sin(t * 2.2 + i * 1.1) * 0.14;
        spin = t * 0.7 + i;
        scale = 1 + Math.sin(t * 3.1 + i) * 0.045;
      }
      // 링 (지면 +1.05 m)
      _p.set(s.x, s.y + 1.05 + yOff, s.z);
      _e.set(0, spin, 0);
      _q.setFromEuler(_e);
      _s.set(scale, scale, scale);
      _m.compose(_p, _q, _s);
      rings.setMatrixAt(i, _m);
      _e.set(0, -spin * 1.4, 0); _q.setFromEuler(_e);
      _s.set(scale * 0.98, scale * 0.98, scale * 0.98);
      _m.compose(_p, _q, _s);
      rings2.setMatrixAt(i, _m);
      // 빛기둥
      _p.set(s.x, s.y + 0.03 + yOff * 0.3, s.z);
      _e.set(0, spin * 0.5, 0); _q.setFromEuler(_e);
      _s.set(scale, scale * (0.9 + 0.08 * Math.sin(t * 2.4 + i)), scale);
      _m.compose(_p, _q, _s);
      beams.setMatrixAt(i, _m);
      // 인스턴스 색 — 미획득 시안(골드 내부링), 획득 직후 골드 버스트
      if (got && alpha > 0) {
        rings.setColorAt(i, col.setHex(GOLD)); rings2.setColorAt(i, col.setHex(GOLD)); beams.setColorAt(i, col.setHex(GOLD));
      } else if (!got) {
        const pulse = 0.82 + 0.18 * Math.sin(t * 3.4 + i * 1.7);
        rings.setColorAt(i, col.setRGB(0.31 * pulse, 0.95 * pulse, 1.0 * pulse));
        rings2.setColorAt(i, col.setRGB(1.0 * pulse, 0.82 * pulse, 0.36 * pulse));
        beams.setColorAt(i, col.setRGB(0.30 * pulse, 0.88 * pulse, 1.0 * pulse));
      }
      if (!got || alpha > 0) ringVisible++;
      // 스파클
      for (let k = 0; k < SPARKS; k++) {
        const o = (i * SPARKS + k) * 3;
        if (got) { sparkPos[o] = 0; sparkPos[o + 1] = -999; sparkPos[o + 2] = 0; continue; }
        const a = t * 1.6 + k * 0.628 + i * 0.9;
        const rr = 1.2 + 0.65 * ((k * 7) % 5) / 5;
        sparkPos[o] = s.x + Math.cos(a) * rr;
        sparkPos[o + 1] = s.y + 0.5 + 1.6 * ((k * 3) % 7) / 7 + Math.sin(t * 3.0 + k) * 0.12;
        sparkPos[o + 2] = s.z + Math.sin(a) * rr;
      }
    }
    rings.instanceMatrix.needsUpdate = true;
    rings2.instanceMatrix.needsUpdate = true;
    beams.instanceMatrix.needsUpdate = true;
    if (rings.instanceColor) rings.instanceColor.needsUpdate = true;
    if (rings2.instanceColor) rings2.instanceColor.needsUpdate = true;
    if (beams.instanceColor) beams.instanceColor.needsUpdate = true;
    sparkGeo.attributes.position.needsUpdate = true;
  }

  function snapshot() {
    return {
      ready: true, total: N, count, collected: Array.from(collected), complete,
      chipText: chipText.textContent, chipVisible: true,
      restartPresent: !!restartBtn, toastText: lastToast, toastHidden: toast.hidden,
      storageKey: STAMP_STORAGE_KEY, ringVisible,
      spots: STAMP_SPOTS.map((s) => ({ id: s.id, label: s.label, x: s.x, z: s.z, y: s.y, r: s.r, collected: collected.has(s.id) })),
    };
  }

  return { group, rings, rings2, beams, sparks, chip, toast, restartBtn, update, snapshot, restart, collect, spots: STAMP_SPOTS, storageKey: STAMP_STORAGE_KEY };
}
