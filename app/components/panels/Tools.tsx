"use client";

import React, { useEffect, useState } from "react";
import CalcPanel from "./CalcPanel";
import { analyzeCircuit } from "../../engine";
import { createZip, downloadBytes } from "../../engine/zip";
import {
  bomToCsv,
  buildBom,
  circuitReport,
  circuitToSvg,
  componentReportToCsv,
  componentReport,
  printLayout,
  projectDocumentation,
  simulationReport,
  simulationReportToCsv,
} from "../../engine/reports";
import type { PlacedComponent, Wire } from "../../data/catalog";

const KEY = "zatouna-prices";

export default function Tools({
  parts,
  target,
  components = [],
  wires = [],
}: {
  parts: { kind: string; name: string }[];
  target: React.RefObject<HTMLElement | null>;
  components?: PlacedComponent[];
  wires?: Wire[];
}) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"prices" | "calculators" | "export">("prices");
  const [prices, setPrices] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  // Calculators state
  const [ohmV, setOhmV] = useState("5");
  const [ohmR, setOhmR] = useState("220");
  const [ohmI, setOhmI] = useState("");
  const [ledVf, setLedVf] = useState("2");
  const [ledVs, setLedVs] = useState("5");
  const [ledI, setLedI] = useState("20");
  const [divVin, setDivVin] = useState("12");
  const [divR1, setDivR1] = useState("10000");
  const [divR2, setDivR2] = useState("5000");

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

  const analysis = analyzeCircuit(components, wires);
  const priceMap = Object.fromEntries(
    Object.entries(prices).map(([kind, value]) => [kind, Number(value) || 0])
  ) as Record<string, number>;

  const exportSvg = () => {
    const svg = circuitToSvg(components, wires, { analysis, showValues: true });
    downloadBytes(new TextEncoder().encode(svg), "zatouna-circuit.svg", "image/svg+xml");
  };
  const exportBom = () =>
    downloadBytes(new TextEncoder().encode(bomToCsv(buildBom(components, priceMap))), "zatouna-bom.csv", "text/csv");
  const exportComponents = () =>
    downloadBytes(
      new TextEncoder().encode(componentReportToCsv(componentReport(components, analysis))),
      "zatouna-components.csv",
      "text/csv"
    );
  const exportSimulation = () =>
    downloadBytes(
      new TextEncoder().encode(simulationReportToCsv(simulationReport(analysis))),
      "zatouna-simulation.csv",
      "text/csv"
    );
  const exportReport = () =>
    downloadBytes(new TextEncoder().encode(circuitReport(components, wires, analysis)), "zatouna-report.md", "text/markdown");
  const exportDocs = () =>
    downloadBytes(
      new TextEncoder().encode(projectDocumentation(components, wires, analysis, "مشروع زتونة", priceMap)),
      "zatouna-docs.md",
      "text/markdown"
    );
  const exportPrint = () => {
    const html = printLayout(circuitToSvg(components, wires, { analysis, showValues: true }), "تقرير الدائرة");
    downloadBytes(new TextEncoder().encode(html), "zatouna-print.html", "text/html");
  };
  const exportProjectZip = () => {
    const zip = createZip([
      { name: "project.json", content: JSON.stringify({ components, wires }, null, 2) },
      { name: "report.md", content: circuitReport(components, wires, analysis) },
      { name: "bom.csv", content: bomToCsv(buildBom(components, priceMap)) },
      { name: "circuit.svg", content: circuitToSvg(components, wires, { analysis }) },
    ]);
    downloadBytes(zip, "zatouna-project.zip", "application/zip");
  };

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

  const calcOhm = () => {
    const v = parseFloat(ohmV), r = parseFloat(ohmR);
    if (v && r) setOhmI(((v / r) * 1000).toFixed(2));
  };

  const calcLedResistor = () => {
    const vs = parseFloat(ledVs), vf = parseFloat(ledVf), i = parseFloat(ledI) / 1000;
    if (vs && vf && i) {
      const r = (vs - vf) / i;
      return Math.max(0, Math.round(r));
    }
    return null;
  };

  const calcDivider = () => {
    const vin = parseFloat(divVin), r1 = parseFloat(divR1), r2 = parseFloat(divR2);
    if (vin && r1 && r2) return ((vin * r2) / (r1 + r2)).toFixed(2);
    return null;
  };

  const btn = "rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-sm font-bold disabled:opacity-50";
  const inputCls = "w-full rounded-md bg-slate-950 border border-slate-700 px-2 py-1 text-sm";

  return (
    <>
      <button onClick={() => setOpen((o) => !o)} className={`fixed bottom-4 right-4 z-50 shadow-xl text-slate-100 ${btn}`}>
        أدوات وحسابات
      </button>
      {open && (
        <section
          onKeyDown={(e) => e.stopPropagation()}
          className="fixed bottom-20 right-4 z-50 w-96 max-w-[calc(100vw-2rem)] max-h-[75vh] overflow-y-auto rounded-2xl border border-slate-700 bg-slate-900 text-slate-100 p-4 shadow-2xl space-y-3"
        >
          <div className="flex gap-1 text-xs font-bold">
            <button className={`flex-1 py-1.5 rounded ${tab === "prices" ? "bg-cyan-600" : "bg-slate-800"}`} onClick={() => setTab("prices")}>الأسعار</button>
            <button className={`flex-1 py-1.5 rounded ${tab === "calculators" ? "bg-cyan-600" : "bg-slate-800"}`} onClick={() => setTab("calculators")}>حاسبات</button>
            <button className={`flex-1 py-1.5 rounded ${tab === "export" ? "bg-cyan-600" : "bg-slate-800"}`} onClick={() => setTab("export")}>تصدير</button>
          </div>

          {tab === "export" && (
            <div className="space-y-2">
              <div className="flex gap-2">
                <button className={`flex-1 ${btn}`} disabled={busy} onClick={() => save("png")}>حفظ PNG</button>
                <button className={`flex-1 ${btn}`} disabled={busy} onClick={() => save("pdf")}>حفظ PDF</button>
              </div>
              {error && <p role="alert" className="text-xs text-rose-400">{error}</p>}
              <p className="text-xs text-slate-400">تصدير اللوحة كصورة أو PDF.</p>
            </div>
          )}

          {tab === "export" && (
            <div className="border-t border-slate-700 pt-2 space-y-1">
              <div className="text-[11px] font-bold text-cyan-400">مركز التصدير</div>
              <div className="grid grid-cols-2 gap-1">
                <button className="px-2 py-1 rounded bg-slate-800 text-[11px]" onClick={exportSvg}>SVG</button>
                <button className="px-2 py-1 rounded bg-slate-800 text-[11px]" onClick={exportBom}>BOM CSV</button>
                <button className="px-2 py-1 rounded bg-slate-800 text-[11px]" onClick={exportComponents}>قائمة المكونات</button>
                <button className="px-2 py-1 rounded bg-slate-800 text-[11px]" onClick={exportSimulation}>نتائج المحاكاة</button>
                <button className="px-2 py-1 rounded bg-slate-800 text-[11px]" onClick={exportReport}>تقرير الدائرة</button>
                <button className="px-2 py-1 rounded bg-slate-800 text-[11px]" onClick={exportDocs}>مستندات المشروع</button>
                <button className="px-2 py-1 rounded bg-slate-800 text-[11px]" onClick={exportPrint}>تخطيط طباعة</button>
                <button className="px-2 py-1 rounded bg-slate-800 text-[11px]" onClick={exportProjectZip}>ZIP كامل</button>
              </div>
              <button
                className="w-full px-2 py-1 rounded bg-slate-800 text-[11px]"
                onClick={() => save("png")}
              >
                PNG بدقة عالية (2×)
              </button>
            </div>
          )}

          {tab === "prices" && (
            <>
              <p className="text-xs text-slate-400">اكتب سعر القطعة بالجنيه، وهيتحفظ على جهازك.</p>
              {[...rows].map(([kind, r]) => (
                <div key={kind} className="flex items-center gap-2 text-sm">
                  <span className="flex-1">{r.name} × {r.count}</span>
                  <input
                    type="number"
                    min="0"
                    value={prices[kind] ?? ""}
                    onChange={(e) => setPrice(kind, e.target.value)}
                    className="w-20 rounded-md bg-slate-950 border border-slate-700 px-2 py-1"
                  />
                </div>
              ))}
              <p className="font-bold border-t border-slate-700 pt-2">
                الإجمالي: {total} جنيه{missing > 0 ? ` (ناقص ${missing})` : ""}
              </p>
            </>
          )}

          {tab === "calculators" && (
            <div className="space-y-4 text-sm">
              <div className="border border-slate-700 rounded-xl p-3 space-y-2">
                <h3 className="font-bold text-cyan-400">قانون أوم (Ohm&apos;s Law)</h3>
                <div className="grid grid-cols-2 gap-2">
                  <label>الجهد V (فولت)<input className={inputCls} value={ohmV} onChange={(e) => setOhmV(e.target.value)} /></label>
                  <label>المقاومة R (أوم)<input className={inputCls} value={ohmR} onChange={(e) => setOhmR(e.target.value)} /></label>
                </div>
                <button className={btn} onClick={calcOhm}>احسب التيار</button>
                {ohmI && <p className="font-mono text-emerald-400">التيار = {ohmI} mA</p>}
              </div>

              <div className="border border-slate-700 rounded-xl p-3 space-y-2">
                <h3 className="font-bold text-cyan-400">مقاومة الليد (LED Resistor)</h3>
                <div className="grid grid-cols-3 gap-1 text-xs">
                  <label>Vs<input className={inputCls} value={ledVs} onChange={(e) => setLedVs(e.target.value)} /></label>
                  <label>Vf<input className={inputCls} value={ledVf} onChange={(e) => setLedVf(e.target.value)} /></label>
                  <label>I (mA)<input className={inputCls} value={ledI} onChange={(e) => setLedI(e.target.value)} /></label>
                </div>
                {calcLedResistor() !== null && (
                  <p className="font-mono text-emerald-400">المقاومة المطلوبة ≈ {calcLedResistor()} Ω</p>
                )}
              </div>

              <div className="border border-slate-700 rounded-xl p-3 space-y-2">
                <h3 className="font-bold text-cyan-400">مقسم الجهد (Voltage Divider)</h3>
                <div className="grid grid-cols-3 gap-1 text-xs">
                  <label>Vin<input className={inputCls} value={divVin} onChange={(e) => setDivVin(e.target.value)} /></label>
                  <label>R1<input className={inputCls} value={divR1} onChange={(e) => setDivR1(e.target.value)} /></label>
                  <label>R2<input className={inputCls} value={divR2} onChange={(e) => setDivR2(e.target.value)} /></label>
                </div>
                {calcDivider() && <p className="font-mono text-emerald-400">Vout = {calcDivider()} V</p>}
              </div>

              <div className="border-t border-slate-700 pt-3">
                <CalcPanel />
              </div>
              <p className="text-[10px] text-slate-500">الحاسبات تعليمية مبسطة. راجع الداتاشيت للمشاريع الحقيقية.</p>
            </div>
          )}
        </section>
      )}
    </>
  );
}
