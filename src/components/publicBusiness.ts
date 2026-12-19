// Public company identity shared by the Abrody and Deulso footers.
// Service-specific contact details belong with the service that handles them.
export const PUBLIC_BUSINESS = {
  company: { ko: "주식회사 파사드커넥트", en: "FacadeConnect Co., Ltd." },
  representative: { ko: "도정민", en: "JungMin Doh" },
  registrationNumber: "490-88-03095",
  address: {
    ko: "경기도 용인시 수지구 수지로342번길 34, 신촌빌딩 4층 A108호",
    en: "4F A108, Sinchon Building, 34 Suji-ro 342beon-gil, Suji-gu, Yongin-si, Gyeonggi-do, Korea",
  },
  hosting: "GitHub, Inc.",
};

export const PUBLIC_BUSINESS_REGISTRY_URL = `https://www.ftc.go.kr/bizCommPop.do?wrkr_no=${PUBLIC_BUSINESS.registrationNumber.replace(/\D/g, "")}`;
