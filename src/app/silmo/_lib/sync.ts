import { authenticated, currentUser } from "./auth";
import { study } from "./store";
import { chunkRecords } from "./batches";
import type { LearningRecord } from "./core";
let active: Promise<void> | null = null;
export function syncRecords(importGuest = false): Promise<void> {
  if (active) return active;
  const user = currentUser();
  if (!user) return Promise.reject(new Error("기록 동기화는 로그인 후 이용할 수 있습니다."));
  active = (async () => {
    const check = () => { if (currentUser()?.id !== user.id) throw new Error("계정이 변경되어 동기화를 중단했습니다."); };
    if (importGuest) {
      const guest = await study.guestRecords();
      check();
      await study.merge(guest);
    }
    for (const batch of chunkRecords(Object.values(study.snapshot()))) {
      check();
      await authenticated("/v1/records", { records: batch }, "PUT");
    }
    const remote = await authenticated<{ records: LearningRecord[] }>("/v1/records");
    check();
    await study.merge(Object.fromEntries(remote.records.map((r) => [r.id, r])));
  })().finally(() => { active = null; });
  return active;
}
