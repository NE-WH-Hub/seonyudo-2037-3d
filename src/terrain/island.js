// 지반 A — 선유도 섬 (1:1 실측 표고)
// 수면(y=0.00) → 호안 벽 → 수변 산책로 EL+3.20 (y+0.70, 폭 4.6 m) → 식생 사면(폭 30 m) → 공원 상부 EL+16.30 (y+13.80)

import * as THREE from 'three';
import { DESIGN_EL } from '../config/datum.js';
import { PROFILE_CONST, getFieldAt, getHeightInZone } from './heightQuery.js';
import { gateRoadDetailEdge } from './gateRoadShape.js';
import { timeGardenHoleCorners } from './timeGardenShape.js';
import { sunkenUnifiedHoleCorners } from './westGardenShape.js';
import {
  buildAdaptiveGround, buildSkirt, createSurfaceMaterial, createSkirtMaterial,
} from './terrainCore.js';

export const ISLAND_PROFILE = Object.freeze({
  walkwayEL: DESIGN_EL.walkway,          // +3.20 → y +0.70
  topEL: DESIGN_EL.parkTop,              // +16.30 → y +13.80
  walkwayWidth: PROFILE_CONST.ISLAND_WALKWAY_WIDTH, // 4.6 m
  slopeWidth: PROFILE_CONST.ISLAND_SLOPE_WIDTH,     // 30.0 m
});

export const ISLAND_PALETTE = Object.freeze({
  zone: { walkway: '#efe5cf', slope: '#7fa36c', plateau: '#a9c48e', skirt: '#b7ae9e' },
  clay: { walkway: '#f2ede2', slope: '#d6cebc', plateau: '#e4ded1', skirt: '#c6c0b3' },
});

export function buildIsland(groundDef, textures) {
  const group = new THREE.Group();
  group.name = 'ground-A-seonyudo';
  const fieldFn = (x, z) => getFieldAt(x, z, groundDef.id);
  const heightFn = (x, z) => getHeightInZone(x, z, groundDef.id);
  // v3.7.4: 시간의 정원 반지하 생태공원 — 수조벽 안쪽 면을 지형 삼각망의 실제 구멍(hole)으로 절토한다.
  //   법선은 절토면에 끌리지 않도록 지상 높이만으로 계산한다(개구부 가장자리 음영 아티팩트 0).
  const normalHeightFn = (x, z) => getHeightInZone(x, z, groundDef.id, true, true);

  const surface = buildAdaptiveGround(groundDef, {
    fieldFn, heightFn, normalHeightFn,
    // v5.0: 시간의 정원 + 서측 확장 지하 정원 — 서벽 개구부로 하나로 뚫린 단일 병합 개구부(earcut)
    holes: [sunkenUnifiedHoleCorners()],
    // 양화대교 교차부 성토 둔덕(정상 → 사면 → 검문소 기단 절개부)의 곡률 세분화에 여유 패스 확보
    maxPasses: 16,
    // v3.8.1: 성토 사면 곡률 오차를 0.35 → 0.12 m 로 낮춰 지면 표면이 해석 지형에 더 가깝게 (정문 진입로 밀착 여유 확보)
    curvatureTol: 0.12,
    // v3.7.2: gateRoad 차도·잔디 법면 구간은 최대 모서리 1.8 m 로 세분화 — 거친 삼각형 평면이 아스팔트를 뚫지 않게
    detailEdgeFn: gateRoadDetailEdge,
    colors: { zone: ISLAND_PALETTE.zone, clay: ISLAND_PALETTE.clay },
  });
  const top = new THREE.Mesh(surface.geometry, createSurfaceMaterial(textures));
  top.name = 'A_top_seonyudo';
  top.castShadow = true;
  top.receiveShadow = true;
  top.userData = {
    kind: 'ground', groundId: groundDef.id, code: 'A', label: '선유도 섬',
    colZone: surface.colZone, colClay: surface.colClay,
    skirtZone: ISLAND_PALETTE.zone.skirt, skirtClay: ISLAND_PALETTE.clay.skirt,
    stats: surface.stats,
  };
  group.add(top);

  const skirt = buildSkirt(groundDef, heightFn);
  const skirtMesh = new THREE.Mesh(skirt.geometry, createSkirtMaterial(ISLAND_PALETTE.zone.skirt));
  skirtMesh.name = 'A_skirt_seawall';
  skirtMesh.castShadow = true;
  skirtMesh.receiveShadow = true;
  skirtMesh.userData = {
    kind: 'skirt', groundId: groundDef.id, code: 'A',
    skirtZone: ISLAND_PALETTE.zone.skirt, skirtClay: ISLAND_PALETTE.clay.skirt,
    triangles: skirt.triangles,
  };
  group.add(skirtMesh);

  group.userData = { groundId: groundDef.id, surfaces: [top], skirts: [skirtMesh], stats: [surface.stats] };
  return group;
}
