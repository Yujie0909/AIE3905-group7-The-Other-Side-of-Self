"""Serve local built files at the production origin INSIDE Chromium routing only.
Does not publish GitHub Pages. Real backend requests are strictly read-only.
"""
from pathlib import Path
import os,json,mimetypes,urllib.parse
from playwright.sync_api import sync_playwright,expect
ROOT=Path(__file__).resolve().parents[1];OUT=ROOT/'artifacts'/'ai-frontend';ORIGIN='https://yujie0909.github.io';SITE=ORIGIN+'/AIE3905-group7-The-Other-Side-of-Self/';API='https://flow-space-d9gzw4xiiba0881b3-1524535587.ap-shanghai.app.tcloudbase.com/flow-space-api'
with sync_playwright() as p:
 proxy=None
 if os.environ.get('HTTPS_PROXY'):
  u=urllib.parse.urlparse(os.environ['HTTPS_PROXY']);proxy={'server':u.scheme+'://'+u.hostname+(':'+str(u.port) if u.port else '')}
  if u.username:proxy.update(username=urllib.parse.unquote(u.username),password=urllib.parse.unquote(u.password or ''))
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'],proxy=proxy);ctx=b.new_context(viewport={'width':1440,'height':900},reduced_motion='reduce');calls=[];failures=[]
 def files(route):
  rel=urllib.parse.unquote(route.request.url.split(SITE)[-1].split('?')[0]) or 'index.html';path=(ROOT/'dist'/rel).resolve()
  if not path.is_relative_to((ROOT/'dist').resolve()) or not path.is_file():return route.fulfill(status=404,body='Not found')
  route.fulfill(status=200,content_type=mimetypes.guess_type(path)[0] or 'application/octet-stream',body=path.read_bytes())
 def readonly(route):
  r=route.request;calls.append({'method':r.method,'path':urllib.parse.urlparse(r.url).path,'origin':r.headers.get('origin')})
  if r.method!='GET' or not any(r.url.startswith(API+x) for x in ['/api/health','/api/reflections']):raise AssertionError('A non-read-only request would have been sent; blocked')
  route.continue_()
 ctx.route(SITE+'**',files);ctx.route(API+'/**',readonly);pg=ctx.new_page();pg.on('requestfailed',lambda r:failures.append({'url':r.url,'error':r.failure}));pg.on('console',lambda m:print('browser:',m.text) if m.type=='error' else None);pg.goto(SITE);pg.get_by_role('button',name='开始体验',exact=True).click();pg.get_by_role('button',name='先浏览静态场景',exact=True).click();pg.locator('[data-static-page="2"]').wait_for();pg.locator('.scene-frame[data-navigation-state=idle]').wait_for();pg.locator('textarea').fill('只浏览静态场景，不调用AI。')
 for name,page in [('构建我的世界',3),('继续探索',4),('跳过，继续旅程',5),('再次与自己相遇',6),('跳过 / 仅留给自己',7)]:
  pg.get_by_role('button',name=name,exact=True).click();pg.locator(f'[data-static-page="{page}"][data-background-ready=true]').wait_for();pg.locator('.scene-frame[data-navigation-state=idle]').wait_for()
 try:expect(pg.locator('.voices-static-note')).to_contain_text('这里将逐渐汇聚愿意分享的心声。',timeout=25000)
 except Exception:
  result={'mode':'production-origin read-only rehearsal','success':False,'transportFailures':failures,'requests':calls,'paidCalls':0};(OUT/'live-readonly-results.json').write_text(json.dumps(result,ensure_ascii=False,indent=2));print(json.dumps(result,ensure_ascii=False));b.close();raise SystemExit(1)
 health=pg.evaluate('(base)=>fetch(base+"/api/health").then(async r=>({status:r.status,json:await r.json()}))',API);assert health['status']==200 and health['json']['ok'] is True
 assert all(c['origin']==ORIGIN for c in calls)
 pg.screenshot(path=str(OUT/'live-readonly-production-origin.png'))
 result={'mode':'local production bundle at production Origin via browser interception; NOT deployed Pages','healthStatus':health['status'],'publicCloudRealRead':True,'publicEmpty':True,'paidCalls':0,'requests':calls}
 (OUT/'live-readonly-results.json').write_text(json.dumps(result,ensure_ascii=False,indent=2));print(json.dumps(result,ensure_ascii=False));b.close()
