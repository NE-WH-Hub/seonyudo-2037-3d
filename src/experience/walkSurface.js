// 선유도 v2 — 4단계: 1인칭 걷기 '걸을 수 있는 표면' 단일 질의 (순수 JS · Three 의존 0)
//  · 지반 높이(heightQuery.getGroundHeight) 위에 구조물 표면을 겹쳐 놓는다:
//      - 시간의 정원: 상부 육교 4줄(가로 1 + 세로 3, 상면 y 13.90) · 하강 계단 2곳(27단 · 단높이 0.1679) ·
//        계단 상단 랜딩 2곳 · 반지하 바닥 y 9.20(지형 절토값 그대로)
//      - 선유도 전망대: 데크 상면 y 17.00 · 무장애 경사로(베지어 표본 y 보간) · 목재 계단(22단)
//      - 선유교: 시내 램프 · 기존 육교 · 남측 접속교량 · 원호 아치(archY(s)) · 북측 목재교
//      - 양화대교·정문: 서측 덱 인도(y 22.08)/차도(22.00) · 동측 덱 차도 · gateRoad 차도 · gateWalk 계단/보도블록 · 관리사무소 앞마당
//  · 이동 판정: 현재 발높이(fromY) 기준으로
//      - 오를 수 있는 높이: +0.55 m 이내 (계단 단높이 0.168 · 연석 0.10 · 육교 0.10 흡수)
//      - 내려갈 수 있는 높이: −2.0 m 이내 (그 이상은 난간/벽으로 막힌 것으로 보고 차단 — 한강 추락·수조 추락 방지)
//    후보 중 오를 수 있는 가장 높은 표면을 고른다. 후보가 없으면 null(이동 차단).
//  · 검증 스크립트(scripts/verify_stage4_experience.py)가 같은 모듈을 quickjs 로 실행한다.

import { yFromEL, DESIGN_EL } from '../config/datum.js';
import { ANCHORS } from '../config/anchors.js';
import { getZoneAt, getGroundHeight, ZONE_RIVER } from '../terrain/heightQuery.js';
import { TG_SHAPE, tgUV, tgsStairs } from '../terrain/timeGardenShape.js';
import { getGateRoadShape } from '../terrain/gateRoadShape.js';
import { buildSeonyugyoLayout, buildObservatoryLayout, buildYanghwaLayout } from '../bridges/bridgeGeometry.js';
import { bowlUV, inBowlHole, buildTgwWalkData } from '../landscape/timeGardenWestLayout.js';

export const WALK_LIMITS = Object.freeze({
  stepUp: 0.55,        // 오를 수 있는 최대 단차 (m)
  stepDown: 1.50,      // 내려갈 수 있는 최대 낙차 (m) — 초과 시 난간/벽으로 차단
  eyeHeight: 1.65,     // 1인칭 눈높이 (m)
  radius: 0.32,        // 몸 반경 (충돌·경계 클램프 여유)
});

const _C = { x: 0, y: 0, z: 0 };
let _L = null;

// (x,z) → 폴리라인 {x,z,y} 최근접 투영: 호장 d · 횡거리 lat(오른쪽 +) · 보간 y
function project3(pts, x, z) {
  let best = null;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1];
    const ex = b.x - a.x, ez = b.z - a.z;
    const l2 = ex * ex + ez * ez;
    let t = l2 > 0 ? ((x - a.x) * ex + (z - a.z) * ez) / l2 : 0;
    if (t < 0) t = 0; else if (t > 1) t = 1;
    const qx = a.x + ex * t, qz = a.z + ez * t;
    const dx = x - qx, dz = z - qz;
    const d2 = dx * dx + dz * dz;
    if (!best || d2 < best.d2) {
      const l = Math.sqrt(l2) || 1;
      best = { d2, lat: (ex * dz - ez * dx) / l, y: a.y + (b.y - a.y) * t, i };
    }
  }
  return best;
}

