import {test} from 'node:test';
import assert from 'node:assert/strict';
import {recognitionDraft} from '../src/useMicrophoneInput.ts';
// Result-list fixtures test text reconciliation only, not microphone/ASR success.
const result=(text,isFinal)=>({0:{transcript:text},isFinal});
test('interim revisions replace the draft and final results are never duplicated',()=>{
 const prefix='已有文字：';
 assert.equal(recognitionDraft(prefix,[result('想',false)]).text,'已有文字：想');
 assert.equal(recognitionDraft(prefix,[result('想去看海',false)]).text,'已有文字：想去看海');
 const complete=[result('想去看海。',true),result('也想',false)];
 assert.equal(recognitionDraft(prefix,complete).text,'已有文字：想去看海。也想');
 assert.deepEqual(recognitionDraft(prefix,complete),recognitionDraft(prefix,complete));
 assert.equal(recognitionDraft(prefix,[result('想去看海。',true),result('也想休息。',true)]).text,'已有文字：想去看海。也想休息。');
});
test('recognition respects the existing input length limit',()=>{
 const draft=recognitionDraft('前'.repeat(1998),[result('新增文字',true)]);
 assert.equal(draft.text.length,2000);assert.ok(draft.text.endsWith('新增'));
});

test('device permission denial is not conflated with native speech service failures',async()=>{
 const {voiceDiagnostic}=await import('../src/useMicrophoneInput.ts');
 const device=voiceDiagnostic(new DOMException('Denied','NotAllowedError'),'device');
 const speech=voiceDiagnostic('not-allowed','recognition'),service=voiceDiagnostic('service-not-allowed','recognition');
 assert.equal(device.code,'device:NotAllowedError');assert.match(device.message,/设备麦克风权限被拒绝/);assert.equal(speech.code,'recognition:not-allowed');assert.notEqual(speech.message,device.message);assert.match(service.message,/不等同于设备麦克风被拒绝/);
 for(const code of ['NotFoundError','NotReadableError','audio-capture','network','no-speech','aborted'])assert.notEqual(voiceDiagnostic(code,code.startsWith('Not')?'device':'recognition').message,device.message);
});
