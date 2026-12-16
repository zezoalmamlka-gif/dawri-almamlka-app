/* fast-app.js — تطبيق الترتيب بيقرا النقط من الجسر على طول، مش من ملف بيتأخر.
   بيوقف البولينج لما التطبيق يبقى في الخلفية، عشان مياكلش كوتة جوجل.
   لو الجسر مش واصل، التطبيق بيرجع يقرا الملف العادي زي الأول. */
(function () {
  'use strict';

  var BRIDGE = 'https://script.google.com/macros/s/AKfycbyghHTkuQNbF8zvvsMuxWC9RDUQcL67ggMyOdWF3qXolCh9YuZMzweZepa9aPmzEmA35Q/exec';
  var VIEW_KEY = 'vw-5Qm2nR8tZ1yL7cK4bX9aD3hJ';
  var POLL_MS = 5000;
  var FRESH_MS = 25000;
  var FIRST_WAIT_MS = 4000;
  var REFRESH_CLAMP_MS = 5000;

  var csv = null;
  var csvAt = 0;
  var timer = null;
  var waiters = [];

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
      try {
        var res = JSON.parse(xhr.responseText);
        if (res && res.ok === true && res.players) {
          csv = buildCsv(res.players);
          csvAt = Date.now();
          stats.ok++;
          stats.lastOkAt = csvAt;
        } else {
          stats.fail++;
          stats.lastErr = 'bad response';
        }
      } catch (err) { stats.fail++; stats.lastErr = 'parse'; }
      flush();
    };
    xhr.onerror = xhr.ontimeout = function () { stats.fail++; stats.lastErr = 'net'; flush(); };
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
    if (csv) return Promise.resolve(csv);
    return new Promise(function (resolve) {
      var done = false;
      var t = setTimeout(function () { if (!done) { done = true; resolve(null); } }, FIRST_WAIT_MS);
      waiters.push(function () {
        if (done) return;
        done = true;
        clearTimeout(t);
        resolve(csv);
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
        if (text && (Date.now() - csvAt) < FRESH_MS) {
          return new Response(text, { status: 200, headers: { 'Content-Type': 'text/csv; charset=utf-8' } });
        }
        return origFetch.apply(self, args);
      });
    };
  }

  /* الصفحة بتحاول تحدّث نفسها كل ١٥-٢٠ ثانية؛ نخليها ٥ ثواني عشان الأرقام تلحق اللعب */
  var origTimeout = window.setTimeout;
  window.setTimeout = function (fn, delay) {
    var rest = Array.prototype.slice.call(arguments, 2);
    if (typeof delay === 'number' && delay >= 10000 && delay <= 60000) delay = REFRESH_CLAMP_MS;
    return origTimeout.apply(window, [fn, delay].concat(rest));
  };

  start();
})();
