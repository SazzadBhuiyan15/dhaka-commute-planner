"use strict";

/*
  Dhaka Commute Planner
  Plain JavaScript, no dependencies.

  Distance model:
  - Each area has approximate centre coordinates.
  - Straight line distance uses the haversine formula.
  - Road distance = straight line distance x ROAD_FACTOR (1.35).
  - A minimum road distance keeps very close areas realistic.

  Fare and time figures are planning estimates only.
*/

const ROAD_FACTOR = 1.35;
const MIN_ROAD_KM = 0.8;
const STORAGE_KEY = "dhakaCommutePlanner.favourites.v1";

const AREAS = [
  { id: "gulshan", name: "Gulshan", lat: 23.7925, lon: 90.4078, metro: false },
  { id: "banani", name: "Banani", lat: 23.7937, lon: 90.4043, metro: false },
  { id: "baridhara", name: "Baridhara", lat: 23.8006, lon: 90.4213, metro: false },
  { id: "bashundhara", name: "Bashundhara R/A", lat: 23.8135, lon: 90.4338, metro: false },
  { id: "badda", name: "Badda", lat: 23.7806, lon: 90.4267, metro: false },
  { id: "rampura", name: "Rampura", lat: 23.7612, lon: 90.4214, metro: false },
  { id: "malibagh", name: "Malibagh", lat: 23.7516, lon: 90.4143, metro: false },
  { id: "uttara", name: "Uttara", lat: 23.8759, lon: 90.3795, metro: true },
  { id: "mirpur", name: "Mirpur", lat: 23.8223, lon: 90.3654, metro: true },
  { id: "pallabi", name: "Pallabi", lat: 23.8263, lon: 90.3648, metro: true },
  { id: "agargaon", name: "Agargaon", lat: 23.7778, lon: 90.3807, metro: true },
  { id: "farmgate", name: "Farmgate", lat: 23.7561, lon: 90.3872, metro: true },
  { id: "karwan-bazar", name: "Karwan Bazar", lat: 23.7518, lon: 90.3935, metro: true },
  { id: "shahbagh", name: "Shahbagh", lat: 23.7387, lon: 90.3958, metro: true },
  { id: "dhanmondi", name: "Dhanmondi", lat: 23.7461, lon: 90.3742, metro: false },
  { id: "mohammadpur", name: "Mohammadpur", lat: 23.7662, lon: 90.3589, metro: false },
  { id: "motijheel", name: "Motijheel", lat: 23.7330, lon: 90.4172, metro: true },
  { id: "jatrabari", name: "Jatrabari", lat: 23.7104, lon: 90.4344, metro: false },
  { id: "old-dhaka", name: "Old Dhaka", lat: 23.7110, lon: 90.4070, metro: false }
];

const TRAFFIC_HINTS = {
  light: "Early morning, late evening or a quiet holiday. Roads move close to their best pace.",
  moderate: "Typical weekday flow. Metro time stays steady because it runs above the traffic.",
  heavy: "Peak hour or rain. Road modes slow down a lot, so rail and two wheelers gain ground."
};

