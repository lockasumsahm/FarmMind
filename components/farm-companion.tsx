"use client";

import { useEffect, useState } from "react";
import { getCropProfile } from "@/lib/crop-intelligence";
import { FIELD_BOOK_KEY,readFieldBook,saveFieldBook,removeFieldBook } from "@/lib/cloud-records";
import {
  AlertCircle,
  ArrowRight,
  Camera,
  CheckCircle2,
  Cloud,
  ExternalLink,
  ImagePlus,
  LoaderCircle,
  Satellite,
  ShieldCheck,
  Sparkles,
  Upload,
  X
} from "lucide-react";

type SatelliteScene = {
  id: string;
  date: string | null;
  cloudCover: number | null;
  platform: string;
  collection: string;
  resolutionM: number | null;
  previewUrl: string;
  sceneUrl: string | null;
};

type PhotoReview = {
  observations: string[];
  possibleExplanations: string[];
  checks: string[];
  limitations: string;
  reviewedAt: string;
  method: string;
  stored: false;
};

type SavedField = {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  crop: string;
  savedAt: string;
  variety?: string;
  soilTexture?: string;
  irrigationMethod?: string;
  plantingDate?: string;
  areaAcres?: number | null;
};

type Props = {
  view?: "fieldbook" | "satellite" | "photo" | "all";
  latitude: number | null;
  longitude: number | null;
  crop: string;
  placeLabel: string;
  variety: string;
  soilTexture: string;
  irrigationMethod: string;
  plantingDate: string;
  areaAcres: string;
  onSelectField: (field: SavedField) => void;
};

function formatDate(value: string | null) {
  if (!value) return "Date unavailable";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date unavailable";
  return new Intl.DateTimeFormat("en", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC"
  }).format(date);
}

