import { describe, expect, it } from "vitest";
import { CACHE_NAME, formatBytes, isStandalone, nextUpdateState, storageReport } from "../../app/engine/pwa";

describe("pwa helpers", () => {
  it("formats byte sizes", () => {
    expect(formatBytes(0)).toBe("0 B");
    expect(formatBytes(512)).toBe("512 B");
    expect(formatBytes(2048)).toBe("2.0 KB");
    expect(formatBytes(5 * 1024 * 1024)).toBe("5.0 MB");
  });

  it("reports storage usage", () => {
    const report = storageReport({ usage: 1024 * 1024, quota: 100 * 1024 * 1024 });
    expect(report.percent).toBe(1);
    expect(report.text).toContain("MB");
    expect(storageReport().percent).toBe(0);
  });

  it("detects standalone mode", () => {
    expect(isStandalone({ matchMedia: () => ({ matches: true }) })).toBe(true);
    expect(isStandalone({ matchMedia: () => ({ matches: false }) })).toBe(false);
    expect(isStandalone({})).toBe(false);
  });

  it("walks the update state machine", () => {
    expect(nextUpdateState("idle", "check")).toBe("checking");
    expect(nextUpdateState("checking", "found")).toBe("ready");
    expect(nextUpdateState("ready", "apply")).toBe("applied");
    expect(nextUpdateState("ready", "fail")).toBe("error");
    expect(nextUpdateState("idle", "apply")).toBe("idle");
  });

  it("has a versioned cache name", () => {
    expect(CACHE_NAME).toMatch(/^zatouna-v\d+$/);
  });
});
