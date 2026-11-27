# 文档索引

## 使用与运维

- [项目介绍与快速开始](../README.md)：功能、首次使用和本地开发。
- [部署说明](deployment.md)：NAS/VPS、Docker、HTTPS、升级和备份恢复。
- [小说功能](novels.md)：自定义书源、合集订阅、搜索与 EPUB / TXT 下载，以及兼容和恢复边界。
- [配置参考](configuration.md)：环境变量、默认值、数据目录和代理。
- [鉴权说明](auth.md)：管理员初始化、会话、API Token 和密码恢复。
- [API 文档](api.md)：OpenAPI、接口与事件格式。
- [第三方接入指南](third-party-api.md)：复用现有 API 的搜索、详情、异步整本下载与 HTTP 成品交付。
- [源兼容记录](source_compatibility.md)：历史验证矩阵和排查流程，不代表当前所有源均可用。

## 开发与贡献

- [小说验收](novel-acceptance.md)：长篇恢复、独立生产包、持续运行和真实书源复核工具。
- [贡献指南](../CONTRIBUTING.md)：问题反馈、开发验证与 PR 约定。
- [服务端架构](server_architecture.md)：当前业务服务、源接口、插件适配与执行容器边界。
- [前端架构](web_architecture.md)：网页结构、请求约定与测试。
- [安全反馈](../SECURITY.md)：漏洞反馈方式与部署边界。
- [第三方说明](../THIRD_PARTY_NOTICES.md)：Venera、Legado、外部书源与插件、依赖和内容的许可边界。

## 设计背景

- [BookOrbit 与 Mansou 接入设计](bookorbit-integration-design.md)：整本小说 EPUB、整本漫画 CBZ 的异步任务、进度、取消、重启恢复与入库方案；尚未实施。
- [源质量评分与搜索调度方案](source-ranking-plan.md) — 漫画源与书源的本地评分、自动降级恢复、搜索优先级和自愿共享统计，含后续阶段拆分与验收标准。
- [技术设计](technical_design.md)：总体设计与早期设想，当前实现以架构文档为准。
- [阶段执行计划](execution_plan.md)：早期阶段规划，不作为已交付功能清单或发布日期承诺。
