import type { Metadata } from "next";
export const metadata: Metadata = {
  metadataBase: new URL("https://website.fcde.app"),
  title: "들소 · DEULSO ROBOTICS | 이사를 돕는 로봇",
  description:
    "가구 아래에 배치한 저상형 4모듈 운반 로봇. v1.0.3 건물 주행 시뮬레이션 결과와 남은 개발 과제를 소개합니다.",
  alternates: { canonical: "https://website.fcde.app/modular-robot/" },
  openGraph: {
    title: "들소 · DEULSO ROBOTICS",
    description: "네 개의 모듈, 하나의 움직임.",
    images: ["/modular-robot/assembly-1200.webp"],
  },
  icons: { icon: "/modular-robot/deulso-logo.svg" },
  robots: { index: true, follow: true },
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
