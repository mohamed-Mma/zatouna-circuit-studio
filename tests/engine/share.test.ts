import { describe, expect, it } from "vitest";
import QRCode from "qrcode";
import jsQR from "jsqr";
import { inflateSync } from "node:zlib";
import { decodeShare, encodeShare, shareChunks, shareUrl } from "../../app/engine/share";
import { inviteLink } from "../../app/engine/collab";
import type { PlacedComponent, Wire } from "../../app/data/catalog";

const components: PlacedComponent[] = [
  { id: "uno", kind: "arduino_uno", x: 100, y: 120, isOn: true, sliderValue: 50 },
  { id: "led", kind: "led_red", x: 300, y: 200, isOn: true, sliderValue: 50 },
];
const wires: Wire[] = [{ id: "w1", fromCompId: "uno", fromPinId: "d9", toCompId: "led", toPinId: "anode", color: "#ef4444" }];

describe("project sharing", () => {
  it("round-trips a project through the URL token", () => {
    const token = encodeShare({ v: 1, name: "دائرة", components, wires });
    const back = decodeShare(token);
    expect(back?.components.length).toBe(2);
    expect(back?.components[0].kind).toBe("arduino_uno");
    expect(back?.wires[0].fromPinId).toBe("d9");
  });

  it("produces a URL-safe token", () => {
    const token = encodeShare({ v: 1, components, wires });
    expect(token).toMatch(/^[A-Za-z0-9_-]+$/);
  });

  it("rejects junk instead of throwing", () => {
    expect(decodeShare("not-a-real-token")).toBeNull();
    expect(decodeShare("")).toBeNull();
  });

  it("builds a share URL with the payload in the hash", () => {
    const url = shareUrl("https://example.com", "/app/", { v: 1, components, wires });
    expect(url.startsWith("https://example.com/app/#p=")).toBe(true);
    expect(decodeShare(url.split("#p=")[1])?.components.length).toBe(2);
  });

  it("splits long tokens into scannable chunks", () => {
    const chunks = shareChunks("x".repeat(2000), 900);
    expect(chunks.length).toBe(3);
    expect(chunks.join("")).toBe("x".repeat(2000));
  });

  it("renders an invite QR that decodes back to the room link", async () => {
    const link = inviteLink("ABC123", "https://example.com", "/app/");
    const dataUrl = await QRCode.toDataURL(link, { errorCorrectionLevel: "M", margin: 1, width: 512 });
    const png = decodePng(Uint8Array.from(atob(dataUrl.split(",")[1]), (c) => c.charCodeAt(0)));
    expect(jsQR(png.data, png.width, png.height)?.data).toBe(link);
  });

  it("renders a QR code that decodes back to the share URL", async () => {
    const url = shareUrl("https://example.com", "/app/", { v: 1, name: "t", components, wires });
    const dataUrl = await QRCode.toDataURL(url, { errorCorrectionLevel: "M", margin: 1, width: 512 });
    expect(dataUrl.startsWith("data:image/png;base64,")).toBe(true);

    // decode the PNG ourselves so the test proves the code is readable
    const base64 = dataUrl.split(",")[1];
    const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
    const png = decodePng(bytes);
    const decoded = jsQR(png.data, png.width, png.height);
    expect(decoded?.data).toBe(url);
  });
});

/** Minimal PNG reader for the 8-bit RGBA images the QR library emits (test-only). */
function decodePng(bytes: Uint8Array): { width: number; height: number; data: Uint8ClampedArray } {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let offset = 8;
  let width = 0;
  let height = 0;
  const idat: Uint8Array[] = [];
  while (offset < bytes.length) {
    const length = view.getUint32(offset);
    const type = String.fromCharCode(bytes[offset + 4], bytes[offset + 5], bytes[offset + 6], bytes[offset + 7]);
    const body = bytes.subarray(offset + 8, offset + 8 + length);
    if (type === "IHDR") {
      width = view.getUint32(offset + 8);
      height = view.getUint32(offset + 12);
      if (body[8] !== 8 || body[9] !== 6) throw new Error("unsupported PNG colour type");
    } else if (type === "IDAT") {
      idat.push(body);
    } else if (type === "IEND") {
      break;
    }
    offset += 12 + length;
  }
  const raw = new Uint8Array(inflateSync(concat(idat)));
  const out = new Uint8ClampedArray(width * height * 4);
  const stride = width * 4;
  let pos = 0;
  let prev = new Uint8Array(stride);
  for (let y = 0; y < height; y++) {
    const filter = raw[pos++];
    const line = raw.subarray(pos, pos + stride);
    pos += stride;
    const cur = new Uint8Array(stride);
    for (let x = 0; x < stride; x++) {
      const a = x >= 4 ? cur[x - 4] : 0;
      const b = prev[x];
      const c = x >= 4 ? prev[x - 4] : 0;
      let value = line[x];
      if (filter === 1) value += a;
      else if (filter === 2) value += b;
      else if (filter === 3) value += (a + b) >> 1;
      else if (filter === 4) {
        const p = a + b - c;
        const pa = Math.abs(p - a);
        const pb = Math.abs(p - b);
        const pc = Math.abs(p - c);
        value += pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      }
      cur[x] = value & 0xff;
    }
    out.set(cur, y * stride);
    prev = cur;
  }
  return { width, height, data: out };
}

function concat(parts: Uint8Array[]): Uint8Array {
  const total = parts.reduce((n, p) => n + p.length, 0);
  const out = new Uint8Array(total);
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}
