// Keep a single request across viewers. A failed import may stay cached by URL.
const modules={
  pickup:"/modular-robot/handling-r3.js?v=3d2",
  journey:"/modular-robot/journey-viewer.js?v=r2b",
  trace:"/modular-robot/trial-v1225.js",
  study:"/modular-robot/study-v126.js?v=1226",
} as const;

type Scene=keyof typeof modules;
const pending=new Map<Scene,ReturnType<typeof request>>();
const generation=new Map<Scene,number>();

async function request(name:Scene){
  for(let n=0;;n++){
    const url=new URL(modules[name],location.origin);
    const serial=generation.get(name)??0;
    if(serial)url.searchParams.set("retry",String(serial));
    try{
      return await import(/* webpackIgnore: true */ url.href);
    }catch(error){
      generation.set(name,serial+1);
      if(n>=2||!(error instanceof TypeError))throw error;
      await new Promise(resolve=>setTimeout(resolve,n?540:180));
    }
  }
}

export async function sceneModule(name:Scene,signal:AbortSignal){
  signal.throwIfAborted();
  let work=pending.get(name);
  if(!work){
    work=request(name);
    pending.set(name,work);
    work.catch(()=>pending.delete(name));
  }
  const loaded=await work;
  signal.throwIfAborted();
  return loaded;
}
