// Posts the worker's real notification texts to throwaway ntfy topics and
// screenshots them in the ntfy web app at phone size.
// Run from the repo root: node docs/tapes/notifications.ts
import crypto from "node:crypto";
import { chromium } from "playwright";
import { connected, failed, renewed, type Message } from "../../src/messages.ts";

const s = { plate: "ABC1234", timeZone: "America/Chicago", windowStart: "13:00", driftWarnAfter: "15:00" };
const DAY = 24 * 60 * 60 * 1000;

async function post(topic: string, m: Message) {
  const res = await fetch(`https://ntfy.sh/${topic}`, {
    method: "POST",
    headers: { Title: m.title, Priority: m.priority ?? "default", ...(m.tags ? { Tags: m.tags.join(",") } : {}) },
    body: m.body,
  });
  if (!res.ok) throw new Error(`ntfy ${res.status}`);
  await new Promise((r) => setTimeout(r, 1200));
}

async function capture(name: string, messages: Message[]) {
  const topic = `permit-docs-${crypto.randomBytes(8).toString("hex")}`;
  const browser = await chromium.launch();
  const pages = [];
  for (const dark of [false, true]) {
    const page = await browser.newPage({
      viewport: { width: 390, height: 1400 },
      deviceScaleFactor: 3,
      colorScheme: dark ? "dark" : "light",
      isMobile: true,
      hasTouch: true,
    });
    // The web app only lists messages that arrive while it is subscribed.
    await page.goto(`https://ntfy.sh/${topic}`);
    await page.waitForSelector("text=haven't received any notifications");
    pages.push({ page, dark });
  }
  for (const m of messages) await post(topic, m);
  for (const { page, dark } of pages) {
    await page.waitForSelector(`text=${messages.at(-1)!.title}`, { timeout: 20_000 });
    await page.waitForTimeout(1000);
    // Just the notification cards, without the web app's header and composer.
    await page.addStyleTag({ content: "header, footer, form { display: none !important; }" });
    const box = (await page.locator(".infinite-scroll-component .MuiStack-root").first().boundingBox())!;
    const pad = 12;
    await page.screenshot({
      path: `docs/media/${name}${dark ? "-dark" : ""}.png`,
      clip: { x: 0, y: Math.max(0, box.y - pad), width: 390, height: box.height + pad * 2 },
    });
  }
  await browser.close();
}

const now = Date.now();
await capture("notifications", [
  connected(s.plate),
  renewed(s, now + DAY, now - 40_000, now),
]);
await capture("notification-failed", [failed(s, "No guest permit slots available on the account")]);
console.log("done");
