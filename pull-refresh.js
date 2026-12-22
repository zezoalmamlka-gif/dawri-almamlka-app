/* Pull-to-refresh for the viewers app. The page's scroll container is #root, not window. */
(function (root) {
  "use strict";

  var PULL_REFRESH_THRESHOLD = 240;

  function canStartPull(atTop, insidePlayerList, interactive) {
    return !!atTop && !insidePlayerList && !interactive;
  }

  function pullDistance(startY, currentY) {
    return currentY - startY;
  }

  function shouldRefresh(distance, atTop, cancelled) {
    return !!atTop && !cancelled && distance >= PULL_REFRESH_THRESHOLD;
  }

  function install(win) {
    var doc = win && win.document;
    if (!doc || win.__dawriPullRefreshInstalled) return false;
    win.__dawriPullRefreshInstalled = true;

    var gesture = null;
    var hint = null;
    var rootTransform = null;

    function pageAtTop() {
      var rootScroller = doc.getElementById("root");
      return win.scrollY <= 1
        && doc.documentElement.scrollTop <= 1
        && doc.body.scrollTop <= 1
        && (!rootScroller || rootScroller.scrollTop <= 1);
    }

    function shiftRoot(active) {
      var rootScroller = doc.getElementById("root");
      if (!rootScroller) return;
      if (active) {
        if (rootTransform === null) rootTransform = rootScroller.style.transform || "";
        rootScroller.style.transition = "transform .14s ease-out";
        rootScroller.style.transform = "translate3d(0,72px,0)";
      } else if (rootTransform !== null) {
        var original = rootTransform;
        rootTransform = null;
        rootScroller.style.transition = "transform .16s ease-out";
        rootScroller.style.transform = original;
        win.setTimeout(function () {
          if (rootScroller.style.transform === original) rootScroller.style.transition = "";
        }, 180);
      }
    }

    function targetFlags(target) {
      var el = target && target.nodeType === 1 ? target : target && target.parentElement;
      if (!el || typeof el.closest !== "function") return { insideList: true, interactive: true };
      return {
        insideList: !!el.closest(".lg-list, [data-no-pull-refresh]"),
        interactive: !!el.closest("input, textarea, select, button, a, [contenteditable=\"true\"]")
      };
    }

    function setHint(visible) {
      if (visible && !hint) {
        hint = doc.createElement("div");
        hint.id = "dawri-pull-refresh-hint";
        hint.setAttribute("role", "status");
        hint.setAttribute("aria-live", "polite");
        hint.setAttribute("aria-hidden", "true");
        hint.textContent = "سيب للتحديث";
        hint.style.cssText = "position:fixed;top:calc(env(safe-area-inset-top,0px) + 10px);left:50%;"
          + "z-index:2147483000;transform:translate(-50%,-150%);opacity:0;pointer-events:none;"
          + "padding:6px 12px;border:1px solid rgba(255,211,92,.55);border-radius:999px;"
          + "background:rgba(12,18,32,.98);color:#ffd35c;box-shadow:0 8px 24px rgba(0,0,0,.45);"
          + "font:800 13px/1.4 system-ui,\"Noto Kufi Arabic\",Tahoma,sans-serif;direction:rtl;white-space:nowrap;"
          + "transition:transform .16s ease,opacity .16s ease";
        doc.body.appendChild(hint);
      }
      if (!hint) return;
      hint.setAttribute("aria-hidden", visible ? "false" : "true");
      hint.style.opacity = visible ? "1" : "0";
      hint.style.transform = visible ? "translate(-50%,0)" : "translate(-50%,-150%)";
    }

    function begin(source, id, y, target) {
      if (gesture || !pageAtTop() || typeof win.__dawriRefreshRankings !== "function") return;
      var flags = targetFlags(target);
      if (!canStartPull(pageAtTop(), flags.insideList, flags.interactive)) return;
      gesture = { source: source, id: id, startY: y, distance: 0 };
    }

    function move(source, id, y, event) {
      if (!gesture || gesture.source !== source || gesture.id !== id) return;
      if (!pageAtTop()) {
        gesture = null;
        setHint(false);
        shiftRoot(false);
        return;
      }
      gesture.distance = pullDistance(gesture.startY, y);
      if (gesture.distance <= 0) {
        setHint(false);
        shiftRoot(false);
        return;
      }
      /* At the page top, suppress native P2R; shift only after the deliberate threshold. */
      if (event.cancelable) event.preventDefault();
      var passed = gesture.distance >= PULL_REFRESH_THRESHOLD;
      setHint(passed);
      shiftRoot(passed);
    }

    function finish(source, id, cancelled) {
      if (!gesture || gesture.source !== source || gesture.id !== id) return;
      var refresh = shouldRefresh(gesture.distance, pageAtTop(), cancelled);
      gesture = null;
      setHint(false);
      shiftRoot(false);
      if (refresh) win.__dawriRefreshRankings();
    }

    doc.addEventListener("touchstart", function (event) {
      if (event.touches.length !== 1) {
        gesture = null;
        setHint(false);
        return;
      }
      var point = event.touches[0];
      begin("touch", point.identifier, point.clientY, event.target);
    }, { passive: true, capture: true });

    doc.addEventListener("touchmove", function (event) {
      if (!gesture || gesture.source !== "touch" || event.touches.length !== 1) return;
      var point = event.touches[0];
      move("touch", point.identifier, point.clientY, event);
    }, { passive: false, capture: true });

    doc.addEventListener("touchend", function (event) {
      var point = event.changedTouches[0];
      if (point) finish("touch", point.identifier, false);
    }, { passive: true, capture: true });

    doc.addEventListener("touchcancel", function (event) {
      var point = event.changedTouches[0];
      if (point) finish("touch", point.identifier, true);
    }, { passive: true, capture: true });

    /* Mouse drag fallback lets us verify the same threshold in desktop browser tests. */
    doc.addEventListener("pointerdown", function (event) {
      if (event.pointerType !== "mouse" || !event.isPrimary || event.button !== 0) return;
      begin("mouse", event.pointerId, event.clientY, event.target);
    }, true);

    doc.addEventListener("pointermove", function (event) {
      if (event.pointerType !== "mouse" || !gesture || gesture.source !== "mouse") return;
      move("mouse", event.pointerId, event.clientY, event);
    }, true);

    doc.addEventListener("pointerup", function (event) {
      if (event.pointerType === "mouse") finish("mouse", event.pointerId, false);
    }, true);

    doc.addEventListener("pointercancel", function (event) {
      if (event.pointerType === "mouse") finish("mouse", event.pointerId, true);
    }, true);

    return true;
  }

  var api = {
    PULL_REFRESH_THRESHOLD: PULL_REFRESH_THRESHOLD,
    canStartPull: canStartPull,
    pullDistance: pullDistance,
    shouldRefresh: shouldRefresh,
    install: install
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) root.DawriPullRefresh = api;
  if (root && root.document) install(root);
})(typeof window !== "undefined" ? window : (typeof globalThis !== "undefined" ? globalThis : this));
