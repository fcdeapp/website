import * as T from './three.module.min.js';
import {equipmentMaterial} from './surfaces.js';

// Source keys refer to the 0.5.6 archives pinned by sources_v126.json.
// Translate the last *horizontal* point before vertical travel to (0,0)
// and rotate the incoming boarding leg onto +Y. These are representative
// paths, not as-built geometry. Vehicle and equipment joins are illustrative.
export function landingPlan(site,x,y) {
  let bay,door,across=false,heading=1,grade=0;
  switch(site) {
    case 'onebailey': // g8 path_107_505.csv rows 21–25 and trip_collision_boxes.csv
      // Row 24 is the landing. The vertical segment begins at row 25.
      bay=[51.0312,25.68774]; door=[2.03,-2.8]; across=true; heading=-1; break;
    case 'towerpalace': // g6 representative_paths.json A_B5_garage--A_F59_inside
      // Preserve both garage legs (2.7 + 5 m). Move the turn back from
      // 2.385 to 3.62 m to clear this illustrative car's projecting jamb.
      bay=[-7.7,-3.62]; door=[-5,-3.62]; across=true; break;
    case 'apgujeong': // g4 CARRY_D10_C01 (unverified), D10_C01_ENTRY (closed)
      bay=[4.441,-23.039]; door=[-.00762,-8.50236]; break;
    case 'eunma': // g9 segments_local.json R_B01L1_F05
      bay=[-44.877,26.831]; door=[0,-3.27]; heading=-1; grade=-.754795; break;
    default: // No continuous lobby geometry. Illustrate a recessed lift off the vestibule.
      bay=[7.2,-13.1]; door=[7.2,-9];
  }
  const absolute=([u,v])=>[x+u,y+v];
  return {site,x,y,bay:absolute(bay),door:absolute(door),across,heading,grade};
}

// Hold short of an unresolved obstacle. Never replay a loaded crossing
// through a closed facade or vertically through the missing support surface.
function handoff(go,action,pose) {
  go(action,1.5,{showLoad:0});
  go(action,2.1,pose);
  go(action,1.5,{showLoad:1});
}

export function walkToLift(go,plan) {
  const {site,x,y,door:[dx,dy]}=plan;
  const pivot=y-3.62;
  if(site==='onebailey'){
    go('walkway',2,{rear:0,range:11,angle:.95,elevation:.12});
    go('walkway',11,{y:dy,range:14,angle:.68});
    go('lobbyTurn',2.1,{yaw:0,angle:-.84});
    go('walkway',17,{x:x+4.1,angle:-1.17,range:10});
    go('entrance',4.2,{x,angle:-1.91,range:8.6});
    go('lobby',2.1,{yaw:90,angle:-1.57});
  }else if(site==='towerpalace'){
    go('walkway',2.15,{yaw:0,rear:0,angle:-1.92,range:10.3,elevation:.16});
    go('entrance',1.2,{portal:1,angle:-1.35,range:8.5});
    go('entrance',3.9,{x:dx+1.85,angle:-1.02});
    go('lobby',2.65,{x,portal:0,angle:-1.17});
    go('lobbyTurn',2.1,{yaw:90,angle:-1.38});
  }else if(site==='eunma'){
    // Simplified 320-point outdoor proxy. Stop a load radius short of
    // unresolved_entry_level. After the handoff the entry is fixed open.
    go('walkway',1.95,{rear:0,x:x-44.917,y:y+25.182,angle:.91,range:11,elevation:.12});
    go('lobbyTurn',1.2,{yaw:-67.56,angle:.48});
    go('walkway',7.2,{x:x-38.384,y:y+9.358,angle:-.38,range:14});
    go('lobbyTurn',1,{yaw:-50.19});
    go('walkway',7.2,{x:x-27.607,y:y-3.573,angle:-1.26});
    go('lobbyTurn',1.6,{x:x-27.107,y:y-3.855,yaw:-2.14});
    go('walkway',10.5,{x:x-2.36,y:y-4.782,range:9,angle:-.78});
    handoff(go,'levelGap',{x,y:y-4.87,z:0,yaw:90,angle:-.53});
    go('entrance',1.65,{y:pivot,angle:-.33});
    go('lobby',1.25,{doors:1,angle:-.58});
    go('lobby',1.65,{y:y-2.13,angle:-.72});
  }else if(site==='apgujeong'){
    go('walkway',1.65,{yaw:108.2,rear:0,angle:-1.68,range:10,elevation:.14});
    go('walkway',6.9,{x:x+.3,y:dy-1.93,angle:-.9});
    go('walkway',1.1,{yaw:90,angle:-.65,range:8.7});
    handoff(go,'entryGap',{x:dx,y:dy+2,angle:-.29});
    go('lobby',3.1,{x:x-.15,y:pivot,angle:-.84});
    go('lobby',1.2,{x,angle:-1.1});
  }else{
    go('walkway',3.5,{x:dx,y:dy-2.2,rear:0,range:9,angle:-.92,elevation:.1});
    go('entrance',1.2,{portal:1,angle:-.52,range:8.5});
    go('entrance',3.65,{y:dy+1.9,angle:-.3});
    go('lobby',2.7,{y:pivot,portal:0,angle:-.84,range:10});
    go('lobbyTurn',2.05,{yaw:0,angle:-1.18});
    go('lobby',5.45,{x,angle:-1.7,range:10.6});
    go('lobbyTurn',2.05,{yaw:90,angle:-1.99});
  }
  go('waitLift',1.45,{doors:1,angle:-1.28,range:8.2,elevation:.04});
}

