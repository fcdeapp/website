"use client";
import { useId, useRef, useState, type ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import s from "./Island.module.css";

type Group = {
  key: string;
  label: string;
  icon: LucideIcon;
  content: ReactNode;
  badge?: number;
};
/** In-flow disclosure: controls retain their state and never cover reading content. */
export function IslandGroups({
  groups,
  label = "학습 도구",
}: {
  groups: Group[];
  label?: string;
}) {
  const id = useId();
  const [open, setOpen] = useState<string | null>(null);
  const [visited, setVisited] = useState<Set<string>>(() => new Set());
  const triggers = useRef<Record<string, HTMLButtonElement | null>>({});
  function toggle(key: string) {
    setVisited((previous) => new Set([...previous, key]));
    setOpen((previous) => (previous === key ? null : key));
  }
  return (
    <div
      className={s.islands}
      onKeyDown={(event) => {
        if (event.key === "Escape" && open) {
          event.stopPropagation();
          triggers.current[open]?.focus();
          setOpen(null);
        }
      }}
    >
      <div className={s.triggers} role="group" aria-label={label}>
        {groups.map(({ key, label, icon: Icon, badge }) => (
          <button
            type="button"
            key={key}
            className={s.trigger}
            ref={(node) => {
              triggers.current[key] = node;
            }}
            id={`${id}-${key}-button`}
            aria-expanded={open === key}
            aria-controls={`${id}-${key}-panel`}
            onClick={() => toggle(key)}
          >
            <span className={s.circle}>
              <Icon size={23} strokeWidth={1.6} aria-hidden="true" />
              {!!badge && <span className={s.badge}>{badge}</span>}
            </span>
            <span className={s.label}>{label}</span>
          </button>
        ))}
      </div>
      {groups.map((group) => (
        <div
          key={group.key}
          className={s.reveal}
          data-open={open === group.key}
          id={`${id}-${group.key}-panel`}
          role="region"
          aria-labelledby={`${id}-${group.key}-button`}
          aria-hidden={open !== group.key}
          inert={open !== group.key}
        >
          <div className={s.clip}>
            {visited.has(group.key) && (
              <div className={s.panel}>{group.content}</div>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
