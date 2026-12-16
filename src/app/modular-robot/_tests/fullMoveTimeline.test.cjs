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
const {fullMoveTimeline,moveFixture,moveFixturePhase}=exported;

const route={entryBlocked:false,duration:150,chapters:[
  {time:0,action:'pickupApproach'},{time:2.6,action:'helperRigging'},{time:8,action:'floorLift'},
  {time:38,action:'road'},{time:140,action:'roomSettle'},{time:146,action:'helperUnrig'},{time:148,action:'roomRelease'},
]};
const fixtureAt=phase=>moveFixture.checkpoints.find(entry=>entry.phase===phase).time;

test('one move clock plays the recorded assembly, local route clock and supported release',()=>{
  const move=fullMoveTimeline(route);
  assert.equal(moveFixture.id,'f003_compact_cabin_cycle');
  const lift=fixtureAt('FLOOR_LIFT');
  const release=fixtureAt('SLACKEN_STRAPS_ON_SUPPORT');
  assert.deepEqual(move.chapters.slice(0,4).map(({action})=>action),['rigConnect','rigLeft','rigRight','floorLift']);
  assert.equal(move.clocks(lift-.01).segment,'fastening');
  assert.equal(moveFixturePhase(move.clocks(fixtureAt('LOCK_STRAP_RIGHT')).fixtureTime),'LOCK_STRAP_RIGHT');
  assert.deepEqual(move.clocks(lift),{segment:'route',fixtureTime:undefined,routeTime:8});
  assert.equal(move.clocks(move.toMove(40)).routeTime,40);
  const arrival=move.chapters.find(({action})=>action==='rigRelease').time;
  assert.deepEqual(move.clocks(arrival),{segment:'release',fixtureTime:release,routeTime:146});
  assert.equal(moveFixturePhase(move.clocks(move.duration).fixtureTime),'COMPACT_CYCLE_COMPLETE');
  assert.equal(move.clocks(move.chapters[1].time).segment,'fastening');
});

test('a blocked destination retains its route outcome without a supported release recording',()=>{
  const move=fullMoveTimeline({...route,entryBlocked:true});
  assert.ok(!move.chapters.some(({action})=>action==='rigRelease'));
  assert.deepEqual(move.clocks(move.duration),{segment:'route',fixtureTime:undefined,routeTime:route.duration});
});
