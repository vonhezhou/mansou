# 第三方接入：搜索、详情与整本下载

Mansou 复用网页已有的 `/api/v1` HTTP API。契约唯一源为 [OpenAPI YAML](../packages/contracts/openapi.yaml)，运行实例通过 `GET /api/v1/openapi.json` 提供同一文档。漫画与小说保留各自路由和来源身份，不要求客户端理解源规则或下载章节内容。

## 接入前提与边界

管理员先在 Mansou 配好并启用源，完成必要的源站登录，然后向客户端提供实例地址与 API Token。所有业务请求，包括图片、文件和 OpenAPI，都携带 `Authorization: Bearer <token>`。Bearer 请求无需浏览器 Cookie、Origin 或 CSRF Token。普通 `<a>` 链接不会自动携带 Bearer，第三方应使用能够设置认证头的 HTTP 下载器；Mansou 网页则使用同源管理员 Cookie。

Token 可操作实例级业务资源，当前不提供每个接入方独立的任务所有权。相同来源、作品、下载范围和目的地可能复用已有排队、运行、暂停或完成任务；取消会影响这个共享任务。这是按资源去重，不是严格的外部请求幂等。失败、取消后的重新提交可能产生新任务。不要因一次请求超时就循环创建新任务；先查询已有列表核对身份。精细权限、独立取消和持久化外部请求键不在本版范围。

本版以服务端、原生客户端和脚本接入为目标，没有新增跨域浏览器 CORS 配置。跨域网页需由其服务端转发。没有 OPDS 或其他兼容协议层，也不依赖共享磁盘目录。

## 身份、搜索与详情

| 类型 | 搜索 | 详情组成 | 稳定资源身份 |
| ---- | ---------------------------------------------------------------------------- | ------------------------------------------------------------ | --------------------------------------------------------------- |
| 漫画 | `GET /search?keyword=…&sources=…`，或 `/search/{sourceKey}?keyword=…&page=1` | `GET /comics/{sourceKey}/detail?comicId=…` | `sourceKey + comicId`；搜索卡片的 `id` 就是详情请求的 `comicId` |
| 小说 | `POST /novels/search` | 搜索结果书目元数据 + `POST /novels/catalog` 的目录或文件信息 | `sourceId + bookUrl` |

表中省略 `/api/v1`。路径段、查询参数须分别 URL 编码，尤其是可能为 URL 的漫画 ID。不要按书名合并不同来源或文件版本。漫画详情返回 `comicId`，不要求返回搜索卡片的 `id`；详情 `tags` 为分组对象，搜索卡片 `tags` 为字符串数组。

漫画聚合搜索返回各源首批结果、错误或隔离跳过记录；一个源失败不等于整个请求失败。后续翻页走单源搜索：有 `next` 时传回原样游标，否则按 `maxPage` 翻页。源 ID 可从 `GET /sources/installed` 和 `GET /novels/sources` 获得；源配置管理不是每次获取作品的必要步骤。

源隔离采用最长七天间隔的按需探测，不自动永久停用。普通聚合默认跳过隔离源，并最多追加一个到期探测；首次成功后进入 `recovering`，至少五分钟后再次成功才恢复普通搜索。`cooldownUntil` 是允许探测时间，不是自动启用时间。

