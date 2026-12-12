import { normalize } from "./locations.js";
import { resolveDestination } from "./catalog.js";
import { recommend } from "./planner.js";

// Group by destination, including countries reached via a cross-border airport.
// Based on the OurAirports regions used in the bundled airport directory.
const regions = {
  Africa:
    "AO BF BI BJ BW CD CF CG CI CM CV DJ DZ EG EH ER ET GA GH GM GN GQ GW KE KM LR LS LY MA MG ML MR MU MW MZ NA NE NG RE RW SC SD SH SL SN SO SS ST SZ TD TG TN TZ UG YT ZA ZM ZW",
  Asia: "AE AF AM AZ BD BH BN BT CC CN CX CY GE HK ID IL IN IQ IR JO JP KG KH KP KR KW KZ LA LB LK MM MN MO MV MY NP OM PH PK PS QA SA SG SY TH TJ TL TM TR TW UZ VN YE",
  Europe:
    "AD AL AT BA BE BG BY CH CZ DE DK EE ES FI FO FR GB GG GI GR HR HU IE IM IS IT JE LI LT LU LV MC MD ME MK MT NL NO PL PT RO RS RU SE SI SK SM UA VA XK",
  "North America":
    "AG AI AW BB BL BM BQ BS BZ CA CR CU CW DM DO GD GL GP GT HN HT JM KN KY LC MF MQ MS MX NI PA PM PR SV SX TC TT US VC VE VG VI",
  Oceania:
    "AS AU CK FJ FM GU KI MH MP NC NF NR NU NZ PF PG PW SB TO TV UM VU WF WS",
  "South America": "AR BO BR CL CO EC FK GF GY PE PY SR UY",
};
export const regionNames = Object.keys(regions);
const regionByCode = new Map(
  Object.entries(regions).flatMap(([region, codes]) =>
    codes.split(" ").map((code) => [code, region]),
  ),
);

// Additional editorial tags for popular arrival cities. An airport can match
// more than one interest. Untagged places are always searchable in All trips.
const tags = {
  Coastal:
    "CUN PUJ NAS HAV AUA BGI MBJ GCM UVF SJU PLS HNL OGG LIH KOA MIA FLL SAN LAX PVR SJD GIG CTG FLN SSA BCN AGP PMI IBZ FAO LIS FNC NCE MRS NAP OLB PMO CTA DBV SPU JTR JMK HER RHO CFU LCA PFO AYT BJV ADB TFS LPA ACE MLA CPT DUR ZNZ MBA SEZ MRU HRG SSH DXB MCT MLE HKT USM KBV DAD CEB DPS GOI COK CMB OKA NAN PPT CNS OOL PER AKL",
  Culture:
    "YYZ YUL YQB BOS IAD MEX HAV LIM CUZ BOG UIO EZE GIG LHR LGW EDI DUB CDG ORY LYS NCE AMS BRU BER MUC VIE PRG KRK WAW BUD FCO VCE FLR NAP MXP MAD BCN SVQ LIS OPO ATH SOF OTP IST SAW TBS CAI LXR AMM TUN FEZ CMN DXB DEL BOM JAI VNS KTM CMB HND NRT KIX ICN PEK PVG TPE HKG BKK CNX SIN KUL HAN SGN DPS MEL",
  Outdoors:
    "YYC YVR YXY YZF ANC DEN SLC SEA PDX HNL OGG LIH KOA SJO LIR CUZ UIO GYE SCL BRC USH FTE KEF OSL TOS BGO HEL RVN ZRH GVA INN SZG FNC PDL LJU TBS KGL JRO VFA LVI WDH CPT MQP KTM PKR SXR LEH BKI CNX HKT CTS DPS CNS HBA PER NAN AKL ZQN CHC WLG",
  "City breaks":
    "YYZ YUL YOW YVR YYC EWR LGA BOS PHL IAD DCA ORD ATL DFW MIA LAS SFO LAX SEA SAN MEX GRU GIG SCL LIM BOG EZE AEP LHR LGW MAN EDI DUB CDG ORY AMS BRU MAD BCN LIS BER MUC FRA ZRH VIE WAW PRG FCO MXP CPH OSL ARN HEL ATH IST SAW CAI CMN JNB CPT LOS NBO DXB AUH DOH DEL BOM BLR HND NRT KIX TPE HKG ICN PEK PVG SIN KUL CGK BKK MNL SGN SYD MEL BNE AKL",
};
const styleCodes = Object.fromEntries(
  Object.entries(tags).map(([key, codes]) => [key, new Set(codes.split(" "))]),
);

export function defaultFilters() {
  return {
    region: "",
    maxKm: 0,
    withinBudget: false,
    style: "All trips",
    brief: "",
  };
}

const styleTerms = [
  ["Coastal", /\b(beach(?:es)?|coast(?:al)?|seaside|surfing)\b/i],
  ["Culture", /\b(cultur(?:e|al)|museums?|history|historic)\b/i],
  ["Outdoors", /\b(outdoors?|hiking|nature|mountains?|wildlife)\b/i],
  ["City breaks", /\b(city breaks?|cities|nightlife|shopping)\b/i],
];

