// Use a small fixed number of outstanding reads on slow mobile links.
// Keep asset identity and order even when a later request completes first.
const DEFAULT_SLOTS=3;
function retryable(error){
  return error instanceof TypeError||error?.type==='error'||[408,429,500,502,503,504].includes(error?.status);
}
function wait(ms,signal){
  return new Promise((resolve,reject)=>{
    const cancel=()=>{clearTimeout(timer);reject(signal.reason)};
    const timer=setTimeout(()=>{
      signal?.removeEventListener('abort',cancel);
      resolve();
    },ms);
    if(signal?.aborted)cancel();
    else signal?.addEventListener('abort',cancel,{once:true});
  });
}

export async function loadAsset(fetchOne,signal){
  for(let attempt=0;;attempt++){
    signal?.throwIfAborted();
    try{
      const value=await fetchOne();
      signal?.throwIfAborted();
      return value;
    }catch(error){
      signal?.throwIfAborted();
      if(attempt>=2||!retryable(error))throw error;
      await wait(attempt===0?180:540,signal);
    }
  }
}

export async function sceneFiles(tasks,signal,slots=DEFAULT_SLOTS){
  if(!Array.isArray(tasks)||!Number.isInteger(slots)||slots<1||slots>4)throw Error('Invalid asset queue');
  const output=new Array(tasks.length);
  let cursor=0,failed=false;
  async function next(){
    while(!failed&&cursor<tasks.length){
      const i=cursor++;
      try{output[i]=await loadAsset(tasks[i],signal)}
      catch(error){failed=true;throw error}
    }
  }
  await Promise.all(Array.from({length:Math.min(slots,tasks.length)},next));
  return output;
}

// Older bed actors request their sub-assets in nested groups. Limit the reads
// themselves so a group can await any number of dependent reads without
// consuming a slot. No retries for a cancelled selection or a missing file.
export function journeyReader(read,signal,slots=DEFAULT_SLOTS){
  if(!Number.isInteger(slots)||slots<1||slots>4)throw Error('Invalid asset queue');
  let active=0;
  const queue=[];
  function drain(){
    while(active<slots&&queue.length){
      const {args,resolve,reject}=queue.shift();
      if(signal.aborted){reject(signal.reason);continue}
      active++;
      loadAsset(()=>read(...args),signal).then(resolve,reject).finally(()=>{
        active--;
        drain();
      });
    }
  }
  return (...args)=>new Promise((resolve,reject)=>{
    queue.push({args,resolve,reject});
    drain();
  });
}
