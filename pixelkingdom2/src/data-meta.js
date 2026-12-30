/*
 * data-meta.js — 난이도 · 열리는 순서 · 별 업그레이드 · 무사 · 주문 · 호족의 성
 */
(function () {
  const PK = (window.PK = window.PK || {});

  PK.DIFFS = {
    easy: { name: '쉬움', hp: 0.72, desc: '적 체력 -28%' },
    normal: { name: '보통', hp: 1, desc: '기본 난이도' },
    hard: { name: '어려움', hp: 1.2, desc: '적 체력 +20%' },
  };

  /* ── 열리는 순서: 그 판부터 쓸 수 있게 되는 것 ─────────────
   *   s 는 안에서 세는 판 번호다. 첫 판이 1이고, 기획의 n번이 n+1이다(화면에는 PK.stageLabel 로 「첫 판」「1번」…). */
  PK.UNLOCKS = [
    { s: 1, towers: { arrow: 2, barracks: 2 }, hero: true, note: '궁수탑 · 병영 · 무사 「대조영」' },
    { s: 2, towers: { mage: 2 }, spells: ['reinf'], note: '법사탑 · 증원군 · 무사 고르기' },
    { s: 3, towers: { bomb: 2 }, spells: ['meteor'], note: '투석기 · 불화살 비' },
    { s: 4, towers: { arrow: 3, barracks: 3 }, note: '호족의 성 · 궁수탑 · 병영 3단계' },
    { s: 5, towers: { mage: 3, bomb: 3 }, note: '법사탑 · 투석기 3단계' },
    // 특화는 2장부터 한 판에 하나씩 연다(SEASON2-BUILD.md 4). 탑마다 하나씩 먼저 열고, 나머지 넷은 3장에서 하나씩 연다.
    { s: 8, specs: ['ballista'], note: '특화 「큰 쇠뇌」 · 무사 「유금필」' },
    { s: 9, specs: ['bell'], note: '특화 「큰 종」 · 옛 영웅 「김유신」' },
    { s: 10, specs: ['oil'], note: '특화 「기름 항아리」 · 무사 「박술희」' },
    { s: 11, specs: ['cavalry'], note: '특화 「기병대」' },
    { s: 12, note: '옛 영웅 「계백」' },
    { s: 14, specs: ['firearrow'], note: '특화 「불화살」 · 무사 「박수경」' },
    { s: 15, specs: ['lantern'], note: '특화 「연등」' },
    { s: 16, specs: ['volley'], note: '특화 「연달아 던지기」 · 옛 영웅 「연개소문」' },
    { s: 17, specs: ['archers'], note: '특화 「활 든 군사」 · 무사 「김선평」' },
    { s: 18, note: '옛 영웅 「을지문덕」' },
    { s: 19, note: '무사 「대광현」' },
    { s: 21, note: '무사 「견훤」' },
    { s: 22, note: '무사 「경순왕」' },
    { s: 24, note: '옛 영웅 「광개토대왕」' },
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
      { cost: 1, name: '멀리 닿는 법술', desc: '법사 계열 사거리 +8%', fx: [['mage.range', 'mul', 1.08]] },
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
    barracks: { name: '군사 조련', color: '#c6a35a', items: [
      { cost: 1, name: '튼튼한 갑옷', desc: '병사 체력 +15%', fx: [['barracks.hp', 'mul', 1.15]] },
      { cost: 1, name: '검술 훈련', desc: '병사 피해 +15%', fx: [['barracks.dmg', 'mul', 1.15]] },
      { cost: 2, name: '빠른 보충', desc: '병사 부활 시간 -25%', fx: [['barracks.respawn', 'mul', 0.75]] },
      { cost: 2, name: '쇠 방패', desc: '병사 방어 +10%p', fx: [['barracks.armor', 'add', 0.1]] },
      { cost: 3, name: '정예 군사', desc: '병사 체력 +20%, 병영 비용 -10%', fx: [['barracks.hp', 'mul', 1.2], ['barracks.cost', 'mul', 0.9]] },
    ] },
    royal: { name: '송악의 살림', color: '#f4c430', items: [
      { cost: 1, name: '전쟁 자금', desc: '시작 골드 +40', fx: [['startGold', 'add', 40]] },
      { cost: 1, name: '거센 불화살', desc: '불화살 비 피해 +25%', fx: [['meteor.dmg', 'mul', 1.25]] },
      { cost: 2, name: '든든한 뒷받침', desc: '무사 능력 +10%', fx: [['hero.power', 'mul', 1.1]] },
      { cost: 2, name: '빠른 전령', desc: '주문 재사용 시간 -15%', fx: [['spellCd', 'mul', 0.85]] },
      { cost: 3, name: '하나 되려는 뜻', desc: '불화살 비 피해 +25%, 무사 능력 +15%', fx: [['meteor.dmg', 'mul', 1.25], ['hero.power', 'mul', 1.15]] },
    ] },
    // 앞의 두 단계는 수를, 뒤의 세 단계는 능력을 올린다. 다 사면 한 명의 능력은 체력·피해 ×1.5
    reinf: { name: '증원군 강화', color: '#6fd3c0', items: [
      { cost: 1, name: '군사 셋', desc: '증원군 +1명 (모두 3명)', fx: [['reinf.count', 'add', 1]] },
      { cost: 1, name: '군사 넷', desc: '증원군 +1명 (모두 4명)', fx: [['reinf.count', 'add', 1]] },
      { cost: 2, name: '단련된 몸', desc: '증원군 체력 +25%', fx: [['reinf.hp', 'mul', 1.25]] },
      { cost: 2, name: '벼린 창날', desc: '증원군 피해 +25%', fx: [['reinf.dmg', 'mul', 1.25]] },
      { cost: 3, name: '정예 증원군', desc: '증원군 체력·피해 +20%', fx: [['reinf.power', 'mul', 1.2]] },
    ] },
  };
  PK.UPGRADE_ORDER = ['arrow', 'mage', 'bomb', 'barracks', 'royal', 'reinf'];
  // 업그레이드 창에 늘어놓는 순서. UPGRADE_ORDER 는 밸런스 봇이 별을 쓰는 순서라 바꾸지 않는다(바꾸면 판마다 봇의 업그레이드가 달라진다)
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

  /* ── 무사 ──────────────────────────────────────────────────────────────
   *   시즌 2는 있던 사람이 살아 있던 때에만 나온다(SEASON2-PLAN.md 「함께하는 때」).
   *   unlockAfter : 이 판(안에서 세는 번호)을 끝내면 합류한다. 0 = 처음부터.
   *   until       : 이 판까지만 함께한다(떠난 뒤에도 지나온 판을 다시 할 때는 고를 수 있다). 없으면 끝까지.
   *   heir        : 떠날 때(until 판을 처음 끝냈을 때) 쌓은 경험치를 한 번 물려받는 무사.
   *   old         : 시즌 1의 옛 영웅. 이야기 밖의 덤이라 「함께하는 때」를 받지 않는다. 수치·기술·그림은 시즌 1 그대로다.
   *   lord        : 사람을 잘 얻는다 — 호족의 성 앞에 서 있어야 하는 시간이 짧다.
   *   sway        : 알아보는 병사가 있다(견훤만) — 둘레 radius 안의 후백제 병사가 every 초마다 하나씩 창을 내려놓고 떠난다.
   *   from 나라 / rank 왕·장군 / line 한 줄 소개 / role 싸우는 방식 / look 도형으로 그릴 때의 차림
   *   skills[].id 는 아이콘과 소리의 종류다(여러 무사가 같은 것을 쓴다).
   *   skills[].kind: aoe 둘레나 가리킨 곳을 친다 · guard 아군을 돌본다 · haste 빨라진다 ·
   *     turn 귀순(왕건만): radius 안에서 체력이 below 아래로 떨어진 병사를 n 명까지 dur 초 동안 한편으로 만든다. keep 은 그때 되찾는 체력의 몫
   *   왕건의 수치는 밸런스 측정(tools/sim.js)의 기준이라 건드리지 않는다(시즌 1의 김유신과 같다).
   *   startLevel  : 합류할 때의 레벨. 그때쯤의 왕건보다 하나 낮게 둔다(옛 영웅도 같다 — 늦게 열리는데 레벨 1이면 쓸 수가 없다).
   *   견훤은 적장(data-enemies.js 의 gyeonhwon)과 이름표가 같다. 적은 PK.ENEMIES, 무사는 PK.HEROES 에서 찾으므로 섞이지 않는다. */
  PK.HEROES = {
    /* ── 발해 (첫 판에서만) ── */
    daejoyeong: {
      name: '대조영', from: '발해', rank: '왕', line: '698년 발해를 세운 임금', role: '가까이서 버틴다', color: '#e8a15a', unlockAfter: 0, until: 1, startLevel: 1,
      look: { base: 'pent', hand: 'bigblade', head: 'feather' },
      desc: '고구려 사람들을 이끌고 새 나라를 세운 임금. 첫 판에서만 함께한다.',
      base: { hp: 300, dmg: [13, 19], armor: 0.3, cd: 1.0, speed: 95, aggro: 85 },
      skills: [
        { id: 'smash', name: '고개 매복', lvl: 1, cd: 12, kind: 'aoe', self: true, radius: 78, dmg: [45, 70], type: 'physical', stun: 0.8,
          desc: '고갯길에 숨어 있다가 덮친다. 둘레의 적을 치고 잠깐 멈춰 세운다.' },
      ],
    },

    /* ── 고려 ── */
    wanggeon: {
      name: '왕건', from: '고려', rank: '왕', line: '고려를 세운 임금. 처음에는 궁예의 장수였다', role: '가까이서 버틴다', color: '#f2b441', unlockAfter: 1, startLevel: 1, lord: true,
      look: { base: 'shield', hand: 'sword', back: 'sail' },
      desc: '송악에서 자란 바다의 장수. 길목에 세워 두면 든든하다. 사람의 마음을 잘 얻어서 호족의 성을 빨리 한편으로 만든다.',
      base: { hp: 300, dmg: [13, 19], armor: 0.3, cd: 1.0, speed: 95, aggro: 85 },
      skills: [
        { id: 'smash', name: '앞장서기', lvl: 1, cd: 12, kind: 'aoe', self: true, radius: 78, dmg: [45, 70], type: 'physical', stun: 1.0,
          desc: '맨 앞에 나서서 둘레의 적을 치고 1초 멈춰 세운다.' },
        { id: 'crown', name: '귀순', lvl: 4, cd: 26, kind: 'turn', radius: 110, below: 0.5, n: 3, dur: 16, keep: 0.5,
          desc: '힘이 빠진 둘레의 적 병사 셋이 창을 돌려 16초 동안 한편이 된다.' },
      ],
    },
    sungyeom: {
      name: '신숭겸', from: '고려', rank: '장군', line: '왕건을 임금으로 세운 장수', role: '가까이서 빠르게 벤다', color: '#8ecbff', unlockAfter: 4, until: 13, heir: 'wanggeon', startLevel: 2,
      look: { base: 'shield', hand: 'bigblade', head: 'crest' },
      desc: '빠르고 매섭게 벤다. 왕건보다 덜 튼튼하다.',
      base: { hp: 250, dmg: [19, 27], armor: 0.2, cd: 0.85, speed: 100, aggro: 85 },
      skills: [
        { id: 'cleave', name: '앞장 돌격', lvl: 1, cd: 11, kind: 'aoe', self: true, radius: 72, dmg: [70, 100], type: 'physical', slow: { f: 0.6, dur: 2 },
          desc: '크게 휘둘러 둘레의 적을 베고 느리게 한다.' },
        { id: 'resolve', name: '굳은 마음', lvl: 4, cd: 26, kind: 'haste', mul: 2.2, dur: 6,
          desc: '6초 동안 칼이 크게 빨라진다.' },
      ],
    },
    jigyeom: {
      name: '복지겸', from: '고려', rank: '장군', line: '왕건을 임금으로 세운 장수', role: '가까이서 지킨다', color: '#5ad1a0', unlockAfter: 5, startLevel: 2,
      look: { base: 'shield', hand: 'spear', back: 'lantern' },
      desc: '수상한 낌새를 먼저 알아채는 장수. 적 무리를 멈춰 세우고 아군을 돌본다.',
      base: { hp: 280, dmg: [15, 22], armor: 0.25, cd: 0.95, speed: 96, aggro: 85 },
      skills: [
        { id: 'roar', name: '수상한 기척', lvl: 1, cd: 14, kind: 'aoe', self: true, radius: 88, dmg: [30, 45], type: 'physical', stun: 1.5,
          desc: '"거기 누구냐!" 둘레의 적이 1.5초 동안 멈춰 선다.' },
        { id: 'guard', name: '지키는 마음', lvl: 4, cd: 26, kind: 'guard', heal: 0.45, radius: 130, allyHeal: 0.5, armor: 0.3, dur: 7,
          desc: '자신과 둘레의 아군을 돌보고 7초 동안 방어를 높인다.' },
      ],
    },

    yugeumpil: {
      name: '유금필', from: '고려', rank: '장군', line: '고려가 선 뒤의 으뜸 장수', role: '말을 달려 가장 빠르다', color: '#ff9b6b', unlockAfter: 7, startLevel: 3,
      look: { base: 'shield', hand: 'spear', back: 'banner' },
      desc: '말을 타고 싸움터를 가장 빨리 누빈다. 돌격으로 적 무리를 휩쓴다.',
      base: { hp: 275, dmg: [18, 26], armor: 0.3, cd: 0.9, speed: 128, aggro: 100 },
      skills: [
        { id: 'charge', name: '기병 돌격', lvl: 1, cd: 12, kind: 'aoe', self: true, radius: 92, dmg: [80, 115], type: 'physical',
          desc: '말을 몰아 둘레의 적을 들이받는다. 큰 피해를 준다.' },
        { id: 'resolve', name: '앞장선 장수', lvl: 4, cd: 26, kind: 'haste', mul: 2.2, dur: 6,
          desc: '6초 동안 창이 크게 빨라진다.' },
      ],
    },
    sulhui: {
      name: '박술희', from: '고려', rank: '장군', line: '궁예를 지키다가 왕건을 따른 장수', role: '가장 튼튼하다. 느리다', color: '#9ab86a', unlockAfter: 9, startLevel: 4,
      look: { base: 'shield', hand: 'axe', size: 1.15 },
      desc: '큰 도끼를 든 든든한 장수. 걸음은 느리지만 좀처럼 쓰러지지 않는다.',
      base: { hp: 380, dmg: [15, 22], armor: 0.4, cd: 1.15, speed: 80, aggro: 85 },
      skills: [
        { id: 'smash', name: '큰 도끼', lvl: 1, cd: 13, kind: 'aoe', self: true, radius: 75, dmg: [60, 90], type: 'physical', stun: 1.2,
          desc: '도끼를 내리쳐 둘레의 적을 치고 1.2초 멈춰 세운다.' },
        { id: 'guard', name: '버티기', lvl: 4, cd: 26, kind: 'guard', heal: 0.6, radius: 110, allyHeal: 0.2, armor: 0.35, dur: 8,
          desc: '이를 악물고 버틴다. 자신을 크게 돌보고 8초 동안 방어를 높인다.' },
      ],
    },
    sugyeong: {
      name: '박수경', from: '고려', rank: '장군', line: '조물성에서 홀로 이긴 장수', role: '가까이서 고르게 싸운다', color: '#7fc7d9', unlockAfter: 13, startLevel: 5,
      look: { base: 'shield', hand: 'sword', head: 'band' },
      desc: '세 군대 가운데 혼자 이긴 적이 있는 장수. 치기도 버티기도 고르게 잘한다.',
      base: { hp: 285, dmg: [16, 23], armor: 0.28, cd: 0.95, speed: 97, aggro: 85 },
      skills: [
        { id: 'cleave', name: '홀로 버티기', lvl: 1, cd: 12, kind: 'aoe', self: true, radius: 80, dmg: [70, 100], type: 'physical', slow: { f: 0.55, dur: 2.5 },
          desc: '에워싼 적을 크게 베고 느리게 한다.' },
        { id: 'guard', name: '물러서지 않기', lvl: 4, cd: 26, kind: 'guard', heal: 0.5, radius: 120, allyHeal: 0.4, armor: 0.3, dur: 7,
          desc: '자신과 둘레의 아군을 돌보고 7초 동안 방어를 높인다.' },
      ],
    },
    seonpyeong: {
      name: '김선평', from: '고려', rank: '성주', line: '고창 사람들을 이끈 성주', role: '아군을 돕는다', color: '#d8b26a', unlockAfter: 16, startLevel: 6,
      look: { base: 'shield', hand: 'scroll', head: 'hat' },
      desc: '고창의 성주. 칼솜씨는 여느 장수만 못하지만 고을 사람들과 함께 아군을 크게 돕는다.',
      base: { hp: 260, dmg: [12, 18], armor: 0.25, cd: 1.0, speed: 94, aggro: 85 },
      skills: [
        { id: 'volley', name: '성문 열기', lvl: 1, cd: 14, kind: 'aoe', range: 240, radius: 80, dmg: [85, 125], type: 'physical',
          desc: '성문이 열리고, 가리킨 곳에 고을 사람들의 화살이 쏟아진다.' },
        { id: 'guard', name: '고을의 힘', lvl: 4, cd: 28, kind: 'guard', heal: 0.35, radius: 170, allyHeal: 0.6, armor: 0.3, dur: 8,
          desc: '넓은 곳의 아군을 크게 돌보고 8초 동안 방어를 높인다.' },
      ],
    },

    /* ── 발해 사람 (934년 고려로 내려온다) ── */
    gwanghyeon: {
      name: '대광현', from: '발해', rank: '세자', line: '사람들을 이끌고 고려로 온 발해의 세자', role: '멀리서 활을 쏜다', color: '#a99be8', unlockAfter: 18, startLevel: 7,
      look: { base: 'pent', hand: 'bigbow', head: 'feather' },
      desc: '거란에 나라를 잃고 고려로 온 발해의 세자. 멀리서 활을 쏘고 몸은 약하다.',
      base: { hp: 195, dmg: [6, 9], armor: 0.05, cd: 1.0, speed: 95, aggro: 34,
        ranged: { range: 185, dmg: [20, 30], cd: 0.9, type: 'physical', ps: 620 } },
      skills: [
        { id: 'focus', name: '발해의 활', lvl: 1, cd: 14, kind: 'aoe', range: 260, radius: 45, dmg: [170, 240], type: 'physical',
          desc: '가리킨 좁은 곳에 큰 활을 쏜다. 아주 큰 피해를 준다.' },
        { id: 'volley', name: '연달아 쏘기', lvl: 4, cd: 26, kind: 'haste', mul: 2.2, dur: 6,
          desc: '6초 동안 활을 아주 빠르게 쏜다.' },
      ],
    },

    /* ── 후백제 (935년 나주를 거쳐 고려로 온다) ── */
    gyeonhwon: {
      name: '견훤', from: '후백제', rank: '왕', line: '후백제를 세운 임금. 아들에게 쫓겨나 왕건에게 왔다', role: '가까이서 세게 친다', color: '#e0b23a', unlockAfter: 20, startLevel: 8,
      sway: { radius: 130, every: 8 },
      look: { base: 'diamond', hand: 'spear', head: 'crown' },
      desc: '왕건 편에 서서, 자기가 세운 나라와 마주한 임금. 견훤을 알아본 후백제 병사는 창을 내려놓는다.',
      base: { hp: 290, dmg: [20, 28], armor: 0.25, cd: 0.95, speed: 94, aggro: 90 },
      skills: [
        { id: 'cleave', name: '큰 창', lvl: 1, cd: 12, kind: 'aoe', self: true, radius: 95, dmg: [80, 115], type: 'physical',
          desc: '큰 창을 크게 휘둘러 넓은 둘레의 적을 친다.' },
        { id: 'roar', name: '호령', lvl: 4, cd: 26, kind: 'aoe', self: true, radius: 110, dmg: [20, 30], type: 'physical', stun: 1.8,
          desc: '"나를 모르느냐!" 둘레의 모든 적이 1.8초 동안 얼어붙는다.' },
      ],
    },

    /* ── 신라 (935년 나라를 고려에 넘긴다) ── */
    gyeongsun: {
      name: '경순왕', from: '신라', rank: '왕', line: '싸우지 않고 천 년의 나라를 고려에 넘긴 임금', role: '아군을 크게 돕는다', color: '#e58fb8', unlockAfter: 21, startLevel: 8,
      look: { base: 'hex', hand: 'scroll', head: 'crown' },
      desc: '백성이 더 다치지 않게 하려고 나라를 넘긴 임금. 싸움은 약하지만 아군을 누구보다 크게 돕는다.',
      base: { hp: 250, dmg: [11, 16], armor: 0.22, cd: 1.0, speed: 94, aggro: 85 },
      skills: [
        { id: 'crown', name: '천 년의 깃발', lvl: 1, cd: 14, kind: 'aoe', range: 250, radius: 95, dmg: [70, 100], type: 'magic', slow: { f: 0.4, dur: 4 },
          desc: '가리킨 곳에 신라의 깃발을 세운다. 적이 4초 동안 크게 느려진다.' },
        { id: 'guard', name: '백성을 돌봄', lvl: 4, cd: 26, kind: 'guard', heal: 0.4, radius: 190, allyHeal: 0.8, armor: 0.35, dur: 9,
          desc: '아주 넓은 곳의 아군을 크게 돌보고 9초 동안 방어를 높인다.' },
      ],
    },

    /* ── 태봉 (1장에서만) ── */
    gungye: {
      name: '궁예', from: '태봉', rank: '왕', line: '901년 송악에서 나라를 세운 임금', role: '멀리서 법술을 쓴다', color: '#b36bff', unlockAfter: 1, until: 6, heir: 'wanggeon', startLevel: 1,
      look: { base: 'round', hand: 'orb', head: 'patch' },
      desc: '왕건이 섬기던 임금. 한쪽 눈을 가렸다. 멀리서 법술로 싸우고 몸은 약하다.',
      base: { hp: 185, dmg: [5, 8], armor: 0.05, cd: 1.0, speed: 93, aggro: 34,
        ranged: { range: 165, dmg: [19, 28], cd: 1.1, type: 'magic', splash: 34, ps: 440 } },
      skills: [
        { id: 'fireball', name: '꿰뚫어 보는 눈', lvl: 1, cd: 15, kind: 'aoe', range: 250, radius: 85, dmg: [100, 145], type: 'magic', slow: { f: 0.5, dur: 3 },
          desc: '가리킨 곳의 적을 치고 느리게 한다.' },
        { id: 'guard', name: '미륵의 설법', lvl: 4, cd: 28, kind: 'guard', heal: 0.3, radius: 160, allyHeal: 0.5, armor: 0.3, dur: 8,
          desc: '넓은 곳의 아군을 돌보고 8초 동안 방어를 높인다.' },
      ],
    },

    /* ── 옛 영웅 5명 (시즌 1의 수치 · 기술 · 그림 그대로. 이야기 밖의 덤이라 「옛 영웅」 칸에 따로 보인다. 7번 뒤부터 한 명씩 열린다) ── */
    yushin: {
      name: '김유신', from: '신라', rank: '장군', line: '삼국 통일의 주역', role: '근접 방어', color: '#f4c430', unlockAfter: 8, startLevel: 3, old: true,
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
    gyebaek: {
      name: '계백', from: '백제', rank: '장군', line: '황산벌에서 5천 결사대로 싸우다 전사', role: '근접 공격', color: '#e06aa6', unlockAfter: 11, startLevel: 5, old: true,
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
    gaesomun: {
      name: '연개소문', from: '고구려', rank: '장군', line: '당나라의 침입을 막아낸 대막리지', role: '근접 광역', color: '#ff8a3c', unlockAfter: 15, startLevel: 6, old: true,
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
      name: '을지문덕', from: '고구려', rank: '장군', line: '살수대첩에서 수나라 대군을 격파', role: '원거리 광역 법술', color: '#c084fc', unlockAfter: 17, startLevel: 7, old: true,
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
    gwanggaeto: {
      name: '광개토대왕', from: '고구려', rank: '왕', line: '만주와 한강 이북까지 영토를 넓힌 정복 군주', role: '근접 기마', color: '#f25f4c', unlockAfter: 23, startLevel: 9, old: true,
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
  };
  // 합류하는 순서
  PK.HERO_ORDER = Object.keys(PK.HEROES).sort((a, b) => PK.HEROES[a].unlockAfter - PK.HEROES[b].unlockAfter);
  PK.HERO_MAIN = 'wanggeon'; // 처음 데리고 나가는 무사이자 밸런스의 기준
  PK.NATIONS = ['고려', '태봉', '발해', '후백제', '신라'];
  // 무사를 늘어놓는 칸: 나라별, 그리고 이야기 밖의 덤인 「옛 영웅」 칸(SEASON2-PLAN.md 「옛 영웅 5명」)
  PK.OLD_GROUP = '옛 영웅';
  PK.OLD_NOTE = '시대를 넘어 온 옛 영웅입니다. 이야기에는 나오지 않습니다.';
  PK.HERO_GROUPS = PK.NATIONS.concat([PK.OLD_GROUP]);
  PK.heroGroup = (id) => (PK.HEROES[id].old ? PK.OLD_GROUP : PK.HEROES[id].from);
  PK.HERO_RESPAWN = 15;
  // 그 판에 데리고 나갈 수 있는 무사인가(합류했는지는 저장이 따로 본다 — Save.heroUnlocked).
  //   판에 정해진 무사가 있으면 그 무사만. 옛 영웅은 때를 가리지 않는다.
  //   그 밖에는 합류한 다음 판부터 떠나는 판까지만(지나온 판을 다시 할 때도 같다).
  PK.heroAllowed = function (id, sid) {
    const H = PK.HEROES[id], st = PK.stageById(sid);
    if (!H) return false;
    if (st && st.hero) return st.hero === id;
    if (H.old) return true;
    return sid > (H.unlockAfter || 0) && (!H.until || sid <= H.until);
  };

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

  /* ── 주문 ─────────────────────────────────────────────────── */
  PK.SPELLS = {
    meteor: { name: '불화살 비', key: '1', color: '#ff7043', cd: 45, radius: 78, dmg: [160, 220], delay: 0.55,
      desc: '가리킨 곳에 불화살을 퍼붓는다. 적이 뭉친 곳에 쓴다.' },
    reinf: { name: '증원군', key: '2', color: '#7fb2ff', cd: 14, count: 2, hp: 60, dmg: [3, 6], armor: 0, dur: 18,
      desc: '길 위에 군사를 불러 잠시 적을 막는다.' },
  };
  PK.SPELL_ORDER = ['meteor', 'reinf'];
  // 주문은 판이 올라갈수록 함께 강해진다
  PK.spellScale = (sid) => 1 + 0.11 * (sid - 1);

  /* ── 호족의 성 (시즌 2의 새 전략 「사람을 얻는다」) ───────────
   *   어느 편도 아닌 성을 예물(골드)이나 무사로 견훤보다 먼저 얻는다. 값과 때는 SEASON2-BUILD.md 5.
   *   gift 예물의 값(궁수탑 1단계 둘) / talk 무사가 서 있어야 하는 초(lord 는 왕건처럼 사람을 잘 얻는 무사)
   *   hold 성의 버티는 힘(성을 치는 군사 하나가 닿을 때마다 1씩 준다) / raid 한 번에 오는 성을 치는 군사의 수
   *   retake·retalk 넘어간 성을 되찾는 값과 시간 / share 넘어간 성에서 웨이브마다 더 나오는 적(그 웨이브 예산의 몫) */
  PK.CASTLE = { gift: 150, talk: 18, talkLord: 10, hold: 3, raid: 4, retake: 225, retalk: 30, retalkLord: 18, share: 0.2 };
})();
