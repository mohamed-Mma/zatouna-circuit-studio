"use client";

import React, { useEffect, useMemo, useState } from "react";
import type { PlacedComponent, Wire } from "../../data/catalog";
import { analyzeCircuit } from "../../engine";
import type { BoardWiring } from "../../engine/netlist";
import {
  COURSES,
  LEARNING_PATHS,
  completeLessonProgress,
  courseProgress,
  emptyProgress,
  gradeQuiz,
  issueCertificate,
  loadProgress,
  pathProgress,
  saveProgress,
  toggleBookmark,
  type Course,
  type LearnProgress,
  type Lesson,
} from "../../engine/learn";
import {
  CHALLENGES_2,
  CHALLENGE_CATEGORIES,
  categoryLabel,
  challengeProgressPercent,
  emptyChallengeProgress,
  evaluateChallenge,
  recordAttempt,
  type ChallengeDef,
  type ChallengeProgress,
  customChallenge,
} from "../../engine/challenges2";
import { completeChallenge, completeCourse, completeLesson as awardLesson, loadPlayer, noticesFor, savePlayer } from "../../engine/gamification";
import { generateCode } from "../../engine/codegen";
import Icon from "../ui/Icons";
import { playSound } from "../../hooks/sound";

interface LearnPanelProps {
  components: PlacedComponent[];
  wires: Wire[];
  boards?: BoardWiring[];
  dark: boolean;
  onClose: () => void;
}

const CHALLENGE_KEY = "zatouna-challenge-progress";

