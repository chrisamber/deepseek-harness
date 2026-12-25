# Agent Note: 现有前端配置读取迁移到配置同步

Status: implemented

[English](2026-11-15-client-config-sync-migration.md) | 中文

## Problem

[前端插件配置同步](../../../../packages/client/config/README.zh.md)落地前，浏览器需要 Host 配置的包各自实现了读取方式。这些方式只在页面加载时生效、复制注入代码，或把设置编辑通道当成运行时读取通道。本 Note 记录把这些读取迁移到插件配置同步的结果。

## Decision

浏览器插件通过单一通道读取 Host 配置。插件的顶层 `.volatile()` Config 字段送达其前端 `apply(ctx, config: SyncedConfig<Config>)`；读取其他条目值的插件调用 `ctx.config.resolveConfigByPackage(packageName)`；`configForms` 只用于写入与设置页呈现。

### Inventory

| 类别 | 用法 | 包与现状 |
|---|---|---|
| A. 页面全局变量下发 Host 配置 | `webserver/index-inject` 写 `window.__DSH_*__`，前端加载时读一次 | 已迁移为 volatile Host Config 与 `SyncedConfig`：`shortcuts`、`ui-sidebar-documentpreview`、`ui-account-notifications`、`ui-settings-models`（引导）、`connection`（恢复参数）。`ui-settings-account` 联系方式仍保留在页面全局变量中。 |
| B. 以 `configForms` 读取运行时值 | 前端经设置镜像订阅自身或他人条目的已接受值 | 已迁移为 `SyncedConfig`：`ui-chat`、`ui-conversation`、`locale`、`ui-theme`、`ui-settings-account`、`ui-settings-general`、`ui-agent-preset`（其读取 `ui-settings`）、实验包 `timeline`、`client-ui-cot-translation`、`cua`。`client-ui-forge` 仅用 `configForms` 编辑其他条目的设置表单，无需迁移。`ui-agent-preset` 对 `agent-preset-registry` 条目的读取仍留在 `configForms`，因为该包没有前端面。 |
| C. 只在前端声明的 `Config` | 前端导出 schema，但条目从不收到配置 | `ui-context-menu` 的 `resolutionTimeoutMs` 与 `ui-conversation` 的 `maxConcurrentFileUploads` 已成为各自 Host schema 的顶层 volatile 字段，前端 schema 已删除。 |
| D. 首屏预注入 | 页面 HTML 预注入以避免首屏闪烁 | `ui-theme` 调色板与字号 bootstrap 保持不变。 |
| E. 设置编辑 | 设置页编辑继承值、覆盖值、修订号、可写性 | 不在本迁移范围；设置页继续使用 `configForms`。 |

### Migration rules

- 自身读取：读取自身条目的插件改读 `SyncedConfig`；`configForms` 只保留写入与设置页呈现。
- 跨包读取（例如 `ui-agent-preset` 读 `ui-settings`，或 `ui-settings-account` 读 `ui-chat`）调用 `ctx.config.resolveConfigByPackage(packageName)`，并在所属激活出现、替换与移除时跟随。所属包没有前端面时，该读取留在 `configForms`。
- 共享 `Config` 接口位于仅含类型的 `src/types.ts`，字段为 `Volatile<>`；Host 条目保留唯一的 Schemastery schema（顶层 `.volatile()` 字段），前端不导出 `Config` schema。
- 每个同步字段在值到达前都可能读到 `undefined`；各插件在读取处用 Host schema 默认值处理缺省，并订阅以便无需刷新页面即生效。
- [配置目录](../../../../docs/config-catalog.zh.md)与生成的客户端检查目录随其他目录在同一次变更中重新生成。

## Verification

类型检查与受影响包的测试覆盖了 `locale`、`ui-theme`、`ui-chat`、`ui-conversation`、`ui-settings-account`、`ui-settings-general`、`ui-agent-preset`、`timeline`、`client-ui-cot-translation`、`cua` 的迁移行为，以及挂载完整包清单的组装客户端测试。文档检查覆盖翻译配对、目录新鲜度与链接。

## Alternatives considered

**与架构同一 PR 迁移。** 否决，因为会扩大评审面，并把机制问题与逐包语义问题混在一起。

**保留页面全局变量作为长期并行通道。** 否决，因为会维持两套配置来源与重复注入代码。

## Consequences

Host 修改对应 volatile 字段无需刷新页面即生效，因此每个已迁移插件都支持热更新。

字段改为 volatile 会使设置表单把它纳入 profile 行，受[实时配置](../../../../packages/boot/app-boot/README.zh.md#profiles)中的钉住规则影响。

跨包读取依赖所属包提供前端面；没有前端面的条目在所属包提供同步配置前继续通过 `configForms` 读取。

`ui-theme` 调色板与字号仍为首屏预注入，设置编辑也仍不在本决定范围内。
