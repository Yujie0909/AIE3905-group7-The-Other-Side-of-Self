import {useEffect,useRef,useState,type RefObject} from 'react';

type Phase='idle'|'requesting'|'recording'|'recognizing'|'success'|'error';
type Result={isFinal:boolean;0:{transcript:string}};
type Recognition={lang:string;continuous:boolean;interimResults:boolean;onstart:(()=>void)|null;onresult:((event:{results:ArrayLike<Result>})=>void)|null;onerror:((event:{error:string})=>void)|null;onend:(()=>void)|null;onspeechend:(()=>void)|null;start:()=>void;stop:()=>void;abort?:()=>void};
type Session={prefix:string;expected:string;finalText:string;interim:string;stream?:MediaStream;recognition?:Recognition;timer?:ReturnType<typeof setTimeout>;observer?:MutationObserver;stopping:boolean;started:boolean};
const recognitionConstructor=()=>{const w=window as unknown as {SpeechRecognition?:new()=>Recognition;webkitSpeechRecognition?:new()=>Recognition};return typeof w.SpeechRecognition==='function'?w.SpeechRecognition:typeof w.webkitSpeechRecognition==='function'?w.webkitSpeechRecognition:undefined};
export const voicePrivacy='语音识别可能将麦克风音频发送至浏览器提供商的语音服务。本网站不录制、保存或另行上传原始音频。你可以随时停止，并改用文字输入。';

// Web Speech results are cumulative: replace interim revisions, never append them twice.
export function recognitionDraft(prefix:string,results:ArrayLike<Result>){
 const all=Array.from(results),finalText=all.filter(x=>x.isFinal).map(x=>x[0].transcript).join(''),interim=all.filter(x=>!x.isFinal).map(x=>x[0].transcript).join('');
 return {finalText,interim,text:(prefix+finalText+interim).slice(0,2000)};
}
export function voiceDiagnostic(error:unknown,source:'device'|'recognition'){
 const name=typeof error==='string'?error:error&&typeof error==='object'&&'name' in error?String(error.name):'unknown';
 const code=source==='recognition'&&name==='NotAllowedError'?'not-allowed':name;
 const messages:Record<string,string>={
  NotAllowedError:'设备麦克风权限被拒绝。请检查浏览器的网站麦克风权限，以及系统隐私设置中该浏览器的麦克风权限，再点击重试。',
  PermissionDeniedError:'设备麦克风权限被拒绝，请在浏览器及系统设置中允许后再次点击。',
  'not-allowed':'浏览器未允许启动语音识别，可能涉及网站或系统权限、用户手势或浏览器策略。设备已允许时，也请检查浏览器的语音识别设置，再点击重试。',
  'service-not-allowed':'浏览器语音服务不可用或未获授权；这不等同于设备麦克风被拒绝。请检查浏览器/系统语音识别设置，或使用文字输入。',
  NotFoundError:'未检测到可用麦克风，请连接或选择输入设备，再点击重试。',DevicesNotFoundError:'未检测到可用麦克风，请连接输入设备。',
  NotReadableError:'设备被占用或无法读取，请关闭其他占用麦克风的程序，并检查系统输入设备。',TrackStartError:'设备无法读取，请检查占用程序和系统输入设备。',
  'audio-capture':'语音服务无法采集音频，请检查输入设备和系统麦克风权限；也可能是设备占用。',
  network:'浏览器语音服务网络连接失败，可能受网络或地区限制。不是设备权限的判定，可继续使用文字输入。',
  'no-speech':'没有检测到有效语音。请确认输入设备及音量，靠近麦克风说话后重试。',
  aborted:'语音识别已中断，现有文字已保留；可以再次点击或继续文字输入。',
  'language-not-supported':'当前浏览器语音服务不支持所请求的中文识别，请使用文字输入或更换支持普通话的浏览器。',
  InvalidStateError:'浏览器语音服务尚未结束上次操作，请稍候再次点击。'
 };
 return {code:`${source}:${code}`,message:(messages[code]||'语音识别暂不可用，现有文字已保留，可重试或使用文字输入。')+`（${source==='device'?'设备':'语音服务'}：${code}）`};
}

/** Native recognition owns its own audio capture. No permission preflight,
 * async getUserMedia probe or blocking confirm may precede native start(). */
