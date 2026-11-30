import React from "react";

/**
 * Abrody interface icons, shared with the Abrody app (frontend/assets/interface, assets/footer).
 * 24-unit grid, 1.8 round strokes. Colors follow `color` (default: inherit via currentColor).
 * Abrody web only — not for /daewanggorae or /mdeet.
 */
const ICONS = {
  // Footer tabs (app: assets/footer/*_active|inactive|mono.svg — same shape, color variants)
  home: '<path d="M4 10.2 10.7 4.5a2 2 0 0 1 2.6 0L20 10.2V19a1 1 0 0 1-1 1h-4.5v-5a2.5 2.5 0 0 0-5 0v5H5a1 1 0 0 1-1-1Z"/>',
  calendar: '<rect x="3.5" y="5.5" width="17" height="15" rx="3"/><path d="M7.5 3.5v4M16.5 3.5v4M3.5 10h17"/><circle cx="12" cy="15.5" r="1.35" fill="currentColor" stroke="none"/>',
  upload: '<path d="M4 14.5v3.7A2.8 2.8 0 0 0 6.8 21h10.4a2.8 2.8 0 0 0 2.8-2.8v-3.7M12 15V3.5M7.5 8 12 3.5 16.5 8"/>',
  learn: '<path d="M12 6.5C9.5 4.5 6.4 4.1 3.5 5.2v13.2c3-1.1 6-.7 8.5 1.3 2.5-2 5.5-2.4 8.5-1.3V5.2c-2.9-1.1-6-.7-8.5 1.3ZM12 6.5v13.2"/>',
  chat: '<path d="M20.5 11.5a8.5 8.5 0 0 1-8.5 8.5 9 9 0 0 1-3.6-.8L4 20.5l1.2-4.2A8.5 8.5 0 1 1 20.5 11.5Z"/><path d="M8 11.5h8"/>',
  // Interface
  "daily-learning": '<path d="M12 8C9.5 6 6.5 5.7 3.5 6.8v12.5c3-1.1 6-.7 8.5 1.2 2.5-1.9 5.5-2.3 8.5-1.2V6.8c-3-1.1-6-.8-8.5 1.2Zm0 0v12.5M12 2.5v2M7.5 3.5l1 1M16.5 3.5l-1 1"/>',
  quiz: '<rect x="5" y="3.5" width="14" height="17" rx="3"/><path d="M9.5 9a2.5 2.5 0 1 1 4 2c-1 .7-1.5 1.1-1.5 2.5"/><circle cx="12" cy="16.8" r="1" fill="currentColor" stroke="none"/>',
  analytics: '<path d="M4 4v14a2 2 0 0 0 2 2h14M7.5 14l4-4 3 2.5 5-6M16 6.5h3.5V10"/>',
  report: '<path d="M14 3.5H7a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-10ZM14 3.5v5h5M9 16v-2M12 16v-4M15 16v-2.5"/>',
  settings: '<path d="M10 3.5h4l.6 2.5 2 .9 2.2-1.2 2 3.5-1.8 1.8v2l1.8 1.8-2 3.5-2.2-1.2-2 .9-.6 2.5h-4L9.4 18l-2-.9-2.2 1.2-2-3.5L5 13v-2L3.2 9.2l2-3.5 2.2 1.2 2-.9Z"/><circle cx="12" cy="12" r="3"/>',
  profile: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="9" r="2.6"/><path d="M6.4 18.3v-.7a5.6 5.6 0 0 1 11.2 0v.7"/>',
  friends: '<circle cx="9" cy="8" r="3"/><path d="M3.5 20v-2a5.5 5.5 0 0 1 11 0v2M16 5.2a3 3 0 0 1 0 5.6M17 14a4.5 4.5 0 0 1 3.5 4.4V20"/>',
  groups: '<circle cx="12" cy="7.5" r="2.8"/><path d="M7 20v-2a5 5 0 0 1 10 0v2M5.8 6a2.5 2.5 0 0 0 0 5M18.2 6a2.5 2.5 0 0 1 0 5M3 18v-1a4 4 0 0 1 2.5-3.7M21 18v-1a4 4 0 0 0-2.5-3.7"/>',
  "my-posts": '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="m4 15 4.5-4 4 3.5 2.5-2 5 4.5"/><circle cx="15.5" cy="8.5" r="1.3"/>',
  account: '<rect x="3.5" y="5" width="17" height="14" rx="3"/><circle cx="8.5" cy="10" r="1.8"/><path d="M5.8 15.5a2.7 2.7 0 0 1 5.4 0M14 10h3.5M14 14h3.5"/>',
  word: '<rect x="3.5" y="5" width="17" height="14" rx="3"/><path d="M8 15.5 12 8.5l4 7M9.5 13h5"/>',
  grammar: '<rect x="9" y="3.5" width="6" height="4.5" rx="1.2"/><path d="M12 8v4M6 15v-3h12v3"/><rect x="3" y="15" width="6" height="5.5" rx="1.3"/><rect x="15" y="15" width="6" height="5.5" rx="1.3"/>',
  expression: '<path d="M20.5 11a8.5 8.5 0 0 1-8.5 8.5H9l-5 2 1.3-5A8.5 8.5 0 1 1 20.5 11Z"/><path d="M8.5 12.5v-2a2 2 0 0 1 2-2m3 4v-2a2 2 0 0 1 2-2"/>',
  order: '<rect x="3.5" y="4" width="6" height="6" rx="1.5"/><rect x="3.5" y="14" width="6" height="6" rx="1.5"/><path d="M16 4v16m-3-13 3-3 3 3m-6 10 3 3 3-3"/>',
  blank: '<rect x="3" y="6" width="18" height="12" rx="3"/><path d="M10 10a2 2 0 1 1 3.2 1.6c-.8.6-1.2 1-1.2 1.9"/><path d="M12 15.5h.01"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  write: '<path d="M12 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-6M10 14l1-4 7-7a1.4 1.4 0 0 1 2 0l1 1a1.4 1.4 0 0 1 0 2l-7 7-4 1ZM16.5 4.5l3 3"/>',
  "chevron-right": '<path d="m9 6 6 6-6 6"/>',
  "chevron-down": '<path d="m6 9 6 6 6-6"/>',
  "chevron-left": '<path d="m15 6-6 6 6 6"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  save: '<path d="M7 3.5h10a2 2 0 0 1 2 2v15l-7-4.5-7 4.5v-15a2 2 0 0 1 2-2Z"/>',
  photo: '<rect x="3.5" y="3.5" width="17" height="17" rx="3"/><circle cx="9" cy="9" r="1.8"/><path d="m4 17 4.5-4.5 3.5 3.5 4.5-5 4 4"/>',
  send: '<path d="M3.5 10.5 20.5 3.5 14 20.5l-3.5-7-7-3Z M10.5 13.5l10-10"/>',
  record: '<rect x="8.5" y="3" width="7" height="12" rx="3.5"/><path d="M5.5 11v1a6.5 6.5 0 0 0 13 0v-1M12 18.5V21M9 21h6"/>',
  heart: '<path d="M12 20S3.5 14.8 3.5 9.4a4.6 4.6 0 0 1 8.5-2.5 4.6 4.6 0 0 1 8.5 2.5C20.5 14.8 12 20 12 20Z"/>',
  reply: '<path d="m9 5-5.5 5.5L9 16M4 10.5h9a7 7 0 0 1 7 7V19"/>',
  control: '<path d="M4 6h5m4 0h7M4 12h10m4 0h2M4 18h2m4 0h10"/><circle cx="11" cy="6" r="2"/><circle cx="16" cy="12" r="2"/><circle cx="8" cy="18" r="2"/>',
  ai: '<path d="M11 3.5c1.1 4.8 2.7 6.4 7.5 7.5-4.8 1.1-6.4 2.7-7.5 7.5C9.9 13.7 8.3 12.1 3.5 11c4.8-1.1 6.4-2.7 7.5-7.5Z M19 3v4m-2-2h4M19 17v4m-2-2h4"/>',
  minus: '<path d="M5 12h14"/>',
  plus: '<path d="M5 12h14M12 5v14"/>',
  region: '<path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2.5"/>',
  language: '<circle cx="12" cy="12" r="8.5"/><ellipse cx="12" cy="12" rx="3.7" ry="8.5"/><path d="M3.5 12h17"/>',
  "sound-on": '<path d="M4 9h4l5-4v14l-5-4H4Z M16 9a4.5 4.5 0 0 1 0 6M18.8 6.2a8 8 0 0 1 0 11.6"/>',
  "sound-off": '<path d="M4 9h4l5-4v14l-5-4H4Z M16.5 9.5l5 5m0-5-5 5"/>',
  reject: '<circle cx="12" cy="12" r="8.5"/><path d="m9 9 6 6m0-6-6 6"/>',
  accept: '<circle cx="12" cy="12" r="8.5"/><path d="m8 12 2.7 2.7 5.3-5.4"/>',
} as const;

export type AbrodyIconName = keyof typeof ICONS;

/** Source colors of the icon set (accent = *_active, inactive = *_inactive, mono = *_mono). */
export const ABRODY_ICON_COLORS = {
  accent: "#E84B60",
  inactive: "#85858B",
  mono: "#202124",
} as const;

export default function AbrodyIcon({
  name,
  size = 24,
  color = "currentColor",
  className,
  style,
  label,
}: {
  name: AbrodyIconName;
  size?: number;
  color?: string;
  className?: string;
  style?: React.CSSProperties;
  /** Accessible name, only when the parent control has no label of its own. */
  label?: string;
}) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}
      focusable="false"
      className={className}
      style={{ color, flexShrink: 0, display: "block", ...style }}
      dangerouslySetInnerHTML={{ __html: ICONS[name] }}
    />
  );
}
