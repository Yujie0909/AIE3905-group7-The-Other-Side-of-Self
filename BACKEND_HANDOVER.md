> 最新阶段：用户已明确授权修复麦克风、简化单人体验后合并PR #3并正式发布GitHub Pages，不再等待发布确认。当前修复、测试、回滚标签及证书边界见末尾第15节；最终发布状态读取PR和正式source-commit.txt。前面“未获发布授权/只做准备”为历史记录。

# 后端开发交接：CloudBase + 云筑Hub

更新时间：2026-12-03（北京时间）。

## 0. 交接结论与立即执行的约束

**已经开始并完成了一部分实际后端开发；没有完成云端部署或真实付费模型验证。**

用户已明确要求暂停当前开发，等待其重新启用 Tencent CloudBase 插件、完成腾讯云授权，必要时新建 Codex 对话。本文件用于接续，不能当作部署完成报告。

- 停止继续尝试当前不可用的 CloudBase 工具。
- 保留所有现有有效修改；不执行 `git reset`、`git clean`、整仓库回退或其他丢失进度的操作。
- 当前有大量**未跟踪、未提交**的后端文件，不能仅凭 `git diff` 为空判断没有开发。
- 不要要求用户重新提供真实 API Key；不在聊天、日志、文档或 Git 中记录真实密钥。
- 不重新创建 CloudBase 环境、数据库或同名云函数；不购买套餐、服务器或付费资源。
- 不改七页 UI、背景、文字、字体、麦克风、布局、手机适配、导航、原交互流程。
- 前端仍使用现有 GitHub Pages；本阶段不把未验证 API 接入正式前端，不再次发布前端。
- 新后端是候选版本，尚有部署条件与实现差距，详见第 8、10 节。不能直接上传就宣称成功。

## 1. 已确定的项目、环境和账户信息

| 项目 | 已确定信息 |
|---|---|
| 项目 | AI 互动艺术作品《自我的彼岸 The Other Side of Self》/《心流空间》 |
| 仓库 | https://github.com/Yujie0909/AIE3905-group7-The-Other-Side-of-Self |
| 工作区仓库根目录 | `/workspace/AIE3905-group7-The-Other-Side-of-Self` |
| React/Vite 应用 | `experience/` |
| GitHub Pages | https://yujie0909.github.io/AIE3905-group7-The-Other-Side-of-Self/ |
| 可复用草稿 PR | https://github.com/Yujie0909/AIE3905-group7-The-Other-Side-of-Self/pull/2 |
| PR #2 源分支 | `codex/core-ai-services` |
| 本轮读取的 PR #2 HEAD | `41e770a5b9ae3f0c456181ca109e4e870c39d2c7` |
| CloudBase 环境 ID | `flow-space-d9gzw4xiiba0881b3` |
| 已有云函数 | **`flow-space-api`** |
| 函数类型 | 用户此前确认 HTTP 云函数；本轮未通过控制平面再次核实 |
| 数据库类型 | 用户此前确认 PostgreSQL，共享集群；本轮未检查云端 schema |
| 已有网关前缀 | `/flow-space-api` |
| 已知 HTTPS API Base | `https://flow-space-d9gzw4xiiba0881b3-1524535587.ap-shanghai.app.tcloudbase.com/flow-space-api` |
| 已知 health 地址 | `https://flow-space-d9gzw4xiiba0881b3-1524535587.ap-shanghai.app.tcloudbase.com/flow-space-api/api/health` |

用户确认已经在上述云函数配置以下六项，**不需要重新提供 Key**：

- `YUNZHU_API_KEY`：真实值已由用户在 CloudBase 配置；本轮没有读取该值。
- `YUNZHU_BASE_URL=https://www.yunzhuhub.com/v1`
- `YUNZHU_TEXT_MODEL=deepseek-v4-flash-0731`
- `YUNZHU_IMAGE_MODEL=gemini-nano-banana-2.1`
- `YUNZHU_IMAGE_EDIT_MODEL=gemini-nano-banana-2.1`
- `ALLOWED_ORIGINS`：用户确认已配置 GitHub Pages 的 Origin。该站点的 Origin 为 `https://yujie0909.github.io`，不含仓库路径。

本轮未改动任何云端变量。后续部署必须保持这六项，不得提交空的变量列表覆盖现有配置。

## 2. 原始任务的完整要求清单

下列清单保留原始后端开发任务的功能、安全、部署、测试和交付要求，不代表每项已经完成。

### 2.1 项目边界与开发原则

1. 直接检查现有项目、后端、DeepSeek/ARK Adapter、API 封装、函数入口和依赖、CloudBase 部署配置、数据库、词云、GitHub Pages 发布方式和页面状态传递，优先复用。
2. 使用已经安装并授权的 CloudBase 插件/MCP/相关 Skills，执行云端检查、开发、部署和真实测试，不能只给计划或样例。
3. 不重新创建 React 网站、CloudBase 环境或同名函数；不删除原函数和历史数据。
4. 不修改七页视觉、定稿图片、文案、字体、现有交互流程；不迁移 GitHub Pages。
5. 允许改后端及后端依赖、测试、既有数据库/存储、路由、API 使用说明。
6. 不把尚未测试完成的 API 接入正式前端，不擅自购买资源或开通付费服务。
7. 常规、非破坏性且无新增资源费用的开发/授权范围内部署不需逐项询问；新增收费资源、破坏性操作、密钥暴露仍禁止擅自执行。

### 2.2 官方资料与接口依据

优先按以下官方文档的实际支持能力实现，不猜测格式：

- https://wx.yunzhuhub.com/manual/
- https://wx.yunzhuhub.com/developer/
- https://docs.yunzhuhub.com/reference/
- https://www.yunzhuhub.com/pricing/gemini-nano-banana-2.1
- https://docs.yunzhuhub.com/reference/generated/gemini-relay-v1-beta-post-v1beta-models-model-generate-content
- https://docs.yunzhuhub.com/reference/generated/create-chat-completion-post-v1-chat-completions
- https://docs.cloudbase.net/cloud-function/develop/ai-local
- https://docs.cloudbase.net/ai/cloudbase-ai-toolkit/mcp-tools

补充数据库和存储官方资料：

- https://docs.cloudbase.net/database/postgresql/http/rpc
- https://docs.cloudbase.net/http-api/basic/apikey
- https://docs.cloudbase.net/storage/sdk
- https://github.com/TencentCloudBase/node-sdk/blob/master/docs/storage.md

### 2.3 CloudBase 云端检查与回滚

1. 验证 MCP 连接和腾讯云授权，查询可访问环境。
2. 定位既有 `flow-space-api` 并确认目标环境。若多个同名函数且确实无法确认，才询问环境 ID；本交接已经提供明确 ID。
3. 查询函数实际类型（Event/HTTP）、运行时、入口、内存、超时、状态、HTTP 配置。
4. 只读取变量**名称和配置状态**，不读取/输出真实密钥。
5. 查询数据库实际类型、表/集合，既有存储能力、权限、HTTP 路由、真实 HTTPS 地址。
6. 备份云端现有代码与必要的非敏感配置以便回滚。密钥备份只能通过安全平台机制，不出现在聊天或仓库。
7. 以实际函数类型实现请求体解析、入口、路由、响应，不能把 Worker Runtime 原样复制。
8. 未授权时通过官方授权流程引导，不要求聊天粘贴密钥。

### 2.4 统一云筑Hub客户端

集中处理文本、文生图、参考图编辑、超时、响应解析、错误、用量控制、脱敏日志。

文本要求：

- 服务端读取 `process.env.YUNZHU_API_KEY`；模型读取 `YUNZHU_TEXT_MODEL`。
- OpenAI 兼容 `POST https://www.yunzhuhub.com/v1/chat/completions`，Bearer 认证，初期非流式，按官方支持发送 model/messages 等。
- 理解 Page 02 理想生活，提取环境、角色、活动、物件、情绪并生成具体绘图提示词。
- 分析 Page 04 现实习惯，为 Page 05 提供局部编辑指令，为 Page 06 提供个性化寄语。
- 结构化模型输出必须经服务端校验，不能直接作为可信程序数据。

图像要求：

- 服务端读取 `YUNZHU_IMAGE_MODEL`，优先 Gemini 原生 `POST /v1beta/models/{model}:generateContent`，Bearer。
- 基址原本含 `/v1`，Gemini 路径必须从 Origin 正确拼接，不能出现 `/v1/v1beta`。
- 请求包含 contents、generationConfig，明确图像输出；responseModalities、imageConfig、尺寸和比例以模型实际支持为准。
- 尺寸比例匹配 Page 03/05 的独立展示层，初期低成本测试，不替换固定背景。
- 不虚构模型支持能力，不擅自换付费模型。

真实参考图编辑要求：

- 模型读取 `YUNZHU_IMAGE_EDIT_MODEL`。
- Page 05 必须使用 Page 03 真实生成图片，不能仅把第三页文字提示词重新文生图。
- 服务端验证 imageId 所属会话，读取真正图片，不信任浏览器传入任意外部 URL。
- 真实验证 contents.parts 中 text 与 inlineData/mimeType/Base64 的兼容性；公开文档未完整承诺输入结构，不能因为标准格式或 mock 通过就宣称支持。
- 失败时检查状态和脱敏错误，区分认证、权限、参数及参考图输入支持问题；查官方其他明确格式，不盲目重复扣费，不用普通文生图冒充编辑。
- 保留原图主要构图、空间、主体、光影，只加入用户现实生活细节，不将习惯视为负面因素，不重画全新世界。

