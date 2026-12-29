"use client";

// ==========================================
// PCB Designer — مصمم اللوحة
// Board preview with layers, DRC list and fab download.
// ==========================================

import { useMemo, useState } from "react";
import type { PlacedComponent, Wire } from "../../data/catalog";
import { buildBoard, runDrc, type DrcIssue } from "../../engine/pcb";
import { bundleToZip, fabBundle } from "../../engine/fab";
import Icon from "../ui/Icons";

type Props = {
  components: PlacedComponent[];
  wires: Wire[];
  dark: boolean;
  onClose: () => void;
};

type LayerKey = "top" | "bottom" | "silk" | "holes";

export default function PcbPanel({ components, wires, dark, onClose }: Props) {
  const [autoSize, setAutoSize] = useState(true);
  const [width, setWidth] = useState(90);
  const [height, setHeight] = useState(60);
  const [groundPlane, setGroundPlane] = useState(true);
  const [traceWidth, setTraceWidth] = useState(0.4);
  const [layers, setLayers] = useState<Record<LayerKey, boolean>>({ top: true, bottom: true, silk: true, holes: true });
  const [focus, setFocus] = useState<DrcIssue | null>(null);
  const [status, setStatus] = useState("");

  const board = useMemo(
    () =>
      buildBoard(components, wires, {
        width: autoSize ? undefined : width,
        height: autoSize ? undefined : height,
        groundPlane,
        traceWidth,
      }),
    [components, wires, autoSize, width, height, groundPlane, traceWidth]
  );

  const report = useMemo(() => runDrc(board), [board]);

  const scale = Math.min(760 / board.width, 460 / board.height);
  const sw = board.width * scale;
  const sh = board.height * scale;
  const px = (v: number) => v * scale;

  const downloadFab = () => {
    const files = fabBundle(board);
    const zip = bundleToZip(files);
    const blob = new Blob([zip as unknown as BlobPart], { type: "application/zip" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `zatouna-pcb-${board.width}x${board.height}.zip`;
    a.click();
    URL.revokeObjectURL(url);
    setStatus(`تم تنزيل ${files.length} ملف تصنيع (${(zip.length / 1024).toFixed(1)} كيلوبايت)`);
  };

  const toggle = (key: LayerKey) => setLayers((prev) => ({ ...prev, [key]: !prev[key] }));

  const copperTop = dark ? "#f59e0b" : "#b45309";
  const copperBottom = dark ? "#38bdf8" : "#0369a1";
  const boardFill = dark ? "#14532d" : "#1d7a4d";

  return (
    <div className={`absolute inset-0 z-50 flex flex-col ${dark ? "bg-slate-950/95 text-slate-100" : "bg-white/95 text-slate-800"}`}>
      <div className={`flex flex-wrap items-center gap-2 px-3 py-2 border-b ${dark ? "border-slate-800" : "border-slate-200"}`}>
        <span className="text-sm font-bold">مصمم اللوحة</span>
        <span className={`text-[11px] ${dark ? "text-slate-400" : "text-slate-500"}`}>
          {board.width}×{board.height} مم · {board.pads.length} باد · {board.traces.length} مسار · {board.vias.length} فيا
        </span>
        <div className="flex-1" />
        {(["top", "bottom", "silk", "holes"] as LayerKey[]).map((k) => (
          <button
            key={k}
            onClick={() => toggle(k)}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border ${
              layers[k]
                ? k === "top"
                  ? "bg-amber-600 text-white border-amber-500"
                  : k === "bottom"
                  ? "bg-sky-600 text-white border-sky-500"
                  : k === "silk"
                  ? "bg-slate-500 text-white border-slate-400"
                  : "bg-emerald-600 text-white border-emerald-500"
                : dark
                ? "bg-slate-800 border-slate-700 text-slate-400"
                : "bg-slate-100 border-slate-300 text-slate-500"
            }`}
          >
            {k === "top" ? "النحاس العلوي" : k === "bottom" ? "النحاس السفلي" : k === "silk" ? "الطباعة" : "الثقوب"}
          </button>
        ))}
        <button onClick={downloadFab} className="px-2.5 py-1 rounded-lg text-[11px] font-bold border bg-emerald-600 text-white border-emerald-500">
          تنزيل ملفات التصنيع
        </button>
        <button onClick={onClose} className="px-2.5 py-1 rounded-lg text-[11px] font-bold border bg-rose-600 text-white border-rose-500">
          إغلاق
        </button>
      </div>

      <div className="flex flex-1 min-h-0">
        <div className={`flex-1 overflow-auto p-3 ${dark ? "bg-slate-900" : "bg-slate-50"}`}>
          <svg width={sw} height={sh} viewBox={`0 0 ${sw} ${sh}`} className="rounded-lg shadow-inner">
            <rect x={0} y={0} width={sw} height={sh} rx={4} fill={boardFill} />
            {layers.bottom &&
              board.planes.map((plane) => (
                <polygon
                  key={plane.id}
                  points={plane.polygon.map((p) => `${px(p.x)},${px(p.y)}`).join(" ")}
                  fill={copperBottom}
                  opacity={0.35}
                />
              ))}
            {layers.bottom &&
              board.traces
                .filter((t) => t.layer === "bottom")
                .map((t) => (
                  <polyline
                    key={t.id}
                    points={t.points.map((p) => `${px(p.x)},${px(p.y)}`).join(" ")}
                    fill="none"
                    stroke={copperBottom}
                    strokeWidth={Math.max(1, px(t.width))}
                    strokeLinejoin="round"
                  />
                ))}
            {layers.top &&
              board.traces
                .filter((t) => t.layer === "top")
                .map((t) => (
                  <polyline
                    key={t.id}
                    points={t.points.map((p) => `${px(p.x)},${px(p.y)}`).join(" ")}
                    fill="none"
                    stroke={copperTop}
                    strokeWidth={Math.max(1, px(t.width))}
                    strokeLinejoin="round"
                  />
                ))}
            {layers.silk &&
              board.silk.map((s) => (
                <polyline
                  key={s.id}
                  points={s.points.map((p) => `${px(p.x)},${px(p.y)}`).join(" ")}
                  fill="none"
                  stroke={dark ? "#e2e8f0" : "#f8fafc"}
                  strokeWidth={1}
                  strokeDasharray={s.closed ? undefined : "2 2"}
                />
              ))}
            {(layers.top || layers.bottom) &&
              board.pads.map((pad) => {
                const isTop = pad.layer === "top" || pad.drill !== undefined;
                if (pad.layer === "bottom" && !layers.bottom) return null;
                if (isTop && !layers.top && pad.drill === undefined) return null;
                return (
                  <g key={pad.id}>
                    {pad.shape === "circle" ? (
                      <circle cx={px(pad.x)} cy={px(pad.y)} r={px(pad.w) / 2} fill="#fbbf24" stroke="#78350f" strokeWidth={0.5} />
                    ) : (
                      <rect
                        x={px(pad.x - pad.w / 2)}
                        y={px(pad.y - pad.h / 2)}
                        width={px(pad.w)}
                        height={px(pad.h)}
                        rx={pad.shape === "oval" ? px(pad.h) / 2 : 1}
                        fill="#fbbf24"
                        stroke="#78350f"
                        strokeWidth={0.5}
                      />
                    )}
                    {layers.holes && pad.drill !== undefined && <circle cx={px(pad.x)} cy={px(pad.y)} r={px(pad.drill) / 2} fill={boardFill} />}
                  </g>
                );
              })}
            {layers.holes &&
              board.vias.map((v) => (
                <g key={v.id}>
                  <circle cx={px(v.x)} cy={px(v.y)} r={px(v.size) / 2} fill="#cbd5e1" />
                  <circle cx={px(v.x)} cy={px(v.y)} r={px(v.drill) / 2} fill={boardFill} />
                </g>
              ))}
            {layers.holes &&
              board.holes.map((h) => (
                <circle key={h.id} cx={px(h.x)} cy={px(h.y)} r={px(h.drill) / 2} fill={dark ? "#0b1220" : "#e2e8f0"} stroke="#94a3b8" strokeWidth={0.6} />
              ))}
            {focus && (
              <circle cx={px(focus.where.x)} cy={px(focus.where.y)} r={8} fill="none" stroke="#f43f5e" strokeWidth={2}>
                <animate attributeName="r" values="6;12;6" dur="1.4s" repeatCount="indefinite" />
              </circle>
            )}
          </svg>
        </div>

        <div className={`w-72 shrink-0 border-r p-3 space-y-3 text-[11px] overflow-y-auto ${dark ? "border-slate-800 bg-slate-900/60" : "border-slate-200 bg-white"}`}>
          <div className="space-y-1">
            <div className="font-bold">مقاس اللوحة</div>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={autoSize} onChange={(e) => setAutoSize(e.target.checked)} />
              تلقائي حسب التصميم
            </label>
            <div className="flex gap-2">
              <input
                type="number"
                min={20}
                max={300}
                value={width}
                disabled={autoSize}
                onChange={(e) => setWidth(Number(e.target.value))}
                className={`w-20 rounded border px-1 py-0.5 ${dark ? "bg-slate-800 border-slate-700" : "bg-white border-slate-300"}`}
              />
              <input
                type="number"
                min={20}
                max={300}
                value={height}
                disabled={autoSize}
                onChange={(e) => setHeight(Number(e.target.value))}
                className={`w-20 rounded border px-1 py-0.5 ${dark ? "bg-slate-800 border-slate-700" : "bg-white border-slate-300"}`}
              />
              <span className="opacity-60">مم</span>
            </div>
          </div>

          <div className="space-y-1">
            <div className="font-bold">عرض المسار</div>
            <input
              type="range"
              min={0.25}
              max={2}
              step={0.05}
              value={traceWidth}
              onChange={(e) => setTraceWidth(Number(e.target.value))}
              className="w-full"
            />
            <div className="opacity-60">{traceWidth.toFixed(2)} مم</div>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={groundPlane} onChange={(e) => setGroundPlane(e.target.checked)} />
              مستوى أرضي على الوجه السفلي
            </label>
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <span className="font-bold">فحص قواعد التصميم</span>
              <span className={report.passed ? "text-emerald-500 font-bold" : "text-rose-500 font-bold"}>
                {report.passed ? "سليم" : `${report.errors} خطأ`}
              </span>
            </div>
            <div className="opacity-60">
              {report.warnings} تحذير · {report.connectivity.length} شبكة ·{" "}
              {report.unrouted.length ? `${report.unrouted.length} غير موصول` : "كل الشبكات موصولة"}
            </div>
            <ul className="space-y-1 max-h-64 overflow-y-auto">
              {report.issues.slice(0, 40).map((issue, i) => (
                <li key={`${issue.rule}-${i}`}>
                  <button
                    onClick={() => setFocus(issue)}
                    className={`w-full text-right rounded px-1.5 py-1 ${
                      issue.severity === "error" ? "bg-rose-500/15 text-rose-400" : "bg-amber-500/15 text-amber-400"
                    }`}
                  >
                    {issue.message}
                  </button>
                </li>
              ))}
              {report.issues.length === 0 && <li className="text-emerald-500">ما فيش أي مخالفة</li>}
            </ul>
          </div>

          <div className="space-y-1">
            <div className="font-bold">الشبكات</div>
            <ul className="space-y-0.5 max-h-40 overflow-y-auto">
              {report.connectivity.map((net) => (
                <li key={net.net} className="flex justify-between">
                  <span>{net.net}</span>
                  <span className={net.connected ? "text-emerald-500" : "text-rose-500"}>
                    {net.pads} باد {net.connected ? <Icon name="check" size={11} /> : `· ${net.groups} مجموعات`}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div className={`rounded-lg border p-2 leading-relaxed ${dark ? "border-slate-700 bg-slate-800/60 text-slate-300" : "border-slate-200 bg-slate-50 text-slate-600"}`}>
            <div className="font-bold mb-1">عن ملفات التصنيع</div>
            الملفات (Gerber RS-274X + Excellon) اتقرأت سليمة بمحلل مستقل مش بتاعنا، وعدد الثقوب والمقاسات مطابقة. لسه ما عدّتش على فحص CAM عند مصنع، فمافيش ضمان إن مصنع معيّن وافق عليها — راجعها في عارض Gerber قبل ما تبعتهم.
          </div>

          {status && <div className="text-emerald-500">{status}</div>}
        </div>
      </div>
    </div>
  );
}
