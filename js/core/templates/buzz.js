(function (global) {
  'use strict';
  global.HshsTemplates = global.HshsTemplates || {};

  global.HshsTemplates.buzz = `
    <main class="buzz-page vibe-feed" aria-label="HSHS Vibe">
      <div class="buzz-progress" id="buzzProgress" aria-hidden="true"></div>

      <header class="buzz-topbar" id="vibeChromeTop">
        <div class="vibe-tabs" role="tablist" aria-label="Vibe feeds">
          <button class="vibe-switch" type="button" data-buzz-action="feed" data-feed="following" role="tab">Following</button>
          <button class="vibe-switch is-on" type="button" data-buzz-action="feed" data-feed="discover" role="tab" aria-selected="true">Discover</button>
        </div>
        <button type="button" class="buzz-studio" data-buzz-action="upload" title="Post to Vibe" aria-label="Post a Vibe clip">
          <i class="fas fa-plus"></i>
        </button>
      </header>

      <section class="buzz-feed" id="buzzFeed" aria-live="polite">
        <p class="buzz-state" id="buzzEmpty">No clips yet. New campus videos will show here.</p>
        <article class="hshs-sk-buzz" id="buzzLoading" aria-hidden="true">
          <div class="hshs-sk-buzz-media"></div>
          <div class="hshs-sk-buzz-cap"><b></b><em></em></div>
          <div class="hshs-sk-buzz-rail"><i></i><i></i><i></i></div>
        </article>
      </section>

      <div class="buzz-toast" id="buzzToast" role="status"></div>

    </main>`;
})(typeof window !== 'undefined' ? window : this);
