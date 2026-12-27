import type { Metadata } from "next";
import ResearchWorkbench from "./ResearchWorkbench";

const title = "들소 연구 기록 | DEULSO ROBOTICS";
const description = "들소 v1.2.32-a와 v1.2.32-b의 72방향 운반 기록, 보행자 횡단, 파워게이트와 통신 중단 시험 결과를 살펴보세요. 수치는 모형에서 얻은 값입니다.";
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
