/*
 * skills.js — 영웅 기술이 실제로 하는 일(DOM 없음). 수치와 설명은 data-meta.js 의 skills[] 에 있고, 여기에는 종류(kind)마다 한 가지 동작을 적는다.
 *   PK.SKILL_DO[kind](g, h, d, km, x, y)   g 전투 / h 쓰는 영웅 / d 기술 자료 / km 피해 배율(레벨·업그레이드·인연) / x, y 누른 곳
 *   쓸 상대가 없어 아무 일도 못 했으면 false 를 돌려준다 — 그러면 재사용 시간이 들지 않는다.
 *   여러 번에 걸친 공격(칠지도·함대·용)은 g.delayed 에 'strike' 로 예약하고, 바닥에 남는 것(화살비·영토·순수비)은 g.zones 에 둔다.
 */
(function () {
  const PK = (window.PK = window.PK || {});
  const dist = PK.dist, clamp = PK.clamp;

  // 어디에 쓸지 눌러서 정하는 기술인가(아니면 단추를 누르는 즉시 나간다)
  PK.skillAimed = (d) => !!d.range && !d.auto;

  const alive = (e) => !e.dead && !e.leaked;
  const inField = (e) => e.x > -6 && e.x < PK.W + 6 && e.y > -6 && e.y < PK.H + 6;
  const roll = (g, d, km) => g.rand(d.dmg[0], d.dmg[1]) * km;
  // 누른 곳. 사거리 밖이면 그 방향의 사거리 끝
  function aim(h, d, x, y) {
    const dx = x - h.x, dy = y - h.y, dd = Math.hypot(dx, dy) || 1;
    return dd > d.range ? { x: h.x + (dx / dd) * d.range, y: h.y + (dy / dd) * d.range } : { x, y };
  }
  function fxOf(d, km) {
    const fx = {};
    if (d.stun) fx.stun = d.stun;
    if (d.slow) fx.slow = d.slow;
    if (d.vuln) fx.vuln = d.vuln;
    if (d.weak) fx.weak = d.weak;
    if (d.poison) fx.poison = { dps: d.poison.dps * km, dur: d.poison.dur, spread: d.poison.spread || 0 };
    return Object.keys(fx).length ? fx : null;
  }
  const pack = (g, h, d, km) => ({ dmg: roll(g, d, km), type: d.type || 'physical', fx: fxOf(d, km), src: h, pierce: 0, pct: d.pct || 0 });
  const show = (g, h, d, x, y, r, color) => g.ev('skill', { id: d.id, name: d.name, x, y, r, hx: h.x, hy: h.y, color: color || h.color });
  // 영웅을 그 자리로 옮긴다(뛰어들기·돌격)
  function jump(g, h, x, y) {
    g.release(h);
    h.face = x >= h.x ? 1 : -1;
    h.x = clamp(x, 12, PK.W - 12); h.y = clamp(y, 12, PK.H - 12);
    h.swingT = 0.2;
  }
  const allies = (g) => g.units.filter((u) => !u.dead);

  PK.SKILL_DO = {
    // 한곳을 친다. rage: 다친 만큼 세진다 / pct: 적의 남은 체력에 비례하는 피해를 더한다
    aoe(g, h, d, km, x, y) {
      const p = d.self ? h : aim(h, d, x, y), P = pack(g, h, d, km);
      if (d.rage) P.dmg *= 1 + d.rage * (1 - h.hp / h.hpMax);
      g.splashAt(p.x, p.y, d.radius, P, false);
      show(g, h, d, p.x, p.y, d.radius);
    },
    // 자신과 주변 아군을 치유하고 방어를 높인다. bench: 밖에서 쉬는 영웅도 치유한다
    guard(g, h, d) {
      h.hp = Math.min(h.hpMax, h.hp + h.hpMax * d.heal);
      h.armorBuff = d.armor; h.buffT = d.dur;
      if (d.radius) for (const u of g.units) {
        if (u === h || u.dead || dist(h.x, h.y, u.x, u.y) > d.radius) continue;
        u.hp = Math.min(u.hpMax, u.hp + u.hpMax * d.allyHeal);
        u.armorBuff = d.armor; u.buffT = d.dur;
      }
      if (d.bench) for (const u of g.party) if (u !== h && !u.dead) u.hp = Math.min(u.hpMax, u.hp + u.hpMax * d.bench);
      show(g, h, d, h.x, h.y, d.radius || 46, '#6bd38a');
    },
    // 공격이 빨라진다. undying: 그동안 쓰러지지 않는다 / leech: 준 피해만큼 회복한다 / multi: 한 번에 여러 적을 쏜다
    haste(g, h, d) {
      h.haste = d.mul; h.buffT = d.dur; h.undying = !!d.undying; h.leech = d.leech || 0; h.multi = d.multi || 1;
      show(g, h, d, h.x, h.y, 40);
    },
    // 성문에 가장 가까운 적에게 단숨에 달려가 찌른다(전장 어디든)
    dash(g, h, d, km) {
      let tg = null;
      for (const e of g.enemies) if (alive(e) && !e.flying && inField(e) && (!tg || e.path.total - e.d < tg.path.total - tg.d)) tg = e;
      if (!tg) return false;
      const x0 = h.x, y0 = h.y, P = pack(g, h, d, km);
      jump(g, h, tg.x + (h.x <= tg.x ? -1 : 1) * (tg.r + h.r), tg.y);
      g.ev('rush', { x1: x0, y1: y0, x2: h.x, y2: h.y, w: 8, color: h.color });
      g.hitEnemy(tg, P);
      g.splashAt(tg.x, tg.y, d.radius, { dmg: P.dmg * 0.4, type: P.type, fx: P.fx, src: h, pierce: 0 }, true);
      show(g, h, d, tg.x, tg.y, d.radius);
    },
    // 누른 쪽으로 곧장 내달리며 지나는 적을 모두 친다
    line(g, h, d, km, x, y) {
      const dx = x - h.x, dy = y - h.y, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L, len = d.range, P = pack(g, h, d, km), x0 = h.x, y0 = h.y;
      const hit = [];
      for (const e of g.enemies) {
        if (!alive(e) || e.flying) continue;
        const ax = e.x - x0, ay = e.y - y0, t = ax * ux + ay * uy;
        if (t < -10 || t > len + e.r || Math.abs(ax * uy - ay * ux) > d.width / 2 + e.r) continue;
        hit.push(e);
      }
      for (const e of hit) { g.hitEnemy(e, P); if (!e.dead) g.pushBack(e, d.push); }
      jump(g, h, x0 + ux * len, y0 + uy * len);
      g.ev('rush', { x1: x0, y1: y0, x2: h.x, y2: h.y, w: d.width, color: h.color });
      show(g, h, d, h.x, h.y, 34);
    },
    // 누른 곳으로 뛰어내려 친다
    leap(g, h, d, km, x, y) {
      const p = aim(h, d, x, y), x0 = h.x, y0 = h.y;
      jump(g, h, p.x, p.y);
      g.ev('rush', { x1: x0, y1: y0, x2: h.x, y2: h.y, w: 6, color: h.color });
      g.splashAt(h.x, h.y, d.radius, pack(g, h, d, km), false);
      show(g, h, d, h.x, h.y, d.radius);
    },
    // 겁에 질린 적이 왔던 길로 달아난다
    fear(g, h, d, km) {
      g.splashAt(h.x, h.y, d.radius, pack(g, h, d, km), false);
      for (const e of g.enemies) if (alive(e) && dist(h.x, h.y, e.x, e.y) <= d.radius + e.r * 0.5) g.scare(e, d.dur);
      show(g, h, d, h.x, h.y, d.radius);
    },
    // 주변의 적을 길 뒤쪽으로 밀어낸다
    push(g, h, d, km) {
      const near = g.enemies.filter((e) => alive(e) && dist(h.x, h.y, e.x, e.y) <= d.radius + e.r * 0.5);
      g.splashAt(h.x, h.y, d.radius, pack(g, h, d, km), false);
      for (const e of near) if (!e.dead) g.pushBack(e, d.push);
      show(g, h, d, h.x, h.y, d.radius);
    },
    // 곁의 가장 튼튼한 적 하나를 길 뒤쪽으로 던진다. 떨어진 곳의 적도 다치고, 곁에 있던 적은 놀라 멈춘다(shock)
    throw(g, h, d, km) {
      let tg = null;
      for (const e of g.enemies) {
        if (!alive(e) || e.flying || dist(h.x, h.y, e.x, e.y) > d.reach + e.r) continue;
        if (!tg || (tg.boss && !e.boss) || (tg.boss === e.boss && e.hp > tg.hp)) tg = e;
      }
      if (!tg) return false;
      const x0 = tg.x, y0 = tg.y, P = pack(g, h, d, km);
      h.swingT = 0.2;
      for (const e of g.enemies) if (e !== tg && alive(e) && dist(h.x, h.y, e.x, e.y) <= d.reach) g.applyFx(e, { stun: d.shock }, h);
      g.pushBack(tg, d.push);
      g.ev('rush', { x1: x0, y1: y0, x2: tg.x, y2: tg.y, w: 10, color: h.color });
      g.hitEnemy(tg, P);
      g.splashAt(tg.x, tg.y, d.radius, { dmg: P.dmg * 0.5, type: P.type, fx: P.fx, src: h, pierce: 0 }, true);
      show(g, h, d, tg.x, tg.y, d.radius);
    },
    // 사거리 안에서 가장 튼튼한 적 하나에게 온 힘을 쏟는다
    snipe(g, h, d, km) {
      const tg = g.pickTarget(h.x, h.y, d.range, true, 'strong');
      if (!tg) return false;
      h.face = tg.x >= h.x ? 1 : -1; h.swingT = 0.2;
      g.ev('beam', { x1: h.x, y1: h.y - 8, x2: tg.x, y2: tg.y, color: h.color, crit: true });
      const P = pack(g, h, d, km);
      P.crit = true;
      g.hitEnemy(tg, P);
      show(g, h, d, tg.x, tg.y, 30);
    },
    // 칼 여러 자루가 저마다 다른 적을 찾아간다. 적이 적으면 같은 적에게 다시 꽂힌다
    knives(g, h, d, km) {
      const near = g.enemies.filter((e) => alive(e) && dist(h.x, h.y, e.x, e.y) <= d.range + e.r * 0.5).sort((a, b) => b.d - b.path.total - (a.d - a.path.total));
      if (!near.length) return false;
      const to = near.slice(0, d.n);
      for (let i = 0; i < d.n; i++) {
        const tg = to[i % to.length];
        g.projectiles.push({ x: h.x, y: h.y - 6, tx: tg.x, ty: tg.y, target: tg, speed: 520 - i * 25, P: { dmg: roll(g, d, km), type: 'physical', splash: 0, fx: null, src: h, crit: false, air: true, pierce: 0 }, kind: 'knife', color: h.color, dead: false });
      }
      h.swingT = 0.2;
      show(g, h, d, h.x, h.y, 34);
    },
    // 제자리에서 여러 번 거듭 벤다(영웅을 따라다닌다)
    flurry(g, h, d, km) {
      for (let i = 0; i < d.n; i++) g.delayed.push({ at: g.time + i * d.gap, kind: 'strike', follow: h, r: d.radius, P: pack(g, h, d, km), color: h.color, look: 'slash', n: i });
      show(g, h, d, h.x, h.y, d.radius);
    },
    // 누른 곳에서 가장 가까운 길을 따라 앞뒤로 차례차례 떨어진다
    barrage(g, h, d, km, x, y) {
      const p = aim(h, d, x, y), n = g.nearestPath(p.x, p.y);
      for (let i = 0; i < d.n; i++) {
        const q = n.path.pos(clamp(n.d + (i - (d.n - 1) / 2) * d.spread, 0, n.path.total));
        g.delayed.push({ at: g.time + 0.25 + i * d.gap, kind: 'strike', x: q.x, y: q.y, r: d.radius, P: pack(g, h, d, km), color: h.color, look: 'shell' });
      }
      show(g, h, d, n.x, n.y, d.radius);
    },
    // 누른 곳에서 솟아 길을 거슬러 올라가며 지나는 적을 모두 친다
    dragon(g, h, d, km, x, y) {
      const p = aim(h, d, x, y), n = g.nearestPath(p.x, p.y), steps = Math.ceil(d.len / 44), P = pack(g, h, d, km), hit = [];
      for (let i = 0; i <= steps; i++) {
        const at = n.d - (i * d.len) / steps, q = n.path.pos(Math.max(0, at)), q0 = n.path.pos(Math.max(0, at + 44));
        g.delayed.push({ at: g.time + i * 0.11, kind: 'strike', x: q.x, y: q.y, px: q0.x, py: q0.y, r: d.radius, P, color: h.color, look: 'dragon', once: hit });
        if (at <= 0) break;
      }
      show(g, h, d, n.x, n.y, d.radius);
    },
    // 바닥에 한동안 남는다. zone: rain 화살이 거듭 떨어진다 / land 적이 느려진다 / stele 가까운 탑이 빨라진다
    zone(g, h, d, km, x, y) {
      const p = PK.skillAimed(d) ? aim(h, d, x, y) : { x: h.x, y: h.y };
      if (d.dmg && !d.every) g.splashAt(p.x, p.y, d.radius, { dmg: roll(g, d, km), type: d.type || 'physical', fx: null, src: h, pierce: 0 }, false);
      g.zones.push({ kind: d.zone, x: p.x, y: p.y, r: d.radius, t: 0, dur: d.dur, every: d.every || 0, tick: 0, d, km, src: h, color: h.color });
      show(g, h, d, p.x, p.y, d.radius);
    },
    // 결사대가 영웅 곁에 나타나 함께 싸운다
    summon(g, h, d) {
      const m = PK.heroStatMul(h.level) * g.mods.hero.power * h.bond;
      for (let i = 0; i < d.n; i++) {
        const a = (Math.PI * 2 * (i + 0.5)) / d.n, x = clamp(h.x + Math.cos(a) * 24, 12, PK.W - 12), y = clamp(h.y + Math.sin(a) * 18, 12, PK.H - 12);
        const u = g.makeUnit({ kind: 'reinf', x, y, rx: x, ry: y, r: 8, hp: Math.round(d.hp * m), armor: d.armor || 0, dmg: [d.dmg[0] * m, d.dmg[1] * m], cd: d.cdHit || 1, speed: 95, aggro: 95, color: h.color, expire: g.time + d.dur });
        u.lvl = 1; u.troop = 'berserk'; u.band = true;
      }
      show(g, h, d, h.x, h.y, 50);
    },
    // 병영의 쓰러진 병사를 모두 일으키고 모든 병사를 치유한다
    rally(g, h, d) {
      for (const t of g.towers) if (t.kind === 'barracks') for (let i = 0; i < t.s.count; i++) if (!t.soldiers[i] || t.soldiers[i].dead) { t.respT[i] = null; t.spawnSoldier(i); g.ev('reinf', { x: t.x, y: t.y }); }
      for (const u of allies(g)) u.hp = Math.min(u.hpMax, u.hp + u.hpMax * d.heal);
      show(g, h, d, h.x, h.y, 60, '#6bd38a');
    },
    // 자신과 모든 병사의 공격이 세진다
    might(g, h, d) {
      for (const u of allies(g)) { u.might = d.mul; u.buffT = d.dur; }
      show(g, h, d, h.x, h.y, 70);
    },
    // 한동안 적을 쓰러뜨릴 때 골드를 더 얻는다
    bounty(g, h, d) {
      g.bountyT = d.dur; g.bountyMul = d.mul;
      h.hp = Math.min(h.hpMax, h.hp + h.hpMax * d.heal);
      show(g, h, d, h.x, h.y, 46, '#ffd23f');
    },
    // 맞바람: 전장의 모든 적이 느려지고, 나는 적은 뒤로 밀린다
    gale(g, h, d) {
      let any = false;
      for (const e of g.enemies) { if (!alive(e)) continue; any = true; g.applyFx(e, { slow: d.slow }, h); if (e.flying) g.pushBack(e, d.push); }
      if (!any) return false;
      g.ev('gale', { color: h.color });
      show(g, h, d, h.x, h.y, 60);
    },
    // 주문과, 쉬고 있는 영웅의 기술이 빨리 준비된다
    time(g, h, d) {
      for (const id in g.spells) g.spells[id].cdT = Math.max(0, g.spells[id].cdT - d.cut);
      for (const u of g.party) if (u !== h) for (const s of u.skills) s.cdT = Math.max(0, s.cdT - d.cut);
      h.hp = Math.min(h.hpMax, h.hp + h.hpMax * d.heal);
      show(g, h, d, h.x, h.y, 50);
    },
  };
})();
