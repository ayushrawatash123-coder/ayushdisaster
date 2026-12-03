/**
 * DisasterWatch - OneSignal Web Push Notification Module (notifications.js)
 *
 * Uses official OneSignal Web SDK v16 (User Model).
 * - Public App ID is configured centrally in data.js (ONESIGNAL_CONFIG.appId).
 * - No REST API keys or secrets are stored or used in frontend code.
 * - Supports GitHub Pages subdirectories (/ayushdisaster/) and local testing.
 * - Syncs visitor hazard-category & location tags to OneSignal for real targeting.
 */

const NOTIFY_STORAGE = {
  prefs: "disasterwatch_notify_prefs",
  seenEvents: "disasterwatch_notified_event_ids"
};

const NotificationState = {
  initialized: false,
  initPromise: null,
  initError: "",
  oneSignalInstance: null,
  status: "not_enabled", // 'enabled' | 'blocked' | 'not_enabled' | 'unsupported'
  isLocalhost: ["localhost", "127.0.0.1"].includes(window.location.hostname)
};

// ==========================================
// 1. CENTRAL CONFIG & PREFERENCES HELPERS
// ==========================================

function getOneSignalAppId() {
  if (typeof ONESIGNAL_CONFIG !== "undefined" && ONESIGNAL_CONFIG.appId) {
    return ONESIGNAL_CONFIG.appId.trim();
  }
  return "";
}

/**
 * Resolves Service Worker path and registration scope for both GitHub Pages
 * subdirectories (e.g. /ayushdisaster/) and root/localhost origins.
 */
function resolveServiceWorkerConfig() {
  const host = window.location.hostname;
  const pathParts = window.location.pathname.split("/").filter(Boolean);
  const configuredRepo =
    typeof ONESIGNAL_CONFIG !== "undefined" && ONESIGNAL_CONFIG.githubPagesRepo
      ? ONESIGNAL_CONFIG.githubPagesRepo.replace(/^\/|\/$/g, "")
      : "";

  if (host.endsWith("github.io")) {
    const repoName = pathParts[0] || configuredRepo;
    if (repoName) {
      return {
        serviceWorkerPath: `${repoName}/OneSignalSDKWorker.js`,
        serviceWorkerParam: { scope: `/${repoName}/` }
      };
    }
  }

  // Also support local or custom subpaths if deployed inside /ayushdisaster/
  if (configuredRepo && pathParts[0] === configuredRepo) {
    return {
      serviceWorkerPath: `${configuredRepo}/OneSignalSDKWorker.js`,
      serviceWorkerParam: { scope: `/${configuredRepo}/` }
    };
  }

  return {
    serviceWorkerPath: "OneSignalSDKWorker.js",
    serviceWorkerParam: { scope: "/" }
  };
}

function getDefaultNotifyPreferences() {
  const prefs = {};
  if (typeof DISASTER_NOTIFICATION_TEMPLATES !== "undefined") {
    Object.keys(DISASTER_NOTIFICATION_TEMPLATES).forEach((key) => {
      prefs[key] = true;
    });
  }
  return prefs;
}

function getSavedNotifyPreferences() {
  const defaults = getDefaultNotifyPreferences();
  try {
    const saved = JSON.parse(localStorage.getItem(NOTIFY_STORAGE.prefs) || "{}");
    return { ...defaults, ...saved };
  } catch (e) {
    return defaults;
  }
}

function isWebPushEnvironmentSupported() {
  if (!("Notification" in window) || !("serviceWorker" in navigator)) {
    return { ok: false, reason: "Your browser does not support Web Push Notifications." };
  }
  if (window.location.protocol === "file:") {
    return {
      ok: false,
      reason: "Push notifications cannot run on file://. Open via HTTPS or http://localhost."
    };
  }
  if (window.location.protocol !== "https:" && !NotificationState.isLocalhost) {
    return {
      ok: false,
      reason: "Web Push requires a secure HTTPS connection."
    };
  }
  return { ok: true, reason: "" };
}

// ==========================================
// 2. ONESIGNAL SDK v16 INITIALIZATION
// ==========================================

