// Notification texts. Kept free of runtime dependencies besides logic.ts so
// docs/tapes/notifications.ts can import them directly with Node.
import { clock, pretty } from "./logic.ts";

export interface Message {
  title: string;
  body: string;
  priority?: "default" | "high" | "urgent";
  tags?: string[];
}

interface Settings {
  plate: string;
  timeZone: string;
  windowStart: string;
  driftWarnAfter: string;
}

export function tracking(s: Settings, expiresAt: number): Message {
  return {
    title: `Tracking permit for ${s.plate}`,
    body: `Found an active permit. It will be renewed automatically when it expires at ${pretty(expiresAt, s.timeZone)}.`,
    tags: ["eyes"],
  };
}

export function renewed(s: Settings, expiresAt: number, previousExpiry?: number, now = Date.now()): Message {
  const drifted = clock(expiresAt, s.timeZone) > s.driftWarnAfter;
  const gap = previousExpiry === undefined ? "" : ` Gap since the last permit: about ${Math.max(1, Math.round((now - previousExpiry) / 60_000))} min.`;
  const drift = drifted
    ? `\nRenewals have drifted past ${s.driftWarnAfter}. To move them back to ${s.windowStart}, run "npm run pause", let the permit lapse, then "npm run resume" before ${s.windowStart}.`
    : "";
  return {
    title: `Permit renewed for ${s.plate}`,
    body: `New permit expires ${pretty(expiresAt, s.timeZone)}.${gap}${drift}`,
    tags: drifted ? ["warning"] : ["white_check_mark"],
  };
}

export function failed(s: Settings, reason: string): Message {
  return {
    title: `Permit renewal FAILED for ${s.plate}`,
    body: `${reason}\nRetrying every minute. You may need to issue the permit yourself.`,
    priority: "urgent",
    tags: ["rotating_light"],
  };
}

export function connected(plate: string): Message {
  return {
    title: "permit-renewer is connected",
    body: `You'll get a message here every time ${plate}'s permit is renewed, or if a renewal fails.`,
    tags: ["wave"],
  };
}
