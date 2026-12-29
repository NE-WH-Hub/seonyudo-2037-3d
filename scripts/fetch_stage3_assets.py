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

from PIL import Image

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


def to_webp(data, max_px, quality, mode='RGB'):
    im = Image.open(io.BytesIO(data)).convert(mode)
    if max(im.size) > max_px:
        im = im.resize((max_px, max_px), Image.LANCZOS)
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
            webp = to_webp(raw, px, q)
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
                    data = to_webp(raw, px, 80)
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