function initOneSignalSDK() {
  const envCheck = isWebPushEnvironmentSupported();
  if (!envCheck.ok) {
    NotificationState.status = "unsupported";
    NotificationState.initError = envCheck.reason;
    updateNotificationStatusUI(envCheck.reason);
    return Promise.resolve(false);
  }

  const appId = getOneSignalAppId();
  if (!appId || appId.includes("YOUR_")) {
    NotificationState.status = "not_enabled";
    NotificationState.initError = "Push notification service is not configured yet.";
    updateNotificationStatusUI(NotificationState.initError);
    return Promise.resolve(false);
  }

  if (NotificationState.initialized && NotificationState.oneSignalInstance) {
    return Promise.resolve(true);
  }
  if (NotificationState.initPromise) {
    return NotificationState.initPromise;
  }

  NotificationState.initPromise = new Promise((resolve) => {
    // Guard against blocked CDN script (e.g., strict ad-blockers)
    const sdkTimeout = setTimeout(() => {
      if (!NotificationState.initialized) {
        NotificationState.initError =
          "OneSignal SDK timed out while loading. Disable ad-blockers or check your network connection.";
        updateNotificationStatusUI(NotificationState.initError);
        resolve(false);
      }
    }, 10000);

    window.OneSignalDeferred = window.OneSignalDeferred || [];
    window.OneSignalDeferred.push(async function (OneSignal) {
      try {
        const swConfig = resolveServiceWorkerConfig();
        const initConfig = {
          appId: appId,
          allowLocalhostAsSecureOrigin: NotificationState.isLocalhost,
          serviceWorkerPath: swConfig.serviceWorkerPath,
          serviceWorkerParam: swConfig.serviceWorkerParam
        };

        if (typeof ONESIGNAL_CONFIG !== "undefined" && ONESIGNAL_CONFIG.safariWebId) {
          initConfig.safari_web_id = ONESIGNAL_CONFIG.safariWebId;
        }

        await OneSignal.init(initConfig);
        clearTimeout(sdkTimeout);

        NotificationState.initialized = true;
        NotificationState.initError = "";
        NotificationState.oneSignalInstance = OneSignal;

        if (!OneSignal.Notifications.isPushSupported()) {
          NotificationState.status = "unsupported";
          NotificationState.initError = "Push notifications are not supported in this browser or private window.";
          updateNotificationStatusUI(NotificationState.initError);
          resolve(false);
          return;
        }

        // Listen for live permission and subscription changes
        OneSignal.User.PushSubscription.addEventListener("change", () => {
          refreshNotificationStateFromSDK();
        });
        OneSignal.Notifications.addEventListener("permissionChange", () => {
          refreshNotificationStateFromSDK();
        });

        await refreshNotificationStateFromSDK();
        resolve(true);
      } catch (err) {
        clearTimeout(sdkTimeout);
        console.warn("OneSignal initialization error:", err);
        NotificationState.initialized = false;
        NotificationState.initError = `Notification service failed to initialize (${err.message || "check OneSignal Site URL & Service Worker scope"}).`;
        NotificationState.status = "not_enabled";
        updateNotificationStatusUI(NotificationState.initError);
        resolve(false);
      }
    });
  });

  return NotificationState.initPromise;
}

/**
 * Evaluates current native permission + OneSignal optedIn state and updates UI.
 */
async function refreshNotificationStateFromSDK() {
  const envCheck = isWebPushEnvironmentSupported();
  if (!envCheck.ok) {
    NotificationState.status = "unsupported";
    updateNotificationStatusUI(envCheck.reason);
    return;
  }

  const OneSignal = NotificationState.oneSignalInstance;
  if (!OneSignal) {
    if (typeof Notification !== "undefined" && Notification.permission === "denied") {
      NotificationState.status = "blocked";
    } else {
      NotificationState.status = "not_enabled";
    }
    updateNotificationStatusUI(NotificationState.initError);
    return;
  }

  const nativePermission = typeof Notification !== "undefined" ? Notification.permission : "default";
  const hasPermission = Boolean(OneSignal.Notifications.permission);
  const isOptedIn = Boolean(OneSignal.User.PushSubscription && OneSignal.User.PushSubscription.optedIn);

  if (nativePermission === "denied") {
    NotificationState.status = "blocked";
  } else if (hasPermission && isOptedIn) {
    NotificationState.status = "enabled";
    await syncUserTagsToOneSignal();
  } else {
    NotificationState.status = "not_enabled";
  }

  updateNotificationStatusUI();
}

// ==========================================
// 3. USER-INITIATED SUBSCRIPTION & TAG SYNC
// ==========================================

/**
 * Requests notification permission ONLY when the user explicitly clicks the button.
 */
