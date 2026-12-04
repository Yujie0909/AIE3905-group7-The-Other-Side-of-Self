"""Extra request-intercepted tests; absolutely no paid network requests."""
import runpy,json,time
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
fns=runpy.run_path(str(Path(__file__).with_name('ai-browser.py')),run_name='fixtures')
Fixture,BASE,OUT,authorize,click,APP_URL=[fns[k] for k in ['Fixture','BASE','OUT','authorize','click','APP_URL']]
class EdgeFixture(Fixture):
 def __init__(self):super().__init__();self.hold=False;self.held=[];self.quota=False;self.db_fail=False;self.image_failures=0
 def route(self,route):
  path=route.request.url.split('/flow-space-api')[-1].split('?')[0]
  if self.quota and path=='/api/world/generate':
   self.calls.append((path,json.loads(route.request.post_data)));return route.fulfill(status=429,headers={'Access-Control-Allow-Origin':'*'},content_type='application/json',body='{"error":"quota_exceeded"}')
  if self.hold and path=='/api/world/generate':self.held.append(route);return
  if self.db_fail and path=='/api/reflections' and route.request.method=='POST':
   self.calls.append((path,json.loads(route.request.post_data)));return route.fulfill(status=503,headers={'Access-Control-Allow-Origin':'*'},content_type='application/json',body='{"error":"database_unavailable"}')
  if path.startswith('/api/images/') and self.image_failures:
   self.image_failures-=1;return route.fulfill(status=401,headers={'Access-Control-Allow-Origin':'*'},body='expired')
  return super().route(route)
def prepare(browser,viewport={'width':1440,'height':900}):
 ctx=browser.new_context(viewport=viewport,reduced_motion='reduce');f=EdgeFixture();ctx.route(BASE+'/**',f.route);page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.goto(APP_URL);return ctx,f,page,errors
def generate(page):page.get_by_label('写下你向往的生活',exact=True).fill('我希望住在湖畔的小屋里，阅读与绘画。');click(page,'构建我的世界')
def until6(page):
 authorize(page);generate(page);page.locator('.ai-generated-view img').wait_for();click(page,'继续探索');page.get_by_label('也可以自由分享',exact=True).fill('每天喝咖啡，晚上听音乐。');click(page,'跳过，继续旅程');page.locator('.ai-generated-view img').wait_for();click(page,'再次与自己相遇');expect(page.locator('.mirror-message-scroll')).to_contain_text('湖畔')
def assert_layout(page):
 assert not page.evaluate('document.documentElement.scrollWidth>innerWidth+2')
 for selector in ['h1','.static-copy','.static-progress','.ai-generated-view','.evolution-static-next','.ideal-static-actions']:
  for el in page.locator(selector).all():
   box=el.bounding_box();assert box and box['y']>=-2 and box['y']+box['height']<=page.viewport_size['height']+2,(selector,box,page.viewport_size)
