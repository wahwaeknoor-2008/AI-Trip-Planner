import "./style.css";
import { icon } from "./icons.js";
import {
  destinations,
  styles,
  destinationForAirport,
  regionName,
} from "./catalog.js";
import {
  estimate,
  recommend,
  itinerary,
  bookingLinks,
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
  "/images/" + d.image + (d.image === "manarola" ? ".webp" : ".jpg");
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
if (!rates[currency]) currency = "USD";
const trip = {
  origin: "JFK",
  start: dateAfter(today(), 45),
  end: dateAfter(today(), 52),
  guests: 1,
  budget: 2500,
  style: "All trips",
  brief: "",
};
let affinity = {},
  affinityBrief = "";
let airList = [],
  airports = new Map(),
  saved = stored("wayfar-saved", []),
  slide = 0,
  filter = "All trips",
  showAll = false,
  ranked = false,
  active = null,
  session = 0;
if (!Array.isArray(saved)) saved = [];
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
  ["manarola", "Manarola, Italy", "Cinque Terre", "44.107° N, 9.728° E"],
  ["kyoto", "Kyoto, Japan", "Higashiyama", "35.000° N, 135.780° E"],
  [
    "cape-town",
    "Cape Town, South Africa",
    "Cape Peninsula",
    "33.925° S, 18.424° E",
  ],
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
    btn("discover", "Discover", "navlink selected") +
    btn("booking", "Booking desk", "navlink") +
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
    "</div></div></header>"
  );
}
function hero() {
  return (
    '<section class="hero"><div class="intro"><div class="eyebrow"><span class="rule"></span> INDEPENDENT TRIP PLANNER</div><h1>Where to<br><em>next?</em></h1><div class="sky-trail" aria-hidden="true"><span></span>' +
    icon("plane", 33) +
    "</div><p>Start with a budget and a departure city. Find your somewhere, then plan every step of the journey.</p>" +
    btn(
      "custom",
      "Choose a destination " + icon("arrow-up-right", 15),
      "destination-link",
    ) +
    '</div><div class="hero-photo" id="hero-photo"></div></section>'
  );
}
function photo() {
  const [id, name, area, coords] = heroSlides[slide];
  $("#hero-photo").innerHTML =
    '<img class="fade" src="' +
    img({ image: id }) +
    '" alt="' +
    name +
    ' landscape"><div class="photo-shade"></div><div class="photo-num"><span></span> ' +
    String(slide + 1).padStart(2, "0") +
    ' / 03</div><div class="caption"><small>' +
    icon("map-pin", 13) +
    " " +
    area +
    "</small><strong>" +
    name +
    "</strong><span>" +
    coords +
    '</span></div><div class="slide-buttons">' +
    btn(
      "prev",
      icon("chevron-left", 18),
      "round",
      'aria-label="Previous photograph"',
    ) +
    btn(
      "next",
      icon("chevron-right", 18),
      "round",
      'aria-label="Next photograph"',
    ) +
    "</div>";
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
function planner() {
  return (
    '<section class="planner" id="planner"><div class="plan-head"><h2>' +
    icon("route", 24) +
    " Trip planner</h2>" +
    btn(
      "preferences",
      icon("sliders-horizontal", 15) + " Preferences",
      "text-btn",
    ) +
    '</div><div class="fields" id="fields"></div></section>'
  );
}
function fields() {
  const origin = airports.get(trip.origin);
  $("#fields").innerHTML =
    field(
      "origin",
      "Leaving from",
      (origin?.[1] || "New York") + " (" + trip.origin + ")",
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
    btn("plan", "Find my trip " + icon("arrow-right", 17), "primary");
}
function shell() {
  app.innerHTML =
    header() +
    '<main id="top">' +
    hero() +
    planner() +
    '<section id="explore"><div class="section-head"><div><div class="eyebrow"><span class="rule"></span> DESTINATION GUIDE</div><h2 id="guide-title"></h2></div>' +
    btn(
      "all",
      "Explore all " + icon("arrow-up-right", 16),
      "outline",
      'id="explore-all"',
    ) +
    '</div><div class="filters" id="filters"></div><p id="summary" aria-live="polite"></p><div id="cards" class="cards"></div></section><section class="desk" id="desk"><div><div class="eyebrow"><span class="rule"></span> BOOKING DESK</div><h2>Piece it all together.</h2><p>Compare your options and finish your booking with the provider.</p></div><div class="service-grid">' +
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
    '</div></section></main><footer><b>wayfar.</b><a href="/credits.html">Image credits</a>' +
    btn("top", "Back to top ↑", "text-btn") +
    "</footer>";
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
function guide() {
  const list = ranked
    ? recommend(
        trip,
        destinations,
        airports,
        trip.brief === affinityBrief ? affinity : {},
      ).map((v) => v.d)
    : destinations;
  const matches = list.filter(
    (d) => filter === "All trips" || d.style === filter,
  );
  $("#guide-title").innerHTML = ranked
    ? "Your trip matches"
    : "Find your next <em>escape.</em>";
  $("#filters").innerHTML = styles
    .map((k) =>
      btn(
        "filter",
        icon(categoryIcons[k], 14) + k,
        "chip " + (k === filter ? "active" : ""),
        'data-id="' + k + '" aria-pressed="' + (k === filter) + '"',
      ),
    )
    .join("");
  $("#summary").textContent = ranked
    ? matches.filter((d) => estimate(trip, d, airports).total <= trip.budget)
        .length +
      " of " +
      matches.length +
      " match your " +
      cash(trip.budget) +
      " budget for " +
      trip.guests +
      " adult" +
      (trip.guests === 1 ? "" : "s") +
      ". Prices are planning estimates."
    : "";
  $("#explore-all").innerHTML = showAll
    ? "Show fewer " + icon("chevron-left", 15)
    : "Explore all " + icon("arrow-up-right", 15);
  $("#cards").innerHTML = (showAll ? matches : matches.slice(0, 3))
    .map((d) => {
      const cost = airports.size ? estimate(trip, d, airports) : null;
      return (
        '<article class="card"><button class="card-link" data-action="detail" data-id="' +
        d.id +
        '" aria-label="Plan a trip to ' +
        esc(d.city) +
        '">' +
        (d.image
          ? '<img loading="lazy" src="' +
            img(d) +
            '" alt="' +
            esc(d.city) +
            '">'
          : '<div class="airport-art"><b>' +
            d.airport +
            "</b>" +
            icon("plane", 42) +
            "</div>") +
        '<span class="card-shade"></span><span class="card-type">' +
        icon(categoryIcons[d.style], 12) +
        d.style +
        '</span><span class="card-caption"><small>' +
        esc(d.country) +
        "</small><strong>" +
        esc(d.city) +
        "</strong></span></button>" +
        btn(
          "heart",
          icon("bookmark", 17),
          "bookmark " + (isSaved(d, trip) ? "marked" : ""),
          'aria-label="Toggle saved trip to ' +
            esc(d.city) +
            '" aria-pressed="' +
            isSaved(d, trip) +
            '" data-id="' +
            d.id +
            '"',
        ) +
        '<div class="card-info"><span>' +
        (cost ? cash(cost.total) + " est. total" : "Trip estimate") +
        "</span><small>" +
        (ranked && cost.total > trip.budget
          ? "Over budget"
          : daysBetween(trip.start, trip.end) + " nights") +
        "</small></div></article>"
      );
    })
    .join("");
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
function airportSearch(mode) {
  dialog(
    closeBtn() +
      "<h2>" +
      (mode === "origin"
        ? "Where are you leaving from?"
        : "Choose a destination") +
      '</h2><label class="input-label" for="air-search">City, airport name or IATA code</label><input type="search" id="air-search" placeholder="Search airports worldwide" autocomplete="off"><div id="air-results" class="option-list"></div>',
  );
  const input = $("#air-search");
  const norm = (v) => v.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  const find = () => {
    const q = norm(input.value.trim());
    let rows = airList.filter((a) => mode === "origin" || a[0] !== trip.origin);
    if (q)
      rows = rows
        .filter((a) => norm([a[0], a[1], a[5]].join(" ")).includes(q))
        .sort(
          (a, b) =>
            Number(b[0] === q.toUpperCase()) -
              Number(a[0] === q.toUpperCase()) ||
            Number(norm(b[1]).startsWith(q)) - Number(norm(a[1]).startsWith(q)),
        );
    else
      rows = ["JFK", "YYZ", "LHR", "DEL", "SYD", "HND", "GRU", "NBO"]
        .map((c) => airports.get(c))
        .filter((a) => a && (mode === "origin" || a[0] !== trip.origin));
    $("#air-results").innerHTML =
      rows
        .slice(0, 16)
        .map((a) =>
          btn(
            mode === "origin" ? "pick-origin" : "pick-destination",
            "<span><b>" +
              esc(a[1]) +
              ", " +
              esc(regionName(a[2])) +
              "</b><small>" +
              esc(a[5]) +
              "</small></span><code>" +
              a[0] +
              "</code>",
            "option",
            'data-id="' + a[0] + '"',
          ),
        )
        .join("") || "<p>No matching airport. Try another nearby city.</p>";
  };
  input.oninput = find;
  find();
  input.focus();
}
function edit(action) {
  switch (action) {
    case "dates":
      form(
        "Travel dates",
        '<label>Departure<input type="date" name="start" required min="' +
          today() +
          '" value="' +
          trip.start +
          '"></label><label>Return<input type="date" name="end" min="' +
          dateAfter(trip.start, 1) +
          '" max="' +
          dateAfter(trip.start, 30) +
          '" required value="' +
          trip.end +
          '"></label><p>Plan a getaway of 1 to 30 nights.</p>',
        "dates",
      );
      $("#edit").start.onchange = () => {
        const f = $("#edit");
        if (!f.start.value) return;
        f.end.min = dateAfter(f.start.value, 1);
        f.end.max = dateAfter(f.start.value, 30);
        if (f.end.value < f.end.min || f.end.value > f.end.max)
          f.end.value = dateAfter(f.start.value, 7);
      };
      break;
    case "guests":
      form(
        "Who’s traveling?",
        '<label>Adult travelers<input type="number" name="guests" min="1" max="12" step="1" required value="' +
          trip.guests +
          '"></label><p>Trip estimates cover the whole party, with up to two adults sharing a room.</p>',
        "guests",
      );
      break;
    case "budget":
      form(
        "Set your total budget",
        "<label>Whole-trip budget (" +
          currency +
          ')<input type="number" name="budget" min="1" max="999999999" step="1" required value="' +
          Math.round(trip.budget * rates[currency]) +
          '"></label><p>Include round-trip flights, accommodation, meals, local transport and activities.</p>',
        "budget",
      );
      break;
    case "preferences":
      form(
        "Travel preferences",
        '<label>Favorite kind of trip<select name="style">' +
          styles
            .map(
              (k) =>
                "<option " +
                (k === trip.style ? "selected" : "") +
                ">" +
                k +
                "</option>",
            )
            .join("") +
          '</select></label><label>What would make this trip yours?<textarea maxlength="600" name="brief" placeholder="A relaxed pace, local markets and time by the sea…">' +
          esc(trip.brief) +
          "</textarea></label>",
        "preferences",
      );
      break;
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
function choose(kind = "Flights") {
  dialog(
    closeBtn() +
      '<div class="eyebrow">BOOKING DESK</div><h2>Where are you going?</h2><p>Choose a destination to compare ' +
      esc(kind.toLowerCase()) +
      ' for your travel dates.</p><div class="option-list">' +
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
        .join("") +
      "</div>" +
      btn(
        "custom",
        "Search worldwide " + icon("search", 16),
        "outline",
        'data-kind="' + kind + '"',
      ),
  );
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
    ["Itinerary", "Budget", "Book"]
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
      '</p><div class="providers">' +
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
      "</div><small>Availability, payment and booking confirmation come from the provider.</small>";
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
    const r = await fetch("/api/itinerary", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...a.t, id: a.d.id }),
      signal: AbortSignal.timeout(40000),
    });
    if (!r.ok) throw Error();
    const data = await r.json();
    if (id !== session) return;
    a.days = data.days;
    a.mode = data.mode;
    a.reason = data.reason;
  } catch {
    if (id !== session) return;
    a.days = itinerary(a.t, a.d);
    a.mode = "Built-in itinerary";
    a.reason = "Using the on-device planner while the server is unavailable.";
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
function calendarFile() {
  const { d, days } = active;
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
      "SUMMARY:" + quote(d.city + " · " + day.title),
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
let customKind = null;
function scrollToEl(id) {
  if (dlg.open) dlg.close();
  document
    .getElementById(id)
    .scrollIntoView({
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
    const r = await fetch("/api/preferences", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ brief }),
      signal: AbortSignal.timeout(4000),
    });
    if (!r.ok) return;
    const result = await r.json();
    if (trip.brief === brief) {
      affinityBrief = brief;
      affinity = result.affinity;
      guide();
    }
  } catch {}
}
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-action]");
  if (!b) return;
  const { action, id, kind, index } = b.dataset;
  const d = destinations.find((v) => v.id === id);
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
      airportSearch("origin");
      break;
    case "custom":
      customKind = kind || null;
      airportSearch("destination");
      break;
    case "pick-origin":
      trip.origin = id;
      dlg.close();
      fields();
      guide();
      break;
    case "pick-destination":
      openDetail(
        destinationForAirport(airports.get(id)),
        trip,
        customKind ? "Book" : "Itinerary",
        customKind || "Flights",
      );
      break;
    case "plan":
      matchBrief();
      ranked = true;
      filter = "All trips";
      showAll = false;
      guide();
      scrollToEl("explore");
      break;
    case "discover":
      scrollToEl("explore");
      break;
    case "booking":
      choose(kind || "Flights");
      break;
    case "book-destination":
      openDetail(d, trip, "Book", kind);
      break;
    case "filter":
      filter = id;
      guide();
      break;
    case "all":
      showAll = !showAll;
      guide();
      break;
    case "detail":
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
    case "save-detail":
      markSaved(active.d, active.t, active.days);
      details();
      break;
    case "tab":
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
      window.scrollTo({ top: 0, behavior: "smooth" });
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
    case "budget":
      trip.budget = Number(data.budget) / rates[currency];
      break;
    case "currency":
      currency = data.currency;
      persist("wayfar-currency", currency);
      $("#currency").textContent = currency;
      break;
    case "dates":
      trip.start = data.start;
      trip.end = data.end;
      break;
    case "guests":
      trip.guests = Number(data.guests);
      break;
    case "preferences":
      trip.style = data.style;
      trip.brief = data.brief.trim();
      matchBrief();
      break;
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
async function init() {
  try {
    const r = await fetch("/airports.json");
    if (!r.ok) throw Error();
    airList = await r.json();
    airports = new Map(airList.map((a) => [a[0], a]));
    shell();
  } catch {
    app.innerHTML =
      "<main><h1>Trip planner</h1><p>The airport directory could not load. Refresh the page to retry.</p></main>";
    return;
  }
  try {
    const r = await fetch("/api/rates");
    if (!r.ok) return;
    const data = await r.json();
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
init();
