/**
 * DisasterWatch - Disaster Alert & Safety Portal
 * script.js - Core Application Logic
 *
 * Plain Vanilla JavaScript (ES6+), No Frameworks, No Libraries.
 * Structured for clarity, clean error handling, and viva demonstration.
 */

// ==========================================
// 1. GLOBAL APPLICATION STATE
// ==========================================
const AppState = {
  // Current monitored coordinates (Defaults to New Delhi, India)
  location: {
    lat: 28.6139,
    lon: 77.2090,
    name: "New Delhi",
    district: "New Delhi",
    state: "Delhi",
    country: "India",
    isDetected: false,
    manualOverride: false
  },

  // Temperature unit preference: 'C' or 'F'
  unit: "C",

  // Alerts data & filtering
  alerts: [],
  alertsDataUnavailable: false,
  bannerAlertIndex: 0,
  activeFilter: "all",
  lastUpdated: null,

  // Weather data
  weatherData: null,
  weatherSource: "pending", // 'live' | 'cache' | 'offline'

  // Air Quality (AQI) data
  aqiData: null,
  aqiSource: "pending", // 'live' | 'cache' | 'offline'

  // Cached 30-day seismic history for District Report
  monthlyEarthquakes: null,

  // API Sources status tracking (online / offline / error)
  sourcesStatus: {
    usgs: "pending",
    nasa: "pending",
    gdacs: "pending",
    weather: "pending"
  },

  // Active Disaster Guide ID
  activeDisasterId: "earthquake",

  // UI state
  lastFocusedElement: null,
  isRefreshing: false,
  activeLoadRequestId: 0,

  // Auto-refresh timer reference
  autoRefreshInterval: null,
  refreshCountdownSeconds: 300 // 5 minutes
};

// ==========================================
// 2. HELPER FUNCTIONS & UTILITIES
// ==========================================

/**
 * Escapes HTML special characters to prevent XSS when inserting API strings into innerHTML.
 */
function escapeHTML(str) {
  if (str === null || str === undefined) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Validates external URLs so only http/https links are rendered in href attributes.
 */
function sanitizeURL(url, fallback = "#") {
  if (!url) return fallback;
  try {
    const parsed = new URL(url, window.location.href);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.href;
    }
  } catch (e) {}
  return fallback;
}

/**
 * Formats coordinates with proper N/S and E/W hemisphere suffixes.
 */
function formatCoordinates(lat, lon) {
  const latDir = lat >= 0 ? "N" : "S";
  const lonDir = lon >= 0 ? "E" : "W";
  return `${Math.abs(lat).toFixed(2)}° ${latDir}, ${Math.abs(lon).toFixed(2)}° ${lonDir}`;
}

/**
 * Parses forecast date strings ("YYYY-MM-DD" in local time, or fallback "Day N" labels)
 * without UTC off-by-one shifts or Invalid Date errors.
 */
function parseForecastDate(dateStr, index) {
  if (typeof dateStr === "string" && /^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    const [y, m, d] = dateStr.split("-").map(Number);
    const localDate = new Date(y, m - 1, d);
    return {
      dayName: index === 0 ? "Today" : localDate.toLocaleDateString("en-US", { weekday: "short" }),
      formattedDate: localDate.toLocaleDateString("en-US", { month: "short", day: "numeric" })
    };
  }
  const fallbackDate = new Date();
  fallbackDate.setDate(fallbackDate.getDate() + index);
  return {
    dayName: index === 0 ? "Today" : fallbackDate.toLocaleDateString("en-US", { weekday: "short" }),
    formattedDate: typeof dateStr === "string" ? dateStr : fallbackDate.toLocaleDateString("en-US", { month: "short", day: "numeric" })
  };
}

/**
 * Calculates great-circle distance between two geographic coordinates
 * using the standard Haversine formula (returns distance in km).
 */
function calculateHaversineDistance(lat1, lon1, lat2, lon2) {
  const R = 6371; // Earth's mean radius in kilometers
  const dLat = (lat2 - lat1) * (Math.PI / 180);
  const dLon = (lon2 - lon1) * (Math.PI / 180);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * (Math.PI / 180)) *
      Math.cos(lat2 * (Math.PI / 180)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

/**
 * Converts timestamp to human-friendly relative time string (e.g. "2 hours ago").
 */
function formatTimeAgo(timestamp) {
  if (!timestamp) return "Recently";
  const seconds = Math.floor((Date.now() - timestamp) / 1000);
  if (seconds < 60) return "Just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

/**
 * Maps WMO weather code (Open-Meteo) to an appropriate emoji icon and description.
 */
function interpretWeatherCode(code) {
  const codes = {
    0: { text: "Clear Sky", icon: "☀️", risky: false },
    1: { text: "Mainly Clear", icon: "🌤️", risky: false },
    2: { text: "Partly Cloudy", icon: "⛅", risky: false },
    3: { text: "Overcast", icon: "☁️", risky: false },
    45: { text: "Fog", icon: "🌫️", risky: false },
    48: { text: "Depositing Rime Fog", icon: "🌫️", risky: false },
    51: { text: "Light Drizzle", icon: "🌦️", risky: false },
    53: { text: "Moderate Drizzle", icon: "🌦️", risky: false },
    55: { text: "Dense Drizzle", icon: "🌧️", risky: false },
    61: { text: "Slight Rain", icon: "🌧️", risky: false },
    63: { text: "Moderate Rain", icon: "🌧️", risky: false },
    65: { text: "Heavy Torrential Rain", icon: "⛈️", risky: true },
    71: { text: "Slight Snow Fall", icon: "🌨️", risky: false },
    73: { text: "Moderate Snow Fall", icon: "❄️", risky: false },
    75: { text: "Heavy Snow Fall", icon: "❄️", risky: true },
    80: { text: "Slight Rain Showers", icon: "🌦️", risky: false },
    81: { text: "Moderate Showers", icon: "🌧️", risky: false },
    82: { text: "Violent Rain Showers", icon: "⛈️", risky: true },
    95: { text: "Thunderstorm", icon: "⚡", risky: true },
    96: { text: "Thunderstorm with Slight Hail", icon: "⛈️", risky: true },
    99: { text: "Severe Thunderstorm with Heavy Hail", icon: "⛈️", risky: true }
  };
  return codes[code] || { text: "Unsettled", icon: "🌥️", risky: false };
}

/**
 * Converts Celsius temperature to Fahrenheit depending on current user unit toggle.
 */
function formatTemperature(tempC) {
  if (tempC === null || tempC === undefined) return "--";
  if (AppState.unit === "F") {
    const tempF = Math.round((tempC * 9) / 5 + 32);
    return `${tempF}°F`;
  }
  return `${Math.round(tempC)}°C`;
}

/**
 * Displays a lightweight, non-intrusive toast alert message.
 */
function showToast(message, type = "info") {
  const container = document.getElementById("toast-container");
  if (!container) return;

  const toast = document.createElement("div");
  toast.className = `toast-msg ${type}`;
  const icon = type === "error" ? "⚠️" : "ℹ️";
  toast.innerHTML = `<span>${icon}</span> <span>${escapeHTML(message)}</span>`;
  container.appendChild(toast);

  // Trigger smooth slide in
  requestAnimationFrame(() => toast.classList.add("show"));

  // Auto-remove after 3.5 seconds
  setTimeout(() => {
    toast.classList.remove("show");
    setTimeout(() => toast.remove(), 350);
  }, 3500);
}

// ==========================================
// 3. GEOLOCATION & LOCATION REVERSE LOOKUP
// ==========================================

/**
 * Detects user location using browser Geolocation API with comprehensive error handling.
 * @param {boolean} manualTrigger - True when explicitly clicked by the user.
 */
async function detectUserLocation(manualTrigger = false) {
  const noteEl = document.getElementById("hero-location-note");
  const nameEl = document.getElementById("hero-location-name");
  if (manualTrigger) AppState.location.manualOverride = false;
  if (nameEl && !AppState.location.manualOverride) {
    nameEl.textContent = "Detecting current coordinates...";
  }

  if (!navigator.geolocation) {
    showToast("Geolocation is not supported by your browser.", "error");
    if (!AppState.location.manualOverride) {
      if (nameEl) nameEl.textContent = `${AppState.location.name} (Default)`;
      if (noteEl) noteEl.style.display = "block";
      loadAllData();
    }
    return;
  }

  // Set timeout and high accuracy options
  const geoOptions = {
    enableHighAccuracy: true,
    timeout: 8000,
    maximumAge: 60000
  };

  navigator.geolocation.getCurrentPosition(
    async (position) => {
      if (!manualTrigger && AppState.location.manualOverride) return;
      AppState.location.lat = position.coords.latitude;
      AppState.location.lon = position.coords.longitude;
      AppState.location.isDetected = true;

      if (noteEl) noteEl.style.display = "none";

      // Reverse geocode to find district and state name
      await reverseGeocodeLocation(AppState.location.lat, AppState.location.lon);
      showToast(`Location detected: ${AppState.location.name}`, "info");
      loadAllData();
    },
    (error) => {
      console.warn("Geolocation notice:", error.message);
      if (!manualTrigger && AppState.location.manualOverride) return;
      if (nameEl) nameEl.textContent = `${AppState.location.name} (Default Fallback)`;
      if (noteEl) {
        noteEl.innerHTML =
          "📍 Geolocation inactive (common on file:// or denied permission). Using default location. You can search any district below!";
        noteEl.style.display = "block";
      }
      showToast("Using default location (New Delhi). Use District Search to change.", "info");
      loadAllData();
    },
    geoOptions
  );
}

/**
 * Reverse geocodes coordinates using OpenStreetMap Nominatim with local caching.
 */
async function reverseGeocodeLocation(lat, lon) {
  const cacheKey = `geo_rev_${lat.toFixed(2)}_${lon.toFixed(2)}`;
  const cached = localStorage.getItem(cacheKey);
  if (cached) {
    try {
      const data = JSON.parse(cached);
      applyLocationData(data);
      return;
    } catch (e) {
      localStorage.removeItem(cacheKey);
    }
  }

  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lon}&addressdetails=1`;
    const response = await fetch(url, { headers: { "Accept-Language": "en" } });
    if (!response.ok) throw new Error("Reverse geocode failed");
    const data = await response.json();

    localStorage.setItem(cacheKey, JSON.stringify(data));
    applyLocationData(data);
  } catch (err) {
    console.warn("Reverse geocode error:", err);
    // Fallback based on coordinates
    AppState.location.name = formatCoordinates(lat, lon);
    updateLocationUI();
  }
}

/**
 * Parses and updates location metadata from Nominatim address object.
 */
function applyLocationData(data) {
  const addr = data.address || {};
  const district =
    addr.state_district || addr.county || addr.district || addr.city || addr.town || "Unknown District";
  const state = addr.state || addr.region || "";
  const country = addr.country || "India";
  const placeName = addr.city || addr.town || addr.village || district;

  AppState.location.name = `${placeName}, ${state ? state + ", " : ""}${country}`;
  AppState.location.district = district;
  AppState.location.state = state;
  AppState.location.country = country;

  updateLocationUI();
}

/**
 * Refreshes all location text elements across the page.
 */
function updateLocationUI() {
  const heroLoc = document.getElementById("hero-location-name");
  const weatherLoc = document.getElementById("weather-location-name");
  const weatherCoords = document.getElementById("weather-coords");
  const aqiLoc = document.getElementById("aqi-location-name");
  const reportTitle = document.getElementById("report-district-title");
  const reportSubtitle = document.getElementById("report-state-subtitle");
  const formattedCoords = formatCoordinates(AppState.location.lat, AppState.location.lon);

  if (heroLoc) heroLoc.textContent = AppState.location.name;
  if (weatherLoc) weatherLoc.textContent = AppState.location.name;
  if (weatherCoords) weatherCoords.textContent = formattedCoords;
  if (aqiLoc) aqiLoc.textContent = AppState.location.name;

  if (reportTitle)
    reportTitle.textContent = `${AppState.location.district} District`;
  if (reportSubtitle)
    reportSubtitle.textContent = `State: ${AppState.location.state || "N/A"}, ${AppState.location.country} | ${formattedCoords}`;
}

// ==========================================
// 4. FEATURE 1: MULTI-SOURCE LIVE DISASTER ALERTS
// ==========================================

/**
 * Recalculates alert distances against a target coordinate pair and sorts by severity/proximity.
 */
function recomputeAlertDistances(alertsList, lat, lon) {
  const updated = alertsList.map((item) => ({
    ...item,
    distanceKm: calculateHaversineDistance(lat, lon, item.lat, item.lon)
  }));
  return deduplicateAndSortAlerts(updated);
}

/**
 * Loads and aggregates alerts from USGS, NASA EONET, GDACS, and computed Weather Warnings
 * using Promise.allSettled for parallel non-blocking execution.
 */
async function loadAllAlerts(weatherForecastData = null, requestId = AppState.activeLoadRequestId) {
  const targetLat = AppState.location.lat;
  const targetLon = AppState.location.lon;

  renderAlertsSkeletons();
  updateSourceStatusDot("usgs", "pending");
  updateSourceStatusDot("nasa", "pending");
  updateSourceStatusDot("gdacs", "pending");
  updateSourceStatusDot("weather", "pending");

  const results = await Promise.allSettled([
    fetchUSGSEarthquakes(targetLat, targetLon),
    fetchNASAEonet(targetLat, targetLon),
    fetchGDACSAlerts(targetLat, targetLon),
    generateWeatherWarnings(weatherForecastData, targetLat, targetLon)
  ]);

  // Discard stale results if the user switched location while requests were in flight
  if (requestId !== AppState.activeLoadRequestId) return;

  const fetchedAlerts = [];
  let anyLiveSourceSucceeded = false;

  // 1. USGS Earthquakes
  if (results[0].status === "fulfilled" && results[0].value) {
    fetchedAlerts.push(...results[0].value);
    updateSourceStatusDot("usgs", "online");
    anyLiveSourceSucceeded = true;
  } else {
    updateSourceStatusDot("usgs", "offline");
  }

  // 2. NASA EONET
  if (results[1].status === "fulfilled" && results[1].value) {
    fetchedAlerts.push(...results[1].value);
    updateSourceStatusDot("nasa", "online");
    anyLiveSourceSucceeded = true;
  } else {
    updateSourceStatusDot("nasa", "offline");
  }

  // 3. GDACS (distinguish live empty response from CORS/network error)
  if (results[2].status === "fulfilled" && results[2].value && results[2].value.ok) {
    fetchedAlerts.push(...results[2].value.items);
    updateSourceStatusDot("gdacs", "online");
    anyLiveSourceSucceeded = true;
  } else {
    // GDACS commonly has CORS restrictions when called from browser without proxy
    updateSourceStatusDot("gdacs", "offline");
  }

  // 4. Weather Warnings computed in JS (status reflects live Open-Meteo fetch)
  if (results[3].status === "fulfilled" && results[3].value) {
    fetchedAlerts.push(...results[3].value);
    if (AppState.weatherSource === "live") {
      updateSourceStatusDot("weather", "online");
      anyLiveSourceSucceeded = true;
    } else {
      updateSourceStatusDot("weather", "offline");
    }
  } else {
    updateSourceStatusDot("weather", "offline");
  }

  // 5. Severe Air Quality Alert from live AQI consensus (AQI >= 201)
  if (AppState.aqiData && AppState.aqiSource === "live" && AppState.aqiData.consensusAqi >= 201) {
    const aqiVal = AppState.aqiData.consensusAqi;
    const cat = getAQICategoryInfo(aqiVal);
    fetchedAlerts.push({
      id: `aqi_severe_${targetLat.toFixed(1)}_${targetLon.toFixed(1)}`,
      title: `${cat.label} Air Quality Alert (US AQI ${aqiVal})`,
      type: "other",
      category: "Air Quality",
      severity: aqiVal >= 301 ? "red" : "orange",
      source: "Multi-Source AQI Consensus",
      time: "Live Reading",
      timestamp: Date.now(),
      lat: targetLat,
      lon: targetLon,
      distanceKm: 0,
      description: `${cat.advice} Primary pollutant: ${AppState.aqiData.dominantPol || "PM2.5"}.`,
      url: "#aqi"
    });
  }

  // If ALL live APIs failed, do NOT invent or present sample alerts as live emergency warnings
  if (!anyLiveSourceSucceeded && fetchedAlerts.length === 0) {
    AppState.alertsDataUnavailable = true;
    AppState.alerts = [];
    showToast("Live disaster feeds are currently unavailable. Please check your connection or retry.", "error");
  } else {
    // Deduplicate and save live feed results (including valid 0-alert states)
    AppState.alertsDataUnavailable = false;
    AppState.alerts = deduplicateAndSortAlerts(fetchedAlerts);
    try {
      localStorage.setItem("disasterwatch_alerts_cache", JSON.stringify(AppState.alerts));
    } catch (e) {
      console.warn("Storage quota exceeded", e);
    }
  }

  AppState.bannerAlertIndex = 0;
  AppState.lastUpdated = new Date();
  renderTopAlertBanner();
  renderAlertsGrid();
  updateDistrictReportAlerts();
  updateLastUpdatedText();
}

/**
 * Fetches recent earthquakes from USGS GeoJSON feed.
 * Filters earthquakes within ~500 km of user, or includes prominent regional tremors.
 */
async function fetchUSGSEarthquakes(targetLat = AppState.location.lat, targetLon = AppState.location.lon) {
  try {
    // 2.5_day or all_day feed
    const url = "https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_day.geojson";
    const res = await fetch(url);
    if (!res.ok) throw new Error(`USGS HTTP ${res.status}`);
    const data = await res.json();

    const items = [];
    const features = data.features || [];

    features.forEach((feat) => {
      const coords = feat.geometry && feat.geometry.coordinates;
      if (!coords || coords.length < 2) return;
      const lon = coords[0];
      const lat = coords[1];
      const mag = feat.properties.mag || 0;
      const place = feat.properties.place || "Unknown Location";
      const time = feat.properties.time;

      const dist = calculateHaversineDistance(targetLat, targetLon, lat, lon);

      // Primary filter: Earthquakes within ~500 km of user (or significant regional tremors if none close)
      if (dist <= 500 || (mag >= 4.5 && dist <= 1200)) {
        let severity = "yellow";
        if (mag >= 6.0) severity = "red";
        else if (mag >= 4.5) severity = "orange";
        else if (mag >= 3.0) severity = "yellow";
        else severity = "green";

        items.push({
          id: `usgs_${feat.id}`,
          title: `M ${mag.toFixed(1)} Earthquake – ${place}`,
          type: "earthquake",
          category: "Seismic",
          severity: severity,
          source: "USGS Earthquakes",
          time: formatTimeAgo(time),
          timestamp: time,
          lat: lat,
          lon: lon,
          distanceKm: dist,
          description: `Tectonic event registered at a focal depth of ${coords[2] || 10} km. Monitored by the USGS National Earthquake Information Center.`,
          url: feat.properties.url || "https://earthquake.usgs.gov/"
        });
      }
    });

    return items;
  } catch (err) {
    console.warn("USGS API fetch error:", err.message);
    throw err;
  }
}

/**
 * Extracts a [lon, lat] pair from NASA EONET Point, MultiPoint, or Polygon coordinates.
 */
function extractEonetCoordinates(geometry) {
  if (!geometry || !geometry.coordinates) return null;
  const { type, coordinates } = geometry;

  let lon;
  let lat;
  if (type === "Polygon" && Array.isArray(coordinates[0]) && Array.isArray(coordinates[0][0])) {
    const ring = coordinates[0];
    let sumLon = 0;
    let sumLat = 0;
    let count = 0;
    ring.forEach((pt) => {
      if (Array.isArray(pt) && typeof pt[0] === "number" && typeof pt[1] === "number") {
        sumLon += pt[0];
        sumLat += pt[1];
        count++;
      }
    });
    if (count === 0) return null;
    lon = sumLon / count;
    lat = sumLat / count;
  } else if (Array.isArray(coordinates[0])) {
    lon = coordinates[0][0];
    lat = coordinates[0][1];
  } else {
    lon = coordinates[0];
    lat = coordinates[1];
  }

  if (!Number.isFinite(lon) || !Number.isFinite(lat)) return null;
  return { lon, lat };
}

/**
 * Fetches open natural hazard events from NASA EONET v3.
 */
async function fetchNASAEonet(targetLat = AppState.location.lat, targetLon = AppState.location.lon) {
  try {
    const url = "https://eonet.gsfc.nasa.gov/api/v3/events?status=open&limit=60";
    const res = await fetch(url);
    if (!res.ok) throw new Error(`NASA EONET HTTP ${res.status}`);
    const data = await res.json();

    const items = [];
    const events = data.events || [];

    events.forEach((ev) => {
      if (!ev.geometry || ev.geometry.length === 0) return;
      const latestGeo = ev.geometry[ev.geometry.length - 1];
      const extracted = extractEonetCoordinates(latestGeo);
      if (!extracted) return;

      const { lon, lat } = extracted;
      const dist = calculateHaversineDistance(targetLat, targetLon, lat, lon);
      if (!Number.isFinite(dist)) return;

      // Map category ID
      const cat = (ev.categories && ev.categories[0] && ev.categories[0].title) || "Hazard";
      let type = "other";
      const catLower = cat.toLowerCase();
      if (catLower.includes("wildfire") || catLower.includes("fire")) type = "fire";
      else if (catLower.includes("storm") || catLower.includes("cyclone")) type = "storm";
      else if (catLower.includes("flood") || catLower.includes("water")) type = "flood";
      else if (catLower.includes("volcano")) type = "earthquake";

      // Filter events within 4000 km for regional alerts
      if (dist <= 4000) {
        items.push({
          id: `nasa_${ev.id}`,
          title: ev.title,
          type: type,
          category: cat,
          severity: dist < 500 ? "red" : dist < 1500 ? "orange" : "yellow",
          source: "NASA EONET v3",
          time: formatTimeAgo(new Date(latestGeo.date).getTime()),
          timestamp: new Date(latestGeo.date).getTime(),
          lat: lat,
          lon: lon,
          distanceKm: dist,
          description: `Identified by satellite imagery and natural hazard monitoring platforms under NASA's Earth Science Division.`,
          url: ev.sources && ev.sources[0] ? ev.sources[0].url : "https://eonet.gsfc.nasa.gov/"
        });
      }
    });

    return items;
  } catch (err) {
    console.warn("NASA EONET fetch error:", err.message);
    throw err;
  }
}