async function handleEnableNotificationsClick(e) {
  if (e) e.preventDefault();

  const envCheck = isWebPushEnvironmentSupported();
  if (!envCheck.ok) {
    showToast(envCheck.reason, "error");
    updateNotificationStatusUI(envCheck.reason);
    return;
  }

  if (typeof Notification !== "undefined" && Notification.permission === "denied") {
    NotificationState.status = "blocked";
    updateNotificationStatusUI();
    openNotificationSettingsPanel();
    showToast("Notifications are blocked in your browser site settings. See instructions below.", "error");
    return;
  }

  // Wait for OneSignal SDK initialization if still in progress
  if (!NotificationState.initialized) {
    const ok = await initOneSignalSDK();
    if (!ok || !NotificationState.oneSignalInstance) {
      openNotificationSettingsPanel();
      showToast(
        NotificationState.initError || "Notification service could not initialize. Please reload and try again.",
        "error"
      );
      return;
    }
  }

  const OneSignal = NotificationState.oneSignalInstance;

  try {
    // Already subscribed -> toggle settings panel so visitor can manage preferences or pause
    if (NotificationState.status === "enabled") {
      if (e && e.currentTarget && e.currentTarget.id === "nav-notify-btn") {
        openNotificationSettingsPanel();
        const bar = document.getElementById("push-notify-bar");
        if (bar) bar.scrollIntoView({ behavior: "smooth", block: "center" });
      } else {
        toggleNotificationSettingsPanel();
      }
      return;
    }

    if (!OneSignal.Notifications.permission) {
      const granted = await OneSignal.Notifications.requestPermission();
      if (!granted) {
        await refreshNotificationStateFromSDK();
        const blocked = typeof Notification !== "undefined" && Notification.permission === "denied";
        showToast(
          blocked
            ? "Notifications were blocked in browser settings."
            : "Notification permission was not granted.",
          blocked ? "error" : "info"
        );
        return;
      }
    }

    if (!OneSignal.User.PushSubscription.optedIn) {
      await OneSignal.User.PushSubscription.optIn();
    }

    // Verify subscription actually succeeded before reporting enabled
    const verifiedPermission = Boolean(OneSignal.Notifications.permission);
    const verifiedOptedIn = Boolean(OneSignal.User.PushSubscription && OneSignal.User.PushSubscription.optedIn);

    await refreshNotificationStateFromSDK();

    if (!verifiedPermission || !verifiedOptedIn) {
      showToast(
        "Browser permission was granted, but device push registration did not complete. Check Service Worker status.",
        "error"
      );
      return;
    }

    await syncUserTagsToOneSignal();
    closeNotificationSettingsPanel();
    showToast("Disaster push notifications enabled!", "info");
  } catch (err) {
    console.warn("Push subscription error:", err);
    await refreshNotificationStateFromSDK();
    showToast(`Could not enable notifications: ${err.message || "check OneSignal Site URL & Service Worker"}`, "error");
  }
}

/**
 * Pauses or resumes push delivery via OneSignal PushSubscription.optOut() / optIn().
 */
async function togglePushSubscriptionPause(e) {
  if (e) e.preventDefault();

  const OneSignal = NotificationState.oneSignalInstance;
  if (!OneSignal) {
    showToast("Notification service is not ready yet.", "error");
    return;
  }

  try {
    const isOptedIn = Boolean(OneSignal.User.PushSubscription.optedIn);
    if (isOptedIn) {
      await OneSignal.User.PushSubscription.optOut();
      showToast("Disaster push notifications paused.", "info");
    } else {
      await OneSignal.User.PushSubscription.optIn();
      await syncUserTagsToOneSignal();
      showToast("Disaster push notifications resumed.", "info");
    }
    await refreshNotificationStateFromSDK();
    closeNotificationSettingsPanel();
  } catch (err) {
    console.warn("Unable to toggle subscription pause:", err);
    showToast(`Failed to update subscription: ${err.message || "error"}`, "error");
  }
}

/**
 * Tags subscriber in OneSignal with monitored location and disaster category preferences
 * so OneSignal Segments & Dashboard pushes target only selected hazard categories.
 * Returns { ok, skipped, error }.
 */
