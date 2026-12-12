# 部署说明

需要 Docker Engine 和 Docker Compose v2。以下命令在克隆后的仓库根目录执行；当前通过源码构建镜像。完整环境变量说明见 [配置参考](configuration.md)。

首次启动必须先准备独立密钥文件，旧明文库先离线生成并核验加密副本，见[存储加密部署与恢复](storage-encryption.md)。Compose 的 `MANSOU_STORAGE_KEY_FILE` 为宿主机绝对路径，只读挂到容器；不会自动生成或创建缺失文件。

## VPS 公网部署

```bash
cp .env.example .env
```

修改 `.env`：

```dotenv
AUTH_MODE=required
AUTH_ORIGIN=https://mansou.example.com
MANSOU_BIND=127.0.0.1
```

将域名替换为实际访问地址，然后启动并初始化管理员：

```bash
docker compose up -d --build
docker compose exec -it mansou node dist/cli/admin.js init
```

Compose 默认只将 `3210` 绑定到 VPS 的回环地址，供同机 HTTPS 反向代理访问。Docker 镜像与 Compose 默认开启鉴权；没有正确的 AUTH_ORIGIN 会启动失败，没有管理员则业务接口拒绝访问。不要为解决配置错误而在公网关闭鉴权。

以 Caddy 为例，同机入口可配置：

```caddyfile
mansou.example.com {
    reverse_proxy 127.0.0.1:3210
}
```

若入口使用 Nginx，API/SSE location 应关闭 `proxy_buffering`，并将 `proxy_read_timeout` 设置为大于 30 秒（例如 120 秒）。保留 Origin、Cookie 和 Authorization；不要改写浏览器 Origin。应用通过 AUTH_ORIGIN 决定 Cookie Secure 属性，不依赖客户端可伪造的 X-Forwarded-Proto。

反向代理运行在另一个容器时，可以通过 Compose 网络连接服务，不必发布业务端口；相应调整代理目标为服务名。

## NAS 可信局域网部署

`.env` 设置：

```dotenv
AUTH_MODE=none
AUTH_ORIGIN=
MANSOU_BIND=0.0.0.0
```

执行 `docker compose up -d --build`，访问 `http://NAS局域网地址:3210`，无需初始化管理员。此模式信任所有能够访问服务的人；路由器不要将该端口映射到公网。若需要登录，改为 required 并配置实际 origin；公网必须使用 HTTPS。

### 使用 NAS 覆盖配置

`docker-compose.nas.yml` 覆盖通用配置中的 `mansou` 服务，使用 `linux/amd64`，默认挂载 `/volume1/docker/venera-web/data` 到容器的 `/data`。下载图片、下载任务和单源插件的并发分别为 2、1、2，Docker 日志每个文件达到 `10m` 时轮转，最多保留 3 个文件。可以在 `.env` 中用 `MANSOU_NAS_DATA_DIR` 指定其他宿主机目录。若只监听 NAS 的局域网地址，将上例的 `MANSOU_BIND` 设为该地址，例如 `192.168.100.243`。

先验证配置，再查看合并结果。通用文件放在前，NAS 覆盖文件放在后。

```bash
docker compose -f docker-compose.yml -f docker-compose.nas.yml config --quiet
docker compose -f docker-compose.yml -f docker-compose.nas.yml config
```

这两条命令只解析配置。核对结果中只有一个 `mansou` 服务、一个端口映射、一个 `/data` 挂载和四个书库挂载。后续部署、查看日志或升级时使用相同的 `-f` 文件顺序。

### 漫画和书籍的公共与私人书库

NAS 覆盖文件按 Kavita 的实际书库挂载配置以下四个目录。部署到其他 NAS 时，可在 `.env` 中用表中的变量替换宿主机路径。四个宿主机目录都须已存在，且 Mansou 容器须有写权限。

| 下载目的地 | NAS 宿主机目录                 | Mansou 容器路径           | Kavita 扫描路径  | Compose 变量                    |
| ---------- | ------------------------------ | ------------------------- | ---------------- | ------------------------------- |
| 公共漫画   | `/volume1/comics`              | `/library/public/comics`  | `/manga`         | `MANSOU_NAS_PUBLIC_COMICS_DIR`  |
| 私人漫画   | `/volume1/docker/kavita/manga` | `/library/private/comics` | `/private/manga` | `MANSOU_NAS_PRIVATE_COMICS_DIR` |
| 公共书籍   | `/volume1/books`               | `/library/public/books`   | `/books`         | `MANSOU_NAS_PUBLIC_BOOKS_DIR`   |
| 私人书籍   | `/volume1/docker/kavita/books` | `/library/private/books`  | `/private/books` | `MANSOU_NAS_PRIVATE_BOOKS_DIR`  |

