"use client";

import { Fragment, useState, type ReactNode } from "react";
import { Check, Copy } from "lucide-react";
import s from "./research.module.css";

interface Props {
  content: string;
  en?: boolean;
  compact?: boolean;
  collapseStructuredBlocks?: boolean;
}

type Block =
  | { type: "heading"; level: number; text: string }
  | { type: "hr" }
  | { type: "code"; lang: string; code: string }
  | { type: "table"; headers: string[]; rows: string[][] }
  | { type: "blockquote"; lines: string[] }
  | { type: "ul"; items: string[] }
  | { type: "ol"; items: string[] }
  | { type: "paragraph"; lines: string[] };

function isTableDivider(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed.includes("|") || !trimmed.includes("-")) return false;
  const cells = trimmed
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map(c => c.trim());
  return cells.length >= 2 && cells.every(c => /^:?-{2,}:?$/.test(c));
}

function splitTableRow(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map(c => c.trim());
}

function parseBlocks(raw: string): Block[] {
  const lines = raw.replace(/\r\n/g, "\n").split("\n");
  const blocks: Block[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    // Fenced code block (handles unclosed fences gracefully while streaming)
    const fenceMatch = /^```([^\s`]*)\s*$/.exec(trimmed);
    if (fenceMatch) {
      const lang = (fenceMatch[1] || "").toLowerCase();
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !/^```\s*$/.test(lines[i].trim())) {
        codeLines.push(lines[i]);
        i++;
      }
      if (i < lines.length && /^```\s*$/.test(lines[i].trim())) i++;
      blocks.push({ type: "code", lang, code: codeLines.join("\n") });
      continue;
    }

    // Horizontal rule
    if (/^(?:---|\*\*\*|___)\s*$/.test(trimmed)) {
      blocks.push({ type: "hr" });
      i++;
      continue;
    }

    // Heading (# through ####)
    const headingMatch = /^(#{1,4})\s+(.+)$/.exec(trimmed);
    if (headingMatch) {
      blocks.push({ type: "heading", level: headingMatch[1].length, text: headingMatch[2].trim() });
      i++;
      continue;
    }

    // GFM pipe table
    if (trimmed.includes("|") && i + 1 < lines.length && isTableDivider(lines[i + 1])) {
      const headers = splitTableRow(trimmed);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().includes("|") && lines[i].trim() !== "") {
        rows.push(splitTableRow(lines[i]));
        i++;
      }
      blocks.push({ type: "table", headers, rows });
      continue;
    }

    // Blockquote
    if (/^>\s?/.test(trimmed)) {
      const qLines: string[] = [];
      while (i < lines.length && /^>\s?/.test(lines[i].trim())) {
        qLines.push(lines[i].trim().replace(/^>\s?/, ""));
        i++;
      }
      blocks.push({ type: "blockquote", lines: qLines });
      continue;
    }

    // Unordered list
    if (/^[-*+]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*+]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*+]\s+/, ""));
        i++;
      }
      blocks.push({ type: "ul", items });
      continue;
    }

    // Ordered list
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ""));
        i++;
      }
      blocks.push({ type: "ol", items });
      continue;
    }

    // Paragraph (stops cleanly before block-level syntax)
    const pLines: string[] = [];
    while (i < lines.length) {
      const cur = lines[i];
      const curTrim = cur.trim();
      if (!curTrim) break;
      if (/^```/.test(curTrim)) break;
      if (/^(#{1,4})\s+/.test(curTrim)) break;
      if (/^(?:---|\*\*\*|___)\s*$/.test(curTrim)) break;
      if (/^>\s?/.test(curTrim)) break;
      if (/^[-*+]\s+/.test(curTrim)) break;
      if (/^\d+\.\s+/.test(curTrim)) break;
      if (curTrim.includes("|") && i + 1 < lines.length && isTableDivider(lines[i + 1])) break;
      pLines.push(cur);
      i++;
    }
    if (pLines.length) blocks.push({ type: "paragraph", lines: pLines });
  }

  return blocks;
}

function isSafeHref(url: string): boolean {
  return url.startsWith("https://") || url.startsWith("http://") || url.startsWith("/");
}

function renderFormattedSegment(text: string, keyPrefix: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  // Matches links, **bold**, *italic*, ~~strike~~, __bold__, and word-boundary _italic_ (protecting SNAKE_CASE IDs)
  const tokenRe =
    /\[([^\]]+)\]\(([^)\s]+)\)|\*\*([^*]+?)\*\*|~~([^~]+?)~~|\*([^*\n]+?)\*|(?<![\w_])__([^_\n]+?)__(?![\w_])|(?<![\w_])_([^_\n]+?)_(?![\w_])/g;

  let lastIdx = 0;
  let match: RegExpExecArray | null;
  let k = 0;

  while ((match = tokenRe.exec(text)) !== null) {
    if (match.index > lastIdx) {
      nodes.push(text.slice(lastIdx, match.index));
    }

    const key = `${keyPrefix}-${k++}`;
    if (match[1] !== undefined && match[2] !== undefined) {
      const label = match[1];
      const href = match[2];
      if (isSafeHref(href)) {
        nodes.push(
          <a key={key} href={href} target="_blank" rel="noopener noreferrer" className={s.mdLink}>
            {label}
          </a>
        );
      } else {
        nodes.push(<span key={key}>{label} ({href})</span>);
      }
    } else if (match[3] !== undefined) {
      nodes.push(<strong key={key}>{renderFormattedSegment(match[3], `${key}-b`)}</strong>);
    } else if (match[4] !== undefined) {
      nodes.push(<del key={key}>{renderFormattedSegment(match[4], `${key}-s`)}</del>);
    } else if (match[5] !== undefined) {
      nodes.push(<em key={key}>{renderFormattedSegment(match[5], `${key}-i`)}</em>);
    } else if (match[6] !== undefined) {
      nodes.push(<strong key={key}>{renderFormattedSegment(match[6], `${key}-ub`)}</strong>);
    } else if (match[7] !== undefined) {
      nodes.push(<em key={key}>{renderFormattedSegment(match[7], `${key}-ui`)}</em>);
    }

    lastIdx = match.index + match[0].length;
  }

  if (lastIdx < text.length) {
    nodes.push(text.slice(lastIdx));
  }

  return nodes;
}

function renderInline(text: string, keyPrefix: string): ReactNode[] {
  // Split inline code spans first so symbols inside backticks stay literal
  const parts = text.split(/(`[^`\n]+`)/g);
  const out: ReactNode[] = [];

  parts.forEach((part, idx) => {
    if (!part) return;
    if (part.startsWith("`") && part.endsWith("`") && part.length >= 2) {
      out.push(
        <code key={`${keyPrefix}-c-${idx}`} className={s.mdInlineCode}>
          {part.slice(1, -1)}
        </code>
      );
    } else {
      out.push(
        <Fragment key={`${keyPrefix}-t-${idx}`}>
          {renderFormattedSegment(part, `${keyPrefix}-t-${idx}`)}
        </Fragment>
      );
    }
  });

  return out;
}

