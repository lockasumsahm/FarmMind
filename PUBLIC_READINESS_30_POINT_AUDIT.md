# FarmMind — 30-point public-readiness audit

**Purpose:** decide whether FarmMind is technically safe enough to invite the public, and whether it provides useful, appropriately cautious information to farmers.

This audit has 30 checks. Checks marked **Automated** run in GitHub Actions through \`tests/public-readiness.test.cjs\`, plus the live browser/provider and cloud tests already in CI. A green build is not proof that the product improves farm outcomes: farmer and agronomist validation is still required.

## 30 checks

| # | Check | Passing condition | Verification |
|---:|---|---|---|
| 1 | Latitude validation | Rejects coordinates outside the supported scan range. | Automated |
| 2 | Longitude validation | Rejects invalid longitude values. | Automated |
| 3 | Crop and planting-date validation | Requires a crop and validates date format. | Automated |
| 4 | Field-area validation | Rejects non-finite, zero, negative and excessive acreage. | Automated |
| 5 | Boundary input validation | Requires 3–100 valid vertices. | Automated |
| 6 | Crossing-boundary protection | Rejects self-intersecting field polygons. | Automated |
| 7 | Duplicate-corner protection | Rejects repeated/zero-length edges. | Automated |
| 8 | Area calculation | Matches a known test polygon within tolerance. | Automated |
| 9 | Water calculation | Calculates crop ET from ET₀ × farmer/agronomist-supplied Kc. | Automated |
| 10 | Missing water data | Shows no estimate when ET₀ or Kc is missing. | Automated |
| 11 | Rainfall handling | Never reports negative net irrigation demand. | Automated |
| 12 | Kc bounds | Rejects unsupported coefficient values. | Automated |
| 13 | Crop coverage | Has profiles for wheat, rice, cotton, maize, sugarcane, potato, tomato, citrus and mango. | Automated |
| 14 | Growth-stage guidance | Every crop profile has stage-specific field checks. | Automated |
| 15 | Pest/disease guidance | Every issue separates visible signs, field checks and prevention. | Automated |
| 16 | Planting-date uncertainty | Does not guess a non-orchard stage without a planting date. | Automated |
| 17 | Future dates | Flags future planting dates rather than showing a current stage. | Automated |
| 18 | Orchard handling | Requires observed annual stage rather than estimating from tree age. | Automated |
| 19 | Soil-data caution | Missing mapped chemistry directs farmers to representative lab testing. | Automated |
| 20 | NDVI interpretation | A falling index prompts field inspection and considers non-crop causes. | Automated |
| 21 | Crop references | Crop knowledge sources use secure public URLs. | Automated |
| 22 | MODIS missing quality data | Omits observations without matching quality metadata. | Automated |
| 23 | MODIS quality screening | Rejects marginal, cloudy and snow/ice quality classes. | Automated |
| 24 | NDVI range | Rejects values outside the supported NDVI range. | Automated |
| 25 | Backup privacy | Excludes authentication tokens and unrelated browser data. | Automated |
| 26 | Backup validation | Rejects malformed, unknown or out-of-range records. | Automated |
| 27 | Restore safety | Rolls back earlier writes if a later storage write fails. | Automated |
| 28 | Request throttling | Separates client identities and resets expired limits. | Automated |
| 29 | Request-size protection | Rejects oversized request bodies. | Automated |
| 30 | Public integrations | Photo review checks real image bytes and avoids diagnosis/chemical prescriptions; mandi prices require configured access and dated positive provider values; imagery requires HTTPS; account config exposes only a publishable key. | Automated |

## Existing end-to-end checks also run in CI

- Production build and TypeScript check.
- Live scan requests for Multan and Lahore against the public data providers.
- Source status, dates, NDVI, soil, weather, solar and WaPOR response consistency.
- Browser workflow for GPS permission, crop selection, boundary drawing, local field saving, reopening, scan report, crop stages, journal, water inputs, printing, crop search and photo fallback.
- Supabase public configuration and anonymous database-access denial.
- Account screen navigation, local backup export and restore.

## Additional hardening now included

- Satellite catalogue requests are rate-limited independently.
- Production can be configured to fail closed if shared Upstash rate limiting is unavailable.
- Security headers include a Content Security Policy and HTTPS HSTS policy.
- Mobile navigation, keyboard skip navigation, visible focus and reduced-motion support are included.
- Privacy and Terms pages, canonical metadata, social preview artwork, robots exclusions and a sitemap are included.
- Account registration and password recovery remain gated until production email delivery is verified.

## Public launch blockers that code tests cannot certify

These must be checked with real people and the final production environment:

1. **Farmer pilot:** at least 5–10 farmers from different levels of digital experience complete a real task on their own phones without coaching.
2. **Local language:** farmers can understand the key screens and warnings. Urdu/Punjabi support or a documented language plan is needed before claiming broad local accessibility.
3. **Agronomist review:** a qualified local agronomist reviews crop stages, issue descriptions, water guidance and regional assumptions.
4. **Field comparison:** compare at least 3 real farms' coordinates, crop observations and dates against local field records; document where satellite resolution or stale imagery limits usefulness.
5. **Low-connectivity test:** complete the core workflow on an entry-level Android phone and a slow/intermittent mobile connection.
6. **Farmer comprehension:** ask each pilot farmer to explain what is measured, modelled, estimated and unavailable; no one should mistake satellite/model data for a field sensor or laboratory test.
7. **Account email:** if public accounts are enabled, verify registration and password-reset emails reach ordinary external addresses using production SMTP and the correct redirect URL.
8. **Production protection:** verify distributed rate limiting is enabled, production environment variables are correct, backups work, privacy/terms/contact details are published, and an owner is responsible for incident response.

## Release decision

- **Technical gate:** PASS only when the 30-point suite, production build, browser smoke tests, live-provider checks and cloud security checks all pass on the exact commit intended for release.
- **Farmer usefulness gate:** NOT YET VERIFIED until the farmer pilot and agronomist review above are documented.
- **Public release:** do not describe FarmMind as agronomic diagnosis or guaranteed irrigation/yield advice. It is a field-screening and decision-support tool; farmers should verify important decisions with field observations and local extension professionals.


## Additional regression coverage

The current automated suite also verifies that the bulletin does not label gridded or modelled data as verified field observations, satellite catalogue coordinates accept valid decimal input and reject malformed/out-of-range values, and SoilGrids raster downloads are size-bounded before GeoTIFF parsing. Incomplete SoilGrids responses bypass the long-lived framework fetch cache so the documented short retry interval can take effect.


Additional security regression tests now cover account-scoped Supabase SQL policies, same-origin browser requests for costly API routes, and production rate-limit identity handling that ignores untrusted X-Forwarded-For values when the trusted edge IP header is absent. The health endpoint also distinguishes API availability from incomplete runtime configuration and lists missing optional integrations.