/*
  Fare model per mode:
  fare = max(minFare, baseFare + perKm x roadKm), optionally capped.
  Speeds are average km/h including stops, per traffic level.
  waitMinutes covers waiting, walking to a stop and boarding.
*/
const MODES = [
  {
    id: "bus",
    name: "Bus",
    icon: "\u{1F68C}",
    tagline: "Cheapest for most long trips",
    baseFare: 10,
    perKm: 2.6,
    minFare: 10,
    maxFare: null,
    waitMinutes: 8,
    speeds: { light: 22, moderate: 14, heavy: 8 },
    note: "Fare follows the usual per kilometre city bus pattern. Add extra time if you need to change buses."
  },
  {
    id: "metro",
    name: "Metro (MRT Line 6)",
    icon: "\u{1F687}",
    tagline: "Fast and predictable on its corridor",
    baseFare: 20,
    perKm: 4.5,
    minFare: 20,
    maxFare: 100,
    waitMinutes: 7,
    speeds: { light: 35, moderate: 35, heavy: 35 },
    note: "Includes walking to and from stations. Only available when both areas are near the MRT Line 6 corridor."
  },
  {
    id: "cng",
    name: "CNG auto-rickshaw",
    icon: "\u{1F6FA}",
    tagline: "Door to door, mid range",
    baseFare: 50,
    perKm: 16,
    minFare: 70,
    maxFare: null,
    waitMinutes: 5,
    speeds: { light: 28, moderate: 18, heavy: 11 },
    note: "Real fares are usually negotiated or metered with a premium, so treat this as a guide."
  },
  {
    id: "ride-car",
    name: "Ride-share car",
    icon: "\u{1F697}",
    tagline: "Comfortable, premium price",
    baseFare: 80,
    perKm: 34,
    minFare: 120,
    maxFare: null,
    waitMinutes: 6,
    speeds: { light: 30, moderate: 18, heavy: 10 },
    note: "Surge pricing in rain or peak hour can push the real fare well above this estimate."
  },
  {
    id: "ride-bike",
    name: "Ride-share bike",
    icon: "\u{1F3CD}\uFE0F",
    tagline: "Quick through traffic, solo only",
    baseFare: 45,
    perKm: 19,
    minFare: 70,
    maxFare: null,
    waitMinutes: 4,
    speeds: { light: 32, moderate: 22, heavy: 14 },
    note: "Best for one passenger with light luggage. Wear the helmet provided by the rider."
  },
  {
    id: "rickshaw",
    name: "Rickshaw",
    icon: "\u{1F6B2}",
    tagline: "Ideal for short neighbourhood hops",
    baseFare: 30,
    perKm: 24,
    minFare: 40,
    maxFare: null,
    waitMinutes: 3,
    speeds: { light: 12, moderate: 10, heavy: 7 },
    maxKm: 3.5,
    note: "Only offered up to about 3.5 km by road. Agree the fare before you start."
  }
];

const els = {
  origin: document.getElementById("origin"),
  destination: document.getElementById("destination"),
  swapBtn: document.getElementById("swapBtn"),
  trafficHint: document.getElementById("trafficHint"),
  tripsPerDay: document.getElementById("tripsPerDay"),
  daysPerMonth: document.getElementById("daysPerMonth"),
  sortBy: document.getElementById("sortBy"),
  saveFavouriteBtn: document.getElementById("saveFavouriteBtn"),
  saveMessage: document.getElementById("saveMessage"),
  routeSummary: document.getElementById("routeSummary"),
  cheapestVerdict: document.getElementById("cheapestVerdict"),
  fastestVerdict: document.getElementById("fastestVerdict"),
  monthlyVerdict: document.getElementById("monthlyVerdict"),
  modeCards: document.getElementById("modeCards"),
  modeTableBody: document.getElementById("modeTableBody"),
  favouriteList: document.getElementById("favouriteList"),
  emptyFavourites: document.getElementById("emptyFavourites"),
  clearFavouritesBtn: document.getElementById("clearFavouritesBtn"),
  areaCount: document.getElementById("areaCount")
};

function areaById(id) {
  return AREAS.find(function (area) { return area.id === id; }) || AREAS[0];
}

function toRadians(degrees) {
  return degrees * Math.PI / 180;
}

function haversineKm(a, b) {
  const earthRadiusKm = 6371;
  const dLat = toRadians(b.lat - a.lat);
  const dLon = toRadians(b.lon - a.lon);
  const lat1 = toRadians(a.lat);
  const lat2 = toRadians(b.lat);
  const h = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return 2 * earthRadiusKm * Math.asin(Math.sqrt(h));
}

function roadDistanceKm(origin, destination) {
  if (origin.id === destination.id) return 0;
  return Math.max(MIN_ROAD_KM, haversineKm(origin, destination) * ROAD_FACTOR);
}

function formatTaka(amount) {
  return "BDT " + Math.round(amount).toLocaleString("en-IN");
}

function formatMinutes(totalMinutes) {
  const rounded = Math.round(totalMinutes);
  if (rounded < 60) return rounded + " min";
  const hours = Math.floor(rounded / 60);
  const minutes = rounded % 60;
  return minutes === 0 ? hours + " hr" : hours + " hr " + minutes + " min";
}

function formatHours(totalMinutes) {
  const hours = totalMinutes / 60;
  return (Math.round(hours * 10) / 10).toLocaleString("en-IN") + " hr";
}

function clampNumber(value, min, max, fallback) {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(max, Math.max(min, Math.round(number)));
}

