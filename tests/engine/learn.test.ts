import { describe, expect, it } from "vitest";
import {
  COURSES,
  LEARNING_PATHS,
  allLessons,
  completeLessonProgress,
  courseProgress,
  emptyProgress,
  gradeQuiz,
  issueCertificate,
  lessonsByLevel,
  lessonsByTrack,
  pathProgress,
  searchLessons,
  toggleBookmark,
} from "../../app/engine/learn";

describe("learning content", () => {
  it("has courses, lessons and quizzes", () => {
    expect(COURSES.length).toBeGreaterThanOrEqual(5);
    expect(allLessons().length).toBeGreaterThanOrEqual(12);
    for (const { lesson } of allLessons()) {
      expect(lesson.quiz.length).toBeGreaterThan(0);
      for (const question of lesson.quiz) {
        expect(question.options.length).toBeGreaterThanOrEqual(2);
        expect(question.answer).toBeGreaterThanOrEqual(0);
        expect(question.answer).toBeLessThan(question.options.length);
      }
    }
  });

  it("covers every level and track", () => {
    expect(lessonsByLevel("beginner").length).toBeGreaterThan(0);
    expect(lessonsByLevel("intermediate").length).toBeGreaterThan(0);
    for (const track of ["electricity", "electronics", "arduino", "esp32", "sensors", "robotics", "iot"] as const) {
      expect(lessonsByTrack(track).length, track).toBeGreaterThan(0);
    }
  });

  it("has three learning paths", () => {
    expect(LEARNING_PATHS).toHaveLength(3);
    for (const path of LEARNING_PATHS) expect(path.courses.length).toBeGreaterThan(0);
  });
});

describe("quiz grading", () => {
  const lesson = COURSES[0].lessons[0];

  it("passes with all answers right", () => {
    const answers = Object.fromEntries(lesson.quiz.map((q) => [q.id, q.answer]));
    const result = gradeQuiz(lesson, answers);
    expect(result.correct).toBe(result.total);
    expect(result.passed).toBe(true);
  });

  it("fails below 70%", () => {
    const answers = Object.fromEntries(lesson.quiz.map((q) => [q.id, (q.answer + 1) % q.options.length]));
    const result = gradeQuiz(lesson, answers);
    expect(result.passed).toBe(false);
    expect(result.wrong.length).toBe(result.total);
  });
});

describe("progress", () => {
  const course = COURSES[0];

  it("tracks completed lessons and course percent", () => {
    let progress = emptyProgress();
    expect(courseProgress(course, progress).percent).toBe(0);
    progress = completeLessonProgress(progress, course.lessons[0], 100);
    expect(courseProgress(course, progress).done).toBe(1);
    expect(progress.quizScores[course.lessons[0].id]).toBe(100);
  });

  it("issues a certificate only when the course is complete", () => {
    let progress = emptyProgress();
    progress = issueCertificate(course, progress);
    expect(progress.certificates).toHaveLength(0);
    for (const lesson of course.lessons) progress = completeLessonProgress(progress, lesson, 100);
    progress = issueCertificate(course, progress);
    expect(progress.certificates).toContain(course.certificate);
  });

  it("toggles bookmarks", () => {
    let progress = emptyProgress();
    progress = toggleBookmark(progress, "voltage-current");
    expect(progress.bookmarks).toContain("voltage-current");
    progress = toggleBookmark(progress, "voltage-current");
    expect(progress.bookmarks).not.toContain("voltage-current");
  });

  it("measures path progress", () => {
    let progress = emptyProgress();
    expect(pathProgress(LEARNING_PATHS[0], progress)).toBe(0);
    for (const course of COURSES) for (const lesson of course.lessons) progress = completeLessonProgress(progress, lesson, 100);
    expect(pathProgress(LEARNING_PATHS[0], progress)).toBe(100);
  });

  it("searches lessons", () => {
    expect(searchLessons("مكثف").length).toBeGreaterThan(0);
    expect(searchLessons("zzz").length).toBe(0);
  });
});
