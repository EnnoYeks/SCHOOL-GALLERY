(function (g) {
  'use strict';
  if (g.HshsSkeleton) return;

  // Content-only skeletons mapped 1:1 to real page templates in /js/core/templates/*.js.
  // The shell owns global navigation; these placeholders overlay #hshs-page without
  // shifting real page content downward or triggering vertical scrolling.
  var PAGES = [
    'home','gallery','photos','videos','buzz','chat','profile','polls',
    'memories','events','settings','saved','more','search','notifications',
    'spotlight','trending','about','contact','admin'
  ];
  var LABELS = {
    home:'Home',gallery:'Gallery',photos:'Photos',videos:'Studio',buzz:'Buzz',
    chat:'Chat',profile:'Profile',polls:'Polls',memories:'Memories',events:'Events',
    settings:'Settings',saved:'Saved',more:'More',search:'Search',
    notifications:'Notifications',spotlight:'Spotlight',trending:'Trending',
    about:'About',contact:'Contact',admin:'Admin'
  };
  var ALIASES = { clips:'buzz', shorts:'buzz', vibe:'buzz', studio:'videos' };

  function shape(cls, style) {
    return '<span class="sk ' + (cls || '') + '" aria-hidden="true"' +
      (style ? ' style="' + style + '"' : '') + '></span>';
  }
  function line(width, height) {
    return shape('sk-line', 'width:' + (width || 72) + '%;height:' + (height || 12) + 'px');
  }
  function lines(n) {
    var out = '';
    for (var i = 0; i < n; i++) out += line([68, 86, 54, 78][i % 4], i === 0 ? 14 : 10);
    return '<span class="skel-lines" aria-hidden="true">' + out + '</span>';
  }
  function chips(n, widths) {
    var ws = widths || [72, 88, 66, 92, 78, 84];
    var out = '';
    for (var i = 0; i < n; i++) out += shape('sk-chip', 'flex:0 0 ' + ws[i % ws.length] + 'px');
    return '<div class="skel-chip-row" aria-hidden="true">' + out + '</div>';
  }
  function heading(title, back, rightShape) {
    return '<header class="skel-page-head">' +
      (back ? shape('sk-circle', 'width:38px;height:38px;flex-basis:38px') : '') +
      '<span class="sk skel-title" aria-hidden="true" style="width:' +
      Math.max(96, Math.min(210, String(title || '').length * 11)) + 'px"></span>' +
      (rightShape || '') + '</header>';
  }
  function section(title, content, withLink) {
    return '<section class="skel-section"><div class="skel-section-head">' +
      '<span class="sk skel-section-title" aria-hidden="true" style="width:' +
      Math.max(110, Math.min(200, String(title || '').length * 9)) + 'px"></span>' +
      (withLink === false ? '' : '<span class="sk skel-section-link" aria-hidden="true"></span>') + '</div>' +
      (content || '') + '</section>';
  }
  function feedCard() {
    return '<article class="gallery-skel" aria-hidden="true">' +
      '<div class="gallery-skel-author"><i></i><b></b></div>' +
      '<div class="gallery-skel-media"></div>' +
      '<div class="gallery-skel-copy"><b></b><em></em></div>' +
      '<div class="gallery-skel-acts"><i></i><i></i><i></i><i></i></div></article>';
  }
  function mediaCard(ratio) {
    return '<article class="hshs-sk-card" aria-hidden="true">' +
      '<div class="hshs-sk-media" style="aspect-ratio:' + (ratio || '4/5') + '"></div>' +
      '<div class="hshs-sk-copy"><span class="hshs-sk-line sm"></span>' +
      '<span class="hshs-sk-line"></span></div><div class="hshs-sk-acts"><i></i><i></i><i></i></div></article>';
  }
  function row() {
    return '<div class="hshs-sk-row" aria-hidden="true"><i class="hshs-sk-ava"></i>' +
      '<span class="hshs-sk-copy"><b></b><em></em></span></div>';
  }
  function eventRowCard() {
    return '<div class="skel-home-event-card" aria-hidden="true">' +
      shape('skel-home-event-cover') +
      '<div class="skel-home-event-row">' + shape('skel-event-date') +
      '<span class="skel-event-copy">' + line(32, 9) + line(68, 13) + line(54, 9) + '</span></div></div>';
  }
  function eventGridCard() {
    return '<article class="skel-ev-card" aria-hidden="true">' +
      '<div class="skel-ev-cover">' + shape('skel-ev-date-chip') + '</div>' +
      '<div class="skel-ev-body">' + line(46, 9) + line(78, 15) + line(92, 10) + line(64, 10) +
      shape('sk-line', 'width:118px;height:11px;margin-top:4px') + '</div></article>';
  }
  function pollCard() {
    return '<article class="hshs-sk-poll" aria-hidden="true">' +
      '<span class="hshs-sk-line sm"></span><span class="hshs-sk-line"></span>' +
      '<span class="hshs-sk-bar"></span><span class="hshs-sk-bar"></span>' +
      '<span class="hshs-sk-bar short"></span></article>';
  }
  function videoFeature() {
    return '<article class="vibe-skel-feat" aria-hidden="true"><div class="frame vibe-shine"><span class="play"></span></div>' +
      '<div class="line vibe-shine"></div><div class="line short vibe-shine"></div></article>';
  }
  function videoRow() {
    return '<article class="vibe-skel-row" aria-hidden="true"><div class="frame vibe-shine"><span class="play"></span></div>' +
      '<div class="lines"><div class="line vibe-shine"></div><div class="line short vibe-shine"></div></div></article>';
  }
  function menuGroup(count) {
    return '<div class="skel-menu-kicker">' + line(26, 9) + '</div>' +
      '<div class="skel-menu-list">' +
      Array(count).fill(0).map(function () {
        return '<div class="skel-menu-row">' + shape('sk-circle', 'width:36px;height:36px;flex-basis:36px') + lines(2) + '</div>';
      }).join('') + '</div>';
  }
  function repeat(n, fn) {
    var out = '';
    for (var i = 0; i < n; i++) out += fn(i);
    return out;
  }

  function body(page) {
    if (page === 'home') {
      return '<main class="skel-content skel-home">' +
        '<section class="skel-home-hero">' + line(26, 12) + line(58, 36) + line(72, 13) + line(54, 10) +
        '<div class="skel-hero-actions">' + shape('sk-chip', 'width:138px;height:44px') + shape('sk-chip', 'width:128px;height:44px') + '</div></section>' +
        section('Featured Today', '<div class="skel-home-featured">' +
          shape('skel-home-feature') + shape('skel-home-feature') + shape('skel-home-feature') + '</div>') +
        section('HSHS at a glance', '<div class="skel-home-stats">' +
          repeat(4, function () { return '<div class="skel-home-stat-card">' + shape('sk-circle', 'width:40px;height:40px;flex-basis:40px') + lines(2) + '</div>'; }) +
        '</div>', false) +
        section('Trending Today', '<div class="skel-home-split">' +
          shape('skel-home-trend') + shape('skel-home-trend') + '</div>') +
        section('Upcoming Events', '<div class="skel-home-events">' + eventRowCard() + eventRowCard() + '</div>', false) +
        '<div class="skel-home-footer">' + repeat(3, function () { return '<div class="skel-footer-col">' + line(52, 13) + line(84, 9) + line(68, 9) + '</div>'; }) + '</div></main>';
    }
    if (page === 'gallery') {
      return '<main class="skel-content skel-gallery">' +
        heading('Gallery', false, shape('sk-chip', 'width:84px;height:38px;margin-left:auto')) +
        '<div class="skel-toolbar">' +
          '<div class="skel-search-box skel-pill"></div>' +
          chips(3, [58, 92, 92]) +
          line(22, 9) +
          chips(7, [54, 96, 78, 72, 76, 68, 74]) +
        '</div>' +
        '<div class="skel-feed">' + feedCard() + feedCard() + feedCard() + '</div></main>';
    }
    if (page === 'photos') {
      return '<main class="skel-content skel-photos">' +
        '<section class="skel-photos-hero">' + line(52, 26) + line(36, 12) + '</section>' +
        '<div class="skel-search-box skel-pill"></div>' +
        chips(6, [54, 88, 76, 72, 80, 68]) +
        '<div class="skel-photo-masonry">' + mediaCard('3/4') + mediaCard('4/5') +
        mediaCard('1/1') + mediaCard('4/5') + mediaCard('3/4') + mediaCard('1/1') + '</div></main>';
    }
    if (page === 'videos') {
      return '<main class="skel-content skel-videos">' +
        '<section class="skel-video-hero">' + line(34, 11) + line(64, 26) + line(74, 11) + shape('sk-chip', 'width:128px;height:40px') + '</section>' +
        chips(5, [64, 84, 78, 86, 72]) +
        section('Featured', '<div class="skel-video-featured">' + videoFeature() + videoFeature() + '</div>') +
        section('Video Library', '<div class="skel-video-list">' + videoRow() + videoRow() + videoRow() + '</div>') + '</main>';
    }
    if (page === 'buzz') {
      return '<main class="skel-content skel-buzz">' +
        '<div class="skel-buzz-top">' + chips(3, [76, 72, 76]) + '</div>' +
        '<div class="skel-buzz-media"></div>' +
        '<div class="skel-buzz-caption">' + line(42, 13) + line(78, 10) + line(56, 9) + '</div>' +
        '<div class="skel-buzz-rail">' + repeat(4, function () { return shape('sk-circle', 'width:44px;height:44px'); }) + '</div></main>';
    }
    if (page === 'chat') {
      return '<main class="skel-content skel-chat"><div class="skel-chat-shell">' +
        '<aside class="skel-chat-sidebar">' +
          '<div class="skel-chat-brand">' + shape('sk-circle', 'width:38px;height:38px;flex-basis:38px') + lines(2) + shape('sk-circle', 'width:34px;height:34px;flex-basis:34px') + '</div>' +
          '<div class="skel-search-box skel-pill"></div>' +
          chips(4, [56, 74, 68, 76]) +
          '<div class="skel-chat-rows">' + repeat(6, row) + '</div>' +
        '</aside>' +
        '<section class="skel-chat-thread">' +
          '<div class="skel-chat-thread-head">' + shape('sk-circle', 'width:40px;height:40px;flex-basis:40px') + lines(2) + '</div>' +
          '<div class="skel-chat-bubbles">' + shape('skel-chat-bubble') + shape('skel-chat-bubble short') + shape('skel-chat-bubble') + shape('skel-chat-bubble short') + '</div>' +
          '<div class="skel-chat-composer">' + shape('skel-search-box skel-pill') + '</div>' +
        '</section></div></main>';
    }
    if (page === 'profile') {
      return '<main class="skel-content skel-profile">' +
        '<div class="skel-profile-cover"></div>' +
        '<div class="skel-profile-identity">' + shape('sk-circle skel-profile-avatar') + lines(3) + '</div>' +
        '<div class="skel-profile-actions">' + shape('sk-chip', 'width:112px;height:36px') + shape('sk-chip', 'width:96px;height:36px') + '</div>' +
        '<div class="skel-profile-stats">' + repeat(4, function () { return shape('skel-profile-stat'); }) + '</div>' +
        chips(5, [70, 74, 72, 68, 76]) +
        '<div class="skel-profile-grid">' + repeat(9, function () { return shape('sk-img'); }) + '</div></main>';
    }
    if (page === 'polls') {
      return '<main class="skel-content skel-polls">' +
        '<section class="skel-polls-hero">' + line(42, 10) + line(68, 30) + line(84, 12) + line(62, 10) + chips(2, [130, 124]) + '</section>' +
        chips(3, [94, 84, 96]) +
        section('Live right now', '<div class="skel-poll-grid">' + pollCard() + pollCard() + '</div>', shape('sk-chip', 'width:124px;height:38px')) +
        section('Poll snapshot', shape('skel-poll-snapshot'), shape('sk-chip', 'width:92px;height:28px')) +
        section('Past polls', '<div class="skel-poll-grid">' + pollCard() + pollCard() + '</div>', false) +
        '<div class="skel-polls-cta">' + lines(2) + shape('sk-chip', 'width:144px;height:42px') + '</div></main>';
    }
    if (page === 'memories') {
      return '<main class="skel-content skel-memories">' +
        '<section class="skel-memories-hero">' + line(40, 10) + line(68, 28) + line(76, 12) + line(58, 10) + '</section>' +
        chips(6, [84, 86, 78, 76, 74, 88]) +
        section('On This Day', '<div class="skel-memory-grid">' + repeat(4, function () { return shape('hshs-sk-mem'); }) + '</div>') +
        section('Memory Reel', '<div class="skel-memory-reel">' + repeat(4, function () { return shape('hshs-sk-mem'); }) + '</div>') +
        section('HSHS Timeline', '<div class="skel-timeline">' + repeat(4, row) + '</div>') +
        section('By Year', '<div class="skel-year-grid">' + repeat(4, function () { return shape('skel-year'); }) + '</div>') +
        '<div class="skel-memories-duo">' + shape('skel-about-block') + shape('skel-about-block') + '</div>' +
        shape('skel-about-block') + '</main>';
    }
    if (page === 'events') {
      return '<main class="skel-content skel-events">' +
        heading('School Events', true) +
        line(62, 10) +
        chips(3, [94, 104, 58]) +
        '<div class="skel-events-grid">' + eventGridCard() + eventGridCard() + eventGridCard() + eventGridCard() + '</div></main>';
    }
    if (page === 'settings') {
      return '<main class="skel-content skel-settings">' +
        heading('Settings', true) +
        '<section class="skel-settings-hero">' + shape('sk-circle', 'width:68px;height:68px;flex-basis:68px') + '<span>' + line(44, 16) + line(68, 10) + line(34, 9) + '</span></section>' +
        '<div class="skel-settings-layout">' +
          '<nav class="skel-settings-tabs">' + repeat(4, function () { return shape('sk-chip skel-settings-tab'); }) + '</nav>' +
          '<section class="skel-settings-form">' + line(36, 16) +
            repeat(4, function () { return '<div class="skel-field">' + line(30, 9) + shape('skel-input') + '</div>'; }) +
            shape('sk-chip', 'width:136px;height:42px') +
          '</section></div></main>';
    }
    if (page === 'saved') {
      return '<main class="skel-content skel-saved">' +
        heading('Saved', true) +
        chips(2, [82, 104]) +
        '<div class="skel-saved-feed">' + mediaCard() + mediaCard() + mediaCard() + '</div></main>';
    }
    if (page === 'more') {
      return '<main class="skel-content skel-more">' +
        heading('More', false, shape('sk-chip', 'width:94px;height:38px;margin-left:auto')) +
        '<section class="skel-more-profile">' +
          shape('sk-circle', 'width:60px;height:60px;flex-basis:60px') + lines(3) +
          '<div class="skel-more-actions">' + shape('sk-chip', 'width:76px;height:30px') + shape('sk-chip', 'width:90px;height:34px') + '</div>' +
        '</section>' +
        menuGroup(6) +
        menuGroup(4) +
        menuGroup(2) + '</main>';
    }
    if (page === 'search') {
      return '<main class="skel-content skel-search">' +
        heading('Search', true) +
        '<div class="skel-search-box skel-pill"></div>' +
        chips(4, [58, 76, 74, 72]) +
        chips(4, [96, 84, 110, 78]) +
        '<div class="skel-search-results">' + repeat(4, row) + '</div>' +
        '<div class="skel-search-shortcuts">' + repeat(4, function () { return shape('skel-year'); }) + '</div></main>';
    }
    if (page === 'notifications') {
      return '<main class="skel-content skel-notifications">' +
        heading('Notifications', true) +
        chips(4, [58, 76, 84, 80]) +
        '<div class="skel-notif-list">' + repeat(6, row) + '</div></main>';
    }
    if (page === 'spotlight') {
      return '<main class="skel-content skel-spotlight">' +
        heading('Spotlight', true) +
        '<section class="skel-spot-hero">' + line(36, 10) + line(68, 28) + line(78, 11) + shape('sk-chip', 'width:136px;height:40px') + '</section>' +
        '<div class="skel-spot-stats">' + repeat(3, function () { return shape('skel-spot-stat'); }) + '</div>' +
        section('In the spotlight', '<div class="skel-spot-feature-split">' + shape('skel-spot-feature-media') + '<div class="skel-spot-feature-copy">' + shape('sk-chip', 'width:96px;height:26px') + line(68, 22) + line(48, 13) + lines(3) + shape('sk-chip', 'width:124px;height:40px') + '</div></div>', false) +
        section('Explore the halls', chips(5, [62, 86, 80, 92, 74]) + '<div class="skel-spot-grid">' + repeat(6, function () { return shape('skel-spot-card'); }) + '</div>', false) +
        '<div class="skel-spot-lower">' + shape('skel-spot-panel') + shape('skel-spot-panel') + '</div>' +
        '<section class="skel-admin-panel">' + line(44, 18) + line(66, 10) + '<div class="skel-spot-form-grid">' + repeat(4, function () { return shape('skel-input'); }) + '</div>' + shape('sk-chip', 'width:140px;height:42px') + '</section></main>';
    }
    if (page === 'trending') {
      return '<main class="skel-content skel-trending">' +
        '<header class="skel-trending-head"><div class="skel-lines">' + line(26, 10) + line(48, 28) + line(62, 11) + '</div>' + shape('sk-chip', 'width:124px;height:40px') + '</header>' +
        chips(5, [60, 82, 84, 80, 68]) +
        '<div class="skel-trending-top">' + shape('skel-spot-feature') + '<div class="skel-trending-side">' + shape('skel-spot-card') + shape('skel-spot-card') + '</div></div>' +
        section('Trending Now', '<div class="skel-trending-grid">' + mediaCard() + mediaCard() + mediaCard() + mediaCard() + '</div>') +
        section('Hot Topics', chips(5, [86, 94, 78, 102, 82]), false) +
        '<div class="skel-insights-grid">' + repeat(4, function () { return shape('skel-spot-panel'); }) + '</div></main>';
    }
    if (page === 'about') {
      return '<main class="skel-content skel-about">' +
        '<section class="skel-about-hero">' + line(46, 10) + line(58, 28) + line(82, 12) + '</section>' +
        '<div class="skel-about-story">' + shape('sk-circle', 'width:64px;height:64px;flex-basis:64px') + lines(3) + '</div>' +
        '<div class="skel-about-story reverse">' + shape('sk-circle', 'width:64px;height:64px;flex-basis:64px') + lines(3) + '</div>' +
        section('Built around school life', '<div class="skel-about-grid">' + repeat(6, function () { return shape('skel-about-feature'); }) + '</div>', false) +
        '<div class="skel-home-stats">' + repeat(4, function () { return shape('skel-home-stat'); }) + '</div>' +
        shape('skel-about-block') + '</main>';
    }
    if (page === 'contact') {
      return '<main class="skel-content skel-contact">' +
        '<section class="skel-contact-hero">' + line(46, 26) + line(72, 12) + '</section>' +
        '<div class="skel-contact-grid"><section class="skel-contact-info">' + line(48, 16) +
        repeat(3, function () { return '<div class="skel-contact-row">' + shape('sk-circle', 'width:38px;height:38px;flex-basis:38px') + lines(2) + '</div>'; }) +
        '</section><section class="skel-contact-form">' + line(48, 16) +
        repeat(5, function () { return shape('skel-input'); }) + shape('sk-chip', 'width:136px;height:42px') + '</section></div>' +
        shape('skel-about-block') + '</main>';
    }
    if (page === 'admin') {
      return '<main class="skel-content skel-admin">' +
        '<header class="skel-admin-head"><div class="skel-lines">' + line(26, 10) + line(52, 26) + line(68, 11) + '</div><div class="skel-hero-actions">' + shape('sk-chip', 'width:110px;height:40px') + shape('sk-chip', 'width:96px;height:40px') + '</div></header>' +
        chips(8, [92, 108, 96, 86, 88, 94, 84, 90]) +
        '<div class="skel-admin-stats">' + repeat(5, function () { return shape('skel-admin-stat'); }) + '</div>' +
        '<section class="skel-admin-panel">' + line(28, 14) + '<div class="skel-admin-quick">' + repeat(6, function () { return shape('skel-year'); }) + '</div></section>' +
        '<div class="skel-admin-panels">' +
          '<section class="skel-admin-panel">' + line(42, 16) + repeat(4, row) + '</section>' +
          '<section class="skel-admin-panel">' + line(44, 16) + eventRowCard() + eventRowCard() + '</section>' +
        '</div></main>';
    }
    return '<main class="skel-content skel-generic">' + heading(LABELS[page] || 'Loading', true) +
      '<div class="skel-generic-list">' + repeat(5, row) + '</div></main>';
  }

  function normalize(page) {
    page = String(page || '').toLowerCase().replace(/\.html$/, '');
    return ALIASES[page] || page || 'home';
  }
  function get(page) {
    page = normalize(page);
    var label = LABELS[page] || 'page';
    return '<div class="hshs-load-skel skel-page skel-page-' + page +
      '" data-skel-page="' + page + '" role="status" aria-label="Loading ' + label +
      '"><div class="skel-page-inner">' + body(page) + '</div></div>';
  }
  function insert(root, page) {
    if (!root) return false;
    page = normalize(page);
    var old = root.querySelector('.hshs-load-skel');
    if (old) old.remove();
    root.classList.add('hshs-skeleton-active');
    root.setAttribute('aria-busy', 'true');
    root.insertAdjacentHTML('afterbegin', get(page));
    return true;
  }
  function clear(root) {
    if (!root) return;
    var old = root.querySelector('.hshs-load-skel');
    if (old) old.remove();
    root.classList.remove('hshs-skeleton-active');
    root.removeAttribute('aria-busy');
  }
  g.HshsSkeleton = { pages: PAGES, get: get, insert: insert, clear: clear };
})(typeof window !== 'undefined' ? window : this);
