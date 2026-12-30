import { resolveDestination } from "./catalog.js";
import { dateAfter, estimate } from "./planner.js";
import { similarity } from "./embeddings.js";
import { interpret, locationReader } from "./travel-request.js";
import { routes, guideIdeas } from "./chat-guides.js";

const topics = {
  food: "markets, tasting local dishes, cooking classes, street food, cuisine",
  culture: "ancient buildings, history, art galleries, museums and monuments",
  outdoors: "green spaces, gardens, parks, trails, wildlife and nature walks",
  coast: "ocean, seaside, swimming, beaches, waves and sand",
};
const help = [
  [
    /\b(cancel|refund|change my booking)/i,
    "For Booking.com or Expedia, use the confirmation from that provider. For a Wayfar reservation, open My bookings, select the stay and check its cancellation policy. A demo booking never charges you.",
  ],
  [
    /\b(my bookings|booking history|where.*reservation|confirmation number)\b/i,
    "Open My bookings for Wayfar reservations. Bookings completed with an outside provider are managed on that provider’s site. I can’t access your account or confirmation details here.",
  ],
  [
    /\b(currency|currencies|exchange rate)\b/i,
    "Choose the currency code in the top bar. Estimates will be converted using the available reference rates. The provider sets the final checkout currency.",
  ],
  [
    /\b(save(?! money)|download|export|calendar)\b/i,
    "Use Download plan below an itinerary to keep a copy. If you tell me your start date, you can add the trip to your calendar too.",
  ],
  [
    /\b(hotel|hotels|accommodation|lodging|rooms?|where (?:can|should) (?:i|we) stay)\b/i,
    "Choose Stays to compare hotels, then Check rates to search Booking.com or Expedia for your dates. The booking demo uses fictional properties and takes no payment.",
  ],
  [
    /\b(cars?|car rental)\b/i,
    "Open Cars, choose your pickup location and dates, then compare rental providers. Check the driver age rules, insurance and return location before paying.",
  ],
  [
    /\b(cruises?|sailings?)\b/i,
    "Open Cruises to compare providers. Choose the departure port, dates and cabin on the cruise site, then confirm what’s included in the fare.",
  ],
  [
    /\b(flights?|airfare|fly)\b/i,
    "Choose Flights in the navigation, pick a destination, then compare Skyscanner, KAYAK and Expedia. Check passenger ages, baggage and final fares with the provider.",
  ],
];
const examples = [
  "Family of 5 in Italy for 7 days",
  "Japan for a week",
  "How do I book a hotel?",
];
const next = ["Make it slower", "Show costs", "More outdoor activities"];
const question = (text, chips = []) => ({ text, chips });

function semanticMatch(encode, text, entries) {
  if (!encode) return;
  const q = encode(text);
  const [best, second] = entries
    .map(([id, desc]) => ({ id, score: similarity(q, encode(desc)) }))
    .sort((a, b) => b.score - a.score);
  if (best.score > 0.47 && best.score - second.score > 0.09) return best.id;
}