响应和图片存储要求：

- 按实测 candidates/content/parts 等响应处理 Base64、MIME 或合法 URL，不猜测。
- 保存至既有 CloudBase 云存储或其他已经可用对象存储，返回 imageId、可访问临时 URL、必要尺寸和任务状态。
- 不把巨型 Base64 长期存数据库；图片默认仅当前会话可访问，不永久公开。
- 实施图片归属权限、生命周期和自动清理。

### 2.5 六类业务 API 的原始要求

优先兼容已有约定；原任务建议如下业务接口：

1. `GET /api/health`：不调用收费模型、不泄露变量值，返回状态/版本和必要的非敏感配置状态，可浏览器访问。
2. `POST /api/world/generate`：接收 sessionId、idealInput（完整 Page 02 输入）、requestId。验证→文本理解→场景规划→真实生图→存储→返回 sessionId/imageId/imageUrl/worldSpec/status/requestId。忠实表达用户，不一律豪宅湖景，不画文字/水印/网页 UI，艺术化但不替用户改意图。
3. `POST /api/world/edit`：接收 sessionId、idealInput、realityInput（完整 Page 04 输入）、referenceImageId、requestId。验证归属→读取真实原图→分析双方输入→编辑指令→真实图文编辑→存储→返回 sessionId/imageId/imageUrl/referenceImageId/revisedWorldSpec/status/requestId。仅必要局部修改，现实习惯非负面判断。
4. `POST /api/reflection/generate`：原建议输入 sessionId、idealInput、realityInput、worldSpec、revisedWorldSpec；个性化寄语建议80–150汉字，具体联系真实表达，温柔克制、无说教诊断、无臆测经历，只正文、无标题/思维过程。会话缓存防重复收费。
5. `POST /api/reflections`：sessionId、submissionId、text、consent。只有明确 consent=true 且内容通过服务端检查才可写公开感想库。不自动上传理想/现实私人原文、未经授权的 AI 寄语、拒绝公开内容或原始音频。
6. `GET /api/reflections`：仅查询符合公开条件的感想文本、关键词、词频、必要分页，不暴露私有记录或认证信息。关键词优先中文分词/停用词/频率统计，不必额外付费 AI。

### 2.6 数据库、存储与隐私

- 复用已有数据库，按真实类型使用官方能力；不新增第三方数据库，不清空历史数据。
- 必要表/集合示例 reflections：id、submission_id、text、keywords、created_at、consent、status（pending/published/hidden）。还可增加必要会话、图片引用、任务和防重结构。
- submission_id 唯一约束或原子幂等；事务/原子更新实现可靠词频和限额，不依赖单实例内存。
- 数据库后端访问或严格权限控制，不能设全库公开或允许匿名客户端直接写。
- 内容筛查、身份信息保护；私人会话和图片合理过期清理；真实用户历史数据必须备份保护。
- 没有数据库/云存储权限先查具体原因，不为了绕过授权开新资源。

### 2.7 函数、HTTP 与长任务

- 检查真实执行/网关超时、内存、请求响应大小、公网出站、存储角色权限、并发限制；套餐内合理调整须有实际依据，不机械设置固定时长。
- 复用现有路由；若没有，用正确函数类型配置 HTTPS 服务。
- JSON 请求、OPTIONS、GET/POST、CORS `ALLOWED_ORIGINS`、路径前缀不能重复；前端只请求后端，不直连云筑Hub。
- 如生图超过网关同步期限，必须使用平台支持且持久化的可靠任务/查询机制。不能返回后只依赖未等待 Promise 继续执行。

### 2.8 收费接口防滥用（上线前置条件）

至少包括：

- 服务端身份或展览访问验证；服务端签发有有效期会话凭证。
- 默认每会话一次 Page 03 生成、一次 Page 05 编辑、一次 Page 06 寄语。
- 数据库持久化幂等和防重复、限频、跨实例并发限制、可配每日总限额。
- 输入长度/图片尺寸限制、图片归属、固定模型白名单/上游地址、紧急停用开关。
- 不只依靠 CORS、前端按钮或单个实例内存；费用控制和访问验证未完成不能公开无认证付费接口。
- 管理员凭证安全配置，不在聊天/日志输出；新增配置需说明用途和安全配置方式。

### 2.9 真实部署与付费测试

按顺序完成：本地检查测试→更新既有函数→检查部署→确认变量保留→health→文本→生图→使用该真实图片编辑→数据库写读幂等→日志排错→HTTP/CORS。

初次付费测试限定一轮虚构测试体验：

- Page 02：“我希望住在靠近湖泊的小房子里，成为一名自由画家，拥有安静且充满自然光的绘画空间。”
- Page 04：“我习惯每天喝咖啡、阅读纸质书，并在晚上听音乐。”
- 仅一次理想场景文本分析、一次文生图、一次现实细节文本分析、一次真实参考图编辑、一次寄语。
- Page 03 应有湖景、画室、自然光；Page 05 保留该真实原图空间和构图，加入咖啡、书和音乐细节。
- 数据库用隔离测试记录，不污染正式词云；完成后只清理本轮测试记录。
- 失败不无限重试。可能扣费但结果未知时先查任务、状态、日志。
- 权限、余额、上游不支持编辑或部署权限阻碍均如实报告，不能模拟成功。

### 2.10 原始最终交付要求

A. 环境 ID、函数名/类型、部署状态、实际运行时/超时/内存、路由、HTTPS Base、health 完整 URL。

B. 分别报告文本、生图、真实编辑、寄语、数据库写入/读取、CORS、防重。明确区分 mock、本地、云端实测；提供第三页原图和第五页真实编辑图对比。

C. 提供 VITE_API_BASE_URL 的真实值，各路由/方法/输入/输出/错误码/会话鉴权，以及是否需异步查询。

D. 本地文件和云资源变更、费用控制、剩余问题、用户最少操作。

安全检查和真实云端测试才是最终验收，不能用构建、变量存在或 health 200 代替。

## 3. 本轮实际完成的检查

1. 检查当前仓库和分支，发现正式 main 对应的七页版本是静态演示，当前 checkout 不含 PR #2 后端。
2. 通过 GitHub 工具读取 PR #2 信息；该 PR 仍 open/draft、未合并。本轮没有合并或修改 PR，也没有推送新的后端提交。
3. 获取 `codex/core-ai-services`，从其明确 SHA 恢复 `experience/cloudbase/` 和 `experience/shared/` 到当前工作树；**没有恢复 PR #2 的旧前端/样式/根 package 配置**，避免覆盖最新 UI。
4. 为当前前端版本建立本地 checkpoint 分支（见 Git 节）。
5. 阅读云筑Hub生成/文本官方参考、模型页，核对 Bearer、路径和 generationConfig。`wx.yunzhuhub.com/manual/` 与 `/developer/` 在文档读取工具中不可访问，未假装读到内容。
6. 阅读 CloudBase PostgreSQL RPC/服务端 ApiKey 官方资料和 Node SDK 存储说明。
7. 检查可用工具、技能及插件目录：当前会话没有 CloudBase 工具/技能；按 “Tencent CloudBase” 和 “cloudbase” 搜索均无结果。这只证明**当前会话未暴露可调用工具**，不证明用户其他客户端未安装。
8. 云环境状态没有可用的腾讯云授权凭据绑定；未搜寻历史明文 Key，未要求用户发 Key。
9. 用已知网关执行无付费健康、OPTIONS 和公开词云接口检查，得到第 7 节的真实结果。
10. 本地 `tcb` / `cloudbase` 命令检查没有得到可用命令路径；未安装或借用其他腾讯云账户凭据绕过插件。

## 4. 实际开发的文件与代码用途

### 4.1 当前候选后端的活动代码

| 文件 | 用途/状态 |
|---|---|
| `experience/cloudbase/entry.mjs` | 候选云函数 HTTP 入口，已改为调用 createYunzhuApi；监听 9000/0.0.0.0，SIGTERM/SIGINT 清理 |
| `experience/cloudbase/scf_bootstrap` | PR #2 复用的可执行启动文件，进入 /var/user 并运行 index.cjs |
| `experience/cloudbase/yunzhu-api.mjs` | 新 HTTP 路由、会话/HMAC、CORS、持久化任务流程、归属、签名图片代理、明确同意、维护清理 |
| `experience/cloudbase/yunzhu.mjs` | 新统一云筑Hub客户端，固定 Origin/模型，非流式文字、结构校验、图像/inlineData 编辑、超时/错误脱敏/体积检查 |
| `experience/cloudbase/exhibition-store.mjs` | 新 HTTPS PostgREST RPC Adapter；只调用固定 flow_exhibition_rpc，服务端 ApiKey，不接收任意 URL/SQL/RPC 名称 |
| `experience/cloudbase/private-storage.mjs` | 新 CloudBase Node SDK 私有存储 Adapter，上传、服务端下载、清理；SDK使用执行角色，不手填长期腾讯云密钥 |
| `experience/cloudbase/reflection-safety.mjs` | 新感想清洗、基础敏感信息拦截、Intl.Segmenter 中文分词/停用词；新感想默认 pending，不能自称自动审核完成 |
| `experience/cloudbase/migrations/0002_exhibition.sql` | 新增会话、任务、感想、清理队列、未知结果占位表及事务 RPC；仅 service_role 执行，原子预算/幂等/权限/词频聚合 |
| `experience/cloudbase/build.mjs` | 从 PR #2 修改：打包新入口、复制全部迁移，生产安装不含测试依赖，生成新 ZIP |
| `experience/cloudbase/package.json` / `package-lock.json` | 后端独立依赖：CloudBase Node SDK；保留原 captcha 依赖供旧实现回退；dev-only PGlite/esbuild，test/build/package 脚本 |
| `experience/cloudbase/tests/yunzhu.test.mjs` | 新4项后端集成测试，mock 上游 + 临时真实嵌入式 PostgreSQL |
| `experience/cloudbase/YUNZHU-API.md` | 当前实现/API契约、云端配置、安全开关、迁移和发布前置条件；前端后续对接文档 |