async function syncUserTagsToOneSignal() {
  const OneSignal = NotificationState.oneSignalInstance;
  if (!OneSignal || !OneSignal.User || !OneSignal.User.PushSubscription || !OneSignal.User.PushSubscription.optedIn) {
    return { ok: false, skipped: true, error: "" };
  }

  const prefs = getSavedNotifyPreferences();
  const loc = typeof AppState !== "undefined" && AppState.location ? AppState.location : {};
  const tags = {
    district: String(loc.district || "New Delhi"),
    state: String(loc.state || ""),
    country: String(loc.country || "India")
  };

  Object.keys(prefs).forEach((key) => {
    tags[`alert_${key}`] = prefs[key] ? "true" : "false";
  });

  try {
    await OneSignal.User.addTags(tags);
    return { ok: true, skipped: false, error: "" };
  } catch (err) {
    const msg = err && err.message ? err.message : "Failed to sync preferences with OneSignal";
    console.warn("OneSignal tag sync notice:", msg);
    return { ok: false, skipped: false, error: msg };
  }
}

// ==========================================
// 4. UI RENDERING & CONTROLS
// ==========================================

function isNotificationSettingsOpen() {
  const panel = document.getElementById("notify-settings-panel");
  return Boolean(panel && panel.classList.contains("is-open"));
}

function openNotificationSettingsPanel() {
  const panel = document.getElementById("notify-settings-panel");
  const toggleBtn = document.getElementById("notify-settings-toggle-btn");
  if (panel) {
    panel.classList.add("is-open");
    panel.setAttribute("aria-hidden", "false");
  }
  if (toggleBtn) toggleBtn.setAttribute("aria-expanded", "true");
}

function closeNotificationSettingsPanel() {
  const panel = document.getElementById("notify-settings-panel");
  const toggleBtn = document.getElementById("notify-settings-toggle-btn");
  if (panel) {
    panel.classList.remove("is-open");
    panel.setAttribute("aria-hidden", "true");
  }
  if (toggleBtn) toggleBtn.setAttribute("aria-expanded", "false");
}

function toggleNotificationSettingsPanel() {
  if (isNotificationSettingsOpen()) {
    closeNotificationSettingsPanel();
  } else {
    openNotificationSettingsPanel();
  }
}

