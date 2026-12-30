import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { createServer } from "node:http";
import { once } from "node:events";
import Stripe from "stripe";
import { provision, reservationApi } from "../server/reservations.js";
import { dateAfter } from "../src/planner.js";
import { isoDay } from "../src/stay-model.js";

test("role boundaries, competing bookings, payment verification, webhook replay and refund", async (t) => {
  const folder = await mkdtemp("test/checkout-");
  t.after(() => rm(folder, { recursive: true, force: true }));
  const path = folder + "/stays.sqlite";
  const password = "sample for testing only";
  await provision(path, "hotel", password, "partner");
  await provision(path, "second", password, "partner");
  await provision(path, "owner", password, "admin");
  const sessions = new Map();
  const webhook = "test-signing-secret";
  const processor = {
    webhooks: Stripe.webhooks,
    checkout: {
      sessions: {
        async create(p) {
          const id = "cs_" + p.client_reference_id;
          const session = {
            id,
            url: "https://example.org/" + id,
            status: "open",
            client_reference_id: p.client_reference_id,
            currency: "usd",
            amount_total: p.line_items[0].price_data.unit_amount,
          };
          sessions.set(id, session);
          return session;
        },
        async retrieve(id) {
          return sessions.get(id);
        },
        async expire(id) {
          return { ...sessions.get(id), status: "expired" };
        },
      },
    },
    refunds: {
      async create({ payment_intent }) {
        return {
          status: "succeeded",
          payment_intent,
          amount: 30000,
          currency: "usd",
        };
      },
    },
  };
  const url = "http://localhost";
  const handle = reservationApi({
    path,
    processor,
    url,
    webhook,
    commissionBps: 1250,
    airports: new Map(),
  });
  const server = createServer((req, res) =>
    handle(
      req,
      res,
      (r, status, payload) => {
        r.writeHead(status, { "content-type": "application/json" });
        r.end(JSON.stringify(payload));
      },
      req.url.slice(1),
    ),
  );
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => server.close());
  const base = "http://127.0.0.1:" + server.address().port + "/";
  function client() {
    let cookie = "";
    return async (op, p = {}, expected = 200, extra = {}) => {
      const r = await fetch(base + op, {
        method: "POST",
        body: JSON.stringify(p),
        headers: {
          origin: url,
          cookie,
          "content-type": "application/json",
          ...extra,
        },
      });
      cookie = r.headers.get("set-cookie")?.split(";")[0] || cookie;
      const data = await r.json();
      assert.equal(r.status, expected, op + " " + (data.error || ""));
      return data;
    };
  }
  const partner = client(),
    other = client(),
    guest = client(),
    second = client(),
    admin = client(),
    anon = client();
  await anon("dashboard", {}, 400);
  await anon("login", { name: "owner", password }, 400, {
    origin: "https://example.org",
  });
  for (const [name, c] of [
    ["hotel", partner],
    ["second", other],
    ["owner", admin],
  ])
    await c("login", { name, password });
  for (const [name, c] of [
    ["guest", guest],
    ["second_guest", second],
  ]) {
    assert.equal(
      (await c("signup", { name, password, role: "admin" })).user.role,
      "customer",
    );
  }
  const h = {
    cityId: "porto",
    name: "Hotel test",
    area: "Porto",
    lat: 41,
    lng: -8,
    features: ["Pool"],
    stars: 4,
    open: true,
    flexible: true,
    photo: "https://example.org/hotel",
    rooms: [
      { name: "Suite", stock: 1, rate: 150, capacity: 2 },
      { name: "Double", stock: 0, rate: 99, capacity: 2 },
    ],
  };
  const { id } = await partner("inventory", h);
  await other("inventory", { ...h, id }, 400);
  await guest("inventory", h, 400);
  const p = {
    hotel: id,
    cityId: h.cityId,
    start: dateAfter(isoDay(), 5),
    end: dateAfter(isoDay(), 7),
    units: 1,
    guests: 2,
    room: 0,
    roomName: "Suite",
    flexible: true,
    amount: 300,
    guest: "Example Guest",
  };
  const left = async () => (await anon("search", p)).hotels[0].rooms[0].left;
  assert.equal(await left(), 1);
  await guest("reserve", { ...p, amount: 1 }, 400);
  const redirect = await guest("reserve", p);
  const s = sessions.get(redirect.url.split("/").pop());
  assert.equal(s.amount_total, 30000);
  assert.equal(await left(), 0);
  await second("reserve", p, 400);
  const key = { id: s.client_reference_id };
  await second("sync", key, 400);
  assert.equal((await guest("sync", key)).booking.status, "pending");
  await anon("webhook", {}, 400);
  async function paid(amount) {
    const event = {
      type: "checkout.session.completed",
      data: {
        object: {
          ...s,
          payment_intent: "pi_test",
          payment_status: "paid",
          amount_total: amount,
        },
      },
    };
    const sig = Stripe.webhooks.generateTestHeaderString({
      payload: JSON.stringify(event),
      secret: webhook,
    });
    await anon("webhook", event, 200, { "stripe-signature": sig });
  }
  await paid(100);
  assert.equal((await guest("dashboard")).bookings[0].status, "pending");
  await paid(30000);
  await paid(30000);
  assert.equal((await admin("dashboard")).bookings[0].commissionCents, 3750);
  assert.equal((await partner("dashboard")).bookings[0].status, "confirmed");
  assert.deepEqual((await other("dashboard")).bookings, []);
  await guest("review", { ...key, stars: 5, comment: "too early" }, 400);
  await second("cancel", key, 400);
  assert.equal((await guest("cancel", key)).booking.refund, "refunded");
  await paid(30000);
  assert.equal(await left(), 1);
  await guest("cancel", key, 400);
  await second("reserve", p);
  const pending = (await second("dashboard")).bookings[0];
  assert.equal(
    (await second("sync", { id: pending.id, release: true })).booking.status,
    "expired",
  );
  assert.equal(await left(), 1);
  await guest("logout");
  await guest("dashboard", {}, 400);
});