### 4.2 从 PR #2 恢复且保留的复用/回退文件

以下文件在原 main checkout 中不存在，因此 Git 显示未跟踪；它们不是本轮从零重写的模块：

- `experience/shared/contracts.ts`：Plan/Analysis/Reflection 校验，旧关键词清洗。
- `experience/shared/ai-prompts.ts`：已有任务提示词和基本规则；新客户端复用。
- `experience/shared/provider-config.ts`：旧 DeepSeek/ARK 配置校验，保留。
- `experience/cloudbase/errors.mjs`：复用 Failure/fail。
- `experience/cloudbase/rdb-http.mjs`：复用数据库配置判断和旧 RPC Adapter。
- `experience/cloudbase/migrations/0001_core.sql`：旧词云、限额、图像任务事务 RPC；新增迁移依赖其既有表和 quota 能力。
- `experience/cloudbase/api.mjs`：旧 DeepSeek/ARK HTTP 实现，保留回退；**新 entry 不使用它**。
- `experience/cloudbase/providers.mjs`：旧 DeepSeek/ARK Adapter，保留回退；新流程不调用。
- `experience/cloudbase/captcha.mjs`：原腾讯验证码实现，当前展览会话流程未调用。
- `experience/cloudbase/cloudbaserc.json`：PR #2 遗留目标配置；含 Nodejs20.19、180秒等**声明**，不是本轮查得的真实云端配置。禁止未检查云端就盲用覆盖。
- `experience/cloudbase/env.example`：旧环境变量示例，不含真实密钥；不是本轮应直接应用的云端变量清单。
- `experience/cloudbase/check-api.mjs`、`verify-providers.mjs`：旧预检/模型脚本；不能用它们验证新流程或无意触发旧付费测试。
- `experience/cloudbase/audit-frontend-build.mjs`、`public-build-config.mjs`：旧前端构建检查辅助，未接入当前根 scripts。

只有一个候选新入口，没有同时启动两套后端。旧代码未删除，既有云端函数也未被替换。

### 4.3 本地构建产物

- ZIP：`experience/artifacts/cloudbase/flow-space-api-yunzhu.zip`，约11MB。
- ZIP SHA-256：`b5c5d971783ea51788c773b005e4627e0f284ab50cb6b9a14dc193d852aec0cb`。
- 解包候选目录：`experience/artifacts/cloudbase/function/`。
- 包含 index.cjs、scf_bootstrap、生产依赖、两份迁移；已检查无 `.env`、测试 PGlite 和 fixture Key 常量。
- 此处产物被 `experience/.gitignore` 忽略，不会自动进入 Git 或随源码跨新工作区迁移。可在 cloudbase 目录运行 `npm ci && npm run package` 重建。
- **ZIP 尚未上传 CloudBase。** 修改 GitHub 源码或生成 ZIP 均不等于云端更新。

## 5. 候选 API 的当前实现状态

共同 Base 为上面的已知网关前缀；以下新路由**尚未部署到该公网地址**。

| 路由 | 候选实现/验证状态 |
|---|---|
| GET `/api/health` | 新版本标记 `yunzhu-exhibition-v1`，只布尔配置状态，不请求收费模型或数据库；本地打包进程验证200 |
| POST `/api/session` | 入场口令摘要校验、持久化限频、签发1小时HMAC会话；本地测试通过 |
| POST `/api/world/generate` | 校验完整 idealInput，服务端文本规划→生图→存储→任务结果；仅 mock 上游/本地数据库验证 |
| POST `/api/world/edit` | 当前会话原图 ID→存储读取真实字节→inlineData+编辑指令→新图；拒绝其他会话图片及将编辑图冒充原图；只有本地模拟模型验证，云筑Hub参考图兼容性未知 |
| POST `/api/reflection/generate` | 上下文个性化寄语，数据库缓存；本版要求 worldImageId/editedImageId，服务端取两份设定，不信任浏览器任意传 worldSpec；真实模型未测试 |
| POST `/api/wordcloud/preview` | 预览规范化感想及分词，不写分享、不额外请求模型；本地测试 |
| POST `/api/reflections` | consent=true 才保存，submissionId 幂等，默认待审核 pending；本地测试 |
| POST `/api/wordcloud/share` | 上一条的别名，可用 requestId 代替 submissionId；当前为新 text/consent 契约，不是旧 words/approval 契约 |
| GET `/api/reflections` / `/api/wordcloud` | 只返回 published 感想、词频、分页；聚合兼容旧 flow_wordcloud_words；本地测试 |
| GET `/api/images/:imageId` | 服务端签发5分钟、会话归属的HMAC私有图片代理链接；过期/伪造拒绝，不返回原存储 fileId；本地测试 |
| POST `/api/tasks/status` | 仅查询已有请求 pending/complete/unknown，已完成图片链接可刷新；**不是异步任务执行器** |
| POST `/api/admin/cleanup` | 独立管理员Bearer，清理过期私人会话、图片队列；未知计费占位保留；尚未在真实平台配置定期调用 |

### 5.1 已实现的安全行为

- 只有健康、公开读取和短时签名图片可不带展览 Bearer；业务 POST 还需白名单 Origin。
- Origin/CORS 不作为收费身份；入场口令+有期限会话+持久化配额共同控制。
- 默认每会话各一次 world/edit/reflection；重复同 requestId/同内容取缓存，不重新调用模型；冲突或结果不明不自动重发。
- 数据库事务保留配额及跨实例并发，默认全局每日20任务、并发2，可配上限；未知结果也占配额。
- 过期清理不能重置每日付费预算；未知结果不会因会话清理而消失并释放不明计费并发。
- 私有图片只按服务器归属ID读取，不接受外部 URL；模型白名单/固定源；入参/响应/图片大小限制。
- 不保存完整原始理想/现实段落；必要的场景结果在私有任务中会话期保存，需真实清理保障过期处理。
- 公开全文没有自动放行：本地基础过滤不能可靠识别所有姓名、隐私或不当语义，故默认 pending 等人工审核。
- 代码不记录 API Key、原始私密输入、原始音频或完整上游错误；无原始音频上传功能。
- 付费功能缺省关闭；前置条件未核实返回503，不以不安全方式绕过。

## 6. 服务端配置与部署前置条件

本节只列变量名和用途，**没有实际密钥**。不能据此认为云端已经配置或可以直接开启。

保留用户已经配好的六项 YUNZHU/ALLOWED_ORIGINS，不重新索取。

还需通过 CloudBase 插件检查实际存在状态：

- `CLOUDBASE_ENV_ID`：既有环境 ID。
- `CLOUDBASE_DB_TYPE=postgresql`。
- `CLOUDBASE_SERVER_API_KEY`：CloudBase 环境配置→ApiKey 管理的服务端 ApiKey，仅后端访问 PostgreSQL HTTPS RPC；不需要 DATABASE_URL、CA、TCP公网、数据库升级。
- `SESSION_SIGNING_KEY`：至少32字符随机后端密钥。
- `EXHIBITION_ACCESS_CODE_HASH`：管理员入场口令 SHA-256 摘要；原口令在安全渠道管理，不写本文件或聊天。
- `MAINTENANCE_TOKEN`：至少32字符独立维护密钥。
- `PUBLIC_API_BASE_URL`：真实网关完整前缀，生成临时图片链接使用。
- `API_PATH_PREFIX=/flow-space-api`：以实际路径透传核实，避免重复。
- `AI_ENABLED`：紧急停用/上线开关，缺省关闭。
- `AI_SYNC_VERIFIED`：只有实际执行/网关期限可容纳同步文本+图像/下载/存储链路后才能开；当前未核实，不能盲开。
- `PRIVATE_STORAGE_VERIFIED`：既有桶私有权限、执行角色访问和对象生命周期检查通过后才能开。
- `CLEANUP_SCHEDULE_VERIFIED`：可信周期清理任务已配置、实测成功后才能开。
- `AI_DAILY_MAX`：默认20，最高100，三类生成合计；失败不明结果保守占用。
- `AI_MAX_CONCURRENT`：默认2，最高4，跨实例数据库占位。

新私有存储 Adapter 通过 CloudBase Node SDK 自动使用执行角色；不要要求用户手填平台保留的 TENCENTCLOUD_SECRETID/SECRETKEY，不拿长期访问密钥替代临时角色。

真实部署前必须导出现有代码和非敏感配置；维护角色/数据库 ApiKey 权限、桶私有读写及定期清理都需要实际检查。无需开启 PostgreSQL 公网或创建新库。

## 7. 已执行测试：严格区分实测级别

### 7.1 本地后端测试：4项通过，0失败

命令：`npm --prefix experience/cloudbase test`。

