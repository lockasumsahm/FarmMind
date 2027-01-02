# FarmMind data dictionary

This document describes the fields returned by the deterministic field-scan API. A scan is a point- or user-polygon-based screening report, not a complete agronomic assessment.

## Report envelope

| Field | Meaning | Unit / semantics |
|---|---|---|
| generatedAt | Time FarmMind assembled the response | ISO 8601 timestamp; not the observation time of every provider |
| input.latitude, input.longitude | User-selected scan coordinate | WGS84 decimal degrees |
| input.crop | Crop selected by the user | Crop label |
| input.plantingDate | User-entered sowing or transplanting date | ISO date or null |
| input.areaAcres | User-entered field area | Acres or null |
| input.boundary | Optional user-drawn or imported polygon | WGS84 latitude/longitude vertices; not a legal survey |
| sources[] | Status, name, detail, URL and source date for each main feed | Available, partial or unavailable |
| dataCoverage | Count of available or partial source groups | Five source groups; percentage is availability, not accuracy |

## Vegetation

| Field | Meaning | Unit |
|---|---|---|
| vegetation.latest, previous | Latest two quality-screened vegetation observations | Unitless NDVI, nominal range −1 to +1 |
| vegetation.series[].date | Acquisition/composite date supplied by source | YYYY-MM-DD |
| vegetation.series[].ndvi | Quality-screened NDVI | Unitless |
| vegetation.trend | Difference between latest two valid observations when no more than 32 days apart | Rising / steady / falling / unknown; ±0.03 threshold |

Primary NDVI uses Sentinel-2 L2A 10 m red and near-infrared COG pixels, scaled by source metadata and screened with the 20 m Sen2Cor scene-classification layer. Clear vegetation and bare-soil classes are retained. For a supplied polygon, up to five in-boundary points are sampled and the median is reported. If no valid Sentinel observation is available, FarmMind attempts NASA MODIS MOD13Q1 250 m, 16-day composites; only pixel-reliability class 0 is retained. MODIS fallback samples the selected coordinate only.

## Weather

| Field | Meaning | Unit |
|---|---|---|
| temperatureNowC | Open-Meteo current model temperature at 2 m | °C |
| temperatureMaxNext7dC | Maximum daily 2 m temperature across a complete seven-day forecast | °C |
| rainPast24hMm, rainNext24hMm | Hourly precipitation sums when all 24 hourly values are present | mm |
| rainNext7dMm | Seven-day forecast precipitation total when all seven daily values are present | mm |
| referenceEt0Next7dMm | Seven-day FAO reference evapotranspiration total | mm |
| vpdKpa | Latest usable hourly vapour-pressure deficit | kPa |
| windKmh | Current 10 m wind speed | km/h |
| soilSurface, soilRoot | Modelled soil moisture for 0–1 cm and 9–27 cm layers | m³/m³ |
| heatwaveDaysNext7d | Count of forecast daily maximum temperatures at or above 40 °C | Days; a transparent screening threshold, not an official warning |
| forecast[].date | Forecast date | YYYY-MM-DD |
| forecast[].maxC, rainMm, et0Mm | Daily forecast maximum temperature, precipitation and reference ET | °C, mm, mm |
| observedAt | Timestamp attached to the current/hourly model output | Provider timestamp; not a station observation |

Open-Meteo values are model outputs. They are not measurements from an on-farm weather station. Forecasts can change between model runs.

## Soil

| Field | Meaning | Unit |
|---|---|---|
| soil.ph.value | Mapped topsoil pH in water | pH |
| soil.nitrogen.value | Mapped total nitrogen | g/kg |
| soil.clay.value, soil.sand.value | Mapped particle-size fractions | % |
| soil.cec.value | Mapped cation-exchange capacity | cmol(c)/kg |

SoilGrids values refer to the 0–5 cm topsoil layer and are gridded predictions, not a sample from the selected farm. Missing layers remain null. A representative laboratory soil test is needed for nutrient or pH decisions.

## Solar and climate history

| Field | Meaning | Unit |
|---|---|---|
| solar.averageKwhM2Day | Mean of valid daily all-sky surface shortwave radiation values | kWh/m²/day |
| solar.startDate, endDate | First and last dates with a valid solar value | YYYY-MM-DD |
| solar.daysUsed | Count of days with a valid solar value | Days |
| climateHistory[].meanC, maxC, minC | Daily mean, maximum and minimum 2 m temperature | °C |
| climateHistory[].rainMm | Daily corrected precipitation | mm |
| climateHistory[].humidityPct | Daily relative humidity | % |
| climateHistory[].windMps | Daily 2 m wind speed | m/s |
| climateHistory[].solarKwhM2Day | Daily all-sky surface shortwave radiation | kWh/m²/day |

NASA POWER is a regional gridded agroclimatology source, not a field weather station. FarmMind requests a recent historical window that ends three days before the scan to reduce exposure to incomplete near-real-time days.

## FAO WaPOR relative root-zone moisture

| Field | Meaning | Unit |
|---|---|---|
| wapor.relativeSoilMoistureFraction | Normalized fraction between modelled wilting point and field capacity | 0–1 |
| wapor.relativeSoilMoisturePercent | Same fraction multiplied by 100 | % of the modelled interval; not volumetric water content |
| wapor.date | Dekadal raster period | YYYY-MM-DD |
| wapor.updatedAt | Catalogue update timestamp, when supplied | ISO timestamp |
| wapor.resolutionM | Nominal product resolution | 300 m |

This is a modelled remote-sensing indicator. It is not a soil probe reading, volumetric soil water content or an irrigation recommendation.

## Bulletin and derived guidance

- The bulletin method is deterministic rules, not an AI diagnosis.
- Actions are conservative field-check prompts triggered by transparent weather/NDVI thresholds or missing source information.
- The water planner uses ETc = ET₀ × Kc. Kc is supplied by the user or their agronomist; FarmMind does not select a default. The optional effective-rainfall value is user-entered and cannot exceed the displayed forecast rainfall. Reported crop ET volume is gross ETc over the entered area, not net irrigation demand.
- Annual crop stage estimates are broad days-after-planting windows. Orchard stages are manually confirmed.
- No crop-health, pest, disease, nutrient, drought or yield score is inferred from the mixed-resolution source data.

## Storage and privacy semantics

- Fieldbooks, boundaries, journals and saved history are stored locally in the browser first.
- Users can export/import validated local backups.
- Optional Supabase cloud archives are manually uploaded and scoped to an authenticated account; they are not continuous synchronization.
- Optional photo review sends an image to the configured AI provider only after submission. FarmMind does not persist the uploaded image itself.

## Scan completeness and time conventions

Open-Meteo daily totals cover today and the next six UTC dates. Each hourly precipitation timestamp closes the preceding hour. Both 24-hour windows meet at the latest whole UTC hour and require 24 distinct valid intervals. Current weather older than two hours is withheld.

NASA POWER history uses 31 local solar days ending three days before the scan. The API marks these with `solar.timeStandard = "LST"`. Older saved reports use UTC. The server divides MJ/m²/day by 3.6 to obtain kWh/m²/day. Unknown solar units and fill values are excluded. The average uses only the reported count of valid days.

A partial feed counts toward the usable feed count. This percentage measures source availability only. When all five feeds are unavailable the scan returns HTTP 503 with a retry interval and source diagnostics.
