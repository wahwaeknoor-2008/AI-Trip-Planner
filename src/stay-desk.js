import {
  amenities,
  cancellable,
  fits,
  total,
  metrics,
  isoDay,
} from "./stay-model.js";
import { daysBetween } from "./planner.js";
import { icon } from "./icons.js";

export function createDesk(env) {
  const { ctx, at, heading, api, notice, resolve } = env;
  const { esc, cash, notify, dlg } = ctx;
  let selected, stay, role, data;
  const $ = (s) => document.querySelector(s);
  const usd = (v) =>
    new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
    }).format(v);
  const policy = (h) =>
    h.flexible && h.start > isoDay()
      ? "Full refund if cancelled before 00:00 UTC on check-in day."
      : "Non-refundable once confirmed.";
  const dates = (b) =>
    esc(b.start + " → " + b.end) +
    " · " +
    b.guests +
    (b.guests === 1 ? " adult" : " adults") +
    " · " +
    b.units +
    (b.units === 1 ? " room" : " rooms");
  const terms = (b) => `<p>${dates(b)}</p><p>${policy(b)}</p>`;
  const priceBreakdown = (
    room,
    s,
  ) => `<div class="charge"><span>${usd(room.rate)} × ${daysBetween(s.start, s.end)} nights × ${s.units} room(s)</span>
    <strong>${usd(total(room, s))}</strong></div><small>Includes mandatory fees${ctx.currency === "USD" ? "" : " · About " + cash(total(room, s))}. Checkout in USD.</small>`;

  function form(id, run) {
    const f = $(id);
    f.addEventListener("submit", async (e) => {
      e.preventDefault();
      const button = f.querySelector('[type="submit"]');
      if (button.disabled) return;
      button.disabled = true;
      try {
        await run(new FormData(f));
      } catch (error) {
        if ($("#stay-error")) $("#stay-error").textContent = error.message;
        else notify(error.message);
      } finally {
        button.disabled = false;
      }
    });
  }
  function auth(signup = false, after) {
    heading(
      signup ? "Traveler account" : "Sign in",
      `<form id="stay-login">
      <label>Username<input name="name" required minlength="3" maxlength="32" autocomplete="username" pattern="[a-z0-9_\\-]+" placeholder="Lowercase letters, digits, _ or -"></label>
      <label>Password<input type="password" name="password" required minlength="12" maxlength="128" autocomplete="${signup ? "new-password" : "current-password"}" placeholder="At least 12 characters"></label>
      <button class="primary" type="submit">${signup ? "Create account" : "Sign in"}</button>
      <button type="button" id="switch-user" class="text-btn">${signup ? "Already registered? Sign in" : "Create a traveler account"}</button></form>`,
    );
    $("#switch-user").onclick = () => auth(!signup, after);
    form("#stay-login", async (f) => {
      env.user = (
        await api(signup ? "signup" : "login", Object.fromEntries(f))
      ).user;
      if (env.user.role === "customer" && after) await after();
      else await dashboard();
    });
  }
  function rooms(h, s) {
    selected = h;
    stay = { ...s };
    heading(
      h.name,
      `${notice()}<img class="room-photo" src="${esc(h.photo)}" referrerpolicy="no-referrer" alt="">
      <p>${"★".repeat(h.stars)} · ${esc(h.area)} · ${esc(h.features.join(" · "))}</p>
      <p>${dates(s)}</p><p>${policy({ ...h, start: s.start })}</p>
      ${h.rooms
        .map(
          (
            r,
            i,
          ) => `<section class="rate-row"><div><b>${esc(r.name)}</b><small>Up to ${r.capacity} adults per room · ${r.left} left</small>
      <strong>${cash(total(r, s))} total</strong></div>${fits(r, s) ? at("room", "Choose", "outline", i) : "<small>Unavailable</small>"}</section>`,
        )
        .join("")}
      ${h.quote ? `<h3>Sample review · ${h.score}/5</h3><p>“${esc(h.quote)}”</p>` : ""}
      ${h.reviews?.length ? "<h3>Verified stays</h3>" + h.reviews.map((r) => `<p>★ ${r.stars}/5 · ${esc(r.comment)}</p>`).join("") : ""}`,
      true,
    );
  }
  function checkout(index) {
    const h = selected,
      r = h.rooms[index];
    if (!env.demo && !env.user) return auth(false, () => checkout(index));
    if (!env.demo && env.user.role !== "customer") return dashboard();
    heading(
      "Review your stay",
      `${notice()}${env.demo ? '<img class="room-photo" src="' + (index === 1 ? "stays/10.webp" : esc(h.photo)) + '" alt="Sample room">' : ""}<h3>${esc(h.name)}</h3><p>${esc(r.name)} · ${esc(h.area)}</p>
      ${terms({ ...stay, flexible: h.flexible })}${priceBreakdown(r, stay)}
      <form id="order">${env.demo ? "" : '<label>Lead guest’s full name<input name="guest" autocomplete="name" required minlength="2" maxlength="90"></label>'}<label class="check-row"><input type="checkbox" required>I agree to the cancellation policy.</label>
      <button type="submit" class="primary">${env.demo ? "Confirm demo booking" : "Continue to Stripe · " + usd(total(r, stay))}</button>
      ${at("rooms", "Back to rooms", "text-btn")}</form>`,
    );
    form("#order", async (f) => {
      const result = await api("reserve", {
        ...stay,
        guest: f.get("guest"),
        flexible: h.flexible,
        roomName: r.name,
        room: index,
        hotel: h.id,
        amount: total(r, stay),
      });
      if (result.url) {
        location.assign(result.url);
        return;
      }
      confirmation(result.booking);
      env.onChange();
    });
  }
  function confirmation(b) {
    const title =
      b.status === "confirmed"
        ? env.demo
          ? "Demo stay saved"
          : "Stay confirmed"
        : b.status === "cancelled"
          ? "Stay cancelled"
          : "Checkout " + b.status;
    heading(
      title,
      `${notice()}<h3>${esc(b.name)}</h3><p>${esc(b.area)} · ${esc(b.roomName)}</p>
      ${terms(b)}<strong>${usd(b.amount)}${b.refund ? " · Refund " + esc(b.refund) : ""}</strong>
      <p class="ref">Reference ${esc(b.id)}</p>${at("account", "My bookings", "primary")}`,
    );
  }
  async function returned(id, release) {
    if (env.demo) return;
    if (!env.user) return auth(false, () => returned(id, release));
    confirmation((await api("sync", { id, release })).booking);
  }

  function reservationCard(b) {
    const customer = role === "customer";
    return `<article class="ticket"><small>${esc(b.id)}</small>
      <h3>${esc(b.name)} · ${esc(b.roomName)}</h3>
      ${b.guest ? "<p>Lead guest · " + esc(b.guest) + "</p>" : ""}<p>${dates(b)}</p><p>${usd(b.amount)} · ${esc(b.status)}${b.refund ? " · Refund " + esc(b.refund) : ""}</p>
      ${customer && b.status === "confirmed" ? `<p>${policy(b)}</p>` : ""}
      ${customer && cancellable(b) ? at("cancel", "Cancel stay", "text-btn", b.id) : ""}
      ${customer && b.status === "pending" ? at("resume", "Continue checkout", "text-btn", b.id) + at("release", "Release room", "text-btn", b.id) : ""}
      ${customer && !env.demo && b.status === "confirmed" && b.end <= isoDay() ? at("review", "Review stay", "text-btn", b.id) : ""}
      </article>`;
  }
  async function dashboard(view = "customer") {
    if (!env.demo && !env.user) return auth();
    role = env.demo ? view : env.user.role;
    data = await api("dashboard");
    const partner = role === "partner",
      customer = role === "customer";
    const activity = metrics(data.bookings);
    const headingText = customer
      ? "My bookings"
      : partner
        ? "Hotel partner"
        : "Admin overview";
    const actions = env.demo
      ? `<div class="sources">${["customer", "partner", "admin"].map((v, i) => at(v, ["Bookings", "Partner", "Admin"][i], role === v ? "active" : "")).join("")}</div>`
      : `<div class="stay-heading"><p>Signed in as ${esc(env.user.name)}</p>${at("logout", "Sign out", "text-btn")}</div>`;
    heading(
      headingText,
      `${actions}${notice()}
      ${
        !customer
          ? `<section class="ledger"><div>Confirmed<strong>${activity.count}</strong></div>
       <div>Booking value<strong>${usd(activity.gross)}</strong></div>
       <div>${env.demo ? "Demo fee (12%)" : "Commission"}<strong>${usd(activity.commission)}</strong></div></section>`
          : ""
      }
      ${
        partner
          ? `<h3>Manage rooms</h3><p>${env.demo ? "Sample listings for " : "Create a listing in "}${esc(env.city.city)}. Select another city from Stays to switch.</p>
      ${env.demo ? "" : at("create", "Add property", "outline")}
      ${data.hotels.map((h) => `<div class="manage"><span>${esc(h.name)} · ${esc(resolve(h.cityId).city)}<small>${h.open ? "Open" : "Paused"} · ${h.rooms.map((r) => r.stock + " × " + usd(r.rate)).join(" · ")}</small></span>${at("inventory", "Edit", "outline", h.id)}</div>`).join("")}`
          : ""
      }
      ${!customer ? "<h3>Reservation ledger</h3>" : ""}
      ${data.bookings.map(reservationCard).join("") || "<p>No reservations yet.</p>"}
      ${customer ? at("home", "Find a stay " + icon("arrow-right", 16), "primary") : ""}`,
      true,
    );
  }
  function inventory(id) {
    const h = id
      ? data.hotels.find((h) => h.id === id)
      : {
          name: "",
          area: "",
          photo: "",
          lat: env.centre[0],
          lng: env.centre[1],
          stars: 3,
          features: [],
          flexible: true,
          open: false,
          cityId: env.city.id,
          rooms: [
            { name: "Double", capacity: 2, stock: 0, rate: 100 },
            { name: "Suite", capacity: 4, stock: 0, rate: 160 },
          ],
        };
    const field = (
      label,
      name,
      value,
      type = "number",
      min = 0,
      max = 9999,
      step = 1,
    ) =>
      `<label>${label}<input required type="${type}" name="${name}" value="${esc(value)}" ${type === "number" ? `min="${min}" max="${max}" step="${step}"` : ""}></label>`;
    const box = (k, label, v) =>
      `<label class="check-row"><input name="${k}" type="checkbox" ${v ? "checked" : ""}>${label}</label>`;
    heading(
      "Property in " + resolve(h.cityId).city,
      `${notice()}<form id="edit-hotel">
      ${field("Property name", "name", h.name, "text")}${field("Street address", "area", h.area, "text")}
      ${env.demo ? "" : field("Photo URL (HTTPS)", "photo", h.photo, "url")}
      <div class="pair">${field("Latitude", "lat", h.lat, "number", -90, 90, "any")}${field("Longitude", "lng", h.lng, "number", -180, 180, "any")}</div>
      ${field("Property stars", "stars", h.stars, "number", 1, 5)}
      <div class="pair">${amenities.map((a, i) => box("a" + i, a, h.features.includes(a))).join("")}</div>
      ${h.rooms
        .map(
          (
            r,
            i,
          ) => `<div class="pair room-editor">${field("Room type", "name" + i, r.name, "text")}${field("Adults per room", "capacity" + i, r.capacity, "number", 1, 12)}
      ${field("Nightly USD incl. fees", "rate" + i, r.rate, "number", 1, 50000)}${field("Total inventory", "stock" + i, r.stock, "number", 0, 999)}</div>`,
        )
        .join("")}
      <p>Inventory applies to all nights. Existing reservations keep their terms.</p>
      ${box("flexible", "Free cancellation until check-in day (UTC)", h.flexible)}
      ${box("open", "Open for bookings", h.open)}
      <button class="primary" type="submit">Save listing</button></form>`,
      true,
    );
    form("#edit-hotel", async (f) => {
      const v = Object.fromEntries(f);
      await api("inventory", {
        ...h,
        name: v.name,
        area: v.area,
        stars: +v.stars,
        photo: v.photo || h.photo,
        lat: +v.lat,
        lng: +v.lng,
        open: f.has("open"),
        flexible: f.has("flexible"),
        features: amenities.filter((a, i) => f.has("a" + i)),
        rooms: [0, 1].map((i) => ({
          name: v["name" + i],
          rate: +v["rate" + i],
          capacity: +v["capacity" + i],
          stock: +v["stock" + i],
        })),
      });
      await dashboard("partner");
      env.onChange();
      notify("Listing saved");
    });
  }
  async function action(op, id) {
    switch (op) {
      case "account":
      case "customer":
        return dashboard();
      case "partner":
      case "admin":
        return dashboard(op);
      case "room":
        return checkout(Number(id));
      case "rooms":
        return rooms(selected, stay);
      case "logout":
        await api("logout");
        env.user = null;
        dlg.close();
        return;
      case "inventory":
      case "create":
        return inventory(id);
      case "release":
        return returned(id, true);
      case "resume": {
        const r = await api("sync", { id });
        if (r.url) location.assign(r.url);
        else confirmation(r.booking);
        return;
      }
      case "cancel": {
        const b = data.bookings.find((v) => v.id === id);
        heading(
          "Cancel this stay?",
          `${notice()}<h3>${esc(b.name)}</h3><p>${dates(b)}</p><p>Full ${env.demo ? "simulated " : ""}refund of ${usd(b.amount)}. You can’t undo this cancellation.</p>
        <form id="cancel-stay"><button class="primary" type="submit">Confirm cancellation</button>${at("account", "Keep booking", "outline")}</form>`,
        );
        form("#cancel-stay", async () => {
          confirmation((await api("cancel", { id })).booking);
          env.onChange();
        });
        return;
      }
      case "review":
        heading(
          "Review your stay",
          `<form id="review"><label>Rating (1–5)<input name="stars" type="number" min="1" max="5" required></label>
        <label>Public review<textarea name="comment" maxlength="350" required></textarea></label><button type="submit" class="primary">Post review</button></form>`,
        );
        form("#review", async (f) => {
          await api("review", {
            id,
            stars: Number(f.get("stars")),
            comment: f.get("comment"),
          });
          await dashboard();
        });
    }
  }
  return { rooms, action, returned };
}