// (x,z) → 선분 [a→b] 최근접: t(0..1) · 횡거리 abs
function projectSeg(ax, az, bx, bz, x, z) {
  const ex = bx - ax, ez = bz - az;
  const l2 = ex * ex + ez * ez;
  let t = l2 > 0 ? ((x - ax) * ex + (z - az) * ez) / l2 : 0;
  if (t < 0) t = 0; else if (t > 1) t = 1;
  const qx = ax + ex * t, qz = az + ez * t;
  const L = Math.sqrt(l2) || 1;
  const cross = (ex * (z - az) - ez * (x - ax)) / L;
  return { t, lat: cross, dist: Math.abs(cross) };
}

function buildTgData() {
  const tg = TG_SHAPE;
  const S = ANCHORS.stage3.timeGarden;
  const ov = S.overpass;
  const stairs = tgsStairs();
  return {
    tg,
    hDeck: { u: ov.horizontal.u, v0: ov.horizontal.v0, v1: ov.horizontal.v1, half: ov.width / 2 },
    vDecks: ov.verticals.map((v) => ({ v: v.v, u0: v.u0, u1: v.u1, half: ov.width / 2 })),
    stairs: stairs.map((st) => ({
      id: st.id, runAxis: st.runAxis, across: st.across, topCoord: st.topCoord,
      dir: st.dir[0] !== 0 ? st.dir[0] : st.dir[1],   // 진행(하강) 부호: v+ 또는 u−
      steps: st.stepCount, tread: st.tread, riser: st.rise, run: st.run,
      topY: st.topY, bottomY: st.bottomY, landing: st.landing,
    })),
  };
}

// 레이아웃 1회 계산 캐시 (검증 스크립트도 getWalkLayouts() 로 같은 값을 본다)
export function getWalkLayouts() {
  if (!_L) {
    const sg = buildSeonyugyoLayout();
    const obs = buildObservatoryLayout();
    const yb = buildYanghwaLayout();
    const grs = getGateRoadShape();
    _L = { sg, obs, yb, grs, tg: buildTgData(), tgw: buildTgwWalkData() };
  }
  return _L;
}

export function resetWalkLayouts() { _L = null; }

