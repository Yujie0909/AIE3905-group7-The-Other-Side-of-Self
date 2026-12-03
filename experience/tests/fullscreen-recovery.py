"""Mock AI failures; historical real image fixtures. No live model requests."""
import sys,json,os
from pathlib import Path
sys.path.insert(0,str(Path(__file__).parent))
from importlib import import_module
m=import_module('ai-browser')
from playwright.sync_api import sync_playwright,expect
out=m.OUT/'fullscreen-recovery';out.mkdir(exist_ok=True)
results=[]
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 for status in [429,502,503,504,0]:
  c=b.new_context(viewport={'width':1440,'height':900},reduced_motion='reduce');f=m.Fixture()
  def route(r):
   if r.request.url.endswith('/api/world/edit') and r.request.method=='POST':
    f.calls.append(('/api/world/edit',json.loads(r.request.post_data)))
    if status==0:return r.abort('internetdisconnected')
    return r.fulfill(status=status,content_type='application/json',headers={'Access-Control-Allow-Origin':'*'},body=json.dumps({'error':'provider_outcome_unknown'}))
   f.route(r)
  c.route(m.BASE+'/**',route);pg=c.new_page();pg.goto(m.APP_URL);m.authorize(pg)
  pg.get_by_label('写下你向往的生活',exact=True).fill('我希望住在湖泊附近的小房子里，拥有自然光画室。');m.click(pg,'构建我的世界');pg.locator('.ai-generated-view img').wait_for();m.click(pg,'继续探索')
  pg.get_by_label('也可以自由分享',exact=True).fill('每天喝咖啡，阅读纸质书，晚上听音乐。');m.click(pg,'跳过，继续旅程');pg.locator('[data-task-state]').filter(has=pg.get_by_role('button',name='查询已有结果',exact=True)).wait_for()
  assert pg.locator('.ai-generated-view').evaluate('(e)=>e.getBoundingClientRect().width===innerWidth')
  expect(pg.get_by_text('当前为理想原图，尚未完成现实细节融合。')).to_be_visible()
  m.click(pg,'重新检查生成结果');m.click(pg,'返回上一页');m.click(pg,'跳过，继续旅程');m.click(pg,'跳过并继续')
  expect(pg.locator('.mirror-message-scroll')).to_contain_text(m.REFLECTION)
  reflected=next(v for k,v in f.calls if k=='/api/reflection/generate');assert 'editedImageId' not in reflected
  pg.get_by_label('留一句话给此刻的自己',exact=True).fill('我愿意温柔地面对当下。');m.click(pg,'跳过 / 仅留给自己');pg.locator('[data-static-page="7"]').wait_for()
  assert sum(k=='/api/world/edit' for k,v in f.calls)==1
  pg.screenshot(path=str(out/f'failure-{status}.png'));m.click(pg,'带着此刻的自己，继续前行');c.close();results.append({'status':status,'sevenPageExit':True,'paidEditRequests':1,'fakeEditedId':False});print('PASS recovery',status,flush=True)
 # A deliberately held mock response arrives after the user has chosen skip.
 c=b.new_context(viewport={'width':1440,'height':900},reduced_motion='reduce');f=m.Fixture();held=[]
 c.add_init_script("const originalFetch=window.fetch;window.fetch=(u,o)=>originalFetch(u,String(u).endsWith('/api/world/edit')?{...o,signal:undefined}:o)")
 def delayed(r):
  if r.request.url.endswith('/api/world/edit') and r.request.method=='POST':held.append(r);return
  f.route(r)
 c.route(m.BASE+'/**',delayed);pg=c.new_page();pg.goto(m.APP_URL);m.authorize(pg);pg.get_by_label('写下你向往的生活',exact=True).fill('我希望住在湖边，拥有自然光画室。');m.click(pg,'构建我的世界');pg.locator('.ai-generated-view img').wait_for();m.click(pg,'继续探索');m.click(pg,'跳过，继续旅程');expect(pg.locator('[data-task-state=pending]')).to_be_visible();m.click(pg,'跳过并继续');pg.locator('[data-static-page="6"]').wait_for();assert held
 f.route(held[0]);pg.wait_for_timeout(200);assert pg.locator('[data-static-page="6"]').count()==1
 assert pg.evaluate("JSON.parse(sessionStorage.getItem('flow-experience-tab-v1')).ai.edit.state")=="skipped"
 m.click(pg,'跳过 / 仅留给自己');m.click(pg,'带着此刻的自己，继续前行');c.close();results.append({'lateEditIgnoredAfterSkip':True});print('PASS late edit after skip',flush=True)
 b.close()
(out/'results.json').write_text(json.dumps(results,indent=2))
