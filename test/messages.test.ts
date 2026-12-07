import { describe, expect, it } from "vitest";
import { failed, renewed, tracking } from "../src/messages.ts";

const s = { plate: "ABC1234", timeZone: "America/Chicago", windowStart: "13:00", driftWarnAfter: "15:00" };
const at = (iso: string) => Date.parse(iso);

describe("messages", () => {
  it("reports a renewal with the gap since the previous permit", () => {
    const m = renewed(s, at("2026-12-08T13:01:00-06:00"), at("2026-12-07T13:00:10-06:00"), at("2026-12-07T13:01:00-06:00"));
    expect(m.title).toBe("Permit renewed for ABC1234");
    expect(m.body).toBe("New permit expires Tue 1:01 PM. Gap since the last permit: about 1 min.");
    expect(m.tags).toEqual(["white_check_mark"]);
  });
  it("omits the gap for the first permit of a chain", () => {
    expect(renewed(s, at("2026-12-08T13:00:00-06:00")).body).toBe("New permit expires Tue 1:00 PM.");
  });
  it("warns once renewals drift past the threshold", () => {
    const m = renewed(s, at("2026-12-08T15:02:00-06:00"));
    expect(m.body).toContain('Renewals have drifted past 15:00. To move them back to 13:00, run "npm run pause"');
    expect(m.tags).toEqual(["warning"]);
  });
  it("tracks a permit issued by hand", () => {
    expect(tracking(s, at("2026-12-08T09:30:00-06:00")).body).toContain("expires at Tue 9:30 AM");
  });
  it("marks failures urgent", () => {
    const m = failed(s, "No guest permit slots available on the account");
    expect(m.priority).toBe("urgent");
    expect(m.body.split("\n")[0]).toBe("No guest permit slots available on the account");
  });
});
