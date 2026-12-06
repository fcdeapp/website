import { ContentRepository, safePath } from "./repository";
import type {
  Catalog,
  Lesson,
  Question,
  Scene,
  Concept,
  SearchIndex,
} from "./types";
import { parseQuestionMedia } from "./questionMedia";
export const BASE = "/daewanggorae/runtime";
export type Manifest = {
  version: string;
  fingerprint: string;
  files: Record<
    string,
    { file: string; sha256: string; bytes: number; kind: string }
  >;
};
let manifestTask: Promise<Manifest> | undefined;
/**
 * Content files are named by their hash and each release removes the previous ones, so the
 * manifest must never be older than the files on the server. It is revalidated on every page
 * (an unchanged manifest costs a 304), instead of the host's ten-minute cache.
 */
export function getManifest(fresh = false) {
  if (fresh) manifestTask = undefined;
  return (manifestTask ||= fetch(BASE + "/manifest.json", { cache: fresh ? "reload" : "no-cache" })
    .then((r) => {
      if (!r.ok) throw new Error("콘텐츠 목록을 불러오지 못했습니다.");
      return r.json() as Promise<Manifest>;
    })
    .catch((e) => {
      manifestTask = undefined;
      throw e;
    }));
}
export async function fileURL(path: string) {
  safePath(path);
  const file = (await getManifest()).files[path];
  if (!file) throw new Error("아직 준비되지 않은 자료입니다.");
  return BASE + "/content/" + safePath(file.file);
}
type Read = { status: "ok"; text: string } | { status: "missing" | "failed" | "changed" };
async function readOnce(path: string, manifest: Manifest): Promise<Read> {
  const file = manifest.files[safePath(path)];
  if (!file) return { status: "missing" };
  const response = await fetch(BASE + "/content/" + safePath(file.file));
  if (!response.ok) return { status: "failed" };
  const bytes = await response.arrayBuffer();
  const digest = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes))).map(b=>b.toString(16).padStart(2,"0")).join("");
  if (bytes.byteLength !== file.bytes || digest !== file.sha256) return { status: "changed" };
  return { status: "ok", text: new TextDecoder().decode(bytes) };
}
export async function readText(path: string) {
  const manifest = await getManifest();
  let result = await readOnce(path, manifest);
  if (result.status === "ok") return result.text;
  // A page opened before a content release still holds the old manifest, whose files are gone.
  // Read the current one; if it changed, drop everything parsed from the old release and retry.
  const latest = await getManifest(true);
  if (latest.fingerprint !== manifest.fingerprint) {
    content.clear();
    result = await readOnce(path, latest);
    if (result.status === "ok") return result.text;
  }
  if (result.status === "missing") throw new Error("아직 준비되지 않은 자료입니다.");
  if (result.status === "changed") throw new Error("자료 파일이 변경되었거나 손상되었습니다. 다시 불러와 주세요.");
  throw new Error("자료를 불러오지 못했습니다. 다시 시도해 주세요.");
}
export const content = new ContentRepository({ readText }, 32);
export const getCatalog = () => content.read<Catalog>("compiled/catalog.json");
export const getSearchIndex = () =>
  content.read<SearchIndex>("compiled/search.json");
export const getConcepts = () =>
  content.read<Record<string, Concept>>("anatomy/concepts.json");
export async function getLesson(id: string) {
  const e = (await getCatalog()).lessons.find((x) => x.id === id);
  if (!e) throw new Error("학습 단원을 찾을 수 없습니다.");
  return content.read<Lesson>(e.path);
}
export async function getQuestion(id: string) {
  const e = (await getCatalog()).questions.find((x) => x.id === id);
  if (!e) throw new Error("문항을 찾을 수 없습니다.");
  const q = await content.read<Question>(e.path);
  parseQuestionMedia(q.media);
  return q;
}
export async function getScene(id: string) {
  const e = (await getCatalog()).scenes.find((x) => x.id === id);
  if (!e) throw new Error("학습 장면을 찾을 수 없습니다.");
  return content.read<Scene>(e.path);
}
export type ModelIndex = Record<
  string,
  {
    id: string;
    file: string;
    sha256: string;
    elementId: string;
    conceptIds: string[];
    bytes: number;
    bounds: { min: number[]; max: number[] };
    originalPath: string;
    sourceSha256?: string;
  }
>;
export const getModels = () => content.read<ModelIndex>("compiled/models.json");
