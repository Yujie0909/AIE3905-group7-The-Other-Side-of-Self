// Code-only deployment: never copies envVariables from a local config to cloud.
// CLI credentials stay in the CLI's own private config store.
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
const cli=process.env.TCB_BIN||'tcb',envId='flow-space-d9gzw4xiiba0881b3',name='flow-space-api';
const dir=resolve(fileURLToPath(new URL('../artifacts/cloudbase/function',import.meta.url)));
const call=args=>{const r=spawnSync(cli,[...args,'-e',envId,'--region','ap-shanghai','--json'],{encoding:'utf8',maxBuffer:8*1024*1024});if(r.status!==0)throw Error('CloudBase CLI failed; raw config/error output withheld to protect secrets');try{return JSON.parse(r.stdout).data}catch{throw Error('CLI did not return JSON; deployment state must be checked before retry')}};
const before=call(['fn','detail',name]);if(before.Type!=='HTTP'||before.Runtime!=='Nodejs20.19')throw Error('Unexpected existing function type/runtime');
if(before.Timeout!==180)throw Error('Lifecycle lease requires verified 180-second runtime');
const migration=call(['db','execute','--sql',"SELECT position('lease_expires_at>t' in pg_get_functiondef('public.flow_exhibition_rpc(text,jsonb)'::regprocedure))>0 AND position('recover_storage' in pg_get_functiondef('public.flow_exhibition_rpc(text,jsonb)'::regprocedure))>0 AS ready"]);
const migrationRow=typeof migration.Rows?.[0]==='string'?JSON.parse(migration.Rows[0]):migration.Rows?.[0];if(![true,'true','t'].includes(migrationRow?.[0]))throw Error('Apply 0004_task_lifecycle.sql before deploying this code');
const temp=mkdtempSync(resolve(tmpdir(),'flow-code-update-'));
try{
 const config=resolve(temp,'cloudbaserc.json');writeFileSync(config,JSON.stringify({envId,functions:[{name,type:'HTTP',dir,runtime:'Nodejs20.19'}]}),{mode:0o600});
 call(['fn','code','update',name,'--config-file',config,'--dir',dir,'--deployMode','zip']);
 let after=call(['fn','detail',name]);for(let attempt=0;after.Status==='Updating'&&attempt<40;attempt++){await new Promise(resolve=>setTimeout(resolve,3000));after=call(['fn','detail',name])}if(after.Status!=='Active')throw Error('Function did not reach Active; inspect cloud status before retry');const a=before.Environment?.Variables||[],b=after.Environment?.Variables||[];
 if(a.some(v=>!b.some(w=>v.Key===w.Key&&v.Value===w.Value)))throw Error('Environment-variable preservation verification failed');
 console.log(JSON.stringify({functionName:name,type:after.Type,runtime:after.Runtime,state:after.Status,timeout:after.Timeout,memory:after.MemorySize,variablesPreserved:true,configuredNames:b.map(v=>v.Key)}));
}finally{rmSync(temp,{recursive:true,force:true})}
