import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacy",
  description: "How FarmMind handles field coordinates, local records, cloud backups and optional crop-photo reviews."
};

export default function PrivacyPage() {
  return (
    <main className="legal-page">
      <div className="legal-topline"><a href="/">← Back to FarmMind</a><span>Privacy information · Updated 2 January 2027</span></div>
      <article className="legal-card">
        <span className="legal-kicker">FARMMIND / PRIVACY</span>
        <h1>Your field data<br />should stay clear.</h1>
        <p className="legal-lede">This page explains what information FarmMind processes when you use field scans, crop tools, local backups, cloud archives and optional photo review.</p>
        <h2>1. Information you choose to provide</h2>
        <p>FarmMind may process field coordinates, a place you search for, crop selection, planting date, field area, optional field boundaries, variety, soil texture, irrigation method, crop-journal notes and information you choose to include in a scan. Your device location is requested only after you press the location button; FarmMind does not continuously track your location.</p>
        <h2>2. Public data providers</h2>
        <p>The field finder loads map tiles from OpenStreetMap for your visible area. When you check for nearby cropland, FarmMind processes the map centre and requests the relevant ESA WorldCover raster blocks from public AWS storage. Confirm your pin before starting the field scan.</p>
        <p>When you request a scan, the selected coordinates are sent from the FarmMind server to relevant public-data providers so they can return satellite, weather, soil, solar and modelled water information. Providers may include Element 84 Earth Search, Copernicus, NASA ORNL DAAC, NASA POWER, Open-Meteo, ISRIC SoilGrids and FAO WaPOR. Each provider operates under its own terms and privacy practices.</p>
        <p>Place search sends the search text to Open-Meteo geocoding. Satellite scene browsing requests catalogue results for the selected coordinates. Optional mandi-price lookup sends the selected crop and market to PakDataHub when that integration is configured and used.</p>
        <h2>3. Information stored on your device</h2>
        <p>Fieldbooks, saved boundaries, crop-journal notes and explicitly saved field-history observations can be stored in your browser's local storage. Field history includes coordinates, crop details, observation dates and reported satellite and relative-moisture readings. These records can be included in local and optional cloud workspace backups. A completed scan and field details may be retained in this tab's session storage for up to 24 hours to survive refreshes. Clear active field in My workspace removes that session report. Session storage is not a secure archive. These records remain on that browser after sign-out and may be lost if browser data is cleared, the device is reset or storage becomes unavailable. Use the export function to keep a separate backup. Do not save sensitive farm or personal information on a shared device.</p>
        <h2>4. Optional cloud archive</h2>
        <p>If cloud accounts are enabled and you sign in, records are sent to the configured Supabase project only when you explicitly choose to save a workspace backup or scan. This is manual backup, not continuous synchronization. The database uses row-level security so an authenticated user can access only records belonging to that account. You can export or delete archived records from the workspace. Signing out does not erase local browser records.</p>
        <p>Account registration and password recovery are enabled only after the production email sender and authentication settings have been verified. Account and email processing is handled by Supabase under its own terms.</p>
        <h2>5. Field walk and optional crop-photo review</h2>
        <p>Field walk photos are compressed in your browser. The current walk and notes use tab session storage and are excluded from cloud backups. Clear walk removes them from the tab. Downloaded photo sheets include coordinates and remain on your device until you delete them. The distance check uses your phone location locally. Adding a GPS corner includes that location in your next boundary scan.</p>
        <p>A selected photograph is previewed in your browser. If you explicitly submit it for AI-assisted review and the feature is configured, the image is sent to the configured OpenAI API for visual observations. FarmMind does not save the uploaded image in its own database. The AI provider's processing and retention are governed by the provider's current terms and settings, not by FarmMind. Avoid uploading faces, identity documents, private information or photographs you do not have permission to share.</p>
        <p>Photo review is not a confirmed diagnosis and must not be treated as a pesticide, fertilizer or treatment prescription.</p>
        <h2>6. Network and service information</h2>
        <p>FarmMind applies request limits to public API endpoints. The rate-limiting service may process an IP-derived identifier to distinguish requests and prevent abuse. Hosting, database and third-party providers may process ordinary technical information such as connection metadata under their own policies. FarmMind does not currently use in-app advertising or analytics scripts.</p>
        <h2>7. Retention and control</h2>
        <ul>
          <li>Local records remain in your browser until you delete them or clear that browser's site data.</li>
          <li>Cloud archive records remain until you delete them through the workspace or the account's database records are otherwise removed.</li>
          <li>Third-party providers control their own service logs and retention under their published policies.</li>
          <li>Exported backup files are under your control. Keep them secure because they can contain farm coordinates and journal notes.</li>
        </ul>
        <h2>8. Third-party services and changes</h2>
        <p>FarmMind relies on external services for maps, fonts, authentication, AI-assisted photo review and public agricultural datasets. Their availability, privacy practices and terms may change. Links to provider documentation are available in the application methodology and data-source notes.</p>
        <h2>9. Questions</h2>
        <p>For general product feedback, use the <a href="https://github.com/lockasumsahm/FarmMind/issues" target="_blank" rel="noreferrer">FarmMind GitHub issue tracker</a>. Do not post private personal information, exact farm coordinates or security-sensitive details in a public issue.</p>
        <div className="legal-note">This privacy page describes the current application behaviour. It is not legal advice. Before a broad commercial launch, have the policy reviewed for the jurisdictions and services in which FarmMind will operate.</div>
      </article>
    </main>
  );
}