/**
 * Attempts to fetch GDACS global alerts (or handles CORS failure safely).
 */
async function fetchGDACSAlerts(targetLat = AppState.location.lat, targetLon = AppState.location.lon) {
  try {
    // GDACS public GeoJSON
    const url = "https://www.gdacs.org/datareport/resources/GDACS/all.geojson";
    const res = await fetch(url, { mode: "cors" });
    if (!res.ok) throw new Error(`GDACS HTTP ${res.status}`);
    const data = await res.json();

    const items = [];
    const features = data.features || [];

    features.forEach((f) => {
      const p = f.properties || {};
      const coords = f.geometry && f.geometry.coordinates;
      if (!coords) return;
      const lon = coords[0];
      const lat = coords[1];

      const dist = calculateHaversineDistance(targetLat, targetLon, lat, lon);

      let type = "other";
      const eventType = (p.eventtype || "").toLowerCase();
      if (eventType.includes("eq")) type = "earthquake";
      else if (eventType.includes("fl")) type = "flood";
      else if (eventType.includes("tc")) type = "storm";
      else if (eventType.includes("dr")) type = "drought";
      else if (eventType.includes("wf")) type = "fire";

      let severity = "yellow";
      const alertLevel = (p.alertlevel || "").toLowerCase();
      if (alertLevel.includes("red")) severity = "red";
      else if (alertLevel.includes("orange")) severity = "orange";
      else if (alertLevel.includes("green")) severity = "green";

      if (dist <= 3000) {
        items.push({
          id: `gdacs_${p.eventid || Math.random()}`,
          title: p.name || `${p.eventname || "Disaster"} Alert`,
          type: type,
          category: "Multi-Hazard",
          severity: severity,
          source: "GDACS Global System",
          time: formatTimeAgo(new Date(p.todate || Date.now()).getTime()),
          timestamp: new Date(p.todate || Date.now()).getTime(),
          lat: lat,
          lon: lon,
          distanceKm: dist,
          description: p.description || "Monitored by Global Disaster Alert and Coordination System (UN & EC).",
          url: p.url && p.url.report ? p.url.report : "https://www.gdacs.org/"
        });
      }
    });

    return { items, ok: true };
  } catch (err) {
    // GDACS often triggers CORS on client-side browsers. This is expected and caught gracefully.
    console.info("GDACS CORS or network limitation handled cleanly.");
    return { items: [], ok: false };
  }
}

/**
 * Computes localized weather disaster warnings from the Open-Meteo forecast data.
 * Checks for heavy rainfall (>40mm), gale wind (>50km/h), extreme heat (>40°C), and thunderstorms.
 */
async function generateWeatherWarnings(weather, targetLat = AppState.location.lat, targetLon = AppState.location.lon) {
  if (!weather || !weather.daily || AppState.weatherSource === "offline") return [];

  const warnings = [];
  const daily = weather.daily;

  for (let i = 0; i < Math.min(daily.time.length, 3); i++) {
    const dateStr = daily.time[i];
    const { formattedDate } = parseForecastDate(dateStr, i);
    const timeLabel = i === 0 ? "Today" : `Expected ${formattedDate}`;
    const rain = daily.precipitation_sum ? daily.precipitation_sum[i] : 0;
    const maxWind = daily.wind_speed_10m_max ? daily.wind_speed_10m_max[i] : 0;
    const maxTemp = daily.temperature_2m_max ? daily.temperature_2m_max[i] : 0;
    const minTemp = daily.temperature_2m_min ? daily.temperature_2m_min[i] : 20;
    const code = daily.weather_code ? daily.weather_code[i] : 0;

    // 1. Extreme Rain / Flash Flood Risk
    if (rain >= 35) {
      warnings.push({
        id: `weather_rain_${dateStr}`,
        title: `Heavy Rainfall & Flash Flood Risk (${rain.toFixed(1)} mm)`,
        type: "flood",
        category: "Hydro-Meteorological",
        severity: rain >= 60 ? "red" : "orange",
        source: "Open-Meteo Risk Warning",
        time: timeLabel,
        timestamp: Date.now() + i * 86400000,
        lat: targetLat,
        lon: targetLon,
        distanceKm: 0,
        description: `Atmospheric models predict significant accumulated rainfall (${rain.toFixed(1)} mm) capable of overwhelming local storm drainage, inundating low-lying roads, and triggering flash flooding.`,
        url: "https://open-meteo.com/"
      });
    }

    // 2. High Wind / Gale Warning
    if (maxWind >= 50) {
      warnings.push({
        id: `weather_wind_${dateStr}`,
        title: `High Wind & Gale Warning (${Math.round(maxWind)} km/h)`,
        type: "storm",
        category: "Severe Weather",
        severity: maxWind >= 75 ? "red" : "orange",
        source: "Open-Meteo Risk Warning",
        time: timeLabel,
        timestamp: Date.now() + i * 86400000,
        lat: targetLat,
        lon: targetLon,
        distanceKm: 0,
        description: `Dangerous wind gusts reaching up to ${Math.round(maxWind)} km/h can dislodge loose roof sheets, topple aged trees, and snap vulnerable utility electrical wires.`,
        url: "https://open-meteo.com/"
      });
    }

    // 3. Extreme Heatwave Warning
    if (maxTemp >= 40) {
      warnings.push({
        id: `weather_heat_${dateStr}`,
        title: `Severe Heatwave Warning (${Math.round(maxTemp)}°C)`,
        type: "other",
        category: "Extreme Temperature",
        severity: maxTemp >= 44 ? "red" : "orange",
        source: "Open-Meteo Risk Warning",
        time: timeLabel,
        timestamp: Date.now() + i * 86400000,
        lat: targetLat,
        lon: targetLon,
        distanceKm: 0,
        description: `Excessive surface temperatures exceeding ${Math.round(maxTemp)}°C pose severe clinical risks of dehydration, heat cramps, and fatal heat stroke. Limit outdoor exposure between 11 AM and 4 PM.`,
        url: "https://open-meteo.com/"
      });
    }

    // 4. Extreme Cold Wave Warning
    if (minTemp <= 5) {
      warnings.push({
        id: `weather_cold_${dateStr}`,
        title: `Severe Cold Wave Warning (${Math.round(minTemp)}°C)`,
        type: "other",
        category: "Extreme Temperature",
        severity: minTemp <= 2 ? "red" : "orange",
        source: "Open-Meteo Risk Warning",
        time: timeLabel,
        timestamp: Date.now() + i * 86400000,
        lat: targetLat,
        lon: targetLon,
        distanceKm: 0,
        description: `Sub-zero or acute chill temperatures dropping to ${Math.round(minTemp)}°C present acute hypothermia and frostbite risks to exposed populations. Wear layered thermal insulation.`,
        url: "https://open-meteo.com/"
      });
    }

    // 5. Severe Thunderstorm Warning
    if ([95, 96, 99].includes(code)) {
      warnings.push({
        id: `weather_ts_${dateStr}`,
        title: `Severe Thunderstorm & Lightning Warning`,
        type: "storm",
        category: "Atmospheric Hazard",
        severity: "orange",
        source: "Open-Meteo Risk Warning",
        time: timeLabel,
        timestamp: Date.now() + i * 86400000,
        lat: targetLat,
        lon: targetLon,
        distanceKm: 0,
        description: `Active convective cells capable of generating high-frequency cloud-to-ground lightning discharges, sudden squall winds, and localized hail. Seek indoor shelter.`,
        url: "https://open-meteo.com/"
      });
    }
  }

  return warnings;
}

