import { describe, expect, it } from "vitest";
import { runSketch, tokenize, type BoardIO } from "../../app/engine/arduinoRuntime";

function fakeBoard(overrides: Partial<BoardIO> = {}) {
  const calls: string[] = [];
  const pins = new Map<number, number>();
  const io: BoardIO = {
    pinMode: (pin, mode) => {
      calls.push(`pinMode(${pin},${mode})`);
    },
    digitalWrite: (pin, value) => {
      pins.set(pin, value);
      calls.push(`digitalWrite(${pin},${value})`);
    },
    digitalRead: (pin) => pins.get(pin) ?? 0,
    analogRead: () => 512,
    analogWrite: (pin, value) => calls.push(`analogWrite(${pin},${value})`),
    delay: (ms) => calls.push(`delay(${ms})`),
    millis: () => 0,
    micros: () => 0,
    ...overrides,
  };
  return { io, calls, pins };
}

describe("tokenizer", () => {
  it("strips comments and preprocessor lines", () => {
    const tokens = tokenize('#include <Servo.h>\n// hi\nint a = 1; /* block */\n');
    expect(tokens.map((t) => t.value)).toContain("int");
    expect(tokens.some((t) => t.value === "Servo")).toBe(false);
    expect(tokens.some((t) => t.value === "hi")).toBe(false);
  });
});

describe("sketch execution", () => {
  it("runs setup and loop with GPIO calls", () => {
    const { io, calls } = fakeBoard();
    const result = runSketch(
      `void setup() { pinMode(13, OUTPUT); }
       void loop() { digitalWrite(13, HIGH); delay(500); digitalWrite(13, LOW); delay(500); }`,
      io,
      { loopIterations: 2 }
    );
    expect(result.ok).toBe(true);
    expect(result.loopRuns).toBe(2);
    expect(calls.filter((c) => c === "digitalWrite(13,1)")).toHaveLength(2);
    expect(calls.filter((c) => c === "delay(500)")).toHaveLength(4);
    expect(result.timeMs).toBe(2000);
  });

  it("writes to the serial monitor", () => {
    const { io } = fakeBoard();
    const result = runSketch(
      `void setup() { Serial.begin(9600); Serial.println("Zatouna"); Serial.print(42); }
       void loop() {}`,
      io
    );
    expect(result.serial).toBe("Zatouna\n42");
  });

  it("evaluates variables, loops and arithmetic", () => {
    const { io } = fakeBoard();
    const result = runSketch(
      `void setup() {
         int total = 0;
         for (int i = 1; i <= 5; i++) { total += i; }
         Serial.println(total);
         float half = total / 2.0;
         Serial.println(half);
       }
       void loop() {}`,
      io
    );
    expect(result.ok).toBe(true);
    expect(result.serial).toBe("15\n7.50\n");

  });

  it("handles if/else and while", () => {
    const { io } = fakeBoard();
    const result = runSketch(
      `void setup() {
         int a = 7;
         if (a > 10) { Serial.println("big"); } else { Serial.println("small"); }
         int n = 0;
         while (n < 3) { n++; }
         Serial.println(n);
       }
       void loop() {}`,
      io
    );
    expect(result.serial).toBe("small\n3\n");
  });

  it("calls user functions with parameters", () => {
    const { io } = fakeBoard();
    const result = runSketch(
      `int double_it(int x) { return x * 2; }
       void setup() { Serial.println(double_it(21)); }
       void loop() {}`,
      io
    );
    expect(result.serial).toBe("42\n");
  });

  it("reads analog and digital inputs from the board", () => {
    const { io } = fakeBoard({ analogRead: (pin) => (pin === 14 ? 1023 : 0), digitalRead: (pin) => (pin === 7 ? 1 : 0) });
    const result = runSketch(
      `void setup() {
         Serial.println(analogRead(A0));
         Serial.println(digitalRead(7));
       }
       void loop() {}`,
      io
    );
    expect(result.serial).toBe("1023\n1\n");
  });

  it("stops a runaway loop instead of hanging", () => {
    const { io } = fakeBoard();
    const result = runSketch(`void setup() { while (true) { } } void loop() {}`, io, { maxSteps: 5000 });
    expect(result.ok).toBe(false);
    expect(result.error?.message).toContain("budget");
  });

  it("reports an unknown function with its line", () => {
    const { io } = fakeBoard();
    const result = runSketch(`void setup() {\n  notAFunction(1);\n}\nvoid loop() {}`, io);
    expect(result.ok).toBe(false);
    expect(result.error?.message).toContain("unknown function");
    expect(result.error?.line).toBe(2);
  });

  it("protects against division by zero", () => {
    const { io } = fakeBoard();
    const result = runSketch(`void setup() { int z = 0; int x = 5 / z; } void loop() {}`, io);
    expect(result.ok).toBe(false);
    expect(result.error?.message).toContain("division by zero");
  });

  it("supports map, constrain and abs", () => {
    const { io } = fakeBoard();
    const result = runSketch(
      `void setup() {
         Serial.println(map(512, 0, 1023, 0, 255));
         Serial.println(constrain(300, 0, 255));
         Serial.println(abs(-7));
       }
       void loop() {}`,
      io
    );
    expect(result.serial.split("\n").filter(Boolean)).toEqual(["127", "255", "7"]);
  });

  it("advances millis with delay", () => {
    const { io } = fakeBoard();
    const result = runSketch(`void setup() { delay(1500); Serial.println(millis()); } void loop() {}`, io);
    expect(result.serial.trim()).toBe("1500");
  });

  it("keeps HIGH and LOW working as booleans", () => {
    const { io, calls } = fakeBoard();
    runSketch(`void setup() { pinMode(9, OUTPUT); digitalWrite(9, HIGH); digitalWrite(9, LOW); } void loop() {}`, io);
    expect(calls).toContain("digitalWrite(9,1)");
    expect(calls).toContain("digitalWrite(9,0)");
  });
});

