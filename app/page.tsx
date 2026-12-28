"use client";

import React, { useState, useRef, useMemo, useEffect } from "react";
import Room from "./Room";
import Icon from "./Icons";
import Tools from "./Tools";
import { COMPONENT_CATALOG, type CategoryType, type ComponentKind, type PlacedComponent, type Wire } from "./catalog";
import { TEMPLATES, WIRE_COLORS, type CircuitTemplate } from "./templates";
import { runCircuitSimulation } from "./simulation";
import { ComponentGraphic, SharedSvgDefs } from "./Graphics";
import Learn from "./Learn";
import { useProject } from "./useProject";

const makeId = (prefix: string) => `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

export default function ZatounaCircuitStudio() {
  const [components, setComponents] = useState<PlacedComponent[]>(TEMPLATES[0].components);
  const [wires, setWires] = useState<Wire[]>(TEMPLATES[0].wires);
  const [isSimRunning, setIsSimRunning] = useState<boolean>(true);
  const [selectedCompId, setSelectedCompId] = useState<string | null>("r_ard");
  const [xrayOpen, setXrayOpen] = useState<boolean>(false);
  const [darkWorkbench, setDarkWorkbench] = useState<boolean>(true);
  const [activeWireColor, setActiveWireColor] = useState<string>("#ef4444");

  const [hoveredPinInfo, setHoveredPinInfo] = useState<{
    compName: string;
    pinLabel: string;
    pinDesc: string;
  } | null>(null);

  const [searchQuery, setSearchQuery] = useState<string>("");
  const [activeCategory, setActiveCategory] = useState<CategoryType>("all");
  const [showTemplatesMenu, setShowTemplatesMenu] = useState<boolean>(false);

  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOffset, setDragOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [pendingPin, setPendingPin] = useState<{ compId: string; pinId: string } | null>(null);
  const [mousePos, setMousePos] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  const canvasRef = useRef<HTMLDivElement | null>(null);
  const [libOpen, setLibOpen] = useState(true);

  const [zoom, setZoom] = useState(1);
  const { undo, exportFile, importFile, share } = useProject(components, wires, setComponents, setWires, draggingId, () => {
    if (window.innerWidth < 768) {
      setLibOpen(false);
      setZoom(0.6);
    }
  });

  const simResults = useMemo(
    () => runCircuitSimulation(components, wires, isSimRunning),
    [components, wires, isSimRunning]
  );

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setPendingPin(null);
        setShowTemplatesMenu(false);
      } else if ((e.key === "Delete" || e.key === "Backspace") && selectedCompId) {
        const tag = (e.target as HTMLElement)?.tagName;
        if (tag !== "INPUT" && tag !== "TEXTAREA") {
          setComponents((prev) => prev.filter((c) => c.id !== selectedCompId));
          setWires((prev) =>
            prev.filter((w) => w.fromCompId !== selectedCompId && w.toCompId !== selectedCompId)
          );
          setSelectedCompId(null);
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [selectedCompId]);

  const getPinPosition = (compId: string, pinId: string) => {
    const comp = components.find((c) => c.id === compId);
    if (!comp) return { x: 0, y: 0 };
    const spec = COMPONENT_CATALOG[comp.kind];
    const pin = spec.pins.find((p) => p.id === pinId);
    if (!pin) return { x: comp.x, y: comp.y };
    return { x: comp.x + pin.x, y: comp.y + pin.y };
  };

  const addComponent = (kind: ComponentKind) => {
    const newId = makeId("comp");
    const newComp: PlacedComponent = {
      id: newId,
      kind,
      x: 240 + (components.length % 5) * 35,
      y: 140 + (components.length % 4) * 35,
      isOn: true,
      sliderValue: 50,
    };
    setComponents((prev) => [...prev, newComp]);
    setSelectedCompId(newId);
  };

  const deleteComponent = (id: string) => {
    setComponents((prev) => prev.filter((c) => c.id !== id));
    setWires((prev) => prev.filter((w) => w.fromCompId !== id && w.toCompId !== id));
    if (selectedCompId === id) setSelectedCompId(null);
  };

  const loadTemplate = (tpl: CircuitTemplate) => {
    setComponents(tpl.components.map((c) => ({ ...c })));
    setWires(tpl.wires.map((w) => ({ ...w })));
    setSelectedCompId(tpl.components[0]?.id || null);
    setPendingPin(null);
    setIsSimRunning(true);
    setShowTemplatesMenu(false);
  };

  const handlePinClick = (e: React.MouseEvent, compId: string, pinId: string) => {
    e.stopPropagation();
    if (!pendingPin) {
      setPendingPin({ compId, pinId });
    } else {
      if (pendingPin.compId !== compId || pendingPin.pinId !== pinId) {
        const newWire: Wire = {
          id: makeId("wire"),
          fromCompId: pendingPin.compId,
          fromPinId: pendingPin.pinId,
          toCompId: compId,
          toPinId: pinId,
          color: activeWireColor,
        };
        setWires((prev) => [...prev, newWire]);
      }
      setPendingPin(null);
    }
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const x = (e.clientX - rect.left) / zoom;
    const y = (e.clientY - rect.top) / zoom;
    setMousePos({ x, y });

    if (draggingId) {
      setComponents((prev) =>
        prev.map((c) =>
          c.id === draggingId
            ? {
                ...c,
                x: Math.max(10, Math.min(1000 - 160, x - dragOffset.x)),
                y: Math.max(10, Math.min(650 - 140, y - dragOffset.y)),
              }
            : c
        )
      );
    }
  };

  const filteredCatalog = useMemo(() => {
    return Object.values(COMPONENT_CATALOG).filter((item) => {
      const matchesCat = activeCategory === "all" || item.category === activeCategory;
      const q = searchQuery.trim().toLowerCase();
      const matchesSearch =
        !q || item.nameAr.toLowerCase().includes(q) || item.nameEn.toLowerCase().includes(q);
      return matchesCat && matchesSearch;
    });
  }, [activeCategory, searchQuery]);

  const selectedComp = components.find((c) => c.id === selectedCompId) || null;
  const selectedSpec = selectedComp ? COMPONENT_CATALOG[selectedComp.kind] : null;
  const selectedSim = selectedComp ? simResults[selectedComp.id] : null;

  return (
    <div
      className={`h-screen w-screen overflow-hidden flex flex-col select-none transition-colors ${
        darkWorkbench ? "bg-slate-950 text-slate-100" : "bg-slate-100 text-slate-800"
      }`}
      dir="rtl"
    >

      {/* ================= الشريط العلوي ================= */}
      <header
        className={`min-h-14 py-2 gap-2 flex-wrap border-b px-4 flex items-center justify-between shrink-0 z-30 shadow-sm ${
          darkWorkbench ? "bg-slate-900 border-slate-800" : "bg-white border-slate-200"
        }`}
      >
        <div className="flex items-center gap-3">
          <div className="grid grid-cols-3 gap-0.5 w-8 h-8 p-1 rounded-lg bg-slate-950 border border-slate-700 shadow">
            <span className="bg-red-500 rounded-[2px]" />
            <span className="bg-amber-400 rounded-[2px]" />
            <span className="bg-emerald-500 rounded-[2px]" />
            <span className="bg-cyan-400 rounded-[2px]" />
            <span className="bg-blue-600 rounded-[2px]" />
            <span className="bg-purple-500 rounded-[2px]" />
          </div>
          <div>
            <h1 className="text-base font-extrabold tracking-tight flex items-center gap-1.5">
              <span className="text-cyan-400">Zatouna</span>
              <span>CircuitStudio Pro</span>
            </h1>
            <p className={`text-[11px] ${darkWorkbench ? "text-slate-400" : "text-slate-500"}`}>
              مختبر المحاكاة الواقعية بالمخارج والمداخل القياسية
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border ${
              darkWorkbench ? "bg-slate-950 border-slate-800" : "bg-slate-50 border-slate-200"
            }`}
          >
            <span className="text-xs font-semibold opacity-75 ml-1">لون السلك:</span>
            {WIRE_COLORS.map((wc) => (
              <button
                key={wc.hex}
                onClick={() => setActiveWireColor(wc.hex)}
                title={wc.name}
                className={`w-5 h-5 rounded-full border border-white/60 shadow-sm transition-transform ${
                  activeWireColor === wc.hex ? "scale-125 ring-2 ring-cyan-400" : "hover:scale-110"
                }`}
                style={{ backgroundColor: wc.hex }}
              />
            ))}
          </div>

          {selectedComp && (
            <button
              onClick={() => deleteComponent(selectedComp.id)}
              className="px-3 py-1.5 rounded-xl text-xs font-bold bg-rose-500/15 text-rose-400 hover:bg-rose-500/25 border border-rose-500/30 transition"
            >
              حذف المحدد
            </button>
          )}

          <div className="relative">
            <button
              onClick={() => setShowTemplatesMenu((prev) => !prev)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition flex items-center gap-1.5 ${
                darkWorkbench
                  ? "bg-slate-800 border-slate-700 text-amber-300 hover:bg-slate-700"
                  : "bg-amber-50 border-amber-200 text-amber-800 hover:bg-amber-100"
              }`}
            >
              <span>تجارب جاهزة</span>
              <span>▾</span>
            </button>

            {showTemplatesMenu && (
              <div
                className={`absolute left-0 mt-2 w-80 rounded-2xl shadow-2xl border p-2 z-50 space-y-1.5 ${
                  darkWorkbench ? "bg-slate-900 border-slate-700" : "bg-white border-slate-200"
                }`}
              >
                <div className="px-2 py-1 text-xs font-bold opacity-70">اختر تجربة أو مشروعاً جاهزاً:</div>
                {TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.id}
                    onClick={() => loadTemplate(tpl)}
                    className={`w-full text-right p-2.5 rounded-xl border transition ${
                      darkWorkbench
                        ? "bg-slate-950/70 hover:bg-slate-800 border-slate-800"
                        : "bg-slate-50 hover:bg-blue-50 border-slate-200/80"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold">{tpl.title}</span>
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-cyan-500/15 text-cyan-400 font-bold">
                        {tpl.badge}
                      </span>
                    </div>
                    <p className="text-[11px] opacity-70 mt-0.5">{tpl.description}</p>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setIsSimRunning((prev) => !prev)}
            className={`px-4 py-1.5 rounded-xl text-xs md:text-sm font-bold transition flex items-center gap-2 shadow-sm ${
              isSimRunning
                ? "bg-emerald-600 hover:bg-emerald-500 text-white"
                : "bg-slate-700 hover:bg-slate-600 text-white"
            }`}
          >
            <span><Icon name={isSimRunning ? "stop" : "play"} size={14} /> {isSimRunning ? "إيقاف المحاكاة" : "بدء المحاكاة"}</span>
          </button>

          <button
            onClick={() => setXrayOpen((prev) => !prev)}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
              xrayOpen
                ? "bg-cyan-600 text-white border-cyan-500 shadow-sm"
                : darkWorkbench
                ? "bg-slate-800 border-slate-700 text-slate-300"
                : "bg-slate-100 border-slate-300 text-slate-700"
            }`}
          >
            فاحص القطعة
          </button>

          <button
            onClick={() => setDarkWorkbench((prev) => !prev)}
            title="تبديل إضاءة اللوحة"
            className={`px-2.5 py-1.5 rounded-xl text-xs font-bold border transition ${
              darkWorkbench
                ? "bg-slate-800 border-slate-700 text-amber-300"
                : "bg-slate-100 border-slate-300 text-slate-700"
            }`}
          >
            <Icon name={darkWorkbench ? "sun" : "moon"} />
          </button>

          <button
            onClick={() => {
              if (!window.confirm("تمسح كل القطع والأسلاك؟")) return;
              setComponents([]);
              setWires([]);
              setSelectedCompId(null);
              setPendingPin(null);
            }}
            className="px-2.5 py-1.5 rounded-xl text-xs font-bold bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/30 transition"
          >
            مسح الكل
          </button>
        </div>
        <div className="flex flex-wrap gap-1 text-xs font-bold">
          {([["تراجع", undo], ["+", () => setZoom((z) => Math.min(1.6, z + 0.2))], ["−", () => setZoom((z) => Math.max(0.4, z - 0.2))], ["تصدير", exportFile], ["لينك", share]] as const).map(([label, run]) => (
            <button key={label} onClick={run} className="px-2.5 py-1.5 border border-slate-500">{label}</button>
          ))}
          <Learn
            components={components}
            wires={wires}
            onStart={(parts) => {
              setComponents(parts);
              setWires([]);
              setSelectedCompId(null);
              setPendingPin(null);
              setIsSimRunning(true);
            }}
          />
          <label className="px-2.5 py-1.5 border border-slate-500 rounded-full cursor-pointer">
            استيراد
            <input type="file" accept=".json" hidden onChange={importFile} />
          </label>
        </div>
        <button
          onClick={() => setLibOpen((o) => !o)}
          aria-expanded={libOpen}
          className="flex items-center gap-2 px-3 py-1.5 text-xs font-bold border border-slate-500"
        >
          <Icon name="panel" /> {libOpen ? "اقفل القطع" : "افتح القطع"}
        </button>
      </header>

      {/* ================= منطقة العمل الرئيسية ================= */}
      <div className="flex-1 flex overflow-hidden relative">
        <main
          onPointerMove={handlePointerMove}
          onPointerUp={() => setDraggingId(null)}
          onPointerLeave={() => setDraggingId(null)}
          onPointerCancel={() => setDraggingId(null)}
          onClick={() => {
            if (pendingPin) setPendingPin(null);
            if (showTemplatesMenu) setShowTemplatesMenu(false);
          }}
          className="flex-1 relative overflow-hidden"
          style={{
            backgroundColor: darkWorkbench ? "#111216" : "#f6f5f0",
            backgroundImage: darkWorkbench
              ? "linear-gradient(rgba(255,255,255,.05) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.05) 1px, transparent 1px)"
              : "linear-gradient(rgba(0,0,0,.07) 1px, transparent 1px), linear-gradient(90deg, rgba(0,0,0,.07) 1px, transparent 1px)",
            backgroundSize: "20px 20px",
          }}
        >
          <div
            className={`${hoveredPinInfo ? "" : "max-md:hidden"} absolute top-3 right-3 z-20 flex flex-wrap items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs border shadow-md backdrop-blur ${
              darkWorkbench
                ? "bg-slate-900/90 border-slate-800 text-slate-300"
                : "bg-white/95 border-slate-200 text-slate-700"
            }`}
          >
            {hoveredPinInfo ? (
              <div className="flex items-center gap-2 text-cyan-400 font-bold">
                <span>{hoveredPinInfo.compName}:</span>
                <span className="px-2 py-0.5 rounded bg-cyan-500/15 font-mono text-xs">
                  {hoveredPinInfo.pinLabel}
                </span>
                <span className="opacity-80 font-normal">— {hoveredPinInfo.pinDesc}</span>
              </div>
            ) : (
              <>
                <span>اسحب القطع لتحريكها</span>
                <span className="opacity-30">|</span>
                <span>قف على أي مخرج لمعرفة اسمه الحقيقي ثم اضغط للتوصيل</span>
                <span className="opacity-30">|</span>
                <span>اضغط على السلك لحذفه</span>
              </>
            )}
          </div>

          {pendingPin && (
            <div className="absolute top-14 right-3 z-20 bg-amber-500 text-slate-950 px-3.5 py-1 rounded-xl text-xs font-extrabold shadow-lg">
              اختر المخرج الثاني لتوصيل السلك (أو اضغط Esc للإلغاء)
            </div>
          )}

          <div dir="ltr" className="absolute inset-0 overflow-auto">
          <div ref={canvasRef} dir="rtl" className="relative" style={{ width: 1000, height: 650, zoom }}>
          <svg className="absolute inset-0 w-full h-full pointer-events-none z-10">
            {wires.map((w) => {
              const p1 = getPinPosition(w.fromCompId, w.fromPinId);
              const p2 = getPinPosition(w.toCompId, w.toPinId);
              const sag = Math.min(70, Math.abs(p1.x - p2.x) * 0.24 + 28);
              const midY = Math.max(p1.y, p2.y) + sag;
              const pathData = `M ${p1.x} ${p1.y} Q ${(p1.x + p2.x) / 2} ${midY}, ${p2.x} ${p2.y}`;
              return (
                <g
                  key={w.id}
                  className="pointer-events-auto cursor-pointer group"
                  onClick={(e) => {
                    e.stopPropagation();
                    setWires((prev) => prev.filter((item) => item.id !== w.id));
                  }}
                >
                  <path d={pathData} stroke="transparent" strokeWidth="16" fill="none" />
                  <path d={pathData} stroke="#020617" strokeWidth="6" strokeLinecap="round" fill="none" opacity="0.45" />
                  <path
                    d={pathData}
                    stroke={w.color}
                    strokeWidth="4"
                    strokeLinecap="round"
                    fill="none"
                    className="group-hover:stroke-rose-500 transition-colors"
                  />
                  <circle cx={p1.x} cy={p1.y} r="5.5" fill="#0f172a" stroke={w.color} strokeWidth="2" />
                  <circle cx={p2.x} cy={p2.y} r="5.5" fill="#0f172a" stroke={w.color} strokeWidth="2" />
                </g>
              );
            })}

            {pendingPin && (() => {
              const start = getPinPosition(pendingPin.compId, pendingPin.pinId);
              return (
                <line
                  x1={start.x}
                  y1={start.y}
                  x2={mousePos.x}
                  y2={mousePos.y}
                  stroke={activeWireColor}
                  strokeWidth="3.5"
                  strokeDasharray="6 4"
                />
              );
            })()}
          </svg>

          {components.map((comp) => {
            const spec = COMPONENT_CATALOG[comp.kind];
            const sim = simResults[comp.id];
            const isSelected = selectedCompId === comp.id;

            return (
              <div
                key={comp.id}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  setSelectedCompId(comp.id);
                  if (!canvasRef.current) return;
                  const rect = canvasRef.current.getBoundingClientRect();
                  setDraggingId(comp.id);
                  setDragOffset({
                    x: (e.clientX - rect.left) / zoom - comp.x,
                    y: (e.clientY - rect.top) / zoom - comp.y,
                  });
                }}
                style={{
                  left: comp.x,
                  top: comp.y,
                  width: spec.width,
                  height: spec.height,
                }}
                className={`absolute touch-none z-20 rounded-2xl transition-shadow cursor-grab active:cursor-grabbing ${
                  isSelected
                    ? "ring-2 ring-cyan-400 bg-cyan-400/5 shadow-xl"
                    : "hover:ring-1 hover:ring-cyan-400/40"
                }`}
              >
                <ComponentGraphic
                  kind={comp.kind}
                  isOn={comp.isOn}
                  sliderValue={comp.sliderValue}
                  sim={sim}
                  onToggleSwitch={() =>
                    setComponents((prev) =>
                      prev.map((item) => (item.id === comp.id ? { ...item, isOn: !item.isOn } : item))
                    )
                  }
                />

                {spec.pins.map((pin) => {
                  const isPinActive =
                    pendingPin?.compId === comp.id && pendingPin?.pinId === pin.id;
                  return (
                    <button
                      key={pin.id}
                      onClick={(e) => {
                        handlePinClick(e, comp.id, pin.id);
                        setHoveredPinInfo({ compName: spec.nameAr, pinLabel: pin.label, pinDesc: pin.description });
                      }}
                      onMouseEnter={() =>
                        setHoveredPinInfo({
                          compName: spec.nameAr,
                          pinLabel: pin.label,
                          pinDesc: pin.description,
                        })
                      }
                      onMouseLeave={() => setHoveredPinInfo(null)}
                      style={{ left: pin.x - 5.5, top: pin.y - 5.5 }}
                      className={`pin absolute w-[11px] h-[11px] rounded-[3px] border border-white/80 shadow transition-transform hover:scale-150 z-30 ${
                        isPinActive
                          ? "bg-amber-400 scale-150 animate-ping"
                          : pin.type === "power"
                          ? "bg-red-500"
                          : pin.type === "ground"
                          ? "bg-slate-900"
                          : pin.type === "signal"
                          ? "bg-amber-500"
                          : "bg-emerald-500"
                      }`}
                    />
                  );
                })}

                <div className="text-center -mt-1 pointer-events-none">
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold shadow border ${
                      darkWorkbench
                        ? "bg-slate-900/95 text-slate-200 border-slate-700"
                        : "bg-white/95 text-slate-700 border-slate-200"
                    }`}
                  >
                    {spec.nameAr}
                  </span>
                </div>
              </div>
            );
          })}

          </div>
          </div>

          {xrayOpen && (
            <div
              onClick={(e) => e.stopPropagation()}
              className={`absolute top-14 left-4 z-30 w-80 rounded-2xl border shadow-2xl backdrop-blur-md p-3.5 flex flex-col gap-3 max-h-[calc(100vh-110px)] overflow-y-auto ${
                darkWorkbench
                  ? "bg-slate-900/95 border-cyan-500/35 text-slate-100"
                  : "bg-white/95 border-slate-200 text-slate-800"
              }`}
            >
              <div className="flex items-center justify-between border-b border-slate-700/40 pb-2">
                <span className="text-xs font-extrabold text-cyan-400 flex items-center gap-1.5">
                  <span>دليل أطراف القطعة</span>
                </span>
                <button
                  onClick={() => setXrayOpen(false)}
                  className="text-xs opacity-60 hover:opacity-100 px-1.5"
                >
                  <Icon name="close" size={14} />
                </button>
              </div>

              {selectedComp && selectedSpec && selectedSim ? (
                <>
                  <div
                    className={`p-2.5 rounded-xl border text-xs ${
                      selectedSim.burned
                        ? "bg-rose-500/15 border-rose-500/40 text-rose-400"
                        : selectedSim.powered
                        ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-400"
                        : darkWorkbench
                        ? "bg-slate-950 border-slate-800 text-slate-300"
                        : "bg-slate-50 border-slate-200 text-slate-600"
                    }`}
                  >
                    <div className="font-extrabold text-sm">{selectedSpec.nameAr}</div>
                    <p className="font-semibold mt-1">{selectedSim.statusText}</p>
                    {selectedSim.currentMa > 0 && (
                      <div className="mt-2 pt-1.5 border-t border-current/20 flex justify-between font-mono text-[11px]">
                        <span>الجهد: {selectedSim.voltage}V</span>
                        <span>التيار: {selectedSim.currentMa}mA</span>
                      </div>
                    )}
                  </div>

                  {(selectedComp.kind === "potentiometer" ||
                    selectedComp.kind === "ultrasonic" ||
                    selectedComp.kind === "servo_motor" ||
                    selectedComp.kind === "dht11" ||
                    selectedComp.kind === "ldr") && (
                    <div
                      className={`p-2.5 rounded-xl border ${
                        darkWorkbench ? "bg-slate-950 border-slate-800" : "bg-blue-50/70 border-blue-200"
                      }`}
                    >
                      <label className="text-xs font-bold text-cyan-400 block mb-1.5">
                        محاكاة تغيير القيمة ({selectedComp.sliderValue}%)
                      </label>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={selectedComp.sliderValue}
                        onChange={(e) => {
                          const val = Number(e.target.value);
                          setComponents((prev) =>
                            prev.map((c) => (c.id === selectedComp.id ? { ...c, sliderValue: val } : c))
                          );
                        }}
                        className="w-full accent-cyan-400 cursor-pointer"
                      />
                    </div>
                  )}

                  <div
                    className={`p-2.5 rounded-xl border space-y-1.5 ${
                      darkWorkbench ? "bg-slate-950 border-slate-800" : "bg-amber-50/60 border-amber-200"
                    }`}
                  >
                    <div className="text-xs font-extrabold text-amber-400">
                      المخارج والمداخل ({selectedSpec.pins.length}):
                    </div>
                    <div className="max-h-32 overflow-y-auto space-y-1 pl-1">
                      {selectedSpec.pins.map((p) => (
                        <div key={p.id} className="text-[11px] flex flex-col border-b border-slate-800 pb-1">
                          <span className="font-mono font-bold text-cyan-400">{p.label}</span>
                          <span className="opacity-75 text-[10px]">{p.description}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div
                    className={`p-3 rounded-xl border space-y-2 ${
                      darkWorkbench
                        ? "bg-cyan-950/30 border-cyan-500/30"
                        : "bg-cyan-50/70 border-cyan-200"
                    }`}
                  >
                    <div className="text-xs font-extrabold text-cyan-400">{selectedSpec.xrayTitle}</div>
                    <p className="text-[11px] leading-relaxed opacity-85">{selectedSpec.xrayDescription}</p>
                  </div>
                </>
              ) : (
                <div className="text-center text-xs opacity-60 py-8">
                  اضغط على أي قطعة في اللوحة لعرض تفاصيلها.
                </div>
              )}
            </div>
          )}
          <SharedSvgDefs />
        </main>

        {libOpen && (
        <aside
            data-lib
          className={`w-76 border-r flex flex-col shrink-0 z-20 shadow-sm ${
            darkWorkbench ? "bg-slate-900 border-slate-800" : "bg-white border-slate-200"
          }`}
        >
          <div className="p-3 border-b border-slate-800/60 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold">مكتبة الخامات</span>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-cyan-500/15 text-cyan-400 font-bold">
                {filteredCatalog.length} خامة
              </span>
            </div>

            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ابحث (ميجا، كاميرا، بلوتوث، شاشة...)"
              className={`w-full px-3 py-1.5 rounded-xl text-xs border outline-none transition ${
                darkWorkbench
                  ? "bg-slate-950 border-slate-700 focus:border-cyan-400"
                  : "bg-slate-50 border-slate-200 focus:border-blue-500"
              }`}
            />

            <div className="flex flex-wrap gap-1">
              {(
                [
                  { id: "all", label: "الكل" },
                  { id: "power", label: "طاقة" },
                  { id: "mcu", label: "متحكمات" },
                  { id: "output", label: "مخرجات" },
                  { id: "control", label: "تحكم ودرايفر" },
                  { id: "sensor", label: "حساسات" },
                ] as { id: CategoryType; label: string }[]
              ).map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => setActiveCategory(cat.id)}
                  className={`px-2 py-1 rounded-lg text-[10px] font-bold transition ${
                    activeCategory === cat.id
                      ? "bg-cyan-600 text-white"
                      : darkWorkbench
                      ? "bg-slate-800 text-slate-300 hover:bg-slate-700"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-3 grid grid-cols-2 gap-2.5 content-start">
            {filteredCatalog.map((spec) => (
              <button
                key={spec.kind}
                onClick={() => addComponent(spec.kind)}
                className={`p-2 rounded-2xl border transition flex flex-col items-center justify-between text-center group hover:shadow-lg ${
                  darkWorkbench
                    ? "bg-slate-950/80 border-slate-800 hover:border-cyan-400"
                    : "bg-slate-50/80 border-slate-200 hover:border-blue-500 hover:bg-white"
                }`}
              >
                <div className="w-full h-20 flex items-center justify-center overflow-hidden">
                  <div className="transform scale-[0.43] origin-center pointer-events-none group-hover:scale-[0.5] transition-transform">
                    <ComponentGraphic kind={spec.kind} />
                  </div>
                </div>
                <div className="w-full pt-1 border-t border-slate-800/40">
                  <div className="text-[11px] font-extrabold leading-tight truncate">{spec.nameAr}</div>
                  <div className="text-[9px] opacity-60 truncate">{spec.nameEn}</div>
                </div>
              </button>
            ))}
          </div>
        </aside>
        )}
      </div>
      <Tools
        target={canvasRef}
        parts={components.map((c) => ({ kind: c.kind, name: COMPONENT_CATALOG[c.kind].nameAr }))}
      />
      <Room
        components={components}
        wires={wires}
        setComponents={setComponents}
        setWires={setWires}
        draggingId={draggingId}
        isValid={(c) => {
          const p = c as PlacedComponent;
          return !!p && Object.hasOwn(COMPONENT_CATALOG, p.kind) && Number.isFinite(p.x) && Number.isFinite(p.y);
        }}
      />
    </div>
  );
}