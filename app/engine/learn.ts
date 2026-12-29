// ==========================================
// Zatouna Learn 2.0 — التعليم
// Courses, lessons, quizzes, bookmarks and certificates as data plus
// small pure helpers, so progress is testable and stored locally.
// ==========================================

export type Level = "beginner" | "intermediate" | "advanced";
export type CourseTrack = "electricity" | "electronics" | "arduino" | "esp32" | "sensors" | "robotics" | "iot";

export interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
  answer: number;
  explanation: string;
}

export interface Lesson {
  id: string;
  title: string;
  minutes: number;
  summary: string;
  steps: string[];
  quiz: QuizQuestion[];
  /** a circuit the lesson asks the learner to build */
  exercise?: { title: string; parts: string[]; hint: string };
}

export interface Course {
  id: string;
  title: string;
  track: CourseTrack;
  level: Level;
  description: string;
  lessons: Lesson[];
  certificate: string;
}

const q = (id: string, question: string, options: string[], answer: number, explanation: string): QuizQuestion => ({
  id,
  question,
  options,
  answer,
  explanation,
});

export const COURSES: Course[] = [
  {
    id: "basics-electricity",
    title: "أساسيات الكهرباء",
    track: "electricity",
    level: "beginner",
    description: "الجهد والتيار والمقاومة وقانون أوم من الصفر.",
    certificate: "شهادة أساسيات الكهرباء",
    lessons: [
      {
        id: "voltage-current",
        title: "الجهد والتيار",
        minutes: 8,
        summary: "الجهد فرق في الطاقة، والتيار حركة الشحنة. الاتنين لازم يكونوا في دايرة مقفولة.",
        steps: [
          "الجهد (V) هو الضغط الكهربائي، وبيتقاس بالفولت.",
          "التيار (I) هو كمية الشحنة اللي بتعدي في الثانية، وبيتقاس بالأمبير.",
          "من غير مسار مقفول مفيش تيار، حتى لو فيه جهد.",
        ],
        quiz: [
          q("q1", "إيه اللي بيمر في الدائرة؟", ["الجهد", "التيار", "المقاومة"], 1, "التيار هو حركة الشحنة."),
          q("q2", "لو الدائرة مفتوحة، التيار يساوي؟", ["صفر", "أقصى قيمة", "نفس الجهد"], 0, "المسار المفتوح معناه مفيش تيار."),
        ],
      },
      {
        id: "ohms-law",
        title: "قانون أوم",
        minutes: 10,
        summary: "V = I × R، وأي واحد من التلاتة يتحسب من التانيين.",
        steps: ["اضرب التيار في المقاومة تحصل على الجهد.", "اقسم الجهد على المقاومة تحصل على التيار.", "اقسم الجهد على التيار تحصل على المقاومة."],
        quiz: [q("q1", "بطارية 9V على مقاومة 1kΩ، التيار؟", ["9mA", "90mA", "0.9mA"], 0, "I = 9/1000 = 9mA.")],
        exercise: { title: "LED آمن", parts: ["battery_9v", "resistor_220", "led_red"], hint: "وصّل المقاومة على التوالي مع الليد." },
      },
      {
        id: "series-parallel",
        title: "التوالي والتوازي",
        minutes: 9,
        summary: "التوالي بيجمع المقاومات، والتوازي بيقلل المقاومة الكلية.",
        steps: ["في التوالي: R = R1 + R2.", "في التوازي: 1/R = 1/R1 + 1/R2.", "التوالي بيقسم الجهد، والتوازي بيقسم التيار."],
        quiz: [q("q1", "مقاومتان 1kΩ على التوازي = ؟", ["2kΩ", "500Ω", "1kΩ"], 1, "1/R = 1/1000 + 1/1000 → R = 500Ω.")],
      },
    ],
  },
  {
    id: "electronics-core",
    title: "الإلكترونيات الأساسية",
    track: "electronics",
    level: "beginner",
    description: "المكثفات والملفات والدايود والترانزستور.",
    certificate: "شهادة الإلكترونيات",
    lessons: [
      {
        id: "capacitors",
        title: "المكثفات",
        minutes: 10,
        summary: "المكثف بيخزن شحنة، وبيشحن بثابت زمني τ = R×C.",
        steps: ["بعد τ واحد بيوصل 63% من جهد المصدر.", "بعد 5τ بيعتبر مشحون.", "المكثف بيمنع التيار المستمر بعد الشحن."],
        quiz: [q("q1", "R=1kΩ و C=100µF، قيمة τ؟", ["0.1s", "1s", "10ms"], 0, "τ = 1000 × 100e-6 = 0.1s.")],
        exercise: { title: "شحن مكثف", parts: ["battery_9v", "resistor_1k", "capacitor"], hint: "افتح مختبر الزمن وشوف منحنى الشحن." },
      },
      {
        id: "diodes",
        title: "الدايود",
        minutes: 8,
        summary: "الدايود بيمرر التيار في اتجاه واحد بهبوط جهد حوالي 0.7V.",
        steps: ["الأنود للكاثود = مرور.", "الكاثود للأنود = منع.", "دايود الزينر بيثبت الجهد في الاتجاه العكسي."],
        quiz: [q("q1", "هبوط جهد دايود سيليكون؟", ["0.2V", "0.7V", "3V"], 1, "حوالي 0.7V.")],
      },
      {
        id: "transistors",
        title: "الترانزستور كمفتاح",
        minutes: 12,
        summary: "تيار صغير على القاعدة بيفتح تيار كبير بين المجمع والباعث.",
        steps: ["وصّل الباعث بالأرضي.", "الحمل بين المجمع والتغذية.", "مقاومة على القاعدة تحميها."],
        quiz: [q("q1", "الترانزستور NPN بيتحكم فيه بـ؟", ["الجهد على المجمع", "تيار القاعدة", "الأرضي"], 1, "تيار القاعدة هو إشارة التحكم.")],
      },
    ],
  },
  {
    id: "arduino-start",
    title: "ابدأ مع الأردوينو",
    track: "arduino",
    level: "beginner",
    description: "من أول blink لحد قراءة الحساسات.",
    certificate: "شهادة الأردوينو",
    lessons: [
      {
        id: "blink",
        title: "أول برنامج: Blink",
        minutes: 10,
        summary: "pinMode و digitalWrite و delay.",
        steps: ["حدد الطرف كمخرج.", "اكتب HIGH ثم LOW.", "استخدم delay للوقت."],
        quiz: [q("q1", "إيه وظيفة pinMode؟", ["تحديد اتجاه الطرف", "قراءة الجهد", "ضبط الساعة"], 0, "بتحدد مدخل أو مخرج.")],
        exercise: { title: "LED على D9", parts: ["arduino_uno", "resistor_220", "led_red"], hint: "D9 → مقاومة → أنود الليد، والكاثود للأرضي." },
      },
      {
        id: "analog-read",
        title: "القراءة التناظرية",
        minutes: 9,
        summary: "analogRead بترجع 0..1023 لجهد 0..5V.",
        steps: ["الطرف A0 بياخد 10 بت.", "القيمة 512 تعني 2.5V تقريبًا.", "استخدم map لتحويل القيمة."],
        quiz: [q("q1", "أقصى قيمة analogRead؟", ["255", "1023", "65535"], 1, "10 بت = 1023.")],
      },
      {
        id: "serial",
        title: "Serial Monitor",
        minutes: 6,
        summary: "Serial.begin ثم print/println للمتابعة.",
        steps: ["ابدأ بـ Serial.begin(9600).", "اطبع القيم في loop.", "راقب المخرجات في الـ IDE."],
        quiz: [q("q1", "إيه لازم يتعمل قبل الطباعة؟", ["Serial.begin", "delay", "pinMode"], 0, "لازم تبدأ الاتصال الأول.")],
      },
    ],
  },
  {
    id: "esp32-iot",
    title: "ESP32 وإنترنت الأشياء",
    track: "esp32",
    level: "intermediate",
    description: "منطق 3.3V، واي فاي، ونشر بيانات الحساسات.",
    certificate: "شهادة ESP32",
    lessons: [
      {
        id: "esp32-basics",
        title: "ESP32 والمستوى المنطقي",
        minutes: 10,
        summary: "ESP32 بيشتغل على 3.3V، ومدخلاته مش بتتحمل 5V.",
        steps: ["استخدم منظم جهد لو المصدر 5V.", "متعرضش أطراف الإدخال لأكثر من 3.3V.", "الـ PWM بيختلف عن الأردوينو."],
        quiz: [q("q1", "أقصى جهد على طرف ESP32؟", ["5V", "3.3V", "12V"], 1, "3.3V منطق، والأقصى حوالي 3.6V.")],
      },
      {
        id: "esp32-wifi",
        title: "WiFi في سطور",
        minutes: 8,
        summary: "الاتصال بالشبكة ورفع قراءة حساس.",
        steps: ["WiFi.begin(ssid, password).", "استنى الاتصال.", "ابعت القراءة لخدمة سحابية."],
        quiz: [q("q1", "إيه اللي محتاجه غير الكود؟", ["شبكة واي فاي", "مقاومة", "مكثف"], 0, "الاتصال نفسه محتاج شبكة.")],
      },
    ],
  },
  {
    id: "iot-starter",
    title: "إنترنت الأشياء",
    track: "iot",
    level: "advanced",
    description: "من الحساس للوحة تحكم على الإنترنت.",
    certificate: "شهادة IoT",
    lessons: [
      {
        id: "iot-architecture",
        title: "معمارية IoT",
        minutes: 10,
        summary: "حساس → متحكم → شبكة → خدمة → مستخدم.",
        steps: ["الحساس بيجمع البيانات.", "المتحكم بيعالجها وبيبعت.", "الخدمة بتخزن وتعرض."],
        quiz: [q("q1", "الترتيب الصح؟", ["خدمة → حساس → متحكم", "حساس → متحكم → خدمة", "متحكم → حساس → خدمة"], 1, "البيانات بتبدأ من الحساس وتنتهي عند المستخدم.")],
      },
      {
        id: "iot-mqtt",
        title: "بروتوكول MQTT",
        minutes: 9,
        summary: "نشر واشتراك على موضوعات خفيفة.",
        steps: ["broker وسيط.", "publish على topic.", "subscribe لاستقبال."],
        quiz: [q("q1", "MQTT بيستخدم نموذج؟", ["نشر/اشتراك", "طلب/رد", "بث"], 0, "Publish/Subscribe.")],
      },
    ],
  },
  {
    id: "sensors-core",
    title: "الحساسات",
    track: "sensors",
    level: "beginner",
    description: "أنواع الحساسات وطريقة قراءتها.",
    certificate: "شهادة الحساسات",
    lessons: [
      {
        id: "sensor-types",
        title: "رقمي وتناظري",
        minutes: 8,
        summary: "بعض الحساسات بترجع 0/1 وبعضها قيمة متغيرة.",
        steps: ["الحساس الرقمي زي PIR بيرجع HIGH أو LOW.", "التناظري زي LDR بيرجع جهد متغير.", "اختار الطرف المناسب لنوع الحساس."],
        quiz: [q("q1", "LDR بيرجع إشارة؟", ["رقمية", "تناظرية", "PWM"], 1, "LDR بيغير مقاومته مع الضوء، فبتتقري تناظريًا.")],
      },
      {
        id: "sensor-dht",
        title: "الحرارة والرطوبة",
        minutes: 9,
        summary: "DHT11 بيقرا الحرارة والرطوبة على طرف رقمي واحد.",
        steps: ["مكتبة DHT.", "readTemperature و readHumidity.", "بين القراءتين لازم وقت."],
        quiz: [q("q1", "DHT11 بيتوصل بكام طرف إشارة؟", ["1", "2", "4"], 0, "طرف بيانات واحد.")],
        exercise: { title: "قراءة DHT11", parts: ["arduino_uno", "dht11"], hint: "VCC و GND، والبيانات على D2." },
      },
    ],
  },
  {
    id: "sensors-robotics",
    title: "الحساسات والروبوتات",
    track: "robotics",
    level: "intermediate",
    description: "قياس المسافة، الحركة، والتحكم في المحركات.",
    certificate: "شهادة الروبوتات",
    lessons: [
      {
        id: "ultrasonic",
        title: "حساس المسافة HC-SR04",
        minutes: 10,
        summary: "نبضة على Trig وقياس زمن Echo.",
        steps: ["Trig نبضة 10µs.", "اقرأ مدة Echo.", "المسافة = المدة / 58 سم."],
        quiz: [q("q1", "المسافة بالسنتيمتر =؟", ["المدة × 58", "المدة / 58", "المدة / 2"], 1, "المدة بالميكروثانية ÷ 58 = سم.")],
        exercise: { title: "قياس مسافة", parts: ["arduino_uno", "ultrasonic"], hint: "VCC و GND، ثم Trig على D9 و Echo على D10." },
      },
      {
        id: "motors",
        title: "التحكم في المحركات",
        minutes: 12,
        summary: "L298N بيوفر اتجاه وسرعة لمحركين.",
        steps: ["غذي L298N من البطارية.", "وصّل الأرضي المشترك.", "IN1/IN2 بيحددوا الاتجاه."],
        quiz: [q("q1", "ليه لازم أرضي مشترك؟", ["عشان السرعة", "عشان الإشارة تبقى مرجعها واحد", "عشان الجهد"], 1, "من غير مرجع مشترك الإشارة مش هتتقرأ.")],
        exercise: { title: "محرك بدريفر", parts: ["battery_pack_blue", "l298n", "dc_motor"], hint: "بطارية → V12، والمحرك على OUT1/OUT2." },
      },
    ],
  },
];

