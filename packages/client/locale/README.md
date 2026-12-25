---
description: "Localization for the web GUI: language preferences, browser-derived fallback, typed namespace dictionaries, and the framework translation seat, for users and plugin authors."
kind: "package-reference"
---

# @deepseek-ai/dsh-client-locale

English | [中文](README.zh.md)

## Summary

Use `dsh-client-locale` to switch the web GUI between the shipped English, Chinese, Japanese, Spanish, French, German, Russian, and Brazilian Portuguese (`pt`, including `pt-PT` browser requests) locales or languages added by client plugins. User selections take effect immediately; every authenticated browser persists them as `locale.preference` in `$DSH_HOME/cordis.patch.yml` through the Host settings service, and the Host's synced volatile field updates open pages without a reload. New browsers use the first supported language the browser requests until the Host-synced preference arrives. Plugin authors add typed namespace dictionaries and translate through the public locale API; slot-rendered copy updates without a reload.

## Table of Contents

- [Use this package](#use-this-package)
- [Understand the implementation](#understand-the-implementation)
- [Further Exploration](#further-exploration)
- [Model Experience](#model-experience)
- [Known Limitations and Deferred Work](#known-limitations-and-deferred-work)
- [Dev Note](#dev-note)

-----

<a id="use-this-package"></a>
## Use this package

Use it wherever the web GUI needs a language switch or translated copy: the shipped settings row covers users, and plugin authors register their own dictionaries. Nothing needs configuration to mount — the package activates with the client tree.

### Choosing a language

The Language row uses a smaller label gutter in narrow browser settings; Windows and macOS desktop windows retain the standard spacing.

Open Settings → General and select a registered language. The active locale is applied immediately: the UI copy switches, `<html lang>` points at the external id or built-in document tag, and the choice is written to the durable settings section. The Host `Config` declares `preference` as a volatile field, synced to the browser through [Client Modules](../modules/README.md#synced-plugin-configuration); a change made on the Host reaches open pages without a reload, and clearing the preference returns to automatic selection. A browser without an explicit Host preference selects the first registered language that matches `navigator` by full tag and then primary subtag, falling back to English. A stored external locale waits for its definition to register instead of becoming active while unavailable.

Native shells may provide `__DSH_LOCALE__` with an asynchronous `read()` and an `onChange(locale)` callback. Initialization supplies the current Host preference and ordered OS languages before the Client mounts. Automatic selection stays provisional, and reading native initialization never writes `locale.preference`. Once the Host-synced preference arrives it supersedes the bootstrap preference; while no Host preference exists, the bootstrap preference stands in, and clearing a Host preference returns to automatic selection using the ordered OS languages. A fresh read on each page load prevents a stale preload preference after reload. Ordinary browsers keep navigator-based detection.

### Registering a dictionary

Call `ctx.locale.register(ns, { zh, en, ja })` with a namespace merged into `LocaleNamespaceMap`; the compiler checks every key against the namespace's typed key union and requires both baseline locales (`zh` and `en`). Additional locale ids are optional, and their dictionaries are checked against the same namespace keys. Consumers translate through `ctx.locale.bind(ns)` or the framework-injected `t` seat. A dictionary registered after the UI is already mounted is picked up without a remount. Preserve named placeholders, slash commands, and API field names verbatim in translations; `pnpm run check:i18n` checks first-party dictionaries and rejects zero-width spaces (U+200B) and byte-order marks (U+FEFF) in locale resources.

### Resolving package text

Use `ctx.locale.resolveText(text)` for [`LocalizedText`](../../util/package-manifest/README.md), such as installed plugin titles and descriptions. Literal strings are returned unchanged. Translation maps use lowercase language ids, require an `en` fallback, and follow the active language's declared fallback chain. They do not consult or register namespace dictionaries.

### Registering a language pack

An external client plugin registers the language definition and each translated namespace as owned effects; definitions and dictionaries may register in either order:

```js
export const inject = ['locale']

export function apply(ctx) {
  ctx.effect(
    () => ctx.locale.addLanguage({ id: 'it', label: 'Italiano', fallback: 'en' }),
    'my-locale: language',
  )
  ctx.effect(
    () => ctx.locale.register('common', 'it', {
      cancel: 'Annulla',
      close: 'Chiudi',
    }),
    'my-locale: common dictionary',
  )
}
```

An external id is a non-empty ASCII BCP 47-style tag. Its fallback must already be registered, and the chain must terminate at `en`; unknown targets, duplicate ids, and cycles fail at registration. Lookup walks the fallback chain in the requested namespace, repeats it in `common`, then displays the key. Unloading a definition removes it from the selector and returns an active selection to the available browser/default locale.

### What the Host half does

Every authenticated browser persists the preference through the Host settings service under the shared [settings scope policy](../ui-settings/README.md). The Host `Config` declares `preference` as a top-level volatile field; Client Modules projects that field to the Client face as a `SyncedConfig`, and the Client face exports no `Config` schema. The plugin disables its generated Settings page (`settings.configure({ auto: false })`) because the Language row owns that surface.

-----

<a id="understand-the-implementation"></a>
## Understand the implementation

<details>
<summary>Implementation internals — click to expand</summary>

This section explains how the locale service is built; observable behavior is covered in [Use this package](#use-this-package).

### Design concept

One `LocaleRuntime` owns the preference and the dictionary registry, and is itself the slot system's `LocaleFace`: `getSnapshot`/`subscribe` back the framework-injected `t` seat through `ctx.slots.installLocale`. It adopts the Host-synced `preference` at construction, follows live updates through a plugin-owned subscription, and writes explicit selections through the settings form. The immutable snapshot carries the active locale, the selectable locales, and a monotonic revision; dictionary registration and locale switches both advance the revision, but only a switch emits the `locale/change` event. Product-authored Client UI text must enter through these typed dictionaries or an already-localized primitive prop; [`verify-client-ui-i18n`](../../../scripts/verify-client-ui-i18n.ts) enforces that source ownership.

### Preference resolution

The provisional locale comes from the browser (`navigator.languages` matched by full tag and then primary subtag, English as the fallback) or from ordered OS languages supplied by native initialization; it stands in while no explicit preference applies. The Host-synced `preference` is read at activation and followed live through its subscription: an activation with a synced value takes it, an activation without one falls back to a native bootstrap preference when present, and each subscribed update adopts the latest value, including clearing back to the provisional locale. A stored external locale waits for its definition to register. `setLocale` is the only write entry; it persists through the durable settings form even when the id already matches the active locale, because the active value may be provisional and must survive a different browser sharing the same home.

### Dictionary lookup

Document language synchronization writes `<html lang>` only when its value changes; dictionary-only revisions leave the attribute untouched.

The typed object form requires complete dictionaries for both baseline locales. The per-locale form lets language packs register each namespace independently. For each key, lookup walks the active language's declared fallback chain in the requested namespace, repeats that chain in `common`, then displays the key itself. Bound translate functions retain stable identity per namespace so they can ride inject surfaces without breaking memoization.

### Source map

| File | Role |
|---|---|
| [`src/client/index.ts`](src/client/index.ts) | `LocaleRuntime`, synced preference adoption, dictionary registry, Language row registration, `locale/change` event |
| [`src/index.ts`](src/index.ts) | Node half: declares the volatile Host `Config` (`preference`) and disables the generated Settings page |
| [`src/types.ts`](src/types.ts) | Shared `LocaleConfig` type for the Host and Client faces |
| [`src/locale-settings.ts`](src/locale-settings.ts) | The durable schema for `locale.preference` |
| [`src/locales/`](src/locales/) | The shipped language dictionaries |

</details>

-----

<a id="further-exploration"></a>
## Further Exploration

Read these when the locale contract is not enough: the slot face it implements, the synchronized configuration projection that delivers the Host preference, the settings service that stores it, and the browser group it belongs to.

- [Client slot system](../ui-slots/README.md) — the slot model and the `LocaleFace` seat this package implements.
- [Client Modules](../modules/README.md#synced-plugin-configuration) — synchronized plugin configuration and the Host-to-browser projection that carries `locale.preference`.
- [Settings group map](../../settings/README.md) — the settings service that stores the preference.
- [Client group map](../README.md) — the browser half this package belongs to.

-----

<a id="model-experience"></a>
## Model Experience

None, as the locale service is a browser-side UI plugin layer that registers nothing model-facing.

#### KV Cache effect

None; this package neither assembles nor sends a provider request.

## Known Limitations and Deferred Work

<a id="known-limitations-and-deferred-work"></a>


These limits define where localization is incomplete or frozen at registration time. They are current package constraints, not a task backlog.

- **Registry-held text reads its translation once** — copy captured at registration time outside the slot render path (e.g. the `/model` command description in the command registry) keeps the language it was registered under until re-registration; slot-rendered copy follows switches live.
- **Language packs own language-specific behavior** — the registry supplies selection, persistence, browser matching, key fallback, and `<html lang>`; it does not add plural rules or bidirectional layout.

<a id="dev-note"></a>
### Dev Note

<details>
<summary>Working context for maintainers — click to expand</summary>

None.

</details>
