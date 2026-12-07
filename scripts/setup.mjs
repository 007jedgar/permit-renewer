// Interactive setup: collects settings, checks the vppermits login, and deploys.
//
//   npm run setup            real setup
//   npm run setup -- --demo  walk through with a fake account; nothing is
//                            contacted or deployed (used to record the docs)
import crypto from "node:crypto";
import readline from "node:readline";
import qrcode from "qrcode-terminal";
import { deploy } from "./deploy.mjs";
import { c, parseLoginUrl, readEnv, VAR_KEYS, wrangler, wranglerLive, writeEnv } from "./lib.mjs";

const [major, minor] = process.versions.node.split(".").map(Number);
if (major < 22 || (major === 22 && minor < 18)) {
  console.error(`\npermit-renewer needs Node.js 22.18 or newer (you have ${process.versions.node}).\nInstall the LTS version from https://nodejs.org and run \`npm install\` again.\n`);
  process.exit(1);
}
// Imported after the version check: older Node versions can't load .ts files.
const { connected } = await import("../src/messages.ts");

const DEMO = process.argv.includes("--demo") || process.env.PERMIT_RENEWER_DEMO === "1";
const API = "https://api.vppermits.com/api/";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- prompts ----------

const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
let muted = false;
rl._writeToOutput = (s) => {
  if (!muted) rl.output.write(s);
  else if (s.includes("\n")) rl.output.write("\n");
  else if (s.length === 1) rl.output.write("•");
};

function pause(message) {
  return new Promise((resolve) => rl.question(`  ${message} `, () => resolve()));
}

function ask(question, { def, secret = false, validate } = {}) {
  const hint = def ? c.dim(secret ? " (Enter to keep current)" : ` (${def})`) : "";
  return new Promise((resolve) => {
    const loop = () => {
      rl.question(`  ${question}${hint}: `, (raw) => {
        muted = false;
        const v = raw.trim() || def || "";
        if (!raw.trim() && def) {
          // Show the accepted default on the answer line instead of leaving it blank.
          readline.moveCursor(process.stdout, 0, -1);
          readline.clearLine(process.stdout, 0);
          process.stdout.write(`  ${question}: ${secret ? "•".repeat(8) : def}\n`);
        }
        const err = !v ? "Required." : validate?.(v);
        if (err) {
          console.log(c.red(`    ${err}`));
          return loop();
        }
        resolve(v);
      });
      muted = secret;
    };
    loop();
  });
}

async function choose(question, options) {
  console.log(`  ${question}`);
  options.forEach((o, i) => console.log(`    ${c.cyan(String(i + 1))}. ${o}`));
  const n = await ask("Choice", {
    def: "1",
    validate: (v) => (Number(v) >= 1 && Number(v) <= options.length ? null : `Pick 1-${options.length}.`),
  });
  return Number(n) - 1;
}

const step = (n, total, title) => console.log(`\n${c.bold(c.cyan(`[${n}/${total}]`))} ${c.bold(title)}\n`);
const ok = (s) => console.log(`  ${c.green("✔")} ${s}`);
const warn = (s) => console.log(`  ${c.yellow("!")} ${s}`);
const fail = (s) => {
  console.log(`\n  ${c.red("✖")} ${s}\n`);
  rl.close();
  process.exit(1);
};

// ---------- vppermits ----------

async function vppLogin(url, email, password) {
  if (DEMO) {
    await sleep(700);
    return {
      property: { name: "Maple Court Apartments" },
      unit: "214",
      list: {
        result: [],
        meta: { available_guests_slots: 2, guest_hours_start: "07:00:00", guest_hours_finish: "07:00:00" },
      },
      history: [
        { licence_plate: "ABC1234", licence_state: "TX", make: "Honda", model: "Civic", color: "Silver" },
        { licence_plate: "XYZ9876", licence_state: "TX", make: "Ford", model: "Escape", color: "White" },
      ],
    };
  }
  const { sub, portal } = parseLoginUrl(url);
  const post = await fetch(API + "token/access/", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email, password, portal, property_sub_domain: sub, remember_me: false }),
  });
  const data = await post.json().catch(() => ({}));
  if (!post.ok || !data.access) throw new Error(data.detail || `Login failed (HTTP ${post.status})`);
  const get = (p) => fetch(API + p, { headers: { authorization: `Bearer ${data.access}` } }).then((r) => r.json());
  const [list, archive] = await Promise.all([get("guest/vehicles/"), get("guest/archive/").catch(() => ({ result: [] }))]);
  return { property: data.property_info ?? {}, unit: data.user_info?.unit_number, list, history: [...list.result, ...(archive.result ?? [])] };
}

