# API 与客户端生成

本文档记录 `apps/server` 当前 HTTP API 契约、OpenAPI 导出方式和客户端生成建议。第三方完成搜索、详情与整本下载的调用顺序、认证、状态及示例见[第三方接入指南](third-party-api.md)。

## OpenAPI

OpenAPI 文档地址：

```text
GET /api/v1/openapi.json
```

导出到文件：

```bash
pnpm --filter @mansou/server openapi openapi.json
```

协议唯一源文件是 `packages/contracts/openapi.yaml`。先修改 YAML，再生成类型和运行时文档：

```bash
pnpm --filter @mansou/contracts generate
pnpm --filter @mansou/contracts build
pnpm --filter @mansou/contracts generate:check
```

`src/api.generated.ts` 和 `src/openapi.generated.ts` 是生成文件，请勿手改。生成结果纳入 Git，CI 检查是否与 YAML 一致。Server 文档端点从生成产物返回 JSON；鉴权开启时该端点也需要凭据。

鉴权接口使用 YAML schema 做运行时请求校验和响应序列化，前端鉴权类型直接来自生成产物。已有业务路由仍保留原有 Zod 校验和请求封装；本次不把所有业务路由重写为生成客户端。

## 漫画订阅按目标刷新

```text
POST /api/v1/source-repository/{id}/refresh
```

`id` 使用仓库列表返回的订阅身份，不接收新的 URL 或配置；仅刷新该已启用订阅，
不安装或更新插件，不重新获取其他订阅。与编辑和删除使用同一串行队列，迟到结果
不会恢复已移除订阅。现有全局刷新接口和网页入口保持原有行为。

响应为 `SourceRepository`。上游失败仍返回 HTTP 200，客户端必须检查目标订阅的
`error`：有值表示本次刷新失败，旧 `sources`、`sourceCount` 和 `updatedAt` 保留；
显式重试同一 ID，成功后清除错误。其他订阅的错误不能作为本目标失败的依据。
失败不会自动重试，也不会自动停用订阅。这里记录的是索引刷新结果，不代表插件可用。

不存在或已移除的订阅返回 `404 / SOURCE_NOT_FOUND`，停用订阅或无效 ID 返回
`400 / VALIDATION_ERROR`，均不请求上游。认证和 CSRF 规则与其他业务写接口一致。

本机临时目录及回环 HTTP 契约已覆盖成功、上游 503 缓存保护和缺失 404；可控上游
回归另覆盖原目标重试、配置隔离、停用／已移除及并发删除，鉴权回归覆盖 401 和
缺失 CSRF 的 403。此接口的代码与本机验证不等于已部署共享服务器。

## 鉴权接口

- `GET /api/v1/auth/session`：公开，返回 mode、initialized、authenticated；已登录浏览器另返回 username、csrfToken、expiresAt。
- `POST /api/v1/auth/login`：公开，接受 username/password，要求 Origin 匹配 AUTH_ORIGIN，成功设置 Cookie。
- `POST /api/v1/auth/logout`：撤销当前浏览器会话。
- `PUT /api/v1/auth/password`：接受 oldPassword/newPassword，成功撤销所有会话。
- `GET /api/v1/auth/tokens`：列出 Token 元数据，不含明文或哈希。
- `POST /api/v1/auth/tokens`：接受 name 和可选 expiresAt（Unix 毫秒；null 表示不过期），返回一次性 token 和 entry。
- `DELETE /api/v1/auth/tokens/{id}`：撤销指定 Token。

退出、改密、Token 管理仅允许管理员 Session；写操作要求匹配的 Origin 和 X-CSRF-Token。外部客户端通过 `Authorization: Bearer <token>` 访问业务接口，不能操作这些账号接口。

浏览器图片、文件、SSE 使用同源 Cookie，不再接受 URL 中的 access_token 或 x-venera-token。公开 API 响应禁止缓存；开启鉴权但未初始化管理员时不允许业务访问。配置、初始化、限流、过期和迁移见 [鉴权说明](auth.md)。

## 错误格式

API 错误统一返回：