1. **mock 上游**：OpenAI/Gemini正确路径、/v1 与 /v1beta 拆分、固定模型/Origin、inlineData 真字节传递、固定低成本1K请求、认证错误脱敏。
2. **临时嵌入式真实 PostgreSQL（PGlite）**：迁移执行、任务保留与冲突、缓存、事务回滚、同意、跨会话归属拒绝、anon/authenticated ACL、公开词频、不重复计数、关闭再打开后的持久性。
3. **本地 HTTP + mock 模型 + 嵌入式 SQL**：会话、CORS、签名图片、生成/编辑/寄语控制流、缓存防重复、明确同意、私密信息拒绝、停用开关。图片是测试fixture，**不是真实模型生成图**。
4. **SQL预算与清理回归**：清理不能重置当日预算，也不能抹去不明计费并发占位。

开发中遇到过一个测试夹具关闭 PGlite 两次的问题，已修正；最终4项全通过。不要把该开发过程写成云端失败/修复。

### 7.2 打包与运行：本地通过

- `npm --prefix experience/cloudbase run package` 成功。
- 直接启动解包后 index.cjs，在9000端口请求 health 得到200和 `yunzhu-exhibition-v1`。
- 无配置时 `aiEnabled=false` 等状态正常，启动不访问 AI/数据库，不阻塞静态前端。
- 新打包服务本地 OPTIONS 正常允许 `Content-Type,Authorization`。
- 测试子进程结束时已 SIGTERM 停止；没有为了本轮配置后台常驻、自启或公网隧道。
- ZIP检查包含 bootstrap、迁移及生产依赖，不含 `.env`、PGlite 测试依赖或 fixture Key 常量。

### 7.3 现有前端：构建与5项测试通过

- `npm --prefix experience run build` 成功。
- `npm --prefix experience test`：5项现有状态/话题/语音中间结果等测试通过。
- 构建产物仍为 `index-qdI8NcKP.css` / `index-C3-y1HTg.js`，背景 hashes 未改变，说明本轮没有改前端。
- **本轮没有重新做七页浏览器截图/麦克风硬件/移动端整流程验收**；之前UI任务已经做过，但不能冒充本轮新后端上线联调。
- 没有新部署 GitHub Pages。

### 7.4 云端无付费 HTTP 检查：确实执行过

健康检查：

- 上述完整 CloudBase health 地址返回 HTTP200。
- 响应仍是旧实现：`ok=true`、`service=flow-space-api`、`platform=cloudbase`、`textConfigured=true`、`imageConfigured=true`、`databaseType=postgresql`、**`databaseConfigured=false`**、`databaseVerified=null`、**`verificationConfigured=false`**、`gatewayPrefix=/flow-space-api`。
- 该旧响应没有新版本 `yunzhu-exhibition-v1`，也不能证明 YUNZHU Key/模型已经验证；textConfigured/imageConfigured 来自旧 DeepSeek/ARK判断。

跨域预检：

- 对 `/flow-space-api/api/world/generate` 发 OPTIONS，Origin 为 GitHub Pages，得到204。
- 允许 Origin 正确；但允许头仍是 **`Content-Type,X-Flow-Token`**，不含新会话的 Authorization。
- 因此只能说旧版基础 Origin/CORS 响应可达，**不能说新后端 Authorization 跨域链路通过**。OPTIONS204也不证明该业务路由存在。

词云：

- GET `/flow-space-api/api/wordcloud` 得到 HTTP503、`{"error":"database_not_configured"}`。
- 尚未成功连接真实数据库，也没有查询真实表内容或写入/清理任何云端数据。

### 7.5 没有执行的真实测试

- 云筑Hub真实文本：未执行。
- 云筑Hub真实文生图：未执行。
- 云筑Hub真实参考图编辑：未执行。
- 云筑Hub真实个性化寄语：未执行。
- 真实 CloudBase PostgreSQL 读写/事务/幂等：未执行。
- 真实 CloudBase 私有存储上传/下载/清理：未执行。
- 新 API 的正式 GitHub Pages 联调：未执行；按用户边界不得现在接正式前端。
- 本轮真实付费模型调用次数为0；没有可提供的真实 Page03/05 生成对比图片，不得拿fixture或背景图冒充。

## 8. 尚未完成事项及具体实现差距

1. CloudBase MCP 未连接/未暴露工具，无法核查授权、环境、函数、变量、日志、数据库和桶，更不能安全部署。
2. 没有导出当前云端代码/非敏感配置备份；本地 checkpoint 和保留旧 PR 不能代替云端备份。
3. 新增迁移尚未在真实 PostgreSQL执行；尚未确认服务端 ApiKey 存在/权限、RLS/角色及既有 schema 兼容。
4. 实际函数类型/Node运行时/内存/执行超时/网关超时/体积限制未知。旧 cloudbaserc 的180秒只是旧配置声明。
5. 新同步流程在未验证时关闭。**没有实现可靠异步队列/平台任务执行器**；若网关不足以支持30秒文字+100秒图像等链路，必须先补平台支持的可靠机制，不能直接打开 AI_SYNC_VERIFIED。
6. 云筑Hub模型权限、余额、实际返回图像格式、参数支持、参考图编辑能力均未实测。mock不能代替。
7. 当前图像解析接受内联PNG/JPEG/WebP；没有实现任意 URL 图像下载（避免SSRF）。若真实返回其他合法格式/URL，需要先按官方实际结果适配，不能盲跟URL。
8. PNG可读真实尺寸；JPEG/WebP当前 width/height 为 null，尚未解析，不能伪报尺寸。
9. 当前参考图编辑是有真实字节输入的**请求实现**，不是上游编辑能力已确认。正常文生图绝不能作为编辑降级假成功。
10. 私有存储权限/生命周期没有配置验证。自动清理路由和数据库队列已写，但**没有创建或绑定真实周期清理任务**。私有数据自动过期清理尚未上线。
11. 新公开感想默认 pending；尚无管理员审核UI或自动语义审核。需使用安全后台/控制台审核指定记录后发布，不能自动公开未审核全文，也不能为了演示批量放行。
12. 当前新 API 使用展览口令换会话，不等于已配置 CloudBase 用户登录产品。若用户需要 CloudBase 身份认证产品而非展览凭证，需明确并复用官方鉴权能力；不得新增前端登录UI改变本轮边界。
13. 新路由与旧 PR #2 的 `/api/text`、`/api/image`、`/api/verify`、X-Flow-Token、words/approval上传契约不完全兼容。旧代码保留，但新 entry 未承接所有旧路由。正式替换前必须检查现有消费者，决定安全兼容Adapter或明确版本迁移；不能让部署破坏仍在使用的调用方。
14. 同步图像超时/未知结果保守保留配额，跨会话占位阻止继续收费；需要管理员核查结果/费用后受控处理，当前没有公开“重试并退款”接口，不能自动清零。
15. 新候选代码仍需在真实环境前做完整安全/运行审查；当前是已通过有限本地测试的实现，不是完整生产安全认证。
16. 未改 PR #2、未推送后端源码，未云端部署；新的 API URL只是拟沿用既有网关，不能宣称已可调用。
17. 中国大陆可达性、默认域名生产使用限制、是否需自定义域名/ICP等仍需从用户实际网络和平台检查。本环境health可达不代表大陆普遍稳定可达。

## 9. CloudBase MCP 阻塞记录

当前工具列表中没有 CloudBase/Tencent 云函数管理/查询/授权能力。插件搜索和云技能目录均未找到对应项；用户已确认其将重新启用并授权，可能新建对话。

已向用户提出的唯一当前必要操作是：**在接续对话启用并授权 Tencent CloudBase，使 auth/queryEnv 等工具真实可调用。** 不是要求用户重新发 API Key，也不是要求新建函数/环境。

截至用户要求交接时，没有收到“工具已连接”的确认，也没有新的 CloudBase 工具出现。后续不要反复调用不存在的工具，不要通过查历史Key、其他账户或公开无认证生成绕过授权。

## 10. 授权恢复后的操作顺序

### 10.1 新对话第一步（明确起点）

**先读取本交接文件，再确认 CloudBase 工具真实存在，执行官方 auth/环境查询。**

- 不从创建函数、要Key、改UI或重新开发开始。
- 指向已有环境 `flow-space-d9gzw4xiiba0881b3` 和已有 HTTP 函数 `flow-space-api`。
- 如果新工作区没有本轮未跟踪文件，应先从保留工作区/用户保存的项目恢复这些文件；不要误认为已提交到main或PR。

### 10.2 云端检查和安全备份

1. 查询环境、函数实际类型/运行时/内存/超时/状态、HTTP路由、路径透传、执行角色。
2. 仅检查环境变量**名称/是否配置**；保持六项既有变量，不输出值。
3. 导出函数代码和非敏感配置，记录可恢复版本，保留云端历史数据。
4. 核查 PostgreSQL、既有表、服务端ApiKey授权；不要要求 DATABASE_URL/公网IPv4。
5. 核查存储桶、私有ACL、角色读写、生命周期规则、网关二进制体积和期限。
6. 检查旧调用方和CORS允许头/路由，处理第8节兼容性缺口。

### 10.3 本地审查与迁移

1. 阅读 `YUNZHU-API.md` 和新活动代码，重新运行后端测试；不要执行旧 verify-providers 脚本触发意外付费。
2. 对真实现有schema做必要备份后，在**已有**PostgreSQL SQL编辑器执行 0001_core.sql、0002_exhibition.sql。均增量可重入，不清库。
3. 验证低权限角色无法直接访问私有表/RPC，service_role能执行；实测原子事务和预算。
4. 补齐新安全变量/执行角色/私有清理，仅通过CloudBase安全配置界面；不要把密钥发对话。
5. 若平台同步期限不足，先做可靠任务架构再启用；不无条件把超时调到180秒或加长前端等待。

