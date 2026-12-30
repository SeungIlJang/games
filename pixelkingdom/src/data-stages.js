/*
 * data-stages.js — 4개 장 × 6스테이지 = 24스테이지
 *   paths : 꺾은선 경로들(여러 개면 입구/출구가 여럿)
 *   spots : 건설지 개수(위치는 경로를 보고 자동 배치 — stageSpots)
 *   waves : 웨이브 생성 재료 (n=웨이브 수, b0=첫 웨이브 위협 예산, g=웨이브당 증가율,
 *           pool=[적, 등장 웨이브, 가중치], themes=웨이브별 성격, scale=전체 난이도 보정)
 *   themes: m 혼합 / r 돌격(빠른 적) / t 중장(튼튼한 적) / a 공중 / s 떼 / F 총공격 / B 보스
 *   boss  : 마지막 웨이브에 나오는 적장(둘이면 배열)
 *   이야기 순서: 1장 백제(642~663) → 2장 고구려(~668) → 3·4장 당나라(670~676). 장 사이의 이야기 글은 data-story.js 에 있다.
 *   싸움터 이름과 큰 흐름만 역사에서 빌렸고, 적장으로 서는 무사들은 시대를 가리지 않고 모았다.
 */
(function () {
  const PK = (window.PK = window.PK || {});

  PK.WORLDS = [
    { id: 1, name: '1장 · 백제', short: '황산벌', foe: '백제군', intro: '백제는 대야성을 빼앗고 신라를 몰아붙였다. 신라는 당나라와 손잡고 먼저 백제를 치기로 한다.',
      theme: { bg: ['#26332a', '#1d281f'], blob: ['#2b3a2e', '#30432f'], road: '#6b533b', edge: '#4b3a2a', inner: 'rgba(124,99,68,.55)', speck: ['rgba(90,72,50,.7)', 'rgba(150,122,86,.5)'], deco: ['#2f4a34', '#365739', '#3f6645'], rock: '#555d68' } },
    { id: 2, name: '2장 · 고구려', short: '평양 길', foe: '고구려군', intro: '백제가 무너졌다. 다음은 당나라의 대군도 여러 번 물리친 강한 나라, 고구려다.',
      theme: { bg: ['#4d4028', '#3d321f'], blob: ['#57482d', '#463a24'], road: '#a08658', edge: '#6d5a3a', inner: 'rgba(176,150,104,.5)', speck: ['rgba(120,98,62,.7)', 'rgba(196,170,120,.5)'], deco: ['#5d6b34', '#6b7a3a', '#7d8d45'], rock: '#8a7755' } },
    { id: 3, name: '3장 · 당나라 — 매소성', short: '눈벌판', foe: '당나라군', intro: '삼국은 하나가 되었다. 그런데 함께 싸운 당나라가 돌아가지 않고 이 땅을 모두 차지하려 한다. 이십만 대군이 매소성에 진을 쳤다.',
      theme: { bg: ['#2f3d4c', '#25313e'], blob: ['#384a5c', '#2b3948'], road: '#8796a6', edge: '#5c6875', inner: 'rgba(170,186,200,.45)', speck: ['rgba(100,114,128,.7)', 'rgba(210,222,232,.5)'], deco: ['#5a7a8c', '#6f93a6', '#cfe3ee'], rock: '#6d7c8a' } },
    { id: 4, name: '4장 · 당나라 — 기벌포', short: '기벌포', foe: '당나라군', intro: '마지막 싸움터는 금강 어귀의 기벌포. 설인귀의 군대가 밤바다를 건너 밀려든다.',
      theme: { bg: ['#2b2326', '#1f191b'], blob: ['#35292c', '#3a2420'], road: '#665656', edge: '#3d3232', inner: 'rgba(128,104,100,.45)', speck: ['rgba(70,56,56,.7)', 'rgba(214,110,60,.45)'], deco: ['#4a3a3c', '#5a4446', '#d9622b'], rock: '#4b4245' } },
  ];

  const S = (PK.STAGES = []);
  function add(o) {
    o.id = S.length + 1;
    o.lives = o.lives || 20;
    S.push(o);
  }

  /* ───────────── 1장 백제 (들판) ───────────── */
  add({ world: 1, name: '대야성 길목', brief: '대야성을 빼앗은 백제군이 또 국경을 넘었다. 길목에 탑을 세워 막아라.',
    paths: [[[-30, 170], [330, 170], [330, 420], [660, 420], [660, 200], [990, 200]]],
    spots: 7, gold: 260, hpMul: 1.0, goldMul: 1.0,
    waves: { n: 8, b0: 20, g: 1.2, interval: 14, pool: [['footman', 1, 3], ['scout', 4, 2]], themes: 'm m m r m m r F' } });
  add({ world: 1, name: '국경 마을 길', brief: '마을로 이어지는 길이다. 쇠 갑옷을 입은 갑사에게는 법술이 잘 듣는다.',
    paths: [[[-30, 320], [170, 320], [170, 130], [470, 130], [470, 470], [770, 470], [770, 290], [990, 290]]],
    spots: 8, gold: 280, hpMul: 1.0, goldMul: 1.0,
    waves: { n: 9, b0: 24, g: 1.19, interval: 14, pool: [['footman', 1, 3], ['scout', 1, 2], ['armored', 4, 2]], themes: 'm r m m m r m m F' } });
  add({ world: 1, name: '탄현 고개', brief: '660년, 신라군이 백제로 향한다. 탄현을 넘는 길목을 지켜라. 하늘을 나는 정찰 매를 조심하라.',
    paths: [[[210, -30], [210, 210], [520, 210], [520, 90], [790, 90], [790, 410], [400, 410], [400, 630]]],
    spots: 8, gold: 300, hpMul: 1.05, goldMul: 1.0,
    waves: { n: 10, b0: 28, g: 1.18, interval: 14, pool: [['footman', 1, 3], ['scout', 1, 2], ['armored', 2, 2], ['hawk', 5, 2]], themes: 'm m r m a m r a m F' } });
  add({ world: 1, name: '황산벌', boss: 'gyebaek', brief: '계백의 오천 결사대가 황산벌을 막아섰다. 두 길로 몰려오니 길이 만나는 곳을 노려라.',
    paths: [[[-30, 110], [340, 110], [340, 300], [690, 300], [690, 490], [990, 490]], [[-30, 490], [340, 490], [340, 300], [690, 300], [690, 490], [990, 490]]],
    spots: 9, gold: 330, hpMul: 1.1, goldMul: 1.0,
    waves: { n: 10, b0: 32, g: 1.18, interval: 14, pool: [['footman', 1, 3], ['scout', 1, 2], ['armored', 1, 2], ['hawk', 3, 2]], themes: 'm m a r m s a m r F' } });
  add({ world: 1, name: '사비성', boss: 'uija', brief: '소정방의 당군과 함께 사비성을 에워쌌다. 의자왕이 충차를 앞세워 밀고 나온다. 굽이 사이에 세운 탑은 두 번 쏠 수 있다.',
    paths: [[[-30, 90], [830, 90], [830, 250], [130, 250], [130, 410], [830, 410], [830, 550], [990, 550]]],
    spots: 10, gold: 340, hpMul: 1.15, goldMul: 1.0,
    waves: { n: 11, b0: 36, g: 1.17, interval: 14, pool: [['footman', 1, 2], ['scout', 1, 2], ['armored', 1, 3], ['hawk', 2, 2], ['ram', 6, 1]], themes: 'm r m a m t s r a t F' } });
  add({ world: 1, name: '백강', boss: 'geunchogo', brief: '663년, 백제를 되살리려는 군대와 왜의 지원군이 백강에 모였다. 그 앞에 전성기의 정복 군주 근초고왕이 섰다. 계백과 의자왕도 오늘만은 백제 편에 선다.',
    paths: [[[-30, 300], [240, 300], [240, 120], [560, 120], [560, 480], [820, 480], [820, 300], [990, 300]]],
    spots: 10, gold: 380, hpMul: 1.2, goldMul: 1.0,
    waves: { n: 12, b0: 40, g: 1.16, interval: 14, pool: [['footman', 1, 2], ['scout', 1, 2], ['armored', 1, 3], ['hawk', 2, 2], ['ram', 4, 1]], themes: 'm r m t a m s r t a m B' } });

  /* ───────────── 2장 고구려 (황토 벌판) ───────────── */
  add({ world: 2, name: '아단성', boss: 'ondal', brief: '백제가 무너지자 고구려가 한강을 넘본다. 온달이 아단성으로 내려오고, 돌격병 떼가 갈대 사이에서 쏟아져 나온다.',
    paths: [[[480, -30], [480, 140], [150, 140], [150, 440], [810, 440], [810, 230], [990, 230]]],
    spots: 9, gold: 400, hpMul: 1.25, goldMul: 1.0,
    waves: { n: 11, b0: 48, g: 1.15, interval: 15, pool: [['gscout', 1, 2], ['garmored', 1, 2], ['hawk', 2, 2], ['raider', 1, 3], ['mohe', 5, 1]], themes: 's m r m t a m s t r F' } });
  add({ world: 2, name: '안시성', boss: 'manchun', brief: '길이 성을 감아 돈다. 성주 양만춘이 버티고, 개마무사는 법술이 아니면 뚫기 어렵다.',
    paths: [[[-30, 90], [860, 90], [860, 510], [140, 510], [140, 280], [640, 280]]],
    spots: 10, gold: 420, hpMul: 1.3, goldMul: 1.0,
    waves: { n: 12, b0: 52, g: 1.15, interval: 15, pool: [['garmored', 1, 2], ['hawk', 1, 2], ['raider', 1, 3], ['mohe', 2, 2], ['gaema', 4, 2]], themes: 'm s m m a t m r s t m F' } });
  add({ world: 2, name: '살수', boss: 'eulji', brief: '두 물길이 하나로 합쳐지는 살수. 을지문덕의 계책이 기다린다. 도사가 적을 치유하니 먼저 쓰러뜨려라.',
    paths: [[[-30, 110], [300, 110], [300, 300], [560, 300], [560, 130], [800, 130], [800, 470], [990, 470]], [[-30, 490], [300, 490], [300, 300], [560, 300], [560, 130], [800, 130], [800, 470], [990, 470]]],
    spots: 10, gold: 440, hpMul: 1.35, goldMul: 1.0,
    waves: { n: 12, b0: 56, g: 1.15, interval: 15, pool: [['raider', 1, 3], ['gscout', 1, 2], ['mohe', 1, 2], ['gaema', 2, 2], ['hawk', 2, 2], ['taoist', 5, 1]], themes: 'm r m s m t a m r t m F' } });
  add({ world: 2, name: '사수 벌판', boss: 'gaesomun', brief: '길이 둘로 갈라졌다 다시 만난다. 대막리지 연개소문이 몸소 나섰고, 사냥 수리 떼가 하늘을 덮는다.',
    paths: [[[-30, 300], [220, 300], [220, 110], [700, 110], [700, 300], [990, 300]], [[-30, 300], [220, 300], [220, 490], [700, 490], [700, 300], [990, 300]]],
    spots: 10, gold: 460, hpMul: 1.4, goldMul: 1.0,
    waves: { n: 13, b0: 60, g: 1.145, interval: 15, pool: [['raider', 1, 3], ['mohe', 1, 2], ['gaema', 1, 2], ['taoist', 3, 1], ['garmored', 1, 2], ['eagle', 4, 2]], themes: 'm s m a m t r a m s t m F' } });
  add({ world: 2, name: '국내성 옛터', boss: ['jangsu', 'gwanggaeto'], brief: '옛 도읍의 두 입구에서 적이 몰려온다. 광개토대왕과 장수왕, 두 임금이 함께 막아선다.',
    paths: [[[120, -30], [120, 200], [420, 200], [420, 80], [700, 80], [700, 330], [990, 330]], [[-30, 400], [200, 400], [200, 520], [560, 520], [560, 330], [700, 330], [990, 330]]],
    spots: 11, gold: 480, hpMul: 1.45, goldMul: 1.0,
    waves: { n: 13, b0: 64, g: 1.145, interval: 15, pool: [['raider', 1, 3], ['mohe', 1, 2], ['gaema', 1, 2], ['taoist', 2, 1], ['eagle', 2, 2], ['ram', 6, 1]], themes: 'm r a m t s m a t r m s F' } });
  add({ world: 2, name: '평양성', boss: 'jumong', brief: '668년, 마지막 성 평양. 고구려의 시조 주몽이 지킨다. 고구려의 옛 영웅들도 오늘만은 성 편에 선다. 화살 세례로 가까운 탑을 멈추게 하니 탑을 넓게 펼쳐라.',
    paths: [[[-30, 100], [720, 100], [720, 270], [180, 270], [180, 450], [840, 450], [840, 630]]],
    spots: 11, gold: 520, hpMul: 1.5, goldMul: 1.0,
    waves: { n: 14, b0: 68, g: 1.14, interval: 15, pool: [['raider', 1, 3], ['mohe', 1, 2], ['gaema', 1, 2], ['taoist', 2, 1], ['eagle', 2, 2], ['ram', 5, 1]], themes: 'm s m a t m r s a t m t s B' } });

  /* ───────────── 3장 당나라 · 매소성 (눈벌판) ───────────── */
  add({ world: 3, name: '눈 덮인 고개', brief: '삼국이 하나가 된 기쁨도 잠시, 당나라가 군사를 돌려 쳐들어온다. 부적병에게는 법술이 통하지 않으니 화살과 돌로.',
    paths: [[[990, 120], [640, 120], [640, 330], [300, 330], [300, 140], [120, 140], [120, 480], [-30, 480]]],
    spots: 10, gold: 540, hpMul: 1.55, goldMul: 1.0,
    waves: { n: 13, b0: 80, g: 1.14, interval: 16, pool: [['tscout', 1, 2], ['tarmored', 1, 2], ['pavise', 1, 2], ['firebird', 1, 2], ['charm', 3, 3], ['modao', 8, 1]], themes: 'm a m r m s a m t r m t F' } });
  add({ world: 3, name: '눈보라 계곡', brief: '계곡 옆길에서도 적이 합류한다. 거북 방진은 깨지면 병사 셋으로 흩어진다.',
    paths: [[[-30, 120], [300, 120], [300, 480], [660, 480], [660, 300], [990, 300]], [[130, 630], [130, 300], [300, 300], [300, 480], [660, 480], [660, 300], [990, 300]]],
    spots: 10, gold: 560, hpMul: 1.6, goldMul: 1.0,
    waves: { n: 14, b0: 86, g: 1.14, interval: 16, pool: [['charm', 1, 3], ['firebird', 1, 2], ['pavise', 1, 2], ['mohe', 1, 1], ['testudo', 3, 2], ['modao', 7, 1]], themes: 'm m r a m t s m a t r m s F' } });
  add({ world: 3, name: '얼어붙은 논둑길', brief: '논둑 사이로 길이 지그재그로 나 있다. 자객은 병사 사이를 빠져나간다.',
    paths: [[[100, -30], [100, 500], [280, 500], [280, 100], [460, 100], [460, 500], [640, 500], [640, 100], [820, 100], [820, 630]]],
    spots: 11, gold: 580, hpMul: 1.7, goldMul: 1.0,
    waves: { n: 14, b0: 92, g: 1.14, interval: 16, pool: [['charm', 1, 3], ['firebird', 1, 2], ['testudo', 1, 2], ['taoist', 2, 1], ['assassin', 4, 2], ['modao', 6, 1]], themes: 'm a m m s t r a m t m r s F' } });
  add({ world: 3, name: '칠중성', boss: 'liurengui', brief: '675년, 당의 노장 유인궤가 칠중성으로 밀려온다. 길이 갈라져 출구가 둘이니 양쪽을 모두 지켜야 한다.',
    paths: [[[-30, 300], [260, 300], [260, 120], [560, 120], [560, 250], [800, 250], [800, 90], [990, 90]], [[-30, 300], [260, 300], [260, 480], [560, 480], [560, 350], [800, 350], [800, 510], [990, 510]]],
    spots: 11, gold: 600, hpMul: 1.8, goldMul: 1.0,
    waves: { n: 15, b0: 98, g: 1.135, interval: 16, pool: [['charm', 1, 3], ['firebird', 1, 2], ['testudo', 1, 2], ['assassin', 1, 2], ['pavise', 1, 2], ['modao', 5, 1], ['taoist', 4, 1]], themes: 'm r m a s t m a r t m s a t F' } });
  add({ world: 3, name: '매소성 앞 들판', brief: '길고 복잡한 길. 당군의 온갖 부대가 뒤섞여 나온다.',
    paths: [[[-30, 500], [240, 500], [240, 300], [100, 300], [100, 100], [460, 100], [460, 330], [700, 330], [700, 100], [880, 100], [880, 520], [600, 520], [600, 630]]],
    spots: 12, gold: 620, hpMul: 1.9, goldMul: 1.0,
    waves: { n: 15, b0: 104, g: 1.135, interval: 16, pool: [['charm', 1, 3], ['firebird', 1, 2], ['testudo', 1, 2], ['assassin', 1, 2], ['pavise', 1, 1], ['modao', 4, 1], ['taoist', 3, 1], ['eagle', 2, 1]], themes: 'm a s m t r m a t s m r t a F' } });
  add({ world: 3, name: '매소성', boss: 'lijinxing', brief: '이근행이 거느린 대군의 위세는 가까운 탑을 느리게 만든다. 멀리서 쏘는 탑이 필요하다.',
    paths: [[[-30, 90], [400, 90], [400, 250], [140, 250], [140, 470], [560, 470], [560, 180], [820, 180], [820, 630]]],
    spots: 11, gold: 660, hpMul: 2.0, goldMul: 1.0,
    waves: { n: 16, b0: 110, g: 1.13, interval: 16, pool: [['charm', 1, 3], ['firebird', 1, 2], ['testudo', 1, 2], ['assassin', 1, 2], ['pavise', 1, 1], ['modao', 3, 1], ['taoist', 3, 1]], themes: 'm r m a t s m a r t m s t a m B' } });

  /* ───────────── 4장 당나라 · 기벌포 (불타는 포구) ───────────── */
  add({ world: 4, name: '불탄 갯벌', brief: '기벌포로 가는 갯벌. 화공병은 쓰러질 때 불이 번지니 병사에게 닿기 전에 잡아라.',
    paths: [[[-30, 120], [220, 120], [220, 330], [420, 330], [420, 120], [620, 120], [620, 480], [990, 480]], [[820, -30], [820, 250], [620, 250], [620, 480], [990, 480]]],
    spots: 10, gold: 680, hpMul: 2.1, goldMul: 1.0,
    waves: { n: 14, b0: 130, g: 1.13, interval: 17, pool: [['firepot', 1, 3], ['pavise', 1, 2], ['charm', 1, 2], ['eagle', 1, 2], ['cataphract', 4, 2], ['modao', 6, 1]], themes: 'm s m r a t m s r t a m t F' } });
  add({ world: 4, name: '불붙은 나루', brief: '불길 사이의 톱니 같은 길. 기수는 깃발을 흔들어 화공병을 계속 불러낸다.',
    paths: [[[-30, 520], [160, 520], [160, 330], [330, 330], [330, 520], [500, 520], [500, 330], [670, 330], [670, 520], [840, 520], [840, 100], [400, 100], [400, -30]]],
    spots: 11, gold: 700, hpMul: 2.2, goldMul: 1.0,
    waves: { n: 15, b0: 140, g: 1.13, interval: 17, pool: [['firepot', 1, 3], ['cataphract', 1, 2], ['assassin', 1, 2], ['testudo', 1, 2], ['bannerman', 4, 1], ['firekite', 6, 2]], themes: 'm r m s t m a r t m a s t m F' } });
  add({ world: 4, name: '포구의 목책', brief: '세 갈래 길이 목책 앞에서 만난다. 공성탑이 처음 모습을 드러낸다.',
    paths: [[[-30, 100], [400, 100], [400, 300], [600, 300], [600, 120], [820, 120], [820, 480], [990, 480]], [[-30, 300], [400, 300], [600, 300], [600, 120], [820, 120], [820, 480], [990, 480]], [[-30, 500], [400, 500], [400, 300], [600, 300], [600, 120], [820, 120], [820, 480], [990, 480]]],
    spots: 11, gold: 720, hpMul: 2.35, goldMul: 1.0,
    waves: { n: 15, b0: 150, g: 1.13, interval: 17, pool: [['firepot', 1, 3], ['cataphract', 1, 2], ['bannerman', 2, 1], ['firekite', 2, 2], ['pavise', 1, 2], ['siegetower', 7, 1]], themes: 'm s r m a t m r s t a m t s F' } });
  add({ world: 4, name: '불 고리', brief: '두 길이 엇갈리고 출구도 둘이다. 한가운데가 승부처다.',
    paths: [[[-30, 120], [300, 120], [300, 260], [660, 340], [660, 480], [990, 480]], [[-30, 480], [300, 480], [300, 340], [660, 260], [660, 120], [990, 120]]],
    spots: 11, gold: 760, hpMul: 2.5, goldMul: 1.0,
    waves: { n: 16, b0: 160, g: 1.125, interval: 17, pool: [['firepot', 1, 3], ['cataphract', 1, 2], ['bannerman', 1, 1], ['firekite', 1, 2], ['assassin', 1, 2], ['charm', 1, 2], ['siegetower', 6, 1]], themes: 'm r m a s t m r a t s m t a m F' } });
  add({ world: 4, name: '기벌포 가는 길', brief: '포구로 감겨 들어가는 긴 길. 마지막 싸움 전의 총력전이다.',
    paths: [[[-30, 540], [880, 540], [880, 80], [120, 80], [120, 400], [700, 400], [700, 220], [300, 220]]],
    spots: 12, gold: 800, hpMul: 2.65, goldMul: 1.0,
    waves: { n: 16, b0: 170, g: 1.125, interval: 17, pool: [['firepot', 1, 3], ['cataphract', 1, 2], ['bannerman', 1, 1], ['firekite', 1, 2], ['assassin', 1, 2], ['testudo', 1, 2], ['siegetower', 5, 1], ['taoist', 3, 1]], themes: 'm s m r t a m s t r a m t s a F' } });
  add({ world: 4, name: '기벌포', boss: ['liurengui', 'lijinxing', 'xuerengui'], brief: '설인귀가 유인궤와 이근행을 데리고 돌아왔다. 마지막 웨이브에는 삼국의 무사가 모두 달려온다. 이 땅의 운명을 건 마지막 방어전.',
    paths: [[[-30, 110], [330, 110], [330, 300], [130, 300], [130, 500], [560, 500], [560, 300], [780, 300], [780, 110], [990, 110]], [[400, 630], [400, 500], [560, 500], [560, 300], [780, 300], [780, 110], [990, 110]]],
    spots: 12, gold: 850, hpMul: 2.8, goldMul: 1.0,
    waves: { n: 18, b0: 180, g: 1.12, interval: 17, pool: [['firepot', 1, 3], ['cataphract', 1, 2], ['bannerman', 1, 1], ['firekite', 1, 2], ['assassin', 1, 2], ['charm', 1, 2], ['pavise', 1, 1], ['siegetower', 4, 1], ['taoist', 3, 1]], themes: 'm r m s t a m r t s a m t r a t m B' } });

  PK.stageById = (id) => S[id - 1];
  PK.stageBosses = (stage) => (stage.boss ? [].concat(stage.boss) : []);
  PK.worldOf = (stage) => PK.WORLDS[stage.world - 1];

  /* ── 건설지 자동 배치: 경로를 고르게 덮도록 안쪽 굽이부터 고른다 ── */
  PK.stageSpots = function (stage) {
    if (stage._spots) return stage._spots;
    if (stage.spotList) return (stage._spots = stage.spotList.map((p) => ({ x: p[0], y: p[1] })));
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
            cands.push({ x, y });
          }
        }
      }
    }
    const R = 135, chosen = [];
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
    stage._spots = chosen;
    return chosen;
  };
})();
