import type { Metadata } from "next";
import ResearchWorkbench from "./ResearchWorkbench";

export const metadata: Metadata = {
  title: "들소 연구 작업실 · 시뮬레이터 & AI 코파일럿 | DEULSO ROBOTICS",
  description:
    "v1.2.10, v1.2.10-a, v1.2.10-b 검증 결과와 9개 실측 기반 단지 지오메트리에서 직접 시뮬레이션을 돌리고, GPT 추론 스트리밍과 파라미터 패치를 적용해 로봇을 개선하세요.",
  alternates: { canonical: "https://website.fcde.app/modular-robot/research/" },
};

export default function ResearchPage() {
  return <ResearchWorkbench />;
}
