import { describe, expect, it } from "vitest";
import { formatSketch } from "../../app/components/features/ArduinoIDE";

describe("IDE formatting", () => {
  it("re-indents a sketch by brace depth", () => {
    const source = `void setup() {
pinMode(13, OUTPUT);
if (true) {
digitalWrite(13, HIGH);
}
}
void loop() {}`;
    const formatted = formatSketch(source);
    expect(formatted).toContain("  pinMode(13, OUTPUT);");
    expect(formatted).toContain("    digitalWrite(13, HIGH);");
    expect(formatted.split("\n")[0]).toBe("void setup() {");
  });

  it("keeps already formatted code stable", () => {
    const source = `void loop() {
  digitalWrite(13, HIGH);
}`;
    expect(formatSketch(formatSketch(source))).toBe(formatSketch(source));
  });
});
