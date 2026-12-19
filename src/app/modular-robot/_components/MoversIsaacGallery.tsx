"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import frames from "./movers-isaac-images.json";
import c from "./movers.module.css";

const groups = [
  { id: "replay", ko: "자세 재생", en: "Pose replay" },
  { id: "camera", ko: "카메라·깊이", en: "Camera and depth" },
  { id: "lidar", ko: "LiDAR", en: "LiDAR" },
] as const;

export default function MoversIsaacGallery({ en }: { en: boolean }) {
  const [group, setGroup] = useState<(typeof groups)[number]["id"]>("replay");
  const [index, setIndex] = useState(0);
  const [failed, setFailed] = useState("");
  const t = (ko: string, english: string) => en ? english : ko;
  const items = frames.filter(frame => frame.group === group);
  const current = items[index];

  return <section className={c.isaacGallery} aria-labelledby="movers-isaac-title">
    <h3 id="movers-isaac-title">{t("Isaac Sim 기록","Isaac Sim captures")}</h3>
    <div className={c.isaacGroups} role="group" aria-label={t("이미지 종류","Image type")}>
      {groups.map(({ id, ko, en: english }) =>
        <button type="button" key={id} data-isaac-group={id} aria-pressed={group === id}
          onClick={() => { setGroup(id); setIndex(0); }}>{t(ko, english)}</button>)}
    </div>
    <div className={c.isaacPicker}>
      <select aria-label={t("Isaac Sim 이미지 선택","Select an Isaac Sim image")} value={index}
        onChange={event => setIndex(Number(event.target.value))}>
        {items.map((frame, i) => <option key={frame.id} value={i}>{t(frame.ko, frame.en)}</option>)}
      </select>
      <div className={c.isaacPager}>
        <button type="button" data-gallery-step="previous" disabled={index === 0} onClick={() => setIndex(index - 1)}
          aria-label={t("이전 이미지","Previous image")}><ChevronLeft size={17} aria-hidden="true" /></button>
        <span aria-live="polite">{index + 1} / {items.length}</span>
        <button type="button" data-gallery-step="next" disabled={index === items.length - 1} onClick={() => setIndex(index + 1)}
          aria-label={t("다음 이미지","Next image")}><ChevronRight size={17} aria-hidden="true" /></button>
      </div>
    </div>
    <figure className={c.isaacFrame} data-isaac-frame={current.id}>
      {failed === current.src ? <p role="status">{t("이 이미지를 불러오지 못했습니다.","This image could not be loaded.")}</p> :
        /* eslint-disable-next-line @next/next/no-img-element */
        <img key={current.id} src={current.src} width={current.width} height={current.height}
          alt={t(current.ko, current.en)} decoding="async" onError={() => setFailed(current.src)} />}
      <figcaption>{t(current.noteKo, current.noteEn)}</figcaption>
    </figure>
    <p className={c.isaacNote}>{t(
      "F038 화면은 기존 MuJoCo 자세를 옮겨 그린 기록입니다. 카메라와 LiDAR는 별도 진단입니다. PhysX 반입 주행은 시험 기록에서 수치로 확인할 수 있습니다.",
      "F038 frames render existing MuJoCo poses. The camera and LiDAR panels are separate diagnostics. The PhysX entry tests are documented numerically in the trial records.",
    )}</p>
  </section>;
}
