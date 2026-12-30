import "./style.css";
import { createStays } from "./stays.js";
import airList from "../public/airports.json";
import { getItinerary, getAffinity, getRates } from "./services.js";
import {
  defaultFilters,
  regionNames,
  searchTrips,
  parseSearch,
} from "./search.js";
import { createDirectory } from "./locations.js";
import { icon } from "./icons.js";
import {
  gateways,
  airportCity,
  destinations,
  styles,
  resolveDestination,
} from "./catalog.js";
import {
  estimate,
  itinerary,
  bookingLinks,
  bookingAid,
  dateAfter,
  daysBetween,
  referenceRates,
} from "./planner.js";

const $ = (s) => document.querySelector(s);
const esc = (v) =>
  String(v ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const img = (d) =>
  "images/" + d.image + (d.image === "manarola" ? ".webp" : ".jpg");
const today = () => {
  const t = new Date();
  return [
    t.getFullYear(),
    String(t.getMonth() + 1).padStart(2, "0"),
    String(t.getDate()).padStart(2, "0"),
  ].join("-");
};
const dateText = (date, opts = { month: "short", day: "numeric" }) =>
  new Intl.DateTimeFormat("en", opts).format(new Date(date + "T12:00:00"));
function stored(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}
function persist(key, v) {
  try {
    localStorage.setItem(key, JSON.stringify(v));
    return true;
  } catch {
    return false;
  }
}
let currency = stored("wayfar-currency", "USD"),
  rates = referenceRates,
  fxLabel = "Planning reference rates";
if (typeof currency !== "string" || typeof rates[currency] !== "number")
  currency = "USD";
const trip = {
  origin: "JFK",
  start: dateAfter(today(), 45),
  end: dateAfter(today(), 52),
  guests: 1,
  budget: 2500,
  ...defaultFilters(),
};
let affinity = {},
  affinityBrief = "";
const airports = new Map(airList.map((a) => [a[0], a]));
const directory = createDirectory(airports);
const pageSize = 9;
let saved = stored("wayfar-saved", []),
  slide = 0,
  search = { sort: "best" },
  destinationInput,
  visibleCount = pageSize,
  ranked = false,
  active = null,
  session = 0;
saved = Array.isArray(saved)
  ? saved.filter((entry) => entry?.d?.id && entry.trip?.origin)
  : [];
const cash = (n) =>
  new Intl.NumberFormat("en", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(n * rates[currency]);
const categoryIcons = {
  "All trips": "compass",
  Coastal: "waves",
  Culture: "landmark",
  Outdoors: "mountain",
  "City breaks": "building-2",
};
const serviceIcons = {
  Flights: "plane",
  Hotels: "bed-double",
  Cars: "car-front",
  Cruises: "ship",
  Activities: "tickets",
};
const heroSlides = [
  ["manarola", "Manarola, Italy", "Cinque Terre"],
  ["kyoto", "Kyoto, Japan", "Higashiyama"],
  ["cape-town", "Cape Town, South Africa", "Cape Peninsula"],
];
const app = $("#app"),
  dlg = $("#dialog");
const btn = (action, label, cl = "", attrs = "") =>
  '<button type="button" class="' +
  cl +
  '" data-action="' +
  action +
  '" ' +
  attrs +
  ">" +
  label +
  "</button>";
const closeBtn = () =>
  btn("close", icon("x"), "round close", 'aria-label="Close dialog"');
function notify(message) {
  const el = $("#toast");
  el.textContent = message;
  el.classList.add("on");
  clearTimeout(notify.timer);
  notify.timer = setTimeout(() => el.classList.remove("on"), 2800);
}
function dialog(content, wide = false) {
  dlg.className = wide ? "wide" : "";
  $("#dialog-body").innerHTML = content;
  if (!dlg.open) dlg.showModal();
  dlg.scrollTop = 0;
}
function header() {
  return (
    '<header><div class="bar"><a class="brand" href="#top" aria-label="Wayfar home"><i>' +
    icon("navigation", 22) +
    '</i>wayfar<span>.</span></a><nav aria-label="Primary">' +
    '<button type="button" data-stay="home" class="navlink selected">' +
    icon("bed-double", 17) +
    " Stays</button>" +
    '<button type="button" data-stay="planner" class="navlink">' +
    icon("route", 17) +
    " AI trip planner</button>" +
    ["Flights", "Cars", "Cruises"]
      .map((k) =>
        btn(
          "booking",
          icon(serviceIcons[k], 16) + k,
          "navlink",
          'data-kind="' + k + '"',
        ),
      )
      .join("") +
    '</nav><div class="header-right">' +
    btn(
      "currency",
      icon("globe", 16) +
        '<b id="currency">' +
        currency +
        "</b>" +
        icon("chevron-down", 12),
      "currency",
    ) +
    btn(
      "saved",
      icon("bookmark", 16) +
        '<span>Saved trips</span><small id="saved-count">' +
        saved.length +
        "</small>",
      "saved-btn",
      'aria-label="Saved trips"',
    ) +
    '<button type="button" class="my-bookings" data-stay="account" aria-label="My bookings">' +
    icon("luggage", 17) +
    "<span>My bookings</span></button></div></div></header>"
  );
}
function hero() {
  return `<section class="hero">
    <div class="intro" id="planner">
      <div class="eyebrow"><span class="rule"></span>Trip planner</div>
      <div class="headline"><h1>Where to <em>next?</em></h1>
        <div class="sky-trail" aria-hidden="true"><span></span>${icon("plane", 29)}</div>
      </div>
      <p>Search a destination or leave it open for ideas.</p>
      ${locationSearch("destination-search", true)}
      <div class="fields" id="fields"></div>
    </div>
    <div class="hero-photo" id="hero-photo"></div>
  </section>`;
}
function photo() {
  const [id, name, area] = heroSlides[slide];
  const d = destinations.find((item) => item.id === id);
  $("#hero-photo").innerHTML =
    `<img class="fade" src="${img(d)}" alt="${name} landscape">
    <div class="photo-shade"></div>
    <div class="photo-num"><span></span> 0${slide + 1} / 0${heroSlides.length}</div>
    <button class="caption" data-action="detail" data-id="${id}" aria-label="Plan a trip to ${name}">
      <small>${icon("map-pin", 14)} ${area}</small>
      <strong>${name} ${icon("arrow-up-right", 19)}</strong>
    </button>
    <div class="slide-buttons">
      ${btn("prev", icon("chevron-left", 18), "round", 'aria-label="Previous photograph"')}
      ${btn("next", icon("chevron-right", 18), "round", 'aria-label="Next photograph"')}
    </div>`;
}

function field(action, label, val, ic) {
  return btn(
    action,
    icon(ic, 20) +
      "<span><small>" +
      label +
      "</small><strong>" +
      esc(val) +
      "</strong></span>" +
      icon("chevron-down", 13),
    "field",
  );
}
function fields() {
  const origin = airports.get(trip.origin);
  $("#fields").innerHTML =
    field(
      "origin",
      "Leaving from",
      airportCity(origin) + " (" + trip.origin + ")",
      "plane-takeoff",
    ) +
    field(
      "dates",
      "Travel dates",
      dateText(trip.start) + " – " + dateText(trip.end),
      "calendar-days",
    ) +
    field("budget", "Total budget", cash(trip.budget), "wallet") +
    field(
      "guests",
      "Travelers",
      trip.guests + " adult" + (trip.guests === 1 ? "" : "s"),
      "users",
    ) +
    btn(
      "preferences",
      icon("sliders-horizontal", 16) +
        " Advanced filters" +
        (activeFilters().length ? " (" + activeFilters().length + ")" : ""),
      "text-btn advanced",
    ) +
    btn("plan", "Find trips " + icon("arrow-right", 18), "primary");
}
function shell() {
  app.innerHTML =
    header() +
    '<main id="top"><div id="stay-root"></div><div id="planning" hidden>' +
    hero() +
    '<section id="explore"><div class="section-head"><h2 id="guide-title"></h2><div id="result-tools"></div>' +
    '</div><div class="filters" id="filters"></div><div id="summary" aria-live="polite"></div><div id="cards" class="cards"></div><div id="more"></div></section></div><section class="desk" id="desk"><div><div class="eyebrow"><span class="rule"></span> BOOKING DESK</div><h2>Piece it all together.</h2><p>Compare your options and finish your booking with the provider.</p></div><div class="service-grid">' +
    Object.entries(serviceIcons)
      .map(([k, ic]) =>
        btn(
          "booking",
          icon(ic, 24) + "<span>" + k + "</span>" + icon("arrow-up-right", 13),
          "service",
          'data-kind="' + k + '"',
        ),
      )
      .join("") +
    '</div></section></main><footer><b>wayfar.</b><a href="./credits.html">Image credits</a>' +
    '<button class="text-btn" data-stay="partner">Hotel partners</button><button class="text-btn" data-stay="admin">Admin</button>' +
    btn("top", "Back to top ↑", "text-btn") +
    "</footer>";
  destinationInput = setupSearch("destination-search", { inline: true });
  photo();
  fields();
  guide();
}
function tripKey(d, t) {
  return [
    d.id,
    t.origin,
    t.start,
    t.end,
    t.guests,
    t.budget,
    t.brief,
    t.style,
  ].join("|");
}
function isSaved(d, t) {
  return saved.some((s) => tripKey(s.d, s.trip) === tripKey(d, t));
}
function markSaved(d, t, days) {
  const key = tripKey(d, t);
  const found = saved.some((s) => tripKey(s.d, s.trip) === key);
  const next = found
    ? saved.filter((s) => tripKey(s.d, s.trip) !== key)
    : [...saved, { d, trip: { ...t }, days: days || itinerary(t, d) }];
  if (!persist("wayfar-saved", next)) {
    notify("Your browser could not save this trip.");
    return;
  }
  saved = next;
  $("#saved-count").textContent = saved.length;
  notify(found ? "Trip removed from saved trips" : "Trip saved on this device");
  guide();
}
function bookmark(d) {
  const marked = isSaved(d, trip);
  return btn(
    "heart",
    icon("bookmark", 17),
    "bookmark " + (marked ? "marked" : ""),
    `aria-label="Save trip to ${esc(d.city)}" aria-pressed="${marked}" data-id="${esc(d.id)}"`,
  );
}
function featureCard(d) {
  const cost = estimate(trip, d, airports);
  return `<article class="card">
    <button class="card-link" data-action="detail" data-id="${d.id}" aria-label="Plan a trip to ${esc(d.city)}">
      <img loading="lazy" src="${img(d)}" alt="${esc(d.city)}">
      <span class="card-shade"></span>
      <span class="card-type">${icon(categoryIcons[d.style], 12)}${d.style}</span>
      <span class="card-caption"><small>${esc(d.country)}</small><strong>${esc(d.city)}</strong></span>
    </button>
    ${bookmark(d)}
    <div class="card-info"><span>${cash(cost.total)} est. total</span><small>${stayLabel(cost.nights)}</small></div>
  </article>`;
}
const stayLabel = (nights) => nights + (nights === 1 ? " night" : " nights");
function resultRow({ d, cost }) {
  const over = cost.total > trip.budget;
  const route = trip.origin + " → " + d.airport;
  const onward = gateways.some((g) => g.id === d.id);
  return `<article class="result-row">
    <button class="result-main" data-action="detail" data-id="${esc(d.id)}">
      ${d.image ? `<img loading="lazy" src="${img(d)}" alt="">` : `<span class="iata">${d.airport}</span>`}
      <span class="result-city"><strong>${esc(d.city)}</strong><small>${esc(d.country)}</small></span>
      <span class="route"><b>${route}</b><small>${cost.km.toLocaleString("en")} km${onward ? " · onward travel" : ""}</small></span>
      <span class="price"><strong>${cash(cost.total)}</strong><small class="${over ? "over" : ""}">${over ? cash(cost.total - trip.budget) + " over" : "In budget"}</small></span>
      ${icon("chevron-right", 17)}
    </button>${bookmark(d)}
  </article>`;
}
function activeFilters() {
  return [
    trip.region,
    trip.maxKm ? "Up to " + trip.maxKm.toLocaleString("en") + " km" : "",
    trip.withinBudget ? "Within budget" : "",
    trip.style !== "All trips" ? trip.style : "",
    trip.brief ? "Interests" : "",
  ].filter(Boolean);
}
function guide() {
  const actions = $("#result-tools");
  const list = $("#cards");
  const more = $("#more");
  const summary = $("#summary");
  $("#filters").innerHTML = styles
    .map((k) =>
      btn(
        "filter",
        icon(categoryIcons[k], 14) + k,
        "chip " + (trip.style === k ? "active" : ""),
        `data-id="${k}" aria-pressed="${k === trip.style}"`,
      ),
    )
    .join("");
  if (!ranked) {
    $("#guide-title").textContent = "Trip inspiration";
    actions.innerHTML = btn(
      "all",
      "Explore all " + icon("arrow-up-right", 16),
      "outline",
    );
    list.className = "cards";
    list.innerHTML = destinations
      .filter((d) => d.image && d.airport !== trip.origin)
      .slice(0, 3)
      .map(featureCard)
      .join("");
    summary.textContent = "";
    more.innerHTML = "";
    return;
  }
  const matches = searchTrips(directory, airports, trip, {
    ...search,
    affinity: trip.brief === affinityBrief ? affinity : {},
  });
  const title = directory.countries.find(
    (c) => c.name.toLowerCase() === search.query.toLowerCase(),
  )?.name;
  const place = [title || search.query, search.countryName]
    .filter(Boolean)
    .join(", ");
  $("#guide-title").textContent = place || trip.region || "Your trip matches";
  actions.innerHTML =
    btn("preferences", icon("sliders-horizontal", 15) + " Filters", "outline") +
    `<select id="sort" aria-label="Sort trips">
      <option value="best">Best match</option>
      <option value="price">Lowest cost</option>
      <option value="distance">Shortest distance</option>
    </select>`;
  $("#sort").value = search.sort;
  $("#sort").onchange = (e) => {
    search.sort = e.target.value;
    visibleCount = pageSize;
    guide();
    $("#sort").focus({ preventScroll: true });
  };
  const n = matches.length;
  const facts = [
    trip.origin,
    stayLabel(daysBetween(trip.start, trip.end)),
    trip.guests + " adult" + (trip.guests === 1 ? "" : "s"),
    cash(trip.budget) + " budget",
    ...activeFilters().filter(
      (v) => v !== trip.style && v !== $("#guide-title").textContent,
    ),
  ];
  summary.innerHTML = `<div><b>${n.toLocaleString("en")} ${n === 1 ? "option" : "options"}</b> from ${esc(facts.join(" · "))} · Estimated totals</div>
    <div class="summary-buttons">${btn("top", "Edit trip", "text-btn")} ${btn("reset", "Clear search", "text-btn")}</div>`;
  const suggestion =
    !n &&
    !directory.search(search.query, { country: search.country }).places.length
      ? directory.suggest(search.query, {
          country: search.country,
          origin: trip.origin,
        })
      : null;
  list.className = "result-list";
  list.innerHTML = n
    ? matches.slice(0, visibleCount).map(resultRow).join("")
    : `<div class="empty"><h3>No trips match this search</h3>
      <p>${activeFilters().length ? "Try a wider area, a different travel style or a higher budget." : "Check the spelling or choose another destination or departure airport."}</p>
      ${suggestion ? btn("correct", "Did you mean " + esc(suggestion) + "?", "outline", 'data-name="' + esc(suggestion) + '"') : activeFilters().length ? btn("reset-filters", "Remove filters", "outline") : btn("top", "Edit search", "outline")}</div>`;
  more.innerHTML =
    (n > visibleCount
      ? btn(
          "more",
          "Show " +
            Math.min(pageSize, n - visibleCount) +
            " more " +
            icon("chevron-down", 15),
          "outline",
        )
      : "") +
    (n
      ? "<p>Estimated totals for your whole group include return flights, stays and daily costs. Distances are one way to the arrival airport. Check live prices with providers.</p>"
      : "");
}

function runSearch() {
  const { query, changes, error } = destinationInput.read();
  if (error) {
    notify(error);
    return;
  }
  const { nights, ...updates } = changes;
  Object.assign(trip, updates);
  if (nights) trip.end = dateAfter(trip.start, nights);
  destinationInput.setQuery(query);
  const country = destinationInput.country;
  search = {
    query,
    country: country?.code,
    countryName: country?.name,
    sort: "best",
  };
  ranked = true;
  visibleCount = pageSize;
  fields();
  guide();
  matchBrief();
  scrollToEl("explore");
}

function form(title, body, action = "apply", label = "Apply changes") {
  dialog(
    closeBtn() +
      "<h2>" +
      title +
      '</h2><form id="edit" data-form="' +
      action +
      '">' +
      body +
      '<button class="primary" type="submit">' +
      label +
      " " +
      icon("check", 16) +
      "</button></form>",
  );
}
function locationSearch(id, inline = false) {
  return `<div class="location-search${inline ? " inline-search" : ""}">
    ${inline ? '<div class="selected-country"></div>' : ""}
    <div class="search-line">
      ${icon("search", 19)}
      <input type="search" id="${id}" aria-label="Search countries, cities or airports"
        placeholder="${inline ? "Country, city, airport or trip idea" : "Country, city or airport"}" maxlength="160" autocomplete="off" spellcheck="false"
        aria-controls="${id}-results" aria-expanded="${!inline}" />
      ${inline ? '<button type="button" aria-label="Browse countries" class="browse">' + icon("chevron-down", 18) + "</button>" : ""}
    </div>
    <div class="locations" id="${id}-results" ${inline ? "hidden" : ""}>
      <div class="location-scope"></div>
      <div class="option-list"></div>
    </div>
  </div>`;
}

function countryOption(country) {
  const via = country.places[0].type === "gateway";
  const count = country.places.filter((p) => p.type === "airport").length;
  const label = via
    ? "Via nearby airports"
    : count + (count === 1 ? " airport" : " airports");
  return `<button type="button" class="option country-option" data-country="${country.code}">
    <code>${country.code}</code><b>${esc(country.name)}</b>
    <small>${label}</small>${icon("chevron-right", 15)}
  </button>`;
}

function placeOption(place, departure, kind) {
  let subtitle = place.name;
  if (place.type === "gateway")
    subtitle =
      "Via " +
      place.airportCity +
      ", " +
      place.airportCountry +
      " · onward travel required";
  if (place.type === "guide")
    subtitle = "Via " + place.airportCity + " · destination guide";
  return btn(
    departure ? "pick-origin" : "pick-destination",
    `<span><b>${esc(place.city)}, ${esc(place.country)}</b><small>${esc(subtitle)}</small></span>
    <code>${place.iata}</code>`,
    "option",
    'data-id="' +
      (departure ? place.iata : place.id) +
      '"' +
      (kind ? ' data-kind="' + kind + '"' : ""),
  );
}

function setupSearch(id, { departure = false, kind, inline = false } = {}) {
  const input = document.getElementById(id);
  const wrapper = input.closest(".location-search");
  const panel = wrapper.querySelector(".locations");
  const scope = panel.querySelector(".location-scope");
  const results = panel.querySelector(".option-list");
  const originalHint = input.placeholder;
  const originalLabel = input.getAttribute("aria-label");
  let country = null;

  function read() {
    return parseSearch(input.value, currency, rates, directory);
  }
  function render() {
    const query = input.value.trim();
    const matches = directory.search(query, {
      country: country?.code,
      origin: trip.origin,
      departure,
    });
    let html = "";
    if (inline && query) {
      const parsed = read();
      if (
        parsed.error ||
        Object.keys(parsed.changes).length ||
        !parsed.query ||
        /\s+or\s+/i.test(query)
      ) {
        results.innerHTML = parsed.error
          ? `<p class="no-results" role="status">${esc(parsed.error)}</p>`
          : btn(
              "search-phrase",
              `${icon("search", 16)}<span><b>Search for “${esc(query)}”</b><small>Compare trips with these preferences</small></span>${icon("arrow-right", 16)}`,
              "option",
            );
        return;
      }
    }
    if (!query && !country && inline) {
      html +=
        `<div class="search-group">Try a search</div>` +
        [
          "Beaches in Europe under " +
            Math.round(2000 * rates[currency]).toLocaleString("en"),
          "5 nights in Japan for 2",
          "Italy or Greece",
        ]
          .map(
            (idea) =>
              `<button type="button" class="option idea" data-idea="${esc(idea)}">${icon("search", 15)} ${esc(idea)}</button>`,
          )
          .join("");
    }
    if (!query && !country && kind) {
      html +=
        '<div class="search-group">Destination guides</div>' +
        destinations
          .filter((d) => d.airport !== trip.origin)
          .map((d) =>
            btn(
              "book-destination",
              "<span><b>" +
                esc(d.city) +
                "</b><small>" +
                esc(d.country) +
                "</small></span>" +
                icon("arrow-up-right", 16),
              "option",
              'data-id="' + d.id + '" data-kind="' + kind + '"',
            ),
          )
          .join("");
    }
    if (matches.countries.length) {
      const countries = query
        ? matches.countries.slice(0, 5)
        : matches.countries;
      html +=
        '<div class="search-group">Countries &amp; territories</div>' +
        countries.map(countryOption).join("");
    }
    if (matches.places.length) {
      const rows = country ? matches.places : matches.places.slice(0, 16);
      if (!country)
        html += '<div class="search-group">Cities &amp; airports</div>';
      html += rows.map((p) => placeOption(p, departure, kind)).join("");
    }
    if (!html) {
      const suggestion = directory.suggest(query, {
        country: country?.code,
        origin: trip.origin,
        departure,
      });
      html = suggestion
        ? btn(
            "suggest",
            "Did you mean " + esc(suggestion) + "?",
            "option suggestion",
            'data-name="' + esc(suggestion) + '"',
          )
        : '<p class="no-results" role="status">' +
          (country && !query
            ? "Your departure airport is the only one listed here. Choose a different departure or destination."
            : country
              ? "No match here. Try another city or airport, or return to all countries."
              : "No matches. Try a country, city or three-letter airport code.") +
          "</p>";
    }
    results.innerHTML = html;
    results.scrollTop = 0;
  }

  function selectCountry(selected, showResults = true) {
    country = selected;
    scope.innerHTML = selected
      ? '<button class="text-btn" type="button" data-back>' +
        icon("arrow-left", 15) +
        "All countries</button><strong>" +
        esc(selected.name) +
        "</strong>"
      : "";
    if (inline) {
      wrapper.querySelector(".selected-country").innerHTML = selected
        ? `<button type="button" class="chip" aria-label="Remove ${esc(selected.name)}">${esc(selected.name)} ${icon("x", 13)}</button>`
        : "";
      if (selected)
        scope.innerHTML += btn(
          "compare",
          "Compare all " + icon("arrow-right", 14),
          "text-btn compare",
        );
    }
    input.value = "";
    input.placeholder = selected ? "Search cities or airports" : originalHint;
    input.setAttribute(
      "aria-label",
      selected
        ? "Search cities or airports in " + selected.name
        : originalLabel,
    );
    if (showResults) {
      render();
      input.focus({ preventScroll: true });
    }
  }

  function open() {
    if (!panel.hidden) return;
    render();
    panel.hidden = false;
    input.setAttribute("aria-expanded", "true");
  }
  function close() {
    if (!inline) return;
    panel.hidden = true;
    input.setAttribute("aria-expanded", "false");
  }

  panel.addEventListener("click", (event) => {
    const countryBtn = event.target.closest("[data-country]");
    if (countryBtn) {
      selectCountry(
        directory.countries.find((c) => c.code === countryBtn.dataset.country),
      );
    } else if (event.target.closest("[data-back]")) {
      selectCountry(null);
    } else if (event.target.closest('[data-action="suggest"]')) {
      input.value = event.target.closest("[data-name]").dataset.name;
      render();
      input.focus();
    } else if (event.target.closest("[data-idea]")) {
      Object.assign(trip, defaultFilters());
      input.value = event.target.closest("[data-idea]").dataset.idea;
      runSearch();
    } else if (
      event.target.closest('[data-action="pick-destination"]') &&
      inline
    ) {
      close();
      selectCountry(null, false);
    }
  });
  input.addEventListener("input", () => (panel.hidden ? open() : render()));
  wrapper.addEventListener("keydown", (event) => {
    if (event.isComposing) return;
    if (event.key === "Escape" && inline && !panel.hidden) {
      event.preventDefault();
      input.focus({ preventScroll: true });
      close();
      return;
    }
    if (event.key === "Enter" && event.target === input) {
      event.preventDefault();
      open();
      const option = results.querySelector("button");
      if (inline && (!input.value.trim() || !option)) runSearch();
      else option?.click();
      return;
    }
    if (!["ArrowUp", "ArrowDown"].includes(event.key)) return;
    event.preventDefault();
    open();
    const options = [...results.querySelectorAll("button")];
    const next =
      options.indexOf(event.target) + (event.key === "ArrowDown" ? 1 : -1);
    (options[next] || input).focus();
  });
  if (inline) {
    input.addEventListener("click", open);
    wrapper.querySelector(".selected-country").onclick = () => {
      selectCountry(null, false);
      input.focus();
      if (panel.hidden) open();
      else render();
    };
    wrapper.querySelector(".browse").onclick = () => {
      if (panel.hidden) {
        input.focus();
        open();
      } else close();
    };
    wrapper.addEventListener("focusout", (event) => {
      if (event.relatedTarget && !wrapper.contains(event.relatedTarget))
        close();
    });
    document.addEventListener("pointerdown", (event) => {
      if (!wrapper.contains(event.target)) close();
    });
    return {
      read,
      get country() {
        return country;
      },
      setQuery(value) {
        input.value = value;
        close();
      },
      reset() {
        selectCountry(null, false);
        close();
      },
    };
  } else {
    render();
    input.focus();
  }
}
function airportSearch(kind) {
  const title = kind ? "Where are you going?" : "Where are you leaving from?";
  dialog(closeBtn() + "<h2>" + title + "</h2>" + locationSearch("air-search"));
  setupSearch("air-search", { departure: !kind, kind });
}
function markDuration() {
  const f = $("#edit");
  const days = daysBetween(f.start.value, f.end.value);
  for (const button of f.querySelectorAll("[data-nights]")) {
    const selected = Number(button.dataset.nights) === days;
    button.setAttribute("aria-pressed", selected);
    button.classList.toggle("active", selected);
  }
}
function edit(action) {
  switch (action) {
    case "dates":
    case "guests":
    case "budget": {
      const budget = Math.max(1, Math.round(trip.budget * rates[currency]));
      form(
        "Trip details",
        `<div class="pair">
          <label>Departure<input type="date" name="start" required min="${today()}" value="${trip.start}"></label>
          <label>Return<input type="date" name="end" required min="${dateAfter(trip.start, 1)}" max="${dateAfter(trip.start, 30)}" value="${trip.end}"></label>
        </div>
        <div class="durations">
          ${[3, 5, 7, 14].map((n) => btn("duration", stayLabel(n), "chip", `data-nights="${n}"`)).join("")}
        </div>
        <p>Choose a stay of 1 to 30 nights.</p>
        <div class="pair">
          <label>Budget (${currency})<input type="number" name="budget" min="1" max="${Math.max(999999999, budget)}" step="1" required value="${budget}"></label>
          <label>Adults<input type="number" name="guests" min="1" max="12" step="1" required value="${trip.guests}"></label>
        </div>
        <p>Use the total for everyone, including flights, rooms, meals, local transport and activities.</p>`,
        "details",
        "Apply changes",
      );
      const f = $("#edit");
      f.dataset.rate = rates[currency];
      f.elements[action === "dates" ? "start" : action].focus();
      f.start.onchange = () => {
        if (!f.start.value || !f.start.validity.valid) return;
        f.end.min = dateAfter(f.start.value, 1);
        f.end.max = dateAfter(f.start.value, 30);
        if (!f.end.validity.valid)
          f.end.value = dateAfter(
            f.start.value,
            daysBetween(trip.start, trip.end),
          );
        markDuration();
      };
      f.end.onchange = markDuration;
      markDuration();
      break;
    }

    case "preferences": {
      const options = (values, current) =>
        values
          .map(
            (v) =>
              `<option ${v === current ? "selected" : ""}>${esc(v)}</option>`,
          )
          .join("");
      form(
        "Advanced filters",
        `<label>Region<select name="region"><option value="">Anywhere</option>${options(regionNames, trip.region)}</select></label>
          <label>Travel style<select name="style">${options(styles, trip.style)}</select></label>
          <label>Maximum distance from ${trip.origin} (km)
            <input name="maxKm" type="number" min="1" max="20040" step="1" placeholder="Any distance" value="${trip.maxKm || ""}">
          </label>
          <label class="check-row"><input type="checkbox" name="withinBudget" ${trip.withinBudget ? "checked" : ""}>
            Only trips within ${cash(trip.budget)}</label>
          <label>Interests and pace <small>Optional</small>
            <textarea name="brief" maxlength="600" placeholder="Slow mornings, local markets and live music">${esc(trip.brief)}</textarea>
          </label>
          ${btn("reset-filters", "Clear filters", "text-btn clear-filters")}`,
        "preferences",
        "Show trips",
      );
      break;
    }

    case "currency":
      form(
        "Display currency",
        '<label>Currency<select name="currency">' +
          Object.keys(rates)
            .sort()
            .map(
              (k) =>
                '<option value="' +
                k +
                '" ' +
                (k === currency ? "selected" : "") +
                ">" +
                k +
                " — " +
                esc(new Intl.DisplayNames(["en"], { type: "currency" }).of(k)) +
                "</option>",
            )
            .join("") +
          "</select></label><p>" +
          esc(fxLabel) +
          ". Your underlying trip budget stays the same.</p>",
        "currency",
      );
      break;
  }
}
function openDetail(
  d,
  t = trip,
  tab = "Itinerary",
  kind = "Flights",
  savedDays = null,
) {
  session++;
  active = {
    d,
    t: { ...t },
    tab,
    kind,
    days: savedDays || itinerary(t, d),
    mode: savedDays ? "Saved itinerary" : "Built-in itinerary",
    busy: false,
  };
  details();
}
function details() {
  const { d, t, tab, kind, days, mode, busy } = active;
  const cost = estimate(t, d, airports),
    delta = t.budget - cost.total;
  const head =
    closeBtn() +
    '<div class="eyebrow">' +
    icon("map-pin", 14) +
    esc(d.country) +
    "</div><h2>" +
    esc(d.city) +
    "</h2><p>" +
    esc(d.description) +
    '</p><div class="trip-facts"><span>' +
    icon("plane-takeoff", 15) +
    t.origin +
    " → " +
    d.airport +
    "</span><span>" +
    icon("calendar-days", 15) +
    dateText(t.start) +
    " – " +
    dateText(t.end) +
    "</span><span>" +
    icon("users", 15) +
    t.guests +
    " adult" +
    (t.guests === 1 ? "" : "s") +
    '</span></div><div class="detail-tabs">' +
    ["Itinerary", "Budget", "Stays", "Book"]
      .map((x) =>
        btn(
          "tab",
          x,
          tab === x ? "current" : "",
          'data-id="' + x + '" aria-pressed="' + (x === tab) + '"',
        ),
      )
      .join("") +
    "</div>";
  let body = "";
  if (tab === "Itinerary")
    body =
      '<div class="itinerary-tools"><span>' +
      esc(mode) +
      "</span>" +
      btn("export", icon("download", 15) + " Calendar", "text-btn") +
      '</div><form id="refine"><label>Tailor your itinerary<textarea name="brief" maxlength="600" placeholder="Tell the planner what you love, or ask for a slower pace.">' +
      esc(t.brief) +
      '</textarea></label><button class="outline" ' +
      (busy ? "disabled" : "") +
      ">" +
      icon("sparkles", 15) +
      (busy ? "Planning…" : "Generate itinerary") +
      '</button><small aria-live="polite">' +
      esc(active.reason || "") +
      '</small></form><ol class="timeline">' +
      days
        .map(
          (v, i) =>
            "<li><small>DAY " +
            String(i + 1).padStart(2, "0") +
            " · " +
            dateText(v.date) +
            "</small><b>" +
            esc(v.title) +
            "</b><p>" +
            esc(v.detail) +
            "</p>" +
            (v.places || [])
              .filter((p) =>
                /^https:\/\/en\.wikipedia\.org\/\?curid=\d+$/.test(p.url),
              )
              .map(
                (p) =>
                  '<a class="place-source" target="_blank" rel="noopener noreferrer" href="' +
                  esc(p.url) +
                  '">' +
                  esc(p.title) +
                  " ↗</a>",
              )
              .join(" ") +
            "</li>",
        )
        .join("") +
      "</ol>";
  if (tab === "Budget")
    body =
      '<div class="total"><small>Estimated trip total · ' +
      currency +
      "</small><strong>" +
      cash(cost.total) +
      "</strong><span>" +
      cash(Math.abs(delta)) +
      (delta >= 0 ? " left in your budget" : " over your budget") +
      "</span></div><dl>" +
      [
        ["Round-trip flights", cost.flights],
        ["Accommodation · " + cost.nights + " nights", cost.stay],
        ["Meals, transport & activities", cost.daily],
      ]
        .map(
          ([k, v]) => "<div><dt>" + k + "</dt><dd>" + cash(v) + "</dd></div>",
        )
        .join("") +
      "</dl><p>Estimates cover " +
      t.guests +
      " adult" +
      (t.guests === 1 ? "" : "s") +
      " using distance-based airfare and typical daily allowances. Check final prices, fees and availability with each provider. Optional car hire and cruises are extra.</p><small>" +
      esc(fxLabel) +
      "</small>";
  if (tab === "Book")
    body =
      '<div class="filters service-tabs">' +
      Object.entries(serviceIcons)
        .map(([k, ic]) =>
          btn(
            "kind",
            icon(ic, 16) + k,
            "chip " + (k === kind ? "active" : ""),
            'data-id="' + k + '"',
          ),
        )
        .join("") +
      "</div><h3>" +
      kind +
      " for your trip</h3><p>" +
      (kind === "Cruises"
        ? "Choose a sailing region, port and dates on the cruise provider’s site."
        : "Compare options for " +
          esc(d.city) +
          ". Confirm your dates and traveler details with the provider.") +
      "</p>" +
      (kind === "Hotels"
        ? btn(
            "stays-for-trip",
            "Find stays in " + esc(d.city) + " " + icon("arrow-right", 16),
            "primary stay-cta",
          )
        : "") +
      '<div class="providers">' +
      bookingLinks(kind, t, d, currency)
        .map(
          ([name, url]) =>
            '<a href="' +
            esc(url) +
            '" target="_blank" rel="noopener noreferrer"><span>' +
            name +
            "</span>" +
            icon("arrow-up-right", 18) +
            "</a>",
        )
        .join("") +
      "</div><small>Availability, payment and booking confirmation come from the provider." +
      (kind === "Hotels" && bookingAid
        ? " We may earn a commission from Booking.com."
        : "") +
      "</small>";
  dialog(
    head +
      body +
      '<div class="detail-foot">' +
      btn(
        "save-detail",
        icon("bookmark", 16) +
          (isSaved(d, t) ? "Remove saved trip" : "Save trip"),
        "outline",
      ) +
      (tab === "Book"
        ? ""
        : btn(
            "tab",
            "Booking options " + icon("arrow-right", 16),
            "primary",
            'data-id="Book"',
          )) +
      "</div>",
    true,
  );
}
async function refine(form) {
  const a = active;
  if (!a || a.busy) return;
  a.t.brief = form.brief.value.trim();
  const id = session;
  a.busy = true;
  details();
  try {
    const data = await getItinerary(a.t, a.d, airports.get(a.d.airport));
    if (id !== session) return;
    a.days = data.days;
    a.mode = data.mode;
    a.reason = data.reason;
  } catch {
    if (id !== session) return;
    a.days = itinerary(a.t, a.d);
    a.mode = "Built-in itinerary";
    a.reason =
      "Using the destination guide while trip planning services are unavailable.";
  }
  if (id !== session) return;
  a.busy = false;
  const key = tripKey(a.d, a.t);
  const match = saved.find((s) => tripKey(s.d, s.trip) === key);
  if (match) {
    match.days = a.days;
    persist("wayfar-saved", saved);
  }
  details();
}
function savedDialog() {
  dialog(
    closeBtn() +
      '<div class="eyebrow">' +
      icon("bookmark", 14) +
      " YOUR COLLECTION</div><h2>Saved trips</h2>" +
      (saved.length
        ? '<div class="option-list">' +
          saved
            .map(
              (s, i) =>
                '<div class="saved-row">' +
                btn(
                  "open-saved",
                  "<span><b>" +
                    esc(s.d.city) +
                    "</b><small>" +
                    esc(s.trip.origin) +
                    " · " +
                    dateText(s.trip.start) +
                    " – " +
                    dateText(s.trip.end) +
                    " · " +
                    cash(s.trip.budget) +
                    " budget</small></span>" +
                    icon("arrow-right", 18),
                  "option",
                  'data-index="' + i + '"',
                ) +
                btn(
                  "remove",
                  icon("x", 16),
                  "round",
                  'aria-label="Remove saved trip to ' +
                    esc(s.d.city) +
                    '" data-index="' +
                    i +
                    '"',
                ) +
                "</div>",
            )
            .join("") +
          "</div>"
        : "<p>Bookmark a destination to keep its dates, budget and itinerary on this device.</p>" +
          btn(
            "discover",
            "Browse destinations " + icon("arrow-right", 16),
            "primary",
          )),
  );
}
function calendarFile({ d, days } = active) {
  const quote = (s) =>
    String(s)
      .replace(/\\/g, "\\\\")
      .replace(/\r?\n/g, "\\n")
      .replace(/,/g, "\\,")
      .replace(/;/g, "\\;");
  const date = (s) => s.replaceAll("-", "");
  const stamp = new Date()
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}/, "");
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Wayfar//Trip Planner//EN",
    "CALSCALE:GREGORIAN",
  ];
  for (const day of days)
    lines.push(
      "BEGIN:VEVENT",
      "UID:" + d.id + "-" + day.date + "@wayfar.trip",
      "DTSTAMP:" + stamp,
      "DTSTART;VALUE=DATE:" + date(day.date),
      "DTEND;VALUE=DATE:" + date(dateAfter(day.date, 1)),
      "SUMMARY:" + quote((day.city || d.city) + " · " + day.title),
      "DESCRIPTION:" + quote(day.detail),
      "END:VEVENT",
    );
  lines.push("END:VCALENDAR");
  const url = URL.createObjectURL(
    new Blob([lines.join("\r\n") + "\r\n"], {
      type: "text/calendar;charset=utf-8",
    }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = "wayfar-" + d.id + ".ics";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function scrollToEl(id) {
  if (dlg.open) dlg.close();
  document.getElementById(id).scrollIntoView({
    behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
      ? "instant"
      : "smooth",
    block: "start",
  });
}
async function matchBrief() {
  const brief = trip.brief;
  if (!brief || brief === affinityBrief) return;
  try {
    const scores = await getAffinity(brief);
    if (trip.brief === brief) {
      affinityBrief = brief;
      affinity = scores;
      guide();
    }
  } catch {}
}
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-action]");
  if (!b) return;
  const { action, id, kind, index } = b.dataset;
  const d = id && resolveDestination(id, airports);
  switch (action) {
    case "close":
      dlg.close();
      break;
    case "prev":
    case "next":
      slide = (slide + (action === "prev" ? 2 : 1)) % 3;
      photo();
      $('#hero-photo [data-action="' + action + '"]').focus({
        preventScroll: true,
      });
      break;
    case "currency":
    case "budget":
    case "dates":
    case "guests":
    case "preferences":
      edit(action);
      break;
    case "origin":
      airportSearch(null);
      break;
    case "pick-origin":
      trip.origin = id;
      dlg.close();
      fields();
      guide();
      break;
    case "pick-destination":
      openDetail(
        resolveDestination(id, airports),
        trip,
        kind ? "Book" : "Itinerary",
        kind || "Flights",
      );
      break;
    case "duration": {
      const f = $("#edit");
      if (!f.start.reportValidity()) return;
      f.end.value = dateAfter(f.start.value, Number(b.dataset.nights));
      markDuration();
      break;
    }
    case "correct":
      destinationInput.setQuery(b.dataset.name);
      runSearch();
      break;
    case "compare":
      destinationInput.setQuery("");
      runSearch();
      break;
    case "search-phrase":
    case "plan":
      runSearch();
      break;
    case "reset":
      destinationInput.reset();
      Object.assign(trip, defaultFilters());
      ranked = false;
      fields();
      guide();
      scrollToEl("top");
      break;
    case "reset-filters":
      if (dlg.open) {
        dlg.close();
        Object.assign(trip, defaultFilters());
        runSearch();
      } else {
        Object.assign(trip, defaultFilters());
        visibleCount = pageSize;
        fields();
        guide();
      }
      break;
    case "booking":
      if (kind === "Hotels") stays.home();
      else airportSearch(kind || "Flights");
      break;
    case "book-destination":
      openDetail(d, trip, "Book", kind);
      break;
    case "filter":
      trip.style = id;
      if (!ranked) runSearch();
      else {
        visibleCount = pageSize;
        fields();
        guide();
      }
      break;
    case "all":
      runSearch();
      break;
    case "more":
      visibleCount += pageSize;
      guide();
      $("#cards")
        .children[visibleCount - pageSize]?.querySelector("button")
        .focus({ preventScroll: true });
      break;
    case "detail":
      if (trip.origin === d.airport) {
        notify("Choose a different departure airport first.");
        break;
      }
      openDetail(d);
      break;
    case "heart":
      markSaved(d, trip);
      break;
    case "saved":
      savedDialog();
      break;
    case "open-saved": {
      const s = saved[Number(index)];
      openDetail(s.d, s.trip, "Itinerary", "Flights", s.days);
      break;
    }
    case "remove": {
      const s = saved[Number(index)];
      markSaved(s.d, s.trip);
      savedDialog();
      break;
    }
    case "stays-for-trip":
      stays.forTrip(active.d, active.t);
      break;
    case "save-detail":
      markSaved(active.d, active.t, active.days);
      details();
      break;
    case "tab":
      if (id === "Stays") {
        stays.forTrip(active.d, active.t);
        break;
      }
      active.tab = id;
      details();
      break;
    case "kind":
      active.kind = id;
      details();
      break;
    case "export":
      calendarFile();
      break;
    case "top":
      scrollToEl("top");
      break;
  }
});
document.addEventListener("submit", (e) => {
  e.preventDefault();
  const f = e.target;
  if (f.id === "refine") {
    refine(f);
    return;
  }
  if (f.id !== "edit") return;
  const data = Object.fromEntries(new FormData(f));
  switch (f.dataset.form) {
    case "details":
      trip.start = data.start;
      trip.end = data.end;
      trip.guests = Number(data.guests);
      if (data.budget !== f.budget.defaultValue)
        trip.budget = Number(data.budget) / Number(f.dataset.rate);
      break;
    case "currency":
      currency = data.currency;
      persist("wayfar-currency", currency);
      $("#currency").textContent = currency;
      stays.currencyChanged();
      break;
    case "preferences":
      trip.style = data.style;
      trip.region = data.region;
      trip.maxKm = Number(data.maxKm);
      trip.withinBudget = !!data.withinBudget;
      trip.brief = data.brief.trim();
      dlg.close();
      runSearch();
      return;
  }
  dlg.close();
  fields();
  guide();
});
dlg.addEventListener("close", () => {
  if (!dlg.open) {
    session++;
    active = null;
  }
});
dlg.addEventListener("click", (e) => {
  if (e.target === dlg) {
    const r = dlg.getBoundingClientRect();
    if (
      e.clientX < r.left ||
      e.clientX > r.right ||
      e.clientY < r.top ||
      e.clientY > r.bottom
    )
      dlg.close();
  }
});
async function refreshRates() {
  try {
    const data = await getRates();
    if (data.rates?.USD === 1) {
      if (!data.rates[currency])
        data.rates[currency] = referenceRates[currency];
      rates = data.rates;
      fxLabel = data.source + (data.date ? " · " + data.date : "");
      fields();
      guide();
    }
  } catch {}
}
const stays = createStays({
  trip,
  airports,
  directory,
  esc,
  dialog,
  dlg,
  closeBtn,
  notify,
  cash,
  dateText,
  openDetail,
  fields,
  guide,
  calendarFile,
  get rates() {
    return rates;
  },
  get currency() {
    return currency;
  },
  get rate() {
    return rates[currency];
  },
});
shell();
stays.mount();
refreshRates();
