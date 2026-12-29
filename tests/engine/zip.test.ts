import { describe, expect, it } from "vitest";
import { createZip, crc32 } from "../../app/engine/zip";

const text = (bytes: Uint8Array) => new TextDecoder().decode(bytes);

describe("zip writer", () => {
  it("computes the standard CRC32 of a known string", () => {
    expect(crc32(new TextEncoder().encode("abc"))).toBe(0x352441c2);
    expect(crc32(new Uint8Array())).toBe(0);
  });

  it("writes a valid archive header, entries and end record", () => {
    const zip = createZip([
      { name: "sketch.ino", content: "void setup() {}" },
      { name: "README.md", content: "# Zatouna" },
    ]);
    const view = new DataView(zip.buffer);
    expect(view.getUint32(0, true)).toBe(0x04034b50);
    // end of central directory
    const endOffset = zip.length - 22;
    expect(view.getUint32(endOffset, true)).toBe(0x06054b50);
    expect(view.getUint16(endOffset + 8, true)).toBe(2);
    expect(view.getUint16(endOffset + 10, true)).toBe(2);
  });

  it("stores both file names and contents", () => {
    const zip = createZip([
      { name: "a.ino", content: "digitalWrite(9, HIGH);" },
      { name: "b.txt", content: "hello" },
    ]);
    const body = text(zip);
    expect(body).toContain("a.ino");
    expect(body).toContain("digitalWrite(9, HIGH);");
    expect(body).toContain("b.txt");
    expect(body).toContain("hello");
  });

  it("handles binary payloads and empty archives", () => {
    const zip = createZip([{ name: "raw.bin", content: new Uint8Array([0, 1, 2, 255]) }]);
    expect(new DataView(zip.buffer).getUint32(0, true)).toBe(0x04034b50);
    const empty = createZip([]);
    expect(new DataView(empty.buffer).getUint32(empty.length - 22, true)).toBe(0x06054b50);
    expect(new DataView(empty.buffer).getUint16(empty.length - 14, true)).toBe(0);
  });
});
