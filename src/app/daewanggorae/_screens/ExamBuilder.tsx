"use client";
import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowDown, ArrowUp, Check, Plus, Shuffle, X, SlidersHorizontal, ListPlus, ListOrdered, FileText } from "lucide-react";
import audit from "../_lib/exam/eligibility.generated.json";
import { loadPracticeCatalog } from "../_lib/exam/presets";
import { useLoad } from "../_lib/hooks";
import { profileLabel } from "../_lib/questions/model";
import {
  defaultSettings,
  resolvePaperSettings,
  type PaperKind,
  type PaperSettings,
} from "../_lib/exam/paper";
import { medicalSections, matchesMedicalSection } from "../_lib/exam/medicalSections";
import PaperPreview from "./ExamPaperPreview";
import { medicalPurposes, matchesPurpose, inferPurpose, isMedicalPurpose, purposeInfo, type MedicalPurpose } from "../_lib/exam/purpose";
import { paperSelection, matchesScience, randomScoredSelection } from "../_lib/exam/selection";
import { Heading, Select, State } from "../_components/UI";
import { IslandGroups } from "../_components/Island";
import CourseSwitch, { courseOf } from "../_components/CourseSwitch";
import type { Track } from "../_lib/types";
import s from "../daewanggorae.module.css";
import x from "./ExamBuilder.module.css";

const KEY = "com.fcde.daewanggorae.web.v1:exam-paper";
const LIMIT = 80;
const PAGE = 30;

type Draft = { ids: string[]; settings: PaperSettings; track?: Track; purpose?: MedicalPurpose };
function readDraft(): Draft | undefined {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || "null");
    if (raw && Array.isArray(raw.ids)) return { ids: raw.ids.filter((v: unknown) => typeof v === "string"), settings: { ...defaultSettings, ...raw.settings, ...(raw.layoutVersion === 2 ? {} : { spacious: false }) }, track: raw.track === "medicine" ? "medicine" : "mdeet", purpose: isMedicalPurpose(raw.purpose) ? raw.purpose : undefined };
  } catch {}
}
function writeDraft(draft: Draft) {
  try { localStorage.setItem(KEY, JSON.stringify({ ...draft, layoutVersion: 2 })); } catch {}
}


