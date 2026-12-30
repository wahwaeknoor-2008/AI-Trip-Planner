import test from "node:test";
import assert from "node:assert/strict";
import {
  available,
  reserve,
  cancellable,
  metrics,
  validateStay,
  property,
  isoDay,
} from "../src/stay-model.js";
import { dateAfter } from "../src/planner.js";

export const listing = {
  id: "h",
  cityId: "porto",
  name: "Sample Hotel",
  area: "Porto",
  lat: 41,
  lng: -8,
  stars: 4,
  features: ["Pool"],
  flexible: true,
  open: true,
  photo: "https://example.org/room.jpg",
  rooms: [
    { name: "Studio", capacity: 2, stock: 2, rate: 100 },
    { name: "Suite", capacity: 4, stock: 1, rate: 200 },
  ],
};
const stay = {
  start: dateAfter(isoDay(), 30),
  end: dateAfter(isoDay(), 32),
  guests: 2,
  units: 1,
  room: 0,
  roomName: "Studio",
  flexible: true,
  amount: 200,
};

test("nightly occupancy distinguishes overlaps, checkout days, holds and room types", () => {
  const a = reserve(listing, stay, [], "id", 1250);
  const b = {
    ...a,
    start: a.end,
    end: dateAfter(a.end, 2),
    status: "confirmed",
  };
  const nights = { ...stay, end: b.end };
  const bookings = [
    a,
    b,
    { ...a, status: "cancelled" },
    { ...a, status: "expired" },
  ];
  assert.deepEqual(
    available(listing, nights, bookings).rooms.map((r) => r.left),
    [1, 1],
  );
  assert.equal(available(listing, b, [a]).rooms[0].left, 2);
  assert.throws(
    () => reserve(listing, stay, [a, a], "next", 1200),
    /Availability/,
  );
  assert.equal(cancellable(a), false);
  assert.equal(cancellable(b), true);
  assert.equal(cancellable({ ...b, flexible: false }), false);
  assert.equal(cancellable(b, b.start), false);
  assert.deepEqual(metrics(bookings), { count: 1, gross: 200, commission: 25 });
});

test("the server enforces capacity, quote, dates, inventory and property fields", () => {
  for (const changes of [
    { guests: 3 },
    { room: 2 },
    { flexible: false },
    { roomName: "Suite" },
    { amount: 99 },
    { units: 0 },
    { guests: 0 },
    { start: "bad" },
    { start: stay.end },
    { end: dateAfter(stay.start, 31) },
  ]) {
    assert.throws(() =>
      reserve(listing, { ...stay, ...changes }, [], "id", 1200),
    );
  }
  assert.throws(() => validateStay({ ...stay, start: "2025-02-29" }));
  assert.throws(() =>
    reserve({ ...listing, open: false }, stay, [], "id", 1200),
  );
  assert.throws(() => property({ ...listing, photo: "invalid" }));
  assert.throws(() => property({ ...listing, lat: 91 }));
  assert.equal(property(listing).rooms.length, 2);
  assert.equal(
    reserve(
      listing,
      { ...stay, guests: 4, units: 2, amount: 400 },
      [],
      "id",
      1250,
    ).commissionCents,
    5000,
  );
});
