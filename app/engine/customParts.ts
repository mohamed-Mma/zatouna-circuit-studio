// ==========================================
// Custom parts — مكونات مخصصة
// User-defined parts live in localStorage, are registered into the catalog at
// startup and get a generic engine model, so they work on the canvas, in the
// simulation, in the 3D view and on the PCB like any built-in part.
// ==========================================

import { COMPONENT_CATALOG, type ComponentKind, type ComponentSpec, type PinDef } from "../data/catalog";

const KEY = "zatouna-custom-parts-v1";

export interface CustomPinInput {
  id: string;
  label: string;
  type: "power" | "ground" | "signal" | "passive";
}

export interface CustomPart {
  kind: string;
  nameEn: string;
  nameAr: string;
  category: ComponentSpec["category"];
  width: number;
  height: number;
  pins: CustomPinInput[];
}

export function makeCustomKind(nameEn: string): string {
  const slug = nameEn
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 24);
  return `custom_${slug || "part"}`;
}

/** Lay the pins out along the bottom edge, evenly spaced. */
export function pinGeometry(part: CustomPart): PinDef[] {
  const n = Math.max(1, part.pins.length);
  return part.pins.map((pin, i) => ({
    id: pin.id,
    label: pin.label,
    description: pin.label,
    x: Math.round((part.width * (i + 1)) / (n + 1)),
    y: part.height - 10,
    type: pin.type,
    ...(pin.type === "power" ? { voltage: 5 } : pin.type === "ground" ? { voltage: 0 } : {}),
  }));
}

export function specFor(part: CustomPart): ComponentSpec {
  return {
    kind: part.kind as ComponentKind,
    nameAr: part.nameAr,
    nameEn: part.nameEn,
    category: part.category,
    width: part.width,
    height: part.height,
    pins: pinGeometry(part),
    xrayTitle: part.nameAr,
    xrayDescription: "قطعة من تصميم المستخدم.",
    xraySpecs: [
      { label: "الأطراف", value: String(part.pins.length) },
      { label: "المقاس", value: `${part.width}×${part.height}` },
    ],
    internalLayers: ["لوحة المستخدم"],
  };
}

export function loadCustomParts(): CustomPart[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as CustomPart[];
    return Array.isArray(parsed) ? parsed.filter((p) => p && typeof p.kind === "string" && Array.isArray(p.pins)) : [];
  } catch {
    return [];
  }
}

export function saveCustomParts(parts: CustomPart[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(parts));
  } catch {
    // storage full or blocked: the part still works for this session
  }
}

/** Register saved parts into the catalog so every view can use them. */
export function registerCustomParts(parts: CustomPart[]): number {
  let added = 0;
  for (const part of parts) {
    if (!part.kind || COMPONENT_CATALOG[part.kind as ComponentKind]) continue;
    COMPONENT_CATALOG[part.kind as ComponentKind] = specFor(part);
    added++;
  }
  return added;
}

export function validatePart(part: CustomPart): string | null {
  if (!part.nameEn.trim()) return "الاسم بالإنجليزي مطلوب";
  if (part.width < 40 || part.width > 400) return "العرض لازم بين 40 و400";
  if (part.height < 40 || part.height > 400) return "الارتفاع لازم بين 40 و400";
  if (part.pins.length < 2) return "لازم طرفين على الأقل";
  const ids = new Set(part.pins.map((p) => p.id.trim()));
  if (ids.size !== part.pins.length) return "في أطراف بنفس المعرف";
  if (part.pins.some((p) => !p.id.trim())) return "كل طرف لازم يكون له معرف";
  if (!part.pins.some((p) => p.type === "power") || !part.pins.some((p) => p.type === "ground"))
    return "لازم طرف طاقة وطرف أرضي عشان يشتغل في المحاكاة";
  return null;
}
