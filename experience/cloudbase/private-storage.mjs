import {fail} from './errors.mjs';
import {imageBytes} from './yunzhu.mjs';
/** HTTP functions do not inherit event-function credentials. Use the official
 * server ApiKey and PG-mode private logical bucket inside the existing storage. */
export function privateStorage(env){
 let bucket;
 async function sdk(){if(env.PRIVATE_STORAGE_VERIFIED!=='true'||!env.CLOUDBASE_SERVER_API_KEY)fail(503,'private_storage_not_verified');if(!bucket){const m=await import('@cloudbase/node-sdk');const app=(m.default||m).init({env:env.CLOUDBASE_ENV_ID,accessKey:env.CLOUDBASE_SERVER_API_KEY});bucket=app.storage.from('flow-private')}return bucket}
 const path=v=>{if(typeof v!=='string'||!/^[-0-9a-f]{36}\/[-0-9a-f]{36}\.(png|jpg|webp)$/.test(v))fail(503,'invalid_storage_reference');return v};
 return {
  async put(sid,id,image){const s=await sdk(),ext={'image/png':'png','image/jpeg':'jpg','image/webp':'webp'}[image.mime],fileId=path(`${sid}/${id}.${ext}`);const r=await s.upload(fileId,image.bytes,{contentType:image.mime,upsert:false});if(r.error)fail(503,'storage_upload_failed');return {fileId,mime:image.mime,width:image.width,height:image.height}},
  async read(asset){const s=await sdk(),r=await s.download(path(asset.fileId));if(r.error||!r.data)fail(503,'storage_download_failed');const bytes=Buffer.from(await r.data.arrayBuffer());return imageBytes(bytes.toString('base64'),asset.mime)},
  async remove(fileIds){if(!fileIds.length)return;const r=await(await sdk()).remove(fileIds.map(path));if(r.error)fail(503,'storage_cleanup_incomplete')}
 };
}