/**
 * Deduplicates and sorts alerts by severity (Red > Orange > Yellow > Green)
 * and then by distance and time.
 */
function deduplicateAndSortAlerts(alertsList) {
  const seen = new Set();
  const filtered = [];

  alertsList.forEach((alert) => {
    // Preserve distinct multi-day/category weather warnings while deduplicating overlapping geo alerts
    const signature =
      alert.id && alert.id.startsWith("weather_")
        ? alert.id
        : `${alert.type}_${alert.category || ""}_${Math.round(alert.lat * 10)}_${Math.round(alert.lon * 10)}`;
    if (!seen.has(signature)) {
      seen.add(signature);
      filtered.push(alert);
    }
  });

  const severityWeight = { red: 4, orange: 3, yellow: 2, green: 1 };

  filtered.sort((a, b) => {
    const weightDiff = (severityWeight[b.severity] || 0) - (severityWeight[a.severity] || 0);
    if (weightDiff !== 0) return weightDiff;
    return a.distanceKm - b.distanceKm;
  });

  return filtered;
}

/**
 * Updates status indicator dots (USGS, NASA, GDACS, Weather).
 */
function updateSourceStatusDot(sourceId, status) {
  AppState.sourcesStatus[sourceId] = status;
  const dot = document.getElementById(`dot-${sourceId}`);
  if (!dot) return;

  dot.className = "dot";
  if (status === "online") dot.classList.add("dot-online");
  else if (status === "offline") dot.classList.add("dot-offline");
  else dot.classList.add("dot-pending");
}

/**
 * Renders skeleton cards while alerts are fetching.
 */
function renderAlertsSkeletons() {
  const grid = document.getElementById("alerts-grid");
  if (!grid) return;

  let html = "";
  for (let i = 0; i < 4; i++) {
    html += `
      <div class="alert-card skeleton alert-card-skeleton">
        <div class="skeleton-line" style="height: 24px; width: 60%;"></div>
        <div class="skeleton-line" style="height: 16px; width: 90%;"></div>
        <div class="skeleton-line" style="height: 16px; width: 75%;"></div>
      </div>
    `;
  }
  grid.innerHTML = html;
}

/**
 * Maps an alert object to the matching DISASTER_GUIDES id and opens that guide.
 */
function mapAlertToGuideId(alert) {
  if (!alert) return "earthquake";
  const titleLower = (alert.title || "").toLowerCase();
  const catLower = (alert.category || "").toLowerCase();

  if (alert.type === "earthquake") return "earthquake";
  if (alert.type === "flood") return "flood";
  if (alert.type === "fire") return "wildfire";
  if (alert.type === "drought") return "drought";
  if (titleLower.includes("landslide") || catLower.includes("landslide")) return "landslide";
  if (titleLower.includes("tsunami")) return "tsunami";
  if (titleLower.includes("heat")) return "heatwave";
  if (alert.type === "storm" || titleLower.includes("cyclone") || titleLower.includes("hurricane")) return "cyclone";
  return "earthquake";
}

function openGuidanceForAlert(alert) {
  const guideId = mapAlertToGuideId(alert);
  const tabsWrapper = document.getElementById("disaster-tabs-wrapper");
  if (tabsWrapper) {
    tabsWrapper.querySelectorAll(".disaster-tab-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.getAttribute("data-disaster-id") === guideId);
    });
  }
  loadDisasterGuide(guideId);

  // Open Phase 2 (During Disaster) for immediate safety response
  document.querySelectorAll(".accordion-item").forEach((item) => {
    const isDuring = item.id === "accordion-during";
    item.classList.toggle("open", isDuring);
    const header = item.querySelector(".accordion-header");
    if (header) header.setAttribute("aria-expanded", String(isDuring));
  });

  const guidanceSec = document.getElementById("guidance");
  if (guidanceSec) guidanceSec.scrollIntoView({ behavior: "smooth" });
}

/**
 * Renders the automatic top emergency alert banner with multi-alert browsing,
 * normal status when clear, and explicit data-unavailable state when APIs fail.
 */
function renderTopAlertBanner() {
  const banner = document.getElementById("top-alert-banner");
  const badge = document.getElementById("banner-severity-badge");
  const updatedEl = document.getElementById("banner-updated-text");
  const titleEl = document.getElementById("banner-title");
  const locEl = document.getElementById("banner-location");
  const descEl = document.getElementById("banner-description");
  const actionsEl = document.getElementById("banner-actions");
  if (!banner || !badge || !titleEl || !descEl || !actionsEl) return;

  const updatedTimeStr = AppState.lastUpdated
    ? `Updated ${AppState.lastUpdated.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`
    : "Updating...";

  if (AppState.alertsDataUnavailable) {
    banner.className = "emergency-alert-banner banner-unavailable";
    badge.className = "alert-badge badge-yellow";
    badge.textContent = "⚠️ Live Feed Unavailable";
    if (updatedEl) updatedEl.textContent = updatedTimeStr;
    titleEl.textContent = "Live Disaster Alert Data Currently Unavailable";
    if (locEl) locEl.textContent = `Monitoring Location: ${AppState.location.name}`;
    descEl.textContent =
      "Could not reach USGS, NASA EONET, GDACS, or Open-Meteo feeds. No alerts are shown without verified live data. Please retry or check official portals below.";
    actionsEl.innerHTML = `
      <div class="banner-cta-row">
        <button type="button" id="banner-retry-btn" class="btn btn-primary btn-sm">🔄 Retry Live Feeds</button>
        <a href="https://sachet.ndma.gov.in/" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm">NDMA SACHET ↗</a>
      </div>
    `;
    const retryBtn = document.getElementById("banner-retry-btn");
    if (retryBtn) retryBtn.addEventListener("click", () => loadAllData());
    return;
  }

  if (!AppState.alerts || AppState.alerts.length === 0) {
    banner.className = "emergency-alert-banner banner-normal";
    badge.className = "alert-badge badge-green";
    badge.textContent = "🛡️ Normal Status – All Clear";
    if (updatedEl) updatedEl.textContent = updatedTimeStr;
    titleEl.textContent = `No Active Disaster Warnings Detected Near ${AppState.location.district}`;
    if (locEl) locEl.textContent = `Monitored Region: ${AppState.location.name}`;
    descEl.textContent =
      "Connected agencies (USGS Earthquakes, NASA EONET, and Open-Meteo risk models) currently report no active severe hazards for your monitored region.";
    actionsEl.innerHTML = `
      <div class="banner-cta-row">
        <a href="#guidance" class="btn btn-outline btn-sm">View Preparedness Guides</a>
      </div>
    `;
    return;
  }

  const total = AppState.alerts.length;
  if (AppState.bannerAlertIndex >= total || AppState.bannerAlertIndex < 0) {
    AppState.bannerAlertIndex = 0;
  }
  const alert = AppState.alerts[AppState.bannerAlertIndex];

  const sevConfig = {
    red: {
      bannerClass: "banner-critical",
      badgeClass: "badge-red",
      label: "🚨 EMERGENCY ALERT – CRITICAL SEVERITY"
    },
    orange: {
      bannerClass: "banner-high",
      badgeClass: "badge-orange",
      label: "⚠️ EMERGENCY ALERT – HIGH SEVERITY"
    },
    yellow: {
      bannerClass: "banner-moderate",
      badgeClass: "badge-yellow",
      label: "⚡ ADVISORY – MODERATE SEVERITY"
    },
    green: {
      bannerClass: "banner-low",
      badgeClass: "badge-blue",
      label: "ℹ️ INFORMATIONAL – LOW SEVERITY"
    },
    blue: {
      bannerClass: "banner-low",
      badgeClass: "badge-blue",
      label: "ℹ️ INFORMATIONAL – LOW SEVERITY"
    }
  };

  const cfg = sevConfig[alert.severity] || sevConfig.yellow;
  banner.className = `emergency-alert-banner ${cfg.bannerClass}`;
  badge.className = `alert-badge ${cfg.badgeClass}`;
  badge.textContent = cfg.label;
  if (updatedEl) updatedEl.textContent = `${alert.source} • ${alert.time} • ${updatedTimeStr}`;
  titleEl.textContent = alert.title;
  if (locEl) {
    const distText = alert.distanceKm === 0 ? `At ${AppState.location.name}` : `${alert.distanceKm} km from ${AppState.location.district}`;
    locEl.textContent = `📍 ${distText} (${alert.category})`;
  }
  descEl.textContent = alert.description;

  const pagerHtml =
    total > 1
      ? `
      <div class="banner-pager-row">
        <button type="button" id="banner-prev-btn" class="btn btn-outline btn-sm" aria-label="Previous active alert">◀ Prev</button>
        <span class="banner-pager-count">Alert ${AppState.bannerAlertIndex + 1} of ${total}</span>
        <button type="button" id="banner-next-btn" class="btn btn-outline btn-sm" aria-label="Next active alert">Next ▶</button>
      </div>
    `
      : "";

  actionsEl.innerHTML = `
    <div class="banner-cta-row">
      <button type="button" id="banner-safety-btn" class="btn btn-primary btn-sm">View Safety Instructions</button>
      <a href="${sanitizeURL(alert.url, "#alerts")}" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm">Source Details ↗</a>
    </div>
    ${pagerHtml}
  `;

  const safetyBtn = document.getElementById("banner-safety-btn");
  if (safetyBtn) safetyBtn.addEventListener("click", () => openGuidanceForAlert(alert));

  const prevBtn = document.getElementById("banner-prev-btn");
  if (prevBtn) {
    prevBtn.addEventListener("click", () => {
      AppState.bannerAlertIndex = (AppState.bannerAlertIndex - 1 + total) % total;
      renderTopAlertBanner();
    });
  }

  const nextBtn = document.getElementById("banner-next-btn");
  if (nextBtn) {
    nextBtn.addEventListener("click", () => {
      AppState.bannerAlertIndex = (AppState.bannerAlertIndex + 1) % total;
      renderTopAlertBanner();
    });
  }
}

/**
 * Renders the processed alerts list into the DOM with filter applied.
 */
