# 6.1단계(v6.1 울트라) — 곡면 캐릭터·점프 · NPC 32명 · 유선형 오리배/곡선 따릉이 · 날씨(비/눈) · 갈매기/계절 파티클 · WebAudio 사운드

> **라이브**: https://ne-wh-hub.github.io/seonyudo-2037-3d/
> **기준 커밋**: v6.0(`cc0a59b`) 위에 v6.1 울트라 업그레이드 추가 · 기존 1~5.1·6.0 자산·검증 9종 전부 보존
> **신규 모듈**: `src/game/ambientFX.js` · `src/game/soundEngine.js`
> **리모델링**: `src/game/playerAvatar.js` · `src/game/npcCrowd.js` · `src/game/vehicles.js` · `src/experience/walker.js` · `src/core/environment.js` · `src/ui/hud.js` · `src/core/scene.js` · `index.html`
> **검증**: `python3 scripts/verify_stage6_1_ultra.py` (G1·G2 정적 · R1~R10 Playwright 로컬 런타임 · L1·L2 라이브)

## 1. 개요 — 왜 v6.1 「울트라」인가

v6.0은 기능 계약(3인칭 추적 카메라 · NPC · 자전거/오리배 · 스탬프 미션)을 갖췄지만 캐릭터·NPC·탈것이 모두 박스(BoxGeometry) 조형이었고
날씨·생태·소리가 없었습니다. v6.1은 **WebGL이 버티는 안정권 안에서 시각적 완성도·밀도·몰입감을 최대한** 끌어올립니다.

| 항목 | v6.0 | v6.1 울트라 |
|---|---|---|
| 플레이어 아바타 | 각진 박스 인간 · idle/walk/run/bike/boat | **곡면 스타일라이즈드 인체**(Capsule·Lathe·Sphere·Torus) · 얼굴 표정(눈·눈썹·미소) · 레이어 헤어 · 후드 재킷 · 입체 배낭+스트랩 · 운동화 · **점프(Space/⬆) + 착지 스쿼시** |
| NPC | 18명 · 인스턴스드 8콜 · 박스 파츠 | **32명 · 인스턴스드 10콜 · 캡슐 곡면 파츠 · 산책객/조깅러 4/커플 3쌍 · 14노선**(지하 6중정 전체·선착장·나루 테라스) |
| 오리배 | 각진 흰 네모 상자 | **유선형 Lathe 선체 · 접힌 입체 날개 · 솟은 꼬리 · 곡선 Tube 목+머리+주황 부리+반짝이는 눈 · 아치 캐노피 · 물레방아 패들 · 물보라 V날개+포말 140 · 선유교/양화대교 교각 43기 회피** |
| 따릉이 | 박스 프레임 | **곡선 Tube 스텝스루 프레임(화이트+민트) · Lathe 앞바구니 · 8스포크 바퀴 · 머드가드 · 리어랙 · 야간 전조등/후미등 점등** |
| 날씨 | 없음 | **☀️ 맑음 / 🌧️ 비(빗줄기 1,900 · 파문 64 · 습윤 분위기) / ❄️ 눈(눈송이 1,650 · 겨울 안개)** — ☰ 메뉴 · `#weather=` |
| 생태 | 없음 | **갈매기 군무 14마리**(2무리 · 날갯짓) · **계절 입자 620**(봄 벚꽃잎 / 가을 단풍잎 / 여름 밤 반딧불) · **수면 스파클 460** |
| 사운드 | 없음 | **WebAudio 순수 합성**(한강 물결·바람·비·발소리·벨(B)·스탬프 차임) — 기본 OFF · ☰ 메뉴/상단 🔇🔊 |
| 카메라 충돌 | v5.1 지하 격벽만 | **+ 시간의 정원 내부 격벽 32박스 · 주요 건물 풋프린트 8동(온실 포함)** |

## 2. 곡면 플레이어 아바타 + 점프 (`src/game/playerAvatar.js` · `src/experience/walker.js`)

