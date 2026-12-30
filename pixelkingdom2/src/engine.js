/*
 * engine.js — 전투 시뮬레이션 (DOM 없음: 브라우저와 Node 시뮬레이터가 같은 코드를 쓴다)
 *   화면·소리는 game.events 를 읽어 처리한다.
 *   시즌 2에서 더한 것: 배(물길을 따라와 나루에서 군사를 내린다), 호족의 성(예물이나 무사로 얻는다),
 *   적장의 마무리(쓰러지는 대신 물러나거나 사로잡힌다 — kill 이벤트의 out).
 *   2장에서 더한 것: 탑 특화의 장치(화살길 line · 둘레 nova · 불 burn · 힘 빼기 weak · 말 탄 군사와 활 든 군사),
 *   말 위에서 활 쏘는 적(shoot), 버티는 판(stage.holdout — 적장을 쓰러뜨릴 수 없고, 정해진 시간을 버티면 이긴다).
 *   3장에서 더한 것: 귀순(왕건의 기술 — 힘이 빠진 적 병사가 잠시 한편이 된다. turnable · turnEnemy),
 *   처음부터 한편인 성(castles[].side 'ally'), 배를 불러 모으는 적장(상귀 — 배는 물길의 들머리에서 온다).
 *   4장에서 더한 것: 창을 내려놓는다(layDown — 싸우지 않고 떠난다). 견훤 곁의 후백제 병사(무사의 sway)와
 *   24번 일리천에 오는 장수 넷(stage.parley)이 그렇게 한다. 귀순과 달리 우리 편으로 싸우지는 않는다.
 */
