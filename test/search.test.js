import test from "node:test";
import assert from "node:assert/strict";
import data from "../public/airports.json" with { type: "json" };
import { createDirectory } from "../src/locations.js";
import {
  defaultFilters,
  parseSearch,
  regionNames,
  searchTrips,
} from "../src/search.js";
import { referenceRates } from "../src/planner.js";

const airports = new Map(data.map((a) => [a[0], a]));
const directory = createDirectory(airports);
const trip = {
  origin: "JFK",
  start: "2027-06-02",
  end: "2027-06-09",
  budget: 2500,
  guests: 1,
  ...defaultFilters(),
};
const parse = (query, currency = "USD") =>
  parseSearch(query, currency, referenceRates, directory);
const find = (query, filters = {}, options = {}) =>
  searchTrips(
    directory,
    airports,
    { ...trip, ...filters },
    { query, ...options },
  );

test("every country and territory can be compared by name and by picker scope", () => {
  for (const c of directory.countries) {
    const parsed = parse(c.name);
    assert.deepEqual(parsed.changes, {}, c.name);
    const results = find(parsed.query);
    assert.ok(results.length, c.name);
    assert.ok(
      results.every((x) => x.d.country === c.name),
      c.name,
    );
    assert.deepEqual(
      results.map((x) => x.d.id),
      find("", {}, { country: c.code }).map((x) => x.d.id),
      c.name,
    );
  }
});

test("region coverage includes every destination exactly once, including gateways", () => {
  const seen = new Set();
  const all = find("");
  assert.ok(all.length > 4000);
  assert.ok(all.every(({ d }) => d.airport !== trip.origin));
  for (const region of regionNames) {
    assert.equal(parse(region).changes.region, region);
    const matches = find("", { region });
    for (const { d } of matches) {
      assert.ok(!seen.has(d.id));
      seen.add(d.id);
      if (d.country === "Monaco" || d.country === "Greece")
        assert.equal(region, "Europe");
      if (d.country === "Egypt") assert.equal(region, "Africa");
    }
  }
  assert.deepEqual(seen, new Set(all.map(({ d }) => d.id)));
});

test("quick searches combine constraints, respect currency and guard place names", () => {
  const coastal = parse("beaches in Europe under $2,000");
  assert.deepEqual(coastal, {
    query: "",
    changes: {
      region: "Europe",
      style: "Coastal",
      budget: 2000,
      withinBudget: true,
    },
  });
  assert.deepEqual(parse("5 nights in Japan for 2"), {
    query: "Japan",
    changes: { nights: 5, guests: 2 },
  });
  assert.deepEqual(parse("7 days in Italy under 1.5k for 3 adults", "EUR"), {
    query: "Italy",
    changes: {
      nights: 6,
      budget: 1500 / referenceRates.EUR,
      withinBudget: true,
      guests: 3,
    },
  });
  assert.equal(
    parse("Portugal under €1,500").changes.budget,
    1500 / referenceRates.EUR,
  );
  assert.equal(parse("India under ₹83,000").changes.budget, 1000);
  assert.deepEqual(parse("under 5,000 km"), {
    query: "",
    changes: { maxKm: 5000 },
  });
  assert.deepEqual(parse("South Africa under 2000"), {
    query: "South Africa",
    changes: { budget: 2000, withinBudget: true },
  });
  assert.deepEqual(parse("Long Beach"), { query: "Long Beach", changes: {} });
  for (const text of [
    "0 nights",
    "31 nights",
    "for 13",
    "within 0 km",
    "under $0",
  ])
    assert.ok(parse(text).error, text);
});

test("a budget cap and distance cap apply together, including exact boundaries", () => {
  const porto = find("OPO")[0];
  assert.equal(porto.d.city, "Porto");
  const filters = {
    withinBudget: true,
    budget: porto.cost.total,
    maxKm: porto.cost.km,
    region: "Europe",
    style: "Coastal",
  };
  const matches = find("", filters);
  assert.ok(matches.some((x) => x.d.id === "porto"));
  assert.ok(
    matches.every(
      ({ cost }) => cost.total <= filters.budget && cost.km <= filters.maxKm,
    ),
  );
  assert.equal(find("OPO", { ...filters, guests: 2 }).length, 0);
  assert.equal(find("OPO", { ...filters, maxKm: filters.maxKm - 1 }).length, 0);
  assert.equal(find("OPO", { ...filters, region: "Asia" }).length, 0);
  assert.equal(find("OPO", { ...filters, style: "Outdoors" }).length, 0);
  assert.equal(find("OPO", { ...filters, origin: "OPO" }).length, 0);
});

test("country comparisons keep stops distinct, support alternative sorts and favor the selected interests", () => {
  const query = "Japan or Italy or Japan";
  const results = find(query);
  assert.deepEqual(
    new Set(results.map((x) => x.d.country)),
    new Set(["Japan", "Italy"]),
  );
  assert.equal(new Set(results.map((x) => x.d.id)).size, results.length);
  assert.equal(
    find(query, { brief: "gardens" }, { affinity: { kyoto: 1 } })[0].d.city,
    "Kyoto",
  );
  for (const [sort, col] of [
    ["price", "total"],
    ["distance", "km"],
  ]) {
    const values = find(query, {}, { sort }).map((m) => m.cost[col]);
    assert.deepEqual(
      values,
      values.toSorted((a, b) => a - b),
    );
  }
  assert.ok(find("Tokyo").every((m) => m.d.city === "Tokyo"));
  assert.ok(
    find("India", { style: "City breaks" }).some(
      ({ d }) => d.airport === "DEL",
    ),
  );
  assert.equal(find("bbbbbbb").length, 0);
});
test("spelling corrections are explicit, scoped and never used for short airport codes", () => {
  assert.equal(directory.suggest("Jpaan"), "Japan");
  assert.equal(directory.suggest("Portugl"), "Portugal");
  assert.equal(directory.suggest("Lonodn"), "London");
  assert.equal(directory.suggest("Lonodn", { country: "JP" }), undefined);
  assert.equal(directory.suggest("LHR"), undefined);
  assert.equal(find("Jpaan").length, 0);
});

test("comparisons respect multiword names and never silently discard a misspelled destination", () => {
  const { query, changes } = parse("5 nights in South Africa or Japan");
  assert.deepEqual(changes, { nights: 5 });
  assert.deepEqual(
    new Set(find(query).map(({ d }) => d.country)),
    new Set(["South Africa", "Japan"]),
  );
  assert.equal(find("Italy or Jpaan").length, 0);
  assert.equal(find("???").length, 0);
});
