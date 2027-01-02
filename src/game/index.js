// 선유도 v2 — 6단계(v6.1 울트라) 게임 월드 오케스트레이터
//  · 곡면 주인공 아바타(점프) · NPC 산책객 32명(npcCrowd) · 탈것 2종(vehicles: 곡선 따릉이 · 유선형 오리배 + 교각 회피)
//  · 스탬프 투어 미니 미션 6곳(stampMission) · 날씨/생태 파티클(ambientFX) · WebAudio 환경음(soundEngine)
//  · 걷기 모드가 아니어도 날씨·생태 FX 는 항상 갱신(조망에서도 비·눈·갈매기 보임) · 사운드는 기본 OFF.
//  · window.__SY_GAME 으로 검증·시연 훅을 공개한다.

import * as THREE from 'three';
import { createNpcCrowd } from './npcCrowd.js';
import { createVehicles } from './vehicles.js';
import { createStampMission, STAMP_SPOTS, STAMP_STORAGE_KEY } from './stampMission.js';
import { createAmbientFX, WEATHERS, WEATHER_LABEL } from './ambientFX.js';
import { createSoundEngine } from './soundEngine.js';

export { STAMP_SPOTS, STAMP_STORAGE_KEY, WEATHERS, WEATHER_LABEL };

export function createGameWorld({ scene, camera, walker, getMode, setMode, isInterior, getSeason, getNight, env } = {}) {
  const group = new THREE.Group();
  group.name = 'game-v61-world';
  scene.add(group);

  const fx = createAmbientFX({ scene, camera, walker, getSeason, getNight, env });
  const sound = createSoundEngine({ getWeather: () => fx.weather, getSeason, walker });
  const npc = createNpcCrowd({ group });
  const vehicles = createVehicles({ scene: group, walker, getMode, setMode, getNight });
  const stamp = createStampMission({ scene: group, walker, getMode, onCollect: () => { sound.playChime(); } });

  let updates = 0;
  let weatherKey = 'clear';

  function setWeather(key) {
    if (WEATHERS.indexOf(key) < 0) return false;
    const ok = fx.setWeather(key);
    weatherKey = fx.weather;
    return ok;
  }
  function setSound(on) { return sound.setEnabled(on); }
  function toggleSound() { return sound.toggle(); }

  function update(t, dt, mode) {
    const interior = isInterior ? !!isInterior() : mode === 'interior';
    const walkMode = mode === 'walk' && !interior;
    group.visible = walkMode;
    // 날씨·생태 FX 는 조망에서도 항상 표시·갱신
    fx.update(t, dt);
    let info = null;
    if (walkMode) {
      vehicles.setSpeed(walker && walker.speedNow != null ? walker.speedNow : 0);
      npc.update(dt, t);
      vehicles.update(t, dt);
      stamp.update(dt, t, walker.position, true);
      updates++;
      if (walker) {
        info = {
          moving: !!(walker.position && (walker.speedNow || 0) > 0.3),
          running: !!(walker.snapshot && walker.snapshot().running),
          rider: walker.position ? walker.position.rider : null,
          speed: walker.speedNow || 0,
          surface: walker.position ? walker.position.surface : 'terrain',
        };
      }
    } else {
      vehicles.refreshButton();
    }
    sound.update(dt, info);
  }

  function snapshot() {
    return {
      ready: true, visible: group.visible, updates, weather: weatherKey,
      npc: npc.snapshot(),
      vehicles: vehicles.snapshot(),
      stamps: stamp.snapshot(),
      fx: fx.snapshot(),
      sound: sound.snapshot(),
      objCount: group.children.length,
    };
  }

  return { group, npc, vehicles, stamp, fx, sound, update, snapshot, setWeather, getWeather: () => fx.weather, setSound, toggleSound };
}
