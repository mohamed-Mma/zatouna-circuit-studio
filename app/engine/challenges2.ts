// ==========================================
// Challenges 2.0 — التحديات
// A challenge is data: requirements the circuit must satisfy, hints,
// a solution preview and a time limit. Evaluation runs the real engine,
// so a challenge passes only when the circuit actually works.
// ==========================================
import type { ComponentKind, PlacedComponent, Wire } from "../data/catalog";
import { analyzeCircuit, type CircuitAnalysis } from "./index";
import type { BoardWiring } from "./netlist";
import { diagnose } from "./debug";

export type ChallengeCategory =
  | "beginner"
  | "intermediate"
  | "advanced"
  | "arduino"
  | "esp32"
  | "debug"
  | "breadboard";

export type Requirement =
  | { kind: "has"; parts: ComponentKind[]; label: string }
  | { kind: "powered"; part: ComponentKind; label: string }
  | { kind: "no-errors"; label: string }
  | { kind: "current-at-least"; part: ComponentKind; amps: number; label: string }
  | { kind: "current-below"; part: ComponentKind; amps: number; label: string }
  | { kind: "voltage-at-least"; part: ComponentKind; volts: number; label: string }
  | { kind: "not-burned"; part: ComponentKind; label: string }
  | { kind: "code-contains"; text: string; label: string }
  | { kind: "on-board"; part: ComponentKind; label: string }
  | { kind: "board-jumper"; label: string }
  | { kind: "board-link"; parts: [ComponentKind, ComponentKind]; label: string };

export interface ChallengeDef {
  id: string;
  title: string;
  description: string;
  category: ChallengeCategory;
  xp: number;
  timeLimitSec?: number;
  hints: string[];
  solutionText: string;
  solutionParts?: ComponentKind[];
  requirements: Requirement[];
  /** extra check for challenges that also ask for code */
  code?: string;
}

export interface CheckResult {
  label: string;
  ok: boolean;
}

export interface ChallengeResult {
  passed: boolean;
  checks: CheckResult[];
}

const partOf = (components: PlacedComponent[], kind: ComponentKind) => components.filter((c) => c.kind === kind);

function checkRequirement(
  requirement: Requirement,
  components: PlacedComponent[],
  analysis: CircuitAnalysis
): CheckResult {
  switch (requirement.kind) {
    case "has": {
      const ok = requirement.parts.every((kind) => partOf(components, kind).length > 0);
      return { label: requirement.label, ok };
    }
    case "powered": {
      const parts = partOf(components, requirement.part);
      const ok = parts.length > 0 && parts.some((p) => analysis.results[p.id]?.powered);
      return { label: requirement.label, ok };
    }
    case "no-errors": {
      const faults = diagnose(components, [], analysis).filter((f) => f.severity === "error");
      return { label: requirement.label, ok: faults.length === 0 };
    }
    case "current-at-least": {
      const parts = partOf(components, requirement.part);
      const ok = parts.some((p) => (analysis.results[p.id]?.currentMa ?? 0) >= requirement.amps * 1000);
      return { label: requirement.label, ok };
    }
    case "current-below": {
      const parts = partOf(components, requirement.part);
      const ok = parts.length > 0 && parts.every((p) => (analysis.results[p.id]?.currentMa ?? 0) < requirement.amps * 1000);
      return { label: requirement.label, ok };
    }
    case "voltage-at-least": {
      const parts = partOf(components, requirement.part);
      const ok = parts.some((p) => (analysis.results[p.id]?.voltage ?? 0) >= requirement.volts);
      return { label: requirement.label, ok };
    }
    case "not-burned": {
      const parts = partOf(components, requirement.part);
      const ok = parts.length > 0 && parts.every((p) => !analysis.results[p.id]?.burned);
      return { label: requirement.label, ok };
    }
    case "code-contains":
      return { label: requirement.label, ok: true };
    default:
      return { label: "unknown", ok: false };
  }
}

