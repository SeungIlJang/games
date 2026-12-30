/*
 * ui-story.js — 이야기 화면: 넘겨 보는 장면, 도형 지도, 연표, 「이야기」 창.
 *   글은 data-story.js 에 있고, 언제 띄울지는 ui-meta.js 가 정한다.
 *   본 장면은 저장의 tips['st_' + 장면] 에 적는다.
 */
(function () {
  const PK = (window.PK = window.PK || {});
  const U = PK.UI, el = U.el, R = PK.Render, Save = PK.Save, ST = PK.STORY;

  /* ── 도형 지도(120 × 90 칸) ── */
  const MW = 120, MH = 90;
  // 땅: tang 당나라 / wa 왜 / n 북쪽(발해) / s 가운데(송악·철원 — 궁예의 나라, 고려) / b 서남(후백제) / l 동남(신라)
  const LAND = {
    tang: [[0, 0], [40, 0], [44, 8], [42, 16], [36, 18], [30, 14], [24, 18], [22, 26], [28, 32], [38, 34], [46, 38], [42, 44], [32, 46], [22, 44], [14, 50], [8, 60], [0, 64]],
    wa: [[100, 90], [104, 82], [112, 78], [120, 72], [120, 90]],
    n: [[40, 0], [120, 0], [120, 6], [104, 12], [92, 22], [86, 32], [88, 37], [63, 39], [57, 33], [59, 26], [52, 24], [46, 26], [44, 18], [42, 16], [44, 8]],
    s: [[63, 39], [88, 37], [90, 45], [92, 56], [80, 59], [76, 62], [70, 60], [64, 57], [62, 53], [64, 48], [60, 44]],
    b: [[64, 57], [70, 60], [76, 62], [77, 72], [78, 85], [72, 86], [64, 82], [59, 76], [61, 70], [60, 62]],
    l: [[92, 56], [93, 68], [90, 78], [82, 84], [78, 85], [77, 72], [76, 62], [80, 59]],
  };
  // 땅 사이의 경계선(두 땅의 주인이 다를 때만 긋는다)
  const BORDER = [
    ['tang', 'n', [[40, 0], [44, 8], [42, 16]]], ['n', 's', [[63, 39], [88, 37]]],
    ['s', 'b', [[64, 57], [70, 60], [76, 62]]], ['s', 'l', [[76, 62], [80, 59], [92, 56]]], ['b', 'l', [[76, 62], [77, 72], [78, 85]]],
  ];
  // 따로 적지 않으면 남북국 때의 모습이다: 북쪽은 발해, 나머지는 신라
  const HOME = { n: 'balhae', s: 'silla', b: 'silla', l: 'silla' };
  const COL = { balhae: '#9a8fd0', silla: '#3f86e0', hubaek: '#3fae7a', taebong: '#b9604c', goryeo: '#f0983c', tang: '#5d6577', gone: '#4b5665', wa: '#39424f' };
  const LIGHT = { balhae: '#e2d8ff', silla: '#c8e4ff', hubaek: '#c9f5dd', taebong: '#ffd0c2', goryeo: '#ffe2b8', tang: '#d5dbe3', wa: '#d5dbe3' };
  const NAME = { balhae: '발해', silla: '신라', hubaek: '후백제', taebong: '태봉', goryeo: '고려' };
  // 나라 이름을 적는 자리. 한 나라가 여러 땅을 가졌으면 앞에 적힌 땅에 한 번만 적는다
  const LABEL = [['n', [88, 17]], ['l', [86, 72]], ['b', [73, 68]], ['s', [77, 50]]];
  const PLACE = {
    cheonmun: [66, 12], songak: [66, 48], cheorwon: [75, 45], naju: [65, 79], wansan: [69, 68], seorabeol: [89, 72],
    sahwajin: [81, 63], aphae: [59, 80], cheonghae: [69, 87], deokjin: [64, 82],
    daeya: [80, 71], gongsan: [86, 65], // 대야성(시즌 1의 지도와 같은 자리) · 공산
    balhae: [78, 18], gaeun: [80, 60], gochang: [87, 60], yeseong: [64, 47], unju: [66, 60], ungjin: [70, 62], // 옛 발해 땅의 한가운데쯤 · 가은현(문경) · 고창(안동) · 예성강 어귀 · 운주(홍성) · 웅진(공주)
    cheonan: [71, 58], illi: [83, 66], hwangsan: [72, 65], geumsan: [67, 71], // 천안 · 일선과 일리천(구미) · 황산(논산) · 금산사(김제)
  };

  function mapCanvas(cfg, w) {
    const h = Math.round((w * MH) / MW), d = Math.min(2, window.devicePixelRatio || 1);
    const cv = el('canvas', { class: 'sv-map', width: w * d, height: h * d, style: 'width:' + w + 'px;height:' + h + 'px' });
    const c = cv.getContext('2d'), own = Object.assign({ tang: 'tang', wa: 'wa' }, HOME, cfg.own || {});
    c.scale((w * d) / MW, (w * d) / MW);
    c.lineJoin = 'round'; c.lineCap = 'round';
    c.fillStyle = '#17273a'; c.fillRect(0, 0, MW, MH);
    const path = (pts, close) => { c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); if (close) c.closePath(); };
    // 바닷가 선을 먼저 긋고 땅을 덮는다 — 같은 주인의 땅 사이에는 선이 남지 않는다
    for (const r in LAND) { path(LAND[r], true); c.lineWidth = 2; c.strokeStyle = '#0b1017'; c.stroke(); }
    for (const r in LAND) { path(LAND[r], true); c.fillStyle = c.strokeStyle = COL[own[r]]; c.fill(); c.lineWidth = 0.5; c.stroke(); }
    for (const b of BORDER) if (own[b[0]] !== own[b[1]]) { path(b[2]); c.lineWidth = 1; c.strokeStyle = '#0b1017'; c.stroke(); }

    const text = (s, x, y, size, col, align) => {
      c.font = '800 ' + size + 'px system-ui, sans-serif'; c.textAlign = align || 'center'; c.textBaseline = 'middle';
      c.lineWidth = size * 0.3; c.strokeStyle = 'rgba(8, 12, 18, .8)'; c.strokeText(s, x, y); c.fillStyle = col; c.fillText(s, x, y);
    };
    if (cfg.tang) text('당나라', 17, 27, 6.5, '#fff');
    const named = {};
    for (const [r, at] of LABEL) {
      const o = own[r];
      if (named[o] || !NAME[o]) continue;
      named[o] = true;
      const p = (cfg.at && cfg.at[o]) || at; // 표시와 겹치는 쪽에서는 장면이 나라 이름 자리를 옮긴다
      text((cfg.names && cfg.names[o]) || NAME[o], p[0], p[1], 6.5, '#fff');
    }
    for (const t of cfg.texts || []) text(t[0], t[1], t[2], 6.5, '#fff'); // 땅의 주인으로 치지 않는 이름(거란)
    for (const a of cfg.arrows || []) {
      // 넷째 값이 있으면 그 점 쪽으로 휜다(뱃길이 땅을 가로지르지 않게)
      const p = PLACE[a[0]], q = PLACE[a[1]], mx = a[3] ? a[3][0] : (p[0] + q[0]) / 2, my = a[3] ? a[3][1] : (p[1] + q[1]) / 2 - 5;
      const ang = Math.atan2(q[1] - my, q[0] - mx), ex = q[0] - Math.cos(ang) * 3.2, ey = q[1] - Math.sin(ang) * 3.2;
      for (const pass of [['#0b1017', 2.6], [LIGHT[a[2]], 1.3]]) {
        c.strokeStyle = c.fillStyle = pass[0]; c.lineWidth = pass[1];
        c.setLineDash([2.6, 2]); c.beginPath(); c.moveTo(p[0], p[1]); c.quadraticCurveTo(mx, my, ex, ey); c.stroke(); c.setLineDash([]);
        const s = pass[1] > 2 ? 3.4 : 2.6;
        c.beginPath(); c.moveTo(ex + Math.cos(ang) * s, ey + Math.sin(ang) * s);
        c.lineTo(ex + Math.cos(ang + 2.5) * s, ey + Math.sin(ang + 2.5) * s); c.lineTo(ex + Math.cos(ang - 2.5) * s, ey + Math.sin(ang - 2.5) * s); c.closePath(); c.fill();
      }
    }
    for (const m of cfg.marks || []) {
      const p = PLACE[m[0]], left = m[2] === 'l', v = m[2] === 'u' ? -1 : m[2] === 'd' ? 1 : 0; // 이름 자리: 왼쪽 l, 오른쪽 r, 위 u, 아래 d
      c.beginPath(); c.arc(p[0], p[1], 2, 0, 7); c.fillStyle = '#ffd23f'; c.fill(); c.lineWidth = 0.9; c.strokeStyle = '#0b1017'; c.stroke();
      if (v) text(m[1], p[0], p[1] + v * 5, 5.2, '#ffe9a0', 'center');
      else text(m[1], p[0] + (left ? -3.5 : 3.5), p[1] - 0.2, 5.2, '#ffe9a0', left ? 'right' : 'left');
    }
    return cv;
  }

  /* ── 인물 줄, 연표 ── */
  // 견훤은 적장이었다가 무사가 된다. 'enemy:gyeonhwon' 처럼 적으면 적장이던 때의 모습을 세운다
  function whoRow(ids) {
    return el('div', { class: 'sv-who n' + ids.length }, ids.map((key) => {
      const foe = key.indexOf('enemy:') === 0, id = foe ? key.slice(6) : key;
      const H = foe ? null : PK.HEROES[id], E = PK.ENEMIES[id];
      return el('figure', null, R.icon(H ? 'hero' : 'enemy', id, 56), el('figcaption', null, el('b', { text: (H || E).name }), el('small', { text: H ? H.from : E.from || '' })));
    }));
  }
  // 지나온 일은 밝게, 지금 싸우는 일에는 표시를 붙인다
  function timeline(compact) {
    let nowSet = false;
    return el('ol', { class: 'tl' + (compact ? ' compact' : '') }, ST.timeline.map((t) => {
      const done = !t[2] || Save.cleared(t[2]), now = !done && !nowSet;
      if (now) nowSet = true;
      return el('li', { class: 'c' + t[3] + (done ? ' done' : '') + (now ? ' now' : '') }, el('em', { text: t[0] }), el('span', { text: t[1] }), now ? el('i', { text: '지금' }) : null);
    }));
  }

  /* ── 장면 ── */
  const seen = (id) => !!Save.data.tips['st_' + id];
  const open = (id) => !ST.scenes[id].after || Save.cleared(ST.scenes[id].after);
  // 이 판을 이기고 나갈 때 보여 줄, 아직 안 본 장면
  function afterClear(sid) {
    for (const id of ST.order) if (ST.scenes[id].onClear === sid && !seen(id)) return id;
    return null;
  }
  function play(id, done) {
    const sc = ST.scenes[id];
    if (!sc) { if (done) done(); return; }
    if (!seen(id)) { Save.data.tips['st_' + id] = 1; Save.save(); }
    const n = sc.pages.length, body = el('div', { class: 'sv' });
    let i = 0;
    const prev = U.btn('이전', 'ghost', () => go(i - 1));
    const next = U.btn('다음', 'primary', () => (i < n - 1 ? go(i + 1) : finish()));
    const skip = U.btn('건너뛰기', 'ghost sv-skip', () => finish());
    const m = U.modal({ title: sc.name, cls: 'story-modal', closable: false, body, buttons: [skip, prev, next] });
    function finish() { window.removeEventListener('keydown', onKey, true); U.closeModal(m); if (done) done(); }
    function go(k) {
      i = Math.max(0, Math.min(n - 1, k));
      const p = sc.pages[i], vis = p.map ? mapCanvas(p.map, 240) : p.who ? whoRow(p.who) : p.line ? timeline(true) : null;
      body.innerHTML = '';
      body.appendChild(el('div', { class: 'sv-page' + (vis ? '' : ' novis') },
        vis ? el('div', { class: 'sv-vis' }, vis) : null,
        el('div', { class: 'sv-text' },
          el('p', { class: 'sv-head' }, p.year ? el('em', { text: p.year }) : null, el('b', { text: p.title })),
          p.text.map((t) => el('p', { text: t })),
          p.note ? el('p', { class: 'dim', text: p.note }) : null)));
      if (n > 1) body.appendChild(el('div', { class: 'sv-dots' }, sc.pages.map((_, k) => el('i', { class: k === i ? 'on' : '' }))));
      m.body.scrollTop = 0;
      prev.disabled = i === 0; prev.style.visibility = n > 1 ? '' : 'hidden';
      skip.style.visibility = i < n - 1 ? '' : 'hidden';
      next.textContent = i < n - 1 ? '다음' : sc.end || '계속';
    }
    function onKey(e) {
      if (U.topModal() !== m) return;
      // 화살표 키로만 넘긴다(Enter·Space 는 초점이 있는 단추가 받는다)
      const fwd = e.code === 'ArrowRight', back = e.code === 'ArrowLeft';
      if (!fwd && !back) return;
      e.preventDefault(); e.stopImmediatePropagation();
      if (back) go(i - 1); else if (i < n - 1) go(i + 1); else finish();
    }
    window.addEventListener('keydown', onKey, true);
    go(0);
  }

  /* ── 「이야기」 창: 연표, 장면 다시 보기, 지나온 싸움터의 실제 역사 ── */
  function openBook(onClose) {
    const body = el('div', { class: 'book' });
    const m = U.modal({ title: '이야기', cls: 'wide', body, onClose });
    function draw() {
      body.innerHTML = '';
      const left = el('div', { class: 'book-col' }, el('h3', { text: '연표' }), timeline(false));
      const list = el('div', { class: 'book-scenes' });
      for (const id of ST.order) {
        const sc = ST.scenes[id], can = open(id);
        list.appendChild(el('button', { class: 'book-scene' + (can ? '' : ' lock') + (can && !seen(id) ? ' new' : ''), type: 'button', disabled: !can,
          onclick: () => { PK.audio.play('ui'); play(id, draw); } },
          el('b', { text: can ? sc.name : '???' }),
          el('small', { text: can ? sc.pages.length + '쪽' + (seen(id) ? '' : ' · 새 이야기') : PK.stageLabel(sc.after) + '을 끝내면 열립니다' })));
      }
      const right = el('div', { class: 'book-col' }, el('h3', { text: '장면 다시 보기' }), list);
      const hist = PK.STAGES.filter((s) => ST.hist[s.id] && Save.cleared(s.id));
      if (hist.length) {
        right.appendChild(el('h3', { text: '지나온 싸움터의 실제 역사' }));
        right.appendChild(el('ul', { class: 'book-hist' }, hist.map((s) => el('li', null, el('b', { text: PK.stageTitle(s) }), ST.hist[s.id]))));
      }
      body.append(left, right);
    }
    draw();
    return m;
  }

  PK.Story = {
    play, seen, afterClear, open: openBook,
    hist: (sid) => ST.hist[sid] || null,
    // 열렸는데 아직 안 본 장면이 있는가(지도의 「이야기」 단추에 표시)
    hasNew: () => ST.order.some((id) => open(id) && !seen(id)),
  };
})();
