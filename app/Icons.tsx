import React from "react";

const paths = {
  play: "M7 4l13 8-13 8z",
  stop: "M6 6h12v12H6z",
  sun: "M12 8a4 4 0 100 8 4 4 0 000-8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M19 5l-1.5 1.5M6.5 17.5L5 19",
  moon: "M20 14.5A8.5 8.5 0 019.5 4a8.5 8.5 0 1010.5 10.5z",
  close: "M6 6l12 12M18 6L6 18",
  panel: "M4 4h16v16H4zM9 4v16",
  mic: "M12 3a3 3 0 013 3v5a3 3 0 01-6 0V6a3 3 0 013-3zM5 11a7 7 0 0014 0M12 18v3",
  micOff: "M4 4l16 16M9 9v2a3 3 0 004.5 2.6M15 10V6a3 3 0 00-5.7-1.3M5 11a7 7 0 0011 5.7M19 11a7 7 0 01-.4 2.3M12 18v3",
  video: "M3 7h12v10H3zM15 10l6-3v10l-6-3",
  videoOff: "M4 4l16 16M10 7h5v5M15 15v2H3V7h3M15 10l6-3v10l-3-1.5",
  phone: "M5 4h4l2 5-2.5 1.5a11 11 0 005 5L15 13l5 2v4a2 2 0 01-2 2A16 16 0 013 6a2 2 0 012-2z",
  hangup: "M3 15c5-6 13-6 18 0l-3 3-3-2v-3a9 9 0 00-6 0v3l-3 2z",
  minimize: "M9 4v5H4M15 20v-5h5M4 4l5 5M20 20l-5-5",
  expand: "M4 9V4h5M20 15v5h-5M4 4l6 6M20 20l-6-6",
};

export default function Icon({ name, size = 18 }: { name: keyof typeof paths; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="inline-block shrink-0">
      <path d={paths[name]} />
    </svg>
  );
}
