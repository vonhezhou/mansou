// Generated from openapi.yaml. Do not edit.
export const openApiDocument = {
  openapi: "3.1.0",
  info: {
    title: "Mansou API",
    version: "0.1.0",
    description:
      "Mansou HTTP API. Authentication is required unless explicitly disabled by AUTH_MODE=none. Browser mutations require Origin and X-CSRF-Token; API tokens use Authorization. SSE emits downloads snapshots and auth-expired before closing on credential expiry/revocation.",
  },
  servers: [{ url: "/" }],
  security: [{ sessionAuth: [] }, { bearerAuth: [] }],
  paths: {
    "/health": {
      get: {
        operationId: "getHealthLegacy",
        tags: ["system"],
        summary: "Health check",
        security: [],
        responses: {
          "200": {
            description: "OK",
            content: { "application/json": { schema: { $ref: "#/components/schemas/Health" } } },
          },
        },
      },
    },
    "/api/v1/health": {
      get: {
        operationId: "getHealth",
        tags: ["system"],
        summary: "Health check",
        security: [],
        responses: {
          "200": {
            description: "OK",
            content: { "application/json": { schema: { $ref: "#/components/schemas/Health" } } },
          },
        },
      },
    },
    "/api/v1/openapi.json": {
      get: {
        operationId: "getOpenApi",
        tags: ["system"],
        summary: "OpenAPI document",
        responses: {
          "200": {
            description: "OK",
            content: {
              "application/json": { schema: { type: "object", additionalProperties: true } },
            },
          },
        },
      },
    },
    "/api/v1/source-repository": {
      get: {
        operationId: "getSourceRepository",
        tags: ["sourceRepository"],
        summary: "List repository sources",
        responses: {
          "200": {
            description: "OK",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/SourceRepository" } },
            },
          },
        },
      },
      post: {
        operationId: "createSourceRepository",
        tags: ["sourceRepository"],
        summary: "Add a subscription and validate its source index",
        requestBody: {
          required: true,
          content: {
            "application/json": { schema: { $ref: "#/components/schemas/SubscriptionSettings" } },
          },
        },
        responses: {
          "200": {
            description: "OK",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/SourceRepository" } },
            },
          },
        },
      },
    },
    "/api/v1/source-repository/{id}": {
      put: {
        operationId: "updateSourceRepository",
        tags: ["sourceRepository"],
        summary: "Update a subscription without changing its ID",
        parameters: [{ in: "path", name: "id", required: true, schema: { type: "string" } }],
        requestBody: {
          required: true,
          content: {
            "application/json": { schema: { $ref: "#/components/schemas/SubscriptionSettings" } },
          },
        },
        responses: {
          "200": {
            description: "OK",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/SourceRepository" } },
            },
          },
        },
      },
      delete: {
        operationId: "deleteSourceRepository",
        tags: ["sourceRepository"],
        summary: "Remove a subscription without uninstalling sources",
        parameters: [{ in: "path", name: "id", required: true, schema: { type: "string" } }],
        responses: {
          "200": {
            description: "OK",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/SourceRepository" } },
            },
          },
        },
      },
    },
    "/api/v1/source-repository/{id}/refresh": {
      post: {
        operationId: "refreshSourceSubscription",
        tags: ["sourceRepository"],
        summary: "Refresh only one enabled comic subscription",
        description:
          "Does not install or update plugins. Other subscriptions remain unchanged. Upstream failure returns 200 with the target subscription error set, retaining its cached sources and previous updatedAt. Explicit retry only fetches the same subscription. Success clears its previous error.",
        parameters: [
          {
            in: "path",
            name: "id",
            required: true,
            schema: { type: "string", minLength: 1, maxLength: 200 },
          },
        ],
        responses: {
          "200": {
            description: "Repository state including the target refresh result",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/SourceRepository" } },
            },
          },
          "400": {
            description: "Invalid ID or disabled subscription (VALIDATION_ERROR)",
            content: { "application/json": { schema: { $ref: "#/components/schemas/ApiError" } } },
          },
          "404": {
            description: "Subscription missing or removed (SOURCE_NOT_FOUND)",
            content: { "application/json": { schema: { $ref: "#/components/schemas/ApiError" } } },
          },
        },
      },
    },
    "/api/v1/source-repository/reset": {
      post: {
        operationId: "resetSourceRepository",
        tags: ["sourceRepository"],
        summary: "Restore server default subscription and refresh sources",
        responses: {
          "200": {
            description: "OK",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/SourceRepository" } },
            },
          },
        },
      },
    },
    "/api/v1/source-repository/refresh": {
      post: {
        operationId: "refreshSourceRepository",
        tags: ["sourceRepository"],
        summary: "Refresh repository index",
        responses: {
          "200": {
            description: "OK",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    sources: {
                      type: "array",
                      items: { $ref: "#/components/schemas/RepositorySource" },
                    },
                  },
                  required: ["sources"],
                },
              },
            },
          },
        },
      },
    },
    "/api/v1/sources": {
      get: {
        operationId: "listSources",
        tags: ["sources"],
        summary: "List installed sources",
        responses: {
          "200": {
            description: "OK",
            content: {
              "application/json": {
                schema: { type: "array", items: { $ref: "#/components/schemas/SourceSummary" } },
              },
            },
          },
        },
      },
    },
    "/api/v1/sources/available": {
      get: {
        operationId: "listAvailableSources",
        tags: ["sources"],
        summary: "List available repository sources",
        responses: {
          "200": {
            description: "OK",
            content: {
              "application/json": {
                schema: { type: "array", items: { $ref: "#/components/schemas/RepositorySource" } },
              },
            },
          },
        },
      },
    },
    "/api/v1/sources/installed": {
      get: {
        operationId: "listInstalledSources",
        tags: ["sources"],
        summary: "List installed sources",
        responses: {
          "200": {
            description: "OK",
            content: {
              "application/json": {
                schema: { type: "array", items: { $ref: "#/components/schemas/SourceSummary" } },
              },
            },
          },
        },
      },
    },
    "/api/v1/sources/metadata": {
      get: {
        operationId: "listSourceMetadata",
        tags: ["sources"],
        summary: "List persisted source metadata",
        responses: {
          "200": {
            description: "OK",
            content: {
              "application/json": {
                schema: { type: "array", items: { $ref: "#/components/schemas/SourceMetadata" } },
              },
            },
          },
        },
      },
    },
    "/api/v1/sources/install": {
      post: {
        operationId: "installSource",
        tags: ["sources"],
        summary: "Install source",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: { source: { type: "string" } },
                required: ["source"],
              },
            },
          },
        },
        responses: {
          "200": {
            description: "OK",
            content: {
              "application/json": { schema: { type: "object", additionalProperties: true } },
            },
          },
          "400": { $ref: "#/components/responses/Error" },
        },
      },
    },
    "/api/v1/sources/batch": {
      post: {
        operationId: "batchSources",
        tags: ["sources"],
        summary: "批量安装、启用、停用或卸载漫画源，逐项返回结果",
        description:
          "安装使用 installId 或源 key，其他操作使用已安装源 key。设置 Accept 为 application/x-ndjson 可逐项接收真实安装阶段、结果及完成事件；连接断开后已开始的安装继续执行。默认返回 JSON 汇总。单批最多四项并行下载，激活与落库串行提交。",
        requestBody: {
          required: true,
          content: {
            "application/json": { schema: { $ref: "#/components/schemas/SourceBatchRequest" } },
          },
        },
        responses: {
          "200": {
            description:
              "部分失败不影响其他源；流式响应每行一个事件，空行为心跳，complete 表示整批结束",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/SourceBatchResult" } },
              "application/x-ndjson": { schema: { $ref: "#/components/schemas/SourceBatchEvent" } },
            },
          },
          "400": { $ref: "#/components/responses/Error" },
        },
      },
    },
    "/api/v1/sources/reload": {
      post: {
        operationId: "reloadSources",
        tags: ["sources"],
        summary: "Reload installed source scripts",
        responses: {
          "200": {
            description: "OK",
            content: {
              "application/json": { schema: { type: "object", additionalProperties: true } },
            },
          },
        },
      },
    },
    "/api/v1/sources/{sourceKey}": {
      get: {
        operationId: "getSource",
        tags: ["sources"],
        summary: "Get source",
        parameters: [{ name: "sourceKey", in: "path", required: true, schema: { type: "string" } }],
        responses: {
          "200": {
            description: "OK",
            content: {
              "application/json": {
                schema: {
                  anyOf: [{ $ref: "#/components/schemas/SourceSummary" }, { type: "null" }],
                },
              },
            },
          },
        },
      },
      delete: {
        operationId: "uninstallSource",
        tags: ["sources"],
        summary: "Uninstall source and clear its configuration, retaining downloads",
        parameters: [{ name: "sourceKey", in: "path", required: true, schema: { type: "string" } }],
        responses: {
          "200": {
            description: "OK",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["ok"],
                  properties: { ok: { type: "boolean" } },
                },
              },
            },
          },
          "404": { $ref: "#/components/responses/Error" },
          "409": { $ref: "#/components/responses/Error" },
        },
      },
    },
    "/api/v1/sources/{sourceKey}/favorite": {
      put: {
        operationId: "setSourceFavorite",
        tags: ["sources"],
        parameters: [{ name: "sourceKey", in: "path", required: true, schema: { type: "string" } }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: { favorite: { type: "boolean" } },
                required: ["favorite"],
              },
            },
          },
        },
        responses: {
          "200": {
            description: "OK",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/SourceMetadata" } },
            },
          },
          "404": { $ref: "#/components/responses/Error" },
        },
      },
    },
    "/api/v1/sources/{sourceKey}/enabled": {
      put: {
        operationId: "setSourceEnabled",
        tags: ["sources"],
        parameters: [{ name: "sourceKey", in: "path", required: true, schema: { type: "string" } }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: { enabled: { type: "boolean" } },
                required: ["enabled"],
              },
            },
          },
        },
        responses: {
          "200": {
            description: "OK",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/SourceMetadata" } },
            },
          },
          "404": { $ref: "#/components/responses/Error" },
        },
      },
    },
    "/api/v1/sources/{sourceKey}/search-options": {
      get: {
        operationId: "getSourceSearchOptions",
        tags: ["sources"],
        parameters: [{ name: "sourceKey", in: "path", required: true, schema: { type: "string" } }],
        responses: {
          "200": {
            description: "OK",
            content: {
              "application/json": {
                schema: { type: "array", items: { type: "object", additionalProperties: true } },
              },
            },
          },
        },
      },
    },
    "/api/v1/sources/{sourceKey}/search-recommendations": {
      get: {
        operationId: "getSourceSearchRecommendations",
        tags: ["sources"],
        description:
          "按源返回可填写到搜索框的推荐词；不支持或无普通搜索词时返回空数组。保留源分组顺序，不代表全站热度排名。",
        parameters: [{ name: "sourceKey", in: "path", required: true, schema: { type: "string" } }],
        responses: {
          "200": {
            description: "OK",
            content: {
              "application/json": {
                schema: {
                  type: "array",
                  items: { $ref: "#/components/schemas/SearchRecommendationGroup" },
                },
              },
            },
          },
          default: { $ref: "#/components/responses/Error" },
        },
      },
    },
    "/api/v1/sources/{sourceKey}/settings": {
      get: {
        operationId: "getSourceSettings",
        tags: ["sources"],
        parameters: [{ name: "sourceKey", in: "path", required: true, schema: { type: "string" } }],
        responses: {
          "200": {
            description: "OK",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/SourceSettings" } },
            },
          },
        },
      },
      put: {
        operationId: "updateSourceSettings",
        tags: ["sources"],
        parameters: [{ name: "sourceKey", in: "path", required: true, schema: { type: "string" } }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: { values: { type: "object", additionalProperties: true } },
                required: ["values"],
              },
            },
          },
        },
        responses: {
          "200": {
            description: "OK",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/SourceSettings" } },
            },
          },
        },
      },
      delete: {
        operationId: "clearSourceSettings",
        tags: ["sources"],
        parameters: [{ name: "sourceKey", in: "path", required: true, schema: { type: "string" } }],
        responses: {
          "200": {
            description: "OK",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/SourceSettings" } },
            },
          },
        },
      },
    },
    "/api/v1/sources/{sourceKey}/auth": {
      get: {
        operationId: "getSourceAuth",
        tags: ["sources"],
        parameters: [{ name: "sourceKey", in: "path", required: true, schema: { type: "string" } }],
        responses: {
          "200": {
            description: "OK",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/SourceAuth" } },
            },
          },
          "400": { description: "Invalid input or unsupported source capability" },
          "422": { description: "Source login failed" },
        },
      },
    },
    "/api/v1/sources/{sourceKey}/auth/login": {
      post: {
        operationId: "loginSource",
        tags: ["sources"],
        parameters: [{ name: "sourceKey", in: "path", required: true, schema: { type: "string" } }],
        requestBody: {
          required: true,
          content: { "application/json": { schema: { $ref: "#/components/schemas/SourceLogin" } } },
        },
        responses: {
          "200": {
            description: "OK",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/SourceAuth" } },
            },
          },
          "400": { description: "Invalid input or unsupported source capability" },
          "422": { description: "Source login failed" },
        },
      },
    },
    "/api/v1/sources/{sourceKey}/auth/logout": {
      post: {
        operationId: "logoutSource",
        tags: ["sources"],
        parameters: [{ name: "sourceKey", in: "path", required: true, schema: { type: "string" } }],
        responses: {
          "200": {
            description: "OK",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/SourceAuth" } },
            },
          },
          "400": { description: "Invalid input or unsupported source capability" },
          "422": { description: "Source login failed" },
        },
      },
    },
    "/api/v1/sources/{sourceKey}/settings/{settingKey}/invoke": {
      post: {
        operationId: "invokeSourceSetting",
        tags: ["sources"],
        parameters: [
          { name: "sourceKey", in: "path", required: true, schema: { type: "string" } },
          { name: "settingKey", in: "path", required: true, schema: { type: "string" } },
        ],
        responses: {
          "200": {
            description: "OK",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/SourceSettingsActionResult" },
              },
            },
          },
          "400": { description: "Invalid input or unsupported source capability" },
          "422": { description: "Source login failed" },
        },
      },
    },
    "/api/v1/sources/{sourceKey}/settings/dialogs/{dialogId}/respond": {
      post: {
        operationId: "respondToSourceDialog",
        tags: ["sources"],
        parameters: [
          { name: "sourceKey", in: "path", required: true, schema: { type: "string" } },
          {
            name: "dialogId",
            in: "path",
            required: true,
            schema: { type: "string", format: "uuid" },
          },
        ],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["buttonIndex"],
                properties: { buttonIndex: { type: ["integer", "null"], minimum: 0 } },
              },
            },
          },
        },
        responses: {
          "200": {
            description: "OK",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/SourceSettingsActionResult" },
              },
            },
          },
          "400": { $ref: "#/components/responses/Error" },
          "409": { $ref: "#/components/responses/Error" },
        },
      },
    },
    "/api/v1/sources/{sourceKey}/cookies": {
      get: {
        operationId: "listSourceCookies",
        tags: ["sources"],
        parameters: [{ name: "sourceKey", in: "path", required: true, schema: { type: "string" } }],
        responses: {
          "200": {
            description: "OK",
            content: {
              "application/json": {
                schema: { type: "array", items: { type: "object", additionalProperties: true } },
              },
            },
          },
        },
      },
      put: {
        operationId: "importSourceCookies",
        tags: ["sources"],
        parameters: [{ name: "sourceKey", in: "path", required: true, schema: { type: "string" } }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  url: { type: "string", format: "uri" },
                  cookies: {
                    type: "array",
                    items: {
                      anyOf: [{ type: "string" }, { type: "object", additionalProperties: true }],
                    },
                  },
                  text: { type: "string" },
                },
                required: ["url"],
              },
            },
          },
        },
        responses: {
          "200": {
            description: "OK",
            content: {
              "application/json": {
                schema: { type: "array", items: { type: "object", additionalProperties: true } },
              },
            },
          },
        },
      },
      delete: {
        operationId: "clearSourceCookies",
        tags: ["sources"],
        parameters: [{ name: "sourceKey", in: "path", required: true, schema: { type: "string" } }],
        responses: {
          "200": {
            description: "OK",
            content: { "application/json": { schema: { $ref: "#/components/schemas/Ok" } } },
          },
        },
      },
    },
    "/api/v1/sources/speed": {
      post: {
        operationId: "measureSourceSpeed",
        summary: "使用实际首页搜索测速，按行返回进度，不返回作品或保存关键词",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                additionalProperties: false,
                required: ["kind", "sourceKeys", "keyword"],
                properties: {
                  kind: { type: "string", enum: ["comic", "novel"] },
                  sourceKeys: {
                    type: "array",
                    minItems: 1,
                    maxItems: 2000,
                    items: { type: "string", minLength: 1, maxLength: 500 },
                  },
                  keyword: { type: "string", minLength: 1, maxLength: 100 },
                },
              },
            },
          },
        },
        responses: {
          "200": {
            description: "每行一个事件，忽略空白心跳行",
            content: {
              "application/x-ndjson": { schema: { $ref: "#/components/schemas/SourceSpeedEvent" } },
            },
          },
          default: { $ref: "#/components/responses/Error" },
        },
      },
    },
    "/api/v1/settings/source-speed": {
      get: {
        operationId: "getSourceSpeedSettings",
        responses: {
          "200": {
            description: "实例级自动测速开关和当日预算",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/SourceSpeedSettings" } },
            },
          },
          default: { $ref: "#/components/responses/Error" },
        },
      },
      put: {
        operationId: "setSourceSpeedSettings",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                additionalProperties: false,
                required: ["enabled"],
                properties: { enabled: { type: "boolean", default: false } },
              },
            },
          },
        },
        responses: {
          "200": {
            description: "更新后的实例级自动测速设置",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/SourceSpeedSettings" } },
            },
          },
          default: { $ref: "#/components/responses/Error" },
        },
      },
    },
    "/api/v1/search/plan": {
      post: {
        operationId: "planComicSearch",
        summary: "按质量排序，追加最多一个到期探测；执行时重新原子校验额度",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["sourceKeys"],
                properties: {
                  sourceKeys: {
                    type: "array",
                    maxItems: 2000,
                    items: { type: "string", minLength: 1 },
                  },
                  includeIsolated: { type: "boolean", default: false },
                  preferences: {
                    type: "object",
                    additionalProperties: { type: "number", minimum: 0, maximum: 10 },
                  },
                },
              },
            },
          },
        },
        responses: {
          "200": {
            description: "执行顺序与冷却跳过记录",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/SearchPlan" } },
            },
          },
          default: { $ref: "#/components/responses/Error" },
        },
      },
    },
    "/api/v1/search/stream": {
      post: {
        operationId: "streamComicSearch",
        summary: "漫画聚合搜索，按行返回开始、逐源结果及结束事件",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["sourceKeys", "keyword"],
                properties: {
                  keyword: { type: "string", minLength: 1 },
                  sourceKeys: {
                    type: "array",
                    minItems: 1,
                    maxItems: 2000,
                    items: { type: "string", minLength: 1 },
                  },
                  includeIsolated: { type: "boolean", default: false },
                  preferences: {
                    type: "object",
                    additionalProperties: { type: "number", minimum: 0, maximum: 10 },
                  },
                },
              },
            },
          },
        },
        responses: {
          "200": {
            description: "每行一个搜索事件，忽略空行",
            content: {
              "application/x-ndjson": { schema: { $ref: "#/components/schemas/ComicSearchEvent" } },
            },
          },
          default: { $ref: "#/components/responses/Error" },
        },
      },
    },
    "/api/v1/search": {
      get: {
        operationId: "aggregatedSearch",
        tags: ["search"],
        parameters: [
          { name: "keyword", in: "query", required: true, schema: { type: "string" } },
          { name: "sources", in: "query", required: false, schema: { type: "string" } },
        ],
        responses: {
          "200": {
            description: "OK",
            content: {
              "application/json": {
                schema: {
                  type: "array",
                  items: { $ref: "#/components/schemas/AggregatedSearchItem" },
                },
              },
            },
          },
          "400": { $ref: "#/components/responses/Error" },
          default: { $ref: "#/components/responses/Error" },
        },
      },
    },
    "/api/v1/search/{sourceKey}": {
      get: {
        operationId: "searchSource",
        tags: ["search"],
        description:
          "普通调用默认遵守隔离门禁。probe 仅允许到期源的一页受控探测；manual 为用户显式重试，仍受启停、互斥和上游限流约束。门禁或占用冲突返回 409，不计源失败。",
        parameters: [
          {
            name: "intent",
            in: "query",
            schema: { type: "string", enum: ["normal", "probe", "manual"], default: "normal" },
          },
          { name: "sourceKey", in: "path", required: true, schema: { type: "string" } },
          { name: "keyword", in: "query", required: true, schema: { type: "string" } },
          { name: "page", in: "query", required: false, schema: { type: "string" } },
          { name: "next", in: "query", required: false, schema: { type: "string" } },
          { name: "options", in: "query", required: false, schema: { type: "string" } },
        ],
        responses: {
          "200": {
            description: "OK",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/SearchResult" } },
            },
          },
          "400": { $ref: "#/components/responses/Error" },
          default: { $ref: "#/components/responses/Error" },
        },
      },
    },
    "/api/v1/comics/{sourceKey}/{comicId}": {
      get: {
        operationId: "getComicDetails",
        tags: ["comics"],
        parameters: [
          { name: "sourceKey", in: "path", required: true, schema: { type: "string" } },
          { name: "comicId", in: "path", required: true, schema: { type: "string" } },
        ],
        responses: {
          "200": {
            description: "OK",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/ComicDetails" } },
            },
          },
          default: { $ref: "#/components/responses/Error" },
        },
      },
    },
    "/api/v1/comics/{sourceKey}/detail": {
      get: {
        operationId: "getComicDetailsByQuery",
        tags: ["comics"],
        parameters: [
          { name: "sourceKey", in: "path", required: true, schema: { type: "string" } },
          { name: "comicId", in: "query", required: true, schema: { type: "string" } },
        ],
        responses: {
          "200": {
            description: "OK",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/ComicDetails" } },
            },
          },
          default: { $ref: "#/components/responses/Error" },
        },
      },
    },
    "/api/v1/comics/{sourceKey}/{comicId}/episodes/{episodeId}/pages": {
      get: {
        operationId: "getEpisodePages",
        tags: ["comics"],
        parameters: [
          { name: "sourceKey", in: "path", required: true, schema: { type: "string" } },
          { name: "comicId", in: "path", required: true, schema: { type: "string" } },
          { name: "episodeId", in: "path", required: true, schema: { type: "string" } },
        ],
        responses: {
          "200": {
            description: "OK",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/EpisodePages" } },
            },
          },
          default: { $ref: "#/components/responses/Error" },
        },
      },
    },
    "/api/v1/comics/{sourceKey}/pages": {
      get: {
        operationId: "getEpisodePagesByQuery",
        tags: ["comics"],
        parameters: [
          { name: "sourceKey", in: "path", required: true, schema: { type: "string" } },
          { name: "comicId", in: "query", required: true, schema: { type: "string" } },
          { name: "episodeId", in: "query", required: true, schema: { type: "string" } },
        ],
        responses: {
          "200": {
            description: "OK",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/EpisodePages" } },
            },
          },
          default: { $ref: "#/components/responses/Error" },
        },
      },
    },
    "/api/v1/image": {
      get: {
        operationId: "getImage",
        tags: ["images"],
        parameters: [
          { name: "sourceKey", in: "query", required: true, schema: { type: "string" } },
          { name: "imageKey", in: "query", required: true, schema: { type: "string" } },
          { name: "comicId", in: "query", required: false, schema: { type: "string" } },
          { name: "episodeId", in: "query", required: false, schema: { type: "string" } },
          { name: "thumbnail", in: "query", schema: { type: "boolean" } },
        ],
        responses: {
          "200": {
            description: "Image bytes",
            content: {
              "image/*": { schema: { type: "string", format: "binary" } },
              "application/octet-stream": { schema: { type: "string", format: "binary" } },
            },
          },
        },
      },
    },
    "/api/v1/downloads": {
      get: {
        operationId: "listDownloads",
        tags: ["downloads"],
        responses: {
          "200": {
            description: "OK",
            content: {
              "application/json": {
                schema: { type: "array", items: { $ref: "#/components/schemas/DownloadTask" } },
              },
            },
          },
          default: { $ref: "#/components/responses/Error" },
        },
      },
      post: {
        operationId: "createDownload",
        tags: ["downloads"],
        requestBody: {
          required: true,
          content: {
            "application/json": { schema: { $ref: "#/components/schemas/CreateDownloadRequest" } },
          },
        },
        responses: {
          "200": {
            description: "OK",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/DownloadTask" } },
            },
          },
          "409": { $ref: "#/components/responses/DownloadConflict" },
          "503": { $ref: "#/components/responses/Error" },
          default: { $ref: "#/components/responses/Error" },
        },
      },
    },
    "/api/v1/downloads/events": {
      get: {
        operationId: "subscribeDownloads",
        tags: ["downloads"],
        parameters: [],
        responses: {
          "200": { description: "Server-sent events stream" },
          default: { $ref: "#/components/responses/Error" },
        },
      },
    },
    "/api/v1/downloads/{taskId}": {
      get: {
        operationId: "getDownload",
        tags: ["downloads"],
        parameters: [{ name: "taskId", in: "path", required: true, schema: { type: "string" } }],
        responses: {
          "200": {
            description: "OK",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/DownloadTask" } },
            },
          },
          "404": { $ref: "#/components/responses/Error" },
          default: { $ref: "#/components/responses/Error" },
        },
      },
      delete: {
        operationId: "deleteDownload",
        tags: ["downloads"],
        parameters: [
          { name: "taskId", in: "path", required: true, schema: { type: "string" } },
          { name: "files", in: "query", schema: { type: "boolean" } },
        ],
        responses: {
          "200": {
            description: "OK",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/DownloadTask" } },
            },
          },
          "404": { $ref: "#/components/responses/Error" },
          "503": { $ref: "#/components/responses/Error" },
          default: { $ref: "#/components/responses/Error" },
        },
      },
    },
    "/api/v1/downloads/{taskId}/items": {
      get: {
        operationId: "listDownloadItems",
        tags: ["downloads"],
        parameters: [{ name: "taskId", in: "path", required: true, schema: { type: "string" } }],
        responses: {
          "200": {
            description: "OK",
            content: {
              "application/json": {
                schema: { type: "array", items: { $ref: "#/components/schemas/DownloadItem" } },
              },
            },
          },
          "404": { $ref: "#/components/responses/Error" },
          default: { $ref: "#/components/responses/Error" },
        },
      },
    },
    "/api/v1/downloads/{taskId}/items/page": {
      get: {
        operationId: "listDownloadItemsPage",
        tags: ["downloads"],
        parameters: [
          { name: "taskId", in: "path", required: true, schema: { type: "string" } },
          { name: "offset", in: "query", schema: { type: "integer", minimum: 0, default: 0 } },
          {
            name: "limit",
            in: "query",
            schema: { type: "integer", minimum: 1, maximum: 200, default: 100 },
          },
          { name: "failedOnly", in: "query", schema: { type: "boolean", default: false } },
        ],
        responses: {
          "200": {
            description: "Paginated image records, ordered by record id.",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/DownloadItemsPage" } },
            },
          },
          "400": { $ref: "#/components/responses/Error" },
          "404": { $ref: "#/components/responses/Error" },
          default: { $ref: "#/components/responses/Error" },
        },
      },
    },
    "/api/v1/downloads/{taskId}/items/retry": {
      post: {
        operationId: "retryDownloadImage",
        tags: ["downloads"],
        parameters: [{ name: "taskId", in: "path", required: true, schema: { type: "string" } }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: { imageKey: { type: "string" } },
                required: ["imageKey"],
              },
            },
          },
        },
        responses: {
          "200": {
            description: "OK",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    task: { $ref: "#/components/schemas/DownloadTask" },
                    item: { $ref: "#/components/schemas/DownloadItem" },
                  },
                  required: ["task", "item"],
                },
              },
            },
          },
          "404": { $ref: "#/components/responses/Error" },
          "409": { $ref: "#/components/responses/DownloadConflict" },
          "503": { $ref: "#/components/responses/Error" },
          default: { $ref: "#/components/responses/Error" },
        },
      },
    },
    "/api/v1/downloads/{taskId}/items/retry-failed": {
      post: {
        operationId: "retryFailedDownloadImages",
        tags: ["downloads"],
        parameters: [{ name: "taskId", in: "path", required: true, schema: { type: "string" } }],
        responses: {
          "200": {
            description: "OK",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/RetryFailedDownloadImagesResult" },
              },
            },
          },
          "404": { $ref: "#/components/responses/Error" },
          "409": { $ref: "#/components/responses/DownloadConflict" },
          "503": { $ref: "#/components/responses/Error" },
          default: { $ref: "#/components/responses/Error" },
        },
      },
    },
    "/api/v1/downloads/{taskId}/cancel": {
      post: {
        operationId: "cancelDownload",
        summary: "取消内容下载或排队、准备中的 CBZ",
        description:
          "内容下载取消后 status 为 cancelled。已完成内容的 CBZ 取消后任务仍为 completed，成品变为 failed；就绪成品不撤销。响应确认取消意图，调度槽位等待在途读取关闭才释放。",
        tags: ["downloads"],
        parameters: [{ name: "taskId", in: "path", required: true, schema: { type: "string" } }],
        responses: {
          "200": {
            description: "OK",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/DownloadTask" } },
            },
          },
          "404": { $ref: "#/components/responses/Error" },
          "409": { $ref: "#/components/responses/DownloadConflict" },
          "503": { $ref: "#/components/responses/Error" },
          default: { $ref: "#/components/responses/Error" },
        },
      },
    },
    "/api/v1/downloads/{taskId}/pause": {
      post: {
        operationId: "pauseDownload",
        summary: "暂停排队或运行中的内容下载",
        description: "不暂停已完成内容的 CBZ 准备；停止打包使用 cancel。",
        tags: ["downloads"],
        parameters: [{ name: "taskId", in: "path", required: true, schema: { type: "string" } }],
        responses: {
          "200": {
            description: "OK",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/DownloadTask" } },
            },
          },
          "404": { $ref: "#/components/responses/Error" },
          "409": { $ref: "#/components/responses/DownloadConflict" },
          "503": { $ref: "#/components/responses/Error" },
          default: { $ref: "#/components/responses/Error" },
        },
      },
    },
    "/api/v1/downloads/{taskId}/resume": {
      post: {
        operationId: "resumeDownload",
        summary: "继续暂停或失败的内容下载",
        description: "不重启失败的 CBZ 准备；重新准备使用 POST cbz。",
        tags: ["downloads"],
        parameters: [{ name: "taskId", in: "path", required: true, schema: { type: "string" } }],
        responses: {
          "200": {
            description: "OK",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/DownloadTask" } },
            },
          },
          "404": { $ref: "#/components/responses/Error" },
          "409": { $ref: "#/components/responses/DownloadConflict" },
          "503": { $ref: "#/components/responses/Error" },
          default: { $ref: "#/components/responses/Error" },
        },
      },
    },
    "/api/v1/downloads/{taskId}/rerun": {
      post: {
        operationId: "rerunDownload",
        tags: ["downloads"],
        parameters: [{ name: "taskId", in: "path", required: true, schema: { type: "string" } }],
        responses: {
          "200": {
            description: "OK",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/DownloadTask" } },
            },
          },
          "404": { $ref: "#/components/responses/Error" },
          "409": { $ref: "#/components/responses/DownloadConflict" },
          "503": { $ref: "#/components/responses/Error" },
          default: { $ref: "#/components/responses/Error" },
        },
      },
    },
    "/api/v1/downloads/{taskId}/cbz": {
      post: {
        operationId: "exportDownloadCbz",
        tags: ["downloads"],
        summary: "异步准备 CBZ，重复提交复用排队、准备中或有效成品",
        description:
          "内容下载必须已完成。通过单任务查询或 SSE 等待 artifacts 中的 cbz 就绪。共享图片仍在下载或重试时会异步失败，应等写入完成后重新准备。失败后可再次 POST；请求与断开不控制后台任务生命周期。",
        parameters: [{ in: "path", name: "taskId", required: true, schema: { type: "string" } }],
        responses: {
          "200": {
            description: "有效成品已经就绪",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/DownloadTask" } },
            },
          },
          "202": {
            description: "已排队或正在准备",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/DownloadTask" } },
            },
          },
          "400": { $ref: "#/components/responses/Error" },
          "404": { $ref: "#/components/responses/Error" },
          "409": { $ref: "#/components/responses/DownloadConflict" },
          "503": { $ref: "#/components/responses/Error" },
          default: { $ref: "#/components/responses/Error" },
        },
      },
      get: {
        operationId: "downloadCbz",
        tags: ["downloads"],
        summary: "传输已就绪 CBZ，不启动打包",
        parameters: [{ in: "path", name: "taskId", required: true, schema: { type: "string" } }],
        responses: {
          "200": {
            description: "CBZ archive",
            headers: { "Content-Disposition": { schema: { type: "string" } } },
            content: { "application/zip": { schema: { type: "string", format: "binary" } } },
          },
          "400": { $ref: "#/components/responses/Error" },
          "404": { $ref: "#/components/responses/Error" },
          "409": { $ref: "#/components/responses/DownloadConflict" },
          "503": { $ref: "#/components/responses/Error" },
          default: { $ref: "#/components/responses/Error" },
        },
      },
    },
    "/api/v1/downloads/{taskId}/file": {
      get: {
        operationId: "downloadSourceFile",
        tags: ["downloads"],
        summary: "下载数据源提供的原始文件",
        parameters: [{ in: "path", name: "taskId", required: true, schema: { type: "string" } }],
        responses: {
          "200": {
            description: "已完成的原始文件",
            content: {
              "application/octet-stream": { schema: { type: "string", format: "binary" } },
            },
          },
          "404": { $ref: "#/components/responses/Error" },
          "409": { $ref: "#/components/responses/Error" },
          default: { $ref: "#/components/responses/Error" },
        },
      },
    },
    "/api/v1/novels/downloads/{id}/file": {
      get: {
        operationId: "downloadNovelFile",
        tags: ["downloads"],
        summary: "下载数据源提供的原始文件",
        parameters: [{ in: "path", name: "id", required: true, schema: { type: "string" } }],
        responses: {
          "200": {
            description: "已完成的原始文件",
            content: {
              "application/octet-stream": { schema: { type: "string", format: "binary" } },
            },
          },
          "404": { $ref: "#/components/responses/Error" },
          "409": { $ref: "#/components/responses/Error" },
          default: { $ref: "#/components/responses/Error" },
        },
      },
    },
    "/api/v1/settings/downloads": {
      get: {
        operationId: "getDownloadSettings",
        tags: ["settings"],
        responses: {
          "200": {
            description: "OK",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/DownloadSettings" } },
            },
          },
        },
      },
      put: {
        operationId: "updateDownloadSettings",
        tags: ["settings"],
        requestBody: {
          required: true,
          content: {
            "application/json": { schema: { $ref: "#/components/schemas/DownloadSettings" } },
          },
        },
        responses: {
          "200": {
            description: "OK",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/DownloadSettings" } },
            },
          },
        },
      },
    },
    "/api/v1/settings/cache": {
      get: {
        operationId: "getCacheStats",
        tags: ["settings"],
        responses: {
          "200": {
            description: "OK",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/CacheStats" } },
            },
          },
        },
      },
    },
    "/api/v1/settings/cache/images": {
      delete: {
        operationId: "clearImageCache",
        tags: ["settings"],
        responses: {
          "200": {
            description: "OK",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/CacheStats" } },
            },
          },
        },
      },
    },
    "/api/v1/settings/cache/images/prune": {
      post: {
        operationId: "pruneImageCache",
        tags: ["settings"],
        responses: {
          "200": {
            description: "OK",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/CacheStats" } },
            },
          },
        },
      },
    },
    "/api/v1/debug/runtime/compatibility": {
      get: {
        operationId: "getRuntimeCompatibility",
        tags: ["debug"],
        responses: {
          "200": {
            description: "OK",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    items: {
                      type: "array",
                      items: { $ref: "#/components/schemas/RuntimeCompatibilityItem" },
                    },
                  },
                  required: ["items"],
                },
              },
            },
          },
        },
      },
    },
    "/api/v1/debug/runtime/diagnostics": {
      get: {
        operationId: "getRuntimeDiagnostics",
        tags: ["debug"],
        responses: {
          "200": {
            description: "OK",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/RuntimeDiagnostics" } },
            },
          },
        },
      },
    },
    "/api/v1/debug/{sourceKey}/search": {
      get: {
        operationId: "debugSearch",
        tags: ["debug"],
        parameters: [
          { name: "sourceKey", in: "path", required: true, schema: { type: "string" } },
          { name: "keyword", in: "query", required: false, schema: { type: "string" } },
          { name: "page", in: "query", required: false, schema: { type: "string" } },
        ],
        responses: {
          "200": {
            description: "OK",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/DebugResult" } },
            },
          },
        },
      },
    },
    "/api/v1/debug/{sourceKey}/comics/{comicId}": {
      get: {
        operationId: "debugComicDetails",
        tags: ["debug"],
        parameters: [
          { name: "sourceKey", in: "path", required: true, schema: { type: "string" } },
          { name: "comicId", in: "path", required: true, schema: { type: "string" } },
        ],
        responses: {
          "200": {
            description: "OK",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/DebugResult" } },
            },
          },
        },
      },
    },
    "/api/v1/debug/{sourceKey}/comics/{comicId}/episodes/{episodeId}/pages": {
      get: {
        operationId: "debugEpisodePages",
        tags: ["debug"],
        parameters: [
          { name: "sourceKey", in: "path", required: true, schema: { type: "string" } },
          { name: "comicId", in: "path", required: true, schema: { type: "string" } },
          { name: "episodeId", in: "path", required: true, schema: { type: "string" } },
        ],
        responses: {
          "200": {
            description: "OK",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/DebugResult" } },
            },
          },
        },
      },
    },
    "/api/v1/debug/{sourceKey}/image": {
      get: {
        operationId: "debugImage",
        tags: ["debug"],
        parameters: [
          { name: "sourceKey", in: "path", required: true, schema: { type: "string" } },
          { name: "imageKey", in: "query", required: true, schema: { type: "string" } },
          { name: "comicId", in: "query", required: false, schema: { type: "string" } },
          { name: "episodeId", in: "query", required: false, schema: { type: "string" } },
        ],
        responses: {
          "200": {
            description: "OK",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/DebugResult" } },
            },
          },
        },
      },
    },
    "/api/v1/auth/session": {
      get: {
        operationId: "getSession",
        tags: ["auth"],
        security: [],
        responses: {
          "200": {
            description: "OK",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/AuthSession" } },
            },
          },
          "400": { $ref: "#/components/responses/Error" },
          "401": { $ref: "#/components/responses/Error" },
          "403": { $ref: "#/components/responses/Error" },
          "429": { $ref: "#/components/responses/Error" },
        },
      },
    },
    "/api/v1/auth/login": {
      post: {
        operationId: "login",
        tags: ["auth"],
        security: [],
        requestBody: {
          required: true,
          content: {
            "application/json": { schema: { $ref: "#/components/schemas/LoginRequest" } },
          },
        },
        responses: {
          "200": {
            description: "OK",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/AuthSession" } },
            },
          },
          "400": { $ref: "#/components/responses/Error" },
          "401": { $ref: "#/components/responses/Error" },
          "403": { $ref: "#/components/responses/Error" },
          "429": { $ref: "#/components/responses/Error" },
        },
        description:
          "Requires Origin equal to AUTH_ORIGIN; only available in required mode. No public account creation.",
      },
    },
    "/api/v1/auth/logout": {
      post: {
        operationId: "logout",
        tags: ["auth"],
        security: [{ sessionAuth: [] }],
        responses: {
          "200": {
            description: "OK",
            content: { "application/json": { schema: { $ref: "#/components/schemas/Ok" } } },
          },
          "400": { $ref: "#/components/responses/Error" },
          "401": { $ref: "#/components/responses/Error" },
          "403": { $ref: "#/components/responses/Error" },
          "429": { $ref: "#/components/responses/Error" },
        },
        parameters: [
          { name: "X-CSRF-Token", in: "header", required: true, schema: { type: "string" } },
        ],
      },
    },
    "/api/v1/auth/password": {
      put: {
        operationId: "changePassword",
        tags: ["auth"],
        security: [{ sessionAuth: [] }],
        requestBody: {
          required: true,
          content: {
            "application/json": { schema: { $ref: "#/components/schemas/ChangePasswordRequest" } },
          },
        },
        responses: {
          "200": {
            description: "OK",
            content: { "application/json": { schema: { $ref: "#/components/schemas/Ok" } } },
          },
          "400": { $ref: "#/components/responses/Error" },
          "401": { $ref: "#/components/responses/Error" },
          "403": { $ref: "#/components/responses/Error" },
          "429": { $ref: "#/components/responses/Error" },
        },
        parameters: [
          { name: "X-CSRF-Token", in: "header", required: true, schema: { type: "string" } },
        ],
      },
    },
    "/api/v1/auth/tokens": {
      get: {
        operationId: "listApiTokens",
        tags: ["auth"],
        security: [{ sessionAuth: [] }],
        responses: {
          "200": {
            description: "OK",
            content: {
              "application/json": {
                schema: { type: "array", items: { $ref: "#/components/schemas/ApiToken" } },
              },
            },
          },
          "400": { $ref: "#/components/responses/Error" },
          "401": { $ref: "#/components/responses/Error" },
          "403": { $ref: "#/components/responses/Error" },
          "404": { $ref: "#/components/responses/Error" },
        },
      },
      post: {
        operationId: "createApiToken",
        tags: ["auth"],
        security: [{ sessionAuth: [] }],
        requestBody: {
          required: true,
          content: {
            "application/json": { schema: { $ref: "#/components/schemas/CreateApiTokenRequest" } },
          },
        },
        responses: {
          "200": {
            description: "OK",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/CreateApiTokenResult" } },
            },
          },
          "400": { $ref: "#/components/responses/Error" },
          "401": { $ref: "#/components/responses/Error" },
          "403": { $ref: "#/components/responses/Error" },
          "404": { $ref: "#/components/responses/Error" },
        },
        parameters: [
          { name: "X-CSRF-Token", in: "header", required: true, schema: { type: "string" } },
        ],
      },
    },
    "/api/v1/auth/tokens/{id}": {
      delete: {
        operationId: "revokeApiToken",
        tags: ["auth"],
        security: [{ sessionAuth: [] }],
        responses: {
          "200": {
            description: "OK",
            content: { "application/json": { schema: { $ref: "#/components/schemas/Ok" } } },
          },
          "400": { $ref: "#/components/responses/Error" },
          "401": { $ref: "#/components/responses/Error" },
          "403": { $ref: "#/components/responses/Error" },
          "404": { $ref: "#/components/responses/Error" },
        },
        parameters: [
          { name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } },
          { name: "X-CSRF-Token", in: "header", required: true, schema: { type: "string" } },
        ],
      },
    },
    "/api/v1/novels/sources": {
      get: {
        operationId: "listNovelSources",
        tags: ["novels"],
        summary: "listNovelSources",
        responses: {
          "200": {
            description: "OK",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/NovelState" } },
            },
          },
          "400": { description: "Invalid input" },
          "404": { description: "Not found" },
          "409": { description: "Operation conflicts with task state" },
          "422": { description: "Unsupported rule or upstream failure" },
        },
      },
    },
    "/api/v1/novels/sources/{id}/account": {
      parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
      get: {
        operationId: "getNovelSourceAccount",
        tags: ["novels"],
        summary: "获取书源登录状态和字段，不返回凭据",
        responses: {
          "200": {
            description: "OK",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/NovelAccount" } },
            },
          },
        },
      },
      delete: {
        operationId: "logoutNovelSource",
        tags: ["novels"],
        summary: "清除书源 Cookie、令牌和脚本数据",
        responses: {
          "200": {
            description: "OK",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/NovelAccount" } },
            },
          },
        },
      },
    },
    "/api/v1/novels/sources/{id}/login": {
      parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
      post: {
        operationId: "loginNovelSource",
        tags: ["novels"],
        summary: "执行书源 HTTP 登录，不自动保存输入密码",
        requestBody: {
          required: true,
          content: {
            "application/json": { schema: { $ref: "#/components/schemas/NovelLoginRequest" } },
          },
        },
        responses: {
          "200": {
            description: "OK",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/NovelAccount" } },
            },
          },
          "422": { description: "登录失败或规则不支持" },
        },
      },
    },
    "/api/v1/novels/sources/import": {
      post: {
        operationId: "importNovelSources",
        tags: ["novels"],
        summary: "importNovelSources",
        responses: {
          "200": {
            description: "OK",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/NovelImportResult" } },
            },
          },
          "400": { description: "Invalid input" },
          "404": { description: "Not found" },
          "409": { description: "Operation conflicts with task state" },
          "422": { description: "Unsupported rule or upstream failure" },
        },
        requestBody: {
          required: true,
          content: {
            "application/json": { schema: { $ref: "#/components/schemas/NovelImportRequest" } },
          },
        },
      },
    },
    "/api/v1/novels/sources/batch": {
      post: {
        operationId: "batchNovelSources",
        tags: ["novels"],
        summary: "批量启用、停用或删除书源，任一身份无效时整批不执行",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/NovelSourceBatchRequest" },
            },
          },
        },
        responses: {
          "200": {
            description: "OK",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/NovelState" } },
            },
          },
          "400": { description: "Invalid input" },
          "404": { description: "Source not found" },
          "422": { description: "Unsupported source" },
        },
      },
    },
    "/api/v1/novels/sources/{id}": {
      put: {
        operationId: "setNovelSourceEnabled",
        tags: ["novels"],
        summary: "setNovelSourceEnabled",
        responses: {
          "200": {
            description: "OK",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/NovelState" } },
            },
          },
          "400": { description: "Invalid input" },
          "404": { description: "Not found" },
          "409": { description: "Operation conflicts with task state" },
          "422": { description: "Unsupported rule or upstream failure" },
        },
        parameters: [{ in: "path", name: "id", required: true, schema: { type: "string" } }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: { enabled: { type: "boolean" } },
                required: ["enabled"],
              },
            },
          },
        },
      },
      delete: {
        operationId: "deleteNovelSource",
        tags: ["novels"],
        summary: "deleteNovelSource",
        responses: {
          "200": {
            description: "OK",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/NovelState" } },
            },
          },
          "400": { description: "Invalid input" },
          "404": { description: "Not found" },
          "409": { description: "Operation conflicts with task state" },
          "422": { description: "Unsupported rule or upstream failure" },
        },
        parameters: [{ in: "path", name: "id", required: true, schema: { type: "string" } }],
      },
    },
    "/api/v1/novels/sources/{id}/favorite": {
      put: {
        operationId: "setNovelSourceFavorite",
        tags: ["novels"],
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["favorite"],
                properties: { favorite: { type: "boolean" } },
              },
            },
          },
        },
        responses: {
          "200": {
            description: "OK",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/NovelState" } },
            },
          },
          "404": { $ref: "#/components/responses/Error" },
        },
      },
    },
    "/api/v1/novels/sources/{id}/rule": {
      get: {
        operationId: "getNovelSourceRule",
        tags: ["novels"],
        summary: "getNovelSourceRule",
        responses: {
          "200": {
            description: "OK",
            content: {
              "application/json": { schema: { type: "object", additionalProperties: true } },
            },
          },
          "400": { description: "Invalid input" },
          "404": { description: "Not found" },
          "409": { description: "Operation conflicts with task state" },
          "422": { description: "Unsupported rule or upstream failure" },
        },
        parameters: [{ in: "path", name: "id", required: true, schema: { type: "string" } }],
      },
    },
    "/api/v1/novels/subscriptions": {
      post: {
        operationId: "addNovelSubscription",
        tags: ["novels"],
        summary: "addNovelSubscription",
        responses: {
          "200": {
            description: "OK",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/NovelState" } },
            },
          },
          "400": { description: "Invalid input" },
          "404": { description: "Not found" },
          "409": { description: "Operation conflicts with task state" },
          "422": { description: "Unsupported rule or upstream failure" },
        },
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/NovelSubscriptionRequest" },
            },
          },
        },
      },
    },
    "/api/v1/novels/subscriptions/{id}": {
      put: {
        operationId: "updateNovelSubscription",
        tags: ["novels"],
        summary: "updateNovelSubscription",
        responses: {
          "200": {
            description: "OK",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/NovelState" } },
            },
          },
          "400": { description: "Invalid input" },
          "404": { description: "Not found" },
          "409": { description: "Operation conflicts with task state" },
          "422": { description: "Unsupported rule or upstream failure" },
        },
        parameters: [{ in: "path", name: "id", required: true, schema: { type: "string" } }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/NovelSubscriptionRequest" },
            },
          },
        },
      },
      delete: {
        operationId: "deleteNovelSubscription",
        tags: ["novels"],
        summary: "deleteNovelSubscription",
        responses: {
          "200": {
            description: "OK",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/NovelState" } },
            },
          },
          "400": { description: "Invalid input" },
          "404": { description: "Not found" },
          "409": { description: "Operation conflicts with task state" },
          "422": { description: "Unsupported rule or upstream failure" },
        },
        parameters: [{ in: "path", name: "id", required: true, schema: { type: "string" } }],
      },
    },
    "/api/v1/novels/subscriptions/{id}/refresh": {
      post: {
        operationId: "refreshNovelSubscription",
        tags: ["novels"],
        summary: "refreshNovelSubscription",
        responses: {
          "200": {
            description: "OK",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/NovelState" } },
            },
          },
          "400": { description: "Invalid input" },
          "404": { description: "Not found" },
          "409": { description: "Operation conflicts with task state" },
          "422": { description: "Unsupported rule or upstream failure" },
        },
        parameters: [{ in: "path", name: "id", required: true, schema: { type: "string" } }],
      },
    },
    "/api/v1/novels/search": {
      post: {
        operationId: "searchNovels",
        tags: ["novels"],
        summary: "searchNovels",
        responses: {
          "200": {
            description:
              "NDJSON stream of start, source and complete events; blank lines are heartbeats",
            content: {
              "application/x-ndjson": { schema: { $ref: "#/components/schemas/NovelSearchEvent" } },
            },
          },
          "400": { $ref: "#/components/responses/Error" },
          "404": { $ref: "#/components/responses/Error" },
          "409": { $ref: "#/components/responses/Error" },
          "422": { $ref: "#/components/responses/Error" },
          default: { $ref: "#/components/responses/Error" },
        },
        requestBody: {
          required: true,
          content: {
            "application/json": { schema: { $ref: "#/components/schemas/NovelSearchRequest" } },
          },
        },
      },
    },
    "/api/v1/novels/catalog": {
      post: {
        operationId: "getNovelCatalog",
        tags: ["novels"],
        summary: "getNovelCatalog",
        responses: {
          "200": {
            description: "OK",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/NovelCatalog" } },
            },
          },
          "400": { $ref: "#/components/responses/Error" },
          "404": { $ref: "#/components/responses/Error" },
          "409": { $ref: "#/components/responses/Error" },
          "422": { $ref: "#/components/responses/Error" },
          default: { $ref: "#/components/responses/Error" },
        },
        requestBody: {
          required: true,
          content: {
            "application/json": { schema: { $ref: "#/components/schemas/NovelCatalogRequest" } },
          },
        },
      },
    },
    "/api/v1/novels/preview": {
      post: {
        operationId: "previewNovelChapter",
        tags: ["novels"],
        summary: "预览指定小说章节正文",
        responses: {
          "200": {
            description: "OK",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/NovelPreview" } },
            },
          },
          "400": { $ref: "#/components/responses/Error" },
          "404": { $ref: "#/components/responses/Error" },
          "422": { $ref: "#/components/responses/Error" },
          default: { $ref: "#/components/responses/Error" },
        },
        requestBody: {
          required: true,
          content: {
            "application/json": { schema: { $ref: "#/components/schemas/NovelPreviewRequest" } },
          },
        },
      },
    },
    "/api/v1/novels/downloads": {
      get: {
        operationId: "listNovelDownloads",
        tags: ["novels"],
        summary: "listNovelDownloads",
        responses: {
          "200": {
            description: "OK",
            content: {
              "application/json": {
                schema: { type: "array", items: { $ref: "#/components/schemas/NovelTask" } },
              },
            },
          },
          "400": { $ref: "#/components/responses/Error" },
          "404": { $ref: "#/components/responses/Error" },
          "409": { $ref: "#/components/responses/Error" },
          "422": { $ref: "#/components/responses/Error" },
          default: { $ref: "#/components/responses/Error" },
        },
      },
      post: {
        operationId: "createNovelDownload",
        tags: ["novels"],
        summary: "createNovelDownload",
        responses: {
          "200": {
            description: "OK",
            content: { "application/json": { schema: { $ref: "#/components/schemas/NovelTask" } } },
          },
          "400": { $ref: "#/components/responses/Error" },
          "404": { $ref: "#/components/responses/Error" },
          "409": { $ref: "#/components/responses/Error" },
          "422": { $ref: "#/components/responses/Error" },
          default: { $ref: "#/components/responses/Error" },
        },
        requestBody: {
          required: true,
          content: {
            "application/json": { schema: { $ref: "#/components/schemas/NovelDownloadRequest" } },
          },
        },
      },
    },
    "/api/v1/novels/downloads/{id}/pause": {
      post: {
        operationId: "pauseNovelDownload",
        tags: ["novels"],
        summary: "pauseNovelDownload",
        responses: {
          "200": {
            description: "OK",
            content: { "application/json": { schema: { $ref: "#/components/schemas/NovelTask" } } },
          },
          "400": { $ref: "#/components/responses/Error" },
          "404": { $ref: "#/components/responses/Error" },
          "409": { $ref: "#/components/responses/Error" },
          "422": { $ref: "#/components/responses/Error" },
          default: { $ref: "#/components/responses/Error" },
        },
        parameters: [{ in: "path", name: "id", required: true, schema: { type: "string" } }],
      },
    },
    "/api/v1/novels/downloads/{id}/resume": {
      post: {
        operationId: "resumeNovelDownload",
        tags: ["novels"],
        summary: "resumeNovelDownload",
        responses: {
          "200": {
            description: "OK",
            content: { "application/json": { schema: { $ref: "#/components/schemas/NovelTask" } } },
          },
          "400": { $ref: "#/components/responses/Error" },
          "404": { $ref: "#/components/responses/Error" },
          "409": { $ref: "#/components/responses/Error" },
          "422": { $ref: "#/components/responses/Error" },
          default: { $ref: "#/components/responses/Error" },
        },
        parameters: [{ in: "path", name: "id", required: true, schema: { type: "string" } }],
      },
    },
    "/api/v1/novels/downloads/{id}/cancel": {
      post: {
        operationId: "cancelNovelDownload",
        tags: ["novels"],
        summary: "cancelNovelDownload",
        responses: {
          "200": {
            description: "OK",
            content: { "application/json": { schema: { $ref: "#/components/schemas/NovelTask" } } },
          },
          "400": { $ref: "#/components/responses/Error" },
          "404": { $ref: "#/components/responses/Error" },
          "409": { $ref: "#/components/responses/Error" },
          "422": { $ref: "#/components/responses/Error" },
          default: { $ref: "#/components/responses/Error" },
        },
        parameters: [{ in: "path", name: "id", required: true, schema: { type: "string" } }],
      },
    },
    "/api/v1/novels/downloads/{id}": {
      get: {
        operationId: "getNovelDownload",
        tags: ["novels"],
        summary: "查询一个小说下载任务及其成品",
        parameters: [
          {
            in: "path",
            name: "id",
            required: true,
            schema: { type: "string", minLength: 1, maxLength: 200 },
          },
        ],
        responses: {
          "200": {
            description: "当前任务快照",
            content: { "application/json": { schema: { $ref: "#/components/schemas/NovelTask" } } },
          },
          "400": { $ref: "#/components/responses/Error" },
          "404": { $ref: "#/components/responses/Error" },
          default: { $ref: "#/components/responses/Error" },
        },
      },
      delete: {
        operationId: "deleteNovelDownload",
        tags: ["novels"],
        summary: "deleteNovelDownload",
        responses: {
          "200": {
            description: "OK",
            content: { "application/json": { schema: { $ref: "#/components/schemas/NovelTask" } } },
          },
          "400": { $ref: "#/components/responses/Error" },
          "404": { $ref: "#/components/responses/Error" },
          "409": { $ref: "#/components/responses/Error" },
          "422": { $ref: "#/components/responses/Error" },
          default: { $ref: "#/components/responses/Error" },
        },
        parameters: [{ in: "path", name: "id", required: true, schema: { type: "string" } }],
      },
    },
    "/api/v1/novels/downloads/{id}/epub": {
      get: {
        operationId: "exportNovelEpub",
        tags: ["novels"],
        summary: "exportNovelEpub",
        responses: {
          "200": {
            description: "OK",
            content: { "application/epub+zip": { schema: { type: "string", format: "binary" } } },
          },
          "400": { $ref: "#/components/responses/Error" },
          "404": { $ref: "#/components/responses/Error" },
          "409": { $ref: "#/components/responses/Error" },
          "422": { $ref: "#/components/responses/Error" },
          default: { $ref: "#/components/responses/Error" },
        },
        parameters: [{ in: "path", name: "id", required: true, schema: { type: "string" } }],
      },
    },
    "/api/v1/novels/downloads/{id}/txt": {
      get: {
        operationId: "exportNovelTxt",
        tags: ["novels"],
        summary: "exportNovelTxt",
        responses: {
          "200": {
            description: "OK",
            content: {
              "text/plain; charset=utf-8": { schema: { type: "string", format: "binary" } },
            },
          },
          "400": { $ref: "#/components/responses/Error" },
          "404": { $ref: "#/components/responses/Error" },
          "409": { $ref: "#/components/responses/Error" },
          "422": { $ref: "#/components/responses/Error" },
        },
        parameters: [{ in: "path", name: "id", required: true, schema: { type: "string" } }],
      },
    },
  },
  components: {
    securitySchemes: {
      sessionAuth: {
        type: "apiKey",
        in: "cookie",
        name: "__Host-mansou_session",
        description:
          "HTTPS session cookie. HTTP development uses mansou_session. Unsafe session requests require matching Origin and X-CSRF-Token.",
      },
      bearerAuth: {
        type: "http",
        scheme: "bearer",
        description: "Opaque API token for non-browser clients.",
      },
    },
    responses: {
      DownloadConflict: {
        description: "Download is busy, being deleted, or not completed for CBZ export.",
        content: { "application/json": { schema: { $ref: "#/components/schemas/ApiError" } } },
      },
      Error: {
        description: "API error",
        content: { "application/json": { schema: { $ref: "#/components/schemas/ApiError" } } },
      },
    },
    schemas: {
      Ok: { type: "object", properties: { ok: { type: "boolean" } }, required: ["ok"] },
      Health: {
        type: "object",
        properties: { ok: { type: "boolean" }, name: { type: "string" } },
        required: ["ok", "name"],
      },
      ApiError: {
        type: "object",
        properties: {
          error: {
            type: "object",
            properties: {
              code: { type: "string" },
              message: { type: "string" },
              details: {},
              requestId: { type: "string" },
            },
            required: ["code", "message"],
          },
        },
        required: ["error"],
      },
      RepositorySource: {
        required: ["name", "version"],
        type: "object",
        additionalProperties: true,
        properties: {
          subscriptionId: { type: "string" },
          subscriptionName: { type: "string" },
          originalKey: { type: "string" },
          installId: { type: "string" },
          key: { type: "string" },
          name: { type: "string" },
          version: { type: "string" },
          url: { type: "string" },
          filename: { type: "string" },
          fileName: { type: "string" },
        },
      },
      SubscriptionSettings: {
        type: "object",
        required: ["name", "url", "cdnBaseUrl"],
        properties: {
          name: { type: "string", minLength: 1, maxLength: 100 },
          url: { type: "string", format: "uri", pattern: "^https?://" },
          cdnBaseUrl: { type: "string", pattern: "^https?://|^$" },
          enabled: { type: "boolean" },
        },
      },
      SourceSubscription: {
        allOf: [
          { $ref: "#/components/schemas/SubscriptionSettings" },
          {
            type: "object",
            required: ["id", "enabled", "sourceCount"],
            properties: {
              id: { type: "string" },
              enabled: { type: "boolean" },
              sourceCount: { type: "integer" },
              updatedAt: { type: "string" },
              error: { type: "string" },
            },
          },
        ],
      },
      SourceRepository: {
        type: "object",
        required: ["subscriptions", "sources"],
        properties: {
          subscriptions: {
            type: "array",
            items: { $ref: "#/components/schemas/SourceSubscription" },
          },
          sources: { type: "array", items: { $ref: "#/components/schemas/RepositorySource" } },
        },
      },
      SourceSummary: {
        type: "object",
        properties: {
          subscriptionId: { type: "string" },
          subscriptionName: { type: "string" },
          originalKey: { type: "string" },
          key: { type: "string" },
          name: { type: "string" },
          version: { type: "string" },
          url: { type: "string" },
          filePath: { type: "string" },
          hasSearch: { type: "boolean" },
          hasComic: { type: "boolean" },
          hasSearchRecommendations: {
            type: "boolean",
            description: "源声明了搜索词或动态词条分组；动态分组可能不含可用搜索词。",
          },
          capabilities: {
            type: "object",
            required: ["search", "details", "pages", "settings", "authentication"],
            properties: {
              search: { type: "boolean" },
              details: { type: "boolean" },
              pages: { type: "boolean" },
              settings: { type: "boolean" },
              authentication: { type: "boolean" },
            },
          },
          searchOptions: {
            type: "array",
            items: {
              type: "object",
              required: ["label", "options"],
              properties: {
                label: { type: "string" },
                type: { type: "string" },
                options: { type: "array", items: { type: "string" } },
                default: {},
              },
            },
          },
        },
        required: ["key", "name"],
      },
      SearchRecommendationGroup: {
        type: "object",
        required: ["id", "title", "random", "limit", "items"],
        properties: {
          id: { type: "string" },
          title: { type: "string" },
          random: {
            type: "boolean",
            description: "是否支持从已取得的词条中随机换一批，不重新请求源。",
          },
          limit: { type: "integer", minimum: 1, maximum: 12 },
          items: {
            type: "array",
            items: {
              type: "object",
              required: ["label", "keyword", "target"],
              properties: {
                label: { type: "string" },
                keyword: { type: "string" },
                target: {
                  type: "object",
                  required: ["page", "attributes"],
                  properties: {
                    page: { type: "string" },
                    attributes: { type: "object", additionalProperties: true },
                  },
                },
              },
            },
          },
        },
      },
      SourceSpeedSettings: {
        type: "object",
        required: ["enabled", "used", "dailyLimit", "active"],
        properties: {
          enabled: { type: "boolean" },
          used: { type: "integer" },
          dailyLimit: { type: "integer" },
          active: { type: "boolean" },
        },
      },
      SourceSpeedEvent: {
        oneOf: [
          {
            type: "object",
            required: ["type", "total"],
            properties: { type: { type: "string", enum: ["start"] }, total: { type: "integer" } },
          },
          {
            type: "object",
            required: ["type", "sourceKey"],
            properties: {
              type: { type: "string", enum: ["running"] },
              sourceKey: { type: "string" },
            },
          },
          {
            type: "object",
            required: ["type", "sourceKey", "status", "elapsedMs", "count"],
            properties: {
              type: { type: "string", enum: ["result"] },
              sourceKey: { type: "string" },
              status: { type: "string", enum: ["hit", "empty", "failed", "skipped"] },
              elapsedMs: { type: "integer" },
              count: { type: "integer" },
              message: { type: "string" },
              quality: { $ref: "#/components/schemas/SourceQuality" },
            },
          },
          {
            type: "object",
            required: ["type"],
            properties: { type: { type: "string", enum: ["complete"] } },
          },
          {
            type: "object",
            required: ["type", "message"],
            properties: { type: { type: "string", enum: ["error"] }, message: { type: "string" } },
          },
        ],
      },
      SourceQuality: {
        type: "object",
        required: ["score", "state", "checkedAt", "operations"],
        properties: {
          score: { type: "integer", minimum: 0, maximum: 100 },
          state: {
            type: "string",
            enum: ["observing", "normal", "preferred", "degraded", "isolated", "recovering"],
          },
          cooldownUntil: {
            type: "string",
            format: "date-time",
            description: "下次允许探测的时间，到期不代表恢复普通搜索",
          },
          cooldownLevel: { type: "integer", minimum: 0 },
          lastProbeAt: { type: "string", format: "date-time" },
          lastProbeResult: { type: "string", enum: ["success", "failure"] },
          checkedAt: { type: "string", format: "date-time" },
          operations: {
            type: "array",
            items: {
              type: "object",
              required: [
                "operation",
                "score",
                "state",
                "successCount",
                "failureCount",
                "nonemptyCount",
                "consecutiveFailures",
                "meanMs",
                "p50Ms",
                "p95Ms",
              ],
              properties: {
                operation: {
                  type: "string",
                  enum: ["search", "details", "catalog", "content", "download"],
                },
                score: { type: "integer" },
                state: {
                  type: "string",
                  enum: ["observing", "normal", "preferred", "degraded", "isolated", "recovering"],
                },
                successCount: { type: "integer" },
                failureCount: { type: "integer" },
                nonemptyCount: { type: "integer" },
                exactTitleSampleCount: {
                  type: "integer",
                  description: "已评估完全同名的首页非空搜索次数，旧样本不参与",
                },
                exactTitleCount: {
                  type: "integer",
                  description: "至少一个书名与规范化关键词完全相同的搜索次数",
                },
                titleSampleCount: {
                  type: "integer",
                  description: "可评估书名匹配的首页非空搜索次数",
                },
                titleMatchCount: {
                  type: "integer",
                  description: "至少一个书名包含规范化关键词的搜索次数",
                },
                consecutiveFailures: { type: "integer" },
                meanMs: { type: "integer" },
                p50Ms: { type: "integer" },
                p95Ms: { type: "integer" },
                lastSuccessAt: { type: "string", format: "date-time" },
                lastFailureAt: { type: "string", format: "date-time" },
                lastError: {
                  type: "string",
                  enum: ["timeout", "network", "limited", "restricted", "parse", "source"],
                },
                cooldownUntil: { type: "string", format: "date-time" },
                cooldownLevel: { type: "integer", minimum: 0 },
                lastProbeAt: { type: "string", format: "date-time" },
                lastProbeResult: { type: "string", enum: ["success", "failure"] },
              },
            },
          },
        },
      },
      SearchSkippedSource: {
        type: "object",
        required: ["sourceKey", "cooldownUntil"],
        properties: {
          sourceKey: { type: "string" },
          sourceName: { type: "string" },
          reason: { type: "string", enum: ["isolated", "recovering", "busy"] },
          cooldownUntil: { type: "string", format: "date-time" },
        },
      },
      SearchPlan: {
        type: "object",
        required: ["sources", "skipped"],
        properties: {
          sources: {
            type: "array",
            items: {
              type: "object",
              required: ["sourceKey", "quality", "groupKey"],
              properties: {
                sourceKey: { type: "string" },
                groupKey: { type: "string" },
                intent: { type: "string", enum: ["normal", "probe", "manual"] },
                quality: { $ref: "#/components/schemas/SourceQuality" },
              },
            },
          },
          skipped: { type: "array", items: { $ref: "#/components/schemas/SearchSkippedSource" } },
        },
      },
      SourceBatchRequest: {
        type: "object",
        required: ["sources", "action"],
        properties: {
          sources: {
            type: "array",
            minItems: 1,
            maxItems: 2000,
            items: { type: "string", minLength: 1 },
          },
          action: { type: "string", enum: ["install", "enable", "disable", "uninstall"] },
        },
      },
      SourceBatchItem: {
        type: "object",
        required: ["source", "ok"],
        properties: {
          source: { type: "string" },
          ok: { type: "boolean" },
          error: { type: "string" },
        },
      },
      SourceBatchResult: {
        type: "object",
        required: ["results"],
        properties: {
          results: { type: "array", items: { $ref: "#/components/schemas/SourceBatchItem" } },
        },
      },
      SourceInstallStage: {
        type: "string",
        enum: ["queued", "index", "downloading", "waiting", "activating", "applying"],
      },
      SourceBatchEvent: {
        oneOf: [
          {
            type: "object",
            required: ["type", "sources"],
            properties: {
              type: { type: "string", enum: ["start"] },
              sources: { type: "array", items: { type: "string" } },
            },
          },
          {
            type: "object",
            required: ["type", "source", "stage"],
            properties: {
              type: { type: "string", enum: ["progress"] },
              source: { type: "string" },
              stage: { $ref: "#/components/schemas/SourceInstallStage" },
            },
          },
          {
            type: "object",
            required: ["type", "result"],
            properties: {
              type: { type: "string", enum: ["result"] },
              result: { $ref: "#/components/schemas/SourceBatchItem" },
            },
          },
          {
            type: "object",
            required: ["type", "results"],
            properties: {
              type: { type: "string", enum: ["complete"] },
              results: { type: "array", items: { $ref: "#/components/schemas/SourceBatchItem" } },
            },
          },
        ],
      },
      SourceMetadata: {
        type: "object",
        properties: {
          hasSearch: { type: "boolean" },
          quality: { $ref: "#/components/schemas/SourceQuality" },
          favorite: { type: "boolean" },
          subscriptionId: { type: "string" },
          subscriptionName: { type: "string" },
          originalKey: { type: "string" },
          key: { type: "string" },
          name: { type: "string" },
          version: { type: "string" },
          canUninstall: { type: "boolean" },
          enabled: { type: "number" },
          script_path: { type: "string" },
          script_url: { type: "string" },
          hash: { type: "string" },
          installed_at: { type: "string" },
          updated_at: { type: "string" },
          health: { $ref: "#/components/schemas/SourceHealth" },
        },
        required: ["key", "name", "enabled"],
      },
      SourceHealthStatus: {
        type: "string",
        enum: ["unknown", "available", "unstable", "suspected_broken", "restricted"],
        description: "近期使用推测，不表示已检测确认源损坏，也不会自动禁用源。",
      },
      SourceHealth: {
        type: "object",
        description:
          "仅统计本次源加载后最近24小时内搜索、详情、章节列表的真实调用， 每项功能最多50条；空结果视为成功，图片、配置与未支持能力不计入。 同一功能连续至少3次执行错误且跨越至少2分钟才推测疑似失效； 网络、超时与访问限制不会据此推测损坏。 按访问受限、疑似失效、偶发异常、近期可用顺序汇总各功能状态。 数据不持久化，源重载、禁用、更新或服务重启后重新积累。",
        required: ["status", "observedSince", "checkedAt", "operations"],
        properties: {
          status: { $ref: "#/components/schemas/SourceHealthStatus" },
          observedSince: { type: "string", format: "date-time" },
          checkedAt: { type: "string", format: "date-time" },
          operations: {
            type: "array",
            items: { $ref: "#/components/schemas/SourceOperationHealth" },
          },
        },
      },
      SourceOperationHealth: {
        type: "object",
        required: ["operation", "status", "successCount", "failureCount", "consecutiveFailures"],
        properties: {
          operation: { type: "string", enum: ["search", "comicDetails", "comicPages"] },
          status: { $ref: "#/components/schemas/SourceHealthStatus" },
          successCount: { type: "integer", minimum: 0 },
          failureCount: { type: "integer", minimum: 0 },
          consecutiveFailures: { type: "integer", minimum: 0 },
          lastSuccessAt: { type: "string", format: "date-time" },
          lastFailureAt: { type: "string", format: "date-time" },
          lastErrorCode: {
            type: "string",
            description: "分类错误码，不返回插件原始错误、调用参数或凭据。",
          },
        },
      },
      SourceQuota: {
        type: "object",
        required: ["used", "limit", "remaining"],
        properties: {
          used: { type: "integer" },
          limit: { type: "integer" },
          remaining: { type: "integer" },
        },
      },
      SourceFile: {
        type: "object",
        required: ["format"],
        properties: {
          format: { type: "string" },
          size: { type: "integer" },
          language: { type: "string" },
          publisher: { type: "string" },
          year: { type: "string" },
        },
      },
      SourceAuth: {
        type: "object",
        required: ["loggedIn", "methods", "cookieFields", "webview"],
        properties: {
          quota: { $ref: "#/components/schemas/SourceQuota" },
          loggedIn: { type: "boolean" },
          methods: { type: "array", items: { type: "string", enum: ["password", "cookies"] } },
          cookieFields: { type: "array", items: { type: "string" } },
          webview: { type: "string", enum: ["unavailable", "unsupported"] },
          registerUrl: { type: "string" },
        },
      },
      SourceLogin: {
        oneOf: [
          {
            type: "object",
            required: ["method", "username", "password"],
            properties: {
              method: { type: "string", enum: ["password"] },
              username: { type: "string", minLength: 1 },
              password: { type: "string", minLength: 1, writeOnly: true },
            },
          },
          {
            type: "object",
            required: ["method", "values"],
            properties: {
              method: { type: "string", enum: ["cookies"] },
              values: { type: "array", items: { type: "string" } },
            },
          },
        ],
      },
      SourceSettingDefinition: {
        type: "object",
        properties: {
          title: { type: "string" },
          type: { type: "string", enum: ["input", "select", "switch", "callback"] },
          default: {},
          options: {
            type: "array",
            items: {
              oneOf: [
                { type: "string" },
                {
                  type: "object",
                  required: ["value"],
                  properties: { value: {}, text: { type: "string" } },
                },
              ],
            },
          },
          validator: { type: ["string", "null"] },
          buttonText: { type: "string" },
        },
      },
      SourceSettings: {
        type: "object",
        properties: {
          schema: {
            type: "object",
            additionalProperties: { $ref: "#/components/schemas/SourceSettingDefinition" },
          },
          values: { type: "object", additionalProperties: true },
        },
        required: ["schema", "values"],
      },
      SourceUiEvent: {
        oneOf: [
          {
            type: "object",
            required: ["type", "message"],
            properties: {
              type: { type: "string", enum: ["message"] },
              message: { type: "string" },
            },
          },
          {
            type: "object",
            required: ["type", "id", "title", "message", "buttons"],
            properties: {
              type: { type: "string", enum: ["dialog"] },
              id: { type: "string", format: "uuid" },
              title: { type: "string" },
              message: { type: "string" },
              buttons: { type: "array", items: { type: "string" } },
            },
          },
        ],
      },
      SourceSettingsActionResult: {
        allOf: [
          { $ref: "#/components/schemas/SourceSettings" },
          {
            type: "object",
            required: ["events"],
            properties: {
              events: { type: "array", items: { $ref: "#/components/schemas/SourceUiEvent" } },
            },
          },
        ],
      },
      Comic: {
        type: "object",
        additionalProperties: true,
        properties: {
          sourceKey: { type: "string" },
          id: { type: "string" },
          title: { type: "string" },
          cover: { type: "string" },
          subtitle: { type: "string" },
          tags: { type: "array", items: { type: "string" } },
          description: { type: "string" },
          language: { type: "string" },
          stars: { type: "number" },
        },
        required: ["id", "title"],
      },
      SearchResult: {
        type: "object",
        properties: {
          comics: { type: "array", items: { $ref: "#/components/schemas/Comic" } },
          maxPage: { type: "number" },
          next: { anyOf: [{ type: "string" }, { type: "null" }] },
        },
        required: ["comics"],
      },
      ComicSearchEvent: {
        oneOf: [
          {
            type: "object",
            required: ["type", "sources"],
            properties: {
              type: { type: "string", enum: ["start"] },
              cachedSources: {
                description: "已完成单源的短期预览，不计进度，后续实时事件仍按源返回",
                type: "array",
                items: { $ref: "#/components/schemas/AggregatedSearchItem" },
              },
              sources: {
                type: "array",
                items: { $ref: "#/components/schemas/AggregatedSearchItem" },
              },
            },
          },
          {
            type: "object",
            required: ["type", "source"],
            properties: {
              type: { type: "string", enum: ["source"] },
              source: { $ref: "#/components/schemas/AggregatedSearchItem" },
            },
          },
          {
            type: "object",
            required: ["type"],
            properties: { type: { type: "string", enum: ["complete"] } },
          },
          {
            type: "object",
            required: ["type", "message"],
            properties: { type: { type: "string", enum: ["error"] }, message: { type: "string" } },
          },
        ],
      },
      AggregatedSearchItem: {
        description:
          "每个源的首批结果、失败或冷却跳过记录。存在失败不等于整体请求失败；继续翻页使用单源搜索接口。",
        type: "object",
        properties: {
          skipped: { type: "boolean" },
          reason: { type: "string", enum: ["isolated", "recovering", "busy"] },
          probe: { type: "boolean" },
          cooldownUntil: { type: "string", format: "date-time" },
          sourceKey: { type: "string" },
          sourceName: { type: "string" },
          result: { $ref: "#/components/schemas/SearchResult" },
          error: { type: "string" },
        },
        required: ["sourceKey", "sourceName"],
      },
      ComicDetails: {
        type: "object",
        additionalProperties: true,
        required: ["sourceKey", "comicId", "title"],
        properties: {
          sourceKey: { type: "string" },
          comicId: { type: "string" },
          title: { type: "string" },
          cover: { type: "string" },
          subtitle: { type: "string" },
          description: { type: "string" },
          tags: {
            type: "object",
            additionalProperties: { type: "array", items: { type: "string" } },
          },
          file: { $ref: "#/components/schemas/SourceFile" },
          chapters: {
            type: "object",
            description: "章节 ID 到标题的映射；无章节的图片源由服务端处理默认章节。",
            additionalProperties: { type: "string" },
          },
          thumbnails: { type: "array", items: { type: "string" } },
          recommend: { type: "array", items: { $ref: "#/components/schemas/Comic" } },
          uploader: { type: "string" },
          uploadTime: { type: "string" },
          updateTime: { type: "string" },
          url: { type: "string" },
        },
      },
      EpisodePages: {
        type: "object",
        properties: { images: { type: "array", items: { type: "string" } } },
        required: ["images"],
      },
      DownloadDestination: { type: "string", enum: ["public", "personal"] },
      DownloadLibrarySettings: {
        type: "object",
        additionalProperties: false,
        required: ["publicDir", "personalDir", "defaultDestination"],
        properties: {
          publicDir: { type: "string", minLength: 1, maxLength: 4096 },
          personalDir: { type: "string", minLength: 1, maxLength: 4096 },
          defaultDestination: { $ref: "#/components/schemas/DownloadDestination" },
        },
      },
      DownloadSettings: {
        type: "object",
        additionalProperties: false,
        required: ["comics", "books"],
        properties: {
          comics: { $ref: "#/components/schemas/DownloadLibrarySettings" },
          books: { $ref: "#/components/schemas/DownloadLibrarySettings" },
        },
      },
      CreateDownloadRequest: {
        type: "object",
        additionalProperties: false,
        properties: {
          destination: { $ref: "#/components/schemas/DownloadDestination" },
          sourceKey: { type: "string" },
          comicId: { type: "string" },
          episodeId: { type: "string" },
          all: {
            type: "boolean",
            default: false,
            description: "整本必须显式传 true；范围为本任务固定的源目录，不代表作品已经完结。",
          },
        },
        required: ["sourceKey", "comicId"],
      },
      DownloadLog: {
        type: "object",
        properties: {
          time: { type: "string" },
          phase: { type: "string" },
          message: { type: "string" },
        },
        required: ["time", "phase", "message"],
      },
      DownloadArtifact: {
        type: "object",
        required: ["format", "status", "name", "url"],
        properties: {
          format: { type: "string" },
          status: { type: "string", enum: ["pending", "preparing", "ready", "failed"] },
          name: { type: "string" },
          url: {
            type: "string",
            description: "同源 API 路径，获取文件仍需携带 Bearer 或管理员会话；仅 ready 时可下载。",
          },
          size: { type: "integer", minimum: 0, description: "成品字节数，尚未确定时省略。" },
          error: { type: "string" },
        },
      },
      DownloadTask: {
        type: "object",
        description:
          "实例级共享任务。completed 表示内容下载完成；CBZ 是否已生成以 artifacts 为准。按资源与目的地复用任务，不提供调用方独立所有权或严格请求幂等。",
        additionalProperties: true,
        properties: {
          artifacts: { type: "array", items: { $ref: "#/components/schemas/DownloadArtifact" } },
          fileFormat: { type: "string" },
          destination: { type: "string", enum: ["public", "personal", "custom"] },
          downloadDir: { type: "string" },
          id: { type: "string" },
          sourceKey: { type: "string" },
          comicId: { type: "string" },
          episodeId: { type: "string" },
          all: { type: "boolean" },
          title: { type: "string" },
          status: {
            type: "string",
            enum: ["queued", "running", "paused", "completed", "failed", "cancelled"],
          },
          phase: {
            type: "string",
            description: "展示用阶段，不作为机器状态枚举；自动化使用 status 和 artifacts。",
          },
          total: {
            type: "number",
            description:
              "图片型任务按页计数，原文件按字节；totalKnown 为 false 时不能计算最终百分比。",
          },
          totalKnown: {
            type: "boolean",
            description:
              "False while chapter discovery is incomplete. Total counts discovered pages; omit for legacy tasks with a known total.",
          },
          completed: { type: "number" },
          error: { type: "string" },
          errorCode: { type: "string" },
          recovered: { type: "boolean" },
          current: { type: "string" },
          outputDir: { type: "string" },
          logs: { type: "array", items: { $ref: "#/components/schemas/DownloadLog" } },
          createdAt: { type: "string" },
          updatedAt: { type: "string" },
        },
        required: [
          "id",
          "sourceKey",
          "comicId",
          "episodeId",
          "status",
          "phase",
          "total",
          "completed",
          "logs",
          "createdAt",
          "updatedAt",
        ],
      },
      DownloadItemsPage: {
        type: "object",
        properties: {
          items: { type: "array", items: { $ref: "#/components/schemas/DownloadItem" } },
          total: { type: "integer", description: "Record count after applying failedOnly." },
          failedTotal: {
            type: "integer",
            description:
              "Task-wide count of records with failed status, regardless of filtering or page.",
          },
          offset: { type: "integer" },
          limit: { type: "integer" },
        },
        required: ["items", "total", "failedTotal", "offset", "limit"],
      },
      DownloadItem: {
        type: "object",
        properties: {
          id: { type: "string" },
          task_id: { type: "string" },
          image_key: { type: "string" },
          file_path: { type: ["string", "null"] },
          status: { type: "string" },
          retry_count: { type: "number" },
          error: { type: ["string", "null"] },
          error_code: { type: ["string", "null"] },
          updated_at: { type: "string" },
        },
        required: ["id", "task_id", "image_key", "status", "retry_count", "updated_at"],
      },
      RetryFailedDownloadImagesResult: {
        type: "object",
        properties: {
          task: { anyOf: [{ $ref: "#/components/schemas/DownloadTask" }, { type: "null" }] },
          retried: { type: "number" },
          results: {
            type: "array",
            items: {
              type: "object",
              additionalProperties: false,
              properties: {
                imageKey: { type: "string" },
                ok: { type: "boolean" },
                item: { $ref: "#/components/schemas/DownloadItem" },
                error: { type: "string" },
              },
              required: ["imageKey", "ok"],
            },
          },
        },
        required: ["task", "retried", "results"],
      },
      CacheStats: {
        type: "object",
        properties: { files: { type: "number" }, bytes: { type: "number" } },
        required: ["files", "bytes"],
      },
      RuntimeCompatibilityItem: {
        type: "object",
        properties: {
          area: { type: "string" },
          api: { type: "string" },
          status: { type: "string" },
          note: { type: "string" },
        },
        required: ["area", "api", "status"],
      },
      RuntimeDiagnostic: {
        type: "object",
        properties: {
          time: { type: "string" },
          sourceKey: { type: "string" },
          operation: { type: "string" },
          code: { type: "string" },
          message: { type: "string" },
        },
        required: ["time", "operation", "code", "message"],
      },
      RuntimeDiagnostics: {
        type: "object",
        properties: {
          isolation: { type: "string" },
          loadedSources: { type: "array", items: { $ref: "#/components/schemas/SourceSummary" } },
          failedLoads: { type: "array", items: { $ref: "#/components/schemas/RuntimeDiagnostic" } },
          recentErrors: {
            type: "array",
            items: { $ref: "#/components/schemas/RuntimeDiagnostic" },
          },
          sourceConcurrency: {
            type: "array",
            items: {
              type: "object",
              properties: {
                sourceKey: { type: "string" },
                active: { type: "number" },
                queued: { type: "number" },
              },
              required: ["sourceKey", "active", "queued"],
            },
          },
        },
        required: [
          "isolation",
          "loadedSources",
          "failedLoads",
          "recentErrors",
          "sourceConcurrency",
        ],
      },
      DebugResult: {
        type: "object",
        additionalProperties: true,
        properties: {
          ok: { type: "boolean" },
          name: { type: "string" },
          durationMs: { type: "number" },
          summary: {},
          error: { type: "string" },
          hint: { type: "string" },
          stack: { type: "array", items: { type: "string" } },
        },
        required: ["ok", "name", "durationMs"],
      },
      AuthSession: {
        type: "object",
        additionalProperties: false,
        properties: {
          mode: { type: "string", enum: ["none", "required"] },
          authenticated: { type: "boolean" },
          initialized: { type: "boolean" },
          username: { type: "string" },
          csrfToken: { type: "string" },
          expiresAt: { type: "integer", description: "Unix milliseconds" },
        },
        required: ["mode", "authenticated", "initialized"],
      },
      LoginRequest: {
        type: "object",
        additionalProperties: false,
        properties: {
          username: { type: "string", minLength: 1, maxLength: 64 },
          password: { type: "string", minLength: 1, maxLength: 128, writeOnly: true },
        },
        required: ["username", "password"],
      },
      ChangePasswordRequest: {
        type: "object",
        additionalProperties: false,
        properties: {
          oldPassword: { type: "string", minLength: 1, maxLength: 128, writeOnly: true },
          newPassword: { type: "string", minLength: 12, maxLength: 128, writeOnly: true },
        },
        required: ["oldPassword", "newPassword"],
      },
      ApiToken: {
        type: "object",
        additionalProperties: false,
        properties: {
          id: { type: "string", format: "uuid" },
          name: { type: "string" },
          createdAt: { type: "integer", format: "int64" },
          expiresAt: { anyOf: [{ type: "integer", format: "int64" }, { type: "null" }] },
        },
        required: ["id", "name", "createdAt", "expiresAt"],
      },
      CreateApiTokenRequest: {
        type: "object",
        additionalProperties: false,
        properties: {
          name: { type: "string", minLength: 1, maxLength: 80 },
          expiresAt: { anyOf: [{ type: "integer", format: "int64" }, { type: "null" }] },
        },
        required: ["name"],
      },
      CreateApiTokenResult: {
        type: "object",
        additionalProperties: false,
        properties: {
          token: {
            type: "string",
            description: "Shown once. Store securely; never available from the list endpoint.",
          },
          entry: { $ref: "#/components/schemas/ApiToken" },
        },
        required: ["token", "entry"],
      },
      NovelAccount: {
        type: "object",
        required: ["loginSupported", "loggedIn", "fields"],
        properties: {
          methods: { type: "array", items: { type: "string", enum: ["password", "cookies"] } },
          quota: { $ref: "#/components/schemas/SourceQuota" },
          loginSupported: { type: "boolean" },
          loggedIn: { type: "boolean" },
          fields: {
            type: "array",
            items: {
              type: "object",
              required: ["name", "label", "type"],
              properties: {
                name: { type: "string" },
                label: { type: "string" },
                type: { type: "string", enum: ["text", "password"] },
              },
            },
          },
        },
      },
      NovelLoginRequest: {
        type: "object",
        required: ["values"],
        properties: {
          values: {
            type: "object",
            maxProperties: 20,
            additionalProperties: { type: "string", maxLength: 4096 },
          },
        },
      },
      NovelSource: {
        type: "object",
        properties: {
          provider: { type: "string", enum: ["zlibrary"] },
          quality: { $ref: "#/components/schemas/SourceQuality" },
          favorite: { type: "boolean" },
          missingFromSubscription: {
            type: "boolean",
            description: "收藏源已从订阅消失，保留最后一次规则。",
          },
          id: { type: "string" },
          groupId: { type: "string" },
          name: { type: "string" },
          url: { type: "string" },
          enabled: { type: "boolean" },
          hash: { type: "string" },
          searchSupported: { type: "boolean" },
          downloadSupported: { type: "boolean" },
          searchError: { type: "string" },
          downloadError: { type: "string" },
        },
        required: [
          "id",
          "groupId",
          "name",
          "url",
          "enabled",
          "hash",
          "searchSupported",
          "downloadSupported",
        ],
      },
      NovelSubscription: {
        type: "object",
        properties: {
          id: { type: "string" },
          name: { type: "string" },
          url: { type: "string" },
          enabled: { type: "boolean" },
          updatedAt: { type: "string" },
          error: { type: "string" },
          count: { type: "integer" },
        },
        required: ["id", "name", "enabled", "count"],
      },
      NovelState: {
        type: "object",
        properties: {
          sources: { type: "array", items: { $ref: "#/components/schemas/NovelSource" } },
          subscriptions: {
            type: "array",
            items: { $ref: "#/components/schemas/NovelSubscription" },
          },
        },
        required: ["sources", "subscriptions"],
      },
      NovelSourceBatchRequest: {
        type: "object",
        required: ["ids", "action"],
        properties: {
          ids: {
            type: "array",
            minItems: 1,
            maxItems: 2000,
            items: { type: "string", minLength: 1, maxLength: 200 },
          },
          action: { type: "string", enum: ["enable", "disable", "delete"] },
        },
      },
      NovelImportResult: {
        allOf: [
          { $ref: "#/components/schemas/NovelState" },
          {
            type: "object",
            required: ["importedCount", "rejected"],
            properties: {
              importedCount: { type: "integer" },
              rejected: {
                type: "array",
                items: {
                  type: "object",
                  required: ["name", "reason"],
                  properties: { name: { type: "string" }, reason: { type: "string" } },
                },
              },
            },
          },
        ],
      },
      NovelBook: {
        type: "object",
        properties: {
          file: { $ref: "#/components/schemas/SourceFile" },
          name: { type: "string" },
          author: { type: "string" },
          bookUrl: { type: "string" },
          coverUrl: { type: "string" },
          intro: { type: "string" },
          kind: { type: "string" },
          lastChapter: { type: "string" },
          wordCount: { type: "string" },
        },
        required: ["name", "author", "bookUrl"],
      },
      NovelOrigin: {
        type: "object",
        properties: {
          file: { $ref: "#/components/schemas/SourceFile" },
          sourceId: { type: "string" },
          sourceName: { type: "string" },
          name: { type: "string" },
          author: { type: "string" },
          bookUrl: { type: "string" },
          coverUrl: { type: "string" },
        },
        required: ["sourceId", "sourceName", "name", "author", "bookUrl"],
      },
      NovelSearch: {
        type: "object",
        properties: {
          keyword: { type: "string" },
          page: { type: "integer" },
          elapsedMs: { type: "number" },
          cancelled: { type: "boolean" },
          totalSources: { type: "integer" },
          candidateSources: { type: "integer" },
          skippedSources: {
            type: "array",
            items: { $ref: "#/components/schemas/SearchSkippedSource" },
          },
          completedSources: { type: "integer" },
          results: {
            type: "array",
            items: {
              type: "object",
              properties: {
                name: { type: "string" },
                author: { type: "string" },
                origins: { type: "array", items: { $ref: "#/components/schemas/NovelOrigin" } },
              },
              required: ["name", "author", "origins"],
            },
          },
          sources: { type: "array", items: { $ref: "#/components/schemas/NovelSearchSource" } },
        },
        required: [
          "keyword",
          "page",
          "elapsedMs",
          "cancelled",
          "totalSources",
          "completedSources",
          "candidateSources",
          "skippedSources",
          "results",
          "sources",
        ],
      },
      NovelSearchSource: {
        type: "object",
        properties: {
          sourceId: { type: "string" },
          sourceName: { type: "string" },
          status: { type: "string", enum: ["ok", "error", "skipped"] },
          probe: { type: "boolean" },
          skipReason: { type: "string", enum: ["busy", "isolated"] },
          elapsedMs: { type: "number" },
          books: { type: "array", items: { $ref: "#/components/schemas/NovelBook" } },
          error: {
            type: "object",
            properties: { code: { type: "string" }, message: { type: "string" } },
            required: ["code", "message"],
          },
        },
        required: ["sourceId", "sourceName", "status", "elapsedMs", "books"],
      },
      NovelSearchEvent: {
        description:
          "One JSON object per line. Source events arrive in completion order. EOF without complete is a stream failure; preserve received results.",
        oneOf: [
          {
            type: "object",
            required: [
              "type",
              "keyword",
              "page",
              "totalSources",
              "candidateSources",
              "skippedSources",
            ],
            properties: {
              cachedSources: {
                description: "已完成单源的短期预览，不计进度，后续实时事件仍按源返回",
                type: "array",
                items: { $ref: "#/components/schemas/NovelSearchSource" },
              },
              type: { type: "string", enum: ["start"] },
              keyword: { type: "string" },
              page: { type: "integer" },
              totalSources: { type: "integer" },
              candidateSources: { type: "integer" },
              skippedSources: {
                type: "array",
                items: { $ref: "#/components/schemas/SearchSkippedSource" },
              },
            },
          },
          {
            type: "object",
            required: ["type", "source", "elapsedMs"],
            properties: {
              type: { type: "string", enum: ["source"] },
              source: { $ref: "#/components/schemas/NovelSearchSource" },
              elapsedMs: { type: "number" },
            },
          },
          {
            type: "object",
            required: ["type", "cancelled", "elapsedMs"],
            properties: {
              type: { type: "string", enum: ["complete"] },
              cancelled: { type: "boolean" },
              elapsedMs: { type: "number" },
            },
          },
          {
            type: "object",
            required: ["type", "message"],
            properties: { type: { type: "string", enum: ["error"] }, message: { type: "string" } },
          },
        ],
      },
      NovelChapter: {
        type: "object",
        properties: { title: { type: "string" }, url: { type: "string" } },
        required: ["title", "url"],
      },
      NovelCatalog: {
        type: "object",
        properties: {
          file: { $ref: "#/components/schemas/SourceFile" },
          bookUrl: { type: "string" },
          tocUrl: { type: "string" },
          tocComplete: { type: "boolean" },
          tocPages: { type: "integer" },
          chapters: { type: "array", items: { $ref: "#/components/schemas/NovelChapter" } },
        },
        required: ["bookUrl", "tocUrl", "tocComplete", "tocPages", "chapters"],
      },
      NovelTask: {
        type: "object",
        description:
          "章节型任务 completed 时 EPUB/TXT 均已生成；文件型任务保留上游原格式。实例级共享任务，不支持调用方独立取消。",
        properties: {
          artifacts: { type: "array", items: { $ref: "#/components/schemas/DownloadArtifact" } },
          errorCode: { type: "string" },
          fileFormat: { type: "string" },
          destination: { type: "string", enum: ["public", "personal", "custom"] },
          downloadDir: { type: "string", minLength: 1, maxLength: 4096 },
          id: { type: "string" },
          sourceId: { type: "string" },
          sourceName: { type: "string" },
          name: { type: "string" },
          author: { type: "string" },
          bookUrl: { type: "string" },
          status: {
            type: "string",
            enum: ["queued", "running", "paused", "completed", "failed", "cancelled"],
          },
          phase: { type: "string" },
          completed: { type: "number", description: "已完成章节数；文件型任务为接收字节数。" },
          total: {
            type: "number",
            description: "章节数或文件字节数；读取目录期间及未知文件大小时为 0，不应计算百分比。",
          },
          all: { type: "boolean" },
          start: { type: "integer" },
          limit: { type: "integer" },
          error: { type: "string" },
          current: { type: "string" },
          createdAt: { type: "string" },
          updatedAt: { type: "string" },
        },
        required: [
          "id",
          "sourceId",
          "sourceName",
          "name",
          "author",
          "bookUrl",
          "status",
          "phase",
          "completed",
          "total",
          "all",
          "start",
          "limit",
          "createdAt",
          "updatedAt",
        ],
      },
      NovelImportRequest: {
        type: "object",
        properties: {
          sources: {
            oneOf: [
              { type: "object", additionalProperties: true },
              { type: "array", items: { type: "object", additionalProperties: true } },
            ],
          },
        },
        required: ["sources"],
      },
      NovelSubscriptionRequest: {
        type: "object",
        properties: {
          name: { type: "string", minLength: 1, maxLength: 100 },
          url: { type: "string", format: "uri" },
          enabled: { type: "boolean" },
        },
        required: ["name", "url"],
      },
      NovelSearchRequest: {
        type: "object",
        properties: {
          includeIsolated: { type: "boolean", default: false },
          preferences: {
            type: "object",
            additionalProperties: { type: "number", minimum: 0, maximum: 10 },
          },
          keyword: { type: "string", minLength: 1, maxLength: 100 },
          page: { type: "integer", minimum: 1, maximum: 1000, default: 1 },
          sourceIds: {
            type: "array",
            description:
              "可选，显式指定时最多 100 个；省略或为空时聚合全部已启用且支持搜索和下载的书源，并发仍为 3。",
            maxItems: 100,
            items: { type: "string", maxLength: 200 },
          },
        },
        required: ["keyword"],
      },
      NovelCatalogRequest: {
        type: "object",
        properties: {
          sourceId: { type: "string" },
          bookUrl: {
            type: "string",
            format: "uri",
            maxLength: 8192,
            pattern: "^[Hh][Tt][Tt][Pp][Ss]?://",
          },
        },
        required: ["sourceId", "bookUrl"],
      },
      NovelPreviewRequest: {
        type: "object",
        properties: {
          sourceId: { type: "string" },
          bookUrl: {
            type: "string",
            format: "uri",
            maxLength: 8192,
            pattern: "^[Hh][Tt][Tt][Pp][Ss]?://",
          },
          chapterUrl: {
            type: "string",
            format: "uri",
            maxLength: 8192,
            pattern: "^[Hh][Tt][Tt][Pp][Ss]?://",
          },
        },
        required: ["sourceId", "bookUrl", "chapterUrl"],
      },
      NovelPreview: {
        type: "object",
        properties: {
          chapter: { $ref: "#/components/schemas/NovelChapter" },
          content: { type: "string", description: "合并分页后的单章纯文本，最大 4 MiB" },
        },
        required: ["chapter", "content"],
      },
      NovelDownloadRequest: {
        type: "object",
        additionalProperties: false,
        properties: {
          destination: { $ref: "#/components/schemas/DownloadDestination" },
          sourceId: { type: "string" },
          book: {
            type: "object",
            required: ["name", "bookUrl"],
            properties: {
              name: { type: "string", minLength: 1, maxLength: 500 },
              author: { type: "string", maxLength: 500, default: "" },
              bookUrl: { type: "string", format: "uri", maxLength: 8192, pattern: "^https?://" },
            },
          },
          all: { type: "boolean", default: true },
          start: { type: "integer", minimum: 1, maximum: 50000, default: 1 },
          limit: { type: "integer", minimum: 1, maximum: 50000, default: 3 },
        },
        required: ["sourceId", "book"],
      },
    },
  },
} as const;
