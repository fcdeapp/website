/** Educational subject grouping; not an official item-level KMLE blueprint. */
export const medicalSections = [
  {id:'all',title:'전체'},
  {id:'general',title:'의학총론'},
  {id:'specific',title:'의학각론'},
  {id:'law',title:'보건의약관계법규'},
] as const;
export type MedicalSection = typeof medicalSections[number]['id'];
export function medicalSectionOf(q: {subjectId?: string; domainId?: string; medicalSection?: string}): Exclude<MedicalSection,'all'> | undefined {
  if(q.medicalSection==='general'||q.medicalSection==='specific'||q.medicalSection==='law') return q.medicalSection;
  if(q.subjectId==='medical-law')return 'law';
  if(/^(01|02|03|04|09|10)-/.test(q.domainId || ''))return 'general';
  if(/^(05|06|07|08)-/.test(q.domainId || ''))return 'specific';
}
export function matchesMedicalSection(q: Parameters<typeof medicalSectionOf>[0], section: MedicalSection='all') {
  return section==='all' || medicalSectionOf(q)===section;
}
export const medicalSectionTitle=(section: MedicalSection='all')=>medicalSections.find(v=>v.id===section)?.title || '전체';
