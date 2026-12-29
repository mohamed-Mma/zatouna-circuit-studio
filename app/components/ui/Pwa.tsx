"use client";

import { useEffect, useState } from "react";
import {
  CACHE_NAME,
  formatBytes,
  isStandalone,
  nextUpdateState,
  OFFLINE_MESSAGE,
  storageReport,
  type InstallPromptEvent,
  type UpdateState,
} from "../../engine/pwa";
import Icon from "./Icons";

/** Registers the service worker and shows install / offline / update state. */
export default function Pwa() {
  const [online, setOnline] = useState(true);
  const [installEvent, setInstallEvent] = useState<InstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [update, setUpdate] = useState<UpdateState>("idle");
  const [storage, setStorage] = useState({ usage: 0, quota: 0, percent: 0, text: "" });
  const [open, setOpen] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setOnline(navigator.onLine);
    setInstalled(isStandalone(window));

    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);

    const onPrompt = (event: Event) => {
      event.preventDefault();
      setInstallEvent(event as InstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);

    let registration: ServiceWorkerRegistration | null = null;
    let worker: ServiceWorker | null = null;
    const onUpdateFound = () => {
      worker = registration?.installing ?? null;
      worker?.addEventListener("statechange", onStateChange);
    };
    const onStateChange = () => {
      if (worker?.state === "installed" && navigator.serviceWorker.controller) {
        setUpdate((state) => nextUpdateState(state === "idle" ? "checking" : state, "found"));
      }
    };

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker
        .register(new URL("sw.js", document.baseURI).toString())
        .then((reg) => {
          registration = reg;
          if (reg.waiting) setUpdate((state) => nextUpdateState(state, "found"));
          reg.addEventListener("updatefound", onUpdateFound);
        })
        .catch(() => setUpdate("error"));
    }

    navigator.storage?.estimate?.().then((estimate) => setStorage(storageReport(estimate)));

    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("beforeinstallprompt", onPrompt);
      registration?.removeEventListener("updatefound", onUpdateFound);
      worker?.removeEventListener("statechange", onStateChange);
    };
  }, []);

  const install = async () => {
    if (!installEvent) return;
    await installEvent.prompt();
    const choice = await installEvent.userChoice;
    if (choice.outcome === "accepted") setInstalled(true);
    setInstallEvent(null);
  };

  const applyUpdate = () => {
    navigator.serviceWorker?.controller?.postMessage("skip-waiting");
    setUpdate((state) => nextUpdateState(state, "apply"));
    window.location.reload();
  };

  const clearCache = async () => {
    navigator.serviceWorker?.controller?.postMessage("clear-cache");
    if ("caches" in window) {
      const keys = await caches.keys();
      await Promise.all(keys.map((key) => caches.delete(key)));
    }
    const estimate = await navigator.storage?.estimate?.();
    setStorage(storageReport(estimate));
  };

  return (
    <div className="fixed bottom-4 left-4 z-50 flex flex-col items-start gap-2 text-xs">
      {!online && (
        <div className="rounded-xl bg-amber-500 text-slate-950 px-3 py-1 font-bold shadow-lg max-w-xs">
          <Icon name="warning" size={14} /> {OFFLINE_MESSAGE}
        </div>
      )}

      <div className="flex items-center gap-1">
        <button
          onClick={() => setOpen((value) => !value)}
          className="rounded-xl bg-slate-900/90 text-slate-200 border border-slate-700 px-2.5 py-1 font-bold shadow"
          title="التطبيق والأوفلاين"
        >
          <span className="inline-flex items-center gap-1"><Icon name={installed ? "device" : "download"} size={14} /> {installed ? "مثبّت" : "التطبيق"}</span>
        </button>
        {installEvent && !installed && (
          <button onClick={install} className="rounded-xl bg-cyan-600 text-white px-2.5 py-1 font-bold shadow">
            ثبّت
          </button>
        )}
      </div>

      {open && (
        <div className="w-72 rounded-2xl border border-slate-700 bg-slate-900/95 text-slate-100 p-3 space-y-2 shadow-2xl">
          <div className="flex justify-between font-bold text-cyan-400">
            <span>التطبيق والأوفلاين</span>
            <button onClick={() => setOpen(false)} aria-label="إغلاق" className="opacity-60"><Icon name="close" size={14} /></button>
          </div>
          <div className="flex justify-between">
            <span>الحالة</span>
            <span className={online ? "text-emerald-400" : "text-amber-400"}>{online ? "متصل" : "أوفلاين"}</span>
          </div>
          <div className="flex justify-between">
            <span>التثبيت</span>
            <span>{installed ? "مثبّت" : installEvent ? "متاح" : "من المتصفح"}</span>
          </div>
          <div className="flex justify-between">
            <span>Service Worker</span>
            <span>{update === "error" ? "خطأ" : "مسجّل"}</span>
          </div>
          <div className="flex justify-between">
            <span>النسخة</span>
            <span className="font-mono">{CACHE_NAME}</span>
          </div>
          <div className="flex justify-between">
            <span>التخزين</span>
            <span className="font-mono">{storage.text || formatBytes(storage.usage)}</span>
          </div>
          <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
            <div className="h-full bg-cyan-500" style={{ width: `${Math.min(100, storage.percent)}%` }} />
          </div>
          {update === "ready" && (
            <button onClick={applyUpdate} className="w-full rounded-lg bg-emerald-600 text-white py-1 font-bold">
              تحديث متاح — أعد التحميل
            </button>
          )}
          <button onClick={clearCache} className="w-full rounded-lg bg-slate-800 py-1 font-bold">
            مسح الكاش
          </button>
        </div>
      )}
    </div>
  );
}
