import type { Metadata } from "next";
import ResearchWorkbench from "./ResearchWorkbench";

export const metadata: Metadata = {
  title: "들소 연구 기록 | DEULSO ROBOTICS",
  description:
    "들소 가구 운반 연구의 버전별 시험 기록, 3D 재생, 센서·제어기 시험을 살펴봅니다. 시험 수치는 모형에서 얻은 값입니다.",
  alternates: { canonical: "https://website.fcde.app/modular-robot/research" },
};

export default function ResearchPage() {
  return <ResearchWorkbench />;
}
