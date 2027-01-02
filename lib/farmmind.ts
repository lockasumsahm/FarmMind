import { planWalk, type WalkStop } from "@/lib/walk";
import { getSentinelNdvi, getFieldSamplePoints, type Pixel } from "@/lib/sentinel-ndvi";
import { getWaporRsm } from "@/lib/wapor";
import { getSoilCoverage } from "@/lib/soil-coverage";
import { qualityScreenModisNdvi, type ModisSubsetRow } from "@/lib/modis-quality";
export type SourceStatus = {
  id: "ndvi" | "weather" | "soil" | "solar" | "wapor";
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
    boundary: Array<{lat:number;lon:number}> | null;
  };
  walk?: WalkStop[];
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
    timeStandard?: "LST";
    averageKwhM2Day: number | null;
    startDate: string | null;
    endDate: string | null;
    daysUsed: number;
  };
  climateHistory: Array<{date:string;meanC:number|null;maxC:number|null;minC:number|null;rainMm:number|null;humidityPct:number|null;windMps:number|null;solarKwhM2Day:number|null}>;
  wapor: {relativeSoilMoistureFraction:number|null;relativeSoilMoisturePercent:number|null;date:string|null;updatedAt:string|null;resolutionM:number};
  dataCoverage: { availableSources:number; totalSources:number; percent:number };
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
  boundary?: Array<{lat:number;lon:number}> | null;
};

type NdviResult = {
  pixels?: Pixel[];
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
  history: FarmScan["climateHistory"];
  status: SourceStatus;
};

