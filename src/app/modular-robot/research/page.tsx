import type { Metadata } from "next";
import ResearchWorkbench from "./ResearchWorkbench";

export const metadata: Metadata = {
  title: "들소 3D 자율주행 · 센서 · 모터 연구 작업실 | DEULSO ROBOTICS",
  description:
    "서울 아파트 두 단지를 선택해 이사 전 과정을 3D로 주행하고, 5개 탑재 카메라·6단 LiDAR·4개 포드 모터 상태를 GPT-6 AI 코파일럿에 실시간 전송해 제어 판단과 로그를 검증하세요.",
  alternates: { canonical: "https://website.fcde.app/modular-robot/research/" },
};

export default function ResearchPage() {
  return <ResearchWorkbench />;
}
