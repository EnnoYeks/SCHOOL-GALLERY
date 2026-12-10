
// ============================================
// SEARCH FUNCTIONALITY
// ============================================

class SearchManager {
    constructor() {
        this.debounceTimer = null;
        this.latestQuery = 0;
        this.init();
    }

    init() {
        document.addEventListener('input', (event) => {
            if (!event.target || event.target.id !== 'searchInput') return;
            this.handleSearch(event.target.value);
        });
        document.addEventListener('focusin', (event) => {
            if (!event.target || event.target.id !== 'searchInput') return;
            const results = document.getElementById('searchResults');
            if (results && event.target.value.trim()) results.classList.add('active');
        });
        document.addEventListener('click', (event) => {
            const input = document.getElementById('searchInput');
            const results = document.getElementById('searchResults');
            if (!results) return;
            if (input && (event.target === input || input.contains(event.target))) return;
            if (results.contains(event.target)) return;
            results.classList.remove('active');
        });
        document.addEventListener('keydown', (event) => {
            if (!event.target || event.target.id !== 'searchInput' || event.key !== 'Enter') return;
            event.preventDefault();
            this.navigate(event.target.value);
        });
        document.addEventListener('submit', (event) => {
            const form = event.target;
            const input = document.getElementById('searchInput');
            if (!input || (form !== input.form && !form.contains(input))) return;
            event.preventDefault();
            this.navigate(input.value);
        });
    }

    esc(value) {
        return String(value == null ? '' : value).replace(/[&<>"']/g, (char) => ({
            '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
        })[char]);
    }

    navigate(value) {
        const query = String(value || '').trim();
        if (!query) return;
        const base = window.HshsPaths && typeof HshsPaths.href === 'function'
            ? HshsPaths.href('search') : '/search/';
        window.location.href = base + '?q=' + encodeURIComponent(query);
    }

    handleSearch(query) {
        clearTimeout(this.debounceTimer);
        const value = String(query || '').trim();
        const results = document.getElementById('searchResults');
        if (!value) {
            if (results) results.classList.remove('active');
            return;
        }
        this.debounceTimer = setTimeout(() => this.performSearch(value), 250);
    }

    async performSearch(query) {
        const resultsBox = document.getElementById('searchResults');
        if (!resultsBox) return;
        const requestId = ++this.latestQuery;
        let results = [];
        try {
            if (window.db && typeof window.db.search === 'function') {
                results = await window.db.search(query, 'all');
            }
        } catch (error) {
            console.warn('[HSHS] Header search unavailable:', error);
        }
        if (requestId !== this.latestQuery || !document.getElementById('searchResults')) return;
        if (window.HshsPeople && typeof HshsPeople.search === 'function') {
            try {
                const people = await HshsPeople.search(query);
                const known = new Set((results || []).filter(r => r.kind === 'user').map(r => String(r.uid || r.id)));
                (people || []).forEach(user => {
                    const uid = String(user.uid || user.id || '');
                    if (!uid || known.has(uid)) return;
                    results.push({
                        kind: 'user', uid, id: user.id || uid,
                        title: user.name || user.fullName || user.username || 'Student',
                        username: user.username || '', category: 'account',
                        image: user.photoURL || user.photo_url || ''
                    });
                });
            } catch (error) {}
        }
        if (requestId !== this.latestQuery) return;
        if (!results || !results.length) {
            this.displayNoResults(query);
            return;
        }
        this.displayResults(results);
        resultsBox.classList.add('active');
    }

    resultHref(result) {
        if (result.kind === 'user') {
            return '/profile/?uid=' + encodeURIComponent(result.uid || result.id || '');
        }
        const kind = String(result.kind || result.category || '').toLowerCase();
        const route = kind === 'video' || kind === 'videos' ? 'videos' :
            kind === 'photo' || kind === 'photos' ? 'photos' : 'search';
        const base = window.HshsPaths && typeof HshsPaths.href === 'function'
            ? HshsPaths.href(route) : (route === 'videos' ? '/videos/' : route === 'photos' ? '/photos/' : '/search/');
        if (result.id != null && result.id !== '') return base + '?id=' + encodeURIComponent(result.id);
        return '/search/?q=' + encodeURIComponent(result.title || '');
    }

    displayResults(results) {
        const box = document.getElementById('searchResults');
        if (!box) return;
        const html = (results || []).slice(0, 8).map(result => {
            const isUser = result.kind === 'user';
            const icon = isUser ? 'fa-user' : (result.image ? 'fa-image' : result.kind === 'video' ? 'fa-video' : 'fa-file');
            const title = this.esc(result.title || '');
            const username = this.esc(result.username || 'student');
            const category = this.esc(result.category || (result.kind === 'video' ? 'video' : 'post'));
            const href = this.esc(this.resultHref(result));
            return `
                <a class="search-result-item" href="${href}" style="
                    display:block; padding: 0.75rem 1rem;
                    border-bottom: 1px solid var(--border-color);
                    cursor: pointer; text-decoration:none; color:inherit;
                ">
                    <div style="display: flex; gap: 0.75rem; align-items: center;">
                        <i class="fas ${icon}" style="color: var(--primary-color);"></i>
                        <div style="flex: 1; min-width: 0;">
                            <div style="font-weight: 600; color: var(--text-primary); white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                                ${title}
                            </div>
                            <div style="font-size: 0.8rem; color: var(--text-secondary);">
                                ${isUser ? '@' + username : category}
                            </div>
                        </div>
                    </div>
                </a>
            `;
        }).join('');
        box.innerHTML = html;
    }

    displayNoResults(query) {
        const box = document.getElementById('searchResults');
        if (!box) return;
        box.innerHTML = `
            <div style="padding: 1.5rem; text-align: center; color: var(--text-secondary);">
                <i class="fas fa-search" style="font-size: 2rem; margin-bottom: 0.5rem; display: block; opacity: 0.5;"></i>
                <p>No results found for "${this.esc(query)}"</p>
            </div>
        `;
        box.classList.add('active');
    }
}

