import { daysBetween, dateAfter } from "./planner.js";

export const amenities = [
  "Wi-Fi",
  "Breakfast",
  "Pool",
  "Parking",
  "Air conditioning",
  "Gym",
  "Pet friendly",
  "Accessible rooms",
];
export const isoDay = () => new Date().toISOString().slice(0, 10);
export function check(ok, message) {
  if (!ok) throw new RangeError(message);
}
function whole(value, a, b) {
  return Number.isInteger(value) && value >= a && value <= b;
}
function validDate(d) {
  return (
    typeof d === "string" &&
    /^\d{4}-\d\d-\d\d$/.test(d) &&
    Number.isFinite(Date.parse(d)) &&
    dateAfter(d, 0) === d
  );
}

export function validateStay({ start, end, guests, units }, today = isoDay()) {
  check(
    validDate(start) &&
      validDate(end) &&
      start >= today &&
      whole(daysBetween(start, end), 1, 30),
    "Choose 1–30 nights starting today or later.",
  );
  check(
    whole(guests, 1, 12) && whole(units, 1, guests),
    "Choose 1–12 adults and at least one adult per room.",
  );
}
export function property(input) {
  const {
    name,
    area,
    lat,
    lng,
    rooms,
    stars,
    photo,
    flexible,
    features,
    cityId,
    open,
  } = input;
  for (const text of [name, area])
    check(
      typeof text === "string" && text.trim().length >= 2 && text.length <= 100,
      "Enter the property name and street address.",
    );
  check(
    Number.isFinite(lat) &&
      Math.abs(lat) <= 90 &&
      Number.isFinite(lng) &&
      Math.abs(lng) <= 180,
    "Check the map coordinates.",
  );
  check(
    whole(stars, 1, 5) &&
      Array.isArray(features) &&
      features.every((x) => amenities.includes(x)),
    "Check stars and amenities.",
  );
  check(
    typeof photo === "string" &&
      photo.length < 1024 &&
      /^https:\/\/[^\s]+$/.test(photo),
    "Provide an HTTPS photo link.",
  );
  check(Array.isArray(rooms) && rooms.length === 2, "Enter both room types.");
  return {
    cityId,
    name: name.trim(),
    area: area.trim(),
    lat,
    lng,
    stars,
    features,
    photo,
    open: open === true,
    flexible: flexible === true,
    rooms: rooms.map(({ name, rate, stock, capacity }) => {
      check(
        typeof name === "string" &&
          name.trim() &&
          name.length <= 45 &&
          whole(rate, 1, 50000) &&
          whole(stock, 0, 999) &&
          whole(capacity, 1, 12),
        "Check your room names, prices, occupancy and quantities.",
      );
      return { name: name.trim(), rate, stock, capacity };
    }),
  };
}

// Stock is consumed per night. A guest departing on a given day frees that room
// for a new arrival the same day. Payment holds release only on verified expiry.
export function available(hotel, stay, bookings) {
  const reservations = bookings.filter(
    (b) =>
      b.hotel === hotel.id &&
      ["confirmed", "pending"].includes(b.status) &&
      b.start < stay.end &&
      b.end > stay.start,
  );
  return {
    ...hotel,
    rooms: hotel.rooms.map((room, index) => {
      let left = room.stock;
      for (let day = stay.start; day < stay.end; day = dateAfter(day, 1)) {
        const used = reservations.reduce(
          (n, b) =>
            n +
            (b.room === index && b.start <= day && day < b.end ? b.units : 0),
          0,
        );
        left = Math.min(left, room.stock - used);
      }
      return { ...room, left: Math.max(0, left) };
    }),
  };
}
export function fits(room, stay) {
  return room.left >= stay.units && room.capacity * stay.units >= stay.guests;
}
export function total(room, stay) {
  return room.rate * daysBetween(stay.start, stay.end) * stay.units;
}
export function reserve(
  hotel,
  request,
  bookings,
  id,
  commissionBps,
  today = isoDay(),
) {
  const { start, end, guests, units, room } = request;
  validateStay(request, today);
  check(hotel?.open && whole(room, 0, 1), "This room is no longer offered.");
  const selected = available(hotel, request, bookings).rooms[room];
  check(
    fits(selected, request),
    "Availability changed. Search again to see the remaining rooms.",
  );
  check(
    request.flexible === hotel.flexible && request.roomName === selected.name,
    "The room or policy changed. Review the latest offer.",
  );
  const amount = total(selected, request);
  check(
    amount === request.amount,
    "The rate changed. Please review the latest total.",
  );
  check(whole(commissionBps, 0, 10000), "Commission must be configured.");
  return {
    id,
    hotel: hotel.id,
    name: hotel.name,
    cityId: hotel.cityId,
    area: hotel.area,
    room,
    roomName: selected.name,
    rate: selected.rate,
    start,
    end,
    guests,
    units,
    amount,
    commissionCents: Math.round((amount * commissionBps) / 100),
    flexible: hotel.flexible,
    status: "pending",
  };
}
export function cancellable(b, today = isoDay()) {
  return b.status === "confirmed" && b.flexible && today < b.start;
}
export function metrics(bookings) {
  const confirmed = bookings.filter((b) => b.status === "confirmed");
  return {
    count: confirmed.length,
    gross: confirmed.reduce((n, b) => n + b.amount, 0),
    commission: confirmed.reduce((n, b) => n + b.commissionCents, 0) / 100,
  };
}
