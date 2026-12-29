"use client";

import React, { useState, useRef, useMemo, useEffect } from "react";
import Room from "./components/features/Room";
import Icon from "./components/ui/Icons";
import Tools from "./components/panels/Tools";
import { loadCustomParts, registerCustomParts, saveCustomParts, type CustomPart } from "./engine/customParts";
import { decodeShare } from "./engine/share";
import { COMPONENT_CATALOG, datasheetFor, type CategoryType, type ComponentKind, type PlacedComponent, type SimResult, type Wire } from "./data/catalog";
import { TEMPLATES, WIRE_COLORS, type CircuitTemplate } from "./data/templates";
import { analyzeCircuit } from "./engine";
import { ComponentGraphic, SharedSvgDefs } from "./components/ui/Graphics";
import Learn from "./components/features/Learn";
import { useProject } from "./hooks/useProject";






import ImageImport from "./components/features/ImageImport";
import dynamic from "next/dynamic";
const View3D = dynamic(() => import("./components/features/View3D"), { ssr: false });
const PcbPanel = dynamic(() => import("./components/panels/PcbPanel"), { ssr: false });
const BreadboardPanel = dynamic(() => import("./components/panels/BreadboardPanel"), { ssr: false });
const SharePanel = dynamic(() => import("./components/panels/SharePanel"), { ssr: false });
const CustomParts = dynamic(() => import("./components/features/CustomParts"), { ssr: false });
const ArduinoIDE = dynamic(() => import("./components/features/ArduinoIDE"), { ssr: false });
const LearnPanel = dynamic(() => import("./components/panels/LearnPanel"), { ssr: false });
const ProgressPanel = dynamic(() => import("./components/panels/ProgressPanel"), { ssr: false });
const ProjectsPanel = dynamic(() => import("./components/panels/ProjectsPanel"), { ssr: false });
const TimeLab = dynamic(() => import("./components/panels/TimeLab"), { ssr: false });
const DiagPanel = dynamic(() => import("./components/panels/DiagPanel"), { ssr: false });
const CalcPanel = dynamic(() => import("./components/panels/CalcPanel"), { ssr: false });
const Pwa = dynamic(() => import("./components/ui/Pwa"), { ssr: false });






import PinMapPanel, { type PinPoint } from "./components/panels/PinMapPanel";
import type { BoardWiring } from "./engine/netlist";
import { analogOutputPins, describePin, spiPins } from "./engine/pins";
import type { Fault } from "./engine/debug";
import {
  alignComponents,
  copySelection,
  distributeComponents,
  pasteClipboard,
  type AlignMode,
  type Clipboard,
  rotateComponent,
  flipComponent,
  groupSelection,
  ungroup as ungroupSelection,
  autoLayout,
  smartGuides,
  pinWorldPosition,
  reorderComponents,
  snap,
  routeWire,
  type Guide,
} from "./engine/canvasOps";

import Logo from "./components/ui/Logo";
import Welcome from "./components/ui/Welcome";
import { isMuted, playSound, setMuted, unlockAudio } from "./hooks/sound";

const WELCOMED = "zatouna-welcomed";

