import type {Metadata} from "next";
import Detail from "./Detail";

const url="https://website.fcde.app/modular-robot/detail/";
const title="들소 운반 모듈 부품 견적 · 센서 구성 · 조립 순서 | DEULSO ROBOTICS";
const description="작업자가 가구를 고정해 인계하는 들소의 4포드 운반틀, 보조 로봇 H1, 탈착식 R2 상하차 모듈의 부품 판매가와 배송 조건, 3D 가조립 순서를 확인하세요.";
const image="/modular-robot/journey/hardware1226/carrier.webp";
export const metadata:Metadata={
  title,description,alternates:{canonical:url},
  openGraph:{type:"website",title,description,url,images:[image],locale:"ko_KR"},
  twitter:{card:"summary_large_image",title,description,images:[image]},
};
export default function Page(){return <Detail/>}
