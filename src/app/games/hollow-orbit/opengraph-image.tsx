import { ImageResponse } from "next/og";

export const alt = "Hollow Orbit — 3D Inside-Out Hollow Planet Gravity Game";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function HollowOrbitOpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "56px",
          background:
            "radial-gradient(circle at 75% 45%, #1F4E5F 0%, #0D1B2A 55%, #070D1D 100%)",
          color: "#F8FAFC",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "12px",
            fontSize: "22px",
            fontWeight: 700,
            color: "#38BDF8",
            letterSpacing: "0.14em",
            textTransform: "uppercase",
          }}
        >
          <span>PLAYGRID ORIGINAL 3D</span>
          <span>·</span>
          <span>8 WORLDS · 40 LEVELS</span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "16px", maxWidth: "780px" }}>
          <div style={{ fontSize: "84px", fontWeight: 900, lineHeight: 1.02 }}>
            HOLLOW ORBIT
          </div>
          <div style={{ fontSize: "30px", color: "#CBD5E1", lineHeight: 1.35 }}>
            Run inside a hollow planet. Flip gravity across the glowing central sun.
          </div>
        </div>

        <div style={{ display: "flex", gap: "18px", fontSize: "22px", fontWeight: 700 }}>
          <span
            style={{
              padding: "10px 22px",
              borderRadius: "999px",
              background: "#22D3EE",
              color: "#081020",
            }}
          >
            Play Free in Browser
          </span>
          <span
            style={{
              padding: "10px 22px",
              borderRadius: "999px",
              border: "2px solid #FBBF24",
              color: "#FDE68A",
            }}
          >
            Daily Orbit · Endless · Time Trial
          </span>
        </div>
      </div>
    ),
    { ...size }
  );
}
