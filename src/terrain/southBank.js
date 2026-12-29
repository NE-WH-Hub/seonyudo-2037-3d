// 지반 B — 양화한강공원 둔치 (EL+6.50 → y+4.00, 강변 산책로 + 호안)
// 지반 B′ — 남측 도심 지반 (EL+12.0 → y+9.50, B 와 맞닿는 내륙 경계에서 폭 16 m 완만 사면)

import * as THREE from 'three';
import { DESIGN_EL } from '../config/datum.js';
import { PROFILE_CONST, getFieldAt, getHeightInZone } from './heightQuery.js';
import {
  buildAdaptiveGround, buildSkirt, createSurfaceMaterial, createSkirtMaterial,
} from './terrainCore.js';

export const PARK_PROFILE = Object.freeze({
  topEL: DESIGN_EL.dutch,               // +6.50 → y +4.00
  walkwayWidth: PROFILE_CONST.PARK_WALKWAY_WIDTH, // 4.6 m
});

export const CITY_PROFILE = Object.freeze({
  topEL: DESIGN_EL.city,                // +12.00 → y +9.50 (잠정)
  embankmentWidth: PROFILE_CONST.CITY_EMBANKMENT_WIDTH, // 16.0 m
});

export const PARK_PALETTE = Object.freeze({
  zone: { walkway: '#f2e4bd', park: '#dfc383', skirt: '#c0b6a4' },
  clay: { walkway: '#f2ede2', park: '#e4ded1', skirt: '#c6c0b3' },
});

export const CITY_PALETTE = Object.freeze({
  zone: { embankment: '#9fba85', city: '#c4b5a2', skirt: '#b0a99c' },
  clay: { embankment: '#d6cebc', city: '#e4ded1', skirt: '#c6c0b3' },
});

function makeGroundMesh(groundDef, palette, label, textures) {
  const fieldFn = (x, z) => getFieldAt(x, z, groundDef.id);
  const heightFn = (x, z) => getHeightInZone(x, z, groundDef.id);
  const surface = buildAdaptiveGround(groundDef, {
    fieldFn, heightFn,
    colors: { zone: palette.zone, clay: palette.clay },
  });
  const top = new THREE.Mesh(surface.geometry, createSurfaceMaterial(textures));
  top.name = `${groundDef.code}_top_${groundDef.profile}`;
  top.castShadow = true;
  top.receiveShadow = true;
  top.userData = {
    kind: 'ground', groundId: groundDef.id, code: groundDef.code, label,
    colZone: surface.colZone, colClay: surface.colClay,
    skirtZone: palette.zone.skirt, skirtClay: palette.clay.skirt,
    stats: surface.stats,
  };

  const skirt = buildSkirt(groundDef, heightFn);
  const skirtMesh = new THREE.Mesh(skirt.geometry, createSkirtMaterial(palette.zone.skirt));
  skirtMesh.name = `${groundDef.code}_skirt_revetment`;
  skirtMesh.castShadow = true;
  skirtMesh.receiveShadow = true;
  skirtMesh.userData = {
    kind: 'skirt', groundId: groundDef.id, code: groundDef.code,
    skirtZone: palette.zone.skirt, skirtClay: palette.clay.skirt,
    triangles: skirt.triangles,
  };
  return { top, skirtMesh, stats: surface.stats };
}

export function buildSouthBank(groundDefs, textures) {
  const group = new THREE.Group();
  group.name = 'ground-B-B2-south-bank';
  const surfaces = [], skirts = [], stats = [];

  const park = groundDefs.find((g) => g.profile === 'park');
  const city = groundDefs.find((g) => g.profile === 'city');
  if (!park || !city) throw new Error('southBank: park/city 지반 정의가 필요합니다');

  const p = makeGroundMesh(park, PARK_PALETTE, '양화한강공원 둔치', textures);
  p.top.name = 'B_top_yanghwa_park';
  group.add(p.top, p.skirtMesh);
  surfaces.push(p.top); skirts.push(p.skirtMesh); stats.push(p.stats);

  const c = makeGroundMesh(city, CITY_PALETTE, '남측 도심 지반 (설계)', textures);
  group.add(c.top, c.skirtMesh);
  surfaces.push(c.top); skirts.push(c.skirtMesh); stats.push(c.stats);

  group.userData = { groundIds: [park.id, city.id], surfaces, skirts, stats };
  return group;
}
