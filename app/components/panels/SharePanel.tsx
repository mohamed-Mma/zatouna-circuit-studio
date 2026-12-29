"use client";

// ==========================================
// Share — مشاركة المشروع
// A QR code of the share link plus a preview of what is being shared.
// ==========================================

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import type { PlacedComponent, Wire } from "../../data/catalog";
import { COMPONENT_CATALOG } from "../../data/catalog";
import { shareUrl } from "../../engine/share";
import Icon from "../ui/Icons";

type Props = {
  components: PlacedComponent[];
  wires: Wire[];
  dark: boolean;
  onClose: () => void;
};

export default function SharePanel({ components, wires, dark, onClose }: Props) {
  const [qr, setQr] = useState<string | null>(null);
  const [link, setLink] = useState("");
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const url = shareUrl(window.location.origin, window.location.pathname, {
      v: 1,
      components,
      wires,
    });
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLink(url);
    QRCode.toDataURL(url, { errorCorrectionLevel: "M", margin: 1, width: 512 })
      .then(setQr)
      .catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)));
  }, [components, wires]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("المتصفح منع النسخ — انسخ الرابط يدوياً");
    }
  };

  const tooBig = link.length > 1800;

  return (
    <div className={`absolute inset-0 z-50 flex items-center justify-center ${dark ? "bg-slate-950/85" : "bg-slate-900/40"}`}>
      <div className={`w-[560px] rounded-2xl border p-4 space-y-3 ${dark ? "bg-slate-900 border-slate-700 text-slate-100" : "bg-white border-slate-200 text-slate-800"}`}>
        <div className="flex items-center justify-between">
          <span className="font-bold text-sm">مشاركة المشروع</span>
          <button onClick={onClose} className="px-2 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-bold">إغلاق</button>
        </div>

        <div className="flex gap-3">
          <div className="shrink-0">
            {qr ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={qr} alt="QR" width={190} height={190} className="rounded-xl bg-white p-2" />
            ) : (
              <div className="w-[190px] h-[190px] rounded-xl bg-slate-700/40 flex items-center justify-center text-[11px] opacity-70">
                {error ?? "جاري توليد الكود…"}
              </div>
            )}
          </div>

          <div className="flex-1 space-y-2 text-[11px]">
            <div className="font-bold">معاينة المشروع</div>
            <svg viewBox="0 0 1000 650" className={`w-full h-[130px] rounded-lg ${dark ? "bg-slate-800" : "bg-slate-100"}`}>
              {wires.map((w) => {
                const a = components.find((c) => c.id === w.fromCompId);
                const b = components.find((c) => c.id === w.toCompId);
                if (!a || !b) return null;
                return <line key={w.id} x1={a.x + 40} y1={a.y + 30} x2={b.x + 40} y2={b.y + 30} stroke={w.color} strokeWidth={4} opacity={0.7} />;
              })}
              {components.map((c) => {
                const spec = COMPONENT_CATALOG[c.kind];
                return (
                  <rect key={c.id} x={c.x} y={c.y} width={spec.width} height={spec.height} rx={10} fill={dark ? "#475569" : "#94a3b8"} />
                );
              })}
            </svg>
            <div className="opacity-70">{components.length} قطعة · {wires.length} سلك</div>
          </div>
        </div>

        <div className="space-y-1">
          <div className="text-[11px] font-bold">الرابط</div>
          <textarea
            readOnly
            value={link}
            rows={3}
            dir="ltr"
            className={`w-full rounded-lg border px-2 py-1 text-[10px] font-mono ${dark ? "bg-slate-800 border-slate-700" : "bg-slate-50 border-slate-300"}`}
          />
          <div className="flex gap-2">
            <button onClick={copy} className="px-3 py-1.5 rounded-xl bg-cyan-600 text-white text-[11px] font-bold">
              {copied && <Icon name="check" size={12} />} {copied ? "اتنسخ" : "انسخ الرابط"}
            </button>
            {qr && (
              <a href={qr} download="zatouna-share-qr.png" className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-[11px] font-bold">
                نزّل الكود
              </a>
            )}
          </div>
          {tooBig && (
            <div className="text-amber-500">
              المشروع كبير على كود QR — الرابط لسه شغال بالنسخ، بس الكود ممكن يكون صعب يتقرأ.
            </div>
          )}
        </div>

        <p className="text-[11px] opacity-70 leading-relaxed">
          المشروع كله متخزّن في الرابط نفسه، فمافيش سيرفر ولا رفع. أي حد يفتح الرابط أو يقرأ الكود بيلاقي نفس الدائرة.
        </p>
      </div>
    </div>
  );
}
