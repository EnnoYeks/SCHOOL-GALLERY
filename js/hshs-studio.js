/**
 * HSHS Studio loader.
 * Exposes one readiness promise so callers never race the remote Studio script.
 */
(function () {
  if (window.__hshsStudioReady) return;

  var resolveReady, rejectReady;
  var ready = new Promise(function (resolve, reject) {
    resolveReady = resolve;
    rejectReady = reject;
  });
  ready.catch(function () {});
  window.__hshsStudioReady = ready;
  window.__hshsStudioLoader = true;

  var coreLocal = "/js/hshs-studio-core.js?v=261203up1";
  var coreCdn = "https://cdn.jsdelivr.net/gh/EnnoYeks/SCHOOL-GALLERY@ce906cf3e27d744c35f26b2bbee33620a7814b21/js/hshs-studio.js";
  var source = document.currentScript && document.currentScript.src;
  var base = source ? source.replace(/hshs-studio\.js(?:\?.*)?$/, "") : "/js/";
  var fix = base + "hshs-studio-dock-fix.js?v=261129dock5";

  try {
    var existing = document.getElementById("hshs-studio-css");
    var link = existing || document.createElement("link");
    link.id = "hshs-studio-css";
    link.rel = "stylesheet";
    link.href = "/css/hshs-studio.css?v=261204cam1";
    if (!existing) document.head.appendChild(link);
  } catch (error) {
    console.warn("[HSHS] Studio stylesheet could not be prepared:", error);
  }

  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      var script = document.createElement("script");
      var settled = false;
      var timer = setTimeout(function () {
        if (settled) return;
        settled = true;
        script.onload = script.onerror = null;
        if (script.parentNode) script.parentNode.removeChild(script);
        reject(new Error("Timed out loading " + src));
      }, 8000);
      function finish(error) {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        script.onload = script.onerror = null;
        if (error) reject(error);
        else resolve();
      }
      script.src = src;
      script.async = false;
      script.onload = function () { finish(); };
      script.onerror = function () { finish(new Error("Could not load " + src)); };
      document.head.appendChild(script);
    });
  }

  function loadCore(src) {
    return loadScript(src).then(function () {
      if (typeof window.__hshsOpenUpload !== "function") {
        throw new Error("Studio script loaded without registering its open handler.");
      }
    });
  }

  loadCore(coreLocal).catch(function (localError) {
    console.warn("[HSHS] Local Studio core failed; trying jsDelivr:", localError.message);
    return loadCore(coreCdn);
  }).then(function () {
    return loadScript(fix).catch(function (error) {
      console.warn("[HSHS] Studio dock enhancement unavailable:", error.message);
    });
  }).then(function () {
    if (typeof window.__hshsOpenUpload !== "function") {
      throw new Error("Upload Studio did not initialise.");
    }
    resolveReady({
      open: window.__hshsOpenUpload,
      close: window.__hshsCloseUpload
    });
  }).catch(function (error) {
    window.__hshsStudioLoadError = error;
    console.error("[HSHS] Upload Studio failed to initialise:", error);
    rejectReady(error);
    document.dispatchEvent(new CustomEvent("hshs:studio-error", {
      detail: { message: error && error.message ? error.message : "Upload Studio failed to load." }
    }));
  });
})();
