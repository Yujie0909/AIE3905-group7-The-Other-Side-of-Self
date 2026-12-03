# 云筑Hub后端接入状态与接口

本目录从草稿 PR #2 的 CloudBase 后端和 shared 校验复用而来；当前入口为
`entry.mjs → yunzhu-api.mjs`。旧 DeepSeek/ARK Adapter 和旧入口实现保留可回退，
没有导入生产前端。七页 UI、GitHub Pages 以及云端现有函数尚未因此改变。

## 当前阻塞与发布前置条件

当前会话未提供 CloudBase MCP 工具；云函数类型、运行时、超时、内存、执行角色、
桶权限、HTTP 网关期限和现有变量未能通过控制平面核实。部署包是候选版本，
不能将本地测试通过视作上线成功。**不要直接用部署配置覆盖环境变量**。
`cloudbaserc.json` 是 PR #2 遗留的目标配置，不代表云端实测配置；不得不经读取
现有资源就按该文件重新创建函数或改超时/运行时。

真实网关（仅健康检查验证可访问，尚未部署此版本）：
`https://flow-space-d9gzw4xiiba0881b3-1524535587.ap-shanghai.app.tcloudbase.com/flow-space-api`

官方文档确认文本 `/v1/chat/completions`、图像
`/v1beta/models/{model}:generateContent` 使用 Bearer，图像请求含 contents 与
responseModalities。公开文档未完整说明 inlineData 编辑输入，必须用账户实测；
本地 mock 只能证明发送了真实引用字节，不能证明云筑Hub支持编辑或模型有权限。

## 服务端配置（只能在 flow-space-api 的变量/密钥界面配置）

保留既有六项：YUNZHU_API_KEY、YUNZHU_BASE_URL、YUNZHU_TEXT_MODEL、
YUNZHU_IMAGE_MODEL、YUNZHU_IMAGE_EDIT_MODEL、ALLOWED_ORIGINS。
不要让上传 ZIP 或部署工具提交空的环境变量列表。

复用 PostgreSQL HTTPS RPC 所需：CLOUDBASE_ENV_ID、CLOUDBASE_DB_TYPE=postgresql、
CLOUDBASE_SERVER_API_KEY（环境配置→ApiKey 管理创建的服务端 ApiKey）。无需 TCP、
DATABASE_URL、数据库公网 IPv4 或长期腾讯云访问密钥。

新增：
- SESSION_SIGNING_KEY：至少32字符随机服务端密钥，不公开。
- EXHIBITION_ACCESS_CODE_HASH：展览入场口令的 SHA-256 十六进制摘要；原口令由管理员
  在安全渠道交给参与者，不入仓库、日志或本对话。首次交换得到1小时会话凭证。
- MAINTENANCE_TOKEN：至少32字符独立随机密钥，仅供可信维护任务调用 cleanup。
- PUBLIC_API_BASE_URL：真实HTTPS网关完整前缀，用于返回5分钟私有图片链接。
- AI_ENABLED：缺省关闭；这是付费调用紧急停用开关。
- AI_SYNC_VERIFIED：缺省关闭。只有实测云函数和HTTP网关覆盖整个工作流期限，且
  响应体积允许图片代理时才能开启。文本30秒/图像100秒超时，编辑含原图下载。
  如果平台期限不足，需要新增平台支持的可靠任务执行器；本版**未实现异步队列**，
  不能只在函数返回后依靠未等待 Promise 执行。
- PRIVATE_STORAGE_VERIFIED：仅在既有桶私有读写、执行角色可访问且对象生命周期
  规则可清理 flow-private 前缀后开启。SDK使用执行角色凭据，不配置长期SecretId。
- CLEANUP_SCHEDULE_VERIFIED：仅在可信的周期清理调用已配置且实测成功后开启。
  调用 `POST /api/admin/cleanup`，Bearer为 MAINTENANCE_TOKEN；清理只处理本功能
  已过期会话和私有图片，不触碰旧词云。没有周期配置不能宣称自动清理已启用。
- AI_DAILY_MAX：三类生成任务合计每日上限，默认20、最高100；未知结果也占配额。
- AI_MAX_CONCURRENT：跨实例持久化占用数，默认2、最高4。
- API_PATH_PREFIX：保留已验证的 /flow-space-api。

