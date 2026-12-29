import React from "react";

// شعار زتونة: زيتونة فيها رمز كهربا، طالع منها مسارات دايرة
export default function Logo({ size = 36, animated = false }: { size?: number; animated?: boolean }) {
  const trace = animated ? "logo-trace" : undefined;
  return (
    <svg width={size} height={size} viewBox="0 0 192 192" aria-hidden="true" className="shrink-0">
      <defs>
        <linearGradient id="zatouna-olive" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#d9f99d" />
          <stop offset=".45" stopColor="#84cc16" />
          <stop offset="1" stopColor="#3f6212" />
        </linearGradient>
      </defs>
      <rect width="192" height="192" rx="44" fill="#0f172a" />
      <g fill="none" stroke="#22d3ee" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round">
        <path className={trace} pathLength={1} d="M26 146h22l18-16" />
        <path className={trace} pathLength={1} d="M100 58V44l18-16h22" />
      </g>
      <circle cx="26" cy="146" r="9" fill="#22d3ee" />
      <circle cx="148" cy="28" r="9" fill="#22d3ee" />
      <ellipse cx="94" cy="110" rx="42" ry="55" transform="rotate(35 94 110)" fill="url(#zatouna-olive)" />
      <path d="M106 50c6-18 28-24 48-14-8 20-28 28-48 14z" fill="#4ade80" />
      <path d="M104 93L83 118h16l-9 22 26-31h-16z" fill="#0f172a" />
    </svg>
  );
}
