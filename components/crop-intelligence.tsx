"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  ChevronDown,
  CloudSun,
  Droplets,
  ExternalLink,
  Leaf,
  Search,
  ShieldCheck,
  Trash2,
  Sprout,
  ThermometerSun
} from "lucide-react";
import {
  buildCropFieldInsights,
  cropKnowledgeSources,
  cropProfiles,
  estimateCropStage,
  getCropProfile,
  type CropProfile,
  type CropWeatherContext,
  type CropSoilContext
} from "@/lib/crop-intelligence";

type CropIntelligenceProps = {
  crop: string;
  fieldKey: string;
  plantingDate: string | null;
  variety: string | null;
  soilTexture: string | null;
  irrigationMethod: string | null;
  region: string;
  weather: CropWeatherContext;
  soil: CropSoilContext;
  vegetationTrend: "rising" | "steady" | "falling" | "unknown";
};

type CropTab = "overview" | "stages" | "scouting" | "harvest" | "journal" | "sources";

type JournalEntry = {
  id: string;
  category: string;
  note: string;
  createdAt: string;
};

const tabs: Array<{ id: CropTab; label: string }> = [
  { id: "overview", label: "Crop profile" },
  { id: "stages", label: "Growth stages" },
  { id: "scouting", label: "Pest & disease guide" },
  { id: "harvest", label: "Harvest & storage" },
  { id: "journal", label: "Field journal" },
  { id: "sources", label: "References" }
];

function StageLabel({ profile, plantingDate }: { profile: CropProfile; plantingDate: string | null }) {
  const estimate = estimateCropStage(profile, plantingDate);
  if (estimate.status === "perennial") return <span>Perennial cycle · confirm current stage</span>;
  if (estimate.status === "needs-date") return <span>Planting date needed for estimate</span>;
  if (estimate.status === "future-date") return <span>Planting date is in the future</span>;
  return <span>{estimate.daysAfterPlanting} days after planting · broad estimate</span>;
}

