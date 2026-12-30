const dayMs = 86400000;
export function daysBetween(start, end) {
  return Math.round((Date.parse(end) - Date.parse(start)) / dayMs);
}
export function dateAfter(start, offset) {
  return new Date(Date.parse(start) + offset * dayMs)
    .toISOString()
    .slice(0, 10);
}
export const referenceRates = {
  USD: 1,
  EUR: 0.92,
  GBP: 0.78,
  CAD: 1.36,
  AUD: 1.52,
  JPY: 150,
  INR: 83,
  BRL: 5,
  CHF: 0.89,
  CNY: 7.2,
  CZK: 23,
  DKK: 6.9,
  HKD: 7.8,
  HUF: 360,
  IDR: 15800,
  ILS: 3.7,
  KRW: 1350,
  MXN: 18,
  MYR: 4.7,
  NOK: 10.6,
  NZD: 1.65,
  PHP: 57,
  PLN: 4,
  SEK: 10.5,
  SGD: 1.35,
  THB: 36,
  TRY: 32,
  ZAR: 18.5,
};
export function estimate(trip, d, airports) {
  const from = airports.get(trip.origin),
    to = airports.get(d.airport);
  const rad = Math.PI / 180;
  const h =
    Math.sin(((to[3] - from[3]) * rad) / 2) ** 2 +
    Math.cos(from[3] * rad) *
      Math.cos(to[3] * rad) *
      Math.sin(((to[4] - from[4]) * rad) / 2) ** 2;
  const km = 12742 * Math.asin(Math.sqrt(Math.min(1, h)));
  const nights = daysBetween(trip.start, trip.end),
    guests = trip.guests;
  const flights = from[0] === to[0] ? 0 : Math.round(128 + km * 0.069) * guests;
  const stay = d.room * nights * Math.ceil(guests / 2);
  const daily = d.daily * (nights + 1) * guests;
  return {
    km: Math.round(km),
    flights,
    stay,
    daily,
    total: flights + stay + daily,
    nights,
  };
}
const intents = {
  Coastal: /beach|sea\b|coast|waterfront|ocean|swim|harbou?r|surf/i,
  Culture: /museum|architect|historic|history|temple|art\b|culture|heritage/i,
  Outdoors: /natur|hik(e|ing)|trail|forest|mountain|outdoor|wildlife/i,
  "City breaks": /city|cities|nightlife|urban|shopping|food|market/i,
};
export function recommend(
  trip,
  catalog,
  airports,
  affinity = {},
  { sort = "best", priority = () => 0 } = {},
) {
  const words = (trip.brief || "").toLowerCase().match(/[\p{L}]{4,}/gu) || [];
  return catalog
    .filter((d) => d.airport !== trip.origin)
    .map((d) => {
      const cost = estimate(trip, d, airports);
      const copy = [d.city, d.country, d.description, ...d.stops]
        .join(" ")
        .toLowerCase();
      const matches = words.filter((w) => copy.includes(w)).length;
      const preference =
        (affinity[d.id] || 0) * 6 +
        (intents[d.style]?.test(trip.brief) ? 2 : 0) +
        matches +
        (trip.style === d.style ? 4 : 0);
      return { d, cost, preference };
    })
    .sort((a, b) => {
      const price = a.cost.total - b.cost.total;
      const distance = a.cost.km - b.cost.km;
      if (sort === "distance") return distance || price;
      if (
        sort === "price" ||
        a.cost.total > trip.budget ||
        b.cost.total > trip.budget
      )
        return price || distance;
      return (
        b.preference - a.preference || priority(b.d) - priority(a.d) || price
      );
    });
}
export function itinerary(trip, d) {
  const n = daysBetween(trip.start, trip.end) + 1;
  const words = (trip.brief || "")
    .toLowerCase()
    .split(/\W+/)
    .filter((w) => w.length > 2);
  const score = (s) => words.filter((w) => s.toLowerCase().includes(w)).length;
  const stops = [...d.stops].sort((a, b) => score(b) - score(a));
  const easy = /slow|relax|easy|gentle|rest/i.test(trip.brief);
  return Array.from({ length: n }, (_, i) => {
    const date = dateAfter(trip.start, i);
    if (i === n - 1)
      return {
        date,
        title: "One last morning",
        detail:
          "Leave time for breakfast, check-out and the transfer to " +
          d.airport +
          ". Confirm the departure time with your airline.",
      };
    if (i === 0)
      return {
        date,
        title: "Arrive and settle in",
        detail:
          "Travel from " +
          d.airport +
          " to your stay in " +
          d.city +
          ". If arrival time allows, start with " +
          stops[0] +
          ".",
      };
    const title = stops[i] || "An open day in " + d.city;
    const detail =
      i >= stops.length
        ? "Keep the day flexible for a return visit or a locally recommended excursion."
        : easy
          ? "Set aside the morning for " +
            title +
            ". Keep the afternoon open for lunch and a rest near your stay."
          : "Spend the morning exploring " +
            title +
            ". Follow with a neighbourhood lunch and an evening walk near your stay.";
    return { date, title, detail };
  });
}
// Only a provider-issued, public affiliate ID belongs in a client bundle.
const affiliate = import.meta.env?.VITE_BOOKING_AID;
export const bookingAid = /^\d+$/.test(affiliate) ? affiliate : "";
export function bookingLinks(kind, trip, d, currency) {
  const { origin, start, end, guests } = trip,
    dest = d.airport,
    city = d.city + ", " + d.country;
  const url = (base, params) => base + "?" + new URLSearchParams(params);
  const us = (date) => {
    const [year, month, day] = date.split("-");
    return month + "/" + day + "/" + year;
  };
  const roomGuests = Array.from({ length: Math.ceil(guests / 2) }, (_, i) =>
    Math.min(2, guests - i * 2),
  ).join(",");
  const short = (date) => date.slice(2).replaceAll("-", "");
  const route =
    origin + "-" + dest + "/" + start + "/" + end + "/" + guests + "adults";
  switch (kind) {
    case "Flights":
      return [
        [
          "Skyscanner",
          url(
            "https://www.skyscanner.com/transport/flights/" +
              origin.toLowerCase() +
              "/" +
              dest.toLowerCase() +
              "/" +
              short(start) +
              "/" +
              short(end) +
              "/",
            { adultsv2: guests, currency },
          ),
        ],
        ["KAYAK", "https://www.kayak.com/flights/" + route],
        [
          "Expedia",
          url("https://www.expedia.com/Flights-Search", {
            trip: "roundtrip",
            leg1: "from:" + origin + ",to:" + dest + ",departure:" + us(start),
            leg2: "from:" + dest + ",to:" + origin + ",departure:" + us(end),
            passengers: "adults:" + guests,
            mode: "search",
          }),
        ],
      ];
    case "Hotels":
      return [
        [
          "Booking.com",
          url("https://www.booking.com/searchresults.html", {
            ...(bookingAid ? { aid: bookingAid } : {}),
            ss: city,
            checkin: start,
            checkout: end,
            group_adults: guests,
            no_rooms: Math.ceil(guests / 2),
            selected_currency: currency,
          }),
        ],
        [
          "Expedia",
          url("https://www.expedia.com/Hotel-Search", {
            destination: city,
            startDate: start,
            endDate: end,
            adults: roomGuests,
          }),
        ],
      ];
    case "Cars":
      return [
        [
          "KAYAK",
          "https://www.kayak.com/cars/" + dest + "/" + start + "/" + end,
        ],
        [
          "Expedia",
          url("https://www.expedia.com/carsearch", {
            locn: dest,
            loc2: dest,
            date1: us(start),
            date2: us(end),
            time1: "1000AM",
            time2: "1000AM",
          }),
        ],
      ];
    case "Cruises":
      return [
        ["Expedia Cruises", "https://www.expedia.com/Cruises"],
        ["Cruise Critic", "https://www.cruisecritic.com/find-a-cruise"],
      ];
    case "Activities":
      return [
        [
          "GetYourGuide",
          url("https://www.getyourguide.com/s/", {
            q: city,
            date_from: start,
            date_to: end,
          }),
        ],
        [
          "Tripadvisor",
          url("https://www.tripadvisor.com/Search", {
            q: city + " things to do",
          }),
        ],
      ];
    default:
      return [];
  }
}
