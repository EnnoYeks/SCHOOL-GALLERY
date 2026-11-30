/* HSHS World · dimensional media icon sprite */
(function () {
  if (document.getElementById('hshs-icon-sprite')) return;
  var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.id = 'hshs-icon-sprite';
  svg.setAttribute('style', 'position:absolute;width:0;height:0;overflow:hidden');
  svg.innerHTML = `
    <defs>
      <linearGradient id="hshs-heart-gloss" x1="0" y1="0" x2="0.85" y2="1"><stop offset="0" stop-color="#ff8fb3"/><stop offset=".48" stop-color="#ff416d"/><stop offset="1" stop-color="#c9144b"/></linearGradient>
      <linearGradient id="hshs-heart-shine" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
      <linearGradient id="hshs-play-gloss" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#a9d4ff"/><stop offset=".45" stop-color="#4d91ff"/><stop offset="1" stop-color="#2454d8"/></linearGradient>
      <linearGradient id="hshs-icon-metal" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#9bbcff"/></linearGradient>
      <filter id="hshs-icon-shadow" x="-40%" y="-40%" width="180%" height="190%"><feGaussianBlur in="SourceAlpha" stdDeviation="1.1"/><feOffset dy="1.4"/><feComponentTransfer><feFuncA type="linear" slope=".42"/></feComponentTransfer><feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge></filter>
    </defs>
    <symbol id="i-play" viewBox="0 0 24 24"><path d="M8 5.2c0-.8.9-1.3 1.6-.9l10 6.1a1.8 1.8 0 010 3.1l-10 6.1c-.7.4-1.6-.1-1.6-.9z" fill="url(#hshs-icon-metal)" stroke="#fff" stroke-width=".7" stroke-linejoin="round"/></symbol>
    <symbol id="i-pause" viewBox="0 0 24 24"><rect x="5" y="4" width="5.2" height="16" rx="1.4" fill="url(#hshs-icon-metal)"/><rect x="13.8" y="4" width="5.2" height="16" rx="1.4" fill="url(#hshs-icon-metal)"/></symbol>
    <symbol id="i-heart" viewBox="0 0 24 24"><path d="M12 21s-8.2-5.1-8.2-11.1A4.8 4.8 0 0112 7.1a4.8 4.8 0 018.2 2.8C20.2 15.9 12 21 12 21z" fill="none" stroke="currentColor" stroke-width="2.35" stroke-linecap="round" stroke-linejoin="round"/></symbol>
    <symbol id="i-heart-fill" viewBox="0 0 24 24"><path d="M12 21s-8.2-5.1-8.2-11.1A4.8 4.8 0 0112 7.1a4.8 4.8 0 018.2 2.8C20.2 15.9 12 21 12 21z" fill="url(#hshs-heart-gloss)" stroke="#ffb1c7" stroke-width=".65" filter="url(#hshs-icon-shadow)"/><path d="M6.3 9.8c.1-2.1 2.8-3.4 4.6-1.8" fill="none" stroke="url(#hshs-heart-shine)" stroke-width="1.5" stroke-linecap="round"/></symbol>
    <symbol id="i-eye" viewBox="0 0 24 24"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linejoin="round"/><circle cx="12" cy="12" r="3.25" fill="none" stroke="currentColor" stroke-width="2.1"/><circle cx="13.1" cy="10.9" r=".9" fill="currentColor"/></symbol>
    <symbol id="i-message" viewBox="0 0 24 24"><path d="M20.5 13.8a3 3 0 01-3 3H8l-5 4V6.2a3 3 0 013-3h11.5a3 3 0 013 3z" fill="none" stroke="currentColor" stroke-width="2.05" stroke-linecap="round" stroke-linejoin="round"/></symbol>
    <symbol id="i-bookmark" viewBox="0 0 24 24"><path d="M6 4.8A1.8 1.8 0 017.8 3h8.4A1.8 1.8 0 0118 4.8V21l-6-3.8L6 21z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></symbol>
    <symbol id="i-more" viewBox="0 0 24 24"><circle cx="5" cy="12" r="1.8" fill="currentColor"/><circle cx="12" cy="12" r="1.8" fill="currentColor"/><circle cx="19" cy="12" r="1.8" fill="currentColor"/></symbol>
    <symbol id="i-share" viewBox="0 0 24 24"><path d="M4 12v7a2 2 0 002 2h12a2 2 0 002-2v-7M16 6l-4-4-4 4M12 2v13" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/></symbol>
    <symbol id="i-x" viewBox="0 0 24 24"><path d="M18 6L6 18M6 6l12 12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></symbol>
    <symbol id="i-chevron-left" viewBox="0 0 24 24"><path d="M15 18l-6-6 6-6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></symbol>
    <symbol id="i-chevron-right" viewBox="0 0 24 24"><path d="M9 18l6-6-6-6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></symbol>
    <symbol id="i-volume" viewBox="0 0 24 24"><path d="M11 5L6 9H2v6h4l5 4V5zM15.5 8.5a5 5 0 010 7M18 6a8 8 0 010 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></symbol>
    <symbol id="i-volume-off" viewBox="0 0 24 24"><path d="M11 5L6 9H2v6h4l5 4V5zM23 9l-6 6M17 9l6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></symbol>
    <symbol id="i-flag" viewBox="0 0 24 24"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1zM4 22v-7" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></symbol>
    <symbol id="i-maximize" viewBox="0 0 24 24"><path d="M8 3H5a2 2 0 00-2 2v3m18 0V5a2 2 0 00-2-2h-3m0 18h3a2 2 0 002-2v-3M3 16v3a2 2 0 002 2h3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></symbol>
  `;
  document.body.appendChild(svg);
})();