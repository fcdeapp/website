"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Camera,
  Check,
  ChevronDown,
  ChevronRight,
  Download,
  KeyRound,
  PanelRightClose,
  Paperclip,
  Play,
  RotateCcw,
  Send,
  SlidersHorizontal,
  Square,
  Terminal,
  Trash2,
  X,
  Zap,
} from "lucide-react";
import MarkdownMessage from "./MarkdownMessage";
import {
  EDITABLE_FIELDS,
  parseDeulsoCommands,
  parseDeulsoPatches,
  type CapturedSnapshot,
  type DecisionAuditEntry,
  type DeulsoMotorCommand,
  type DeulsoPatchProposal,
  type RobotConfig,
} from "./simEngine";
import s from "./research.module.css";

export interface ResearchModelSpec {
  id: string;
  label: string;
  family: "reasoning" | "standard";
  vision?: boolean;
  discovered?: boolean;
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
  onApplyCommand: (cmd: DeulsoMotorCommand, modelId: string) => void;
  onLogEntry: (entry: DecisionAuditEntry) => void;
  onRequest3DCapture: () => CapturedSnapshot | null;
  pendingAutoPrompt: { id: string; snapshot: CapturedSnapshot; autoSend: boolean } | null;
  onConsumedPendingPrompt: () => void;
  prePatchSnapshot: RobotConfig | null;
  onCollapse?: () => void;
}

