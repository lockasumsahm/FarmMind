import { getSoilCoverage } from "@/lib/soil-coverage";
export type SourceStatus = {
  id: "ndvi" | "weather" | "soil" | "solar";
  name: string;
  status: "available" | "partial" | "unavailable";
  detail: string;
  dataAsOf: string | null;
  url: string;
};

export type SoilValue = {
  value: number | null;
  unit: string;
};

export type FarmScan = {
  aiStatus: "not-configured" | "unavailable" | "used";
  input: {
    latitude: number;
    longitude: number;
    crop: string;
    plantingDate: string | null;
    areaAcres: number | null;
    variety: string | null;
    soilTexture: string | null;
    irrigationMethod: string | null;
  };
  vegetation: {
    latest: number | null;
    previous: number | null;
    trend: "rising" | "steady" | "falling" | "unknown";
    latestDate: string | null;
    series: Array<{ date: string; ndvi: number }>;
  };
  weather: {
    temperatureNowC: number | null;
    temperatureMaxNext7dC: number | null;
    rainPast24hMm: number | null;
    rainNext24hMm: number | null;
    rainNext7dMm: number | null;
    referenceEt0Next7dMm: number | null;
    vpdKpa: number | null;
    windKmh: number | null;
    soilSurface: number | null;
    soilRoot: number | null;
    heatwaveDaysNext7d: number | null;
    forecast: Array<{ date: string; maxC: number | null; rainMm: number | null; et0Mm: number | null }>;
    observedAt: string | null;
  };
  soil: {
    ph: SoilValue | null;
    nitrogen: SoilValue | null;
    clay: SoilValue | null;
    sand: SoilValue | null;
    cec: SoilValue | null;
  };
  solar: {
    averageKwhM2Day: number | null;
    startDate: string | null;
    endDate: string | null;
    daysUsed: number;
  };
  scores: {
    farmHealth: number | null;
    coverage: number;
    growth: number | null;
    water: number | null;
    climate: number | null;
    nutrition: number | null;
    environmentalPressure: number | null;
  };
  risks: {
    heat: number | null;
    drought: number | null;
    humidWeatherDisease: number | null;
    nutrient: number | null;
    pestPresence: null;
  };
  bulletin: {
    headline: string;
    diagnosis: string;
    actionsToday: string[];
    actionsThisWeek: string[];
    yieldNote: string;
    method: "rules" | "ai-assisted";
  };
  sources: SourceStatus[];
  generatedAt: string;
};

type Input = {
  latitude: number;
  longitude: number;
  crop: string;
  plantingDate?: string | null;
  areaAcres?: number | null;
  variety?: string | null;
  soilTexture?: string | null;
  irrigationMethod?: string | null;
};

type NdviResult = {
  series: Array<{ date: string; ndvi: number }>;
  status: SourceStatus;
};

type WeatherResult = {
  temperatureNowC: number | null;
  temperatureMaxNext7dC: number | null;
  rainPast24hMm: number | null;
  rainNext24hMm: number | null;
  rainNext7dMm: number | null;
    referenceEt0Next7dMm: number | null;
  vpdKpa: number | null;
  windKmh: number | null;
  soilSurface: number | null;
  soilRoot: number | null;
  heatwaveDaysNext7d: number | null;
  forecast: Array<{ date: string; maxC: number | null; rainMm: number | null; et0Mm: number | null }>;
  observedAt: string | null;
  status: SourceStatus;
};

type SoilResult = {
  soil: FarmScan["soil"];
  status: SourceStatus;
};

type SolarResult = {
  solar: FarmScan["solar"];
  status: SourceStatus;
};

const DAY = 86_400_000;
const MODIS_URL = "https://modis.ornl.gov/rst/api/v1/MOD13Q1/subset";
const WEATHER_URL = "https://api.open-meteo.com/v1/forecast";
const SOIL_URL = "https://rest.isric.org/soilgrids/v2.0/properties/query";
const POWER_URL = "https://power.larc.nasa.gov/api/temporal/daily/point";

