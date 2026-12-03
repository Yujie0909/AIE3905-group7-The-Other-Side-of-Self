# 自我的彼岸 — The Other Side of Self

七页静态艺术场景 + 云筑Hub真实AI接口前端。React/TypeScript/Vite，生产托管仍为GitHub Pages；后端复用既有CloudBase HTTP函数与PostgreSQL。本轮已获正式发布授权：修复和测试后合并PR #3，并沿用原脚本发布。实际运行源码版本见正式站点的source-commit.txt。

## 当前接入

- Page 01：工作人员输入展览口令，兑换独立24小时会话；也可明确选择静态浏览。口令不写入构建、浏览器持久配置或Git。
- Page 02→03：完整理想描述经 `/api/world/generate`，在第三页独立图层展示真实结果，不替换固定背景。
- Page 04→05：合并全部选定话题、已回答选项和补充文字，以第三页imageId调用 `/api/world/edit`；第五页比较原图与真实参考图编辑结果，不再模拟视频。
- Page 06：通过原图/编辑图ID生成私人寄语；保留已适配文字区域，长内容支持区域内滚动。感想与私人寄语严格分开。
- Page 06→07：预览不写入，只有明确同意才提交所确认的感想。pending表示待审核，不能描述为已公开；拒绝不上传。
- Page 07：只读取真实公开词频，无演示词库。只在进入、恢复可见及手动刷新时读取，不再为单人体验定时轮询；分页读取公开感想，离开/隐藏时取消。

## 开发、验证、生产构建

在Codex Cloud工作区运行，不需要用户Mac终端。需要Node.js 24（项目原有测试直接读取TypeScript）。

```bash
cd experience
npm ci
npm run dev -- --port 5175 --strictPort
npm test
npm run build
node scripts/verify-ai-build.mjs
```

`.env.production`已明确配置公开的 `VITE_API_BASE_URL`。开发时可从`.env.example`复制公开地址或使用同名环境变量。**禁止VITE_配置中放API Key、口令、管理员或签名凭证**。未配置API时明确提示，不回退模拟生成。

API Base：
`https://flow-space-d9gzw4xiiba0881b3-1524535587.ap-shanghai.app.tcloudbase.com/flow-space-api`

业务接口、鉴权和错误码见 [cloudbase/YUNZHU-API.md](cloudbase/YUNZHU-API.md)。展览口令由管理员在CloudBase函数配置的EXHIBITION_ACCESS_CODE安全查看，只由工作人员输入，不能放到前端环境变量。后端仍仅允许GitHub Pages的Origin；本地/私人预览Origin未经后端允许时，会显示跨域授权错误，不能借前端绕过。

## 状态、隐私与恢复

- 本次体验只使用内存与本标签页sessionStorage，最长跟随24小时授权过期；不用localStorage，不存口令、原始音频、大型Base64或永久密钥。
- sessionStorage用于刷新后恢复输入、任务ID、图片与寄语；共享设备应使用“退出体验”或尾声完成按钮。点击流程轴回首页也会清除本次私人状态。
- 每次付费提交前同步保存UUID。双击、回访、刷新不再发起新的付费请求。断线/504/取消/刷新后的pending只查询原任务；取消等待不代表上游一定未计费。
- 私有图片链接5分钟，接近到期、回到页面或图片加载失败时，通过tasks/status刷新同一imageId的链接；不会为刷新链接重新生图。
- 退出时取消在途请求并增加体验代次；旧响应不能进入下一位参展者状态。麦克风继续由已有组件按需申请并随页面切换释放。
- 语音识别先明确知情同意，再从直接点击事件启动原生SpeechRecognition/webkitSpeechRecognition；不以Permissions API缓存作拦截，不在原生识别前重复采集设备。设备权限、语音服务、网络等错误分开提示。无原生ASR时只检测设备并立即释放，不伪造转写。
- 后端24小时到期后拒绝访问，物理删除在下次合法授权或管理员清理时发生；没有增加定时任务。

## 额度与现有按钮

服务端当前保持AI_DAILY_MAX=6（生成任务/UTC日）、AI_MAX_CONCURRENT=1，每会话world/edit/reflection各一次。完整体验是3个任务，通常包含3次文本+2次图像上游请求；任务数不是上游请求数，也不是金额。

2026-12-03 UTC只读核对：已用4，剩余2，不足另一轮完整体验。本轮前端开发额外真实付费调用为0；未改上限。正式展览前管理员可在既有函数环境变量按预算调整AI_DAILY_MAX（代码上限100），必要时控制并发。设置AI_ENABLED=false可紧急停用付费调用，不影响首页/固定背景/公共读取。

“重新生成”“我想调整”原入口保留，但明确说明本会话限一次，不伪造新结果、不绕过配额。新的理想世界必须结束本次体验并重新授权；返回修改不会悄悄重新付费。本轮没有擅自放宽后端次数限制。

## 浏览器测试与截图

云端已有Python Playwright + Chromium时，先在5175启动Vite并配置公开API地址，再执行：

```bash
python tests/ai-browser.py
python tests/ai-browser-edges.py
```

两个脚本拦截API，真实模型调用为0。图像测试素材使用上轮已保存的真实输出作为固定fixture；截图不代表本次浏览器实时生图。四个桌面视口1920×1080、1440×900、1536×864、1280×800逐页截图在 `artifacts/ai-frontend/`。异常测试覆盖口令错误、504/刷新只查询、旧响应隔离、幂等分享、拒绝分享、空词云、80/150/500字寄语及手机/平板边界。真实麦克风设备和中国大陆现场网络仍需真实设备验收。

## 感想审核

沿用既有PostgreSQL管理员SQL审核，不新增公开管理站点或匿名写表权限。具体操作见 [docs/AI-FRONTEND.md](docs/AI-FRONTEND.md)。仅审核通过的published记录进入公共词云；不保存未经同意的原始理想/习惯文本到公开表。

## 发布边界

main保存源码，gh-pages保存构建产物，Vite相对路径规则保留。现有脚本 `scripts/deploy-pages.sh`现在显式注入生产API地址并执行构建安全检查，再走原发布流程；**本轮已获授权在测试后执行该发布脚本，实际生产源版本见source-commit.txt**，没有新建部署工作流。

用户已正式授权本轮测试后合并PR #3并推送gh-pages；不合并旧PR #2。发布前main/gh-pages均保留备份标签及原历史。CloudBase默认域名正式使用限制与中国大陆设备可达性未据本轮拦截测试验收，不能将HTTP200等同于正式上线承诺。


私人视觉预览：[打开七页截图总览](https://fc0f6f8c840c81918b8954c52ea1deb8--5175--preview.chatgpt.site/artifacts/ai-frontend/index.html)。这是所有者云环境临时入口，截图标明API拦截测试；不是正式站点或新付费生图。预览Origin未加入正式后端白名单。额外云端Chromium直连只读演练遇到ERR_CERT_AUTHORITY_INVALID，记录保留，未绕过TLS；相同GitHub Origin的Node HTTP读取与CORS预检正常。详见验收说明，不将二者混为完整线上验证。


麦克风真实设备验证与发布说明见 [docs/AI-FRONTEND.md](docs/AI-FRONTEND.md)。本人感想可在第七页看到明确标记的个人预览，不需要等公开审核；它不会自动计入公共词云。
