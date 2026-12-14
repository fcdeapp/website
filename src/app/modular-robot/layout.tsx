import type { Metadata } from "next";
const title="들소 · DEULSO ROBOTICS | 이사업체를 위한 가구 운반 로봇 연구";
const description="이사업체 작업팀의 침대 반출 시간과 들소의 모의시험 기록을 비교해 보세요. 서울 9개 단지의 문 폭과 트럭 진입 조건, 가구 100종의 경로 검사 결과를 확인하고 현장 테스트 참여를 신청할 수 있습니다.";
const image="/modular-robot/journey/v125/studio/00.webp";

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
