/*
  script.js — Controller for the 3-screen "Create Post" camera flow.
  Organized into focused functions for camera lifecycle, photo/video capture,
  file validation, preview editing, caption highlighting, and simulated upload.
*/

(function () {
  "use strict";

  const MAX_RECORD_SECONDS = 60;
  const MAX_CAPTION_LENGTH = 2200;
  const MAX_FILE_BYTES = 50 * 1024 * 1024; // 50 MB
  const RING_CIRCUMFERENCE = 251.33;

  const FILTER_CANVAS_MAP = {
    none: "none",
    warm: "sepia(0.24) saturate(1.22) brightness(1.04)",
    cool: "hue-rotate(12deg) saturate(1.08) contrast(1.04) brightness(1.02)",
    mono: "grayscale(1) contrast(1.12)",
    fade: "contrast(0.86) brightness(1.08) saturate(0.82)",
    vivid: "contrast(1.14) saturate(1.38)"
  };

  const RATIO_MAP = {
    "1-1": 1 / 1,
    "4-5": 4 / 5,
    "9-16": 9 / 16
  };

  // Application state
  const state = {
    screen: "camera",
    mode: "photo",
    facingMode: "environment",
    timerEnabled: false,
    flashOn: false,
    stream: null,
    videoTrack: null,
    recorder: null,
    recordedChunks: [],
    recordIntervalId: null,
    recordStartedAt: 0,
    countdownActive: false,
    isUploading: false,

    // Captured or picked media
    mediaType: null, // "photo" | "video"
    sourceBlob: null,
    sourceUrl: null,
    exportBlob: null,
    exportUrl: null,

    // Edit settings
    ratio: "4-5",
    filter: "none",
    overlayText: "",
    overlayPos: "center"
  };

  // DOM references
  const screens = {
    camera: document.getElementById("screen-camera"),
    preview: document.getElementById("screen-preview"),
    details: document.getElementById("screen-details")
  };

  const toastEl = document.getElementById("toast");
  const galleryInput = document.getElementById("gallery-input");

  // Camera DOM
  const cameraStage = document.getElementById("camera-stage");
  const cameraVideo = document.getElementById("camera-video");
  const focusRing = document.getElementById("focus-ring");
  const countdownOverlay = document.getElementById("countdown-overlay");
  const countdownNumber = document.getElementById("countdown-number");
  const recordingIndicator = document.getElementById("recording-indicator");
  const recordingTimer = document.getElementById("recording-timer");
  const cameraError = document.getElementById("camera-error");
  const cameraErrorTitle = document.getElementById("camera-error-title");
  const cameraErrorMessage = document.getElementById("camera-error-message");
  const btnCloseCamera = document.getElementById("btn-close-camera");
  const btnFlash = document.getElementById("btn-flash");
  const btnTimer = document.getElementById("btn-timer");
  const timerBadge = document.getElementById("timer-badge");
  const zoomControl = document.getElementById("zoom-control");
  const zoomSlider = document.getElementById("zoom-slider");
  const zoomValue = document.getElementById("zoom-value");
  const btnErrorGallery = document.getElementById("btn-error-gallery");
  const btnErrorRetry = document.getElementById("btn-error-retry");
  const modePhotoBtn = document.getElementById("mode-photo");
  const modeVideoBtn = document.getElementById("mode-video");
  const btnGallery = document.getElementById("btn-gallery");
  const galleryThumb = document.getElementById("gallery-thumb");
  const galleryIcon = document.getElementById("gallery-icon");
  const btnShutter = document.getElementById("btn-shutter");
  const shutterProgressArc = document.getElementById("shutter-progress-arc");
  const btnFlip = document.getElementById("btn-flip");

  // Preview DOM
  const btnRetake = document.getElementById("btn-retake");
  const btnNext = document.getElementById("btn-next");
  const previewFrame = document.getElementById("preview-frame");
  const previewImage = document.getElementById("preview-image");
  const previewVideo = document.getElementById("preview-video");
  const previewTextOverlay = document.getElementById("preview-text-overlay");
  const overlayTextInput = document.getElementById("overlay-text-input");

  // Details DOM
  const btnBackPreview = document.getElementById("btn-back-preview");
  const postForm = document.getElementById("post-form");
  const summaryThumbWrap = document.getElementById("summary-thumb-wrap");
  const summaryImage = document.getElementById("summary-image");
  const summaryVideo = document.getElementById("summary-video");
  const summaryTextOverlay = document.getElementById("summary-text-overlay");
  const captionInput = document.getElementById("caption-input");
  const captionBackdrop = document.getElementById("caption-backdrop");
  const captionCounter = document.getElementById("caption-counter");
  const detailsError = document.getElementById("details-error");
  const locationInput = document.getElementById("location-input");
  const audienceSelect = document.getElementById("audience-select");
  const allowCommentsInput = document.getElementById("allow-comments");
  const uploadProgressWrap = document.getElementById("upload-progress-wrap");
  const uploadStatusLabel = document.getElementById("upload-status-label");
  const uploadPercent = document.getElementById("upload-percent");
  const uploadProgressBar = document.getElementById("upload-progressbar");
  const uploadProgressFill = document.getElementById("upload-progress-fill");
  const btnShare = document.getElementById("btn-share");

  // Success overlay DOM
  const successOverlay = document.getElementById("success-overlay");
  const btnCreateAnother = document.getElementById("btn-create-another");

  let toastTimerId = null;

  /** Display a short transient feedback toast. */
  function showToast(message) {
    toastEl.textContent = message;
    toastEl.hidden = false;
    window.clearTimeout(toastTimerId);
    toastTimerId = window.setTimeout(() => {
      toastEl.hidden = true;
    }, 2800);
  }

  /** Trigger subtle haptic feedback where supported by the browser. */
  function vibrate(ms) {
    if (typeof navigator.vibrate === "function") {
      try {
        navigator.vibrate(ms);
      } catch {
        // Ignore blocked vibration calls
      }
    }
  }

  /** Safely revoke an object URL if present. */
  function revokeUrl(key) {
    if (state[key]) {
      URL.revokeObjectURL(state[key]);
      state[key] = null;
    }
  }

  /** Switch active screen and stop the camera whenever leaving Screen 1. */
  function goToScreen(target) {
    state.screen = target;
    Object.entries(screens).forEach(([name, el]) => {
      const active = name === target;
      el.classList.toggle("is-active", active);
      el.setAttribute("aria-hidden", String(!active));
    });

    if (target !== "camera") {
      stopCamera();
      previewVideo.pause();
    } else {
      startCamera();
    }
  }

  /** Show a friendly camera error state with gallery fallback. */
  function showCameraError(title, message) {
    cameraErrorTitle.textContent = title;
    cameraErrorMessage.textContent = message;
    cameraError.hidden = false;
    btnFlash.hidden = true;
    zoomControl.hidden = true;
  }

  /** Start the live camera stream with facingMode and optional capabilities detection. */
  async function startCamera() {
    stopCamera();
    cameraError.hidden = true;

    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== "function") {
      showCameraError(
        "Camera not supported",
        "Your browser requires HTTPS or localhost for live camera access. Choose a photo or video from your gallery."
      );
      return;
    }

    const constraints = {
      audio: state.mode === "video",
      video: {
        facingMode: { ideal: state.facingMode },
        width: { ideal: 1280 },
        height: { ideal: 1920 }
      }
    };

    try {
      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      // Guard in case the user left the camera screen while awaiting permission.
      if (state.screen !== "camera") {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }

      state.stream = stream;
      state.videoTrack = stream.getVideoTracks()[0] || null;
      cameraVideo.srcObject = stream;
      cameraVideo.classList.toggle("is-mirrored", state.facingMode === "user");
      await cameraVideo.play().catch(() => {});
      configureTrackCapabilities(state.videoTrack);
    } catch (error) {
      handleCameraError(error);
    }
  }

  /** Map getUserMedia error names to clear, user-friendly guidance. */
  function handleCameraError(error) {
    const name = error && error.name;
    if (name === "NotAllowedError" || name === "PermissionDeniedError") {
      showCameraError(
        "Camera permission denied",
        "Allow camera access in your browser settings, or pick media from your gallery instead."
      );
    } else if (name === "NotFoundError" || name === "DevicesNotFoundError") {
      showCameraError(
        "No camera found",
        "We couldn't find a camera on this device. Choose a photo or video from your gallery."
      );
    } else if (name === "NotReadableError" || name === "TrackStartError") {
      showCameraError(
        "Camera is in use",
        "Another app or tab is currently using your camera. Close it and try again, or pick from your gallery."
      );
    } else {
      showCameraError(
        "Could not start camera",
        "Something interrupted the camera preview. You can retry or choose from your gallery."
      );
    }
  }

  /** Detect and reveal hardware capabilities (torch flash and zoom slider) if supported. */
  function configureTrackCapabilities(track) {
    btnFlash.hidden = true;
    zoomControl.hidden = true;
    state.flashOn = false;
    btnFlash.setAttribute("aria-pressed", "false");

    if (!track || typeof track.getCapabilities !== "function") return;
    const caps = track.getCapabilities();

    if (caps.torch) {
      btnFlash.hidden = false;
    }

    if (caps.zoom && typeof caps.zoom.min === "number" && typeof caps.zoom.max === "number") {
      zoomSlider.min = String(caps.zoom.min);
      zoomSlider.max = String(caps.zoom.max);
      zoomSlider.step = String(caps.zoom.step || 0.1);
      zoomSlider.value = String(caps.zoom.min);
      zoomValue.textContent = `${Number(caps.zoom.min).toFixed(1)}x`;
      zoomControl.hidden = false;
    }
  }

  /** Stop all active MediaStream tracks and clear recording timers. */
  function stopCamera() {
    clearRecordingTimer();

    if (state.recorder && state.recorder.state !== "inactive") {
      try {
        state.recorder.stop();
      } catch {
        // Safe cleanup
      }
    }
    state.recorder = null;

    if (state.stream) {
      state.stream.getTracks().forEach((track) => track.stop());
      state.stream = null;
      state.videoTrack = null;
    }
    cameraVideo.srcObject = null;
    btnShutter.classList.remove("is-recording");
    recordingIndicator.hidden = true;
    shutterProgressArc.style.strokeDashoffset = String(RING_CIRCUMFERENCE);
  }

  /** Switch between Photo and Video capture modes. */
  function setMode(nextMode) {
    if (state.mode === nextMode || isRecording()) return;
    state.mode = nextMode;
    const isVideo = nextMode === "video";
    modePhotoBtn.classList.toggle("is-active", !isVideo);
    modePhotoBtn.setAttribute("aria-selected", String(!isVideo));
    modeVideoBtn.classList.toggle("is-active", isVideo);
    modeVideoBtn.setAttribute("aria-selected", String(isVideo));
    btnShutter.classList.toggle("is-video", isVideo);
    btnShutter.setAttribute("aria-label", isVideo ? "Start recording video" : "Take photo");

    // Re-open stream so audio track is requested only when recording video.
    if (state.screen === "camera") {
      startCamera();
    }
  }

  function isRecording() {
    return Boolean(state.recorder && state.recorder.state === "recording");
  }

  /** Run an optional 3-second countdown before triggering capture. */
  function runCountdown(callback) {
    if (!state.timerEnabled || state.countdownActive) {
      callback();
      return;
    }
    state.countdownActive = true;
    let remaining = 3;
    countdownOverlay.hidden = false;
    countdownNumber.textContent = String(remaining);

    const step = () => {
      remaining -= 1;
      if (remaining <= 0) {
        countdownOverlay.hidden = true;
        state.countdownActive = false;
        callback();
        return;
      }
      countdownNumber.textContent = String(remaining);
      countdownNumber.style.animation = "none";
      void countdownNumber.offsetWidth;
      countdownNumber.style.animation = "";
      window.setTimeout(step, 1000);
    };

    window.setTimeout(step, 1000);
  }

  /** Capture the current video frame onto a canvas and export as a JPEG Blob. */
  function capturePhoto() {
    if (!state.stream || !cameraVideo.videoWidth) {
      showToast("Camera is not ready yet.");
      return;
    }

    const canvas = document.createElement("canvas");
    canvas.width = cameraVideo.videoWidth;
    canvas.height = cameraVideo.videoHeight;
    const ctx = canvas.getContext("2d");

    // Mirror selfie captures so the result matches the live preview.
    if (state.facingMode === "user") {
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
    }

    ctx.drawImage(cameraVideo, 0, 0, canvas.width, canvas.height);

    vibrate(30);
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          showToast("Could not capture photo. Please try again.");
          return;
        }
        loadCapturedMedia(blob, "photo");
      },
      "image/jpeg",
      0.92
    );
  }

  /** Pick the best supported MediaRecorder mimeType across browsers (incl. iOS Safari). */
  function pickSupportedVideoMimeType() {
    if (typeof MediaRecorder === "undefined") return "";
    const candidates = [
      "video/webm;codecs=vp9,opus",
      "video/webm;codecs=vp8,opus",
      "video/webm",
      "video/mp4"
    ];
    return candidates.find((type) => MediaRecorder.isTypeSupported?.(type)) || "";
  }

  /** Start video recording up to MAX_RECORD_SECONDS with progress ring feedback. */
  function startRecording() {
    if (!state.stream) {
      showToast("Camera is not ready yet.");
      return;
    }
    if (typeof MediaRecorder === "undefined") {
      showToast("Video recording is not supported in this browser.");
      return;
    }

    const mimeType = pickSupportedVideoMimeType();
    const options = mimeType ? { mimeType } : undefined;
    state.recordedChunks = [];

    try {
      const recorder = new MediaRecorder(state.stream, options);
      state.recorder = recorder;

      recorder.addEventListener("dataavailable", (event) => {
        if (event.data && event.data.size > 0) {
          state.recordedChunks.push(event.data);
        }
      });

      recorder.addEventListener("stop", () => {
        clearRecordingTimer();
        btnShutter.classList.remove("is-recording");
        btnShutter.setAttribute("aria-label", "Start recording video");
        recordingIndicator.hidden = true;
        shutterProgressArc.style.strokeDashoffset = String(RING_CIRCUMFERENCE);

        if (!state.recordedChunks.length || state.screen !== "camera") return;
        const type = mimeType || "video/webm";
        const blob = new Blob(state.recordedChunks, { type });
        state.recordedChunks = [];

        if (!validateMediaFile(blob, "video")) return;
        loadCapturedMedia(blob, "video");
      });

      recorder.start(250);
      state.recordStartedAt = Date.now();
      btnShutter.classList.add("is-recording");
      btnShutter.setAttribute("aria-label", "Stop recording video");
      recordingIndicator.hidden = false;
      recordingTimer.textContent = "00:00";
      vibrate(40);

      state.recordIntervalId = window.setInterval(updateRecordingProgress, 100);
    } catch {
      showToast("Could not start video recording.");
    }
  }

  /** Stop an active video recording. */
  function stopRecording() {
    if (isRecording()) {
      vibrate(25);
      state.recorder.stop();
    }
  }

  function clearRecordingTimer() {
    if (state.recordIntervalId) {
      window.clearInterval(state.recordIntervalId);
      state.recordIntervalId = null;
    }
  }

  /** Update elapsed mm:ss label and circular SVG progress ring, auto-stopping at 60s. */
  function updateRecordingProgress() {
    const elapsedSec = (Date.now() - state.recordStartedAt) / 1000;
    const clamped = Math.min(elapsedSec, MAX_RECORD_SECONDS);
    const mins = String(Math.floor(clamped / 60)).padStart(2, "0");
    const secs = String(Math.floor(clamped % 60)).padStart(2, "0");
    recordingTimer.textContent = `${mins}:${secs}`;

    const ratio = clamped / MAX_RECORD_SECONDS;
    shutterProgressArc.style.strokeDashoffset = String(RING_CIRCUMFERENCE * (1 - ratio));

    if (elapsedSec >= MAX_RECORD_SECONDS) {
      stopRecording();
    }
  }

  /** Validate MIME type and file size (max 50 MB) before accepting media. */
  function validateMediaFile(fileOrBlob, expectedKind) {
    const type = String(fileOrBlob.type || "").toLowerCase();
    const isImage = type.startsWith("image/") || expectedKind === "photo";
    const isVideo = type.startsWith("video/") || expectedKind === "video";

    if (!isImage && !isVideo) {
      showToast("Unsupported file type. Choose an image or video.");
      return false;
    }
    if (fileOrBlob.size > MAX_FILE_BYTES) {
      showToast("File is too large. Maximum size is 50 MB.");
      return false;
    }
    return true;
  }

  /** Store captured/selected media, refresh thumbnail, reset edits, and open Screen 2. */
  function loadCapturedMedia(blob, kind) {
    revokeUrl("sourceUrl");
    revokeUrl("exportUrl");

    state.mediaType = kind;
    state.sourceBlob = blob;
    state.sourceUrl = URL.createObjectURL(blob);
    state.exportBlob = blob;
    state.exportUrl = null;

    // Reset edit settings for each new capture
    state.ratio = "4-5";
    state.filter = "none";
    state.overlayText = "";
    state.overlayPos = "center";
    overlayTextInput.value = "";
    syncEditControls();
    applyPreviewEdits();

    if (kind === "photo") {
      previewImage.src = state.sourceUrl;
      previewImage.hidden = false;
      previewVideo.hidden = true;
      previewVideo.removeAttribute("src");

      galleryThumb.src = state.sourceUrl;
      galleryThumb.hidden = false;
      galleryIcon.hidden = true;
    } else {
      previewVideo.src = state.sourceUrl;
      previewVideo.hidden = false;
      previewImage.hidden = true;
      previewImage.removeAttribute("src");
    }

    goToScreen("preview");
  }

  /** Synchronize ratio, filter, and text-overlay button states in Screen 2. */
  function syncEditControls() {
    document.querySelectorAll("[data-ratio]").forEach((btn) => {
      const active = btn.dataset.ratio === state.ratio;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", String(active));
    });
    document.querySelectorAll("[data-filter]").forEach((btn) => {
      const active = btn.dataset.filter === state.filter;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", String(active));
    });
    document.querySelectorAll("[data-pos]").forEach((btn) => {
      const active = btn.dataset.pos === state.overlayPos;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", String(active));
    });
  }

  /** Apply current crop ratio, CSS filter, and text overlay to Preview & Summary. */
  function applyPreviewEdits() {
    const ratioClass = `ratio-${state.ratio}`;
    const filterClass = `filter-${state.filter}`;
    const posClass = `pos-${state.overlayPos}`;

    previewFrame.className = `preview-frame ${ratioClass}`;
    summaryThumbWrap.className = `summary-thumb-wrap ${ratioClass}`;

    [previewImage, previewVideo, summaryImage, summaryVideo].forEach((mediaEl) => {
      mediaEl.classList.remove(
        "filter-none", "filter-warm", "filter-cool", "filter-mono", "filter-fade", "filter-vivid"
      );
      mediaEl.classList.add(filterClass);
    });

    const trimmed = state.overlayText.trim();
    [previewTextOverlay, summaryTextOverlay].forEach((el) => {
      el.textContent = trimmed;
      el.hidden = !trimmed;
      el.classList.remove("pos-top", "pos-center", "pos-bottom");
      el.classList.add(posClass);
    });
  }

  /** Export edited photo to a cropped, filtered, text-composited Blob via canvas. */
  async function exportEditedPhoto() {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const targetRatio = RATIO_MAP[state.ratio] || 4 / 5;
        const srcRatio = img.naturalWidth / img.naturalHeight;

        let sx = 0;
        let sy = 0;
        let sw = img.naturalWidth;
        let sh = img.naturalHeight;

        if (srcRatio > targetRatio) {
          sw = img.naturalHeight * targetRatio;
          sx = (img.naturalWidth - sw) / 2;
        } else {
          sh = img.naturalWidth / targetRatio;
          sy = (img.naturalHeight - sh) / 2;
        }

        const outWidth = Math.min(1080, Math.round(sw));
        const outHeight = Math.round(outWidth / targetRatio);
        const canvas = document.createElement("canvas");
        canvas.width = outWidth;
        canvas.height = outHeight;
        const ctx = canvas.getContext("2d");

        ctx.filter = FILTER_CANVAS_MAP[state.filter] || "none";
        ctx.drawImage(img, sx, sy, sw, sh, 0, 0, outWidth, outHeight);
        ctx.filter = "none";

        const text = state.overlayText.trim();
        if (text) {
          ctx.font = `700 ${Math.round(outWidth * 0.065)}px Poppins, sans-serif`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillStyle = "#FFFFFF";
          ctx.shadowColor = "rgba(0, 0, 0, 0.85)";
          ctx.shadowBlur = 12;
          const y = state.overlayPos === "top"
            ? outHeight * 0.12
            : state.overlayPos === "bottom"
              ? outHeight * 0.88
              : outHeight * 0.5;
          ctx.fillText(text, outWidth / 2, y, outWidth * 0.9);
        }

        canvas.toBlob(
          (blob) => resolve(blob || state.sourceBlob),
          "image/jpeg",
          0.92
        );
      };
      img.onerror = () => resolve(state.sourceBlob);
      img.src = state.sourceUrl;
    });
  }

  /** Safely render hashtag (#tag) and mention (@user) highlights using DOM nodes. */
  function renderCaptionHighlight() {
    const text = captionInput.value;
    captionCounter.textContent = `${text.length.toLocaleString()} / ${MAX_CAPTION_LENGTH.toLocaleString()}`;
    captionCounter.classList.toggle("is-limit", text.length >= MAX_CAPTION_LENGTH);

    const frag = document.createDocumentFragment();
    const tokenRegex = /([#@][a-zA-Z0-9_]+)/g;
    let lastIndex = 0;
    let match;

    while ((match = tokenRegex.exec(text)) !== null) {
      if (match.index > lastIndex) {
        frag.appendChild(document.createTextNode(text.slice(lastIndex, match.index)));
      }
      const span = document.createElement("span");
      span.className = "caption-highlight";
      span.textContent = match[0];
      frag.appendChild(span);
      lastIndex = tokenRegex.lastIndex;
    }

    if (lastIndex < text.length) {
      frag.appendChild(document.createTextNode(text.slice(lastIndex)));
    }
    // Preserve trailing newline scroll height parity with textarea
    if (text.endsWith("\n")) {
      frag.appendChild(document.createTextNode(" "));
    }

    captionBackdrop.replaceChildren(frag);
    captionBackdrop.scrollTop = captionInput.scrollTop;
  }

  /**
   * Simulate uploading a post with progress ticks.
   * Replace this body with a real XMLHttpRequest or fetch('/api/posts', { method: 'POST', body: formData })
   * when connecting to a backend.
   */
  function uploadPost(payload, onProgress) {
    return new Promise((resolve) => {
      // Build FormData here to inspect the exact backend contract:
      const formData = new FormData();
      const ext = payload.mediaType === "video"
        ? (String(payload.media.type || "").includes("mp4") ? "mp4" : "webm")
        : "jpg";
      formData.append("media", payload.media, `post.${ext}`);
      formData.append("mediaType", payload.mediaType);
      formData.append("caption", payload.caption);
      formData.append("location", payload.location);
      formData.append("audience", payload.audience);
      formData.append("allowComments", String(payload.allowComments));
      formData.append("aspectRatio", payload.aspectRatio);
      formData.append("filter", payload.filter);

      let progress = 0;
      const tick = () => {
        progress = Math.min(100, progress + Math.floor(Math.random() * 18) + 12);
        onProgress(progress);
        if (progress >= 100) {
          resolve({ ok: true, id: `demo-${Date.now()}`, formData });
          return;
        }
        window.setTimeout(tick, 180);
      };
      window.setTimeout(tick, 180);
    });
  }

  /** Reset the entire flow back to Screen 1 and release object URLs. */
  function resetFlow() {
    revokeUrl("sourceUrl");
    revokeUrl("exportUrl");
    state.mediaType = null;
    state.sourceBlob = null;
    state.exportBlob = null;
    state.isUploading = false;

    postForm.reset();
    captionInput.value = "";
    renderCaptionHighlight();
    detailsError.hidden = true;
    uploadProgressWrap.hidden = true;
    uploadProgressFill.style.width = "0%";
    uploadProgressBar.setAttribute("aria-valuenow", "0");
    btnShare.disabled = false;
    btnShare.textContent = "Share";
    successOverlay.hidden = true;

    galleryInput.value = "";
    goToScreen("camera");
  }

  // ============================================================
  // EVENT LISTENERS
  // ============================================================

  btnCloseCamera.addEventListener("click", () => {
    stopCamera();
    showCameraError(
      "Camera paused",
      "Tap \"Try again\" to reopen the camera or choose a photo or video from your gallery."
    );
  });

  btnErrorRetry.addEventListener("click", () => startCamera());
  btnErrorGallery.addEventListener("click", () => galleryInput.click());
  btnGallery.addEventListener("click", () => galleryInput.click());

  btnFlip.addEventListener("click", () => {
    if (isRecording()) return;
    state.facingMode = state.facingMode === "user" ? "environment" : "user";
    vibrate(15);
    startCamera();
  });

  btnFlash.addEventListener("click", async () => {
    if (!state.videoTrack) return;
    const nextFlash = !state.flashOn;
    try {
      await state.videoTrack.applyConstraints({ advanced: [{ torch: nextFlash }] });
      state.flashOn = nextFlash;
      btnFlash.setAttribute("aria-pressed", String(nextFlash));
    } catch {
      showToast("Flash could not be toggled on this device.");
    }
  });

  btnTimer.addEventListener("click", () => {
    state.timerEnabled = !state.timerEnabled;
    timerBadge.hidden = !state.timerEnabled;
    btnTimer.setAttribute("aria-pressed", String(state.timerEnabled));
    btnTimer.setAttribute("aria-label", state.timerEnabled ? "3-second timer on" : "3-second timer off");
  });

  zoomSlider.addEventListener("input", async () => {
    if (!state.videoTrack) return;
    const zoom = Number(zoomSlider.value);
    zoomValue.textContent = `${zoom.toFixed(1)}x`;
    try {
      await state.videoTrack.applyConstraints({ advanced: [{ zoom }] });
    } catch {
      // Some browsers report zoom range without allowing live adjustment
    }
  });

  // Tap-to-focus animation on camera stage
  cameraStage.addEventListener("click", (event) => {
    if (event.target.closest("button, input, .camera-top-bar, .camera-bottom-bar, .camera-error")) {
      return;
    }
    const rect = cameraStage.getBoundingClientRect();
    focusRing.style.left = `${event.clientX - rect.left}px`;
    focusRing.style.top = `${event.clientY - rect.top}px`;
    focusRing.hidden = false;
    focusRing.style.animation = "none";
    void focusRing.offsetWidth;
    focusRing.style.animation = "";
  });

  // Horizontal swipe to toggle Photo / Video modes
  let touchStartX = null;
  cameraStage.addEventListener("touchstart", (event) => {
    touchStartX = event.touches[0].clientX;
  }, { passive: true });

  cameraStage.addEventListener("touchend", (event) => {
    if (touchStartX === null) return;
    const deltaX = event.changedTouches[0].clientX - touchStartX;
    touchStartX = null;
    if (Math.abs(deltaX) > 60) {
      setMode(deltaX < 0 ? "video" : "photo");
    }
  }, { passive: true });

  modePhotoBtn.addEventListener("click", () => setMode("photo"));
  modeVideoBtn.addEventListener("click", () => setMode("video"));

  btnShutter.addEventListener("click", () => {
    if (state.mode === "photo") {
      runCountdown(capturePhoto);
    } else if (isRecording()) {
      stopRecording();
    } else {
      runCountdown(startRecording);
    }
  });

  galleryInput.addEventListener("change", () => {
    const file = galleryInput.files && galleryInput.files[0];
    if (!file) return;
    const kind = file.type.startsWith("video/") ? "video" : "photo";
    if (!validateMediaFile(file, kind)) {
      galleryInput.value = "";
      return;
    }
    loadCapturedMedia(file, kind);
  });

  // Screen 2 controls
  btnRetake.addEventListener("click", () => {
    goToScreen("camera");
  });

  btnNext.addEventListener("click", async () => {
    if (!state.sourceBlob) return;
    btnNext.disabled = true;

    if (state.mediaType === "photo") {
      revokeUrl("exportUrl");
      const edited = await exportEditedPhoto();
      state.exportBlob = edited;
      state.exportUrl = URL.createObjectURL(edited);
      summaryImage.classList.remove(
        "filter-none", "filter-warm", "filter-cool", "filter-mono", "filter-fade", "filter-vivid"
      );
      summaryImage.classList.add("filter-none");
      summaryImage.src = state.exportUrl;
      summaryImage.hidden = false;
      summaryVideo.hidden = true;
      summaryTextOverlay.hidden = true; // Text is already baked into photo canvas
    } else {
      state.exportBlob = state.sourceBlob;
      summaryVideo.src = state.sourceUrl;
      summaryVideo.hidden = false;
      summaryImage.hidden = true;
      applyPreviewEdits();
    }

    btnNext.disabled = false;
    goToScreen("details");
  });

  document.querySelectorAll(".edit-tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      const tool = tab.dataset.tool;
      document.querySelectorAll(".edit-tab").forEach((t) => {
        const active = t === tab;
        t.classList.toggle("is-active", active);
        t.setAttribute("aria-selected", String(active));
      });
      document.querySelectorAll(".edit-panel").forEach((panel) => {
        panel.hidden = panel.id !== `panel-${tool}`;
      });
    });
  });

  document.querySelectorAll("[data-ratio]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.ratio = btn.dataset.ratio;
      syncEditControls();
      applyPreviewEdits();
    });
  });

  document.querySelectorAll("[data-filter]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.filter = btn.dataset.filter;
      syncEditControls();
      applyPreviewEdits();
    });
  });

  overlayTextInput.addEventListener("input", () => {
    state.overlayText = overlayTextInput.value;
    applyPreviewEdits();
  });

  document.querySelectorAll("[data-pos]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.overlayPos = btn.dataset.pos;
      syncEditControls();
      applyPreviewEdits();
    });
  });

  // Screen 3 controls
  btnBackPreview.addEventListener("click", () => goToScreen("preview"));
  captionInput.addEventListener("input", renderCaptionHighlight);
  captionInput.addEventListener("scroll", () => {
    captionBackdrop.scrollTop = captionInput.scrollTop;
  });

  postForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (state.isUploading) return;

    detailsError.hidden = true;
    const mediaBlob = state.exportBlob || state.sourceBlob;
    if (!mediaBlob || !validateMediaFile(mediaBlob, state.mediaType)) {
      detailsError.textContent = "Please select a valid photo or video under 50 MB.";
      detailsError.hidden = false;
      return;
    }

    state.isUploading = true;
    btnShare.disabled = true;
    btnShare.textContent = "Sharing...";
    uploadProgressWrap.hidden = false;
    uploadStatusLabel.textContent = "Uploading post...";
    uploadProgressFill.style.width = "0%";
    uploadPercent.textContent = "0%";

    await uploadPost(
      {
        media: mediaBlob,
        mediaType: state.mediaType,
        caption: captionInput.value.trim(),
        location: locationInput.value.trim(),
        audience: audienceSelect.value,
        allowComments: allowCommentsInput.checked,
        aspectRatio: state.ratio,
        filter: state.filter
      },
      (percent) => {
        uploadProgressFill.style.width = `${percent}%`;
        uploadPercent.textContent = `${percent}%`;
        uploadProgressBar.setAttribute("aria-valuenow", String(percent));
      }
    );

    uploadStatusLabel.textContent = "Done!";
    vibrate([20, 40, 20]);
    successOverlay.hidden = false;
    btnCreateAnother.focus();
  });

  btnCreateAnother.addEventListener("click", resetFlow);

  // Release camera hardware if the tab is hidden or closed
  window.addEventListener("pagehide", () => {
    stopCamera();
    revokeUrl("sourceUrl");
    revokeUrl("exportUrl");
  });

  // Boot
  renderCaptionHighlight();
  startCamera();
})();
