import test from "node:test";
import assert from "node:assert/strict";
import air from "../public/airports.json" with { type: "json" };
import { embed } from "../server/model.js";
import { createDirectory } from "../src/locations.js";
import { referenceRates as rates } from "../src/planner.js";
import { createConversation } from "../src/trip-chat.js";

const airports = new Map(air.map((a) => [a[0], a]));
const directory = createDirectory(airports);
const options = { today: "2026-12-30", rates, currency: "USD" };
const context = {
  directory,
  airports,
  getEncoder: async () => embed,
  lookup: async () => [],
};
const reply = createConversation(context);
const ask = (message, prev) => reply(message, prev?.state, options);

test("supports a single free-text family request, including the group size in words", async () => {
  for (const [number, size] of [
    ["four", 4],
    ["five", 5],
    ["six", 6],
  ]) {
    const r = await ask(
      `I'm a family of ${number} and I would like to go to Italy for seven days. Plan me an itenary please`,
    );
    assert.equal(r.state.guests, size);
    assert.equal(r.plan.route, "Rome → Florence → Venice");
    assert.equal(r.plan.headline, `Italy · 7 days · Family of ${size}`);
    assert.equal(r.plan.days.length, 7);
    assert.equal(new Set(r.plan.days.map((d) => d.title)).size, 7);
    assert.match(r.plan.costs, /Flights excluded/);
  }
});
test("fills missing details over several turns and supports plan edits", async () => {
  let r = await ask("Help me plan a trip");
  assert.match(r.text, /Where/);
  r = await ask("We’re a family of 5", r);
  assert.match(r.text, /5 travelers/);
  r = await ask("we want to go to italy", r);
  assert.match(r.text, /How many days.*Italy/);
  r = await ask("seven", r);
  assert.equal(r.plan.days.length, 7);
  r = await ask("What can we do on day 4?", r);
  assert.match(r.text, /Day 4 in Florence/);
  r = await ask("Make it five days", r);
  assert.equal(r.plan.days.length, 5);
  r = await ask("Make it slower", r);
  assert.equal(r.plan.route, "Rome");
  assert.match(r.plan.days[0].detail, /afternoon free/);
  r = await ask("Add one more day", r);
  assert.equal(r.plan.days.length, 6);
  r = await ask("Actually Japan for 4 nights", r);
  assert.equal(r.plan.days.length, 5);
  assert.match(r.plan.headline, /Japan.*Family of 5/);
  r = await ask("new trip", r);
  assert.deepEqual(r.state, {});
  assert.match((await ask("Italy", r)).text, /How many days/);
});
test("asks about uncertain headcounts, understands families with children", async () => {
  const r = await ask(
    "Family of four or five or six going to Italy for a week",
  );
  assert.equal(r.state.awaiting, "guests");
  assert.equal(
    (await ask("5", r)).plan.headline,
    "Italy · 7 days · Family of 5",
  );
  assert.equal((await ask("2 adults and three kids", r)).state.guests, 5);
  assert.equal((await ask("we’re actually six", r)).state.guests, 6);
  assert.equal(
    (await ask("We are 4, going to Rome for 7 days")).state.guests,
    4,
  );
});
test("handles dated legs, flights, room counts, group and per-person budgets", async () => {
  const r = await ask(
    "Family of six from Toronto to Italy from June 10–16, 2027, budget CAD 8,000",
  );
  const { state, plan } = r;
  assert.equal(state.origin, "YYZ");
  assert.deepEqual(
    plan.legs.map((l) => [l.start, l.nights]),
    [
      ["2027-06-10", 3],
      ["2027-06-13", 2],
      ["2027-06-15", 1],
    ],
  );
  assert.equal(plan.days.at(-1).date, "2027-06-16");
  assert.match(plan.costs, /3 rooms.*from YYZ.*8,000 group budget/);
  assert.equal(plan.showCosts, true);
  const euro = await ask("€1500 per person", r);
  assert.match(euro.plan.costs, /€9,000 group budget/);
  const cost = await ask("Show costs", euro);
  assert.equal(cost.text, euro.plan.costs);
  assert.equal(cost.plan, undefined);
  const winter = await ask("Dec 31 to Jan 4", r);
  assert.equal(winter.plan.days.at(-1).date, "2027-01-04");
  const summer = await ask("23–28 May", r);
  assert.equal(summer.plan.days[0].date, "2027-05-23");
  assert.equal(summer.plan.days.length, 6);
});
test("prioritizes stated and semantically related activities and honors exclusions", async () => {
  const r = await ask("Family of five in Italy for a week");
  const parks = await ask("We love going for walks and looking at trees", r);
  assert.equal(parks.state.outdoors, 1);
  assert.notEqual(parks.plan.days[0].title, r.plan.days[0].title);
  assert.equal(parks.plan.days[0].title, "Villa Borghese");
  const food = await ask("More food and markets please", r);
  assert.match(food.plan.days[0].title, /Market/);
  const skip = await ask("No museums", r);
  assert.ok(skip.plan.days.every((d) => !/museum/i.test(d.title)));
});
test("resolves the worldwide country directory, multi-country stops and explicit cities", async () => {
  const withoutModel = createConversation({
    ...context,
    getEncoder: async () => null,
  });
  for (const c of directory.countries) {
    const r = await withoutModel(
      `Plan a trip to ${c.name} for 3 days`,
      {},
      options,
    );
    assert.equal(r.state.country, c.code, c.name);
    assert.equal(r.plan.legs[0].d.country, c.name);
    assert.equal(r.plan.days.length, 3);
  }
  const r = await ask("From New York to Italy and France for a week");
  assert.equal(r.state.origin, "JFK");
  assert.equal(r.plan.route, "Rome → Paris");
  const explicit = await ask("Rome and Florence for a week");
  assert.equal(
    (await ask("Also visit Venice", explicit)).plan.route,
    "Rome → Florence → Venice",
  );
});
test("rejects invalid dates, durations and unsupported groups without breaking the prior plan", async () => {
  const r = await ask("Italy for 6 days for 4 people");
  for (const [msg, pattern] of [
    ["February 30", /valid future date/],
    ["2026-10-17", /valid future date/],
    ["32 days", /1 to 31/],
    ["family of 15", /1 to 12/],
  ]) {
    const failed = await ask(msg, r);
    assert.match(failed.text, pattern);
    assert.deepEqual(failed.state, r.state);
  }
});
test("answers booking and export questions in context and explains limits", async () => {
  const r = await ask("Italy for 7 days");
  for (const [query, pattern] of [
    ["How do I book a room for this trip?", /Booking.com/],
    ["How to book flights?", /Skyscanner/],
    ["How do I save my trip?", /Download plan/],
    ["What is the forecast?", /local forecast/],
    ["How do I get a refund?", /cancellation policy/],
  ]) {
    const help = await ask(query, r);
    assert.match(help.text, pattern);
    assert.deepEqual(help.state, r.state);
  }
});
test("plans even if the model and nearby places are unavailable", async () => {
  const offline = async () => {
    throw new Error("offline");
  };
  const fallback = createConversation({
    ...context,
    getEncoder: offline,
    lookup: offline,
  });
  const r = await fallback("7 days in Stockholm for two adults", {}, options);
  assert.equal(r.plan.route, "Stockholm");
  assert.equal(r.plan.days.length, 7);
  assert.equal(r.state.guests, 2);
});
