// Resolve the city before searching nearby. Airports can be far from the city a traveler wants to visit.
const cache = new Map();
const types = {
  food: /market|food hall|food court|bazaar|culinary/i,
  outdoors:
    /garden|public park|urban park|national park|nature reserve|trail|beach|waterfall|greenway|promenade/i,
  culture:
    /museum|gallery|theatre|theater|palace|castle|monastery|cathedral|temple|archaeological site|public square|historic district/i,
};
const obsolete =
  /former |demolished|destroyed|defunct|closed permanently|was a |battle of|massacre|proposed|planned |under construction/i;
const radians = Math.PI / 180;
export function kmBetween(a, b) {
  const h =
    Math.sin(((b.lat - a.lat) * radians) / 2) ** 2 +
    Math.cos(a.lat * radians) *
      Math.cos(b.lat * radians) *
      Math.sin(((b.lon - a.lon) * radians) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(Math.min(1, h)));
}
async function query(args, signal) {
  const url = new URL("https://en.wikipedia.org/w/api.php");
  url.search = new URLSearchParams({
    origin: "*",
    action: "query",
    format: "json",
    formatversion: "2",
    ...args,
  });
  const res = await fetch(url, {
    signal,
    headers:
      typeof window === "undefined"
        ? {
            "User-Agent":
              "WayfarTripPlanner/1.0 (https://github.com/wahwaeknoor-2008/AI-Trip-Planner)",
          }
        : undefined,
  });
  if (!res.ok) throw Error("Place directory unavailable");
  return (await res.json()).query?.pages || [];
}
export async function nearbyPlaces(destination, airport) {
  const key = destination.id;
  const hit = cache.get(key);
  if (hit && Date.now() < hit.until) return hit.places;
  try {
    const signal = AbortSignal.timeout(5500);
    const city = destination.city
      .replace(/\s*\([^)]*\)\s*/g, "")
      .split(",")[0]
      .trim();
    const pages = await query(
      {
        titles: city + "|" + city + ", " + destination.country,
        prop: "coordinates",
        redirects: "1",
      },
      signal,
    );
    const point = pages
      .map((p) => p.coordinates?.[0])
      .find(
        (p) => p && kmBetween(p, { lat: airport[3], lon: airport[4] }) < 180,
      );
    if (!point) return [];
    const sites = await query(
      {
        generator: "geosearch",
        ggscoord: point.lat + "|" + point.lon,
        ggsradius: "9000",
        ggslimit: "100",
        prop: "description|coordinates",
        colimit: "max",
      },
      signal,
    );
    const places = sites.flatMap((p) => {
      const text = p.title + " " + (p.description || "");
      const type = Object.keys(types).find((k) => types[k].test(text));
      const pt = p.coordinates?.[0];
      return type && pt && !obsolete.test(text)
        ? [
            {
              title: p.title,
              type,
              lat: pt.lat,
              lon: pt.lon,
              url: "https://en.wikipedia.org/?curid=" + p.pageid,
            },
          ]
        : [];
    });
    if (cache.size >= 150) cache.delete(cache.keys().next().value);
    cache.set(key, { places, until: Date.now() + 86400000 });
    return places;
  } catch {
    return [];
  }
}
const preferences = {
  food: /food|eat|market|caf[eé]|cuisine|cook|restaurant|culinary/i,
  outdoors: /hik(e|ing)|walk|outdoor|natur|garden|park|beach|coast|green/i,
  culture:
    /histori|history|heritage|museum|art|galler|cultur|architect|temple/i,
};
export function planWithPlaces(trip, base, places, affinity = () => 0) {
  const brief = trip.brief + " " + (trip.style || "");
  const preferred = Object.keys(preferences).filter((k) =>
    preferences[k].test(brief),
  );
  const slow = /relax|easy|gentle|slow|rest|mobility|wheelchair/i.test(brief);
  const avoid = new Set(
    Object.keys(preferences).filter((k) =>
      new RegExp(
        "(?:avoid|skip|no|without)\\s+(?:any\\s+)?(?:" +
          preferences[k].source +
          ")",
        "i",
      ).test(brief),
    ),
  );
  const pool = places.filter((p) => !avoid.has(p.type));
  const selected = base.map((d) => ({ ...d }));
  let lastType = "";
  for (let i = 1; i < selected.length - 1 && pool.length; i++) {
    const relevance = (p) =>
      (preferred.includes(p.type) ? 3 : 0) +
      (p.type !== lastType ? 1 : 0) +
      affinity(p) * 3;
    pool.sort((a, b) => relevance(b) - relevance(a));
    const first = pool.shift();
    lastType = first.type;
    // Keep the second stop close to the first and leave space for meal breaks.
    pool.sort((a, b) => kmBetween(first, a) - kmBetween(first, b));
    const second =
      !slow && pool[0] && kmBetween(first, pool[0]) < 2.5 ? pool.shift() : null;
    selected[i] = {
      date: base[i].date,
      title: first.title,
      detail: second
        ? "Start at " +
          first.title +
          ", then explore " +
          second.title +
          " after lunch. The two stops are about " +
          kmBetween(first, second).toFixed(1) +
          " km apart in a straight line."
        : "Give " +
          first.title +
          " an unhurried morning. Keep the afternoon flexible for a meal and time in the neighbourhood.",
      places: [first, ...(second ? [second] : [])].map(({ title, url }) => ({
        title,
        url,
      })),
    };
  }
  return selected;
}
