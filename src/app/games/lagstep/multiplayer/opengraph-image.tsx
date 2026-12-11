import { ImageResponse } from "next/og";

export const alt = "Join Lagstep Online Multiplayer — 2–4 Player 3D Puzzle";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function LagstepMultiplayerOgImage() {
  return new ImageResponse(
    (
      <div
        style={{
          height: "100%",
          width: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "56px 64px",
          background: "linear-gradient(135deg, #080C17 0%, #111A33 60%, #1B1238 100%)",
          color: "#FFFFFF",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "12px",
            fontSize: 22,
            fontWeight: 700,
            color: "#32D9F5",
            letterSpacing: "0.14em",
            textTransform: "uppercase",
          }}
        >
          <span>●</span>
          <span>LAGSTEP MULTIPLAYER • 2–4 PLAYERS ONLINE</span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
          <div style={{ fontSize: 68, fontWeight: 900, lineHeight: 1.05 }}>
            Join My Lagstep Room
          </div>
          <div style={{ fontSize: 28, color: "#CBD5E1", maxWidth: 880 }}>
            Your runner follows your orb 2.0 seconds later. Pick a unique character and race
            or team up across giant 3D obstacle vaults.
          </div>
        </div>

        <div style={{ display: "flex", gap: "16px", fontSize: 20, fontWeight: 700 }}>
          <span style={{ background: "#F97316", color: "#0B0F1A", padding: "8px 18px", borderRadius: 999 }}>
            Ember
          </span>
          <span style={{ background: "#38BDF8", color: "#0B0F1A", padding: "8px 18px", borderRadius: 999 }}>
            Frost
          </span>
          <span style={{ background: "#34D399", color: "#0B0F1A", padding: "8px 18px", borderRadius: 999 }}>
            Moss
          </span>
          <span style={{ background: "#FACC15", color: "#0B0F1A", padding: "8px 18px", borderRadius: 999 }}>
            Volt
          </span>
          <span style={{ background: "#A855F7", color: "#FFFFFF", padding: "8px 18px", borderRadius: 999 }}>
            Shade
          </span>
        </div>
      </div>
    ),
    { ...size }
  );
}