function finite(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  return value;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function ymd(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function modisDate(date: Date): string {
  const start = Date.UTC(date.getUTCFullYear(), 0, 0);
  const dayOfYear = Math.floor((Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()) - start) / DAY);
  return "A" + date.getUTCFullYear() + String(dayOfYear).padStart(3, "0");
}

async function fetchJson<T>(url: string, timeoutMs: number): Promise<T> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      cache: "no-store",
      headers: { Accept: "application/json" }
    });
    if (!response.ok) {
      throw new Error("Source returned HTTP " + response.status);
    }
    return await response.json() as T;
  } finally {
    clearTimeout(timeout);
  }
}

function sourceStatus(
  id: SourceStatus["id"],
  name: string,
  status: SourceStatus["status"],
  detail: string,
  dataAsOf: string | null,
  url: string
): SourceStatus {
  return { id, name, status, detail, dataAsOf, url };
}

async function getNdvi(latitude: number, longitude: number): Promise<NdviResult> {
  const now = new Date();
  const start = new Date(now.getTime() - 96 * DAY);
  const params = new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude),
    startDate: modisDate(start),
    endDate: modisDate(now),
    kmAboveBelow: "0",
    kmLeftRight: "0",
    band: "250m_16_days_NDVI"
  });
  try {
    const dates = await fetchJson<{ dates?: Array<{ modis_date?: string; calendar_date?: string }> }>(
      MODIS_URL.replace(/\/subset$/, "/dates") + "?" + new URLSearchParams({ latitude: String(latitude), longitude: String(longitude) }).toString(), 8000
    );
    const available = (dates.dates ?? []).filter(row => typeof row.modis_date === "string" && /^A\d{7}$/.test(row.modis_date) && typeof row.calendar_date === "string" && row.calendar_date >= ymd(start) && row.calendar_date <= ymd(now)).sort((a,b) => a.calendar_date!.localeCompare(b.calendar_date!)).slice(-10);
    if (!available.length) return { series: [], status: sourceStatus("ndvi", "NASA MODIS NDVI", "unavailable", "No published MODIS acquisition dates in the selected period.", null, "https://modis.ornl.gov/") };
    params.set("startDate", available[0].modis_date!);
    params.set("endDate", available[available.length-1].modis_date!);
    const data = await fetchJson<{
      scale?: number | string;
      subset?: Array<{ calendar_date?: string; data?: Array<number | string | null> }>;
    }>(MODIS_URL + "?" + params.toString(), 15_000);
    const suppliedScale = typeof data.scale === "string" && data.scale.trim() ? Number(data.scale) : data.scale;
    const scale = typeof suppliedScale === "number" && Number.isFinite(suppliedScale) && suppliedScale > 0 ? suppliedScale : 0.0001;
    const series = (data.subset ?? [])
      .map((row) => {
        const sample = Array.isArray(row.data) ? row.data[0] : null;
        const raw = typeof sample === "number" || (typeof sample === "string" && sample.trim() !== "") ? Number(sample) : NaN;
        const ndvi = raw * scale;
        return { date: String(row.calendar_date ?? ""), ndvi };
      })
      .filter((row) => /^\d{4}-\d{2}-\d{2}$/.test(row.date) && Number.isFinite(row.ndvi) && row.ndvi >= -0.2 && row.ndvi <= 1)
      .sort((a, b) => a.date.localeCompare(b.date));
    const latest = series.length ? series[series.length - 1].date : null;
    return {
      series,
      status: sourceStatus(
        "ndvi",
        "NASA MODIS NDVI",
        series.length ? "available" : "unavailable",
        series.length
          ? series.length + " range-checked (not quality-screened) 250 m, 16-day composites returned for the requested 96-day window."
          : "NASA returned no valid NDVI pixels for this coordinate and date window. No vegetation score will be estimated.",
        latest,
        "https://modis.ornl.gov/"
      )
    };
  } catch (error) {
    return {
      series: [],
      status: sourceStatus(
        "ndvi",
        "NASA MODIS NDVI",
        "unavailable",
        error instanceof Error ? error.message : "NASA MODIS could not be reached.",
        null,
        "https://modis.ornl.gov/"
      )
    };
  }
}

