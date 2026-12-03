"use client";
import AbrodyAbout from "../../components/AbrodyAbout/AbrodyAbout";
import { useAbrodyLanguage } from "../../i18n/AbrodyLanguage";
export default function About() {
  const { lang } = useAbrodyLanguage();
  return <AbrodyAbout lang={lang} />;
}