const FALLBACK_MODELS: ResearchModelSpec[] = [
  { id: "gpt-6.3-astra", label: "GPT-6.3 Astra", family: "reasoning", vision: true, description: "Flagship deep reasoning & multi-step robotics control (~1.05M ctx)" },
  { id: "gpt-6.2-sol", label: "GPT-6.2 Sol", family: "reasoning", vision: true, description: "Primary balanced engineering & control workhorse (~1.05M ctx)" },
  { id: "gpt-6.1-terra", label: "GPT-6.1 Terra", family: "reasoning", vision: true, description: "Fast visual & multi-camera spatial reasoning (~1.05M ctx)" },
  { id: "gpt-6-luna", label: "GPT-6 Luna", family: "standard", vision: true, description: "Ultra-fast structured command & log formatting (~1.05M ctx)" },
  { id: "gpt-5.4", label: "GPT-5.4", family: "reasoning", vision: true, description: "Previous-gen flagship reasoning" },
  { id: "gpt-5.4-mini", label: "GPT-5.4 mini", family: "reasoning", vision: true, description: "Previous-gen fast reasoning" },
  { id: "o3", label: "o3", family: "reasoning", vision: true, description: "Legacy physics & math reasoning" },
  { id: "o4-mini", label: "o4-mini", family: "reasoning", vision: true, description: "Legacy compact reasoning" },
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
  onApplyCommand,
  onLogEntry,
  onRequest3DCapture,
  pendingAutoPrompt,
  onConsumedPendingPrompt,
  prePatchSnapshot,
  onCollapse,
}: Props) {
  const t = (ko: string, eng: string) => (en ? eng : ko);
  const [models, setModels] = useState<ResearchModelSpec[]>(FALLBACK_MODELS);
  const [selectedModel, setSelectedModel] = useState("gpt-6.2-sol");
  const [customModel, setCustomModel] = useState("");
  const [useCustomModel, setUseCustomModel] = useState(false);
  const [effort, setEffort] = useState<"low" | "medium" | "high">("high");
  const [apiState, setApiState] = useState<"checking" | "ready" | "unconfigured" | "offline">("checking");
  const [liveDiscCount, setLiveDiscCount] = useState(0);
  const [tokenRequired, setTokenRequired] = useState(false);
  const [bearerToken, setBearerToken] = useState("");
  const [showTokenBox, setShowTokenBox] = useState(false);

  const [selectedCtx, setSelectedCtx] = useState<string[]>(["3d-live", "motors", "v1210b"]);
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
        if (typeof data.liveDiscoveryCount === "number") setLiveDiscCount(data.liveDiscoveryCount);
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

  const activeModelId = useCustomModel && customModel.trim() ? customModel.trim() : selectedModel;

  const toggleCtx = (id: string) => {
    setSelectedCtx(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]));
  };

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList) return;
    for (const file of Array.from(fileList)) {
      if (attachments.length >= 16) break;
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
        const text = (await file.text()).slice(0, 240000);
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
    const content =
      format === "json"
        ? JSON.stringify(
            {
              exportedAt: new Date().toISOString(),
              model: activeModelId,
              reasoningEffort: effort,
              activeConfig: config,
              selectedContexts: selectedCtx,
              attachments: attachments.map(a => ({ name: a.name, kind: a.kind, bytes: a.bytes })),
              turns,
              contextSnapshot: contextText,
            },
            null,
            2
          )
        : [
            `# Deulso 3D Research Co-Pilot Log (${stamp})`,
            `- Model: ${activeModelId} (reasoning: ${effort})`,
            `- Robot Config: \`${JSON.stringify(config)}\``,
            "",
            contextText,
            "",
            "## AI Session Transcript",
            ...turns.flatMap(turn => [
              `### ${turn.role === "user" ? "Engineer" : `Assistant (${turn.model || activeModelId})`}`,
              turn.reasoning ? `<details><summary>Reasoning</summary>\n\n${turn.reasoning}\n\n</details>\n` : "",
              turn.content,
              "",
            ]),
          ].join("\n");

    const blob = new Blob([content], { type: format === "json" ? "application/json" : "text/markdown" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `deulso-3d-copilot-log-${stamp}.${format}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const sendMessage = async (
    promptOverride?: string,
    extraAttachments?: AttachedFileItem[],
    snapshotMeta?: CapturedSnapshot
  ) => {
    const prompt = (promptOverride ?? draft).trim();
    if (!prompt || streaming) return;
    setErrorBanner(null);

    const requestAttachments = [...attachments, ...(extraAttachments || [])].slice(-16);

    if (!baseUrl) {
      setErrorBanner(
        t(
          "현재 출처에서는 AI API가 비활성입니다 (kr.fcde.app 또는 로컬 standalone 서버 필요). 3D 캡쳐 및 감사 로그는 그대로 기록됩니다.",
          "AI API unavailable on this origin. 3D captures & audit logs are still recorded."
        )
      );
      return;
    }

    const userTurn: ChatTurn = { id: `u-${Date.now()}`, role: "user", content: prompt };
    const assistantId = `a-${Date.now() + 1}`;
    const assistantTurn: ChatTurn = {
      id: assistantId,
      role: "assistant",
      content: "",
      reasoning: "",
      model: activeModelId,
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

    onLogEntry({
      id: `req-${Date.now()}`,
      at: new Date().toISOString().slice(11, 19),
      kind: "AI_REQUEST",
      simTimeS: snapshotMeta?.t ?? 0,
      routeLabel: snapshotMeta?.routeLabel || "active-3d-route",
      model: activeModelId,
      title: t(`AI 판단 요청 (${activeModelId})`, `AI request (${activeModelId})`),
      summary: `${prompt} · ${requestAttachments.length} attachments`,
    });

    const ctrl = new AbortController();
    abortRef.current = ctrl;

    let finalReasoning = "";
    let finalText = "";

    try {
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (bearerToken.trim()) headers.Authorization = `Bearer ${bearerToken.trim()}`;

      const res = await fetch(baseUrl + "chat", {
        method: "POST",
        headers,
        signal: ctrl.signal,
        body: JSON.stringify({
          model: activeModelId,
          reasoningEffort: effort,
          contextSummary,
          messages: nextTurns.map(x => ({ role: x.role, content: x.content })),
          attachments: requestAttachments.map(a => ({ name: a.name, kind: a.kind, content: a.content })),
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
            finalReasoning += payload.delta || "";
            updateAssistant(item => ({ ...item, reasoning: (item.reasoning || "") + (payload.delta || "") }));
          } else if (eventName === "text") {
            finalText += payload.delta || "";
            updateAssistant(item => ({ ...item, content: item.content + (payload.delta || "") }));
          } else if (eventName === "usage") {
            updateAssistant(item => ({ ...item, elapsedMs: payload.elapsed_ms, usage: payload }));
          } else if (eventName === "error") {
            setErrorBanner(payload.error || "stream_error");
          }
        }
      }

      const parsedCmds = parseDeulsoCommands(finalText);
      const parsedPatches = parseDeulsoPatches(finalText);
      if (finalText || finalReasoning) {
        onLogEntry({
          id: `res-${Date.now()}`,
          at: new Date().toISOString().slice(11, 19),
          kind: "AI_COMMAND",
          simTimeS: snapshotMeta?.t ?? 0,
          routeLabel: snapshotMeta?.routeLabel || "active-3d-route",
          model: activeModelId,
          title: parsedCmds[0]
            ? t(`AI 판단 수신: ${parsedCmds[0].decision}`, `AI decision: ${parsedCmds[0].decision}`)
            : t("AI 분석 완료", "AI analysis complete"),
          summary: parsedCmds[0]?.summary || finalText.slice(0, 180),
          command: parsedCmds[0],
          patch: parsedPatches[0]?.patch,
          reasoning: finalReasoning || undefined,
          rawText: finalText,
        });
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

  const handleCapturePrompt = async (snapshot: CapturedSnapshot, autoSend: boolean) => {
    const stamp = snapshot.capturedAt.replace(/:/g, "");
    const camFiles: AttachedFileItem[] = snapshot.cameras.map(cam => ({
      id: `${cam.name}-${stamp}`,
      name: `${snapshot.from}_t${snapshot.t.toFixed(1)}s_${cam.name}`,
      kind: "image",
      content: cam.dataUrl,
      bytes: Math.round(cam.dataUrl.length * 0.75),
    }));
    const telemetryFile: AttachedFileItem = {
      id: `telemetry-${stamp}`,
      name: `${snapshot.from}_to_${snapshot.to}_t${snapshot.t.toFixed(1)}s_telemetry.json`,
      kind: "text",
      content: JSON.stringify(
        {
          route: snapshot.routeLabel,
          t: snapshot.t,
          mode: snapshot.mode,
          action: snapshot.action,
          triggerReason: snapshot.triggerReason,
          errorMm: snapshot.errorMm,
          angleDeg: snapshot.angleDeg,
          lidar: { frontMm: snapshot.frontMm, leftMm: snapshot.leftMm, rightMm: snapshot.rightMm, nearestMm: snapshot.nearestMm, nearestHeightMm: snapshot.nearestHeightMm, nearestActor: snapshot.nearestActor },
          actuators: snapshot.actuators,
        },
        null,
        2
      ),
      bytes: 1200,
    };

    for (const item of [...camFiles, telemetryFile]) {
      onAddAttachment(item);
    }

    onLogEntry({
      id: snapshot.id,
      at: snapshot.capturedAt,
      kind: "CAPTURE",
      simTimeS: snapshot.t,
      routeLabel: snapshot.routeLabel,
      title: t(`${snapshot.mode} (${snapshot.triggerReason || snapshot.action}) 스냅샷 캡쳐`, `${snapshot.mode} (${snapshot.triggerReason || snapshot.action}) snapshot`),
      summary: `${en ? snapshot.summaryEn : snapshot.summaryKo} · ${snapshot.cameras.length} cams · err=${snapshot.errorMm?.toFixed(1) ?? "—"} mm`,
      snapshot,
    });

    if (autoSend) {
      const prompt = t(
        `[실시간 3D 판단 요청 @ t=${snapshot.t.toFixed(2)}s · ${snapshot.routeLabel}] 현재 상태는 '${snapshot.mode}'(${snapshot.triggerReason || snapshot.action})이며 추종오차 ${snapshot.errorMm?.toFixed(1) ?? "—"} mm입니다. 첨부된 5개 카메라 뷰(전·좌·우·후·깊이)와 6단 LiDAR·4개 포드 모터 상태를 판독해 지금 어떤 모터를 어떻게 움직여야 할지(\`deulso-command\`)와 필요한 제어기 개선(\`deulso-patch\`)을 제시해 주세요.`,
        `[Live 3D Decision Request @ t=${snapshot.t.toFixed(2)}s · ${snapshot.routeLabel}] State is '${snapshot.mode}' (${snapshot.triggerReason || snapshot.action}), tracking error ${snapshot.errorMm?.toFixed(1) ?? "—"} mm. Inspect the attached 5 camera views + LiDAR + 4-pod actuator telemetry and prescribe exact motor/steer/jack actions (\`deulso-command\`) and controller improvements (\`deulso-patch\`).`
      );
      await sendMessage(prompt, [...camFiles, telemetryFile], snapshot);
    }
  };

  // Triggered when user clicks the Capture CTA inside FullMove3DLab
  useEffect(() => {
    if (!pendingAutoPrompt) return;
    const target = pendingAutoPrompt;
    onConsumedPendingPrompt();
    void handleCapturePrompt(target.snapshot, target.autoSend);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingAutoPrompt?.id]);

  const fieldLabel = (k: string) => {
    const f = EDITABLE_FIELDS.find(x => x.key === k);
    return f ? `${t(f.ko, f.en)} (${k})` : k;
  };

  const stageLabel = (stage?: string) => {
    if (stage === "analyzing_context") return t("카메라·센서·모터 컨텍스트 분석 중...", "Analyzing camera, sensor & motor context...");
    if (stage === "thinking") return t("추론 중 (Thinking)...", "Thinking (Reasoning)...");
    if (stage === "writing") return t("모터 명령·개선안 작성 중...", "Writing motor commands & patch...");
    if (stage === "done") return t("완료", "Done");
    return stage || "";
  };

  return (
    <aside className={s.copilot} aria-label="Deulso AI Co-Pilot">
      <div className={s.copilotHead}>
        <div className={s.copilotTitle}>
          <span
            className={apiState === "ready" ? s.statusDotOnline : s.statusDotOffline}
            aria-hidden="true"
          />
          <strong>DEULSO COPILOT</strong>
          <span className={apiState === "ready" ? s.dotOnline : s.dotOffline}>
            {apiState === "ready"
              ? `DEULSO_KEY${liveDiscCount ? ` +${liveDiscCount}` : ""}`
              : apiState === "unconfigured"
              ? t("키 미설정", "Key unset")
              : apiState === "checking"
              ? t("확인중", "Checking")
              : t("오프라인", "Offline")}
          </span>
        </div>
        <div className={s.copilotActions}>
          <button type="button" className={s.iconBtn} title={t("작업로그 Markdown 저장", "Download Markdown log")} onClick={() => downloadWorklog("md")}>
            <Download size={13} /> .md
          </button>
          <button type="button" className={s.iconBtn} title={t("작업로그 JSON 저장", "Download JSON log")} onClick={() => downloadWorklog("json")}>
            .json
          </button>
          <button type="button" className={s.iconBtn} title="Token" onClick={() => setShowTokenBox(v => !v)}>
            <KeyRound size={13} />
          </button>
          <button type="button" className={s.iconBtn} title={t("대화 초기화", "Reset chat")} onClick={() => { setTurns([]); setErrorBanner(null); }}>
            <Trash2 size={13} />
          </button>
          {onCollapse && (
            <button type="button" className={s.iconBtn} title={t("AI 패널 접기", "Collapse panel")} onClick={onCollapse}>
              <PanelRightClose size={13} />
            </button>
          )}
        </div>
      </div>

      <div className={s.modelBar}>
        <label className={s.selectWrap}>
          <span>{t("모델 (GPT-6 / 최신)", "Model (GPT-6 / Latest)")}</span>
          <select
            value={useCustomModel ? "__custom__" : selectedModel}
            onChange={e => {
              if (e.target.value === "__custom__") {
                setUseCustomModel(true);
              } else {
                setUseCustomModel(false);
                setSelectedModel(e.target.value);
              }
            }}
            disabled={streaming}
          >
            {models.map(m => (
              <option key={m.id} value={m.id}>
                {m.label}{m.discovered ? " (API)" : ""}
              </option>
            ))}
            <option value="__custom__">{t("직접 모델 ID 입력...", "Custom model ID...")}</option>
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

      {useCustomModel && (
        <div className={s.tokenBox}>
          <input
            type="text"
            value={customModel}
            onChange={e => setCustomModel(e.target.value)}
            placeholder={t("OpenAI 모델 ID (예: gpt-6.3-astra, gpt-6.2-sol)", "Enter OpenAI model ID (e.g. gpt-6.3-astra)")}
          />
        </div>
      )}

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
            "백엔드에 OPENAI_DEULSO_API_KEY가 연결되면 실시간 멀티모달 GPT-6 판단이 동작합니다. 좌측 3D 전 과정·5카메라 캡쳐·모터 모니터링·감사 로그는 키 없이도 즉시 사용 가능합니다.",
            "Live multimodal GPT-6 reasoning activates once OPENAI_DEULSO_API_KEY is live on the backend. 3D playback, 5-camera captures, motor monitor & audit log work locally."
          )}
        </div>
      )}

      <div className={s.captureActionBar}>
        <button
          type="button"
          className={s.captureNowBtn}
          disabled={streaming}
          onClick={() => {
            const snap = onRequest3DCapture();
            if (snap) void handleCapturePrompt(snap, true);
          }}
        >
          <Camera size={14} /> {t("현재 3D 5카메라·센서·모터 캡쳐 → AI 판단", "Capture 5 Cams + Motors -> Ask AI")}
        </button>
      </div>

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
              <span key={a.id} className={s.attachItem}>
                {/* Data URL captures require a plain <img> in static export */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {a.kind === "image" && <img src={a.content} alt="" width={20} height={12} style={{ borderRadius: 2, objectFit: "cover" }} />}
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
          <Terminal size={13} />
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
                "3D 이사 전 과정의 5개 탑재 카메라(전·좌·우·후·깊이), 6단 LiDAR, 4개 구동 포드 모터를 GPT-6 (Astra / Sol / Terra / Luna)에게 직접 전송해 실시간 제어 판단과 파라미터 패치를 받을 수 있습니다.",
                "Send live 5-camera captures, 6-layer LiDAR, tracking errors, and 4-pod motor telemetry directly to GPT-6 for closed-loop motor commands and controller patches."
              )}
            </p>
            <div className={s.quickList}>
              <button
                type="button"
                className={s.quickBtn}
                onClick={() => {
                  const snap = onRequest3DCapture();
                  if (snap) void handleCapturePrompt(snap, true);
                  else void sendMessage(t("현재 두 단지 경로와 모터·제어기 상태를 분석해줘", "Analyze active two-complex route and actuator state"));
                }}
              >
                <Camera size={13} />
                <span>{t("지금 3D 장면 5카메라 + 모터 캡쳐해 AI 조향·속도 판단 받기", "Capture 5 cams + motors now for steering & speed command")}</span>
              </button>
              <button
                type="button"
                className={s.quickBtn}
                onClick={() => void sendMessage(t("v1.2.10, v1.2.10-a, v1.2.10-b 결과를 비교하고 실차 자율주행 출시를 위해 우선 해결할 제어기 과제를 정리해줘", "Compare v1.2.10, v1.2.10-a, and v1.2.10-b and prioritize controller fixes for physical deployment"))}
              >
                <SlidersHorizontal size={13} />
                <span>{t("v1.2.10 · a · b 비교 및 실차 자율주행 출시 핵심 개선안 요청", "Compare v1.2.10 · a · b & prioritize physical release fixes")}</span>
              </button>
            </div>
          </div>
        ) : (
          turns.map(turn => {
            const cmds: DeulsoMotorCommand[] = turn.role === "assistant" ? parseDeulsoCommands(turn.content) : [];
            const patches: DeulsoPatchProposal[] = turn.role === "assistant" ? parseDeulsoPatches(turn.content) : [];
            const showReason = expandedReasoning[turn.id] ?? false;
            return (
              <div key={turn.id} className={turn.role === "user" ? s.msgUser : s.msgAssistant}>
                <div className={s.msgMeta}>
                  <strong>{turn.role === "user" ? t("연구자", "Engineer") : turn.model || activeModelId}</strong>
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
                    {showReason && (
                      <div className={s.reasoningBody}>
                        <MarkdownMessage content={turn.reasoning} en={en} compact />
                      </div>
                    )}
                  </div>
                )}

                {turn.role === "assistant" ? (
                  <MarkdownMessage
                    content={turn.content || (streaming ? "..." : "")}
                    en={en}
                    collapseStructuredBlocks
                  />
                ) : (
                  <div className={s.userMsgText}>{turn.content}</div>
                )}

                {cmds.map((cmd, idx) => (
                  <div key={`cmd-${idx}`} className={s.cmdCard}>
                    <div className={s.patchHead}>
                      <strong><Zap size={12} /> {t("모터 제어 판단", "Motor Command")}: {cmd.decision} ({Math.round(cmd.confidence * 100)}%)</strong>
                      <button type="button" className={s.patchApplyBtn} onClick={() => onApplyCommand(cmd, turn.model || activeModelId)}>
                        <Play size={12} /> {t("모터 명령 적용 & 로그 기록", "Apply & Log")}
                      </button>
                    </div>
                    {cmd.summary && <p className={s.patchRationale}>{cmd.summary}</p>}
                    {cmd.clampedFields.length > 0 && (
                      <small className={s.warnTxt}>{t("안전 리미트 클램프 적용", "Safety clamped")}: {cmd.clampedFields.join(", ")}</small>
                    )}
                    <div className={s.miniTableWrap}>
                      <table className={s.table}>
                        <thead>
                          <tr>
                            <th>Pod</th>
                            <th>Steer</th>
                            <th>L / R (rad/s)</th>
                            <th>Torque</th>
                            <th>Jack Trim</th>
                          </tr>
                        </thead>
                        <tbody>
                          {cmd.pods.map(pod => (
                            <tr key={pod.id}>
                              <td><code>{pod.id}</code></td>
                              <td>{pod.steerDeg}°</td>
                              <td>{pod.wheelLeftRadS} / {pod.wheelRightRadS}</td>
                              <td>≤{pod.torqueLimitNm} N·m</td>
                              <td>{pod.jackTrimMm} mm</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ))}

                {patches.map((p, idx) => (
                  <div key={`patch-${idx}`} className={s.patchCard}>
                    <div className={s.patchHead}>
                      <strong>{p.title}</strong>
                      <div className={s.patchBtns}>
                        {prePatchSnapshot && (
                          <button type="button" className={s.patchRevertBtn} onClick={() => onRevertPatch(prePatchSnapshot)}>
                            <RotateCcw size={12} /> {t("되돌리기", "Revert")}
                          </button>
                        )}
                        <button type="button" className={s.patchApplyBtn} onClick={() => onApplyPatch(p.patch, p.title)}>
                          <Play size={12} /> {t("파라미터 적용", "Apply Patch")}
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
                            <code>{String(prevVal)} → <strong>{String(nextVal)}</strong></code>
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
            "질문이나 모터 제어·파라미터 수정 요청 입력 (⌘/Ctrl+Enter 전송)",
            "Ask about camera frames, tracking error, or request motor commands / controller patches (⌘/Ctrl+Enter)"
          )}
        />
        <div className={s.composerFoot}>
          <small>{t(`${selectedCtx.length}개 컨텍스트 · ${attachments.length}개 파일/이미지`, `${selectedCtx.length} contexts · ${attachments.length} files/imgs`)}</small>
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