async function getWeather(latitude: number, longitude: number): Promise<WeatherResult> {
  const params = new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude),
    current: "temperature_2m,wind_speed_10m",
    hourly: "precipitation,vapour_pressure_deficit,soil_moisture_0_to_1cm,soil_moisture_9_to_27cm",
    daily: "temperature_2m_max,precipitation_sum,et0_fao_evapotranspiration",
    past_days: "1",
    forecast_days: "7",
    timezone: "UTC"
  });
  try {
    const data = await fetchJson<{
      current?: { time?: string; temperature_2m?: number; wind_speed_10m?: number };
      hourly?: {
        time?: string[];
        precipitation?: number[];
        vapour_pressure_deficit?: number[];
        soil_moisture_0_to_1cm?: number[];
        soil_moisture_9_to_27cm?: number[];
      };
      daily?: {
        time?: string[];
        temperature_2m_max?: number[];
        precipitation_sum?: number[];
        et0_fao_evapotranspiration?: number[];
      };
    }>(WEATHER_URL + "?" + params.toString(), 12_000);

    const now = Date.now();
    const hourly = data.hourly ?? {};
    const times = hourly.time ?? [];
    const parseUtc = (value: string) => Date.parse(value.endsWith("Z") ? value : value + "Z");
    const latestHourlyValue = (values?: number[]) => {
      for (let index = times.length - 1; index >= 0; index -= 1) {
        const stamp = parseUtc(times[index]);
        if (Number.isFinite(stamp) && stamp <= now && now - stamp <= 4 * 60 * 60 * 1000) {
          const value = finite(values?.[index]);
          if (value !== null) return { value, time: times[index] };
        }
      }
      return { value: null, time: null };
    };

    const sumWindow = (from: number, to: number) => {
      let sum = 0;
      let count = 0;
      for (let index = 0; index < times.length; index += 1) {
        const stamp = parseUtc(times[index]);
        const value = finite(hourly.precipitation?.[index]);
        if (value !== null && stamp > from && stamp <= to) {
          sum += value;
          count += 1;
        }
      }
      return count === 24 ? Number(sum.toFixed(1)) : null;
    };

    const daily = data.daily ?? {};
    const today = ymd(new Date());
    const futureIndexes = (daily.time ?? [])
      .map((date, index) => ({ date, index }))
      .filter((item) => item.date >= today)
      .slice(0, 7);
    const maxValues = futureIndexes
      .map((item) => finite(daily.temperature_2m_max?.[item.index]))
      .filter((value): value is number => value !== null);
    const rainValues = futureIndexes
      .map((item) => finite(daily.precipitation_sum?.[item.index]))
      .filter((value): value is number => value !== null);
    const hasFullSevenDayMax = futureIndexes.length === 7 && maxValues.length === 7;
    const hasFullSevenDayRain = futureIndexes.length === 7 && rainValues.length === 7;
    const et0Values = futureIndexes
      .map((item) => finite(daily.et0_fao_evapotranspiration?.[item.index]))
      .filter((value): value is number => value !== null);
    const hasFullSevenDayEt0 = futureIndexes.length === 7 && et0Values.length === 7;
    const forecast = futureIndexes.map((item) => ({
      date: item.date,
      maxC: finite(daily.temperature_2m_max?.[item.index]),
      rainMm: finite(daily.precipitation_sum?.[item.index]),
      et0Mm: finite(daily.et0_fao_evapotranspiration?.[item.index])
    }));
    const temperatureNowC = finite(data.current?.temperature_2m);
    const windKmh = finite(data.current?.wind_speed_10m);
    const rainPast24hMm = sumWindow(now - DAY, now);
    const rainNext24hMm = sumWindow(now, now + DAY);
    const rainNext7dMm = hasFullSevenDayRain ? Number(rainValues.reduce((sum, value) => sum + value, 0).toFixed(1)) : null;
    const referenceEt0Next7dMm = hasFullSevenDayEt0 ? Number(et0Values.reduce((sum, value) => sum + value, 0).toFixed(1)) : null;
    const temperatureMaxNext7dC = hasFullSevenDayMax ? Math.max(...maxValues) : null;
    const heatwaveDaysNext7d = hasFullSevenDayMax
      ? maxValues.filter((value) => value >= 40).length
      : null;
    const vpdSample = latestHourlyValue(hourly.vapour_pressure_deficit);
    const surfaceSample = latestHourlyValue(hourly.soil_moisture_0_to_1cm);
    const rootSample = latestHourlyValue(hourly.soil_moisture_9_to_27cm);
    const vpdKpa = vpdSample.value;
    const soilSurface = surfaceSample.value;
    const soilRoot = rootSample.value;
    const observedAt = data.current?.time ?? rootSample.time ?? vpdSample.time ?? null;
    const availableCount = [
      temperatureNowC,
      temperatureMaxNext7dC,
      rainNext7dMm,
      referenceEt0Next7dMm,
      vpdKpa,
      soilRoot
    ].filter((value) => value !== null).length;
    const status: SourceStatus["status"] = availableCount >= 4 ? "available" : availableCount > 0 ? "partial" : "unavailable";

    return {
      temperatureNowC,
      temperatureMaxNext7dC,
      rainPast24hMm,
      rainNext24hMm,
      rainNext7dMm,
      referenceEt0Next7dMm,
      vpdKpa,
      windKmh,
      soilSurface,
      soilRoot,
      heatwaveDaysNext7d,
      forecast,
      observedAt,
      status: sourceStatus(
        "weather",
        "Open-Meteo weather",
        status,
        status === "unavailable"
          ? "The forecast feed returned no usable weather values."
          : "Forecast and hourly model values returned. Hourly VPD and soil moisture are read from the hourly series, not the current endpoint.",
        observedAt,
        "https://open-meteo.com/en/docs"
      )
    };
  } catch (error) {
    return {
      temperatureNowC: null,
      temperatureMaxNext7dC: null,
      rainPast24hMm: null,
      rainNext24hMm: null,
      rainNext7dMm: null,
      referenceEt0Next7dMm: null,
      vpdKpa: null,
      windKmh: null,
      soilSurface: null,
      soilRoot: null,
      heatwaveDaysNext7d: null,
      forecast: [],
      observedAt: null,
      status: sourceStatus(
        "weather",
        "Open-Meteo weather",
        "unavailable",
        error instanceof Error ? error.message : "Open-Meteo could not be reached.",
        null,
        "https://open-meteo.com/en/docs"
      )
    };
  }
}

