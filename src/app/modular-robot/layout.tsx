import type { Metadata } from "next";
const title="들소 · DEULSO ROBOTICS | 이사업체를 위한 가구 운반 로봇 연구";
const description="들소 v1.2.24가 카메라와 LiDAR로 주변을 탐색하고 하차를 결정하는 과정을 살펴보세요. 9개 단지별 탐색 결과와 72방향 모의 운반 시험, 실패 원인을 공개합니다.";
const image="/modular-robot/journey/v128/studio/00.webp";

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
