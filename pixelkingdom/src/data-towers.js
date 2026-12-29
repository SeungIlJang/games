/*
 * data-towers.js — 아군(신라 → 통일신라)의 탑 4종(1~3단계) + 최종 특화 8종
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
      desc: '빠르게 쏜다. 공중 공격 가능. 갑옷에는 약하다.',
      tiers: [
        { cost: 75, range: 130, dmg: [4, 7], cd: 0.8, ps: 520 },
        { cost: 115, range: 145, dmg: [9, 14], cd: 0.7, ps: 560 },
        { cost: 165, range: 160, dmg: [17, 25], cd: 0.6, ps: 600 },
      ],
      specs: ['sniper', 'rapid'],
    },
    barracks: {
      name: '병영', color: '#c6a35a', kind: 'barracks',
      desc: '신라 낭도 셋이 길을 막고 싸운다. 쓰러져도 다시 나온다.',
      tiers: [
        { cost: 60, range: 130, count: 3, hp: 50, dmg: [1, 3], armor: 0, scd: 1.0, respawn: 10 },
        { cost: 85, range: 135, count: 3, hp: 100, dmg: [3, 6], armor: 0.15, scd: 1.0, respawn: 10 },
        { cost: 125, range: 140, count: 3, hp: 160, dmg: [6, 11], armor: 0.3, scd: 1.0, respawn: 10 },
      ],
      specs: ['paladin', 'berserk'],
    },
    mage: {
      name: '법사탑', color: '#b36bff', kind: 'ranged', dmgType: 'magic', air: true, proj: 'bolt',
      desc: '법사의 법술은 갑옷을 무시한다. 강한 한 방. 느리다.',
      tiers: [
        { cost: 100, range: 115, dmg: [10, 18], cd: 1.5, ps: 440 },
        { cost: 150, range: 125, dmg: [24, 40], cd: 1.5, ps: 460 },
        { cost: 220, range: 135, dmg: [44, 72], cd: 1.5, ps: 480 },
      ],
      specs: ['arcane', 'frost'],
    },
    bomb: {
      name: '투석기', color: '#f0923e', kind: 'ranged', dmgType: 'physical', air: false, proj: 'shell',
      desc: '큰 돌을 던져 넓은 범위에 피해. 공중은 못 맞힌다.',
      tiers: [
        { cost: 130, range: 140, dmg: [8, 15], cd: 3.0, ps: 330, splash: 55 },
        { cost: 180, range: 150, dmg: [20, 36], cd: 3.0, ps: 340, splash: 60 },
        { cost: 260, range: 160, dmg: [40, 70], cd: 3.0, ps: 350, splash: 65 },
      ],
      specs: ['bertha', 'tesla'],
    },
  };
  PK.TOWER_ORDER = ['arrow', 'barracks', 'mage', 'bomb'];
  // 건설 창과 도감에 늘어놓는 순서: 싼 것부터. TOWER_ORDER 는 밸런스 봇과 그림 도구가 쓰는 순서라 바꾸지 않는다(바꾸면 봇의 선택이 달라진다)
  PK.BUILD_ORDER = ['barracks', 'arrow', 'mage', 'bomb'];

  // 최종 특화(4단계). 3단계 탑에서 둘 중 하나를 고른다.
  PK.SPECS = {
    sniper: {
      base: 'arrow', name: '천보노', color: '#2f6fd6', cost: 255,
      range: 250, dmg: [110, 160], cd: 2.6, instant: true, target: 'strong', crit: { chance: 0.25, mul: 2.5 },
      desc: '천 걸음을 날아간다는 신라의 큰 쇠뇌. 아주 먼 거리의 가장 튼튼한 적을 노린다. 25% 확률 치명타.',
    },
    rapid: {
      base: 'arrow', name: '맥궁대', color: '#56c271', cost: 235,
      range: 170, dmg: [9, 13], cd: 0.2, ps: 700, fx: { poison: { dps: 12, dur: 3 } },
      desc: '옛 고구려의 맥궁. 쉴 새 없이 쏘며 독화살로 적을 중독시킨다.',
    },
    paladin: {
      base: 'barracks', name: '장창당', color: '#f4d35e', cost: 190,
      range: 145, count: 3, hp: 270, dmg: [12, 18], armor: 0.5, scd: 1.0, respawn: 12, regen: 0.04,
      desc: '긴 창을 든 신라의 정예. 두꺼운 갑옷을 입고 스스로 상처를 추스른다. 강한 적을 오래 붙잡는다.',
    },
    berserk: {
      base: 'barracks', name: '결사대', color: '#b84a86', cost: 210,
      range: 145, count: 3, hp: 190, dmg: [22, 34], armor: 0.15, scd: 0.75, respawn: 9,
      desc: '계백을 따르던 백제의 결사대. 빠르고 강하게 벤다. 방어는 약하다.',
    },
    arcane: {
      base: 'mage', name: '사천왕단', color: '#8a4fff', cost: 310,
      range: 150, dmg: [80, 130], cd: 1.5, ps: 520, fx: { vuln: { f: 0.25, dur: 4 } },
      desc: '사천왕의 힘을 비는 제단. 강력한 법술. 맞은 적은 4초간 모든 피해를 25% 더 받는다.',
    },
    frost: {
      base: 'mage', name: '향로단', color: '#5fd4f0', cost: 270,
      range: 140, dmg: [30, 50], cd: 1.4, ps: 460, splash: 50, fx: { slow: { f: 0.55, dur: 2.5 } },
      desc: '백제 금동 향로의 푸른 연기. 범위 법술 피해와 함께 적을 느리게 만든다.',
    },
    bertha: {
      base: 'bomb', name: '벽력 투석기', color: '#b5651d', cost: 365,
      range: 175, dmg: [90, 150], cd: 3.2, ps: 360, splash: 90, fx: { stun: 0.5 },
      desc: '신라 석투당의 큰 투석기. 집채만 한 돌이 떨어져 맞은 적이 잠깐 기절한다.',
    },
    tesla: {
      base: 'bomb', name: '천둥북', color: '#f2e94e', cost: 335,
      range: 150, dmg: [55, 85], cd: 2.0, instant: true, air: true, chain: { n: 4, range: 95, falloff: 0.75 },
      desc: '큰북의 울림이 적 넷을 타고 번진다. 공중도 맞힌다.',
    },
  };
})();