const makeId = (prefix: string) => `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

export default function ZatounaCircuitStudio() {
  const [components, setComponents] = useState<PlacedComponent[]>(TEMPLATES[0].components);
  const [wires, setWires] = useState<Wire[]>(TEMPLATES[0].wires);
  const [isSimRunning, setIsSimRunning] = useState<boolean>(true);
  const [selectedCompId, setSelectedCompId] = useState<string | null>("r_ard");
  const [selectedIds, setSelectedIds] = useState<string[]>(["r_ard"]);
  const clipboard = useRef<Clipboard | null>(null);
  const [xrayOpen, setXrayOpen] = useState<boolean>(false);
  const [timeLabOpen, setTimeLabOpen] = useState<boolean>(false);
  const [diagOpen, setDiagOpen] = useState<boolean>(false);
  const [progressOpen, setProgressOpen] = useState<boolean>(false);
  const [ideOpen, setIdeOpen] = useState<boolean>(false);
  const [learnOpen, setLearnOpen] = useState<boolean>(false);
  const [projectsOpen, setProjectsOpen] = useState<boolean>(false);
  const [view3dOpen, setView3dOpen] = useState<boolean>(false);
  const [pcbOpen, setPcbOpen] = useState<boolean>(false);
  const [customOpen, setCustomOpen] = useState<boolean>(false);
  const [customVersion, setCustomVersion] = useState(0);
  const [boardOpen, setBoardOpen] = useState<boolean>(false);
  const [shareOpen, setShareOpen] = useState<boolean>(false);
  const [pinMapOpen, setPinMapOpen] = useState<boolean>(false);
  const [pinPoints, setPinPoints] = useState<PinPoint[]>([]);
  const [calcOpen, setCalcOpen] = useState<boolean>(false);
  const [boardWiring, setBoardWiring] = useState<BoardWiring[]>([]);

  // deep link: ?view=3d opens the 3D viewer straight away
  useEffect(() => {
    if (typeof window === "undefined") return;
    // fit the board to the viewport on phones and tablets
    const fitZoom = () => {
      const width = window.innerWidth;
      const usable = width >= 768 ? width - 300 : width - 16;
      const fit = Math.min(1, Math.max(0.3, usable / 1000));
      // eslint-disable-next-line react-hooks/immutability
      setZoom(width < 1100 ? Math.round(fit * 100) / 100 : 1);
    };
    fitZoom();
    window.addEventListener("resize", fitZoom);
    const stopZoom = () => window.removeEventListener("resize", fitZoom);
    const wanted = new URLSearchParams(window.location.search).get("view");
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (wanted === "3d") setView3dOpen(true);
    if (wanted === "pcb") setPcbOpen(true);
    if (wanted === "board") setBoardOpen(true);
    if (wanted === "share") setShareOpen(true);
    if (wanted === "projects") setProjectsOpen(true);
    if (registerCustomParts(loadCustomParts()) > 0) setCustomVersion((v) => v + 1);
    const hash = window.location.hash;
    if (hash.startsWith("#p=")) {
      const shared = decodeShare(hash.slice(3));
      if (shared) {
        setComponents(shared.components);
        setWires(shared.wires);
        // eslint-disable-next-line react-hooks/immutability
        showToast("اتحمّل المشروع المشترك");
      }
    }
    return stopZoom;
  }, []);
  const [importOpen, setImportOpen] = useState<boolean>(false);
  const [bgImage, setBgImage] = useState<string | null>(null);
  const [bgOpacity, setBgOpacity] = useState(0.35);
  const [readOnly, setReadOnly] = useState(false);
  const [faultFocus, setFaultFocus] = useState<Fault | null>(null);
  const [toast, setToast] = useState<string>("");
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; compId: string } | null>(null);

  const showToast = (message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(""), 2600);
  };
  const [darkWorkbench, setDarkWorkbench] = useState<boolean>(true);
  const [accent, setAccent] = useState<"cyan" | "emerald" | "violet">("cyan");

  useEffect(() => {
    try {
      const saved = localStorage.getItem("zatouna-accent");
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (saved === "cyan" || saved === "emerald" || saved === "violet") setAccent(saved);
    } catch {}
  }, []);

  const accentText = accent === "cyan" ? "text-cyan-400" : accent === "emerald" ? "text-emerald-400" : "text-violet-400";
  const accentRing = accent === "cyan" ? "ring-cyan-400" : accent === "emerald" ? "ring-emerald-400" : "ring-violet-400";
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
  const [favorites, setFavorites] = useState<string[]>([]);
  const [onlyFavorites, setOnlyFavorites] = useState(false);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("zatouna-favorites") ?? "[]");
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (Array.isArray(saved)) setFavorites(saved.filter((x) => typeof x === "string"));
    } catch {}
  }, []);

  const toggleFavorite = (kind: string) => {
    setFavorites((prev) => {
      const next = prev.includes(kind) ? prev.filter((k) => k !== kind) : [...prev, kind];
      try {
        localStorage.setItem("zatouna-favorites", JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const [zoom, setZoom] = useState(1);
  const [gridSize, setGridSize] = useState(10);
  const [guides, setGuides] = useState<Guide[]>([]);
  const panRef = useRef<{ x: number; y: number; left: number; top: number } | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const { undo, redo, exportFile, importFile, share } = useProject(components, wires, setComponents, setWires, draggingId, () => {
    if (window.innerWidth < 768) {
      setLibOpen(false);
      // the fit-to-width zoom is set by the mount effect; do not override it here
    }
  });

  const effectiveBoards = useMemo<BoardWiring[]>(() => {
    const boards = components.filter((c) => c.kind === "breadboard");
    return boards.map((b) => {
      const existing = boardWiring.find((w) => w.boardCompId === b.id);
      if (existing) return existing;
      const stale = boardWiring.find((w) => !boards.some((x) => x.id === w.boardCompId));
      if (stale) return { ...stale, boardCompId: b.id };
      return { boardCompId: b.id, kind: "breadboard_400" as const, placements: [], jumpers: [] };
    });
  }, [components, boardWiring]);

  const analysis = useMemo(
    () => analyzeCircuit(components, wires, effectiveBoards),
    [components, wires, effectiveBoards]
  );
  const simResults = useMemo(() => {
    if (isSimRunning) return analysis.results;
    const idle: Record<string, SimResult> = {};
    for (const c of components) {
      idle[c.id] = { powered: false, voltage: 0, currentMa: 0, burned: false, statusText: "المحاكاة متوقفة" };
    }
    return idle;
  }, [analysis, components, isSimRunning]);

  /* eslint-disable react-hooks/immutability -- the shortcuts call handlers declared below; every call is user-initiated */
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setPendingPin(null);
        setShowTemplatesMenu(false);
      } else if ((e.key === "Delete" || e.key === "Backspace") && selectedIds.length > 0) {
        const tag = (e.target as HTMLElement)?.tagName;
        if (tag !== "INPUT" && tag !== "TEXTAREA") {
          e.preventDefault();
          deleteSelected();
        }
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "c") {
        copySelected();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "v") {
        e.preventDefault();
        pasteSelected();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "d") {
        e.preventDefault();
        duplicateSelected();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "a") {
        e.preventDefault();
        setSelectedIds(components.map((c) => c.id));
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "g") {
        e.preventDefault();
        if (e.shiftKey) ungroupSelected();
        else groupSelected();
      } else if (e.key.toLowerCase() === "r" && !e.ctrlKey && !e.metaKey) {
        rotateSelection();
      } else if (e.key.toLowerCase() === "h" && !e.ctrlKey && !e.metaKey) {
        flipSelection("h");
      } else if (e.key.toLowerCase() === "v" && !e.ctrlKey && !e.metaKey) {
        flipSelection("v");
      } else if (e.key.toLowerCase() === "l" && !e.ctrlKey && !e.metaKey) {
        toggleLock();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCompId, selectedIds, components, wires]);
  /* eslint-enable react-hooks/immutability */

  const getPinPosition = (compId: string, pinId: string) => {
    const comp = components.find((c) => c.id === compId);
    if (!comp) return { x: 0, y: 0 };
    const spec = COMPONENT_CATALOG[comp.kind];
    const pin = spec.pins.find((p) => p.id === pinId);
    if (!pin) return { x: comp.x, y: comp.y };
    return pinWorldPosition(comp, pin, { width: spec.width, height: spec.height });
  };

  const selectOnly = (id: string | null) => {
    setSelectedCompId(id);
    setSelectedIds(id ? [id] : []);
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      setSelectedCompId(next.length ? next[next.length - 1] : null);
      return next;
    });
  };

  const alignSelection = (mode: AlignMode) => {
    setComponents((prev) => alignComponents(prev, selectedIds, mode));
  };

  const distributeSelection = (axis: "x" | "y") => {
    setComponents((prev) => distributeComponents(prev, selectedIds, axis));
  };

  const rotateSelection = () => {
    setComponents((prev) => prev.map((c) => (selectedIds.includes(c.id) ? rotateComponent(c, 1) : c)));
  };

  const flipSelection = (axis: "h" | "v") => {
    setComponents((prev) => prev.map((c) => (selectedIds.includes(c.id) ? flipComponent(c, axis) : c)));
  };

  const groupSelected = () => {
    if (selectedIds.length < 2) return;
    const groupId = `g${Date.now().toString(36)}`;
    setComponents((prev) => groupSelection(prev, selectedIds, groupId));
    showToast("اتجمعت القطع في مجموعة");
  };

  const ungroupSelected = () => {
    setComponents((prev) => ungroupSelection(prev, selectedIds));
    showToast("اتفكّت المجموعة");
  };

  const toggleLock = () => {
    const anyUnlocked = components.some((c) => selectedIds.includes(c.id) && !c.locked);
    setComponents((prev) => prev.map((c) => (selectedIds.includes(c.id) ? { ...c, locked: anyUnlocked } : c)));
    showToast(anyUnlocked ? "اتقفلت القطع" : "اتفتحت القطع");
  };

  const toggleHide = () => {
    const anyVisible = components.some((c) => selectedIds.includes(c.id) && !c.hidden);
    setComponents((prev) => prev.map((c) => (selectedIds.includes(c.id) ? { ...c, hidden: anyVisible } : c)));
    showToast(anyVisible ? "اتخفت القطع" : "ظهرت القطع");
  };

  const layerMove = (mode: "front" | "back") => {
    setComponents((prev) => reorderComponents(prev, selectedIds, mode));
  };

  const runAutoLayout = () => {
    setComponents((prev) => autoLayout(prev, 4, 40, 40));
    showToast("اترتّبت القطع تلقائياً");
  };

  const copySelected = () => {
    clipboard.current = copySelection(components, wires, selectedIds);
  };

  const pasteSelected = () => {
    if (!clipboard.current) return;
    const pasted = pasteClipboard(clipboard.current);
    setComponents((prev) => [...prev, ...pasted.components]);
    setWires((prev) => [...prev, ...pasted.wires]);
    selectOnly(pasted.components[0]?.id ?? null);
  };

  const duplicateSelected = () => {
    const clip = copySelection(components, wires, selectedIds);
    if (clip.components.length === 0) return;
    const pasted = pasteClipboard(clip);
    setComponents((prev) => [...prev, ...pasted.components]);
    setWires((prev) => [...prev, ...pasted.wires]);
    selectOnly(pasted.components[0]?.id ?? null);
  };

  const deleteSelected = () => {
    if (selectedIds.length === 0) return;
    setComponents((prev) => prev.filter((c) => !selectedIds.includes(c.id)));
    setWires((prev) => prev.filter((w) => !selectedIds.includes(w.fromCompId) && !selectedIds.includes(w.toCompId)));
    selectOnly(null);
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
    // تحميل تجربة جاهزة صوته صوت إضافة حتى لو عدد القطع قل
    before.current = { parts: tpl.components.length, wires: tpl.wires.length, ok: true };
    playSound("add");
    setComponents(tpl.components.map((c) => ({ ...c })));
    setWires(tpl.wires.map((w) => ({ ...w })));
    setSelectedCompId(tpl.components[0]?.id || null);
    setPendingPin(null);
    setIsSimRunning(true);
    setShowTemplatesMenu(false);
  };

  const handlePinClick = (e: React.MouseEvent, compId: string, pinId: string) => {
    e.stopPropagation();
    if (readOnly) return;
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
    const pan = panRef.current;
    const scroller = scrollRef.current;
    if (pan && scroller) {
      scroller.scrollLeft = pan.left - (e.clientX - pan.x);
      scroller.scrollTop = pan.top - (e.clientY - pan.y);
      return;
    }
    if (!canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const x = (e.clientX - rect.left) / zoom;
    const y = (e.clientY - rect.top) / zoom;
    setMousePos({ x, y });

    if (draggingId) {
      const dragged = components.find((c) => c.id === draggingId);
      const nextX = snap(Math.max(10, Math.min(1000 - 160, x - dragOffset.x)), gridSize);
      const nextY = snap(Math.max(10, Math.min(650 - 140, y - dragOffset.y)), gridSize);
      if (dragged) {
        setGuides(
          smartGuides(
            components.filter((c) => c.id !== draggingId && !c.hidden),
            { ...dragged, x: nextX, y: nextY }
          )
        );
      }
      setComponents((prev) =>
        prev.map((c) => (c.id === draggingId ? { ...c, x: nextX, y: nextY } : c))
      );
    }
  };

  const filteredCatalog = useMemo(() => {
    return Object.values(COMPONENT_CATALOG).filter((item) => {
      const matchesCat = activeCategory === "all" || item.category === activeCategory;
      const q = searchQuery.trim().toLowerCase();
      const matchesSearch =
        !q || item.nameAr.toLowerCase().includes(q) || item.nameEn.toLowerCase().includes(q);
      const matchesFav = !onlyFavorites || favorites.includes(item.kind);
      return matchesCat && matchesSearch && matchesFav;
    });
    // customVersion is a cache-buster for parts registered at runtime
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeCategory, searchQuery, onlyFavorites, favorites, customVersion]);

  // ---------- شاشة الترحيب والأصوات ----------
  const [welcomeOpen, setWelcomeOpen] = useState(false);
  const [muted, setMutedState] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMutedState(isMuted());
    let seen = false;
    try {
      seen = localStorage.getItem(WELCOMED) === "1";
    } catch {}
    // اللي فاتح لينك مشاركة أو شاشة معينة يدخل على طول
    if (!seen && !window.location.hash && !window.location.search) setWelcomeOpen(true);
    window.addEventListener("pointerdown", unlockAudio);
    window.addEventListener("keydown", unlockAudio);
    return () => {
      window.removeEventListener("pointerdown", unlockAudio);
      window.removeEventListener("keydown", unlockAudio);
    };
  }, []);

  const before = useRef({ parts: components.length, wires: wires.length, ok: analysis.ok });
  useEffect(() => {
    const last = before.current;
    before.current = { parts: components.length, wires: wires.length, ok: analysis.ok };
    if (last.ok && !analysis.ok && components.length > 0) playSound("error");
    else if (components.length < last.parts || wires.length < last.wires) playSound("remove");
    else if (components.length > last.parts) playSound("add");
    else if (wires.length > last.wires) playSound("connect");
  }, [components.length, wires.length, analysis.ok]);

  const closeWelcome = (sound: boolean | null) => {
    try {
      localStorage.setItem(WELCOMED, "1");
    } catch {}
    if (sound !== null) {
      setMuted(!sound);
      setMutedState(!sound);
      unlockAudio();
      playSound("welcome");
    }
    setWelcomeOpen(false);
  };

  const toggleSound = () => {
    setMuted(!muted);
    setMutedState(!muted);
    unlockAudio();
    playSound("add");
  };

  const selectedComp = components.find((c) => c.id === selectedCompId) || null;
  const selectedSpec = selectedComp ? COMPONENT_CATALOG[selectedComp.kind] : null;
  const selectedSim = selectedComp ? simResults[selectedComp.id] : null;

  return (
    <div
      className={`h-screen w-screen overflow-hidden flex flex-col select-none transition-colors motion-reduce:transition-none ${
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
          <button onClick={() => setWelcomeOpen(true)} aria-label="شاشة الترحيب" title="شاشة الترحيب">
            <Logo size={36} />
          </button>
          <div>
            <h1 className="text-base font-extrabold tracking-tight flex items-center gap-1.5">
              <span className={accentText}>Zatouna</span>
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

          {selectedIds.length > 1 && (
            <div className="flex items-center gap-1 px-2 py-1 rounded-xl border border-slate-600/60 text-[10px] font-bold">
              <span className="opacity-60">محاذاة</span>
              {(
                [
                  ["يسار", "left"],
                  ["وسط", "centerX"],
                  ["يمين", "right"],
                  ["فوق", "top"],
                  ["وسطY", "centerY"],
                  ["تحت", "bottom"],
                ] as [string, AlignMode][]
              ).map(([label, mode]) => (
                <button key={mode} onClick={() => alignSelection(mode)} className="px-1.5 py-0.5 rounded bg-slate-700/60 hover:bg-slate-600">
                  {label}
                </button>
              ))}
              <span className="opacity-30">|</span>
              <button onClick={() => distributeSelection("x")} className="px-1.5 py-0.5 rounded bg-slate-700/60 hover:bg-slate-600">توزيع أفقي</button>
              <button onClick={() => distributeSelection("y")} className="px-1.5 py-0.5 rounded bg-slate-700/60 hover:bg-slate-600">توزيع رأسي</button>

              <span className="w-px h-4 bg-slate-500/40" />
              <button onClick={rotateSelection} className="px-1.5 py-0.5 rounded bg-slate-700/60 hover:bg-slate-600" title="R">تدوير 90°</button>
              <button onClick={() => flipSelection("h")} className="px-1.5 py-0.5 rounded bg-slate-700/60 hover:bg-slate-600" title="H">قلب أفقي</button>
              <button onClick={() => flipSelection("v")} className="px-1.5 py-0.5 rounded bg-slate-700/60 hover:bg-slate-600" title="V">قلب رأسي</button>
              <button onClick={groupSelected} className="px-1.5 py-0.5 rounded bg-slate-700/60 hover:bg-slate-600" title="Ctrl+G">تجميع</button>
              <button onClick={ungroupSelected} className="px-1.5 py-0.5 rounded bg-slate-700/60 hover:bg-slate-600" title="Ctrl+Shift+G">فك التجميع</button>
              <button onClick={toggleLock} className="px-1.5 py-0.5 rounded bg-slate-700/60 hover:bg-slate-600" title="L">قفل</button>
              <button onClick={toggleHide} className="px-1.5 py-0.5 rounded bg-slate-700/60 hover:bg-slate-600">إخفاء</button>
              <button onClick={() => layerMove("front")} className="px-1.5 py-0.5 rounded bg-slate-700/60 hover:bg-slate-600">للأمام</button>
              <button onClick={() => layerMove("back")} className="px-1.5 py-0.5 rounded bg-slate-700/60 hover:bg-slate-600">للخلف</button>
              <button onClick={runAutoLayout} className="px-1.5 py-0.5 rounded bg-slate-700/60 hover:bg-slate-600">ترتيب تلقائي</button>
              <span className="flex items-center gap-1">
                شبكة
                <input
                  type="number"
                  min={5}
                  max={50}
                  step={5}
                  value={gridSize}
                  onChange={(e) => setGridSize(Math.max(5, Math.min(50, Number(e.target.value) || 10)))}
                  className="w-12 rounded bg-slate-800 border border-slate-600 px-1 text-[11px]"
                />
              </span>
            </div>
          )}

          {selectedComp && (
            <button
              onClick={() => (selectedIds.length > 1 ? deleteSelected() : deleteComponent(selectedComp.id))}
              className="px-3 py-1.5 rounded-xl text-xs font-bold bg-rose-500/15 text-rose-400 hover:bg-rose-500/25 border border-rose-500/30 transition"
            >
              حذف المحدد ({selectedIds.length})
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
              <Icon name="chevronDown" size={14} />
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

        <div className="flex items-center gap-2 max-md:overflow-x-auto max-md:flex-nowrap max-md:pb-1 max-md:-mx-1 max-md:px-1">
          <button
            onClick={() => setIsSimRunning((prev) => !prev)}
            className={`px-4 py-1.5 rounded-xl text-xs md:text-sm font-bold transition flex items-center gap-2 shadow-sm ${
              isSimRunning
                ? "bg-emerald-700 hover:bg-emerald-600 text-white"
                : "bg-slate-700 hover:bg-slate-600 text-white"
            }`}
          >
            <span><Icon name={isSimRunning ? "stop" : "play"} size={14} /> {isSimRunning ? "إيقاف المحاكاة" : "بدء المحاكاة"}</span>
          </button>

          <button
            onClick={() => setXrayOpen((prev) => !prev)}
            className={`hidden md:inline-flex items-center justify-center px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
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
            onClick={() => setImportOpen((prev) => !prev)}
            className={`hidden md:inline-flex items-center justify-center px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
              importOpen
                ? "bg-fuchsia-600 text-white border-fuchsia-500 shadow-sm"
                : darkWorkbench
                ? "bg-slate-800 border-slate-700 text-slate-300"
                : "bg-slate-100 border-slate-300 text-slate-700"
            }`}
          >
            صورة
          </button>

          <button
            onClick={() => setProjectsOpen((prev) => !prev)}
            className={`hidden md:inline-flex items-center justify-center px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
              projectsOpen
                ? "bg-teal-600 text-white border-teal-500 shadow-sm"
                : darkWorkbench
                ? "bg-slate-800 border-slate-700 text-slate-300"
                : "bg-slate-100 border-slate-300 text-slate-700"
            }`}
          >
            مشاريعي
          </button>

          <button
            onClick={() => setView3dOpen((prev) => !prev)}
            className={`hidden md:inline-flex items-center justify-center px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
              view3dOpen
                ? "bg-amber-600 text-white border-amber-500 shadow-sm"
                : darkWorkbench
                ? "bg-slate-800 border-slate-700 text-slate-300"
                : "bg-slate-100 border-slate-300 text-slate-700"
            }`}
          >
            3D
          </button>

          <button
            onClick={() => setPcbOpen((prev) => !prev)}
            className={`hidden md:inline-flex items-center justify-center px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
              pcbOpen
                ? "bg-emerald-700 text-white border-emerald-600 shadow-sm"
                : darkWorkbench
                ? "bg-slate-800 border-slate-700 text-slate-300"
                : "bg-slate-100 border-slate-300 text-slate-700"
            }`}
          >
            PCB
          </button>

          <button
            onClick={() => setCalcOpen((prev) => !prev)}
            className={`hidden md:inline-flex items-center justify-center px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
              calcOpen
                ? "bg-violet-600 text-white border-violet-500 shadow-sm"
                : darkWorkbench
                ? "bg-slate-800 border-slate-700 text-slate-300"
                : "bg-slate-100 border-slate-300 text-slate-700"
            }`}
          >
            حسابات
          </button>

          <button
            onClick={() => setPinMapOpen((prev) => !prev)}
            className={`hidden md:inline-flex items-center justify-center px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
              pinMapOpen
                ? "bg-cyan-700 text-white border-cyan-600 shadow-sm"
                : darkWorkbench
                ? "bg-slate-800 border-slate-700 text-slate-300"
                : "bg-slate-100 border-slate-300 text-slate-700"
            }`}
          >
            ربط الأطراف
          </button>

          <button
            onClick={() => setShareOpen(true)}
            className={`hidden md:inline-flex items-center justify-center px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
              darkWorkbench ? "bg-slate-800 border-slate-700 text-slate-300" : "bg-slate-100 border-slate-300 text-slate-700"
            }`}
          >
            QR مشاركة
          </button>

          <button
            onClick={() => setBoardOpen((prev) => !prev)}
            className={`hidden md:inline-flex items-center justify-center px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
              boardOpen
                ? "bg-lime-600 text-white border-lime-500 shadow-sm"
                : darkWorkbench
                ? "bg-slate-800 border-slate-700 text-slate-300"
                : "bg-slate-100 border-slate-300 text-slate-700"
            }`}
          >
            البريدة
          </button>

          <button
            onClick={() => setCustomOpen(true)}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
              darkWorkbench ? "bg-slate-800 border-slate-700 text-slate-300" : "bg-slate-100 border-slate-300 text-slate-700"
            }`}
          >
            + قطعة
          </button>

          <button
            onClick={() => setLearnOpen((prev) => !prev)}
            className={`hidden md:inline-flex items-center justify-center px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
              learnOpen
                ? "bg-indigo-600 text-white border-indigo-500 shadow-sm"
                : darkWorkbench
                ? "bg-slate-800 border-slate-700 text-slate-300"
                : "bg-slate-100 border-slate-300 text-slate-700"
            }`}
          >
            تعلّم
          </button>

          <button
            onClick={() => setIdeOpen((prev) => !prev)}
            className={`hidden md:inline-flex items-center justify-center px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
              ideOpen
                ? "bg-emerald-600 text-white border-emerald-500 shadow-sm"
                : darkWorkbench
                ? "bg-slate-800 border-slate-700 text-slate-300"
                : "bg-slate-100 border-slate-300 text-slate-700"
            }`}
          >
            IDE
          </button>

          <button
            onClick={() => setProgressOpen((prev) => !prev)}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
              progressOpen
                ? "bg-amber-500 text-slate-950 border-amber-400 shadow-sm"
                : darkWorkbench
                ? "bg-slate-800 border-slate-700 text-slate-300"
                : "bg-slate-100 border-slate-300 text-slate-700"
            }`}
          >
            تقدمي
          </button>

          <button
            onClick={() => setDiagOpen((prev) => !prev)}
            className={`hidden md:inline-flex items-center justify-center px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
              diagOpen
                ? "bg-rose-600 text-white border-rose-500 shadow-sm"
                : darkWorkbench
                ? "bg-slate-800 border-slate-700 text-slate-300"
                : "bg-slate-100 border-slate-300 text-slate-700"
            }`}
          >
            الفاحص
          </button>

          <button
            onClick={() => setTimeLabOpen((prev) => !prev)}
            className={`hidden md:inline-flex items-center justify-center px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
              timeLabOpen
                ? "bg-cyan-600 text-white border-cyan-500 shadow-sm"
                : darkWorkbench
                ? "bg-slate-800 border-slate-700 text-slate-300"
                : "bg-slate-100 border-slate-300 text-slate-700"
            }`}
          >
            مختبر الزمن
          </button>

          <select
            value={accent}
            onChange={(e) => {
              const next = e.target.value as "cyan" | "emerald" | "violet";
              setAccent(next);
              try {
                localStorage.setItem("zatouna-accent", next);
              } catch {}
            }}
            aria-label="لون الواجهة"
            title="لون الواجهة"
            className={`px-2 py-1.5 rounded-xl text-xs font-bold border ${
              darkWorkbench ? "bg-slate-800 border-slate-700 text-slate-300" : "bg-slate-100 border-slate-300 text-slate-700"
            }`}
          >
            <option value="cyan">سماوي</option>
            <option value="emerald">أخضر</option>
            <option value="violet">بنفسجي</option>
          </select>

          <button
            aria-label={muted ? "تشغيل الصوت" : "كتم الصوت"}
            title={muted ? "تشغيل الصوت" : "كتم الصوت"}
            onClick={toggleSound}
            className={`px-2.5 py-1.5 rounded-xl text-xs font-bold border transition ${
              darkWorkbench ? "bg-slate-800 border-slate-700 text-slate-300" : "bg-slate-100 border-slate-300 text-slate-700"
            }`}
          >
            <Icon name={muted ? "volumeOff" : "volume"} />
          </button>

          <button
            aria-label="تبديل الوضع الليلي"
            title="تبديل الوضع الليلي"
            onClick={() => setDarkWorkbench((prev) => !prev)}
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
          {([["تراجع", undo], ["إعادة", redo], ["+", () => setZoom((z) => Math.min(1.6, z + 0.2))], ["−", () => setZoom((z) => Math.max(0.4, z - 0.2))], ["تصدير", () => { exportFile(); showToast("تم تنزيل ملف المشروع"); }], ["لينك", () => share(false)]] as const).map(([label, run]) => (
            <button
              key={label}
              onClick={run}
              className={`px-2.5 py-1.5 border border-slate-500 ${
                label === "تصدير" || label === "لينك" ? "hidden md:inline-flex" : ""
              }`}
            >
              {label}
            </button>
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
      <Pwa />
      <div className="flex-1 flex overflow-hidden relative">
        <main
          onPointerMove={handlePointerMove}
          onPointerUp={() => {
            panRef.current = null;
            setDraggingId(null);
            setGuides([]);
          }}
          onPointerLeave={() => {
            setDraggingId(null);
            setGuides([]);
          }}
          onPointerCancel={() => setDraggingId(null)}
          onWheel={(e) => {
            if (!(e.ctrlKey || e.metaKey || e.altKey)) return;
            e.preventDefault();
            setZoom((z) => Math.min(2, Math.max(0.4, Math.round((z + (e.deltaY < 0 ? 0.1 : -0.1)) * 100) / 100)));
          }}
          onClick={() => {
            if (pendingPin) setPendingPin(null);
            if (showTemplatesMenu) setShowTemplatesMenu(false);
            if (contextMenu) setContextMenu(null);
          }}
          ref={scrollRef}
          className="flex-1 relative overflow-auto"
          onPointerDown={(e) => {
            if (e.button !== 1 && !(e.button === 0 && e.altKey)) return;
            e.preventDefault();
            const el = scrollRef.current;
            if (!el) return;
            panRef.current = { x: e.clientX, y: e.clientY, left: el.scrollLeft, top: el.scrollTop };
          }}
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

          {bgImage && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={bgImage}
              alt=""
              aria-hidden="true"
              className="absolute inset-0 w-full h-full object-contain pointer-events-none z-0"
              style={{ opacity: bgOpacity }}
            />
          )}
          <div dir="ltr" className="absolute inset-0 overflow-auto">
          <div ref={canvasRef} dir="rtl" className="relative" style={{ width: 1000, height: 650, zoom }}>
          <svg className="absolute inset-0 w-full h-full pointer-events-none z-10">
            {wires.map((w) => {
              const p1 = getPinPosition(w.fromCompId, w.fromPinId);
              const p2 = getPinPosition(w.toCompId, w.toPinId);
              const obstacles = components
                .filter((c) => !c.hidden && c.id !== w.fromCompId && c.id !== w.toCompId)
                .map((c) => {
                  const spec = COMPONENT_CATALOG[c.kind];
                  return { x: c.x, y: c.y, width: spec.width, height: spec.height };
                });
              const pts = routeWire(p1, p2, obstacles);
              const pathData = pts.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x} ${p.y}`).join(" ");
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

          {components.filter((c) => !c.hidden).map((comp) => {
            const spec = COMPONENT_CATALOG[comp.kind];
            const sim = simResults[comp.id];
            const isSelected = selectedIds.includes(comp.id);
            const locked = !!comp.locked;

            return (
              <div
                key={comp.id}
                onContextMenu={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  selectOnly(comp.id);
                  const rect = canvasRef.current?.getBoundingClientRect();
                  setContextMenu({
                    x: e.clientX - (rect?.left ?? 0),
                    y: e.clientY - (rect?.top ?? 0),
                    compId: comp.id,
                  });
                }}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  if (readOnly || comp.locked) return;
                  if (e.shiftKey) toggleSelect(comp.id);
                  else selectOnly(comp.id);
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
                  transform: `rotate(${comp.rotation ?? 0}deg) scaleX(${comp.flippedH ? -1 : 1}) scaleY(${comp.flippedV ? -1 : 1})`,
                }}
                className={`absolute touch-none z-20 rounded-2xl transition-shadow ${locked ? "cursor-not-allowed" : "cursor-grab active:cursor-grabbing"} ${
                  isSelected
                    ? `ring-2 ${accentRing} bg-cyan-400/5 shadow-xl`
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
                      aria-label={`${spec.nameAr} — ${pin.label} (${pin.description})`}
                      title={`${spec.nameAr} — ${pin.label}`}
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
                          <span className="opacity-60 text-[10px]">{describePin(selectedComp.kind, p)}</span>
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
                    <a
                      href={datasheetFor(selectedSpec).href}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-cyan-300 underline decoration-dotted"
                    >
                      <Icon name="file" size={13} /> {datasheetFor(selectedSpec).label}
                    </a>
                    {spiPins(selectedSpec.kind).length > 0 && (
                      <div className="text-[10.5px] opacity-80">
                        SPI: {spiPins(selectedSpec.kind).map((p) => `${p.pinId}(${p.role.toUpperCase()})`).join(" · ")}
                      </div>
                    )}
                    {analogOutputPins(selectedSpec.kind).length > 0 && (
                      <div className="text-[10.5px] opacity-80">
                        مخارج تناظرية:{" "}
                        {analogOutputPins(selectedSpec.kind)
                          .slice(0, 8)
                          .map((p) => `${p.pinId}${p.dac ? " (DAC)" : ""}`)
                          .join(" · ")}
                        {analogOutputPins(selectedSpec.kind).every((p) => !p.dac) ? " — عبر PWM" : ""}
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <div className="text-center text-xs opacity-60 py-8">
                  اضغط على أي قطعة في اللوحة لعرض تفاصيلها.
                </div>
              )}
            </div>
          )}
          {components.length > 0 && (
            <div
              className={`hidden md:block absolute bottom-3 left-3 z-20 rounded-lg border overflow-hidden ${
                darkWorkbench ? "border-slate-700 bg-slate-900/80" : "border-slate-300 bg-white/85"
              }`}
              style={{ width: 150, height: 100 }}
            >
              <svg viewBox="0 0 1000 650" width={150} height={100}>
                {components.filter((c) => !c.hidden).map((c) => {
                  const spec = COMPONENT_CATALOG[c.kind];
                  const isSel = selectedIds.includes(c.id);
                  return (
                    <rect
                      key={c.id}
                      x={c.x}
                      y={c.y}
                      width={spec.width}
                      height={spec.height}
                      rx={6}
                      fill={isSel ? "#22d3ee" : darkWorkbench ? "#475569" : "#94a3b8"}
                      opacity={isSel ? 0.95 : 0.75}
                    />
                  );
                })}
              </svg>
              <span className="absolute bottom-0 right-1 text-[9px] opacity-60">خريطة</span>
            </div>
          )}
          {components.length === 0 && (
            <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 text-center pointer-events-none">
              <span className="opacity-70"><Icon name="plug" size={40} /></span>
              <div className="text-sm font-extrabold opacity-80">اللوحة فاضية</div>
              <div className="text-xs opacity-60 max-w-xs">
                اختار قطعة من المكتبة على اليمين، أو ابدأ من «تجارب جاهزة».
              </div>
            </div>
          )}

          {!analysis.ok && components.length > 0 && (
            <div className="absolute top-3 left-1/2 -translate-x-1/2 z-30 rounded-xl bg-rose-600/90 text-white text-[11px] font-bold px-3 py-1.5 shadow-lg max-w-[80%]">
              <Icon name="warning" size={14} /> الدائرة غير قابلة للحل: {analysis.reason ?? "تحقق من الأرضي والمصادر المتوازية"}
            </div>
          )}

          {toast && (
            <div role="status" aria-live="polite" className="absolute bottom-4 left-1/2 -translate-x-1/2 z-40 rounded-xl bg-slate-900/95 text-emerald-300 border border-emerald-500/40 px-3 py-1.5 text-[11px] font-bold shadow-xl">
              {toast}
            </div>
          )}

          {contextMenu && (
            <div
              className={`absolute z-40 w-40 rounded-xl border shadow-2xl p-1 text-[11px] ${
                darkWorkbench ? "bg-slate-900 border-slate-700 text-slate-100" : "bg-white border-slate-200 text-slate-800"
              }`}
              style={{ left: contextMenu.x, top: contextMenu.y }}
              onClick={(e) => e.stopPropagation()}
            >
              {[
                ["نسخة", () => { duplicateSelected(); setContextMenu(null); showToast("اتعملت نسخة"); }],
                ["حذف", () => { deleteSelected(); setContextMenu(null); showToast("اتحذف"); }],
                ["إلغاء التحديد", () => { selectOnly(null); setContextMenu(null); }],
              ].map(([label, run]) => (
                <button
                  key={label as string}
                  onClick={run as () => void}
                  className="w-full text-right px-2 py-1 rounded-lg hover:bg-cyan-600/20"
                >
                  {label as string}
                </button>
              ))}
            </div>
          )}

          {faultFocus?.location && (
            <div
              className="absolute z-30 pointer-events-none"
              style={{ left: faultFocus.location.x - 14, top: faultFocus.location.y - 14 }}
            >
              <span className="block w-7 h-7 rounded-full border-2 border-rose-500 bg-rose-500/25 animate-ping" />
              <span className="absolute inset-0 m-auto block w-2 h-2 rounded-full bg-rose-500" />
            </div>
          )}
          {guides.map((g, i) =>
            g.axis === "x" ? (
              <div
                key={`gx${i}`}
                className="absolute top-0 bottom-0 z-10 pointer-events-none"
                style={{ left: g.position, width: 1, background: g.kind === "center" ? "#22d3ee" : "#f472b6", opacity: 0.8 }}
              />
            ) : (
              <div
                key={`gy${i}`}
                className="absolute left-0 right-0 z-10 pointer-events-none"
                style={{ top: g.position, height: 1, background: g.kind === "center" ? "#22d3ee" : "#f472b6", opacity: 0.8 }}
              />
            )
          )}
          <SharedSvgDefs />
          {calcOpen && (
            <div className={`absolute inset-0 z-50 overflow-y-auto p-4 ${darkWorkbench ? "bg-slate-950/95 text-slate-100" : "bg-white/95 text-slate-800"}`}>
              <div className="flex justify-end">
                <button onClick={() => setCalcOpen(false)} className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-rose-600 text-white">
                  إغلاق
                </button>
              </div>
              <CalcPanel />
            </div>
          )}
          {pinMapOpen && (
            <PinMapPanel
              image={bgImage}
              components={components}
              wires={wires}
              points={pinPoints}
              dark={darkWorkbench}
              onChange={setPinPoints}
              onWires={(created) => {
                setWires((prev) => [...prev, ...created]);
                showToast(`اتعملت ${created.length} سلك من الصورة`);
              }}
              onClose={() => setPinMapOpen(false)}
            />
          )}
          {shareOpen && (
            <SharePanel
              components={components}
              wires={wires}
              dark={darkWorkbench}
              onClose={() => setShareOpen(false)}
            />
          )}
          {boardOpen && effectiveBoards[0] && (
            <BreadboardPanel
              components={components}
              wiring={effectiveBoards[0]}
              selectedComp={components.find((c) => c.id === selectedCompId) ?? null}
              dark={darkWorkbench}
              onChange={(next) =>
                setBoardWiring((prev) => {
                  const others = prev.filter((w) => w.boardCompId !== next.boardCompId);
                  return [...others, next];
                })
              }
              onClose={() => setBoardOpen(false)}
            />
          )}
          {boardOpen && !effectiveBoards[0] && (
            <div className="absolute inset-0 z-50 flex items-center justify-center bg-slate-950/80">
              <div className="rounded-2xl bg-slate-900 border border-slate-700 p-5 text-center space-y-3 text-slate-100">
                <div className="text-sm font-bold">مافيش بريدة في المشروع</div>
                <div className="text-[11px] opacity-70">ضيف بريدة، وبعدها تقدر تركّب القطع فيها وتوصلها بأسلاك.</div>
                <div className="flex gap-2 justify-center">
                  <button
                    onClick={() => {
                      const id = `bb${Date.now().toString(36)}`;
                      setComponents((prev) => [
                        ...prev,
                        { id, kind: "breadboard", x: 220, y: 220, isOn: true, sliderValue: 50 },
                      ]);
                      setBoardWiring((prev) => [...prev, { boardCompId: id, kind: "breadboard_400", placements: [], jumpers: [] }]);
                    }}
                    className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-[11px] font-bold"
                  >
                    ضيف بريدة
                  </button>
                  <button onClick={() => setBoardOpen(false)} className="px-3 py-1.5 rounded-xl bg-rose-600 text-white text-[11px] font-bold">إغلاق</button>
                </div>
              </div>
            </div>
          )}
          {customOpen && (
            <CustomParts
              dark={darkWorkbench}
              onClose={() => setCustomOpen(false)}
              onSave={(part: CustomPart) => {
                const all = [...loadCustomParts(), part];
                saveCustomParts(all);
                registerCustomParts([part]);
                setCustomVersion((v) => v + 1);
                setCustomOpen(false);
                showToast(`اتضافت «${part.nameAr}» للمكتبة`);
              }}
            />
          )}
          {pcbOpen && (
            <PcbPanel
              components={components}
              wires={wires}
              dark={darkWorkbench}
              onClose={() => setPcbOpen(false)}
            />
          )}
          {view3dOpen && (
            <View3D
              components={components}
              wires={wires}
              dark={darkWorkbench}
              onClose={() => setView3dOpen(false)}
            />
          )}
          {importOpen && (
            <ImageImport
              image={bgImage}
              opacity={bgOpacity}
              dark={darkWorkbench}
              onImage={setBgImage}
              onOpacity={setBgOpacity}
              onClose={() => setImportOpen(false)}
            />
          )}
          {projectsOpen && (
            <ProjectsPanel
              components={components}
              wires={wires}
              dark={darkWorkbench}
              onLoad={(loadedComponents, loadedWires) => {
                setComponents(loadedComponents);
                setWires(loadedWires);
                selectOnly(loadedComponents[0]?.id ?? null);
              }}
              onClose={() => setProjectsOpen(false)}
            />
          )}
          {learnOpen && (
            <LearnPanel
              components={components}
              wires={wires}
              boards={effectiveBoards}
              dark={darkWorkbench}
              onClose={() => setLearnOpen(false)}
            />
          )}
          {ideOpen && (
            <ArduinoIDE
              components={components}
              wires={wires}
              dark={darkWorkbench}
              onClose={() => setIdeOpen(false)}
            />
          )}
          {progressOpen && <ProgressPanel onClose={() => setProgressOpen(false)} />}
          {diagOpen && (
            <DiagPanel
              components={components}
              wires={wires}
              dark={darkWorkbench}
              onFocus={(fault) => setFaultFocus(fault)}
              onClose={() => setDiagOpen(false)}
            />
          )}
          {timeLabOpen && (
            <TimeLab
              components={components}
              wires={wires}
              dark={darkWorkbench}
              onClose={() => setTimeLabOpen(false)}
            />
          )}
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
              aria-label="ابحث في مكتبة القطع"
              className={`w-full px-3 py-1.5 rounded-xl text-xs border outline-none transition ${
                darkWorkbench
                  ? "bg-slate-950 border-slate-700 focus:border-cyan-400"
                  : "bg-slate-50 border-slate-200 focus:border-blue-500"
              }`}
            />

            <div className="flex items-center gap-1">
              <button
                onClick={() => setOnlyFavorites((v) => !v)}
                className={`px-2 py-1 rounded-lg text-[10px] font-bold transition ${
                  onlyFavorites ? "bg-amber-500 text-slate-950" : darkWorkbench ? "bg-slate-800 text-slate-300" : "bg-slate-100 text-slate-600"
                }`}
              >
                <Icon name="star" size={11} filled={onlyFavorites} /> المفضلة ({favorites.length})
              </button>
            </div>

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
              <div
                key={spec.kind}
                className={`relative p-2 rounded-2xl border transition flex flex-col items-center justify-between text-center group hover:shadow-lg ${
                  darkWorkbench
                    ? "bg-slate-950/80 border-slate-800 hover:border-cyan-400"
                    : "bg-slate-50/80 border-slate-200 hover:border-blue-500 hover:bg-white"
                }`}
              >
                {/* the whole card is the add action, as a sibling of the favourite button */}
                <button
                  onClick={() => addComponent(spec.kind)}
                  aria-label={`أضف ${spec.nameAr} إلى اللوحة`}
                  className="absolute inset-0 z-0 rounded-2xl"
                />
                <div className="pointer-events-none relative z-10 w-full h-20 flex items-center justify-center overflow-hidden">
                  <div className="transform scale-[0.43] origin-center group-hover:scale-[0.5] transition-transform">
                    <ComponentGraphic kind={spec.kind} />
                  </div>
                </div>
                <div className="relative z-10 w-full pt-1 border-t border-slate-800/40 flex items-center justify-between gap-1">
                  <div className="min-w-0 text-right pointer-events-none">
                    <div className="text-[11px] font-extrabold leading-tight truncate">{spec.nameAr}</div>
                    <div className="text-[9px] opacity-60 truncate">{spec.nameEn}</div>
                  </div>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleFavorite(spec.kind);
                    }}
                    className={`text-sm ${favorites.includes(spec.kind) ? "text-amber-400" : "opacity-30"}`}
                    aria-label={`${favorites.includes(spec.kind) ? "شيل" : "ضيف"} ${spec.nameAr} من المفضلة`}
                  >
                    <Icon name="star" size={15} filled={favorites.includes(spec.kind)} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </aside>
        )}
      </div>
      <Tools
        target={canvasRef}
        components={components}
        wires={wires}
        parts={components.map((c) => ({ kind: c.kind, name: COMPONENT_CATALOG[c.kind].nameAr }))}
      />
      <Room
        components={components}
        wires={wires}
        setComponents={setComponents}
        setWires={setWires}
        draggingId={draggingId}
        onRoleChange={(canEdit) => setReadOnly(!canEdit)}
        isValid={(c) => {
          const p = c as PlacedComponent;
          return !!p && Object.hasOwn(COMPONENT_CATALOG, p.kind) && Number.isFinite(p.x) && Number.isFinite(p.y);
        }}
      />
      {welcomeOpen && <Welcome onStart={closeWelcome} />}
    </div>
  );
}