function itineraryCities(s, country) {
  if (s.cities.length) return s.cities;
  const choices = routes[s.country] || [country.places[0].id];
  const max =
    s.slow || s.value
      ? Math.ceil(s.days / 5)
      : s.days >= 11
        ? 4
        : s.days >= 7
          ? 3
          : s.days >= 4
            ? 2
            : 1;
  return choices.slice(0, max);
}
function splitRoute(list, s) {
  const legs = [];
  let offset = 0;
  for (const [i, d] of list.entries()) {
    const count =
      Math.floor(s.days / list.length) + Number(i < s.days % list.length);
    const nights = count - Number(i === list.length - 1);
    legs.push({
      d,
      offset,
      count,
      nights,
      start: s.start ? dateAfter(s.start, offset) : null,
    });
    offset += count;
  }
  return legs;
}
function labels(title) {
  return Object.entries({
    culture: /museum|gallery|palace|temple|castle|cathedral|art|monument/i,
    outdoors: /garden|park|mountain|trail|promenade/i,
    food: /food|market|bazaar/i,
    coast: /beach|ocean|coast/i,
  })
    .filter(([, re]) => re.test(title))
    .map(([key]) => key)
    .join(" ");
}
const backup = [
  [
    "outdoors free",
    "A neighborhood walk",
    "Ask your host for a short scenic loop and choose a café halfway along for a break.",
  ],
  [
    "food family",
    "Market morning",
    "Visit a local market before lunch. Pick a regional ingredient and try it in a dish nearby.",
  ],
  [
    "culture",
    "Local history",
    "Choose a local heritage site and check its opening hours before setting out.",
  ],
  [
    "family free",
    "Explore at your pace",
    "Let each traveler choose a stop within one neighborhood. Save the afternoon for a favorite spot.",
  ],
  [
    "food",
    "Cook like a local",
    "Look for a small cooking class or ask a neighborhood bakery about a local specialty.",
  ],
  [
    "outdoors family",
    "A picnic and a park",
    "Pack lunch and check a local map for a park with shade and seating.",
  ],
];
async function activities(d, count, s, encode, lookup, airports) {
  const entries = guideIdeas(d);
  if (d.style !== "Custom trip") {
    for (const title of d.stops) entries.push({ title, tags: labels(title) });
  }
  if (entries.length < count) {
    const nearby = await lookup(d, airports.get(d.airport)).catch(() => []);
    for (const p of nearby)
      entries.push({
        title: p.title,
        tags: p.type + " " + labels(p.title),
        url: p.url,
      });
  }
  const excludes = Object.keys(topics).filter((k) => s[k] < 0);
  const wanted = Object.keys(topics).filter((k) => s[k] > 0);
  const prompt = [
    s.family ? "family activities for children" : "",
    s.value ? "free sights" : "",
    ...wanted.map((k) => topics[k]),
    s.interest,
  ]
    .filter(Boolean)
    .join(" ");
  const vector = prompt && encode?.(prompt);
  const used = new Set();
  const pool = entries
    .filter((a) => {
      if (
        used.has(a.title) ||
        excludes.some((k) => a.tags.includes(k) || labels(a.title).includes(k))
      )
        return false;
      used.add(a.title);
      return true;
    })
    .map((a, i) => {
      const semantic = vector
        ? similarity(vector, encode([a.tags, a.title, a.detail].join(" ")))
        : 0;
      const bonus =
        (s.family && a.tags.includes("family") ? 0.9 : 0) +
        (s.value && a.tags.includes("free") ? 2 : 0);
      return {
        ...a,
        score:
          semantic * 2 +
          bonus +
          Number(wanted.some((k) => a.tags.includes(k))) * 3 +
          (i === 0 ? 1.45 : 0) -
          i * 0.09,
      };
    });
  const options = backup.filter(
    ([tag]) => !excludes.some((k) => tag.includes(k)),
  );
  return Array.from({ length: count }, (_, i) => {
    pool.sort((a, b) => b.score - a.score);
    const item = pool.shift();
    if (item) {
      for (const other of pool)
        if (other.tags.split(" ")[0] === item.tags.split(" ")[0])
          other.score -= 0.55;
      return item;
    }
    const [, title, detail] = options[i % options.length];
    return { title: title + " in " + d.city, detail };
  });
}