export function CropIntelligence({
  crop,
  fieldKey,
  plantingDate,
  variety,
  soilTexture,
  irrigationMethod,
  region,
  weather,
  soil,
  vegetationTrend
}: CropIntelligenceProps) {
  const profile = getCropProfile(crop);
  const [activeTab, setActiveTab] = useState<CropTab>("overview");
  const [confirmedStage, setConfirmedStage] = useState("");
  const [journalEntries, setJournalEntries] = useState<JournalEntry[]>([]);
  const [journalNote, setJournalNote] = useState("");
  const [journalCategory, setJournalCategory] = useState("Field scouting");
  const [checkedTasks, setCheckedTasks] = useState<string[]>([]);
  const [storageNotice,setStorageNotice]=useState("");

  const journalStorageKey = "farmmind.crop-journal.v1:" + fieldKey + ":" + crop.toLowerCase();
  const taskStorageKey = journalStorageKey + ":tasks";

  useEffect(() => {
    setConfirmedStage("");
    setActiveTab("overview");
  }, [crop]);

  useEffect(() => {
    try {
      const rawEntries = localStorage.getItem(journalStorageKey);
      const parsedEntries: unknown = rawEntries ? JSON.parse(rawEntries) : [];
      const validEntries = Array.isArray(parsedEntries) ? parsedEntries.filter((item): item is JournalEntry =>
        !!item && typeof item.id === "string" && typeof item.category === "string"
        && typeof item.note === "string" && typeof item.createdAt === "string" && Number.isFinite(Date.parse(item.createdAt))
      ) : [];
      setJournalEntries(validEntries.slice(0, 50));

      const rawTasks = localStorage.getItem(taskStorageKey);
      const parsedTasks: unknown = rawTasks ? JSON.parse(rawTasks) : [];
      setCheckedTasks(Array.isArray(parsedTasks) ? parsedTasks.filter((item): item is string => typeof item === "string") : []);
    } catch {
      setJournalEntries([]);
      setCheckedTasks([]);
    }
  }, [journalStorageKey, taskStorageKey]);

  if (!profile) {
    return (
      <section className="crop-intelligence crop-intelligence-empty" id="crop-intelligence">
        <div className="crop-intel-heading">
          <div><div className="eyebrow">05 / CROP-SPECIFIC KNOWLEDGE</div><h3>Build your crop profile.</h3></div>
          <BookOpen size={22} />
        </div>
        <p>FarmMind does not yet have a reviewed crop guide for <strong>{crop}</strong>. Choose one of the supported crops in the Crop Library to see a detailed profile. No crop-specific advice will be invented for an unsupported crop.</p>
      </section>
    );
  }

  const estimate = estimateCropStage(profile, plantingDate);
  const selectedStage = confirmedStage
    ? profile.stages.find((stage) => stage.name === confirmedStage) ?? estimate.stage
    : estimate.stage;
  const insights = buildCropFieldInsights({
    profile,
    plantingDate,
    region,
    weather,
    soil,
    vegetationTrend,
    variety,
    soilTexture,
    irrigationMethod,
    confirmedStage
  });
  const isPakistan = region.toLowerCase().includes("pakistan");
  const checklistItems = selectedStage?.checks ?? profile.scouting.slice(0, 4);

  function toggleTask(task: string) {
    const next = checkedTasks.includes(task)
      ? checkedTasks.filter((item) => item !== task)
      : [...checkedTasks, task];
    setCheckedTasks(next);
    try {
      localStorage.setItem(taskStorageKey, JSON.stringify(next));setStorageNotice("");
    } catch {
      setStorageNotice("Checklist changes could not be saved to this browser.");
    }
  }

  function saveJournalEntry() {
    const note = journalNote.trim();
    if (!note) return;
    const next = [{
      id: Date.now().toString(),
      category: journalCategory,
      note,
      createdAt: new Date().toISOString()
    }, ...journalEntries].slice(0, 50);
    setJournalEntries(next);
    setJournalNote("");
    try {
      localStorage.setItem(journalStorageKey, JSON.stringify(next));setStorageNotice("");
    } catch {
      setStorageNotice("This note is visible now but could not be saved to this browser.");
    }
  }

  function removeJournalEntry(id: string) {
    const next = journalEntries.filter((entry) => entry.id !== id);
    setJournalEntries(next);
    try {
      localStorage.setItem(journalStorageKey, JSON.stringify(next));setStorageNotice("");
    } catch {
      setStorageNotice("The deletion could not be saved. The note may return after a refresh.");
    }
  }

  return (
    <section className="crop-intelligence" id="crop-intelligence">
      <div className="crop-intel-heading">
        <div>
          <div className="eyebrow"><span>05</span> CROP-SPECIFIC INTELLIGENCE</div>
          <h3>{profile.name} field guide</h3>
          <p>{profile.description}</p>
        </div>
        <div className="crop-intel-meta">
          <span>{profile.category}</span>
          <strong>{isPakistan ? profile.pakistanSeason : profile.globalSeason}</strong>
          <small>{profile.scientificName}</small>
        </div>
      </div>

      <div className="crop-field-profile-strip">
        <span className="crop-field-profile-title">YOUR FIELD PROFILE</span>
        <div><small>VARIETY / HYBRID</small><strong>{variety || "Not recorded"}</strong></div>
        <div><small>SOIL TEXTURE</small><strong>{soilTexture || "Not confirmed"}</strong></div>
        <div><small>IRRIGATION</small><strong>{irrigationMethod || "Not specified"}</strong></div>
        <div><small>PLANTING DATE</small><strong>{plantingDate || "Not recorded"}</strong></div>
      </div>

      <div className="crop-personal-grid">
        <div className="crop-stage-panel">
          <div className="crop-panel-kicker"><CalendarDays size={14} /> YOUR CROP TIMELINE</div>
          <div className="crop-stage-result">
            <div>
              <span className="crop-muted-label">CURRENT STAGE</span>
              <h4>{selectedStage?.name ?? (profile.category === "Orchard" ? "Confirm the orchard stage" : estimate.status === "future-date" ? "Not planted yet" : "Stage not estimated")}</h4>
              <p>{selectedStage?.focus ?? estimate.note}</p>
            </div>
            <div className="crop-stage-number">
              {estimate.daysAfterPlanting !== null && estimate.daysAfterPlanting >= 0 && profile.category !== "Orchard"
                ? <><strong>{estimate.daysAfterPlanting}</strong><span>DAYS</span></>
                : <><Sprout size={23} /><span>{profile.category === "Orchard" ? "ORCHARD" : "DATE NEEDED"}</span></>}
            </div>
          </div>
          <div className="crop-stage-control">
            <label htmlFor="confirm-crop-stage">Confirm the stage you observe</label>
            <div className="crop-stage-select">
              <select id="confirm-crop-stage" value={confirmedStage} onChange={(event) => setConfirmedStage(event.target.value)}>
                <option value="">Use date-based estimate</option>
                {profile.stages.map((stage) => <option key={stage.name} value={stage.name}>{stage.name}</option>)}
              </select>
              <ChevronDown size={14} />
            </div>
          </div>
          <div className="crop-stage-track" aria-label="Crop development stages">
            {profile.stages.map((stage, index) => (
              <div className={"crop-stage-step" + (selectedStage?.name === stage.name ? " active" : "")} key={stage.name}>
                <span>{String(index + 1).padStart(2, "0")}</span>
                <strong>{stage.name}</strong>
              </div>
            ))}
          </div>
          <p className="crop-stage-caveat"><ShieldCheck size={13} /> {confirmedStage ? "Stage selected by the farmer. Keep checking the crop as development changes." : estimate.note}</p>
        </div>

        <div className="crop-field-watch">
          <div className="crop-panel-kicker"><CloudSun size={14} /> PERSONAL FIELD BRIEF</div>
          <p className="crop-watch-intro">Crop-specific context using the selected crop, planting date and available field signals.</p>
          <div className="crop-insight-list">
            {insights.map((item, index) => (
              <article className={"crop-insight crop-insight-" + item.level} key={item.title + index}>
                <span className="crop-insight-mark">{item.level === "watch" ? "!" : item.level === "action" ? "→" : "i"}</span>
                <div><strong>{item.title}</strong><p>{item.detail}</p></div>
              </article>
            ))}
          </div>
        </div>
      </div>

      <div className="crop-tabs" role="tablist" aria-label="Crop intelligence sections">
        {tabs.map((tab) => (
          <button type="button" role="tab" aria-selected={activeTab === tab.id} className={activeTab === tab.id ? "active" : ""} onClick={() => setActiveTab(tab.id)} key={tab.id}>
            {tab.label}
          </button>
        ))}
      </div>

      <div className="crop-tab-panel">
        {activeTab === "overview" ? (
          <>
            <div className="crop-overview-grid">
              <article><span><ThermometerSun size={15} /> CLIMATE</span><p>{profile.climate}</p></article>
              <article><span><Leaf size={15} /> SOIL</span><p>{profile.soil}</p></article>
              <article><span><Droplets size={15} /> WATER</span><p>{profile.water}</p></article>
              <article><span><Sprout size={15} /> NUTRITION</span><p>{profile.nutrition}</p></article>
            </div>
            <div className="crop-critical-window"><strong>Critical monitoring windows</strong><p>{profile.criticalWindow}</p><small>Typical crop guidance only. Variety, field conditions and local extension recommendations take priority.</small></div>
            <div className="crop-duration-row"><span>Typical crop duration</span><strong>{profile.duration}</strong></div>
          </>
        ) : null}

        {activeTab === "stages" ? (
          <div className="crop-stage-detail-grid">
            {profile.stages.map((stage, index) => (
              <article className={"crop-stage-detail" + (selectedStage?.name === stage.name ? " selected" : "")} key={stage.name}>
                <div className="crop-stage-detail-top"><span>STAGE {String(index + 1).padStart(2, "0")}</span>{stage.fromDay !== null && stage.toDay !== null ? <small>Approx. day {stage.fromDay}–{stage.toDay}</small> : <small>Annual orchard cycle</small>}</div>
                <h4>{stage.name}</h4>
                <p>{stage.focus}</p>
                <ul>{stage.checks.map((check) => <li key={check}>{check}</li>)}</ul>
              </article>
            ))}
          </div>
        ) : null}

        {activeTab === "scouting" ? (
          <div className="crop-scouting-layout">
            <div className="crop-scouting-checklist">
              <div className="crop-panel-kicker"><CheckCircle2 size={14} /> FIELD SCOUTING ROUTINE</div>
              <ul>{profile.scouting.map((item) => <li key={item}>{item}</li>)}</ul>
            </div>
            <div className="crop-issue-list">
              {profile.issues.map((issue) => (
                <article className="crop-issue-card" key={issue.name}>
                  <h4>{issue.name}</h4>
                  <div><strong>Possible visible signs</strong><p>{issue.visibleSigns}</p></div>
                  <div><strong>What to inspect</strong><p>{issue.fieldCheck}</p></div>
                  <div><strong>Prevention and good practice</strong><p>{issue.prevention}</p></div>
                </article>
              ))}
            </div>
            <p className="crop-scouting-caveat"><ShieldCheck size={14} /> These are visual scouting references, not confirmed diagnoses. Similar symptoms can have different causes. FarmMind does not prescribe pesticides or chemical treatments.</p>
          </div>
        ) : null}

        {activeTab === "harvest" ? (
          <div className="crop-harvest-grid">
            <article><div className="crop-panel-kicker"><CheckCircle2 size={14} /> HARVEST READINESS</div><ul>{profile.harvest.map((item) => <li key={item}>{item}</li>)}</ul></article>
            <article><div className="crop-panel-kicker"><ShieldCheck size={14} /> POST-HARVEST QUALITY</div><ul>{profile.postHarvest.map((item) => <li key={item}>{item}</li>)}</ul></article>
          </div>
        ) : null}

        {activeTab === "journal" ? (
          <div className="crop-journal-layout">{storageNotice?<p className="scan-help" role="alert">{storageNotice}</p>:null}
            <section className="crop-journal-checklist">
              <div className="crop-panel-kicker"><ClipboardCheck size={14} /> FIELD TASK CHECKLIST</div>
              <h4>{selectedStage?.name ?? "Routine crop scouting"}</h4>
              <p>Mark the checks you have completed. Progress is saved in this browser for this field and crop.</p>
              <div className="crop-journal-progress"><span>{checklistItems.filter((item) => checkedTasks.includes(item)).length} / {checklistItems.length} completed</span><div><i style={{ width: (checklistItems.length ? checklistItems.filter((item) => checkedTasks.includes(item)).length / checklistItems.length * 100 : 0) + "%" }} /></div></div>
              <div className="crop-journal-task-list">
                {checklistItems.map((item) => (
                  <label key={item} className={checkedTasks.includes(item) ? "completed" : ""}>
                    <input type="checkbox" checked={checkedTasks.includes(item)} onChange={() => toggleTask(item)} />
                    <span>{item}</span>
                  </label>
                ))}
              </div>
              <div className="crop-journal-privacy"><ShieldCheck size={13} /> Checklist uses this browser’s storage. Reset when beginning a new inspection. <button type="button" className="secondary-button" onClick={()=>{setCheckedTasks([]);try{localStorage.setItem(taskStorageKey,"[]");setStorageNotice("");}catch{setStorageNotice("Checklist reset could not be saved.");}}}>Reset checklist</button></div>
            </section>

            <section className="crop-journal-notes">
              <div className="crop-panel-kicker"><BookOpen size={14} /> FIELD OBSERVATION LOG</div>
              <label className="crop-journal-category">
                <span>OBSERVATION TYPE</span>
                <select value={journalCategory} onChange={(event) => setJournalCategory(event.target.value)}>
                  <option>Field scouting</option>
                  <option>Irrigation</option>
                  <option>Growth stage</option>
                  <option>Weather event</option>
                  <option>Pest or disease concern</option>
                  <option>Harvest</option>
                  <option>Other</option>
                </select>
              </label>
              <label className="crop-journal-entry">
                <span>WHAT DID YOU OBSERVE?</span>
                <textarea value={journalNote} onChange={(event) => setJournalNote(event.target.value)} maxLength={1200} rows={4} placeholder="Record the field zone, crop condition, date, photos taken separately, or what you want to check next…" />
              </label>
              <button type="button" className="crop-journal-save" onClick={saveJournalEntry} disabled={!journalNote.trim()}>Save field observation <ArrowRight size={15} /></button>
              <div className="crop-journal-history-heading"><strong>Recent field notes</strong><span>{journalEntries.length} / 50</span></div>
              {journalEntries.length ? (
                <div className="crop-journal-history">
                  {journalEntries.map((entry) => (
                    <article key={entry.id}>
                      <div><span>{entry.category}</span><small>{new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" }).format(new Date(entry.createdAt))}</small></div>
                      <p>{entry.note}</p>
                      <button type="button" onClick={() => removeJournalEntry(entry.id)} aria-label="Delete field note"><Trash2 size={13} /></button>
                    </article>
                  ))}
                </div>
              ) : <p className="crop-journal-empty">No observations recorded for this field and crop yet.</p>}
              <div className="crop-journal-privacy"><ShieldCheck size={13} /> Notes are stored locally in this browser. They are not uploaded or synced.</div>
            </section>
          </div>
        ) : null}

        {activeTab === "sources" ? (
          <div className="crop-sources-grid">
            <div>
              <div className="crop-panel-kicker"><BookOpen size={14} /> KNOWLEDGE PROVENANCE</div>
              <p>FarmMind separates general crop knowledge from live field measurements. The profile is a starting reference, not a substitute for a local agronomist or current district advisory.</p>
            </div>
            {cropKnowledgeSources.map((source) => (
              <a href={source.url} target="_blank" rel="noreferrer" key={source.url}>
                <strong>{source.label}</strong><span>{source.note}</span><ExternalLink size={14} />
              </a>
            ))}
          </div>
        ) : null}
      </div>
    </section>
  );
}

type CropLibraryProps = {
  onChooseCrop: (crop: string) => void;
};

export function CropLibrary({ onChooseCrop }: CropLibraryProps) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [selectedId, setSelectedId] = useState("wheat");

  const categories = ["All", "Field crop", "Vegetable", "Orchard"];
  const visibleProfiles = useMemo(() => {
    const search = query.trim().toLowerCase();
    return cropProfiles.filter((profile) => {
      const matchesCategory = category === "All" || profile.category === category;
      const matchesSearch = !search || [
        profile.name,
        profile.scientificName,
        profile.description,
        profile.pakistanSeason
      ].join(" ").toLowerCase().includes(search);
      return matchesCategory && matchesSearch;
    });
  }, [query, category]);

  const selectedProfile = visibleProfiles.find((profile) => profile.id === selectedId) ?? visibleProfiles[0] ?? null;

  return (
    <section className="crop-library-section" id="crop-library">
      <div className="crop-library-heading">
        <div>
          <div className="eyebrow"><span>06</span> THE CROP KNOWLEDGE LIBRARY</div>
          <h2>Know the crop.<br /><em>Understand the season.</em></h2>
          <p>A practical reference for the crops currently supported by FarmMind. Search a crop, explore its growing stages and open its profile in the field scanner.</p>
        </div>
        <div className="crop-library-count"><strong>{cropProfiles.length.toString().padStart(2, "0")}</strong><span>REVIEWABLE<br />CROP PROFILES</span></div>
      </div>

      <div className="crop-library-controls">
        <label className="crop-library-search">
          <Search size={17} />
          <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search crop, scientific name or season…" aria-label="Search crop library" />
        </label>
        <div className="crop-library-filters" aria-label="Filter crop categories">
          {categories.map((item) => <button type="button" className={category === item ? "active" : ""} onClick={() => setCategory(item)} key={item}>{item}</button>)}
        </div>
      </div>

      <div className="crop-library-layout">
        <div className="crop-library-list">
          {visibleProfiles.map((profile) => (
            <button type="button" className={"crop-library-item" + (selectedProfile?.id === profile.id ? " active" : "")} onClick={() => setSelectedId(profile.id)} key={profile.id}>
              <span className="crop-library-item-icon"><Sprout size={17} /></span>
              <span><strong>{profile.name}</strong><small>{profile.category} · {profile.scientificName}</small></span>
              <ArrowRight size={15} />
            </button>
          ))}
          {!visibleProfiles.length ? <div className="crop-library-empty">No crop profile matches that search. Try a crop name or category.</div> : null}
        </div>

        {selectedProfile ? (
          <article className="crop-library-detail">
            <div className="crop-library-detail-top">
              <div><span className="crop-library-category">{selectedProfile.category}</span><h3>{selectedProfile.name}</h3><em>{selectedProfile.scientificName}</em></div>
              <div className="crop-library-season">{selectedProfile.pakistanSeason}</div>
            </div>
            <p className="crop-library-description">{selectedProfile.description}</p>
            <div className="crop-library-facts">
              <div><span>Typical duration</span><strong>{selectedProfile.duration}</strong></div>
              <div><span>Critical window</span><strong>{selectedProfile.criticalWindow}</strong></div>
            </div>
            <div className="crop-library-preview">
              <strong>Growing stages</strong>
              <div>{selectedProfile.stages.map((stage, index) => <span key={stage.name}>{String(index + 1).padStart(2, "0")} · {stage.name}</span>)}</div>
            </div>
            <div className="crop-library-preview">
              <strong>Common field concerns</strong>
              <div>{selectedProfile.issues.map((issue) => <span key={issue.name}>{issue.name}</span>)}</div>
            </div>
            <button type="button" className="crop-library-use" onClick={() => onChooseCrop(selectedProfile.name)}>Use {selectedProfile.name} in field scanner <ArrowRight size={16} /></button>
          </article>
        ) : (
          <div className="crop-library-detail crop-library-empty-detail">Select a crop to explore its profile.</div>
        )}
      </div>
      <div className="crop-library-footnote"><ShieldCheck size={14} /> Crop profiles are general educational references. Exact timing, varieties and management should be checked against local research and current Agriculture Department advisories.</div>
    </section>
  );
}
