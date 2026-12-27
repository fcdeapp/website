"use client";

import Image from "next/image";
import { ArrowLeft, ArrowRight, Check, Maximize2, Search, X } from "lucide-react";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import {
  allItems, preview, products, searchItems, sku, stateName, statesFor, stripItems, withState, type Choice,
} from "../_data/furniture";
import { categories } from "../_data/furnitureLabels";
import type { Load } from "./Move1230";
import s from "./loadCatalog.module.css";
import v from "./shipment.module.css";

type Props = { en:boolean; selected:Choice; change:(item:Choice)=>void };
const title = (item:Pick<Choice,"ko"|"en">,en:boolean) => en ? item.en : item.ko;
const description = (item:Choice,en:boolean) => item.model
  ? [en ? item.en : item.model.name, sku(item.model,en), item.code].join(" · ")
  : title(item,en);
const mm = (value:number) => Math.round(value * 10) / 10;
const mass = (value:number) => Math.round(value * 100) / 100;

function Library({ en, selected, change, close }:Props & {close:()=>void}) {
  const t = (ko:string,english:string) => en ? english : ko;
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState("");
  const [replays, setReplays] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const results = useRef<HTMLDivElement>(null);
  const matches = searchItems(query, group, replays);
  const filtered = Boolean(query.trim() || group || replays);
  useEffect(() => {
    if (matchMedia("(pointer: fine)").matches) input.current?.focus({preventScroll:true});
  }, []);
  useEffect(() => { if (results.current) results.current.scrollTop = 0 }, [query, group, replays]);
  function choose(item:Choice) {
    close();
    change(item);
  }
  return <div className={s.library}>
    <div className={s.heading}>
      <strong>{t("옮길 짐 찾기","Find a load")}</strong>
      <button type="button" aria-label={t("닫기","Close")} onClick={close}><X size={21} aria-hidden/></button>
    </div>
    <div className={s.filters}>
      <div className={s.search}>
        <Search size={17} aria-hidden/>
        <input ref={input} type="search" value={query} autoComplete="off"
          aria-label={t("제품명, 모델 번호 또는 품번 검색","Search by name, model or SKU")}
          placeholder={t("제품명, 모델 번호, 품번","Name, model, SKU")}
          onChange={event => setQuery(event.target.value)}
          onKeyDown={event => {
            if (!event.nativeEvent.isComposing && event.key === "Enter" && matches.length === 1) {
              event.preventDefault();
              choose(matches[0]);
            }
          }}/>
      </div>
      <select value={group} onChange={event => setGroup(event.target.value)}
        aria-label={t("짐 종류 필터","Filter by category")}>
        <option value="">{t("모든 종류","All categories")}</option>
        {Object.entries(categories).map(([key,name]) =>
          <option key={key} value={key}>{name[Number(en)]}</option>)}
      </select>
    </div>
    <div className={s.summary}>
      <span role="status">{filtered
        ? (en ? matches.length+" of "+allItems.length : "검색 결과 "+matches.length+"종")
        : (en ? "All "+allItems.length+" loads" : "전체 "+allItems.length+"종")}</span>
      <label><input type="checkbox" checked={replays} onChange={event => setReplays(event.target.checked)}/>
        {t("운반 기록 있는 짐만","With replays only")}</label>
    </div>
    <div ref={results} className={s.results} role="group" aria-label={t("검색 결과","Search results")}>
      {matches.length ? matches.map(item => {
        const active = selected.id === item.id;
        return <button type="button" key={item.id} data-catalog-choice={item.id} aria-pressed={active}
          title={description(item,en)} onClick={() => choose(item)}>
          <span className={s.picture}>
            <Image unoptimized loading="lazy" width={144} height={144} alt="" src={preview(item)}/>
            {active && <Check size={18} strokeWidth={2} aria-hidden/>}
          </span>
          <b>{title(item,en)}</b>
          <small>{item.model ? item.code+" · "+sku(item.model,en) : item.load?.kg+" kg"}</small>
        </button>;
      }) : <div className={s.empty}>
        <span>{t("일치하는 짐이 없습니다.","No matching loads.")}</span>
        <button type="button" onClick={() => {
          setQuery(""); setGroup(""); setReplays(false); input.current?.focus();
        }}>{t("검색 조건 지우기","Clear filters")}</button>
      </div>}
    </div>
  </div>;
}

