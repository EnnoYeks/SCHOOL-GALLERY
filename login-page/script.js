/*
  script.js — Interactive behavior for the login page.
  Handles password visibility toggle, client-side validation with shake
  animation and ARIA error states, simulated sign-in loading state,
  success state reset, and secondary action feedback.
*/

(function () {
  "use strict";

  const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  const FAKE_LOGIN_DELAY_MS = 1400;

  const loginView = document.getElementById("login-view");
  const successView = document.getElementById("success-view");
  const successMessage = document.getElementById("success-message");
  const statusBanner = document.getElementById("form-status");

  const form = document.getElementById("login-form");
  const emailField = document.getElementById("email-field");
  const emailInput = document.getElementById("email");
  const emailError = document.getElementById("email-error");

  const passwordField = document.getElementById("password-field");
  const passwordInput = document.getElementById("password");
  const passwordError = document.getElementById("password-error");
  const togglePasswordBtn = document.getElementById("toggle-password");
  const iconEye = togglePasswordBtn.querySelector(".icon-eye");
  const iconEyeOff = togglePasswordBtn.querySelector(".icon-eye-off");

  const rememberCheckbox = document.getElementById("remember");
  const submitBtn = document.getElementById("submit-btn");
  const submitBtnText = submitBtn.querySelector(".btn-text");
  const googleBtn = document.getElementById("google-btn");
  const forgotLink = document.getElementById("forgot-link");
  const signupLink = document.getElementById("signup-link");
  const resetBtn = document.getElementById("reset-btn");

  /** Show a brief inline status message inside the card. */
  function showStatus(message) {
    statusBanner.textContent = message;
    statusBanner.hidden = false;
  }

  /** Hide the inline status banner. */
  function clearStatus() {
    statusBanner.textContent = "";
    statusBanner.hidden = true;
  }

  /** Display a field validation error with a subtle shake animation. */
  function setFieldError(fieldEl, inputEl, errorEl, message) {
    fieldEl.classList.add("is-invalid");
    inputEl.setAttribute("aria-invalid", "true");
    errorEl.textContent = message;

    // Restart shake animation cleanly if the field is already shaking.
    fieldEl.classList.remove("is-shaking");
    void fieldEl.offsetWidth;
    fieldEl.classList.add("is-shaking");
  }

  /** Clear a field's validation error state. */
  function clearFieldError(fieldEl, inputEl, errorEl) {
    fieldEl.classList.remove("is-invalid", "is-shaking");
    inputEl.removeAttribute("aria-invalid");
    errorEl.textContent = "";
  }

  /** Validate email and password fields and return the first invalid input. */
  function validateForm() {
    let firstInvalid = null;
    const email = emailInput.value.trim();
    const password = passwordInput.value;

    clearFieldError(emailField, emailInput, emailError);
    clearFieldError(passwordField, passwordInput, passwordError);

    if (!email) {
      setFieldError(emailField, emailInput, emailError, "Please enter your email address.");
      firstInvalid = emailInput;
    } else if (!EMAIL_REGEX.test(email)) {
      setFieldError(emailField, emailInput, emailError, "Please enter a valid email address.");
      firstInvalid = emailInput;
    }

    if (!password.trim()) {
      setFieldError(passwordField, passwordInput, passwordError, "Please enter your password.");
      if (!firstInvalid) firstInvalid = passwordInput;
    }

    return firstInvalid;
  }

  /** Toggle the submit button between default and loading states. */
  function setLoading(isLoading) {
    submitBtn.disabled = isLoading;
    googleBtn.disabled = isLoading;
    submitBtn.classList.toggle("is-loading", isLoading);
    submitBtn.setAttribute("aria-busy", String(isLoading));
    submitBtnText.textContent = isLoading ? "Signing in..." : "Sign in";
  }

  /** Transition to the post-login success view. */
  function showSuccess(email, remembered) {
    const note = remembered
      ? `Signed in as ${email}. We'll keep you signed in on this device.`
      : `Signed in as ${email}.`;
    successMessage.textContent = note;
    loginView.hidden = true;
    successView.hidden = false;
    resetBtn.focus();
  }

  // Toggle password visibility
  togglePasswordBtn.addEventListener("click", () => {
    const isCurrentlyPassword = passwordInput.type === "password";
    passwordInput.type = isCurrentlyPassword ? "text" : "password";
    togglePasswordBtn.setAttribute("aria-pressed", String(isCurrentlyPassword));
    togglePasswordBtn.setAttribute("aria-label", isCurrentlyPassword ? "Hide password" : "Show password");
    iconEye.hidden = isCurrentlyPassword;
    iconEyeOff.hidden = !isCurrentlyPassword;
    passwordInput.focus({ preventScroll: true });
  });

  // Clear errors as soon as the user corrects input
  emailInput.addEventListener("input", () => {
    if (emailField.classList.contains("is-invalid")) {
      clearFieldError(emailField, emailInput, emailError);
    }
    clearStatus();
  });

  passwordInput.addEventListener("input", () => {
    if (passwordField.classList.contains("is-invalid")) {
      clearFieldError(passwordField, passwordInput, passwordError);
    }
    clearStatus();
  });

  // Handle form submission with validation + simulated async login
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    clearStatus();

    const firstInvalid = validateForm();
    if (firstInvalid) {
      firstInvalid.focus();
      return;
    }

    const email = emailInput.value.trim();
    const remembered = rememberCheckbox.checked;

    setLoading(true);
    window.setTimeout(() => {
      setLoading(false);
      showSuccess(email, remembered);
    }, FAKE_LOGIN_DELAY_MS);
  });

  // Secondary action handlers (inline feedback without alert popups)
  googleBtn.addEventListener("click", () => {
    showStatus("Google sign-in is ready to connect to your OAuth provider.");
  });

  forgotLink.addEventListener("click", (event) => {
    event.preventDefault();
    const email = emailInput.value.trim();
    if (email && EMAIL_REGEX.test(email)) {
      showStatus(`Password reset link sent to ${email} (demo preview).`);
    } else {
      showStatus("Enter your email address above to receive a password reset link.");
      emailInput.focus();
    }
  });

  signupLink.addEventListener("click", (event) => {
    event.preventDefault();
    showStatus("Account creation would open here in your app flow.");
  });

  // Reset back to the sign-in form from the success state
  resetBtn.addEventListener("click", () => {
    form.reset();
    clearStatus();
    clearFieldError(emailField, emailInput, emailError);
    clearFieldError(passwordField, passwordInput, passwordError);

    // Ensure password field resets to masked state
    passwordInput.type = "password";
    togglePasswordBtn.setAttribute("aria-pressed", "false");
    togglePasswordBtn.setAttribute("aria-label", "Show password");
    iconEye.hidden = false;
    iconEyeOff.hidden = true;

    successView.hidden = true;
    loginView.hidden = false;
    emailInput.focus();
  });
})();
