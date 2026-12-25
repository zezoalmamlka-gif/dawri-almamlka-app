/* app-layout.js — ضبط الفراغ في الشرائح: لو محتوى الشريحة أقصر من الشاشة،
   بنوسّطه رأسيًا جوه الكارت بدل ما يفضل فراغ كبير تحت. */
(function () {
  'use strict';
  var BODY = '.lg-list, .lg-ladder, .lg-rules, .lg-join-body, .lg-progress';
  var timer = null;

  function bodyContentHeight(body) {
    var kids = body.children, h = 0, i;
    for (i = 0; i < kids.length; i++) {
      var r = kids[i].getBoundingClientRect();
      if (r.height < 1) continue;
      var st = getComputedStyle(kids[i]);
      h += r.height + (parseFloat(st.marginTop) || 0) + (parseFloat(st.marginBottom) || 0);
    }
    var gap = parseFloat(getComputedStyle(body).rowGap) || 0;
    if (kids.length > 1) h += gap * (kids.length - 1);
    return h;
  }

  function measure() {
    var panels = document.querySelectorAll('.lg-slide > .lg-panel');
    for (var i = 0; i < panels.length; i++) {
      var panel = panels[i];
      var head = panel.querySelector('.lg-panel-head');
      var body = panel.querySelector(BODY);
      if (!body) { panel.removeAttribute('data-short'); continue; }
      var padTop = parseFloat(getComputedStyle(panel).paddingTop) || 0;
      var padBot = parseFloat(getComputedStyle(panel).paddingBottom) || 0;
      var avail = panel.clientHeight - padTop - padBot - (head ? head.getBoundingClientRect().height : 0);
      if (avail <= 0) { panel.removeAttribute('data-short'); continue; }
      var content = bodyContentHeight(body);
      if (content > 0 && content < avail - 56) panel.setAttribute('data-short', 'true');
      else panel.removeAttribute('data-short');
    }
  }

  function compactCountdown() {
    var el = document.querySelector('.lg-countdown');
    if (!el) return;
    var txt = (el.textContent || '').replace(/\s+/g, ' ').trim();
    var m = txt.match(/(\d+)\s*يوم/);
    if (!m) return;
    var want = 'فاضل ' + m[1] + ' يوم';
    if (txt !== want) el.textContent = want;
  }

  function schedule() {
    clearTimeout(timer);
    timer = setTimeout(function () { try { measure(); compactCountdown(); } catch (e) { } }, 220);
  }

  function boot() {
    schedule();
    setTimeout(schedule, 900);
    setTimeout(schedule, 2500);
    window.addEventListener('resize', schedule);
    window.addEventListener('orientationchange', schedule);
    if (window.MutationObserver) {
      var mo = new MutationObserver(function () { schedule(); });
      try { mo.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-empty', 'class'] }); } catch (e) { }
    }
    document.addEventListener('click', function () { setTimeout(schedule, 400); }, true);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
