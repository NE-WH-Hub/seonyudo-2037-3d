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
import { buildTimeGardenWestLayout, buildTimeGardenWestSummary } from './timeGardenWestLayout.js';
import { inWestPit } from '../terrain/westGardenShape.js';
import { buildTimeGardenWest } from './timeGardenWest.js';
import { buildPicnicMeadowLayout, buildPicnicMeadowSummary } from './picnicMeadowLayout.js';
import { buildPicnicMeadow } from './picnicMeadow.js';

export function buildLandscape(buildingsLayout, models, M) {
  const L = buildLandscapeLayout(buildingsLayout);
  const group = new THREE.Group();
  group.name = 'landscape-stage3';
  const add = (o) => { if (o) group.add(o); };
  // v5.0: 서측 통합 지하 정원(9.20) 개구부 안으로 떨어진 3단계 기본 배치(관목·벤치·가로등 일부)는
  //   지반이 절토돼 공중에 뜨므로 렌더 목록에서만 제외한다(레이아웃·집계·검증 수치는 불변).
  const baseFiltered = filterBaseForTgw(L);
  add(buildTrees(baseFiltered, M));
  add(buildWillows(baseFiltered, M));
  add(buildReeds(baseFiltered, M));
  add(buildShrubInstances(baseFiltered, models, 'veg-shrubs'));
  add(buildRockInstances(baseFiltered, models));
  add(buildBenchInstances(baseFiltered, models));
  add(buildPicnicInstances(baseFiltered, models));
  add(buildPlanterBoxInstances(baseFiltered, models, M));
  add(buildLamps(baseFiltered, M));
  add(buildSigns(baseFiltered, M));
  add(buildObsPlanters(baseFiltered, M));
  add(buildPergolas(baseFiltered, M));
  // 4단계: 시간의 정원 서측 확장 정원(timeGardenWest) — 침강 화분 개구부 안으로 떨어진 초본·들꽃·관목만 렌더에서 제외
  const tgwLayout = buildTimeGardenWestLayout(L);
  const z37ForBuild = filterZones37ForTgw(L.zones37);
  // 4단계: 피크닉 잔디밭 & 꽃밭(picnicMeadow) 레이아웃 — 서북쪽 빈 잔디 구역(사용자 스케치 19785)
  //  v5.0: 우드 쉼터 지붕과 겹치는 3.7 교목 1그루를 비켜 옮길 좌표(z37Relocate)를 먼저 받아 z37 렌더 목록에 반영한다.
  const pmLayout = buildPicnicMeadowLayout(L);
  for (const r of (pmLayout.z37Relocate || [])) {
    for (let i = 0; i < z37ForBuild.trees.length; i++) {
      const t = z37ForBuild.trees[i];
      if (t && t.id === r.id) z37ForBuild.trees[i] = Object.assign({}, t, { x: r.to[0], z: r.to[1], relocated: true });
    }
  }
  // 3.7단계: 전 구역(9개 구역) 실사 기반 빈 공간 채우기 — 별도 레이어(기존 배치 불변)
  add(buildZones37(z37ForBuild, models, M, {}));
  const tgw = buildTimeGardenWest(tgwLayout, models, M);
  add(tgw.group);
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
      filteredBase: baseFiltered.userData.filtered,
      picnicRelocated: (pmLayout.z37Relocate || []).slice(),
    },
    picnicMeadow: {
      layout: pmLayout, summary: buildPicnicMeadowSummary(pmLayout),
      update: pm.update, lightPoints: pm.lightPoints, materials: pm.materials,
    },
  };
}

// 서측 통합 지하 정원(개구부) 안으로 떨어진 3단계 기본 배치만 렌더 목록에서 뺀다 (레이아웃·집계는 불변).
function filterBaseForTgw(L) {
  const removed = {};
  const inside = (it) => it && Number.isFinite(it.x) && Number.isFinite(it.z) && inWestPit(it.x, it.z);
  const keepArr = (key, arr) => {
    if (!Array.isArray(arr)) return arr;
    const out = [];
    for (let i = 0; i < arr.length; i++) { if (inside(arr[i])) { removed[key] = (removed[key] || 0) + 1; } else out.push(arr[i]); }
    return out;
  };
  const copy = Object.assign({}, L);
  ['trees', 'willows', 'reeds', 'shrubs', 'rocks', 'aquatics'].forEach((k) => { if (Array.isArray(L[k])) copy[k] = keepArr(k, L[k]); });
  if (L.props) {
    const pr = Object.assign({}, L.props);
    ['benches', 'lamps', 'signs', 'picnicSets', 'planterBoxes', 'pergolas', 'bins', 'tables', 'people'].forEach((k) => { if (Array.isArray(L.props[k])) pr[k] = keepArr('props.' + k, L.props[k]); });
    copy.props = pr;
  }
  copy.userData = { filtered: removed };
  return copy;
}

// 서측 통합 지하 정원(개구부) 안으로 떨어진 기존 3.7 레이어 식생·소품(교목 포함)을 렌더 목록에서 뺀다 (레이아웃·집계는 불변).
function filterZones37ForTgw(Z) {
  const removed = {};
  const inside = (it) => it && Number.isFinite(it.x) && Number.isFinite(it.z) && inWestPit(it.x, it.z);
  const copy = Object.assign({}, Z);
  for (const key of Object.keys(Z)) {
    const arr = Z[key];
    if (!Array.isArray(arr)) continue;
    const out = [];
    let dropped = 0;
    for (let i = 0; i < arr.length; i++) { if (inside(arr[i])) dropped++; else out.push(arr[i]); }
    if (dropped) { copy[key] = out; removed[key] = dropped; }
  }
  copy.userData = { filtered: removed };
  return copy;
}

export { buildLandscapeSummary };
