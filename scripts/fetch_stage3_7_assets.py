#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
선유도 v2 리빌드 — 3.7단계 CC0 에셋 추가 수집 (Poly Haven, CC0 1.0)

· 3.7단계 「전 구역 실사 전수 조사 + 빈 공간 일괄 채우기」용 추가 에셋.
  - 텍스처 5세트: 자갈·하천돌(pebble) · 습지 흙(mud) · 낙엽·숲바닥(leaves) · 야생초지(meadow) · 이끼 바위(rockmoss)
  - 모델 22종: 억새·야생초·들꽃(6) · 관목·잡초·이끼(5) · 바위·자갈(3) · 화분·야외탁자·쓰레기통·망원경(7) … 알파 컷아웃 포함
· 기존 `assets/credits.json` 에 항목을 이어 붙이고 합계 용량을 다시 계산한다(기존 자산 파일은 그대로).
· 실행: python3 scripts/fetch_stage3_7_assets.py   (네트워크 필요 · Pillow WebP · numpy)
"""
import io
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import fetch_stage3_assets as base  # noqa: E402
from fetch_stage3_assets import api_files, http_get, to_webp, pack_glb, decimate_gltf, ROOT, ASSETS, TEX_DIR, MODEL_DIR  # noqa: E402
from PIL import Image, ImageEnhance  # noqa: E402

# ── 3.7 텍스처 세트: 이름 → (Poly Haven asset id, diff px, aux px) ────────────
TEXTURE_SETS_37 = [
    ('pebble', 'ganges_river_pebbles', 1024, 1024),   # 환경계류 하천 자갈·조약돌 바닥
    ('mud', 'brown_mud_rocks_01', 1024, 1024),       # 자생습초지·계류 둔덕의 젖은 흙·돌
    ('leaves', 'forest_leaves_02', 1024, 1024),      # 선유정 뒤 숲 바닥 낙엽·이끼
    ('meadow', 'leafy_grass', 1024, 1024),           # 야생초지·들꽃 초지 바닥
    ('rockmoss', 'mossy_rock', 1024, 1024),          # 이끼 낀 자연석 호안
]
DIFF_BOOST_37 = {'pebble': 1.06, 'mud': 1.10, 'leaves': 1.12, 'meadow': 1.12, 'rockmoss': 1.08}

# ── 3.7 GLB 모델: 이름 → (Poly Haven asset id, 텍스처 px, alpha 합성 여부) ────
MODELS_37 = [
    # 초지·수변 초본 (알파 컷아웃)
    ('grass_a', 'grass_medium_01', 512, True),        # 긴 풀포기
    ('grass_b', 'grass_medium_02', 512, True),        # 여린 풀포기
    ('grass_c', 'grass_bermuda_01', 512, True),       # 뭉쳐 자라는 잔디·억새 포기
    ('flower_a', 'celandine_01', 512, True),          # 노란 들꽃 (애기똥풀)
    ('flower_b', 'flower_ursinia', 512, True),        # 주황 들꽃
    ('flower_c', 'flower_gazania', 512, True),        # 가자니아 (주황)
    ('flower_d', 'periwinkle_plant', 512, False),     # 보라빛 작은 꽃 (빙카)
    ('dandelion', 'dandelion_01', 512, True),         # 민들레
    # 관목·잡초·이끼
    ('shrub_c', 'shrub_01', 512, True),               # 꽃 피는 관목 군락
    ('shrub_d', 'shrub_04', 512, True),               # 둥근 관목
    ('nettle', 'nettle_plant', 512, True),            # 쐐기풀·수변 잡초
    ('weed', 'weed_plant_02', 512, True),             # 야생 잡초
    ('moss', 'moss_01', 512, True),                   # 이끼 덩어리
    # 자연석·자갈
    ('rock_b', 'rock_09', 512, False),                # 계류 자연석
    ('rock_moss', 'rock_moss_set_01', 512, False),    # 이끼 낀 돌
    ('boulder', 'boulder_01', 512, False),            # 큰 호안 바위
    ('stone', 'stone_01', 512, False),                # 조약돌·자갈 무리
    # 공원 소품
    ('potted_a', 'potted_plant_01', 512, False),      # 화분 식물
    ('pot_clay', 'planter_pot_clay', 512, False),     # 점토 화분
    ('picnic_table', 'wooden_picnic_table', 512, False),  # 목재 피크닉 탁자
    ('trash_can', 'metal_trash_can', 512, False),     # 공원 쓰레기통
    ('binoculars', 'vintage_binocular', 512, False),  # 조류전망대 망원경
]
DECIMATE_37 = {
    'grass_a': 4.0, 'grass_b': 8.0, 'grass_c': 30.0,
    'flower_a': 8.0, 'flower_b': 6.0, 'flower_c': 6.0, 'flower_d': 8.0, 'dandelion': 7.0,
    'shrub_c': 24.0, 'shrub_d': 12.0, 'nettle': 5.0, 'weed': 6.0, 'moss': 16.0,
    'rock_b': 9.0, 'rock_moss': 5.0, 'boulder': 7.0, 'stone': 7.0,
    'potted_a': 6.0, 'pot_clay': 8.0, 'picnic_table': 40.0, 'trash_can': 5.0, 'binoculars': 5.0,
}


def fetch_texture(name, asset_id, diff_px, aux_px):
    print(f'[texture37] {name} ← {asset_id}')
    files = api_files(asset_id)
    entry = {'id': asset_id, 'kind': 'texture-set', 'name': name,
             'source': f'https://polyhaven.com/a/{asset_id}',
             'license': 'CC0 1.0 (Poly Haven License)', 'files': {}}
    for key, api_key, px, q in [('diff', 'Diffuse', diff_px, 82), ('nor', 'nor_gl', aux_px, 80), ('arm', 'arm', aux_px, 78)]:
        url = files[api_key]['1k']['jpg']['url']
        raw = http_get(url)
        webp = to_webp(raw, px, q, 'RGB', DIFF_BOOST_37.get(name, 1.10) if key == 'diff' else 1.0)
        rel = f'assets/textures/{name}_{key}.webp'
        with open(os.path.join(ROOT, rel), 'wb') as f:
            f.write(webp)
        entry['files'][key] = {'path': rel, 'bytes': len(webp), 'px': px, 'from': url}
        print(f'    {rel}  {len(webp) / 1024:.1f} KB')
    return entry


def fetch_model(name, asset_id, px, use_alpha):
    print(f'[model37] {name} ← {asset_id}')
    files = api_files(asset_id)
    g = files['gltf']['1k']['gltf']
    gltf = json.loads(http_get(g['url']))
    inc = g.get('include', {})
    bin_uri = gltf['buffers'][0]['uri']
    bin_bytes = http_get(inc[bin_uri]['url'])
    if DECIMATE_37.get(name):
        # 클러스터 셀이 너무 거칠어 삼각형이 모두 사라지는 모델은 더 촘촘한 비율로 재시도하고,
        # 그래도 실패하면 원본 지오메트리를 그대로 쓴다(빈 메시 금지).
        base_ratio = DECIMATE_37[name]
        done = False
        for mul in (1.0, 2.0, 4.0, 8.0):
            try:
                g2, b2, rep = decimate_gltf(gltf, bin_bytes, base_ratio * mul)
                if sum(r[3] for r in rep) > 0:
                    gltf, bin_bytes = g2, b2
                    print(f'    decimated ×{base_ratio * mul:g}: tris {sum(r[2] for r in rep)} → {sum(r[3] for r in rep)} · verts {sum(r[0] for r in rep)} → {sum(r[1] for r in rep)}')
                    done = True
                    break
            except Exception as e:  # noqa
                print(f'    decimate ×{base_ratio * mul:g} 실패: {e}')
        if not done:
            print(f'    decimate 생략(원본 유지): {name}')
        # 데시메이션은 accessor 배열을 새로 쓰므로, 남겨 둔 부가 속성(COLOR_0·COLOR_1·TEXCOORD_1 등)의
        # 옛 accessor 인덱스는 끊어진다 → POSITION/NORMAL/TEXCOORD_0 만 남긴다(로더 오류 방지).
        for mesh in gltf.get('meshes', []):
            for prim in mesh.get('primitives', []):
                attr = prim.get('attributes', {})
                for k in list(attr.keys()):
                    if k not in ('POSITION', 'NORMAL', 'TEXCOORD_0'):
                        attr.pop(k)
    alpha_map = None
    if use_alpha and 'Alpha' in files:
        alpha_map = http_get(files['Alpha']['1k']['jpg']['url'])
    images = []
    src_notes = []
    for im in gltf.get('images', []):
        uri = im['uri']
        url = inc[uri]['url']
        raw = http_get(url)
        low = uri.lower()
        is_diffuse = ('diff' in low) or ('albedo' in low) or ('col' in low)
        is_nor = 'nor' in low
        base = Image.open(io.BytesIO(raw))
        if is_diffuse:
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
        elif is_nor:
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
    return {'id': asset_id, 'kind': 'glb-model', 'name': name, 'source': f'https://polyhaven.com/a/{asset_id}',
            'license': 'CC0 1.0 (Poly Haven License)',
            'files': {name: {'path': rel, 'bytes': len(glb), 'px': px, 'alpha': bool(use_alpha)}},
            'source_images': src_notes}


def main():
    os.makedirs(TEX_DIR, exist_ok=True)
    os.makedirs(MODEL_DIR, exist_ok=True)
    cred_path = os.path.join(ASSETS, 'credits.json')
    with open(cred_path, encoding='utf-8') as f:
        manifest = json.load(f)
    existing = {a['name']: a for a in manifest.get('assets', [])}
    added = []
    for name, asset_id, dpx, apx in TEXTURE_SETS_37:
        added.append(fetch_texture(name, asset_id, dpx, apx))
    for name, asset_id, px, alpha in MODELS_37:
        added.append(fetch_model(name, asset_id, px, alpha))
    for a in added:
        existing[a['name']] = a
    manifest['assets'] = list(existing.values())
    manifest['stage37'] = {'textureSets': [t[0] for t in TEXTURE_SETS_37], 'models': [m[0] for m in MODELS_37],
                           'generator37': 'scripts/fetch_stage3_7_assets.py'}
    total = 0
    for dp, _, fs in os.walk(ASSETS):
        for f in fs:
            if f.endswith(('.webp', '.glb')):
                total += os.path.getsize(os.path.join(dp, f))
    manifest['total_bytes'] = total
    manifest['total_mb'] = round(total / (1024 * 1024), 2)
    with open(cred_path, 'w', encoding='utf-8') as f:
        json.dump(manifest, f, ensure_ascii=False, indent=1)
    print(f'\nTOTAL assets: {total / (1024 * 1024):.2f} MB · added {len(added)} entries')


if __name__ == '__main__':
    sys.exit(main())