function CodeBlock({ lang, code, en }: { lang: string; code: string; en?: boolean }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      void navigator.clipboard.writeText(code).then(() => {
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1500);
      });
    }
  };

  return (
    <div className={s.mdCodeBlock}>
      <div className={s.mdCodeHead}>
        <span>{lang || "text"}</span>
        <button type="button" className={s.mdCodeCopy} onClick={handleCopy}>
          {copied ? <Check size={11} /> : <Copy size={11} />}
          <span>{copied ? (en ? "Copied" : "복사됨") : (en ? "Copy" : "복사")}</span>
        </button>
      </div>
      <pre>
        <code>{code}</code>
      </pre>
    </div>
  );
}

export default function MarkdownMessage({ content, en = false, compact = false, collapseStructuredBlocks = false }: Props) {
  const blocks = parseBlocks(content);
  if (blocks.length === 0) return null;

  return (
    <div className={compact ? `${s.mdRoot} ${s.mdCompact}` : s.mdRoot}>
      {blocks.map((b, idx) => {
        if (b.type === "code") {
          if (collapseStructuredBlocks && (b.lang === "deulso-command" || b.lang === "deulso-patch")) {
            const label =
              b.lang === "deulso-command"
                ? en
                  ? "Raw motor command JSON"
                  : "원본 모터 명령 JSON 보기"
                : en
                ? "Raw controller patch JSON"
                : "원본 제어기 패치 JSON 보기";
            return (
              <details key={idx} className={s.mdRawJson}>
                <summary>{label}</summary>
                <CodeBlock lang={b.lang} code={b.code} en={en} />
              </details>
            );
          }
          return <CodeBlock key={idx} lang={b.lang} code={b.code} en={en} />;
        }

        if (b.type === "hr") return <hr key={idx} className={s.mdHr} />;

        if (b.type === "heading") {
          const inner = renderInline(b.text, `h-${idx}`);
          if (b.level === 1) return <h3 key={idx} className={s.mdH1}>{inner}</h3>;
          if (b.level === 2) return <h4 key={idx} className={s.mdH2}>{inner}</h4>;
          if (b.level === 3) return <h5 key={idx} className={s.mdH3}>{inner}</h5>;
          return <h6 key={idx} className={s.mdH4}>{inner}</h6>;
        }

        if (b.type === "blockquote") {
          return (
            <blockquote key={idx} className={s.mdQuote}>
              {b.lines.map((line, lIdx) => (
                <Fragment key={lIdx}>
                  {renderInline(line, `q-${idx}-${lIdx}`)}
                  {lIdx < b.lines.length - 1 && <br />}
                </Fragment>
              ))}
            </blockquote>
          );
        }

        if (b.type === "ul") {
          return (
            <ul key={idx} className={s.mdList}>
              {b.items.map((item, iIdx) => (
                <li key={iIdx}>{renderInline(item, `ul-${idx}-${iIdx}`)}</li>
              ))}
            </ul>
          );
        }

        if (b.type === "ol") {
          return (
            <ol key={idx} className={s.mdList}>
              {b.items.map((item, iIdx) => (
                <li key={iIdx}>{renderInline(item, `ol-${idx}-${iIdx}`)}</li>
              ))}
            </ol>
          );
        }

        if (b.type === "table") {
          return (
            <div key={idx} className={s.mdTableWrap}>
              <table className={s.mdTable}>
                <thead>
                  <tr>
                    {b.headers.map((h, hIdx) => (
                      <th key={hIdx}>{renderInline(h, `th-${idx}-${hIdx}`)}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {b.rows.map((row, rIdx) => (
                    <tr key={rIdx}>
                      {b.headers.map((_, cIdx) => (
                        <td key={cIdx}>{renderInline(row[cIdx] || "", `td-${idx}-${rIdx}-${cIdx}`)}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }

        return (
          <p key={idx} className={s.mdPara}>
            {b.lines.map((line, lIdx) => (
              <Fragment key={lIdx}>
                {renderInline(line, `p-${idx}-${lIdx}`)}
                {lIdx < b.lines.length - 1 && <br />}
              </Fragment>
            ))}
          </p>
        );
      })}
    </div>
  );
}
