import { ImageResponse } from "next/og";

export const alt = "Bagh-Chal 3D — Traditional Nepali Tigers & Goats Strategy Game";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function BaghChalOpenGraphImage() {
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
            "radial-gradient(circle at 72% 42%, #78350F 0%, #27150B 56%, #110905 100%)",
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
          <span>NEPALI HERITAGE 3D</span>
          <span>·</span>
          <span>4 TIGERS VS 20 GOATS</span>
          <span>·</span>
          <span>SOLO & 2P ONLINE</span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "16px", maxWidth: "860px" }}>
          <div style={{ fontSize: "86px", fontWeight: 900, lineHeight: 1.0 }}>
            BAGH-CHAL 3D
          </div>
          <div style={{ fontSize: "30px", color: "#FDE68A", lineHeight: 1.35 }}>
            Carved 25-point wooden courtyard board, 3D Tigers & Goats, 7-lesson interactive tutorial, 4 AI tiers, and live 2-player online rooms.
          </div>
        </div>

        <div style={{ display: "flex", gap: "18px", fontSize: "22px", fontWeight: 700 }}>
          <span
            style={{
              padding: "10px 24px",
              borderRadius: "999px",
              background: "#F59E0B",
              color: "#1C1917",
            }}
          >
            Play Free in Browser
          </span>
          <span
            style={{
              padding: "10px 24px",
              borderRadius: "999px",
              border: "2px solid #38BDF8",
              color: "#E0F2FE",
            }}
          >
            Solo Campaign · Online Rooms · Quick Match
          </span>
        </div>
      </div>
    ),
    { ...size }
  );
}