function currentSettings() {
  const trafficInput = document.querySelector('input[name="traffic"]:checked');
  return {
    origin: areaById(els.origin.value),
    destination: areaById(els.destination.value),
    traffic: trafficInput ? trafficInput.value : "moderate",
    tripsPerDay: clampNumber(els.tripsPerDay.value, 1, 10, 2),
    daysPerMonth: clampNumber(els.daysPerMonth.value, 1, 31, 22),
    sortBy: els.sortBy.value === "time" ? "time" : "cost"
  };
}

function availability(mode, origin, destination, roadKm) {
  if (roadKm === 0) {
    return { available: false, reason: "Origin and destination are the same area. A short walk is probably best." };
  }
  if (mode.id === "metro" && !(origin.metro && destination.metro)) {
    return { available: false, reason: "Not available for this pair. One or both areas are away from the MRT Line 6 corridor." };
  }
  if (mode.maxKm && roadKm > mode.maxKm) {
    return { available: false, reason: "Too far for a rickshaw. This mode is only offered up to about " + mode.maxKm + " km by road." };
  }
  return { available: true, reason: "" };
}

function estimateMode(mode, origin, destination, roadKm, settings) {
  const check = availability(mode, origin, destination, roadKm);
  if (!check.available) {
    return {
      mode: mode,
      available: false,
      reason: check.reason,
      fare: null,
      minutes: null,
      monthlyCost: null,
      monthlyMinutes: null
    };
  }

  let fare = mode.baseFare + mode.perKm * roadKm;
  fare = Math.max(mode.minFare, fare);
  if (mode.maxFare !== null) fare = Math.min(mode.maxFare, fare);
  fare = Math.round(fare);

  const speed = mode.speeds[settings.traffic];
  const minutes = mode.waitMinutes + (roadKm / speed) * 60;
  const tripsPerMonth = settings.tripsPerDay * settings.daysPerMonth;

  return {
    mode: mode,
    available: true,
    reason: "",
    fare: fare,
    minutes: minutes,
    monthlyCost: fare * tripsPerMonth,
    monthlyMinutes: minutes * tripsPerMonth
  };
}

