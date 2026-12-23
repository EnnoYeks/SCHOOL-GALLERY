(function () {
  if (window.__hshsAuthModule) return;
  window.__hshsAuthModule = true;

  var REMEMBER_KEY = 'hshs.remember.email';

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $all(sel, root) { return Array.from((root || document).querySelectorAll(sel)); }

  function msg(el, text, ok) {
    if (!el) return;
    el.textContent = text || '';
    el.className = 'hshs-auth-msg' + (text ? (ok ? ' is-ok' : ' is-error') : '');
  }

  function friendlyError(err) {
    var code = (err && err.code) || '';
    var raw = (err && err.message) || '';
    if (code === 'permission-denied' || /insufficient permissions/i.test(raw)) {
      return 'Could not save your profile. Try a different username, or sign in again after rules are updated.';
    }
    var map = {
      'auth/invalid-email': 'Enter a valid email address.',
      'auth/user-disabled': 'This account has been disabled.',
      'auth/user-not-found': 'No account found. Check your details or sign up.',
      'auth/wrong-password': 'Incorrect password. Try again or reset it.',
      'auth/invalid-credential': 'Incorrect login details. Check and try again.',
      'auth/email-already-in-use': 'That email is already registered. Log in instead.',
      'auth/weak-password': 'Password must be at least 6 characters.',
      'auth/too-many-requests': 'Too many attempts. Wait a moment and try again.',
      'auth/network-request-failed': 'Network error. Check your connection.',
      'auth/popup-closed-by-user': 'Google sign-in was closed.',
      'auth/operation-not-allowed': 'This sign-in method is not enabled yet in Firebase.'
    };
    return map[code] || raw || 'Something went wrong. Please try again.';
  }

  async function ensureApi() {
    for (var i = 0; i < 50; i++) {
      if (window.HshsAuthApi) return window.HshsAuthApi;
      await new Promise(function (r) { setTimeout(r, 60); });
    }
    throw new Error('Authentication is unavailable. Refresh and try again.');
  }

  function redirectAfterAuth() {
    var next = new URLSearchParams(location.search).get('next') || '';
    var safe = next && next.charAt(0) === '/' && next.charAt(1) !== '/' && !/^\/\\/.test(next) ? next : '/';
    location.assign(safe);
  }

  function showPanel(name) {
    var login = $('#authLoginForm');
    var signup = $('#authSignupForm');
    var reset = $('#authResetForm');
    var social = $('#authSocialBlock');
    var switchRow = $('#authSwitchRow');
    var switchPrompt = $('#authSwitchPrompt');
    var switchBtn = $('#authSwitchBtn');
    var title = $('#authHeadingTitle');
    var sub = $('#authHeadingSub');

    if (login) login.hidden = name !== 'login';
    if (signup) signup.hidden = name !== 'signup';
    if (reset) reset.hidden = name !== 'reset';
    if (social) social.hidden = name === 'reset';
    if (switchRow) switchRow.hidden = name === 'reset';

    if (title && sub) {
      if (name === 'signup') {
        title.textContent = 'Create Account';
        sub.textContent = 'Join Hawthorne Scribner High School on HSHS World';
      } else if (name === 'reset') {
        title.textContent = 'Reset Password';
        sub.textContent = 'We will email you a link to pick a new password';
      } else {
        title.textContent = 'Welcome Back';
        sub.textContent = 'Enter your credentials to access your account';
      }
    }

    if (switchPrompt && switchBtn) {
      if (name === 'signup') {
        switchPrompt.textContent = 'Already have an account?';
        switchBtn.textContent = 'Log in';
        switchBtn.setAttribute('data-auth-mode', 'login');
      } else {
        switchPrompt.textContent = "Don't have an account?";
        switchBtn.textContent = 'Sign up';
        switchBtn.setAttribute('data-auth-mode', 'signup');
      }
    }

    msg($('#authMsg'), '');
  }

  async function resolveEmail(identifier) {
    var id = String(identifier || '').trim();
    if (!id) throw new Error('Enter your email or username.');
    if (id.indexOf('@') !== -1) return id.toLowerCase();
    var api = await ensureApi();
    var found = await api.lookupUserField('username', id.toLowerCase());
    if (!found || !found.email) throw new Error('No account with that username.');
    return String(found.email).toLowerCase();
  }

  async function afterAuth(user, extra) {
    var api = await ensureApi();
    var profile = await api.loadOrCreateProfile(user, extra || {});
    if (profile) api.persistProfileLocal(profile);
    return profile;
  }

  function saveRemember(identifier) {
    var box = $('#rememberMe');
    try {
      if (box && box.checked && identifier) localStorage.setItem(REMEMBER_KEY, String(identifier).trim());
      else localStorage.removeItem(REMEMBER_KEY);
    } catch (e) {}
  }

  function loadRemember() {
    var input = $('#loginId');
    var box = $('#rememberMe');
    try {
      var saved = localStorage.getItem(REMEMBER_KEY) || '';
      if (saved && input) {
        input.value = saved;
        if (box) box.checked = true;
      }
    } catch (e) {}
  }

  async function checkUsernameLive() {
    var input = $('#suUsername');
    var hint = $('#usernameHint');
    var spin = $('#usernameSpinner');
    if (!input) return true;
    var username = String(input.value || '').trim().toLowerCase();
    if (!hint) {
      hint = document.createElement('small');
      hint.id = 'usernameHint';
      hint.className = 'hshs-auth-hint';
      input.closest('.auth-field').appendChild(hint);
    }
    if (!username) {
      hint.textContent = '';
      if (spin) spin.hidden = true;
      return false;
    }
    if (!/^[a-z0-9._]{3,24}$/.test(username)) {
      hint.textContent = 'Use 3–24 letters, numbers, . or _.';
      hint.style.color = '#ffb4c0';
      if (spin) spin.hidden = true;
      return false;
    }
    hint.textContent = '';
    if (spin) spin.hidden = false;
    try {
      var api = await ensureApi();
      var taken = await api.isUsernameTaken(username);
      if (taken) {
        hint.textContent = 'That username is taken. Choose another.';
        hint.style.color = '#ffb4c0';
        return false;
      }
      hint.textContent = '@' + username + ' is available.';
      hint.style.color = '#b7f5dc';
      return true;
    } catch (e) {
      hint.textContent = '';
      return true;
    } finally {
      if (spin) spin.hidden = true;
    }
  }

  function setBusy(btn, busy) {
    if (!btn) return;
    btn.disabled = !!busy;
    btn.classList.toggle('is-loading', !!busy);
    if (busy) btn.setAttribute('aria-busy', 'true');
    else btn.removeAttribute('aria-busy');
  }

  async function handleLogin(e) {
    e.preventDefault();
    var form = e.target;
    var box = $('#authMsg');
    var submit = form.querySelector('[type="submit"]');
    var identifier = ($('#loginId') || {}).value || '';
    var password = ($('#loginPassword') || {}).value || '';
    if (!String(identifier).trim()) return msg(box, 'Enter your email address.');
    if (!password || password.length < 6) return msg(box, 'Password must be at least 6 characters.');
    setBusy(submit, true);
    msg(box, '');
    try {
      var email = await resolveEmail(identifier);
      var api = await ensureApi();
      var cred = await api.signInWithEmail(email, password);
      saveRemember(identifier);
      await afterAuth(cred.user);
      redirectAfterAuth();
    } catch (err) {
      msg(box, friendlyError(err));
      setBusy(submit, false);
    }
  }

  async function handleSignup(e) {
    e.preventDefault();
    var box = $('#authMsg');
    var submit = e.target.querySelector('[type="submit"]');
    var fullName = (($('#suFullName') || {}).value || '').trim();
    var username = (($('#suUsername') || {}).value || '').trim().toLowerCase();
    var email = (($('#suEmail') || {}).value || '').trim().toLowerCase();
    var password = ($('#suPassword') || {}).value || '';
    var confirm = ($('#suPassword2') || {}).value || '';
    if (fullName.length < 3) return msg(box, 'Enter your full name.');
    if (!/^[a-z0-9._]{3,24}$/.test(username)) return msg(box, 'Username: 3–24 letters, numbers, . or _.');
    if (!email || email.indexOf('@') === -1) return msg(box, 'Enter a valid email.');
    if (password.length < 6) return msg(box, 'Password must be at least 6 characters.');
    if (password !== confirm) return msg(box, 'Passwords do not match.');
    setBusy(submit, true);
    msg(box, '');
    window.__hshsSigningUp = true;
    try {
      var api = await ensureApi();
      if (await api.isUsernameTaken(username)) {
        throw new Error('That username is taken. Choose another.');
      }
      var cred = await api.signUpWithEmail(email, password);
      await api.saveProfile(cred.user, { fullName: fullName, username: username, email: email });
      redirectAfterAuth();
    } catch (err) {
      msg(box, friendlyError(err));
      setBusy(submit, false);
    } finally {
      window.__hshsSigningUp = false;
    }
  }

  async function handleReset(e) {
    e.preventDefault();
    var box = $('#authMsg');
    var submit = e.target.querySelector('[type="submit"]');
    var email = (($('#resetEmail') || {}).value || '').trim().toLowerCase();
    if (!email || email.indexOf('@') === -1) return msg(box, 'Enter the email on your account.');
    setBusy(submit, true);
    msg(box, '');
    try {
      var api = await ensureApi();
      await api.sendPasswordReset(email);
      msg(box, 'If that email has an account, a reset link is on the way.', true);
    } catch (err) {
      msg(box, friendlyError(err));
    } finally {
      setBusy(submit, false);
    }
  }

  async function handleGoogle() {
    var box = $('#authMsg');
    var btn = $('#googleSignIn');
    setBusy(btn, true);
    msg(box, '');
    try {
      var api = await ensureApi();
      var cred = await api.signInWithGoogle();
      await afterAuth(cred.user);
      redirectAfterAuth();
    } catch (err) {
      msg(box, friendlyError(err));
      setBusy(btn, false);
    }
  }

  function mount() {
    if (!$('#hshsAuthRoot')) return;
    document.body.classList.add('hshs-auth-body');
    var switchBtn = $('#authSwitchBtn');
    if (switchBtn) {
      switchBtn.addEventListener('click', function () {
        showPanel(switchBtn.getAttribute('data-auth-mode') || 'signup');
      });
    }
    var loginForm = $('#authLoginForm');
    if (loginForm) loginForm.addEventListener('submit', handleLogin);
    var signupForm = $('#authSignupForm');
    if (signupForm) signupForm.addEventListener('submit', handleSignup);
    var resetForm = $('#authResetForm');
    if (resetForm) resetForm.addEventListener('submit', handleReset);
    var google = $('#googleSignIn');
    if (google) google.addEventListener('click', handleGoogle);
    var openReset = $('#openReset');
    if (openReset) openReset.addEventListener('click', function (e) { e.preventDefault(); showPanel('reset'); });
    var back = $('#backToLogin');
    if (back) back.addEventListener('click', function (e) { e.preventDefault(); showPanel('login'); });
    var userInput = $('#suUsername');
    if (userInput) {
      var t;
      userInput.addEventListener('blur', checkUsernameLive);
      userInput.addEventListener('input', function () {
        clearTimeout(t);
        t = setTimeout(checkUsernameLive, 400);
      });
    }
    $all('[data-toggle-password]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var input = document.getElementById(btn.getAttribute('data-toggle-password'));
        if (!input) return;
        var show = input.type === 'password';
        input.type = show ? 'text' : 'password';
        btn.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
        btn.innerHTML = show ? '<i class="far fa-eye-slash" aria-hidden="true"></i>' : '<i class="far fa-eye" aria-hidden="true"></i>';
      });
    });
    loadRemember();
    showPanel('login');
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount, { once: true });
  else mount();
})();
