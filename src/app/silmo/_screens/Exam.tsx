"use client";
import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { PenLine } from "lucide-react";
import { useCatalog } from "../_components/Shell";
import { ExamPreview } from "../_components/ExamPreview";
import { Button, PageHeading, Segmented, formNumber, url, styles as s } from "../_components/UI";
import type { PaperKind, PaperSize } from "../_lib/paper";

export default function Exam() {
  const [nativeReader, setNativeReader] = useState(false);
  useEffect(() => setNativeReader(!!(window as unknown as { ReactNativeWebView?: unknown }).ReactNativeWebView), []);
  const catalog = useCatalog();
  const router = useRouter();
  const params = useSearchParams();
  const embed = params.get("embed") === "app" || nativeReader;
  const formId = catalog.forms.some((f) => f.id === params.get("form")) ? params.get("form")! : catalog.forms[0].id;
  const form = catalog.forms.find((f) => f.id === formId)!;
  const kind: PaperKind = params.get("kind") === "solutions" ? "solutions" : "questions";
  const size: PaperSize = params.get("size") === "A3" ? "A3" : "A4";
  const go = (next: { form?: string; kind?: string; size?: string; embed?: string }) =>
    router.replace(url("exam", { form: formId, kind, size, ...(embed ? { embed: "app" } : {}), ...next }), { scroll: false });
  const subjects = Array.from(new Set(catalog.forms.map((f) => f.subject)));
  const ofSubject = catalog.forms.filter((f) => f.subject === form.subject);
  const settings = { kind, size, subject: form.subject, formTitle: form.title, formNumber: formNumber(formId) };
  const controls = (
    <div className={s.settingsGrid} style={{ marginBottom: embed ? 16 : 28 }}>
      <Segmented label="과목" value={form.subject} items={subjects.map((x) => ({ value: x, label: x }))}
        onChange={(v) => go({ form: catalog.forms.find((f) => f.subject === v && formNumber(f.id) === formNumber(formId))?.id || catalog.forms.find((f) => f.subject === v)!.id })} />
      <Segmented label="회차" value={formId} items={ofSubject.map((f) => ({ value: f.id, label: `${formNumber(f.id)}회` }))} onChange={(v) => go({ form: v })} />
      <Segmented label="종류" value={kind} items={[{ value: "questions", label: "문제지" }, { value: "solutions", label: "해설지" }]} onChange={(v) => go({ kind: v })} />
      <Segmented label="용지" value={size} items={[{ value: "A4", label: "A4" }, { value: "A3", label: "A3" }]} onChange={(v) => go({ size: v })} />
    </div>
  );
  if (embed) return <ExamPreview formId={formId} settings={settings} embedded tools={controls} />;
  return (
    <div>
      <PageHeading title="모의고사" lead="통합사회와 통합과학 각 3회분입니다. 수능 문제지 형식으로 보고 PDF로 저장할 수 있습니다.">
        <Button href={url("quiz", { ids: form.questions.join(","), exam: 1 })}><PenLine size={16} aria-hidden="true" /> {form.title} 웹에서 풀기</Button>
      </PageHeading>
      {controls}
      <ExamPreview formId={formId} settings={settings} />
    </div>
  );
}