export interface LearnProgress {
  completedLessons: string[];
  quizScores: Record<string, number>;
  bookmarks: string[];
  certificates: string[];
}

export const emptyProgress = (): LearnProgress => ({
  completedLessons: [],
  quizScores: {},
  bookmarks: [],
  certificates: [],
});

export interface LearningPath {
  id: string;
  title: string;
  level: Level;
  courses: string[];
}

export const LEARNING_PATHS: LearningPath[] = [
  { id: "path-beginner", title: "مسار المبتدئ", level: "beginner", courses: ["basics-electricity", "electronics-core", "arduino-start"] },
  { id: "path-intermediate", title: "مسار المتوسط", level: "intermediate", courses: ["arduino-start", "sensors-robotics", "esp32-iot"] },
  { id: "path-advanced", title: "مسار المتقدم", level: "advanced", courses: ["esp32-iot", "sensors-robotics"] },
];

export const allLessons = (): { course: Course; lesson: Lesson }[] =>
  COURSES.flatMap((course) => course.lessons.map((lesson) => ({ course, lesson })));

export const lessonsByLevel = (level: Level): { course: Course; lesson: Lesson }[] =>
  allLessons().filter((entry) => entry.course.level === level);

export const lessonsByTrack = (track: CourseTrack): { course: Course; lesson: Lesson }[] =>
  allLessons().filter((entry) => entry.course.track === track);

