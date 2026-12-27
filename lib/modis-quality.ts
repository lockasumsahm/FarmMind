export type ModisSubsetRow = { calendar_date?: string; band?:string; data?: Array<number | string | null> };

function sampleNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

export function qualityScreenModisNdvi(
  ndviRows: ModisSubsetRow[],
  reliabilityRows: ModisSubsetRow[],
  scale = 0.0001
): { series: Array<{date:string;ndvi:number}>; rejected:number; missingQuality:number } {
  const reliability = new Map<string, number>();
  for (const row of reliabilityRows) {
    const date = row.calendar_date ?? "";
    const value = sampleNumber(row.data?.[0]);
    if (/^\d{4}-\d{2}-\d{2}$/.test(date) && value !== null) reliability.set(date, value);
  }
  const series: Array<{date:string;ndvi:number}> = [];
  let rejected = 0;
  let missingQuality = 0;
  for (const row of ndviRows) {
    const date = row.calendar_date ?? "";
    const raw = sampleNumber(row.data?.[0]);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || raw === null) {
      rejected += 1;
      continue;
    }
    const qa = reliability.get(date);
    if (qa === undefined) {
      missingQuality += 1;
      continue;
    }
    // MOD13Q1 pixel reliability: 0 = good; 1 = marginal; 2 = snow/ice; 3 = cloudy.
    // Keep only good-quality observations; do not interpret marginal/cloudy values as crop change.
    if (qa !== 0) {
      rejected += 1;
      continue;
    }
    const ndvi = raw * scale;
    if (!Number.isFinite(ndvi) || ndvi < -0.2 || ndvi > 1) {
      rejected += 1;
      continue;
    }
    series.push({date,ndvi});
  }
  series.sort((a,b)=>a.date.localeCompare(b.date));
  return {series,rejected,missingQuality};
}
