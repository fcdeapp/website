import { getCatalog, getManifest } from '../content';
import type { Catalog } from '../types';
import audit from './eligibility.generated.json';
import { matchesMedicalSection } from './medicalSections';
import { randomScoredSelection, hasSimilarityConflict } from './selection';
import { defaultSettings, type PaperSettings } from './paper';
export type PracticePaper = 'medicine' | 'mdeet';
export const practicePapers = {
  medicine: {title:'의학각론 쿼터모의고사',count:60,detail:'의학각론 · 60문항',settings:{...defaultSettings,course:'medicine',medicalPurpose:'kmle',medicalSection:'specific',title:'대왕고래 의학각론 쿼터모의고사',subject:'의학각론'} as PaperSettings},
  mdeet: {title:'자연과학Ⅱ 모의고사',count:30,detail:'MDEET · 30문항 · 120점',settings:{...defaultSettings,course:'mdeet',science:'2'} as PaperSettings},
};
export async function loadPracticeCatalog(): Promise<Catalog> {
  const [catalog,manifest]=await Promise.all([getCatalog(),getManifest()]);
  if(manifest.fingerprint!==audit.fingerprint){
    // This page's code predates the content on the server (it was opened before a release).
    // Reload once to pick up the matching code; never loop if the two still disagree.
    try{
      const key='com.fcde.daewanggorae.web.v1:reloaded-for:'+manifest.fingerprint;
      if(typeof location!=='undefined' && !sessionStorage.getItem(key)){sessionStorage.setItem(key,'1');location.reload();return new Promise<Catalog>(()=>{});}
    }catch{}
    throw new Error('문항 자료를 확인하고 있습니다. 잠시 후 다시 시도해 주세요.');
  }
  return {...catalog,questions:catalog.questions.filter(q=>!Object.hasOwn(audit.excluded,q.id))};
}
export function practicePool(catalog: Catalog, paper: PracticePaper) {
  return catalog.questions.filter(q=>paper==='medicine' ? q.track!=='mdeet' && q.profile==='kmle' && matchesMedicalSection(q,'specific') : q.track==='mdeet' && q.profile==='mdeet-2');
}
export function createPracticePaper(catalog: Catalog, paper: PracticePaper, random = Math.random): string[] {
  const pool=practicePool(catalog,paper),count=practicePapers[paper].count;
  if(pool.length<count)throw new Error('시험지를 구성할 문항이 충분하지 않습니다.');
  if(paper==='mdeet'){
    const points: Record<string,number>=audit.points;
    const ids=randomScoredSelection(pool.map(q=>({id:q.id,points:points[q.id]})),count,120,random);
    if(ids.length!==count || ids.reduce((sum,id)=>sum+points[id],0)!==120)throw new Error('120점 시험지를 구성하지 못했습니다. 시험지 만들기에서 범위를 확인해 주세요.');
    return ids;
  }
  const ids=randomScoredSelection(pool.map(q=>({id:q.id,points:1})),count,count,random);
  if(ids.length!==count)throw new Error('유사 문항을 제외하면 문항이 부족합니다. 시험지 만들기에서 범위를 넓혀 주세요.');
  return ids;
}
export function validPracticePaper(catalog: Catalog, paper: PracticePaper, ids: unknown): ids is string[] {
  if(!Array.isArray(ids)||ids.length!==practicePapers[paper].count||new Set(ids).size!==ids.length)return false;
  const allowed=new Set(practicePool(catalog,paper).map(q=>q.id));
  if(!ids.every(id=>typeof id==='string'&&allowed.has(id)) || hasSimilarityConflict(ids))return false;
  const points: Record<string,number>=audit.points;
  return paper!=='mdeet'||ids.reduce((sum,id)=>sum+points[id],0)===120;
}