/** Score a quiz: returns correct count and whether the lesson passes (>= 70%). */
export function gradeQuiz(lesson: Lesson, answers: Record<string, number>): { correct: number; total: number; passed: boolean; wrong: string[] } {
  const wrong: string[] = [];
  let correct = 0;
  for (const question of lesson.quiz) {
    if (answers[question.id] === question.answer) correct++;
    else wrong.push(question.id);
  }
  const total = lesson.quiz.length;
  return { correct, total, passed: total > 0 ? correct / total >= 0.7 : true, wrong };
}

/** Mark a lesson complete; a quiz score is stored when there was a quiz. */
export function completeLessonProgress(progress: LearnProgress, lesson: Lesson, score?: number): LearnProgress {
  const completedLessons = progress.completedLessons.includes(lesson.id)
    ? progress.completedLessons
    : [...progress.completedLessons, lesson.id];
  const quizScores = score === undefined ? progress.quizScores : { ...progress.quizScores, [lesson.id]: score };
  return { ...progress, completedLessons, quizScores };
}

export function toggleBookmark(progress: LearnProgress, lessonId: string): LearnProgress {
  const bookmarks = progress.bookmarks.includes(lessonId)
    ? progress.bookmarks.filter((id) => id !== lessonId)
    : [...progress.bookmarks, lessonId];
  return { ...progress, bookmarks };
}

