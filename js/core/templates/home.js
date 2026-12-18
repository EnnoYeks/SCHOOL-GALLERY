(function (global) {
  'use strict';
  global.HshsTemplates = global.HshsTemplates || {};
  global.HshsTemplates.home = `
<main class="home-page">
  <header class="clear-head vibe-hero">
    <h1>HSHS World</h1>
  </header>
  <section class="clear-card" aria-label="School totals">
    <h2>School</h2>
    <div class="clear-metrics">
      <p><strong id="totalPhotos" class="is-stat-loading" aria-busy="true"></strong><span>Photos</span></p>
      <p><strong id="totalVideos" class="is-stat-loading" aria-busy="true"></strong><span>Studio</span></p>
      <p><strong id="totalStudents" class="is-stat-loading" aria-busy="true"></strong><span>Students</span></p>
      <p><strong id="totalLikes" class="is-stat-loading" aria-busy="true"></strong><span>Likes</span></p>
    </div>
  </section>
  <section class="clear-grid" aria-label="Open a part of school">
    <a class="clear-tile tile-blue" href="/gallery/"><h2>Gallery</h2><p>Photos and posts from school.</p></a>
    <a class="clear-tile tile-ink" href="/videos/"><h2>Studio</h2><p>Watch school videos.</p></a>
    <a class="clear-tile tile-green" href="/events/"><h2>Events</h2><p>See what is coming up.</p></a>
    <a class="clear-tile tile-amber" href="/buzz/"><h2>Buzz</h2><p>Short clips from campus.</p></a>
  </section>
  <section class="clear-block" data-media-slot-section="home_featured">
    <div class="clear-row"><h2>Featured</h2><a href="/gallery/">See all</a></div>
    <div class="home-featured-grid" id="featuredGrid"><div class="home-skeleton" aria-hidden="true"></div><div class="home-skeleton" aria-hidden="true"></div></div>
  </section>
  <section class="clear-block" id="homeCampus" hidden>
    <h2>From campus</h2>
    <div class="vibe-hero-photos clear-photos"><span></span><span></span><span></span><span></span></div>
  </section>
  <section class="clear-block">
    <div class="clear-row"><h2>Trending</h2><a href="/trending/">See all</a></div>
    <div class="home-stack">
      <article class="home-split-card clear-card" id="homeTrendA"><div class="hshs-sk-split" aria-hidden="true"><i></i><span class="hshs-sk-line sm"></span><span class="hshs-sk-line"></span></div></article>
      <article class="home-split-card clear-card" id="homeTrendB"><div class="hshs-sk-split" aria-hidden="true"><i></i><span class="hshs-sk-line sm"></span><span class="hshs-sk-line"></span></div></article>
    </div>
  </section>
  <section class="clear-block">
    <div class="clear-row"><h2>Events</h2><a href="/events/">See all</a></div>
    <div class="home-stack">
      <article class="home-split-card clear-card" id="homeEventA"><div class="hshs-sk-split" aria-hidden="true"><i></i><span class="hshs-sk-line sm"></span><span class="hshs-sk-line"></span></div></article>
      <article class="home-split-card clear-card" id="homeEventB"><div class="hshs-sk-split" aria-hidden="true"><i></i><span class="hshs-sk-line sm"></span><span class="hshs-sk-line"></span></div></article>
    </div>
  </section>
</main>`;
})(typeof window !== 'undefined' ? window : this);
