import { ImageResponse } from "next/og";

export const alt = "Crease — 3D Paper Folding Puzzle Game & 2-Player Fold War";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function CreaseOpenGraphImage() {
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
            "radial-gradient(circle at 78% 42%, #784F2D 0%, #3F2817 55%, #1E130B 100%)",
          color: "#FFFBEB",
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
            color: "#FBBF24",
            letterSpacing: "0.14em",
            textTransform: "uppercase",
          }}
        >
          <span>PLAYGRID ORIGINAL 3D</span>
          <span>·</span>
          <span>8 PAPER WORLDS · 48 LEVELS</span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "16px", maxWidth: "820px" }}>
          <div style={{ fontSize: "90px", fontWeight: 900, lineHeight: 1.0 }}>
            CREASE
          </div>
          <div style={{ fontSize: "30px", color: "#FDE68A", lineHeight: 1.35 }}>
            Fold a 3D sheet of paper to bridge gaps, hide spikes, and reach the exit flag.
          </div>
        </div>

        <div style={{ display: "flex", gap: "18px", fontSize: "22px", fontWeight: 700 }}>
          <span
            style={{
              padding: "10px 22px",
              borderRadius: "999px",
              background: "#F59E0B",
              color: "#1C1917",
            }}
          >
            Play Free in Browser
          </span>
          <span
            style={{
              padding: "10px 22px",
              borderRadius: "999px",
              border: "2px solid #FDE68A",
              color: "#FEF3C7",
            }}
          >
            Daily Crease · 2-Player Fold War
          </span>
        </div>
      </div>
    ),
    { ...size }
  );
}
