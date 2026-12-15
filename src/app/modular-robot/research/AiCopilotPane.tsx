"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Bot,
  Check,
  ChevronDown,
  ChevronRight,
  Download,
  KeyRound,
  Paperclip,
  Play,
  RotateCcw,
  Send,
  Sparkles,
  Square,
  Trash2,
  X,
} from "lucide-react";
import {
  EDITABLE_FIELDS,
  parseDeulsoPatches,
  type DeulsoPatchProposal,
  type RobotConfig,
} from "./simEngine";
import s from "./research.module.css";

export interface ResearchModelSpec {
  id: string;
  label: string;
  family: "reasoning" | "standard";
  description: string;
}

export interface AttachedFileItem {
  id: string;
  name: string;
  kind: "text" | "image";
  content: string;
  bytes: number;
}

export interface ChatTurn {
  id: string;
  role: "user" | "assistant";
  content: string;
  reasoning?: string;
  model?: string;
  statusStage?: string;
  elapsedMs?: number;
  usage?: { input_tokens?: number; output_tokens?: number; reasoning_tokens?: number };
  appliedPatch?: Partial<RobotConfig>;
}

interface ContextOption {
  id: string;
  label: string;
  buildText: () => string;
}

interface Props {
  en: boolean;
  config: RobotConfig;
  contextOptions: ContextOption[];
  attachments: AttachedFileItem[];
  onAddAttachment: (item: AttachedFileItem) => void;
  onRemoveAttachment: (id: string) => void;
  onApplyPatch: (patch: Partial<RobotConfig>, title: string) => void;
  onRevertPatch: (prevConfig: RobotConfig) => void;
  prePatchSnapshot: RobotConfig | null;
}

const FALLBACK_MODELS: ResearchModelSpec[] = [
  { id: "gpt-5.4-mini", label: "GPT-5.4 mini", family: "reasoning", description: "Fast reasoning & patch synthesis" },
  { id: "gpt-5.4", label: "GPT-5.4", family: "reasoning", description: "Flagship engineering & control analysis" },
  { id: "gpt-5.2", label: "GPT-5.2", family: "reasoning", description: "Deep multi-stage diagnosis" },
  { id: "gpt-4.1", label: "GPT-4.1", family: "standard", description: "Precision code & parameter diffs" },
  { id: "gpt-4.1-mini", label: "GPT-4.1 mini", family: "standard", description: "Low-latency iteration" },
  { id: "o4-mini", label: "o4-mini", family: "reasoning", description: "Compact kinematics & math reasoning" },
  { id: "o3", label: "o3", family: "reasoning", description: "Deepest physics & safety reasoning" },
];

function researchEndpoint(): string | null {
  if (typeof window === "undefined") return null;
  if (/^http:\/\/(?:127\.0\.0\.1|localhost):(?:3000|3444|4173)$/.test(location.origin)) {
    return "http://127.0.0.1:8787/api/deulso/research/";
  }
  return location.origin === "https://website.fcde.app" ? "https://kr.fcde.app/api/deulso/research/" : null;
}

