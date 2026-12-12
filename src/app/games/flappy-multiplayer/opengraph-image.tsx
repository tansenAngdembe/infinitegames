import { ImageResponse } from "next/og";

export const alt = "Flappy Multiplayer – 4-Player 3D Online Bird Race on PlayGrid";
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
          padding: "64px",
          background: "linear-gradient(135deg, #DCECF8 0%, #F7F8FA 55%, #E8F3EC 100%)",
          color: "#20242C",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
          <div
            style={{
              width: "44px",
              height: "44px",
              borderRadius: "10px",
              background: "#526B8A",
              color: "#FFFFFF",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "22px",
              fontWeight: 700,
            }}
          >
            PG
          </div>
          <span style={{ fontSize: "24px", fontWeight: 700, color: "#526B8A" }}>
            PlayGrid Online Arcade
          </span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          <div
            style={{
              display: "flex",
              alignSelf: "flex-start",
              padding: "8px 18px",
              borderRadius: "999px",
              background: "#FFFFFF",
              border: "1px solid #CBD5E1",
              fontSize: "20px",
              fontWeight: 600,
              color: "#2F7D57",
            }}
          >
            Up to 4 Players · 10 Stylized 3D Birds · Free Browser Game
          </div>
          <div
            style={{
              fontSize: "64px",
              fontWeight: 800,
              lineHeight: 1.08,
              letterSpacing: "-0.02em",
            }}
          >
            Flappy Multiplayer
          </div>
          <div
            style={{
              fontSize: "26px",
              color: "#4B5563",
              maxWidth: "820px",
              lineHeight: 1.35,
            }}
          >
            Create a private room, share an invite link, or join random online
            opponents in real-time 3D browser matches.
          </div>
        </div>

        <div style={{ display: "flex", gap: "14px" }}>
          {["#F2C14E", "#4FA8E8", "#DC3D4B", "#4CC997", "#8657C5"].map(
            (color, idx) => (
              <div
                key={idx}
                style={{
                  width: "44px",
                  height: "44px",
                  borderRadius: "999px",
                  background: color,
                  border: "4px solid #FFFFFF",
                }}
              />
            )
          )}
        </div>
      </div>
    ),
    { ...size }
  );
}