// Use a separate material for the camera cutaway on the lobby walls.
export function buildLobby(view,unit,block,colors,plan) {
  const {x,y,site,door:[dx,dy],bay:[bx,by],across,heading,grade}=plan;
  const foyer=unit(),entry=unit();
  entry.name='residential-entrance';
  entry.position.set(dx,dy,0);
  if(across)entry.rotation.z=-Math.PI/2;
  const metal='lift-trim',wall='foyer-wall';
  const finish=equipmentMaterial('#d0dad7');
  finish.clippingPlanes=[view.cut];
  finish.clipShadows=true;
  colors.set(wall,finish);
  colors.set('door-glass',new T.MeshPhysicalMaterial({
    name:'lobby-glass',color:'#a2bcc2',roughness:.13,clearcoat:1,opacity:.3,
    transparent:true,depthWrite:false,side:T.FrontSide,envMapIntensity:1.6,
  }));
  const bailey=site==='onebailey',eunma=site==='eunma',closed=site==='apgujeong';
  const left=bailey?x-2.1:Math.min(x-2.25,dx);
  const right=bailey?dx:Math.max(dx+2.25,x+2.25);
  const rear=y-1.39,front=bailey?dy-1.53:across?dy-2.22:dy;
  const width=right-left,depth=rear-front;
  block(foyer,[width,depth,.12],[(right+left)/2,(front+rear)/2,-.06],'landing');
  if(grade<0) {
    // Support the raised interior continuously down to the exterior grade.
    const h=-grade-.12;
    block(foyer,[width,depth+2.78,h],[(right+left)/2,(front+rear)/2+1.39,grade+h/2],'#bac7c6');
    block(foyer,[width,2.78,.12],[(right+left)/2,rear+1.39,-.06],'landing');
  }
  for(const [a,b] of [[left,x-1.22],[x+1.22,right]]) {
    block(foyer,[b-a,.16,2.64],[(a+b)/2,rear+.08,1.32],wall);
    block(foyer,[b-a,.03,.13],[(a+b)/2,rear-.015,.065],metal);
  }
  if(!across||bailey) {
    block(foyer,[.15,depth,2.64],[left-.075,front+depth/2,1.32],wall);
    if(dx-left>2.26&&!bailey)block(foyer,[dx-left-2.25,.16,2.64],[(dx-2.25+left)/2,dy,1.32],wall);
  }
  if(across)block(foyer,[width,.15,2.64],[(right+left)/2,front-.075,1.32],wall);
  if(!bailey)block(foyer,[.15,depth,2.64],[right+.075,front+depth/2,1.32],wall);
  block(foyer,[.15,.04,.38],[x+1.46,rear-.021,1.13],metal);
  for(const sign of [-1,1])block(foyer,[.072,.012,.072],[x+1.46,rear-.047,1.13+sign*.068],'#344956');
  block(foyer,[7,15,.025],[bx,by-heading*8.94,grade-.0175],'#8e9a9d');
  for(const s of [-1,1])block(foyer,[.085,14,.004],[bx+s*1.95,by-heading*8.8,grade-.003],'#f2e7bd');
  if(bailey) {
    // trip.py: two B2 aisles, columns on one side, open post-and-beam entry.
    block(foyer,[3,by-dy+1.4,.025],[bx,(by+dy-1.4)/2,-.0175],'#bac7c6');
    block(foyer,[bx-dx-1.5,2.8,.025],[(dx+bx-1.5)/2,dy,-.0175],'#bac7c6');
    for(const s of [-1,1]){
      block(foyer,[.15,.68,2.35],[dx,dy+s*1.08,1.175],metal);
      block(foyer,[.06,by-dy,.004],[bx+s*1.46,(by+dy)/2,-.003],'#f2e7bd');
      block(foyer,[bx-dx-1.5,.06,.004],[(dx+bx-1.5)/2,dy+s*1.36,-.003],'#f2e7bd');
    }
    block(entry,[2.78,.16,.2],[0,0,2.32],metal);
    const stripe=equipmentMaterial('#f2e7bd');
    stripe.clippingPlanes=[view.cut];
    stripe.clipShadows=true;
    colors.set('column-band',stripe);
    for(const offset of [5,14,23,32,41,47]) {
      block(foyer,[.59,.59,3.3],[x+offset,dy-2.57,1.65],wall);
      block(foyer,[.603,.603,.34],[x+offset,dy-2.57,1.17],'column-band');
    }
    return ()=>{};
  }
  // The Eunma proxy holds its entry open at 90 degrees. Apgujeong's
  // reference instead has a fixed central bar and no traversable aperture.
  const half=eunma ? .65 : closed ? .845 : across ? .7 : 1.06;
  const height=eunma?2.1:closed?2.105:across?2.15:2.36;
  const span=2.25-half;
  for(const s of [-1,1]) {
    block(entry,[span,.16,2.64],[s*(half+span/2),0,1.32],wall);
    block(entry,[.06,.21,height],[s*(half+.03),0,height/2],metal);
  }
  block(entry,[2*half,.18,2.64-height],[0,0,(height+2.64)/2],metal);
  block(entry,[2*half,.17,.006],[0,0,.003],metal);
  function panel(parent,w,h) {
    const pane=block(parent,[w-.046,.018,h-.11],[0,0,h/2],'door-glass');
    pane.castShadow=false;
    for(const s of [-1,1]) {
      block(parent,[.023,.056,h],[s*(w-.023)/2,0,h/2],metal);
      block(parent,[w-.046,.056,.055],[0,0,(h+s*(h-.055))/2],metal);
    }
    block(parent,[w-.046,.022,.036],[0,0,1.12],'#a6bab7');
  }
  if(eunma) {
    block(foyer,[1.42,2.98,-grade],[x,dy-1.49,grade/2],'landing');
    const hinged=new T.Group();
    entry.add(hinged);
    hinged.rotation.z=Math.PI/2;
    hinged.position.set(-half,half,0);
    panel(hinged,2*half,height);
    return ()=>{};
  }
  const leaves=[-1,1].map(sign=>{
    const leaf=new T.Group();
    entry.add(leaf);
    panel(leaf,half,height);
    return {sign,leaf};
  });
  // The open leaves run along the exterior of the jambs, never inside a wall.
  return fraction=>{
    for(const {sign,leaf} of leaves)leaf.position.set(sign*half*(.5+fraction),closed?0:-.14,0);
  };
}
