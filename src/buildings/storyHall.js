// 선유도 v2 — 3단계: 선유도이야기관 (52×15 m · rot 1.014 rad ≡ −58.1° · EL 16.20 → 18.00 → 19.70)
// · 노출 콘크리트 매스 + 오목한 유리 커튼월/출입구(동측 +v) + 옥상 PV 72모듈(4×18) + 설비 루버
// · 동측 앞마당 녹슨 코르텐 강판 경사벽 2면(각 14 m, 하단 지반 매립 0.6 m)
// · 화강암 광장 에이프런(상면 y 13.88)

import * as THREE from 'three';
import { makeRoot, addBox, addBeam, addSlab, addColumn, addRingWall, uvBoxGeometry } from './buildKit.js';

export function buildStoryHall(layout, M) {
  const L = layout;
  const S = L.size;
  const W = S[0], D = S[1];
  const g = makeRoot(L.center, L.rot, 'building-storyHall');
  g.userData = { kind: 'building', buildingId: 'storyHall' };

  const floorY = L.groundY;          // 13.70
  const roofY = L.roofY;             // 17.20
  const wallTop = roofY - 0.35;      // 16.85
  const wallH = wallTop - floorY;    // 3.15
  const t = 0.35;

  // 1) 기초 플린스 (매립)
  addBox(g, M.concreteDark, W + 1.2, floorY - L.baseY, D + 1.2, 0, (L.baseY + floorY) / 2, 0, { tile: 3.0, name: 'story-plinth' });

  // 2) 외벽 — 서측(−v)은 통짜, 동측(+v)은 오목 유리 커튼월 개구부
  addBox(g, M.concrete, W, wallH, t, 0, floorY + wallH / 2, -D / 2 + t / 2, { tile: 3.0, name: 'story-wall-west' });
  // 동측: 하부 sill(0.25) + 상부 lintel(0.30) + 양쪽 피어(5 m)
  const glU0 = -21.0, glU1 = 21.0;
  addBox(g, M.concrete, W, 0.25, t, 0, floorY + 0.125, D / 2 - t / 2, { tile: 3.0, name: 'story-east-sill' });
  addBox(g, M.concrete, W, wallTop - 16.55, t, 0, (16.55 + wallTop) / 2, D / 2 - t / 2, { tile: 3.0, name: 'story-east-lintel' });
  addBox(g, M.concrete, -glU0 + (glU0 + W / 2), wallH, t, (-W / 2 + glU0) / 2, floorY + wallH / 2, D / 2 - t / 2, { tile: 3.0, name: 'story-east-pier-s' });
  addBox(g, M.concrete, (W / 2 - glU1) + glU1, wallH, t, (W / 2 + glU1) / 2, floorY + wallH / 2, D / 2 - t / 2, { tile: 3.0, name: 'story-east-pier-n' });
  // 양 끝벽
  for (const sgn of [-1, 1]) {
    addBox(g, M.concrete, t, wallH, D - 2 * t, sgn * (W / 2 - t / 2), floorY + wallH / 2, 0, { tile: 3.0, name: 'story-wall-end' });
  }
  // 오목 유리 커튼월 (v = D/2 − 0.42)
  const glV = D / 2 - 0.42;
  const glassH = 16.55 - (floorY + 0.25);
  addBox(g, M.glassBlueDark, glU1 - glU0, glassH, 0.06, 0, floorY + 0.25 + glassH / 2, glV, { tile: 4.0, name: 'story-curtainwall' });
  // 커튼월 멀리언 (수직)
  for (let u = glU0; u <= glU1 + 1e-6; u += 3.5) {
    addBox(g, M.steelDark, 0.09, glassH, 0.16, u, floorY + 0.25 + glassH / 2, glV + 0.05, { tile: 2.0, name: 'story-mullion' });
  }
  addBox(g, M.steelDark, glU1 - glU0, 0.08, 0.16, 0, 16.50, glV + 0.05, { tile: 2.0 });
  addBox(g, M.steelDark, glU1 - glU0, 0.08, 0.16, 0, floorY + 0.30, glV + 0.05, { tile: 2.0 });
  // 중앙 출입구 (문틀 + 유리문 + 캐노피)
  addBox(g, M.steelDark, 4.4, 0.14, 0.22, 0, 16.05, glV + 0.04, { tile: 2.0 });
  addBox(g, M.steelDark, 0.16, 2.15, 0.22, -2.15, 15.0, glV + 0.04, { tile: 2.0 });
  addBox(g, M.steelDark, 0.16, 2.15, 0.22, 2.15, 15.0, glV + 0.04, { tile: 2.0 });
  addBox(g, M.glassBlue, 4.0, 2.0, 0.05, 0, 14.75, glV - 0.02, { tile: 4.0, name: 'story-door' });
  addBox(g, M.concretePale, 7.2, 0.18, 2.8, 0, 16.78, D / 2 + 1.35, { tile: 3.0, name: 'story-entrance-canopy' });
  addBox(g, M.steelDark, 7.2, 0.10, 0.12, 0, 16.66, D / 2 + 2.68, { tile: 2.0 });

  // 북측(−v) 리본 창 6개
  for (let i = 0; i < 6; i++) {
    const u = -21 + i * 8.4;
    addBox(g, M.glassBlue, 5.6, 1.05, 0.06, u, 15.30, -D / 2 - 0.02, { tile: 4.0, name: 'story-ribbon-window' });
    addBox(g, M.steelDark, 5.7, 0.07, 0.10, u, 15.86, -D / 2 - 0.03, { tile: 2.0 });
    addBox(g, M.steelDark, 5.7, 0.07, 0.10, u, 14.74, -D / 2 - 0.03, { tile: 2.0 });
  }

  // 3) 바닥·지붕 슬래브·파라펫
  addBox(g, M.concreteDark, W - 2 * t, 0.08, D - 2 * t, 0, floorY + 0.06, 0, { tile: 3.0, name: 'story-floor' });
  addBox(g, M.concreteDark, W + 0.6, 0.35, D + 0.6, 0, wallTop + 0.175, 0, { tile: 3.0, name: 'story-roof-slab' });
  addRingWall(g, M.concretePale, W + 0.6, D + 0.6, 0.25, roofY, roofY + 0.35, 0, 0, { tile: 3.0, name: 'story-parapet' });
  // 옥상 표면 (모래·자갈 톤)
  addBox(g, M.graniteDark, W - 1.4, 0.04, D - 1.4, 0, roofY + 0.03, 0, { tile: 2.5 });

  // 4) PV 태양광 패널 72모듈 (4행 × 18열, 경사 22°)
  const pvGeo = new THREE.BoxGeometry(L.pv[0].w, 0.045, L.pv[0].h);
  const pvInst = new THREE.InstancedMesh(pvGeo, M.pvPanel, L.pv.length);
  pvInst.name = 'story-pv-72';
  const legGeo = new THREE.BoxGeometry(0.07, 0.46, 0.07);
  const legInst = new THREE.InstancedMesh(legGeo, M.steelSilver, L.pv.length * 2);
  legInst.name = 'story-pv-legs';
  const mtx = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const eul = new THREE.Euler();
  const one = new THREE.Vector3(1, 1, 1);
  const pos = new THREE.Vector3();
  L.pv.forEach((p, i) => {
    eul.set(p.tilt, 0, 0);
    q.setFromEuler(eul);
    pos.set(p.u, p.y, p.v);
    mtx.compose(pos, q, one);
    pvInst.setMatrixAt(i, mtx);
    // 지지 다리 2개 (패널 하단·상단)
    for (let k = 0; k < 2; k++) {
      const dv = k === 0 ? -p.h * 0.32 : p.h * 0.32;
      const ly = roofY + 0.235 + (k === 0 ? 0.0 : 0.30);
      pos.set(p.u, ly, p.v + dv);
      q.identity();
      mtx.compose(pos, q, one);
      legInst.setMatrixAt(i * 2 + k, mtx);
    }
  });
  pvInst.instanceMatrix.needsUpdate = true;
  legInst.instanceMatrix.needsUpdate = true;
  pvInst.frustumCulled = false;
  legInst.frustumCulled = false;
  g.add(pvInst, legInst);
  // 패널 지지 레일 4쌍
  for (let r = 0; r < 4; r++) {
    const v = L.pv[r * 18].v;
    addBox(g, M.steelSilver, 45.1, 0.07, 0.08, 0, roofY + 0.30, v - 0.30, { tile: 2.0, name: 'story-pv-rail' });
    addBox(g, M.steelSilver, 45.1, 0.07, 0.08, 0, roofY + 0.56, v + 0.30, { tile: 2.0, name: 'story-pv-rail' });
  }

  // 5) 옥상 설비 루버 (동측 끝) + 설비 박스
  const lv = L.louver;
  addBox(g, M.concreteDark, lv.size[0], lv.size[1], lv.size[2], lv.u, roofY + lv.size[1] / 2 + 0.05, lv.v, { tile: 2.5, name: 'story-louver-body' });
  for (let k = 0; k < 5; k++) {
    addBox(g, M.steelDark, lv.size[0] + 0.12, 0.05, 0.14, lv.u, roofY + 0.28 + k * 0.24, lv.v + lv.size[2] / 2 + 0.02, { tile: 2.0 });
  }
  addBox(g, M.steelSilver, 2.2, 1.1, 1.4, -20.5, roofY + 0.6, -3.2, { tile: 2.0, name: 'story-roof-hvac' });
  addBox(g, M.concretePale, 2.8, 1.25, 2.6, -22.6, roofY + 0.67, 1.8, { tile: 2.5, name: 'story-roof-stair' });

  // 6) 동측 앞마당 녹슨 코르텐 강판 경사벽 2면 (하단 매립)
  for (const c of L.corten) {
    const wall = new THREE.Mesh(uvBoxGeometry(c.length, c.height, c.thickness, 2.2), M.corten);
    wall.position.set(c.u, c.y, c.v);
    wall.rotation.x = c.tilt;
    wall.name = `story-${c.id}`;
    g.add(wall);
    // 하단 착지 콘크리트 기초 숄 (지반 매립)
    addBox(g, M.concreteDark, c.length + 0.5, c.baseGroundY - c.bottomY + 0.15, 0.75, c.u, (c.bottomY - 0.15 + c.baseGroundY) / 2, c.bottomV + 0.2, { tile: 2.5, name: `${c.id}-footing` });
    // 상단 캡 (코르텐 두께 마감)
    addBox(g, M.steelDark, c.length + 0.02, 0.07, c.thickness + 0.07, c.u, c.topY, c.topV, { tile: 2.0, rx: c.tilt });
  }

  // 7) 화강암 광장 에이프런
  const ap = L.apron;
  addBox(g, M.granite, ap.u1 - ap.u0, ap.thickness, ap.v1 - ap.v0, (ap.u0 + ap.u1) / 2, ap.topY - ap.thickness / 2, (ap.v0 + ap.v1) / 2, { tile: 2.4, name: 'story-granite-apron' });
  // 에이프런 단차 마감 연석 (동측 끝)
  addBox(g, M.graniteDark, ap.u1 - ap.u0, 0.12, 0.25, (ap.u0 + ap.u1) / 2, ap.topY - 0.02, ap.v1 - 0.125, { tile: 2.4, name: 'story-apron-curb' });

  return g;
}