async function buildPlan(legs, s, encode, lookup, airports) {
  const groups = await Promise.all(
    legs.map((l) => activities(l.d, l.count, s, encode, lookup, airports)),
  );
  const days = legs.flatMap(({ d, offset }, i) =>
    groups[i].map(({ title, detail, url }, j) => {
      const index = offset + j;
      const transfer =
        i > 0 && !j
          ? "Travel from " + legs[i - 1].d.city + " to " + d.city + ". "
          : "";
      const plan =
        detail ||
        "Explore " +
          title +
          " in " +
          d.city +
          ". " +
          (s.family
            ? "Take a snack break nearby and let the family choose a second stop."
            : "Pair the visit with a neighborhood lunch.");
      const extra =
        index === s.days - 1 && s.days > 1
          ? " Leave a buffer for departure."
          : s.slow
            ? " Keep the afternoon free."
            : "";
      return {
        title,
        detail: transfer + plan + extra,
        city: d.city,
        date: s.start ? dateAfter(s.start, index) : null,
        url,
      };
    }),
  );
  return { days, legs };
}
export function pricePlan(plan, s, { rates, currency, today }, airports) {
  const unit = s.budgetCurrency || currency;
  const money = (n) =>
    new Intl.NumberFormat("en", {
      style: "currency",
      currency: unit,
      maximumFractionDigits: 0,
    }).format(n * rates[unit]);
  const guests = s.guests || 2;
  const rooms = Math.ceil(guests / 2);
  const start = s.start || today;
  const stay = plan.legs.reduce((n, l) => n + l.d.room * l.nights * rooms, 0);
  const daily = plan.legs.reduce((n, l) => n + l.d.daily * l.count * guests, 0);
  const airfare = (d) =>
    estimate(
      { origin: s.origin, start, end: dateAfter(start, s.days - 1), guests },
      d,
      airports,
    ).flights;
  const flights = s.origin
    ? (airfare(plan.legs[0].d) + airfare(plan.legs.at(-1).d)) / 2
    : 0;
  const total = stay + daily + flights;
  const delta = s.budget * (s.perPerson ? guests : 1) - total;
  const projection = s.budget
    ? " That’s about " +
      money(Math.abs(delta)) +
      (delta < 0 ? " over" : " below") +
      " your " +
      money(total + delta) +
      " group budget."
    : "";
  return (
    "About " +
    money(total) +
    " for " +
    guests +
    " traveler" +
    (guests === 1 ? "" : "s") +
    " at adult rates. " +
    money(stay) +
    " for lodging (" +
    rooms +
    " room" +
    (rooms === 1 ? "" : "s") +
    "), " +
    money(daily) +
    " for meals, local travel and activities" +
    (s.origin
      ? ", and " +
        money(flights) +
        " for estimated flights from " +
        s.origin +
        "."
      : ". Flights excluded. Tell me your departure city to include airfare.") +
    projection +
    (plan.legs.length > 1 ? " Allow extra for travel between cities." : "") +
    " Prices are estimates."
  );
}

