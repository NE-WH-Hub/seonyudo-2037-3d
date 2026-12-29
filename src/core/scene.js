// 선유도 v2 — 1단계 지형·좌표 뼈대 씬 (Three.js, 외부 빌드 없음)
// Renderer · 태양/반구광 · 부드러운 원경 안개 · OrbitControls · 가이드 토글
// 카메라 프리셋 + #cam= / #spawn= 해시 · window.__SY_STATS() / window.__SY_HEIGHT(x,z)

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  DATUM, KEL, MWL_EL, HWL_EL, WATER_Y, RIVER_BED_Y, elFromY, inWorld,
} from '../config/datum.js';
import { ANCHORS } from '../config/anchors.js';
import {
  configureGrounds, getAllGroundDefs, getGroundDef, getGroundHeight, getZoneAt,
  getFieldAt, getBandAt, ZONE_RIVER,
} from '../terrain/heightQuery.js';
import { buildIsland } from '../terrain/island.js';
import { buildSouthBank } from '../terrain/southBank.js';
import { buildNorthBank } from '../terrain/northBank.js';
import { buildRiver } from '../terrain/river.js';
import { createContours, createMarkers, updateLabelScale } from './guides.js';
import { createHud } from '../ui/hud.js';
import { buildSeonyugyo } from '../bridges/seonyugyo.js';
import { buildSeonyuDeck } from '../bridges/seonyuDeck.js';
import { buildYanghwaBridge } from '../bridges/yanghwaBridge.js';
import { buildBridgeSummary } from '../bridges/bridgeGeometry.js';

export const CAMERA_PRESETS = [
  { id: 'topdown', label: '전체 탑다운', position: [50, 3650, 28], target: [50, 0, 25], fov: 38 },
  { id: 'iso', label: '아이소메트릭', position: [690, 600, 880], target: [-15, 0, -35], fov: 40 },
  { id: 'shore', label: '선유도 호안·단면', position: [-25, 42, 237], target: [40, 7, 136], fov: 38 },
  { id: 'park', label: '양화한강공원', position: [45, 42, 330], target: [-77, 7, 381], fov: 40 },
  { id: 'north', label: '북측 수변', position: [366, 78, -466], target: [466, 7, -572], fov: 40 },
  // ── 2단계 교량·전망대 검수 프리셋 ──
  { id: 'seonyugyo', label: '선유교 아치', position: [-392, 28, -78], target: [-274, 8.5, -3], fov: 40 },
  { id: 'observatory', label: '전망대·하강로', position: [-118, 74, -42], target: [-196, 15, -98], fov: 42 },
  { id: 'yanghwa', label: '양화대교·포켓', position: [298, 168, 300], target: [243, 12, 140], fov: 40 },
];

const DEFAULT_TOGGLES = { grid: true, contours: true, markers: true, zoneColor: true };

const ZONE_LABEL_KO = {
  walkway: '산책로', slope: '식생 사면', plateau: '공원 상부 평탄면',
  park: '둔치 평탄면', waterfront: '수변 둔치', embankment: '제방 사면', city: '도심 지반',
};

