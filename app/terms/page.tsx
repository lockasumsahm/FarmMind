import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Terms of use",
  description: "Terms and limitations for using FarmMind's agricultural screening and field-planning tools."
};

export default function TermsPage() {
  return (
    <main className="legal-page">
      <div className="legal-topline"><a href="/">← Back to FarmMind</a><span>Terms of use · Updated 27 December 2026</span></div>
      <article className="legal-card">
        <span className="legal-kicker">FARMMIND / TERMS</span>
        <h1>Use the data.<br />Check the field.</h1>
        <p className="legal-lede">FarmMind is an early agricultural screening and information tool. These terms explain its intended use and important limits.</p>
        <h2>1. Informational decision support</h2>
        <p>FarmMind assembles public satellite, weather, soil, solar, crop-reference and optional market information. It is provided for general information and preliminary field screening. It is not a substitute for a farm visit, laboratory analysis, local weather service, qualified agronomist or government extension advice.</p>
        <h2>2. No diagnosis or guaranteed outcome</h2>
        <p>Satellite vegetation indices do not identify a disease, pest, nutrient deficiency, crop variety or yield. Modelled soil moisture and gridded soil properties are not field-sensor readings or laboratory results. AI-assisted photo review describes possible visible observations; it does not confirm a diagnosis. FarmMind does not guarantee crop health, yield, irrigation outcomes, market prices or financial results.</p>
        <h2>3. Verify important decisions</h2>
        <p>Check important findings in the field and consult a qualified local agricultural professional before making consequential crop, irrigation, soil, pest or disease decisions. Do not use FarmMind as the sole basis for applying pesticides, herbicides, fungicides, fertilizer or other chemical treatments. Follow product labels, local law and official extension guidance.</p>
        <h2>4. Data coverage and accuracy</h2>
        <ul>
          <li>Satellite observations may be delayed, cloudy, mixed with nearby land or unavailable for a selected field.</li>
          <li>MODIS observations are coarse-resolution composites, not live imagery.</li>
          <li>Weather and soil-moisture values may be model estimates rather than on-site measurements.</li>
          <li>SoilGrids values are mapped predictions, not samples collected from your farm.</li>
          <li>WaPOR relative soil moisture is a normalized modelled indicator, not volumetric water content.</li>
          <li>Mandi values, when available, are provider-reported wholesale information and are not guaranteed farm-gate offers.</li>
        </ul>
        <h2>5. User-provided information</h2>
        <p>You are responsible for entering coordinates, crop details, planting dates, field boundaries and notes as accurately as possible. A drawn boundary is a user-provided approximation and is not a cadastral or legal property survey. Make sure you have permission to use any photograph or information you submit.</p>
        <h2>6. Accounts and backups</h2>
        <p>Local records are stored in the browser you use. Cloud archives, when enabled, are created only when you explicitly save them. Cloud backup is manual and is not continuous synchronization. Keep your own secure export of important records. FarmMind cannot guarantee recovery of information lost through device, browser, provider or account failures.</p>
        <h2>7. Responsible use</h2>
        <p>Use the service lawfully and respectfully. Do not attempt to disrupt the application, bypass request limits, probe other users' records, upload harmful or unauthorized content, or misuse third-party services. Automated or excessive requests may be restricted.</p>
        <h2>8. Third-party services</h2>
        <p>FarmMind depends on independent data and infrastructure providers. Their services may change, become unavailable or apply separate terms, quotas and licensing requirements. Your use of those services is subject to their applicable terms.</p>
        <h2>9. Availability and liability</h2>
        <p>The application is provided on an experimental, best-effort basis. To the extent permitted by applicable law, FarmMind disclaims warranties about availability, completeness, accuracy and fitness for a particular purpose. You remain responsible for decisions made using the information. Nothing in these terms excludes rights or liabilities that cannot legally be excluded.</p>
        <h2>10. Updates</h2>
        <p>These terms may be updated as FarmMind changes. The date at the top of this page identifies the latest published version.</p>
        <div className="legal-note">These are initial public-use terms, not a substitute for jurisdiction-specific legal review. Obtain professional review before a commercial or large-scale public launch.</div>
      </article>
    </main>
  );
}
