import { referenceRatesForDisplay } from "./rates.js";

const pages = import.meta.env.MODE === "pages";

async function api(endpoint, body, timeout) {
  const response = await fetch("/api/" + endpoint, {
    method: body ? "POST" : "GET",
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body && JSON.stringify(body),
    signal: AbortSignal.timeout(timeout),
  });
  if (!response.ok) throw Error("Unable to load " + endpoint);
  return response.json();
}

export async function getRates() {
  return pages ? referenceRatesForDisplay() : api("rates", undefined, 5000);
}
export async function getAffinity(brief) {
  if (pages) {
    const { getAgent } = await import("./pages-agent.js");
    return (await getAgent()).scorePreferences(brief);
  }
  return (await api("preferences", { brief }, 4000)).affinity;
}
export async function getItinerary(trip, destination, airport) {
  if (pages) {
    const { getAgent } = await import("./pages-agent.js");
    return (await getAgent()).generate(trip, destination, airport);
  }
  return api("itinerary", { ...trip, id: destination.id }, 40000);
}
