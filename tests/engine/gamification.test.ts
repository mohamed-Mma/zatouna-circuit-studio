import { describe, expect, it } from "vitest";
import {
  awardXp,
  BADGES,
  completeChallenge,
  completeLesson,
  emptyPlayer,
  goalsFor,
  leaderboard,
  levelForXp,
  noticesFor,
  xpThisWeek,
  xpToday,
} from "../../app/engine/gamification";

const day = (iso: string) => new Date(`${iso}T12:00:00Z`);

describe("XP and levels", () => {
  it("starts at level 1 and climbs a 100·n curve", () => {
    expect(levelForXp(0)).toMatchObject({ level: 1, needed: 100 });
    expect(levelForXp(99).level).toBe(1);
    expect(levelForXp(100).level).toBe(2);
    expect(levelForXp(299).level).toBe(2);
    expect(levelForXp(300).level).toBe(3);
    expect(levelForXp(150).progress).toBeCloseTo(0.25, 5);
  });

  it("awards XP and reports a level up", () => {
    const first = awardXp(emptyPlayer(), { id: "a", label: "build", xp: 120, kind: "build" }, day("2026-12-01"));
    expect(first.state.xp).toBe(120);
    expect(first.leveledUp).toBe(true);
    expect(first.state.streak).toBe(1);
  });
});

describe("streaks", () => {
  it("increments on consecutive days and resets after a gap", () => {
    let state = emptyPlayer();
    state = awardXp(state, { id: "1", label: "a", xp: 10, kind: "build" }, day("2026-12-01")).state;
    state = awardXp(state, { id: "2", label: "b", xp: 10, kind: "build" }, day("2026-12-02")).state;
    expect(state.streak).toBe(2);
    state = awardXp(state, { id: "3", label: "c", xp: 10, kind: "build" }, day("2026-12-03")).state;
    expect(state.streak).toBe(3);
    state = awardXp(state, { id: "4", label: "d", xp: 10, kind: "build" }, day("2026-12-06")).state;
    expect(state.streak).toBe(1);
  });

  it("does not double count the same day", () => {
    let state = emptyPlayer();
    state = awardXp(state, { id: "1", label: "a", xp: 10, kind: "build" }, day("2026-12-01")).state;
    const again = awardXp(state, { id: "2", label: "b", xp: 10, kind: "build" }, day("2026-12-01"));
    expect(again.state.streak).toBe(1);
    expect(again.streakChanged).toBe(false);
  });
});

describe("badges", () => {
  it("unlocks the first lesson badge and its bonus XP", () => {
    const result = completeLesson(emptyPlayer(), "l1", 20, day("2026-12-01"));
    expect(result.state.completedLessons).toContain("l1");
    expect(result.newBadges.map((b) => b.id)).toContain("first-build");
    expect(result.state.xp).toBe(20 + 10);
  });

  it("never awards the same lesson twice", () => {
    const first = completeLesson(emptyPlayer(), "l1", 20, day("2026-12-01"));
    const second = completeLesson(first.state, "l1", 20, day("2026-12-02"));
    expect(second.state.xp).toBe(first.state.xp);
    expect(second.newBadges).toHaveLength(0);
  });

  it("unlocks the challenge badge", () => {
    const result = completeChallenge(emptyPlayer(), "c1", 40, day("2026-12-01"));
    expect(result.newBadges.map((b) => b.id)).toContain("first-challenge");
  });

  it("has a badge definition for every unlock", () => {
    expect(BADGES.length).toBeGreaterThanOrEqual(8);
    for (const badge of BADGES) expect(badge.xp).toBeGreaterThan(0);
  });
});

describe("goals, leaderboard and notices", () => {
  it("gives the same daily goal for the same date", () => {
    const pool = [
      { id: "a", title: "A", kind: "lesson" as const, xp: 10 },
      { id: "b", title: "B", kind: "challenge" as const, xp: 20 },
      { id: "c", title: "C", kind: "build" as const, xp: 30 },
    ];
    const first = goalsFor(day("2026-12-01"), pool);
    const second = goalsFor(day("2026-12-01"), pool);
    expect(first.daily.id).toBe(second.daily.id);
    expect(first.weekly.id).toBe(second.weekly.id);
  });

  it("tracks today and this week", () => {
    const now = day("2026-12-10");
    let state = awardXp(emptyPlayer(), { id: "1", label: "a", xp: 30, kind: "build" }, now).state;
    state = awardXp(state, { id: "2", label: "b", xp: 20, kind: "build" }, day("2026-12-05")).state;
    state = awardXp(state, { id: "3", label: "c", xp: 50, kind: "build" }, day("2026-11-01")).state;
    expect(xpToday(state, now)).toBe(30);
    expect(xpThisWeek(state, now)).toBe(50);
  });

  it("ranks the player against local rivals", () => {
    const rows = leaderboard({ ...emptyPlayer(), xp: 1000 });
    expect(rows[0].xp).toBeGreaterThanOrEqual(rows[1].xp);
    expect(rows.find((r) => r.isPlayer)).toBeDefined();
  });

  it("turns awards into notices", () => {
    const result = completeLesson(emptyPlayer(), "l1", 20, day("2026-12-01"));
    const notices = noticesFor(result);
    expect(notices.some((n) => n.kind === "badge")).toBe(true);
  });
});
