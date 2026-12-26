(function (g) {
  if (g.HshsLocalSocial) return;

  function database() { return g.db || null; }
  function people() { return g.HshsPeople || null; }
  function signedIn() { return !!(g.hshsAuthUser && !g.hshsAuthUser.isAnonymous); }

  g.HshsLocalSocial = {
    profile: function () { return signedIn() ? (g.hshsProfile || g.hshsAuthUser) : null; },
    saveProfile: function (patch) {
      if (!signedIn() || !g.HshsAuthApi || !g.HshsAuthApi.saveProfile) {
        return Promise.resolve({ ok: false, error: 'Sign in to update your profile.' });
      }
      return g.HshsAuthApi.saveProfile(g.hshsAuthUser, patch || {});
    },
    posts: function (uid) {
      var db = database();
      return db && db.mediaByAuthor ? db.mediaByAuthor(uid || (g.hshsAuthUser && g.hshsAuthUser.uid)) : Promise.resolve([]);
    },
    search: function (query) {
      var api = people();
      if (api && api.search) return api.search(query);
      var db = database();
      return db && db.searchUsers ? db.searchUsers(query, 24) : Promise.resolve([]);
    },
    follow: function (id) {
      var api = people();
      return api && api.toggleFollow ? api.toggleFollow(id) : Promise.resolve({ ok: false, error: 'Follow service is unavailable.' });
    },
    requestFriend: function () {
      return Promise.resolve({ ok: false, error: 'Friend requests are not available.' });
    },
    requests: function () { return Promise.resolve([]); },
    like: function (id, type) {
      var db = database();
      return db && db.toggleLike ? db.toggleLike(id, type || 'post') : Promise.resolve({ ok: false, error: 'Like service is unavailable.' });
    },
    save: function (id) {
      var db = database();
      return db && db.toggleSave ? db.toggleSave(id) : Promise.resolve({ ok: false, error: 'Save service is unavailable.' });
    },
    comment: function () {
      return Promise.resolve({ ok: false, error: 'Use the published-content comments panel.' });
    },
    activity: function () {
      var db = database();
      return db && db.listLikes ? db.listLikes() : Promise.resolve([]);
    }
  };
})(typeof window !== 'undefined' ? window : this);