function renderAlertsGrid() {
  const grid = document.getElementById("alerts-grid");
  if (!grid) return;

  if (AppState.alertsDataUnavailable) {
    grid.innerHTML = `
      <div class="card" style="grid-column: 1 / -1; text-align: center; padding: 42px 20px;">
        <div style="font-size: 2.8rem; margin-bottom: 10px;">📡</div>
        <h3 style="font-size: 1.2rem; font-weight: 700; margin-bottom: 8px;">Live Disaster Feeds Unavailable</h3>
        <p style="color: var(--text-muted); max-width: 540px; margin: 0 auto 16px;">
          Unable to connect to USGS, NASA EONET, GDACS, or Open-Meteo right now. Verify your internet connection or consult official government portals below.
        </p>
        <button type="button" id="alerts-grid-retry-btn" class="btn btn-primary btn-sm">🔄 Retry Live Feeds</button>
      </div>
    `;
    const retryBtn = document.getElementById("alerts-grid-retry-btn");
    if (retryBtn) retryBtn.addEventListener("click", () => loadAllData());
    return;
  }

  const currentFilter = AppState.activeFilter;
  const primaryTypes = ["earthquake", "flood", "storm", "fire", "drought"];
  const filtered = AppState.alerts.filter((alert) => {
    if (currentFilter === "all") return true;
    if (currentFilter === "other") {
      return alert.type === "other" || !primaryTypes.includes(alert.type);
    }
    return alert.type === currentFilter;
  });

  if (filtered.length === 0) {
    grid.innerHTML = `
      <div class="card" style="grid-column: 1 / -1; text-align: center; padding: 44px 20px;">
        <div style="font-size: 2.8rem; margin-bottom: 12px;">🛡️</div>
        <h3 style="font-size: 1.2rem; font-weight: 700; margin-bottom: 6px;">No Active Alerts Detected</h3>
        <p style="color: var(--text-muted); max-width: 500px; margin: 0 auto;">
          No active natural disaster events match your selected filter for this region. Connected feeds currently report normal status.
        </p>
      </div>
    `;
    return;
  }

  const disasterIcons = {
    earthquake: "🌋",
    flood: "🌊",
    storm: "🌀",
    fire: "🔥",
    drought: "🌾",
    other: "⚠️"
  };

  const badgeClasses = {
    red: "badge-red",
    orange: "badge-orange",
    yellow: "badge-yellow",
    green: "badge-blue",
    blue: "badge-blue"
  };

  const severityLabels = {
    red: "CRITICAL",
    orange: "HIGH",
    yellow: "MODERATE",
    green: "LOW",
    blue: "LOW"
  };

  grid.innerHTML = filtered
    .map((alert) => {
      const icon = disasterIcons[alert.type] || "⚠️";
      const badgeClass = badgeClasses[alert.severity] || "badge-yellow";
      const cardBorderClass = `sev-${alert.severity === "green" ? "blue" : alert.severity || "yellow"}`;
      const safeTitle = escapeHTML(alert.title);
      const safeDesc = escapeHTML(alert.description);
      const safeSource = escapeHTML(alert.source);
      const safeTime = escapeHTML(alert.time);
      const safeUrl = sanitizeURL(alert.url, "#alerts");
      const sevLabel = escapeHTML(severityLabels[alert.severity] || "ALERT");

      return `
        <article class="alert-card ${cardBorderClass}" role="article">
          <div>
            <div class="alert-card-header">
              <span class="alert-badge ${badgeClass}">
                ● ${sevLabel}
              </span>
              <div class="alert-meta-top">
                <span>📍 ${alert.distanceKm === 0 ? "At Location" : `${alert.distanceKm} km away`}</span>
                <span>•</span>
                <span>${safeTime}</span>
              </div>
            </div>

            <h3 class="alert-card-title">
              <span aria-hidden="true">${icon}</span> ${safeTitle}
            </h3>

            <p class="alert-card-body">
              ${safeDesc}
            </p>
          </div>

          <div class="alert-card-footer">
            <span class="alert-source-tag">${safeSource}</span>
            <a href="${safeUrl}" target="_blank" rel="noopener noreferrer" style="font-weight: 600; font-size: 0.8rem;">
              Agency Report ↗
            </a>
          </div>
        </article>
      `;
    })
    .join("");
}

// ==========================================
// 5. FEATURE 2: 7-DAY WEATHER FORECAST & SVG CHART
// ==========================================

/**
 * Fetches 7-day meteorological forecast from Open-Meteo free API (No key needed).
 */
async function loadWeatherForecast(lat = AppState.location.lat, lon = AppState.location.lon, requestId = AppState.activeLoadRequestId) {
  const cacheKey = `disasterwatch_weather_cache_${lat.toFixed(1)}_${lon.toFixed(1)}`;

  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_speed_10m_max&timezone=auto`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Weather HTTP ${res.status}`);
    const data = await res.json();

    if (requestId !== AppState.activeLoadRequestId) return data;

    AppState.weatherData = data;
    AppState.weatherSource = "live";
    try {
      localStorage.setItem(cacheKey, JSON.stringify(data));
    } catch (e) {}

    renderWeatherUI(data);
    return data;
  } catch (err) {
    console.warn("Open-Meteo API fetch issue:", err.message);
    if (requestId !== AppState.activeLoadRequestId) return null;

    // Fallback to location-specific cache or static offline sample data
    const cached = localStorage.getItem(cacheKey);
    if (cached) {
      AppState.weatherData = JSON.parse(cached);
      AppState.weatherSource = "cache";
      renderWeatherUI(AppState.weatherData);
      return AppState.weatherData;
    } else {
      AppState.weatherData = OFFLINE_SAMPLE_DATA.weather;
      AppState.weatherSource = "offline";
      renderWeatherUI(AppState.weatherData);
      return AppState.weatherData;
    }
  }
}

/**
 * Updates all weather elements, horizontally scrollable cards, and SVG rainfall chart.
 */
function renderWeatherUI(weather) {
  if (!weather || !weather.current || !weather.daily) return;

  const current = weather.current;
  const daily = weather.daily;

  // 1. Current Conditions Card
  const tempEl = document.getElementById("weather-current-temp");
  const descEl = document.getElementById("weather-condition-desc");
  const iconEl = document.getElementById("weather-current-icon");
  const feelsEl = document.getElementById("metric-feels-like");
  const humidEl = document.getElementById("metric-humidity");
  const windEl = document.getElementById("metric-wind");
  const rainEl = document.getElementById("metric-rain");
  const riskBadge = document.getElementById("weather-risk-indicator");
  const statusNote = document.getElementById("weather-data-status");

  if (statusNote) {
    if (AppState.weatherSource === "offline") {
      statusNote.textContent = "⚠️ Offline mode: showing sample forecast data";
      statusNote.hidden = false;
    } else if (AppState.weatherSource === "cache") {
      statusNote.textContent = "⚠️ Live weather unreachable: showing cached forecast";
      statusNote.hidden = false;
    } else {
      statusNote.textContent = "";
      statusNote.hidden = true;
    }
  }

  const wInfo = interpretWeatherCode(current.weather_code);

  if (tempEl) tempEl.textContent = formatTemperature(current.temperature_2m);
  if (descEl) descEl.textContent = wInfo.text;
  if (iconEl) iconEl.textContent = wInfo.icon;
  if (feelsEl) feelsEl.textContent = formatTemperature(current.apparent_temperature);
  if (humidEl) humidEl.textContent = `${current.relative_humidity_2m}%`;
  if (windEl) windEl.textContent = `${Math.round(current.wind_speed_10m)} km/h`;
  if (rainEl) rainEl.textContent = `${current.precipitation.toFixed(1)} mm`;

  // Risk Flagging on Current Weather
  if (riskBadge) {
    if (current.wind_speed_10m >= 50 || current.precipitation >= 25 || wInfo.risky) {
      riskBadge.className = "alert-badge badge-red";
      riskBadge.textContent = "⚠️ High Risk Weather";
    } else if (current.wind_speed_10m >= 35 || current.precipitation >= 10) {
      riskBadge.className = "alert-badge badge-orange";
      riskBadge.textContent = "⚡ Moderate Weather";
    } else {
      riskBadge.className = "alert-badge badge-green";
      riskBadge.textContent = "🛡️ Normal Weather";
    }
  }

  // 2. 7-Day Scrollable Daily Forecast Cards
  const cardsContainer = document.getElementById("forecast-cards-container");
  if (cardsContainer) {
    const dayCount = Math.min(daily.time.length, 7);
    let cardsHtml = "";

    for (let i = 0; i < dayCount; i++) {
      const dateStr = daily.time[i];
      const { dayName, formattedDate } = parseForecastDate(dateStr, i);

      const code = daily.weather_code[i];
      const dayInfo = interpretWeatherCode(code);
      const maxTemp = daily.temperature_2m_max[i];
      const minTemp = daily.temperature_2m_min[i];
      const rainSum = daily.precipitation_sum ? daily.precipitation_sum[i] : 0;
      const rainProb = daily.precipitation_probability_max ? daily.precipitation_probability_max[i] : 0;
      const windMax = daily.wind_speed_10m_max ? daily.wind_speed_10m_max[i] : 0;

      // Identify risky day (heavy rain, strong wind, or thunderstorm)
      const isRisky = rainSum >= 25 || windMax >= 45 || dayInfo.risky;

      cardsHtml += `
        <div class="forecast-card ${isRisky ? "risky-weather" : ""}">
          <div>
            <div class="forecast-day-name">${dayName}</div>
            <div class="forecast-date">${formattedDate}</div>
            <div class="forecast-icon" title="${dayInfo.text}">${dayInfo.icon}</div>
          </div>

          <div class="forecast-temps">
            <span class="temp-max">${formatTemperature(maxTemp)}</span>
            <span class="temp-min">${formatTemperature(minTemp)}</span>
          </div>

          <div>
            <div class="forecast-rain-pill" title="Rainfall Amount">
              💧 ${rainSum.toFixed(1)} mm
            </div>
            ${
              isRisky
                ? `<div class="risk-tag" style="margin-top: 6px;">⚠️ Warning</div>`
                : `<div style="font-size: 0.72rem; color: var(--text-light); margin-top: 6px;">${rainProb}% rain</div>`
            }
          </div>
        </div>
      `;
    }

    cardsContainer.innerHTML = cardsHtml;
  }

  // 3. Pure SVG Rainfall Bar Chart
  renderRainfallSVGChart(daily);
}

/**
 * Builds a dynamic inline SVG Bar Chart of 7-day rainfall totals.
 * Pure SVG, zero external chart library. Accessible and crisp on all displays.
 */
function renderRainfallSVGChart(daily) {
  const chartBox = document.getElementById("svg-chart-container");
  if (!chartBox || !daily.precipitation_sum) return;

  const days = Math.min(daily.time.length, 7);
  const rainData = [];

  let maxRain = 10; // minimum chart ceiling
  for (let i = 0; i < days; i++) {
    const rain = daily.precipitation_sum[i] || 0;
    const { dayName } = parseForecastDate(daily.time[i], i);
    if (rain > maxRain) maxRain = rain;
    rainData.push({ label: dayName, val: rain });
  }

  // SVG dimensions
  const svgWidth = 600;
  const svgHeight = 160;
  const paddingBottom = 30;
  const paddingTop = 25;
  const chartAreaHeight = svgHeight - paddingBottom - paddingTop;
  const colWidth = svgWidth / days;
  const barWidth = Math.min(colWidth * 0.55, 38);

  let barsSvg = "";
  let labelsSvg = "";

  rainData.forEach((item, idx) => {
    const xCenter = idx * colWidth + colWidth / 2;
    const barX = xCenter - barWidth / 2;
    const barH = Math.max(0, (item.val / maxRain) * chartAreaHeight);
    const barY = svgHeight - paddingBottom - barH;

    // Highlight risky rain (>= 20mm) in orange/red, normal in palette deep teal
    const barColor = item.val >= 35 ? "#dc2626" : item.val >= 20 ? "#ea580c" : "#34908B";

    barsSvg += `
      <g class="chart-bar-group">
        <rect
          x="${barX}"
          y="${barY}"
          width="${barWidth}"
          height="${barH}"
          rx="4"
          fill="${barColor}"
          opacity="0.9"
        >
          <title>${item.label}: ${item.val.toFixed(1)} mm precipitation</title>
        </rect>
        <text
          x="${xCenter}"
          y="${barY - 6}"
          text-anchor="middle"
          font-size="11"
          font-weight="700"
          fill="var(--text-main)"
        >
          ${item.val > 0 ? item.val.toFixed(1) : "0"}
        </text>
      </g>
    `;

    labelsSvg += `
      <text
        x="${xCenter}"
        y="${svgHeight - 10}"
        text-anchor="middle"
        font-size="12"
        font-weight="600"
        fill="var(--text-muted)"
      >
        ${item.label}
      </text>
    `;
  });

  const svgContent = `
    <svg viewBox="0 0 ${svgWidth} ${svgHeight}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="7-Day Rainfall Bar Chart">
      <!-- Background Guide Lines -->
      <line x1="10" y1="${svgHeight - paddingBottom}" x2="${svgWidth - 10}" y2="${svgHeight - paddingBottom}" stroke="var(--border-subtle)" stroke-width="1.5" />
      <line x1="10" y1="${paddingTop}" x2="${svgWidth - 10}" y2="${paddingTop}" stroke="var(--border-subtle)" stroke-dasharray="3 3" stroke-width="1" />
      ${barsSvg}
      ${labelsSvg}
    </svg>
  `;

  chartBox.innerHTML = svgContent;
}

// ==========================================
// 5B. FEATURE 2B: MULTI-SOURCE AQI METER
// ==========================================

const AQI_KEYS_STORAGE = "disasterwatch_aqi_keys";

/**
 * Retrieves saved API keys from localStorage merged with optional AQI_API_CONFIG defaults.
 */
function getAQIKeys() {
  const defaults = typeof AQI_API_CONFIG !== "undefined" ? AQI_API_CONFIG : { waqiToken: "", openWeatherKey: "" };
  try {
    const saved = JSON.parse(localStorage.getItem(AQI_KEYS_STORAGE) || "{}");
    return {
      waqiToken: (saved.waqiToken ?? defaults.waqiToken ?? "").trim(),
      openWeatherKey: (saved.openWeatherKey ?? defaults.openWeatherKey ?? "").trim()
    };
  } catch (e) {
    return {
      waqiToken: (defaults.waqiToken || "").trim(),
      openWeatherKey: (defaults.openWeatherKey || "").trim()
    };
  }
}

/**
 * Initializes the AQI API Keys settings drawer and button handlers.
 */
function initAQISection() {
  const toggleBtn = document.getElementById("toggle-aqi-keys-btn");
  const panel = document.getElementById("aqi-keys-panel");
  const waqiInput = document.getElementById("input-waqi-key");
  const owmInput = document.getElementById("input-owm-key");
  const saveBtn = document.getElementById("save-aqi-keys-btn");
  const clearBtn = document.getElementById("clear-aqi-keys-btn");

  const currentKeys = getAQIKeys();
  if (waqiInput) waqiInput.value = currentKeys.waqiToken;
  if (owmInput) owmInput.value = currentKeys.openWeatherKey;

  if (toggleBtn && panel) {
    toggleBtn.addEventListener("click", () => {
      const willOpen = panel.hidden;
      panel.hidden = !willOpen;
      toggleBtn.setAttribute("aria-expanded", String(willOpen));
    });
  }

  if (saveBtn) {
    saveBtn.addEventListener("click", async () => {
      const nextKeys = {
        waqiToken: waqiInput ? waqiInput.value.trim() : "",
        openWeatherKey: owmInput ? owmInput.value.trim() : ""
      };
      try {
        localStorage.setItem(AQI_KEYS_STORAGE, JSON.stringify(nextKeys));
      } catch (e) {}

      if (panel) panel.hidden = true;
      if (toggleBtn) toggleBtn.setAttribute("aria-expanded", "false");
      showToast("AQI API keys saved. Refreshing multi-source readings...", "info");
      await loadAllData();
    });
  }

  if (clearBtn) {
    clearBtn.addEventListener("click", async () => {
      localStorage.removeItem(AQI_KEYS_STORAGE);
      if (waqiInput) waqiInput.value = "";
      if (owmInput) owmInput.value = "";
      showToast("Saved AQI API keys cleared.", "info");
      await loadAllData();
    });
  }
}

