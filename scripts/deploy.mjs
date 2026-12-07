// Typecheck, test, upload secrets from .env, and deploy with settings from .env.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { c, readEnv, ROOT, SECRET_KEYS, SHELL, VAR_KEYS, wranglerQuiet } from "./lib.mjs";

export function deploy({ skipChecks = false } = {}) {
  const env = readEnv();
  const missing = SECRET_KEYS.filter((k) => !env[k]);
  if (missing.length) throw new Error(`Missing in .env: ${missing.join(", ")}. Run \`npm run setup\`.`);

  if (!skipChecks) execFileSync("npm", ["run", "-s", "check"], { cwd: ROOT, stdio: "inherit", shell: SHELL });

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "permit-secrets-"));
  const file = path.join(dir, "secrets.json");
  try {
    fs.writeFileSync(file, JSON.stringify(Object.fromEntries(SECRET_KEYS.map((k) => [k, env[k]]))), { mode: 0o600 });
    wranglerQuiet(["secret", "bulk", file]);
    console.log(`  ${c.green("✔")} Uploaded encrypted secrets`);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }

  const vars = VAR_KEYS.filter((k) => env[k]).flatMap((k) => ["--var", `${k}:${env[k]}`]);
  wranglerQuiet(["deploy", ...vars]);
  console.log(`  ${c.green("✔")} Deployed the Worker`);
  console.log(`  ${c.green("✔")} Scheduled the every-minute check`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  try {
    deploy();
    console.log(c.green("\n✔ Deployed."));
  } catch (e) {
    console.error(c.red(`\n✖ ${e.message}`));
    process.exit(1);
  }
}
