import { ArrowUpRight } from "lucide-react";
import { PUBLIC_BUSINESS, PUBLIC_BUSINESS_REGISTRY_URL } from "../../../components/publicBusiness";
import s from "../robot.module.css";
import c from "./deulsoFooter.module.css";

export default function DeulsoFooter({ lang }: { lang: "ko" | "en" }) {
  const t = (ko: string, en: string) => lang === "ko" ? ko : en;
  const subject = t("들소 현장 도입 상담", "Deulso field adoption enquiry");
  const message = t(
    "업체명 및 담당자\n작업 지역\n주로 옮기는 가구\n도움이 필요한 작업 구간\n회신 방법",
    "Company and contact\nService area\nFurniture you frequently move\nTasks you would like help with\nPreferred reply method",
  );
  const contact = "mailto:tommydoh@fcde.app?subject=" + encodeURIComponent(subject) + "&body=" + encodeURIComponent(message);

  return (
    <footer id="contact" className={c.footer} lang={lang}>
      <div className={c.layout}>
        <div className={c.identity}>
          <a className={s.wordmark} aria-label={t("들소 홈", "Deulso home")} href="/modular-robot/">
            <img src="/modular-robot/deulso-logo.svg" width="48" height="30" alt="" />
            <span className={s.brandName}>DEULSO<span>ROBOTICS</span></span>
          </a>
          <p className={c.tagline}>{t("가구 운반 로봇 연구", "Furniture transport research")}</p>
          <p className={c.scope}>{t("시뮬레이션 및 설계 검토 단계", "Simulation and design review stage")}</p>
          <a id="crew-comparison" className={c.contact} href={contact}>
            {t("상담하기", "Contact us")}<ArrowUpRight size={16} aria-hidden="true" />
          </a>
        </div>
        <div className={c.business}>
          <h2 id="deulso-business-info">{t("사업자 정보", "Business information")}</h2>
          <dl aria-labelledby="deulso-business-info">
            <div><dt>{t("상호", "Company")}</dt><dd>{PUBLIC_BUSINESS.company[lang]}</dd></div>
            <div><dt>{t("대표", "CEO")}</dt><dd>{PUBLIC_BUSINESS.representative[lang]}</dd></div>
            {PUBLIC_BUSINESS.registrationNumber && <div>
              <dt>{t("사업자등록번호", "Business registration no.")}</dt>
              <dd>
                {PUBLIC_BUSINESS.registrationNumber}
                <a className={c.verify} href={PUBLIC_BUSINESS_REGISTRY_URL} target="_blank" rel="noopener noreferrer">
                  {t("사업자정보 확인", "Verify registration")}
                </a>
              </dd>
            </div>}
            <div><dt>{t("주소", "Address")}</dt><dd>{PUBLIC_BUSINESS.address[lang]}</dd></div>
            <div><dt>{t("호스팅", "Hosting")}</dt><dd>{PUBLIC_BUSINESS.hosting}</dd></div>
          </dl>
        </div>
      </div>
      <p className={c.copyright}>© {new Date().getFullYear()} {PUBLIC_BUSINESS.company[lang]}</p>
    </footer>
  );
}
