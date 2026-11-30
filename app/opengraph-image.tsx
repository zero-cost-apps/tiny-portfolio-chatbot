import { ImageResponse } from "next/og";

export const alt =
  "bots-everywhere — Turn any portfolio website into an embeddable AI chatbot";
export const size = {
  width: 1200,
  height: 630,
};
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
          padding: "64px 72px",
          background: "linear-gradient(135deg, #09090b 0%, #18181b 60%, #1e293b 100%)",
          color: "#fafafa",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "14px",
            fontSize: "28px",
            fontWeight: 700,
            letterSpacing: "-0.02em",
          }}
        >
          <div
            style={{
              width: "18px",
              height: "18px",
              borderRadius: "9999px",
              background: "#2563eb",
            }}
          />
          <span>bots-everywhere</span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          <div
            style={{
              fontSize: "58px",
              fontWeight: 700,
              lineHeight: 1.12,
              letterSpacing: "-0.03em",
              maxWidth: "980px",
            }}
          >
            Turn any portfolio website into an embeddable AI chatbot
          </div>
          <div
            style={{
              fontSize: "26px",
              lineHeight: 1.4,
              color: "#a1a1aa",
              maxWidth: "900px",
            }}
          >
            First-person answers grounded in your public pages, source citations,
            and a one-line script widget.
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            fontSize: "22px",
            color: "#d4d4d8",
          }}
        >
          <span>bots-everywhere.vercel.app</span>
          <span style={{ color: "#60a5fa" }}>No signup required</span>
        </div>
      </div>
    ),
    {
      ...size,
    }
  );
}
