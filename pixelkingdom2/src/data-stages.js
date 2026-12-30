/*
 * data-stages.js — 싸움터. 첫 판(천문령), 1장(1~6번), 2장(7~12번), 3장(13~18번), 4장(19~24번). 모두 스물다섯 판이다.
 *   번호    : 안에서는 첫 판이 id 1, 기획의 n번이 id n+1 이다. 화면에는 PK.stageLabel 로 「첫 판」「1번」… 을 쓴다.
 *   paths   : 꺾은선 길(여러 개면 들어오는 곳이 여럿)
 *   water   : { 길 번호: 꼭짓점 번호 } — 그 길은 처음부터 그 꼭짓점까지가 물길이다. 꼭짓점이 나루(배가 닿는 곳)다.
 *             배(boat)는 물길이 있는 길로만 오고, 걸어오는 적은 물길이 없는 길로만 온다.
 *   castles : 호족의 성 [{ x, y, path 문이 닿는 길, raids 성을 치는 군사가 오는 웨이브, foe 넘어가면 나오는 적, spots 한편이 되면 열리는 건설지 }]
 *             side 'ally' 를 적으면 처음부터 한편이다(14·15번 고창 — 고을 사람들이 도왔다는 기록을 따랐다). 그런 성에는 raids 를 두지 않는다.
 *   hero    : 그 판에 정해진 무사(첫 판은 대조영만)
 *   kind    : 'gil' = 길목 판(「모두의 픽셀모험」의 옛 길목지기가 지키던 길과 이어지는 판)
 *   theme   : 싸움터의 땅 빛깔(THEMES). 없으면 장의 것을 쓴다.
 *   spots   : 건설지 개수(위치는 길을 보고 자동으로 놓는다 — stageSpots)
 *   fixed   : 꼭 있어야 하는 건설지의 자리(물가처럼 자동으로는 잘 놓이지 않는 곳). spots 개수 안에 든다.
 *   waves   : 웨이브 재료 (n=웨이브 수, b0=첫 웨이브 위협 예산, g=웨이브마다 늘어나는 비율,
 *             pool=[적, 처음 나오는 웨이브, 가중치], themes=웨이브별 성격, scale=전체 보정)
 *   themes  : m 섞임 / r 빠른 적 / t 튼튼한 적 / s 떼 / a 하늘의 적 / F 총공격 / B 적장 / H 버티는 판의 마지막(waves.js 가 스스로 고른다)
 *   boss    : 마지막 웨이브에 나오는 적장
 *   bossMin : 조정 도구가 지키는 적장 체력 보정의 아래쪽 한계(없으면 0.3). 그 장의 큰 싸움은 높게 둔다
 *   holdout : 버티는 판 { secs } — 적장(boss)은 막을 수도 쓰러뜨릴 수도 없다. 적장이 나타난 뒤 secs 초를 버티면 이긴다(12번 공산).
 *             적장이 그 시간 안에 길 끝에 닿지 못하도록 길을 길게, 적장을 느리게 둔다(tools/sim.js --check 가 본다).
 *   parley  : 창을 내려놓으러 오는 장수들 { wave 오는 웨이브, type, names 이름들, stop 멈춰 서는 자리(길의 몫), who 그들이 알아보는 사람, at 그 사람이 서는 곳, daze 그것을 본 적들이 멈추는 초 }
 *             24번 일리천에만 있다. 『고려사』에 이름이 남은 네 장수가 견훤을 보고 항복한 일을 옮긴 것이라, 어느 무사를 데리고 나가도 벌어진다.
 *   싸움터와 해, 사람은 SEASON2-PLAN.md 와 SEASON2-NOTES.md 「역사 대조」에 있는 것만 쓴다. 이야기 글은 data-story.js.
 */
