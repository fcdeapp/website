// SI units. Cargo and fixture sizes are separate from the flight and site records.
// The bed pair is independent of the ten furniture records in items.json.
export const bedSet={id:3,code:'F003+F010',ko:'침대 세트',en:'Bed set',mode:'U',sku:'605.063.94',
  mm:[1560,2070,510],kg:68.96,origin:[780,1035,135],frameHeight:270,component:'705.699.89',massSource:'catalog_v124_pair'};
export const TOP=12.44, BAY=2.25, BERTH=-2.52, REAR=-5.97, ROOM=6.94;
export const REST=.166, CARRY=.1855, SKIN=.012, PAD=.006, DOOR=1.04, HEADER=2.32;
export const MID=3.08, MARGIN=.025, STAGE_GAP=.075;

export const PARK=1.414, TRAY_HALF=1.405, SILL_DROP=.020, RACK=1.578;
export const truckIDs=['01_porter2_high','02_bongo3_lift','03_mighty_24_high','04_mighty_34_high','05_megatruck_5_wing'];
// Lower edge above deck from the model's deployed rear geometry over the cargo corridor.
// Tests recompute this table using individual part draw ranges, not whole shared buffers.
export const roof=[1.734,1.744,1.915,2.015,2.315];
export function packageSize(product){
  if(!product||!Array.isArray(product.mm)||product.mm.length!==3||
     !product.mm.every(v=>Number.isFinite(v)&&v>0)||!(product.kg>0&&product.kg<=200))throw Error('Invalid product measurements');
  const [u,v,h]=product.mm.map(x=>x/1000);
  const mattress=[3,10].includes(product.id),bookcase=product.id===89;
  const turn=v>u;
  const along=turn?v:u, across=turn?u:v;
  const length=bookcase?h:along,width=mattress?h:across,height=mattress?across:bookcase?along:h;
  // Preserve the previous R2 test envelope and vehicle exclusions. The extra
  // headroom is a conservative clearance reserve after removing the tilt and
  // threading hardware. It is not the thickness of a manual belt.
  const wrap=mattress?.100:.056;
  const x=Math.max(1.04,length+.07),y=Math.max(.668,width+.116),z=CARRY+height+wrap;
  const required=Math.max(z,RACK)+STAGE_GAP+MARGIN;
  return {id:product.id,along,across,h,turn,roll:mattress,pitch:bookcase,x,y,z,length,width,height,wrap,
    minimumTruck:roof.findIndex(r=>r>=required),required};
}

export function liftFit(dims,lift){
  const [w,d,h]=lift.car,[dw,dh]=lift.door;
  const gaps={sides:(w-dims.y)/2,depth:(d-dims.x)/2,ceiling:h-dims.z,jamb:(dw-dims.y)/2,lintel:dh-dims.z};
  const margin=Math.min(...Object.values(gaps));
  if(!Number.isFinite(margin))throw Error('Incomplete car dimensions');
  return {lift,gaps,margin,method:margin+1e-8>=MARGIN?'lift':'window'};
}


// Vehicle 02 presents an OEM powered gate across the column path.
// Opening the doors alone does not clear it. No modification is assumed.
export const truckFits=(d,i)=>Number.isInteger(i)&&i!==1&&roof[i]>=d.required;
