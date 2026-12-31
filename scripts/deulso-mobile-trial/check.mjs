// Local integration check only. Supply the app backend checkout that includes
// the loopback-only move harness, with development dependencies available.
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
import {Session,mobile} from '../../public/modular-robot/field/link.js';
const require=createRequire(import.meta.url);
if(!process.argv[2])throw Error('check.mjs <backend root>');
const {listen}=require(resolve(process.argv[2],'deulso/move/local.js'));
const server=await listen();
assert.equal(server.address().address,'127.0.0.1');
const send=globalThis.fetch;
let dropNext='',lastPath=null,mutationCount=0;
globalThis.fetch=async(url,options)=>{
  const u=new URL(url);
  assert.equal(u.origin,'https://kr.fcde.app');
  assert.ok(u.pathname.startsWith('/api/deulso/v1/move/'));
  assert.ok(!u.search&&!u.hash&&!u.username&&!u.password);
  assert.equal(options.redirect,'error');
  const res=await send('http://127.0.0.1:'+server.address().port+u.pathname,options);
  if(options.method==='POST')mutationCount++;
  if(dropNext&&u.pathname.endsWith(dropNext)){
    assert.ok(res.ok);
    await res.arrayBuffer();lastPath=dropNext;dropNext='';
    throw new TypeError('dropped response after commit');
  }
  Object.defineProperty(res,'url',{value:url});
  return res;
};
try{
  for(const load of require('../../public/modular-robot/field/sites/index.json').cargo){
    const app=new Session();
    let phone;
    try{
      const s=await app.create(load,8325.93);
      if(s.review){
        await assert.rejects(app.confirm(),/manual_review/);assert.throws(()=>app.ticket());
        console.log(load.id,'manual review');continue;
      }
      if(load.id==='50'){
        dropNext='/staging';
        await assert.rejects(app.confirm(),/network/);assert.equal(lastPath,'/staging');
        assert.equal(app.state.confirmed,false);assert.throws(()=>app.ticket());
      }
      await app.confirm();
      const ticket=app.ticket();phone=mobile(ticket);
      assert.equal((await phone.read()).unit,'secured');
      for(const key of ['start','staged','truck','loaded','arrived','unloaded','placed']){
        if(key==='arrived'){
          await phone.control('pause');assert.equal((await app.read()).control,'paused');
          const mutations=mutationCount;
          assert.equal((await app.checkpoint(key)).control,'paused');assert.equal(mutationCount,mutations);
          await phone.control('resume');
        }
        if(key==='start'&&load.id==='50'){
          dropNext='/units/advance';await assert.rejects(app.checkpoint(key),/network/);
          assert.equal(lastPath,'/units/advance');
        }
        const state=await app.checkpoint(key),mutations=mutationCount;
        assert.deepEqual(await app.checkpoint(key),state);
        assert.equal(mutationCount,mutations);
      }
      assert.equal((await phone.read()).trip,'completed');
      assert.throws(()=>app.ticket());
      for(const field of ticket.split('|').slice(2))assert.ok(!JSON.stringify(app.log).includes(field));
      console.log(load.id,'completed',s.count,'units');
    }finally{phone?.close();app.close()}
  }
  const session=new Session();
  const sample=require('../../public/modular-robot/field/sites/index.json').cargo.find(c=>c.id==='50');
  await session.create(sample,1200);await session.confirm();
  const peer=mobile(session.ticket());
  try{
    await peer.control('stop');assert.equal((await session.read()).control,'stopped');
    assert.equal((await session.checkpoint('start')).control,'stopped');
    await assert.rejects(peer.control('resume'));
  }finally{peer.close();session.close()}
  console.log('PASS: checklist, pause, resume, stop, retries, private logs');
}finally{globalThis.fetch=send;server.close();server.closeAllConnections()}
