import {fail} from './errors.mjs';
import {imageBytes} from './yunzhu.mjs';
/** No anonymous writes, no arbitrary URLs, no browser SDK keys. All access is through
 * the execution role. Deployment must confirm the existing bucket is PRIVATE. */
export function privateStorage(env){
 let app;
 async function sdk(){if(env.PRIVATE_STORAGE_VERIFIED!=='true')fail(503,'private_storage_not_verified');if(!app){const m=await import('@cloudbase/node-sdk');app=(m.default||m).init({env:env.CLOUDBASE_ENV_ID})}return app}
 return {
  async put(sid,id,image){const s=await sdk(),ext={'image/png':'png','image/jpeg':'jpg','image/webp':'webp'}[image.mime];const r=await s.uploadFile({cloudPath:`flow-private/${sid}/${id}.${ext}`,fileContent:image.bytes});if(typeof r.fileID!=='string')fail(503,'storage_unavailable');return {fileId:r.fileID,mime:image.mime,width:image.width,height:image.height}},
  async read(asset){const s=await sdk(),r=await s.downloadFile({fileID:asset.fileId});if(!Buffer.isBuffer(r.fileContent))fail(503,'storage_unavailable');return imageBytes(r.fileContent.toString('base64'),asset.mime)},
  async remove(fileIds){if(!fileIds.length)return;const r=await(await sdk()).deleteFile({fileList:fileIds});if(!Array.isArray(r.fileList)||r.fileList.length!==fileIds.length||r.fileList.some(f=>f.code!=='SUCCESS'))fail(503,'storage_cleanup_incomplete')}
 };
}
