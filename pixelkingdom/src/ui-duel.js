/*
 * ui-duel.js — 일기토 창: 두 사람을 크게 마주 세우고, 적장의 자세를 보고 수를 고르게 한다.
 *   규칙과 결과는 engine.js(duelRound·duelAnswer·duelEnd)가 정한다. 여기서는 보여 주고 고른 수를 전하기만 한다.
 *   창이 떠 있는 동안 전장은 멈춰 있다.
 */
(function () {
  const PK = (window.PK = window.PK || {});
  const U = PK.UI, el = U.el, R = PK.Render, A = PK.audio;

  const ORD = ['첫째 합', '둘째 합', '셋째 합'];
  const MOVES = [['dodge', 'focus', '#6bd3ff'], ['block', 'guard', '#ffd23f'], ['strike', 'cleave', '#ff8a6b']]; // [수, 그림, 색]
  const GOOD = { dodge: '몸을 틀어 피하고 되받아쳤다!', block: '막아 내고 밀어붙였다!', strike: '빈틈을 놓치지 않고 베었다!' };
  const BAD = { heavy: '내리치는 힘을 이기지 못했다…', thrust: '날카로운 찌르기에 당했다…', open: '빈틈을 놓쳤다…' };
  const LATE = '머뭇거리는 사이 당했다…';

  let live = null; // 떠 있는 창 하나

  function open(game, done) {
    const d = game.duel;
    if (!d || live) return;
    const D = PK.DUEL, H = PK.HEROES[d.hero.heroId], B = d.boss.t, name = d.boss.name, capt = !!d.boss.captain, L = d.lines, th = PK.worldOf(game.stage).theme;
    const fighter = (kind, id, name, color, cls) => {
      const pose = el('div', { class: 'dl-pose' }, R.icon(kind, id, 124));
      const say = el('p', { class: 'dl-say' });
      return { box: el('div', { class: 'dl-f ' + cls, style: '--c:' + color }, say, pose, el('b', { class: 'dl-name', text: name })), pose, say };
    };
    const me = fighter('hero', d.hero.heroId, H.name, H.color, 'me'), foe = fighter('enemy', d.boss.type, name, B.color, 'foe');
    const pips = el('div', { class: 'dl-pips' }, ORD.map(() => el('i')));
    const mid = el('b', { class: 'dl-mid', text: '일기토' });
    const arena = el('div', { class: 'dl-arena', style: '--g1:' + th.bg[0] + ';--g2:' + th.road }, me.box, el('div', { class: 'dl-vs' }, mid, pips), foe.box);
    const panel = el('div', { class: 'dl-panel' });
    const m = U.modal({ cls: 'duel', closable: false, body: el('div', { class: 'dl' }, arena, panel) });
    const st = (live = { m, raf: 0, timers: [], keys: null });
    const later = (sec, fn) => st.timers.push(setTimeout(() => { if (live === st) fn(); }, sec * 1000));
    const pose = (f, cls) => { f.pose.className = 'dl-pose'; void f.pose.offsetWidth; if (cls) f.pose.classList.add(cls); };
    const talk = (f, t) => { f.say.textContent = t || ''; f.say.classList.toggle('on', !!t); };
    const fill = (...kids) => { panel.innerHTML = ''; panel.append(...kids.filter(Boolean)); };

    st.stop = () => { cancelAnimationFrame(st.raf); st.timers.forEach(clearTimeout); window.removeEventListener('keydown', onKey, true); live = null; };
    function shut() { st.stop(); U.closeModal(m); done(); }
    function onKey(e) {
      const i = ['Digit1', 'Digit2', 'Digit3'].indexOf(e.code.replace('Numpad', 'Digit'));
      if (st.keys && i >= 0) { e.preventDefault(); st.keys(i); }
      else if (st.enter && (e.code === 'Enter' || e.code === 'Space')) { e.preventDefault(); if (!e.repeat) st.enter(); }
    }
    window.addEventListener('keydown', onKey, true);

    /* 1) 말로 겨룬다 */
    function intro() {
      talk(me, L.call); talk(foe, L.reply);
      const go = () => { st.enter = null; A.play('charge'); talk(me, ''); talk(foe, ''); round(); };
      st.enter = go;
      fill(
        L.rival ? el('p', { class: 'dl-rival' }, el('em', { text: '인연' }), L.rival + ' — 이기면 적장의 체력을 ' + Math.round(D.rivalDmg * 100) + '% 더 깎는다') : null,
        el('p', { class: 'dl-rule' }, '적장의 자세를 보고 수를 고르세요. ', el('b', { text: '크게 내리치면 피하기' }), ' · ', el('b', { text: '곧게 찌르면 막기' }), ' · ', el('b', { text: '빈틈이 보이면 베기' }), '. 세 합 가운데 두 합을 이기면 승리!'),
        el('div', { class: 'dl-btns' }, U.btn('물러나기', 'ghost', () => { game.duelCancel(); shut(); }), U.btn('겨루기', 'primary big', go)));
    }

    /* 2) 세 합 */
    function round() {
      pose(me); pose(foe);
      mid.textContent = ORD[d.round];
      fill(el('p', { class: 'dl-tell wait', text: ORD[d.round] + '!' }), el('div', { class: 'dl-time' }, el('i', { style: 'width:100%' })), moves(null));
      later(0.75, () => {
        const c = game.duelRound();
        if (!c) { finish(); return; }
        const bar = el('i'), row = moves(pick);
        let left = c.limit, last = 0, closed = false;
        fill(el('p', { class: 'dl-tell', text: name + PK.josa(name, '이 ', '가 ') + c.say }), el('div', { class: 'dl-time' }, bar), row);
        pose(foe, c.feint ? 'feint-' + c.tell : c.tell); A.play('focus');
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
          const n = d.round, r = game.duelAnswer(mv);
          pips.children[n].className = r.ok ? 'ok' : 'no';
          for (const b of row.children) { b.disabled = true; if (b.dataset.m === r.right) b.classList.add('right'); else if (b.dataset.m === mv) b.classList.add('wrong'); }
          panel.querySelector('.dl-tell').textContent = r.ok ? GOOD[r.right] : mv ? BAD[r.tell] : LATE;
          panel.querySelector('.dl-tell').classList.add(r.ok ? 'ok' : 'no');
          pose(me, r.ok ? 'lunge' : 'hurt'); pose(foe, r.ok ? 'hurt' : 'lunge');
          A.play(r.ok ? 'cleave' : 'smash');
          later(1.25, () => (d.round < D.rounds ? round() : finish()));
        }
      });
    }
    function moves(fn) {
      const row = el('div', { class: 'dl-moves' });
      MOVES.forEach(([id, g, color], i) => {
        const b = el('button', { class: 'dl-move', type: 'button', 'data-m': id, style: '--c:' + color, disabled: !fn }, PK.Stage.glyph(g, color, 26), el('b', { text: D.moves[id] }), el('kbd', { text: i + 1 }));
        if (fn) b.addEventListener('pointerdown', (e) => { e.preventDefault(); fn(id); });
        if (fn) b.addEventListener('click', () => fn(id)); // 키보드로 고른 단추
        row.appendChild(b);
      });
      return row;
    }

    /* 3) 승부 */
    function finish() {
      const won = d.wins >= D.winAt, cut = Math.round(game.duelCut() * 100);
      mid.textContent = won ? '승리' : '패배';
      pose(me, won ? 'proud' : 'down'); pose(foe, won ? 'down' : 'proud');
      talk(me, won ? L.heroWin : ''); talk(foe, won ? L.bossLose : L.bossWin);
      A.play(won ? 'spec' : 'udead');
      const end = () => { st.enter = null; game.duelEnd(); shut(); };
      st.enter = end;
      fill(el('p', { class: 'dl-tell ' + (won ? 'ok' : 'no'), text: won ? '일기토에서 이겼다!' : '일기토에서 졌다…' }),
        el('div', { class: 'facts dl-out' },
          capt && won ? el('span', null, el('b', { text: d.boss.back ? name + PK.josa(name, '이', '가') + ' 무기를 거둔다' : '선봉장이 쓰러진다' })) : cut ? el('span', null, d.boss.back ? name + '의 체력 ' : capt ? '선봉장의 체력 ' : '적장의 체력 ', el('b', { text: '-' + cut + '%' })) : null,
          won ? el('span', null, el('b', { text: capt ? '적군이 넋을 잃는다' : '적장이 비틀거린다' })) : el('span', null, H.name + ' ', el('b', { text: d.wins || d.boss.back ? '체력 -' + Math.round(D.hurt * 100) + '%' : '쓰러짐' }))),
        el('div', { class: 'dl-btns' }, U.btn('전장으로', 'primary big', end)));
    }
    A.play('bossWave');
    intro();
  }

  // 전투가 새로 시작될 때: 남아 있던 창의 시계와 단추를 끊는다(창 자체는 U.closeAll 이 치운다)
  function reset() { if (live) live.stop(); }

  PK.DuelUI = { open, reset, isOpen: () => !!live };
})();
