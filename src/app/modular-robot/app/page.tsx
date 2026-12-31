import type { Metadata } from "next";
import Studio from "./Studio";

const title = "이사 운반 시험 · 들소 DEULSO ROBOTICS";
const description = "들소 앱과 모의 주문을 연결하고, 9개 단지의 연구용 환경에서 짐을 고르고 장애물을 놓으며 로봇의 센서 판단과 운반 과정을 확인하세요.";
const url = "https://website.fcde.app/modular-robot/app";
export const metadata:Metadata = {
  title, description, alternates:{canonical:url},
  openGraph:{type:"website",locale:"ko_KR",url,title,description,images:["/modular-robot/hardware-v1231/robot.webp"]},
  twitter:{card:"summary",title,description}
};
export default function Page(){return <Studio/>}