export default function ExamBuilder() {
  const params = useSearchParams();
  const r = useLoad(loadPracticeCatalog, "paper-catalog");
  const [ids, setIds] = useState<string[]>([]);
  const [settings, setSettings] = useState<PaperSettings>(defaultSettings);
  const [randomNotice, setRandomNotice] = useState("");
  const [kind, setKind] = useState<PaperKind>("questions");
  const [restored, setRestored] = useState(false);
  const [track, setTrack] = useState<Track>(params.get("track") === "medicine" ? "medicine" : "mdeet");
  const [purpose, setPurpose] = useState<MedicalPurpose>(isMedicalPurpose(params.get("purpose")) ? params.get("purpose") as MedicalPurpose : "kmle");
  const [schoolProfile, setSchoolProfile] = useState("");
  const [domain, setDomain] = useState(""),
    [subject, setSubject] = useState(""),
    [lesson, setLesson] = useState(""),
    [query, setQuery] = useState(""),
    [shown, setShown] = useState(PAGE),
    [randomCount, setRandomCount] = useState("30");

  // The selection survives a reload; a link with ?ids= starts a new paper from those questions.
  useEffect(() => {
    if (!r.data) return;
    const fromLink = (params.get("ids") || "").split(",").filter(Boolean);
    const draft = readDraft();
    if (fromLink.length) {
      setIds([...new Set(fromLink)].slice(0, LIMIT));
      setPurpose(isMedicalPurpose(params.get("purpose")) ? params.get("purpose") as MedicalPurpose : inferPurpose(fromLink, r.data.questions));
      const first = r.data.questions.find(q => q.id === fromLink[0]);
      if (!params.get("track") && first) setTrack(courseOf(first));
    }
    else if (draft) { setPurpose(draft.purpose || inferPurpose(draft.ids, r.data.questions)); setIds(draft.ids.slice(0, LIMIT * 3)); if (!params.get("track")) setTrack(draft.track || "mdeet"); }
    if (draft) setSettings(draft.settings);
    const requestedSection=params.get("medicalSection");
    if(medicalSections.some(section=>section.id===requestedSection))setSettings(v=>({...v,medicalSection:requestedSection as NonNullable<PaperSettings["medicalSection"]>}));
    const requestedScience=params.get("science");
    if(requestedScience==='1'||requestedScience==='2') setSettings(v=>({...v,science:requestedScience}));
    else if(fromLink.length) {const profiles=new Set(r.data.questions.filter(q=>fromLink.includes(q.id)).map(q=>q.profile));if(profiles.size===1 && profiles.has('mdeet-2'))setSettings(v=>({...v,science:'2'}));}
    setRestored(true);
  }, [params, r.data]);
  useEffect(() => { if (restored) writeDraft({ ids, settings, track, purpose }); }, [ids, settings, restored, track, purpose]);

  if (!r.data) return <State error={r.error} retry={r.retry} />;
  const c = r.data;
  const byId = new Map(c.questions.map((q) => [q.id, q]));
  const chosen = paperSelection(ids, track, c.questions, purpose, settings.science || "1", settings.medicalSection).slice(0, LIMIT);
  const chosenSet = new Set(chosen);
  const lessonTitle = new Map(c.lessons.map((l) => [l.id, l.title]));
  const subjectTitle = new Map(c.subjects.map((l) => [l.id, l.title]));
  const words = query.trim().toLowerCase();
  const filtered = c.questions.filter(
    (q) =>
      courseOf(q) === track &&
      (track !== "mdeet" || matchesScience(q, settings.science || "1")) &&
      (track !== "medicine" || matchesPurpose(q, purpose)) &&
      (track !== "medicine" || purpose !== "kmle" || matchesMedicalSection(q, settings.medicalSection)) &&
      (track !== "medicine" || purpose !== "school" || !schoolProfile || q.profile === schoolProfile) &&
      (!domain || q.domainId === domain) &&
      (!subject || q.subjectId === subject) &&
      (!lesson || q.lessonId === lesson) &&
      (!words || (q.title + " " + (lessonTitle.get(q.lessonId) || "")).toLowerCase().includes(words)),
  );
  const toggle = (id: string) =>
    setIds((list) => (list.includes(id) ? list.filter((v) => v !== id) : paperSelection(list, track, c.questions, purpose, settings.science || "1", settings.medicalSection).length >= LIMIT ? list : [...list, id]));
  const move = (index: number, by: number) =>
    setIds((list) => {
      const next = paperSelection(list, track, c.questions, purpose, settings.science || "1", settings.medicalSection);
      const to = index + by;
      if (to < 0 || to >= next.length) return next;
      [next[index], next[to]] = [next[to], next[index]];
      return [...list.filter(id => !next.includes(id)), ...next];
    });
  const addRandom = () => {
    const pool = filtered.filter(q => !chosenSet.has(q.id));
    const count = Math.min(pool.length, LIMIT - chosen.length, Number(randomCount));
    let added: string[];
    if(track === "mdeet") {
      const points: Record<string,number> = audit.points;
      const currentTotal = chosen.reduce((sum,id)=>sum+points[id],0);
      added = randomScoredSelection(pool.map(q=>({id:q.id,points:points[q.id]})), count, 4*(chosen.length+count)-currentTotal, Math.random, chosen);
    } else {
      added=randomScoredSelection(pool.map(q=>({id:q.id,points:1})),count,count,Math.random,chosen);
    }
    setRandomNotice(added.length<count ? `유사 문항을 제외하고 ${added.length}문항을 담았습니다. 더 담으려면 범위를 넓혀 주세요.` : "");
    setIds(list=>[...new Set([...list,...added])]);
  };
  const paper = resolvePaperSettings({ ...settings, course: track, medicalPurpose: purpose, subject: settings.subject.trim() || (track === "medicine" ? purposeInfo(purpose).subject : "의학") });
  const set = <K extends keyof PaperSettings>(key: K, value: PaperSettings[K]) => setSettings((v) => ({ ...v, [key]: value }));

  return (
    <>
      <Heading title="시험지 만들기" />
      <div className={x.layout}>
        <div className={x.controls}>
          <IslandGroups label="시험지 만들기 도구" groups={[
            { key: "scope", label: "범위", icon: SlidersHorizontal, content: (<>          <section className={x.card} aria-labelledby="exam-scope">
            <h2 id="exam-scope">학습 범위</h2>
            <CourseSwitch className={x.courseSwitch} value={track} onChange={(v) => { setTrack(v); setKind("questions"); setDomain(""); setSubject(""); setLesson(""); setShown(PAGE); }} />
            {track === "mdeet" && <Select label="시험 과목" value={settings.science || "1"} onChange={v => set("science", v === "2" ? "2" : "1")}
              options={[{ id: "1", title: "자연과학Ⅰ" }, { id: "2", title: "자연과학Ⅱ" }]} />}
            {track === "medicine" && <>
              <div className={x.purposeSwitch} role="group" aria-label="시험 목적">
                {medicalPurposes.map(p => <button key={p.id} type="button" aria-pressed={purpose === p.id} onClick={() => { setPurpose(p.id); setKind("questions"); setDomain(""); setSubject(""); setLesson(""); setSchoolProfile(""); setShown(PAGE); }}>{p.title}</button>)}
              </div>
              <p className={x.quiet}>{purposeInfo(purpose).description}</p>
              {purpose === "school" && <Select label="내신 범위" value={schoolProfile} onChange={v => { setSchoolProfile(v); setShown(PAGE); }} options={[{id:"",title:"기초·임상의학"},{id:"basic-school",title:"기초의학 내신"},{id:"clinical-school",title:"임상의학 내신"}]} />}
              {purpose === "kmle" && <>
                <div className={`${x.purposeSwitch} ${x.sectionSwitch}`} role="group" aria-label="국시 과목">
                  {medicalSections.map(section=><button key={section.id} type="button" aria-pressed={(settings.medicalSection || "all")===section.id} onClick={()=>{set("medicalSection",section.id);setDomain("");setSubject("");setLesson("");setShown(PAGE);}}>{section.title}</button>)}
                </div>
                <p className={x.quiet}>교과서 과목·분야를 기준으로 나눈 학습 범위입니다.</p>
              </>}
              {purpose === "kmle" && <details className={x.blueprint}>
                <summary>실제 국가시험의 구성</summary>
                <dl><div><dt>의학총론</dt><dd>60문항</dd></div><div><dt>의학각론</dt><dd>240문항</dd></div><div><dt>보건의약관계법규</dt><dd>20문항</dd></div></dl>
                <p>이곳에서는 선택한 자체 제작 문항으로 연습지를 만듭니다. 공식 시험의 과목별 비율과 전 범위를 재현한 모의고사는 아닙니다.</p>
                <a href="https://www.kuksiwon.or.kr/subcnt/c_2/7/view.do?itm_seq=01&seq=7" target="_blank" rel="noreferrer">국시원 시험 안내</a>
              </details>}
            </>}
            <div className={x.filters}>
              <Select label="분야" value={domain} onChange={(v) => { setDomain(v); setSubject(""); setLesson(""); setShown(PAGE); }}
                options={[{ id: "", title: "전체 분야" }, ...c.domains.filter((d) => courseOf(d) === track).map((d) => ({ id: d.id, title: d.title.ko }))]} />
              <Select label="과목" value={subject} onChange={(v) => { setSubject(v); setLesson(""); setShown(PAGE); }}
                options={[{ id: "", title: "전체 과목" }, ...c.subjects.filter((v) => courseOf(v) === track && (!domain || v.domainId === domain))]} />
              <Select label="단원" value={lesson} onChange={(v) => { setLesson(v); setShown(PAGE); }}
                options={[{ id: "", title: "전체 단원" }, ...c.lessons.filter((v) => courseOf(v) === track && (!domain || v.domainId === domain) && (!subject || v.subjectId === subject))]} />
              <label className={s.field}>
                <span>검색</span>
                <input type="search" value={query} onChange={(e) => { setQuery(e.target.value); setShown(PAGE); }} placeholder="문항 내용이나 단원" />
              </label>
            </div>
          </section></>) },
            { key: "pick", label: "문항 담기", icon: ListPlus, content: (<>          <section className={x.card} aria-labelledby="exam-pick">
            <h2 id="exam-pick">문항 담기</h2>
            <div className={x.bulk}>
              <span className={x.count}>{filtered.length}문항</span>
              <label className={x.inlineSelect}>
                <select value={randomCount} onChange={(e) => setRandomCount(e.target.value)} aria-label="무작위로 담을 문항 수">
                  {["5", "10", "15", "20", "30"].map((n) => <option key={n} value={n}>{n}문항</option>)}
                </select>
              </label>
              <button type="button" onClick={addRandom} disabled={!filtered.some((q) => !chosenSet.has(q.id)) || chosen.length >= LIMIT}>
                <Shuffle size={16} aria-hidden /> 무작위로 담기
              </button>
            </div>
            {randomNotice && <p role="status">{randomNotice}</p>}
            <ul className={x.list}>
              {filtered.slice(0, shown).map((q) => {
                const on = chosenSet.has(q.id);
                return (
                  <li key={q.id}>
                    <button type="button" className={x.pick} aria-pressed={on} onClick={() => toggle(q.id)}
                      disabled={!on && chosen.length >= LIMIT}>
                      <span className={x.tick} aria-hidden>{on ? <Check size={14} strokeWidth={2.4} /> : <Plus size={14} />}</span>
                      <span className={x.pickText}>
                        <span className={x.pickTitle}>{q.title}</span>
                        <small>{[profileLabel(q.profile || ""), subjectTitle.get(q.subjectId || ""), lessonTitle.get(q.lessonId)].filter(Boolean).join(" · ")}</small>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
            {filtered.length > shown && (
              <button type="button" className={x.more} onClick={() => setShown((n) => n + PAGE)}>
                더 보기 <small>{filtered.length - shown}</small>
              </button>
            )}
            {!filtered.length && <p className={x.quiet}>조건에 맞는 문항이 없습니다.</p>}
          </section>
</>) },
            { key: "chosen", label: "고른 문항", icon: ListOrdered, badge: chosen.length, content: (<>
          <section className={x.card} aria-labelledby="exam-chosen">
            <div className={x.cardHead}>
              <h2 id="exam-chosen">고른 문항 <small>{chosen.length}</small></h2>
              {!!chosen.length && <button type="button" className={x.textButton} onClick={() => setIds(list => list.filter(id => !chosenSet.has(id)))}>모두 빼기</button>}
            </div>
            {chosen.length ? (
              <ol className={x.chosen}>
                {chosen.map((id, i) => (
                  <li key={id}>
                    <b>{i + 1}.</b>
                    <span className={x.pickTitle}>{byId.get(id)!.title}</span>
                    <span className={x.rowTools}>
                      <button type="button" aria-label={`${i + 1}번을 위로`} disabled={!i} onClick={() => move(i, -1)}><ArrowUp size={15} /></button>
                      <button type="button" aria-label={`${i + 1}번을 아래로`} disabled={i === chosen.length - 1} onClick={() => move(i, 1)}><ArrowDown size={15} /></button>
                      <button type="button" aria-label={`${i + 1}번 빼기`} onClick={() => toggle(id)}><X size={15} /></button>
                    </span>
                  </li>
                ))}
              </ol>
            ) : (
              <p className={x.quiet}>문항을 누르면 이곳에 순서대로 담깁니다.</p>
            )}
            {chosen.length >= LIMIT && <p className={x.quiet}>한 시험지에는 {LIMIT}문항까지 담을 수 있습니다.</p>}
          </section>
</>) },
            { key: "settings", label: "용지 설정", icon: FileText, content: (<>
          <section className={x.card} aria-labelledby="exam-settings">
            <h2 id="exam-settings">시험지 구성</h2>
            <div className={x.settings}>
              {track === "mdeet" ? <>
                <div className={x.examIdentity}><strong>{paper.title}</strong><span>제{paper.period}교시 · {paper.science === "2" ? "10:45~12:00" : "09:00~10:15"} · 75분</span></div>
              </> : <>
                <label className={s.field}><span>시험 이름</span><input value={settings.title === defaultSettings.title ? "" : settings.title} placeholder={`대왕고래 ${purposeInfo(purpose).title} 학습지`} maxLength={40} onChange={e => set("title", e.target.value)} /></label>
                <label className={s.field}><span>과목</span><input value={settings.subject} maxLength={20} placeholder={purposeInfo(purpose).subject} onChange={e => set("subject", e.target.value)} /></label>
                <label className={s.field}><span>교시</span><input value={settings.period} maxLength={3} inputMode="numeric" onChange={e => set("period", e.target.value)} /></label>
                <label className={s.field}><span>시험 시간(분)</span><input value={settings.minutes} maxLength={3} inputMode="numeric" placeholder="표시 안 함" onChange={e => set("minutes", e.target.value.replace(/\D/g, ""))} /></label>
              </>}
              <Select label="배치" value={settings.spacious ? "spacious" : "compact"} onChange={(v) => set("spacious", v === "spacious")}
                options={[{ id: "compact", title: "이어서 배치" }, { id: "spacious", title: "한 단에 한 문항" }]} />
              <Select label="용지" value={settings.size} onChange={(v) => set("size", v === "A3" ? "A3" : "A4")}
                options={[{ id: "A4", title: "A4" }, { id: "A3", title: "A3 (시험지 원래 크기)" }]} />
            </div>
            <label className={x.check}>
              <input type="checkbox" checked={settings.cover} onChange={(e) => set("cover", e.target.checked)} />
              <span>표지 넣기</span>
            </label>
          </section></>) },
          ]} />
        </div>

        <div className={x.paperArea}>
          <div className={x.documentTabs} role="group" aria-label="문서 종류">
            {([["questions", "문제지"], ["answers", "정답지"], ["solutions", "정답 및 해설"]] as const).map(([value, label]) => <button key={value} type="button" aria-pressed={kind === value} onClick={() => setKind(value)}>{label}</button>)}
          </div>
          <PaperPreview key={`${track}:${purpose}:${settings.medicalSection || "all"}:${settings.science || "1"}:${kind}`} ids={chosen} settings={paper} kind={kind} onSettings={setSettings} />
        </div>
      </div>
    </>
  );
}
