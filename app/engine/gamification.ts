// ==========================================
// Gamification — نظام الإنجازات
// XP, levels, badges, streaks, daily and weekly goals and a
// local leaderboard. All state is plain data, so it is testable
// and persists to localStorage without a server.
// ==========================================

export interface XpEvent {
  id: string;
  label: string;
  xp: number;
  at: string;
  kind: "lesson" | "challenge" | "build" | "quiz" | "daily" | "streak";
}

export interface Badge {
  id: string;
  title: string;
  description: string;
  icon: "wrench" | "books" | "trophy" | "medal" | "flame" | "bolt" | "rocket" | "gem";
  xp: number;
  check: (state: PlayerState) => boolean;
}

export interface PlayerState {
  xp: number;
  events: XpEvent[];
  badges: string[];
  streak: number;
  lastActiveDay: string | null;
  completedLessons: string[];
  completedChallenges: string[];
  dailyGoalXp: number;
  weeklyGoalXp: number;
}

export const emptyPlayer = (): PlayerState => ({
  xp: 0,
  events: [],
  badges: [],
  streak: 0,
  lastActiveDay: null,
  completedLessons: [],
  completedChallenges: [],
  dailyGoalXp: 50,
  weeklyGoalXp: 250,
});

/** Level curve: level n needs 100·n XP in total beyond the previous levels. */
export function levelForXp(xp: number): { level: number; intoLevel: number; needed: number; progress: number } {
  let level = 1;
  let remaining = Math.max(0, xp);
  let needed = 100;
  while (remaining >= needed && level < 99) {
    remaining -= needed;
    level++;
    needed = 100 * level;
  }
  return { level, intoLevel: remaining, needed, progress: needed > 0 ? remaining / needed : 0 };
}

export const BADGES: Badge[] = [
  { id: "first-build", title: "أول دائرة", description: "خلصت أول درس", icon: "wrench", xp: 10, check: (s) => s.completedLessons.length >= 1 },
  { id: "five-lessons", title: "طالب مجتهد", description: "خلصت 5 دروس", icon: "books", xp: 25, check: (s) => s.completedLessons.length >= 5 },
  { id: "first-challenge", title: "أول تحدي", description: "حليت أول تحدي", icon: "trophy", xp: 20, check: (s) => s.completedChallenges.length >= 1 },
  { id: "ten-challenges", title: "محلّل دوائر", description: "حليت 10 تحديات", icon: "medal", xp: 60, check: (s) => s.completedChallenges.length >= 10 },
  { id: "streak-3", title: "3 أيام متتالية", description: "استمريت 3 أيام", icon: "flame", xp: 30, check: (s) => s.streak >= 3 },
  { id: "streak-7", title: "أسبوع كامل", description: "استمريت 7 أيام", icon: "bolt", xp: 70, check: (s) => s.streak >= 7 },
  { id: "level-5", title: "مهندس صاعد", description: "وصلت للمستوى 5", icon: "rocket", xp: 50, check: (s) => levelForXp(s.xp).level >= 5 },
  { id: "xp-1000", title: "ألف نقطة", description: "جمعت 1000 XP", icon: "gem", xp: 100, check: (s) => s.xp >= 1000 },
];

const dayKey = (date: Date): string => date.toISOString().slice(0, 10);

function daysBetween(a: string, b: string): number {
  const first = new Date(`${a}T00:00:00Z`).getTime();
  const second = new Date(`${b}T00:00:00Z`).getTime();
  return Math.round((second - first) / 86400000);
}

export interface AwardResult {
  state: PlayerState;
  leveledUp: boolean;
  newBadges: Badge[];
  streakChanged: boolean;
}

/** Add XP for an activity, updating the streak and unlocking badges. */
export function awardXp(state: PlayerState, event: Omit<XpEvent, "at">, now = new Date()): AwardResult {
  const today = dayKey(now);
  const previousLevel = levelForXp(state.xp).level;
  let streak = state.streak;
  let streakChanged = false;

  if (state.lastActiveDay !== today) {
    if (state.lastActiveDay && daysBetween(state.lastActiveDay, today) === 1) streak += 1;
    else streak = 1;
    streakChanged = true;
  }

  const next: PlayerState = {
    ...state,
    xp: state.xp + Math.max(0, event.xp),
    events: [...state.events, { ...event, at: now.toISOString() }].slice(-500),
    streak,
    lastActiveDay: today,
  };

  const newBadges = BADGES.filter((b) => !next.badges.includes(b.id) && b.check(next));
  if (newBadges.length) {
    next.badges = [...next.badges, ...newBadges.map((b) => b.id)];
    next.xp += newBadges.reduce((sum, b) => sum + b.xp, 0);
  }

  return {
    state: next,
    leveledUp: levelForXp(next.xp).level > previousLevel,
    newBadges,
    streakChanged,
  };
}

