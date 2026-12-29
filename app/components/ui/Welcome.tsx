"use client";

import React, { useEffect, useRef } from "react";
import Icon, { type IconName } from "./Icons";
import Logo from "./Logo";

const FEATURES: { icon: IconName; title: string; text: string }[] = [
  { icon: "bolt", title: "وصّل وشغّل", text: "محاكاة كهربائية حقيقية" },
  { icon: "warning", title: "اكتشف الغلط", text: "فاحص بيقترح الحل" },
  { icon: "cap", title: "اتعلّم", text: "دروس وتحديات" },
];

// sound = null يعني اقفل من غير ما تغيّر إعداد الصوت
export default function Welcome({ onStart }: { onStart: (sound: boolean | null) => void }) {
  const dialog = useRef<HTMLDialogElement>(null);

  // showModal بيحبس التركيز جوه الشاشة لحد ما تتقفل
  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-labelledby="welcome-title"
      // اختصارات اللوحة ما تشتغلش وشاشة الترحيب مفتوحة
      onKeyDown={(e) => e.stopPropagation()}
      onCancel={(e) => {
        e.preventDefault();
        onStart(null);
      }}
      className="welcome fixed inset-0 m-0 flex h-dvh w-screen max-h-none max-w-none items-center justify-center overflow-auto border-0 bg-slate-950/95 p-4 text-slate-100"
      dir="rtl"
    >
      <div className="welcome-card my-auto w-full max-w-lg space-y-5 text-center">
        <div className="flex justify-center">
          <Logo size={112} animated />
        </div>
        <div className="space-y-1">
          <h2 id="welcome-title" className="text-3xl font-extrabold">
            أهلاً بيك في <span className="text-lime-400">زتونة</span>
          </h2>
          <p className="text-sm text-slate-400">مختبر الدوائر الإلكترونية بتاعك، جوه المتصفح</p>
        </div>
        <ul className="grid grid-cols-3 gap-2">
          {FEATURES.map((f) => (
            <li key={f.title} className="rounded-2xl border border-slate-800 bg-slate-900 p-3 space-y-1">
              <span className="flex justify-center text-cyan-400"><Icon name={f.icon} size={24} /></span>
              <div className="text-xs font-extrabold">{f.title}</div>
              <div className="text-[11px] text-slate-400">{f.text}</div>
            </li>
          ))}
        </ul>
        <div className="flex flex-col items-center gap-2">
          <button autoFocus onClick={() => onStart(true)} className="rounded-full bg-lime-400 px-10 py-2.5 text-sm font-extrabold text-slate-950 hover:bg-lime-300">
            يلا نبدأ
          </button>
          <button onClick={() => onStart(false)} className="text-xs text-slate-400 underline">
            ابدأ من غير صوت
          </button>
        </div>
      </div>
    </dialog>
  );
}
