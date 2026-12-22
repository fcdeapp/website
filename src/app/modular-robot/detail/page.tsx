import type {Metadata} from "next";
import Detail from "./Detail";

const url="https://website.fcde.app/modular-robot/detail/";
const title="들소 자동 인수·자체 상하차 시험과 하드웨어 설계 | DEULSO ROBOTICS";
const description="가구에 미리 장착하는 부품 없이 잡고 놓는 들소 R3의 시뮬레이션과 트럭별 조건, 정전 시 낙하 위험, 기존 부품 견적·전장 검토를 확인하세요.";
const image="/modular-robot/journey/handling-r3/grip.webp";
export const metadata:Metadata={
  title,description,alternates:{canonical:url},
  openGraph:{type:"website",title,description,url,images:[image],locale:"ko_KR"},
  twitter:{card:"summary_large_image",title,description,images:[image]},
};
export default function Page(){return <Detail/>}
