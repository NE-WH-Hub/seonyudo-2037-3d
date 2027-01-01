// 선유도 v2 — 3단계 건물·정원 오케스트레이터
// · 이야기관 · 녹색기둥의 정원 · 선유정 · 관리사무소 · 수도양화검문소
// · 시간의 정원 · 수질정화원 + 유리 온실 1동(v3.9: 온실 2 삭제) · 카페테리아 나루 · 화장실
// · 원형공간 4개 · 원형 수조 3기 · 조류관찰대

import * as THREE from 'three';
import { buildBuildingsLayout, buildBuildingsSummary } from './buildingLayout.js';
import { mergeStatic } from './buildKit.js';
import { buildStoryHall } from './storyHall.js';
import { buildGreenPillarGarden } from './greenPillarGarden.js';
import { buildSeonyujeong } from './seonyujeong.js';
import { buildManagementOffice } from './managementOffice.js';
import { buildCheckpoint } from './checkpoint.js';
import { buildTimeGarden, buildWaterPurification, buildGreenhouses } from './waterGardens.js';
import {
  buildCafeteria, buildRestroom, buildCircularSpaces, buildCircularBasins, buildBirdHide,
} from './supportFacilities.js';

export function buildBuildings(M, layout) {
  const L = layout || buildBuildingsLayout();
  const group = new THREE.Group();
  group.name = 'buildings-stage3';
  group.add(buildStoryHall(L.storyHall, M));
  group.add(buildGreenPillarGarden(L.greenPillars, M));
  group.add(buildSeonyujeong(L.seonyujeong, M));
  group.add(buildManagementOffice(L.managementOffice, M));
  group.add(buildCheckpoint(L.checkpoint, M));
  group.add(buildTimeGarden(L.timeGarden, M));
  group.add(buildWaterPurification(L.waterPurification, M));
  // 유리 온실 1동(v3.9: 온실 2 삭제) — 편집 가능한 독립 그룹으로 (래퍼 'building-greenhouses' 는 mergeStatic 이 하위까지 병합하며 지우므로
  // 온실 루트 'building-greenhouse-0' 을 최상위 자식으로 둔다. 기하·좌표·병합 결과는 동일)
  for (const gh of buildGreenhouses(L.waterPurification, M).children.slice()) group.add(gh);
  group.add(buildCafeteria(L.cafeteria, M));
  group.add(buildRestroom(L.restroom, M));
  group.add(buildCircularSpaces(L.circularSpaces, M));
  group.add(buildCircularBasins(L.circularBasins, M));
  group.add(buildBirdHide(L.birdHide, M));
  // 재질별 정적 메시 병합 — 드로우콜 최소화 (InstancedMesh 는 유지)
  // v3.7.3b: 원형공간 4개(buildings-circularSpaces)는 🛠️ 편집 패널에서 개별 원을 실시간 이동·반경 스케일해야 하므로
  //  병합하지 않고 circularSpace-0..3 자식 그룹(드럼·원판·링·계단·기둥·데크)을 그대로 둔다(메시 약 18개 추가).
  for (const child of group.children.slice()) {
    if (child.name === 'buildings-circularSpaces') continue;
    mergeStatic(child);
  }
  return { group, layout: L, summary: buildBuildingsSummary() };
}

export { buildBuildingsLayout, buildBuildingsSummary };