export function courseProgress(course: Course, progress: LearnProgress): { done: number; total: number; percent: number; complete: boolean } {
  const total = course.lessons.length;
  const done = course.lessons.filter((lesson) => progress.completedLessons.includes(lesson.id)).length;
  return { done, total, percent: total ? Math.round((done / total) * 100) : 0, complete: total > 0 && done === total };
}

/** A certificate is issued once every lesson of the course is complete. */
export function issueCertificate(course: Course, progress: LearnProgress): LearnProgress {
  if (!courseProgress(course, progress).complete) return progress;
  if (progress.certificates.includes(course.certificate)) return progress;
  return { ...progress, certificates: [...progress.certificates, course.certificate] };
}

export function pathProgress(path: LearningPath, progress: LearnProgress): number {
  const courses = COURSES.filter((course) => path.courses.includes(course.id));
  const lessons = courses.flatMap((course) => course.lessons);
  if (lessons.length === 0) return 0;
  const done = lessons.filter((lesson) => progress.completedLessons.includes(lesson.id)).length;
  return Math.round((done / lessons.length) * 100);
}

export function searchLessons(query: string): { course: Course; lesson: Lesson }[] {
  const q = query.trim().toLowerCase();
  if (!q) return allLessons();
  return allLessons().filter(
    ({ course, lesson }) =>
      lesson.title.toLowerCase().includes(q) ||
      lesson.summary.toLowerCase().includes(q) ||
      course.title.toLowerCase().includes(q)
  );
}

const PROGRESS_KEY = "zatouna-learn-progress";

export function loadProgress(): LearnProgress {
  try {
    const raw = localStorage.getItem(PROGRESS_KEY);
    if (!raw) return emptyProgress();
    const parsed = JSON.parse(raw) as Partial<LearnProgress>;
    return { ...emptyProgress(), ...parsed };
  } catch {
    return emptyProgress();
  }
}

export function saveProgress(progress: LearnProgress): void {
  try {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress));
  } catch {}
}
