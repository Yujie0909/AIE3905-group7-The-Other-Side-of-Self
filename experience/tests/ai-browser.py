"""Request-intercepted Chromium acceptance. No live paid API requests.
Uses saved prior real images as fixtures, not newly browser-generated AI images.
Run after starting Vite with the production API address on 5175.
"""
import json,time,uuid,os,zlib,struct
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
APP_URL=os.environ.get('FLOW_APP_URL','http://127.0.0.1:5175')
BASE='https://flow-space-d9gzw4xiiba0881b3-1524535587.ap-shanghai.app.tcloudbase.com/flow-space-api'
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'artifacts'/'ai-frontend';OUT.mkdir(parents=True,exist_ok=True)
ART=Path(os.environ.get('FLOW_AI_FIXTURE_DIR','/workspace/artifacts/flow-ai-live'))
def fixture_image(edited=False):
 path=ART/('edited.jpg' if edited else 'world.jpg')
 if path.exists():return path.read_bytes(),'image/jpeg'
 # Reproducible non-AI test fallback; never bundled into production.
 def chunk(tag,body):return struct.pack('>I',len(body))+tag+body+struct.pack('>I',zlib.crc32(tag+body)&0xffffffff)
 width,height=1376,768
 rows=b''.join(b'\x00'+bytes((80+y//8,70+y//10,110+(15 if edited else 0))) * width for y in range(height))
 return b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',width,height,8,2,0,0,0))+chunk(b'IDAT',zlib.compress(rows))+chunk(b'IEND',b''),'image/png'
SPEC=dict(environment='湖畔画室',role='画家',activities=['绘画'],emotions=['宁静'],lifestyle='自由',visualElements=['湖','画架'],explicitFacts=['湖畔画室'],artisticAdditions=[],uncertainties=[],questions=[],visual={k:'自然光画室' for k in ['subject','composition','environment','objects','lighting','colors','time','spatialRelations','mood']},prompt='A lakeside art studio with natural daylight')
REFLECTION=('湖畔的画室里，自然光落在画布上，也照见你为日常留下的温柔。咖啡、纸页与夜晚的音乐，并没有把你带离那个自由创作的自己，而是让那份向往有了可触摸的形状。不必把此刻当作抵达之前的空白，你已经在阅读、聆听与表达之间，慢慢画出属于自己的生活。')
class Fixture:
 def __init__(self):self.calls=[];self.jobs={};self.shares={};self.published=False;self.delay=0;self.fail_world=False;self.refreshes=0;self.auth_fail=False
 def route(self,route):
  r=route.request;path=r.url.split('/flow-space-api')[-1].split('?')[0];headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'Content-Type,Authorization','Access-Control-Allow-Methods':'GET,POST,OPTIONS'}
  def out(v,status=200):route.fulfill(status=status,headers=headers,content_type='application/json',body=json.dumps(v,ensure_ascii=False))
  if r.method=='OPTIONS':return out({},204)
  body=json.loads(r.post_data or '{}');self.calls.append((path,body))
  if path=='/api/session':return out({'error':'invalid_access_code'},401) if self.auth_fail else out(dict(sessionId=str(uuid.uuid4()),token='mock-browser-token',expiresAt=int(time.time()*1000)+86400000))
  if path.startswith('/api/images/'):
   is_edit=any(k==path.rsplit('/',1)[-1] and v.get('referenceImageId') for k,v in self.jobs.items())
   raw,mime=fixture_image(is_edit)
   return route.fulfill(status=200,headers=headers,content_type=mime,body=raw)
  if path in ['/api/world/generate','/api/world/edit']:
   rid=body['requestId'];is_edit=path.endswith('/edit');result=dict(sessionId=body['sessionId'],requestId=rid,imageId=rid,imageUrl=BASE+'/api/images/'+rid+'?signature=fixture',worldSpec=SPEC,status='complete',width=1376,height=768,expiresAt=int(time.time()*1000)+86400000,urlExpiresAt=int(time.time()*1000)+300000)
   if is_edit:result.update(referenceImageId=body['referenceImageId'],revisedWorldSpec=SPEC)
   self.jobs[rid]=result
   if self.delay:time.sleep(self.delay)
   if self.fail_world and not is_edit:return out({'error':'provider_outcome_unknown'},504)
   return out(result)
  if path=='/api/reflection/generate':
   result=dict(sessionId=body['sessionId'],requestId=body['requestId'],status='complete',text=REFLECTION);self.jobs[body['requestId']]=result;return out(result)
  if path=='/api/tasks/status':
   self.refreshes+=1;result=self.jobs.get(body['requestId']);
   if result:
    result={**result}
    if 'imageUrl' in result:result.update(imageUrl=result['imageUrl']+'&refresh='+str(self.refreshes),urlExpiresAt=int(time.time()*1000)+300000)
    return out(dict(status='complete',result=result))
   return out({'error':'request_conflict'},409)
  if path=='/api/wordcloud/preview':return out(dict(text=body['text'],keywords=['平静','绘画'],status='pending'))
  if path=='/api/reflections' and r.method=='POST':
   assert body['consent'] is True
   replay=body['submissionId'] in self.shares;self.shares[body['submissionId']]=body['text'];return out(dict(saved=True,replayed=replay,status='pending'))
  if path in ['/api/reflections','/api/wordcloud']:
   words=[dict(word=w,frequency=n) for w,n in [('自由',10),('平静',7),('绘画',4),('阅读',2),('陪伴',1)]] if self.published else []
   return out(dict(words=words,reflections=[dict(id='public-fixture',text='绘画与阅读让我平静。',keywords=['平静','绘画'],created_at='2026-12-03')] if self.published else [],nextOffset=None))
  raise AssertionError('Unexpected API call '+path)
def click(page,name):page.get_by_role('button',name=name,exact=True).click();page.locator('.scene-frame[data-navigation-state="idle"]').wait_for()
def screenshot(page,n,width):
 page.locator('.ai-generated-view img').evaluate_all('(imgs)=>Promise.all(imgs.map(i=>i.decode().catch(()=>{})))')
 page.evaluate('()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))')
 for image in page.locator('.ai-generated-view img').all():assert image.evaluate('(i)=>i.naturalWidth>0')
 page.screenshot(path=str(OUT/f'mock-page{n:02d}-{width}.png'),full_page=True)
def authorize(page):
 click(page,'开始体验');page.get_by_label('展览口令',exact=True).fill('fixture-exhibition-code');page.get_by_role('button',name='授权本次体验',exact=True).click();page.locator('[data-static-page="2"][data-background-ready="true"]').wait_for();page.locator('.scene-frame[data-navigation-state="idle"]').wait_for()
def complete(page,f,width,shots=True):
 page.goto(APP_URL);page.get_by_role('button',name='开始体验',exact=True).wait_for()
 if shots:screenshot(page,1,width)
 authorize(page)
 if shots:screenshot(page,2,width)
 page.get_by_label('写下你向往的生活',exact=True).fill('我希望住在靠近湖泊的小房子里，成为自由画家，在自然光里绘画。')
 click(page,'构建我的世界');page.locator('.ai-generated-view img').wait_for();expect(page.locator('.ai-generated-view img')).to_have_js_property('complete',True)
 assert page.locator('.ai-generated-view').evaluate('(e)=>{const r=e.getBoundingClientRect();return Math.abs(r.width-innerWidth)<2&&Math.abs(r.height-innerHeight)<2&&Math.abs(r.x)<2&&Math.abs(r.y)<2}')
 if shots:screenshot(page,3,width)
 before=sum(p=='/api/world/generate' for p,_ in f.calls)
 click(page,'重新生成');assert sum(p=='/api/world/generate' for p,_ in f.calls)==before
 page.get_by_label('关闭提示').click()
 click(page,'继续探索');click(page,'作息与睡眠');click(page,'兴趣与爱好');page.get_by_label('也可以自由分享',exact=True).fill('我每天喝咖啡，晚上听音乐。')
 if shots:screenshot(page,4,width)
 page.get_by_label('慢慢聊聊',exact=True).click();click(page,'晚睡晚起');page.get_by_label('下一项 / 看见另一种可能',exact=True).last.click();click(page,'阅读与学习');page.get_by_label('下一项 / 看见另一种可能',exact=True).last.click()
 page.locator('[data-static-page="5"] .ai-generated-view img').wait_for()
 payload=next(b for p,b in f.calls if p=='/api/world/edit');assert all(x in payload['realityInput'] for x in ['晚睡晚起','阅读与学习','每天喝咖啡','晚上听音乐']);assert payload['referenceImageId']==next(b['requestId'] for p,b in f.calls if p=='/api/world/generate')
 assert page.locator('.ai-generated-view').evaluate('(e)=>{const r=e.getBoundingClientRect();return Math.abs(r.width-innerWidth)<2&&Math.abs(r.height-innerHeight)<2}')
 assert page.locator('video,input[type=range]').count()==0
 if shots:screenshot(page,5,width)
 click(page,'再次与自己相遇');expect(page.locator('.mirror-message-scroll')).to_contain_text(REFLECTION)
 if shots:screenshot(page,6,width)
 page.get_by_label('留一句话给此刻的自己',exact=True).fill('绘画与阅读，让我感到平静。');click(page,'收好此刻的心声');expect(page.get_by_text('建议关键词：平静、绘画')).to_be_visible()
 page.screenshot(path=str(OUT/f'mock-consent-{width}.png'))
 assert not f.shares
 click(page,'愿意分享');page.locator('[data-static-page="7"]').wait_for();expect(page.locator('.voices-static-approved')).to_contain_text('个人预览');expect(page.locator('.voices-static-cloud button')).to_have_count(0)
 f.published=True;click(page,'刷新心声');expect(page.locator('.voices-static-cloud button')).to_have_count(5)
 if shots:screenshot(page,7,width)
 assert len(f.shares)==1
 assert [p for p,b in f.calls].count('/api/world/generate')==1
 assert [p for p,b in f.calls].count('/api/world/edit')==1
 assert [p for p,b in f.calls].count('/api/reflection/generate')==1
 assert not page.evaluate('document.documentElement.scrollWidth > innerWidth+2')
 click(page,'带着此刻的自己，继续前行');assert page.evaluate('sessionStorage.getItem("flow-experience-tab-v1")') is None;assert page.evaluate('localStorage.length')==0
 click(page,'开始体验');expect(page.get_by_label('展览口令',exact=True)).to_have_value('');click(page,'取消')
if __name__=='__main__':
 results=[]
 with sync_playwright() as p:
  browser=p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox'])
  for width,height in [(1920,1080),(1440,900),(1536,864),(1280,800)]:
   ctx=browser.new_context(viewport={'width':width,'height':height},reduced_motion='reduce');f=Fixture();ctx.route(BASE+'/**',f.route);page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
   complete(page,f,width);assert not errors,errors;results.append(dict(viewport=[width,height],appUrl=APP_URL,sevenPages=True,mock=True,modelCallsObserved={'world':1,'edit':1,'reflection':1},consoleErrors=errors));ctx.close();print('PASS',width,height,flush=True)
  browser.close()
 (OUT/'results.json').write_text(json.dumps(results,ensure_ascii=False,indent=2))
 print('ALL MOCK BROWSER CHECKS PASSED. Live model calls: 0.')