function sortEstimates(estimates, sortBy) {
  return estimates.slice().sort(function (a, b) {
    if (a.available !== b.available) return a.available ? -1 : 1;
    if (!a.available) return a.mode.name.localeCompare(b.mode.name);
    if (sortBy === "time") {
      return a.minutes - b.minutes || a.fare - b.fare;
    }
    return a.fare - b.fare || a.minutes - b.minutes;
  });
}

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function render() {
  const settings = currentSettings();
  const roadKm = roadDistanceKm(settings.origin, settings.destination);
  const straightKm = haversineKm(settings.origin, settings.destination);

  els.trafficHint.textContent = TRAFFIC_HINTS[settings.traffic];

  if (roadKm === 0) {
    els.routeSummary.innerHTML =
      "<strong>" + escapeHtml(settings.origin.name) + "</strong> to <strong>" +
      escapeHtml(settings.destination.name) + "</strong>. Same area selected, so no fare estimate is needed. " +
      "Pick a different destination to compare modes.";
  } else {
    els.routeSummary.innerHTML =
      "<strong>" + escapeHtml(settings.origin.name) + "</strong> to <strong>" +
      escapeHtml(settings.destination.name) + "</strong>: about <strong>" + roadKm.toFixed(1) +
      " km by road</strong> (" + straightKm.toFixed(1) + " km straight line, road factor " + ROAD_FACTOR +
      "), in <strong>" + escapeHtml(settings.traffic) + "</strong> traffic. Monthly figures assume " +
      settings.tripsPerDay + " trip(s) a day on " + settings.daysPerMonth + " day(s) a month.";
  }

  const estimates = MODES.map(function (mode) {
    return estimateMode(mode, settings.origin, settings.destination, roadKm, settings);
  });
  const available = estimates.filter(function (item) { return item.available; });
  const sorted = sortEstimates(estimates, settings.sortBy);

  const cheapest = available.length
    ? available.reduce(function (best, item) { return item.fare < best.fare ? item : best; })
    : null;
  const fastest = available.length
    ? available.reduce(function (best, item) { return item.minutes < best.minutes ? item : best; })
    : null;

  els.cheapestVerdict.textContent = cheapest
    ? cheapest.mode.name + " at " + formatTaka(cheapest.fare)
    : "No mode available";
  els.fastestVerdict.textContent = fastest
    ? fastest.mode.name + " in about " + formatMinutes(fastest.minutes)
    : "No mode available";
  els.monthlyVerdict.textContent = available.length
    ? formatTaka(Math.min.apply(null, available.map(function (i) { return i.monthlyCost; }))) +
      " to " + formatTaka(Math.max.apply(null, available.map(function (i) { return i.monthlyCost; })))
    : "-";

  els.modeCards.innerHTML = sorted.map(function (item) {
    const badges = [];
    if (cheapest && item.mode.id === cheapest.mode.id) badges.push('<span class="badge">Cheapest</span>');
    if (fastest && item.mode.id === fastest.mode.id) badges.push('<span class="badge fast">Fastest</span>');

    if (!item.available) {
      return '<article class="mode-card unavailable">' +
        '<div class="mode-top"><div style="display:flex;gap:0.8rem;align-items:center">' +
        '<span class="mode-icon" aria-hidden="true">' + item.mode.icon + "</span>" +
        "<div><h3>" + escapeHtml(item.mode.name) + '</h3><p class="mode-tagline">' +
        escapeHtml(item.mode.tagline) + "</p></div></div></div>" +
        '<p class="mode-note">' + escapeHtml(item.reason) + "</p></article>";
    }

    return '<article class="mode-card">' +
      '<div class="mode-top"><div style="display:flex;gap:0.8rem;align-items:center">' +
      '<span class="mode-icon" aria-hidden="true">' + item.mode.icon + "</span>" +
      "<div><h3>" + escapeHtml(item.mode.name) + '</h3><p class="mode-tagline">' +
      escapeHtml(item.mode.tagline) + '</p></div></div><div class="badges">' + badges.join("") + "</div></div>" +
      '<div class="mode-figures">' +
      '<div><span class="figure-label">Fare</span><span class="figure-value">' + formatTaka(item.fare) + "</span></div>" +
      '<div><span class="figure-label">Travel time</span><span class="figure-value">' + formatMinutes(item.minutes) + "</span></div>" +
      "</div>" +
      '<div class="mode-monthly">Monthly: <strong>' + formatTaka(item.monthlyCost) + "</strong> and about <strong>" +
      formatHours(item.monthlyMinutes) + "</strong> of travel.</div>" +
      '<p class="mode-note">' + escapeHtml(item.mode.note) + "</p></article>";
  }).join("");

  els.modeTableBody.innerHTML = sorted.map(function (item) {
    if (!item.available) {
      return '<tr class="unavailable-row"><td><strong>' + escapeHtml(item.mode.name) +
        "</strong></td><td>-</td><td>-</td><td>-</td><td>-</td><td>" +
        escapeHtml(item.reason) + "</td></tr>";
    }
    return "<tr><td><strong>" + escapeHtml(item.mode.name) + "</strong></td><td>" +
      formatTaka(item.fare) + "</td><td>" + formatMinutes(item.minutes) + "</td><td>" +
      formatTaka(item.monthlyCost) + "</td><td>" + formatHours(item.monthlyMinutes) +
      "</td><td>" + escapeHtml(item.mode.note) + "</td></tr>";
  }).join("");
}

function loadFavourites() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter(function (item) {
      return item && areaById(item.originId).id === item.originId &&
        areaById(item.destinationId).id === item.destinationId;
    }) : [];
  } catch (error) {
    return [];
  }
}

function storeFavourites(favourites) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(favourites));
    return true;
  } catch (error) {
    return false;
  }
}

function renderFavourites() {
  const favourites = loadFavourites();
  els.emptyFavourites.style.display = favourites.length ? "none" : "block";
  els.clearFavouritesBtn.style.display = favourites.length ? "inline-block" : "none";

  els.favouriteList.innerHTML = favourites.map(function (item, index) {
    const origin = areaById(item.originId);
    const destination = areaById(item.destinationId);
    const roadKm = roadDistanceKm(origin, destination);
    return '<li class="favourite-item"><div><strong>' +
      escapeHtml(origin.name) + " to " + escapeHtml(destination.name) + "</strong><span>About " +
      roadKm.toFixed(1) + " km by road, " + escapeHtml(item.traffic || "moderate") + " traffic, " +
      (item.tripsPerDay || 2) + " trip(s) a day, " + (item.daysPerMonth || 22) + " day(s) a month</span></div>" +
      '<div class="favourite-actions">' +
      '<button class="small-btn" type="button" data-load-favourite="' + index + '">Load</button>' +
      '<button class="small-btn danger" type="button" data-delete-favourite="' + index + '">Delete</button>' +
      "</div></li>";
  }).join("");
}

