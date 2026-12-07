import { describe, expect, it } from "vitest";
import { decide, HOUR, inWindow, shouldIssue } from "../src/logic.ts";
import { activePermitFor, summarize } from "../src/vpp.ts";

const TZ = "America/Chicago";
// 2026-12-07 13:30 CST == 19:30 UTC
const at = (hhmm: string) => Date.parse(`2026-12-07T${hhmm}:00-06:00`);

describe("inWindow", () => {
  it("handles a same-day window", () => {
    expect(inWindow(at("13:00"), "13:00", "14:00", TZ)).toBe(true);
    expect(inWindow(at("13:59"), "13:00", "14:00", TZ)).toBe(true);
    expect(inWindow(at("14:00"), "13:00", "14:00", TZ)).toBe(false);
    expect(inWindow(at("08:40"), "13:00", "14:00", TZ)).toBe(false);
  });
  it("handles a window that wraps midnight", () => {
    expect(inWindow(at("23:30"), "23:00", "01:00", TZ)).toBe(true);
    expect(inWindow(at("00:30"), "23:00", "01:00", TZ)).toBe(true);
    expect(inWindow(at("12:00"), "23:00", "01:00", TZ)).toBe(false);
  });
});

describe("decide", () => {
  it("sleeps while the tracked permit is valid", () => {
    expect(decide({ expiresAt: at("13:05") }, at("13:04"), true)).toBe("sleep");
  });
  it("syncs as soon as the tracked permit expires", () => {
    expect(decide({ expiresAt: at("13:05") }, at("13:05"), false)).toBe("sync");
  });
  it("syncs every minute inside the window when nothing is tracked", () => {
    expect(decide({ lastSyncAt: at("13:29") }, at("13:30"), true)).toBe("sync");
  });
  it("syncs only hourly outside the window when nothing is tracked", () => {
    expect(decide({ lastSyncAt: at("08:00") }, at("08:30"), false)).toBe("sleep");
    expect(decide({ lastSyncAt: at("08:00") }, at("08:00") + HOUR, false)).toBe("sync");
    expect(decide({}, at("08:00"), false)).toBe("sync");
  });
});

describe("shouldIssue", () => {
  it("always continues a chain", () => expect(shouldIssue({ expiresAt: 1 }, false)).toBe(true));
  it("starts a new chain only inside the window", () => {
    expect(shouldIssue({}, true)).toBe(true);
    expect(shouldIssue({}, false)).toBe(false);
  });
});

describe("activePermitFor", () => {
  const p = (id: number, plate: string, exp: string) => ({ id, licence_plate: plate, expiration_date: exp, is_active: true });
  it("matches plates loosely and ignores expired or other cars", () => {
    const list = [
      p(1, "ABC1234", "2026-12-07T10:00:00-06:00"),
      p(2, "XYZ9876", "2026-12-08T10:00:00-06:00"),
      p(3, "abc 1234", "2026-12-08T13:05:00-06:00"),
    ];
    expect(activePermitFor(list, "ABC1234", at("13:30"))?.id).toBe(3);
    expect(activePermitFor(list.slice(0, 2), "ABC1234", at("13:30"))).toBeUndefined();
  });
});

describe("summarize", () => {
  it("flattens DRF error bodies", () => {
    expect(summarize({ detail: "Nope" })).toBe("Nope");
    expect(summarize({ licence_plate: ["Already exists"] })).toBe("licence_plate: Already exists");
  });
});