/**
 * Linear interpolation helper for US EPA AQI breakpoints.
 */
function interpolateEPABreakpoints(conc, table) {
  if (!Number.isFinite(conc) || conc < 0) return null;
  for (const [cLo, cHi, iLo, iHi] of table) {
    if (conc <= cHi) {
      return Math.round(((iHi - iLo) / (cHi - cLo)) * (conc - cLo) + iLo);
    }
  }
  return 500;
}

/**
 * Computes 0-500 US EPA AQI from raw PM2.5 and PM10 concentrations (µg/m³).
 */
function calculateUSAQIFromPM(pm25, pm10) {
  const pm25Table = [
    [0.0, 9.0, 0, 50],
    [9.1, 35.4, 51, 100],
    [35.5, 55.4, 101, 150],
    [55.5, 125.4, 151, 200],
    [125.5, 225.4, 201, 300],
    [225.5, 500.4, 301, 500]
  ];
  const pm10Table = [
    [0, 54, 0, 50],
    [55, 154, 51, 100],
    [155, 254, 101, 150],
    [255, 354, 151, 200],
    [355, 424, 201, 300],
    [425, 604, 301, 500]
  ];

  const aqi25 = interpolateEPABreakpoints(Math.floor(pm25 * 10) / 10, pm25Table);
  const aqi10 = interpolateEPABreakpoints(Math.floor(pm10), pm10Table);

  if (aqi25 === null && aqi10 === null) return null;
  return Math.max(aqi25 || 0, aqi10 || 0);
}

/**
 * Maps a 0-500 US AQI score to EPA category, theme badge class, gauge color, and health advice.
 */
function getAQICategoryInfo(aqi) {
  if (aqi <= 50) {
    return {
      label: "Good",
      badgeClass: "badge-green",
      color: "#10b981",
      advice: "Air quality is satisfactory, and air pollution poses little or no risk. Safe for outdoor activities."
    };
  }
  if (aqi <= 100) {
    return {
      label: "Moderate",
      badgeClass: "badge-yellow",
      color: "#eab308",
      advice: "Air quality is acceptable. Unusually sensitive individuals should consider limiting prolonged outdoor exertion."
    };
  }
  if (aqi <= 150) {
    return {
      label: "Unhealthy (Sensitive)",
      badgeClass: "badge-orange",
      color: "#f97316",
      advice: "Children, elderly people, and individuals with asthma or heart disease should reduce prolonged outdoor exertion."
    };
  }
  if (aqi <= 200) {
    return {
      label: "Unhealthy",
      badgeClass: "badge-red",
      color: "#dc2626",
      advice: "Everyone may begin to experience health effects. Wear an N95 mask outdoors and limit strenuous outdoor activity."
    };
  }
  if (aqi <= 300) {
    return {
      label: "Very Unhealthy",
      badgeClass: "badge-purple",
      color: "#9333ea",
      advice: "Health alert: everyone may experience more serious health effects. Stay indoors with windows closed and use air purifiers."
    };
  }
  return {
    label: "Hazardous",
    badgeClass: "badge-maroon",
    color: "#be123c",
    advice: "Health emergency: avoid all outdoor physical activity. Sensitive groups must remain indoors and seek medical help if breathless."
  };
}

function formatPollutantLabel(code) {
  const map = {
    pm25: "PM2.5",
    pm2_5: "PM2.5",
    pm10: "PM10",
    o3: "O₃ (Ozone)",
    no2: "NO₂",
    so2: "SO₂",
    co: "CO"
  };
  return map[(code || "").toLowerCase()] || "PM2.5";
}

/**
 * Provider 1: Open-Meteo Air Quality (Copernicus CAMS model - No API key required).
 */
async function fetchOpenMeteoAQI(lat, lon) {
  const url = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lon}&current=us_aqi,european_aqi,pm2_5,pm10,carbon_monoxide,nitrogen_dioxide,sulphur_dioxide,ozone`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Open-Meteo AQI HTTP ${res.status}`);
  const data = await res.json();
  const c = data.current || {};
  const aqiVal = Number.isFinite(c.us_aqi) ? Math.round(c.us_aqi) : calculateUSAQIFromPM(c.pm2_5, c.pm10);
  if (!Number.isFinite(aqiVal)) throw new Error("Missing Open-Meteo AQI value");

  return {
    id: "openmeteo",
    name: "Open-Meteo CAMS",
    status: "online",
    aqi: aqiVal,
    detail: `Copernicus CAMS model (EU AQI: ${c.european_aqi ?? "--"})`,
    pollutants: {
      pm2_5: c.pm2_5,
      pm10: c.pm10,
      o3: c.ozone,
      no2: c.nitrogen_dioxide,
      so2: c.sulphur_dioxide,
      co: c.carbon_monoxide
    }
  };
}

/**
 * Provider 2: World Air Quality Index / AQICN (Ground Monitoring Stations - Token required).
 */
async function fetchWAQIAQI(lat, lon, token) {
  if (!token) {
    return {
      id: "waqi",
      name: "WAQI Ground Stations",
      status: "needs_key",
      aqi: null,
      detail: "Add a free WAQI token in Configure API Keys to enable ground sensors"
    };
  }

  const url = `https://api.waqi.info/feed/geo:${lat};${lon}/?token=${encodeURIComponent(token)}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`WAQI HTTP ${res.status}`);
  const payload = await res.json();
  if (payload.status !== "ok" || !payload.data || !Number.isFinite(Number(payload.data.aqi))) {
    throw new Error(typeof payload.data === "string" ? payload.data : "WAQI invalid response");
  }

  const d = payload.data;
  const stationName = d.city && d.city.name ? d.city.name : "Nearest Ground Station";
  return {
    id: "waqi",
    name: "WAQI Ground Stations",
    status: "online",
    aqi: Math.round(Number(d.aqi)),
    dominantPol: formatPollutantLabel(d.dominentpol),
    detail: `Station: ${stationName}`,
    pollutants: null // WAQI iaqi provides sub-indices, not µg/m³
  };
}

/**
 * Provider 3: OpenWeatherMap Air Pollution API (API Key required).
 */
async function fetchOpenWeatherAQI(lat, lon, apiKey) {
  if (!apiKey) {
    return {
      id: "owm",
      name: "OpenWeatherMap Pollution",
      status: "needs_key",
      aqi: null,
      detail: "Add a free OpenWeatherMap key in Configure API Keys to enable"
    };
  }

  const url = `https://api.openweathermap.org/data/2.5/air_pollution?lat=${lat}&lon=${lon}&appid=${encodeURIComponent(apiKey)}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`OWM AQI HTTP ${res.status}`);
  const data = await res.json();
  const entry = data.list && data.list[0];
  if (!entry || !entry.components) throw new Error("OWM empty air pollution payload");

  const comp = entry.components;
  const computedAqi = calculateUSAQIFromPM(comp.pm2_5, comp.pm10);
  if (!Number.isFinite(computedAqi)) throw new Error("Unable to compute OWM EPA AQI");

  return {
    id: "owm",
    name: "OpenWeatherMap Pollution",
    status: "online",
    aqi: computedAqi,
    detail: `US EPA AQI from PM2.5/PM10 (OWM Scale: ${entry.main ? entry.main.aqi : "--"}/5)`,
    pollutants: {
      pm2_5: comp.pm2_5,
      pm10: comp.pm10,
      o3: comp.o3,
      no2: comp.no2,
      so2: comp.so2,
      co: comp.co
    }
  };
}

/**
 * Combines multiple AQI provider results into a consistent consensus score and averaged pollutants.
 */
function aggregateAQISources(sources) {
  const valid = sources.filter((s) => s.status === "online" && Number.isFinite(s.aqi));
  if (valid.length === 0) return null;

  const scores = valid.map((s) => s.aqi).sort((a, b) => a - b);
  let consensusAqi;
  if (scores.length >= 3) {
    const mid = Math.floor(scores.length / 2);
    consensusAqi = scores.length % 2 !== 0 ? scores[mid] : Math.round((scores[mid - 1] + scores[mid]) / 2);
  } else {
    consensusAqi = Math.round(scores.reduce((acc, v) => acc + v, 0) / scores.length);
  }

  const spread = scores[scores.length - 1] - scores[0];
  let agreementText;
  if (valid.length === 1) {
    agreementText = "1 live API active (add WAQI / OpenWeatherMap keys for cross-check)";
  } else if (spread <= 20) {
    agreementText = `High consistency across ${valid.length} APIs (spread ±${Math.round(spread / 2)} AQI)`;
  } else if (spread <= 45) {
    agreementText = `Moderate agreement across ${valid.length} APIs (spread ${spread} AQI)`;
  } else {
    agreementText = `Local variance across ${valid.length} APIs (ground sensor vs model: spread ${spread})`;
  }

  // Average pollutant concentrations (µg/m³) across providers supplying raw metrics
  const keys = ["pm2_5", "pm10", "o3", "no2", "so2", "co"];
  const pollutants = {};
  keys.forEach((k) => {
    const vals = valid
      .map((s) => (s.pollutants ? s.pollutants[k] : null))
      .filter((v) => Number.isFinite(v));
    pollutants[k] = vals.length > 0 ? vals.reduce((a, b) => a + b, 0) / vals.length : null;
  });

  const waqiSource = valid.find((s) => s.id === "waqi" && s.dominantPol);
  let dominantPol = waqiSource ? waqiSource.dominantPol : "PM2.5";
  if (!waqiSource && Number.isFinite(pollutants.pm2_5) && Number.isFinite(pollutants.pm10)) {
    const aqi25 = calculateUSAQIFromPM(pollutants.pm2_5, 0);
    const aqi10 = calculateUSAQIFromPM(0, pollutants.pm10);
    dominantPol = aqi10 > aqi25 ? "PM10" : "PM2.5";
  }

  return {
    consensusAqi,
    dominantPol,
    agreementText,
    pollutants,
    sources
  };
}

/**
 * Updates AQI provider dots in the AQI status bar.
 */
function updateAQIStatusDot(providerId, status) {
  const dot = document.getElementById(`dot-aqi-${providerId}`);
  const label = document.getElementById(`label-aqi-${providerId}`);
  if (!dot) return;

  dot.className = "dot";
  if (status === "online") dot.classList.add("dot-online");
  else if (status === "offline") dot.classList.add("dot-offline");
  else dot.classList.add("dot-pending");

  if (label) {
    const baseName = providerId === "waqi" ? "WAQI Ground Stations" : "OpenWeatherMap Pollution";
    if (status === "needs_key") label.textContent = `${baseName} (Key needed)`;
    else label.textContent = baseName;
  }
}

/**
 * Loads AQI data in parallel from all trusted providers for the given coordinates.
 */
async function loadAQIData(lat = AppState.location.lat, lon = AppState.location.lon, requestId = AppState.activeLoadRequestId) {
  const cacheKey = `disasterwatch_aqi_cache_${lat.toFixed(1)}_${lon.toFixed(1)}`;
  const keys = getAQIKeys();

  updateAQIStatusDot("openmeteo", "pending");
  updateAQIStatusDot("waqi", keys.waqiToken ? "pending" : "needs_key");
  updateAQIStatusDot("owm", keys.openWeatherKey ? "pending" : "needs_key");

  const results = await Promise.allSettled([
    fetchOpenMeteoAQI(lat, lon),
    fetchWAQIAQI(lat, lon, keys.waqiToken),
    fetchOpenWeatherAQI(lat, lon, keys.openWeatherKey)
  ]);

  if (requestId !== AppState.activeLoadRequestId) return null;

  const sources = [];
  const meta = [
    { id: "openmeteo", name: "Open-Meteo CAMS" },
    { id: "waqi", name: "WAQI Ground Stations" },
    { id: "owm", name: "OpenWeatherMap Pollution" }
  ];

  results.forEach((res, idx) => {
    const info = meta[idx];
    if (res.status === "fulfilled" && res.value) {
      sources.push(res.value);
      updateAQIStatusDot(info.id, res.value.status);
    } else {
      const reason = res.reason ? res.reason.message : "Request failed";
      sources.push({
        id: info.id,
        name: info.name,
        status: "offline",
        aqi: null,
        detail: `Unavailable (${reason})`
      });
      updateAQIStatusDot(info.id, "offline");
    }
  });

  const aggregated = aggregateAQISources(sources);
  if (aggregated) {
    AppState.aqiData = aggregated;
    AppState.aqiSource = "live";
    try {
      localStorage.setItem(cacheKey, JSON.stringify(aggregated));
    } catch (e) {}
    renderAQIUI(aggregated);
    return aggregated;
  }

  // Fallback to location cache or offline sample data
  const cached = localStorage.getItem(cacheKey);
  if (cached) {
    try {
      AppState.aqiData = JSON.parse(cached);
      AppState.aqiSource = "cache";
      renderAQIUI(AppState.aqiData);
      return AppState.aqiData;
    } catch (e) {}
  }

  AppState.aqiData = typeof OFFLINE_SAMPLE_DATA !== "undefined" && OFFLINE_SAMPLE_DATA.aqi ? OFFLINE_SAMPLE_DATA.aqi : null;
  AppState.aqiSource = "offline";
  if (AppState.aqiData) renderAQIUI(AppState.aqiData);
  return AppState.aqiData;
}