(function () {
  const PK = (window.PK = window.PK || {});
  const dist = PK.dist, clamp = PK.clamp;
  const SLOT = [[-13, -7], [13, -7], [0, 11], [-14, 12], [14, 12]];
  const SLOT2 = [[-13, 0], [13, 0]]; // 말 탄 군사 둘이 설 자리
  const SLOT4 = [[0, -13], [-17, 0], [17, 0], [0, 13]]; // 증원군 넷이 설 자리(마름모 — 두 줄로 세우면 뒷줄이 가려진다)

  /* ── 적 ─────────────────────────────────────────────────── */
  class Enemy {
    constructor(g, typeId, path, d0) {
      const t = PK.ENEMIES[typeId];
      this.id = g.nextId++;
      this.type = typeId; this.t = t; this.path = path; this.d = d0 || 0;
      this.hm = (g.stage.hpMul || 1) * (g.stage.hpTune || 1) * g.diff.hp * (t.boss ? g.stage.bossMul || 1 : 1);
      this.hpMax = Math.max(1, Math.round(t.hp * this.hm)); this.hp = this.hpMax;
      this.armor = t.armor || 0; this.mr = t.mr || 0; this.speed = t.speed; this.r = t.r || 10;
      this.flying = !!t.flying; this.boss = !!t.boss; this.unblockable = !!(t.unblockable || t.flying);
      this.dmgMul = Math.sqrt(g.stage.hpMul || 1);
      this.dmgMin = t.dmg ? t.dmg[0] : 0; this.dmgMax = t.dmg ? t.dmg[1] : 0; this.cd = t.cd || 1; this.atkT = 0.3;
      this.bounty = PK.bountyOf(g.stage, typeId);
      this.lifeCost = t.lives || 1;
      this.dead = false; this.leaked = false; this.blockedBy = null;
      this.slowF = 1; this.slowT = 0; this.stunT = 0; this.dotDps = 0; this.dotT = 0; this.dotSrc = null; this.dotKind = null; this.vulnF = 0; this.vulnT = 0;
      this.weakF = 0; this.weakT = 0; // 힘이 빠져 있는 동안(연등) 주는 피해가 준다
      this.shootT = t.shoot ? 0.6 : 0;
      this.invuln = !!(g.stage.holdout && t.boss); // 버티는 판의 적장: 쓰러뜨릴 수 없다(탑도 겨누지 않는다)
      this.ab = { heal: t.heal ? t.heal.every : 0, summon: t.summon ? t.summon.every * 0.6 : 0, silence: t.silence ? t.silence.every * 0.5 : 0 };
      this.spawned = 0; this.phaseIdx = 0; this.enraged = false;
      this.boat = !!t.boat; this.landD = this.boat ? PK.waterEnd(g.stage, path.idx) : 0; // 배는 나루(landD)까지만 온다
      this.raid = null; // 성을 치러 가는 군사라면 그 성
      this.parley = null; // 창을 내려놓으러 오는 장수라면 { name 이름, stop 멈춰 서는 거리 }
      const p = path.pos(this.d);
      this.x = p.x; this.y = p.y; this.face = 1;
    }
    update(dt, g) {
      const t = this.t;
      if (this.dotT > 0) {
        this.dotT -= dt;
        g.damage(this, this.dotDps * dt, 'true', this.dotSrc, true);
        if (this.dead) return;
      }
      if (this.vulnT > 0) this.vulnT -= dt;
      if (this.weakT > 0) this.weakT -= dt;
      if (t.regen && this.hp < this.hpMax) this.hp = Math.min(this.hpMax, this.hp + t.regen * this.hm * dt);
      if (t.heal) { this.ab.heal -= dt; if (this.ab.heal <= 0) { this.ab.heal = t.heal.every; g.healAura(this); } }
      if (t.summon && this.spawned < (t.summon.max || 99)) {
        this.ab.summon -= dt;
        if (this.ab.summon <= 0) { this.ab.summon = t.summon.every; g.summonFrom(this, t.summon.type, t.summon.n); }
      }
      if (t.silence) { this.ab.silence -= dt; if (this.ab.silence <= 0) { this.ab.silence = t.silence.every; g.silenceTowers(this); } }
      if (t.phases) {
        while (this.phaseIdx < t.phases.length && this.hp / this.hpMax <= t.phases[this.phaseIdx].at) {
          const ph = t.phases[this.phaseIdx++];
          g.summonFrom(this, ph.type, ph.n);
        }
      }
      if (t.enrage && !this.enraged && this.hp / this.hpMax <= t.enrage.below) { this.enraged = true; g.ev('enrage', { x: this.x, y: this.y }); }
      if (this.stunT > 0) { this.stunT -= dt; return; }
      if (this.slowT > 0) { this.slowT -= dt; if (this.slowT <= 0) this.slowF = 1; }
      const weak = this.weakT > 0 ? 1 - this.weakF : 1;
      // 말 위에서 활 쏘기: 달리면서, 닿는 거리 안의 가장 가까운 군사나 무사를 쏜다
      if (t.shoot) {
        this.shootT -= dt;
        if (this.shootT <= 0) {
          let tg = null, td = t.shoot.range;
          for (const u of g.units) { if (u.dead) continue; const dd = dist(this.x, this.y, u.x, u.y); if (dd <= td) { td = dd; tg = u; } }
          if (tg) {
            this.shootT = t.shoot.cd;
            g.damageUnit(tg, g.rand(t.shoot.dmg[0], t.shoot.dmg[1]) * this.dmgMul * weak, this);
            g.ev('eshot', { x1: this.x, y1: this.y - this.r, x2: tg.x, y2: tg.y - 4 });
          } else this.shootT = 0.15;
        }
      }
      const b = this.blockedBy;
      if (b) {
        if (b.dead) this.blockedBy = null;
        else if (dist(this.x, this.y, b.x, b.y) <= this.r + b.r + 9) {
          this.atkT -= dt;
          if (this.atkT <= 0 && this.dmgMax > 0) {
            this.atkT = this.cd;
            const dmg = g.rand(this.dmgMin, this.dmgMax) * this.dmgMul * weak;
            if (this.boss) {
              // 보스는 주변의 병사를 한꺼번에 벤다(병사로 무한정 붙잡아 둘 수 없다)
              for (const u of g.units) if (!u.dead && dist(this.x, this.y, u.x, u.y) <= this.r + 34) g.damageUnit(u, dmg, this);
              g.ev('cleave', { x: this.x, y: this.y, r: this.r + 34 });
            } else g.damageUnit(b, dmg, this);
          }
          return;
        }
      }
      let sp = this.speed * this.slowF;
      if (this.enraged) sp *= t.enrage.speed;
      this.d += sp * dt;
      const p = this.path.pos(this.d);
      if (p.x !== this.x) this.face = p.x > this.x ? 1 : -1;
      this.x = p.x; this.y = p.y;
      if (this.boat && this.d >= this.landD) { g.landBoat(this); return; }
      if (this.parley && this.d >= this.parley.stop) { g.parleyStop(this); return; }
      if (this.raid && this.raid.side === 'neutral' && this.d >= this.raid.gd) { g.siegeEnter(this); return; }
      if (this.d >= this.path.total) this.leaked = true;
    }
  }

  /* ── 탑 ─────────────────────────────────────────────────── */
  class Tower {
    // o: 호족의 성에 딸린 군사일 때 { castle, tier, rally } — 건설지가 아니라 성에 딸리고, 팔거나 강화할 수 없다
    constructor(g, type, spot, o) {
      this.g = g; this.id = g.nextId++;
      this.castle = o ? o.castle : null;
      this.type = type; this.T = PK.TOWERS[type]; this.kind = this.T.kind;
      this.spot = spot; this.x = spot.x; this.y = spot.y;
      this.tier = o ? o.tier : 0; this.spec = null; this.invest = 0;
      this.cdT = 0.3; this.aim = -Math.PI / 2; this.fireT = 0; this.silT = 0; this.cdMul = 1;
      this.color = this.T.color;
      if (this.kind === 'barracks') {
        const n = o ? o.rally : g.nearestPath(this.x, this.y, true);
        this.rally = { x: n.x, y: n.y };
        this.soldiers = []; this.respT = [];
      }
      this.refresh(true);
    }
    get name() { return this.spec ? PK.SPECS[this.spec].name : this.T.name; }
    get level() { return this.spec ? 4 : this.tier + 1; }
    refresh(first) {
      const g = this.g;
      this.s = g.tstat(this.type, this.tier, this.spec);
      this.color = this.spec ? PK.SPECS[this.spec].color : this.T.color;
      if (this.kind !== 'barracks') return;
      // 특화로 군사의 수가 줄면(기병대는 둘) 남는 군사는 물러난다
      for (let i = this.s.count; i < this.soldiers.length; i++) { const u = this.soldiers[i]; if (u && !u.dead) { u.dead = true; g.release(u); } }
      this.soldiers.length = Math.min(this.soldiers.length, this.s.count); this.respT.length = Math.min(this.respT.length, this.s.count);
      for (let i = 0; i < this.s.count; i++) {
        const u = this.soldiers[i];
        if (u && !u.dead) {
          u.hpMax = this.s.hp; u.hp = this.s.hp; u.armor = this.s.armor;
          u.dmgMin = this.s.dmgMin; u.dmgMax = this.s.dmgMax; u.cd = this.s.scd; u.regen = this.s.regen; u.color = this.color; u.lvl = this.level;
          u.speed = this.s.speed; u.aggro = this.s.aggro; u.ranged = this.s.ranged; u.troop = this.troop();
          if (first !== true) { const p = this.slotPos(i); u.rally = p; }
        } else if (first) this.spawnSoldier(i);
      }
    }
    // 군사의 차림: 호족의 성에서 나온 군사 / 특화가 정한 차림(말 탄 군사 · 활 든 군사) / 병영의 군사
    troop() { return this.castle ? 'hojok' : this.s.troop || 'gunsa'; }
    slotPos(i) { const o = (this.s.count === 2 ? SLOT2 : SLOT)[i % SLOT.length]; return { x: this.rally.x + o[0], y: this.rally.y + o[1] }; }
    spawnSoldier(i) {
      const s = this.s, p = this.slotPos(i);
      const u = this.g.makeUnit({ kind: 'soldier', x: this.x, y: this.y, rx: p.x, ry: p.y, r: 8, hp: s.hp, armor: s.armor,
        dmg: [s.dmgMin, s.dmgMax], cd: s.scd, speed: s.speed, aggro: s.aggro, regen: s.regen, ranged: s.ranged, owner: this, color: this.color });
      u.lvl = this.level;
      u.troop = this.troop();
      this.soldiers[i] = u;
    }
    setRally(x, y) {
      this.rally = { x, y };
      this.soldiers.forEach((u, i) => { if (u && !u.dead) { const p = this.slotPos(i); u.rally = p; this.g.release(u); } });
    }
    update(dt) {
      const g = this.g;
      if (this.kind === 'barracks') {
        for (let i = 0; i < this.s.count; i++) {
          const u = this.soldiers[i];
          if (!u || u.dead) {
            if (this.respT[i] == null) this.respT[i] = this.s.respawn;
            this.respT[i] -= dt;
            if (this.respT[i] <= 0) { this.respT[i] = null; this.spawnSoldier(i); }
          }
        }
        return;
      }
      if (this.fireT > 0) this.fireT -= dt;
      if (this.silT > 0) { this.silT -= dt; return; }
      this.cdT -= dt / this.cdMul;
      if (this.cdT > 0) return;
      const tg = g.pickTarget(this.x, this.y, this.s.range, this.s.air, this.s.target);
      if (!tg) { this.cdT = 0.1; return; }
      this.aim = Math.atan2(tg.y - this.y, tg.x - this.x);
      this.cdT = this.s.cd; this.fireT = 0.16;
      g.fire(this, tg, this.s);
    }
  }

  /* ── 게임 ───────────────────────────────────────────────── */
  class Game {
    constructor(stage, opts) {
      opts = opts || {};
      this.stage = stage; this.sid = stage.id;
      this.mods = opts.mods || PK.baseMods();
      this.diffId = opts.diff || 'normal';
      this.diff = PK.DIFFS[this.diffId];
      this.caps = opts.caps || PK.stageCaps(stage.id);
      this.rnd = PK.rng((opts.seed || 1) * 9973 + stage.id * 131);
      this.quiet = !!opts.quiet;
      this.paths = stage.paths.map((p, i) => new PK.Path(p, i));
      // 호족의 성이 내어 주는 건설지(castle: 성 번호)는 성이 한편이 될 때까지 잠겨 있다
      this.spots = PK.stageSpots(stage).map((s, i) => ({ i, x: s.x, y: s.y, tower: null, castle: s.castle == null ? null : s.castle, locked: s.castle != null }));
      // 호족의 성: side 'neutral' 어느 편도 아님 / 'ally' 한편 / 'enemy' 견훤 편. (gx, gy) 는 성문이 닿는 길 위의 점, gd 는 그 거리
      this.castles = (stage.castles || []).map((c, i) => {
        const path = this.paths[c.path], n = path.nearest(c.x, c.y);
        return { i, def: c, x: c.x, y: c.y, path, gx: n.x, gy: n.y, gd: n.d, side: 'neutral', hold: PK.CASTLE.hold, talk: 0, tower: null, how: null };
      });
      this.waves = PK.genWaves(stage);
      this.gold = stage.gold + this.mods.startGold;
      this.lives = stage.lives; this.livesMax = stage.lives;
      this.time = 0; this.nextId = 1;
      this.enemies = []; this.spawnBuf = []; this.towers = []; this.units = []; this.projectiles = []; this.delayed = []; this.events = [];
      this.waveIndex = -1; this.spawnQueue = []; this.phase = 'prep'; this.nextWaveT = 0;
      this.over = false; this.won = false;
      // 버티는 판: 마지막 웨이브(적장)가 시작되면 holdT 가 줄기 시작하고, 0이 되면 이긴다. 그 전에는 null.
      this.holdMax = stage.holdout ? stage.holdout.secs : 0; this.holdT = null;
      this.stats = { kills: 0, earned: 0, spent: 0, leaked: 0, bonus: 0, sunk: 0, landed: 0, turned: 0, yielded: 0 };
      this.seen = {};
      this.spellScale = PK.spellScale(stage.id);
      this.spells = {};
      for (const id of PK.SPELL_ORDER) this.spells[id] = { id, enabled: !!this.caps.spells[id], cd: PK.SPELLS[id].cd * this.mods.spellCd, cdT: 0 };
      this.hero = null;
      this.guest = null; // 일리천에서 앞에 나와 선 사람 { who, x, y, left 아직 오지 않은 장수의 수, until 사라지는 때 }
      if (this.caps.hero && opts.hero) this.spawnHero(opts.hero.id, opts.hero.level);
      for (const c of this.castles) if (c.def.side === 'ally') this.castleTurn(c, 'ally', 'start'); // 처음부터 한편인 성
    }
    rand(a, b) { return a + this.rnd() * (b - a); }
    ev(t, o) { if (this.quiet) return; o = o || {}; o.t = t; this.events.push(o); }
    // 가장 가까운 길 위의 점. land 면 물길은 빼고 찾는다(군사는 물 위에 설 수 없다 — 물길 쪽이면 나루로 간다).
    nearestPath(x, y, land) {
      let best = null;
      for (const p of this.paths) {
        let n = p.nearest(x, y);
        const wd = land ? PK.waterEnd(this.stage, p.idx) : 0;
        if (n.d < wd) { const q = p.pos(wd); n = { x: q.x, y: q.y, d: wd, dist: dist(x, y, q.x, q.y) }; }
        if (!best || n.dist < best.dist) { best = n; best.path = p; }
      }
      return best;
    }

    /* 탑 수치 (별 업그레이드 보정 포함) */
    tstat(type, tier, spec) {
      const T = PK.TOWERS[type], b = spec ? PK.SPECS[spec] : T.tiers[tier], m = this.mods[type];
      if (T.kind === 'barracks') {
        return { kind: 'barracks', range: b.range, count: b.count, hp: Math.round(b.hp * m.hp), dmgMin: b.dmg[0] * m.dmg, dmgMax: b.dmg[1] * m.dmg,
          armor: Math.min(0.85, b.armor + m.armor), scd: b.scd, respawn: b.respawn * m.respawn, regen: b.regen || 0,
          speed: b.speed || 80, aggro: b.aggro || 62, troop: b.troop || null,
          ranged: b.ranged ? { range: b.ranged.range, dmgMin: b.ranged.dmg[0] * m.dmg, dmgMax: b.ranged.dmg[1] * m.dmg, cd: b.ranged.cd, dmgType: 'physical',
            splash: 0, ps: 520, air: true, proj: 'arrow', fx: null, pierce: 0, crit: null } : null };
      }
      const s = { kind: 'ranged', range: b.range * m.range, dmgMin: b.dmg[0] * m.dmg, dmgMax: b.dmg[1] * m.dmg, cd: b.cd * m.cd, ps: b.ps || 600,
        splash: (b.splash || 0) * (m.splash || 1), instant: !!b.instant, target: b.target || 'first', fx: b.fx || null, chain: b.chain || null,
        line: b.line || null, nova: !!b.nova,
        air: b.air != null ? b.air : T.air, dmgType: T.dmgType, proj: T.proj, crit: null, pierce: m.pierce || 0 };
      if (b.crit) s.crit = { chance: b.crit.chance + (m.crit || 0), mul: b.crit.mul };
      else if (m.crit) s.crit = { chance: m.crit, mul: 2 };
      return s;
    }
    cost(type, tier, spec) {
      const b = spec ? PK.SPECS[spec] : PK.TOWERS[type].tiers[tier];
      return Math.round(b.cost * this.mods[type].cost);
    }
    canBuild(type) { return this.caps.towers[type] > 0; }
    build(spot, type) {
      if (this.over || !spot || spot.tower || spot.locked || !this.canBuild(type)) return null;
      const c = this.cost(type, 0);
      if (this.gold < c) return null;
      this.gold -= c; this.stats.spent += c;
      const t = new Tower(this, type, spot);
      t.invest = c; spot.tower = t; this.towers.push(t);
      this.ev('build', { x: t.x, y: t.y });
      return t;
    }
    // 다음 강화 정보: {kind:'tier', cost} | {kind:'spec', options:[{id, cost, open}]} | {kind:'locked'} | null(끝)
    upgradeInfo(t) {
      if (t.spec || t.castle) return null;
      if (t.tier < 2) {
        if (t.tier + 2 > this.caps.towers[t.type]) return { kind: 'locked' };
        return { kind: 'tier', cost: this.cost(t.type, t.tier + 1) };
      }
      const options = t.T.specs.map((id) => ({ id, cost: this.cost(t.type, 0, id), open: !!this.caps.specs[id] }));
      return options.length ? { kind: 'spec', options } : null;
    }
    upgrade(t) {
      const info = this.upgradeInfo(t);
      if (this.over || !info || info.kind !== 'tier' || this.gold < info.cost) return false;
      this.gold -= info.cost; this.stats.spent += info.cost; t.invest += info.cost;
      t.tier++; t.refresh(false);
      this.ev('upgrade', { x: t.x, y: t.y });
      return true;
    }
    specialize(t, spec) {
      const info = this.upgradeInfo(t);
      if (this.over || !info || info.kind !== 'spec') return false;
      const o = info.options.find((x) => x.id === spec);
      if (!o || !o.open || this.gold < o.cost) return false;
      this.gold -= o.cost; this.stats.spent += o.cost; t.invest += o.cost;
      t.spec = spec; t.refresh(false);
      this.ev('upgrade', { x: t.x, y: t.y, spec: true });
      return true;
    }
    sellValue(t) { return this.phase === 'prep' ? t.invest : Math.floor(t.invest * 0.6); }
    sell(t) {
      if (this.over || t.castle) return false;
      this.gold += this.sellValue(t);
      t.spot.tower = null;
      this.towers = this.towers.filter((x) => x !== t);
      if (t.kind === 'barracks') for (const u of t.soldiers) if (u && !u.dead) { u.dead = true; this.release(u); }
      this.ev('sell', { x: t.x, y: t.y });
      return true;
    }
    setRally(t, x, y) {
      if (t.kind !== 'barracks') return false;
      let n = this.nearestPath(x, y, true);
      const dd = dist(t.x, t.y, n.x, n.y);
      if (dd > t.s.range) {
        const k = t.s.range / dd;
        n = this.nearestPath(t.x + (n.x - t.x) * k, t.y + (n.y - t.y) * k, true);
        if (dist(t.x, t.y, n.x, n.y) > t.s.range + 14) return false;
      }
      t.setRally(n.x, n.y);
      this.ev('rally', { x: n.x, y: n.y });
      return true;
    }

    /* ── 호족의 성 ───────────────────────────────────────────
     *   얻는 길은 둘이다. 예물(골드)을 보내면 바로, 무사를 성 앞에 세워 두면 시간이 걸려서 한편이 된다.
     *   「성을 치는 군사」가 어느 편도 아닌 성의 문에 닿으면 버티는 힘(hold)이 줄고, 다 떨어지면 견훤 편이 된다.
     *   한편이 된 성은 군사 한 무리(병영처럼 다룬다)와 건설지를 내어 주고, 다시 빼앗기지 않는다.
     *   견훤 편이 된 성에서는 웨이브마다 적이 더 나온다. 더 비싼 예물이나 더 긴 설득으로 되찾을 수 있다. */
    castleCost(c) { return c.side === 'enemy' ? PK.CASTLE.retake : PK.CASTLE.gift; }
    // 무사가 성 앞에 서 있어야 하는 시간(초)
    castleNeed(c, heroId) {
      const C = PK.CASTLE, H = PK.HEROES[heroId || (this.hero && this.hero.heroId)], lord = !!(H && H.lord);
      return c.side === 'enemy' ? (lord ? C.retalkLord : C.retalk) : lord ? C.talkLord : C.talk;
    }
    castleGift(c) {
      if (this.over || !c || c.side === 'ally') return false;
      const cost = this.castleCost(c);
      if (this.gold < cost) return false;
      this.gold -= cost; this.stats.spent += cost;
      this.castleTurn(c, 'ally', 'gift');
      return true;
    }
    // 무사를 성 앞으로 보낸다. 가 있는 동안 무사는 싸우지 않는다(다른 곳으로 옮기면 그만둔다. 쌓인 시간은 남는다).
    castleSend(c) {
      const h = this.hero;
      if (this.over || !c || c.side === 'ally' || !h || h.dead) return false;
      const dx = c.x - c.gx, dy = c.y - c.gy, L = Math.hypot(dx, dy) || 1;
      h.envoy = c;
      h.rally = { x: c.gx + (dx / L) * 18, y: c.gy + (dy / L) * 18 };
      this.release(h);
      this.ev('rally', { x: h.rally.x, y: h.rally.y, hero: true });
      return true;
    }
    castleTurn(c, side, how) {
      c.side = side; c.talk = 0; c.how = how;
      if (side === 'ally') {
        const tier = clamp((this.caps.towers.barracks || 1) - 1, 0, 2);
        c.tower = new Tower(this, 'barracks', { x: c.x, y: c.y }, { castle: c, tier, rally: { x: c.gx, y: c.gy } });
        for (const s of this.spots) if (s.castle === c.i) s.locked = false;
        if (this.hero && this.hero.envoy === c) this.hero.envoy = null;
      }
      this.stats.castle = how;
      if (how !== 'start') this.ev('castle', { x: c.x, y: c.y, i: c.i, side, how });
    }
    siegeEnter(e) {
      const c = e.raid;
      e.dead = true;
      c.hold--;
      this.ev('siege', { x: c.x, y: c.y, hold: c.hold });
      if (c.hold <= 0) this.castleTurn(c, 'enemy', 'siege');
    }
    // 배가 나루에 닿았다: 배는 사라지고 타고 있던 군사가 내린다(물 위에서 부서진 배는 아무도 내리지 못한다)
    landBoat(e) {
      e.dead = true;
      this.stats.landed++;
      const c = e.t.carry;
      if (c) for (let i = 0; i < c.n; i++) this.spawnEnemy(c.type, e.path, Math.min(e.landD + 4 + i * 12, e.path.total - 6));
      this.ev('land', { x: e.x, y: e.y, type: e.type });
    }

    /* 군사·무사 공통 유닛 */
    makeUnit(o) {
      const u = { id: this.nextId++, kind: o.kind, x: o.x, y: o.y, rally: { x: o.rx, y: o.ry }, r: o.r || 8,
        hpMax: o.hp, hp: o.hp, armor: o.armor || 0, dmgMin: o.dmg[0], dmgMax: o.dmg[1], cd: o.cd || 1, atkT: 0.2,
        speed: o.speed || 80, aggro: o.aggro || 62, enemy: null, dead: false, idleT: 0, regen: o.regen || 0,
        owner: o.owner || null, expire: o.expire || 0, ranged: o.ranged || null, rT: 0.3,
        armorBuff: 0, haste: 1, buffT: 0, color: o.color || '#7fb2ff', face: 1, swingT: 0 };
      this.units.push(u);
      return u;
    }
    release(u) {
      if (u.enemy) { if (u.enemy.blockedBy === u) u.enemy.blockedBy = null; u.enemy = null; }
    }
    spawnHero(id, level) {
      const H = PK.HEROES[id], b = H.base, m = PK.heroStatMul(level) * this.mods.hero.power;
      const p0 = this.paths.find((p) => !PK.waterEnd(this.stage, p.idx)) || this.paths[0]; // 물길이 아닌 첫 길
      const st = p0.pos(Math.min(p0.total * 0.32, 520));
      const u = this.makeUnit({ kind: 'hero', x: st.x, y: st.y, rx: st.x, ry: st.y, r: 12, hp: Math.round(b.hp * m), armor: b.armor,
        dmg: [b.dmg[0] * m, b.dmg[1] * m], cd: b.cd, speed: b.speed, aggro: b.aggro, regen: 0, color: H.color,
        ranged: b.ranged ? { range: b.ranged.range, dmgMin: b.ranged.dmg[0] * m, dmgMax: b.ranged.dmg[1] * m, cd: b.ranged.cd, dmgType: b.ranged.type,
          splash: b.ranged.splash || 0, ps: b.ranged.ps, air: true, proj: b.ranged.type === 'magic' ? 'bolt' : 'arrow', fx: null, pierce: 0, crit: null } : null });
      u.heroId = id; u.level = level; u.respT = 0;
      u.skills = H.skills.map((sk) => ({ def: sk, cdT: 0, unlocked: level >= sk.lvl }));
      u.envoy = null; // 호족의 성을 설득하러 가 있으면 그 성
      u.sway = H.sway || null; u.swayT = 1; // 알아보는 병사가 있는 무사(견훤)
      this.hero = u;
      return u;
    }
    heroMove(x, y) {
      const h = this.hero;
      if (!h || h.dead || this.over) return false;
      h.rally = { x: clamp(x, 12, PK.W - 12), y: clamp(y, 12, PK.H - 12) };
      h.envoy = null;
      this.release(h);
      this.ev('rally', { x: h.rally.x, y: h.rally.y, hero: true });
      return true;
    }
    heroSkill(i, x, y) {
      const h = this.hero;
      if (!h || h.dead || h.envoy || this.over) return false;
      const s = h.skills[i];
      if (!s || !s.unlocked || s.cdT > 0) return false;
      const d = s.def, km = PK.heroSkillMul(h.level) * this.mods.hero.power;
      if (d.kind === 'aoe') {
        let cx = h.x, cy = h.y;
        if (!d.self) {
          const dx = x - h.x, dy = y - h.y, dd = Math.hypot(dx, dy) || 1;
          cx = x; cy = y;
          if (dd > d.range) { cx = h.x + (dx / dd) * d.range; cy = h.y + (dy / dd) * d.range; }
        }
        const fx = {};
        if (d.stun) fx.stun = d.stun;
        if (d.slow) fx.slow = d.slow;
        if (d.poison) fx.poison = { dps: d.poison.dps * km, dur: d.poison.dur };
        const P = { dmg: this.rand(d.dmg[0], d.dmg[1]) * km, type: d.type, fx: Object.keys(fx).length ? fx : null, src: h, pierce: 0 };
        this.splashAt(cx, cy, d.radius, P, false);
        this.ev('skill', { id: d.id, x: cx, y: cy, r: d.radius, color: h.color });
      } else if (d.kind === 'guard') {
        h.hp = Math.min(h.hpMax, h.hp + h.hpMax * d.heal);
        h.armorBuff = d.armor; h.buffT = d.dur;
        for (const u of this.units) {
          if (u === h || u.dead || dist(h.x, h.y, u.x, u.y) > d.radius) continue;
          u.hp = Math.min(u.hpMax, u.hp + u.hpMax * d.allyHeal);
          u.armorBuff = d.armor; u.buffT = d.dur;
        }
        this.ev('skill', { id: d.id, x: h.x, y: h.y, r: d.radius, color: '#6bd38a' });
      } else if (d.kind === 'haste') {
        h.haste = d.mul; h.buffT = d.dur;
        this.ev('skill', { id: d.id, x: h.x, y: h.y, r: 40, color: h.color });
      } else if (d.kind === 'turn') {
        const list = this.turnable(d);
        if (!list.length) return false; // 곁에 힘이 빠진 적이 없으면 쓰지 않은 것으로 친다
        for (const e of list) this.turnEnemy(e, d);
        this.ev('skill', { id: d.id, x: h.x, y: h.y, r: d.radius, color: h.color, turned: list.length });
      }
      s.cdT = d.cd;
      return true;
    }
    // 귀순할 적: 무사 둘레에서 힘이 빠진 병사 가운데 튼튼한 차례로 n 명. 적장 · 배 · 수레 · 하늘의 적 · 붙어 싸우지 않는 적은 빠진다
    turnable(d) {
      const h = this.hero;
      if (!h || h.dead) return [];
      return this.enemies.filter((e) => !e.dead && !e.leaked && !e.boss && !e.boat && !e.flying && !e.t.cart && e.dmgMax > 0 &&
        e.hp <= e.hpMax * d.below && dist(h.x, h.y, e.x, e.y) <= d.radius + e.r * 0.5).sort((a, b) => b.hpMax - a.hpMax || a.id - b.id).slice(0, d.n);
    }
    // 적 병사가 창을 돌린다: 적으로는 사라지고(현상금은 받는다), 그 자리에서 제 힘 그대로 잠시 우리 편으로 싸운다
    turnEnemy(e, d) {
      e.dead = true;
      this.gold += e.bounty; this.stats.earned += e.bounty; this.stats.kills++; this.stats.turned++;
      const u = this.makeUnit({ kind: 'turned', x: e.x, y: e.y, rx: e.x, ry: e.y, r: Math.min(e.r, 12), hp: Math.max(1, Math.round(e.hpMax * d.keep)), armor: e.armor,
        dmg: [e.dmgMin * e.dmgMul, e.dmgMax * e.dmgMul], cd: e.cd, speed: Math.max(70, e.t.speed), aggro: 70, color: '#9fd0ff', expire: this.time + d.dur });
      u.lvl = 1; u.face = -e.face;
      u.look = { t: e.t, r: e.r, id: e.id, armor: e.armor, mr: e.mr }; // 화면은 적일 때의 모습에 우리 깃발을 달아 그린다
      this.ev('turned', { x: e.x, y: e.y, bounty: e.bounty });
    }

    /* ── 창을 내려놓는다 ──────────────────────────────────────
     *   그 자리에서 싸움을 그만두고 떠난다. 쓰러뜨린 것과 같이 현상금을 받는다. */
    layDown(e, name) {
      e.dead = true;
      this.gold += e.bounty; this.stats.earned += e.bounty; this.stats.kills++; this.stats.yielded++;
      this.ev('yield', { x: e.x, y: e.y, type: e.type, r: e.r, face: e.face, bounty: e.bounty, name: name || null });
    }
    // 견훤 둘레에서 창을 내려놓을 병사: 가장 가까운 사람 하나. 적장 · 배 · 수레 · 하늘의 적은 빠진다
    swayTarget(h) {
      let best = null, bd = h.sway.radius;
      for (const e of this.enemies) {
        if (e.dead || e.leaked || e.boss || e.boat || e.flying || e.t.cart || e.parley) continue;
        const dd = dist(h.x, h.y, e.x, e.y);
        if (dd <= bd) { bd = dd; best = e; }
      }
      return best;
    }
    // 창을 내려놓으러 오는 장수가 멈춰 섰다. 마지막 장수까지 내려놓으면 그것을 본 적들이 잠시 멈춘다
    parleyStop(e) {
      const P = this.stage.parley, G = this.guest;
      this.layDown(e, e.parley.name);
      if (!G || --G.left > 0) return;
      G.until = this.time + 4;
      for (const o of this.enemies) if (!o.dead && !o.leaked && !o.boss && !o.boat) o.stunT = Math.max(o.stunT, P.daze);
      this.ev('dazed', { x: e.x, y: e.y, secs: P.daze });
    }

    /* 주문 */
    castSpell(id, x, y) {
      const sp = this.spells[id];
      if (!sp || !sp.enabled || sp.cdT > 0 || this.over) return false;
      const D = PK.SPELLS[id];
      if (id === 'meteor') {
        this.delayed.push({ at: this.time + D.delay, kind: 'meteor', x, y });
        this.ev('meteorCast', { x, y, r: D.radius });
      } else if (id === 'reinf') {
        const n = this.nearestPath(x, y, true);
        const R = this.mods.reinf, count = D.count + R.count, hpw = R.power * R.hp * this.spellScale, dpw = R.power * R.dmg * this.spellScale;
        const slots = count === 4 ? SLOT4 : SLOT;
        for (let i = 0; i < count; i++) {
          const o = slots[i % slots.length];
          const u = this.makeUnit({ kind: 'reinf', x: n.x + o[0], y: n.y + o[1], rx: n.x + o[0], ry: n.y + o[1], r: 8, hp: Math.round(D.hp * hpw),
            armor: D.armor, dmg: [D.dmg[0] * dpw, D.dmg[1] * dpw], cd: 1, speed: 80, aggro: 66, color: '#9fd0ff', expire: this.time + D.dur });
          u.lvl = 1;
        }
        this.ev('reinf', { x: n.x, y: n.y });
      }
      sp.cdT = sp.cd;
      return true;
    }

    /* 웨이브 */
    startWave() {
      this.waveIndex++;
      const w = this.waves[this.waveIndex], t0 = this.time;
      for (const g of w.groups) for (let i = 0; i < g.count; i++) this.spawnQueue.push({ at: t0 + g.delay + i * g.gap, type: g.type, path: g.path, raid: g.raid });
      // 견훤 편이 된 성에서는 웨이브마다 적이 더 나온다(그 웨이브 예산의 몫만큼, 성문에서)
      for (const c of this.castles) {
        if (c.side !== 'enemy') continue;
        const n = Math.max(1, Math.round((w.budget * PK.CASTLE.share) / PK.ENEMIES[c.def.foe].threat));
        for (let i = 0; i < n; i++) this.spawnQueue.push({ at: t0 + 2 + i * 0.9, type: c.def.foe, path: c.def.path, d0: c.gd });
        this.ev('castleOut', { x: c.x, y: c.y, n });
      }
      // 일리천: 견훤이 앞에 나와 서고, 그를 알아본 장수들이 창을 내려놓으러 온다
      const P = this.stage.parley;
      if (P && P.wave === this.waveIndex + 1) {
        const total = this.paths[0].total;
        P.names.forEach((name, i) => this.spawnQueue.push({ at: t0 + 2 + i * 1.1, type: P.type, path: 0, parley: { name, stop: total * P.stop - i * 44 } }));
        this.guest = { who: P.who, x: P.at[0], y: P.at[1], left: P.names.length, until: null };
        this.ev('parley', { who: P.who, n: P.names.length, x: P.at[0], y: P.at[1] });
      }
      this.spawnQueue.sort((a, b) => a.at - b.at);
      this.phase = 'spawning';
      if (this.holdMax && this.waveIndex === this.waves.length - 1) { this.holdT = this.holdMax; this.ev('hold', { secs: this.holdMax }); }
      this.ev('wave', { n: this.waveIndex + 1, total: this.waves.length, boss: w.theme === 'B' || w.theme === 'H', hold: w.theme === 'H' ? this.holdMax : 0, last: this.waveIndex === this.waves.length - 1 });
    }
    earlyBonus() { return this.phase === 'interval' ? Math.ceil(this.nextWaveT * 1.5) : 0; }
    callWave() {
      if (this.over) return false;
      if (this.phase === 'prep') { this.startWave(); return true; }
      if (this.phase === 'interval') {
        const bonus = this.earlyBonus();
        if (bonus > 0) { this.gold += bonus; this.stats.earned += bonus; this.stats.bonus += bonus; this.ev('bonus', { v: bonus }); }
        for (const id in this.spells) this.spells[id].cdT = Math.max(0, this.spells[id].cdT - this.nextWaveT);
        this.startWave();
        return true;
      }
      return false;
    }
    spawnEnemy(type, path, d0) {
      const e = new Enemy(this, type, path, d0);
      this.spawnBuf.push(e);
      if (!this.seen[type]) { this.seen[type] = true; this.ev('newEnemy', { type }); }
      return e;
    }

    /* 적 능력 */
    healAura(src) {
      const h = src.t.heal;
      let any = false;
      for (const e of this.enemies) {
        if (e === src || e.dead || e.leaked || e.hp >= e.hpMax) continue;
        if (dist(src.x, src.y, e.x, e.y) <= h.radius) { e.hp = Math.min(e.hpMax, e.hp + h.amount * src.hm); any = true; }
      }
      if (any) this.ev('heal', { x: src.x, y: src.y, r: h.radius });
    }
    summonFrom(src, type, n) {
      // 배를 부르는 적장: 배는 적장 곁이 아니라 물길의 들머리에서 한 척씩 들어온다
      const wet = PK.ENEMIES[type].boat ? this.paths.find((p) => PK.waterEnd(this.stage, p.idx)) : null;
      if (wet) {
        for (let i = 0; i < n; i++) { this.spawnQueue.push({ at: this.time + i * PK.ENEMIES[type].gap, type, path: wet.idx }); src.spawned++; }
        this.spawnQueue.sort((a, b) => a.at - b.at);
        this.ev('summon', { x: src.x, y: src.y, r: src.r + 20, boat: true });
        return;
      }
      for (let i = 0; i < n; i++) {
        const d = clamp(src.d + (i - (n - 1) / 2) * 18 - 4, 0, Math.max(0, src.path.total - 6));
        this.spawnEnemy(type, src.path, d);
        src.spawned++;
      }
      this.ev('summon', { x: src.x, y: src.y, r: src.r + 20 });
    }
    silenceTowers(src) {
      const s = src.t.silence;
      for (const t of this.towers) if (t.kind !== 'barracks' && dist(src.x, src.y, t.x, t.y) <= s.radius) t.silT = s.dur;
      this.ev('silence', { x: src.x, y: src.y, r: s.radius });
    }

    /* 공격 처리 */
    pickTarget(x, y, range, air, mode) {
      let best = null, bv = -1e18;
      for (const e of this.enemies) {
        if (e.dead || e.leaked || e.invuln || (e.flying && !air)) continue;
        if (dist(x, y, e.x, e.y) > range + e.r * 0.5) continue;
        const v = mode === 'strong' ? e.hp : e.d - e.path.total;
        if (v > bv) { bv = v; best = e; }
      }
      return best;
    }
    fire(src, tg, s) {
      let dmg = this.rand(s.dmgMin, s.dmgMax), crit = false;
      if (s.crit && this.rnd() < s.crit.chance) { dmg *= s.crit.mul; crit = true; }
      const P = { dmg, type: s.dmgType, splash: s.splash, fx: s.fx, src, crit, air: s.air, pierce: s.pierce || 0 };
      const color = src.color;
      if (s.nova) {
        // 큰 종: 탑 둘레의 모든 적에게 한꺼번에 닿는다
        this.splashAt(src.x, src.y, s.range, P, !s.air);
        this.ev('nova', { x: src.x, y: src.y, r: s.range, color });
        this.ev('shot', { kind: 'bell' });
        return;
      }
      if (s.instant && s.line) {
        // 큰 쇠뇌: 과녁 쪽으로 곧게 나아가며, 화살길 위의 적을 앞에서부터 n 명 꿰뚫는다
        const dx0 = tg.x - src.x, dy0 = tg.y - src.y, L = Math.hypot(dx0, dy0) || 1, ux = dx0 / L, uy = dy0 / L, len = s.range + 40, hits = [];
        for (const e of this.enemies) {
          if (e.dead || e.leaked || e.invuln || (e.flying && !s.air)) continue;
          const dx = e.x - src.x, dy = e.y - src.y, along = dx * ux + dy * uy;
          if (along < 0 || along > len || Math.abs(dx * uy - dy * ux) > s.line.w + e.r * 0.5) continue;
          hits.push({ e, along });
        }
        hits.sort((a, b) => a.along - b.along);
        hits.length = Math.min(hits.length, s.line.n);
        const end = hits.length >= s.line.n ? hits[hits.length - 1].along + 10 : len;
        for (const h of hits) this.hitEnemy(h.e, P);
        this.ev('beam', { x1: src.x, y1: src.y - 14, x2: src.x + ux * end, y2: src.y + uy * end, color, crit, thick: true, pts: hits.map((h) => ({ x: h.e.x, y: h.e.y })) });
        this.ev('shot', { kind: 'ballista' });
        return;
      }
      if (s.instant) {
        if (s.chain) {
          const pts = [{ x: src.x, y: src.y - 14 }], hit = [tg];
          let cur = tg, d = dmg;
          this.hitEnemy(cur, P);
          pts.push({ x: cur.x, y: cur.y });
          for (let k = 1; k < s.chain.n; k++) {
            let nx = null, nd = 1e9;
            for (const e of this.enemies) {
              if (e.dead || e.leaked || hit.indexOf(e) >= 0) continue;
              const dd = dist(cur.x, cur.y, e.x, e.y);
              if (dd <= s.chain.range && dd < nd) { nd = dd; nx = e; }
            }
            if (!nx) break;
            d *= s.chain.falloff;
            this.hitEnemy(nx, { dmg: d, type: P.type, fx: null, src, crit: false, pierce: P.pierce });
            hit.push(nx); pts.push({ x: nx.x, y: nx.y }); cur = nx;
          }
          this.ev('bolt', { pts, color });
        } else {
          this.ev('beam', { x1: src.x, y1: src.y - 14, x2: tg.x, y2: tg.y, color, crit });
          this.hitEnemy(tg, P);
        }
        this.ev('shot', { kind: s.chain ? 'tesla' : 'sniper' });
      } else {
        this.projectiles.push({ x: src.x, y: src.y - (src.spot ? 14 : 4), tx: tg.x, ty: tg.y, target: tg, speed: s.ps, P, kind: s.proj, color, dead: false });
        this.ev('shot', { kind: s.proj });
      }
    }
    hitEnemy(e, P) {
      if (e.dead || e.invuln) return;
      this.damage(e, P.dmg, P.type, P.src, false, P.pierce, P.crit);
      if (P.fx && !e.dead) this.applyFx(e, P.fx, P.src);
    }
    splashAt(x, y, r, P, groundOnly) {
      for (const e of this.enemies) {
        if (e.dead || e.leaked || (groundOnly && e.flying)) continue;
        if (dist(x, y, e.x, e.y) <= r + e.r * 0.5) this.hitEnemy(e, P);
      }
    }
    applyFx(e, fx, src) {
      if (fx.slow) {
        let f = fx.slow.f;
        if (e.boss) f = 1 - (1 - f) * 0.5;
        if (e.slowT <= 0 || f < e.slowF) e.slowF = f;
        e.slowT = Math.max(e.slowT, fx.slow.dur);
      }
      const dot = fx.burn || fx.poison; // 불이 붙거나 독이 퍼진다: 둘 다 시간이 지나며 피해를 준다(겹치지 않고 새로 붙는다)
      if (dot) { e.dotDps = e.dotT > 0 ? Math.max(e.dotDps, dot.dps) : dot.dps; e.dotT = dot.dur; e.dotSrc = src; e.dotKind = fx.burn ? 'burn' : 'poison'; }
      // 힘 빼기(연등): 적장에게는 반만 듣는다
      if (fx.weak) { e.weakF = e.boss ? fx.weak.f * 0.5 : fx.weak.f; e.weakT = fx.weak.dur; }
      if (fx.stun) {
        if (e.boss) { e.slowF = Math.min(e.slowF, 0.6); e.slowT = Math.max(e.slowT, fx.stun); }
        else e.stunT = Math.max(e.stunT, fx.stun);
      }
      if (fx.vuln) { e.vulnF = fx.vuln.f; e.vulnT = fx.vuln.dur; }
    }
    damage(e, amount, type, src, silent, pierce, crit) {
      if (e.dead || e.invuln) return 0;
      let d = amount;
      if (type === 'physical') d *= 1 - e.armor;
      else if (type === 'magic') d *= 1 - e.mr * (1 - (pierce || 0));
      if (e.vulnT > 0) d *= 1 + e.vulnF;
      e.hp -= d;
      if (!silent) this.ev('hit', { x: e.x, y: e.y - e.r, v: d, crit: !!crit, weak: (type === 'physical' && e.armor >= 0.5) || (type === 'magic' && e.mr >= 0.5), kind: type });
      if (e.hp <= 0) this.kill(e, src);
      return d;
    }
    kill(e, src) {
      e.dead = true; e.hp = 0;
      this.gold += e.bounty; this.stats.earned += e.bounty; this.stats.kills++;
      if (e.boat) this.stats.sunk++;
      this.ev('kill', { x: e.x, y: e.y, type: e.type, bounty: e.bounty, boss: e.boss, color: e.t.color, r: e.r, boat: e.boat, out: e.t.out || null, face: e.face });
      const t = e.t;
      if (t.split) for (let i = 0; i < t.split.n; i++) this.spawnEnemy(t.split.type, e.path, Math.max(0, e.d - 12 + i * 12));
      if (t.explode) {
        for (const u of this.units) if (!u.dead && dist(e.x, e.y, u.x, u.y) <= t.explode.radius) this.damageUnit(u, t.explode.dmg * e.dmgMul, e);
        this.ev('explode', { x: e.x, y: e.y, r: t.explode.radius });
      }
    }
    damageUnit(u, amount, src) {
      if (u.dead) return;
      u.hp -= amount * (1 - Math.min(0.9, u.armor + (u.armorBuff || 0)));
      this.ev('uhit', { x: u.x, y: u.y, hero: u.kind === 'hero' });
      if (u.hp <= 0) {
        u.dead = true; u.hp = 0;
        this.release(u);
        if (u.kind === 'hero') u.respT = PK.HERO_RESPAWN;
        this.ev('udead', { x: u.x, y: u.y, hero: u.kind === 'hero', color: u.color });
      }
    }

    /* 유닛 갱신 */
    assignUnits() {
      for (const u of this.units) {
        if (u.dead || u.envoy) continue;
        const assisting = u.enemy && u.enemy.blockedBy !== u;
        if (u.enemy && !assisting) continue;
        let best = null, bd = 1e9, assist = null, ad = 1e9;
        for (const e of this.enemies) {
          if (e.dead || e.leaked || e.unblockable) continue;
          if (dist(u.rally.x, u.rally.y, e.x, e.y) > u.aggro) continue;
          const dd = dist(u.x, u.y, e.x, e.y);
          if (!e.blockedBy || e.blockedBy.dead) { if (dd < bd) { bd = dd; best = e; } }
          else if (dd < ad) { ad = dd; assist = e; }
        }
        if (best) { u.enemy = best; best.blockedBy = u; }
        else if (!u.enemy && assist) u.enemy = assist;
      }
    }
    moveUnit(u, tx, ty, dt) {
      const dx = tx - u.x, dy = ty - u.y, dd = Math.hypot(dx, dy);
      if (dd < 1) return true;
      const step = Math.min(u.speed * dt, dd);
      u.x += (dx / dd) * step; u.y += (dy / dd) * step;
      if (Math.abs(dx) > 0.5) u.face = dx > 0 ? 1 : -1;
      return dd <= step + 0.5;
    }
    updateUnit(u, dt) {
      if (u.expire && this.time >= u.expire) { u.dead = true; this.release(u); this.ev('uexpire', { x: u.x, y: u.y }); return; }
      if (u.buffT > 0) { u.buffT -= dt; if (u.buffT <= 0) { u.armorBuff = 0; u.haste = 1; } }
      if (u.swingT > 0) u.swingT -= dt;
      let e = u.enemy, melee = false;
      if (e && (e.dead || e.leaked || dist(u.rally.x, u.rally.y, e.x, e.y) > u.aggro + 48)) { this.release(u); e = null; }
      if (e) {
        u.idleT = 0;
        const reach = u.r + e.r + 6;
        if (dist(u.x, u.y, e.x, e.y) > reach) this.moveUnit(u, e.x, e.y, dt);
        else {
          melee = true;
          if (!e.blockedBy || e.blockedBy.dead) e.blockedBy = u;
          u.face = e.x >= u.x ? 1 : -1;
          u.atkT -= dt * u.haste;
          if (u.atkT <= 0) {
            u.atkT = u.cd; u.swingT = 0.2;
            const hp0 = e.hp;
            this.damage(e, this.rand(u.dmgMin, u.dmgMax), 'physical', u, false, 0, false);
            // 화면이 칼자국과 피해 숫자를 그릴 수 있게 누가 어디서 얼마나 쳤는지 함께 알린다
            this.ev('melee', { x: e.x, y: e.y, r: e.r, ux: u.x, uy: u.y, hero: u.kind === 'hero', color: u.color, v: hp0 - Math.max(0, e.hp) });
          }
        }
      } else {
        this.moveUnit(u, u.rally.x, u.rally.y, dt);
        u.idleT += dt;
        if (u.idleT > 2 && u.hp < u.hpMax) u.hp = Math.min(u.hpMax, u.hp + u.hpMax * 0.1 * dt);
      }
      if (u.regen && u.hp < u.hpMax) u.hp = Math.min(u.hpMax, u.hp + u.hpMax * u.regen * dt);
      if (u.ranged && !melee && !u.envoy) {
        u.rT -= dt * u.haste;
        if (u.rT <= 0) {
          const tg = this.pickTarget(u.x, u.y, u.ranged.range, true, 'first');
          if (tg) { u.rT = u.ranged.cd; u.face = tg.x >= u.x ? 1 : -1; u.swingT = 0.15; this.fire(u, tg, u.ranged); }
          else u.rT = 0.12;
        }
      }
    }

    /* 메인 갱신 */
    update(dt) {
      if (this.over) return;
      this.time += dt;
      // 지연 효과(불화살 비가 떨어지는 때 등)
      for (let i = this.delayed.length - 1; i >= 0; i--) {
        if (this.delayed[i].at > this.time) continue;
        const d = this.delayed.splice(i, 1)[0];
        if (d.kind === 'meteor') {
          const D = PK.SPELLS.meteor;
          const P = { dmg: this.rand(D.dmg[0], D.dmg[1]) * this.spellScale * this.mods.meteor.dmg, type: 'true', fx: null, src: null, pierce: 0 };
          this.splashAt(d.x, d.y, D.radius, P, false);
          this.ev('meteor', { x: d.x, y: d.y, r: D.radius });
        }
      }
      // 스폰
      while (this.spawnQueue.length && this.spawnQueue[0].at <= this.time) {
        const s = this.spawnQueue.shift();
        const e = this.spawnEnemy(s.type, this.paths[s.path] || this.paths[0], s.d0 || 0);
        if (s.raid != null) e.raid = this.castles[s.raid] || null;
        if (s.parley) { e.parley = s.parley; e.invuln = true; } // 싸우러 온 것이 아니므로 탑도 쏘지 않는다
      }
      if (this.phase === 'spawning' && !this.spawnQueue.length) {
        if (this.waveIndex < this.waves.length - 1) { this.phase = 'interval'; this.nextWaveT = this.waves[this.waveIndex].interval; }
        else this.phase = 'final';
      } else if (this.phase === 'interval') {
        this.nextWaveT -= dt;
        if (this.nextWaveT <= 0) { this.nextWaveT = 0; this.startWave(); }
      }
      if (this.spawnBuf.length) { for (const e of this.spawnBuf) this.enemies.push(e); this.spawnBuf.length = 0; }

      // 적장의 위세(frostAura): 가까운 탑의 공격을 늦춘다
      for (const t of this.towers) t.cdMul = 1;
      for (const e of this.enemies) {
        if (!e.t.frostAura || e.dead) continue;
        for (const t of this.towers) if (dist(e.x, e.y, t.x, t.y) <= e.t.frostAura.radius) t.cdMul = e.t.frostAura.cdMul;
      }

      this.assignUnits();
      for (const e of this.enemies) {
        if (e.dead) continue;
        e.update(dt, this);
        if (e.leaked && !e.dead) {
          e.dead = true;
          this.lives -= e.lifeCost; this.stats.leaked++;
          this.ev('leak', { x: e.x, y: e.y, n: e.lifeCost });
          if (this.lives <= 0) { this.lives = 0; this.end(false); return; }
        }
      }
      for (const u of this.units) if (!u.dead) this.updateUnit(u, dt);
      const h = this.hero;
      if (h) {
        if (h.dead) {
          h.respT -= dt;
          if (h.respT <= 0) { h.dead = false; h.hp = h.hpMax; h.x = h.rally.x; h.y = h.rally.y; h.enemy = null; h.idleT = 0; this.ev('revive', { x: h.x, y: h.y }); }
        }
        for (const s of h.skills) if (s.cdT > 0) s.cdT -= dt;
        // 견훤을 알아본 병사가 창을 내려놓는다(곁에 병사가 있을 때만 때가 간다)
        if (h.sway && !h.dead && !h.envoy) {
          h.swayT -= dt;
          if (h.swayT <= 0) { const e = this.swayTarget(h); if (e) { this.layDown(e); h.swayT = h.sway.every; } else h.swayT = 0; }
        }
        // 성 앞에 서 있는 동안 설득이 쌓인다(싸움이 벌어지는 동안에만 — 준비 시간에는 쌓이지 않는다)
        const c = h.envoy;
        if (c && !h.dead && this.phase !== 'prep' && dist(h.x, h.y, h.rally.x, h.rally.y) < 6) {
          c.talk += dt;
          if (c.talk >= this.castleNeed(c)) this.castleTurn(c, 'ally', 'hero');
        }
      }
      if (this.guest && this.guest.until !== null && this.time >= this.guest.until) this.guest = null;
      for (const t of this.towers) t.update(dt);
      for (const c of this.castles) if (c.tower) c.tower.update(dt);

      for (const p of this.projectiles) {
        const tg = p.target;
        if (tg && !tg.dead && !tg.leaked) { p.tx = tg.x; p.ty = tg.y - (tg.flying ? 12 : 0); }
        else if (!p.P.splash) { p.dead = true; continue; }
        const dx = p.tx - p.x, dy = p.ty - p.y, dd = Math.hypot(dx, dy), step = p.speed * dt;
        if (dd <= step + 6) {
          p.dead = true; p.x = p.tx; p.y = p.ty;
          if (p.P.splash) { this.splashAt(p.x, p.y, p.P.splash, p.P, !p.P.air); this.ev('boom', { x: p.x, y: p.y, r: p.P.splash, color: p.color, kind: p.kind }); }
          else if (tg && !tg.dead) { this.hitEnemy(tg, p.P); this.ev('pop', { x: p.x, y: p.y, color: p.color }); }
        } else { p.x += (dx / dd) * step; p.y += (dy / dd) * step; p.ang = Math.atan2(dy, dx); }
      }
      for (const id in this.spells) if (this.spells[id].cdT > 0) this.spells[id].cdT -= dt;

      if (this.spawnBuf.length) { for (const e of this.spawnBuf) this.enemies.push(e); this.spawnBuf.length = 0; }
      this.enemies = this.enemies.filter((e) => !e.dead);
      this.projectiles = this.projectiles.filter((p) => !p.dead);
      this.units = this.units.filter((u) => !u.dead || u.kind === 'hero');

      if (this.holdT != null) {
        this.holdT -= dt;
        if (this.holdT <= 0) { this.holdT = 0; this.end(true); return; }
      }
      if (this.phase === 'final' && this.enemies.length === 0 && !this.spawnQueue.length) this.end(true);
    }
    end(won) {
      this.over = true; this.won = won;
      this.ev('end', { won, hold: this.holdT != null });
    }
    stars() { return this.won ? PK.starsFor(this.lives, this.livesMax) : 0; }
  }

  PK.Enemy = Enemy; PK.Tower = Tower; PK.Game = Game;
})();
