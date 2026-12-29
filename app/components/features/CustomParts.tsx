"use client";

// ==========================================
// Custom part builder — بناء مكون مخصص
// ==========================================

import { useState } from "react";
import type { CustomPart, CustomPinInput } from "../../engine/customParts";
import { makeCustomKind, validatePart } from "../../engine/customParts";
import Icon from "../ui/Icons";

type Props = {
  dark: boolean;
  onSave: (part: CustomPart) => void;
  onClose: () => void;
};

const DEFAULT_PINS: CustomPinInput[] = [
  { id: "vcc", label: "VCC", type: "power" },
  { id: "gnd", label: "GND", type: "ground" },
  { id: "sig", label: "SIG", type: "signal" },
];

export default function CustomParts({ dark, onSave, onClose }: Props) {
  const [nameEn, setNameEn] = useState("My Module");
  const [nameAr, setNameAr] = useState("قطعة مخصصة");
  const [width, setWidth] = useState(120);
  const [height, setHeight] = useState(90);
  const [pins, setPins] = useState<CustomPinInput[]>(DEFAULT_PINS);
  const [error, setError] = useState<string | null>(null);

  const part: CustomPart = {
    kind: makeCustomKind(nameEn),
    nameEn,
    nameAr,
    category: "control",
    width,
    height,
    pins,
  };

  const updatePin = (index: number, patch: Partial<CustomPinInput>) =>
    setPins((prev) => prev.map((p, i) => (i === index ? { ...p, ...patch } : p)));

  const save = () => {
    const problem = validatePart(part);
    if (problem) {
      setError(problem);
      return;
    }
    setError(null);
    onSave(part);
  };

  const input = `w-full rounded border px-2 py-1 text-[11px] ${dark ? "bg-slate-800 border-slate-700" : "bg-white border-slate-300"}`;

  return (
    <div className={`absolute inset-0 z-50 flex items-center justify-center ${dark ? "bg-slate-950/80" : "bg-slate-900/40"}`}>
      <div className={`w-[520px] max-h-[86vh] overflow-y-auto rounded-2xl border p-4 space-y-3 text-[12px] ${dark ? "bg-slate-900 border-slate-700 text-slate-100" : "bg-white border-slate-200 text-slate-800"}`}>
        <div className="flex items-center justify-between">
          <span className="font-bold text-sm">بناء مكون مخصص</span>
          <button onClick={onClose} className="px-2 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-bold">إغلاق</button>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <label className="space-y-1">
            <span className="opacity-70">الاسم بالإنجليزي</span>
            <input className={input} value={nameEn} onChange={(e) => setNameEn(e.target.value)} />
          </label>
          <label className="space-y-1">
            <span className="opacity-70">الاسم بالعربي</span>
            <input className={input} value={nameAr} onChange={(e) => setNameAr(e.target.value)} />
          </label>
          <label className="space-y-1">
            <span className="opacity-70">العرض (بكسل)</span>
            <input type="number" min={40} max={400} className={input} value={width} onChange={(e) => setWidth(Number(e.target.value))} />
          </label>
          <label className="space-y-1">
            <span className="opacity-70">الارتفاع (بكسل)</span>
            <input type="number" min={40} max={400} className={input} value={height} onChange={(e) => setHeight(Number(e.target.value))} />
          </label>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-bold">الأطراف ({pins.length})</span>
            <button
              onClick={() => setPins((prev) => [...prev, { id: `p${prev.length + 1}`, label: `P${prev.length + 1}`, type: "passive" }])}
              className="px-2 py-1 rounded-lg bg-cyan-600 text-white text-[11px] font-bold"
            >
              + طرف
            </button>
          </div>
          {pins.map((pin, i) => (
            <div key={i} className="grid grid-cols-[1fr_1fr_1fr_auto] gap-2 items-center">
              <input className={input} value={pin.id} onChange={(e) => updatePin(i, { id: e.target.value })} />
              <input className={input} value={pin.label} onChange={(e) => updatePin(i, { label: e.target.value })} />
              <select className={input} value={pin.type} onChange={(e) => updatePin(i, { type: e.target.value as CustomPinInput["type"] })}>
                <option value="power">طاقة</option>
                <option value="ground">أرضي</option>
                <option value="signal">إشارة</option>
                <option value="passive">عادي</option>
              </select>
              <button
                onClick={() => setPins((prev) => prev.filter((_, idx) => idx !== i))}
                disabled={pins.length <= 2}
                className="px-2 py-1 rounded bg-slate-600 text-white text-[11px] disabled:opacity-40"
               aria-label="حذف">
                <Icon name="close" size={12} />
              </button>
            </div>
          ))}
        </div>

        {error && <div className="text-rose-500 font-bold">{error}</div>}

        <div className="flex gap-2">
          <button onClick={save} className="flex-1 px-3 py-2 rounded-xl bg-emerald-600 text-white font-bold">حفظ وإضافة للمكتبة</button>
        </div>
        <p className="opacity-60 text-[11px] leading-relaxed">
          القطعة بتتحفظ في المتصفح وبتظهر في المكتبة، وبتشتغل في المحاكاة والعارض ثلاثي الأبعاد ومصمم اللوحة زي أي قطعة أصلية.
        </p>
      </div>
    </div>
  );
}
