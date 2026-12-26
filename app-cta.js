/* app-cta.js — زرارين فوق في الهيدر: «سجل الآن» و«حمّل التطبيق» */
(function () {
  'use strict';
  var SIGNUP = 'https://forms.gle/x7DuaHYH9utTEUci9';
  var APK = 'https://zezoalmamlka-gif.github.io/dawri-almamlka-app/dawri-almamlka.apk';
  var timer = null;
  var UA = navigator.userAgent || '';
  var IN_APP = /\bwv\b/i.test(UA) || /DawriViewersApp\//i.test(UA);

  function build() {
    var row = document.createElement('div');
    row.className = 'lg-cta-row lg-cta-row--head';
    row.id = 'lg-head-cta';

    var reg = document.createElement('a');
    reg.className = 'lg-cta lg-cta--head';
    reg.href = SIGNUP;
    reg.target = '_blank';
    reg.rel = 'noopener noreferrer';
    reg.textContent = 'سجل الآن';

    var apk = document.createElement('a');
    apk.className = 'lg-cta lg-cta--head lg-cta--ghost';
    apk.href = APK;
    apk.setAttribute('download', '');
    apk.setAttribute('aria-label', 'تحميل تطبيق اللاعبين');
    apk.innerHTML = '<span aria-hidden="true" style="font-size:13px">⬇</span> حمّل التطبيق';

    row.appendChild(reg);
    /* v69: زرار «حمّل التطبيق» للمتصفح بس — جوه تطبيق اللاعبين (WebView) يختفي */
    if (!IN_APP) row.appendChild(apk);
    return row;
  }

  function place() {
    var head = document.querySelector('.lg-head');
    if (!head || !head.parentNode) return;
    var existing = document.getElementById('lg-head-cta');
    if (existing && existing.previousElementSibling === head) return;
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
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
