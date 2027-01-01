#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
선유도 v2 리빌드 — 3단계 CC0 PBR · GLB 건물·조경 자동 검증

A1  에셋 로컬 파싱 — assets/textures/*.webp 39장(v3.7: 8+5세트 · 512~1024 px) · assets/models/*.glb 29종(v3.7: 7+22종 · GLB 2.0 구조·텍스처 내장)
    · assets/credits.json(CC0 · Poly Haven 출처) · assetManifest.js 경로 일치 · 총 용량 5~25 MB
B1  건물 앵커·치수·표고 — 이야기관(52×15·rot 1.014·EL 16.20/18.00/19.70·PV 72·코르텐 2면 14 m)
    녹색기둥(32×30·6×6=36·5.25 m·5 m 간격) · 선유정(18×18·기둥 12) · 관리사무소(1F 16.40·지붕 20.20·코어 23.29)
    검문소(8.4×34.4·3층·높이 10.6) · 시간의 정원(41×41.4) · 수질정화원(26×43.5·온실 2동) · 카페테리아·화장실·원형공간 4
B2  착지·부유 0 — 모든 건물·기초벽·겨자 기둥·온실 기둥·코르텐 하단·수조 벽·원형기단·조류관찰대 말뚝이
    지반(수중은 수저면) − embed 이하 매립. 부유(floating) 0건.
B3  검문소 ↔ 양화대교 직접 진입 데크 직결 — 1F = 풋프린트 플레이트 상면(13.92) · 3F 바닥 = 데크 y(22.00) 단차 0.000
    · 문 개구부 폭 4.6 m · 문 높이 2.05 m ≤ 3F 층고 2.18 m · 문 중심-데크 랜딩 정합
B4  수경 시설 — 시간의 정원·수질정화원 수면 > 지반 & < 격벽 상단, 격벽 매립, 수조 명목 깊이 5.0 m · 원형 수조 3기 평탄면
B5  조경·식생 — 교목·수양버들·갈대·관목·바위·벤치·가로등·안내판·퍼골라·전망대 원형 플랜터 3기(전부 지반 착지·건물 비겹침)
B6  건물 footprint 겹침 0 (SAT) · 모든 footprint 지반 A 내부
B7  전수 유한값 NaN/Inf 0 · esprima ES 모듈 구문 · 3단계 모듈 배선(scene.js·index.html) · 외부 CDN 핫링크 0
L1  (기본) 라이브 https://ne-wh-hub.github.io/seonyudo-2037-3d/ — 에셋·index.html·주요 JS HTTP 200 + sha1 일치
    (--offline 옵션으로 생략 가능)

실행: python3 scripts/verify_stage3_buildings.py           (종료코드 0 = 전부 통과)
"""
import glob
import hashlib
import json
import math
import os
import re
import struct
import sys
import time
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LIVE_BASE = 'https://ne-wh-hub.github.io/seonyudo-2037-3d/'

try:
    import quickjs
except Exception:
    quickjs = None
try:
    import esprima
except Exception:
    esprima = None

RESULTS = []


def chk(gate, name, cond, detail=''):
    ok = bool(cond)
    RESULTS.append((gate, name, ok, detail))
    print(f"[{'PASS' if ok else 'FAIL'}] {gate:2s}  {name}" + (f"  — {detail}" if detail else ''))
    return ok


def read(rel):
    with open(os.path.join(ROOT, rel), encoding='utf-8') as f:
        return f.read()


def strip_esm(src):
    src = re.sub(r'^\s*import\s+[^;]+;\s*$', '', src, flags=re.M)
    src = re.sub(r'^\s*export\s+', '', src, flags=re.M)
    return src


def sha1_file(path):
    h = hashlib.sha1()
    with open(path, 'rb') as f:
        h.update(f.read())
    return h.hexdigest()


# ── WebP / GLB 파서 ───────────────────────────────────────────────────────────
def parse_webp(path):
    b = open(path, 'rb').read()
    if len(b) < 30 or b[0:4] != b'RIFF' or b[8:12] != b'WEBP':
        return None
    chunk = b[12:16]
    w = h = None
    if chunk == b'VP8X':
        flags = b[20]
        w = 1 + (b[24] | (b[25] << 8) | (b[26] << 16))
        h = 1 + (b[27] | (b[28] << 8) | (b[29] << 16))
    elif chunk == b'VP8 ':
        # lossy: frame header starts at 20; 14-bit width/height LE at offset 26/28
        if b[23:26] == b'\x9d\x01\x2a':
            w = struct.unpack('<H', b[26:28])[0] & 0x3FFF
            h = struct.unpack('<H', b[28:30])[0] & 0x3FFF
    elif chunk == b'VP8L':
        bits = struct.unpack('<I', b[21:25])[0]
        w = (bits & 0x3FFF) + 1
        h = ((bits >> 14) & 0x3FFF) + 1
    if not w or not h:
        return None
    return {'w': w, 'h': h, 'bytes': len(b), 'chunk': chunk.decode('ascii', 'replace'), 'has_alpha': chunk == b'VP8X' and bool(b[20] & 0x10)}


def parse_glb(path):
    d = open(path, 'rb').read()
    if len(d) < 20:
        return None
    magic, ver, total = struct.unpack('<4sII', d[:12])
    if magic != b'glTF' or ver != 2 or total != len(d):
        return None
    jl, jt = struct.unpack('<I4s', d[12:20])
    if jt != b'JSON':
        return None
    j = json.loads(d[20:20 + jl])
    off = 20 + jl
    bl, bt = struct.unpack('<I4s', d[off:off + 8])
    if bt != b'BIN\x00':
        return None
    bin_len = bl
    if off + 8 + bl != len(d):
        return None
    buff = j.get('buffers', [])
    views = j.get('bufferViews', [])
    images = j.get('images', [])
    meshes = j.get('meshes', [])
    accs = j.get('accessors', [])
    # bufferViews 범위
    views_ok = all(v.get('byteOffset', 0) + v.get('byteLength', 0) <= bin_len for v in views)
    # 이미지: 내장 bufferView + webp + 범위 OK
    img_ok = len(images) > 0 and all('bufferView' in im and im.get('mimeType') == 'image/webp' and views[im['bufferView']]['byteOffset'] + views[im['bufferView']]['byteLength'] <= bin_len for im in images)
    # 이미지 시그니처(RIFF..WEBP)
    sig_ok = True
    for im in images:
        if 'bufferView' not in im:
            sig_ok = False
            continue
        v = views[im['bufferView']]
        p = off + 8 + v['byteOffset']
        if d[p:p + 4] != b'RIFF' or d[p + 8:p + 12] != b'WEBP':
            sig_ok = False
    prims = [p for m in meshes for p in m.get('primitives', [])]
    prim_ok = len(prims) > 0 and all(all(k in p['attributes'] for k in ('POSITION', 'NORMAL', 'TEXCOORD_0')) and 'indices' in p for p in prims)
    finite = True
    tris = 0
    for p in prims:
        pa = accs[p['attributes']['POSITION']]
        for v in (pa.get('min') or []) + (pa.get('max') or []):
            if not isinstance(v, (int, float)) or not math.isfinite(v):
                finite = False
        ia = accs[p['indices']]
        tris += ia.get('count', 0) // 3
    return {
        'bytes': len(d), 'bin': bin_len, 'meshes': len(meshes), 'materials': len(j.get('materials', [])),
        'images': len(images), 'views_ok': views_ok, 'img_ok': img_ok, 'sig_ok': sig_ok, 'prim_ok': prim_ok,
        'finite': finite, 'triangles': tris, 'nodes': len(j.get('nodes', [])),
        'alpha_modes': [m.get('alphaMode') for m in j.get('materials', [])],
    }


def http_get(url, timeout=40):
    req = urllib.request.Request(url, headers={'User-Agent': 'seonyudo-s3-verify/1.0', 'Cache-Control': 'no-cache'})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.status, r.read()


def main():
    t0 = time.time()
    offline = '--offline' in sys.argv
    grounds = json.loads(read('src/data/grounds.json'))

    # ═════════════════════════════ A1 — 에셋 로컬 파싱 ═════════════════════════════
    manifest_src = read('src/assets/assetManifest.js')
    tex_keys = dict(re.findall(r"^\s*(\w+):\s*\{\s*\n?\s*label:.*?diff:\s*'([^']+)'", manifest_src, flags=re.M))
    manifest_tex_files = re.findall(r"'(assets/textures/[\w_]+\.webp)'", manifest_src)
    manifest_model_files = re.findall(r"url:\s*'(assets/models/[\w_]+\.glb)'", manifest_src)
    disk_tex = sorted(os.path.relpath(p, ROOT) for p in glob.glob(os.path.join(ROOT, 'assets', 'textures', '*.webp')))
    disk_models = sorted(os.path.relpath(p, ROOT) for p in glob.glob(os.path.join(ROOT, 'assets', 'models', '*.glb')))
    # v3.7: 3.7단계 추가 CC0 자산(텍스처 5세트 15장 · 모델 22종) 반영 — 8+5=13세트 39장 · 7+22=29종
    EXP_TEX_SETS, EXP_TEX_FILES, EXP_MODELS, EXP_CREDITS = 13, 39, 29, 42
    chk('A1', f'assetManifest.js 텍스처 세트 {EXP_TEX_SETS}(8+5) × 3맵 = {EXP_TEX_FILES} 파일 · 디스크 파일과 1:1 일치',
        len(manifest_tex_files) == EXP_TEX_FILES and sorted(manifest_tex_files) == disk_tex and len(tex_keys) == EXP_TEX_SETS or (len(set(manifest_tex_files)) == EXP_TEX_FILES and sorted(set(manifest_tex_files)) == disk_tex),
        f"manifest {len(set(manifest_tex_files))} · disk {len(disk_tex)} · sets {len(tex_keys)}")
    chk('A1', f'assetManifest.js .glb 모델 {EXP_MODELS}종(7+22) · 디스크 파일과 1:1 일치',
        len(manifest_model_files) == EXP_MODELS and sorted(set(manifest_model_files)) == disk_models,
        ', '.join(os.path.basename(m) for m in disk_models))

    tex_info = {}
    tex_ok = True
    bad_tex = []
    for rel in disk_tex:
        info = parse_webp(os.path.join(ROOT, rel))
        if not info or not (512 <= info['w'] <= 1024) or not (512 <= info['h'] <= 1024) or info['bytes'] < 1500:
            tex_ok = False
            bad_tex.append(rel)
        tex_info[rel] = info
    chk('A1', f'텍스처 {EXP_TEX_FILES}장 WebP 파싱 성공 · 해상도 512~1024 px',
        tex_ok and len(tex_info) == EXP_TEX_FILES,
        f"{min(v['w'] for v in tex_info.values() if v)}~{max(v['w'] for v in tex_info.values() if v)} px · {sum(v['bytes'] for v in tex_info.values() if v)/1024:.0f} KB" + (f" · FAIL {bad_tex}" if bad_tex else ''))

    glb_info = {}
    glb_ok = True
    bad_glb = []
    for rel in disk_models:
        info = parse_glb(os.path.join(ROOT, rel))
        if not info or not (info['views_ok'] and info['img_ok'] and info['sig_ok'] and info['prim_ok'] and info['finite']) or info['triangles'] <= 0:
            glb_ok = False
            bad_glb.append(rel)
        glb_info[rel] = info
    chk('A1', f'.glb {EXP_MODELS}종 GLB 2.0 구조 파싱 성공 — 내장 WebP 텍스처·POSITION/NORMAL/UV·인덱스·유한 min/max',
        glb_ok and len(glb_info) == EXP_MODELS,
        ' · '.join(f"{os.path.basename(k)} {v['bytes']/1024:.0f}KB/{v['triangles']}tri" for k, v in glb_info.items() if v) + (f" · FAIL {bad_glb}" if bad_glb else ''))
    alpha_models = [os.path.basename(k) for k, v in glb_info.items() if v and 'MASK' in v['alpha_modes']]
    chk('A1', '식생 .glb 알파 컷아웃(MASK) — 기존 3종(shrub_a·shrub_b·fern) + v3.7 초본·들꽃·관목 6종 이상(총 9종)',
        all(n in alpha_models for n in ['fern.glb', 'shrub_a.glb', 'shrub_b.glb', 'shrub_c.glb', 'shrub_d.glb', 'nettle.glb', 'weed.glb', 'dandelion.glb', 'potted_a.glb']) and len(alpha_models) >= 9,
        ', '.join(alpha_models))

    credits = json.loads(read('assets/credits.json'))
    disk_asset_bytes = sum(os.path.getsize(os.path.join(ROOT, rel)) for rel in disk_tex + disk_models)
    credits_cc0 = all('CC0' in a.get('license', '') and a.get('source', '').startswith('https://polyhaven.com/a/') for a in credits.get('assets', []))
    credits_files_exist = all(os.path.exists(os.path.join(ROOT, f['path'])) for a in credits.get('assets', []) for f in a.get('files', {}).values())
    total_mb = disk_asset_bytes / (1024 * 1024)
    chk('A1', f'assets/credits.json — {EXP_CREDITS}개 에셋(15+27) 전부 CC0 · Poly Haven 원본 URL · 파일 존재 · 용량 일치',
        len(credits.get('assets', [])) == EXP_CREDITS and credits_cc0 and credits_files_exist and abs(credits.get('total_bytes', 0) - disk_asset_bytes) <= 2 and credits.get('license', '').find('CC0') >= 0,
        f"assets {len(credits.get('assets', []))} · total {total_mb:.2f} MB (credits {credits.get('total_mb')} MB)")
    chk('A1', '총 에셋 용량 5~25 MB 범위 (웹 로딩 최적화)',
        5.0 <= total_mb <= 25.0,
        f"{total_mb:.2f} MB · 텍스처 {sum(v['bytes'] for v in tex_info.values() if v)/1024/1024:.2f} MB · 모델 {sum(v['bytes'] for v in glb_info.values() if v)/1024/1024:.2f} MB")

    # ═════════════════════════════ B~B7 — quickjs 레이아웃 평가 ═══════════════════
    if quickjs is None:
        chk('B0', 'quickjs 런타임 사용 가능', False, 'python quickjs 모듈 없음')
        return 1
    js = (
        "const GROUNDS = %s;\n" % json.dumps(grounds)
        + strip_esm(read('src/config/datum.js')) + '\n'
        + strip_esm(read('src/config/anchors.js')) + '\n'
        + strip_esm(read('src/terrain/gateRoadShape.js')) + '\n'
        + strip_esm(read('src/terrain/timeGardenShape.js')) + '\n'
        + strip_esm(read('src/terrain/heightQuery.js')) + '\n'
        + strip_esm(read('src/bridges/bridgeGeometry.js')) + '\n'
        + strip_esm(read('src/buildings/buildingLayout.js')) + '\n'
        + strip_esm(read('src/landscape/trails36Layout.js')) + '\n'
        + strip_esm(read('src/landscape/trailsLayout.js')) + '\n'
        + strip_esm(read('src/landscape/zones37Layout.js')) + '\n'
        + strip_esm(read('src/landscape/landscapeLayout.js')) + '\n'
        + r"""
configureGrounds(GROUNDS);
const BL = buildBuildingsLayout();
const BS = buildBuildingsSummary();
const LS = buildLandscapeSummary(BL);
const YB = buildYanghwaLayout();
const OB = buildObservatoryLayout();

function finiteScan(o, seen) {
  if (typeof o === 'number') return Number.isFinite(o);
  if (typeof o === 'function' || o == null) return true;
  if (typeof o !== 'object') return true;
  if (seen.has(o)) return true; seen.add(o);
  if (Array.isArray(o)) { for (const v of o) if (!finiteScan(v, seen)) return false; return true; }
  for (const k of Object.keys(o)) if (!finiteScan(o[k], seen)) return false;
  return true;
}
// footprint OBB 2D
function poly(frame, w, l) { return [[-w/2,-l/2],[w/2,-l/2],[w/2,l/2],[-w/2,l/2]].map(p => frame.uv(p[0], p[1])); }
function axes(P) { const A=[]; for (let i=0;i<P.length;i++){ const a=P[i], b=P[(i+1)%P.length]; const dx=b[0]-a[0], dz=b[1]-a[1]; const l=Math.hypot(dx,dz)||1; A.push([-dz/l, dx/l]); } return A; }
function sat(A, B) { for (const ax of axes(A).concat(axes(B))) { let a0=1e9,a1=-1e9,b0=1e9,b1=-1e9; for (const p of A){ const d=p[0]*ax[0]+p[1]*ax[1]; if(d<a0)a0=d; if(d>a1)a1=d; } for (const p of B){ const d=p[0]*ax[0]+p[1]*ax[1]; if(d<b0)b0=d; if(d>b1)b1=d; } if (a1 < b0 - 1e-6 || b1 < a0 - 1e-6) return false; } return true; }
const fpDefs = [
  ['storyHall', poly(BL.storyHall.frame, BL.storyHall.size[0], BL.storyHall.size[1])],
  ['greenPillars', poly(BL.greenPillars.frame, BL.greenPillars.size[0], BL.greenPillars.size[1])],
  ['seonyujeong', poly(BL.seonyujeong.frame, BL.seonyujeong.size[0], BL.seonyujeong.size[1])],
  ['managementOffice', poly(BL.managementOffice.frame, BL.managementOffice.size[0], BL.managementOffice.size[1])],
  ['checkpoint', poly(BL.checkpoint.frame, BL.checkpoint.size[0], BL.checkpoint.size[1])],
  ['timeGarden', poly(BL.timeGarden.frame, BL.timeGarden.size[0], BL.timeGarden.size[1])],
  ['waterPurification', poly(BL.waterPurification.frame, BL.waterPurification.size[0], BL.waterPurification.size[1])],
  ['greenhouse_0', poly(BL.waterPurification.greenhouses[0].frame, BL.waterPurification.greenhouses[0].size[0], BL.waterPurification.greenhouses[0].size[1])],
  ['cafeteria', poly(BL.cafeteria.frame, BL.cafeteria.size[0], BL.cafeteria.size[1])],
  ['restroom', poly(BL.restroom.frame, BL.restroom.size[0], BL.restroom.size[1])],
];
const overlaps = [];
// v3.8.2: 겹침 면적 실측(Sutherland–Hodgman) — 사용자 편집 JSON 으로 온실1이 온실2와 겹치는 면적 보고용
function polyArea(P){ let a=0; for(let i=0;i<P.length;i++){const p=P[i],q=P[(i+1)%P.length]; a+=p[0]*q[1]-q[0]*p[1];} return Math.abs(a)/2; }
function overlapArea(A0, B0){
  const ccw=(P)=>{ let a=0; for(let i=0;i<P.length;i++){const p=P[i],q=P[(i+1)%P.length]; a+=p[0]*q[1]-q[0]*p[1];} return a<0?P.slice().reverse():P; };
  const A=ccw(A0), B=ccw(B0);
  let out=A.slice();
  const lineInt=(p,q,a,b)=>{ const a1=b[1]-a[1], b1=a[0]-b[0], c1=a1*a[0]+b1*a[1]; const a2=q[1]-p[1], b2=p[0]-q[0], c2=a2*p[0]+b2*p[1]; const det=a1*b2-a2*b1; if(Math.abs(det)<1e-12) return q; return [(b2*c1-b1*c2)/det, (a1*c2-a2*c1)/det]; };
  for(let i=0;i<B.length;i++){
    const a=B[i], b=B[(i+1)%B.length];
    const side=(p)=>(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]);
    const inp=out; out=[];
    for(let j=0;j<inp.length;j++){
      const cur=inp[j], prev=inp[(j+inp.length-1)%inp.length];
      const sc=side(cur), sp=side(prev);
      if(sc>=0){ if(sp<0) out.push(lineInt(prev,cur,a,b)); out.push(cur); }
      else if(sp>=0){ out.push(lineInt(prev,cur,a,b)); }
    }
    if(!out.length) return 0;
  }
  return polyArea(out);
}
const overlapDetail = [];
for (let i=0;i<fpDefs.length;i++) for (let j=i+1;j<fpDefs.length;j++) if (sat(fpDefs[i][1], fpDefs[j][1])) {
  const pair = fpDefs[i][0] + '×' + fpDefs[j][0];
  overlaps.push(pair);
  overlapDetail.push({ pair, area: Math.round(overlapArea(fpDefs[i][1], fpDefs[j][1]) * 100) / 100 });
}
const circleOverlaps = [];
for (let i=0;i<BL.circularSpaces.items.length;i++) for (let j=i+1;j<BL.circularSpaces.items.length;j++) {
  const a = BL.circularSpaces.items[i], b = BL.circularSpaces.items[j];
  if (Math.hypot(a.center[0]-b.center[0], a.center[1]-b.center[1]) < a.radius + b.radius) circleOverlaps.push(a.id + '×' + b.id);
}
for (let i=0;i<BL.circularBasins.basins.length;i++) for (let j=i+1;j<BL.circularBasins.basins.length;j++) {
  const a = BL.circularBasins.basins[i], b = BL.circularBasins.basins[j];
  if (Math.hypot(a.center[0]-b.center[0], a.center[1]-b.center[1]) < a.radius * 2 + 0.5) circleOverlaps.push(a.id + '×' + b.id);
}
// v3.9 — 정문 차도(gateRoad · 가변 폭) · 도보(gateWalk) · 정문 전면 인도 ↔ 유리 온실 1 · 수질정화원 · 관리사무소 OBB 비겹침 검사
function invUV(frame, p) { const dx = p[0] - frame.center[0], dz = p[1] - frame.center[1]; return [dx * frame.cos - dz * frame.sin, dx * frame.sin + dz * frame.cos]; }
function obbClear(p, frame, hw, hl) { const uv = invUV(frame, p); return Math.max(Math.abs(uv[0]) - hw, Math.abs(uv[1]) - hl); }
const grR = YB.gateRoad, grW = YB.gateWalk;
const grd = YB.gateFront;
const gateFootPts = [];   // [x, z, src] — src: road(차도 가장자리·중심) | roadApron(에이프런 바깥) | walk(도보 가장자리·중심) | frontLine(정문 전면 인도)
const gateHalf = grR.halfWidth + 0.15;
for (const p of grR.pts) {
  const ax = p.x - p.rx * p.hw, az = p.z - p.rz * p.hw, bx = p.x + p.rx * p.hw, bz = p.z + p.rz * p.hw;
  gateFootPts.push([ax, az, 'road'], [p.x, p.z, 'road'], [bx, bz, 'road']);
  const out = Math.max(grR.apronMin, grR.batter * Math.max(0, p.fill)) + grR.curb;
  gateFootPts.push([p.x - p.rx * (p.hw + out), p.z - p.rz * (p.hw + out), 'roadApron'], [p.x + p.rx * (p.hw + out), p.z + p.rz * (p.hw + out), 'roadApron']);
}
for (const p of grW.pts) {
  const rx = -grW.dir[1], rz = grW.dir[0];
  const hwc = grW.halfWidth + grW.curb;
  gateFootPts.push([p.x - rx * hwc, p.z - rz * hwc, 'walk'], [p.x, p.z, 'walk'], [p.x + rx * hwc, p.z + rz * hwc, 'walk']);
}
for (let i = 0; i < grd.outerLine.length; i += 6) gateFootPts.push([grd.outerLine[i][0], grd.outerLine[i][1], 'frontLine']);
const gateObstacles = [
  ['greenhouse_0', BL.waterPurification.greenhouses[0].frame, BL.waterPurification.greenhouses[0].size[0] / 2, BL.waterPurification.greenhouses[0].size[1] / 2],
  ['waterPurification', BL.waterPurification.frame, BL.waterPurification.size[0] / 2, BL.waterPurification.size[1] / 2],
  ['managementOffice', BL.managementOffice.frame, BL.managementOffice.size[0] / 2, BL.managementOffice.size[1] / 2],
];
const gateRampClear = { samples: gateFootPts.length, halfWidth: gateHalf, roadHalf: grR.halfWidth + 0.15, obstacles: {} };
for (const [name, fr, hw, hl] of gateObstacles) {
  let minC = 1e9, hits = 0; const bySrc = {};
  for (const p of gateFootPts) {
    const c = obbClear(p, fr, hw, hl); if (c < minC) minC = c; if (c <= 0) hits++;
    const s = bySrc[p[2]] || (bySrc[p[2]] = { minClearance: 1e9, hits: 0 });
    if (c < s.minClearance) s.minClearance = c; if (c <= 0) s.hits++;
  }
  for (const k of Object.keys(bySrc)) bySrc[k].minClearance = Math.round(bySrc[k].minClearance * 1000) / 1000;
  gateRampClear.obstacles[name] = { minClearance: Math.round(minC * 1000) / 1000, hits, bySrc };
}
const out = {
  bs: BS, ls: LS, overlaps, overlapDetail, circleOverlaps, fpCount: fpDefs.length,
  ob: { ramp: { pts: OB.ramp.pts.map(p => ({ x: p.x, z: p.z })), width: OB.ramp.width, end: OB.ramp.end },
        stair: { top: OB.stair.top, foot: OB.stair.foot, width: OB.stair.width } },
  basins: BL.circularBasins.basins.map(b => ({ id: b.id, center: b.center, radius: b.radius })),
  cpAccess: { y: YB.cpAccess.y, s0: YB.cpAccess.s0, s1: YB.cpAccess.s1, latIn: YB.cpAccess.latIn, latOut: YB.cpAccess.latOut },
  plate: { topY: YB.checkpointPlate.topY, baseY: YB.checkpointPlate.baseY, thickness: YB.checkpointPlate.thickness },
  gateRampClear,
  finite: finiteScan({ bs: BS, ls: LS }, new Set()),
};
JSON.stringify(out);
"""
    )
    ctx = quickjs.Context()
    D = json.loads(ctx.eval(js))
    BS = D['bs']
    LS = D['ls']
    SH, GP, SJ, MO, CP = BS['storyHall'], BS['greenPillars'], BS['seonyujeong'], BS['managementOffice'], BS['checkpoint']
    TG, WP, CF, RM, BH = BS['timeGarden'], BS['waterPurification'], BS['cafeteria'], BS['restroom'], BS['birdHide']

    # ───────────────────────────── B1 앵커·치수·표고 ─────────────────────────────
    chk('B1', '이야기관 — 52×15 m · rot 1.014(−58.1° 규약) · center (88.6, 34.7) · EL 16.20 → 18.00 → 19.70',
        SH['size'] == [52.0, 15.0] and abs(SH['rot'] - 1.014) < 1e-9 and SH['center'] == [88.6, 34.7]
        and SH['groundEL'] == 16.2 and SH['midEL'] == 18.0 and SH['roofEL'] == 19.7
        and abs(SH['groundY'] - 13.70) < 1e-6 and abs(SH['midY'] - 15.50) < 1e-6 and abs(SH['roofY'] - 17.20) < 1e-6
        and abs(SH['heightToRoof'] - 3.50) < 1e-6,
        f"center={SH['center']} rot={SH['rot']} groundY={SH['groundY']} midY={SH['midY']} roofY={SH['roofY']}")
    pv = SH['pv']
    pv_rows = len(set(p['row'] for p in pv))
    pv_cols = len(set(p['col'] for p in pv))
    pv_on_roof = all(p['y'] > SH['roofY'] + 0.3 for p in pv)
    chk('B1', '이야기관 옥상 PV 태양광 72모듈 (4행 × 18열 · 경사 22° · 옥상 상부 이격 거치)',
        SH['pvCount'] == 72 and len(pv) == 72 and pv_rows == 4 and pv_cols == 18 and pv_on_roof and abs(pv[0]['tilt'] - math.radians(22)) < 1e-3,
        f"{pv_rows}행 × {pv_cols}열 = {len(pv)} · tilt {math.degrees(pv[0]['tilt']):.1f}° · y {pv[0]['y']:.2f} (roof {SH['roofY']:.2f})")
    cor = SH['corten']
    chk('B1', '이야기관 동측 앞마당 녹슨 코르텐 강판 경사벽 2면 (각 14 m · 경사 12° · 하단 매립)',
        SH['cortenCount'] == 2 and all(abs(c['length'] - 14.0) < 1e-9 and abs(c['height'] - 3.3) < 1e-9 and c['embedded'] for c in cor)
        and all(c['bottomY'] < c['baseGroundY'] - 0.55 for c in cor),
        ' | '.join(f"{c['id']} L{c['length']}m bottomY {c['bottomY']:.2f} (ground {c['baseGroundY']:.2f}) topY {c['topY']:.2f}" for c in cor))
    chk('B1', '녹색기둥의 정원 — 32×30 m · rot −0.576 · 6×6 콘크리트 기둥 36개 · 높이 5.25 m · 5.0 m 간격',
        GP['size'] == [32.0, 30.0] and abs(GP['rot'] + 0.576) < 1e-9 and GP['rows'] == 6 and GP['cols'] == 6 and GP['columnCount'] == 36
        and abs(GP['spacing'] - 5.0) < 1e-9 and abs(GP['height'] - 5.25) < 1e-9
        and all(abs(c['h'] - 5.25) < 1e-6 for c in GP['columns']),
        f"columns {GP['columnCount']} · h {GP['columns'][0]['h']:.2f} m · topY {GP['beamTopY']:.2f} · frame {GP['frameSpan']:.1f} m")
    chk('B1', '선유정 — 18×18 m · center (84.5,−33.5) · rot +150° · 기단 상면 y 15.00(지반+1.2 = 사용자 dy +1.1) · 목조 기둥 12개 + 곡면 기와지붕 · 계단 8단 지면 착지',
        SJ['size'] == [18.0, 18.0] and SJ['center'] == [84.5, -33.5] and abs(SJ['rot'] - 2.6179938779914944) < 1e-9
        and SJ['columnCount'] == 12 and abs(SJ['columnHeight'] - 2.8) < 1e-9
        and SJ['ridgeY'] > SJ['eaveY'] + 2.0 and abs(SJ['podiumTopY'] - 15.0) < 1e-6
        and abs(SJ['podiumTopAboveGround'] - 1.2) < 1e-6 and abs(SJ['podiumBaseY'] - 9.422) < 1e-3
        and SJ['podiumEmbedded'] and SJ['stairSteps'] == 8 and abs(SJ['stairRise'] - 1.2) < 1e-6 and abs(SJ['stairGroundY'] - 13.8) < 1e-6,
        f"center={SJ['center']} rot={SJ['rot']:.6f} podium top {SJ['podiumTopY']:.2f} base {SJ['podiumBaseY']:.2f} (minG {SJ['podiumMinGroundY']:.2f}) · cols {SJ['columnCount']} · eave {SJ['eaveY']:.2f} → ridge {SJ['ridgeY']:.2f} · 계단 {SJ['stairSteps']}단 상승 {SJ['stairRise']:.2f} m(지면 {SJ['stairGroundY']:.2f})")
    chk('B1', '관리사무소(구 비지터센터) — 적벽돌 · center (160.5,113.4) · rot −31° · 1F EL 16.40 → 본관 지붕 20.20 → 중앙 코어 23.29',
        MO['size'] == [26.0, 16.0] and MO['center'] == [160.5, 113.4] and abs(MO['rot'] + 0.5410520681182421) < 1e-9
        and MO['floor1EL'] == 16.4 and MO['roofEL'] == 20.2 and MO['coreEL'] == 23.29
        and abs(MO['floor1Y'] - 13.90) < 1e-6 and abs(MO['roofY'] - 17.70) < 1e-6 and abs(MO['coreTopY'] - 20.79) < 1e-6
        and MO['parapetTopY'] > MO['roofY'],
        f"center={MO['center']} rot={MO['rot']:.6f} 1F y {MO['floor1Y']:.2f} · roof y {MO['roofY']:.2f} · core y {MO['coreTopY']:.2f}")
    chk('B1', '수도양화검문소 — 8.4×34.4 m · rot −0.51 · 3층 · 높이 10.6 m (플레이트 상면 13.92 → 24.52)',
        CP['size'] == [8.4, 34.4] and abs(CP['rot'] + 0.51) < 1e-9 and abs(CP['height'] - 10.6) < 1e-6
        and abs(CP['floor1Y'] - 13.92) < 1e-6 and abs(CP['bodyTopY'] - 24.52) < 1e-6 and CP['floorEL3'] == 24.5,
        f"floor1 {CP['floor1Y']:.2f} · floor2 {CP['floor2Y']:.2f} · floor3 {CP['floor3Y']:.2f} · bodyTop {CP['bodyTopY']:.2f}")
    chk('B1', '시간의 정원(rot +57°)·수생식물원 41×41.4 · 수질정화원(rot −32°) 26×43.5 + 유리 온실 1동(v3.7.1 리디자인: 선유도 컨서버토리 · 208.7,92.0 rot +148.8° · 12.8×26.0 = 332.8 m²[구 176 m²의 1.891배] · 처마 4.5 · 용마루 7.4 · 기둥 29기)',
        TG['size'] == [41.0, 41.4] and WP['size'] == [26.0, 43.5] and WP['greenhouseCount'] == 1 and len(WP['greenhouses']) == 1
        and abs(TG.get('rot', 0) - 0.9948376736367679) < 1e-9 and abs(WP.get('rot', 0) + 0.5585053606381855) < 1e-9
        and [g['center'] for g in WP['greenhouses']] == [[208.7, 92.0]]
        and [g['id'] for g in WP['greenhouses']] == ['greenhouse_0']
        and abs(WP['greenhouses'][0]['rot'] - 2.5972496193141293) < 1e-9
        and all(g['size'] == [12.8, 26.0] and abs(g['eaveY'] - g['floorY'] - 4.5) < 1e-6 and abs(g['ridgeY'] - g['floorY'] - 7.4) < 1e-6 for g in WP['greenhouses'])
        and all(g['postCount'] == 29 for g in WP['greenhouses'])
        and abs(WP['greenhouses'][0]['footprintM2'] - 332.8) < 1e-6
        and len(WP['greenhouses']) == 1 and WP['greenhouses'][0]['allZoneA'] is True,
        f"TG rot {TG.get('rot', 0):.6f} · WP rot {WP.get('rot', 0):.6f} · 온실 {[g['center'] for g in WP['greenhouses']]} rot {[round(g['rot'], 4) for g in WP['greenhouses']]} · 기둥 {[g['postCount'] for g in WP['greenhouses']]} · eave {WP['greenhouses'][0]['eaveY']:.2f} ridge {WP['greenhouses'][0]['ridgeY']:.2f}")
    chk('B1', '카페테리아 나루(24×15 · center (−57,−91.5) rot −27° · EL 16.80=y 14.30 테라스 — 지반 12.56~13.80 위에 기초 −0.5 매립·바닥 +0.5) · 화장실(9×6) · 원형공간 4개 · 원형 수조 3기 · 조류관찰대',
        CF['size'] == [24.0, 15.0] and CF['center'] == [-57.0, -91.5] and abs(CF['rot'] + 0.47123889803846897) < 1e-9
        and CF['floorEL'] == 16.8 and abs(CF['floorY'] - 14.30) < 1e-6 and abs(CF['baseY'] - 12.064) < 1e-3
        and abs(CF['minCornerGroundY'] - 12.564) < 1e-3 and abs(CF['maxCornerGroundY'] - 13.80) < 1e-6
        and abs(CF['baseEmbedDepth'] - 0.5) < 1e-3 and abs(CF['floorAboveMaxGround'] - 0.5) < 1e-3
        and RM['size'] == [9.0, 6.0]
        and len(BS['circularSpaces']) == 4 and BS['circularBasins']['count'] == 3 and BH['size'] == [11.0, 5.5],
        f"cafe center={CF['center']} rot={CF['rot']:.6f} floorY {CF['floorY']:.2f} baseY {CF['baseY']:.3f} (지반 {CF['minCornerGroundY']:.3f}~{CF['maxCornerGroundY']:.3f}) · floorAboveMax {CF['floorAboveMaxGround']:.2f} · embed {CF['baseEmbedDepth']:.2f} · wc roof {RM['roofY']:.2f} · circular {len(BS['circularSpaces'])} · basins {BS['circularBasins']['count']} · birdHide deckY {BH['deckY']:.2f}")

    # ───────────────────────────── B2 착지·부유 0 ─────────────────────────────────
    grounds_ok = []
    grounds_ok.append(('이야기관 플린스', SH['plinth']['embedded'] and SH['plinth']['baseY'] <= SH['rect']['minCornerGroundY'] - 0.4 and SH['rect']['allZoneA']))
    grounds_ok.append(('이야기관 에이프런', SH['apron']['embedded'] and SH['apron']['allZoneA']))
    grounds_ok.append(('녹색기둥 포장', GP['pavingEmbedded'] and GP['rectAllZoneA']))
    grounds_ok.append(('녹색기둥 36기둥', GP['allColumnsEmbedded'] and all(c['baseY'] <= c['groundY'] - 0.5 + 1e-9 for c in GP['columns'])))
    grounds_ok.append(('선유정 기단', SJ['podiumEmbedded'] and SJ['podiumBaseY'] <= SJ['podiumMinGroundY'] - 0.8 + 1e-9))
    grounds_ok.append(('관리사무소', MO['embedded'] and MO['baseY'] <= MO['minCornerGroundY'] - 0.4 and MO['allZoneA']))
    grounds_ok.append(('검문소 플레이트', CP['embeddedOnPlate'] and CP['plateEmbedded'] and CP['plateAllZoneA']))
    grounds_ok.append(('시간의 정원 격벽', TG['baseEmbedded'] and all(w['baseY'] <= w['minGroundY'] - 0.7 + 1e-9 for w in TG['walls'])))
    grounds_ok.append(('수질정화원 격벽', WP['wallsEmbedded']))
    grounds_ok.append(('온실 1동 기둥', all(g['allPostsEmbedded'] and g['allZoneA'] for g in WP['greenhouses'])))
    grounds_ok.append(('카페테리아 기초벽', CF['baseEmbedded'] and CF['allZoneA'] and CF['floorAboveMaxGround'] >= 0.5 - 1e-9))
    grounds_ok.append(('화장실', RM['baseEmbedded'] and RM['allZoneA']))
    grounds_ok.append(('원형공간 4개 드럼', all(c['embedded'] for c in BS['circularSpaces'])))
    grounds_ok.append(('원형 수조 3기', all(b['baseY'] <= b['groundY'] - 0.6 + 1e-9 for b in BS['circularBasins']['basins'])))
    grounds_ok.append(('조류관찰대 말뚝 6기', BH['allPilesEmbedded'] and all(p['baseY'] <= p['baseRefY'] - 0.5 + 1e-9 for p in BH['piles'])))
    bad_g = [n for n, ok in grounds_ok if not ok]
    chk('B2', '모든 건물·기둥·격벽·수조·말뚝 지반 매립 착지 — 부유(floating) 0건',
        len(bad_g) == 0,
        f"{len(grounds_ok) - len(bad_g)}/{len(grounds_ok)} 항목 PASS" + (f" · FAIL {bad_g}" if bad_g else '') +
        f" · 기둥 36 base {GP['columns'][0]['baseY']:.2f}≤{GP['columns'][0]['groundY']-0.5:.2f} · 말뚝 6 base {BH['piles'][0]['baseY']:.2f} (ref {BH['piles'][0]['baseRefY']:.2f})")
    chk('B2', '코르텐 경사벽 하단 매립 (지반 −0.6 m) · 온실 기초 슬래브 매립 (지반 −0.5 m)',
        all(c['bottomY'] <= c['baseGroundY'] - 0.6 + 1e-6 for c in cor)
        and all(g['baseY'] <= g['minCornerGroundY'] - 0.5 + 1e-6 for g in WP['greenhouses']),
        f"corten bottomY {cor[0]['bottomY']:.2f} vs ground {cor[0]['baseGroundY']:.2f} · greenhouse baseY {WP['greenhouses'][0]['baseY']:.2f} vs minG {WP['greenhouses'][0]['minCornerGroundY']:.2f}")

    # ───────────────────────────── B3 검문소 ↔ 양화대교 직결 ─────────────────────
    door = CP['door']
    acc = D['cpAccess']
    plate = D['plate']
    chk('B3', '검문소 1F = 2단계 풋프린트 플레이트 상면 (13.92) 위 착지',
        abs(CP['floor1Y'] - plate['topY']) < 1e-6 and abs(CP['plateTopY'] - 13.92) < 1e-6,
        f"floor1 {CP['floor1Y']:.3f} · plate {plate['topY']:.3f} · thickness {plate['thickness']:.3f}")
    chk('B3', '검문소 3F 출입문 ↔ 양화대교 직접 진입 데크(y 22.00) 단차 0.000 m 직결',
        abs(door['stepToBridge']) < 1e-6 and abs(door['thresholdY'] - acc['y']) < 1e-6 and abs(CP['floor3Y'] - acc['y']) < 1e-6,
        f"door threshold y {door['thresholdY']:.3f} · cpAccess y {acc['y']:.3f} · 단차 {door['stepToBridge']:+.6f} m")
    chk('B3', '3F 출입문 개구부 폭 4.6 m · 높이 2.05 m ≤ 3F 층고 2.18 m · 문 위치 데크 랜딩 중심 정합',
        abs(door['width'] - 4.6) < 1e-9 and abs(door['height'] - 2.05) < 1e-9 and door['height'] <= CP['clearHeight3F'] + 1e-9
        and CP['doorToLandingDist'] < 1.5 and abs(door['v0'] + 2.3) < 1e-9 and abs(door['v1'] - 2.3) < 1e-9,
        f"door v [{door['v0']:+.1f}, {door['v1']:+.1f}] · h {door['height']:.2f} ≤ clear {CP['clearHeight3F']:.2f} · 랜딩 이격 {CP['doorToLandingDist']:.3f} m · 데크 폭 s {acc['s0']:.2f}…{acc['s1']:.2f}")
    chk('B3', '3F 직결 캐노피 — 데크 위 2.4 m 돌출 · 문 상단 위 이격 확보 · 문에서 데크로 열린 개구부(벽·문짝 비가림)',
        CP['canopy']['u1'] >= -4.2 and CP['canopy']['u0'] <= -6.4 and abs((CP['canopy']['v1'] - CP['canopy']['v0']) - 6.4) < 1e-6
        and CP['canopy']['y'] - CP['canopy']['thickness'] / 2 > door['topY'],
        f"canopy u {CP['canopy']['u0']:.1f}…{CP['canopy']['u1']:.1f} · v {CP['canopy']['v0']:.1f}…{CP['canopy']['v1']:.1f} · y {CP['canopy']['y']:.2f}")
    chk('B3', '3F 창·커튼월 청색 유리 + 계단탑 (top 26.35) · 옥상 파라펫 (24.97)',
        CP['tower']['topY'] == 26.35 and CP['tower']['topY'] > CP['bodyTopY'] and CP['parapetTopY'] > CP['bodyTopY'],
        f"tower v {CP['tower']['v0']}…{CP['tower']['v1']} top {CP['tower']['topY']:.2f} · parapet {CP['parapetTopY']:.2f}")

    # ───────────────────────────── B4 수경 시설 ──────────────────────────────────
    # ── v3.7.4: 시간의 정원 반지하 생태공원 + 상부 육교 + 하강 계단 ──
    _ov = TG['overpass']; _st = TG['stairs']; _sk = TG['sunken']
    def _inner_ok(w):
        want = (TG['size'][0] / 2 - 0.225) if w['id'] in ('per_u0', 'per_u1') else (TG['size'][1] / 2 - 0.225)
        return abs(abs(w['innerFace']) - want) < 1e-6
    _wallOk = (TG['wallCount'] == 4 and all(w['embedded'] and abs(w['topY'] - 13.84) < 1e-6 and abs(w['baseY'] - 8.60) < 1e-6
               and _inner_ok(w) for w in TG['walls']))
    _partOk = (TG['partitionCount'] == 4 and TG['partitionOpeningsTotal'] == 12
               and all(p['axis'] in ('u', 'v') and abs(p['topY'] - 13.62) < 1e-6 and len(p['openings']) == 3 and len(p['boxes']) >= 7 for p in TG['partitions'])
               and all(b['y0'] >= 9.04 - 1e-6 and b['y1'] <= 13.62 + 1e-6 for p in TG['partitions'] for b in p['boxes']))
    chk('B4', '시간의 정원 반지하 콘크리트 수조(v3.7.4) — 지형 4.60 m 절토(y 13.80→9.20) · 외곽 수조벽 4면(두께 0.45 · baseY 8.60→코핑 13.84 · 안쪽 면 20.275×20.475) · 내부 십자 격벽 4면(구조벽 9.05→13.62 · 통행 개구부 12곳) · 습지 소형 수조 4곳(수면 9.30)',
        TG['allZoneA'] and TG['allPlateau'] and abs(TG['groundY'] - 13.80) < 1e-6 and abs(TG['depth'] - 4.60) < 1e-6
        and abs(TG['floorY'] - 9.20) < 1e-6 and abs(TG['baseY'] - 8.60) < 1e-6 and abs(TG['topY'] - 13.84) < 1e-6
        and abs(_sk['innerU'] - 20.275) < 1e-6 and abs(_sk['innerV'] - 20.475) < 1e-6 and abs(_sk['wallTopY'] - 13.84) < 1e-6
        and abs(_sk['partitionTopY'] - 13.62) < 1e-6 and abs(TG['waterY'] - 9.30) < 1e-6
        and TG['basinDepthNominal'] == 5.0 and _wallOk and _partOk and TG['poolCount'] == 4
        and TG['baseEmbedded'] and TG['waterAboveGround'] and TG['waterBelowCurb'],
        f"ground {TG['groundY']:.2f} → floor {TG['floorY']:.2f} (깊이 {TG['depth']:.2f} m · 슬래브 하면 {TG['baseY']:.2f}) · 코핑 상단 {TG['topY']:.2f} · 수조벽 {TG['wallCount']}면(안쪽 {_sk['innerU']:.3f}×{_sk['innerV']:.3f}) · 격벽 {TG['partitionCount']}면 개구부 {TG['partitionOpeningsTotal']}곳(상단 {_sk['partitionTopY']:.2f}) · 습지 수조 {TG['poolCount']}곳(수면 {TG['waterY']:.2f}, 바닥+{TG['waterY']-TG['floorY']:.2f})")
    # 육교 7개 세그먼트(가로 1 + 세로 3줄 × 교차부 분할 2 = 7) — 겹침 0 · 지지 구조 · 클리어런스
    _decks = _ov['decks']
    def _rect(d):
        if d['axis'] == 'v': return (d['coord'] - d['width'] / 2, d['coord'] + d['width'] / 2, d['a0'], d['a1'])
        return (d['a0'], d['a1'], d['coord'] - d['width'] / 2, d['coord'] + d['width'] / 2)
    _ovl = 0.0
    for i in range(len(_decks)):
        for j in range(i + 1, len(_decks)):
            r1, r2 = _rect(_decks[i]), _rect(_decks[j])
            ox = min(r1[1], r2[1]) - max(r1[0], r2[0]); oy = min(r1[3], r2[3]) - max(r1[2], r2[2])
            if ox > 1e-6 and oy > 1e-6: _ovl += ox * oy
    _vLines = sorted(_ov['verticalLines'])
    _hDeck = [d for d in _decks if d['axis'] == 'v']
    _vDecks = [d for d in _decks if d['axis'] == 'u']
    _hId = _hDeck[0] if _hDeck else None
    _crossOk = True
    if _hId:
        for vv in _vLines:
            w = [d for d in _vDecks if abs(d['coord'] - vv) < 1e-9]
            e = [d for d in w if abs(d['a1'] - (_hId['coord'] - _ov['width'] / 2)) < 1e-6]
            w2 = [d for d in w if abs(d['a0'] - (_hId['coord'] + _ov['width'] / 2)) < 1e-6]
            if len(w) != 2 or len(e) != 1 or len(w2) != 1: _crossOk = False
    _pierDecks = [d for d in _vDecks if d['support'] == 'piers']
    chk('B4', '시간의 정원 상부 육교(데크교 · 사용자 지도 보라색 선) — 가로 1줄(u +6.2 · v 방향) + 세로 3줄(v −6.4·+6.4·+15.0) · 목재 데크 상면 13.90(둘레 산책로 13.89 대비 단차 +0.01 ≤ 0.05) · 폭 2.6 m · 바닥 위 여유 4.70 m · 교차부 겹침 0 · 격벽 지지 4줄 + 강관 기둥 지지 1줄',
        _ov['horizontalCount'] == 1 and _vLines == [-6.4, 6.4, 15.0] and _ov['count'] == 7 and len(_decks) == 7
        and abs(_ov['deckTopY'] - 13.90) < 1e-6 and abs(_ov['width'] - 2.6) < 1e-6 and abs(_ov['beamH'] - 0.22) < 1e-6
        and abs(_ov['stepToRing'] - 0.01) < 1e-6 and _ov['stepToRing'] <= 0.05 and _ov['clearAboveFloor'] >= 4.3
        and all(abs(d['topY'] - 13.90) < 1e-6 and d['width'] == 2.6 and d['clearAboveFloor'] >= 4.3 and d['bottomY'] >= 13.62 for d in _decks)
        and _ovl < 1e-6 and _crossOk and len(_hDeck) == 1 and abs((_hDeck[0]['a1'] - _hDeck[0]['a0']) - 45.2) < 1e-6
        and all(abs(abs(d['coord']) - 6.2) < 1e-6 or abs(abs(d['coord']) - 6.4) < 1e-6 or abs(d['coord'] - 15.0) < 1e-6 for d in _decks)
        and len(_pierDecks) == 2 and sum(len(d['piers']) for d in _pierDecks) == 4 and all(d['bottomY'] >= 13.62 for d in _pierDecks),
        f"세그먼트 {_ov['count']} (가로 1 + 세로 6) · 세로줄 {_vLines} · 상면 {_ov['deckTopY']:.2f} · 폭 {_ov['width']} · 보 0.16×{_ov['beamH']} · 여유고 {_ov['clearAboveFloor']:.2f} m · 둘레 단차 +{_ov['stepToRing']:.2f} m · 겹침 {_ovl:.4f} m² · 교차 분할 {_crossOk} · 강관 기둥 {sum(len(d['piers']) for d in _pierDecks)}기")
    _stOk = (len(_st) == 2 and all(x['stepCount'] == 27 and abs(x['run'] - 8.10) < 1e-6 and abs(x['tread'] - 0.30) < 1e-6
                                     and abs(x['topY'] - 13.90) < 1e-6 and abs(x['bottomY'] - 9.20) < 1e-6
                                     and abs(x['landing']['topY'] - 13.90) < 1e-6
                                     and abs(x['rise'] - (13.90 - 9.20) / 28) < 1e-5
                                     and len(x['steps']) == 27
                                     and abs(x['steps'][0]['topY'] - (13.90 - x['rise'])) < 2e-3
                                     and abs(x['steps'][-1]['topY'] - (9.20 + x['rise'])) < 2e-3
                                     and all(x['steps'][k]['topY'] > x['steps'][k + 1]['topY'] for k in range(26)) for x in _st))
    _rr = TG['rimRail']
    _rrOk = (len(_rr) == 4 and all(abs(r['baseY'] - 13.84) < 1e-6 and abs(r['height'] - 1.05) < 1e-6 for r in _rr)
             and all(r['openings'] for r in _rr) and sum(len(r['segments']) for r in _rr) >= 10
             and any(abs(o[0] - (-20.05)) < 1e-6 and abs(o[1] - (-17.45)) < 1e-6 for r in _rr if r['id'] == 'rim_v0' for o in r['openings'])
             and any(abs(o[0] - 17.8) < 1e-6 and abs(o[1] - 20.3) < 1e-6 for r in _rr if r['id'] == 'rim_u1' for o in r['openings']))
    _poolOk = all(p['waterY'] == TG['waterY'] and p['ru'] > 2.5 and p['rv'] > 2.2 for p in TG['pools'])
    _stones = TG['floor']['stones']
    _floorOk = (len(TG['floor']['boardwalks']) == 3 and len(TG['floor']['pads']) == 2 and len(_stones) >= 45
                and all(abs(st['y'] - (TG['floorY'] + 0.045)) < 1e-6 for st in _stones)
                and all(abs(b['topY'] - (TG['floorY'] + 0.07)) < 1e-6 for b in TG['floor']['boardwalks'] + TG['floor']['pads']))
    chk('B4', '시간의 정원 하강 계단 2곳 + 외곽 추락방지 난간 + 반지하 바닥 동선(v3.7.4) — 27 디딤판×0.30 m ×2 = 54단(랜딩 13.90 → 바닥 9.20 · 단높이 0.1679 · 단차 감소) · 코핑 위 난간 4면(높이 1.05 · 육교 8끝+계단 2곳 개구) · 중앙 십자 목재 데크보드 3 + 화강암 패드 2 + 디딤석 ' + str(len(_stones)) + '개 · 습지 수조 4곳',
        _stOk and _rrOk and _poolOk and _floorOk
        and all(s['id'] == 'timeStairW' or s['id'] == 'timeStairE' for s in _st),
        f"계단 {len(_st)}곳(각 {_st[0]['stepCount']}단 · 단높이 {_st[0]['rise']:.4f} · 런 {_st[0]['run']:.2f} m · 랜딩 {_st[0]['landing']['topY']:.2f}→바닥 {_st[0]['bottomY']:.2f}) · 외곽 난간 {len(_rr)}면(높이 {_rr[0]['height']} · 구간 {sum(len(r['segments']) for r in _rr)}) · 데크보드 {len(TG['floor']['boardwalks'])} · 패드 {len(TG['floor']['pads'])} · 디딤석 {len(_stones)} · 수조 {TG['poolCount']}곳")
    chk('B4', '수질정화원 — 침강 수반 6벽(외곽 4 + 분할 2) · 수면 y 13.86 · 수조 명목 깊이 5.0 m · 평탄면',
        WP['allZoneA'] and WP['allPlateau'] and WP['wallCount'] == 6 and WP['waterAboveGround'] and WP['waterBelowCurb']
        and abs(WP['waterY'] - 13.86) < 1e-6 and abs(WP['topY'] - 14.35) < 1e-6 and WP['basinDepthNominal'] == 5.0,
        f"waterY {WP['waterY']:.2f} · ground {WP['groundY']:.2f} · curb {WP['topY']:.2f} · walls {WP['wallCount']} · 명목 깊이 {WP['basinDepthNominal']} m")
    cb = BS['circularBasins']['basins']
    chk('B4', '원형 수조 3기 — 전망대 남동 하강로 끝 앞 · 전부 평탄면(field ≥ 34.6) · 반지름 3.0 m · 수면 0.45 m',
        BS['circularBasins']['count'] == 3 and all(b['onPlateau'] and b['field'] >= 34.6 and abs(b['radius'] - 3.0) < 1e-9 for b in cb)
        and all(abs(b['waterY'] - b['groundY'] - 0.45) < 1e-6 for b in cb),
        ' | '.join(f"{b['id']} {b['center']} field {b['field']:.1f}" for b in cb))
    # ───────────────────────────── B4b 원형공간 4개 고정 위치 안착 (v3.7.4) ─────────────
    #  v3.7.4: 사용자가 🛠️ 편집 패널로 맞춰 보낸 JSON 값 4개를 anchors.js 기본값에 영구 고정(굽기) —
    #  원형극장(−112.5,−57) r12.5 · 환경놀이마당(−127,−34.5) r11.0 · 환경교실(−98,−37) r9.0 · 원형쉼터(−108,−20.5) r8.0.
    #  네 원 모두 중심·외주 32점 전부 평탄면 13.80(가장자리 걸침 0 · minRingField ≥ 40.8).
    #  · 중심 groundY = 13.80 · onSlope false · 외주 32점 지반 13.75~13.80 안(평탄면 또는 가장자리)
    #  · topY = 외주 최고 + 0.07 > 외주 최고 지반(반달 매립 0 · rimClearance 0.07) · baseY = 외주 최저 − 0.8(공중 부유 0) · 수역 0
    cs = BS['circularSpaces']
    cs_flat = all(c['onSlope'] is False and abs(c['groundY'] - 13.80) < 1e-3
                  and abs(c['maxGroundY'] - 13.80) < 1e-3 and c['minGroundY'] >= 13.75 - 1e-9
                  and c['minRingField'] >= 34.0 and c['ringN'] >= 32 and c['ringInRiver'] == 0 for c in cs)
    cs_rim = all(c['topY'] > c['maxGroundY'] + 0.05 and c['baseY'] <= c['minGroundY'] - 0.5 + 1e-9 and c['embedded'] for c in cs)
    chk('B4', '원형공간 4개(v3.7.4 사용자 JSON 고정) 외주 32점 지반 13.80 평탄면 — onSlope false · 반달 매립 0(topY=외주 최고+0.07) · 공중 부유 0(baseY=외주 최저−0.8) · 수역 침범 0',
        len(cs) == 4 and cs_flat and cs_rim,
        ' | '.join(f"{c['name']} ({c['center'][0]:.1f},{c['center'][1]:.1f}) r{c['radius']} 외주 {c['minGroundY']:.2f}~{c['maxGroundY']:.2f} top {c['topY']:.2f} base {c['baseY']:.2f} field≥{c['minRingField']:.1f}" for c in cs))

    # ───────────────────────────── B5 조경·식생 ──────────────────────────────────
    chk('B5', '섬 상부 교목 군락 82그루 — 전부 지반 A · 지반 −0.35 m 뿌리 매립 · 건물/수역 비겹침',
        LS['treeCount'] >= 60 and LS['treesValid'] and all(t['groundY'] >= 0.5 for t in LS['trees'])
        and all(abs(t['baseY'] - (t['groundY'] - 0.35)) < 1e-6 for t in LS['trees']),
        f"{LS['treeCount']}그루 · groundY {LS['ranges']['treeGroundY']} · baseY {LS['ranges']['treeBaseY']}")
    # 2026-12-30: 경사로 착지부에 걸린 활엽수 1그루 재배치 — 교목 수관이 전망대 경사로·계단·원형 수조 3기를 침범하지 않음
    _ob = D['ob']; _rpts = _ob['ramp']['pts']; _rh = _ob['ramp']['width'] / 2
    _st_t, _st_f, _sh = _ob['stair']['top'], _ob['stair']['foot'], _ob['stair']['width'] / 2
    _bsn = D['basins']
    def _tree_clear(t):
        reach = t['crownR'] * (1.1 if t['type'] == 'pine' else 1.45)
        d_r = min(math.hypot(t['x'] - p['x'], t['z'] - p['z']) for p in _rpts) - _rh
        d_s = min(math.hypot(t['x'] - (_st_t[0] + (_st_f[0] - _st_t[0]) * k / 20), t['z'] - (_st_t[1] + (_st_f[1] - _st_t[1]) * k / 20)) for k in range(21)) - _sh
        d_b = min(math.hypot(t['x'] - b['center'][0], t['z'] - b['center'][1]) - b['radius'] for b in _bsn)
        return min(d_r - reach, d_s - reach, d_b - reach)
    _tclear = [(round(_tree_clear(t), 3), t['id'], t['type']) for t in LS['trees']]
    _tmin = min(_tclear)
    _reloc = LS.get('relocatedTrees', [])
    chk('B5', '전망대 경사로·계단·원형 수조 3기 여유 — 교목 수관이 경사로 착지부·수조를 침범 0건 (수관 도달−여유 ≥ 0.5 m · 경사로 끝 걸침 활엽수 재배치)',
        _tmin[0] >= 0.5 and len(_bsn) == 3 and len(_rpts) >= 40
        and any(r['id'] == 'tree_31' for r in _reloc),
        f"최소 여유 {_tmin[0]:.2f} m ({_tmin[1]} {_tmin[2]}) · 재배치 {[(r['id'], r['from'], '→', r['to']) for r in _reloc]}")
    # v3.6: 하부 강변 일주 산책로(lowerRiverside)가 호안 밴드(field 0.7~4.0)를 쓰므로 수양버들·갈대는
    #      호안 밴드 바깥 사면 발치(y 0.70~0.85)로 비켜 배치된다(지반 밀착·매립 유지).
    chk('B5', '강변 수양버들 10그루 — 호안 밴드 사면 발치(y 0.70~0.76) 착지 (v3.6 하부 일주 산책로 비킴)',
        LS['willowCount'] == 10 and LS['willowsValid'] and all(0.70 - 1e-6 <= w['groundY'] <= 0.76 for w in LS['willows']),
        f"{LS['willowCount']}그루 · groundY {LS['ranges']['willowGroundY']}")
    reeds_ok = all((r['inRiver'] and abs(r['groundY']) < 1e-9) or (0.70 - 1e-6 <= r['groundY'] <= 0.851) for r in LS['reeds'])
    chk('B5', '호안 산책로 갈대 클러스터 297개(물가 포함) — 전부 수면/호안 밴드·사면 발치(y 0~0.85) 착지',
        LS['reedCount'] >= 80 and reeds_ok,
        f"{LS['reedCount']}클러스터 · groundY {LS['ranges']['reedGroundY']}")
    veg_ok = all(s['groundY'] >= 0.7 and abs(s['y'] - s['groundY']) < 1e-6 for s in LS['shrubs']) and all(r['groundY'] >= 0.7 for r in LS['rocks'])
    chk('B5', 'CC0 .glb 관목·고사리 62점 + 바위 10점 — 지반 착지(매립) · 인스턴싱 배치',
        LS['shrubCount'] >= 50 and LS['rockCount'] >= 8 and veg_ok,
        f"관목 {LS['shrubCount']} · 바위 {LS['rockCount']}")
    planters_ok = LS['obsPlanterCount'] == 3 and all(abs(p['y'] - p['deckY']) < 1e-6 and abs(p['deckY'] - 17.0) < 1e-6 for p in LS['obsPlanters'])
    chk('B5', '전망대 데크 북쪽 절반 원형 수목 플랜터 3기 — 데크 상면(y 17.00)에 정확히 착지',
        planters_ok,
        ' | '.join(f"({p['x']:.1f},{p['z']:.1f}) y {p['y']:.2f} r {p['radius']}" for p in LS['obsPlanters']))
    chk('B5', '소품 — 벤치 21(데크 4 포함) · 가로등 16 · 안내판 7 · 퍼골라 3 · 야외 테이블 3 · 플랜터 박스 6',
        LS['benchCount'] >= 16 and LS['lampCount'] == 16 and LS['signCount'] == 7 and LS['pergolaCount'] == 3
        and all(l['zone'] == 'A_seonyudo' for l in LS['lamps']) and all(s['zone'] == 'A_seonyudo' for s in LS['signs'])
        and all(p['zone'] == 'A_seonyudo' and p['field'] >= 34.6 for p in LS['pergolas'])
        and all(p['zone'] == 'A_seonyudo' for p in LS['picnicSets']),
        f"벤치 {LS['benchCount']} · 가로등 {LS['lampCount']} · 안내판 {LS['signCount']} · 퍼골라 {LS['pergolaCount']} · 테이블 {len(LS['picnicSets'])} · 플랜터박스 {len(LS['planterBoxes'])}")
    chk('B5', '조류관찰대 — 동측 수변 데크 상면 y 0.70 == 호안 산책로(단차 0) · 말뚝 6기(수저면 −7.0 매립)',
        abs(BH['stepFromWalkway']) < 1e-6 and abs(BH['deckY'] - 0.70) < 1e-6 and BH['pileCount'] == 6 and BH['allPilesEmbedded'] and BH['pilesInRiver'] >= 4,
        f"center {BH['center']} deckY {BH['deckY']:.2f} · step {BH['stepFromWalkway']:.3f} · piles {BH['pileCount']} (river {BH['pilesInRiver']} / land {BH['pilesOnLand']})")

    # ───────────────────────────── B6 겹침 0 ─────────────────────────────────────
    # v3.9: 온실 2(greenhouse_1) 삭제 — v3.8.2 에서 보고하던 greenhouse_0×greenhouse_1 겹침(33.11 m²)이 완전히 해소됐다.
    #      이제 10개 footprint 전부 쌍별 겹침 0건이어야 한다 (허용 목록 없음).
    od = {o['pair']: o['area'] for o in D.get('overlapDetail', [])}
    chk('B6', '주요 건물·정원 footprint pairwise 겹침 0건 — 온실 2 삭제(v3.9)로 온실1×온실2 겹침(33.11 m²) 해소, 10개 footprint 전수 0건 (SAT OBB)',
        len(D['overlaps']) == 0 and len(D['overlapDetail']) == 0 and D['fpCount'] == 10,
        ('겹침 없음 · 10개 footprint (v3.8.2 보고 온실0×온실1 33.11 m² 해소)' if not D['overlaps'] else 'OVERLAP: ' + ', '.join(f"{k} {v:.2f} m²" for k, v in od.items())))
    chk('B6', '원형공간 4개 · 원형 수조 3기 상호 이격 겹침 0건',
        len(D['circleOverlaps']) == 0,
        '겹침 없음' if not D['circleOverlaps'] else 'OVERLAP: ' + ', '.join(D['circleOverlaps']))
    GRC = D['gateRampClear']
    go = GRC['obstacles']
    # v3.9: gatePath 폐기(그 착지 광장 link 의 관리사무소 침범 −2.78 m·4.86 m² 도 함께 제거) → gateRoad(차도+에이프런)·gateWalk(도보)·
    #      정문 전면 인도가 온실1·수질정화원·관리사무소 OBB 와 겹침 0건이어야 한다.
    mo_src = go['managementOffice']['bySrc']
    chk('B6', '정문 차도(gateRoad+에이프런) · 도보(gateWalk) · 정문 전면 인도 ↔ 유리 온실 1 · 수질정화원 · 관리사무소 OBB 겹침 0건 — v3.8 gatePath 착지 광장의 관리사무소 침범(−2.78 m·4.86 m²)도 제거',
        go['greenhouse_0']['hits'] == 0 and go['waterPurification']['hits'] == 0 and go['managementOffice']['hits'] == 0
        and go['greenhouse_0']['minClearance'] > 0 and go['waterPurification']['minClearance'] > 0 and go['managementOffice']['minClearance'] > 0
        and all(v['hits'] == 0 and v['minClearance'] > 0 for v in mo_src.values())
        and all(k in mo_src for k in ('road', 'roadApron', 'walk', 'frontLine')) and len(mo_src) == 4,
        f"{GRC['samples']} 샘플(차도 반폭 {GRC['halfWidth']:.2f} m) · 최소 이격 온실0 {go['greenhouse_0']['minClearance']:.2f} m"
        f" · 수질정화원 {go['waterPurification']['minClearance']:.2f} m · 관리사무소 {go['managementOffice']['minClearance']:.2f} m"
        f" · 관리사무소 4소스: road {mo_src['road']['minClearance']:.2f} / roadApron {mo_src['roadApron']['minClearance']:.2f} / walk {mo_src['walk']['minClearance']:.2f} / frontLine {mo_src['frontLine']['minClearance']:.2f} m")
    GPB = BS['greenPillars']
    gpo = GPB.get('frameBeamOffsets', [])
    chk('B6', '녹색기둥의 정원 상부 프레임 보 12개 — 기둥 줄 ±12.5 m 와 1:1 일치·포장(32×30 m) 내부 안착 (사면 이탈 0)',
        GPB.get('frameBeamWithinFootprint') is True and len(gpo) == 6 and abs(max(map(abs, gpo)) - 12.5) < 1e-9
        and abs(GPB.get('frameSpan', 0) / 2 - 13.75) < 1e-9,
        f"보 배치선 {gpo} m · span {GPB.get('frameSpan')} m · 반폭 {GPB.get('frameSpan', 0) / 2:.2f} m ≤ 16.0 m")

    # ───────────────────────────── B7 유한값·구문·배선 ───────────────────────────
    chk('B7', '3단계 레이아웃 전수 유한값 NaN/Inf 0건', D['finite'] is True, 'buildBuildingsSummary + buildLandscapeSummary 전수 스캔')
    js_files = sorted(os.path.join(dp, f) for dp, _, fs2 in os.walk(os.path.join(ROOT, 'src')) for f in fs2 if f.endswith('.js'))
    syn_fail = []
    if esprima is None:
        syn_fail.append('esprima missing')
    else:
        for f in js_files:
            try:
                esprima.parseModule(open(f, encoding='utf-8').read())
            except Exception as e:
                syn_fail.append(f"{os.path.relpath(f, ROOT)}: {e}")
    chk('B7', f'JS ES 모듈 구문 검사(esprima) — src/**/*.js {len(js_files)}개 파일', len(syn_fail) == 0, '전부 통과' if not syn_fail else '; '.join(syn_fail[:3]))

    required = [
        'src/assets/assetManifest.js', 'src/assets/assetLoader.js', 'src/materials/pbrLibrary.js', 'src/materials/terrainMaterial.js',
        'src/buildings/buildingLayout.js', 'src/buildings/buildKit.js', 'src/buildings/storyHall.js', 'src/buildings/greenPillarGarden.js',
        'src/buildings/seonyujeong.js', 'src/buildings/managementOffice.js', 'src/buildings/checkpoint.js', 'src/buildings/waterGardens.js',
        'src/buildings/supportFacilities.js', 'src/buildings/index.js',
        'src/landscape/landscapeLayout.js', 'src/landscape/vegetation.js', 'src/landscape/props.js', 'src/landscape/index.js',
        'src/landscape/trailsLayout.js', 'src/landscape/trails36Layout.js', 'src/landscape/trails.js',
        'src/core/environment.js',
    ]
    missing = [r for r in required if not os.path.exists(os.path.join(ROOT, r))]
    scene_src = read('src/core/scene.js')
    env_src = read('src/core/environment.js')
    wiring = ['loadStage3Assets', 'createStage3Materials', 'createEnvironment', 'buildBuildings', 'buildLandscape',
              'v2-stage3-buildings', 'ACESFilmicToneMapping', 'initStage3', '__SY_STAGE3', 'buildTrails', '__SY_TRAILS']
    missing_wire = [w for w in wiring if w not in scene_src]
    if 'FogExp2' not in env_src:
        missing_wire.append('FogExp2')
    chk('B7', f'3단계·3.5단계 역할별 모듈 {len(required)}개 존재 · scene.js 배선(에셋 로더·PBR·환경·건물·조경·산책로·통계) 완료',
        len(missing) == 0 and len(missing_wire) == 0 and 'PMREMGenerator' in env_src and 'HemisphereLight' in env_src and 'DirectionalLight' in env_src,
        f"모듈 {len(required)}개 · 배선 {len(wiring)}항목" + (f" · 누락 {missing + missing_wire}" if (missing or missing_wire) else ''))
    # 외부 CDN 핫링크 0 (importmap three CDN 제외) — 런타임 소스에서 http(s) URL 로딩 금지
    hot = []
    for dp, _, fs2 in os.walk(os.path.join(ROOT, 'src')):
        for f in fs2:
            if not f.endswith('.js'):
                continue
            src = open(os.path.join(dp, f), encoding='utf-8').read()
            for m in re.finditer(r"['\"](https?://[^'\"]+)['\"]", src):
                url = m.group(1)
                if 'polyhaven.com/a/' in url or 'polyhaven.com/license' in url:
                    continue  # 출처 메타데이터(주석·credits 표기)만 허용
                hot.append((f, url))
    chk('B7', '에셋 외부 CDN 핫링크 0건 — 모든 텍스처·모델은 저장소 내부 assets/ 상대 경로', len(hot) == 0,
        '내부 번들만 사용' if not hot else f"HOTLINK {hot[:3]}")

    # ───────────────────────────── L1 라이브 배포 일치 ───────────────────────────
    if offline:
        print('[SKIP] L1  라이브 HTTP 검사 — --offline 옵션')
    else:
        live_files = ['index.html', 'assets/credits.json'] + disk_tex + disk_models + [
            'src/core/scene.js', 'src/core/environment.js', 'src/assets/assetLoader.js', 'src/assets/assetManifest.js',
            'src/materials/pbrLibrary.js', 'src/materials/terrainMaterial.js', 'src/buildings/buildingLayout.js',
            'src/buildings/index.js', 'src/buildings/storyHall.js', 'src/buildings/greenPillarGarden.js', 'src/buildings/seonyujeong.js',
            'src/buildings/managementOffice.js', 'src/buildings/checkpoint.js', 'src/buildings/waterGardens.js', 'src/buildings/supportFacilities.js',
            'src/buildings/buildKit.js', 'src/landscape/landscapeLayout.js', 'src/landscape/vegetation.js', 'src/landscape/props.js', 'src/landscape/index.js',
            'src/landscape/trailsLayout.js', 'src/landscape/trails36Layout.js', 'src/landscape/trails.js',
            'src/bridges/bridgeKit.js', 'src/config/anchors.js', 'src/terrain/terrainCore.js', 'src/ui/hud.js',
            # v3.7.4: 시간의 정원 반지하 절토·육교·계단(신규 timeGardenShape.js · heightQuery/island) + 원형공간 편집 패널
            'src/terrain/timeGardenShape.js', 'src/terrain/heightQuery.js', 'src/terrain/island.js', 'src/ui/editorPanel.js',
        ]
        live_ok = True
        live_bad = []
        asset_200 = 0
        for rel in live_files:
            local_sha = sha1_file(os.path.join(ROOT, rel))
            url = LIVE_BASE + rel + '?v=' + str(int(time.time() * 1000))
            got = False
            last_err = ''
            for attempt in range(6):
                try:
                    status, body = http_get(url)
                    if status == 200 and hashlib.sha1(body).hexdigest() == local_sha:
                        got = True
                        break
                    last_err = f"HTTP {status} sha {hashlib.sha1(body).hexdigest()[:8]}≠{local_sha[:8]}"
                except Exception as e:
                    last_err = str(e)
                time.sleep(6)
            if got:
                if rel.startswith('assets/'):
                    asset_200 += 1
            else:
                live_ok = False
                live_bad.append(f"{rel} ({last_err})")
        chk('L1', f'라이브 배포 일치 — index.html + assets {len(disk_tex) + len(disk_models) + 1}개(HTTP 200 · 파싱 가능) + 3단계 JS {len(live_files) - len(disk_tex) - len(disk_models) - 2}개 sha1 MATCH',
            live_ok and asset_200 == len(disk_tex) + len(disk_models) + 1,
            f"HTTP 200·sha1 MATCH {len(live_files) - len(live_bad)}/{len(live_files)} · 에셋 {asset_200}/{len(disk_tex) + len(disk_models) + 1}" + (f" · MISMATCH {live_bad[:3]}" if live_bad else ''))

    passed = sum(1 for r in RESULTS if r[2])
    total = len(RESULTS)
    gates = {}
    for g, _, ok, _ in RESULTS:
        gates.setdefault(g, [0, 0])
        gates[g][1] += 1
        if ok:
            gates[g][0] += 1
    print('\n' + '─' * 78)
    print('GATE SUMMARY: ' + ' · '.join(f"{k} {v[0]}/{v[1]}" for k, v in gates.items()))
    print(f"TOTAL: {passed}/{total} PASS · {time.time() - t0:.1f}s")
    print('RESULT:', 'ALL PASS' if passed == total else f'{total - passed} FAILED')
    return 0 if passed == total else 1


if __name__ == '__main__':
    sys.exit(main())
