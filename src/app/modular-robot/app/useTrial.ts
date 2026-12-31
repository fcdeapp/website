import {useCallback,useEffect,useRef,useState} from "react";
import {moduleAt,sites,folder,download,type AppSession,type Order,type Frame,type Plan,type SiteData,type Change} from "./contract";
export function useTrial(message:(s:string)=>void){
  const [frame,display]=useState<Frame|null>(null),[speed,pace]=useState(4),[loading,boot]=useState(false);
  const [order,update]=useState<Order|null>(null),[working,wait]=useState(false),[problem,notify]=useState("");
  const [paired,pair]=useState(false);
  const worker=useRef<Worker|null>(null),session=useRef<AppSession|null>(null),busy=useRef(false);
  const live=useRef<Frame|null>(null),checkpoint=useRef("");
  const stopping=useRef(false);
  const post=useCallback((q:object)=>worker.current?.postMessage(q),[]);
  const report=useCallback((o:Order)=>{
    update(o);
    if(o.confirmed)post({type:"remote",value:o.control});
    if(o.control==="stopped")pair(false);
  },[post]);
  const acknowledge=useCallback(async(key:string)=>{
    const app=session.current;
    if(!app||busy.current)return;
    busy.current=true;
    try{
      const response=await app.checkpoint(key);
      if(session.current!==app)return;
      report(response);
      if(response.control==="active"){
        notify("");checkpoint.current="";
        post({type:"action",action:"ack"});
      }
    }catch(e){
      if(session.current===app){notify((e as Error).message);post({type:"action",action:"lost"})}
    }finally{if(session.current===app)busy.current=false}
  },[report,post]);
  const release=useCallback(()=>{
    worker.current?.terminate();worker.current=null;session.current?.close();session.current=null;
    checkpoint.current="";busy.current=false;live.current=null;stopping.current=false;
  },[]);
  useEffect(()=>()=>release(),[release]);
  useEffect(()=>{
    let reading=false;
    const sync=async()=>{
      const app=session.current;
      if(!app||working||reading||busy.current||!app.state?.confirmed||live.current?.result||document.hidden)return;
      reading=true;
      try{
        const o=await app.read();
        if(session.current!==app)return;
        report(o);
        if(!checkpoint.current)notify("");
        else if(o.control==="active"&&!problem)void acknowledge(checkpoint.current);
      }catch(e){if(session.current===app){notify((e as Error).message);post({type:"action",action:"lost"})}}
      finally{reading=false}
    };
    const guard=()=>{
      if(document.hidden&&worker.current&&!live.current?.result)post({type:"pause",value:true});
      else if(!document.hidden)void sync();
    };
    const id=setInterval(sync,1500);
    document.addEventListener("visibilitychange",guard);
    return ()=>{clearInterval(id);document.removeEventListener("visibilitychange",guard)};
  },[working,problem,post,report,acknowledge]);
  function reset(){
    release();display(null);update(null);boot(false);wait(false);notify("");pair(false);
  }
  async function quote(plan:Plan){
    if(working||worker.current||plan.mode!=="full")return;
    reset();wait(true);
    try{
      const {Session}=await moduleAt("link");
      const app:AppSession=new Session();session.current=app;
      const r=await fetch("/modular-robot/journey/v127/seoul.json");
      const distance=(await r.json()).routes[plan.from+"__"+plan.to]?.m;
      const o=await app.create(plan.load,distance);
      if(session.current===app)report(o);
    }catch(e){notify((e as Error).message)}
    finally{wait(false)}
  }
  async function confirm(){
    const app=session.current;
    if(!app||working)return;
    wait(true);
    try{const o=await app.confirm();if(app===session.current){report(o);notify("")}}
    catch(e){notify((e as Error).message)}
    finally{wait(false)}
  }
  function run(plan:Plan,from:SiteData,to:SiteData){
    if(loading||worker.current||working)return;
    if(plan.linked&&(!order?.confirmed||order.control!=="active"))return;
    boot(true);message("");
    const w=worker.current=new Worker(folder+"worker.js",{type:"module"});
    function failed(code:string){
      if(worker.current!==w)return;
      boot(false);message(code);w.terminate();worker.current=null;
      if(live.current)display({...live.current,result:"failed"});
      if(!stopping.current&&session.current?.state?.confirmed)void control("stop");
    }
    w.onerror=()=>failed("failed");
    w.onmessage=({data})=>{
      if(worker.current!==w)return;
      if(data.type==="report"){
        download({...data.data,siteChecksums:{from:sites[plan.from].sha,to:sites[plan.to].sha},requests:session.current?.log??[]},"deulso-"+plan.from+"-"+plan.to+"-"+plan.seed+"-"+data.data.track.length);
        return;
      }
      if(data.type==="warning"){message(data.message);return}
      if(data.type==="error"){failed(data.message);return}
      const f=data as Frame;
      const finished=!!f.result&&!live.current?.result;
      live.current=f;display(f);boot(false);
      if(f.checkpoint&&checkpoint.current!==f.checkpoint&&!f.result){
        checkpoint.current=f.checkpoint;void acknowledge(f.checkpoint);
      }
      if(finished&&!stopping.current&&f.result!=="done"&&session.current&&session.current.state?.control!=="stopped")void control("stop");
    };
    w.postMessage({type:"start",from,to,config:plan,speed});
  }
  async function control(action:"pause"|"resume"|"stop"){
    const app=session.current;
    if(action==="stop"){
      if(stopping.current)return;
      stopping.current=true;post({type:"action",action:"stop"});
    }
    if(!app)return;
    if(action==="pause")post({type:"action",action:"pause"});
    wait(true);
    try{const response=await app.control(action);if(session.current===app){report(response);notify("")}}
    catch(e){
      if(app===session.current){
        if(action==="stop")stopping.current=false;
        notify((e as Error).message);post({type:"action",action:"lost"});
      }
    }
    finally{if(app===session.current)wait(false)}
  }
  function retry(){if(live.current?.result&&live.current.result!=="done")void control("stop");else if(checkpoint.current)void acknowledge(checkpoint.current);else notify("")}
  function setSpeed(value:number){pace(value);post({type:"speed",value})}
  function edit(change:Change){post({type:"edit",change})}
  return {frame,order,working,problem,loading,speed,setSpeed,session,paired,pair,quote,confirm,
    run,reset,post,edit,control,retry,save:()=>post({type:"export"})};
}
