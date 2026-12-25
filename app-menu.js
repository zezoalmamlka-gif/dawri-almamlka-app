/* app-menu.js — قائمة تطبيق اللاعبين (دوري المملكة).
   بتشتغل جوه التطبيق بس (WebView / standalone)، وبتفتح من زرار القائمة اللي في الهيدر. */
(function () {
  'use strict';

  var SITE = 'https://zezoalmamlka-gif.github.io/dawri-almamlka-app/';
  var SIGNUP = 'https://forms.gle/x7DuaHYH9utTEUci9';
  var SUPPORT = '01061767876';

  var sheetEl = null;
  var ICO = {"site": "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.9\" stroke-linecap=\"round\"><circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"M3.5 9h17M3.5 15h17M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18\"/></svg>", "phone": "<svg viewBox=\"0 0 24 24\" fill=\"currentColor\"><path d=\"M6.6 3.5a1.6 1.6 0 0 1 1.5 1l.8 2.2c.2.5 0 1.1-.4 1.5l-1 .9c-.3.3-.4.7-.2 1.1a12 12 0 0 0 5.5 5.5c.4.2.8.1 1.1-.2l.9-1c.4-.4 1-.6 1.5-.4l2.2.8c.6.2 1 .8 1 1.5v2.1c0 .9-.8 1.6-1.7 1.5C10.4 19.4 4.6 13.6 3.7 5.2c-.1-.9.6-1.7 1.5-1.7h1.4Z\"/></svg>", "arrow": "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.1\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M8 16 16 8M9 8h7v7\"/></svg>", "play": "<svg viewBox=\"0 0 24 24\" fill=\"currentColor\"><path d=\"M8.5 5.6c0-.9 1-1.5 1.8-1l8.2 5.1c.7.5.7 1.5 0 2l-8.2 5.1c-.8.5-1.8-.1-1.8-1V5.6Z\"/></svg>", "lock": "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.9\" stroke-linecap=\"round\"><rect x=\"4.5\" y=\"10.5\" width=\"15\" height=\"10\" rx=\"3\"/><path d=\"M8 10.5V8a4 4 0 0 1 8 0v2.5\"/><circle cx=\"12\" cy=\"15.5\" r=\"1.3\" fill=\"currentColor\" stroke=\"none\"/></svg>", "user": "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.9\" stroke-linecap=\"round\"><circle cx=\"12\" cy=\"8.5\" r=\"3.7\"/><path d=\"M4.8 20c.9-3.4 3.8-5.2 7.2-5.2s6.3 1.8 7.2 5.2\"/></svg>"};

  function css() {
    if (document.getElementById('dm-css')) return;
    var st = document.createElement('style');
    st.id = 'dm-css';
    st.textContent = [
      '.dm-overlay{position:fixed;inset:0;z-index:2147483000;background:rgba(4,8,16,.72);',
      'display:flex;align-items:flex-end;justify-content:center;direction:rtl;',
      "font-family:'Noto Kufi Arabic','Segoe UI',Tahoma,system-ui,sans-serif}",
      '.dm-sheet{width:100%;max-width:520px;max-height:88vh;overflow-y:auto;box-sizing:border-box;background:#0f1830;',
      'border:1px solid rgba(255,211,92,.28);border-bottom:0;border-radius:22px 22px 0 0;',
      'padding:14px 14px calc(26px + env(safe-area-inset-bottom,0px));',
      'box-shadow:0 -14px 44px rgba(0,0,0,.6);animation:dm-up 220ms ease-out}',
      '@keyframes dm-up{from{transform:translateY(18px);opacity:.4}to{transform:none;opacity:1}}',
      '.dm-head{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:2px 6px 12px}',
      '.dm-title{font-size:18px;font-weight:800;color:#ffd35c}',
      '.dm-x{border:0;background:rgba(255,255,255,.06);color:#cfd8ea;width:36px;height:36px;border-radius:12px;',
      'font-size:20px;line-height:1;cursor:pointer}',
      '.dm-list{display:flex;flex-direction:column;gap:8px}',
      '.dm-item{display:flex;align-items:center;gap:12px;width:100%;box-sizing:border-box;text-align:right;',
      'padding:14px 14px;border-radius:14px;border:1px solid rgba(124,160,255,.16);',
      'background:rgba(124,160,255,.05);color:#eef3ff;font:800 16px/1.2 inherit;cursor:pointer;',
      'text-decoration:none;min-height:54px}',
      '.dm-item:active{background:rgba(255,211,92,.14)}',
      '.dm-item .dm-ico{flex:0 0 34px;width:34px;height:34px;border-radius:11px;display:inline-flex;',
      '.dm-item .dm-ico svg{width:18px;height:18px;display:block}',
      'align-items:center;justify-content:center;background:rgba(255,211,92,.14);color:#ffd35c;font-size:16px}',
      '.dm-item .dm-sub{display:block;font-size:12px;font-weight:700;color:#8ea3c8;margin-top:4px;direction:ltr;text-align:right}',
      '.dm-note{margin:12px 6px 0;font-size:12.5px;line-height:1.6;color:#8ea3c8;text-align:center;min-height:18px}',
      '.dm-note.bad{color:#ffb020}',
      '.dm-soon{width:100%;max-width:420px;margin:auto;box-sizing:border-box;background:#0f1830;',
      'border:1px solid rgba(255,211,92,.3);border-radius:22px;padding:26px 20px 20px;',
      'box-shadow:0 20px 60px rgba(0,0,0,.6);animation:dm-up 220ms ease-out;text-align:center}',
      '.dm-soon-ico{color:#ffd35c;line-height:0;margin-bottom:12px}',
      '.dm-soon-title{font-size:22px;font-weight:800;color:#ffd35c;margin-bottom:6px}',
      '.dm-soon-badge{display:inline-block;margin-bottom:16px;padding:5px 12px;border-radius:999px;',
      'background:rgba(255,211,92,.14);border:1px solid rgba(255,211,92,.35);color:#ffd35c;',
      'font-size:12.5px;font-weight:800}',
      '.dm-soon-line{font-size:15px;line-height:1.75;color:#dbe5f7;margin:0 0 10px}',
      '.dm-soon-btn{width:100%;margin-top:14px;border:0;border-radius:14px;background:#ffd35c;color:#0b1220;',
      'font:800 16px/1 inherit;padding:15px;cursor:pointer}'
    ].join('');
    document.head.appendChild(st);
  }

  function close() {
    if (sheetEl && sheetEl.parentNode) sheetEl.parentNode.removeChild(sheetEl);
    sheetEl = null;
    try { document.documentElement.style.overflow = ''; document.body.style.overflow = ''; } catch (e) { }
  }

  function note(text, bad) {
    var n = document.getElementById('dm-note');
    if (!n) return;
    n.textContent = text || '';
    n.className = 'dm-note' + (bad ? ' bad' : '');
  }

  function item(icon, label, sub, handler, href) {
    var el = document.createElement(href ? 'a' : 'button');
    if (href) {
      el.href = href;
      el.target = '_blank';
      el.rel = 'noopener noreferrer';
    } else {
      el.type = 'button';
    }
    el.className = 'dm-item';
    var ico = document.createElement('span');
    ico.className = 'dm-ico';
    ico.setAttribute('aria-hidden', 'true');
    ico.innerHTML = icon;
    var wrap = document.createElement('span');
    wrap.style.flex = '1 1 auto';
    wrap.textContent = label;
    if (sub) {
      var s = document.createElement('span');
      s.className = 'dm-sub';
      s.textContent = sub;
      wrap.appendChild(s);
    }
    el.appendChild(ico);
    el.appendChild(wrap);
    if (handler) el.addEventListener('click', handler);
    return el;
  }

  function account(kind) {
    var panel = kind === 'password' ? 'password' : 'account';
    var api = window.__dawriAccount;
    if (api && typeof api.open === 'function') {
      close();
      try { api.open(panel); return; } catch (e) { }
    }
    close();
    window.location.href = 'gate.html?auth=1&panel=' + panel;
  }

  function openSoon() {
    close();
    css();
    var wrap = document.createElement('div');
    wrap.className = 'dm-overlay';
    wrap.style.alignItems = 'center';
    wrap.style.padding = '18px';
    wrap.addEventListener('click', function (e) { if (e.target === wrap) close(); });

    var card = document.createElement('div');
    card.className = 'dm-soon';
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-label', 'بلياردو أونلاين — جاري العمل عليها');

    var ico = document.createElement('div');
    ico.className = 'dm-soon-ico';
    ico.setAttribute('aria-hidden', 'true');
    ico.innerHTML = '<svg viewBox="0 0 24 24" width="44" height="44" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="12" cy="12" r="9.2"/><circle cx="12" cy="12" r="3.4" fill="currentColor" stroke="none"/></svg>';

    var title = document.createElement('div');
    title.className = 'dm-soon-title';
    title.textContent = 'بلياردو أونلاين';

    var badge = document.createElement('div');
    badge.className = 'dm-soon-badge';
    badge.textContent = 'جاري العمل عليها';

    var l1 = document.createElement('p');
    l1.className = 'dm-soon-line';
    l1.textContent = 'بنشتغل عليها دلوقتي: هتلاعب أصحابك بلياردو من موبايلك.';
    var l2 = document.createElement('p');
    l2.className = 'dm-soon-line';
    l2.textContent = 'وكل مكسب هيتحسبلك نقاط في الدوري. هنعلن أول ما تبقى جاهزة.';

    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'dm-soon-btn';
    btn.textContent = 'رجعني للترتيب';
    btn.addEventListener('click', function () {
      close();
      if (window.__dawriGoSlide) window.__dawriGoSlide('rank');
    });

    card.appendChild(ico);
    card.appendChild(title);
    card.appendChild(badge);
    card.appendChild(l1);
    card.appendChild(l2);
    card.appendChild(btn);
    wrap.appendChild(card);
    document.body.appendChild(wrap);
    sheetEl = wrap;
    try { document.documentElement.style.overflow = 'hidden'; document.body.style.overflow = 'hidden'; } catch (e) { }
  }

  function open() {
    if (sheetEl) return;
    css();
    var wrap = document.createElement('div');
    wrap.className = 'dm-overlay';
    wrap.id = 'dm-overlay';
    wrap.addEventListener('click', function (e) { if (e.target === wrap) close(); });

    var sheet = document.createElement('div');
    sheet.className = 'dm-sheet';
    sheet.setAttribute('role', 'menu');
    sheet.setAttribute('aria-label', 'قائمة التطبيق');

    var head = document.createElement('div');
    head.className = 'dm-head';
    var title = document.createElement('div');
    title.className = 'dm-title';
    title.textContent = 'القائمة';
    var x = document.createElement('button');
    x.type = 'button';
    x.className = 'dm-x';
    x.setAttribute('aria-label', 'إغلاق');
    x.textContent = '\u00d7';
    x.addEventListener('click', close);
    head.appendChild(title);
    head.appendChild(x);

    var list = document.createElement('div');
    list.className = 'dm-list';
    list.appendChild(item(ICO.site, 'الموقع', 'موقع الدوري', null, SITE));
    list.appendChild(item(ICO.phone, 'الدعم', SUPPORT, null, 'tel:' + SUPPORT));
    list.appendChild(item(ICO.play, 'اللعب أونلاين', 'جاري العمل عليها', openSoon));
    var signed = false;
    try { var sess = JSON.parse(localStorage.getItem('dawri:account:v1') || 'null'); signed = !!(sess && sess.token); } catch (e) { }
    list.appendChild(item(ICO.user, signed ? 'إعدادات حسابي' : 'دخول / حسابي', null, function () { account('account'); }));

    var nt = document.createElement('div');
    nt.className = 'dm-note';
    nt.id = 'dm-note';

    sheet.appendChild(head);
    sheet.appendChild(list);
    sheet.appendChild(nt);
    wrap.appendChild(sheet);
    document.body.appendChild(wrap);
    sheetEl = wrap;
    try { document.documentElement.style.overflow = 'hidden'; document.body.style.overflow = 'hidden'; } catch (e) { }
  }

  window.__dawriOpenMenu = open;
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && sheetEl) close();
  });
})();
