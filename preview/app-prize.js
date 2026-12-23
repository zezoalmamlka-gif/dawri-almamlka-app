/* app-prize.js — صورة الجايزة بالحجم الكبير لما اللاعب يدوس على الدايرة. */
(function () {
  'use strict';
  var el = null;
  function css() {
    if (document.getElementById('dp-css')) return;
    var st = document.createElement('style');
    st.id = 'dp-css';
    st.textContent = [
      '.dp-ov{position:fixed;inset:0;z-index:2147483002;background:rgba(4,8,16,.82);',
      'display:flex;align-items:center;justify-content:center;padding:18px;direction:rtl;',
      "font-family:'Noto Kufi Arabic','Segoe UI',Tahoma,system-ui,sans-serif;",
      '-webkit-backdrop-filter:blur(4px);backdrop-filter:blur(4px)}',
      '.dp-card{position:relative;width:100%;max-width:420px;box-sizing:border-box;background:#0f1830;',
      'border:1px solid rgba(255,211,92,.32);border-radius:22px;padding:14px;',
      'box-shadow:0 24px 70px rgba(0,0,0,.66);animation:dp-in 200ms ease-out}',
      '@keyframes dp-in{from{transform:scale(.94);opacity:.5}to{transform:none;opacity:1}}',
      '.dp-img{display:block;margin:0 auto;width:auto;height:auto;max-width:100%;max-height:60vh;',
      'object-fit:contain;border-radius:16px;border:1px solid rgba(255,211,92,.28);background:#0a1220}',
      '.dp-name{margin:14px 4px 4px;font-size:20px;font-weight:800;color:#f4f7ff;text-align:center}',
      '.dp-pts{margin:0 4px 12px;font-size:15px;font-weight:800;color:#ffd35c;text-align:center}',
      '.dp-pts small{color:#8ea3c8;font-weight:700;margin-inline-start:4px}',
      '.dp-x{position:absolute;top:10px;inset-inline-start:10px;width:38px;height:38px;border-radius:50%;',
      'border:1px solid rgba(255,255,255,.2);background:rgba(8,13,24,.85);color:#eaf1ff;font-size:20px;',
      'line-height:1;cursor:pointer;display:flex;align-items:center;justify-content:center}',
      '.dp-x:hover{background:rgba(255,211,92,.2);color:#fff}'
    ].join('');
    document.head.appendChild(st);
  }
  function close() {
    if (el && el.parentNode) el.parentNode.removeChild(el);
    el = null;
    try { document.documentElement.style.overflow = ''; document.body.style.overflow = ''; } catch (e) { }
  }
  window.__dawriOpenPrize = function (prize) {
    if (!prize) return;
    close(); css();
    var wrap = document.createElement('div');
    wrap.className = 'dp-ov';
    wrap.addEventListener('click', function (e) { if (e.target === wrap) close(); });
    var card = document.createElement('div');
    card.className = 'dp-card';
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-modal', 'true');
    card.setAttribute('aria-label', String(prize.name || ''));

    var x = document.createElement('button');
    x.type = 'button'; x.className = 'dp-x'; x.setAttribute('aria-label', 'إغلاق');
    x.textContent = '\u00d7';
    x.addEventListener('click', close);

    var img = document.createElement('img');
    img.className = 'dp-img';
    img.src = prize.photo || '';
    img.alt = String(prize.name || '');

    var nm = document.createElement('div');
    nm.className = 'dp-name';
    nm.textContent = String(prize.name || '');

    var pts = document.createElement('div');
    pts.className = 'dp-pts';
    pts.textContent = Number(prize.points || 0).toLocaleString('en-US');
    var sm = document.createElement('small');
    sm.textContent = 'نقطة';
    pts.appendChild(sm);

    card.appendChild(x); card.appendChild(img); card.appendChild(nm); card.appendChild(pts);
    wrap.appendChild(card);
    document.body.appendChild(wrap);
    el = wrap;
    try { document.documentElement.style.overflow = 'hidden'; document.body.style.overflow = 'hidden'; } catch (e) { }
    document.addEventListener('keydown', function esc(e) {
      if (e.key === 'Escape') { close(); document.removeEventListener('keydown', esc); }
    });
  };
})();
