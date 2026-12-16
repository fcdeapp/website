"use client";

import {useEffect, useRef, useState} from "react";
import Image from "next/image";
import {AnimatePresence, motion, useReducedMotion} from "framer-motion";
import {ArrowLeft, ArrowRight, Maximize2, X} from "lucide-react";
import AssemblyViewport from "./AssemblyViewport";
import {assemblyChapters, assemblySteps, type Translation} from "./assemblySteps";
import styles from "./assemblyGuide.module.css";

const illustration = (id: string) => `/modular-robot/assembly-guide/${id}.webp`;
const stepNumber = (index: number) => String(index + 1).padStart(2, "0");
const backgrounds = [
  {id: "white", name: ["흰색 배경", "White background"]},
  {id: "gray", name: ["연한 회색 배경", "Light gray background"]},
  {id: "dark", name: ["어두운 배경", "Dark background"]},
] as const;

type Background = typeof backgrounds[number]["id"];

export default function AssemblyGuide({en}: {en: boolean}) {
  const [index, setIndex] = useState(0);
  const [showResult, setShowResult] = useState(false);
  const [visible, setVisible] = useState({index: 0, id: assemblySteps[0].id});
  const [use3D, setUse3D] = useState(false);
  const [opened3D, setOpened3D] = useState(false);
  const [background, setBackground] = useState<Background>("white");
  const [expanded, setExpanded] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const stepButtons = useRef<(HTMLButtonElement | null)[]>([]);
  const reduceMotion = useReducedMotion();
  const step = assemblySteps[index];
  const visibleStep = assemblySteps[visible.index];
  const imageId = (showResult && step.result) || step.id;
  const loadingImage = visible.id !== imageId;
  const count = assemblySteps.length;
  const chapterIndex = assemblyChapters.findLastIndex(chapter => index >= chapter.start);
  const firstStep = assemblyChapters[chapterIndex].start;
  const afterLastStep = assemblyChapters[chapterIndex + 1]?.start ?? count;
  const text = (value: Translation) => value[en ? 1 : 0];
  const t = (ko: string, eng: string) => en ? eng : ko;
  const artworkAlt = visible.id === visibleStep.result
    ? t(`${text(visibleStep.title)} · 조립 후 모습`, `${text(visibleStep.title)}. Assembled layout.`)
    : t(`${text(visibleStep.title)} · 결합 위치를 보여 주는 CAD 분해도`, `${text(visibleStep.title)}. Exploded CAD diagram showing the fitting points.`);

  function goTo(next: number) {
    if (next === index) return;
    setShowResult(false);
    setIndex(next);
  }

  function showModel() {
    setOpened3D(true);
    setUse3D(true);
  }

  useEffect(() => {
    const pending = new window.Image();
    const show = () => setVisible({index, id: imageId});
    pending.onload = show;
    pending.onerror = show;
    pending.src = illustration(imageId);
    if (pending.complete) show();

    for (const neighbor of [
      assemblySteps[index - 1]?.id,
      assemblySteps[index + 1]?.id,
      imageId === step.id ? step.result : step.id,
    ]) {
      if (neighbor) {
        const preview = new window.Image();
        preview.src = illustration(neighbor);
      }
    }
    return () => {
      pending.onload = null;
      pending.onerror = null;
    };
  }, [index, imageId, step.id, step.result]);

  return (
    <div className={styles.guide} data-background={background}>
      <nav className={styles.navigation} aria-label={t("조립 단계", "Assembly steps")}>
        <div className={styles.chapters}>
          {assemblyChapters.map((chapter, i) => {
            const end = assemblyChapters[i + 1]?.start ?? count;
            return (
              <button key={chapter.start} type="button" aria-pressed={chapterIndex === i} onClick={() => goTo(chapter.start)}>
                <span>{text(chapter.title)}</span>
                <small>{stepNumber(chapter.start)}–{stepNumber(end - 1)}</small>
              </button>
            );
          })}
        </div>
        <div className={styles.stepBar}>
          <button className={styles.arrow} type="button" onClick={() => goTo(index - 1)} disabled={index === 0} aria-label={t("이전 단계", "Previous step")}>
            <ArrowLeft size={17} aria-hidden="true" />
          </button>
          <ol className={styles.stepNumbers} start={firstStep + 1}>
            {assemblySteps.slice(firstStep, afterLastStep).map((item, offset) => {
              const number = firstStep + offset;
              return (
                <li key={item.id}>
                  <button
                    ref={node => { stepButtons.current[number] = node; }}
                    type="button"
                    aria-current={index === number ? "step" : undefined}
                    aria-label={`${stepNumber(number)} · ${text(item.title)}`}
                    title={text(item.title)}
                    data-assembly-step={stepNumber(number)}
                    tabIndex={index === number ? 0 : -1}
                    onClick={() => goTo(number)}
                    onKeyDown={event => {
                      const keys: Record<string, number> = {
                        ArrowLeft: Math.max(firstStep, number - 1),
                        ArrowRight: Math.min(afterLastStep - 1, number + 1),
                        Home: firstStep,
                        End: afterLastStep - 1,
                      };
                      const target = keys[event.key];
                      if (target === undefined) return;
                      event.preventDefault();
                      goTo(target);
                      stepButtons.current[target]?.focus();
                    }}
                  >
                    {stepNumber(number)}
                  </button>
                </li>
              );
            })}
          </ol>
          <button className={styles.arrow} type="button" onClick={() => goTo(index + 1)} disabled={index === count - 1} aria-label={t("다음 단계", "Next step")}>
            <ArrowRight size={17} aria-hidden="true" />
          </button>
        </div>
      </nav>
      <p className={styles.visuallyHidden} role="status">{t(`${index + 1}단계 / 전체 ${count}단계`, `Step ${index + 1} of ${count}`)}. {text(step.title)}</p>

      <div className={styles.spread}>
        <figure className={styles.figure}>
          <div className={styles.viewControls}>
            <div className={styles.mode} role="group" aria-label={t("보기 방식", "View mode")}>
              <button type="button" data-assembly-mode="2d" aria-pressed={!use3D} onClick={() => setUse3D(false)}>{t("그림", "Diagram")}</button>
              <button type="button" data-assembly-mode="3d" aria-pressed={use3D} onClick={showModel}>3D</button>
            </div>
            <div className={styles.viewTools}>
              <div className={styles.backgrounds} role="group" aria-label={t("배경", "Background")}>
                <span aria-hidden="true">{t("배경", "Background")}</span>
                {backgrounds.map(({id, name}) => (
                  <button
                    key={id}
                    type="button"
                    data-assembly-background={id}
                    aria-pressed={background === id}
                    aria-label={text(name)}
                    title={text(name)}
                    onClick={() => setBackground(id)}
                  ><i aria-hidden="true" /></button>
                ))}
              </div>
              <button
                type="button"
                className={styles.expand}
                data-assembly-expand
                title={t("크게 보기", "Enlarge view")}
                aria-label={use3D ? t("3D 크게 보기", "Enlarge 3D view") : t("그림 확대", "Enlarge diagram")}
                disabled={!use3D && loadingImage}
                onClick={() => {
                  dialog.current?.showModal();
                  setExpanded(true);
                }}
              ><Maximize2 size={16} aria-hidden="true" /></button>
            </div>
          </div>

          <div className={styles.picture}>
            <div className={styles.viewLayer} data-assembly-view="2d" data-visible={!use3D} aria-hidden={use3D} aria-busy={!use3D && loadingImage}>
              <AnimatePresence initial={false}>
                <motion.div
                  key={visible.id}
                  className={styles.pictureLayer}
                  initial={{opacity: 0}}
                  animate={{opacity: 1}}
                  exit={{opacity: 0}}
                  transition={{duration: reduceMotion ? 0 : 0.24, ease: "easeInOut"}}
                >
                  <Image unoptimized src={illustration(visible.id)} width={1200} height={780} loading="eager" alt={artworkAlt} />
                </motion.div>
              </AnimatePresence>
            </div>
            {opened3D && (
              <div className={styles.viewLayer} data-assembly-view="3d" data-visible={use3D} aria-hidden={!use3D} inert={!use3D}>
                <AssemblyViewport id={imageId} en={en} background={background} active={use3D && !expanded} />
              </div>
            )}
          </div>

          {step.result && (
            <figcaption className={styles.result}>
              <button type="button" aria-pressed={showResult} onClick={() => setShowResult(value => !value)}>
                {t("완성 모습", "Assembled view")}
              </button>
            </figcaption>
          )}
        </figure>

        <div key={step.id} className={styles.instructions}>
          <h3>{text(step.title)}</h3>
          <p className={styles.parts}>
            {step.reference && <span className={styles.partCode}>{step.reference}</span>}
            {text(step.parts)}
          </p>
          <ol className={styles.actions}>
            {step.actions.map(action => <li key={action[0]}>{text(action)}</li>)}
          </ol>
          <p className={styles.check}><strong>{t("확인", "Check")}</strong> {text(step.check)}</p>
          {step.hold && <p className={styles.hold}>{text(step.hold)}</p>}
        </div>
      </div>

      <dialog
        ref={dialog}
        className={styles.zoom}
        aria-labelledby="assembly-diagram-title"
        onClose={() => setExpanded(false)}
        onClick={event => {
          if (event.target === event.currentTarget) event.currentTarget.close();
        }}
      >
        <div className={styles.zoomHeader}>
          <h3 id="assembly-diagram-title">{stepNumber(index)} · {text(step.title)}</h3>
          <button type="button" onClick={() => dialog.current?.close()} aria-label={t("닫기", "Close")}><X size={21} aria-hidden="true" /></button>
        </div>
        <div className={styles.zoomPicture}>
          {use3D ? expanded && <AssemblyViewport id={imageId} en={en} background={background} /> : (
            <Image unoptimized src={illustration(visible.id)} width={1200} height={780} alt={artworkAlt} />
          )}
        </div>
      </dialog>
    </div>
  );
}
