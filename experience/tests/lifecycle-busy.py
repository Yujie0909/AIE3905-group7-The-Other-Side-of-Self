"""Only a confirmed unreserved busy response may be manually submitted again."""
import runpy,json
from pathlib import Path
from playwright.sync_api import sync_playwright
m=runpy.run_path(str(Path(__file__).with_name('ai-browser.py')),run_name='fixtures');Fixture,BASE,APP_URL,authorize,click=[m[k] for k in ['Fixture','BASE','APP_URL','authorize','click']]
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);c=b.new_context(reduced_motion='reduce');f=Fixture();busy=[True]
 def route(r):
  if busy[0] and r.request.method=='POST' and r.request.url.endswith('/api/world/generate'):
   busy[0]=False;f.calls.append(('/api/world/generate',json.loads(r.request.post_data)));return r.fulfill(status=429,headers={'Access-Control-Allow-Origin':'*'},content_type='application/json',body='{"error":"execution_busy"}')
  f.route(r)
 c.route(BASE+'/**',route);pg=c.new_page();pg.goto(APP_URL);authorize(pg);pg.get_by_label('写下你向往的生活',exact=True).fill('我希望在海边观察鸟类并进行研究。');click(pg,'构建我的世界');pg.get_by_role('button',name='服务空闲后重试（尚未受理）').wait_for();assert len([v for k,v in f.calls if k=='/api/world/generate'])==1;click(pg,'服务空闲后重试（尚未受理）');pg.locator('.ai-generated-view img').wait_for();requests=[v for k,v in f.calls if k=='/api/world/generate'];assert len(requests)==2 and requests[0]['requestId']==requests[1]['requestId'] and requests[0]['sessionId']==requests[1]['sessionId'];print('PASS: busy is not auto-retried; manual retry retains original request/session IDs.');b.close()
