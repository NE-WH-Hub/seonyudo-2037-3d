// 선유도 v2 — 3단계: 선유정 (전통 정자 · 18×18 footprint · rot 0)
// · 화강암 기단(사면 매립) + 목조 기둥 12개 + 창방·평방 + 곡면 우진각(사각) 기와지붕 + 현판
// · 기와지붕은 파라메트릭 처마→용마루 곡면(완만→급경사) 메시로 생성.

import * as THREE from 'three';
import { makeRoot, addBox, addBeam, addCyl, uvBoxGeometry } from './buildKit.js';

function buildHipRoofGeometry(a, b, r, rise, cw, cd) {
  const nS = 24, nT = 10;
  const pos = [], uv = [], idx = [];
  const f = (t) => 0.42 * t + 0.58 * Math.pow(t, 1.9);
  const pushGrid = (fn, uvWidth) => {
    const base = pos.length / 3;
    for (let it = 0; it <= nT; it++) {
      const t = it / nT;
      for (let is = 0; is <= nS; is++) {
        const s = (is / nS) * 2 - 1;
        const p = fn(s, t);
        pos.push(p[0], p[1], p[2]);
        uv.push(((s + 1) / 2) * uvWidth / cw, t * 4.2 / cd);
      }
    }
    for (let it = 0; it < nT; it++) {
      for (let is = 0; is < nS; is++) {
        const i0 = base + it * (nS + 1) + is;
        const i1 = i0 + 1, i2 = i0 + (nS + 1), i3 = i2 + 1;
        idx.push(i0, i1, i2, i1, i3, i2);
      }
    }
  };
  // +v 슬로프 (남쪽), −v 슬로프 (북쪽)
  pushGrid((s, t) => [s * (a * (1 - t) + r * t), f(t) * rise, b * (1 - t)], 2 * a);
  pushGrid((s, t) => [-s * (a * (1 - t) + r * t), f(t) * rise, -b * (1 - t)], 2 * a);
  // +u / −u 우진각 삼각면
  pushGrid((s, t) => [a * (1 - t) + r * t, f(t) * rise, -s * b * (1 - t)], 2 * b);
  pushGrid((s, t) => [-(a * (1 - t) + r * t), f(t) * rise, s * b * (1 - t)], 2 * b);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

function plaqueTexture(text) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 160;
  const g = c.getContext('2d');
  g.fillStyle = '#231a12'; g.fillRect(0, 0, c.width, c.height);
  g.strokeStyle = '#b8964f'; g.lineWidth = 8; g.strokeRect(8, 8, c.width - 16, c.height - 16);
  g.fillStyle = '#e8d49a'; g.font = 'bold 92px "Noto Serif KR", "Batang", serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, c.width / 2, c.height / 2 + 6);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export function buildSeonyujeong(L, M) {
  const g = makeRoot(L.center, L.rot, 'building-seonyujeong');
  g.userData = { kind: 'building', buildingId: 'seonyujeong' };
  const topY = L.podiumTopY;          // 13.90
  const baseY = L.podiumBaseY;        // 9.567 (사면 매립)
  const pw = L.podiumW, pd = L.podiumD;

  // 1) 화강암 기단 (매립) + 상판
  const podH = topY - baseY;
  addBox(g, M.graniteDark, pw, podH, pd, 0, baseY + podH / 2, 0, { tile: 2.2, name: 'sj-podium' });
  addBox(g, M.granite, pw + 0.5, 0.12, pd + 0.5, 0, topY - 0.06, 0, { tile: 2.2, name: 'sj-podium-cap' });
  // 계단 (로컬 −v 에서 기단 위로) — 기단 상면이 지면보다 높으면(사용자 dy +1.1) 디딤을 늘려 지면까지 내린다
  const nSteps = L.stairSteps || 2;
  if (nSteps === 2) {
    for (let k = 0; k < 2; k++) {
      addBox(g, M.granite, 3.2, 0.12, 0.42, 0, topY - 0.06 - (k + 1) * 0.12, -pd / 2 - 0.21 - k * 0.4, { tile: 2.0, name: 'sj-step' });
    }
  } else {
    const sRise = (topY - (L.stairGroundY != null ? L.stairGroundY : topY - 0.24)) / nSteps;
    const sTread = L.stairTread || 0.42;
    const sBase = (L.stairGroundY != null ? L.stairGroundY : topY - 0.24) - 0.06;   // 지면 아래 6 cm 매립
    for (let k = 0; k < nSteps; k++) {
      const stepTop = topY - (k + 1) * sRise;
      const h = stepTop - sBase;
      addBox(g, M.granite, 3.2, h, sTread, 0, sBase + h / 2, -pd / 2 - 0.21 - k * sTread, { tile: 2.0, name: 'sj-step' });
    }
  }

  // 2) 목조 기둥 12개 + 주초석
  for (const c of L.columns) {
    addCyl(g, M.graniteDark, 0.30, 0.34, 0.16, c.u, topY + 0.08, c.v, { radial: 12, tile: 1.5, name: 'sj-col-base' });
    addCyl(g, M.woodWarm, c.radius, c.radius, L.columnHeight, c.u, topY + L.columnHeight / 2 + 0.08, c.v, { radial: 12, tile: 1.6, name: 'sj-column' });
  }
  const beamTop = L.eaveY - 0.02;          // 16.80
  const beamY = beamTop - 0.17;
  const colTop = topY + 0.08 + L.columnHeight; // 16.78
  // 창방 (기둥열 연결 보)
  const colUmin = -5.4, colUmax = 5.4, colVmin = -4.2, colVmax = 4.2;
  for (const v of [-4.2, 0, 4.2]) {
    addBeam(g, M.woodDark, [colUmin - 0.5, colTop - 0.16, v], [colUmax + 0.5, colTop - 0.16, v], 0.24, 0.32, { tile: 1.6, name: 'sj-changbang' });
  }
  for (const u of [-5.4, -1.8, 1.8, 5.4]) {
    addBeam(g, M.woodWarm, [u, colTop - 0.16, colVmin - 0.5], [u, colTop - 0.16, colVmax + 0.5], 0.24, 0.32, { tile: 1.6, name: 'sj-changbang' });
  }
  // 평방·처마 도리 (기둥 위 사각 링)
  const ringU = colUmax + 0.95, ringV = colVmax + 0.85;
  const ringY = colTop + 0.12;
  addBeam(g, M.woodDark, [-ringU, ringY, ringV], [ringU, ringY, ringV], 0.26, 0.26, { tile: 1.6, name: 'sj-eave-purlin' });
  addBeam(g, M.woodDark, [-ringU, ringY, -ringV], [ringU, ringY, -ringV], 0.26, 0.26, { tile: 1.6, name: 'sj-eave-purlin' });
  addBeam(g, M.woodDark, [-ringU, ringY, -ringV], [-ringU, ringY, ringV], 0.26, 0.26, { tile: 1.6, name: 'sj-eave-purlin' });
  addBeam(g, M.woodDark, [ringU, ringY, -ringV], [ringU, ringY, ringV], 0.26, 0.26, { tile: 1.6, name: 'sj-eave-purlin' });
  // 포작 (기둥 상부 벽돌형 블록)
  for (const c of L.columns) {
    addBox(g, M.woodDark, 0.42, 0.22, 0.42, c.u, colTop + 0.05, c.v, { tile: 1.4, name: 'sj-bracket' });
  }

  // 3) 기와지붕 (곡면 우진각)
  const a = L.eaveHalfU, b = L.eaveHalfV, r = L.ridgeHalf, rise = L.roofRise;
  const roofMat = M.roofTile.clone();
  roofMat.side = THREE.DoubleSide;
  const roofGeo = buildHipRoofGeometry(a, b, r, rise, 1.1, 1.1);
  const roof = new THREE.Mesh(roofGeo, roofMat);
  roof.position.y = L.eaveY;
  roof.name = 'sj-roof-tiles';
  g.add(roof);
  // 처마 밑 천장 (목재)
  const soffit = new THREE.Mesh(new THREE.BoxGeometry(a * 2 - 0.5, 0.1, b * 2 - 0.5), M.woodDark);
  soffit.position.set(0, L.eaveY - 0.02, 0);
  soffit.name = 'sj-soffit';
  g.add(soffit);
  // 처마 끝단 판 (목재 부연)
  addBox(g, M.woodDark, a * 2 + 0.1, 0.16, 0.18, 0, L.eaveY + 0.02, b, { tile: 1.6, name: 'sj-eave-fascia' });
  addBox(g, M.woodDark, a * 2 + 0.1, 0.16, 0.18, 0, L.eaveY + 0.02, -b, { tile: 1.6, name: 'sj-eave-fascia' });
  addBox(g, M.woodDark, 0.18, 0.16, b * 2 + 0.1, a, L.eaveY + 0.02, 0, { tile: 1.6, name: 'sj-eave-fascia' });
  addBox(g, M.woodDark, 0.18, 0.16, b * 2 + 0.1, -a, L.eaveY + 0.02, 0, { tile: 1.6, name: 'sj-eave-fascia' });
  // 용마루 + 추녀마루(4모서리)
  addBox(g, M.roofTileRidge, r * 2 + 0.6, 0.34, 0.42, 0, L.eaveY + rise + 0.1, 0, { tile: 1.2, name: 'sj-ridge' });
  addBox(g, M.roofTileRidge, 0.5, 0.42, 0.5, r + 0.15, L.eaveY + rise + 0.16, 0, { tile: 1.2, name: 'sj-ridge-end' });
  addBox(g, M.roofTileRidge, 0.5, 0.42, 0.5, -r - 0.15, L.eaveY + rise + 0.16, 0, { tile: 1.2, name: 'sj-ridge-end' });
  for (const su of [-1, 1]) {
    for (const sv of [-1, 1]) {
      addBeam(g, M.roofTileRidge, [su * (a - 0.05), L.eaveY + 0.14, sv * (b - 0.05)], [su * r, L.eaveY + rise + 0.22, 0], 0.2, 0.18, { tile: 1.2, name: 'sj-hip-ridge' });
    }
  }

  // 4) 현판 ("선유정") — 북측 처마 아래
  const plaqueMat = new THREE.MeshStandardMaterial({ map: plaqueTexture('선유정'), roughness: 0.6, metalness: 0.1 });
  const plaque = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.66, 0.08), plaqueMat);
  plaque.position.set(0, colTop - 0.28, -ringV - 0.16);
  plaque.name = 'sj-plaque';
  g.add(plaque);

  return g;
}
