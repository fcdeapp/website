// Full and compact labels for the route map and the site comparison.
export const names:Record<string,[string,string,string,string]> = {
  onebailey:["래미안 원베일리","One Bailey","원베일리","Bailey"],
  hannam:["한남더힐","Hannam The Hill","한남","Hannam"],
  apgujeong:["압구정 현대","Apgujeong Hyundai","압구정","Apgujeong"],
  mokdong:["목동신시가지 7단지","Mokdong 7","목동","Mokdong"],
  eunma:["은마아파트","Eunma","은마","Eunma"],
  towerpalace:["타워팰리스","Tower Palace","타워팰리스","Tower"],
  jamsil:["잠실주공5단지","Jamsil 5","잠실","Jamsil"],
  olympic:["올림픽선수기자촌","Olympic Village","올림픽","Olympic"],
  bangbae_grand_xi:["방배그랑자이","Bangbae Grand Xi","방배","Bangbae"],
};

// Current 0.5.6 entrance scenes. Neither lane widths nor the locations of
// photo-based structures have been surveyed for truck clearance.
export const entrances:Record<string,[string,string]> = {
  onebailey:["서남측 문주 앞 도로 · 사진 기반","Southwest frontage · Photo model"],
  hannam:["주출입구 인근 도로 · 문주 미확인","Main approach · Gate unverified"],
  apgujeong:["차단기 앞 정차 · 닫힘 가정","Barrier stop · Assumed closed"],
  mokdong:["서측 초소와 차단기 · 추정 형상","West booth and arms · Estimated"],
  eunma:["삼성로 정문 인근 · 문주 미확인","Samseong-ro approach · Gate unverified"],
  towerpalace:["북측 상가 하부 · 도면 기반","North underpass · Plan model"],
  jamsil:["송파대로 정문 앞 · 문주 미확인","Songpa-daero approach · Gate unverified"],
  olympic:["양재대로 북측 연결로 · 정문 미확인","Yangjae-daero north · Gate unverified"],
  bangbae_grand_xi:["북측 차량 출입구 · 위치 GIS 추정 · 기둥·차단기·초소 가정 형상","North vehicle gate · GIS-estimated · Assumed pillars, barriers and booth"],
};
