// 선유도 v2 — 실측 앵커 단일 정의 (Single Source of Truth)
// 좌표 단위: OSM 미터 (x 동+, z 남+). EL 은 m 단위 표고.
// 검증 스크립트(scripts/verify_stage1_ground.py)도 이 ANCHORS 리터럴을 그대로 읽는다.
// (ANCHORS 안은 pure JSON — 주석· trailing comma 금지)
// 2026-12-30: observatory.ramp*/stair* 값은 사용자가 🛠️ 편집 패널에서 맞춰 내보낸 JSON을 그대로 영구 기본값으로 반영.
// 2026-12-30: 사용자 요청 "선유교 다리는 항공기준 수평하게 맞춰줘" — 아치 교차각 7° → 0°(일직선).
//   남측 접근(south→north) 축과 아치 주경간·북측 목재교(→전망대 남단 서측 접합부)가 항공 탑다운에서 일직선.
//   archSpringSouth/North 는 종전부터 0° 축(archCenter ± 60·u_approach) 값 그대로.
// 2026-12-31 (v3.8.2): 사용자가 🛠️ 건물 편집 패널에서 맞춰 내보낸 JSON 6곳을 영구 기본값으로 반영.
//   · seonyujeong  : center (94.0,−14.0)→(84.5,−33.5) · rot 0→+150°(2.617993878) · dy +1.1(기단 상면 +1.2 m)
//   · managementOffice : rot 0→−31°(−0.541052068) (center 160.5,113.4 그대로) — stage3.managementOffice.rot
//   · timeGarden   : rot 0→+57°(0.994837674)
//   · waterPurificationGarden : rot 0→−32°(−0.558505361)
//   · greenhouse_0 : center (210.6,104.1)→(207.1,91.6) · rot 1.009→+91°(2.597249619) — rots[0]
//   · cafeteria    : center (−49.0,−109.0)→(−57.0,−91.5) · rot 0→−27°(−0.471238898) · floorEL 11.30→16.80
//     (새 위치 지반 실측: 최저 모서리 y 12.564 → 기초 −0.5 매립 y 12.064, 최고 모서리 y 13.800 → 바닥 +0.5 y 14.30)
// 2026-12-31 (v3.9): 사용자 요청 "1.온실2 삭제해줘" — 유리 온실 1동(greenhouse_0, 사용자 편집값 (207.1, 91.6)·+148.8°)만 유지.
// 2026-12-31 (v3.9): "노란 네모 추가차선 연장" — 서측 정문 +1차선 포켓·붉은 보도블록 인도를 s −44 → +41 로 연장(pocketWest [-57, 41] · gateFront s1 41).
//   차도(gateRoad)·도보(gateWalk) 출구 개구부 openings 를 흰 세로 울타리·탄성봉에서 비운다.
// 2026-12-31 (v3.9): "아래쭉 뻗은 노란색은 도로, 파랑색은 도보" — 기존 단일 gatePath 를 폐기하고
//   · gateRoad(아스팔트 차도, 관리사무소 남측 앞마당 mo-plaza 접합) + gateWalk(보도블록 도보, 수질정화원·관리사무소 사이) 로 분리 신설.
//   · 회전 규약: rot = three rotation.y(rad) = 이전 rot + yawDeg·π/180 (makeRoot 와 동일).
// 2026-12-31 (v3.9.1): "노랑색을 빨간색으로 옮겨야한다. 입구는 빨간색이다. 버스정류장부터 철문까지 그대로 적용해줘"
//   · 정문 세트(검은 철문·돌기둥·간판 돌담·안내판·벤치·버스정류장 표지)를 기존 s −44…−28(노란 네모)에서
//     직선 도보 gateWalk 입구 개구부(빨간 네모 · 개구부 s −5.14…0.28)로 통째 이전.
//   · gate: s −31.0/폭 4.4 → s −2.43(= 개구부 중심)/폭 5.42(= 개구부 전폭, gateWalk 폭 5.0+양측 연석 0.22 씩)
//     — 돌기둥 2기는 개구부 양끝(각 0.42)에 걸쳐 서고 열린 문짝 2짝은 도보 좌우 가장자리를 따라 안쪽으로 열린다.
//   · signWall: s −35.6 → −7.54(돌기둥 바깥면에 종전처럼 0.12 겹침 · s −9.64…−5.44) — 개구부 서(低 s)쪽.
//   · infoBoard: s −25.7 → +2.87(종전 그대로 돌기둥 바깥 +2.68) · bench: −38.9 → +5.05 · busPole: −40.8 → +6.5
//     — 개구부 동(高 s)쪽 빨간 네모 안 여백(+0.70…+7.7)에 겹침 없이. 기존 자리는 흰 세로 울타리·탄성봉이 연속으로 채운다.

