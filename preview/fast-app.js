/* fast-app.js — ترتيب البيانات عند كل الزوار: الجسر (Apps Script) الأول،
   وبعده الشيت مباشرة (gviz)، وبعده raw — كلهم على نفس الطلب.
   v13: بيشتغل من index.html مباشرة لكل الزوار (مش بس اللي عندهم service worker)،
        ولو الجسر وقع بينزّل الشيت مباشرة بدل ما يرجّع جدول فاضي.
   بيوقف البولينج لما الصفحة تبقى في الخلفية، عشان مياكلش كوتة جوجل.
   وضع هادي (__dawriQuiet): من غير أي إضافات على الشاشة — بيانات بس. */
(function () {
  'use strict';

  var BRIDGE = window.__dawriBridge || 'https://script.google.com/macros/s/AKfycbyghHTkuQNbF8zvvsMuxWC9RDUQcL67ggMyOdWF3qXolCh9YuZMzweZepa9aPmzEmA35Q/exec';
  var VIEW_KEY = 'vw-5Qm2nR8tZ1yL7cK4bX9aD3hJ';
  /* نفس لينك الشيت اللي app.js بيقراه — ده خطة الفشل التانية لو الجسر وقع. */
  var SHEET_URL = 'https://docs.google.com/spreadsheets/d/1qJbi6SEXOH7k8F7Wxo4xzPufZZrBzuSbnfRLD3fFypw/gviz/tq?tqx=out:csv&sheet=%D8%A7%D9%84%D8%AA%D8%B1%D8%AA%D9%8A%D8%A8';
  var QUIET = !!window.__dawriQuiet;
  var FAST_MS = 3000;        /* أول دقيقتين */
  var SLOW_MS = 20000;       /* بعد كده */
  var FAST_WINDOW_MS = 120000;
  var IDLE_STOP_MS = 300000; /* ٥ دقايق من غير لمس = يقف */
  var STALE_MS = 25000;
  var BANNER_STALE_MS = 5 * 60 * 1000;
  var FIRST_WAIT_MS = 6000;      /* أقصى انتظار قبل ما نسيب الطلب لخطط app.js */
  var HEADSTART_MS = 600;        /* الجسر ياخد فرصة قبل ما نفتح الشيت */
  var REFRESH_CLAMP_MS = 2000;

  var csv = null;
  var csvAt = 0;
  var CACHE_KEY = 'dawri:ranking-cache:v2';
  var timer = null;
  var openedAt = Date.now();
  var lastTouch = Date.now();
  var lastPollAt = 0;
  var paused = false;
  var pillEl = null;
  var waiters = [];
  var stale = true;
  var bannerEl = null;
  var pollInFlight = false;
  var pullRefreshQueued = false;
  var pullRefreshPending = false;

  var stats = window.__dawriBridgeStats = {
    calls: 0, ok: 0, fail: 0, lastOkAt: 0, lastErr: '', startedAt: Date.now()
  };

  function q(v) { return '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"'; }

  function buildCsv(players) {
    var out = ['"المركز","اسم اللاعب","النقاط","الفريق","مخصوم","جوايز مستلمة"'];
    for (var i = 0; i < players.length; i++) {
      var p = players[i] || {};
      var spent = Number(p.spent || p.spentPoints || 0) || 0;
      var taken = p.taken || p.takenPrizes || '';
      if (Object.prototype.toString.call(taken) === '[object Array]') taken = taken.join('، ');
      out.push([q(i + 1), q(p.name), q(p.total), q(p.team), q(spent > 0 ? spent : ''), q(taken)].join(','));
    }
    return out.join('\n') + '\n';
  }

  var HEADER_ONLY = '"المركز","اسم اللاعب","النقاط","الفريق"\n';

  function hhmm(ms) {
    var d = new Date(ms);
    return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
  }

  function applyLayout(on) {
    if (QUIET) return;
    try {
      var r = document.getElementById('root');
      if (!bannerEl) return;
      if (on) {
        document.body.style.display = 'flex';
        document.body.style.flexDirection = 'column';
        document.body.style.height = '100dvh';
        bannerEl.style.position = 'static';
        if (r) { r.style.height = 'auto'; r.style.flex = '1 1 auto'; r.style.minHeight = '0'; r.style.marginTop = (bannerEl.offsetHeight || 34) + 'px'; }
      } else {
        document.body.style.display = '';
        document.body.style.flexDirection = '';
        document.body.style.height = '';
        bannerEl.style.position = 'fixed';
        if (r) { r.style.height = ''; r.style.flex = ''; r.style.minHeight = ''; r.style.marginTop = ''; }
      }
    } catch (e) { }
  }

  function paintBanner() {
    if (QUIET) return;
    try {
      if (!bannerEl) {
        bannerEl = document.createElement('div');
        bannerEl.id = 'dawri-stale';
        bannerEl.style.cssText = 'position:fixed;top:0;left:0;right:0;z-index:2147482001;'
          + 'background:rgba(12,18,32,.97);color:#ffd35c;font:800 13px/1.45 system-ui,"Noto Kufi Arabic",Tahoma,sans-serif;'
          + 'text-align:center;padding:7px 12px;direction:rtl;border-bottom:1px solid rgba(255,211,92,.4);display:none';
        bannerEl.innerHTML = '<span id="dawri-stale-main"></span>';
        document.body.insertBefore(bannerEl, document.body.firstChild);
      }
      var mainEl = document.getElementById('dawri-stale-main');
      if (mainEl) mainEl.textContent = csvAt ? ('تحديث البيانات · ' + hhmm(csvAt)) : 'تحديث البيانات';
      bannerEl.style.display = stale ? 'block' : 'none';
      applyLayout(stale);
    } catch (e) { }
  }

  function setStale(v) {
    if (v && paused) return; /* متوقف بمزاجنا، مش مشكلة اتصال */
    if (stale === v) return;
    stale = v;
    paintBanner();
  }

  function flush() {
    var w = waiters; waiters = [];
    for (var i = 0; i < w.length; i++) { try { w[i](); } catch (e) { } }
  }

  function finishPoll() {
    pollInFlight = false;
    flush();
    if (pullRefreshQueued) {
      pullRefreshQueued = false;
      pullRefreshPending = true;
      poll();
      return;
    }
    if (pullRefreshPending) {
      pullRefreshPending = false;
      try { window.dispatchEvent(new Event('dawri:refresh-ranking')); } catch (e) { }
    }
  }

  /* ---------- قراءة من ملف ثابت أولاً، والجسر بديل ---------- */
  var STATIC_URL = 'board.json';
  var STATIC_MAX_AGE_MS = 180000;   /* أقدم من ٣ دقايق = نرجع للجسر */

  function applyBoard(res) {
    if (!res || res.ok !== true || !res.players) return false;
    var gen = Number(res.generatedAt || res.serverTime || 0);
    if (gen && (Date.now() - gen) > STATIC_MAX_AGE_MS) return false;
    csv = buildCsv(res.players);
    csvAt = Date.now();
    saveCache();
    stats.ok++;
    stats.lastOkAt = csvAt;
    setStale(false);
    return true;
  }

  function getJson(url, timeout, cb) {
    var xhr = new XMLHttpRequest();
    xhr.open('GET', url, true);
    xhr.timeout = timeout;
    xhr.onload = function () {
      try { cb(JSON.parse(xhr.responseText)); } catch (e) { cb(null); }
    };
    xhr.onerror = xhr.ontimeout = function () { cb(null); };
    try { xhr.send(); } catch (e) { cb(null); }
  }

  function poll() {
    if (paused || pollInFlight) return;
    pollInFlight = true;
    lastPollAt = Date.now();
    stats.calls++;
    var staticUrl = STATIC_URL + '?v=' + Math.floor(Date.now() / 20000);
    getJson(staticUrl, 8000, function (res) {
      if (applyBoard(res)) { stats.route = 'static'; finishPoll(); return; }
      stats.route = 'bridge';
      var bridgeUrl = BRIDGE + '?key=' + encodeURIComponent(VIEW_KEY)
        + '&action=board&_t=' + Date.now();
      getJson(bridgeUrl, 12000, function (r2) {
        if (!applyBoard(r2)) { stats.fail++; stats.lastErr = 'net'; }
        finishPoll();
      });
    });
  }

  function intervalNow() {
    return (Date.now() - openedAt < FAST_WINDOW_MS) ? FAST_MS : SLOW_MS;
  }

  function setPaused(v) {
    if (paused === v) return;
    paused = v;
    if (!paused) { openedAt = Date.now(); lastTouch = Date.now(); }
    paintStatus();
  }

  function resume() {
    setPaused(false);
    lastPollAt = 0;
    if (pollInFlight) pullRefreshQueued = true;
    else {
      pullRefreshPending = true;
      poll();
    }
    paintStatus();
  }
  window.__dawriRefreshRankings = resume;

  function tick() {
    var cachedAt = Number(window.__dawriCachedRankingAt || 0);
    if (!stale && cachedAt && Date.now() - cachedAt >= BANNER_STALE_MS) setStale(true);
    if (!paused) {
      if (Date.now() - lastTouch >= IDLE_STOP_MS) {
        setPaused(true);
      } else if (document.visibilityState !== 'hidden' && (Date.now() - lastPollAt) >= intervalNow()) {
        poll();
      }
    }
    paintStatus();
  }

  function touch() {
    lastTouch = Date.now();
  }

  ['touchstart', 'pointerdown', 'mousedown', 'keydown', 'scroll'].forEach(function (ev) {
    document.addEventListener(ev, touch, { passive: true, capture: true });
  });

  function ageText() {
    if (!csvAt) return 'مفيش أرقام لسه';
    var s = Math.max(0, Math.round((Date.now() - csvAt) / 1000));
    if (s < 60) return 'آخر أرقام قبل ' + s + ' ثانية';
    var m = Math.floor(s / 60), r = s % 60;
    return 'آخر أرقام قبل ' + m + ' دقيقة' + (r ? ' و' + r + ' ثانية' : '');
  }

  function ensurePill() {
    if (QUIET) return null;
    if (pillEl && document.body.contains(pillEl)) return pillEl;
    pillEl = document.createElement('div');
    pillEl.id = 'dawri-live-pill';
    pillEl.style.cssText = 'position:fixed;left:10px;bottom:10px;z-index:2147482003;'
      + 'background:rgba(12,18,32,.97);border:1px solid rgba(255,211,92,.45);border-radius:12px;'
      + 'padding:8px 10px;color:#eaf1ff;font:700 12px/1.55 system-ui,"Noto Kufi Arabic",Tahoma,sans-serif;'
      + 'direction:rtl;box-shadow:0 6px 20px rgba(0,0,0,.55);max-width:min(92vw,320px)';
    pillEl.innerHTML = '<div style="display:flex;align-items:center;gap:8px">'
      + '<span id="dawri-pill-dot" style="width:9px;height:9px;border-radius:50%;background:#39d98a;display:inline-block"></span>'
      + '<span id="dawri-pill-state">مباشر</span>'
      + '<button id="dawri-pill-btn" style="margin-inline-start:auto;background:#ffd35c;color:#0b1220;border:0;'
      + 'border-radius:8px;padding:5px 10px;font:800 12px system-ui,Tahoma,sans-serif;cursor:pointer">تحديث</button>'
      + '</div><div id="dawri-pill-age" style="color:#8fa1c2;font-weight:600;margin-top:3px"></div>';
    document.body.appendChild(pillEl);
    document.getElementById('dawri-pill-btn').onclick = function (e) {
      e.preventDefault();
      resume();
    };
    return pillEl;
  }

  function paintStatus() {
    if (QUIET) return;
    try {
      var el = ensurePill();
      var dot = document.getElementById('dawri-pill-dot');
      var st = document.getElementById('dawri-pill-state');
      var age = document.getElementById('dawri-pill-age');
      if (!dot || !st || !age) return;
      if (paused) {
        dot.style.background = '#ffb020';
        st.textContent = 'مباشر';
      } else {
        dot.style.background = '#39d98a';
        st.textContent = 'مباشر';
      }
      age.textContent = paused ? 'اضغط للتحديث' : '';
    } catch (e) { }
  }

  /* أول قراءة: الجسر له فرصة 600ms، بعدها بنفتح الشيت بالتوازي — الأسرع يفوز.
     بعد كده الجسر بيبقى عنده أرقام جاهزة (بيتحدث كل ٣ ثواني) فكل القراءات بتيجي منه. */
  function firstData() {
    if (csv) return Promise.resolve(csv);
    return new Promise(function (resolve) {
      var done = false, sheetStarted = false;
      function finish(v, src) {
        if (done) return;
        done = true;
        stats.first = src;
        if (v && src === 'sheet') {
          csv = v;
          csvAt = Date.now();
          saveCache();
          setStale(false);
        }
        resolve(v);
      }
      waiters.push(function () {
        if ((Date.now() - csvAt) < STALE_MS) finish(csv, 'bridge');
      });
      function startSheet() {
        if (sheetStarted || done) return;
        sheetStarted = true;
        sheetCsv().then(function (txt) { finish(txt, 'sheet'); });
      }
      setTimeout(startSheet, HEADSTART_MS);
      setTimeout(function () { finish(null, 'none'); }, FIRST_WAIT_MS);
    });
  }

  var origFetch = window.fetch;

  function looksCsv(t) {
    if (!t) return false;
    var v = String(t).trim();
    if (v === '' || v.charAt(0) === '<') return false;
    var first = v.split(/\r?\n/, 1)[0] || '';
    return first.indexOf(',') >= 0 && v.indexOf('\n') >= 0;
  }

  function saveCache() {
    if (!csv || !csvAt) return;
    try { localStorage.setItem(CACHE_KEY, JSON.stringify({ csv: csv, savedAt: csvAt })); } catch (e) { }
    window.__dawriCachedRanking = csv;
    window.__dawriCachedRankingAt = csvAt;
  }

  try {
    var saved = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null');
    var savedAt = saved && Number(saved.savedAt);
    if (saved && typeof saved.csv === 'string' && looksCsv(saved.csv) && Number.isFinite(savedAt)
        && savedAt > 0 && savedAt <= Date.now() + 60000 && Date.now() - savedAt <= 86400000) {
      window.__dawriCachedRanking = saved.csv;
      window.__dawriCachedRankingAt = savedAt;
      stale = Date.now() - savedAt >= BANNER_STALE_MS;
    }
  } catch (e) { }

  /* خطة الفشل التانية: الشيت مباشرة. */
  function sheetCsv() {
    return new Promise(function (resolve) {
      var xhr = new XMLHttpRequest();
      xhr.open('GET', SHEET_URL + '&_t=' + Math.floor(Date.now() / 60000), true);
      xhr.timeout = 8000;
      xhr.onload = function () {
        var t = xhr.responseText || '';
        resolve((xhr.status === 200 && looksCsv(t)) ? t : null);
      };
      xhr.onerror = xhr.ontimeout = function () { resolve(null); };
      xhr.send();
    });
  }

  if (typeof origFetch === 'function') {
    window.fetch = function (input, init) {
      var u = (typeof input === 'string') ? input : ((input && input.url) || '');
      var isRank = /ranking\.csv(\?|#|$)/.test(u) && !/ranking-week/.test(u);
      if (!isRank) return origFetch.apply(this, arguments);
      var args = arguments, self = this;
      return firstData().then(function (text) {
        if (text) {
          stats.route = stats.first || 'bridge';
          return new Response(text, { status: 200, headers: { 'Content-Type': 'text/csv; charset=utf-8' } });
        }
        /* الجسر والشيت واقعين؟ نسيب الطلب يمشي لخطط app.js نفسه (raw / local / jina). */
        stats.route = 'raw';
        stats.fallback = (stats.fallback || 0) + 1;
        setStale(true);
        return origFetch.apply(self, args);
      });
    };
  }

  /* ---------- بدل كلام «مفيش نتائج»: دايرة تحميل ---------- */
  var EMPTY_NOTE = 'الترتيب هيتحدث أول ما تبدأ النتائج';
  var EMPTY_LABEL = 'لسه مفيش نتائج';

  function injectSpinCss() {
    try {
      if (document.getElementById('dawri-spin-css')) return;
      var st = document.createElement('style');
      st.id = 'dawri-spin-css';
      st.textContent = '@keyframes dawriSpin{to{transform:rotate(360deg)}}'
        + '#dawri-spinner{width:42px;height:42px;border-radius:50%;border:3px solid rgba(255,211,92,.22);'
        + 'border-top-color:#ffd35c;animation:dawriSpin .9s linear infinite;margin:22px auto}';
      document.head.appendChild(st);
    } catch (e) { }
  }

  function hideEl(el) {
    if (!el) return;
    el.setAttribute('data-dawri-hid', '1');
    el.style.visibility = 'hidden';
  }

  /* لو نفس العنصر اتغيّر نصه (React بيعيد استخدامه)، نرجّع ظهوره */
  function restoreChanged() {
    try {
      var hid = document.querySelectorAll('[data-dawri-hid]');
      for (var i = 0; i < hid.length; i++) {
        var el = hid[i];
        var t = (el.textContent || '').trim();
        if (t !== EMPTY_NOTE && t !== EMPTY_LABEL) {
          el.style.visibility = '';
          el.removeAttribute('data-dawri-hid');
        }
      }
    } catch (e) { }
  }

  function syncEmpty() {
    if (QUIET) return;
    try {
      injectSpinCss();
      restoreChanged();
      var loading = (csv === null);
      var hasRows = !!document.querySelector('[data-slide="rank"] .lg-entry');
      var all = document.querySelectorAll('div,span,p,h2,h3,strong');
      var note = null, label = null;
      for (var i = 0; i < all.length; i++) {
        var el = all[i];
        if (el.children && el.children.length) continue;
        var t = (el.textContent || '').trim();
        if (!note && t === EMPTY_NOTE) { note = el; continue; }
        if (!label && t === EMPTY_LABEL) { label = el; }
      }
      var sp = document.getElementById('dawri-spinner');
      if (!note && !label) {
        if (sp) sp.remove();
        return;
      }
      hideEl(note); hideEl(label);
      var sib = note ? note.nextElementSibling : null;
      if (sib && !(sib.children && sib.children.length)) hideEl(sib);
      if (loading && !hasRows) {
        if (!sp) {
          sp = document.createElement('div');
          sp.id = 'dawri-spinner';
          var host = note ? note.parentElement : (label ? label.parentElement : null);
          if (host) host.insertBefore(sp, note || label);
        }
      } else if (sp) {
        sp.remove();
      }
    } catch (e) { }
  }

  if (!QUIET) {
    setInterval(syncEmpty, 700);
    try {
      new MutationObserver(function () { syncEmpty(); })
        .observe(document.documentElement, { childList: true, subtree: true });
    } catch (e) { }
  }

  paintBanner();
  ensurePill();
  syncEmpty();
  paintStatus();
  poll();
  setInterval(tick, 1000);
})();