type WaporResult = {
  fraction:number|null;
  percent:number|null;
  date:string|null;
  updatedAt:string|null;
  status:SourceStatus;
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

async function fetchJson<T>(url: string, timeoutMs: number, revalidateSeconds = 0): Promise<T> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const init: RequestInit & { next?: { revalidate: number } } = {
      signal: controller.signal,
      headers: { Accept: "application/json" }
    };
    if (revalidateSeconds > 0) init.next = { revalidate: revalidateSeconds };
    else init.cache = "no-store";
    const response = await fetch(url, init);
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

async function getModisNdvi(latitude: number, longitude: number): Promise<NdviResult> {
  const now = new Date();
  const start = new Date(now.getTime() - 96 * DAY);
  const datesUrl = MODIS_URL.replace(/\/subset$/, "/dates") + "?" + new URLSearchParams({
    latitude: String(latitude), longitude: String(longitude)
  }).toString();
  try {
    let dates: { dates?: Array<{ modis_date?: string; calendar_date?: string }> };
    try { dates = await fetchJson<{ dates?: Array<{ modis_date?: string; calendar_date?: string }> }>(datesUrl, 8_000, 21_600); }
    catch(error) { return {series:[],status:sourceStatus("ndvi","NASA MODIS NDVI","unavailable","NASA MODIS acquisition-date lookup failed: "+(error instanceof Error?error.message:"unknown provider error"),null,"https://modis.ornl.gov/")}; }
    const available = (dates.dates ?? [])
      .filter(row => typeof row.modis_date === "string" && /^A\d{7}$/.test(row.modis_date)
        && typeof row.calendar_date === "string" && row.calendar_date >= ymd(start) && row.calendar_date <= ymd(now))
      .sort((a,b) => a.calendar_date!.localeCompare(b.calendar_date!))
      .slice(-5);
    if (!available.length) {
      return {series:[],status:sourceStatus("ndvi","NASA MODIS NDVI","unavailable","No published MODIS acquisition dates in the selected 96-day window.",null,"https://modis.ornl.gov/")};
    }
    // ORNL returns every product band when the band parameter is omitted.
    // One all-band request keeps NDVI and pixel-reliability QA on the same dates.
    const params = new URLSearchParams({
      latitude:String(latitude),longitude:String(longitude),
      startDate:available[0].modis_date!,endDate:available[available.length-1].modis_date!,
      kmAboveBelow:"0",kmLeftRight:"0"
    });
    let data: {subset?:ModisSubsetRow[]};
    try { data=await fetchJson<{subset?:ModisSubsetRow[]}>(MODIS_URL+"?"+params.toString(),12_000,21_600); }
    catch(error) { return {series:[],status:sourceStatus("ndvi","NASA MODIS NDVI","unavailable","NASA MODIS all-band subset failed: "+(error instanceof Error?error.message:"unknown provider error"),null,"https://modis.ornl.gov/")}; }
    const all=data.subset??[];
    const ndviRows=all.filter(row=>row.band==="250m_16_days_NDVI");
    const qaRows=all.filter(row=>row.band==="250m_16_days_pixel_reliability");
    const screened=qualityScreenModisNdvi(ndviRows,qaRows,0.0001);
    const series=screened.series;
    const latest=series.length?series[series.length-1].date:null;
    const ageDays=latest?Math.floor((Date.parse(ymd(now)+"T00:00:00Z")-Date.parse(latest+"T00:00:00Z"))/DAY):null;
    const status:SourceStatus["status"]=!series.length?"unavailable":ageDays!==null&&ageDays>40?"partial":"available";
    const detail=series.length
      ?series.length+" good-quality 250 m, 16-day MOD13Q1 observations returned from one all-band response (the latest five acquisitions in the 96-day window). Only pixel-reliability class 0 is retained; "+screened.rejected+" poor/invalid samples rejected and "+screened.missingQuality+" samples omitted because QA metadata was missing."+ (ageDays!==null?" Latest retained composite is "+ageDays+" days old.":"")
      :"No good-quality MODIS pixel was available. Cloudy, marginal, snow/ice, invalid and missing-quality samples are not used.";
    return {series,status:sourceStatus("ndvi","NASA MODIS NDVI",status,detail,latest,"https://modis.ornl.gov/")};
  } catch(error) {
    return {series:[],status:sourceStatus("ndvi","NASA MODIS NDVI","unavailable",error instanceof Error?error.message:"NASA MODIS NDVI and quality data could not be reached. No unfiltered values are substituted.",null,"https://modis.ornl.gov/")};
  }
}


async function getNdvi(latitude:number,longitude:number,boundary?:Array<{lat:number;lon:number}>|null):Promise<NdviResult> {
  const sentinel=await getSentinelNdvi(latitude,longitude,boundary);
  if(sentinel.series.length){
    return {
      pixels:sentinel.pixels,
      series:sentinel.series,
      status:sourceStatus("ndvi","Sentinel-2 L2A NDVI (10 m)",sentinel.status,sentinel.detail,sentinel.latestDate,"https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a")
    };
  }
  const modis=await getModisNdvi(latitude,longitude);
  if(modis.series.length){
    return {
      series:modis.series,
      status:sourceStatus("ndvi","NASA MODIS NDVI fallback (250 m)",modis.status.status,
        "Sentinel-2 field sampling was unavailable: "+sentinel.detail+" MODIS fallback uses only the selected coordinate: "+modis.status.detail,
        modis.status.dataAsOf,"https://modis.ornl.gov/")
    };
  }
  return {
    series:[],
    status:sourceStatus("ndvi","Satellite vegetation index","unavailable",
      "Sentinel-2: "+sentinel.detail+" MODIS fallback: "+modis.status.detail,
      null,"https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a")
  };
}


async function getWeather(latitude: number, longitude: number): Promise<WeatherResult> {
  const params = new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude),
    current: "temperature_2m,wind_speed_10m",
    hourly: "precipitation,vapour_pressure_deficit,soil_moisture_0_to_1cm,soil_moisture_9_to_27cm",
    daily: "temperature_2m_max,precipitation_sum,et0_fao_evapotranspiration",
    past_days: "2",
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
    }>(WEATHER_URL + "?" + params.toString(), 12_000, 900);

    const now = Date.now();
    const hourly = data.hourly ?? {};
    const times = hourly.time ?? [];
    const hour = 3_600_000;
    const lastCompleteHour = Math.floor(now / hour) * hour;
    const parseUtc = (value?: string) => {
      if (!value || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}Z?$/.test(value)) return NaN;
      const stamp = Date.parse(value.replace(/Z?$/, "Z"));
      return Number.isFinite(stamp) && new Date(stamp).toISOString().slice(0,16) === value.slice(0,16) ? stamp : NaN;
    };
    const valid = (value: unknown, min: number, max: number) => {
      const n = finite(value);
      return n !== null && n >= min && n <= max ? n : null;
    };
    // An ambiguous timestamp must never replace a missing observation.
    const hours = new Map<number, number | null>();
    times.forEach((time, i) => {
      const stamp = parseUtc(time);
      if (stamp % hour === 0) hours.set(stamp, hours.has(stamp) ? null : i);
    });
    const latestHourlyValue = (values: number[] | undefined, max: number) => {
      for (let stamp = lastCompleteHour; stamp >= now - 4 * hour; stamp -= hour) {
        const index = hours.get(stamp);
        if (index == null) continue;
        const value = valid(values?.[index], 0, max);
        if (value !== null) return { value, time: times[index] };
      }
      return { value: null, time: null };
    };
    // Open-Meteo timestamps precipitation at the END of the preceding hour.
    const sumWindow = (from: number) => {
      let sum = 0;
      for (let i = 1; i <= 24; i++) {
        const index = hours.get(from + i * hour);
        if (index == null) return null;
        const value = valid(hourly.precipitation?.[index], 0, 1000);
        if (value === null) return null;
        sum += value;
      }
      return Number(sum.toFixed(1));
    };
    const daily = data.daily ?? {};
    const dates = daily.time ?? [];
    const forecast: WeatherResult["forecast"] = [];
    for (let i = 0; i < 7; i++) {
      const date = ymd(new Date(now + i * DAY));
      const index = dates.indexOf(date);
      if (index < 0 || index !== dates.lastIndexOf(date)) continue;
      forecast.push({
        date,
        maxC: valid(daily.temperature_2m_max?.[index], -100, 70),
        rainMm: valid(daily.precipitation_sum?.[index], 0, 3000),
        et0Mm: valid(daily.et0_fao_evapotranspiration?.[index], 0, 100)
      });
    }
    const maxValues = forecast.flatMap(day => day.maxC ?? []);
    const rainValues = forecast.flatMap(day => day.rainMm ?? []);
    const et0Values = forecast.flatMap(day => day.et0Mm ?? []);
    const hasFullSevenDayMax = maxValues.length === 7;
    const hasFullSevenDayRain = rainValues.length === 7;
    const hasFullSevenDayEt0 = et0Values.length === 7;
    const age = now - parseUtc(data.current?.time);
    const current = age >= 0 && age <= 2 * hour ? data.current : undefined;
    const temperatureNowC = valid(current?.temperature_2m, -100, 70);
    const windKmh = valid(current?.wind_speed_10m, 0, 500);
    const rainPast24hMm = sumWindow(lastCompleteHour - DAY);
    const rainNext24hMm = sumWindow(lastCompleteHour);
    const rainNext7dMm = hasFullSevenDayRain ? Number(rainValues.reduce((sum, value) => sum + value, 0).toFixed(1)) : null;
    const referenceEt0Next7dMm = hasFullSevenDayEt0 ? Number(et0Values.reduce((sum, value) => sum + value, 0).toFixed(1)) : null;
    const temperatureMaxNext7dC = hasFullSevenDayMax ? Math.max(...maxValues) : null;
    const heatwaveDaysNext7d = hasFullSevenDayMax
      ? maxValues.filter((value) => value >= 40).length
      : null;
    const vpdSample = latestHourlyValue(hourly.vapour_pressure_deficit, 40);
    const surfaceSample = latestHourlyValue(hourly.soil_moisture_0_to_1cm, 1);
    const rootSample = latestHourlyValue(hourly.soil_moisture_9_to_27cm, 1);
    const vpdKpa = vpdSample.value;
    const soilSurface = surfaceSample.value;
    const soilRoot = rootSample.value;
    const observedAt = (temperatureNowC !== null || windKmh !== null ? current?.time : null) ?? rootSample.time ?? vpdSample.time ?? surfaceSample.time;
    const metrics = [
      windKmh, rainPast24hMm, rainNext24hMm, soilSurface,
      temperatureNowC,
      temperatureMaxNext7dC,
      rainNext7dMm,
      referenceEt0Next7dMm,
      vpdKpa,
      soilRoot
    ];
    const availableCount = metrics.filter(value => value !== null).length;
    const status: SourceStatus["status"] = availableCount === metrics.length ? "available" : availableCount > 0 || maxValues.length + rainValues.length + et0Values.length > 0 ? "partial" : "unavailable";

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
          : "Open-Meteo model data. Daily totals use UTC days beginning today. Rain windows meet at the most recent whole UTC hour. Missing or invalid readings are excluded.",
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

    const maximum = new Map([["phh2o",14],["nitrogen",100],["clay",100],["sand",100],["cec",200]]);
    const mapped: Record<string, SoilValue | null> = {};
    for (const layer of data.properties?.layers ?? []) {
      const raw = layer.depths?.[0]?.values?.mean;
      const factor = finite(layer.unit_measure?.d_factor);
      const value = typeof raw === "number" && Number.isFinite(raw) && factor !== null && factor > 0 ? raw / factor : null;
      const limit = maximum.get(layer.name ?? "");
      if (limit === undefined) continue;
      mapped[String(layer.name)] = value !== null && value >= 0 && value <= limit && !(layer.name === "phh2o" && value === 0)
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

async function getWapor(latitude:number,longitude:number):Promise<WaporResult> {
  const result=await getWaporRsm(latitude,longitude);
  return {
    fraction:result.fraction,
    percent:result.percent,
    date:result.date,
    updatedAt:result.updatedAt,
    status:sourceStatus("wapor","FAO WaPOR relative root-zone soil moisture",result.status,result.detail,result.date,"https://www.fao.org/in-action/remote-sensing-for-water-productivity/wapor-data/en")
  };
}

async function getSolar(latitude: number, longitude: number): Promise<SolarResult> {
  const now = new Date();
  const end = new Date(now.getTime() - 3 * DAY);
  const start = new Date(end.getTime() - 30 * DAY);
  const params = new URLSearchParams({
    parameters: "T2M,T2M_MAX,T2M_MIN,PRECTOTCORR,RH2M,WS2M,ALLSKY_SFC_SW_DWN",
    community: "AG",
    longitude: String(longitude),
    latitude: String(latitude),
    start: ymd(start).replaceAll("-", ""),
    end: ymd(end).replaceAll("-", ""),
    "time-standard":"LST",
    format: "JSON"
  });
  const empty = {averageKwhM2Day:null,startDate:null,endDate:null,daysUsed:0};
  try {
    const data = await fetchJson<{
      header?: { time_standard?: string; fill_value?: number };
      parameters?: Record<string,{units?: string}>;
      properties?: { parameter?: Record<string,Record<string,number>> };
    }>(POWER_URL + "?" + params.toString(), 15_000, 21_600);
    if (data.header?.time_standard !== "LST") throw new Error("Unexpected NASA POWER time standard.");
    const values = data.properties?.parameter ?? {};
    const units = data.parameters?.ALLSKY_SFC_SW_DWN?.units;
    const divisor = units === "MJ/m^2/day" ? 3.6 : units === "kW-hr/m^2/day" || units === "kWh/m^2/day" ? 1 : null;
    const inRange = (key:string,min:number,max:number) => {
      const raw = values[key] ?? {};
      return (date:string):number|null => {
        const value = finite(raw[date]);
        return value !== null && value !== data.header?.fill_value && value >= min && value <= max ? value : null;
      };
    };
    const getMean=inRange("T2M",-80,65), getMax=inRange("T2M_MAX",-80,70), getMin=inRange("T2M_MIN",-90,65);
    const getRain=inRange("PRECTOTCORR",0,2000), getHumidity=inRange("RH2M",0,100);
    const getWind=inRange("WS2M",0,100), getSolar=inRange("ALLSKY_SFC_SW_DWN",0,60);
    const dates = Array.from({length:31}, (_, i) => ymd(new Date(start.getTime()+i*DAY)).replaceAll("-", ""));
    const solarReading = (date: string) => {
      const raw = getSolar(date);
      if (raw === null || divisor === null || raw / divisor > 17) return null;
      return raw / divisor;
    };
    const history = dates.map(date=>({
      date:date.slice(0,4)+"-"+date.slice(4,6)+"-"+date.slice(6,8),
      meanC:getMean(date),maxC:getMax(date),minC:getMin(date),rainMm:getRain(date),
      humidityPct:getHumidity(date),windMps:getWind(date),solarKwhM2Day:solarReading(date)
    })).filter(row=>Object.values(row).slice(1).some(value=>value!==null));
    const solarValues=history.map(row=>row.solarKwhM2Day).filter((value):value is number=>value!==null);
    const average=solarValues.length?Number((solarValues.reduce((sum,value)=>sum+value,0)/solarValues.length).toFixed(2)):null;
    const count=history.reduce((sum,row)=>sum+Object.values(row).slice(1).filter(value=>value!==null).length,0);
    const status:SourceStatus["status"]=count===dates.length*7?"available":count>0?"partial":"unavailable";
    const solar={
      timeStandard:"LST" as const,
      averageKwhM2Day:average,
      startDate:solarValues.length?history.find(row=>row.solarKwhM2Day!==null)?.date??null:null,
      endDate:solarValues.length?[...history].reverse().find(row=>row.solarKwhM2Day!==null)?.date??null:null,
      daysUsed:solarValues.length
    };
    return {
      solar,history,
      status:sourceStatus("solar","NASA POWER agroclimatology",status,
        status==="unavailable"?"NASA POWER returned no valid daily agroclimatology values for this date window."
          :"Daily gridded estimates for "+history.length+" of 31 local solar days. Valid solar radiation on "+solarValues.length+" days (kWh/m²/day). Recent values may be revised.",
        history.length?history[history.length-1].date:null,"https://power.larc.nasa.gov/")
    };
  } catch(error) {
    return {
      solar:empty,history:[],
      status:sourceStatus("solar","NASA POWER agroclimatology","unavailable",
        error instanceof Error?error.message:"NASA POWER could not be reached.",null,"https://power.larc.nasa.gov/")
    };
  }
}

function calculateNdviTrend(series: Array<{date:string;ndvi:number}>): "rising"|"falling"|"steady"|"unknown" {
  if(series.length<2) return "unknown";
  const latest=series[series.length-1],previous=series[series.length-2];
  const elapsed=(Date.parse(latest.date+"T00:00:00Z")-Date.parse(previous.date+"T00:00:00Z"))/DAY;
  if(!Number.isFinite(elapsed)||elapsed<=0||elapsed>32) return "unknown";
  const difference=latest.ndvi-previous.ndvi;
  return difference>0.03?"rising":difference< -0.03?"falling":"steady";
}

function buildBulletin(
  ndvi: NdviResult,
  weather: WeatherResult,
  soil: SoilResult,
  wapor: WaporResult
): FarmScan["bulletin"] {
  const latest = ndvi.series.length ? ndvi.series[ndvi.series.length - 1] : null;
  const trend = calculateNdviTrend(ndvi.series);
  const headline = latest || weather.status.status !== "unavailable" || soil.status.status !== "unavailable"
    ? "Source data is ready for field review"
    : "The connected public feeds returned limited usable data";

  const facts: string[] = [];
  if (latest) facts.push( "The latest quality-screened NDVI from " + ndvi.status.name + " is " + latest.ndvi.toFixed(3) + " on " + latest.date + ".");
  if (weather.temperatureNowC !== null) facts.push("Open-Meteo current model output is " + weather.temperatureNowC.toFixed(1) + " °C; this is not a farm weather-station reading.");
  if (weather.temperatureMaxNext7dC !== null) facts.push("The forecast maximum over the next seven days is " + weather.temperatureMaxNext7dC.toFixed(1) + " °C.");
  if (weather.rainNext7dMm !== null) facts.push("Forecast precipitation over the next seven days totals " + weather.rainNext7dMm.toFixed(1) + " mm.");
  if (weather.soilRoot !== null) facts.push("Modelled 9–27 cm soil moisture is " + weather.soilRoot.toFixed(3) + " m³/m³.");
  if (wapor.fraction !== null && wapor.percent !== null && wapor.date) facts.push("FAO WaPOR estimates relative root-zone moisture at " + wapor.percent.toFixed(1) + "% of the modelled wilting-point-to-field-capacity interval for the dekad beginning " + wapor.date + ". This is not volumetric soil water content.");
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
    actionsToday.push(latest||weather.status.status!=="unavailable"||soil.status.status!=="unavailable"||wapor.status.status!=="unavailable"?"No threshold-based alert was triggered by the available feeds; use routine field scouting to verify crop conditions.":"The available data cannot establish field conditions. Inspect your crop directly and try a new scan later.");
  }

  if (trend !== "unknown") {
    actionsThisWeek.push("Compare the next quality-screened satellite observation with this reading; satellite indices are not live camera feeds.");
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

// Keep slow remote raster reads from exhausting the client’s 55-second timeout.
// Individual HTTP and pixel requests also enforce their own abort signals.
async function rasterResult<T>(work: Promise<T>, fallback: T, ms = 45_000): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const deadline = new Promise<T>(resolve => { timer = setTimeout(() => resolve(fallback), ms); });
    return await Promise.race([work, deadline]);
  } catch {
    return fallback;
  } finally {
    clearTimeout(timer);
  }
}