### 10.4 更新既有函数与基础测试

1. 重建候选ZIP，核实打包内容；沿用已有 `flow-space-api`，不重建同名资源。
2. 只更新代码及经核查必要的配置；不能传空环境变量覆盖原有Key。
3. 验证实际部署状态、启动9000端口、新版本health；对比变量名/配置状态保留情况。
4. 验证真实路径、OPTIONS、Authorization头、CORS、JSON及拒绝未授权行为。
5. 验证私有存储和清理，并配置真实可信周期任务后再标记验证开关。
6. 未达到鉴权/配额/存储前置条件，不开放无认证收费接口。

### 10.5 最多一轮真实收费体验与数据测试

1. 使用第2.9节指定虚构输入，独立测试会话，取得短时授权。
2. 真正执行一次规划/生图→保存原图→一次现实分析/真实参考图编辑→一次寄语。
3. 保存原图和编辑图供对比，记录安全状态码/耗时/模型权限，不记录Key或原始私人访客输入。
4. 失败先检查日志/状态/费用，不自动无限重试，不自行换模型。
5. 使用隔离测试记录实测分享同意/拒绝、读取、幂等、多人相同词频、重启持久性。
6. 测试记录与正式词云隔离；结束只清理本轮记录和图片，不清除真实历史数据。
7. 验证CORS/故障/超时/取消不会影响七页静态前端。
8. 本阶段仍不把未验证接口接正式前端；真实验证后按用户授权再规划前端接入。

### 10.6 按原任务A–D交付

- 所有“成功”必须注明是本地mock/嵌入式SQL/云端真实，不笼统表述。
- 云端实际配置从控制平面读取，不从 cloudbaserc 猜测。
- 提供真实图像对比、真实API Base及鉴权/请求/返回/错误契约。
- 不自动购买服务、删资源、合并PR或发布未经授权的前端。

## 11. Git 状态、保存方式和未提交修改

本轮交接前实测：

- 当前分支：`work`。
- HEAD：`bb2398bea8da8e314c7c5bb607ff4320855a5c4b`（已发布的七页UI适配版本）。
- 最近提交：bb2398b UI适配；840381a 保存替换背景；1e2a46c 手机单屏布局。
- 新 checkpoint：`checkpoint/before-yunzhu-backend-20261203`，指向开发前HEAD。
- 旧 checkpoint：`checkpoint/before-background-replacement-20261203`、`checkpoint/before-clean-backgrounds-20261203` 保留。
- PR #2 仍为 draft/open，未合并；本轮仅 fetch/读取及恢复后端文件。
- 本轮**没有提交或推送后端源码**，没有更新线上GitHub Pages，没有任何云端写入。
- `git diff` / `git diff --cached` 当前没有已有跟踪文件的内容改动；这不等于干净工作树。
- 当前28个后端/共享文件均为 `??` 未跟踪，另有本次新建的 `BACKEND_HANDOVER.md`。

未跟踪文件完整清单（不包含被忽略的依赖和构建产物）：

```
BACKEND_HANDOVER.md
experience/cloudbase/YUNZHU-API.md
experience/cloudbase/api.mjs
experience/cloudbase/audit-frontend-build.mjs
experience/cloudbase/build.mjs
experience/cloudbase/captcha.mjs
experience/cloudbase/check-api.mjs
experience/cloudbase/cloudbaserc.json
experience/cloudbase/entry.mjs
experience/cloudbase/env.example
experience/cloudbase/errors.mjs
experience/cloudbase/exhibition-store.mjs
experience/cloudbase/migrations/0001_core.sql
experience/cloudbase/migrations/0002_exhibition.sql
experience/cloudbase/package-lock.json
experience/cloudbase/package.json
experience/cloudbase/private-storage.mjs
experience/cloudbase/providers.mjs
experience/cloudbase/public-build-config.mjs
experience/cloudbase/rdb-http.mjs
experience/cloudbase/reflection-safety.mjs
experience/cloudbase/scf_bootstrap
experience/cloudbase/tests/yunzhu.test.mjs
experience/cloudbase/verify-providers.mjs
experience/cloudbase/yunzhu-api.mjs
experience/cloudbase/yunzhu.mjs
experience/shared/ai-prompts.ts
experience/shared/contracts.ts
experience/shared/provider-config.ts
```

`experience/cloudbase/node_modules/`、`experience/artifacts/`、前端dist等是被忽略的本地目录；不要把依赖、ZIP或密钥一起无差别提交。

本文件建立后没有为“保存”执行新的git提交，也不更改用户要求的暂停状态；文件和代码保留在当前工作区。**新对话若更换全新机器，仅Git拉取不会获得这些未提交文件**，应先保留此工作区或把本文件与源码安全保存/转交，按用户授权再做范围明确的源码提交。不能假称本轮修改已在PR或远程仓库中。

## 12. 暂停状态

交接后停止当前开发和云端尝试。等待用户完成 CloudBase 插件授权，再按第10.1节继续。

没有真实Key进入本文件；没有生成真实AI图片；没有完成腾讯云部署。请保持这些事实，不因交接而将候选代码或本地测试写成生产成功。

## 13. CLI云端完成记录（2026-12-03，北京时间；覆盖此前候选/暂停结论）

### 实际完成

- 官方CLI 3.9.5安装在工作区工具目录，首次设备码已由用户授权。后期设备授权缓存失效，通过官方支持的既有环境服务端ApiKey登录恢复操作；没有要求用户再次发Key或使用长期腾讯云密钥。认证文件在仓库外私有目录，不提交。
- 核实环境位于上海，既有HTTP函数、Nodejs20.19、9000端口、256MB。仅把执行超时从3秒调整到180秒，保留内存/角色/原六项云筑Hub变量。代码和配置已备份，未创建第二个函数/环境/数据库，未购买或升级资源。
- 原PostgreSQL public schema起初没有业务表；增量执行0001与0002迁移，创建/复用10张flow表和service_role RPC，拒绝客户端角色。通过官方HTTPS数据库访问，无DATABASE_URL或数据库公网IPv4。
- 创建环境服务端ApiKey供HTTP函数数据库与SDK使用。HTTP函数不能假设拥有Event函数的自动SDK凭据，已据官方规范修正。
- 在原环境存储中建立PG模式私有逻辑桶flow-private，未修改原传统物理桶的READONLY权限。上传/下载/删除实测，匿名下载被拒绝。
- 官方CLI code-only更新既有函数，原变量逐项比较保持一致；现有API地址与路由不变，函数回到Active。新增cli-code-update.mjs提供相同安全代码更新流程并等待Active。
- health/CORS/OPTIONS/未授权拒绝、65秒无付费探针、数据库读写、私有图片代理均真实验证。health不调用付费模型、不等待数据库。
- 新建会话签名有效24小时，图片链接5分钟且不超过会话期限。用户取消Actions Secret配置：没有每日schedule、没有定时云函数；仅保留手动维护工作流。下次合法会话兑换时等待清理过期私有数据，或管理员主动cleanup。**过期立刻阻止读取，物理删除不是精确24小时触发**。
- 付费控制由PostgreSQL事务/全局锁持久化：每会话world/edit/reflection各一次、相同ID缓存、冲突拒绝、跨实例并发1、UTC每日任务上限6、紧急停用开关。未知结果不自动重试，不退回占额。展览口令由管理员安全发放，未做公开注册UI。

### 获准的一轮真实模型结果

第一次场景解析：HTTP502 invalid_model_schema，13.947秒，JSON返回但字段类型不匹配，图片调用0。停止后，用户明确允许额外一次文字验证。已添加精确模板、等价类型规范化和回归测试；不再额外重试。

- 场景规划+文生图：HTTP200，28.727秒。
- 现实细节分析+真实原图inlineData编辑：HTTP200，34.573秒。
- 个性化寄语：HTTP200，11.004秒，103字。
- 合计文本4次（含首次失败字段校验）、图片2次（生图1/参考图编辑1），不是Mock，不推测具体扣费金额。
- 两张真实JPEG均1376×768；可视比较保留湖景、窗户、画架、房间构图，编辑图增加书籍与唱片机、保留原咖啡杯。原始返回图片在仓库外 `/workspace/artifacts/flow-ai-live/world.jpg` 与 `edited.jpg`，不上传公开仓库。
- 新增JPEG/WebP真实尺寸解析；最新云端部署私有代理读回字节与本地生成结果完全一致，无需再次生图。

### 真实数据库/安全测试与清理

- 两个独立真实会话分享测试感想；consent=false拒绝，true写pending，重复提交返回replayed且不增计。
- 只把本次测试记录标记is_test=true并人工审核到测试读取；两个会话共同关键词频率=2，普通公开读取不包含测试记录。
- 相同成功生成requestId复用返回cached且同imageId，不增加模型调用；相同ID不同正文409。
- 数据经多次函数代码更新/重启仍可读取。原图和编辑图片只通过短期签名代理访问。
- 测试结束已只删除本次两条测试感想、三个测试会话、对应测试任务和两张云端图片；旧签名链接再读401。数据库复核目标测试会话/任务/感想/待清理对象均0，付费任务审计计数仍4，没有重置额度或清空全库。
- 正式分享保留pending人工审核机制；本地规则不是全面语义审核，不可宣称未经审核的感想会自动公开。

