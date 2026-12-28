const sourceRows = [
  {name:"Copernicus Sentinel-2 L2A",role:"Primary vegetation observation",resolution:"10 m red and near-infrared bands; 20 m scene-classification mask",cadence:"Acquisition-based; cloud and catalogue availability vary",method:"The server queries Earth Search STAC, samples red and NIR COG pixels, applies the published scale and offset, and computes NDVI. A 20 m Sen2Cor mask retains clear vegetation and bare-soil classes (4 and 5). For a user-drawn polygon, up to five in-boundary points are sampled and their median is reported.",limit:"Not live video. A polygon is user-drawn and is not a surveyed property boundary.",url:"https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a"},
  {name:"NASA MODIS MOD13Q1",role:"Vegetation fallback",resolution:"250 m",cadence:"16-day composite product",method:"Used only when Sentinel-2 produces no valid observation. NDVI is paired with the pixel-reliability band; only class 0 is retained. The fallback samples the selected coordinate, not the full boundary.",limit:"Much coarser than Sentinel-2 and not suitable for identifying small within-field patches.",url:"https://modis.ornl.gov/"},
  {name:"Open-Meteo Forecast API",role:"Weather and reference evapotranspiration",resolution:"Model grid cell",cadence:"Current model output, hourly series and up to seven forecast days",method:"Retrieves 2 m temperature, wind, hourly precipitation, vapour-pressure deficit, modelled soil moisture and daily precipitation, maximum temperature and FAO reference ET₀. Forecast totals are shown only when the required daily values are present.",limit:"Model output, not a field weather station or installed soil sensor. Forecasts change as model runs update.",url:"https://open-meteo.com/en/docs"},
  {name:"ISRIC SoilGrids v2.0",role:"Mapped topsoil context",resolution:"250 m global soil-property grids",cadence:"Static/modelled mapping; provider revisions vary",method:"Requests the official WCS GeoTIFF layers for pH, nitrogen, clay, sand and cation-exchange capacity at 0–5 cm. Published scaling factors are applied and pixels are checked for valid coverage.",limit:"A gridded prediction, not a sample collected from this farm. Missing properties remain unavailable; laboratory analysis is needed for field decisions.",url:"https://docs.isric.org/globaldata/soilgrids/wcs.html"},
  {name:"FAO WaPOR v3 L1-RSM-D",role:"Relative root-zone moisture context",resolution:"300 m global product",cadence:"Dekadal raster periods",method:"Reads the latest catalogue raster and samples the selected WGS84 coordinate. Published scale and offset are applied to obtain a normalized fraction between 0 and 1.",limit:"The fraction expresses position between modelled wilting point and field capacity. It is not volumetric water content, a probe reading or an irrigation prescription.",url:"https://www.fao.org/in-action/remote-sensing-for-water-productivity/wapor-data/en"},
  {name:"NASA POWER Agroclimatology",role:"Recent climate history and solar context",resolution:"Regional gridded data; not field-sensor resolution",cadence:"Daily values; FarmMind requests a recent historical window ending three days before the scan",method:"Requests daily temperature, precipitation, relative humidity, wind and all-sky surface shortwave radiation. Each parameter is range-checked before it is included.",limit:"Grid-cell estimates rather than a local weather-station record. Recent values can be revised.",url:"https://power.larc.nasa.gov/docs/services/api/"},
  {name:"PakDataHub (optional)",role:"Pakistan wholesale market reference",resolution:"Market-level reported prices",cadence:"Latest provider-published report; optional API key",method:"When PAKDATAHUB_API_KEY is configured, the server requests crop and market records, validates dates and positive price values, and labels the provider.",limit:"Not a farm-gate offer, guaranteed selling price or price forecast. Without a key or matching record, FarmMind shows the official market-information links instead.",url:"https://pakdatahub.com/docs/api-agri"}
] as const;

