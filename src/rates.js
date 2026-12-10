import { referenceRates } from "./planner.js";
export async function referenceRatesForDisplay() {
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
  return data;
}
