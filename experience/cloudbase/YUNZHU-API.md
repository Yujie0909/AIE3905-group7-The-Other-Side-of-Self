# 云筑Hub后端：已部署接口与接续信息

2026-12-03 已通过官方 CloudBase CLI 3.9.5 更新既有 HTTP 云函数；前端已在PR #3接入，并按最新授权在测试后合并发布；实时生产版本见GitHub Pages的source-commit.txt。入口 `entry.mjs → yunzhu-api.mjs`。复用 PR #2 的 shared 结构校验与业务约束；旧 Adapter 保留回退，不在新入口执行。

## 实际部署与真实验证

- 环境 `flow-space-d9gzw4xiiba0881b3`，上海；函数 `flow-space-api`，HTTP，Nodejs20.19，256MB，180秒。
- API Base：`https://flow-space-d9gzw4xiiba0881b3-1524535587.ap-shanghai.app.tcloudbase.com/flow-space-api`。
- health：上述地址加 `/api/health`。无付费调用，不在 health 等待数据库/模型。
- 已有 PostgreSQL，通过官方 HTTPS RPC 与服务端 ApiKey 使用；不需要 DATABASE_URL、CA、TCP 公网地址或长期腾讯云访问密钥。
- 在既有存储中创建私有逻辑桶 `flow-private`，不是新建物理存储服务；匿名下载拒绝，后端上传/下载/删除已实测。未改变旧桶权限。
- 真实链路：场景规划+生图200（28.727秒），现实细节分析+真实参考图编辑200（34.573秒），寄语200（11.004秒，103字）。两张返回 JPEG 均1376×768。
- 第一次文本JSON字段类型未通过校验，未调用图片；经用户额外授权一次文本后成功。合计实际文本4次、图片2次，无自动重试；并非只做 mock。
- 65秒无模型探针返回200，验证网关不限于60秒；不是对所有180秒请求成功的保证。
- PostgreSQL真实写入、明确同意、重复提交、跨会话词频累计、隔离测试数据、代码更新后持久读取、CORS和无凭证拒绝已验证。测试记录只在管理员测试读取中显示。
- 日志服务未启用，CLI返回 LOG_SERVICE_NOT_ENABLED；未擅自开通。以上结论来自真实HTTP响应、私有对象读写和数据库记录，不宣称已查看云端日志。

## 服务端配置与安全

原有 `YUNZHU_API_KEY`、`YUNZHU_BASE_URL`、`YUNZHU_TEXT_MODEL`、`YUNZHU_IMAGE_MODEL`、`YUNZHU_IMAGE_EDIT_MODEL`、`ALLOWED_ORIGINS` 已保留。代码更新后逐项比较已有变量，确认未被覆盖。不得向前端、日志或Git输出真实值。

| 配置 | 用途 |
|---|---|
| CLOUDBASE_ENV_ID / CLOUDBASE_DB_TYPE | 既有环境 / postgresql |
| CLOUDBASE_SERVER_API_KEY | 官方环境服务端ApiKey，仅云函数使用；HTTP函数不自动继承Event函数认证 |
| SESSION_SIGNING_KEY | 至少32字符随机HMAC签名密钥 |
| EXHIBITION_ACCESS_CODE_HASH | 展览口令SHA-256摘要；不是公开匿名付费入口 |
| EXHIBITION_ACCESS_CODE | 管理员在服务端控制台安全查看的原口令；不参与日志/响应，也不放VITE变量 |
| MAINTENANCE_TOKEN | 独立维护凭证；不交给普通访客 |
| PUBLIC_API_BASE_URL / API_PATH_PREFIX | 上述完整HTTPS前缀 / flow-space-api路径 |
| AI_ENABLED | 付费功能紧急开关；不是健康或基础页面开关 |
| AI_SYNC_VERIFIED | 实测同步网关后开启；未实现异步队列 |
| PRIVATE_STORAGE_VERIFIED | 私有存储实测后开启 |
| CLEANUP_MODE | on-demand-24h，按用户决定不启用每日任务 |
| CLEANUP_SCHEDULE_VERIFIED | false；没有定时清理，不伪称已配置 |
| AI_DAILY_MAX / AI_MAX_CONCURRENT | 当前6个生成任务/UTC日、跨实例最多1个；数据库持久配额 |

