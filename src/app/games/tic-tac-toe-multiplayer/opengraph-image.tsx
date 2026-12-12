import { ImageResponse } from "next/og";

export const alt =
  "Tic Tac Toe Multiplayer – 3×3, 4×4 & 5×5 Online Strategy on PlayGrid";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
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
            "linear-gradient(135deg, #F7F8FA 0%, #EDF2F7 60%, #E2E8F0 100%)",
          fontFamily: "sans-serif",
          color: "#20242C",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <div
            style={{
              background: "#526B8A",
              color: "#FFFFFF",
              padding: "8px 18px",
              borderRadius: 10,
              fontSize: 22,
              fontWeight: 700,
            }}
          >
            PLAYGRID MULTIPLAYER
          </div>
          <div
            style={{
              background: "#DCFCE7",
              color: "#166534",
              padding: "8px 16px",
              borderRadius: 999,
              fontSize: 20,
              fontWeight: 700,
            }}
          >
            2 Players Live Online
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div style={{ fontSize: 64, fontWeight: 800, lineHeight: 1.08 }}>
            Tic Tac Toe Multiplayer
          </div>
          <div style={{ fontSize: 28, color: "#4A5568", maxWidth: 920 }}>
            Private room codes, random matchmaking, 3×3 / 4×4 / 5×5 boards, Best
            of 3 &amp; Best of 5 — zero registration required.
          </div>
        </div>

        <div style={{ display: "flex", gap: 18 }}>
          {["3×3 Classic", "4×4 Advanced", "5×5 Expert"].map((label) => (
            <div
              key={label}
              style={{
                background: "#FFFFFF",
                border: "2px solid #CBD5E1",
                borderRadius: 14,
                padding: "14px 26px",
                fontSize: 24,
                fontWeight: 700,
                color: "#20242C",
              }}
            >
              {label}
            </div>
          ))}
        </div>
      </div>
    ),
    { ...size }
  );
}
