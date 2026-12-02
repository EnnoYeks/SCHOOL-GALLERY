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

  var coreCdn = "https://cdn.jsdelivr.net/gh/EnnoYeks/SCHOOL-GALLERY@ce906cf3e27d744c35f26b2bbee33620a7814b21/js/hshs-studio.js";
  var coreRaw = "https://raw.githubusercontent.com/EnnoYeks/SCHOOL-GALLERY/ce906cf3e27d744c35f26b2bbee33620a7814b21/js/hshs-studio.js";
  var source = document.currentScript && document.currentScript.src;
  var base = source ? source.replace(/hshs-studio\.js(?:\?.*)?$/, "") : "/js/";
  var fix = base + "hshs-studio-dock-fix.js?v=261129dock5";

  try {
    var existing = document.getElementById("hshs-studio-css");
    var link = existing || document.createElement("link");
    link.id = "hshs-studio-css";
    link.rel = "stylesheet";
    link.href = "/css/hshs-studio.css?v=261129cool1";
    if (!existing) document.head.appendChild(link);
  } catch (error) {
    console.warn("[HSHS] Studio stylesheet could not be prepared:", error);
  }

  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      var script = document.createElement("script");
      script.src = src;
      script.async = false;
      script.onload = function () { resolve(); };
      script.onerror = function () { reject(new Error("Could not load " + src)); };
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

  loadCore(coreCdn).catch(function (cdnError) {
    console.warn("[HSHS] Primary Studio CDN failed; trying GitHub raw:", cdnError.message);
    return loadCore(coreRaw);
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