```json
{
  "error": {
    "code": "DOWNLOAD_NOT_FOUND",
    "message": "Download task not found",
    "requestId": "req-1"
  }
}
```

常见错误码：

- `VALIDATION_ERROR`：请求参数或请求体校验失败。
- `UNAUTHORIZED` / `INVALID_CREDENTIALS`：401，凭据缺失、失效或登录失败。
- `CSRF_REJECTED` / `SESSION_REQUIRED`：403，跨站请求校验失败或需要浏览器会话。
- `AUTH_RATE_LIMITED`：429，登录或密码验证过于频繁。
- `AUTH_DISABLED` / `TOKEN_NOT_FOUND`：404，鉴权功能未启用或 Token 不存在。
- `DOWNLOAD_NOT_FOUND`：下载任务不存在。
- `SOURCE_NOT_LOADED`：源未加载或不存在。
- `PLUGIN_TIMEOUT`：插件调用超时。
- `PLUGIN_NETWORK_ERROR`：插件网络请求失败。
- `IMAGE_REJECTED`：图片加载被拒绝或协议不支持。
- `INTERNAL_ERROR`：未分类服务端错误。

前端或外部客户端应优先根据 `error.code` 判断错误类型，`message` 仅用于展示或调试。

## 源推荐词

```text
GET /api/v1/sources/{sourceKey}/search-recommendations
```

已加载源列表中的 `hasSearchRecommendations` 表示该源声明了普通搜索词或动态词条分组。读取源列表不会执行动态词条 loader；动态分组可能只有分类入口，因此该标志为 true 时仍可能没有可用推荐词。

接口按源返回分组数组，例如：

```json
[
  {
    "id": "0",
    "title": "推荐标签",
    "random": false,
    "limit": 12,
    "items": [
      {
        "label": "冒险",
        "keyword": "冒险",
        "target": { "page": "search", "attributes": { "keyword": "冒险" } }
      }
    ]
  }
]
```

Venera 适配器读取 `category.parts` 的 fixed、random、dynamic 分组，兼容字符串词条和带跳转目标的词条。动态 loader 在请求时执行，支持返回 Promise；普通搜索词在组内按去除首尾空白后的 keyword 去重，保留源分组顺序。分组标题和显示标签使用源翻译，搜索 keyword 保持原文。

首期只返回搜索目标，跳过分类、其他跳转、包含英文或中文冒号的词条（避免传播命名空间语法），以及携带额外搜索参数的目标。`target` 保留已接入词条的目标类型和属性；客户端点击词条使用 keyword 填入输入框，不直接执行 target。推荐词不代表站点实时热度排名。

`random: true` 表示客户端可从完整 items 中随机换一批，`limit` 是建议展示数量，范围为 1–12；固定与动态分组的 limit 为 12。接口本身不随机截断词池，也不持久化或定时刷新词条。不支持或没有普通搜索词时返回空数组；动态加载失败返回标准插件错误，源未加载返回 `SOURCE_NOT_LOADED`，不能当作空词条处理。

## 下载 API

创建下载任务：

```text
POST /api/v1/downloads
```

请求体：

```json
{
  "sourceKey": "mock",
  "comicId": "mock-comic-1",
  "episodeId": "chapter-1",
  "all": false
}
```

服务端会对相同 `sourceKey + comicId + episodeId/all` 的 `queued`、`running`、`paused`、`completed` 任务去重，避免重复排队。

下载任务状态：

- `queued`：等待执行。
- `running`：正在执行。
- `paused`：用户暂停，可继续。
- `completed`：完成。
- `failed`：失败，可重试失败图片或重新运行任务。
- `cancelled`：已取消。

下载任务关键字段：

- `error`：失败信息。
- `errorCode`：结构化失败码，例如 `HTTP_403`、`TIMEOUT`、`IMAGE_TOO_LARGE`、`DOWNLOAD_ERROR`。
- `recovered`：服务重启后从 `queued/running` 恢复为 `queued` 的任务会标记为 `true`。
- `logs`：最近的任务阶段日志，最多保留 100 条。

