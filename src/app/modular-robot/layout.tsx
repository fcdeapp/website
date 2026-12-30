import type { Metadata } from "next";
const title="들소 · DEULSO ROBOTICS | 이사업체를 위한 가구 운반 로봇 연구";
const description = "들소 v1.2.32-a 최종판의 9개 단지 72방향 운반 기록과 앱 주문을 재생하고 B·C·D의 결속·고장·전원 시험 및 v1.2.33 A–D 결과와 들소 연구실의 연구 현황을 확인하세요. 모두 모의시험 결과입니다.";
const image="/modular-robot/hardware-v1231/robot.webp";

export const metadata: Metadata = {
  metadataBase: new URL("https://website.fcde.app"),
  title,
  description,
  alternates: { canonical: "https://website.fcde.app/modular-robot/" },
  openGraph: {
    type:"website",url:"/modular-robot/",locale:"ko_KR",
    title,description,
    images:[{url:image,width:1400,height:900,alt:"들소 가구 운반 모듈의 설계 렌더"}],
  },
  twitter:{card:"summary_large_image",title,description,images:[image]},
  icons: { icon: "/modular-robot/deulso-logo.svg" },
  robots: { index: true, follow: true },
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
