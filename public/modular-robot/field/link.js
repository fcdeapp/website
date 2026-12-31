// Same item-tracking contract as the mobile Deulso app. These are the only
// allowed server actions. No hardware, images, building lookup or AI requests.
const root='https://kr.fcde.app/api/deulso/v1/move';
const schema='item_tracking_v1';
const idPattern=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const secretPattern=/^[A-Za-z0-9_-]{43}$/;
const units=['packing','secured','moving_to_staging','staged','loaded','in_transit','arrived','unloaded','placed'];
const trips=['staging','requested','truck_at_origin','in_transit','at_destination','completed'];
const controls=['active','paused','stopped'];
const kinds={BOX_M:'box',BOX_L:'box',38:'washer',42:'washer',34:'refrigerator',57:'wardrobe',63:'other',
  89:'other',76:'desk',50:'tv',47:'tv',10:'mattress',3:'bed_frame'};
const categories={chairs:'chair',desks:'desk',beds:'bed_frame',mattresses:'mattress',tv:'tv',fridges:'refrigerator',
  laundry:'washer',wardrobes:'wardrobe',sofas:'sofa',pianos:'piano'};
export function lineItem(load){
  const box=load.id==='BOX_M'?6:load.id==='BOX_L'?2:1;
  const [l,w,h]=load.size.map(x=>Math.round(x*1000)/10);
  return {kind:kinds[load.id]||categories[load.group]||'other',quantity:box,weightKg:load.kg/box,lengthCm:box===6?l/2:l,widthCm:w,heightCm:box===6?h/3:box===2?h/2:h};
}
function check(s,id){
  const safe=s?.safety,f=s?.workflowState;
  if(!idPattern.test(id)||s?.sessionId!==id||s.mode!=='simulation_only'||s.workflow!==schema||
    safe?.actualDispatch!==false||safe?.paymentEnabled!==false||safe?.physicalControl!==false||
    safe?.actualRouteAuthorized!==false||safe?.photosAuthorizeMovement!==false||
    safe?.evidenceIsCustomerLocalOnly!==true||!trips.includes(f?.trip)||!controls.includes(f?.control?.state)||
    !Array.isArray(f?.units)||f.units.length>6||!f.units.every((u,i)=>u?.itemIndex===0&&u?.unitIndex===i&&units.includes(u?.status)))
    throw Error('invalid_response');
}
function summary(s){
  const f=s.workflowState,u=f.units,g=f.staging;
  // Checkout is one step. A dropped verification response must not enable a run
  // with unchecked access or partially secured freight.
  const confirmed=s.checkout?.confirmed===true&&s.pairing?.simulated===true&&s.pairing?.physicalControl===false&&
    g?.managementApproved===true&&g?.commonAreasClear===true&&g?.packingReviewAcknowledged===true&&
    u.length>0&&u.every(q=>q.status!=='packing');
  return {trip:f.trip,control:f.control.state,unit:u[0]?.status??'packing',kind:u[0]?.kind,count:u.length,
    confirmed,estimate:s.quote?[s.quote.lowPriceKrw,s.quote.highPriceKrw]:null,
    review:!!s.inventory?.reviewRequired,distance:s.quote?.distanceKm??null,expires:s.expiresAt,
    robot:s.pairing?.robotId?.slice(-4),kg:s.inventory?.estimatedWeightKg};
}
export function mobile(raw){
  if(typeof raw!=='string'||raw.length>190)throw Error('invalid_ticket');
  const [format,at,id,token,...rest]=raw.split('|');
  if(format!=='DEULSO-SIM-1'||rest.length||!idPattern.test(id)||!secretPattern.test(token)||
     !/^\d{13}$/.test(at)||Math.abs(Date.now()-Number(at))>120000)throw Error('invalid_ticket');
  const c=new Session({id,token});
  return {read:()=>c.read(),control:v=>c.control(v),close:()=>c.close()};
}
export class Session{
  #token;#id;#pair;#abort;#snapshot;#busy=Promise.resolve();#closed=false;#mobile=false;
  constructor(pair){
    if(pair){this.#id=pair.id;this.#token=pair.token;this.#mobile=true}
  }
  log=[];
  get state(){return this.#snapshot?summary(this.#snapshot):null}
  close(){
    this.#closed=true;this.#abort?.abort();this.#pair=null;this.#id=null;this.#token=null;this.#snapshot=null;
  }
  ticket(){
    if(this.#mobile||!this.#token||!this.state?.confirmed||this.state.control==='stopped'||this.state.trip==='completed')throw Error('not_paired');
    // Deliberately NOT a URL. Only the in-app reader or the local browser
    // scanner may consume this short-lived handoff, never a remote QR service.
    return ['DEULSO-SIM-1',Date.now(),this.#id,this.#token].join('|');
  }
  async #send(path,body,setup=false){
    if(this.#closed)throw Error('closed');
    const abort=this.#abort=new AbortController();
    const timeout=setTimeout(()=>abort.abort(),4200);
    const t=performance.now();
    const headers={Accept:'application/json'};
    if(!setup)headers.Authorization='Bearer '+this.#token;
    if(body)headers['Content-Type']='application/json';
    const record={path:path||'/state',ms:0,status:0};
    const url=setup?root+path:root+'/sessions/'+this.#id+path;
    try{
      const res=await fetch(url,{method:body?'POST':'GET',credentials:'omit',cache:'no-store',redirect:'error',
        referrerPolicy:'no-referrer',signal:abort.signal,headers,body:body?JSON.stringify(body):undefined});
      if(res.url&&res.url!==url)throw Error('invalid_response');
      record.status=res.status;
      const s=await res.json();
      if(this.#closed)throw Error('closed');
      if(!res.ok)throw Error(/^[a-z_]{3,50}$/.test(s?.code)?s.code:'network');
      if(s?.mode!=='simulation_only')throw Error('invalid_response');
      if(path==='/status'){
        if(!s.enabled||s.itemTrackingWorkflow!==schema)throw Error('disabled');
        return;
      }
      if(setup){
        if(!secretPattern.test(s.sessionToken)||!/^SIM-[A-F0-9]{16}$/.test(s.demoPairing?.robotId)||
           !/^\d{6}$/.test(s.demoPairing?.pairingCode))throw Error('invalid_response');
        this.#id=s.sessionId;this.#token=s.sessionToken;
        this.#pair={robotId:s.demoPairing.robotId,pairingCode:s.demoPairing.pairingCode};
      }
      check(s,this.#id);
      delete s.demoPairing;delete s.sessionToken;
      this.#snapshot=s;
      return this.state;
    }catch(e){
      if(e instanceof TypeError||e.name==='AbortError'||e.name==='SyntaxError')throw Error('network');
      throw e;
    }finally{
      clearTimeout(timeout);
      record.ms=Math.round(performance.now()-t);
      this.log.push(record);
      if(this.log.length>2400)this.log.shift();
    }
  }
  #run(f){
    const next=this.#busy.then(f);
    this.#busy=next.catch(()=>{});
    return next;
  }
  read(){return this.#run(()=>this.#send(''))}
  control(action){
    if(!['pause','resume','stop'].includes(action))throw Error('invalid_action');
    return this.#run(()=>this.#send('/control',action==='resume'?{action,areaConfirmed:true}:{action,reason:'other'}));
  }
  create(load,meters){
    if(this.#token||!Number.isFinite(meters)||meters<=0||meters>150000)throw Error('invalid_request');
    return this.#run(async()=>{
      if(lineItem(load).kind==='piano')throw Error('excluded');
      await this.#send('/status',undefined,true);
      await this.#send('/sessions',{workflow:schema},true);
      await this.#send('/scan',{source:'manual',items:[lineItem(load)]});
      return this.#send('/quote',{distanceKm:Math.round(meters)/1000});
    });
  }
  confirm(){
    return this.#run(async()=>{
      if(this.#mobile||!this.#snapshot?.quote||this.state.review)throw Error('manual_review_required');
      if(!this.#snapshot.packing?.confirmed)await this.#send('/packing',{confirmed:true});
      if(!this.#snapshot.pairing)await this.#send('/pairing',this.#pair);
      if(!this.#snapshot.pairing?.simulated||this.#snapshot.pairing.physicalControl!==false)throw Error('invalid_response');
      this.#pair=null;
      // Roles for the user's simulated checklist only. No media is collected.
      const roles=this.state.kind==='box'?['packed','staging']:['packed','strap','staging'];
      if(!this.#snapshot.checkout?.confirmed)await this.#send('/checkout',{confirmed:true,photos:roles.map(role=>({role}))});
      await this.#send('/staging',{managementApproved:true,commonAreasClear:true,packingReviewAcknowledged:true});
      await this.#units('packing');
      if(!this.state.confirmed)throw Error('invalid_response');
      return this.state;
    });
  }
  async #units(expected){
    const i=units.indexOf(expected);
    const flow=this.#snapshot.workflowState;
    for(const u of flow.units){
      if(units.indexOf(u.status)>i)continue;
      if(u.status!==expected)throw Error('stale_unit_state');
      const ref={itemIndex:u.itemIndex,unitIndex:u.unitIndex};
      if(!i)await this.#send('/units/verify',{...ref,confirmed:true});
      else await this.#send('/units/advance',{...ref,expectedStatus:expected});
      if(this.#snapshot.workflowState.units[u.unitIndex].status!==units[i+1])throw Error('stale_unit_state');
    }
  }
  checkpoint(key){
    return this.#run(async()=>{
      if(this.#mobile)throw Error('invalid_action');
      // Re-read first. A lost response must not advance a unit or truck twice.
      const status=await this.#send('');
      if(status.control!=='active')return status;
      const advance=async trip=>{
        if(this.state.trip===trip)await this.#send('/dispatch/advance',{expectedTrip:trip});
      };
      switch(key){
        case 'start':await this.#units('secured');break;
        case 'staged':await this.#units('moving_to_staging');break;
        case 'truck':
          if(this.state.trip==='staging')await this.#send('/dispatch',{lotsReady:true});
          await advance('requested');break;
        case 'loaded':await this.#units('staged');await advance('truck_at_origin');break;
        case 'arrived':await advance('in_transit');break;
        case 'unloaded':await this.#units('arrived');break;
        case 'placed':await this.#units('unloaded');await advance('at_destination');break;
        default:throw Error('invalid_action');
      }
      const expected={start:['staging','moving_to_staging'],staged:['staging','staged'],truck:['truck_at_origin','staged'],
        loaded:['in_transit','in_transit'],arrived:['at_destination','arrived'],unloaded:['at_destination','unloaded'],placed:['completed','placed']}[key];
      if(this.state.trip!==expected[0]||!this.#snapshot.workflowState.units.every(u=>u.status===expected[1]))throw Error('stale_trip_state');
      return this.state;
    });
  }
}
