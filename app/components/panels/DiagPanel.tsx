"use client";

import React, { useMemo, useState } from "react";
import type { PlacedComponent, Wire } from "../../data/catalog";
import { COMPONENT_CATALOG } from "../../data/catalog";
import { analyzeCircuit } from "../../engine";
import { diagnose, summarize, type Fault } from "../../engine/debug";
import {
  formatMeasurement,
  MeasurementLog,
  readInstrument,
  type InstrumentKind,
  type InstrumentContext,
  type Measurement,
  type Probe,
} from "../../engine/instruments";
import { simulateTransient } from "../../engine/transient";
import Icon from "../ui/Icons";

interface DiagPanelProps {
  components: PlacedComponent[];
  wires: Wire[];
  dark: boolean;
  onFocus: (fault: Fault | null) => void;
  onClose: () => void;
}

const INSTRUMENTS: { id: InstrumentKind; label: string }[] = [
  { id: "multimeter", label: "ملتيميتر" },
  { id: "voltmeter", label: "فولتميتر" },
  { id: "ammeter", label: "أميميتر" },
  { id: "ohmmeter", label: "أوميتر" },
  { id: "continuity", label: "اختبار استمرارية" },
  { id: "oscilloscope", label: "أوسيلوسكوب" },
  { id: "logic-analyzer", label: "محلل منطقي" },
  { id: "frequency-counter", label: "عداد تردد" },
];

const severityColor: Record<string, string> = {
  error: "text-rose-400 border-rose-500/40 bg-rose-500/10",
  warning: "text-amber-400 border-amber-500/40 bg-amber-500/10",
  info: "text-cyan-400 border-cyan-500/40 bg-cyan-500/10",
};

