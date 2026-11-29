/**
 * TEMP upload pipeline diagnostic — HSHS Studio
 * Remove js/hshs-upload-diag.js + loadUploadDiag in hshs-upload.js when done.
 * Never logs tokens / Authorization values / credentials.
 */
(function (g) {
  "use strict";
  if (g.__HSHS_UPLOAD_DIAG_PATCH) return;
  g.__HSHS_UPLOAD_DIAG_PATCH = true;

  function safeMsg(msg) {
    var s = String(msg == null ? "" : msg);
    s = s.replace(/Bearer\s+[A-Za-z0-9._\-]{20,}/gi, "Bearer [redacted]");
    s = s.replace(/eyJ[A-Za-z0-9_\-]{10,}\.[A-Za-z0-9_\-]{10,}\.[A-Za-z0-9_\-]{10,}/g, "[redacted-jwt]");
    return s.slice(0, 220);
  }
  function setDiag(stage, ok, detail) {
    var payload = { stage: stage, ok: !!ok, detail: safeMsg(detail || ""), at: Date.now() };
    try { g.__HSHS_UPLOAD_DIAG = payload; } catch (e) {}
    try { console.info("[HSHS upload diag]", stage, ok ? "OK" : "FAIL", payload.detail); } catch (e) {}
    try { g.dispatchEvent(new CustomEvent("hshs-upload-diag", { detail: payload })); } catch (e) {}
  }
  function networkish(err) {
    if (!err) return false;
    if (err.name === "TypeError") return true;
    var m = String(err.message || "").toLowerCase();
    return /failed to fetch|network|cors|load failed/.test(m);
  }

  function wrapStorage() {
    var S = g.HshsStorage;
    if (!S || S.__diagWrapped) return false;

    function wrapFn(name) {
      var orig = S[name];
      if (typeof orig !== "function") return;
      S[name] = async function () {
        setDiag("0-entry", true, name);
        try {
          var result = await orig.apply(S, arguments);
          if (result && result.url) {
            var host = "ok";
            try { host = new URL(result.url).host; } catch (e) {}
            setDiag("5-media-url", true, "URL host " + host);
          } else setDiag("5-media-url", false, "no url on result");
          return result;
        } catch (err) {
          if (!(g.__HSHS_UPLOAD_DIAG && g.__HSHS_UPLOAD_DIAG.stage && g.__HSHS_UPLOAD_DIAG.stage !== "0-entry")) {
            setDiag("fail", false, safeMsg(err && err.message));
          }
          throw err;
        }
      };
    }
    wrapFn("uploadFromUrl");
    wrapFn("upload");
    wrapFn("uploadPoster");

    var origFetch = g.fetch;
    if (typeof origFetch === "function") {
      g.fetch = function (input, init) {
        var url = typeof input === "string" ? input : (input && input.url) || "";
        var method = ((init && init.method) || "GET").toUpperCase();
        var isSign = method === "POST" && /\/sign\/?(\?|$)/i.test(url);
        if (isSign) {
          var user = g.auth && g.auth.currentUser;
          if (!user || user.isAnonymous) setDiag("1-auth-user", false, "No signed-in Firebase user");
          else {
            setDiag("1-auth-user", true, "uid present (not logged)");
            var hasAuth = false;
            if (init && init.headers) {
              hasAuth = typeof init.headers.get === "function"
                ? !!init.headers.get("Authorization")
                : !!(init.headers.Authorization || init.headers.authorization);
            }
            setDiag("2-id-token", hasAuth, hasAuth ? "Authorization header present (withheld)" : "Authorization header missing");
            setDiag("3-worker-sign", true, "POST /sign sending…");
          }
        }
        return origFetch.apply(this, arguments).then(function (res) {
          if (isSign) {
            if (!res.ok) setDiag("3-worker-sign", false, "HTTP " + res.status);
            else {
              setDiag("3-worker-sign", true, "HTTP " + res.status + " signed URL received");
              setDiag("4-r2-put", true, "PUT starting…");
            }
          }
          return res;
        }).catch(function (err) {
          if (isSign) {
            var note = networkish(err) ? "network/CORS failure on /sign" : "fetch failed on /sign";
            setDiag("3-worker-sign", false, note + ": " + safeMsg(err && err.message));
          }
          throw err;
        });
      };
    }

    if (typeof g.XMLHttpRequest === "function") {
      var OrigXHR = g.XMLHttpRequest;
      function WX() {
        var xhr = new OrigXHR();
        var putUrl = "";
        var open = xhr.open;
        xhr.open = function (method, url) { putUrl = String(url || ""); return open.apply(xhr, arguments); };
        xhr.addEventListener("load", function () {
          if (/\/put(\?|$)/i.test(putUrl)) {
            setDiag("4-r2-put", xhr.status >= 200 && xhr.status < 300, "PUT HTTP " + xhr.status);
          }
        });
        xhr.addEventListener("error", function () {
          if (/\/put(\?|$)/i.test(putUrl)) setDiag("4-r2-put", false, "network/CORS failure on PUT");
        });
        return xhr;
      }
      WX.prototype = OrigXHR.prototype;
      g.XMLHttpRequest = WX;
    }

    S.__diagWrapped = true;
    return true;
  }

  function tryWrap() {
    if (wrapStorage()) return;
    var n = 0, t = setInterval(function () { if (wrapStorage() || ++n > 50) clearInterval(t); }, 200);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", tryWrap);
  else tryWrap();

  function ensureDiagLine(card) {
    if (!card) return null;
    var existing = card.querySelector(".hshs-up-diag");
    if (existing) return existing;
    var span = document.createElement("span");
    span.className = "hshs-up-diag";
    span.style.cssText = "font-size:11px;line-height:1.35;color:rgba(196,181,253,.9);word-break:break-word;text-align:left;margin-top:2px";
    span.textContent = "Diag: waiting…";
    var cancel = card.querySelector(".hshs-up-cancel");
    if (cancel) card.insertBefore(span, cancel); else card.appendChild(span);
    return span;
  }
  function paint() {
    var d = g.__HSHS_UPLOAD_DIAG;
    document.querySelectorAll(".hshs-studio-progress-card").forEach(function (card) {
      var el = ensureDiagLine(card);
      if (!el) return;
      if (!d) { el.textContent = "Diag: waiting…"; return; }
      el.textContent = "Diag " + (d.ok ? "✓" : "✗") + " " + d.stage + (d.detail ? " — " + d.detail : "");
      el.style.color = d.ok ? "rgba(167,243,208,.95)" : "rgba(252,165,165,.95)";
    });
    if (d && !d.ok) {
      document.querySelectorAll(".hshs-inline-error").forEach(function (err) {
        if (err.dataset && err.dataset.diagAttached) return;
        if (err.dataset) err.dataset.diagAttached = "1";
        var note = document.createElement("div");
        note.style.cssText = "margin-top:6px;font-size:11px;opacity:.9";
        note.textContent = "Stage " + d.stage + (d.detail ? ": " + d.detail : "");
        err.appendChild(note);
      });
    }
  }
  try { g.addEventListener("hshs-upload-diag", paint); } catch (e) {}
  setInterval(paint, 400);
  if (typeof MutationObserver === "function" && document.documentElement) {
    new MutationObserver(paint).observe(document.documentElement, { childList: true, subtree: true });
  }
})(typeof window !== "undefined" ? window : globalThis);