export default function LearnPanel({ components, wires, boards = [], dark, onClose }: LearnPanelProps) {
  const [tab, setTab] = useState<"paths" | "challenges">("paths");
  const [progress, setProgress] = useState<LearnProgress>(emptyProgress);
  const [challengeProgress, setChallengeProgress] = useState<ChallengeProgress>(emptyChallengeProgress);
  const [course, setCourse] = useState<Course | null>(null);
  const [lesson, setLesson] = useState<Lesson | null>(null);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [graded, setGraded] = useState<{ correct: number; total: number; passed: boolean } | null>(null);
  const [category, setCategory] = useState<string>("all");
  const [challenge, setChallenge] = useState<ChallengeDef | null>(null);
  const [result, setResult] = useState<{ passed: boolean; checks: { label: string; ok: boolean }[] } | null>(null);
  const [hintsShown, setHintsShown] = useState(0);
  const [showSolution, setShowSolution] = useState(false);
  const [toast, setToast] = useState("");

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setProgress(loadProgress());
    try {
      const raw = localStorage.getItem(CHALLENGE_KEY);
      if (raw) setChallengeProgress(JSON.parse(raw));
    } catch {}
  }, []);

  const persist = (next: LearnProgress) => {
    setProgress(next);
    saveProgress(next);
  };

  const persistChallenges = (next: ChallengeProgress) => {
    setChallengeProgress(next);
    try {
      localStorage.setItem(CHALLENGE_KEY, JSON.stringify(next));
    } catch {}
  };

  const submitQuiz = () => {
    if (!lesson) return;
    const grade = gradeQuiz(lesson, answers);
    setGraded(grade);
    if (grade.passed) {
      const next = issueCertificate(course!, completeLessonProgress(progress, lesson, Math.round((grade.correct / grade.total) * 100)));
      persist(next);
      const player = awardLesson(loadPlayer(), lesson.id, 20);
      savePlayer(player.state);
      const courseStats = courseProgress(course!, next);
      if (courseStats.complete) {
        const reward = completeCourse(loadPlayer(), course!.id, 100);
        savePlayer(reward.state);
        const notices = noticesFor(reward);
        setToast(`خلصت الكورس — +100 XP${notices.length ? ` · ${notices.map((n) => n.text).join(" · ")}` : ""}`);
      }
      playSound("success");
      setToast(`درس مكتمل — +20 XP${next.certificates.length > progress.certificates.length ? " · شهادة جديدة!" : ""}`);
    }
  };

  const analysis = useMemo(() => analyzeCircuit(components, wires), [components, wires]);
  const generatedCode = useMemo(() => generateCode(components, wires).code, [components, wires]);

  const checkChallenge = () => {
    if (!challenge) return;
    const outcome = evaluateChallenge(challenge, components, wires, analysis, generatedCode, boards);
    setResult(outcome);
    persistChallenges(recordAttempt(challengeProgress, challenge.id, outcome.passed));
    if (outcome.passed) {
      const player = completeChallenge(loadPlayer(), challenge.id, challenge.xp);
      savePlayer(player.state);
      playSound("success");
      setToast(`تحدي مكتمل — +${challenge.xp} XP`);
    }
  };

  const panel = dark ? "bg-slate-900 border-slate-700 text-slate-100" : "bg-white border-slate-200 text-slate-800";
  const sub = dark ? "bg-slate-950 border-slate-800" : "bg-slate-50 border-slate-200";
  const btn = "px-2 py-1 rounded-lg text-[11px] font-bold bg-cyan-600 text-white";

  const filteredChallenges = category === "all" ? CHALLENGES_2 : CHALLENGES_2.filter((c) => c.category === category);

  return (
    <div className={`absolute inset-2 md:inset-6 z-40 rounded-2xl border shadow-2xl flex flex-col overflow-hidden ${panel}`}>
      <div className="flex items-center justify-between border-b border-slate-700/50 px-3 py-2">
        <div className="flex items-center gap-2">
          <span className="text-xs font-extrabold text-cyan-400">Zatouna Learn 2.0</span>
          <button onClick={() => setTab("paths")} className={`px-2 py-0.5 rounded text-[11px] ${tab === "paths" ? "bg-cyan-600 text-white" : dark ? "bg-slate-800" : "bg-slate-100"}`}>
            المسارات
          </button>
          <button onClick={() => setTab("challenges")} className={`px-2 py-0.5 rounded text-[11px] ${tab === "challenges" ? "bg-cyan-600 text-white" : dark ? "bg-slate-800" : "bg-slate-100"}`}>
            التحديات ({challengeProgress.solved.length}/{CHALLENGES_2.length})
          </button>
        </div>
        <button onClick={onClose} className="text-xs opacity-60 hover:opacity-100 px-2" aria-label="إغلاق"><Icon name="close" size={14} /></button>
      </div>

      {toast && (
        <div className="bg-emerald-500/15 text-emerald-300 text-[11px] px-3 py-1 flex justify-between">
          <span>{toast}</span>
          <button onClick={() => setToast("")} aria-label="إغلاق"><Icon name="close" size={14} /></button>
        </div>
      )}

      <div className="flex-1 min-h-0 overflow-y-auto p-3">
        {tab === "paths" && !lesson && !course && (
          <div className="space-y-3">
            {LEARNING_PATHS.map((path) => (
              <div key={path.id} className={`rounded-xl border p-2 ${sub}`}>
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-bold">{path.title}</span>
                  <span className="opacity-60">{pathProgress(path, progress)}%</span>
                </div>
                <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden mt-1">
                  <div className="h-full bg-cyan-500" style={{ width: `${pathProgress(path, progress)}%` }} />
                </div>
              </div>
            ))}
            <div className="grid grid-cols-2 gap-2">
              {COURSES.map((c) => {
                const stats = courseProgress(c, progress);
                return (
                  <button key={c.id} onClick={() => setCourse(c)} className={`text-right rounded-xl border p-2 space-y-1 ${sub} hover:border-cyan-500`}>
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-extrabold">{c.title}</span>
                      <span className="text-[10px] opacity-60">{stats.done}/{stats.total}</span>
                    </div>
                    <div className="text-[10px] opacity-70">{c.description}</div>
                    <div className="h-1 rounded-full bg-slate-800 overflow-hidden">
                      <div className="h-full bg-emerald-500" style={{ width: `${stats.percent}%` }} />
                    </div>
                    {stats.complete && <div className="text-[10px] text-amber-400"><Icon name="cap" size={12} /> {c.certificate}</div>}
                  </button>
                );
              })}
            </div>
            {progress.certificates.length > 0 && (
              <div className={`rounded-xl border p-2 text-[11px] ${sub}`}>
                <div className="font-bold text-amber-400">شهاداتك ({progress.certificates.length})</div>
                {progress.certificates.map((cert) => (
                  <div key={cert}><Icon name="cap" size={13} /> {cert}</div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === "paths" && course && !lesson && (
          <div className="space-y-2">
            <button onClick={() => setCourse(null)} className="text-[11px] underline opacity-70"><Icon name="chevronRight" size={12} /> رجوع</button>
            <div className="text-sm font-extrabold">{course.title}</div>
            <div className="text-[11px] opacity-70">{course.description}</div>
            {course.lessons.map((l) => {
              const done = progress.completedLessons.includes(l.id);
              const bookmarked = progress.bookmarks.includes(l.id);
              return (
                <div key={l.id} className={`rounded-xl border p-2 flex items-center justify-between ${sub}`}>
                  <button onClick={() => { setLesson(l); setAnswers({}); setGraded(null); }} className="text-right flex-1">
                    <div className="text-[11px] font-bold">{done && <Icon name="check" size={12} />} {l.title}</div>
                    <div className="text-[10px] opacity-60">{l.minutes} دقيقة · {l.summary}</div>
                  </button>
                  <button onClick={() => persist(toggleBookmark(progress, l.id))} className={`px-1 ${bookmarked ? "text-amber-400" : "opacity-30"}`} aria-label="حفظ الدرس"><Icon name="star" size={14} filled={bookmarked} /></button>
                </div>
              );
            })}
          </div>
        )}

        {tab === "paths" && lesson && (
          <div className="space-y-2 text-[11px]">
            <button onClick={() => setLesson(null)} className="underline opacity-70"><Icon name="chevronRight" size={12} /> رجوع للدروس</button>
            <div className="text-sm font-extrabold">{lesson.title}</div>
            <div className={`rounded-xl border p-2 ${sub}`}>{lesson.summary}</div>
            <ol className="list-decimal pr-4 space-y-1">
              {lesson.steps.map((step, i) => (
                <li key={i}>{step}</li>
              ))}
            </ol>
            {lesson.exercise && (
              <div className={`rounded-xl border p-2 ${sub}`}>
                <div className="font-bold text-cyan-400">تمرين عملي: {lesson.exercise.title}</div>
                <div className="opacity-70">المكونات: {lesson.exercise.parts.join(" + ")}</div>
                <div className="opacity-60"><Icon name="bulb" size={12} /> {lesson.exercise.hint}</div>
              </div>
            )}
            <div className={`rounded-xl border p-2 space-y-2 ${sub}`}>
              <div className="font-bold text-cyan-400">اختبار الدرس</div>
              {lesson.quiz.map((question) => (
                <div key={question.id} className="space-y-1">
                  <div>{question.question}</div>
                  <div className="flex flex-wrap gap-1">
                    {question.options.map((option, index) => (
                      <button
                        key={index}
                        onClick={() => setAnswers((prev) => ({ ...prev, [question.id]: index }))}
                        className={`px-2 py-0.5 rounded border text-[10px] ${
                          answers[question.id] === index ? "bg-cyan-600 text-white border-cyan-500" : dark ? "border-slate-700" : "border-slate-300"
                        }`}
                      >
                        {option}
                      </button>
                    ))}
                  </div>
                  {graded && answers[question.id] !== question.answer && (
                    <div className="text-[10px] text-amber-400">الإجابة: {question.options[question.answer]} — {question.explanation}</div>
                  )}
                </div>
              ))}
              <button onClick={submitQuiz} className={btn}>صحّح الاختبار</button>
              {graded && (
                <div className={`text-[11px] font-bold ${graded.passed ? "text-emerald-400" : "text-rose-400"}`}>
                  {graded.correct}/{graded.total} — {graded.passed ? "ناجح" : "حاول تاني"}
                </div>
              )}
            </div>
          </div>
        )}

        {tab === "challenges" && (
          <div className="space-y-2">
            <div className="flex flex-wrap gap-1 text-[10px]">
              <button onClick={() => setCategory("all")} className={`px-2 py-0.5 rounded ${category === "all" ? "bg-cyan-600 text-white" : dark ? "bg-slate-800" : "bg-slate-100"}`}>
                الكل ({challengeProgressPercent(challengeProgress)}%)
              </button>
              {CHALLENGE_CATEGORIES.map((cat) => (
                <button key={cat} onClick={() => setCategory(cat)} className={`px-2 py-0.5 rounded ${category === cat ? "bg-cyan-600 text-white" : dark ? "bg-slate-800" : "bg-slate-100"}`}>
                  {categoryLabel(cat)}
                </button>
              ))}
            </div>

            <button
              onClick={() => {
                const kinds = [...new Set(components.map((c) => c.kind))];
                if (kinds.length === 0) return;
                const custom = customChallenge("تحدي من دائرة عندي", kinds);
                setChallenge(custom);
                setResult(null);
                setHintsShown(0);
                setShowSolution(false);
              }}
              className="w-full px-2 py-1 rounded-lg text-[11px] font-bold bg-slate-700 text-white"
            >
              + تحدي مخصص من دائرتك الحالية
            </button>

            <div className="grid grid-cols-2 gap-2">
              {filteredChallenges.map((c) => (
                <button
                  key={c.id}
                  onClick={() => { setChallenge(c); setResult(null); setHintsShown(0); setShowSolution(false); }}
                  className={`text-right rounded-xl border p-2 ${sub} hover:border-cyan-500 ${challengeProgress.solved.includes(c.id) ? "border-emerald-500/50" : ""}`}
                >
                  <div className="text-[11px] font-extrabold">{challengeProgress.solved.includes(c.id) && <Icon name="check" size={12} />} {c.title}</div>
                  <div className="text-[10px] opacity-60">{categoryLabel(c.category)} · {c.xp} XP{c.timeLimitSec ? <> · <Icon name="clock" size={11} /> {c.timeLimitSec}s</> : null}</div>
                </button>
              ))}
            </div>

            {challenge && (
              <div className={`rounded-xl border p-2 space-y-2 text-[11px] ${sub}`}>
                <div className="font-extrabold">{challenge.title}</div>
                <div className="opacity-80">{challenge.description}</div>
                {challenge.timeLimitSec && <div className="text-amber-400"><Icon name="clock" size={12} /> محدد بـ {challenge.timeLimitSec} ثانية</div>}
                <div className="flex gap-1">
                  <button onClick={checkChallenge} className={btn}>تحقق من الدائرة</button>
                  {hintsShown < challenge.hints.length && (
                    <button onClick={() => setHintsShown((h) => h + 1)} className="px-2 py-1 rounded-lg text-[11px] bg-slate-700 text-white">
                      تلميح ({challenge.hints.length - hintsShown})
                    </button>
                  )}
                  <button onClick={() => setShowSolution((s) => !s)} className="px-2 py-1 rounded-lg text-[11px] bg-slate-700 text-white">
                    {showSolution ? "إخفاء الحل" : "عرض الحل"}
                  </button>
                </div>
                {challenge.hints.slice(0, hintsShown).map((hint, i) => (
                  <div key={i} className="text-amber-300"><Icon name="bulb" size={12} /> {hint}</div>
                ))}
                {showSolution && <div className="text-cyan-300">الحل: {challenge.solutionText}</div>}
                {result && (
                  <div className="space-y-1">
                    {result.checks.map((check, i) => (
                      <div key={i} className={check.ok ? "text-emerald-400" : "text-rose-400"}>
                        <Icon name={check.ok ? "check" : "close"} size={12} /> {check.label}
                      </div>
                    ))}
                    <div className={`font-bold ${result.passed ? "text-emerald-400" : "text-amber-400"}`}>
                      {result.passed ? "التحدي اتحل!" : "لسه محتاج تعديل"}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
