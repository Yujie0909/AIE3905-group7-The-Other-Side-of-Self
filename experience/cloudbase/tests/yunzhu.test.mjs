import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {PGlite} from '@electric-sql/pglite';
import {createYunzhuApi} from '../yunzhu-api.mjs';
import {yunzhu,configuration,imageBytes} from '../yunzhu.mjs';
import {hash} from '../reflection-safety.mjs';
import {Failure} from '../errors.mjs';
const PNG='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jY1kAAAAASUVORK5CYII=';
const spec={environment:'湖畔画室',role:'画家',activities:['绘画'],emotions:['宁静'],lifestyle:'自由',visualElements:['湖','画架'],explicitFacts:['湖畔画室'],artisticAdditions:[],uncertainties:[],questions:[],visual:Object.fromEntries(['subject','composition','environment','objects','lighting','colors','time','spatialRelations','mood'].map(k=>[k,'自然光画室'])),prompt:'A lakeside studio with an easel, natural daylight'};
const env={YUNZHU_BASE_URL:'https://www.yunzhuhub.com/v1',YUNZHU_API_KEY:'fixture-key-not-real',YUNZHU_TEXT_MODEL:'deepseek-v4-flash-0731',YUNZHU_IMAGE_MODEL:'gemini-nano-banana-2.1',YUNZHU_IMAGE_EDIT_MODEL:'gemini-nano-banana-2.1',SESSION_SIGNING_KEY:'fixture-signing-key-not-real-1234567890',EXHIBITION_ACCESS_CODE_HASH:hash('fixture-exhibition-code'),MAINTENANCE_TOKEN:'fixture-maintenance-not-real-123456789',CLEANUP_SCHEDULE_VERIFIED:'true',CLEANUP_MODE:'on-demand-24h',AI_ENABLED:'true',AI_SYNC_VERIFIED:'true',PRIVATE_STORAGE_VERIFIED:'true',ALLOWED_ORIGINS:'https://yujie0909.github.io',CLOUDBASE_ENV_ID:'flow-space-d9gzw4xiiba0881b3',API_PATH_PREFIX:'/flow-space-api'};
async function fixture(){const dir=await mkdtemp(join(tmpdir(),'flow-exhibition-test-')),sql=new PGlite(dir);await sql.exec('CREATE ROLE service_role;CREATE ROLE anon;CREATE ROLE authenticated;');for(const f of ['0001_core.sql','0002_exhibition.sql','0003_daily_task_cap.sql','0004_task_lifecycle.sql'])await sql.exec(await readFile(new URL('../migrations/'+f,import.meta.url),'utf8'));const rpc=async(op,payload={})=>{try{return(await sql.query('SELECT public.flow_exhibition_rpc($1,$2::jsonb) AS r',[op,JSON.stringify(payload)])).rows[0].r}catch(e){const codes={execution_busy:429,quota_exceeded:429,session_invalid:401,request_conflict:409,request_already_reserved:409,reference_not_owned:403};throw new Failure(codes[e.message]||503,e.message)}};return {dir,sql,rpc,async close(){try{await sql.close()}catch(e){if(e.message!=='PGlite is closed')throw e}await rm(dir,{recursive:true,force:true})}}}
test('documented endpoints, explicit inline reference bytes, bounded errors and strict model/base whitelist (mock provider)',async()=>{
 const calls=[],ai=yunzhu(env,async(url,o)=>{calls.push({url,body:JSON.parse(o.body)});if(url.endsWith('completions'))return Response.json({choices:[{message:{content:JSON.stringify(spec)}}]});return Response.json({candidates:[{content:{parts:[{inlineData:{mimeType:'image/png',data:PNG}}]}}]})});
 assert.equal((await ai.plan({ideal:'湖畔画室'},new AbortController().signal)).prompt,spec.prompt);
 const first=await ai.image(spec.prompt,null);await ai.image('保留原图，增加咖啡',first);
 assert.equal(calls[1].url,'https://www.yunzhuhub.com/v1beta/models/gemini-nano-banana-2.1:generateContent');assert.equal(calls[2].body.contents[0].parts[1].inlineData.data,PNG);assert.equal(calls[2].body.generationConfig.imageConfig.imageSize,'1K');assert.ok(!calls[2].url.includes('/v1/v1beta'));
 assert.throws(()=>configuration({...env,YUNZHU_BASE_URL:'https://attacker.invalid/v1'}));assert.throws(()=>configuration({...env,YUNZHU_IMAGE_MODEL:'unapproved-model'}));
 const bad=yunzhu(env,async()=>Response.json({error:'fixture secret content'},{status:401}));await assert.rejects(bad.plan({},new AbortController().signal),e=>e.code==='provider_authentication_failed'&&!e.message.includes('secret'));
});
test('real embedded PostgreSQL: reservations, retry conflicts, ACLs, atomic rollback, consent and restart persistence',async()=>{
 const f=await fixture();try{
  const sid=randomUUID();await f.rpc('session',{id:sid});const rid=randomUUID(),p={sessionId:sid,requestId:rid,kind:'world',hash:hash('body'),concurrency:2,dailyMax:20};
  await f.rpc('reserve',p);await assert.rejects(f.rpc('reserve',p),e=>e.code==='request_already_reserved');await assert.rejects(f.rpc('reserve',{...p,hash:hash('different')}),e=>e.code==='request_conflict');
  await f.rpc('finish',{sessionId:sid,requestId:rid,status:'complete',result:{imageId:rid,fileId:'cloud://fixture/private.png',worldSpec:spec}});assert.equal((await f.rpc('reserve',p)).cached,true);
  await assert.rejects(f.rpc('reserve',{...p,requestId:randomUUID()}),e=>['quota_exceeded','execution_busy'].includes(e.code));assert.equal((await f.sql.query('SELECT count(*)::int AS n FROM flow_exhibition_jobs')).rows[0].n,1);
  const other=randomUUID();await f.rpc('session',{id:other});await assert.rejects(f.rpc('asset',{sessionId:other,imageId:rid}),e=>e.code==='reference_not_owned');
  const submission={sessionId:sid,requestId:randomUUID(),hash:hash('感想'),text:'绘画让我感到平静',keywords:['绘画','平静'],consent:true};await assert.rejects(f.rpc('share',{...submission,consent:false}));assert.equal((await f.sql.query('SELECT count(*)::int n FROM flow_public_reflections')).rows[0].n,0);
  await f.rpc('share',submission);assert.equal((await f.rpc('share',submission)).replayed,true);assert.deepEqual((await f.rpc('public')).reflections,[]);
  await f.sql.query("UPDATE flow_public_reflections SET status='published' WHERE id=$1",[submission.requestId]);assert.equal((await f.rpc('public')).words.find(w=>w.word==='平静').frequency,1);
  const second={...submission,sessionId:other,requestId:randomUUID(),hash:hash('second')};await f.rpc('share',second);await f.sql.query("UPDATE flow_public_reflections SET status='published' WHERE id=$1",[second.requestId]);assert.equal((await f.rpc('public')).words.find(w=>w.word==='平静').frequency,2);await f.rpc('share',second);assert.equal((await f.rpc('public')).words.find(w=>w.word==='平静').frequency,2);
  for(const role of ['anon','authenticated']){await f.sql.exec('SET ROLE '+role);await assert.rejects(f.sql.query("SELECT flow_exhibition_rpc('public','{}')"));await assert.rejects(f.sql.query('SELECT * FROM flow_public_reflections'));await f.sql.exec('RESET ROLE')}
  await f.sql.close();const restarted=new PGlite(f.dir);assert.equal((await restarted.query('SELECT count(*)::int n FROM flow_public_reflections')).rows[0].n,2);await restarted.close();
 }finally{await f.close()}
});
test('HTTP end-to-end with mock models + real SQL: sessions, signed images, true reference handoff, cache, consent, CORS and kill switch',async()=>{
 const f=await fixture(),files=new Map(),calls={plan:0,image:0,edit:0,reflection:0};let reference;const imagePrompts=[];
 const ai={plan:async()=>{calls.plan++;return spec},editPlan:async()=>{calls.edit++;return {instruction:'保留构图，加入咖啡杯和书籍',revisedWorldSpec:spec}},image:async(prompt,ref)=>{imagePrompts.push(prompt);calls.image++;reference=ref;return {bytes:Buffer.from(PNG,'base64'),mime:'image/png',width:1,height:1}},reflection:async()=>{calls.reflection++;return '绘画与阅读，都是你为自己保留的安静时刻。'}};
 const storage={put:async(sid,id,image)=>{files.set(id,image);return {fileId:id,mime:image.mime,width:1,height:1}},read:async a=>files.get(a.fileId),remove:async()=>{}};
 const serverEnv={...env,AI_DAILY_MAX:'120',AI_MAX_CONCURRENT:'1'};let reservedDailyMax;const server=createYunzhuApi(serverEnv,{rpc:(op,payload)=>{if(op==='reserve'){reservedDailyMax=payload.dailyMax;assert.equal(payload.concurrency,1)}return f.rpc(op,payload)},ai,storage});await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
 const post=async(path,b,token)=>{const r=await fetch(base+'/flow-space-api'+path,{method:'POST',headers:{Origin:env.ALLOWED_ORIGINS,'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(b)});return {status:r.status,data:await r.json()}};
 try{
  assert.equal((await fetch(base+'/api/health')).status,200);assert.equal(calls.plan,0);
  assert.equal((await fetch(base+'/api/world/generate',{method:'OPTIONS',headers:{Origin:env.ALLOWED_ORIGINS}})).status,204);
  assert.equal((await fetch(base+'/api/health',{headers:{Origin:'https://evil.invalid'}})).status,403);
  assert.equal((await post('/world/generate',{},null)).status,401);
  const auth=await post('/api/session',{accessCode:'fixture-exhibition-code'});assert.equal(auth.status,200);const {sessionId,token}=auth.data;
  const b={sessionId,idealInput:'我希望在湖畔画室绘画',requestId:randomUUID()};const world=await post('/api/world/generate',b,token);assert.equal(world.status,200);assert.equal(reservedDailyMax,120);assert.equal(calls.image,1);assert.equal(world.data.fileId,undefined);assert.equal((await fetch(base+world.data.imageUrl)).status,200);
  assert.equal((await post('/api/world/generate',b,token)).status,200);assert.equal(calls.plan,1);assert.equal(calls.image,1);
  const edited=await post('/api/world/edit',{sessionId,idealInput:b.idealInput,realityInput:'喝咖啡和读书',referenceImageId:world.data.imageId,requestId:randomUUID()},token);assert.equal(edited.status,200);assert.equal(reference.bytes.toString('base64'),PNG);assert.equal(calls.edit,1);assert.ok(imagePrompts[0].includes('cinematic, photorealistic'));assert.ok(imagePrompts[1].includes('ORIGINAL SCENE ANCHORS'));assert.ok(imagePrompts[1].includes('喝咖啡和读书'));
  const reflected=await post('/api/reflection/generate',{sessionId,idealInput:b.idealInput,realityInput:'喝咖啡和读书',worldImageId:world.data.imageId,editedImageId:edited.data.imageId,requestId:randomUUID()},token);assert.equal(reflected.status,200);
  assert.equal((await post('/api/reflections',{sessionId,submissionId:randomUUID(),text:'绘画让我平静',consent:false},token)).status,400);
  const share={sessionId,submissionId:randomUUID(),text:'绘画让我平静',consent:true};const saved=await post('/api/reflections',share,token);assert.equal(saved.data.saved,true);assert.equal(saved.data.status,'pending');assert.equal((await post('/api/reflections',share,token)).data.replayed,true);
  assert.equal((await post('/api/reflections',{...share,text:'微信12345678901'},token)).status,422);
  assert.equal((await fetch(base+world.data.imageUrl.replace('signature=','signature=bad'))).status,401);
  const before=calls.plan;serverEnv.AI_ENABLED='false';assert.equal((await post('/api/world/generate',{...b,requestId:randomUUID()},token)).data.error,'ai_disabled');assert.equal(calls.plan,before);
 }finally{await server.stopCloud();await f.close()}
});
test('120-task ceiling preserves usage, single concurrency, per-session limits and replay protection (embedded PostgreSQL)',async()=>{
 const f=await fixture();try{
  const sid=randomUUID(),other=randomUUID(),third=randomUUID(),rid=randomUUID();await f.rpc('session',{id:sid});await f.rpc('session',{id:other});await f.rpc('session',{id:third});
  const bucket=(await f.sql.query("SELECT 'exhibition-paid:'||to_char(now() AT TIME ZONE 'UTC','YYYY-MM-DD') AS bucket")).rows[0].bucket;
  await f.sql.query('INSERT INTO flow_api_limits(bucket,n,expires_at) VALUES($1,118,$2)',[bucket,Date.now()+86400000]);
  const migration=await readFile(new URL('../migrations/0003_daily_task_cap.sql',import.meta.url),'utf8');await f.sql.exec(migration);
  const count=async()=>(await f.sql.query('SELECT n FROM flow_api_limits WHERE bucket=$1',[bucket])).rows[0].n;
  assert.equal(await count(),118);
  const reservation={sessionId:sid,requestId:rid,kind:'world',hash:hash('last-budget-slot'),concurrency:1,dailyMax:120};
  await f.rpc('reserve',reservation);assert.equal(await count(),119);
  await assert.rejects(f.rpc('reserve',reservation),e=>e.code==='request_already_reserved');
  await assert.rejects(f.rpc('reserve',{...reservation,sessionId:other,requestId:randomUUID()}),e=>['quota_exceeded','execution_busy'].includes(e.code));
  await f.rpc('finish',{sessionId:sid,requestId:rid,status:'complete',result:{}});
  assert.equal((await f.rpc('reserve',reservation)).cached,true);
  await assert.rejects(f.rpc('reserve',{...reservation,requestId:randomUUID()}),e=>['quota_exceeded','execution_busy'].includes(e.code));
  assert.equal(await count(),119);
  const last={...reservation,sessionId:other,requestId:randomUUID()};await f.rpc('reserve',last);assert.equal(await count(),120);
  await f.rpc('finish',{sessionId:other,requestId:last.requestId,status:'complete',result:{}});
  // The database retains the 120 ceiling even if a caller supplies a larger cap.
  await assert.rejects(f.rpc('reserve',{...reservation,sessionId:third,requestId:randomUUID(),dailyMax:121}),e=>['quota_exceeded','execution_busy'].includes(e.code));
  assert.equal(await count(),120);assert.equal((await f.sql.query('SELECT count(*)::int AS n FROM flow_exhibition_jobs')).rows[0].n,2);
 }finally{await f.close()}
});
test('expiry cleanup cannot reset daily paid quotas or erase uncertain reservations (embedded PostgreSQL)',async()=>{
 const f=await fixture();try{
  const sid=randomUUID(),rid=randomUUID();await f.rpc('session',{id:sid});await f.rpc('reserve',{sessionId:sid,requestId:rid,kind:'world',hash:hash('one'),concurrency:2,dailyMax:1});
  await f.rpc('finish',{sessionId:sid,requestId:rid,status:'unknown',result:null});await f.sql.query("UPDATE flow_exhibition_sessions SET expires_at=now()-interval '1 minute' WHERE id=$1",[sid]);await f.rpc('cleanup');
  assert.equal((await f.sql.query('SELECT count(*)::int n FROM flow_exhibition_uncertain')).rows[0].n,1);
  const next=randomUUID();await f.rpc('session',{id:next});await assert.rejects(f.rpc('reserve',{sessionId:next,requestId:randomUUID(),kind:'world',hash:hash('two'),concurrency:2,dailyMax:1}),e=>['quota_exceeded','execution_busy'].includes(e.code));
  assert.equal((await f.sql.query('SELECT count(*)::int n FROM flow_exhibition_jobs')).rows[0].n,0);
 }finally{await f.close()}
});
test('equivalent descriptive arrays normalize without inventing facts; untrusted plans remain schema-validated',async()=>{
 const {normalizePlanShape}=await import('../yunzhu.mjs');const {validateResult}=await import('../../shared/contracts.ts');const raw={...spec,environment:['湖畔','自然光'],activities:'绘画',visual:{...spec.visual,objects:['画架','书籍']}};const v=validateResult('ideal',normalizePlanShape(raw));assert.equal(v.environment,'湖畔、自然光');assert.deepEqual(v.activities,['绘画']);assert.equal(v.visual.objects,'画架、书籍');assert.throws(()=>validateResult('ideal',normalizePlanShape({...raw,explicitFacts:undefined})));
});
test('JPEG/WebP metadata is measured and invalid or oversized frames are rejected',()=>{
 const jpeg=Buffer.from([255,216,255,192,0,11,8,3,0,5,96,1,1,17,0,255,217,0,0,0,0,0,0,0]);
 assert.equal(imageBytes(jpeg.toString('base64'),'image/jpeg').width,1376);
 assert.equal(imageBytes(jpeg.toString('base64'),'image/jpeg').height,768);
 const webp=Buffer.alloc(30);webp.write('RIFF');webp.writeUInt32LE(22,4);webp.write('WEBPVP8X',8);webp.writeUInt32LE(10,16);webp.writeUIntLE(1375,24,3);webp.writeUIntLE(767,27,3);
 assert.equal(imageBytes(webp.toString('base64'),'image/webp').width,1376);
 const invalid=Buffer.alloc(30);invalid[0]=255;invalid[1]=216;assert.throws(()=>imageBytes(invalid.toString('base64'),'image/jpeg'));
 webp.writeUIntLE(5000,24,3);assert.throws(()=>imageBytes(webp.toString('base64'),'image/webp'));
});
test('reflection may safely omit edited image after skip, but must own the original world',async()=>{
 const f=await fixture();let calls=0;const server=createYunzhuApi(env,{rpc:f.rpc,ai:{reflection:async input=>{calls++;assert.deepEqual(input.worldSpec,spec);assert.deepEqual(input.revisedWorldSpec,spec);return '自然光与咖啡，都可以成为当下的温柔。'}},storage:{remove:async()=>{}}});await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
 const post=async(path,body,token)=>{const r=await fetch(base+path,{method:'POST',headers:{Origin:env.ALLOWED_ORIGINS,'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(body)});return {status:r.status,data:await r.json()}};
 try{const auth=(await post('/api/session',{accessCode:'fixture-exhibition-code'})).data;const imageId=randomUUID();await f.rpc('reserve',{sessionId:auth.sessionId,requestId:imageId,kind:'world',hash:hash('original'),concurrency:1,dailyMax:120});await f.rpc('finish',{sessionId:auth.sessionId,requestId:imageId,status:'complete',result:{worldSpec:spec}});
 const body={sessionId:auth.sessionId,requestId:randomUUID(),idealInput:'自然光画室',realityInput:'每天喝咖啡',worldImageId:imageId};assert.equal((await post('/api/reflection/generate',body,auth.token)).status,200);assert.equal((await post('/api/reflection/generate',body,auth.token)).status,200);assert.equal(calls,1);
 const other=(await post('/api/session',{accessCode:'fixture-exhibition-code'})).data;assert.equal((await post('/api/reflection/generate',{...body,sessionId:other.sessionId,requestId:randomUUID()},other.token)).status,403);assert.equal(calls,1);
 }finally{await server.stopCloud();await f.close()}
});
test('edit planning uses the exact scene template and normalizes only equivalent descriptive types',async()=>{
 let prompt;const ai=yunzhu(env,async(u,o)=>{prompt=JSON.parse(o.body).messages[0].content;return Response.json({choices:[{message:{content:JSON.stringify({instruction:'保留参考图并加入咖啡杯',revisedWorldSpec:{...spec,environment:['湖畔','画室'],visual:{...spec.visual,objects:['咖啡杯','书籍']}}})}}]})});
 const plan=await ai.editPlan({worldSpec:spec,realityInput:'喝咖啡和阅读'});assert.equal(plan.revisedWorldSpec.environment,spec.environment);assert.equal(plan.revisedWorldSpec.visual.objects,spec.visual.objects);assert.ok(prompt.includes('只需instruction'));
});
test('generic architect/night-city scenario retains user-specific plans; final style prompt and true reference bytes reach provider',async()=>{
 const {worldImagePrompt,editedImagePrompt}=await import('../scene-direction.mjs');const urban={...spec,environment:'城市建筑工作室与夜景',role:'建筑师',activities:['制作建筑模型'],visualElements:['建筑模型','城市灯光'],explicitFacts:['城市建筑师'],visual:{...Object.fromEntries(Object.keys(spec.visual).map(k=>[k,'真实城市建筑工作空间'])),subject:'建筑模型工作台',composition:'俯瞰城市的开放工作空间',objects:'比例模型、绘图尺',time:'夜晚'},prompt:'An urban architect working studio at night with scale models and city lights'};
 const ideal='我想成为城市建筑师，在夜晚可以看到城市灯光的工作室设计公共空间。',daily='我喜欢晨跑和拼装模型，不喝咖啡。';const bodies=[];
 const ai=yunzhu(env,async(url,o)=>{bodies.push(JSON.parse(o.body));return Response.json({candidates:[{content:{parts:[{inlineData:{mimeType:'image/png',data:PNG}}]}}]})});
 const a=await ai.image(worldImagePrompt(ideal,urban),null);await ai.image(editedImagePrompt(ideal,daily,urban,{instruction:'保持城市夜景与原视角，在工作台角落加入拼装模型，在入口放一双跑鞋'}),a);
 const wp=bodies[0].contents[0].parts[0].text,ep=bodies[1].contents[0].parts[0].text;assert.ok(wp.includes(ideal));assert.ok(wp.includes(urban.prompt));assert.ok(wp.includes('not illustration'));assert.ok(ep.includes(daily));assert.ok(ep.includes('比例模型、绘图尺'));assert.ok(ep.includes('PRIMARY IMAGE REFERENCE'));assert.equal(bodies[0].contents[0].parts.length,1);assert.equal(bodies[1].contents[0].parts[1].inlineData.data,PNG);assert.equal(bodies[1].generationConfig.imageConfig.aspectRatio,'16:9');
 assert.ok(!ep.includes('自然光画室'));assert.ok(ep.includes('only if supported'));assert.ok(ep.includes('Do not mirror the room'));
});
test('ended text planning failure retains paid budget and replay protection without reserving a never-started image forever',async()=>{
 const f=await fixture();let calls=0;const server=createYunzhuApi({...env,AI_MAX_CONCURRENT:'1'},{rpc:f.rpc,ai:{plan:async()=>{calls++;throw new Failure(504,'provider_outcome_unknown')}},storage:{remove:async()=>{}}});await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
 const post=async(path,body,token)=>{const r=await fetch(base+path,{method:'POST',headers:{Origin:env.ALLOWED_ORIGINS,'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(body)});return {status:r.status,data:await r.json()}};
 try{const a=(await post('/api/session',{accessCode:'fixture-exhibition-code'})).data,b={sessionId:a.sessionId,requestId:randomUUID(),idealInput:'城市中的建筑工作室'};assert.equal((await post('/api/world/generate',b,a.token)).status,504);const status=await post('/api/tasks/status',{sessionId:a.sessionId,requestId:b.requestId},a.token);assert.equal(status.data.status,'failed');assert.equal(status.data.result.phase,'text');assert.equal(status.data.result.billingUnknown,true);assert.equal((await post('/api/world/generate',b,a.token)).status,409);assert.equal(calls,1);
 assert.equal((await f.sql.query("SELECT n FROM flow_api_limits WHERE bucket LIKE 'exhibition-paid:%'")).rows[0].n,1);assert.equal((await f.sql.query("SELECT count(*)::int n FROM flow_exhibition_jobs WHERE status IN ('pending','unknown')")).rows[0].n,0);
 }finally{await server.stopCloud();await f.close()}
});
test('expired execution leases and historical audits never block a new experience or refund paid usage',async()=>{
 const f=await fixture();try{const first=randomUUID(),next=randomUUID(),rid=randomUUID();await f.rpc('session',{id:first});await f.rpc('session',{id:next});const p={sessionId:first,requestId:rid,kind:'world',hash:hash('old'),concurrency:1,dailyMax:120};await f.rpc('reserve',p);await f.rpc('finish',{sessionId:first,requestId:rid,status:'unknown',result:{error:'provider_outcome_unknown',phase:'image'}});
 await assert.rejects(f.rpc('reserve',{...p,sessionId:next,requestId:randomUUID()}),e=>['quota_exceeded','execution_busy'].includes(e.code));
 await f.sql.query("UPDATE flow_exhibition_jobs SET lease_expires_at=now()-interval '1 second' WHERE id=$1",[rid]);await f.sql.query('INSERT INTO flow_exhibition_uncertain(id) VALUES($1)',[randomUUID()]);const newer={...p,sessionId:next,requestId:randomUUID()};await f.rpc('reserve',newer);
 const old=await f.rpc('result',{sessionId:first,requestId:rid});assert.equal(old.status,'unknown');assert.equal(old.diagnostic.executionExpired,true);assert.equal((await f.sql.query("SELECT n FROM flow_api_limits WHERE bucket LIKE 'exhibition-paid:%'")).rows[0].n,2);assert.equal((await f.sql.query('SELECT count(*)::int n FROM flow_exhibition_uncertain')).rows[0].n,1);await assert.rejects(f.rpc('reserve',p),e=>e.code==='request_already_reserved');
 }finally{await f.close()}
});
test('fenced JSON and missing noncore fields repair locally; text failure falls back before exactly one image call',async()=>{
 const {parseModelJSON,completePlan}=await import('../planning-recovery.mjs');const minimal=completePlan(parseModelJSON('```json\n{"prompt":"A quiet real studio"}\n```'),'我想在城市画画',v=>v);assert.equal(minimal.prompt,'A quiet real studio');assert.equal(minimal.role,'');assert.ok(minimal.explicitFacts[0].includes('城市'));
 let text=0,image=0;const ai=yunzhu(env,async(url)=>{if(url.includes('completions')){text++;return Response.json({choices:[{message:{content:'not JSON'}}]})}image++;return Response.json({candidates:[{content:{parts:[{inlineData:{mimeType:'image/png',data:PNG}}]}}]})});const p=await ai.plan({ideal:'我希望在城市建筑工作室里制作模型'});assert.equal(p.planningFallback,true);await ai.image(p.prompt,null);assert.equal(text,1);assert.equal(image,1);assert.ok(p.prompt.includes('城市建筑'));
});
test('ambiguous storage completion recovers the owned object without another model call',async()=>{
 const f=await fixture(),files=new Map();let images=0;const server=createYunzhuApi(env,{rpc:f.rpc,ai:{plan:async()=>spec,image:async()=>{images++;return {bytes:Buffer.from(PNG,'base64'),mime:'image/png',width:1,height:1}}},storage:{put:async(sid,id,im)=>{files.set(`${sid}/${id}.png`,im);throw new Failure(503,'storage_upload_failed')},read:async a=>{if(!files.has(a.fileId))throw Error('missing');return files.get(a.fileId)},remove:async()=>{}}});await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
 const post=async(path,body,token)=>{const r=await fetch(base+path,{method:'POST',headers:{Origin:env.ALLOWED_ORIGINS,'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(body)});return {status:r.status,data:await r.json()}};
 try{const a=(await post('/api/session',{accessCode:'fixture-exhibition-code'})).data,b={sessionId:a.sessionId,requestId:randomUUID(),idealInput:'湖畔画室'};assert.equal((await post('/api/world/generate',b,a.token)).status,503);const status=await post('/api/tasks/status',{sessionId:a.sessionId,requestId:b.requestId},a.token);assert.equal(status.data.status,'complete');assert.equal(status.data.result.imageId,b.requestId);assert.equal(images,1);assert.equal((await post('/api/world/generate',b,a.token)).status,200);assert.equal(images,1);
 }finally{await server.stopCloud();await f.close()}
});
