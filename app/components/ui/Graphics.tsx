import React from "react";
// eslint-disable-next-line @typescript-eslint/no-unused-vars
import { COMPONENT_CATALOG, type ComponentKind, type PlacedComponent, type Wire, type SimResult } from "../../data/catalog";
// ==========================================
// 5. التدرجات والظلال الهندسية العميقة
// ==========================================
export function SharedSvgDefs() {
  return (
    <svg width="0" height="0" className="absolute pointer-events-none">
      <defs>
        <filter id="softShadow" x="-15%" y="-15%" width="135%" height="135%">
          <feDropShadow dx="0" dy="6" stdDeviation="5" floodColor="#020617" floodOpacity="0.28" />
        </filter>
        <linearGradient id="battCopper" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#78350f" />
          <stop offset="28%" stopColor="#f59e0b" />
          <stop offset="52%" stopColor="#fef08a" />
          <stop offset="80%" stopColor="#d97706" />
          <stop offset="100%" stopColor="#78350f" />
        </linearGradient>
        <linearGradient id="battBody" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#020617" />
          <stop offset="35%" stopColor="#334155" />
          <stop offset="70%" stopColor="#1e293b" />
          <stop offset="100%" stopColor="#020617" />
        </linearGradient>
        <linearGradient id="bluePackGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#3b82f6" />
          <stop offset="45%" stopColor="#1d4ed8" />
          <stop offset="100%" stopColor="#172554" />
        </linearGradient>
        <linearGradient id="arduinoPcb" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#06b6d4" />
          <stop offset="50%" stopColor="#0284c7" />
          <stop offset="100%" stopColor="#0c4a6e" />
        </linearGradient>
        <linearGradient id="silverMetal" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#f8fafc" />
          <stop offset="45%" stopColor="#cbd5e1" />
          <stop offset="100%" stopColor="#475569" />
        </linearGradient>
        <linearGradient id="resistorBody" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#fef3c7" />
          <stop offset="35%" stopColor="#fde68a" />
          <stop offset="80%" stopColor="#d97706" />
          <stop offset="100%" stopColor="#78350f" />
        </linearGradient>
        <radialGradient id="ledRedDome" cx="35%" cy="30%" r="65%">
          <stop offset="0%" stopColor="#fecaca" />
          <stop offset="45%" stopColor="#ef4444" />
          <stop offset="100%" stopColor="#7f1d1d" />
        </radialGradient>
        <radialGradient id="ledGreenDome" cx="35%" cy="30%" r="65%">
          <stop offset="0%" stopColor="#bbf7d0" />
          <stop offset="45%" stopColor="#22c55e" />
          <stop offset="100%" stopColor="#14532d" />
        </radialGradient>
        <radialGradient id="ledBlueDome" cx="35%" cy="30%" r="65%">
          <stop offset="0%" stopColor="#bfdbfe" />
          <stop offset="45%" stopColor="#3b82f6" />
          <stop offset="100%" stopColor="#1e3a8a" />
        </radialGradient>
        <linearGradient id="yellowGearbox" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#fef08a" />
          <stop offset="50%" stopColor="#eab308" />
          <stop offset="100%" stopColor="#854d0e" />
        </linearGradient>
        <linearGradient id="servoBlue" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#60a5fa" />
          <stop offset="55%" stopColor="#2563eb" />
          <stop offset="100%" stopColor="#1e3a8a" />
        </linearGradient>
        <linearGradient id="lcdGreen" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#a3e635" />
          <stop offset="100%" stopColor="#4d7c0f" />
        </linearGradient>
      </defs>
    </svg>
  );
}