export async function runFarmScan(input: Input): Promise<FarmScan> {
  const [ndvi, weather, soil, solar, wapor] = await Promise.all([
    rasterResult<NdviResult>(getNdvi(input.latitude, input.longitude,input.boundary), {
      series: [], status: sourceStatus("ndvi","Satellite vegetation index","unavailable",
        "Vegetation sampling failed or timed out.",null,"https://earth-search.aws.element84.com/")
    }),
    getWeather(input.latitude, input.longitude),
    getSoil(input.latitude, input.longitude),
    getSolar(input.latitude, input.longitude),
    rasterResult<WaporResult>(getWapor(input.latitude, input.longitude), {
      fraction:null, percent:null, date:null, updatedAt:null,
      status:sourceStatus("wapor","FAO WaPOR","unavailable","WaPOR sampling failed or timed out.",null,"https://www.fao.org/in-action/remote-sensing-for-water-productivity/wapor-data/en")
    })
  ]);

  const latest = ndvi.series.length ? ndvi.series[ndvi.series.length - 1] : null;
  const previous = ndvi.series.length > 1 ? ndvi.series[ndvi.series.length - 2] : null;
  const trend = calculateNdviTrend(ndvi.series);
  const sources = [ndvi.status, weather.status, soil.status, solar.status, wapor.status];
  const availableSources = sources.filter(source=>source.status!=="unavailable").length;
  const dataCoverage = {
    availableSources,
    totalSources:sources.length,
    percent:Math.round(availableSources/sources.length*100)
  };

  return {
    walk: input.boundary?.length ? planWalk(
      getFieldSamplePoints(input.latitude,input.longitude,input.boundary), ndvi.pixels ?? [], latest?.date ?? null
    ) : [],
    aiStatus: "not-configured",
    input: {
      latitude: input.latitude,
      longitude: input.longitude,
      crop: input.crop,
      plantingDate: input.plantingDate || null,
      areaAcres: input.areaAcres ?? null,
      variety: input.variety?.trim() || null,
      soilTexture: input.soilTexture || null,
      irrigationMethod: input.irrigationMethod || null,
      boundary: input.boundary && input.boundary.length>=3 ? input.boundary : null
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
    climateHistory: solar.history,
    wapor:{relativeSoilMoistureFraction:wapor.fraction,relativeSoilMoisturePercent:wapor.percent,date:wapor.date,updatedAt:wapor.updatedAt,resolutionM:300},
    dataCoverage,
    bulletin: buildBulletin(ndvi, weather, soil, wapor),
    sources,
    generatedAt: new Date().toISOString()
  };
}

export function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}
