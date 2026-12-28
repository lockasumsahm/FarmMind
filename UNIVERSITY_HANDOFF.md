# FarmMind — university and research handoff

**Project:** FarmMind  
**Repository:** https://github.com/lockasumsahm/FarmMind  
**Repository homepage configured:** https://farm-mind-two.vercel.app  
**Technical verification snapshot:** 28 December 2026  
**Verified commit:** ef2d0069d8f888e4404fb8e6550e283e679716fc  
**GitHub Actions:** https://github.com/lockasumsahm/FarmMind/actions/runs/52274220457

## 1. Project summary

FarmMind is a web-based field-screening and record-keeping application. It brings together public satellite, weather, mapped-soil and agroclimate datasets around a user-selected farm coordinate. It presents source measurements, source dates, availability states and interpretation limits in one report, alongside crop reference material, field journals, water scenarios and manual history records.

The system is designed around a data-integrity rule: it should display the source and its limits, and leave missing measurements unavailable rather than filling them with guessed values.

## 2. Research question and scope

**Working research question:** How can publicly available earth-observation and agroclimate datasets be combined into a transparent, accessible field-screening workflow that helps a farmer decide what to inspect, without presenting coarse or modelled data as a farm measurement or agronomic diagnosis?

The current implementation is a technical prototype for transparent decision support. It is not a validated agronomic diagnostic model, a yield-prediction system or an irrigation prescription engine.

## 3. Data and methods

The deterministic scan pipeline queries five source groups:

1. Copernicus Sentinel-2 L2A, with quality-screened NDVI sampling; NASA MODIS MOD13Q1 is the coarser fallback.
2. Open-Meteo forecast and hourly model data, including temperature, precipitation, VPD, modelled soil moisture and reference ET₀.
3. ISRIC SoilGrids mapped topsoil properties.
4. NASA POWER daily gridded agroclimatology.
5. FAO WaPOR v3 relative root-zone soil-moisture indicator.

Optional integrations include PakDataHub wholesale market records and OpenAI-assisted crop-photo observations. These are not prerequisites for the deterministic scan and are only enabled when their server-side credentials are configured.

The in-app Research & methodology page and the technical data dictionary document the source register, units, temporal and spatial scales, calculations, data-coverage semantics and limitations.

## 4. Technical verification snapshot

The verified GitHub Actions run for commit 08eb6957e0cb6f242b37eb2ca0506a4f16219076 completed successfully:

- 73 automated tests passed; zero failed.
- Full dependency audit reported zero vulnerabilities at the time of the run.
- TypeScript verification and the production Next.js build passed.
- Live scans were completed for test coordinates in Multan and Lahore.
- The live scan test returned Sentinel-2 observations, Open-Meteo weather, four of five requested SoilGrids topsoil properties, NASA POWER daily history and a FAO WaPOR raster result at the time of testing.
- Live geocoding returned six results.
- The satellite catalogue returned twelve scene records for its test query.
- Browser workflows passed for navigation, GPS permission handling, field boundaries, local fieldbook, scan/report recovery, crop stages, journal, water inputs, print, crop search and photo-review fallback.
- Supabase anonymous table access was rejected; local backup export and restore passed. Cloud SQL row-level security policies are also covered by automated source tests.

These are timestamped integration-test results, not a claim that every provider is always available or that the outputs are agronomically accurate. The two automated scan locations are not a statistically representative evaluation of Pakistan's farming regions.

## 5. Important interpretation limits

- Sentinel-2 and MODIS vegetation indices are remote-sensing signals, not disease or nutrient diagnoses.
- MODIS is a 250 m, 16-day composite and is much coarser than Sentinel-2.
- Weather values are model outputs, not readings from a farm weather station.
- SoilGrids values are mapped predictions, not laboratory samples from the selected field.
- WaPOR relative soil moisture is a normalized modelled fraction, not volumetric water content or a probe reading.
- NASA POWER is gridded climate context, not a field weather station.
- A user-drawn field polygon is not a legal survey. Only the Sentinel-2 point-sampling path uses up to five in-boundary sample points; several other providers use the selected coordinate.
- Crop stages are broad date-based windows for annual crops and require field confirmation. Orchard stages are farmer-confirmed.
- Water-planner results are scenarios using a user-entered Kc, not irrigation instructions.
- Photo review is optional visual assistance, not confirmed diagnosis.
- No composite crop-health score, pest score, disease score or yield prediction is generated.

## 6. Remaining work before a public farmer launch

The technical gate is passing on the verified commit, but farmer usefulness has not yet been demonstrated. Before describing the product as ready for broad public use:

1. Have a qualified local agronomist review crop profiles, stage windows, scouting notes and water-planner language.
2. Run a documented pilot with 5–10 farmers using their own phones and real fields.
3. Compare outputs against field observations and local records across more than one district and crop.
4. Test low-cost Android devices, slow mobile data and interrupted connections.
5. The farmer guide includes a short Urdu section, but the core interface is not fully localized. Review Urdu/Punjabi localization with native speakers and farmers.
6. Verify production email delivery before enabling public account registration and password recovery.
7. Configure and verify distributed rate limiting for production traffic.
8. Verify the final production domain, environment variables, privacy/terms contact details and incident-response owner.
9. Select and add a software licence before inviting third parties to reuse or redistribute the code.

## 7. Deployment and ownership notes

The GitHub repository's homepage field points to farm-mind-two.vercel.app. The connected Vercel account used during this review did not expose a FarmMind project, so the live production domain and its current deployment could not be independently checked from that account. GitHub Actions validates the application built from the repository; it does not prove that the public domain is serving the same commit.

The repository currently has no declared GitHub licence. Public visibility alone does not grant permission to reuse or redistribute the code. The project owner should choose an appropriate licence before requesting external contributions or reuse.

## 8. Suggested academic citation

FarmMind. (2026). *FarmMind: Field intelligence grounded in public data* [Software]. GitHub. https://github.com/lockasumsahm/FarmMind

If a formal submission requires an individual author, institutional affiliation, supervisor or release version, add those details only after the project owner confirms them.