function updateNotificationStatusUI(customMessage = "") {
  const navBtn = document.getElementById("nav-notify-btn");
  const navLabel = document.getElementById("nav-notify-label");
  const statusBadge = document.getElementById("push-status-badge");
  const statusMsg = document.getElementById("push-status-message");
  const enableBtn = document.getElementById("enable-notifications-btn");
  const enableBtnText = document.getElementById("enable-notify-btn-text");
  const pauseBtn = document.getElementById("toggle-push-pause-btn");
  const deviceStatusEl = document.getElementById("notify-device-status");
  const helpNote = document.getElementById("notify-browser-help");
  const regionLabel = document.getElementById("notify-region-label");

  if (regionLabel && typeof AppState !== "undefined" && AppState.location) {
    regionLabel.textContent = AppState.location.name;
  }

  const status = NotificationState.status;
  const OneSignal = NotificationState.oneSignalInstance;
  const subId = OneSignal && OneSignal.User && OneSignal.User.PushSubscription ? OneSignal.User.PushSubscription.id : "";
  const prefs = getSavedNotifyPreferences();
  const enabledCategories = Object.values(prefs).filter(Boolean).length;
  const totalCategories = Object.keys(prefs).length || 7;

  if (navBtn) {
    navBtn.classList.remove("is-enabled", "is-blocked");
  }

  if (status === "enabled") {
    if (navBtn) navBtn.classList.add("is-enabled");
    if (navLabel) navLabel.textContent = "Alerts On";
    if (statusBadge) {
      statusBadge.className = "alert-badge badge-green";
      statusBadge.textContent = "Notifications enabled";
    }
    if (statusMsg) {
      statusMsg.textContent =
        customMessage || "You are subscribed to real-time disaster push notifications for your monitored area.";
    }
    if (enableBtn) enableBtn.disabled = false;
    if (enableBtnText) enableBtnText.textContent = "Manage Alerts";
    if (pauseBtn) {
      pauseBtn.hidden = false;
      pauseBtn.textContent = "Pause Notifications";
    }
    if (deviceStatusEl) {
      const idSuffix = subId ? ` • Device ID: ${subId.slice(0, 8)}…` : "";
      deviceStatusEl.textContent = `Active (${enabledCategories}/${totalCategories} categories synced${idSuffix})`;
    }
    if (helpNote) {
      helpNote.textContent =
        "Subscribed via OneSignal. Selected categories and your monitored district are synced for targeted alerts even when this tab is closed.";
    }
  } else if (status === "blocked") {
    if (navBtn) navBtn.classList.add("is-blocked");
    if (navLabel) navLabel.textContent = "Blocked";
    if (statusBadge) {
      statusBadge.className = "alert-badge badge-red";
      statusBadge.textContent = "Notifications blocked";
    }
    if (statusMsg) {
      statusMsg.textContent =
        customMessage || "Notifications are blocked by your browser. Click the site-info/lock icon in your address bar to allow notifications.";
    }
    if (enableBtn) enableBtn.disabled = false;
    if (enableBtnText) enableBtnText.textContent = "How to Unblock";
    if (pauseBtn) pauseBtn.hidden = true;
    if (deviceStatusEl) {
      deviceStatusEl.textContent = "Status: Blocked in browser permissions";
    }
    if (helpNote) {
      helpNote.textContent =
        "To re-enable: open Browser Site Settings (lock icon next to URL) → Notifications → set to Allow, then reload this page.";
    }
  } else if (status === "unsupported") {
    if (navLabel) navLabel.textContent = "Unsupported";
    if (statusBadge) {
      statusBadge.className = "alert-badge badge-orange";
      statusBadge.textContent = "Browser unsupported";
    }
    if (statusMsg) {
      statusMsg.textContent =
        customMessage || "Your browser or connection does not support Web Push Notifications.";
    }
    if (enableBtn) enableBtn.disabled = true;
    if (enableBtnText) enableBtnText.textContent = "Unavailable";
    if (pauseBtn) pauseBtn.hidden = true;
    if (deviceStatusEl) {
      deviceStatusEl.textContent = "Status: Unsupported browser or insecure origin";
    }
    if (helpNote) {
      helpNote.textContent = customMessage || "Use Chrome, Edge, or Firefox over HTTPS (or localhost) for Web Push.";
    }
  } else {
    if (navLabel) navLabel.textContent = "Enable Alerts";
    if (statusBadge) {
      statusBadge.className = "alert-badge badge-yellow";
      statusBadge.textContent = "Notifications not enabled";
    }
    if (statusMsg) {
      statusMsg.textContent =
        customMessage || "Click Enable Notifications to subscribe to real-time earthquake, flood, cyclone, fire, and weather alerts.";
    }
    if (enableBtn) enableBtn.disabled = false;
    if (enableBtnText) enableBtnText.textContent = "Enable Notifications";
    if (pauseBtn) {
      const hasNative = typeof Notification !== "undefined" && Notification.permission === "granted";
      pauseBtn.hidden = !hasNative;
      if (hasNative) pauseBtn.textContent = "Resume Notifications";
    }
    if (deviceStatusEl) {
      deviceStatusEl.textContent = NotificationState.initError
        ? `Status: ${NotificationState.initError}`
        : `Status: Not subscribed (${enabledCategories}/${totalCategories} categories selected)`;
    }
    if (helpNote) {
      helpNote.textContent = NotificationState.initError
        ? NotificationState.initError
        : "Permission is requested only when you click Enable Notifications.";
    }
  }
}

function renderNotifyPreferenceCheckboxes() {
  const grid = document.getElementById("notify-prefs-grid");
  if (!grid || typeof DISASTER_NOTIFICATION_TEMPLATES === "undefined") return;

  const prefs = getSavedNotifyPreferences();
  grid.innerHTML = Object.entries(DISASTER_NOTIFICATION_TEMPLATES)
    .map(([key, tpl]) => {
      const checked = prefs[key] !== false;
      return `
        <label class="notify-pref-item">
          <input type="checkbox" data-notify-pref="${escapeHTML(key)}" ${checked ? "checked" : ""}>
          <span>${tpl.icon} ${escapeHTML(tpl.label)}</span>
        </label>
      `;
    })
    .join("");
}

