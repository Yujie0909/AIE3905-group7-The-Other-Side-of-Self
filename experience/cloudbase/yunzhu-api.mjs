import {createServer} from 'node:http';
import {createHmac,randomUUID,timingSafeEqual} from 'node:crypto';
import {Failure,fail} from './errors.mjs';
import {yunzhu,configuration} from './yunzhu.mjs';
import {exhibitionStore} from './exhibition-store.mjs';
import {privateStorage} from './private-storage.mjs';
import {databaseConfiguration} from './rdb-http.mjs';
import {previewReflection,hash} from './reflection-safety.mjs';
const equal=(a,b)=>{const x=Buffer.from(a),y=Buffer.from(b);return x.length===y.length&&timingSafeEqual(x,y)};
const id=v=>{if(typeof v!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v))fail(400,'invalid_id');return v};
const text=(v,max,required=true)=>{if(typeof v!=='string'||v.length>max||required&&!v.trim())fail(400,'invalid_input');return v.trim()};
const credential=(req,key='authorization')=>typeof req.headers[key]==='string'?req.headers[key].replace(/^Bearer /,''):'';
export function createYunzhuApi(env=process.env,{rpc,ai=yunzhu(env),storage=privateStorage(env)}={}){
 const store=(op,payload)=>{rpc??=exhibitionStore(env);return rpc(op,payload)};
 const active=new Set(),allowed=(env.ALLOWED_ORIGINS||'').split(',').map(x=>x.trim()).filter(Boolean),prefix=(env.API_PATH_PREFIX||'/flow-space-api').replace(/\/$/,'');
 if(!/^\/[a-zA-Z0-9_/-]*$/.test(prefix))throw Error('invalid_prefix');
 function sign(data){if(!env.SESSION_SIGNING_KEY||env.SESSION_SIGNING_KEY.length<32)fail(503,'session_not_configured');return createHmac('sha256',env.SESSION_SIGNING_KEY).update(data).digest('base64url')}
 function session(req){const [payload,sig,...rest]=credential(req).split('.');if(!payload||!sig||rest.length||payload.length>1000||!equal(sign(payload),sig))fail(401,'session_required');let value;try{value=JSON.parse(Buffer.from(payload,'base64url'))}catch{fail(401,'session_required')}if(!Number.isSafeInteger(value.exp)||value.exp<Date.now()||value.exp>Date.now()+3601000)fail(401,'session_expired');id(value.id);return value}
 function outward(result){if(!result)return result;const {fileId,...safe}=result;if(safe.imageId){const expires=Math.min(safe.expiresAt,Date.now()+300000),payload=`image:${safe.sessionId}:${safe.imageId}:${expires}`;safe.imageUrl=`${(env.PUBLIC_API_BASE_URL||prefix).replace(/\/$/,'')}/api/images/${safe.imageId}?sessionId=${safe.sessionId}&expires=${expires}&signature=${sign(payload)}`;safe.requiresAuthorization=false;safe.urlExpiresAt=expires;}return safe}
 async function body(req){if(!req.headers['content-type']?.startsWith('application/json'))fail(415,'json_required');let n=0;const chunks=[];for await(const part of req){n+=part.length;if(n>24000)fail(413,'request_too_large');chunks.push(part)}let b;try{b=JSON.parse(Buffer.concat(chunks))}catch{fail(400,'invalid_json')}if(!b||typeof b!=='object'||Array.isArray(b))fail(400,'invalid_json');return b}
 const server=createServer(async(req,res)=>{
  const controller=new AbortController();active.add(controller);req.on('aborted',()=>controller.abort());res.on('close',()=>{if(!res.writableEnded)controller.abort()});const origin=req.headers.origin,cors=allowed.includes(origin)?origin:null;
  const send=(v,status=200)=>{if(res.destroyed)return;res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...(cors?{'Access-Control-Allow-Origin':cors,'Vary':'Origin','Access-Control-Allow-Methods':'GET,POST,OPTIONS','Access-Control-Allow-Headers':'Content-Type,Authorization','Access-Control-Max-Age':'600'}:{})});res.end(status===204?undefined:JSON.stringify(v))};
  try{
   if(origin&&!cors)fail(403,'origin_not_allowed');const u=new URL(req.url,'https://function.invalid'),path=u.pathname.startsWith(prefix+'/')?u.pathname.slice(prefix.length):u.pathname;
   if(req.method==='OPTIONS'){if(!cors)fail(403,'origin_required');return send(null,204)}
   if(path==='/api/health'&&req.method==='GET'){let provider=false;try{configuration(env);provider=Boolean(env.YUNZHU_API_KEY)}catch{}return send({ok:true,service:'flow-space-api',version:'yunzhu-exhibition-v1',platform:'cloudbase',providerConfigured:provider,databaseConfigured:databaseConfiguration(env),databaseVerified:null,sessionConfigured:Boolean(env.EXHIBITION_ACCESS_CODE_HASH&&env.SESSION_SIGNING_KEY?.length>=32),privateStorageVerified:env.PRIVATE_STORAGE_VERIFIED==='true',aiEnabled:env.AI_ENABLED==='true',syncExecutionVerified:env.AI_SYNC_VERIFIED==='true',privateCleanupVerified:env.CLEANUP_SCHEDULE_VERIFIED==='true'&&Boolean(env.MAINTENANCE_TOKEN?.length>=32)})}
   if(['/api/reflections','/api/wordcloud'].includes(path)&&req.method==='GET'){const offset=Number(u.searchParams.get('offset')||0);if(!Number.isInteger(offset)||offset<0||offset>1000)fail(400,'invalid_pagination');const r=await store('public',{offset});return send({...r,nextOffset:r.reflections.length===20?offset+20:null})}
   if(req.method==='GET'&&path.startsWith('/api/images/')){const imageId=id(path.split('/').at(-1)),sid=id(u.searchParams.get('sessionId')),expires=Number(u.searchParams.get('expires')),sig=u.searchParams.get('signature')||'';if(!Number.isSafeInteger(expires)||expires<Date.now()||expires>Date.now()+301000||!equal(sign(`image:${sid}:${imageId}:${expires}`),sig))fail(401,'image_link_expired');const asset=await store('asset',{sessionId:sid,imageId}),image=await storage.read(asset);res.writeHead(200,{'Content-Type':image.mime,'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff',...(cors?{'Access-Control-Allow-Origin':cors,Vary:'Origin'}:{})});return res.end(image.bytes)}
   if(req.method!=='POST')fail(404,'not_found');
   if(path==='/api/admin/cleanup'){if(!env.MAINTENANCE_TOKEN||env.MAINTENANCE_TOKEN.length<32||!equal(credential(req),env.MAINTENANCE_TOKEN))fail(401,'admin_required');const r=await store('cleanup',{});await storage.remove(r.fileIds);await store('cleanup_ack',{fileIds:r.fileIds});return send({ok:true,removed:r.fileIds.length})}
   if(!cors)fail(403,'origin_required');
   const b=await body(req);
   if(path==='/api/session'){await store('auth_limit',{});if(!env.EXHIBITION_ACCESS_CODE_HASH||!equal(hash(text(b.accessCode,256)),env.EXHIBITION_ACCESS_CODE_HASH))fail(401,'invalid_access_code');const sid=randomUUID(),exp=Date.now()+3600000,payload=Buffer.from(JSON.stringify({id:sid,exp})).toString('base64url'),token=payload+'.'+sign(payload);await store('session',{id:sid});return send({sessionId:sid,token,expiresAt:exp})}
   const v=session(req);if(b.sessionId!==v.id)fail(403,'session_mismatch');await store('check',{sessionId:v.id});
   if(path==='/api/wordcloud/preview'){const preview=previewReflection(b.text);return send({text:preview.text,keywords:preview.keywords,status:preview.status})}
   if(['/api/reflections','/api/wordcloud/share'].includes(path)){if(b.consent!==true)fail(400,'explicit_consent_required');const p=previewReflection(b.text);return send(await store('share',{sessionId:v.id,requestId:id(b.submissionId||b.requestId),consent:true,...p}))}
   if(path==='/api/tasks/status'){const r=await store('result',{sessionId:v.id,requestId:id(b.requestId)});return send({...r,result:outward(r.result)})}
   const kind=path==='/api/world/generate'?'world':path==='/api/world/edit'?'edit':path==='/api/reflection/generate'?'reflection':null;
   if(!kind)fail(404,'not_found');
   if(env.AI_ENABLED!=='true')fail(503,'ai_disabled');if(env.AI_SYNC_VERIFIED!=='true')fail(503,'gateway_execution_limits_unverified');if(env.PRIVATE_STORAGE_VERIFIED!=='true')fail(503,'private_storage_not_verified');if(env.CLEANUP_SCHEDULE_VERIFIED!=='true'||!env.MAINTENANCE_TOKEN||env.MAINTENANCE_TOKEN.length<32)fail(503,'private_cleanup_not_verified');
   configuration(env);if(!env.YUNZHU_API_KEY)fail(503,'provider_not_configured');sign('preflight');const rid=id(b.requestId),input={idealInput:text(b.idealInput,2000)};if(kind!=='world')input.realityInput=text(b.realityInput,4500);
   let reference;
   if(kind==='edit'){input.referenceImageId=id(b.referenceImageId);reference=await store('asset',{sessionId:v.id,imageId:input.referenceImageId});if(reference.referenceImageId)fail(400,'reference_must_be_original_world')}
   if(kind==='reflection'){input.worldImageId=id(b.worldImageId);input.editedImageId=id(b.editedImageId);input.worldSpec=(await store('asset',{sessionId:v.id,imageId:input.worldImageId})).worldSpec;const edited=await store('asset',{sessionId:v.id,imageId:input.editedImageId});if(edited.referenceImageId!==input.worldImageId)fail(400,'image_pair_mismatch');input.revisedWorldSpec=edited.revisedWorldSpec}
   const r=await store('reserve',{sessionId:v.id,requestId:rid,kind,hash:hash(JSON.stringify(input)),concurrency:Math.min(4,Math.max(1,Number(env.AI_MAX_CONCURRENT)||2)),dailyMax:Math.min(100,Math.max(1,Number(env.AI_DAILY_MAX)||20))});
   if(r.cached)return send({...outward(r.result),cached:true});
   try{
    let result;
    if(kind==='reflection')result={sessionId:v.id,requestId:rid,status:'complete',text:await ai.reflection({ideal:input.idealInput,daily:input.realityInput,worldSpec:input.worldSpec,revisedWorldSpec:input.revisedWorldSpec},controller.signal)};
    else{
     const plan=kind==='world'?await ai.plan({ideal:input.idealInput,confirmed:true},controller.signal):await ai.editPlan({...input,worldSpec:reference.worldSpec},controller.signal);
     const image=await ai.image(kind==='world'?plan.prompt:plan.instruction,kind==='edit'?await storage.read(reference):null,controller.signal);
     const asset=await storage.put(v.id,rid,image);result={...asset,sessionId:v.id,imageId:rid,requestId:rid,status:'complete',imageUrl:`${prefix}/api/images/${rid}`,requiresAuthorization:true,expiresAt:v.exp,...(kind==='world'?{worldSpec:plan}:{referenceImageId:input.referenceImageId,revisedWorldSpec:plan.revisedWorldSpec,worldSpec:plan.revisedWorldSpec})};
    }
    await store('finish',{sessionId:v.id,requestId:rid,status:'complete',result});return send(outward(result));
   }catch(e){try{await store('finish',{sessionId:v.id,requestId:rid,status:'unknown',result:null})}catch{/* reservation remains durable: never retry a possibly billed operation automatically */}throw e}
  }catch(e){send({error:e instanceof Failure?e.code:'backend_unavailable'},e instanceof Failure?e.status:503)}finally{active.delete(controller)}
 });
 server.maxConnections=64;server.headersTimeout=10000;server.requestTimeout=15000;server.keepAliveTimeout=5000;
 server.stopCloud=()=>new Promise(resolve=>{for(const c of active)c.abort();server.close(resolve);server.closeAllConnections()});return server;
}
