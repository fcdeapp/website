/* eslint-disable @typescript-eslint/no-require-imports */
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {createRequire}=require('node:module');
const path=require('node:path');
const {test}=require('node:test');
const ts=require('typescript');

const source=path.resolve(__dirname,'../_components/fullMoveTimeline.ts');
const {outputText}=ts.transpileModule(readFileSync(source,'utf8'),{
  compilerOptions:{module:ts.ModuleKind.CommonJS,esModuleInterop:true},
});
const exported={};
new Function('require','exports',outputText)(createRequire(source),exported);
const {evidenceOf,isLiftChapter,unverifiedJoints,chapterAt}=exported;

const actions=['pickupApproach','rigConnect','rigLeft','rigRight','helperRigging','floorLift','bedroom','handoff','window','load','departure','road','approach',
  'lobby','waitLift','board','doors','elevator','exit','corridor','receive','arrival','roomSettle','helperUnrig','roomRelease'];
const route={entryBlocked:false,duration:200,chapters:actions.map((action,i)=>({action,time:i*8}))};

test('the move keeps one clock and says where every stretch comes from',()=>{
  assert.deepEqual(['rigConnect','rigLeft','rigRight','helperRigging','helperUnrig'].map(evidenceOf),Array(5).fill('fastening'));
  assert.deepEqual(['floorLift','bedroom'].map(evidenceOf),['trial','trial']);
  assert.equal(evidenceOf('road'),'map');
  assert.equal(evidenceOf('board'),'illustration');
  assert.deepEqual(actions.filter(isLiftChapter),['waitLift','board','doors','elevator','exit']);
  assert.equal(chapterAt(route.chapters,0).action,'pickupApproach');
  assert.equal(chapterAt(route.chapters,8).action,'rigConnect');
  assert.equal(chapterAt(route.chapters,15.99).action,'rigConnect');
  assert.equal(chapterAt(route.chapters,199).action,'roomRelease');
});

test('every joint between separate trials and illustrations is marked, none inside the fastening record',()=>{
  const joints=unverifiedJoints(route);
  const marked=joints.map(joint=>joint.action);
  for(const action of ['floorLift','handoff','road','arrival','helperUnrig'])assert.ok(marked.includes(action),action);
  for(const action of ['rigConnect','rigLeft','rigRight','helperRigging','bedroom','roomRelease'])assert.ok(!marked.includes(action),action);
  assert.ok(joints.every((joint,i)=>i===0||joint.time>=joints[i-1].time));
  assert.equal(joints.find(joint=>joint.action==='floorLift').from,'fastening');
  assert.equal(joints.find(joint=>joint.action==='helperUnrig').to,'fastening');
  const blocked=unverifiedJoints({...route,entryBlocked:true,chapters:route.chapters.filter(c=>c.action!=='helperUnrig')});
  assert.ok(!blocked.some(joint=>joint.to==='fastening'));
});