async function getSoilRest(latitude: number, longitude: number): Promise<SoilResult> {
  const params = new URLSearchParams({
    lon: String(longitude),
    lat: String(latitude),
    depth: "0-5cm",
    value: "mean"
  });
  for (const property of ["phh2o", "nitrogen", "clay", "sand", "cec"]) {
    params.append("property", property);
  }
  const empty = { ph: null, nitrogen: null, clay: null, sand: null, cec: null } as FarmScan["soil"];
  try {
    const data = await fetchJson<{
      properties?: {
        layers?: Array<{
          name?: string;
          unit_measure?: { d_factor?: number; mapped_units?: string; target_units?: string };
          depths?: Array<{ values?: { mean?: number | null } }>;
        }>;
      };
    }>(SOIL_URL + "?" + params.toString(), 6_000);

    const mapped: Record<string, SoilValue | null> = {};
    for (const layer of data.properties?.layers ?? []) {
      const raw = layer.depths?.[0]?.values?.mean;
      const factor = finite(layer.unit_measure?.d_factor);
      const value = typeof raw === "number" && Number.isFinite(raw) && factor !== null && factor > 0 ? raw / factor : null;
      mapped[String(layer.name)] = value !== null && Number.isFinite(value)
        ? {
            value,
            unit: layer.unit_measure?.target_units || layer.unit_measure?.mapped_units || "source units"
          }
        : null;
    }
    const soil = {
      ph: mapped.phh2o ?? null,
      nitrogen: mapped.nitrogen ?? null,
      clay: mapped.clay ?? null,
      sand: mapped.sand ?? null,
      cec: mapped.cec ?? null
    };
    const count = Object.values(soil).filter((value) => value?.value !== null && value?.value !== undefined).length;
    return {
      soil,
      status: sourceStatus(
        "soil",
        "ISRIC SoilGrids",
        count === 5 ? "available" : count > 0 ? "partial" : "unavailable",
        count
          ? count + " of 5 requested topsoil properties returned. Units are taken from the SoilGrids response."
          : "SoilGrids returned no usable topsoil properties. Chemistry scores are omitted rather than estimated.",
        null,
        "https://www.isric.org/explore/soilgrids"
      )
    };
  } catch (error) {
    return {
      soil: empty,
      status: sourceStatus(
        "soil",
        "ISRIC SoilGrids",
        "unavailable",
        error instanceof Error
          ? error.message + " SoilGrids currently documents intermittent service interruptions; no substitute values are inserted."
          : "SoilGrids could not be reached. No substitute values are inserted.",
        null,
        "https://www.isric.org/explore/soilgrids"
      )
    };
  }
}

