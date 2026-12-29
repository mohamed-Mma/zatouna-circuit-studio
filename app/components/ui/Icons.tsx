import React from "react";

const paths = {
  star: "M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z",
  check: "M5 12.5l4.5 4.5L19 7.5",
  warning: "M12 4l9 16H3zM12 10v4M12 17.5v.01",
  info: "M12 3a9 9 0 100 18 9 9 0 000-18zM12 11v6M12 7.5v.01",
  plug: "M9 3v5M15 3v5M6 8h12v3a6 6 0 01-12 0zM12 17v4",
  file: "M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6",
  device: "M7 3h10v18H7zM11 18h2",
  download: "M12 4v11M7 10l5 5 5-5M5 20h14",
  bulb: "M9 18h6M10 21h4M12 3a6 6 0 00-3.5 10.9c.6.5.9 1.1.9 1.8v.3h5.2v-.3c0-.7.3-1.3.9-1.8A6 6 0 0012 3z",
  cap: "M12 5l10 4-10 4L2 9zM6 11v5c3 2.5 9 2.5 12 0v-5M22 9v5",
  trophy: "M8 4h8v5a4 4 0 01-8 0zM8 6H4v1a4 4 0 004 4M16 6h4v1a4 4 0 01-4 4M12 13v4M8 20h8M10 17h4",
  clock: "M12 3a9 9 0 100 18 9 9 0 000-18zM12 7v5l3 2",
  flame: "M12 3c1 4 6 6 6 11a6 6 0 01-12 0c0-2 1-4 2.5-5 .3 2 1.2 3 2.5 3C13 9 10 7 12 3z",
  chevronDown: "M6 9l6 6 6-6",
  chevronRight: "M9 6l6 6-6 6",
  wrench: "M14.5 6.5a4 4 0 005 5L11 20a2.1 2.1 0 01-3-3l8.5-8.5M14.5 6.5a4 4 0 015-3l-2.5 2.5.5 2 2 .5L22 6",
  books: "M4 4h4v16H4zM8 4h4v16H8zM13.5 5l3.8-1 3.7 15-3.8 1z",
  medal: "M12 10a5 5 0 100 10 5 5 0 000-10zM9 11L6 3h4l2 5 2-5h4l-3 8",
  bolt: "M13 3L5 14h6l-1 7 8-11h-6z",
  rocket: "M12 3c4 2 5 7 3 12H9C7 10 8 5 12 3zM12 9v.01M9 12l-3 3v3l3-2M15 12l3 3v3l-3-2M11 18v3M13 18v3",
  gem: "M6 4h12l3 5-9 11L3 9zM3 9h18M9 9l3 11 3-11-3-5z",
  olive: "M9 8c3-2 8-1 9 3s-2 9-6 9-7-4-6-8c.4-1.7 1.5-3.2 3-4zM12 7c0-2 1.5-4 5-4 0 2.5-2 4-5 4",
  volume: "M4 9h4l5-4v14l-5-4H4zM16 9a4 4 0 010 6M19 6.5a8 8 0 010 11",
  volumeOff: "M4 9h4l5-4v14l-5-4H4zM17 9.5l5 5M22 9.5l-5 5",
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

export type IconName = keyof typeof paths;

export default function Icon({ name, size = 18, filled = false }: { name: IconName; size?: number; filled?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="inline-block shrink-0">
      <path d={paths[name]} />
    </svg>
  );
}