任务操作：

```text
POST /api/v1/downloads/{taskId}/pause
POST /api/v1/downloads/{taskId}/resume
POST /api/v1/downloads/{taskId}/cancel
POST /api/v1/downloads/{taskId}/rerun
POST /api/v1/downloads/{taskId}/cbz
GET /api/v1/downloads/{taskId}/cbz
DELETE /api/v1/downloads/{taskId}?files=true
```

CBZ POST 异步返回任务快照：202 表示排队/准备中，200 表示已有有效成品。单任务 GET 与 SSE 的 `artifacts` 提供准备状态、格式、下载 URL、名称、大小和错误；GET CBZ 只传输就绪成品，不再在文件请求里打包。漫画 `completed` 仍表示图片下载完成。打包失败可重复 POST，不重新抓取图片。

漫画任务的章节/图片计划存入独立的 `download_plans` 表，恢复沿用计划，归档按清单顺序生成。新旧任务共享图片缓存，但归档文件按任务 ID 区分；没有计划的既有完成任务需重新创建下载，不扫描目录猜测清单。

失败图片：

```text
GET /api/v1/downloads/{taskId}/items
GET /api/v1/downloads/{taskId}/items/page?offset=0&limit=100&failedOnly=false
POST /api/v1/downloads/{taskId}/items/retry
POST /api/v1/downloads/{taskId}/items/retry-failed
```

明细分页接口返回 `{ items, total, failedTotal, offset, limit }`。offset 默认为 0，limit 默认为 100，允许 1–200；failedOnly 只接受 true/false，筛选 failed 状态或非空错误后再分页。total 是筛选后的记录数，failedTotal 是该任务全部 failed 状态记录数；记录按 ID 升序，越界页返回空数组与实际总数。`/items` 返回完整数组，网页使用分页接口，批量重试不受当前页限制。

全本下载采用逐章发现与下载，任务字段 `totalKnown: false` 表示 total 只是当前已发现页数，不能作为最终分母；最后一章发现后变为 true。省略字段的旧任务沿用总数已知的语义。中途失败保留此前已落盘图片，恢复时核验文件并复用。

单图重试请求体：

```json
{
  "imageKey": "mock://image/mock-comic-1/chapter-1/3"
}
```

批量重试失败图片响应示例：

```json
{
  "task": { "id": "task-id", "status": "failed" },
  "retried": 1,
  "results": [
    {
      "imageKey": "mock://image/mock-comic-1/chapter-1/3",
      "ok": true,
      "item": {
        "id": "task-id:mock://image/mock-comic-1/chapter-1/3",
        "task_id": "task-id",
        "image_key": "mock://image/mock-comic-1/chapter-1/3",
        "status": "completed",
        "retry_count": 0,
        "updated_at": "2026-10-30T00:00:00.000Z"
      }
    }
  ]
}
```

批量结果的最终 task 只返回一次；成功项直接携带 item，失败项携带 error，不再使用 result 嵌套或在每项重复返回 task。当前网页与该契约同步更新，不提供旧响应格式或兼容参数。

已下载图片会校验文件是否仍存在。若数据库中图片项为 `completed` 但文件丢失，后续下载或重试不会跳过该图片，会重新补齐。

## 下载事件 SSE

订阅下载状态：

```text
GET /api/v1/downloads/events
```

事件格式：

```text
event: downloads
data: [{"id":"task-id","status":"running"}]
```

行为约定：

- 首次连接会立即发送当前任务列表。
- 下载任务状态变化时由 `DownloadService` 主动推送。
- 纯进度变化按 100ms 窗口合并，推送窗口结束时的最新完整任务列表；创建、删除和状态切换立即推送。事件不是逐图日志，客户端应使用快照中的 `completed/total`，不能按事件次数累加进度。
- 慢连接出现写入背压时只保留最新待发快照，恢复可写后重新鉴权再发送；期间不保证交付所有中间状态。心跳不会覆盖待发快照，连接关闭后释放待发数据。
- 服务端保留 heartbeat：`: heartbeat`，当前间隔为 30 秒。
- 浏览器 EventSource 使用同源 Cookie；其他客户端可携带 Bearer Token。
- 凭据失效时发送 `event: auth-expired`、`data: {}` 后关闭连接；空闲连接每秒检查一次，重连重新鉴权。

