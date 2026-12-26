/* app-cta.js — زرارين فوق في الهيدر: «سجل الآن» و«حمّل التطبيق»
   v70: «سجل الآن» بيختفي للاعب اللي داخل بحسابه، ومكانه بيبقى «حسابي».
        القاعدة: مسجل = عنده جلسة شغالة في dawri:account:v1 (دخل بالرقم والباسورد). */
(function () {
  'use strict';
  var SIGNUP = 'https://forms.gle/x7DuaHYH9utTEUci9';
  var APK = 'https://zezoalmamlka-gif.github.io/dawri-almamlka-app/dawri-almamlka.apk';
  var SKEY = 'dawri:account:v1';
  var timer = null;
  var UA = navigator.userAgent || '';
  var IN_APP = /\bwv\b/i.test(UA) || /DawriViewersApp\//i.test(UA);

  /* اللاعب المسجل: نفس مفتاح الجلسة اللي auth-gate.js بيكتبه بعد الدخول */
  function session() {
    try {
      var s = JSON.parse(localStorage.getItem(SKEY) || 'null');
      if (s && s.token) return s;
    } catch (e) { }
    return null;
  }
  function stateKey() {
    var s = session();
    return s ? 'in|' + String(s.phone || '') : 'out';
  }
  var lastKey = null;

  function openAccount(e) {
    if (e && e.preventDefault) e.preventDefault();
    var api = window.__dawriAccount;
    if (api && typeof api.open === 'function') { api.open('account'); return; }
    location.href = location.pathname + '?panel=account';
  }

  function accountBtn() {
    var a = document.createElement('a');
    a.className = 'lg-cta lg-cta--head';
    a.id = 'lg-account-cta';
    a.href = '#account';
    a.setAttribute('role', 'button');
    a.setAttribute('aria-label', 'حسابي — نقطك وجوايزك');
    a.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" style="width:15px;height:15px;display:block"><path d="M12 11.6a4.3 4.3 0 1 0 0-8.6 4.3 4.3 0 0 0 0 8.6Zm0 2.2c-4.3 0-7.8 2.2-7.8 4.9V20h15.6v-1.3c0-2.7-3.5-4.9-7.8-4.9Z" fill="currentColor"/></svg><span>حسابي</span>';
    a.addEventListener('click', openAccount);
    return a;
  }

  function signupBtn() {
    var reg = document.createElement('a');
    reg.className = 'lg-cta lg-cta--head';
    reg.id = 'lg-signup-cta';
    reg.href = SIGNUP;
    reg.target = '_blank';
    reg.rel = 'noopener noreferrer';
    reg.textContent = 'سجل الآن';
    return reg;
  }

  function build() {
    var row = document.createElement('div');
    row.className = 'lg-cta-row lg-cta-row--head';
    row.id = 'lg-head-cta';

    row.appendChild(session() ? accountBtn() : signupBtn());

    var apk = document.createElement('a');
    apk.className = 'lg-cta lg-cta--head lg-cta--ghost';
    apk.href = APK;
    apk.setAttribute('download', '');
    apk.setAttribute('aria-label', 'تحميل تطبيق اللاعبين');
    apk.innerHTML = '<span aria-hidden="true" style="font-size:13px">⬇</span> حمّل التطبيق';

    /* v69: زرار «حمّل التطبيق» للمتصفح بس — جوه تطبيق اللاعبين (WebView) يختفي */
    if (!IN_APP) row.appendChild(apk);
    lastKey = stateKey();
    return row;
  }

  function place() {
    var head = document.querySelector('.lg-head');
    if (!head || !head.parentNode) return;
    var existing = document.getElementById('lg-head-cta');
    /* v70: لو اللاعب دخل أو خرج من حسابه، الزرار بيتبني من جديد */
    if (existing && stateKey() === lastKey && existing.previousElementSibling === head) return;
    if (existing && existing.parentNode) existing.parentNode.removeChild(existing);
    var row = build();
    head.parentNode.insertBefore(row, head.nextSibling);
  }

  function schedule() {
    clearTimeout(timer);
    timer = setTimeout(function () { try { place(); } catch (e) { } }, 150);
  }

  function boot() {
    schedule();
    setTimeout(schedule, 800);
    setTimeout(schedule, 2500);
    if (window.MutationObserver) {
      try { new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true }); } catch (e) { }
    }
    window.addEventListener('resize', schedule);
    /* v70: متابعة حالة الدخول (دخول/خروج من تاب تاني أو من نفس الصفحة) */
    setInterval(function () { if (stateKey() !== lastKey) schedule(); }, 700);
    window.addEventListener('storage', function (e) { if (!e || e.key === SKEY || e.key === null) schedule(); });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
