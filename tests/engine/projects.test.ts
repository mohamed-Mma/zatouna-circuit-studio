import { describe, expect, it } from "vitest";
import {
  duplicateProject,
  emptyIndex,
  filterProjects,
  makeBackup,
  makeProject,
  nextVersion,
  recentProjects,
  restoreBackup,
  sortProjects,
  summarize,
  trimVersions,
  type ProjectRecord,
  type ProjectVersion,
} from "../../app/engine/projects";
import type { ComponentKind, PlacedComponent, Wire } from "../../app/data/catalog";

const comp = (id: string, kind: ComponentKind): PlacedComponent => ({ id, kind, x: 0, y: 0, isOn: true, sliderValue: 50 });
const project = (title: string, components: PlacedComponent[], when: string, folder = "عام"): ProjectRecord => ({
  ...makeProject(title, components, [], folder, new Date(when)),
  id: `id-${title}`,
});

describe("project records", () => {
  it("summarises parts with counts", () => {
    const summary = summarize([comp("a", "led_red"), comp("b", "led_red"), comp("c", "battery_9v")]);
    expect(summary).toContain("led_red×2");
    expect(summary).toContain("battery_9v");
  });

  it("starts with an empty index", () => {
    expect(emptyIndex().projects).toHaveLength(0);
    expect(emptyIndex().folders).toContain("عام");
  });

  it("duplicates with a new id and version 1", () => {
    const original = project("دائرة", [comp("a", "led_red")], "2026-12-01T10:00:00Z");
    const copy = duplicateProject(original);
    expect(copy.id).not.toBe(original.id);
    expect(copy.title).toContain("نسخة");
    expect(copy.version).toBe(1);
  });
});

describe("sorting, filtering and recents", () => {
  const projects = [
    project("مشروع أ", [comp("a", "led_red")], "2026-12-01T10:00:00Z", "عام"),
    project("مشروع ب", [comp("b", "battery_9v"), comp("c", "led_red")], "2026-12-05T10:00:00Z", "روبوتات"),
    { ...project("مشروع ج", [comp("d", "resistor_1k")], "2026-12-03T10:00:00Z", "عام"), favorite: true },
  ];

  it("sorts by updated, title and size", () => {
    expect(sortProjects(projects, "updated")[0].title).toBe("مشروع ب");
    expect(sortProjects(projects, "size")[0].components.length).toBe(2);
    expect(sortProjects(projects, "title").length).toBe(3);
  });

  it("filters by query, folder and favourites", () => {
    expect(filterProjects(projects, { query: "روبوت" }).length).toBe(1);
    expect(filterProjects(projects, { folder: "روبوتات" })[0].title).toBe("مشروع ب");
    expect(filterProjects(projects, { favoritesOnly: true })[0].title).toBe("مشروع ج");
    expect(filterProjects(projects, { query: "مشروع" }).length).toBe(3);
  });

  it("returns the most recent projects", () => {
    expect(recentProjects(projects, 2)).toHaveLength(2);
    expect(recentProjects(projects, 2)[0].title).toBe("مشروع ب");
  });
});

describe("version history", () => {
  const versions: ProjectVersion[] = [
    { projectId: "p1", version: 1, components: [], wires: [], savedAt: "2026-12-01T10:00:00Z", note: "إنشاء" },
    { projectId: "p1", version: 2, components: [], wires: [], savedAt: "2026-12-02T10:00:00Z", note: "تحديث" },
    { projectId: "p2", version: 1, components: [], wires: [], savedAt: "2026-12-02T11:00:00Z", note: "إنشاء" },
  ];

  it("numbers the next version per project", () => {
    expect(nextVersion(versions, "p1")).toBe(3);
    expect(nextVersion(versions, "p9")).toBe(1);
  });

  it("keeps only the newest versions", () => {
    const trimmed = trimVersions(versions, 2);
    expect(trimmed).toHaveLength(2);
    expect(trimmed[0].version).toBeGreaterThanOrEqual(trimmed[1].version);
  });
});

describe("backup and restore", () => {
  const components = [comp("a", "battery_9v"), comp("b", "led_red")];
  const wires: Wire[] = [
    { id: "w1", fromCompId: "a", fromPinId: "vcc", toCompId: "b", toPinId: "anode", color: "#fff" },
  ];

  it("round-trips projects through a backup file", () => {
    const backup = makeBackup([project("نسخة", components, "2026-12-01T10:00:00Z")]);
    const restored = restoreBackup(backup);
    expect(restored.ok).toBe(true);
    expect(restored.projects).toHaveLength(1);
    expect(restored.projects[0].components).toHaveLength(2);
  });

  it("rejects files that are not backups", () => {
    expect(restoreBackup("not json").ok).toBe(false);
    expect(restoreBackup(JSON.stringify({ hello: 1 })).ok).toBe(false);
  });

  it("skips broken projects but restores the good ones", () => {
    const backup = JSON.stringify({
      format: "zatouna-backup",
      version: 1,
      createdAt: new Date().toISOString(),
      projects: [
        { id: "ok", title: "سليم", folder: "عام", components, wires, createdAt: "", updatedAt: "", favorite: false, summary: "", version: 1 },
        { id: "bad", title: "تالف", components: [{ id: "x", kind: "nope", x: 0, y: 0 }], wires: [] },
      ],
    });
    const restored = restoreBackup(backup);
    expect(restored.ok).toBe(true);
    expect(restored.projects).toHaveLength(1);
    expect(restored.problems.length).toBe(1);
  });
});
