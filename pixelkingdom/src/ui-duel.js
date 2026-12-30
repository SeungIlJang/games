/*
 * ui-duel.js — 일기토 창: 두 사람을 크게 마주 세우고, 적장의 자세를 보고 수를 고르게 한다.
 *   규칙과 결과는 engine.js(duelRound·duelAnswer·duelEnd)가 정한다. 여기서는 보여 주고 고른 수를 전하기만 한다.
 *   창이 떠 있는 동안 전장은 멈춰 있다.
 *
 *   이기는 조건은 언제나 보인다: 시작할 때의 「승리 조건」 줄, 가운데의 승·패 칸과 「2승이면 승리」,
 *   수 단추마다 적힌 「언제 쓰는가」, 합이 끝날 때마다 나오는 「1승 0패 · 한 합만 더 이기면 승리!」.
 *   싸움 장면은 몸짓(styles.css 의 .dl-pose.*)과 그 위에 그리는 칼빛·불꽃(makeFx)으로 만든다. 보여 주기만 하고 결과에는 손대지 않는다.
 */
(function () {
  const PK = (window.PK = window.PK || {});
  const U = PK.UI, el = U.el, R = PK.Render, A = PK.audio;

  const ORD = ['첫째 합', '둘째 합', '셋째 합'], NUM = ['', '한', '두', '세'];
  // [수, 그림, 색, 언제 쓰는가(단추), 언제 쓰는가(설명), 그 수로 이겼을 때 싸움터에 뜨는 말]
  const MOVES = [['dodge', 'focus', '#6bd3ff', '내리치면', '크게 내리치면', '피했다!'], ['block', 'guard', '#ffd23f', '찌르면', '곧게 찌르면', '막았다!'], ['strike', 'cleave', '#ff8a6b', '빈틈이면', '빈틈이 보이면', '베었다!']];
  const WORD = {};
  MOVES.forEach((m) => (WORD[m[0]] = m[5]));
  const GOOD = { dodge: '몸을 틀어 피하고 되받아쳤다!', block: '막아 내고 밀어붙였다!', strike: '빈틈을 놓치지 않고 베었다!' };
  const BAD = { heavy: '내리치는 힘을 이기지 못했다…', thrust: '날카로운 찌르기에 당했다…', open: '빈틈을 놓쳤다…' };
  const LATE = '머뭇거리는 사이 당했다…';
  const HIT = 0.16;    // 달려든 뒤 칼이 닿기까지(초). styles.css 의 dldash 32% 와 맞춘다
  const BEAT = 1.5;    // 한 합의 몸싸움을 다 보여 주는 시간(초)

  let live = null; // 떠 있는 창 하나

  /* 싸움터 위에 그리는 칼빛·불꽃·먼지. 그릴 것이 있을 때만 돈다 */
  function makeFx(arena) {
    const cv = el('canvas', { class: 'dl-fx' }), c = cv.getContext('2d');
    const rnd = (a, b) => a + Math.random() * (b - a);
    let ps = [], raf = 0, last = 0, W = 0, H = 0, off = false;
    function fit() {
      const k = Math.min(2, window.devicePixelRatio || 1), w = arena.clientWidth, h = arena.clientHeight;
      if (w === W && h === H) return;
      W = w; H = h; cv.width = Math.round(w * k); cv.height = Math.round(h * k); c.setTransform(k, 0, 0, k, 0, 0);
    }
    const draw = {
      // 불꽃: 튀어 나가는 짧은 선
      spark(p, u, dt) {
        p.vy += 640 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
        c.globalAlpha = 1 - u; c.strokeStyle = p.color; c.lineWidth = p.w; c.lineCap = 'round';
        c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x - p.vx * 0.045, p.y - p.vy * 0.045); c.stroke();
      },
      // 칼빛: 가운데가 두꺼운 초승달이 한쪽 끝에서 그어지고 사라진다
      slash(p, u) {
        const grow = 1 - Math.pow(1 - Math.min(1, u / 0.3), 3), fade = u < 0.3 ? 1 : 1 - (u - 0.3) / 0.7, N = 18, turn = p.a1 - p.a0;
        c.lineCap = 'round';
        for (const [color, k] of [[p.color, 1], ['#ffffff', 0.42]]) {
          c.strokeStyle = color; c.globalAlpha = fade;
          for (let i = 0; i < N * grow; i++) {
            const s0 = i / N, s1 = (i + 1) / N;
            c.lineWidth = Math.max(0.6, Math.sin(Math.PI * (s0 + s1) / 2) * p.w * k * (0.35 + 0.65 * fade));
            c.beginPath(); c.arc(p.x, p.y, p.r, p.a0 + turn * s0, p.a0 + turn * s1, turn < 0); c.stroke();
          }
        }
      },
      // 퍼져 나가는 고리
      ring(p, u) {
        c.globalAlpha = 1 - u; c.strokeStyle = p.color; c.lineWidth = Math.max(0.5, p.w * (1 - u));
        c.beginPath(); c.arc(p.x, p.y, p.r * (1 - Math.pow(1 - u, 3)), 0, 6.2832); c.stroke();
      },
      // 흙먼지
      puff(p, u, dt) {
        p.x += p.vx * dt; p.y += p.vy * dt;
        c.globalAlpha = 0.5 * (1 - u); c.fillStyle = p.color;
        c.beginPath(); c.arc(p.x, p.y, p.r * (0.5 + u), 0, 6.2832); c.fill();
      },
      // 스쳐 가는 바람 줄
      streak(p, u, dt) {
        p.x += p.vx * dt;
        c.globalAlpha = Math.sin(Math.PI * u) * p.a; c.strokeStyle = '#ffffff'; c.lineWidth = p.w; c.lineCap = 'round';
        c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x + p.len, p.y); c.stroke();
      },
      // 마지막 일격: 화면을 가로지르는 곧은 칼빛
      cut(p, u) {
        const grow = Math.min(1, u / 0.22), fade = u < 0.35 ? 1 : 1 - (u - 0.35) / 0.65;
        const x1 = p.x0 + (p.x1 - p.x0) * grow, y1 = p.y0 + (p.y1 - p.y0) * grow;
        c.lineCap = 'round';
        for (const [color, w] of [[p.color, p.w], ['#ffffff', p.w * 0.4]]) {
          c.globalAlpha = fade; c.strokeStyle = color; c.lineWidth = Math.max(0.6, w * fade);
          c.beginPath(); c.moveTo(p.x0, p.y0); c.lineTo(x1, y1); c.stroke();
        }
      },
      // 이겼을 때 흩날리는 조각
      bit(p, u, dt) {
        p.y += p.vy * dt; p.x += Math.sin(p.t * p.f + p.ph) * 46 * dt;
        c.globalAlpha = u > 0.75 ? (1 - u) * 4 : 1; c.fillStyle = p.color;
        c.save(); c.translate(p.x, p.y); c.rotate(p.t * p.f); c.fillRect(-p.r, -p.r * 0.5, p.r * 2, p.r); c.restore();
      },
    };
    function frame(ts) {
      raf = 0;
      if (off) return;
      const dt = last ? Math.min(0.05, (ts - last) / 1000) : 0.016;
      last = ts;
      c.clearRect(0, 0, W, H);
      ps = ps.filter((p) => (p.t += dt) < p.life);
      for (const p of ps) if (p.t >= 0) draw[p.k](p, p.t / p.life, dt);
      c.globalAlpha = 1;
      if (ps.length) raf = requestAnimationFrame(frame); else last = 0;
    }
    function add(p) {
      if (off) return;
      p.t = -(p.wait || 0); ps.push(p);
      if (!raf) { fit(); raf = requestAnimationFrame(frame); }
    }
    return {
      cv,
      // dir: 튀는 쪽(라디안). 없으면 사방으로
      sparks(x, y, color, n, dir) {
        for (let i = 0; i < n; i++) {
          const a = dir == null ? rnd(0, 6.2832) : dir + rnd(-1, 1), v = rnd(130, 440);
          add({ k: 'spark', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 90, color: i % 3 ? color : '#ffffff', w: rnd(1.5, 3.2), life: rnd(0.25, 0.6) });
        }
      },
      slash(x, y, r, a0, a1, color, wait) { add({ k: 'slash', x, y, r, a0, a1, color, w: r * 0.24, life: 0.36, wait }); },
      ring(x, y, r, color) { add({ k: 'ring', x, y, r, color, w: 6, life: 0.38 }); },
      dust(x, y, n) { for (let i = 0; i < n; i++) add({ k: 'puff', x: x + rnd(-14, 14), y, vx: rnd(-46, 46), vy: rnd(-34, -6), r: rnd(5, 11), color: '#d9c9a3', life: rnd(0.4, 0.75) }); },
      rush() { fit(); for (let i = 0; i < 12; i++) add({ k: 'streak', x: rnd(-40, W), y: rnd(4, H * 0.6), vx: rnd(-900, -500), len: rnd(40, 120), w: rnd(1, 2.4), a: rnd(0.25, 0.6), life: rnd(0.25, 0.45), wait: rnd(0, 0.15) }); },
      cut(x0, y0, x1, y1, color, wait) { add({ k: 'cut', x0, y0, x1, y1, color, w: 9, life: 0.5, wait }); },
      confetti(colors) { fit(); for (let i = 0; i < 44; i++) add({ k: 'bit', x: rnd(0, W), y: rnd(-30, -4), vy: rnd(70, 150), f: rnd(3, 7), ph: rnd(0, 6), r: rnd(2.5, 4.5), color: colors[i % colors.length], life: rnd(1.3, 2.3), wait: rnd(0, 0.5) }); },
      stop() { off = true; cancelAnimationFrame(raf); ps = []; },
    };
  }

  function open(game, done) {
    const d = game.duel;
    if (!d || live) return;
    const D = PK.DUEL, H = PK.HEROES[d.hero.heroId], B = d.boss.t, name = d.boss.name, capt = !!d.boss.captain, back = !!d.boss.back, L = d.lines, th = PK.worldOf(game.stage).theme;
    const fighter = (kind, id, name, color, cls) => {
      const pose = el('div', { class: 'dl-pose' }, R.icon(kind, id, 124), el('i', { class: 'dl-bang', text: '!' }));
      const say = el('p', { class: 'dl-say' });
      return { box: el('div', { class: 'dl-f ' + cls, style: '--c:' + color }, say, pose, el('b', { class: 'dl-name', text: name })), pose, say };
    };
    const me = fighter('hero', d.hero.heroId, H.name, H.color, 'me'), foe = fighter('enemy', d.boss.type, name, B.color, 'foe');
    const pips = el('div', { class: 'dl-pips' }, ORD.map(() => el('i')));
    const mid = el('b', { class: 'dl-mid', text: '일기토' }), goal = el('small', { class: 'dl-goal' });
    const stampEl = el('b', { class: 'dl-stamp' }), powEl = el('b', { class: 'dl-pow' }), flashEl = el('i', { class: 'dl-flash' });
    const arena = el('div', { class: 'dl-arena', style: '--g1:' + th.bg[0] + ';--g2:' + th.road + ';--c1:' + H.color + ';--c2:' + B.color },
      el('i', { class: 'dl-flag l' }), el('i', { class: 'dl-flag r' }), me.box, el('div', { class: 'dl-vs' }, mid, pips, goal), foe.box, stampEl, powEl, flashEl);
    const fx = makeFx(arena);
    arena.appendChild(fx.cv);
    const panel = el('div', { class: 'dl-panel' });
    const m = U.modal({ cls: 'duel', closable: false, body: el('div', { class: 'dl' }, arena, panel) });
    const st = (live = { m, raf: 0, timers: [], keys: null });
    const later = (sec, fn) => st.timers.push(setTimeout(() => { if (live === st) fn(); }, sec * 1000));
    const fill = (...kids) => { panel.innerHTML = ''; panel.append(...kids.filter(Boolean)); };
    const talk = (f, t) => { f.say.textContent = t || ''; f.say.classList.toggle('on', !!t); };

    /* 몸짓과 효과: 같은 것을 다시 틀 수 있게 반 박자 비웠다가 건다 */
    const again = (node, cls) => { node.className = cls.split(' ')[0]; void node.offsetWidth; node.className = cls; };
    const pose = (f, cls) => again(f.pose, 'dl-pose ' + (cls || 'idle'));
    const shake = (big) => { arena.classList.remove('shake', 'shake2'); void arena.offsetWidth; arena.classList.add(big ? 'shake2' : 'shake'); };
    const flash = (cls) => again(flashEl, 'dl-flash ' + cls);
    const pow = (text, cls, who) => { powEl.textContent = text; again(powEl, 'dl-pow on ' + cls + (who === me ? ' l' : ' r')); };
    const stamp = (text, cls) => { stampEl.textContent = text; again(stampEl, 'dl-stamp ' + cls); };
    // 싸움터 안에서 그 사람이 서 있는 자리(몸 가운데)와 몸 크기. 몸짓으로 움직인 만큼은 치지 않는다
    const at = (f) => ({ x: f.pose.offsetLeft + f.pose.offsetWidth / 2, y: f.pose.offsetTop + f.pose.offsetHeight / 2, s: f.pose.offsetHeight });
    // 달려들 거리: 상대 바로 앞까지
    const reach = () => arena.style.setProperty('--dash', Math.round(Math.max(24, at(foe).x - at(me).x - at(me).s * 0.6)) + 'px');
    // who 가 맞는다: 칼빛·불꽃·밀려남·흔들림. big 은 마지막 일격
    function hit(who, color, word, big) {
      const p = at(who), dir = who === me ? -1 : 1, base = dir > 0 ? 0 : Math.PI, tilt = (Math.random() - 0.5) * 0.7, cx = p.x - dir * p.s * 0.45, r = p.s * (big ? 0.8 : 0.62);
      fx.slash(cx, p.y, r, base + tilt - dir * 1.15, base + tilt + dir * 1.15, color);
      if (big) fx.slash(cx, p.y, r, base - tilt + dir * 1.15, base - tilt - dir * 1.15, color, 0.08);
      fx.sparks(p.x, p.y, color, big ? 30 : 16, base);
      fx.ring(p.x, p.y, p.s * (big ? 1 : 0.62), color);
      pose(who, 'hurt'); shake(big); flash(who === me ? 'bad' : 'good');
      if (word) pow(word, who === me ? 'no' : 'ok', who);
    }
    /* 한 합의 몸싸움: 적장이 먼저 덤비고(빈틈을 보였을 때는 빼고), 이긴 쪽의 한 수가 들어간다 */
    function clash(r, mv) {
      reach();
      const strike = (wait) => later(wait, () => { pose(me, 'dash'); later(HIT, () => { hit(foe, H.color, WORD[r.right]); A.play('cleave'); }); });
      if (!r.ok) { pose(foe, 'dash'); later(HIT, () => { hit(me, B.color, mv ? '맞았다…' : '늦었다…'); A.play('smash'); }); return; }
      if (r.tell === 'open') { strike(0); return; }
      pose(foe, 'dash');
      if (r.right === 'dodge') {
        pose(me, 'dodge');
        later(HIT, () => { const p = at(me); fx.slash(p.x + p.s * 0.45, p.y, p.s * 0.62, Math.PI + 1.15, Math.PI - 1.15, '#dfe8f2'); fx.dust(p.x, p.y + p.s * 0.46, 6); A.play('slash'); });
      } else {
        pose(me, 'brace');
        later(HIT, () => { const p = at(me), x = p.x + p.s * 0.42; fx.sparks(x, p.y, '#ffe9a0', 20); fx.ring(x, p.y, p.s * 0.5, '#ffe9a0'); shake(false); A.play('melee'); });
      }
      strike(0.38);
    }

    /* 승부가 어디까지 왔는가: 이겼는지(ok)·졌는지(no)·아직인지, 가운데에 적을 짧은 말과 합이 끝날 때 적을 말 */
    const cutAt = (w) => (capt ? D.captain.dmg : D.dmg)[w] + (w >= D.winAt && d.rival ? D.rivalDmg : 0);
    const pct = (v) => '-' + Math.round(v * 100) + '%';
    function standing() {
      const w = d.wins, l = d.round - w, left = D.rounds - d.round, need = D.winAt - w, tally = w + '승 ' + l + '패';
      if (need <= 0) return { cls: 'ok', tally, short: '승리 확정', text: tally + ' · 승리 확정!' + (left && cutAt(D.rounds) > cutAt(w) ? ' 남은 합도 이기면 체력을 더 깎는다' : '') };
      if (need > left) return { cls: 'no', tally, short: '패배 확정', text: tally + ' · 패배 확정…' + (left && !w ? ' 남은 합을 이기면 ' + (back ? '상대의 체력은 깎는다' : '쓰러지지는 않는다') : '') };
      return { cls: '', tally, short: D.winAt + '승이면 승리', text: !d.round ? '' : tally + ' · ' + (need > 1 ? '남은 ' + NUM[need] + ' 합을 모두 이겨야 승리' : left === 1 ? '마지막 합을 이기면 승리!' : '한 합만 더 이기면 승리!') };
    }
    const mark = () => { const s = standing(); goal.textContent = s.short; goal.className = 'dl-goal ' + s.cls; return s; };

    st.stop = () => { cancelAnimationFrame(st.raf); st.timers.forEach(clearTimeout); fx.stop(); window.removeEventListener('keydown', onKey, true); live = null; };
    function shut() { st.stop(); U.closeModal(m); done(); }
    function onKey(e) {
      const i = ['Digit1', 'Digit2', 'Digit3'].indexOf(e.code.replace('Numpad', 'Digit'));
      if (st.keys && i >= 0) { e.preventDefault(); st.keys(i); }
      else if (st.enter && (e.code === 'Enter' || e.code === 'Space')) { e.preventDefault(); if (!e.repeat) st.enter(); }
    }
    window.addEventListener('keydown', onKey, true);

    /* 1) 마주 서서 말로 겨룬다. 이기는 조건과 걸린 것을 먼저 알려 준다 */
    function intro() {
      let begun = false;
      pose(me, 'enter'); pose(foe, 'enter');
      later(0.4, () => { for (const f of [me, foe]) { const p = at(f); fx.dust(p.x, p.y + p.s * 0.46, 7); } });
      later(0.5, () => { if (begun) return; stamp('일기토', 'title'); flash('good'); shake(false); talk(me, L.call); talk(foe, L.reply); pose(me); pose(foe); });
      const go = () => { begun = true; st.enter = null; A.play('charge'); talk(me, ''); talk(foe, ''); round(); };
      st.enter = go;
      fill(
        L.rival ? el('p', { class: 'dl-rival' }, el('em', { text: '인연' }), L.rival + (capt ? '' : ' — 이기면 적장의 체력을 ' + Math.round(D.rivalDmg * 100) + '% 더 깎는다')) : null,
        el('p', { class: 'dl-win' }, el('em', { text: '승리 조건' }), NUM[D.rounds] + ' 합 가운데 ', el('b', { text: NUM[D.winAt] + ' 합' }), '을 이기면 승리'),
        el('div', { class: 'dl-how' }, MOVES.map(([id, g, color, , when]) => el('span', { style: '--c:' + color }, el('small', { text: when }), el('b', null, PK.Stage.glyph(g, color, 16), D.moves[id])))),
        el('p', { class: 'dl-stake' },
          el('span', null, el('em', { class: 'ok', text: '이기면' }),
            back ? el('b', { text: name + PK.josa(name, '이', '가') + ' 무기를 거두고 물러난다' }) : capt ? el('b', { text: '선봉장이 그 자리에서 쓰러진다' })
              : ['적장 체력 ', el('b', { text: pct(cutAt(D.winAt)) }), cutAt(D.rounds) > cutAt(D.winAt) ? [' · ' + NUM[D.rounds] + ' 합 모두 이기면 ', el('b', { text: pct(cutAt(D.rounds)) })] : null]),
          el('span', null, el('em', { class: 'no', text: '지면' }), H.name + ' 체력 ', el('b', { text: pct(D.hurt) }), back ? null : [' · 한 합도 못 이기면 ', el('b', { text: '쓰러짐' })])),
        el('div', { class: 'dl-btns' }, U.btn('물러나기', 'ghost', () => { game.duelCancel(); shut(); }), U.btn('겨루기', 'primary big', go)));
    }

    /* 2) 세 합 */
    function round() {
      pose(me); pose(foe);
      mid.textContent = ORD[d.round];
      stamp(ORD[d.round], 'round');
      fill(el('p', { class: 'dl-tell wait', text: ORD[d.round] + '!' }), el('div', { class: 'dl-time' }, el('i', { style: 'width:100%' })), moves(null));
      later(0.75, () => {
        const c = game.duelRound();
        if (!c) { finish(); return; }
        const bar = el('i'), row = moves(pick);
        let left = c.limit, last = 0, closed = false;
        fill(el('p', { class: 'dl-tell', text: name + PK.josa(name, '이 ', '가 ') + c.say }), el('div', { class: 'dl-time' }, bar), row);
        pose(foe, (c.feint ? 'feint-' + c.tell : c.tell) + ' tell'); fx.rush(); A.play('focus');
        st.keys = (i) => pick(MOVES[i][0]);
        const tick = (ts) => {
          if (live !== st || closed) return;
          const dt = last ? Math.min(0.1, (ts - last) / 1000) : 0; // 창을 벗어났다 돌아와도 시간이 한꺼번에 흐르지 않게 한다
          last = ts; left -= dt;
          bar.style.width = Math.max(0, (left / c.limit) * 100) + '%';
          bar.className = left / c.limit < 0.35 ? 'low' : '';
          if (left <= 0) pick(null); else st.raf = requestAnimationFrame(tick);
        };
        st.raf = requestAnimationFrame(tick);
        function pick(mv) {
          if (closed) return;
          closed = true; st.keys = null; cancelAnimationFrame(st.raf);
          const n = d.round, r = game.duelAnswer(mv), s = mark();
          pips.children[n].className = r.ok ? 'ok' : 'no';
          for (const b of row.children) { b.disabled = true; if (b.dataset.m === r.right) b.classList.add('right'); else if (b.dataset.m === mv) b.classList.add('wrong'); }
          panel.querySelector('.dl-tell').textContent = r.ok ? GOOD[r.right] : mv ? BAD[r.tell] : LATE;
          panel.querySelector('.dl-tell').classList.add(r.ok ? 'ok' : 'no');
          panel.querySelector('.dl-time').replaceWith(el('p', { class: 'dl-score ' + s.cls, text: s.text })); // 지금 몇 승 몇 패이고, 이기려면 무엇이 남았는가
          clash(r, mv);
          later(BEAT, () => (d.round < D.rounds ? round() : finish()));
        }
      });
    }
    function moves(fn) {
      const row = el('div', { class: 'dl-moves' });
      MOVES.forEach(([id, g, color, when], i) => {
        const b = el('button', { class: 'dl-move', type: 'button', 'data-m': id, style: '--c:' + color, disabled: !fn },
          PK.Stage.glyph(g, color, 26), el('span', { class: 'dl-mv' }, el('small', { text: when }), el('b', { text: D.moves[id] })), el('kbd', { text: i + 1 }));
        if (fn) b.addEventListener('pointerdown', (e) => { e.preventDefault(); fn(id); });
        if (fn) b.addEventListener('click', () => fn(id)); // 키보드로 고른 단추
        row.appendChild(b);
      });
      return row;
    }

    /* 3) 승부: 이긴 쪽의 마지막 일격이 들어가고 승패가 찍힌다 */
    function finish() {
      const won = d.wins >= D.winAt, cut = Math.round(game.duelCut() * 100), s = standing();
      const winner = won ? me : foe, loser = won ? foe : me, color = won ? H.color : B.color;
      const end = () => { st.enter = null; game.duelEnd(); shut(); };
      goal.hidden = true;
      reach(); pose(me); pose(foe); pose(winner, 'dash'); A.play('charge');
      later(HIT, () => {
        const p = at(loser), dir = won ? 1 : -1, w = arena.clientWidth;
        hit(loser, color, '', true);
        fx.cut(p.x - dir * w * 0.42, p.y - p.s * 0.2, p.x + dir * w * 0.3, p.y + p.s * 0.14, color, 0.05);
        A.play(won ? 'cleave' : 'smash');
      });
      later(0.62, () => {
        pose(me, won ? 'proud' : 'down'); pose(foe, won ? 'down' : 'proud');
        talk(me, won ? L.heroWin : ''); talk(foe, won ? L.bossLose : L.bossWin);
        mid.textContent = won ? '승리' : '패배'; again(mid, 'dl-mid end ' + (won ? 'ok' : 'no')); // 가운데에 승패가 크게 찍힌다
        arena.classList.add(won ? 'won' : 'lost');
        if (won) fx.confetti(['#f4c430', '#ffffff', H.color]);
        A.play(won ? 'spec' : 'udead');
        st.enter = end;
        fill(el('p', { class: 'dl-tell ' + (won ? 'ok' : 'no'), text: s.tally + ' · ' + (won ? '일기토에서 이겼다!' : '일기토에서 졌다…') }),
          el('div', { class: 'facts dl-out' },
            capt && won ? el('span', null, el('b', { text: back ? name + PK.josa(name, '이', '가') + ' 무기를 거둔다' : '선봉장이 쓰러진다' })) : cut ? el('span', null, back ? name + '의 체력 ' : capt ? '선봉장의 체력 ' : '적장의 체력 ', el('b', { text: '-' + cut + '%' })) : null,
            won ? el('span', null, el('b', { text: capt ? '적군이 넋을 잃는다' : '적장이 비틀거린다' })) : el('span', null, H.name + ' ', el('b', { text: d.wins || back ? '체력 ' + pct(D.hurt) : '쓰러짐' }))),
          el('div', { class: 'dl-btns' }, U.btn('전장으로', 'primary big', end)));
      });
    }
    A.play('bossWave');
    mark();
    intro();
  }

  // 전투가 새로 시작될 때: 남아 있던 창의 시계와 단추를 끊는다(창 자체는 U.closeAll 이 치운다)
  function reset() { if (live) live.stop(); }

  PK.DuelUI = { open, reset, isOpen: () => !!live };
})();