- **곡면 조형(29메시 · 18,252 tris)** — `mergeGeos` 로 재질별 병합한 `BufferGeometry` + 개별 곡면 메시:
  - **머리**: Sphere 두개골(계란형 스케일) + 턱선 구 + 귀 2 + 코 + 목 Capsule. **얼굴**: 어두운 타원 눈 2 + 흰 하이라이트 2 + 눈썹 2 + Torus 반원 미소.
  - **헤어**: 캡 Sphere(φ 0.56π) + 앞머리 퀴프 2 + 옆머리 2 + 뒷머리 — 6개 레이어 병합.
  - **후드 재킷**: Lathe 몸통(어깨 곡면) + 어깨 구 2 + 후드(반구+칼라 Torus) + 트림(밑단 Torus · 앞지퍼 Capsule · 풀러 · 커프 2) + 주머니 2.
  - **배낭**: 둥근 몸체·플랩·앞주머니(Sphere 스케일) + 어깨 스트랩(가슴 Capsule 2 · 어깨 Torus 2 · 버클 2).
  - **팔**: 상완 Capsule → 팔꿈치 피벗 → 하완 Capsule → 커프 → 손 Sphere(스케일).
  - **다리**: 허벅지 Capsule → 무릎 피벗 → 종아리 Capsule(발목까지) → 운동화(둥근 갑피 Capsule + 밑창 0.51배 눌린 Capsule + 끈 3줄).
- **발바닥 정렬**: 그룹 원점 = 발바닥. 밑창 바닥 = 무릎 로컬 y −0.500 → 월드 0.000. `walker.avatarPlace()` 가 `group.position.y = footY + jumpY`(오리배는 `BOAT_SIT_OFFSET = 0.02` + jumpY 0) → **접지 오차 0.000 m**.
- **절차 애니메이션** (`pose`: idle / walk / run / bike / boat / **jump**):
  - `idle` 호흡 `sin(1.85t)` · `walk` 다리 ±0.52·무릎 0.62·팔 ±0.42 반대 위상 · `run` 다리 ±0.98·무릎 1.25·팔 ±0.86·전경 0.24 · `bike`/`boat`(v6.0 계약 유지).
  - `jump` — 가슴을 펴고 다리를 텀블(허벅지 +0.42/+0.12 · 무릎 −0.78) · 팔을 벌려 균형 · 착지 순간 **스쿼시**(`body.scale.y = 1 − 0.15·sq`, x/z +0.10 · 0.22초).
- **점프 물리**: `Space` 키(또는 모바일 우하단 **⬆ `#sy-jump-btn`** pointerdown) → `vy = 4.7 m/s` · `g = 12.5 m/s²` → 정점 **0.884 m** · 체공 0.752 s. 지상(grounded)에서만 · 자전거/오리배 탑승 중 불가. 착지 시 `landSquash` 1→0(0.22 s).
- **접지 그림자**: 점프 중에도 월드 지면에 남도록 로컬 y 를 `0.018 − jumpY` 로 보정 · 높이에 비례해 축소·옅어짐 · 착지 스쿼시 순간 살짝 진해짐.

### 카메라 충돌 확장 (`walker.js`)
- `TGW_WALLS` — v5.1 서측 지하 정원 격벽 43박스 + **시간의 정원 내부 십자 격벽 32박스**(`tgsTimeGardenStructure().partitions`, 같은 `tgUV` 프레임) = **75박스**. `footY < 13.2` 일 때 플레이어→카메라 선분 10점 표본으로 관통 검사.
- `CAM_BOXES` — **주요 건물 풋프린트 8동**: 이야기관 · 녹색기둥의 정원 · 선유정 · 관리사무소 · 수도양화검문소 · 카페테리아 나루 · 화장실 · 유리 온실(컨서버토리). 회전 사각 프리즘(y0−6 ~ 지붕) 안에 카메라 후보가 들어가면 더 가까운 후보(k 0.86→0.15)로 당긴다. `cam3rd.box` 에 막은 건물 id 기록.

## 3. NPC 산책객 32명 — 곡면 실루엣 · 조깅러 · 커플 (`src/game/npcCrowd.js`)

- **인스턴스드 파츠 10종 = 10 드로우콜**: `npc-torsos`(Capsule 몸통 · z 0.68 타원) · `npc-heads`(Sphere) · `npc-hairs`(캡 Sphere — 타입별 짧음/긴머리/번 스케일) · `npc-arms-l/r`(Capsule) · `npc-legs-l/r`(Capsule) · `npc-bags`(등 뒤 배낭) · `npc-hats`(버킷햇) · `npc-shadows`(발밑 그림자 y +0.02).
- **구성**: 산책객 22 · **조깅러 4**(2.55~3.05 m/s · 다리 ±0.88·팔 ±0.82·상체 전경 0.22 rad) · **커플 3쌍(6명)** — 같은 노선·같은 방향·나란히(측면 ±0.30 m)·옷 색 통일(한 명은 84% 톤). 모자 7명 · 배낭 12명.
- **경로 14본**(모든 표본 `getWalkSurface` 실측 · null 0):