export function completeLesson(state: PlayerState, lessonId: string, xp = 20, now = new Date()): AwardResult {
  if (state.completedLessons.includes(lessonId)) return { state, leveledUp: false, newBadges: [], streakChanged: false };
  const base = { ...state, completedLessons: [...state.completedLessons, lessonId] };
  return awardXp(base, { id: `lesson:${lessonId}`, label: `درس ${lessonId}`, xp, kind: "lesson" }, now);
}

/** Bonus XP for finishing a whole course. */
export function completeCourse(state: PlayerState, courseId: string, xp = 100, now = new Date()): AwardResult {
  if (state.events.some((event) => event.id === `course:${courseId}`)) {
    return { state, leveledUp: false, newBadges: [], streakChanged: false };
  }
  return awardXp(state, { id: `course:${courseId}`, label: `كورس ${courseId}`, xp, kind: "lesson" }, now);
}

export function completeChallenge(state: PlayerState, challengeId: string, xp = 40, now = new Date()): AwardResult {
  if (state.completedChallenges.includes(challengeId)) return { state, leveledUp: false, newBadges: [], streakChanged: false };
  const base = { ...state, completedChallenges: [...state.completedChallenges, challengeId] };
  return awardXp(base, { id: `challenge:${challengeId}`, label: `تحدي ${challengeId}`, xp, kind: "challenge" }, now);
}

/** XP earned today, for the daily goal. */
export function xpToday(state: PlayerState, now = new Date()): number {
  const today = dayKey(now);
  return state.events.filter((e) => e.at.slice(0, 10) === today).reduce((sum, e) => sum + e.xp, 0);
}

/** XP earned in the last seven days, for the weekly goal. */
export function xpThisWeek(state: PlayerState, now = new Date()): number {
  const cutoff = now.getTime() - 7 * 86400000;
  return state.events.filter((e) => new Date(e.at).getTime() >= cutoff).reduce((sum, e) => sum + e.xp, 0);
}

export interface DailyChallenge {
  id: string;
  title: string;
  kind: "lesson" | "challenge" | "build";
  xp: number;
  day: string;
}

/** Deterministic daily and weekly challenge picks (no server needed). */
export function goalsFor(date = new Date(), pool: { id: string; title: string; kind: DailyChallenge["kind"]; xp: number }[]): {
  daily: DailyChallenge;
  weekly: DailyChallenge;
} {
  const day = dayKey(date);
  const seed = Number(day.replace(/-/g, ""));
  const daily = pool[seed % pool.length];
  const weekSeed = Math.floor(seed / 100) % 7;
  const weekly = pool[(seed + weekSeed * 3) % pool.length];
  return {
    daily: { ...daily, day, id: `daily:${day}:${daily.id}` },
    weekly: { ...weekly, day, id: `weekly:${day}:${weekly.id}` },
  };
}

export interface LeaderboardRow {
  name: string;
  xp: number;
  level: number;
  isPlayer: boolean;
}

/** Local leaderboard: the player plus a few fixed reference engineers. */
export function leaderboard(state: PlayerState, playerName = "أنا"): LeaderboardRow[] {
  const rivals: { name: string; xp: number }[] = [
    { name: "سارة", xp: 1850 },
    { name: "أحمد", xp: 1240 },
    { name: "مريم", xp: 870 },
    { name: "يوسف", xp: 430 },
    { name: "كريم", xp: 120 },
  ];
  const rows: LeaderboardRow[] = [
    ...rivals.map((r) => ({ ...r, level: levelForXp(r.xp).level, isPlayer: false })),
    { name: playerName, xp: state.xp, level: levelForXp(state.xp).level, isPlayer: true },
  ];
  return rows.sort((a, b) => b.xp - a.xp);
}

export interface AchievementNotice {
  kind: "badge" | "level";
  text: string;
}

/** Notices to show after an award. */
export function noticesFor(result: AwardResult): AchievementNotice[] {
  const notices: AchievementNotice[] = [];
  for (const badge of result.newBadges) notices.push({ kind: "badge", text: `${badge.title} — ${badge.description}` });
  if (result.leveledUp) notices.push({ kind: "level", text: `وصلت للمستوى ${levelForXp(result.state.xp).level}` });
  return notices;
}

const STORAGE_KEY = "zatouna-player";

export function loadPlayer(): PlayerState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyPlayer();
    const parsed = JSON.parse(raw) as Partial<PlayerState>;
    return { ...emptyPlayer(), ...parsed, events: Array.isArray(parsed.events) ? parsed.events : [] };
  } catch {
    return emptyPlayer();
  }
}

export function savePlayer(state: PlayerState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {}
}
