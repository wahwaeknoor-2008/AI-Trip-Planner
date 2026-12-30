import { DatabaseSync } from "node:sqlite";
import {
  randomUUID,
  randomBytes,
  scrypt,
  timingSafeEqual,
  createHash,
} from "node:crypto";
import { promisify } from "node:util";
import Stripe from "stripe";
import {
  available,
  check,
  property,
  reserve,
  validateStay,
  cancellable,
  isoDay,
} from "../src/stay-model.js";
import { resolveDestination } from "../src/catalog.js";

const digest = (s) => createHash("sha256").update(s).digest("hex");
const derive = promisify(scrypt);
const secret = () => randomBytes(32).toString("hex");
const record = (row) => JSON.parse(row.data);
function openDatabase(path) {
  const db = new DatabaseSync(path);
  db.exec(`PRAGMA journal_mode=WAL; PRAGMA busy_timeout=3000;
    CREATE TABLE IF NOT EXISTS users (name TEXT PRIMARY KEY, role TEXT, salt TEXT, hash BLOB);
    CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, user TEXT, expires INTEGER);
    CREATE TABLE IF NOT EXISTS hotels (id TEXT PRIMARY KEY, owner TEXT, city TEXT, data TEXT);
    CREATE TABLE IF NOT EXISTS bookings (id TEXT PRIMARY KEY, hotel TEXT, user TEXT, checkout TEXT, intent TEXT, data TEXT);
    CREATE INDEX IF NOT EXISTS hotel_index ON bookings(hotel);
    CREATE INDEX IF NOT EXISTS user_index ON bookings(user);
    CREATE TABLE IF NOT EXISTS reviews (booking TEXT PRIMARY KEY, hotel TEXT, stars INTEGER, comment TEXT);`);
  return db;
}
async function user(db, name, password, role = "customer") {
  check(
    typeof name === "string" && /^[a-z0-9_-]{3,32}$/.test(name),
    "Use 3–32 lowercase letters, digits, underscores or hyphens.",
  );
  check(
    typeof password === "string" &&
      password.length >= 12 &&
      password.length <= 128,
    "Use a password of 12–128 characters.",
  );
  const salt = secret();
  const hash = await derive(password, salt, 64);
  const result = db
    .prepare("INSERT OR IGNORE INTO users VALUES (?,?,?,?)")
    .run(name, role, salt, hash);
  check(result.changes === 1, "That account name is taken.");
}
export async function provision(path, name, password, role) {
  check(["partner", "admin"].includes(role), "Specify partner or admin.");
  const db = openDatabase(path);
  try {
    await user(db, name, password, role);
  } finally {
    db.close();
  }
}

