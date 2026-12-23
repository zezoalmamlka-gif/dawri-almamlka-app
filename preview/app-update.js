/* App-only update notice for the old Android WebView wrapper. */
(function () {
  "use strict";

  var ua = String(navigator.userAgent || "");
  if (!/\bwv\b/i.test(ua)) return;

  var installedMatch = /DawriViewersApp\/(\d+)/i.exec(ua);
  var installedVersion = installedMatch ? parseInt(installedMatch[1], 10) : 1;
  if (!isFinite(installedVersion)) installedVersion = 1;

  function allowedApkUrl(value) {
    return typeof value === "string" &&
      /^https:\/\/raw\.githubusercontent\.com\/zezoalmamlka-gif\/dawri-almamlka-app\/01da48962083b8b4142ec58a8f7e1eb2cc1a8d07\/dawri-viewers-2\.apk(?:\?.*)?$/i.test(value);
  }

  function showNotice(url) {
    if (document.getElementById("dawri-app-update-bar")) return;
    var bar = document.createElement("button");
    bar.type = "button";
    bar.id = "dawri-app-update-bar";
    bar.setAttribute("aria-label", "فيه تحديث جديد، اضغط لتحديث التطبيق");
    bar.setAttribute("data-apk-url", url);
    bar.textContent = "فيه تحديث جديد، اضغط";
    bar.style.cssText =
      "position:fixed;top:calc(env(safe-area-inset-top,0px) + 8px);left:12px;right:12px;" +
      "z-index:2147483001;min-height:46px;box-sizing:border-box;padding:10px 16px;" +
      "display:flex;align-items:center;justify-content:center;text-align:center;direction:rtl;" +
      "border:1px solid rgba(255,211,92,.85);border-radius:14px;" +
      "background:rgba(255,211,92,.98);color:#121827;" +
      "box-shadow:0 8px 26px rgba(0,0,0,.48);" +
      "font:800 15px/1.45 system-ui,'Noto Kufi Arabic',Tahoma,sans-serif;" +
      "cursor:pointer;touch-action:manipulation";

    bar.addEventListener("click", function () {
      /* The old wrapper opens other hosts in Android's external browser. Never navigate
         this WebView to an APK response, which a v30 service worker can cache as HTML. */
      try { window.location.href = url; } catch (e) { }
    });

    var rootScroller = document.getElementById("root");
    if (rootScroller) {
      rootScroller.style.boxSizing = "border-box";
      rootScroller.style.paddingTop = "60px";
    }
    document.body.appendChild(bar);
  }

  var xhr = new XMLHttpRequest();
  xhr.open("GET", "app-version.json?check=" + Date.now(), true);
  xhr.timeout = 6000;
  xhr.setRequestHeader("Cache-Control", "no-cache");
  xhr.onreadystatechange = function () {
    if (xhr.readyState !== 4 || xhr.status !== 200) return;
    try {
      var data = JSON.parse(xhr.responseText);
      var version = Number(data.versionCode);
      if (!isFinite(version) || Math.floor(version) !== version || version <= installedVersion) return;
      if (!allowedApkUrl(data.apkUrl)) return;
      showNotice(data.apkUrl);
    } catch (e) {
      /* Offline, missing, or invalid version file stays silent. */
    }
  };
  xhr.onerror = function () { };
  xhr.ontimeout = function () { };
  try { xhr.send(null); } catch (e) { }
})();
