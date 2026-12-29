"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import type { PlacedComponent, Wire } from "../../data/catalog";
import { COMPONENT_CATALOG } from "../../data/catalog";
import { buildNetlist } from "../../engine/netlist";
import { simulateTransient } from "../../engine/transient";
import { waveformValue, type Waveform } from "../../engine/signals";
import Icon from "../ui/Icons";

interface TimeLabProps {
  components: PlacedComponent[];
  wires: Wire[];
  dark: boolean;
  onClose: () => void;
}

const SPEEDS = [0.25, 1, 2, 5, 10];

/** Time-domain lab: timeline, speed control, pause/resume/restart and graphs. */
export default function TimeLab({ components, wires, dark, onClose }: TimeLabProps) {
  const [running, setRunning] = useState(true);
  const [speed, setSpeed] = useState(1);
  const [duration, setDuration] = useState(0.2);
  const [probe, setProbe] = useState<string>("");
  const [probe2, setProbe2] = useState<string>("");
  const [t, setT] = useState(0);
  const [sourceHz, setSourceHz] = useState(0);
  const raf = useRef<number | null>(null);
  const last = useRef<number>(0);

  const netlist = useMemo(() => buildNetlist(components, wires), [components, wires]);

  const pinOptions = useMemo(() => {
    const list: { key: string; label: string }[] = [];
    for (const c of components) {
      const spec = COMPONENT_CATALOG[c.kind];
      if (!spec) continue;
      for (const pin of spec.pins) {
        list.push({ key: `${c.id}:${pin.id}`, label: `${spec.nameAr} · ${pin.label}` });
      }
    }
    return list;
  }, [components]);

  const simulation = useMemo(() => {
    const dt = Math.max(1e-6, duration / 4000);
    const wave: Waveform = { type: "dc", amplitude: 0, offset: 0, frequency: sourceHz, duty: 0.5, phase: 0, delay: 0 };
    return simulateTransient(netlist, {
      duration,
      dt,
      sampleEvery: 4,
      sourceValue: (e, time) => {
        if (sourceHz <= 0 || e.kind !== "vsource") return undefined;
        return waveformValue({ ...wave, type: "pulse", amplitude: e.value }, time);
      },
    });
  }, [netlist, duration, sourceHz]);

  useEffect(() => {
    if (!running) return;
    const tick = (now: number) => {
      if (!last.current) last.current = now;
      const elapsed = (now - last.current) / 1000;
      last.current = now;
      setT((prev) => {
        const next = prev + elapsed * speed;
        return next >= duration ? duration : next;
      });
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => {
      if (raf.current) cancelAnimationFrame(raf.current);
      last.current = 0;
    };
  }, [running, speed, duration]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (t >= duration && running) setRunning(false);
  }, [t, duration, running]);

  const restart = () => {
    setT(0);
    setRunning(true);
  };

  const nodeOf = (key: string) => {
    const [compId, pinId] = key.split(":");
    const node = netlist.nodes.find((n) => n.terminals.some((x) => x.compId === compId && x.pinId === pinId));
    return node?.id ?? null;
  };

  const seriesFor = (key: string): number[] => {
    if (!key) return [];
    const node = nodeOf(key);
    if (node === null) return [];
    return simulation.samples.map((s) => s.voltages[node] ?? 0);
  };

  const s1 = seriesFor(probe);
  const s2 = seriesFor(probe2);
  const visible = simulation.samples.filter((s) => s.t <= t);
  const idx = Math.max(0, visible.length - 1);
  const current1 = s1.length ? s1[Math.min(idx, s1.length - 1)] : 0;
  const current2 = s2.length ? s2[Math.min(idx, s2.length - 1)] : 0;

  const W = 460;
  const H = 130;
  const allValues = [...s1, ...s2];
  const maxV = Math.max(1, ...allValues);
  const minV = Math.min(0, ...allValues);
  const span = Math.max(0.5, maxV - minV);
  const path = (series: number[]) =>
    series
      .map((v, i) => {
        const x = (i / Math.max(1, series.length - 1)) * W;
        const y = H - ((v - minV) / span) * H;
        return `${i === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`;
      })
      .join(" ");

  const panel = dark ? "bg-slate-900/95 border-slate-700 text-slate-100" : "bg-white/95 border-slate-200 text-slate-800";
  const sub = dark ? "bg-slate-950 border-slate-800" : "bg-slate-50 border-slate-200";

  return (
    <div className={`absolute bottom-4 left-4 z-30 w-[520px] rounded-2xl border shadow-2xl backdrop-blur-md p-3 space-y-2 ${panel}`}>
      <div className="flex items-center justify-between">
        <span className="text-xs font-extrabold text-cyan-400">مختبر الزمن — Timeline</span>
        <button onClick={onClose} className="text-xs opacity-60 hover:opacity-100 px-1.5" aria-label="إغلاق"><Icon name="close" size={14} /></button>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs">
        <button
          onClick={() => setRunning((r) => !r)}
          className={`px-3 py-1 rounded-lg font-bold ${running ? "bg-amber-500 text-slate-950" : "bg-emerald-600 text-white"}`}
        >
          {running ? "إيقاف مؤقت" : "تشغيل"}
        </button>
        <button onClick={restart} className="px-3 py-1 rounded-lg font-bold bg-slate-700 text-white">إعادة من البداية</button>
        <label className="flex items-center gap-1">
          <span className="opacity-70">السرعة</span>
          <select
            value={speed}
            onChange={(e) => setSpeed(Number(e.target.value))}
            className={`px-2 py-1 rounded-lg border ${sub}`}
          >
            {SPEEDS.map((s) => (
              <option key={s} value={s}>{s}×</option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-1">
          <span className="opacity-70">المدة</span>
          <select
            value={duration}
            onChange={(e) => setDuration(Number(e.target.value))}
            className={`px-2 py-1 rounded-lg border ${sub}`}
          >
            {[0.02, 0.05, 0.1, 0.2, 0.5, 1].map((d) => (
              <option key={d} value={d}>{d}s</option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-1">
          <span className="opacity-70">تردد المصدر</span>
          <input
            type="number"
            min={0}
            max={5000}
            value={sourceHz}
            onChange={(e) => setSourceHz(Math.max(0, Number(e.target.value)))}
            className={`w-16 px-2 py-1 rounded-lg border ${sub}`}
          />
          <span className="opacity-60">Hz</span>
        </label>
      </div>

      <input
        type="range"
        min={0}
        max={duration}
        step={duration / 500}
        value={t}
        onChange={(e) => {
          setRunning(false);
          setT(Number(e.target.value));
        }}
        className="w-full accent-cyan-400"
        aria-label="موضع الزمن"
      />
      <div className="flex justify-between text-[10px] opacity-60 font-mono">
        <span>t = {t.toFixed(4)} s</span>
        <span>خطوات: {simulation.steps} · dt: {simulation.dt.toExponential(1)}s</span>
      </div>

      <div className="flex flex-wrap gap-2 text-[11px]">
        <select value={probe} onChange={(e) => setProbe(e.target.value)} className={`px-2 py-1 rounded-lg border ${sub}`}>
          <option value="">اختر نقطة قياس</option>
          {pinOptions.map((p) => (
            <option key={p.key} value={p.key}>{p.label}</option>
          ))}
        </select>
        <select value={probe2} onChange={(e) => setProbe2(e.target.value)} className={`px-2 py-1 rounded-lg border ${sub}`}>
          <option value="">نقطة ثانية (اختياري)</option>
          {pinOptions.map((p) => (
            <option key={p.key} value={p.key}>{p.label}</option>
          ))}
        </select>
        {probe && <span className="font-mono text-cyan-400">{current1.toFixed(2)} V</span>}
        {probe2 && <span className="font-mono text-amber-400">{current2.toFixed(2)} V</span>}
      </div>

      <div className={`rounded-xl border p-1 ${sub}`}>
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-[130px]">
          <line x1={0} y1={H} x2={W} y2={H} stroke="#64748b" strokeWidth={1} opacity={0.5} />
          <line x1={0} y1={0} x2={0} y2={H} stroke="#64748b" strokeWidth={1} opacity={0.5} />
          {s1.length > 1 && <path d={path(s1)} fill="none" stroke="#22d3ee" strokeWidth={1.6} />}
          {s2.length > 1 && <path d={path(s2)} fill="none" stroke="#fbbf24" strokeWidth={1.6} />}
          <line
            x1={(t / Math.max(duration, 1e-9)) * W}
            y1={0}
            x2={(t / Math.max(duration, 1e-9)) * W}
            y2={H}
            stroke="#f43f5e"
            strokeWidth={1}
            strokeDasharray="3 3"
          />
          <text x={4} y={10} fontSize={9} fill="#94a3b8">{maxV.toFixed(1)}V</text>
          <text x={4} y={H - 2} fontSize={9} fill="#94a3b8">{minV.toFixed(1)}V</text>
        </svg>
      </div>

      {!simulation.ok && (
        <div className="text-[11px] text-rose-400 font-bold">
          المحاكاة الزمنية لم تكتمل: {simulation.reason ?? "خطأ غير معروف"}
        </div>
      )}
    </div>
  );
}
