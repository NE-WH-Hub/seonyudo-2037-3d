// 선유도 v2 — 3단계: 관리사무소(구 비지터센터) — 적벽돌 외벽 + 실측 층고
// · 1F EL +16.40 (y 13.90) → 본관 지붕 EL +20.20 (y 17.70) → 중앙 코어 최상 EL +23.29 (y 20.79)
// · 적벽돌 PBR(0.5B 점토벽돌 톤) · 남측 출입구·캐노피 · 중앙 코어 유리·루버 · 옥상 설비

import * as THREE from 'three';
import { makeRoot, addBox, addBeam, addCyl, addRingWall, uvBoxGeometry } from './buildKit.js';

function textTexture(text, bg, fg) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = bg || '#2c343a'; g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = fg || '#f1efe8'; g.font = 'bold 62px "Noto Sans KR", "Malgun Gothic", sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, c.width / 2, c.height / 2 + 4);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function buildManagementOffice(L, M) {
  const g = makeRoot(L.center, L.rot, 'building-managementOffice');
  g.userData = { kind: 'building', buildingId: 'managementOffice' };
  const W = L.size[0], D = L.size[1];
  const f1 = L.floor1Y, roofY = L.roofY, slabB = L.slabBottomY;
  const wallH = slabB - f1;

  // 1) 기초 플린스
  addBox(g, M.concreteDark, W + 0.8, f1 - L.baseY, D + 0.8, 0, (L.baseY + f1) / 2, 0, { tile: 2.6, name: 'mo-plinth' });
  // 2) 적벽돌 본관 매스
  addBox(g, M.brick, W, wallH, D, 0, f1 + wallH / 2, 0, { tile: 2.0, name: 'mo-brick-body' });
  // 1F 바닥 띠 (화강암 기단 마감)
  addBox(g, M.graniteDark, W + 0.16, 0.42, D + 0.16, 0, f1 + 0.21, 0, { tile: 2.0, name: 'mo-base-band' });

  // 3) 남측(+v) 주출입구 + 유리 + 캐노피
  addBox(g, M.glassBlueDark, 4.4, 2.35, 0.10, 0, f1 + 1.30, D / 2 + 0.05, { tile: 3.0, name: 'mo-entrance-glass' });
  addBox(g, M.steelDark, 0.14, 2.45, 0.18, -2.25, f1 + 1.32, D / 2 + 0.06, { tile: 1.5 });
  addBox(g, M.steelDark, 0.14, 2.45, 0.18, 2.25, f1 + 1.32, D / 2 + 0.06, { tile: 1.5 });
  addBox(g, M.steelDark, 4.7, 0.16, 0.20, 0, f1 + 2.58, D / 2 + 0.06, { tile: 1.5 });
  addBox(g, M.steelDark, 0.08, 2.30, 0.14, 0, f1 + 1.30, D / 2 + 0.09, { tile: 1.5 });
  addBox(g, M.concretePale, 6.4, 0.18, 2.6, 0, 16.58, D / 2 + 1.35, { tile: 2.5, name: 'mo-canopy' });
  addCyl(g, M.steelSilver, 0.09, 0.09, 16.49 - L.groundY, -2.9, (16.49 + L.groundY) / 2, D / 2 + 2.3, { radial: 10, tile: 1.2, name: 'mo-canopy-post' });
  addCyl(g, M.steelSilver, 0.09, 0.09, 16.49 - L.groundY, 2.9, (16.49 + L.groundY) / 2, D / 2 + 2.3, { radial: 10, tile: 1.2, name: 'mo-canopy-post' });
  // 현판
  const signMat = new THREE.MeshStandardMaterial({ map: textTexture('관리사무소', '#2b3339', '#f2efe6'), roughness: 0.6, metalness: 0.1 });
  const sign = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.6, 0.08), signMat);
  sign.position.set(0, f1 + 3.12, D / 2 + 0.10);
  sign.name = 'mo-sign';
  g.add(sign);

  // 남측 창 2×3 (출입구 양옆)
  for (const u of [-10.5, -7.2, 7.2, 10.5]) {
    addBox(g, M.glassBlue, 2.3, 1.55, 0.08, u, f1 + 1.75, D / 2 + 0.04, { tile: 3.0, name: 'mo-window-s' });
    addBox(g, M.steelDark, 2.4, 0.07, 0.12, u, f1 + 2.56, D / 2 + 0.05, { tile: 1.5 });
    addBox(g, M.steelDark, 2.4, 0.07, 0.12, u, f1 + 0.94, D / 2 + 0.05, { tile: 1.5 });
  }
  // 북측(−v) 리본 창 4분절
  for (const u of [-9.3, -3.1, 3.1, 9.3]) {
    addBox(g, M.glassBlue, 5.4, 1.15, 0.08, u, f1 + 1.95, -D / 2 - 0.04, { tile: 3.0, name: 'mo-window-n' });
    addBox(g, M.steelDark, 5.5, 0.07, 0.12, u, f1 + 2.56, -D / 2 - 0.05, { tile: 1.5 });
    addBox(g, M.steelDark, 5.5, 0.07, 0.12, u, f1 + 1.34, -D / 2 - 0.05, { tile: 1.5 });
  }
  // 동·서 끝벽 창
  for (const sgn of [-1, 1]) {
    for (const v of [-4.2, 0, 4.2]) {
      addBox(g, M.glassBlue, 0.08, 1.4, 2.6, sgn * (W / 2 + 0.04), f1 + 1.8, v, { tile: 3.0, name: 'mo-window-e' });
    }
  }

  // 4) 지붕 슬래브 + 파라펫 + 옥상
  addBox(g, M.concretePale, W + 1.3, 0.32, D + 1.3, 0, roofY - 0.16, 0, { tile: 2.6, name: 'mo-roof-slab' });
  addRingWall(g, M.concrete, W + 1.3, D + 1.3, 0.28, roofY, L.parapetTopY, 0, 0, { tile: 2.2, name: 'mo-parapet' });
  addBox(g, M.graniteDark, W - 0.2, 0.05, D - 0.2, 0, roofY + 0.025, 0, { tile: 2.4, name: 'mo-roof-deck' });
  addBox(g, M.steelSilver, 3.4, 1.05, 2.0, -9.0, roofY + 0.56, 4.0, { tile: 1.8, name: 'mo-roof-hvac' });
  addBox(g, M.steelSilver, 2.2, 0.85, 1.8, 9.6, roofY + 0.46, -4.4, { tile: 1.8, name: 'mo-roof-hvac' });

  // 5) 중앙 코어 (EL +23.29 = y 20.79)
  const coreW = L.coreSize[0], coreD = L.coreSize[1];
  const coreBase = f1;
  const coreH = L.coreTopY - coreBase;
  addBox(g, M.concretePale, coreW, coreH, coreD, 0, coreBase + coreH / 2, 0, { tile: 3.0, name: 'mo-core' });
  // 코어 상부 유리 띠 + 루버
  addBox(g, M.glassBlueDark, coreW + 0.1, 1.25, coreD - 1.2, 0, roofY + 1.45, 0, { tile: 3.0, name: 'mo-core-glass' });
  addBox(g, M.glassBlueDark, coreW - 1.2, 1.25, coreD + 0.1, 0, roofY + 1.45, 0, { tile: 3.0, name: 'mo-core-glass' });
  for (let u = -coreW / 2 + 0.6; u <= coreW / 2 - 0.6 + 1e-6; u += 1.1) {
    addBox(g, M.steelWhite, 0.07, 1.3, 0.12, u, roofY + 1.45, coreD / 2 - 0.55, { tile: 1.2 });
    addBox(g, M.steelWhite, 0.07, 1.3, 0.12, u, roofY + 1.45, -coreD / 2 + 0.55, { tile: 1.2 });
  }
  addBox(g, M.concrete, coreW + 0.6, 0.28, coreD + 0.6, 0, L.coreTopY + 0.14, 0, { tile: 2.6, name: 'mo-core-cap' });
  addBox(g, M.steelDark, coreW - 1.4, 0.22, coreD - 1.4, 0, L.coreTopY + 0.39, 0, { tile: 2.0, name: 'mo-core-louver' });

  // 6) 정면 화강암 광장 (남측 캐노피 앞)
  addBox(g, M.granite, 14.0, 0.10, 6.0, 0, L.groundY + 0.05, D / 2 + 3.1, { tile: 2.2, name: 'mo-plaza' });

  return g;
}
