# AI-Trip-Planner · Wayfar

Wayfar is a responsive trip planner for travelers who want to start with a departure airport and a total budget. It searches 240 countries and territories and 4,009 airports, and recommends trips from 18 destination guides.

## GitHub Pages

[Open the public planner](https://wahwaeknoor-2008.github.io/AI-Trip-Planner/).

GitHub Pages publishes the built site from `main` → `/docs`. For a release, run `npm ci` and `npm run build:pages`, then commit the updated source and generated `docs/` together on `main`. GitHub deploys the commit using the repository’s existing Pages settings.

The Pages build downloads its bundled semantic model when a traveler first uses preferences or generates an itinerary. It runs the model in the browser and queries Frankfurter and Wikipedia directly. OpenAI-assisted generation is available in the Node deployment described below.

## Run the Node server

Use Node.js 24.5 or later and npm.

```sh
npm ci
npm run build
npm start
```

Open http://localhost:3000. Use `npm run dev` for the Vite development server and `npm test` for the planner tests. Set `PORT` to use another port. Production needs the Node server and its repository assets alongside the client build.

## Plan a trip

1. Pick a departure airport, dates, total party budget and number of adults. Choose a display currency from the header.
2. Add interests or pacing under Preferences. Find my trip ranks affordable destinations first and shows the smallest shortfall if none fit. To pick your own destination, search by country, city or airport on the homepage. Select a country to browse all its arrival options. Where a trip uses an airport across a border, the planner shows the airport and spells out the extra transfer.
3. Open a destination to see an itinerary and itemized budget. Generate itinerary uses the trip brief to select nearby sights, group close stops and adjust the pace. Place links provide context for the stops. Download an all-day calendar or save a trip on this device.
4. The booking desk lets you search the same countries and opens provider searches for flights, hotels, cars, cruises and activities. Travelers complete checkout with the provider. Cruise providers require selection of a sailing region, port and dates on their site. Provider currency, inventory, fees and availability can differ from estimates.

## Planning engine

The server runs a quantized copy of [potion-base-2M](https://huggingface.co/minishlab/potion-base-2M) locally. It embeds a traveler's brief, compares it to destination and attraction descriptions, then combines relevance with budget, style and geographic proximity. The model uses English text. Nearby places are looked up through the English Wikipedia API and cached for a day. Network failures fall back to the destination guide. Lookups send destination names and coordinates, while the default model processes preferences locally on the server.

An optional OpenAI integration generates named daily activities from the brief, budget, dates and place suggestions. To enable it, copy `.env.example` to `.env`, set your server-side `OPENAI_API_KEY`, and optionally set `OPENAI_MODEL`. The model must support Chat Completions JSON output. The server validates the returned days and falls back to the local planner on errors. Keep credentials out of the browser and Git.

The budget engine estimates round-trip airfare from airport distance. Accommodation uses nightly room costs and up to two adults per room. Daily expenses cover meals, local transport and activity allowances. Custom destinations use a global baseline. Frankfurter supplies dated exchange rates, with explicitly labeled planning reference rates available offline. Cars and cruises are extra. The application does not issue tickets, process payments or claim live fare inventory.

## Sources

- [OurAirports open data](https://ourairports.com/data/) supplies the bundled directory of scheduled-service airports with IATA codes.
- The bundled model derives from [minishlab/potion-base-2M at 389b9f6](https://huggingface.co/minishlab/potion-base-2M/tree/389b9f64be5aa4ae7a6bc6fe95ef20ce485ae5da), under the MIT license. The 29,528 × 64 embedding table is quantized per token to signed int8 with float32 scales. The original tokenizer vocabulary is preserved. See server/model/LICENSE.
- [Frankfurter](https://frankfurter.dev/) supplies indicative exchange rates. Live place information comes from [Wikipedia](https://en.wikipedia.org/).
- Photography and illustration credits are in [public/credits.html](public/credits.html). DM Sans and DM Serif Text are distributed with their SIL Open Font Licenses in public/fonts. Interface icons use Lucide.
