// One scene and one clock carry the whole move. This file only says where each
// stretch comes from and which joints between stretches have no continuous evidence.
export type Chapter={action:string;time:number};
export type MoveRoute={chapters:Chapter[];duration:number;entryBlocked:boolean};
export type Evidence="fastening"|"trial"|"illustration"|"map";
export type Joint={action:string;time:number;from:Evidence;to:Evidence};

const fastening=new Set(["rigConnect","rigLeft","rigRight","helperRigging","helperUnrig"]);
const trials=new Set(["floorLift","bedroom"]);
const maps=new Set(["originTerrain","road","destinationTerrain"]);
const lifts=new Set(["waitLift","board","doors","elevator","exit"]);

export function evidenceOf(action:string):Evidence {
  return fastening.has(action)?"fastening":trials.has(action)?"trial":maps.has(action)?"map":"illustration";
}
export const isLiftChapter=(action:string)=>lifts.has(action);

// Every change of source is a joint. The physics never ran across one of them.
export function unverifiedJoints({chapters,entryBlocked}:MoveRoute):Joint[] {
  const joints:Joint[]=[];
  for(let i=1;i<chapters.length;i++) {
    const from=evidenceOf(chapters[i-1].action),to=evidenceOf(chapters[i].action);
    if(chapters[i-1].action==="pickupApproach"||chapters[i].action==="roomRelease")continue;
    if(from!==to||chapters[i].action==="handoff"||chapters[i].action==="arrival")joints.push({...chapters[i],from,to});
  }
  return entryBlocked?joints.filter(joint=>joint.to!=="fastening"):joints;
}

export function chapterAt(chapters:Chapter[],time:number) {
  return chapters.reduce<Chapter|undefined>((found,chapter)=>chapter.time<=time+1e-6?chapter:found,undefined)??chapters[0];
}