async function getSoil(latitude: number, longitude: number): Promise<SoilResult> {
  // Use the recommended official WCS service while ISRIC's beta REST API is paused.
  const soil = await getSoilCoverage(latitude, longitude);
  const count = Object.values(soil).filter(value=>value!==null).length;
  if (count > 0) return {soil, status:sourceStatus("soil","ISRIC SoilGrids",count===5?"available":"partial",count+" of 5 topsoil properties from official SoilGrids WCS raster cells (0–5 cm); modelled soil, not laboratory measurements.",null,"https://docs.isric.org/globaldata/soilgrids/wcs.html")};
  const fallback = await getSoilRest(latitude,longitude);
  if (fallback.status.status !== "unavailable") return fallback;
  return {soil,status:sourceStatus("soil","ISRIC SoilGrids","unavailable","Neither the official WCS raster service nor the REST service returned usable soil values. No substitute measurements are inserted.",null,"https://docs.isric.org/globaldata/soilgrids/")};
}

async function getSolar(latitude: number, longitude: number): Promise<SolarResult> {
  const now = new Date();
  const end = new Date(now.getTime() - 3 * DAY);
  const start = new Date(end.getTime() - 30 * DAY);
  const params = new URLSearchParams({
    parameters: "ALLSKY_SFC_SW_DWN",
    community: "AG",
    longitude: String(longitude),
    latitude: String(latitude),
    start: ymd(start).replaceAll("-", ""),
    end: ymd(end).replaceAll("-", ""),
    format: "JSON"
  });
  try {
    const data = await fetchJson<{
      properties?: { parameter?: { ALLSKY_SFC_SW_DWN?: Record<string, number> } };
    }>(POWER_URL + "?" + params.toString(), 15_000);
    const values = Object.entries(data.properties?.parameter?.ALLSKY_SFC_SW_DWN ?? {})
      .map(([date, value]) => ({ date, value: finite(value) }))
      .filter((entry): entry is { date: string; value: number } => entry.value !== null && entry.value > 0);
    const average = values.length
      ? Number((values.reduce((sum, entry) => sum + entry.value, 0) / values.length).toFixed(2))
      : null;
    return {
      solar: {
        averageKwhM2Day: average,
        startDate: values.length ? values[0].date : null,
        endDate: values.length ? values[values.length - 1].date : null,
        daysUsed: values.length
      },
      status: sourceStatus(
        "solar",
        "NASA POWER solar",
        average === null ? "unavailable" : "available",
        average === null
          ? "NASA POWER returned no valid daily solar-radiation values for this period."
          : "Mean daily all-sky shortwave radiation calculated from " + values.length + " valid NASA POWER observations.",
        values.length ? values[values.length - 1].date : null,
        "https://power.larc.nasa.gov/"
      )
    };
  } catch (error) {
    return {
      solar: { averageKwhM2Day: null, startDate: null, endDate: null, daysUsed: 0 },
      status: sourceStatus(
        "solar",
        "NASA POWER solar",
        "unavailable",
        error instanceof Error ? error.message : "NASA POWER could not be reached.",
        null,
        "https://power.larc.nasa.gov/"
      )
    };
  }
}

