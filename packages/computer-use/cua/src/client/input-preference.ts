/** Read-only ui-cua switches projected from the Host-synced Config for the permission and plugin controls. */
import type { SyncedConfig } from '@deepseek-ai/dsh-client-config/types'
import { createSnapshotStore, type ObservableSnapshot } from '@deepseek-ai/dsh-client-store'
import type { ConfigForm, ConfigFormSnapshot } from '@deepseek-ai/dsh-client-ui-settings/client'
import {
  DEFAULT_CUA_BLOCK_ANIMATIONS, DEFAULT_CUA_BLOCK_PREVIEW, DEFAULT_CUA_BLOCK_SYSTEM_INPUT, DEFAULT_CUA_ENABLED,
} from '../defaults.ts'
import type { CuaProfileConfig } from '../config-types.ts'

/** Fields of the ui-cua profile entry that the permission page edits. */
export interface CuaPreferences {
  enabled: boolean
  blockSystemInput: boolean
  blockPreview: boolean
  blockAnimations: boolean
}

/** Read-only ui-cua switch view consumed by the permission and plugin controls. */
export type CuaInputPreference = ObservableSnapshot<ConfigFormSnapshot<CuaPreferences>>

/**
 * Read whether native Computer Use is enabled, using the Host schema default until a synced value arrives.
 * @param config - Host-synced ui-cua fields.
 * @returns Whether the ui-cua profile entry is enabled.
 */
export function cuaInputEnabled(config: SyncedConfig<CuaProfileConfig>): boolean {
  return config.enabled.get() ?? DEFAULT_CUA_ENABLED
}

/** Read all four ui-cua switches, falling back to the Host schema defaults for absent values. */
function readPreferences(config: SyncedConfig<CuaProfileConfig>): CuaPreferences {
  return {
    enabled: cuaInputEnabled(config),
    blockSystemInput: config.blockSystemInput.get() ?? DEFAULT_CUA_BLOCK_SYSTEM_INPUT,
    blockPreview: config.blockPreview.get() ?? DEFAULT_CUA_BLOCK_PREVIEW,
    blockAnimations: config.blockAnimations.get() ?? DEFAULT_CUA_BLOCK_ANIMATIONS,
  }
}

/** Whether two switch sets hold the same values. */
function samePreferences(left: CuaPreferences, right: CuaPreferences): boolean {
  return left.enabled === right.enabled
    && left.blockSystemInput === right.blockSystemInput
    && left.blockPreview === right.blockPreview
    && left.blockAnimations === right.blockAnimations
}

/**
 * Present the Host-synced ui-cua switches in the form snapshot shape the permission controls render, following every
 * synced field live while the settings form contributes only write readiness, writability and revision presentation.
 * @param config - Host-synced ui-cua fields, each followed live.
 * @param form - ui-cua settings form supplying write presentation.
 * @returns The observable preference view and a disposer releasing every subscription.
 */
export function createInputPreference(
  config: SyncedConfig<CuaProfileConfig>,
  form: Pick<ConfigForm<CuaPreferences>, 'getSnapshot' | 'subscribe'>,
): { readonly source: CuaInputPreference; dispose: () => void } {
  let formSnapshot = form.getSnapshot()
  let value = readPreferences(config)
  const store = createSnapshotStore<ConfigFormSnapshot<CuaPreferences>>({ ...formSnapshot, value })
  const refresh = (): void => {
    const nextForm = form.getSnapshot()
    const nextValue = readPreferences(config)
    if (nextForm === formSnapshot && samePreferences(value, nextValue)) return
    formSnapshot = nextForm
    value = nextValue
    store.set({ ...formSnapshot, value })
  }
  const stops = [
    form.subscribe(refresh),
    config.enabled.subscribe(refresh),
    config.blockSystemInput.subscribe(refresh),
    config.blockPreview.subscribe(refresh),
    config.blockAnimations.subscribe(refresh),
  ]
  return {
    source: store,
    dispose: () => { for (const stop of stops) stop() },
  }
}
