"use client";

import { useEffect, useState } from "react";
import { COMPONENT_CATALOG, type PlacedComponent, type Wire } from "../../data/catalog";
import { CHALLENGES, type Challenge } from "../../data/challenges";
import { generateCode } from "../../engine/codegen";
import { createZip, downloadBytes } from "../../engine/zip";
import { completeChallenge, loadPlayer, noticesFor, savePlayer } from "../../engine/gamification";
import { analyzeCircuit } from "../../engine";
import { createBoardIO } from "../../engine/boardBridge";
import { runSketch, type RuntimeResult } from "../../engine/arduinoRuntime";
import Icon from "../ui/Icons";
import { playSound } from "../../hooks/sound";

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
  const generated = generateCode(components, wires);
  const code = panel === "code" ? generated.code : "";

  const downloadIno = () => {
    downloadBytes(new TextEncoder().encode(code), `${generated.files[0].name}`, "text/plain");
  };

  const downloadZip = () => {
    const readme = `# Zatouna project\n\nBoard: ${generated.board}\nLibraries: ${generated.libraries.join(", ") || "none"}\nPins: ${generated.pinMap.length}\n`;
    const zip = createZip([...generated.files, { name: "README.md", content: readme }]);
    downloadBytes(zip, "zatouna-project.zip", "application/zip");
  };
  const solved = active?.solved(components, wires);
  useEffect(() => {
    if (solved) playSound("success");
  }, [solved]);
  const [notice, setNotice] = useState<string>("");
  const [run, setRun] = useState<RuntimeResult | null>(null);

  const runCode = () => {
    const analysis = analyzeCircuit(components, wires);
    const board = components.find((c) => ["arduino_uno", "arduino_mega", "esp32", "esp32_cam"].includes(c.kind)) ?? null;
    const { io, state } = createBoardIO(analysis, board);
    const result = runSketch(code, io, { loopIterations: 3, maxSteps: 200000 });
    setRun({
      ...result,
      serial: `${result.serial}${result.ok ? "" : `\n[error] ${result.error?.message} (line ${result.error?.line})`}\n[pins] ${Object.entries(state.outputs).map(([p, v]) => `D${p}=${v}`).join(" ") || "none"}`,
    });
  };

  useEffect(() => {
    if (!active || !solved) return;
    const result = completeChallenge(loadPlayer(), active.title, 40);
    savePlayer(result.state);
    const messages = noticesFor(result);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (messages.length) setNotice(messages.map((n) => n.text).join(" · "));
  }, [solved, active]);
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
          <span>
            {solved && <Icon name="check" size={16} />} {solved ? `برافو! خلصت: ${active.title}` : `التحدي: ${active.title}`}
            {notice && <span className="block text-xs text-amber-300">{notice}</span>}
          </span>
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
              <div className="flex flex-wrap gap-2">
                <button className={btn} onClick={() => navigator.clipboard?.writeText(code)}>انسخ الكود</button>
                <button className={btn} onClick={runCode}>شغّل الكود</button>
                <button className={btn} onClick={downloadIno}>تنزيل .ino</button>
                <button className={btn} onClick={downloadZip}>تصدير ZIP</button>
              </div>
              {generated.warnings.length > 0 && (
                <ul className="text-[11px] text-amber-400 space-y-1">
                  {generated.warnings.map((w, i) => (
                    <li key={i}><Icon name="warning" size={12} /> {w.message}</li>
                  ))}
                </ul>
              )}
              <pre dir="ltr" className="text-left text-xs overflow-x-auto rounded-lg bg-slate-950 p-3">{code}</pre>
              {run && (
                <div className="space-y-1">
                  <div className="text-[11px] font-bold text-cyan-400">
                    مخرجات التشغيل — {run.steps} خطوة · {run.timeMs}ms · {run.loopRuns} دورة
                  </div>
                  <pre dir="ltr" className="text-left text-[11px] overflow-x-auto rounded-lg bg-black/60 p-2 whitespace-pre-wrap">{run.serial || "(لا يوجد مخرجات)"}</pre>
                  {!run.ok && <div className="text-[11px] text-rose-400">توقف التنفيذ: {run.error?.message} (سطر {run.error?.line})</div>}
                </div>
              )}
            </>
          )}
        </section>
      )}
    </>
  );
}
