// Shows what the deployed Worker currently believes.
import { c, readEnv, wrangler } from "./lib.mjs";

const DEMO = process.env.PERMIT_RENEWER_DEMO === "1";
const env = DEMO ? { VP_PLATE: "ABC1234", TIMEZONE: "America/Chicago", NTFY_TOPIC: "permit-10b2657d2b288434e2bc21fe" } : readEnv();
const tz = env.TIMEZONE || "America/Chicago";
const demoState = () => {
  const exp = new Date();
  exp.setHours(13, 1, 12, 0);
  if (exp < Date.now()) exp.setDate(exp.getDate() + 1);
  return JSON.stringify({ expiresAt: +exp, lastSyncAt: +exp - 86_400_000 + 5_000, lastEvent: "issued permit 6031187" });
};
const get = (key) => {
  if (DEMO) return key === "state" ? demoState() : "";
  try {
    const v = wrangler(["kv", "key", "get", key, "--binding", "STATE", "--remote"], { stdio: ["ignore", "pipe", "ignore"] }).trim();
    return v === "Value not found" ? "" : v;
  } catch {
    return "";
  }
};
const fmt = (ms) => (ms ? new Date(ms).toLocaleString("en-US", { timeZone: tz, weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : c.dim("none"));

const raw = get("state");
const s = raw ? JSON.parse(raw) : {};
const paused = Boolean(get("paused"));
const left = s.expiresAt ? s.expiresAt - Date.now() : 0;
const h = Math.floor(left / 3_600_000);
const m = Math.floor((left % 3_600_000) / 60_000);

console.log();
console.log(`  ${c.bold("Vehicle")}         ${env.VP_PLATE ?? "?"}`);
console.log(`  ${c.bold("Renewing")}        ${paused ? c.yellow("paused") : c.green("on")}`);
const next = paused ? "" : c.dim(`  (next one is issued at ${env.WINDOW_START || "13:00"})`);
console.log(`  ${c.bold("Permit expires")}  ${s.expiresAt ? fmt(s.expiresAt) + (left > 0 ? c.dim(`  (in ${h}h ${m}m)`) : "") : c.dim("no permit tracked") + next}`);
console.log(`  ${c.bold("Last checked")}    ${fmt(s.lastSyncAt)}`);
console.log(`  ${c.bold("Last event")}      ${s.lastEvent ?? c.dim("none")}`);
if (env.NTFY_TOPIC) console.log(`  ${c.bold("Notifications")}   https://ntfy.sh/${env.NTFY_TOPIC}`);
console.log();