/**
 * Renders the semicircular SVG AQI Gauge (0 to 500 US EPA Scale).
 */
function renderAQIGaugeSVG(aqi, categoryInfo) {
  const cx = 130;
  const cy = 125;
  const r = 95;
  const clamped = Math.max(0, Math.min(500, aqi));

  const polarToXY = (val) => {
    const ratio = val / 500;
    const angle = Math.PI * (1 - ratio);
    return {
      x: cx + r * Math.cos(angle),
      y: cy - r * Math.sin(angle)
    };
  };

  const segments = [
    { from: 0, to: 50, color: "#10b981" },
    { from: 50, to: 100, color: "#eab308" },
    { from: 100, to: 150, color: "#f97316" },
    { from: 150, to: 200, color: "#dc2626" },
    { from: 200, to: 300, color: "#9333ea" },
    { from: 300, to: 500, color: "#be123c" }
  ];

  const arcsSvg = segments
    .map((seg) => {
      const p1 = polarToXY(seg.from);
      const p2 = polarToXY(seg.to);
      return `<path d="M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)} A ${r} ${r} 0 0 1 ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}" fill="none" stroke="${seg.color}" stroke-width="16" stroke-linecap="butt" opacity="0.88" />`;
    })
    .join("");

  const pointer = polarToXY(clamped);

  return `
    <svg viewBox="0 0 260 155" role="img" aria-label="AQI Meter showing ${aqi} (${escapeHTML(categoryInfo.label)})">
      ${arcsSvg}
      <circle cx="${pointer.x.toFixed(2)}" cy="${pointer.y.toFixed(2)}" r="9" fill="var(--bg-surface)" stroke="${categoryInfo.color}" stroke-width="4" />
      <text x="${cx}" y="${cy - 22}" text-anchor="middle" font-size="38" font-weight="800" fill="var(--text-main)">${aqi}</text>
      <text x="${cx}" y="${cy - 2}" text-anchor="middle" font-size="11" font-weight="700" fill="var(--text-muted)">US EPA AQI</text>
      <text x="26" y="${cy + 20}" text-anchor="middle" font-size="10" font-weight="600" fill="var(--text-light)">0</text>
      <text x="234" y="${cy + 20}" text-anchor="middle" font-size="10" font-weight="600" fill="var(--text-light)">500+</text>
    </svg>
  `;
}

/**
 * Renders the AQI Meter card, pollutant grid, and multi-API comparison list.
 */
function renderAQIUI(aqiData) {
  if (!aqiData) return;

  const category = getAQICategoryInfo(aqiData.consensusAqi);
  const locEl = document.getElementById("aqi-location-name");
  const agreeEl = document.getElementById("aqi-agreement-text");
  const statusEl = document.getElementById("aqi-data-status");
  const badgeEl = document.getElementById("aqi-category-badge");
  const gaugeWrap = document.getElementById("aqi-gauge-wrap");
  const domEl = document.getElementById("aqi-dominant-pol");
  const countEl = document.getElementById("aqi-source-count");
  const adviceEl = document.getElementById("aqi-health-advice");
  const polGrid = document.getElementById("aqi-pollutants-grid");
  const compList = document.getElementById("aqi-sources-comparison");

  if (locEl) locEl.textContent = AppState.location.name;
  if (agreeEl) agreeEl.textContent = aqiData.agreementText || "";

  if (statusEl) {
    if (AppState.aqiSource === "offline") {
      statusEl.textContent = "⚠️ Offline mode: showing sample AQI data";
      statusEl.hidden = false;
    } else if (AppState.aqiSource === "cache") {
      statusEl.textContent = "⚠️ Live AQI unreachable: showing cached reading";
      statusEl.hidden = false;
    } else {
      statusEl.textContent = "";
      statusEl.hidden = true;
    }
  }

  if (badgeEl) {
    badgeEl.className = `alert-badge ${category.badgeClass}`;
    badgeEl.textContent = category.label;
  }

  if (gaugeWrap) {
    gaugeWrap.innerHTML = renderAQIGaugeSVG(aqiData.consensusAqi, category);
  }

  const onlineCount = (aqiData.sources || []).filter((s) => s.status === "online").length;
  if (domEl) domEl.textContent = aqiData.dominantPol || "PM2.5";
  if (countEl) countEl.textContent = `${onlineCount} / ${(aqiData.sources || []).length || 3}`;
  if (adviceEl) adviceEl.textContent = category.advice;

  if (polGrid && aqiData.pollutants) {
    const polMeta = [
      { key: "pm2_5", label: "PM2.5", unit: "µg/m³" },
      { key: "pm10", label: "PM10", unit: "µg/m³" },
      { key: "o3", label: "Ozone (O₃)", unit: "µg/m³" },
      { key: "no2", label: "NO₂", unit: "µg/m³" },
      { key: "so2", label: "SO₂", unit: "µg/m³" },
      { key: "co", label: "CO", unit: "µg/m³" }
    ];

    polGrid.innerHTML = polMeta
      .map((p) => {
        const val = aqiData.pollutants[p.key];
        const formatted = Number.isFinite(val) ? (val >= 100 ? Math.round(val) : val.toFixed(1)) : "--";
        return `
          <div class="aqi-pollutant-item">
            <span class="aqi-pol-name">${p.label}</span>
            <span class="aqi-pol-value">${formatted}</span>
            <span class="aqi-pol-unit">${p.unit}</span>
          </div>
        `;
      })
      .join("");
  }

  if (compList && aqiData.sources) {
    compList.innerHTML = aqiData.sources
      .map((src) => {
        let scoreHtml = `<span class="aqi-source-score" style="color: var(--text-light);">--</span>`;
        if (src.status === "online" && Number.isFinite(src.aqi)) {
          const srcCat = getAQICategoryInfo(src.aqi);
          scoreHtml = `<span class="alert-badge ${srcCat.badgeClass}">AQI ${src.aqi}</span>`;
        } else if (src.status === "needs_key") {
          scoreHtml = `<span class="helpline-badge">Key Required</span>`;
        }
        return `
          <div class="aqi-source-row">
            <div class="aqi-source-info">
              <strong>${escapeHTML(src.name)}</strong>
              <span>${escapeHTML(src.detail || "")}</span>
            </div>
            ${scoreHtml}
          </div>
        `;
      })
      .join("");
  }
}

// ==========================================
// 6. FEATURE 3: DISTRICT-LEVEL SEARCH & REPORT
// ==========================================

let searchDebounceTimer = null;
let activeSearchIndex = -1;

/**
 * Updates dropdown visibility and syncs aria-expanded on the combobox input.
 */
function setSearchDropdownOpen(isOpen) {
  const input = document.getElementById("district-search-input");
  const dropdown = document.getElementById("district-search-dropdown");
  if (!dropdown) return;
  dropdown.classList.toggle("show", isOpen);
  if (input) input.setAttribute("aria-expanded", String(isOpen));
  if (!isOpen) activeSearchIndex = -1;
}

/**
 * Applies a selected suggestion item to AppState and refreshes all location feeds.
 */
function selectDistrictItem(el) {
  const dropdown = document.getElementById("district-search-dropdown");
  const input = document.getElementById("district-search-input");
  const noteEl = document.getElementById("hero-location-note");
  if (!el || !el.hasAttribute("data-lat")) return;

  const lat = parseFloat(el.getAttribute("data-lat"));
  const lon = parseFloat(el.getAttribute("data-lon"));
  const name = el.getAttribute("data-name");
  const state = el.getAttribute("data-state");
  const country = el.getAttribute("data-country");

  AppState.location.lat = lat;
  AppState.location.lon = lon;
  AppState.location.district = name;
  AppState.location.name = `${name}, ${state ? state + ", " : ""}${country}`;
  AppState.location.state = state;
  AppState.location.country = country;
  AppState.location.manualOverride = true;

  if (noteEl) noteEl.style.display = "none";
  setSearchDropdownOpen(false);
  if (input) input.value = "";

  showToast(`Selected District: ${name}`, "info");
  updateLocationUI();
  loadAllData();
}

/**
 * Initializes district search with debounced typing listener, keyboard navigation, and suggestions.
 */
function initDistrictSearch() {
  const input = document.getElementById("district-search-input");
  const dropdown = document.getElementById("district-search-dropdown");
  const useLocBtn = document.getElementById("district-use-my-loc-btn");

  if (!input || !dropdown) return;

  // Debounced input handler (400ms delay to respect geocoding API limits)
  input.addEventListener("input", (e) => {
    const query = e.target.value.trim();
    clearTimeout(searchDebounceTimer);

    if (query.length < 2) {
      setSearchDropdownOpen(false);
      dropdown.innerHTML = "";
      return;
    }

    searchDebounceTimer = setTimeout(() => {
      fetchDistrictSuggestions(query);
    }, 400);
  });

  // Keyboard navigation (ArrowDown, ArrowUp, Enter, Escape)
  input.addEventListener("keydown", (e) => {
    const items = dropdown.querySelectorAll(".dropdown-item[data-lat]");
    if (!dropdown.classList.contains("show") || items.length === 0) {
      if (e.key === "Escape") setSearchDropdownOpen(false);
      return;
    }

    if (e.key === "ArrowDown") {
      e.preventDefault();
      activeSearchIndex = (activeSearchIndex + 1) % items.length;
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      activeSearchIndex = (activeSearchIndex - 1 + items.length) % items.length;
    } else if (e.key === "Enter") {
      e.preventDefault();
      const targetEl = activeSearchIndex >= 0 ? items[activeSearchIndex] : items[0];
      selectDistrictItem(targetEl);
      return;
    } else if (e.key === "Escape") {
      setSearchDropdownOpen(false);
      return;
    } else {
      return;
    }

    items.forEach((item, idx) => item.classList.toggle("active", idx === activeSearchIndex));
    if (items[activeSearchIndex]) {
      items[activeSearchIndex].scrollIntoView({ block: "nearest" });
    }
  });

  // Close dropdown on click outside
  document.addEventListener("click", (e) => {
    if (!input.contains(e.target) && !dropdown.contains(e.target)) {
      setSearchDropdownOpen(false);
    }
  });

  // Use my location button handler
  if (useLocBtn) {
    useLocBtn.addEventListener("click", () => {
      detectUserLocation(true);
      showToast("Detecting coordinates for your district...", "info");
    });
  }
}

/**
 * Fetches geocoding suggestions from Open-Meteo Geocoding with local caching.
 */