### 文件/验证/遗留

实际修改范围：cloudbase的yunzhu客户端、API路由、私有存储、0002迁移、测试、CLI更新脚本、package脚本、env示例、YUNZHU-API说明；保留shared复用实现、原Adapter与历史代码。BACKEND_HANDOVER更新本记录。没有修改experience/src、背景、页面CSS、麦克风、Vite配置或正式前端环境。

- 后端6项测试通过：mock上游+真实临时嵌入式PostgreSQL，与云端真实验证分开记录。
- 现有前端5项测试通过，tsc+Vite生产构建通过；不等于实际麦克风硬件或移动浏览器功能重新验收。
- ZIP已重新打包并部署：experience/artifacts/cloudbase/flow-space-api-yunzhu.zip，约11MB；源码与ZIP私有凭证值扫描通过。ZIP含运行依赖，不含.env/CLI认证/真实密钥。
- 原云端日志服务未启用（LOG_SERVICE_NOT_ENABLED），没有擅自开启；因此不能声称已查到云端日志。
- 原HTTP函数不支持定时触发器，尝试明确被平台拒绝，无新触发器/云函数。GitHub授权无Actions Secrets写权限，用户选择暂不配置：没有定时清理承诺。
- 用户设备在中国大陆的可达性、默认域名的正式展览资格/自定义域名备案仍未由用户网络实测；不能以云环境HTTP200代替。
- 前端正式接入仍未执行（本轮明确边界）；GitHub Pages未接入新展览会话/world/edit/reflection接口，VITE_API_BASE_URL后续应使用真实前缀。没有自动合并PR #2或发布Pages。

### Git与安全接续

工作分支codex/yunzhu-cloudbase-cli，起点bb2398b（最新七页UI），基线检查点48244ac保存29个原未跟踪后端文件，未reset/clean。原PR #2保留、不覆盖其旧前端。

用户选择维护工作流后，main仅有工作流提交f986606与a83b8d2；后者已移除schedule，只留下workflow_dispatch。没有设置FLOW_CLEANUP_TOKEN，没有每日自动调用。源码收尾提交和PR以最终回复链接及当前git log/status为准。

私有CLI配置/云端变量/测试台账在仓库外 /workspace/.private，禁止复制其内容到Git或聊天。管理员展览口令只在服务端控制台EXHIBITION_ACCESS_CODE安全保管，前端只应在访客主动输入后兑换短期token；不要将口令或签名密钥放进VITE变量。

下一次从“前端获批后接入新API与展览会话兑换”开始，先读YUNZHU-API.md及实际health；**不要再执行付费测试脚本**，本轮获准调用已经完成。若需更多付费验证，应另行得到用户授权。不要新增清理计划、付费资源或迁移托管。

## 14. 七页前端接入与发布准备（2026-12-03，接续PR #3）

本阶段在同一codex/yunzhu-cloudbase-cli分支继续，不重做后端，不再处理MCP；没有合并PR #2/#3，没有推送gh-pages。已有CloudBase运行配置、数据库、费用上限、24小时有效期及按需清理均保留。

### 前端功能

- 新增src/api.ts统一客户端：严格使用已验证的/api/session、world/generate、world/edit、reflection/generate、tasks/status、wordcloud/preview、reflections契约。HTTPS公开Base来自VITE_API_BASE_URL；不发provider key，不使用cookies或任意上游URL。
- Page01保留原画面，开始时用轻量玻璃弹窗兑换展览口令；工作人员授权，每次完成/退出或流程轴回首页会清除本次状态。可明确选择仅静态浏览，不要求注册/邮箱。
- Page02提交完整已确认输入，固定UUID先保存再请求并进入Page03等待；真实图片独立展示，不替换背景、不伪造百分比。
- Page04整合所有选中主题、已回答选项和补充文本，使用Page03返回imageId进行真实参考编辑；Page05分别保留原图/编辑图，并将旧模拟视频控件变为实际图片对比，无视频生成承诺。
- Page05点击继续时仅一次请求寄语，Page06真实text进入现有MirrorInscription；80/150/500字内容经区域换行/滚动可完整读取。原私人感想仍支持原2000字输入；公开分享最多500字，由用户编辑选择，不擅自截断。
- Page06打开确认时可调用无写入预览；修改分享文字后可主动更新关键词。只有明确“愿意分享”才POST，稳定submissionId支持未知结果核对。pending不会描述为已公开；拒绝不上传。已确认发送后继续离开不承诺撤回服务端已受理记录。
- Page07移除正式运行中的固定演示词库，读取真实word/frequency，保持原星云锚点与风格；仅数据/尺寸变化时做轻量防重叠布局。空数据库显示自然空状态；进入/25秒可见轮询/手动刷新/分页读取不调用付费AI，隐藏/离开取消请求。

### 状态、安全与异常

- 新增ai-session.ts定义授权/任务/分享状态，使用当前标签页sessionStorage做短期刷新恢复，24小时过期失效；不用localStorage，不存口令/Base64/服务端凭证。退出同步清理私人内容并中止请求，用代次隔离上一位参展者迟到结果。
- pending刷新后转换unknown，只查询原requestId。网络中断、504、取消、模型异常不会自动重新付费。React StrictMode卸载中止后会清除查询标记，避免恢复被锁死。
- 图片5分钟链接接近过期、重新可见或失败时仅查询原任务。连续图片失败最多一次自动续链，之后必须用户操作，避免刷新死循环。
- 用户可以等待时返回、沿流程轴回访；提交快照与可编辑草稿分开，不用变化后的草稿冒充已提交描述。
- 保持每会话各一次生成限制；“重新生成/我想调整”入口说明实际限制，不是假功能，也不绕过后端次数。新的世界需要结束后独立授权。
- 生产构建在.env.production和原deploy-pages.sh中显式注入公开Base，并运行verify-ai-build.mjs；没有新建发布工作流、前端依赖、WebGL/Shader或动效。
- 修改范围：App、Page03/05/06/07必要数据与反馈，新增API/AI状态/反馈与结果展示/局部CSS/词云避碰；README、docs/AI-FRONTEND、生产变量与发布检查，及测试。原七图、标题正文、全局字体样式、导航设计、麦克风实现、背景解码/预载/同步转场没有修改。

### 验证与额度

- 前端12项单元测试通过（原5+新增7）：固定请求/无初始化调用、未知结果不重发、取消/超时、tab恢复清理、完整现实输入和18词避碰。
- 云端Chromium四桌面视口1920×1080、1440×900、1536×864、1280×800逐页验证；375×667、390×844、768×1024额外边界验证。开发服务器及生产构建preview均执行拦截流程。七页截图在experience/artifacts/ai-frontend，明确mock前端请求；图像来自上轮真实返回图片的固定fixture，不是本轮实时生成。无历史图片时测试脚本有明确非AI的可复现PNG fallback，不进入生产包。
- 拦截异常覆盖：错误口令、504查询原任务、等待中返回/重复点击/刷新、退出后迟到响应、请求超时、配额、持续图片错误仅一次自动续链、分享失败同ID恢复、拒绝/空词云、80/150/500字寄语和静态七页不要求授权/不调用AI。
- tsc+Vite生产构建及配置审计通过，实际bundle包含正式CloudBase地址；本轮额外真实付费模型调用0。
- 真实只读health200、GitHub Origin OPTIONS204；2026-12-03 UTC查询已用4/6，剩余2，不足完整3任务体验。上游一次完整体验通常3次文本+2次图像；不能混淆任务数/请求数/金额。未提高AI_DAILY_MAX或AI_MAX_CONCURRENT。
- 沿用CloudBase SQL管理员逐条审核现有表，不新增公开后台；说明位于docs/AI-FRONTEND.md。前端mock验证pending/public分离；此前后端已真实验证跨会话词频及隔离，测试记录已清理。本轮不污染展览表。

### 发布边界、接续与未验收

所有有效修改将提交到现有PR #3并更新说明；发布需先由用户审核视觉与结果，之后才执行既有deploy-pages.sh。不能将本轮拦截流程称为GitHub Pages真实线上付费完整体验；生产前端尚未发布。

用户已回复“预览已配置”。环境工具显示新配置版本已保存，但当前运行实例仍在旧source_config_version，portals为空；本机5175及截图总览路径HTTP200。只有工具返回确切HTTP预览URL后才能交付链接，不能虚构localhost为用户访问地址。离线HTML截图总览可先用于审核；后续需当前对话应用新环境配置后再核实端口与URL。

未进行：新增真实付费端到端（需用户额外批准且额度足够）、实际Safari/麦克风硬件、中国大陆现场设备网络、CloudBase默认域名正式生产资格。下一步先完成预览/截图审核，再按用户授权决定是否增加额度进行额外真实全流程、以及是否合并/发布；不要擅自付费或改动现有上限。


第14节预览补充：用户配置已应用到运行实例spec revision 7，端口5175现可用，真实入口为 https://fc0f6f8c840c81918b8954c52ea1deb8--5175--preview.chatgpt.site/ 。此前portals为空的记录是应用配置之前的状态。Vite进程只增加这个精确Host的临时允许项，截图总览路径artifacts/ai-frontend/index.html；正式CloudBase CORS没有为预览扩展。

