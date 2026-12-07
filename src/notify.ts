import type { Env } from "./types.ts";
import type { Message } from "./messages.ts";

export async function notify(
  env: Env,
  msg: Message,
): Promise<void> {
  try {
    const res = await fetch(`https://ntfy.sh/${encodeURIComponent(env.NTFY_TOPIC)}`, {
      method: "POST",
      headers: {
        Title: msg.title,
        Priority: msg.priority ?? "default",
        ...(msg.tags?.length ? { Tags: msg.tags.join(",") } : {}),
      },
      body: msg.body,
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) console.error(`ntfy returned HTTP ${res.status}`);
  } catch (e) {
    // A notification failure must never block a renewal.
    console.error("ntfy failed", e);
  }
}
