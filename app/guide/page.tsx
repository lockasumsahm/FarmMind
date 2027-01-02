import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Farmer guide",
  description: "A practical English and Urdu guide to using FarmMind field scans safely and understanding the data."
};

export default function FarmerGuidePage() {
  return (
    <main className="legal-page">
      <div className="legal-topline"><a href="/">← Back to FarmMind</a><span>Farmer guide · English + اردو</span></div>
      <article className="legal-card">
        <span className="legal-kicker">FARMMIND / FIELD GUIDE</span>
        <h1>Start with the field.<br />Finish with a check.</h1>
        <p className="legal-lede">FarmMind brings several kinds of field information together. Follow these steps to get a useful scan without treating estimates as ground truth.</p>
        <div className="guide-steps">
          <section className="guide-step"><span className="guide-number">01</span><div><h2>Choose the right field</h2><p>Search a nearby village or use GPS. Move the map to your land and choose Find cropland here. Green shows mapped crops and orange shows built-up land in 2021. Tap a patch or drag the pin onto your own field, then confirm it. You can also confirm coordinates manually. Check your field boundary before scanning. A drawn boundary is an estimate, not a legal survey.</p></div></section>
          <section className="guide-step"><span className="guide-number">02</span><div><h2>Enter crop details</h2><p>Select the crop and, for annual crops, enter the sowing or transplanting date if you know it. For orchards, confirm the current visible growth stage instead of using the tree's planting year.</p></div></section>
          <section className="guide-step"><span className="guide-number">03</span><div><h2>Run a field scan</h2><p>Wait for the available satellite, weather and soil sources. Some sources may be delayed or unavailable. FarmMind leaves missing values blank rather than filling them with guesses.</p></div></section>
          <section className="guide-step"><span className="guide-number">04</span><div><h2>Read the data label</h2><p>A source observation is the provider's recorded acquisition or data timestamp; it may still be a gridded or modelled product. Forecast means a model prediction for future weather. Mapped and modelled values are estimates over an area, not measurements taken from your soil or crop.</p></div></section>
          <section className="guide-step"><span className="guide-number">05</span><div><h2>Check before acting</h2><p>Walk the field, inspect more than one representative area and compare the result with what you can see. Use a laboratory soil test for soil chemistry and ask a local agronomist or extension officer about important decisions.</p></div></section>
          <section className="guide-step"><span className="guide-number">06</span><div><h2>Keep your records</h2><p>Field notes are stored in your browser. Export a backup if the information matters. Cloud archive is a separate manual save and is available only when the account service is configured.</p></div></section>
        </div>
        <section className="urdu-guide" lang="ur" dir="rtl">
          <span className="legal-kicker">مختصر اردو رہنمائی</span>
          <h2>فارم مائنڈ استعمال کرنے کا آسان طریقہ</h2>
          <ol>
            <li>اپنا کھیت منتخب کریں اور نقشے پر اس کی حدود اچھی طرح چیک کریں۔</li>
            <li>فصل منتخب کریں اور اگر معلوم ہو تو بوائی یا منتقلی کی تاریخ درج کریں۔</li>
            <li>فیلڈ اسکین چلائیں۔ اگر کوئی ڈیٹا دستیاب نہ ہو تو اسے خالی ہی رہنے دیں۔</li>
            <li>نتائج میں دیکھیں کہ معلومات مشاہدہ، پیش گوئی یا ماڈل پر مبنی اندازہ ہیں۔</li>
            <li>اہم فیصلہ کرنے سے پہلے خود کھیت کا معائنہ کریں اور مقامی زرعی ماہر سے مشورہ لیں۔</li>
          </ol>
          <p><strong>یاد رکھیں:</strong> یہ معلومات مددگار اشارے ہیں، بیماری کی حتمی تشخیص یا زرعی ادویات کے استعمال کی ہدایت نہیں۔</p>
        </section>
        <div className="legal-note">FarmMind is a screening and information tool, not a diagnosis or treatment service. Do not apply chemicals or change irrigation solely because of a satellite or modelled result.</div>
      </article>
    </main>
  );
}
