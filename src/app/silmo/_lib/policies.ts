import bundled from "./policies.ko.json";
import { request } from "./auth";
export type Policies = typeof bundled;
export type Consent = { terms: string; privacy: string; age14: true };
const key = "com.fcde.silmo.v1.policies.ko.v1";
function valid(data: unknown): data is Policies {
  if (!data || typeof data !== "object") return false;
  const value = data as Policies;
  return value.language === "ko" && (["terms", "privacy"] as const).every((k) => {
    const p = value[k];
    return p && typeof p.version === "string" && typeof p.effectiveDate === "string" && typeof p.title === "string" &&
      Array.isArray(p.sections) && p.sections.every((s) => typeof s.title === "string" && typeof s.body === "string");
  });
}
let pending: Promise<Policies> | null = null;
export async function latestPolicies(): Promise<Policies> {
  if (!pending)
    pending = request<unknown>("/v1/terms", undefined, "GET", undefined, 5000)
      .then((p) => {
        if (!valid(p)) throw new Error("약관 정보를 확인할 수 없습니다.");
        try { localStorage.setItem(key, JSON.stringify(p)); } catch {}
        return p;
      })
      .finally(() => { pending = null; });
  return pending;
}
export async function readPolicies(): Promise<{ policies: Policies; offline: boolean }> {
  try {
    return { policies: await latestPolicies(), offline: false };
  } catch {
    try {
      const parsed: unknown = JSON.parse(localStorage.getItem(key) || "null");
      if (valid(parsed)) return { policies: parsed, offline: true };
    } catch {}
    return { policies: bundled, offline: true };
  }
}
export const consentFor = (p: Policies): Consent => ({ terms: p.terms.version, privacy: p.privacy.version, age14: true });