export default function FarmCompanion({ view = "all", latitude, longitude, crop, placeLabel, variety, soilTexture, irrigationMethod, plantingDate, areaAcres, onSelectField }: Props) {
  const [scenes, setScenes] = useState<SatelliteScene[]>([]);
  const [satelliteLoading, setSatelliteLoading] = useState(false);
  const [satelliteError, setSatelliteError] = useState("");
  const [satelliteAttempt,setSatelliteAttempt]=useState(0);
  const [satelliteSource, setSatelliteSource] = useState("https://earth-search.aws.element84.com/v1/");
  const [photo, setPhoto] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState("");
  const [photoReview, setPhotoReview] = useState<PhotoReview | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoError, setPhotoError] = useState("");
  const [photoMessage, setPhotoMessage] = useState("");
  const [guided, setGuided] = useState(false);
  const cropGuide = getCropProfile(crop);
  const [savedFields, setSavedFields] = useState<SavedField[]>([]);
  const [fieldName, setFieldName] = useState("");
  const [fieldbookError, setFieldbookError] = useState("");
  const [fieldbookNotice,setFieldbookNotice]=useState("");

  useEffect(() => {
    if ((view !== "satellite" && view !== "all") || latitude === null || longitude === null) {
      setScenes([]);
      setSatelliteError("");
      setSatelliteLoading(false);
      return;
    }

    setScenes([]);
    setSatelliteLoading(true);
    setSatelliteError("");
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setSatelliteLoading(true);
      setSatelliteError("");
      setScenes([]);
      try {
        const query = new URLSearchParams({
          latitude: String(latitude),
          longitude: String(longitude)
        });
        const response = await fetch("/api/imagery?" + query.toString(), {
          signal: AbortSignal.any([controller.signal,AbortSignal.timeout(22000)]),
          cache: "no-store"
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Satellite imagery could not be loaded.");
        if (controller.signal.aborted) return;
        setScenes(Array.isArray(data.scenes) ? data.scenes : []);
        if (Array.isArray(data.sourceUrls) && typeof data.sourceUrls[0] === "string") setSatelliteSource(data.sourceUrls[0]);
        if (!data.scenes?.length) {
          setSatelliteError("No previewable Sentinel-2 or Landsat scene was returned for this point in the last 180 days. This can happen because of cloud cover, acquisition timing or catalogue availability.");
        }
      } catch (error) {
        if (controller.signal.aborted) return;
        setSatelliteError(error instanceof Error ? error.message : "Satellite imagery could not be loaded.");
      } finally {
        if (!controller.signal.aborted) setSatelliteLoading(false);
      }
    }, 350);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [latitude, longitude, view,satelliteAttempt]);

  useEffect(() => {
    function refresh(){try{setSavedFields(readFieldBook(localStorage.getItem(FIELD_BOOK_KEY)));setFieldbookError("");}catch(e){setFieldbookError(e instanceof Error?e.message:"Saved fields could not be read.");}}
    refresh();
    function onStorage(e:StorageEvent){if(e.key===FIELD_BOOK_KEY||e.key===null)refresh();}
    window.addEventListener("storage",onStorage);return ()=>window.removeEventListener("storage",onStorage);
  },[]);

  useEffect(() => {
    if (!photo) {
      setPhotoPreview("");
      return;
    }
    const objectUrl = URL.createObjectURL(photo);
    setPhotoPreview(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [photo]);

  function saveCurrentField() {
    if (latitude === null || longitude === null || !crop.trim()) return;
    setFieldbookNotice("");
    const field: SavedField = {
      id: crypto.randomUUID(),
      name: fieldName.trim() || placeLabel || (crop ? crop + " field" : "My field"),
      latitude,
      longitude,
      crop: crop || "Other",
      savedAt: new Date().toISOString(),
      variety: variety.trim() || undefined,
      soilTexture: soilTexture || undefined,
      irrigationMethod: irrigationMethod || undefined,
      plantingDate: plantingDate || undefined,
      areaAcres: areaAcres.trim() ? Number(areaAcres) : null
    };
    try {
      const result=saveFieldBook(localStorage,field);
      setSavedFields(result.fields);setFieldName("");setFieldbookError("");setFieldbookNotice(result.updated?"Field updated.":"Field saved on this device.");
    } catch(e) {setFieldbookError(e instanceof Error?e.message:"This browser could not save the field.");}
  }

  function removeSavedField(id: string) {
    if(!window.confirm("Remove this saved field? Its journal and archived observations will remain."))return;
    setFieldbookNotice("");
    try{setSavedFields(removeFieldBook(localStorage,id));setFieldbookError("");setFieldbookNotice("Saved field removed.");}
    catch(e){setFieldbookError(e instanceof Error?e.message:"This browser could not update the field book.");}
  }

  function choosePhoto(file: File | null) {
    setPhotoError("");
    setPhotoMessage("");
    setPhotoReview(null);
    setGuided(false);
    if (!file) {
      setPhoto(null);
      return;
    }
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setPhoto(null);
      setPhotoError("Please choose a JPEG, PNG or WebP image.");
      return;
    }
    if (file.size < 1 || file.size > 4 * 1024 * 1024) {
      setPhoto(null);
      setPhotoError("The image must be smaller than 4 MB.");
      return;
    }
    setPhoto(file);
  }

  async function reviewPhoto() {
    if (!photo || photoBusy) return;
    setPhotoBusy(true);
    setPhotoError("");
    setPhotoMessage("");
    setPhotoReview(null);
    try {
      const capability = await fetch("/api/photo-review",{cache:"no-store",signal:AbortSignal.timeout(8000)});
      if(!capability.ok)throw Error("Photo review service is temporarily unavailable. Use guided inspection instead.");
      const config=await capability.json();
      if(!config.configured)throw Error("Photo review is not configured yet. OPENAI_API_KEY is absent.");
      // Re-encode locally to remove embedded photo metadata such as GPS and reduce transfer size.
      const bitmap = await createImageBitmap(photo);
      const ratio = Math.min(1,1600/Math.max(bitmap.width,bitmap.height));
      const canvas = document.createElement("canvas");
      canvas.width=Math.max(1,Math.round(bitmap.width*ratio));
      canvas.height=Math.max(1,Math.round(bitmap.height*ratio));
      const ctx=canvas.getContext("2d");
      if(!ctx){bitmap.close();throw Error("This browser cannot process the photo. Use guided inspection instead.");}
      ctx.fillStyle="#fff";ctx.fillRect(0,0,canvas.width,canvas.height);
      ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close();
      const clean=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,"image/jpeg",0.84));
      if(!clean)throw Error("The photograph could not be prepared.");
      const form = new FormData();
      form.append("image", clean, "crop-photo.jpg");
      form.append("crop", crop || "Unknown crop");


      const response = await fetch("/api/photo-review", {
        method: "POST",
        body: form,
        signal: AbortSignal.timeout(45000)
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || (response.status === 413 ? "The image is too large for the server." : "Photo review could not be completed."));
      if(!data||![data.observations,data.possibleExplanations,data.checks].every(v=>Array.isArray(v)&&v.every(x=>typeof x==="string"))||typeof data.limitations!=="string")throw Error("The photo review response was incomplete. Use guided inspection instead.");
      setPhotoReview(data as PhotoReview);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Photo review could not be completed.";
      setPhotoError(message);
      setPhotoMessage("The free guided inspection below works without automatic image review.");
      setGuided(true);
    } finally {
      setPhotoBusy(false);
    }
  }

  const hasLocation = latitude !== null && longitude !== null;

  return (
    <section className="farm-companion" id="field-evidence">
      {view === "all" ? <div className="companion-heading">
        <div>
          <div className="eyebrow"><span>03</span> FIELD EVIDENCE</div>
          <h2>See the land. Inspect the crop.</h2>
          <p>Satellite scenes are real observations with acquisition dates. Crop photographs are reviewed only when you choose to submit them.</p>
        </div>
        <div className="companion-index">COPERNICUS / SENTINEL-2</div>
      </div> : null}

      {view === "all" || view === "fieldbook" ? <section className="fieldbook-module">
        <div className="fieldbook-head">
          <div>
            <div className="eyebrow">YOUR FIELD BOOK</div>
            <h3>Keep your farms close.</h3>
            <p>Save a field once and bring its coordinates and crop back with one click.</p>
          </div>
          <div className="fieldbook-save">
            <input
              value={fieldName}
              onChange={(event) => setFieldName(event.target.value)}
              maxLength={60}
              placeholder={placeLabel || "Name this field"}
              aria-label="Name this field"
            />
            <button type="button" onClick={saveCurrentField} disabled={!hasLocation||!crop.trim()}>Save current field</button>
          </div>
        </div>
        {fieldbookError ? <p className="fieldbook-error" role="alert">{fieldbookError}</p> : null}{fieldbookNotice?<p className="fieldbook-privacy" role="status">{fieldbookNotice}</p>:null}
        {savedFields.length ? (
          <div className="fieldbook-list">
            {savedFields.map((field) => (
              <article className="fieldbook-item" key={field.id}>
                <div className="fieldbook-item-main">
                  <strong>{field.name}</strong>
                  <span>{field.crop}{field.variety ? " · " + field.variety : ""}{field.irrigationMethod ? " · " + field.irrigationMethod : ""} · {field.latitude.toFixed(4)}, {field.longitude.toFixed(4)}</span>
                  <small>Saved {formatDate(field.savedAt)}</small>
                </div>
                <button type="button" className="fieldbook-open" onClick={() => onSelectField(field)}>Open field <ArrowRight size={13} /></button>
                <button type="button" className="fieldbook-remove" onClick={() => removeSavedField(field.id)} aria-label={"Remove " + field.name}><X size={14} /></button>
              </article>
            ))}
          </div>
        ) : (
          <div className="fieldbook-empty">No saved fields yet. Choose a location, then save it here.</div>
        )}
        <div className="fieldbook-privacy"><ShieldCheck size={13} /> Saved on this browser by default. Use My workspace to back up your records or export them.</div>
      </section> : null}

      {view === "all" || view === "satellite" ? <section className="satellite-module">
        <div className="module-heading">
          <div className="module-title">
            <span className="module-icon"><Satellite size={18} /></span>
            <div>
              <strong>Satellite scene archive</strong>
              <small>Sentinel-2 + Landsat · regional scene thumbnails</small>
            </div>
          </div>
          <a href={satelliteSource} target="_blank" rel="noreferrer">Catalogue <ExternalLink size={13} /></a>
        </div>

        {!hasLocation ? (
          <div className="satellite-empty">
            <Satellite size={23} />
            <strong>Choose a farm location to retrieve satellite scenes.</strong>
            <span>FarmMind searches Sentinel-2 and Landsat catalogues around the selected coordinates.</span>
          </div>
        ) : satelliteLoading ? (
          <div className="satellite-empty">
            <LoaderCircle className="spin" size={23} />
            <strong>Searching real satellite acquisitions…</strong>
            <span>Checking the last 180 days for scenes over {latitude.toFixed(4)}, {longitude.toFixed(4)}.</span>
          </div>
        ) : scenes.length ? (
          <div className="satellite-grid">
            {scenes.map((scene, index) => (
              <article className="satellite-scene" key={scene.id}>
                <a className="satellite-image-link" href={scene.sceneUrl || scene.previewUrl} target="_blank" rel="noreferrer" aria-label={"Open satellite scene " + scene.id}>
                  <img src={scene.previewUrl} alt={scene.platform + " satellite preview acquired " + formatDate(scene.date)} loading={index < 2 ? "eager" : "lazy"} onError={(event)=>{event.currentTarget.style.display="none";event.currentTarget.parentElement?.setAttribute("data-preview-failed","true");}} />
                  <span className="scene-image-fallback">Preview unavailable · open scene metadata</span><span className="scene-image-label">SCENE {String(index + 1).padStart(2, "0")}</span>
                </a>
                <div className="scene-meta">
                  <div><strong>{formatDate(scene.date)}</strong><span>{scene.platform}{scene.resolutionM ? " · " + scene.resolutionM + " m" : ""}</span></div>
                  <span className="cloud-chip"><Cloud size={12} /> {scene.cloudCover === null ? "Cloud n/a" : Math.round(scene.cloudCover) + "% cloud"}</span>
                </div>
                <div className="scene-id">{scene.id}</div>
              </article>
            ))}
          </div>
        ) : (
          <div className="satellite-empty satellite-error">
            <AlertCircle size={22} />
            <strong>Satellite scenes unavailable</strong>
            <span>{satelliteError || "No real scene was returned. No sample imagery is shown."}</span>
          </div>
        )}

        <div className="satellite-footnote">
          <ShieldCheck size={14} />
          <span>Contains modified Copernicus Sentinel data and USGS Landsat Collection 2 data. Acquisition date and cloud cover are catalogue metadata. These thumbnails cover the surrounding scene, not a cropped image of your farm. They are not live and may contain clouds.</span>
        </div>
      {hasLocation&&satelliteError&&!satelliteLoading?<button type="button" className="secondary-button" onClick={()=>setSatelliteAttempt(n=>n+1)}>Retry satellite search</button>:null}
      </section> : null}

      {view === "all" || view === "photo" ? <><section className="photo-module">
        <div className="photo-intro">
          <div className="eyebrow">ON-THE-GROUND EVIDENCE</div>
          <h3>Bring a crop photo into the field report.</h3>
          <p>Take a close-up of a leaf, stem, fruit or whole plant. FarmMind can describe visible signs and suggest simple checks. It cannot confirm a disease from one photo.</p>
          <div className="photo-privacy"><ShieldCheck size={15} /> Images are sent to the configured AI provider only after you request a review. FarmMind does not save the upload.</div>
        </div>

        <div className="photo-workspace">
          <label className={"photo-dropzone" + (photoPreview ? " has-photo" : "")}>
            {photoPreview ? (
              <>
                <img src={photoPreview} alt="Selected crop photograph preview" />
                <span className="photo-replace"><Camera size={14} /> Replace photograph</span>
              </>
            ) : (
              <>
                <span className="photo-upload-icon"><ImagePlus size={24} /></span>
                <strong>Choose or take a photograph</strong>
                <span>JPEG, PNG or WebP · up to 4 MB</span>
                <span className="photo-browse"><Upload size={14} /> Select image</span>
              </>
            )}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              capture="environment"
              disabled={photoBusy}
              onChange={(event) => choosePhoto(event.target.files?.[0] ?? null)}
            />
          </label>

          {photo ? (
            <div className="photo-file-row">
              <span>{photo.name}</span>
              <button type="button" onClick={() => choosePhoto(null)} disabled={photoBusy} aria-label="Remove selected photo"><X size={15} /></button>
            </div>
          ) : null}

          <button type="button" className="photo-review-button" onClick={() => void reviewPhoto()} disabled={!photo || photoBusy}>
            {photoBusy ? <><LoaderCircle className="spin" size={16} /> Reviewing image…</> : <><Sparkles size={16} /> Review crop photograph <ArrowRight size={16} /></>}
          </button>
          <button type="button" className="photo-review-button guided-button" onClick={()=>setGuided(v=>!v)} aria-expanded={guided}>{guided?"Hide guided inspection":"Free guided crop inspection"} <ArrowRight size={16}/></button>
          {photoError ? <p className="photo-error"><AlertCircle size={14} /> {photoError}</p> : null}
          {photoMessage ? <p className="photo-message">{photoMessage}</p> : null}
        </div>
      </section>

      {guided?<section className="photo-result" aria-label="Guided crop inspection"><div className="photo-result-heading"><div><span className="eyebrow">OFFLINE / MANUAL INSPECTION</span><h3>{cropGuide?.name??crop} visual checklist</h3></div></div><p className="photo-limitations">This guide does not analyze your photograph. Compare what you see with the descriptions and verify symptoms in the field.</p>{cropGuide?<><div className="photo-result-grid">{cropGuide.issues.map(issue=><div key={issue.name}><strong>{issue.name}</strong><p>{issue.visibleSigns}</p><p><b>Check:</b> {issue.fieldCheck}</p></div>)}</div><ul>{cropGuide.scouting.map(check=><li key={check}>{check}</li>)}</ul></>:<p>Compare healthy and affected plants, inspect both sides of leaves, record when symptoms began and consult local agricultural extension services.</p>}<p className="photo-limitations">Similar symptoms can have different causes. Do not make treatment decisions from this guide alone.</p></section>:null}
      {photoReview ? (
        <section className="photo-result">
          <div className="photo-result-heading">
            <div><div className="eyebrow">IMAGE REVIEW</div><h3>What is visible in this photograph</h3></div>
            <span className="photo-ai-label"><Sparkles size={13} /> AI-assisted · not a diagnosis</span>
          </div>
          <div className="photo-result-grid">
            <div><strong>Visible observations</strong><ul>{photoReview.observations.map((item, index) => <li key={index}>{item}</li>)}</ul></div>
            <div><strong>Possible explanations</strong><ul>{photoReview.possibleExplanations.map((item, index) => <li key={index}>{item}</li>)}</ul></div>
            <div><strong>What to check next</strong><ul>{photoReview.checks.map((item, index) => <li key={index}>{item}</li>)}</ul></div>
          </div>
          <p className="photo-limitations">{photoReview.limitations}</p>
          <div className="photo-result-foot"><CheckCircle2 size={14} /> Processed for this request · not saved to a FarmMind account</div>
        </section>
      ) : null}</> : null}
    </section>
  );
}