## 源设置与账号

源账号独立于本站 `/api/v1/auth/*` 管理员认证。

- `GET /api/v1/sources/{sourceKey}/auth`：支持的登录方式与当前状态，不返回密码。
- `POST /api/v1/sources/{sourceKey}/auth/login`：提交 `{method:"password",username,password}`，或 `{method:"cookies",values:[...]}`；Cookie 值顺序由状态接口的 `cookieFields` 指定。
- `POST /api/v1/sources/{sourceKey}/auth/logout`：执行源退出并清除本地账号状态与 Cookie。
- `POST /api/v1/sources/{sourceKey}/settings/{settingKey}/invoke`：执行设置按钮回调，返回最新设置。
- 原有设置 GET/PUT/DELETE 路径保留；PUT 按字段定义校验整批值，失败返回 400 且不部分写入。

登录失败返回 422 与 `SOURCE_LOGIN_FAILED`，不透出插件原始登录错误。当前 `webview` 可为 `unavailable` 或 `unsupported`，尚不执行网页登录。完整请求和响应类型以 OpenAPI YAML 为准。

## 小说实验接口

`/api/v1/novels` 提供书源 JSON 导入与规则读取、合集订阅、搜索、目录、文本下载任务及 EPUB / TXT 导出。接口类型和请求参数以 OpenAPI YAML 为准；小说与漫画任务分别列出，小说支持 `GET /api/v1/novels/downloads/{id}` 单任务查询，响应 `artifacts` 提供最终文件信息。兼容范围、更新语义和恢复粒度见[小说说明](novels.md)。

## 源质量与搜索计划

漫画源元数据和小说源列表的 `quality` 返回持久化质量评分、调度状态和各操作分类统计。`state=isolated` 为隔离，`recovering` 为首次探测成功后的恢复观察；`cooldownUntil` 表示下次允许探测的时间，到期仍不恢复普通搜索。`cooldownLevel`、`lastProbeAt` 和 `lastProbeResult` 提供退避与探测证据。七天统计可以过期，隔离状态独立持久化。`meanMs` 为成功请求的衰减平均耗时，`p50Ms` 和 `p95Ms` 为耗时直方图分位上界，零成功样本时为 0；`checkedAt` 为本次评估时间。

`POST /api/v1/search/plan` 接受漫画源 `sourceKeys`、`includeIsolated` 和浏览器偏好 `preferences`。响应 `sources` 按执行优先级排列，包含 `sourceKey`、`groupKey`、`quality` 和 `intent`（`normal` / `probe` / `manual`）。普通队列最多追加一个到期源，以 `probe` 执行第一页搜索；`skipped` 返回隔离或恢复观察跳过记录及 `reason`。计划不预占额度，执行时重新原子校验。服务端聚合按站点组轮转，优先启动普通源。