function scoreScan(
  ndvi: number | null,
  weather: WeatherResult,
  soil: FarmScan["soil"]
): FarmScan["scores"] {
  const growth = ndvi === null ? null : clamp(Math.round(((ndvi - 0.2) / 0.65) * 100), 5, 100);
  let water: number | null = null;
  if (weather.soilRoot !== null) {
    water = clamp(Math.round(weather.soilRoot * 250), 10, 100);
    if (weather.rainNext7dMm !== null && weather.rainNext7dMm > 40) water = Math.min(100, water + 10);
    if (weather.vpdKpa !== null && weather.vpdKpa > 2) water -= 10;
    water = clamp(water, 5, 100);
  }
  let climate: number | null = null;
  if (weather.temperatureMaxNext7dC !== null) {
    const heatDays = weather.heatwaveDaysNext7d ?? 0;
    climate = clamp(
      Math.round(100 - heatDays * 15 - Math.max(0, weather.temperatureMaxNext7dC - 38) * 3),
      5,
      100
    );
  }
  let nutrition: number | null = null;
  const nitrogen = soil.nitrogen?.value ?? null;
  const nitrogenUnit = (soil.nitrogen?.unit ?? "").toLowerCase();
  if (nitrogen !== null && (nitrogenUnit.includes("g/kg") || nitrogenUnit.includes("g kg"))) {
    const ph = soil.ph?.value ?? null;
    nutrition = clamp(
      30 + Math.round(nitrogen * 0.35) - (ph === null ? 0 : Math.round(Math.abs(ph - 6.5) * 8)),
      10,
      100
    );
  }
  let environmentalPressure: number | null = null;
  if (weather.temperatureMaxNext7dC !== null && weather.rainNext7dMm !== null) {
    environmentalPressure = 80;
    if (weather.temperatureMaxNext7dC > 32 && weather.rainNext7dMm > 20) environmentalPressure -= 20;
    if (weather.vpdKpa !== null && weather.vpdKpa < 0.6) environmentalPressure -= 10;
    environmentalPressure = clamp(environmentalPressure, 15, 100);
  }

  const components = [
    { value: growth, weight: 0.3 },
    { value: water, weight: 0.25 },
    { value: climate, weight: 0.2 },
    { value: nutrition, weight: 0.15 },
    { value: environmentalPressure, weight: 0.1 }
  ].filter((item): item is { value: number; weight: number } => item.value !== null);
  const totalWeight = components.reduce((sum, item) => sum + item.weight, 0);
  const farmHealth = components.length >= 3 && totalWeight > 0
    ? Math.round(components.reduce((sum, item) => sum + item.value * item.weight, 0) / totalWeight)
    : null;

  return {
    farmHealth,
    coverage: Math.round((components.length / 5) * 100),
    growth,
    water,
    climate,
    nutrition,
    environmentalPressure
  };
}

function buildBulletin(
  ndvi: NdviResult,
  weather: WeatherResult,
  soil: SoilResult,
  scores: FarmScan["scores"]
): FarmScan["bulletin"] {
  const latest = ndvi.series.length ? ndvi.series[ndvi.series.length - 1] : null;
  const previous = ndvi.series.length > 1 ? ndvi.series[ndvi.series.length - 2] : null;
  const difference = latest && previous ? latest.ndvi - previous.ndvi : null;
  const trend = difference === null ? "unknown" : difference > 0.03 ? "rising" : difference < -0.03 ? "falling" : "steady";
  const headline = scores.farmHealth === null
    ? "Not enough verified signals for an overall field score"
    : scores.farmHealth >= 80
      ? "The available field signals are broadly favourable"
      : scores.farmHealth >= 60
        ? "Mixed signals call for a closer field check"
        : "The available signals point to elevated field stress";

  const facts: string[] = [];
  if (latest) facts.push("The latest valid MODIS NDVI composite is " + latest.ndvi.toFixed(3) + " from " + latest.date + ".");
  if (weather.temperatureNowC !== null) facts.push("Open-Meteo reports " + weather.temperatureNowC.toFixed(1) + " °C at the latest current observation.");
  if (weather.temperatureMaxNext7dC !== null) facts.push("The forecast maximum over the next seven days is " + weather.temperatureMaxNext7dC.toFixed(1) + " °C.");
  if (weather.rainNext7dMm !== null) facts.push("Forecast precipitation over the next seven days totals " + weather.rainNext7dMm.toFixed(1) + " mm.");
  if (weather.soilRoot !== null) facts.push("Modelled 9–27 cm soil moisture is " + weather.soilRoot.toFixed(3) + " m³/m³.");
  if (soil.status.status === "unavailable") facts.push("Soil chemistry is not included because the SoilGrids feed did not return usable values.");
  const diagnosis = facts.length
    ? facts.join(" ") + " These are remote-sensing and modelled indicators, not direct field measurements."
    : "The connected public feeds did not return enough usable observations to describe this field. No field condition has been assumed.";

  const actionsToday: string[] = [];
  const actionsThisWeek: string[] = [];

  if (weather.temperatureMaxNext7dC !== null && weather.temperatureMaxNext7dC >= 40) {
    actionsToday.push("Review water availability and plan field checks around the forecast heat; do not rely on the forecast alone for irrigation timing.");
  }
  if (weather.soilRoot !== null && weather.soilRoot < 0.15) {
    actionsToday.push("Check root-zone moisture at representative points in the field before changing irrigation plans.");
  }
  if (weather.rainNext7dMm !== null && weather.rainNext7dMm > 40) {
    actionsToday.push("Check drainage and field access plans against the forecast rainfall.");
  }
  if (trend === "falling") {
    actionsToday.push("Walk representative crop zones and compare canopy condition with the falling satellite vegetation index.");
  }
  if (!actionsToday.length) {
    actionsToday.push("No threshold-based alert was triggered by the available feeds; use routine field scouting to verify crop conditions.");
  }

  if (trend !== "unknown") {
    actionsThisWeek.push("Compare the next MODIS composite with this reading; the product is a 16-day composite, not a live camera feed.");
  }
  if (soil.status.status !== "available") {
    actionsThisWeek.push("Use a current field soil test before making nutrient or pH corrections; this scan has no verified soil-chemistry result.");
  }
  if (weather.rainNext7dMm !== null && weather.rainNext7dMm > 20) {
    actionsThisWeek.push("Recheck the local forecast during the week; rainfall totals can change as new model runs arrive.");
  }
  if (!actionsThisWeek.length) {
    actionsThisWeek.push("Keep a field scouting record and rerun the scan when new satellite composites or forecast updates are available.");
  }

  return {
    headline,
    diagnosis,
    actionsToday,
    actionsThisWeek,
    yieldNote: "No yield estimate is produced. Satellite greenness, weather and gridded soil data alone are not enough to make a defensible field-level yield prediction.",
    method: "rules"
  };
}

