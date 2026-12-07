"use client";
import { useSyncExternalStore } from "react";
import { study } from "./store";
import { requestJSON } from "./http";
import type { Consent } from "./policies";

/** The 실모 account API. On the web the session is kept in memory only, as in the app's web build. */
export const API_URL = "https://kr.fcde.app/api/silmo";
export type User = { id: string; email: string; verified: boolean; username?: string; linked?: boolean };
type Session = { user: User; accessToken: string; refreshToken: string };
let session: Session | null = null;
const listeners = new Set<() => void>();
let refreshing: Promise<void> | null = null;
export const useUser = () =>
  useSyncExternalStore(
    (cb) => { listeners.add(cb); return () => { listeners.delete(cb); }; },
    () => session?.user || null,
    () => null,
  );
function notify() { listeners.forEach((f) => f()); }
export function request<T>(path: string, body?: unknown, method = "POST", token?: string, timeoutMs = 20000): Promise<T> {
  return requestJSON<T>(API_URL + path, body, method, token, timeoutMs);
}
async function persist(s: Session | null) { session = s; notify(); }
export async function restoreAuth() {
  await study.switchAccount(session ? "user:" + session.user.id : "guest");
  notify();
}
export async function login(identifier: string, password: string, consent: Consent, abrody = false) {
  const s = await request<Session>(abrody ? "/v1/auth/abrody" : "/v1/auth/login", { identifier, password, consent, ...(abrody ? { linkConsent: true } : {}) });
  await study.switchAccount("user:" + s.user.id);
  await persist(s);
}
export async function logout() {
  const previous = session;
  await persist(null);
  await study.switchAccount("guest");
  if (previous) await request("/v1/auth/logout", { refreshToken: previous.refreshToken }).catch(() => {});
}
async function refresh() {
  if (!session) throw new Error("로그인이 필요합니다.");
  const before = session;
  const next = await request<Session>("/v1/auth/refresh", { refreshToken: before.refreshToken });
  if (session === before) await persist(next);
}
export async function authenticated<T>(path: string, body?: unknown, method = "GET"): Promise<T> {
  if (!session) throw new Error("로그인이 필요합니다.");
  const original = session;
  try {
    return await request<T>(path, body, method, original.accessToken);
  } catch (e) {
    if ((e as { status?: number }).status !== 401) throw e;
    if (!refreshing) refreshing = refresh().finally(() => { refreshing = null; });
    await refreshing;
    if (!session || session.user.id !== original.user.id) throw new Error("계정이 변경되었습니다.");
    return request<T>(path, body, method, session.accessToken);
  }
}
export async function deleteAccount(password: string) {
  await authenticated("/v1/me", { password }, "DELETE");
  await study.erase();
  await persist(null);
  await study.switchAccount("guest");
}
export const currentUser = () => session?.user || null;
export async function linkAbrody(identifier: string, password: string) {
  const before = session;
  const user = await authenticated<User>("/v1/account/link", { identifier, password, linkConsent: true }, "POST");
  if (session === before && before) await persist({ ...before, user });
}
export async function unlinkAbrody(password: string) {
  await authenticated("/v1/account/link", { password }, "DELETE");
  await persist(null);
  await study.switchAccount("guest");
}
