/*
 * ui-core.js — 화면 공통 도구: 요소 만들기, 화면 전환, 모달.
 */
(function () {
  const PK = (window.PK = window.PK || {});
  const U = (PK.UI = {});

  U.$ = (s, root) => (root || document).querySelector(s);
  U.el = function (tag, props) {
    const e = document.createElement(tag);
    if (props) {
      for (const k in props) {
        const v = props[k];
        if (v == null || v === false) continue;
        if (k === 'class') e.className = v;
        else if (k === 'text') e.textContent = v;
        else if (k === 'html') e.innerHTML = v;
        else if (k === 'style') e.style.cssText = v;
        else if (k === 'disabled') e.disabled = true;
        else if (k.slice(0, 2) === 'on') e.addEventListener(k.slice(2), v);
        else e.setAttribute(k, v);
      }
    }
    const add = (c) => {
      if (c == null || c === false) return;
      if (Array.isArray(c)) c.forEach(add);
      else e.appendChild(typeof c === 'string' || typeof c === 'number' ? document.createTextNode(String(c)) : c);
    };
    for (let i = 2; i < arguments.length; i++) add(arguments[i]);
    return e;
  };
  const el = U.el;

  U.screen = null;
  U.show = function (name) {
    for (const s of document.querySelectorAll('.screen')) s.classList.toggle('on', s.id === 'scr-' + name);
    U.screen = name;
  };

  U.btn = function (label, kind, onClick, extra) {
    const b = el('button', Object.assign({ class: 'btn ' + (kind || ''), type: 'button' }, extra || {}), label);
    b.addEventListener('click', (e) => { if (b.disabled) return; PK.audio.play('ui'); onClick && onClick(e); });
    return b;
  };
  // 별 n개(최대 max). 모양은 CSS clip-path 로 그린다.
  U.stars = function (n, max, cls) {
    const w = el('span', { class: 'stars ' + (cls || '') });
    for (let i = 0; i < (max || 3); i++) w.appendChild(el('i', { class: 'star' + (i < n ? ' on' : '') }));
    return w;
  };
  U.shape = (cls) => el('i', { class: 'shp ' + cls });

  /* ── 모달(겹쳐 띄울 수 있다) ── */
  const stack = [];
  U.modalOpen = () => stack.length > 0;
  U.modal = function (o) {
    const root = U.$('#modal-root');
    const box = el('div', { class: 'modal ' + (o.cls || ''), role: 'dialog', 'aria-modal': 'true' });
    const closable = o.closable !== false;
    const rec = { back: null, onClose: o.onClose };
    if (o.title || closable) {
      box.appendChild(el('div', { class: 'modal-head' },
        el('h2', { text: o.title || '' }),
        closable ? el('button', { class: 'xbtn', type: 'button', 'aria-label': '닫기', onclick: () => { PK.audio.play('ui'); U.closeModal(rec); } }, '✕') : null));
    }
    const body = el('div', { class: 'modal-body' });
    if (o.body) body.appendChild(o.body);
    box.appendChild(body);
    if (o.buttons && o.buttons.length) {
      const foot = el('div', { class: 'modal-foot' });
      for (const b of o.buttons) if (b) foot.appendChild(b);
      box.appendChild(foot);
    }
    const back = el('div', { class: 'modal-back' }, box);
    if (closable) back.addEventListener('pointerdown', (e) => { if (e.target === back) U.closeModal(rec); });
    rec.back = back; rec.box = box; rec.body = body; rec.closable = closable;
    root.appendChild(back);
    stack.push(rec);
    return rec;
  };
  U.closeModal = function (rec) {
    rec = rec || stack[stack.length - 1];
    if (!rec) return;
    const i = stack.indexOf(rec);
    if (i < 0) return;
    stack.splice(i, 1);
    rec.back.remove();
    if (rec.onClose) rec.onClose();
  };
  U.closeAll = function () { while (stack.length) { const r = stack.pop(); r.back.remove(); } };
  U.topModal = () => stack[stack.length - 1] || null;
  U.confirm = function (title, text, yes, onYes) {
    const m = U.modal({ title, cls: 'small', body: el('p', { class: 'lead', text }),
      buttons: [U.btn('취소', 'ghost', () => U.closeModal(m)), U.btn(yes, 'danger', () => { U.closeModal(m); onYes(); })] });
    return m;
  };
  window.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    const t = U.topModal();
    if (t && t.closable) { e.stopImmediatePropagation(); U.closeModal(t); }
  }, true);
})();