| 노선 | 인원 | 길이 | 높이 | 비고 |
|---|---|---|---|---|
| `mainSpineA` / `mainSpineB` | 5 / 3 | 220.5 / 150.8 m | 13.80 | 중앙 주 산책로(동·서) |
| `riverLoop` | 6 | 590.6 m | 13.80 | 외곽 수변 |
| `seonyugyo` | 3 | 146.3 m | 12.11→17.00 | 선유교 원호 아치 |
| `picnicMeadow` | 3 | 106.1 m | 13.80 | 피크닉 잔디밭(커플 1쌍) |
| `timeGarden` | 2 | 38.0 m | 13.90 | 시간의 정원 육교 |
| `tgwPlaza` / `tgwWater` / `tgwFlower` / `tgwMoss` / `tgwBamboo` / `tgwSteps` | 2/1/2/1/1/1 = **8** | 26 / 12.9 / 94.1 / 67.7 / 40 / 59 m | 9.20~9.50 | **v5.1 지하 6중정 전체** |
| `dock` | 1 | 78.0 m | 0.86 | 선유도선착장 부잔교 순환 |
| `naruTerrace` | 1 | 56.8 m | 13.80 | 카페테리아 나루 북측 테라스 |

## 4. 탈것 곡면 리모델링 (`src/game/vehicles.js`)

### 🦆 한강 오리배 (원점 = 수면 · 전면 −Z · 13메시 · 9,754 tris · 곡면 부품 27)
- **선체**: Lathe 회전체(10단 프로파일 · 반폭 0.86 · 반높이 0.36 · 길이 3.54 m) 를 눕혀 유선형 오리 몸통으로. 조종석은 둥근 파랑 데크·벤치·등받이·페달 바.
- **머리**: `CatmullRomCurve3` → Tube 곡선 목(r 0.165) + Sphere 머리(r 0.335) + 볼턱 + **주황 부리**(윗·아랫부리) + **반짝이는 눈**(어두운 구 + 흰 하이라이트).
- **날개·꼬리**: 접힌 입체 날개 좌우(Sphere 0.34×0.95×2.05 스케일 + 깃 끝) · 솟은 둥근 꼬리(−0.62 rad) + 꼬리 끝 깃.
- **캐노피**: 얇은 원호 Torus 아치 2 + 상단 바(시야 가리지 않음).
- **물레방아 패들**: 8날개 + 허브 + 외측 림(선미 · X축 회전).
- **물보라**: 메인 `duckboat-wake`(2.6×6.4) + **V자 잔물결 날개 2**(±0.34 rad · 본체의 55% 불투명도) + **포말 파티클 140**(Points · 선미 뒤로 흩날리며 상승).
- **교각 충돌**: `buildPierColliders()` — **선유교 4기 + 양화대교 39기 = 43기**(`buildSeonyugyoLayout()`·`buildYanghwaLayout()` 의 `inRiver` 교각 · 선유교 r 1.9 · 양화대교 r 2.6) + 선체 반경 1.0 → `waterAt` 에서 원형 회피(축 슬라이드로 미끄러짐). ※ 모듈 로드 시점에는 지반 미설정이라 `createVehicles()` 안에서 지연 구축.
- 승선·하차·물 경계·복귀 좌표(v6.0 계약)는 그대로. 착석 높이는 `BOAT_SIT_OFFSET = 0.02` 로 낮춰 아바타 힙이 좌석 상면에 앉는다.