会话有效期24小时；每会话只允许一次world、一次edit、一次reflection。重复相同requestId返回缓存，不同输入同ID拒绝；已保留或结果未知的操作不自动重发、不退还占额。已知字段校验失败标记failed但仍计入当日调用额度。并发、日额度、会话额度由PostgreSQL事务/锁控制，不依赖实例内存。模型和上游Origin固定白名单。

**24小时是访问/会话有效期，不是精确物理删除时刻。** 过期会话和图片不可再读取；下次成功兑换展览会话时，等待清理过期私有记录和对象，或管理员主动调用cleanup。用户暂不配置Actions Secret，没有定时器、常驻循环或后台Promise。仓库仅保留可手动触发的维护工作流，未设置schedule。若长期无人访问，过期对象可能留存到下次清理。

私有原始输入/场景规划仅存在有期限会话任务，公开感想必须明确consent。基本个人信息过滤不能代替语义审核；新分享状态为pending，须管理员审核指定记录再published。未批准内容不进入公开词云。测试记录额外is_test=true，不进入正式读取。

## HTTP接口

所有路径均拼在上述API Base之后。业务POST使用白名单 `Origin: https://yujie0909.github.io`、`Content-Type: application/json`、`Authorization: Bearer <会话token>`。仅session兑换不需要token。Origin只负责跨域，身份来自展览口令和签名token。

| 方法/路径 | JSON请求或参数 | 响应 |
|---|---|---|
| GET /api/health | 无 | ok, version, 布尔配置状态（databaseVerified为null，health不查数据库） |
| POST /api/session | accessCode | sessionId, token, expiresAt（毫秒时间戳，24小时） |
| POST /api/world/generate | sessionId, requestId(UUID), idealInput(≤2000字) | sessionId, requestId, imageId, imageUrl, worldSpec, status, width, height, urlExpiresAt, expiresAt |
| POST /api/world/edit | sessionId, requestId, idealInput, realityInput(≤4500字), referenceImageId | imageId, imageUrl, referenceImageId, revisedWorldSpec, worldSpec, status, width, height |
| POST /api/reflection/generate | sessionId, requestId, idealInput, realityInput, worldImageId, editedImageId | sessionId, requestId, status, text |
| POST /api/tasks/status | sessionId, requestId | status(pending/complete/unknown/failed), result；只查已有任务，不启动异步工作 |
| POST /api/wordcloud/preview | sessionId, text(≤500字) | text, keywords, status=pending；不写分享 |
| POST /api/reflections | sessionId, submissionId(UUID), text, consent=true | saved, replayed, status=pending |
| POST /api/wordcloud/share | 同上，requestId可替代submissionId | 同上 |
| GET /api/reflections 或 /api/wordcloud | offset(0–1000)，每页20 | reflections, words:[{word,frequency}], nextOffset |
| GET /api/images/:imageId | 服务端返回的签名查询参数 | image/jpeg、png或webp字节 |
| POST /api/admin/cleanup | 管理员Bearer，不需要body | ok, removed |

图片不返回内部fileId。URL是5分钟能力链接，过期后使用原requestId调用tasks/status刷新；最长不超过会话有效期。编辑由后端从所属imageId读取真实原始字节作为inlineData，拒绝任意外部URL。寄语的场景设定由服务器读取，不信任前端自带worldSpec。Base64仅在处理内存，图片仅存私有对象桶，不存数据库大字段。

成功生成响应示例（占位值，非真实凭证）：
```json
{"sessionId":"<UUID>","requestId":"<UUID>","imageId":"<UUID>","imageUrl":"<短期签名HTTPS地址>","status":"complete","width":1376,"height":768,"worldSpec":{"prompt":"<经验证场景提示词>"},"expiresAt":0,"urlExpiresAt":0}
```

