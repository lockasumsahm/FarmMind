# FarmMind architecture

## Overview

FarmMind is a Next.js App Router application with a client-side field workspace and server-side data-provider routes. The core scan pipeline is deterministic: it requests public datasets, validates source responses, preserves provider timestamps and returns explicit unavailable states instead of inventing measurements.

## Request flow

1. A farmer searches for a place, enters WGS84 coordinates or explicitly requests browser geolocation.
2. The client submits crop details and an optional user-drawn polygon to POST /api/scan.
3. The route validates content type, request size, coordinate bounds, crop details and polygon geometry, then applies rate limiting.
4. The scan service queries five source groups in parallel: Sentinel-2/MODIS NDVI, Open-Meteo, SoilGrids, NASA POWER and FAO WaPOR.
5. Provider adapters apply quality checks, scaling factors, date rules and units.
6. The report contains input values, source status/details/URLs, available dates, raw source measurements and a deterministic field bulletin.
7. The client validates the report schema before displaying or saving it.

## Provider boundaries

| Provider | Adapter | Main purpose |
|---|---|---|
| Earth Search STAC + Sentinel COGs | lib/sentinel-ndvi.ts | Sentinel-2 L2A NDVI pixel sampling and SCL quality screening |
| NASA ORNL MODIS | lib/farmmind.ts, lib/modis-quality.ts | 250 m quality-screened fallback |
| Open-Meteo | lib/farmmind.ts | Weather forecast, hourly context and ET₀ |
| ISRIC SoilGrids WCS | lib/soil-coverage.ts | Mapped topsoil properties |
| FAO WaPOR | lib/wapor.ts | Relative root-zone moisture indicator |
| NASA POWER | lib/farmmind.ts | Daily gridded agroclimatology |
| PakDataHub (optional) | app/api/mandi-prices/route.ts | Reported wholesale market references |
| OpenAI (optional) | app/api/photo-review/route.ts | Cautious photo observations only |

## Security and resilience

- Server-side API keys are never exposed through NEXT_PUBLIC_* variables.
- Request bodies are size-limited and schema-validated.
- External requests use timeouts; imagery and market requests have user-visible retry/fallback states.
- Costly browser-facing API routes reject cross-origin requests; non-browser clients without an Origin header remain supported.
- The health endpoint reports runtime configuration warnings separately from API process health.
- Satellite asset URLs are constrained to the expected HTTPS object-storage host before raster access.
- Rate limits use Upstash when configured. In strict production mode, missing distributed rate limiting fails closed. Production client identity uses Vercel's edge-provided x-real-ip header and does not trust arbitrary forwarded-IP values.
- Local backup restore validates record keys, sizes and values and attempts rollback if browser storage writes fail.
- Optional Supabase archives use account-scoped records and database row-level security. Anonymous table access is tested as denied.
- Uploaded crop photographs are size/type checked, sent only after explicit submission and not persisted by FarmMind.

## Storage model

- Local fieldbook, boundaries, crop journals and manually saved history are browser-local.
- A local backup can be exported/imported without an account.
- Supabase cloud archive operations are manual: a user signs in, explicitly uploads a workspace snapshot or scan, and can restore/download/delete their own records.
- There is no automatic background sync or farm monitoring.

## Quality gates

GitHub Actions runs:

1. High/critical full dependency audit.
2. TypeScript verification.
3. Unit and public-readiness suites.
4. Sentinel-2 asset-discovery test.
5. Production Next.js build.
6. Browser workflows for field navigation, scan/report, mapping, crop library, photo fallback, local backup and route rendering.
7. Live-provider scans in Multan and Lahore, with checks for source consistency and at least one usable weather forecast and quality-screened vegetation observation across the two locations.
8. Live geocoding and satellite catalogue smoke checks.
9. Supabase anonymous-access denial and account-form navigation checks.

A green CI run is evidence of technical checks at that time, not a service-level guarantee or proof of agronomic accuracy. Public providers can change or become unavailable. A qualified local agronomist and real farmers must validate the product before broad deployment.