// 2027-01-01 (v3.7.4): 사용자가 🛠️ 편집 패널로 직접 맞춰 보낸 원형공간 4개 JSON 값을 기본값에 영구 고정(굽기) — v3.7.3b 좌표 기준 이동·축소.
//   · 원형극장 (−110.5,−50.5) → (−112.5,−57.0) r 12.5 (Δx −2 · Δz −6.5)
//   · 환경놀이마당 (−129.0,−31.0) → (−127.0,−34.5) r 11.0 (Δx +2 · Δz −3.5)
//   · 환경교실 (−99.0,−28.0) → (−98.0,−37.0) r 9.5 → 9.0 (Δx +1 · Δz −9 · 반경 −0.5)
//   · 원형쉼터 (−115.5,−16.0) → (−108.0,−20.5) r 8.5 → 8.0 (Δx +7.5 · Δz −4.5 · 반경 −0.5)
//   · 네 원 모두 외주 32점 지반 13.80(평탄면) → onSlope=false · 반달 매립 0(topY=외주 최고+0.07) · 공중 부유 0(baseY=외주 최저−0.8).
//   · 편집 패널 저장 키는 v1 → v2(seonyudo2037.circular.overrides.v2)로 승격하고 초기화 시 구 v1 키를 무조건 삭제 —
//     폰에 남아 있던 종전 Δ값이 새 기본값 위에 이중 적용되는 일이 없게 했다.
//   · 산책로(mainSpine·riverLoop·westMadang·westFan)와 구역3 식생·소품은 새 원 4개 기준으로 다시 정리(침범 0).
// 2027-01-01 (v3.7.3b): 사용자 요청 "원형공간을 너무 안쪽으로 옮겼다. 실제 사진 위치로 옮겨주고 이동·크기 수정 편집 기능 만들어줘".
//   v3.7.3의 Δ +54,−46 이동은 평탄면 한가운데(서측 중앙 잔디밭)로 너무 들어왔다 → 실제 사진·지도(서울 S-Map 항공 10 m 실측 · Kakao 항공 19487 ·
//   지도 19778)에서 네 원형공간이 있는 선유마당 동측 · 시간의 정원 남서쪽(원형소극장–환경놀이마당–환경교실–원형쉼터) 자리로 되돌린다.
//   · S-Map 10 m 실측 원 중심: 원형극장 ≈(−110.5,−50.5) · 환경놀이마당(환경체험마당) ≈(−129,−31) · 환경교실 ≈(−99,−28) · 원형쉼터 ≈(−116,−15)
//     (v3.7.2 구 OSM 좌표 −125,−12 / −97,−4 / −121,12 / −94,20 보다 북서로 약 30 m — 구 좌표는 남쪽 사면에 반달처럼 묻혔고,
//      v3.7.3 좌표는 반대로 안쪽 평탄면까지 40 m 더 들어왔다.)
//   · 네 원 모두 외주 32점 지반 13.80(평탄면) 또는 ±0.2 m 이내 가장자리 → topY = 외주 최고+0.07(반달 매립 0) · baseY = 외주 최저−0.8(부유 0).
//   · 반지름 기본값(12.5 / 11.0 / 9.5 / 8.5)은 그대로. 편집 패널(🛠️)에서 원형공간 4개를 개별로 Δx·Δz·Δy·반경 r 로 실시간 조정·저장할 수 있다.
//   · 구 v3.7.3 좌표: 원형극장 (−71.0,−58.0) · 환경놀이마당 (−43.0,−50.0) · 환경교실 (−67.0,−34.0) · 원형쉼터 (−40.0,−26.0)
// 2027-01-01 (v3.7.2): 사용자 사진 19773 표시(파랑=위쪽 연결부 끊김·곡선부, 노랑=아래 직선부 지면 평탄화) 반영 —
//   · gateRoad.flareLen 13.0: 첫 단면을 서측 인도 개구부선(outerLat, s 11.84…20.65)에 일치시키고 곡선 플레어로 5 m 차도에 합류
//   · gateRoad.profile: 상단 완화 6 m → 최대 구배(≈15%) → 하단 완화 8 m → d 62 m 에서 지면+0.08(y 13.88) 착지, 이후 0.2% 평탄(앞마당 13.915)
//   · gateRoad.bank: 지반 융합 잔디 성토 법면 — 어깨 0.45 m · 경사 36%(≈20°) · 완화 1.0 m · 차도 상면 아래 0.04 m