describe("interrupts", () => {
  const sketch = `
volatile int count = 0;
void onChange() { count = count + 1; }
void setup() { pinMode(2, INPUT); attachInterrupt(digitalPinToInterrupt(2), onChange, CHANGE); }
void loop() { delay(1); }
`;

  it("runs the handler when the pin changes level", () => {
    let level = 0;
    let reads = 0;
    const io = {
      pinMode: () => {},
      digitalWrite: () => {},
      digitalRead: () => {
        reads++;
        // flips every other sample so the handler fires more than once
        if (reads % 2 === 0) level = level ? 0 : 1;
        return level;
      },
      analogRead: () => 0,
      analogWrite: () => {},
      delay: () => {},
      millis: () => 0,
      micros: () => 0,
    };
    const result = runSketch(sketch, io, { loopIterations: 12 });
    expect(result.ok).toBe(true);
    expect(result.interruptFires).toBeGreaterThan(0);
  });

  it("does not fire when nothing is attached", () => {
    const io = {
      pinMode: () => {},
      digitalWrite: () => {},
      digitalRead: () => 1,
      analogRead: () => 0,
      analogWrite: () => {},
      delay: () => {},
      millis: () => 0,
      micros: () => 0,
    };
    const result = runSketch("void setup(){} void loop(){ delay(1); }", io, { loopIterations: 5 });
    expect(result.ok).toBe(true);
    expect(result.interruptFires ?? 0).toBe(0);
  });

  it("stops firing after detachInterrupt", () => {
    let level = 0;
    const io = {
      pinMode: () => {},
      digitalWrite: () => {},
      digitalRead: () => {
        level = level ? 0 : 1;
        return level;
      },
      analogRead: () => 0,
      analogWrite: () => {},
      delay: () => {},
      millis: () => 0,
      micros: () => 0,
    };
    const result = runSketch(
      `volatile int n = 0;
       void isr() { n = n + 1; }
       void setup() { attachInterrupt(2, isr, CHANGE); detachInterrupt(2); }
       void loop() { delay(1); }`,
      io,
      { loopIterations: 6 }
    );
    expect(result.ok).toBe(true);
    expect(result.interruptFires ?? 0).toBe(0);
  });
});