// Extract only explicit constraints. Keep unrecognized text as a location,
// so a failed search cannot quietly turn into unrelated worldwide results.
export function parseSearch(text, currency, rates, directory) {
  const changes = {};
  let query = text.trim();
  const distance = query.match(
    /\b(?:within|under|up to|max)\s*([\d,]+)\s*(?:km|kilometers?)\b/i,
  );
  if (distance) {
    changes.maxKm = Number(distance[1].replaceAll(",", ""));
    if (!changes.maxKm || changes.maxKm > 20040)
      return { error: "Choose a distance from 1 to 20,040 km." };
    query = query.replace(distance[0], " ");
  }
  const money = query.match(
    /\b(?:under|up to|below|max|budget(?: of)?)\s*([$€£₹¥]?)\s*(\d[\d,]*(?:\.\d+)?)(k?)\b(?!\s*(?:km|kilometers?|nights?|days?|adults?))/i,
  );
  if (money) {
    const symbols = {
      "€": "EUR",
      "£": "GBP",
      "₹": "INR",
      "¥": currency === "CNY" ? "CNY" : "JPY",
      $: ["USD", "CAD", "AUD", "NZD", "HKD", "SGD", "MXN"].includes(currency)
        ? currency
        : "USD",
    };
    const amount = Number(money[2].replaceAll(",", "")) * (money[3] ? 1000 : 1);
    const rate = rates[symbols[money[1]] || currency];
    if (!rate || amount < 1 || amount > 999999999)
      return { error: "Enter a valid budget in your selected currency." };
    changes.budget = amount / rate;
    changes.withinBudget = true;
    query = query.replace(money[0], " ");
  }
  const stay = query.match(/\b(?:for\s+)?(\d+)[ -]?(night|day)s?\b/i);
  if (stay) {
    changes.nights = Number(stay[1]) - Number(stay[2].toLowerCase() === "day");
    if (changes.nights < 1 || changes.nights > 30)
      return { error: "Choose a stay of 1 to 30 nights." };
    query = query.replace(stay[0], " ");
  }
  const party = query.match(
    /\b(?:for\s+(\d+)(?:\s*(?:adults?|people|travelers?|guests?))?|(\d+)\s*(?:adults?|people|travelers?|guests?))\b/i,
  );
  if (party) {
    changes.guests = Number(party[1] || party[2]);
    if (changes.guests < 1 || changes.guests > 12)
      return { error: "Choose between 1 and 12 adults." };
    query = query.replace(party[0], " ");
  }
  const location = () =>
    query.replace(/^(?:trips? |travel )?(?:in|to)\s+/i, "").trim();
  const knownLocations = () =>
    location()
      .split(/\s+or\s+/i)
      .every(directory.hasName);
  query = query.trim();
  if (knownLocations()) return { query: location(), changes };
  for (const [style, re] of styleTerms) {
    if (re.test(query)) {
      changes.style = style;
      query = query.replace(re, " ");
      break;
    }
  }
  query = query.trim();
  if (knownLocations()) return { query: location(), changes };
  const region = regionNames.find((name) =>
    new RegExp("\\b" + name + "\\b", "i").test(query),
  );
  if (region) {
    changes.region = region;
    query = query.replace(new RegExp("\\b" + region + "\\b", "i"), " ");
  }
  if (Object.keys(changes).length || /^(?:trips? |travel )?to /i.test(query))
    query = query
      .replace(/\b(?:trips?|vacation|holiday|in|to|for)\b/gi, " ")
      .replace(/[,\s]+/g, " ")
      .trim();
  if (/^(anywhere|everywhere|worldwide)$/i.test(query)) query = "";
  return { query, changes };
}

function findPlaces(directory, query, country) {
  if (!query && !country) return directory.countries.flatMap((c) => c.places);
  const { countries, places } = directory.search(query, { country });
  const key = normalize(query);
  if (query && !key) return [];
  const exact = countries.find(
    (c) => c.names.includes(key) || c.codes.includes(key),
  );
  if (exact) return exact.places;
  const city = places.filter(
    (p) => p.cityKey === key || p.iata.toLowerCase() === key,
  );
  if (city.length) return city;
  return [...new Set([...countries.flatMap((c) => c.places), ...places])];
}

export function searchTrips(
  directory,
  airports,
  trip,
  { query = "", country, sort = "best", affinity = {} } = {},
) {
  const entries = new Map();
  const groups = query
    .split(/\s+or\s+/i)
    .map((term) => findPlaces(directory, term, country));
  // Don't present a partial comparison if one of the requested places was unrecognized.
  if (groups.some((group) => !group.length)) return [];
  const places = groups.flat();
  for (const place of places) {
    if (trip.region && regionByCode.get(place.code) !== trip.region) continue;
    if (place.iata === trip.origin) continue;
    const d = resolveDestination(place.id, airports);
    if (
      trip.style !== "All trips" &&
      d.style !== trip.style &&
      (place.type === "gateway" || !styleCodes[trip.style]?.has(place.iata))
    )
      continue;
    entries.set(d.id, { d, place });
  }
  const priority = (d) =>
    d.style !== "Custom trip" ? 2 : Number(entries.get(d.id).place.hub);
  const catalog = Array.from(entries.values(), (entry) => entry.d);
  return recommend(trip, catalog, airports, affinity, {
    sort,
    priority,
  }).filter(
    ({ cost }) =>
      (!trip.withinBudget || cost.total <= trip.budget) &&
      (!trip.maxKm || cost.km <= trip.maxKm),
  );
}
