import { ImageResponse } from "next/og";

export const alt = "Bounce Duel — 3D Neon Ball Battle & 2–4 Player Online Arena";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function BounceDuelOpenGraphImage() {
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
            "radial-gradient(circle at 75% 45%, #1E3A8A 0%, #0D162C 55%, #070B16 100%)",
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
          <span>3D NEON ARENA</span>
          <span>·</span>
          <span>6 BALLS</span>
          <span>·</span>
          <span>11 WEAPONS</span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "16px", maxWidth: "820px" }}>
          <div style={{ fontSize: "88px", fontWeight: 900, lineHeight: 1.0 }}>
            BOUNCE DUEL
          </div>
          <div style={{ fontSize: "30px", color: "#BAE6FD", lineHeight: 1.35 }}>
            3D neon arena ball battles with 10 hearts, expressive faces, Solo Survival, Local 2P, and 2–4p Online!
          </div>
        </div>

        <div style={{ display: "flex", gap: "18px", fontSize: "22px", fontWeight: 700 }}>
          <span
            style={{
              padding: "10px 22px",
              borderRadius: "999px",
              background: "#38BDF8",
              color: "#070B16",
            }}
          >
            Play Free in Browser
          </span>
          <span
            style={{
              padding: "10px 22px",
              borderRadius: "999px",
              border: "2px solid #F43F5E",
              color: "#FECDD3",
            }}
          >
            Solo · Local 2P · 2–4P Online
          </span>
        </div>
      </div>
    ),
    { ...size }
  );
}
