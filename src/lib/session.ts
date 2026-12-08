import type { SessionUser } from "./types";

const AUTH_KEY = "qlcv.auth";

export type AuthSession = {
  token: string;
  user: SessionUser;
  expiresAt: string;
};

export function readAuth(): AuthSession | null {
  if (typeof window === "undefined") return null;
  const raw = window.sessionStorage.getItem(AUTH_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<AuthSession>;
    const expiresAt = Date.parse(parsed.expiresAt ?? "");
    if (!parsed.token || !parsed.user || !Number.isFinite(expiresAt) || expiresAt <= Date.now()) {
      window.sessionStorage.removeItem(AUTH_KEY);
      return null;
    }
    return { token: parsed.token, user: parsed.user, expiresAt: parsed.expiresAt ?? "" };
  } catch {
    return null;
  }
}

export function saveAuth(session: AuthSession) {
  window.sessionStorage.setItem(AUTH_KEY, JSON.stringify(session));
}

export function clearAuth() {
  window.sessionStorage.removeItem(AUTH_KEY);
}

export function authHeaders(): HeadersInit {
  const auth = readAuth();
  return auth ? { Authorization: `Bearer ${auth.token}` } : {};
}
