import type {Metadata} from "next";
import Detail from "./Detail";

const url="https://website.fcde.app/modular-robot/detail/";
const title="들소 v1.2.10 부품 견적 · 센서 구성 · 조립 순서 | DEULSO ROBOTICS";
const description="들소 v1.2.10 자율주행 센서·카메라·안전 인터록 구성과 구동 모듈 4대, 운반 프레임, H1의 38개 부품별 견적, 조립 단계, 배터리 조건을 확인하세요.";
const image="/modular-robot/journey/v128/hardware/view-set_S.webp";
export const metadata:Metadata={
  title,description,alternates:{canonical:url},
  openGraph:{type:"website",title,description,url,images:[image],locale:"ko_KR"},
  twitter:{card:"summary_large_image",title,description,images:[image]},
};
export default function Page(){return <Detail/>}
