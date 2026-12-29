"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import type { PlacedComponent, Wire } from "../../data/catalog";
import { analyzeCircuit } from "../../engine";
import { createBoardIO } from "../../engine/boardBridge";
import { runSketch, type RuntimeResult } from "../../engine/arduinoRuntime";
import { generateCode } from "../../engine/codegen";
import { createZip, downloadBytes } from "../../engine/zip";
import Icon from "../ui/Icons";

const MonacoEditor = dynamic(() => import("@monaco-editor/react"), {
  ssr: false,
  loading: () => (
    <div className="h-full flex items-center justify-center text-xs opacity-60">بيتم تحميل المحرر…</div>
  ),
});

interface SketchFile {
  name: string;
  content: string;
}

const STORAGE_KEY = "zatouna-sketch-files";

/** Re-indent a sketch by brace depth, used by the format button. */
export function formatSketch(source: string): string {
  const lines = source.replace(/\r\n/g, "\n").split("\n");
  let depth = 0;
  const out: string[] = [];
  for (const raw of lines) {
    const line = raw.trim();
    if (line.startsWith("}")) depth = Math.max(0, depth - 1);
    out.push(line.length ? "  ".repeat(depth) + line : "");
    if (line.endsWith("{")) depth++;
  }
  return out.join("\n");
}

const ARDUINO_COMPLETIONS = [
  "pinMode", "digitalWrite", "digitalRead", "analogRead", "analogWrite",
  "delay", "delayMicroseconds", "millis", "micros", "Serial.begin",
  "Serial.print", "Serial.println", "map", "constrain", "pulseIn", "tone",
  "HIGH", "LOW", "INPUT", "OUTPUT", "INPUT_PULLUP", "LED_BUILTIN",
];

