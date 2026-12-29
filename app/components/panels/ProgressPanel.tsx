"use client";

import React, { useEffect, useState } from "react";
import {
  BADGES,
  emptyPlayer,
  goalsFor,
  leaderboard,
  levelForXp,
  loadPlayer,
  savePlayer,
  xpToday,
  xpThisWeek,
  type PlayerState,
} from "../../engine/gamification";
import Icon from "../ui/Icons";

const GOAL_POOL = [
  { id: "daily-build", title: "ابنِ دائرة LED كاملة", kind: "build" as const, xp: 25 },
  { id: "daily-lesson", title: "خلص درس الكهرباء الأساسية", kind: "lesson" as const, xp: 20 },
  { id: "daily-challenge", title: "حل تحدي مبتدئ", kind: "challenge" as const, xp: 40 },
  { id: "daily-debug", title: "اكتشف خطأ في دائرة", kind: "challenge" as const, xp: 30 },
  { id: "daily-sensor", title: "وصّل حساس واقراه", kind: "build" as const, xp: 35 },
];

export default function ProgressPanel({ onClose }: { onClose: () => void }) {
  const [player, setPlayer] = useState<PlayerState>(emptyPlayer);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPlayer(loadPlayer());
  }, []);

  const level = levelForXp(player.xp);
  const goals = goalsFor(new Date(), GOAL_POOL);
  const rows = leaderboard(player);
  const todayXp = xpToday(player);
  const weekXp = xpThisWeek(player);

  const reset = () => {
    const fresh = emptyPlayer();
    savePlayer(fresh);
    setPlayer(fresh);
  };

  return (
    <div className="absolute top-14 right-4 z-40 w-80 rounded-2xl border border-slate-700 bg-slate-900/95 text-slate-100 shadow-2xl backdrop-blur-md p-3 space-y-2.5 max-h-[calc(100vh-140px)] overflow-y-auto">
      <div className="flex items-center justify-between">
        <span className="text-xs font-extrabold text-cyan-400">تقدمي</span>
        <button onClick={onClose} className="text-xs opacity-60 hover:opacity-100 px-1.5" aria-label="إغلاق"><Icon name="close" size={14} /></button>
      </div>

      <div className="rounded-xl border border-slate-700 bg-slate-950 p-2.5 space-y-1">
        <div className="flex items-baseline justify-between">
          <span className="text-sm font-extrabold">المستوى {level.level}</span>
          <span className="font-mono text-[11px] text-cyan-300">{player.xp} XP</span>
        </div>
        <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
          <div className="h-full bg-cyan-500" style={{ width: `${Math.min(100, level.progress * 100)}%` }} />
        </div>
        <div className="text-[10px] opacity-60">
          {level.intoLevel} / {level.needed} للمستوى التالي
        </div>
      </div>

      <div className="grid grid-cols-3 gap-1.5 text-center text-[10px]">
        <div className="rounded-lg border border-slate-700 bg-slate-950 p-1.5">
          <div className="text-base font-extrabold text-amber-400"><Icon name="flame" size={15} /> {player.streak}</div>
          <div className="opacity-60">أيام متتالية</div>
        </div>
        <div className="rounded-lg border border-slate-700 bg-slate-950 p-1.5">
          <div className="text-base font-extrabold text-emerald-400">{todayXp}</div>
          <div className="opacity-60">XP النهاردة</div>
        </div>
        <div className="rounded-lg border border-slate-700 bg-slate-950 p-1.5">
          <div className="text-base font-extrabold text-cyan-400">{weekXp}</div>
          <div className="opacity-60">XP الأسبوع</div>
        </div>
      </div>

      <div className="rounded-xl border border-slate-700 bg-slate-950 p-2 space-y-1">
        <div className="text-[11px] font-bold text-cyan-400">هدف اليوم</div>
        <div className="text-[11px]">{goals.daily.title}</div>
        <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
          <div className="h-full bg-emerald-500" style={{ width: `${Math.min(100, (todayXp / Math.max(1, goals.daily.xp)) * 100)}%` }} />
        </div>
        <div className="text-[10px] opacity-60">{todayXp} / {goals.daily.xp} XP</div>
        <div className="text-[11px] font-bold text-cyan-400 pt-1">هدف الأسبوع</div>
        <div className="text-[11px]">{goals.weekly.title}</div>
      </div>

      <div className="rounded-xl border border-slate-700 bg-slate-950 p-2 space-y-1">
        <div className="text-[11px] font-bold text-cyan-400">الأوسمة ({player.badges.length}/{BADGES.length})</div>
        <div className="grid grid-cols-2 gap-1">
          {BADGES.map((badge) => {
            const owned = player.badges.includes(badge.id);
            return (
              <div
                key={badge.id}
                title={badge.description}
                className={`rounded-lg border p-1 text-[10px] ${owned ? "border-amber-500/50 bg-amber-500/10" : "border-slate-800 opacity-40"}`}
              >
                <span className="ml-1"><Icon name={badge.icon} size={12} /></span>
                {badge.title}
              </div>
            );
          })}
        </div>
      </div>

      <div className="rounded-xl border border-slate-700 bg-slate-950 p-2 space-y-1">
        <div className="text-[11px] font-bold text-cyan-400">لوحة الصدارة (محلي)</div>
        {rows.map((row, i) => (
          <div key={row.name} className={`flex justify-between text-[11px] ${row.isPlayer ? "text-cyan-300 font-bold" : ""}`}>
            <span>{i + 1}. {row.name}</span>
            <span className="font-mono">{row.xp} XP · L{row.level}</span>
          </div>
        ))}
      </div>

      <button onClick={reset} className="w-full px-2 py-1 rounded-lg text-[10px] bg-slate-800 hover:bg-slate-700">
        تصفير التقدم
      </button>
    </div>
  );
}
