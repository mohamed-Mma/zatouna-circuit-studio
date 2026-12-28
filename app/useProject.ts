import { useEffect, useRef, useState } from "react";
import { COMPONENT_CATALOG, type PlacedComponent, type Wire } from "./catalog";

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
    if (saved) history.current = [saved];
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
    if (history.current.at(-1) !== now) history.current = [...history.current.slice(-49), now];
    try {
      localStorage.setItem(KEY, now);
    } catch {}
  }, [ready, components, wires, draggingId]);

  return {
    undo: () => {
      if (history.current.length < 2) return;
      history.current.pop();
      load(parse(history.current.at(-1)!));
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
      if (file && !load(parse(await file.text()))) window.alert("الملف ده مش مشروع زتونة.");
    },
    share: () => {
      const url = `${location.origin}${location.pathname}#p=${btoa(encodeURIComponent(JSON.stringify({ components, wires })))}`;
      window.prompt("انسخ اللينك:", url);
    },
  };
}
