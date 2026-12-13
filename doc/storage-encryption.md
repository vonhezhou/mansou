# 服务端敏感存储加密

本方案使用 Node.js 原生 AES-256-GCM，保持现有插件、HTTP 和 SQLite 驱动接口。
部署必须显式提供密钥文件；旧明文库必须先离线迁移，服务启动不自动转换或回退明文。

## 保护范围

以下列整体加密，不按 `password` 等字段名猜测敏感内容：

| 表                                               | 密文列                   |
| ------------------------------------------------ | ------------------------ |
| `app_settings`、`plugin_data`、`source_settings` | `value_json`             |
| `source_cookies`                                 | `jar_json`               |
| `novel_records`（规则、订阅、任务、计划及会话）  | `value_json`             |
| `downloads`、`download_plans`                    | `task_json`、`plan_json` |
| `source_quality`                                 | `value_json`             |

规则或任务快照中的请求头、令牌等内容随对应 JSON 一起加密。
管理员密码仍使用 Argon2id 哈希，认证会话和 API Token 保持原有摘要机制。
源账号密码需要供插件使用，所以采用可解密加密，不改成密码哈希。

本层保护数据库及数据库备份单独泄露的情况。表名、记录身份、源名称、部分索引元数据、
插件脚本、缓存、下载文件和日志不在本层整库加密范围内。进程运行时可以解密；不能据此
防御服务器进程被控制或把插件运行时视为新的安全隔离边界。网络传输仍需 HTTPS 和鉴权。
同一记录的旧密文回放、数据库记录被删除及整库回退不由 AEAD 提供新鲜度保证。

## 密文与密钥

- 主密钥为 CSPRNG 生成的 32 字节随机值，使用 HKDF-SHA256 按随机数据库身份派生密钥。
- 每次加密产生独立的 12 字节随机 nonce，认证标签固定 16 字节。
- 密文格式携带固定格式名、版本、key ID、nonce、标签和密文；不支持算法降级。
- AAD 使用结构化数组绑定格式、数据库身份、key ID、表、列和完整记录主键，防止跨库、跨源、
  跨记录替换。完整认证成功后才解析业务 JSON；错误仅返回固定错误码，不附原始值或底层异常。
- 数据库保存密钥证明及曾启用密钥的证明集合；混合密钥期间缺少任何曾启用密钥都拒绝启动。
  该集合按保守策略保留，离线完整重加密副本只登记当前活动密钥。

`MANSOU_STORAGE_KEY_FILE` 必须指向绝对路径的普通文件，不能是最终路径上的符号链接。
Unix 下禁止组和其他用户权限；初始化使用 `0600`，同目录临时文件 fsync 后以不覆盖的原子
链接发布。服务启动会核对真实路径，拒绝将配置的密钥放入 `MANSOU_DATA_DIR` 内。

密钥文件格式为版本 1，包含 `activeKeyId` 和 `keys` 映射；不要打印内容、提交 Git、放进镜像，
也不要将密钥值写入环境变量、日志或普通数据备份。Compose 只读挂载独立文件，环境变量仅保存路径。
旧库和历史明文备份不会自动变成密文，必须单独限制访问并按保留政策处理；本流程不承诺物理擦除旧磁盘块。

## Docker 密钥初始化

Docker-only 环境可先构建镜像，然后用独立临时容器执行初始化；此命令不启动服务或操作已有库。

```bash
MANSOU_SECRETS_DIR="$HOME/.config/mansou-secrets"
mkdir -p "$MANSOU_SECRETS_DIR"
chmod 700 "$MANSOU_SECRETS_DIR"
docker build -t mansou:key-init .
docker run --rm --user "$(id -u):$(id -g)" \
  --mount "type=bind,src=$MANSOU_SECRETS_DIR,dst=/keys" \
  --entrypoint node mansou:key-init dist/cli/storage.js key-init /keys/keyring.json
```

将 `.env` 的 `MANSOU_STORAGE_KEY_FILE` 设置为上述宿主机文件的完整绝对路径，再执行 Compose 启动。
挂载的宿主机文件必须已存在，容器服务用户必须能读取 `0600` 文件；不要通过开放组／其他用户权限解决 UID 配置错误。
已存在密钥时不执行初始化，保留原文件。已有数据库还需完成下节迁移，不能仅增加环境变量就升级。

## 首次初始化与迁移

以下为源码运行示例，路径需替换为实际部署位置。父目录由运维预先创建并限制权限。

```bash
export MANSOU_DATA_DIR=/srv/mansou/data
export MANSOU_STORAGE_KEY_FILE=/srv/mansou-secrets/keyring.json
pnpm --filter @mansou/server storage key-init "$MANSOU_STORAGE_KEY_FILE"
```

密钥文件存在时拒绝覆盖。没有密钥或文件权限不符时服务拒绝启动，不自动创建新钥匙。
全新空库在首次启动建立 schema 12 和加密格式 1；已有明文库返回
`STORAGE_ENCRYPTION_MIGRATION_REQUIRED`，必须使用显式副本命令：

