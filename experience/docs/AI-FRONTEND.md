# 前端AI接入、审核与发布准备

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
| 尾声 | GET /api/reflections?offset= | 进入/可见时25秒更新/手动刷新/分页；不调用模型 |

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

审核后在第七页点“刷新心声”或等下一次可见页25秒刷新，不同会话将读到同一公共聚合结果。真实后端已验证两个独立测试会话、相同词频=2、幂等及非公开隔离；前端本轮使用拦截数据分别验证pending和published，并没有往真实展览表写入测试内容。

## 验证边界

- 后端上一阶段真实生成/编辑/寄语分别成功，详见BACKEND_HANDOVER第13节。
- 本轮前端拦截测试与历史图片fixture不能称为“GitHub Pages真实线上完整AI流程”。
- 本轮真实只读health200、GitHub Origin OPTIONS204和当前配额查询成功；没有追加付费模型调用。
- 共享词云当前公开为空时展示自然空状态，不能恢复演示词库。
- 额外真实全流程需先由用户批准：标准流程3个任务（3次文本、2次图像），现有当日剩余2任务不足。网络不明不自动重复生成。
- macOS Safari/真实麦克风/中国大陆网络及正式域名条件尚未由本轮Chromium测试验收。

## 发布准备与最少手工操作

已在 `.env.production` 和原deploy-pages.sh的生产构建步骤指定公开API Base；发布前 `npm test && npm run build && node scripts/verify-ai-build.mjs`。安全检查阻止服务端配置名和常见密钥格式进入JS；本轮另对已知私有凭证值做源码及构建扫描。

本轮只提交PR #3，不合并、不推送gh-pages。审核通过并获明确发布指令后才执行原发布脚本，不创建第二条流水线。

私人预览端口5175现已由用户配置，当前运行环境已返回真实HTTP入口：
`https://fc0f6f8c840c81918b8954c52ea1deb8--5175--preview.chatgpt.site/`

Vite仅通过本次进程环境允许这个确切预览Host，不修改项目或放开所有Host。截图总览路径为`artifacts/ai-frontend/index.html`。这是所有者私人云环境预览，不是正式Pages部署。

预览Origin不是GitHub Pages Origin，因此后端仍会拒绝该预览域名的业务请求。可审核截图、静态浏览；本轮没有为了预览放宽服务端白名单或额度。真实GitHub Origin的HTTP读取/预检已成功，但云端Chromium直连该HTTPS后端遇到`ERR_CERT_AUTHORITY_INVALID`：保留失败记录live-readonly-results.json，没有关闭TLS校验伪称成功。这个额外只读演练没有调用付费接口。