// ---------- main ----------

const TOTAL = 5;
const prev = DEMO ? {} : readEnv();
const env = { ...prev };

console.log(`\n${c.bold("permit-renewer setup")}${DEMO ? c.yellow("  (demo mode: nothing is saved or deployed)") : ""}`);
console.log(c.dim("Keeps your vppermits.com guest permit renewed automatically."));

// 1. Cloudflare
step(1, TOTAL, "Cloudflare account");
let who = "";
if (DEMO) {
  await sleep(500);
  who = "you@example.com";
} else {
  try {
    who = wrangler(["whoami"], { stdio: ["ignore", "pipe", "pipe"] }).match(/associated with the email (\S+?)\.?\s/)?.[1] ?? "";
  } catch {}
  if (!who) {
    console.log("  A browser window will open so you can log in to (or create) a free Cloudflare account.");
    wranglerLive(["login"]);
    who = wrangler(["whoami"]).match(/associated with the email (\S+?)\.?\s/)?.[1] ?? "your account";
  }
}
ok(`Logged in to Cloudflare as ${c.bold(who)}`);

// 2. vppermits login
step(2, TOTAL, "vppermits login");
console.log(c.dim("  Open vppermits.com, go to your property's login page and copy the URL."));
console.log(c.dim("  It looks like https://vppermits.com/<your-property>/tenant/login\n"));
let account;
for (;;) {
  env.VP_LOGIN_URL = await ask("Login page URL", {
    def: prev.VP_LOGIN_URL,
    validate: (v) => (parseLoginUrl(v) ? null : "That doesn't look like https://vppermits.com/<property>/tenant/login"),
  });
  env.VP_EMAIL = await ask("Email", { def: prev.VP_EMAIL });
  env.VP_PASSWORD = await ask("Password", { def: prev.VP_PASSWORD, secret: true });
  try {
    account = await vppLogin(env.VP_LOGIN_URL, env.VP_EMAIL, env.VP_PASSWORD);
    break;
  } catch (e) {
    console.log(c.red(`    ${e.message}. Try again.\n`));
  }
}
const meta = account.list.meta;
ok(`Logged in to ${c.bold(account.property.name ?? "your property")}${account.unit ? `, unit ${account.unit}` : ""}`);
ok(`Guest permit slots available: ${meta.available_guests_slots}`);
const hoursStart = meta.guest_hours_start?.slice(0, 5);
const hoursEnd = meta.guest_hours_finish?.slice(0, 5);
const allDay = hoursStart === hoursEnd;
ok(allDay ? "Guest permits can be issued any time and last 24 hours" : `Guest hours: ${hoursStart} to ${hoursEnd}`);

// 3. Vehicle
step(3, TOTAL, "Vehicle");
const seen = new Map();
for (const v of account.history) seen.set(v.licence_plate.toUpperCase(), v);
const known = [...seen.values()];
let vehicle;
if (known.length) {
  const i = await choose("Which vehicle should stay permitted?", [
    ...known.map((v) => `${c.bold(v.licence_plate)}  ${v.color} ${v.make} ${v.model} (${v.licence_state})`),
    "A different vehicle",
  ]);
  vehicle = known[i];
}
if (!vehicle) {
  vehicle = {
    licence_plate: (await ask("License plate", { def: prev.VP_PLATE })).toUpperCase(),
    licence_state: (await ask("State (2 letters)", { def: prev.VP_STATE || "TX", validate: (v) => (/^[a-z]{2}$/i.test(v) ? null : "Use 2 letters, like TX.") })).toUpperCase(),
    make: await ask("Make", { def: prev.VP_MAKE }),
    model: await ask("Model", { def: prev.VP_MODEL }),
    color: await ask("Color", { def: prev.VP_COLOR }),
  };
}
Object.assign(env, {
  VP_PLATE: vehicle.licence_plate,
  VP_STATE: vehicle.licence_state,
  VP_MAKE: vehicle.make,
  VP_MODEL: vehicle.model,
  VP_COLOR: vehicle.color,
});
ok(`Will keep ${c.bold(env.VP_PLATE)} permitted`);

