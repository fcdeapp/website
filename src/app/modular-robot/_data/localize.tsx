import {
  Children,
  cloneElement,
  isValidElement,
  type ReactNode,
  type ReactElement,
} from "react";
import en from "./en.json";
const dictionary: Record<string, string> = en;
export type Language = "ko" | "en";
export function translate(text: string, lang: Language) {
  if (lang === "ko") return text;
  const key = text.trim();
  return dictionary[key] ?? text;
}
/** Translate visible text and accessible labels through the same explicit catalogue. Numbers and IDs are untouched. */
export function localize(node: ReactNode, lang: Language): ReactNode {
  // Use the same Children.map keys in both languages so the active trial,
  // camera and playback survive a language change.
  if (typeof node === "string") return translate(node, lang);
  if (!isValidElement(node)) return node;
  const element = node as ReactElement<{
    children?: ReactNode;
    "aria-label"?: string;
    title?: string;
    alt?: string;
  }>;
  const p: {
    children?: ReactNode;
    "aria-label"?: string;
    title?: string;
    alt?: string;
  } = {};
  if (element.props.children !== undefined)
    p.children = Children.map(element.props.children, (n) => localize(n, lang));
  for (const k of ["aria-label", "title", "alt"] as const)
    if (element.props[k]) p[k] = translate(element.props[k]!, lang);
  return cloneElement(element, p);
}
