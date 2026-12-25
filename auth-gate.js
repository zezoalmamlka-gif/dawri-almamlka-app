/* auth-gate.js — شاشة دخول تطبيق اللاعبين (دوري المملكة).
   - بتشتغل لما LIVE يبقى true، أو في المعاينة بلينك ?auth=1
   - لو أي حاجة وقعت، الشاشة بتشيل نفسها والتطبيق بيفضل شغال زي ما هو. */
(function () {
  'use strict';

  var LIVE = true;                       /* ← بتتحول true لما زياد يقول «انشر» */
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

  var API = window.__DAWRI_API || '';
  var BOARD_API = (window.__DAWRI_API || '') + '/board';
  var SKEY = 'dawri:account:v1';
  var SIGNUP_URL = 'https://forms.gle/x7DuaHYH9utTEUci9';
  var Z = 2147483000;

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

  function unavailableJson() {
    return new Response(JSON.stringify({
      ok: false,
      error: 'unavailable',
      message: '\u0645\u0634 \u0642\u0627\u062f\u0631 \u0623\u0648\u0635\u0644 \u0644\u0644\u0633\u064a\u0631\u0641\u0631 \u062f\u0644\u0648\u0642\u062a\u064a \u2014 \u062c\u0631\u0651\u0628 \u062a\u0627\u0646\u064a \u0628\u0639\u062f \u0634\u0648\u064a\u0629'
    }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  }
  function apiFetch(path, opts) {
    function once(p) { return fetch(API + p, opts); }
    function finish(r) {
      if (r && r.status === 404) return unavailableJson();
      return r;
    }
    return once(path).then(function (r) {
      if (r.status === 404 && path.indexOf('/api/') === 0) {
        return once(path.slice(4)).then(finish);
      }
      return finish(r);
    });
  }

  var meCache = null;
  function myApi() {
    if (meCache) return Promise.resolve(meCache);
    if (!session || !session.token) return Promise.resolve(null);
    return get('/api/me?token=' + encodeURIComponent(session.token)).then(function (r) {
      if (r && r.ok) { meCache = r; return r; }
      return null;
    }, function () { return null; });
  }
  function balanceRow(id) {
    myApi().then(function (m) {
      if (!m) return;
      var prof = m.profile || m.player || {};
      var bal = prof.balance != null ? prof.balance : m.balance;
      if (bal == null || !isFinite(Number(bal))) return;
      var body = document.getElementById(id);
      if (!body) return;
      if (body.querySelector('[data-bal="1"]')) return;
      var row = document.createElement('div');
      row.className = 'dg-row';
      row.setAttribute('data-bal', '1');
      row.innerHTML = '<span>رصيدك</span><b>' + Number(bal) + ' نقطة</b>';
      body.appendChild(row);
    });
  }

  function post(path, body) {
    var ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = ctl ? setTimeout(function () { ctl.abort(); }, 15000) : null;
    return apiFetch(path, {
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
    return apiFetch(path, { cache: 'no-store' }).then(function (r) { return r.json(); });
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
      + '.dg-chip-ic{width:17px;height:17px;flex:0 0 auto;color:#ffd35c;display:block}'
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

    bindPhoneInput(wrap.querySelector('#dg-lphone'));
    bindPhoneInput(wrap.querySelector('#dg-nphone'));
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

  /* تطبيع رقم الموبايل: أرقام عربية/فارسية -> إنجليزي، وشيل المسافات والشرطات والأقواس */
  function normPhone(v) {
    var s = String(v == null ? '' : v);
    var out = '';
    for (var i = 0; i < s.length; i++) {
      var c = s.charCodeAt(i);
      if (c >= 0x0660 && c <= 0x0669) out += String.fromCharCode(48 + (c - 0x0660));
      else if (c >= 0x06F0 && c <= 0x06F9) out += String.fromCharCode(48 + (c - 0x06F0));
      else if (c >= 48 && c <= 57) out += s.charAt(i);
    }
    if (out.indexOf('0020') === 0) out = out.slice(2);
    if (out.length === 12 && out.charAt(0) === '2') out = out.slice(1);
    return out;
  }
  function phoneOk(p) { return /^01\d{9}$/.test(p); }
  var PHONE_MSG = '\u0631\u0642\u0645 \u0627\u0644\u0645\u0648\u0628\u0627\u064a\u0644 \u0644\u0627\u0632\u0645 \u0661\u0661 \u0631\u0642\u0645 \u0648\u064a\u0628\u062f\u0623 \u0628\u0640 01';
  var NET_MSG = 'مش قادر أوصل للسيرفر — اتأكد من النت وجرّب تاني';
  function pwError(r) {
    var err = String((r && r.error) || '');
    var msg = String((r && r.message) || '');
    if (/wrong|invalid_old|old_password|mismatch/i.test(err + ' ' + msg)) return 'الباسورد القديم غلط — جرّب تاني';
    if (/short|weak/i.test(err + ' ' + msg)) return 'الباسورد الجديد لازم ٦ حروف أو أرقام على الأقل';
    if (/unavailable/.test(err)) return msg || 'الحساب لسه مش متاح على السيرفر الجديد';
    return msg || 'مش قادر أغيّر الباسورد دلوقتي — جرّب تاني';
  }
  /* خانة الموبايل: أرقام إنجليزي بس — أي رقم عربي يتحول وهو بيكتب، وأي حرف يتشال */
  function bindPhoneInput(input) {
    if (!input) return;
    input.setAttribute('inputmode', 'numeric');
    input.setAttribute('pattern', '[0-9]*');
    input.setAttribute('dir', 'ltr');
    input.addEventListener('input', function () {
      var cleaned = normPhone(this.value).slice(0, 11);
      if (this.value !== cleaned) {
        var pos = this.selectionStart;
        this.value = cleaned;
        try { this.setSelectionRange(pos, pos); } catch (e) { }
      }
    });
  }

  function regError(r) {
    var err = String((r && r.error) || '');
    var msg = String((r && r.message) || '');
    if (/unavailable/.test(err)) return msg || '\u0627\u0644\u062d\u0633\u0627\u0628 \u0644\u0633\u0647 \u0645\u0634 \u0645\u062a\u0627\u062d \u0639\u0644\u0649 \u0627\u0644\u0633\u064a\u0631\u0641\u0631 \u0627\u0644\u062c\u062f\u064a\u062f';
    var all = err + ' ' + msg + ' ' + String((r && r.detail) || '');
    if (/name_norm|UNIQUE constraint failed: players\.name/i.test(all)) return '\u0627\u0644\u0627\u0633\u0645 \u062f\u0647 \u0645\u0633\u062a\u062e\u062f\u0645 \u0628\u0627\u0644\u0641\u0639\u0644 \u2014 \u062c\u0631\u0628 \u0627\u0633\u0645 \u062a\u0627\u0646\u064a';
    if (/taken|already|exists|registered|duplicate/i.test(all)) return '\u0627\u0644\u0631\u0642\u0645 \u062f\u0647 \u0645\u0639\u0645\u0648\u0644 \u0628\u064a\u0647 \u062d\u0633\u0627\u0628 \u2014 \u062c\u0631\u0628 \u062a\u062f\u062e\u0644';
    if (/^server$/i.test(err) || /D1_ERROR|SQLITE/i.test(all)) return '\u0627\u0644\u0633\u064a\u0631\u0641\u0631 \u0648\u0642\u0639 \u0641\u064a \u0645\u0634\u0643\u0644\u0629 \u2014 \u062c\u0631\u0628 \u062a\u0627\u0646\u064a \u0628\u0639\u062f \u0634\u0648\u064a\u0629';
    if (/wrong|invalid_password|bad_password|not_found_account/i.test(err + ' ' + msg)) return 'الباسورد غلط — جرّب تاني';
    if (/bad_request|invalid_phone|bad_phone/i.test(err)) return PHONE_MSG;
    if (/weak_password|short_password/i.test(err)) return '\u0627\u0644\u0628\u0627\u0633\u0648\u0631\u062f \u0644\u0627\u0632\u0645 \u0666 \u062d\u0631\u0648\u0641 \u0623\u0648 \u0623\u0631\u0642\u0627\u0645 \u0639\u0644\u0649 \u0627\u0644\u0623\u0642\u0644';
    return msg || 'السيرفر رفض الطلب — جرّب تاني';
  }

  function submitLogin(root) {
    var phone = normPhone(root.querySelector('#dg-lphone').value);
    var pass = root.querySelector('#dg-lpass').value || '';
    var btn = root.querySelector('#dg-lbtn');
    setMsg('dg-lmsg', '');
    if (!phoneOk(phone)) { setMsg('dg-lmsg', PHONE_MSG, 'err'); return; }
    if (!pass) { setMsg('dg-lmsg', 'اكتب الباسورد', 'err'); return; }
    btn.disabled = true; btn.textContent = 'بستنى…';
    post('/api/login', { phone: phone, password: pass }).then(function (r) {
      btn.disabled = false; btn.textContent = 'دخول';
      if (r && r.ok && r.token) { onAuthed(r); return; }
      if (r && r.error === 'needs_password') { setMsg('dg-lmsg', r.message, 'warn'); return; }
      setMsg('dg-lmsg', regError(r), 'err');
    }).catch(function () {
      btn.disabled = false; btn.textContent = 'دخول';
      setMsg('dg-lmsg', NET_MSG, 'err');
    });
  }

  function submitRegister(root) {
    var name = (root.querySelector('#dg-nname').value || '').trim();
    var phone = normPhone(root.querySelector('#dg-nphone').value);
    var pass = root.querySelector('#dg-npass').value || '';
    var btn = root.querySelector('#dg-nbtn');
    setMsg('dg-nmsg', '');
    if (name.length < 3) { setMsg('dg-nmsg', 'اكتب اسمك بالكامل (٣ حروف على الأقل)', 'err'); return; }
    if (!phoneOk(phone)) { setMsg('dg-nmsg', PHONE_MSG, 'err'); return; }
    if (pass.length < 6) { setMsg('dg-nmsg', 'الباسورد لازم ٦ حروف أو أرقام على الأقل', 'err'); return; }
    btn.disabled = true; btn.textContent = 'بستنى…';
    post('/api/register', { name: name, phone: phone, password: pass, game: root.__game || 'بلايردو' }).then(function (r) {
      btn.disabled = false; btn.textContent = 'اعمل حساب';
      if (r && r.ok && r.token) { onAuthed(r); return; }
      setMsg('dg-nmsg', regError(r), 'err');
    }).catch(function () {
      btn.disabled = false; btn.textContent = 'اعمل حساب';
      setMsg('dg-nmsg', NET_MSG, 'err');
    });
  }

  function onAuthed(r) {
    saveSession({ token: r.token, name: (r.profile && r.profile.name) || '', phone: (r.profile && r.profile.phone) || '', league: !!(r.form_sent || (r.profile && r.profile.league)), joined: (r.profile && r.profile.joined) || Date.now(), at: Date.now(), mustChange: mustChange(r) });
    closeGate();
    if (mustChange(r)) { openForcePassword(r.profile || {}); return; }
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
    var d = null;
    var raw = ts;
    if (raw == null || raw === '') return '—';
    if (typeof raw === 'number' || /^\d+$/.test(String(raw))) {
      var n = Number(raw);
      if (n) d = new Date(n);
    } else {
      var m = String(raw).match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?/);
      if (m) d = new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0));
      else { var p = new Date(String(raw)); if (!isNaN(p.getTime())) d = p; }
    }
    if (!d || isNaN(d.getTime())) return '—';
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
    return fetch(BOARD_API + '?_t=' + Date.now(), { cache: 'no-store', signal: ctl ? ctl.signal : undefined })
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
      balanceRow('dg-wbody');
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
        if (!chipEl) return;
        var dock = document.querySelector('.lg-rules-cta');
        if (dock) { if (chipEl.parentNode !== dock) placeChip(); return; }
        var bar = document.getElementById('dg-chipbar');
        var head = document.querySelector('.lg-head');
        if (!bar || bar.previousElementSibling !== head || chipEl.parentNode !== bar) placeChip();
      });
      obs.observe(root, { childList: true, subtree: true });
    } catch (e) { }
  }

  /* v18: شيب اللاعب في الهيدر (اسم اللاعب / دخول) */
  var chipTries = 0, chipWatch = null, chipTimer = null;
  function chipHtml() {
    return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 11.6a4.3 4.3 0 1 0 0-8.6 4.3 4.3 0 0 0 0 8.6Zm0 2.2c-4.3 0-7.8 2.2-7.8 4.9V20h15.6v-1.3c0-2.7-3.5-4.9-7.8-4.9Z" fill="currentColor"/></svg><span class="lg-user-name"></span>';
  }
  function watchHead() {
    if (chipWatch || !window.MutationObserver) return;
    chipWatch = new MutationObserver(function () {
      if (document.querySelector('.lg-head .lg-user')) return;
      clearTimeout(chipTimer);
      chipTimer = setTimeout(function () { chipTries = 0; renderChip(); }, 250);
    });
    try { chipWatch.observe(document.body, { childList: true, subtree: true }); } catch (e) { }
  }
  function renderChip() {
    var head = document.querySelector('.lg-head');
    if (!head) {
      if (chipTries++ < 60) setTimeout(renderChip, 400);
      return;
    }
    chipTries = 0;
    var old = head.querySelector('.lg-user');
    if (old && old.parentNode) old.parentNode.removeChild(old);
    var b = document.createElement('button');
    b.type = 'button';
    if (session && session.token) {
      b.className = 'lg-user';
      b.setAttribute('aria-label', 'إعدادات حسابي');
      b.innerHTML = chipHtml();
      var nm = b.querySelector('.lg-user-name');
      var full = String(session.name || '').replace(/\s+/g, ' ').trim();
      var first = full.split(' ')[0] || 'حسابي';
      nm.textContent = full.indexOf(' ') > -1 ? first + ' …' : first;
      b.setAttribute('title', full);
      b.addEventListener('click', function () { window.__dawriAccount.open('account'); });
    } else {
      b.className = 'lg-user is-guest';
      b.setAttribute('aria-label', 'دخول');
      b.textContent = 'دخول';
      b.addEventListener('click', function () { renderGate(); });
    }
    var menu = head.querySelector('.lg-menu-head') || head.querySelector('.lg-map-head');
    if (menu && menu.parentNode === head) head.insertBefore(b, menu);
    else head.appendChild(b);
    chipEl = b;
    watchHead();
  }

  function openGuestSheet() {
    if (sheetEl && document.body.contains(sheetEl)) return;
    sheetEl = null;
    injectCss();
    var wrap = el('div', 'dg-overlay');
    wrap.innerHTML = ''
      + '<div class="dg-card">'
      + '  <div class="dg-title">حسابي</div>'
      + '  <div class="dg-sub">انت مش مسجل دخول</div>'
      + '  <div class="dg-big" style="margin:6px 0 4px">سجّل دخولك عشان تشوف نقطك وترتيبك وتطلب جوايزك</div>'
      + '  <div class="dg-note" id="dg-settings">'
      + '    <h4>إعدادات حسابي</h4>'
      + '    <div id="dg-acct-act"></div>'
      + '  </div>'
      + '  <button class="dg-btn2" id="dg-login-now">دخول / اعمل حساب</button>'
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
    wrap.querySelector('#dg-login-now').addEventListener('click', function () {
      close();
      renderGate();
    });
    var act = wrap.querySelector('#dg-acct-act');
    if (act) {
      var joinA = document.createElement('a');
      joinA.className = 'dg-btn2';
      joinA.href = SIGNUP_URL;
      joinA.target = '_blank';
      joinA.rel = 'noopener noreferrer';
      joinA.textContent = 'سجل الآن';
      joinA.style.display = 'block';
      joinA.style.textAlign = 'center';
      joinA.style.textDecoration = 'none';
      act.appendChild(joinA);
    }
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
      + '    <h4 id="dg-password" style="margin-top:16px">تغيير كلمة السر</h4>'
      + '    <div class="dg-field"><input class="dg-input" id="dg-opass" type="password" placeholder="كلمة السر القديمة" dir="ltr" style="text-align:right"></div>'
      + '    <div class="dg-field"><input class="dg-input" id="dg-npass2" type="password" placeholder="كلمة السر الجديدة" dir="ltr" style="text-align:right"></div>'
      + '    <button class="dg-btn2" id="dg-chbtn">غيّر كلمة السر</button>'
      + '    <div class="dg-msg" id="dg-chmsg"></div>'
      + '    <div id="dg-acct-act"></div>'
      + '  </div>'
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
    var act = wrap.querySelector('#dg-acct-act');
    if (act) {
      if (session && session.token) {
        var outBtn = document.createElement('button');
        outBtn.type = 'button';
        outBtn.className = 'dg-btn2';
        outBtn.id = 'dg-out';
        outBtn.textContent = 'تسجيل خروج';
        outBtn.addEventListener('click', function () {
          var tok = session && session.token;
          clearSession();
          session = null;
          if (chipEl && chipEl.parentNode) chipEl.parentNode.removeChild(chipEl);
          chipEl = null;
          close();
          if (tok) {
            try {
              fetch(API + '/api/logout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token: tok }) }).catch(function () { });
            } catch (e) { }
          }
          renderChip();
        });
        act.appendChild(outBtn);
      }
    }
    wrap.querySelector('#dg-chbtn').addEventListener('click', function () {
      var oldPw = wrap.querySelector('#dg-opass').value || '';
      var newPw = wrap.querySelector('#dg-npass2').value || '';
      var msg = function (t, k) { var m = wrap.querySelector('#dg-chmsg'); m.textContent = t; m.className = 'dg-msg ' + (k || ''); };
      if (newPw.length < 6) { msg('الباسورد الجديد لازم ٦ حروف أو أرقام على الأقل', 'err'); return; }
      msg('بستنى…', '');
      post('/api/password', { token: session.token, old: oldPw, newPassword: newPw, new: newPw }).then(function (r) {
        if (r && r.ok) { msg('تم — الباسورد اتغير', 'ok'); wrap.querySelector('#dg-opass').value = ''; wrap.querySelector('#dg-npass2').value = ''; }
        else msg(pwError(r), 'err');
      }).catch(function () { msg(NET_MSG, 'err'); });
    });

    myStanding(session.name).then(function (s) {
      var body = document.getElementById('dg-sbody');
      if (!body) return;
      if (!s) { body.innerHTML = ''; return; }
      if (s.ambiguous) { body.innerHTML = '<div class="dg-big">في أكتر من لاعب بالاسم ده — كلّم الإدارة</div>'; return; }
      if (s.none) { body.innerHTML = '<div class="dg-big">لسه مفيش نقاط مسجلة على الاسم ده</div>'; return; }
      body.innerHTML = '<div class="dg-row"><span>نقطك</span><b>' + s.points + '</b></div>'
        + '<div class="dg-row"><span>مركزك</span><b>' + s.rank + '</b></div>';
      balanceRow('dg-sbody');
    });
  }

  /* ---------- v20: إجبار تغيير الباسورد المبدئي ---------- */
  var FORCE_NOTE = '\u063a\u064a\u0651\u0631 \u0627\u0644\u0628\u0627\u0633\u0648\u0631\u062f \u0628\u062a\u0627\u0639\u0643 \u0645\u0646 \u0627\u0644\u0625\u0639\u062f\u0627\u062f\u0627\u062a \u2014 \u062f\u0647 \u0628\u0627\u0633\u0648\u0631\u062f \u0645\u0624\u0642\u062a \u0644\u0644\u0643\u0644';
  var forceEl = null;

  function mustChange(r) {
    if (!r) return false;
    if (r.mustChangePassword === true || r.must_change_password === true) return true;
    if (r.profile && (r.profile.mustChangePassword === true || r.profile.must_change_password === true)) return true;
    return false;
  }
  function setMustChange(on) {
    if (!session) return;
    session.mustChange = !!on;
    saveSession(session);
  }
  function openForcePassword(profile) {
    if (forceEl && document.body.contains(forceEl)) return;
    if (sheetEl && sheetEl.parentNode) { sheetEl.parentNode.removeChild(sheetEl); sheetEl = null; }
    if (gateEl && gateEl.parentNode) { gateEl.parentNode.removeChild(gateEl); gateEl = null; }
    injectCss();
    var wrap = el('div', 'dg-overlay dg-force');
    wrap.innerHTML = ''
      + '<div class="dg-card">'
      + '  <div class="dg-title">\u063a\u064a\u0651\u0631 \u0627\u0644\u0628\u0627\u0633\u0648\u0631\u062f</div>'
      + '  <div class="dg-sub">' + esc((profile && profile.name) || (session && session.name) || '') + '</div>'
      + '  <div style="background:rgba(255,196,46,.12);border:1px solid rgba(255,196,46,.42);color:#ffd35c;border-radius:14px;padding:10px 12px;font:800 13px/1.55 inherit;margin:12px 0 6px;text-align:center">' + FORCE_NOTE + '</div>'
      + '  <div class="dg-big" style="margin:8px 0 12px">\u0644\u0627\u0632\u0645 \u062a\u063a\u064a\u0651\u0631 \u0627\u0644\u0628\u0627\u0633\u0648\u0631\u062f \u0627\u0644\u0645\u0628\u062f\u0626\u064a \u0642\u0628\u0644 \u0645\u0627 \u062a\u0643\u0645\u0651\u0644.</div>'
      + '  <div class="dg-field"><input class="dg-input" id="dg-fpass" type="password" placeholder="\u0627\u0644\u0628\u0627\u0633\u0648\u0631\u062f \u0627\u0644\u062d\u0627\u0644\u064a (\u0627\u0644\u0645\u0628\u062f\u0626\u064a)" dir="ltr" style="text-align:right"></div>'
      + '  <div class="dg-field"><input class="dg-input" id="dg-fnew" type="password" placeholder="\u0627\u0644\u0628\u0627\u0633\u0648\u0631\u062f \u0627\u0644\u062c\u062f\u064a\u062f" dir="ltr" style="text-align:right"></div>'
      + '  <div class="dg-field"><input class="dg-input" id="dg-fnew2" type="password" placeholder="\u0627\u0643\u062a\u0628 \u0627\u0644\u0628\u0627\u0633\u0648\u0631\u062f \u0627\u0644\u062c\u062f\u064a\u062f \u062a\u0627\u0646\u064a" dir="ltr" style="text-align:right"></div>'
      + '  <button class="dg-btn" id="dg-fsave">\u0627\u062d\u0641\u0638 \u0627\u0644\u0628\u0627\u0633\u0648\u0631\u062f \u0627\u0644\u062c\u062f\u064a\u062f</button>'
      + '  <div class="dg-msg" id="dg-fmsg"></div>'
      + '</div>';
    document.body.appendChild(wrap);
    forceEl = wrap;
    lockScroll(true);
    function msg(t, k) { var m = wrap.querySelector('#dg-fmsg'); if (!m) return; m.textContent = t; m.className = 'dg-msg ' + (k || ''); }
    wrap.querySelector('#dg-fsave').addEventListener('click', function () {
      var oldPw = wrap.querySelector('#dg-fpass').value || '';
      var n1 = wrap.querySelector('#dg-fnew').value || '';
      var n2 = wrap.querySelector('#dg-fnew2').value || '';
      if (n1.length < 6) { msg('\u0627\u0644\u0628\u0627\u0633\u0648\u0631\u062f \u0627\u0644\u062c\u062f\u064a\u062f \u0644\u0627\u0632\u0645 \u0666 \u062d\u0631\u0648\u0641 \u0623\u0648 \u0623\u0631\u0642\u0627\u0645 \u0639\u0644\u0649 \u0627\u0644\u0623\u0642\u0644', 'err'); return; }
      if (n1 !== n2) { msg('\u0627\u0644\u0628\u0627\u0633\u0648\u0631\u062f \u0627\u0644\u062c\u062f\u064a\u062f \u0645\u0634 \u0645\u062a\u0637\u0627\u0628\u0642', 'err'); return; }
      if (oldPw && n1 === oldPw) { msg('\u0627\u062e\u062a\u0627\u0631 \u0628\u0627\u0633\u0648\u0631\u062f \u062c\u062f\u064a\u062f \u0645\u062e\u062a\u0644\u0641 \u0639\u0646 \u0627\u0644\u0645\u0628\u062f\u0626\u064a', 'err'); return; }
      msg('\u0628\u0633\u062a\u0646\u0649\u2026', '');
      post('/api/password', { token: session.token, old: oldPw, newPassword: n1, new: n1 }).then(function (r) {
        if (r && r.ok) {
          setMustChange(false);
          msg('\u062a\u0645 \u2014 \u0627\u0644\u0628\u0627\u0633\u0648\u0631\u062f \u0627\u062a\u063a\u064a\u0631', 'ok');
          if (wrap.parentNode) wrap.parentNode.removeChild(wrap);
          forceEl = null;
          lockScroll(false);
          showWelcome(profile || { name: (session && session.name) || '' });
        } else {
          msg(pwError(r), 'err');
        }
      }).catch(function () { msg(NET_MSG, 'err'); });
    });
  }

  /* ---------- تشغيل ---------- */
  function boot() {
    session = readSession();
    if (session) {
      renderChip();
      if (session.mustChange) { openForcePassword({ name: session.name }); }
      if (session.mustChange) { /* البوابة مقفولة لحد ما يغيّر الباسورد */ }
      else if (wantPanel) { openSheet(wantPanel); return; }
      /* v23: بنفرّق بين «التوكن خلص» و«السيرفر وقع». خطأ السيرفر مش بيطلّع اللاعب بره حسابه. */
      fetch(API + '/api/me?token=' + encodeURIComponent(session.token), { cache: 'no-store' }).then(function (res) {
        return res.json().catch(function () { return {}; }).then(function (body) { return { status: res.status, body: body || {} }; });
      }).then(function (x) {
        var b = x.body || {};
        var err = String(b.error || '');
        var sessionDead = x.status === 401 || x.status === 403 ||
          err === 'unauthorized' || err === 'invalid_token' || err === 'session_expired';
        if (sessionDead) {
          clearSession();
          if (chipEl && chipEl.parentNode) chipEl.parentNode.removeChild(chipEl);
          chipEl = null;
          renderGate();
          return;
        }
        if (!b.ok) return; /* 500 / 404 / مشكلة شبكة: نسيب الجلسة زي ما هي */
        if (mustChange(b)) { setMustChange(true); openForcePassword(b.profile || { name: session.name }); }
        else if (session.mustChange) {
          setMustChange(false);
          if (forceEl && forceEl.parentNode) { forceEl.parentNode.removeChild(forceEl); forceEl = null; lockScroll(false); }
        }
        if (b.profile && b.profile.name) {
          session.name = b.profile.name;
          saveSession(session);
          renderChip();
        }
      }).catch(function () { /* الشبكة وقعت: الجلسة بتفضل */ });
      return;
    }
    renderChip();
    /* v24: الصفحة العادية أول حاجة — الدخول اختياري من زرار «دخول» في الهيدر */
    if (preview || wantPanel) renderGate();
  }

  /* API for the app's own menu: window.__dawriAccount.open('account' | 'password') */
  window.__dawriAccount = {
    open: function (panel) {
      if (!session) { openGuestSheet(); return; }
      if (session.mustChange) { openForcePassword({ name: session.name }); return; }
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
