/*
 * main.js — 시작점. 저장을 불러오고 타이틀을 띄운다.
 */
(function () {
  const PK = window.PK, Save = PK.Save, A = PK.audio;
  let acc = 0;

  // 전투 중 실제로 흐른 시간만 플레이 시간으로 센다
  PK.playTick = function (real) {
    Save.data.playSec += real;
    acc += real;
    if (acc >= 20) { acc = 0; Save.save(); }
  };
  PK.setMuted = function (v) { A.setMuted(v); Save.data.muted = !!v; Save.save(); };

  function boot() {
    Save.load();
    A.setMuted(Save.data.muted);
    PK.Stage.init();
    PK.Meta.init();
    PK.Meta.showTitle();
    bootDone();
    window.addEventListener('beforeunload', () => Save.save());
    document.addEventListener('visibilitychange', () => { if (document.hidden) Save.save(); });
  }

  // 시작 화면(index.html 의 #boot)을 걷고, 이 판을 "지난번에 연 판"으로 적어 둔다.
  // 새 판을 받은 실행이면 「업데이트 중입니다」가 읽힐 만큼(BOOT_MIN)은 보여 준 뒤에 걷는다.
  const BOOT_MIN = 1400;
  function bootDone() {
    const rel = PK.RELEASE || {}, el = document.getElementById('boot');
    if (rel.failed) return; // 파일을 못 받았거나 오류가 났다: 반쯤 된 게임을 내보이지 않고 「다시 시도」 화면(index.html)을 그대로 둔다
    rel.ok = true;          // 시작이 끝났다. 「다시 시도」 화면이 더는 뜨지 않는다
    try { if (rel.tag) localStorage.setItem('pixel-kingdom2-build', rel.tag); } catch (e) { /* 저장 불가 환경 */ }
    if (el) setTimeout(() => el.remove(), rel.updated ? Math.max(0, BOOT_MIN - (Date.now() - rel.t0)) : 0);
  }

  /* 앱의 뒤로 가기(안드로이드). index.html 이 'backbutton' 을 받아 시작이 끝난 뒤에는 여기로 넘긴다.
   *   창이 떠 있으면 닫고(닫을 수 없는 창은 그대로 둔다) → 싸움 중이면 고르던 것을 취소하거나 일시정지 창을 띄우고
   *   → 지도에서는 첫 화면으로 → 첫 화면에서는 한 번 더 눌러 끈다. */
  let backAt = 0, backNote = null;
  PK.onBack = function () {
    const U = PK.UI, top = U.topModal();
    if (document.getElementById('boot')) return 'boot';
    if (top) { if (top.closable) { A.play('ui'); U.closeModal(top); return 'close'; } return 'stay'; }
    if (U.screen === 'stage') { PK.Stage.back(); return 'stage'; }
    if (U.screen === 'map') { A.play('ui'); PK.Meta.showTitle(); return 'title'; }
    if (Date.now() - backAt < 2200) { Save.save(); PK.exitApp(); return 'exit'; }
    backAt = Date.now();
    if (backNote) backNote.remove();
    const note = (backNote = U.el('p', { class: 'backnote', text: '한 번 더 누르면 게임을 끕니다' }));
    document.body.appendChild(note);
    setTimeout(() => { note.remove(); if (backNote === note) backNote = null; }, 2200);
    return 'ask';
  };

  // 개발·점검용 도우미(콘솔에서 사용). 배포본에는 넣지 않는다
  if (!(PK.RELEASE && PK.RELEASE.tag)) PK.debug = {
    // 지금 전투를 바로 승리/패배로 끝낸다
    win() { const g = PK.Stage.game(); if (!g) return; g.waveIndex = g.waves.length - 1; g.spawnQueue.length = 0; g.enemies.length = 0; g.phase = 'final'; },
    lose() { const g = PK.Stage.game(); if (g) { g.lives = 0; g.end(false); } },
    gold(n) { const g = PK.Stage.game(); if (g) g.gold += n || 1000; },
    // n번 스테이지까지 별 s개로 깬 것으로 만든다
    clear(n, s) {
      for (let i = 1; i <= n; i++) Save.data.stages[i] = { stars: s || 3, lives: 20, time: 300 };
      Save.syncHeroes(); Save.save(); PK.Meta.showMap(Math.min(PK.STAGES.length, n + 1));
    },
    stage(n) { PK.Stage.start(n); },
  };

  // 사이트(https)와 그 사이트를 읽어 오는 앱에서는 서비스워커가 파일을 기기에 담아 둔다 — 한 번 열고 나면 오프라인에서도 열린다.
  // 개발 서버(http://localhost)에서는 등록하지 않는다(고친 파일이 바로 보여야 한다).
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    window.addEventListener('load', () => { navigator.serviceWorker.register('service-worker.js').catch(() => {}); });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
