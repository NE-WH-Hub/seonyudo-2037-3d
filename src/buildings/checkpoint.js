// 선유도 v2 — 3단계: 수도양화검문소 (8.4×34.4 m · rot −0.51 rad · 3층)
// · 2단계 풋프린트 플레이트(top y 13.92) 위에 1F 착지 → 2F → 3F(y 22.00)
// · 3F 로비·출입문(폭 4.6 m · 높이 2.05 m)이 양화대교 직접 진입 데크(y 22.00)와 단차 0.000 m 로 직결
// · 회백 콘크리트 + 청색 유리 커튼월/창 띠 + 남단 계단탑 · 캐노피

import * as THREE from 'three';
import { makeRoot, addBox, addBeam, addRingWall, uvBoxGeometry } from './buildKit.js';

export function buildCheckpoint(L, M) {
  const g = makeRoot(L.center, L.rot, 'building-checkpoint');
  g.userData = { kind: 'building', buildingId: 'checkpoint' };
  const W = L.size[0], D = L.size[1];
  const base = L.floor1Y;              // 13.92 (플레이트 상면)
  const f2 = L.floor2Y;                // 17.96
  const f3 = L.floor3Y;                // 22.00
  const roofB = L.roofBottomY;         // 24.18
  const top = L.bodyTopY;              // 24.52
  const tw = L.tower;

  // 1) 1F·2F 본체 매스 (플레이트 상면 → 3F 바닥 슬래브 하면)
  const massH = f3 - base;             // 8.08
  addBox(g, M.concreteBlue, W, massH, D, 0, base + massH / 2, 0, { tile: 3.0, name: 'cp-body-1f2f' });
  // 바닥 슬래브 띠 (2F)
  addBox(g, M.concretePale, W + 0.14, 0.20, D + 0.14, 0, f2, 0, { tile: 2.5, name: 'cp-floor2-band' });
  // 3F 바닥 슬래브 (상면 y = 22.00 == 데크 y) — 본체와 동일 외곽선
  addBox(g, M.concretePale, W + 0.10, 0.22, D + 0.10, 0, f3 - 0.11, 0, { tile: 2.5, name: 'cp-floor3-slab' });

  // 2) 1F·2F 청색 유리 창 띠 (근접면 u=−4.2 / 반대면 u=+4.2 / 북단면 v=−17.2)
  //    v2.1: 근접면(u=−4.2)은 양화대교 성토 둔덕이 기단까지 차오르는 옹벽 면(성토 높이 ≈ 20.6 m > 2F 띠 상단 20.72 직하)
  //          → 흙에 묻힐 창 띠는 넣지 않고, 동쪽 반대면(1F·2F)만 유지. 북단면은 2F 띠(19.62~20.72)만 성토 위로 노출된다.
  const bandV0 = -15.0, bandV1 = 10.2;
  const bandLen = bandV1 - bandV0, bandVc = (bandV0 + bandV1) / 2;
  for (const wb of L.windowBands) {
    const h = wb.y1 - wb.y0, yc = (wb.y0 + wb.y1) / 2;
    for (const sgn of [1]) {
      addBox(g, M.glassBlueDark, 0.10, h, bandLen, sgn * (W / 2 + 0.01), yc, bandVc, { tile: 4.0, name: 'cp-window-band' });
      addBox(g, M.steelBlue, 0.14, 0.09, bandLen, sgn * (W / 2 + 0.02), wb.y0, bandVc, { tile: 2.0 });
      addBox(g, M.steelBlue, 0.14, 0.09, bandLen, sgn * (W / 2 + 0.02), wb.y1, bandVc, { tile: 2.0 });
      for (let v = bandV0; v <= bandV1 + 1e-6; v += 2.1) {
        addBox(g, M.steelBlue, 0.14, h, 0.08, sgn * (W / 2 + 0.02), yc, v, { tile: 2.0 });
      }
    }
  }
  // 북단면(−v) 창 띠 — 2F 띠만 (1F 띠는 성토 사면에 잠긴다)
  for (const wb of L.windowBands) {
    if (wb.y0 < f2 + 0.5) continue;
    const h = wb.y1 - wb.y0, yc = (wb.y0 + wb.y1) / 2;
    addBox(g, M.glassBlueDark, 5.6, h, 0.10, 0, yc, -D / 2 - 0.01, { tile: 4.0, name: 'cp-window-band-end' });
    for (let u = -2.8; u <= 2.8 + 1e-6; u += 1.4) addBox(g, M.steelBlue, 0.08, h, 0.14, u, yc, -D / 2 - 0.02, { tile: 2.0 });
  }
  // 1F 출입문 (반대면 +u, 중앙)
  addBox(g, M.glassBlueDark, 0.12, 2.3, 2.6, W / 2 + 0.03, base + 1.25, -4.0, { tile: 3.0, name: 'cp-ground-door' });
  addBox(g, M.steelBlue, 0.16, 0.14, 2.9, W / 2 + 0.04, base + 2.45, -4.0, { tile: 2.0 });
  addBox(g, M.concretePale, 1.4, 0.16, 3.2, W / 2 + 0.7, base + 2.62, -4.0, { tile: 2.5, name: 'cp-ground-canopy' });

  // 3) 3F 로비 — 청색 유리 커튼월 + 대교 직결 출입구(근접면 u=−4.2, v −2.3…+2.3)
  const d = L.door;
  const curH = roofB - f3;             // 2.18
  const curYc = f3 + curH / 2;
  // 근접면 유리 (출입구 좌·우) — 남단 계단탑 구간(v > 11.2)은 제외
  addBox(g, M.glassBlueDark, 0.09, curH, (-2.3) - (-17.2), -(W / 2) + 0.05, curYc, (-17.2 + (-2.3)) / 2, { tile: 4.0, name: 'cp-3f-curtain' });
  addBox(g, M.glassBlueDark, 0.09, curH, 11.2 - 2.3, -(W / 2) + 0.05, curYc, (2.3 + 11.2) / 2, { tile: 4.0, name: 'cp-3f-curtain' });
  // 출입구 상부 린텔 (유리)
  addBox(g, M.glassBlueDark, 0.09, roofB - d.topY, d.width, -(W / 2) + 0.05, (d.topY + roofB) / 2, 0, { tile: 4.0, name: 'cp-3f-lintel' });
  // 반대면(+u) 유리 커튼월 (계단탑 제외)
  addBox(g, M.glassBlueDark, 0.09, curH, 11.0 - (-17.2), W / 2 - 0.05, curYc, (-17.2 + 11.0) / 2, { tile: 4.0, name: 'cp-3f-curtain-far' });
  // 3F 유리 멀리언
  for (let v = -16.8; v <= 10.8 + 1e-6; v += 2.2) {
    if (Math.abs(v) < d.width / 2 + 0.15) continue;
    addBox(g, M.steelBlue, 0.14, curH, 0.09, -(W / 2) - 0.02, curYc, v, { tile: 2.0 });
    addBox(g, M.steelBlue, 0.14, curH, 0.09, W / 2 + 0.02, curYc, v, { tile: 2.0 });
  }
  // 출입문 문틀 (문 폭 4.6 · 높이 2.05) — 문턱 바닥 y == 데크 y (단차 0)
  addBox(g, M.steelBlue, 0.16, d.height + 0.10, 0.14, -(W / 2) - 0.03, f3 + d.height / 2 + 0.03, d.v0, { tile: 2.0, name: 'cp-door-jamb' });
  addBox(g, M.steelBlue, 0.16, d.height + 0.10, 0.14, -(W / 2) - 0.03, f3 + d.height / 2 + 0.03, d.v1, { tile: 2.0, name: 'cp-door-jamb' });
  addBox(g, M.steelBlue, 0.16, 0.10, d.width + 0.28, -(W / 2) - 0.03, d.topY + 0.05, 0, { tile: 2.0, name: 'cp-door-head' });
  // 문 개구부 양쪽 슬라이딩 도어 패널(열림 상태 — 개구부 안쪽에 겹침)
  addBox(g, M.glassBlue, 0.06, d.height - 0.06, 1.6, -(W / 2) + 0.45, f3 + (d.height - 0.06) / 2, d.v0 - 1.55, { tile: 3.0, name: 'cp-door-leaf' });
  addBox(g, M.glassBlue, 0.06, d.height - 0.06, 1.6, -(W / 2) + 0.45, f3 + (d.height - 0.06) / 2, d.v1 + 1.55, { tile: 3.0, name: 'cp-door-leaf' });
  // 대교 직결 캐노피 (데크 위로 2.4 m 돌출)
  const cp = L.canopy;
  addBox(g, M.concretePale, cp.u1 - cp.u0, cp.thickness, cp.v1 - cp.v0, (cp.u0 + cp.u1) / 2, cp.y, (cp.v0 + cp.v1) / 2, { tile: 2.5, name: 'cp-entry-canopy' });
  addBox(g, M.steelBlue, (cp.u1 - cp.u0) + 0.06, 0.08, 0.14, (cp.u0 + cp.u1) / 2, cp.y - cp.thickness / 2 - 0.02, cp.v0, { tile: 2.0 });
  addBox(g, M.steelBlue, (cp.u1 - cp.u0) + 0.06, 0.08, 0.14, (cp.u0 + cp.u1) / 2, cp.y - cp.thickness / 2 - 0.02, cp.v1, { tile: 2.0 });
  addBeam(g, M.steelBlue, [cp.u0 + 0.08, cp.y + cp.thickness / 2 + 0.55, cp.v0 + 0.1], [-(W / 2), cp.y + cp.thickness / 2 + 0.55, cp.v0 + 0.1], 0.07, 0.07, { tile: 1.5, name: 'cp-canopy-rod' });
  addBeam(g, M.steelBlue, [cp.u0 + 0.08, cp.y + cp.thickness / 2 + 0.55, cp.v1 - 0.1], [-(W / 2), cp.y + cp.thickness / 2 + 0.55, cp.v1 - 0.1], 0.07, 0.07, { tile: 1.5, name: 'cp-canopy-rod' });

  // 4) 남단 계단탑 (v 11.2…17.0 · y 26.35)
  const tut = (tw.v0 + tw.v1) / 2, tlen = tw.v1 - tw.v0;
  const towerH = tw.topY - base;
  addBox(g, M.concreteBlue, W, towerH, tlen, 0, base + towerH / 2, tut, { tile: 3.0, name: 'cp-stair-tower' });
  // 계단탑 청색 유리 세로 띠 (근접면 + 반대면)
  for (const sgn of [-1, 1]) {
    addBox(g, M.glassBlueDark, 0.10, towerH - 2.2, 1.7, sgn * (W / 2 + 0.01), base + towerH / 2 + 0.5, tut, { tile: 4.0, name: 'cp-tower-glass' });
    for (let k = 0; k < 7; k++) {
      addBox(g, M.steelBlue, 0.14, 0.08, 1.9, sgn * (W / 2 + 0.02), base + 1.6 + k * 1.65, tut, { tile: 2.0 });
    }
  }
  // 계단탑 상부 루버 캡
  addBox(g, M.concretePale, W + 0.5, 0.24, tlen + 0.5, 0, tw.topY + 0.12, tut, { tile: 2.5, name: 'cp-tower-cap' });
  addBox(g, M.steelDark, W - 0.8, 0.5, tlen - 0.8, 0, tw.topY + 0.5, tut, { tile: 2.0, name: 'cp-tower-louver' });

  // 5) 옥상 슬래브·파라펫·설비
  addBox(g, M.concretePale, W + 0.3, 0.34, D + 0.3, 0, top - 0.17, 0, { tile: 2.5, name: 'cp-roof-slab' });
  addRingWall(g, M.concreteBlue, W + 0.3, D + 0.3, 0.24, top, L.parapetTopY, 0, 0, { tile: 2.2, name: 'cp-parapet' });
  addBox(g, M.graniteDark, W - 0.6, 0.05, D - 0.6, 0, top + 0.025, 0, { tile: 2.4, name: 'cp-roof-deck' });
  addBox(g, M.steelSilver, 1.8, 0.9, 2.4, 1.4, top + 0.48, -9.0, { tile: 1.8, name: 'cp-roof-hvac' });
  addBox(g, M.steelSilver, 1.8, 0.9, 2.4, 1.4, top + 0.48, 3.0, { tile: 1.8, name: 'cp-roof-hvac' });

  // 6) 1F 기준 풋프린트 플레이트 위 착지 마감 띠 (플레이트 상면 ↔ 건물 벽)
  addBox(g, M.graniteDark, W + 0.3, 0.06, D + 0.3, 0, base + 0.03, 0, { tile: 2.4, name: 'cp-plate-apron' });

  return g;
}
