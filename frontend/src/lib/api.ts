export const API_URL =
  process.env.NEXT_PUBLIC_API_URL ??
  "https://two020-payroll-saas-1.onrender.com";

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  role: string;
}

export interface SessionTenant {
  id: string;
  name: string;
  domain: string;
  plan: string;
}

export interface Session {
  token: string;
  user: SessionUser;
  tenant: SessionTenant;
}

const TOKEN_KEY = "2020.auth.token";
const SESSION_KEY = "2020.auth.session";
const TENANT_KEY = "2020.tenant.domain";
const COOKIE = "auth_token";

// localStorage keys from earlier builds that cached hardcoded mock employees /
// announcements. Cleared once so stale dummy data never flashes or persists.
const LEGACY_DUMMY_CACHE_KEYS = [
  "2020.employees",
  "2020.employees.cache",
  "2020.people",
  "2020.people.cache",
  "2020.announcements",
];

export function clearStaleDummyCaches() {
  if (typeof window === "undefined") return;
  try {
    for (const key of LEGACY_DUMMY_CACHE_KEYS) {
      window.localStorage.removeItem(key);
    }
  } catch {
    // ignore privacy-mode / quota errors
  }
}

function setCookie(name: string, value: string, days = 7) {
  if (typeof document === "undefined") return;
  const d = new Date();
  d.setTime(d.getTime() + days * 86400000);
  document.cookie = `${name}=${encodeURIComponent(value)}; path=/; expires=${d.toUTCString()}; SameSite=Lax`;
}

function clearCookie(name: string) {
  if (typeof document === "undefined") return;
  document.cookie = `${name}=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax`;
}

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(TOKEN_KEY);
}

export function getSession(): Session | null {
  if (typeof window === "undefined") return null;
  const raw = window.localStorage.getItem(SESSION_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as Session;
  } catch {
    return null;
  }
}

export function setSession(session: Session) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(TOKEN_KEY, session.token);
  window.localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  setCookie(COOKIE, session.token);
}

export function clearSession() {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(TOKEN_KEY);
  window.localStorage.removeItem(SESSION_KEY);
  clearCookie(COOKIE);
}

export function getTenantDomain(): string {
  if (typeof window === "undefined") return "2020technologies.in";
  return window.localStorage.getItem(TENANT_KEY) ?? "2020technologies.in";
}

export function setTenantDomain(domain: string) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(TENANT_KEY, domain);
}

export async function apiFetch<T = any>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const headers = new Headers(options.headers);
  headers.set("X-Tenant-Domain", getTenantDomain());
  const token = getToken();
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (options.body && !headers.has("Content-Type") && !(options.body instanceof FormData)) {
    headers.set("Content-Type", "application/json");
  }

  const res = await fetch(`${API_URL}${path}`, { ...options, headers });
  const text = await res.text();
  let data: any = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  if (!res.ok) {
    throw new Error(data?.error ?? `Request failed (${res.status})`);
  }
  return data as T;
}

export async function login(email: string, password: string): Promise<Session> {
  const data = await apiFetch<Session>("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
  setSession(data);
  return data;
}

export async function logout() {
  try {
    await apiFetch("/api/auth/logout", { method: "POST", body: "{}" });
  } catch {
    // ignore network errors — still clear local session
  }
  clearSession();
}

// Demo credentials for the 1-click role login buttons.
export const DEMO_LOGINS: {
  role: string;
  label: string;
  description: string;
  email: string;
  password: string;
}[] = [
  {
    role: "HR_ADMIN",
    label: "HR Admin — Rajeev Sharma",
    description: "Full HR & payroll control",
    email: "Salaryslips@2020technologies.in",
    password: "demo1234",
  },
  {
    role: "PAYROLL_MANAGER",
    label: "Payroll Manager — Priyanka Deshmukh",
    description: "Process & disburse payroll",
    email: "priyanka@2020technologies.in",
    password: "demo1234",
  },
  {
    role: "EMPLOYEE",
    label: "Employee — Ananya Iyer",
    description: "Self-service experience",
    email: "ananya@2020technologies.in",
    password: "demo1234",
  },
];
