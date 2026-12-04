"""Mock provider only: new-experience isolation vs resume, no paid requests."""
import runpy,json
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
m=runpy.run_path(str(Path(__file__).with_name('ai-browser.py')),run_name='fixtures');Fixture,BASE,APP_URL,authorize,click=[m[k] for k in ['Fixture','BASE','APP_URL','authorize','click']]
class FailedFirst(Fixture):
 def __init__(self):super().__init__();self.fail=True
 def route(self,r):
  path=r.request.url.split('/flow-space-api')[-1].split('?')[0]
  if self.fail and r.request.method=='POST' and path=='/api/world/generate':self.calls.append((path,json.loads(r.request.post_data)));return r.fulfill(status=502,headers={'Access-Control-Allow-Origin':'*'},content_type='application/json',body='{"error":"invalid_model_schema"}')
  if self.fail and path=='/api/tasks/status':return r.fulfill(status=200,headers={'Access-Control-Allow-Origin':'*'},content_type='application/json',body='{"status":"failed","result":{"phase":"text","error":"invalid_model_schema"},"diagnostic":{"phase":"text","code":"invalid_model_schema"}}')
  super().route(r)
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);c=b.new_context(reduced_motion='reduce');f=FailedFirst();c.route(BASE+'/**',f.route);pg=c.new_page();pg.goto(APP_URL);authorize(pg);pg.get_by_label('写下你向往的生活',exact=True).fill('第一轮，我希望在城市的工作室里画画。');click(pg,'构建我的世界');pg.locator('[data-task-state=failed]').wait_for();first=next(v for k,v in f.calls if k=='/api/world/generate');click(pg,'开始全新体验');assert pg.evaluate('sessionStorage.length')==0;f.fail=False;authorize(pg);expect(pg.get_by_label('写下你向往的生活',exact=True)).to_have_value('');pg.get_by_label('写下你向往的生活',exact=True).fill('第二轮，我希望在森林附近阅读和观察植物。');click(pg,'构建我的世界');pg.locator('.ai-generated-view img').wait_for();second=[v for k,v in f.calls if k=='/api/world/generate'][-1];assert first['sessionId']!=second['sessionId'] and first['requestId']!=second['requestId'];n=len(f.calls);pg.reload();expect(pg.get_by_role('dialog',name='继续或开始全新体验')).to_be_visible();click(pg,'继续上次体验');pg.locator('.ai-generated-view img').wait_for();assert len([k for k,v in f.calls if k=='/api/world/generate'])==2
 pg.reload();click(pg,'开始全新体验');assert pg.evaluate('sessionStorage.length')==0;expect(pg.get_by_role('button',name='开始体验',exact=True)).to_be_visible();print('PASS: failed first round isolated; fresh auth/session/request; resume does not regenerate; explicit new round clears old private state.');b.close()
