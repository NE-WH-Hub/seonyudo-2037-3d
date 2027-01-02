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
  getFieldAt, getBandAt, getIslandFillExtra, ZONE_RIVER,
} from '../terrain/heightQuery.js';
import { buildIsland } from '../terrain/island.js';
import { buildSouthBank } from '../terrain/southBank.js';
import { buildNorthBank } from '../terrain/northBank.js';
import { buildRiver } from '../terrain/river.js';
import { createContours, createMarkers, updateLabelScale } from './guides.js';
import { createHud } from '../ui/hud.js';
import { createEditorPanel } from '../ui/editorPanel.js';
import { buildSeonyugyo } from '../bridges/seonyugyo.js';
import { buildSeonyuDeck } from '../bridges/seonyuDeck.js';
import { buildYanghwaBridge } from '../bridges/yanghwaBridge.js';
import { buildBridgeSummary } from '../bridges/bridgeGeometry.js';
import { loadStage3Assets } from '../assets/assetLoader.js';
import { createStage3Materials } from '../materials/pbrLibrary.js';
import { createEnvironment } from './environment.js';
import { createSurfaceMaterial } from '../terrain/terrainCore.js';
import { buildBuildings, buildBuildingsLayout, buildBuildingsSummary } from '../buildings/index.js';
import { buildLandscape } from '../landscape/index.js';
import { buildTrails } from '../landscape/trails.js';
import { buildSeonyugyoLayout } from '../bridges/bridgeGeometry.js';
import { createAtmosphere } from '../experience/atmosphere.js';
import { createWalker } from '../experience/walker.js';
import { createMinimap } from '../experience/minimap.js';
import { getWalkSurface, getWalkHeight, WALK_LIMITS } from '../experience/walkSurface.js';
import { PLACES, getPlace, DEFAULT_WALK_SPAWN } from '../experience/places.js';
import { createFutureWorld, INTERIORS } from '../future/index.js';
import { createGameWorld } from '../game/index.js';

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
  // ── 3단계 건물·조경 검수 프리셋 ──
  { id: 's3top', label: 'S3 전체 탑다운', position: [24, 780, 64], target: [24, 0, 6], fov: 38 },
  { id: 's3story', label: '이야기관·녹색기둥', position: [172, 64, 96], target: [80, 15.5, 29], fov: 42 },
  { id: 's3purify', label: '수질정화원·온실', position: [266, 88, 156], target: [182, 14.5, 86], fov: 42 },
  { id: 's3checkpoint', label: '검문소·양화대교', position: [236.0, 40.0, 152.0], target: [256.5, 19.5, 173.5], fov: 46 },
  { id: 's3hero', label: 'S3 히어로(선유교·전망대)', position: [-340, 26, 42], target: [-226, 11, -62], fov: 44 },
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
  await app.initStage3();
  return app;
}

