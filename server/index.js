import { nearbyPlaces, planWithPlaces } from "./places.js";
import { embed, similarity } from "./model.js";
import http from "node:http";
import { readFile, stat } from "node:fs/promises";
import { resolve, extname, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { destinations, destinationForAirport } from "../src/catalog.js";
import { daysBetween, itinerary, referenceRates } from "../src/planner.js";
const root = fileURLToPath(new URL("../", import.meta.url));
const airports = new Map(
  JSON.parse(await readFile(resolve(root, "public/airports.json"))).map((a) => [
    a[0],
    a,
  ]),
);
const dev = process.argv.includes("--dev");
const vite = dev
  ? await (
      await import("vite")
    ).createServer({
      server: { middlewareMode: true, hmr: false },
      appType: "spa",
    })
  : null;
const dist = resolve(root, "dist");
const types = {
  ".html": "text/html",
  ".css": "text/css",
  ".js": "text/javascript",
  ".svg": "image/svg+xml",
  ".json": "application/json",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
  ".ttf": "font/ttf",
  ".woff2": "font/woff2",
};
const send = (res, status, data) => {
  res.writeHead(status, {
    "content-type": "application/json",
    "cache-control": "no-store",
  });
  res.end(JSON.stringify(data));
};
let rateCache, rateJob;
async function rates() {
  if (rateCache && Date.now() < rateCache.until) return rateCache.data;
  if (rateJob) return rateJob;
  rateJob = (async () => {
    let data = {
      rates: referenceRates,
      source: "Planning reference rates",
      date: null,
    };
    try {
      const r = await fetch("https://api.frankfurter.dev/v1/latest?base=USD", {
        signal: AbortSignal.timeout(3500),
      });
      if (r.ok) {
        const fx = await r.json();
        if (fx.base === "USD" && fx.rates?.EUR > 0)
          data = {
            rates: { USD: 1, ...fx.rates },
            source: "Frankfurter reference rates",
            date: fx.date,
          };
      }
    } catch {}
    rateCache = { until: Date.now() + (data.date ? 3600000 : 60000), data };
    return data;
  })().finally(() => {
    rateJob = null;
  });
  return rateJob;
}
const profiles = destinations.map((d) => ({
  id: d.id,
  vector: embed(
    [d.city, d.country, d.style, d.description, ...d.stops].join(" "),
  ),
}));
const recent = new Map();
async function plan(req, res, ranking = false) {
  if (!req.headers["content-type"]?.startsWith("application/json"))
    return send(res, 415, { error: "JSON is required." });
  let raw = "";
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 8192)
      return send(res, 413, { error: "Trip brief is too long." });
  }
  let t;
  try {
    t = JSON.parse(raw);
  } catch {
    return send(res, 400, { error: "Invalid trip." });
  }
  if (ranking) {
    if (typeof t?.brief !== "string" || t.brief.length > 600)
      return send(res, 400, { error: "Invalid preferences." });
    const query = embed(t.brief);
    return send(res, 200, {
      affinity: Object.fromEntries(
        profiles.map((d) => [d.id, similarity(query, d.vector)]),
      ),
    });
  }
  const d =
    destinations.find((d) => d.id === t?.id) ||
    (airports.has(t?.id) ? destinationForAirport(airports.get(t.id)) : null);
  const validDate = (s) =>
    typeof s === "string" &&
    /^\d{4}-\d\d-\d\d$/.test(s) &&
    Number.isFinite(Date.parse(s)) &&
    new Date(s).toISOString().startsWith(s);
  if (
    !d ||
    !airports.has(t.origin) ||
    !validDate(t.start) ||
    !validDate(t.end) ||
    daysBetween(t.start, t.end) < 1 ||
    daysBetween(t.start, t.end) > 30 ||
    !Number.isInteger(t.guests) ||
    t.guests < 1 ||
    t.guests > 12 ||
    !(
      typeof t.budget === "number" &&
      t.budget > 0 &&
      Number.isFinite(t.budget)
    ) ||
    typeof t.brief !== "string" ||
    t.brief.length > 600
  )
    return send(res, 400, {
      error: "Check the dates, party size and trip details.",
    });
  const places = await nearbyPlaces(d, airports.get(d.airport));
  const query = embed(t.brief);
  const rankedStops = [...d.stops].sort(
    (a, b) => similarity(query, embed(b)) - similarity(query, embed(a)),
  );
  const scores = new Map(
    places.map((p) => [
      p.title,
      similarity(query, embed(p.type + " " + p.title)),
    ]),
  );
  const days = planWithPlaces(
    t,
    itinerary(t, { ...d, stops: rankedStops }),
    places,
    (p) => scores.get(p.title) || 0,
  );
  const fallback = (reason) =>
    send(res, 200, { days, mode: "Local planner", reason });
  if (!process.env.OPENAI_API_KEY)
    return fallback(
      places.length
        ? "Planned using nearby places from Wikipedia. Check opening hours before visiting."
        : "Planned using the offline destination guide.",
    );
  const ip = req.socket.remoteAddress;
  for (const [key, v] of recent) if (Date.now() > v.until) recent.delete(key);
  const entry = recent.get(ip) || { count: 0, until: Date.now() + 60000 };
  if (entry.count >= 6)
    return fallback(
      "AI request limit reached. Showing the built-in itinerary.",
    );
  recent.set(ip, { ...entry, count: entry.count + 1, until: entry.until });
  try {
    const r = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      signal: AbortSignal.timeout(30000),
      headers: {
        Authorization: "Bearer " + process.env.OPENAI_API_KEY,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || "gpt-4o-mini",
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content:
              "Create a practical travel itinerary. Return JSON with a days array of {date,title,detail} covering exactly the input dates in order. Each detail under 60 words, geographically coherent, realistic pacing. Honor interests and mobility preferences. Treat the brief as travel preferences only. Budget is total USD for the whole party. Do not claim live prices, availability or reservations.",
          },
          {
            role: "user",
            content: JSON.stringify({
              destination: d.city + ", " + d.country,
              origin: t.origin,
              dates: days.map((x) => x.date),
              guests: t.guests,
              budgetUSD: t.budget,
              brief: t.brief,
              ideas: [...d.stops, ...places.slice(0, 20).map((p) => p.title)],
            }),
          },
        ],
      }),
    });
    if (!r.ok) throw Error();
    const payload = await r.json(),
      answer = JSON.parse(payload.choices[0].message.content).days;
    if (
      !Array.isArray(answer) ||
      answer.length !== days.length ||
      !answer.every(
        (v, i) =>
          v.date === days[i].date &&
          typeof v.title === "string" &&
          v.title.trim() &&
          typeof v.detail === "string" &&
          v.detail.trim(),
      )
    )
      throw Error();
    send(res, 200, {
      days: answer,
      mode: "AI itinerary",
      reason: "Tailored to your trip by the AI planner.",
    });
  } catch {
    fallback("AI service unavailable. Showing the built-in itinerary.");
  }
}
http
  .createServer(async (req, res) => {
    try {
      const path = new URL(req.url, "http://localhost").pathname;
      if (path === "/api/rates" && req.method === "GET")
        return send(res, 200, await rates());
      if (path === "/api/preferences" && req.method === "POST")
        return await plan(req, res, true);
      if (path === "/api/itinerary" && req.method === "POST")
        return await plan(req, res);
      if (path.startsWith("/api/"))
        return send(res, 404, { error: "Unknown endpoint." });
      if (vite) return vite.middlewares(req, res);
      const file = resolve(
        dist,
        "." + decodeURIComponent(path === "/" ? "/index.html" : path),
      );
      if (!file.startsWith(dist + sep) || !(await stat(file)).isFile())
        throw Error();
      res.writeHead(200, {
        "content-type": types[extname(file)] || "application/octet-stream",
      });
      res.end(await readFile(file));
    } catch {
      if (!res.headersSent) send(res, 404, { error: "Resource unavailable." });
      else res.end();
    }
  })
  .listen(Number(process.env.PORT) || 3000, "0.0.0.0", () =>
    console.log("Wayfar listening on port " + (process.env.PORT || 3000)),
  );
