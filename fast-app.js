/* fast-app.js — تطبيق الترتيب بيقرا النقط من الجسر على طول، مش من ملف بيتأخر.
   بيوقف البولينج لما التطبيق يبقى في الخلفية، عشان مياكلش كوتة جوجل.
   ولو الجسر مش واصل: مفيش أرقام قديمة — بنقوله «بيحدّث…» ونفضل نحاول. */
(function () {
  'use strict';

  var BRIDGE = 'https://script.google.com/macros/s/AKfycbyghHTkuQNbF8zvvsMuxWC9RDUQcL67ggMyOdWF3qXolCh9YuZMzweZepa9aPmzEmA35Q/exec';
  var VIEW_KEY = 'vw-5Qm2nR8tZ1yL7cK4bX9aD3hJ';
  var FAST_MS = 3000;        /* أول دقيقتين */
  var SLOW_MS = 20000;       /* بعد كده */
  var FAST_WINDOW_MS = 120000;
  var IDLE_STOP_MS = 300000; /* ٥ دقايق من غير لمس = يقف */
  var STALE_MS = 25000;
  var FIRST_WAIT_MS = 5000;
  var REFRESH_CLAMP_MS = 2000;

  var csv = null;
  var csvAt = 0;
  var timer = null;
  var openedAt = Date.now();
  var lastTouch = Date.now();
  var lastPollAt = 0;
  var paused = false;
  var pillEl = null;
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

  function poll() {
    if (paused) return;
    lastPollAt = Date.now();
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
    poll();
    paintStatus();
  }

  function tick() {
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
    try {
      var el = ensurePill();
      var dot = document.getElementById('dawri-pill-dot');
      var st = document.getElementById('dawri-pill-state');
      var age = document.getElementById('dawri-pill-age');
      if (!dot || !st || !age) return;
      if (paused) {
        dot.style.background = '#ffb020';
        st.textContent = 'متوقف';
      } else {
        var fast = (Date.now() - openedAt < FAST_WINDOW_MS);
        dot.style.background = '#39d98a';
        st.textContent = 'مباشر · كل ' + (fast ? '٣' : '٢٠') + ' ثانية';
      }
      age.textContent = '';
    } catch (e) { }
  }

  function firstData() {
    /* عندنا أرقام خلاص؟ منرجّعها مهما كان عمرها — الكارت الفاضي أسوأ من أرقام قديمة. */
    if (csv) return Promise.resolve(csv);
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
    try {
      injectSpinCss();
      restoreChanged();
      var loading = (csv === null);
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
      if (loading) {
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

  setInterval(syncEmpty, 700);
  try {
    new MutationObserver(function () { syncEmpty(); })
      .observe(document.documentElement, { childList: true, subtree: true });
  } catch (e) { }

  paintBanner();
  ensurePill();
  syncEmpty();
  paintStatus();
  poll();
  setInterval(tick, 1000);
})();
