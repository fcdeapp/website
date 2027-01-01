import type { Metadata } from "next";
import Bench from "./Bench";

const title = "지지반력 실측 벤치 | 들소 연구실";
const description = "들소의 가구 운반 속도 연구 논문을 읽고 2 kg·4 kg 시험대의 부품별 견적, 조립 순서, 영점 교정과 반력 측정 방법을 확인하세요.";
const url = "https://website.fcde.app/modular-robot/testing";
const images = ["/modular-robot/testing/bench.webp"];

export const metadata: Metadata = {
  title, description,
  alternates: { canonical: url },
  openGraph: { title, description, url, images, locale: "ko_KR", type: "article" },
  twitter: { title, description, images, card: "summary_large_image" },
};

export default function Page() {
  return <Bench />;
}
