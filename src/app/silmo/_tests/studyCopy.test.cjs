/* eslint-disable @typescript-eslint/no-require-imports -- a Node test */
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

// The printed books' filter for "학습용 가상 자료" notes, loaded from its TypeScript source.
const source = fs.readFileSync(path.join(__dirname, "../_lib/studyCopy.ts"), "utf8");
const mod = { exports: {} };
new Function("module", "exports", ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText)(mod, mod.exports);
const { withoutStudyNotes: f } = mod.exports;

test("study-data notes are left out of printed text", () => {
  const cases = [
    ["[학습용 가상 자료] 온도 센서가 0, 2, 4, 6초에 각각 20, 22, 21, 20 ℃를 기록했다.", "온도 센서가 0, 2, 4, 6초에 각각 20, 22, 21, 20 ℃를 기록했다."],
    ["학습용 가상 자료: 냉장고의 온도를 0, 10, 20분에 측정한 결과가 각각 4, 8, 4 ℃이다.", "냉장고의 온도를 0, 10, 20분에 측정한 결과가 각각 4, 8, 4 ℃이다."],
    ["B 모둠은 10.5, 10.4 cm로 측정했다고 하자(학습용 가상 자료).", "B 모둠은 10.5, 10.4 cm로 측정했다고 하자."],
    ["학습용 가상 측정 자료이다.", ""],
    ["출처: NOAA CPC, ERSSTv5 역사적 ONI (1997–1998) · 자체 제작 그래프", "출처: NOAA CPC, ERSSTv5 역사적 ONI (1997–1998)"],
    ["권력 분립과 국가 기관의 견제 (실모 자체 제작)", "권력 분립과 국가 기관의 견제"],
    ["학습용 가상 자료. 1 m² 방형구 3개의 평균.", "1 m² 방형구 3개의 평균."],
    ["표는 학습용 가상 자료이다. 그래프는 A의 변화를 나타낸다.", "그래프는 A의 변화를 나타낸다."],
    ["이 수치는 계산 원리를 설명하기 위한 가상 자료이다.", ""],
    ["이 자료는 포식 관계의 변화를 설명하려고 만든 가상 값으로 실제 관측이나 개체군 모형의 실행 결과가 아니다.", ""],
    ["아래 자료는 실제 관측값이 아닌 학습용 가상 자료이다.", ""],
    ["학습용 가상 자료 · 실제 관측값 아님", ""],
    ["동일 시간 간격; 실제 관측 또는 계산 모형 실행 결과 아님.", "동일 시간 간격."],
    ["(가상 자료; PJ는 페타줄)", "(PJ는 페타줄)"],
    ["표의 값은 실제 관측값이 아닌 같은 기간과 면적에 대한 학습용 상대량이다.", "표의 값은 같은 기간과 면적에 대한 상대량이다."],
    ["학습용 가상 자료이며 실제 실험에서는 증발이 측정값에 영향을 줄 수 있다.", "실제 실험에서는 증발이 측정값에 영향을 줄 수 있다."],
    ["실제 질산 은 시약은 교사의 안전 지도 아래 취급하며 여기서는 가상 자료만 이용한다.", "실제 질산 은 시약은 교사의 안전 지도 아래 취급한다."],
    ["가상 상황에서 공연 관람의 편익은 8만 원이다.", "공연 관람의 편익은 8만 원이다."],
  ];
  for (const [input, output] of cases) assert.equal(f(input), output, input);
});

test("the matter itself stays", () => {
  for (const text of [
    "가상 지역 갑의 인구는 10만 명이다.",
    "가상 국가의 1인당 1차 에너지 소비량이 4 toe이다.",
    "(단, 자료는 가상의 것이다.)",
    "C: 정의의 원칙은 가상의 원초적 입장에서 합의를 통해 도출되는가?",
    "예측한 기온이 25 ℃이고 실제 관측값이 23 ℃이면 예측값은 관측값보다 2 ℃ 높다.",
    "실제 측정값을 임의로 바꾸거나 불리한 자료만 제거해 결과를 왜곡하는 행위는 변조에 해당한다.",
    "같은 막대의 길이를 A는 24.0 cm, B는 240 mm로 기록했다.",
  ]) assert.equal(f(text), text);
});
