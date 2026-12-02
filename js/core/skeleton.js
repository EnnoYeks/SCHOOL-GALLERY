(function (g) {
  'use strict';
  if (g.HshsSkeleton) return;

  // These are SPA routes. Auth, Admin and Edit Profile are hard-navigation
  // pages and keep their own page-level loading/validation UI.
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
    for (var i = 0; i < n; i++) out += line([72,88,58,78][i % 4], i === 0 ? 14 : 10);
    return '<span class="skel-lines" aria-hidden="true">' + out + '</span>';
  }
  function chips(n) {
    var out = '';
    for (var i = 0; i < n; i++) out += shape('sk-chip', 'flex:0 0 ' + [76,88,68,94][i % 4] + 'px');
    return '<div class="skel-chip-row" aria-hidden="true">' + out + '</div>';
  }
  function heading(title, back) {
    return '<header class="skel-page-head">' +
      (back ? shape('sk-circle', 'width:34px;height:34px;flex-basis:34px') : '') +
      '<span class="sk skel-title" aria-hidden="true" style="width:' +
      Math.max(92, Math.min(210, String(title || '').length * 10)) + 'px"></span></header>';
  }
  function section(title, content) {
    return '<section class="skel-section"><div class="skel-section-head">' +
      '<span class="sk skel-section-title" aria-hidden="true"></span>' +
      '<span class="sk skel-section-link" aria-hidden="true"></span></div>' +
      (content || '') + '</section>';
  }
  function feedCard() {
    return '<article class="gallery-skel">' +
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
  function eventCard() {
    return '<div class="skel-event-row">' + shape('skel-event-date') +
      '<span class="skel-event-copy">' + line(48,12) + line(76,9) + '</span></div>';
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

  function body(page) {
    if (page === 'home') {
      return '<main class="skel-content skel-home">' +
        '<section class="skel-home-hero">' + line(42,10) + line(68,28) + line(82,12) + line(62,10) +
        '<div class="skel-hero-actions">' + shape('sk-chip','width:116px;height:42px') + shape('sk-chip','width:108px;height:42px') + '</div></section>' +
        section('Featured Today','<div class="skel-home-featured">' +
          shape('skel-home-feature') + shape('skel-home-feature') + shape('skel-home-feature') + '</div>') +
        section('HSHS at a glance','<div class="skel-home-stats">' +
          Array(4).fill(0).map(function(){return shape('skel-home-stat')}).join('') + '</div>') +
        section('Trending Today','<div class="skel-home-split">' +
          shape('skel-home-split') + shape('skel-home-split') + '</div>') +
        section('Upcoming Events','<div class="skel-home-events">' + eventCard() + eventCard() + '</div>') +
        '<div class="skel-home-cta">' + line(48,18) + line(72,10) + shape('sk-chip','width:140px;height:42px') + '</div></main>';
    }
    if (page === 'gallery') {
      return '<main class="skel-content skel-gallery">' + heading('Gallery', false) +
        '<div class="skel-chip-row">' + chips(4) + '</div><div class="skel-feed">' +
        feedCard() + feedCard() + feedCard() + '</div></main>';
    }
    if (page === 'photos') {
      return '<main class="skel-content skel-photos"><section class="skel-photos-hero">' +
        line(64,24) + line(42,14) + '</section><div class="skel-search-box"></div>' + chips(6) +
        '<div class="skel-photo-masonry">' + mediaCard('3/4') + mediaCard('4/5') +
        mediaCard('1/1') + mediaCard('4/5') + mediaCard('3/4') + mediaCard('1/1') + '</div></main>';
    }
    if (page === 'videos') {
      return '<main class="skel-content skel-videos"><section class="skel-video-hero">' +
        line(46,12) + line(66,24) + shape('sk-chip','width:126px;height:40px') + '</section>' +
        chips(6) + section('Featured','<div class="skel-video-featured">' + videoFeature() + videoFeature() + '</div>') +
        section('Latest Videos','<div class="skel-video-list">' + videoRow() + videoRow() + videoRow() + '</div>') + '</main>';
    }
    if (page === 'buzz') {
      return '<main class="skel-content skel-buzz"><div class="skel-buzz-media"></div>' +
        '<div class="skel-buzz-caption">' + line(48,13) + line(78,10) + line(58,9) + '</div>' +
        '<div class="skel-buzz-rail">' + shape('sk-circle') + shape('sk-circle') + shape('sk-circle') + '</div></main>';
    }
    if (page === 'chat') {
      return '<main class="skel-content skel-chat"><div class="skel-chat-shell">' +
        '<aside class="skel-chat-sidebar"><div class="skel-chat-brand">' + shape('sk-circle','width:38px;height:38px;flex-basis:38px') + lines(2) + '</div>' +
        '<div class="skel-search-box"></div>' + chips(3) + '<div class="skel-chat-rows">' +
        Array(7).fill(0).map(row).join('') + '</div></aside>' +
        '<section class="skel-chat-thread"><div class="skel-chat-thread-head">' + shape('sk-circle') + lines(2) + '</div>' +
        '<div class="skel-chat-bubbles">' + shape('skel-chat-bubble') + shape('skel-chat-bubble short') +
        shape('skel-chat-bubble') + '</div></section></div></main>';
    }
    if (page === 'profile') {
      return '<main class="skel-content skel-profile"><div class="skel-profile-cover"></div>' +
        '<div class="skel-profile-identity">' + shape('sk-circle skel-profile-avatar') + lines(3) + '</div>' +
        '<div class="skel-profile-stats">' + Array(4).fill(0).map(function(){return shape('skel-profile-stat')}).join('') + '</div>' +
        chips(6) + '<div class="skel-profile-grid">' + Array(9).fill(0).map(function(){return shape('sk-img')}).join('') + '</div></main>';
    }
    if (page === 'polls') {
      return '<main class="skel-content skel-polls"><section class="skel-polls-hero">' +
        line(48,10) + line(72,30) + line(88,12) + line(68,10) + chips(2) + '</section>' +
        chips(3) + section('Live right now','<div class="skel-poll-grid">' + pollCard() + pollCard() + '</div>') +
        section('Poll snapshot','<div class="skel-poll-snapshot">' + shape('skel-poll-snapshot') + '</div>') +
        section('Past polls','<div class="skel-poll-grid">' + pollCard() + pollCard() + '</div>') + '</main>';
    }
    if (page === 'memories') {
      return '<main class="skel-content skel-memories"><section class="skel-memories-hero">' +
        line(48,10) + line(70,28) + line(78,12) + line(62,10) + '</section>' + chips(6) +
        section('On This Day','<div class="skel-memory-grid">' + Array(4).fill(0).map(function(){return shape('hshs-sk-mem')}).join('') + '</div>') +
        section('Memory Reel','<div class="skel-memory-reel">' + Array(4).fill(0).map(function(){return shape('hshs-sk-mem')}).join('') + '</div>') +
        section('HSHS Timeline','<div class="skel-timeline">' + Array(4).fill(0).map(row).join('') + '</div>') +
        section('By Year','<div class="skel-year-grid">' + Array(6).fill(0).map(function(){return shape('skel-year')}).join('') + '</div>') +
        '</main>';
    }
    if (page === 'events') {
      return '<main class="skel-content skel-events">' + heading('School Events', true) +
        line(68,10) + chips(3) + '<div class="skel-events-list">' +
        eventCard() + eventCard() + eventCard() + eventCard() + '</div></main>';
    }
    if (page === 'settings') {
      return '<main class="skel-content skel-settings"><section class="skel-settings-hero">' +
        shape('sk-circle','width:68px;height:68px;flex-basis:68px') + '<span>' + line(48,16) + line(72,10) + line(38,9) + '</span></section>' +
        chips(4) + '<section class="skel-settings-form">' + line(36,16) +
        Array(5).fill(0).map(function(){return '<div class="skel-field">' + line(34,9) + shape('skel-input') + '</div>'}).join('') +
        shape('sk-chip','width:132px;height:42px') + '</section></main>';
    }
    if (page === 'saved') {
      return '<main class="skel-content skel-saved">' + heading('Saved', true) + chips(2) +
        '<div class="skel-saved-feed">' + mediaCard() + mediaCard() + mediaCard() + '</div></main>';
    }
    if (page === 'more') {
      return '<main class="skel-content skel-more">' + heading('More', false) +
        '<section class="skel-more-profile">' + shape('sk-circle','width:60px;height:60px;flex-basis:60px') + lines(3) +
        shape('sk-chip','width:82px;height:32px') + '</section>' +
        line(36,10) + '<div class="skel-menu-list">' + Array(8).fill(0).map(function(){return '<div class="skel-menu-row">' + shape('sk-circle','width:34px;height:34px;flex-basis:34px') + lines(2) + '</div>'}).join('') + '</div></main>';
    }
    if (page === 'search') {
      return '<main class="skel-content skel-search">' + heading('Search', true) +
        '<div class="skel-search-box"></div>' + chips(4) + '<div class="skel-search-results">' +
        Array(6).fill(0).map(row).join('') + '</div></main>';
    }
    if (page === 'notifications') {
      return '<main class="skel-content skel-notifications">' + heading('Notifications', true) + chips(4) +
        '<div class="skel-notif-list">' + Array(7).fill(0).map(row).join('') + '</div></main>';
    }
    if (page === 'spotlight') {
      return '<main class="skel-content skel-spotlight">' + heading('Spotlight', true) +
        '<section class="skel-spot-hero">' + line(40,10) + line(76,24) + line(80,10) + shape('sk-chip','width:130px;height:40px') + '</section>' +
        '<div class="skel-spot-stats">' + Array(3).fill(0).map(function(){return shape('skel-spot-stat')}).join('') + '</div>' +
        section('In the spotlight',shape('skel-spot-feature')) +
        section('Explore the halls','<div class="skel-spot-grid">' + Array(6).fill(0).map(function(){return shape('skel-spot-card')}).join('') + '</div>') +
        '<div class="skel-spot-lower">' + shape('skel-spot-panel') + shape('skel-spot-panel') + '</div></main>';
    }
    if (page === 'trending') {
      return '<main class="skel-content skel-trending">' + heading('Trending', false) + chips(5) +
        '<div class="skel-trending-top">' + shape('skel-spot-feature') + '<div>' + shape('skel-spot-card') + shape('skel-spot-card') + '</div></div>' +
        section('Trending Now','<div class="skel-trending-grid">' + mediaCard() + mediaCard() + mediaCard() + mediaCard() + '</div>') +
        section('Hot Topics',chips(4)) + '</main>';
    }
    if (page === 'about') {
      return '<main class="skel-content skel-about"><section class="skel-about-hero">' + line(64,10) + line(56,26) + line(86,12) + '</section>' +
        shape('skel-about-block') + shape('skel-about-block') +
        section('Built around school life','<div class="skel-about-grid">' + Array(6).fill(0).map(function(){return shape('skel-about-feature')}).join('') + '</div>') +
        shape('skel-about-block') + '</main>';
    }
    if (page === 'contact') {
      return '<main class="skel-content skel-contact"><section class="skel-contact-hero">' + line(48,24) + line(76,12) + '</section>' +
        '<div class="skel-contact-grid"><section class="skel-contact-info">' + line(52,16) + Array(3).fill(0).map(function(){return '<div class="skel-contact-row">' + shape('sk-circle','width:38px;height:38px;flex-basis:38px') + lines(2) + '</div>'}).join('') +
        '</section><section class="skel-contact-form">' + line(52,16) + Array(5).fill(0).map(function(){return shape('skel-input')}).join('') + shape('sk-chip','width:130px;height:42px') + '</section></div>' +
        shape('skel-about-block') + '</main>';
    }
    if (page === 'admin') {
      return '<main class="skel-content skel-admin"><header class="skel-admin-head">' + lines(3) + shape('sk-chip','width:100px;height:40px') + '</header>' +
        '<div class="skel-admin-stats">' + Array(4).fill(0).map(function(){return shape('skel-admin-stat')}).join('') + '</div>' +
        '<div class="skel-admin-panels"><section class="skel-admin-panel">' + line(50,16) + lines(4) + '</section>' +
        '<section class="skel-admin-panel">' + line(50,16) + Array(4).fill(0).map(function(){return shape('skel-input')}).join('') + '</section></div></main>';
    }
    return '<main class="skel-content skel-generic">' + heading(LABELS[page] || 'Loading', true) +
      '<div class="skel-generic-list">' + Array(5).fill(0).map(row).join('') + '</div></main>';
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