/** Evaluate a challenge against the current circuit. */
export function evaluateChallenge(
  challenge: ChallengeDef,
  components: PlacedComponent[],
  wires: Wire[],
  analysis = analyzeCircuit(components, wires),
  code?: string,
  boards: BoardWiring[] = []
): ChallengeResult {
  const checks: CheckResult[] = [];
  for (const requirement of challenge.requirements) {
    if (requirement.kind === "code-contains") {
      checks.push({ label: requirement.label, ok: !!code && code.includes(requirement.text) });
      continue;
    }
    if (requirement.kind === "no-errors") {
      const faults = diagnose(components, wires, analysis).filter((f) => f.severity === "error");
      checks.push({ label: requirement.label, ok: faults.length === 0 });
      continue;
    }
    if (requirement.kind === "on-board") {
      const plugged = boards.some((b) =>
        b.placements.some((p) => components.find((c) => c.id === p.compId)?.kind === requirement.part)
      );
      checks.push({ label: requirement.label, ok: plugged });
      continue;
    }
    if (requirement.kind === "board-jumper") {
      checks.push({ label: requirement.label, ok: boards.some((b) => (b.jumpers?.length ?? 0) > 0) });
      continue;
    }
    if (requirement.kind === "board-link") {
      // the two parts must share a node that exists only because of the board wiring
      const [kindA, kindB] = requirement.parts;
      const compA = components.filter((c) => c.kind === kindA);
      const compB = components.filter((c) => c.kind === kindB);
      const withBoards = analyzeCircuit(components, wires, boards);
      let ok = false;
      for (const a of compA) {
        for (const b of compB) {
          for (const node of withBoards.netlist.nodes) {
            const hasA = node.terminals.some((t) => t.compId === a.id);
            const hasB = node.terminals.some((t) => t.compId === b.id);
            if (hasA && hasB) ok = true;
          }
        }
      }
      checks.push({ label: requirement.label, ok });
      continue;
    }
    checks.push(checkRequirement(requirement, components, analysis));
  }
  return { passed: checks.length > 0 && checks.every((c) => c.ok), checks };
}