function initNotificationUI() {
  const navBtn = document.getElementById("nav-notify-btn");
  const enableBtn = document.getElementById("enable-notifications-btn");
  const settingsToggle = document.getElementById("notify-settings-toggle-btn");
  const settingsPanel = document.getElementById("notify-settings-panel");
  const pushBar = document.getElementById("push-notify-bar");
  const savePrefsBtn = document.getElementById("save-notify-prefs-btn");
  const pauseBtn = document.getElementById("toggle-push-pause-btn");

  renderNotifyPreferenceCheckboxes();

  if (navBtn) {
    navBtn.addEventListener("click", handleEnableNotificationsClick);
  }

  if (enableBtn) {
    enableBtn.addEventListener("click", handleEnableNotificationsClick);
  }

  if (settingsToggle && settingsPanel) {
    settingsToggle.addEventListener("click", (e) => {
      e.preventDefault();
      toggleNotificationSettingsPanel();
    });
  }

  if (savePrefsBtn) {
    savePrefsBtn.addEventListener("click", async (e) => {
      e.preventDefault();
      savePrefsBtn.disabled = true;
      const originalText = savePrefsBtn.textContent;
      savePrefsBtn.textContent = "Saving...";

      try {
        const prefs = {};
        document.querySelectorAll("[data-notify-pref]").forEach((cb) => {
          prefs[cb.getAttribute("data-notify-pref")] = cb.checked;
        });

        try {
          localStorage.setItem(NOTIFY_STORAGE.prefs, JSON.stringify(prefs));
        } catch (storageErr) {
          showToast("Could not save preferences to browser storage.", "error");
          return; // Keep settings panel open on error
        }

        const syncResult = await syncUserTagsToOneSignal();
        if (!syncResult.skipped && !syncResult.ok) {
          updateNotificationStatusUI(`Failed to sync preferences: ${syncResult.error}`);
          showToast(`Error saving preferences to OneSignal: ${syncResult.error}`, "error");
          return; // Keep settings panel open on sync failure
        }

        updateNotificationStatusUI();
        closeNotificationSettingsPanel();

        if (syncResult.ok) {
          showToast("Category preferences saved and synced to OneSignal.", "info");
        } else {
          showToast("Preferences saved. Click Enable Notifications to sync them with your device.", "info");
        }
      } finally {
        savePrefsBtn.disabled = false;
        savePrefsBtn.textContent = originalText;
      }
    });
  }

  if (pauseBtn) {
    pauseBtn.addEventListener("click", togglePushSubscriptionPause);
  }

  // Close settings panel when clicking outside the panel and notification controls
  document.addEventListener("click", (e) => {
    if (!isNotificationSettingsOpen()) return;
    const clickedInsidePanel = settingsPanel && settingsPanel.contains(e.target);
    const clickedInsideBar = pushBar && pushBar.contains(e.target);
    const clickedNavBtn = navBtn && navBtn.contains(e.target);
    if (!clickedInsidePanel && !clickedInsideBar && !clickedNavBtn) {
      closeNotificationSettingsPanel();
    }
  });

  // Close settings panel on Escape key
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && isNotificationSettingsOpen()) {
      closeNotificationSettingsPanel();
      if (settingsToggle) settingsToggle.focus();
    }
  });

  initOneSignalSDK();
}

// ==========================================
// 5. DISASTER NOTIFICATION DESIGN & FUTURE-READY ENGINE
// ==========================================