搜索操作的 `quality.operations[]` 还返回近七天的 `titleSampleCount` 和 `titleMatchCount`。前者为可评估的首页非空搜索次数，后者为至少一部作品书名匹配的次数。`exactTitleSampleCount` 和 `exactTitleCount` 分别记录可评估完全同名的次数和完全同名命中次数。同名也计入包含匹配。分母为零时没有对应匹配率，旧数据不补记为失败。`nonemptyCount` 仍统计非空次数。流式事件保持完成顺序，网页按[书名相关性](source-ranking-plan.md#书名相关性)排列作品和分组。

漫画 `POST /api/v1/search/stream` 和小说 `POST /api/v1/novels/search` 首页的 `start` 事件可附带 `cachedSources`，数组元素与各自的 `source` 事件中的 `source` 同构。仅返回当前计划中普通源近 120 秒的非空预览，指定 `includeIsolated=true` 时禁用。预览不计入进度、评分或扩容判断，仍按原流程实时搜索。网页标记刷新中，漫画和小说均逐源替换服务端预览，未返回的源仍保留预览。免鉴权实例的预览由所有访问者共享，启用鉴权时按会话或令牌隔离。

漫画和小说测速使用 `POST /api/v1/sources/speed`，请求示例为 `{"kind":"comic","sourceKeys":["example"],"keyword":"海贼王"}`。小说传 `kind=novel` 和书源 ID。每次 1–2000 项，关键词去除首尾空白后 1–100 字符。NDJSON 依次返回去重后的 `start.total`、各源的 `running` 和 `result`、最后的 `complete`。跳过项可能直接返回结果。结果包含 `sourceKey`、`elapsedMs`、`count`、`status`（`hit`、`empty`、`failed`、`skipped`），可附带 `message` 和 `quality`，不返回作品。忽略空白心跳，收到 `error` 或缺少完成事件按中断处理。断开连接取消测速。

`GET /api/v1/settings/source-speed` 查询实例级自动测速，`PUT` 同路径提交 `{"enabled":true}` 或 `{"enabled":false}`。返回开关 `enabled`、当日已用次数 `used`、上限 `dailyLimit` 和后台执行状态 `active`。默认关闭。手动测速和预热不消耗自动额度，详见[测速规则](source-ranking-plan.md#搜索测速和预热)。

网页漫画聚合使用 `POST /api/v1/search/stream`，在计划参数基础上增加非空 `keyword`，`sourceKeys` 需包含 1–2000 项。服务端生成计划并执行，客户端无需先调用计划接口。响应为 `application/x-ndjson`，每行一个 JSON 事件，忽略空白心跳行。先接收 `start.sources` 中的候选和跳过信息，随后按完成顺序接收 `source.source` 中的单源结果、错误或执行时跳过项。计划已跳过的源不再发送单源事件。收到全部已安排项和 `complete` 后才算完成。遇到 `error` 或断流可保留已收到的结果，取消请求会停止后续调度。需要一次性 JSON 响应时仍可用 `GET /api/v1/search`。

`GET /api/v1/search/{sourceKey}` 的 `intent` 默认 `normal`，不能绕过隔离；执行计划时原样传回该项 `intent`。只有明确的用户重试操作传 `manual`，它可绕过自动等待，但不能绕过人工停用、同源互斥、上游 `Retry-After`，也不能提前完成两阶段恢复。`probe` 仅允许第一页、到期探测，并与小说共享实例级自动探测并发 1。门禁返回 `409 SOURCE_ISOLATED`，占用冲突返回 `409 SOURCE_PROBE_BUSY`；均不计为源失败。聚合响应将这类执行时冲突转为 `skipped` 与 `reason`，自动探测项带 `probe=true`。

小说 `POST /api/v1/novels/search` 同样接受 `includeIsolated` 和 `preferences`。默认 `includeIsolated=false`，偏好范围 0–10；开启代表人工显式重试，受上述门禁约束。流式 `start` 的 `candidateSources` 是候选数，`skippedSources` 是计划跳过项，`totalSources` 是安排执行数；正常结束 `completedSources=totalSources`，候选数等于安排执行数加计划跳过数。执行时发生互斥或隔离冲突的已安排项返回 `status=skipped`、`skipReason`，仍计入已完成安排，不应显示为源失败或单独结果组；自动探测项带 `probe=true`。全部源隔离但有到期源时至多安排一次探测，无到期源时执行数为 0，均返回开始和完成事件。

退避间隔为 5 分钟 → 30 分钟 → 2 小时 → 12 小时 → 24 小时 → 7 天，上限七天。首次探测成功进入恢复观察，至少五分钟后再次成功才恢复；失败继续退避。隔离恢复探测绑定真实搜索，空闲时不主动访问隔离源，不承诺固定恢复发现时限。完整规则见[源质量方案](source-ranking-plan.md)。

小说错误新增 `RATE_LIMITED`、`AUTH_REQUIRED` 和 `NETWORK_ERROR`，分别用于上游限流、登录或访问受限、网络连接失败。完整字段以 OpenAPI YAML 为准。
