import type { Metadata } from "next";
const title="들소 · DEULSO ROBOTICS | 이사업체를 위한 가구 운반 로봇 연구";
const description="들소 연구 1.2.7에서 가구 93종과 승강기 모델 9개를 조합해 다섯 가지 운반 방식을 비교했습니다. 품목별 주행 기록을 재생하고 서울 9개 단지 사이의 이사 경로를 살펴보세요.";
const image="/modular-robot/journey/v126/studio/00.webp";

export const metadata: Metadata = {
  metadataBase: new URL("https://website.fcde.app"),
  title,
  description,
  alternates: { canonical: "https://website.fcde.app/modular-robot/" },
  openGraph: {
    type:"website",url:"/modular-robot/",locale:"ko_KR",
    title,description,
    images:[{url:image,width:2100,height:1400,alt:"들소 가구 운반 모듈의 설계 렌더"}],
  },
  twitter:{card:"summary_large_image",title,description,images:[image]},
  icons: { icon: "/modular-robot/deulso-logo.svg" },
  robots: { index: true, follow: true },
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