// ── 후보 표면 수집 ──────────────────────────────────────────────────────────
function collectCandidates(x, z, L) {
  const out = [];

  // 0) 시간의 정원 서측 확장 정원(timeGardenWest) — 침강 화분(개구부) · 서측 계단 · 곡선 발코니/보드워크 · 폭포 연못/실개천/목교/디딤돌
  const TW = L.tgw;
  let tgwBlocked = false;
  {
    const uv = bowlUV(x, z);
    const u = uv[0], v = uv[1], B = TW.bowl;
    const inHole = inBowlHole(x, z);
    // 서측 하강 계단 (상단 랜딩 → 12단 → 바닥) — 상단 랜딩은 개구부 밖 지반 위
    {
      const S = TW.stairs;
      if (Math.abs(v) <= S.halfW + 0.03 && u >= S.topLandingU0 - 0.05 && u <= S.endU + S.bottomPadLen + 0.05) {
        let y;
        if (u <= S.topU0) y = S.topY;
        else {
          const t = u - S.topU0;
          if (t >= S.run) y = B.floorY;
          else {
            let k = Math.floor(t / S.tread);
            if (k < 0) k = 0; else if (k > S.steps - 1) k = S.steps - 1;
            y = S.topY - (k + 1) * S.riser;
            if (y < B.floorY) y = B.floorY;
          }
        }
        out.push({ y, kind: 'tgwStair' });
      }
    }
    // 화분 개구부(노치 포함) 안이면 지반 후보를 지운다
    if (inHole) {
      tgwBlocked = false;
      // 연못 · 폭포 물웅덩이 · 실개천 — 물속은 걸을 수 없다
      const P = TW.pond;
      const pv = ((u - P.u) / (P.ru + 0.10)) * ((u - P.u) / (P.ru + 0.10)) + ((v - P.v) / (P.rv + 0.10)) * ((v - P.v) / (P.rv + 0.10));
      if (pv < 1.0) tgwBlocked = true;
      const Sp = TW.splash;
      if (Math.hypot(u - Sp.u, v - Sp.v) < Sp.r + 0.08) tgwBlocked = true;
      for (let i = 0; i < TW.stream.length - 1; i++) {
        const ax = TW.stream[i][0], az = TW.stream[i][1], bx = TW.stream[i + 1][0], bz = TW.stream[i + 1][1];
        const ex = bx - ax, ez = bz - az, l2 = ex * ex + ez * ez;
        let t = l2 > 0 ? ((u - ax) * ex + (v - az) * ez) / l2 : 0;
        if (t < 0) t = 0; else if (t > 1) t = 1;
        if (Math.hypot(u - (ax + ex * t), v - (az + ez * t)) < TW.streamHalfW + 0.06) tgwBlocked = true;
      }
      // 작은 목교 (실개천 횡단)
      const BR = TW.bridge;
      {
        const dx = x - BR.center[0], dz = z - BR.center[1];
        const c = Math.cos(BR.rot), sn = Math.sin(BR.rot);
        const lu = dx * c + dz * sn, lv = -dx * sn + dz * c;
        if (Math.abs(lu) <= BR.len / 2 + 0.05 && Math.abs(lv) <= BR.wid / 2 + 0.05) {
          out.push({ y: BR.deckY, kind: 'tgwBridge' });
          tgwBlocked = false;
        }
      }
      // 연못 디딤돌
      for (let i = 0; i < TW.stepping.length; i++) {
        const st = TW.stepping[i];
        if (Math.hypot(x - st.x, z - st.z) <= st.r + 0.16) {
          out.push({ y: st.y, kind: 'tgwStepping' });
          tgwBlocked = false;
        }
      }
      if (!tgwBlocked) out.push({ y: B.floorY, kind: 'tgwFloor' });
    }
    // 곡선 전망 발코니 · 보드워크 (상면 13.90) — 화분 밖 지반 위(또는 화분 위)에도 후보
    for (let b = 0; b < TW.boardwalk.length; b++) {
      const pts = TW.boardwalk[b];
      let best = null, bd = Infinity;
      for (let i = 0; i < pts.length - 1; i++) {
        const ax = pts[i][0], az = pts[i][1], bx = pts[i + 1][0], bz = pts[i + 1][1];
        const ex = bx - ax, ez = bz - az, l2 = ex * ex + ez * ez;
        let t = l2 > 0 ? ((x - ax) * ex + (z - az) * ez) / l2 : 0;
        if (t < 0) t = 0; else if (t > 1) t = 1;
        const qx = ax + ex * t, qz = az + ez * t;
        const d2 = (x - qx) * (x - qx) + (z - qz) * (z - qz);
        if (d2 < bd) { bd = d2; }
      }
      if (Math.sqrt(bd) <= TW.deckHalfW + 0.03) { out.push({ y: TW.deckY, kind: 'tgwBoardwalk' }); break; }
    }
    // 굽이 노드 원형 접합 데크
    if (TW.node && Math.hypot(x - TW.node.x, z - TW.node.z) <= TW.node.r) out.push({ y: TW.deckY, kind: 'tgwBoardwalk' });
    // 전망대 데크 (화분 동쪽 절벽 위)
    {
      const O = TW.overlook;
      const dx = x - O.x, dz = z - O.z;
      const c = Math.cos(O.rot), sn = Math.sin(O.rot);
      const lu = dx * c + dz * sn, lv = -dx * sn + dz * c;
      if (Math.abs(lu) <= O.len / 2 + 0.05 && Math.abs(lv) <= O.wid / 2 + 0.05) out.push({ y: TW.deckY, kind: 'tgwOverlook' });
    }
  }

  // 1) 지반 (수역이면 없음 — 한강 수면은 걸을 수 없다 / 확장 정원 화분 개구부 안은 위에서 따로 판정)
  const zone = getZoneAt(x, z);
  if (zone !== ZONE_RIVER && !inBowlHole(x, z)) {
    const y = getGroundHeight(x, z);
    out.push({ y, kind: 'terrain' });
  }

  // 2) 시간의 정원 — 반지하 바닥 · 하강 계단 2곳 · 상단 랜딩 2곳 · 상부 육교 4줄
  {
    const T = L.tg, tg = T.tg;
    const uv = tgUV(x, z);
    const u = uv[0], v = uv[1];
    const topY = tg.deckTopY;
    // 상부 육교: 가로 1줄 + 세로 3줄
    if (Math.abs(u - T.hDeck.u) <= T.hDeck.half + 0.02 && v >= T.hDeck.v0 - 0.05 && v <= T.hDeck.v1 + 0.05) {
      out.push({ y: topY, kind: 'timeOverpass' });
    }
    for (let i = 0; i < T.vDecks.length; i++) {
      const d = T.vDecks[i];
      if (Math.abs(v - d.v) <= d.half + 0.02 && u >= d.u0 - 0.05 && u <= d.u1 + 0.05) {
        out.push({ y: topY, kind: 'timeOverpass' });
        break;
      }
    }
    // 하강 계단 2곳 (상단 랜딩 포함)
    for (let i = 0; i < T.stairs.length; i++) {
      const st = T.stairs[i];
      const a = st.runAxis === 'v' ? v : u;           // 진행 축 좌표
      const l = st.runAxis === 'v' ? u : v;           // 폭 방향 좌표
      const a0 = Math.min(st.across[0], st.across[1]), a1 = Math.max(st.across[0], st.across[1]);
      if (l < a0 - 0.05 || l > a1 + 0.05) continue;
      const t = (a - st.topCoord) * st.dir;           // 하강 방향 거리 (0 = 상단)
      if (t < -0.05 || t > st.run + 0.05) continue;
      if (t <= 0) out.push({ y: topY, kind: 'timeLanding' });
      else {
        let k = Math.floor(t / st.tread);
        if (k < 0) k = 0; else if (k > st.steps - 1) k = st.steps - 1;
        let y = topY - (k + 1) * st.riser;
        if (y < st.bottomY) y = st.bottomY;
        out.push({ y, kind: 'timeStair' });
      }
    }
    // 상단 랜딩 사각형 (계단 바로 위 지상 랜딩)
    for (let i = 0; i < T.stairs.length; i++) {
      const ld = T.stairs[i].landing;
      if (!ld) continue;
      if (u >= ld.u0 - 0.05 && u <= ld.u1 + 0.05 && v >= ld.v0 - 0.05 && v <= ld.v1 + 0.05) {
        out.push({ y: topY, kind: 'timeLanding' });
      }
    }
  }

  // 3) 선유도 전망대 — 데크 · 무장애 경사로 · 목재 계단
  {
    const OB = ANCHORS.observatory, OL = L.obs;
    const c = Math.cos(OB.rot), s = Math.sin(OB.rot);
    const dx = x - OB.center[0], dz = z - OB.center[1];
    const u = dx * c - dz * s, v = dx * s + dz * c;
    const HL = OB.length / 2, HW = OB.width / 2;
    if (Math.abs(u) <= HL + 0.05 && Math.abs(v) <= HW + 0.05) {
      out.push({ y: OL.meta.deckY, kind: 'observatoryDeck' });
    }
    const R = OL.ramp;
    if (R && R.pts && R.pts.length > 1) {
      const pr = project3(R.pts, x, z);
      if (pr && Math.abs(pr.lat) <= R.width / 2 + 0.05) out.push({ y: pr.y, kind: 'observatoryRamp' });
    }
    const S = OL.stair;
    if (S) {
      const dx1 = x - S.top[0], dz1 = z - S.top[1];
      const d = dx1 * S.dir[0] + dz1 * S.dir[1];
      const lat = dx1 * (-S.dir[1]) + dz1 * S.dir[0];
      if (Math.abs(lat) <= S.width / 2 + 0.05 && d >= -0.05 && d <= S.totalRun + 0.30) {
        let y;
        if (d <= S.topLanding) y = S.topY;
        else if (d >= S.topLanding + S.run) y = S.bottomY;
        else {
          let k = Math.floor((d - S.topLanding) / S.tread);
          if (k < 0) k = 0; else if (k > S.steps - 1) k = S.steps - 1;
          y = S.stepTopY(k);
        }
        out.push({ y, kind: 'observatoryStair' });
      }
    }
  }

  // 4) 선유교 — 시내 램프 · 기존 육교 · 남측 접속교량 · 아치 · 북측 목재교
  {
    const G = L.sg, M = G.meta, hw = M.deckWidth / 2 + 0.05;
    const cr = G.cityRamp;
    {
      const p = projectSeg(cr.start[0], cr.start[1], cr.end[0], cr.end[1], x, z);
      if (p.t > 0 && p.t < 1 && p.dist <= hw) out.push({ y: cr.startY + (cr.endY - cr.startY) * p.t, kind: 'seonyugyoRamp' });
    }
    const eb = G.existingBridge;
    {
      const p = projectSeg(eb.start[0], eb.start[1], eb.end[0], eb.end[1], x, z);
      if (p.t > 0 && p.t < 1 && p.dist <= hw) out.push({ y: eb.y, kind: 'seonyugyo' });
    }
    const sa = G.southApproach;
    {
      const p = projectSeg(sa.start[0], sa.start[1], sa.end[0], sa.end[1], x, z);
      if (p.t > 0 && p.t < 1 && p.dist <= hw) out.push({ y: sa.y, kind: 'seonyugyo' });
    }
    {
      const C = M.archCenter, ur = M.archAxisUnit, rr = M.archRightUnit;
      const dx = x - C[0], dz = z - C[1];
      const sAlong = dx * ur[0] + dz * ur[1];
      const lat = dx * rr[0] + dz * rr[1];
      if (Math.abs(sAlong) <= M.archDeckHalfSpan + 0.02 && Math.abs(lat) <= hw) {
        out.push({ y: G.archY(sAlong), kind: 'seonyugyoArch' });
      }
    }
    const nb = G.northBridge;
    {
      const p = projectSeg(nb.start[0], nb.start[1], nb.end[0], nb.end[1], x, z);
      if (p.t >= 0 && p.t <= 1 && p.dist <= hw) out.push({ y: nb.startY + (nb.endY - nb.startY) * p.t, kind: 'seonyugyoNorth' });
    }
  }

  // 5) 양화대교 · 정문 진입로 · 관리사무소 앞마당
  {
    const Y = L.yb, GRS = L.grs;
    // 서측 덱 (인도 + 차도)
    {
      const dk = Y.west;
      let best = null, bd = Infinity;
      for (let i = 0; i < dk.pts.length - 1; i++) {
        const a = dk.pts[i], b = dk.pts[i + 1];
        const ex = b[0] - a[0], ez = b[1] - a[1];
        const l2 = ex * ex + ez * ez;
        let t = l2 > 0 ? ((x - a[0]) * ex + (z - a[1]) * ez) / l2 : 0;
        if (t < 0) t = 0; else if (t > 1) t = 1;
        const qx = a[0] + ex * t, qz = a[1] + ez * t;
        const d2 = (x - qx) * (x - qx) + (z - qz) * (z - qz);
        if (d2 < bd) { bd = d2; best = { s: dk.cum[i] + Math.sqrt(l2) * t, lat: (ex * (z - qz) - ez * (x - qx)) / (Math.sqrt(l2) || 1) }; }
      }
      if (best) {
        const st = dk.absToStation(best.s);
        const gf = Y.gateFront;
        let innerLat = 7.75;
        if (st >= gf.s0 && st <= gf.s1 && gf.sSamples && gf.sSamples.length > 1) {
          const ss = gf.sSamples;
          for (let i = 0; i < ss.length - 1; i++) {
            if (st >= ss[i] && st <= ss[i + 1]) {
              const f = (st - ss[i]) / Math.max(1e-6, ss[i + 1] - ss[i]);
              innerLat = gf.innerLat[i] + (gf.innerLat[i + 1] - gf.innerLat[i]) * f;
              break;
            }
          }
          if (st < ss[0] || st > ss[ss.length - 1]) innerLat = gf.innerLat[st < ss[0] ? 0 : ss.length - 1];
        }
        if (best.lat >= -7.3 - 0.05 && best.lat <= ANCHORS.yanghwaBridge.outerEdgeLat + 2.1 + 0.05) {
          let y = Y.meta.deckY;
          if (st >= gf.s0 - 0.05 && st <= gf.s1 + 0.05 && best.lat >= innerLat - 0.10) y = gf.walkY;
          out.push({ y, kind: 'yanghwaWestDeck' });
        }
      }
    }
    // 동측 덱 차도
    {
      const dk = Y.east;
      let best = null, bd = Infinity;
      for (let i = 0; i < dk.pts.length - 1; i++) {
        const a = dk.pts[i], b = dk.pts[i + 1];
        const ex = b[0] - a[0], ez = b[1] - a[1];
        const l2 = ex * ex + ez * ez;
        let t = l2 > 0 ? ((x - a[0]) * ex + (z - a[1]) * ez) / l2 : 0;
        if (t < 0) t = 0; else if (t > 1) t = 1;
        const qx = a[0] + ex * t, qz = a[1] + ez * t;
        const d2 = (x - qx) * (x - qx) + (z - qz) * (z - qz);
        if (d2 < bd) { bd = d2; best = { lat: (ex * (z - qz) - ez * (x - qx)) / (Math.sqrt(l2) || 1) }; }
      }
      if (best && best.lat >= -7.3 - 0.05 && best.lat <= 11.3 + 0.05) out.push({ y: Y.meta.deckY, kind: 'yanghwaEastDeck' });
    }
    // gateRoad 차도
    {
      const q = GRS.nearest(x, z);
      if (q.d >= 0 && q.d <= GRS.len && Math.abs(q.r) <= GRS.hws(q.d) + 0.05) out.push({ y: GRS.yAt(q.d), kind: 'gateRoad' });
    }
    // gateWalk — 상단 플랫폼 + 3플라이트 계단 + 보도블록 평지
    {
      const gw = Y.gateWalk;
      const dx = x - gw.start[0], dz = z - gw.start[1];
      const d = dx * gw.dir[0] + dz * gw.dir[1];
      const lat = dx * gw.right[0] + dz * gw.right[1];
      if (Math.abs(lat) <= gw.halfWidth + 0.05 && d >= -0.05 && d <= gw.length + 0.05) {
        let y = gw.landY;
        if (d <= gw.stairEndD + 0.02) {
          const fl = gw.stair.flights;
          for (let i = 0; i < fl.length; i++) {
            const sg = fl[i];
            if (d < sg.d0 - 0.02 || d > sg.d1 + 0.02) continue;
            if (sg.kind === 'flight') {
              let k = Math.floor((d - sg.d0) / sg.tread);
              if (k < 0) k = 0; else if (k > sg.steps - 1) k = sg.steps - 1;
              y = sg.topY - (k + 1) * gw.stair.riser;
              if (y < sg.bottomY) y = sg.bottomY;
            } else y = sg.topY;
            break;
          }
        }
        out.push({ y, kind: 'gateWalk' });
      }
    }
    // 관리사무소 앞마당 (mo-plaza)
    {
      const MOS = ANCHORS.stage3.managementOffice, MOA = ANCHORS.island.visitorCenter;
      const c = Math.cos(MOS.rot), s = Math.sin(MOS.rot);
      const dx = x - MOA.center[0], dz = z - MOA.center[1];
      const u = dx * c - dz * s, v = dx * s + dz * c;
      if (Math.abs(u) <= 7.0 && v >= MOS.size[1] / 2 + 0.1 && v <= MOS.size[1] / 2 + 6.1) {
        out.push({ y: getGroundHeight(MOA.center[0], MOA.center[1]) + 0.10, kind: 'moPlaza' });
      }
    }
  }
  return out;
}

