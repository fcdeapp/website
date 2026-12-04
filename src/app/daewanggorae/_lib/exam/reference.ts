/** Values transcribed from the reference sheet supplied with the 2027 science II paper.
 * Keep this exam reference separate from live scientific constants/atomic-weight updates. */
export const mdeetSpec = (science: "1" | "2" = "1") => ({
  title: "2027학년도 의․치의학교육입문검사",
  subject: science === "2" ? "자연과학Ⅱ" : "자연과학Ⅰ",
  period: science,
  minutes: "75",
  time: science === "2" ? "10:45~12:00" : "09:00~10:15",
});
const elements = `H:1.0 He:4.0 Li:6.9 Be:9.0 B:10.8 C:12.0 N:14.0 O:16.0 F:19.0 Ne:20.2
Na:23.0 Mg:24.3 Al:27.0 Si:28.1 P:31.0 S:32.1 Cl:35.5 Ar:39.9
K:39.1 Ca:40.1 Sc:45.0 Ti:47.9 V:50.9 Cr:52.0 Mn:54.9 Fe:55.8 Co:58.9 Ni:58.7 Cu:63.5 Zn:65.4 Ga:69.7 Ge:72.6 As:74.9 Se:79.0 Br:79.9 Kr:83.8
Rb:85.5 Sr:87.6 Y:88.9 Zr:91.2 Nb:92.9 Mo:96.0 Tc:[97] Ru:101.1 Rh:102.9 Pd:106.4 Ag:107.9 Cd:112.4 In:114.8 Sn:118.7 Sb:121.8 Te:127.6 I:126.9 Xe:131.3
Cs:132.9 Ba:137.3 La:138.9 Ce:140.1 Pr:140.9 Nd:144.2 Pm:[145] Sm:150.4 Eu:152.0 Gd:157.3 Tb:158.9 Dy:162.5 Ho:164.9 Er:167.3 Tm:168.9 Yb:173.0 Lu:175.0 Hf:178.5 Ta:180.9 W:183.8 Re:186.2 Os:190.2 Ir:192.2 Pt:195.1 Au:197.0 Hg:200.6 Tl:204.4 Pb:207.2 Bi:209.0 Po:[209] At:[210] Rn:[222]
Fr:[223] Ra:[226] Ac:[227] Th:232.0 Pa:231.0 U:238.0 Np:[237] Pu:[244] Am:[243] Cm:[247] Bk:[247] Cf:[251] Es:[252] Fm:[257] Md:[258] No:[259] Lr:[266] Rf:[267] Db:[268] Sg:[269] Bh:[270] Hs:[269] Mt:[278] Ds:[281] Rg:[282] Cn:[285] Nh:[286] Fl:[289] Mc:[289] Lv:[293] Ts:[294] Og:[294]`;
export const periodicElements = elements.split(/\s+/).map((entry, i) => {
  const [symbol, mass] = entry.split(":"); return { number: i + 1, symbol, mass };
});
const cell = (number: number) => {
  const e = periodicElements[number - 1];
  return `<td><span><small>${e.number}</small>${e.symbol}</span><span>${e.mass}</span></td>`;
};
function period(number: number, start: number, end: number, gap = 0, skipped = 0) {
  let cells = "";
  for (let n = start; n <= end; n++) {
    if (n === start + 2 && gap) cells += `<td colspan="${gap}" class="periodic-gap"></td>`;
    if (skipped && n >= start + 2 && n < start + 2 + skipped) continue;
    cells += cell(n);
  }
  return `<tr><th scope="row">${number}</th>${cells}<th>${number}</th></tr>`;
}
export function scienceReference() {
  const rows = [
    `<tr><th scope="row">1</th>${cell(1)}<td colspan="16" class="periodic-gap"></td>${cell(2)}<th>1</th></tr>`,
    period(2, 3, 10, 10), period(3, 11, 18, 10), period(4, 19, 36), period(5, 37, 54),
    period(6, 55, 86, 0, 14), period(7, 87, 118, 0, 14),
  ];
  return `<section class="science-reference" aria-label="물리 상수와 원소의 주기율표">
    <p class="reference-intro">※ 다음은 물리 상수와 원소의 주기율표입니다. 문제 풀이 과정에서 필요할 경우 이를 이용하십시오.</p>
    <h2>〈물리 상수〉</h2>
    <div class="constants">
      <dl><div><dt>플랑크 상수</dt><dd><i>h</i></dd><dd>6.63 × 10<sup>−34</sup> J·s</dd></div>
      <div><dt>보어 반경</dt><dd><i>a</i><sub>0</sub></dd><dd>5.29 × 10<sup>−11</sup> m</dd></div>
      <div><dt>진공 중의 빛의 속력</dt><dd><i>c</i></dd><dd>3.00 × 10<sup>8</sup> m/s</dd></div>
      <div><dt>아보가드로 수</dt><dd><i>N</i><sub>A</sub></dd><dd>6.02 × 10<sup>23</sup> /mol</dd></div>
      <div><dt>기본 전하량</dt><dd><i>e</i></dd><dd>1.60 × 10<sup>−19</sup> C</dd></div></dl>
      <div class="constant-right"><dl><div><dt>기체 상수</dt><dd><i>R</i></dd><dd>8.31 J/mol·K<br>8.21 × 10<sup>−2</sup> atm·L/mol·K</dd></div>
      <div><dt>패러데이 상수</dt><dd><i>F</i></dd><dd>9.65 × 10<sup>4</sup> C/mol</dd></div></dl>
      <p>ln 10 × <span class="fraction"><span><i>RT</i></span><span><i>F</i></span></span> = 0.0592 V　(<i>T</i> = 298.15 K)</p></div>
    </div>
    <h2>〈원소의 주기율표〉</h2><table class="periodic"><thead><tr><th>족<br>주기</th>${Array.from({ length: 18 }, (_, i) => `<th scope="col">${i + 1}</th>`).join("")}<th>족<br>주기</th></tr></thead><tbody>${rows.join("")}</tbody></table>
    <table class="periodic series"><tbody><tr><th scope="row">란타넘 계열</th>${Array.from({ length: 14 }, (_, i) => cell(i + 57)).join("")}</tr><tr><th scope="row">악티늄 계열</th>${Array.from({ length: 14 }, (_, i) => cell(i + 89)).join("")}</tr></tbody></table>
  </section>`;
}
