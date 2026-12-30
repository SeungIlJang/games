/*
 * render.js — 캔버스 렌더러. 이미지 파일은 없다: 캐릭터는 src/art.js 의 글자 격자 그림을 찍고, 그림이 없는 것과 탑·효과는 도형으로 그린다.
 *   적·탑은 색이 아니라 "기본 실루엣 + 특징(창·투구·방패·깃발…)"으로 구분된다.
 *   엔진 상태를 읽기만 하고 바꾸지 않는다.
 */
(function () {
  const PK = (window.PK = window.PK || {});
  const R = (PK.Render = {});
  const TAU = Math.PI * 2;
  let cv = null, ctx = null, dpr = 1, k = 1; // k: 논리 좌표(960×600) → 캔버스 픽셀
  let bg = null, scene = null;
  let T = 0, shakeAmt = 0;
  const fx = { stamps: [], parts: [], rings: [], beams: [], floats: [] };

  /* ── 기본 도구 ───────────────────────────────────────────── */
  function shade(hex, amt) {
    const n = parseInt(hex.slice(1), 16);
    const r = PK.clamp((n >> 16) + amt, 0, 255), g = PK.clamp(((n >> 8) & 255) + amt, 0, 255), b = PK.clamp((n & 255) + amt, 0, 255);
    return 'rgb(' + r + ',' + g + ',' + b + ')';
  }
  R.shade = shade;
  function shadow(c, x, y, rx) { c.fillStyle = 'rgba(0,0,0,.28)'; c.beginPath(); c.ellipse(x, y, rx, rx * 0.4, 0, 0, TAU); c.fill(); }
  function rrect(c, x, y, w, h, r) {
    c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
  }
  function poly(c, x, y, r, n, rot) {
    c.beginPath();
    for (let i = 0; i < n; i++) { const a = rot + (TAU * i) / n, px = x + r * Math.cos(a), py = y + r * Math.sin(a); i ? c.lineTo(px, py) : c.moveTo(px, py); }
    c.closePath();
  }
  function starPath(c, x, y, ro, ri, n, rot) {
    c.beginPath();
    for (let i = 0; i < n * 2; i++) { const r = i % 2 ? ri : ro, a = rot + (Math.PI * i) / n, px = x + r * Math.cos(a), py = y + r * Math.sin(a); i ? c.lineTo(px, py) : c.moveTo(px, py); }
    c.closePath();
  }
  function tri(c, x1, y1, x2, y2, x3, y3) { c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.lineTo(x3, y3); c.closePath(); c.fill(); }
  function shapePath(c, shape, x, y, r, face) {
    switch (shape) {
      case 'circle': c.beginPath(); c.arc(x, y, r, 0, TAU); break;
      case 'square': c.beginPath(); c.rect(x - r * 0.9, y - r * 0.9, r * 1.8, r * 1.8); break;
      case 'triangle': poly(c, x, y + r * 0.15, r * 1.25, 3, -Math.PI / 2); break;
      case 'tri': poly(c, x, y + r * 0.1, r * 1.2, 3, -Math.PI / 2); break;
      case 'tridown': poly(c, x, y - r * 0.1, r * 1.25, 3, Math.PI / 2); break;
      case 'diamond': poly(c, x, y, r * 1.15, 4, 0); break;
      case 'pentagon': poly(c, x, y, r * 1.1, 5, -Math.PI / 2); break;
      case 'hexagon': poly(c, x, y, r * 1.06, 6, 0); break;
      case 'octagon': poly(c, x, y, r * 1.04, 8, Math.PI / 8); break;
      case 'star': starPath(c, x, y, r * 1.22, r * 0.56, 5, -Math.PI / 2); break;
      case 'arrow':
        c.beginPath(); c.moveTo(x + face * r * 1.35, y); c.lineTo(x - face * r, y - r); c.lineTo(x - face * r * 0.4, y); c.lineTo(x - face * r, y + r); c.closePath(); break;
      case 'pill': rrect(c, x - r * 0.72, y - r * 1.15, r * 1.44, r * 2.3, r * 0.7); break;
      case 'ghost':
        c.beginPath(); c.arc(x, y - r * 0.2, r, Math.PI, 0); c.lineTo(x + r, y + r); c.lineTo(x + r * 0.5, y + r * 0.55);
        c.lineTo(x, y + r); c.lineTo(x - r * 0.5, y + r * 0.55); c.lineTo(x - r, y + r); c.closePath(); break;
      default: c.beginPath(); c.arc(x, y, r, 0, TAU);
    }
  }
  R.shapePath = shapePath;
  function hpbar(c, x, y, w, frac, h) {
    h = h || 4;
    c.fillStyle = 'rgba(0,0,0,.65)'; c.fillRect(x - 1, y - 1, w + 2, h + 2);
    c.fillStyle = frac > 0.5 ? '#6bd38a' : frac > 0.25 ? '#f0c040' : '#e05a4a';
    c.fillRect(x, y, w * PK.clamp(frac, 0, 1), h);
  }

  /* ── 그림(글자 격자) ───────────────────────────────────────
   * design/ 의 디자인 결과물을 tools/buildart.js 가 src/art.js(PK.ART)로 모은다.
   * 어떤 캐릭터의 그림이 있으면 도형 대신 그 그림을 그리고, 없으면 지금처럼 도형으로 그린다. */
  const DOT = 2; // 그림의 점 하나 = 논리 좌표 2 (굵은 점 — 그림을 심플하게 유지한다)
  const ALLY_K = 1.15; // 총출동으로 달려온 무사는 병사보다 조금 크고, 출전한 영웅보다는 작다
  const HERO_K = 1.5; // 전장의 영웅은 병사보다 한눈에 띄게 1.5배로 키운다(적장은 2배 — enemySprite)
  const sprites = {};
  function sprite(tbl, id) {
    const key = tbl + '.' + id;
    if (key in sprites) return sprites[key];
    const a = PK.ART && PK.ART[tbl] && PK.ART[tbl][id];
    let sp = null;
    if (a && a.rows && a.rows.length) {
      const w = a.rows[0].length, h = a.rows.length, el = document.createElement('canvas');
      el.width = w; el.height = h;
      const c = el.getContext('2d');
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const col = a.pal[a.rows[j][i]]; if (col) { c.fillStyle = col; c.fillRect(i, j, 1, 1); } }
      sp = { cv: el, w: w * DOT, h: h * DOT };
    }
    return (sprites[key] = sp);
  }
  // 발(아래 가운데)을 (x, footY)에 맞춰 그린다. 그림은 오른쪽을 보고 있고, 왼쪽으로 갈 때는 뒤집는다.
  function drawSprite(c, sp, x, footY, face, k) {
    k = k || 1;
    c.save(); c.imageSmoothingEnabled = false; c.translate(x, footY); if (face < 0) c.scale(-1, 1);
    c.drawImage(sp.cv, (-sp.w / 2) * k, -sp.h * k, sp.w * k, sp.h * k); c.restore();
  }
  // 메뉴용 그림: 둘레에 옅은 테를 한 점 두른다. 메뉴의 칸은 거의 검어서, 그대로 넣으면 검은 외곽선과 검은 모자·머리가 배경에 묻힌다.
  const RIM = '#566a83';
  function rimmed(sp) {
    if (sp.rim) return sp.rim;
    const w = sp.cv.width + 2, h = sp.cv.height + 2, el = document.createElement('canvas');
    el.width = w; el.height = h;
    const c = el.getContext('2d');
    for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) c.drawImage(sp.cv, i, j);
    c.globalCompositeOperation = 'source-in'; c.fillStyle = RIM; c.fillRect(0, 0, w, h);
    c.globalCompositeOperation = 'source-over'; c.drawImage(sp.cv, 1, 1);
    return (sp.rim = { cv: el, w: w * DOT, h: h * DOT });
  }
  // 적의 그림. 적장은 무사 크기로 그린 그림을 두 배로 키워 쓴다. 적장으로 선 무사는 따로 그린 그림이 없으면 영웅 그림을 쓴다.
  function enemySprite(t) {
    const own = sprite('enemyPx', t.id);
    if (own) return { sp: own, k: t.boss ? 2 : 1 };
    const hero = t.fig && sprite('unitPx', t.fig);
    return hero ? { sp: hero, k: 2 } : null;
  }

  /* ── 적(백제군 · 고구려군 · 당나라군) ─────────────────────── */
  // 특징(feat)이 몸통 밖으로 얼마나 튀어나오는지 — 체력 막대 위치와 아이콘 크기를 정할 때 쓴다(반지름의 배수)
  const FEAT_TOP = { hat: 1.35, rider: 1.45, pennon: 1.6, helm: 1.8, plume: 1.9, jar: 1.9, tower: 2.0, banner: 2.4, blade: 1.8, spear: 1.6, cap: 1.9, fur: 1.3, feather: 1.7 };
  const FEAT_SIDE = { wings: 2.2, tail: 2.1, flame: 1.7, ram: 1.75, bow: 1.7, daggers: 1.55, spikes: 1.55, aura: 1.75, orbit: 1.7, smoke: 1.75, blade: 1.3, pennon: 1.5 };
  function featExtent(t) {
    if (t.fig) return { top: 1.5, side: 1.45 }; // 무사의 모습(drawFigure)이 차지하는 범위
    let top = 1.2, side = 1.2;
    for (const f of t.feat || []) { if (FEAT_TOP[f] > top) top = FEAT_TOP[f]; if (FEAT_SIDE[f] > side) side = FEAT_SIDE[f]; }
    if (side > top && (t.feat.indexOf('spikes') >= 0 || t.feat.indexOf('aura') >= 0)) top = Math.max(top, side);
    return { top, side };
  }
  // 발밑의 테: 적장으로 선 무사 = 붉은 바닥, 갑옷 = 굵은 강철 테, 법술 저항 = 하늘색 점선 테
  function footMarks(c, e, x, foot, warlord) {
    const rx = e.r * (warlord ? 1.2 : 1.05), ry = e.r * 0.42, armored = e.armor >= 0.3;
    c.beginPath(); c.ellipse(x, foot, rx, ry, 0, 0, TAU);
    if (warlord) { c.fillStyle = 'rgba(224,90,74,.28)'; c.fill(); }
    if (armored || warlord) { c.strokeStyle = armored ? '#d5dbe3' : '#e05a4a'; c.lineWidth = armored ? 1.5 + e.armor * 3 : 2; c.stroke(); }
    if (e.mr >= 0.3) { c.setLineDash([4, 3]); c.strokeStyle = '#8fe9ff'; c.lineWidth = 1.5; c.beginPath(); c.ellipse(x, foot, rx + 4, ry + 3, 0, 0, TAU); c.stroke(); c.setLineDash([]); }
  }
  function flame(c, x, y, s, time, ph) {
    const f = 1 + Math.sin(time * 14 + ph) * 0.18;
    c.fillStyle = '#ff8a2a'; tri(c, x - s * 0.55, y, x + s * 0.55, y, x, y - s * 1.5 * f);
    c.fillStyle = '#ffe08a'; tri(c, x - s * 0.28, y, x + s * 0.28, y, x, y - s * 0.8 * f);
  }
  function drawEnemyShape(c, e, x, y, time, icon) {
    const t = e.t, r = e.r, ph = (e.id || 0) * 1.7, face = e.face || 1, feat = t.feat || [];
    const has = (f) => feat.indexOf(f) >= 0;
    const dark = shade(t.color, -55), lite = shade(t.color, 55);
    // 머리 꼭대기 높이(모자·투구·깃털을 얹는 곳)
    const topY = y - r * (t.shape === 'triangle' ? 0.72 : t.shape === 'star' ? 0.78 : t.shape === 'pill' ? 1.1 : 0.9);
    const halfW = r * (t.shape === 'pill' ? 0.72 : 0.85);
    const STEEL = '#c3cbd6', WOOD = '#6b4a2a';

    /* 몸통 뒤에 그리는 것 */
    if (has('aura')) { const p = 1 + Math.sin(time * 3) * 0.08; c.fillStyle = 'rgba(210,70,50,.2)'; c.beginPath(); c.arc(x, y, r * 1.7 * p, 0, TAU); c.fill(); }
    if (has('ring')) { const p = (time * 0.7 + ph) % 1; c.strokeStyle = 'rgba(80,230,200,' + (0.7 * (1 - p)) + ')'; c.lineWidth = 2; c.beginPath(); c.arc(x, y, r * (1.1 + p * 0.9), 0, TAU); c.stroke(); }
    if (has('wings')) {
      const fl = icon ? 0.3 : Math.sin(time * 16 + ph) * 0.55;
      c.fillStyle = dark;
      for (const s of [-1, 1]) { c.save(); c.translate(x, y); c.scale(s, 1); c.rotate(-fl); tri(c, r * 0.5, -r * 0.2, r * 2.1, -r * 0.9, r * 1.3, r * 0.5); c.restore(); }
    }
    if (has('tail')) { // 연 꼬리: 리본이 달린 줄
      const w = icon ? 0 : Math.sin(time * 6 + ph) * r * 0.18;
      c.strokeStyle = '#f1e2c0'; c.lineWidth = 2; c.beginPath(); c.moveTo(x, y + r * 1.05); c.quadraticCurveTo(x - face * r * 0.9, y + r * 1.5 + w, x - face * r * 1.9, y + r * 1.1 - w); c.stroke();
      c.fillStyle = '#f1e2c0'; for (const q of [0.45, 0.8]) { const bx = x - face * r * 1.9 * q, by = y + r * (1.05 + 0.42 * Math.sin(q * Math.PI)) + w * q; tri(c, bx, by - r * 0.22, bx, by + r * 0.22, bx - face * r * 0.3, by); }
    }
    if (has('flame')) flame(c, x - face * r * 1.15, y + r * 0.45, r * 0.55, time, ph);
    if (has('spikes')) { c.fillStyle = STEEL; for (let i = 0; i < 8; i++) { const a = (TAU * i) / 8 + time * 0.4; tri(c, x + Math.cos(a - 0.2) * r, y + Math.sin(a - 0.2) * r, x + Math.cos(a + 0.2) * r, y + Math.sin(a + 0.2) * r, x + Math.cos(a) * r * 1.5, y + Math.sin(a) * r * 1.5); } }
    if (has('banner')) { // 등 뒤에 세운 큰 깃발
      const bx = x - face * halfW * 0.55, by = topY - r * 1.45, w = icon ? 0 : Math.sin(time * 5 + ph) * r * 0.12;
      c.strokeStyle = WOOD; c.lineWidth = Math.max(2, r * 0.14); c.beginPath(); c.moveTo(bx, y + r * 0.3); c.lineTo(bx, by); c.stroke();
      c.fillStyle = '#e9c84a'; c.beginPath(); c.moveTo(bx, by); c.lineTo(bx - face * r * 1.05, by + r * 0.12 + w); c.lineTo(bx - face * r * 1.05, by + r * 0.82 + w); c.lineTo(bx, by + r * 0.7); c.closePath(); c.fill();
      c.strokeStyle = '#b8322a'; c.lineWidth = Math.max(1.5, r * 0.11); c.beginPath(); c.moveTo(bx - face * r * 0.2, by + r * 0.38); c.lineTo(bx - face * r * 0.85, by + r * 0.47 + w); c.stroke();
    }
    if (has('pennon')) { // 말 탄 척후의 작은 삼각 깃발
      const bx = x - face * r * 0.55, by = y - r * 1.5;
      c.strokeStyle = WOOD; c.lineWidth = 1.5; c.beginPath(); c.moveTo(bx, y - r * 0.2); c.lineTo(bx, by); c.stroke();
      c.fillStyle = '#e9c84a'; tri(c, bx, by, bx - face * r * 0.9, by + r * 0.25, bx, by + r * 0.5);
    }
    if (has('tower')) { // 공성탑: 몸통 위로 솟은 망루
      const w = r * 0.62, h = r * 1.0, ty = y - r * 0.85;
      c.fillStyle = shade(t.color, -20); c.fillRect(x - w, ty - h, w * 2, h + 2);
      c.fillStyle = dark; for (const s of [-1, 0, 1]) c.fillRect(x + s * w * 0.72 - w * 0.2, ty - h - r * 0.22, w * 0.4, r * 0.24);
      c.fillStyle = '#1e1a16'; c.fillRect(x - w * 0.28, ty - h * 0.72, w * 0.56, h * 0.42);
    }
    if (has('wheels')) { for (const s of [-1, 1]) { c.fillStyle = '#2a2420'; c.beginPath(); c.arc(x + s * r * 0.58, y + r * 0.88, r * 0.3, 0, TAU); c.fill(); c.fillStyle = '#8a7a66'; c.beginPath(); c.arc(x + s * r * 0.58, y + r * 0.88, r * 0.1, 0, TAU); c.fill(); } }

    /* 몸통 */
    const fig = t.fig && PK.HEROES[t.fig];
    if (fig) {
      // 적장으로 선 무사: 그 무사의 모습을 크게 그린다. 발밑의 붉은 테가 적임을 알리고,
      // 갑옷(굵은 강철 테)·법술 저항(하늘색 점선 테)도 발밑에 두른다.
      footMarks(c, e, x, y + r * 0.92, true);
      drawFigure(c, fig, x, y - r * 0.08, r * 0.8, face, 0);
    } else {
    c.fillStyle = t.color; shapePath(c, t.shape, x, y, r, face);
    if (t.shape === 'ghost') c.globalAlpha = 0.78;
    c.fill(); c.globalAlpha = 1;
    // 테두리: 갑옷 = 굵은 강철 테, 법술 저항 = 하늘색 점선 테
    shapePath(c, t.shape, x, y, r, face);
    if (e.armor >= 0.3) { c.strokeStyle = '#d5dbe3'; c.lineWidth = 1.5 + e.armor * 3; c.stroke(); }
    else { c.strokeStyle = dark; c.lineWidth = 1.5; c.stroke(); }
    if (e.mr >= 0.3) { shapePath(c, t.shape, x, y, r + 3, face); c.setLineDash([4, 3]); c.strokeStyle = '#8fe9ff'; c.lineWidth = 1.5; c.stroke(); c.setLineDash([]); }
    }

    /* 몸통 위에 그리는 것 */
    if (has('plates')) { // 맞댄 방패 무늬
      c.strokeStyle = lite; c.lineWidth = 1.5;
      for (let i = 0; i < 6; i++) { const a = (TAU * i) / 6; c.beginPath(); c.moveTo(x + Math.cos(a) * r * 0.3, y + Math.sin(a) * r * 0.3); c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); c.stroke(); }
      poly(c, x, y, r * 0.32, 6, 0); c.fillStyle = dark; c.fill(); c.stroke();
    }
    if (has('spars')) { c.strokeStyle = dark; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x, y - r * 1.1); c.lineTo(x, y + r * 1.1); c.moveTo(x - r * 1.1, y); c.lineTo(x + r * 1.1, y); c.stroke(); }
    if (has('talisman')) { // 부적: 붉은 글씨가 적힌 누런 종이
      for (const s of [-1, 0, 1]) {
        const tx = x + s * r * 0.5 - r * 0.17, ty = y + r * 0.12 + Math.abs(s) * r * 0.08;
        c.fillStyle = '#f6e9a8'; c.fillRect(tx, ty, r * 0.34, r * 0.72); c.strokeStyle = '#8a6d1a'; c.lineWidth = 0.8; c.strokeRect(tx, ty, r * 0.34, r * 0.72);
        c.strokeStyle = '#c8372d'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(tx + r * 0.17, ty + r * 0.12); c.lineTo(tx + r * 0.17, ty + r * 0.58); c.stroke();
      }
    }
    if (has('shield')) { c.fillStyle = '#e3e9f0'; rrect(c, x + face * r * 0.55 - r * 0.28, y - r * 0.95, r * 0.56, r * 1.9, 3); c.fill(); c.strokeStyle = '#7c8794'; c.lineWidth = 1.5; c.stroke(); }
    if (has('ram')) { // 충차: 앞으로 내민 통나무와 쇠머리
      c.fillStyle = WOOD; rrect(c, x - face * r * 0.2 + (face < 0 ? -r * 1.55 : 0), y - r * 0.05, r * 1.55, r * 0.44, r * 0.12); c.fill();
      c.fillStyle = '#3a3f48'; c.beginPath(); c.arc(x + face * r * 1.42, y + r * 0.17, r * 0.3, 0, TAU); c.fill();
      c.strokeStyle = dark; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x - r * 0.9, y - r * 0.45); c.lineTo(x + r * 0.9, y - r * 0.45); c.stroke();
    }
    if (has('beak')) { c.fillStyle = '#f2b441'; tri(c, x + face * r * 0.7, y - r * 0.25, x + face * r * 0.7, y + r * 0.25, x + face * r * 1.5, y); }
    if (has('visor')) { c.strokeStyle = '#ff5a4a'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(x - r * 0.55, y - r * 0.15); c.lineTo(x + r * 0.55, y - r * 0.15); c.stroke(); }
    else if (!fig && !has('noface') && t.shape !== 'arrow') {
      const ex = r * 0.3, ey = y - r * 0.18, es = Math.max(1.4, r * 0.17), gz = face * r * 0.1;
      c.fillStyle = t.shape === 'ghost' ? '#f4e9c9' : '#15191e'; c.beginPath(); c.arc(x - ex + gz, ey, es, 0, TAU); c.arc(x + ex + gz, ey, es, 0, TAU); c.fill();
    }
    if (!fig && t.shape === 'arrow') { c.fillStyle = '#15191e'; c.beginPath(); c.arc(x + face * r * 0.45, y - r * 0.2, 1.6, 0, TAU); c.fill(); }
    if (has('rider')) { const rc = t.rider || '#c8553d'; c.fillStyle = rc; c.beginPath(); c.arc(x - face * r * 0.2, y - r * 0.8, r * 0.42, 0, TAU); c.fill(); c.strokeStyle = shade(rc, -70); c.lineWidth = 1; c.stroke(); c.fillStyle = '#2b2f38'; c.beginPath(); c.arc(x - face * r * 0.2, y - r * 0.9, r * 0.42, Math.PI, 0); c.fill(); }
    if (has('hat')) { // 전립: 챙과 둥근 꼭지
      c.fillStyle = '#2b2f38'; c.fillRect(x - halfW * 0.95, topY - r * 0.1, halfW * 1.9, r * 0.22);
      c.beginPath(); c.arc(x, topY - r * 0.08, r * 0.42, Math.PI, 0); c.fill();
    }
    if (has('cap')) { c.fillStyle = '#20232b'; c.fillRect(x - r * 0.3, topY - r * 0.95, r * 0.6, r * 0.95); c.fillRect(x - r * 0.55, topY - r * 0.08, r * 1.1, r * 0.2); }
    if (has('helm')) { // 쇠 투구와 붉은 술
      c.fillStyle = STEEL; c.beginPath(); c.ellipse(x, topY + r * 0.28, halfW * 0.86, r * 0.7, 0, Math.PI, 0); c.fill(); c.strokeStyle = '#6d7785'; c.lineWidth = 1; c.stroke();
      c.fillStyle = '#d8402f'; tri(c, x - r * 0.14, topY - r * 0.4, x + r * 0.14, topY - r * 0.4, x - face * r * 0.3, topY - r * 0.9);
    }
    if (has('feather')) { // 고구려의 조우관: 머리에 꽂은 새 깃 두 가닥
      c.strokeStyle = '#f5ecd0'; c.lineCap = 'round'; c.lineWidth = Math.max(1.6, r * 0.15);
      for (const sd of [-1, 1]) { c.beginPath(); c.moveTo(x + sd * r * 0.15, topY + r * 0.05); c.lineTo(x + sd * r * 0.55, topY - r * 0.75); c.stroke(); }
      c.lineCap = 'butt';
    }
    if (has('fur')) { c.fillStyle = '#eadfc6'; for (const s of [-1, 0, 1]) { c.beginPath(); c.arc(x + s * halfW * 0.62, topY + r * 0.08 + Math.abs(s) * r * 0.1, halfW * 0.4, 0, TAU); c.fill(); } }
    if (has('jar')) { // 등에 진 기름 항아리
      const jx = x - face * r * 0.25, jy = topY - r * 0.3;
      c.fillStyle = '#5a3a22'; c.beginPath(); c.arc(jx, jy, r * 0.55, 0, TAU); c.fill(); c.strokeStyle = '#2f1e12'; c.lineWidth = 1; c.stroke();
      flame(c, jx, jy - r * 0.42, r * 0.42, time, ph);
    }
    if (has('plume')) { // 장수의 투구: 금빛 투구에 긴 꿩 깃 두 가닥
      c.fillStyle = '#e0b23a'; c.beginPath(); c.ellipse(x, topY, r * 0.5, r * 0.36, 0, Math.PI, 0); c.fill(); c.strokeStyle = '#8a6d1a'; c.lineWidth = 1; c.stroke();
      c.lineCap = 'round'; c.strokeStyle = '#f5ecd0'; c.lineWidth = Math.max(2, r * 0.13);
      for (const s of [-1, 1]) { c.beginPath(); c.moveTo(x + s * r * 0.18, topY - r * 0.3); c.quadraticCurveTo(x + s * r * 0.3, topY - r * 0.95, x + s * r * 0.95, topY - r * 1.05); c.stroke(); }
      c.lineCap = 'butt'; c.fillStyle = '#d8402f'; c.beginPath(); c.arc(x, topY - r * 0.36, r * 0.13, 0, TAU); c.fill();
    }
    if (has('spear')) { // 앞으로 비껴 든 창
      c.strokeStyle = WOOD; c.lineWidth = Math.max(1.5, r * 0.13); c.beginPath(); c.moveTo(x + face * r * 0.25, y + r * 0.85); c.lineTo(x + face * r * 0.95, y - r * 1.2); c.stroke();
      c.fillStyle = STEEL; tri(c, x + face * r * 0.8, y - r * 1.15, x + face * r * 1.1, y - r * 1.2, x + face * r * 1.08, y - r * 1.62);
    }
    if (has('blade')) { // 맥도: 긴 자루 끝의 넓고 긴 칼날
      const bx = x + face * r * 0.95;
      c.strokeStyle = WOOD; c.lineWidth = Math.max(2, r * 0.13); c.beginPath(); c.moveTo(bx, y + r * 0.9); c.lineTo(bx, y - r * 0.55); c.stroke();
      c.fillStyle = STEEL; c.beginPath(); c.moveTo(bx - face * r * 0.1, y - r * 0.5); c.lineTo(bx + face * r * 0.28, y - r * 0.55); c.lineTo(bx + face * r * 0.3, y - r * 1.45); c.lineTo(bx - face * r * 0.1, y - r * 1.78); c.closePath(); c.fill(); c.strokeStyle = '#6d7785'; c.lineWidth = 1; c.stroke();
    }
    if (has('daggers')) { c.strokeStyle = STEEL; c.lineWidth = 1.8; c.lineCap = 'round'; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(x + face * r * 0.6, y + s * r * 0.25); c.lineTo(x + face * r * 1.5, y + s * r * 0.7); c.stroke(); } c.lineCap = 'butt'; }
    if (has('bow')) { // 큰 활
      const bx = x + face * r * 0.62, a = 1.05;
      c.strokeStyle = '#8a5a2a'; c.lineWidth = Math.max(2.5, r * 0.11); c.beginPath(); c.arc(bx, y + r * 0.1, r * 0.95, face > 0 ? -a : Math.PI - a, face > 0 ? a : Math.PI + a); c.stroke();
      c.strokeStyle = '#f1ead8'; c.lineWidth = 1; c.beginPath(); c.moveTo(bx + face * Math.cos(a) * r * 0.95, y + r * 0.1 - Math.sin(a) * r * 0.95); c.lineTo(bx + face * Math.cos(a) * r * 0.95, y + r * 0.1 + Math.sin(a) * r * 0.95); c.stroke();
    }
    if (has('orbit')) { c.fillStyle = lite; for (let i = 0; i < 2; i++) { const a = time * 3 + ph + i * Math.PI; c.beginPath(); c.arc(x + Math.cos(a) * r * 1.55, y + Math.sin(a) * r * 0.9, 2.6, 0, TAU); c.fill(); } }
    if (has('smoke')) { c.fillStyle = 'rgba(200,205,212,.5)'; for (let i = 0; i < 3; i++) { const a = time * 0.9 + ph + (i * TAU) / 3; c.beginPath(); c.arc(x + Math.cos(a) * r * 1.4, y + r * 0.35 + Math.sin(a) * r * 0.45, r * (0.24 + 0.05 * i), 0, TAU); c.fill(); } }

  }
  function drawEnemy(c, e, time, icon) {
    const t = e.t, r = e.r, ph = (e.id || 0) * 1.7, face = e.face || 1;
    const stunned = e.stunT > 0;
    let x = e.x, y = e.y;
    if (!icon) shadow(c, x, y + r * 0.95, r * (t.flying ? 0.75 : 0.95));
    if (t.flying) { if (!icon) y -= 14 + (stunned ? 0 : Math.sin(time * 4 + ph) * 2); }
    else if (!icon && !stunned && !e.blockedBy) y -= Math.abs(Math.sin(time * (t.speed / 16) + ph)) * 1.8;
    // 막아선 병사·영웅을 칠 때마다 그쪽으로 몸을 내밀었다가 돌아온다(공격 직후 0.2초)
    const foe = e.blockedBy;
    if (!icon && foe && !foe.dead && !stunned && e.dmgMax > 0) {
      const since = e.cd - e.atkT;
      if (since >= 0 && since < 0.2) x += (foe.x >= e.x ? 1 : -1) * Math.sin((since / 0.2) * Math.PI) * (e.boss ? 5 : 3);
    }
    const es = enemySprite(t), spr = es && es.sp, sk = es ? es.k * (e.captain && !e.back ? 1.45 : 1) : 1; // 선봉장은 같은 병과의 그림을 더 크게 그린다(돌아간 장수는 적장 그림 그대로)
    if (e.captain) captainFlag(c, x - face * r * 0.9, y + r * 0.9, r, face, time, scene ? scene.world : 1);
    if (spr) {
      // 그림일 때는 갑옷·법술 저항을 발밑의 테로 알린다. 적장으로 선 무사는 영웅과 같은 그림이라 붉은 바닥으로 가른다.
      const foot = y + r * 0.95;
      footMarks(c, e, x, foot - 1, !!t.fig || !!e.captain);
      drawSprite(c, spr, x, foot, face, sk);
    } else drawEnemyShape(c, e, x, y, time, icon);
    if (icon) return;
    // 상태 표시
    if (e.slowT > 0) { c.strokeStyle = 'rgba(120,210,255,.9)'; c.lineWidth = 2; c.beginPath(); c.arc(x, y, r + 5, 0, TAU); c.stroke(); }
    if (e.dotT > 0 && e.dotSpread) flame(c, x, y - r * 0.6, r * 0.9, time, ph); // 불이 붙었다
    else if (e.dotT > 0) { c.fillStyle = '#7ee06a'; for (let i = 0; i < 3; i++) { const a = time * 4 + i * 2.1; c.beginPath(); c.arc(x + Math.cos(a) * r * 0.8, y - r - 3 - ((time * 12 + i * 5) % 8), 1.8, 0, TAU); c.fill(); } }
    if (e.vulnT > 0) { c.strokeStyle = '#c084fc'; c.lineWidth = 2; c.beginPath(); c.moveTo(x - 5, y - r - 6); c.lineTo(x, y - r - 1); c.lineTo(x + 5, y - r - 6); c.stroke(); }
    if (e.fearT > 0) { c.fillStyle = '#dff1ff'; for (const s of [-1, 1]) { c.beginPath(); c.ellipse(x + s * r * 0.9, y - r - 5 - Math.abs(Math.sin(time * 9 + s)) * 3, 1.8, 3.2, s * 0.5, 0, TAU); c.fill(); } } // 겁에 질려 땀이 튄다
    if (e.weakT > 0) { c.strokeStyle = '#9fb4c9'; c.lineWidth = 2.4; c.beginPath(); c.moveTo(x + r + 3, y - r * 0.6); c.lineTo(x + r + 3, y + r * 0.5); c.moveTo(x + r - 1, y + r * 0.1); c.lineTo(x + r + 3, y + r * 0.6); c.lineTo(x + r + 7, y + r * 0.1); c.stroke(); } // 기가 꺾여 공격이 약하다
    if (stunned) { c.fillStyle = '#ffe14d'; for (let i = 0; i < 3; i++) { const a = time * 5 + (i * TAU) / 3; starPath(c, x + Math.cos(a) * r * 0.9, y - r - 7 + Math.sin(a) * 2, 3.4, 1.5, 4, 0); c.fill(); } }
    if (e.enraged) { c.strokeStyle = 'rgba(255,70,50,' + (0.5 + Math.sin(time * 10) * 0.3) + ')'; c.lineWidth = 3; c.beginPath(); c.arc(x, y, r + 7, 0, TAU); c.stroke(); }
    const top = y - (spr ? spr.h * sk - r * 0.95 : r * featExtent(t).top) - 5;
    if (e.captain) { // 선봉장과 돌아간 장수는 이름과 체력을 늘 보인다
      const by = Math.max(top, 26);
      hpbar(c, x - 20, by, 40, e.hp / e.hpMax, 5);
      c.font = 'bold 11px sans-serif'; c.textAlign = 'center'; c.lineWidth = 3; c.strokeStyle = 'rgba(0,0,0,.7)'; c.strokeText(e.name, x, by - 4); c.fillStyle = '#ffd98a'; c.fillText(e.name, x, by - 4);
    } else if (!e.boss && e.hp < e.hpMax) hpbar(c, x - r, top, r * 2, e.hp / e.hpMax);
  }
  // 선봉장이 등에 진 부대 깃발. 나라(장)마다 빛깔이 다르다
  function captainFlag(c, x, foot, r, face, time, world) {
    const h = r * 4.2, w = r * 1.5, wave = Math.sin(time * 5) * r * 0.12, y = foot - h;
    c.strokeStyle = '#3a2a1c'; c.lineWidth = 2.4; c.beginPath(); c.moveTo(x, foot - r * 0.4); c.lineTo(x, y); c.stroke();
    c.fillStyle = ['#7a4fb0', '#7a4fb0', '#b0672a', '#b23a2e', '#8e2a24'][world] || '#b23a2e';
    c.beginPath(); c.moveTo(x, y); c.lineTo(x - face * w, y + r * 0.28 + wave); c.lineTo(x - face * w * 0.72, y + r * 0.6 + wave); c.lineTo(x - face * w, y + r * 0.95 + wave); c.lineTo(x, y + r * 1.2); c.closePath(); c.fill();
    c.fillStyle = '#ffd98a'; c.beginPath(); c.arc(x, y - 1.5, 2.6, 0, TAU); c.fill();
  }

  /* ── 탑(통일신라)──────────────────────────────────────── */
  function drawTowerShape(c, t, time, icon) {
    const x = t.x, y = t.y, col = t.color, lv = t.level, type = t.spec || t.type;
    const dark = shade(col, -60), lite = shade(col, 60);
    const rec = t.fireT > 0 ? (t.fireT / 0.16) * 4 : 0, aim = t.aim == null ? -Math.PI / 2 : t.aim;
    const WOOD = '#8a5f34', WOODD = '#5c3d1f', STONE = '#8d939c';
    // 받침대
    c.fillStyle = '#39414c'; c.beginPath(); c.ellipse(x, y + 7, 18, 10, 0, 0, TAU); c.fill();
    c.fillStyle = '#566170'; rrect(c, x - 15, y - 5, 30, 13, 5); c.fill();
    c.fillStyle = '#6f7b8c'; c.beginPath(); c.ellipse(x, y - 5, 15, 8, 0, 0, TAU); c.fill();
    const ty = y - 11, g = 1 + (Math.min(lv, 3) - 1) * 0.08;
    const pointer = (fn) => { c.save(); c.translate(x, ty); c.rotate(aim); c.translate(-rec, 0); fn(); c.restore(); };

    if (type === 'arrow') { // 궁수탑: 네모 망루와 화살촉
      c.fillStyle = col; rrect(c, x - 10 * g, ty - 10 * g, 20 * g, 20 * g, 4); c.fill(); c.strokeStyle = dark; c.lineWidth = 1.5; c.stroke();
      pointer(() => { c.fillStyle = '#f4f7fb'; tri(c, 12 * g, 0, -5, -6 * g, -5, 6 * g); });
    } else if (type === 'sniper') { // 천보노: 긴 쇠뇌 틀과 가로로 벌어진 활대
      c.fillStyle = col; rrect(c, x - 10, ty - 10, 20, 20, 4); c.fill(); c.strokeStyle = dark; c.lineWidth = 1.5; c.stroke();
      pointer(() => {
        c.strokeStyle = WOOD; c.lineWidth = 4; c.beginPath(); c.moveTo(-8, 0); c.lineTo(18, 0); c.stroke();
        c.strokeStyle = '#e9d3a6'; c.lineWidth = 3; c.beginPath(); c.moveTo(8, -13); c.quadraticCurveTo(19, 0, 8, 13); c.stroke();
        c.strokeStyle = '#f4f7fb'; c.lineWidth = 1; c.beginPath(); c.moveTo(8, -13); c.lineTo(-2, 0); c.lineTo(8, 13); c.stroke();
        c.fillStyle = '#f4f7fb'; tri(c, 26, 0, 17, -3.5, 17, 3.5);
      });
    } else if (type === 'rapid') { // 맥궁대: 나란한 화살촉 둘
      c.fillStyle = col; rrect(c, x - 11, ty - 11, 22, 22, 4); c.fill(); c.strokeStyle = dark; c.lineWidth = 1.5; c.stroke();
      pointer(() => { c.fillStyle = '#f4f7fb'; tri(c, 13, -5, -3, -10, -3, 0); tri(c, 13, 5, -3, 0, -3, 10); });
    } else if (type === 'mage') { // 법사탑: 법륜과 그 둘레를 도는 염주
      c.fillStyle = col; c.beginPath(); c.arc(x, ty, 11 * g, 0, TAU); c.fill(); c.strokeStyle = dark; c.lineWidth = 1.5; c.stroke();
      c.strokeStyle = lite; c.lineWidth = 1.5; c.beginPath(); c.arc(x, ty, 6.5 * g, 0, TAU); c.stroke();
      for (let i = 0; i < 4; i++) { const a = (Math.PI * i) / 4 + time * 0.4; c.beginPath(); c.moveTo(x - Math.cos(a) * 6.5 * g, ty - Math.sin(a) * 6.5 * g); c.lineTo(x + Math.cos(a) * 6.5 * g, ty + Math.sin(a) * 6.5 * g); c.stroke(); }
      for (let i = 0; i < lv; i++) { const a = time * 2 + (TAU * i) / lv; c.fillStyle = '#fff'; c.beginPath(); c.arc(x + Math.cos(a) * 15, ty + Math.sin(a) * 7, 2, 0, TAU); c.fill(); }
    } else if (type === 'arcane') { // 사천왕단: 네 방위를 가리키는 네 갈래 별
      const p = 1 + Math.sin(time * 3) * 0.1;
      c.fillStyle = 'rgba(170,110,255,.25)'; c.beginPath(); c.arc(x, ty, 19 * p, 0, TAU); c.fill();
      c.fillStyle = col; starPath(c, x, ty, 16, 6, 4, -Math.PI / 2 + time * 0.5); c.fill(); c.strokeStyle = '#e6d6ff'; c.lineWidth = 1.5; c.stroke();
      c.fillStyle = '#fff'; c.beginPath(); c.arc(x, ty, 3.5, 0, TAU); c.fill();
    } else if (type === 'frost') { // 향로단: 산 모양 뚜껑의 금동 향로와 푸른 연기
      c.fillStyle = '#d9a441'; c.beginPath(); c.arc(x, ty + 1, 10, 0, Math.PI); c.closePath(); c.fill(); c.strokeStyle = '#8a6420'; c.lineWidth = 1.5; c.stroke();
      c.fillStyle = '#e9bd5c'; tri(c, x - 9, ty + 1, x + 9, ty + 1, x, ty - 12); c.strokeStyle = '#8a6420'; c.stroke();
      c.fillStyle = '#8a6420'; c.fillRect(x - 3, ty + 10, 6, 3);
      c.strokeStyle = col; c.lineWidth = 2; c.lineCap = 'round';
      for (const s of [-1, 1]) { const w = icon ? 0 : Math.sin(time * 3 + s) * 2; c.beginPath(); c.moveTo(x + s * 3, ty - 11); c.quadraticCurveTo(x + s * 9 + w, ty - 17, x + s * 4 - w, ty - 23); c.stroke(); }
      c.lineCap = 'butt';
    } else if (type === 'bomb') { // 투석기: 육각 받침, 돌을 얹은 팔과 뒤쪽 추
      c.fillStyle = col; poly(c, x, ty, 12 * g, 6, 0); c.fill(); c.strokeStyle = dark; c.lineWidth = 1.5; c.stroke();
      pointer(() => {
        c.strokeStyle = WOODD; c.lineWidth = 4; c.beginPath(); c.moveTo(-8, 0); c.lineTo(15 * g, 0); c.stroke();
        c.fillStyle = WOODD; c.fillRect(-12, -4, 6, 8);
        c.fillStyle = STONE; c.beginPath(); c.arc(16 * g, 0, 4.2, 0, TAU); c.fill();
      });
    } else if (type === 'bertha') { // 벽력 투석기: 굵은 팔, 큰 돌, 무거운 추
      c.fillStyle = col; c.beginPath(); c.arc(x, ty, 14, 0, TAU); c.fill(); c.strokeStyle = dark; c.lineWidth = 2; c.stroke();
      pointer(() => {
        c.strokeStyle = '#3d2a17'; c.lineWidth = 6; c.beginPath(); c.moveTo(-10, 0); c.lineTo(20, 0); c.stroke();
        c.fillStyle = '#3d2a17'; c.fillRect(-17, -7, 9, 14);
        c.fillStyle = STONE; c.beginPath(); c.arc(22, 0, 7, 0, TAU); c.fill(); c.strokeStyle = '#5b616b'; c.lineWidth = 1; c.stroke();
      });
    } else if (type === 'tesla') { // 천둥북: 받침 위의 큰북과 북채, 번지는 소리
      c.strokeStyle = WOODD; c.lineWidth = 3; c.beginPath(); c.moveTo(x - 8, ty + 9); c.lineTo(x - 4, ty - 2); c.moveTo(x + 8, ty + 9); c.lineTo(x + 4, ty - 2); c.stroke();
      c.fillStyle = col; c.beginPath(); c.arc(x, ty - 7, 10.5, 0, TAU); c.fill(); c.strokeStyle = '#7a2e22'; c.lineWidth = 3; c.stroke();
      c.fillStyle = '#7a2e22'; c.beginPath(); c.arc(x, ty - 7, 3, 0, TAU); c.fill();
      c.strokeStyle = '#f4f7fb'; c.lineWidth = 2; c.lineCap = 'round'; c.beginPath(); c.moveTo(x + 7, ty - 14); c.lineTo(x + 15, ty - 22); c.stroke(); c.lineCap = 'butt';
      if (!icon) { const q = (time * 1.6) % 1; c.strokeStyle = 'rgba(255,245,160,' + (0.8 * (1 - q)) + ')'; c.lineWidth = 1.5; for (const s of [-1, 1]) { c.beginPath(); c.arc(x, ty - 7, 13 + q * 8, s > 0 ? -0.6 : Math.PI - 0.6, s > 0 ? 0.6 : Math.PI + 0.6); c.stroke(); } }
    } else {
      // 병영 계열: 막사 모양
      c.fillStyle = col; rrect(c, x - 11, ty - 5, 22, 15, 2); c.fill(); c.strokeStyle = dark; c.lineWidth = 1.5; c.stroke();
      c.fillStyle = dark; tri(c, x - 14, ty - 4, x + 14, ty - 4, x, ty - 17);
      c.fillStyle = '#2a2f37'; c.fillRect(x - 3, ty + 2, 6, 8);
      if (type === 'paladin') { // 장창당: 쇠 지붕과 둥근 방패
        c.fillStyle = '#c3cbd6'; tri(c, x - 14, ty - 4, x + 14, ty - 4, x, ty - 17); c.strokeStyle = '#6d7785'; c.lineWidth = 1; c.stroke();
        c.fillStyle = '#39414c'; c.beginPath(); c.arc(x, ty - 9, 4.2, 0, TAU); c.fill(); c.fillStyle = '#c3cbd6'; c.beginPath(); c.arc(x, ty - 9, 1.5, 0, TAU); c.fill();
      } else if (type === 'berserk') { // 결사대: 지붕 위로 엇갈린 두 칼
        c.strokeStyle = '#f4f7fb'; c.lineWidth = 2.5; c.lineCap = 'round'; c.beginPath(); c.moveTo(x - 9, ty - 8); c.lineTo(x + 8, ty - 26); c.moveTo(x + 9, ty - 8); c.lineTo(x - 8, ty - 26); c.stroke(); c.lineCap = 'butt';
      } else { const w = icon ? 0 : Math.sin(time * 4 + x) * 2; c.strokeStyle = '#3a2e17'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x, ty - 17); c.lineTo(x, ty - 26); c.stroke(); c.fillStyle = '#4aa3ff'; tri(c, x, ty - 26, x + 9 + w, ty - 23, x, ty - 20); }
    }
  }
  function drawTower(c, t, time, icon) {
    const x = t.x, y = t.y, lv = t.level, ty = y - 11, spr = sprite('towerPx', t.spec || t.type);
    if (!icon) shadow(c, x, y + 13, 20);
    if (spr) drawSprite(c, spr, x, y + 17 - (t.fireT > 0 ? 1.5 : 0), 1); // 쏠 때 살짝 들썩인다
    else drawTowerShape(c, t, time, icon);
    // 단계 표시
    if (lv >= 4) { c.fillStyle = '#ffd23f'; starPath(c, x, y + 11, 5, 2.3, 5, -Math.PI / 2); c.fill(); }
    else for (let i = 0; i < lv; i++) { c.fillStyle = '#ffd23f'; c.beginPath(); c.arc(x - (lv - 1) * 3.5 + i * 7, y + 11, 2.4, 0, TAU); c.fill(); }
    if (icon) return;
    if (t.silT > 0) { c.fillStyle = 'rgba(20,20,30,.55)'; c.beginPath(); c.arc(x, ty, 17, 0, TAU); c.fill(); c.strokeStyle = '#e05a4a'; c.lineWidth = 3; c.beginPath(); c.moveTo(x - 8, ty - 8); c.lineTo(x + 8, ty + 8); c.moveTo(x + 8, ty - 8); c.lineTo(x - 8, ty + 8); c.stroke(); }
    else if (t.cdMul > 1) { c.strokeStyle = 'rgba(140,215,255,.9)'; c.lineWidth = 2; c.setLineDash([3, 3]); c.beginPath(); c.arc(x, ty, 18, 0, TAU); c.stroke(); c.setLineDash([]); }
  }

  /* ── 무사(영웅이자 적장) ─────────────────────────────────
   * 색을 빼도 구별되게 차림(look)으로 가른다.
   *   base 받침 도형 = 나라: hex 신라 · diamond 백제 · pent 고구려
   *   head 머리: crown 왕관(왕) · band 머리띠 · feather 깃 · hat 삿갓 · topknot 상투
   *   hand 손에 든 것 / back 등 뒤: fiveblades 다섯 칼 · banner 깃발 · sail 돛 · lion 나무 사자
   *   size 몸집(관창은 작게, 온달은 크게) */
  function drawFigure(c, H, x, y, r0, face, sw) {
    const L = H.look || {}, r = r0 * (L.size || 1), k = r / 12, col = H.color, dark = shade(col, -70);
    const STEEL = '#eef3f8', GOLD = '#e0b23a', WOOD = '#8a5f34';
    const seg = (x1, y1, x2, y2) => { c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); };
    // 칼날: 어두운 테를 먼저 깔아 별 위에서도 또렷하게
    const blade = (x1, y1, x2, y2, w, col) => { c.strokeStyle = '#161b22'; c.lineWidth = w + 2 * k; seg(x1, y1, x2, y2); c.strokeStyle = col; c.lineWidth = w; seg(x1, y1, x2, y2); };
    c.lineCap = 'round';
    /* 등 뒤 */
    if (L.back === 'fiveblades') {
      c.strokeStyle = STEEL; c.lineWidth = 2 * k;
      for (let i = -2; i <= 2; i++) { const an = -Math.PI / 2 + i * 0.42; seg(x + Math.cos(an) * r * 0.7, y + Math.sin(an) * r * 0.7, x + Math.cos(an) * r * 1.62, y + Math.sin(an) * r * 1.62); }
    } else if (L.back === 'banner') {
      const bx = x - face * r * 0.7;
      c.strokeStyle = WOOD; c.lineWidth = 1.8 * k; seg(bx, y + r * 0.7, bx, y - r * 1.7);
      c.fillStyle = shade(col, 40); c.beginPath(); c.moveTo(bx, y - r * 1.7); c.lineTo(bx - face * r * 0.85, y - r * 1.55); c.lineTo(bx - face * r * 0.85, y - r * 1.0); c.lineTo(bx, y - r * 1.1); c.closePath(); c.fill();
    } else if (L.back === 'sail') {
      const bx = x - face * r * 0.65;
      c.strokeStyle = WOOD; c.lineWidth = 1.8 * k; seg(bx, y + r * 0.7, bx, y - r * 1.65);
      c.fillStyle = '#f1ead8'; c.beginPath(); c.moveTo(bx, y - r * 1.6); c.lineTo(bx - face * r * 0.9, y - r * 0.55); c.lineTo(bx, y - r * 0.55); c.closePath(); c.fill();
    } else if (L.back === 'lion') {
      const lx = x - face * r * 1.02, ly = y - r * 0.45;
      c.fillStyle = '#b8742e'; for (let i = 0; i < 8; i++) { const an = (TAU * i) / 8; tri(c, lx + Math.cos(an - 0.3) * r * 0.36, ly + Math.sin(an - 0.3) * r * 0.36, lx + Math.cos(an + 0.3) * r * 0.36, ly + Math.sin(an + 0.3) * r * 0.36, lx + Math.cos(an) * r * 0.58, ly + Math.sin(an) * r * 0.58); }
      c.fillStyle = '#e8b76a'; c.beginPath(); c.arc(lx, ly, r * 0.38, 0, TAU); c.fill();
      c.fillStyle = '#2a1d10'; c.beginPath(); c.arc(lx - r * 0.13, ly - r * 0.06, 1.2 * k, 0, TAU); c.arc(lx + r * 0.13, ly - r * 0.06, 1.2 * k, 0, TAU); c.fill();
    }
    if (L.head === 'band') { // 뒤로 날리는 머리띠 두 가닥
      c.strokeStyle = '#ffffff'; c.lineWidth = 2.2 * k;
      seg(x - face * r * 0.3, y - r * 0.95, x - face * r * 1.5, y - r * 1.3); seg(x - face * r * 0.3, y - r * 0.95, x - face * r * 1.55, y - r * 0.7);
    }
    /* 받침과 별 */
    c.fillStyle = dark;
    if (L.base === 'hex') poly(c, x, y, r * 1.25, 6, Math.PI / 2);
    else if (L.base === 'diamond') poly(c, x, y, r * 1.4, 4, 0);
    else if (L.base === 'pent') poly(c, x, y, r * 1.3, 5, -Math.PI / 2);
    else { c.beginPath(); c.arc(x, y, r * 1.2, 0, TAU); }
    c.fill();
    c.fillStyle = col; starPath(c, x, y, r * 1.05, r * 0.48, 5, -Math.PI / 2); c.fill();
    c.strokeStyle = '#fff'; c.lineWidth = 1.2 * k; c.stroke();
    /* 머리 */
    const hy = y - r * 1.0;
    if (L.head === 'crown') { // 왕관: 금테와 세 갈래 솟은 장식
      c.fillStyle = GOLD; c.fillRect(x - r * 0.44, hy - r * 0.08, r * 0.88, r * 0.22);
      for (const sd of [-1, 0, 1]) tri(c, x + sd * r * 0.32 - r * 0.14, hy - r * 0.06, x + sd * r * 0.32 + r * 0.14, hy - r * 0.06, x + sd * r * 0.32, hy - r * (sd ? 0.5 : 0.66));
      c.fillStyle = '#d8402f'; c.beginPath(); c.arc(x, hy + r * 0.03, 1.5 * k, 0, TAU); c.fill();
    } else if (L.head === 'feather') {
      c.strokeStyle = '#f5ecd0'; c.lineWidth = 2 * k;
      for (const sd of [-1, 1]) seg(x + sd * r * 0.12, hy + r * 0.05, x + sd * r * 0.5, hy - r * 0.62);
    } else if (L.head === 'hat') { // 챙 넓은 삿갓
      c.fillStyle = '#d9c9a0'; c.beginPath(); c.moveTo(x - r * 0.85, hy + r * 0.16); c.lineTo(x, hy - r * 0.5); c.lineTo(x + r * 0.85, hy + r * 0.16); c.closePath(); c.fill();
      c.strokeStyle = '#8a7a52'; c.lineWidth = 1 * k; c.stroke();
    } else if (L.head === 'topknot') { // 어린 화랑의 상투와 댕기
      c.fillStyle = '#2a2f37'; c.beginPath(); c.arc(x, hy - r * 0.12, r * 0.22, 0, TAU); c.fill();
      c.strokeStyle = '#e05a4a'; c.lineWidth = 1.8 * k; seg(x, hy - r * 0.05, x - face * r * 0.6, hy + r * 0.12);
    }
    /* 손에 든 것 */
    const hand = L.hand;
    c.save(); c.translate(x + face * r * (hand === 'fan' || hand === 'scroll' ? 0.7 : hand === 'stele' ? 1.08 : 0.9), y);
    if (hand === 'ringsword') { c.rotate(face * (0.25 + sw * 1.1)); blade(0, 4 * k, 0, -r * 1.3, 3 * k, STEEL); c.strokeStyle = GOLD; c.lineWidth = 3 * k; seg(-4 * k, 2 * k, 4 * k, 2 * k); c.lineWidth = 1.4 * k; c.beginPath(); c.arc(0, 6.5 * k, 2 * k, 0, TAU); c.stroke(); }
    else if (hand === 'sword') { c.rotate(face * (0.3 + sw * 1.1)); blade(0, 4 * k, 0, -r * 1.1, 2.6 * k, STEEL); c.strokeStyle = '#8a5f34'; c.lineWidth = 2.6 * k; seg(-3.5 * k, 2 * k, 3.5 * k, 2 * k); }
    else if (hand === 'bigblade') { c.rotate(face * (0.4 + sw * 1.2)); c.lineCap = 'butt'; blade(0, 1 * k, 0, -r * 1.35, 5.5 * k, STEEL); c.strokeStyle = '#3a2a2a'; c.lineWidth = 3 * k; seg(0, 7 * k, 0, 1 * k); }
    else if (hand === 'sevenblade') { // 칠지도: 곧은 칼에 좌우로 세 갈래씩
      c.rotate(face * (0.2 + sw * 1.1)); blade(0, 4 * k, 0, -r * 1.35, 2.4 * k, '#f4e3a1');
      c.lineWidth = 1.8 * k; for (const q of [0.4, 0.68, 0.96]) for (const sd of [-1, 1]) seg(0, -r * 1.35 * q + r * 0.12, sd * r * 0.34, -r * 1.35 * q - r * 0.16);
      c.strokeStyle = '#8a6d1a'; seg(-3 * k, 3 * k, 3 * k, 3 * k);
    }
    else if (hand === 'spear') { c.rotate(face * (0.12 + sw * 0.9)); c.strokeStyle = WOOD; c.lineWidth = 2 * k; seg(0, r * 0.9, 0, -r * 1.3); c.fillStyle = STEEL; tri(c, -r * 0.17, -r * 1.25, r * 0.17, -r * 1.25, 0, -r * 1.68); }
    else if (hand === 'bow' || hand === 'bigbow') {
      const big = hand === 'bigbow', br = r * (big ? 1.12 : 0.95), a0 = 1.1;
      c.strokeStyle = big ? '#f4d58a' : STEEL; c.lineWidth = (big ? 3 : 2.5) * k; c.beginPath(); c.arc(-face * 3 * k, 0, br, face > 0 ? -a0 : Math.PI - a0, face > 0 ? a0 : Math.PI + a0); c.stroke();
      if (big) { c.strokeStyle = STEEL; c.lineWidth = 1.6 * k; seg(-face * r * 0.45, 0, face * r * 0.7, 0); c.fillStyle = STEEL; tri(c, face * r * 0.66, -r * 0.14, face * r * 0.66, r * 0.14, face * r * 0.95, 0); }
    }
    else if (hand === 'fan') { // 깃털 부채
      c.rotate(face * (0.25 + sw * 0.6)); c.fillStyle = '#f3ecff'; c.beginPath(); c.moveTo(0, 6 * k); c.arc(0, 6 * k, r * 0.95, -Math.PI / 2 - 0.7, -Math.PI / 2 + 0.7); c.closePath(); c.fill();
      c.strokeStyle = '#8a6fc2'; c.lineWidth = 1 * k; for (const an of [-0.36, 0, 0.36]) seg(0, 6 * k, Math.sin(an) * r * 0.92, 6 * k - Math.cos(an) * r * 0.92);
    }
    else if (hand === 'club') { c.rotate(face * (0.35 + sw * 1.2)); c.strokeStyle = '#7a4f26'; c.lineWidth = 3.4 * k; seg(0, 4 * k, 0, -r * 0.8); c.fillStyle = '#9a6a35'; c.beginPath(); c.ellipse(0, -r * 1.0, r * 0.3, r * 0.42, 0, 0, TAU); c.fill(); c.strokeStyle = '#5a3a1a'; c.lineWidth = 1 * k; c.stroke(); }
    else if (hand === 'scroll') { // 동맹을 맺은 문서
      c.rotate(face * (-0.25 + sw * 0.5)); c.fillStyle = '#f6ecc8'; c.fillRect(-r * 0.2, -r * 0.95, r * 0.4, r * 0.95); c.fillStyle = '#b8322a'; c.fillRect(-r * 0.27, -r * 1.02, r * 0.54, r * 0.14); c.fillRect(-r * 0.27, -r * 0.07, r * 0.54, r * 0.14);
    }
    else if (hand === 'stele') { // 순수비: 곁에 세운 돌 비석
      c.fillStyle = '#9aa3ad'; rrect(c, -r * 0.26, -r * 1.05, r * 0.52, r * 1.75, r * 0.2); c.fill(); c.strokeStyle = '#5c6570'; c.lineWidth = 1 * k; c.stroke();
      for (const q of [-0.6, -0.25, 0.1]) seg(-r * 0.12, r * q, r * 0.12, r * q);
    }
    else if (hand === 'orb') { // 여의주를 얹은 지팡이
      c.strokeStyle = '#cfe3ff'; c.lineWidth = 2 * k; seg(0, 6 * k, 0, -r * 0.7); c.fillStyle = '#7fd0ff'; c.beginPath(); c.arc(0, -r * 0.95, r * 0.27 + sw * 1.5 * k, 0, TAU); c.fill(); c.strokeStyle = '#ffffff'; c.lineWidth = 1 * k; c.stroke();
    }
    else if (hand === 'scepter') { // 긴 홀
      c.strokeStyle = GOLD; c.lineWidth = 2.2 * k; seg(0, r * 0.75, 0, -r * 1.1); seg(-r * 0.2, -r * 0.85, r * 0.2, -r * 0.85); c.fillStyle = GOLD; c.beginPath(); c.arc(0, -r * 1.22, r * 0.17, 0, TAU); c.fill();
    }
    c.restore();
    c.lineCap = 'butt';
  }

  /* ── 병사·영웅 ───────────────────────────────────────────── */
  // 영웅 둘레의 테(기술 효과 · 선택 표시). 그림은 키가 커서 몸을 두르지 않고 발밑에 깐다.
  function heroRing(c, x, y, r, pad, spr) {
    c.beginPath();
    if (spr) c.ellipse(x, y + r * 0.9 - 1, r * HERO_K + pad, (r * HERO_K + pad) * 0.45, 0, 0, TAU);
    else c.arc(x, y, r + pad, 0, TAU);
  }
  // 누른 곳이 영웅의 몸(발끝부터 머리 위까지)인지. 발치만 재면 키 큰 그림의 머리를 눌렀을 때 놓친다.
  R.onHero = function (h, px, py) {
    const spr = sprite('unitPx', h.heroId), foot = h.y + h.r * 0.9;
    return !!spr && Math.abs(px - h.x) <= h.r * HERO_K && py <= foot && py >= foot - spr.h * HERO_K;
  };
  function drawUnit(c, u, time, icon) {
    const r = u.r, face = u.face || 1;
    // 칠 때마다 적 쪽으로 몸을 내밀었다가 돌아온다. 그림(스프라이트)일 때도 싸우는 것이 보인다.
    const lunge = !icon && u.enemy && u.swingT > 0 ? Math.sin(Math.min(1, u.swingT / 0.2) * Math.PI) * (u.kind === 'hero' ? 6 : 3.5) : 0;
    const x = u.x + face * lunge;
    const bob = icon || u.enemy ? 0 : Math.abs(Math.sin(time * 7 + (u.id || 0))) * 1.2;
    const y = u.y - bob;
    const troop = u.troop || (u.owner && u.owner.spec) || 'nangdo';
    const spr = sprite('unitPx', u.kind === 'hero' || u.kind === 'ally' ? u.heroId : u.kind === 'reinf' && !u.band ? 'reinf' : troop);
    const k = u.kind === 'hero' ? HERO_K : u.kind === 'ally' ? ALLY_K : 1, foot = y + r * 0.9;
    const top = spr ? foot - spr.h * k : y - r; // 머리 위(체력 막대를 놓는 높이)
    if (!icon) shadow(c, u.x, u.y + r * 0.9, spr ? r * k : r);
    if (u.kind === 'hero') {
      const col = u.color, dark = shade(col, -70);
      if (u.armorBuff > 0) { c.strokeStyle = 'rgba(110,220,140,.9)'; c.lineWidth = 3; heroRing(c, x, y, r, 7, spr); c.stroke(); }
      if (u.undying || u.might > 1 || u.leech) { c.strokeStyle = u.undying ? 'rgba(255,255,255,.95)' : u.leech ? 'rgba(200,120,255,.9)' : 'rgba(255,110,80,.95)'; c.lineWidth = 3; heroRing(c, x, y, r, 5 + Math.sin(time * 8) * 1.5, spr); c.stroke(); }
      if (u.haste > 1) { c.strokeStyle = 'rgba(255,230,90,.9)'; c.lineWidth = 2; c.setLineDash([4, 4]); heroRing(c, x, y, r, 11, spr); c.stroke(); c.setLineDash([]); }
      if (spr) drawSprite(c, spr, x, foot, face, k);
      else {
      drawFigure(c, PK.HEROES[u.heroId], x, y, r, face, u.swingT > 0 ? u.swingT / 0.2 : 0);
      }
      if (icon) return;
      const bar = Math.max(top, 28); // 맨 위 길목에 서면 머리는 잘려도 체력과 레벨은 화면 안에 남긴다
      hpbar(c, u.x - r - 2, bar - 13, r * 2 + 4, u.hp / u.hpMax, 5);
      c.fillStyle = '#fff'; c.font = 'bold 10px sans-serif'; c.textAlign = 'center'; c.fillText('Lv' + u.level, u.x, bar - 17);
      return;
    }
    // 병사는 색이 아니라 차림으로 구분한다: 낭도(투구·칼) / 장창당(쇠 투구·둥근 방패·아주 긴 창) / 결사대(머리띠·쌍칼)
    if (spr) drawSprite(c, spr, x, foot, face, k);
    else {
    const col = u.color, dark = shade(col, -60);
    const sw = u.swingT > 0 ? u.swingT / 0.2 : 0;
    const weapon = (side, len, wide) => { c.save(); c.translate(x + side * r * 0.85, y + 1); c.rotate(side * (-0.5 + sw * 1.6)); c.strokeStyle = '#eef3f8'; c.lineWidth = wide; c.beginPath(); c.moveTo(0, 2); c.lineTo(0, -r * len); c.stroke(); c.restore(); };
    if (troop === 'berserk') weapon(-face, 0.95, 2);
    c.fillStyle = col; rrect(c, x - r * 0.75, y - r * 0.3, r * 1.5, r * 1.35, 3); c.fill(); c.strokeStyle = dark; c.lineWidth = 1.2;
    if (u.kind === 'reinf') c.setLineDash([3, 2]);
    c.stroke(); c.setLineDash([]);
    c.fillStyle = '#f0d9b0'; c.beginPath(); c.arc(x, y - r * 0.55, r * 0.52, 0, TAU); c.fill();
    if (troop === 'paladin') {
      c.fillStyle = '#c3cbd6'; c.beginPath(); c.arc(x, y - r * 0.62, r * 0.6, Math.PI, 0); c.fill();
      c.fillStyle = '#d8402f'; tri(c, x - r * 0.14, y - r * 1.2, x + r * 0.14, y - r * 1.2, x - face * r * 0.3, y - r * 1.55);
      c.save(); c.translate(x + face * r * 0.85, y + 1); c.strokeStyle = '#8a5f34'; c.lineWidth = 1.8; c.beginPath(); c.moveTo(0, r * 0.9); c.lineTo(face * sw * 3, -r * 1.75); c.stroke(); c.fillStyle = '#eef3f8'; tri(c, face * sw * 3 - r * 0.18, -r * 1.7, face * sw * 3 + r * 0.18, -r * 1.7, face * sw * 3, -r * 2.15); c.restore();
      c.fillStyle = '#8f99a8'; c.beginPath(); c.arc(x + face * r * 0.45, y + r * 0.35, r * 0.5, 0, TAU); c.fill(); c.strokeStyle = '#eef3f8'; c.lineWidth = 1; c.stroke();
    } else if (troop === 'berserk') {
      c.fillStyle = '#2a2f37'; c.beginPath(); c.arc(x, y - r * 0.68, r * 0.5, Math.PI, 0); c.fill();
      c.strokeStyle = '#f4f7fb'; c.lineWidth = 1.8; c.beginPath(); c.moveTo(x - r * 0.55, y - r * 0.68); c.lineTo(x + r * 0.55, y - r * 0.68); c.lineTo(x - face * r * 0.95, y - r * 0.4); c.stroke();
      weapon(face, 0.95, 2);
    } else {
      c.fillStyle = dark; c.beginPath(); c.arc(x, y - r * 0.62, r * 0.58, Math.PI, 0); c.fill();
      weapon(face, 1.05, 2);
    }
    }
    if (icon) return;
    if (u.armorBuff > 0 || u.might > 1) { c.strokeStyle = u.might > 1 ? 'rgba(255,110,80,.9)' : 'rgba(110,220,140,.8)'; c.lineWidth = 2; c.beginPath(); c.arc(x, y, r + 4, 0, TAU); c.stroke(); }
    if (u.hp < u.hpMax) hpbar(c, x - r, top - 9, r * 2, u.hp / u.hpMax, 3);
  }

  /* ── 배경(스테이지마다 한 번 만들어 캐시) ─────────────────── */
  R.setStage = function (stage) {
    const rnd = PK.rng(stage.id * 4409 + 17);
    const paths = stage.paths.map((p, i) => new PK.Path(p, i));
    const spots = PK.stageSpots(stage);
    const th = PK.worldOf(stage).theme;
    const near = (x, y) => { let m = 1e9; for (const p of paths) m = Math.min(m, p.nearest(x, y).dist); return m; };
    const blobs = [], specks = [], decos = [];
    for (let i = 0; i < 46; i++) blobs.push({ x: rnd() * PK.W, y: rnd() * PK.H, rx: 18 + rnd() * 40, ry: 10 + rnd() * 22, c: th.blob[rnd() < 0.5 ? 0 : 1] });
    for (const p of paths) {
      for (let d = 10; d < p.total; d += 9) {
        const a = p.pos(d), b = p.pos(Math.min(p.total, d + 0.5));
        const ang = Math.atan2(b.y - a.y, b.x - a.x) + Math.PI / 2, off = (rnd() - 0.5) * (PK.PATH_W - 12);
        specks.push({ x: a.x + Math.cos(ang) * off, y: a.y + Math.sin(ang) * off, r: 0.8 + rnd() * 1.6, c: th.speck[rnd() < 0.5 ? 0 : 1] });
      }
    }
    let tries = 0;
    while (decos.length < 30 && tries++ < 700) {
      const x = 20 + rnd() * (PK.W - 40), y = 30 + rnd() * (PK.H - 50);
      if (near(x, y) < 44 || spots.some((s) => PK.dist(s.x, s.y, x, y) < 40) || decos.some((d) => PK.dist(d.x, d.y, x, y) < 44)) continue;
      const v = rnd();
      decos.push({ x, y, kind: v < 0.42 ? 'bush' : v < 0.72 ? 'rock' : v < 0.88 ? 'tuft' : 'special', s: 0.7 + rnd() * 0.7, seed: rnd() * TAU });
    }
    // 입구·출구(겹치는 것은 하나로)
    const entries = [], exits = [];
    paths.forEach((p, i) => {
      let d = 0, q = p.pos(0);
      while ((q.x < 16 || q.x > PK.W - 16 || q.y < 16 || q.y > PK.H - 16) && d < p.total) { d += 4; q = p.pos(d); }
      const q2 = p.pos(d + 6);
      const en = { x: q.x, y: q.y, ang: Math.atan2(q2.y - q.y, q2.x - q.x), paths: [i] };
      const same = entries.find((o) => PK.dist(o.x, o.y, en.x, en.y) < 20);
      if (same) same.paths.push(i); else entries.push(en);
      let de = p.total, z = p.pos(de);
      const inside = z.x > 30 && z.x < PK.W - 30 && z.y > 30 && z.y < PK.H - 30;
      while ((z.x < 22 || z.x > PK.W - 22 || z.y < 22 || z.y > PK.H - 22) && de > 0) { de -= 4; z = p.pos(de); }
      if (!exits.some((o) => PK.dist(o.x, o.y, z.x, z.y) < 20)) exits.push({ x: z.x, y: z.y, inside });
    });
    scene = { stage, paths, spots, th, blobs, specks, decos, entries, exits, world: stage.world };
    bg = null;
  };
  function tracePaths(c, width, style) {
    c.lineJoin = 'round'; c.lineCap = 'round'; c.strokeStyle = style; c.lineWidth = width;
    for (const p of scene.paths) { c.beginPath(); c.moveTo(p.pts[0].x, p.pts[0].y); for (let i = 1; i < p.pts.length; i++) c.lineTo(p.pts[i].x, p.pts[i].y); c.stroke(); }
  }
  function drawDeco(c, d) {
    const th = scene.th, s = d.s, x = d.x, y = d.y;
    if (d.kind === 'bush') {
      shadow(c, x, y + 6 * s, 14 * s);
      for (let i = 0; i < 4; i++) { const a = d.seed + i * 1.6; c.fillStyle = th.deco[i === 0 ? 0 : 1]; c.beginPath(); c.arc(x + Math.cos(a) * 7 * s, y + Math.sin(a) * 4 * s, 8 * s, 0, TAU); c.fill(); }
      c.fillStyle = th.deco[2]; c.beginPath(); c.arc(x - 3 * s, y - 3 * s, 4 * s, 0, TAU); c.fill();
    } else if (d.kind === 'rock') {
      shadow(c, x, y + 5 * s, 12 * s);
      c.fillStyle = th.rock; c.beginPath();
      for (let i = 0; i < 6; i++) { const a = d.seed + i * 1.047, r = (9 + ((i * 37) % 5)) * s, px = x + Math.cos(a) * r, py = y + Math.sin(a) * r * 0.8; i ? c.lineTo(px, py) : c.moveTo(px, py); }
      c.closePath(); c.fill();
      c.fillStyle = 'rgba(255,255,255,.14)'; c.beginPath(); c.ellipse(x - 2 * s, y - 3 * s, 4 * s, 2.5 * s, -0.4, 0, TAU); c.fill();
    } else if (d.kind === 'tuft') {
      c.strokeStyle = th.deco[2]; c.lineWidth = 1.5;
      for (let i = -1; i <= 1; i++) { c.beginPath(); c.moveTo(x + i * 3 * s, y + 3 * s); c.quadraticCurveTo(x + i * 4 * s, y - 2 * s, x + i * 6 * s - 1, y - 6 * s); c.stroke(); }
    } else if (scene.world === 2) { // 갈대
      shadow(c, x, y + 9 * s, 9 * s);
      for (let i = -1; i <= 1; i++) {
        const lean = i * 4 * s + Math.sin(d.seed + i) * 2 * s, top = y - (12 + (i ? 0 : 5)) * s;
        c.strokeStyle = th.deco[1]; c.lineWidth = 1.6; c.beginPath(); c.moveTo(x + i * 3 * s, y + 9 * s); c.quadraticCurveTo(x + i * 3 * s, y - 2 * s, x + lean, top); c.stroke();
        c.fillStyle = '#e6d6a4'; c.beginPath(); c.ellipse(x + lean, top - 3 * s, 1.9 * s, 4.5 * s, i * 0.25, 0, TAU); c.fill();
      }
    } else if (scene.world === 3) { // 눈 덮인 나무
      shadow(c, x, y + 9 * s, 10 * s);
      c.fillStyle = th.deco[0]; tri(c, x - 10 * s, y + 8 * s, x + 10 * s, y + 8 * s, x, y - 8 * s);
      c.fillStyle = th.deco[2]; tri(c, x - 7 * s, y - 1 * s, x + 7 * s, y - 1 * s, x, y - 15 * s);
    } else if (scene.world === 4) { // 불붙은 뱃조각
      c.fillStyle = 'rgba(217,98,43,.3)'; c.beginPath(); c.ellipse(x, y + 3 * s, 16 * s, 7 * s, 0, 0, TAU); c.fill();
      c.strokeStyle = '#241c18'; c.lineWidth = 3.5 * s; c.lineCap = 'round'; c.beginPath(); c.moveTo(x - 10 * s, y + 5 * s); c.lineTo(x + 9 * s, y - 1 * s); c.moveTo(x - 7 * s, y - 2 * s); c.lineTo(x + 10 * s, y + 6 * s); c.stroke(); c.lineCap = 'butt';
      c.fillStyle = '#e8762f'; tri(c, x - 5 * s, y + 2 * s, x + 5 * s, y + 2 * s, x + 1 * s, y - 13 * s);
      c.fillStyle = '#ffc24a'; tri(c, x - 2.5 * s, y + 2 * s, x + 2.5 * s, y + 2 * s, x, y - 6 * s);
    } else { // 꽃
      c.fillStyle = '#e9d36b'; for (let i = 0; i < 5; i++) { const a = d.seed + (TAU * i) / 5; c.beginPath(); c.arc(x + Math.cos(a) * 4 * s, y + Math.sin(a) * 4 * s, 2.4 * s, 0, TAU); c.fill(); }
      c.fillStyle = '#fff'; c.beginPath(); c.arc(x, y, 2 * s, 0, TAU); c.fill();
    }
  }
  function buildBg() {
    bg = document.createElement('canvas');
    bg.width = cv.width; bg.height = cv.height;
    const c = bg.getContext('2d');
    c.setTransform(k, 0, 0, k, 0, 0);
    const th = scene.th;
    const g = c.createLinearGradient(0, 0, 0, PK.H);
    g.addColorStop(0, th.bg[0]); g.addColorStop(1, th.bg[1]);
    c.fillStyle = g; c.fillRect(0, 0, PK.W, PK.H);
    c.globalAlpha = 0.5;
    for (const b of scene.blobs) { c.fillStyle = b.c; c.beginPath(); c.ellipse(b.x, b.y, b.rx, b.ry, 0, 0, TAU); c.fill(); }
    c.globalAlpha = 1;
    tracePaths(c, PK.PATH_W + 10, 'rgba(0,0,0,.35)');
    tracePaths(c, PK.PATH_W + 4, th.edge);
    tracePaths(c, PK.PATH_W, th.road);
    tracePaths(c, PK.PATH_W - 12, th.inner);
    for (const s of scene.specks) { c.fillStyle = s.c; c.beginPath(); c.arc(s.x, s.y, s.r, 0, TAU); c.fill(); }
    for (const d of scene.decos) drawDeco(c, d);
    // 출구: 지켜야 할 성문
    for (const e of scene.exits) {
      shadow(c, e.x, e.y + 16, 22);
      c.fillStyle = '#3f4b5c'; rrect(c, e.x - 17, e.y - 20, 34, 36, 4); c.fill();
      c.fillStyle = '#566579'; for (const s of [-1, 0, 1]) c.fillRect(e.x + s * 12 - 5, e.y - 27, 10, 9);
      c.fillStyle = '#2a323d'; rrect(c, e.x - 7, e.y - 4, 14, 20, 6); c.fill();
      c.fillStyle = '#4aa3ff'; tri(c, e.x, e.y - 40, e.x + 13, e.y - 35, e.x, e.y - 30);
      c.strokeStyle = '#cfd8e3'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(e.x, e.y - 27); c.lineTo(e.x, e.y - 41); c.stroke();
    }
  }

  /* ── 효과 ───────────────────────────────────────────────── */
  R.burst = function (x, y, color, o) {
    o = o || {};
    if (fx.parts.length > 500) return;
    const n = o.n || 8, sp = o.speed || 90, size = o.size || 3, life = o.life || 0.5, g = o.g || 0;
    for (let i = 0; i < n; i++) {
      const a = o.dir == null ? Math.random() * TAU : o.dir + (Math.random() - 0.5) * (o.spread || 1);
      const v = sp * (0.45 + Math.random() * 0.7);
      fx.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g, size: size * (0.6 + Math.random() * 0.8), life, t: 0, color });
    }
  };
  R.ring = function (x, y, r, color, life, width, fill) { fx.rings.push({ x, y, r, color, life: life || 0.4, t: 0, width: width || 3, fill: fill === true ? 1 : fill || 0 }); };
  // 문양을 크게 띄웠다가 지운다(영웅 기술)
  R.stamp = function (img, x, y, size, life) { fx.stamps.push({ img, x, y, size, life: life || 0.8, t: 0 }); };
  R.beam = function (pts, color, life, width, jag) { fx.beams.push({ pts, color, life: life || 0.18, t: 0, width: width || 2, jag: !!jag }); };
  R.float = function (x, y, text, color, size, life) { if (fx.floats.length > 80) fx.floats.shift(); fx.floats.push({ x, y, text: String(text), color: color || '#fff', size: size || 12, life: life || 0.8, t: 0 }); };
  R.clearFx = function () { fx.stamps.length = fx.parts.length = fx.rings.length = fx.beams.length = fx.floats.length = 0; shakeAmt = 0; };
  R.shake = function (a) { shakeAmt = Math.max(shakeAmt, a); };
  function updateFx(dt) {
    for (const p of fx.parts) { p.t += dt; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; }
    fx.parts = fx.parts.filter((p) => p.t < p.life);
    for (const r of fx.rings) r.t += dt;
    fx.rings = fx.rings.filter((r) => r.t < r.life);
    for (const b of fx.beams) b.t += dt;
    fx.beams = fx.beams.filter((b) => b.t < b.life);
    for (const f of fx.floats) { f.t += dt; f.y -= 18 * dt; }
    for (const m of fx.stamps) m.t += dt;
    fx.stamps = fx.stamps.filter((m) => m.t < m.life);
    fx.floats = fx.floats.filter((f) => f.t < f.life);
  }
  function drawFx(c) {
    for (const r of fx.rings) {
      const q = r.t / r.life, a = 1 - q;
      c.globalAlpha = a;
      if (r.fill) { c.globalAlpha = a * r.fill; c.fillStyle = r.color; c.beginPath(); c.arc(r.x, r.y, r.r * (0.3 + 0.7 * q), 0, TAU); c.fill(); c.globalAlpha = a; }
      c.strokeStyle = r.color; c.lineWidth = r.width; c.beginPath(); c.arc(r.x, r.y, r.r * (0.3 + 0.7 * q), 0, TAU); c.stroke();
    }
    c.globalAlpha = 1;
    for (const b of fx.beams) {
      c.globalAlpha = 1 - b.t / b.life; c.strokeStyle = b.color; c.lineWidth = b.width; c.lineJoin = 'round';
      c.beginPath();
      for (let i = 0; i < b.pts.length; i++) {
        const p = b.pts[i];
        if (i === 0) { c.moveTo(p.x, p.y); continue; }
        if (b.jag) { const q = b.pts[i - 1], mx = (p.x + q.x) / 2 + (Math.random() - 0.5) * 16, my = (p.y + q.y) / 2 + (Math.random() - 0.5) * 16; c.lineTo(mx, my); }
        c.lineTo(p.x, p.y);
      }
      c.stroke();
    }
    c.globalAlpha = 1;
    for (const p of fx.parts) { const a = Math.max(0, 1 - p.t / p.life); c.globalAlpha = a; c.fillStyle = p.color; c.beginPath(); c.arc(p.x, p.y, p.size * (0.4 + 0.6 * a), 0, TAU); c.fill(); }
    for (const m of fx.stamps) { // 빠르게 커졌다가 천천히 사라진다
      const q = m.t / m.life, s = m.size * (q < 0.2 ? 0.5 + q * 3 : 1.1 + (q - 0.2) * 0.15);
      c.globalAlpha = q < 0.35 ? 0.95 : 0.95 * (1 - (q - 0.35) / 0.65);
      c.save(); c.shadowColor = 'rgba(0,0,0,.75)'; c.shadowBlur = 8; c.drawImage(m.img, m.x - s / 2, m.y - s / 2, s, s); c.restore();
    }
    c.globalAlpha = 1;
    c.textAlign = 'center';
    for (const f of fx.floats) {
      c.globalAlpha = Math.max(0, 1 - f.t / f.life);
      c.font = 'bold ' + f.size + 'px sans-serif';
      c.lineWidth = 3; c.strokeStyle = 'rgba(0,0,0,.6)'; c.strokeText(f.text, f.x, f.y);
      c.fillStyle = f.color; c.fillText(f.text, f.x, f.y);
    }
    c.globalAlpha = 1;
  }

  /* ── 한 프레임 그리기 ───────────────────────────────────── */
  R.init = function (canvas) { cv = canvas; ctx = cv.getContext('2d'); };
  R.resize = function (cssW, cssH) {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.style.width = cssW + 'px'; cv.style.height = cssH + 'px';
    const w = Math.max(2, Math.round(cssW * dpr)), h = Math.max(2, Math.round(cssH * dpr));
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; bg = null; }
    k = w / PK.W;
  };
  R.toLogical = function (evt) {
    const r = cv.getBoundingClientRect();
    return { x: ((evt.clientX - r.left) * PK.W) / r.width, y: ((evt.clientY - r.top) * PK.H) / r.height };
  };
  R.cssScale = function () { return cv.getBoundingClientRect().width / PK.W; };

  function flag(c, x, y, col) {
    c.strokeStyle = '#fff'; c.lineWidth = 2; c.beginPath(); c.moveTo(x, y + 6); c.lineTo(x, y - 14); c.stroke();
    c.fillStyle = col; tri(c, x, y - 14, x + 12, y - 10, x, y - 6);
  }

  // 바닥에 남는 기술: 화살비·영토·순수비
  function drawZone(c, z, time) {
    const left = z.dur - z.t, a = Math.min(1, left / 0.6, z.t / 0.25 + 0.2);
    c.save(); c.globalAlpha = a;
    if (z.kind === 'rain') {
      c.fillStyle = 'rgba(126,217,87,.13)'; c.strokeStyle = 'rgba(190,240,150,.7)'; c.lineWidth = 1.5; c.setLineDash([4, 6]);
      c.beginPath(); c.arc(z.x, z.y, z.r, 0, TAU); c.fill(); c.stroke(); c.setLineDash([]);
      c.strokeStyle = '#f4f7fb'; c.lineWidth = 1.8;
      for (let i = 0; i < 16; i++) { // 화살은 저마다 다른 때 다른 자리에 떨어진다
        const f = (time * 2.2 + i * 0.37) % 1, n = Math.floor(time * 2.2 + i * 0.37), an = (i * 2.39 + n * 1.7) % TAU, rr = z.r * Math.sqrt(((i * 7 + n * 5) % 16) / 16), px = z.x + Math.cos(an) * rr, py = z.y + Math.sin(an) * rr - (1 - f) * 70;
        c.globalAlpha = a * Math.min(1, f * 2); c.beginPath(); c.moveTo(px + 4, py - 13); c.lineTo(px, py); c.stroke();
      }
    } else if (z.kind === 'land') {
      c.fillStyle = 'rgba(217,196,106,.16)'; c.beginPath(); c.arc(z.x, z.y, z.r, 0, TAU); c.fill();
      c.strokeStyle = 'rgba(240,220,140,.85)'; c.lineWidth = 2.5; c.setLineDash([10, 7]); c.lineDashOffset = -time * 14; c.beginPath(); c.arc(z.x, z.y, z.r, 0, TAU); c.stroke(); c.setLineDash([]); c.lineDashOffset = 0;
      for (let i = 0; i < 4; i++) { const an = Math.PI / 4 + (i * Math.PI) / 2, fx = z.x + Math.cos(an) * z.r, fy = z.y + Math.sin(an) * z.r; flag(c, fx, fy, '#d9c46a'); }
    } else {
      c.strokeStyle = 'rgba(217,196,106,' + (0.35 + Math.sin(time * 4) * 0.15) + ')'; c.lineWidth = 2; c.beginPath(); c.arc(z.x, z.y, z.r, 0, TAU); c.stroke();
      const sx = z.x - 30; // 비석은 영웅 곁에 선다
      shadow(c, sx, z.y + 13, 13);
      c.fillStyle = '#6f7680'; rrect(c, sx - 13, z.y + 6, 26, 8, 2); c.fill();
      c.fillStyle = '#a4abb5'; rrect(c, sx - 9, z.y - 24, 18, 32, 3); c.fill();
      c.fillStyle = '#c6ccd4'; rrect(c, sx - 11, z.y - 29, 22, 7, 3); c.fill();
      c.fillStyle = '#5b626d'; for (let i = 0; i < 4; i++) for (const s of [-4, 1]) c.fillRect(sx + s, z.y - 18 + i * 6, 3, 3.6);
    }
    c.restore();
  }

  R.draw = function (g, ui, dt) {
    if (!cv || !scene) return;
    T += dt;
    updateFx(dt);
    if (!bg) buildBg();
    const c = ctx;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.drawImage(bg, 0, 0);
    if (shakeAmt > 0.2) { c.setTransform(k, 0, 0, k, (Math.random() - 0.5) * shakeAmt * k, (Math.random() - 0.5) * shakeAmt * k); shakeAmt *= Math.pow(0.002, dt); }
    else { shakeAmt = 0; c.setTransform(k, 0, 0, k, 0, 0); }
    const time = T;

    // 입구 표시(다음 웨이브가 오는 길은 깜박인다)
    const nextPaths = ui.nextPaths || [];
    for (const e of scene.entries) {
      const hot = e.paths.some((p) => nextPaths.indexOf(p) >= 0);
      const pulse = hot ? 0.6 + Math.sin(time * 6) * 0.4 : 0.35;
      c.save(); c.translate(e.x, e.y); c.rotate(e.ang);
      c.globalAlpha = pulse; c.fillStyle = hot ? '#ff6b5a' : '#c9d1db';
      for (let i = 0; i < 2; i++) { const o = i * 12 + (hot ? (time * 20) % 12 : 0); c.beginPath(); c.moveTo(o + 2, -9); c.lineTo(o + 11, 0); c.lineTo(o + 2, 9); c.lineTo(o + 6, 0); c.closePath(); c.fill(); }
      c.restore(); c.globalAlpha = 1;
    }

    // 건설지
    for (const s of g.spots) {
      if (s.tower) continue;
      const sel = ui.sel && ui.sel.kind === 'spot' && ui.sel.ref === s, hint = ui.hintSpot === s.i;
      c.fillStyle = sel ? 'rgba(255,255,255,.16)' : 'rgba(0,0,0,.18)'; c.beginPath(); c.arc(s.x, s.y, 17, 0, TAU); c.fill();
      c.setLineDash([5, 5]); c.strokeStyle = sel ? '#fff' : hint ? 'rgba(255,220,90,' + (0.6 + Math.sin(time * 6) * 0.4) + ')' : 'rgba(255,255,255,.45)';
      c.lineWidth = hint ? 3 : 2; c.beginPath(); c.arc(s.x, s.y, hint ? 19 + Math.sin(time * 6) * 2 : 17, 0, TAU); c.stroke(); c.setLineDash([]);
      c.fillStyle = 'rgba(255,255,255,.55)'; c.fillRect(s.x - 5, s.y - 1, 10, 2); c.fillRect(s.x - 1, s.y - 5, 2, 10);
    }

    // 선택한 탑의 사거리 / 지으려는 탑의 사거리
    if (ui.rangePreview) {
      const p = ui.rangePreview;
      c.fillStyle = 'rgba(255,255,255,.07)'; c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = 1.5; c.setLineDash([6, 5]);
      c.beginPath(); c.arc(p.x, p.y, p.r, 0, TAU); c.fill(); c.stroke(); c.setLineDash([]);
    }
    if (ui.sel && ui.sel.kind === 'tower') {
      const t = ui.sel.ref;
      c.fillStyle = 'rgba(74,163,255,.09)'; c.strokeStyle = 'rgba(120,190,255,.75)'; c.lineWidth = 1.5;
      c.beginPath(); c.arc(t.x, t.y, g.rangeOf(t), 0, TAU); c.fill(); c.stroke();
      if (t.kind === 'barracks') flag(c, t.rally.x, t.rally.y, '#6bd38a');
    }

    for (const z of g.zones) drawZone(c, z, time);

    // 탑·병사·적을 아래쪽에 있는 것이 앞에 오도록 정렬해서 그린다
    const list = [];
    for (const t of g.towers) list.push({ y: t.y + 4, k: 0, o: t });
    // 같은 높이에서는 우리 편을 적보다 앞에 그린다(지나가는 적 무리에 영웅과 병사가 파묻히지 않게)
    for (const u of g.units) if (!u.dead) list.push({ y: u.y + (u.kind === 'hero' ? 10 : 4), k: 1, o: u });
    for (const e of g.enemies) if (!e.dead && !e.flying) list.push({ y: e.y, k: 2, o: e });
    list.sort((a, b) => a.y - b.y);
    for (const it of list) { if (it.k === 0) drawTower(c, it.o, time); else if (it.k === 1) drawUnit(c, it.o, time); else drawEnemy(c, it.o, time); }
    for (const e of g.enemies) if (!e.dead && e.flying) drawEnemy(c, e, time);

    // 영웅: 선택 표시 / 죽었을 때 부활 표시
    const h = g.hero;
    if (h) {
      if (h.dead) {
        c.globalAlpha = 0.5; c.fillStyle = h.color; starPath(c, h.rally.x, h.rally.y, 12, 5.5, 5, -Math.PI / 2); c.fill(); c.globalAlpha = 1;
        c.fillStyle = '#fff'; c.font = 'bold 12px sans-serif'; c.textAlign = 'center'; c.fillText('부활 ' + Math.ceil(h.respT) + '초', h.rally.x, h.rally.y - 18);
      } else if (ui.sel && ui.sel.kind === 'hero') {
        c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = 2; c.setLineDash([5, 4]); heroRing(c, h.x, h.y, h.r, 9, sprite('unitPx', h.heroId)); c.stroke(); c.setLineDash([]);
        if (h.ranged) { c.strokeStyle = 'rgba(255,255,255,.3)'; c.lineWidth = 1.5; c.beginPath(); c.arc(h.x, h.y, h.ranged.range, 0, TAU); c.stroke(); }
        if (PK.dist(h.x, h.y, h.rally.x, h.rally.y) > 6) flag(c, h.rally.x, h.rally.y, h.color);
      }
    }

    // 투사체
    for (const p of g.projectiles) {
      if (p.kind === 'arrow') { const a = p.ang || 0; c.strokeStyle = '#f4f7fb'; c.lineWidth = 2; c.beginPath(); c.moveTo(p.x - Math.cos(a) * 7, p.y - Math.sin(a) * 7); c.lineTo(p.x + Math.cos(a) * 4, p.y + Math.sin(a) * 4); c.stroke(); }
      else if (p.kind === 'knife') { const a = (p.ang || 0) + time * 26; c.strokeStyle = '#f4f7fb'; c.lineWidth = 3; c.beginPath(); c.moveTo(p.x - Math.cos(a) * 7, p.y - Math.sin(a) * 7); c.lineTo(p.x + Math.cos(a) * 7, p.y + Math.sin(a) * 7); c.stroke(); c.fillStyle = p.color; c.beginPath(); c.arc(p.x - Math.cos(a) * 6, p.y - Math.sin(a) * 6, 2.6, 0, TAU); c.fill(); }
      else if (p.kind === 'bolt') { c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.arc(p.x, p.y, 7, 0, TAU); c.fill(); c.fillStyle = p.color; c.beginPath(); c.arc(p.x, p.y, 4.2, 0, TAU); c.fill(); }
      else { c.fillStyle = '#8d939c'; c.beginPath(); c.arc(p.x, p.y, 5, 0, TAU); c.fill(); c.strokeStyle = '#4b515a'; c.lineWidth = 1.5; c.stroke(); }
    }

    drawFx(c);

    // 조준 미리보기(주문·영웅 기술·집결지)
    const arm = ui.arm, pt = ui.pointer;
    if (arm && pt) {
      if (arm.kind === 'spell' && arm.id === 'meteor') {
        const r = PK.SPELLS.meteor.radius;
        c.fillStyle = 'rgba(255,112,67,.2)'; c.strokeStyle = '#ff7043'; c.lineWidth = 2; c.beginPath(); c.arc(pt.x, pt.y, r, 0, TAU); c.fill(); c.stroke();
      } else if (arm.kind === 'spell' && arm.id === 'reinf') {
        const n = g.nearestPath(pt.x, pt.y);
        c.fillStyle = 'rgba(127,178,255,.25)'; c.strokeStyle = '#9fd0ff'; c.lineWidth = 2; c.beginPath(); c.arc(n.x, n.y, 24, 0, TAU); c.fill(); c.stroke();
      } else if (arm.kind === 'skill' && h && !h.dead) {
        const d = h.skills[arm.idx].def;
        c.setLineDash([6, 6]); c.strokeStyle = h.color; c.lineWidth = 1.5; c.beginPath(); c.arc(h.x, h.y, d.range, 0, TAU); c.stroke(); c.setLineDash([]);
        let ax = pt.x, ay = pt.y; const dx = ax - h.x, dy = ay - h.y, dd = Math.hypot(dx, dy) || 1;
        if (dd > d.range) { ax = h.x + (dx / dd) * d.range; ay = h.y + (dy / dd) * d.range; }
        c.fillStyle = 'rgba(255,255,255,.16)'; c.strokeStyle = h.color; c.lineWidth = 2;
        if (d.kind === 'line') { // 내달릴 길: 누른 쪽으로 늘 끝까지 간다
          c.save(); c.translate(h.x, h.y); c.rotate(Math.atan2(dy, dx)); rrect(c, 0, -d.width / 2, d.range, d.width, 8); c.fill(); c.stroke();
          c.fillStyle = h.color; tri(c, d.range - 4, -12, d.range - 4, 12, d.range + 14, 0); c.restore();
        } else if (d.kind === 'barrage' || d.kind === 'dragon') { // 길을 따라 이어지는 자리
          const n = g.nearestPath(ax, ay), back = d.kind === 'dragon' ? d.len : ((d.n - 1) / 2) * d.spread, fore = d.kind === 'dragon' ? 0 : back;
          c.lineCap = 'round'; c.lineJoin = 'round'; c.lineWidth = d.radius * 1.5; c.strokeStyle = 'rgba(255,255,255,.18)'; c.beginPath();
          for (let q = Math.max(0, n.d - back), i = 0; ; q += 14, i++) { const at = Math.min(q, n.d + fore, n.path.total), p = n.path.pos(at); if (i) c.lineTo(p.x, p.y); else c.moveTo(p.x, p.y); if (at < q || q >= n.d + fore) break; }
          c.stroke(); c.lineCap = 'butt';
          c.strokeStyle = h.color; c.lineWidth = 2; c.beginPath(); c.arc(n.x, n.y, 16, 0, TAU); c.stroke();
        } else { c.beginPath(); c.arc(ax, ay, d.radius, 0, TAU); c.fill(); c.stroke(); }
      } else if (arm.kind === 'rally' && arm.tower) {
        const t = arm.tower, n = g.nearestPath(pt.x, pt.y);
        const ok = PK.dist(t.x, t.y, n.x, n.y) <= t.s.range + 14;
        flag(c, n.x, n.y, ok ? '#6bd38a' : '#e05a4a');
      }
    }

    // 적장 체력 막대(둘이 함께 나오면 두 줄, 셋이 나오는 싸움은 한 줄에 나란히). 고국으로 돌아간 장수는 제 머리 위에 따로 보인다
    const bosses = g.enemies.filter((e) => e.boss && !e.back && !e.dead), side = PK.stageBosses(g.stage).length > 2, nb = Math.min(bosses.length, side ? 3 : 2);
    for (let i = 0; i < nb; i++) {
      const boss = bosses[i], w = side ? 250 : 420, x = side ? (PK.W - nb * w - (nb - 1) * 14) / 2 + i * (w + 14) : (PK.W - w) / 2, y = side ? 14 : 14 + i * 32;
      c.fillStyle = 'rgba(0,0,0,.6)'; rrect(c, x - 4, y - 4, w + 8, 26, 8); c.fill();
      c.fillStyle = '#3a2030'; rrect(c, x, y + 10, w, 8, 4); c.fill();
      c.fillStyle = boss.enraged ? '#ff4a3a' : '#d94a6a'; rrect(c, x, y + 10, Math.max(8, w * (boss.hp / boss.hpMax)), 8, 4); c.fill();
      c.fillStyle = '#fff'; c.font = 'bold 12px sans-serif'; c.textAlign = 'center'; c.fillText(boss.t.name + '  ' + Math.ceil(boss.hp) + ' / ' + boss.hpMax, x + w / 2, y + 6);
    }
  };

  /* ── 아이콘(도감·메뉴에서 쓰는 작은 캔버스) ─────────────── */
  R.icon = function (kind, id, size) {
    size = size || 40;
    const el = document.createElement('canvas'), d = PK.clamp(Math.ceil(window.devicePixelRatio || 1), 2, 3);
    el.width = size * d; el.height = size * d; el.style.width = size + 'px'; el.style.height = size + 'px';
    el.className = 'ic';
    const c = el.getContext('2d');
    c.scale(d, d);
    const es = kind === 'enemy' ? enemySprite(PK.ENEMIES[id]) : null;
    const spr = kind === 'enemy' ? es && es.sp : sprite(kind === 'tower' ? 'towerPx' : 'unitPx', kind === 'soldier' && !PK.SPECS[id] ? 'nangdo' : id);
    if (spr) { // 그림이 있으면 칸에 맞춰 넣는다
      const im = rimmed(spr), f = Math.min((size * 0.98) / im.w, (size * 0.98) / im.h, 3);
      c.imageSmoothingEnabled = false; c.drawImage(im.cv, (size - im.w * f) / 2, (size - im.h * f) / 2, im.w * f, im.h * f);
      return el;
    }
    if (kind === 'enemy') {
      const t = PK.ENEMIES[id], ext = featExtent(t), bottom = 1.25;
      const s = Math.min((1.6 * size) / 40, (size * 0.47) / (t.r * Math.max(ext.side, (ext.top + bottom) / 2)));
      c.translate(size / 2, size / 2 + ((ext.top - bottom) / 2) * t.r * s); c.scale(s, s);
      drawEnemy(c, { t, r: t.r, x: 0, y: 0, face: 1, id: 0, armor: t.armor || 0, mr: t.mr || 0, hp: 1, hpMax: 1, boss: t.boss }, 0, true);
    } else if (kind === 'tower') {
      const spec = PK.SPECS[id], type = spec ? spec.base : id, s = size / 60;
      c.translate(size / 2, size / 2 + 12 * s); c.scale(s, s);
      drawTower(c, { x: 0, y: 0, type, spec: spec ? id : null, color: spec ? spec.color : PK.TOWERS[type].color, level: spec ? 4 : 1, aim: -0.5, fireT: 0, silT: 0, cdMul: 1 }, 0, true);
    } else if (kind === 'hero') {
      // 무사의 모습은 위 1.75r · 아래 1.4r · 옆 1.85r 까지 뻗는다(r = 12 × 몸집) — 칸 안에 다 들어오게 줄인다
      const H = PK.HEROES[id], z = (H.look && H.look.size) || 1, s = (size / 40) * (0.84 / Math.max(1, z));
      c.translate(size / 2, size / 2 + 2.2 * s * z); c.scale(s, s);
      drawUnit(c, { kind: 'hero', heroId: id, x: 0, y: 0, r: 12, color: H.color, face: 1, level: 1, hp: 1, hpMax: 1, swingT: 0 }, 0, true);
    } else if (kind === 'soldier') {
      const s = size / 30;
      c.translate(size / 2, size / 2 + 3); c.scale(s, s);
      const troop = PK.SPECS[id] ? id : 'nangdo';
      drawUnit(c, { kind: 'soldier', troop, x: 0, y: 0, r: 8, color: troop === 'nangdo' ? PK.TOWERS.barracks.color : PK.SPECS[troop].color, face: 1, lvl: 1, hp: 1, hpMax: 1, swingT: 0 }, 0, true);
    }
    return el;
  };
  // 지도 미리보기(브리핑 화면)
  R.miniMap = function (stage, w) {
    const h = Math.round((w * PK.H) / PK.W), d = Math.min(2, window.devicePixelRatio || 1);
    const el = document.createElement('canvas');
    el.width = w * d; el.height = h * d; el.style.width = w + 'px'; el.style.height = h + 'px'; el.className = 'minimap';
    const c = el.getContext('2d'), s = (w * d) / PK.W, th = PK.worldOf(stage).theme;
    c.scale(s, s);
    c.fillStyle = th.bg[0]; c.fillRect(0, 0, PK.W, PK.H);
    c.lineJoin = 'round'; c.lineCap = 'round';
    for (const pass of [[PK.PATH_W + 8, th.edge], [PK.PATH_W, th.road]]) {
      c.strokeStyle = pass[1]; c.lineWidth = pass[0];
      for (const p of stage.paths) { c.beginPath(); c.moveTo(p[0][0], p[0][1]); for (let i = 1; i < p.length; i++) c.lineTo(p[i][0], p[i][1]); c.stroke(); }
    }
    c.fillStyle = 'rgba(255,255,255,.75)';
    for (const sp of PK.stageSpots(stage)) { c.beginPath(); c.arc(sp.x, sp.y, 13, 0, TAU); c.fill(); }
    for (const p of stage.paths) {
      const a = p[0], b = p[p.length - 1];
      c.fillStyle = '#ff6b5a'; c.beginPath(); c.arc(PK.clamp(a[0], 26, PK.W - 26), PK.clamp(a[1], 26, PK.H - 26), 22, 0, TAU); c.fill();
      c.fillStyle = '#4aa3ff'; c.beginPath(); c.rect(PK.clamp(b[0], 26, PK.W - 26) - 22, PK.clamp(b[1], 26, PK.H - 26) - 22, 44, 44); c.fill();
    }
    return el;
  };
})();
