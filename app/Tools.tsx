"use client";

import React, { useEffect, useState } from "react";

const KEY = "zatouna-prices";

export default function Tools({
  parts,
  target,
}: {
  parts: { kind: string; name: string }[];
  target: React.RefObject<HTMLElement | null>;
}) {
  const [open, setOpen] = useState(false);
  const [prices, setPrices] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setPrices(JSON.parse(localStorage.getItem(KEY) ?? "{}"));
    } catch {}
  }, []);

  const setPrice = (kind: string, value: string) => {
    const next = { ...prices, [kind]: value };
    setPrices(next);
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {}
  };

  const rows = new Map<string, { name: string; count: number }>();
  parts.forEach(({ kind, name }) => rows.set(kind, { name, count: (rows.get(kind)?.count ?? 0) + 1 }));
  const total = [...rows].reduce((sum, [kind, r]) => sum + r.count * (Number(prices[kind]) || 0), 0);
  const missing = [...rows.keys()].filter((kind) => !prices[kind]).length;

  const save = async (type: "png" | "pdf") => {
    const el = target.current;
    if (!el) return;
    setBusy(true);
    setError("");
    try {
      const { toPng } = await import("html-to-image");
      const url = await toPng(el, { pixelRatio: 2 });
      if (type === "png") {
        const a = document.createElement("a");
        a.href = url;
        a.download = "zatouna-circuit.png";
        a.click();
      } else {
        const { jsPDF } = await import("jspdf");
        const w = el.clientWidth;
        const h = el.clientHeight;
        const pdf = new jsPDF({ orientation: w > h ? "landscape" : "portrait", unit: "px", format: [w, h] });
        pdf.addImage(url, "PNG", 0, 0, pdf.internal.pageSize.getWidth(), pdf.internal.pageSize.getHeight());
        pdf.save("zatouna-circuit.pdf");
      }
    } catch {
      setError("الحفظ فشل. جرب تاني.");
    }
    setBusy(false);
  };

  const btn = "rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-sm font-bold disabled:opacity-50";

  return (
    <>
      <button onClick={() => setOpen((o) => !o)} className={`fixed bottom-4 right-4 z-50 shadow-xl text-slate-100 ${btn}`}>
        الأسعار والحفظ
      </button>
      {open && (
        <section
          onKeyDown={(e) => e.stopPropagation()}
          className="fixed bottom-20 right-4 z-50 w-80 max-w-[calc(100vw-2rem)] max-h-[70vh] overflow-y-auto rounded-2xl border border-slate-700 bg-slate-900 text-slate-100 p-4 shadow-2xl space-y-3"
        >
          <div className="flex gap-2">
            <button className={`flex-1 ${btn}`} disabled={busy} onClick={() => save("png")}>حفظ صورة</button>
            <button className={`flex-1 ${btn}`} disabled={busy} onClick={() => save("pdf")}>حفظ PDF</button>
          </div>
          {error && <p role="alert" className="text-xs text-rose-400">{error}</p>}
          <p className="text-xs text-slate-400">اكتب سعر القطعة بالجنيه من المحل، وهيتحفظ على جهازك.</p>
          {[...rows].map(([kind, r]) => (
            <div key={kind} className="flex items-center gap-2 text-sm">
              <a
                className="flex-1 underline decoration-slate-600"
                target="_blank"
                rel="noreferrer"
                href={`https://www.google.com/search?q=${encodeURIComponent(`سعر ${r.name} في مصر`)}`}
              >
                {r.name} × {r.count}
              </a>
              <input
                type="number"
                min="0"
                inputMode="decimal"
                aria-label={`سعر ${r.name}`}
                value={prices[kind] ?? ""}
                onChange={(e) => setPrice(kind, e.target.value)}
                className="w-20 rounded-md bg-slate-950 border border-slate-700 px-2 py-1"
              />
            </div>
          ))}
          <p className="font-bold border-t border-slate-700 pt-2">
            الإجمالي: {total} جنيه{missing > 0 ? ` (ناقص سعر ${missing})` : ""}
          </p>
        </section>
      )}
    </>
  );
}