function buildAnnotations() {
  const SG = ANCHORS.seonyugyo, YB = ANCHORS.yanghwaBridge, OB = ANCHORS.observatory, CP = ANCHORS.checkpoint;
  return [
    { x: SG.far[0], z: SG.far[1], label: '선유교 far', kind: 'bridge', priority: 62 },
    { x: SG.south[0], z: SG.south[1], label: '선유교 남단', kind: 'bridge', priority: 72 },
    { x: SG.archSpringSouth[0], z: SG.archSpringSouth[1], label: '아치 남 스프링', kind: 'bridge', priority: 78 },
    { x: SG.archCenter[0], z: SG.archCenter[1], label: '아치 중심 (수로)', kind: 'bridge', priority: 100 },
    { x: SG.archSpringNorth[0], z: SG.archSpringNorth[1], label: '아치 북 스프링', kind: 'bridge', priority: 76 },
    { x: SG.north[0], z: SG.north[1], label: '선유교 북단', kind: 'bridge', priority: 74 },
    { x: OB.center[0], z: OB.center[1], label: '선유도전망대', kind: 'facility', priority: 88 },
    { x: CP.center[0], z: CP.center[1], label: '수도양화검문소', kind: 'facility', priority: 92 },
    { x: YB.osmNorthEnd[0], z: YB.osmNorthEnd[1], label: '양화대교 북단', kind: 'bridge', priority: 66 },
    { x: YB.southEastEnd[0], z: YB.southEastEnd[1], label: '양화대교 남단', kind: 'bridge', priority: 64 },
    { x: YB.subway2North[0], z: YB.subway2North[1], label: '2호선 북안', kind: 'bridge', priority: 60 },
    { x: ANCHORS.origin[0], z: ANCHORS.origin[1], label: '원점 (0,0)', kind: 'origin', height: 12.0, priority: 86 },
  ];
}

export async function boot() {
  window.__SY_ERRORS = window.__SY_ERRORS || [];
  const canvas = document.getElementById('scene');
  const hudRoot = document.getElementById('hud');
  const groundsUrl = new URL('src/data/grounds.json', window.location.href);
  const res = await fetch(groundsUrl, { cache: 'no-store' });
  if (!res.ok) throw new Error(`grounds.json 로드 실패 (HTTP ${res.status})`);
  const groundsData = await res.json();
  configureGrounds(groundsData);
  const app = createApp({ canvas, hudRoot, groundsUrl: groundsUrl.href });
  window.__SY_APP = app;
  return app;
}

