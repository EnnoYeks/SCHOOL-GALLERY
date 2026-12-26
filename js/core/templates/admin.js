(function (g) {
  'use strict';
  g.HshsTemplates = g.HshsTemplates || {};
  g.HshsTemplates.admin = `
<div class="admin-container container" id="adminDesk">
  <div id="adminPanels" data-workspace="overview" hidden>
    <header class="admin-welcome">
      <div class="admin-welcome-copy">
        <p class="admin-eyebrow">HSHS WORLD &middot; CONTROL ROOM</p>
        <h1 id="adminGreeting">Site Admin Studio</h1>
        <p class="admin-muted">Customize appearance, publish content, curate slots, manage events, and moderate the community.</p>
      </div>
      <div class="admin-welcome-actions">
        <a class="admin-btn admin-btn-quiet" href="/admin/media/"><i class="fa-solid fa-layer-group"></i> Slot Studio</a>
        <a class="admin-btn admin-btn-quiet" href="/" target="_blank" rel="noopener"><i class="fa-solid fa-arrow-up-right-from-square"></i> View Site</a>
        <button class="admin-btn admin-btn-quiet" id="adminRefresh" type="button"><i class="fa-solid fa-rotate"></i> Refresh</button>
      </div>
    </header>

    <div id="adminServiceNotice" class="admin-notice" role="status" aria-live="polite" hidden></div>

    <nav class="admin-control-nav" id="adminNav" aria-label="Admin workspaces">
      <button type="button" data-admin-tab="overview" aria-selected="true"><i class="fa-solid fa-gauge-high"></i><span>Overview</span></button>
      <button type="button" data-admin-tab="customize" aria-selected="false"><i class="fa-solid fa-sliders"></i><span>Customize Site</span></button>
      <button type="button" data-admin-tab="create" aria-selected="false"><i class="fa-solid fa-circle-plus"></i><span>Create</span></button>
      <button type="button" data-admin-tab="featured" aria-selected="false"><i class="fa-solid fa-star"></i><span>Featured &amp; Slots</span></button>
      <button type="button" data-admin-tab="events" aria-selected="false"><i class="fa-solid fa-calendar-days"></i><span>Calendar</span></button>
      <button type="button" data-admin-tab="official" aria-selected="false"><i class="fa-solid fa-bullhorn"></i><span>Official</span></button>
      <button type="button" data-admin-tab="library" aria-selected="false"><i class="fa-solid fa-photo-film"></i><span>Media Library</span></button>
      <button type="button" data-admin-tab="spotlight" aria-selected="false"><i class="fa-solid fa-trophy"></i><span>Spotlight</span></button>
      <button type="button" data-admin-tab="reports" aria-selected="false"><i class="fa-solid fa-shield-halved"></i><span>Moderation</span><em class="admin-badge" id="adminReportBadge" hidden>0</em></button>
      <button type="button" data-admin-tab="intel" aria-selected="false"><i class="fa-solid fa-chart-line"></i><span>Intelligence</span></button>
    </nav>

    <!-- OVERVIEW -->
    <section class="admin-workspace" data-admin-pane="overview">
      <div class="admin-stat-grid">
        <article class="admin-stat"><p>Posts</p><strong id="adminPostCount">&mdash;</strong><small>Published feed posts</small></article>
        <article class="admin-stat"><p>Photos</p><strong id="adminPhotoCount">&mdash;</strong><small>Gallery uploads</small></article>
        <article class="admin-stat"><p>Videos</p><strong id="adminVideoCount">&mdash;</strong><small>Studio uploads</small></article>
        <article class="admin-stat"><p>Upcoming events</p><strong id="adminEventCount">&mdash;</strong><small>School calendar</small></article>
        <article class="admin-stat"><p>Open reports</p><strong id="adminReportCount">&mdash;</strong><small>Moderation queue</small></article>
      </div>

      <section class="admin-panel">
        <div class="admin-panel-head">
          <div>
            <p class="admin-eyebrow">QUICK ACTIONS</p>
            <h2>Manage every corner of HSHS World</h2>
          </div>
        </div>
        <div class="admin-quick-grid">
          <button type="button" class="admin-quick-card" data-admin-jump="customize"><i class="fa-solid fa-palette"></i><div><strong>Customize Site</strong><small>Theme, hero, banner, contact &amp; toggles</small></div></button>
          <button type="button" class="admin-quick-card" data-admin-jump="create"><i class="fa-solid fa-cloud-arrow-up"></i><div><strong>Publish Content</strong><small>Upload photo, video, post or batch album</small></div></button>
          <button type="button" class="admin-quick-card" data-admin-jump="featured"><i class="fa-solid fa-thumbtack"></i><div><strong>Featured &amp; Slots</strong><small>Pin homepage items &amp; edit layouts</small></div></button>
          <button type="button" class="admin-quick-card" data-admin-jump="events"><i class="fa-solid fa-calendar-plus"></i><div><strong>School Calendar</strong><small>Create, update or remove events</small></div></button>
          <button type="button" class="admin-quick-card" data-admin-jump="spotlight"><i class="fa-solid fa-award"></i><div><strong>Spotlight &amp; Hall of Fame</strong><small>Review nominations &amp; recognitions</small></div></button>
          <button type="button" class="admin-quick-card" data-admin-jump="reports"><i class="fa-solid fa-flag"></i><div><strong>Moderation Queue</strong><small>Review reported content safely</small></div></button>
        </div>
      </section>

      <div class="admin-work-grid">
        <section class="admin-panel">
          <div class="admin-panel-head">
            <div>
              <p class="admin-eyebrow">HOMEPAGE</p>
              <h2>Recent content</h2>
              <p class="admin-muted">Quickly pin or unpin items to Featured Today.</p>
            </div>
            <button type="button" class="admin-btn admin-btn-quiet" data-admin-jump="featured">Manage all</button>
          </div>
          <div id="overviewRecentItems" class="admin-item-list"><div class="admin-empty">Loading&hellip;</div></div>
        </section>
        <section class="admin-panel">
          <div class="admin-panel-head">
            <div>
              <p class="admin-eyebrow">SCHOOL CALENDAR</p>
              <h2>Next events</h2>
              <p class="admin-muted">Keep students updated with upcoming dates.</p>
            </div>
            <button type="button" class="admin-btn admin-btn-quiet" data-admin-jump="events">Manage events</button>
          </div>
          <div id="overviewEventsList" class="admin-event-list"><div class="admin-empty">Loading&hellip;</div></div>
        </section>
      </div>
    </section>

    <!-- CUSTOMIZE SITE -->
    <section class="admin-workspace" data-admin-pane="customize" hidden>
      <div class="admin-panel">
        <div class="admin-panel-head">
          <div>
            <p class="admin-eyebrow">SITE STUDIO</p>
            <h2>Customize appearance, hero, branding &amp; features</h2>
            <p class="admin-muted">Changes preview live on this device immediately. Publish saves globally for all visitors when backend storage is connected.</p>
          </div>
          <span class="admin-pill-state" id="siteConfigSource">Defaults</span>
        </div>

        <form id="adminSiteConfigForm" class="admin-cfg-grid">
          <!-- Theme -->
          <div class="admin-cfg-card">
            <h3><i class="fa-solid fa-palette"></i> Theme &amp; palette</h3>
            <p class="admin-muted">Pick the active colour palette applied across the entire site.</p>
            <div class="admin-palette-grid" id="adminPaletteGrid" role="radiogroup" aria-label="Site colour palette"></div>
            <label class="admin-switch-row">
              <input type="checkbox" id="cfgEnableParticles">
              <span><strong>Ambient hero particles</strong><small>Subtle background depth motion on supported pages</small></span>
            </label>
          </div>

          <!-- Announcement Banner -->
          <div class="admin-cfg-card">
            <h3><i class="fa-solid fa-bullhorn"></i> Announcement banner</h3>
            <p class="admin-muted">Show a dismissible message strip across the top of the site.</p>
            <label class="admin-switch-row">
              <input type="checkbox" id="cfgAnnEnabled">
              <span><strong>Show announcement banner</strong><small>Displays immediately to visitors</small></span>
            </label>
            <div class="admin-form-row">
              <label>Tone
                <select id="cfgAnnTone">
                  <option value="info">Blue &middot; Info</option>
                  <option value="accent">Violet &middot; Accent</option>
                  <option value="success">Emerald &middot; Success</option>
                  <option value="warning">Amber &middot; Alert</option>
                </select>
              </label>
              <label>Button label (optional)
                <input id="cfgAnnCtaLabel" maxlength="40" placeholder="e.g. Learn more">
              </label>
            </div>
            <label>Banner message
              <input id="cfgAnnText" maxlength="240" placeholder="e.g. Sports Day starts this Friday at 9:00 AM!">
            </label>
            <label>Button URL (optional, /path or https://)
              <input id="cfgAnnCtaUrl" maxlength="300" placeholder="/events/">
            </label>
            <div class="admin-banner-preview" id="cfgAnnPreview" hidden></div>
          </div>

          <!-- Home Hero Copy -->
          <div class="admin-cfg-card admin-cfg-wide">
            <h3><i class="fa-solid fa-house"></i> Homepage hero section</h3>
            <p class="admin-muted">Edit the headline, intro text, and call-to-action buttons on the home page.</p>
            <div class="admin-form-row">
              <label>Eyebrow pill<input id="cfgHeroPill" maxlength="40" placeholder="Welcome to"></label>
              <label>Main headline<input id="cfgHeroTitle" maxlength="60" placeholder="HSHS WORLD"></label>
            </div>
            <label>Subtitle (supports line break)<textarea id="cfgHeroSubtitle" rows="2" maxlength="180" placeholder="Your school. One world."></textarea></label>
            <label>Description<input id="cfgHeroDesc" maxlength="260" placeholder="The HSHS home for school moments, achievements and community."></label>
            <div class="admin-form-row four">
              <label>Primary button<input id="cfgHeroPrimaryLabel" maxlength="40" placeholder="Explore Feed"></label>
              <label>Primary link<input id="cfgHeroPrimaryUrl" maxlength="300" placeholder="/gallery/"></label>
              <label>Secondary button<input id="cfgHeroSecondaryLabel" maxlength="40" placeholder="Learn More"></label>
              <label>Secondary link<input id="cfgHeroSecondaryUrl" maxlength="300" placeholder="/about/"></label>
            </div>
          </div>

          <!-- School Identity -->
          <div class="admin-cfg-card">
            <h3><i class="fa-solid fa-school"></i> School identity &amp; contact</h3>
            <div class="admin-form-row">
              <label>Site name<input id="cfgSiteName" maxlength="60" placeholder="HSHS World"></label>
              <label>Anniversary date<input id="cfgAnniversaryDate" type="date"></label>
            </div>
            <label>School full name<input id="cfgSchoolName" maxlength="120" placeholder="HAWTHORNE SCRIBNER HIGH SCHOOL"></label>
            <label>Motto<input id="cfgMotto" maxlength="120" placeholder="Educate Engage Empower."></label>
            <div class="admin-form-row">
              <label>Contact email<input id="cfgEmail" type="email" maxlength="120" placeholder="info@hshs.ac.ug"></label>
              <label>Phone<input id="cfgPhone" maxlength="40" placeholder="+256 200 946933"></label>
            </div>
            <label>Campus address<input id="cfgAddress" maxlength="160" placeholder="Bududa Kikholo"></label>
            <label>Footer tagline<textarea id="cfgFooterTagline" rows="2" maxlength="240"></textarea></label>
          </div>

          <!-- Feature Toggles -->
          <div class="admin-cfg-card">
            <h3><i class="fa-solid fa-toggle-on"></i> Site features &amp; availability</h3>
            <p class="admin-muted">Turn platform capabilities on or off without touching code.</p>
            <div class="admin-switch-list">
              <label class="admin-switch-row"><input type="checkbox" id="cfgFeatComments"><span><strong>Comments</strong><small>Allow comments on posts and media</small></span></label>
              <label class="admin-switch-row"><input type="checkbox" id="cfgFeatLikes"><span><strong>Likes &amp; reactions</strong><small>Show like buttons across feeds</small></span></label>
              <label class="admin-switch-row"><input type="checkbox" id="cfgFeatSharing"><span><strong>Sharing</strong><small>Enable share actions on items</small></span></label>
              <label class="admin-switch-row"><input type="checkbox" id="cfgFeatChat"><span><strong>Live chat</strong><small>Keep campus chat enabled</small></span></label>
              <label class="admin-switch-row"><input type="checkbox" id="cfgFeatNominations"><span><strong>Spotlight nominations</strong><small>Accept student nomination submissions</small></span></label>
              <label class="admin-switch-row is-warn"><input type="checkbox" id="cfgFeatMaint"><span><strong>Maintenance notice</strong><small>Display a site-wide maintenance strip for visitors</small></span></label>
            </div>
            <label>Maintenance message<input id="cfgMaintMsg" maxlength="240" placeholder="We are making quick updates to HSHS World."></label>
          </div>

          <div class="admin-cfg-bar">
            <div class="admin-cfg-bar-actions">
              <button type="button" class="admin-btn admin-btn-quiet" id="cfgPreviewBtn"><i class="fa-solid fa-eye"></i> Preview locally</button>
              <button type="submit" class="admin-btn admin-btn-primary" id="cfgPublishBtn"><i class="fa-solid fa-cloud-arrow-up"></i> Publish site-wide</button>
              <button type="button" class="admin-btn admin-btn-quiet" id="cfgDiscardBtn">Discard preview</button>
              <button type="button" class="admin-btn admin-btn-quiet" id="cfgResetBtn">Reset defaults</button>
            </div>
            <div class="admin-cfg-bar-actions">
              <button type="button" class="admin-btn admin-btn-quiet" id="cfgExportBtn"><i class="fa-solid fa-download"></i> Export</button>
              <label class="admin-btn admin-btn-quiet admin-file-btn"><i class="fa-solid fa-upload"></i> Import<input type="file" id="cfgImportInput" accept="application/json" hidden></label>
            </div>
            <p class="admin-feedback" id="cfgFeedback" role="status" aria-live="polite"></p>
          </div>
        </form>
      </div>

      <!-- Home Hero Slides (Worker /admin/home-hero) -->
      <section class="admin-panel" id="adminHeroSlidesPanel">
        <div class="admin-panel-head">
          <div>
            <p class="admin-eyebrow">HERO CAROUSEL</p>
            <h2>Home Hero Slides</h2>
            <p class="admin-muted">Upload up to 8 hero slides to Cloudflare R2, toggle visibility, reorder, and save.</p>
          </div>
          <button type="button" class="admin-btn admin-btn-primary" id="heroSlidesSaveBtn">Save slides</button>
        </div>
        <div class="home-hero-upload-row">
          <input type="file" id="heroSlideFile" accept="image/jpeg,image/png,image/webp" aria-label="Upload hero slide image">
          <button type="button" class="admin-btn admin-btn-quiet" id="heroSlideAddBtn"><i class="fa-solid fa-plus"></i> Upload slide</button>
        </div>
        <div id="heroSlidesList" class="home-hero-slides"><div class="admin-empty">Connect Worker to load hero slides.</div></div>
        <p class="admin-feedback" id="heroSlidesFeedback" role="status" aria-live="polite"></p>
      </section>
    </section>

    <!-- CREATE & PUBLISH -->
    <section class="admin-workspace" data-admin-pane="create" hidden>
      <section class="admin-panel">
        <div class="admin-panel-head">
          <div>
            <p class="admin-eyebrow">PUBLISHING STUDIO</p>
            <h2>Create post, photo or video</h2>
            <p class="admin-muted">Upload straight to Cloudflare R2 and publish to the HSHS World database.</p>
          </div>
        </div>
        <form id="adminUploadForm" class="admin-event-form">
          <div class="admin-form-row three">
            <label>Destination
              <select id="upTarget">
                <option value="posts">Posts (Feed)</option>
                <option value="photos">Photos (Gallery)</option>
                <option value="videos">Videos (Studio)</option>
              </select>
            </label>
            <label>Category
              <select id="upCategory">
                <option value="campus">Campus</option>
                <option value="events">Events</option>
                <option value="sports">Sports</option>
                <option value="academics">Academics</option>
                <option value="arts">Arts</option>
                <option value="clubs">Clubs</option>
              </select>
            </label>
            <label>Class
              <select id="upClass">
                <option value="Campus">Campus</option>
                <option value="S1">S1</option>
                <option value="S2">S2</option>
                <option value="S3">S3</option>
                <option value="S4">S4</option>
                <option value="S5">S5</option>
                <option value="S6">S6</option>
              </select>
            </label>
          </div>
          <label>Title<input id="upTitle" maxlength="200" placeholder="Give this post a clear title" required></label>
          <label>Caption / Description<textarea id="upDesc" rows="3" maxlength="2000" placeholder="Share details about this moment or announcement…"></textarea></label>
          <div class="admin-form-row">
            <label>Link to event (optional)
              <select id="upEventId"><option value="">No event linked</option></select>
            </label>
            <label>Status
              <select id="upStatus">
                <option value="published">Published</option>
                <option value="draft">Draft</option>
              </select>
            </label>
          </div>
          <div class="admin-form-row">
            <label class="admin-dropzone-wrap">Media file (JPG, PNG, WebP, MP4, WebM)
              <input id="upFile" type="file" accept="image/jpeg,image/png,image/webp,video/mp4,video/webm">
            </label>
            <label class="admin-dropzone-wrap">Poster / cover image (optional for videos)
              <input id="upPoster" type="file" accept="image/jpeg,image/png,image/webp">
            </label>
          </div>
          <div id="adminUploadPreview" class="admin-file-preview"></div>
          <label class="admin-switch-row">
            <input id="upFeatured" type="checkbox">
            <span><strong>Feature on Homepage</strong><small>Pin immediately to Featured Today</small></span>
          </label>
          <div class="admin-upload-progress" id="upProgressWrap" hidden>
            <div class="admin-upload-progress-bar" id="upProgressBar"></div>
          </div>
          <div class="admin-inline-actions">
            <button id="upSubmitBtn" class="admin-btn admin-btn-primary" type="submit"><i class="fa-solid fa-paper-plane"></i> Publish</button>
            <button id="upResetBtn" class="admin-btn admin-btn-quiet" type="button">Clear</button>
          </div>
          <p id="upFeedback" class="admin-feedback" role="status" aria-live="polite"></p>
        </form>
      </section>
      <div id="adminBatchMount"></div>
    </section>

    <!-- FEATURED & SLOTS -->
    <section class="admin-workspace" data-admin-pane="featured" hidden>
      <div class="admin-work-grid">
        <section class="admin-panel">
          <div class="admin-panel-head">
            <div>
              <p class="admin-eyebrow">HOMEPAGE</p>
              <h2>Featured Today</h2>
              <p class="admin-muted">Pin posts, photos or videos to highlight on the home page.</p>
            </div>
          </div>
          <div class="admin-search-row">
            <div class="admin-search"><i class="fa-solid fa-magnifying-glass"></i><input id="featSearch" type="search" placeholder="Search recent items…"></div>
            <select id="featFilter" aria-label="Filter content type">
              <option value="all">All</option>
              <option value="featured">Featured only</option>
              <option value="posts">Posts</option>
              <option value="photos">Photos</option>
              <option value="videos">Videos</option>
            </select>
          </div>
          <div id="recentItems" class="admin-item-list"><div class="admin-empty">Loading&hellip;</div></div>
          <details class="admin-manual-pin">
            <summary>Pin or unpin by item ID</summary>
            <div class="admin-inline-form">
              <input id="pinId" placeholder="Item UUID">
              <select id="pinCol"><option value="posts">posts</option><option value="photos">photos</option><option value="videos">videos</option></select>
              <button id="pinBtn" class="admin-btn admin-btn-primary" type="button">Pin</button>
              <button id="unpinBtn" class="admin-btn admin-btn-quiet" type="button">Unpin</button>
            </div>
          </details>
          <p id="featFeedback" class="admin-feedback" role="status"></p>
        </section>

        <section class="admin-panel">
          <div class="admin-panel-head">
            <div>
              <p class="admin-eyebrow">LAYOUT SLOTS</p>
              <h2>Media Slots</h2>
              <p class="admin-muted">Customize slot layout, item cap, aspect ratio &amp; visibility across pages.</p>
            </div>
            <a class="admin-btn admin-btn-quiet" href="/admin/media/"><i class="fa-solid fa-up-right-from-square"></i> Full studio</a>
          </div>
          <div id="adminSlotsList" class="admin-slots-list"><div class="admin-empty">Loading slots&hellip;</div></div>
          <p id="slotsFeedback" class="admin-feedback" role="status"></p>
        </section>
      </div>
    </section>

    <!-- EVENTS / CALENDAR -->
    <section class="admin-workspace" data-admin-pane="events" hidden>
      <div class="admin-work-grid admin-events-grid">
        <section class="admin-panel">
          <div class="admin-panel-head">
            <div>
              <p class="admin-eyebrow">SCHOOL CALENDAR</p>
              <h2 id="evFormTitle">Add upcoming event</h2>
              <p class="admin-muted">Design events with cover art, date, time, venue, and notes. Changes show live on Home and Events.</p>
            </div>
            <span class="admin-pill-state" id="evModeBadge" hidden>Editing</span>
          </div>

          <div class="admin-ev-preview-wrap" aria-live="polite">
            <span class="admin-ev-preview-label">Live card preview</span>
            <article class="admin-ev-preview-card" id="evLiveCard">
              <div class="admin-ev-preview-media" id="evPreviewMedia">
                <span class="admin-ev-preview-date" id="evPreviewDate"><b>TBD</b><strong>&bull;</strong></span>
                <span class="admin-ev-preview-cat" id="evPreviewCat">Campus</span>
                <span class="admin-ev-preview-countdown" id="evPreviewCountdown" hidden></span>
              </div>
              <div class="admin-ev-preview-body">
                <h3 id="evPreviewTitle">Event title</h3>
                <p class="admin-ev-preview-meta" id="evPreviewMeta">Pick a date and location</p>
                <p class="admin-ev-preview-desc" id="evPreviewDesc">Add a short description so students know what to expect.</p>
              </div>
            </article>
          </div>

          <form class="admin-event-form" id="adminEventForm">
            <input type="hidden" id="evEditId">
            <label>Event title<input id="evTitle" maxlength="160" placeholder="e.g. Annual Sports Day" required></label>

            <div class="admin-form-row three">
              <label>Date<input id="evDate" type="date" required></label>
              <label>Start time<input id="evTimeStart" type="time"></label>
              <label>End time<input id="evTimeEnd" type="time"></label>
            </div>

            <div class="admin-form-row">
              <label>Location / Venue<input id="evPlace" maxlength="160" placeholder="e.g. Main Playground, Campus"></label>
              <label>Category
                <select id="evCategory">
                  <option value="Campus">Campus</option>
                  <option value="Sports">Sports</option>
                  <option value="Academics">Academics</option>
                  <option value="Arts &amp; Music">Arts &amp; Music</option>
                  <option value="Assembly">Assembly</option>
                  <option value="Celebration">Celebration</option>
                  <option value="Clubs">Clubs</option>
                  <option value="Deadline">Deadline</option>
                </select>
              </label>
            </div>

            <label>Who can attend / dress code (optional)
              <input id="evAudience" maxlength="140" placeholder="e.g. All classes (S1–S6) · House jerseys">
            </label>

            <div class="admin-ev-cover-box">
              <div class="admin-ev-cover-head">
                <span>Cover image (optional)</span>
                <div class="admin-ev-cover-btns">
                  <label class="admin-btn admin-btn-quiet admin-ev-upload-btn"><i class="fa-solid fa-cloud-arrow-up"></i> Upload cover<input id="evCoverFile" type="file" accept="image/jpeg,image/png,image/webp" hidden></label>
                  <button type="button" class="admin-btn admin-btn-quiet" id="evCoverClear" hidden>Remove</button>
                </div>
              </div>
              <input id="evCover" maxlength="600" placeholder="Paste cover image URL (https://... or /assets/...)">
              <div id="evCoverPreview" class="admin-event-cover-preview"></div>
              <small class="admin-muted" id="evCoverNote">Upload JPG, PNG, or WebP directly to Cloudflare R2, or paste an image URL.</small>
            </div>

            <label>
              <span class="admin-ev-desc-head"><span>Description &amp; schedule</span><small id="evDescCount">0 / 2000</small></span>
              <textarea id="evDesc" rows="4" maxlength="1800" placeholder="Share highlights, schedule, what to bring, or special instructions…"></textarea>
            </label>

            <div class="admin-inline-actions">
              <button id="addEventBtn" class="admin-btn admin-btn-primary" type="submit"><i class="fa-solid fa-calendar-plus"></i> Add event</button>
              <button id="cancelEventEdit" class="admin-btn admin-btn-quiet" type="button" hidden>Cancel edit</button>
            </div>
            <p id="adminFeedback" class="admin-feedback" role="status" aria-live="polite"></p>
          </form>
        </section>

        <section class="admin-panel">
          <div class="admin-panel-head">
            <div>
              <p class="admin-eyebrow">SCHEDULE</p>
              <h2>All events</h2>
              <p class="admin-muted">Tap Edit to update details, Duplicate to reuse a template, or Open to preview live.</p>
            </div>
            <span class="admin-pill-state" id="evListCount">0</span>
          </div>

          <div class="admin-ev-toolbar">
            <div class="admin-search"><i class="fa-solid fa-magnifying-glass"></i><input id="evSearch" type="search" placeholder="Search events…"></div>
            <div class="admin-ev-filters" role="tablist" aria-label="Filter events">
              <button type="button" class="is-active" data-ev-filter="all">All</button>
              <button type="button" data-ev-filter="upcoming">Upcoming</button>
              <button type="button" data-ev-filter="past">Past</button>
            </div>
          </div>

          <div id="eventsList" class="admin-event-list admin-ev-cards"><div class="admin-empty">Loading&hellip;</div></div>
        </section>
      </div>
    </section>

    <!-- OFFICIAL POSTS -->
    <section class="admin-workspace" data-admin-pane="official" hidden>
      <section class="admin-panel">
        <div class="admin-panel-head">
          <div>
            <p class="admin-eyebrow">SCHOOL ANNOUNCEMENTS</p>
            <h2>Official Posts</h2>
            <p class="admin-muted">Manage official school notices published by admins.</p>
          </div>
          <button type="button" class="admin-btn admin-btn-primary" data-admin-jump="create"><i class="fa-solid fa-plus"></i> New post</button>
        </div>
        <div id="officialList" class="admin-item-list"><div class="admin-empty">Loading official posts&hellip;</div></div>
        <p id="officialFeedback" class="admin-feedback" role="status"></p>
      </section>
    </section>

    <!-- MEDIA LIBRARY -->
    <section class="admin-workspace" data-admin-pane="library" hidden>
      <div id="adminLibraryMount"></div>
    </section>

    <!-- SPOTLIGHT -->
    <section class="admin-workspace" data-admin-pane="spotlight" hidden>
      <div id="adminSpotlightMount"></div>
    </section>

    <!-- MODERATION / REPORTS -->
    <section class="admin-workspace admin-reports-panel" data-admin-pane="reports" hidden>
      <section class="admin-panel">
        <div class="admin-panel-head">
          <div>
            <p class="admin-eyebrow">COMMUNITY SAFETY</p>
            <h2>Moderation queue</h2>
            <p class="admin-muted">Review reported content. Every decision stays with an authorized administrator.</p>
          </div>
          <button type="button" class="admin-btn admin-btn-quiet" id="reportsRefreshBtn"><i class="fa-solid fa-rotate"></i> Refresh</button>
        </div>
        <div id="reportsList" class="admin-report-list"><div class="admin-empty">Loading reports&hellip;</div></div>
        <p id="reportsFeedback" class="admin-feedback" role="status"></p>
      </section>
    </section>

    <!-- INTELLIGENCE -->
    <section class="admin-workspace" data-admin-pane="intel" hidden>
      <div id="adminIntelMount"></div>
    </section>
  </div>
</div>

<div class="admin-lock" id="adminLock" hidden></div>
<div class="admin-toast-stack" id="adminToastStack" aria-live="polite" aria-atomic="true"></div>
`;
})(typeof window !== 'undefined' ? window : this);
