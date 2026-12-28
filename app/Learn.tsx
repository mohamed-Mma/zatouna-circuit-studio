"use client";

import { useState } from "react";
import { COMPONENT_CATALOG, type PlacedComponent, type Wire } from "./catalog";
import { CHALLENGES, type Challenge } from "./challenges";
import { arduinoCode } from "./arduino";

export default function Learn({
  components,
  wires,
  onStart,
}: {
  components: PlacedComponent[];
  wires: Wire[];
  onStart: (parts: PlacedComponent[]) => void;
}) {
  const [panel, setPanel] = useState<"challenges" | "code" | null>(null);
  const [active, setActive] = useState<Challenge | null>(null);
  const code = panel === "code" ? arduinoCode(components, wires) : "";
  const solved = active?.solved(components, wires);
  const btn = "px-2.5 py-1.5 border border-slate-500";

  const start = (challenge: Challenge) => {
    if (!window.confirm("اللوحة هتتمسح علشان التحدي (تقدر ترجعها بزرار تراجع). نكمل؟")) return;
    setActive(challenge);
    setPanel(null);
    onStart(
      challenge.parts.map((kind, i) => ({
        id: `ch_${i}`, kind, x: 60 + (i % 2) * 280, y: 80 + Math.floor(i / 2) * 230, isOn: true, sliderValue: 50,
      }))
    );
  };

  return (
    <>
      <button className={btn} onClick={() => setPanel(panel === "challenges" ? null : "challenges")}>تحديات</button>
      <button className={btn} onClick={() => setPanel(panel === "code" ? null : "code")}>كود أردوينو</button>

      {active && (
        <div role="status" className="fixed bottom-20 inset-x-0 mx-auto w-fit max-w-[90vw] z-40 flex items-center gap-3 rounded-xl border border-slate-600 bg-slate-900 text-slate-100 px-4 py-2 text-sm shadow-xl">
          <span>{solved ? `✅ برافو! خلصت: ${active.title}` : `التحدي: ${active.title}`}</span>
          <button className="underline" onClick={() => setActive(null)}>إغلاق</button>
        </div>
      )}

      {panel && (
        <section className="fixed top-24 inset-x-0 mx-auto w-[min(28rem,92vw)] max-h-[60vh] overflow-auto z-50 rounded-2xl border border-slate-700 bg-slate-900 text-slate-100 p-4 shadow-2xl space-y-3 text-sm select-text">
          <button className="underline" onClick={() => setPanel(null)}>إغلاق</button>
          {panel === "challenges" ? (
            CHALLENGES.map((c) => (
              <button key={c.title} className="block w-full text-right border border-slate-700 p-3" onClick={() => start(c)}>
                {c.title}
                <span className="block text-xs font-normal text-slate-400">{c.parts.map((k) => COMPONENT_CATALOG[k].nameAr).join(" + ")}</span>
              </button>
            ))
          ) : (
            <>
              <button className={btn} onClick={() => navigator.clipboard?.writeText(code)}>انسخ الكود</button>
              <pre dir="ltr" className="text-left text-xs overflow-x-auto rounded-lg bg-slate-950 p-3">{code}</pre>
            </>
          )}
        </section>
      )}
    </>
  );
}
