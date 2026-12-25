/** Read-only permission preferences follow synced fields, Host defaults, and settings-form presentation. */
import type { SyncedConfig, SyncedConfigRef } from '@deepseek-ai/dsh-client-config/types'
import { createSnapshotStore } from '@deepseek-ai/dsh-client-store'
import { syncedConfig } from '@deepseek-ai/dsh-client-test-runtime'
import type { ConfigForm, ConfigFormSnapshot } from '@deepseek-ai/dsh-client-ui-settings/client'
import { expect, it } from 'vitest'
import type { CuaProfileConfig } from '../src/config-types.ts'
import { cuaInputEnabled, createInputPreference, type CuaPreferences } from '../src/client/input-preference.ts'
import {
  DEFAULT_CUA_BLOCK_ANIMATIONS, DEFAULT_CUA_BLOCK_PREVIEW, DEFAULT_CUA_BLOCK_SYSTEM_INPUT, DEFAULT_CUA_ENABLED,
} from '../src/defaults.ts'

const defaults: CuaPreferences = {
  enabled: DEFAULT_CUA_ENABLED,
  blockSystemInput: DEFAULT_CUA_BLOCK_SYSTEM_INPUT,
  blockPreview: DEFAULT_CUA_BLOCK_PREVIEW,
  blockAnimations: DEFAULT_CUA_BLOCK_ANIMATIONS,
}

const formSnapshot: ConfigFormSnapshot<CuaPreferences> = {
  status: 'ready',
  value: { enabled: false, blockSystemInput: false, blockPreview: true, blockAnimations: true },
  base: {},
  user: {},
  revision: 0,
  writable: true,
}

function liveConfig(initial: Partial<CuaPreferences>) {
  const field = (name: keyof CuaPreferences) => {
    const store = createSnapshotStore<boolean | undefined>(initial[name])
    return {
      source: {
        get: () => store.getSnapshot(),
        getSnapshot: () => store.getSnapshot(),
        subscribe: (listener: () => void) => store.subscribe(listener),
      } satisfies SyncedConfigRef<boolean | undefined>,
      set: (value: boolean | undefined) => { store.set(value) },
    }
  }
  const enabled = field('enabled')
  const blockSystemInput = field('blockSystemInput')
  const blockPreview = field('blockPreview')
  const blockAnimations = field('blockAnimations')
  const config: SyncedConfig<CuaProfileConfig> = {
    enabled: enabled.source,
    blockSystemInput: blockSystemInput.source,
    blockPreview: blockPreview.source,
    blockAnimations: blockAnimations.source,
  }
  return {
    config,
    setEnabled: enabled.set,
    setBlockSystemInput: blockSystemInput.set,
    setBlockPreview: blockPreview.set,
    setBlockAnimations: blockAnimations.set,
  }
}

function controlledForm(initial: ConfigFormSnapshot<CuaPreferences> = formSnapshot) {
  let snapshot = initial
  const listeners = new Set<() => void>()
  const source: Pick<ConfigForm<CuaPreferences>, 'getSnapshot' | 'subscribe'> = {
    getSnapshot: () => snapshot,
    subscribe: (listener) => {
      listeners.add(listener)
      return () => { listeners.delete(listener) }
    },
  }
  return {
    source,
    publish: (next: Partial<ConfigFormSnapshot<CuaPreferences>>) => { snapshot = { ...snapshot, ...next } },
    notify: () => { for (const listener of [...listeners]) listener() },
    listenerCount: () => listeners.size,
  }
}

it('projects synced values over Host defaults, ignores form values, and follows every live change', () => {
  const config = liveConfig({})
  const form = controlledForm()
  const { source, dispose } = createInputPreference(config.config, form.source)
  try {
    expect(source.getSnapshot()).toEqual({ ...formSnapshot, value: defaults })
    expect(cuaInputEnabled(config.config)).toBe(DEFAULT_CUA_ENABLED)

    config.setEnabled(false)
    expect(source.getSnapshot().value).toEqual({ ...defaults, enabled: false })
    expect(cuaInputEnabled(config.config)).toBe(false)
    config.setBlockSystemInput(false)
    expect(source.getSnapshot().value).toEqual({ ...defaults, enabled: false, blockSystemInput: false })
    config.setBlockPreview(true)
    expect(source.getSnapshot().value).toEqual({
      ...defaults, enabled: false, blockSystemInput: false, blockPreview: true,
    })
    config.setBlockAnimations(true)
    const updated = source.getSnapshot()
    expect(updated.value).toEqual({
      enabled: false, blockSystemInput: false, blockPreview: true, blockAnimations: true,
    })

    form.notify()
    expect(source.getSnapshot()).toBe(updated)
    form.publish({ status: 'loading', writable: false, revision: 1 })
    form.notify()
    expect(source.getSnapshot()).toMatchObject({
      status: 'loading', writable: false, revision: 1,
      value: { enabled: false, blockSystemInput: false, blockPreview: true, blockAnimations: true },
    })
  } finally {
    dispose()
  }
  expect(form.listenerCount()).toBe(0)
  const frozen = source.getSnapshot()
  config.setBlockPreview(false)
  form.notify()
  expect(source.getSnapshot()).toBe(frozen)
})

it('uses Host defaults for fields absent from the real syncedConfig helper', () => {
  const config = syncedConfig<CuaProfileConfig>({ enabled: false })
  const form = controlledForm()
  const { source, dispose } = createInputPreference(config, form.source)
  try {
    expect(source.getSnapshot().value).toEqual({ ...defaults, enabled: false })
  } finally {
    dispose()
  }
})