export function useMicrophoneInput(value:string,onChange:(text:string)=>void,owner:RefObject<HTMLDivElement|null>,consented=false,onConsent?:()=>void){
 const [phase,setPhase]=useState<Phase>('idle'),[notice,setNotice]=useState(''),[errorCode,setErrorCode]=useState(''),[needsConsent,setNeedsConsent]=useState(false);
 const session=useRef<Session|null>(null),mounted=useRef(false),localConsent=useRef(false),live=useRef({value,onChange});live.current={value,onChange};
 const pending=['requesting','recording','recognizing'].includes(phase);
 function tracks(s:Session){const stream=s.stream;s.stream=undefined;for(const track of stream?.getTracks()||[]){track.onended=null;track.stop()}}
 function cleanup(s:Session){clearTimeout(s.timer);s.observer?.disconnect();tracks(s);const r=s.recognition;s.recognition=undefined;if(r){r.onstart=r.onresult=r.onerror=r.onend=r.onspeechend=null;try{if(r.abort)r.abort();else r.stop()}catch{/* already ended */}}}
 function finish(s:Session,state:Phase,message:string,code=''){if(session.current!==s)return;session.current=null;cleanup(s);if(mounted.current){setPhase(state);setNotice(message);setErrorCode(code)}}
 function failed(s:Session,error:unknown,source:'device'|'recognition'){const d=voiceDiagnostic(error,source);finish(s,'error',d.message,d.code)}
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;const s=session.current;session.current=null;if(s)cleanup(s)}},[]);
 // User edits win; onend never reconstructs or overwrites the input.
 useEffect(()=>{const s=session.current;if(s&&value!==s.expected)finish(s,'idle','已保留你的修改，语音输入已停止。')},[value]);
 function makeSession(){const s:Session={prefix:live.current.value,expected:live.current.value,finalText:'',interim:'',stopping:false,started:false};session.current=s;setErrorCode('');setPhase('requesting');const frame=owner.current?.closest<HTMLElement>('.scene-frame');if(frame){s.observer=new MutationObserver(()=>{if(frame.dataset.navigationState!=='idle')finish(s,'idle','')});s.observer.observe(frame,{attributes:true,attributeFilter:['data-navigation-state']})}return s}
 function stop(){const s=session.current;if(!s||s.stopping)return;s.stopping=true;if(!s.recognition||!s.started){finish(s,'idle','已取消本次语音输入，现有文字已保留。');return}setPhase('recognizing');setNotice('正在完成识别，请稍候…');s.timer=setTimeout(()=>finish(s,s.finalText?'success':'idle','已停止语音，现有文字可编辑后提交。'),4000);try{s.recognition.stop()}catch(e){failed(s,e,'recognition')}}
 function startNative(Ctor:new()=>Recognition){
  if(session.current)return;const s=makeSession(),current=()=>mounted.current&&session.current===s;setNotice('正在启动浏览器语音识别，请按浏览器提示授权；再次点击可取消。');
  try{const r=new Ctor();s.recognition=r;r.lang='zh-CN';r.continuous=true;r.interimResults=true;
   r.onstart=()=>{if(current()){s.started=true;setPhase('recording');setNotice('正在聆听，再次点击结束。')}};
   r.onspeechend=()=>{if(current()){setPhase('recognizing');setNotice('正在整理识别文字…')}};
   r.onresult=e=>{if(!current())return;const draft=recognitionDraft(s.prefix,e.results);s.finalText=draft.finalText;s.interim=draft.interim;s.expected=draft.text;live.current.onChange(draft.text);setPhase(s.stopping||s.interim?'recognizing':'recording');setNotice(s.interim?'识别中，临时文字会自动更新。':'文字已更新，可停止后编辑提交。')};
   r.onerror=e=>{if(!current())return;if(e.error==='aborted'&&s.stopping)finish(s,'idle','已停止识别，现有文字已保留。');else failed(s,e.error,'recognition')};
   r.onend=()=>{if(current())finish(s,s.finalText?'success':s.interim?'idle':'error',s.finalText?'识别完成，可编辑文字后提交。':s.interim?'已保留暂存识别文字，请确认并编辑后提交。':'未取得识别文字，请再次点击或使用文字输入。',s.finalText||s.interim?'':'recognition:no-speech')};
   r.start(); // Synchronous in the explicit consent/microphone click stack.
  }catch(e){failed(s,e,'recognition')}
 }
 async function checkDevice(){
  if(!navigator.mediaDevices?.getUserMedia){setPhase('error');setErrorCode('device:unsupported');setNotice('此浏览器没有语音识别或麦克风设备接口，请使用文字输入。');return}
  const s=makeSession();setNotice('此浏览器不支持语音转文字，正在检查设备；不会保存音频。');
  try{const stream=await navigator.mediaDevices.getUserMedia({audio:true});if(!mounted.current||session.current!==s){stream.getTracks().forEach(t=>t.stop());return}s.stream=stream;if(!stream.getAudioTracks().some(t=>t.readyState==='live'))throw new DOMException('No live audio track','NotFoundError');finish(s,'idle','麦克风设备可用，但此浏览器未提供语音转文字接口。未转写或保存音频，请使用文字输入或更换浏览器。','recognition:unsupported')}
  catch(e){if(session.current===s)failed(s,e,'device')}
 }
 function begin(){if(!window.isSecureContext){setPhase('error');setErrorCode('device:insecure-context');setNotice('麦克风需要 HTTPS 安全连接，请使用文字输入。');return}if(live.current.value.length>=2000){setNotice('输入已达长度上限，请先编辑文字。');return}const Ctor=recognitionConstructor();if(Ctor){if(!consented&&!localConsent.current){setNeedsConsent(true);return}startNative(Ctor)}else void checkDevice()}
 function approve(){localConsent.current=true;onConsent?.();setNeedsConsent(false);begin();owner.current?.querySelector<HTMLButtonElement>('.mic')?.focus({preventScroll:true})}
 return {phase,notice,errorCode,pending,needsConsent,approve,cancelConsent:()=>{setNeedsConsent(false);owner.current?.querySelector<HTMLButtonElement>('.mic')?.focus({preventScroll:true})},toggle:()=>{if(session.current)stop();else begin()}};
}