export async function runFarmScan(input: Input): Promise<FarmScan> {
  const [ndvi, weather, soil, solar] = await Promise.all([
    getNdvi(input.latitude, input.longitude),
    getWeather(input.latitude, input.longitude),
    getSoil(input.latitude, input.longitude),
    getSolar(input.latitude, input.longitude)
  ]);

  const latest = ndvi.series.length ? ndvi.series[ndvi.series.length - 1] : null;
  const previous = ndvi.series.length > 1 ? ndvi.series[ndvi.series.length - 2] : null;
  const difference = latest && previous ? latest.ndvi - previous.ndvi : null;
  const trend = difference === null ? "unknown" : difference > 0.03 ? "rising" : difference < -0.03 ? "falling" : "steady";
  const scores = scoreScan(latest?.ndvi ?? null, weather, soil.soil);
  const risks = {
    heat: weather.temperatureMaxNext7dC === null ? null : clamp(Math.round((weather.temperatureMaxNext7dC - 32) * 12), 0, 100),
    drought: scores.water === null ? null : 100 - scores.water,
    humidWeatherDisease: scores.environmentalPressure === null ? null : 100 - scores.environmentalPressure,
    nutrient: scores.nutrition === null ? null : 100 - scores.nutrition,
    pestPresence: null
  };

  return {
    aiStatus: "not-configured",
    input: {
      latitude: input.latitude,
      longitude: input.longitude,
      crop: input.crop,
      plantingDate: input.plantingDate || null,
      areaAcres: input.areaAcres ?? null,
      variety: input.variety?.trim() || null,
      soilTexture: input.soilTexture || null,
      irrigationMethod: input.irrigationMethod || null
    },
    vegetation: {
      latest: latest?.ndvi ?? null,
      previous: previous?.ndvi ?? null,
      trend,
      latestDate: latest?.date ?? null,
      series: ndvi.series
    },
    weather: {
      temperatureNowC: weather.temperatureNowC,
      temperatureMaxNext7dC: weather.temperatureMaxNext7dC,
      rainPast24hMm: weather.rainPast24hMm,
      rainNext24hMm: weather.rainNext24hMm,
      rainNext7dMm: weather.rainNext7dMm,
      referenceEt0Next7dMm: weather.referenceEt0Next7dMm,
      vpdKpa: weather.vpdKpa,
      windKmh: weather.windKmh,
      soilSurface: weather.soilSurface,
      soilRoot: weather.soilRoot,
      heatwaveDaysNext7d: weather.heatwaveDaysNext7d,
      forecast: weather.forecast,
      observedAt: weather.observedAt
    },
    soil: soil.soil,
    solar: solar.solar,
    scores,
    risks,
    bulletin: buildBulletin(ndvi, weather, soil, scores),
    sources: [ndvi.status, weather.status, soil.status, solar.status],
    generatedAt: new Date().toISOString()
  };
}

export function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}
