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
      hero: PK.HERO_ORDER[0],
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

  const S = (PK.Save = {
    data: fresh(),
    load() {
      try {
        const raw = localStorage.getItem(KEY);
        if (raw) {
          const d = JSON.parse(raw), f = fresh();
          if (d && d.v === 1) { for (const k in f) if (d[k] === undefined) d[k] = f[k]; renameHeroes(d); S.data = d; }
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
      if (!PK.HEROES[S.data.hero] || !S.heroUnlocked(S.data.hero)) S.data.hero = PK.HERO_ORDER[0];
    },

    // 스테이지 결과 기록. 돌려주는 값: { first, newStars, xp, levelBefore, levelAfter, newHeroes }
    record(sid, won, lives, time, heroId, kills, diff, duels) {
      const d = S.data, out = { first: false, newStars: 0, xp: 0, levelBefore: 0, levelAfter: 0, newHeroes: [] };
      d.stats.kills += kills || 0;
      for (const b of duels || []) d.duels[b] = (d.duels[b] || 0) + 1;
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
      if (heroId && PK.stageCaps(sid).hero) {
        const base = PK.stageXp(sid);
        // 일기토에서 이기면 경험치를 더 얻는다
        out.xp = Math.round((won ? (out.first ? base : base * 0.4) : base * 0.15) * (duels && duels.length ? 1 + PK.DUEL.xp : 1));
        out.levelBefore = S.heroLevel(heroId);
        d.heroXp[heroId] = (d.heroXp[heroId] || 0) + out.xp;
        out.levelAfter = S.heroLevel(heroId);
      }
      S.syncHeroes();
      out.newHeroes = PK.HERO_ORDER.filter((h) => S.heroUnlocked(h) && before.indexOf(h) < 0);
      S.save();
      return out;
    },
  });
})();
