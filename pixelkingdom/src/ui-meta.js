/*
 * ui-meta.js — 전투 밖의 화면: 타이틀, 지도, 출전 준비, 결과, 업그레이드, 영웅, 도감, 설정, 엔딩.
 */
(function () {
  const PK = (window.PK = window.PK || {});
  const U = PK.UI, el = U.el, $ = U.$, R = PK.Render, A = PK.audio, Save = PK.Save, Story = PK.Story;
  const MAX_STARS = () => PK.STAGES.length * 3;
  const LOSE_TIPS = [
    '탑을 한 종류만 짓지 말고 섞어 지으세요. 갑옷 입은 적에는 법술, 법술이 안 통하는 적에는 화살과 돌이 듣습니다.',
    '병영을 길이 꺾이는 곳에 두면 병사가 적을 붙잡는 동안 다른 탑이 오래 때릴 수 있습니다.',
    '불벼락과 증원군은 아끼지 말고 재사용 시간이 돌 때마다 쓰세요.',
    '공중 적은 투석기와 병사가 건드리지 못합니다. 궁수탑과 법사탑을 길 가까이에 두세요.',
    '급할 때는 일시정지(❚❚)를 누르고 천천히 짓고 강화하세요.',
    '다음 웨이브 미리보기의 적 그림을 누르면 약점을 볼 수 있습니다.',
    '영웅이 다치면 아래의 작은 얼굴을 눌러 교대하세요. 밖에서 쉬는 동안 회복합니다.',
    '적장이 버겁다면 「일기토」를 청해 보세요. 이기면 적장의 체력이 크게 깎입니다.',
  ];

  /* ── 타이틀 ── */
  function showTitle() {
    U.closeAll(); U.show('title');
    const box = $('#title-btns');
    box.innerHTML = '';
    const has = Save.hasProgress();
    box.append(
      U.btn(has ? '이어하기' : '시작하기', 'primary big', () => showMap(Save.lastOpen())),
      U.btn('도감', 'ghost', () => openCodex()),
      U.btn('설정', 'ghost', () => openSettings()));
    $('#title-foot').textContent = has ? '모은 별 ' + Save.totalStars() + ' / ' + MAX_STARS() + ' · 플레이 시간 ' + PK.fmtTime(Save.data.playSec) : '모든 그림은 코드로 그린 도형입니다';
    // 이 판의 버전(index.html 의 PK.RELEASE). 방금 새 판으로 바뀌었으면 그것도 알린다
    const rel = PK.RELEASE || { label: '' }, ver = $('#title-ver');
    ver.innerHTML = '';
    if (rel.updated) ver.append(el('b', { text: '업데이트 완료' }), ' · ');
    ver.append(rel.label);
    const par = $('#title-parade');
    if (!par.firstChild) {
      const ids = ['footman', 'scout', 'armored', 'ram', 'raider', 'gscout', 'mohe', 'gaema', 'taoist', 'pavise', 'modao', 'charm', 'assassin', 'firepot', 'cataphract', 'siegetower'];
      ids.forEach((id, i) => { const c = R.icon('enemy', id, 46); c.style.animationDelay = (-i * 1.9).toFixed(1) + 's'; par.appendChild(c); });
      const sky = $('#title-sky');
      ['arrow', 'mage', 'bomb', 'barracks', 'sniper', 'frost', 'tesla', 'paladin'].forEach((id) => sky.appendChild(R.icon('tower', id, 58)));
    }
  }

  /* ── 지도 ── */
  function showMap(focus) {
    U.closeAll(); U.show('map');
    renderMap(focus);
    // 지도에 처음 들어오면 이야기의 시작을 들려준다. 새 게임이면 이어서 첫 싸움터로 간다
    if (!Story.seen('prologue')) Story.play('prologue', () => { renderMap(focus); if (!Save.hasProgress()) openBriefing(1); });
  }
  function renderMap(focus) {
    const body = $('#mapbody');
    body.innerHTML = '';
    $('#map-stars').textContent = Save.totalStars();
    $('#map-stars-max').textContent = '/' + MAX_STARS();
    const free = Save.freeStars(), bu = $('#nav-upg-badge');
    bu.textContent = free > 0 ? free : ''; bu.classList.toggle('on', free > 0);
    const newHero = PK.HERO_ORDER.some((h) => Save.heroUnlocked(h) && !Save.data.tips['hero_' + h] && h !== PK.HERO_ORDER[0]);
    const bh = $('#nav-hero-badge');
    bh.textContent = newHero ? 'N' : ''; bh.classList.toggle('on', newHero);
    const newStory = Story.hasNew(), bs = $('#nav-story-badge');
    bs.textContent = newStory ? 'N' : ''; bs.classList.toggle('on', newStory);
    $('#nav-hero').style.display = Save.cleared(1) ? '' : 'none';
    let focusEl = null;
    for (const w of PK.WORLDS) {
      const list = PK.STAGES.filter((s) => s.world === w.id), open = Save.unlocked(list[0].id);
      const got = list.reduce((a, s) => a + Save.stageStars(s.id), 0);
      const track = el('div', { class: 'track' });
      for (const st of list) {
        const stars = Save.stageStars(st.id), un = Save.unlocked(st.id), cur = un && !stars, rec = Save.data.stages[st.id];
        const b = el('button', { class: 'node' + (un ? '' : ' lock') + (cur ? ' cur' : '') + (st.boss ? ' boss' : '') + (stars ? ' done' : ''), type: 'button' },
          el('span', { class: 'node-dot' }, st.boss ? el('i', { class: 'crown' }) : null, el('b', { text: st.id })),
          el('span', { class: 'node-name', text: un ? st.name : '???' }),
          U.stars(stars, 3, 'sm'),
          rec && rec.hard ? el('i', { class: 'hardmark', title: '어려움 난이도로 클리어' }) : null);
        b.addEventListener('click', () => { if (un) { A.play('ui'); openBriefing(st.id); } else A.play('deny'); });
        track.appendChild(b);
        if (st.id === focus || (!focus && cur)) focusEl = b;
      }
      body.appendChild(el('section', { class: 'world w' + w.id + (open ? '' : ' locked'), style: '--bg1:' + w.theme.bg[0] + ';--bg2:' + w.theme.bg[1] + ';--road:' + w.theme.road },
        el('header', null, el('h2', { text: w.name }), el('p', { text: open ? w.intro : '앞 장을 끝내면 열립니다.' }),
          el('span', { class: 'wstars' }, el('i', { class: 'star on' }), got + ' / ' + list.length * 3)),
        track));
    }
    if (Save.data.ending) {
      body.appendChild(el('section', { class: 'world done-note' }, el('header', null, el('h2', { text: '이 땅은 평화를 되찾았습니다' }),
        el('p', { text: '남은 도전: 모든 스테이지 별 3개 · 「어려움」 난이도 클리어 (지도에 붉은 마름모로 표시됩니다)' }))));
    }
    if (focusEl) setTimeout(() => focusEl.scrollIntoView({ block: 'center', behavior: 'instant' in window ? 'instant' : 'auto' }), 0);
  }

  /* ── 출전 준비 ── */
  function stageEnemies(st) {
    const ids = [];
    for (const p of st.waves.pool) if (ids.indexOf(p[0]) < 0) ids.push(p[0]);
    for (const b of PK.stageBosses(st)) ids.push(b);
    return ids;
  }
  // 출전 명단: 위에는 나서는 순서대로 세 자리, 아래에는 합류한 영웅들. 자리를 고르고 얼굴을 누르면 그 자리에 들어간다
  //   sid = 명단을 짜는 스테이지. 고국으로 돌아간 무사(PK.awayHeroes)는 그 싸움의 명단에 넣을 수 없다
  function partyEditor(sid) {
    const slots = el('div', { class: 'pt-slots' }), bonds = el('p', { class: 'pt-bond' }), row = el('div', { class: 'hero-pick' }), now = el('p', { class: 'hero-now' });
    const away = PK.awayHeroes(sid);
    let cur = 0, look = Save.partyFor(sid)[0];
    const draw = () => {
      const p = Save.partyFor(sid);
      slots.innerHTML = ''; bonds.innerHTML = ''; row.innerHTML = ''; now.innerHTML = '';
      const linked = PK.partyBonds(p);
      p.forEach((id, i) => {
        const H = PK.HEROES[id], up = linked.filter((b) => b.ids.indexOf(id) >= 0).length;
        const b = el('button', { class: 'pt-slot' + (i === cur ? ' on' : ''), type: 'button', style: '--c:' + H.color }, el('em', { text: i ? i + 1 + '번째' : '먼저' }), R.icon('hero', id, 44),
          el('span', null, el('b', { text: H.name }), el('small', { text: 'Lv' + Save.heroLevel(id) + (up ? ' · +' + Math.round(up * PK.BOND_POWER * 100) + '%' : '') })));
        b.addEventListener('click', () => { A.play('ui'); cur = i; look = id; draw(); });
        slots.appendChild(b);
      });
      for (const b of linked) bonds.appendChild(el('span', null, el('em', { text: '인연' }), b.ids.map((id) => PK.HEROES[id].name).join('·') + ' — ' + b.name));
      const can = PK.HERO_ORDER.filter((id) => Save.heroUnlocked(id));
      if (can.length > 1) for (const id of can) {
        const at = p.indexOf(id), gone = away.indexOf(id) >= 0;
        const b = el('button', { class: 'hp-chip' + (at >= 0 ? ' on' : '') + (gone ? ' locked' : ''), type: 'button', disabled: gone }, R.icon('hero', id, 36), el('b', { text: PK.HEROES[id].name }), el('small', { text: 'Lv' + Save.heroLevel(id) }), at >= 0 ? el('em', { text: at + 1 }) : gone ? el('em', { text: '고국' }) : null);
        b.addEventListener('click', () => { A.play('ui'); Save.setParty(cur, id, sid); look = id; cur = (cur + 1) % p.length; draw(); });
        row.appendChild(b);
      }
      const H = PK.HEROES[look];
      now.append(el('b', { text: H.name }), ' ' + H.from + ' ' + H.rank + ' · ' + H.role + ' · 기술: ' + H.skills.map((s) => s.name).join(', '), el('span', { class: 'lead-line' }, el('em', { text: '지휘' }), H.lead.text));
    };
    draw();
    return el('div', { class: 'party' }, slots, bonds, now, row);
  }
  function openBriefing(sid) {
    const st = PK.stageById(sid), w = PK.worldOf(st), caps = PK.stageCaps(sid), rec = Save.data.stages[sid];
    // 장의 첫 스테이지를 처음 열 때 그 장의 이야기를 먼저 들려준다(장면 'ch2'~'ch4')
    const chScene = 'ch' + w.id;
    if (PK.STORY.scenes[chScene] && !Story.seen(chScene) && PK.STAGES.find((s) => s.world === w.id).id === sid) {
      Story.play(chScene, () => { renderMap(sid); openBriefing(sid); });
      return;
    }
    // 싸움을 앞두고 들려줄 이야기(무사들이 고국으로 돌아가는 밤, 모두 모이는 날)
    const pre = Story.beforeStage(sid);
    if (pre) { Story.play(pre, () => { renderMap(sid); openBriefing(sid); }); return; }
    const body = el('div', { class: 'brief' });
    const m = U.modal({ title: sid + '. ' + st.name, cls: 'wide', body });
    const goldB = el('b', { text: st.gold + Save.mods().startGold });
    const left = el('div', { class: 'brief-l' }, R.miniMap(st, 300),
      el('p', { class: 'legend' }, el('i', { class: 'lg en' }), '적이 오는 곳', el('i', { class: 'lg ex' }), '지킬 곳', el('i', { class: 'lg sp' }), '건설지'),
      el('div', { class: 'facts' },
        el('span', null, '웨이브 ', el('b', { text: st.waves.n })), el('span', null, '건설지 ', el('b', { text: PK.stageSpots(st).length })),
        el('span', null, '시작 골드 ', goldB), el('span', null, '생명 ', el('b', { text: st.lives }))));
    const right = el('div', { class: 'brief-r' });
    right.appendChild(el('p', { class: 'world-tag', text: w.name }));
    right.appendChild(el('p', { class: 'lead', text: st.brief }));
    const note = PK.unlockNote(sid);
    if (note) right.appendChild(el('p', { class: 'unlock' }, el('em', { text: '새로 열림' }), note));
    // 이 싸움을 이기면 합류할 무사(아직 한편이 아닐 때만). 적장으로 나오는 무사는 물리치면 바로 한편이 된다
    const join = PK.HERO_ORDER.filter((id) => PK.HEROES[id].unlockAfter === sid && !Save.heroUnlocked(id));
    if (join.length) right.appendChild(el('p', { class: 'unlock' }, el('em', { text: '합류' }), join.map((id) => '「' + PK.HEROES[id].name + '」').join(' · ') + (PK.ENEMIES[join[0]] ? ' — 물리치면 한편이 됩니다' : ' — 이 싸움을 이기면 합류합니다')));
    // 적장이 없는 싸움에는 선봉장이 나온다
    if (caps.hero && PK.CAPTAINS[sid]) right.appendChild(el('p', { class: 'unlock' }, el('em', { text: '선봉장' }), PK.captainWave(st) + '번째 웨이브에 「' + PK.CAPTAINS[sid].name + '」이 나섭니다. 일기토로 이기면 바로 쓰러집니다.'));
    // 나라의 마지막 싸움에는 그 나라에서 온 무사들이 고국 편에 선다
    const away = caps.hero ? PK.awayHeroes(sid) : [];
    if (away.length) right.appendChild(el('p', { class: 'unlock' }, el('em', { text: '고국으로' }), away.map((id) => '「' + PK.HEROES[id].name + '」').join(' · ') + ' — 오늘만은 적으로 나옵니다. 한 명씩 차례로 오고, 놓치면 생명을 3 잃습니다. 일기토로 이기면 그 자리에서 물러나며, 싸움이 끝나면 모두 돌아옵니다.'));
    const rest = caps.hero && PK.MUSTER[sid] ? PK.HERO_ORDER.filter((id) => Save.heroUnlocked(id)).length - Save.partyFor(sid).length : 0;
    if (rest > 0) right.appendChild(el('p', { class: 'unlock' }, el('em', { text: '총출동' }), '마지막 웨이브에는 출전하지 않은 무사 ' + rest + '명도 모두 달려와 길을 지킵니다.'));
    // 등장하는 적(돌아간 무사는 「옛 동료」로 따로 적는다)
    const en = el('div', { class: 'en-row' });
    const chip = (id, tag) => {
      const t = PK.ENEMIES[id];
      const b = el('button', { class: 'en-chip' + (t.boss ? ' boss' : ''), type: 'button' }, R.icon('enemy', id, 38), el('span', { text: t.name }), tag ? el('em', { text: tag }) : null);
      b.addEventListener('click', () => { A.play('ui'); enemyInfo(id); });
      en.appendChild(b);
    };
    for (const id of stageEnemies(st)) chip(id, Save.data.seen[id] ? '' : PK.ENEMIES[id].boss ? '적장' : '새 적');
    for (const id of away) chip(id, '옛 동료');
    right.append(el('h3', { text: '등장하는 ' + w.foe + ' (눌러서 약점 보기)' }), en);
    if (caps.hero) right.append(el('h3', { text: '함께 싸울 영웅 (셋까지)' }), partyEditor(sid));
    // 난이도
    const dseg = el('div', { class: 'seg' });
    const drawD = () => {
      dseg.innerHTML = '';
      for (const id in PK.DIFFS) {
        const D = PK.DIFFS[id];
        const b = el('button', { class: 'seg-btn d-' + id + (Save.data.diff === id ? ' on' : ''), type: 'button' }, el('span', null, el('b', { text: D.name }), el('small', { text: D.desc })));
        b.addEventListener('click', () => { A.play('ui'); Save.data.diff = id; Save.save(); drawD(); });
        dseg.appendChild(b);
      }
    };
    drawD();
    right.append(el('h3', { text: '난이도' }), dseg);
    if (rec) right.appendChild(el('p', { class: 'best' }, '최고 기록 ', U.stars(rec.stars, 3, 'sm'), ' 남은 생명 ' + rec.lives + ' · ' + PK.fmtTime(rec.time)));
    body.append(left, right);
    // 출전하기 전에 여기서 바로 업그레이드를 살 수 있다. 사고 돌아오면 남은 별과 시작 골드를 다시 적는다
    const badge = el('em', { class: 'badge' });
    const sync = () => { const free = Save.freeStars(); badge.textContent = free > 0 ? free : ''; badge.classList.toggle('on', free > 0); goldB.textContent = st.gold + Save.mods().startGold; };
    const upg = U.btn('업그레이드', 'nav brief-upg', () => openUpgrades(sync));
    upg.appendChild(badge);
    sync();
    m.box.appendChild(el('div', { class: 'modal-foot' }, upg, U.btn('지도로', 'ghost', () => U.closeModal(m)), U.btn('출전!', 'primary big', () => PK.Stage.start(sid))));
  }

  /* ── 결과 ── */
  function xpBlock(out) {
    const box = el('div', { class: 'xps' }), ups = [];
    for (const r of out.heroes) {
      const H = PK.HEROES[r.id], xp = Save.data.heroXp[r.id] || 0, lo = PK.HERO_XP[r.after - 1], hi = PK.HERO_XP[r.after];
      const f = hi ? PK.clamp((xp - lo) / (hi - lo), 0, 1) : 1;
      box.appendChild(el('div', { class: 'xp', title: hi ? '다음 레벨까지 ' + (hi - xp) : '최고 레벨' }, R.icon('hero', r.id, 32),
        el('div', { class: 'xp-main' },
          el('b', { text: H.name }),
          el('div', { class: 'hpbar xpbar' }, el('i', { style: 'width:' + Math.round(f * 100) + '%' })),
          el('div', { class: 'xp-top' }, el('b', { text: 'Lv' + r.after }), el('span', { text: '+' + r.xp })))));
      if (r.after > r.before) {
        const sk = H.skills.find((s) => s.lvl > r.before && s.lvl <= r.after && s.lvl > 1);
        ups.push(H.name + ' Lv' + r.before + ' → Lv' + r.after + (sk ? ' (새 기술 「' + sk.name + '」)' : ''));
      }
    }
    return el('div', { class: 'xpbox' }, box, ups.length ? el('p', { class: 'lvup', text: '레벨 업! ' + ups.join(' · ') }) : null,
      out.restN ? el('p', { class: 'xp-rest', text: '남아 있던 무사 ' + out.restN + '명도 경험치 +' + out.restXp }) : null);
  }
  function showResult(res) {
    const out = Save.record(res.sid, res.won, res.lives, res.time, res.party, res.kills, res.diff, res.duels);
    const st = PK.stageById(res.sid), next = PK.stageById(res.sid + 1);
    const body = el('div', { class: 'result ' + (res.won ? 'win' : 'lose') });
    const foot = [];
    const retry = () => PK.Stage.start(res.sid);
    const toMap = (focus) => { PK.Stage.quit(); showMap(focus || res.sid); };
    if (res.won) {
      const stars = PK.starsFor(res.lives, res.livesMax);
      const sw = U.stars(0, 3, 'big');
      const bosses = PK.stageBosses(st);
      // 제목·별·한 줄을 한 덩어리로 묶는다 — 낮은 화면(가로 폰)에서는 한 줄로 눕혀 아래 내용이 보이게 한다
      const head = el('div', { class: 'res-head' }, el('h2', { class: 'res-title', text: bosses.length > 2 ? '적장 ' + bosses.length + '명 격파!' : bosses.length ? bosses.map((b) => PK.ENEMIES[b].name).join(' · ') + ' 격파!' : '방어 성공!' }), sw);
      body.appendChild(head);
      for (let i = 0; i < stars; i++) setTimeout(() => { if (!sw.isConnected) return; sw.children[i].classList.add('on', 'pop'); A.play('star'); }, 450 + i * 380);
      head.appendChild(el('p', { class: 'res-sub', text: stars === 3 ? '완벽한 방어!' : stars === 2 ? '별 3개: 생명을 ' + Math.ceil(res.livesMax * 0.9) + ' 이상 남기기' : '별 2개: 생명을 ' + Math.ceil(res.livesMax * 0.4) + ' 이상 남기기' }));
      body.appendChild(el('div', { class: 'facts' },
        el('span', null, '남은 생명 ', el('b', { text: res.lives + ' / ' + res.livesMax })), el('span', null, '걸린 시간 ', el('b', { text: PK.fmtTime(res.time) })),
        el('span', null, '처치 ', el('b', { text: res.kills })), res.bonus ? el('span', null, '조기 호출 ', el('b', { text: '+' + res.bonus })) : null,
        el('span', null, '난이도 ', el('b', { text: PK.DIFFS[res.diff].name }))));
      if (out.heroes.length) body.appendChild(xpBlock(out));
      const news = el('ul', { class: 'news' });
      if (out.newStars) news.appendChild(el('li', null, el('em', { text: '별 +' + out.newStars }), '지도의 「업그레이드」에서 쓸 수 있습니다. (남은 별 ' + Save.freeStars() + ')'));
      // 돌아간 장수와 겨뤄 이긴 것은 영웅마다 한 줄로 모은다(평양성에서는 여섯 번까지 이길 수 있다)
      const turned = {};
      for (const w of res.duels || []) {
        if (w.back) (turned[w.hero] = turned[w.hero] || []).push(w);
        else news.appendChild(el('li', null, el('em', { text: '일기토' }), PK.HEROES[w.hero].name + ' — ' + w.name + '에게 승리! (경험치 +' + Math.round(w.xp * 100) + '%)'));
      }
      for (const h in turned) news.appendChild(el('li', null, el('em', { text: '일기토' }), PK.HEROES[h].name + ' — ' + turned[h].map((w) => w.name).join(' · ') + '의 마음을 돌렸습니다. (경험치 +' + Math.round(turned[h].reduce((s, w) => s + w.xp, 0) * 100) + '%)'));
      const home = PK.stageCaps(res.sid).hero ? PK.awayHeroes(res.sid) : [];
      if (home.length) news.appendChild(el('li', null, el('em', { text: '돌아옴' }), home.map((id) => PK.HEROES[id].name).join(' · ') + ' — 약속대로 돌아와 다시 한편이 되었습니다.'));
      for (const h of out.newHeroes) news.appendChild(el('li', null, el('em', { text: '새 영웅' }), PK.HEROES[h].from + '의 「' + PK.HEROES[h].name + '」 합류! 출전 준비 화면에서 명단에 넣을 수 있습니다.'));
      const note = out.first && next ? PK.unlockNote(next.id) : null;
      if (note) news.appendChild(el('li', null, el('em', { text: '다음 스테이지' }), note + ' 사용 가능'));
      const hist = Story.hist(res.sid);
      if (hist) news.appendChild(el('li', { class: 'hist' }, el('em', { text: '실제 역사' }), hist));
      if (news.firstChild) body.appendChild(news);
      const last = res.sid === PK.STAGES.length;
      // 장의 마지막 싸움을 이기고 나갈 때는 그 장을 맺는 이야기를 먼저 들려준다
      const leave = (fn) => () => { const sc = Story.afterClear(res.sid); if (sc) Story.play(sc, fn); else fn(); };
      if (last && out.first) foot.push(U.btn('다시 하기', 'ghost', retry), U.btn('엔딩 보기', 'primary big', () => { PK.Stage.quit(); showMap(res.sid); showEnding(); }));
      else foot.push(U.btn('다시 하기', 'ghost', retry), U.btn('지도', 'ghost', leave(() => toMap())), next ? U.btn('다음 스테이지', 'primary big', leave(() => { toMap(next.id); openBriefing(next.id); })) : null);
    } else {
      body.appendChild(el('div', { class: 'res-head' }, el('h2', { class: 'res-title', text: '패배' }), el('p', { class: 'res-sub', text: '웨이브 ' + res.wave + ' / ' + res.waves + '에서 성문이 무너졌습니다.' })));
      if (out.heroes.length) body.appendChild(xpBlock(out));
      const tips = el('ul', { class: 'news' });
      const free = Save.freeStars();
      if (free > 0) tips.appendChild(el('li', null, el('em', { text: '별 ' + free + '개' }), '쓰지 않은 별이 있습니다. 업그레이드를 사면 한결 쉬워집니다.'));
      if (res.diff !== 'easy') tips.appendChild(el('li', null, el('em', { text: '난이도' }), '「쉬움」으로 낮추면 적 체력이 28% 줄어듭니다. 별은 똑같이 받습니다.'));
      tips.appendChild(el('li', null, el('em', { text: '도움말' }), LOSE_TIPS[Math.floor(Math.random() * LOSE_TIPS.length)]));
      body.appendChild(tips);
      foot.push(U.btn('지도', 'ghost', () => toMap()));
      if (free > 0) foot.push(U.btn('업그레이드', 'ghost', () => { toMap(); openUpgrades(); }));
      if (res.diff !== 'easy') foot.push(U.btn('쉬움으로 다시', 'ghost', () => { Save.data.diff = 'easy'; Save.save(); retry(); }));
      foot.push(U.btn('다시 하기', 'primary big', retry));
    }
    U.modal({ cls: 'res', closable: false, body, buttons: foot });
  }
  // 엔딩: 이야기(장면 'ending')를 넘겨 본 뒤 맺음 창
  function showEnding() {
    Save.data.ending = true; Save.save();
    A.play('win');
    Story.play('ending', () => {
      const d = Save.data;
      U.modal({ title: '하나 된 땅에 평화가', cls: 'small ending', closable: false, body: el('div', { class: 'story' },
        el('div', { class: 'ending-row' }, PK.HERO_ORDER.map((h) => R.icon('hero', h, 34))),
        el('p', { text: '끝까지 길목을 지켜 준 세 나라의 무사들과 당신 덕분에, 이 땅은 평화를 되찾았습니다.' }),
        el('div', { class: 'facts' },
          el('span', null, '모은 별 ', el('b', { text: Save.totalStars() + ' / ' + MAX_STARS() })), el('span', null, '플레이 시간 ', el('b', { text: PK.fmtTime(d.playSec) })),
          el('span', null, '쓰러뜨린 적 ', el('b', { text: d.stats.kills }))),
        el('p', { class: 'dim', text: '남은 도전: 모든 스테이지 별 3개, 그리고 「어려움」 난이도. 지나온 이야기는 지도의 「이야기」에서 다시 볼 수 있습니다.' })),
        buttons: [U.btn('지도로 돌아가기', 'primary', () => { U.closeModal(); renderMap(PK.STAGES.length); })] });
    });
  }

  /* ── 업그레이드 ── */
  function openUpgrades(after) { // after: 창을 닫은 뒤 부를 것(출전 준비 창에서 열었을 때)
    const body = el('div', { class: 'upg' });
    const m = U.modal({ title: '업그레이드', cls: 'wide', body, onClose: () => { if (U.screen === 'map') renderMap(0); if (typeof after === 'function') after(); } });
    let sel = null;
    const lvOf = (line) => Save.data.upg[line] || 0;
    function pickDefault() {
      const free = Save.freeStars();
      let best = null;
      for (const line of PK.UPGRADE_ROWS) { const i = lvOf(line), it = PK.UPGRADES[line].items[i]; if (it && it.cost <= free && (!best || it.cost < best.cost)) best = { line, i, cost: it.cost }; }
      if (!best) for (const line of PK.UPGRADE_ROWS) { const i = lvOf(line); if (PK.UPGRADES[line].items[i]) { best = { line, i }; break; } }
      return best || { line: PK.UPGRADE_ROWS[0], i: 4 };
    }
    function draw() {
      const free = Save.freeStars();
      if (!sel) sel = pickDefault();
      body.innerHTML = '';
      // 고른 항목과 구매 단추는 맨 위에 붙박아 둔다 — 낮은 화면(가로 폰)에서도 목록을 내리지 않고 살 수 있다
      const SL = PK.UPGRADES[sel.line], sit = SL.items[sel.i], slv = lvOf(sel.line);
      const det = el('div', { class: 'upg-det', style: '--c:' + SL.color },
        el('span', { class: 'chip chip-star' }, el('i', { class: 'star on' }), el('b', { text: free }), el('span', { text: ' 남은 별' })),
        el('div', { class: 'upg-what' }, el('b', { text: SL.name + ' · ' + sit.name }), el('p', { text: sit.desc })));
      if (sel.i < slv) det.appendChild(el('span', { class: 'dim', text: '보유 중' }));
      else if (sel.i > slv) det.appendChild(el('span', { class: 'dim', text: '앞 단계를 먼저 사야 합니다' }));
      else {
        const b = U.btn('구매  ★' + sit.cost, 'primary', () => { Save.data.upg[sel.line] = slv + 1; Save.save(); A.play('upgrade'); sel = SL.items[slv + 1] ? { line: sel.line, i: slv + 1 } : null; draw(); });
        if (sit.cost > free) { b.disabled = true; b.textContent = '별이 부족합니다 (★' + sit.cost + ')'; }
        det.appendChild(b);
      }
      body.appendChild(el('div', { class: 'upg-pin' }, det));
      for (const line of PK.UPGRADE_ROWS) {
        const L = PK.UPGRADES[line], lv = lvOf(line);
        const row = el('div', { class: 'upg-row', style: '--c:' + L.color }, el('div', { class: 'upg-name' }, el('i', { class: 'swatch' }), el('b', { text: L.name }), el('small', { text: lv + ' / ' + L.items.length })));
        const nodes = el('div', { class: 'upg-nodes' });
        L.items.forEach((it, i) => {
          const state = i < lv ? 'own' : i === lv ? (it.cost <= free ? 'next can' : 'next') : 'far';
          const b = el('button', { class: 'upg-node ' + state + (sel.line === line && sel.i === i ? ' sel' : ''), type: 'button' },
            el('b', { text: it.name }), i < lv ? el('span', { class: 'own-mark', text: '보유' }) : el('span', { class: 'cost' }, el('i', { class: 'star on' }), String(it.cost)));
          b.addEventListener('click', () => { A.play('ui'); sel = { line, i }; draw(); });
          nodes.appendChild(b);
        });
        row.appendChild(nodes);
        body.appendChild(row);
      }
      body.appendChild(el('div', { class: 'upg-foot' },
        el('span', { class: 'dim', text: '스테이지에서 얻은 별로 삽니다. 언제든 되돌려 다시 찍을 수 있습니다.' }),
        Save.spentStars() > 0 ? U.btn('전부 되돌리기', 'ghost sm', () => { Save.data.upg = {}; Save.save(); sel = null; draw(); }) : null));
    }
    draw();
    return m;
  }

  /* ── 영웅 ── */
  function openHeroes() {
    const body = el('div', { class: 'heroes' });
    U.modal({ title: '영웅', cls: 'wide', body, onClose: () => { if (U.screen === 'map') renderMap(0); } });
    const power = Save.mods().hero.power;
    // 이번에 처음 보는 무사에는 '새' 표시를 붙이고, 본 것으로 적어 둔다
    const fresh = PK.HERO_ORDER.filter((id) => Save.heroUnlocked(id) && id !== PK.HERO_ORDER[0] && !Save.data.tips['hero_' + id]);
    for (const id of fresh) Save.data.tips['hero_' + id] = 1;
    if (fresh.length) Save.save();
    let sel = fresh[fresh.length - 1] || Save.data.party[0];
    const place = (id) => Save.data.party.indexOf(id);
    function detail(id) {
      const H = PK.HEROES[id], un = Save.heroUnlocked(id);
      const card = el('div', { class: 'hero-big' + (un ? '' : ' locked') + (place(id) >= 0 ? ' on' : ''), style: '--c:' + H.color });
      card.appendChild(el('div', { class: 'hb-head' }, R.icon('hero', id, 60), el('div', null, el('b', { text: H.name }), el('small', { text: H.from + ' ' + H.rank + ' · ' + H.role }), el('small', { class: 'hb-line', text: H.line }))));
      card.appendChild(el('p', { text: H.desc }));
      if (!un) { card.appendChild(el('p', { class: 'unlock' }, el('em', { text: '합류' }), H.unlockAfter + '번 스테이지를 끝내면 한편이 됩니다. (Lv' + H.startLevel + '에서 시작)')); return card; }
      const lv = Save.heroLevel(id), xp = Save.data.heroXp[id] || 0, lo = PK.HERO_XP[lv - 1], hi = PK.HERO_XP[lv], mul = PK.heroStatMul(lv) * power, b = H.base;
      card.appendChild(el('div', { class: 'xp-top' }, el('b', { text: 'Lv' + lv }), el('span', { text: hi ? '다음 레벨까지 ' + (hi - xp) : '최고 레벨' })));
      card.appendChild(el('div', { class: 'hpbar xpbar' }, el('i', { style: 'width:' + Math.round((hi ? (xp - lo) / (hi - lo) : 1) * 100) + '%' })));
      const atk = b.ranged ? b.ranged.dmg : b.dmg;
      card.appendChild(el('div', { class: 'facts' }, el('span', null, '체력 ', el('b', { text: Math.round(b.hp * mul) })),
        el('span', null, '피해 ', el('b', { text: Math.round(atk[0] * mul) + '–' + Math.round(atk[1] * mul) })), el('span', null, '방어 ', el('b', { text: Math.round(b.armor * 100) + '%' }))));
      card.appendChild(el('p', { class: 'hb-bond lead' }, el('em', { text: '지휘' }), H.lead.text + ' — 전장에 서 있는 동안 아군이 얻습니다.'));
      for (const s of H.skills) {
        card.appendChild(el('div', { class: 'hb-skill' + (lv >= s.lvl ? '' : ' locked') }, PK.Stage.glyph(s.id, H.color, 26),
          el('div', null, el('b', { text: s.name + (lv >= s.lvl ? '' : '  (Lv' + s.lvl + '에 열림)') }), el('small', { text: s.desc + ' · 재사용 ' + s.cd + '초' }))));
      }
      const mates = PK.BONDS.filter((b) => b.ids.indexOf(id) >= 0);
      card.appendChild(el('p', { class: 'hb-bond' }, el('em', { text: '인연' }), mates.map((b) => PK.HEROES[b.ids[0] === id ? b.ids[1] : b.ids[0]].name + '(' + b.name + ')').join(', ') + ' — 함께 출전하면 둘 다 능력 +' + Math.round(PK.BOND_POWER * 100) + '%'));
      const at = place(id), last = Save.data.party.length - 1;
      const pick = at === 0 ? U.btn('먼저 나서는 중', 'ghost') : at > 0 ? U.btn(at + 1 + '번째 → 먼저 나서기', 'primary', () => { Save.setParty(0, id); draw(); })
        : U.btn('출전 명단에 넣기 (' + PK.HEROES[Save.data.party[last]].name + ' 대신)', 'primary', () => { Save.setParty(last, id); draw(); });
      if (at === 0) pick.disabled = true;
      card.appendChild(pick);
      return card;
    }
    function draw() {
      body.innerHTML = '';
      const list = el('div', { class: 'hero-list' });
      const joined = PK.HERO_ORDER.filter((id) => Save.heroUnlocked(id)).length;
      list.appendChild(el('p', { class: 'dim', text: '함께하는 무사 ' + joined + ' / ' + PK.HERO_ORDER.length + ' · 스테이지를 깨 나가면 차례로 합류합니다.' }));
      for (const nation of PK.NATIONS) {
        const grid = el('div', { class: 'hero-pick' });
        for (const id of PK.HERO_ORDER) {
          const H = PK.HEROES[id], un = Save.heroUnlocked(id);
          if (H.from !== nation) continue;
          const b = el('button', { class: 'hp-chip' + (sel === id ? ' on' : '') + (un ? '' : ' locked') + (place(id) >= 0 ? ' out' : ''), type: 'button' }, R.icon('hero', id, 36), el('b', { text: H.name }),
            el('small', { text: un ? 'Lv' + Save.heroLevel(id) : H.unlockAfter + '번 뒤' }), fresh.indexOf(id) >= 0 ? el('em', { text: '새' }) : null);
          b.addEventListener('click', () => { A.play('ui'); sel = id; draw(); });
          grid.appendChild(b);
        }
        list.append(el('h3', { text: nation }), grid);
      }
      list.appendChild(el('p', { class: 'dim', text: '함께 출전한 영웅은 저마다 경험치를 얻고, 남아 있던 영웅도 조금 얻습니다. 처음 깨는 스테이지에서 가장 많이 얻고, 져도 조금은 얻습니다.' }));
      body.append(list, detail(sel));
    }
    draw();
  }

  /* ── 도감 ── */
  const SPEED = (v) => (v < 35 ? '매우 느림' : v < 50 ? '느림' : v < 75 ? '보통' : v < 100 ? '빠름' : '매우 빠름');
  function enemyInfo(id) {
    const t = PK.ENEMIES[id];
    const traits = [];
    if (t.flying) traits.push('비행');
    if (t.unblockable && !t.flying) traits.push('병사 통과');
    if (t.regen) traits.push('재생');
    if (t.heal) traits.push('주변 치유');
    if (t.split) traits.push('쓰러지면 흩어짐');
    if (t.summon) traits.push('지원군 부름');
    if (t.explode) traits.push('쓰러지면 불 번짐');
    if (t.silence) traits.push('연막(탑 멈춤)');
    if (t.frostAura) traits.push('탑 공격 둔화');
    if (t.enrage) traits.push('막판 돌격');
    U.modal({ title: t.name, cls: 'small', body: el('div', { class: 'einfo' },
      el('div', { class: 'einfo-top' }, R.icon('enemy', id, 76), el('div', null, el('p', { class: 'world-tag', text: PK.WORLDS[t.world - 1].name + (t.boss ? ' · 적장' : '') }), el('p', { class: 'lead', text: t.desc }))),
      el('div', { class: 'facts' },
        el('span', null, '체력 ', el('b', { text: t.hp })), el('span', null, '속도 ', el('b', { text: SPEED(t.speed) })),
        el('span', null, '갑옷 ', el('b', { text: Math.round((t.armor || 0) * 100) + '%' })), el('span', null, '법술 저항 ', el('b', { text: Math.round((t.mr || 0) * 100) + '%' })),
        el('span', null, '놓치면 생명 ', el('b', { text: t.boss ? '전부' : '-' + (t.lives || 1) }))),
      traits.length ? el('p', { class: 'traits' }, traits.map((x) => el('em', { text: x }))) : null,
      el('p', { class: 'unlock' }, el('em', { text: '대처' }), t.tip),
      t.boss ? el('p', { class: 'unlock' }, el('em', { text: '일기토' }), Save.data.duels[id] ? '일대일 겨루기에서 ' + Save.data.duels[id] + '번 이겼습니다.' : '영웅으로 일대일 겨루기를 청할 수 있습니다. 이기면 체력이 크게 깎입니다.') : null,
      t.fig ? el('p', { class: 'unlock' }, el('em', { text: '합류' }), '이 적장을 물리치고 ' + PK.HEROES[t.fig].unlockAfter + '번 스테이지를 끝내면 바로 아군 영웅이 됩니다.') : null,
      el('p', { class: 'dim', text: '굵은 은색 테 = 갑옷(화살·돌에 강함) · 하늘색 점선 테 = 법술 저항. 적장은 발밑에 두릅니다.' })) });
  }
  function openCodex(tab) {
    const body = el('div', { class: 'codex' });
    U.modal({ title: '도감', cls: 'wide', body });
    let cur = tab || 'tower';
    const r = Math.round;
    function tierLine(type, i) {
      const b = PK.TOWERS[type].tiers[i];
      if (PK.TOWERS[type].kind === 'barracks') return i + 1 + '단계 · ' + b.cost + '골드 · 병사 체력 ' + b.hp + ' · 피해 ' + b.dmg[0] + '–' + b.dmg[1] + (b.armor ? ' · 방어 ' + r(b.armor * 100) + '%' : '');
      return i + 1 + '단계 · ' + b.cost + '골드 · 피해 ' + b.dmg[0] + '–' + b.dmg[1] + ' · ' + b.cd + '초마다 · 사거리 ' + b.range;
    }
    function draw() {
      body.innerHTML = '';
      const tabs = el('div', { class: 'seg tabs' });
      for (const [id, name] of [['tower', '탑'], ['hero', '무사'], ['enemy', '적군'], ['help', '도움말']]) {
        tabs.appendChild(el('button', { class: 'seg-btn' + (cur === id ? ' on' : ''), type: 'button', onclick: () => { A.play('ui'); cur = id; draw(); } }, el('b', { text: name })));
      }
      body.appendChild(tabs);
      const pane = el('div', { class: 'codex-pane' });
      if (cur === 'tower') {
        for (const type of PK.BUILD_ORDER) {
          const T = PK.TOWERS[type];
          const card = el('div', { class: 'cx-tower', style: '--c:' + T.color }, el('div', { class: 'hb-head' }, R.icon('tower', type, 52), el('div', null, el('b', { text: T.name }), el('small', { text: T.desc }))));
          const ul = el('ul', { class: 'tiers' });
          T.tiers.forEach((_, i) => ul.appendChild(el('li', { text: tierLine(type, i) })));
          card.appendChild(ul);
          for (const sid of T.specs) {
            const S = PK.SPECS[sid], u = PK.UNLOCKS.find((x) => x.specs && x.specs.indexOf(sid) >= 0);
            card.appendChild(el('div', { class: 'hb-skill' }, R.icon('tower', sid, 40), el('div', null, el('b', { text: '특화 · ' + S.name + '  (' + S.cost + '골드)' }), el('small', { text: S.desc + (u ? ' · 스테이지 ' + u.s + '부터' : '') }))));
          }
          pane.appendChild(card);
        }
      } else if (cur === 'hero') {
        pane.appendChild(el('p', { class: 'dim', text: '세 나라의 이름난 왕과 장군 ' + PK.HERO_ORDER.length + '명. 백제·고구려의 무사는 먼저 적장으로 만나고, 물리치면 바로 한편이 됩니다.' }));
        for (const nation of PK.NATIONS) {
          pane.appendChild(el('h3', { text: nation }));
          for (const rank of ['왕', '장군']) for (const id of PK.HERO_ORDER) {
            const H = PK.HEROES[id];
            if (H.from !== nation || H.rank !== rank) continue;
            pane.appendChild(el('div', { class: 'hb-skill cx-hero' }, R.icon('hero', id, 40),
              el('div', null, el('b', { text: H.name + '  · ' + H.rank }), el('small', { text: H.line })),
              el('span', { class: 'cx-join' + (Save.heroUnlocked(id) ? ' in' : ''), text: Save.heroUnlocked(id) ? '합류' : H.unlockAfter + '번 뒤 합류' })));
          }
        }
      } else if (cur === 'enemy') {
        for (const w of PK.WORLDS) {
          pane.appendChild(el('h3', { text: w.name }));
          const grid = el('div', { class: 'en-row' });
          for (const id of PK.ENEMY_ORDER) {
            const t = PK.ENEMIES[id];
            if (t.world !== w.id) continue;
            if (Save.data.seen[id]) {
              const b = el('button', { class: 'en-chip' + (t.boss ? ' boss' : ''), type: 'button' }, R.icon('enemy', id, 40), el('span', { text: t.name }));
              b.addEventListener('click', () => { A.play('ui'); enemyInfo(id); });
              grid.appendChild(b);
            } else grid.appendChild(el('div', { class: 'en-chip unseen' }, el('i', { class: 'qmark', text: '?' }), el('span', { text: '아직 못 만남' })));
          }
          pane.appendChild(grid);
        }
      } else {
        const li = (a, b) => el('li', null, el('b', { text: a }), b);
        pane.appendChild(el('ul', { class: 'help' },
          li('목표', '적이 길 끝의 성문에 닿지 못하게 막습니다. 생명이 0이 되면 패배합니다.'),
          li('탑 짓기', '빈 터(＋)를 눌러 탑을 고릅니다. 지은 탑을 누르면 강화·판매할 수 있습니다. 전투 시작 전에는 판매해도 전액을 돌려받습니다.'),
          li('피해 종류', '화살·돌은 「갑옷」에 막히고, 법사의 법술은 「법술 저항」에 막힙니다. 은색 굵은 테두리는 갑옷, 하늘색 점선 테두리는 법술 저항입니다.'),
          li('병영', '병사가 적을 붙잡아 다른 탑이 때릴 시간을 법니다. 집결지를 옮겨 막을 자리를 정하세요. 공중 적과 자객은 막지 못합니다.'),
          li('조기 호출', '다음 웨이브를 미리 부르면 보너스 골드를 받고, 주문 재사용 시간도 그만큼 줄어듭니다.'),
          li('별', '생명을 90% 이상 남기면 별 3개, 40% 이상이면 2개입니다. 별로 업그레이드를 삽니다. 난이도와 상관없이 똑같이 받습니다.'),
          li('영웅', '「돌격」이면 스스로 적을 찾아 싸우고, 크게 다치면 물러나 추스릅니다. 영웅을 누르고 원하는 곳을 누르면 그 자리를 지킵니다(「수비」). 쓰러져도 15초 뒤 부활합니다. 스테이지를 깨 나가면 세 나라의 무사가 차례로 합류합니다.'),
          li('교대', '영웅은 셋까지 함께 출전하고, 전장에는 한 명만 섭니다. 아래의 작은 얼굴을 누르면 교대합니다. 밖에서 쉬는 영웅은 천천히 회복하고, 영웅이 쓰러지면 다음 영웅이 곧 들어옵니다. 인연이 있는 영웅끼리 함께 나가면 능력이 오릅니다.'),
          li('지휘', '전장에 선 영웅은 아군에게 저마다 다른 지휘 효과를 줍니다. 궁수탑의 피해가 오르기도 하고, 병사가 덜 다치기도 합니다. 교대하면 효과도 바뀌고, 쓰러지면 사라집니다.'),
          li('선봉장', '적장이 없는 싸움에는 가운데쯤에 선봉장이 부대를 이끌고 나옵니다. 놓치면 생명을 3 잃습니다. 일기토에서 이기면 그 자리에서 쓰러지고, 남은 적군도 2초 동안 넋을 잃습니다.'),
          li('돌아간 장수', '백제와 고구려의 마지막 싸움에서는 그 나라에서 온 무사들이 고국 편에 서서 한 명씩 차례로 나옵니다. 놓치면 생명을 3 잃습니다. 일기토에서 이기면 그 자리에서 물러나고(져도 영웅이 쓰러지지는 않습니다), 싸움이 끝나면 모두 돌아옵니다.'),
          li('총출동', '마지막 싸움 기벌포의 마지막 웨이브에는 출전하지 않은 무사도 모두 달려와 길을 따라 싸웁니다. 기술은 쓰지 않고, 쓰러지면 그 싸움에는 돌아오지 않습니다.'),
          li('일기토', '적장이 나타나면 영웅으로 일대일 겨루기를 청할 수 있습니다. 적장의 자세를 보고 수를 고릅니다 — 크게 내리치면 피하기, 곧게 찌르면 막기, 빈틈이 보이면 베기. 세 합 가운데 두 합을 이기면 승리입니다. 이기면 적장의 체력이 크게 깎이고, 인연이 있는 상대라면 더 깎입니다. 지면 영웅의 체력이 절반 깎이고, 한 합도 못 이기면 쓰러집니다.'),
          li('단축키', 'Space 웨이브 호출 · 1/2 주문 · Q/W 영웅 기술 · E 돌격/수비 · 3/4 교대 · D 일기토 · H 영웅 선택 · P 일시정지 · F 배속 · Esc 취소/메뉴')));
      }
      body.appendChild(pane);
    }
    draw();
  }

  /* ── 설정 ── */
  function openSettings() {
    const body = el('div', { class: 'settings' });
    const m = U.modal({ title: '설정', cls: 'small', body });
    function draw() {
      const d = Save.data;
      body.innerHTML = '';
      body.appendChild(el('h3', { text: '소리' }));
      body.appendChild(U.btn(A.isMuted() ? '꺼짐 — 눌러서 켜기' : '켜짐 — 눌러서 끄기', 'ghost wide', () => { PK.setMuted(!A.isMuted()); draw(); }));
      body.appendChild(el('h3', { text: '난이도' }));
      const seg = el('div', { class: 'seg' });
      for (const id in PK.DIFFS) {
        const D = PK.DIFFS[id];
        seg.appendChild(el('button', { class: 'seg-btn d-' + id + (d.diff === id ? ' on' : ''), type: 'button', onclick: () => { A.play('ui'); d.diff = id; Save.save(); draw(); } }, el('span', null, el('b', { text: D.name }), el('small', { text: D.desc }))));
      }
      body.appendChild(seg);
      body.appendChild(el('h3', { text: '기록' }));
      body.appendChild(el('div', { class: 'facts' },
        el('span', null, '플레이 시간 ', el('b', { text: PK.fmtTime(d.playSec) })), el('span', null, '별 ', el('b', { text: Save.totalStars() + ' / ' + MAX_STARS() })),
        el('span', null, '승리 ', el('b', { text: d.stats.wins })), el('span', null, '패배 ', el('b', { text: d.stats.losses })), el('span', null, '처치 ', el('b', { text: d.stats.kills }))));
      body.appendChild(el('h3', { text: '저장' }));
      body.appendChild(U.btn('처음부터 다시 (저장 지우기)', 'danger wide', () => U.confirm('저장 지우기', '모든 진행 상황(별·업그레이드·영웅 레벨)이 사라집니다. 되돌릴 수 없습니다.', '지우기', () => {
        Save.reset(); U.closeAll(); PK.Stage.quit(); showTitle();
      })));
      body.appendChild(el('p', { class: 'dim', text: '진행 상황은 이 기기의 브라우저에 자동으로 저장됩니다.' }));
    }
    draw();
    return m;
  }

  function init() {
    $('#map-home').addEventListener('click', () => { A.play('ui'); showTitle(); });
    $('#nav-story').addEventListener('click', () => { A.play('ui'); Story.open(() => renderMap()); });
    $('#nav-upg').addEventListener('click', () => { A.play('ui'); openUpgrades(); });
    $('#nav-hero').addEventListener('click', () => { A.play('ui'); openHeroes(); });
    $('#nav-codex').addEventListener('click', () => { A.play('ui'); openCodex(); });
    $('#nav-set').addEventListener('click', () => { A.play('ui'); openSettings(); });
  }

  PK.Meta = { init, showTitle, showMap, openBriefing, showResult, showEnding, openUpgrades, openHeroes, openCodex, openSettings, enemyInfo };
})();
