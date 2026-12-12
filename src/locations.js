import countryCodes from "./country-codes.json" with { type: "json" };
import { airportCity, destinations, gateways, regionName } from "./catalog.js";

const aliases = {
  AE: ["UAE", "Emirates"],
  BA: ["Bosnia"],
  BS: ["The Bahamas"],
  BN: ["Brunei Darussalam"],
  BO: ["Plurinational State of Bolivia"],
  CD: ["DR Congo", "DRC", "Congo Kinshasa", "Democratic Republic of Congo"],
  CG: ["Congo Brazzaville", "Republic of Congo"],
  CI: ["Ivory Coast"],
  CV: ["Cabo Verde"],
  CZ: ["Czech Republic"],
  DE: ["Deutschland"],
  ES: ["España"],
  GB: [
    "UK",
    "Britain",
    "Great Britain",
    "England",
    "Wales",
    "Scotland",
    "Northern Ireland",
  ],
  GM: ["The Gambia"],
  GR: ["Hellas"],
  IR: ["Islamic Republic of Iran"],
  IT: ["Italia"],
  KR: ["Republic of Korea"],
  KP: ["DPRK", "Democratic People's Republic of Korea"],
  LA: ["Lao People's Democratic Republic"],
  MK: ["Macedonia"],
  MM: ["Burma", "Myanmar"],
  MO: ["Macau"],
  NL: ["Holland", "The Netherlands"],
  NZ: ["Aotearoa"],
  PS: ["Palestinian Territories", "State of Palestine", "West Bank"],
  RU: ["Russian Federation"],
  SA: ["KSA"],
  SZ: ["Swaziland"],
  TL: ["East Timor"],
  TR: ["Turkey", "Türkiye"],
  US: ["United States of America", "America"],
  VA: ["Holy See", "Vatican"],
  VC: ["Saint Vincent and the Grenadines"],
  TZ: ["United Republic of Tanzania"],
  FM: ["Federated States of Micronesia"],
};

// Show major arrivals before smaller airports when browsing a country.
const hubs = new Map(
  `JFK LAX SFO ORD MIA ATL SEA EWR BOS DFW IAD LAS MCO LGA
   YYZ YVR YUL YYC YOW YEG MEX CUN GDL SJO PTY HAV PUJ NAS
   GRU GIG BSB EZE AEP SCL LIM CUZ BOG MDE CTG UIO GYE CCS
   LHR LGW MAN EDI DUB CDG ORY NCE LYS MRS FCO MXP VCE FLR NAP
   MAD BCN AGP PMI LIS OPO FRA MUC BER HAM AMS BRU ZRH GVA VIE
   PRG WAW KRK BUD CPH OSL ARN HEL KEF ATH HER JTR SOF BEG OTP
   ZAG DBV SPU SVO DME LED IST SAW AYT ESB
   HND NRT KIX CTS FUK ICN GMP PUS PEK PVG CAN SHA PKX TPE
   DEL BOM BLR HYD MAA CCU COK ATQ GOI KTM DAC CMB ISB LHE KHI
   BKK HKT CNX SIN KUL MNL CEB DPS CGK SGN HAN DAD MLE
   DXB AUH DOH JED RUH TLV AMM MCT EVN TBS GYD TAS
   CAI HRG CMN RAK TUN ALG JNB CPT DUR NBO ADD DAR ZNZ LOS ACC
   SYD MEL BNE PER ADL AKL CHC WLG NAN`
    .split(/\s+/)
    .map((iata, index) => [iata, index]),
);

export function normalize(text) {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/&/g, " and ")
    .replace(/\bst(?=\.|\s)/g, "saint")
    .replace(/[^\p{L}\p{N}]/gu, "");
}

function countryIndex(code) {
  const name = regionName(code);
  const names = [name, ...(aliases[code] || [])].map(normalize);
  const codes = [code, countryCodes[code]].filter(Boolean).map(normalize);
  return { code, name, names, codes, places: [] };
}

function countryRank(country, query) {
  if (country.codes.includes(query) || country.names.includes(query)) return 0;
  if (country.names.some((name) => name.startsWith(query))) return 1;
  if (query.length >= 3 && country.names.some((name) => name.includes(query)))
    return 2;
  return -1;
}

function placeRank(place, query) {
  if (query === place.iata.toLowerCase())
    return place.type === "airport" ? 0 : 1;
  if (query === place.cityKey) return 1;
  if (place.cityKey.startsWith(query)) return 2;
  if (place.searchKey.includes(query)) return 3;
  return -1;
}

