import type { Metadata } from "next";
export const metadata: Metadata = {
  metadataBase: new URL("https://website.fcde.app"),
  title: "들소 · DEULSO ROBOTICS | 이사를 돕는 로봇",
  description:
    "들소 v1.2.2의 가구 운반 연구입니다. 9개 단지의 침대 반출과 트럭 5종의 진입·하역 공간 시험을 3D로 확인하세요.",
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
