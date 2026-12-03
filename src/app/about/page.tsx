"use client";

import { useEffect } from "react";
import AbrodyAbout from "../../components/AbrodyAbout/AbrodyAbout";

export default function About() {
  useEffect(() => {
    const preferenceKey = "abrody.about.language";
    const url = new URL(window.location.href);

    // An explicit language choice must also work when browser storage is blocked.
    if (url.searchParams.get("lang") === "en") {
      try { window.sessionStorage.setItem(preferenceKey, "en"); } catch {}
      return;
    }
    try {
      if (window.sessionStorage.getItem(preferenceKey) === "en") return;
    } catch {}

    // This site is statically exported. Resolve the visitor's country client-side,
    // without requesting device location; failures leave the English page usable.
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 2500);
    void fetch("https://ipapi.co/country/", {
      signal: controller.signal,
      credentials: "omit",
      referrerPolicy: "no-referrer",
    })
      .then(async (response) => {
        if (!response.ok) return;
        const country = (await response.text()).trim();
        if (country !== "KR" || controller.signal.aborted) return;
        url.pathname = "/about-kr";
        window.location.replace(url.href);
      })
      .catch(() => { /* Country lookup is optional; do not interrupt the page. */ })
      .finally(() => window.clearTimeout(timeout));

    return () => {
      controller.abort();
      window.clearTimeout(timeout);
    };
  }, []);

  return <AbrodyAbout lang="en" />;
}