const DisasterNotificationEngine = {
  /**
   * Formats a structured disaster notification payload matching all required fields.
   */
  formatDisasterNotification(type, data = {}) {
    const templates = typeof DISASTER_NOTIFICATION_TEMPLATES !== "undefined" ? DISASTER_NOTIFICATION_TEMPLATES : {};
    const tpl = templates[type] || templates.announcement || {
      icon: "⚠️",
      titlePrefix: "Disaster Alert",
      defaultMessage: "Check DisasterWatch for live emergency updates.",
      targetUrl: "#alerts"
    };

    const allowedSeverities = ["Low", "Moderate", "High", "Critical"];
    const severity = allowedSeverities.includes(data.severity) ? data.severity : "Moderate";
    const location = data.location || (typeof AppState !== "undefined" ? AppState.location.name : "Monitored Area");
    const timestamp = data.timestamp ? new Date(data.timestamp).toISOString() : new Date().toISOString();
    const title = data.title
      ? `${tpl.icon} [${severity.toUpperCase()}] ${data.title}`
      : `${tpl.icon} [${severity.toUpperCase()}] ${tpl.titlePrefix} – ${location}`;
    const message = data.message || tpl.defaultMessage;
    const relativePath = data.url || tpl.targetUrl || "#alerts";
    const fullUrl = relativePath.startsWith("http")
      ? relativePath
      : `${window.location.origin}${window.location.pathname}${relativePath}`;

    return {
      type,
      title,
      message,
      location,
      severity,
      timestamp,
      url: fullUrl
    };
  },

  /**
   * Maps an internal API alert object (USGS, NASA EONET, GDACS, Weather, AQI) to a template key.
   */
  mapAlertToTemplateType(alert) {
    if (!alert) return "announcement";
    const titleLower = (alert.title || "").toLowerCase();
    const catLower = (alert.category || "").toLowerCase();

    if (alert.type === "earthquake") return "earthquake";
    if (alert.type === "flood") return "flood";
    if (alert.type === "fire") return "forest_fire";
    if (titleLower.includes("landslide") || catLower.includes("landslide")) return "landslide";
    if (titleLower.includes("cyclone") || titleLower.includes("hurricane") || titleLower.includes("depression")) {
      return "cyclone";
    }
    if (alert.type === "storm" || catLower.includes("weather") || catLower.includes("temperature")) {
      return "weather";
    }
    return "announcement";
  },

  mapSeverityLevel(sev) {
    const map = { red: "Critical", orange: "High", yellow: "Moderate", green: "Low" };
    return map[(sev || "").toLowerCase()] || "Moderate";
  },

  /**
   * Detects newly reported disaster events and prevents duplicate notification generation.
   */
  detectNewDisasterEvents(alerts = []) {
    let seenIds = [];
    try {
      seenIds = JSON.parse(localStorage.getItem(NOTIFY_STORAGE.seenEvents) || "[]");
    } catch (e) {}

    const seenSet = new Set(seenIds);
    const newAlerts = alerts.filter((a) => a && a.id && !seenSet.has(a.id));

    if (newAlerts.length > 0) {
      const updated = [...seenIds, ...newAlerts.map((a) => a.id)].slice(-200);
      try {
        localStorage.setItem(NOTIFY_STORAGE.seenEvents, JSON.stringify(updated));
      } catch (e) {}
    }

    return newAlerts;
  },

  /**
   * Prepares notification payloads for future secure server-side dispatch.
   * NOTE: Does NOT call OneSignal REST API directly from browser (no REST key in client code).
   */
  prepareAutomatedAlertPayloads(alerts = []) {
    const newEvents = this.detectNewDisasterEvents(alerts);
    const localLocation = typeof AppState !== "undefined" && AppState.location ? AppState.location : {};

    return newEvents
      .filter((ev) => ev.severity === "red" || ev.severity === "orange")
      .map((ev) => {
        const tplType = this.mapAlertToTemplateType(ev);
        return {
          eventId: ev.id,
          distanceKm: ev.distanceKm,
          targetTags: {
            district: localLocation.district || "",
            categoryTag: `alert_${tplType}`
          },
          notification: this.formatDisasterNotification(tplType, {
            title: ev.title,
            message: ev.description,
            location: localLocation.name || "Regional Area",
            severity: this.mapSeverityLevel(ev.severity),
            timestamp: ev.timestamp || Date.now(),
            url: "#alerts"
          })
        };
      });
  },

  /**
   * Future hook: only posts prepared payloads if a secure backend endpoint is explicitly configured.
   */
  async dispatchViaSecureServer(payloads) {
    const cfg = typeof ONESIGNAL_CONFIG !== "undefined" ? ONESIGNAL_CONFIG : {};
    if (!cfg.enableFutureAutoQueue || !cfg.serverDispatchEndpoint || payloads.length === 0) {
      return;
    }

    try {
      await fetch(cfg.serverDispatchEndpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ alerts: payloads })
      });
    } catch (err) {
      console.warn("Future server push dispatch skipped:", err.message || err);
    }
  }
};

// Hook called from script.js when monitored location changes
window.onDisasterLocationUpdated = function () {
  const regionLabel = document.getElementById("notify-region-label");
  if (regionLabel && typeof AppState !== "undefined" && AppState.location) {
    regionLabel.textContent = AppState.location.name;
  }
  syncUserTagsToOneSignal();
};

// Hook called from script.js when live alerts refresh (future-ready automatic detector)
window.onDisasterAlertsUpdated = function (alerts) {
  if (!Array.isArray(alerts) || alerts.length === 0) return;
  const payloads = DisasterNotificationEngine.prepareAutomatedAlertPayloads(alerts);
  if (payloads.length > 0) {
    DisasterNotificationEngine.dispatchViaSecureServer(payloads);
  }
};

document.addEventListener("DOMContentLoaded", () => {
  initNotificationUI();
});
