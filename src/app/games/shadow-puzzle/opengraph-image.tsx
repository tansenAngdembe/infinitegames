import { ImageResponse } from "next/og";

export const alt = "Shadow Puzzle 3D — Rotate Objects, Walk on Shadows";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function ShadowPuzzleOpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "56px 64px",
          background:
            "linear-gradient(135deg, #241038 0%, #4E2B6B 55%, #1A0B2B 100%)",
          color: "#FEF3C7",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div
            style={{
              padding: "10px 20px",
              borderRadius: "999px",
              border: "2px solid rgba(251, 191, 36, 0.55)",
              background: "rgba(251, 191, 36, 0.14)",
              color: "#FDE68A",
              fontSize: "20px",
              fontWeight: 700,
              letterSpacing: "0.14em",
            }}
          >
            3D SHADOW PUZZLE PLATFORMER
          </div>
          <div style={{ fontSize: "24px", fontWeight: 700, color: "#D8B4FE" }}>
            PlayGrid
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
          <div
            style={{
              fontSize: "84px",
              fontWeight: 900,
              letterSpacing: "-0.03em",
              lineHeight: 1.02,
              color: "#FFFFFF",
            }}
          >
            SHADOW PUZZLE 3D
          </div>
          <div style={{ fontSize: "34px", fontWeight: 600, color: "#FCD34D" }}>
            Rotate floating 3D objects. Walk across their shadows.
          </div>
          <div
            style={{
              fontSize: "24px",
              color: "#E9D5FF",
              maxWidth: "820px",
              lineHeight: 1.4,
            }}
          >
            20 handcrafted shadow puzzles across 5 magical realms—from the
            Magical Attic to the Enchanted Forest and Magical Library.
          </div>
        </div>

        <div style={{ display: "flex", gap: "16px" }}>
          {[
            { label: "20 SOLVABLE LEVELS", color: "#FBBF24" },
            { label: "5 MAGICAL REALMS", color: "#C084FC" },
            { label: "REAL-TIME 3D SHADOWS", color: "#38BDF8" },
            { label: "FREE IN BROWSER", color: "#4ADE80" },
          ].map((pill) => (
            <div
              key={pill.label}
              style={{
                padding: "10px 18px",
                borderRadius: "10px",
                border: `2px solid ${pill.color}`,
                background: "rgba(20, 9, 36, 0.78)",
                color: pill.color,
                fontSize: "18px",
                fontWeight: 700,
              }}
            >
              {pill.label}
            </div>
          ))}
        </div>
      </div>
    ),
    { ...size }
  );
}
