/*
 * ui-stage.js — 전투 화면: 게임 루프, 입력, HUD, 팝업, 엔진 이벤트 → 효과·소리.
 *   엔진(engine.js)에는 명령만 내리고, 결과는 game.events 로 받아 그린다.
 */
(function () {
  const PK = (window.PK = window.PK || {});
  const U = PK.UI, el = U.el, $ = U.$, R = PK.Render, A = PK.audio, Save = PK.Save;

  const TRAIT = { arrow: '빠르게 쏜다', barracks: '군사 셋이 길을 막는다', mage: '갑옷을 무시한다', bomb: '넓게 친다' };
  const THEME = { m: '여느 공격', r: '빠른 적이 온다', t: '튼튼한 적이 온다', s: '떼로 몰려온다', a: '하늘에서도 온다', F: '총공격', B: '적장이 온다!', H: '견훤이 온다. 버텨라!' };
  const SKILL_KEYS = ['Q', 'W'];
  const TIPS = {
    build: '＋ 표시가 있는 빈 터를 눌러 탑을 지어 보세요. 처음에는 궁수탑을 추천합니다.',
    start: '좋아요! 준비가 끝나면 위쪽의 「전투 시작」을 누르세요. 시작하기 전에는 탑을 팔아도 골드를 모두 돌려받습니다.',
    gold: '적을 물리치면 골드를 얻습니다. 골드가 모이면 탑을 더 짓거나, 지은 탑을 눌러 강화하세요.',
    early: '다음 웨이브를 미리 부르면 남은 시간만큼 보너스 골드를 받습니다. 여유가 있을 때만 누르세요.',
    reinf: '아래의 「증원군」을 누른 뒤 길 위를 누르면 군사가 잠시 나타나 적을 막아 줍니다.',
    hero: '무사가 함께 싸웁니다! 무사를 누른 뒤 원하는 곳을 누르면 그곳으로 가서 싸웁니다. 기술은 아래 단추로 씁니다.',
    meteor: '「불화살 비」 주문이 열렸습니다. 적이 뭉친 곳에 쏟아부으세요. 한 번 쓰면 다시 쓰기까지 시간이 걸립니다.',
    pause: '일시정지(❚❚) 중에도 탑을 짓고 강화할 수 있습니다. 급할 때는 멈추고 생각하세요.',
    castle: '길 옆에 호족의 성이 있습니다. 성을 눌러서 예물(골드)을 보내거나 무사를 보내, 적이 오기 전에 한편으로 만드세요.',
    boat: '물길로 배가 옵니다. 배가 나루에 닿으면 군사가 내립니다. 물가의 건설지에 탑을 세워, 물 위에 있을 때 부수세요.',
    friend: '이 고을의 성은 처음부터 한편입니다. 성의 군사가 길을 막고, 성에 딸린 건설지 둘도 바로 쓸 수 있습니다.',
    turn: '왕건의 새 기술 「귀순」을 쓸 수 있습니다. 왕건 둘레에서 흰 깃발이 뜬 적은 힘이 빠진 적입니다. 그때 쓰면 잠시 한편이 됩니다.',
    sway: '견훤을 알아본 후백제 병사가 하나씩 창을 내려놓고 떠납니다. 견훤을 적이 지나는 길 곁에 세워 두세요.',
  };
  const rival = () => PK.rivalOf(stage); // 호족의 성을 노리는 쪽의 우두머리(견훤, 4장에서는 신검)
  const sideName = (side) => (side === 'neutral' ? '어느 편도 아님' : side === 'ally' ? '한편' : rival() + ' 편');

  let game = null, stage = null, cfg = null;
  let raf = 0, lastTs = 0, paused = false, speed = 1, touch = false, ended = false, endTimer = 0;
  let sellArm = null, bannerTimer = 0, rangeFlash = null;
  const ui = { sel: null, hintSpot: -1, rangePreview: null, nextPaths: [], arm: null, pointer: null };
  const dom = {};
  let cache = {};

  /* ── 작은 도형 아이콘(주문·기술 버튼) ── */
  function glyph(id, color, size) {
    const S = size || 26, d = Math.min(2, window.devicePixelRatio || 1), TAU = Math.PI * 2;
    const cv = document.createElement('canvas');
    cv.width = S * d; cv.height = S * d; cv.className = 'glyph'; cv.style.width = S + 'px'; cv.style.height = S + 'px';
    const c = cv.getContext('2d');
    c.scale((d * S) / 26, (d * S) / 26);
    c.fillStyle = color; c.strokeStyle = color; c.lineWidth = 2.4; c.lineCap = 'round'; c.lineJoin = 'round';
    const line = (a, b, x, y) => { c.beginPath(); c.moveTo(a, b); c.lineTo(x, y); c.stroke(); };
    switch (id) {
      case 'meteor': c.beginPath(); c.arc(9, 17, 6, 0, TAU); c.fill(); line(14, 11, 23, 3); line(17, 16, 24, 10); line(9, 9, 15, 2); break;
      case 'reinf': for (const x of [7.5, 18.5]) { c.beginPath(); c.arc(x, 7.5, 3.8, 0, TAU); c.fill(); c.fillRect(x - 4.5, 13, 9, 9.5); } break;
      case 'smash': c.beginPath(); for (let i = 0; i < 16; i++) { const r = i % 2 ? 5 : 12, a = (Math.PI * i) / 8; c.lineTo(13 + Math.cos(a) * r, 13 + Math.sin(a) * r); } c.closePath(); c.fill(); break;
      case 'guard': c.beginPath(); c.moveTo(4, 3.5); c.lineTo(22, 3.5); c.lineTo(22, 13); c.lineTo(13, 23.5); c.lineTo(4, 13); c.closePath(); c.fill();
        c.fillStyle = '#141a24'; c.beginPath(); c.arc(13, 11.5, 3.6, 0, TAU); c.fill(); break;
      case 'volley': for (const x of [6, 13, 20]) { line(x, 3, x, 16); c.beginPath(); c.moveTo(x - 3.6, 15); c.lineTo(x + 3.6, 15); c.lineTo(x, 22.5); c.closePath(); c.fill(); } break;
      case 'focus': for (const x of [5, 13]) { c.beginPath(); c.moveTo(x, 5); c.lineTo(x + 8, 13); c.lineTo(x, 21); c.stroke(); } break;
      case 'fireball': c.beginPath(); c.arc(13, 16, 7.5, 0, TAU); c.fill(); c.beginPath(); c.moveTo(6.2, 12.5); c.lineTo(13, 1.5); c.lineTo(19.8, 12.5); c.closePath(); c.fill();
        c.fillStyle = '#141a24'; c.beginPath(); c.arc(13, 17, 3, 0, TAU); c.fill(); break;
      case 'flood': for (const y of [7, 13, 19]) { c.beginPath(); c.moveTo(3, y); c.quadraticCurveTo(6.5, y - 4.5, 10, y); c.quadraticCurveTo(13.5, y + 4.5, 17, y); c.quadraticCurveTo(20.5, y - 4.5, 23, y); c.stroke(); } break;
      case 'cleave': c.lineWidth = 4.6; c.beginPath(); c.arc(10, 18, 12, -Math.PI * 0.95, -Math.PI * 0.03); c.stroke(); c.lineWidth = 2; line(4, 21, 10, 21); line(13, 21.5, 17, 21.5); break;
      case 'resolve': line(5, 21, 21, 5); line(21, 21, 5, 5); c.lineWidth = 2; line(5.5, 15.5, 10.5, 20.5); line(20.5, 15.5, 15.5, 20.5); break;
      case 'blades': c.lineWidth = 2.2; for (let i = -2; i <= 2; i++) { const a = -Math.PI / 2 + i * 0.44; line(13 + Math.cos(a) * 6, 23.5 + Math.sin(a) * 6, 13 + Math.cos(a) * 20, 23.5 + Math.sin(a) * 20); } break;
      case 'roar': c.beginPath(); c.moveTo(3, 10); c.lineTo(7.5, 10); c.lineTo(12.5, 5); c.lineTo(12.5, 21); c.lineTo(7.5, 16); c.lineTo(3, 16); c.closePath(); c.fill();
        c.lineWidth = 2; c.beginPath(); c.arc(13, 13, 5.5, -0.95, 0.95); c.stroke(); c.beginPath(); c.arc(13, 13, 10, -0.95, 0.95); c.stroke(); break;
      case 'charge': line(2.5, 13, 15, 13); c.beginPath(); c.moveTo(14, 6.5); c.lineTo(24, 13); c.lineTo(14, 19.5); c.closePath(); c.fill(); c.lineWidth = 2; line(3, 6.5, 9, 6.5); line(3, 19.5, 9, 19.5); break;
      case 'crown': c.beginPath(); c.moveTo(3.5, 21.5); c.lineTo(3.5, 8); c.lineTo(8.5, 13.5); c.lineTo(13, 4.5); c.lineTo(17.5, 13.5); c.lineTo(22.5, 8); c.lineTo(22.5, 21.5); c.closePath(); c.fill();
        c.fillStyle = '#141a24'; c.fillRect(6, 16.5, 14, 2); break;
      case 'lion': c.beginPath(); for (let i = 0; i < 20; i++) { const r = i % 2 ? 8 : 12, a = (Math.PI * i) / 10; c.lineTo(13 + Math.cos(a) * r, 13 + Math.sin(a) * r); } c.closePath(); c.fill();
        c.fillStyle = '#141a24'; c.beginPath(); c.arc(10, 11.5, 1.7, 0, TAU); c.arc(16, 11.5, 1.7, 0, TAU); c.fill(); c.beginPath(); c.moveTo(10.5, 15.5); c.lineTo(15.5, 15.5); c.lineTo(13, 18.5); c.closePath(); c.fill(); break;
      case 'shot': line(3.5, 22.5, 16, 10); c.beginPath(); c.moveTo(12.5, 6.5); c.lineTo(23, 3); c.lineTo(19.5, 13.5); c.closePath(); c.fill(); c.lineWidth = 2; line(3.5, 17.5, 3.5, 22.5); line(3.5, 22.5, 8.5, 22.5); break;
      default: c.beginPath(); c.arc(13, 13, 8, 0, TAU); c.fill();
    }
    return cv;
  }

  /* ── 시작·종료 ── */
  // heroId: 출전 준비 화면에서 고른 무사. 그 판에 함께할 수 없는 무사면 될 수 있는 무사로 바꾼다
  function start(sid, heroId) {
    halt();
    stage = PK.stageById(sid);
    const caps = PK.stageCaps(sid), d = Save.data;
    const hid = !caps.hero ? null : heroId && Save.heroesFor(sid).indexOf(heroId) >= 0 ? heroId : Save.pickFor(sid);
    const hero = hid ? { id: hid, level: Save.heroLevel(hid) } : null;
    cfg = { sid, diff: d.diff, heroId: hero ? hero.id : null };
    game = new PK.Game(stage, { mods: Save.mods(), diff: d.diff, hero, seed: 1 + Math.floor(Math.random() * 99999) });
    ui.sel = null; ui.hintSpot = -1; ui.rangePreview = null; ui.arm = null; ui.pointer = null; ui.nextPaths = [];
    paused = false; ended = false; endTimer = 0; sellArm = null;
    speed = d.speed === 2 ? 2 : 1;
    cache = {};
    R.setStage(stage); R.clearFx();
    U.closeAll(); U.show('stage');
    buildHud(); layout(); hidePopup(); clearOverlay();
    dom.btnSpeed.textContent = speed + '×'; dom.btnSpeed.classList.toggle('fast', speed > 1);
    setPaused(false);
    refreshPreview();
    tutorialStart();
    lastTs = 0;
    raf = requestAnimationFrame(loop);
  }
  function halt() { if (raf) cancelAnimationFrame(raf); raf = 0; }
  function quit() { halt(); game = null; }

  function loop(ts) {
    raf = requestAnimationFrame(loop);
    if (!game) return;
    const real = lastTs ? Math.min(0.5, (ts - lastTs) / 1000) : 0; // 화면이 느려도 게임 시간은 실제 시간을 따라간다
    lastTs = ts;
    const frozen = paused || U.modalOpen() || document.hidden;
    let dt = 0;
    if (!frozen) {
      dt = real * speed;
      let left = dt;
      while (left > 1e-6 && !game.over) { const h = Math.min(left, 1 / 30); game.update(h); handleEvents(); left -= h; }
      handleEvents();
      if (PK.playTick) PK.playTick(real);
      if (ended) { endTimer -= real; if (endTimer <= 0) { updateHud(); R.draw(game, ui, dt); finish(); return; } }
    } else handleEvents();
    updateHud();
    R.draw(game, ui, dt);
  }
  // 점검용: 화면과 무관하게 게임 시간을 sec 초 앞으로 돌린다
  function advance(sec) {
    if (!game) return;
    for (let t = 0; t < sec && !game.over; t += 1 / 30) { game.update(1 / 30); handleEvents(); }
    handleEvents();
  }
  function finish() {
    halt();
    const g = game;
    PK.Meta.showResult({ sid: stage.id, won: g.won, lives: g.lives, livesMax: g.livesMax, time: g.time, kills: g.stats.kills, yielded: g.stats.yielded, bonus: g.stats.bonus, hold: g.holdT != null,
      leaked: g.stats.leaked, wave: g.waveIndex + 1, waves: g.waves.length, heroId: cfg.heroId, diff: cfg.diff });
  }

  /* ── 엔진 이벤트 → 효과·소리 ── */
  function handleEvents() {
    const evs = game.events;
    if (!evs.length) return;
    for (let i = 0; i < evs.length; i++) onEvent(evs[i]);
    evs.length = 0;
  }
  const COUNT = ['', '하나', '둘', '셋', '넷'];
  const SHAKE_SKILLS = ['smash', 'cleave', 'roar', 'fireball', 'flood', 'charge', 'lion']; // 화면이 흔들리는 기술
  function onEvent(e) {
    switch (e.t) {
      case 'build': R.ring(e.x, e.y, 30, '#ffffff', 0.35, 3); R.burst(e.x, e.y + 6, '#b9a58a', { n: 10, speed: 70, life: 0.45 }); A.play('build'); tutorialOn('build'); break;
      case 'upgrade': R.ring(e.x, e.y, 38, '#ffd23f', 0.45, 3); R.burst(e.x, e.y - 8, '#ffd23f', { n: e.spec ? 24 : 12, speed: 95, life: 0.6, g: 120 }); A.play(e.spec ? 'spec' : 'upgrade'); break;
      case 'sell': R.burst(e.x, e.y, '#f4c430', { n: 12, speed: 80, life: 0.5, g: 160 }); A.play('sell'); break;
      case 'rally': R.ring(e.x, e.y, 18, e.hero ? '#ffffff' : '#6bd38a', 0.35, 2); break;
      case 'skill':
        R.ring(e.x, e.y, e.r, e.color, 0.5, 4, true); R.burst(e.x, e.y, e.color, { n: 20, speed: 150, life: 0.5 });
        if (e.turned) R.float(e.x, e.y - 44, e.turned + '명이 한편이 되었다!', '#cfe8ff', 14, 1.4);
        A.play(e.id); if (SHAKE_SKILLS.indexOf(e.id) >= 0) R.shake(5);
        break;
      // 귀순: 적 병사가 창을 돌렸다
      case 'turned': R.ring(e.x, e.y, 26, '#9fd0ff', 0.5, 3); R.burst(e.x, e.y - 6, '#9fd0ff', { n: 10, speed: 70, life: 0.5 }); break;
      // 창을 내려놓았다: 싸우지 않고 왔던 길로 돌아간다(견훤을 알아본 병사, 일리천의 장수)
      case 'yield':
        R.leave(e, 'yield'); R.ring(e.x, e.y, 26, '#ffffff', 0.5, 3);
        R.float(e.x, e.y - e.r - 16, (e.name ? PK.josa(e.name, '이/가') + ' ' : '') + '창을 내려놓았다', '#ffffff', e.name ? 14 : 12, 1.5);
        if (e.bounty) R.float(e.x, e.y - e.r - 2, '+' + e.bounty, '#ffd23f', 11, 0.8);
        A.play(e.name ? 'upgrade' : 'heal'); break;
      // 일리천: 견훤이 앞에 나와 서자 후백제의 장수들이 달려온다
      case 'parley': R.ring(e.x, e.y, 60, '#ffe9a0', 0.9, 4); A.play('crown'); banner(PK.josa(PK.HEROES[e.who].name, '이/가') + ' 앞에 나와 섰다!', 'win', 3.4, '옛 임금을 알아본 후백제의 장수 ' + COUNT[e.n] + '이 달려온다. 싸우러 오는 것이 아니다'); break;
      case 'dazed':
        R.ring(e.x, e.y, 260, '#ffffff', 1, 5); A.play('crown');
        banner('장수 ' + COUNT[game.stage.parley.names.length] + '이 창을 내려놓았다!', 'win', 3, rival() + '의 군사들이 놀라서 ' + e.secs + '초 동안 멈춰 섰다'); break;
      case 'meteorCast': R.beam([{ x: e.x + 150, y: e.y - 420 }, { x: e.x, y: e.y }], '#ffb36b', 0.55, 7); R.ring(e.x, e.y, e.r, '#ff7043', 0.55, 2); A.play('meteorCast'); break;
      case 'meteor':
        R.ring(e.x, e.y, e.r, '#ff7043', 0.6, 5, true); R.ring(e.x, e.y, e.r * 1.3, '#ffd9a0', 0.45, 3);
        R.burst(e.x, e.y, '#ff9a3c', { n: 30, speed: 200, life: 0.7, size: 4 }); R.shake(9); A.play('meteor');
        break;
      case 'reinf': R.ring(e.x, e.y, 30, '#9fd0ff', 0.45, 3); R.burst(e.x, e.y, '#9fd0ff', { n: 10, speed: 70, life: 0.4 }); A.play('reinf'); break;
      case 'wave': onWave(e); break;
      case 'bonus': R.float(PK.W / 2, 64, '조기 호출 보너스 +' + e.v, '#ffd23f', 16, 1.5); A.play('bonus'); flash(dom.chipGold, 'gain'); break;
      case 'newEnemy': newEnemy(e.type); break;
      case 'heal': R.ring(e.x, e.y, e.r, '#50e6c8', 0.5, 2); A.play('heal'); break;
      case 'summon': if (e.boat) R.float(e.x, e.y - 34, '배를 부른다!', '#cfe8ff', 13, 1.1); R.ring(e.x, e.y, e.r, '#b36bff', 0.45, 3); R.burst(e.x, e.y, '#b36bff', { n: 10, speed: 80, life: 0.45 }); A.play('summon'); break;
      // 배가 나루에 닿아 군사가 내렸다
      case 'land': R.ring(e.x, e.y, 30, '#cfe8ff', 0.45, 3); R.float(e.x, e.y - 24, '배가 닿았다', '#ffb36b', 12, 1); A.play('summon'); break;
      // 호족의 성
      case 'castle':
        if (e.side === 'ally') {
          R.ring(e.x, e.y, 70, '#ffd23f', 0.8, 5); R.ring(e.x, e.y, 46, '#ffffff', 0.5, 3); R.burst(e.x, e.y - 10, '#ffd23f', { n: 26, speed: 110, life: 0.8, g: 120 });
          A.play('spec'); banner('호족의 성이 한편이 되었다!', 'win', 2.6, e.how === 'gift' ? '예물을 받았다. 군사와 건설지를 내어 준다' : '무사의 말에 마음을 열었다. 군사와 건설지를 내어 준다');
        } else {
          R.ring(e.x, e.y, 70, '#ff4a3a', 0.8, 6); R.burst(e.x, e.y - 10, '#ff6b5a', { n: 20, speed: 110, life: 0.7 }); R.shake(7);
          A.play('enrage'); banner('성이 ' + rival() + '에게 넘어갔다!', 'lose', 2.8, '웨이브마다 성에서 적이 나온다. 예물이나 무사로 되찾을 수 있다');
        }
        if (ui.sel && (ui.sel.kind === 'castle' || ui.sel.kind === 'spot')) renderPopup();
        break;
      case 'siege': R.ring(e.x, e.y, 44, '#ff6b5a', 0.5, 3); R.float(e.x, e.y - 46, '성이 흔들린다!', '#ff8a6b', 13, 1.2); R.shake(3); A.play('leak'); break;
      case 'castleOut': R.ring(e.x, e.y, 44, '#ff6b5a', 0.6, 3); break;
      case 'silence': R.ring(e.x, e.y, e.r, '#e05a4a', 0.7, 4); R.ring(e.x, e.y, e.r * 0.6, '#7a2a3a', 0.7, 8); A.play('silence'); banner('주변 탑이 잠시 멈춘다!', 'warn', 1.4); break;
      case 'enrage': R.ring(e.x, e.y, 90, '#ff4a3a', 0.8, 6); R.shake(8); A.play('enrage'); banner('적장이 마지막 돌격에 나섰다!', 'boss', 2.2); break;
      case 'cleave': R.ring(e.x, e.y, e.r, '#ffffff', 0.25, 3); break;
      case 'beam':
        // thick = 큰 쇠뇌의 굵은 화살: 꿰뚫은 적마다 불꽃이 튄다
        R.beam([{ x: e.x1, y: e.y1 }, { x: e.x2, y: e.y2 }], e.crit ? '#fff3a0' : '#e9f2ff', e.thick ? 0.22 : 0.16, e.thick ? 4 : e.crit ? 4 : 2);
        if (e.pts) for (const p of e.pts) R.burst(p.x, p.y, '#ffffff', { n: 5, speed: 70, life: 0.25, size: 2 });
        else R.burst(e.x2, e.y2, '#ffffff', { n: 4, speed: 60, life: 0.25, size: 2 });
        break;
      // 큰 종: 종소리가 둘레로 퍼진다
      case 'nova': R.ring(e.x, e.y - 8, e.r, e.color, 0.45, 4); R.ring(e.x, e.y - 8, e.r * 0.6, '#fff3c4', 0.35, 2); break;
      // 활 쏘는 기병이 군사나 무사를 쐈다
      case 'eshot': R.beam([{ x: e.x1, y: e.y1 }, { x: e.x2, y: e.y2 }], '#e8d9b0', 0.12, 1.5); A.play('eshot'); break;
      case 'bolt':
        R.beam(e.pts, '#fff7a8', 0.22, 3, true);
        for (let i = 1; i < e.pts.length; i++) R.burst(e.pts[i].x, e.pts[i].y, '#fff7a8', { n: 3, speed: 60, life: 0.25, size: 2 });
        break;
      case 'shot': A.play(e.kind); break;
      case 'boom': R.ring(e.x, e.y, e.r, e.color, 0.35, 3, true); R.burst(e.x, e.y, '#ffd9a0', { n: 10, speed: 120, life: 0.4 }); A.play('boom'); if (e.r >= 80) R.shake(4); break;
      case 'pop': R.burst(e.x, e.y, e.color, { n: 3, speed: 50, life: 0.22, size: 2 }); A.play('pop'); break;
      case 'hit':
        if (e.crit) R.float(e.x, e.y - 6, Math.round(e.v) + '!', '#ffe14d', 14, 0.7);
        else if (e.weak && Math.random() < 0.1) R.float(e.x, e.y - 4, '저항', '#aab6c4', 10, 0.5);
        break;
      case 'kill':
        // 적장은 쓰러지지 않는다: 기록대로 물러나거나 사로잡힌다(e.out). 그 모습을 그리고 그 글을 띄운다
        if (e.boss && e.out) {
          R.leave(e); R.ring(e.x, e.y, 110, '#ffffff', 0.8, 5); R.burst(e.x, e.y, '#ffffff', { n: 18, speed: 120, life: 0.7, size: 3 }); R.shake(6);
          A.play('bossDeath'); banner(e.out.say, 'win', 2.8);
          if (e.bounty) R.float(e.x, e.y - e.r - 4, '+' + e.bounty, '#ffd23f', 18, 0.8);
          break;
        }
        R.burst(e.x, e.y, e.boat ? '#bfe3f5' : e.color, { n: e.boss ? 44 : e.boat ? 16 : 8, speed: e.boss ? 230 : 90, life: e.boss ? 1.1 : e.boat ? 0.7 : 0.45, size: e.boss ? 5 : 3 });
        if (e.bounty) R.float(e.x, e.y - e.r - 4, '+' + e.bounty, '#ffd23f', e.boss ? 18 : 11, 0.8);
        if (e.boat) { R.ring(e.x, e.y, 34, '#bfe3f5', 0.5, 3); R.float(e.x, e.y - e.r - 18, '가라앉았다!', '#cfe8ff', 12, 1); }
        if (e.boss) { R.ring(e.x, e.y, 120, '#ffffff', 0.9, 6); R.ring(e.x, e.y, 70, e.color, 0.7, 8, true); R.shake(12); A.play('bossDeath'); banner(PK.josa(PK.ENEMIES[e.type].name, '을/를') + ' 물리쳤다!', 'win', 2.4); }
        else A.play('death');
        break;
      case 'explode': R.ring(e.x, e.y, e.r, '#ff7043', 0.4, 3, true); R.burst(e.x, e.y, '#ff9a3c', { n: 12, speed: 130, life: 0.4 }); A.play('boom'); break;
      case 'uhit': if (e.hero || Math.random() < 0.5) R.burst(e.x, e.y - 4, '#e05a4a', { n: e.hero ? 4 : 2, speed: e.hero ? 60 : 40, life: 0.25, size: 2 }); A.play('uhit'); break;
      case 'udead':
        R.burst(e.x, e.y, e.color, { n: 10, speed: 80, life: 0.5 }); A.play('udead');
        if (e.hero) banner('무사가 쓰러졌다 — ' + PK.HERO_RESPAWN + '초 뒤에 다시 나온다', 'warn', 2);
        break;
      case 'uexpire': R.burst(e.x, e.y, '#9fd0ff', { n: 6, speed: 40, life: 0.35 }); break;
      case 'melee': {
        // 맞은 적의 공격자 쪽에 칼자국(초승달)을 긋는다. 무사는 더 크게, 자기 색으로, 피해 숫자와 함께.
        const a0 = Math.atan2(e.uy - e.y, e.ux - e.x), rr = e.r + (e.hero ? 5 : 2), cut = [];
        for (let k = -2; k <= 2; k++) cut.push({ x: e.x + Math.cos(a0 + k * 0.42) * rr, y: e.y - 2 + Math.sin(a0 + k * 0.42) * rr });
        R.beam(cut, e.hero ? e.color : '#ffffff', e.hero ? 0.24 : 0.14, e.hero ? 4 : 2);
        R.burst(e.x, e.y - 4, '#ffffff', { n: e.hero ? 5 : 2, speed: e.hero ? 80 : 50, life: e.hero ? 0.25 : 0.18, size: e.hero ? 2.2 : 1.6 });
        if (e.hero && e.v >= 1) R.float(e.x, e.y - e.r - 6, Math.round(e.v), e.color, 13, 0.6);
        A.play('melee'); break;
      }
      case 'leak':
        R.float(PK.clamp(e.x, 50, PK.W - 50), PK.clamp(e.y - 24, 40, PK.H - 30), '생명 -' + e.n, '#ff6b5a', 16, 1.1);
        R.shake(4); A.play('leak'); flash(dom.chipLife, 'hurt');
        break;
      case 'revive': R.ring(e.x, e.y, 34, '#ffffff', 0.5, 3); A.play('revive'); break;
      case 'end': onEnd(e.won, e.hold); break;
    }
  }
  function onWave(e) {
    const w = game.waves[e.n - 1];
    const raid = w.groups.find((g) => g.raid != null && game.castles[g.raid] && game.castles[g.raid].side === 'neutral');
    if (e.hold) banner(e.hold + '초를 버텨라!', 'boss', 3.6, PK.josa(PK.ENEMIES[PK.stageBosses(stage)[0]].name, '은/는') + ' 막을 수도 쓰러뜨릴 수도 없다');
    else if (e.boss) banner('적장 등장 — ' + PK.stageBosses(stage).map((b) => PK.ENEMIES[b].name).join(' · '), 'boss', 2.6);
    else if (stage.parley && e.n === stage.parley.wave) { /* 일리천의 장수들을 알리는 글(parley)이 대신 나온다 */ }
    else if (raid) banner(rival() + '의 군사가 성을 치러 온다!', 'warn', 2.8, '성에 닿기 전에 막아라. 성을 먼저 얻으면 그냥 지나간다');
    else if (e.last) banner('마지막 웨이브!', 'warn', 2.2);
    else banner('웨이브 ' + e.n + ' / ' + e.total, '', 1.6, THEME[w.theme]);
    A.play(e.boss ? 'bossWave' : 'wave');
    tutorialOn('wave', e.n);
  }
  function onEnd(won, hold) {
    ended = true; endTimer = won ? 1.8 : 1.3;
    ui.arm = null; select(null);
    A.play(won ? 'win' : 'lose');
    banner(won ? (hold ? '버텨 냈다! 왕건이 빠져나갔다' : '방어 성공!') : '길목이 뚫렸다…', won ? 'win' : 'lose', 3);
  }
  function newEnemy(type) {
    const t = PK.ENEMIES[type];
    if (t.hidden || Save.data.seen[type]) return;
    Save.data.seen[type] = 1; Save.save();
    const card = el('button', { class: 'toast' + (t.boss ? ' boss' : ''), type: 'button' }, R.icon('enemy', type, 44),
      el('span', { class: 'toast-txt' }, el('em', { text: t.boss ? '적장' : '새로운 적' }), el('b', { text: t.name }), el('span', { text: t.desc }), el('small', { text: '대처: ' + t.tip })));
    card.addEventListener('click', () => card.remove());
    dom.toasts.appendChild(card);
    while (dom.toasts.children.length > 2) dom.toasts.firstChild.remove();
    setTimeout(() => card.remove(), 10000);
  }

  /* ── 화면 위 안내 ── */
  function banner(text, kind, dur, sub) {
    const b = dom.banner;
    b.innerHTML = '';
    b.appendChild(el('b', { text }));
    if (sub) b.appendChild(el('small', { text: sub }));
    b.className = 'banner ' + (kind || '');
    void b.offsetWidth;
    b.classList.add('on');
    clearTimeout(bannerTimer);
    bannerTimer = setTimeout(() => b.classList.remove('on'), (dur || 1.6) * 1000);
  }
  function flash(node, cls) { node.classList.remove(cls); void node.offsetWidth; node.classList.add(cls); }
  function deny(msg) { A.play('deny'); if (msg) banner(msg, 'warn', 1.1); }
  function clearOverlay() {
    dom.banner.className = 'banner'; dom.tip.className = 'tip'; dom.tip.innerHTML = ''; dom.toasts.innerHTML = '';
    dom.armhint.className = 'armhint'; dom.armhint.innerHTML = '';
  }
  function tip(id) {
    if (Save.data.tips[id]) return false;
    Save.data.tips[id] = 1; Save.save();
    dom.tip.innerHTML = '';
    dom.tip.append(el('span', { text: TIPS[id] }), el('button', { class: 'mini', type: 'button', onclick: () => { A.play('ui'); closeTip(); } }, '확인'));
    dom.tip.dataset.id = id;
    dom.tip.classList.add('on');
    return true;
  }
  function closeTip(id) { if (id && dom.tip.dataset.id !== id) return; dom.tip.classList.remove('on'); if (dom.tip.dataset.id === 'build') ui.hintSpot = -1; }
  function tutorialStart() {
    const sid = stage.id, caps = game.caps;
    if (sid === 1) { if (tip('build')) ui.hintSpot = 0; }
    else if (game.castles.some((c) => c.side !== 'ally') && tip('castle')) { /* 호족의 성 안내 */ }
    else if (game.castles.some((c) => c.side === 'ally') && tip('friend')) { /* 처음부터 한편인 성 안내 */ }
    else if (game.hero && game.hero.skills.some((s) => s.unlocked && s.def.kind === 'turn') && tip('turn')) { /* 귀순 안내 */ }
    else if (game.hero && game.hero.sway && tip('sway')) { /* 견훤 안내 */ }
    else if (stage.water && tip('boat')) { /* 배 안내 */ }
    else if (game.hero && tip('hero')) { /* 무사 안내 */ }
    else if (caps.spells.meteor && tip('meteor')) { /* 불화살 비 안내 */ }
    else if (sid >= 4 && tip('pause')) { /* 일시정지 안내 */ }
  }
  function tutorialOn(what, arg) {
    if (what === 'build') { ui.hintSpot = -1; if (game.phase === 'prep') { if (!tip('start')) closeTip('build'); } }
    else if (what === 'wave') {
      closeTip('start');
      if (arg === 1) tip('gold');
      else if (arg === 2 && game.hero) tip('hero');
      else if (arg === 3 && game.spells.reinf.enabled) tip('reinf');
    } else if (what === 'interval') tip('early');
  }

  /* ── HUD ── */
  function cdButton(id, name, key, color, lockText) {
    const cd = el('i', { class: 'cd' }), num = el('span', { class: 'cdnum' });
    const b = el('button', { class: 'abtn' + (lockText ? ' locked' : ''), type: 'button', style: '--c:' + color, title: name + ' (' + key + ')' },
      glyph(id, color), el('span', { class: 'abtn-name', text: name }), el('kbd', { text: key }), cd, num,
      lockText ? el('span', { class: 'abtn-lock', text: lockText }) : null);
    return { el: b, cd, num, last: -1, n: '', st: '' };
  }
  function buildHud() {
    dom.name.textContent = PK.stageTitle(stage);
    const hc = dom.heroCard, h = game.hero;
    hc.innerHTML = '';
    hc.classList.toggle('off', !h);
    dom.skillBtns = [];
    if (h) {
      const H = PK.HEROES[h.heroId];
      const face = el('button', { class: 'hero-face', type: 'button', title: '무사 고르기 (H)', style: '--c:' + H.color }, R.icon('hero', h.heroId, 44), el('span', { class: 'hero-lv', text: 'Lv' + h.level }));
      face.addEventListener('click', selectHero);
      dom.heroHp = el('i');
      dom.heroState = el('span', { class: 'hero-state' });
      const sk = el('div', { class: 'skills' });
      h.skills.forEach((s, i) => {
        const b = cdButton(s.def.id, s.def.name, SKILL_KEYS[i], H.color, s.unlocked ? null : 'Lv' + s.def.lvl);
        b.el.addEventListener('click', () => useSkill(i));
        dom.skillBtns.push(b); sk.appendChild(b.el);
      });
      hc.append(face, el('div', { class: 'hero-info' }, el('b', { text: H.name }), el('div', { class: 'hpbar' }, dom.heroHp), dom.heroState), sk);
    }
    dom.spells.innerHTML = '';
    dom.spellBtns = {};
    for (const id of PK.SPELL_ORDER) {
      if (!game.spells[id].enabled) continue;
      const D = PK.SPELLS[id], b = cdButton(id, D.name, D.key, D.color);
      b.el.addEventListener('click', () => armSpell(id));
      dom.spellBtns[id] = b; dom.spells.appendChild(b.el);
    }
    dom.spells.classList.toggle('off', !Object.keys(dom.spellBtns).length);
  }
  function setText(key, node, v) { if (cache[key] !== v) { cache[key] = v; node.textContent = v; } }
  function updCd(b, cdT, cd, armed, off) {
    const pct = cdT > 0 ? Math.ceil((cdT / cd) * 100) : 0;
    if (b.last !== pct) { b.last = pct; b.cd.style.height = pct + '%'; }
    const n = cdT > 0 ? String(Math.ceil(cdT)) : '';
    if (b.n !== n) { b.n = n; b.num.textContent = n; }
    const st = (armed ? 'a' : '') + (off ? 'o' : '') + (cdT > 0 ? 'c' : 'r');
    if (b.st !== st) { b.st = st; b.el.classList.toggle('armed', armed); b.el.classList.toggle('off', off); b.el.classList.toggle('ready', cdT <= 0 && !off); }
  }
  function updateHud() {
    const g = game;
    setText('lives', dom.lives, g.lives);
    setText('gold', dom.gold, Math.floor(g.gold));
    setText('wave', dom.wave, Math.max(0, g.waveIndex + 1) + '/' + g.waves.length);

    let label, on = false, cls = '';
    if (g.over) label = g.won ? '승리' : '패배';
    else if (g.phase === 'prep') { label = '▶ 전투 시작'; on = true; cls = 'go'; }
    else if (g.phase === 'interval') { label = '다음 웨이브 ' + Math.ceil(g.nextWaveT) + '초 · +' + g.earlyBonus() + ' 골드'; on = true; cls = 'early'; }
    else if (g.holdT != null) label = '버텨라! 남은 ' + Math.ceil(g.holdT) + '초';
    else if (g.phase === 'spawning') label = '웨이브 진행 중';
    else label = '마지막 웨이브';
    setText('wbl', dom.btnWave, label);
    if (!on && g.holdT != null && !g.over) cls = 'hold';
    if (cache.wbs !== cls + on) { cache.wbs = cls + on; dom.btnWave.disabled = !on; dom.btnWave.className = 'wavebtn ' + cls; }

    const pk = g.phase + ':' + g.waveIndex;
    if (cache.pk !== pk) { cache.pk = pk; refreshPreview(); if (g.phase === 'interval') tutorialOn('interval'); }

    const h = g.hero;
    if (h) {
      const f = h.dead ? 0 : h.hp / h.hpMax, w = Math.round(f * 100);
      if (cache.hhp !== w) { cache.hhp = w; dom.heroHp.style.width = w + '%'; dom.heroHp.className = f > 0.5 ? '' : f > 0.25 ? 'mid' : 'low'; }
      const env = !h.dead && h.envoy ? h.envoy : null;
      setText('hst', dom.heroState, h.dead ? '쉬는 중 · ' + Math.ceil(h.respT) + '초' : env ? '성에서 설득 · ' + Math.ceil(Math.max(0, g.castleNeed(env) - env.talk)) + '초' : Math.ceil(h.hp) + ' / ' + h.hpMax);
      if (cache.hdead !== h.dead) { cache.hdead = h.dead; dom.heroCard.classList.toggle('dead', h.dead); }
      const selH = !!(ui.sel && ui.sel.kind === 'hero');
      if (cache.hsel !== selH) { cache.hsel = selH; dom.heroCard.classList.toggle('sel', selH); }
      if (h.dead && selH) select(null);
      if (h.dead && ui.arm && ui.arm.kind === 'skill') { ui.arm = null; updateArmHint(); }
      h.skills.forEach((s, i) => updCd(dom.skillBtns[i], s.unlocked ? s.cdT : 0, s.def.cd, !!(ui.arm && ui.arm.kind === 'skill' && ui.arm.idx === i), h.dead || !s.unlocked || !!h.envoy));
    }
    // 호족의 성 창이 떠 있으면 남은 시간을 고쳐 쓴다
    if (dom.talkLeft && ui.sel && ui.sel.kind === 'castle') {
      const c = ui.sel.ref, v = talkText(c);
      if (dom.talkLeft.textContent !== v) dom.talkLeft.textContent = v;
    }
    for (const id in dom.spellBtns) { const sp = g.spells[id]; updCd(dom.spellBtns[id], sp.cdT, sp.cd, !!(ui.arm && ui.arm.kind === 'spell' && ui.arm.id === id), false); }

    if (dom.popup.classList.contains('on')) {
      const gold = g.gold;
      for (const b of dom.popup.querySelectorAll('[data-cost]')) { const poor = gold < +b.dataset.cost; if (b.classList.contains('poor') !== poor) b.classList.toggle('poor', poor); }
      if (dom.sellBtn && ui.sel && ui.sel.kind === 'tower' && sellArm !== ui.sel.ref) { const v = '판매 +' + g.sellValue(ui.sel.ref); if (dom.sellBtn.textContent !== v) dom.sellBtn.textContent = v; }
    }
  }
  function refreshPreview() {
    const g = game, pv = dom.preview;
    pv.innerHTML = '';
    const next = g.waves[g.waveIndex + 1];
    ui.nextPaths = next && (g.phase === 'prep' || g.phase === 'interval') ? PK.wavePaths(next) : [];
    if (g.over) return;
    if (!next) { pv.appendChild(el('div', { class: 'pv-label' }, el('b', { text: g.holdMax ? '버티는 싸움' : '마지막 웨이브' }), el('small', { text: g.holdMax ? '시간이 다 될 때까지 길목을 지키면 승리!' : '남은 적을 모두 막아내면 승리!' }))); return; }
    pv.appendChild(el('div', { class: 'pv-label' + (next.theme === 'B' || next.theme === 'H' ? ' boss' : '') }, el('b', { text: g.waveIndex < 0 ? '첫 웨이브' : '다음 웨이브 ' + next.n }), el('small', { text: THEME[next.theme] || '' })));
    const row = el('div', { class: 'pv-row' });
    for (const s of PK.waveSummary(next)) {
      const t = PK.ENEMIES[s.type];
      const b = el('button', { class: 'pv-en' + (t.boss ? ' boss' : ''), type: 'button', title: t.name + ' — 눌러서 정보 보기' }, R.icon('enemy', s.type, 34), el('span', { text: t.boss ? '적장' : '×' + s.count }));
      b.addEventListener('click', () => { A.play('ui'); PK.Meta.enemyInfo(s.type); });
      row.appendChild(b);
    }
    pv.appendChild(row);
  }

  /* ── 선택·팝업 ── */
  function select(sel, quiet) {
    ui.sel = sel; sellArm = null;
    if (sel && !quiet) A.play('ui');
    renderPopup();
    updateArmHint();
  }
  function selectHero() {
    const h = game && game.hero;
    if (!h || game.over) return;
    if (h.dead) { deny('무사가 쓰러져 있습니다'); return; }
    ui.arm = null;
    select(ui.sel && ui.sel.kind === 'hero' ? null : { kind: 'hero', ref: h });
  }
  function hidePopup() { dom.popup.classList.remove('on'); dom.popup.innerHTML = ''; dom.sellBtn = null; dom.talkLeft = null; ui.rangePreview = null; }
  function costTag(cost) { return el('span', { class: 'pp-cost' }, U.shape('coin'), String(cost)); }
  function statLine(s) {
    const r = Math.round;
    if (s.kind === 'barracks') return '군사 ' + s.count + ' · 체력 ' + s.hp + ' · 피해 ' + r(s.dmgMin) + '–' + r(s.dmgMax) + (s.armor ? ' · 방어 ' + r(s.armor * 100) + '%' : '') + (s.ranged ? ' · 활 ' + r(s.ranged.dmgMin) + '–' + r(s.ranged.dmgMax) : '');
    return '피해 ' + r(s.dmgMin) + '–' + r(s.dmgMax) + ' · ' + +s.cd.toFixed(2) + '초마다 · 사거리 ' + r(s.range);
  }
  function unlockStage(spec) { const u = PK.UNLOCKS.find((x) => x.specs && x.specs.indexOf(spec) >= 0); return u ? u.s : 0; }
  function hoverRange(b, x, y, r) {
    b.addEventListener('pointerenter', () => { ui.rangePreview = { x, y, r }; });
    b.addEventListener('pointerleave', () => { ui.rangePreview = null; });
  }
  function flashRange(x, y, r) {
    const o = { x, y, r };
    ui.rangePreview = o; rangeFlash = o;
    setTimeout(() => { if (ui.rangePreview === o) ui.rangePreview = null; }, 1100);
  }
  function renderPopup() {
    const s = ui.sel;
    if (!s || s.kind === 'hero' || !game || game.over) { hidePopup(); return; }
    const p = dom.popup;
    p.innerHTML = ''; dom.sellBtn = null; dom.talkLeft = null; ui.rangePreview = null;
    if (s.kind === 'spot') buildMenu(p, s.ref); else if (s.kind === 'castle') castleMenu(p, s.ref); else towerMenu(p, s.ref);
    p.classList.toggle('tw', s.kind !== 'spot' || !!s.ref.locked);
    p.classList.add('on');
    placePopup(s.ref.x, s.ref.y);
  }
  // 창은 전장 칸(field) 안에 놓인다. 좌표는 그 안의 캔버스(overlay) 기준이라 캔버스가 놓인 자리만큼 더한다.
  function placePopup(ax, ay) {
    const p = dom.popup, o = dom.overlay, sc = R.cssScale(), W = o.clientWidth, H = o.clientHeight;
    if (p.classList.contains('dock')) {            // 작은 화면: 칸 가장자리에 붙는다(자리와 모양은 styles.css)
      p.style.left = p.style.top = '';
      p.classList.remove('wide', 'at-top');
      p.classList.toggle('at-left', ax * sc > W / 2);                       // 가로 폰: 고른 탑의 반대쪽 구석
      if (p.scrollHeight > p.clientHeight + 1) p.classList.add('wide');     // 가로 폰: 길어서 스크롤이 생기면 넓게 편다
      // 아래에 두면 고른 탑이 가려지고 위에 두면 안 가려질 때만 위로 올린다
      const q = o.getBoundingClientRect(), x = q.left + ax * sc, y = q.top + ay * sc, m = 26;
      const covers = () => { const r = p.getBoundingClientRect(); return x > r.left - m && x < r.right + m && y > r.top - m && y < r.bottom + m; };
      if (covers()) { p.classList.add('at-top'); if (covers()) p.classList.remove('at-top'); }
      return;
    }
    const w = p.offsetWidth, h = p.offsetHeight, cx = ax * sc, cy = ay * sc, m = 4;
    const fitX = (x) => PK.clamp(x, m, Math.max(m, W - w - m)), fitY = (y) => PK.clamp(y, m, Math.max(m, H - h - m));
    let left, top;
    if (cy - 36 * sc - h >= m) { left = fitX(cx - w / 2); top = cy - 36 * sc - h; }            // 위
    else if (cy + 28 * sc + h <= H - m) { left = fitX(cx - w / 2); top = cy + 28 * sc; }        // 아래
    else if (cx + 30 * sc + w <= W - m) { left = cx + 30 * sc; top = fitY(cy - h / 2); }        // 오른쪽
    else if (cx - 30 * sc - w >= m) { left = cx - 30 * sc - w; top = fitY(cy - h / 2); }        // 왼쪽
    else { left = fitX(cx - w / 2); top = fitY(cy + 28 * sc); }
    p.style.left = Math.round(o.offsetLeft + left) + 'px'; p.style.top = Math.round(o.offsetTop + top) + 'px';
  }
  /* 호족의 성 창: 탑 창을 그대로 쓴다. 단추는 「예물 보내기」와 「무사 보내기」 둘(한편이 된 뒤에는 「모이는 곳 옮기기」 하나) */
  function talkText(c) {
    const h = game.hero, need = game.castleNeed(c), left = Math.ceil(Math.max(0, need - c.talk));
    if (!h) return '이 판에는 무사가 없습니다';
    const name = PK.HEROES[h.heroId].name;
    if (h.envoy === c) return PK.josa(name, '이/가') + ' 성으로 갔습니다. 남은 시간 ' + left + '초 (싸우는 동안에만 줄어듭니다)';
    return PK.josa(name, '이/가') + ' 성 앞에 ' + left + '초 서 있어야 합니다. 그동안 싸우지 못합니다';
  }
  function castleMenu(p, c) {
    const pips = c.side === 'neutral' ? ' · 버티는 힘 ' + '●'.repeat(Math.max(0, c.hold)) + '○'.repeat(Math.max(0, PK.CASTLE.hold - c.hold)) : '';
    p.appendChild(el('div', { class: 'pp-head' }, R.icon('castle', c.side, 36), el('div', null, el('b', { text: '호족의 성' }), el('small', { text: sideName(c.side) + pips }))));
    if (c.side === 'ally') {
      p.appendChild(el('div', { class: 'pp-stat', text: statLine(c.tower.s) }));
      p.appendChild(el('div', { class: 'pp-note', text: '성의 군사가 길을 막습니다. 건설지 둘이 열렸습니다. 한편이 된 성은 다시 빼앗기지 않습니다.' }));
      const row = el('div', { class: 'pp-row' });
      row.appendChild(el('button', { class: 'pp-act', type: 'button', onclick: () => { A.play('ui'); ui.arm = { kind: 'rally', tower: c.tower, back: c }; if (touch) ui.pointer = null; hidePopup(); updateArmHint(); } }, '모이는 곳 옮기기'));
      p.appendChild(row);
      return;
    }
    p.appendChild(el('div', { class: 'pp-note opt', text: c.side === 'enemy' ? rival() + '에게 넘어간 성입니다. 웨이브마다 적이 나옵니다. 되찾을 수 있습니다.' : '고을의 성주가 지켜보고 있습니다. ' + rival() + '의 군사가 닿기 전에 한편으로 만드세요.' }));
    const cost = game.castleCost(c);
    const gift = el('button', { class: 'pp-wide up', type: 'button', 'data-cost': cost },
      el('span', { class: 'pp-spec-txt' }, el('b', { text: '예물 보내기' }), el('small', { text: '바로 한편이 됩니다' })), costTag(cost));
    gift.addEventListener('click', () => {
      if (game.gold < cost) { deny('골드가 부족합니다'); flash(dom.chipGold, 'hurt'); return; }
      game.castleGift(c);
    });
    p.appendChild(gift);
    const h = game.hero, there = !!(h && h.envoy === c);
    dom.talkLeft = el('small', { text: talkText(c) });
    const send = el('button', { class: 'pp-wide up' + (h && !there ? '' : ' lock'), type: 'button' }, el('span', { class: 'pp-spec-txt' }, el('b', { text: there ? '무사가 가 있습니다' : '무사 보내기' }), dom.talkLeft));
    send.addEventListener('click', () => {
      if (!h) { deny(); return; }
      if (h.dead) { deny('무사가 쓰러져 있습니다'); return; }
      if (there) { deny(); return; }
      if (game.castleSend(c)) { A.play('ui'); select(null, true); }
    });
    p.appendChild(send);
  }
  function buildMenu(p, spot) {
    if (spot.locked) {
      p.appendChild(el('div', { class: 'pp-head' }, R.icon('castle', 'neutral', 36), el('div', null, el('b', { text: '잠긴 건설지' }), el('small', { text: '호족의 성에 딸린 땅' }))));
      p.appendChild(el('div', { class: 'pp-note', text: '호족의 성이 한편이 되면 여기에 탑을 지을 수 있습니다. 성을 눌러 예물이나 무사를 보내세요.' }));
      return;
    }
    p.appendChild(el('div', { class: 'pp-title', text: '탑 건설' }));
    const grid = el('div', { class: 'pp-grid' });
    for (const type of PK.BUILD_ORDER) {
      if (!game.canBuild(type)) continue;
      const T = PK.TOWERS[type], cost = game.cost(type, 0), st = game.tstat(type, 0, null);
      const b = el('button', { class: 'pp-btn', type: 'button', 'data-cost': cost }, R.icon('tower', type, 40), el('b', { text: T.name }), el('small', { text: TRAIT[type] }), costTag(cost));
      hoverRange(b, spot.x, spot.y, st.range);
      b.addEventListener('click', () => {
        if (game.gold < cost) { deny('골드가 부족합니다'); flash(dom.chipGold, 'hurt'); return; }
        if (game.build(spot, type)) { select(null, true); flashRange(spot.x, spot.y, st.range); }
      });
      grid.appendChild(b);
    }
    p.appendChild(grid);
  }
  function towerMenu(p, t) {
    const info = game.upgradeInfo(t);
    p.appendChild(el('div', { class: 'pp-head' }, R.icon('tower', t.spec || t.type, 36),
      el('div', null, el('b', { text: t.name }), el('small', { text: t.spec ? '특화 완료' : t.tier + 1 + '단계' }))));
    p.appendChild(el('div', { class: 'pp-stat', text: statLine(t.s) }));
    if (!info) p.appendChild(el('div', { class: 'pp-note', text: '더 강화할 수 없는 최고 단계입니다.' }));
    else if (info.kind === 'locked') p.appendChild(el('div', { class: 'pp-note', text: '이 판에서는 ' + game.caps.towers[t.type] + '단계까지 강화할 수 있습니다.' }));
    else if (info.kind === 'tier') {
      const ns = game.tstat(t.type, t.tier + 1, null);
      const b = el('button', { class: 'pp-wide up', type: 'button', 'data-cost': info.cost },
        el('span', { class: 'pp-spec-txt' }, el('b', { text: '강화 → ' + (t.tier + 2) + '단계' }), el('small', { text: statLine(ns) })), costTag(info.cost));
      hoverRange(b, t.x, t.y, ns.range);
      b.addEventListener('click', () => {
        if (game.gold < info.cost) { deny('골드가 부족합니다'); flash(dom.chipGold, 'hurt'); return; }
        if (game.upgrade(t)) renderPopup();
      });
      p.appendChild(b);
    } else {
      p.appendChild(el('div', { class: 'pp-title', text: '특화 선택 (둘 중 하나)' }));
      for (const o of info.options) {
        const S = PK.SPECS[o.id];
        const b = el('button', { class: 'pp-wide spec' + (o.open ? '' : ' lock'), type: 'button', 'data-cost': o.open ? o.cost : null },
          R.icon('tower', o.id, 36),
          el('span', { class: 'pp-spec-txt' }, el('b', { text: S.name }), el('small', { text: o.open ? S.desc : PK.stageLabel(unlockStage(o.id)) + '부터 쓸 수 있습니다' })),
          o.open ? costTag(o.cost) : null);
        if (o.open) {
          hoverRange(b, t.x, t.y, game.tstat(t.type, 0, o.id).range);
          b.addEventListener('click', () => {
            if (game.gold < o.cost) { deny('골드가 부족합니다'); flash(dom.chipGold, 'hurt'); return; }
            if (game.specialize(t, o.id)) renderPopup();
          });
        } else b.addEventListener('click', () => deny());
        p.appendChild(b);
      }
    }
    const row = el('div', { class: 'pp-row' });
    if (t.kind === 'barracks') {
      row.appendChild(el('button', { class: 'pp-act', type: 'button', onclick: () => { A.play('ui'); ui.arm = { kind: 'rally', tower: t }; if (touch) ui.pointer = null; hidePopup(); updateArmHint(); } }, '모이는 곳 옮기기'));
    }
    const sell = el('button', { class: 'pp-act sell', type: 'button' }, '판매 +' + game.sellValue(t));
    sell.addEventListener('click', () => {
      if (game.phase !== 'prep' && sellArm !== t) {
        sellArm = t; sell.textContent = '한 번 더 누르면 판매'; sell.classList.add('confirm'); A.play('ui');
        setTimeout(() => { if (sellArm === t) { sellArm = null; sell.classList.remove('confirm'); } }, 2500);
        return;
      }
      if (game.sell(t)) select(null, true);
    });
    dom.sellBtn = sell;
    row.appendChild(sell);
    p.appendChild(row);
  }
  function updateArmHint() {
    let txt = '';
    const a = ui.arm;
    if (!game || game.over) txt = '';
    else if (a) {
      if (a.kind === 'spell') txt = PK.SPELLS[a.id].name + ' — ' + (a.id === 'meteor' ? '쏟아부을 곳을 누르세요' : '군사를 부를 길 위를 누르세요');
      else if (a.kind === 'skill') txt = game.hero.skills[a.idx].def.name + ' — 쓸 곳을 누르세요';
      else txt = '모이는 곳 — 군사가 설 길 위를 누르세요 (사거리 안)';
    } else if (ui.sel && ui.sel.kind === 'hero') txt = PK.HEROES[game.hero.heroId].name + ' 고름 — 갈 곳을 누르세요';
    dom.armhint.innerHTML = '';
    if (txt) dom.armhint.append(el('span', { text: txt }), el('button', { class: 'mini', type: 'button', onclick: () => { A.play('ui'); cancel(); } }, '취소'));
    dom.armhint.classList.toggle('on', !!txt);
  }
  function cancel() {
    if (ui.arm) { const rally = ui.arm.kind === 'rally'; ui.arm = null; if (rally) renderPopup(); }
    else if (ui.sel) { select(null); return; }
    updateArmHint();
  }

  /* ── 명령 ── */
  function armSpell(id) {
    if (!game || game.over) return;
    const sp = game.spells[id];
    if (!sp || !sp.enabled) return;
    if (sp.cdT > 0) { deny(); return; }
    if (ui.arm && ui.arm.kind === 'spell' && ui.arm.id === id) { cancel(); return; }
    A.play('ui');
    ui.sel = null; hidePopup();
    ui.arm = { kind: 'spell', id };
    if (touch) ui.pointer = null;
    closeTip(id);
    updateArmHint();
  }
  function useSkill(i) {
    const h = game && game.hero;
    if (!h || game.over) return;
    const s = h.skills[i];
    if (!s) return;
    if (h.dead) { deny('무사가 쓰러져 있습니다'); return; }
    if (!s.unlocked) { deny('무사 레벨 ' + s.def.lvl + '에 열리는 기술입니다'); return; }
    if (h.envoy) { deny('성에 가 있는 동안에는 기술을 쓸 수 없습니다'); return; }
    if (s.cdT > 0) { deny(); return; }
    if (s.def.kind === 'turn' && !game.turnable(s.def).length) { deny('곁에 힘이 빠진 적이 없습니다'); return; }
    if (s.def.kind === 'aoe' && !s.def.self) {
      if (ui.arm && ui.arm.kind === 'skill' && ui.arm.idx === i) { cancel(); return; }
      A.play('ui');
      ui.sel = null; hidePopup();
      ui.arm = { kind: 'skill', idx: i };
      if (touch) ui.pointer = null;
      updateArmHint();
    } else game.heroSkill(i, h.x, h.y);
  }
  function callWave() {
    if (!game || game.over) return;
    if (!game.callWave()) deny();
  }
  function setPaused(v) {
    paused = v;
    dom.btnPause.textContent = paused ? '▶' : '❚❚';
    dom.btnPause.classList.toggle('on', paused);
    dom.paused.classList.toggle('on', paused);
  }
  function toggleSpeed() {
    speed = speed === 1 ? 2 : 1;
    Save.data.speed = speed; Save.save();
    dom.btnSpeed.textContent = speed + '×'; dom.btnSpeed.classList.toggle('fast', speed > 1);
    A.play('ui');
  }
  // 앱의 뒤로 가기: Esc 와 같다 — 고르던 것이 있으면 취소하고, 없으면 일시정지 창을 띄운다
  function back() { if (!game || U.modalOpen()) return; if (ui.arm || ui.sel) cancel(); else openMenu(); }
  function openMenu() {
    if (!game || ended) return;
    A.play('ui');
    const body = el('div', { class: 'menu-list' });
    const m = U.modal({ title: '일시정지', cls: 'small', body });
    const soundBtn = U.btn('', 'ghost wide', () => { PK.setMuted(!A.isMuted()); soundBtn.textContent = '소리: ' + (A.isMuted() ? '꺼짐' : '켜짐'); });
    soundBtn.textContent = '소리: ' + (A.isMuted() ? '꺼짐' : '켜짐');
    body.append(
      el('p', { class: 'lead', text: PK.stageTitle(stage) + ' · ' + PK.DIFFS[cfg.diff].name }),
      U.btn('계속하기', 'primary wide', () => U.closeModal(m)),
      U.btn('처음부터 다시', 'ghost wide', () => U.confirm('다시 시작', '이 판을 처음부터 다시 시작할까요?', '다시 시작', () => start(stage.id, cfg.heroId))),
      U.btn('도감 보기', 'ghost wide', () => PK.Meta.openCodex()),
      soundBtn,
      U.btn('지도로 나가기', 'ghost wide', () => U.confirm('나가기', '전투를 그만두고 지도로 돌아갈까요? 진행 중인 전투는 사라집니다.', '나가기', () => { quit(); PK.Meta.showMap(stage.id); })));
  }

  /* ── 입력 ── */
  function onTap(p) {
    if (!game || game.over) return;
    // 작은 화면에서는 손가락에 맞춰 넉넉하게 잡되, 무사를 고른 동안에는 움직이라는 명령이 먼저다
    const sc = R.cssScale() || 1, heroSel = !!(ui.sel && ui.sel.kind === 'hero');
    const tol = heroSel ? 24 : PK.clamp((touch ? 30 : 20) / sc, 22, 46);
    const a = ui.arm;
    if (a) {
      if (a.kind === 'spell') { if (game.castSpell(a.id, p.x, p.y)) { ui.arm = null; updateArmHint(); } else deny(); }
      else if (a.kind === 'skill') { if (game.heroSkill(a.idx, p.x, p.y)) { ui.arm = null; updateArmHint(); } else deny(); }
      else if (a.kind === 'rally') {
        if (game.setRally(a.tower, p.x, p.y)) { ui.arm = null; A.play('ui'); renderPopup(); updateArmHint(); }
        else deny('군사가 갈 수 없는 곳입니다');
      }
      return;
    }
    const h = game.hero;
    if (h && !h.dead && PK.dist(p.x, p.y, h.x, h.y) <= Math.max(h.r + 8, tol * 0.75)) { selectHero(); return; }
    // 호족의 성
    for (const c of game.castles) {
      if (PK.dist(p.x, p.y, c.x, c.y - 6) > Math.max(30, tol)) continue;
      if (ui.sel && ui.sel.ref === c) select(null); else select({ kind: 'castle', ref: c });
      return;
    }
    let best = null, bd = tol;
    for (const s of game.spots) { const d = PK.dist(p.x, p.y, s.x, s.y - (s.tower ? 6 : 0)); if (d < bd) { bd = d; best = s; } }
    if (best) {
      const sel = best.tower ? { kind: 'tower', ref: best.tower } : { kind: 'spot', ref: best };
      if (ui.sel && ui.sel.ref === sel.ref) select(null); else select(sel);
      return;
    }
    // 성·건설지·탑이 먼저다: 무사의 머리가 그 앞을 가려도 성과 탑을 고를 수 있어야 한다
    if (h && !h.dead && !heroSel && R.onHero(h, p.x, p.y)) { selectHero(); return; }
    if (heroSel) { game.heroMove(p.x, p.y); return; }
    if (ui.sel) select(null);
  }
  function layout() {
    const f = dom.field, fw = f.clientWidth, fh = f.clientHeight;
    if (!fw || !fh) return;
    const w = Math.max(160, Math.floor(Math.min(fw, (fh * PK.W) / PK.H))), h = Math.floor((w * PK.H) / PK.W);
    R.resize(w, h);
    dom.overlay.style.width = w + 'px'; dom.overlay.style.height = h + 'px';
    dom.overlay.classList.toggle('small', w < 620);
    dom.popup.classList.toggle('dock', w < 620);
    if (game && ui.sel && dom.popup.classList.contains('on')) placePopup(ui.sel.ref.x, ui.sel.ref.y);
  }

  function init() {
    const ids = { name: 'hud-name', lives: 'hud-lives', gold: 'hud-gold', wave: 'hud-wave', chipLife: 'chip-life', chipGold: 'chip-gold', btnWave: 'btn-wave', btnSpeed: 'btn-speed',
      btnPause: 'btn-pause', btnMenu: 'btn-menu', field: 'field', cv: 'cv', overlay: 'overlay', banner: 'banner', tip: 'tip', toasts: 'toasts', armhint: 'armhint', paused: 'paused',
      popup: 'popup', heroCard: 'hero-card', spells: 'spells', preview: 'preview' };
    for (const k in ids) dom[k] = document.getElementById(ids[k]);
    R.init(dom.cv);
    dom.btnWave.addEventListener('click', callWave);
    dom.btnSpeed.addEventListener('click', toggleSpeed);
    dom.btnPause.addEventListener('click', () => { A.play('ui'); setPaused(!paused); if (!Save.data.tips.pause && paused) { Save.data.tips.pause = 1; Save.save(); } });
    dom.btnMenu.addEventListener('click', openMenu);
    dom.cv.addEventListener('pointerdown', (e) => {
      if (e.button === 2) { cancel(); return; }
      touch = e.pointerType === 'touch';
      const p = R.toLogical(e);
      ui.pointer = p;
      onTap(p);
    });
    dom.cv.addEventListener('pointermove', (e) => { if (e.pointerType !== 'touch') ui.pointer = R.toLogical(e); });
    dom.cv.addEventListener('pointerleave', (e) => { if (e.pointerType !== 'touch') ui.pointer = null; });
    dom.cv.addEventListener('contextmenu', (e) => e.preventDefault());
    // 버튼에 초점이 남아 있으면 Space(웨이브 호출)가 그 버튼까지 누르게 되므로 바로 풀어 준다
    document.getElementById('scr-stage').addEventListener('click', () => { const a = document.activeElement; if (a && a.tagName === 'BUTTON') a.blur(); });
    window.addEventListener('resize', layout);
    if (window.ResizeObserver) new ResizeObserver(layout).observe(dom.field);
    window.addEventListener('keydown', (e) => {
      if (U.screen !== 'stage' || !game || U.modalOpen() || e.repeat) return;
      switch (e.code) {
        case 'Escape': back(); break;
        case 'Space': e.preventDefault(); callWave(); break;
        case 'KeyP': setPaused(!paused); break;
        case 'KeyF': toggleSpeed(); break;
        case 'KeyH': selectHero(); break;
        case 'KeyQ': useSkill(0); break;
        case 'KeyW': useSkill(1); break;
        case 'Digit1': case 'Numpad1': armSpell('meteor'); break;
        case 'Digit2': case 'Numpad2': armSpell('reinf'); break;
      }
    });
  }

  PK.Stage = { init, start, quit, layout, glyph, advance, back, active: () => !!game && !!raf, game: () => game, ui, setSpeed: (v) => { speed = v; } };
})();
