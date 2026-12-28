/*
 * data-enemies.js — 적 편성: 1장 백제군 · 2장 고구려군 · 3·4장 당나라군
 *   (전부 도형. 색이 아니라 "모양 + 특징"으로 구분된다)
 *   신라가 백제 → 고구려 → 당나라 순서로 싸운 흐름에서 소재를 얻어 새로 지은 편성이다. 고증 자료가 아니다.
 *   shape: 기본 실루엣 / feat: 덧붙는 특징(창·투구·방패·깃발 등)
 *   armor = 물리 피해 경감, mr = 법술 피해 경감 (0~1)
 *   fig : 그 적장이 어느 무사인지(PK.HEROES 의 이름표). 모습은 그 무사를 크게 그린 것이고,
 *         feat 에는 능력을 알리는 표시(ring 치유 · smoke 탑 멈춤 · aura 위세)만 적는다.
 *   같은 병과(기병·갑사·큰방패)를 다른 나라가 쓸 때는 twin() 으로 수치를 그대로 물려받는다.
 *   → 웨이브 구성은 수치로만 정해지므로, 이름표를 바꿔도 밸런스가 달라지지 않는다.
 */
(function () {
  const PK = (window.PK = window.PK || {});

  const E = (PK.ENEMIES = {
    /* ── 1장 백제 ── */
    footman: { name: '백제 보졸', world: 1, shape: 'circle', feat: ['hat', 'spear'], color: '#b0508c', r: 9,
      hp: 28, speed: 55, dmg: [2, 4], cd: 1.0, gap: 0.7,
      desc: '창을 든 백제 보병. 약하지만 떼로 몰려온다.', tip: '아무 탑으로나 잡을 수 있다.' },
    scout: { name: '백제 기병', world: 1, shape: 'arrow', feat: ['rider', 'spear'], color: '#a98a6a', rider: '#b0508c', r: 10,
      hp: 34, speed: 112, dmg: [2, 5], cd: 0.8, gap: 0.45,
      desc: '말을 타고 매우 빠르게 달려온다.', tip: '병영의 병사로 길을 막고 궁수로 처리.' },
    armored: { name: '백제 갑사', world: 1, shape: 'square', feat: ['helm', 'spear'], color: '#7d3f6e', r: 11,
      hp: 95, speed: 46, armor: 0.35, dmg: [4, 8], cd: 1.2, gap: 1.0,
      desc: '쇠 갑옷을 입어 화살이 잘 안 통한다.', tip: '법사탑이 효과적이다.' },
    hawk: { name: '정찰 매', world: 1, shape: 'diamond', feat: ['wings'], color: '#9a7b56', r: 9,
      hp: 40, speed: 82, flying: true, gap: 0.6,
      desc: '적군이 날려 보낸 매. 하늘을 날아 병사를 지나친다.', tip: '투석기는 맞히지 못한다. 궁수·법사탑으로.' },
    ram: { name: '충차', world: 1, shape: 'square', feat: ['ram', 'wheels', 'noface'], color: '#8a6238', r: 17,
      hp: 720, speed: 30, dmg: [20, 38], cd: 1.6, lives: 3, gap: 3.2,
      desc: '목책과 성문을 부수는 수레. 느리지만 엄청나게 튼튼하다.', tip: '화력을 한곳에 모으고 병사로 붙잡아 둔다.' },
    gyebaek: { name: '계백', world: 1, fig: 'gyebaek', feat: [], color: '#e06aa6', r: 23, boss: true,
      hp: 2600, speed: 24, armor: 0.3, dmg: [50, 80], cd: 1.1, lives: 99, gap: 5,
      phases: [{ at: 0.6, type: 'armored', n: 3 }, { at: 0.3, type: 'armored', n: 3 }], enrage: { below: 0.3, speed: 1.5 },
      threat: 220, bounty: 200,
      desc: '황산벌을 막아선 백제의 장군. 체력이 줄 때마다 결사대를 불러내고, 막판에는 거세게 몰아친다.', tip: '갑사를 잡을 법사탑을 길 앞쪽에 둔다.' },
    uija: { name: '의자왕', world: 1, fig: 'uija', feat: ['ring'], color: '#c9a0dc', r: 23, boss: true,
      hp: 3000, speed: 22, armor: 0.2, mr: 0.3, dmg: [45, 70], cd: 1.3, lives: 99, gap: 5,
      heal: { every: 4, radius: 120, amount: 40 }, summon: { type: 'footman', n: 3, every: 10, max: 24 },
      threat: 240, bounty: 220,
      desc: '백제의 마지막 왕. 주변의 병사를 북돋아 치유하고 보졸을 불러 모은다.', tip: '치유가 닿기 전에 졸개부터 빨리 정리한다.' },
    geunchogo: { name: '근초고왕', world: 1, fig: 'geunchogo', feat: [], color: '#9b5de5', r: 24, boss: true,
      hp: 3600, speed: 22, armor: 0.35, dmg: [60, 95], cd: 1.3, lives: 99, gap: 5,
      summon: { type: 'footman', n: 3, every: 9, max: 30 }, threat: 260, bounty: 250,
      desc: '백제의 전성기를 이끈 정복 군주. 주기적으로 보졸을 불러 모은다.', tip: '법술과 불벼락을 아껴 두었다가 쏟아붓는다.' },

    /* ── 2장 고구려 ── */
    raider: { name: '고구려 돌격병', world: 2, shape: 'hexagon', feat: ['feather', 'daggers'], color: '#5f76a3', r: 7,
      hp: 22, speed: 96, armor: 0.2, dmg: [1, 3], cd: 0.8, gap: 0.3,
      desc: '가볍게 차려입고 쏟아져 들어오는 작은 무리.', tip: '투석기의 범위 공격으로 쓸어 버린다.' },
    mohe: { name: '말갈 전사', world: 2, shape: 'pill', feat: ['fur'], color: '#8a7355', r: 13,
      hp: 340, speed: 34, regen: 5, dmg: [10, 18], cd: 1.4, lives: 2, gap: 2.0,
      desc: '북방에서 온 전사. 끈질겨서 상처가 천천히 아문다.', tip: '끊기지 않게 계속 때려야 한다.' },
    gaema: { name: '개마무사', world: 2, shape: 'square', feat: ['plates', 'feather'], color: '#55607a', r: 12,
      hp: 170, speed: 42, armor: 0.75, dmg: [6, 12], cd: 1.2, gap: 1.2,
      desc: '사람도 말도 쇠 갑옷으로 덮었다. 물리 공격을 거의 막는다.', tip: '반드시 법사탑이 필요하다.' },
    taoist: { name: '도사', world: 2, shape: 'pentagon', feat: ['ring', 'cap'], color: '#35a898', r: 11,
      hp: 140, speed: 50, mr: 0.4, dmg: [3, 6], cd: 1.2, gap: 2.5,
      heal: { every: 3, radius: 90, amount: 30 },
      desc: '부적으로 주변의 적을 치유한다.', tip: '먼저 잡아야 한다. 천보노가 좋다.' },
    eagle: { name: '사냥 수리', world: 2, shape: 'diamond', feat: ['wings', 'beak'], color: '#6e5a48', r: 12,
      hp: 160, speed: 66, flying: true, armor: 0.2, gap: 1.1,
      desc: '북방 사냥꾼이 부리는 큰 수리. 튼튼한 공중 적.', tip: '궁수·법사탑을 길 가까이에 모아 둔다.' },
    ondal: { name: '온달', world: 2, fig: 'ondal', feat: [], color: '#8fb86a', r: 25, boss: true,
      hp: 3400, speed: 23, armor: 0.25, dmg: [70, 105], cd: 1.3, lives: 99, gap: 5,
      enrage: { below: 0.4, speed: 1.4 }, threat: 300, bounty: 260,
      desc: "'바보 온달'이라 불리던 고구려의 장군. 힘이 장사라 병사를 금방 쓰러뜨리고, 체력이 줄면 거세게 몰아친다.", tip: '병사로 오래 붙잡으려 하지 말고 탑 화력으로 깎는다.' },
    manchun: { name: '양만춘', world: 2, fig: 'manchun', feat: ['smoke'], color: '#7ed957', r: 25, boss: true,
      hp: 3800, speed: 21, armor: 0.3, dmg: [60, 90], cd: 1.2, lives: 99, gap: 5,
      silence: { every: 13, radius: 140, dur: 3 }, threat: 340, bounty: 280,
      desc: '당 태종을 물리친 안시성의 성주. 화살 세례로 가까운 탑을 잠시 멈추게 한다.', tip: '탑을 한곳에 몰지 말고 길 전체에 나눠 짓는다.' },
    eulji: { name: '을지문덕', world: 2, fig: 'eulji', feat: ['aura'], color: '#c084fc', r: 25, boss: true,
      hp: 3600, speed: 22, armor: 0.1, mr: 0.5, dmg: [50, 80], cd: 1.3, lives: 99, gap: 5,
      frostAura: { radius: 140, cdMul: 1.35 }, phases: [{ at: 0.5, type: 'taoist', n: 2 }], threat: 380, bounty: 300,
      desc: '살수대첩의 지략가. 계책으로 가까운 탑의 공격을 느리게 만들고, 도사를 불러낸다.', tip: '사거리가 긴 탑으로 멀리서 때린다. 법술은 잘 안 통한다.' },
    gaesomun: { name: '연개소문', world: 2, fig: 'gaesomun', feat: [], color: '#ff8a3c', r: 26, boss: true,
      hp: 5000, speed: 21, armor: 0.35, mr: 0.2, dmg: [85, 125], cd: 1.0, lives: 99, gap: 5,
      summon: { type: 'gaema', n: 1, every: 11, max: 6 }, enrage: { below: 0.35, speed: 1.5 }, threat: 480, bounty: 360,
      desc: '다섯 자루 칼을 찬 고구려의 대막리지. 개마무사를 불러내고, 체력이 줄면 거세게 몰아친다.', tip: '개마무사를 뚫을 법사탑을 넉넉히 둔다.' },
    gwanggaeto: { name: '광개토대왕', world: 2, fig: 'gwanggaeto', feat: [], color: '#f25f4c', r: 26, boss: true,
      hp: 5200, speed: 26, armor: 0.3, mr: 0.2, dmg: [80, 120], cd: 1.1, lives: 99, gap: 5,
      summon: { type: 'gscout', n: 4, every: 10, max: 28 }, threat: 500, bounty: 340,
      desc: '만주까지 땅을 넓힌 정복 군주. 말을 달려 빠르게 다가오며 기병을 불러 모은다.', tip: '길목마다 병영을 두어 기병을 붙잡는다.' },
    jangsu: { name: '장수왕', world: 2, fig: 'jangsu', feat: ['ring'], color: '#4cc9c0', r: 25, boss: true,
      hp: 4200, speed: 20, armor: 0.2, mr: 0.4, dmg: [60, 90], cd: 1.3, lives: 99, gap: 5,
      heal: { every: 4, radius: 130, amount: 60 }, threat: 420, bounty: 300,
      desc: '평양으로 도읍을 옮기고 한성을 무너뜨린 왕. 주변의 적을 치유한다.', tip: '광개토대왕보다 먼저 쓰러뜨린다. 천보노가 좋다.' },
    jumong: { name: '주몽', world: 2, fig: 'jumong', feat: ['smoke'], color: '#ffd166', r: 26, boss: true,
      hp: 6400, speed: 20, armor: 0.2, mr: 0.5, dmg: [80, 120], cd: 1.3, lives: 99, gap: 5,
      silence: { every: 12, radius: 150, dur: 3.5 }, summon: { type: 'mohe', n: 2, every: 16, max: 10 },
      threat: 520, bounty: 400,
      desc: '활의 명수로 전하는 고구려의 시조, 동명성왕. 화살 세례로 주변 탑을 잠시 멈추게 하고 말갈 전사를 불러낸다.', tip: '탑을 한곳에 몰지 말고 길 전체에 나눠 짓는다.' },

    /* ── 3장 당나라 · 매소성의 겨울 ── */
    pavise: { name: '큰방패병', world: 3, shape: 'square', feat: ['shield', 'hat'], color: '#b0483a', r: 12,
      hp: 170, speed: 42, armor: 0.75, dmg: [6, 12], cd: 1.2, gap: 1.2,
      desc: '몸을 다 가리는 방패로 물리 공격을 거의 막는다.', tip: '반드시 법사탑이 필요하다.' },
    modao: { name: '맥도 장사', world: 3, shape: 'pentagon', feat: ['helm', 'blade'], color: '#9c3a30', r: 18,
      hp: 1150, speed: 34, dmg: [30, 50], cd: 1.5, lives: 3, gap: 3.5,
      desc: '사람 키만 한 긴 칼을 휘두른다. 병사를 금방 쓰러뜨린다.', tip: '장창당이나 영웅으로 붙잡고 집중 공격.' },
    charm: { name: '부적병', world: 3, shape: 'circle', feat: ['talisman'], color: '#d9c27a', r: 9,
      hp: 115, speed: 70, mr: 0.85, dmg: [3, 6], cd: 1.0, gap: 0.7,
      desc: '온몸에 부적을 둘러 법술이 거의 통하지 않는다.', tip: '궁수·투석 같은 물리 공격으로.' },
    testudo: { name: '거북 방진', world: 3, shape: 'hexagon', feat: ['plates', 'noface'], color: '#a8503c', r: 13,
      hp: 270, speed: 46, armor: 0.3, dmg: [8, 14], cd: 1.3, gap: 1.6,
      split: { type: 'straggler', n: 3 },
      desc: '방패를 맞대고 뭉친 무리. 깨지면 병사 셋으로 흩어진다.', tip: '흩어진 병사까지 잡을 화력을 뒤쪽에 둔다.' },
    straggler: { name: '흩어진 병사', world: 3, shape: 'tri', feat: [], color: '#d98a6a', r: 7, hidden: true,
      hp: 60, speed: 84, dmg: [2, 4], cd: 0.9, gap: 0.4,
      desc: '거북 방진이 깨져 흩어진 병사.', tip: '빠르니 놓치지 않게.' },
    assassin: { name: '자객', world: 3, shape: 'ghost', feat: [], color: '#6b6787', r: 11,
      hp: 200, speed: 58, mr: 0.3, unblockable: true, gap: 1.0,
      desc: '검은 두건을 쓰고 병사 사이를 빠져나간다.', tip: '병사로는 못 막는다. 탑 화력으로만.' },
    firebird: { name: '불참새', world: 3, shape: 'diamond', feat: ['wings', 'flame'], color: '#f0a23c', r: 8,
      hp: 75, speed: 112, flying: true, gap: 0.4,
      desc: '불씨를 달고 빠르게 몰려오는 새 떼.', tip: '맥궁대나 천둥북이 좋다.' },
    liurengui: { name: '유인궤', world: 3, shape: 'triangle', feat: ['plume', 'ring'], color: '#c79a3a', r: 26, boss: true,
      hp: 7600, speed: 20, armor: 0.25, mr: 0.45, dmg: [90, 135], cd: 1.3, lives: 99, gap: 5,
      heal: { every: 4, radius: 130, amount: 70 }, summon: { type: 'pavise', n: 1, every: 13, max: 6 },
      threat: 700, bounty: 480,
      desc: '당의 노장. 주변의 병사를 북돋아 치유하고 큰방패병을 불러낸다.', tip: '치유가 닿기 전에 졸개부터 정리하고, 법사탑으로 방패병을 뚫는다.' },
    lijinxing: { name: '이근행', world: 3, shape: 'octagon', feat: ['plume', 'fur', 'spikes'], color: '#6a4a3a', r: 27, boss: true,
      hp: 9500, speed: 19, armor: 0.4, mr: 0.3, dmg: [100, 150], cd: 1.3, lives: 99, gap: 5,
      frostAura: { radius: 150, cdMul: 1.45 },
      phases: [{ at: 0.66, type: 'charm', n: 6 }, { at: 0.33, type: 'modao', n: 2 }],
      threat: 900, bounty: 600,
      desc: '매소성에 진을 친 당의 장수. 이십만 대군의 위세로 가까운 탑의 공격을 느리게 만든다.', tip: '사거리가 긴 탑으로 멀리서 때린다.' },

    /* ── 4장 당나라 · 불타는 기벌포 ── */
    firepot: { name: '화공병', world: 4, shape: 'tridown', feat: ['jar'], color: '#d2603a', r: 8,
      hp: 85, speed: 100, dmg: [3, 6], cd: 0.8, gap: 0.4,
      explode: { radius: 55, dmg: 45 },
      desc: '기름 항아리를 지고 달려온다. 쓰러지면 불이 번져 주변 병사가 다친다.', tip: '병사에게 닿기 전에 탑으로 잡는다.' },
    cataphract: { name: '철기병', world: 4, shape: 'octagon', feat: ['visor', 'spear'], color: '#4a4f5e', r: 13,
      hp: 540, speed: 55, armor: 0.6, dmg: [18, 30], cd: 1.1, lives: 2, gap: 1.8,
      desc: '말까지 쇠 갑옷을 두르고도 빠르다.', tip: '사천왕단의 약화와 법술 화력이 필요하다.' },
    bannerman: { name: '기수', world: 4, shape: 'pentagon', feat: ['banner', 'orbit'], color: '#a8452f', r: 12,
      hp: 310, speed: 44, mr: 0.6, dmg: [5, 10], cd: 1.2, gap: 3,
      summon: { type: 'firepot', n: 2, every: 7, max: 8 },
      desc: '걸어오면서 깃발을 흔들어 화공병을 계속 불러낸다.', tip: '천보노로 가장 먼저 처치.' },
    siegetower: { name: '공성탑', world: 4, shape: 'hexagon', feat: ['tower', 'wheels', 'noface'], color: '#6e4a2e', r: 20,
      hp: 2700, speed: 24, armor: 0.5, mr: 0.5, dmg: [50, 80], cd: 1.8, lives: 5, gap: 5,
      desc: '젖은 가죽과 쇠판을 두른 거대한 수레. 물리도 법술도 잘 안 통한다.', tip: '독·약화·불벼락을 모두 써서 깎는다.' },
    firekite: { name: '불연', world: 4, shape: 'diamond', feat: ['spars', 'tail', 'flame', 'noface'], color: '#d9483b', r: 14,
      hp: 440, speed: 60, flying: true, mr: 0.3, lives: 2, gap: 1.8,
      desc: '불 항아리를 매단 큰 연. 튼튼한 공중 적.', tip: '천보노와 천둥북으로 떨어뜨린다.' },
    xuerengui: { name: '설인귀', world: 4, shape: 'star', feat: ['plume', 'aura', 'bow'], color: '#e9e4d8', r: 30, boss: true,
      hp: 15000, speed: 18, armor: 0.4, mr: 0.4, dmg: [130, 190], cd: 1.2, lives: 99, gap: 5,
      silence: { every: 14, radius: 170, dur: 3.5 }, summon: { type: 'cataphract', n: 2, every: 14, max: 14 },
      enrage: { below: 0.3, speed: 1.6 },
      threat: 1500, bounty: 0,
      desc: '흰 옷을 입은 당의 명장이자 마지막 적. 철기병을 불러내고, 체력이 줄면 거세게 몰아친다.', tip: '가진 것을 전부 쏟아부어라.' },
  });

  // 같은 병과를 다른 나라가 쓸 때: 수치는 그대로, 이름·모습만 다르다
  const twin = (base, over) => Object.assign({}, E[base], over);
  E.gscout = twin('scout', { name: '고구려 기병', world: 2, feat: ['rider', 'bow'], color: '#7f8796', rider: '#4d5f8a',
    desc: '활을 메고 말을 달리는 고구려 기병. 매우 빠르다.' });
  E.garmored = twin('armored', { name: '고구려 갑사', world: 2, feat: ['helm', 'feather'], color: '#3f4f6e' });
  E.tscout = twin('scout', { name: '당 척후 기병', world: 3, feat: ['rider', 'pennon'], color: '#b08a62', rider: '#c8553d',
    desc: '작은 깃발을 달고 말을 달리는 당의 척후. 매우 빠르다.' });
  E.tarmored = twin('armored', { name: '당 갑사', world: 3, feat: ['helm'], color: '#8f3b34' });

  // 위협도(웨이브 예산 계산용)와 현상금
  function threat(t) {
    if (t._th != null) return t._th;
    let v = (t.hp * (1 + (t.armor || 0) * 1.2 + (t.mr || 0) * 0.8) * (0.5 + t.speed / 120)) / 10;
    if (t.flying) v *= 1.25;
    if (t.regen) v *= 1.25;
    if (t.unblockable && !t.flying) v *= 1.15;
    if (t.heal) v *= 1.5;
    if (t.explode) v *= 1.1;
    if (t.split) v += t.split.n * threat(E[t.split.type]);
    if (t.summon && !t.boss) v *= 1.6;
    t._th = v;
    return v;
  }
  for (const id in E) {
    const t = E[id];
    t.id = id;
    if (t.threat == null) t.threat = Math.round(threat(t) * 10) / 10;
    if (t.bounty == null) t.bounty = Math.max(1, Math.round(1.5 * Math.pow(t.threat, 0.86)));
  }

  // 도감에 늘어놓는 순서: 장 → 병사 → 적장
  PK.ENEMY_ORDER = Object.keys(E).filter((k) => !E[k].hidden)
    .sort((a, b) => E[a].world - E[b].world || (E[a].boss ? 1 : 0) - (E[b].boss ? 1 : 0));
})();