export const CHALLENGES_2: ChallengeDef[] = [
  {
    id: "ch-led-basic",
    title: "أضئ الليد",
    description: "وصّل بطارية 9V ومقاومة 220Ω وليد أحمر بحيث الليد يضيء من غير ما يتحرق.",
    category: "beginner",
    xp: 30,
    hints: ["المقاومة بتحمي الليد من التيار الزيادة.", "الكاثود يروح للأرضي."],
    solutionText: "بطارية → مقاومة 220Ω → أنود الليد → كاثود → أرضي البطارية.",
    solutionParts: ["battery_9v", "resistor_220", "led_red"],
    requirements: [
      { kind: "has", parts: ["battery_9v", "resistor_220", "led_red"], label: "المكونات المطلوبة موجودة" },
      { kind: "powered", part: "led_red", label: "الليد مضيء" },
      { kind: "not-burned", part: "led_red", label: "الليد مش محروق" },
      { kind: "no-errors", label: "مفيش أخطاء في الدائرة" },
    ],
  },
  {
    id: "ch-divider",
    title: "مقسم جهد",
    description: "اعمل مقسم جهد من مقاومتين 1kΩ على مصدر 9V.",
    category: "beginner",
    xp: 35,
    hints: ["مقاومتين متساويتين معناها نص الجهد.", "المقسم بين الطرفين والجهد الكلي على التوالي."],
    solutionText: "9V → R1 1k → نقطة الوسط → R2 1k → أرضي.",
    solutionParts: ["battery_9v", "resistor_1k", "resistor_1k"],
    requirements: [
      { kind: "has", parts: ["battery_9v", "resistor_1k"], label: "مصدر ومقاومات موجودة" },
      { kind: "no-errors", label: "مفيش أخطاء" },
    ],
  },
  {
    id: "ch-arduino-led",
    title: "LED على الأردوينو",
    description: "وصّل ليد على طرف رقمي من الأردوينو مع مقاومة، واكتب كود يخليه يرمش.",
    category: "arduino",
    xp: 50,
    hints: ["D9 طرف رقمي.", "pinMode ثم digitalWrite."],
    solutionText: "D9 → 220Ω → LED → GND، وكود blink في setup/loop.",
    solutionParts: ["arduino_uno", "resistor_220", "led_red"],
    requirements: [
      { kind: "has", parts: ["arduino_uno", "resistor_220", "led_red"], label: "أردوينو وليد ومقاومة" },
      { kind: "no-errors", label: "مفيش أخطاء في التوصيل" },
      { kind: "code-contains", text: "digitalWrite", label: "الكود بيستخدم digitalWrite" },
    ],
    code: "digitalWrite",
  },
  {
    id: "ch-ultrasonic",
    title: "قياس مسافة",
    description: "وصّل حساس HC-SR04 بالأردوينو واقرأ المسافة على Serial.",
    category: "arduino",
    xp: 55,
    hints: ["Trig مخرج و Echo مدخل.", "المسافة = المدة / 58."],
    solutionText: "VCC→5V، GND→GND، Trig→D9، Echo→D10.",
    solutionParts: ["arduino_uno", "ultrasonic"],
    requirements: [
      { kind: "has", parts: ["arduino_uno", "ultrasonic"], label: "أردوينو وحساس موجودين" },
      { kind: "powered", part: "ultrasonic", label: "الحساس متغذي" },
      { kind: "no-errors", label: "مفيش أخطاء" },
      { kind: "code-contains", text: "pulseIn", label: "الكود بيستخدم pulseIn" },
    ],
    code: "pulseIn",
  },
  {
    id: "ch-esp32-sensor",
    title: "ESP32 وحساس I2C",
    description: "وصّل شاشة OLED على ESP32 عبر I2C من غير ما تعدي 3.3V.",
    category: "esp32",
    xp: 60,
    hints: ["SDA على D21 و SCL على D22.", "ESP32 مش بيدعم 5V على الأطراف."],
    solutionText: "OLED VCC→3V3، GND→GND، SDA→D21، SCL→D22.",
    solutionParts: ["esp32", "oled_096"],
    requirements: [
      { kind: "has", parts: ["esp32", "oled_096"], label: "ESP32 وشاشة موجودين" },
      { kind: "powered", part: "oled_096", label: "الشاشة متغذية" },
      { kind: "no-errors", label: "مفيش أخطاء جهد" },
    ],
  },
  {
    id: "ch-debug-short",
    title: "صلّح القصر",
    description: "الدائرة فيها قصر بين الموجب والأرضي. صلّحها وخلي الليد يضيء.",
    category: "debug",
    xp: 45,
    hints: ["شوف الفاحص: هيقولك فين القصر.", "شيل السلك المباشر بين VCC و GND."],
    solutionText: "افصل السلك المباشر بين الموجب والأرضي، وخلّي المسار يعدي على المقاومة والليد.",
    solutionParts: ["battery_9v", "resistor_220", "led_red"],
    requirements: [
      { kind: "powered", part: "led_red", label: "الليد مضيء" },
      { kind: "no-errors", label: "مفيش أخطاء بعد الإصلاح" },
    ],
  },
  {
    id: "ch-i2c-display",
    title: "شاشة I2C",
    description: "وصّل شاشة LCD على الأردوينو عبر I2C واطبع عليها نص.",
    category: "intermediate",
    xp: 50,
    hints: ["SDA على A4 و SCL على A5.", "مكتبة LiquidCrystal_I2C."],
    solutionText: "LCD VCC→5V، GND→GND، SDA→A4، SCL→A5.",
    solutionParts: ["arduino_uno", "lcd_i2c"],
    requirements: [
      { kind: "has", parts: ["arduino_uno", "lcd_i2c"], label: "أردوينو وشاشة موجودين" },
      { kind: "powered", part: "lcd_i2c", label: "الشاشة متغذية" },
      { kind: "no-errors", label: "مفيش أخطاء" },
    ],
  },
  {
    id: "ch-motor-driver",
    title: "محرك بدريفر",
    description: "شغّل محرك DC من بطارية 12V باستخدام L298N.",
    category: "advanced",
    xp: 70,
    hints: ["البطارية على V12 و GND.", "المحرك على OUT1 و OUT2."],
    solutionText: "بطارية → L298N V12/GND، والمحرك على OUT1/OUT2.",
    solutionParts: ["battery_pack_blue", "l298n", "dc_motor"],
    requirements: [
      { kind: "has", parts: ["battery_pack_blue", "l298n", "dc_motor"], label: "المكونات موجودة" },
      { kind: "powered", part: "dc_motor", label: "المحرك بيدور" },
      { kind: "no-errors", label: "مفيش أخطاء" },
    ],
  },
  {
    id: "ch-timed-led",
    title: "تحدي سريع: ليد في دقيقة",
    description: "وصّل ليد آمن في أقل من دقيقة.",
    category: "beginner",
    xp: 25,
    timeLimitSec: 60,
    hints: ["مقاومة 220Ω كفاية مع 9V."],
    solutionText: "بطارية → 220Ω → LED → أرضي.",
    solutionParts: ["battery_9v", "resistor_220", "led_red"],
    requirements: [
      { kind: "powered", part: "led_red", label: "الليد مضيء" },
      { kind: "not-burned", part: "led_red", label: "مش محروق" },
    ],
  },
];

