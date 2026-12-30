import "./chat.css";
import { icon } from "./icons.js";
import { createConversation } from "./trip-chat.js";
import { dateAfter } from "./planner.js";
import { isoDay } from "./stay-model.js";
import { nearbyPlaces } from "../server/places.js";

const $ = (s) => document.querySelector(s);
const sparkle = icon("sparkles", 19);
const sendIcon = icon("arrow-up", 19);
const prompts = [
  "Plan 7 days in Italy for a family of four",
  "Japan for two weeks",
  "How do I find hotels?",
];

export function createChat(ctx, openStays) {
  const { esc, directory, airports, dateText } = ctx;
  const reply = createConversation({
    directory,
    airports,
    lookup: nearbyPlaces,
    async getEncoder() {
      const { getEncoder } = await import("./pages-agent.js");
      // Slow downloads can finish in the background for the next message.
      let timeout;
      try {
        return await Promise.race([
          getEncoder(),
          new Promise((resolve) => {
            timeout = setTimeout(() => resolve(null), 4500);
          }),
        ]);
      } finally {
        clearTimeout(timeout);
      }
    },
  });
  let state = {},
    turn = 0,
    busy = false;
  const panel = document.createElement("dialog");
  panel.id = "trip-chat";
  panel.setAttribute("aria-labelledby", "chat-title");
  panel.innerHTML = `
    <div class="conversation">
      <div class="chat-head">
        <span class="chat-logo">${sparkle}</span>
        <h2 id="chat-title">Wayfar AI</h2>
        <button type="button" class="text-btn" id="chat-new">${icon("plus", 15)} New trip</button>
        <button type="button" class="round" id="chat-close" aria-label="Close chat">${icon("x", 18)}</button>
      </div>
      <div id="chat-history" role="log" aria-label="Travel conversation" aria-live="polite"></div>
      <div class="chat-bottom">
        <div class="chat-suggestions"></div>
        <form id="chat-reply">
          <textarea maxlength="800" rows="1" required aria-label="Message Wayfar AI" placeholder="Ask a question or change your trip…"></textarea>
          <button class="chat-send" aria-label="Send message">${sendIcon}</button>
        </form>
        <small>Check prices, travel times and opening hours before you go.</small>
      </div>
    </div>`;
  document.body.append(panel);
  const history = $("#chat-history"),
    composer = $("#chat-reply"),
    input = composer.querySelector("textarea");
  const suggestions = $(".chat-suggestions");
  function setSuggestions(chips = []) {
    suggestions.replaceChildren();
    for (const prompt of chips) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "chip";
      b.textContent = prompt;
      b.onclick = () => send(prompt);
      suggestions.append(b);
    }
  }
  function updateBar() {
    const b = $("#ask-launch");
    if (!b) return;
    const active = !!history.querySelector(".from-guest");
    b.querySelector("span").textContent = active
      ? "Resume chat"
      : "Ask Wayfar AI";
    $("#ask-message").placeholder = active
      ? "Continue planning your trip…"
      : "Plan 7 days in Italy for a family of four…";
  }
  function append(role, text) {
    const article = document.createElement("article");
    article.className = role;
    const p = document.createElement("p");
    p.textContent = text;
    article.append(p);
    history.append(article);
    return article;
  }
  function reset() {
    turn++;
    state = {};
    waiting(false);
    history.replaceChildren();
    input.value = "";
    input.style.height = "";
    append(
      "from-guide",
      "Where would you like to go? Tell me who’s coming and how many days you have. I can also help with costs and booking questions.",
    );
    setSuggestions(prompts);
    updateBar();
    if (panel.open) input.focus();
  }
  function waiting(value) {
    busy = value;
    const homeSend = $("#ask-wayfar .chat-send");
    if (homeSend) homeSend.disabled = value;
    composer.querySelector("button").disabled = value;
    history.setAttribute("aria-busy", String(value));
  }
  let lastUnread;
  function reveal(guest) {
    if (!panel.open) {
      lastUnread = guest;
      return;
    }
    history.scrollTop +=
      guest.getBoundingClientRect().top -
      history.getBoundingClientRect().top -
      15;
    lastUnread = null;
  }
  function open() {
    if (!panel.open) panel.showModal();
    if (lastUnread?.isConnected) reveal(lastUnread);
    input.focus({ preventScroll: true });
  }
  function planCard(article, { plan, state }) {
    const { days, legs } = plan;
    const card = document.createElement("div");
    card.className = "chat-plan";
    card.innerHTML = `
      <div class="chat-route"><small>${esc(plan.headline)}</small><h3>${esc(plan.route)}</h3></div>
      <ol>${days
        .map(
          (day, i) => `<li>
        <small>Day ${i + 1} · ${esc(day.city)}${day.date ? " · " + esc(dateText(day.date)) : ""}</small>
        <strong>${esc(day.title)}</strong>
        <p>${esc(day.detail)}${/^https:\/\/en\.wikipedia\.org\/\?curid=\d+$/.test(day.url) ? ` <a href="${esc(day.url)}" target="_blank" rel="noopener noreferrer">Place details ↗</a>` : ""}</p>
      </li>`,
        )
        .join("")}</ol>
      <details class="chat-cost" ${plan.showCosts ? "open" : ""}><summary>Estimated cost</summary><p>${esc(plan.costs)}</p></details>
      <div class="chat-tools">
        <button type="button" class="outline download-trip">${icon("download", 15)} Download plan</button>
        ${state.start ? `<button type="button" class="outline add-calendar">${icon("calendar-days", 15)} Calendar</button>` : ""}
      </div>`;
    article.append(card);
    card.querySelector(".download-trip").onclick = () => {
      const lines = [
        plan.route,
        plan.headline,
        "",
        ...days.map(
          (d, i) =>
            `Day ${i + 1} · ${d.city} ${d.date || ""}\n${d.title}\n${d.detail}\n`,
        ),
        plan.costs,
      ];
      const url = URL.createObjectURL(
        new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" }),
      );
      const a = document.createElement("a");
      a.href = url;
      a.download = "wayfar-" + legs[0].d.id + ".txt";
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    };
    if (state.start)
      card.querySelector(".add-calendar").onclick = () =>
        ctx.calendarFile({ d: legs[0].d, days });
    if (days.length < 2) return;
    const stays = document.createElement("details");
    stays.className = "chat-stays";
    stays.innerHTML = `<summary>Find stays for this trip</summary><form>
      <label>Trip start date<input name="arrival" type="date" min="${isoDay()}" required value="${state.start || ""}"></label>
      <label>Stay in<select name="leg">${legs.map((l, i) => `<option value="${i}">${esc(l.d.city)} · ${l.nights} night${l.nights === 1 ? "" : "s"}</option>`).join("")}</select></label>
      <small>Search uses adult rates for all ${state.guests || 2} travelers. Confirm children’s ages and occupancy with the provider.</small>
      <button class="primary">${icon("bed-double", 16)} Search hotels</button>
      </form>`;
    card.append(stays);
    stays.querySelector("form").onsubmit = (e) => {
      e.preventDefault();
      const data = new FormData(e.target);
      const leg = legs[Number(data.get("leg"))];
      const start = dateAfter(data.get("arrival"), leg.offset);
      panel.close();
      openStays(leg.d, {
        start,
        end: dateAfter(start, leg.nights),
        guests: state.guests || 2,
      });
    };
  }
  async function send(raw) {
    const text = raw.trim();
    if (!text || busy) return;
    const id = ++turn;
    input.value = "";
    input.style.height = "";
    const guest = append("from-guest", text);
    waiting(true);
    setSuggestions();
    updateBar();
    const pending = append("from-guide composing", "Planning a reply…");
    history.scrollTop = history.scrollHeight;
    try {
      const response = await reply(text, state, {
        today: isoDay(),
        currency: ctx.currency,
        rates: ctx.rates,
      });
      if (id !== turn) return;
      pending.remove();
      state = response.state;
      const article = append("from-guide", response.text);
      if (response.plan) planCard(article, response);
      setSuggestions(response.chips);
    } catch {
      if (id !== turn) return;
      pending.remove();
      append(
        "from-guide",
        "I couldn’t finish that request. Please try a country and number of days, or start a new trip.",
      );
      setSuggestions(prompts);
    } finally {
      if (id === turn) {
        waiting(false);
        reveal(guest);
        if (panel.open) input.focus({ preventScroll: true });
      }
    }
  }
  composer.onsubmit = (e) => {
    e.preventDefault();
    send(input.value);
  };
  input.onkeydown = (e) => {
    if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
      e.preventDefault();
      send(input.value);
    }
  };
  input.oninput = () => {
    input.style.height = "auto";
    input.style.height = Math.min(110, input.scrollHeight) + "px";
  };
  $("#chat-close").onclick = () => panel.close();
  $("#chat-new").onclick = reset;
  panel.onclick = (e) => {
    if (e.target === panel) panel.close();
  };
  reset();

  function bar() {
    return `<form id="ask-wayfar">
      <button type="button" id="ask-launch">${sparkle}<span>Ask Wayfar AI</span></button>
      <input id="ask-message" type="text" maxlength="800" aria-label="Describe your trip to Wayfar AI" autocomplete="off">
      <button class="chat-send" type="submit" aria-label="Send to Wayfar AI">${sendIcon}</button>
    </form>`;
  }
  function bind() {
    updateBar();
    $("#ask-launch").onclick = () =>
      busy ? open() : $("#ask-wayfar").requestSubmit();
    $("#ask-wayfar").onsubmit = (e) => {
      e.preventDefault();
      const field = $("#ask-message");
      open();
      if (busy) return;
      if (field.value.trim()) send(field.value);
      field.value = "";
    };
  }
  return { bar, bind };
}
