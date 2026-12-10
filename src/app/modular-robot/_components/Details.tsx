"use client";
import { ArrowUpRight } from "lucide-react";
import data from "../_data/evidence.json";
import s from "../robot.module.css";
import { localize } from "../_data/localize";
export default function Details({ lang }: { lang: "ko" | "en" }) {
  return localize(
    <div className={s.details}>
      <div className={s.sectionHeading}>
        <span>05</span>
        <h2>보이는 영역과 남은 사각지대</h2>
        <p>카메라 배치 연구</p>
      </div>
      <div className={s.detailsColumns}>
        <div>
          <h3>
            카메라 수만으로
            <br />
            해결되지 않는 시야.
          </h3>
          <p>
            침대의 기록 자세 6종과 하부 수직 FOV 4종, 총 24개 조합에서 가시성을
            비교했습니다. 16개 카메라는 비교 후보입니다. 최적 구성이나 영상 인식
            성능을 입증한 결과는 아닙니다.
          </p>
          <p className={s.subtle}>
            아래 비교: 침대 수평 자세 0° · 하부 V FOV 140° · 자유공간 표본의
            기하학적 가시성
          </p>
        </div>
        <div>
          <div
            className={s.visionChart}
            role="img"
            aria-label="카메라 수에 따른 기하학적 가시 영역 비교"
          >
            {data.vision.map((r, i) => (
              <div key={i} className={s.visionBar}>
                <small>{r.visible}%</small>
                <i style={{ height: `${r.visible}%` }} />
                <span>{r.cameras}</span>
              </div>
            ))}
          </div>
          <p className={s.subtle}>
            가로: 카메라 수 · 세로: 가시 영역 비율 (0–100%)
          </p>
          <details>
            <summary>비교 수치 보기</summary>
            <div className={s.tableScroll}>
              <table>
                <caption>동일 자세·동일 표본에서 비교한 카메라 구성</caption>
                <thead>
                  <tr>
                    <th>카메라 수</th>
                    <th>가시 영역</th>
                    <th>단일 고장 시 최대 사각지대</th>
                  </tr>
                </thead>
                <tbody>
                  {data.vision.map((r, i) => (
                    <tr key={i}>
                      <td>{r.cameras}</td>
                      <td>{r.visible}%</td>
                      <td>{r.worstBlind}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </div>
      </div>
      <details className={s.matrixTable}>
        <summary>
          {lang === "ko"
            ? "시험 대상별 집계 보기"
            : "View counts by test object"}
        </summary>
        <div className={s.tableScroll}>
          <table>
            <caption>
              {lang === "ko"
                ? "최종 매트릭스 · 판정 기준별 집계"
                : "Final matrix · counts for each criterion"}
            </caption>
            <thead>
              <tr>
                {(lang === "ko"
                  ? ["대상", "전체", "screening 통과", "강화 목표 통과"]
                  : [
                      "Object",
                      "Total",
                      "Screening passes",
                      "Research target passes",
                    ]
                ).map((t) => (
                  <th key={t}>{t}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {(["bed", "desk", "sofa", "panel"] as const).map((scene) => {
                const rows = data.cases.filter((c) => c.scene === scene);
                return (
                  <tr key={scene}>
                    <th scope="row">
                      {lang === "ko"
                        ? {
                            bed: "침대",
                            desk: "책상",
                            sofa: "소파",
                            panel: "패널",
                          }[scene]
                        : scene}
                    </th>
                    <td>{rows.length}</td>
                    <td>{rows.filter((c) => c.screening).length}</td>
                    <td>{rows.filter((c) => c.research).length}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </details>
      <div className={s.sectionHeading}>
        <span>06</span>
        <h2>개선된 지점, 남아 있는 한계</h2>
        <p>동일 침대 조건의 모델 비교</p>
      </div>
      <div className={s.detailsColumns}>
        <div>
          <h3>잠금까지 걸린 시간</h3>
          <p>목표 65° · 침대 85 kg · 설정 100 mm/s</p>
          <div className={s.compare}>
            {[
              ["v1.0.1", 42.182],
              ["v1.0.2", 30.7],
            ].map(([v, n]) => (
              <div className={s.bar} key={v}>
                <span>{v}</span>
                <i style={{ width: `${(Number(n) / 50) * 100}%` }} />
                <small>{Number(n).toFixed(3)} s</small>
              </div>
            ))}
          </div>
          <p className={s.subtle}>
            막대 기준 0–50 s. 잠금 시간 약 27.2% 단축. 모델과 제어가 함께
            변경되어 단일 알고리즘의 효과로 해석하지 않습니다.
          </p>
        </div>
        <div>
          <h3>최대 손목 반력</h3>
          <p>실물 계측이 아닌 시뮬레이션 반력</p>
          <div className={s.compare}>
            {[
              ["v1.0.1", 355.423],
              ["v1.0.2", 296.813],
            ].map(([v, n]) => (
              <div className={s.bar} key={v}>
                <span>{v}</span>
                <i style={{ width: `${(Number(n) / 400) * 100}%` }} />
                <small>{Number(n).toFixed(1)} N</small>
              </div>
            ))}
          </div>
          <p className={s.subtle}>
            막대 기준 0–400 N. 최대 반력 약 16.5% 감소. 전체 최대 속도 128.168
            mm/s와 하부 기울기 1.301°는 목표에 미달합니다.
          </p>
        </div>
      </div>
      <div className={s.tableScroll}>
        <table>
          <caption>실패 사례와 조건별 관찰 — 기존 v1.0.2 검증 기록</caption>
          <thead>
            <tr>
              <th>시험 조건</th>
              <th>관찰</th>
              <th>남은 과제</th>
            </tr>
          </thead>
          <tbody>
            {[
              ["15° 정전", "낙하 약 10.58 mm", "10 mm 목표 미달"],
              ["15° 로프 파단", "낙하 약 12.98 mm", "10 mm 목표 미달"],
              ["15° 그립 이탈", "낙하 약 15.35 mm", "10 mm 목표 미달"],
              [
                "15° 통신·카메라 장애",
                "낙하 약 8.94 mm",
                "즉시 감지 가정 · 실제 지연 미검증",
              ],
              ["저마찰", "반력 약 708 N · 유지 오차 약 2.65°", "실패"],
              ["책상", "약 61.9°에서 hold", "목표 미도달"],
              ["소파", "자세 붕괴 · 반력 약 1594 N", "실패"],
              ["패널", "정상 잠금 성공", "강화 목표 미달"],
            ].map(([a, b, c]) => (
              <tr key={a}>
                <th scope="row">{a}</th>
                <td>{b}</td>
                <td>{c}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className={s.detailsColumns}>
        <div>
          <h3>이사에는 이동 이상의 기술이 필요합니다.</h3>
          <p>
            무거운 가구의 반복 인양, 좁은 현관에서의 자세 전환, 가구와 바닥의
            보호. 국내 이사업체를 시작으로 현장의 제약을 확인하고 작업자가
            통제하는 협력 운반을 목표로 합니다.
          </p>
        </div>
        <div>
          <h3>현장에서 확인할 기준</h3>
          <p>
            설치·회수 시간, 투입 인시, 손상, 가동률, 유지비, 작업자 만족도를
            확인할 계획입니다. 판매·렌털·서비스형 로봇은 검토 중인 사업
            가설이며, 현장 효과와 가격은 아직 확정되지 않았습니다.
          </p>
        </div>
      </div>
      <section id="collaboration" className={s.contact}>
        <h3>
          현장에서 필요한 이동 기술을
          <br />
          함께 찾습니다.
        </h3>
        <p>
          이사업체, 기계·제어 연구자, 부품·제조 협력사와의 논의를 기다립니다.
        </p>
        <a href="/contact">
          협력 문의 <ArrowUpRight size={18} />
        </a>
        <p className={s.subtle}>기존 파사드커넥트 문의 페이지로 연결됩니다.</p>
      </section>
    </div>,
    lang,
  );
}
