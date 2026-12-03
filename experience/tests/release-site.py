"""Verify the deployed site with real HTTPS responses, never model fixtures.
Cloud Chromium's separate proxy trust can fail; requests keeps certificate and
hostname verification enabled, forwarding real responses into Chromium routing.
This is NOT a claim of native Chromium TLS or physical microphone validation.
"""
import argparse,json,re,urllib.parse,os,hashlib
from pathlib import Path
import requests
from playwright.sync_api import sync_playwright,expect
parser=argparse.ArgumentParser();parser.add_argument('--source',required=True);args=parser.parse_args()
SITE='https://yujie0909.github.io/AIE3905-group7-The-Other-Side-of-Self/';API='https://flow-space-d9gzw4xiiba0881b3-1524535587.ap-shanghai.app.tcloudbase.com/flow-space-api';ROOT=Path(__file__).resolve().parents[1];OUT=ROOT/'artifacts'/'final-release';OUT.mkdir(exist_ok=True,parents=True)
s=requests.Session();s.verify=os.environ.get('REQUESTS_CA_BUNDLE') or os.environ.get('SSL_CERT_FILE') or '/etc/ssl/certs/ca-certificates.crt'
marker=s.get(SITE+'source-commit.txt?release='+args.source,timeout=30);marker.raise_for_status();assert marker.text.strip()==args.source,(marker.text,args.source)
index=s.get(SITE+'?release='+args.source,timeout=30);index.raise_for_status();entry=re.search(r'src="(\./assets/[^"/]+\.js)"',index.text).group(1);entry_url=urllib.parse.urljoin(SITE,entry);js=s.get(entry_url,timeout=30);js.raise_for_status();assert API in js.text;assert '同意并开始语音识别' in js.text;assert '静态示例 · 版本' not in js.text
local=ROOT/'dist'/'assets'/entry.split('/')[-1];assert local.exists() and hashlib.sha256(local.read_bytes()).digest()==hashlib.sha256(js.content).digest(),'Published entry differs from built entry'
trace=[];failures=[]
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);c=b.new_context(viewport={'width':1440,'height':900},reduced_motion='reduce')
 def trusted_https(route):
  r=route.request;url=r.url
  if not (url.startswith(SITE) or url.startswith(API+'/')):return route.abort()
  if url.startswith(API+'/') and (r.method!='GET' or not any(url.startswith(API+x) for x in ['/api/health','/api/reflections'])):raise AssertionError('Blocked non-read-only API request: '+r.method)
  if r.method!='GET':raise AssertionError('Unexpected mutating production request')
  try:
   response=s.get(url,headers={k:v for k,v in r.headers.items() if k not in ['host','connection','content-length','accept-encoding']},timeout=30,allow_redirects=False)
   trace.append({'url':url.split('?')[0],'status':response.status_code,'method':r.method,'tlsVerified':True})
   headers={k:v for k,v in response.headers.items() if k.lower() not in ['content-encoding','content-length','transfer-encoding','connection']}
   route.fulfill(status=response.status_code,headers=headers,body=response.content)
  except Exception as e:failures.append(type(e).__name__);route.abort()
 c.route('**/*',trusted_https);pg=c.new_page();errors=[];pg.on('pageerror',lambda e:errors.append(str(e)));pg.goto(SITE+'?release='+args.source);expect(pg.get_by_role('button',name='开始体验',exact=True)).to_be_visible();assert pg.evaluate('isSecureContext')
 pg.screenshot(path=str(OUT/'live-page01.png'));pg.get_by_role('button',name='开始体验',exact=True).click();pg.get_by_role('button',name='先浏览静态场景',exact=True).click();pg.locator('[data-static-page="2"][data-background-ready=true]').wait_for();pg.locator('.scene-frame[data-navigation-state=idle]').wait_for();pg.screenshot(path=str(OUT/'live-page02.png'));pg.locator('textarea').fill('只浏览正式页面，检查背景与交互，不调用付费AI。')
 for name,n in [('构建我的世界',3),('继续探索',4),('跳过，继续旅程',5),('再次与自己相遇',6),('跳过 / 仅留给自己',7)]:
  if n==7:pg.get_by_label('留一句话给此刻的自己',exact=True).fill('这是一段仅本次体验可见的个人预览。')
  pg.get_by_role('button',name=name,exact=True).click();pg.locator(f'[data-static-page="{n}"][data-background-ready=true]').wait_for();pg.locator('.scene-frame[data-navigation-state=idle]').wait_for();pg.screenshot(path=str(OUT/f'live-page{n:02d}.png'))
 expect(pg.get_by_role('region',name='个人感想预览')).to_contain_text('这是一段仅本次体验可见的个人预览。')
 pg.wait_for_function('!document.querySelector(".voices-static-note")?.textContent.includes("正在读取")');assert '连接暂时中断' not in pg.locator('.voices-static-note').inner_text()
 health=pg.evaluate('(base)=>fetch(base+"/api/health").then(async r=>({status:r.status,data:await r.json()}))',API);assert health['status']==200 and health['data']['ok']
 assert not failures and not errors,(failures,errors);assert not any(t['status']>=400 for t in trace),trace
 assert len([t for t in trace if '/assets/page' in t['url']])>=7,'All seven scenery resources requested'
 assert not pg.evaluate('document.documentElement.scrollWidth>innerWidth+2');pg.get_by_role('button',name='带着此刻的自己，继续前行',exact=True).click();expect(pg.get_by_role('button',name='开始体验',exact=True)).to_be_visible();assert pg.evaluate('sessionStorage.length')==0
 results={'sourceCommit':args.source,'siteHTTP':index.status_code,'sourceMatches':True,'productionApiConfigured':True,'sevenActualBackgrounds':True,'runtimeErrors':errors,'personalPreview':True,'publicWordcloudRealRead':True,'health':health['status'],'paidModelCalls':0,'transport':'real HTTPS responses via certificate-verifying requests client; native Chromium TLS remains a separate environment limitation','requests':trace}
 (OUT/'results.json').write_text(json.dumps(results,ensure_ascii=False,indent=2));print(json.dumps({k:v for k,v in results.items() if k!='requests'},ensure_ascii=False));b.close()
