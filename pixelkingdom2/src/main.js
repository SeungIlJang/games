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
    try { if (rel.tag) localStorage.setItem('pixel-kingdom2-build', rel.tag); } catch (e) { /* 저장 불가 환경 */ }
    if (el) setTimeout(() => el.remove(), rel.updated ? Math.max(0, BOOT_MIN - (Date.now() - rel.t0)) : 0);
  }

  // 개발·점검용 도우미(콘솔에서 사용)
  PK.debug = {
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
