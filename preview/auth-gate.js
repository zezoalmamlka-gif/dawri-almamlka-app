/* auth-gate.js — شاشة دخول تطبيق اللاعبين (دوري المملكة).
   - بتشتغل لما LIVE يبقى true، أو في المعاينة بلينك ?auth=1
   - لو أي حاجة وقعت، الشاشة بتشيل نفسها والتطبيق بيفضل شغال زي ما هو. */
(function () {
  'use strict';

  var LIVE = false;                       /* ← بتتحول true لما زياد يقول «انشر» */
  var preview = /[?&]auth=1(?:&|$)/.test(location.search);
  var wantPanel = (location.search.match(/[?&]panel=(account|password)/) || [])[1] || '';
  var appMode = (function () {
    try {
      var ua = String(navigator.userAgent || '');
      if (/\bwv\b/i.test(ua) || /DawriViewersApp\//i.test(ua)) return true;
      if (navigator.standalone === true) return true;
      if (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) return true;
    } catch (e) { }
    return false;
  })();
  var autoBoot = LIVE || preview || wantPanel;
  if (!autoBoot && !appMode) return;

  var API = 'https://dawri-auth.zezoalmamlka.workers.dev';
  var BRIDGE = 'https://script.google.com/macros/s/AKfycbyghHTkuQNbF8zvvsMuxWC9RDUQcL67ggMyOdWF3qXolCh9YuZMzweZepa9aPmzEmA35Q/exec';
  var VIEW_KEY = 'vw-5Qm2nR8tZ1yL7cK4bX9aD3hJ';
  var SKEY = 'dawri:account:v1';
  var Z = 2147483990;

  var session = null;
  var boardCache = null;
  var gateEl = null, chipEl = null, sheetEl = null;

  function readSession() {
    try {
      var s = JSON.parse(localStorage.getItem(SKEY) || 'null');
      if (s && s.token && s.phone) return s;
    } catch (e) { }
    return null;
  }
  function saveSession(s) {
    session = s;
    try { localStorage.setItem(SKEY, JSON.stringify(s)); } catch (e) { }
  }
  function clearSession() {
    session = null;
    try { localStorage.removeItem(SKEY); } catch (e) { }
  }
  function el(tag, cls, html) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    return e;
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  function post(path, body) {
    var ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = ctl ? setTimeout(function () { ctl.abort(); }, 15000) : null;
    return fetch(API + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body || {}),
      signal: ctl ? ctl.signal : undefined
    }).then(function (r) {
      if (timer) clearTimeout(timer);
      return r.json().catch(function () { return { ok: false, error: 'bad', message: 'مشكلة في السيرفر' }; });
    }, function (e) {
      if (timer) clearTimeout(timer);
      throw e;
    });
  }
  function get(path) {
    return fetch(API + path, { cache: 'no-store' }).then(function (r) { return r.json(); });
  }

  /* ---------- ستايل ---------- */
  function injectCss() {
    if (document.getElementById('dg-css')) return;
    var css = ''
      + '.dg-overlay{position:fixed;inset:0;z-index:' + Z + ';background:radial-gradient(1200px 600px at 50% -10%,#16203a 0%,#0a1020 62%);'
      + 'display:flex;align-items:center;justify-content:center;padding:18px;overflow-y:auto;direction:rtl;'
      + "font-family:'Noto Kufi Arabic','Segoe UI',Tahoma,system-ui,sans-serif;color:#f4f7ff}"
      + '.dg-card{width:100%;max-width:420px;background:rgba(17,26,46,.92);border:1px solid rgba(255,211,92,.22);border-radius:18px;'
      + 'padding:22px 18px;box-shadow:0 20px 60px rgba(0,0,0,.55)}'
      + '.dg-logo{display:block;width:88px;height:88px;margin:0 auto 12px;border-radius:50%;object-fit:cover;'
      + 'box-shadow:0 0 0 1.5px rgba(255,211,92,.45),0 0 40px rgba(255,196,46,.26)}'
      + '.dg-title{font-size:24px;font-weight:800;color:#ffd35c;text-align:center;letter-spacing:.4px}'
      + '.dg-sub{font-size:13px;color:#9fb0cc;text-align:center;margin:2px 0 16px}'
      + '.dg-tabs{display:flex;gap:6px;background:#0d1526;border:1px solid #26314a;border-radius:12px;padding:4px;margin-bottom:16px}'
      + '.dg-tab{flex:1;border:0;background:transparent;color:#9fb0cc;font:800 14px/1 inherit;padding:10px 6px;border-radius:9px;cursor:pointer}'
      + '.dg-tab.on{background:#ffd35c;color:#0b1220}'
      + '.dg-field{margin-bottom:11px}'
      + '.dg-label{display:block;font-size:12px;color:#9fb0cc;font-weight:700;margin-bottom:5px}'
      + '.dg-input{width:100%;box-sizing:border-box;padding:12px;border-radius:11px;border:1px solid #26314a;background:#0d1526;'
      + 'color:#f4f7ff;font:700 16px/1.2 inherit;outline:none}'
      + '.dg-input:focus{border-color:rgba(255,211,92,.75)}'
      + '.dg-btn{width:100%;border:0;border-radius:12px;background:#ffd35c;color:#0b1220;font:800 16px/1 inherit;padding:14px;cursor:pointer}'
      + '.dg-btn[disabled]{opacity:.6}'
      + '.dg-btn2{width:100%;border:1px solid #2b3a58;border-radius:12px;background:#1b2740;color:#eaf1ff;font:800 14px/1 inherit;padding:12px;cursor:pointer;margin-top:9px}'
      + '.dg-msg{font-size:13px;font-weight:700;margin:9px 0 0;min-height:18px}'
      + '.dg-msg.err{color:#ff8f8f}.dg-msg.ok{color:#39d98a}.dg-msg.warn{color:#ffb020}'
      + '.dg-games{display:flex;gap:6px}'
      + '.dg-game{flex:1;border:1px solid #26314a;background:#0d1526;color:#9fb0cc;font:800 13px/1 inherit;padding:11px 4px;border-radius:10px;cursor:pointer}'
      + '.dg-game.on{background:#ffd35c;color:#0b1220;border-color:#ffd35c}'
      + '.dg-note{margin-top:16px;border-top:1px dashed #26314a;padding-top:14px}'
      + '.dg-note h4{margin:0 0 6px;font-size:13px;color:#ffd35c}'
      + '.dg-note p{margin:0 0 10px;font-size:12.5px;color:#9fb0cc;line-height:1.7}'
      + '.dg-skip{width:100%;border:0;background:transparent;color:#9fb0cc;font:700 13px/1.5 inherit;padding:10px;cursor:pointer;text-decoration:underline}'
      + '.dg-chipbar{display:flex;justify-content:flex-start;align-items:center;padding:6px 12px 0;position:relative;z-index:5}'
      + '.dg-chip{position:relative;display:inline-flex;align-items:center;gap:5px;background:rgba(12,18,32,.92);border:1px solid rgba(255,211,92,.42);'
      + 'border-radius:99px;padding:5px 10px 5px 9px;color:#eaf1ff;font:800 12px/1.35 inherit;direction:rtl;cursor:pointer;'
      + 'box-shadow:0 4px 14px rgba(0,0,0,.4);max-width:52vw}'
      + '.dg-chip-ic{width:15px;height:15px;flex:0 0 auto;color:#ffd35c;display:block}'
      + '.dg-chip b{color:#ffd35c;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:34vw}'
      + '.dg-row{display:flex;justify-content:space-between;gap:10px;font-size:13.5px;padding:7px 0;border-bottom:1px solid #1d2740}'
      + '.dg-row span{color:#9fb0cc}.dg-row b{font-weight:800}'
      + '.dg-big{font-size:15px;font-weight:800;color:#ffd35c;text-align:center;margin:6px 0 14px}'
      + '.dg-hintline{font-size:12px;color:#9fb0cc;line-height:1.7;margin:10px 0 0}';
    var st = document.createElement('style');
    st.id = 'dg-css';
    st.textContent = css;
    document.head.appendChild(st);
  }

  function lockScroll(on) {
    try {
      document.documentElement.style.overflow = on ? 'hidden' : '';
      document.body.style.overflow = on ? 'hidden' : '';
    } catch (e) { }
  }

  /* ---------- شاشة الدخول ---------- */
  function renderGate() {
    if (gateEl) return;
    injectCss();
    lockScroll(true);
    var wrap = el('div', 'dg-overlay');
    wrap.id = 'dg-gate';
    wrap.innerHTML = ''
      + '<div class="dg-card">'
      + '  <img class="dg-logo" src="logo.webp" alt="صالة المملكة" width="88" height="88">'
      + '  <div class="dg-title">دوري المملكة</div>'
      + '  <div class="dg-sub">تطبيق اللاعبين</div>'
      + '  <div class="dg-tabs">'
      + '    <button class="dg-tab on" data-tab="login" type="button">دخول</button>'
      + '    <button class="dg-tab" data-tab="new" type="button">حساب جديد</button>'
      + '  </div>'
      + '  <form id="dg-form-login" autocomplete="on">'
      + '    <div class="dg-field"><label class="dg-label" for="dg-lphone">رقم الموبايل</label>'
      + '      <input class="dg-input" id="dg-lphone" name="phone" type="tel" inputmode="numeric" placeholder="01xxxxxxxxx" dir="ltr" style="text-align:right" autocomplete="tel"></div>'
      + '    <div class="dg-field"><label class="dg-label" for="dg-lpass">الباسورد</label>'
      + '      <input class="dg-input" id="dg-lpass" name="password" type="password" placeholder="••••••" dir="ltr" style="text-align:right" autocomplete="current-password"></div>'
      + '    <button class="dg-btn" type="submit" id="dg-lbtn">دخول</button>'
      + '    <div class="dg-msg" id="dg-lmsg"></div>'
      + '  </form>'
      + '  <form id="dg-form-new" style="display:none" autocomplete="on">'
      + '    <div class="dg-field"><label class="dg-label" for="dg-nname">الاسم</label>'
      + '      <input class="dg-input" id="dg-nname" name="name" type="text" placeholder="اسمك زي ما هو في الدوري" autocomplete="name"></div>'
      + '    <div class="dg-field"><label class="dg-label" for="dg-nphone">رقم الموبايل</label>'
      + '      <input class="dg-input" id="dg-nphone" name="phone" type="tel" inputmode="numeric" placeholder="01xxxxxxxxx" dir="ltr" style="text-align:right" autocomplete="tel"></div>'
      + '    <div class="dg-field"><label class="dg-label" for="dg-npass">اختار باسورد (٦ حروف أو أرقام على الأقل)</label>'
      + '      <input class="dg-input" id="dg-npass" name="password" type="password" placeholder="••••••" dir="ltr" style="text-align:right" autocomplete="new-password"></div>'
      + '    <div class="dg-field"><label class="dg-label">بتلعب إيه؟</label>'
      + '      <div class="dg-games">'
      + '        <button type="button" class="dg-game on" data-game="بلايردو">بلايردو</button>'
      + '        <button type="button" class="dg-game" data-game="بلايستيشن">بلايستيشن</button>'
      + '        <button type="button" class="dg-game" data-game="الاثنين">الاثنين</button>'
      + '      </div></div>'
      + '    <button class="dg-btn" type="submit" id="dg-nbtn">اعمل حساب</button>'
      + '    <div class="dg-msg" id="dg-nmsg"></div>'
      + '  </form>'
      + '  <div class="dg-note">'
      + '    <h4>مسجل معانا قبل كده؟</h4>'
      + '    <p>حسابك موجود بالفعل، بس الباسورد بتاعك هتاخده من <b>الإدارة في الصالة</b>. كلّم الكاشير ويادّيك باسوردك، وبعدها تقدر تغيّره من هنا في أي وقت.</p>'
      + '    <button class="dg-skip" id="dg-skip" type="button">متابعة من غير حساب</button>'
      + '  </div>'
      + '</div>';
    document.body.appendChild(wrap);
    gateEl = wrap;

    var tabs = wrap.querySelectorAll('.dg-tab');
    var fLogin = wrap.querySelector('#dg-form-login');
    var fNew = wrap.querySelector('#dg-form-new');
    for (var i = 0; i < tabs.length; i++) {
      tabs[i].addEventListener('click', function () {
        var which = this.getAttribute('data-tab');
        for (var j = 0; j < tabs.length; j++) tabs[j].classList.toggle('on', tabs[j] === this);
        fLogin.style.display = which === 'login' ? '' : 'none';
        fNew.style.display = which === 'new' ? '' : 'none';
      });
    }
    fLogin.addEventListener('submit', function (e) {
      e.preventDefault();
      submitLogin(wrap);
    });
    fNew.addEventListener('submit', function (e) {
      e.preventDefault();
      submitRegister(wrap);
    });
    var gameBtns = wrap.querySelectorAll('.dg-game');
    wrap.__game = 'بلايردو';
    for (var gi = 0; gi < gameBtns.length; gi++) {
      gameBtns[gi].addEventListener('click', function () {
        for (var gj = 0; gj < gameBtns.length; gj++) gameBtns[gj].classList.toggle('on', gameBtns[gj] === this);
        wrap.__game = this.getAttribute('data-game');
      });
    }
    wrap.querySelector('#dg-skip').addEventListener('click', closeGate);

    setTimeout(function () {
      var f = wrap.querySelector('#dg-lphone');
      if (f && !session) { try { f.focus(); } catch (e) { } }
    }, 350);
  }

  function setMsg(id, text, kind) {
    var m = document.getElementById(id);
    if (!m) return;
    m.textContent = text || '';
    m.className = 'dg-msg' + (kind ? ' ' + kind : '');
  }

  function submitLogin(root) {
    var phone = (root.querySelector('#dg-lphone').value || '').trim();
    var pass = root.querySelector('#dg-lpass').value || '';
    var btn = root.querySelector('#dg-lbtn');
    setMsg('dg-lmsg', '');
    if (!phone) { setMsg('dg-lmsg', 'اكتب رقم الموبايل', 'err'); return; }
    if (!pass) { setMsg('dg-lmsg', 'اكتب الباسورد', 'err'); return; }
    btn.disabled = true; btn.textContent = 'بستنى…';
    post('/api/login', { phone: phone, password: pass }).then(function (r) {
      btn.disabled = false; btn.textContent = 'دخول';
      if (r && r.ok && r.token) { onAuthed(r); return; }
      if (r && r.error === 'needs_password') { setMsg('dg-lmsg', r.message, 'warn'); return; }
      setMsg('dg-lmsg', (r && r.message) || 'مش عارف أدخّلك دلوقتي', 'err');
    }).catch(function () {
      btn.disabled = false; btn.textContent = 'دخول';
      setMsg('dg-lmsg', 'مش قادر أوصل للسيرفر — اتأكد من النت وجرّب تاني، أو كمّل من غير حساب.', 'err');
    });
  }

  function submitRegister(root) {
    var name = (root.querySelector('#dg-nname').value || '').trim();
    var phone = (root.querySelector('#dg-nphone').value || '').trim();
    var pass = root.querySelector('#dg-npass').value || '';
    var btn = root.querySelector('#dg-nbtn');
    setMsg('dg-nmsg', '');
    if (name.length < 3) { setMsg('dg-nmsg', 'اكتب اسمك بالكامل', 'err'); return; }
    if (!phone) { setMsg('dg-nmsg', 'اكتب رقم الموبايل', 'err'); return; }
    if (pass.length < 6) { setMsg('dg-nmsg', 'الباسورد لازم ٦ حروف أو أرقام على الأقل', 'err'); return; }
    btn.disabled = true; btn.textContent = 'بستنى…';
    post('/api/register', { name: name, phone: phone, password: pass, game: root.__game || 'بلايردو' }).then(function (r) {
      btn.disabled = false; btn.textContent = 'اعمل حساب';
      if (r && r.ok && r.token) { onAuthed(r); return; }
      setMsg('dg-nmsg', (r && r.message) || 'مش عارف أعمل الحساب دلوقتي', 'err');
    }).catch(function () {
      btn.disabled = false; btn.textContent = 'اعمل حساب';
      setMsg('dg-nmsg', 'مش قادر أوصل للسيرفر — اتأكد من النت وجرّب تاني.', 'err');
    });
  }

  function onAuthed(r) {
    saveSession({ token: r.token, name: (r.profile && r.profile.name) || '', phone: (r.profile && r.profile.phone) || '', league: !!(r.form_sent || (r.profile && r.profile.league)), joined: (r.profile && r.profile.joined) || Date.now(), at: Date.now() });
    closeGate();
    if (wantPanel) { openSheet(wantPanel); return; }
    showWelcome(r.profile || {});
  }

  function closeGate() {
    if (gateEl && gateEl.parentNode) gateEl.parentNode.removeChild(gateEl);
    gateEl = null;
    lockScroll(false);
    renderChip();
  }

  /* ---------- نقاط اللاعب ---------- */
  function joinedText(ts) {
    var n = Number(ts || 0);
    if (!n) return '—';
    var d = new Date(n);
    var months = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
    return d.getDate() + ' ' + months[d.getMonth()] + ' ' + d.getFullYear();
  }
  function normName(s) {
    return String(s || '').replace(/[\u0640\u064B-\u0652]/g, '').replace(/\s+/g, ' ').trim();
  }
  function loadBoard() {
    if (boardCache) return Promise.resolve(boardCache);
    var ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = ctl ? setTimeout(function () { ctl.abort(); }, 12000) : null;
    return fetch(BRIDGE + '?key=' + encodeURIComponent(VIEW_KEY) + '&action=board&_t=' + Date.now(), { signal: ctl ? ctl.signal : undefined })
      .then(function (r) { if (timer) clearTimeout(timer); return r.json(); })
      .then(function (j) {
        if (j && j.ok && j.players) { boardCache = j.players; return boardCache; }
        return null;
      }, function () { if (timer) clearTimeout(timer); return null; });
  }
  function myStanding(name) {
    return loadBoard().then(function (players) {
      if (!players) return null;
      var target = normName(name);
      if (!target) return null;
      var hits = [];
      for (var i = 0; i < players.length; i++) {
        if (normName(players[i].name) === target) hits.push({ rank: i + 1, points: Number(players[i].total) || 0, name: players[i].name });
      }
      if (hits.length === 1) return hits[0];
      if (hits.length > 1) return { ambiguous: true, count: hits.length };
      return { none: true };
    });
  }

  /* ---------- ترحيب بعد الدخول ---------- */
  function showWelcome(profile) {
    injectCss();
    var wrap = el('div', 'dg-overlay');
    wrap.innerHTML = ''
      + '<div class="dg-card">'
      + '  <div class="dg-title">أهلاً ' + esc((profile.name || '').split(' ')[0]) + '</div>'
      + '  <div class="dg-sub">' + (profile.league ? 'حسابك جاهز ومسجل في الدوري' : 'حسابك جاهز') + '</div>'
      + '  <div id="dg-wbody"><div class="dg-big">بنجيب نقطك…</div></div>'
      + '  <button class="dg-btn" id="dg-wgo">يلا نبدأ</button>'
      + '</div>';
    document.body.appendChild(wrap);
    lockScroll(true);
    wrap.querySelector('#dg-wgo').addEventListener('click', function () {
      if (wrap.parentNode) wrap.parentNode.removeChild(wrap);
      lockScroll(false);
      renderChip();
    });
    myStanding(profile.name).then(function (s) {
      var body = document.getElementById('dg-wbody');
      if (!body) return;
      if (!s) { body.innerHTML = '<div class="dg-big">أهلاً بيك في الدوري</div>'; return; }
      if (s.ambiguous) { body.innerHTML = '<div class="dg-big">في أكتر من لاعب بالاسم ده — كلّم الإدارة تظبط الاسم</div>'; return; }
      if (s.none) { body.innerHTML = '<div class="dg-big">لسه مفيش نقاط مسجلة على الاسم ده — أول ما تلعب هتظهر</div>'; return; }
      body.innerHTML = '<div class="dg-row"><span>نقطك</span><b>' + s.points + '</b></div>'
        + '<div class="dg-row"><span>مركزك</span><b>' + s.rank + '</b></div>';
    });
  }

  /* ---------- شريط الحساب ---------- */
  function placeChip() {
    if (!chipEl) return;
    var dock = document.querySelector('.lg-slide[data-slide="rules"] .lg-rules-cta');
    if (!dock) dock = document.querySelector('.lg-rules-cta');
    var bar = document.getElementById('dg-chipbar');
    if (dock) {
      if (bar && bar.parentNode) bar.parentNode.removeChild(bar);
      if (chipEl.parentNode !== dock) dock.appendChild(chipEl);
      return;
    }
    var head = document.querySelector('.lg-head');
    if (!bar) { bar = el('div', 'dg-chipbar'); bar.id = 'dg-chipbar'; }
    if (head && head.parentNode) {
      if (bar.parentNode !== head.parentNode || bar.previousElementSibling !== head) {
        head.parentNode.insertBefore(bar, head.nextSibling);
      }
    } else if (!bar.parentNode) {
      document.body.appendChild(bar);
    }
    if (chipEl.parentNode !== bar) bar.appendChild(chipEl);
  }
  function watchChip() {
    try {
      var root = document.body;
      if (!root || root.__dgChipWatch) return;
      root.__dgChipWatch = true;
      var obs = new MutationObserver(function () {
        if (!chipEl || !session) return;
        var dock = document.querySelector('.lg-rules-cta');
        if (dock) { if (chipEl.parentNode !== dock) placeChip(); return; }
        var bar = document.getElementById('dg-chipbar');
        var head = document.querySelector('.lg-head');
        if (!bar || bar.previousElementSibling !== head || chipEl.parentNode !== bar) placeChip();
      });
      obs.observe(root, { childList: true, subtree: true });
    } catch (e) { }
  }

  function renderChip() {
    if (!session) return;
    if (chipEl && document.body.contains(chipEl)) return;
    injectCss();
    chipEl = el('div', 'dg-chip');
    chipEl.innerHTML = '<svg class="dg-chip-ic" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="3.6" fill="none" stroke="currentColor" stroke-width="1.9"/><path d="M4.6 20.4c0-3.7 3.3-6 7.4-6s7.4 2.3 7.4 6" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg><b>' + esc((session.name || '').split(' ')[0]) + '</b>';
    chipEl.addEventListener('click', openSheet);
    placeChip();
    watchChip();
  }

  function openSheet(focus) {
    if (sheetEl && document.body.contains(sheetEl)) return;
    sheetEl = null;
    injectCss();
    var wrap = el('div', 'dg-overlay');
    wrap.innerHTML = ''
      + '<div class="dg-card">'
      + '  <div class="dg-title">حسابي</div>'
      + '  <div class="dg-sub">' + esc(session.name || '') + ' · <span dir="ltr">' + esc(session.phone || '') + '</span></div>'
      + '  <div id="dg-sbody"><div class="dg-big">بنجيب نقطك…</div></div>'
      + '  <div class="dg-note" id="dg-settings">'
      + '    <h4>إعدادات حسابي</h4>'
      + '    <div class="dg-row"><span>الاسم في الدوري</span><b>' + esc(session.name || '') + '</b></div>'
      + '    <div class="dg-row"><span>رقم الموبايل</span><b dir="ltr">' + esc(session.phone || '') + '</b></div>'
      + '    <div class="dg-row"><span>مسجل من</span><b>' + esc(joinedText(session.joined)) + '</b></div>'
      + '    <p class="dg-hintline">لو الاسم غلط أو عايز تغيّره، كلّم الإدارة في الصالة — الاسم هو اللي بيوصلك بنقطك في الترتيب.</p>'
      + '  </div>'
      + '  <div class="dg-note" id="dg-password">'
      + '    <h4>تغيير الباسورد</h4>'
      + '    <div class="dg-field"><input class="dg-input" id="dg-opass" type="password" placeholder="الباسورد القديم" dir="ltr" style="text-align:right"></div>'
      + '    <div class="dg-field"><input class="dg-input" id="dg-npass2" type="password" placeholder="الباسورد الجديد" dir="ltr" style="text-align:right"></div>'
      + '    <button class="dg-btn2" id="dg-chbtn">غيّر الباسورد</button>'
      + '    <div class="dg-msg" id="dg-chmsg"></div>'
      + '  </div>'
      + '  <button class="dg-btn2" id="dg-out">تسجيل خروج</button>'
      + '  <button class="dg-skip" id="dg-close">إغلاق</button>'
      + '</div>';
    document.body.appendChild(wrap);
    sheetEl = wrap;
    lockScroll(true);

    function close() {
      if (wrap.parentNode) wrap.parentNode.removeChild(wrap);
      sheetEl = null;
      lockScroll(false);
    }
    wrap.querySelector('#dg-close').addEventListener('click', close);
    if (focus === 'password') {
      setTimeout(function () {
        var el = wrap.querySelector('#dg-opass');
        var box = wrap.querySelector('#dg-password');
        if (box && box.scrollIntoView) box.scrollIntoView({ block: 'center' });
        if (el) { try { el.focus(); } catch (e) { } }
      }, 120);
    }
    wrap.querySelector('#dg-out').addEventListener('click', function () {
      clearSession();
      if (chipEl && chipEl.parentNode) chipEl.parentNode.removeChild(chipEl);
      chipEl = null;
      close();
      renderGate();
    });
    wrap.querySelector('#dg-chbtn').addEventListener('click', function () {
      var oldPw = wrap.querySelector('#dg-opass').value || '';
      var newPw = wrap.querySelector('#dg-npass2').value || '';
      var msg = function (t, k) { var m = wrap.querySelector('#dg-chmsg'); m.textContent = t; m.className = 'dg-msg ' + (k || ''); };
      if (newPw.length < 6) { msg('الباسورد الجديد لازم ٦ حروف أو أرقام على الأقل', 'err'); return; }
      msg('بستنى…', '');
      post('/api/password', { token: session.token, old: oldPw, new: newPw }).then(function (r) {
        if (r && r.ok) { msg('تم — الباسورد اتغير', 'ok'); wrap.querySelector('#dg-opass').value = ''; wrap.querySelector('#dg-npass2').value = ''; }
        else msg((r && r.message) || 'مش عارف أغيّره دلوقتي', 'err');
      }).catch(function () { msg('مش قادر أوصل للسيرفر', 'err'); });
    });

    myStanding(session.name).then(function (s) {
      var body = document.getElementById('dg-sbody');
      if (!body) return;
      if (!s) { body.innerHTML = ''; return; }
      if (s.ambiguous) { body.innerHTML = '<div class="dg-big">في أكتر من لاعب بالاسم ده — كلّم الإدارة</div>'; return; }
      if (s.none) { body.innerHTML = '<div class="dg-big">لسه مفيش نقاط مسجلة على الاسم ده</div>'; return; }
      body.innerHTML = '<div class="dg-row"><span>نقطك</span><b>' + s.points + '</b></div>'
        + '<div class="dg-row"><span>مركزك</span><b>' + s.rank + '</b></div>';
    });
  }

  /* ---------- تشغيل ---------- */
  function boot() {
    session = readSession();
    if (session) {
      renderChip();
      if (wantPanel) { openSheet(wantPanel); return; }
      get('/api/me?token=' + encodeURIComponent(session.token)).then(function (r) {
        if (!r || !r.ok) {
          clearSession();
          if (chipEl && chipEl.parentNode) chipEl.parentNode.removeChild(chipEl);
          chipEl = null;
          renderGate();
        } else if (r.profile && r.profile.name) {
          session.name = r.profile.name;
          saveSession(session);
        }
      }).catch(function () { });
      return;
    }
    renderGate();
  }

  /* API for the app's own menu: window.__dawriAccount.open('account' | 'password') */
  window.__dawriAccount = {
    open: function (panel) {
      if (!session) { renderGate(); return; }
      openSheet(panel === 'password' ? 'password' : 'account');
    },
    logout: function () {
      clearSession();
      if (chipEl && chipEl.parentNode) chipEl.parentNode.removeChild(chipEl);
      chipEl = null;
    }
  };

  try {
    /* في وضع التطبيق من غير ?auth=1: بنجهّز الـ API بس، والشاشة بتفتح لما اللاعب يطلبها من القائمة */
    if (autoBoot || readSession()) boot();
  } catch (e) {
    if (gateEl && gateEl.parentNode) gateEl.parentNode.removeChild(gateEl);
    gateEl = null;
    lockScroll(false);
  }
})();
