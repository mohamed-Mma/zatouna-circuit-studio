"use client";

// ==========================================
// 3D Viewer — العارض ثلاثي الأبعاد
// Renders the current project in three.js with real component dimensions (mm).
// Orbit = rotate, wheel = zoom, right-drag = pan. Exports the scene as .glb.
// ==========================================

import { useCallback, useEffect, useRef, useState } from "react";
import type * as ThreeNS from "three";
import { COMPONENT_CATALOG, type PlacedComponent, type Wire } from "../../data/catalog";
import { MM_PER_PX, dimsOf, worldFromCanvas } from "../../engine/dims3d";

type Props = {
  components: PlacedComponent[];
  wires: Wire[];
  dark: boolean;
  onClose: () => void;
};

type View = "iso" | "top" | "front" | "reset";

const CATEGORY_COLOR: Record<string, number> = {
  power: 0xb45309,
  mcu: 0x0f766e,
  sensor: 0x1d4ed8,
  output: 0xb91c1c,
  control: 0x475569,
};

const VIEW_POS: Record<View, [number, number, number]> = {
  iso: [120, 110, 150],
  top: [0, 240, 0.01],
  front: [0, 40, 240],
  reset: [120, 110, 150],
};

export default function View3D({ components, wires, dark, onClose }: Props) {
  const hostRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<unknown>(null);
  const cameraRef = useRef<unknown>(null);
  const controlsRef = useRef<{ target: { set: (x: number, y: number, z: number) => void }; update: () => void } | null>(null);
  const rendererRef = useRef<unknown>(null);
  const [showWires, setShowWires] = useState(true);
  const [showLabels, setShowLabels] = useState(true);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [view, setView] = useState<View>("iso");

  // ---------- scene build ----------
  useEffect(() => {
    let disposed = false;
    let raf = 0;
    const host = hostRef.current;
    if (!host) return;

    (async () => {
      const THREE = await import("three");
      const { OrbitControls } = await import("three/examples/jsm/controls/OrbitControls.js");
      if (disposed || !hostRef.current) return;

      const width = host.clientWidth || 640;
      const height = host.clientHeight || 420;

      const scene = new THREE.Scene();
      scene.background = new THREE.Color(dark ? 0x0b1220 : 0xeef2f7);

      const camera = new THREE.PerspectiveCamera(45, width / height, 1, 4000);
      const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.setSize(width, height);
      renderer.shadowMap.enabled = true;
      host.replaceChildren(renderer.domElement);

      const controls = new OrbitControls(camera, renderer.domElement);
      controls.enableDamping = true;
      controls.dampingFactor = 0.08;
      controls.minDistance = 15;
      controls.maxDistance = 1200;
      controls.maxPolarAngle = Math.PI / 2.02;
      controlsRef.current = controls as unknown as typeof controlsRef.current;

      scene.add(new THREE.HemisphereLight(0xffffff, 0x334155, 1.15));
      const key = new THREE.DirectionalLight(0xffffff, 1.5);
      key.position.set(90, 160, 70);
      key.castShadow = true;
      key.shadow.mapSize.set(1024, 1024);
      scene.add(key);

      // world bounds so the board fits the project
      const pts = components.map((c) => worldFromCanvas(c));
      const minX = pts.length ? Math.min(...pts.map((p) => p.x)) - 30 : -60;
      const maxX = pts.length ? Math.max(...pts.map((p) => p.x)) + 30 : 60;
      const minZ = pts.length ? Math.min(...pts.map((p) => p.z)) - 30 : -45;
      const maxZ = pts.length ? Math.max(...pts.map((p) => p.z)) + 30 : 45;
      const cx = (minX + maxX) / 2;
      const cz = (minZ + maxZ) / 2;
      const spanX = Math.max(maxX - minX, 40);
      const spanZ = Math.max(maxZ - minZ, 40);

      // substrate: PCB-coloured slab sized to the project
      const board = new THREE.Mesh(
        new THREE.BoxGeometry(spanX, 1.6, spanZ),
        new THREE.MeshStandardMaterial({ color: dark ? 0x14532d : 0x1d7a4d, roughness: 0.85 })
      );
      board.position.set(cx, -0.8, cz);
      board.receiveShadow = true;
      scene.add(board);

      const grid = new THREE.GridHelper(Math.max(spanX, spanZ), Math.max(8, Math.round(Math.max(spanX, spanZ) / 2.54)), 0x0f172a, 0x0f172a);
      grid.position.set(cx, 0.02, cz);
      (grid.material as { opacity: number; transparent: boolean }).opacity = 0.12;
      (grid.material as { opacity: number; transparent: boolean }).transparent = true;
      scene.add(grid);

      // component bodies
      for (const comp of components) {
        if (comp.hidden) continue;
        const spec = COMPONENT_CATALOG[comp.kind];
        const dims = dimsOf(comp.kind);
        const at = worldFromCanvas(comp);
        const mesh = new THREE.Mesh(
          new THREE.BoxGeometry(dims.w, dims.h, dims.d),
          new THREE.MeshStandardMaterial({
            color: CATEGORY_COLOR[spec.category] ?? 0x64748b,
            roughness: 0.55,
            metalness: 0.15,
          })
        );
        mesh.position.set(at.x, dims.h / 2, at.z);
        mesh.rotation.y = ((comp.rotation ?? 0) * Math.PI) / 180;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.name = `${comp.id}:${comp.kind}`;
        scene.add(mesh);

        const edges = new THREE.LineSegments(
          new THREE.EdgesGeometry(mesh.geometry),
          new THREE.LineBasicMaterial({ color: 0x0f172a, transparent: true, opacity: 0.55 })
        );
        edges.position.copy(mesh.position);
        edges.rotation.copy(mesh.rotation);
        scene.add(edges);
      }

      // wires as tubes from pin to pin, lifted so they read above the parts
      if (showWires) {
        const byId = new Map(components.map((c) => [c.id, c]));
        for (const w of wires) {
          const a = byId.get(w.fromCompId);
          const b = byId.get(w.toCompId);
          if (!a || !b) continue;
          const specA = COMPONENT_CATALOG[a.kind];
          const specB = COMPONENT_CATALOG[b.kind];
          const pinA = specA.pins.find((p) => p.id === w.fromPinId);
          const pinB = specB.pins.find((p) => p.id === w.toPinId);
          if (!pinA || !pinB) continue;
          const p1 = worldFromCanvas(a, pinA);
          const p2 = worldFromCanvas(b, pinB);
          const y1 = dimsOf(a.kind).h + 1.5;
          const y2 = dimsOf(b.kind).h + 1.5;
          const lift = Math.max(8, Math.hypot(p2.x - p1.x, p2.z - p1.z) * 0.25);
          const curve = new THREE.QuadraticBezierCurve3(
            new THREE.Vector3(p1.x, y1, p1.z),
            new THREE.Vector3((p1.x + p2.x) / 2, Math.max(y1, y2) + lift, (p1.z + p2.z) / 2),
            new THREE.Vector3(p2.x, y2, p2.z)
          );
          const tube = new THREE.Mesh(
            new THREE.TubeGeometry(curve, 24, 0.7, 8, false),
            new THREE.MeshStandardMaterial({ color: new THREE.Color(w.color || "#ef4444"), roughness: 0.4 })
          );
          tube.castShadow = true;
          scene.add(tube);
        }
      }

      // framing
      const radius = Math.max(spanX, spanZ) * 1.35;
      const pos = VIEW_POS[view];
      camera.position.set(cx + pos[0] * (radius / 150), pos[1] * (radius / 150) + 20, cz + pos[2] * (radius / 150));
      controls.target.set(cx, 0, cz);
      camera.lookAt(cx, 0, cz);
      controls.update();

      sceneRef.current = scene;
      cameraRef.current = camera;
      rendererRef.current = renderer;

      const animate = () => {
        raf = requestAnimationFrame(animate);
        controls.update();
        renderer.render(scene, camera);
      };
      animate();

      const onResize = () => {
        if (!hostRef.current) return;
        const w = hostRef.current.clientWidth || width;
        const h = hostRef.current.clientHeight || height;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      };
      window.addEventListener("resize", onResize);

      return () => window.removeEventListener("resize", onResize);
    })();

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      const renderer = rendererRef.current as { dispose: () => void; domElement: HTMLCanvasElement } | null;
      if (renderer) {
        renderer.dispose();
        renderer.domElement.remove();
      }
      sceneRef.current = null;
      rendererRef.current = null;
    };
  }, [components, wires, dark, showWires, view]);

  const jumpTo = useCallback((v: View) => setView(v === "reset" ? "iso" : v), []);

  const exportGlb = useCallback(async () => {
    const scene = sceneRef.current;
    if (!scene) return;
    setBusy(true);
    setStatus("");
    try {
      const { GLTFExporter } = await import("three/examples/jsm/exporters/GLTFExporter.js");
      const exporter = new GLTFExporter();
      const sceneObj = scene as ThreeNS.Scene;
      const glb = await new Promise<ArrayBuffer>((resolve, reject) => {
        exporter.parse(
          sceneObj,
          (out) => resolve(out as ArrayBuffer),
          (err) => reject(err),
          { binary: true }
        );
      });
      const blob = new Blob([glb], { type: "model/gltf-binary" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `zatouna-3d-${new Date().toISOString().slice(0, 10)}.glb`;
      a.click();
      URL.revokeObjectURL(url);
      setStatus(`تم تصدير ملف GLB (${(glb.byteLength / 1024).toFixed(0)} كيلوبايت)`);
    } catch (err) {
      setStatus(`فشل التصدير: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setBusy(false);
    }
  }, []);

  const legend = Array.from(new Set(components.map((c) => c.kind))).slice(0, 8);

  return (
    <div
      className={`absolute inset-0 z-50 flex flex-col ${
        dark ? "bg-slate-950/95 text-slate-100" : "bg-white/95 text-slate-800"
      }`}
    >
      <div className={`flex flex-wrap items-center gap-2 px-3 py-2 border-b ${dark ? "border-slate-800" : "border-slate-200"}`}>
        <span className="text-sm font-bold">عرض ثلاثي الأبعاد</span>
        <span className={`text-[11px] ${dark ? "text-slate-400" : "text-slate-500"}`}>
          أبعاد حقيقية بالمليمتر · {components.length} مكوّن · {wires.length} سلك
        </span>
        <div className="flex-1" />
        {(["iso", "top", "front"] as View[]).map((v) => (
          <button
            key={v}
            onClick={() => jumpTo(v)}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition ${
              view === v
                ? "bg-teal-600 text-white border-teal-500"
                : dark
                ? "bg-slate-800 border-slate-700 text-slate-300"
                : "bg-slate-100 border-slate-300 text-slate-700"
            }`}
          >
            {v === "iso" ? "متساوي القياس" : v === "top" ? "علوي" : "أمامي"}
          </button>
        ))}
        <button
          onClick={() => setShowWires((p) => !p)}
          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border ${
            showWires ? "bg-sky-600 text-white border-sky-500" : dark ? "bg-slate-800 border-slate-700 text-slate-300" : "bg-slate-100 border-slate-300 text-slate-700"
          }`}
        >
          الأسلاك
        </button>
        <button
          onClick={() => setShowLabels((p) => !p)}
          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border ${
            showLabels ? "bg-indigo-600 text-white border-indigo-500" : dark ? "bg-slate-800 border-slate-700 text-slate-300" : "bg-slate-100 border-slate-300 text-slate-700"
          }`}
        >
          الأسماء
        </button>
        <button
          onClick={exportGlb}
          disabled={busy}
          className="px-2.5 py-1 rounded-lg text-[11px] font-bold border bg-emerald-600 text-white border-emerald-500 disabled:opacity-50"
        >
          {busy ? "جاري التصدير…" : "تصدير GLB"}
        </button>
        <button onClick={onClose} className="px-2.5 py-1 rounded-lg text-[11px] font-bold border bg-rose-600 text-white border-rose-500">
          إغلاق
        </button>
      </div>

      <div ref={hostRef} className="relative flex-1 min-h-[260px] cursor-grab active:cursor-grabbing" />

      {showLabels && legend.length > 0 && (
        <div className={`flex flex-wrap gap-2 px-3 py-2 border-t text-[11px] ${dark ? "border-slate-800 text-slate-300" : "border-slate-200 text-slate-600"}`}>
          {legend.map((kind) => {
            const d = dimsOf(kind);
            return (
              <span key={kind} className="px-2 py-0.5 rounded-md bg-slate-500/10">
                {COMPONENT_CATALOG[kind].nameAr} · {d.w}×{d.d}×{d.h} مم
              </span>
            );
          })}
          <span className={`${dark ? "text-slate-500" : "text-slate-400"}`}>مقياس الرسم {MM_PER_PX} مم/بكسل</span>
        </div>
      )}

      <div className={`px-3 py-1 text-[11px] ${dark ? "text-slate-400" : "text-slate-500"}`}>
        اسحب بالزر الأيسر للتدوير · عجلة الفأرة للتقريب · الزر الأيمن للتحريك{status ? ` · ${status}` : ""}
      </div>
    </div>
  );
}
