import { normalize } from "./locations.js";
import { dateAfter, daysBetween } from "./planner.js";

const words =
  "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty".split(
    " ",
  );
const numbers = new RegExp("\\b(" + words.join("|") + ")\\b", "gi");

// Index the directory once, then scan longest names first (New York, South Africa).
export function locationReader(directory) {
  const countries = new Map(),
    cities = new Map(),
    codes = new Map();
  for (const c of directory.countries) {
    for (const key of c.names) countries.set(key, c);
    for (const place of c.places) {
      const list = cities.get(place.cityKey) || [];
      list.push(place);
      cities.set(place.cityKey, list);
      if (place.type === "airport") codes.set(place.iata, place);
    }
  }
  for (const group of cities.values())
    group.sort((a, b) => Number(b.hub) - Number(a.hub));
  for (const [alias, code] of Object.entries({
    nyc: "JFK",
    delhi: "DEL",
    bombay: "BOM",
    bangalore: "BLR",
    la: "LAX",
    vegas: "LAS",
    sf: "SFO",
    frankfurt: "FRA",
    firenze: "FLR",
    roma: "FCO",
    venezia: "VCE",
  })) {
    if (codes.has(code)) cities.set(alias, [codes.get(code)]);
  }
  return (text) => {
    const tokens = [...text.matchAll(/[\p{L}’']+|&/gu)];
    const found = [];
    for (let i = 0; i < tokens.length; i++) {
      const start = tokens[i].index;
      const before = text.slice(0, start);
      const origin =
        /\b(?:from|leaving|departing|based in|live in|flying out of)\s*$/i.test(
          before,
        );
      for (let j = Math.min(i + 8, tokens.length); j > i; j--) {
        const last = tokens[j - 1];
        const raw = text.slice(start, last.index + last[0].length);
        if (
          /[,?!\d]/.test(raw) ||
          /^(to|in|for|we|we’re|i|a|my|go|is|are|of|on|our|and|can|or|from|do)\s/i.test(
            raw,
          )
        )
          continue;
        const key = normalize(raw);
        if (
          key === "nice" &&
          raw !== "Nice" &&
          (!/\b(?:to|in|visit)\s*$/i.test(before) ||
            /\bnice (?:places|hotels|rooms)/i.test(text))
        )
          continue;
        if (key.length < 3 && !["uk", "la", "sf"].includes(key) && raw !== "US")
          continue;
        const country = countries.get(
          raw === "US" || key === "usa" ? "unitedstates" : key,
        );
        const places = cities.get(key);
        // Only accept explicit codes, so "for" never means Fortaleza.
        const iata =
          /^[A-Z]{3}$/.test(raw) &&
          !/^(FOR|AND|THE|MAY|DAY|CAN|FAM|NEW|ONE|TWO|ARE|WAS|NOT|OUR|YOU|HOW|ALL|KID|USD|EUR|CAD|GBP|INR)$/.test(
            raw,
          )
            ? codes.get(raw)
            : null;
        if (!country && !places && !iata) continue;
        if (!/\b(?:instead of|not|skip|avoid|without|except)\s*$/i.test(before))
          found.push({ country, places: places || [iata], origin });
        i = j - 1;
        break;
      }
    }
    const result = {};
    const origin = found.find((f) => f.origin);
    const departure = origin && (origin.country?.places[0] || origin.places[0]);
    if (departure) result.origin = departure.iata;
    const destination = found.filter(
      (f) =>
        !f.origin &&
        !(
          departure &&
          f.country?.code === departure.code &&
          found.indexOf(f) === found.indexOf(origin) + 1
        ),
    );
    const named = destination.filter((f) => f.country).map((f) => f.country);
    // A country without named cities uses the full suggested route. For a
    // multi-country trip, use its main arrival city unless a city was specified.
    const stops = destination.map((f) =>
      f.country
        ? { country: f.country }
        : {
            place:
              f.places.find((p) => named.some((c) => c.code === p.code)) ||
              f.places[0],
          },
    );
    const explicit = new Set(
      stops.filter((s) => s.place).map((s) => s.place.code),
    );
    const requested = stops
      .filter((s) => s.place || !explicit.has(s.country.code))
      .map((s) => s.place || s.country.places[0]);
    if (requested.length) {
      const cities = [...new Set(requested.map((p) => p.id))];
      result.cities = explicit.size || cities.length > 1 ? cities : [];
      result.country = requested[0].code;
    }
    return result;
  };
}

const months =
  "january february march april may june july august september october november december".split(
    " ",
  );
const monthToken =
  "(" +
  months.map((m) => m.slice(0, 3) + "(?:" + m.slice(3) + ")?").join("|") +
  "|sept)";
const monthIndex = (m) =>
  months.findIndex((v) => v.startsWith(m.slice(0, 3).toLowerCase())) + 1;
const when = new RegExp(
  "\\b" +
    monthToken +
    "\\s+(\\d{1,2})\\b(?:,?\\s+(20\\d\\d))?(?:\\s*(?:to|through|until|[-–])\\s*(?:" +
    monthToken +
    "\\s+)?(\\d{1,2})\\b(?:,?\\s+(20\\d\\d))?)?",
  "i",
);
function dates(text, today) {
  const result = {};
  if (/\b(?:tomorrow|today)\b/i.test(text))
    result.start = dateAfter(today, /\btomorrow\b/i.test(text) ? 1 : 0);
  const iso = text.match(/\b20\d\d-\d\d-\d\d\b/g);
  // Normalize both “1–7 June” and “1 June to 7 June” to month-first dates.
  const m = text
    .replace(/\b(\d{1,2})(?:st|nd|rd|th)\b/gi, "$1")
    .replace(
      new RegExp(
        "\\b(\\d{1,2})\\s*[-–]\\s*(\\d{1,2})\\s+" + monthToken + "\\b",
        "ig",
      ),
      "$3 $1-$2",
    )
    .replace(
      new RegExp("\\b(\\d{1,2})\\s+" + monthToken + "\\b", "ig"),
      "$2 $1",
    )
    .match(when);
  let end;
  if (iso) [result.start, end] = iso;
  else if (m) {
    const [, month, day, year, secondMonth, last, secondYear] = m;
    const stamp = (y, mm, d) =>
      [y, String(mm).padStart(2, "0"), String(d).padStart(2, "0")].join("-");
    const first = monthIndex(month),
      next = secondMonth ? monthIndex(secondMonth) : first;
    let y = year
      ? +year
      : secondYear
        ? +secondYear - Number(next < first)
        : +today.slice(0, 4);
    if (!year && !secondYear && stamp(y, first, day) < today) y++;
    result.start = stamp(y, first, day);
    if (last) end = stamp(secondYear || y + Number(next < first), next, last);
  } else {
    const month = text.match(
      new RegExp(
        "\\b(?:in|next|this|during|for)\\s+" + monthToken + "\\b",
        "i",
      ),
    );
    if (month) {
      result.month = months[monthIndex(month[1]) - 1];
      result.start = null;
    }
  }
  for (const d of [result.start, end])
    if (
      d &&
      (!Number.isFinite(Date.parse(d)) || dateAfter(d, 0) !== d || d < today)
    )
      return {
        error:
          "Please give me a valid future date, like June 12 or YYYY-MM-DD.",
      };
  if (end) result.days = daysBetween(result.start, end) + 1;
  if (result.start) result.month = null;
  return result;
}

function money(text, { currency, rates }) {
  const symbol = {
    "€": "EUR",
    "£": "GBP",
    "₹": "INR",
    "¥": currency === "CNY" ? "CNY" : "JPY",
    $: ["USD", "CAD", "AUD", "NZD", "HKD", "SGD", "MXN"].includes(currency)
      ? currency
      : "USD",
  };
  const units = Object.keys(rates).join("|");
  const amount = "(\\d[\\d,]*(?:\\.\\d+)?)(k?)\\b";
  const match =
    text.match(
      new RegExp(
        "([$€£₹¥]|\\b(?:" +
          units +
          "))\\s*" +
          amount +
          "(?:\\s*(" +
          units +
          "))?",
        "i",
      ),
    ) ||
    text.match(
      new RegExp(
        "()\\b" +
          amount +
          "\\s*(" +
          units +
          "|dollars|euros|pounds|rupees|budget)\\b",
        "i",
      ),
    ) ||
    text.match(
      new RegExp(
        "()\\b(?:under|below|budget(?:\\s+(?:is|of))?|spend|up to|max)\\s*[:=]?\\s*" +
          amount +
          "(?!\\s*(days?|weeks?|nights?))",
        "i",
      ),
    );
  if (!match) return {};
  const code = (match[4] || match[1] || currency).toUpperCase();
  const unit =
    symbol[code] ||
    {
      DOLLARS: currency,
      EUROS: "EUR",
      POUNDS: "GBP",
      RUPEES: "INR",
      BUDGET: currency,
    }[code] ||
    code;
  const value = Number(match[2].replaceAll(",", "")) * (match[3] ? 1000 : 1);
  if (!rates[unit] || value < 1 || value > 999999999)
    return { error: "What is your total trip budget and currency?" };
  return {
    budget: value / rates[unit],
    budgetCurrency: unit,
    perPerson: /\b(per person|each|per traveler)\b/i.test(text),
  };
}

const interests = {
  food: /\b(food|eat|dishes|pizza|cooking|pasta|markets?|gelato|cafes?|restaurants?|cuisine|culinary)\b/i,
  outdoors:
    /\b(park[s]?|gardens?|nature|outdoors?|hikes?|hiking|wildlife|mountains?)\b/i,
  culture:
    /\b(museums?|art|culture|history|historic|ruins|architecture|temples?|castles?)\b/i,
  coast: /\b(beach(?:es)?|coast(?:al)?|swimming|snorkeling|sea)\b/i,
};
export function interpret(message, previous, readLocations, options) {
  const text = message
    .trim()
    .replaceAll("’", "'")
    .replace(/\b(a|an)\s+(week|day|night)\b/gi, "1 $2")
    .replace(/\b(a )?couple of (days|nights|weeks)\b/gi, "2 $2")
    .replace(
      /\b(twenty|thirty)(?:[- ](one|two|three|four|five|six|seven|eight|nine))?\b/gi,
      (_, ten, n) =>
        (ten.toLowerCase() === "twenty" ? 20 : 30) +
        (n ? words.indexOf(n.toLowerCase()) : 0),
    )
    .replace(numbers, (n) => words.indexOf(n.toLowerCase()));
  const update = {
    ...readLocations(message),
    ...money(text, options),
    ...dates(message, options.today),
  };
  if (update.error) return { error: update.error };
  const adjust = text.match(
    /\b(add|extend by|remove|cut|shorten by)\s+(\d+)\s+(?:more |extra )?(days?|weeks?|nights?)\b/i,
  );
  const duration = text.match(/\b(\d+)[\s-]*(day|night|week)s?\b/i);
  if (adjust && previous.days) {
    const delta = Number(adjust[2]) * (/week/i.test(adjust[3]) ? 7 : 1);
    update.days =
      previous.days + (/add|extend/i.test(adjust[1]) ? delta : -delta);
  } else if (duration) {
    const unit = duration[2].toLowerCase();
    update.days =
      Number(duration[1]) * (unit === "week" ? 7 : 1) +
      Number(unit === "night");
  } else if (/\bweekend\b/i.test(text)) update.days = 3;
  const grouped = text.match(
    /\b(?:family|party|group|team)[ -]+(?:of[ -]+)?(\d+)\b/i,
  );
  const adult = text.match(/\b(\d+)\s*(?:adults?|parents?)\b/i);
  const child = text.match(
    /\b(\d+)\s*(?:kids?|children|child|teens?|toddlers?|bab(?:y|ies))\b/i,
  );
  const party =
    text.match(
      /\b(\d+)\s*(?:people|persons?|pax|travel(?:l)?ers?|guests?|of us|friends)\b/i,
    ) ||
    text.match(
      /\b(?:we are|we're|there are|for|party of)\s+(?:actually\s+)?(\d{1,2})\b(?![,-]\d|\s*(?:[- ]?(?:days?|weeks?|nights?)|dollars|euros|usd|cad|eur|january|february|march|april|may|june|july|august|september|october|november|december)\b)/i,
    );
  if (
    grouped &&
    /^\s*(?:(?:or|to)\s+|[-–])\d+\b/i.test(
      text.slice(grouped.index + grouped[0].length),
    )
  )
    update.guests = null;
  else if (grouped) update.guests = +grouped[1];
  else if (adult) update.guests = Number(adult[1]) + Number(child?.[1] || 0);
  else if (party) update.guests = +party[1];
  else if (child && /\bmy (?:wife|husband|partner)\b/i.test(text))
    update.guests = 2 + Number(child[1]);
  else if (/\b(solo|by myself|alone|just me)\b/i.test(text)) update.guests = 1;
  else if (/\b(couple|honeymoon|my (wife|husband|partner) and i)\b/i.test(text))
    update.guests = 2;
  if (
    /\b(famil(?:y|ies)|kids?|children|child|toddlers?|teens?|bab(?:y|ies))\b/i.test(
      text,
    )
  )
    update.family = true;
  if (/\b(adults? only|no kids|solo|alone|without kids|couple)\b/i.test(text))
    update.family = false;
  const bare = text.match(
    /^(?:about |maybe |make it )?(\d+)(?: please)?[.!]?$/i,
  );
  if (bare && previous.awaiting) update[previous.awaiting] = +bare[1];
  if (update.days !== undefined && (update.days < 1 || update.days > 31))
    return { error: "How many days should I plan? I can cover 1 to 31 days." };
  if (update.guests != null && (update.guests < 1 || update.guests > 12))
    return {
      error: "How many people are traveling? I can plan for 1 to 12 travelers.",
    };
  if (
    /\b(slow(?:er)?|relax(?:ing|ed)?|easy|gentle|less walking|more breaks|slower pace|unhurried|wheelchair|mobility)\b/i.test(
      text,
    )
  )
    update.slow = true;
  if (/\b(fast(?:er)?|busy|packed|more activities|full days)\b/i.test(text))
    update.slow = false;
  if (
    /\b(cheap(?:er)?|budget-friendly|affordable|save money|low cost|less expensive|inexpensive)\b/i.test(
      text,
    )
  )
    update.value = true;
  if (/\b(luxury|splurge)\b/i.test(text)) update.value = false;
  for (const [tag, pattern] of Object.entries(interests)) {
    const m = text.match(pattern);
    if (!m) continue;
    const skip =
      /\b(no|avoid|skip|without|fewer|less|(?:not|don't) (?:like|want))\s+(?:any\s+)?$/i.test(
        text.slice(0, m.index),
      );
    update[tag] = skip ? -1 : 1;
  }
  return { update };
}
