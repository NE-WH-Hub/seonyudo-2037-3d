// 지반 C — 북측 합정·망원 수변 (설계 폴리곤, 잠정 표고)
// 해안선 → 폭 4.6 m 강변 산책로(색 띠) → 120 m 수변 둔치 EL+6.50 (y+4.00) → 30 m 사면 → 배후 EL+12.0 (y+9.50)

import * as THREE from 'three';
import { DESIGN_EL } from '../config/datum.js';
import { PROFILE_CONST, getFieldAt, getHeightInZone } from './heightQuery.js';
import {
  buildAdaptiveGround, buildSkirt, createSurfaceMaterial, createSkirtMaterial,
} from './terrainCore.js';

export const NORTH_PROFILE = Object.freeze({
  lowEL: DESIGN_EL.dutch,               // +6.50 → y +4.00
  highEL: DESIGN_EL.city,               // +12.00 → y +9.50 (잠정)
  walkwayWidth: PROFILE_CONST.NORTH_WALKWAY_WIDTH,   // 4.6 m
  lowBandWidth: PROFILE_CONST.NORTH_LOW_BAND_WIDTH,  // 120.0 m
  slopeWidth: PROFILE_CONST.NORTH_SLOPE_WIDTH,       // 30.0 m
});

export const NORTH_PALETTE = Object.freeze({
  zone: {
    walkway: '#f2e4bd', waterfront: '#dfc98f', slope: '#9fba85', plateau: '#b4c6ab',
    skirt: '#b3ab9c',
  },
  clay: {
    walkway: '#f2ede2', waterfront: '#e4ded1', slope: '#d6cebc', plateau: '#e4ded1',
    skirt: '#c6c0b3',
  },
});

export function buildNorthBank(groundDef, textures) {
  const group = new THREE.Group();
  group.name = 'ground-C-north-bank';
  const fieldFn = (x, z) => getFieldAt(x, z, groundDef.id);
  const heightFn = (x, z) => getHeightInZone(x, z, groundDef.id);

  const surface = buildAdaptiveGround(groundDef, {
    fieldFn, heightFn,
    colors: { zone: NORTH_PALETTE.zone, clay: NORTH_PALETTE.clay },
  });
  const top = new THREE.Mesh(surface.geometry, createSurfaceMaterial(textures));
  top.name = 'C_top_north_bank';
  top.castShadow = true;
  top.receiveShadow = true;
  top.userData = {
    kind: 'ground', groundId: groundDef.id, code: 'C', label: '북측 합정·망원 수변 (설계)',
    colZone: surface.colZone, colClay: surface.colClay,
    skirtZone: NORTH_PALETTE.zone.skirt, skirtClay: NORTH_PALETTE.clay.skirt,
    stats: surface.stats,
  };
  group.add(top);

  const skirt = buildSkirt(groundDef, heightFn);
  const skirtMesh = new THREE.Mesh(skirt.geometry, createSkirtMaterial(NORTH_PALETTE.zone.skirt));
  skirtMesh.name = 'C_skirt_revetment';
  skirtMesh.castShadow = true;
  skirtMesh.receiveShadow = true;
  skirtMesh.userData = {
    kind: 'skirt', groundId: groundDef.id, code: 'C',
    skirtZone: NORTH_PALETTE.zone.skirt, skirtClay: NORTH_PALETTE.clay.skirt,
    triangles: skirt.triangles,
  };
  group.add(skirtMesh);

  group.userData = { groundId: groundDef.id, surfaces: [top], skirts: [skirtMesh], stats: [surface.stats] };
  return group;
}
