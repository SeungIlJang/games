/*
 * data-enemies.js — 적 편성: 첫 판 당나라군(698) · 1장 도적, 후백제군, 수군, 바다 도적, 반란군(901~918) · 2장과 3장 견훤의 군대(920~934) · 4장 신검의 후백제군(935~936)
 *   (전부 도형. 색이 아니라 "몸 모양 + 표식"으로 구분된다. 색은 어느 무리인지 알리는 데만 쓴다)
 *   있던 사람만 적장으로 세운다(SEASON2-PLAN.md 「역사에 맞추는 원칙」). 병사는 이름 없는 군사다.
 *   shape: 몸 모양 / feat: 덧붙는 표식(창·투구·돛·깃발 등)
 *   armor = 물리 피해 경감, mr = 법술 피해 경감 (0~1)
 *   새 재주(시즌 2):
 *     boat  : 배. 물길로 와서 뭍(나루)에 닿으면 carry 의 군사를 내려놓는다. 물 위에서 부서지면 아무도 내리지 못한다. 병사로 막을 수 없다.
 *     siege : 성을 치는 군사. 길을 오다 어느 편도 아닌 호족의 성에 닿으면 성으로 들어가 성의 「버티는 힘」을 깎는다.
 *     summon.type 이 배면(상귀) 적장 곁이 아니라 물길의 들머리에서 배가 온다.
 *     cart  : 사람이 아니라 수레다. 귀순하거나 창을 내려놓지 않는다.
 *     parley: 싸우러 오는 것이 아니라 창을 내려놓으러 오는 장수(24번 일리천). 다치지 않고, 막을 수도 없다(engine.js 「창을 내려놓는다」).
 *     shoot : 말 위에서 활을 쏜다. 붙어 싸우지 않고 달리면서, 닿는 거리 안의 군사와 무사를 쏜다 { range, dmg, cd }. 군사로 막을 수 없다.
 *   시즌 1에서 물려받은 재주: heal 둘레의 적을 낫게 한다 · summon 걸어오면서 적을 불러 모은다 · silence 가까운 탑을 잠시 멈춘다 ·
 *     frostAura 가까운 탑을 늦춘다 · enrage 체력이 줄면 빨라진다
 *   적장의 마무리(out): 쓰러지는 대신 실제 기록대로 물러나거나 사로잡힌다.
 *     kind: retreat 물러난다 · captured 사로잡힌다 · caught 달아나다 붙잡힌다 / say: 싸움터에 뜨는 글 / title: 결과 창의 제목
 *   px: 그림을 함께 쓰는 적(3장의 견훤은 2장의 견훤과 같은 그림을 쓴다). 없으면 제 이름의 그림을 쓴다.
 *   hidden: 도감과 「새로운 적」 알림에 나오지 않는다(다른 적이 흩어지며 나오는 군사)
 *   같은 뼈대를 다른 무리가 쓸 때는 twin() 으로 수치를 그대로 물려받는다.
 *   → 웨이브 구성은 수치로만 정해지므로, 이름표를 바꿔도 밸런스가 달라지지 않는다.
 */
