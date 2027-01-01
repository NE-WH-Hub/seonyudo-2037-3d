// 선유도 v2 — 5단계(2037 미래형 확장): 한강 건너 네온 스카이라인 배치 데이터 (순수 JS · Three 의존 0)
//  · 강 북안(합정·망원 방향 · 지반 C 북측 수변 배후 고원)과 남안(여의도·당산 방향 · 지반 B′ 남측 도심)에만 세운다.
//  · 수역·선유도 섬·양화대교 덱·선유교에서는 ≥ 80 m 이격 → 기존 지형·교량과 충돌/침범 0.
//  · 결정론(고정 시드) — 검증 스크립트(quickjs)가 그대로 실행해 개수·좌표·이격을 확인한다.

import { getZoneAt, getFieldAt, getGroundHeight, ZONE_RIVER } from '../terrain/heightQuery.js';
import { ANCHORS } from '../config/anchors.js';

function skRand(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function segDist(px, pz, ax, az, bx, bz) {
  const ex = bx - ax, ez = bz - az;
  const l2 = ex * ex + ez * ez;
  let t = l2 > 0 ? ((px - ax) * ex + (pz - az) * ez) / l2 : 0;
  if (t < 0) t = 0; else if (t > 1) t = 1;
  return Math.hypot(px - (ax + ex * t), pz - (az + ez * t));
}
function polylineDist(x, z, pts) {
  let m = Infinity;
  for (let i = 0; i < pts.length - 1; i++) m = Math.min(m, segDist(x, z, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]));
  return m;
}
// 양화대교 동·서 덱 + 선유교 축까지 최단 거리
function bridgeClear(x, z) {
  const Y = ANCHORS.yanghwaBridge;
  let d = Math.min(polylineDist(x, z, Y.eastDeck), polylineDist(x, z, Y.westDeck));
  const SG = ANCHORS.seonyugyo;
  d = Math.min(d, polylineDist(x, z, [SG.far, SG.south, SG.archCenter, SG.north]));
  return d;
}
// 섬(지반 A) 외곽 bounding box까지 거리(대략) — 섬·근접 수역 제외
function islandClear(x, z) {
  const dx = Math.max(-360 - x, 0, x - 305);
  const dz = Math.max(-216 - z, 0, z - 225);
  return Math.hypot(dx, dz);
}

const BRIDGE_MIN = 80;
const ISLAND_MIN = 140;

function buildTowers(LANDMARKS) {
  const rand = skRand(20370137);
  const towers = [];
  const placeCluster = (zones, x0, x1, z0, z1, step, count, hMin, hMax, tallEvery, tallMin, tallMax) => {
    const cands = [];
    for (let x = x0; x <= x1; x += step) {
      for (let z = z0; z <= z1; z += step) {
        const jx = x + (rand() - 0.5) * step * 0.55, jz = z + (rand() - 0.5) * step * 0.55;
        const zn = getZoneAt(jx, jz);
        if (zones.indexOf(zn) < 0) continue;
        const field = getFieldAt(jx, jz, zn);
        if (zones[0] === 'C_north_bank' ? field < 170 : field < 28) continue;
        if (bridgeClear(jx, jz) < BRIDGE_MIN || islandClear(jx, jz) < ISLAND_MIN) continue;
        cands.push([jx, jz, zn]);
      }
    }
    for (let i = cands.length - 1; i > 0; i--) { const k = Math.floor(rand() * (i + 1)); const t = cands[i]; cands[i] = cands[k]; cands[k] = t; }
    let n = 0;
    for (const c of cands) {
      if (n >= count) break;
      let ok = true;
      for (const t of towers) if (Math.hypot(c[0] - t.x, c[1] - t.z) < 23) { ok = false; break; }
      if (!ok) continue;
      for (const lm of LANDMARKS) if (Math.hypot(c[0] - lm.x, c[1] - lm.z) < lm.w * 1.25 + 12) { ok = false; break; }
      if (!ok) continue;
      const tall = rand() < 0.26;
      const h = tall ? tallMin + rand() * (tallMax - tallMin) : hMin + rand() * (hMax - hMin);
      const w = 15 + rand() * 13 + (h > 160 ? 3 : 0);
      const d = 14 + rand() * 12;
      const groundY = getGroundHeight(c[0], c[1]);
      towers.push({
        x: +c[0].toFixed(2), z: +c[1].toFixed(2), w: +w.toFixed(1), d: +d.toFixed(1), h: +h.toFixed(1),
        baseY: +(groundY - 3).toFixed(2), zone: c[2],
        tint: ['#4f6f8c', '#55708a', '#4a6785', '#5b6f86', '#4d6a7d', '#63758c', '#44617c', '#5e7890'][Math.floor(rand() * 8)],
        neon: ['#21e6ff', '#ff3fd0', '#7dfcff', '#ffb347', '#8b7bff', '#39ffd0'][Math.floor(rand() * 6)],
        tall,
        // 층별 디테일: 상부 셋백(분할), 상부 폭 비율, 루프 크라운/안테나/홀로그램 링
        setFrac: +(0.58 + rand() * 0.20).toFixed(3),
        upScale: +(0.58 + rand() * 0.22).toFixed(3),
        rot: +(rand() < 0.5 ? 0 : (rand() - 0.5) * 0.5).toFixed(3),
        crown: rand() < 0.55 ? 1 : 0,
        antenna: tall || rand() < 0.18 ? +(6 + rand() * 12).toFixed(1) : 0,
        ring: tall && rand() < 0.7 ? 1 : 0,
        beacon: 1,
      });
      n++;
    }
  };
  // 북안(합정·망원 방향) — 지반 C 배후 고원 (촘촘한 고밀도 군락)
  placeCluster(['C_north_bank'], 110, 1060, -1080, -440, 33, 112, 46, 138, 0.26, 150, 240);
  // 남안(여의도·당산 방향) — 지반 B′ 남측 도심
  placeCluster(['B2_south_city'], 110, 720, 280, 1080, 33, 96, 52, 152, 0.26, 168, 265);
  return towers;
}

