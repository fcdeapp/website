import type {Metadata} from "next";
import Detail from "./Detail";

const url="https://website.fcde.app/modular-robot/detail/";
const title="들소 부품 견적과 조립 순서 | DEULSO ROBOTICS";
const description="구동 모듈 4대와 운반 프레임, H1의 부품별 수량과 예상 비용을 비교하고 조달처, 조립 단계, 배터리와 충전 조건을 확인하세요.";
const image="/modular-robot/journey/v128/hardware/view-set_S.webp";
export const metadata:Metadata={
  title,description,alternates:{canonical:url},
  openGraph:{type:"website",title,description,url,images:[image],locale:"ko_KR"},
  twitter:{card:"summary_large_image",title,description,images:[image]},
};
export default function Page(){return <Detail/>}
