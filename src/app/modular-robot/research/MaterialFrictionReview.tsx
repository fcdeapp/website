import s from "./research.module.css";

export default function MaterialFrictionReview({ en }: { en: boolean }) {
  const t = (ko: string, english: string) => (en ? english : ko);

  return (
    <section className={`${s.journalGroup} ${s.materialReview}`} aria-labelledby="material-friction-heading" data-material-friction>
      <div className={s.archiveHead}>
        <h2 id="material-friction-heading">{t("재질과 마찰", "Materials and friction")}</h2>
        <p>{t(
          "화면에 보이는 색과 표면 마감은 시각 자료입니다. 물리 시험에 쓰이는 마찰값은 두 충돌체의 설정과 엔진의 조합 규칙으로 정해집니다.",
          "Color and surface finish describe the visual model. Friction in a simulation comes from the two colliders’ settings and the engine’s combine rules."
        )}</p>
      </div>

      <dl className={s.materialFacts}>
        <div>
          <dt>{t("9개 단지", "9 apartment complexes")}</dt>
          <dd>{t(
            "최신 개정 파일 9개에는 새로 실측한 접촉쌍 마찰계수가 없었습니다. 일부는 충돌 형상만 보정했고, 나머지는 위치·건축 정보 등을 보완했습니다.",
            "None of the nine latest revision packages added measured friction for a contact pair. Some corrected collision geometry; others updated location or building information."
          )}</dd>
        </div>
        <div>
          <dt>{t("가구 100종 · 147개 상태", "100 furniture products · 147 model states")}</dt>
          <dd>{t(
            "가구 단독 MuJoCo 모델 147개는 모두 미끄럼 마찰 기본값 0.45를 공유합니다. 실제 시험 장면은 별도 값을 쓸 수 있고, 외장 마감이 바뀌어도 이 기본값은 그대로입니다.",
            "All 147 standalone MuJoCo furniture models share a sliding-friction default of 0.45. Test scenes can supply their own values, and changing a visual finish leaves this default unchanged."
          )}</dd>
        </div>
      </dl>

      <div className={s.materialComparison}>
        <h3>{t("한남더힐 F038 · 구동륜과 바닥", "Hannam The Hill F038 · drive wheel and floor")}</h3>
        <dl className={s.materialEngineRows}>
          <div>
            <dt>MuJoCo <strong>0.60</strong></dt>
            <dd>{t(
              "보관 자세에서 실제로 닿은 구동륜–바닥 접촉값을 직접 읽었습니다. 우선순위가 높은 구동륜 값이 적용됐습니다.",
              "Read directly from an active wheel–floor contact in a saved state. The higher-priority drive-wheel value applied."
            )}</dd>
          </div>
          <div>
            <dt>PhysX <strong>0.65</strong></dt>
            <dd>{t(
              "바퀴 0.60과 바닥 0.65 중 큰 값을 택하는 설정에서 계산했습니다. 원본은 접촉력을 기록했지만, 엔진이 적용한 마찰계수는 기록하지 않았습니다.",
              "Inferred from settings that select the larger of wheel 0.60 and floor 0.65. The original run recorded contact forces, but did not log the effective friction coefficient."
            )}</dd>
          </div>
        </dl>
      </div>

      <p className={s.materialMethod}>{t(
        "확인 범위: 보존 MuJoCo 입력 617개와 PhysX 장면 50개(각각 중복 제외), MuJoCo 저장 자세 56개 및 읽을 수 있는 원래 접촉 로그. 모형에서 얻은 값과 현장 실측은 구분했습니다.",
        "Scope: 617 distinct saved MuJoCo inputs, 50 distinct PhysX scenes, 56 saved MuJoCo states and available original contact logs. These are model values; no on-site friction was measured."
      )}</p>

      <p className={s.materialNext}>
        <strong>{t("다음 확인", "Next checks")}</strong>{" "}
        {t(
          "바퀴·캐스터가 닿는 바닥과 문턱, 가구 밑면이 닿는 받침 패드, 트럭 승강판의 마찰 근거를 우선 확보합니다. 이번 조사로 물리 설정은 바뀌지 않습니다.",
          "The first priorities are wheels and casters against floors and thresholds, furniture bases against support pads, and truck liftgates. No physics settings changed in this review."
        )}
      </p>
    </section>
  );
}