(function () {
  const PK = (window.PK = window.PK || {});

  const E = (PK.ENEMIES = {
    /* ── 첫 판 · 당나라군 (698년 천문령) ── */
    tfoot: { name: '당 보졸', world: 1, shape: 'circle', feat: ['hat', 'spear'], color: '#c8553d', r: 9,
      hp: 28, speed: 55, dmg: [2, 4], cd: 1.0, gap: 0.7,
      desc: '창을 든 당나라 군사. 약하지만 여럿이 온다.', tip: '어느 탑으로나 잡을 수 있다.' },
    tscout: { name: '당 기병', world: 1, shape: 'arrow', feat: ['rider', 'pennon'], color: '#b08a62', rider: '#c8553d', r: 10,
      hp: 34, speed: 112, dmg: [2, 5], cd: 0.8, gap: 0.45,
      desc: '작은 깃발을 달고 말을 달린다. 아주 빠르다.', tip: '병영의 군사로 길을 막고 궁수탑으로 잡는다.' },
    lihaego: { name: '이해고', from: '당나라', world: 1, shape: 'triangle', feat: ['plume', 'spear'], color: '#c79a3a', r: 22, boss: true,
      hp: 1500, speed: 26, armor: 0.2, dmg: [30, 45], cd: 1.2, lives: 99, gap: 5, threat: 130, bounty: 120,
      out: { kind: 'retreat', say: '이해고가 말을 돌려 물러난다!', title: '이해고를 물리쳤다!' },
      desc: '대조영을 뒤쫓아 온 당나라 장수. 특별한 재주는 없지만 튼튼하다.', tip: '길 앞쪽부터 탑을 세워 오래 때린다.' },

    /* ── 1장 · 도적 (901년 송악 길목) ── */
    bandit: { name: '도적', world: 2, shape: 'tri', feat: ['hood', 'club'], color: '#8a7355', r: 8,
      hp: 22, speed: 68, dmg: [1, 3], cd: 0.9, gap: 0.5,
      desc: '두건을 쓰고 몽둥이를 든 도적. 약하지만 떼로 몰려온다.', tip: '투석기처럼 넓게 때리는 탑이 좋다.' },

    /* ── 1장 · 후백제군 (903년 나주, 906년 사화진, 909년 덕진포) ── */
    hfoot: { name: '후백제 보졸', world: 2, shape: 'circle', feat: ['crest', 'spear'], color: '#3f9a6c', r: 9,
      hp: 28, speed: 55, dmg: [2, 4], cd: 1.0, gap: 0.7,
      desc: '투구에 깃을 꽂은 후백제 군사.', tip: '어느 탑으로나 잡을 수 있다.' },
    hscout: { name: '후백제 기병', world: 2, shape: 'arrow', feat: ['rider', 'spear'], color: '#a98a6a', rider: '#3f9a6c', r: 10,
      hp: 34, speed: 112, dmg: [2, 5], cd: 0.8, gap: 0.45,
      desc: '창을 앞으로 겨누고 말을 달린다. 아주 빠르다.', tip: '병영의 군사로 길을 막고 궁수탑으로 잡는다.' },
    harmored: { name: '후백제 갑사', world: 2, shape: 'square', feat: ['helm', 'blade'], color: '#2f7a58', r: 11,
      hp: 95, speed: 46, armor: 0.35, dmg: [4, 8], cd: 1.2, gap: 1.0,
      desc: '쇠 갑옷을 입고 큰 칼을 들었다. 화살이 잘 안 통한다.', tip: '법사탑이 잘 듣는다.' },
    sieger: { name: '성을 치는 군사', world: 2, shape: 'pentagon', feat: ['ladder', 'pennon'], color: '#2f8f7a', r: 10, siege: true,
      hp: 62, speed: 52, dmg: [3, 6], cd: 1.0, gap: 0.9,
      desc: '사다리를 멘 후백제 군사. 길을 오다가 호족의 성으로 들어가 성을 빼앗으려 한다.', tip: '성에 닿기 전에 잡는다. 성을 먼저 한편으로 만들면 그냥 지나간다.' },
    warship: { name: '싸움배', world: 2, shape: 'boat', feat: ['sail', 'noface'], color: '#7a5a3a', r: 16, boat: true, unblockable: true,
      hp: 120, speed: 30, armor: 0.1, gap: 2.6, carry: { type: 'marine', n: 3 },
      desc: '후백제의 싸움배. 물길로 와서 나루에 닿으면 수군 셋이 내린다.', tip: '물 위에 있을 때 부수면 아무도 내리지 못한다. 물가에 탑을 세운다.' },
    marine: { name: '수군', world: 2, shape: 'tri', feat: ['oar'], color: '#4fb08a', r: 7,
      hp: 40, speed: 78, dmg: [2, 4], cd: 0.9, gap: 0.4,
      desc: '배에서 내린 후백제 군사. 노를 들고 빠르게 뛴다.', tip: '나루 바로 뒤에 병영을 둔다.' },

    /* ── 1장 · 바다 도적 (909년 압해도) ── */
    pirate: { name: '바다 도적', world: 2, shape: 'hexagon', feat: ['band', 'daggers'], color: '#5f76a3', r: 7,
      hp: 22, speed: 96, armor: 0.2, dmg: [1, 3], cd: 0.8, gap: 0.3,
      desc: '머리띠를 매고 칼 두 자루를 든 작은 무리. 빠르게 쏟아져 들어온다.', tip: '투석기로 한꺼번에 쓸어 버린다.' },
    pboat: { name: '도적 배', world: 2, shape: 'boat', feat: ['tornsail', 'noface'], color: '#5a4a44', r: 12, boat: true, unblockable: true,
      hp: 60, speed: 44, gap: 1.6, carry: { type: 'pirate', n: 2 },
      desc: '찢어진 돛을 단 빠른 배. 나루에 닿으면 바다 도적 둘이 내린다.', tip: '물 위에 있을 때 부순다. 궁수탑이 좋다.' },
    neungchang: { name: '능창', from: '바다 도적', world: 2, shape: 'hexagon', feat: ['band', 'daggers', 'orbit'], color: '#3f5f9a', r: 22, boss: true, unblockable: true,
      hp: 2400, speed: 25, armor: 0.15, lives: 99, gap: 5,
      summon: { type: 'pirate', n: 3, every: 9, max: 24 }, threat: 220, bounty: 200,
      out: { kind: 'captured', say: '능창을 사로잡았다!', title: '능창을 사로잡았다!' },
      desc: "'수달'이라 불린 압해도의 바다 도적 우두머리. 물에서 재빨라 병사 사이를 빠져나가고, 바다 도적을 불러 모은다.", tip: '병사로는 못 막는다. 탑을 길 전체에 나눠 세운다.' },

    /* ── 1장 · 반란군 (918년 철원) ── */
    hwanseongil: { name: '환선길', from: '반란군', world: 2, shape: 'arrow', feat: ['rider', 'sword'], color: '#6a5a4a', rider: '#9a4a3a', r: 22, boss: true,
      hp: 2600, speed: 32, armor: 0.25, dmg: [50, 80], cd: 1.1, lives: 99, gap: 5,
      enrage: { below: 0.4, speed: 1.4 }, threat: 240, bounty: 220,
      out: { kind: 'caught', say: '환선길이 달아나다 붙잡혔다!', title: '환선길을 붙잡았다!' },
      desc: '궁궐을 지키던 장수. 왕건이 임금이 된 지 나흘째에 군사를 이끌고 쳐들어왔다. 말을 달려 빠르고, 힘이 빠지면 더 거세게 몰아친다.', tip: '병영과 무사로 길을 막고, 불화살 비를 아껴 두었다가 쓴다.' },

    /* ── 2장 · 견훤의 군대 (920년 진례 ~ 927년 공산). 수치의 뼈대는 시즌 1의 큰방패병 · 도사 · 철기병 · 기수 · 맥도 장사다 ── */
    hpavise: { name: '후백제 방패병', world: 3, shape: 'square', feat: ['shield'], color: '#3f8a66', r: 11,
      hp: 170, speed: 42, armor: 0.75, dmg: [6, 12], cd: 1.2, gap: 1.2,
      desc: '몸을 다 가리는 큰 방패를 들었다. 화살과 돌을 거의 막는다.', tip: '법사탑으로 잡는다.' },
    drummer: { name: '북 치는 군사', world: 3, shape: 'pentagon', feat: ['drum'], color: '#4fa07a', r: 10,
      hp: 140, speed: 50, mr: 0.4, dmg: [3, 6], cd: 1.2, gap: 2.5, heal: { every: 3, radius: 90, amount: 30 },
      desc: '북을 쳐서 둘레의 군사를 북돋는다. 다친 적이 다시 힘을 낸다.', tip: '가장 먼저 잡는다. 법술은 잘 안 들으니 화살과 돌로.' },
    gapsa: { name: '으뜸 갑사', world: 3, shape: 'octagon', feat: ['visor', 'spear'], color: '#2a6a52', r: 13,
      hp: 540, speed: 55, armor: 0.6, dmg: [18, 30], cd: 1.1, lives: 2, gap: 1.8,
      desc: '얼굴까지 가린 후백제의 으뜸 군사. 갑옷을 두르고도 빠르다. 놓치면 목숨이 둘 줄어든다.', tip: '법사탑을 모아 두고 병영으로 붙잡는다.' },
    flagman: { name: '깃발 든 군사', world: 3, shape: 'pentagon', feat: ['banner'], color: '#58a888', r: 11,
      hp: 310, speed: 44, mr: 0.6, dmg: [5, 10], cd: 1.2, gap: 3, summon: { type: 'hfoot', n: 2, every: 7, max: 8 },
      desc: '긴 깃발을 들고 걸어오면서 보졸을 불러 모은다.', tip: '멀리 있을 때 화살과 돌로 먼저 잡는다.' },
    harcher: { name: '활 쏘는 기병', world: 3, shape: 'arrow', feat: ['rider', 'bow'], color: '#b59a72', rider: '#3f9a6c', r: 10, unblockable: true,
      hp: 60, speed: 88, gap: 0.7, shoot: { range: 105, dmg: [6, 10], cd: 1.3 },
      desc: '말 위에서 활을 쏜다. 붙어 싸우지 않고 달리면서 군사와 무사를 쏜다.', tip: '군사로는 못 막는다. 궁수탑으로 빨리 잡는다.' },
    bigsword: { name: '큰 칼 장사', world: 3, shape: 'pentagon', feat: ['greatsword'], color: '#357a5c', r: 14,
      hp: 1150, speed: 34, dmg: [30, 50], cd: 1.5, lives: 3, gap: 3.5,
      desc: '사람 키만 한 칼을 휘두른다. 군사를 금방 쓰러뜨린다. 놓치면 목숨이 셋 줄어든다.', tip: '느리다. 길 앞쪽부터 탑을 모아서 오래 때린다.' },

    /* ── 2장 · 적장 (924년 조물성 · 925년 연산진 · 927년 대야성 · 927년 공산) ── */
    yanggeom: { name: '양검', from: '후백제', world: 3, shape: 'tridown', feat: ['crest', 'spear', 'pennon'], color: '#2f8f6a', r: 22, boss: true,
      hp: 3200, speed: 26, armor: 0.2, dmg: [45, 70], cd: 1.2, lives: 99, gap: 5,
      summon: { type: 'hfoot', n: 4, every: 9, max: 20 }, threat: 300, bounty: 240,
      out: { kind: 'retreat', say: '양검이 군사를 거두어 물러난다!', title: '양검을 물리쳤다!' },
      desc: '견훤의 아들. 조물성을 치러 왔다. 걸어오면서 보졸을 자꾸 불러 모은다.', tip: '투석기로 보졸을 쓸어 내면서 양검을 때린다.' },
    gilhwan: { name: '길환', from: '후백제', world: 3, shape: 'pill', feat: ['helm', 'blade'], color: '#2a7458', r: 22, boss: true,
      hp: 3600, speed: 27, armor: 0.3, dmg: [55, 85], cd: 1.2, lives: 99, gap: 5,
      summon: { type: 'harmored', n: 2, every: 12, max: 6 }, enrage: { below: 0.35, speed: 1.45 }, threat: 340, bounty: 260,
      desc: '연산진을 지키는 후백제의 장군. 갑사를 불러내고, 힘이 빠지면 거세게 몰아친다.', tip: '법사탑으로 갑사를 잡는다. 불화살 비는 막판을 위해 아껴 둔다.' },
    chuheojo: { name: '추허조', from: '후백제', world: 3, shape: 'square', feat: ['tower', 'pennon'], color: '#4a8a78', r: 22, boss: true,
      hp: 4000, speed: 24, armor: 0.3, dmg: [50, 80], cd: 1.3, lives: 99, gap: 5,
      silence: { every: 13, radius: 140, dur: 3 }, threat: 380, bounty: 280,
      out: { kind: 'captured', say: '추허조를 사로잡았다!', title: '추허조를 사로잡았다!' },
      desc: '대야성을 지키는 후백제의 장군. 망루 위에서 호령하면 가까운 탑이 잠시 멈춘다.', tip: '탑을 한곳에 몰지 말고 길을 따라 넓게 펼친다.' },
    gyeonhwon: { name: '견훤', from: '후백제', world: 3, shape: 'diamond', feat: ['crown', 'spear', 'aura'], color: '#1f7a5a', r: 24, boss: true, unblockable: true,
      hp: 9000, speed: 17, armor: 0.4, lives: 99, gap: 5,
      frostAura: { radius: 150, cdMul: 1.4 }, summon: { type: 'gapsa', n: 1, every: 9, max: 99 }, threat: 420, bounty: 0,
      desc: '후백제를 세운 임금. 왕건의 가장 큰 맞수다. 가까운 탑을 늦추고 갑사를 불러 모은다. 공산에서는 막을 수도 쓰러뜨릴 수도 없다.',
      tip: '견훤은 내버려 두고 다른 적을 막는다. 견훤에게서 먼 탑이 제 힘을 낸다.' },

    /* ── 3장 · 견훤의 군대 (929년 가은현 ~ 934년 운주). 한 판에 하나씩 새로 나온다. 수치의 뼈대는 시즌 1의 거북 방진 · 자객 · 정찰 매, 큰 배만 새로 ── */
    hwall: { name: '방패 무리', world: 4, shape: 'hexagon', feat: ['plates', 'noface'], color: '#33806a', r: 13,
      hp: 270, speed: 46, armor: 0.3, dmg: [8, 14], cd: 1.3, gap: 1.6, split: { type: 'hloose', n: 3 },
      desc: '방패를 맞대고 한 덩어리로 걸어온다. 깨지면 군사 셋으로 흩어진다.', tip: '흩어진 군사까지 잡을 탑을 길 뒤쪽에도 둔다.' },
    hloose: { name: '흩어진 군사', world: 4, shape: 'tri', feat: ['shield'], color: '#5fae90', r: 7, hidden: true,
      hp: 60, speed: 84, dmg: [2, 4], cd: 0.9, gap: 0.4,
      desc: '방패 무리가 깨져 흩어진 군사. 빠르다.', tip: '놓치지 않게 길 뒤쪽에도 탑을 둔다.' },
    hsneak: { name: '숨어드는 군사', world: 4, shape: 'ghost', feat: [], color: '#5b7a86', r: 11, unblockable: true,
      hp: 200, speed: 58, mr: 0.3, gap: 1.0,
      desc: '두건을 뒤집어쓰고 군사들 사이를 빠져나간다.', tip: '군사로는 못 막는다. 궁수탑과 투석기로 잡는다.' },
    bigship: { name: '큰 싸움배', world: 4, shape: 'boat', feat: ['twosails', 'noface'], color: '#6a4c30', r: 22, boat: true, unblockable: true,
      hp: 340, speed: 25, armor: 0.2, gap: 4.5, carry: { type: 'marine', n: 5 },
      desc: '돛이 둘 달린 큰 배. 느리지만 튼튼하다. 나루에 닿으면 수군 다섯이 내린다.', tip: '물가에 탑을 모아 세워 물 위에서 부순다.' },
    hhawk: { name: '길들인 매', world: 4, shape: 'diamond', feat: ['wings', 'beak'], color: '#9a7b56', r: 9, flying: true,
      hp: 60, speed: 84, gap: 0.6,
      desc: '후백제군이 날려 보낸 매. 하늘을 날아서 군사가 막지 못한다.', tip: '투석기는 맞히지 못한다. 궁수탑과 법사탑으로 잡는다.' },

    /* ── 3장 · 적장 (930년 고창 · 932년 예성강 · 933년 사탄과 자도 · 934년 운주) ── */
    gyeonhwon2: { name: '견훤', from: '후백제', world: 4, px: 'gyeonhwon', shape: 'diamond', feat: ['crown', 'spear', 'aura'], color: '#1f7a5a', r: 24, boss: true,
      hp: 4600, speed: 23, armor: 0.35, dmg: [60, 90], cd: 1.2, lives: 99, gap: 5,
      frostAura: { radius: 150, cdMul: 1.35 }, summon: { type: 'gapsa', n: 1, every: 13, max: 4 }, threat: 460, bounty: 320,
      out: { kind: 'retreat', say: '견훤이 말을 돌려 물러난다!', title: '견훤을 물리쳤다!' },
      desc: '후백제의 임금. 가까운 탑을 늦추고 갑사를 불러 모은다. 이번에는 막을 수도 물리칠 수도 있다.', tip: '사거리가 긴 탑으로 멀리서 때린다. 군사와 무사로 붙잡아 둔다.' },
    sanggwi: { name: '상귀', from: '후백제', world: 4, shape: 'circle', feat: ['crest', 'oar', 'horn'], color: '#2f7f8a', r: 22, boss: true,
      hp: 4800, speed: 25, armor: 0.25, dmg: [55, 85], cd: 1.2, lives: 99, gap: 5,
      summon: { type: 'warship', n: 1, every: 9, max: 5 }, threat: 480, bounty: 340,
      out: { kind: 'retreat', say: '상귀가 배로 돌아가 물러난다!', title: '상귀를 물리쳤다!' },
      desc: '수군을 이끌고 예성강에 들어온 후백제의 장수. 나팔을 불어 싸움배를 불러 모은다.', tip: '물가의 탑을 남겨 두고, 뭍에서는 군사로 붙잡는다.' },
    singeom: { name: '신검', from: '후백제', world: 4, shape: 'octagon', feat: ['plume', 'sword', 'ring'], color: '#3a6f86', r: 23, boss: true,
      hp: 5000, speed: 25, armor: 0.3, dmg: [60, 95], cd: 1.1, lives: 99, gap: 5,
      heal: { every: 4, radius: 120, amount: 40 }, enrage: { below: 0.35, speed: 1.45 }, threat: 520, bounty: 360,
      out: { kind: 'retreat', say: '신검이 달아난다!', title: '신검을 물리쳤다!' },
      desc: '견훤의 맏아들. 둘레의 군사를 북돋아 다친 곳을 낫게 하고, 힘이 빠지면 거세게 몰아친다.', tip: '둘레의 군사부터 잡는다. 불화살 비는 막판을 위해 아껴 둔다.' },

    /* ── 4장 · 신검의 후백제군 (935년 나주 ~ 936년 일리천). 수치의 뼈대는 시즌 1의 충차 · 공성탑. 적장 신검은 3장의 것을 그대로 쓴다 ── */
    hram: { name: '충차', world: 5, shape: 'square', feat: ['roof', 'ram', 'wheels', 'noface'], color: '#8a6238', r: 17, cart: true,
      hp: 1500, speed: 29, dmg: [28, 46], cd: 1.6, lives: 3, gap: 3.4,
      desc: '지붕을 씌운 수레에 굵은 통나무를 매달았다. 느리고 아주 튼튼하다. 놓치면 목숨이 셋 줄어든다.', tip: '느리니까 탑을 모아서 오래 때린다. 군사로 붙잡아 둔다.' },
    hsiege: { name: '성 오르는 수레', world: 5, shape: 'square', feat: ['tower', 'bridge', 'wheels', 'noface'], color: '#6e4a2e', r: 19, cart: true,
      hp: 2100, speed: 25, armor: 0.45, mr: 0.45, dmg: [45, 70], cd: 1.8, lives: 4, gap: 5,
      desc: '성벽에 걸치는 다리를 단 높은 수레. 화살도 법술도 잘 듣지 않는다. 놓치면 목숨이 넷 줄어든다.', tip: '불화살 비는 막지 못한다. 탑을 길 앞쪽부터 늘어세워 오래 때린다.' },
    hgeneral: { name: '후백제 장수', world: 5, px: 'gapsa', shape: 'octagon', feat: ['plume', 'spear'], color: '#3f8f74', r: 15, hidden: true, parley: true, unblockable: true,
      hp: 1200, speed: 64, armor: 0.3, gap: 1.2, bounty: 40,
      desc: '견훤을 알아보고 창을 내려놓는 후백제의 장수.', tip: '싸우지 않아도 된다.' },
  });

  // 같은 뼈대를 다른 무리가 쓸 때: 수치는 그대로, 이름·모습만 다르다
  const twin = (base, over) => Object.assign({}, E[base], over);
  E.rbandit = twin('tscout', { name: '말 탄 도적', world: 2, feat: ['rider', 'club'], color: '#9a8468', rider: '#8a7355',
    desc: '말을 훔쳐 탄 도적. 아주 빠르다.' });
  E.rebel = twin('hfoot', { name: '반란군', world: 2, shape: 'square', feat: ['cap', 'sword'], color: '#9a4a3a',
    desc: '환선길을 따라 궁궐로 쳐들어온 군사. 검은 관모를 썼다.' });
  E.rrider = twin('hscout', { name: '반란 기병', world: 2, feat: ['rider', 'sword'], color: '#8a7a6a', rider: '#9a4a3a',
    desc: '칼을 들고 말을 달리는 반란군. 아주 빠르다.' });

  // 위협도(웨이브 예산 계산용)와 현상금
  function threat(t) {
    if (t._th != null) return t._th;
    let v = (t.hp * (1 + (t.armor || 0) * 1.2 + (t.mr || 0) * 0.8) * (0.5 + t.speed / 120)) / 10;
    if (t.flying) v *= 1.25;
    if (t.regen) v *= 1.25;
    if (t.unblockable && !t.flying) v *= 1.15;
    if (t.shoot) v *= 1.25;
    if (t.heal) v *= 1.5;
    if (t.explode) v *= 1.1;
    if (t.split) v += t.split.n * threat(E[t.split.type]);
    if (t.carry) v += t.carry.n * threat(E[t.carry.type]) * 0.7; // 물 위에서 부서지면 내리지 못하므로 조금 덜 친다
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
