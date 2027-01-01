// 선유도 v2 — 3단계 조경 오케스트레이터
// · 식생(교목·수양버들·갈대·관목 glb·바위 glb) + 소품(벤치 glb·야외 테이블 glb·플랜터 glb·가로등·안내판)
// · 전망대 원형 수목 플랜터 3기 · 퍼골라 3기

import * as THREE from 'three';
import { buildLandscapeLayout, buildLandscapeSummary } from './landscapeLayout.js';
import { mergeStatic } from '../buildings/buildKit.js';
import { buildTrees, buildWillows, buildReeds, buildShrubInstances, buildRockInstances } from './vegetation.js';
import {
  buildBenchInstances, buildPicnicInstances, buildPlanterBoxInstances,
  buildLamps, buildSigns, buildObsPlanters, buildPergolas,
} from './props.js';
import { buildZones37 } from './zones37.js';
import { buildTimeGardenWestLayout, buildTimeGardenWestSummary, inBowlHole } from './timeGardenWestLayout.js';
import { buildTimeGardenWest } from './timeGardenWest.js';
import { buildPicnicMeadowLayout, buildPicnicMeadowSummary } from './picnicMeadowLayout.js';
import { buildPicnicMeadow } from './picnicMeadow.js';

export function buildLandscape(buildingsLayout, models, M) {
  const L = buildLandscapeLayout(buildingsLayout);
  const group = new THREE.Group();
  group.name = 'landscape-stage3';
  const add = (o) => { if (o) group.add(o); };
  add(buildTrees(L, M));
  add(buildWillows(L, M));
  add(buildReeds(L, M));
  add(buildShrubInstances(L, models, 'veg-shrubs'));
  add(buildRockInstances(L, models));
  add(buildBenchInstances(L, models));
  add(buildPicnicInstances(L, models));
  add(buildPlanterBoxInstances(L, models, M));
  add(buildLamps(L, M));
  add(buildSigns(L, M));
  add(buildObsPlanters(L, M));
  add(buildPergolas(L, M));
  // 4단계: 시간의 정원 서측 확장 정원(timeGardenWest) — 침강 화분 개구부 안으로 떨어진 초본·들꽃·관목만 렌더에서 제외
  const tgwLayout = buildTimeGardenWestLayout(L);
  const z37ForBuild = filterZones37ForTgw(L.zones37);
  // 3.7단계: 전 구역(9개 구역) 실사 기반 빈 공간 채우기 — 별도 레이어(기존 배치 불변)
  add(buildZones37(z37ForBuild, models, M, {}));
  const tgw = buildTimeGardenWest(tgwLayout, models, M);
  add(tgw.group);
  // 4단계 추가: 피크닉 잔디밭 & 꽃밭(picnicMeadow) — 서북쪽 빈 잔디 구역(사용자 스케치 19785)
  const pmLayout = buildPicnicMeadowLayout(L);
  const pm = buildPicnicMeadow(pmLayout, models, M);
  add(pm.group);
  // 소품 그룹 정적 메시 병합 (인스턴싱 메시는 그대로)
  //  · timeGardenWest 그룹은 내부에서 하위 그룹별로 이미 병합했다(수면·폭포 투명 정렬 유지를 위해 통째 병합 제외)
  for (const child of group.children.slice()) {
    if (child.userData && (child.userData.kind === 'timeGardenWest' || child.userData.kind === 'picnicMeadow')) continue;
    mergeStatic(child);
  }
  // 3.5단계: 산책로 레이아웃(정리 이동 반영)을 그대로 빌더에 넘긴다 — 재계산 없음
  return {
    group, layout: L, trails: L.trails, summary: buildLandscapeSummary(buildingsLayout),
    timeGardenWest: {
      layout: tgwLayout, summary: buildTimeGardenWestSummary(tgwLayout),
      update: tgw.update, lightPoints: tgw.lightPoints, materials: tgw.materials,
      filteredZ37: z37ForBuild.userData.filtered,
    },
    picnicMeadow: {
      layout: pmLayout, summary: buildPicnicMeadowSummary(pmLayout),
      update: pm.update, lightPoints: pm.lightPoints, materials: pm.materials,
    },
  };
}

// 확장 정원 개구부(화분) 안으로 떨어진 기존 3.7 레이어 식생·소품만 렌더 목록에서 뺀다 (레이아웃·집계는 불변).
function filterZones37ForTgw(Z) {
  const removed = { grass: 0, flowers: 0, shrubs: 0, rocks: 0, reeds: 0, benches: 0, lamps: 0, signs: 0, bins: 0, potted: 0, aquatics: 0 };
  const inside = (it) => it && Number.isFinite(it.x) && Number.isFinite(it.z) && inBowlHole(it.x, it.z);
  const keep = (key, arr) => {
    if (!arr) return arr;
    const out = [];
    for (let i = 0; i < arr.length; i++) { if (inside(arr[i])) removed[key]++; else out.push(arr[i]); }
    return out;
  };
  const copy = Object.assign({}, Z);
  copy.grass = keep('grass', Z.grass);
  copy.flowers = keep('flowers', Z.flowers);
  copy.shrubs = keep('shrubs', Z.shrubs);
  copy.rocks = keep('rocks', Z.rocks);
  copy.reeds = keep('reeds', Z.reeds);
  copy.benches = keep('benches', Z.benches);
  copy.lamps = keep('lamps', Z.lamps);
  copy.signs = keep('signs', Z.signs);
  copy.bins = keep('bins', Z.bins);
  copy.potted = keep('potted', Z.potted);
  copy.aquatics = keep('aquatics', Z.aquatics);
  copy.userData = { filtered: removed };
  return copy;
}

export { buildLandscapeSummary };