```bash
# 先停止服务及所有数据库连接，保留一致性旧库与旧镜像用于切换前回滚。
pnpm --filter @mansou/server storage encrypt-copy /srv/mansou-staging/mansou.sqlite
MANSOU_DATA_DIR=/srv/mansou-staging pnpm --filter @mansou/server storage verify-encryption
```

`encrypt-copy` 逻辑复制表、索引、视图和触发器：敏感值在写新库前加密，避免在新库空闲页或
日志中产生旧明文。复制保留行顺序、主键、64 位整数及自增序列，逐行核对复制值与认证解密后的
业务值，再检查行数、外键及 SQLite 完整性。原库始终不覆盖；输出存在时拒绝，失败清理本轮半成品。
这不是在线切换命令，验收快照生成之后的写入不会自动合并。

源库头仍为 WAL 模式时，只读连接也可能需要在父目录建立辅助文件；把整个源目录以只读
方式挂入容器可能返回 `SQLITE_CANTOPEN`。此时先使用停服一致性副本作为迁移输入，
只给副本目录辅助文件写权限，数据库连接仍保持只读；迁移前后核对输入库摘要。
不要为绕过该错误对正在运行的原始数据目录开放写权限。

`verify-encryption` 只读逐行认证解密，报告表计数和 key ID，不输出业务内容。
通用备份核验不将备份文件父目录解释为运行数据目录；真正的服务启动单独检查密钥与数据根的隔离。
验证通过后才在停服窗口切换数据库文件和启动配置。上线前核对源、任务、认证状态及原文件保持；
存在活动任务时先决定停机安排，不能悄悄丢弃它们。

旧 `source-data/*.json` 或 `cookies/*.json` 仅可通过 `storage import-json` 显式导入，写入加密库；
运行时不再回读旧 Cookie JSON。导入不会静默删除原文件，这些历史文件仍需独立受控保管。

## 轮换

```bash
pnpm --filter @mansou/server storage key-rotate /srv/mansou-secrets/keyring.json /srv/mansou-secrets/next.json
MANSOU_STORAGE_KEY_FILE=/srv/mansou-secrets/next.json pnpm --filter @mansou/server storage encrypt-copy /srv/mansou-staging/mansou.sqlite
MANSOU_DATA_DIR=/srv/mansou-staging MANSOU_STORAGE_KEY_FILE=/srv/mansou-secrets/next.json pnpm --filter @mansou/server storage verify-encryption
```

新文件包含新旧密钥，新写入使用活动 key ID。应停止服务、完整重加密并验证副本后再同时切换库与密钥配置，
重启全部 worker；不支持在线替换文件后假定现存进程自动重载。旧密钥要保留到对应旧备份退役。
仅删除密钥不会自动转换历史密文；验证过程中错钥匙、缺钥匙或认证失败都拒绝，不返回空账号。

## 备份与恢复

数据与密钥分别备份，恢复时必须同时具备匹配的密钥；丢失密钥没有解密后门。
密钥备份应进入独立受控位置，不能让常规数据库备份同时带走密钥。

`storage backup [file]` 仍为停服复制，不是在线一致性快照；检测到 WAL/SHM/journal 时拒绝操作。
先认证核验数据库，再生成不覆盖已有文件且权限受限的备份。

`storage restore <file>` 先认证核验备份，错钥匙或受损备份不能覆盖当前库；使用已 fsync 的同目录
临时副本原子替换主文件。仍必须停止服务和所有连接，文件守卫不能替代运维停服。
不要把另一份数据库的 WAL/SHM 留在目标目录。

加密库不能交给旧版明文实现读取。切换验收失败可在无新增写入的前提下恢复切换前一致性旧库和旧镜像；
上线后的回退须另外处理新增数据，不能只回退镜像，也不能静默重新登录或清空数据。

## 验证

`pnpm build` 后执行 `pnpm test`。测试入口为自有临时实例生成独立密钥，真实 worker 继承同一临时文件；
不会使用开发者或部署密钥。单独运行包测试时也需显式提供测试专用密钥。

相关覆盖包括密文篡改、跨记录替换、nonce 独立、密钥文件保护、混用密钥缺失、真实 SQLite 持久化、
非破坏迁移及失败恢复、64 位整数、备份恢复、插件 worker、真实 HTTP 和进程重启。
本轮验收记录见 [存储加密验收](verification/2026-12-12-storage-encryption.json)。

## 2026-12-13 部署验证

已将上述候选部署到测试服务，757 条敏感记录迁入 schema 12；密钥只读挂载并独立备份。
停服后完整归档原数据，迁移副本启动前逐表逻辑摘要全部一致；新容器冷启动后的认证记录、
任务、原文件和配置保持，源更新时间、插件缓存时间及特定负载均衡 Cookie 刷新逐字段核验。
保留初始健康观察窗口失败、WAL 只读目录失败及宿主回环访问失败，未重复部署掩盖它们。
ComicWalker 上游网络初始化失败，仍为启用状态但未加载；未知源账号查询返回既有 500 也未修复。
这两项不记作通过，不代表所有社区源可用；详见[部署证据](verification/2026-12-13-storage-encryption-deployed.json)。
历史明文备份仍以受限权限单独保留，删除临时副本不等同于安全擦除。
