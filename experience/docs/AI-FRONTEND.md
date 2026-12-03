# 前端AI接入、麦克风修复与正式发布

PR #3 / codex/yunzhu-cloudbase-cli。本轮只更新前端连接、必要状态与图片展示，未修改背景原图、统一字体、现有标题/正文或七阶段导航设计；不新增渲染库、动效或前端依赖。

## 必要接口映射

前缀为README中的CloudBase HTTPS API Base：

| 场景 | 接口 | 时机 |
|---|---|---|
| 工作人员授权 | POST /api/session | 用户确认口令后 |
| Page 02→03 | POST /api/world/generate | 明确提交理想描述后 |
| Page 04→05 | POST /api/world/edit | 确认完整现实输入后，referenceImageId=第三页返回ID |
| Page 05→06 | POST /api/reflection/generate | 点击“再次与自己相遇”，读取两张真实图ID |
| 原任务恢复/图片续链 | POST /api/tasks/status | 断线、恢复、图片失败或到期；沿用requestId |
| 分享预览 | POST /api/wordcloud/preview | 明确打开分享确认，不写公开表 |
| 分享写入 | POST /api/reflections | 仅明确点“愿意分享”，submissionId稳定 |
| 尾声 | GET /api/reflections?offset= | 进入/恢复可见/手动刷新/分页；不调用模型 |

首页不自动调用AI，生产没有mock fallback。授权取消或服务故障仍可明确选择静态场景浏览。生成图为独立contain图层，不替换page03/page05固定背景；原图与融合图分别保存。

## 管理员审核（已有安全能力）

CloudBase控制台 → 环境 `flow-space-d9gzw4xiiba0881b3` → PostgreSQL数据库 → SQL编辑器。只有管理员登录后操作；不要把服务端ApiKey或SQL执行能力交给浏览器。

先查看**已同意公开但待审核**的记录，逐条确认隐私、文本和关键词：

```sql
SELECT id, text, keywords, created_at
FROM public.flow_public_reflections
WHERE status = 'pending' AND is_test = false
ORDER BY created_at DESC LIMIT 20;
```

确认某一条可以公开后，只替换下面的占位UUID；不要去掉WHERE条件或批量发布未审核记录：

```sql
UPDATE public.flow_public_reflections
SET status = 'published'
WHERE id = '00000000-0000-4000-8000-000000000000'::uuid
  AND status = 'pending' AND is_test = false
RETURNING id, status;
```

不宜公开的记录同样按单一UUID设为hidden。普通访客不能执行RPC/直接读写私有表；公开读取仅返回published且非测试的记录。新分享pending不纳入正式词频。前端展示本人“待审核”的提交不表示公众可见。

审核后在第七页点“刷新心声”或重新进入页面，不同会话将读到同一公共聚合结果。真实后端已验证两个独立测试会话、相同词频=2、幂等及非公开隔离；前端本轮使用拦截数据分别验证pending和published，并没有往真实展览表写入测试内容。

## 验证边界

- 后端上一阶段真实生成/编辑/寄语分别成功，详见BACKEND_HANDOVER第13节。
- 本轮前端拦截测试与历史图片fixture不能称为“GitHub Pages真实线上完整AI流程”。
- 本轮真实只读health200、GitHub Origin OPTIONS204和当前配额查询成功；没有追加付费模型调用。
- 共享词云当前公开为空时展示自然空状态，不能恢复演示词库。
- 额外真实全流程需先由用户批准：标准流程3个任务（3次文本、2次图像），现有当日剩余2任务不足。网络不明不自动重复生成。
- macOS Safari/真实麦克风/中国大陆网络及正式域名条件尚未由本轮Chromium测试验收。

## 发布准备与最少手工操作

已在 `.env.production` 和原deploy-pages.sh的生产构建步骤指定公开API Base；发布前 `npm test && npm run build && node scripts/verify-ai-build.mjs`。安全检查阻止服务端配置名和常见密钥格式进入JS；本轮另对已知私有凭证值做源码及构建扫描。

本轮已获用户明确发布授权：在锁定依赖、安全检查与必要测试通过后，PR #3转为正式并合并main，执行原deploy-pages.sh发布gh-pages。旧PR #2不合并，不新建流水线、不强推历史。实际发布版本请读取正式站点source-commit.txt。

