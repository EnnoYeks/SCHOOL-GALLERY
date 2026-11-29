(function () {
  if (window.__hshsUpload) return;
  window.__hshsUpload = true;

  console.error('[HSHS] studio.js needs one local push: copy artifacts/hshs-studio-final.js -> js/hshs-studio.js');
  window.__hshsOpenUpload = function () {
    alert('Studio redesign is ready locally.\n\nRun once:\n  cp artifacts/hshs-studio-final.js js/hshs-studio.js\n  git add js/hshs-studio.js && git commit -m "studio desk1" && git push\n\nCSS + desktop panel are already live.');
  };
  window.__hshsCloseUpload = function () {};
})();