额外生产Origin只读演练：本地生产构建在Chromium路由内以GitHub Pages Origin加载，CloudBase只允许GET，未部署任何站点。浏览器直连真实词云请求因ERR_CERT_AUTHORITY_INVALID失败，未绕过证书校验，失败记录保留。相同Origin的Node HTTP真实GET词云返回200且Access-Control-Allow-Origin正确；CLI/Node健康与预检验证仍有效。这不能表述为浏览器真实线上全流程成功。


前端最终隐私补充：24小时授权不仅刷新时校验，活动标签页也有一次性到期清理计时，清除私人内容/凭证并回首页；退出同样重置authorizing/previewing标记，避免旧异步操作影响下一位参展者。持续图片失败只自动刷新一次，其后等待用户操作。对应生产构建异常用例已加入，结果以artifacts/ai-frontend/edge-results.json为准。

## 15. 最终麦克风修复、单人体验与正式发布授权

用户明确授权本轮完成必要修改与测试后：将PR #3转为正式并合并main，运行现有deploy-pages.sh发布gh-pages，无需再次请求发布确认。此前第14节的等待发布确认限制已被本轮指令覆盖；旧PR #2不合并，不创建新环境/函数/付费资源/账号后台或清理调度。

### 实际修复

- useMicrophoneInput移除Permissions.query缓存denied的硬拦截，也移除原生识别前的异步getUserMedia探测/释放链及window.confirm。先在页面显示明确隐私选择，再在用户直接点击中同步native.start，feature-detect标准与webkit构造器，zh-CN。原生识别自行占用设备，避免双重捕获。知情同意仅在本轮体验中复用，结束/24小时失效后重置；不存口令或音频。
- 区分设备NotAllowedError/NotFoundError/NotReadableError与语音not-allowed/service-not-allowed/audio-capture/network/no-speech/aborted等，显示来源及代码。设备真拒绝才提示设备设置；服务受限不再一概称麦克风拒绝。无原生ASR时仅检测真实设备并立即释放，明确没有转写，不显示虚假的持续录音。
- 语音结果按累计列表替换，不重复追加；停止/onend不再回写重组文本，保留用户编辑。切页/退出/停止中止识别，取消后迟到getUserMedia音轨也停止。
- 展览口令提示简化为个人体验，不重复要求同一有效会话授权。第七页本人感想显式标为“个人预览”，不依赖公开审核；本人预览不进入公共词频，公共发布仍pending→人工审核。单人场景取消25秒轮询，仅进入/恢复可见/手动刷新及分页读取。
- 七图、统一字体、主标题正文、主要构图、API客户端与防重复/费用控制均保留。未新增付费语音模型，没有上传原始音频。

### 验证与发布保护

npm ci按原lock安装，GitHub已确认push权限。npm test含新增诊断回归共13项；tsc+Vite构建、安全检查。microphone-release.py验证标准/webkit模拟中文转写、直接用户激活、停止、编辑、错误区分、切页/退出释放；真实Chromium虚拟设备验证拒绝后重新允许、Permissions缓存不拦截、音轨结束与迟到采集取消，并实测云端无物理麦克风。**这不是Mac物理设备或真实中文识别服务验收**。

既有四桌面七页拦截回归及窄屏/错误恢复回归继续执行。真实health200、OPTIONS204、公开词云200、展览口令会话兑换200及24小时有效期已实测；该验证会话只删除自身记录，没有生图/文本/分享写入，无新增付费调用。

当日2026-12-03 UTC实查仍用4/6，剩余2，完整体验需3任务。最小可用每日上限是7（较6增加1），AI_MAX_CONCURRENT仍1。本轮不擅自提高；额度调整本身不发请求/扣费，真实完成一轮通常3次文字+2次图像，具体金额以云筑Hub账号计费为准，未编造单价。

发布前已在远端保留回滚标签：backup/before-final-ai-release-20261203-215855-main 与同前缀-pages，分别指向a83b8d20e1285f269a7ab53145428857234bb566、deb285ea5ffd4d9d9fa8322ea060f73215f13e0d。保持Git历史，不强推、不删真实数据。最终主分支/Pages发布提交、PR状态与线上source-commit.txt以本轮实际执行及最终回复为准。

### TLS证据与发布后验收方式

环境代理的HTTPS链在系统CA下校验成功，issuer为OpenAI；这不是直接观察到的CloudBase公网原始证书。NSS中其实已有同指纹代理CA，导入同证书没有新增有效信任项，也没修复Chromium的ERR_CERT_AUTHORITY_INVALID。专用数据库及原库备份留在仓库外私有目录。没有ignoreHTTPSErrors、没有禁用TLS、没有改Mac/正式站点证书。直连OpenSSL被本环境网络拒绝，因此不能声称已直接校验CloudBase原始公网链。

tests/release-site.py用于发布后真实站点：用保持证书/主机名校验的HTTP客户端取得实际HTML/JS/背景/CloudBase响应，再在Chromium路由中传递原响应渲染七页。它不模拟模型、不部署代理服务、不允许付费API，保留真实CORS响应。报告必须区分这种TLS验证传输方式与Chromium自身直连TLS/真实Mac麦克风测试。正式网站HTTP、source-commit、构建哈希、七图、个人预览、公开词云与health都要实际核对。

Mac最少操作见experience/docs/AI-FRONTEND.md：正式站刷新→首次语音同意→浏览器/系统允许→说一句普通话并检查输入、停止后编辑；Page04再试并在退出后确认麦克风指示消失。若service-not-allowed/network，另查系统Siri/听写/网络；未启用未知计费的云端ASR来掩盖限制。

## 16. 用户授权将每日 AI 任务额度提高到 120

2026-12-03 已通过原有授权 CloudBase CLI 更新既有 flow-space-api：AI_DAILY_MAX=120，AI_MAX_CONCURRENT=1，状态 Active。逐项指纹比对确认其他环境变量及密钥不变，运行时、内存与超时均未改变。当天 exhibition-paid:2026-12-03 的 n=4 及原 expires_at 完整保留，剩余116任务；未调用任何付费模型，未新增资源或调度。

发现原运行代码与 PostgreSQL 预约 RPC 都额外封顶100，故仅将两处防御性上限改为120：yunzhu-api.mjs 及幂等迁移0003_daily_task_cap.sql。迁移只替换既有函数的一处表达式，不改表、权限、事务锁、每会话限制、并发控制、幂等逻辑或计数记录。云端代码下载备份及原 RPC 定义保存在仓库外私有目录，未写入密钥。

后端7项测试通过；新增120边界测试使用本地嵌入式PostgreSQL，验证已有用量不重置、并发1、第120个可预约、第121个拒绝、相同请求不重复扣量与每会话限制。HTTP模型测试使用显式mock，不是新的真实付费验证。前端源码和Pages构建均未修改；正式网页仍使用发布源 b457615，Pages产物 b0fab98，发布前远端备份标签继续保留。线上七页只读复验结果位于忽略提交的experience/artifacts/final-release/results.json，须保留其中TLS传输限定，不声称Mac硬件或新付费全流程验收。

## 17. 第三/五页全屏图片与失败继续流程

本轮用户授权修复、部署已有函数与正式Pages发布，并最多一次真实完整三任务验证。原小窗原因是ai-generated-view的42vw/30vh尺寸；第三/五页现共用全屏cover组件，UI独立置顶，局部柔和径向渐变辅助可读性。第五页原有效请求已是world/edit，无视频模型；移除残留播放器式比较控件，不再有播放/进度依赖。

卡死实际原因：Page05继续按钮只允许edit complete，第六页前后端又强制editedImageId。现提供原图临时背景并明确未融合，查询原任务/返回/跳过；skipped保留requestId且持久化，迟到结果不覆盖，失败不锁导航。后端允许省略editedImageId，但worldImageId仍通过会话归属与已完成状态校验；有编辑ID仍校验配对。原函数已code-only部署，环境变量完整保留。寄语失败/额度不足使用明确静态降级文字，分享及进入第七页仍有效。

前端13单测、后端8测试（含原图归属及无编辑ID降级）、构建与安全扫描通过。四桌面1920/1440/1536/1280的七页mock流程验证全屏DOM边界；429/502/503/504/断网、原ID查询、返回、跳过及迟到响应测试通过。历史13项异常与375/390/768窄屏回归通过。所有mock均不调用付费模型。

真实测试使用独立私人账本，不覆盖历史验证数据：world 200/43918ms，edit 200/43016ms，reflection 200/8030ms/141字；标准三任务、三次文字与两次图片，没有付费重试。两张本轮真实JPEG与真实寄语已在Chromium渲染验证，全屏截图在experience/artifacts/fullscreen-real；其他mock截图使用历史真实素材，二者不可混淆。真实API使用开启代理且校验证书的Node请求；渲染使用TLS验证HTTP客户端传递真实图片，保留原Chromium代理证书限制，不能声称原生直连证书问题已解决。未上传测试感想、未改公开词云审核规则。AI_DAILY_MAX=120、AI_MAX_CONCURRENT=1未变；使用记录不清空。发布前回滚标签backup/before-fullscreen-main-20261203与-pages已推送，主分支与Pages最终SHA以实际发布记录为准。

实际历史失败的脱敏数据库证据：22:42的edit为failed，error=invalid_model_schema，phase=text。编辑规划此前未使用理想规划已有的精确结构模板/等价类型规范化，现复用两者；仍拒绝无效结构，不伪造场景、不付费重试。该补充本地mock回归通过，后端测试共9项。真实三任务账本各请求只发送一次；查询时当日paid计数为9，剩111（本轮三任务以独立账本为准，不能把日总数增量全部归于本轮测试）。已验证主动跳过后可手动查询原任务，但跳过前的迟到响应不能覆盖skipped状态。

