import { useEffect, useRef, useState } from "react";
import { COMPONENT_CATALOG, type PlacedComponent, type Wire } from "../data/catalog";
import { defaultMetadata, shareLinkSize, sharePayload, validateImport } from "../engine/reports";

const KEY = "zatouna-project";

// بيقرا مشروع محفوظ ويتجاهل أي بيانات مش سليمة
function parse(text: string | null) {
  try {
    const p = JSON.parse(text ?? "");
    return {
      components: (p.components as PlacedComponent[]).filter(
        (c) => Object.hasOwn(COMPONENT_CATALOG, c.kind) && Number.isFinite(c.x) && Number.isFinite(c.y)
      ),
      wires: (p.wires as Wire[]).filter((w) => typeof w.fromCompId === "string" && typeof w.toCompId === "string"),
    };
  } catch {
    return null;
  }
}

export function useProject(
  components: PlacedComponent[],
  wires: Wire[],
  setComponents: (c: PlacedComponent[]) => void,
  setWires: (w: Wire[]) => void,
  draggingId: string | null,
  onStart: () => void
) {
  const [ready, setReady] = useState(false);
  const history = useRef<string[]>([]);
  const pointer = useRef<number>(-1);

  const load = (p: ReturnType<typeof parse>) => {
    if (!p) return false;
    setComponents(p.components);
    setWires(p.wires);
    return true;
  };

  useEffect(() => {
    let saved: string | null = null;
    let linked = null;
    try {
      saved = localStorage.getItem(KEY);
      linked = parse(decodeURIComponent(atob(location.hash.slice(3))));
    } catch {}
    if (saved) {
      history.current = [saved];
      pointer.current = 0;
    }
    if (location.hash.startsWith("#p=") && linked) load(linked);
    else load(parse(saved));
    onStart();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setReady(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!ready || draggingId) return;
    const now = JSON.stringify({ components, wires });
    if (history.current[pointer.current] !== now) {
      history.current = [...history.current.slice(0, pointer.current + 1), now].slice(-50);
      pointer.current = history.current.length - 1;
    }
    try {
      localStorage.setItem(KEY, now);
    } catch {}
  }, [ready, components, wires, draggingId]);

  return {
    undo: () => {
      if (pointer.current <= 0) return;
      pointer.current -= 1;
      load(parse(history.current[pointer.current]));
    },
    redo: () => {
      if (pointer.current >= history.current.length - 1) return;
      pointer.current += 1;
      load(parse(history.current[pointer.current]));
    },
    exportFile: () => {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([JSON.stringify({ components, wires })], { type: "application/json" }));
      a.download = "zatouna-project.json";
      a.click();
      URL.revokeObjectURL(a.href);
    },
    importFile: async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = "";
      if (!file) return;
      let payload: unknown = null;
      try {
        payload = JSON.parse(await file.text());
      } catch {
        window.alert("الملف مش JSON صالح.");
        return;
      }
      const result = validateImport(payload);
      if (!result.ok) {
        window.alert(`الملف فيه مشاكل ومش هيتحمّل:\n- ${result.problems.slice(0, 8).join("\n- ")}`);
        return;
      }
      setComponents(result.components);
      setWires(result.wires);
      if (result.problems.length) window.alert(`اتحمّل مع تحذيرات:\n- ${result.problems.join("\n- ")}`);
    },
    share: (readOnly = false) => {
      const payload = sharePayload(components, wires, defaultMetadata("مشروع زتونة"), readOnly);
      const encoded = btoa(encodeURIComponent(payload));
      const size = shareLinkSize(components, wires);
      if (size > 8000) {
        window.alert(`المشروع كبير (${Math.round(size / 1024)}KB) — اللينك ممكن ما يشتغلش في بعض المتصفحات. استخدم تصدير JSON بدلًا منه.`);
      }
      const url = `${location.origin}${location.pathname}#p=${encoded}${readOnly ? "&ro=1" : ""}`;
      window.prompt(readOnly ? "لينك قراءة فقط:" : "لينك نسخة قابلة للتعديل:", url);
    },
    exportShareFile: (readOnly = false) => {
      const payload = sharePayload(components, wires, defaultMetadata("مشروع زتونة"), readOnly);
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([payload], { type: "application/json" }));
      a.download = readOnly ? "zatouna-shared-readonly.json" : "zatouna-shared.json";
      a.click();
      URL.revokeObjectURL(a.href);
    },
  };
}
