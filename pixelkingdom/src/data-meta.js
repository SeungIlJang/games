/*
 * data-meta.js — 난이도 · 해금 순서 · 별 업그레이드 · 영웅 · 주문
 */
(function () {
  const PK = (window.PK = window.PK || {});

  PK.DIFFS = {
    easy: { name: '쉬움', hp: 0.72, desc: '적 체력 -28%' },
    normal: { name: '보통', hp: 1, desc: '기본 난이도' },
    hard: { name: '어려움', hp: 1.2, desc: '적 체력 +20%' },
  };

  /* ── 해금 순서: 그 스테이지부터 쓸 수 있게 되는 것 ───────────── */
  PK.UNLOCKS = [
    { s: 1, towers: { arrow: 2, barracks: 2 }, spells: ['reinf'], note: '궁수탑 · 병영 · 증원군' },
    { s: 2, towers: { mage: 2 }, hero: true, note: '법사탑 · 영웅 「김유신」' },
    { s: 3, towers: { bomb: 2 }, spells: ['meteor'], note: '투석기 · 불벼락 주문' },
    { s: 4, towers: { arrow: 3, barracks: 3 }, note: '궁수탑 · 병영 3단계' },
    { s: 5, towers: { mage: 3, bomb: 3 }, note: '법사탑 · 투석기 3단계' },
    { s: 7, specs: ['sniper'], note: '특화 「천보노」' },
    { s: 8, specs: ['frost'], note: '특화 「향로단」' },
    { s: 9, specs: ['bertha'], note: '특화 「벽력 투석기」' },
    { s: 10, specs: ['paladin'], note: '특화 「장창당」' },
    { s: 13, specs: ['rapid'], note: '특화 「맥궁대」' },
    { s: 14, specs: ['arcane'], note: '특화 「사천왕단」' },
    { s: 15, specs: ['tesla'], note: '특화 「천둥북」' },
    { s: 16, specs: ['berserk'], note: '특화 「결사대」' },
  ];
  PK.stageCaps = function (sid) {
    const c = { towers: { arrow: 0, barracks: 0, mage: 0, bomb: 0 }, specs: {}, spells: {}, hero: false };
    for (const u of PK.UNLOCKS) {
      if (u.s > sid) continue;
      if (u.towers) for (const k in u.towers) c.towers[k] = Math.max(c.towers[k], u.towers[k]);
      if (u.specs) for (const k of u.specs) c.specs[k] = true;
      if (u.spells) for (const k of u.spells) c.spells[k] = true;
      if (u.hero) c.hero = true;
    }
    return c;
  };
  PK.unlockNote = function (sid) {
    const u = PK.UNLOCKS.find((x) => x.s === sid);
    return u ? u.note : null;
  };

  /* ── 별 업그레이드: 6계열 × 5단계 (비용 1·1·2·2·3 = 계열당 9★, 전체 54★) ──
   *   증원군은 2명으로 시작한다. 수는 「증원군 강화」에서만 늘고(4명까지), 그 뒤 단계는 능력을 올린다. */
  PK.UPGRADES = {
    arrow: { name: '궁수 훈련', color: '#4aa3ff', items: [
      { cost: 1, name: '매의 눈', desc: '궁수 계열 사거리 +8%', fx: [['arrow.range', 'mul', 1.08]] },
      { cost: 1, name: '쇠 화살촉', desc: '궁수 계열 피해 +10%', fx: [['arrow.dmg', 'mul', 1.1]] },
      { cost: 2, name: '숙련 목수', desc: '궁수 계열 건설·강화 비용 -10%', fx: [['arrow.cost', 'mul', 0.9]] },
      { cost: 2, name: '정밀 사격', desc: '궁수 계열 피해 +12%', fx: [['arrow.dmg', 'mul', 1.12]] },
      { cost: 3, name: '급소 공략', desc: '궁수 계열이 10% 확률로 2배 피해', fx: [['arrow.crit', 'add', 0.1]] },
    ] },
    mage: { name: '법술 수련', color: '#b36bff', items: [
      { cost: 1, name: '참선', desc: '법사 계열 피해 +10%', fx: [['mage.dmg', 'mul', 1.1]] },
      { cost: 1, name: '멀리 닿는 독경', desc: '법사 계열 사거리 +8%', fx: [['mage.range', 'mul', 1.08]] },
      { cost: 2, name: '검소한 제단', desc: '법사 계열 건설·강화 비용 -10%', fx: [['mage.cost', 'mul', 0.9]] },
      { cost: 2, name: '깊은 수행', desc: '법사 계열 피해 +12%', fx: [['mage.dmg', 'mul', 1.12]] },
      { cost: 3, name: '부적 꿰뚫기', desc: '법술 저항의 30%를 무시', fx: [['mage.pierce', 'add', 0.3]] },
    ] },
    bomb: { name: '투석 기술', color: '#f0923e', items: [
      { cost: 1, name: '큰 돌', desc: '투석 계열 범위 +10%', fx: [['bomb.splash', 'mul', 1.1]] },
      { cost: 1, name: '튼튼한 밧줄', desc: '투석 계열 피해 +10%', fx: [['bomb.dmg', 'mul', 1.1]] },
      { cost: 2, name: '규격 부품', desc: '투석 계열 건설·강화 비용 -10%', fx: [['bomb.cost', 'mul', 0.9]] },
      { cost: 2, name: '빠른 장전', desc: '투석 계열 재장전 -12%', fx: [['bomb.cd', 'mul', 0.88]] },
      { cost: 3, name: '돌 무더기', desc: '투석 계열 피해 +15%, 범위 +10%', fx: [['bomb.dmg', 'mul', 1.15], ['bomb.splash', 'mul', 1.1]] },
    ] },
    barracks: { name: '화랑도 수련', color: '#c6a35a', items: [
      { cost: 1, name: '튼튼한 갑옷', desc: '병사 체력 +15%', fx: [['barracks.hp', 'mul', 1.15]] },
      { cost: 1, name: '검술 훈련', desc: '병사 피해 +15%', fx: [['barracks.dmg', 'mul', 1.15]] },
      { cost: 2, name: '빠른 보충', desc: '병사 부활 시간 -25%', fx: [['barracks.respawn', 'mul', 0.75]] },
      { cost: 2, name: '쇠 방패', desc: '병사 방어 +10%p', fx: [['barracks.armor', 'add', 0.1]] },
      { cost: 3, name: '정예 낭도', desc: '병사 체력 +20%, 병영 비용 -10%', fx: [['barracks.hp', 'mul', 1.2], ['barracks.cost', 'mul', 0.9]] },
    ] },
    royal: { name: '문무왕의 지원', color: '#f4c430', items: [
      { cost: 1, name: '전쟁 자금', desc: '시작 골드 +40', fx: [['startGold', 'add', 40]] },
      { cost: 1, name: '거센 불벼락', desc: '불벼락 피해 +25%', fx: [['meteor.dmg', 'mul', 1.25]] },
      { cost: 2, name: '왕의 격려', desc: '영웅 능력 +10%', fx: [['hero.power', 'mul', 1.1]] },
      { cost: 2, name: '빠른 독경', desc: '주문 재사용 시간 -15%', fx: [['spellCd', 'mul', 0.85]] },
      { cost: 3, name: '호국의 뜻', desc: '불벼락 피해 +25%, 영웅 능력 +15%', fx: [['meteor.dmg', 'mul', 1.25], ['hero.power', 'mul', 1.15]] },
    ] },
    // 앞의 두 단계는 수를, 뒤의 세 단계는 능력을 올린다. 다 사면 한 명의 능력은 체력·피해 ×1.5
    reinf: { name: '증원군 강화', color: '#6fd3c0', items: [
      { cost: 1, name: '낭도 셋', desc: '증원군 +1명 (모두 3명)', fx: [['reinf.count', 'add', 1]] },
      { cost: 1, name: '낭도 넷', desc: '증원군 +1명 (모두 4명)', fx: [['reinf.count', 'add', 1]] },
      { cost: 2, name: '단련된 몸', desc: '증원군 체력 +25%', fx: [['reinf.hp', 'mul', 1.25]] },
      { cost: 2, name: '벼린 창날', desc: '증원군 피해 +25%', fx: [['reinf.dmg', 'mul', 1.25]] },
      { cost: 3, name: '정예 증원군', desc: '증원군 체력·피해 +20%', fx: [['reinf.power', 'mul', 1.2]] },
    ] },
  };
  PK.UPGRADE_ORDER = ['arrow', 'mage', 'bomb', 'barracks', 'royal', 'reinf'];
  // 업그레이드 창에 늘어놓는 순서. UPGRADE_ORDER 는 밸런스 봇이 별을 쓰는 순서라 바꾸지 않는다(바꾸면 스테이지마다 봇의 업그레이드가 달라진다)
  PK.UPGRADE_ROWS = ['barracks', 'arrow', 'bomb', 'mage', 'royal', 'reinf'];

  PK.baseMods = function () {
    return {
      arrow: { dmg: 1, range: 1, cost: 1, cd: 1, crit: 0 },
      mage: { dmg: 1, range: 1, cost: 1, cd: 1, pierce: 0 },
      bomb: { dmg: 1, range: 1, cost: 1, cd: 1, splash: 1 },
      barracks: { hp: 1, dmg: 1, cost: 1, respawn: 1, armor: 0 },
      meteor: { dmg: 1 }, reinf: { power: 1, hp: 1, dmg: 1, count: 0 }, hero: { power: 1 },
      spellCd: 1, startGold: 0,
    };
  };
  // lv = { arrow: 0~5, mage: ..., ... } → 수치 보정표
  PK.computeMods = function (lv) {
    const m = PK.baseMods();
    lv = lv || {};
    for (const line in PK.UPGRADES) {
      const n = lv[line] || 0;
      for (let i = 0; i < n && i < PK.UPGRADES[line].items.length; i++) {
        for (const [path, op, val] of PK.UPGRADES[line].items[i].fx) {
          const ks = path.split('.');
          let o = m;
          for (let k = 0; k < ks.length - 1; k++) o = o[ks[k]];
          const key = ks[ks.length - 1];
          o[key] = op === 'mul' ? o[key] * val : o[key] + val;
        }
      }
    }
    return m;
  };
  PK.upgradeSpent = function (lv) {
    let s = 0;
    for (const line in PK.UPGRADES) for (let i = 0; i < (lv[line] || 0); i++) s += PK.UPGRADES[line].items[i].cost;
    return s;
  };

  /* ── 무사 17명 ─────────────────────────────────────────────────────────
   *   신라 7 · 백제 3 · 고구려 7. 실제로는 서로 다른 때를 산 인물들을 한자리에 모았다(이 게임의 설정).
   *   백제·고구려의 무사는 먼저 적장으로 만나고(data-enemies.js 의 fig), 그 적장을 물리친 스테이지를 끝내면 바로 합류한다
   *   (unlockAfter = 적장으로 서는 스테이지. tools/sim.js --check 가 맞는지 본다). 신라의 무사는 그 사이사이와 뒤에 차례로 합류한다.
   *   startLevel 은 합류할 때 김유신이 올라 있을 레벨보다 하나 낮게 잡는다(늦게 온 무사가 처음부터 다시 키우지 않게).
   *   from 나라 / rank 왕·장군 / line 한 줄 소개 / role 싸우는 방식 / look 도형으로 그릴 때의 차림
   *   skills[].id 는 아이콘과 소리의 종류다(여러 무사가 같은 것을 쓴다).
   *   김유신의 수치는 밸런스 측정(tools/sim.js)의 기준이라 건드리지 않는다. */
  PK.HEROES = {
    /* ── 신라 ── */
    yushin: {
      name: '김유신', from: '신라', rank: '장군', line: '삼국 통일의 주역', role: '근접 방어', color: '#f4c430', unlockAfter: 0, startLevel: 1,
      look: { base: 'hex', hand: 'ringsword' },
      desc: '적을 붙잡고 버티는 방패. 길목에 세워 두면 든든하다.',
      base: { hp: 300, dmg: [13, 19], armor: 0.3, cd: 1.0, speed: 95, aggro: 85 },
      skills: [
        { id: 'smash', name: '바위 가르기', lvl: 1, cd: 12, kind: 'aoe', self: true, radius: 78, dmg: [45, 70], type: 'physical', stun: 1.0,
          desc: '바위도 가른다는 칼을 내리쳐 주변 적에게 피해를 주고 1초 기절시킨다.' },
        { id: 'guard', name: '임전무퇴', lvl: 4, cd: 26, kind: 'guard', heal: 0.45, radius: 130, allyHeal: 0.5, armor: 0.3, dur: 7,
          desc: '물러서지 않는다는 화랑의 다짐. 자신과 주변 아군을 치유하고 7초간 방어를 높인다.' },
      ],
    },
    gwanchang: {
      name: '관창', from: '신라', rank: '장군', line: '황산벌에서 전사한 어린 화랑', role: '근접 돌격', color: '#8ecbff', unlockAfter: 2, startLevel: 1,
      look: { base: 'hex', hand: 'spear', head: 'topknot', size: 0.86 },
      desc: '작고 날래다. 빠르게 달려가 찌르지만 오래 버티지는 못한다.',
      base: { hp: 200, dmg: [16, 23], armor: 0.1, cd: 0.75, speed: 125, aggro: 95 },
      skills: [
        { id: 'charge', name: '단기 돌격', lvl: 1, cd: 10, kind: 'aoe', self: true, radius: 62, dmg: [50, 75], type: 'physical', slow: { f: 0.6, dur: 2 },
          desc: '홀로 적진에 뛰어들어 주변 적을 찌르고 느리게 한다.' },
        { id: 'resolve', name: '화랑의 기개', lvl: 4, cd: 22, kind: 'haste', mul: 2.4, dur: 5,
          desc: '5초간 창이 크게 빨라진다.' },
      ],
    },
    chunchu: {
      name: '김춘추', from: '신라', rank: '왕', line: '당과 동맹을 맺고 백제를 멸망시킴', role: '지원', color: '#5ad1a0', unlockAfter: 3, startLevel: 2,
      look: { base: 'hex', hand: 'scroll', head: 'crown' },
      desc: '태종무열왕. 직접 싸우기보다 아군을 돌보고 동맹군의 화살을 부른다.',
      base: { hp: 240, dmg: [11, 16], armor: 0.2, cd: 1.0, speed: 96, aggro: 60 },
      skills: [
        { id: 'volley', name: '동맹의 화살', lvl: 1, cd: 14, kind: 'aoe', range: 240, radius: 80, dmg: [60, 90], type: 'physical', slow: { f: 0.6, dur: 2 },
          desc: '지정한 곳에 화살을 퍼부어 피해를 주고 느리게 한다.' },
        { id: 'crown', name: '외교의 힘', lvl: 4, cd: 26, kind: 'guard', heal: 0.35, radius: 150, allyHeal: 0.6, armor: 0.25, dur: 8,
          desc: '자신과 주변 아군을 크게 치유하고 8초간 방어를 높인다.' },
      ],
    },
    isabu: {
      name: '이사부', from: '신라', rank: '장군', line: '우산국(울릉도)을 정벌', role: '근접 · 겁주기', color: '#e8a15a', unlockAfter: 15, startLevel: 6,
      look: { base: 'hex', hand: 'sword', back: 'lion' },
      desc: '나무 사자로 섬나라를 놀라게 한 장군. 적 무리를 한꺼번에 멈춰 세운다.',
      base: { hp: 280, dmg: [15, 22], armor: 0.25, cd: 0.95, speed: 96, aggro: 85 },
      skills: [
        { id: 'cleave', name: '상륙 돌격', lvl: 1, cd: 11, kind: 'aoe', self: true, radius: 72, dmg: [60, 90], type: 'physical', slow: { f: 0.6, dur: 2 },
          desc: '배에서 뛰어내리듯 크게 휘둘러 주변 적을 베고 느리게 한다.' },
        { id: 'lion', name: '나무 사자', lvl: 4, cd: 27, kind: 'aoe', self: true, radius: 115, dmg: [15, 25], type: 'physical', stun: 2.2,
          desc: '나무로 깎은 사자를 내세운다. 주변의 모든 적이 2.2초간 겁에 질려 멈춘다.' },
      ],
    },
    jinheung: {
      name: '진흥왕', from: '신라', rank: '왕', line: '한강 유역을 차지하고 순수비를 세움', role: '근접 방어 · 지원', color: '#d9c46a', unlockAfter: 17, startLevel: 7,
      look: { base: 'hex', hand: 'stele', head: 'crown' },
      desc: '화랑도를 일으킨 임금. 튼튼하게 버티며 주변 아군의 방어를 크게 높인다.',
      base: { hp: 290, dmg: [13, 19], armor: 0.3, cd: 1.0, speed: 94, aggro: 85 },
      skills: [
        { id: 'smash', name: '영토 확장', lvl: 1, cd: 12, kind: 'aoe', self: true, radius: 85, dmg: [45, 68], type: 'physical', slow: { f: 0.55, dur: 2.5 },
          desc: '땅을 넓히던 기세로 주변 적을 밀어내 느리게 한다.' },
        { id: 'crown', name: '순수비', lvl: 4, cd: 26, kind: 'guard', heal: 0.4, radius: 140, allyHeal: 0.5, armor: 0.35, dur: 8,
          desc: '"여기는 우리 땅이다." 자신과 주변 아군을 치유하고 8초간 방어를 크게 높인다.' },
      ],
    },
    munmu: {
      name: '문무왕', from: '신라', rank: '왕', line: '삼국 통일을 완성', role: '원거리 법술 · 지원', color: '#5aa9ff', unlockAfter: 13, startLevel: 5,
      look: { base: 'hex', hand: 'orb', head: 'crown' },
      desc: '죽어서도 바다의 용이 되어 나라를 지키겠다던 임금. 물의 법술로 멀리서 싸운다.',
      base: { hp: 185, dmg: [5, 8], armor: 0.05, cd: 1.0, speed: 93, aggro: 34,
        ranged: { range: 165, dmg: [19, 28], cd: 1.1, type: 'magic', splash: 34, ps: 440 } },
      skills: [
        { id: 'flood', name: '호국의 용', lvl: 1, cd: 15, kind: 'aoe', range: 250, radius: 85, dmg: [100, 145], type: 'magic', slow: { f: 0.5, dur: 3 },
          desc: '지정한 곳에 물기둥을 일으켜 피해를 주고 느리게 한다.' },
        { id: 'crown', name: '통일의 깃발', lvl: 4, cd: 28, kind: 'guard', heal: 0.3, radius: 160, allyHeal: 0.5, armor: 0.3, dur: 8,
          desc: '넓은 곳의 아군을 치유하고 8초간 방어를 높인다.' },
      ],
    },
    bogo: {
      name: '장보고', from: '신라', rank: '장군', line: "청해진을 세운 '해상왕'", role: '원거리 물리', color: '#3fc1c9', unlockAfter: 19, startLevel: 7,
      look: { base: 'hex', hand: 'bow', head: 'hat', back: 'sail' },
      desc: '활 잘 쏘는 바다의 장군. 멀리서 쏘고, 함대를 불러 넓은 곳을 친다.',
      base: { hp: 215, dmg: [7, 11], armor: 0.1, cd: 1.0, speed: 106, aggro: 34,
        ranged: { range: 175, dmg: [17, 24], cd: 0.72, type: 'physical', ps: 640 } },
      skills: [
        { id: 'volley', name: '청해진 함대', lvl: 1, cd: 15, kind: 'aoe', range: 260, radius: 90, dmg: [85, 120], type: 'physical',
          desc: '바다 위 함대가 지정한 곳에 쇠뇌를 퍼붓는다.' },
        { id: 'focus', name: '바닷바람', lvl: 4, cd: 26, kind: 'haste', mul: 2.5, dur: 6,
          desc: '6초간 공격 속도가 크게 빨라진다.' },
      ],
    },

    /* ── 백제 (1장을 끝낸 뒤 합류) ── */
    gyebaek: {
      name: '계백', from: '백제', rank: '장군', line: '황산벌에서 5천 결사대로 싸우다 전사', role: '근접 공격', color: '#e06aa6', unlockAfter: 4, startLevel: 2,
      look: { base: 'diamond', hand: 'bigblade', head: 'band' },
      desc: '빠르고 매섭게 벤다. 김유신보다 덜 튼튼하다.',
      base: { hp: 250, dmg: [19, 27], armor: 0.2, cd: 0.85, speed: 100, aggro: 85 },
      skills: [
        { id: 'cleave', name: '결사의 칼', lvl: 1, cd: 11, kind: 'aoe', self: true, radius: 72, dmg: [70, 100], type: 'physical', slow: { f: 0.6, dur: 2 },
          desc: '크게 휘둘러 주변 적을 베고 느리게 한다.' },
        { id: 'resolve', name: '황산벌 다짐', lvl: 4, cd: 26, kind: 'haste', mul: 2.2, dur: 6,
          desc: '물러설 곳은 없다. 6초간 칼이 크게 빨라진다.' },
      ],
    },
    uija: {
      name: '의자왕', from: '백제', rank: '왕', line: '백제의 마지막 왕', role: '근접 · 지원', color: '#c9a0dc', unlockAfter: 5, startLevel: 2,
      look: { base: 'diamond', hand: 'sword', head: 'crown' },
      desc: '신라의 성 마흔 곳을 빼앗던 젊은 날의 임금. 싸우면서 아군도 돌본다.',
      base: { hp: 265, dmg: [14, 20], armor: 0.25, cd: 0.95, speed: 96, aggro: 80 },
      skills: [
        { id: 'smash', name: '대야성 함락', lvl: 1, cd: 12, kind: 'aoe', self: true, radius: 80, dmg: [55, 80], type: 'physical', stun: 0.8,
          desc: '성을 무너뜨리던 기세. 주변 적에게 피해를 주고 잠깐 기절시킨다.' },
        { id: 'guard', name: '해동증자', lvl: 4, cd: 26, kind: 'guard', heal: 0.5, radius: 130, allyHeal: 0.4, armor: 0.25, dur: 7,
          desc: '효성과 우애로 이름 높던 덕. 자신과 주변 아군을 치유하고 7초간 방어를 높인다.' },
      ],
    },
    geunchogo: {
      name: '근초고왕', from: '백제', rank: '왕', line: '백제의 전성기를 이끈 정복 군주', role: '근접 광역', color: '#9b5de5', unlockAfter: 6, startLevel: 3,
      look: { base: 'diamond', hand: 'sevenblade', head: 'crown' },
      desc: '일곱 갈래 칼 칠지도를 든 임금. 빠르게 움직이며 주변을 넓게 벤다.',
      base: { hp: 270, dmg: [18, 25], armor: 0.25, cd: 0.9, speed: 108, aggro: 90 },
      skills: [
        { id: 'blades', name: '칠지도', lvl: 1, cd: 13, kind: 'aoe', self: true, radius: 88, dmg: [75, 110], type: 'physical',
          desc: '일곱 갈래 칼을 휘둘러 주변의 적을 넓게 벤다.' },
        { id: 'resolve', name: '정복 군주', lvl: 4, cd: 26, kind: 'haste', mul: 2.1, dur: 7,
          desc: '7초간 공격 속도가 빨라진다.' },
      ],
    },

    /* ── 고구려 (2장을 끝낸 뒤 차례로 합류) ── */
    gaesomun: {
      name: '연개소문', from: '고구려', rank: '장군', line: '당나라의 침입을 막아낸 대막리지', role: '근접 광역', color: '#ff8a3c', unlockAfter: 10, startLevel: 4,
      look: { base: 'pent', hand: 'sword', back: 'fiveblades' },
      desc: '다섯 자루 칼을 차고 다녔다. 가까이서도 강하고, 칼을 던져 멀리 뭉친 적도 벤다.',
      base: { hp: 280, dmg: [16, 24], armor: 0.25, cd: 0.9, speed: 96, aggro: 85 },
      skills: [
        { id: 'blades', name: '비도', lvl: 1, cd: 13, kind: 'aoe', range: 210, radius: 62, dmg: [85, 125], type: 'physical',
          desc: '다섯 자루 칼을 던져 지정한 곳의 적을 벤다.' },
        { id: 'roar', name: '막리지 호령', lvl: 4, cd: 28, kind: 'aoe', self: true, radius: 105, dmg: [20, 30], type: 'physical', stun: 1.8,
          desc: '천둥 같은 호령. 주변의 모든 적이 1.8초간 얼어붙는다.' },
      ],
    },
    eulji: {
      name: '을지문덕', from: '고구려', rank: '장군', line: '살수대첩에서 수나라 대군을 격파', role: '원거리 광역 법술', color: '#c084fc', unlockAfter: 9, startLevel: 4,
      look: { base: 'pent', hand: 'fan' },
      desc: '불과 물의 계책으로 무리를 쓸어 버리는 지략가. 몸은 약하다.',
      base: { hp: 175, dmg: [5, 8], armor: 0, cd: 1.0, speed: 92, aggro: 34,
        ranged: { range: 155, dmg: [24, 36], cd: 1.4, type: 'magic', splash: 40, ps: 430 } },
      skills: [
        { id: 'fireball', name: '화공', lvl: 1, cd: 15, kind: 'aoe', range: 250, radius: 88, dmg: [110, 160], type: 'magic', poison: { dps: 16, dur: 4 },
          desc: '지정한 곳에 불을 놓는다. 불이 붙어 지속 피해를 준다.' },
        { id: 'flood', name: '살수대첩', lvl: 4, cd: 28, kind: 'aoe', self: true, radius: 125, dmg: [20, 30], type: 'magic', stun: 2.5,
          desc: '둑을 터뜨린 물살. 주변의 모든 적을 2.5초간 꼼짝 못 하게 묶는다.' },
      ],
    },
    manchun: {
      name: '양만춘', from: '고구려', rank: '장군', line: '안시성에서 당 태종을 물리침', role: '원거리 물리', color: '#7ed957', unlockAfter: 8, startLevel: 3,
      look: { base: 'pent', hand: 'bow', head: 'feather' },
      desc: '맥궁으로 멀리서 빠르게 쏜다. 공중 적에게도 강하다.',
      base: { hp: 210, dmg: [6, 10], armor: 0.1, cd: 1.0, speed: 105, aggro: 34,
        ranged: { range: 165, dmg: [15, 22], cd: 0.65, type: 'physical', ps: 620 } },
      skills: [
        { id: 'volley', name: '화살비', lvl: 1, cd: 14, kind: 'aoe', range: 240, radius: 82, dmg: [70, 100], type: 'physical', slow: { f: 0.6, dur: 2 },
          desc: '안시성 성벽에서 쏟아지던 화살비. 지정한 곳에 피해를 주고 느리게 한다.' },
        { id: 'focus', name: '속사', lvl: 4, cd: 26, kind: 'haste', mul: 2.6, dur: 6,
          desc: '6초간 공격 속도가 크게 빨라진다.' },
      ],
    },
    ondal: {
      name: '온달', from: '고구려', rank: '장군', line: "평강공주와의 이야기로 유명한 '바보 온달'", role: '근접 방어', color: '#8fb86a', unlockAfter: 7, startLevel: 3,
      look: { base: 'pent', hand: 'club', size: 1.12 },
      desc: '몸집이 크고 힘이 장사다. 가장 튼튼하지만 느리다.',
      base: { hp: 330, dmg: [15, 21], armor: 0.25, cd: 1.05, speed: 92, aggro: 85 },
      skills: [
        { id: 'smash', name: '바보의 괴력', lvl: 1, cd: 13, kind: 'aoe', self: true, radius: 75, dmg: [60, 90], type: 'physical', stun: 1.2,
          desc: '몽둥이를 내리쳐 주변 적에게 피해를 주고 1.2초 기절시킨다.' },
        { id: 'guard', name: '평강의 응원', lvl: 4, cd: 26, kind: 'guard', heal: 0.5, radius: 120, allyHeal: 0.3, armor: 0.2, dur: 6,
          desc: '공주의 응원에 다시 일어선다. 자신을 크게 치유하고 6초간 방어를 높인다.' },
      ],
    },
    gwanggaeto: {
      name: '광개토대왕', from: '고구려', rank: '왕', line: '만주와 한강 이북까지 영토를 넓힌 정복 군주', role: '근접 기마', color: '#f25f4c', unlockAfter: 11, startLevel: 5,
      look: { base: 'pent', hand: 'spear', head: 'crown', back: 'banner' },
      desc: '말을 달려 가장 빨리 움직인다. 돌격으로 적 무리를 휩쓴다.',
      base: { hp: 275, dmg: [18, 26], armor: 0.3, cd: 0.9, speed: 128, aggro: 100 },
      skills: [
        { id: 'charge', name: '철기 돌격', lvl: 1, cd: 12, kind: 'aoe', self: true, radius: 92, dmg: [75, 110], type: 'physical', slow: { f: 0.6, dur: 2 },
          desc: '쇠 갑옷 기병의 돌격. 주변 적에게 큰 피해를 주고 느리게 한다.' },
        { id: 'crown', name: '영락의 깃발', lvl: 4, cd: 28, kind: 'guard', heal: 0.35, radius: 150, allyHeal: 0.45, armor: 0.3, dur: 7,
          desc: '자신과 주변 아군을 치유하고 7초간 방어를 높인다.' },
      ],
    },
    jangsu: {
      name: '장수왕', from: '고구려', rank: '왕', line: '평양으로 천도하고 백제 한성을 함락', role: '원거리 물리', color: '#4cc9c0', unlockAfter: 11, startLevel: 5,
      look: { base: 'pent', hand: 'scepter', head: 'crown' },
      desc: '아흔여덟 해를 산 임금. 느리지만 묵직한 한 발을 멀리서 쏘고, 스스로를 크게 치유한다.',
      base: { hp: 220, dmg: [7, 11], armor: 0.15, cd: 1.0, speed: 96, aggro: 34,
        ranged: { range: 178, dmg: [26, 37], cd: 1.15, type: 'physical', ps: 600 } },
      skills: [
        { id: 'volley', name: '한성 함락', lvl: 1, cd: 15, kind: 'aoe', range: 250, radius: 86, dmg: [95, 135], type: 'physical',
          desc: '성을 무너뜨리던 화살과 돌. 지정한 곳에 큰 피해를 준다.' },
        { id: 'guard', name: '오랜 다스림', lvl: 4, cd: 26, kind: 'guard', heal: 0.6, radius: 130, allyHeal: 0.3, armor: 0.2, dur: 7,
          desc: '자신을 크게 치유하고 주변 아군도 돌본다. 7초간 방어를 높인다.' },
      ],
    },
    jumong: {
      name: '주몽', from: '고구려', rank: '왕', line: '활의 명수로 전하는 고구려 건국 시조', role: '원거리 물리 · 저격', color: '#ffd166', unlockAfter: 12, startLevel: 5,
      look: { base: 'pent', hand: 'bigbow', head: 'crown' },
      desc: '동명성왕. 가장 멀리, 가장 빠르게 쏜다. 한 발로 적장을 노린다.',
      base: { hp: 215, dmg: [7, 11], armor: 0.1, cd: 1.0, speed: 108, aggro: 34,
        ranged: { range: 185, dmg: [18, 26], cd: 0.68, type: 'physical', ps: 680 } },
      skills: [
        { id: 'shot', name: '신궁', lvl: 1, cd: 13, kind: 'aoe', range: 280, radius: 46, dmg: [150, 210], type: 'physical',
          desc: '백 걸음 밖 파리도 맞힌다는 한 발. 좁은 곳에 아주 큰 피해를 준다.' },
        { id: 'focus', name: '연달아 쏘기', lvl: 4, cd: 26, kind: 'haste', mul: 2.8, dur: 5,
          desc: '5초간 공격 속도가 아주 크게 빨라진다.' },
      ],
    },
  };
  // 합류하는 순서
  PK.HERO_ORDER = Object.keys(PK.HEROES).sort((a, b) => PK.HEROES[a].unlockAfter - PK.HEROES[b].unlockAfter);
  PK.NATIONS = ['신라', '백제', '고구려'];
  PK.HERO_RESPAWN = 15;
  PK.PARTY_MAX = 3;           // 함께 출전하는 영웅
  PK.HERO_SWAP = 10;          // 교대한 뒤 다시 교대할 수 있을 때까지
  PK.HERO_ENTER = 4;          // 쓰러지고 나서 다음 영웅이 들어올 때까지
  PK.HERO_BENCH_HEAL = 0.025; // 밖에서 쉬는 영웅이 1초에 회복하는 체력의 몫
  PK.HERO_REST = [0.25, 0.7]; // 돌격하던 영웅이 물러나는 체력 · 다시 나서는 체력

  /* ── 인연: 함께 출전하면 두 사람의 능력(체력·피해·기술)이 오른다 ── */
  PK.BOND_POWER = 0.08;
  PK.BONDS = [
    { ids: ['yushin', 'chunchu'], name: '통일을 함께 꿈꾼 벗' },
    { ids: ['yushin', 'munmu'], name: '외삼촌과 조카' },
    { ids: ['yushin', 'gwanchang'], name: '황산벌의 신라군' },
    { ids: ['chunchu', 'munmu'], name: '아버지와 아들' },
    { ids: ['jinheung', 'isabu'], name: '진흥왕과 그의 장군' },
    { ids: ['munmu', 'bogo'], name: '바다를 지킨 두 사람' },
    { ids: ['uija', 'gyebaek'], name: '백제의 마지막 임금과 장군' },
    { ids: ['geunchogo', 'uija'], name: '백제의 전성기와 마지막' },
    { ids: ['geunchogo', 'jumong'], name: '온조의 아버지와 온조의 후손' },
    { ids: ['gwanggaeto', 'jangsu'], name: '아버지와 아들' },
    { ids: ['jumong', 'gwanggaeto'], name: '고구려를 세운 왕과 넓힌 왕' },
    { ids: ['gaesomun', 'manchun'], name: '당나라를 막아선 두 사람' },
    { ids: ['gaesomun', 'eulji'], name: '수나라와 당나라를 막은 장군' },
    { ids: ['ondal', 'eulji'], name: '영양왕 때의 두 장군' },
  ];
  PK.partyBonds = (ids) => PK.BONDS.filter((b) => b.ids.every((id) => ids.indexOf(id) >= 0));

  // 누적 경험치 → 레벨(1~10)
  PK.HERO_XP = [0, 65, 279, 653, 1196, 1910, 2800, 3869, 5121, 6557];
  PK.heroLevel = function (xp) {
    let l = 1;
    for (let i = 0; i < PK.HERO_XP.length; i++) if (xp >= PK.HERO_XP[i]) l = i + 1;
    return l;
  };
  PK.heroStatMul = (lvl) => 1 + 0.16 * (lvl - 1);
  PK.heroSkillMul = (lvl) => 1 + 0.25 * (lvl - 1);
  PK.stageXp = (sid) => 50 + 22 * sid;
  PK.XP_REST = 0.25; // 출전하지 않은 무사가 나눠 받는 경험치의 몫(출전한 무사는 저마다 전부 받는다)

  /* ── 주문 ─────────────────────────────────────────────────── */
  PK.SPELLS = {
    meteor: { name: '불벼락', key: '1', color: '#ff7043', cd: 45, radius: 78, dmg: [160, 220], delay: 0.55,
      desc: '문두루 비법으로 지정한 곳에 불벼락을 내린다. 공중 적도 맞는다.' },
    reinf: { name: '증원군', key: '2', color: '#7fb2ff', cd: 14, count: 2, hp: 60, dmg: [3, 6], armor: 0, dur: 18,
      desc: '길 위에 낭도를 불러 잠시 적을 막는다.' },
  };
  PK.SPELL_ORDER = ['meteor', 'reinf'];
  // 주문은 스테이지가 올라갈수록 함께 강해진다
  PK.spellScale = (sid) => 1 + 0.11 * (sid - 1);
})();