(function () {
  const PK = (window.PK = window.PK || {});

  /* 땅 빛깔. special 은 그 땅에만 놓이는 꾸밈(render.js drawDeco), water 는 물길의 빛깔이다. */
  const THEMES = (PK.THEMES = {
    // 고갯길 — 바위와 소나무
    pass: { bg: ['#30353a', '#262a2f'], blob: ['#3a4046', '#2c3136'], road: '#8c7f69', edge: '#5b5145', inner: 'rgba(172,156,130,.45)', speck: ['rgba(96,88,74,.7)', 'rgba(190,178,156,.5)'], deco: ['#33503c', '#3e6247', '#567a5b'], rock: '#727880', special: 'peak' },
    // 들길 — 송악과 벌판
    field: { bg: ['#26332a', '#1d281f'], blob: ['#2b3a2e', '#30432f'], road: '#6b533b', edge: '#4b3a2a', inner: 'rgba(124,99,68,.55)', speck: ['rgba(90,72,50,.7)', 'rgba(150,122,86,.5)'], deco: ['#2f4a34', '#365739', '#3f6645'], rock: '#555d68', special: 'reed' },
    // 바닷가 — 모랫길과 갯벌
    shore: { bg: ['#23393a', '#1b2e30'], blob: ['#2b4546', '#22393b'], road: '#b09a6c', edge: '#7a6a48', inner: 'rgba(206,188,146,.45)', speck: ['rgba(128,112,78,.7)', 'rgba(226,212,172,.5)'], deco: ['#3a6a4e', '#4a7d5a', '#8fb37a'], rock: '#62737b', special: 'boat',
      water: '#2a6c92', waterEdge: '#1d4c69', waterLight: 'rgba(170,220,240,.55)' },
    // 궁궐 — 황토 마당과 붉은 기둥
    court: { bg: ['#3b2f27', '#2e241e'], blob: ['#463830', '#3a2c25'], road: '#a8936c', edge: '#6e5d42', inner: 'rgba(196,176,134,.45)', speck: ['rgba(120,100,70,.7)', 'rgba(214,196,150,.5)'], deco: ['#7b3a2d', '#93463a', '#c9a24a'], rock: '#6a5a50', special: 'pillar' },
    // 가을 산길 — 붉은 흙과 소나무 (2장: 조물성 · 연산진 · 대야성 · 공산)
    hill: { bg: ['#3a2e2a', '#2c2320'], blob: ['#46372f', '#3a2d27'], road: '#9c7a58', edge: '#644b36', inner: 'rgba(184,150,112,.45)', speck: ['rgba(112,86,60,.7)', 'rgba(206,176,138,.5)'], deco: ['#5a4a2c', '#7a5a2e', '#a8702e'], rock: '#6f6a66', special: 'pine' },
    // 눈 덮인 겨울 들 (3장: 고창 — 섣달에 에워싸였고 정월에 싸웠다)
    winter: { bg: ['#45515d', '#37424d'], blob: ['#a9b9c6', '#596775'], road: '#8b7f6c', edge: '#554d41', inner: 'rgba(188,178,160,.42)', speck: ['rgba(104,94,78,.7)', 'rgba(228,234,240,.6)'], deco: ['#2f4a3e', '#3f5f4e', '#dfe8ee'], rock: '#7d8a96', special: 'snowpine' },
    // 누렇게 익은 가을 들 (3장: 운주 — 구월의 싸움)
    harvest: { bg: ['#3d3722', '#2f2a1a'], blob: ['#4f4729', '#453d24'], road: '#94795a', edge: '#5f4b33', inner: 'rgba(182,154,112,.45)', speck: ['rgba(108,88,58,.7)', 'rgba(212,186,138,.5)'], deco: ['#6a6430', '#857b38', '#cfae4c'], rock: '#74706a', special: 'reed' },
    // 가을 강가 — 누런 갈대밭과 흐린 강물 (4장: 일리천 — 구월의 싸움)
    river: { bg: ['#34392c', '#272c22'], blob: ['#444a35', '#3a402f'], road: '#9a835f', edge: '#625138', inner: 'rgba(190,166,122,.45)', speck: ['rgba(112,94,64,.7)', 'rgba(216,196,150,.5)'], deco: ['#5c6236', '#7a7a3c', '#c2a850'], rock: '#7a7c78', special: 'reed',
      water: '#3f7f94', waterEdge: '#27505f', waterLight: 'rgba(196,228,236,.5)' },
  });

  PK.WORLDS = [
    { id: 1, name: '시작 · 천문령', short: '천문령', foe: '당나라군', theme: 'pass',
      intro: '698년. 고구려가 무너진 지 서른 해가 지났다. 대조영이 사람들을 이끌고 동쪽으로 간다. 당나라 군대가 그 뒤를 쫓는다.' },
    { id: 2, name: '1장 · 궁예', short: '송악', foe: '후백제군', theme: 'field', scene: 'start',
      intro: '이백 해가 흘렀다. 신라가 기울자 견훤과 궁예가 저마다 나라를 세웠다. 송악의 왕건은 궁예의 장수가 되어 바다로 나간다.' },
    { id: 3, name: '2장 · 공산', short: '공산', foe: '견훤의 군대', theme: 'hill', scene: 'ch2start',
      intro: '고려가 서자 견훤이 군사를 몰아 온다. 성을 무너뜨리고, 신라의 도읍 서라벌까지 덮친다. 왕건과 견훤의 긴 싸움이 시작된다.' },
    { id: 4, name: '3장 · 고창', short: '고창', foe: '견훤의 군대', theme: 'winter', scene: 'ch3start',
      intro: '공산에서 진 지 두 해. 견훤이 다시 온다. 이번에는 고창 사람들이 왕건 편에 선다. 고창에서 이기면 물길이 바뀐다.' },
    { id: 5, name: '4장 · 일리천', short: '일리천', foe: '신검의 후백제군', rival: '신검', theme: 'river', scene: 'ch4start',
      intro: '견훤이 맏아들 신검에게 쫓겨나 왕건을 찾아온다. 신라의 임금도 나라를 고려에 넘긴다. 이제 남은 것은 신검의 후백제뿐이다. 마지막 싸움이 다가온다.' },
  ];

  const S = (PK.STAGES = []);
  function add(o) {
    o.id = S.length + 1;
    o.lives = o.lives || 20;
    S.push(o);
  }

  /* ───────────── 시작 ───────────── */
  add({ world: 1, name: '천문령', boss: 'lihaego', hero: 'daejoyeong',
    brief: '698년, 천문령 고개. 대조영이 뒤쫓아 온 당나라 군대를 기다린다. 길 옆에 탑을 세워 막아라.',
    paths: [[[-30, 440], [230, 440], [230, 180], [520, 180], [520, 420], [780, 420], [780, 200], [990, 200]]],
    spots: 7, gold: 260, hpMul: 1.0, goldMul: 1.0,
    waves: { n: 7, b0: 18, g: 1.2, interval: 14, pool: [['tfoot', 1, 3], ['tscout', 3, 2]], themes: 'm m r m m r B' } });

  /* ───────────── 1장 궁예 ───────────── */
  add({ world: 2, name: '송악 길목', kind: 'gil',
    brief: '옛 길목지기가 지키던 바로 그 길이다. 어지러운 틈을 타 도적 떼가 송악으로 몰려온다.',
    paths: [[[-30, 150], [300, 150], [300, 430], [640, 430], [640, 210], [990, 210]]],
    spots: 7, gold: 270, hpMul: 1.0, goldMul: 1.0,
    waves: { n: 8, b0: 22, g: 1.2, interval: 14, pool: [['bandit', 1, 3], ['rbandit', 3, 2]], themes: 'm m r s m r m F' } });
  add({ world: 2, name: '나주 바닷길', theme: 'shore',
    brief: '903년, 왕건이 배를 타고 가서 나주를 얻었다. 후백제 군대가 땅을 되찾으러 몰려온다.',
    paths: [[[430, -30], [430, 150], [160, 150], [160, 440], [700, 440], [700, 250], [990, 250]]],
    spots: 8, gold: 290, hpMul: 1.05, goldMul: 1.0,
    waves: { n: 9, b0: 26, g: 1.19, interval: 14, pool: [['hfoot', 1, 3], ['hscout', 2, 2]], themes: 'm r m s m r m s F' } });
  add({ world: 2, name: '사화진',
    brief: '906년, 사화진. 견훤의 군대가 밀려온다. 길 옆에 호족의 성이 있다. 견훤보다 먼저 한편으로 만들어라.',
    paths: [[[-30, 130], [250, 130], [250, 450], [610, 450], [610, 190], [990, 190]]],
    castles: [{ x: 168, y: 300, path: 0, raids: [5], foe: 'hfoot', spots: [[176, 216], [176, 384]] }],
    spots: 8, gold: 320, hpMul: 1.1, goldMul: 1.0,
    waves: { n: 10, b0: 30, g: 1.18, interval: 14, pool: [['hfoot', 1, 3], ['hscout', 1, 2], ['harmored', 3, 2]], themes: 'm m m r m s m r m F' } });
  add({ world: 2, name: '덕진포', theme: 'shore',
    brief: '909년, 덕진포 앞바다. 견훤의 싸움배가 몰려온다. 배가 나루에 닿으면 수군이 내린다. 닿기 전에 부숴라.',
    paths: [[[-30, 500], [330, 500], [330, 320], [600, 320], [600, 140], [990, 140]], [[-30, 120], [190, 120], [190, 320], [330, 320], [600, 320], [600, 140], [990, 140]]],
    water: { 0: 1 }, fixed: [[100, 448], [200, 552], [270, 448]],
    castles: [{ x: 108, y: 230, path: 1, raids: [4, 8], foe: 'hfoot', spots: [[118, 316], [256, 226]] }],
    spots: 9, gold: 340, hpMul: 1.15, goldMul: 1.0,
    waves: { n: 11, b0: 34, g: 1.17, interval: 14, pool: [['hfoot', 1, 3], ['hscout', 1, 2], ['harmored', 1, 2], ['warship', 2, 3]], themes: 'm m r m s m r m s m F' } });
  add({ world: 2, name: '압해도', boss: 'neungchang', theme: 'shore',
    brief: '바다 도적의 우두머리 능창이 섬에 숨어 있다. 물에 밝아 「수달」이라 불린다. 군사들 사이를 빠져나가니 탑으로 잡아라.',
    paths: [[[-30, 110], [260, 110], [260, 300], [560, 300], [560, 120], [800, 120], [800, 400], [990, 400]], [[-30, 500], [420, 500], [420, 400], [800, 400], [990, 400]]],
    water: { 1: 1 }, fixed: [[90, 448], [210, 552], [330, 448]],
    spots: 10, gold: 380, hpMul: 1.2, goldMul: 1.0,
    waves: { n: 12, b0: 38, g: 1.16, interval: 14, pool: [['pirate', 1, 3], ['pboat', 2, 3], ['hfoot', 1, 1]], themes: 'm m r m s m r m s r m B' } });
  add({ world: 2, name: '철원', boss: 'hwanseongil', theme: 'court',
    brief: '918년, 왕건이 임금이 된 지 나흘째. 환선길이 군사 쉰 명쯤을 데리고 궁궐로 뛰어든다. 두 길이 만나는 곳을 지켜라.',
    paths: [[[-30, 300], [200, 300], [200, 110], [480, 110], [480, 300], [760, 300], [760, 480], [990, 480]], [[480, 630], [480, 300], [760, 300], [760, 480], [990, 480]]],
    spots: 9, gold: 400, hpMul: 1.25, goldMul: 1.0,
    waves: { n: 10, b0: 40, g: 1.15, interval: 15, pool: [['rebel', 1, 3], ['rrider', 2, 2]], themes: 'm m r m s m r m s B' } });

  /* ───────────── 2장 공산 ───────────── */
  add({ world: 3, name: '진례', theme: 'field',
    brief: '920년, 진례. 견훤이 대야성을 무너뜨리고 여기까지 밀려왔다. 방패병은 화살을 거의 막는다. 길 옆의 성을 견훤보다 먼저 한편으로 만들어라.',
    paths: [[[-30, 470], [220, 470], [220, 200], [480, 200], [480, 440], [740, 440], [740, 160], [990, 160]]],
    castles: [{ x: 350, y: 118, path: 0, raids: [4, 8], foe: 'hfoot', spots: [[290, 262], [410, 262]] }],
    spots: 9, gold: 420, hpMul: 1.3, goldMul: 1.0,
    waves: { n: 11, b0: 44, g: 1.155, interval: 15, pool: [['hfoot', 1, 3], ['hscout', 1, 2], ['harmored', 1, 2], ['hpavise', 3, 2]], themes: 'm r m s m t m r s m F' } });
  add({ world: 3, name: '조물성', boss: 'yanggeom',
    brief: '924년, 조물성. 견훤이 아들들을 보내 성을 친다. 적장 양검은 걸어오면서 보졸을 불러 모은다. 북 치는 군사는 다친 적을 낫게 하니 먼저 잡아라.',
    paths: [[[150, -30], [150, 220], [420, 220], [420, 420], [700, 420], [700, 200], [990, 200]], [[-30, 500], [250, 500], [250, 420], [420, 420], [700, 420], [700, 200], [990, 200]]],
    spots: 10, gold: 440, hpMul: 1.35, goldMul: 1.0,
    waves: { n: 12, b0: 48, g: 1.15, interval: 15, pool: [['hfoot', 1, 3], ['harmored', 1, 2], ['hpavise', 1, 2], ['hscout', 2, 2], ['drummer', 3, 1]], themes: 'm m r m s t m r s m t B' } });
  add({ world: 3, name: '연산진', boss: 'gilhwan',
    brief: '925년, 연산진. 유금필이 후백제의 연산진을 친다. 장군 길환이 갑사를 이끌고 맞선다. 으뜸 갑사는 갑옷을 두르고도 빠르다.',
    paths: [[[-30, 120], [200, 120], [200, 400], [430, 400], [430, 150], [660, 150], [660, 470], [990, 470]]],
    castles: [{ x: 315, y: 482, path: 0, raids: [2, 6], foe: 'hfoot', spots: [[262, 338], [368, 338]] }],
    spots: 10, gold: 460, hpMul: 1.4, goldMul: 1.0,
    waves: { n: 12, b0: 52, g: 1.15, interval: 15, pool: [['hfoot', 1, 3], ['harmored', 1, 2], ['hpavise', 1, 2], ['hscout', 1, 2], ['drummer', 2, 1], ['gapsa', 4, 1]], themes: 'm r m t s m t r m s t B' } });
  add({ world: 3, name: '대야성', boss: 'chuheojo',
    brief: '927년, 대야성. 고려군이 성을 친다. 장군 추허조가 망루에서 호령하면 가까운 탑이 잠시 멈춘다. 탑을 한곳에 몰지 말고 넓게 펼쳐라.',
    paths: [[[-30, 300], [150, 300], [150, 110], [810, 110], [810, 490], [330, 490], [330, 300], [620, 300]]],
    spots: 11, gold: 480, hpMul: 1.45, goldMul: 1.0,
    waves: { n: 13, b0: 56, g: 1.145, interval: 15, pool: [['hfoot', 1, 3], ['harmored', 1, 2], ['hpavise', 1, 2], ['drummer', 1, 1], ['gapsa', 2, 2], ['flagman', 3, 1]], themes: 'm m t r m s t m r t s m B' } });
  add({ world: 3, name: '서라벌 가는 길', kind: 'gil', theme: 'field',
    brief: '927년, 견훤이 서라벌을 덮쳤다. 왕건이 구하러 달려간다. 길 옆에 성이 둘 있고, 견훤의 군사는 두 성에 한꺼번에 온다. 무사는 한 번에 한 성에만 갈 수 있다. 활 쏘는 기병은 군사로 막을 수 없다.',
    paths: [[[-30, 120], [300, 120], [300, 300], [620, 300], [620, 470], [990, 470]], [[-30, 500], [300, 500], [300, 300], [620, 300], [620, 470], [990, 470]]],
    castles: [{ x: 218, y: 215, path: 0, raids: [2, 6], foe: 'hfoot', spots: [[372, 210], [140, 186]] },
      { x: 218, y: 405, path: 1, raids: [2, 8], foe: 'hfoot', spots: [[372, 400], [140, 434]] }],
    spots: 9, gold: 500, hpMul: 1.5, goldMul: 1.0,
    waves: { n: 13, b0: 60, g: 1.145, interval: 15, pool: [['hfoot', 1, 3], ['hscout', 1, 2], ['harmored', 1, 2], ['hpavise', 1, 1], ['harcher', 2, 2], ['drummer', 2, 1], ['gapsa', 3, 1], ['flagman', 4, 1]], themes: 'm r m s r t m s r m t s F' } });
  add({ world: 3, name: '공산', boss: 'gyeonhwon', holdout: { secs: 75 },
    brief: '927년, 공산. 견훤의 군대가 왕건을 에워쌌다. 견훤은 막을 수도 쓰러뜨릴 수도 없다. 견훤이 나타나면 75초 동안 길목을 지켜라. 그동안 왕건이 빠져나간다.',
    paths: [[[-30, 480], [190, 480], [190, 170], [430, 170], [430, 430], [670, 430], [670, 140], [990, 140]]],
    spots: 11, gold: 520, hpMul: 1.55, goldMul: 1.0,
    waves: { n: 13, b0: 64, g: 1.145, interval: 15, pool: [['hfoot', 1, 3], ['hscout', 1, 2], ['harmored', 1, 2], ['hpavise', 1, 2], ['drummer', 1, 1], ['gapsa', 2, 2], ['harcher', 2, 1], ['flagman', 3, 1], ['bigsword', 4, 1]], themes: 'm r m t s m t r m t s t H' } });

  /* ───────────── 3장 고창 ───────────── */
  add({ world: 4, name: '가은현', theme: 'hill',
    brief: '929년 10월, 가은현. 견훤이 고을을 에워쌌다. 방패 무리는 깨지면 군사 셋으로 흩어진다. 길 뒤쪽에도 탑을 두어라. 길 옆의 성은 견훤도 노리고 있다.',
    paths: [[[-30, 180], [180, 180], [180, 420], [400, 420], [400, 130], [620, 130], [620, 430], [820, 430], [820, 240], [990, 240]]],
    castles: [{ x: 290, y: 507, path: 0, raids: [3, 7], foe: 'hfoot', spots: [[290, 346], [112, 350]] }],
    spots: 10, gold: 540, hpMul: 1.6, goldMul: 1.0,
    waves: { n: 12, b0: 68, g: 1.145, interval: 15, pool: [['hfoot', 1, 3], ['hscout', 1, 2], ['harmored', 1, 2], ['hpavise', 1, 1], ['hwall', 2, 2], ['drummer', 2, 1], ['gapsa', 3, 1], ['harcher', 3, 1]], themes: 'm m r t s m t r s m t F' } });
  add({ world: 4, name: '에워싸인 고창',
    brief: '929년 12월, 고창. 견훤이 고을을 에워쌌고, 왕건이 구하러 왔다. 적은 세 길로 온다. 고창 사람들은 처음부터 한편이라 성의 군사가 함께 싸운다. 숨어드는 군사는 군사들 사이를 빠져나가니 탑으로 잡아라.',
    paths: [[[-30, 140], [240, 140], [240, 300], [560, 300], [560, 450], [800, 450], [800, 210], [990, 210]],
      [[-30, 480], [240, 480], [240, 300], [560, 300], [560, 450], [800, 450], [800, 210], [990, 210]],
      [[560, -30], [560, 300], [560, 450], [800, 450], [800, 210], [990, 210]]],
    castles: [{ x: 400, y: 212, path: 0, side: 'ally', spots: [[340, 372], [450, 372]] }],
    spots: 10, gold: 560, hpMul: 1.65, goldMul: 1.0,
    waves: { n: 13, b0: 72, g: 1.14, interval: 15, pool: [['hfoot', 1, 3], ['hscout', 1, 2], ['harmored', 1, 2], ['hsneak', 2, 2], ['hwall', 1, 1], ['hpavise', 2, 1], ['drummer', 2, 1], ['gapsa', 3, 1], ['flagman', 4, 1]], themes: 'm m r s t m s r t m s t F' } });
  add({ world: 4, name: '고창', boss: 'gyeonhwon2', bossMin: 0.6,
    brief: '930년 정월, 고창. 유금필이 앞장서고 고창 사람들이 길을 연다. 공산에서는 견훤을 막지 못했다. 이번에는 물리칠 수 있다. 견훤 가까이의 탑은 느려지니 먼 곳에서도 때려라.',
    paths: [[[-30, 430], [170, 430], [170, 150], [440, 150], [440, 325], [300, 325], [300, 500], [700, 500], [700, 250], [990, 250]]],
    castles: [{ x: 560, y: 410, path: 0, side: 'ally', spots: [[372, 412], [305, 248]] }],
    spots: 11, gold: 580, hpMul: 1.7, goldMul: 1.0,
    waves: { n: 13, b0: 76, g: 1.14, interval: 15, pool: [['hfoot', 1, 3], ['harmored', 1, 2], ['hwall', 1, 2], ['hpavise', 1, 1], ['hsneak', 1, 1], ['hscout', 1, 2], ['drummer', 2, 1], ['gapsa', 2, 1], ['harcher', 2, 1], ['bigsword', 5, 1]], themes: 'm t r m s t m r s t m s B' } });
  add({ world: 4, name: '예성강', boss: 'sanggwi', bossMin: 0.7, theme: 'shore',
    brief: '932년, 예성강. 후백제의 장수 상귀가 수군을 이끌고 고려의 앞마당까지 들어왔다. 송악으로 가는 길목을 지켜라. 큰 싸움배에서는 수군 다섯이 내린다. 물 위에 있을 때 부숴라.',
    paths: [[[-30, 330], [330, 330], [330, 150], [600, 150], [600, 330], [840, 330], [840, 480], [990, 480]],
      [[620, 630], [620, 470], [330, 470], [330, 330], [330, 150], [600, 150], [600, 330], [840, 330], [840, 480], [990, 480]]],
    water: { 1: 3 }, fixed: [[475, 408], [475, 532], [262, 410], [690, 540]],
    spots: 11, gold: 600, hpMul: 1.75, goldMul: 1.0,
    waves: { n: 13, b0: 80, g: 1.135, interval: 15, pool: [['hfoot', 1, 2], ['harmored', 1, 2], ['hscout', 1, 1], ['warship', 1, 3], ['bigship', 3, 3], ['hwall', 1, 1], ['drummer', 2, 1], ['gapsa', 3, 1]], themes: 'm m r m s t m r m s t m B' } });
  add({ world: 4, name: '사탄 · 자도', boss: 'singeom', theme: 'field',
    brief: '933년. 유금필이 날랜 군사 여든 명을 이끌고 신라를 도우러 간다. 견훤의 맏아들 신검이 길을 막는다. 길들인 매는 하늘을 날아서 투석기로는 맞힐 수 없다.',
    paths: [[[-30, 430], [200, 430], [200, 200], [470, 200], [470, 450], [710, 450], [710, 130], [990, 130]],
      [[330, -30], [330, 200], [470, 200], [470, 450], [710, 450], [710, 130], [990, 130]]],
    spots: 11, gold: 620, hpMul: 1.8, goldMul: 1.0,
    waves: { n: 13, b0: 84, g: 1.135, interval: 15, pool: [['hfoot', 1, 3], ['hscout', 1, 2], ['harmored', 1, 2], ['hhawk', 2, 2], ['hwall', 1, 1], ['hsneak', 1, 1], ['harcher', 1, 1], ['drummer', 2, 1], ['gapsa', 2, 1], ['flagman', 3, 1]], themes: 'm a r m t a s m r t a m B' } });
  add({ world: 4, name: '운주', boss: 'gyeonhwon2', bossMin: 0.4, theme: 'harvest',
    brief: '934년 9월, 운주. 왕건과 견훤이 다시 맞붙는다. 길 옆에 성이 둘 있다. 견훤을 막으면서 성을 둘 다 한편으로 만들어라. 이 싸움이 끝나면 서른 넘는 성이 고려로 돌아선다.',
    paths: [[[-30, 160], [260, 160], [260, 310], [520, 310], [520, 130], [760, 130], [760, 440], [990, 440]],
      [[-30, 490], [260, 490], [260, 310], [520, 310], [520, 130], [760, 130], [760, 440], [990, 440]]],
    castles: [{ x: 390, y: 220, path: 0, raids: [3, 7], foe: 'hfoot', spots: [[345, 382], [450, 380]] },
      { x: 172, y: 398, path: 1, raids: [2, 8], foe: 'hfoot', spots: [[150, 556], [334, 476]] }],
    spots: 10, gold: 640, hpMul: 1.85, goldMul: 1.0,
    waves: { n: 14, b0: 88, g: 1.13, interval: 15, pool: [['hfoot', 1, 3], ['harmored', 1, 2], ['hscout', 1, 2], ['hpavise', 1, 1], ['hwall', 1, 2], ['hsneak', 1, 1], ['hhawk', 1, 1], ['harcher', 2, 2], ['drummer', 2, 1], ['gapsa', 2, 2], ['flagman', 3, 1], ['bigsword', 5, 1]], themes: 'm r t m s m t r a s t m t B' } });

  /* ───────────── 4장 일리천 ───────────── */
  add({ world: 5, name: '나주', theme: 'shore',
    brief: '935년, 나주. 여섯 해 동안 막혀 있던 나주를 유금필이 되찾았다. 후백제의 배와 군사가 다시 빼앗으러 온다. 충차는 느리지만 아주 튼튼하다. 탑을 모아서 오래 때려라.',
    paths: [[[-30, 480], [220, 480], [220, 300], [400, 300], [540, 300], [540, 480], [790, 480], [790, 220], [990, 220]],
      [[660, -30], [660, 130], [400, 130], [400, 215], [400, 300], [540, 300], [540, 480], [790, 480], [790, 220], [990, 220]]],
    water: { 1: 3 }, fixed: [[530, 70], [530, 194], [330, 186], [724, 70]],
    spots: 11, gold: 660, hpMul: 1.9, goldMul: 1.0,
    waves: { n: 13, b0: 92, g: 1.13, interval: 15, pool: [['hfoot', 1, 3], ['harmored', 1, 2], ['hscout', 1, 1], ['warship', 1, 3], ['bigship', 2, 2], ['hram', 3, 2], ['hwall', 1, 1], ['drummer', 2, 1], ['gapsa', 2, 1]], themes: 'm m t m s m t r m s t m F' } });
  add({ world: 5, name: '천안', kind: 'gil', theme: 'field',
    brief: '936년, 천안. 태자 무와 박술희가 먼저 와서 군사를 모은다. 후백제군이 모이기 전에 흩어 놓으려고 온다. 견훤을 데리고 나가면, 견훤을 알아본 후백제 병사가 창을 내려놓는다.',
    paths: [[[480, -30], [480, 110], [160, 110], [160, 460], [470, 460], [470, 285], [750, 285], [750, 460], [990, 460]]],
    spots: 11, gold: 680, hpMul: 1.95, goldMul: 1.0,
    waves: { n: 13, b0: 96, g: 1.13, interval: 15, pool: [['hfoot', 1, 3], ['harmored', 1, 2], ['hscout', 1, 2], ['hpavise', 1, 1], ['hwall', 1, 2], ['hsneak', 1, 1], ['harcher', 2, 2], ['hram', 2, 1], ['gapsa', 2, 2], ['bigsword', 4, 1]], themes: 'm r m t s m r t m s r t F' } });
  add({ world: 5, name: '일선 가는 길', kind: 'gil', theme: 'hill',
    brief: '936년 9월, 고려의 군사가 일선으로 나아간다. 길 옆에 성이 둘 있다. 신검의 군사가 두 성에 한꺼번에 온다. 어느 성에 무사를 보내고 어느 성에 예물을 보낼지 정하라.',
    paths: [[[-30, 500], [150, 500], [150, 310], [480, 310], [480, 480], [720, 480], [720, 240], [990, 240]],
      [[120, -30], [120, 130], [620, 130], [620, 310], [480, 310], [480, 480], [720, 480], [720, 240], [990, 240]]],
    castles: [{ x: 290, y: 395, path: 0, raids: [2, 5], foe: 'gapsa', spots: [[215, 385], [400, 390]] },
      { x: 470, y: 215, path: 1, raids: [2, 6], foe: 'gapsa', spots: [[393, 200], [548, 218]] }],
    spots: 9, gold: 850, hpMul: 2.0, goldMul: 1.0,
    waves: { n: 13, b0: 100, g: 1.13, interval: 15, pool: [['hfoot', 1, 3], ['harmored', 1, 2], ['hscout', 1, 2], ['hpavise', 1, 1], ['hwall', 1, 1], ['hhawk', 2, 2], ['harcher', 1, 1], ['drummer', 1, 1], ['gapsa', 2, 2], ['flagman', 3, 1], ['hram', 3, 1]], themes: 'm m r t s a m t r m a t F' } });
  add({ world: 5, name: '일리천 나루', kind: 'gil',
    brief: '936년 9월, 일리천. 강을 사이에 두고 두 군대가 마주 섰다. 후백제군이 배를 타고 건너오고, 뭍으로도 돌아온다. 배는 물 위에 있을 때 부숴라.',
    paths: [[[190, -30], [190, 130], [460, 130], [460, 330], [460, 420], [700, 420], [700, 170], [990, 170]],
      [[-30, 490], [300, 490], [300, 330], [460, 330], [460, 420], [700, 420], [700, 170], [990, 170]]],
    water: { 1: 2 }, fixed: [[120, 430], [236, 412], [120, 552], [370, 452]],
    spots: 12, gold: 720, hpMul: 2.05, goldMul: 1.0,
    waves: { n: 14, b0: 104, g: 1.125, interval: 15, pool: [['hfoot', 1, 2], ['harmored', 1, 2], ['hscout', 1, 1], ['warship', 1, 2], ['bigship', 1, 3], ['hwall', 1, 2], ['hsneak', 1, 1], ['harcher', 2, 1], ['drummer', 2, 1], ['gapsa', 1, 2], ['bigsword', 3, 1]], themes: 'm m r t m s m t r m s t m F' } });
  add({ world: 5, name: '일리천 앞 들판', kind: 'gil', theme: 'harvest',
    brief: '936년 9월, 일리천 앞 들판. 후백제가 남은 힘을 모두 쏟는다. 성 오르는 수레는 화살도 법술도 잘 듣지 않는다. 길 앞쪽부터 탑을 늘어세우고, 불화살 비를 아끼지 마라.',
    paths: [[[-30, 130], [260, 130], [260, 300], [540, 300], [540, 140], [790, 140], [790, 330], [990, 330]],
      [[630, 630], [630, 470], [130, 470], [130, 300], [260, 300], [540, 300], [540, 140], [790, 140], [790, 330], [990, 330]]],
    spots: 12, gold: 900, hpMul: 2.1, goldMul: 1.0,
    waves: { n: 14, b0: 108, g: 1.125, interval: 15, pool: [['hfoot', 1, 3], ['harmored', 1, 2], ['hscout', 1, 1], ['hpavise', 1, 2], ['hwall', 1, 2], ['hhawk', 1, 1], ['harcher', 1, 1], ['drummer', 1, 1], ['gapsa', 1, 2], ['hram', 2, 2], ['flagman', 2, 1], ['hsiege', 5, 1], ['bigsword', 3, 1]], themes: 'm t m s t m r t m s m t t F' } });
  add({ world: 5, name: '일리천', boss: 'singeom', bossMin: 0.9,
    parley: { wave: 5, type: 'hgeneral', names: ['효봉', '덕술', '애술', '명길'], stop: 0.3, who: 'gyeonhwon', at: [880, 400], daze: 4 },
    brief: '936년 9월, 일리천. 견훤이 왕건과 나란히 앞에 섰다. 자기가 세운 나라와 마주한다. 적장은 맏아들 신검이다. 둘레의 군사를 낫게 하고, 힘이 빠지면 거세게 몰아친다. 여기서 이기면 갈라진 땅이 다시 하나가 된다.',
    paths: [[[-30, 480], [230, 480], [230, 150], [410, 150], [410, 390], [570, 390], [570, 150], [740, 150], [740, 470], [990, 470]],
      [[410, -30], [410, 150], [410, 390], [570, 390], [570, 150], [740, 150], [740, 470], [990, 470]]],
    spots: 12, gold: 760, hpMul: 2.15, goldMul: 1.0,
    waves: { n: 15, b0: 112, g: 1.12, interval: 15, pool: [['hfoot', 1, 3], ['harmored', 1, 2], ['hscout', 1, 2], ['hpavise', 1, 2], ['hwall', 1, 2], ['hsneak', 1, 1], ['hhawk', 1, 1], ['harcher', 1, 1], ['drummer', 1, 1], ['gapsa', 1, 2], ['flagman', 2, 1], ['bigsword', 3, 2]], themes: 'm t r m s t m a r t m s t m B' } });

  PK.stageById = (id) => S[id - 1];
  PK.stageBosses = (stage) => (stage.boss ? [].concat(stage.boss) : []);
  PK.worldOf = (stage) => PK.WORLDS[stage.world - 1];
  // 호족의 성을 노리는 쪽의 우두머리 이름: 견훤, 4장에서는 신검(견훤은 한편이 되었다)
  PK.rivalOf = (stage) => PK.worldOf(stage).rival || '견훤';
  PK.stageTheme = (stage) => THEMES[stage.theme || PK.worldOf(stage).theme];
  // 화면에 쓰는 판의 이름: 첫 판 / 1번 / 2번 …
  PK.stageLabel = (id) => (id === 1 ? '첫 판' : id - 1 + '번');
  PK.stageTitle = (stage) => PK.stageLabel(stage.id) + ' · ' + stage.name;
  // 그 길에서 물길이 끝나는 거리(나루). 물길이 없으면 0
  PK.waterEnd = function (stage, pi) {
    const k = stage.water && stage.water[pi];
    if (!k) return 0;
    const pts = stage.paths[pi];
    let d = 0;
    for (let i = 0; i < k; i++) d += PK.dist(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]);
    return d;
  };

  /* ── 건설지 자동 배치: 길을 고르게 덮도록 안쪽 굽이부터 고른다 ──
   *   호족의 성과 그 성이 내어 주는 건설지(castle: 성 번호) 둘레는 비워 둔다. 성의 건설지는 목록 끝에 붙는다. */
  PK.stageSpots = function (stage) {
    if (stage._spots) return stage._spots;
    if (stage.spotList) return (stage._spots = stage.spotList.map((p) => ({ x: p[0], y: p[1] })));
    const castles = stage.castles || [], extra = [];
    castles.forEach((c, ci) => (c.spots || []).forEach((p) => extra.push({ x: p[0], y: p[1], castle: ci })));
    const dist = PK.dist;
    const paths = stage.paths.map((p, i) => new PK.Path(p, i));
    const samples = [];
    for (const p of paths) {
      for (let d = 0; d <= p.total; d += 12) {
        const q = p.pos(d);
        if (q.x < 0 || q.x > PK.W || q.y < 0 || q.y > PK.H) continue;
        if (samples.some((s) => dist(s.x, s.y, q.x, q.y) < 6)) continue;
        samples.push({ x: q.x, y: q.y, cover: 0 });
      }
    }
    const cands = [];
    for (const p of paths) {
      for (let d = 30; d < p.total - 10; d += 16) {
        const a = p.pos(d), b = p.pos(d + 2);
        const tx = b.x - a.x, ty = b.y - a.y, L = Math.hypot(tx, ty) || 1;
        const nx = -ty / L, ny = tx / L;
        for (const side of [1, -1]) {
          for (const off of [52, 66]) {
            const x = Math.round(a.x + nx * side * off), y = Math.round(a.y + ny * side * off);
            if (x < 44 || x > PK.W - 44 || y < 52 || y > PK.H - 44) continue;
            let md = 1e9;
            for (const q of paths) md = Math.min(md, q.nearest(x, y).dist);
            if (md < 47) continue;
            if (castles.some((c) => dist(c.x, c.y, x, y) < 78) || extra.some((e) => dist(e.x, e.y, x, y) < 86)) continue;
            cands.push({ x, y });
          }
        }
      }
    }
    const R = 135, chosen = [];
    for (const p of stage.fixed || []) {
      chosen.push({ x: p[0], y: p[1] });
      for (const s of samples) if (dist(p[0], p[1], s.x, s.y) <= R) s.cover++;
    }
    while (chosen.length < stage.spots) {
      let best = null, bs = 0;
      for (const c of cands) {
        if (chosen.some((s) => dist(s.x, s.y, c.x, c.y) < 86)) continue;
        let sc = 0;
        for (const s of samples) if (dist(c.x, c.y, s.x, s.y) <= R) sc += 1 / (1 + s.cover * 1.5);
        if (sc > bs) { bs = sc; best = c; }
      }
      if (!best) break;
      chosen.push(best);
      for (const s of samples) if (dist(best.x, best.y, s.x, s.y) <= R) s.cover++;
    }
    stage._spots = chosen.concat(extra);
    return stage._spots;
  };
})();
