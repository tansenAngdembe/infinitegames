import { ImageResponse } from "next/og";

export const alt = "Echo Heist — 3D Solo Stealth Heist Game on PlayGrid";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function EchoHeistOpenGraphImage() {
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
            "linear-gradient(135deg, #060B18 0%, #0E1730 55%, #1A1038 100%)",
          color: "#F8FAFC",
          fontFamily: "sans-serif",
          position: "relative",
        }}
      >
        {/* Top Tag Row */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "12px",
              padding: "10px 20px",
              borderRadius: "999px",
              border: "2px solid rgba(34, 211, 238, 0.55)",
              background: "rgba(6, 182, 212, 0.14)",
              color: "#67E8F9",
              fontSize: "20px",
              fontWeight: 700,
              letterSpacing: "0.14em",
            }}
          >
            3D NEO-NOIR STEALTH HEIST
          </div>
          <div
            style={{
              fontSize: "24px",
              fontWeight: 700,
              color: "#94A3B8",
            }}
          >
            PlayGrid
          </div>
        </div>

        {/* Center Hero Copy */}
        <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
          <div
            style={{
              fontSize: "86px",
              fontWeight: 900,
              letterSpacing: "-0.03em",
              lineHeight: 1.02,
              color: "#FFFFFF",
            }}
          >
            ECHO HEIST
          </div>
          <div
            style={{
              fontSize: "34px",
              fontWeight: 600,
              color: "#C084FC",
            }}
          >
            Your own past runs become the guards.
          </div>
          <div
            style={{
              fontSize: "24px",
              color: "#CBD5E1",
              maxWidth: "820px",
              lineHeight: 1.4,
            }}
          >
            Steal every amber gem, dodge up to 6 neon ghost Echoes replaying
            your exact previous paths, and escape through the portal.
          </div>
        </div>

        {/* Bottom Feature Pills */}
        <div style={{ display: "flex", gap: "16px" }}>
          {[
            { label: "ENDLESS MODE", color: "#22D3EE" },
            { label: "DAILY VAULT", color: "#FBBF24" },
            { label: "PRACTICE + TUTORIAL", color: "#A855F7" },
            { label: "100% FREE IN BROWSER", color: "#4ADE80" },
          ].map((pill) => (
            <div
              key={pill.label}
              style={{
                padding: "10px 18px",
                borderRadius: "10px",
                border: `2px solid ${pill.color}`,
                background: "rgba(15, 23, 42, 0.78)",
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