export default function ArduinoIDE({
  components,
  wires,
  dark,
  onClose,
}: {
  components: PlacedComponent[];
  wires: Wire[];
  dark: boolean;
  onClose: () => void;
}) {
  const generated = useMemo(() => generateCode(components, wires), [components, wires]);
  const [files, setFiles] = useState<SketchFile[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [run, setRun] = useState<RuntimeResult | null>(null);
  const [tab, setTab] = useState<"editor" | "serial" | "plotter" | "libraries">("editor");
  const [validated, setValidated] = useState<{ line: number; message: string } | null>(null);
  const editorRef = useRef<unknown>(null);
  const stopRef = useRef(false);

  useEffect(() => {
    let stored: SketchFile[] = [];
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) stored = JSON.parse(raw);
    } catch {}
    if (Array.isArray(stored) && stored.length > 0) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setFiles(stored);
    } else {
      setFiles([{ name: generated.files[0].name, content: generated.code }]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (files.length === 0) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(files));
    } catch {}
  }, [files]);

  const active = files[activeIndex] ?? { name: "sketch.ino", content: "" };

  const updateActive = (content: string) => {
    setFiles((prev) => prev.map((f, i) => (i === activeIndex ? { ...f, content } : f)));
  };

  const addFile = () => {
    const name = `file${files.length + 1}.ino`;
    setFiles((prev) => [...prev, { name, content: "// new file\n" }]);
    setActiveIndex(files.length);
  };

  const regenerate = () => {
    const name = generated.files[0].name;
    setFiles((prev) => {
      const next = prev.length ? [...prev] : [{ name, content: generated.code }];
      next[0] = { name, content: generated.code };
      return next;
    });
    setActiveIndex(0);
  };

  const runSketchNow = () => {
    const analysis = analyzeCircuit(components, wires);
    const board = components.find((c) => ["arduino_uno", "arduino_mega", "esp32", "esp32_cam"].includes(c.kind)) ?? null;
    const { io } = createBoardIO(analysis, board);
    stopRef.current = false;
    const result = runSketch(active.content, io, {
      loopIterations: 200,
      maxSteps: 400000,
      shouldStop: () => stopRef.current,
    });
    setRun(result);
    setValidated(result.ok ? null : result.error ?? null);
    setTab(result.ok ? "serial" : "editor");
    const monaco = editorRef.current as { setModelMarkers?: unknown; getModel?: () => unknown } | null;
    const model = monaco?.getModel?.();
    const monacoApi = (window as unknown as { monaco?: { editor: { setModelMarkers: (m: unknown, o: string, markers: unknown[]) => void } } }).monaco;
    if (model && monacoApi) {
      monacoApi.editor.setModelMarkers(
        model,
        "zatouna",
        result.ok ? [] : [{ severity: 8, message: result.error?.message ?? "error", startLineNumber: result.error?.line ?? 1, endLineNumber: result.error?.line ?? 1 }]
      );
    }
  };

  const plotSeries = useMemo(() => {
    if (!run?.serial) return [];
    const numbers: number[] = [];
    for (const line of run.serial.split("\n")) {
      const match = line.match(/-?\d+(\.\d+)?/g);
      if (match) for (const value of match) numbers.push(Number(value));
    }
    return numbers.slice(-200);
  }, [run]);

  const downloadIno = () => downloadBytes(new TextEncoder().encode(active.content), active.name, "text/plain");
  const downloadZip = () =>
    downloadBytes(
      createZip([...files, { name: "README.md", content: `# Zatouna sketch\nBoard: ${generated.board}\n` }]),
      "zatouna-project.zip",
      "application/zip"
    );

  const panel = dark ? "bg-slate-900 border-slate-700 text-slate-100" : "bg-white border-slate-200 text-slate-800";
  const sub = dark ? "bg-slate-950 border-slate-800" : "bg-slate-50 border-slate-200";
  const btn = "px-2 py-1 rounded-lg text-[11px] font-bold bg-slate-700 hover:bg-slate-600 text-white";

  return (
    <div className={`absolute inset-4 z-40 rounded-2xl border shadow-2xl flex flex-col overflow-hidden ${panel}`}>
      <div className="flex items-center justify-between border-b border-slate-700/50 px-3 py-2">
        <div className="flex items-center gap-2">
          <span className="text-xs font-extrabold text-cyan-400">Arduino IDE 2.0</span>
          <span className="text-[10px] opacity-60">{generated.board?.toUpperCase()}</span>
        </div>
        <div className="flex items-center gap-1">
          <button className={btn} onClick={regenerate}>توليد من التوصيلات</button>
          <button className={btn} onClick={() => setFiles((p) => p.map((f, i) => (i === activeIndex ? { ...f, content: formatSketch(f.content) } : f)))}>
            تنسيق
          </button>
          <button className={btn} onClick={runSketchNow}>تشغيل</button>
          <button className={btn} onClick={() => { stopRef.current = true; }}>إيقاف</button>
          <button className={btn} onClick={downloadIno}>تنزيل .ino</button>
          <button className={btn} onClick={downloadZip}>ZIP</button>
          <button onClick={onClose} className="px-2 text-xs opacity-60 hover:opacity-100" aria-label="إغلاق"><Icon name="close" size={14} /></button>
        </div>
      </div>

      <div className="flex items-center gap-1 px-2 py-1 border-b border-slate-700/40 text-[11px]">
        {files.map((file, i) => (
          <button
            key={`${file.name}-${i}`}
            onClick={() => setActiveIndex(i)}
            className={`px-2 py-0.5 rounded ${i === activeIndex ? "bg-cyan-600 text-white" : dark ? "bg-slate-800" : "bg-slate-100"}`}
          >
            {file.name}
          </button>
        ))}
        <button onClick={addFile} className="px-2 py-0.5 rounded bg-slate-700 text-white">+ ملف</button>
        <span className="flex-1" />
        {(["editor", "serial", "plotter", "libraries"] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-2 py-0.5 rounded ${tab === t ? "bg-slate-600 text-white" : dark ? "bg-slate-800" : "bg-slate-100"}`}
          >
            {t === "editor" ? "المحرر" : t === "serial" ? "Serial" : t === "plotter" ? "Plotter" : "المكتبات"}
          </button>
        ))}
      </div>

      <div className="flex-1 min-h-0">
        {tab === "editor" && (
          <MonacoEditor
            height="100%"
            language="cpp"
            theme={dark ? "vs-dark" : "light"}
            value={active.content}
            onChange={(value) => updateActive(value ?? "")}
            onMount={(editor, monaco) => {
              editorRef.current = editor;
              (window as unknown as { monaco?: unknown }).monaco = monaco;
              monaco.languages.registerCompletionItemProvider("cpp", {
                provideCompletionItems: () => ({
                  suggestions: ARDUINO_COMPLETIONS.map((label) => ({
                    label,
                    kind: 1,
                    insertText: label,
                  })),
                }),
              });
            }}
            options={{
              lineNumbers: "on",
              folding: true,
              minimap: { enabled: false },
              fontSize: 13,
              automaticLayout: true,
              find: { addExtraSpaceOnTop: false },
              wordWrap: "on",
              tabSize: 2,
            }}
          />
        )}

        {tab === "serial" && (
          <pre dir="ltr" className="h-full overflow-auto text-left text-xs bg-black/70 text-emerald-300 p-3 whitespace-pre-wrap">
            {run ? run.serial || "(لا يوجد مخرجات)" : "شغّل الكود لعرض مخرجات Serial"}
          </pre>
        )}

        {tab === "plotter" && (
          <div className="h-full p-3">
            {plotSeries.length > 1 ? (
              <svg viewBox="0 0 600 200" className="w-full h-full">
                <polyline
                  fill="none"
                  stroke="#22d3ee"
                  strokeWidth={2}
                  points={plotSeries
                    .map((v, i) => {
                      const max = Math.max(...plotSeries);
                      const min = Math.min(...plotSeries);
                      const x = (i / (plotSeries.length - 1)) * 600;
                      const y = 190 - ((v - min) / Math.max(1e-9, max - min)) * 180;
                      return `${x.toFixed(1)},${y.toFixed(1)}`;
                    })
                    .join(" ")}
                />
              </svg>
            ) : (
              <div className="text-xs opacity-60">محتاج قيم رقمية في مخرجات Serial.</div>
            )}
          </div>
        )}

        {tab === "libraries" && (
          <div className={`h-full overflow-auto p-3 space-y-1 text-xs ${sub}`}>
            <div className="font-bold text-cyan-400">مكتبات مطلوبة للكود الحالي</div>
            {generated.libraries.length === 0 && <div className="opacity-60">مفيش مكتبات خارجية.</div>}
            {generated.libraries.map((lib) => (
              <div key={lib} className="flex items-center justify-between rounded border border-slate-700 px-2 py-1">
                <span className="font-mono">{lib}</span>
                <button
                  className={btn}
                  onClick={() => updateActive(`${active.content.includes(`<${lib}.h>`) ? "" : `#include <${lib}.h>\n`}${active.content}`)}
                >
                  أضف include
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {validated && (
        <div className="border-t border-rose-500/40 bg-rose-500/10 text-rose-300 text-[11px] px-3 py-1">
          خطأ في السطر {validated.line}: {validated.message}
        </div>
      )}
    </div>
  );
}
