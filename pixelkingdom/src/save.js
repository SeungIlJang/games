/*
 * save.js — 진행 저장(localStorage). 저장이 막힌 환경에서는 메모리에만 둔다.
 */
(function () {
  const PK = (window.PK = window.PK || {});
  const KEY = 'pixel-kingdom-save-v1';

  function fresh() {
    return {
      v: 1,
      stages: {},            // { [id]: { stars, lives, time } }
      upg: {},               // { arrow: 0~5, ... }
      heroXp: {},            // 영웅별 누적 경험치 (syncHeroes 가 채운다)
      hero: PK.HERO_ORDER[0],        // 맨 먼저 나서는 영웅 (= party[0])
      party: [PK.HERO_ORDER[0]],     // 함께 출전하는 영웅들(셋까지). 앞에 있는 영웅부터 나선다
      partyAt: {},           // 무사들이 고국으로 돌아가는 싸움에서만 쓰는 명단 { [스테이지]: [영웅…] }
      diff: 'normal',
      seen: {},              // 만난 적
      tips: {},              // 본 안내
      muted: false,
      speed: 1,
      playSec: 0,
      ending: false,
      duels: {},             // 일기토에서 이긴 횟수 { [적장]: n }
      stats: { kills: 0, wins: 0, losses: 0 },
    };
  }

  // 영웅 이름표가 역할(knight…)이던 때의 저장을 지금 이름으로 옮긴다
  const OLD_HERO = { knight: 'yushin', ranger: 'manchun', mage: 'eulji' };
  function renameHeroes(d) {
    for (const o in OLD_HERO) {
      if (d.heroXp[o] == null) continue;
      d.heroXp[OLD_HERO[o]] = Math.max(d.heroXp[OLD_HERO[o]] || 0, d.heroXp[o]);
      delete d.heroXp[o];
    }
    if (OLD_HERO[d.hero]) d.hero = OLD_HERO[d.hero];
  }

  // 출전 명단 다듬기: can 에 없는 영웅과 겹친 영웅은 빼고, 빈자리는 레벨이 높은(같으면 나중에 합류한) 영웅으로 채운다
  function fillParty(list, can) {
    const p = (Array.isArray(list) ? list : []).filter((id, i, a) => can.indexOf(id) >= 0 && a.indexOf(id) === i).slice(0, PK.PARTY_MAX);
    const rest = can.filter((id) => p.indexOf(id) < 0).sort((a, b) => S.heroLevel(b) - S.heroLevel(a) || can.indexOf(b) - can.indexOf(a));
    while (p.length < PK.PARTY_MAX && rest.length) p.push(rest.shift());
    return p;
  }

  const S = (PK.Save = {
    data: fresh(),
    load() {
      try {
        const raw = localStorage.getItem(KEY);
        if (raw) {
          const d = JSON.parse(raw), f = fresh();
          if (d && d.v === 1) { if (d.party === undefined) d.party = [d.hero]; for (const k in f) if (d[k] === undefined) d[k] = f[k]; renameHeroes(d); S.data = d; }
        }
      } catch (e) { /* 저장 불가 환경 */ }
      S.syncHeroes();
      return S.data;
    },
    save() { try { localStorage.setItem(KEY, JSON.stringify(S.data)); } catch (e) { /* 무시 */ } },
    reset() { const m = S.data.muted; S.data = fresh(); S.data.muted = m; S.save(); },
    hasProgress() { return Object.keys(S.data.stages).length > 0; },

    stageStars(id) { return (S.data.stages[id] && S.data.stages[id].stars) || 0; },
    cleared(id) { return S.stageStars(id) > 0; },
    unlocked(id) { return id === 1 || S.cleared(id - 1); },
    lastOpen() { let n = 1; for (const st of PK.STAGES) if (S.unlocked(st.id)) n = st.id; return n; },
    totalStars() { let s = 0; for (const k in S.data.stages) s += S.data.stages[k].stars || 0; return s; },
    spentStars() { return PK.upgradeSpent(S.data.upg); },
    freeStars() { return S.totalStars() - S.spentStars(); },
    mods() { return PK.computeMods(S.data.upg); },

    heroUnlocked(id) { const u = PK.HEROES[id].unlockAfter; return !u || S.cleared(u); },
    heroLevel(id) { return PK.heroLevel(S.data.heroXp[id] || 0); },
    // 새로 합류한 영웅은 시작 레벨의 경험치를 갖고 들어온다
    syncHeroes() {
      for (const id of PK.HERO_ORDER) {
        if (!S.heroUnlocked(id)) continue;
        const base = PK.HERO_XP[PK.HEROES[id].startLevel - 1];
        if (S.data.heroXp[id] == null || S.data.heroXp[id] < base) S.data.heroXp[id] = base;
      }
      const p = fillParty(S.data.party, PK.HERO_ORDER.filter((id) => S.heroUnlocked(id)));
      S.data.party = p; S.data.hero = p[0];
    },
    // 그 스테이지에 나설 명단. 무사들이 고국으로 돌아가는 싸움(PK.awayHeroes)에서는 떠난 무사를 뺀 명단을 따로 쓰고, 평소 명단은 그대로 둔다
    partyFor(sid) {
      const away = PK.awayHeroes(sid);
      if (!away.length) return S.data.party;
      return fillParty(S.data.partyAt[sid] || S.data.party, PK.HERO_ORDER.filter((id) => S.heroUnlocked(id) && away.indexOf(id) < 0));
    },
    // 명단의 i번째 자리에 영웅을 넣는다. 이미 다른 자리에 있으면 두 자리를 맞바꾼다. sid = 명단을 고치는 스테이지(떠난 무사는 넣을 수 없다)
    setParty(i, id, sid) {
      const own = !PK.awayHeroes(sid).length, p = own ? S.data.party : S.partyFor(sid);
      if (!S.heroUnlocked(id) || PK.awayHeroes(sid).indexOf(id) >= 0 || i < 0 || i >= p.length) return;
      const j = p.indexOf(id);
      if (j >= 0) p[j] = p[i];
      p[i] = id;
      if (own) S.data.hero = p[0]; else S.data.partyAt[sid] = p;
      S.save();
    },

    // 스테이지 결과 기록. party = 출전한 영웅들, duels = 이긴 일기토 [{ boss, hero, name, xp }]
    //   돌려주는 값: { first, newStars, heroes: [{ id, xp, before, after }], restXp, restN, newHeroes }
    record(sid, won, lives, time, party, kills, diff, duels) {
      const d = S.data, out = { first: false, newStars: 0, heroes: [], restXp: 0, restN: 0, newHeroes: [] };
      d.stats.kills += kills || 0;
      for (const w of duels || []) d.duels[w.boss] = (d.duels[w.boss] || 0) + 1; // 선봉장은 모두 'captain' 으로, 돌아간 장수는 그 적장으로 센다
      if (won) d.stats.wins++; else d.stats.losses++;
      const before = PK.HERO_ORDER.filter((h) => S.heroUnlocked(h));
      if (won) {
        const stars = PK.starsFor(lives, PK.stageById(sid).lives), prev = d.stages[sid];
        out.first = !prev;
        out.newStars = Math.max(0, stars - (prev ? prev.stars : 0));
        const hard = !!(prev && prev.hard) || diff === 'hard';
        if (!prev || stars > prev.stars || (stars === prev.stars && time < prev.time)) d.stages[sid] = { stars: Math.max(stars, prev ? prev.stars : 0), lives, time: Math.round(time) };
        d.stages[sid].hard = hard;
        out.stars = stars;
      }
      if (party && party.length && PK.stageCaps(sid).hero) {
        const base = PK.stageXp(sid), xp = won ? (out.first ? base : base * 0.4) : base * 0.15;
        const give = (id, v) => { const before = S.heroLevel(id); d.heroXp[id] = (d.heroXp[id] || 0) + v; return { id, xp: v, before, after: S.heroLevel(id) }; };
        // 출전한 무사는 저마다 전부, 남아 있던 무사는 그 일부를 얻는다. 일기토에서 이긴 무사는 더 얻는다
        for (const id of party) out.heroes.push(give(id, Math.round(xp * (duels || []).reduce((m, w) => (w.hero === id ? m + w.xp : m), 1))));
        out.restXp = Math.round(xp * PK.XP_REST);
        for (const id of before) if (party.indexOf(id) < 0) { give(id, out.restXp); out.restN++; }
      }
      S.syncHeroes();
      out.newHeroes = PK.HERO_ORDER.filter((h) => S.heroUnlocked(h) && before.indexOf(h) < 0);
      S.save();
      return out;
    },
  });
})();
