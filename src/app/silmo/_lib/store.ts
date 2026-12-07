"use client";
import { useSyncExternalStore } from "react";
import { LearningStore, type LearningRecord, type RecordKind, type Records } from "./core";

/** Browser storage for learning records (same record format and keys as the app's web build). */
const driver = {
  async getItem(key: string) {
    try { return typeof localStorage === "undefined" ? null : localStorage.getItem(key); } catch { return null; }
  },
  async setItem(key: string, value: string) {
    try { localStorage.setItem(key, value); } catch { throw new Error("이 브라우저에 학습 기록을 저장하지 못했습니다. 저장 공간을 확인해 주세요."); }
  },
};
export const study = new LearningStore(driver);
const empty: Records = {};
export const useRecords = () => useSyncExternalStore(study.subscribe, study.snapshot, () => empty);
export const saveRecord = (kind: RecordKind, id: string, data: Record<string, unknown>, deleted = false) =>
  study.put({ id: kind + ":" + id, kind, data, updatedAt: Date.now(), deleted });
const uuid = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
export const createRecord = (kind: RecordKind, data: Record<string, unknown>) => saveRecord(kind, uuid(), data);
export function recordsOf(records: Record<string, LearningRecord>, kind: RecordKind) {
  return Object.values(records).filter((r) => r.kind === kind && !r.deleted);
}
export { latestAttempts, nextReview } from "./core";
