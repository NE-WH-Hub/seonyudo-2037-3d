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
  // 3.7단계: 전 구역(9개 구역) 실사 기반 빈 공간 채우기 — 별도 레이어(기존 배치 불변)
  add(buildZones37(L.zones37, models, M, {}));
  // 소품 그룹 정적 메시 병합 (인스턴싱 메시는 그대로)
  for (const child of group.children.slice()) mergeStatic(child);
  // 3.5단계: 산책로 레이아웃(정리 이동 반영)을 그대로 빌더에 넘긴다 — 재계산 없음
  return { group, layout: L, trails: L.trails, summary: buildLandscapeSummary(buildingsLayout) };
}

export { buildLandscapeSummary };
