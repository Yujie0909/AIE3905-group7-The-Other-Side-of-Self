"""Mock native ASR + actual Chromium virtual-device permissions/lifecycle.
Never claims Mac hardware or real Chinese recognition has passed.
"""
import os,json,runpy
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
f=runpy.run_path(str(Path(__file__).with_name('ai-browser.py')),run_name='fixtures');BASE=f['BASE'];APP=os.environ.get('FLOW_APP_URL','http://127.0.0.1:5176');OUT=f['OUT'];OUT.mkdir(exist_ok=True,parents=True)
MOCK=r'''(() => {
 window.__voice={instances:[],startCalls:0,stopCalls:0,abortCalls:0,queryCalls:0,gumCalls:0,activation:[],streams:[]};
 const real=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
 navigator.mediaDevices.getUserMedia=async c=>{window.__voice.gumCalls++;const s=await real(c);window.__voice.streams.push(s);if(window.__holdAudio)await new Promise(resolve=>window.__releaseAudio=resolve);return s};
 navigator.permissions.query=async()=>{window.__voice.queryCalls++;return {state:'denied'}};
 class Native {
  constructor(){window.__voice.instances.push(this)}
  start(){window.__voice.startCalls++;window.__voice.activation.push(navigator.userActivation.isActive);queueMicrotask(()=>this.onstart?.())}
  stop(){window.__voice.stopCalls++;queueMicrotask(()=>this.onend?.())}
  abort(){window.__voice.abortCalls++}
 }
 window.SpeechRecognition=Native;window.webkitSpeechRecognition=undefined;
 window.__emitVoice=(text,final=false,second='')=>{const r=window.__voice.instances.at(-1);const results=[{isFinal:final,0:{transcript:text}}];if(second)results.push({isFinal:false,0:{transcript:second}});r.onresult?.({results})};
 window.__voiceError=code=>window.__voice.instances.at(-1).onerror?.({error:code});
})();'''
def enter(page,static=False):
 page.goto(APP);f['click'](page,'开始体验')
 if static:f['click'](page,'先浏览静态场景')
 else:
  page.get_by_label('展览口令',exact=True).fill('fixture-exhibition-code');page.get_by_role('button',name='授权本次体验',exact=True).click()
 page.locator('[data-static-page="2"]').wait_for();page.locator('.scene-frame[data-navigation-state=idle]').wait_for()
def start(page,first=False):
 page.get_by_role('button',name='开始语音输入',exact=True).click()
 if first:
  expect(page.get_by_role('dialog',name='语音识别隐私确认')).to_be_visible();page.get_by_role('button',name='同意并开始语音识别',exact=True).click()
 page.locator('.voice-input[data-voice-state=recording]').wait_for()
