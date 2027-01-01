// 선유도 v2 — 4단계: 미니맵 표시 지점 + 빠른 이동 8곳 (순수 데이터 · Three 의존 0)
//  · walk: 1인칭 걷기로 이동할 때의 착지점(x,z) 과 바라보는 방향(yawDeg — 0=북(−z), 90=동(+x))
//  · view: 조망(궤도) 모드에서 부드럽게 비행해 갈 카메라 위치·타깃·fov

export const PLACES = [
  { id: 'gate', label: '정문·버스정류장', short: '정문',
    walk: { x: 224.3, z: 144.8, yawDeg: 31.7, fromY: 22.08 },
    view: { position: [272, 40, 154], target: [226, 22, 146], fov: 44 } },
  { id: 'seonyugyo', label: '선유교·전망대', short: '선유교',
    walk: { x: -223.9, z: -67.6, yawDeg: -129.8, fromY: 17.0 },
    view: { position: [-340, 26, 42], target: [-226, 11, -62], fov: 44 } },
  { id: 'circular', label: '원형공간', short: '원형',
    walk: { x: -103.0, z: -31.0, yawDeg: -20.0, fromY: 13.8 },
    view: { position: [-152, 48, -86], target: [-110, 13.8, -37], fov: 44 } },
  { id: 'timeGarden', label: '시간의 정원', short: '정원',
    walk: { x: 3.8, z: -18.0, yawDeg: 123.0, fromY: 13.9 },
    view: { position: [56, 44, 26], target: [8, 11, -8], fov: 42 } },
  { id: 'conservatory', label: '컨서버토리', short: '온실',
    walk: { x: 197.5, z: 104.5, yawDeg: 36.7, fromY: 13.8 },
    view: { position: [238, 34, 126], target: [204, 15.5, 92], fov: 44 } },
  { id: 'cafeteria', label: '카페테리아 나루', short: '카페',
    walk: { x: -53.0, z: -78.0, yawDeg: -16.5, fromY: 13.8 },
    view: { position: [-18, 36, -58], target: [-57, 15, -89], fov: 44 } },
  { id: 'seonyujeong', label: '선유정·선착장', short: '선유정',
    walk: { x: 78.0, z: -22.2, yawDeg: 30.0, fromY: 13.8 },
    view: { position: [122, 36, 12], target: [84.5, 15.5, -33.5], fov: 44 } },
  { id: 'birdHide', label: '조류전망대', short: '조류',
    walk: { x: 288.4, z: 114.6, yawDeg: 63.4, fromY: 0.7 },
    view: { position: [262, 34, 138], target: [292, 5, 112], fov: 44 } },
];

export function getPlace(id) {
  for (let i = 0; i < PLACES.length; i++) if (PLACES[i].id === id) return PLACES[i];
  return null;
}
export function nearestPlace(x, z) {
  let best = null, bd = Infinity;
  for (let i = 0; i < PLACES.length; i++) {
    const p = PLACES[i];
    const d = Math.hypot(p.walk.x - x, p.walk.z - z);
    if (d < bd) { bd = d; best = p; }
  }
  return { place: best, dist: bd };
}

// 기본 걷기 시작점 (확장 정원 보드워크에서 시간의 정원 쪽을 바라보는 자리)
export const DEFAULT_WALK_SPAWN = { x: -7.94, z: -25.59, yaw: -0.9948 };   // v5.1: 서측 직각 중정 상부 육교 N arm(u=6.2 · v=−29.0) 위에서 중앙 계단 방향(−v)으로
