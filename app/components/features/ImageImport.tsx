"use client";

import React, { useRef, useState } from "react";
import Icon from "../ui/Icons";

interface ImageImportProps {
  image: string | null;
  opacity: number;
  dark: boolean;
  onImage: (dataUrl: string | null) => void;
  onOpacity: (value: number) => void;
  onClose: () => void;
}

/** Import a photo of a circuit and use it as a tracing layer under the canvas. */
export default function ImageImport({ image, opacity, dark, onImage, onOpacity, onClose }: ImageImportProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [error, setError] = useState("");

  const upload = async (file: File) => {
    setError("");
    if (!file.type.startsWith("image/")) {
      setError("الملف مش صورة.");
      return;
    }
    if (file.size > 6 * 1024 * 1024) {
      setError("الصورة كبيرة (أقصى 6MB).");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => onImage(String(reader.result));
    reader.onerror = () => setError("مش قادر أقرا الصورة.");
    reader.readAsDataURL(file);
  };

  const panel = dark ? "bg-slate-900 border-slate-700 text-slate-100" : "bg-white border-slate-200 text-slate-800";

  return (
    <div className={`absolute top-14 right-4 z-40 w-72 rounded-2xl border shadow-2xl p-3 space-y-2 text-[11px] ${panel}`}>
      <div className="flex items-center justify-between">
        <span className="font-extrabold text-cyan-400">استيراد صورة دائرة</span>
        <button onClick={onClose} className="opacity-60 hover:opacity-100" aria-label="إغلاق"><Icon name="close" size={14} /></button>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) upload(file);
        }}
      />
      <button
        onClick={() => inputRef.current?.click()}
        className="w-full rounded-lg bg-cyan-600 text-white py-1.5 font-bold"
      >
        اختار صورة
      </button>

      {error && <div className="text-rose-400">{error}</div>}

      {image && (
        <>
          <div className="rounded-lg border border-slate-700 overflow-hidden bg-slate-950">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={image} alt="معاينة الصورة" className="w-full h-32 object-contain" />
          </div>
          <label className="flex items-center gap-2">
            <span className="opacity-70">شفافية الخلفية</span>
            <input
              type="range"
              min={10}
              max={100}
              value={Math.round(opacity * 100)}
              onChange={(e) => onOpacity(Number(e.target.value) / 100)}
              className="flex-1 accent-cyan-400"
            />
          </label>
          <div className="opacity-70 leading-relaxed">
            ١. اسحب المكونات من المكتبة وحطها فوق الصورة.
            <br />
            ٢. وصّل الأسلاك على نفس المسارات في الصورة.
            <br />
            ٣. الفاحص بيتأكد إن التوصيل سليم.
          </div>
          <div className="flex gap-1">
            <button onClick={() => onImage(null)} className="flex-1 rounded-lg bg-slate-700 text-white py-1 font-bold">
              شيل الصورة
            </button>
            <button onClick={onClose} className="flex-1 rounded-lg bg-emerald-600 text-white py-1 font-bold">
              ابدأ التوصيل
            </button>
          </div>
        </>
      )}
    </div>
  );
}
