import "leaflet/dist/leaflet.css";
import "./stays.css";

import { createChat } from "./chat-ui.js";
import { icon } from "./icons.js";
import { destinations, resolveDestination } from "./catalog.js";
import { bookingAid, bookingLinks, daysBetween, dateAfter } from "./planner.js";
import { request, simulate } from "./stay-client.js";
import { isoDay, amenities, validateStay, fits, total } from "./stay-model.js";
import { createDesk } from "./stay-desk.js";

const $ = (s) => document.querySelector(s);

const featured = [
  "porto",
  "kyoto",
  "marrakech",
  "bali",
  "cape-town",
  "manarola",
  "new-york",
  "athens",
  "vancouver",
].map((id) => destinations.find((d) => d.id === id));

const count = (n, name) => n + " " + name + (n === 1 ? "" : "s");
const defaults = () => ({
  query: "",
  max: 0,
  distance: 0,
  stars: 0,
  features: [],
  flexible: false,
  sort: "distance",
});
const covers = [
  [2, "Palm trees and a pool overlooking the sea"],
  [1, "Resort with timber roofs and poolside loungers"],
  [3, "A villa and swimming pool at dusk"],
  [14, "A courtyard pool lined with balconies"],
];
let L;
const directories = new Map();
function load(file) {
  if (!directories.has(file)) {
    directories.set(
      file,
      fetch("stays/" + file + ".json")
        .then((res) => {
          if (!res.ok) throw Error("Directory unavailable.");
          return res.json();
        })
        .catch((e) => {
          directories.delete(file);
          throw e;
        }),
    );
  }
  return directories.get(file);
}
export function createStays(ctx) {
  const {
    esc,
    dlg,
    dialog,
    closeBtn,
    trip,
    directory,
    airports,
    dateText,
    cash,
  } = ctx;
  const resolve = (id) => resolveDestination(id, airports);
  let city = featured[0],
    centre,
    rows = [],
    map,
    markers = new Map(),
    featuredStart = 0;
  let stage = "home",
    mode = "directory",
    filters = defaults(),
    serial = 0,
    showMap = false,
    limit = 12;
  let stay = {
    start: trip.start,
    end: dateAfter(trip.start, 3),
    guests: 2,
    units: 1,
  };
  let demo = false,
    test = false,
    user;
  const ready = request("me")
    .then((info) => {
      demo = !!info.demo;
      test = !!info.test;
      user = info.user;
      return true;
    })
    .catch(() => false);
  const at = (action, label, cl = "", id = "") =>
    `<button type="button" class="${cl}" data-stay="${action}" data-key="${esc(id)}">${label}</button>`;
  const heading = (title, body, wide = false) =>
    dialog(
      closeBtn() +
        `<h2>${esc(title)}</h2><div class="stay-dialog">${body}<p role="alert" id="stay-error"></p></div>`,
      wide,
    );
  const notice = () =>
    demo
      ? '<p class="sample-note">Booking demo · Fictional hotels, rates and reviews. Saved only on this device. No payment or real reservation.</p>'
      : test
        ? '<p class="sample-note">Test checkout · No real payment or reservation.</p>'
        : "";
  const api = (op, p = {}) =>
    demo ? simulate(op, p, city, centre) : request(op, p);
  const desk = createDesk({
    ctx,
    api,
    resolve,
    at,
    heading,
    notice,
    get demo() {
      return demo;
    },
    get user() {
      return user;
    },
    set user(v) {
      user = v;
    },
    get city() {
      return city;
    },
    get centre() {
      return centre;
    },
    onChange: refreshInventory,
  });
  function problem(error) {
    const message = error?.message || "Please try again.";
    if (dlg.open && $("#stay-error")) $("#stay-error").textContent = message;
    else ctx.notify(message);
  }
  async function init() {
    if (!(await ready))
      throw Error("Booking service unavailable. Please reload the page.");
    await locate();
  }
  async function locate() {
    const index = await load("locations").catch(() => ({
      centres: {},
      index: {},
    }));
    centre = index.centres[city.id] || airports.get(city.airport).slice(3, 5);
    return index;
  }
  const root = () => $("#stay-root");
  function clearMap() {
    map?.remove();
    map = null;
    markers.clear();
  }
  function screen(next, save = true) {
    serial++;
    clearMap();
    if (dlg.open) dlg.close();
    stage = next;
    root().hidden = next === "planner";
    $("#planning").hidden = next !== "planner";
    for (const el of document.querySelectorAll("nav [data-stay]")) {
      const on = (next === "planner") === (el.dataset.stay === "planner");
      el.classList.toggle("selected", on);
      if (on) el.setAttribute("aria-current", "page");
      else el.removeAttribute("aria-current");
    }
    if (save) {
      const hash =
        next === "results"
          ? "#stays/" +
            encodeURIComponent(city.id) +
            "?" +
            new URLSearchParams(stay)
          : next === "planner"
            ? "#planner"
            : "#stays";
      if (location.hash !== hash) history.pushState(null, "", hash);
    }
    window.scrollTo({ top: 0, behavior: "instant" });
  }
  function searchBar() {
    const field = (action, label, value, ic) =>
      at(
        action,
        `${icon(ic, 22)}<span><small>${label}</small><strong>${esc(value)}</strong></span>`,
        "stay-field",
      );
    return `<div class="stay-bar">
    ${field("destination", "Destination", city.city + ", " + city.country, "map-pin")}
    ${field("dates", "Check-in — Check-out", dateText(stay.start) + " – " + dateText(stay.end), "calendar-days")}
    ${field("party", "Guests & rooms", count(stay.guests, "adult") + " · " + count(stay.units, "room"), "users")}
    ${at("search", icon("search", 19) + " Search", "primary")}
    </div>`;
  }
  function picks() {
    $("#picks").innerHTML = Array.from(
      { length: 4 },
      (_, i) => featured[(featuredStart + i) % featured.length],
    )
      .map((d) =>
        at(
          "pick",
          `<img src="images/${d.image}.${d.image === "manarola" ? "webp" : "jpg"}" alt=""><span><strong>${esc(d.city)}</strong><small>${esc(d.country)}</small></span>${icon("arrow-up-right", 20)}`,
          "place-card",
          d.id,
        ),
      )
      .join("");
  }
  let cover = 0;
  function coverImage() {
    const [id, description] = covers[cover];
    return `<img class="cover-img" src="stays/${id}.webp" alt="${description}" fetchpriority="high">`;
  }
  function home(save = true) {
    screen("home", save);
    root().innerHTML = `<section class="stay-cover">
      ${coverImage()}
      <div class="cover-switch">${covers.map((_, i) => at("cover", '<span class="sr-only">Cover ' + (i + 1) + "</span>", i === cover ? "on" : "", i)).join("")}</div>
      <div class="cover-copy"><div class="eyebrow"><span class="rule"></span>Wayfar stays</div>
      <h1>Find your kind<br>of <em>getaway.</em></h1>
      </div>
      ${chat.bar()}
      ${searchBar()}</section>
      <section class="destinations"><div class="stay-heading"><h2>Explore destinations</h2><div>
        ${at("prev", icon("chevron-left", 18) + '<span class="sr-only">Previous destinations</span>', "round")}
        ${at("next", icon("chevron-right", 18) + '<span class="sr-only">Next destinations</span>', "round")}</div></div>
      <div id="picks"></div></section>
      <div class="planner-invite"><span>${icon("route", 25)}<b>Still deciding where to go?</b></span>${at("planner", "Plan a trip with AI " + icon("arrow-right", 17), "text-btn")}</div>`;
    chat.bind();
    picks();
  }
  function chooseCity() {
    heading(
      "Where are you staying?",
      `<div class="search-line">${icon("search")}<input id="hotel-city" type="search" aria-label="Search destinations" autocomplete="off" placeholder="Country, city or airport" maxlength="80"></div><div class="option-list" id="hotel-places"></div>`,
    );
    const input = $("#hotel-city"),
      list = $("#hotel-places");
    function suggest() {
      const q = input.value.trim();
      const { countries, places } = directory.search(q);
      const line = (id, city, country, code) =>
        at(
          "choose",
          `<span><b>${esc(city)}</b><small>${esc(country)}</small></span><code>${code}</code>`,
          "option",
          id,
        );
      const ids = new Set();
      const options = (
        q
          ? places.slice(0, 100)
          : featured.map((d) => ({ ...d, iata: d.airport }))
      ).filter((p) => {
        const key = p.city + p.country;
        if (ids.has(key)) return false;
        ids.add(key);
        return true;
      });
      list.innerHTML =
        (q ? "" : '<div class="search-group">Popular destinations</div>') +
          options.map((p) => line(p.id, p.city, p.country, p.iata)).join("") ||
        countries
          .slice(0, 6)
          .map((c) =>
            at(
              "country",
              esc(c.name) + icon("chevron-right", 18),
              "option",
              c.name,
            ),
          )
          .join("") ||
        "<p>Try another city or country.</p>";
      list.scrollTop = 0;
    }
    input.oninput = suggest;
    input.onkeydown = (e) => {
      if (e.key === "Enter" || e.key === "ArrowDown") {
        e.preventDefault();
        const b = list.querySelector("button");
        if (e.key === "Enter") b?.click();
        else b?.focus();
      }
    };
    suggest();
    input.focus();
  }
  function editDates() {
    heading(
      "Dates & guests",
      `<form id="stay-dates">
      <div class="pair"><label>Check-in<input name="start" type="date" min="${isoDay()}" required value="${stay.start}"></label>
      <label>Check-out<input name="end" type="date" required value="${stay.end}"></label></div>
      <div class="pair"><label>Adults<input name="guests" type="number" required min="1" max="12" value="${stay.guests}"></label>
      <label>Rooms<input name="units" type="number" required min="1" max="12" value="${stay.units}"></label></div>
      <p>Up to 30 nights. Include at least one adult per room.</p>
      <button class="primary">${stage === "results" ? "Update search" : "Apply"}</button></form>`,
    );
    const f = $("#stay-dates");
    f.start.onchange = () => {
      if (!f.start.value || !f.start.validity.valid) return;
      f.end.min = dateAfter(f.start.value, 1);
      f.end.max = dateAfter(f.start.value, 30);
      if (!f.end.validity.valid) f.end.value = dateAfter(f.start.value, 3);
    };
    f.start.onchange();
    f.onsubmit = (e) => {
      e.preventDefault();
      const s = {
        start: f.start.value,
        end: f.end.value,
        guests: +f.guests.value,
        units: +f.units.value,
      };
      try {
        validateStay(s);
      } catch (err) {
        problem(err);
        return;
      }
      stay = s;
      updateBar();
    };
  }
  function updateBar() {
    dlg.close();
    if (stage === "results") search(mode);
    else $(".stay-bar").outerHTML = searchBar();
  }
  function providers(hotel) {
    const d = {
      ...city,
      city: hotel ? hotel.name + ", " + city.city : city.city,
    };
    const disclosure = bookingAid
      ? "<small>We may earn a commission from Booking.com.</small>"
      : "";
    return (
      disclosure +
      bookingLinks("Hotels", stay, d, ctx.currency)
        .map(([name, link]) => {
          const url = new URL(link);
          if (name === "Booking.com")
            url.searchParams.set("no_rooms", stay.units);
          else
            url.searchParams.set(
              "adults",
              Array.from(
                { length: stay.units },
                (_, i) =>
                  Math.floor(stay.guests / stay.units) +
                  Number(i < stay.guests % stay.units),
              ).join(","),
            );
          return `<a class="outline" target="_blank" rel="noopener noreferrer" href="${esc(url)}">${name} ${icon("arrow-up-right", 15)}</a>`;
        })
        .join("")
    );
  }
  const near = (h) => L.latLng(h.lat, h.lng).distanceTo(centre) / 1000;
  const price = (h) =>
    Math.min(...h.rooms.filter((r) => fits(r, stay)).map((r) => r.rate));
  const rating = (h) =>
    h.score ||
    (h.reviews?.length
      ? h.reviews.reduce((n, v) => n + v.stars, 0) / h.reviews.length
      : 0);
  const direct = () => mode === "direct";
  const refundable = (h) => h.flexible && stay.start > isoDay();
  async function search(selected = "directory", save = true) {
    screen("results", save);
    const seq = serial;
    if (selected !== mode) filters = defaults();
    mode = selected;
    limit = 12;
    root().innerHTML = `<section class="stay-results">${searchBar()}<div id="hotel-found"><p role="status">Checking stays…</p></div></section>`;
    try {
      validateStay(stay);
      const [index, maps] = await Promise.all([locate(), import("leaflet")]);
      L = maps.default;
      if (seq !== serial) return;
      const connected = await ready;
      if (!connected && direct())
        throw Error("Booking service unavailable. Reload to reconnect.");
      let next;
      if (direct() || (connected && !demo && selected === "auto")) {
        const response = await api("search", { cityId: city.id, ...stay });
        if (seq !== serial) return;
        if (response.demo)
          throw Error("Booking configuration changed. Please reload.");
        if (direct() || (selected === "auto" && response.hotels.length)) {
          mode = "direct";
          next = response.hotels.filter((h) =>
            h.rooms.some((r) => fits(r, stay)),
          );
        }
      }
      if (!next) {
        mode = "directory";
        const code = index.index[city.id];
        const data = code ? (await load(code))[city.id] : [];
        next = data.map(([name, lat, lng], i) => ({
          id: String(i),
          name,
          lat,
          lng,
        }));
      }
      if (seq !== serial) return;
      rows = next;
      render();
    } catch (error) {
      if (seq === serial)
        $("#hotel-found").innerHTML =
          `<p>${esc(error.message)}</p><div class="provider-row">${providers()}</div>`;
    }
  }
  async function refreshInventory() {
    const seq = serial;
    if (stage !== "results" || !direct()) return;
    try {
      const response = await api("search", { cityId: city.id, ...stay });
      if (seq !== serial) return;
      rows = response.hotels.filter((h) => h.rooms.some((r) => fits(r, stay)));
      render();
    } catch {
      ctx.notify("Refresh to check current availability.");
    }
  }
  function render() {
    clearMap();
    $("#hotel-found").innerHTML = `
      <div class="stay-heading"><h2>Stays in ${esc(city.city)}</h2>${at("itinerary", icon("route", 16) + " Plan this trip", "outline")}</div>
      <div class="sources">${at("directory", "Nearby hotels", !direct() ? "active" : "")}
        ${at("direct", demo ? "Booking demo" : "Book on Wayfar", direct() ? "active" : "")}</div>
      ${direct() ? notice() : `<div class="provider-row"><span>Check live prices for your dates</span>${providers()}</div>`}
      <div class="stay-tools"><input id="hotel-query" type="search" placeholder="Filter by hotel name" aria-label="Filter by hotel name" value="${esc(filters.query)}">
      ${at("filters", icon("sliders-horizontal", 16) + " Filters", "outline")}
      <select id="hotel-sort" aria-label="Sort hotels"><option value="distance">Nearest first</option><option value="name">Name A–Z</option>${direct() ? '<option value="price">Lowest price</option><option value="rating">Top rated</option>' : ""}</select>
      ${at("map", showMap ? icon("list", 16) + " List" : icon("map", 16) + " Map", "outline map-switch")}</div>
      <div class="stay-split ${showMap ? "map-on" : ""}"><div><p role="status" id="hotel-count"></p><div id="hotel-list"></div></div><div id="stay-map" aria-label="Hotel locations"></div></div>
      <p class="data-caption">${direct() ? "All room totals include mandatory fees. " + (demo ? "Sample locations and prices only." : "Payment is in USD. Other currencies are indicative.") : 'Directory by <a href="./credits.html">GeoNames</a>. Names and locations may change. Confirm the property, availability and policies on the provider site.'}</p>`;
    $("#hotel-sort").value = filters.sort;
    $("#hotel-query").oninput = (e) => {
      filters.query = e.target.value;
      limit = 12;
      list();
    };
    $("#hotel-sort").onchange = (e) => {
      filters.sort = e.target.value;
      limit = 12;
      list();
    };
    list();
  }
  function list() {
    const f = filters;
    const found = rows
      .filter(
        (h) =>
          h.name.toLowerCase().includes(f.query.trim().toLowerCase()) &&
          (!f.distance || near(h) <= f.distance) &&
          (!direct() ||
            ((!f.max || price(h) <= f.max) &&
              h.stars >= f.stars &&
              (!f.flexible || refundable(h)) &&
              f.features.every((v) => h.features.includes(v)))),
      )
      .sort((a, b) =>
        f.sort === "price"
          ? price(a) - price(b)
          : f.sort === "rating"
            ? rating(b) - rating(a)
            : f.sort === "name"
              ? a.name.localeCompare(b.name)
              : near(a) - near(b),
      );
    $("#hotel-count").textContent =
      count(found.length, "hotel") +
      " · " +
      count(daysBetween(stay.start, stay.end), "night") +
      " · " +
      (direct() ? "Stay total for all rooms" : "Distances from search center");
    const subset = found.slice(0, limit);
    $("#hotel-list").innerHTML =
      subset
        .map(
          (h, i) => `
    <article class="stay-card" id="hotel-row-${i}">
    ${direct() ? `<img src="${esc(h.photo)}" referrerpolicy="no-referrer" alt="" loading="lazy">` : at("locate", String(i + 1), "pin-no", h.id)}
    <div><h3>${esc(h.name)}</h3>
    <small>${direct() ? "★".repeat(h.stars) + " · " : ""}${near(h).toFixed(1)} km away${rating(h) ? " · " + rating(h).toFixed(1) + "/5" : ""}</small>
    ${direct() ? `<p>${esc(h.features.slice(0, 3).join(" · "))}${refundable(h) ? " · Free cancellation" : ""}</p><b>${cash(price(h) * stay.units * daysBetween(stay.start, stay.end))}</b> <small>total</small>` : ""}</div>
    ${at("hotel", direct() ? "Rooms" : "Check rates", direct() ? "primary" : "outline", h.id)}</article>`,
        )
        .join("") +
      (found.length > limit ? at("more", "Show more", "outline") : "") +
      (found.length
        ? ""
        : `<div class="empty"><h3>${rows.length ? "No matching hotels" : direct() ? "No available rooms" : "No directory listings here"}</h3><p>Try another location or check with a provider.</p>${at("reset", "Reset filters", "outline")} ${at("destination", "Change city", "outline")}</div>`);
    drawMap(subset);
  }
  function drawMap(subset) {
    if (!$("#stay-map").clientWidth) return;
    if (!map) {
      map = L.map("stay-map", { scrollWheelZoom: false }).setView(centre, 13);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution:
          '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      }).addTo(map);
    }
    map.invalidateSize();
    markers.forEach((m) => m.remove());
    markers.clear();
    subset.forEach((h, i) => {
      const label = direct()
        ? cash(price(h) * stay.units * daysBetween(stay.start, stay.end))
        : String(i + 1);
      const pin = L.divIcon({
        className: "stay-pin",
        html: esc(label),
        iconSize: [direct() ? 78 : 30, 30],
      });
      const marker = L.marker([h.lat, h.lng], {
        icon: pin,
        title: h.name,
      }).addTo(map);
      marker.bindTooltip(esc(h.name));
      marker.on("click", () => showHotel(h));
      markers.set(h.id, marker);
    });
    if (subset.length)
      map.fitBounds(
        subset.map((h) => [h.lat, h.lng]),
        { padding: [35, 35], maxZoom: 15 },
      );
  }
  function filterDialog() {
    const f = filters;
    heading(
      "Hotel filters",
      `<form id="stay-filters"><label>Maximum distance (km)<input type="number" name="distance" min="0.1" step="0.1" placeholder="Any distance" value="${f.distance || ""}"></label>
    ${
      direct()
        ? `<div class="pair"><label>Nightly max (${ctx.currency})<input type="number" name="max" min="1" placeholder="Per room" value="${Math.round(f.max * ctx.rate) || ""}"></label>
    <label>Property rating<select name="stars"><option value="0">Any</option>${[3, 4, 5].map((n) => `<option value="${n}" ${n === f.stars ? "selected" : ""}>${n}+ stars</option>`).join("")}</select></label></div>
    <div class="pair">${amenities.map((a) => `<label class="check-row"><input type="checkbox" name="feature" value="${a}" ${f.features.includes(a) ? "checked" : ""}>${a}</label>`).join("")}</div>
    <label class="check-row"><input type="checkbox" name="flexible" ${f.flexible ? "checked" : ""}>Free cancellation</label>`
        : "<p>Check rates, amenities and cancellation policies directly with the provider.</p>"
    }
    <button class="primary">Apply filters</button>${at("reset", "Clear filters", "text-btn")}</form>`,
    );
    $("#stay-filters").onsubmit = (e) => {
      e.preventDefault();
      const data = new FormData(e.target);
      Object.assign(filters, {
        distance: Number(data.get("distance")),
        stars: Number(data.get("stars")),
        max: Number(data.get("max")) / ctx.rate,
        features: data.getAll("feature"),
        flexible: data.has("flexible"),
      });
      dlg.close();
      limit = 12;
      list();
    };
  }
  function showHotel(h) {
    if (!direct()) {
      heading(
        h.name,
        `<p>${esc(city.city)}, ${esc(city.country)} · ${dateText(stay.start)} – ${dateText(stay.end)} · ${count(stay.guests, "adult")}</p><p>Search providers for this property. Verify the name and address before you book.</p><div class="provider-row">${providers(h)}</div>${at("locate", icon("map-pin", 16) + " Show on map", "text-btn", h.id)}`,
      );
      return;
    }
    desk.rooms(h, stay);
  }
  async function action(el) {
    const { stay: op, key: id } = el.dataset;
    switch (op) {
      case "home":
        return home();
      case "planner":
        return screen("planner");
      case "cover":
        cover = Number(id);
        $(".cover-img").outerHTML = coverImage();
        document
          .querySelectorAll(".cover-switch button")
          .forEach((btn, i) => btn.classList.toggle("on", i === cover));
        return;
      case "prev":
      case "next":
        featuredStart =
          (featuredStart + (op === "prev" ? -1 : 1) + featured.length) %
          featured.length;
        return picks();
      case "destination":
        return chooseCity();
      case "country":
        $("#hotel-city").value = id;
        $("#hotel-city").oninput();
        return;
      case "choose":
        city = resolve(id);
        filters = defaults();
        return updateBar();
      case "pick":
        city = resolve(id);
        filters = defaults();
        return search("auto");
      case "search":
        return search(stage === "results" ? mode : "auto");
      case "dates":
      case "party":
        editDates();
        if (op === "party") $("#stay-dates").guests.focus();
        return;
      case "directory":
      case "direct":
        return search(op, false);
      case "filters":
        return filterDialog();
      case "reset":
        filters = defaults();
        dlg.close();
        return render();
      case "more":
        limit += 12;
        return list();
      case "map":
      case "locate": {
        dlg.close();
        showMap = op === "locate" || !showMap;
        $(".stay-split").classList.toggle("map-on", showMap);
        $(".map-switch").innerHTML = showMap
          ? icon("list", 16) + " List"
          : icon("map", 16) + " Map";
        list();
        if (showMap || op === "locate") {
          $("#stay-map").scrollIntoView({ block: "nearest" });
          const pin = markers.get(id);
          if (pin) {
            map.setView(pin.getLatLng(), 16);
            pin.openTooltip();
          }
        }
        return;
      }
      case "hotel":
        return showHotel(rows.find((h) => h.id === id));
      case "itinerary":
        Object.assign(trip, {
          start: stay.start,
          end: stay.end,
          guests: stay.guests,
        });
        ctx.fields();
        ctx.guide();
        screen("planner");
        if (city.airport === trip.origin) {
          ctx.notify("Select a different departure airport.");
          return;
        }
        return ctx.openDetail(city);
      default:
        await init();
        return desk.action(op, id);
    }
  }
  function route() {
    if (location.hash === "#planner") screen("planner", false);
    else if (location.hash.startsWith("#stays/")) {
      const [id, params] = location.hash.slice(7).split("?");
      const destination = resolve(id);
      if (!destination) return home(false);
      const q = new URLSearchParams(params);
      const requested = {
        start: q.get("start"),
        end: q.get("end"),
        guests: Number(q.get("guests")),
        units: Number(q.get("units")),
      };
      try {
        validateStay(requested);
        stay = requested;
      } catch {
        /* Fall back to valid dates for old shared links. */
      }
      city = destination;
      search("auto", false);
    } else home(false);
  }
  function mount() {
    document.addEventListener("click", (e) => {
      const el = e.target.closest("[data-stay]");
      if (el) action(el).catch(problem);
    });
    window.addEventListener("popstate", route);
    window.matchMedia("(max-width: 1000px)").addEventListener("change", () => {
      if (stage === "results" && $("#hotel-list")) list();
    });
    route();
    const params = new URLSearchParams(location.search);
    if (params.has("reservation")) {
      const id = params.get("reservation");
      history.replaceState(null, "", location.pathname);
      init()
        .then(() => desk.returned(id, params.has("back")))
        .catch(problem);
    }
  }
  const chat = createChat(ctx, forTrip);
  function forTrip(d, t) {
    city = d;
    stay = {
      start: t.start,
      end: t.end,
      guests: t.guests,
      units: Math.ceil(t.guests / 2),
    };
    filters = defaults();
    if (stay.start < isoDay()) {
      home();
      editDates();
      return;
    }
    search("auto");
  }
  return {
    mount,
    home,
    currencyChanged() {
      if (stage === "results" && $("#hotel-list")) render();
    },
    forTrip,
  };
}