// 2037 랜드마크 5기 — 여의도 실루엣(파크원·IFC·63 스타일) + 2037 초고층 트위스트/아치/니들
const LANDMARK_DEFS = [
  { id: 'parc2037', label: '파크원 스타일 듀오 타워', kind: 'twin', x: 404, z: 902, w: 34, d: 30, h: 262, h2: 236, zone: 'B2_south_city', tint: '#5e7a92', neon: '#21e6ff' },
  { id: 'ifc2037', label: 'IFC 스타일 트리오', kind: 'trio', x: 252, z: 724, w: 26, d: 26, h: 218, h2: 196, zone: 'B2_south_city', tint: '#4d6884', neon: '#7dfcff' },
  { id: 'gold63', label: '63 스타일 골드 타워', kind: 'gold', x: 566, z: 1022, w: 26, d: 22, h: 208, zone: 'B2_south_city', tint: '#c79a4a', neon: '#ffb347' },
  { id: 'twist2037', label: '2037 트위스트 초고층', kind: 'twist', x: 512, z: -742, w: 30, d: 30, h: 292, zone: 'C_north_bank', tint: '#56728c', neon: '#ff3fd0' },
  { id: 'spire2037', label: '2037 니들 스파이어', kind: 'spire', x: 336, z: -884, w: 20, d: 20, h: 248, zone: 'C_north_bank', tint: '#4c6a86', neon: '#8b7bff' },
];

let _sky = null;
// configureGrounds 이후에 호출해야 한다(지대·표고 조회). 결과는 1회 계산 후 캐시.
export function getSkyline2037() {
  if (_sky) return _sky;
  const LANDMARKS = LANDMARK_DEFS.map((m) => Object.assign({}, m, { baseY: +(getGroundHeight(m.x, m.z) - 2).toFixed(2) }));
  const TOWERS = buildTowers(LANDMARKS);
  const bridgeMin = Math.min(...TOWERS.map((t) => bridgeClear(t.x, t.z)).concat(LANDMARKS.map((m) => bridgeClear(m.x, m.z))));
  const islandMin = Math.min(...TOWERS.map((t) => islandClear(t.x, t.z)).concat(LANDMARKS.map((m) => islandClear(m.x, m.z))));
  let waterOrOff = 0;
  const all = TOWERS.concat(LANDMARKS);
  for (const t of all) {
    const zn = getZoneAt(t.x, t.z);
    if (zn === ZONE_RIVER || (zn !== 'C_north_bank' && zn !== 'B2_south_city')) waterOrOff++;
  }
  const south = TOWERS.filter((t) => t.zone === 'B2_south_city'), north = TOWERS.filter((t) => t.zone === 'C_north_bank');
  _sky = Object.freeze({
    towers: TOWERS, landmarks: LANDMARKS,
    counts: {
      towers: TOWERS.length, landmarks: LANDMARKS.length, north: north.length, south: south.length,
      tall: TOWERS.filter((t) => t.tall).length,
      heightMin: Math.round(Math.min(...TOWERS.map((t) => t.h))),
      heightMax: Math.round(Math.max(...TOWERS.map((t) => t.h)).valueOf ? Math.max(...TOWERS.map((t) => t.h), ...LANDMARKS.map((m) => m.h)) : 0),
      nearestNorth: Math.round(Math.min(...north.map((t) => Math.hypot(t.x, t.z + 100)))),
      nearestSouth: Math.round(Math.min(...south.map((t) => Math.hypot(t.x, t.z + 100)))),
    },
    bridgeClearMin: +bridgeMin.toFixed(1), islandClearMin: +islandMin.toFixed(1), waterOrOff,
    bounds: { xmin: Math.min(...all.map((t) => t.x)), xmax: Math.max(...all.map((t) => t.x)), zmin: Math.min(...all.map((t) => t.z)), zmax: Math.max(...all.map((t) => t.z)) },
  });
  return _sky;
}