export default function DiagPanel({ components, wires, dark, onFocus, onClose }: DiagPanelProps) {
  const [tab, setTab] = useState<"faults" | "instruments">("faults");
  const [instrument, setInstrument] = useState<InstrumentKind>("multimeter");
  const [red, setRed] = useState<string>("");
  const [black, setBlack] = useState<string>("");
  const [log, setLog] = useState<{ text: string; unit: string; t: number }[]>([]);
  const logRef = React.useRef(new MeasurementLog());

  const analysis = useMemo(() => analyzeCircuit(components, wires), [components, wires]);
  const faults = useMemo(() => diagnose(components, wires, analysis), [components, wires, analysis]);
  const counts = summarize(faults);

  const transient = useMemo(
    () => simulateTransient(analysis.netlist, { duration: 0.02, dt: 1e-5, sampleEvery: 4 }),
    [analysis]
  );
  const ctx: InstrumentContext = { netlist: analysis.netlist, dc: analysis.dc, transient };

  const pinOptions = useMemo(() => {
    const list: { key: string; label: string }[] = [];
    for (const c of components) {
      const spec = COMPONENT_CATALOG[c.kind];
      if (!spec) continue;
      for (const pin of spec.pins) list.push({ key: `${c.id}:${pin.id}`, label: `${spec.nameAr} · ${pin.label}` });
    }
    return list;
  }, [components]);

  const toProbe = (key: string): Probe | null => {
    if (!key) return null;
    const [compId, pinId] = key.split(":");
    return { compId, pinId };
  };

  const redProbe = toProbe(red);
  const blackProbe = toProbe(black);
  const measurement: Measurement | null = redProbe ? readInstrument(instrument, ctx, redProbe, blackProbe ?? undefined) : null;
  const shown = measurement ? formatMeasurement(measurement) : null;

  const takeReading = () => {
    if (!measurement || !shown) return;
    logRef.current.record(measurement, [redProbe!, ...(blackProbe ? [blackProbe] : [])], 0);
    setLog(logRef.current.all().map((entry) => ({ text: `${formatMeasurement(entry).text}`, unit: formatMeasurement(entry).unit, t: entry.t })));
  };

  const panel = dark ? "bg-slate-900/95 border-slate-700 text-slate-100" : "bg-white/95 border-slate-200 text-slate-800";
  const sub = dark ? "bg-slate-950 border-slate-800" : "bg-slate-50 border-slate-200";

  return (
    <div className={`absolute top-14 left-4 z-30 w-80 rounded-2xl border shadow-2xl backdrop-blur-md p-3 space-y-2 max-h-[calc(100vh-140px)] overflow-y-auto ${panel}`}>
      <div className="flex items-center justify-between">
        <span className="text-xs font-extrabold text-cyan-400">الفاحص وأجهزة القياس</span>
        <button onClick={onClose} className="text-xs opacity-60 hover:opacity-100 px-1.5" aria-label="إغلاق"><Icon name="close" size={14} /></button>
      </div>

      <div className="flex gap-1 text-[11px] font-bold">
        <button
          onClick={() => setTab("faults")}
          className={`px-2 py-1 rounded-lg ${tab === "faults" ? "bg-cyan-600 text-white" : dark ? "bg-slate-800" : "bg-slate-100"}`}
        >
          الأخطاء ({counts.errors + counts.warnings})
        </button>
        <button
          onClick={() => setTab("instruments")}
          className={`px-2 py-1 rounded-lg ${tab === "instruments" ? "bg-cyan-600 text-white" : dark ? "bg-slate-800" : "bg-slate-100"}`}
        >
          أجهزة القياس
        </button>
      </div>

      {tab === "faults" && (
        <div className="space-y-1.5">
          <div className="flex gap-2 text-[10px] opacity-70">
            <span className="text-rose-400">أخطاء: {counts.errors}</span>
            <span className="text-amber-400">تحذيرات: {counts.warnings}</span>
            <span className="text-cyan-400">ملاحظات: {counts.infos}</span>
          </div>
          {faults.length === 0 && (
            <div className={`p-2 rounded-xl border text-[11px] ${sub}`}>مفيش أخطاء — الدائرة سليمة.</div>
          )}
          {faults.map((fault) => (
            <button
              key={fault.id}
              onClick={() => onFocus(fault)}
              className={`w-full text-right p-2 rounded-xl border text-[11px] space-y-0.5 ${severityColor[fault.severity]}`}
            >
              <div className="font-extrabold">{fault.title}</div>
              <div className="opacity-80">{fault.detail}</div>
              <div className="opacity-70"><Icon name="bulb" size={11} /> {fault.suggestion}</div>
              {fault.measured?.voltage !== undefined && (
                <div className="font-mono text-[10px]">{fault.measured.voltage.toFixed(2)} V</div>
              )}
              {fault.measured?.current !== undefined && (
                <div className="font-mono text-[10px]">{(fault.measured.current * 1000).toFixed(1)} mA</div>
              )}
              {fault.measured?.power !== undefined && (
                <div className="font-mono text-[10px]">{fault.measured.power.toFixed(3)} W</div>
              )}
            </button>
          ))}
        </div>
      )}

      {tab === "instruments" && (
        <div className="space-y-2">
          <select
            value={instrument}
            onChange={(e) => setInstrument(e.target.value as InstrumentKind)}
            className={`w-full px-2 py-1 rounded-lg border text-[11px] ${sub}`}
          >
            {INSTRUMENTS.map((i) => (
              <option key={i.id} value={i.id}>{i.label}</option>
            ))}
          </select>

          <select value={red} onChange={(e) => setRed(e.target.value)} className={`w-full px-2 py-1 rounded-lg border text-[11px] ${sub}`}>
            <option value="">مجس أحمر (نقطة القياس)</option>
            {pinOptions.map((p) => (
              <option key={p.key} value={p.key}>{p.label}</option>
            ))}
          </select>
          <select value={black} onChange={(e) => setBlack(e.target.value)} className={`w-full px-2 py-1 rounded-lg border text-[11px] ${sub}`}>
            <option value="">مجس أسود (مرجعي)</option>
            {pinOptions.map((p) => (
              <option key={p.key} value={p.key}>{p.label}</option>
            ))}
          </select>

          <div className={`p-2 rounded-xl border ${sub}`}>
            {measurement && shown ? (
              <div className="flex items-baseline justify-between">
                <span className="text-[10px] opacity-70">{measurement.label} · {measurement.mode}</span>
                <span className="font-mono text-lg font-extrabold text-cyan-400">
                  {shown.text} <span className="text-xs">{shown.unit}</span>
                </span>
              </div>
            ) : (
              <span className="text-[11px] opacity-60">اختار نقطة قياس.</span>
            )}
            {measurement?.note && <div className="text-[10px] opacity-60 mt-1">{measurement.note}</div>}
            {measurement?.ac && <div className="text-[10px] text-amber-400 mt-1">قياس AC (RMS)</div>}
          </div>

          <button
            onClick={takeReading}
            disabled={!measurement}
            className="w-full px-2 py-1 rounded-lg text-[11px] font-bold bg-cyan-600 text-white disabled:opacity-40"
          >
            سجّل القياس
          </button>

          {log.length > 0 && (
            <div className={`p-2 rounded-xl border text-[10px] space-y-0.5 max-h-24 overflow-y-auto ${sub}`}>
              {log.map((entry, i) => (
                <div key={i} className="flex justify-between font-mono">
                  <span>#{i + 1}</span>
                  <span>{entry.text} {entry.unit}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
