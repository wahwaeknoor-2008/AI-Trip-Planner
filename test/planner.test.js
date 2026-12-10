import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { destinations, destinationForAirport } from "../src/catalog.js";
import {
  estimate,
  recommend,
  itinerary,
  bookingLinks,
  dateAfter,
} from "../src/planner.js";
import { planWithPlaces } from "../server/places.js";
import { embed, similarity } from "../server/model.js";
const airports = new Map(
  JSON.parse(
    readFileSync(new URL("../public/airports.json", import.meta.url)),
  ).map((a) => [a[0], a]),
);
const t = {
  origin: "YYZ",
  start: "2027-06-28",
  end: "2027-07-03",
  guests: 3,
  budget: 5200,
  brief: "gentle museums and architecture",
  style: "Culture",
};
test("bundled catalog resolves worldwide; all estimates include the whole party", () => {
  assert.ok(airports.size > 3900);
  for (const d of destinations) {
    assert.ok(airports.has(d.airport), d.city);
    const c = estimate(t, d, airports);
    assert.equal(c.stay, 5 * 2 * d.room);
    assert.equal(c.daily, 6 * 3 * d.daily);
    assert.equal(c.total, c.flights + c.daily + c.stay);
    assert.ok(c.flights > 0);
  }
});
test("affordable trips precede over-budget options, including when none fit", () => {
  const r = recommend(t, destinations, airports);
  assert.ok(
    r.some((v) => v.cost.total <= t.budget) &&
      r.some((v) => v.cost.total > t.budget),
  );
  const fit = r.map((x) => Number(x.cost.total <= t.budget));
  assert.deepEqual(
    fit,
    [...fit].sort((a, b) => b - a),
  );
  const over = recommend({ ...t, budget: 5 }, destinations, airports).map(
    (v) => v.cost.total,
  );
  assert.deepEqual(
    over,
    [...over].sort((a, b) => a - b),
  );
});
test("semantic model distinguishes indirect preferences without an external API", () => {
  const q = embed("sandy beaches");
  assert.ok(
    similarity(q, embed("seaside and coast")) >
      similarity(q, embed("ancient museum")),
  );
  assert.ok(similarity(q, q) > 0.999);
});
test("custom airports support itineraries and round-trip partner links", () => {
  const d = destinationForAirport(airports.get("AKL"));
  const days = itinerary(t, d);
  assert.equal(days.length, 6);
  assert.deepEqual(
    days.map((x) => x.date),
    Array.from({ length: 6 }, (_, i) => dateAfter(t.start, i)),
  );
  const urls = Object.fromEntries(bookingLinks("Flights", t, d, "CAD"));
  assert.match(urls.Skyscanner, /yyz\/akl\/270628\/270703/);
  assert.equal(new URL(urls.Skyscanner).searchParams.get("adultsv2"), "3");
  const hotel = new URL(bookingLinks("Hotels", t, d, "CAD")[0][1]);
  assert.equal(hotel.searchParams.get("group_adults"), "3");
  assert.equal(hotel.searchParams.get("checkout"), t.end);
  for (const kind of ["Flights", "Hotels", "Cars", "Cruises", "Activities"])
    for (const [, url] of bookingLinks(kind, t, d, "CAD"))
      assert.equal(new URL(url).protocol, "https:");
});
test("local agent honors a gentle pace, exclusions and geographic grouping", () => {
  const base = itinerary(t, destinations[0]);
  const place = (title, type, lat) => ({
    title,
    type,
    lat,
    lon: 0,
    url: "https://en.wikipedia.org/?curid=1",
  });
  const nearby = [
    place("A museum", "culture", 0),
    place("B gallery", "culture", 0.001),
    place("C nature park", "outdoors", 0.1),
  ];
  const slow = planWithPlaces(
    { ...t, brief: "slow, no museums", style: "Outdoors" },
    base,
    nearby,
  );
  assert.equal(slow[1].title, "C nature park");
  assert.equal(slow[1].places.length, 1);
  const brisk = planWithPlaces(
    { ...t, brief: "art", style: "Culture" },
    base,
    nearby,
  );
  assert.equal(brisk[1].places.length, 2);
  assert.equal(brisk[0].date, t.start);
  assert.equal(brisk.at(-1).date, t.end);
});
