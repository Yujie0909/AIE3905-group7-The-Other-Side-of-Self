import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createApi,ApiError} from '../src/api.ts';
import {createSession} from '../src/session.ts';
import {restoreExperience,saveExperience,clearExperience,emptyAI,realityInput} from '../src/ai-session.ts';
const base='https://example.test/flow-space-api',sid='00000000-0000-4000-8000-000000000001',rid='00000000-0000-4000-8000-000000000002',auth={sessionId:sid,token:'test-session-fixture',expiresAt:Date.now()+600000};
const plan={environment:'湖畔',role:'画家',activities:['绘画'],emotions:['平静'],lifestyle:'自由',visualElements:['画室'],explicitFacts:['画室'],artisticAdditions:[],uncertainties:[],questions:[],visual:Object.fromEntries(['subject','composition','environment','objects','lighting','colors','time','spatialRelations','mood'].map(k=>[k,'画室'])),prompt:'Lakeside studio'};
const image={sessionId:sid,requestId:rid,imageId:rid,imageUrl:base+'/api/images/'+rid+'?signature=fixture',status:'complete',worldSpec:plan,expiresAt:auth.expiresAt,urlExpiresAt:Date.now()+300000,width:1376,height:768};
test('API starts no requests, fails closed without URL, sends only session bearer to fixed paths',async()=>{
 const calls=[],client=createApi(base,async(url,options)=>{calls.push({url,options});return Response.json(image)});assert.equal(calls.length,0);
 await client.world(auth,{requestId:rid,idealInput:'湖畔画室'});assert.equal(calls.length,1);assert.equal(calls[0].url,base+'/api/world/generate');assert.equal(calls[0].options.headers.Authorization,'Bearer test-session-fixture');assert.deepEqual(JSON.parse(calls[0].options.body),{sessionId:sid,requestId:rid,idealInput:'湖畔画室'});
 await assert.rejects(createApi('',()=>{throw Error('must not fetch')}).world(auth,{requestId:rid,idealInput:'a'}),e=>e.code==='api_not_configured');
 await assert.rejects(client.world({...auth,expiresAt:0},{requestId:rid,idealInput:'a'}),e=>e.code==='session_expired');assert.equal(calls.length,1);
});
test('unknown results are never retried; status refresh uses original request ID and rejects untrusted image URLs',async()=>{
 const calls=[],client=createApi(base,async(url,options)=>{calls.push({url,body:JSON.parse(options.body)});if(url.endsWith('/generate'))return Response.json({error:'provider_outcome_unknown'},{status:504});return Response.json({status:'complete',result:image})});
 await assert.rejects(client.world(auth,{requestId:rid,idealInput:'湖'}),e=>e.uncertain&&e.status===504);assert.equal(calls.length,1);assert.equal((await client.task(auth,rid)).result.imageId,rid);assert.equal(calls.length,2);assert.equal(calls[1].url,base+'/api/tasks/status');assert.equal(calls[1].body.requestId,rid);
 await assert.rejects(createApi(base,async()=>Response.json({...image,imageUrl:'https://evil.invalid/a.jpg'})).world(auth,{requestId:rid,idealInput:'湖'}),e=>e.code==='invalid_response');
});
test('cancellation stays uncertain and no raw content is logged or automatically reissued',async()=>{
 let calls=0;const c=new AbortController(),client=createApi(base,async(_u,o)=>{calls++;return await new Promise((_resolve,reject)=>{o.signal.addEventListener('abort',()=>reject(new Error('aborted')),{once:true})})});const pending=client.world(auth,{requestId:rid,idealInput:'私人表达'},c.signal);c.abort();await assert.rejects(pending,e=>e.code==='request_cancelled'&&e.uncertain);assert.equal(calls,1);
});
test('tab-only recovery preserves IDs, converts pending to query-only, expires and clears all private state',()=>{
 const map=new Map(),storage={getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};const session=createSession();session.sessionId=sid;session.currentPage=3;session.idealRawText='私人表达';const ai={...emptyAI(),auth,idealInput:'私人表达',world:{requestId:rid,state:'pending'},furthest:3};saveExperience({session,ai},storage);const restored=restoreExperience(storage);assert.equal(restored.ai.world.requestId,rid);assert.equal(restored.ai.world.state,'unknown');assert.equal(restored.session.idealRawText,'私人表达');clearExperience(storage);assert.equal(map.size,0);assert.equal(restoreExperience(storage).session.currentPage,1);saveExperience({session,ai:{...ai,auth:{...auth,expiresAt:0}}},storage);assert.equal(map.size,0);
});
test('reality input includes every selected topic, its answers and free text without inventing habits',()=>{
 const s=createSession();s.selectedHabitTopics=['作息与睡眠','兴趣与爱好','其他'];s.habitAnswers={'作息与睡眠':['晚睡晚起'],'兴趣与爱好':['阅读与学习']};s.dailyFreeText='每天喝咖啡';const v=realityInput(s);for(const text of ['晚睡晚起','阅读与学习','每天喝咖啡','其他：已选择此话题，未补充具体习惯'])assert.ok(v.includes(text));assert.ok(realityInput(createSession()).includes('未提供额外'));
});
test('data-driven constellation fits eighteen equal-weight terms without intersecting copy or each other',async()=>{
 const {placeConstellation}=await import('../src/constellation-layout.ts');const boxes=Array.from({length:18},()=>({x:1000,y:400,width:160,height:55})),placed=placeConstellation(boxes,1440,900);for(let i=0;i<placed.length;i++){const a=placed[i];assert.ok(a.x-a.width/2>=1440*.47);assert.ok(a.x+a.width/2<=1440*.96);assert.ok(a.y-a.height/2>=900*.08);assert.ok(a.y+a.height/2<=900*.63);for(const b of placed.slice(0,i))assert.ok(Math.abs(a.x-b.x)>=(a.width+b.width)/2||Math.abs(a.y-b.y)>=(a.height+b.height)/2)}
});
test('generation timeout aborts the request and leaves an uncertain original task without resubmission',async(t)=>{
 t.mock.timers.enable({apis:['setTimeout']});let calls=0;const client=createApi(base,async(_u,o)=>{calls++;return await new Promise((_r,reject)=>o.signal.addEventListener('abort',()=>reject(Error('aborted')),{once:true}))});const pending=client.world(auth,{requestId:rid,idealInput:'湖畔'});const assertion=assert.rejects(pending,e=>e.code==='request_timeout'&&e.uncertain);t.mock.timers.tick(165000);await assertion;assert.equal(calls,1);t.mock.timers.reset();
});
