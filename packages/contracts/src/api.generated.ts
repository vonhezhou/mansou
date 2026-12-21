// Generated from openapi.yaml. Do not edit.
export interface paths {
  "/health": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Health check */
    get: operations["getHealthLegacy"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/health": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Health check */
    get: operations["getHealth"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/openapi.json": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** OpenAPI document */
    get: operations["getOpenApi"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/source-repository": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** List repository sources */
    get: operations["getSourceRepository"];
    put?: never;
    /** Add a subscription and validate its source index */
    post: operations["createSourceRepository"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/source-repository/{id}": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    /** Update a subscription without changing its ID */
    put: operations["updateSourceRepository"];
    post?: never;
    /** Remove a subscription without uninstalling sources */
    delete: operations["deleteSourceRepository"];
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/source-repository/{id}/refresh": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /**
     * Refresh only one enabled comic subscription
     * @description Does not install or update plugins. Other subscriptions remain unchanged. Upstream failure returns 200 with the target subscription error set, retaining its cached sources and previous updatedAt. Explicit retry only fetches the same subscription. Success clears its previous error.
     */
    post: operations["refreshSourceSubscription"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/source-repository/reset": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Restore server default subscription and refresh sources */
    post: operations["resetSourceRepository"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/source-repository/refresh": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Refresh repository index */
    post: operations["refreshSourceRepository"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/sources": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** List installed sources */
    get: operations["listSources"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/sources/available": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** List available repository sources */
    get: operations["listAvailableSources"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/sources/installed": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** List installed sources */
    get: operations["listInstalledSources"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/sources/metadata": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** List persisted source metadata */
    get: operations["listSourceMetadata"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/sources/install": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Install source */
    post: operations["installSource"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/sources/batch": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /**
     * 批量安装、启用、停用或卸载漫画源，逐项返回结果
     * @description 安装使用 installId 或源 key，其他操作使用已安装源 key。设置 Accept 为 application/x-ndjson 可逐项接收真实安装阶段、结果及完成事件；连接断开后已开始的安装继续执行。默认返回 JSON 汇总。单批最多四项并行下载，激活与落库串行提交。
     */
    post: operations["batchSources"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/sources/reload": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** Reload installed source scripts */
    post: operations["reloadSources"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/sources/{sourceKey}": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** Get source */
    get: operations["getSource"];
    put?: never;
    post?: never;
    /** Uninstall source and clear its configuration, retaining downloads */
    delete: operations["uninstallSource"];
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/sources/{sourceKey}/favorite": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put: operations["setSourceFavorite"];
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/sources/{sourceKey}/enabled": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put: operations["setSourceEnabled"];
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/sources/{sourceKey}/search-options": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations["getSourceSearchOptions"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/sources/{sourceKey}/search-recommendations": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** @description 按源返回可填写到搜索框的推荐词；不支持或无普通搜索词时返回空数组。保留源分组顺序，不代表全站热度排名。 */
    get: operations["getSourceSearchRecommendations"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/sources/{sourceKey}/settings": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations["getSourceSettings"];
    put: operations["updateSourceSettings"];
    post?: never;
    delete: operations["clearSourceSettings"];
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/sources/{sourceKey}/auth": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations["getSourceAuth"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/sources/{sourceKey}/auth/login": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations["loginSource"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/sources/{sourceKey}/auth/logout": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations["logoutSource"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/sources/{sourceKey}/settings/{settingKey}/invoke": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations["invokeSourceSetting"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/sources/{sourceKey}/settings/dialogs/{dialogId}/respond": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations["respondToSourceDialog"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/sources/{sourceKey}/cookies": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations["listSourceCookies"];
    put: operations["importSourceCookies"];
    post?: never;
    delete: operations["clearSourceCookies"];
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/sources/speed": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** 使用实际首页搜索测速，按行返回进度，不返回作品或保存关键词 */
    post: operations["measureSourceSpeed"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/settings/source-speed": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations["getSourceSpeedSettings"];
    put: operations["setSourceSpeedSettings"];
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/search/plan": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** 按质量排序，追加最多一个到期探测；执行时重新原子校验额度 */
    post: operations["planComicSearch"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/search/stream": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** 漫画聚合搜索，按行返回开始、逐源结果及结束事件 */
    post: operations["streamComicSearch"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/search": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations["aggregatedSearch"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/search/{sourceKey}": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** @description 普通调用默认遵守隔离门禁。probe 仅允许到期源的一页受控探测；manual 为用户显式重试，仍受启停、互斥和上游限流约束。门禁或占用冲突返回 409，不计源失败。 */
    get: operations["searchSource"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/comics/{sourceKey}/{comicId}": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations["getComicDetails"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/comics/{sourceKey}/detail": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations["getComicDetailsByQuery"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/comics/{sourceKey}/{comicId}/episodes/{episodeId}/pages": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations["getEpisodePages"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/comics/{sourceKey}/pages": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations["getEpisodePagesByQuery"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/image": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations["getImage"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/downloads": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations["listDownloads"];
    put?: never;
    post: operations["createDownload"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/downloads/events": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations["subscribeDownloads"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/downloads/{taskId}": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations["getDownload"];
    put?: never;
    post?: never;
    delete: operations["deleteDownload"];
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/downloads/{taskId}/items": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations["listDownloadItems"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/downloads/{taskId}/items/page": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations["listDownloadItemsPage"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/downloads/{taskId}/items/retry": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations["retryDownloadImage"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/downloads/{taskId}/items/retry-failed": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations["retryFailedDownloadImages"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/downloads/{taskId}/cancel": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /**
     * 取消内容下载或排队、准备中的 CBZ
     * @description 内容下载取消后 status 为 cancelled。已完成内容的 CBZ 取消后任务仍为 completed，成品变为 failed；就绪成品不撤销。响应确认取消意图，调度槽位等待在途读取关闭才释放。
     */
    post: operations["cancelDownload"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/downloads/{taskId}/pause": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /**
     * 暂停排队或运行中的内容下载
     * @description 不暂停已完成内容的 CBZ 准备；停止打包使用 cancel。
     */
    post: operations["pauseDownload"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/downloads/{taskId}/resume": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /**
     * 继续暂停或失败的内容下载
     * @description 不重启失败的 CBZ 准备；重新准备使用 POST cbz。
     */
    post: operations["resumeDownload"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/downloads/{taskId}/rerun": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations["rerunDownload"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/downloads/{taskId}/cbz": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** 传输已就绪 CBZ，不启动打包 */
    get: operations["downloadCbz"];
    put?: never;
    /**
     * 异步准备 CBZ，重复提交复用排队、准备中或有效成品
     * @description 内容下载必须已完成。通过单任务查询或 SSE 等待 artifacts 中的 cbz 就绪。共享图片仍在下载或重试时会异步失败，应等写入完成后重新准备。失败后可再次 POST；请求与断开不控制后台任务生命周期。
     */
    post: operations["exportDownloadCbz"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/downloads/{taskId}/file": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** 下载数据源提供的原始文件 */
    get: operations["downloadSourceFile"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/novels/downloads/{id}/file": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** 下载数据源提供的原始文件 */
    get: operations["downloadNovelFile"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/settings/downloads": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations["getDownloadSettings"];
    put: operations["updateDownloadSettings"];
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/settings/cache": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations["getCacheStats"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/settings/cache/images": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post?: never;
    delete: operations["clearImageCache"];
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/settings/cache/images/prune": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations["pruneImageCache"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/debug/runtime/compatibility": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations["getRuntimeCompatibility"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/debug/runtime/diagnostics": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations["getRuntimeDiagnostics"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/debug/{sourceKey}/search": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations["debugSearch"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/debug/{sourceKey}/comics/{comicId}": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations["debugComicDetails"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/debug/{sourceKey}/comics/{comicId}/episodes/{episodeId}/pages": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations["debugEpisodePages"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/debug/{sourceKey}/image": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations["debugImage"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/auth/session": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations["getSession"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/auth/login": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** @description Requires Origin equal to AUTH_ORIGIN; only available in required mode. No public account creation. */
    post: operations["login"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/auth/logout": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations["logout"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/auth/password": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put: operations["changePassword"];
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/auth/tokens": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations["listApiTokens"];
    put?: never;
    post: operations["createApiToken"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/auth/tokens/{id}": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post?: never;
    delete: operations["revokeApiToken"];
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/novels/sources": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** listNovelSources */
    get: operations["listNovelSources"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/novels/sources/{id}/account": {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    /** 获取书源登录状态和字段，不返回凭据 */
    get: operations["getNovelSourceAccount"];
    put?: never;
    post?: never;
    /** 清除书源 Cookie、令牌和脚本数据 */
    delete: operations["logoutNovelSource"];
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/novels/sources/{id}/login": {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** 执行书源 HTTP 登录，不自动保存输入密码 */
    post: operations["loginNovelSource"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/novels/sources/import": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** importNovelSources */
    post: operations["importNovelSources"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/novels/sources/batch": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** 批量启用、停用或删除书源，任一身份无效时整批不执行 */
    post: operations["batchNovelSources"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/novels/sources/{id}": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    /** setNovelSourceEnabled */
    put: operations["setNovelSourceEnabled"];
    post?: never;
    /** deleteNovelSource */
    delete: operations["deleteNovelSource"];
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/novels/sources/{id}/favorite": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put: operations["setNovelSourceFavorite"];
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/novels/sources/{id}/rule": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** getNovelSourceRule */
    get: operations["getNovelSourceRule"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/novels/subscriptions": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** addNovelSubscription */
    post: operations["addNovelSubscription"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/novels/subscriptions/{id}": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    /** updateNovelSubscription */
    put: operations["updateNovelSubscription"];
    post?: never;
    /** deleteNovelSubscription */
    delete: operations["deleteNovelSubscription"];
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/novels/subscriptions/{id}/refresh": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** refreshNovelSubscription */
    post: operations["refreshNovelSubscription"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/novels/search": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** searchNovels */
    post: operations["searchNovels"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/novels/catalog": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** getNovelCatalog */
    post: operations["getNovelCatalog"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/novels/preview": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** 预览指定小说章节正文 */
    post: operations["previewNovelChapter"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/novels/downloads": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** listNovelDownloads */
    get: operations["listNovelDownloads"];
    put?: never;
    /** createNovelDownload */
    post: operations["createNovelDownload"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/novels/downloads/{id}/pause": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** pauseNovelDownload */
    post: operations["pauseNovelDownload"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/novels/downloads/{id}/resume": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** resumeNovelDownload */
    post: operations["resumeNovelDownload"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/novels/downloads/{id}/cancel": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** cancelNovelDownload */
    post: operations["cancelNovelDownload"];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/novels/downloads/{id}": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** 查询一个小说下载任务及其成品 */
    get: operations["getNovelDownload"];
    put?: never;
    post?: never;
    /** deleteNovelDownload */
    delete: operations["deleteNovelDownload"];
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/novels/downloads/{id}/epub": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** exportNovelEpub */
    get: operations["exportNovelEpub"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/api/v1/novels/downloads/{id}/txt": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** exportNovelTxt */
    get: operations["exportNovelTxt"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
}
export type webhooks = Record<string, never>;
export interface components {
  schemas: {
    Ok: {
      ok: boolean;
    };
    Health: {
      ok: boolean;
      name: string;
    };
    ApiError: {
      error: {
        code: string;
        message: string;
        details?: unknown;
        requestId?: string;
      };
    };
    RepositorySource: {
      subscriptionId?: string;
      subscriptionName?: string;
      originalKey?: string;
      installId?: string;
      key?: string;
      name: string;
      version: string;
      url?: string;
      filename?: string;
      fileName?: string;
    } & {
      [key: string]: unknown;
    };
    SubscriptionSettings: {
      name: string;
      /** Format: uri */
      url: string;
      cdnBaseUrl: string;
      enabled?: boolean;
    };
    SourceSubscription: components["schemas"]["SubscriptionSettings"] & {
      id: string;
      enabled: boolean;
      sourceCount: number;
      updatedAt?: string;
      error?: string;
    };
    SourceRepository: {
      subscriptions: components["schemas"]["SourceSubscription"][];
      sources: components["schemas"]["RepositorySource"][];
    };
    SourceSummary: {
      subscriptionId?: string;
      subscriptionName?: string;
      originalKey?: string;
      key: string;
      name: string;
      version?: string;
      url?: string;
      filePath?: string;
      hasSearch?: boolean;
      hasComic?: boolean;
      /** @description 源声明了搜索词或动态词条分组；动态分组可能不含可用搜索词。 */
      hasSearchRecommendations?: boolean;
      capabilities?: {
        search: boolean;
        details: boolean;
        pages: boolean;
        settings: boolean;
        authentication: boolean;
      };
      searchOptions?: {
        label: string;
        type?: string;
        options: string[];
        default?: unknown;
      }[];
    };
    SearchRecommendationGroup: {
      id: string;
      title: string;
      /** @description 是否支持从已取得的词条中随机换一批，不重新请求源。 */
      random: boolean;
      limit: number;
      items: {
        label: string;
        keyword: string;
        target: {
          page: string;
          attributes: {
            [key: string]: unknown;
          };
        };
      }[];
    };
    SourceSpeedSettings: {
      enabled: boolean;
      used: number;
      dailyLimit: number;
      active: boolean;
    };
    SourceSpeedEvent:
      | {
          /** @enum {string} */
          type: "start";
          total: number;
        }
      | {
          /** @enum {string} */
          type: "running";
          sourceKey: string;
        }
      | {
          /** @enum {string} */
          type: "result";
          sourceKey: string;
          /** @enum {string} */
          status: "hit" | "empty" | "failed" | "skipped";
          elapsedMs: number;
          count: number;
          message?: string;
          quality?: components["schemas"]["SourceQuality"];
        }
      | {
          /** @enum {string} */
          type: "complete";
        }
      | {
          /** @enum {string} */
          type: "error";
          message: string;
        };
    SourceQuality: {
      score: number;
      /** @enum {string} */
      state: "observing" | "normal" | "preferred" | "degraded" | "isolated" | "recovering";
      /**
       * Format: date-time
       * @description 下次允许探测的时间，到期不代表恢复普通搜索
       */
      cooldownUntil?: string;
      cooldownLevel?: number;
      /** Format: date-time */
      lastProbeAt?: string;
      /** @enum {string} */
      lastProbeResult?: "success" | "failure";
      /** Format: date-time */
      checkedAt: string;
      operations: {
        /** @enum {string} */
        operation: "search" | "details" | "catalog" | "content" | "download";
        score: number;
        /** @enum {string} */
        state: "observing" | "normal" | "preferred" | "degraded" | "isolated" | "recovering";
        successCount: number;
        failureCount: number;
        nonemptyCount: number;
        /** @description 已评估完全同名的首页非空搜索次数，旧样本不参与 */
        exactTitleSampleCount?: number;
        /** @description 至少一个书名与规范化关键词完全相同的搜索次数 */
        exactTitleCount?: number;
        /** @description 可评估书名匹配的首页非空搜索次数 */
        titleSampleCount?: number;
        /** @description 至少一个书名包含规范化关键词的搜索次数 */
        titleMatchCount?: number;
        consecutiveFailures: number;
        meanMs: number;
        p50Ms: number;
        p95Ms: number;
        /** Format: date-time */
        lastSuccessAt?: string;
        /** Format: date-time */
        lastFailureAt?: string;
        /** @enum {string} */
        lastError?: "timeout" | "network" | "limited" | "restricted" | "parse" | "source";
        /** Format: date-time */
        cooldownUntil?: string;
        cooldownLevel?: number;
        /** Format: date-time */
        lastProbeAt?: string;
        /** @enum {string} */
        lastProbeResult?: "success" | "failure";
      }[];
    };
    SearchSkippedSource: {
      sourceKey: string;
      sourceName?: string;
      /** @enum {string} */
      reason?: "isolated" | "recovering" | "busy";
      /** Format: date-time */
      cooldownUntil: string;
    };
    SearchPlan: {
      sources: {
        sourceKey: string;
        groupKey: string;
        /** @enum {string} */
        intent?: "normal" | "probe" | "manual";
        quality: components["schemas"]["SourceQuality"];
      }[];
      skipped: components["schemas"]["SearchSkippedSource"][];
    };
    SourceBatchRequest: {
      sources: string[];
      /** @enum {string} */
      action: "install" | "enable" | "disable" | "uninstall";
    };
    SourceBatchItem: {
      source: string;
      ok: boolean;
      error?: string;
    };
    SourceBatchResult: {
      results: components["schemas"]["SourceBatchItem"][];
    };
    /** @enum {string} */
    SourceInstallStage: "queued" | "index" | "downloading" | "waiting" | "activating" | "applying";
    SourceBatchEvent:
      | {
          /** @enum {string} */
          type: "start";
          sources: string[];
        }
      | {
          /** @enum {string} */
          type: "progress";
          source: string;
          stage: components["schemas"]["SourceInstallStage"];
        }
      | {
          /** @enum {string} */
          type: "result";
          result: components["schemas"]["SourceBatchItem"];
        }
      | {
          /** @enum {string} */
          type: "complete";
          results: components["schemas"]["SourceBatchItem"][];
        };
    SourceMetadata: {
      hasSearch?: boolean;
      quality?: components["schemas"]["SourceQuality"];
      favorite?: boolean;
      subscriptionId?: string;
      subscriptionName?: string;
      originalKey?: string;
      key: string;
      name: string;
      version?: string;
      canUninstall?: boolean;
      enabled: number;
      script_path?: string;
      script_url?: string;
      hash?: string;
      installed_at?: string;
      updated_at?: string;
      health?: components["schemas"]["SourceHealth"];
    };
    /**
     * @description 近期使用推测，不表示已检测确认源损坏，也不会自动禁用源。
     * @enum {string}
     */
    SourceHealthStatus: "unknown" | "available" | "unstable" | "suspected_broken" | "restricted";
    /** @description 仅统计本次源加载后最近24小时内搜索、详情、章节列表的真实调用， 每项功能最多50条；空结果视为成功，图片、配置与未支持能力不计入。 同一功能连续至少3次执行错误且跨越至少2分钟才推测疑似失效； 网络、超时与访问限制不会据此推测损坏。 按访问受限、疑似失效、偶发异常、近期可用顺序汇总各功能状态。 数据不持久化，源重载、禁用、更新或服务重启后重新积累。 */
    SourceHealth: {
      status: components["schemas"]["SourceHealthStatus"];
      /** Format: date-time */
      observedSince: string;
      /** Format: date-time */
      checkedAt: string;
      operations: components["schemas"]["SourceOperationHealth"][];
    };
    SourceOperationHealth: {
      /** @enum {string} */
      operation: "search" | "comicDetails" | "comicPages";
      status: components["schemas"]["SourceHealthStatus"];
      successCount: number;
      failureCount: number;
      consecutiveFailures: number;
      /** Format: date-time */
      lastSuccessAt?: string;
      /** Format: date-time */
      lastFailureAt?: string;
      /** @description 分类错误码，不返回插件原始错误、调用参数或凭据。 */
      lastErrorCode?: string;
    };
    SourceQuota: {
      used: number;
      limit: number;
      remaining: number;
    };
    SourceFile: {
      format: string;
      size?: number;
      language?: string;
      publisher?: string;
      year?: string;
    };
    SourceAuth: {
      quota?: components["schemas"]["SourceQuota"];
      loggedIn: boolean;
      methods: ("password" | "cookies")[];
      cookieFields: string[];
      /** @enum {string} */
      webview: "unavailable" | "unsupported";
      registerUrl?: string;
    };
    SourceLogin:
      | {
          /** @enum {string} */
          method: "password";
          username: string;
          password: string;
        }
      | {
          /** @enum {string} */
          method: "cookies";
          values: string[];
        };
    SourceSettingDefinition: {
      title?: string;
      /** @enum {string} */
      type?: "input" | "select" | "switch" | "callback";
      default?: unknown;
      options?: (
        | string
        | {
            value: unknown;
            text?: string;
          }
      )[];
      validator?: string | null;
      buttonText?: string;
    };
    SourceSettings: {
      schema: {
        [key: string]: components["schemas"]["SourceSettingDefinition"];
      };
      values: {
        [key: string]: unknown;
      };
    };
    SourceUiEvent:
      | {
          /** @enum {string} */
          type: "message";
          message: string;
        }
      | {
          /** @enum {string} */
          type: "dialog";
          /** Format: uuid */
          id: string;
          title: string;
          message: string;
          buttons: string[];
        };
    SourceSettingsActionResult: components["schemas"]["SourceSettings"] & {
      events: components["schemas"]["SourceUiEvent"][];
    };
    Comic: {
      sourceKey?: string;
      id: string;
      title: string;
      cover?: string;
      subtitle?: string;
      tags?: string[];
      description?: string;
      language?: string;
      stars?: number;
    } & {
      [key: string]: unknown;
    };
    SearchResult: {
      comics: components["schemas"]["Comic"][];
      maxPage?: number;
      next?: string | null;
    };
    ComicSearchEvent:
      | {
          /** @enum {string} */
          type: "start";
          /** @description 已完成单源的短期预览，不计进度，后续实时事件仍按源返回 */
          cachedSources?: components["schemas"]["AggregatedSearchItem"][];
          sources: components["schemas"]["AggregatedSearchItem"][];
        }
      | {
          /** @enum {string} */
          type: "source";
          source: components["schemas"]["AggregatedSearchItem"];
        }
      | {
          /** @enum {string} */
          type: "complete";
        }
      | {
          /** @enum {string} */
          type: "error";
          message: string;
        };
    /** @description 每个源的首批结果、失败或冷却跳过记录。存在失败不等于整体请求失败；继续翻页使用单源搜索接口。 */
    AggregatedSearchItem: {
      skipped?: boolean;
      /** @enum {string} */
      reason?: "isolated" | "recovering" | "busy";
      probe?: boolean;
      /** Format: date-time */
      cooldownUntil?: string;
      sourceKey: string;
      sourceName: string;
      result?: components["schemas"]["SearchResult"];
      error?: string;
    };
    ComicDetails: {
      sourceKey: string;
      comicId: string;
      title: string;
      cover?: string;
      subtitle?: string;
      description?: string;
      tags?: {
        [key: string]: string[];
      };
      file?: components["schemas"]["SourceFile"];
      /** @description 章节 ID 到标题的映射；无章节的图片源由服务端处理默认章节。 */
      chapters?: {
        [key: string]: string;
      };
      thumbnails?: string[];
      recommend?: components["schemas"]["Comic"][];
      uploader?: string;
      uploadTime?: string;
      updateTime?: string;
      url?: string;
    } & {
      [key: string]: unknown;
    };
    EpisodePages: {
      images: string[];
    };
    /** @enum {string} */
    DownloadDestination: "public" | "personal";
    DownloadLibrarySettings: {
      publicDir: string;
      personalDir: string;
      defaultDestination: components["schemas"]["DownloadDestination"];
    };
    DownloadSettings: {
      comics: components["schemas"]["DownloadLibrarySettings"];
      books: components["schemas"]["DownloadLibrarySettings"];
    };
    CreateDownloadRequest: {
      destination?: components["schemas"]["DownloadDestination"];
      sourceKey: string;
      comicId: string;
      episodeId?: string;
      /**
       * @description 整本必须显式传 true；范围为本任务固定的源目录，不代表作品已经完结。
       * @default false
       */
      all: boolean;
    };
    DownloadLog: {
      time: string;
      phase: string;
      message: string;
    };
    DownloadArtifact: {
      format: string;
      /** @enum {string} */
      status: "pending" | "preparing" | "ready" | "failed";
      name: string;
      /** @description 同源 API 路径，获取文件仍需携带 Bearer 或管理员会话；仅 ready 时可下载。 */
      url: string;
      /** @description 成品字节数，尚未确定时省略。 */
      size?: number;
      error?: string;
    };
    /** @description 实例级共享任务。completed 表示内容下载完成；CBZ 是否已生成以 artifacts 为准。按资源与目的地复用任务，不提供调用方独立所有权或严格请求幂等。 */
    DownloadTask: {
      artifacts?: components["schemas"]["DownloadArtifact"][];
      fileFormat?: string;
      /** @enum {string} */
      destination?: "public" | "personal" | "custom";
      downloadDir?: string;
      id: string;
      sourceKey: string;
      comicId: string;
      episodeId: string;
      all?: boolean;
      title?: string;
      /** @enum {string} */
      status: "queued" | "running" | "paused" | "completed" | "failed" | "cancelled";
      /** @description 展示用阶段，不作为机器状态枚举；自动化使用 status 和 artifacts。 */
      phase: string;
      /** @description 图片型任务按页计数，原文件按字节；totalKnown 为 false 时不能计算最终百分比。 */
      total: number;
      /** @description False while chapter discovery is incomplete. Total counts discovered pages; omit for legacy tasks with a known total. */
      totalKnown?: boolean;
      completed: number;
      error?: string;
      errorCode?: string;
      recovered?: boolean;
      current?: string;
      outputDir?: string;
      logs: components["schemas"]["DownloadLog"][];
      createdAt: string;
      updatedAt: string;
    } & {
      [key: string]: unknown;
    };
    DownloadItemsPage: {
      items: components["schemas"]["DownloadItem"][];
      /** @description Record count after applying failedOnly. */
      total: number;
      /** @description Task-wide count of records with failed status, regardless of filtering or page. */
      failedTotal: number;
      offset: number;
      limit: number;
    };
    DownloadItem: {
      id: string;
      task_id: string;
      image_key: string;
      file_path?: string | null;
      status: string;
      retry_count: number;
      error?: string | null;
      error_code?: string | null;
      updated_at: string;
    };
    RetryFailedDownloadImagesResult: {
      task: components["schemas"]["DownloadTask"] | null;
      retried: number;
      results: {
        imageKey: string;
        ok: boolean;
        item?: components["schemas"]["DownloadItem"];
        error?: string;
      }[];
    };
    CacheStats: {
      files: number;
      bytes: number;
    };
    RuntimeCompatibilityItem: {
      area: string;
      api: string;
      status: string;
      note?: string;
    };
    RuntimeDiagnostic: {
      time: string;
      sourceKey?: string;
      operation: string;
      code: string;
      message: string;
    };
    RuntimeDiagnostics: {
      isolation: string;
      loadedSources: components["schemas"]["SourceSummary"][];
      failedLoads: components["schemas"]["RuntimeDiagnostic"][];
      recentErrors: components["schemas"]["RuntimeDiagnostic"][];
      sourceConcurrency: {
        sourceKey: string;
        active: number;
        queued: number;
      }[];
    };
    DebugResult: {
      ok: boolean;
      name: string;
      durationMs: number;
      summary?: unknown;
      error?: string;
      hint?: string;
      stack?: string[];
    } & {
      [key: string]: unknown;
    };
    AuthSession: {
      /** @enum {string} */
      mode: "none" | "required";
      authenticated: boolean;
      initialized: boolean;
      username?: string;
      csrfToken?: string;
      /** @description Unix milliseconds */
      expiresAt?: number;
    };
    LoginRequest: {
      username: string;
      password: string;
    };
    ChangePasswordRequest: {
      oldPassword: string;
      newPassword: string;
    };
    ApiToken: {
      /** Format: uuid */
      id: string;
      name: string;
      /** Format: int64 */
      createdAt: number;
      expiresAt: number | null;
    };
    CreateApiTokenRequest: {
      name: string;
      expiresAt?: number | null;
    };
    CreateApiTokenResult: {
      /** @description Shown once. Store securely; never available from the list endpoint. */
      token: string;
      entry: components["schemas"]["ApiToken"];
    };
    NovelAccount: {
      methods?: ("password" | "cookies")[];
      quota?: components["schemas"]["SourceQuota"];
      loginSupported: boolean;
      loggedIn: boolean;
      fields: {
        name: string;
        label: string;
        /** @enum {string} */
        type: "text" | "password";
      }[];
    };
    NovelLoginRequest: {
      values: {
        [key: string]: string;
      };
    };
    NovelSource: {
      /** @enum {string} */
      provider?: "zlibrary";
      quality?: components["schemas"]["SourceQuality"];
      favorite?: boolean;
      /** @description 收藏源已从订阅消失，保留最后一次规则。 */
      missingFromSubscription?: boolean;
      id: string;
      groupId: string;
      name: string;
      url: string;
      enabled: boolean;
      hash: string;
      searchSupported: boolean;
      downloadSupported: boolean;
      searchError?: string;
      downloadError?: string;
    };
    NovelSubscription: {
      id: string;
      name: string;
      url?: string;
      enabled: boolean;
      updatedAt?: string;
      error?: string;
      count: number;
    };
    NovelState: {
      sources: components["schemas"]["NovelSource"][];
      subscriptions: components["schemas"]["NovelSubscription"][];
    };
    NovelSourceBatchRequest: {
      ids: string[];
      /** @enum {string} */
      action: "enable" | "disable" | "delete";
    };
    NovelImportResult: components["schemas"]["NovelState"] & {
      importedCount: number;
      rejected: {
        name: string;
        reason: string;
      }[];
    };
    NovelBook: {
      file?: components["schemas"]["SourceFile"];
      name: string;
      author: string;
      bookUrl: string;
      coverUrl?: string;
      intro?: string;
      kind?: string;
      lastChapter?: string;
      wordCount?: string;
    };
    NovelOrigin: {
      file?: components["schemas"]["SourceFile"];
      sourceId: string;
      sourceName: string;
      name: string;
      author: string;
      bookUrl: string;
      coverUrl?: string;
    };
    NovelSearch: {
      keyword: string;
      page: number;
      elapsedMs: number;
      cancelled: boolean;
      totalSources: number;
      candidateSources: number;
      skippedSources: components["schemas"]["SearchSkippedSource"][];
      completedSources: number;
      results: {
        name: string;
        author: string;
        origins: components["schemas"]["NovelOrigin"][];
      }[];
      sources: components["schemas"]["NovelSearchSource"][];
    };
    NovelSearchSource: {
      sourceId: string;
      sourceName: string;
      /** @enum {string} */
      status: "ok" | "error" | "skipped";
      probe?: boolean;
      /** @enum {string} */
      skipReason?: "busy" | "isolated";
      elapsedMs: number;
      books: components["schemas"]["NovelBook"][];
      error?: {
        code: string;
        message: string;
      };
    };
    /** @description One JSON object per line. Source events arrive in completion order. EOF without complete is a stream failure; preserve received results. */
    NovelSearchEvent:
      | {
          /** @description 已完成单源的短期预览，不计进度，后续实时事件仍按源返回 */
          cachedSources?: components["schemas"]["NovelSearchSource"][];
          /** @enum {string} */
          type: "start";
          keyword: string;
          page: number;
          totalSources: number;
          candidateSources: number;
          skippedSources: components["schemas"]["SearchSkippedSource"][];
        }
      | {
          /** @enum {string} */
          type: "source";
          source: components["schemas"]["NovelSearchSource"];
          elapsedMs: number;
        }
      | {
          /** @enum {string} */
          type: "complete";
          cancelled: boolean;
          elapsedMs: number;
        }
      | {
          /** @enum {string} */
          type: "error";
          message: string;
        };
    NovelChapter: {
      title: string;
      url: string;
    };
    NovelCatalog: {
      file?: components["schemas"]["SourceFile"];
      bookUrl: string;
      tocUrl: string;
      tocComplete: boolean;
      tocPages: number;
      chapters: components["schemas"]["NovelChapter"][];
    };
    /** @description 章节型任务 completed 时 EPUB/TXT 均已生成；文件型任务保留上游原格式。实例级共享任务，不支持调用方独立取消。 */
    NovelTask: {
      artifacts?: components["schemas"]["DownloadArtifact"][];
      errorCode?: string;
      fileFormat?: string;
      /** @enum {string} */
      destination?: "public" | "personal" | "custom";
      downloadDir?: string;
      id: string;
      sourceId: string;
      sourceName: string;
      name: string;
      author: string;
      bookUrl: string;
      /** @enum {string} */
      status: "queued" | "running" | "paused" | "completed" | "failed" | "cancelled";
      phase: string;
      /** @description 已完成章节数；文件型任务为接收字节数。 */
      completed: number;
      /** @description 章节数或文件字节数；读取目录期间及未知文件大小时为 0，不应计算百分比。 */
      total: number;
      all: boolean;
      start: number;
      limit: number;
      error?: string;
      current?: string;
      createdAt: string;
      updatedAt: string;
    };
    NovelImportRequest: {
      sources:
        | {
            [key: string]: unknown;
          }
        | {
            [key: string]: unknown;
          }[];
    };
    NovelSubscriptionRequest: {
      name: string;
      /** Format: uri */
      url: string;
      enabled?: boolean;
    };
    NovelSearchRequest: {
      /** @default false */
      includeIsolated: boolean;
      preferences?: {
        [key: string]: number;
      };
      keyword: string;
      /** @default 1 */
      page: number;
      /** @description 可选，显式指定时最多 100 个；省略或为空时聚合全部已启用且支持搜索和下载的书源，并发仍为 3。 */
      sourceIds?: string[];
    };
    NovelCatalogRequest: {
      sourceId: string;
      /** Format: uri */
      bookUrl: string;
    };
    NovelPreviewRequest: {
      sourceId: string;
      /** Format: uri */
      bookUrl: string;
      /** Format: uri */
      chapterUrl: string;
    };
    NovelPreview: {
      chapter: components["schemas"]["NovelChapter"];
      /** @description 合并分页后的单章纯文本，最大 4 MiB */
      content: string;
    };
    NovelDownloadRequest: {
      destination?: components["schemas"]["DownloadDestination"];
      sourceId: string;
      book: {
        name: string;
        /** @default  */
        author: string;
        /** Format: uri */
        bookUrl: string;
      };
      /** @default true */
      all: boolean;
      /** @default 1 */
      start: number;
      /** @default 3 */
      limit: number;
    };
  };
  responses: {
    /** @description Download is busy, being deleted, or not completed for CBZ export. */
    DownloadConflict: {
      headers: {
        [name: string]: unknown;
      };
      content: {
        "application/json": components["schemas"]["ApiError"];
      };
    };
    /** @description API error */
    Error: {
      headers: {
        [name: string]: unknown;
      };
      content: {
        "application/json": components["schemas"]["ApiError"];
      };
    };
  };
  parameters: never;
  requestBodies: never;
  headers: never;
  pathItems: never;
}
export type $defs = Record<string, never>;
export interface operations {
  getHealthLegacy: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description OK */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["Health"];
        };
      };
    };
  };
  getHealth: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description OK */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["Health"];
        };
      };
    };
  };
  getOpenApi: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description OK */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": {
            [key: string]: unknown;
          };
        };
      };
    };
  };
  getSourceRepository: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description OK */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SourceRepository"];
        };
      };
    };
  };
  createSourceRepository: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["SubscriptionSettings"];
      };
    };
    responses: {
      /** @description OK */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SourceRepository"];
        };
      };
    };
  };
  updateSourceRepository: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["SubscriptionSettings"];
      };
    };
    responses: {
      /** @description OK */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SourceRepository"];
        };
      };
    };
  };
  deleteSourceRepository: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description OK */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SourceRepository"];
        };
      };
    };
  };
  refreshSourceSubscription: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Repository state including the target refresh result */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SourceRepository"];
        };
      };
      /** @description Invalid ID or disabled subscription (VALIDATION_ERROR) */
      400: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ApiError"];
        };
      };
      /** @description Subscription missing or removed (SOURCE_NOT_FOUND) */
      404: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ApiError"];
        };
      };
    };
  };
  resetSourceRepository: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description OK */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SourceRepository"];
        };
      };
    };
  };
  refreshSourceRepository: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description OK */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": {
            sources: components["schemas"]["RepositorySource"][];
          };
        };
      };
    };
  };
  listSources: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description OK */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SourceSummary"][];
        };
      };
    };
  };
  listAvailableSources: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description OK */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["RepositorySource"][];
        };
      };
    };
  };
  listInstalledSources: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description OK */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SourceSummary"][];
        };
      };
    };
  };
  listSourceMetadata: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description OK */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SourceMetadata"][];
        };
      };
    };
  };
  installSource: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": {
          source: string;
        };
      };
    };
    responses: {
      /** @description OK */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": {
            [key: string]: unknown;
          };
        };
      };
      400: components["responses"]["Error"];
    };
  };
  batchSources: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["SourceBatchRequest"];
      };
    };
    responses: {
      /** @description 部分失败不影响其他源；流式响应每行一个事件，空行为心跳，complete 表示整批结束 */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SourceBatchResult"];
          "application/x-ndjson": components["schemas"]["SourceBatchEvent"];
        };
      };
      400: components["responses"]["Error"];
    };
  };
  reloadSources: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description OK */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": {
            [key: string]: unknown;
          };
        };
      };
    };
  };
  getSource: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        sourceKey: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description OK */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SourceSummary"] | null;
        };
      };
    };
  };
  uninstallSource: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        sourceKey: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description OK */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": {
            ok: boolean;
          };
        };
      };
      404: components["responses"]["Error"];
      409: components["responses"]["Error"];
    };
  };
  setSourceFavorite: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        sourceKey: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": {
          favorite: boolean;
        };
      };
    };
    responses: {
      /** @description OK */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SourceMetadata"];
        };
      };
      404: components["responses"]["Error"];
    };
  };
  setSourceEnabled: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        sourceKey: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": {
          enabled: boolean;
        };
      };
    };
    responses: {
      /** @description OK */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SourceMetadata"];
        };
      };
      404: components["responses"]["Error"];
    };
  };
  getSourceSearchOptions: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        sourceKey: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description OK */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": {
            [key: string]: unknown;
          }[];
        };
      };
    };
  };
  getSourceSearchRecommendations: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        sourceKey: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description OK */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SearchRecommendationGroup"][];
        };
      };
      default: components["responses"]["Error"];
    };
  };
  getSourceSettings: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        sourceKey: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description OK */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SourceSettings"];
        };
      };
    };
  };
  updateSourceSettings: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        sourceKey: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": {
          values: {
            [key: string]: unknown;
          };
        };
      };
    };
    responses: {
      /** @description OK */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SourceSettings"];
        };
      };
    };
  };
  clearSourceSettings: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        sourceKey: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description OK */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SourceSettings"];
        };
      };
    };
  };
  getSourceAuth: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        sourceKey: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description OK */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SourceAuth"];
        };
      };
      /** @description Invalid input or unsupported source capability */
      400: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Source login failed */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
    };
  };
  loginSource: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        sourceKey: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["SourceLogin"];
      };
    };
    responses: {
      /** @description OK */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SourceAuth"];
        };
      };
      /** @description Invalid input or unsupported source capability */
      400: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Source login failed */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
    };
  };
  logoutSource: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        sourceKey: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description OK */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SourceAuth"];
        };
      };
      /** @description Invalid input or unsupported source capability */
      400: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Source login failed */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
    };
  };
  invokeSourceSetting: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        sourceKey: string;
        settingKey: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description OK */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SourceSettingsActionResult"];
        };
      };
      /** @description Invalid input or unsupported source capability */
      400: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Source login failed */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
    };
  };
  respondToSourceDialog: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        sourceKey: string;
        dialogId: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": {
          buttonIndex: number | null;
        };
      };
    };
    responses: {
      /** @description OK */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SourceSettingsActionResult"];
        };
      };
      400: components["responses"]["Error"];
      409: components["responses"]["Error"];
    };
  };
  listSourceCookies: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        sourceKey: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description OK */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": {
            [key: string]: unknown;
          }[];
        };
      };
    };
  };
  importSourceCookies: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        sourceKey: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": {
          /** Format: uri */
          url: string;
          cookies?: (
            | string
            | {
                [key: string]: unknown;
              }
          )[];
          text?: string;
        };
      };
    };
    responses: {
      /** @description OK */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": {
            [key: string]: unknown;
          }[];
        };
      };
    };
  };
  clearSourceCookies: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        sourceKey: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description OK */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["Ok"];
        };
      };
    };
  };
  measureSourceSpeed: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": {
          /** @enum {string} */
          kind: "comic" | "novel";
          sourceKeys: string[];
          keyword: string;
        };
      };
    };
    responses: {
      /** @description 每行一个事件，忽略空白心跳行 */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/x-ndjson": components["schemas"]["SourceSpeedEvent"];
        };
      };
      default: components["responses"]["Error"];
    };
  };
  getSourceSpeedSettings: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description 实例级自动测速开关和当日预算 */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SourceSpeedSettings"];
        };
      };
      default: components["responses"]["Error"];
    };
  };
  setSourceSpeedSettings: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": {
          /** @default false */
          enabled: boolean;
        };
      };
    };
    responses: {
      /** @description 更新后的实例级自动测速设置 */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SourceSpeedSettings"];
        };
      };
      default: components["responses"]["Error"];
    };
  };
  planComicSearch: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": {
          sourceKeys: string[];
          /** @default false */
          includeIsolated?: boolean;
          preferences?: {
            [key: string]: number;
          };
        };
      };
    };
    responses: {
      /** @description 执行顺序与冷却跳过记录 */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SearchPlan"];
        };
      };
      default: components["responses"]["Error"];
    };
  };
  streamComicSearch: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": {
          keyword: string;
          sourceKeys: string[];
          /** @default false */
          includeIsolated?: boolean;
          preferences?: {
            [key: string]: number;
          };
        };
      };
    };
    responses: {
      /** @description 每行一个搜索事件，忽略空行 */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/x-ndjson": components["schemas"]["ComicSearchEvent"];
        };
      };
      default: components["responses"]["Error"];
    };
  };
  aggregatedSearch: {
    parameters: {
      query: {
        keyword: string;
        sources?: string;
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description OK */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["AggregatedSearchItem"][];
        };
      };
      400: components["responses"]["Error"];
      default: components["responses"]["Error"];
    };
  };
  searchSource: {
    parameters: {
      query: {
        intent?: "normal" | "probe" | "manual";
        keyword: string;
        page?: string;
        next?: string;
        options?: string;
      };
      header?: never;
      path: {
        sourceKey: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description OK */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["SearchResult"];
        };
      };
      400: components["responses"]["Error"];
      default: components["responses"]["Error"];
    };
  };
  getComicDetails: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        sourceKey: string;
        comicId: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description OK */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ComicDetails"];
        };
      };
      default: components["responses"]["Error"];
    };
  };
  getComicDetailsByQuery: {
    parameters: {
      query: {
        comicId: string;
      };
      header?: never;
      path: {
        sourceKey: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description OK */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ComicDetails"];
        };
      };
      default: components["responses"]["Error"];
    };
  };
  getEpisodePages: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        sourceKey: string;
        comicId: string;
        episodeId: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description OK */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["EpisodePages"];
        };
      };
      default: components["responses"]["Error"];
    };
  };
  getEpisodePagesByQuery: {
    parameters: {
      query: {
        comicId: string;
        episodeId: string;
      };
      header?: never;
      path: {
        sourceKey: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description OK */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["EpisodePages"];
        };
      };
      default: components["responses"]["Error"];
    };
  };
  getImage: {
    parameters: {
      query: {
        sourceKey: string;
        imageKey: string;
        comicId?: string;
        episodeId?: string;
        thumbnail?: boolean;
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Image bytes */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "image/*": string;
          "application/octet-stream": string;
        };
      };
    };
  };
  listDownloads: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description OK */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["DownloadTask"][];
        };
      };
      default: components["responses"]["Error"];
    };
  };
  createDownload: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["CreateDownloadRequest"];
      };
    };
    responses: {
      /** @description OK */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["DownloadTask"];
        };
      };
      409: components["responses"]["DownloadConflict"];
      503: components["responses"]["Error"];
      default: components["responses"]["Error"];
    };
  };
  subscribeDownloads: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Server-sent events stream */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      default: components["responses"]["Error"];
    };
  };
  getDownload: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        taskId: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description OK */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["DownloadTask"];
        };
      };
      404: components["responses"]["Error"];
      default: components["responses"]["Error"];
    };
  };
  deleteDownload: {
    parameters: {
      query?: {
        files?: boolean;
      };
      header?: never;
      path: {
        taskId: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description OK */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["DownloadTask"];
        };
      };
      404: components["responses"]["Error"];
      503: components["responses"]["Error"];
      default: components["responses"]["Error"];
    };
  };
  listDownloadItems: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        taskId: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description OK */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["DownloadItem"][];
        };
      };
      404: components["responses"]["Error"];
      default: components["responses"]["Error"];
    };
  };
  listDownloadItemsPage: {
    parameters: {
      query?: {
        offset?: number;
        limit?: number;
        failedOnly?: boolean;
      };
      header?: never;
      path: {
        taskId: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Paginated image records, ordered by record id. */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["DownloadItemsPage"];
        };
      };
      400: components["responses"]["Error"];
      404: components["responses"]["Error"];
      default: components["responses"]["Error"];
    };
  };
  retryDownloadImage: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        taskId: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": {
          imageKey: string;
        };
      };
    };
    responses: {
      /** @description OK */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": {
            task: components["schemas"]["DownloadTask"];
            item: components["schemas"]["DownloadItem"];
          };
        };
      };
      404: components["responses"]["Error"];
      409: components["responses"]["DownloadConflict"];
      503: components["responses"]["Error"];
      default: components["responses"]["Error"];
    };
  };
  retryFailedDownloadImages: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        taskId: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description OK */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["RetryFailedDownloadImagesResult"];
        };
      };
      404: components["responses"]["Error"];
      409: components["responses"]["DownloadConflict"];
      503: components["responses"]["Error"];
      default: components["responses"]["Error"];
    };
  };
  cancelDownload: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        taskId: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description OK */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["DownloadTask"];
        };
      };
      404: components["responses"]["Error"];
      409: components["responses"]["DownloadConflict"];
      503: components["responses"]["Error"];
      default: components["responses"]["Error"];
    };
  };
  pauseDownload: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        taskId: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description OK */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["DownloadTask"];
        };
      };
      404: components["responses"]["Error"];
      409: components["responses"]["DownloadConflict"];
      503: components["responses"]["Error"];
      default: components["responses"]["Error"];
    };
  };
  resumeDownload: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        taskId: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description OK */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["DownloadTask"];
        };
      };
      404: components["responses"]["Error"];
      409: components["responses"]["DownloadConflict"];
      503: components["responses"]["Error"];
      default: components["responses"]["Error"];
    };
  };
  rerunDownload: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        taskId: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description OK */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["DownloadTask"];
        };
      };
      404: components["responses"]["Error"];
      409: components["responses"]["DownloadConflict"];
      503: components["responses"]["Error"];
      default: components["responses"]["Error"];
    };
  };
  downloadCbz: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        taskId: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description CBZ archive */
      200: {
        headers: {
          "Content-Disposition"?: string;
          [name: string]: unknown;
        };
        content: {
          "application/zip": string;
        };
      };
      400: components["responses"]["Error"];
      404: components["responses"]["Error"];
      409: components["responses"]["DownloadConflict"];
      503: components["responses"]["Error"];
      default: components["responses"]["Error"];
    };
  };
  exportDownloadCbz: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        taskId: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description 有效成品已经就绪 */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["DownloadTask"];
        };
      };
      /** @description 已排队或正在准备 */
      202: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["DownloadTask"];
        };
      };
      400: components["responses"]["Error"];
      404: components["responses"]["Error"];
      409: components["responses"]["DownloadConflict"];
      503: components["responses"]["Error"];
      default: components["responses"]["Error"];
    };
  };
  downloadSourceFile: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        taskId: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description 已完成的原始文件 */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/octet-stream": string;
        };
      };
      404: components["responses"]["Error"];
      409: components["responses"]["Error"];
      default: components["responses"]["Error"];
    };
  };
  downloadNovelFile: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description 已完成的原始文件 */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/octet-stream": string;
        };
      };
      404: components["responses"]["Error"];
      409: components["responses"]["Error"];
      default: components["responses"]["Error"];
    };
  };
  getDownloadSettings: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description OK */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["DownloadSettings"];
        };
      };
    };
  };
  updateDownloadSettings: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["DownloadSettings"];
      };
    };
    responses: {
      /** @description OK */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["DownloadSettings"];
        };
      };
    };
  };
  getCacheStats: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description OK */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["CacheStats"];
        };
      };
    };
  };
  clearImageCache: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description OK */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["CacheStats"];
        };
      };
    };
  };
  pruneImageCache: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description OK */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["CacheStats"];
        };
      };
    };
  };
  getRuntimeCompatibility: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description OK */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": {
            items: components["schemas"]["RuntimeCompatibilityItem"][];
          };
        };
      };
    };
  };
  getRuntimeDiagnostics: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description OK */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["RuntimeDiagnostics"];
        };
      };
    };
  };
  debugSearch: {
    parameters: {
      query?: {
        keyword?: string;
        page?: string;
      };
      header?: never;
      path: {
        sourceKey: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description OK */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["DebugResult"];
        };
      };
    };
  };
  debugComicDetails: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        sourceKey: string;
        comicId: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description OK */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["DebugResult"];
        };
      };
    };
  };
  debugEpisodePages: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        sourceKey: string;
        comicId: string;
        episodeId: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description OK */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["DebugResult"];
        };
      };
    };
  };
  debugImage: {
    parameters: {
      query: {
        imageKey: string;
        comicId?: string;
        episodeId?: string;
      };
      header?: never;
      path: {
        sourceKey: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description OK */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["DebugResult"];
        };
      };
    };
  };
  getSession: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description OK */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["AuthSession"];
        };
      };
      400: components["responses"]["Error"];
      401: components["responses"]["Error"];
      403: components["responses"]["Error"];
      429: components["responses"]["Error"];
    };
  };
  login: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["LoginRequest"];
      };
    };
    responses: {
      /** @description OK */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["AuthSession"];
        };
      };
      400: components["responses"]["Error"];
      401: components["responses"]["Error"];
      403: components["responses"]["Error"];
      429: components["responses"]["Error"];
    };
  };
  logout: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description OK */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["Ok"];
        };
      };
      400: components["responses"]["Error"];
      401: components["responses"]["Error"];
      403: components["responses"]["Error"];
      429: components["responses"]["Error"];
    };
  };
  changePassword: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["ChangePasswordRequest"];
      };
    };
    responses: {
      /** @description OK */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["Ok"];
        };
      };
      400: components["responses"]["Error"];
      401: components["responses"]["Error"];
      403: components["responses"]["Error"];
      429: components["responses"]["Error"];
    };
  };
  listApiTokens: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description OK */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ApiToken"][];
        };
      };
      400: components["responses"]["Error"];
      401: components["responses"]["Error"];
      403: components["responses"]["Error"];
      404: components["responses"]["Error"];
    };
  };
  createApiToken: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["CreateApiTokenRequest"];
      };
    };
    responses: {
      /** @description OK */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["CreateApiTokenResult"];
        };
      };
      400: components["responses"]["Error"];
      401: components["responses"]["Error"];
      403: components["responses"]["Error"];
      404: components["responses"]["Error"];
    };
  };
  revokeApiToken: {
    parameters: {
      query?: never;
      header: {
        "X-CSRF-Token": string;
      };
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description OK */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["Ok"];
        };
      };
      400: components["responses"]["Error"];
      401: components["responses"]["Error"];
      403: components["responses"]["Error"];
      404: components["responses"]["Error"];
    };
  };
  listNovelSources: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description OK */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["NovelState"];
        };
      };
      /** @description Invalid input */
      400: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Not found */
      404: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Operation conflicts with task state */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Unsupported rule or upstream failure */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
    };
  };
  getNovelSourceAccount: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description OK */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["NovelAccount"];
        };
      };
    };
  };
  logoutNovelSource: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description OK */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["NovelAccount"];
        };
      };
    };
  };
  loginNovelSource: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["NovelLoginRequest"];
      };
    };
    responses: {
      /** @description OK */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["NovelAccount"];
        };
      };
      /** @description 登录失败或规则不支持 */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
    };
  };
  importNovelSources: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["NovelImportRequest"];
      };
    };
    responses: {
      /** @description OK */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["NovelImportResult"];
        };
      };
      /** @description Invalid input */
      400: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Not found */
      404: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Operation conflicts with task state */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Unsupported rule or upstream failure */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
    };
  };
  batchNovelSources: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["NovelSourceBatchRequest"];
      };
    };
    responses: {
      /** @description OK */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["NovelState"];
        };
      };
      /** @description Invalid input */
      400: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Source not found */
      404: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Unsupported source */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
    };
  };
  setNovelSourceEnabled: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": {
          enabled: boolean;
        };
      };
    };
    responses: {
      /** @description OK */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["NovelState"];
        };
      };
      /** @description Invalid input */
      400: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Not found */
      404: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Operation conflicts with task state */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Unsupported rule or upstream failure */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
    };
  };
  deleteNovelSource: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description OK */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["NovelState"];
        };
      };
      /** @description Invalid input */
      400: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Not found */
      404: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Operation conflicts with task state */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Unsupported rule or upstream failure */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
    };
  };
  setNovelSourceFavorite: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": {
          favorite: boolean;
        };
      };
    };
    responses: {
      /** @description OK */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["NovelState"];
        };
      };
      404: components["responses"]["Error"];
    };
  };
  getNovelSourceRule: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description OK */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": {
            [key: string]: unknown;
          };
        };
      };
      /** @description Invalid input */
      400: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Not found */
      404: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Operation conflicts with task state */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Unsupported rule or upstream failure */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
    };
  };
  addNovelSubscription: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["NovelSubscriptionRequest"];
      };
    };
    responses: {
      /** @description OK */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["NovelState"];
        };
      };
      /** @description Invalid input */
      400: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Not found */
      404: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Operation conflicts with task state */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Unsupported rule or upstream failure */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
    };
  };
  updateNovelSubscription: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["NovelSubscriptionRequest"];
      };
    };
    responses: {
      /** @description OK */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["NovelState"];
        };
      };
      /** @description Invalid input */
      400: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Not found */
      404: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Operation conflicts with task state */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Unsupported rule or upstream failure */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
    };
  };
  deleteNovelSubscription: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description OK */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["NovelState"];
        };
      };
      /** @description Invalid input */
      400: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Not found */
      404: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Operation conflicts with task state */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Unsupported rule or upstream failure */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
    };
  };
  refreshNovelSubscription: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description OK */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["NovelState"];
        };
      };
      /** @description Invalid input */
      400: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Not found */
      404: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Operation conflicts with task state */
      409: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
      /** @description Unsupported rule or upstream failure */
      422: {
        headers: {
          [name: string]: unknown;
        };
        content?: never;
      };
    };
  };
  searchNovels: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["NovelSearchRequest"];
      };
    };
    responses: {
      /** @description NDJSON stream of start, source and complete events; blank lines are heartbeats */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/x-ndjson": components["schemas"]["NovelSearchEvent"];
        };
      };
      400: components["responses"]["Error"];
      404: components["responses"]["Error"];
      409: components["responses"]["Error"];
      422: components["responses"]["Error"];
      default: components["responses"]["Error"];
    };
  };
  getNovelCatalog: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["NovelCatalogRequest"];
      };
    };
    responses: {
      /** @description OK */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["NovelCatalog"];
        };
      };
      400: components["responses"]["Error"];
      404: components["responses"]["Error"];
      409: components["responses"]["Error"];
      422: components["responses"]["Error"];
      default: components["responses"]["Error"];
    };
  };
  previewNovelChapter: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["NovelPreviewRequest"];
      };
    };
    responses: {
      /** @description OK */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["NovelPreview"];
        };
      };
      400: components["responses"]["Error"];
      404: components["responses"]["Error"];
      422: components["responses"]["Error"];
      default: components["responses"]["Error"];
    };
  };
  listNovelDownloads: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description OK */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["NovelTask"][];
        };
      };
      400: components["responses"]["Error"];
      404: components["responses"]["Error"];
      409: components["responses"]["Error"];
      422: components["responses"]["Error"];
      default: components["responses"]["Error"];
    };
  };
  createNovelDownload: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        "application/json": components["schemas"]["NovelDownloadRequest"];
      };
    };
    responses: {
      /** @description OK */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["NovelTask"];
        };
      };
      400: components["responses"]["Error"];
      404: components["responses"]["Error"];
      409: components["responses"]["Error"];
      422: components["responses"]["Error"];
      default: components["responses"]["Error"];
    };
  };
  pauseNovelDownload: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description OK */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["NovelTask"];
        };
      };
      400: components["responses"]["Error"];
      404: components["responses"]["Error"];
      409: components["responses"]["Error"];
      422: components["responses"]["Error"];
      default: components["responses"]["Error"];
    };
  };
  resumeNovelDownload: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description OK */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["NovelTask"];
        };
      };
      400: components["responses"]["Error"];
      404: components["responses"]["Error"];
      409: components["responses"]["Error"];
      422: components["responses"]["Error"];
      default: components["responses"]["Error"];
    };
  };
  cancelNovelDownload: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description OK */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["NovelTask"];
        };
      };
      400: components["responses"]["Error"];
      404: components["responses"]["Error"];
      409: components["responses"]["Error"];
      422: components["responses"]["Error"];
      default: components["responses"]["Error"];
    };
  };
  getNovelDownload: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description 当前任务快照 */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["NovelTask"];
        };
      };
      400: components["responses"]["Error"];
      404: components["responses"]["Error"];
      default: components["responses"]["Error"];
    };
  };
  deleteNovelDownload: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description OK */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["NovelTask"];
        };
      };
      400: components["responses"]["Error"];
      404: components["responses"]["Error"];
      409: components["responses"]["Error"];
      422: components["responses"]["Error"];
      default: components["responses"]["Error"];
    };
  };
  exportNovelEpub: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description OK */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/epub+zip": string;
        };
      };
      400: components["responses"]["Error"];
      404: components["responses"]["Error"];
      409: components["responses"]["Error"];
      422: components["responses"]["Error"];
      default: components["responses"]["Error"];
    };
  };
  exportNovelTxt: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description OK */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "text/plain; charset=utf-8": string;
        };
      };
      400: components["responses"]["Error"];
      404: components["responses"]["Error"];
      409: components["responses"]["Error"];
      422: components["responses"]["Error"];
    };
  };
}
