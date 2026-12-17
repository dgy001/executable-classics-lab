import test from 'node:test';
import assert from 'node:assert/strict';
import { pollDelivery } from '../src/delivery-client.ts';
const response = value => new Response(JSON.stringify(value), {status:200});
test('completed submission returns immediately without another poll', async()=>{
  let calls=0;
  const result=await pollDelivery('/jobs','{}',new AbortController().signal,0,undefined,{fetcher:async()=>{calls++;return response({jobId:'j',status:'complete',result:{ok:true}});}});
  assert.deepEqual(result,{ok:true});assert.equal(calls,1);
});
test('refresh resumes a saved job using GET and never resubmits it',async()=>{
  const calls=[];
  await pollDelivery('/jobs','{}',new AbortController().signal,0,undefined,{resumeJobId:'same',fetcher:async(url,init)=>{calls.push([url,init.method||'GET']);return response({jobId:'same',status:'complete',result:{}});}});
  assert.deepEqual(calls,[['/jobs/same','GET']]);
});
test('a terminal shadow failure does not silently repeat expensive generation',async()=>{
  let calls=0;
  await assert.rejects(pollDelivery('/jobs','{}',new AbortController().signal,0,undefined,{retryFailed:0,fetcher:async()=>{calls++;return response({jobId:'j',status:'failed',error:'导演超时'});}}),/导演超时/);
  assert.equal(calls,1);
});
test('connection loss reconnects to the same job and reports its recovery',async()=>{
  const states=[],urls=[];let calls=0;
  await pollDelivery('/jobs','{}',new AbortController().signal,0,undefined,{resumeJobId:'j',retryFailed:0,onConnection:state=>states.push(state),fetcher:async url=>{urls.push(url);if(calls++===0)throw new Error('offline');return response({jobId:'j',status:'complete',result:{}});}});
  assert.deepEqual(urls,['/jobs/j','/jobs/j']);assert.deepEqual(states,['reconnecting','connected']);
});
test('cancelling a poll stops immediately and does not submit another task',async()=>{
  const controller=new AbortController();let calls=0;
  const task=pollDelivery('/jobs','{}',controller.signal,10000,()=>controller.abort(),{retryFailed:0,fetcher:async()=>{calls++;return response({jobId:'j',status:'running'});}});
  await assert.rejects(task,{name:'AbortError'});assert.equal(calls,1);
});
test('terminal producer errors stay distinguishable from transport failures',async()=>{
  await assert.rejects(pollDelivery('/jobs','{}',new AbortController().signal,0,undefined,{retryFailed:0,fetcher:async()=>response({jobId:'j',status:'failed',error:'invalid image request'})}),{name:'DeliveryJobFailure',message:'invalid image request'});
});
test('live-painting reconnects beyond six failures without resubmission',async t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  const urls=[];let calls=0;
  const task=pollDelivery('/jobs','{}',new AbortController().signal,0,undefined,{resumeJobId:'existing',maxConnectionFailures:Infinity,fetcher:async url=>{urls.push(url);if(calls++<7)throw new TypeError('Failed to fetch');return response({jobId:'existing',status:'complete',result:{imageUrl:'/existing.png'}});}});
  for(let i=0;i<9;i++){await new Promise(setImmediate);t.mock.timers.tick(5000);}
  assert.deepEqual(await task,{imageUrl:'/existing.png'});
  assert.equal(calls,8);assert.ok(urls.every(url=>url==='/jobs/existing'));
});

for (const stalledPart of ['fetch', 'body']) {
  test(`a stalled ${stalledPart} times out per request and reconnects to the existing job`, async t => {
    t.mock.timers.enable({apis:['setTimeout']});
    const calls=[],states=[]; let firstSignal;
    const task=pollDelivery('/jobs','{}',new AbortController().signal,0,undefined,{
      resumeJobId:'existing',maxConnectionFailures:Infinity,requestTimeoutMs:100,
      onConnection:state=>states.push(state),
      fetcher:async(url,init)=>{
        calls.push([url,init.method||'GET']);
        if(calls.length===1){
          firstSignal=init.signal;
          const stalled=new Promise(()=>{});
          return stalledPart==='fetch'?stalled:{ok:true,status:200,json:()=>stalled};
        }
        return response({jobId:'existing',status:'complete',result:{ok:true}});
      },
    });
    await new Promise(setImmediate);
    t.mock.timers.tick(100);
    await new Promise(setImmediate);
    t.mock.timers.tick(600);
    assert.deepEqual(await task,{ok:true});
    assert.equal(firstSignal.aborted,true);
    assert.deepEqual(calls,[['/jobs/existing','GET'],['/jobs/existing','GET']]);
    assert.deepEqual(states,['reconnecting','connected']);
  });
}

test('cancelling an unresponsive request aborts its fetch and never retries',async()=>{
  const controller=new AbortController();let signal,calls=0;
  const task=pollDelivery('/jobs','{}',controller.signal,0,undefined,{
    resumeJobId:'existing',maxConnectionFailures:Infinity,
    fetcher:async(_url,init)=>{calls++;signal=init.signal;return new Promise(()=>{});},
  });
  controller.abort();
  await assert.rejects(task,{name:'AbortError'});
  assert.equal(signal.aborted,true);assert.equal(calls,1);
});

test('manual continuation checks the saved completed job without generating again',async()=>{
  const calls=[];
  const result=await pollDelivery('/jobs','{}',new AbortController().signal,0,undefined,{
    resumeJobId:'saved',restartFailed:true,retryFailed:0,
    fetcher:async(url,init)=>{calls.push([url,init.method||'GET']);return response({jobId:'saved',status:'complete',result:{ok:true}});},
  });
  assert.deepEqual(result,{ok:true});assert.deepEqual(calls,[['/jobs/saved','GET']]);
});

test('manual continuation restarts a confirmed failed task once, with a bounded retry',async()=>{
  const calls=[];
  await assert.rejects(pollDelivery('/jobs','{}',new AbortController().signal,0,undefined,{
    resumeJobId:'saved',restartFailed:true,retryFailed:0,
    fetcher:async(url,init)=>{calls.push([url,init.method||'GET']);return response({jobId:'saved',status:'failed',error:'invalid performance'});},
  }),{name:'DeliveryJobFailure',message:'invalid performance'});
  assert.deepEqual(calls,[['/jobs/saved','GET'],['/jobs','POST']]);
});

test('permanent HTTP rejection is not mistaken for an offline connection',async()=>{
  let calls=0;
  await assert.rejects(pollDelivery('/jobs','{}',new AbortController().signal,0,undefined,{
    maxConnectionFailures:Infinity,fetcher:async()=>{calls++;return new Response('Forbidden',{status:403});},
  }),{name:'DeliveryRequestFailure'});
  assert.equal(calls,1);
});
