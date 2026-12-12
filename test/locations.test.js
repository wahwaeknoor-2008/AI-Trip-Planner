import assert from "node:assert/strict";
import test from "node:test";
import airList from "../public/airports.json" with { type: "json" };
import { resolveDestination } from "../src/catalog.js";
import { createDirectory } from "../src/locations.js";
import { bookingLinks, estimate } from "../src/planner.js";

const airports = new Map(airList.map((airport) => [airport[0], airport]));
const directory = createDirectory(airports);
const trip = {
  origin: "JFK",
  start: "2027-07-10",
  end: "2027-07-15",
  guests: 2,
};

test("every country can be searched by name and selected for a trip", () => {
  // The 193 UN member states and the two observer states.
  const expected = `AF AL DZ AD AO AG AR AM AU AT AZ
    BS BH BD BB BY BE BZ BJ BT BO BA BW BR BN BG BF BI
    CV KH CM CA CF TD CL CN CO KM CG CR CI HR CU CY CZ
    KP CD DK DJ DM DO EC EG SV GQ ER EE SZ ET
    FJ FI FR GA GM GE DE GH GR GD GT GN GW GY
    HT HN HU IS IN ID IR IQ IE IL IT JM JP JO
    KZ KE KI KW KG LA LV LB LS LR LY LI LT LU
    MG MW MY MV ML MT MH MR MU MX FM MD MC MN ME MA MZ MM
    NA NR NP NL NZ NI NE NG MK NO OM PK PW PA PG PY PE PH PL PT
    QA KR RO RU RW KN LC VC WS SM ST SA SN RS SC SL SG SK SI SB SO
    ZA SS ES LK SD SR SE CH SY TJ TH TL TG TO TT TN TR TM TV
    UG UA AE GB TZ US UY UZ VU VE VN YE ZM ZW PS VA`.split(/\s+/);
  assert.equal(new Set(expected).size, 195);
  const codes = new Set(directory.countries.map((c) => c.code));
  for (const code of expected) assert.ok(codes.has(code), code);
  for (const { code, name } of directory.countries) {
    assert.equal(directory.search(name).countries[0].code, code, name);
    const rows = directory.search("", {
      country: code,
      origin: trip.origin,
    }).places;
    assert.ok(rows.length, name);
    for (const place of rows) {
      const destination = resolveDestination(place.id, airports);
      assert.equal(destination.country, name);
      assert.equal(destination.airport, place.iata);
      assert.ok(airports.has(place.iata));
    }
  }
});
test("country aliases, accents and codes lead to the same directory entries", () => {
  for (const [term, code] of Object.entries({
    "Cote d'Ivoire": "CI",
    "São Tomé and Príncipe": "ST",
    "Ivory Coast": "CI",
    "u.k.": "GB",
    Turkey: "TR",
    Türkiye: "TR",
    UAE: "AE",
    USA: "US",
    Japan: "JP",
    "Saint Kitts and Nevis": "KN",
    CAN: "CA",
    "Czech Republic": "CZ",
  })) {
    assert.equal(directory.search(term).countries[0].code, code, term);
  }
  assert.ok(directory.search("CAN").places.some((p) => p.iata === "CAN"));
  assert.equal(directory.search("Montreal").places[0].iata, "YUL");
  assert.equal(directory.search("KIX").places[0].city, "Osaka");
  assert.equal(directory.search("Kyoto").places[0].id, "kyoto");
});
test("country drill-down includes airports beyond the first page and respects the origin", () => {
  const results = directory.search("", { country: "US", origin: "JFK" }).places;
  assert.ok(results.length > 600);
  assert.ok(!results.some((p) => p.iata === "JFK"));
  assert.ok(
    directory.search("JFK", { country: "US", departure: true }).places.length,
  );
  assert.deepEqual(directory.search("London", { country: "JP" }).places, []);
  const last = results.at(-1);
  assert.equal(
    directory.search(last.iata, { country: "US" }).places[0].iata,
    last.iata,
  );
});
test("gateway trips keep the destination country for stays and use the actual airport for flights", () => {
  const place = directory.search("Monaco").places[0];
  const d = resolveDestination(place.id, airports);
  assert.equal(d.city, "Monaco");
  assert.equal(d.airport, "NCE");
  assert.match(d.description, /Nice.*France/);
  assert.ok(estimate(trip, d, airports).total > 0);
  assert.match(bookingLinks("Flights", trip, d, "USD")[0][1], /jfk\/nce/);
  const hotelUrl = new URL(bookingLinks("Hotels", trip, d, "USD")[0][1]);
  assert.equal(hotelUrl.searchParams.get("ss"), "Monaco, Monaco");
});