错误结构 `{ "error": "<code>" }`：400输入/同意无效；401会话或图片链接失效；403来源/归属；409幂等冲突或任务已保留；413请求过大；415非JSON；422不适合公开；429额度/速率；502模型认证、权限、参数、结构或图片不兼容；503配置/数据库/存储不可用或紧急停用；504结果未知。前端取消HTTP请求并不保证上游停止计费；不自动用新ID重试未知结果，先查原任务状态。

## 构建、部署、数据库

`npm ci && npm test && npm run package`（本目录）。测试使用mock模型和临时真实嵌入式PostgreSQL；与上面的云端真实验证分开。

ZIP：`experience/artifacts/cloudbase/flow-space-api-yunzhu.zip`。`npm run deploy:code` 使用官方tcb执行**既有函数代码更新**，强制原HTTP/Nodejs20.19匹配，且对比所有原变量保持不变；不执行fn deploy、不创建函数。CLI登录通过官方设备授权，凭证留在CLI私有存储。可用TCB_BIN指定CLI路径。

已有云端表执行过 `0001_core.sql` 和 `0002_exhibition.sql`；可重入、增量，不清空数据。RPC仅service_role可用，私有表拒绝anon/authenticated/PUBLIC。不要把部署配置中的示例变量覆盖到云端。

前端后续可使用 `VITE_API_BASE_URL=<上述完整API Base>`，前端现已在同一PR #3接入展览口令兑换及world/edit/reflection接口，生产构建变量也已配置；详见../README.md和../docs/AI-FRONTEND.md。GitHub Pages仍未发布新版本，不能把后端真实验证或前端拦截测试描述成正式站点已完成真实双AI链路。CloudBase默认域名和中国大陆真实用户网络未在用户设备验证；正式域名、备案与配额限制仍以控制台实际要求为准。

### 图片编辑失败后的寄语兼容

`POST /api/reflection/generate` 的 `editedImageId` 现在可省略：仍须提供属于该会话、已成功完成的 `worldImageId`，服务端从数据库读取原始场景。提供编辑ID时仍严格校验图片归属及原图关联。省略并不代表编辑成功；前端必须标明未完成融合。授权、原子额度预约、每会话一次及幂等约束不变。编辑结果未知仍只通过原requestId查询，不重新生成。

编辑规划复用严格ideal字段模板与等价描述类型规范化；仍需通过相同结构校验，失败不自动重试付费请求。

### 固定视觉风格与用户场景连续性

`scene-direction.mjs` 保存用户两张内嵌参考图的版本化文字视觉规范（cinematic-lived-world-v1）。当前没有可读取的原始参考PNG文件；公开模型文档未确认多图参考，不假装已上传参考图二进制。使用已验证的单主图模式：第三页采用参考1提炼的写实风格，用户/结构化计划决定地点；第五页必须上传本会话实际原图，参考2的生活化风格仅作为文本约束，新增物件须符合实际习惯。图片结果记录imagePromptVersion。

最终图片提示词在worldImagePrompt/editedImagePrompt构建，直接用于ai.image，不仅用于文本规划。规划请求采用相同方向与严格结构模板。文本等待上限45秒，图片100秒，云函数原180秒保持不变。已终止的文本规划不可能再启动图片请求：记failed但保留每日消耗、会话一次和原ID防重，billingUnknown仍保留；图片/存储阶段未知仍记unknown且保留并发保护。

### 任务生命周期迁移（待实际部署）

先执行0004_task_lifecycle.sql，再部署新函数。既有180秒执行上限采用240秒有限租约；计费unknown与执行占位分离，过期占位按需释放，不返还费用、不重发原任务。新增stage与recover_storage仅由后端调用；状态响应仅公开当前会话的脱敏诊断。未受理的execution_busy可手动原ID重试，已预约请求仍只查状态。部署脚本拒绝在旧RPC上发布新代码。

0004已于2026-12-04在既有云数据库执行并验证；新版原函数已部署Active，120/1及所有环境变量保留。真实浏览器标准三任务均200，无付费重试。错误诊断补充具体规划格式/JSON、存储和状态服务提示，避免所有失败显示同一文案。额度与任务状态证据见BACKEND_HANDOVER第20节。
