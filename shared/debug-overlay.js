// In-app debug overlay: there is no Mac, so there is no Web Inspector. Loaded first on every page.
// Collects errors into a ring buffer from the moment the page starts. A triple tap in the top-left
// 60x60 px corner opens a panel with the build info, the user agent and the errors, plus a Copy button.
(function () {
  "use strict";
  if (window.__wiczDebug) return;
  var MAX = 100;
  var log = [];
  var push = function (kind, msg) {
    log.push(new Date().toISOString().slice(11, 19) + " " + kind + " " + String(msg).slice(0, 500));
    if (log.length > MAX) log.shift();
  };
  window.addEventListener("error", function (e) {
    push("error", (e.message || (e.target && (e.target.src || e.target.href)) || "error") + (e.filename ? " @ " + e.filename + ":" + e.lineno : ""));
  }, true);
  window.addEventListener("unhandledrejection", function (e) {
    var r = e.reason;
    push("rejection", r && r.stack ? r.stack : r);
  });
  var origError = console.error;
  console.error = function () {
    try {
      push("console", Array.prototype.map.call(arguments, function (a) { return a && a.stack ? a.stack : typeof a === "object" ? JSON.stringify(a) : a; }).join(" "));
    } catch (_) { /* never break the game over logging */ }
    return origError.apply(console, arguments);
  };

  var taps = [];
  window.addEventListener("pointerdown", function (e) {
    if (e.clientX > 60 || e.clientY > 60) return;
    var now = Date.now();
    taps = taps.filter(function (t) { return now - t < 800; }).concat(now);
    if (taps.length >= 3) { taps = []; open(); }
  }, true);

  var panel = null;
  function text(info) {
    return [
      "Wicz Games debug",
      "page: " + location.pathname,
      "build: " + (info ? info.build_number : "?") + "  app: " + (info ? String(info.app_sha).slice(0, 7) : "?"),
      "games: " + (info ? Object.keys(info.games).map(function (k) { return k + "@" + String(info.games[k]).slice(0, 7); }).join(" ") : "?"),
      "ua: " + navigator.userAgent,
      "",
      log.length ? log.join("\n") : "(no errors)",
    ].join("\n");
  }
  function open() {
    if (panel) return;
    panel = document.createElement("div");
    panel.id = "wicz-debug";
    panel.setAttribute("style", "position:fixed;inset:0;z-index:2147483647;background:rgba(10,10,20,.94);color:#e8ebf5;font:12px/1.4 ui-monospace,Menlo,monospace;display:flex;flex-direction:column;padding:max(12px,env(safe-area-inset-top)) max(12px,env(safe-area-inset-right)) max(12px,env(safe-area-inset-bottom)) max(12px,env(safe-area-inset-left));-webkit-user-select:text;user-select:text;touch-action:auto");
    var pre = document.createElement("textarea");
    pre.readOnly = true;
    pre.setAttribute("style", "flex:1;background:#000;color:inherit;font:inherit;border:0;padding:8px;white-space:pre;resize:none");
    var bar = document.createElement("div");
    bar.setAttribute("style", "display:flex;gap:12px;padding-top:12px");
    var btn = function (label, fn) {
      var b = document.createElement("button");
      b.textContent = label;
      b.setAttribute("style", "font:inherit;font-size:16px;padding:10px 18px;border-radius:8px;border:0;background:#3f6fd0;color:#fff");
      b.addEventListener("click", fn);
      bar.append(b);
      return b;
    };
    var copy = btn("Copy", function () {
      var done = function () { copy.textContent = "Copied"; };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(pre.value).then(done, fallback);
      else fallback();
      function fallback() { pre.select(); try { document.execCommand("copy"); done(); } catch (_) {} }
    });
    btn("Close", function () { panel.remove(); panel = null; });
    panel.append(pre, bar);
    document.body.append(panel);
    pre.value = text(null);
    fetch("/_shared/build-info.json").then(function (r) { return r.json(); }).then(function (info) { pre.value = text(info); }, function () {});
  }

  window.__wiczDebug = { log: log, open: open };
})();
