// Shared helpers for the setup/deploy/status scripts.
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import { fileURLToPath } from "node:url";

export const ROOT = fileURLToPath(new URL("..", import.meta.url));
export const ENV_FILE = fileURLToPath(new URL("../.env", import.meta.url));

/** Values sent to the Worker as encrypted secrets. */
export const SECRET_KEYS = ["VP_EMAIL", "VP_PASSWORD", "VP_LOGIN_URL", "VP_PLATE", "VP_STATE", "VP_MAKE", "VP_MODEL", "VP_COLOR", "NTFY_TOPIC"];
/** Non-secret settings, passed to `wrangler deploy --var`. Defaults live in wrangler.jsonc. */
export const VAR_KEYS = ["TIMEZONE", "WINDOW_START", "WINDOW_END", "DRIFT_WARN_AFTER"];

export const c = {
  bold: (s) => `\x1b[1m${s}\x1b[22m`,
  dim: (s) => `\x1b[2m${s}\x1b[22m`,
  green: (s) => `\x1b[32m${s}\x1b[39m`,
  yellow: (s) => `\x1b[33m${s}\x1b[39m`,
  red: (s) => `\x1b[31m${s}\x1b[39m`,
  cyan: (s) => `\x1b[36m${s}\x1b[39m`,
};

export function readEnv() {
  if (!fs.existsSync(ENV_FILE)) return {};
  return Object.fromEntries(
    fs
      .readFileSync(ENV_FILE, "utf8")
      .split("\n")
      .filter((l) => /^[A-Z_]+=/.test(l))
      .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).trim()]),
  );
}

export function writeEnv(env) {
  const line = (k) => `${k}=${env[k] ?? ""}`;
  const body = `# permit-renewer settings. Never commit this file (it is gitignored).
# Re-run \`npm run setup\` to change these, or edit and run \`npm run deploy\`.

# vppermits login
VP_LOGIN_URL=${env.VP_LOGIN_URL ?? ""}
${line("VP_EMAIL")}
${line("VP_PASSWORD")}

# Vehicle to keep permitted
${["VP_PLATE", "VP_STATE", "VP_MAKE", "VP_MODEL", "VP_COLOR"].map(line).join("\n")}

# Private ntfy topic for notifications (https://ntfy.sh/<topic>)
${line("NTFY_TOPIC")}

# Schedule (24h clock, in TIMEZONE)
${VAR_KEYS.map(line).join("\n")}
`;
  fs.writeFileSync(ENV_FILE, body, { mode: 0o600 });
}

/** Parse https://vppermits.com/<property>/<portal>/login. */
export function parseLoginUrl(url) {
  let u;
  try {
    u = new URL(url);
  } catch {
    return null;
  }
  const [, sub, portal] = u.pathname.split("/");
  if (!/vppermits\.com$/.test(u.hostname) || !sub || !portal) return null;
  return { sub, portal };
}

// npm and npx are .cmd scripts on Windows, which need a shell to run.
export const SHELL = process.platform === "win32";

export function wrangler(args, opts = {}) {
  return execFileSync("npx", ["wrangler", ...args], { cwd: ROOT, encoding: "utf8", shell: SHELL, ...opts });
}

/** Runs wrangler quietly; prints its output only if it fails. */
export function wranglerQuiet(args) {
  const r = spawnSync("npx", ["wrangler", ...args], { cwd: ROOT, encoding: "utf8", shell: SHELL });
  if (r.status !== 0) {
    process.stdout.write(r.stdout ?? "");
    process.stderr.write(r.stderr ?? "");
    throw new Error(`wrangler ${args[0]} failed (see output above)`);
  }
}

export function wranglerLive(args) {
  const r = spawnSync("npx", ["wrangler", ...args], { cwd: ROOT, stdio: "inherit", shell: SHELL });
  if (r.status !== 0) throw new Error(`wrangler ${args[0]} failed`);
}
