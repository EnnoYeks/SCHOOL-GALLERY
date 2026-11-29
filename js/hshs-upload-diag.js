/**
 * TEMPORARY upload pipeline diagnostic for HSHS Studio.
 * Loads after js/storage.js. Does not weaken auth or bypass validation.
 * Never logs tokens, Authorization headers, or credentials.
 * Remove this file and its script tag when diagnosis is done.
 */
(function (g) {
  "use strict";
  if (g.__HSHS_UPLOAD_DIAG_PATCH) return;
  g.__HSHS_UPLOAD_DIAG_PATCH = true;

  function safeMsg(msg) {
    var s = String(msg == null ? "" : msg);
    s = s.replace(/Bearer\s+[A-Za-z0-9._\-]{20,}/gi, "Bearer [redacted]");
    s = s.replace(/eyJ[A-Za-z0-9_\-]{10,}\.[A-Za-z0-9_\-]{10,}\.[A-Za-z0-9_\-]{10,}/g, "[redacted-jwt]");
    return s.slice(0, 240);
  }

  function setDiag(stage, ok, detail) {
    var payload = { stage: stage, ok: !!ok, detail: safeMsg(detail || ""), at: Date.now() };
    try { g.__HSHS_UPLOAD_DIAG = payload; } catch (e) {}
    try {
      if (console && console.info) console.info("[HSHS upload diag]", stage, ok ? "OK" : "FAIL", payload.detail || "");
    } catch (e) {}
    try {
      if (typeof g.dispatchEvent === "function") {
        g.dispatchEvent(new CustomEvent("hshs-upload-diag", { detail: payload }));
      }
    } catch (e) {}
  }

  function networkish(err) {
    if (!err) return false;
    if (err.name === "TypeError") return true;
    var m = String(err.message || "").toLowerCase();
    return m.indexOf("failed to fetch") !== -1 || m.indexOf("network") !== -1 ||
      m.indexOf("cors") !== -1 || m.indexOf("load failed") !== -1;
  }

  function wrapStorage() {
    var S = g.HshsStorage;
    if (!S || S.__diagWrapped) return false;

    var origFromUrl = S.uploadFromUrl;
    var origUpload = S.upload;

    if (typeof origFromUrl === "function") {
      S.uploadFromUrl = async function (src, options) {
        setDiag("0-entry", true, "uploadFromUrl");
        try {
          var result = await origFromUrl.call(S, src, options);
          if (result && result.url) setDiag("5-media-url", true, "URL host " + (function () {
            try { return new URL(result.url).host; } catch (e) { return "ok"; }
          })());
          else setDiag("5-media-url", false, "no url on result");
          return result;
        } catch (err) {
          if (!(g.__HSHS_UPLOAD_DIAG && g.__HSHS_UPLOAD_DIAG.stage)) {
            setDiag("fail", false, safeMsg(err && err.message));
          }
          throw err;
        }
      };
    }

    if (typeof origUpload === "function") {
      S.upload = async function (file, options) {
        setDiag("0-entry", true, "upload kind=" + ((options && options.kind) || "?"));
        try {
          var result = await origUpload.call(S, file, options);
          if (result && result.url) setDiag("5-media-url", true, "URL host " + (function () {
            try { return new URL(result.url).host; } catch (e) { return "ok"; }
          })());
          return result;
        } catch (err) {
          if (!(g.__HSHS_UPLOAD_DIAG && g.__HSHS_UPLOAD_DIAG.stage)) {
            setDiag("fail", false, safeMsg(err && err.message));
          }
          throw err;
        }
      };
    }

    var origFetch = g.fetch;
    if (typeof origFetch === "function") {
      g.fetch = function (input, init) {
        var url = typeof input === "string" ? input : (input && input.url) || "";
        var method = ((init && init.method) || "GET").toUpperCase();
        var looksWorkerSign = method === "POST" && /\/sign\/?(\?|$)/i.test(url);

        if (looksWorkerSign) {
          var user = g.auth && g.auth.currentUser;
          if (!user || user.isAnonymous) {
            setDiag("1-auth-user", false, "No signed-in Firebase user");
          } else {
            setDiag("1-auth-user", true, "uid present (not logged)");
            var hasAuthHeader = false;
            if (init && init.headers) {
              if (typeof init.headers.get === "function") {
                hasAuthHeader = !!init.headers.get("Authorization");
              } else {
                hasAuthHeader = !!(init.headers.Authorization || init.headers.authorization);
              }
            }
            setDiag("2-id-token", hasAuthHeader, hasAuthHeader ? "Authorization header present (value withheld)" : "Authorization header missing on /sign");
            setDiag("3-worker-sign", true, "POST /sign sending…");
          }
        }

        return origFetch.apply(this, arguments).then(function (res) {
          if (looksWorkerSign) {
            if (!res.ok) setDiag("3-worker-sign", false, "HTTP " + res.status);
            else {
              setDiag("3-worker-sign", true, "HTTP " + res.status + " signed URL received");
              setDiag("4-r2-put", true, "PUT starting…");
            }
          }
          return res;
        }).catch(function (err) {
          if (looksWorkerSign) {
            var note = networkish(err) ? "network/CORS failure on /sign" : "fetch failed on /sign";
            setDiag("3-worker-sign", false, note + ": " + safeMsg(err && err.message));
          }
          throw err;
        });
      };
    }

    if (typeof g.XMLHttpRequest === "function") {
      var OrigXHR = g.XMLHttpRequest;
      function WrappedXHR() {
        var xhr = new OrigXHR();
        var putUrl = "";
        var open = xhr.open;
        xhr.open = function (method, url) {
          putUrl = String(url || "");
          return open.apply(xhr, arguments);
        };
        xhr.addEventListener("load", function () {
          if (/\/put(\?|$)/i.test(putUrl)) {
            if (xhr.status >= 200 && xhr.status < 300) setDiag("4-r2-put", true, "PUT completed HTTP " + xhr.status);
            else setDiag("4-r2-put", false, "PUT HTTP " + xhr.status);
          }
        });
        xhr.addEventListener("error", function () {
          if (/\/put(\?|$)/i.test(putUrl)) setDiag("4-r2-put", false, "network/CORS failure on PUT");
        });
        return xhr;
      }
      WrappedXHR.prototype = OrigXHR.prototype;
      try {
        Object.keys(OrigXHR).forEach(function (k) {
          try { WrappedXHR[k] = OrigXHR[k]; } catch (e) {}
        });
      } catch (e) {}
      g.XMLHttpRequest = WrappedXHR;
    }

    S.__diagWrapped = true;
    return true;
  }

  function tryWrap() {
    if (wrapStorage()) return;
    var n = 0;
    var t = setInterval(function () {
      n++;
      if (wrapStorage() || n > 40) clearInterval(t);
    }, 250);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", tryWrap);
  } else {
    tryWrap();
  }
})(typeof window !== "undefined" ? window : globalThis);
