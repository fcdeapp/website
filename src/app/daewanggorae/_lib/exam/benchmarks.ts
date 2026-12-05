/** User-supplied MDEET raw-score statistics, 120-point scale. See exam README. */
export const historicalYears = ['average', '2027', '2026', '2025', '2024', '2023'] as const;
const rows = {
  '2023': [65.95,22.43,64.70,22.55],
  '2024': [68.06,22.58,64.46,22.01],
  '2025': [66.06,22.44,64.78,21.88],
  '2026': [67.66,21.85,65.73,21.67],
  '2027': [66.15,21.69,67.84,22.19],
  average: [66.78,22.20,65.50,22.06],
} as const;
export function historicalBenchmark(science: '1'|'2', year='average') {
  const key=Object.hasOwn(rows,year) ? year as keyof typeof rows : 'average';
  const row=rows[key],offset=science==='2'?2:0;
  return {year:key,mean:String(row[offset]),sd:String(row[offset+1]),maxScore:'120',source:key==='average'?'2023–2027학년도 MDEET 채점 통계':'MDEET '+key+'학년도 채점 통계'};
}
export const historicalLabel = (year:string) => year==='average'?'최근 5개년':`${year}학년도`;