export function createApp({ canvas, hudRoot, groundsUrl }) {
  // ── Renderer ────────────────────────────────────────────────────────────
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  let qualityScale = 1.0;
  const basePixelRatio = () => Math.min(window.devicePixelRatio || 1, 1.5);
  const applyPixelRatio = () => {
    renderer.setPixelRatio(basePixelRatio() * qualityScale);
    renderer.setSize(window.innerWidth, window.innerHeight, false);
  };
  applyPixelRatio();
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  // 그림자 맵은 2 km 월드에서 texel 간섭(대형 삼각형 아티팩트)이 생겨 비활성화 —
  // 부감·단면의 입체감은 방향광 법선 셰이딩과 등고선으로 살린다.
  renderer.shadowMap.enabled = false;

  const scene = new THREE.Scene();
  // 3단계 대기·조명: 절차적 스카이돔 + PMREM 환경맵 + 태양/반구광 + 거리 안개
  const env = createEnvironment(scene, renderer);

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

  // ── Bridges (2단계: 선유교 · 전망대·하강로 · 양화대교) — 3단계 PBR 재질로 initStage3 에서 마운트 ──
  const bridges = new THREE.Group();
  bridges.name = 'bridges-stage2';
  scene.add(bridges);
  // 교량·전망대 그룹 참조 (다리 편집 탭은 제거됨 — 항상 anchors 기본값 그대로)
  const bridgeRefs = { seonyugyo: null, observatory: null };
  let editor = null;

  // ── 3단계 상태 ────────────────────────────────────────────────────────────
  const stage3 = {
    ready: false, assets: null, matLib: null,
    buildings: null, landscape: null, buildingsLayout: null,
    buildingsSummary: null, landscapeSummary: null,
    counts: { buildings: 0, landscapeMeshes: 0, pvModules: 0, pillars: 0 },
  };

  async function initStage3() {
    try {
      const assets = await loadStage3Assets(renderer, window.location.href);
      stage3.assets = assets.stats;
      (assets.stats.errors || []).forEach((e) => window.__SY_ERRORS.push('assets: ' + e));
      const matLib = createStage3Materials(assets.textures, env.envTexture);
      stage3.matLib = matLib;
      const M = matLib.M;

      // 지반 표면 재질 → CC0 PBR 텍스처 블렌딩 재질로 교체 (기하·정점색 계약 유지)
      const terrainMat = createSurfaceMaterial(assets.textures);
      for (const m of groundMeshes) { m.material = terrainMat; }
      applyColorMode();

      // 2단계 교량·전망대 → CC0 PBR 재질 업그레이드 마운트 (편집 오버라이드 없음 — 기본값 그대로)
      bridgeRefs.seonyugyo = buildSeonyugyo(matLib);
      bridgeRefs.observatory = buildSeonyuDeck(matLib);
      bridges.add(bridgeRefs.seonyugyo, bridgeRefs.observatory, buildYanghwaBridge(matLib));
      window.__SY_BRIDGES = buildBridgeSummary();

      // 3단계 건물·정원 + 조경·식생
      const L = buildBuildingsLayout();
      stage3.buildingsLayout = L;
      const b = buildBuildings(M, L);
      stage3.buildings = b;
      stage3.buildingsSummary = b.summary;
      scene.add(b.group);
      // 저장된 건물 편집 오프셋(Δx·Δz·Δy·yaw) 적용 — 오프셋 0 이면 기존 좌표·회전 그대로
      if (editor) editor.refresh();

      const land = buildLandscape(L, assets.models, M);
      stage3.landscape = land;
      stage3.landscapeSummary = land.summary;
      scene.add(land.group);

      // 3.5단계: 섬 전체 산책로망 — 조경 레이아웃이 계산한 산책로(정리 이동 반영)를 그대로 전개
      const trailBuild = buildTrails(land.trails, M);
      stage3.trails = trailBuild;
      scene.add(trailBuild.group);
      const TT = land.trails.totals;
      const trailCounts = { objects: 0, instanced: 0 };
      trailBuild.group.traverse((o) => { if (o.isInstancedMesh) trailCounts.instanced += 1; else if (o.isMesh) trailCounts.objects += 1; });
      window.__SY_TRAILS = {
        ready: true,
        count: TT.count,
        totalLengthM: TT.length,
        byKind: TT.byKind,
        hierarchy: [
          { kind: 'main', label: '중앙 주 산책로', widthM: 4.2, range: '4.0–4.5', surface: '화강암 판석', curb: '화강암 연석 0.10 m' },
          { kind: 'river', label: '외곽 수변 산책로', widthM: 3.1, range: '2.8–3.2', surface: '황토·마사토', curb: '화강암 연석 0.10 m' },
          { kind: 'spur', label: '시설 연결 지선', widthM: 2.9, range: '2.4–3.2', surface: '마사토(시설 앞 판석)', curb: '없음(흙 어깨)' },
          { kind: 'lower', label: '하부 강변 일주 산책로', widthM: 3.3, range: '3.0–3.6', surface: '노출 콘크리트 판', curb: '화강암 연석 0.10 m' },
          { kind: 'grid', label: '정원·광장 격자 산책로', widthM: 2.1, range: '2.0–3.0', surface: '화강암 판석 / 마사토', curb: '화강암 연석 0.08 m' },
          { kind: 'ramp', label: '북측 강변 콘크리트 경사로', widthM: 4.8, range: '4.0–5.0', surface: '노출 콘크리트 연속 경사면', curb: '화강암 연석 0.16 m + 난간' },
        ],
        trails: land.trails.trails.map((t) => ({
          id: t.id, kind: t.kind, length: t.length, width: t.width, closed: t.closed, surface: t.surface,
          start: t.start, end: t.end, gaps: t.gaps.length, stations: t.stations.length,
          minField: t.minField, maxFill: t.maxFill,
        })),
        junctions: land.trails.junctions.map((j) => ({ id: j.id, x: j.x, z: j.z, kind: j.kind, label: j.label, trails: j.trailIds })),
        openings: TT.openingCount,
        terrainHug: {
          floatMaxM: 0, penetrationMaxM: 0, liftMain: 0.16, liftRiver: 0.10, liftSpur: 0.09,
          note: '상면 = 횡단 최고 지반 + lift, 각 변 하부 = 그 변 지반 − 0.35 (매립)',
        },
        clearance: {
          moved: Object.fromEntries(Object.entries(land.summary.trailMoves || {}).map(([k, v]) => [k, v.length])),
          movedDetail: land.summary.trailMoves,
          unresolved: land.summary.trailUnresolved,
        },
        facilityLinks: {
          storyHall: 'spurStoryHall', greenPillars: 'spurGreenPillars', timeGarden: 'spurTimeGarden+spurTimeGardenSE',
          seonyujeongStairFoot: 'spurSeonyujeong', cafeteriaEntrance: 'spurCafeteria', greenhouse1: 'spurGreenhouse',
          restroom: 'spurRestroom', obsRampLanding: 'spurObsRamp', obsStairFoot: 'spurObsStair',
          gateWalkStairFoot: 'spurCheckpoint', birdHide: 'spurCheckpoint → gateWalk → cpLink → eastLoop(2단계) → 조류관찰대 데크',
          seonyudoPier: 'northRamp → 호안 수변 산책로(y 0.70) → 접속 도교 2줄 → 선유도선착장 부잔교',
        },
        // v3.9.2 → v3.6: 북측 강변 콘크리트 경사로(노란색 '내려가는 길') + 선유도선착장(빨간색 스케치)
        northRamp: (() => {
          const rt = land.trails.trails.find((t) => t.kind === 'ramp');
          return {
            id: 'northRamp', kind: 'ramp', widthM: 4.8, lengthM: rt ? rt.length : 0,
            start: rt ? rt.start : null, end: rt ? rt.end : null,
            note: '외곽 수변 산책로(riverLoop) → 사면 → 호안 수변 산책로(y 0.70) · 노출 콘크리트 연속 경사면(단차 0) + 연석 0.16 m·난간·콘크리트 어깨',
          };
        })(),
        // v3.6: 정원 격벽 교행 덱 · 계단 · 장애인주차장
        stage36: {
          wallDecks: land.trails.wallDecks.map((d) => ({ id: d.id, garden: d.garden, topY: d.topY, len: d.len, width: d.width })),
          steps: land.trails.steps.length,
          parking: land.trails.parking ? { id: land.trails.parking.id, center: land.trails.parking.center, rot: land.trails.parking.rot, bays: land.trails.parking.bays.count, bollards: land.trails.parking.bollards.length } : null,
        },
        pier: land.trails.pier ? {
          id: land.trails.pier.id, name: land.trails.pier.name,
          dock: { center: land.trails.pier.dock.center, rot: land.trails.pier.dock.rot, lengthM: land.trails.pier.dock.length, widthM: land.trails.pier.dock.width, deckY: land.trails.pier.dock.deckY },
          bridges: land.trails.pier.bridges.map((b) => ({ id: b.id, label: b.label, start: b.start, end: b.end, lengthM: b.length, widthM: b.width, deckYShore: b.deckYShore, deckYDock: b.deckYDock })),
          openings: land.trails.pier.openings.length,
          counts: land.trails.pier.counts,
          signs: [land.trails.pier.dockSign.title, land.trails.pier.shoreSign.title],
        } : null,
        draw: { meshes: trailCounts.objects, instanced: trailCounts.instanced, triangles: trailBuild.summary.triangles },
      };

      stage3.counts = {
        buildings: b.group.children.length,
        landscapeGroups: land.group.children.length,
        pvModules: L.storyHall.pvCount,
        pillars: L.greenPillars.columnCount,
        trails: TT.count,
        trailLengthM: TT.length,
        trees: land.summary.treeCount,
        willows: land.summary.willowCount,
        reeds: land.summary.reedCount,
        shrubs: land.summary.shrubCount,
        benches: land.summary.benchCount,
        zones37: land.summary.zones37 ? land.summary.zones37.counts : null,
        totalTrees: land.summary.treeCount + (land.summary.zones37 ? land.summary.zones37.counts.trees : 0),
      };
      // v3.7: 전 구역(9개 구역) 실사 전수 조사 + 빈 공간 일괄 채우기 공개 훅
      window.__SY_ZONES37 = land.summary.zones37 ? Object.assign({ ready: true, version: 'v3.7' }, land.summary.zones37, { zone37Count: land.summary.zone37Count }) : null;
      stage3.ready = true;
      initExperience(land, land.layout, land.timeGardenWest, terrainMat);
      window.__SY_STAGE3 = {
        ready: true,
        assets: assets.stats,
        buildings: b.summary,
        landscape: land.summary,
        trails: window.__SY_TRAILS,
        counts: stage3.counts,
      };
    } catch (e) {
      window.__SY_ERRORS.push('stage3: ' + (e && e.message ? e.message : e));
      stage3.error = String(e && e.message ? e.message : e);
    }
  }

  // ── 4단계 체험 초기화 (3단계 조경·재질이 준비된 뒤 호출) ─────────────────────
  function initExperience(land, layoutResult, tgwBuild, terrainMat) {
    const tgw = land.timeGardenWest;
    const L = layoutResult;
    // 야간 불빛 위치: 가로등(기존 16 + 3.7 23기) · 석등(기존 2 + 확장 4) · 선유교 경관등
    const lightSources = [];
    for (const l of ((L.props && L.props.lamps) || [])) lightSources.push({ x: l.x, y: l.y + 3.62, z: l.z, color: [1.0, 0.86, 0.60] });
    for (const l of ((L.zones37 && L.zones37.lamps) || [])) lightSources.push({ x: l.x, y: l.y + 3.62, z: l.z, color: [1.0, 0.86, 0.60] });
    for (const l of ((L.zones37 && L.zones37.stoneLanterns) || [])) lightSources.push({ x: l.x, y: l.y + 1.52, z: l.z, color: [1.0, 0.82, 0.55] });
    for (const p of ((tgw && tgw.lightPoints) || [])) lightSources.push({ x: p[0], y: p[1], z: p[2], color: [1.0, 0.83, 0.56] });
    const pm = land.picnicMeadow;
    for (const p of ((pm && pm.lightPoints) || [])) lightSources.push({ x: p[0], y: p[1], z: p[2], color: [1.0, 0.85, 0.60] });
    try {
      const SG = buildSeonyugyoLayout();
      for (let i = 0; i < SG.archWalkSamples.length; i += 5) {
        const s = SG.archWalkSamples[i];
        lightSources.push({ x: s.x, y: s.y + 0.98, z: s.z, color: [1.0, 0.90, 0.72] });
      }
      const addSegLights = (a, b, y0, y1, step) => {
        const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const n = Math.max(1, Math.round(len / step));
        for (let k = 0; k <= n; k++) {
          const t = k / n;
          lightSources.push({ x: a[0] + (b[0] - a[0]) * t, y: y0 + (y1 - y0) * t + 0.98, z: a[1] + (b[1] - a[1]) * t, color: [1.0, 0.90, 0.72] });
        }
      };
      addSegLights(SG.existingBridge.start, SG.existingBridge.end, SG.existingBridge.y, SG.existingBridge.y, 9);
      addSegLights(SG.southApproach.start, SG.southApproach.end, SG.southApproach.y, SG.southApproach.y, 9);
      addSegLights(SG.northBridge.start, SG.northBridge.end, SG.northBridge.startY, SG.northBridge.endY, 8);
    } catch (e) { window.__SY_ERRORS.push('experience-lights: ' + (e && e.message ? e.message : e)); }
    try {
      atmosphere = createAtmosphere({
        scene, env, matLib: stage3.matLib, matLibM: stage3.matLib ? stage3.matLib.M : null,
        landscape: { group: land.group, timeGardenWest: tgw },
        picnicMeadow: pm,
        terrainMat,
        lightSources,
      });
      // env 가 river 수면 색조를 직접 받도록
      env.setWaterToneSink((tone) => river.userData.setTone(tone));
      exp.season = atmosphere.state.season; exp.timeOfDay = atmosphere.state.timeOfDay;
      if (hud) { hud.setSeason(exp.season); hud.setTimeOfDay(exp.timeOfDay); }
      // 5단계: 2037 미래형 확장(네온 스카이라인 · 드론/UAM · 홀로그램 · 실내 4곳 · 시대 토글)
      try {
        future = createFutureWorld({
          scene, camera, renderer, controls, walker, minimap,
          M: stage3.matLib ? stage3.matLib.M : null,
          getExpMode: () => exp.mode,
          setExpMode: (m) => setExpMode(m),
          toggleMinimap: (v) => toggleMinimap(v),
          onInteriorChange: (id) => { if (hud && hud.setInterior) hud.setInterior(id || null); },
        });
        window.__SY_FUTURE = future;
        if (hud) { hud.setEra(exp.era); hud.setInterior(null); }
        if (exp.pending && exp.pending.era) future.setEra(exp.pending.era);
        if (exp.pending && exp.pending.interior) future.enterInterior(exp.pending.interior);
      } catch (e) {
        window.__SY_ERRORS.push('future: ' + (e && e.message ? e.message : e));
      }
      applyPendingHash();
    } catch (e) {
      window.__SY_ERRORS.push('experience: ' + (e && e.message ? e.message : e));
    }
  }
  function applyPendingHash() {
    const pd = exp.pending;
    if (!pd) return;
    if (pd.season) setSeason(pd.season, true);
    if (pd.time) setTimeOfDay(pd.time, true);
    if (pd.era) setEra(pd.era);
    if (pd.interior && future && future.currentInterior() !== pd.interior) future.enterInterior(pd.interior);
    if (pd.clean) document.body.classList.toggle('clean-view', !!pd.clean);
    if (pd.minimap != null) toggleMinimap(pd.minimap);
    if (pd.camMode) setCamMode(pd.camMode);
    if (pd.weather) setWeather(pd.weather);
    if (pd.walk) {
      setExpMode('walk');
      walker.teleport(pd.walk.x, pd.walk.z, pd.walk.yawDeg, pd.walk.fromY);
      updateReadout(pd.walk.x, pd.walk.z);
    }
  }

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
  // ── 4단계 체험 상태 ──────────────────────────────────────────────────────
  let atmosphere = null, walker = null, minimap = null, future = null, game = null;
  const exp = { mode: 'orbit', season: 'summer', timeOfDay: 'day', minimap: true, era: '2037', camMode: '3rd', weather: 'clear', sound: false, pending: null };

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

  // ── 편집(🛠️ 편집) 카메라 이동·재빌드 훅 ────────────────────────────────────
  function flyToView(view) {
    if (!view || !view.position || !view.target) return false;
    const toPos = new THREE.Vector3().fromArray(view.position);
    const toTarget = new THREE.Vector3().fromArray(view.target);
    const toFov = Number.isFinite(view.fov) ? view.fov : 40;
    activePreset = null;
    if (hud) hud.setActivePreset(null);
    camTween = {
      t0: performance.now(), dur: view.dur || 650,
      fromPos: camera.position.clone(), toPos,
      fromTarget: controls.target.clone(), toTarget,
      fromFov: camera.fov, toFov,
    };
    controls.enabled = false;
    return true;
  }
  // (v3.8.1: 다리 편집 탭 제거 — 교량은 항상 anchors 기본값으로만 빌드하므로 rebuildBridge 는 없다)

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
      const fill = zone === 'A_seonyudo' ? getIslandFillExtra(x, z) : 0;
      label = `지반 ${def.code} · ${def.name} · ${fill > 0.05 ? '양화대교 성토 둔덕/사면' : (ZONE_LABEL_KO[band] || band)}`;
    }
    return { x, z, y, el, zone, label };
  }
  function updateReadout(x, z) {
    if (!hud || !Number.isFinite(x) || !Number.isFinite(z)) return;
    hud.setReadout(describePoint(x, z));
  }

  // ── 4단계: 체험 제어 함수 (모드·계절·시간대·미니맵·빠른 이동) ──────────────────
  function setExpMode(mode) {
    if (!walker) return exp.mode;
    if (future && future.isInteriorActive()) future.exitInterior(true);
    const m = walker.setMode(mode === 'walk' ? 'walk' : 'orbit');
    exp.mode = m;
    if (hud) hud.setMode(m);
    return m;
  }
  // 6단계(v6.0): 시점 전환 3인칭 ↔ 1인칭 · 탈것 탑승/하차
  function setCamMode(k) {
    const m = walker ? walker.setCamMode(k) : (k === '1st' ? '1st' : '3rd');
    exp.camMode = m;
    if (hud && hud.setCamMode) hud.setCamMode(m);
    return m;
  }
  function toggleCamMode() { return setCamMode(exp.camMode === '3rd' ? '1st' : '3rd'); }
  // v6.1: 날씨(맑음/비/눈) · WebAudio 사운드 토글
  function setWeather(key) {
    if (!game || !game.fx) { exp.pending = Object.assign({}, exp.pending, { weather: key }); return false; }
    const ok = game.setWeather(key);
    if (ok) { exp.weather = game.getWeather(); if (hud && hud.setWeather) hud.setWeather(exp.weather); }
    return ok;
  }
  function toggleSound(on) {
    if (!game || !game.sound) return exp.sound;
    const want = on == null ? !exp.sound : !!on;
    const v = game.setSound(want);
    exp.sound = !!v;
    if (hud && hud.setSound) hud.setSound(exp.sound);
    return exp.sound;
  }
  function toggleVehicle(kind) {
    if (!game) return null;
    const r = game.vehicles.toggle(kind);
    if (hud && hud.setVehicle) hud.setVehicle(game.vehicles.riding);
    return r;
  }
  function dismountVehicle() {
    if (!game) return null;
    const r = game.vehicles.dismount();
    if (hud && hud.setVehicle) hud.setVehicle(game.vehicles.riding);
    return r;
  }
  // 5단계: 시대 모드 토글 (2027 현재 ↔ 2037 미래 · 기본 2037)
  function setEra(key) {
    exp.era = key === '2027' ? '2027' : '2037';
    if (future) future.setEra(exp.era);
    if (hud) hud.setEra(exp.era);
    return exp.era;
  }
  function setSeason(key, instant) {
    if (!atmosphere) { exp.pending = Object.assign({}, exp.pending, { season: key }); return false; }
    const ok = atmosphere.setSeason(key, instant !== false);
    if (ok) { exp.season = key; if (hud) hud.setSeason(key); }
    return ok;
  }
  function setTimeOfDay(key, instant) {
    if (!atmosphere) { exp.pending = Object.assign({}, exp.pending, { time: key }); return false; }
    const ok = atmosphere.setTimeOfDay(key, instant !== false);
    if (ok) { exp.timeOfDay = key; if (hud) hud.setTimeOfDay(key); }
    return ok;
  }
  function travelTo(id) {
    const p = getPlace(id);
    if (!p) return false;
    if (future && future.isInteriorActive()) future.exitInterior(true);
    if (exp.mode === 'walk' && walker) {
      walker.teleport(p.walk.x, p.walk.z, p.walk.yawDeg, p.walk.fromY);
      updateReadout(p.walk.x, p.walk.z);
      return true;
    }
    // 조망 모드: 부드럽게 비행
    flyToView({ position: p.view.position, target: p.view.target, fov: p.view.fov, dur: 950 });
    updateReadout(p.view.target[0], p.view.target[2]);
    return true;
  }
  function toggleMinimap(v) {
    if (!minimap) return exp.minimap;
    const on = v == null ? !exp.minimap : !!v;
    exp.minimap = on;
    minimap.setVisible(on);
    if (hud) hud.setView('minimap', on);
    return on;
  }
  function onWalkerMode(m) { exp.mode = m; if (hud) hud.setMode(m); }

  hud = createHud({
    root: hudRoot,
    presets: CAMERA_PRESETS.map((p) => ({ id: p.id, label: p.label })),
    toggles: [
      { id: 'grid', label: '격자' },
      { id: 'contours', label: '등고선' },
      { id: 'markers', label: '검수 핀' },
      { id: 'zoneColor', label: '구역색' },
    ],
    experience: {
      modes: [{ id: 'orbit', label: '조망' }, { id: 'walk', label: '걷기' }],
      seasons: [{ id: 'spring', label: '봄' }, { id: 'summer', label: '여름' }, { id: 'autumn', label: '가을' }, { id: 'winter', label: '겨울' }],
      times: [{ id: 'morning', label: '아침' }, { id: 'day', label: '낮' }, { id: 'sunset', label: '노을' }, { id: 'night', label: '밤' }],
      views: [{ id: 'minimap', label: '미니맵' }],
      eras: [{ id: '2027', label: '2027 현재' }, { id: '2037', label: '2037 미래' }],
      interiors: INTERIORS.map((s) => ({ id: s.id, label: s.label })),
      onMode: (m) => setExpMode(m),
      onSeason: (k) => setSeason(k),
      onTime: (k) => setTimeOfDay(k),
      onView: (k) => { if (k === 'minimap') toggleMinimap(); },
      onEra: (k) => setEra(k),
      onInterior: (id) => { if (future) future.enterInterior(id); },
      camModes: [{ id: '3rd', label: '3인칭' }, { id: '1st', label: '1인칭' }],
      vehicles: [{ id: 'bike', label: '🚲 자전거 타기' }, { id: 'duck', label: '🦆 오리배 타기' }],
      onCamMode: (k) => setCamMode(k),
      getCamMode: () => exp.camMode,
      onVehicle: (k) => toggleVehicle(k),
      weathers: [{ id: 'clear', label: '☀️ 맑음' }, { id: 'rain', label: '🌧️ 비' }, { id: 'snow', label: '❄️ 눈' }],
      onWeather: (k) => setWeather(k),
      getWeather: () => exp.weather,
      sounds: true,
      onSound: (on) => toggleSound(on),
      getSound: () => exp.sound,
      getMode: () => exp.mode,
      getEra: () => exp.era,
    },
    onPreset: (id) => setPreset(id, false),
    onToggle: (id) => toggle(id),
    onHoverChange: (v) => { pointerOverHud = v; },
    onOpenChange: (isOpen) => { if (isOpen && editor) editor.setOpen(false); },
  });
  hud.setToggleState(state);
  applyVisibility();
  applyColorMode();

  // ── 🛠️ 건물 편집 패널 (좌상단 ☰ 메뉴 옆 캡슐 토글, 기본 접힘) ─────────────────
  editor = createEditorPanel({
    toggleRoot: hudRoot.querySelector('.hud-toprow'),
    cardRoot: document.body,
    scene,
    getBuildingsRoot: () => (stage3.buildings ? stage3.buildings.group : null),
    groundAt: (x, z) => getGroundHeight(x, z),
    flyTo: (view) => flyToView(view),
    onOpenChange: (isOpen) => { if (isOpen && hud) hud.setOpen(false); },
  });

  // ── 4단계: 1인칭 걷기 컨트롤러 · 미니맵 ─────────────────────────────────────
  walker = createWalker({
    camera, domElement: renderer.domElement, controls,
    getSurface: getWalkSurface,
    spawn: DEFAULT_WALK_SPAWN,
    onModeChange: onWalkerMode,
    scene,
  });
  minimap = createMinimap({
    root: document.body,
    onTravel: (id) => travelTo(id),
    onToggle: (on) => { exp.minimap = on; if (hud) hud.setView('minimap', on); },
  });
  hud.setMode('orbit'); hud.setSeason('summer'); hud.setTimeOfDay('day'); hud.setView('minimap', true);
  if (hud.setCamMode) hud.setCamMode(exp.camMode);
  if (hud.setVehicle) hud.setVehicle(null);
  if (hud.setWeather) hud.setWeather(exp.weather);
  if (hud.setSound) hud.setSound(exp.sound);

  // ── 6단계(v6.0 → v6.1 울트라): GTA 게임 월드(NPC 32 · 탈것 2 · 스탬프 6 · 날씨/생태 FX · 사운드) ──
  try {
    game = createGameWorld({
      scene, camera, walker,
      getMode: () => exp.mode,
      setMode: (m) => setExpMode(m),
      isInterior: () => !!(future && future.isInteriorActive()),
      getSeason: () => exp.season,
      getNight: () => (atmosphere ? atmosphere.night : 0),
      env,
    });
    window.__SY_GAME = game;
  } catch (e) {
    window.__SY_ERRORS.push('game: ' + (e && e.message ? e.message : e));
  }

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
      } else if (key === 'clean') {
        // 캡처·시연용 깔끔 보기 — HUD·검수 핀·등고선·격자를 한 번에 숨긴다 (#clean=1)
        const on = val !== '0';
        state.grid = !on; state.contours = !on; state.markers = !on;
        applyVisibility();
        applyColorMode();
        if (hud) hud.setToggleState(state);
        const hudRootEl = document.getElementById('hud');
        const hintEl = document.getElementById('hint');
        if (hudRootEl) hudRootEl.style.display = on ? 'none' : '';
        if (hintEl) hintEl.style.display = on ? 'none' : '';
        document.body.classList.toggle('clean-view', on);
        exp.pending = Object.assign({}, exp.pending, { clean: on });
        applied = true;
      } else if (key === 'season' && val) {
        exp.pending = Object.assign({}, exp.pending, { season: val });
        if (atmosphere) setSeason(val, true);
        applied = true;
      } else if (key === 'time' && val) {
        exp.pending = Object.assign({}, exp.pending, { time: val });
        if (atmosphere) setTimeOfDay(val, true);
        applied = true;
      } else if (key === 'minimap') {
        const on = val !== '0';
        exp.pending = Object.assign({}, exp.pending, { minimap: on });
        if (minimap) toggleMinimap(on);
        applied = true;
      } else if (key === 'era' && (val === '2027' || val === '2037')) {
        exp.pending = Object.assign({}, exp.pending, { era: val });
        if (future) setEra(val);
        applied = true;
      } else if (key === 'interior' && val) {
        exp.pending = Object.assign({}, exp.pending, { interior: val });
        if (future) future.enterInterior(val);
        applied = true;
      } else if (key === 'camMode' && (val === '3rd' || val === '1st')) {
        exp.pending = Object.assign({}, exp.pending, { camMode: val });
        if (walker) setCamMode(val);
        applied = true;
      } else if (key === 'weather' && (val === 'clear' || val === 'rain' || val === 'snow')) {
        exp.pending = Object.assign({}, exp.pending, { weather: val });
        if (game) setWeather(val);
        applied = true;
      } else if (key === 'sound' && (val === '1' || val === '0')) {
        toggleSound(val === '1');
        applied = true;
      } else if (key === 'walk' && n.length >= 2 && Number.isFinite(n[0]) && Number.isFinite(n[1])) {
        const w = { x: n[0], z: n[1], yawDeg: Number.isFinite(n[2]) ? n[2] : 0 };
        exp.pending = Object.assign({}, exp.pending, { walk: w });
        if (walker) { setExpMode('walk'); walker.teleport(w.x, w.z, w.yawDeg, Number.isFinite(n[3]) ? n[3] : null); updateReadout(w.x, w.z); }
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
    let s3Tri = 0, s3Meshes = 0, s3Inst = 0;
    if (stage3.buildings) {
      stage3.buildings.group.traverse((o) => {
        if (o.isMesh) {
          s3Meshes++;
          if (o.isInstancedMesh) s3Inst += o.count;
          const g = o.geometry;
          const tri = g.index ? g.index.count / 3 : g.attributes.position.count / 3;
          s3Tri += tri * (o.isInstancedMesh ? o.count : 1);
        }
      });
    }
    if (stage3.landscape) {
      stage3.landscape.group.traverse((o) => {
        if (o.isMesh) {
          s3Meshes++;
          if (o.isInstancedMesh) s3Inst += o.count;
          const g = o.geometry;
          const tri = g.index ? g.index.count / 3 : g.attributes.position.count / 3;
          s3Tri += tri * (o.isInstancedMesh ? o.count : 1);
        }
      });
    }
    const expSnap = {
      mode: exp.mode,
      season: exp.season, timeOfDay: exp.timeOfDay,
      atmosphere: atmosphere ? atmosphere.snapshot() : null,
      walker: walker ? walker.snapshot() : null,
      minimap: minimap ? minimap.snapshot() : null,
      places: PLACES.map((p) => p.id),
      tgw: (stage3.landscape && stage3.landscape.timeGardenWest) ? stage3.landscape.timeGardenWest.summary : null,
      tgwFilteredZ37: (stage3.landscape && stage3.landscape.timeGardenWest) ? stage3.landscape.timeGardenWest.filteredZ37 : null,
      picnic: (stage3.landscape && stage3.landscape.picnicMeadow) ? stage3.landscape.picnicMeadow.summary : null,
      era: exp.era,
      future: future ? future.snapshot() : null,
      camMode: exp.camMode,
      weather: exp.weather,
      sound: exp.sound,
      game: game ? game.snapshot() : null,
    };
    return {
      version: 'v2-stage5-future',
      versionLabel: 'v6.1-stage6_1-ultra',
      stage: 'v2-stage3-buildings',
      ready: true,
      experience: expSnap,
      fps: +(1000 / (frameEma || 16)).toFixed(1),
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
      bridges: window.__SY_BRIDGES ? {
        mounted: bridges.children.length,
        seonyugyo: window.__SY_BRIDGES.seonyugyo,
        observatory: window.__SY_BRIDGES.observatory,
        yanghwa: window.__SY_BRIDGES.yanghwa,
      } : { mounted: bridges.children.length },
      stage3: {
        ready: stage3.ready,
        error: stage3.error || null,
        assetStats: stage3.assets,
        pbrTextureSets: stage3.assets ? stage3.assets.textureSets : 0,
        pbrTextureFiles: stage3.assets ? stage3.assets.textureFiles : 0,
        glbModels: stage3.assets ? stage3.assets.glbModels : 0,
        modelTriangles: stage3.assets ? stage3.assets.modelTriangles : 0,
        buildings: stage3.counts.buildings || 0,
        landscapeGroups: stage3.counts.landscapeGroups || 0,
        stage3Meshes: s3Meshes,
        stage3Instances: s3Inst,
        stage3Triangles: Math.round(s3Tri),
        counts: stage3.counts,
      },
      errorsList: (window.__SY_ERRORS || []).slice(),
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

  window.__SY_QUALITY = (scale, lock) => {
    if (typeof scale === 'number' && Number.isFinite(scale)) qualityScale = Math.max(0.35, Math.min(1, scale));
    adaptiveLocked = lock !== false;
    applyPixelRatio();
    return { qualityScale, adaptiveLocked, pixelRatio: renderer.getPixelRatio() };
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
  let prevT = 0;
  const _expDir = new THREE.Vector3();
  let frames = 0;
  let lastFrameAt = performance.now();
  let frameEma = 16;
  let perfCheck = performance.now() + 2600;
  let adaptiveLocked = false;
  function animate(now) {
    requestAnimationFrame(animate);
    // 적응형 해상도 — EMA 프레임 시간이 무거우면 내부 렌더 해상도를 단계적으로 낮춘다
    const frameDt = now - lastFrameAt;
    lastFrameAt = now;
    if (frameDt > 0 && frameDt < 4000) frameEma = frameEma * 0.8 + frameDt * 0.2;
    if (!adaptiveLocked && now > perfCheck) {
      perfCheck = now + 1800;
      if (frameEma > 46 && qualityScale > 0.5) {
        qualityScale = Math.max(0.5, qualityScale * 0.8);
        applyPixelRatio();
      } else if (frameEma < 24 && qualityScale < 1) {
        qualityScale = Math.min(1, qualityScale * 1.1);
        applyPixelRatio();
      }
    }
    const t = clock.getElapsedTime();
    const dt = Math.min(0.05, Math.max(0.001, t - prevT));
    prevT = t;
    river.userData.update(t);
    if (stage3.matLib) stage3.matLib.update(t);
    if (stage3.landscape && stage3.landscape.timeGardenWest && stage3.landscape.timeGardenWest.update) stage3.landscape.timeGardenWest.update(t);
    if (stage3.landscape && stage3.landscape.picnicMeadow && stage3.landscape.picnicMeadow.update) stage3.landscape.picnicMeadow.update(t);
    if (atmosphere) atmosphere.update(dt);
    if (future) future.update(t, dt, atmosphere ? atmosphere.night : 0);

    if (camTween) {
      const k = Math.min(1, (now - camTween.t0) / camTween.dur);
      const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      camera.position.lerpVectors(camTween.fromPos, camTween.toPos, e);
      controls.target.lerpVectors(camTween.fromTarget, camTween.toTarget, e);
      camera.fov = camTween.fromFov + (camTween.toFov - camTween.fromFov) * e;
      camera.updateProjectionMatrix();
      if (k >= 1) { camTween = null; if (exp.mode !== 'walk') controls.enabled = true; }
    }

    if (future && future.isInteriorActive()) {
      if (camTween) camTween = null;
      env.update(camera, camera.position, dt);
      if (game) game.update(t, dt, 'interior');
    } else if (exp.mode === 'walk' && walker) {
      if (camTween) { camTween = null; }
      walker.update(dt, t);
      env.update(camera, walker.targetPos(), dt);
      if (game) game.update(t, dt, 'walk');
      if (hud && frames % 12 === 0) updateReadout(walker.position.x, walker.position.z);
    } else {
      controls.update();
      env.update(camera, controls.target, dt);
      if (game) game.update(t, dt, 'orbit');
    }
    if (minimap && !(future && future.isInteriorActive())) {
      let mx, mz, myaw;
      if (exp.mode === 'walk' && walker) {
        mx = walker.position.x; mz = walker.position.z; myaw = walker.position.yaw;
      } else {
        mx = camera.position.x; mz = camera.position.z;
        camera.getWorldDirection(_expDir);
        myaw = Math.atan2(_expDir.x, -_expDir.z);
      }
      minimap.update({ x: mx, z: mz, yaw: myaw, mode: exp.mode }, now);
    }
    if (editor) editor.update(camera);
    if (markers.visible) updateLabelScale(markers.userData.labels, camera, renderer.domElement.clientWidth, renderer.domElement.clientHeight);
    renderer.render(scene, camera);
    frames++;
    if (frames % 30 === 0) {
      const r = renderer.info.render;
      let triGround = 0;
      for (const m of groundMeshes) triGround += m.geometry.index ? m.geometry.index.count / 3 : 0;
      hud.setStatsText(`draw calls ${r.calls} · frame tris ${(r.triangles / 1000).toFixed(1)}k · 지형 ${(triGround / 1000).toFixed(1)}k tris · ${Math.round(1000 / frameEma)}fps`);
    }
  }
  requestAnimationFrame(animate);

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    applyPixelRatio();
  });

  // ── 4단계 공개 훅 (검증·시연) ────────────────────────────────────────────────
  window.__SY_EXPERIENCE = {
    setMode: (m) => setExpMode(m),
    toggleMode: () => setExpMode(exp.mode === 'walk' ? 'orbit' : 'walk'),
    setSeason: (k, instant) => setSeason(k, instant),
    setTimeOfDay: (k, instant) => setTimeOfDay(k, instant),
    setEra: (k) => setEra(k),
    getEra: () => exp.era,
    setCamMode: (k) => setCamMode(k),
    toggleCamMode: () => toggleCamMode(),
    getCamMode: () => exp.camMode,
    setWeather: (k) => setWeather(k),
    getWeather: () => exp.weather,
    toggleSound: (on) => toggleSound(on),
    setSound: (on) => toggleSound(on),
    weatherSnapshot: () => (game ? game.fx.snapshot() : null),
    soundSnapshot: () => (game ? game.sound.snapshot() : null),
    fx: () => (game ? game.fx : null),
    sound: () => (game ? game.sound : null),
    mountVehicle: (k) => (game ? (function () { const r = game.vehicles.mount(k); if (hud && hud.setVehicle) hud.setVehicle(game.vehicles.riding); return r; })() : false),
    dismountVehicle: () => dismountVehicle(),
    toggleVehicle: (k) => toggleVehicle(k),
    game: () => game,
    vehicleSnapshot: () => (game ? game.vehicles.snapshot() : null),
    stampSnapshot: () => (game ? game.stamp.snapshot() : null),
    stampRestart: () => (game ? game.stamp.restart() : false),
    enterInterior: (id) => (future ? future.enterInterior(id) : false),
    exitInterior: () => (future ? future.exitInterior() : false),
    currentInterior: () => (future ? future.currentInterior() : null),
    interiors: () => INTERIORS.map((s) => ({ id: s.id, label: s.label, entrance: s.entrance })),
    travel: (id) => travelTo(id),
    toggleMinimap: (v) => toggleMinimap(v),
    walkTeleport: (x, z, yawDeg, fromY) => (walker ? walker.teleport(x, z, yawDeg, fromY) : false),
    key: (code, down) => { if (walker) walker.key(code, down); },
    // 고정 스텝으로 걷기 이동을 즉시 시뮬레이션 (소프트웨어 렌더 환경의 검증용 — 실제 update 와 같은 함수 사용)
    simulate: (seconds, step) => {
      if (!walker || exp.mode !== 'walk') return null;
      const st = step || 0.05;
      const n = Math.max(1, Math.round((seconds || 1) / st));
      const t0 = clock.getElapsedTime();
      for (let i = 0; i < n; i++) walker.update(st, t0 + i * st);
      updateReadout(walker.position.x, walker.position.z);
      return walker.snapshot();
    },
    joystick: (x, y) => { if (walker) walker.setJoystick(x, y); },
    releaseJoystick: () => { if (walker) walker.releaseJoystick(); },
    look: (dx, dy) => { if (walker) walker.look(dx, dy); },
    snapshot: () => ({
      mode: exp.mode, season: exp.season, timeOfDay: exp.timeOfDay,
      atmosphere: atmosphere ? atmosphere.snapshot() : null,
      walker: walker ? walker.snapshot() : null,
      minimap: minimap ? minimap.snapshot() : null,
      places: PLACES.map((p) => ({ id: p.id, label: p.label, walk: p.walk })),
      picnic: (stage3.landscape && stage3.landscape.picnicMeadow) ? stage3.landscape.picnicMeadow.summary : null,
      era: exp.era,
      weather: exp.weather, sound: exp.sound,
      future: future ? future.snapshot() : null,
    }),
    getSurface: (x, z, fromY) => getWalkSurface(x, z, fromY),
    getHeight: (x, z, fromY) => getWalkHeight(x, z, fromY),
    limits: WALK_LIMITS,
    walker: () => walker,
    minimap: () => minimap,
    atmosphere: () => atmosphere,
  };

  return {
    scene, camera, renderer, controls, env,
    setPreset, toggle, describePoint, applyHash, initStage3,
    setExpMode, setSeason, setTimeOfDay, setEra, travelTo, toggleMinimap,
    get future() { return future; },
    get walker() { return walker; },
    get game() { return game; },
    get minimap() { return minimap; },
    get atmosphere() { return atmosphere; },
    get stage3() { return stage3; },
    get game() { return game; },
    get frames() { return frames; },
  };
}
