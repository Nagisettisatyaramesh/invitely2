import { ImageResponse } from "next/og";

export function invitationMark(size: { width: number; height: number }) {
  const scale = size.width / 64;

  return new ImageResponse(
    <div style={{
      position: "relative", display: "flex", alignItems: "center", justifyContent: "center",
      width: "100%", height: "100%", background: "#354833",
    }}>
      <div style={{
        position: "relative", display: "flex", width: 44 * scale, height: 31 * scale,
        background: "#fbefd6", borderRadius: 4 * scale,
      }}>
        <div style={{
          position: "absolute", display: "flex", width: 23 * scale, height: 2 * scale,
          top: 5 * scale, left: 4 * scale, background: "#826b45",
          transform: "rotate(35deg)", transformOrigin: "left center",
        }} />
        <div style={{
          position: "absolute", display: "flex", width: 23 * scale, height: 2 * scale,
          top: 5 * scale, right: 4 * scale, background: "#826b45",
          transform: "rotate(-35deg)", transformOrigin: "right center",
        }} />
        <div style={{
          position: "absolute", display: "flex", width: 13 * scale, height: 13 * scale,
          top: 12 * scale, left: 15.5 * scale, borderRadius: "50%", background: "#a44531",
          border: `${1 * scale}px solid #fbefd6`,
        }} />
      </div>
    </div>,
    size,
  );
}