私人预览端口5175现已由用户配置，当前运行环境已返回真实HTTP入口：
`https://fc0f6f8c840c81918b8954c52ea1deb8--5175--preview.chatgpt.site/`

Vite仅通过本次进程环境允许这个确切预览Host，不修改项目或放开所有Host。截图总览路径为`artifacts/ai-frontend/index.html`。这是所有者私人云环境预览，不是正式Pages部署。

预览Origin不是GitHub Pages Origin，因此后端仍会拒绝该预览域名的业务请求。可审核截图、静态浏览；本轮没有为了预览放宽服务端白名单或额度。真实GitHub Origin的HTTP读取/预检已成功，但云端Chromium直连该HTTPS后端遇到`ERR_CERT_AUTHORITY_INVALID`：保留失败记录live-readonly-results.json，没有关闭TLS校验伪称成功。这个额外只读演练没有调用付费接口。


## 最终语音修复与单人体验

旧实现有两处真实风险：Permissions.query返回denied时会在实际设备申请前直接拒绝；native.start位于异步查询、getUserMedia和音轨释放后，可能丢失Safari的用户激活。新实现移除这种前置拦截，使用明确的页面知情同意按钮，同一体验内复用知情选择，再在直接点击栈内同步启动标准或webkit识别，设置zh-CN。没有新增ASR服务或付费语音调用。

原生识别自行管理音频捕获，网站不再重复占用。无原生接口时才在用户点击下通过getUserMedia检测设备并立即停止所有音轨，明确说明没有转写。native的not-allowed/service-not-allowed/network等与设备NotAllowedError/NotFoundError/NotReadableError分开；不将语音服务错误一概说成麦克风被拒绝。手动编辑、停止、切页、退出会停止/中止识别；已填文字不会被onend重写，累计interim/final不重复追加。

`tests/microphone-release.py`验证两种原生构造器的模拟中文结果、真实用户激活、停止/编辑/切页释放、语音服务错误区分；实际Chromium虚拟设备验证拒绝后重新允许、忽略过时Permissions状态、音轨释放与取消后迟到采集清理。另验证云端确实无物理麦克风时的NotFoundError。**模拟识别和虚拟设备不是Mac硬件/真实中文ASR成功证明。**

同一有效体验只需一次展览口令；本人感想在第七页有独立“个人预览”，即使选择不公开也仅在本体验中展示。公共词云仍只收录审核通过内容；个人预览绝不代替服务端公开审核。单设备场景取消定期词云查询，保留进入、恢复可见、手动刷新与分页读取。

### 在Mac正式网页上最少验证

1. 打开正式GitHub Pages并刷新，输入展览口令。Page 02点击麦克风，首次点“同意并开始语音识别”，按浏览器提示允许；说“我希望在湖边绘画”。
2. 看到文字后点停止，可手动编辑；进入Page 04再次说一句中文，确认原文字未丢失。退出体验后确认系统麦克风指示消失。
3. 若是设备权限错误：浏览器网站设置→麦克风→允许，并检查macOS系统设置→隐私与安全性→麦克风中的浏览器授权。若是service-not-allowed/network：检查浏览器及系统的Siri/听写/语音服务设置和网络，不能靠重复允许麦克风保证解决；始终可用文字输入。

没有配置或试用新的云端ASR，云筑Hub账户的ASR权限/单价未验证，不以新付费服务绕过地区或系统限制。

### HTTPS验证边界

curl/Node在环境原有CA设置下证书校验通过，收到的是OpenAI云环境代理签发的证书，并非直接观察到的CloudBase公网证书。Chromium仍报ERR_CERT_AUTHORITY_INVALID。进一步比对确认相同代理根CA本来就在NSS库，补入重复根证书没有解决；不能将它误判为CloudBase公网证书配置错误。未设置ignoreHTTPSErrors、未关闭TLS验证。直连OpenSSL诊断被本环境网络拒绝，无法据此验证公网原始链。

发布后可用仍执行证书/主机名校验的HTTP客户端转发真实站点响应到浏览器进行实际代码渲染，必须明确标为验证环境的传输方式，不能宣称Chromium自身TLS已修复。该转发不部署到网站，不改正式API或浏览器安全策略。
