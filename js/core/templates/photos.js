(function(g){'use strict';g.HshsTemplates=g.HshsTemplates||{};g.HshsTemplates['photos']=`
<main class="photos-page">
  <section class="photos-hero">
    <div>
      <h1>Photos from <span>school life</span></h1>
    </div>
  </section>
  <div class="photos-search">
    <i class="fas fa-magnifying-glass" aria-hidden="true"></i>
    <input type="search" class="search-input-field" id="photoSearchInput" placeholder="Search photos by title or house..." aria-label="Search photos" autocomplete="off" enterkeyhint="search">
    <button type="button" class="photos-search-clear" id="photoSearchClear" hidden aria-label="Clear search"><i class="fas fa-xmark" aria-hidden="true"></i></button>
  </div>
  <div class="filter-bar" id="filterBar">
    <button class="filter-btn active" data-filter="all" type="button">All Photos</button>
    <button class="filter-btn" data-filter="popular" type="button">Most Popular</button>
    <button class="filter-btn" data-filter="recent" type="button">Most Recent</button>
    <button class="filter-btn" data-filter="sports" type="button">Sports</button>
    <button class="filter-btn" data-filter="houses" type="button">Houses</button>
    <button class="filter-btn" data-filter="campus" type="button">Campus</button>
  </div>
  <div class="masonry-grid" id="masonryGrid" aria-live="polite">
    <div class="loading-skeleton"></div><div class="loading-skeleton"></div><div class="loading-skeleton"></div>
    <div class="loading-skeleton"></div><div class="loading-skeleton"></div><div class="loading-skeleton"></div>
  </div>
  <div class="photo-modal" id="photoModal">
    <div class="modal-content">
      <button class="modal-close" id="modalClose" type="button" aria-label="Close"><i class="fas fa-times"></i></button>
      <img src="" alt="" class="modal-image" id="modalImage">
      <div class="modal-info">
        <button type="button" class="photo-report-action" id="photoReportBtn" data-hshs-report="1" hidden>Report</button>
        <div class="modal-title" id="modalTitle"></div>
        <div class="modal-description" id="modalDescription"></div>
      </div>
    </div>
  </div>
</main>`;})(typeof window!=='undefined'?window:this);