## 18. 第三/五页写实风格与连续性强化

本轮授权修改部署并最多一组真实完整体验，禁止追加付费重试。增加scene-direction.mjs固定英文风格规范与最终图片Prompt构建器；文本规划与图片请求都实际使用，不改前端、模型、每日120/并发1。用户决定场景，固定风格不默认强加湖/画室/咖啡/书/唱片。城市建筑师夜景+晨跑/拼模型的第二组mock覆盖图片传输与真实参考字节（非第二组真实生图）。原始两张图仅以内嵌形式可见，工作区无原PNG可保存：当前长期保存的是提炼的文字规范，不宣称原图资产已落盘或多图输入已验证。

真实账本/workspace/.private/style-live-ledger.json：world200/31279ms，生成了本轮新写实图片，imagePromptVersion=cinematic-lived-world-v1；edit504/31293ms，原任务查询phase=text/provider_outcome_unknown，没有发出编辑图片请求。已停止付费序列，未执行寄语，未付费重试。本轮尝试2任务（world文字+图片、edit文字超时；可能计费不退款），每日计数保留11。没有本轮新的第五页编辑结果，不能把历史编辑图或原图冒充成功。

发现规划超时会把从未启动的图片任务永久占为unknown：现只对已经终止的text阶段记failed，保留计数、幂等和billingUnknown；后续图片阶段未知保护不变。文本30秒调整45秒，图片100/函数180秒不变。仅将本轮已确认的合成测试edit记录条件更新failed（会话+请求ID+phase=text+unknown+error精确匹配），未删除、重置任何用量或用户数据；没有重发它。后端11测试通过，含预算不退/同ID不能重发/不占未启动图片名额。四桌面七页与编辑失败、断网、跳过迟到回归通过；客户端未改。

本轮真实第三页/第五页明确标记原图降级的浏览器截图：experience/artifacts/style-real；page03-before-after为上轮真实A与本轮真实A并排，不是本轮A/B。page03-actual-prompt.txt重建确定性实际发送的A提示词；page05-template-only.txt只是模板，本轮未发送图片编辑Prompt。不能声称已完成第五页新风格/连续性真实验收。CloudBase code-only更新保持所有变量；正式Pages仍需按本轮执行结果确认，回滚标签before-style-main/pages-20261204已保留。

## 19. 任务执行租约与独立体验恢复（2026-12-04，待恢复CLI授权）

本轮用户授权必要前后端/SQL修复、实际迁移、部署和Pages发布，模拟测试通过后最多一次标准真实完整体验（通常3文本+2图），不得额外付费重试。当前分支codex/task-lifecycle-recovery，基线9ac1716。当前没有执行云端数据库修改、后端部署、真实付费测试或Pages覆盖，付费调用0。

云端阻碍已证实：已配置XDG_CONFIG_HOME的官方CloudBase CLI返回“No valid identity information, will automatically open authorization page for you.”并等待设备授权。公开Health真实HTTP200；GitHub Pages当前仍built/0ab7bdb（源9ac1716）。CLI读任务/配置未成功，不能将上一轮11用量或历史失败信息当成本轮现状。已发起官方login --flow device，并向用户请求设备授权；凭证输出只保存在仓库外/workspace/.private/lifecycle-device-login.out和.err，不输出/提交密钥。设备码会过期；接续先核实CLI登录，必要时新建官方设备授权，不使用历史明文API密钥绕过。

已实现：
- 增量0004_task_lifecycle.sql：原180秒函数+60秒缓冲=240秒执行租约，stage/updated_at/lease_expires_at；只计仍有效pending/unknown，历史uncertain仅审计不占执行位。会话/预约/状态查询时按需结束失效租约，保留unknown计费信息/结果/原已用计数。不退款、不删除感想、不自动重发旧ID。当前实际Runtime须经CLI检查180秒才可应用/部署。
- stage写入text/image/storage；存储上传结果未知时可通过原ID验证真实对象后recover_storage，不重新生成。云函数既有环境变量保护代码保留。cli-code-update.mjs新增迁移前置检查：未部署lease/recover_storage的RPC时拒绝上传新代码，不能绕过该检查。
- planning-recovery.mjs：严格整段JSON/代码块JSON解析、确定性非核心字段缺省、等价类型规范化；有效用户输入可在文本规划失败后直接构建风格提示词。图片仍最多请求一次，编辑仍需原图；鉴权/余额/模型权限错误不降级继续付费。编辑文本只需instruction，不重复整个场景JSON，减少超时。保持45/100/180秒预算，不盲目延长。
- 页面刷新明确选择继续/新体验，新的体验清理旧输入/图片/任务/凭证并重新授权；继续只查询原ID。始终可主动开启新体验。确认未预约的execution_busy允许用户手动重试同一requestId；其他未知结果不自动重发。错误诊断仅含受限code/phase/requestId。

验证：后端14项、前端13项、tsc/Vite构建与verify-ai-build通过；四桌面1920x1080/1440x900/1536x864/1280x800七页mock、既有13项异常/窄屏、失败429/502/503/504/断网/跳过迟到、lifecycle-browser.py新会话与刷新区别、lifecycle-busy.py尚未受理手动同ID重试均通过。存储恢复、租约不提前释放、历史审计不阻新预约、120预算与费用不清空均用嵌入PostgreSQL隔离验证。不是云端已迁移或真实模型已成功。

接续顺序：
1. 官方CLI授权成功后运行/workspace/.private/lifecycle-cloud.cjs inspect，备份现有RPC/计数指纹并取得真实最近任务/配置证据（函数必须Timeout180）。当前脚本未成功，尚无有效baseline文件，不能直接migrate。
2. 复核SQL真实历史记录及环境120/1，按created_at与租约处理，运行同脚本migrate；它执行0004并比较所有paid计数不变、验证实际RPC含lease及120。不得直接清空任务或旧uncertain审计。
3. 重新npm --prefix experience/cloudbase run package，使用现有deploy:code，保持所有云变量不变；检查HTTP/CORS与配置。新脚本会先核验迁移。
4. 复用私有单次测试账本脚本格式，但使用新的独立lifecycle测试账本，禁止重发style/fullscreen旧付费任务。全部mock已通过；授权本轮最多新完整一轮，失败不盲目重试，真实图片+截图须区分mock。
5. 云端必要验证通过后，按用户授权合并/更新main，运行既有experience/scripts/deploy-pages.sh，验实际source-commit、Health、七页及产物，原生产保持不变直到这一步。

本轮部署ZIP：experience/artifacts/cloudbase/flow-space-api-yunzhu.zip（忽略提交，含新代码/迁移、无Secret）；仅本地打包，不代表云端更新。所有有效代码和新增测试需保留，勿reset/clean。

## 20. 租约修复的真实云端验证（2026-12-04，授权已恢复）

用户重新授权官方CLI后，实际检查flow-space-api为HTTP/Nodejs20.19/180秒，AI_DAILY_MAX=120、AI_MAX_CONCURRENT=1。最近任务证据：world …0423fc89于11:35因invalid_model_json/text失败，world …9934dd78于11:32因invalid_model_schema/text失败；edit …62e0d75d存在provider_outcome_unknown/text。另有成功world。检查时pending/unknown与uncertain审计均0，**不能把本次失败归因为已经证实的历史占锁**；永久计数是已确认的设计隐患。本轮未购买日志服务。

0004_task_lifecycle.sql已通过官方CLI真正执行；实际RPC验证含lease_expires_at>t、cap120、active=0、retained_audits=0。所有迁移前后paid计数逐项相等（12-03保留11、12-04原6）。没有清空任务/成功图片/感想，也没有手动重发旧ID。本次无待强制释放的旧占位，今后超期占位在会话/预约/状态查询时自动结束。部署脚本先核验RPC迁移，再code-only更新原函数，返回Active、variablesPreserved=true；无新增云资源。

再次完成本地构建、安全审计与14项后端/13项前端测试。独立体验与手动未预约重试用lifecycle-browser.py/lifecycle-busy.py验证；四桌面七页、既有13异常/窄屏、编辑失败429/502/503/504/断网/迟到跳过均通过。测试断言已随具体错误提示更新，未隐藏错误。

本轮唯一真实完整体验直接经Chromium前端驱动新CloudBase API：world200/27111ms，edit200/25988ms，reflection200/6381ms。三逻辑任务，标准3文本+2图，没有付费重试、没有公开测试感想。两图1376x768，edit返回的referenceImageId与本轮world.imageId一致；本轮world规划未启用fallback。浏览器验证两页全屏、真实寄语、Page07个人预览以及退出清空状态。私有账本/workspace/.private/lifecycle-live-ledger.json，含token绝不提交。公开安全摘要与实际截图在experience/artifacts/lifecycle-real/results.json和page03/05/06/07-real.png（忽略提交）；真实HTTPS由保持证书和主机名校验的requests传递到Chromium，仍不声称修复了Chromium本身代理CA问题。

真实测试后数据库active=0、当日用量9/120（剩111）；原6增加恰好本轮3，历史12-03计数不变。复用旧函数、网关、模型、存储和数据；未新增服务/调度。当前代码即将按授权合并并运行原deploy-pages.sh；最终PR号、main/Pages提交和source-commit以实际执行与最终回复为准，不能仅凭本节声明正式Pages已更新。before-lifecycle-main/pages-20261204回滚标签已建立。
