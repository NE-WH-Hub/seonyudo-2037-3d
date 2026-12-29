// 선유도 v2 — 실측 앵커 단일 정의 (Single Source of Truth)
// 좌표 단위: OSM 미터 (x 동+, z 남+). EL 은 m 단위 표고.
// 검증 스크립트(scripts/verify_stage1_ground.py)도 이 ANCHORS 리터럴을 그대로 읽는다.
// (ANCHORS 안은 pure JSON — 주석· trailing comma 금지)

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
    "skewDeg": 7.0,
    "archRotationDeg": -7.0,
    "archSkew": { "pivot": [-274.16, -3.31], "rotationDeg": -7.0, "magnitudeDeg": 7.0, "referenceAxis": "approachAxis south→north" },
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
    "rampStartUV": [0.0, 7.0],
    "stairTopUV": [-8.0, 7.0],
    "stairWidth": 5.2,
    "stairSteps": 20,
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
    "pocketWest": [-57.0, -29.0],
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
    "gateRamp": { "deck": "W", "station": -35.06, "lat": 10.9, "width": 3.0, "landing": [180.5, 94.5] },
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
    "seonyujeong": { "name": "선유정", "center": [94.0, -14.0], "size": [18.0, 18.0], "rot": 0.0 },
    "cafeteria": { "name": "카페테리아나루", "center": [-49.0, -109.0], "size": [28.0, 22.0], "rot": 0.0 },
    "visitorCenter": { "name": "관리사무소(방문자 안내소)", "center": [160.5, 113.4] },
    "greenPillarGarden": { "name": "녹색기둥의 정원", "center": [57.9, 29.1], "size": [32.0, 30.0], "rot": -0.576 },
    "greenhouses": { "name": "유리 온실 2동", "centers": [[210.6, 104.1], [219.9, 89.5]], "rot": 1.009 },
    "circularSpaces": {
      "name": "원형공간 4개",
      "items": [
        { "name": "원형극장", "center": [-125.0, -12.0], "radius": 12.5 },
        { "name": "환경놀이마당", "center": [-97.0, -4.0], "radius": 11.0 },
        { "name": "환경교실", "center": [-121.0, 12.0], "radius": 9.5 },
        { "name": "원형쉼터", "center": [-94.0, 20.0], "radius": 8.5 }
      ]
    },
    "seonyuMadang": { "name": "선유마당 광장", "center": [-102.0, -80.5], "size": [24.0, 19.0], "rot": 0.35 },
    "timeGarden": { "name": "시간의정원/수생식물원", "center": [13.0, -4.6], "size": [41.0, 41.4] },
    "waterPurificationGarden": { "name": "수질정화원", "center": [187.2, 76.6], "size": [26.0, 43.5] }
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