export const ANCHORS = Object.freeze({
  "origin": [0.0, 0.0],
  "seonyugyo": {
    "name": "선유교 (무지개다리)",
    "far": [-446.0, 233.6],
    "south": [-380.3, 140.6],
    "north": [-241.77, -47.22],
    "archCenter": [-274.16, -3.31],
    "archSpringSouth": [-309.77, 44.98],
    "archSpringNorth": [-238.55, -51.6],
    "archR": 127.5,
    "archSpan": 120.0,
    "archRise": 15.0,
    "totalLength": 469.237,
    "sections": [108.55, 100.65, 44.7, 59.337, 44.7, 111.3],
    "crestEL": 18.106,
    "approachEL": 14.606,
    "arcStartEL": 3.106,
    "springBaseEL": 6.5,
    "deckWidth": 4.3,
    "deckHeight": 1.3,
    "walkWidth": 3.0,
    "skewDeg": 0.0,
    "archRotationDeg": 0.0,
    "archSkew": { "pivot": [-274.16, -3.31], "rotationDeg": 0.0, "magnitudeDeg": 0.0, "referenceAxis": "approachAxis south→north" },
    "archDeckHalfSpan": 29.669007,
    "approachLength": 44.7
  },
  "observatory": {
    "name": "선유도전망대",
    "center": [-197.2, -105.11],
    "length": 111.3,
    "width": 14.0,
    "rot": 0.95163,
    "deckEL": 19.5,
    "deckELStatus": "가정치 — 공원 상부 EL+16.30 대비 +3.20 m (사용자 승인)",
    "northEastEnd": [-163.6, -149.5],
    "rampStartUV": [-11.5, 7.0],
    "rampMidDx": -4.0,
    "rampMidDz": 0.5,
    "rampEndDx": -14.5,
    "rampEndDz": 11.5,
    "rampWidth": 3.0,
    "rampDy": 0.0,
    "stairTopUV": [-6.5, 7.0],
    "stairYawDeg": -9.0,
    "stairRun": 6.8,
    "stairWidth": 7.0,
    "stairSteps": 22,
    "stairDy": 0.1,
    "northConnectionUV": [-55.65, -2.5]
  },
  "yanghwaBridge": {
    "name": "양화대교 (8차선 4+4)",
    "eastDeck": [[65.6, 445.8], [218.8, 209.3], [231.7, 185.5], [251.0, 154.4], [262.8, 138.0], [267.5, 131.4], [304.2, 82.8], [326.7, 59.2], [626.9, -255.7], [689.7, -316.9], [715.0, -341.5], [762.6, -388.0]],
    "westDeck": [[704.1, -351.7], [678.9, -327.3], [616.1, -266.7], [311.2, 53.2], [292.8, 72.5], [255.1, 122.3], [238.2, 145.8], [218.4, 177.8], [205.6, 201.4], [72.8, 403.8], [60.4, 424.8], [52.1, 438.5]],
    "southEastEnd": [65.6, 445.8],
    "southWestEnd": [52.1, 438.5],
    "modelNorthEastEnd": [762.6, -388.0],
    "modelNorthWestEnd": [704.1, -351.7],
    "osmNorthEnd": [824.1, -444.9],
    "subway2North": [1075.1, -378.9],
    "deckRefEastIndex": 3,
    "deckRefWestIndex": 6,
    "deckCenterGap": 15.4,
    "pocketEast": [-42.0, 14.0],
    "pocketWest": [-57.0, 41.0],
    "pocketGate": { "s0": -57.0, "s1": -40.0, "s2": 36.5, "s3": 41.0 },
    "deckELProvisional": 24.5,
    "deckEL": 24.5,
    "lanesPerDeck": 4,
    "laneWidth": 3.5,
    "carriagewayHalfWidth": 7.0,
    "pocketLatOut": 10.45,
    "pocketNoseLat": 8.5,
    "outerEdgeLat": 11.3,
    "innerEdgeLat": -7.3,
    "northLandingField": 10.0,
    "gateFront": {
      "s0": -44.0, "s1": 41.0, "outerLat": 13.4, "curb": 0.22, "curbH": 0.16, "walkLift": 0.08, "slabT": 0.9,
      "fence": { "lat": 13.3, "height": 1.15, "postEvery": 2.4, "picketEvery": 0.13 },
      "gate": { "s": -2.43, "width": 5.42, "postW": 0.42, "postD": 0.5, "postH": 1.6, "leafH": 1.85, "openDeg": 98 },
      "signWall": { "s": -7.54, "width": 4.2, "lat": 13.2, "thickness": 0.36, "height": 2.15, "title": "선유도공원", "sub": "Seonyudo Park" },
      "bench": { "s": 5.05, "lat": 12.35, "length": 1.8 },
      "busPole": { "s": 6.5, "lat": 12.35 },
      "infoBoard": { "s": 2.87, "lat": 12.35, "width": 1.25, "height": 1.65 },
      "bollardEvery": 3.1, "bollardInset": 0.55,
      "openings": [ { "id": "walk", "s0": -5.14, "s1": 0.28 }, { "id": "road", "s0": 11.84, "s1": 20.65 } ]
    },
    "gateRoad": {
      "halfWidth": 2.5, "mouthHalf": 4.4, "taperLen": 22.0, "curb": 0.24, "curbH": 0.12,
      "endU": 4.0, "endLift": 0.015, "batter": 0.55, "apronMin": 0.45,
      "flareLen": 13.0,
      "profile": { "topEase": 6.0, "flatStart": 62.0, "sagLen": 8.0, "landLift": 0.08 },
      "bank": { "shoulderW": 0.45, "slope": 0.36, "roundW": 1.0, "under": 0.04 },
      "control": [[209.4, 155.0], [202.9, 158.5], [196.7, 160.0], [190.8, 159.6], [185.2, 158.6], [180.0, 157.1], [175.4, 154.9], [171.5, 151.4], [168.3, 147.1], [165.5, 142.2], [163.0, 136.9], [160.5, 131.8], [158.1, 128.1]]
    },
    "gateWalk": {
      "halfWidth": 2.5, "curb": 0.22, "curbH": 0.10, "riser": 0.15037,
      "topLanding": 2.2, "landingLen": 1.5,
      "flights": [ { "steps": 12, "tread": 0.54 }, { "steps": 22, "tread": 0.432 }, { "steps": 20, "tread": 0.412 } ],
      "startS": -2.43, "startLat": 13.4, "end": [145.0, 84.7]
    }, 
    "checkpointAccess": { "openingHalf": 2.5, "latIn": 9.7, "latOut": 14.3 },
    "checkpointPlate": { "thickness": 0.25 },
    "cpLinkUV": [[4.2, 6.6], [11.8, 6.6], [17.2, 6.35], [22.4, 6.8], [28.2, 7.6]],
    "cpLinkWidth": 4.6,
    "eastLoop": [[220.2, 208.8], [226.0, 210.7], [233.1, 212.3], [240.3, 212.4], [247.5, 211.7], [254.6, 210.6], [261.6, 208.6], [268.3, 205.9], [274.5, 202.2], [279.1, 196.7], [282.2, 190.2], [285.3, 183.7], [288.4, 177.1], [290.3, 170.2], [291.1, 163.0], [291.6, 155.8], [292.0, 148.5], [292.5, 141.3], [292.8, 135.5], [293.2, 130.0], [293.2, 125.0], [293.3, 120.5], [291.8, 116.2], [290.8, 115.0]],
    "eastLoopWidth": 4.6
  },
  "checkpoint": {
    "name": "수도양화검문소",
    "center": [260.2, 173.5],
    "rot": -0.51,
    "size": [8.4, 34.4],
    "floors": 3,
    "height": 10.6
  },
  "island": {
    "storyHall": { "name": "이야기관", "center": [88.6, 34.7], "size": [52.0, 15.0], "rot": 1.014 },
    "seonyujeong": { "name": "선유정", "center": [84.5, -33.5], "size": [18.0, 18.0], "rot": 2.6179938779914944, "dy": 1.1 },
    "cafeteria": { "name": "카페테리아나루", "center": [-57.0, -91.5], "size": [28.0, 22.0], "rot": -0.47123889803846897 },
    "visitorCenter": { "name": "관리사무소(방문자 안내소)", "center": [160.5, 113.4] },
    "disabledParking": { "name": "남측 장애인주차장(4칸)", "center": [156.3, 138.9], "rot": -1.06, "length": 10.8, "depth": 5.0 },
    "greenPillarGarden": { "name": "녹색기둥의 정원", "center": [57.9, 29.1], "size": [32.0, 30.0], "rot": -0.576 },
    "greenhouses": { "name": "유리 온실 1동(선유도 컨서버토리)", "centers": [[208.7, 92.0]], "rots": [2.5972496193141293], "removed": [{ "id": "greenhouse_1", "center": [219.9, 89.5], "rot": 1.009, "size": [8.0, 22.0] }] },
    "circularSpaces": {
      "name": "원형공간 4개",
      "items": [
        { "name": "원형극장", "center": [-112.5, -57.0], "radius": 12.5 },
        { "name": "환경놀이마당", "center": [-127.0, -34.5], "radius": 11.0 },
        { "name": "환경교실", "center": [-98.0, -37.0], "radius": 9.0 },
        { "name": "원형쉼터", "center": [-108.0, -20.5], "radius": 8.0 }
      ]
    },
    "seonyuMadang": { "name": "선유마당 광장", "center": [-102.0, -80.5], "size": [24.0, 19.0], "rot": 0.35 },
    "timeGarden": { "name": "시간의정원/수생식물원", "center": [13.0, -4.6], "size": [41.0, 41.4], "rot": 0.9948376736367679 },
    "waterPurificationGarden": { "name": "수질정화원", "center": [187.2, 76.6], "size": [26.0, 43.5], "rot": -0.5585053606381855 }
  },
  "stage3": {
    "storyHall": {
      "groundEL": 16.20, "midEL": 18.00, "roofEL": 19.70,
      "apron": { "u0": -32.0, "u1": 32.0, "v0": -11.5, "v1": 22.0, "thickness": 0.35, "topOffset": 0.08 },
      "plinth": { "marginU": 0.6, "marginV": 0.6, "embed": 0.45 },
      "pv": { "rows": 4, "cols": 18, "moduleU": 1.9, "moduleV": 1.05, "tiltDeg": 22.0, "rowV": [-4.35, -1.45, 1.45, 4.35], "colU0": -23.4, "colStep": 2.75, "lift": 0.55 },
      "louver": { "u": 21.5, "v": 0.0, "size": [4.2, 1.35, 4.6] },
      "cortenWalls": [
        { "id": "cortenWest", "v": 11.2, "u": 0.0, "length": 14.0, "height": 3.3, "tiltDeg": 12.0, "thickness": 0.18, "embed": 0.6 },
        { "id": "cortenEast", "v": 16.8, "u": 0.0, "length": 14.0, "height": 3.3, "tiltDeg": 12.0, "thickness": 0.18, "embed": 0.6 }
      ]
    },
    "greenPillars": {
      "rows": 6, "cols": 6, "spacing": 5.0, "height": 5.25, "columnSize": 0.72,
      "pavingThickness": 0.50, "pavingOffset": 0.06, "embed": 0.5,
      "beamWidth": 0.52, "beamDepth": 0.6, "beamOverhang": 1.25,
      "basins": [ { "u": -5.0, "v": -5.0 }, { "u": 5.0, "v": -5.0 }, { "u": -5.0, "v": 5.0 }, { "u": 5.0, "v": 5.0 } ],
      "planters": [ { "u": 0.0, "v": -5.0 }, { "u": 0.0, "v": 5.0 }, { "u": -5.0, "v": 0.0 }, { "u": 5.0, "v": 0.0 } ],
      "featureSize": 3.7, "basinWaterOffset": 0.34
    },
    "seonyujeong": {
      "podiumSize": [15.0, 15.0], "podiumTopOffset": 0.10, "podiumEmbed": 0.8,
      "colU": [-5.4, -1.8, 1.8, 5.4], "colV": [-4.2, 0.0, 4.2],
      "columnRadius": 0.22, "columnHeight": 2.8,
      "eaveOverU": 1.5, "eaveOverV": 1.4, "roofRise": 2.45, "ridgeHalf": 1.1,
      "ceilingDrop": 0.23
    },
    "managementOffice": {
      "size": [26.0, 16.0], "rot": -0.5410520681182421, "floor1EL": 16.40, "roofEL": 20.20, "coreEL": 23.29,
      "coreSize": [8.0, 6.0], "embed": 0.45, "parapet": 0.38, "slabT": 0.32, "floorOffset": 0.10
    },
    "cafeteria": {
      "size": [24.0, 15.0], "floorEL": 16.80, "floorAboveMaxGround": 0.5, "wallH": 4.0, "embed": 0.5,
      "roofOverhang": 1.3, "slabT": 0.38
    },
    "greenhouses": {
      "size": [12.8, 26.0], "floorOffset": 0.12, "eaveH": 4.5, "ridgeH": 7.4,
      "postSpacing": 2.725, "postSize": 0.18, "embed": 0.5,
      "atrium": { "u0": -2.4, "u1": 4.6, "v0": -10.6, "v1": 12.4 },
      "wing": { "u0": -6.4, "u1": -2.4, "v0": -8.8, "v1": 8.8, "eaveH": 2.75, "midH": 3.45, "highH": 4.15, "midU": -4.4 },
      "lantern": { "halfW": 0.95, "rise": 0.85, "v0": -6.2, "v1": 8.6 },
      "portal": { "u0": 1.0, "u1": 5.2, "v0": -12.8, "v1": -10.6, "h": 3.5 }
    },
    "timeGarden": {
      "curbH": 0.55, "curbT": 0.45, "embed": 0.7, "waterOffset": 0.30, "crossU": [-6.2, 6.2], "crossV": [-6.4, 6.4],
      "basinDepthNominal": 5.0, "walkwayWidth": 1.4,
      "sunken": {
        "depth": 4.60, "floorY": 9.20, "floorEmbed": 0.60, "wallTopOffset": 0.04, "waterOffset": 0.10,
        "partitionOpenings": {
          "cross_u0": [ { "at": -12.6, "w": 2.6, "h": 2.35 }, { "at": 0.0, "w": 2.6, "h": 2.35 }, { "at": 12.6, "w": 2.6, "h": 2.35 } ],
          "cross_u1": [ { "at": -12.6, "w": 2.6, "h": 2.35 }, { "at": 0.0, "w": 2.6, "h": 2.35 }, { "at": 12.6, "w": 2.6, "h": 2.35 } ],
          "cross_v0": [ { "at": -13.2, "w": 2.6, "h": 2.35 }, { "at": 0.0, "w": 2.6, "h": 2.35 }, { "at": 13.2, "w": 2.6, "h": 2.35 } ],
          "cross_v1": [ { "at": -13.2, "w": 2.6, "h": 2.35 }, { "at": 0.0, "w": 2.6, "h": 2.35 }, { "at": 13.2, "w": 2.6, "h": 2.35 } ]
        },
        "pools": [
          { "id": "poolNW", "label": "방향원 습지", "u": -11.9, "v": -14.0, "ru": 3.3, "rv": 3.3 },
          { "id": "poolNE", "label": "고사리원 습지", "u": 13.0, "v": -13.0, "ru": 3.4, "rv": 3.3 },
          { "id": "poolSW", "label": "이끼원 습지", "u": -14.5, "v": 11.0, "ru": 3.2, "rv": 2.9 },
          { "id": "poolSE", "label": "덩굴원 습지", "u": 13.5, "v": 11.5, "ru": 3.2, "rv": 2.8 }
        ]
      },
      "overpass": {
        "deckTopY": 13.90, "plankT": 0.05, "beamH": 0.22, "beamW": 0.16, "width": 2.6, "railH": 1.05,
        "horizontal": { "id": "timeBridgeH", "u": 6.2, "v0": -22.9, "v1": 22.3 },
        "verticals": [
          { "id": "timeBridgeV0", "v": -6.4, "u0": -22.5, "u1": 22.9, "support": "wall", "piersU": [] },
          { "id": "timeBridgeV1", "v": 6.4, "u0": -22.5, "u1": 22.9, "support": "wall", "piersU": [] },
          { "id": "timeBridgeV2", "v": 15.0, "u0": -22.5, "u1": 22.9, "support": "piers", "piersU": [-14.0, -3.0, 12.0, 18.5] }
        ],
        "ring": { "u0": -22.5, "u1": 22.9, "v0": -22.9, "v1": 22.3 }
      },
      "stairs": [
        { "id": "timeStairW", "runAxis": "v", "topCoord": -19.95, "across": [-19.9, -17.6], "landing": { "u0": -19.9, "u1": -17.6, "v0": -22.9, "v1": -19.95 }, "ringGap": [-18.75, -22.9] },
        { "id": "timeStairE", "runAxis": "u", "topCoord": 18.9, "across": [17.9, 20.2], "landing": { "u0": 18.9, "u1": 22.9, "v0": 17.9, "v1": 20.2 }, "ringGap": [22.9, 19.05] }
      ],
      "stairDims": { "steps": 27, "tread": 0.30, "width": 2.3 }
    },
    "waterPurification": {
      "curbH": 0.55, "curbT": 0.45, "embed": 0.7, "waterOffset": 0.06,
      "splitU": 0.0, "splitV": 0.0, "basinDepthNominal": 5.0, "walkwayWidth": 1.6
    },
    "checkpoint": {
      "floor1YOffset": 0.0, "bodyTopOffset": 10.6, "floor3EL": 24.50, "doorWidth": 4.6, "doorHeight": 2.05,
      "roofSlabT": 0.34, "canopyDepth": 2.4, "canopyWidth": 6.4, "canopyT": 0.18, "canopyAboveDoor": 0.19,
      "towerV": [11.2, 17.0], "towerTopY": 26.35, "windowBands": [[1.65, 2.75], [5.70, 6.80]]
    },
    "restroom": { "center": [-30.0, 30.0], "size": [9.0, 6.0], "rot": 0.25, "height": 3.1, "embed": 0.45 },
    "birdHide": { "shoreA": [294.7, 116.1], "shoreB": [218.9, 17.6], "shoreT": 0.0305, "deckSize": [11.0, 5.5], "deckOffset": 2.5, "deckOffsetFromGround": 0.0, "pileRows": 3, "pileCols": 2, "embed": 0.5 },
    "circularBasins": { "radius": 3.0, "wallT": 0.36, "wallH": 0.85, "embed": 0.6, "waterOffset": 0.45, "offsets": [ { "along": 10.5, "lat": -4.6 }, { "along": 15.5, "lat": 4.2 }, { "along": 21.0, "lat": -3.6 } ] }
  },
  "southCityBuildings": [
    { "name": "남측 도심 건물 1", "center": [-326.7, 377.8], "height": 7.0 },
    { "name": "남측 도심 건물 2", "center": [-320.7, 412.4], "height": 7.0 },
    { "name": "코오롱디지털타워", "center": [-468.4, 409.7], "height": 59.0 },
    { "name": "남측 도심 건물 4", "center": [-490.3, 330.1], "height": 7.0 },
    { "name": "남측 도심 건물 5", "center": [-485.2, 307.8], "height": 7.0 },
    { "name": "남측 도심 건물 6", "center": [-540.9, 293.8], "height": 7.0 },
    { "name": "남측 도심 건물 7", "center": [-439.4, 297.1], "height": 37.0 }
  ]
});
