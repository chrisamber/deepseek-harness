/** Observable view of the shared Coding Tools preference read from the ui-settings Host Config. */
import type { Volatile } from '@deepseek-ai/cordis'
import type { SyncedConfig, SyncedConfigRef, SyncedConfigService } from '@deepseek-ai/dsh-client-config/types'
import type { ObservableSnapshot } from '@deepseek-ai/dsh-client-store'

/** Package whose Host Config declares the shared Coding Tools preference. */
export const UI_SETTINGS_PACKAGE = '@deepseek-ai/dsh-client-ui-settings'

/** Shared Host Config fields this package reads from ui-settings. */
export interface UiSettingsConfig {
  /** Whether diagnostic views, preset selection and scripted HTML previews are enabled. */
  enabled: Volatile<boolean>
}

/** Context surface needed to read and follow the ui-settings activation's synced Config. */
export interface DeveloperToolsConfigReader {
  /** Read-only lookup of another package's current activation Config. */
  readonly config: Pick<SyncedConfigService, 'resolveConfigByPackage'>
  /** Entry state notifications, which fire when the ui-settings activation is replaced or removed. */
  readonly modules: { readonly entries: { readonly state: Pick<ObservableSnapshot<unknown>, 'subscribe'> } }
}

/**
 * Read the latest Coding Tools value from the ui-settings activation's synced Config.
 * @param ctx - context providing the read-only Config lookup.
 * @returns the Host value, or undefined when no activation or value exists.
 */
export function readDeveloperToolsEnabled(ctx: Pick<DeveloperToolsConfigReader, 'config'>): boolean | undefined {
  const config: SyncedConfig<UiSettingsConfig> | undefined =
    ctx.config.resolveConfigByPackage<UiSettingsConfig>(UI_SETTINGS_PACKAGE)
  return config?.enabled.get()
}

/**
 * Build an observable that follows the live Coding Tools value from ui-settings and rebinds to a
 * replacement activation's Config when the row is replaced. An absent activation or value reads false.
 * @param ctx - context providing the Config lookup and entry state.
 * @returns an observable whose snapshot is the current enablement.
 */
export function createDeveloperToolsSource(ctx: DeveloperToolsConfigReader): ObservableSnapshot<boolean> {
  const resolve = (): SyncedConfigRef<boolean | undefined> | undefined =>
    ctx.config.resolveConfigByPackage<UiSettingsConfig>(UI_SETTINGS_PACKAGE)?.enabled
  const read = (): boolean => readDeveloperToolsEnabled(ctx) === true
  return {
    getSnapshot: read,
    subscribe: (listener) => {
      let previous = read()
      let bound: SyncedConfigRef<boolean | undefined> | undefined
      let offRef: (() => void) | undefined
      const notify = (): void => {
        const next = read()
        if (next === previous) return
        previous = next
        listener()
      }
      const bind = (): void => {
        const ref = resolve()
        if (ref === bound) return
        offRef?.()
        bound = ref
        offRef = ref?.subscribe(notify)
      }
      bind()
      const offState = ctx.modules.entries.state.subscribe(() => {
        bind()
        notify()
      })
      return () => {
        offState()
        offRef?.()
      }
    },
  }
}
