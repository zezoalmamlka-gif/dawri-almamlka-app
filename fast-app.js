/* fast-app.js — تطبيق الترتيب بيقرا النقط من الجسر على طول، مش من ملف بيتأخر.
   بيوقف البولينج لما التطبيق يبقى في الخلفية، عشان مياكلش كوتة جوجل.
   ولو الجسر مش واصل: مفيش أرقام قديمة — بنقوله «بيحدّث…» ونفضل نحاول. */
(function () {
  'use strict';

  var BRIDGE = 'https://script.google.com/macros/s/AKfycbyghHTkuQNbF8zvvsMuxWC9RDUQcL67ggMyOdWF3qXolCh9YuZMzweZepa9aPmzEmA35Q/exec';
  var VIEW_KEY = 'vw-5Qm2nR8tZ1yL7cK4bX9aD3hJ';
  var POLL_MS = 3000;
  var STALE_MS = 25000;
  var FIRST_WAIT_MS = 5000;
  var REFRESH_CLAMP_MS = 2000;

  var csv = null;
  var csvAt = 0;
  var timer = null;
  var waiters = [];
  var stale = true;
  var bannerEl = null;

  var stats = window.__dawriBridgeStats = {
    calls: 0, ok: 0, fail: 0, lastOkAt: 0, lastErr: '', startedAt: Date.now()
  };

  function q(v) { return '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"'; }

  function buildCsv(players) {
    var out = ['"المركز","اسم اللاعب","النقاط","الفريق"'];
    for (var i = 0; i < players.length; i++) {
      var p = players[i] || {};
      out.push([q(i + 1), q(p.name), q(p.total), q(p.team)].join(','));
    }
    return out.join('\n') + '\n';
  }

  var HEADER_ONLY = '"المركز","اسم اللاعب","النقاط","الفريق"\n';

  function hhmm(ms) {
    var d = new Date(ms);
    return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
  }

  function applyLayout(on) {
    try {
      var r = document.getElementById('root');
      if (!bannerEl) return;
      if (on) {
        document.body.style.display = 'flex';
        document.body.style.flexDirection = 'column';
        document.body.style.height = '100dvh';
        bannerEl.style.position = 'static';
        if (r) { r.style.height = 'auto'; r.style.flex = '1 1 auto'; r.style.minHeight = '0'; }
      } else {
        document.body.style.display = '';
        document.body.style.flexDirection = '';
        document.body.style.height = '';
        bannerEl.style.position = 'fixed';
        if (r) { r.style.height = ''; r.style.flex = ''; r.style.minHeight = ''; }
      }
    } catch (e) { }
  }

  function paintBanner() {
    try {
      if (!bannerEl) {
        bannerEl = document.createElement('div');
        bannerEl.id = 'dawri-stale';
        bannerEl.style.cssText = 'position:fixed;top:0;left:0;right:0;z-index:2147482001;'
          + 'background:rgba(12,18,32,.97);color:#ffd35c;font:800 13px/1.45 system-ui,"Noto Kufi Arabic",Tahoma,sans-serif;'
          + 'text-align:center;padding:7px 12px;direction:rtl;border-bottom:1px solid rgba(255,211,92,.4);display:none';
        bannerEl.innerHTML = '<span id="dawri-stale-main"></span>'
          + '<span id="dawri-stale-sub" style="display:block;color:#9fb0cc;font-weight:500;font-size:11px"></span>';
        document.body.insertBefore(bannerEl, document.body.firstChild);
      }
      var mainEl = document.getElementById('dawri-stale-main');
      var subEl = document.getElementById('dawri-stale-sub');
      if (mainEl) {
        mainEl.textContent = csvAt
          ? ('مفيش أرقام جديدة — آخر أرقام وصلت ' + hhmm(csvAt))
          : 'مفيش أرقام وصلت — بنحاول نوصل للشيت';
      }
      if (subEl) subEl.textContent = 'بنحاول نوصل للشيت تاني';
      bannerEl.style.display = stale ? 'block' : 'none';
      applyLayout(stale);
    } catch (e) { }
  }

  function setStale(v) {
    if (stale === v) return;
    stale = v;
    paintBanner();
  }

  function flush() {
    var w = waiters; waiters = [];
    for (var i = 0; i < w.length; i++) { try { w[i](); } catch (e) { } }
  }

  function poll() {
    if (document.visibilityState === 'hidden') { stop(); return; }
    var url = BRIDGE + '?key=' + encodeURIComponent(VIEW_KEY)
      + '&action=board&_t=' + Date.now();
    var xhr = new XMLHttpRequest();
    xhr.open('GET', url, true);
    xhr.timeout = 12000;
    stats.calls++;
    xhr.onload = function () {
      var ok = false;
      try {
        var res = JSON.parse(xhr.responseText);
        if (res && res.ok === true && res.players) {
          csv = buildCsv(res.players);
          csvAt = Date.now();
          stats.ok++;
          stats.lastOkAt = csvAt;
          setStale(false);
          ok = true;
        } else {
          stats.fail++;
          stats.lastErr = 'bad response';
        }
      } catch (err) { stats.fail++; stats.lastErr = 'parse'; }
      if (!ok && (Date.now() - csvAt) > STALE_MS) setStale(true);
      flush();
    };
    xhr.onerror = xhr.ontimeout = function () {
      stats.fail++;
      stats.lastErr = 'net';
      if ((Date.now() - csvAt) > STALE_MS) setStale(true);
      flush();
    };
    xhr.send();
  }

  function start() {
    if (timer) return;
    poll();
    timer = setInterval(poll, POLL_MS);
  }

  function stop() {
    if (timer) { clearInterval(timer); timer = null; }
  }

  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible') start(); else stop();
  });

  function firstData() {
    if (csv && (Date.now() - csvAt) < STALE_MS) return Promise.resolve(csv);
    return new Promise(function (resolve) {
      var done = false;
      var t = setTimeout(function () { if (!done) { done = true; resolve(null); } }, FIRST_WAIT_MS);
      waiters.push(function () {
        if (done) return;
        done = true;
        clearTimeout(t);
        resolve((Date.now() - csvAt) < STALE_MS ? csv : null);
      });
    });
  }

  var origFetch = window.fetch;
  if (typeof origFetch === 'function') {
    window.fetch = function (input, init) {
      var u = (typeof input === 'string') ? input : ((input && input.url) || '');
      var isRank = /ranking\.csv(\?|#|$)/.test(u) && !/ranking-week/.test(u);
      if (!isRank) return origFetch.apply(this, arguments);
      var args = arguments, self = this;
      return firstData().then(function (text) {
        if (text) {
          return new Response(text, { status: 200, headers: { 'Content-Type': 'text/csv; charset=utf-8' } });
        }
        setStale(true);
        return new Response(HEADER_ONLY, { status: 200, headers: { 'Content-Type': 'text/csv; charset=utf-8' } });
      });
    };
  }

  var origTimeout = window.setTimeout;
  window.setTimeout = function (fn, delay) {
    var rest = Array.prototype.slice.call(arguments, 2);
    if (typeof delay === 'number' && delay >= 10000 && delay <= 60000) delay = REFRESH_CLAMP_MS;
    return origTimeout.apply(window, [fn, delay].concat(rest));
  };

  paintBanner();
  start();
})();
