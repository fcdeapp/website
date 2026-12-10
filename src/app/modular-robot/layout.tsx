import type { Metadata } from "next";
export const metadata: Metadata = {
  metadataBase: new URL("https://website.fcde.app"),
  title: "들소 · DEULSO ROBOTICS | 이사를 돕는 로봇",
  description:
    "네 개의 이동 모듈이 함께 물체를 기울이고 지지하는 협력 로봇. 실제 시뮬레이션과 설계 검토 기록으로 살펴봅니다.",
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
