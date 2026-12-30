# AI-Trip-Planner · Wayfar

Wayfar combines hotel search, a worldwide AI trip planner and direct hotel reservations. The planner covers 240 countries and territories, 4,009 airports and 18 destination guides. Stays includes a GeoNames directory for 1,134 destinations, interactive maps and links to check availability with providers.

[Booking modes, partner inventory and Stripe setup](BOOKINGS.md) covers the public walkthrough and the optional Node checkout. GitHub Pages runs the directory and a clearly labeled local booking demo. Real direct orders require the Node deployment, contracted hotel inventory and payment configuration.

## GitHub Pages

[Open the public planner](https://wahwaeknoor-2008.github.io/AI-Trip-Planner/).

GitHub Pages publishes the built site from `main` → `/docs`. For a release, run `npm ci` and `npm run build:pages`, then commit the updated source and generated `docs/` together on `main`. GitHub deploys the commit using the repository’s existing Pages settings.

The Pages build downloads its bundled semantic model on demand for chat, preferences and itineraries. It runs the model in the browser and queries Frankfurter and Wikipedia directly. OpenAI-assisted generation is available for the separate trip planner in the Node deployment described below.

## Ask Wayfar AI

Type **We’re a family of five going to Italy for seven days** in the homepage message bar and press Enter. You can give details over several messages. Try **More outdoor activities**, **Make it slower**, **Show costs**, or **We’re flying from Toronto on June 10**. Select **New trip** to clear the conversation. Closing the chat keeps it available until the page reloads.

The assistant handles English trip requests for 1–12 travelers and 1–31 days. It uses the destination directory, English language patterns and the local semantic model to choose daily stops. It can also answer common Wayfar booking questions. It has no access to reservations or live fares. Chat messages stay in the page’s memory. When a guide has too few stops, nearby place searches send city names and coordinates to Wikipedia. Generic activities fill gaps if local information is unavailable.

Each plan can be downloaded as text. A start date enables a calendar download. **Find stays for this trip** opens hotel search with the selected stop’s dates and party size. Estimates use adult rates for all travelers and exclude travel between cities. They include estimated flights only when you provide a departure location. Verify room occupancy, child pricing and availability with the provider.

## Run the Node server

Use Node.js 24.5 or later and npm.

```sh
npm ci
npm run build
npm start
```

Open http://localhost:3000. Use `npm run dev` for the Vite development server and `npm test` for the planner tests. Set `PORT` to use another port. Production needs the Node server and its repository assets alongside the client build.

## Plan a trip

1. Open **AI trip planner**. Search for a destination or leave the field blank for worldwide suggestions. Select a country to compare all its arrivals, or pick a city or airport to open an itinerary. Try **Italy or Greece**, **5 nights in Japan for 2** or **beaches in Europe under $2,000**. The search recognizes these English patterns, selected travel styles and explicit numeric constraints.
2. Set the departure airport and choose a currency. Dates, total budget and number of adults share one editor. **Find trips** ranks affordable options first. **Advanced filters** narrows results by region, style, budget and maximum one-way airport distance. Style tags cover the guides and selected popular cities. Choose **All trips** to include untagged places. Interests help rank guides and personalize itineraries. Sort results by best match, lowest total or shortest distance. Cross-border arrivals require a separate onward transfer.
3. Open a destination to see an itinerary and itemized budget. Generate itinerary uses the trip brief to select nearby sights, group close stops and adjust the pace. Place links provide context for the stops. Download an all-day calendar or save a trip on this device.
4. The booking desk lets you search the same countries and opens provider searches for flights, hotels, cars, cruises and activities. Travelers complete checkout with the provider. Cruise providers require selection of a sailing region, port and dates on their site. Provider currency, inventory, fees and availability can differ from estimates.

## Planning engine

The server runs a quantized copy of [potion-base-2M](https://huggingface.co/minishlab/potion-base-2M) locally. It embeds a traveler's brief, compares it to destination and attraction descriptions, then combines relevance with budget, style and geographic proximity. The model uses English text. Nearby places are looked up through the English Wikipedia API and cached for a day. Network failures fall back to the destination guide. Lookups send destination names and coordinates, while the default model processes preferences locally on the server.

An optional OpenAI integration generates named daily activities from the brief, budget, dates and place suggestions. To enable it, copy `.env.example` to `.env`, set your server-side `OPENAI_API_KEY`, and optionally set `OPENAI_MODEL`. The model must support Chat Completions JSON output. The server validates the returned days and falls back to the local planner on errors. Keep credentials out of the browser and Git.

The budget engine estimates round-trip airfare from airport distance. Accommodation uses nightly room costs and up to two adults per room. Daily expenses cover meals, local transport and activity allowances. Custom destinations use a global baseline. Frankfurter supplies dated exchange rates, with explicitly labeled planning reference rates available offline. Cars and cruises are extra. Planner estimates are separate from hotel quotes. The application does not issue airline tickets.

## Sources

- [GeoNames](https://download.geonames.org/export/dump/) supplies hotel names and coordinates under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Regenerate the sampled directory with `python scripts/hotels.py <dump-folder>` using `cities15000.zip` and the desired two-letter country dumps. Local directories can overlap near neighboring cities. Coverage depends on the source.
- [Leaflet](public/leaflet-license.txt) displays [OpenStreetMap](https://www.openstreetmap.org/copyright) tiles. Review the [tile usage policy](https://operations.osmfoundation.org/policies/tiles/) and arrange a suitable map provider for production traffic.

- [OurAirports open data](https://ourairports.com/data/) supplies the bundled directory of scheduled-service airports with IATA codes.
- The bundled model derives from [minishlab/potion-base-2M at 389b9f6](https://huggingface.co/minishlab/potion-base-2M/tree/389b9f64be5aa4ae7a6bc6fe95ef20ce485ae5da), under the MIT license. The 29,528 × 64 embedding table is quantized per token to signed int8 with float32 scales. The original tokenizer vocabulary is preserved. See server/model/LICENSE.
- [Frankfurter](https://frankfurter.dev/) supplies indicative exchange rates. Live place information comes from [Wikipedia](https://en.wikipedia.org/).
- Photography and illustration credits are in [public/credits.html](public/credits.html). DM Sans and DM Serif Text are distributed with their SIL Open Font Licenses in public/fonts. Interface icons use Lucide.
