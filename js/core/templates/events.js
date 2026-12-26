(function (g) {
  'use strict';
  g.HshsTemplates = g.HshsTemplates || {};
  g.HshsTemplates.events = `
<main class="hshs-events-page" id="hshsEventsPage">
  <header class="events-head">
    <a class="events-back" href="/more/" aria-label="Back to More"><i class="fas fa-arrow-left"></i></a>
    <div><span class="events-eyebrow">HSHS WORLD · CAMPUS</span><h1>School Events</h1><p>Events, activities and the moments around them.</p></div>
  </header>
  <div class="events-tabs" role="group" aria-label="Filter events">
    <button type="button" data-events-filter="upcoming" class="is-active">Upcoming</button>
    <button type="button" data-events-filter="past">Past events</button>
    <button type="button" data-events-filter="all">All</button>
  </div>
  <section id="eventsList" class="events-grid" aria-live="polite" aria-busy="true">
    <article class="skel-ev-card" aria-hidden="true"><div class="skel-ev-cover"><span class="sk skel-ev-date-chip"></span></div><div class="skel-ev-body"><span class="sk sk-line" style="width:46%;height:9px"></span><span class="sk sk-line" style="width:78%;height:15px"></span><span class="sk sk-line" style="width:92%;height:10px"></span><span class="sk sk-line" style="width:62%;height:10px"></span></div></article>
    <article class="skel-ev-card" aria-hidden="true"><div class="skel-ev-cover"><span class="sk skel-ev-date-chip"></span></div><div class="skel-ev-body"><span class="sk sk-line" style="width:46%;height:9px"></span><span class="sk sk-line" style="width:74%;height:15px"></span><span class="sk sk-line" style="width:88%;height:10px"></span><span class="sk sk-line" style="width:58%;height:10px"></span></div></article>
    <article class="skel-ev-card" aria-hidden="true"><div class="skel-ev-cover"><span class="sk skel-ev-date-chip"></span></div><div class="skel-ev-body"><span class="sk sk-line" style="width:46%;height:9px"></span><span class="sk sk-line" style="width:80%;height:15px"></span><span class="sk sk-line" style="width:90%;height:10px"></span><span class="sk sk-line" style="width:64%;height:10px"></span></div></article>
  </section>
  <section id="eventDetail" class="events-detail" hidden></section>
</main>`;
})(typeof window !== 'undefined' ? window : this);
