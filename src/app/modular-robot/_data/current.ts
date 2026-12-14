// Baseline for the continuous bed example and legacy panels only.
// The 1.2.6 selected trials and the new display catalogue are independent.
import access from "./v124.json";
import update from "./v125.json";
import dry from "../../../../public/modular-robot/journey/v125/replay.json";

// Vehicle access, catalog geometry and roads are retained by the 1.2.5 release.
const sites=access.sites.map(row=>{
  const record=dry.cases[row.site as keyof typeof dry.cases];
  return {...row,prior_indoor:row.indoor,indoor:record.passed?"BEDROOM_EXIT":"STOPPED",
    crossingSeconds:record.passed?record.rear:null,doorWidthMm:Math.round(record.width*1000),
    block:record.obstruction,clearance_mm:+(record.gap*1000).toFixed(2),
    repositioned:record.shift.some(Boolean),bed_screen:record.passed?row.bed_screen:[]};
});
const current={...access,version:dry.version,sites,bench:dry.bench,loading:update.loading,
  bench_200kg:{...access.bench_200kg,passed:update.bench200},prior_totals:access.totals,
  totals:{...access.totals,bedroom_exit:update.conditions.dry,frames:dry.frames,physics_steps:dry.steps,
    unsupported_steps:Object.values(dry.cases).reduce((sum,c)=>sum+c.unsupportedMs,0)}};

// The rear-crossing timestamp is measured from the start of the physics run.
const crossings=sites.flatMap(row=>row.crossingSeconds===null?[]:[row.crossingSeconds]).sort((a,b)=>a-b);
export const medianCrossing=(crossings[Math.floor((crossings.length-1)/2)]+crossings[Math.floor(crossings.length/2)])/2;
export const crossingCount=crossings.length;

export default current;
