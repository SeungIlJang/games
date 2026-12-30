/*
 * waves.js — 스테이지의 웨이브 재료(pool·themes·예산)로 실제 웨이브 목록을 만든다.
 *   시드가 스테이지마다 고정이라 언제 만들어도 같은 결과가 나온다.
 */
(function () {
  const PK = (window.PK = window.PK || {});

  // 현상금: 적 기본값 × 스테이지 골드 보정 × (체력 보정의 0.6제곱 — 강해진 만큼 더 준다)
  PK.bountyOf = function (stage, type) {
    const b = PK.ENEMIES[type].bounty;
    if (!b) return 0;
    return Math.max(1, Math.round(b * (stage.goldMul || 1) * Math.pow(stage.hpMul || 1, 0.6)));
  };
  // 그 스테이지에서 모든 건설지를 끝까지 올릴 때 드는 골드(대략)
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
    const nP = stage.paths.length, capW = PK.captainWave(stage), backW = PK.backWaves(stage);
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
      if (w === W.n) th = stage.boss ? 'B' : 'F';
      let budget = W.b0 * Math.pow(W.g, w - 1) * (W.scale || 1);
      const avail = W.pool.filter((p) => p[1] <= w);
      const intro = W.pool.filter((p) => p[1] === w && w > 1);
      const ground = avail.filter((p) => !EN[p[0]].flying);
      const fast = ground.filter((p) => EN[p[0]].speed >= 75);
      const heavy = ground.filter((p) => EN[p[0]].hp >= 250);
      const light = ground.filter((p) => EN[p[0]].hp < 250);
      const air = avail.filter((p) => EN[p[0]].flying);
      let parts = [], gapMul = 1, capt = null;
      // 선봉장이 이끄는 웨이브: 예산의 한몫을 선봉장이 차지하고, 나머지로 병사를 채운다
      if (w === capW) {
        const C = PK.CAPTAINS[stage.id], K = PK.CAPTAIN, hp = Math.round(PK.clamp((budget * K.share) / thr(C.type), K.hp[0], K.hp[1]) * 10) / 10;
        capt = { type: C.type, name: C.name, say: C.say, hp };
        budget = Math.max(budget * 0.3, budget - thr(C.type) * hp);
      }
      // 고국으로 돌아간 장수가 나오는 웨이브: 장수가 한몫을 차지하는 만큼 병사를 줄인다
      if (backW[w]) budget *= 1 - PK.BACK.share;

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
      } else if (th === 'F') {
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
      const onePath = (w - 1) % nP;
      parts.forEach((p) => {
        const t = EN[p[0]];
        let count = Math.max(1, Math.round((budget * p[1]) / thr(p[0])));
        if (count > 44) count = 44;
        let gap = t.gap * gapMul;
        if (count * gap > 15) gap = Math.max(0.18, 15 / count);
        if (nP > 1) {
          const split = w > 2 && count >= nP * 2 && rnd() < 0.45;
          if (split) {
            for (let k = 0; k < nP; k++) groups.push({ type: p[0], count: Math.max(1, Math.round(count / nP)), gap: Math.min(gap * nP * 0.8, 15 / Math.max(1, count / nP)), delay, path: k });
          } else {
            groups.push({ type: p[0], count, gap, delay, path: w <= 2 ? onePath : Math.floor(rnd() * nP) });
          }
        } else {
          groups.push({ type: p[0], count, gap, delay, path: 0 });
        }
        delay += 1.5 + rnd() * 3;
      });
      if (th === 'B') PK.stageBosses(stage).forEach((b, i) => groups.push({ type: b, count: 1, gap: 1, delay: 5 + i * 7, path: 0 }));

      if (capt) groups.push({ type: capt.type, count: 1, gap: 1, delay: 4, path: 0, captain: capt });
      if (backW[w]) groups.push({ type: backW[w].type, count: 1, gap: 1, delay: 5, path: 0, captain: backW[w] });

      let dur = 0, bud = 0, bounty = 0;
      for (const g of groups) {
        dur = Math.max(dur, g.delay + (g.count - 1) * g.gap);
        const k = g.captain ? g.captain.hp : 1;
        bud += g.count * thr(g.type) * k;
        bounty += Math.round(g.count * PK.bountyOf(stage, g.type) * (!g.captain ? 1 : g.captain.back ? PK.BACK.bounty : k * PK.CAPTAIN.bounty));
      }
      out.push({ n: w, theme: th, groups, dur, interval: W.interval || 15, budget: bud, bounty });
    }
    stage._waves = out;
    return out;
  };

  // 웨이브 미리보기: [{type, count, captain}] (선봉장과 돌아간 장수 먼저, 그다음은 많은 순)
  PK.waveSummary = function (wave) {
    const m = {}, lead = [];
    for (const g of wave.groups) if (g.captain) lead.push({ type: g.type, count: 1, captain: g.captain }); else m[g.type] = (m[g.type] || 0) + g.count;
    return lead.concat(Object.keys(m).map((k) => ({ type: k, count: m[k] })).sort((a, b) => b.count - a.count));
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
