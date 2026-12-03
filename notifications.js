/**
 * DisasterWatch - OneSignal Web Push Notification Module (notifications.js)
 *
 * Uses official OneSignal Web SDK v16 (User Model).
 * - Manual alerts are sent securely from the OneSignal Dashboard.
 * - No REST API keys or secrets are stored or used in frontend code.
 * - Includes future-ready event detection & formatting for optional server-side automation.
 */

const NOTIFY_STORAGE = {
  appId: "disasterwatch_onesignal_appid",
  prefs: "disasterwatch_notify_prefs",
  seenEvents: "disasterwatch_notified_event_ids"
};

const NotificationState = {
  initialized: false,
  oneSignalInstance: null,
  status: "not_enabled", // 'enabled' | 'blocked' | 'not_enabled' | 'unsupported' | 'needs_config'
  isLocalhost: ["localhost", "127.0.0.1"].includes(window.location.hostname)
};

// ==========================================
// 1. CONFIGURATION & PREFERENCES HELPERS
// ==========================================

function getOneSignalAppId() {
  const saved = (localStorage.getItem(NOTIFY_STORAGE.appId) || "").trim();
  if (saved) return saved;
  if (typeof ONESIGNAL_CONFIG !== "undefined" && ONESIGNAL_CONFIG.appId) {
    return ONESIGNAL_CONFIG.appId.trim();
  }
  return "";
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
      reason: "Push notifications cannot run on file://. Open via HTTPS or http://localhost / VS Code Live Server."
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
    updateNotificationStatusUI(envCheck.reason);
    return;
  }

  const appId = getOneSignalAppId();
  if (!appId || appId.includes("YOUR_")) {
    NotificationState.status = "needs_config";
    updateNotificationStatusUI(
      "Add your public OneSignal App ID in Settings (or data.js) to activate browser push alerts."
    );
    return;
  }

  if (NotificationState.initialized) return;

  window.OneSignalDeferred = window.OneSignalDeferred || [];
  window.OneSignalDeferred.push(async function (OneSignal) {
    try {
      const initConfig = {
        appId: appId,
        allowLocalhostAsSecureOrigin: NotificationState.isLocalhost
      };

      if (typeof ONESIGNAL_CONFIG !== "undefined" && ONESIGNAL_CONFIG.safariWebId) {
        initConfig.safari_web_id = ONESIGNAL_CONFIG.safariWebId;
      }

      await OneSignal.init(initConfig);
      NotificationState.initialized = true;
      NotificationState.oneSignalInstance = OneSignal;

      if (!OneSignal.Notifications.isPushSupported()) {
        NotificationState.status = "unsupported";
        updateNotificationStatusUI("Push notifications are not supported on this browser or private window.");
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
    } catch (err) {
      console.warn("OneSignal initialization notice:", err.message || err);
      NotificationState.status = "not_enabled";
      updateNotificationStatusUI(
        "Unable to initialize OneSignal SDK. Verify your App ID, Site URL in OneSignal Dashboard, and root OneSignalSDKWorker.js."
      );
    }
  });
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
    if (Notification.permission === "denied") {
      NotificationState.status = "blocked";
    } else if (!getOneSignalAppId()) {
      NotificationState.status = "needs_config";
    } else {
      NotificationState.status = "not_enabled";
    }
    updateNotificationStatusUI();
    return;
  }

  const nativePermission = typeof Notification !== "undefined" ? Notification.permission : "default";
  const hasPermission = OneSignal.Notifications.permission;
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
async function handleEnableNotificationsClick() {
  const envCheck = isWebPushEnvironmentSupported();
  if (!envCheck.ok) {
    showToast(envCheck.reason, "error");
    updateNotificationStatusUI(envCheck.reason);
    return;
  }

  const appId = getOneSignalAppId();
  if (!appId || appId.includes("YOUR_")) {
    openNotificationSettingsPanel();
    const appInput = document.getElementById("input-onesignal-appid");
    if (appInput) appInput.focus();
    showToast("Please add your OneSignal App ID in Notification Settings first.", "info");
    return;
  }

  if (typeof Notification !== "undefined" && Notification.permission === "denied") {
    NotificationState.status = "blocked";
    updateNotificationStatusUI();
    openNotificationSettingsPanel();
    showToast("Notifications are blocked in browser site settings. Follow the unblock steps in Settings.", "error");
    return;
  }

  const OneSignal = NotificationState.oneSignalInstance;
  if (!OneSignal) {
    showToast("OneSignal SDK is still loading. Please try again in a moment.", "info");
    return;
  }

  try {
    // Already subscribed -> open settings panel so user can manage preferences or pause
    if (NotificationState.status === "enabled") {
      openNotificationSettingsPanel();
      return;
    }

    if (!OneSignal.Notifications.permission) {
      const granted = await OneSignal.Notifications.requestPermission();
      if (!granted) {
        await refreshNotificationStateFromSDK();
        showToast("Notification permission was not granted.", "info");
        return;
      }
    }

    if (!OneSignal.User.PushSubscription.optedIn) {
      await OneSignal.User.PushSubscription.optIn();
    }

    await syncUserTagsToOneSignal();
    await refreshNotificationStateFromSDK();
    showToast("Disaster push notifications enabled!", "info");
  } catch (err) {
    console.warn("Push subscription error:", err);
    showToast("Could not enable notifications. Check console & OneSignal Site URL settings.", "error");
  }
}

/**
 * Pauses or resumes push delivery via OneSignal PushSubscription.optOut() / optIn().
 */