挂载私人书库时，在 `.env` 中设置 `AUTH_MODE=required`，将 `AUTH_ORIGIN` 设为浏览器使用的访问地址，并用 `MANSOU_BIND` 指定 NAS 的局域网地址。首次启动时使用以下两条命令。

```bash
docker compose -f docker-compose.yml -f docker-compose.nas.yml up -d --build
docker compose -f docker-compose.yml -f docker-compose.nas.yml exec -it mansou node dist/cli/admin.js init
```

登录后，在 Mansou 的“系统设置 → 下载目的地”按表填写四个 Mansou 容器路径，并分别为漫画和书籍选择默认目的地。为 Kavita 的四个库配置对应的扫描路径和账号授权。公共库只扫描各自的公共目录。

Kavita 的库权限控制阅读可见范围。Mansou 管理员可以查看四个目录的下载任务和导出文件。目录默认值与任务路径规则见[配置参考](configuration.md#公共与个人下载目的地)，管理员初始化见[访问鉴权](auth.md#首次创建管理员)。

## 前后端独立部署

`apps/web/dist` 可由 NAS 静态站点服务托管。浏览器始终调用同源 `/api/v1`，由 NAS 的反向代理将 `/api/` 转发给 VPS。`AUTH_ORIGIN` 配置为浏览器打开的 NAS 站点 origin。

其他客户端直接调用 VPS HTTPS API 并使用独立 Bearer Token。当前浏览器客户端不提供跨站 Cookie/CORS 登录模式；若还需另一个浏览器入口，应先设计明确的 origin 白名单，不能直接放开任意来源。

下载任务由 Server 执行，文件写入 Server 上配置的公共或个人目录。Server 在 VPS 时，需要让该服务能够访问实际目标存储。浏览器可从已完成任务导出文件。

## 本地开发

```bash
pnpm install
pnpm build
pnpm dev
```

浏览器访问 `http://localhost:5173`，Vite 将 `/api` 代理到 `3210`。未设置 AUTH_MODE 时源码运行默认 none。验证登录时，在终端导出：

```bash
export AUTH_MODE=required
export AUTH_ORIGIN=http://localhost:5173
pnpm --filter @mansou/server admin init
pnpm dev
```

Node.js 不会自动读取 `.env`；Compose 会读取它用于变量替换。HTTP 仅用于本地/可信网络开发，公网使用 HTTPS。

## 日志与升级

```bash
docker compose ps
docker compose logs --tail=100 mansou
```

升级前先按下节备份数据目录，再获取代码并重新构建：

```bash
git pull --ff-only
docker compose up -d --build
```

升级后核对容器状态，并在服务器本机访问 `http://127.0.0.1:3210/api/v1/health`，预期返回 `{"ok":true,"name":"mansou"}`。健康检查仅说明服务可达，仍需通过浏览器验证登录、搜索与下载等业务操作。若修改了 Compose 端口绑定，按实际地址检查。

当前使用 `MANSOU_*` 环境变量、`mansou.sqlite` 和新的会话标识，不自动迁移更名前的 `VENERA_*` 配置、`venera_web.sqlite` 或旧会话。早期测试环境可备份后使用独立空目录重新初始化；不要直接删除唯一的数据副本。

## 数据与备份

容器 `/data` 默认挂载到宿主机 `./data`。使用 NAS 覆盖配置时，以合并结果中的宿主机路径为准。该目录包含 SQLite、管理员/会话/Token 哈希、源脚本、图片缓存，以及使用默认目的地的下载文件。升级容器时保留此挂载。备份与恢复应包含整个数据目录，并限制目录和备份的访问权限。

漫画或书籍的公共、私人目录位于 `/data` 之外时，还需备份对应宿主机目录，包括小说逐章缓存、最终成品和漫画文件。修改目的地配置后，已有任务仍可能引用旧目录，因此备份范围需同时覆盖这些任务记录中的实际路径。

数据库版本 6 会在首次打开时自动创建下载图片的 `(task_id, id)` 排序索引，保留原记录和鉴权数据，无需手动迁移命令。大数据库升级时，建索引会增加一次启动耗时和额外磁盘占用；后续启动复用已创建的索引。

以下示例适用于四个目的地均在 `./data` 内的部署，停服后在仓库外备份整个目录。

```bash
docker compose stop mansou
tar -czf ../mansou-data-backup.tar.gz data
```

公共或私人目录采用额外挂载时，在同一次停服期间备份这些挂载及仍被任务引用的旧目录，记录宿主机路径与容器路径的对应关系。

确认全部备份成功后再运行 `docker compose start mansou`。示例文件名固定，重复备份时请更换文件名，避免覆盖上一份备份。

恢复时先停止服务，将备份解压到单独目录检查，再用其中的完整 `data/` 替换宿主机挂载目录，保留原目录直到恢复验证成功。不要把备份直接合并到仍在运行的目录；数据库、WAL/SHM、插件和下载文件应来自同一份备份。有额外下载挂载时，从同次备份恢复其内容，并恢复任务记录引用的容器内路径。恢复后启动服务并验证账号、源、四个下载目录及已有任务的文件导出。

源码存储命令也可用于数据库文件备份及旧 JSON 导入：

```bash
pnpm --filter @mansou/server storage backup
pnpm --filter @mansou/server storage import-json
```

`storage backup` 先认证核验加密数据，再以限制权限且不覆盖已有文件的方式复制 `mansou.sqlite`，不执行在线 SQLite 快照，也不包含插件、缓存和下载文件。因此只应在服务已正常停止、数据库连接关闭后使用；不能将其视为运行中数据库的完整一致性备份。`storage restore <备份文件路径>` 同样需要先停止服务，使用与服务一致的 `MANSOU_DATA_DIR`，且不要留下来自另一份数据库的 WAL/SHM 文件。

管理员密码恢复见 [鉴权说明](auth.md)。

恢复前会核验匹配密钥和备份完整性，再原子替换主库。密钥必须独立备份；新加密库不能只回退到旧版镜像。详细迁移、轮换和恢复步骤见[存储加密](storage-encryption.md)。

## NUC 测试部署

2026-11-02 经用户授权，已将 `main` 的应用提交 `4a795aa` 部署至 NUC，镜像为 `mansou:novel-4a795aa`。小说搜索使用 `/#novels`，独立小说源管理使用 `/#novel-sources`，漫画与小说统一下载任务使用 `/#downloads`。访问 `http://192.168.30.147:3210`；沿用该可信局域网测试环境原有的免登录配置。

当前发布目录为 `/home/von/codes/venera/mansou-novel/current`，保留原 `/home/von/codes/venera/venera_web/.env` 和 `data/`。统一操作入口：

```sh
ssh nuc /home/von/codes/venera/mansou-novel/compose.sh ps
ssh nuc /home/von/codes/venera/mansou-novel/compose.sh logs --tail=100 mansou
```

不要在旧源码目录直接执行重新构建，以免把当前测试镜像切回旧版本。原镜像和升级前完整备份保留在 NUC，具体位置见[首次部署记录](verification/2026-10-31-nuc-deployment.json)和[当前发布记录](verification/2026-11-02-nuc-deployment-4a795aa.json)。升级检查比较持久化源、启停及任务身份，并核对真实启用源加载；运行时临时测试源不作为持久化数据保留的依据。

五个小说基线源来自用户提供的私有 JSON，通过 API 导入，未内置到镜像。新笔趣阁已实测搜索和两章 TXT 导出；其他源的网络、规则与完整目录限制见[验收说明](novel-acceptance.md)。

本次发布保留 2 个漫画源、319 个小说源、1 个漫画下载任务、2 个小说下载任务，以及原章节缓存和规则快照。已有小说任务从缓存重建 EPUB 3 与 UTF-8 TXT，两个导出接口均通过内容校验。完整停服备份在 `/home/von/codes/venera/mansou-novel/backups/20261102T081243Z-4a795aa/`，上一镜像和发布目录保留用于回滚。

宿主机 HTTP 验收使用现有局域网地址 `http://192.168.30.147:3210`；本次观察到宿主机 `127.0.0.1:3210` 在旧、新版本均返回空响应，容器内健康检查正常。容器恢复验收与浏览器结果见[双格式发布记录](verification/2026-11-02-nuc-deployment-4a795aa.json)和[120 章隔离验收](verification/2026-11-02-nuc-epub-txt-120.json)。
