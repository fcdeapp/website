import trials from "../_data/v1217.json";

export const moveFixture=trials.rows.find(row=>row.id==="f003_compact_cabin_cycle")!;

type Chapter={action:string;time:number};
type MoveRoute={chapters:Chapter[];duration:number;entryBlocked:boolean};
type Window={start:number;end:number};

function checkpoint(phase:string){
  const entry=moveFixture.checkpoints.find(entry=>entry.phase===phase);
  if(!entry)throw Error(`Missing move fixture checkpoint ${phase}`);
  return entry.time;
}

const fixtureStart=checkpoint("FLOOR_REST");
const fixtureLift=checkpoint("FLOOR_LIFT");
const fixtureRelease={start:checkpoint("SLACKEN_STRAPS_ON_SUPPORT"),end:moveFixture.checkpoints.at(-1)!.time};

export function fullMoveTimeline(route:MoveRoute){
  const preparation=fixtureLift-fixtureStart;
  const routeStart=route.chapters.find(chapter=>chapter.action==="floorLift")?.time??0;
  const assistRelease=route.chapters.find(chapter=>chapter.action==="helperUnrig");
  const release:Window|undefined=!route.entryBlocked&&assistRelease&&route.chapters.some(chapter=>chapter.action==="roomRelease")?fixtureRelease:undefined;
  const routeEnd=release&&assistRelease?assistRelease.time:route.duration;
  const offset=preparation-routeStart;
  const destination=routeEnd+offset;
  const duration=destination+(release?release.end-release.start:0);
  const chapters:Chapter[]=[
    {action:"rigConnect",time:0},
    {action:"rigLeft",time:checkpoint("APPROACH_STRAP_LEFT")-fixtureStart},
    {action:"rigRight",time:checkpoint("APPROACH_STRAP_RIGHT")-fixtureStart},
    ...route.chapters.filter(chapter=>chapter.time>=routeStart&&(release?chapter.time<routeEnd:chapter.time<=routeEnd))
      .map(chapter=>({...chapter,time:chapter.time+offset})),
  ];
  if(release)chapters.push({action:"rigRelease",time:destination});

  function clocks(time:number){
    const routeTime=Math.min(routeEnd,Math.max(routeStart,time-offset));
    if(time<preparation)return {segment:"fastening",fixtureTime:fixtureStart+Math.max(time,0),routeTime} as const;
    if(release&&time>=destination)return {segment:"release",fixtureTime:time>=duration?release.end:release.start+(time-destination),routeTime} as const;
    return {segment:"route",fixtureTime:undefined,routeTime} as const;
  }
  return {chapters,duration,offset,clocks,toMove:(routeTime:number)=>Math.min(routeEnd,Math.max(routeStart,routeTime))+offset};
}

export const moveFixturePhase=(time:number)=>moveFixture.checkpoints.reduce<string|undefined>((phase,entry)=>entry.time<=time?entry.phase:phase,undefined);
