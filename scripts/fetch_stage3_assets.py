#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
선유도 v2 리빌드 — 3단계 CC0 에셋 수집·최적화 파이프라인 (Poly Haven, CC0 1.0)

· 소스: https://polyhaven.com (Poly Haven License — 전체 에셋 CC0 / 퍼블릭 도메인)
  API: https://api.polyhaven.com/files/{asset_id}
· 산출:
  assets/textures/{set}_{diff|nor|arm}.webp   (512~1024 px WebP)
  assets/models/{id}.glb                      (GLB 2.0 단일 파일, 텍스처 WebP 내장)
  assets/credits.json                         (에셋 id · 원본 URL · 라이선스 · 용량 기록)
· 실행: python3 scripts/fetch_stage3_assets.py   (네트워크 필요 · Pillow WebP)
"""
import io
import json
import os
import struct
import sys
import time
import urllib.request

import numpy as np
from PIL import Image, ImageEnhance

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ASSETS = os.path.join(ROOT, 'assets')
TEX_DIR = os.path.join(ASSETS, 'textures')
MODEL_DIR = os.path.join(ASSETS, 'models')
UA = {'User-Agent': 'seonyudo-2037-3d-asset-pipeline/1.0'}

# ── 텍스처 세트: 이름 → (Poly Haven asset id, diff px, nor/arm px) ────────────
TEXTURE_SETS = [
    ('concrete', 'concrete_wall_006', 1024, 1024),  # 노출 콘크리트 (이야기관·교량·기둥·검문소)
    ('brick', 'red_brick_03', 1024, 1024),          # 적벽돌 (관리사무소)
    ('corten', 'rust_coarse_01', 1024, 1024),       # 녹슨 코르텐 강판 (이야기관 동측 경사벽)
    ('wood', 'weathered_planks', 1024, 1024),       # 목재 데크 (전망대·계단·조류관찰대·퍼골라)
    ('asphalt', 'asphalt_02', 1024, 1024),          # 아스팔트 (양화대교·순환로)
    ('grass', 'aerial_grass_rock', 1024, 1024),     # 공원 상부 잔디
    ('soil', 'forrest_ground_01', 1024, 1024),      # 식생 사면 흙·풀
    ('granite', 'granite_tile', 1024, 1024),        # 화강암 보도석·광장
]

# 텍스처 세트별 알베도 밝기 보정
DIFF_BOOST = {'concrete': 1.30, 'brick': 1.10, 'corten': 1.12, 'wood': 1.12, 'asphalt': 1.16, 'grass': 1.10, 'soil': 1.10, 'granite': 1.16}

# ── GLB 모델: 이름 → (Poly Haven asset id, 텍스처 px, alpha 합성 여부) ─────────
MODELS = [
    ('bench', 'painted_wooden_bench', 512, False),            # 공원 목재 벤치
    ('planter', 'planter_box_01', 512, False),                # 목재 플랜터 박스
    ('rock', 'rock_07', 512, False),                          # 바위
    ('shrub_a', 'shrub_02', 512, True),                       # 관목 군락 (알파 컷아웃)
    ('shrub_b', 'shrub_03', 512, True),                       # 어린 관목 (알파 컷아웃)
    ('fern', 'fern_02', 512, True),                           # 고사리 (알파 컷아웃)
    ('picnic_set', 'outdoor_table_chair_set_01', 512, False), # 야외 테이블·의자 세트
]

# 모델별 버텍스 클러스터링 데시메이션 세기 (bbox 최대변 / cell). 0/미지정 = 원본 유지.
DECIMATE = {
    'shrub_a': 34.0,   # 27k tris/군락 → 수백 클러스터 카드로 경량화
    'shrub_b': 30.0,
    'fern': 20.0,
    'rock': 46.0,
    'planter': 34.0,
}


def http_get(url, timeout=120):
    for attempt in range(4):
        try:
            req = urllib.request.Request(url, headers=UA)
            with urllib.request.urlopen(req, timeout=timeout) as r:
                return r.read()
        except Exception as e:  # noqa
            if attempt == 3:
                raise
            print(f'    retry {attempt + 1}: {e}')
            time.sleep(1.5 * (attempt + 1))


def api_files(asset_id):
    return json.loads(http_get(f'https://api.polyhaven.com/files/{asset_id}'))


def to_webp(data, max_px, quality, mode='RGB', boost=1.0):
    im = Image.open(io.BytesIO(data)).convert(mode)
    if max(im.size) > max_px:
        im = im.resize((max_px, max_px), Image.LANCZOS)
    if boost != 1.0:
        im = ImageEnhance.Brightness(im).enhance(boost)
    buf = io.BytesIO()
    im.save(buf, 'WEBP', quality=quality, method=6)
    return buf.getvalue()


def fetch_textures(credits):
    os.makedirs(TEX_DIR, exist_ok=True)
    for name, asset_id, diff_px, aux_px in TEXTURE_SETS:
        print(f'[texture] {name} ← {asset_id}')
        files = api_files(asset_id)
        entry = {'id': asset_id, 'kind': 'texture-set', 'name': name,
                 'source': f'https://polyhaven.com/a/{asset_id}',
                 'license': 'CC0 1.0 (Poly Haven License)', 'files': {}}
        for key, api_key, px, q in [('diff', 'Diffuse', diff_px, 82), ('nor', 'nor_gl', aux_px, 80), ('arm', 'arm', aux_px, 78)]:
            url = files[api_key]['1k']['jpg']['url']
            raw = http_get(url)
            webp = to_webp(raw, px, q, 'RGB', DIFF_BOOST.get(name, 1.16) if key == 'diff' else 1.0)
            rel = f'assets/textures/{name}_{key}.webp'
            with open(os.path.join(ROOT, rel), 'wb') as f:
                f.write(webp)
            entry['files'][key] = {'path': rel, 'bytes': len(webp), 'px': px, 'from': url}
            print(f'    {rel}  {len(webp) / 1024:.1f} KB')
        credits.append(entry)


def pack_glb(gltf, bin_bytes, images):
    """gltf(dict) + geometry bin + [(mime, bytes)] → GLB 2.0 (BIN 청크 1개)"""
    gltf = json.loads(json.dumps(gltf))
    # 형상 bin 패딩(4바이트 정렬) 뒤에 이미지 바이트를 이어 붙인 단일 버퍼
    bin_pad = bytes(bin_bytes) + b'\x00' * ((4 - len(bin_bytes) % 4) % 4)
    img_buf = bytearray()
    start_view = len(gltf.setdefault('bufferViews', []))
    new_images = []
    for i, (mime, data) in enumerate(images):
        while len(img_buf) % 4:
            img_buf.append(0)
        gltf['bufferViews'].append({'buffer': 0, 'byteOffset': len(bin_pad) + len(img_buf), 'byteLength': len(data)})
        img_buf.extend(data)
        new_images.append({'bufferView': start_view + i, 'mimeType': mime})
    merged = bytearray(bin_pad)
    merged.extend(img_buf)
    while len(merged) % 4:
        merged.append(0)
    gltf['buffers'] = [{'byteLength': len(merged)}]
    for bv in gltf['bufferViews'][:start_view]:
        bv['buffer'] = 0
    gltf['images'] = new_images

    json_bytes = json.dumps(gltf, separators=(',', ':')).encode('utf-8')
    while len(json_bytes) % 4:
        json_bytes += b' '
    total = 12 + 8 + len(json_bytes) + 8 + len(merged)
    out = bytearray()
    out += struct.pack('<4sII', b'glTF', 2, total)
    out += struct.pack('<I4s', len(json_bytes), b'JSON') + json_bytes
    out += struct.pack('<I4s', len(merged), b'BIN\x00') + bytes(merged)
    return bytes(out)


# ── GLB 메시 경량화 (버텍스 클러스터링 데시메이션, numpy) ───────────────────────
_COMP = {5126: np.float32, 5123: np.uint16, 5125: np.uint32, 5121: np.uint8}
_NCOMP = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}


def _read_accessor(gltf, bin_bytes, idx):
    acc = gltf['accessors'][idx]
    bv = gltf['bufferViews'][acc['bufferView']]
    dt = np.dtype(_COMP[acc['componentType']])
    n = _NCOMP[acc['type']]
    off = bv.get('byteOffset', 0) + acc.get('byteOffset', 0)
    stride = bv.get('byteStride', 0) or (dt.itemsize * n)
    count = acc['count']
    if stride == dt.itemsize * n:
        arr = np.frombuffer(bin_bytes, dtype=dt, count=count * n, offset=off).reshape(count, n)
    else:
        arr = np.zeros((count, n), dtype=dt)
        for i in range(count):
            arr[i] = np.frombuffer(bin_bytes, dtype=dt, count=n, offset=off + i * stride)
    return arr.astype(np.float64 if dt == np.float32 else dt)


def decimate_gltf(gltf, bin_bytes, cell_ratio):
    """모든 mesh primitive 를 버텍스 클러스터링으로 경량화한 새 (gltf, bin) 반환"""
    gltf = json.loads(json.dumps(gltf))
    new_bin = bytearray()
    new_views = []
    new_accs = []

    def add_view(data, target=None):
        while len(new_bin) % 4:
            new_bin.append(0)
        off = len(new_bin)
        new_bin.extend(data)
        v = {'buffer': 0, 'byteOffset': off, 'byteLength': len(data)}
        if target:
            v['target'] = target
        new_views.append(v)
        return len(new_views) - 1

    def add_acc(arr, ctype, atype, target, minmax=False):
        data = np.ascontiguousarray(arr).tobytes()
        view = add_view(data, target)
        a = {'bufferView': view, 'componentType': ctype, 'count': int(len(arr)), 'type': atype}
        if minmax:
            a['min'] = [float(x) for x in np.min(arr, axis=0)]
            a['max'] = [float(x) for x in np.max(arr, axis=0)]
        new_accs.append(a)
        return len(new_accs) - 1

    report = []
    for mesh in gltf.get('meshes', []):
        for prim in mesh.get('primitives', []):
            attr = prim['attributes']
            pos = _read_accessor(gltf, bin_bytes, attr['POSITION']).astype(np.float32)
            nor = _read_accessor(gltf, bin_bytes, attr['NORMAL']).astype(np.float32) if 'NORMAL' in attr else np.zeros_like(pos)
            uv = _read_accessor(gltf, bin_bytes, attr['TEXCOORD_0']).astype(np.float32) if 'TEXCOORD_0' in attr else np.zeros((len(pos), 2), dtype=np.float32)
            idx_dt = _read_accessor(gltf, bin_bytes, prim['indices'])
            idx = idx_dt.reshape(-1).astype(np.int64)
            span = float(np.max(pos.max(axis=0) - pos.min(axis=0))) or 1.0
            cell = span / cell_ratio
            keys = np.floor((pos - pos.min(axis=0)) / cell).astype(np.int64)
            _, first_idx, inv = np.unique(keys, axis=0, return_index=True, return_inverse=True)
            # 클러스터 대표 버텍스 = first_idx (정렬 순서 무관)
            tris = inv[idx.reshape(-1, 3)]
            keep = (tris[:, 0] != tris[:, 1]) & (tris[:, 1] != tris[:, 2]) & (tris[:, 0] != tris[:, 2])
            tris = tris[keep]
            # 사용되지 않는 클러스터 제거 & 재인덱싱
            used = np.unique(tris)
            remap = np.full(len(first_idx), -1, dtype=np.int64)
            remap[used] = np.arange(len(used))
            tris = remap[tris]
            src = first_idx[used]
            npos = pos[src]
            nnor = nor[src]
            nuv = uv[src]
            # 노멀 재정규화
            ln = np.linalg.norm(nnor, axis=1, keepdims=True)
            ln[ln == 0] = 1.0
            nnor = (nnor / ln).astype(np.float32)
            new_attr = {
                'POSITION': add_acc(npos.astype(np.float32), 5126, 'VEC3', 34962, minmax=True),
                'NORMAL': add_acc(nnor, 5126, 'VEC3', 34962),
                'TEXCOORD_0': add_acc(nuv.astype(np.float32), 5126, 'VEC2', 34962),
            }
            for k, v in attr.items():
                if k not in new_attr:
                    new_attr[k] = v  # (TEXCOORD_1 등은 이번 모델에 없음)
            prim['attributes'] = new_attr
            max_i = int(tris.max()) if len(tris) else 0
            if max_i < 65535:
                prim['indices'] = add_acc(tris.reshape(-1, 1).astype(np.uint16), 5123, 'SCALAR', 34963)
            else:
                prim['indices'] = add_acc(tris.reshape(-1, 1).astype(np.uint32), 5125, 'SCALAR', 34963)
            prim.pop('mode', None)
            report.append((len(pos), len(npos), len(idx) // 3, len(tris)))
    gltf['bufferViews'] = new_views
    gltf['accessors'] = new_accs
    gltf['buffers'] = [{'byteLength': len(new_bin)}]
    for a in gltf.get('accessors', []):
        a.pop('normalized', None)
    return gltf, bytes(new_bin), report


def fetch_models(credits):
    os.makedirs(MODEL_DIR, exist_ok=True)
    for name, asset_id, px, use_alpha in MODELS:
        print(f'[model] {name} ← {asset_id}')
        files = api_files(asset_id)
        g = files['gltf']['1k']['gltf']
        gltf = json.loads(http_get(g['url']))
        inc = g.get('include', {})
        bin_uri = gltf['buffers'][0]['uri']
        bin_bytes = http_get(inc[bin_uri]['url'])
        if DECIMATE.get(name):
            gltf, bin_bytes, rep = decimate_gltf(gltf, bin_bytes, DECIMATE[name])
            print(f'    decimated ×{DECIMATE[name]}: tris {sum(r[2] for r in rep)} → {sum(r[3] for r in rep)} · verts {sum(r[0] for r in rep)} → {sum(r[1] for r in rep)}')
        alpha_map = None
        if use_alpha and 'Alpha' in files:
            alpha_map = http_get(files['Alpha']['1k']['jpg']['url'])

        images = []
        src_notes = []
        for im in gltf.get('images', []):
            uri = im['uri']
            url = inc[uri]['url']
            raw = http_get(url)
            base = Image.open(io.BytesIO(raw))
            if 'diff' in uri:
                if alpha_map is not None:
                    a = Image.open(io.BytesIO(alpha_map)).convert('L')
                    rgb = base.convert('RGB')
                    if a.size != rgb.size:
                        a = a.resize(rgb.size, Image.LANCZOS)
                    rgba = rgb.copy()
                    rgba.putalpha(a)
                    if max(rgba.size) > px:
                        rgba = rgba.resize((px, px), Image.LANCZOS)
                    buf = io.BytesIO()
                    rgba.save(buf, 'WEBP', quality=80, method=6)
                    data = buf.getvalue()
                else:
                    data = to_webp(raw, px, 80, 'RGB', 1.08)
            elif 'nor' in uri:
                data = to_webp(raw, px, 80)
            else:
                data = to_webp(raw, px, 76)
            images.append(('image/webp', data))
            src_notes.append({'from': url, 'bytes': len(data)})
        glb = pack_glb(gltf, bin_bytes, images)
        rel = f'assets/models/{name}.glb'
        with open(os.path.join(ROOT, rel), 'wb') as f:
            f.write(glb)
        print(f'    {rel}  {len(glb) / 1024:.1f} KB  (bin {len(bin_bytes) / 1024:.0f} KB, images {len(images)})')
        credits.append({
            'id': asset_id, 'kind': 'glb-model', 'name': name,
            'source': f'https://polyhaven.com/a/{asset_id}',
            'license': 'CC0 1.0 (Poly Haven License)',
            'files': {name: {'path': rel, 'bytes': len(glb), 'px': px, 'alpha': bool(use_alpha)}},
            'source_images': src_notes,
        })


def main():
    t0 = time.time()
    credits = []
    fetch_textures(credits)
    fetch_models(credits)
    # 합계 용량
    total = 0
    for dp, _, fs in os.walk(ASSETS):
        for f in fs:
            if f.endswith(('.webp', '.glb')):
                total += os.path.getsize(os.path.join(dp, f))
    manifest = {
        'generator': 'scripts/fetch_stage3_assets.py',
        'license': 'CC0 1.0 Universal (Poly Haven — https://polyhaven.com/license)',
        'note': '100% CC0 / 퍼블릭 도메인 · 외부 CDN 핫링크 없이 저장소 내부 번들',
        'total_bytes': total,
        'total_mb': round(total / (1024 * 1024), 2),
        'assets': credits,
    }
    with open(os.path.join(ASSETS, 'credits.json'), 'w', encoding='utf-8') as f:
        json.dump(manifest, f, ensure_ascii=False, indent=1)
    print(f'\nTOTAL assets: {total / (1024 * 1024):.2f} MB · {time.time() - t0:.1f}s')


if __name__ == '__main__':
    sys.exit(main())
