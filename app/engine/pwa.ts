// ==========================================
// PWA helpers — التشغيل بدون إنترنت
// Pure helpers around install state, cache naming and storage size,
// so the offline UI is testable without a browser.
// ==========================================

export const CACHE_NAME = "zatouna-v3";

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const index = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  const value = bytes / 1024 ** index;
  return `${value.toFixed(value >= 10 || index === 0 ? 0 : 1)} ${units[index]}`;
}

/** Chrome fires beforeinstallprompt; keep it and show our own button. */
export interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export function isStandalone(win: { matchMedia?: (q: string) => { matches: boolean } }): boolean {
  try {
    return win.matchMedia?.("(display-mode: standalone)").matches ?? false;
  } catch {
    return false;
  }
}

export function storageReport(estimate?: { usage?: number; quota?: number }): {
  usage: number;
  quota: number;
  percent: number;
  text: string;
} {
  const usage = estimate?.usage ?? 0;
  const quota = estimate?.quota ?? 0;
  const percent = quota > 0 ? Math.round((usage / quota) * 100) : 0;
  return { usage, quota, percent, text: `${formatBytes(usage)} من ${formatBytes(quota)}` };
}

/** Update state machine for the service worker. */
export type UpdateState = "idle" | "checking" | "ready" | "applied" | "error";

export function nextUpdateState(current: UpdateState, event: "check" | "found" | "apply" | "fail"): UpdateState {
  if (event === "fail") return "error";
  if (event === "check") return "checking";
  if (event === "found" && current === "checking") return "ready";
  if (event === "apply" && current === "ready") return "applied";
  return current;
}

export const OFFLINE_MESSAGE = "أنت أوفلاين — المشروع المحفوظ والمحاكاة شغالين، بس الأدوات اللي محتاجة إنترنت (زي محرر Monaco) ممكن تتأخر.";
