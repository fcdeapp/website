import type { Metadata } from "next";
const title="들소 · DEULSO ROBOTICS | 이사업체를 위한 가구 운반 로봇 연구";
const description="들소 1.2.11의 4포드+H1 승강기 동반 탑승, 바닥·구석 상차, 목적지 하차, 6단 보조 감지면 제동, 전 과정 센서·카메라 자율주행과 부품 견적을 확인하세요.";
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