results=[]
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 # Explicit static browsing remains usable without authorizing or calling a model.
 c,f,pg,errors=prepare(b);click(pg,'开始体验');click(pg,'先浏览静态场景');pg.get_by_label('写下你向往的生活',exact=True).fill('只浏览静态场景，不发起AI生成');click(pg,'构建我的世界');expect(pg.get_by_text('静态场景浏览 · 尚未请求 AI')).to_be_visible();click(pg,'继续探索');click(pg,'跳过，继续旅程');click(pg,'再次与自己相遇');click(pg,'跳过 / 仅留给自己');expect(pg.locator('[data-static-page="7"]')).to_be_visible();assert not any(path in ['/api/session','/api/world/generate','/api/world/edit','/api/reflection/generate'] for path,_ in f.calls);assert not errors;c.close();results.append('static-seven-pages-without-auth-or-paid-calls')
 # Wrong code never enters experience or saves credentials.
 c,f,pg,errors=prepare(b);f.auth_fail=True;click(pg,'开始体验');pg.get_by_label('展览口令',exact=True).fill('wrong-fixture');click(pg,'授权本次体验');expect(pg.get_by_role('alert')).to_contain_text('口令不正确');assert pg.evaluate('sessionStorage.length')==0;pg.screenshot(path=str(OUT/'mock-error-access.png'));c.close();results.append('wrong-code')
 # 504 becomes a status query of the same ID; no automatic paid retry.
 c,f,pg,errors=prepare(b);f.fail_world=True;authorize(pg);generate(pg);pg.locator('.ai-generated-view img').wait_for();assert sum(path=='/api/world/generate' for path,_ in f.calls)==1;assert f.refreshes>=1
 # Expired URL refreshes the existing task; no new generation.
 pg.evaluate('()=>{const k="flow-experience-tab-v1",v=JSON.parse(sessionStorage.getItem(k));v.ai.world.result.urlExpiresAt=Date.now()-1000;sessionStorage.setItem(k,JSON.stringify(v))}');pg.reload();click(pg,'继续上次体验');pg.locator('.ai-generated-view img').wait_for();pg.wait_for_function('document.querySelector(".ai-generated-view img")?.naturalWidth>0');assert sum(path=='/api/world/generate' for path,_ in f.calls)==1;assert not errors;c.close();results.append('504-query-only-and-expired-link')
 # Persistent image failure has one automatic refresh only, then requires a user action.
 c,f,pg,errors=prepare(b);f.image_failures=50;authorize(pg);generate(pg);expect(pg.get_by_text('图片暂时未能显示',exact=False)).to_be_visible();pg.wait_for_timeout(300);assert f.refreshes==1,f.refreshes;f.image_failures=0;click(pg,'刷新图片链接');pg.wait_for_function('document.querySelector(".ai-generated-view img")?.naturalWidth>0');assert sum(path=='/api/world/generate' for path,_ in f.calls)==1;c.close();results.append('bounded-image-error-refresh')
 # An active tab expires too, clearing input and credential without needing reload.
 c,f,pg,errors=prepare(b);authorize(pg);pg.get_by_label('写下你向往的生活',exact=True).fill('仅本次体验保留的私人表达');pg.evaluate('()=>{const k="flow-experience-tab-v1",v=JSON.parse(sessionStorage.getItem(k));v.ai.auth.expiresAt=Date.now()+1800;sessionStorage.setItem(k,JSON.stringify(v))}');pg.reload();click(pg,'继续上次体验');expect(pg.get_by_role('button',name='开始体验',exact=True)).to_be_visible(timeout=6000);assert pg.evaluate('sessionStorage.getItem("flow-experience-tab-v1")') is None;assert not any(path=='/api/world/generate' for path,_ in f.calls);c.close();results.append('active-tab-expiry-clears-private-state')
 # Wait, navigate back and resubmit, then exit before the old response completes.
 c,f,pg,errors=prepare(b);authorize(pg);f.hold=True;generate(pg);expect(pg.locator('[data-task-state=pending]')).to_be_visible();pg.screenshot(path=str(OUT/'mock-loading-world.png'));click(pg,'返回描述');click(pg,'构建我的世界');assert len(f.held)==1;click(pg,'退出体验 ↗');assert pg.evaluate('sessionStorage.length')==0
 f.hold=False
 for route in f.held:
  try:f.route(route)
  except Exception:pass
 pg.wait_for_timeout(150);assert pg.locator('.ai-generated-view').count()==0;expect(pg.get_by_role('button',name='开始体验',exact=True)).to_be_visible();c.close();results.append('back-double-submit-and-late-result-after-exit')
 # Reload a pending request: query only, never repost generation.
 c,f,pg,errors=prepare(b);authorize(pg);f.hold=True;generate(pg);pg.reload();click(pg,'继续上次体验');expect(pg.get_by_text('未找到可恢复的结果',exact=False)).to_be_visible();assert len(f.held)==1;assert any(path=='/api/tasks/status' for path,_ in f.calls);[r.abort() for r in f.held];c.close();results.append('reload-pending-no-paid-resubmit')
 # Quota errors preserve input and keep navigation/exit responsive.
 c,f,pg,errors=prepare(b);authorize(pg);f.quota=True;generate(pg);expect(pg.get_by_text('额度不足',exact=False)).to_be_visible();assert_layout(pg);pg.screenshot(path=str(OUT/'mock-error-quota.png'));click(pg,'返回描述');expect(pg.locator('textarea')).to_have_value('我希望住在湖畔的小屋里，阅读与绘画。');c.close();results.append('quota-and-input-preservation')
 # Private response remains private on rejection; failed database submission reuses ID.
 c,f,pg,errors=prepare(b);until6(pg)
 for length in [80,150,500]:
  pg.evaluate('(n)=>{const k="flow-experience-tab-v1",v=JSON.parse(sessionStorage.getItem(k));v.ai.reflection.result.text="绘画阅读与日常的温柔相遇".repeat(60).slice(0,n);sessionStorage.setItem(k,JSON.stringify(v))}',length);pg.reload();click(pg,'继续上次体验');region=pg.locator('.mirror-message-scroll');expect(region).to_have_js_property('textContent',('绘画阅读与日常的温柔相遇'*60)[:length]);region.evaluate('(e)=>e.scrollTop=e.scrollHeight');assert region.evaluate('(e)=>e.scrollTop+e.clientHeight>=e.scrollHeight-2');assert_layout(pg);pg.screenshot(path=str(OUT/f'mock-reflection-{length}.png'))
 pg.get_by_label('留一句话给此刻的自己',exact=True).fill('阅读让我感到平静。');click(pg,'收好此刻的心声');expect(pg.get_by_text('建议关键词：平静、绘画')).to_be_visible();f.db_fail=True;click(pg,'愿意分享');expect(pg.get_by_text('任务状态服务暂时不可用',exact=False)).to_be_visible();first=[body['submissionId'] for path,body in f.calls if path=='/api/reflections' and 'submissionId' in body][-1];f.db_fail=False;click(pg,'核对本次提交');pg.locator('[data-static-page="7"]').wait_for();submits=[body['submissionId'] for path,body in f.calls if path=='/api/reflections' and 'submissionId' in body];assert len(set(submits))==1 and first==submits[-1];assert len(f.shares)==1;c.close();results.append('mirror-80-150-500-and-idempotent-share-recovery')
 c,f,pg,errors=prepare(b);until6(pg);pg.get_by_label('留一句话给此刻的自己',exact=True).fill('只给自己看的安静心声。');click(pg,'跳过 / 仅留给自己');pg.locator('[data-static-page="7"]').wait_for();expect(pg.get_by_role('region',name='个人感想预览')).to_contain_text('只给自己看的安静心声。');expect(pg.get_by_role('region',name='个人感想预览')).to_contain_text('个人预览');assert len(f.shares)==0;assert pg.locator('.voices-static-cloud button').count()==0;c.close();results.append('decline-no-upload-empty-real-cloud')
 # Existing portrait layout remains usable with new image layers.
 for width,height in [(390,844),(375,667),(768,1024)]:
  c,f,pg,errors=prepare(b,{'width':width,'height':height});until6(pg);assert_layout(pg);assert pg.evaluate('document.documentElement.scrollHeight<=innerHeight+2');assert not errors;c.close();results.append(f'portrait-{width}x{height}')
 b.close()
(OUT/'edge-results.json').write_text(json.dumps(results,ensure_ascii=False,indent=2));print('PASS',results)
