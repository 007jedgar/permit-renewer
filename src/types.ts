export interface Env {
  STATE: KVNamespace;
  // Secrets (pushed from .env by scripts/push-secrets.mjs)
  VP_EMAIL: string;
  VP_PASSWORD: string;
  VP_LOGIN_URL: string;
  VP_PLATE: string;
  VP_STATE: string;
  VP_MAKE: string;
  VP_MODEL: string;
  VP_COLOR: string;
  NTFY_TOPIC: string;
  // Vars (wrangler.jsonc)
  TIMEZONE: string;
  WINDOW_START: string;
  WINDOW_END: string;
  DRIFT_WARN_AFTER: string;
}

export interface State {
  /** Expiry (epoch ms) of the permit we are keeping alive. Absent = not tracking a chain. */
  expiresAt?: number;
  /** Last time we asked the API anything (epoch ms). */
  lastSyncAt?: number;
  /** Last failure alert sent (epoch ms), to throttle repeated alerts. */
  lastAlertAt?: number;
  /** Last successful action, for the status script. */
  lastEvent?: string;
}

export interface GuestPermit {
  id: number;
  licence_plate: string;
  expiration_date: string;
  is_active: boolean;
}