function saveFavourite() {
  const settings = currentSettings();
  if (settings.origin.id === settings.destination.id) {
    els.saveMessage.textContent = "Pick two different areas before saving a favourite.";
    return;
  }

  const favourites = loadFavourites();
  const entry = {
    originId: settings.origin.id,
    destinationId: settings.destination.id,
    traffic: settings.traffic,
    tripsPerDay: settings.tripsPerDay,
    daysPerMonth: settings.daysPerMonth,
    savedAt: new Date().toISOString()
  };

  const duplicate = favourites.some(function (item) {
    return item.originId === entry.originId &&
      item.destinationId === entry.destinationId &&
      item.traffic === entry.traffic &&
      item.tripsPerDay === entry.tripsPerDay &&
      item.daysPerMonth === entry.daysPerMonth;
  });

  if (duplicate) {
    els.saveMessage.textContent = "That exact trip is already in your favourites.";
    return;
  }

  favourites.unshift(entry);
  if (storeFavourites(favourites.slice(0, 30))) {
    els.saveMessage.textContent = "Saved " + settings.origin.name + " to " + settings.destination.name + " to favourites.";
    renderFavourites();
  } else {
    els.saveMessage.textContent = "Could not save. Browser storage may be unavailable or full.";
  }
}

function applyFavourite(index) {
  const favourites = loadFavourites();
  const item = favourites[index];
  if (!item) return;

  els.origin.value = item.originId;
  els.destination.value = item.destinationId;
  els.tripsPerDay.value = item.tripsPerDay || 2;
  els.daysPerMonth.value = item.daysPerMonth || 22;

  const traffic = ["light", "moderate", "heavy"].includes(item.traffic) ? item.traffic : "moderate";
  document.querySelectorAll('input[name="traffic"]').forEach(function (input) {
    input.checked = input.value === traffic;
  });

  els.saveMessage.textContent = "Loaded favourite: " + areaById(item.originId).name +
    " to " + areaById(item.destinationId).name + ".";
  render();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function populateAreas() {
  const options = AREAS.slice()
    .sort(function (a, b) { return a.name.localeCompare(b.name); })
    .map(function (area) {
      return '<option value="' + area.id + '">' + escapeHtml(area.name) + "</option>";
    })
    .join("");

  els.origin.innerHTML = options;
  els.destination.innerHTML = options;
  els.origin.value = "gulshan";
  els.destination.value = "motijheel";
  els.areaCount.textContent = String(AREAS.length);
}

function init() {
  populateAreas();
  render();
  renderFavourites();

  [els.origin, els.destination, els.sortBy].forEach(function (el) {
    el.addEventListener("change", function () {
      els.saveMessage.textContent = "";
      render();
    });
  });

  [els.tripsPerDay, els.daysPerMonth].forEach(function (el) {
    el.addEventListener("input", render);
    el.addEventListener("change", function () {
      const settings = currentSettings();
      els.tripsPerDay.value = settings.tripsPerDay;
      els.daysPerMonth.value = settings.daysPerMonth;
      render();
    });
  });

  document.querySelectorAll('input[name="traffic"]').forEach(function (input) {
    input.addEventListener("change", render);
  });

  els.swapBtn.addEventListener("click", function () {
    const currentOrigin = els.origin.value;
    els.origin.value = els.destination.value;
    els.destination.value = currentOrigin;
    els.saveMessage.textContent = "";
    render();
  });

  els.saveFavouriteBtn.addEventListener("click", saveFavourite);

  els.clearFavouritesBtn.addEventListener("click", function () {
    storeFavourites([]);
    els.saveMessage.textContent = "All favourite trips cleared.";
    renderFavourites();
  });

  els.favouriteList.addEventListener("click", function (event) {
    const loadButton = event.target.closest("[data-load-favourite]");
    const deleteButton = event.target.closest("[data-delete-favourite]");

    if (loadButton) {
      applyFavourite(Number(loadButton.getAttribute("data-load-favourite")));
      return;
    }

    if (deleteButton) {
      const favourites = loadFavourites();
      favourites.splice(Number(deleteButton.getAttribute("data-delete-favourite")), 1);
      storeFavourites(favourites);
      els.saveMessage.textContent = "Favourite removed.";
      renderFavourites();
    }
  });
}

document.addEventListener("DOMContentLoaded", init);
