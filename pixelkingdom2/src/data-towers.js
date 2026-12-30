/*
 * data-towers.js — 아군(왕건의 군대)의 탑 4종(1~3단계)
 *   탑의 값과 수치는 시즌 1과 같다(밸런스 도구가 이 수치 위에서 맞춰져 있다).
 *   최종 특화 8종은 시즌 2의 것으로 새로 짰다(SEASON2-BUILD.md 4). 2장부터 한 판에 하나씩 열린다(data-meta.js PK.UNLOCKS).
 *   비용: 쓸모가 큰 것일수록 비싸게, 그리고 같은 값이 하나도 없게 둔다(병영 < 궁수탑 < 법사탑 < 투석기).
 *         값을 고친 뒤에는 node tools/sim.js --tune 으로 적 체력·수입을 다시 맞춘다.
 *   dmgType: physical(갑옷에 막힘) / magic(법술 — 법술 저항에 막힘)
 *   air: 공중 적 공격 가능 여부
 */
(function () {
  const PK = (window.PK = window.PK || {});

  PK.TOWERS = {
    arrow: {
      name: '궁수탑', color: '#4aa3ff', kind: 'ranged', dmgType: 'physical', air: true, proj: 'arrow',
      desc: '빠르게 쏜다. 갑옷 입은 적에게는 약하다.',
      tiers: [
        { cost: 75, range: 130, dmg: [4, 7], cd: 0.8, ps: 520 },
        { cost: 115, range: 145, dmg: [9, 14], cd: 0.7, ps: 560 },
        { cost: 165, range: 160, dmg: [17, 25], cd: 0.6, ps: 600 },
      ],
      specs: ['ballista', 'firearrow'],
    },
    barracks: {
      name: '병영', color: '#c6a35a', kind: 'barracks',
      desc: '군사 셋이 길을 막고 싸운다. 쓰러져도 다시 나온다.',
      tiers: [
        { cost: 60, range: 130, count: 3, hp: 50, dmg: [1, 3], armor: 0, scd: 1.0, respawn: 10 },
        { cost: 85, range: 135, count: 3, hp: 100, dmg: [3, 6], armor: 0.15, scd: 1.0, respawn: 10 },
        { cost: 125, range: 140, count: 3, hp: 160, dmg: [6, 11], armor: 0.3, scd: 1.0, respawn: 10 },
      ],
      specs: ['cavalry', 'archers'],
    },
    mage: {
      name: '법사탑', color: '#b36bff', kind: 'ranged', dmgType: 'magic', air: true, proj: 'bolt',
      desc: '법사의 법술은 갑옷을 무시한다. 강한 한 방. 느리다.',
      tiers: [
        { cost: 100, range: 115, dmg: [10, 18], cd: 1.5, ps: 440 },
        { cost: 150, range: 125, dmg: [24, 40], cd: 1.5, ps: 460 },
        { cost: 220, range: 135, dmg: [44, 72], cd: 1.5, ps: 480 },
      ],
      specs: ['bell', 'lantern'],
    },
    bomb: {
      name: '투석기', color: '#f0923e', kind: 'ranged', dmgType: 'physical', air: false, proj: 'shell',
      desc: '큰 돌을 던져 여럿을 한꺼번에 때린다. 느리다.',
      tiers: [
        { cost: 130, range: 140, dmg: [8, 15], cd: 3.0, ps: 330, splash: 55 },
        { cost: 180, range: 150, dmg: [20, 36], cd: 3.0, ps: 340, splash: 60 },
        { cost: 260, range: 160, dmg: [40, 70], cd: 3.0, ps: 350, splash: 65 },
      ],
      specs: ['oil', 'volley'],
    },
  };
  PK.TOWER_ORDER = ['arrow', 'barracks', 'mage', 'bomb'];
  // 건설 창과 도감에 늘어놓는 순서: 싼 것부터. TOWER_ORDER 는 밸런스 봇과 그림 도구가 쓰는 순서라 바꾸지 않는다(바꾸면 봇의 선택이 달라진다)
  PK.BUILD_ORDER = ['barracks', 'arrow', 'mage', 'bomb'];

  /* 최종 특화(4단계). 3단계 탑에서 둘 중 하나를 고른다.
   *   시즌 1에 있던 장치를 다르게 짝지었고, 「연등」의 힘 빼기(weak)만 새로 넣었다. 화약은 쓰지 않는다(뒤 시즌의 몫).
   *   line  : 한 발이 과녁 뒤로 곧게 나아가며 줄지어 선 적을 꿰뚫는다 { n 맞는 수, w 화살길의 너비 }
   *   nova  : 탑 둘레(사거리 안)의 모든 적에게 한꺼번에 닿는다
   *   fx    : burn 불이 붙어 계속 탄다 / stun 멈춘다 / weak 힘이 빠져 군사를 덜 아프게 친다
   *   병영  : speed·aggro 군사의 빠르기와 쫓아가는 거리 / troop 군사의 차림 / ranged 붙지 않은 적에게 활을 쏜다 */
  PK.SPECS = {
    ballista: {
      base: 'arrow', name: '큰 쇠뇌', color: '#2f6fd6', cost: 255,
      range: 200, dmg: [80, 115], cd: 2.2, instant: true, line: { n: 3, w: 16 },
      desc: '굵은 화살 한 발이 줄지어 선 적 셋을 꿰뚫는다. 멀리 쏘지만 느리다.',
    },
    firearrow: {
      base: 'arrow', name: '불화살', color: '#ff7a45', cost: 235,
      range: 170, dmg: [10, 14], cd: 0.28, ps: 700, splash: 28, fx: { burn: { dps: 9, dur: 3 } },
      desc: '쉴 새 없이 쏜다. 맞은 곳 둘레에 불이 붙어 계속 탄다.',
    },
    cavalry: {
      base: 'barracks', name: '기병대', color: '#e0a04a', cost: 200,
      range: 190, count: 2, hp: 330, dmg: [18, 27], armor: 0.35, scd: 0.9, respawn: 12, speed: 150, aggro: 105, troop: 'rider',
      desc: '말 탄 군사 둘이 넓은 곳을 달려가 적을 붙잡는다. 모이는 곳도 멀리 옮길 수 있다.',
    },
    archers: {
      base: 'barracks', name: '활 든 군사', color: '#7fb86a', cost: 210,
      range: 145, count: 3, hp: 200, dmg: [10, 15], armor: 0.25, scd: 1.0, respawn: 10, troop: 'archer',
      ranged: { range: 120, dmg: [14, 20], cd: 1.2 },
      desc: '길을 막으면서 활도 쏜다. 붙어 싸우지 않을 때는 가까운 적을 쏜다.',
    },
    bell: {
      base: 'mage', name: '큰 종', color: '#d9b64a', cost: 290,
      range: 120, dmg: [30, 46], cd: 3.0, nova: true, fx: { stun: 0.7 },
      desc: '종을 울리면 둘레의 적이 모두 잠깐 멈춘다. 갑옷도 소용없다.',
    },
    lantern: {
      base: 'mage', name: '연등', color: '#ff9fc0', cost: 290,
      range: 150, dmg: [65, 105], cd: 1.5, ps: 500, fx: { weak: { f: 0.5, dur: 4 } },
      desc: '등불에 맞은 적은 4초 동안 힘이 빠져서 군사를 덜 아프게 친다.',
    },
    oil: {
      base: 'bomb', name: '기름 항아리', color: '#b5651d', cost: 345,
      range: 170, dmg: [45, 70], cd: 3.0, ps: 350, splash: 85, fx: { burn: { dps: 16, dur: 4 } },
      desc: '기름 항아리가 넓게 터지고 불이 붙어 계속 탄다.',
    },
    volley: {
      base: 'bomb', name: '연달아 던지기', color: '#c9c2b0', cost: 335,
      range: 160, dmg: [28, 44], cd: 1.0, ps: 420, splash: 42, air: true,
      desc: '작은 돌을 빠르게 연달아 던진다. 하늘을 나는 적도 맞힌다.',
    },
  };
})();
