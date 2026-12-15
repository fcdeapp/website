"use client";

import { useState } from "react";
import { Download, Trash2 } from "lucide-react";
import MarkdownMessage from "./MarkdownMessage";
import type { DecisionAuditEntry } from "./simEngine";
import s from "./research.module.css";

interface Props {
  en: boolean;
  entries: DecisionAuditEntry[];
  onClear: () => void;
}

export default function DecisionLogPanel({ en, entries, onClear }: Props) {
  const t = (ko: string, eng: string) => (en ? eng : ko);
  const [filter, setFilter] = useState<"ALL" | DecisionAuditEntry["kind"]>("ALL");

  const visible = filter === "ALL" ? entries : entries.filter(e => e.kind === filter);

  const exportLog = (fmt: "json" | "md") => {
    const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
    const content =
      fmt === "json"
        ? JSON.stringify({ exportedAt: new Date().toISOString(), count: entries.length, entries }, null, 2)
        : [
            `# Deulso Autonomous Decision & AI Audit Log (${stamp})`,
            "",
            ...entries.map(e =>
              [
                `## [${e.at}] ${e.kind} · t=${e.simTimeS.toFixed(2)}s · ${e.routeLabel}${e.model ? ` (${e.model})` : ""}`,
                `**${e.title}**`,
                e.summary,
                e.reasoning ? `\n<details><summary>Reasoning</summary>\n\n${e.reasoning}\n\n</details>` : "",
                e.command ? `\n\`\`\`json\n${JSON.stringify(e.command, null, 2)}\n\`\`\`` : "",
                e.patch ? `\n\`\`\`json\n${JSON.stringify(e.patch, null, 2)}\n\`\`\`` : "",
                "",
              ].join("\n")
            ),
          ].join("\n");

    const blob = new Blob([content], { type: fmt === "json" ? "application/json" : "text/markdown" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `deulso-decision-audit-${stamp}.${fmt}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section className={s.card} aria-label={t("센서·AI 판단 감사 로그", "Decision & AI Audit Log")}>
      <div className={s.cardHead}>
        <div>
          <span className={s.eyebrow}>04 / DECISION &amp; CAPTURE AUDIT</span>
          <h2>{t("카메라 · 센서 · AI 모터 판단 전체 로그", "Full Multimodal Capture, AI Reasoning & Motor Decision Log")}</h2>
          <p className={s.muted}>
            {t(
              "3D 주행 중 캡쳐한 5개 카메라 이미지, 센서·추종오차·모터 상태, GPT 추론 과정, 그리고 실제 적용된 모터/파라미터 명령을 시간순으로 기록합니다.",
              "Chronological audit trail of 5-camera captures, sensor/tracking/motor states, streamed GPT reasoning, and validated actuator commands."
            )}
          </p>
        </div>
        <div className={s.headBtns}>
          <button type="button" className={s.chipBtn} onClick={() => exportLog("md")} disabled={!entries.length}>
            <Download size={12} /> .md
          </button>
          <button type="button" className={s.chipBtn} onClick={() => exportLog("json")} disabled={!entries.length}>
            <Download size={12} /> .json
          </button>
          <button type="button" className={s.chipBtn} onClick={onClear} disabled={!entries.length}>
            <Trash2 size={12} /> {t("비우기", "Clear")}
          </button>
        </div>
      </div>

      <div className={s.tabs}>
        {(["ALL", "CAPTURE", "AI_REQUEST", "AI_COMMAND", "APPLIED"] as const).map(k => (
          <button key={k} type="button" className={filter === k ? s.tabActive : s.tab} onClick={() => setFilter(k)}>
            {k === "ALL" ? t("전체", "All") : k} ({k === "ALL" ? entries.length : entries.filter(e => e.kind === k).length})
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <p className={s.muted}>
          {t(
            "아직 기록된 판단 로그가 없습니다. 상단 3D 장면에서 '5카메라·센서·모터 캡쳐 -> AI 판단'을 누르면 스냅샷과 제어 판단 로그가 여기에 누적됩니다.",
            "No log entries yet. Capture the 5 onboard cameras and motor states above to record snapshots and AI controller decisions."
          )}
        </p>
      ) : (
        <div className={s.auditList}>
          {visible.map(entry => (
            <div key={entry.id} className={s.auditItem}>
              <div className={s.auditHead}>
                <span className={s.stageBadge}>{entry.kind}</span>
                <code>{entry.at} · t={entry.simTimeS.toFixed(2)}s</code>
                <span>{entry.routeLabel}</span>
                {entry.model && <strong>{entry.model}</strong>}
              </div>
              <strong>{entry.title}</strong>
              <p className={s.muted}>{entry.summary}</p>
              {entry.snapshot && (
                <div className={s.thumbRow}>
                  {entry.snapshot.cameras.map(cam => (
                    <figure key={cam.name} className={s.thumb}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={cam.dataUrl} alt={cam.label} width={96} height={54} />
                      <figcaption>{cam.label}</figcaption>
                    </figure>
                  ))}
                </div>
              )}
              {entry.reasoning && (
                <details className={s.reasoningBox}>
                  <summary className={s.reasoningToggle}>{t("추론 로그 보기", "Reasoning trace")} ({entry.reasoning.length} chars)</summary>
                  <div className={s.reasoningBody}>
                    <MarkdownMessage content={entry.reasoning} en={en} compact />
                  </div>
                </details>
              )}
              {entry.command && (
                <div className={s.miniTableWrap}>
                  <table className={s.table}>
                    <thead>
                      <tr>
                        <th>Pod</th>
                        <th>Steer (°)</th>
                        <th>L / R (rad/s)</th>
                        <th>Torque Lim (N·m)</th>
                        <th>Jack Trim (mm)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {entry.command.pods.map(p => (
                        <tr key={p.id}>
                          <td><code>{p.id}</code></td>
                          <td>{p.steerDeg}</td>
                          <td>{p.wheelLeftRadS} / {p.wheelRightRadS}</td>
                          <td>{p.torqueLimitNm}</td>
                          <td>{p.jackTrimMm}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
