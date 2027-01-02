# FarmMind

**Field intelligence, grounded in public data.**

FarmMind is a coordinate-based agricultural screening tool. A user selects a real place or enters latitude and longitude, chooses a crop, and requests a field scan. The server queries public earth-observation, weather, soil and solar datasets, normalizes units and labels each time basis, and returns a source-linked field bulletin.

FarmMind does not use demo measurements, seeded farm records, synthetic sensor readings or default scores. If a provider returns no usable data, the corresponding value stays unavailable.

## Stack

- Next.js App Router
- React 19 and TypeScript
- Tailwind CSS v4 with a small custom editorial design system
- Zod request validation
- Lucide icons
- Server-side public API requests
- Copernicus Sentinel-2 L2A scene discovery through the public Earth Search STAC API
- Browser geolocation, requested only after the user presses the location button
- Optional OpenAI image review
- Curated crop profiles with stage-aware field checks and a searchable crop library

## Data sources

| Signal | Provider | What FarmMind requests |
| --- | --- | --- |
| Vegetation | Copernicus Sentinel-2 L2A via Earth Search; NASA ORNL DAAC MODIS fallback | 10 m red/NIR point NDVI with 20 m Sen2Cor clear-land screening; if no valid Sentinel pixel is available, 250 m MOD13Q1 NDVI is used with pixel-reliability class 0 only |
| Weather | Open-Meteo Forecast API | Current temperature and wind, hourly precipitation/VPD/soil moisture, daily temperature, precipitation and FAO reference evapotranspiration (ET₀) |
| Soil | ISRIC SoilGrids v2 WCS | Topsoil pH, nitrogen, clay, sand and CEC at 0–5 cm, when raster cells are available |
| Relative root-zone moisture | FAO WaPOR v3 L1-RSM-D | Global 300 m dekadal relative soil-moisture fraction, sampled from the latest Cloud Optimized GeoTIFF with HTTP byte ranges |
| Agroclimate and solar | NASA POWER Daily API | Daily mean/min/max temperature, precipitation, relative humidity, 2 m wind and all-sky solar radiation; local solar dates over a 31-day window |
| Wholesale prices (Pakistan) | PakDataHub API, attributed to Punjab and Sindh agriculture department market information services | Daily mandi wholesale prices by crop and market; optional free API key; not farm-gate offers or guaranteed sale prices |

All external measurements are fetched by the server at scan time. Source status, source links and the latest available observation date are included in each report.

FarmMind uses the public Earth Search STAC catalogue for both its imagery gallery and its primary vegetation pipeline. For NDVI, it samples red (B04) and near-infrared (B08) Sentinel-2 L2A Cloud Optimized GeoTIFFs at the selected coordinate, applies each asset's published scale/offset, and screens the point using the 20 m Sen2Cor SCL band. Only clear vegetation or bare-soil classes are retained; cloud, shadow, water, snow and no-data are rejected. When a valid field polygon is supplied, FarmMind samples up to five points inside it and reports the median for each acquisition; without a polygon it samples the selected coordinate. The weather, soil and solar providers remain coordinate-based, and the user-drawn polygon is not independently verified. If Sentinel-2 has no valid pixel, FarmMind attempts the quality-screened MODIS fallback. The imagery gallery separately displays catalogue thumbnails and acquisition metadata; it does not create synthetic imagery or describe a satellite acquisition as live video. Earth Search is a best-effort public service and does not provide a production availability guarantee.

