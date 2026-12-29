// ==========================================
// Project Management 2.0 — إدارة المشاريع
// Multiple projects with folders, search, sorting, favourites,
// version history, backups and recovery. IndexedDB is the store,
// with localStorage as the fallback when it is unavailable.
// ==========================================
import type { PlacedComponent, Wire } from "../data/catalog";
import { validateImport } from "./reports";

export interface ProjectRecord {
  id: string;
  title: string;
  folder: string;
  components: PlacedComponent[];
  wires: Wire[];
  createdAt: string;
  updatedAt: string;
  favorite: boolean;
  /** small preview text, e.g. part names */
  summary: string;
  version: number;
}

export interface ProjectVersion {
  projectId: string;
  version: number;
  components: PlacedComponent[];
  wires: Wire[];
  savedAt: string;
  note: string;
}

export interface ProjectIndex {
  projects: ProjectRecord[];
  folders: string[];
  lastOpenedId: string | null;
}

const DB_NAME = "zatouna-projects";
const DB_VERSION = 1;
const STORE = "projects";
const VERSION_STORE = "versions";
const LS_KEY = "zatouna-project-index";

export const emptyIndex = (): ProjectIndex => ({ projects: [], folders: ["عام"], lastOpenedId: null });

export function newProjectId(): string {
  return `p_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function summarize(components: PlacedComponent[]): string {
  const kinds = new Map<string, number>();
  for (const c of components) kinds.set(c.kind, (kinds.get(c.kind) ?? 0) + 1);
  return [...kinds.entries()].map(([kind, count]) => (count > 1 ? `${kind}×${count}` : kind)).join(", ").slice(0, 80);
}

export function makeProject(
  title: string,
  components: PlacedComponent[],
  wires: Wire[],
  folder = "عام",
  now = new Date()
): ProjectRecord {
  return {
    id: newProjectId(),
    title,
    folder,
    components,
    wires,
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
    favorite: false,
    summary: summarize(components),
    version: 1,
  };
}

export type SortKey = "updated" | "created" | "title" | "size";

export function sortProjects(projects: ProjectRecord[], key: SortKey): ProjectRecord[] {
  const copy = [...projects];
  switch (key) {
    case "title":
      return copy.sort((a, b) => a.title.localeCompare(b.title, "ar"));
    case "created":
      return copy.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    case "size":
      return copy.sort((a, b) => b.components.length - a.components.length);
    case "updated":
    default:
      return copy.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }
}

export function filterProjects(
  projects: ProjectRecord[],
  options: { query?: string; folder?: string; favoritesOnly?: boolean } = {}
): ProjectRecord[] {
  const query = (options.query ?? "").trim().toLowerCase();
  return projects.filter((project) => {
    if (options.folder && options.folder !== "all" && project.folder !== options.folder) return false;
    if (options.favoritesOnly && !project.favorite) return false;
    if (!query) return true;
    return (
      project.title.toLowerCase().includes(query) ||
      project.summary.toLowerCase().includes(query) ||
      project.folder.toLowerCase().includes(query)
    );
  });
}

export function recentProjects(projects: ProjectRecord[], limit = 5): ProjectRecord[] {
  return sortProjects(projects, "updated").slice(0, limit);
}

export function duplicateProject(project: ProjectRecord, now = new Date()): ProjectRecord {
  return {
    ...project,
    id: newProjectId(),
    title: `${project.title} (نسخة)`,
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
    favorite: false,
    version: 1,
  };
}

/** Keep at most `limit` versions per project, newest first. */
export function trimVersions(versions: ProjectVersion[], limit = 10): ProjectVersion[] {
  return [...versions].sort((a, b) => b.version - a.version).slice(0, limit);
}

export function nextVersion(versions: ProjectVersion[], projectId: string): number {
  const forProject = versions.filter((version) => version.projectId === projectId);
  return forProject.reduce((max, version) => Math.max(max, version.version), 0) + 1;
}

export interface BackupFile {
  format: "zatouna-backup";
  version: 1;
  createdAt: string;
  projects: ProjectRecord[];
}

export function makeBackup(projects: ProjectRecord[], now = new Date()): string {
  const payload: BackupFile = { format: "zatouna-backup", version: 1, createdAt: now.toISOString(), projects };
  return JSON.stringify(payload, null, 2);
}

export interface RestoreResult {
  ok: boolean;
  projects: ProjectRecord[];
  problems: string[];
}

export function restoreBackup(text: string): RestoreResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, projects: [], problems: ["الملف مش JSON صالح."] };
  }
  const data = parsed as Partial<BackupFile>;
  if (data?.format !== "zatouna-backup" || !Array.isArray(data.projects)) {
    return { ok: false, projects: [], problems: ["ده مش ملف نسخة احتياطية من زتونة."] };
  }
  const problems: string[] = [];
  const projects: ProjectRecord[] = [];
  for (const [index, raw] of data.projects.entries()) {
    const candidate = raw as Partial<ProjectRecord>;
    const validation = validateImport({ components: candidate.components, wires: candidate.wires });
    if (!validation.ok) {
      problems.push(`مشروع ${index + 1} (${candidate.title ?? "بدون اسم"}): ${validation.problems[0]}`);
      continue;
    }
    projects.push({
      id: typeof candidate.id === "string" ? candidate.id : newProjectId(),
      title: typeof candidate.title === "string" ? candidate.title : `مشروع ${index + 1}`,
      folder: typeof candidate.folder === "string" ? candidate.folder : "عام",
      components: validation.components,
      wires: validation.wires,
      createdAt: typeof candidate.createdAt === "string" ? candidate.createdAt : new Date().toISOString(),
      updatedAt: typeof candidate.updatedAt === "string" ? candidate.updatedAt : new Date().toISOString(),
      favorite: candidate.favorite === true,
      summary: summarize(validation.components),
      version: typeof candidate.version === "number" ? candidate.version : 1,
    });
  }
  return { ok: projects.length > 0, projects, problems };
}

// ---------- storage ----------

function openDb(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    if (typeof indexedDB === "undefined") return resolve(null);
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: "id" });
      if (!db.objectStoreNames.contains(VERSION_STORE)) db.createObjectStore(VERSION_STORE, { keyPath: ["projectId", "version"] });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => resolve(null);
  });
}

function tx<T>(db: IDBDatabase, store: string, mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T>): Promise<T | null> {
  return new Promise((resolve) => {
    const transaction = db.transaction(store, mode);
    const request = run(transaction.objectStore(store));
    request.onsuccess = () => resolve(request.result as T);
    request.onerror = () => resolve(null);
  });
}

export const projectStore = {
  async list(): Promise<ProjectRecord[]> {
    const db = await openDb();
    if (!db) {
      try {
        const raw = localStorage.getItem(LS_KEY);
        return raw ? (JSON.parse(raw) as ProjectIndex).projects : [];
      } catch {
        return [];
      }
    }
    const all = await tx<ProjectRecord[]>(db, STORE, "readonly", (store) => store.getAll() as IDBRequest<ProjectRecord[]>);
    return all ?? [];
  },

  async save(project: ProjectRecord): Promise<void> {
    const db = await openDb();
    if (!db) {
      const projects = await this.list();
      const next = [...projects.filter((p) => p.id !== project.id), project];
      try {
        localStorage.setItem(LS_KEY, JSON.stringify({ projects: next, folders: ["عام"], lastOpenedId: project.id }));
      } catch {}
      return;
    }
    await tx(db, STORE, "readwrite", (store) => store.put(project) as IDBRequest<IDBValidKey>);
  },

  async remove(id: string): Promise<void> {
    const db = await openDb();
    if (!db) {
      const projects = (await this.list()).filter((p) => p.id !== id);
      try {
        localStorage.setItem(LS_KEY, JSON.stringify({ projects, folders: ["عام"], lastOpenedId: null }));
      } catch {}
      return;
    }
    await tx(db, STORE, "readwrite", (store) => store.delete(id) as IDBRequest<undefined>);
  },

  async saveVersion(version: ProjectVersion): Promise<void> {
    const db = await openDb();
    if (!db) return;
    await tx(db, VERSION_STORE, "readwrite", (store) => store.put(version) as IDBRequest<IDBValidKey>);
  },

  async versions(projectId: string): Promise<ProjectVersion[]> {
    const db = await openDb();
    if (!db) return [];
    const all = await tx<ProjectVersion[]>(db, VERSION_STORE, "readonly", (store) => store.getAll() as IDBRequest<ProjectVersion[]>);
    return trimVersions((all ?? []).filter((version) => version.projectId === projectId));
  },
};
