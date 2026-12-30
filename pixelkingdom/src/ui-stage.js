/*
 * ui-stage.js — 전투 화면: 게임 루프, 입력, HUD, 팝업, 엔진 이벤트 → 효과·소리.
 *   엔진(engine.js)에는 명령만 내리고, 결과는 game.events 로 받아 그린다.
 */
(function () {
  const PK = (window.PK = window.PK || {});
  const U = PK.UI, el = U.el, $ = U.$, R = PK.Render, A = PK.audio, Save = PK.Save;

  const TRAIT = { arrow: '빠른 연사 · 공중 공격', barracks: '병사 셋이 길을 막는다', mage: '갑옷 무시 · 공중 공격', bomb: '범위 공격 · 지상만' };
  const THEME = { m: '일반 공격', r: '돌격 — 빠른 적', t: '중장 — 튼튼한 적', a: '공중 습격', s: '떼 — 숫자가 많다', F: '총공격', B: '적장 등장!' };
  const SKILL_KEYS = ['Q', 'W'];
  const TIPS = {
    build: '＋ 표시가 있는 빈 터를 눌러 탑을 지어 보세요. 처음에는 궁수탑을 추천합니다.',
    start: '좋아요! 준비가 끝나면 위쪽의 「전투 시작」을 누르세요. 시작 전에는 탑을 팔아도 골드를 전부 돌려받습니다.',
    gold: '적을 쓰러뜨리면 골드를 얻습니다. 골드가 모이면 탑을 더 짓거나, 지은 탑을 눌러 강화하세요.',
    early: '다음 웨이브를 미리 부르면 남은 시간만큼 보너스 골드를 받습니다. 여유가 있을 때만 누르세요.',
    reinf: '아래의 「증원군」을 누른 뒤 길 위를 누르면 임시 병사가 나타나 적을 막아 줍니다.',
    swap: '영웅이 둘 이상이면 함께 출전합니다. 전장에는 한 명만 서고, 아래의 작은 얼굴을 누르면 교대합니다. 밖에서 쉬는 영웅은 천천히 회복합니다.',
    hero: '영웅이 합류했습니다! 스스로 적을 찾아 싸웁니다. 영웅을 누른 뒤 원하는 곳을 누르면 그 자리를 지킵니다. 기술은 아래 버튼으로 씁니다.',
    stance: '이제 영웅이 스스로 적을 찾아 돌격합니다. 「돌격 중」 버튼을 누르거나 영웅에게 자리를 정해 주면 그 자리를 지킵니다.',
    lead: '전장에 선 영웅은 아군에게 저마다 다른 지휘 효과를 줍니다. 누가 무엇을 주는지는 영웅 창에서 볼 수 있습니다. 상황에 맞는 영웅으로 교대해 보세요.',
    captain: '적의 선봉장이 나섰습니다! 「일기토」에서 이기면 그 자리에서 쓰러지고, 남은 적군도 잠시 넋을 잃습니다.',
    back: '고국으로 돌아간 옛 동료입니다. 놓치면 생명을 3 잃습니다. 「일기토」에서 이기면 그 자리에서 물러나고, 싸움이 끝나면 돌아옵니다.',
    muster: '출전하지 않은 무사들이 모두 달려왔습니다! 길을 따라 서서 제 무기로 싸웁니다. 쓰러지면 이 싸움에는 돌아오지 않습니다.',
    duel: '적장이 나타났습니다! 「일기토」를 누르면 영웅이 적장에게 일대일로 겨루기를 청합니다. 이기면 적장의 체력이 크게 깎입니다.',
    meteor: '「불벼락」 주문이 열렸습니다. 적이 뭉친 곳에 떨어뜨리세요. 한 번 쓰면 다시 쓰기까지 시간이 걸립니다.',
    pause: '일시정지(❚❚) 중에도 탑을 짓고 강화할 수 있습니다. 급할 때는 멈추고 생각하세요.',
    spec: '3단계 탑은 이제 「특화」할 수 있습니다. 탑을 눌러 두 갈래 중 하나를 고르세요.',
  };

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
      case 'breach': for (const [x, y, w, h] of [[2, 9, 8, 14], [16, 9, 8, 14], [2, 4, 3, 5], [7, 4, 3, 5], [16, 4, 3, 5], [21, 4, 3, 5]]) c.fillRect(x, y, w, h); c.lineWidth = 2.2; c.beginPath(); c.moveTo(14.5, 1.5); c.lineTo(11.5, 8); c.lineTo(14.8, 13); c.lineTo(11.5, 18); c.lineTo(14, 24); c.stroke(); break;
      case 'conquer': line(13, 22, 13, 5); c.beginPath(); c.moveTo(9.8, 7); c.lineTo(13, 1); c.lineTo(16.2, 7); c.closePath(); c.fill(); line(8.5, 17, 17.5, 17); c.lineWidth = 2; for (const y of [6, 11]) { c.beginPath(); c.moveTo(2, y + 4.5); c.lineTo(5, y); c.lineTo(8, y + 4.5); c.stroke(); c.beginPath(); c.moveTo(18, y + 4.5); c.lineTo(21, y); c.lineTo(24, y + 4.5); c.stroke(); } break;
      case 'heart': c.beginPath(); c.moveTo(13, 23); c.bezierCurveTo(-3, 12, 4, 1, 13, 8); c.bezierCurveTo(22, 1, 29, 12, 13, 23); c.closePath(); c.fill(); break;
      case 'horse': c.lineWidth = 4.6; c.beginPath(); c.moveTo(7, 22); c.bezierCurveTo(0, 6, 7, 3.5, 13, 3.5); c.bezierCurveTo(19, 3.5, 26, 6, 19, 22); c.stroke(); c.fillStyle = '#141a24'; for (const [x, y] of [[4.8, 14], [6, 8], [13, 3.8], [20, 8], [21.2, 14]]) { c.beginPath(); c.arc(x, y, 1.2, 0, TAU); c.fill(); } break;
      case 'coin': c.beginPath(); c.arc(13, 13, 10.5, 0, TAU); c.fill(); c.fillStyle = '#141a24'; c.fillRect(9.2, 9.2, 7.6, 7.6); break;
      case 'leap': c.lineWidth = 2.6; c.beginPath(); c.moveTo(3, 20); c.quadraticCurveTo(8, -1, 18, 11); c.stroke(); c.beginPath(); c.moveTo(12, 13.5); c.lineTo(22.5, 7); c.lineTo(21.5, 19); c.closePath(); c.fill(); c.lineWidth = 2; line(12, 23, 24, 23); break;
      case 'land': c.lineWidth = 2; c.setLineDash([3.5, 3]); c.beginPath(); c.ellipse(13, 18.5, 11, 5, 0, 0, TAU); c.stroke(); c.setLineDash([]); line(13, 18, 13, 3); c.beginPath(); c.moveTo(13, 3); c.lineTo(22, 6.5); c.lineTo(13, 10); c.closePath(); c.fill(); break;
      case 'stele': c.fillRect(7.5, 5, 11, 15); c.fillRect(6, 2.5, 14, 4); c.fillRect(4, 20, 18, 3.6); c.fillStyle = '#141a24'; for (const y of [9, 12.5, 16]) { c.fillRect(10, y, 2.2, 2); c.fillRect(14, y, 2.2, 2); } break;
      case 'dragon': c.lineWidth = 3.4; c.beginPath(); c.moveTo(3, 21); c.bezierCurveTo(12, 25, 4, 9, 13, 12); c.bezierCurveTo(20, 14.5, 12, 3, 20, 5.5); c.stroke(); c.beginPath(); c.moveTo(16.5, 2); c.lineTo(24.5, 6.5); c.lineTo(17.5, 10.5); c.closePath(); c.fill(); c.lineWidth = 1.6; line(17.5, 3, 14.5, 1); break;
      case 'fleet': c.beginPath(); c.moveTo(2.5, 16.5); c.lineTo(23.5, 16.5); c.lineTo(19.5, 22.5); c.lineTo(6.5, 22.5); c.closePath(); c.fill(); c.lineWidth = 2; line(12, 16, 12, 2.5); c.beginPath(); c.moveTo(13.5, 3.5); c.quadraticCurveTo(22, 8, 13.5, 14); c.closePath(); c.fill(); break;
      case 'wind': c.lineWidth = 2.4; for (const [y, w, r] of [[8, 13, 3.4], [13.5, 17, 3.6], [19, 10, 2.8]]) { c.beginPath(); c.moveTo(2.5, y); c.lineTo(w, y); c.arc(w, y - r, r, Math.PI / 2, -Math.PI * 0.8, true); c.stroke(); } break;
      case 'squad': for (const [x, y] of [[13, 4.5], [6, 9], [20, 9]]) { c.beginPath(); c.arc(x, y, 3, 0, TAU); c.fill(); c.fillRect(x - 3.6, y + 4, 7.2, 9); } break;
      case 'rally': c.beginPath(); c.arc(9, 9, 3.6, 0, TAU); c.fill(); c.fillRect(4.6, 14, 8.8, 9); c.lineWidth = 2.8; line(19, 21.5, 19, 7); line(15, 11, 19, 6); line(23, 11, 19, 6); break;
      case 'seven': c.lineWidth = 2.4; line(13, 24, 13, 2); for (const [y, s] of [[17.5, -1], [14, 1], [10.5, -1]]) { line(13, y, 13 + s * 6, y - 2); line(13 + s * 6, y - 2, 13 + s * 6, y - 6.5); line(13, y - 2, 13 - s * 5, y - 4); } break;
      case 'rain': c.lineWidth = 2; for (const [x, y] of [[7, 3], [14, 1.5], [21, 4], [5, 13], [12, 12], [19, 14]]) { line(x, y, x - 2, y + 8); c.beginPath(); c.moveTo(x - 4.4, y + 6.4); c.lineTo(x + 0.2, y + 7.4); c.lineTo(x - 2.8, y + 11); c.closePath(); c.fill(); } break;
      case 'throw': c.lineWidth = 2.4; c.beginPath(); c.arc(12, 19, 9.5, -Math.PI * 0.98, -Math.PI * 0.22); c.stroke(); c.beginPath(); c.arc(20, 9, 4.6, 0, TAU); c.fill(); c.beginPath(); c.moveTo(-0.5, 15.5); c.lineTo(6, 15.5); c.lineTo(2.5, 22); c.closePath(); c.fill(); break;
      case 'banner': line(6, 24, 6, 2); c.beginPath(); c.moveTo(7, 3); c.lineTo(23.5, 3); c.lineTo(19, 9); c.lineTo(23.5, 15); c.lineTo(7, 15); c.closePath(); c.fill(); break;
      case 'rock': c.beginPath(); c.moveTo(7, 12); c.lineTo(12, 4.5); c.lineTo(20, 6); c.lineTo(23, 13.5); c.lineTo(18, 20); c.lineTo(9.5, 18.5); c.closePath(); c.fill(); c.lineWidth = 2; line(2, 4, 6, 8); line(2, 11, 4.5, 13); line(8, 24, 19, 24); break;
      case 'time': c.beginPath(); c.moveTo(5, 3); c.lineTo(21, 3); c.lineTo(14.5, 13); c.lineTo(21, 23); c.lineTo(5, 23); c.lineTo(11.5, 13); c.closePath(); c.stroke(); c.beginPath(); c.moveTo(8, 22); c.lineTo(18, 22); c.lineTo(13, 15.5); c.closePath(); c.fill(); break;
      case 'multi': c.lineWidth = 2.2; for (const s of [-1, 0, 1]) { const x = 22 - Math.abs(s) * 2, y = 13 + s * 8; line(3, 13, x - 3, y); const a = Math.atan2(y - 13, x - 3); c.beginPath(); c.moveTo(x + Math.cos(a) * 2, y + Math.sin(a) * 2); c.lineTo(x - Math.cos(a - 0.5) * 6, y - Math.sin(a - 0.5) * 6); c.lineTo(x - Math.cos(a + 0.5) * 6, y - Math.sin(a + 0.5) * 6); c.closePath(); c.fill(); } break;
      default: c.beginPath(); c.arc(13, 13, 8, 0, TAU); c.fill();
    }
    return cv;
  }

  /* ── 시작·종료 ── */
  function start(sid) {
    halt();
    stage = PK.stageById(sid);
    const caps = PK.stageCaps(sid), d = Save.data;
    const party = caps.hero ? Save.partyFor(sid).map((id) => ({ id, level: Save.heroLevel(id) })) : null;
    // 총출동하는 싸움: 출전하지 않은 무사가 마지막 웨이브에 모두 달려온다
    const allies = party && PK.MUSTER[sid] ? PK.HERO_ORDER.filter((id) => Save.heroUnlocked(id) && !party.some((p) => p.id === id)).map((id) => ({ id, level: Save.heroLevel(id) })) : [];
    cfg = { sid, diff: d.diff, party: party ? party.map((p) => p.id) : [] };
    game = new PK.Game(stage, { mods: Save.mods(), diff: d.diff, party, allies, seed: 1 + Math.floor(Math.random() * 99999) });
    ui.sel = null; ui.hintSpot = -1; ui.rangePreview = null; ui.arm = null; ui.pointer = null; ui.nextPaths = [];
    paused = false; ended = false; endTimer = 0; sellArm = null;
    speed = d.speed === 2 ? 2 : 1;
    cache = {};
    R.setStage(stage); R.clearFx();
    PK.DuelUI.reset(); U.closeAll(); U.show('stage');
    dom.duelbox.innerHTML = ''; dom.bar.classList.remove('duel');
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
    PK.Meta.showResult({ sid: stage.id, won: g.won, lives: g.lives, livesMax: g.livesMax, time: g.time, kills: g.stats.kills, bonus: g.stats.bonus,
      leaked: g.stats.leaked, wave: g.waveIndex + 1, waves: g.waves.length, party: cfg.party, diff: cfg.diff, duels: g.duelsWon || [] });
  }

  /* ── 엔진 이벤트 → 효과·소리 ── */
  function handleEvents() {
    const evs = game.events;
    if (!evs.length) return;
    for (let i = 0; i < evs.length; i++) onEvent(evs[i]);
    evs.length = 0;
  }
  const SHAKE_SKILLS = ['smash', 'cleave', 'roar', 'fireball', 'flood', 'charge', 'horse', 'breach', 'lion', 'leap', 'land', 'throw', 'rock', 'shot']; // 화면이 흔들리는 기술
  function onEvent(e) {
    switch (e.t) {
      case 'build': R.ring(e.x, e.y, 30, '#ffffff', 0.35, 3); R.burst(e.x, e.y + 6, '#b9a58a', { n: 10, speed: 70, life: 0.45 }); A.play('build'); tutorialOn('build'); break;
      case 'upgrade': R.ring(e.x, e.y, 38, '#ffd23f', 0.45, 3); R.burst(e.x, e.y - 8, '#ffd23f', { n: e.spec ? 24 : 12, speed: 95, life: 0.6, g: 120 }); A.play(e.spec ? 'spec' : 'upgrade'); break;
      case 'sell': R.burst(e.x, e.y, '#f4c430', { n: 12, speed: 80, life: 0.5, g: 160 }); A.play('sell'); break;
      case 'rally': R.ring(e.x, e.y, 18, e.hero ? '#ffffff' : '#6bd38a', 0.35, 2); break;
      case 'skill':
        R.ring(e.x, e.y, e.r, e.color, 0.5, 4, 0.35); R.burst(e.x, e.y, e.color, { n: 20, speed: 150, life: 0.5 });
        R.stamp(glyph(e.id, '#ffffff', 72), e.x, e.y, PK.clamp(e.r * 0.95, 50, 84), 0.9);
        R.float(PK.clamp(e.hx, 60, PK.W - 60), Math.max(24, e.hy - 82), e.name, '#ffe9a8', 14, 1.2);
        A.play(e.id); if (SHAKE_SKILLS.indexOf(e.id) >= 0) R.shake(5);
        break;
      case 'rush': // 내달린 자취
        R.beam([{ x: e.x1, y: e.y1 }, { x: e.x2, y: e.y2 }], e.color, 0.4, e.w); R.beam([{ x: e.x1, y: e.y1 }, { x: e.x2, y: e.y2 }], '#ffffff', 0.28, 2.5);
        for (let i = 0; i <= 4; i++) R.burst(PK.lerp(e.x1, e.x2, i / 4), PK.lerp(e.y1, e.y2, i / 4) + 8, '#d9c7a4', { n: 4, speed: 60, life: 0.45 });
        break;
      case 'strike':
        if (e.look === 'slash') { const a0 = e.n * 2.4, cut = []; for (let k = -3; k <= 3; k++) cut.push({ x: e.x + Math.cos(a0 + k * 0.28) * e.r * 0.8, y: e.y + Math.sin(a0 + k * 0.28) * e.r * 0.8 }); R.beam(cut, e.color, 0.26, 6); R.beam(cut, '#ffffff', 0.18, 2); A.play('slash'); }
        else if (e.look === 'dragon') { R.beam([{ x: e.px, y: e.py }, { x: e.x, y: e.y }], e.color, 0.75, 30); R.beam([{ x: e.px, y: e.py }, { x: e.x, y: e.y }], '#dff1ff', 0.55, 10); R.burst(e.x, e.y, '#bfe3ff', { n: 12, speed: 130, life: 0.6, g: 160 }); R.shake(2); }
        else { R.beam([{ x: e.x + 40, y: e.y - 260 }, { x: e.x, y: e.y }], '#fff3d0', 0.16, 4); R.ring(e.x, e.y, e.r, e.color, 0.4, 4, true); R.burst(e.x, e.y, '#ffd9a0', { n: 12, speed: 140, life: 0.45 }); R.shake(3); A.play('strike'); }
        break;
      case 'rain': R.burst(e.x + (Math.random() - 0.5) * e.r, e.y + (Math.random() - 0.5) * e.r, '#eef6e6', { n: 5, speed: 50, life: 0.3, size: 2 }); A.play('rain'); break;
      case 'gale': for (let i = 0; i < 9; i++) { const y = 40 + i * 64 + Math.random() * 30, x = Math.random() * 240; R.beam([{ x: PK.W - x, y }, { x: PK.W * 0.5 - x, y: y - 14 }, { x: -20, y: y + 8 }], 'rgba(200,245,248,.8)', 0.7 + Math.random() * 0.5, 2.5); } break;
      case 'spread': R.ring(e.x, e.y, e.r, '#ff8a2a', 0.4, 3, true); R.burst(e.x, e.y, '#ff9a3c', { n: 8, speed: 110, life: 0.45 }); break;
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
      case 'summon': R.ring(e.x, e.y, e.r, '#b36bff', 0.45, 3); R.burst(e.x, e.y, '#b36bff', { n: 10, speed: 80, life: 0.45 }); A.play('summon'); break;
      case 'silence': R.ring(e.x, e.y, e.r, '#e05a4a', 0.7, 4); R.ring(e.x, e.y, e.r * 0.6, '#7a2a3a', 0.7, 8); A.play('silence'); banner('주변 탑이 잠시 멈춘다!', 'warn', 1.4); break;
      case 'enrage': R.ring(e.x, e.y, 90, '#ff4a3a', 0.8, 6); R.shake(8); A.play('enrage'); banner('적장이 마지막 돌격에 나섰다!', 'boss', 2.2); break;
      case 'cleave': R.ring(e.x, e.y, e.r, '#ffffff', 0.25, 3); break;
      case 'stance': R.ring(e.x, e.y, 30, e.v === 'charge' ? '#ff8a6b' : '#7fb2ff', 0.45, 3); R.float(e.x, e.y - 40, e.v === 'charge' ? '돌격!' : '이곳을 지킨다', '#ffffff', 13, 0.9); A.play(e.v === 'charge' ? 'charge' : 'guard'); break;
      case 'bossIn': bossIn(e.type, e.captain); break;
      case 'duel':
        if (e.cut) { R.ring(e.x, e.y, 80, e.color, 0.8, 7, true); R.burst(e.x, e.y, '#ffffff', { n: 26, speed: 200, life: 0.8, size: 4 }); R.float(e.x, e.y - e.r - 16, '-' + e.cut, '#ffe14d', 20, 1.4); R.shake(9); A.play('smash'); }
        banner(e.won ? '일기토 승리!' : '일기토에서 밀렸다…', e.won ? 'win' : 'warn', 2.2, !e.won ? '' : e.back ? e.name + PK.josa(e.name, '이', '가') + ' 무기를 거두고 물러났다' : e.captain ? e.name + PK.josa(e.name, '이', '가') + ' 쓰러지자 적군이 넋을 잃었다' : e.name + '의 기세가 꺾였다');
        break;
      case 'beam':
        R.beam([{ x: e.x1, y: e.y1 }, { x: e.x2, y: e.y2 }], e.crit ? '#fff3a0' : '#e9f2ff', 0.16, e.crit ? 4 : 2);
        R.burst(e.x2, e.y2, '#ffffff', { n: 4, speed: 60, life: 0.25, size: 2 });
        break;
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
        R.burst(e.x, e.y, e.color, { n: e.boss ? 44 : 8, speed: e.boss ? 230 : 90, life: e.boss ? 1.1 : 0.45, size: e.boss ? 5 : 3 });
        if (e.bounty) R.float(e.x, e.y - e.r - 4, '+' + e.bounty, '#ffd23f', e.boss ? 18 : 11, 0.8);
        if (e.back) { R.ring(e.x, e.y, 70, '#ffd98a', 0.7, 6); R.shake(5); A.play('spec'); banner(e.name + ' 물러남', 'win', 2.2, '싸움이 끝나면 돌아온다'); }
        else if (e.boss) { R.ring(e.x, e.y, 120, '#ffffff', 0.9, 6); R.ring(e.x, e.y, 70, e.color, 0.7, 8, true); R.shake(12); A.play('bossDeath'); banner(PK.ENEMIES[e.type].name + ' 격파!', 'win', 2.4); }
        else if (e.captain) { R.ring(e.x, e.y, 70, '#ffd98a', 0.7, 6); R.burst(e.x, e.y, '#ffd98a', { n: 20, speed: 170, life: 0.8, size: 4 }); R.shake(6); A.play('bossDeath'); banner(e.name + ' 격파!', 'win', 2); }
        else A.play('death');
        break;
      case 'explode': R.ring(e.x, e.y, e.r, '#ff7043', 0.4, 3, true); R.burst(e.x, e.y, '#ff9a3c', { n: 12, speed: 130, life: 0.4 }); A.play('boom'); break;
      case 'uhit': if (e.hero || Math.random() < 0.5) R.burst(e.x, e.y - 4, '#e05a4a', { n: e.hero ? 4 : 2, speed: e.hero ? 60 : 40, life: 0.25, size: 2 }); A.play('uhit'); break;
      case 'udead':
        R.burst(e.x, e.y, e.color, { n: 10, speed: 80, life: 0.5 }); A.play('udead');
        if (e.hero) banner(PK.HEROES[game.hero.heroId].name + josa(PK.HEROES[game.hero.heroId].name, '이', '가') + ' 쓰러졌다', 'warn', 2, game.party.some((u) => !u.dead) ? '다음 영웅이 곧 들어온다' : PK.HERO_RESPAWN + '초 뒤 부활');
        break;
      case 'swap':
        R.ring(e.x, e.y, 46, e.color, 0.5, 4, true); R.burst(e.x, e.y - 6, e.color, { n: 18, speed: 130, life: 0.5 });
        R.float(e.x, e.y - 46, PK.HEROES[e.to].name + ' 등장!', '#ffffff', 14, 1.1); A.play('revive');
        R.float(e.x, e.y - 30, PK.HEROES[e.to].lead.text, '#ffe9a8', 12, 2);
        heroChanged();
        break;
      case 'uexpire': R.burst(e.x, e.y, '#9fd0ff', { n: 6, speed: 40, life: 0.35 }); break;
      case 'melee': {
        // 맞은 적의 공격자 쪽에 칼자국(초승달)을 긋는다. 영웅은 더 크게, 자기 색으로, 피해 숫자와 함께.
        const a0 = Math.atan2(e.uy - e.y, e.ux - e.x), rr = e.r + (e.hero ? 5 : 2), cut = [];
        for (let k = -2; k <= 2; k++) cut.push({ x: e.x + Math.cos(a0 + k * 0.42) * rr, y: e.y - 2 + Math.sin(a0 + k * 0.42) * rr });
        R.beam(cut, e.hero ? e.color : '#ffffff', e.hero ? 0.24 : 0.14, e.hero ? 4 : 2);
        R.burst(e.x, e.y - 4, '#ffffff', { n: e.hero ? 5 : 2, speed: e.hero ? 80 : 50, life: e.hero ? 0.25 : 0.18, size: e.hero ? 2.2 : 1.6 });
        if (e.hero && e.v >= 1) R.float(e.x, e.y - e.r - 6, Math.round(e.v), e.color, 13, 0.6);
        A.play('melee'); break;
      }
      case 'muster': // 총출동: 달려온 무사마다 이름을 띄운다. 같은 때에 뜨는 「적장 등장」은 아랫줄에 옮겨 적는다
        for (const a of e.list) { R.ring(a.x, a.y, 30, a.color, 0.6, 4); R.float(a.x, a.y - 30, PK.HEROES[a.id].name, '#fff3c4', 11, 2.4); }
        A.play('revive'); banner('삼국의 무사가 모두 모였다!', 'win', 3.4, '적장 등장 — ' + PK.stageBosses(stage).map((b) => PK.ENEMIES[b].name).join(' · ')); tip('muster');
        break;
      case 'leak':
        R.float(PK.clamp(e.x, 50, PK.W - 50), PK.clamp(e.y - 24, 40, PK.H - 30), '생명 -' + e.n, '#ff6b5a', 16, 1.1);
        R.shake(4); A.play('leak'); flash(dom.chipLife, 'hurt');
        break;
      case 'revive': R.ring(e.x, e.y, 34, '#ffffff', 0.5, 3); A.play('revive'); break;
      case 'end': onEnd(e.won); break;
    }
  }
  function onWave(e) {
    const w = game.waves[e.n - 1];
    if (e.boss) banner('적장 등장 — ' + PK.stageBosses(stage).map((b) => PK.ENEMIES[b].name).join(' · '), 'boss', 2.6);
    else if (e.last) banner('마지막 웨이브!', 'warn', 2.2);
    else banner('웨이브 ' + e.n + ' / ' + e.total, '', 1.6, THEME[w.theme]);
    A.play(e.boss ? 'bossWave' : 'wave');
    tutorialOn('wave', e.n);
  }
  // 적장·선봉장·돌아간 장수가 들어설 때 한마디 한다
  function bossIn(type, capt) {
    const line = PK.duelLines(game.hero ? game.hero.heroId : '', type, capt).enter;
    const back = !!(capt && capt.back);
    banner(capt ? capt.name + (back ? ' — 오늘은 적' : '') : PK.ENEMIES[type].name, 'boss', 3.4, line ? '“' + line + '”' : '');
    if (capt) A.play('bossWave');
    if (game.hero) tip(back ? 'back' : capt ? 'captain' : 'duel');
  }
  function onEnd(won) {
    ended = true; endTimer = won ? 1.8 : 1.3;
    ui.arm = null; select(null);
    A.play(won ? 'win' : 'lose');
    banner(won ? '방어 성공!' : '성문이 무너졌다…', won ? 'win' : 'lose', 3);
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
  const josa = PK.josa;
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
    else if (game.hero && tip('hero')) { Save.data.tips.stance = 1; Save.save(); }
    else if (game.hero && tip('stance')) { /* 예전부터 하던 사람에게: 영웅이 움직이는 방식이 바뀌었다 */ }
    else if (game.party.length > 1 && tip('swap')) { /* 교대 안내 */ }
    else if (game.party.length > 1 && tip('lead')) { /* 지휘 효과 안내 */ }
    else if (caps.spells.meteor && tip('meteor')) { /* 불벼락 안내 */ }
    else if (sid >= 4 && tip('pause')) { /* 일시정지 안내 */ }
    else if (Object.keys(caps.specs).length && tip('spec')) { /* 특화 안내 */ }
  }
  function tutorialOn(what, arg) {
    if (what === 'build') { ui.hintSpot = -1; if (game.phase === 'prep') { if (!tip('start')) closeTip('build'); } }
    else if (what === 'wave') {
      closeTip('start');
      if (arg === 1) tip('gold');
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
    dom.name.textContent = stage.id + '. ' + stage.name;
    buildHeroCard(); buildBench();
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
  // 전장의 영웅이 바뀌었다: 고르던 것을 풀고 카드를 새로 그린다
  function heroChanged() {
    if (ui.arm && ui.arm.kind === 'skill') ui.arm = null;
    if (ui.sel && ui.sel.kind === 'hero') ui.sel = null;
    updateArmHint();
    for (const k of ['hhp', 'hst', 'hdead', 'hsel', 'stance', 'duel']) delete cache[k];
    dom.heroCard.classList.remove('dead', 'sel');
    buildHeroCard(); buildBench();
  }
  function buildHeroCard() {
    const hc = dom.heroCard, h = game.hero;
    hc.innerHTML = '';
    hc.classList.toggle('off', !h);
    dom.skillBtns = [];
    if (h) {
      const H = PK.HEROES[h.heroId];
      const face = el('button', { class: 'hero-face', type: 'button', title: '영웅 선택 (H)', style: '--c:' + H.color }, R.icon('hero', h.heroId, 44), el('span', { class: 'hero-lv', text: 'Lv' + h.level }));
      face.addEventListener('click', selectHero);
      dom.heroHp = el('i');
      dom.heroState = el('span', { class: 'hero-state' });
      const sk = el('div', { class: 'skills' });
      dom.stance = el('button', { class: 'abtn stance', type: 'button', title: '돌격 ↔ 수비 (E)' });
      dom.stance.addEventListener('click', toggleStance);
      sk.appendChild(dom.stance);
      h.skills.forEach((s, i) => {
        const b = cdButton(s.def.id, s.def.name, SKILL_KEYS[i], H.color, s.unlocked ? null : 'Lv' + s.def.lvl);
        b.el.addEventListener('click', () => useSkill(i));
        dom.skillBtns.push(b); sk.appendChild(b.el);
      });
      hc.append(face, el('div', { class: 'hero-info' }, el('b', { text: H.name }), el('div', { class: 'hpbar' }, dom.heroHp), dom.heroState), sk);
    }
  }
  // 밖에서 쉬는 영웅들: 얼굴을 누르면 교대한다
  function buildBench() {
    const box = dom.bench;
    box.innerHTML = ''; dom.benchBtns = [];
    game.party.forEach((u, i) => {
      if (u === game.hero) return;
      const H = PK.HEROES[u.heroId], key = String(3 + dom.benchBtns.length), hp = el('i'), num = el('span', { class: 'cdnum' }), cd = el('i', { class: 'cd' });
      const b = el('button', { class: 'bench-btn', type: 'button', title: H.name + ' 교대 (' + key + ')', style: '--c:' + H.color }, R.icon('hero', u.heroId, 36), cd, el('span', { class: 'bench-hp' }, hp), num, el('kbd', { text: key }));
      b.addEventListener('click', () => swapTo(i));
      dom.benchBtns.push({ el: b, u, i, hp, num, cd, last: '' });
      box.appendChild(b);
    });
    box.classList.toggle('off', !dom.benchBtns.length);
  }
  function updBench() {
    const g = game;
    for (const b of dom.benchBtns) {
      const u = b.u, w = Math.round((u.dead ? 0 : u.hp / u.hpMax) * 100), wait = u.dead ? u.respT : g.hero.dead ? 0 : Math.max(0, g.swapT);
      const c = u.dead ? 100 : Math.round((wait / PK.HERO_SWAP) * 100), n = wait > 0 ? Math.ceil(wait) : 0, key = w + '/' + c + '/' + n + (u.dead ? 'x' : '');
      if (b.last === key) continue;
      b.last = key;
      b.hp.style.width = w + '%'; b.hp.className = w > 50 ? '' : w > 25 ? 'mid' : 'low';
      b.cd.style.height = c + '%'; b.num.textContent = u.dead ? n : '';
      b.el.classList.toggle('dead', u.dead); b.el.classList.toggle('ready', !u.dead && wait <= 0);
    }
  }
  // 적장이 있는 동안에는 웨이브 미리보기 자리에 일기토 단추를 둔다(전장을 가리지 않게)
  function drawDuel() {
    const h = game.hero, box = dom.duelbox;
    const foes = !h || game.over ? [] : game.enemies.filter((e) => (e.boss || e.captain) && !e.dead && !e.duelWon && e.d > 24 && !(e.duels && e.duels[h.heroId] != null))
      .sort((a, b) => b.d / b.path.total - a.d / a.path.total).slice(0, 2); // 셋이 한꺼번에 있어도 단추는 성문에 가까운 둘만
    const key = foes.map((e) => e.id).join(',') + (foes.length ? (h.dead ? 'x' : 'o') + h.heroId : '');
    if (cache.duel === key) return;
    cache.duel = key;
    dom.bar.classList.toggle('duel', foes.length > 0);
    box.innerHTML = '';
    box.classList.toggle('two', foes.length > 1);
    for (const e of foes) {
      const rival = PK.duelLines(h.heroId, e.type, e.captain).rival;
      const b = el('button', { class: 'duelbtn', type: 'button', title: '일기토 (D)' }, R.icon('enemy', e.type, 40),
        el('span', { class: 'duel-txt' }, el('b', null, '일기토', rival ? el('em', { text: '인연' }) : null), h.dead ? el('small', { text: '영웅이 부활하면 청할 수 있다' }) : el('small', null, e.name, el('span', { class: 'more', text: '에게 겨루기를 청한다' }))));
      if (h.dead) b.disabled = true;
      b.addEventListener('click', () => openDuel(e));
      box.appendChild(b);
    }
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
    else if (g.phase === 'spawning') label = '웨이브 진행 중';
    else label = '마지막 웨이브';
    setText('wbl', dom.btnWave, label);
    if (cache.wbs !== cls + on) { cache.wbs = cls + on; dom.btnWave.disabled = !on; dom.btnWave.className = 'wavebtn ' + cls; }

    const pk = g.phase + ':' + g.waveIndex;
    if (cache.pk !== pk) { cache.pk = pk; refreshPreview(); if (g.phase === 'interval') tutorialOn('interval'); }

    const h = g.hero;
    if (h) {
      const f = h.dead ? 0 : h.hp / h.hpMax, w = Math.round(f * 100);
      if (cache.hhp !== w) { cache.hhp = w; dom.heroHp.style.width = w + '%'; dom.heroHp.className = f > 0.5 ? '' : f > 0.25 ? 'mid' : 'low'; }
      if (cache.rich !== g.bountyT > 0) { cache.rich = g.bountyT > 0; dom.chipGold.classList.toggle('rich', cache.rich); }
      setText('hst', dom.heroState, h.dead ? (g.party.some((u) => !u.dead) ? '곧 교대' : '부활까지 ' + Math.ceil(h.respT) + '초') : h.tired && h.stance === 'charge' ? '추스르는 중' : Math.ceil(h.hp) + ' / ' + h.hpMax);
      if (cache.stance !== h.stance) {
        cache.stance = h.stance;
        const ch = h.stance === 'charge', col = ch ? '#ff8a6b' : '#7fb2ff';
        dom.stance.innerHTML = ''; dom.stance.style.setProperty('--c', col);
        dom.stance.append(glyph(ch ? 'charge' : 'guard', col, 22), el('span', { class: 'abtn-name', text: ch ? '돌격 중' : '수비 중' }), el('kbd', { text: 'E' }));
      }
      if (cache.hdead !== h.dead) { cache.hdead = h.dead; dom.heroCard.classList.toggle('dead', h.dead); }
      const selH = !!(ui.sel && ui.sel.kind === 'hero');
      if (cache.hsel !== selH) { cache.hsel = selH; dom.heroCard.classList.toggle('sel', selH); }
      if (h.dead && selH) select(null);
      if (h.dead && ui.arm && ui.arm.kind === 'skill') { ui.arm = null; updateArmHint(); }
      h.skills.forEach((s, i) => updCd(dom.skillBtns[i], s.unlocked ? s.cdT : 0, s.def.cd, !!(ui.arm && ui.arm.kind === 'skill' && ui.arm.idx === i), h.dead || !s.unlocked));
      updBench();
    }
    drawDuel();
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
    if (!next) { pv.appendChild(el('div', { class: 'pv-label' }, el('b', { text: '마지막 웨이브' }), el('small', { text: '남은 적을 모두 막아내면 승리!' }))); return; }
    pv.appendChild(el('div', { class: 'pv-label' + (next.theme === 'B' ? ' boss' : '') }, el('b', { text: g.waveIndex < 0 ? '첫 웨이브' : '다음 웨이브 ' + next.n }), el('small', { text: THEME[next.theme] || '' })));
    const row = el('div', { class: 'pv-row' });
    for (const s of PK.waveSummary(next)) {
      const t = PK.ENEMIES[s.type];
      const b = el('button', { class: 'pv-en' + (t.boss || s.captain ? ' boss' : ''), type: 'button', title: (s.captain ? s.captain.name : t.name) + ' — 눌러서 정보 보기' }, R.icon('enemy', s.type, 34), el('span', { text: s.captain ? (s.captain.back ? '옛 동료' : '선봉장') : t.boss ? '적장' : '×' + s.count }));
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
    if (h.dead) { deny('영웅이 부활하는 중입니다'); return; }
    ui.arm = null;
    select(ui.sel && ui.sel.kind === 'hero' ? null : { kind: 'hero', ref: h });
  }
  function hidePopup() { dom.popup.classList.remove('on'); dom.popup.innerHTML = ''; dom.sellBtn = null; ui.rangePreview = null; }
  function costTag(cost) { return el('span', { class: 'pp-cost' }, U.shape('coin'), String(cost)); }
  function statLine(s) {
    const r = Math.round;
    if (s.kind === 'barracks') return '병사 ' + s.count + ' · 체력 ' + s.hp + ' · 피해 ' + r(s.dmgMin) + '–' + r(s.dmgMax) + (s.armor ? ' · 방어 ' + r(s.armor * 100) + '%' : '');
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
    p.innerHTML = ''; dom.sellBtn = null; ui.rangePreview = null;
    if (s.kind === 'spot') buildMenu(p, s.ref); else towerMenu(p, s.ref);
    p.classList.toggle('tw', s.kind !== 'spot');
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
  function buildMenu(p, spot) {
    p.appendChild(el('div', { class: 'pp-title', text: '탑 건설' }));
    const grid = el('div', { class: 'pp-grid' });
    for (const type of PK.BUILD_ORDER) {
      if (!game.canBuild(type)) continue;
      const T = PK.TOWERS[type], cost = game.cost(type, 0), st = game.tstat(type, 0, null);
      const b = el('button', { class: 'pp-btn', type: 'button', 'data-cost': cost }, R.icon('tower', type, 40), el('b', { text: T.name }), el('small', { text: TRAIT[type] }), costTag(cost));
      hoverRange(b, spot.x, spot.y, st.range * game.lead('range', type));
      b.addEventListener('click', () => {
        if (game.gold < cost) { deny('골드가 부족합니다'); flash(dom.chipGold, 'hurt'); return; }
        if (game.build(spot, type)) { select(null, true); flashRange(spot.x, spot.y, st.range * game.lead('range', type)); }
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
    else if (info.kind === 'locked') p.appendChild(el('div', { class: 'pp-note', text: '이 스테이지에서는 ' + game.caps.towers[t.type] + '단계까지 강화할 수 있습니다.' }));
    else if (info.kind === 'tier') {
      const ns = game.tstat(t.type, t.tier + 1, null);
      const b = el('button', { class: 'pp-wide up', type: 'button', 'data-cost': info.cost },
        el('span', { class: 'pp-spec-txt' }, el('b', { text: '강화 → ' + (t.tier + 2) + '단계' }), el('small', { text: statLine(ns) })), costTag(info.cost));
      hoverRange(b, t.x, t.y, ns.range * game.lead('range', t.type));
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
          el('span', { class: 'pp-spec-txt' }, el('b', { text: S.name }), el('small', { text: o.open ? S.desc : '스테이지 ' + unlockStage(o.id) + '부터 쓸 수 있습니다' })),
          o.open ? costTag(o.cost) : null);
        if (o.open) {
          hoverRange(b, t.x, t.y, game.tstat(t.type, 0, o.id).range * game.lead('range', t.type));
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
      row.appendChild(el('button', { class: 'pp-act', type: 'button', onclick: () => { A.play('ui'); ui.arm = { kind: 'rally', tower: t }; if (touch) ui.pointer = null; hidePopup(); updateArmHint(); } }, '집결지 옮기기'));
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
      if (a.kind === 'spell') txt = PK.SPELLS[a.id].name + ' — ' + (a.id === 'meteor' ? '떨어뜨릴 곳을 누르세요' : '병사를 부를 길 위를 누르세요');
      else if (a.kind === 'skill') { const d = game.hero.skills[a.idx].def; txt = d.name + ' — ' + (d.kind === 'line' ? '내달릴 쪽을 누르세요' : d.kind === 'leap' ? '뛰어들 곳을 누르세요' : '사용할 곳을 누르세요'); }
      else txt = '집결지 — 병사가 설 길 위를 누르세요 (사거리 안)';
    } else if (ui.sel && ui.sel.kind === 'hero') txt = PK.HEROES[game.hero.heroId].name + ' 선택됨 — 지킬 곳을 누르세요';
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
    if (h.dead) { deny('영웅이 부활하는 중입니다'); return; }
    if (!s.unlocked) { deny('영웅 레벨 ' + s.def.lvl + '에 열리는 기술입니다'); return; }
    if (s.cdT > 0) { deny(); return; }
    if (PK.skillAimed(s.def)) {
      if (ui.arm && ui.arm.kind === 'skill' && ui.arm.idx === i) { cancel(); return; }
      A.play('ui');
      ui.sel = null; hidePopup();
      ui.arm = { kind: 'skill', idx: i };
      if (touch) ui.pointer = null;
      updateArmHint();
    } else if (!game.heroSkill(i, h.x, h.y)) deny(s.def.name + ' — 가까이에 적이 없습니다');
  }
  function toggleStance() {
    const h = game && game.hero;
    if (!h || game.over) return;
    if (h.dead) { deny('영웅이 부활하는 중입니다'); return; }
    closeTip('stance'); closeTip('hero');
    game.heroStance(h.stance === 'charge' ? 'hold' : 'charge');
  }
  function swapTo(i) {
    if (!game || game.over) return;
    const u = game.party[i];
    if (!u || u === game.hero) return;
    if (u.dead) { deny('아직 회복하지 못했습니다'); return; }
    if (!game.canSwap(i)) { deny('조금 뒤에 다시 교대할 수 있습니다'); return; }
    closeTip('swap');
    game.heroSwap(i);
  }
  function openDuel(e) {
    if (!game || game.over || U.modalOpen()) return;
    e = e || game.duelTargets()[0];
    if (!e || !game.duelStart(e)) { deny(); return; }
    ui.arm = null; select(null, true); closeTip('duel');
    PK.DuelUI.open(game, () => { cache.duel = null; });
  }
  // 앱의 뒤로 가기: Esc 와 같다 — 고르던 것이 있으면 취소하고, 없으면 일시정지 창을 띄운다
  function back() { if (!game || U.modalOpen()) return; if (ui.arm || ui.sel) cancel(); else openMenu(); }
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
  function openMenu() {
    if (!game || ended) return;
    A.play('ui');
    const body = el('div', { class: 'menu-list' });
    const m = U.modal({ title: '일시정지', cls: 'small', body });
    const soundBtn = U.btn('', 'ghost wide', () => { PK.setMuted(!A.isMuted()); soundBtn.textContent = '소리: ' + (A.isMuted() ? '꺼짐' : '켜짐'); });
    soundBtn.textContent = '소리: ' + (A.isMuted() ? '꺼짐' : '켜짐');
    body.append(
      el('p', { class: 'lead', text: stage.id + '. ' + stage.name + ' · ' + PK.DIFFS[cfg.diff].name }),
      U.btn('계속하기', 'primary wide', () => U.closeModal(m)),
      U.btn('처음부터 다시', 'ghost wide', () => U.confirm('다시 시작', '이 스테이지를 처음부터 다시 시작할까요?', '다시 시작', () => start(stage.id))),
      U.btn('도감 보기', 'ghost wide', () => PK.Meta.openCodex()),
      soundBtn,
      U.btn('지도로 나가기', 'ghost wide', () => U.confirm('나가기', '전투를 그만두고 지도로 돌아갈까요? 진행 중인 전투는 사라집니다.', '나가기', () => { quit(); PK.Meta.showMap(stage.id); })));
  }

  /* ── 입력 ── */
  function onTap(p) {
    if (!game || game.over) return;
    // 작은 화면에서는 손가락에 맞춰 넉넉하게 잡되, 영웅을 고른 동안에는 이동 명령이 우선이다
    const sc = R.cssScale() || 1, heroSel = !!(ui.sel && ui.sel.kind === 'hero');
    const tol = heroSel ? 24 : PK.clamp((touch ? 30 : 20) / sc, 22, 46);
    const a = ui.arm;
    if (a) {
      if (a.kind === 'spell') { if (game.castSpell(a.id, p.x, p.y)) { ui.arm = null; updateArmHint(); } else deny(); }
      else if (a.kind === 'skill') { if (game.heroSkill(a.idx, p.x, p.y)) { ui.arm = null; updateArmHint(); } else deny(); }
      else if (a.kind === 'rally') {
        if (game.setRally(a.tower, p.x, p.y)) { ui.arm = null; A.play('ui'); renderPopup(); updateArmHint(); }
        else deny('병영의 사거리 밖입니다');
      }
      return;
    }
    const h = game.hero;
    if (h && !h.dead && PK.dist(p.x, p.y, h.x, h.y) <= Math.max(h.r + 8, tol * 0.75)) { selectHero(); return; }
    let best = null, bd = tol;
    for (const s of game.spots) { const d = PK.dist(p.x, p.y, s.x, s.y - (s.tower ? 6 : 0)); if (d < bd) { bd = d; best = s; } }
    if (best) {
      const sel = best.tower ? { kind: 'tower', ref: best.tower } : { kind: 'spot', ref: best };
      if (ui.sel && ui.sel.ref === sel.ref) select(null); else select(sel);
      return;
    }
    // 건설지·탑이 먼저다: 영웅의 머리가 그 앞을 가려도 탑을 고를 수 있어야 한다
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
      popup: 'popup', heroCard: 'hero-card', spells: 'spells', preview: 'preview', bar: 'bar', duelbox: 'duelbox', bench: 'bench' };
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
        case 'KeyE': toggleStance(); break;
        case 'Digit3': case 'Numpad3': if (dom.benchBtns[0]) swapTo(dom.benchBtns[0].i); break;
        case 'Digit4': case 'Numpad4': if (dom.benchBtns[1]) swapTo(dom.benchBtns[1].i); break;
        case 'KeyD': if (game.duelTargets().length) openDuel(); break;
        case 'Digit1': case 'Numpad1': armSpell('meteor'); break;
        case 'Digit2': case 'Numpad2': armSpell('reinf'); break;
      }
    });
  }

  PK.Stage = { init, start, quit, layout, glyph, advance, back, active: () => !!game && !!raf, game: () => game, ui, setSpeed: (v) => { speed = v; } };
})();
