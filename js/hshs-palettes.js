/**
 * Session palette roll. One colour per sign-in. Buttons stay Amethyst via CSS.
 * Guests stay on Royal Sapphire so the page is not random every visit.
 */
(function () {
  if (window.__hshsPalettes) return;
  window.__hshsPalettes = true;

  var KEY = 'hshs.palette.v1';
  var GUEST = 'royal-sapphire';
  var TABLE = [
    { id: 'amethyst', w: 20 },
    { id: 'royal-sapphire', w: 11 },
    { id: 'arctic-ice', w: 10 },
    { id: 'teal-ocean', w: 10 },
    { id: 'midnight-emerald', w: 9 },
    { id: 'sunset-coral', w: 9 },
    { id: 'dusty-rose', w: 9 },
    { id: 'champagne-gold', w: 8 },
    { id: 'burnt-copper', w: 8 },
    { id: 'cyber-lime', w: 6 }
  ];

  function hash(text) {
    var h = 2166136261;
    var s = String(text || '');
    for (var i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0) % 100;
  }

  function pick(seed) {
    var n = hash(seed);
    var acc = 0;
    for (var i = 0; i < TABLE.length; i++) {
      acc += TABLE[i].w;
      if (n < acc) return TABLE[i].id;
    }
    return TABLE[0].id;
  }

  function read() {
    try { return JSON.parse(sessionStorage.getItem(KEY) || 'null'); } catch (e) { return null; }
  }

  function write(row) {
    try { sessionStorage.setItem(KEY, JSON.stringify(row)); } catch (e) {}
  }

  function apply(id) {
    var safe = TABLE.some(function (row) { return row.id === id; }) ? id : GUEST;
    document.documentElement.setAttribute('data-palette', safe);
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      var probe = getComputedStyle(document.documentElement).getPropertyValue('--p-bg').trim();
      if (probe) meta.setAttribute('content', probe);
    }
    return safe;
  }

  function signInAt(user) {
    try {
      var meta = user && user.metadata;
      return (meta && (meta.lastSignInTime || meta.creationTime)) || '';
    } catch (e) { return ''; }
  }

  function currentUser() {
    try {
      if (window.hshsAuthUser && !window.hshsAuthUser.isAnonymous) return window.hshsAuthUser;
    } catch (e) {}
    try {
      if (window.auth && window.auth.currentUser && !window.auth.currentUser.isAnonymous) return window.auth.currentUser;
    } catch (e) {}
    return null;
  }

  function sync(force) {
    var user = currentUser();
    var stored = read();
    if (!user) {
      apply(stored && stored.id ? stored.id : GUEST);
      return;
    }
    var uid = user.uid || '';
    var at = signInAt(user);
    if (!at) at = (stored && stored.uid === uid && stored.signInAt) || String(Date.now());
    if (!force && stored && stored.uid === uid && stored.signInAt === at && stored.id) {
      apply(stored.id);
      return;
    }
    var id = pick(uid + '|' + at);
    write({ id: id, uid: uid, signInAt: at });
    apply(id);
  }

  apply((read() && read().id) || GUEST);
  sync(false);
  document.addEventListener('hshs:auth', function () { sync(false); });
  document.addEventListener('hshs:profile', function () { sync(false); });
  window.HshsPalettes = { apply: apply, sync: sync, pick: pick };
})();
