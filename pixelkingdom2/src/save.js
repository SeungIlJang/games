/*
 * save.js — 진행 저장(localStorage). 저장이 막힌 환경에서는 메모리에만 둔다.
 */
(function () {
  const PK = (window.PK = window.PK || {});
  const KEY = 'pixel-kingdom2-save-v1'; // 시즌 1과 같은 주소에 올라가므로 키가 시즌 1과 달라야 한다

  function fresh() {
    return {
      v: 1,
      stages: {},            // { [id]: { stars, lives, time } }
      upg: {},               // { arrow: 0~5, ... }
      heroXp: {},            // 무사별 누적 경험치 (syncHeroes 가 채운다)
      gave: {},              // 떠나면서 경험치를 물려준 무사 { [id]: 물려준 경험치 } — 한 번만 물려준다
      hero: PK.HERO_MAIN,    // 마지막으로 고른 무사
      diff: 'normal',
      seen: {},              // 만난 적
      tips: {},              // 본 안내
      muted: false,
      speed: 1,
      playSec: 0,
      ending: false,
      stats: { kills: 0, wins: 0, losses: 0 },
    };
  }

  const S = (PK.Save = {
    data: fresh(),
    load() {
      try {
        const raw = localStorage.getItem(KEY);
        if (raw) {
          const d = JSON.parse(raw), f = fresh();
          if (d && d.v === 1) { for (const k in f) if (d[k] === undefined) d[k] = f[k]; S.data = d; }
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

    /* 무사: 합류했는가(heroUnlocked) 와 그 판에 데리고 나갈 수 있는가(PK.heroAllowed — 함께하는 때)는 따로 본다 */
    heroUnlocked(id) { const u = PK.HEROES[id].unlockAfter; return !u || S.cleared(u); },
    // 'locked' 아직 합류 전 / 'with' 함께하는 중 / 'left' 떠났다(지나온 판을 다시 할 때만 고를 수 있다)
    heroState(id) {
      const H = PK.HEROES[id];
      if (!S.heroUnlocked(id)) return 'locked';
      return H.until && S.cleared(H.until) ? 'left' : 'with';
    },
    // 목록에 보여 줄 무사인가: 합류할 판이 아직 만들어지지 않은 무사(옛 영웅)는 숨긴다
    heroListed(id) { return (PK.HEROES[id].unlockAfter || 0) <= PK.STAGES.length; },
    heroesFor(sid) { return PK.HERO_ORDER.filter((id) => S.heroUnlocked(id) && PK.heroAllowed(id, sid)); },
    // 그 판에 데리고 나갈 무사: 마지막으로 고른 무사가 되면 그 무사, 아니면 왕건, 그도 아니면 되는 첫 무사
    pickFor(sid) {
      const list = S.heroesFor(sid);
      return list.indexOf(S.data.hero) >= 0 ? S.data.hero : list.indexOf(PK.HERO_MAIN) >= 0 ? PK.HERO_MAIN : list[0] || null;
    },
    heroLevel(id) { return PK.heroLevel(S.data.heroXp[id] || 0); },
    // 새로 합류한 무사는 시작 레벨의 경험치를 갖고 들어온다
    syncHeroes() {
      for (const id of PK.HERO_ORDER) {
        if (!S.heroUnlocked(id)) continue;
        const base = PK.HERO_XP[PK.HEROES[id].startLevel - 1];
        if (S.data.heroXp[id] == null || S.data.heroXp[id] < base) S.data.heroXp[id] = base;
      }
      if (!PK.HEROES[S.data.hero]) S.data.hero = PK.HERO_MAIN;
    },

    // 판의 결과 기록. 돌려주는 값: { first, newStars, xp, levelBefore, levelAfter, newHeroes, left }
    //   left = 이 판을 끝으로 떠난 무사 [{ id, heir, xp, before, after }] — 쌓은 경험치를 heir 가 한 번 물려받는다(떠난 무사의 것은 그대로 남는다)
    record(sid, won, lives, time, heroId, kills, diff) {
      const d = S.data, out = { first: false, newStars: 0, xp: 0, levelBefore: 0, levelAfter: 0, newHeroes: [], left: [] };
      d.stats.kills += kills || 0;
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
        out.xp = Math.round(won ? (out.first ? base : base * 0.4) : base * 0.15);
        out.levelBefore = S.heroLevel(heroId);
        d.heroXp[heroId] = (d.heroXp[heroId] || 0) + out.xp;
        out.levelAfter = S.heroLevel(heroId);
      }
      S.syncHeroes();
      if (won) {
        for (const id of PK.HERO_ORDER) {
          const H = PK.HEROES[id];
          if (H.until !== sid || !S.heroUnlocked(id) || d.gave[id] != null) continue;
          const earned = Math.max(0, (d.heroXp[id] || 0) - PK.HERO_XP[H.startLevel - 1]);
          d.gave[id] = earned;
          if (!H.heir || !PK.HEROES[H.heir]) { out.left.push({ id, heir: null, xp: 0 }); continue; }
          const before = S.heroLevel(H.heir);
          d.heroXp[H.heir] = (d.heroXp[H.heir] || 0) + earned;
          out.left.push({ id, heir: H.heir, xp: earned, before, after: S.heroLevel(H.heir) });
        }
      }
      out.newHeroes = PK.HERO_ORDER.filter((h) => S.heroUnlocked(h) && before.indexOf(h) < 0);
      S.save();
      return out;
    },
  });
})();