### 🚲 따릉이 자전거 (원점 = 지면 · 전면 −Z · 11메시 · 7,560 tris · 곡면 부품 27)
- **곡선 프레임**: `TubeGeometry`(CatmullRom) 스텝스루 다운튜브·시트튜브·스템·**곡선 핸들바** + Capsule 포크·체인스테이·시트스테이·리어랙 스트럿 4 + 리어랙 플레이트. 화이트 프레임 + **민트 포인트**(원호 Tube 머드가드 2 · Lathe 바구니 림 · 체인가드 · 헤드 배지).
- **앞바구니**: Lathe 곡면 통(78–176 mm) + 바닥 원판. **안장** Sphere 스케일 · **그립** Capsule 2.
- **바퀴**: Torus 타이어(r 0.34) + Torus 림 + **8스포크**(Cylinder 4쌍) + 허브 — 바퀴 그룹 `rotation.x` 누적 회전.
- **야간 라이트**: 전조등 `bike-headlight`(0.735, −0.80) · 후미등 `bike-taillight`(리어랙 끝 0.905). 밤 시간대(`getNight()`)에 `emissiveIntensity` 0.12 → 2.72/2.32 로 점등.
- 승선 규칙·11 m/s·지상 산책로 전용·하차 규칙은 v6.0 그대로.

## 5. 날씨 · 생태 · 사운드 (`src/game/ambientFX.js` · `src/game/soundEngine.js` · `src/core/environment.js` · `src/ui/hud.js`)

### 날씨 3종 — ☰ 메뉴 `날씨` · 해시 `#weather=clear|rain|snow` · `__SY_EXPERIENCE.setWeather(key)`
| 날씨 | 파티클 | 분위기(`env.setWeatherMood`) |
|---|---|---|
| ☀️ 맑음 `clear` | — | 항등(안개 ×1.0 · 광량 ×1.0) |
| 🌧️ 비 `rain` | **빗줄기 1,900**(Points · 카메라 주변 52×24×52 m 순환 · 낙하 26 m/s + 바람 기울기) · **빗방울 파문 링 64**(InstancedMesh · 수면 y 0.04 · 팽창 소멸) | 안개 ×1.55 · 태양광 ×0.50 · 하늘광 ×0.72 · 구름 ×2.1 · 하늘/안개/수면 색조 [0.70,0.76,0.84] 습윤 |
| ❄️ 눈 `snow` | **눈송이 1,650**(Points · 카메라 주변 38×22×38 m · 사인 드리프트) | 안개 ×1.70 · 태양광 ×0.78 · 구름 ×1.9 · 푸른 색조 [0.86,0.90,0.97] |
- `environment.js` 에 `setWeatherMood({fogMul, sunMul, hemiMul, ambMul, cloudMul, tint, water})` 추가 — 기본값이 항등(1,1,1)이라 기존 계절·시간대 색 계약은 불변. `env.weatherMood` 로 현재 값 스냅샷.
- `ambientFX.js` 의 파티클은 모두 카메라 주변에서 무한 순환(재사용) — 날씨별 추가 draw calls 최대 **+7**(비 2 + 공통 5).

### 생태 · 한강 생동감
- **갈매기 군무 14마리** — 2무리(7+7)가 한강 수면 위(중심 `(140,−165)`·`(35,−150)` · 반지름 36~66 m · 고도 20~35 m)를 선회. 몸통 Capsule + 좌우 삼각 날개 = **인스턴스드 3콜** · 날갯짓 `±0.75 rad` · 선회 방향 뱅크.
- **계절 입자 620**(Points · 카메라 주변 46×13×46 m): 봄 = 벚꽃잎(분홍 · 낙하+흩날림) / 가을 = 단풍잎(주황) / 여름 = **밤에만 반딧불**(가산 발광 · 낮엔 숨김) / 겨울 = 숨김.
- **수면 스파클 460**(Points·가산 · 카메라 추적 · y 0.06) + 기존 수면 셰이더 잔물결(w1·w2·w3) — 한강 반짝임.

### WebAudio 환경음 — 기본 OFF · ☰ 메뉴 `사운드` 또는 상단 `🔇/🔊`(`data-role="soundQuick"` · 메뉴 `soundToggle`)
- **순수 WebAudio 합성 · 외부 mp3 0 · AudioContext 는 토글(사용자 제스처) 시에만 생성**.
- 그래프: `master gain` → `water`(핑크빛 노이즈 → lowpass 560 Hz + LFO 0.11 Hz) · `wind`(→ bandpass 470 Hz + LFO 0.07 Hz) · `rain`(→ highpass 1700 Hz · 비 날씨에만 0 → 0.085).
- 일회성: **발소리**(걷기 0.82 m / 달리기 1.18 m 보폭마다 노이즈 버스트 + 저역 펄스 · 목교/데크는 520 Hz) · **자전거 벨 `B` 키**(1568·2093 Hz 2음 화음 2타격) · **스탬프 차임**(C6→E6→G6 상승 3음).
- `soundEngine.snapshot()` — `supported · enabled · ready · contextState · nodes[4] · events{steps,bells,chimes,rainTicks,enables} · rainCur/rainTarget · masterGain`.

