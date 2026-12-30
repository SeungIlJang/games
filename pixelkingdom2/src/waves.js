/*
 * waves.js — 판의 웨이브 재료(pool·themes·예산)로 실제 웨이브 목록을 만든다.
 *   시드가 판마다 고정이라 언제 만들어도 같은 결과가 나온다.
 *   배(boat)는 물길이 있는 길로, 걸어오는 적은 물길이 없는 길로 보낸다. 적장은 첫 번째 뭍길로 온다.
 *   호족의 성이 있는 판은 정해진 웨이브(castle.raids)에 「성을 치는 군사」 한 무리가 덧붙는다(예산 밖).
 *   버티는 판(stage.holdout)의 마지막 웨이브(H)는 총공격만큼의 적이 버티는 시간의 앞쪽 절반 남짓에 걸쳐 끊이지 않고 온다.
 */
(function () {
  const PK = (window.PK = window.PK || {});

  // 현상금: 적 기본값 × 판의 골드 보정 × (체력 보정의 0.6제곱 — 강해진 만큼 더 준다)
  PK.bountyOf = function (stage, type) {
    const b = PK.ENEMIES[type].bounty;
    if (!b) return 0;
    return Math.max(1, Math.round(b * (stage.goldMul || 1) * Math.pow(stage.hpMul || 1, 0.6)));
  };
  // 그 판에서 모든 건설지를 끝까지 올릴 때 드는 골드(대략)
  PK.maxSpend = function (stage) {
    const caps = PK.stageCaps(stage.id);
    let sum = 0, n = 0;
    for (const type of PK.TOWER_ORDER) {
      const cap = caps.towers[type];
      if (!cap) continue;
      const T = PK.TOWERS[type];
      let c = 0;
      for (let i = 0; i < cap; i++) c += T.tiers[i].cost;
      if (cap >= 3) { let sc = 0; for (const id of T.specs) if (caps.specs[id]) sc = Math.max(sc, PK.SPECS[id].cost); c += sc; }
      sum += c; n++;
    }
    return Math.round((sum / Math.max(1, n)) * stage.spots);
  };
  PK.stageIncome = function (stage) {
    let s = stage.gold;
    for (const w of PK.genWaves(stage)) s += w.bounty;
    return s;
  };

  PK.genWaves = function (stage) {
    if (stage._waves) return stage._waves;
    const W = stage.waves, EN = PK.ENEMIES;
    const rnd = PK.rng(stage.id * 7919 + 101);
    const thr = (id) => EN[id].threat; // 마릿수 = 예산 ÷ 위협도 (체력 보정과는 무관)
    const themes = W.themes.split(' ');
    const all = stage.paths.map((p, i) => i);
    const wet = all.filter((i) => stage.water && stage.water[i]);
    const dry = all.filter((i) => !(stage.water && stage.water[i]));
    const lanes = (id) => { const l = EN[id].boat ? wet : dry; return l.length ? l : all; };
    const out = [];

    // 가중치 비복원 추출
    function wpick(list, k) {
      const arr = list.slice(), res = [];
      while (res.length < k && arr.length) {
        let tot = 0;
        for (const a of arr) tot += a[2];
        let r = rnd() * tot, idx = arr.length - 1;
        for (let i = 0; i < arr.length; i++) { r -= arr[i][2]; if (r <= 0) { idx = i; break; } }
        res.push(arr.splice(idx, 1)[0]);
      }
      return res;
    }
    const byWeight = (ts) => { let tot = 0; ts.forEach((t) => (tot += t[2])); return ts.map((t) => [t[0], t[2] / tot]); };

    for (let w = 1; w <= W.n; w++) {
      let th = themes[w - 1] || 'm';
      if (w === W.n) th = stage.holdout ? 'H' : stage.boss ? 'B' : 'F';
      let budget = W.b0 * Math.pow(W.g, w - 1) * (W.scale || 1);
      const avail = W.pool.filter((p) => p[1] <= w);
      const intro = W.pool.filter((p) => p[1] === w && w > 1);
      const ground = avail.filter((p) => !EN[p[0]].flying);
      const fast = ground.filter((p) => EN[p[0]].speed >= 75);
      const heavy = ground.filter((p) => EN[p[0]].hp >= 250);
      const light = ground.filter((p) => EN[p[0]].hp < 250);
      const air = avail.filter((p) => EN[p[0]].flying);
      let parts = [], gapMul = 1;

      if (th === 'r' && fast.length) {
        const ts = wpick(fast, 2);
        parts = ts.map((t) => [t[0], 1 / ts.length]);
        budget *= 0.9;
      } else if (th === 't' && heavy.length) {
        const h = wpick(heavy, 1)[0], l = wpick(light.length ? light : ground, 1)[0];
        parts = [[h[0], 0.62]];
        if (l && l[0] !== h[0]) parts.push([l[0], 0.38]); else parts[0][1] = 1;
      } else if (th === 'a' && air.length) {
        const a = wpick(air, 2), g = wpick(ground, 1)[0];
        parts = a.map((t) => [t[0], (g ? 0.62 : 1) / a.length]);
        if (g) parts.push([g[0], 0.38]);
        budget *= 0.9;
      } else if (th === 's' && light.length) {
        const sorted = light.slice().sort((x, y) => thr(x[0]) - thr(y[0]));
        const ts = sorted.slice(0, Math.min(2, sorted.length));
        parts = ts.map((t) => [t[0], 1 / ts.length]);
        gapMul = 0.6;
      } else if (th === 'F' || th === 'H') {
        budget *= 1.35;
        parts = byWeight(wpick(avail, Math.min(4, avail.length)));
      } else if (th === 'B') {
        budget *= 0.7;
        parts = byWeight(wpick(avail, Math.min(3, avail.length)));
      } else {
        const k = Math.min(avail.length, rnd() < 0.45 ? 3 : 2);
        parts = byWeight(wpick(avail, k));
      }
      // 이번 웨이브에 처음 나오는 적은 반드시 소개한다
      for (const it of intro) {
        if (parts.some((p) => p[0] === it[0])) continue;
        parts.forEach((p) => (p[1] *= 0.72));
        parts.push([it[0], 0.28]);
      }

      const groups = [];
      let delay = 0;
      parts.forEach((p) => {
        const t = EN[p[0]];
        const ln = lanes(p[0]), nP = ln.length, onePath = ln[(w - 1) % nP];
        let count = Math.max(1, Math.round((budget * p[1]) / thr(p[0])));
        if (count > 44) count = 44;
        let gap = t.gap * gapMul;
        if (th === 'H') gap = (stage.holdout.secs * 0.55) / count;
        else if (count * gap > 15) gap = Math.max(0.18, 15 / count);
        if (nP > 1) {
          const split = w > 2 && count >= nP * 2 && rnd() < 0.45;
          if (split) {
            for (let k = 0; k < nP; k++) groups.push({ type: p[0], count: Math.max(1, Math.round(count / nP)), gap: Math.min(gap * nP * 0.8, 15 / Math.max(1, count / nP)), delay, path: ln[k] });
          } else {
            groups.push({ type: p[0], count, gap, delay, path: w <= 2 ? onePath : ln[Math.floor(rnd() * nP)] });
          }
        } else {
          groups.push({ type: p[0], count, gap, delay, path: ln[0] });
        }
        delay += 1.5 + rnd() * 3;
      });
      if (th === 'B' || th === 'H') PK.stageBosses(stage).forEach((b, i) => groups.push({ type: b, count: 1, gap: 1, delay: 5 + i * 7, path: (dry.length ? dry : all)[0] }));
      (stage.castles || []).forEach((c, ci) => {
        if (c.raids && c.raids.indexOf(w) >= 0) groups.push({ type: 'sieger', count: PK.CASTLE.raid, gap: 1.1, delay: 3, path: c.path, raid: ci });
      });

      let dur = 0, bud = 0, bounty = 0;
      for (const g of groups) {
        dur = Math.max(dur, g.delay + (g.count - 1) * g.gap);
        bud += g.count * thr(g.type);
        bounty += g.count * PK.bountyOf(stage, g.type);
      }
      out.push({ n: w, theme: th, groups, dur, interval: W.interval || 15, budget: bud, bounty });
    }
    stage._waves = out;
    return out;
  };

  // 웨이브 미리보기: [{type, count}] (많은 순)
  PK.waveSummary = function (wave) {
    const m = {};
    for (const g of wave.groups) m[g.type] = (m[g.type] || 0) + g.count;
    return Object.keys(m).map((k) => ({ type: k, count: m[k] })).sort((a, b) => b.count - a.count);
  };
  PK.wavePaths = function (wave) {
    const s = {};
    for (const g of wave.groups) s[g.path] = true;
    return Object.keys(s).map(Number);
  };

  PK.starsFor = function (lives, max) {
    if (lives <= 0) return 0;
    const f = lives / max;
    return f >= 0.9 ? 3 : f >= 0.4 ? 2 : 1;
  };
})();