def state(page):return page.evaluate('()=>({starts:__voice.startCalls,stops:__voice.stopCalls,aborts:__voice.abortCalls,queries:__voice.queryCalls,gum:__voice.gumCalls,activation:__voice.activation,langs:__voice.instances.map(r=>r.lang)})')
results=[]
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--use-fake-device-for-media-stream'])
 for prefix in ['SpeechRecognition','webkitSpeechRecognition']:
  c=b.new_context(viewport={'width':1440,'height':900},reduced_motion='reduce',permissions=['microphone']);c.add_init_script(MOCK)
  if prefix=='webkitSpeechRecognition':c.add_init_script('window.addEventListener("DOMContentLoaded",()=>{window.webkitSpeechRecognition=window.SpeechRecognition;window.SpeechRecognition=undefined},{once:true})')
  fx=f['Fixture']();c.route(BASE+'/**',fx.route);page=c.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)));enter(page)
  assert state(page)['starts']==0 and state(page)['gum']==0
  # Consent does not invoke media; cancel still permits typing and retry.
  page.get_by_role('button',name='开始语音输入',exact=True).click();assert state(page)['starts']==0;f['click'](page,'暂不使用语音');assert state(page)['starts']==0
  page.locator('textarea').fill('已有文字：');start(page,True);s=state(page);assert s['activation']==[True] and s['gum']==0 and s['queries']==0 and s['langs']==['zh-CN']
  for text,final,expected in [('想',False,'已有文字：想'),('想在湖边绘画',False,'已有文字：想在湖边绘画'),('想在湖边绘画。',True,'已有文字：想在湖边绘画。')]:
   page.evaluate('([t,v])=>__emitVoice(t,v)',[text,final]);expect(page.locator('textarea')).to_have_value(expected)
  page.get_by_role('button',name='停止语音输入',exact=True).click();expect(page.locator('.voice-input')).to_have_attribute('data-voice-state','success');assert state(page)['stops']==1 and state(page)['aborts']>=1
  start(page);page.locator('textarea').fill('用户手动修改，不能被旧语音覆盖。');expect(page.locator('.voice-input')).to_have_attribute('data-voice-state','idle');page.evaluate('__emitVoice("不该覆盖",true)');expect(page.locator('textarea')).to_have_value('用户手动修改，不能被旧语音覆盖。')
  # Real service codes must remain distinct; no permission query gates any retry.
  for code in ['not-allowed','service-not-allowed','audio-capture','network','no-speech','aborted']:
   start(page);page.evaluate('__voiceError',code);expect(page.locator('.voice-input')).to_have_attribute('data-voice-error-code','recognition:'+code);assert page.locator('.voice-input small').inner_text();assert state(page)['queries']==0
  start(page);f['click'](page,'构建我的世界');page.locator('.ai-generated-view img').wait_for();assert state(page)['aborts']>=9
  f['click'](page,'继续探索');page.locator('textarea').fill('每天喝咖啡、读书。');start(page);assert page.get_by_role('dialog',name='语音识别隐私确认').count()==0;page.evaluate('__emitVoice("晚上听音乐。",true)');expect(page.locator('textarea')).to_have_value('每天喝咖啡、读书。晚上听音乐。')
  f['click'](page,'跳过，继续旅程');page.locator('.ai-generated-view img').wait_for();f['click'](page,'再次与自己相遇');page.locator('.mirror-message-scroll').wait_for();start(page);f['click'](page,'退出体验 ↗');assert state(page)['aborts']>=10;assert page.evaluate('sessionStorage.length')==0;assert not errors,errors
  results.append({'kind':'mock-native-ASR','constructor':prefix,'directUserActivation':True,'zhCN':True,'cumulativeChinese':True,'manualEdits':True,'serviceErrorsDistinct':True,'cleanup':True,'noDuplicateCapture':True});c.close()
 # Actual browser permission changes and virtual audio capture; no native ASR exposed.
 c=b.new_context(viewport={'width':1440,'height':900},reduced_motion='reduce',permissions=['microphone']);c.add_init_script(MOCK);c.add_init_script('window.addEventListener("DOMContentLoaded",()=>{window.SpeechRecognition=undefined;window.webkitSpeechRecognition=undefined},{once:true})');fx=f['Fixture']();c.route(BASE+'/**',fx.route);page=c.new_page();enter(page,True);cdp=c.new_cdp_session(page);context_id=cdp.send('Target.getTargetInfo')['targetInfo']['browserContextId']
 cdp.send('Browser.setPermission',{'permission':{'name':'microphone'},'setting':'denied','origin':APP,'browserContextId':context_id});page.get_by_role('button',name='开始语音输入',exact=True).click();expect(page.locator('.voice-input')).to_have_attribute('data-voice-error-code','device:NotAllowedError');assert state(page)['gum']==1 and state(page)['queries']==0
 cdp.send('Browser.setPermission',{'permission':{'name':'microphone'},'setting':'granted','origin':APP,'browserContextId':context_id});page.get_by_role('button',name='开始语音输入',exact=True).click();expect(page.locator('.voice-input')).to_have_attribute('data-voice-error-code','recognition:unsupported');assert page.evaluate('__voice.streams.length')==1;assert page.evaluate('__voice.streams.every(s=>s.getTracks().every(t=>t.readyState==="ended"))');assert state(page)['queries']==0
 page.evaluate('window.__holdAudio=true');page.get_by_role('button',name='开始语音输入',exact=True).click();page.wait_for_function('typeof window.__releaseAudio==="function"');page.get_by_role('button',name='停止语音输入',exact=True).click();page.evaluate('__releaseAudio()');page.wait_for_function('__voice.streams.every(s=>s.getTracks().every(t=>t.readyState==="ended"))');
 results.append({'kind':'real-Chromium-virtual-device','permissionDeniedThenGranted':True,'stalePermissionsIgnored':True,'tracksStopped':True,'lateCaptureCancelled':True,'notASR':True});c.close();b.close()
 # Truly no physical microphone in this cloud environment.
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);c=b.new_context(reduced_motion='reduce',permissions=['microphone']);c.add_init_script('window.addEventListener("DOMContentLoaded",()=>{window.SpeechRecognition=undefined;window.webkitSpeechRecognition=undefined},{once:true})');fx=f['Fixture']();c.route(BASE+'/**',fx.route);page=c.new_page();enter(page,True);page.get_by_role('button',name='开始语音输入',exact=True).click();expect(page.locator('.voice-input')).to_have_attribute('data-voice-error-code','device:NotFoundError');results.append({'kind':'actual-cloud-device-absence','NotFoundError':True,'physicalMacASRVerified':False});b.close()
(OUT/'microphone-release-results.json').write_text(json.dumps(results,ensure_ascii=False,indent=2));print(json.dumps(results,ensure_ascii=False))