## 6. 배선 · 성능

- `src/core/scene.js` — `createGameWorld({ ..., getSeason, getNight, env })` · 해시 `#weather=` · `setWeather/toggleSound` · `__SY_EXPERIENCE.setWeather/toggleSound/weatherSnapshot/soundSnapshot/fx()/sound()` · `__SY_STATS().versionLabel = 'v6.1-stage6_1-ultra'` · `experience.weather/sound`.
- `src/game/index.js` — `ambientFX` 는 **조망에서도 항상 갱신·표시**(비·눈·갈매기) · `stampMission` 에 `onCollect → sound.playChime()` 연결 · `snapshot()` 에 `fx`·`sound` 추가.
- `src/ui/hud.js` — ☰ 메뉴 `날씨`(data-weather 3) · `사운드`(data-role=soundToggle) · 상단 `🔇/🔊`(data-role=soundQuick). 기존 계수(data-mode 2 · season 4 · time 4 · view 1 · era 2 · interior 4 · cammode 2 · vehicle 2) 불변.
- `index.html` — v6.1 타이틀 · `.sy-jump-btn`(모바일 ⬆ 66 px 원형) · `.hud-sound` CSS · 걷기 안내에 `Space 점프 · B 벨 · ☰ 날씨/사운드` 추가.
- **성능(헤드리스 swiftshader 실측)**: 조망 초기 **draw calls 666(< 700) · tris 2,190,122**(v6.0 662 / 2,186,202 대비 +4 콜/+3.9k tris — 갈매기 3 + 계절 1 + 스파클 1 − 기존 그림자 등). 걷기 3인칭은 시점에 따라 **300~520 draw calls · 2.19~2.29M tris**(날씨 비·눈 +2/+1 콜).

## 7. 검증 · 한계

- `verify_stage6_1_ultra.py`: **G1**(정적 14) · **G2**(quickjs 월드 6) · **R1~R10**(Playwright 로컬 런타임) · **L1·L2**(라이브 sha1 · 라이브 런타임).
- 기존 9종(`verify_stage1_ground` ~ `verify_stage6_gta`) PASS — `verify_stage6_gta.py` 는 v6.1 계약(NPC 32 · 14노선 · 인스턴스드 10콜)에 맞춰 기대값만 갱신했다.
- **남은 한계(솔직히)**:
  - 아바타·NPC·탈것은 여전히 절차 지오메트리(곡면 캡슐·회전체·튜브)로, 손가락·의상 주름·실사 텍스처는 없다. 점프는 IK 없이 체공 자세+스쿼시만 있어 계단 모서리에서 발이 단에 맞물리지는 않는다.
  - NPC 는 도보·조깅만 하고 플레이어·서로와 충돌하지 않는다. 커플 페어는 같은 노선을 나란히 걷는 연출이다.
  - 오리배 교각 충돌은 원형 근사(43기)이며, 선유교 아치 하부 형상·교각 상단 높이는 반영하지 않는다(수면 위 원통으로 취급). 양화대교 교각 반경 2.6 m 는 근사값이다.
  - 비·눈은 카메라 주변 순환 파티클이라 멀리서 보면 카메라를 따라오는 영역만 내린다. 노면 젖음은 분위기(광량·안개·색조)로 표현하며 재질 roughness 변경·반사 웅덩이는 없다.
  - 사운드는 정현파·노이즈 합성이라 실제 한강·발소리 녹음 품질은 아니다. 브라우저 자동재생 정책상 첫 토글 클릭 전에는 소리가 나지 않는다(기본 OFF). 모바일 무음 모드에서는 WebAudio 가 들리지 않을 수 있다.
  - 자동 검증은 헤드리스 swiftshader(소프트웨어 렌더) 기준이며 실기기 GPU·모바일 프레임률·발열은 별도 실측이 필요하다.
