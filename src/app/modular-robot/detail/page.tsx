import type {Metadata} from "next";
import Detail from "./Detail";

const url="https://website.fcde.app/modular-robot/detail/";
const title="들소 v1.2.31 구동 기판 · 센서 배선 · 부품 원가 | DEULSO ROBOTICS";
const description="들소 v1.2.31의 모듈 구동 기판 4장과 중앙 허브, 외피 설계, 가상 시험과 본체 세트 원가 추정을 확인하세요.";
const image="/modular-robot/hardware-v1231/robot.webp";
export const metadata:Metadata={
  title,description,alternates:{canonical:url},
  openGraph:{type:"website",title,description,url,images:[image],locale:"ko_KR"},
  twitter:{card:"summary_large_image",title,description,images:[image]},
};
export default function Page(){return <Detail/>}