export function LoadOptions({en, selected, change, refused}:Props & {refused:(load:Load)=>boolean}) {
  const t = (ko:string,english:string) => en ? english : ko;
  const strip = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [more, setMore] = useState([false,false]);
  const id = useId();
  const measure = useCallback(() => {
    const el = strip.current;
    if (!el) return;
    const left = el.scrollLeft > 3, right = el.scrollLeft + el.clientWidth < el.scrollWidth - 3;
    setMore(last => last[0] === left && last[1] === right ? last : [left,right]);
  }, []);
  useEffect(() => {
    const el = strip.current;
    if (!el) return;
    const reveal = () => {
      const button = el.querySelector<HTMLButtonElement>('[aria-pressed="true"]');
      if (button && (button.offsetLeft < el.scrollLeft ||
        button.offsetLeft + button.offsetWidth > el.scrollLeft + el.clientWidth)) {
        el.scrollLeft = button.offsetLeft + (button.offsetWidth - el.clientWidth) / 2;
      }
      measure();
    };
    reveal();
    const observer = new ResizeObserver(reveal);
    observer.observe(el);
    return () => observer.disconnect();
  }, [selected.id, measure, open]);
  return <>
    <div className={s.row}>
      <div className={s.title}>
        <strong>{t("옮길 짐","Choose a load")}</strong>
        <span className={s.fullCount}>{en ? products.length+" products, a bed set and 2 box sets" : "가구·가전 "+products.length+"종, 침대 세트, 상자 2종"}</span>
        <span className={s.shortCount}>{en ? allItems.length+" choices" : "총 "+allItems.length+"종"}</span>
      </div>
      <div className={s.actions}>
        <button type="button" className={s.browse} data-browse-loads aria-haspopup="dialog" aria-controls={id}
          onClick={() => {setOpen(true); dialog.current?.showModal()}}>
          <Search size={15} aria-hidden/>{t("전체 보기","View all")}
        </button>
        {[0,1].map(i => <button type="button" key={i} className={s.arrow} disabled={!more[i]}
          aria-label={i ? t("다음 짐","Next items") : t("이전 짐","Previous items")}
          onClick={() => {
            const el = strip.current;
            if (el) el.scrollBy({left:(i?1:-1)*el.clientWidth*.82,
              behavior:matchMedia("(prefers-reduced-motion:reduce)").matches?"instant":"smooth"});
          }}>{i ? <ArrowRight size={16}/> : <ArrowLeft size={16}/>}</button>)}
      </div>
    </div>
    <div ref={strip} className={v.items+" "+s.rail} role="group" aria-label={t("짐 종류","Load")} onScroll={measure}>
      {stripItems.map((item,index) => {
        const active = item.id === selected.id;
        const current = active ? selected : item;
        return <button type="button" key={item.id} data-item-choice={item.id} title={description(item,en)}
          aria-pressed={active} data-refused={current.load && refused(current.load)} tabIndex={active?0:-1}
          onClick={() => change(item)} onKeyDown={event => {
            const next = {ArrowLeft:index-1, ArrowRight:index+1, Home:0, End:stripItems.length-1}[event.key];
            if (next !== undefined) {
              event.preventDefault();
              const button = strip.current?.children[next] as HTMLButtonElement | undefined;
              button?.focus({preventScroll:true});
              button?.scrollIntoView({block:"nearest",inline:"nearest",behavior:"instant"});
            }
          }}>
          <Image unoptimized alt="" loading={active||index<13?"eager":"lazy"} src={preview(current)}
            width={104} height={80} data-model-preview={current.model?.key}/>
          <span>{item.load ? title(item.load,en) : title(item,en)}</span>
        </button>;
      })}
    </div>
    <dialog id={id} ref={dialog} className={s.browser} aria-label={t("옮길 짐 찾기","Find a load")}
      onClose={() => setOpen(false)}
      onClick={event => {if (event.target === event.currentTarget) event.currentTarget.close()}}>
      {open && <Library {...{en,selected,change}} close={() => dialog.current?.close()}/>}
    </dialog>
  </>;
}

export function ModelDetails({ en, selected, change }:Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const { model } = selected;
  if (!model) return null;
  const variants = statesFor(selected);
  const name = en ? selected.en : model.name;
  const details = <div className={s.modelText} aria-live="polite" aria-atomic="true">
    <div><b>{name}</b> · {selected.code} · {sku(model,en)}</div>
    <div>{en?"Model (W × D × H)":"모델 가로 × 깊이 × 높이"}{" "}
      <span>{[model.width_mm,model.depth_mm,model.height_mm].map(mm).join(" × ")} mm</span> ·{" "}
      <span>{model.mass_is_estimate && (en ? "Estimated " : "추정 ")}{mass(model.mass_kg)} kg</span></div>
  </div>;
  const state = variants.length > 1 && <label>{en?"Configuration":"제품 상태"}
    <select value={model.key} onChange={event => change(withState(selected,event.target.value))}>
      {variants.map(p => <option key={p.key} value={p.key}>{stateName(p,en)}</option>)}
    </select>
  </label>;
  return <div className={s.spec} data-model-key={model.key} data-furniture-version="0.27.0">
    {details}
    <div className={s.modelActions}>
      {state}
      <button className={s.expand} type="button" aria-haspopup="dialog" data-expand-model
        onClick={() => {setOpen(true); dialog.current?.showModal()}}>
        <Maximize2 size={14} aria-hidden/>{en?"Enlarge":"크게 보기"}
      </button>
    </div>
    <dialog className={s.browser+" "+s.preview} ref={dialog} aria-label={en?"Model preview":"제품 모델 미리보기"}
      onClose={() => setOpen(false)}
      onClick={event => {if (event.target === event.currentTarget) event.currentTarget.close()}}>
      {open && <div className={s.zoom}>
        <div className={s.heading}>
          <strong>{title(selected,en)}</strong>
          <button type="button" aria-label={en?"Close":"닫기"} onClick={() => dialog.current?.close()}><X size={21} aria-hidden/></button>
        </div>
        <Image unoptimized loading="eager" width={620} height={620} src={preview(selected)}
          alt={title(selected,en)+" · "+stateName(model,en)}/>
        <div className={s.readout}>{details}{state}</div>
      </div>}
    </dialog>
  </div>;
}
