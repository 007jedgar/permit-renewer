import { ALERT_EVERY, decide, inWindow, shouldIssue } from "./logic.ts";
import * as messages from "./messages.ts";
import { notify } from "./notify.ts";
import type { Env, State } from "./types.ts";
import { activePermitFor, Vpp } from "./vpp.ts";

const STATE_KEY = "state";
const PAUSE_KEY = "paused";

export default {
  async scheduled(_event, env, ctx): Promise<void> {
    ctx.waitUntil(run(env, Date.now()));
  },
} satisfies ExportedHandler<Env>;

export async function run(env: Env, now: number): Promise<void> {
  if (await env.STATE.get(PAUSE_KEY)) return;

  const state: State = (await env.STATE.get<State>(STATE_KEY, "json")) ?? {};
  const windowOpen = inWindow(now, env.WINDOW_START, env.WINDOW_END, env.TIMEZONE);
  if (decide(state, now, windowOpen) === "sleep") return;

  const save = (patch: Partial<State>) => env.STATE.put(STATE_KEY, JSON.stringify({ ...state, ...patch, lastSyncAt: now }));
  const settings = { plate: env.VP_PLATE, timeZone: env.TIMEZONE, windowStart: env.WINDOW_START, driftWarnAfter: env.DRIFT_WARN_AFTER };

  try {
    const vpp = await Vpp.login(env);
    const list = await vpp.listGuests();

    const active = activePermitFor(list.result, env.VP_PLATE, now);
    if (active) {
      const expiresAt = Date.parse(active.expiration_date);
      if (state.expiresAt === undefined) {
        await notify(env, messages.tracking(settings, expiresAt));
      }
      await save({ expiresAt, lastEvent: `tracking permit ${active.id}` });
      return;
    }

    if (!shouldIssue(state, windowOpen)) {
      await save({});
      return;
    }

    if (!list.meta.is_active_hour) throw new Error(list.meta.is_active_hour_error_message ?? "Outside guest hours");
    if (list.meta.available_guests_slots < 1) throw new Error("No guest permit slots available on the account");

    await vpp.issueGuest(env, now);
    const issued = activePermitFor((await vpp.listGuests()).result, env.VP_PLATE, now);
    if (!issued) throw new Error("Permit request succeeded, but no active permit shows up for the plate afterwards");

    const expiresAt = Date.parse(issued.expiration_date);
    await notify(env, messages.renewed(settings, expiresAt, state.expiresAt, now));
    await save({ expiresAt, lastAlertAt: undefined, lastEvent: `issued permit ${issued.id}` });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error("renewal run failed:", message);
    // Keep expiresAt as-is so the next minute retries.
    const alert = now - (state.lastAlertAt ?? 0) >= ALERT_EVERY;
    if (alert && (state.expiresAt !== undefined || windowOpen)) {
      await notify(env, messages.failed(settings, message));
      await save({ lastAlertAt: now, lastEvent: `error: ${message}` });
    } else {
      await save({ lastEvent: `error: ${message}` });
    }
  }
}
