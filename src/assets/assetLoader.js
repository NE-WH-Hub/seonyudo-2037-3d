// 선유도 v2 — 3단계 에셋 로더 (PBR 텍스처 8세트 × 3맵 + CC0 .glb 7종)
// · 모든 파일은 저장소 내부 assets/ 상대 경로. 외부 CDN 핫링크 없음.
// · 텍스처: WebP → THREE.Texture (diff = sRGB · nor/arm = linear, RepeatWrapping, Anisotropy)
// · 모델: GLTFLoader 로 읽어 노드 변환을 구워 메시를 1개 BufferGeometry 로 병합 (InstancedMesh 최적화용)

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { STAGE3_TEXTURE_SETS, STAGE3_MODEL_FILES, STAGE3_CREDITS_URL, STAGE3_ASSET_VERSION } from './assetManifest.js';

function resolveUrl(baseUrl, rel) {
  return new URL(rel, baseUrl).href + '?v=' + encodeURIComponent(STAGE3_ASSET_VERSION);
}

function loadTexture(loader, url, srgb, anisotropy) {
  return new Promise((resolve, reject) => {
    loader.load(url, (tex) => {
      tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.anisotropy = anisotropy;
      tex.generateMipmaps = true;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.needsUpdate = true;
      resolve(tex);
    }, undefined, (err) => reject(new Error(`texture load failed: ${url} (${err && err.message ? err.message : err})`)));
  });
}

// GLTF 노드 변환을 지오메트리에 굽고, 메시 전체를 단일 BufferGeometry 로 병합
function mergeGltfScene(scene) {
  scene.updateMatrixWorld(true);
  const posArr = [], norArr = [], uvArr = [], idxArr = [];
  let vOff = 0;
  let material = null;
  let meshCount = 0;
  const normalMat = new THREE.Matrix3();
  scene.traverse((o) => {
    if (!o.isMesh || !o.geometry) return;
    const g = o.geometry;
    const p = g.attributes.position;
    if (!p) return;
    if (!material) material = Array.isArray(o.material) ? o.material[0] : o.material;
    normalMat.getNormalMatrix(o.matrixWorld);
    const v = new THREE.Vector3();
    const n = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld);
      posArr.push(v.x, v.y, v.z);
      if (g.attributes.normal) {
        n.fromBufferAttribute(g.attributes.normal, i).applyMatrix3(normalMat).normalize();
        norArr.push(n.x, n.y, n.z);
      } else {
        norArr.push(0, 1, 0);
      }
      if (g.attributes.uv) uvArr.push(g.attributes.uv.getX(i), g.attributes.uv.getY(i));
      else uvArr.push(0, 0);
    }
    if (g.index) {
      for (let i = 0; i < g.index.count; i++) idxArr.push(g.index.getX(i) + vOff);
    } else {
      for (let i = 0; i < p.count; i++) idxArr.push(vOff + i);
    }
    vOff += p.count;
    meshCount++;
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(posArr, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(norArr, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvArr, 2));
  geo.setIndex(idxArr);
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return { geometry: geo, material, meshCount, vertices: vOff, triangles: idxArr.length / 3 };
}

export async function loadStage3Assets(renderer, baseUrl) {
  const t0 = performance.now();
  const errors = [];
  const texLoader = new THREE.TextureLoader();
  const gltfLoader = new GLTFLoader();
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const textures = {};
  const models = {};
  const texKeys = Object.keys(STAGE3_TEXTURE_SETS);
  const modelKeys = Object.keys(STAGE3_MODEL_FILES);
  let textureFileCount = 0;

  const texJobs = [];
  for (const key of texKeys) {
    const def = STAGE3_TEXTURE_SETS[key];
    textures[key] = { key, label: def.label, source: def.source, maps: {} };
    for (const kind of ['diff', 'nor', 'arm']) {
      const url = resolveUrl(baseUrl, def[kind]);
      texJobs.push(loadTexture(texLoader, url, kind === 'diff', aniso).then((tex) => {
        tex.name = `${key}_${kind}`;
        textures[key].maps[kind] = tex;
        textureFileCount++;
      }).catch((e) => { errors.push(String(e.message || e)); }));
    }
  }
  const modelJobs = modelKeys.map(async (key) => {
    const def = STAGE3_MODEL_FILES[key];
    const url = resolveUrl(baseUrl, def.url);
    try {
      const gltf = await gltfLoader.loadAsync(url);
      const merged = mergeGltfScene(gltf.scene);
      const mat = merged.material;
      if (mat) {
        mat.side = THREE.DoubleSide;
        if (mat.map) mat.map.anisotropy = aniso;
        if (mat.normalMap) mat.normalMap.anisotropy = aniso;
        if (mat.alphaTest > 0 || mat.transparent) { mat.alphaTest = 0.45; mat.transparent = false; mat.depthWrite = true; }
        mat.envMapIntensity = 0.8;
      }
      models[key] = { key, url: def.url, label: def.label, source: def.source, geometry: merged.geometry, material: mat, meshCount: merged.meshCount, vertices: merged.vertices, triangles: merged.triangles };
    } catch (e) {
      errors.push(`model ${key}: ${e && e.message ? e.message : e}`);
    }
  });

  let credits = null;
  const creditsJob = fetch(resolveUrl(baseUrl, STAGE3_CREDITS_URL), { cache: 'no-store' })
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`credits.json HTTP ${r.status}`))))
    .then((j) => { credits = j; })
    .catch((e) => { errors.push(String(e.message || e)); });

  await Promise.all([Promise.all(texJobs), Promise.all(modelJobs), creditsJob]);

  const stats = {
    loaded: errors.length === 0,
    textureSets: texKeys.filter((k) => textures[k].maps.diff && textures[k].maps.nor && textures[k].maps.arm).length,
    textureFiles: textureFileCount,
    glbModels: modelKeys.filter((k) => !!models[k]).length,
    modelTriangles: Object.values(models).reduce((a, m) => a + m.triangles, 0),
    creditsTotalMb: credits ? credits.total_mb : null,
    creditsLicense: credits ? credits.license : null,
    loadMs: Math.round(performance.now() - t0),
    errors: errors.slice(),
  };
  return { textures, models, credits, stats };
}