const BREADBOARD_CHALLENGES: ChallengeDef[] = [
  {
    id: "ch-bb-plug",
    title: "ركّب الليد على البريدة",
    description: "حط الليد على البريدة بحيث أطرافه تدخل الفتحات، وشغّله من البطارية.",
    category: "breadboard",
    xp: 30,
    hints: ["اسحب الليد على البريدة من زر «البريدة»", "الفتحات في نفس العمود متوصلة"],
    solutionText: "ليد مركّب في عمود واحد وطرف موجب متوصل بالبطارية.",
    solutionParts: ["breadboard", "led_red", "battery_9v"],
    requirements: [
      { kind: "has", parts: ["breadboard"], label: "بريدة في المشروع" },
      { kind: "on-board", part: "led_red", label: "الليد مركّب في فتحات البريدة" },
      { kind: "powered", part: "led_red", label: "الليد منوّر" },
    ],
  },
  {
    id: "ch-bb-jumper",
    title: "وصلة على البريدة",
    description: "وصّل عمودين على البريدة بوصلة سلك، وخلي التيار يوصل من غير سلك مباشر بين القطعتين.",
    category: "breadboard",
    xp: 40,
    hints: ["اختار فتحتين واضغط «وصلة بين الفتحتين»"],
    solutionText: "قطعتان في عمودين مختلفين، ووصلة بين العمودين.",
    solutionParts: ["breadboard", "resistor_1k", "led_red"],
    requirements: [
      { kind: "has", parts: ["breadboard"], label: "بريدة في المشروع" },
      { kind: "board-jumper", label: "في وصلة بين فتحتين" },
      { kind: "on-board", part: "led_red", label: "الليد مركّب على البريدة" },
    ],
  },
  {
    id: "ch-bb-link",
    title: "وصّل المقاومة بالليد عبر البريدة",
    description: "خلي المقاومة والليد يتوصلوا كهربائياً من خلال البريدة نفسها، من غير سلك مباشر بينهم.",
    category: "breadboard",
    xp: 50,
    hints: ["ركّب الطرفين في نفس العمود", "أو استخدم وصلة بين العمودين"],
    solutionText: "الليد والمقاومة في نفس الشبكة عن طريق البريدة.",
    solutionParts: ["breadboard", "resistor_1k", "led_red"],
    requirements: [
      { kind: "has", parts: ["breadboard"], label: "بريدة في المشروع" },
      { kind: "board-link", parts: ["led_red", "resistor_1k"], label: "الليد والمقاومة متوصلين عبر البريدة" },
    ],
  },
];

CHALLENGES_2.push(...BREADBOARD_CHALLENGES);

export function challengesByCategory(category: ChallengeCategory): ChallengeDef[] {
  return CHALLENGES_2.filter((challenge) => challenge.category === category);
}

export const CHALLENGE_CATEGORIES: ChallengeCategory[] = ["beginner", "intermediate", "advanced", "arduino", "esp32", "debug", "breadboard"];

export const categoryLabel = (category: ChallengeCategory): string =>
  ({
    beginner: "مبتدئ",
    intermediate: "متوسط",
    advanced: "متقدم",
    arduino: "أردوينو",
    esp32: "ESP32",
    debug: "تصحيح أخطاء",
    breadboard: "لوحة تجارب",
  })[category];

/** A learner can write their own challenge: a list of required parts. */
export function customChallenge(title: string, parts: ComponentKind[], xp = 30): ChallengeDef {
  return {
    id: `custom-${title.replace(/\s+/g, "-").toLowerCase()}`,
    title,
    description: "تحدي من إنشائك.",
    category: "intermediate",
    xp,
    hints: [],
    solutionText: "ابنِ الدائرة بالمكونات المطلوبة.",
    solutionParts: parts,
    requirements: [
      { kind: "has", parts, label: "المكونات المطلوبة موجودة" },
      { kind: "no-errors", label: "مفيش أخطاء" },
    ],
  };
}

export interface ChallengeProgress {
  solved: string[];
  attempts: Record<string, number>;
}

export const emptyChallengeProgress = (): ChallengeProgress => ({ solved: [], attempts: {} });

export function recordAttempt(progress: ChallengeProgress, id: string, passed: boolean): ChallengeProgress {
  const attempts = { ...progress.attempts, [id]: (progress.attempts[id] ?? 0) + 1 };
  const solved = passed && !progress.solved.includes(id) ? [...progress.solved, id] : progress.solved;
  return { solved, attempts };
}

export function challengeProgressPercent(progress: ChallengeProgress): number {
  return Math.round((progress.solved.length / CHALLENGES_2.length) * 100);
}