export function createApp({ canvas, hudRoot, groundsUrl }) {
  // ── Renderer ────────────────────────────────────────────────────────────
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  // 그림자 맵은 2 km 월드에서 texel 간섭(대형 삼각형 아티팩트)이 생겨 비활성화 —
  // 부감·단면의 입체감은 방향광 법선 셰이딩과 등고선으로 살린다.
  renderer.shadowMap.enabled = false;

  const scene = new THREE.Scene();
  const SKY = new THREE.Color('#e9eef2');
  scene.background = SKY;
  scene.fog = new THREE.FogExp2(SKY, 0.000075);

  const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 1.0, 9000);
  camera.position.fromArray(CAMERA_PRESETS.find((p) => p.id === 'iso').position);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.fromArray(CAMERA_PRESETS.find((p) => p.id === 'iso').target);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.maxPolarAngle = Math.PI * 0.495;
  controls.minDistance = 6;
  controls.maxDistance = 5200;
  controls.zoomSpeed = 0.9;
  controls.rotateSpeed = 0.65;
  controls.panSpeed = 0.9;
  controls.update();

  // ── Lights ──────────────────────────────────────────────────────────────
  const hemi = new THREE.HemisphereLight('#ffffff', '#b8b1a2', 0.82);
  hemi.position.set(0, 600, 0);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight('#fff3df', 2.5);
  sun.position.set(-700, 620, 320);
  sun.target.position.set(0, 0, 0);
  sun.castShadow = false;
  scene.add(sun, sun.target);

  scene.add(new THREE.AmbientLight('#ffffff', 0.10));

  // ── Terrain (지반 A · B · B′ · C) ────────────────────────────────────────
  const defs = getAllGroundDefs();
  const terrain = new THREE.Group();
  terrain.name = 'terrain-grounds';
  const gA = buildIsland(defs.find((d) => d.id === 'A_seonyudo'));
  const gS = buildSouthBank(defs);
  const gN = buildNorthBank(defs.find((d) => d.id === 'C_north_bank'));
  terrain.add(gA, gS, gN);
  scene.add(terrain);

  // ── River ───────────────────────────────────────────────────────────────
  const river = buildRiver();
  scene.add(river);

  // ── Bridges (2단계: 선유교 · 전망대·하강로 · 양화대교) ─────────────────────
  const bridges = new THREE.Group();
  bridges.name = 'bridges-stage2';
  bridges.add(buildSeonyugyo(), buildSeonyuDeck(), buildYanghwaBridge());
  scene.add(bridges);
  window.__SY_BRIDGES = buildBridgeSummary();

  // ── Guides ──────────────────────────────────────────────────────────────
  const contours = createContours(defs);
  const annotations = buildAnnotations();
  const markers = createMarkers(annotations);
  scene.add(contours, markers);

  const groundMeshes = [], skirtMeshes = [];
  terrain.traverse((o) => {
    if (!o.isMesh) return;
    if (o.userData.kind === 'ground') groundMeshes.push(o);
    if (o.userData.kind === 'skirt') skirtMeshes.push(o);
  });

  // ── App state ───────────────────────────────────────────────────────────
  const state = { ...DEFAULT_TOGGLES };
  let activePreset = null;
  let camTween = null;
  let pointerOverHud = false;

  function applyColorMode() {
    const zone = state.zoneColor;
    for (const m of groundMeshes) {
      const arr = zone ? m.userData.colZone : m.userData.colClay;
      m.geometry.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    }
    for (const m of skirtMeshes) {
      m.material.color.set(zone ? m.userData.skirtZone : m.userData.skirtClay);
    }
  }
  function applyVisibility() {
    river.userData.setGrid(state.grid); // 20m/100m 격자는 수면 셰이더가 직접 그린다
    contours.visible = state.contours;
    markers.visible = state.markers;
  }

  // ── HUD ─────────────────────────────────────────────────────────────────
  let hud = null;
  function setPreset(id, instant = false) {
    const p = CAMERA_PRESETS.find((x) => x.id === id);
    if (!p) return false;
    activePreset = id;
    hud && hud.setActivePreset(id);
    const toPos = new THREE.Vector3().fromArray(p.position);
    const toTarget = new THREE.Vector3().fromArray(p.target);
    if (instant) {
      camTween = null;
      camera.position.copy(toPos);
      controls.target.copy(toTarget);
      camera.fov = p.fov;
      camera.updateProjectionMatrix();
      controls.enabled = true;
      controls.update();
    } else {
      camTween = {
        t0: performance.now(), dur: 650,
        fromPos: camera.position.clone(), toPos,
        fromTarget: controls.target.clone(), toTarget,
        fromFov: camera.fov, toFov: p.fov,
      };
      controls.enabled = false;
    }
    return true;
  }

  function toggle(id) {
    if (!(id in state)) return;
    state[id] = !state[id];
    applyVisibility();
    applyColorMode();
    hud && hud.setToggleState(state);
  }

  const fmt = (v) => (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(1);
  function describePoint(x, z) {
    const zone = getZoneAt(x, z);
    const y = zone === ZONE_RIVER ? WATER_Y : getGroundHeight(x, z);
    const el = elFromY(y);
    let label;
    if (zone === ZONE_RIVER) {
      label = '한강 수로 · 수면 (M.W.L EL +2.50)';
    } else {
      const def = getGroundDef(zone);
      const band = getBandAt(x, z, zone);
      label = `지반 ${def.code} · ${def.name} · ${ZONE_LABEL_KO[band] || band}`;
    }
    return { x, z, y, el, zone, label };
  }
  function updateReadout(x, z) {
    if (!hud || !Number.isFinite(x) || !Number.isFinite(z)) return;
    hud.setReadout(describePoint(x, z));
  }

  hud = createHud({
    root: hudRoot,
    presets: CAMERA_PRESETS.map((p) => ({ id: p.id, label: p.label })),
    toggles: [
      { id: 'grid', label: '격자' },
      { id: 'contours', label: '등고선' },
      { id: 'markers', label: '검수 핀' },
      { id: 'zoneColor', label: '구역색' },
    ],
    onPreset: (id) => setPreset(id, false),
    onToggle: (id) => toggle(id),
    onHoverChange: (v) => { pointerOverHud = v; },
  });
  hud.setToggleState(state);
  applyVisibility();
  applyColorMode();

  // ── Pointer readout (raycast) ───────────────────────────────────────────
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const pickables = [...groundMeshes, river.userData.water];
  function onPointerMove(ev) {
    if (pointerOverHud) return;
    const rect = renderer.domElement.getBoundingClientRect();
    ndc.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
    ndc.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(ndc, camera);
    const hits = raycaster.intersectObjects(pickables, false);
    if (hits.length > 0 && inWorld(hits[0].point.x, hits[0].point.z)) {
      updateReadout(hits[0].point.x, hits[0].point.z);
    }
  }
  renderer.domElement.addEventListener('pointermove', onPointerMove);
  updateReadout(ANCHORS.origin[0], ANCHORS.origin[1]);

  controls.addEventListener('start', () => {
    if (activePreset) { activePreset = null; hud.setActivePreset(null); }
    camTween = null;
    controls.enabled = true;
  });

  // ── Hash: #cam=px,py,pz,tx,ty,tz · #spawn=x,z,yaw ───────────────────────
  function applyHash() {
    const raw = decodeURIComponent((location.hash || '').slice(1));
    if (!raw) return false;
    let applied = false;
    for (const kv of raw.split('&')) {
      const idx = kv.indexOf('=');
      if (idx < 0) continue;
      const key = kv.slice(0, idx), val = kv.slice(idx + 1);
      const n = val.split(',').map(Number);
      if (key === 'cam' && n.length >= 6 && n.slice(0, 6).every(Number.isFinite)) {
        camTween = null; controls.enabled = true;
        camera.position.set(n[0], n[1], n[2]);
        controls.target.set(n[3], n[4], n[5]);
        camera.fov = 40;
        camera.updateProjectionMatrix();
        controls.update();
        activePreset = null; hud.setActivePreset(null);
        updateReadout(n[3], n[5]);
        applied = true;
      } else if (key === 'spawn' && n.length >= 2 && Number.isFinite(n[0]) && Number.isFinite(n[1])) {
        const x = n[0], z = n[1], yaw = (Number.isFinite(n[2]) ? n[2] : 0) * Math.PI / 180;
        const y = getGroundHeight(x, z);
        camTween = null; controls.enabled = true;
        camera.position.set(x, y + 1.75, z);
        controls.target.set(x + Math.sin(yaw) * 120, y + 1.75 - 7, z - Math.cos(yaw) * 120);
        camera.fov = 58;
        camera.updateProjectionMatrix();
        controls.update();
        activePreset = null; hud.setActivePreset(null);
        updateReadout(x, z);
        applied = true;
      }
    }
    return applied;
  }

  window.addEventListener('hashchange', () => { applyHash(); });

  // ── Debug hooks ─────────────────────────────────────────────────────────
  window.__SY_HEIGHT = (x, z) => {
    const zone = getZoneAt(x, z);
    const y = zone === ZONE_RIVER ? WATER_Y : getGroundHeight(x, z);
    return {
      x, z, zone, y,
      el: elFromY(y),
      band: zone === ZONE_RIVER ? 'water' : getBandAt(x, z, zone),
      field: zone === ZONE_RIVER ? null : getFieldAt(x, z, zone),
      bedY: RIVER_BED_Y,
    };
  };

  window.__SY_STATS = () => {
    const info = renderer.info;
    const grounds = groundMeshes.map((m) => ({
      id: m.userData.groundId,
      code: m.userData.code,
      label: m.userData.label,
      vertices: m.geometry.attributes.position.count,
      triangles: m.geometry.index ? m.geometry.index.count / 3 : m.geometry.attributes.position.count / 3,
      passes: m.userData.stats.passes,
      straddle: m.userData.stats.straddle,
      yMin: +m.userData.stats.yMin.toFixed(3),
      yMax: +m.userData.stats.yMax.toFixed(3),
    }));
    const skirts = skirtMeshes.map((m) => ({
      id: m.userData.groundId, triangles: m.userData.triangles,
    }));
    return {
      version: 'v2-stage2-bridges',
      ready: true,
      groundsUrl,
      datum: {
        unit: DATUM.unit, kEL: KEL, MWL_EL, HWL_EL, waterY: WATER_Y, riverBedY: RIVER_BED_Y,
        world: DATUM.world,
      },
      renderer: {
        calls: info.render.calls,
        triangles: info.render.triangles,
        lines: info.render.lines,
        points: info.render.points,
        geometries: info.memory.geometries,
        textures: info.memory.textures,
        pixelRatio: renderer.getPixelRatio(),
        size: [renderer.domElement.width, renderer.domElement.height],
      },
      grounds,
      skirts,
      bridges: {
        mounted: bridges.children.length,
        seonyugyo: window.__SY_BRIDGES.seonyugyo,
        observatory: window.__SY_BRIDGES.observatory,
        yanghwa: window.__SY_BRIDGES.yanghwa,
      },
      guides: {
        grid: state.grid,
        contours: contours.visible,
        contourCells: contours.userData.cells,
        markers: markers.visible,
        markerCount: annotations.length,
        zoneColor: state.zoneColor,
      },
      camera: {
        position: camera.position.toArray().map((v) => +v.toFixed(2)),
        target: controls.target.toArray().map((v) => +v.toFixed(2)),
        fov: camera.fov,
        activePreset,
      },
      errors: (window.__SY_ERRORS || []).length,
    };
  };

  window.__SY_PRESET = (id) => setPreset(id, false);
  window.__SY_TOGGLE = (id, value) => {
    if (!(id in state)) return state;
    if (typeof value === 'boolean') state[id] = value; else state[id] = !state[id];
    applyVisibility(); applyColorMode(); hud.setToggleState(state);
    return { ...state };
  };

  // ── Initial camera / hash ───────────────────────────────────────────────
  if (!applyHash()) setPreset('iso', true);

  // ── Loop ────────────────────────────────────────────────────────────────
  const clock = new THREE.Clock();
  let frames = 0;
  function animate(now) {
    requestAnimationFrame(animate);
    const t = clock.getElapsedTime();
    river.userData.update(t);

    if (camTween) {
      const k = Math.min(1, (now - camTween.t0) / camTween.dur);
      const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      camera.position.lerpVectors(camTween.fromPos, camTween.toPos, e);
      controls.target.lerpVectors(camTween.fromTarget, camTween.toTarget, e);
      camera.fov = camTween.fromFov + (camTween.toFov - camTween.fromFov) * e;
      camera.updateProjectionMatrix();
      if (k >= 1) { camTween = null; controls.enabled = true; }
    }

    controls.update();
    if (markers.visible) updateLabelScale(markers.userData.labels, camera, renderer.domElement.clientWidth, renderer.domElement.clientHeight);
    renderer.render(scene, camera);
    frames++;
    if (frames % 30 === 0) {
      const r = renderer.info.render;
      let triGround = 0;
      for (const m of groundMeshes) triGround += m.geometry.index ? m.geometry.index.count / 3 : 0;
      hud.setStatsText(`draw calls ${r.calls} · frame tris ${(r.triangles / 1000).toFixed(1)}k · 지형 ${(triGround / 1000).toFixed(1)}k tris`);
    }
  }
  requestAnimationFrame(animate);

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(window.innerWidth, window.innerHeight, false);
  });

  return {
    scene, camera, renderer, controls,
    setPreset, toggle, describePoint, applyHash,
    get frames() { return frames; },
  };
}
