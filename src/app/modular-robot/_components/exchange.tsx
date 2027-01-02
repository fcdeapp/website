"use client";

import { useEffect, useState, useSyncExternalStore, type InputHTMLAttributes } from "react";

// Won per US dollar on a given day.
export type Rate = { date: string; krw: number };
export const rateUrl = "https://api.frankfurter.dev/v2/rate/USD/KRW";
// Shown until the live rate arrives and kept if the request fails. The page always names the date in use.
export const savedRate: Rate = { date: "2027-01-02", krw: 1331.45 };

export function readRate(value: unknown): Rate | null {
  const v = value as { base?: unknown; quote?: unknown; rate?: unknown; date?: unknown } | null;
  // The bounds reject an inverted or misplaced rate before it reaches a price.
  return v?.base === "USD" && v.quote === "KRW" && typeof v.rate === "number" && v.rate > 100 && v.rate < 10000 &&
    typeof v.date === "string" && /^\d{4}-\d\d-\d\d$/.test(v.date) ? { date: v.date, krw: v.rate } : null;
}

let current = savedRate;
let request: Promise<void> | undefined;
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};

export function loadRate() {
  return request ??= fetch(rateUrl).then(response => response.ok ? response.json() : null).then(value => {
    const rate = readRate(value);
    if (!rate) throw new Error("No usable exchange rate");
    current = rate;
    listeners.forEach(listener => listener());
  }).catch(() => { request = undefined; }); // The next price view tries again.
}

// Korean pages keep won, so only English views request the rate.
export function useRate(en: boolean) {
  const rate = useSyncExternalStore(subscribe, () => current, () => savedRate);
  useEffect(() => { if (en) void loadRate(); }, [en]);
  return rate;
}

export const dollars = (amount: number, digits = 2) =>
  "$" + amount.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });
// Parts can cost a few cents each, where two decimals would hide the price.
export const unitDollars = (amount: number) => dollars(amount, amount > 0 && amount < 1 ? 4 : 2);
// Estimates are already rounded in won, so converted cents would suggest precision they lack.
export const roughly = (amount: number) =>
  amount < 10 ? dollars(amount) : dollars(amount < 1000 ? Math.round(amount) : Math.round(amount / 10) * 10, 0);

// Converts the won amounts written in an English sentence.
export const inDollars = (text: string, rate: Rate) =>
  text.replace(/₩(\d+(?:,\d{3})*)/g, (_, won: string) => roughly(Number(won.replaceAll(",", "")) / rate.krw));

export function RateNote({ rate, className }: { rate: Rate; className?: string }) {
  const date = new Date(rate.date + "T00:00:00Z")
    .toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  return <small className={className} data-exchange-rate={rate.krw}>
    Won prices converted at <a href="https://frankfurter.dev" target="_blank" rel="noopener noreferrer">US$1 = ₩{
      rate.krw.toLocaleString("en-US", { maximumFractionDigits: 2 })}</a> · {date}
  </small>;
}

type MoneyInputProps = Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "inputMode" | "type"> & {
  en: boolean;
  rate: Rate;
  won: string;
  readWon: (text: string) => string | null;
  onWon: (won: string) => void;
  whole?: boolean;
};

// Entries are stored in won, so they survive a language change. English visitors type dollars.
export function MoneyInput({ en, rate, won, readWon, onWon, whole, ...input }: MoneyInputProps) {
  const [draft, setDraft] = useState<{ text: string; won: string } | null>(null);
  const typed = draft?.won === won ? draft.text : won && (Number(won) / rate.krw).toFixed(2);
  return <input {...input} type="text" inputMode={en ? "decimal" : "numeric"}
    value={en ? typed : won.includes(".") ? String(Math.round(Number(won))) : won}
    onChange={event => {
      if (!en) {
        const next = readWon(event.target.value);
        if (next !== null) onWon(next);
        return;
      }
      const text = event.target.value.replace(/[ ,$]/g, "");
      if (!/^\d*(?:\.\d{0,2})?$/.test(text)) return;
      const amount = Number(text) * rate.krw;
      if (amount >= 1e9) return;
      const next = /\d/.test(text) ? String(whole ? Math.round(amount) : Math.round(amount * 1e4) / 1e4) : "";
      setDraft({ text, won: next });
      onWon(next);
    }} />;
}
