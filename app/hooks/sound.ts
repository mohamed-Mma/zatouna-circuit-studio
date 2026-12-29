// أصوات الواجهة متولدة بـ Web Audio: من غير ملفات صوت، وشغالة أوفلاين.
const KEY = "zatouna-muted";

export type SoundName = "welcome" | "add" | "connect" | "remove" | "error" | "success";

// [التردد Hz، البداية بالثانية، المدة بالثانية]
const SOUNDS: Record<SoundName, { wave: OscillatorType; notes: [number, number, number][] }> = {
  welcome: { wave: "sine", notes: [[523, 0, 0.18], [659, 0.11, 0.18], [784, 0.22, 0.2], [1047, 0.35, 0.45]] },
  add: { wave: "sine", notes: [[440, 0, 0.07], [660, 0.05, 0.09]] },
  connect: { wave: "square", notes: [[880, 0, 0.04], [1320, 0.045, 0.06]] },
  remove: { wave: "sine", notes: [[380, 0, 0.08], [240, 0.06, 0.12]] },
  error: { wave: "sawtooth", notes: [[220, 0, 0.14], [165, 0.14, 0.22]] },
  success: { wave: "triangle", notes: [[659, 0, 0.12], [880, 0.1, 0.12], [1319, 0.2, 0.3]] },
};

let context: AudioContext | null = null;
let muted: boolean | null = null;

export function isMuted(): boolean {
  if (muted === null) {
    try {
      muted = localStorage.getItem(KEY) === "1";
    } catch {
      muted = false;
    }
  }
  return muted;
}

export function setMuted(value: boolean) {
  muted = value;
  try {
    localStorage.setItem(KEY, value ? "1" : "0");
  } catch {}
}

/** المتصفح بيسمح بالصوت بس بعد ضغطة من المستخدم، فبنتنادى من جوه الضغطة. */
export function unlockAudio() {
  try {
    context ??= new AudioContext();
    if (context.state === "suspended") void context.resume();
  } catch {}
}

export function playSound(name: SoundName) {
  if (isMuted() || !context) return;
  const { wave, notes } = SOUNDS[name];
  const volume = wave === "square" || wave === "sawtooth" ? 0.03 : 0.08;
  for (const [frequency, delay, length] of notes) {
    const start = context.currentTime + delay;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = wave;
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start(start);
    oscillator.stop(start + length + 0.02);
  }
}