async function togglePushSubscriptionPause() {
  const OneSignal = NotificationState.oneSignalInstance;
  if (!OneSignal) return;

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
  } catch (err) {
    console.warn("Unable to toggle subscription pause:", err);
  }
}

/**
 * Tags subscriber in OneSignal with monitored location and disaster category preferences
 * so manual Dashboard campaigns can target specific districts or hazard types.
 */
async function syncUserTagsToOneSignal() {
  const OneSignal = NotificationState.oneSignalInstance;
  if (!OneSignal || !OneSignal.User || !OneSignal.User.PushSubscription || !OneSignal.User.PushSubscription.optedIn) {
    return;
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
  } catch (err) {
    console.warn("OneSignal tag sync notice:", err.message || err);
  }
}

// ==========================================
// 4. UI RENDERING & CONTROLS
// ==========================================

function openNotificationSettingsPanel() {
  const panel = document.getElementById("notify-settings-panel");
  const toggleBtn = document.getElementById("notify-settings-toggle-btn");
  if (panel) panel.hidden = false;
  if (toggleBtn) toggleBtn.setAttribute("aria-expanded", "true");
}

function updateNotificationStatusUI(customMessage = "") {
  const navBtn = document.getElementById("nav-notify-btn");
  const navLabel = document.getElementById("nav-notify-label");
  const statusBadge = document.getElementById("push-status-badge");
  const statusMsg = document.getElementById("push-status-message");
  const enableBtn = document.getElementById("enable-notifications-btn");
  const enableBtnText = document.getElementById("enable-notify-btn-text");
  const pauseBtn = document.getElementById("toggle-push-pause-btn");
  const helpNote = document.getElementById("notify-browser-help");
  const regionLabel = document.getElementById("notify-region-label");

  if (regionLabel && typeof AppState !== "undefined" && AppState.location) {
    regionLabel.textContent = AppState.location.name;
  }

  const status = NotificationState.status;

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
    if (helpNote) {
      helpNote.textContent = "Connected to OneSignal. You will receive emergency pushes even when this tab is closed.";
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
    if (helpNote) {
      helpNote.textContent =
        "To re-enable: open Browser Site Settings (lock icon next to URL) → Notifications → set to Allow, then reload.";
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
    if (helpNote) {
      helpNote.textContent = customMessage || "Use Chrome, Edge, or Firefox over HTTPS (or localhost) for Web Push.";
    }
  } else if (status === "needs_config") {
    if (navLabel) navLabel.textContent = "Setup Alerts";
    if (statusBadge) {
      statusBadge.className = "alert-badge badge-yellow";
      statusBadge.textContent = "Notifications not enabled";
    }
    if (statusMsg) {
      statusMsg.textContent =
        customMessage || "Configure your public OneSignal App ID in Settings to activate push subscriptions.";
    }
    if (enableBtn) enableBtn.disabled = false;
    if (enableBtnText) enableBtnText.textContent = "Enable Notifications";
    if (pauseBtn) pauseBtn.hidden = true;
    if (helpNote) {
      helpNote.textContent = "Waiting for OneSignal App ID. Paste your App ID above and click Save App ID.";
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
    if (helpNote) {
      helpNote.textContent = "Permission is requested only when you click Enable Notifications.";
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
  const savePrefsBtn = document.getElementById("save-notify-prefs-btn");
  const pauseBtn = document.getElementById("toggle-push-pause-btn");
  const appIdInput = document.getElementById("input-onesignal-appid");
  const saveAppIdBtn = document.getElementById("save-onesignal-appid-btn");

  renderNotifyPreferenceCheckboxes();
  if (appIdInput) appIdInput.value = getOneSignalAppId();

  if (navBtn) {
    navBtn.addEventListener("click", handleEnableNotificationsClick);
  }

  if (enableBtn) {
    enableBtn.addEventListener("click", handleEnableNotificationsClick);
  }

  if (settingsToggle && settingsPanel) {
    settingsToggle.addEventListener("click", () => {
      const willOpen = settingsPanel.hidden;
      settingsPanel.hidden = !willOpen;
      settingsToggle.setAttribute("aria-expanded", String(willOpen));
    });
  }

  if (savePrefsBtn) {
    savePrefsBtn.addEventListener("click", async () => {
      const prefs = {};
      document.querySelectorAll("[data-notify-pref]").forEach((cb) => {
        prefs[cb.getAttribute("data-notify-pref")] = cb.checked;
      });
      try {
        localStorage.setItem(NOTIFY_STORAGE.prefs, JSON.stringify(prefs));
      } catch (e) {}

      await syncUserTagsToOneSignal();
      showToast("Notification category preferences saved.", "info");
    });
  }

  if (pauseBtn) {
    pauseBtn.addEventListener("click", togglePushSubscriptionPause);
  }

  if (saveAppIdBtn && appIdInput) {
    saveAppIdBtn.addEventListener("click", () => {
      const val = appIdInput.value.trim();
      if (val) {
        localStorage.setItem(NOTIFY_STORAGE.appId, val);
        if (NotificationState.initialized) {
          showToast("OneSignal App ID updated. Reloading to apply...", "info");
          setTimeout(() => window.location.reload(), 600);
          return;
        }
        showToast("OneSignal App ID saved. Initializing push service...", "info");
        initOneSignalSDK();
      } else {
        localStorage.removeItem(NOTIFY_STORAGE.appId);
        NotificationState.status = "needs_config";
        updateNotificationStatusUI();
        showToast("Saved OneSignal App ID cleared.", "info");
      }
    });
  }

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
