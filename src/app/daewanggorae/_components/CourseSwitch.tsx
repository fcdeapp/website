"use client";
import type { Track } from "../_lib/types";
import s from "../daewanggorae.module.css";

export const courseOf = (entry?: { track?: Track }) => entry?.track || "medicine";
export default function CourseSwitch({ value, onChange, className = "" }: { value: Track; onChange: (value: Track) => void; className?: string }) {
  return <div className={`${s.courseSwitch} ${className}`} data-track={value} role="group" aria-label="학습 과정">
    {([['medicine', '의학'], ['mdeet', 'MDEET']] as const).map(([id, label]) =>
      <button key={id} type="button" aria-pressed={value === id} onClick={() => onChange(id)}>{label}</button>)}
  </div>;
}
