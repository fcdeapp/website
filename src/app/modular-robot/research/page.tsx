import type { Metadata } from "next";
import ResearchWorkbench from "./ResearchWorkbench";

const title = "들소 연구 기록 | DEULSO ROBOTICS";
const description = "들소 v1.2.32-a 최종판의 9개 단지 72방향 운반 기록과 앱 주문을 재생하고 B·C·D의 결속·고장·전원 시험 및 v1.2.33 A–D 결과와 들소 연구실의 연구 현황을 확인하세요. 모두 모의시험 결과입니다.";
const url = "https://website.fcde.app/modular-robot/research";
const image = "/modular-robot/hardware-v1231/robot.webp";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: url },
  openGraph: { type: "website", title, description, url, images: [image], locale: "ko_KR" },
  twitter: { card: "summary_large_image", title, description, images: [image] },
};

export default function ResearchPage() {
  return <ResearchWorkbench />;
}
