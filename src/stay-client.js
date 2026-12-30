import {
  available,
  reserve,
  cancellable,
  validateStay,
  property,
} from "./stay-model.js";

const key = "wayfar-booking-demo-v1";
export async function request(op, data = {}) {
  if (import.meta.env.MODE === "pages") return { demo: true };
  const response = await fetch("/api/stays/" + op, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
    signal: AbortSignal.timeout(20000),
  });
  const result = await response.json();
  if (!response.ok) throw Error(result.error || "Booking request failed.");
  return result;
}
function demoData() {
  return JSON.parse(localStorage.getItem(key)) || { bookings: [], hotels: {} };
}
function samples(d, centre) {
  const specs = [
    [
      "Casa Lume",
      5,
      135,
      4.9,
      "A quiet terrace and a bright breakfast room.",
      [0, 1, 2, 4],
      true,
      0.004,
      -0.006,
    ],
    [
      "The Olive House",
      8,
      89,
      4.6,
      "Friendly hosts and an easy walk into town.",
      [0, 1, 3, 5],
      true,
      -0.011,
      0.009,
    ],
    [
      "Hotel Maris",
      7,
      185,
      4.8,
      "Loved the pool and the extra space in the suite.",
      [0, 2, 3, 4, 5, 7],
      false,
      0.016,
      0.024,
    ],
    [
      "Juniper Studios",
      11,
      69,
      4.2,
      "A handy kitchenette for longer trips.",
      [0, 3, 6],
      false,
      -0.021,
      -0.02,
    ],
    [
      "Palma Grand",
      6,
      154,
      4.7,
      "Comfortable beds and a lovely morning swim.",
      [0, 1, 2, 5, 7],
      true,
      0.02,
      -0.033,
    ],
    [
      "The Lantern",
      4,
      105,
      4.5,
      "A warm welcome and a good selection at breakfast.",
      [0, 1, 4, 6],
      true,
      -0.006,
      -0.018,
    ],
  ];
  return specs.map(
    ([name, photo, rate, score, quote, features, flexible, x, y], i) => ({
      id: d.id + "-demo-" + i,
      cityId: d.id,
      name,
      area: d.city + " · sample address",
      photo: "stays/" + photo + ".webp",
      lat: centre[0] + x,
      lng: centre[1] + y,
      score,
      quote,
      open: true,
      flexible,
      stars: rate >= 150 ? 5 : rate >= 90 ? 4 : 3,
      features: features.map(
        (j) =>
          [
            "Wi-Fi",
            "Breakfast",
            "Pool",
            "Parking",
            "Air conditioning",
            "Gym",
            "Pet friendly",
            "Accessible rooms",
          ][j],
      ),
      rooms: [
        { name: "Classic double", rate, stock: 5, capacity: 2 },
        { name: "Family suite", rate: rate + 75, stock: 3, capacity: 4 },
      ],
    }),
  );
}

// The public walkthrough never submits guest information, takes payment or
// shares state between devices. The Node checkout uses the authenticated API.
export function simulate(op, p, city, centre) {
  const db = demoData();
  const examples = samples(city, centre);
  const hotels = examples.map((h) => db.hotels[h.id] || h);
  let result = {};
  switch (op) {
    case "dashboard":
      return { hotels, bookings: db.bookings };
    case "search":
      validateStay(p);
      return {
        hotels: hotels
          .filter((h) => h.open)
          .map((h) => available(h, p, db.bookings)),
      };
    case "inventory": {
      const old = hotels.find((h) => h.id === p.id);
      const validated = property({ ...p, photo: "https://example.org/sample" });
      db.hotels[p.id] = { ...old, ...validated, photo: old.photo };
      break;
    }
    case "reserve": {
      const id = "DEMO-" + crypto.randomUUID().slice(0, 8).toUpperCase();
      const b = reserve(
        hotels.find((h) => h.id === p.hotel),
        p,
        db.bookings,
        id,
        1200,
      );
      b.status = "confirmed";
      db.bookings.unshift(b);
      result = { booking: b };
      break;
    }
    case "cancel": {
      const b = db.bookings.find((b) => b.id === p.id);
      if (!b || !cancellable(b))
        throw Error("This booking cannot be cancelled.");
      b.status = "cancelled";
      b.refund = "simulated";
      result = { booking: b };
      break;
    }
    default:
      throw Error("Action unavailable in the demo.");
  }
  localStorage.setItem(key, JSON.stringify(db));
  return result;
}
