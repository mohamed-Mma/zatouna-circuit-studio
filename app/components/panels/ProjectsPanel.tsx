"use client";

import React, { useEffect, useMemo, useState } from "react";
import type { PlacedComponent, Wire } from "../../data/catalog";
import {
  duplicateProject,
  filterProjects,
  makeBackup,
  makeProject,
  projectStore,
  recentProjects,
  restoreBackup,
  sortProjects,
  type ProjectRecord,
  type ProjectVersion,
  type SortKey,
} from "../../engine/projects";
import Icon from "../ui/Icons";

interface ProjectsPanelProps {
  components: PlacedComponent[];
  wires: Wire[];
  dark: boolean;
  onLoad: (components: PlacedComponent[], wires: Wire[]) => void;
  onClose: () => void;
}

export default function ProjectsPanel({ components, wires, dark, onLoad, onClose }: ProjectsPanelProps) {
  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [versions, setVersions] = useState<ProjectVersion[]>([]);
  const [query, setQuery] = useState("");
  const [folder, setFolder] = useState("all");
  const [sort, setSort] = useState<SortKey>("updated");
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [notice, setNotice] = useState("");

  const refresh = async () => {
    const list = await projectStore.list();
    setProjects(list);
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    refresh();
  }, []);

  const folders = useMemo(() => {
    const set = new Set<string>(["عام"]);
    for (const project of projects) set.add(project.folder);
    return [...set];
  }, [projects]);

  const visible = useMemo(
    () => sortProjects(filterProjects(projects, { query, folder, favoritesOnly }), sort),
    [projects, query, folder, favoritesOnly, sort]
  );

  const saveCurrent = async (title: string) => {
    const existing = activeId ? projects.find((p) => p.id === activeId) : null;
    const record = existing
      ? { ...existing, title, components, wires, updatedAt: new Date().toISOString(), version: existing.version + 1 }
      : makeProject(title, components, wires);
    await projectStore.save(record);
    await projectStore.saveVersion({
      projectId: record.id,
      version: record.version,
      components,
      wires,
      savedAt: new Date().toISOString(),
      note: existing ? "تحديث" : "إنشاء",
    });
    setActiveId(record.id);
    setNotice(`تم حفظ «${title}»`);
    await refresh();
  };

  const open = async (project: ProjectRecord) => {
    onLoad(project.components, project.wires);
    setActiveId(project.id);
    const list = await projectStore.versions(project.id);
    setVersions(list);
    setNotice(`تم فتح «${project.title}»`);
  };

  const remove = async (project: ProjectRecord) => {
    if (!window.confirm(`تحذف «${project.title}»؟ مفيش رجوع بعد كده.`)) return;
    await projectStore.remove(project.id);
    setNotice(`اتحذف «${project.title}»`);
    await refresh();
  };

  const toggleFavorite = async (project: ProjectRecord) => {
    await projectStore.save({ ...project, favorite: !project.favorite });
    await refresh();
  };

  const duplicate = async (project: ProjectRecord) => {
    const copy = duplicateProject(project);
    await projectStore.save(copy);
    setNotice(`اتعمل نسخة من «${project.title}»`);
    await refresh();
  };

  const backup = () => {
    const blob = new Blob([makeBackup(projects)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "zatouna-backup.json";
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const restore = async (file: File) => {
    const result = restoreBackup(await file.text());
    if (!result.ok) {
      window.alert(`النسخة مش صالحة:\n- ${result.problems.slice(0, 6).join("\n- ")}`);
      return;
    }
    for (const project of result.projects) await projectStore.save(project);
    setNotice(`تم استرجاع ${result.projects.length} مشروع${result.problems.length ? ` (${result.problems.length} مشكلة)` : ""}`);
    await refresh();
  };

  const panel = dark ? "bg-slate-900 border-slate-700 text-slate-100" : "bg-white border-slate-200 text-slate-800";
  const sub = dark ? "bg-slate-950 border-slate-800" : "bg-slate-50 border-slate-200";
  const btn = "px-2 py-1 rounded-lg text-[11px] font-bold bg-cyan-600 text-white";

  return (
    <div className={`absolute inset-2 md:inset-6 z-40 rounded-2xl border shadow-2xl flex flex-col overflow-hidden ${panel}`}>
      <div className="flex items-start gap-2 border-b border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[11px] leading-relaxed text-amber-300">
        <span className="mt-0.5"><Icon name="info" size={14} /></span>
        <span>
          المعرض العام وتقييم المشروعات والتعليقات عليها محتاجة سيرفر، والتطبيق ده بيشتغل من غير سيرفر، فالأقسام دي مش متاحة
          لحد ما تتحط خدمة خلفية. المشاريع المحفوظة عندك على الجهاز شغالة بالكامل.
        </span>
      </div>

      <div className="flex items-center justify-between border-b border-slate-700/50 px-3 py-2">
        <span className="text-xs font-extrabold text-cyan-400">مشاريعي ({projects.length})</span>
        <div className="flex items-center gap-1">
          <button className={btn} onClick={() => saveCurrent(window.prompt("اسم المشروع:", "مشروع جديد") || "مشروع جديد")}>
            حفظ الحالي
          </button>
          <button className="px-2 py-1 rounded-lg text-[11px] font-bold bg-slate-700 text-white" onClick={backup}>نسخة احتياطية</button>
          <label className="px-2 py-1 rounded-lg text-[11px] font-bold bg-slate-700 text-white cursor-pointer">
            استرجاع
            <input
              type="file"
              accept=".json"
              hidden
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (file) restore(file);
              }}
            />
          </label>
          <button onClick={onClose} className="px-2 text-xs opacity-60 hover:opacity-100" aria-label="إغلاق"><Icon name="close" size={14} /></button>
        </div>
      </div>

      {notice && (
        <div className="bg-emerald-500/15 text-emerald-300 text-[11px] px-3 py-1 flex justify-between">
          <span>{notice}</span>
          <button onClick={() => setNotice("")} aria-label="إغلاق"><Icon name="close" size={14} /></button>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-1 px-3 py-2 border-b border-slate-700/40 text-[11px]">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="ابحث بالاسم أو المكونات"
          className={`px-2 py-1 rounded-lg border ${sub}`}
        />
        <select value={folder} onChange={(e) => setFolder(e.target.value)} className={`px-2 py-1 rounded-lg border ${sub}`}>
          <option value="all">كل المجلدات</option>
          {folders.map((f) => (
            <option key={f} value={f}>{f}</option>
          ))}
        </select>
        <select value={sort} onChange={(e) => setSort(e.target.value as SortKey)} className={`px-2 py-1 rounded-lg border ${sub}`}>
          <option value="updated">الأحدث</option>
          <option value="created">الأقدم إنشاء</option>
          <option value="title">الاسم</option>
          <option value="size">الحجم</option>
        </select>
        <button
          onClick={() => setFavoritesOnly((v) => !v)}
          className={`px-2 py-1 rounded-lg ${favoritesOnly ? "bg-amber-500 text-slate-950" : sub}`}
        >
          <Icon name="star" size={11} filled={favoritesOnly} /> المفضلة
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {recentProjects(projects, 3).length > 0 && (
          <div className="text-[10px] opacity-60">آخر المشاريع: {recentProjects(projects, 3).map((p) => p.title).join(" · ")}</div>
        )}
        {visible.length === 0 && <div className={`rounded-xl border p-3 text-[11px] ${sub}`}>مفيش مشاريع لسه. اضغط «حفظ الحالي».</div>}
        {visible.map((project) => (
          <div key={project.id} className={`rounded-xl border p-2 flex items-center justify-between gap-2 ${sub}`}>
            <button onClick={() => open(project)} className="text-right flex-1 min-w-0">
              <div className="text-[11px] font-extrabold truncate">
                {project.favorite && <Icon name="star" size={11} filled />} {project.title}
              </div>
              <div className="text-[10px] opacity-60 truncate">{project.folder} · {project.components.length} مكون · نسخة {project.version}</div>
              <div className="text-[10px] opacity-50 truncate">{project.summary}</div>
            </button>
            <div className="flex items-center gap-1 shrink-0">
              <button onClick={() => toggleFavorite(project)} aria-label="المفضلة" className="px-1 text-[11px] opacity-70"><Icon name="star" size={13} filled={project.favorite} /></button>
              <button onClick={() => duplicate(project)} className="px-1 text-[10px] underline">نسخة</button>
              <button onClick={() => remove(project)} className="px-1 text-[10px] text-rose-400 underline">حذف</button>
            </div>
          </div>
        ))}

        {versions.length > 0 && (
          <div className={`rounded-xl border p-2 text-[11px] ${sub}`}>
            <div className="font-bold text-cyan-400">سجل النسخ</div>
            {versions.map((version) => (
              <div key={version.version} className="flex justify-between text-[10px]">
                <span>نسخة {version.version} — {version.note}</span>
                <span className="opacity-60">{version.savedAt.slice(0, 16).replace("T", " ")}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
