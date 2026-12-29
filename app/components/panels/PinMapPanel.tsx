"use client";

// ==========================================
// Pin mapping — ربط الأطراف على الصورة
// Click a pin, then click its spot on the imported image. The points are kept
// with the project and can be turned into wires.
// ==========================================

import { useMemo, useState } from "react";
import type { PlacedComponent, Wire } from "../../data/catalog";
import { COMPONENT_CATALOG } from "../../data/catalog";
import { reconstructWires, type PinPoint } from "../../engine/imageImport";
import Icon from "../ui/Icons";

export type { PinPoint };



type Props = {
  image: string | null;
  components: PlacedComponent[];
  wires: Wire[];
  points: PinPoint[];
  dark: boolean;
  onChange: (points: PinPoint[]) => void;
  onWires: (wires: Wire[]) => void;
  onClose: () => void;
};

export default function PinMapPanel({ image, components, wires, points, dark, onChange, onWires, onClose }: Props) {
  const [active, setActive] = useState<{ compId: string; pinId: string } | null>(null);
  const [status, setStatus] = useState("");
  const [threshold, setThreshold] = useState(60);

  const pinOptions = useMemo(
    () =>
      components.flatMap((c) =>
        COMPONENT_CATALOG[c.kind].pins.map((p) => ({
          key: `${c.id}::${p.id}`,
          label: `${COMPONENT_CATALOG[c.kind].nameAr} · ${p.label}`,
          compId: c.id,
          pinId: p.id,
        }))
      ),
    [components]
  );

  const place = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!active) {
      setStatus("اختار طرف من القائمة الأول");
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.round(((e.clientX - rect.left) / rect.width) * 1000);
    const y = Math.round(((e.clientY - rect.top) / rect.height) * 1000);
    const next = [...points.filter((p) => !(p.compId === active.compId && p.pinId === active.pinId)), { ...active, x, y }];
    onChange(next);
    setStatus(`اتسجل ${COMPONENT_CATALOG[components.find((c) => c.id === active.compId)!.kind].pins.find((p) => p.id === active.pinId)?.label}`);
  };

  const reconstruct = () => {
    const created = reconstructWires(points, wires, threshold);
    if (created.length === 0) {
      setStatus("مفيش أطراف قريبة كفاية لعمل أسلاك — قرّب النقاط أو زوّد المسافة");
      return;
    }
    onWires(created);
    setStatus(`اتعملت ${created.length} سلك من النقاط`);
  };

  return (
    <div className={`absolute inset-0 z-50 flex flex-col ${dark ? "bg-slate-950/95 text-slate-100" : "bg-white/95 text-slate-800"}`}>
      <div className={`flex flex-wrap items-center gap-2 px-3 py-2 border-b ${dark ? "border-slate-800" : "border-slate-200"}`}>
        <span className="text-sm font-bold">ربط الأطراف على الصورة</span>
        <span className={`text-[11px] ${dark ? "text-slate-400" : "text-slate-500"}`}>{points.length} نقطة مسجّلة</span>
        <div className="flex-1" />
        <button onClick={reconstruct} className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-cyan-600 text-white border border-cyan-500">
          استعادة الأسلاك
        </button>
        <button onClick={onClose} className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-rose-600 text-white border border-rose-500">
          إغلاق
        </button>
      </div>

      <div className="flex flex-1 min-h-0">
        <div className={`w-64 shrink-0 border-l p-2 space-y-2 overflow-y-auto text-[11px] ${dark ? "border-slate-800" : "border-slate-200"}`}>
          <div className="font-bold">اختار طرف</div>
          <select
            value={active ? `${active.compId}::${active.pinId}` : ""}
            onChange={(e) => {
              const [compId, pinId] = e.target.value.split("::");
              setActive(compId ? { compId, pinId } : null);
            }}
            className={`w-full rounded border px-2 py-1 ${dark ? "bg-slate-800 border-slate-700" : "bg-white border-slate-300"}`}
          >
            <option value="">— اختار —</option>
            {pinOptions.map((p) => (
              <option key={p.key} value={p.key}>
                {p.label}
              </option>
            ))}
          </select>

          <div className="font-bold pt-2">مسافة الوصل (بكسل)</div>
          <input type="range" min={20} max={200} value={threshold} onChange={(e) => setThreshold(Number(e.target.value))} className="w-full" />
          <div className="opacity-70">{threshold} بكسل</div>

          <div className="font-bold pt-2">النقاط</div>
          <ul className="space-y-1">
            {points.map((p) => {
              const comp = components.find((c) => c.id === p.compId);
              const spec = comp ? COMPONENT_CATALOG[comp.kind] : null;
              return (
                <li key={`${p.compId}::${p.pinId}`} className="flex items-center justify-between gap-1">
                  <span className="truncate">{spec?.nameAr} · {p.pinId}</span>
                  <button
                    onClick={() => onChange(points.filter((q) => !(q.compId === p.compId && q.pinId === p.pinId)))}
                    className="px-1 rounded bg-slate-600 text-white"
                   aria-label="حذف">
                    <Icon name="close" size={12} />
                  </button>
                </li>
              );
            })}
          </ul>
          {status && <div className="text-emerald-500">{status}</div>}
        </div>

        <div className="flex-1 overflow-auto p-3">
          {image ? (
            <div className="relative w-full" onClick={place}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={image} alt="imported" className="w-full rounded-lg select-none pointer-events-none" />
              <svg viewBox="0 0 1000 1000" preserveAspectRatio="none" className="absolute inset-0 w-full h-full">
                {points.map((p) => (
                  <g key={`${p.compId}::${p.pinId}`}>
                    <circle cx={p.x} cy={p.y} r={9} fill="#22d3ee" opacity={0.85} />
                    <text x={p.x + 14} y={p.y + 5} fill="#0f172a" fontSize={22} fontWeight="bold">
                      {p.pinId}
                    </text>
                  </g>
                ))}
              </svg>
            </div>
          ) : (
            <div className="text-center text-xs opacity-60 py-10">استورد صورة الدائرة الأول من زر «صورة».</div>
          )}
        </div>
      </div>
    </div>
  );
}
