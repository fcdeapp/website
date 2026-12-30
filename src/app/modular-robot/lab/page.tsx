import type { Metadata } from "next";
import Lab from "./Lab";

const title = "들소 연구실 · DEULSO ROBOTICS LAB";
const description = "들소 v1.2.33 A–D의 모의 운반과 주문별 인계 오차, 지지반력 예측 및 제동·복구 연구의 결과와 남은 검증 과제를 확인하세요.";
const url = "https://website.fcde.app/modular-robot/lab";
const images = ["/modular-robot/hardware-v1231/robot.webp"];

export const metadata: Metadata = {
  title, description, alternates: { canonical: url },
  openGraph: { type: "website", locale: "ko_KR", title, description, url, images },
  twitter: { card: "summary_large_image", title, description, images }
};

export default function Page() {
  return <Lab/>;
}
