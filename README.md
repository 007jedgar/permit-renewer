# permit-renewer

[![CI](https://github.com/007jedgar/permit-renewer/actions/workflows/ci.yml/badge.svg)](https://github.com/007jedgar/permit-renewer/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

**Keep your [vppermits.com](https://vppermits.com) guest parking permit renewed automatically, and get a phone notification every time it happens.**

If your apartment uses vppermits, you know the problem: guest permits last 24 hours, the site never tells you when yours runs out, and you can't renew one until it has already expired. Issue one at 11pm and it expires at 11pm the next night, whether or not you're awake to renew it.

permit-renewer watches your permit and issues the next one about a minute after the old one expires, around the clock. It runs for free on your own Cloudflare account, and your login never leaves it.

<p align="center">
  <img src="docs/media/how-it-works.svg" alt="A Cloudflare Worker checks every minute. When the permit expires it logs in to vppermits.com, issues a new 24-hour permit and sends a phone notification. Permits chain back to back with about a one minute gap." width="880">
</p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/media/notifications-dark.png">
    <img src="docs/media/notifications.png" alt="Phone notifications: 'permit-renewer is connected' and 'Permit renewed for ABC1234. New permit expires Tue 9:41 AM.'" width="360">
  </picture>
</p>

## Contents

- [Before you start](#before-you-start)
- [Set it up (about 10 minutes)](#set-it-up-about-10-minutes)
- [Day to day](#day-to-day)
- [Notifications](#notifications)
- [How it works](#how-it-works)
- [Security and privacy](#security-and-privacy)
- [Troubleshooting](#troubleshooting)
- [Updating and uninstalling](#updating-and-uninstalling)
- [Development](#development)

## Before you start

> [!IMPORTANT]
> This is an unofficial tool. It is not made by or affiliated with vppermits, Towbook or your property. It uses the same requests the vppermits website makes when you click the buttons yourself, so it can stop working if the site changes. Notifications tell you the moment that happens.

- **Follow your property's rules.** Guest permits are usually meant for guests. If renewing them back to back for your own car breaks your lease or parking rules, don't use this. The tool never gets around limits the site enforces (like how many guest permits you can have). When the site says no, you get an urgent alert instead.
- **There is about a one minute gap at each renewal.** The site won't issue a new permit until the old one has expired, so for roughly a minute each day the car has no permit.

## Set it up (about 10 minutes)

### What you need

| You need | Why |
| --- | --- |
| **A computer with Node.js 22.18 or newer** | Only for setup. Get it from [nodejs.org](https://nodejs.org) (the LTS version). After setup, your computer can be off. |
| **A free Cloudflare account** | Where the renewer runs. Setup opens a browser so you can sign up or log in at [cloudflare.com](https://dash.cloudflare.com/sign-up). No credit card needed. |
| **The ntfy app on your phone** | Free push notifications, no account needed. [iPhone](https://apps.apple.com/app/ntfy/id1625396347) · [Android](https://play.google.com/store/apps/details?id=io.heckel.ntfy) |
| **Your vppermits login** | The email and password you use on vppermits.com, plus the address of your property's login page. |

### 1. Download and install

Open Terminal (macOS) or PowerShell (Windows) and run:

```sh
git clone https://github.com/007jedgar/permit-renewer.git
cd permit-renewer
npm install
```

No git? Click **Code → Download ZIP** at the top of this page, unzip it, and run `cd` into the folder instead of `git clone`.

### 2. Run the setup

```sh
npm run setup
```

Setup walks you through five steps and deploys everything at the end. Here's the whole thing, using a made-up account:

<p align="center">
  <img src="docs/media/setup.gif" alt="Terminal recording of npm run setup: log in to Cloudflare, enter the vppermits login, pick the vehicle, choose a renewal time, scan a QR code for notifications, deploy." width="800">
</p>

<sub>Also available as an [MP4](docs/media/setup.mp4).</sub>

1. **Cloudflare account.** If you aren't logged in yet, a browser window opens so you can log in or sign up.
2. **vppermits login.** Paste your property's login page address. To find it, open vppermits.com, go to the page where you sign in, and copy the address from the browser bar. It looks like `https://vppermits.com/<your-property>/tenant/login`. Then enter your email and password. Setup logs in right away to check them and shows your property, your free guest slots and your property's guest hours.
3. **Vehicle.** Pick a car you've issued guest permits for before, or type in a new one.
4. **Schedule.** Pick the time of day the first permit should be issued, like 13:00 for 1pm. Choose a time you're usually awake, since every renewal after that lands at about the same time.
5. **Phone notifications.** Scan the QR code with your phone, or open the ntfy app, tap **+** and type the topic name. A test message arrives right away.

<p align="center">
  <img src="docs/media/setup-qr.png" alt="The notifications step: a QR code and a private topic name to subscribe to in the ntfy app." width="640">
</p>

When it says **All set**, you're done:

- If your car already has a permit, it gets renewed the minute it expires.
- If it doesn't, the first permit is issued at the time you picked. You can also issue one yourself on vppermits.com, and it will be picked up within the hour.

You can close the terminal and turn off your computer.

## Day to day

Run these from the `permit-renewer` folder.

| Command | What it does |
| --- | --- |
| `npm run status` | Shows when the current permit expires and what happened last |
| `npm run pause` | Stops renewing, for example while the car is away. The current permit runs out normally. |
| `npm run resume` | Starts renewing again. If there's no permit, the next one is issued at your chosen time. |
| `npm run setup` | Changes any setting: password, car, time or notifications. Your current values are filled in. |
| `npm run logs` | Streams live logs from Cloudflare, for troubleshooting |

<p align="center">
  <img src="docs/media/status.png" alt="npm run status showing the vehicle, that renewing is on, the permit expiry time, the last check, the last event and the notification link." width="800">
</p>

### Moving the renewal time back

Each renewal lands up to a minute after the previous permit expired, so the time slowly creeps later, usually by a few minutes a week. Once it passes two hours after your chosen time, the renewal notification says so. To move it back:

1. Run `npm run pause` when it's convenient.
2. Let the current permit expire.
3. Run `npm run resume` before your chosen time. The next permit is issued at that time.

Your car has no permit between steps 2 and 3, so pick a day when that's fine (or issue a permit by hand in between).

## Notifications

| You see | What it means |
| --- | --- |
| 👋 **permit-renewer is connected** | Setup worked. Sent once. |
| ✅ **Permit renewed for ABC1234** | A new permit was issued. Shows when it expires and how long the car was without one. |
| ⚠️ **Permit renewed** (with a warning) | Renewals have drifted later than you'd like. See [moving the renewal time back](#moving-the-renewal-time-back). |
| 👀 **Tracking permit for ABC1234** | It found a permit you issued yourself and will renew it when it expires. |
| 🚨 **Permit renewal FAILED** | Something went wrong. It retries every minute and repeats this alert at most once an hour until it works. |

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/media/notification-failed-dark.png">
    <img src="docs/media/notification-failed.png" alt="Urgent notification: Permit renewal FAILED for ABC1234. No guest permit slots available on the account. Retrying every minute. You may need to issue the permit yourself." width="360">
  </picture>
</p>

A failure alert includes the reason. The common ones are in [Troubleshooting](#troubleshooting).

## How it works

permit-renewer is a small [Cloudflare Worker](https://developers.cloudflare.com/workers/) (a script that runs on Cloudflare's servers) on a one-minute schedule. It remembers the current permit's expiry time in [Workers KV](https://developers.cloudflare.com/kv/), Cloudflare's built-in storage.

Every minute it decides what to do:

1. **A permit is being tracked and hasn't expired.** Nothing happens. This is almost every run, and it doesn't contact vppermits at all.
2. **The tracked permit just expired.** It logs in to vppermits, checks that you have a free guest slot and that it's within your property's guest hours, issues a new permit for your car, confirms the permit shows up, saves the new expiry and notifies you.
3. **No permit is tracked.** It checks vppermits once an hour, or every minute during your chosen hour. If you issued a permit yourself, it starts tracking that one. If not, it issues the first permit during your chosen hour.

If anything fails, it keeps the old expiry, so the next minute tries again. A permit is only ever issued when your car has no active one, so it can't pile up duplicates.

Everything runs within Cloudflare's free plan (100,000 runs a day; this uses about 1,440).

<details>
<summary><b>Project layout</b></summary>

| Path | What's there |
| --- | --- |
| `src/index.ts` | The every-minute job described above |
| `src/logic.ts` | When to check and when to issue (unit tested) |
| `src/vpp.ts` | The vppermits requests: log in, list guest permits, issue a permit |
| `src/messages.ts` | Notification texts |
| `src/notify.ts` | Sends notifications through ntfy |
| `scripts/setup.mjs` | The interactive `npm run setup` |
| `scripts/deploy.mjs` | Uploads secrets from `.env` and deploys |
| `scripts/status.mjs` | `npm run status` |
| `wrangler.jsonc` | Cloudflare config: schedule, storage and default settings |

</details>

## Security and privacy

- **Your vppermits login is stored in exactly two places:** the `.env` file on your computer (never committed to git) and your own Cloudflare account, as [encrypted secrets](https://developers.cloudflare.com/workers/configuration/secrets/). Nobody else, including the author of this project, ever sees it.
- **The Worker has no web address.** It only runs on its schedule, so nobody can reach it from the internet.
- **It only talks to two services:** `api.vppermits.com`, to log in and manage guest permits, and `ntfy.sh`, to send notifications.
- **Notifications are public to anyone who knows the topic name.** Setup generates a long random one. They contain your plate number and expiry times, nothing else. Don't share the topic. To get a new one, delete the `NTFY_TOPIC` line from `.env` and run `npm run setup` again.
- **Use a password you don't use anywhere else.** That's good advice for any site, and it means a leak of this one can't affect your other accounts.

## Troubleshooting

<details>
<summary><b>"No guest permit slots available on the account"</b></summary>

Your account already has as many guest permits as your property allows, possibly for another car. Wait for one to expire, or remove one on vppermits.com. The renewer retries every minute and picks up as soon as a slot opens.
</details>

<details>
<summary><b>"Guest hours are: from … to …"</b></summary>

Your property only allows new guest permits during certain hours. Run `npm run setup` and choose a renewal time inside those hours. Setup shows them in step 2.
</details>

<details>
<summary><b>A login error</b></summary>

Your vppermits password probably changed. Run `npm run setup` and enter the new one. Your other settings are kept.
</details>

<details>
<summary><b>No notifications arrive</b></summary>

Check that the topic in the ntfy app matches `NTFY_TOPIC` in `.env` exactly (`npm run status` shows the full link). On iPhone, make sure notifications are allowed for ntfy in Settings.
</details>

<details>
<summary><b>The first permit wasn't issued at the time I picked</b></summary>

Run `npm run status`. If renewing says **paused**, run `npm run resume`. Otherwise run `npm run logs` and leave it open during your chosen hour to watch what happens. Cloudflare can take up to 15 minutes to start the schedule after the first deploy.
</details>

<details>
<summary><b><code>npm run setup</code> says Node.js is too old, or errors on <code>.ts</code> files</b></summary>

Install Node.js 22.18 or newer from [nodejs.org](https://nodejs.org) and run `npm install` again.
</details>

## Updating and uninstalling

**Update** to the latest version:

```sh
git pull
npm install
npm run deploy
```

**Uninstall** by removing the Worker and its storage from your Cloudflare account:

```sh
npx wrangler delete
npx wrangler kv namespace list    # find the id of the permit-renewer namespace
npx wrangler kv namespace delete --namespace-id <id>
```

Then delete the folder and unsubscribe from the topic in the ntfy app.

## Development

```sh
npm run check                # typecheck and unit tests
npm run setup -- --demo      # walk through setup with a fake account; nothing is contacted or deployed
```

The README media is generated from real code, using fake demo data:

```sh
vhs docs/tapes/setup.tape            # setup.gif, setup.mp4 and setup-qr.png (needs vhs)
vhs docs/tapes/status.tape           # status.png
node docs/tapes/notifications.ts     # notification screenshots (posts to throwaway ntfy topics)
```

Pull requests are welcome, especially from people at properties with different guest-hour rules.

## License

[MIT](LICENSE). Not affiliated with vppermits or Towbook.