export default function ResearchMethodology(){
 return <div className="research-methodology">
  <section className="research-lead">
   <div className="eyebrow">TECHNICAL NOTE / DATA AND METHODS</div>
   <h2>A traceable field-screening workflow.</h2>
   <p>FarmMind combines public earth-observation, weather, soil and agroclimate sources around a user-selected coordinate. It reports the source, spatial scale, observation date and limitations alongside each result. It is a screening and record-keeping tool, not a validated crop-diagnosis system.</p>
   <div className="research-lead-meta"><span>Deterministic scan pipeline</span><span>Source-linked observations</span><span>Missing values stay missing</span></div>
  </section>
  <section className="research-block" aria-labelledby="research-sources">
   <div className="research-block-heading"><div><span className="eyebrow">01 / SOURCE REGISTER</span><h3 id="research-sources">Where the data comes from.</h3></div><p>Sources are queried on demand or read from their public catalogues. Availability is not guaranteed.</p></div>
   <div className="research-source-list">
    {sourceRows.map((source,index)=><article className="research-source" key={source.name}>
     <div className="research-source-index">{String(index+1).padStart(2,"0")}</div>
     <div className="research-source-body">
      <div className="research-source-title"><h4>{source.name}</h4><span>{source.role}</span></div>
      <div className="research-source-meta"><span><strong>Spatial scale</strong>{source.resolution}</span><span><strong>Time scale</strong>{source.cadence}</span></div>
      <p>{source.method}</p><p className="research-limit"><strong>Interpretation limit</strong> {source.limit}</p>
      <a href={source.url} target="_blank" rel="noreferrer">Provider documentation ↗</a>
     </div>
    </article>)}
   </div>
  </section>
  <section className="research-block" aria-labelledby="research-method">
   <div className="research-block-heading"><div><span className="eyebrow">02 / CALCULATION</span><h3 id="research-method">What FarmMind calculates.</h3></div><p>Calculations are explicit and intentionally limited to what the inputs support.</p></div>
   <div className="research-method-grid">
    <article><span>VEGETATION</span><h4>Normalized Difference Vegetation Index</h4><code>NDVI = (NIR − Red) / (NIR + Red)</code><p>Computed from valid, scaled Sentinel-2 reflectance samples or quality-screened MODIS values. The trend compares the two latest valid observations only when they are no more than 32 days apart; a change greater than 0.03 is labelled rising or falling. This is not a crop-health diagnosis.</p></article>
    <article><span>WATER SCENARIO</span><h4>Reference ET and crop coefficient</h4><code>ETc = ET₀ × Kc</code><p>ET₀ is the forecast reference evapotranspiration. Kc must be entered by the user or their agronomist; FarmMind does not assume a coefficient. Optional effective rainfall reduces the displayed ET-minus-rain depth. The volume is gross crop ET over the entered area, not a net irrigation prescription.</p></article>
    <article><span>CROP STAGE</span><h4>Broad days-after-planting window</h4><code>Days = scan date − planting date</code><p>Annual-crop stages are broad calendar windows from the recorded sowing or transplanting date. Variety, temperature and management can shift development, so farmers are asked to confirm the observed stage. Orchard stages are confirmed manually.</p></article>
    <article><span>DATA COVERAGE</span><h4>Feed availability, not confidence</h4><code>Available or partial feeds / 5</code><p>The coverage percentage counts the five main scan source groups marked available or partial. It is not an accuracy score, percentage of the field observed, crop-health score or measure of confidence.</p></article>
   </div>
  </section>
  <section className="research-block" aria-labelledby="research-geometry">
   <div className="research-block-heading"><div><span className="eyebrow">03 / SPATIAL MODEL</span><h3 id="research-geometry">A field boundary is not every source's footprint.</h3></div></div>
   <div className="research-callout"><p>The selected latitude and longitude are used for weather, SoilGrids, NASA POWER and WaPOR lookups. A user-drawn polygon is validated and used to choose up to five Sentinel-2 sample points; it is not independently surveyed or verified. The MODIS fallback uses the selected coordinate only. Do not interpret a point or coarse grid-cell value as a measurement of every part of a field.</p></div>
  </section>
  <section className="research-block" aria-labelledby="research-data">
   <div className="research-block-heading"><div><span className="eyebrow">04 / REPORT SEMANTICS</span><h3 id="research-data">How to read a report.</h3></div></div>
   <div className="research-definitions">
    <div><strong>Generated at</strong><p>When FarmMind assembled the report. It is not the observation time for every provider.</p></div>
    <div><strong>Latest observation</strong><p>The date supplied by the source for that measurement or raster period. A forecast has a forecast horizon, not a past observation date.</p></div>
    <div><strong>Available / partial / unavailable</strong><p>Whether a source returned usable fields. Partial means some requested values were missing. Unavailable values remain null.</p></div>
    <div><strong>Modelled / mapped</strong><p>Provider estimates for a grid cell. These are not direct measurements collected on the user's farm.</p></div>
    <div><strong>Farmer journal</strong><p>Notes and checklists are user-entered records. They are not verified by FarmMind or inferred from satellite imagery.</p></div>
    <div><strong>Historical comparison</strong><p>Only manually saved scans are compared. There is no automatic background monitoring or invented historical series.</p></div>
   </div>
  </section>
  <section className="research-block" aria-labelledby="research-limitations">
   <div className="research-block-heading"><div><span className="eyebrow">05 / LIMITATIONS</span><h3 id="research-limitations">What the system does not claim.</h3></div></div>
   <ul className="research-limit-list">
    <li>It does not diagnose pests, diseases or nutrient deficiencies from satellite data.</li>
    <li>It does not produce a yield forecast, crop-health score or automated fertiliser or pesticide prescription.</li>
    <li>It does not replace a soil laboratory, field inspection, local extension service or qualified agronomist.</li>
    <li>It does not provide live satellite video. Cloud cover, revisit timing and data publication affect acquisition dates.</li>
    <li>It does not continuously track device location. GPS is requested only after the user presses the location control.</li>
    <li>Optional photo review sends a submitted image to the configured AI provider for cautious visual observations. It is not a confirmed diagnosis.</li>
    <li>Optional cloud archives are manual. Local records remain on the browser unless a user exports or uploads a backup.</li>
   </ul>
  </section>
  <section className="research-block" aria-labelledby="research-references">
   <div className="research-block-heading"><div><span className="eyebrow">06 / REFERENCE MATERIAL</span><h3 id="research-references">Methods and crop references.</h3></div></div>
   <div className="research-reference-grid">
    <a href="https://documentation.dataspace.copernicus.eu/Data/SentinelMissions/Sentinel2.html" target="_blank" rel="noreferrer"><strong>Copernicus Sentinel-2</strong><span>Mission and Level-2A product documentation</span></a>
    <a href="https://docs.sentinel-hub.com/api/latest/data/sentinel-2-l2a/" target="_blank" rel="noreferrer"><strong>Sentinel-2 L2A bands and SCL</strong><span>Band definitions and scene-classification values</span></a>
    <a href="https://www.fao.org/4/x0490e/x0490e0b.htm" target="_blank" rel="noreferrer"><strong>FAO-56</strong><span>Reference evapotranspiration and crop coefficients</span></a>
    <a href="https://agripunjab.gov.pk/crop-production" target="_blank" rel="noreferrer"><strong>Punjab Agriculture Department</strong><span>Crop production and extension resources</span></a>
    <a href="https://www.fao.org/4/s2022e/s2022e07.htm" target="_blank" rel="noreferrer"><strong>FAO crop water needs</strong><span>Crop water requirements and growth-stage context</span></a>
    <a href="https://www.ofwm.agripunjab.gov.pk/system/files/Spatial%20Distribution%20of%20Reference%20ET%20in%20the%20Indus%20Basin%20-%20IMWI%20WP-24.pdf" target="_blank" rel="noreferrer"><strong>IWMI / Indus Basin study</strong><span>Pakistan-focused reference ET research</span></a>
   </div>
  </section>
  <div className="research-bottom-links"><a href="https://github.com/lockasumsahm/FarmMind/blob/main/DATA_DICTIONARY.md" target="_blank" rel="noreferrer">Technical data dictionary ↗</a><a href="https://github.com/lockasumsahm/FarmMind" target="_blank" rel="noreferrer">Source code and automated tests ↗</a></div>
 </div>;
}
