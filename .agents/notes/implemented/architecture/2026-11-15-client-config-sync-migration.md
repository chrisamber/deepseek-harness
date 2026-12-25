# Agent Note: Migrate existing browser configuration reads to configuration sync

Status: implemented

English | [中文](2026-11-15-client-config-sync-migration.zh.md)

## Problem

Before [browser plugin configuration sync](../../../../packages/client/config/README.md), every package whose browser face needed Host configuration implemented its own read. These reads took effect only at page load, duplicated injection code, or used the settings editing channel as a runtime read channel. This Note records the migration of those reads to synced plugin configuration.

## Decision

Browser plugins read Host configuration through one channel. A plugin's top-level `.volatile()` Config fields reach its Client `apply(ctx, config: SyncedConfig<Config>)`; a plugin reading another entry's values calls `ctx.config.resolveConfigByPackage(packageName)`; `configForms` serves only writes and settings presentation.

### Inventory

| Category | Use | Packages and current state |
|---|---|---|
| A. Page globals carry Host configuration | `webserver/index-inject` writes `window.__DSH_*__`, read once when the browser loads | Migrated to volatile Host Config and `SyncedConfig`: `shortcuts`, `ui-sidebar-documentpreview`, `ui-account-notifications`, `ui-settings-models` (onboarding), `connection` (recovery parameters). `ui-settings-account` contact details remain on their page global. |
| B. Runtime values read through `configForms` | The browser subscribes to accepted values of its own or another entry through the settings mirror | Migrated to `SyncedConfig`: `ui-chat`, `ui-conversation`, `locale`, `ui-theme`, `ui-settings-account`, `ui-settings-general`, `ui-agent-preset` (its `ui-settings` read), experimental `timeline`, `client-ui-cot-translation`, `cua`. `client-ui-forge` uses `configForms` only for settings forms of other entries and needs no migration. The `ui-agent-preset` read of the `agent-preset-registry` entry remains on `configForms` because that package has no Client face. |
| C. `Config` declared only on the Client face | The browser exports a schema, but the entry never receives configuration | `ui-context-menu` `resolutionTimeoutMs` and `ui-conversation` `maxConcurrentFileUploads` are top-level volatile fields of their Host schemas, and the Client schemas are removed. |
| D. First-paint pre-injection | The page HTML pre-injects values to avoid a first-paint flash | `ui-theme` palette and font size bootstrap is unchanged. |
| E. Settings editing | Settings pages edit inherited values, overrides, revisions, and writability | Outside this migration; settings pages continue to use `configForms`. |

### Migration rules

- Own reads: plugins reading their own entry read `SyncedConfig`; `configForms` keeps only writes and settings presentation.
- Cross-package reads (for example `ui-agent-preset` reading `ui-settings`, or `ui-settings-account` reading `ui-chat`) use `ctx.config.resolveConfigByPackage(packageName)` and follow the owning activation across appearance, replacement, and removal. A read whose owner has no Client face stays on `configForms`.
- Shared `Config` interfaces live in types-only `src/types.ts` with `Volatile<>` fields; the Host entry keeps the only Schemastery schema, with top-level `.volatile()` fields, and the Client face exports no `Config` schema.
- Every synced field may read `undefined` until a value arrives; each plugin handles the absent value at its read with the Host schema default, and subscribes so changes take effect without a page reload.
- The [config catalog](../../../../docs/config-catalog.md) and generated client inspect catalog are regenerated with the other catalogs in the same change.

## Verification

Typecheck and the affected package suites pin the migrated behaviour across `locale`, `ui-theme`, `ui-chat`, `ui-conversation`, `ui-settings-account`, `ui-settings-general`, `ui-agent-preset`, `timeline`, `client-ui-cot-translation`, `cua`, and the assembled-client fixtures that mount the full roster. Doc gates cover translation pairing, catalog freshness, and links.

## Alternatives considered

**Migrating in the architecture PR.** Rejected because it widens the review and mixes mechanism questions with per-package semantics.

**Keeping page globals as a long-term parallel channel.** Rejected because it keeps two configuration sources and duplicated injection code.

## Consequences

A Host change to a matching volatile field takes effect without a page reload, so every migrated plugin supports live updates.

Making a field volatile brings it into the settings form's profile row, subject to the pinning rules in [profile-owned live configuration](../../../../packages/boot/app-boot/README.md#profiles).

Cross-package reads depend on the owner exposing a Client face; an entry without one keeps reading through `configForms` until its owner exposes synced configuration.

`ui-theme` palette and font sizes remain pre-injected for first paint, and settings editing remains outside this decision.
