import type { Env, GuestPermit } from "./types.ts";

const API = "https://api.vppermits.com/api/";

export class VppError extends Error {
  constructor(message: string, readonly status?: number, readonly body?: unknown) {
    super(message);
  }
}

interface ListResponse {
  result: GuestPermit[];
  meta: { available_guests_slots: number; is_active_hour: boolean; is_active_hour_error_message?: string };
}

export class Vpp {
  private constructor(private token: string) {}

  static async login(env: Env): Promise<Vpp> {
    const [, sub, portal] = new URL(env.VP_LOGIN_URL).pathname.split("/");
    const data = await call<{ access?: string }>("token/access/", {
      method: "POST",
      body: { email: env.VP_EMAIL, password: env.VP_PASSWORD, portal, property_sub_domain: sub, remember_me: false },
    });
    if (!data.access) throw new VppError("Login returned no token");
    return new Vpp(data.access);
  }

  listGuests(): Promise<ListResponse> {
    return call("guest/vehicles/", { token: this.token });
  }

  issueGuest(env: Env, now: number): Promise<unknown> {
    // Same body the website's "add guest vehicle" form sends. The server sets
    // the real expiry (issue time + 24h); expiration_date mirrors the UI.
    return call("guest/vehicles/", {
      method: "POST",
      token: this.token,
      body: {
        licence_plate: env.VP_PLATE,
        licence_state: env.VP_STATE,
        make: env.VP_MAKE,
        model: env.VP_MODEL,
        color: env.VP_COLOR,
        expiration_date: new Date(now + 24 * 60 * 60 * 1000).toISOString(),
      },
    });
  }
}

async function call<T>(path: string, opts: { method?: string; token?: string; body?: unknown }): Promise<T> {
  const res = await fetch(API + path, {
    method: opts.method ?? "GET",
    headers: {
      accept: "application/json",
      "content-type": "application/json",
      ...(opts.token ? { authorization: `Bearer ${opts.token}` } : {}),
    },
    body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
    signal: AbortSignal.timeout(20_000),
  });
  const text = await res.text();
  let body: unknown = text;
  try {
    body = JSON.parse(text);
  } catch {}
  if (!res.ok) throw new VppError(`${opts.method ?? "GET"} ${path} -> HTTP ${res.status}: ${summarize(body)}`, res.status, body);
  return body as T;
}

/** Turn a DRF-style error body into one readable line. */
export function summarize(body: unknown): string {
  if (typeof body === "string") return body.slice(0, 300);
  if (Array.isArray(body)) return body.map(summarize).join("; ");
  if (body && typeof body === "object")
    return Object.entries(body)
      .map(([k, v]) => (k === "detail" || k === "non_field_errors" ? summarize(v) : `${k}: ${summarize(v)}`))
      .join("; ");
  return String(body);
}

export function activePermitFor(list: GuestPermit[], plate: string, now: number): GuestPermit | undefined {
  const norm = (s: string) => s.replace(/[^a-z0-9]/gi, "").toUpperCase();
  return list
    .filter((p) => norm(p.licence_plate) === norm(plate) && Date.parse(p.expiration_date) > now)
    .sort((a, b) => Date.parse(b.expiration_date) - Date.parse(a.expiration_date))[0];
}
