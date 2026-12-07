import type { State } from "./types.ts";

export const HOUR = 60 * 60 * 1000;
/** Re-check the API at least this often while idle (no chain, outside window). */
export const IDLE_SYNC_EVERY = HOUR;
/** Minimum gap between repeated failure alerts. */
export const ALERT_EVERY = HOUR;

/** "HH:MM" wall-clock time of `ms` in `timeZone`. */
export function clock(ms: number, timeZone: string): string {
  return new Intl.DateTimeFormat("en-GB", { timeZone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(ms);
}

/** Human time like "Tue 1:07 PM". */
export function pretty(ms: number, timeZone: string): string {
  return new Intl.DateTimeFormat("en-US", { timeZone, weekday: "short", hour: "numeric", minute: "2-digit" }).format(ms);
}

/** Inclusive start, exclusive end. Handles windows that wrap past midnight. */
export function inWindow(now: number, start: string, end: string, timeZone: string): boolean {
  const t = clock(now, timeZone);
  return start <= end ? t >= start && t < end : t >= start || t < end;
}

export type Decision = "sleep" | "sync";

/** Cheap pre-check run every minute, before touching the network. */
export function decide(state: State, now: number, windowOpen: boolean): Decision {
  if (state.expiresAt !== undefined) return now >= state.expiresAt ? "sync" : "sleep";
  if (windowOpen) return "sync";
  return now - (state.lastSyncAt ?? 0) >= IDLE_SYNC_EVERY ? "sync" : "sleep";
}

/** After syncing and finding no active permit: should we issue one now? */
export function shouldIssue(state: State, windowOpen: boolean): boolean {
  // Continuing a chain (the tracked permit just expired, or a previous
  // renewal attempt failed) always renews right away. Otherwise only start
  // a new chain inside the configured window.
  return state.expiresAt !== undefined || windowOpen;
}
