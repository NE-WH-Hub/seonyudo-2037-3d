// 선유도 v2 — 6단계(v6.0) GTA 3인칭 게임 월드 오케스트레이터
//  · NPC 산책객 18명(npcCrowd) · 탈것 2종(vehicles: 따릉이 자전거 · 한강 오리배) · 스탬프 투어 미니 미션 6곳(stampMission)
//  · 걷기(3인칭/1인칭) 모드에서만 월드를 켠다 — 조망(궤도) 모드에서는 숨겨 드로우콜을 늘리지 않는다.
//  · window.__SY_GAME 으로 검증·시연 훅을 공개한다.

import * as THREE from 'three';
import { createNpcCrowd } from './npcCrowd.js';
import { createVehicles } from './vehicles.js';
import { createStampMission, STAMP_SPOTS, STAMP_STORAGE_KEY } from './stampMission.js';

export { STAMP_SPOTS, STAMP_STORAGE_KEY };

export function createGameWorld({ scene, camera, walker, getMode, setMode, isInterior }) {
  const group = new THREE.Group();
  group.name = 'game-v6-world';
  scene.add(group);

  const npc = createNpcCrowd({ group });
  const vehicles = createVehicles({ scene: group, walker, getMode, setMode });
  const stamp = createStampMission({ scene: group, walker, getMode });

  let updates = 0;

  function update(t, dt, mode) {
    const interior = isInterior ? !!isInterior() : mode === 'interior';
    const walkMode = mode === 'walk' && !interior;
    group.visible = walkMode;
    if (walkMode) {
      vehicles.setSpeed(walker && walker.speedNow != null ? walker.speedNow : 0);
      npc.update(dt, t);
      vehicles.update(t, dt);
      stamp.update(dt, t, walker.position, true);
      updates++;
    } else {
      vehicles.refreshButton();
    }
  }

  function snapshot() {
    return {
      ready: true, visible: group.visible, updates,
      npc: npc.snapshot(),
      vehicles: vehicles.snapshot(),
      stamps: stamp.snapshot(),
      objCount: group.children.length,
    };
  }

  return { group, npc, vehicles, stamp, update, snapshot };
}