async function fetchDistrictSuggestions(query) {
  const dropdown = document.getElementById("district-search-dropdown");
  if (!dropdown) return;

  const cacheKey = `search_geo_${query.toLowerCase()}`;
  const cached = localStorage.getItem(cacheKey);
  if (cached) {
    try {
      renderSearchSuggestions(JSON.parse(cached));
      return;
    } catch (e) {
      localStorage.removeItem(cacheKey);
    }
  }

  try {
    // Open-Meteo Geocoding API (Fast, CORS friendly, high accuracy for districts/cities)
    const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=6&language=en&format=json`;
    const res = await fetch(url);
    if (!res.ok) throw new Error("Geocoding lookup error");
    const data = await res.json();

    const results = data.results || [];
    try {
      localStorage.setItem(cacheKey, JSON.stringify(results));
    } catch (e) {}
    renderSearchSuggestions(results);
  } catch (err) {
    console.warn("Geocoding fetch failed:", err);
  }
}

/**
 * Renders autocomplete suggestions in dropdown.
 */
function renderSearchSuggestions(results) {
  const dropdown = document.getElementById("district-search-dropdown");
  if (!dropdown) return;

  activeSearchIndex = -1;

  if (results.length === 0) {
    dropdown.innerHTML = `<div class="dropdown-item" style="cursor: default; color: var(--text-light);">No districts or cities found. Try another spelling.</div>`;
    setSearchDropdownOpen(true);
    return;
  }

  dropdown.innerHTML = results
    .map((item) => {
      const statePart = item.admin1 ? `${item.admin1}, ` : "";
      const countryPart = item.country || "";

      return `
        <div class="dropdown-item" role="option" data-lat="${item.latitude}" data-lon="${item.longitude}" data-name="${escapeHTML(item.name)}" data-state="${escapeHTML(item.admin1 || "")}" data-country="${escapeHTML(item.country || "")}">
          <strong>${escapeHTML(item.name)}</strong>
          <span>${escapeHTML(statePart + countryPart)} (${escapeHTML(formatCoordinates(item.latitude, item.longitude))})</span>
        </div>
      `;
    })
    .join("");

  setSearchDropdownOpen(true);

  // Attach selection click listeners
  dropdown.querySelectorAll(".dropdown-item[data-lat]").forEach((el) => {
    el.addEventListener("click", () => selectDistrictItem(el));
  });
}

/**
 * Fetches 30-day USGS M2.5+ earthquake catalog once per session for true 30-day regional history.
 */
async function getMonthlyUSGSEvents() {
  if (Array.isArray(AppState.monthlyEarthquakes)) return AppState.monthlyEarthquakes;

  try {
    const res = await fetch("https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_month.geojson");
    if (!res.ok) throw new Error(`USGS 30-day HTTP ${res.status}`);
    const data = await res.json();
    AppState.monthlyEarthquakes = data.features || [];
    return AppState.monthlyEarthquakes;
  } catch (err) {
    console.warn("30-day USGS history unavailable:", err.message);
    return null;
  }
}

/**
 * Updates the District Report with active alerts within ~100 km and recent 30-day incidents.
 */
async function updateDistrictReportAlerts() {
  const activeList = document.getElementById("district-active-alerts-list");
  const recentList = document.getElementById("district-recent-events-list");
  const riskBadge = document.getElementById("report-risk-badge");

  if (!activeList || !recentList) return;

  // Filter alerts within 100 km for active district threat
  const districtAlerts = AppState.alerts.filter((a) => a.distanceKm <= 100);

  // Compute District Risk Index
  if (riskBadge) {
    const hasRed = districtAlerts.some((a) => a.severity === "red");
    const hasOrange = districtAlerts.some((a) => a.severity === "orange");

    if (hasRed) {
      riskBadge.className = "district-risk-badge badge-red";
      riskBadge.innerHTML = "<span>🚨</span> Critical Disaster Threat (&lt; 100 km)";
    } else if (hasOrange) {
      riskBadge.className = "district-risk-badge badge-orange";
      riskBadge.innerHTML = "<span>⚠️</span> High Active Hazard Risk";
    } else if (districtAlerts.length > 0) {
      riskBadge.className = "district-risk-badge badge-yellow";
      riskBadge.innerHTML = "<span>⚡</span> Moderate Watch Active";
    } else {
      riskBadge.className = "district-risk-badge badge-green";
      riskBadge.innerHTML = "<span>🛡️</span> Low Active Threat";
    }
  }

  // Render Active Threats list
  if (AppState.alertsDataUnavailable) {
    activeList.innerHTML = `
      <div style="padding: 24px; text-align: center; background-color: var(--bg-surface-alt); border-radius: var(--radius-md);">
        <div style="font-size: 2.2rem; margin-bottom: 8px;">📡</div>
        <p style="font-weight: 700; color: var(--text-main);">Live hazard feeds unavailable</p>
        <p style="font-size: 0.84rem; color: var(--text-muted); margin-top: 4px;">
          Could not check active events within 100 km right now. Retry above or check NDMA SACHET / IMD.
        </p>
      </div>
    `;
  } else if (districtAlerts.length === 0) {
    activeList.innerHTML = `
      <div style="padding: 24px; text-align: center; background-color: var(--bg-surface-alt); border-radius: var(--radius-md);">
        <div style="font-size: 2.2rem; margin-bottom: 8px;">🛡️</div>
        <p style="font-weight: 700; color: var(--text-main);">No active disaster alerts reported</p>
        <p style="font-size: 0.84rem; color: var(--text-muted); margin-top: 4px;">
          Connected feeds detect no active events within 100 km of this district.
        </p>
      </div>
    `;
  } else {
    activeList.innerHTML = districtAlerts
      .map(
        (a) => `
        <div class="recent-event-item ${escapeHTML(a.severity)}" style="margin-bottom: 10px;">
          <div class="recent-event-top">
            <span>${escapeHTML(a.title)}</span>
            <span class="alert-badge badge-${escapeHTML(a.severity)}">${escapeHTML(a.severity.toUpperCase())}</span>
          </div>
          <div class="recent-event-meta">
            <span>📍 ${a.distanceKm === 0 ? "In District" : `${a.distanceKm} km away`}</span> • <span>${escapeHTML(a.source)}</span> • <span>${escapeHTML(a.time)}</span>
          </div>
        </div>
      `
      )
      .join("");
  }

  // Render Recent 30-Day Disasters in the surrounding region (up to 600 km)
  const monthlyFeatures = await getMonthlyUSGSEvents();
  let regionalIncidents = [];

  if (monthlyFeatures) {
    regionalIncidents = monthlyFeatures
      .map((feat) => {
        const coords = feat.geometry && feat.geometry.coordinates;
        if (!coords || coords.length < 2) return null;
        const dist = calculateHaversineDistance(AppState.location.lat, AppState.location.lon, coords[1], coords[0]);
        if (dist > 600) return null;
        const mag = feat.properties.mag || 0;
        return {
          title: `M ${mag.toFixed(1)} Earthquake – ${feat.properties.place || "Regional Sector"}`,
          severity: mag >= 6.0 ? "red" : mag >= 4.5 ? "orange" : "yellow",
          distanceKm: dist,
          time: formatTimeAgo(feat.properties.time),
          timestamp: feat.properties.time || 0,
          category: "30-Day Seismic",
          source: "USGS 30-Day Catalog"
        };
      })
      .filter(Boolean)
      .sort((a, b) => b.timestamp - a.timestamp)
      .slice(0, 5);
  }

  // Supplement or fall back to broader regional alerts (> 100 km) if no monthly seismic events found nearby
  if (regionalIncidents.length === 0) {
    regionalIncidents = AppState.alerts.filter((a) => a.distanceKm > 100).slice(0, 5);
  }

  if (regionalIncidents.length === 0) {
    recentList.innerHTML = `
      <li class="recent-event-item yellow">
        <div class="recent-event-top">
          <span>No significant 30-day incidents logged within 600 km</span>
        </div>
        <div class="recent-event-meta">
          <span>USGS M2.5+ 30-Day Catalog &amp; Regional Feeds</span>
        </div>
      </li>
    `;
    return;
  }

  recentList.innerHTML = regionalIncidents
    .map(
      (ev) => `
      <li class="recent-event-item ${escapeHTML(ev.severity)}">
        <div class="recent-event-top">
          <span>${escapeHTML(ev.title)}</span>
          <span style="font-size: 0.75rem; color: var(--text-muted); font-weight: 600;">${ev.distanceKm} km away</span>
        </div>
        <div class="recent-event-meta">
          <span>Date/Time: ${escapeHTML(ev.time)}</span> • <span>Type: ${escapeHTML(ev.category)}</span> • <span>Source: ${escapeHTML(ev.source)}</span>
        </div>
      </li>
    `
    )
    .join("");
}

// ==========================================
// 7. FEATURE 4: PRE- & POST-DISASTER GUIDANCE
// ==========================================

/**
 * Initializes disaster guidance tabs, accordions, and emergency kit.
 */
function initGuidanceSection() {
  const tabsWrapper = document.getElementById("disaster-tabs-wrapper");
  if (!tabsWrapper || typeof DISASTER_GUIDES === "undefined") return;

  // Render disaster selector tabs
  tabsWrapper.innerHTML = DISASTER_GUIDES.map(
    (g, idx) => `
      <button class="disaster-tab-btn ${idx === 0 ? "active" : ""}" data-disaster-id="${g.id}">
        <span>${g.icon}</span> <span>${g.name}</span>
      </button>
    `
  ).join("");

  // Tab click listeners
  tabsWrapper.querySelectorAll(".disaster-tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      tabsWrapper.querySelectorAll(".disaster-tab-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");

      const disasterId = btn.getAttribute("data-disaster-id");
      loadDisasterGuide(disasterId);
    });
  });

  // Accordion open/close toggle listeners
  document.querySelectorAll(".accordion-header").forEach((header) => {
    header.addEventListener("click", () => {
      const parent = header.parentElement;
      const isOpen = parent.classList.contains("open");

      // Close other accordions in this card
      parent.parentElement.querySelectorAll(".accordion-item").forEach((item) => {
        item.classList.remove("open");
        const btn = item.querySelector(".accordion-header");
        if (btn) btn.setAttribute("aria-expanded", "false");
      });

      if (!isOpen) {
        parent.classList.add("open");
        header.setAttribute("aria-expanded", "true");
      }
    });
  });

  // Load default guide (Earthquake)
  loadDisasterGuide("earthquake");

  // Init Emergency Kit checklist
  initEmergencyKit();
}

/**
 * Displays details for the chosen disaster guide (Before, During, After, and Video).
 */
function loadDisasterGuide(disasterId) {
  const guide = DISASTER_GUIDES.find((d) => d.id === disasterId);
  if (!guide) return;

  AppState.activeDisasterId = disasterId;

  document.getElementById("guidance-icon").textContent = guide.icon;
  document.getElementById("guidance-name").textContent = `${guide.name} Preparedness & Response`;
  document.getElementById("guidance-summary").textContent = guide.summary;

  // Populate Before list
  const beforeList = document.getElementById("guidance-before-list");
  beforeList.innerHTML = guide.before.map((point) => `<li>${point}</li>`).join("");

  // Populate During list
  const duringList = document.getElementById("guidance-during-list");
  duringList.innerHTML = guide.during.map((point) => `<li>${point}</li>`).join("");

  // Populate After list
  const afterList = document.getElementById("guidance-after-list");
  afterList.innerHTML = guide.after.map((point) => `<li>${point}</li>`).join("");

  // Render Video Block
  const videoBlock = document.getElementById("guidance-video-block");
  renderVideoBlock(videoBlock, guide.video, guide.name);
}

/**
 * Renders video block: lazy-loaded youtube-nocookie iframe if youtubeId is present,
 * or clean fallback button linking to YouTube search query.
 */
function renderVideoBlock(containerEl, videoObj, topicName) {
  if (!containerEl) return;

  const safeTitle = escapeHTML(videoObj && videoObj.title ? videoObj.title : `Educational Video Guide: ${topicName}`);

  if (videoObj && videoObj.youtubeId && videoObj.youtubeId.trim() !== "") {
    containerEl.innerHTML = `
      <h4 style="font-size: 0.95rem; font-weight: 700; color: var(--text-main); margin-bottom: 6px;">
        📺 ${safeTitle}
      </h4>
      <div class="video-container">
        <iframe
          loading="lazy"
          src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoObj.youtubeId)}"
          title="${safeTitle}"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowfullscreen
        ></iframe>
      </div>
    `;
  } else {
    // Verified YouTube search query fallback
    const searchQuery = encodeURIComponent(`${topicName} disaster management safety drill NDMA`);
    containerEl.innerHTML = `
      <div class="video-fallback-box">
        <div style="font-size: 2rem;">📺</div>
        <h4 style="font-size: 0.95rem; font-weight: 700; color: var(--text-main);">
          ${safeTitle}
        </h4>
        <p style="font-size: 0.84rem; color: var(--text-muted); max-width: 480px;">
          Watch official instructional safety drills and preparedness videos from NDMA and civil defense agencies on YouTube.
        </p>
        <a
          href="https://www.youtube.com/results?search_query=${searchQuery}"
          target="_blank"
          rel="noopener noreferrer"
          class="btn btn-outline btn-sm"
        >
          ▶ Watch Verified Guidance on YouTube ↗
        </a>
      </div>
    `;
  }
}

/**
 * Initializes the Emergency 72-Hour Survival Kit checklist with localStorage persistence.
 */
function initEmergencyKit() {
  const grid = document.getElementById("kit-checklist-grid");
  const resetBtn = document.getElementById("reset-kit-btn");
  if (!grid || typeof EMERGENCY_KIT_ITEMS === "undefined") return;

  // Retrieve saved checklist states from localStorage
  let savedStates = {};
  try {
    savedStates = JSON.parse(localStorage.getItem("disasterwatch_kit") || "{}");
  } catch (e) {}

  grid.innerHTML = EMERGENCY_KIT_ITEMS.map((item) => {
    const isChecked = !!savedStates[item.id];
    return `
      <label class="kit-checkbox-item ${isChecked ? "checked" : ""}" id="label_${item.id}">
        <input type="checkbox" id="${item.id}" ${isChecked ? "checked" : ""}>
        <div>
          <span style="font-size: 0.88rem; font-weight: 600;">${item.text}</span>
          <div style="font-size: 0.72rem; color: var(--text-light);">${item.category}</div>
        </div>
      </label>
    `;
  }).join("");

  // Attach change listener to every checkbox
  grid.querySelectorAll("input[type='checkbox']").forEach((checkbox) => {
    checkbox.addEventListener("change", (e) => {
      const id = e.target.id;
      const checked = e.target.checked;
      const label = document.getElementById(`label_${id}`);

      if (label) {
        if (checked) label.classList.add("checked");
        else label.classList.remove("checked");
      }

      savedStates[id] = checked;
      try {
        localStorage.setItem("disasterwatch_kit", JSON.stringify(savedStates));
      } catch (err) {}

      updateKitProgress();
    });
  });

  // Reset Checklist Button
  if (resetBtn) {
    resetBtn.addEventListener("click", () => {
      if (confirm("Reset emergency kit checklist progress?")) {
        savedStates = {};
        localStorage.removeItem("disasterwatch_kit");
        grid.querySelectorAll("input[type='checkbox']").forEach((cb) => {
          cb.checked = false;
          const lbl = document.getElementById(`label_${cb.id}`);
          if (lbl) lbl.classList.remove("checked");
        });
        updateKitProgress();
        showToast("Emergency kit checklist reset.", "info");
      }
    });
  }

  updateKitProgress();
}

/**
 * Calculates and updates kit completion percentage and progress bar.
 */
function updateKitProgress() {
  const total = EMERGENCY_KIT_ITEMS.length;
  let packed = 0;

  try {
    const saved = JSON.parse(localStorage.getItem("disasterwatch_kit") || "{}");
    packed = Object.values(saved).filter(Boolean).length;
  } catch (e) {}

  const percent = Math.round((packed / total) * 100);

  const fillEl = document.getElementById("kit-progress-fill");
  const textEl = document.getElementById("kit-progress-text");

  if (fillEl) fillEl.style.width = `${percent}%`;
  if (textEl) textEl.textContent = `${packed} of ${total} Items Packed (${percent}%)`;
}

// ==========================================
// 8. FEATURE 5: COMMON MEDICAL / FIRST-AID PROCEDURES
// ==========================================

/**
 * Initializes the First-Aid procedures grid, search filter, and modal dialog.
 */
function initFirstAidSection() {
  const grid = document.getElementById("firstaid-grid");
  const searchInput = document.getElementById("firstaid-search-input");
  const modal = document.getElementById("firstaid-modal");
  const closeBtn = document.getElementById("modal-close-btn");

  if (!grid || typeof FIRST_AID_PROCEDURES === "undefined") return;

  renderFirstAidCards(FIRST_AID_PROCEDURES);

  // Search filter
  if (searchInput) {
    searchInput.addEventListener("input", (e) => {
      const q = e.target.value.toLowerCase().trim();
      const filtered = FIRST_AID_PROCEDURES.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.summary.toLowerCase().includes(q) ||
          p.id.toLowerCase().includes(q)
      );
      renderFirstAidCards(filtered);
    });
  }

  // Modal close handlers
  if (closeBtn && modal) {
    closeBtn.addEventListener("click", () => closeModal());
    modal.addEventListener("click", (e) => {
      if (e.target === modal) closeModal();
    });

    // Escape key closes modal; Tab traps focus inside open modal
    document.addEventListener("keydown", (e) => {
      if (!modal.classList.contains("open")) return;
      if (e.key === "Escape") {
        closeModal();
        return;
      }
      if (e.key === "Tab") {
        const focusables = modal.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    });
  }
}

/**
 * Renders first-aid procedure cards.
 */
function renderFirstAidCards(procedures) {
  const grid = document.getElementById("firstaid-grid");
  if (!grid) return;

  if (procedures.length === 0) {
    grid.innerHTML = `
      <div style="grid-column: 1 / -1; text-align: center; padding: 32px; color: var(--text-muted);">
        No matching first aid procedure found. Try another search term.
      </div>
    `;
    return;
  }

  grid.innerHTML = procedures
    .map((p) => {
      const urgencyClass = `urgency-${p.urgency.toLowerCase()}`;
      return `
        <div class="firstaid-card" data-proc-id="${p.id}" tabindex="0" role="button" aria-label="Open ${p.name} guide">
          <div>
            <div class="firstaid-card-top">
              <span class="firstaid-icon" aria-hidden="true">${p.icon}</span>
              <span class="urgency-badge ${urgencyClass}">${p.urgency}</span>
            </div>
            <h3 class="firstaid-card-title">${p.name}</h3>
            <p class="firstaid-card-summary">${p.summary}</p>
          </div>
          <div class="firstaid-view-btn">
            <span>Read Protocol</span> <span>➔</span>
          </div>
        </div>
      `;
    })
    .join("");

  // Card click & enter key handlers to open modal
  grid.querySelectorAll(".firstaid-card").forEach((card) => {
    const procId = card.getAttribute("data-proc-id");
    card.addEventListener("click", () => openProcedureModal(procId));
    card.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        openProcedureModal(procId);
      }
    });
  });
}

/**
 * Opens first aid detail modal dialog.
 */
function openProcedureModal(procId) {
  const proc = FIRST_AID_PROCEDURES.find((p) => p.id === procId);
  const modal = document.getElementById("firstaid-modal");
  if (!proc || !modal) return;

  AppState.lastFocusedElement = document.activeElement;

  document.getElementById("modal-icon").textContent = proc.icon;
  document.getElementById("modal-name").textContent = proc.name;
  document.getElementById("modal-summary").textContent = proc.summary;

  const badge = document.getElementById("modal-urgency-badge");
  badge.className = `urgency-badge urgency-${proc.urgency.toLowerCase()}`;
  badge.textContent = proc.urgency;

  // Numbered steps
  const stepsList = document.getElementById("modal-steps-list");
  stepsList.innerHTML = proc.steps.map((s) => `<li>${escapeHTML(s)}</li>`).join("");

  // DOs
  const dosList = document.getElementById("modal-dos-list");
  dosList.innerHTML = proc.dos.map((d) => `<li>${escapeHTML(d)}</li>`).join("");

  // DON'Ts
  const dontsList = document.getElementById("modal-donts-list");
  dontsList.innerHTML = proc.donts.map((d) => `<li>${escapeHTML(d)}</li>`).join("");

  // Video Block in Modal
  const videoBlock = document.getElementById("modal-video-block");
  renderVideoBlock(videoBlock, proc.video, proc.name);

  modal.classList.add("open");
  document.body.style.overflow = "hidden"; // Prevent background scroll

  const closeBtn = document.getElementById("modal-close-btn");
  if (closeBtn) closeBtn.focus();
}

function closeModal() {
  const modal = document.getElementById("firstaid-modal");
  if (modal) {
    modal.classList.remove("open");
    document.body.style.overflow = "";
    if (AppState.lastFocusedElement && typeof AppState.lastFocusedElement.focus === "function") {
      AppState.lastFocusedElement.focus();
      AppState.lastFocusedElement = null;
    }
  }
}

// ==========================================
// 9. HELPLINES SECTION & COPY ACTION
// ==========================================

/**
 * Initializes Indian emergency helpline directory with clickable tel: numbers and copy buttons.
 */
function initHelplinesSection() {
  const grid = document.getElementById("helplines-grid");
  if (!grid || typeof EMERGENCY_HELPLINES === "undefined") return;

  grid.innerHTML = EMERGENCY_HELPLINES.map((item) => `
    <div class="helpline-card">
      <div>
        <div class="helpline-header">
          <h3 class="helpline-title">${escapeHTML(item.title)}</h3>
          <span class="helpline-badge">${escapeHTML(item.badge)}</span>
        </div>
        <div class="helpline-number-row">
          <a href="tel:${escapeHTML(item.dialNumber)}" class="helpline-phone" aria-label="Call ${escapeHTML(item.title)} at ${escapeHTML(item.number)}">
            <span aria-hidden="true">📞</span> ${escapeHTML(item.number)}
          </a>
          <span style="font-size: 0.72rem; color: var(--text-light); text-transform: uppercase;">${escapeHTML(item.category)}</span>
        </div>
        <p class="helpline-desc">${escapeHTML(item.description)}</p>
      </div>

      <div class="helpline-actions">
        <button type="button" class="copy-btn" data-phone="${escapeHTML(item.number)}" title="Copy helpline number">
          <span aria-hidden="true">📋</span> <span>Copy ${escapeHTML(item.number)}</span>
        </button>
      </div>
    </div>
  `).join("");

  // Copy helpline button handlers
  grid.querySelectorAll(".copy-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const phone = btn.getAttribute("data-phone");
      navigator.clipboard
        .writeText(phone)
        .then(() => showToast(`Copied ${phone} to clipboard`, "info"))
        .catch(() => showToast(`Helpline: ${phone}`, "info"));
    });
  });
}

// ==========================================
// 10. CONTROLS, NAVIGATION & THEME TOGGLE
// ==========================================

/**
 * Initializes navigation bar, active section spy, mobile menu, and theme switcher.
 */
function initControls() {
  // Theme toggle (Light / Dark)
  const themeBtn = document.getElementById("theme-toggle-btn");
  const themeIcon = document.getElementById("theme-icon");

  const savedTheme = localStorage.getItem("disasterwatch_theme") || "light";
  document.documentElement.setAttribute("data-theme", savedTheme);
  if (themeIcon) themeIcon.textContent = savedTheme === "dark" ? "☀️" : "🌙";

  if (themeBtn) {
    themeBtn.addEventListener("click", () => {
      const current = document.documentElement.getAttribute("data-theme");
      const nextTheme = current === "dark" ? "light" : "dark";
      document.documentElement.setAttribute("data-theme", nextTheme);
      localStorage.setItem("disasterwatch_theme", nextTheme);
      if (themeIcon) themeIcon.textContent = nextTheme === "dark" ? "☀️" : "🌙";
      showToast(`Switched to ${nextTheme} theme`, "info");
    });
  }

  // Mobile menu toggle
  const mobileToggle = document.getElementById("mobile-menu-toggle");
  const navLinks = document.getElementById("nav-links");
  if (mobileToggle && navLinks) {
    const closeMobileMenu = () => {
      navLinks.classList.remove("open");
      mobileToggle.setAttribute("aria-expanded", "false");
    };
    mobileToggle.addEventListener("click", () => {
      const isOpen = navLinks.classList.toggle("open");
      mobileToggle.setAttribute("aria-expanded", String(isOpen));
    });
    navLinks.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", closeMobileMenu);
    });
    document.addEventListener("click", (e) => {
      if (navLinks.classList.contains("open") && !navLinks.contains(e.target) && !mobileToggle.contains(e.target)) {
        closeMobileMenu();
      }
    });
  }

  // Active section scroll spy
  const sections = document.querySelectorAll("section[id]");
  window.addEventListener("scroll", () => {
    const scrollY = window.pageYOffset;
    sections.forEach((sec) => {
      const secHeight = sec.offsetHeight;
      const secTop = sec.offsetTop - 120;
      const secId = sec.getAttribute("id");
      const navLink = document.querySelector(`.nav-link[href="#${secId}"]`);

      if (navLink) {
        if (scrollY > secTop && scrollY <= secTop + secHeight) {
          navLink.classList.add("active");
        } else {
          navLink.classList.remove("active");
        }
      }
    });

    // Back-to-top button visibility
    const backToTop = document.getElementById("back-to-top-btn");
    if (backToTop) {
      if (scrollY > 350) backToTop.classList.add("visible");
      else backToTop.classList.remove("visible");
    }
  });

  // Back to top button action
  const backToTop = document.getElementById("back-to-top-btn");
  if (backToTop) {
    backToTop.addEventListener("click", () => {
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  }

  // Hero Locate Button
  const heroLocBtn = document.getElementById("hero-locate-btn");
  if (heroLocBtn) {
    heroLocBtn.addEventListener("click", () => {
      detectUserLocation(true);
    });
  }

  // Temperature unit toggle (°C / °F)
  const unitCBtn = document.getElementById("unit-c-btn");
  const unitFBtn = document.getElementById("unit-f-btn");
  if (unitCBtn && unitFBtn) {
    unitCBtn.addEventListener("click", () => {
      AppState.unit = "C";
      unitCBtn.classList.add("active");
      unitFBtn.classList.remove("active");
      if (AppState.weatherData) renderWeatherUI(AppState.weatherData);
    });
    unitFBtn.addEventListener("click", () => {
      AppState.unit = "F";
      unitFBtn.classList.add("active");
      unitCBtn.classList.remove("active");
      if (AppState.weatherData) renderWeatherUI(AppState.weatherData);
    });
  }

  // Alert filter pills (All / Earthquake / Flood / Storm / Fire / Other)
  const filterPills = document.getElementById("alerts-filter-pills");
  if (filterPills) {
    filterPills.querySelectorAll(".filter-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        filterPills.querySelectorAll(".filter-btn").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        AppState.activeFilter = btn.getAttribute("data-filter");
        renderAlertsGrid();
      });
    });
  }

  // Manual Refresh Button
  const refreshBtn = document.getElementById("refresh-alerts-btn");
  if (refreshBtn) {
    refreshBtn.addEventListener("click", async () => {
      if (AppState.isRefreshing) return;
      AppState.refreshCountdownSeconds = 300;
      await loadAllData();
      showToast("Live disaster feeds updated.", "info");
    });
  }

  // Auto-refresh countdown timer (every 5 minutes)
  initAutoRefreshTimer();
}

/**
 * Manages 5-minute auto-refresh interval with live countdown text.
 */
function initAutoRefreshTimer() {
  const counterEl = document.getElementById("auto-refresh-counter");

  if (AppState.autoRefreshInterval) clearInterval(AppState.autoRefreshInterval);

  AppState.autoRefreshInterval = setInterval(() => {
    AppState.refreshCountdownSeconds--;

    if (AppState.refreshCountdownSeconds <= 0) {
      AppState.refreshCountdownSeconds = 300;
      loadAllData();
    }

    if (counterEl) {
      const m = Math.floor(AppState.refreshCountdownSeconds / 60);
      const s = AppState.refreshCountdownSeconds % 60;
      counterEl.textContent = `Auto-refreshes in ${m}m ${s < 10 ? "0" : ""}${s}s`;
    }
  }, 1000);
}

function updateLastUpdatedText() {
  const lastUpdatedEl = document.getElementById("last-updated-text");
  if (lastUpdatedEl && AppState.lastUpdated) {
    lastUpdatedEl.textContent = `Updated: ${AppState.lastUpdated.toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit"
    })}`;
  }
}

// ==========================================
// 11. MAIN INITIALIZATION
// ==========================================

/**
 * Renders official agency portal links from OFFICIAL_PORTALS in data.js.
 */
function initOfficialPortals() {
  const portalsBar = document.getElementById("official-portals-bar");
  if (!portalsBar || typeof OFFICIAL_PORTALS === "undefined" || OFFICIAL_PORTALS.length === 0) return;

  const linksHtml = OFFICIAL_PORTALS.map(
    (p) =>
      `<a href="${sanitizeURL(p.url)}" target="_blank" rel="noopener noreferrer" title="${escapeHTML(p.agency)}">${escapeHTML(p.name)} ↗</a>`
  ).join(" &nbsp;|&nbsp; ");

  portalsBar.innerHTML = `<strong>Official Government &amp; Global Alert Portals: </strong>${linksHtml}`;
}

/**
 * Coordinates sequential and parallel loading of all features.
 * Uses a monotonic requestId so newer location selections supersede older in-flight loads.
 */
async function loadAllData() {
  const requestId = ++AppState.activeLoadRequestId;
  AppState.isRefreshing = true;

  const refreshBtn = document.getElementById("refresh-alerts-btn");
  const spinner = document.getElementById("refresh-spinner");
  const btnText = document.getElementById("refresh-btn-text");
  if (refreshBtn) refreshBtn.disabled = true;
  if (spinner) spinner.style.display = "inline-block";
  if (btnText) btnText.textContent = "Updating...";

  try {
    const { lat, lon } = AppState.location;

    // 1. Weather forecast & Multi-source AQI in parallel (needed for alerts computation)
    const [weather] = await Promise.all([
      loadWeatherForecast(lat, lon, requestId),
      loadAQIData(lat, lon, requestId)
    ]);
    if (requestId !== AppState.activeLoadRequestId) return;

    // 2. Parallel live multi-source alerts
    await loadAllAlerts(weather, requestId);
  } finally {
    if (requestId === AppState.activeLoadRequestId) {
      AppState.isRefreshing = false;
      if (refreshBtn) refreshBtn.disabled = false;
      if (spinner) spinner.style.display = "none";
      if (btnText) btnText.textContent = "🔄 Refresh Feeds";
    }
  }
}

/**
 * Entry point when DOM is ready.
 */
document.addEventListener("DOMContentLoaded", () => {
  console.log("DisasterWatch portal initializing...");

  // Initialize UI components
  initControls();
  initOfficialPortals();
  initAQISection();
  initDistrictSearch();
  initGuidanceSection();
  initFirstAidSection();
  initHelplinesSection();

  // Initial location detection and data load
  detectUserLocation();
});