class AdvancedSearch {
    constructor() {
        this.filters = {
            year: null,
            category: null,
            eventType: null,
            popularity: 'all',
            sortBy: 'newest'
        };
    }

    setFilter(filterName, value) {
        this.filters[filterName] = value;
    }

    async search(query) {
        let results = await db.search(query, 'all');

        if (this.filters.category && this.filters.category !== 'all') {
            results = results.filter(r => r.category === this.filters.category);
        }

        if (this.filters.popularity !== 'all') {
            results = this.filterByPopularity(results, this.filters.popularity);
        }

        results = this.sortResults(results, this.filters.sortBy);

        return results;
    }

    filterByPopularity(results, level) {
        if (level === 'high') {
            return results.filter(r => (r.likes || 0) > 100);
        } else if (level === 'medium') {
            return results.filter(r => (r.likes || 0) > 10 && (r.likes || 0) <= 100);
        } else if (level === 'low') {
            return results.filter(r => (r.likes || 0) <= 10);
        }
        return results;
    }

    sortResults(results, sortBy) {
        const sorted = [...results];

        if (sortBy === 'newest') {
            sorted.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
        } else if (sortBy === 'oldest') {
            sorted.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
        } else if (sortBy === 'mostViewed') {
            sorted.sort((a, b) => (b.views || 0) - (a.views || 0));
        } else if (sortBy === 'mostLiked') {
            sorted.sort((a, b) => (b.likes || 0) - (a.likes || 0));
        }

        return sorted;
    }

    reset() {
        this.filters = {
            year: null,
            category: null,
            eventType: null,
            popularity: 'all',
            sortBy: 'newest'
        };
    }
}

const searchManager = new SearchManager();
const advancedSearch = new AdvancedSearch();

if (typeof module !== 'undefined' && module.exports) {
    module.exports = { SearchManager, AdvancedSearch };
}