export function reservationApi({
  path,
  url,
  apiKey,
  webhook,
  commissionBps,
  airports,
  processor,
}) {
  const origin = new URL(url).origin;
  const secure = origin.startsWith("https:");
  check(
    secure || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin),
    "Use HTTPS for public deployments.",
  );
  check(
    Number.isInteger(commissionBps) &&
      commissionBps >= 0 &&
      commissionBps <= 10000,
    "Set WAYFAR_COMMISSION_BPS to the contracted commission.",
  );
  const stripe = processor || new Stripe(apiKey);
  check(
    webhook && (secure || apiKey?.startsWith("sk_test_") || processor),
    "Configure a Stripe signing secret. Live keys require HTTPS.",
  );
  const db = openDatabase(path);
  const dbRows = (sql, ...params) =>
    db
      .prepare(sql)
      .all(...params)
      .map(record);
  const item = (id) => db.prepare("SELECT * FROM bookings WHERE id=?").get(id);
  const update = (b) =>
    db
      .prepare("UPDATE bookings SET data=? WHERE id=?")
      .run(JSON.stringify(b), b.id);
  const occupancy = (id) =>
    dbRows("SELECT data FROM bookings WHERE hotel=?", id);
  const validateId = (id) => {
    check(
      typeof id === "string" && !!resolveDestination(id, airports),
      "Choose a city from the directory.",
    );
  };
  function transaction(fn) {
    db.exec("BEGIN IMMEDIATE");
    try {
      const value = fn();
      db.exec("COMMIT");
      return value;
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
  }
  function settle(session) {
    return transaction(() => {
      const row = item(session.client_reference_id);
      if (!row || row.checkout !== session.id) return;
      const b = record(row);
      if (b.status !== "pending") return;
      if (session.status === "expired") b.status = "expired";
      else if (
        session.payment_status === "paid" &&
        session.amount_total === b.amount * 100 &&
        session.currency === "usd" &&
        typeof session.payment_intent === "string"
      ) {
        b.status = "confirmed";
        db.prepare("UPDATE bookings SET intent=? WHERE id=?").run(
          session.payment_intent,
          b.id,
        );
      }
      update(b);
    });
  }
  function settleRefund(refund) {
    transaction(() => {
      const row = db
        .prepare("SELECT * FROM bookings WHERE intent=?")
        .get(refund.payment_intent);
      if (!row) return;
      const b = record(row);
      if (
        refund.amount !== b.amount * 100 ||
        refund.currency !== "usd" ||
        b.refund === "refunded"
      )
        return;
      b.status = "cancelled";
      b.refund =
        refund.status === "succeeded"
          ? "refunded"
          : ["failed", "canceled"].includes(refund.status)
            ? "needs support"
            : "processing";
      update(b);
    });
  }
  const cookieName = secure ? "__Host-wayfar" : "wayfar";
  const throttles = new Map();
  async function action(op, p, token, req, res) {
    if (op === "signup" || op === "login") {
      const now = Date.now();
      for (const [key, v] of throttles)
        if (v.until < now) throttles.delete(key);
      const ip = req.socket.remoteAddress;
      const counter = throttles.get(ip) || { count: 0, until: now + 60000 };
      throttles.set(ip, counter);
      check(
        ++counter.count <= 20,
        "Too many sign-in attempts. Try again in a minute.",
      );
      check(
        typeof p.name === "string" &&
          typeof p.password === "string" &&
          p.password.length <= 128,
        "Check the account details.",
      );
      if (op === "signup") await user(db, p.name, p.password);
      const u = db.prepare("SELECT * FROM users WHERE name=?").get(p.name);
      const key = await derive(p.password, u?.salt || secret(), 64);
      check(
        u && timingSafeEqual(key, u.hash),
        "Check your account name and password.",
      );
      db.prepare("DELETE FROM sessions WHERE expires<=? OR token=?").run(
        now,
        digest(token),
      );
      token = secret();
      db.prepare("INSERT INTO sessions VALUES (?,?,?)").run(
        digest(token),
        u.name,
        now + 86400000,
      );
      res.setHeader(
        "Set-Cookie",
        cookieName +
          "=" +
          token +
          "; Path=/; HttpOnly; SameSite=Lax; Max-Age=86400" +
          (secure ? "; Secure" : ""),
      );
    }
    if (op === "logout") {
      db.prepare("DELETE FROM sessions WHERE token=?").run(digest(token));
      return {};
    }
    const u = db
      .prepare(
        "SELECT name,role FROM users JOIN sessions ON user=name WHERE token=? AND expires>?",
      )
      .get(digest(token), Date.now());
    if (["signup", "login", "me"].includes(op))
      return { user: u || null, test: apiKey?.startsWith("sk_test_") };
    if (op === "search") {
      validateStay(p);
      validateId(p.cityId);
      const hotels = dbRows(
        "SELECT data FROM hotels WHERE city=?",
        p.cityId,
      ).filter((h) => h.open);
      return {
        hotels: hotels.map((h) => ({
          ...available(h, p, occupancy(h.id)),
          reviews: db
            .prepare(
              "SELECT stars,comment FROM reviews WHERE hotel=? ORDER BY rowid DESC LIMIT 30",
            )
            .all(h.id),
        })),
      };
    }
    check(u, "Please sign in first.");
    if (op === "inventory") {
      check(u.role === "partner", "Partner account required.");
      validateId(p.cityId);
      const h = { ...property(p), id: p.id || randomUUID() };
      transaction(() => {
        if (p.id) {
          const old = db
            .prepare("SELECT * FROM hotels WHERE id=? AND owner=?")
            .get(h.id, u.name);
          check(
            old && old.city === h.cityId,
            "This listing is unavailable or belongs to a different city.",
          );
          db.prepare("UPDATE hotels SET data=? WHERE id=?").run(
            JSON.stringify(h),
            h.id,
          );
        } else
          db.prepare("INSERT INTO hotels VALUES (?,?,?,?)").run(
            h.id,
            u.name,
            h.cityId,
            JSON.stringify(h),
          );
      });
      return { id: h.id };
    }
    if (op === "dashboard") {
      if (u.role === "admin")
        return {
          bookings: dbRows("SELECT data FROM bookings"),
          hotels: dbRows("SELECT data FROM hotels"),
        };
      if (u.role === "partner")
        return {
          hotels: dbRows("SELECT data FROM hotels WHERE owner=?", u.name),
          bookings: dbRows(
            "SELECT b.data FROM bookings b JOIN hotels h ON b.hotel=h.id WHERE h.owner=?",
            u.name,
          ),
        };
      return {
        bookings: dbRows(
          "SELECT data FROM bookings WHERE user=? ORDER BY rowid DESC",
          u.name,
        ),
      };
    }
    check(u.role === "customer", "Traveler account required.");
    if (op === "reserve") {
      const b = transaction(() => {
        const row = db
          .prepare("SELECT data FROM hotels WHERE id=?")
          .get(p.hotel);
        check(row, "Listing unavailable.");
        check(
          typeof p.guest === "string" &&
            p.guest.trim().length >= 2 &&
            p.guest.length <= 90,
          "Enter the lead guest’s name.",
        );
        const b = reserve(
          record(row),
          p,
          occupancy(p.hotel),
          randomUUID(),
          commissionBps,
        );
        b.guest = p.guest.trim();
        db.prepare(
          "INSERT INTO bookings (id,hotel,user,data) VALUES (?,?,?,?)",
        ).run(b.id, b.hotel, u.name, JSON.stringify(b));
        return b;
      });
      try {
        const callback = origin + "/?reservation=" + b.id;
        const session = await stripe.checkout.sessions.create(
          {
            mode: "payment",
            payment_method_types: ["card"],
            client_reference_id: b.id,
            success_url: callback,
            cancel_url: callback + "&back=1",
            expires_at: Math.floor(Date.now() / 1000) + 1900,
            line_items: [
              {
                price_data: {
                  currency: "usd",
                  unit_amount: b.amount * 100,
                  product_data: {
                    name: b.name + " • " + b.roomName,
                    description:
                      b.start +
                      " – " +
                      b.end +
                      " · " +
                      b.units +
                      " room(s) · " +
                      b.guests +
                      " adult(s)",
                  },
                },
                quantity: 1,
              },
            ],
          },
          { idempotencyKey: b.id },
        );
        db.prepare("UPDATE bookings SET checkout=? WHERE id=?").run(
          session.id,
          b.id,
        );
        return { url: session.url };
      } catch (e) {
        update({ ...b, status: "failed" });
        throw e;
      }
    }
    const row = item(p.id);
    check(row && row.user === u.name, "Booking not found.");
    const b = record(row);
    if (op === "sync" && row.checkout && b.status === "pending") {
      let session = await stripe.checkout.sessions.retrieve(row.checkout);
      if (p.release && session.status === "open")
        session = await stripe.checkout.sessions.expire(row.checkout);
      settle(session);
      return {
        booking: record(item(b.id)),
        url: session.status === "open" ? session.url : null,
      };
    }
    if (op === "sync") return { booking: b };
    if (op === "cancel") {
      check(
        cancellable(b) && row.intent,
        "This stay is outside the cancellation window.",
      );
      const refund = await stripe.refunds.create(
        { payment_intent: row.intent },
        { idempotencyKey: "cancel-" + b.id },
      );
      settleRefund(refund);
      return { booking: record(item(b.id)) };
    }
    if (op === "review") {
      check(
        b.status === "confirmed" && b.end <= isoDay(),
        "Reviews open after check-out.",
      );
      check(
        Number.isInteger(p.stars) &&
          p.stars >= 1 &&
          p.stars <= 5 &&
          typeof p.comment === "string" &&
          p.comment.trim() &&
          p.comment.length <= 350,
        "Enter a rating and a short review.",
      );
      db.prepare("INSERT OR REPLACE INTO reviews VALUES (?,?,?,?)").run(
        b.id,
        b.hotel,
        p.stars,
        p.comment.trim(),
      );
      return {};
    }
    throw new RangeError("Unknown action.");
  }

  return async (req, res, send, op) => {
    try {
      check(
        req.method === "POST" &&
          req.headers["content-type"]?.startsWith("application/json"),
        "Expected a JSON request.",
      );
      const chunks = [];
      let length = 0;
      for await (const c of req) {
        length += c.length;
        check(
          length <= (op === "webhook" ? 262144 : 16384),
          "Request too large.",
        );
        chunks.push(c);
      }
      const body = Buffer.concat(chunks);
      if (op === "webhook") {
        let event;
        try {
          event = stripe.webhooks.constructEvent(
            body,
            req.headers["stripe-signature"],
            webhook,
          );
        } catch {
          return send(res, 400, { error: "Invalid webhook." });
        }
        if (
          ["checkout.session.completed", "checkout.session.expired"].includes(
            event.type,
          )
        )
          settle(event.data.object);
        if (
          ["refund.created", "refund.updated", "refund.failed"].includes(
            event.type,
          )
        )
          settleRefund(event.data.object);
        return send(res, 200, { received: true });
      }
      check(
        req.headers.origin === origin,
        "Open the configured booking site to continue.",
      );
      const token =
        req.headers.cookie
          ?.split("; ")
          .find((x) => x.startsWith(cookieName + "="))
          ?.split("=")[1] || "";
      const data = await action(
        op,
        JSON.parse(body.toString()),
        token,
        req,
        res,
      );
      send(res, 200, data);
    } catch (e) {
      const expected = e instanceof RangeError;
      send(res, expected ? 400 : 500, {
        error: expected
          ? e.message
          : "The request could not be completed. Check your bookings before retrying.",
      });
    }
  };
}
