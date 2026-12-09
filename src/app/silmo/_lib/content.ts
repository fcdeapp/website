import type { Chapter, Question, Solution, SearchResult, PublisherSource } from "./types";

/**
 * 실모 content for the website: the same JSON files the app bundles, served from
 * /silmo/runtime with a manifest of hashes. The manifest is revalidated on every page so it never
 * names files an earlier release removed; a page left open across a release re-reads it once.
 */
export const BASE = "/silmo/runtime";
export type Manifest = { version: string; fingerprint: string; files: Record<string, { file: string; sha256: string; bytes: number }> };
export type Catalog = {
  version: string;
  courses: { id: string; title: string; subject: string; chapters: string[]; sectionCount: number }[];
  chapters: { id: string; title: string; course: string; unit: string; standard: string; revision: string; sections: string[] }[];
  sections: { id: string; title: string; chapterId: string; course: string; unit: string; number: number }[];
  questions: { id: string; revision: string; subject: string; formId: string; number: number; title: string; chapterIds: string[]; points: number | null }[];
  forms: { id: string; subject: string; title: string; questions: string[] }[];
  references: { id: string; title: string; url?: string; locator?: string; usage?: string }[];
  licenses: { name: string; text: string }[];
  publisherSources?: PublisherSource[];
};

let manifestTask: Promise<Manifest> | undefined;
export function getManifest(fresh = false) {
  if (fresh) manifestTask = undefined;
  return (manifestTask ||= fetch(BASE + "/manifest.json", { cache: fresh ? "reload" : "no-cache" })
    .then((r) => {
      if (!r.ok) throw new Error("자료 목록을 불러오지 못했습니다.");
      return r.json() as Promise<Manifest>;
    })
    .catch((e) => {
      manifestTask = undefined;
      throw e;
    }));
}

async function readOnce(id: string, manifest: Manifest): Promise<{ status: "ok"; text: string } | { status: "missing" | "failed" | "changed" }> {
  const entry = manifest.files[id];
  if (!entry) return { status: "missing" };
  if (!/^[a-f0-9]{24}\.json$/.test(entry.file)) return { status: "failed" };
  const response = await fetch(BASE + "/content/" + entry.file);
  if (!response.ok) return { status: "failed" };
  const bytes = await response.arrayBuffer();
  const digest = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes))).map((b) => b.toString(16).padStart(2, "0")).join("");
  if (bytes.byteLength !== entry.bytes || digest !== entry.sha256) return { status: "changed" };
  return { status: "ok", text: new TextDecoder().decode(bytes) };
}

const cache = new Map<string, unknown>();
const pending = new Map<string, Promise<unknown>>();
const LIMIT = 24;
export function loadContent<T>(id: string): Promise<T> {
  if (cache.has(id)) {
    const v = cache.get(id);
    cache.delete(id);
    cache.set(id, v);
    return Promise.resolve(v as T);
  }
  const active = pending.get(id);
  if (active) return active as Promise<T>;
  const job = (async () => {
    const manifest = await getManifest();
    let result = await readOnce(id, manifest);
    if (result.status !== "ok") {
      const latest = await getManifest(true);
      if (latest.fingerprint !== manifest.fingerprint) {
        cache.clear();
        result = await readOnce(id, latest);
      }
    }
    if (result.status === "missing") throw new Error("이 학습 자료를 찾을 수 없습니다.");
    if (result.status !== "ok") throw new Error("자료를 불러오지 못했습니다. 다시 시도해 주세요.");
    const value: unknown = JSON.parse(result.text);
    cache.set(id, value);
    while (cache.size > LIMIT) cache.delete(cache.keys().next().value!);
    return value;
  })().finally(() => pending.delete(id));
  pending.set(id, job);
  return job as Promise<T>;
}

let catalogTask: Promise<Catalog> | undefined;
export const getCatalog = () => (catalogTask ||= loadContent<Catalog>("catalog").catch((e) => { catalogTask = undefined; throw e; }));
export const loadChapter = (id: string) => loadContent<Chapter>(id);
export const loadQuestion = (id: string) => loadContent<Question>(id);
// Answers are requested only by the submit action, as in the app.
export const loadSolution = (id: string) => loadContent<Solution>(id + ".answer");

let searchIndex: Promise<SearchResult[]> | undefined;
export async function searchContent(query: string, signal?: AbortSignal) {
  searchIndex ||= loadContent<SearchResult[]>("search").catch((e) => {
    searchIndex = undefined;
    throw e;
  });
  const data = await searchIndex;
  const words = query.toLocaleLowerCase().trim().split(/\s+/).filter(Boolean);
  if (!words.length || signal?.aborted) return [];
  return data
    .filter((row) => words.every((w) => (row.title + " " + row.text + " " + row.course).toLocaleLowerCase().includes(w)))
    .slice(0, 120);
}
export function clearContentCache() {
  cache.clear();
  searchIndex = undefined;
}