// 현재 발높이에서 설 수 있는 표면 조회 — 없으면 null
export function getWalkSurface(x, z, fromY) {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return null;
  const cands = collectCandidates(x, z, getWalkLayouts());
  if (!cands.length) return null;
  let best = null;
  for (let i = 0; i < cands.length; i++) {
    const c = cands[i];
    if (fromY != null) {
      if (c.y > fromY + WALK_LIMITS.stepUp) continue;
      if (c.y < fromY - WALK_LIMITS.stepDown) continue;
    }
    if (!best || c.y > best.y) best = c;
  }
  if (!best) return null;
  return { x, z, y: best.y, surface: best.kind, candidateCount: cands.length };
}

export function getWalkHeight(x, z, fromY) {
  const s = getWalkSurface(x, z, fromY);
  return s ? s.y : null;
}

// 검증·디버그용: 후보 전체 목록
export function getWalkCandidates(x, z) {
  return collectCandidates(x, z, getWalkLayouts()).map((c) => ({ y: +c.y.toFixed(4), kind: c.kind }));
}

// 지반 위(수역 아님)인지 — 이동 경계 클램프용
export function isWalkableGround(x, z) {
  return getZoneAt(x, z) !== ZONE_RIVER;
}

export { DESIGN_EL, yFromEL };