export default function AiCopilotPane({
  en,
  config,
  contextOptions,
  attachments,
  onAddAttachment,
  onRemoveAttachment,
  onApplyPatch,
  onRevertPatch,
  prePatchSnapshot,
}: Props) {
  const t = (ko: string, eng: string) => (en ? eng : ko);
  const [models, setModels] = useState<ResearchModelSpec[]>(FALLBACK_MODELS);
  const [selectedModel, setSelectedModel] = useState("gpt-5.4-mini");
  const [effort, setEffort] = useState<"low" | "medium" | "high">("medium");
  const [apiState, setApiState] = useState<"checking" | "ready" | "unconfigured" | "offline">("checking");
  const [tokenRequired, setTokenRequired] = useState(false);
  const [bearerToken, setBearerToken] = useState("");
  const [showTokenBox, setShowTokenBox] = useState(false);

  const [selectedCtx, setSelectedCtx] = useState<string[]>(["sim", "robot", "v1210b"]);
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [draft, setDraft] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [liveStage, setLiveStage] = useState<string>("");
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [expandedReasoning, setExpandedReasoning] = useState<Record<string, boolean>>({});

  const abortRef = useRef<AbortController | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const baseUrl = useMemo(() => researchEndpoint(), []);

  useEffect(() => {
    if (!baseUrl) {
      setApiState("offline");
      return;
    }
    const ctrl = new AbortController();
    fetch(baseUrl + "status", { signal: ctrl.signal })
      .then(r => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then(data => {
        if (ctrl.signal.aborted) return;
        if (Array.isArray(data.models) && data.models.length) setModels(data.models);
        if (data.defaultModel) setSelectedModel(data.defaultModel);
        setTokenRequired(Boolean(data.tokenRequired));
        setApiState(data.enabled ? "ready" : "unconfigured");
      })
      .catch(() => {
        if (!ctrl.signal.aborted) setApiState("offline");
      });
    return () => ctrl.abort();
  }, [baseUrl]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [turns, streaming]);

  const toggleCtx = (id: string) => {
    setSelectedCtx(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]));
  };

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList) return;
    for (const file of Array.from(fileList)) {
      if (attachments.length >= 12) break;
      const isImg = /^image\/(png|jpeg|webp|gif)$/.test(file.type);
      if (isImg) {
        if (file.size > 1_100_000) continue;
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ""));
          reader.onerror = () => reject(new Error("read_error"));
          reader.readAsDataURL(file);
        });
        onAddAttachment({
          id: `${file.name}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          name: file.name,
          kind: "image",
          content: dataUrl,
          bytes: file.size,
        });
      } else {
        const text = (await file.text()).slice(0, 190000);
        onAddAttachment({
          id: `${file.name}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          name: file.name,
          kind: "text",
          content: text,
          bytes: text.length,
        });
      }
    }
  };

  const downloadWorklog = (format: "md" | "json") => {
    const contextText = contextOptions
      .filter(c => selectedCtx.includes(c.id))
      .map(c => `## Context: ${c.label}\n${c.buildText()}`)
      .join("\n\n");

    const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
    let content = "";
    let mime = "text/markdown";
    if (format === "json") {
      mime = "application/json";
      content = JSON.stringify(
        {
          exportedAt: new Date().toISOString(),
          model: selectedModel,
          reasoningEffort: effort,
          activeConfig: config,
          selectedContexts: selectedCtx,
          attachments: attachments.map(a => ({ name: a.name, kind: a.kind, bytes: a.bytes })),
          turns,
          contextSnapshot: contextText,
        },
        null,
        2
      );
    } else {
      content = [
        `# Deulso Research Workbench Log (${stamp})`,
        `- Model: ${selectedModel} (reasoning: ${effort})`,
        `- Robot Config: \`${JSON.stringify(config)}\``,
        "",
        contextText,
        "",
        "## AI Session Transcript",
        ...turns.flatMap(turn => [
          `### ${turn.role === "user" ? "User" : `Assistant (${turn.model || selectedModel})`}`,
          turn.reasoning ? `<details><summary>Reasoning</summary>\n\n${turn.reasoning}\n\n</details>\n` : "",
          turn.content,
          "",
        ]),
      ].join("\n");
    }

    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `deulso-research-log-${stamp}.${format}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const sendMessage = async (promptOverride?: string) => {
    const prompt = (promptOverride ?? draft).trim();
    if (!prompt || streaming) return;
    setErrorBanner(null);

    if (!baseUrl) {
      setErrorBanner(t("현재 출처에서는 AI 엔드포인트가 비활성입니다 (kr.fcde.app 또는 로컬 standalone 서버 필요).", "AI endpoint unavailable on this origin."));
      return;
    }

    const userTurn: ChatTurn = { id: `u-${Date.now()}`, role: "user", content: prompt };
    const assistantId = `a-${Date.now() + 1}`;
    const assistantTurn: ChatTurn = {
      id: assistantId,
      role: "assistant",
      content: "",
      reasoning: "",
      model: selectedModel,
      statusStage: "analyzing_context",
    };

    const nextTurns = [...turns, userTurn];
    setTurns([...nextTurns, assistantTurn]);
    setExpandedReasoning(prev => ({ ...prev, [assistantId]: true }));
    if (!promptOverride) setDraft("");
    setStreaming(true);
    setLiveStage("analyzing_context");

    const contextSummary = contextOptions
      .filter(c => selectedCtx.includes(c.id))
      .map(c => `### ${c.label}\n${c.buildText()}`)
      .join("\n\n");

    const ctrl = new AbortController();
    abortRef.current = ctrl;

    try {
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (bearerToken.trim()) headers.Authorization = `Bearer ${bearerToken.trim()}`;

      const res = await fetch(baseUrl + "chat", {
        method: "POST",
        headers,
        signal: ctrl.signal,
        body: JSON.stringify({
          model: selectedModel,
          reasoningEffort: effort,
          contextSummary,
          messages: nextTurns.map(x => ({ role: x.role, content: x.content })),
          attachments: attachments.map(a => ({ name: a.name, kind: a.kind, content: a.content })),
        }),
      });

      if (!res.ok || !res.body) {
        const errJson = await res.json().catch(() => ({ error: `HTTP ${res.status}` }));
        throw new Error(errJson.error || `HTTP ${res.status}`);
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      const updateAssistant = (patcher: (prev: ChatTurn) => ChatTurn) => {
        setTurns(prev => prev.map(item => (item.id === assistantId ? patcher(item) : item)));
      };

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        let splitIdx: number;
        while ((splitIdx = buffer.indexOf("\n\n")) !== -1) {
          const block = buffer.slice(0, splitIdx);
          buffer = buffer.slice(splitIdx + 2);
          let eventName = "message";
          const dataLines: string[] = [];
          for (const line of block.split("\n")) {
            if (line.startsWith("event:")) eventName = line.slice(6).trim();
            else if (line.startsWith("data:")) dataLines.push(line.slice(5).trim());
          }
          if (!dataLines.length) continue;
          const payload = JSON.parse(dataLines.join("\n"));

          if (eventName === "status") {
            setLiveStage(payload.stage || "");
            updateAssistant(item => ({ ...item, statusStage: payload.stage || item.statusStage }));
          } else if (eventName === "reasoning") {
            updateAssistant(item => ({ ...item, reasoning: (item.reasoning || "") + (payload.delta || "") }));
          } else if (eventName === "text") {
            updateAssistant(item => ({ ...item, content: item.content + (payload.delta || "") }));
          } else if (eventName === "usage") {
            updateAssistant(item => ({ ...item, elapsedMs: payload.elapsed_ms, usage: payload }));
          } else if (eventName === "error") {
            setErrorBanner(payload.error || "stream_error");
          }
        }
      }
    } catch (err) {
      if ((err as Error).name !== "AbortError") {
        const msg = (err as Error).message || "request_failed";
        setErrorBanner(msg);
        setTurns(prev =>
          prev.map(item =>
            item.id === assistantId && !item.content
              ? { ...item, content: t(`오류: ${msg}`, `Error: ${msg}`), statusStage: "error" }
              : item
          )
        );
      }
    } finally {
      setStreaming(false);
      setLiveStage("");
      abortRef.current = null;
    }
  };

  const quickPrompts = [
    t("현재 시뮬레이션 로그와 v1.2.10-b 데이터를 분석해 개선 패치를 제안해줘", "Analyze active sim log + v1.2.10-b and propose a parameter patch"),
    t("dual_human_01 정지 접촉(-40도)을 방지하려면 어떤 제어 파라미터를 바꿔야 할까?", "How can we eliminate dual_human_01 stationary contact via control parameters?"),
    t("이 단지의 후방 벽 거리와 문폭에 맞게 가드·속도 설정을 최적화해줘", "Optimize guard and speed parameters for this site's corridor & door geometry"),
  ];

  const fieldLabel = (k: string) => {
    const f = EDITABLE_FIELDS.find(x => x.key === k);
    return f ? `${t(f.ko, f.en)} (${k})` : k;
  };

  const stageLabel = (stage?: string) => {
    if (stage === "analyzing_context") return t("컨텍스트·로그 분석 중...", "Analyzing context & logs...");
    if (stage === "thinking") return t("추론 중 (Thinking)...", "Thinking (Reasoning)...");
    if (stage === "writing") return t("해결책·패치 작성 중...", "Writing diagnosis & patch...");
    if (stage === "done") return t("완료", "Done");
    return stage || "";
  };

  return (
    <aside className={s.copilot} aria-label="Deulso AI Co-Pilot">
      <div className={s.copilotHead}>
        <div className={s.copilotTitle}>
          <Bot size={16} />
          <strong>DEULSO COPILOT</strong>
          <span className={apiState === "ready" ? s.dotOnline : s.dotOffline}>
            {apiState === "ready"
              ? "OPENAI_DEULSO_API_KEY"
              : apiState === "unconfigured"
              ? t("서버 키 미설정", "Key unset")
              : apiState === "checking"
              ? t("연결 확인중", "Checking")
              : t("오프라인", "Offline")}
          </span>
        </div>
        <div className={s.copilotActions}>
          <button type="button" className={s.iconBtn} title={t("작업로그 Markdown 저장", "Download Markdown log")} onClick={() => downloadWorklog("md")}>
            <Download size={14} /> .md
          </button>
          <button type="button" className={s.iconBtn} title={t("작업로그 JSON 저장", "Download JSON log")} onClick={() => downloadWorklog("json")}>
            .json
          </button>
          <button type="button" className={s.iconBtn} title="Token" onClick={() => setShowTokenBox(v => !v)}>
            <KeyRound size={14} />
          </button>
          <button type="button" className={s.iconBtn} title={t("대화 초기화", "Reset chat")} onClick={() => { setTurns([]); setErrorBanner(null); }}>
            <Trash2 size={14} />
          </button>
        </div>
      </div>

      <div className={s.modelBar}>
        <label className={s.selectWrap}>
          <span>{t("모델", "Model")}</span>
          <select value={selectedModel} onChange={e => setSelectedModel(e.target.value)} disabled={streaming}>
            {models.map(m => (
              <option key={m.id} value={m.id}>
                {m.label} ({m.family})
              </option>
            ))}
          </select>
        </label>
        <label className={s.selectWrap}>
          <span>{t("사고 깊이", "Reasoning")}</span>
          <select value={effort} onChange={e => setEffort(e.target.value as "low" | "medium" | "high")} disabled={streaming}>
            <option value="low">low</option>
            <option value="medium">medium</option>
            <option value="high">high</option>
          </select>
        </label>
      </div>

      {(showTokenBox || tokenRequired) && (
        <div className={s.tokenBox}>
          <input
            type="password"
            value={bearerToken}
            onChange={e => setBearerToken(e.target.value)}
            placeholder={tokenRequired ? t("DEULSO_RESEARCH_TOKEN 입력 필요", "Enter DEULSO_RESEARCH_TOKEN") : t("선택: Research Bearer 토큰", "Optional Research Bearer token")}
          />
        </div>
      )}

      {apiState !== "ready" && (
        <div className={s.noticeBar}>
          {t(
            "백엔드에 OPENAI_DEULSO_API_KEY가 연결되면 실시간 스트리밍 추론이 활성화됩니다. 좌측 시뮬레이터·배치 테스트·파라미터 수정·로그 다운로드는 키 없이도 즉시 동작합니다.",
            "Live streaming reasoning activates once OPENAI_DEULSO_API_KEY is live on the backend. Simulator, batch testing, parameter edits, and log downloads work offline."
          )}
        </div>
      )}

      <div className={s.contextSection}>
        <div className={s.contextRow}>
          {contextOptions.map(ctx => {
            const active = selectedCtx.includes(ctx.id);
            return (
              <button
                key={ctx.id}
                type="button"
                className={active ? s.ctxActive : s.ctxChip}
                onClick={() => toggleCtx(ctx.id)}
              >
                {active && <Check size={11} />} #{ctx.label}
              </button>
            );
          })}
          <button type="button" className={s.ctxAdd} onClick={() => fileInputRef.current?.click()}>
            <Paperclip size={12} /> {t("파일 첨부", "Attach File")}
          </button>
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept=".json,.csv,.md,.txt,.py,.log,.ts,.tsx,.png,.jpg,.jpeg,.webp"
            hidden
            onChange={e => { void handleFiles(e.target.files); e.target.value = ""; }}
          />
        </div>

        {attachments.length > 0 && (
          <div className={s.attachList}>
            {attachments.map(a => (
              <span key={a.id} className={s.attachPill}>
                <span>{a.name} ({Math.max(1, Math.round(a.bytes / 1024))} KB)</span>
                <button type="button" onClick={() => onRemoveAttachment(a.id)} aria-label="Remove attachment">
                  <X size={11} />
                </button>
              </span>
            ))}
          </div>
        )}
      </div>

      {streaming && liveStage && (
        <div className={s.liveThinkingBar}>
          <Sparkles size={13} />
          <span>{stageLabel(liveStage)}</span>
        </div>
      )}

      {errorBanner && <div className={s.errorBar}>{errorBanner}</div>}

      <div
        ref={scrollRef}
        className={s.messages}
        onDragOver={e => e.preventDefault()}
        onDrop={e => {
          e.preventDefault();
          void handleFiles(e.dataTransfer.files);
        }}
      >
        {turns.length === 0 ? (
          <div className={s.emptyChat}>
            <p>
              {t(
                "시뮬레이션 결과, 24건 배치 Diff, 릴리스 데이터(v1.2.10 / a / b) 및 업로드 파일을 컨텍스트로 묶어 GPT 모델과 실시간으로 개선안을 탐색합니다.",
                "Bundle live sim logs, 24-case batch diffs, release datasets (v1.2.10 / a / b), and uploaded files to inspect failures and synthesize patches."
              )}
            </p>
            <div className={s.quickList}>
              {quickPrompts.map((q, idx) => (
                <button key={idx} type="button" className={s.quickBtn} onClick={() => void sendMessage(q)}>
                  {q}
                </button>
              ))}
            </div>
          </div>
        ) : (
          turns.map(turn => {
            const patches: DeulsoPatchProposal[] = turn.role === "assistant" ? parseDeulsoPatches(turn.content) : [];
            const showReason = expandedReasoning[turn.id] ?? false;
            return (
              <div key={turn.id} className={turn.role === "user" ? s.msgUser : s.msgAssistant}>
                <div className={s.msgMeta}>
                  <strong>{turn.role === "user" ? t("연구자", "Engineer") : turn.model || selectedModel}</strong>
                  {turn.statusStage && turn.role === "assistant" && (
                    <span className={s.stageBadge}>{stageLabel(turn.statusStage)}</span>
                  )}
                  {turn.usage && (
                    <span className={s.usageMeta}>
                      {turn.usage.input_tokens || 0} in · {turn.usage.output_tokens || 0} out
                      {turn.usage.reasoning_tokens ? ` · ${turn.usage.reasoning_tokens} reason` : ""}
                      {turn.elapsedMs ? ` · ${(turn.elapsedMs / 1000).toFixed(1)}s` : ""}
                    </span>
                  )}
                </div>

                {turn.reasoning && (
                  <div className={s.reasoningBox}>
                    <button
                      type="button"
                      className={s.reasoningToggle}
                      onClick={() => setExpandedReasoning(p => ({ ...p, [turn.id]: !showReason }))}
                    >
                      {showReason ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
                      {t("실시간 추론 과정", "Reasoning summary")} ({turn.reasoning.length} chars)
                    </button>
                    {showReason && <pre className={s.reasoningPre}>{turn.reasoning}</pre>}
                  </div>
                )}

                <pre className={s.msgText}>{turn.content || (streaming ? "..." : "")}</pre>

                {patches.map((p, idx) => (
                  <div key={idx} className={s.patchCard}>
                    <div className={s.patchHead}>
                      <strong>{p.title}</strong>
                      <div className={s.patchBtns}>
                        {prePatchSnapshot && (
                          <button type="button" className={s.patchRevertBtn} onClick={() => onRevertPatch(prePatchSnapshot)}>
                            <RotateCcw size={12} /> {t("되돌리기", "Revert")}
                          </button>
                        )}
                        <button type="button" className={s.patchApplyBtn} onClick={() => onApplyPatch(p.patch, p.title)}>
                          <Play size={12} /> {t("적용 후 재시뮬레이션", "Apply & Re-run")}
                        </button>
                      </div>
                    </div>
                    {p.rationale && <p className={s.patchRationale}>{p.rationale}</p>}
                    <div className={s.patchDiffs}>
                      {Object.entries(p.patch).map(([k, nextVal]) => {
                        const prevVal = config[k as keyof RobotConfig];
                        return (
                          <div key={k} className={s.diffRow}>
                            <span>{fieldLabel(k)}</span>
                            <code>
                              {String(prevVal)} → <strong>{String(nextVal)}</strong>
                            </code>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            );
          })
        )}
      </div>

      <form
        className={s.composer}
        onSubmit={e => {
          e.preventDefault();
          void sendMessage();
        }}
      >
        <textarea
          rows={3}
          value={draft}
          onChange={e => setDraft(e.target.value)}
          onKeyDown={e => {
            if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
              e.preventDefault();
              void sendMessage();
            }
          }}
          placeholder={t(
            "질문이나 수정 요청 입력 (⌘/Ctrl+Enter 전송 · 파일 드래그 첨부 가능)",
            "Ask about a failure or request a controller patch (⌘/Ctrl+Enter to send · Drop files above)"
          )}
        />
        <div className={s.composerFoot}>
          <small>{t(`${selectedCtx.length}개 컨텍스트 · ${attachments.length}개 파일 첨부됨`, `${selectedCtx.length} contexts · ${attachments.length} files`)}</small>
          {streaming ? (
            <button type="button" className={s.stopBtn} onClick={() => abortRef.current?.abort()}>
              <Square size={13} /> {t("중단", "Stop")}
            </button>
          ) : (
            <button type="submit" className={s.sendBtn} disabled={!draft.trim()}>
              <Send size={13} /> {t("전송", "Send")}
            </button>
          )}
        </div>
      </form>
    </aside>
  );
}