export function createConversation({
  directory,
  airports,
  getEncoder,
  lookup,
}) {
  let readLocations;
  async function reply(message, previous = {}, options) {
    readLocations ??= locationReader(directory);
    const text = message.trim();
    const answer = (response, state = previous) => ({ ...response, state });
    if (/^(?:reset|new trip|start over|clear chat)[.!]?$/i.test(text))
      return answer(
        question("Let’s start fresh. Where would you like to go?", examples),
        {},
      );
    if (/^(hi|hey|hello|help|what can you do|good morning)[ !?.]*$/i.test(text))
      return answer(
        question(
          "I can build a day-by-day trip, estimate costs or explain bookings. Tell me where you’d like to go, how long you have and who’s coming.",
          examples,
        ),
      );
    if (/^(?:thanks|thank you|great|ok|perfect)[ !.]*$/i.test(text))
      return answer(
        question(
          "You’re welcome. You can change the plan here or start a new trip.",
          previous.days ? next : examples,
        ),
      );
    const { update, error } = interpret(text, previous, readLocations, options);
    if (error) return answer(question(error));
    const s = { ...previous, ...update, awaiting: null };
    if (
      update.cities?.length &&
      previous.country &&
      previous.days &&
      /\b(?:add|also visit|include|too)\b/i.test(text)
    ) {
      const prior = directory.countries.find(
        (c) => c.code === previous.country,
      );
      s.cities = [
        ...new Set([...itineraryCities(previous, prior), ...update.cities]),
      ];
      s.country = prior.code;
    }
    const country = directory.countries.find((c) => c.code === s.country);
    const change = Object.keys(update).length > 0;
    const cost =
      /\b(costs?|how much|expense[s]?|estimate|breakdown|price[s]?)\b/i.test(
        text,
      );
    const day = text.match(/\bday\s+(\d+)\b/i);
    const directHelp = help.find(([pattern]) => pattern.test(text));
    if (
      directHelp &&
      !cost &&
      (!change ||
        directHelp === help[0] ||
        (!s.days && !/\b(plan|trip|itinerary|itenary|itinary)\b/i.test(text)))
    ) {
      return answer(
        question(directHelp[1], previous.country ? [] : ["Plan a trip"]),
      );
    }
    if (
      /\b(weather|forecast|visa|passport|travel advisory|entry requirements)\b/i.test(
        text,
      )
    )
      return answer(
        question(
          "I can help with an itinerary and costs. For current weather or entry rules, check a local forecast or your destination’s official government travel site.",
          examples,
        ),
      );
    let encode;
    const planning =
      /\b(plan|itiner\w*|trip|travel|vacation|holiday|recommend|suggest|destination[s]?|where|visit|go|it[eiy]n\w*)\b/i.test(
        text,
      );
    if (!change && !cost && !day && !planning) {
      encode = await getEncoder().catch(() => null);
      const topic = semanticMatch(encode, text, Object.entries(topics));
      if (topic) {
        s[topic] = 1;
        s.interest = text;
      } else
        return answer(
          question(
            "I didn’t catch that. I can help with destinations, budgets, travel days and booking questions. Try a city or country, or ask me to change the pace.",
            country ? next : examples,
          ),
        );
    }
    if (!country) {
      const group = s.guests ? " for " + s.guests + " travelers" : "";
      return answer(
        question(
          "Where would you like to go" + group + "? A country or a city works.",
          ["Italy", "Japan", "Portugal"],
        ),
        s,
      );
    }
    const destination = s.cities.length
      ? resolveDestination(s.cities[0], airports).city
      : country.name;
    if (!s.days) {
      s.awaiting = "days";
      return answer(
        question(
          "How many days would you like in " +
            destination +
            (s.guests ? " for your group of " + s.guests : "") +
            "? Include arrival and departure days.",
          ["5 days", "7 days", "10 days"],
        ),
        s,
      );
    }
    if (!s.guests && (s.family || s.guests === null)) {
      s.awaiting = "guests";
      return answer(
        question("How many people are traveling, including children?", [
          "4 people",
          "5 people",
          "6 people",
        ]),
        s,
      );
    }
    const ids = itineraryCities(s, country);
    if (ids.length > Math.min(5, Math.max(1, s.days - 1)))
      return answer(
        question(
          "That’s a lot of stops for this trip. Pick up to " +
            Math.min(5, Math.max(1, s.days - 1)) +
            " cities or add more days.",
        ),
        s,
      );
    const list = ids.map((id) => resolveDestination(id, airports));
    const legs = splitRoute(list, s);
    if (cost && !change && previous.days && previous.country)
      return answer(
        question(pricePlan({ legs }, s, options, airports), [
          "Make it cheaper",
          "Make it slower",
        ]),
        s,
      );
    if (encode === undefined) encode = await getEncoder().catch(() => null);
    const plan = await buildPlan(legs, s, encode, lookup, airports);
    if (day && !update.days) {
      const requested = plan.days[+day[1] - 1];
      return answer(
        question(
          requested
            ? "Day " +
                day[1] +
                " in " +
                requested.city +
                " · " +
                requested.title +
                ". " +
                requested.detail
            : "The current trip is " +
                s.days +
                " days long. Tell me the new length if you’d like to extend it.",
          next,
        ),
        s,
      );
    }
    const costs = pricePlan(plan, s, options, airports);
    const route = list.map((d) => d.city).join(" → ");
    const intro = s.slow
      ? "I’ve left time for breaks and kept the pace gentle."
      : s.value
        ? "I’ve prioritized low-cost ideas and fewer transfers."
        : s.family
          ? "I’d keep one main outing each day so the family has time for breaks."
          : "Here’s a day-by-day starting point.";
    const changes =
      legs.length > 1 ? " Check the transfer times before booking." : "";
    const month = s.month
      ? " in " + s.month[0].toUpperCase() + s.month.slice(1)
      : "";
    const countries = [...new Set(list.map((d) => d.country))].join(" & ");
    const headline =
      countries +
      " · " +
      s.days +
      " day" +
      (s.days === 1 ? "" : "s") +
      month +
      " · " +
      (s.family
        ? "Family of " + s.guests
        : s.guests
          ? s.guests + " traveler" + (s.guests === 1 ? "" : "s")
          : "2 travelers assumed");
    return answer(
      {
        text: intro + changes,
        plan: {
          ...plan,
          route,
          headline,
          costs,
          showCosts: cost || !!s.budget,
        },
        chips: next,
      },
      s,
    );
  }
  return reply;
}