漫画按 `POST /search/plan` 的每项 `intent` 调用单源接口，例如 `GET /search/{sourceKey}?keyword=书名&page=1&intent=probe`；默认 `intent=normal` 不能绕过隔离。明确的用户“立即重试”才使用 `intent=manual`；小说以 `includeIsolated=true` 表达同一意图。不要把所有请求自动标记为人工重试。`409 SOURCE_ISOLATED` 和 `409 SOURCE_PROBE_BUSY` 分别表示门禁和占用冲突，应提示等待，不自动紧密重试；人工操作也不能绕过停用、上游 `Retry-After` 或五分钟恢复验证间隔。小说流中的 `status=skipped` 为执行时跳过，`probe=true` 表示自动恢复探测，均应与源执行失败区分。详见[API 源质量与搜索计划](api.md#源质量与搜索计划)。

小说搜索请求例如：

```json
{"keyword":"书名","page":1,"sourceIds":["已启用书源ID"]}
```

省略 `sourceIds` 或传空数组时，聚合全部符合条件的已启用源；显式列表最多 100 个。响应为 `application/x-ndjson`，**不能直接当作一个 JSON 对象解析**：

- 每行一个 `start`、`source`、`complete` 或 `error` 对象，空行是心跳。
- `source.sourceId` 和 `source.books` 组成可选择的资源；各源按完成顺序到达。
- 检查源级错误；HTTP 200 不代表每个源都成功。
- 收到 `error`，或未收到 `complete` 就 EOF，属于流失败，可保留已经收到的结果。
- 断开搜索连接会取消搜索，不会创建下载。

小说目录请求：

```json
{"sourceId":"已选择的书源ID","bookUrl":"https://source.example/book/123"}
```

章节源使用 `chapters`、`tocComplete` 等字段；上游整本文件通过 `file` 返回格式、可用大小及版本信息。小说标题、作者、简介和封面取搜索结果，本版没有另加刷新完整书目详情的接口。

## 三条下载流程

### 章节漫画 → CBZ

1. `POST /downloads`：`{"sourceKey":"所选源","comicId":"所选作品","all":true}`。
2. 保存响应 `id`，轮询 `GET /downloads/{id}`；建议间隔 1–3 秒。也可选用已有漫画 SSE。
3. `status=completed` 后，调用 **`POST /downloads/{id}/cbz`**，无需请求体。
4. 返回 `202` 表示已排队或正在准备，`200` 表示有效成品已就绪。继续查询同一任务的 `artifacts`。
5. 找到 `format=cbz,status=ready` 后，携带认证头 GET 对应 `url`。

重复 POST 复用排队、准备中或有效成品；失败后再次 POST 会重新准备。大书打包不占住提交请求。GET CBZ **只传输成品，不启动打包**；未就绪返回 `409 DOWNLOAD_NOT_COMPLETED`。

用户只需点击一次，客户端自动完成上述编排。网页也使用同样流程；离开下载页面会停止轮询与本次自动保存，后台打包继续，返回后需再次点击“下载到本机”。`/cbz` POST 现在返回任务快照，不再返回服务器绝对路径。

### 章节小说 → EPUB / TXT

```http
POST /api/v1/novels/downloads
Content-Type: application/json
Authorization: Bearer <token>

{"sourceId":"所选源","book":{"name":"书名","author":"作者","bookUrl":"https://source.example/book/123"},"all":true}
```

`author` 可省略，默认空字符串。`all=true` 从第一项下载全部目录；无需客户端先拉完整目录。`all=false` 才使用 `start` 与 `limit`，不要把部分下载声明为整本。`destination` 可选 `public` 或 `personal`，省略使用管理员配置的默认目的地，客户端不能指定服务器任意目录。

保存 `id`，轮询 **`GET /novels/downloads/{id}`**。章节小说只有 EPUB 与 TXT 都成功生成后才进入 `completed`；从 `artifacts` 选择 EPUB 或 TXT 下载。切换格式不重新抓正文。

### 上游原始文件 → 原格式文件

小说或漫画详情存在 `file` 时，仍调用对应的下载创建接口并传 `all=true`。Mansou 下载文件到服务端，完成后在 `artifacts` 中提供原始格式与 `/file` 地址。无需客户端接触上游 Cookie 或临时下载地址。

EPUB、PDF、CBZ 等保留上游原格式，不承诺隐式转换；不要对 PDF 任务调用 TXT/CBZ 导出。两种来源入口共享上游账号或额度的情况，不代表下载任务也跨类型合并。

## 状态、成品及失败恢复

任务 `status` 为 `queued / running / paused / completed / failed / cancelled`。`phase` 是展示用阶段文字，不能当作稳定机器枚举。

```json
{
  "id":"task-id",
  "status":"completed",
  "artifacts": [
{
    "format":"cbz",
    "status":"ready",
    "name":"书名.cbz",
    "url":"/api/v1/downloads/task-id/cbz",
    "size":123456
}
  ]
}
```

`artifacts` 的 `pending / preparing / ready / failed` 与内容下载状态独立：

- 漫画内容完成不等于 CBZ 已准备；未请求打包时 `artifacts` 可为空。
- 未确认上游原文件格式时 `artifacts` 也可为空。
- 只有成品 `ready` 才能使用其 URL；`size` 是已知成品的字节数，未确定时省略。
- CBZ 准备失败在成品 `error` 展示，不将已下载图片改成失败；修复磁盘问题或缺图后可重新准备。共享目录的图片仍在下载或重试时，打包会明确失败，应等写入完成后再准备；不能把“源任务已 completed”当作共享目录始终空闲。
- 当前 `/file` 与导出路由不实现 Range/断点传输，也不提供 SHA-256。客户端应按完整文件下载，不把 URL 或字节数当作内容摘要。

漫画进度按图片页数或原文件字节计数，`totalKnown=false` 表示最终总量未知。小说按章节或原文件字节计数，读取目录或文件大小未知时 `total=0`。不要仅凭 `completed==total` 判断完成，也不要按 SSE 次数累计进度。

两类任务均可 `POST …/{id}/pause`、`/resume`、`/cancel`；暂停/继续只控制内容下载，不暂停或重启 CBZ 准备。漫画失败重试可 resume，明确重跑可 `/rerun`，小说失败重试使用 `/resume`。漫画已完成任务在 CBZ 排队或准备期间调用 `/cancel` 会取消此次打包并保留图片，成品标记失败，可重新准备；不会撤销已经就绪的成品。删除与清理是独立操作。

漫画服务重启恢复排队的打包意图，准备中的 CBZ 重回排队，清理仅属于该任务的残留临时归档；取消或关闭后，调度槽位等待当前输入读取流关闭才释放；取消请求可以先确认取消意图。只通过临时文件原子发布成品。任务固定章节和图片清单，CBZ 只收录该清单，内部以章节/页序号命名，避免按标题排序、同名章节覆盖和历史残留混入。相关任务修改共享图片后，旧成品会标记失效，需重新准备。部署升级前已有且没有清单的漫画任务不能可靠补建清单：打包会明确失败。应先删除旧任务记录（`DELETE /downloads/{id}?files=false`，保留图片），再创建新的整本任务；本版不为旧任务猜测清单。

“整本”是本任务取得的源目录快照，不代表连载已经完结，也不保证上游没有缺章。小说下载时会再次解析并固定目录，因此可能与先前详情展示的目录存在更新差异。

## 最小调用示例

以下命令仅向用户自己的 Mansou 实例发请求，示例身份应替换为搜索结果。Token 由管理员事先创建；不要把 Token 放在 URL 或共享日志中。

```bash
export MANSOU_URL='http://127.0.0.1:3210'
export MANSOU_TOKEN='管理员提供的Token'

curl --fail-with-body -H "Authorization: Bearer $MANSOU_TOKEN" \
  --get --data-urlencode 'keyword=书名' "$MANSOU_URL/api/v1/search"

curl --fail-with-body -H "Authorization: Bearer $MANSOU_TOKEN" \
  --get --data-urlencode 'comicId=所选作品ID' \
  "$MANSOU_URL/api/v1/comics/所选源ID/detail"

curl --fail-with-body -H "Authorization: Bearer $MANSOU_TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"sourceKey":"所选源ID","comicId":"所选作品ID","all":true}' \
  "$MANSOU_URL/api/v1/downloads"

# 保存任务 id，轮询到内容 completed 后准备 CBZ，再轮询 artifacts 到 ready。
curl --fail-with-body -H "Authorization: Bearer $MANSOU_TOKEN" \
  "$MANSOU_URL/api/v1/downloads/任务ID"
curl --fail-with-body -X POST -H "Authorization: Bearer $MANSOU_TOKEN" \
  "$MANSOU_URL/api/v1/downloads/任务ID/cbz"
curl --fail-with-body -H "Authorization: Bearer $MANSOU_TOKEN" \
  "$MANSOU_URL/api/v1/downloads/任务ID"
curl --fail-with-body -H "Authorization: Bearer $MANSOU_TOKEN" \
  "$MANSOU_URL/api/v1/downloads/任务ID/cbz" -o book.cbz
```

错误使用 `error.code` 判断：`401 UNAUTHORIZED` 需更换凭据；`400 VALIDATION_ERROR` 需修正请求或格式；`404 DOWNLOAD_NOT_FOUND` 表示任务不存在；`409 DOWNLOAD_NOT_COMPLETED` 应继续查询或先准备成品；`409 DOWNLOAD_BUSY` 表示操作冲突；`503 APP_CLOSING` 表示服务正在关闭。后台下载失败读取任务 `errorCode/error`，CBZ 失败读取成品 `error`。不要通过无条件重复创建任务处理所有错误。

## 契约与回归入口

- YAML 修改后生成类型与运行时文档，网页同步调用；不手改生成文件。
- `thirdPartyApi.test.ts`：真实本地 HTTP、Bearer、漫画搜索/详情/异步 CBZ、小说 NDJSON/目录/整本 EPUB/TXT、错误路径与 schema 核对。
- `zlibrary.test.ts`：受控上游原文件契约，两种入口保留 PDF、格式拒绝、文件传输与凭据边界。
- `archive.test.ts`、`downloadPipeline.test.ts`：清单顺序、同名章节、残留排除、准备去重、缺图重试、重启与取消/删除。
- 网页 `useDownloads.test.tsx`：轮询就绪后下载、后台失败和重试。