- [Earth Search STAC API](https://earth-search.aws.element84.com/v1/)
- [Earth Search service and asset notes](https://github.com/Element84/earth-search)
- [Copernicus Sentinel-2 Level-2A collection documentation](https://documentation.dataspace.copernicus.eu/Data/SentinelMissions/Sentinel2.html)
- [Sentinel-2 NDVI bands and SCL classes](https://docs.sentinel-hub.com/api/latest/data/sentinel-2-l2a/)

### Important source availability note

ISRIC has paused its beta SoilGrids REST service. FarmMind first requests the official Web Coverage Service (WCS) topsoil raster layers, verifies the returned geographic coverage and samples the selected coordinate, converting the published scaled values to conventional units. The REST endpoint is a fallback. If both fail, soil values remain unavailable. See the [WCS documentation](https://docs.isric.org/globaldata/soilgrids/wcs.html) and [conversion factors](https://docs.isric.org/globaldata/soilgrids/SoilGrids_faqs_01.html).

- [NASA ORNL MODIS subsetting service](https://modis.ornl.gov/)
- [Open-Meteo API documentation](https://open-meteo.com/en/docs)
- [ISRIC SoilGrids status and documentation](https://www.isric.org/explore/soilgrids)
- [NASA POWER API documentation](https://power.larc.nasa.gov/docs/services/api/)
- [FAO WaPOR data and coverage](https://www.fao.org/in-action/remote-sensing-for-water-productivity/wapor-data/en)
- [FAO WaPOR API catalogue](https://data.apps.fao.org/gismgr/api/v2/catalog/workspaces/WAPOR-3/mapsets/L1-RSM-D/rasters)

## Data integrity rules

1. A scan is tied to the submitted coordinates. A place search returns geocoded coordinates; it does not claim to identify a property boundary.
2. MODIS NDVI is a 16-day composite product, not a live satellite image.
3. Open-Meteo soil moisture and VPD are modelled values, not readings from an installed farm sensor.
4. SoilGrids values are gridded predictions, not a laboratory sample from the selected field.
5. Missing provider data remains null. The interface displays an em dash or an unavailable source state.
6. FAO WaPOR relative soil moisture is a normalized modelled fraction (0–1) between wilting point and field capacity. It is not volumetric soil water content or a field sensor reading.
7. FarmMind does not generate a composite crop-health, nutrient, drought, disease or yield score from these mixed-resolution datasets. The coverage percentage reports only how many source feeds returned usable data.
8. Pest presence is not detected by these APIs and is never represented as a measured pest score.
9. FarmMind does not generate a yield prediction from these inputs.

## Interpretation policy

FarmMind displays source measurements in their reported units and keeps provider metadata visible. It does not turn NDVI, modelled soil moisture, gridded soil chemistry or generic weather thresholds into a crop-health score. A falling NDVI trend is a prompt for field inspection, not proof of stress. Irrigation and nutrient decisions require crop stage, local soil conditions and field verification.

The data-coverage percentage counts source feeds marked available or partial. It measures data availability, not farm performance.


## Crop intelligence

FarmMind includes structured reference profiles for wheat, rice, cotton, maize, sugarcane, potato, tomato, citrus and mango. Each profile covers growth stages, broad climate and soil context, water and nutrition principles, scouting observations, common field concerns, harvest and post-harvest checks. The optional farmer field profile records variety or hybrid, reported soil texture, irrigation method, planting date and field area; these details are included in the requested scan response and can be kept in the browser's local field book. Each scanned field also has a private browser-local journal with stage-based checklists and timestamped farmer observations.

For annual crops, an entered sowing or transplanting date produces a broad days-after-planting stage estimate. Orchard crops use a farmer-confirmed annual stage because tree age alone cannot identify flowering, fruit set or fruit development. Farmers can override the estimate by selecting the stage they observe.

The field brief can combine the crop profile with the selected place, planting date, farmer-reported variety, soil texture and irrigation method, seven-day forecast, modelled root-zone moisture, available soil-grid values and MODIS vegetation trend. These are screening prompts, not a crop diagnosis or an irrigation/fertiliser prescription. A falling vegetation index can also reflect harvest, bare soil, mixed pixels or other non-stress causes.

The crop knowledge references include the [Punjab Agriculture Department crop production pages](https://agripunjab.gov.pk/crop-production), its [crop reporting categories](https://agripunjab.gov.pk/crs-crop-details), the [FAO crop-water guide](https://www.fao.org/4/s2022e/s2022e07.htm), and an [IWMI Indus Basin crop-coefficient study](https://www.ofwm.agripunjab.gov.pk/system/files/Spatial%20Distribution%20of%20Reference%20ET%20in%20the%20Indus%20Basin%20-%20IMWI%20WP-24.pdf). District, variety, irrigation system and current official advisories take priority over broad reference information.

## Field planning tools

- Draw a field boundary on the optional OpenStreetMap editor or enter surveyed corner coordinates. The application estimates area and perimeter locally, rejects invalid or self-crossing polygons, and supports local save/load and GeoJSON export. It does not establish legal property boundaries or perform polygon-level satellite analysis.
- The water outlook uses available seven-day reference evapotranspiration, a user-entered crop coefficient, and optional effective rainfall. It reports a scenario rather than a prescribed irrigation amount. Missing inputs remain unavailable. See [FAO-56](https://www.fao.org/4/x0490e/x0490e0b.htm).
- Official Punjab crop advisory and agricultural market information links are provided. Live market prices are not ingested or fabricated.
- Field planning calculation tests run in GitHub Actions before the production build.

## GPS and field photographs

The browser location button calls the device geolocation API only after the user explicitly presses it. The browser controls the permission prompt, and browser geolocation generally requires HTTPS (or localhost). FarmMind uses the returned point for the requested scan and does not run continuous location tracking. MODIS, weather, soil and imagery responses are cached server-side according to each provider's update cadence to reduce repeated upstream requests.

The field book can save up to 12 farm locations in the current browser's local storage. Crop checklists and up to 50 field journal entries per field-and-crop combination are also saved locally; clearing browser data removes them. Users can export and restore a validated local backup without an account. An optional Supabase workspace supports manual, account-scoped cloud archives of fieldbooks/journals and dated scan reports; it is not continuous synchronization, and public registration/password recovery must remain disabled until production email delivery is verified. The generated field report can be printed or saved as PDF using the browser print dialog.

The satellite gallery searches public STAC catalogues for real Sentinel-2 L2A and Landsat Collection 2 Level-2 acquisitions around the selected point. Scene dates, platform and cloud-cover values come from catalogue metadata. Sentinel-2 is not live video; acquisition frequency, cloud cover and catalogue ingestion determine what is available.

The seven-day weather outlook also includes FAO-56 reference evapotranspiration (ET₀). This is a reference value for well-watered grass, not a crop-specific irrigation prescription or a direct measurement of field water use.

The crop photo reviewer accepts JPEG, PNG and WebP images up to 4 MB. It is optional and requires a server-side OpenAI key. Images are sent to the configured AI provider only when the user submits a review. FarmMind does not persist the uploaded image. The response is an AI-assisted visual observation, not a confirmed diagnosis or treatment prescription. Users should verify observations in the field and seek local agronomic advice for consequential decisions.

## API credentials and free access

NASA MODIS ORNL, NASA POWER, FAO WaPOR and the public Earth Search catalogue use endpoints without developer keys. Open-Meteo forecast/geocoding uses its free non-commercial service, subject to provider terms and quotas. SoilGrids uses public WCS and REST services. Map tiles are subject to OpenStreetMap's usage policy. Do not assume these services offer guaranteed availability or unrestricted commercial use.

The main scan and field bulletin do not require or send requests to an AI provider. Photo preview and crop guides work without a key; optional AI-assisted photo review requires a separately configured OPENAI_API_KEY and may incur charges. Never put secrets in source code or public environment variables. No paid service is automatically enabled.

## University and research handoff

The [University handoff](UNIVERSITY_HANDOFF.md) summarizes the research objective, system scope, live-data validation snapshot, limitations and remaining pilot requirements. It is intended to make the project easier to review without overstating agronomic validation.

## Technical documentation

- Architecture and data-flow overview: ARCHITECTURE.md
- University/research handoff: UNIVERSITY_HANDOFF.md
- Data dictionary and units: DATA_DICTIONARY.md
- Production deployment checklist: DEPLOYMENT_CHECKLIST.md
- 30-point public-readiness audit: PUBLIC_READINESS_30_POINT_AUDIT.md
- Farmer pilot protocol: FARMER_PILOT.md

The in-app Research & methodology page explains the source register, spatial and temporal resolution, calculations, interpretation rules and limitations. Costly browser-facing API routes enforce same-origin requests, and production rate limits use trusted edge IP headers. Every scan includes a generated timestamp and provider-specific observation dates where available.

## Run locally

1. Install Node.js 20.9 or newer.
2. Install dependencies with **npm install**.
3. Copy **.env.example** to **.env.local** if you want optional AI wording.
4. Start the development server with **npm run dev**.
5. Open the local address printed by Next.js.

The application works without environment variables. Public data provider availability is outside the application's control.

## Deploy

The project is compatible with Vercel's Next.js deployment flow:

1. Import this GitHub repository into Vercel.
2. Keep the framework preset as Next.js.
3. Optionally add **OPENAI_API_KEY** and **OPENAI_MODEL** as server-side environment variables.
4. Add **NEXT_PUBLIC_SITE_URL** with the real deployed canonical URL to enable the sitemap and canonical metadata.
5. Deploy.

Do not commit **.env.local** or any real API key.

## Continuous integration

The GitHub Actions workflow in **.github/workflows/ci.yml** installs dependencies and runs the production build on pushes and pull requests targeting **main**.

## API protection and health

The public API applies request limits by client IP: scan (6 requests per 10 minutes), geocoding (60 per minute), satellite catalogue (20 per 10 minutes), mandi prices (20 per 10 minutes), and photo review (5 per hour). Scan JSON is capped at 16 KB. Photo uploads are read with a bounded request-body reader before multipart parsing, in addition to the 4 MB image limit.

Without Redis credentials, limits are process-local and can reset when a serverless instance restarts. For shared limits across instances, configure the optional Upstash REST variables in `.env.local` or the server environment. The `/api/health` endpoint reports whether distributed rate limiting and optional photo review are configured; it does not expose secrets or probe upstream providers.

## Routes

- **/** — FarmMind application
- **/api/geocode?q=...** — Open-Meteo place search
- **/api/scan** — validated field scan
- **/api/imagery?latitude=...&longitude=...** — Sentinel-2 scene search
- **/api/photo-review** — optional farmer-submitted image review

The crop profile data is maintained in **lib/crop-intelligence.ts** and the interactive report/library views are in **components/crop-intelligence.tsx**.

## Scope and limitations

FarmMind is an early decision-support layer. A 250 m satellite pixel may include land outside a small field. Gridded soil and modelled weather values can differ from on-site conditions. Cloud cover, data latency, provider outages and model uncertainty can affect coverage. Confirm important decisions with field observations, local weather services and qualified agronomic advice.

## Private cloud workspace

FarmMind uses Supabase Auth for registration, email confirmation, password login and password recovery. Apply database/farmmind-cloud.sql to a dedicated Supabase project and configure NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY. Configure the deployed origin as the Auth Site URL and an allowed redirect URL. Never expose a service-role key. Users explicitly save their browser-local fieldbook, boundary and journal data as cloud backups or archive a completed scan. Restore replaces matching local records only; this is manual backup/restore, not live synchronization. The database enforces per-user ownership with RLS. Users can export or delete cloud records. Public scans remain usable without an account. On shared devices, local farm records remain after signing out; do not store private data on a shared browser.

The restored FarmMind Supabase database is connected using its public publishable key by default. Both configuration variables can override the default for another dedicated project; no secret key is committed. The health endpoint reports configuration, not a live upstream availability check. Before public launch configure the production origin in Supabase Auth URL settings and configure a production SMTP sender if needed; confirmation emails and password recovery depend on these provider settings. 

## Key-free resilience and portable records

The private workspace now also supports local JSON export/import without sign-in. Imports validate record structure and attempt to roll back any partial write if browser storage fails. Auth tokens are excluded. Crop photographs are resized and re-encoded in the browser before optional AI submission to remove embedded metadata. The free guided inspection displays crop-specific reference symptoms and checks but does not perform automated image diagnosis. When a market API key is absent the market panel links to public AMIS and PakDataHub reports instead of displaying invented prices. Supabase hosted default SMTP is restricted to team-member email addresses; configure a production SMTP provider and allowed redirect origin before launching public signup/recovery. See https://supabase.com/docs/guides/auth/auth-smtp.


## Production release controls

The application includes public Privacy and Terms pages, canonical URL validation, social-sharing artwork, API crawl exclusions, security headers, mobile navigation, keyboard skip navigation and reduced-motion support.

For a public deployment:

- Set `NEXT_PUBLIC_SITE_URL` to the exact HTTPS origin.
- Keep `NEXT_PUBLIC_ENABLE_AUTH_EMAILS=false` until SMTP, Supabase redirect URLs and external signup/recovery tests have passed.
- Configure Upstash shared rate limiting. Set `REQUIRE_DISTRIBUTED_RATE_LIMITING=true` only after Upstash is working; protected APIs then fail closed if Redis is unavailable.
- Review `DEPLOYMENT_CHECKLIST.md` and `SECURITY.md`.
- Enable Supabase leaked-password protection if available on the selected plan. The connected project currently reports this as a security warning.
- Have local agronomy and farmer pilots review the guidance before presenting FarmMind as a validated advisory product.

The `/api/health` route reports configuration only; it does not probe satellite, weather, soil, market or cloud-provider availability. Public data feeds are queried on demand during a scan.


The public site also includes a short farmer guide in English and Urdu at `/guide`, explaining how to read data labels and verify results in the field.


## Multi-page application

- `/`: The FarmMind homepage
- `/scan`: Select your field and collect real public data
- `/report`: Weather, vegetation, soil and source evidence
- `/satellite`: Browse dated Sentinel-2 and Landsat scenes
- `/crop-doctor`: Photo review and guided crop inspection
- `/crops`: Explore nine crop profiles
- `/crop-plan`: Growth stages, tailored guidance and field journal
- `/water`: Reference ET and crop water scenarios
- `/markets`: Look up reported wholesale prices
- `/workspace`: Saved fields, records and cloud backups
- `/research`: Data sources, methodology and limitations

Navigation uses actual Next.js routes and a shared in-memory field context. The active field and latest scan survive client-side navigation; a full reload clears unsaved scan state. Saved fields, boundaries and journals continue to use their existing local storage, and cloud backups remain explicit. Existing root authentication callback links are forwarded to `/workspace` on the same origin.


## Farmer-first workflow

Three-step onboarding, Urdu quick guidance, field-check summary, and crop journals independent of the scan. Validated completed reports are retained in tab session storage for up to 24 hours and invalidated when field inputs change. Clear active field removes the session report but leaves saved fields and journals intact. Full Urdu/Punjabi localization and real farmer usability testing remain outstanding.

Navigation is grouped by farmer task. The local checklist can be reset for a new inspection and reports storage-write failures rather than claiming success.


## Saved field history

The `/history` page stores up to 40 manually saved compact observations per browser. Save from an actual field report; each record preserves the scan timestamp, original satellite observation date, source, coordinates, crop and boundary, plus the FAO WaPOR date and value when available. Comparisons require the same field geometry, crop, planting date and variety, matching satellite product, and a genuinely newer observation date. No historical reading is invented. History is included in local and optional cloud workspace backups; the history-only export can be restored through My workspace. No background monitoring is performed. The archive is not a validated crop-health measure.


## Reliability hardening

Fieldbook saves read and validate persisted records, update matching named fields, and refuse to silently evict a thirteenth field. Stale GPS/search responses are ignored. Changing crop clears previous planting date and variety. A failed same-field refresh preserves the previous dated report. Crop-photo review resets on crop changes and offers guided inspection when automatic review fails. Incomplete SoilGrids results are cached for ten minutes rather than thirty days. CI blocks the release on high or critical dependency advisories, including development dependencies. Zod is pinned to the patched 4.6.7 version identified in the npm audit. Live-data smoke checks now require actual usable weather and vegetation evidence in representative districts, not merely a successful HTTP response. Market and satellite catalogue requests time out and provide retry controls.

## Worldwide field walks

GPS, place search and decimal coordinates accept the full WGS84 latitude range. Coverage depends on the provider. The street map is limited to ±85° and the Sentinel-2 UTM sampler to 80°S–84°N. A drawn field must fit the existing 20 km distance check from the first vertex. Use separate scans for distant parcels. The mandi integration remains specific to Pakistan.

On a phone, choose the field centre and crop on /scan. Add corners in perimeter order by map, GPS or decimal coordinates. Scan and open Field walk on /report. The server considers up to five in-field Sentinel-2 sample positions. It compares clear land pixels from the same latest acquisition up to 30 days old. The first two targets show lower and higher sampled greenness if distinct and at least 20 m apart. Remaining targets maximize distance from earlier targets within the sample set. They never inherit the field median or the coarse MODIS fallback. Without a boundary the farmer selects three locations manually.

The walk compares farmer-entered observations. Photos stay in browser tab session storage, separate from cloud records and AI review. A downloadable JPEG includes the photos, notes, suggested coordinates and satellite dates. Save it before changing fields. No GPS verification, diagnosis or whole-field estimate is implied.

## Field finder

The map uses Leaflet and OpenStreetMap. A place or GPS fix is a starting point. Scanning and saving require a confirmed field pin. The optional field-finder endpoint reads one 384 × 384 pixel window of [ESA WorldCover 2021 v200](https://esa-worldcover.org/en/data-access) from the public 3° tile containing the map centre. © ESA WorldCover project 2021 / Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium, CC BY 4.0. FarmMind colors annual cropland and built-up classes and searches for up to three nearby crop patches. Suggestions require a cropland centre, at least 40 crop pixels in a 7 × 7 window and no built-up or water pixels there. They are spaced by at least 350 m. These are search heuristics, not parcel boundaries, ownership claims or current land-use verification. Near a tile edge, pan across it and check again. Manual confirmation remains available if covered land has changed or imagery is missing.