function rankedMatches(items, query, rank) {
  return items
    .map((item) => ({ item, rank: rank(item, query) }))
    .filter((match) => match.rank >= 0)
    .sort((a, b) => a.rank - b.rank)
    .map((match) => match.item);
}

// A single missing, extra, swapped or mistyped letter. Offer a correction
// explicitly rather than changing a traveler's destination automatically.
function oneEdit(a, b) {
  if (Math.abs(a.length - b.length) > 1) return false;
  if (a.length > b.length) return oneEdit(b, a);
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  if (a.length !== b.length) return a.slice(i) === b.slice(i + 1);
  return (
    i < a.length &&
    (a.slice(i + 1) === b.slice(i + 1) ||
      (a[i] === b[i + 1] &&
        a[i + 1] === b[i] &&
        a.slice(i + 2) === b.slice(i + 2)))
  );
}

export function createDirectory(airports) {
  const groups = new Map();
  const places = [];
  function add(code, city, airport, id, type) {
    if (!groups.has(code)) groups.set(code, countryIndex(code));
    const country = groups.get(code);
    const [iata, municipality, airportCountry, , , name] = airport;
    const place = {
      id,
      type,
      city,
      iata,
      hub: hubs.has(iata),
      name,
      country: country.name,
      code,
      airportCity: airportCity(airport),
      airportCountry: regionName(airportCountry),
      cityKey: normalize(city),
      searchKey: [city + " " + country.name, municipality, name, iata]
        .map(normalize)
        .join("|"),
    };
    places.push(place);
    country.places.push(place);
  }

  for (const airport of airports.values()) {
    add(airport[2], airportCity(airport), airport, airport[0], "airport");
  }
  for (const guide of destinations) {
    const airport = airports.get(guide.airport);
    if (guide.city !== airportCity(airport)) {
      add(airport[2], guide.city, airport, guide.id, "guide");
    }
  }
  for (const gateway of gateways) {
    add(
      gateway.code,
      gateway.city,
      airports.get(gateway.airport),
      gateway.id,
      "gateway",
    );
  }
  const alphabetic = new Intl.Collator("en", { sensitivity: "base" });
  const countries = [...groups.values()].sort((a, b) =>
    alphabetic.compare(a.name, b.name),
  );
  const byHub = (a, b) =>
    (hubs.get(a.iata) ?? Infinity) - (hubs.get(b.iata) ?? Infinity) ||
    alphabetic.compare(a.city, b.city);
  places.sort(byHub);
  for (const country of countries) country.places.sort(byHub);

  function search(text, { country, origin, departure = false } = {}) {
    const query = normalize(text);
    const available = (place) =>
      departure ? place.type !== "guide" : place.iata !== origin;
    if (country) {
      const rows = groups.get(country).places.filter(available);
      return {
        countries: [],
        places: query ? rankedMatches(rows, query, placeRank) : rows,
      };
    }
    if (!query) return { countries, places: [] };
    const matches = rankedMatches(countries, query, countryRank);
    const exact = matches.find((c) => countryRank(c, query) === 0);
    let rows;
    if (exact) {
      // Preserve direct airport lookups when an IATA and country code coincide.
      const sameCode = places.find(
        (p) => p.type === "airport" && p.iata.toLowerCase() === query,
      );
      rows = [...exact.places];
      if (sameCode && sameCode.code !== exact.code) rows.splice(1, 0, sameCode);
    } else {
      rows = rankedMatches(places, query, placeRank);
    }
    return { countries: matches, places: rows.filter(available) };
  }
  function suggest(text, { country, origin, departure = false } = {}) {
    const key = normalize(text);
    if (key.length < 4) return;
    if (!country) {
      const candidate = countries.find((c) =>
        c.names.some((n) => n.length >= 4 && oneEdit(key, n)),
      );
      if (candidate) return candidate.name;
    }
    const rows = country ? groups.get(country).places : places;
    return rows.find(
      (p) =>
        (departure ? p.type !== "guide" : p.iata !== origin) &&
        p.cityKey.length >= 4 &&
        oneEdit(key, p.cityKey),
    )?.city;
  }
  const names = new Set([
    ...countries.flatMap((c) => c.names),
    ...places.map((p) => p.cityKey),
  ]);
  return {
    countries,
    search,
    suggest,
    hasName: (text) => names.has(normalize(text)),
  };
}
