import type { LearningRecord } from "./core";
function bytes(text: string) {
  let size = 0;
  for (const c of text) {
    const n = c.codePointAt(0)!;
    size += n < 128 ? 1 : n < 2048 ? 2 : n < 65536 ? 3 : 4;
  }
  return size;
}
export function chunkRecords(records: LearningRecord[], limit = 700000) {
  const batches: LearningRecord[][] = [];
  let batch: LearningRecord[] = [];
  let size = 14;
  for (const record of records) {
    const length = bytes(JSON.stringify(record)) + 1;
    if (length + 14 > limit)
      throw new Error("크기가 큰 기록은 나누어 저장해 주세요.");
    if (size + length > limit || batch.length >= 250) {
      batches.push(batch);
      batch = [];
      size = 14;
    }
    batch.push(record);
    size += length;
  }
  if (batch.length) batches.push(batch);
  return batches;
}
