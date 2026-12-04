import {boundedJson} from './yunzhu.mjs';
import {fail} from './errors.mjs';
import {databaseConfiguration} from './rdb-http.mjs';
export function exhibitionStore(env,transport=fetch){
 if(!databaseConfiguration(env))fail(503,'database_not_configured');
 const endpoint=`https://${env.CLOUDBASE_ENV_ID}.api.tcloudbasegateway.com/v1/rdb/rest/rpc/flow_exhibition_rpc`;
 return async(operation,payload={})=>{
  const c=new AbortController(),timer=setTimeout(()=>c.abort(),10000);
  try{let r;try{r=await transport(endpoint,{method:'POST',redirect:'error',headers:{Authorization:`Bearer ${env.CLOUDBASE_SERVER_API_KEY}`,'Content-Type':'application/json'},body:JSON.stringify({p_operation:operation,p_payload:payload}),signal:c.signal})}catch{fail(503,'database_unavailable')}
   const v=await boundedJson(r,256000);if(!r.ok){const status={execution_busy:429,quota_exceeded:429,session_invalid:401,request_conflict:409,request_already_reserved:409,reference_not_owned:403};if(Object.hasOwn(status,v.message))fail(status[v.message],v.message);fail(503,['PGRST202','42883','42P01'].includes(v.code)?'database_migration_required':'database_unavailable')}
   if(!v||typeof v!=='object'||Array.isArray(v))fail(503,'invalid_database_response');return v;
  }finally{clearTimeout(timer)}
 };
}
