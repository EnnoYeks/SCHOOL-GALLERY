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
  <section id="eventsList" class="events-grid" aria-live="polite"><div class="events-state"><i class="fas fa-calendar-days"></i><strong>Loading events…</strong></div></section>
  <section id="eventDetail" class="events-detail" hidden></section>
</main>`;
})(typeof window !== 'undefined' ? window : this);
