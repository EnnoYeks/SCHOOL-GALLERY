(function () {
    if (window.__hshsUpload) return;
    window.__hshsUpload = true;

    var DESTINATIONS = [
        { id: 'gallery', label: 'Gallery', hint: 'For You · campus feed', icon: 'fa-images', page: 'gallery.html', kinds: ['photo', 'video'] },
        { id: 'photos', label: 'Photos', hint: 'Still moments', icon: 'fa-camera', page: 'photos.html', kinds: ['photo'] },
        { id: 'buzz', label: 'Buzz', hint: 'Long school videos', icon: 'fa-play', page: 'videos.html', kinds: ['video'] },
        { id: 'vibe', label: 'Vibe', hint: 'Short clips · vertical', icon: 'fa-bolt', page: 'buzz.html', kinds: ['video'] },
        { id: 'spotlight', label: 'Spotlight', hint: 'Featured wall', icon: 'fa-trophy', page: 'spotlight.html', kinds: ['photo', 'video'] },
        { id: 'memories', label: 'Memories', hint: 'Keep this day', icon: 'fa-heart', page: 'memories.html', kinds: ['photo', 'video'] },
        { id: 'trending', label: 'Trending', hint: 'Rising on campus', icon: 'fa-fire', page: 'trending.html', kinds: ['photo', 'video'] }
    ];

    console.error('[HSHS] studio.js was truncated during remote update. Restore from artifacts/hshs-studio-final.js or git history before afe240de.');
    window.__hshsOpenUpload = function () { alert('Studio temporarily unavailable — restore js/hshs-studio.js from the latest local build (artifacts/hshs-studio-final.js).'); };
    window.__hshsCloseUpload = function () {};
})();