这些配置都不能进入 VITE_ 变量。先备份现有云函数代码及变量名清单，再更新代码；
不能读取、输出或覆盖已有 API Key。费用测试总计限定为一轮，不做自动重试。

## 数据库初始化

在既有环境的 PostgreSQL SQL 编辑器，先执行 migrations/0001_core.sql，再执行
0002_exhibition.sql。均为可重入增量迁移，不清空历史数据。新RPC仅 service_role
可执行，anon/authenticated/PUBLIC不能读写私有表或调用RPC。需先备份云端已有
schema/必要数据，当前未获云端访问权限，所以没有执行远程迁移。

新 flow_public_reflections 默认 pending。基本本地过滤无法可靠判断所有真实姓名或
敏感语义，必须经管理员审核再改为 published，不能宣称已实现自动审核。数据库
管理员可在控制台审核指定记录；不要批量发布未审核的私人内容。

## API（均在上述网关前缀下）

| 路径/方法 | 请求 | 成功响应 |
|---|---|---|
| GET /api/health | 无 | 状态、版本、布尔配置状态，不调用上游或数据库 |
| POST /api/session | accessCode | sessionId, token, expiresAt |
| POST /api/world/generate | sessionId, requestId(UUID), idealInput | sessionId, requestId, imageId, imageUrl, worldSpec, status, width, height |
| POST /api/world/edit | sessionId, requestId, idealInput, realityInput, referenceImageId | imageId, imageUrl, referenceImageId, revisedWorldSpec, status |
| POST /api/reflection/generate | sessionId, requestId, idealInput, realityInput, worldImageId, editedImageId | text, status, requestId |
| POST /api/tasks/status | sessionId, requestId | pending/complete/unknown, result（仅查询已有工作，不会启动异步任务） |
| POST /api/wordcloud/preview | sessionId, text | 规范化text, keywords, pending；不写分享 |
| POST /api/reflections | sessionId, submissionId(UUID), text, consent=true | saved, replayed, status=pending |
| POST /api/wordcloud/share | 同上，requestId可替代submissionId | 同上 |
| GET /api/reflections 或 /api/wordcloud | offset，默认0，每页20 | 已审核公开的reflections, words（词频）, nextOffset |
| GET /api/images/:imageId | 服务端返回的5分钟签名参数 | 私有图片字节；链接过期后用原requestId查询任务刷新 |
| POST /api/admin/cleanup | 管理员Bearer；无请求正文 | removed计数，失败保留清理队列 |

除健康、公开读取和签名图片链接外，业务POST要求白名单Origin以及
`Authorization: Bearer <session token>`。Origin只控制跨域，不充当身份认证。
签名图片链接是短期能力凭证，不应转发给其他人。对外响应不包含对象存储fileId。

寄语的 worldSpec/revisedWorldSpec 从已归属当前会话的图片记录读取，而不信任前端
任意传入的设定。编辑只读取服务端所属图片ID，不接受任意外部图片URL。
Base64只存在于处理内存，不写数据库。生成图片为独立结果，不替换背景。
PNG返回实测尺寸；JPEG/WebP目前未解析尺寸，width/height为null，不伪造尺寸。

错误为 `{error:code}`：400输入/同意无效，401会话/链接过期，403来源或归属拒绝，
409已保留/幂等冲突，413体积，415媒体类型，422不宜公开，429限额，502上游
认证/参数/格式不兼容，503未配置/存储/数据库未就绪，504结果未知。
超时或不明结果不退款、不自动重发；请求的持久化状态用于管理员核查费用。

## 本地验证与打包

在 cloudbase 目录运行 `npm ci && npm test && npm run package`。
测试使用 mock 上游 + 临时嵌入式 PostgreSQL，**不是云端真实模型/数据库验证**。
包位于 experience/artifacts/cloudbase/flow-space-api-yunzhu.zip，包含9000端口启动
文件、生产依赖与两份迁移。需要 CloudBase 连接后备份并重新上传至既有函数，
当前没有上传。不要创建第二个环境/函数，也不要覆盖云端原有环境变量。

后续前端 VITE_API_BASE_URL 仅在真实部署、鉴权、图像编辑、数据库、配额及网络
全部实测通过后再设置为该网关前缀。本轮不修改前端，不部署 GitHub Pages。
