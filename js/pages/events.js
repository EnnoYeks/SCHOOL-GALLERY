(function (g) {
  'use strict';
  if (g.__hshsEventsPage) return;
  g.__hshsEventsPage = true;
  var root, events = [], filter = 'upcoming', eventId = '', loadingEvents = false;
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]; }); }
  function dateValue(ev) {
    var v = ev.date || ev.starts_at || ev.startsAt || ev.start_date || ev.startDate;
    if (!v) return null;
    // Date-only strings (YYYY-MM-DD) must be treated as local calendar dates,
    // otherwise UTC midnight shifts the day in western timezones.
    if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)) {
      var parts = v.split('-');
      var local = new Date(+parts[0], +parts[1] - 1, +parts[2]);
      return isNaN(local) ? null : local;
    }
    var d = new Date(v);
    return d && !isNaN(d) ? d : null;
  }
  function dateLabel(d) { return d ? d.toLocaleDateString(undefined, {weekday:'short',month:'short',day:'numeric',year:'numeric'}) : 'Date to be announced'; }
  function mediaUrl(item) {
    if (g.HshsStorage && typeof g.HshsStorage.mediaUrl === 'function') { try { var u = g.HshsStorage.mediaUrl(item); if (u) return u; } catch (e) {} }
    var u = item.image_url || item.image || item.thumbnail_url || item.thumbnailUrl || item.video_url || item.videoUrl || '';
    if (/^(https?:\/\/|\/assets\/)/i.test(u)) return u;
    var key = item.media_key || item.mediaKey;
    if (key && g.HshsStorage && g.HshsStorage.publicUrl) return g.HshsStorage.publicUrl(key);
    return '';
  }
  function title(ev) { return String(ev.title || ev.name || 'School event'); }
  function cover(ev) { return ev.cover_url || ev.coverUrl || ev.cover_image || ev.image_url || ev.image || ''; }
  function wireImages(scope) {
    scope.querySelectorAll('img').forEach(function(img){ if(img.dataset.eventsErrorWired) return; img.dataset.eventsErrorWired='1'; img.addEventListener('error',function(){img.hidden=true;}); });
  }
  function card(ev) {
    var d = dateValue(ev), image = cover(ev);
    return '<a class="events-card" href="/events/?id=' + encodeURIComponent(ev.id) + '">' +
      '<div class="events-card-cover">' + (image ? '<img loading="lazy" src="' + esc(image) + '" alt="">' : '') +
      '<span class="events-date-chip">' + (d ? '<b>' + esc(d.toLocaleDateString(undefined,{month:'short'})) + '</b><strong>' + d.getDate() + '</strong>' : '<b>HSHS</b><strong>•</strong>') + '</span></div>' +
      '<div class="events-card-body"><span class="events-card-meta">' + esc(dateLabel(d)) + (ev.location ? ' · ' + esc(ev.location) : '') + '</span><h2>' + esc(title(ev)) + '</h2>' +
      '<p>' + esc(ev.description || ev.details || 'Explore the event and its school memories.') + '</p><span class="events-card-link">Open event story <i class="fas fa-arrow-right"></i></span></div></a>';
  }
  function renderList() {
    var list = root.querySelector('#eventsList');
    var detail = root.querySelector('#eventDetail');
    if (eventId) { list.hidden = true; detail.hidden = false; if (loadingEvents) { detail.innerHTML = '<div class="events-state" role="status">Loading event details…</div>'; return; } renderDetail(); return; }
    list.hidden = false; detail.hidden = true;
    if (loadingEvents) {
      list.setAttribute('aria-busy', 'true');
      var evSk = '<article class="skel-ev-card" aria-hidden="true"><div class="skel-ev-cover"><span class="sk skel-ev-date-chip"></span></div><div class="skel-ev-body"><span class="sk sk-line" style="width:46%;height:9px"></span><span class="sk sk-line" style="width:78%;height:15px"></span><span class="sk sk-line" style="width:92%;height:10px"></span><span class="sk sk-line" style="width:62%;height:10px"></span></div></article>';
      list.innerHTML = evSk + evSk + evSk;
      return;
    }
    list.removeAttribute('aria-busy');
    var now = new Date(); now.setHours(0,0,0,0);
    var shown = events.filter(function (ev) {
      var d = dateValue(ev); if (!d) return filter === 'all';
      d.setHours(0,0,0,0);
      return filter === 'all' || (filter === 'upcoming' ? d >= now : d < now);
    }).sort(function(a,b){var da=dateValue(a),db=dateValue(b);return filter==='past'?(db||0)-(da||0):(da||0)-(db||0);});
    if (!shown.length) {
      list.innerHTML = '<div class="events-state"><i class="fas fa-calendar-xmark"></i><strong>No ' + (filter==='past'?'past':filter==='upcoming'?'upcoming':'') + ' events found</strong><p>When events are added, they will appear here.</p></div>';
      return;
    }
    list.innerHTML = shown.map(card).join('');
    wireImages(list);
  }
  function renderDetail() {
    var ev = events.find(function(x){return String(x.id)===eventId;});
    var box = root.querySelector('#eventDetail');
    if (!ev) { box.innerHTML = '<div class="events-state"><strong>Event not found</strong><a href="/events/">Back to events</a></div>';return; }
    var img = cover(ev), d = dateValue(ev);
    box.innerHTML = '<a class="events-back-link" href="/events/"><i class="fas fa-arrow-left"></i> All events</a>' +
      '<article class="events-detail-hero">' + (img ? '<img src="'+esc(img)+'" alt="">' : '') + '<div class="events-detail-shade"></div>' +
      '<div class="events-detail-title"><span class="events-eyebrow">HSHS EVENT</span><h1>'+esc(title(ev))+'</h1><p><i class="fas fa-calendar"></i> '+esc(dateLabel(d))+(ev.location?' &nbsp;·&nbsp; <i class="fas fa-location-dot"></i> '+esc(ev.location):'')+'</p></div></article>' +
      (ev.description || ev.details ? '<section class="events-description"><h2>About this event</h2><p>'+esc(ev.description||ev.details)+'</p></section>' : '') +
      '<section class="events-media-section"><div class="events-section-title"><div><span class="events-eyebrow">THE EVENT ALBUM</span><h2>Moments from the event</h2></div></div><div id="eventMedia" class="events-media-grid"><div class="events-state"><i class="fas fa-images"></i><strong>Loading event photos…</strong></div></div></section>';
    wireImages(box);
    loadMedia(ev.id);
  }
  async function loadMedia(id) {
    var target = root.querySelector('#eventMedia');
    if (!g.supabase || !target) { if(target)target.innerHTML = '<div class="events-state"><strong>Event media is not available right now.</strong><button type="button" data-events-media-retry>Retry</button></div>'; return; }
    target.setAttribute('aria-busy','true');
    target.innerHTML=g.HshsPaint&&g.HshsPaint.markup?g.HshsPaint.markup.feed(3):'<div class="events-state" role="status">Loading event media…</div>';
    var tables = ['photos','videos','posts'], failures=0;
    var results = await Promise.all(tables.map(async function(table){
      try { var q=g.supabase.from(table).select('*').eq('event_id',id).limit(80); if(table==='posts')q=q.eq('status','published'); var r=await q; if(r.error)throw r.error; return (r.data||[]).map(function(row){row.__table=table;row.__video=table==='videos'||/video/i.test(row.type||'');return row;}); } catch(e){failures++;return [];}
    }));
    target.removeAttribute('aria-busy');
    if(failures===tables.length){target.innerHTML='<div class="events-state"><strong>Event media could not load</strong><p>Check your connection and retry.</p><button type="button" data-events-media-retry>Retry</button></div>';return;}
    var items=results.flat().filter(function(x){return !!mediaUrl(x);});
    // Deduplicate: batch uploads can write both a post and a photo row for the same media.
    var seen = Object.create(null);
    items = items.filter(function(item){
      var key = item.media_key || item.mediaKey || item.image_url || item.image || item.thumbnail_url || item.id || mediaUrl(item);
      if (!key || seen[key]) return false;
      seen[key] = true;
      return true;
    });
    items.sort(function(a,b){return new Date(b.created_at||b.createdAt||0)-new Date(a.created_at||a.createdAt||0);});
    if(!items.length){target.innerHTML='<div class="events-state"><i class="fas fa-camera"></i><strong>No media linked to this event yet</strong><p>Photos and videos uploaded with this event association will appear here.</p></div>';return;}
    target.innerHTML=items.map(function(item){var url=mediaUrl(item),isVideo=item.__video;return '<a class="events-media-item '+(isVideo?'is-video':'')+'" href="'+esc(url)+'" target="_blank" rel="noopener"><img loading="lazy" src="'+esc(item.thumbnail_url||item.image_url||item.image||url)+'" alt="'+esc(item.title||item.description||'Event memory')+'"><span class="events-media-overlay">'+(isVideo?'<i class="fas fa-play"></i>':'<i class="fas fa-expand"></i>')+'</span><span class="events-media-caption">'+esc(item.title||item.description||item.caption||'')+'</span></a>';}).join('');
    wireImages(target);
  }
  async function loadEvents() {
    if(loadingEvents)return;
    var list=root.querySelector('#eventsList');
    var detail=root.querySelector('#eventDetail');
    loadingEvents=true;
    if(eventId&&detail){detail.hidden=false;detail.innerHTML='<div class="events-state" role="status">Loading event details…</div>';}
    else if(list){list.hidden=false;list.setAttribute('aria-busy','true');list.innerHTML=g.HshsPaint&&g.HshsPaint.markup?g.HshsPaint.markup.feed(3):'<div class="events-state" role="status">Loading events…</div>';}
    if(!g.supabase){
      loadingEvents=false;
      var unavailable=eventId?detail:list;
      if(unavailable)unavailable.innerHTML='<div class="events-state"><strong>Events are unavailable</strong><p>Database connection is not ready.</p><button type="button" data-events-retry>Retry</button></div>';
      return;
    }
    try {
      var r=await g.supabase.from('events').select('*').order('date',{ascending:true});
      if(r.error)throw r.error;
      events=r.data||[];
      loadingEvents=false;
      renderList();
    } catch(e) {
      loadingEvents=false;
      console.warn('[HSHS] Event list unavailable',e);
      var target=eventId?detail:list;
      if(target){target.removeAttribute('aria-busy');target.innerHTML='<div class="events-state"><i class="fas fa-cloud-exclamation"></i><strong>Could not load events</strong><p>Check your connection and retry.</p><button type="button" data-events-retry>Retry</button></div>';}
    }
  }
  function mount() {
    if (!(g.HshsPaths && HshsPaths.key()==='events') && !(g.HshsRoute&&g.HshsRoute.is('events'))) return;
    if(!g.HshsRender)return;
    root=document.getElementById('hshs-page'); if(!root)return;
    var tpl=g.HshsTemplates&&g.HshsTemplates.events;if(!tpl)return;
    if(!root.dataset.hshsEventsReady){
      g.HshsRender.mountHTML?g.HshsRender.mountHTML(root,tpl):root.innerHTML=tpl;
      root.dataset.hshsEventsReady='1';
      root.addEventListener('click',function(e){
        var filterBtn=e.target.closest('[data-events-filter]');
        if(filterBtn){filter=filterBtn.getAttribute('data-events-filter');root.querySelectorAll('[data-events-filter]').forEach(function(b){b.classList.toggle('is-active',b===filterBtn);});renderList();return;}
        if(e.target.closest('[data-events-retry]'))loadEvents();
        if(e.target.closest('[data-events-media-retry]'))loadMedia(eventId);
      });
    }
    eventId=new URLSearchParams(location.search).get('id')||'';
    if(!events.length)loadEvents();
    else { loadingEvents=false; renderList(); }
    if(g.HshsRoute)g.HshsRoute.reveal();
  }
  function onRoute(e){if(e&&e.detail&&e.detail.page==='events')mount();}
  document.addEventListener('hshs:page',onRoute);
  function boot(){var go=function(){if(!g.HshsRender)return;mount();};if(g.HshsApp&&g.HshsApp.whenReady)g.HshsApp.whenReady(go);else document.addEventListener('hshs:foundation-ready',go,{once:true});}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
})(typeof window!=='undefined'?window:this);
