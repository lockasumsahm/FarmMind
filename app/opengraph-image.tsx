import { ImageResponse } from "next/og";

export const alt = "FarmMind — field intelligence grounded in public data";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "58px 68px", background: "#f5f2ea", color: "#17231c", fontFamily: "Georgia, serif", position: "relative" }}>
        <div style={{ position: "absolute", right: "-70px", top: "-130px", width: "600px", height: "600px", border: "1px solid rgba(52,77,53,.18)", borderRadius: "50%", display: "flex" }}>
          <div style={{ margin: "48px", border: "1px solid rgba(52,77,53,.18)", borderRadius: "50%", flex: 1, display: "flex" }}>
            <div style={{ margin: "48px", border: "1px solid rgba(52,77,53,.18)", borderRadius: "50%", flex: 1, display: "flex" }} />
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "14px", fontFamily: "Arial, sans-serif", fontSize: "17px", letterSpacing: "5px", color: "#56734b" }}>
          <div style={{ width: "42px", height: "42px", display: "flex", alignItems: "center", justifyContent: "center", borderRadius: "12px 12px 12px 2px", background: "#344d35", color: "#fffdf7", fontSize: "23px" }}>✳</div>
          FARMMIND <span style={{ color: "#81877d", fontSize: "12px", letterSpacing: "3px" }}>FIELD INTELLIGENCE</span>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: "20px", maxWidth: "830px" }}>
          <div style={{ display: "flex", flexDirection: "column", fontSize: "82px", lineHeight: .92, letterSpacing: "-4px" }}>Read the field.<br /><span style={{ color: "#56734b", fontStyle: "italic" }}>Know what changed.</span></div>
          <div style={{ maxWidth: "700px", fontFamily: "Arial, sans-serif", fontSize: "22px", lineHeight: 1.5, color: "#59645a" }}>Satellite, weather, soil and crop information — with clear sources and no invented measurements.</div>
        </div>
        <div style={{ display: "flex", gap: "12px" }}>
          {["SENTINEL-2", "OPEN-METEO", "SOILGRIDS", "NASA POWER"].map((item) => (
            <div key={item} style={{ border: "1px solid rgba(23,35,28,.18)", padding: "12px 16px", fontFamily: "Arial, sans-serif", fontSize: "12px", letterSpacing: "2px", color: "#344d35" }}>{item}</div>
          ))}
        </div>
      </div>
    ),
    { ...size }
  );
}