// 4. Schedule
step(4, TOTAL, "Schedule");
console.log(c.dim("  Permits can only be renewed after they expire, so pick a time of day"));
console.log(c.dim("  you're usually awake. The first permit is issued then, and every"));
console.log(c.dim("  renewal after that lands at about the same time.\n"));
const hhmm = (v) => (/^([01]\d|2[0-3]):[0-5]\d$/.test(v) ? null : "Use 24-hour HH:MM, like 13:00.");
env.TIMEZONE = await ask("Time zone", {
  def: prev.TIMEZONE || Intl.DateTimeFormat().resolvedOptions().timeZone,
  validate: (v) => {
    try {
      new Intl.DateTimeFormat("en-US", { timeZone: v });
      return null;
    } catch {
      return "Unknown time zone. Example: America/Chicago";
    }
  },
});
env.WINDOW_START = await ask("Renew around (24h HH:MM)", { def: prev.WINDOW_START || "13:00", validate: hhmm });
const plus = (t, h) => {
  const [H, M] = t.split(":").map(Number);
  return `${String((H + h) % 24).padStart(2, "0")}:${String(M).padStart(2, "0")}`;
};
env.WINDOW_END = plus(env.WINDOW_START, 1);
env.DRIFT_WARN_AFTER = plus(env.WINDOW_START, 2);
if (!allDay) warn(`Your property only allows new guest permits from ${hoursStart} to ${hoursEnd}. Make sure ${env.WINDOW_START} is inside that.`);
ok(`Renewals around ${c.bold(env.WINDOW_START)} (${env.TIMEZONE})`);

// 5. Notifications
step(5, TOTAL, "Phone notifications");
env.NTFY_TOPIC = prev.NTFY_TOPIC || `permit-${crypto.randomBytes(12).toString("hex")}`;
const topicUrl = `https://ntfy.sh/${env.NTFY_TOPIC}`;
console.log("  Install the free ntfy app (App Store / Google Play), then scan this");
console.log("  code or tap + and subscribe to the topic below.\n");
qrcode.generate(topicUrl, { small: true }, (q) => console.log(q.replace(/^/gm, "    ")));
console.log(`  Topic: ${c.bold(env.NTFY_TOPIC)}`);
console.log(c.dim(`  Keep it private: anyone with this name can read your alerts.\n`));
if (!DEMO) {
  const m = connected(env.VP_PLATE);
  await fetch(topicUrl, { method: "POST", headers: { Title: m.title, Tags: m.tags.join(",") }, body: m.body }).catch(() => warn("Couldn't reach ntfy.sh to send a test message."));
}
await pause(`Sent a test message. Press ${c.bold("Enter")} once it shows up on your phone.`);
ok("Notifications connected");

// Save + deploy
console.log(`\n${c.bold("Deploying")}\n`);
if (DEMO) {
  for (const s of ["Saved settings to .env", "Uploaded encrypted secrets", "Deployed the Worker", "Scheduled the every-minute check"]) {
    await sleep(600);
    ok(s);
  }
} else {
  writeEnv(env);
  ok("Saved settings to .env");
  rl.close();
  try {
    deploy({ skipChecks: true });
  } catch (e) {
    fail(`${e.message}\n    Fix the problem and run \`npm run deploy\` to retry.`);
  }
}

const tracking = account.list.result.some((v) => v.licence_plate.toUpperCase() === env.VP_PLATE);
console.log(`\n${c.green(c.bold("✔ All set."))}\n`);
console.log(
  tracking
    ? `  ${env.VP_PLATE} already has a permit. It will be renewed the minute it expires.`
    : `  ${env.VP_PLATE} has no permit right now. The first one will be issued at ${env.WINDOW_START},\n  or issue one yourself on vppermits.com and it will be picked up.`,
);
console.log(`\n  ${c.bold("npm run status")}   see when the permit expires`);
console.log(`  ${c.bold("npm run pause")}    stop renewing (e.g. the car is away)`);
console.log(`  ${c.bold("npm run resume")}   start again\n`);
rl.close();
