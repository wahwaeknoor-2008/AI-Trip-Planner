import { destinations } from "./catalog.js";
import { itinerary } from "./planner.js";
import { similarity } from "./embeddings.js";
import { nearbyPlaces, planWithPlaces } from "../server/places.js";
export function createAgent(embed) {
  const profiles = destinations.map((d) => ({
    id: d.id,
    vector: embed(
      [d.city, d.country, d.style, d.description, ...d.stops].join(" "),
    ),
  }));

  function scorePreferences(brief) {
    const query = embed(brief);
    return Object.fromEntries(
      profiles.map((d) => [d.id, similarity(query, d.vector)]),
    );
  }
  async function generate(t, d, airport) {
    const places = await nearbyPlaces(d, airport);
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
    return {
      days,
      places,
      mode: "Local planner",
      reason: places.length
        ? "Planned using nearby places from Wikipedia. Check opening hours before visiting."
        : "Planned using the offline destination guide.",
    };
  }
  return { scorePreferences, generate };
}