// ==========================================
// 6. رسومات الخامات الهندسية الواقعية
// ==========================================
export function ComponentGraphic({
  kind,
  isOn = true,
  sliderValue = 50,
  sim,
  onToggleSwitch,
}: {
  kind: ComponentKind;
  isOn?: boolean;
  sliderValue?: number;
  sim?: SimResult;
  onToggleSwitch?: () => void;
}) {
  const powered = sim?.powered ?? false;
  const burned = sim?.burned ?? false;

  switch (kind) {
    case "battery_pack_blue":
      return (
        <svg width="138" height="100" viewBox="0 0 138 100" filter="url(#softShadow)">
          <rect x="10" y="14" width="108" height="72" rx="14" fill="url(#bluePackGrad)" stroke="#60a5fa" strokeWidth="1.2" />
          <line x1="16" y1="38" x2="112" y2="38" stroke="#0f172a" strokeWidth="1.5" opacity="0.35" />
          <line x1="16" y1="62" x2="112" y2="62" stroke="#0f172a" strokeWidth="1.5" opacity="0.35" />
          <rect x="20" y="20" width="88" height="12" rx="6" fill="#ffffff" opacity="0.16" />
          <text x="64" y="51" textAnchor="middle" fill="#ffffff" fontSize="11.5" fontWeight="900" fontFamily="sans-serif">
            3S 12V Li-Ion
          </text>
          <text x="64" y="74" textAnchor="middle" fill="#bfdbfe" fontSize="8" fontFamily="monospace">
            18650 PACK + BMS
          </text>
          <path d="M118 34 H128" stroke="#ef4444" strokeWidth="4" strokeLinecap="round" />
          <rect x="124" y="30" width="6" height="8" rx="1.5" fill="#0f172a" />
          <path d="M118 66 H128" stroke="#1e293b" strokeWidth="4" strokeLinecap="round" />
          <rect x="124" y="62" width="6" height="8" rx="1.5" fill="#0f172a" />
        </svg>
      );

    case "battery_9v":
      return (
        <svg width="106" height="152" viewBox="0 0 106 152" filter="url(#softShadow)">
          <rect x="30" y="6" width="12" height="13" rx="3" fill="url(#silverMetal)" stroke="#475569" strokeWidth="1" />
          <path d="M62 19 V10 L66 6 H74 L78 10 V19 Z" fill="url(#silverMetal)" stroke="#475569" strokeWidth="1" />
          <rect x="16" y="19" width="74" height="120" rx="11" fill="url(#battBody)" stroke="#0f172a" strokeWidth="1.5" />
          <path d="M16 30 A11 11 0 0 1 27 19 H79 A11 11 0 0 1 90 30 V62 H16 Z" fill="url(#battCopper)" />
          <rect x="22" y="24" width="14" height="90" rx="5" fill="#ffffff" opacity="0.08" />
          <text x="53" y="47" textAnchor="middle" fill="#0f172a" fontSize="17" fontWeight="900">9V</text>
          <text x="53" y="84" textAnchor="middle" fill="#38bdf8" fontSize="10" fontWeight="bold">ZATOUNA</text>
          <text x="53" y="99" textAnchor="middle" fill="#94a3b8" fontSize="7.5">6LR61 ALKALINE</text>
          <text x="36" y="124" textAnchor="middle" fill="#f87171" fontSize="14" fontWeight="bold">+</text>
          <text x="70" y="124" textAnchor="middle" fill="#60a5fa" fontSize="16" fontWeight="bold">-</text>
        </svg>
      );

    case "battery_18650":
      return (
        <svg width="144" height="98" viewBox="0 0 144 98" filter="url(#softShadow)">
          <rect x="8" y="10" width="112" height="78" rx="8" fill="#0f172a" stroke="#334155" strokeWidth="2" />
          <rect x="14" y="16" width="100" height="30" rx="5" fill="url(#bluePackGrad)" />
          <rect x="110" y="24" width="5" height="14" fill="url(#silverMetal)" />
          <text x="62" y="34" textAnchor="middle" fill="#ffffff" fontSize="8.5" fontWeight="bold" fontFamily="monospace">
            18650 3.7V LI-ION
          </text>
          <rect x="14" y="52" width="100" height="30" rx="5" fill="url(#bluePackGrad)" />
          <rect x="14" y="60" width="5" height="14" fill="url(#silverMetal)" />
          <text x="66" y="70" textAnchor="middle" fill="#ffffff" fontSize="8.5" fontWeight="bold" fontFamily="monospace">
            18650 3.7V LI-ION
          </text>
          <path d="M120 34 H134" stroke="#ef4444" strokeWidth="4" strokeLinecap="round" />
          <path d="M120 64 H134" stroke="#1e293b" strokeWidth="4" strokeLinecap="round" />
        </svg>
      );

    case "arduino_mega":
      return (
        <svg width="290" height="182" viewBox="0 0 290 182" filter="url(#softShadow)">
          <path d="M16 12 H278 L284 18 V168 L278 174 H16 Z" fill="#082f49" />
          <path
            d="M16 8 H278 L284 14 V164 L278 170 H16 Z"
            fill="url(#arduinoPcb)"
            stroke="#38bdf8"
            strokeWidth="1.5"
          />
          <path d="M70 40 H110 V65 M165 70 H200 V120" stroke="#22d3ee" strokeWidth="0.9" fill="none" opacity="0.35" />
          <rect x="2" y="24" width="36" height="38" rx="3" fill="url(#silverMetal)" stroke="#475569" strokeWidth="1.2" />
          <rect x="6" y="31" width="24" height="24" rx="1.5" fill="#1e293b" />
          <rect x="4" y="114" width="34" height="30" rx="3" fill="#0f172a" stroke="#475569" strokeWidth="1.2" />
          <rect x="20" y="11" width="14" height="11" rx="2" fill="url(#silverMetal)" />
          <circle cx="27" cy="16.5" r="3" fill="#ef4444" />
          <rect x="92" y="10" width="160" height="11" rx="1.5" fill="#0f172a" />
          {[
            { x: 98, t: "GND" },
            { x: 111, t: "13" },
            { x: 124, t: "12" },
            { x: 137, t: "~11" },
            { x: 150, t: "~10" },
            { x: 163, t: "~9" },
            { x: 176, t: "8" },
            { x: 205, t: "TX1" },
            { x: 218, t: "RX1" },
            { x: 231, t: "SDA" },
            { x: 244, t: "SCL" },
          ].map((p) => (
            <text key={p.t + p.x} x={p.x} y="30" textAnchor="middle" fill="#e0f2fe" fontSize="5.6" fontWeight="bold" fontFamily="monospace">
              {p.t}
            </text>
          ))}
          <rect x="80" y="157" width="116" height="11" rx="1.5" fill="#0f172a" />
          {[
            { x: 86, t: "3.3V" },
            { x: 99, t: "5V" },
            { x: 112, t: "GND" },
            { x: 125, t: "GND" },
            { x: 138, t: "VIN" },
            { x: 158, t: "A0" },
            { x: 171, t: "A1" },
            { x: 184, t: "A2" },
          ].map((p) => (
            <text key={p.t + p.x} x={p.x} y="153" textAnchor="middle" fill="#fef08a" fontSize="5.6" fontWeight="bold" fontFamily="monospace">
              {p.t}
            </text>
          ))}
          <rect x="115" y="70" width="46" height="46" rx="3" fill="#0f172a" stroke="#64748b" strokeWidth="1.2" />
          <circle cx="122" cy="77" r="2.2" fill="#334155" />
          <text x="138" y="92" textAnchor="middle" fill="#e2e8f0" fontSize="6.5" fontWeight="bold" fontFamily="monospace">
            MEGA
          </text>
          <text x="138" y="102" textAnchor="middle" fill="#94a3b8" fontSize="6.5" fontFamily="monospace">
            2560
          </text>
          <text x="212" y="76" textAnchor="middle" fill="#ffffff" fontSize="14" fontWeight="900">
            MEGA 2560
          </text>
          <text x="212" y="90" textAnchor="middle" fill="#bae6fd" fontSize="7.5" fontWeight="bold">
            ROBOTICS EDITION
          </text>
          <circle cx="212" cy="114" r="4.5" fill={powered ? "#4ade80" : "#1e293b"} />
        </svg>
      );

    case "arduino_uno":
      return (
        <svg width="248" height="174" viewBox="0 0 248 174" filter="url(#softShadow)">
          <path d="M16 12 H234 L240 18 V160 L234 166 H16 Z" fill="#082f49" />
          <path
            d="M16 8 H234 L240 14 V156 L234 162 H16 Z"
            fill="url(#arduinoPcb)"
            stroke="#38bdf8"
            strokeWidth="1.5"
          />
          <rect x="2" y="24" width="36" height="38" rx="3" fill="url(#silverMetal)" stroke="#475569" strokeWidth="1.2" />
          <rect x="4" y="110" width="34" height="30" rx="3" fill="#0f172a" stroke="#475569" strokeWidth="1.2" />
          <rect x="98" y="10" width="104" height="11" rx="1.5" fill="#0f172a" />
          <rect x="84" y="151" width="142" height="11" rx="1.5" fill="#0f172a" />
          <rect x="94" y="94" width="122" height="28" rx="2" fill="#0f172a" stroke="#64748b" />
          <text x="155" y="111" textAnchor="middle" fill="#cbd5e1" fontSize="8.5" fontFamily="monospace">
            ATMEGA328P-PU
          </text>
          <text x="145" y="64" textAnchor="middle" fill="#ffffff" fontSize="14" fontWeight="900">
            ARDUINO UNO
          </text>
          <circle cx="216" cy="58" r="4.5" fill={powered ? "#4ade80" : "#1e293b"} />
        </svg>
      );

    case "esp32_cam":
      return (
        <svg width="108" height="124" viewBox="0 0 108 124" filter="url(#softShadow)">
          {[26, 44, 62, 80].map((px) => (
            <line key={px} x1={px} y1="94" x2={px} y2="114" stroke="url(#silverMetal)" strokeWidth="3.2" strokeLinecap="round" />
          ))}
          <rect x="14" y="10" width="80" height="86" rx="7" fill="#0f172a" stroke="#475569" strokeWidth="1.5" />
          <rect x="35" y="20" width="38" height="38" rx="5" fill="#1e293b" stroke="#94a3b8" />
          <circle cx="54" cy="39" r="14" fill="#020617" stroke="#cbd5e1" strokeWidth="1.5" />
          <circle cx="54" cy="39" r="6.5" fill={powered ? "#38bdf8" : "#1e293b"} />
          <circle cx="50" cy="35" r="2.2" fill="#ffffff" opacity="0.8" />
          <rect x="22" y="66" width="11" height="11" rx="2" fill={powered ? "#fef08a" : "#cbd5e1"} />
          <text x="60" y="75" textAnchor="middle" fill="#ffffff" fontSize="7.5" fontWeight="bold" fontFamily="monospace">
            ESP32-CAM
          </text>
          <text x="26" y="91" textAnchor="middle" fill="#fef08a" fontSize="5.5" fontFamily="monospace">5V</text>
          <text x="44" y="91" textAnchor="middle" fill="#ffffff" fontSize="5.5" fontFamily="monospace">GND</text>
          <text x="62" y="91" textAnchor="middle" fill="#38bdf8" fontSize="5.5" fontFamily="monospace">RX</text>
          <text x="80" y="91" textAnchor="middle" fill="#38bdf8" fontSize="5.5" fontFamily="monospace">TX</text>
        </svg>
      );

    case "esp32":
      return (
        <svg width="196" height="142" viewBox="0 0 196 142" filter="url(#softShadow)">
          <rect x="12" y="8" width="172" height="126" rx="7" fill="#0f172a" stroke="#475569" strokeWidth="1.5" />
          <rect x="150" y="28" width="28" height="86" fill="#1e293b" />
          <path d="M154 36 H174 V46 H154 V56 H174 V66 H154 V76 H174 V86 H154 V96 H174" stroke="#eab308" strokeWidth="2.2" fill="none" />
          <rect x="76" y="28" width="74" height="86" rx="4" fill="url(#silverMetal)" stroke="#64748b" strokeWidth="1" />
          <text x="113" y="68" textAnchor="middle" fill="#0f172a" fontSize="13" fontWeight="900">ESP32</text>
          <text x="113" y="83" textAnchor="middle" fill="#334155" fontSize="7.5" fontFamily="monospace">WROOM-32</text>
          <rect x="4" y="52" width="18" height="38" rx="2" fill="url(#silverMetal)" />
        </svg>
      );

    case "l298n":
      return (
        <svg width="170" height="162" viewBox="0 0 170 162" filter="url(#softShadow)">
          <rect x="8" y="8" width="154" height="146" rx="7" fill="#b91c1c" stroke="#7f1d1d" strokeWidth="2" />
          <rect x="46" y="14" width="78" height="46" rx="3" fill="#0f172a" stroke="#334155" />
          {[54, 64, 74, 84, 94, 104, 114].map((lx) => (
            <line key={lx} x1={lx} y1="14" x2={lx} y2="60" stroke="#334155" strokeWidth="2.2" />
          ))}
          <circle cx="56" cy="88" r="13" fill="#1e293b" stroke="#94a3b8" strokeWidth="1.5" />
          <circle cx="114" cy="88" r="13" fill="#1e293b" stroke="#94a3b8" strokeWidth="1.5" />
          <rect x="8" y="36" width="18" height="50" rx="2" fill="#2563eb" />
          <rect x="144" y="36" width="18" height="50" rx="2" fill="#2563eb" />
          <rect x="20" y="134" width="60" height="20" rx="2" fill="#2563eb" />
          <rect x="90" y="138" width="54" height="14" rx="2" fill="#0f172a" />
          <text x="85" y="114" textAnchor="middle" fill="#ffffff" fontSize="10.5" fontWeight="bold">L298N</text>
          <circle cx="85" cy="76" r="4" fill={powered ? "#ef4444" : "#450a0a"} />
        </svg>
      );

    case "tft_face":
      return (
        <svg width="170" height="108" viewBox="0 0 170 108" filter="url(#softShadow)">
          {[32, 54, 76].map((py) => (
            <line key={py} x1="12" y1={py} x2="26" y2={py} stroke="url(#silverMetal)" strokeWidth="3.2" strokeLinecap="round" />
          ))}
          <rect x="24" y="10" width="138" height="88" rx="7" fill="#1e293b" stroke="#475569" strokeWidth="2" />
          <rect x="34" y="16" width="118" height="76" rx="5" fill={powered ? "#f8fafc" : "#0f172a"} />
          {powered && (
            <>
              <circle cx="68" cy="44" r="11" fill="#1e293b" />
              <circle cx="71.5" cy="40.5" r="3.5" fill="#ffffff" />
              <circle cx="118" cy="44" r="11" fill="#1e293b" />
              <circle cx="121.5" cy="40.5" r="3.5" fill="#ffffff" />
              <ellipse cx="52" cy="56" rx="6.5" ry="3.8" fill="#fda4af" opacity="0.75" />
              <ellipse cx="134" cy="56" rx="6.5" ry="3.8" fill="#fda4af" opacity="0.75" />
              <path d="M83 60 Q93 73 103 60 Z" fill="#f43f5e" />
            </>
          )}
        </svg>
      );

    case "ultrasonic":
      return (
        <svg width="162" height="104" viewBox="0 0 162 104" filter="url(#softShadow)">
          {[38, 62, 86, 110].map((px) => (
            <line key={px} x1={px} y1="72" x2={px} y2="94" stroke="url(#silverMetal)" strokeWidth="3.2" strokeLinecap="round" />
          ))}
          <rect x="10" y="12" width="142" height="62" rx="7" fill="url(#arduinoPcb)" stroke="#38bdf8" strokeWidth="1.5" />
          <circle cx="44" cy="38" r="19" fill="url(#silverMetal)" stroke="#475569" strokeWidth="1.5" />
          <circle cx="44" cy="38" r="13" fill="#1e293b" />
          <circle cx="118" cy="38" r="19" fill="url(#silverMetal)" stroke="#475569" strokeWidth="1.5" />
          <circle cx="118" cy="38" r="13" fill="#1e293b" />
          <rect x="73" y="16" width="16" height="7" rx="3" fill="url(#silverMetal)" />
          <text x="38" y="69" textAnchor="middle" fill="#ffffff" fontSize="6.2" fontWeight="bold" fontFamily="monospace">VCC</text>
          <text x="62" y="69" textAnchor="middle" fill="#fef08a" fontSize="6.2" fontWeight="bold" fontFamily="monospace">Trig</text>
          <text x="86" y="69" textAnchor="middle" fill="#fef08a" fontSize="6.2" fontWeight="bold" fontFamily="monospace">Echo</text>
          <text x="110" y="69" textAnchor="middle" fill="#ffffff" fontSize="6.2" fontWeight="bold" fontFamily="monospace">Gnd</text>
        </svg>
      );

    case "hc05":
      return (
        <svg width="90" height="114" viewBox="0 0 90 114" filter="url(#softShadow)">
          {[26, 41, 56, 71].map((px) => (
            <line key={px} x1={px} y1="84" x2={px} y2="104" stroke="url(#silverMetal)" strokeWidth="3.2" strokeLinecap="round" />
          ))}
          <rect x="18" y="10" width="54" height="76" rx="5" fill="#0284c7" stroke="#38bdf8" strokeWidth="1.5" />
          <rect x="24" y="16" width="42" height="46" rx="3" fill="#15803d" />
          <path d="M28 22 H62 V27 H28 V32 H62" stroke="#eab308" strokeWidth="1.8" fill="none" />
          <circle cx="60" cy="72" r="3.5" fill={powered ? "#ef4444" : "#334155"} />
          <text x="43" y="76" textAnchor="middle" fill="#ffffff" fontSize="7" fontWeight="bold" fontFamily="monospace">
            HC-05
          </text>
        </svg>
      );

    case "dc_motor":
      return (
        <svg width="154" height="104" viewBox="0 0 154 104" filter="url(#softShadow)">
          <line x1="12" y1="36" x2="28" y2="36" stroke="#eab308" strokeWidth="4" strokeLinecap="round" />
          <line x1="12" y1="68" x2="28" y2="68" stroke="#eab308" strokeWidth="4" strokeLinecap="round" />
          <rect x="26" y="26" width="36" height="52" rx="6" fill="url(#silverMetal)" stroke="#64748b" strokeWidth="1.5" />
          <rect x="58" y="20" width="74" height="64" rx="8" fill="url(#yellowGearbox)" stroke="#854d0e" strokeWidth="1.5" />
          <rect x="132" y="44" width="16" height="16" rx="3" fill="#f8fafc" stroke="#94a3b8" strokeWidth="1.5" />
          <circle
            cx="98"
            cy="52"
            r="18"
            fill="#fef08a"
            stroke="#854d0e"
            strokeWidth="2"
            strokeDasharray="6 4"
            className={powered ? "animate-spin origin-[98px_52px]" : ""}
          />
          <circle cx="98" cy="52" r="6" fill="#f8fafc" stroke="#64748b" strokeWidth="1.5" />
        </svg>
      );

    case "servo_motor": {
      const servoAngle = -90 + sliderValue * 1.8;
      return (
        <svg width="142" height="116" viewBox="0 0 142 116" filter="url(#softShadow)">
          <line x1="34" y1="82" x2="34" y2="106" stroke="#78350f" strokeWidth="3.5" strokeLinecap="round" />
          <line x1="71" y1="82" x2="71" y2="106" stroke="#ef4444" strokeWidth="3.5" strokeLinecap="round" />
          <line x1="108" y1="82" x2="108" y2="106" stroke="#f97316" strokeWidth="3.5" strokeLinecap="round" />
          <rect x="10" y="42" width="122" height="10" rx="2" fill="#2563eb" />
          <rect x="24" y="28" width="96" height="54" rx="5" fill="url(#servoBlue)" stroke="#1e3a8a" strokeWidth="1.5" />
          <text x="54" y="59" textAnchor="middle" fill="#dbeafe" fontSize="10" fontWeight="bold">SG90</text>
          <circle cx="92" cy="48" r="13" fill="#1e3a8a" />
          <g transform={`rotate(${powered ? servoAngle : 0} 92 48)`}>
            <rect x="87" y="16" width="10" height="38" rx="5" fill="#f8fafc" stroke="#94a3b8" strokeWidth="1.5" />
            <circle cx="92" cy="48" r="3" fill="#475569" />
          </g>
        </svg>
      );
    }

    case "lcd_i2c":
      return (
        <svg width="216" height="118" viewBox="0 0 216 118" filter="url(#softShadow)">
          {[36, 52, 68, 84].map((py) => (
            <line key={py} x1="12" y1={py} x2="28" y2={py} stroke="url(#silverMetal)" strokeWidth="3" strokeLinecap="round" />
          ))}
          <rect x="26" y="10" width="182" height="98" rx="6" fill="#065f46" stroke="#047857" strokeWidth="2" />
          <rect x="44" y="20" width="150" height="78" rx="4" fill="#0f172a" />
          <rect x="52" y="28" width="134" height="62" rx="2" fill={powered ? "url(#lcdGreen)" : "#365314"} />
          {powered && (
            <>
              <text x="119" y="52" textAnchor="middle" fill="#1a2e05" fontSize="11" fontWeight="900" fontFamily="monospace">
                ZATOUNA LAB
              </text>
              <text x="119" y="72" textAnchor="middle" fill="#1a2e05" fontSize="9.5" fontWeight="bold" fontFamily="monospace">
                I2C LCD 16x2 OK
              </text>
            </>
          )}
        </svg>
      );

    case "breadboard":
      return (
        <svg width="226" height="138" viewBox="0 0 226 138" filter="url(#softShadow)">
          <rect x="6" y="6" width="214" height="126" rx="7" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="2" />
          <line x1="18" y1="12" x2="208" y2="12" stroke="#ef4444" strokeWidth="1.8" />
          <line x1="18" y1="34" x2="208" y2="34" stroke="#3b82f6" strokeWidth="1.8" />
          <rect x="10" y="68" width="206" height="7" rx="2" fill="#e2e8f0" />
          <line x1="18" y1="108" x2="208" y2="108" stroke="#ef4444" strokeWidth="1.8" />
          <line x1="18" y1="128" x2="208" y2="128" stroke="#3b82f6" strokeWidth="1.8" />
        </svg>
      );

    case "led_red":
    case "led_green":
    case "led_blue": {
      const domeFill = burned
        ? "#1e293b"
        : kind === "led_red"
        ? "url(#ledRedDome)"
        : kind === "led_green"
        ? "url(#ledGreenDome)"
        : "url(#ledBlueDome)";
      const glowColor = kind === "led_red" ? "#ef4444" : kind === "led_green" ? "#22c55e" : "#3b82f6";
      return (
        <svg width="78" height="122" viewBox="0 0 78 122" filter="url(#softShadow)">
          {powered && !burned && <circle cx="39" cy="42" r="34" fill={glowColor} opacity="0.35" />}
          <path d="M31 68 L28 84 V112" stroke="url(#silverMetal)" strokeWidth="3.2" fill="none" strokeLinecap="round" />
          <line x1="50" y1="68" x2="50" y2="112" stroke="#94a3b8" strokeWidth="3.2" strokeLinecap="round" />
          <path d="M22 62 V39 A17 17 0 0 1 56 39 V62 Z" fill={domeFill} />
          <rect x="19" y="60" width="38" height="7" rx="2" fill={domeFill} />
          {burned && <text x="39" y="48" textAnchor="middle" fontSize="16">!</text>}
        </svg>
      );
    }

    case "rgb_led":
      return (
        <svg width="108" height="122" viewBox="0 0 108 122" filter="url(#softShadow)">
          <line x1="24" y1="68" x2="24" y2="112" stroke="#ef4444" strokeWidth="3" />
          <line x1="40" y1="68" x2="40" y2="115" stroke="#64748b" strokeWidth="3.2" />
          <line x1="60" y1="68" x2="60" y2="112" stroke="#22c55e" strokeWidth="3" />
          <line x1="80" y1="68" x2="80" y2="112" stroke="#3b82f6" strokeWidth="3" />
          <path d="M30 62 V39 A22 22 0 0 1 74 39 V62 Z" fill={powered ? "#e9d5ff" : "#e2e8f0"} stroke="#94a3b8" />
        </svg>
      );

    case "resistor_220":
    case "resistor_1k":
    case "resistor_10k": {
      const bands =
        kind === "resistor_220"
          ? ["#dc2626", "#dc2626", "#78350f"]
          : kind === "resistor_1k"
          ? ["#78350f", "#0f172a", "#dc2626"]
          : ["#78350f", "#0f172a", "#f97316"];
      return (
        <svg width="132" height="66" viewBox="0 0 132 66" filter="url(#softShadow)">
          <line x1="10" y1="33" x2="122" y2="33" stroke="url(#silverMetal)" strokeWidth="3.5" strokeLinecap="round" />
          <path
            d="M34 24 C38 20, 46 20, 50 23 H82 C86 20, 94 20, 98 24 V42 C94 46, 86 46, 82 43 H50 C46 46, 38 46, 34 42 Z"
            fill="url(#resistorBody)"
            stroke="#92400e"
          />
          <rect x="42" y="21.5" width="5" height="23" fill={bands[0]} />
          <rect x="54" y="23" width="5" height="20" fill={bands[1]} />
          <rect x="66" y="23" width="5" height="20" fill={bands[2]} />
          <rect x="85" y="21.5" width="4.5" height="23" fill="#eab308" />
        </svg>
      );
    }

    case "potentiometer": {
      const angle = -135 + (sliderValue / 100) * 270;
      return (
        <svg width="108" height="114" viewBox="0 0 108 114" filter="url(#softShadow)">
          <line x1="32" y1="80" x2="32" y2="104" stroke="url(#silverMetal)" strokeWidth="3.5" />
          <line x1="54" y1="80" x2="54" y2="104" stroke="url(#silverMetal)" strokeWidth="3.5" />
          <line x1="76" y1="80" x2="76" y2="104" stroke="url(#silverMetal)" strokeWidth="3.5" />
          <rect x="22" y="16" width="64" height="64" rx="12" fill="url(#servoBlue)" stroke="#1e40af" />
          <circle cx="54" cy="48" r="22" fill="url(#silverMetal)" stroke="#475569" />
          <circle cx="54" cy="48" r="15" fill="#1e293b" />
          <g transform={`rotate(${angle} 54 48)`}>
            <line x1="54" y1="48" x2="54" y2="29" stroke="#38bdf8" strokeWidth="3.5" strokeLinecap="round" />
          </g>
        </svg>
      );
    }

    case "switch_spdt":
      return (
        <svg
          width="100"
          height="90"
          viewBox="0 0 100 90"
          filter="url(#softShadow)"
          className="cursor-pointer"
          onClick={(e) => {
            e.stopPropagation();
            onToggleSwitch?.();
          }}
        >
          <line x1="28" y1="60" x2="28" y2="80" stroke="url(#silverMetal)" strokeWidth="3.5" />
          <line x1="50" y1="60" x2="50" y2="80" stroke="url(#silverMetal)" strokeWidth="3.5" />
          <line x1="72" y1="60" x2="72" y2="80" stroke="url(#silverMetal)" strokeWidth="3.5" />
          <rect x="16" y="18" width="68" height="42" rx="6" fill="url(#silverMetal)" stroke="#475569" />
          <rect x="22" y="24" width="56" height="30" rx="4" fill="#0f172a" />
          <rect x={isOn ? 50 : 25} y="27" width="25" height="24" rx="3" fill={isOn ? "#22c55e" : "#ef4444"} />
        </svg>
      );

    case "push_button":
      return (
        <svg
          width="92"
          height="92"
          viewBox="0 0 92 92"
          filter="url(#softShadow)"
          className="cursor-pointer"
          onClick={(e) => {
            e.stopPropagation();
            onToggleSwitch?.();
          }}
        >
          <line x1="14" y1="24" x2="26" y2="24" stroke="url(#silverMetal)" strokeWidth="4" />
          <line x1="66" y1="24" x2="78" y2="24" stroke="url(#silverMetal)" strokeWidth="4" />
          <line x1="14" y1="68" x2="26" y2="68" stroke="url(#silverMetal)" strokeWidth="4" />
          <line x1="66" y1="68" x2="78" y2="68" stroke="url(#silverMetal)" strokeWidth="4" />
          <rect x="24" y="18" width="44" height="56" rx="6" fill="url(#silverMetal)" stroke="#475569" />
          <circle cx="46" cy="46" r={isOn ? 12 : 15} fill={isOn ? "#f59e0b" : "#1e293b"} />
        </svg>
      );

    case "buzzer":
      return (
        <svg width="92" height="100" viewBox="0 0 92 100" filter="url(#softShadow)">
          <line x1="32" y1="70" x2="32" y2="90" stroke="#ef4444" strokeWidth="3.5" />
          <line x1="60" y1="70" x2="60" y2="90" stroke="#1e293b" strokeWidth="3.5" />
          <circle cx="46" cy="44" r="28" fill="url(#battBody)" stroke="#334155" strokeWidth="2" />
          <circle cx="46" cy="44" r="6" fill="#020617" />
        </svg>
      );

    case "relay_5v":
      return (
        <svg width="152" height="100" viewBox="0 0 152 100" filter="url(#softShadow)">
          <rect x="18" y="12" width="116" height="76" rx="6" fill="#dc2626" stroke="#991b1b" strokeWidth="1.5" />
          <rect x="50" y="20" width="56" height="60" rx="4" fill="#0284c7" />
          <text x="78" y="54" textAnchor="middle" fill="#ffffff" fontSize="8.5" fontWeight="bold">RELAY 5V</text>
        </svg>
      );

    case "dht11":
      return (
        <svg width="100" height="106" viewBox="0 0 100 106" filter="url(#softShadow)">
          {[30, 50, 70].map((px) => (
            <line key={px} x1={px} y1="76" x2={px} y2="96" stroke="url(#silverMetal)" strokeWidth="3.2" />
          ))}
          <rect x="20" y="48" width="60" height="30" rx="4" fill="#0f172a" />
          <rect x="26" y="12" width="48" height="46" rx="4" fill="#0284c7" stroke="#38bdf8" />
        </svg>
      );

    case "ldr":
      return (
        <svg width="86" height="96" viewBox="0 0 86 96" filter="url(#softShadow)">
          <line x1="32" y1="56" x2="32" y2="86" stroke="url(#silverMetal)" strokeWidth="3.2" />
          <line x1="54" y1="56" x2="54" y2="86" stroke="url(#silverMetal)" strokeWidth="3.2" />
          <circle cx="43" cy="36" r="22" fill="#fde68a" stroke="#d97706" strokeWidth="2" />
        </svg>
      );
    case "arduino_nano":
      return (
        <svg width="180" height="120" viewBox="0 0 180 120" filter="url(#softShadow)">
          <path d="M14 10 H166 L172 16 V104 L166 110 H14 Z" fill="#082f49" />
          <path d="M14 6 H166 L172 12 V100 L166 106 H14 Z" fill="url(#arduinoPcb)" stroke="#38bdf8" strokeWidth="1.4" />
          <rect x="0" y="30" width="20" height="26" rx="2" fill="url(#silverMetal)" stroke="#475569" />
          <rect x="66" y="38" width="52" height="26" rx="2" fill="#0f172a" stroke="#64748b" />
          <text x="92" y="55" textAnchor="middle" fill="#cbd5e1" fontSize="6.5" fontFamily="monospace">ATMEGA328P</text>
          <rect x="30" y="6" width="14" height="18" rx="1.5" fill="#0f172a" />
          <rect x="150" y="6" width="14" height="18" rx="1.5" fill="#0f172a" />
          <text x="118" y="92" textAnchor="middle" fill="#ffffff" fontSize="11" fontWeight="900">NANO</text>
          <circle cx="34" cy="88" r="3.4" fill={powered ? "#4ade80" : "#1e293b"} />
        </svg>
      );

    case "esp8266":
      return (
        <svg width="200" height="140" viewBox="0 0 200 140" filter="url(#softShadow)">
          <rect x="10" y="8" width="180" height="124" rx="7" fill="#0f172a" stroke="#475569" strokeWidth="1.5" />
          <rect x="120" y="16" width="58" height="40" rx="3" fill="#1e293b" />
          <path d="M126 24 H172 V32 H126 V40 H172 V48 H126" stroke="#eab308" strokeWidth="2" fill="none" />
          <rect x="96" y="20" width="20" height="80" rx="3" fill="url(#silverMetal)" stroke="#64748b" />
          <rect x="24" y="20" width="62" height="72" rx="4" fill="url(#silverMetal)" stroke="#64748b" />
          <text x="55" y="52" textAnchor="middle" fill="#0f172a" fontSize="10" fontWeight="900">ESP8266</text>
          <text x="55" y="66" textAnchor="middle" fill="#334155" fontSize="7" fontFamily="monospace">ESP-12F</text>
          <rect x="150" y="70" width="26" height="34" rx="2" fill="#111827" stroke="#334155" />
          <text x="60" y="122" textAnchor="middle" fill="#e2e8f0" fontSize="8" fontWeight="bold">NodeMCU</text>
          <circle cx="180" cy="118" r="3.2" fill={powered ? "#4ade80" : "#1e293b"} />
        </svg>
      );

    case "pico":
      return (
        <svg width="200" height="130" viewBox="0 0 200 130" filter="url(#softShadow)">
          <rect x="8" y="10" width="184" height="110" rx="4" fill="#14532d" stroke="#22c55e" strokeWidth="1.4" />
          {Array.from({ length: 12 }).map((_, i) => (
            <circle key={`l${i}`} cx="14" cy={22 + i * 8} r="3" fill="#fbbf24" stroke="#92400e" strokeWidth="0.6" />
          ))}
          {Array.from({ length: 12 }).map((_, i) => (
            <circle key={`r${i}`} cx="186" cy={22 + i * 8} r="3" fill="#fbbf24" stroke="#92400e" strokeWidth="0.6" />
          ))}
          <rect x="70" y="34" width="52" height="40" rx="3" fill="#0f172a" stroke="#475569" />
          <text x="96" y="58" textAnchor="middle" fill="#cbd5e1" fontSize="9" fontWeight="900">RP2040</text>
          <rect x="66" y="90" width="60" height="18" rx="2" fill="url(#silverMetal)" />
          <text x="96" y="103" textAnchor="middle" fill="#0f172a" fontSize="6.5" fontFamily="monospace">2MB FLASH</text>
          <text x="96" y="24" textAnchor="middle" fill="#e2e8f0" fontSize="9" fontWeight="900">PICO</text>
        </svg>
      );

    case "dht22":
      return (
        <svg width="100" height="110" viewBox="0 0 100 110" filter="url(#softShadow)">
          {[34, 50, 66].map((px) => (
            <line key={px} x1={px} y1="78" x2={px} y2="100" stroke="url(#silverMetal)" strokeWidth="3.2" />
          ))}
          <rect x="18" y="14" width="64" height="66" rx="5" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1.5" />
          {[24, 30, 36, 42, 48, 54].map((py) => (
            <line key={py} x1="26" y1={py} x2="74" y2={py} stroke="#94a3b8" strokeWidth="1.6" />
          ))}
          <text x="50" y="10" textAnchor="middle" fill="#e2e8f0" fontSize="8" fontWeight="900">DHT22</text>
          <rect x="18" y="70" width="64" height="10" rx="2" fill="#e2e8f0" opacity="0.9" />
        </svg>
      );

    case "ir_sensor":
      return (
        <svg width="110" height="90" viewBox="0 0 110 90" filter="url(#softShadow)">
          <rect x="6" y="10" width="98" height="64" rx="5" fill="#0e7490" stroke="#155e75" strokeWidth="1.5" />
          <circle cx="28" cy="40" r="9" fill="#111827" stroke="#334155" strokeWidth="1.5" />
          <circle cx="28" cy="40" r="4" fill="#7c3aed" />
          <circle cx="52" cy="40" r="9" fill="#111827" stroke="#334155" strokeWidth="1.5" />
          <circle cx="52" cy="40" r="4" fill="#0f172a" />
          <rect x="68" y="26" width="16" height="12" rx="2" fill="#fbbf24" stroke="#92400e" />
          <rect x="68" y="44" width="26" height="14" rx="2" fill="#0f172a" />
          <text x="80" y="54" textAnchor="middle" fill="#cbd5e1" fontSize="5.5" fontFamily="monospace">LM393</text>
          <text x="55" y="84" textAnchor="middle" fill="#e2e8f0" fontSize="7.5" fontWeight="bold">IR SENSOR</text>
        </svg>
      );

    case "mq2":
      return (
        <svg width="120" height="110" viewBox="0 0 120 110" filter="url(#softShadow)">
          <rect x="8" y="14" width="104" height="72" rx="5" fill="#1d4ed8" stroke="#1e3a8a" strokeWidth="1.5" />
          <circle cx="60" cy="46" r="26" fill="url(#silverMetal)" stroke="#475569" strokeWidth="1.5" />
          {Array.from({ length: 9 }).map((_, i) => (
            <line key={i} x1={38 + i * 5} y1="24" x2={38 + i * 5} y2="68" stroke="#94a3b8" strokeWidth="1" opacity="0.7" />
          ))}
          <circle cx="60" cy="46" r="9" fill="#0f172a" />
          <text x="60" y="80" textAnchor="middle" fill="#e2e8f0" fontSize="8" fontWeight="900">MQ-2</text>
          <rect x="88" y="62" width="14" height="10" rx="1.5" fill="#fbbf24" stroke="#92400e" />
        </svg>
      );

    case "soil_moisture":
      return (
        <svg width="110" height="100" viewBox="0 0 110 100" filter="url(#softShadow)">
          <rect x="14" y="8" width="82" height="52" rx="5" fill="#0f766e" stroke="#134e4a" strokeWidth="1.5" />
          <rect x="24" y="18" width="26" height="16" rx="2" fill="#0f172a" />
          <text x="37" y="29" textAnchor="middle" fill="#cbd5e1" fontSize="5.5" fontFamily="monospace">LM393</text>
          <rect x="58" y="18" width="16" height="12" rx="1.5" fill="#fbbf24" stroke="#92400e" />
          <path d="M40 60 V92 M70 60 V92" stroke="url(#silverMetal)" strokeWidth="6" strokeLinecap="round" />
          <path d="M40 74 H70" stroke="#cbd5e1" strokeWidth="1.5" />
          <text x="55" y="84" textAnchor="middle" fill="#e2e8f0" fontSize="7" fontWeight="bold">SOIL</text>
        </svg>
      );

    case "bmp280":
      return (
        <svg width="100" height="100" viewBox="0 0 100 100" filter="url(#softShadow)">
          <rect x="10" y="10" width="80" height="64" rx="4" fill="#4c1d95" stroke="#6d28d9" strokeWidth="1.4" />
          <rect x="30" y="22" width="40" height="34" rx="3" fill="url(#silverMetal)" stroke="#64748b" strokeWidth="1.2" />
          <text x="50" y="43" textAnchor="middle" fill="#0f172a" fontSize="7.5" fontWeight="900">BMP280</text>
          {[26, 42, 58, 74].map((px) => (
            <circle key={px} cx={px} cy="80" r="4" fill="#fbbf24" stroke="#92400e" strokeWidth="0.8" />
          ))}
          <text x="50" y="94" textAnchor="middle" fill="#e2e8f0" fontSize="7" fontWeight="bold">I2C</text>
        </svg>
      );

    case "rfid_rc522":
      return (
        <svg width="140" height="110" viewBox="0 0 140 110" filter="url(#softShadow)">
          <rect x="8" y="8" width="124" height="80" rx="4" fill="#0f172a" stroke="#334155" strokeWidth="1.4" />
          {[14, 22, 30, 38].map((inset) => (
            <rect key={inset} x={inset} y={inset} width={132 - inset * 2} height={88 - inset * 2} rx="3" fill="none" stroke="#eab308" strokeWidth="1.4" opacity="0.85" />
          ))}
          <rect x="44" y="30" width="34" height="26" rx="2" fill="#111827" stroke="#475569" />
          <text x="61" y="46" textAnchor="middle" fill="#cbd5e1" fontSize="6" fontFamily="monospace">RC522</text>
          <rect x="86" y="34" width="18" height="18" rx="2" fill="#0f172a" stroke="#334155" />
          <text x="70" y="102" textAnchor="middle" fill="#e2e8f0" fontSize="8" fontWeight="bold">RFID 13.56 MHz</text>
        </svg>
      );

    case "mosfet":
      return (
        <svg width="110" height="110" viewBox="0 0 110 110" filter="url(#softShadow)">
          <rect x="26" y="8" width="58" height="16" rx="2" fill="url(#silverMetal)" stroke="#475569" />
          <circle cx="55" cy="14" r="3" fill="#94a3b8" />
          <rect x="22" y="22" width="66" height="56" rx="4" fill="#0f172a" stroke="#334155" strokeWidth="1.5" />
          <text x="55" y="48" textAnchor="middle" fill="#e2e8f0" fontSize="9" fontWeight="900">MOSFET</text>
          <text x="55" y="62" textAnchor="middle" fill="#94a3b8" fontSize="6.5" fontFamily="monospace">N-CHANNEL</text>
          {[34, 55, 76].map((px) => (
            <line key={px} x1={px} y1="78" x2={px} y2="102" stroke="url(#silverMetal)" strokeWidth="3.6" strokeLinecap="round" />
          ))}
        </svg>
      );

    case "capacitor":
      return (
        <svg width="90" height="96" viewBox="0 0 90 96" filter="url(#softShadow)">
          <line x1="32" y1="52" x2="32" y2="88" stroke="url(#silverMetal)" strokeWidth="3" />
          <line x1="58" y1="52" x2="58" y2="88" stroke="url(#silverMetal)" strokeWidth="3" />
          <rect x="18" y="14" width="54" height="42" rx="6" fill="#1e40af" stroke="#1e3a8a" strokeWidth="1.5" />
          <rect x="18" y="14" width="54" height="8" rx="4" fill="#cbd5e1" />
          <path d="M70 20 H78 M74 16 V24" stroke="#e2e8f0" strokeWidth="1.6" />
          <text x="45" y="46" textAnchor="middle" fill="#e2e8f0" fontSize="7.5" fontFamily="monospace">100uF</text>
        </svg>
      );

    case "inductor":
      return (
        <svg width="110" height="80" viewBox="0 0 110 80" filter="url(#softShadow)">
          <line x1="40" y1="58" x2="40" y2="76" stroke="url(#silverMetal)" strokeWidth="3" />
          <line x1="70" y1="58" x2="70" y2="76" stroke="url(#silverMetal)" strokeWidth="3" />
          <circle cx="55" cy="34" r="24" fill="#78350f" stroke="#451a03" strokeWidth="2" />
          <circle cx="55" cy="34" r="15" fill="none" stroke="#f59e0b" strokeWidth="3" opacity="0.85" />
          <circle cx="55" cy="34" r="7" fill="#1c1917" />
          <text x="55" y="72" textAnchor="middle" fill="#e2e8f0" fontSize="7" fontFamily="monospace">10mH</text>
        </svg>
      );

    case "diode":
    case "zener_diode":
      return (
        <svg width="96" height="70" viewBox="0 0 96 70" filter="url(#softShadow)">
          <line x1="6" y1="35" x2="30" y2="35" stroke="url(#silverMetal)" strokeWidth="3" />
          <line x1="66" y1="35" x2="90" y2="35" stroke="url(#silverMetal)" strokeWidth="3" />
          <rect x="30" y="22" width="36" height="26" rx="4" fill="#111827" stroke="#334155" strokeWidth="1.4" />
          <path d="M38 26 L38 44 L50 35 Z" fill="#e2e8f0" />
          <line x1="52" y1="26" x2="52" y2="44" stroke="#e2e8f0" strokeWidth="2.4" />
          {kind === "zener_diode" && <path d="M52 26 L58 30 M52 44 L46 40" stroke="#e2e8f0" strokeWidth="2" />}
          <text x="48" y="62" textAnchor="middle" fill="#e2e8f0" fontSize="7" fontFamily="monospace">
            {kind === "zener_diode" ? "5V1" : "1N4148"}
          </text>
        </svg>
      );

    case "transistor_npn":
      return (
        <svg width="110" height="110" viewBox="0 0 110 110" filter="url(#softShadow)">
          <path d="M28 14 H82 A8 8 0 0 1 90 22 V66 A8 8 0 0 1 82 74 H28 A8 8 0 0 1 20 66 V22 A8 8 0 0 1 28 14 Z" fill="#0f172a" stroke="#334155" strokeWidth="1.5" />
          <line x1="44" y1="74" x2="44" y2="102" stroke="url(#silverMetal)" strokeWidth="3.4" />
          <line x1="56" y1="74" x2="56" y2="102" stroke="url(#silverMetal)" strokeWidth="3.4" />
          <line x1="68" y1="74" x2="68" y2="102" stroke="url(#silverMetal)" strokeWidth="3.4" />
          <text x="55" y="46" textAnchor="middle" fill="#e2e8f0" fontSize="9" fontWeight="900">2N2222</text>
          <text x="55" y="60" textAnchor="middle" fill="#94a3b8" fontSize="6.5" fontFamily="monospace">NPN</text>
        </svg>
      );

    case "opamp":
      return (
        <svg width="130" height="110" viewBox="0 0 130 110" filter="url(#softShadow)">
          <rect x="18" y="16" width="94" height="66" rx="4" fill="#0f172a" stroke="#334155" strokeWidth="1.5" />
          {[26, 38, 50, 62, 74, 86, 98].map((px) => (
            <line key={px} x1={px} y1="82" x2={px} y2="102" stroke="url(#silverMetal)" strokeWidth="2.6" />
          ))}
          <circle cx="30" cy="26" r="2.6" fill="#94a3b8" />
          <text x="65" y="48" textAnchor="middle" fill="#e2e8f0" fontSize="9" fontWeight="900">LM358</text>
          <text x="65" y="62" textAnchor="middle" fill="#94a3b8" fontSize="6.5" fontFamily="monospace">DUAL OP-AMP</text>
        </svg>
      );

    case "voltage_regulator":
      return (
        <svg width="120" height="100" viewBox="0 0 120 100" filter="url(#softShadow)">
          <rect x="34" y="10" width="52" height="14" rx="2" fill="url(#silverMetal)" stroke="#475569" />
          <rect x="26" y="22" width="68" height="46" rx="4" fill="#0f172a" stroke="#334155" strokeWidth="1.5" />
          <text x="60" y="44" textAnchor="middle" fill="#e2e8f0" fontSize="10" fontWeight="900">7805</text>
          <text x="60" y="58" textAnchor="middle" fill="#94a3b8" fontSize="6.5" fontFamily="monospace">5V 1.5A</text>
          {[38, 60, 82].map((px) => (
            <line key={px} x1={px} y1="68" x2={px} y2="94" stroke="url(#silverMetal)" strokeWidth="3.4" />
          ))}
        </svg>
      );

    case "lcd_16x2":
      return (
        <svg width="190" height="110" viewBox="0 0 190 110" filter="url(#softShadow)">
          <rect x="14" y="10" width="162" height="90" rx="6" fill="#065f46" stroke="#047857" strokeWidth="2" />
          <rect x="26" y="18" width="138" height="60" rx="3" fill="#0f172a" />
          <rect x="32" y="24" width="126" height="48" rx="2" fill={powered ? "url(#lcdGreen)" : "#365314"} />
          {powered && (
            <>
              <text x="95" y="42" textAnchor="middle" fill="#1a2e05" fontSize="9" fontWeight="900" fontFamily="monospace">ZATOUNA 16x2</text>
              <text x="95" y="62" textAnchor="middle" fill="#1a2e05" fontSize="8" fontFamily="monospace">READY</text>
            </>
          )}
          {[30, 44, 58, 72, 86, 100, 114, 128, 142, 156].map((px) => (
            <line key={px} x1={px} y1="100" x2={px} y2="108" stroke="url(#silverMetal)" strokeWidth="2" />
          ))}
        </svg>
      );

    case "oled_096":
      return (
        <svg width="150" height="120" viewBox="0 0 150 120" filter="url(#softShadow)">
          <rect x="16" y="10" width="118" height="88" rx="5" fill="#1e293b" stroke="#334155" strokeWidth="1.5" />
          <rect x="32" y="20" width="86" height="58" rx="3" fill="#020617" stroke="#0ea5e9" strokeWidth="1" />
          {powered && (
            <>
              <text x="75" y="42" textAnchor="middle" fill="#38bdf8" fontSize="9" fontWeight="900" fontFamily="monospace">ZATOUNA</text>
              <text x="75" y="60" textAnchor="middle" fill="#7dd3fc" fontSize="7.5" fontFamily="monospace">SSD1306 OK</text>
            </>
          )}
          {[34, 48, 62, 76, 90, 104, 118].map((px) => (
            <circle key={px} cx={px} cy="106" r="3.4" fill="#fbbf24" stroke="#92400e" strokeWidth="0.7" />
          ))}
        </svg>
      );

    case "seven_segment":
      return (
        <svg width="130" height="150" viewBox="0 0 130 150" filter="url(#softShadow)">
          <rect x="22" y="12" width="86" height="112" rx="6" fill="#111827" stroke="#334155" strokeWidth="1.5" />
          {[
            [44, 26, 44, 62], [70, 26, 70, 62], [44, 66, 44, 102], [70, 66, 70, 102],
            [44, 26, 70, 26], [44, 64, 70, 64], [44, 104, 70, 104],
          ].map((seg, i) => (
            <line key={i} x1={seg[0]} y1={seg[1]} x2={seg[2]} y2={seg[3]} stroke={powered ? "#ef4444" : "#3f1d1d"} strokeWidth="6" strokeLinecap="round" />
          ))}
          {[34, 48, 62, 76, 90].map((px) => (
            <line key={px} x1={px} y1="124" x2={px} y2="142" stroke="url(#silverMetal)" strokeWidth="2.6" />
          ))}
        </svg>
      );

    case "pir":
      return (
        <svg width="130" height="120" viewBox="0 0 130 120" filter="url(#softShadow)">
          <rect x="12" y="14" width="106" height="80" rx="6" fill="#065f46" stroke="#047857" strokeWidth="1.5" />
          <circle cx="65" cy="54" r="34" fill="#f1f5f9" stroke="#cbd5e1" strokeWidth="2" />
          <circle cx="65" cy="54" r="26" fill="none" stroke="#94a3b8" strokeWidth="1.4" opacity="0.8" />
          {Array.from({ length: 24 }).map((_, i) => {
            const a = (i / 24) * Math.PI * 2;
            return (
              <line key={i} x1={65 + Math.cos(a) * 12} y1={54 + Math.sin(a) * 12} x2={65 + Math.cos(a) * 24} y2={54 + Math.sin(a) * 24} stroke="#cbd5e1" strokeWidth="1.1" />
            );
          })}
          <text x="65" y="110" textAnchor="middle" fill="#e2e8f0" fontSize="7.5" fontWeight="bold">HC-SR501</text>
        </svg>
      );

    case "mpu6050":
      return (
        <svg width="130" height="110" viewBox="0 0 130 110" filter="url(#softShadow)">
          <rect x="14" y="12" width="102" height="70" rx="4" fill="#1e3a8a" stroke="#1e40af" strokeWidth="1.5" />
          <rect x="40" y="26" width="50" height="42" rx="3" fill="#0f172a" stroke="#334155" />
          <text x="65" y="44" textAnchor="middle" fill="#e2e8f0" fontSize="7" fontFamily="monospace">MPU6050</text>
          <text x="65" y="58" textAnchor="middle" fill="#94a3b8" fontSize="5.5" fontFamily="monospace">GY-521</text>
          {[30, 46, 62, 78, 94].map((px) => (
            <circle key={px} cx={px} cy="92" r="3.6" fill="#fbbf24" stroke="#92400e" strokeWidth="0.7" />
          ))}
        </svg>
      );

    case "neopixel":
      return (
        <svg width="150" height="70" viewBox="0 0 150 70" filter="url(#softShadow)">
          <rect x="6" y="14" width="138" height="42" rx="4" fill="#0f172a" stroke="#334155" strokeWidth="1.4" />
          {Array.from({ length: 8 }).map((_, i) => (
            <rect
              key={i}
              x={14 + i * 16}
              y="24"
              width="12"
              height="22"
              rx="2"
              fill={powered ? ["#ef4444", "#f59e0b", "#22c55e", "#06b6d4", "#3b82f6", "#8b5cf6", "#ec4899", "#f97316"][i] : "#1e293b"}
              stroke="#0f172a"
            />
          ))}
          <text x="75" y="62" textAnchor="middle" fill="#e2e8f0" fontSize="7" fontWeight="bold">WS2812B</text>
        </svg>
      );

    case "fan":
      return (
        <svg width="120" height="120" viewBox="0 0 120 120" filter="url(#softShadow)">
          <rect x="6" y="6" width="108" height="108" rx="10" fill="#0f172a" stroke="#334155" strokeWidth="2" />
          <circle cx="60" cy="60" r="44" fill="none" stroke="#1e293b" strokeWidth="6" />
          {[0, 90, 180, 270].map((deg) => (
            <path
              key={deg}
              d="M60 60 Q74 40 62 24 Q48 34 60 60 Z"
              fill={powered ? "#38bdf8" : "#334155"}
              opacity={powered ? 0.9 : 0.7}
              transform={`rotate(${deg} 60 60)`}
            />
          ))}
          <circle cx="60" cy="60" r="8" fill="#94a3b8" />
        </svg>
      );

    case "lcd_20x4":
      return (
        <svg width="220" height="120" viewBox="0 0 220 120" filter="url(#softShadow)">
          <rect x="12" y="8" width="196" height="100" rx="6" fill="#065f46" stroke="#047857" strokeWidth="2" />
          <rect x="26" y="16" width="168" height="70" rx="3" fill="#0f172a" />
          <rect x="32" y="22" width="156" height="58" rx="2" fill={powered ? "url(#lcdGreen)" : "#365314"} />
          {powered && (
            <>
              <text x="110" y="38" textAnchor="middle" fill="#1a2e05" fontSize="8" fontWeight="900" fontFamily="monospace">ZATOUNA CIRCUIT STUDIO</text>
              <text x="110" y="52" textAnchor="middle" fill="#1a2e05" fontSize="7.5" fontFamily="monospace">20x4 READY</text>
              <text x="110" y="64" textAnchor="middle" fill="#1a2e05" fontSize="7.5" fontFamily="monospace">I2C 0x27</text>
              <text x="110" y="76" textAnchor="middle" fill="#1a2e05" fontSize="7.5" fontFamily="monospace">4 LINES OK</text>
            </>
          )}
          <rect x="196" y="20" width="10" height="60" rx="2" fill="#1e40af" stroke="#1e3a8a" />
        </svg>
      );

    case "dot_matrix":
      return (
        <svg width="150" height="150" viewBox="0 0 150 150" filter="url(#softShadow)">
          <rect x="14" y="14" width="122" height="96" rx="5" fill="#0f172a" stroke="#334155" strokeWidth="1.5" />
          <rect x="28" y="26" width="94" height="72" rx="3" fill="#020617" />
          {Array.from({ length: 8 }).map((_, r) =>
            Array.from({ length: 8 }).map((_, c) => {
              const on = powered && ((r + c) % 3 === 0 || r === 0 || c === 7);
              return <circle key={`${r}-${c}`} cx={34 + c * 12} cy={32 + r * 8.5} r="3.2" fill={on ? "#f87171" : "#1e293b"} />;
            })
          )}
          <text x="75" y="132" textAnchor="middle" fill="#e2e8f0" fontSize="8" fontWeight="bold">MAX7219 8x8</text>
        </svg>
      );

    case "resistor_array":
      return (
        <svg width="130" height="80" viewBox="0 0 130 80" filter="url(#softShadow)">
          <rect x="16" y="14" width="98" height="40" rx="4" fill="#0f172a" stroke="#334155" strokeWidth="1.4" />
          <circle cx="26" cy="20" r="2.4" fill="#94a3b8" />
          {Array.from({ length: 8 }).map((_, i) => (
            <line key={i} x1={22 + i * 12} y1="54" x2={22 + i * 12} y2="72" stroke="url(#silverMetal)" strokeWidth="2.4" />
          ))}
          <text x="65" y="38" textAnchor="middle" fill="#e2e8f0" fontSize="8" fontWeight="900">4×10k</text>
        </svg>
      );

    case "ic_generic":
      return (
        <svg width="120" height="100" viewBox="0 0 120 100" filter="url(#softShadow)">
          <rect x="18" y="14" width="84" height="48" rx="4" fill="#0f172a" stroke="#334155" strokeWidth="1.5" />
          <circle cx="28" cy="22" r="2.6" fill="#94a3b8" />
          {Array.from({ length: 4 }).map((_, i) => (
            <line key={`l${i}`} x1={26 + i * 12} y1="62" x2={26 + i * 12} y2="86" stroke="url(#silverMetal)" strokeWidth="2.6" />
          ))}
          {Array.from({ length: 4 }).map((_, i) => (
            <line key={`r${i}`} x1={74 + i * 12} y1="62" x2={74 + i * 12} y2="86" stroke="url(#silverMetal)" strokeWidth="2.6" />
          ))}
          <text x="60" y="44" textAnchor="middle" fill="#e2e8f0" fontSize="9" fontWeight="900">DIP-8</text>
        </svg>
      );

    case "stepper_motor":
      return (
        <svg width="140" height="140" viewBox="0 0 140 140" filter="url(#softShadow)">
          <circle cx="70" cy="56" r="42" fill="url(#silverMetal)" stroke="#475569" strokeWidth="2" />
          <circle cx="70" cy="56" r="26" fill="#334155" />
          <circle cx="70" cy="56" r="8" fill="#94a3b8" />
          <rect x="52" y="86" width="36" height="26" rx="3" fill="#1e293b" stroke="#334155" />
          <text x="70" y="104" textAnchor="middle" fill="#e2e8f0" fontSize="6.5" fontFamily="monospace">28BYJ</text>
          <text x="70" y="132" textAnchor="middle" fill="#e2e8f0" fontSize="7.5" fontWeight="bold">STEPPER</text>
        </svg>
      );

    case "speaker":
      return (
        <svg width="110" height="110" viewBox="0 0 110 110" filter="url(#softShadow)">
          <circle cx="55" cy="50" r="42" fill="#1e293b" stroke="#334155" strokeWidth="2" />
          <circle cx="55" cy="50" r="28" fill="#334155" />
          <circle cx="55" cy="50" r="12" fill="#0f172a" />
          <path d="M55 38 Q70 50 55 62 Q40 50 55 38 Z" fill={powered ? "#38bdf8" : "#475569"} opacity="0.85" />
          <line x1="36" y1="92" x2="36" y2="106" stroke="url(#silverMetal)" strokeWidth="3" />
          <line x1="74" y1="92" x2="74" y2="106" stroke="url(#silverMetal)" strokeWidth="3" />
          <text x="55" y="108" textAnchor="middle" fill="#e2e8f0" fontSize="6.5" fontFamily="monospace">8Ω</text>
        </svg>
      );

    default: {
      // generic body for parts without bespoke art yet: a labelled module
      // whose pins the canvas draws, so the part is usable immediately
      const spec = COMPONENT_CATALOG[kind as ComponentKind];
      const w = spec?.width ?? 110;
      const h = spec?.height ?? 90;
      return (
        <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} filter="url(#softShadow)">
          <rect x={4} y={4} width={w - 8} height={h - 8} rx={10} fill="url(#arduinoPcb)" stroke="#0e7490" strokeWidth={1.5} />
          <rect x={10} y={10} width={w - 20} height={h - 20} rx={7} fill="none" stroke="#e2e8f0" strokeOpacity={0.35} strokeWidth={1} />
          <text x={w / 2} y={h / 2 + 4} textAnchor="middle" fontSize={11} fill="#e2e8f0" fontWeight="700">
            {(spec?.nameEn ?? String(kind)).slice(0, 18)}
          </text>
        </svg>
      );
    }
  }
}

// ==========================================
// 7. التطبيق الرئيسي (Zatouna CircuitStudio Learning)
// ==========================================