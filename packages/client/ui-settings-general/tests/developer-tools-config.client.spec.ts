/** The Coding Tools observable follows ui-settings' synced Host Config across value and activation changes. */
import { describe, expect, it, vi } from 'vitest'
import type { SyncedConfig, SyncedConfigValues } from '@deepseek-ai/dsh-client-config/types'
import { SyncedConfigEntry } from '@deepseek-ai/dsh-client-modules/src/client/synced-config.ts'
import {
  createDeveloperToolsSource,
  readDeveloperToolsEnabled,
  UI_SETTINGS_PACKAGE,
  type DeveloperToolsConfigReader,
} from '../src/client/developer-tools-config.ts'

/** One activation's entry and the Config object its apply would receive. */
function activation(values: SyncedConfigValues) {
  const entry = new SyncedConfigEntry(values)
  return { entry, config: entry.activate() }
}

/** Stand-in for Client Modules' Config lookup and entry state notifications. */
function reader() {
  const listeners = new Set<() => void>()
  const requested: string[] = []
  let config: object | undefined
  const ctx: DeveloperToolsConfigReader = {
    config: {
      resolveConfigByPackage: <C>(packageName: string): SyncedConfig<C> | undefined => {
        requested.push(packageName)
        const resolved = packageName === UI_SETTINGS_PACKAGE ? config : undefined
        return resolved as SyncedConfig<C> | undefined
      },
    },
    modules: {
      entries: {
        state: {
          subscribe: (listener) => {
            listeners.add(listener)
            return () => { listeners.delete(listener) }
          },
        },
      },
    },
  }
  const setConfig = (next: object | undefined): void => { config = next }
  const notify = (): void => {
    for (const listener of [...listeners]) listener()
  }
  return { ctx, requested, setConfig, notify }
}

describe('developer-tools-config', () => {
  it('reads the ui-settings activation and reports absent values as undefined', () => {
    const { ctx, requested, setConfig } = reader()
    expect(readDeveloperToolsEnabled(ctx)).toBeUndefined()

    setConfig(activation({}).config)
    expect(readDeveloperToolsEnabled(ctx)).toBeUndefined()

    setConfig(activation({ enabled: false }).config)
    expect(readDeveloperToolsEnabled(ctx)).toBe(false)

    setConfig(activation({ enabled: true }).config)
    expect(readDeveloperToolsEnabled(ctx)).toBe(true)
    expect(new Set(requested)).toEqual(new Set([UI_SETTINGS_PACKAGE]))
  })

  it('follows value changes and releases both subscriptions on unsubscribe', () => {
    const { ctx, setConfig, notify } = reader()
    const source = createDeveloperToolsSource(ctx)
    expect(source.getSnapshot()).toBe(false)
    const first = vi.fn()
    const second = vi.fn()
    const offFirst = source.subscribe(first)
    const offSecond = source.subscribe(second)

    const current = activation({ enabled: false })
    setConfig(current.config)
    notify()
    expect(source.getSnapshot()).toBe(false)
    expect(first).not.toHaveBeenCalled()
    expect(second).not.toHaveBeenCalled()

    current.entry.update({ enabled: true })
    expect(source.getSnapshot()).toBe(true)
    expect(first).toHaveBeenCalledOnce()
    expect(second).toHaveBeenCalledOnce()

    notify()
    current.entry.update({ enabled: true })
    expect(first).toHaveBeenCalledOnce()

    current.entry.update({})
    expect(source.getSnapshot()).toBe(false)
    expect(first).toHaveBeenCalledTimes(2)
    expect(second).toHaveBeenCalledTimes(2)

    offFirst()
    notify()
    current.entry.update({ enabled: true })
    expect(source.getSnapshot()).toBe(true)
    expect(first).toHaveBeenCalledTimes(2)
    expect(second).toHaveBeenCalledTimes(3)

    offSecond()
    current.entry.update({})
    expect(first).toHaveBeenCalledTimes(2)
    expect(second).toHaveBeenCalledTimes(3)
  })

  it('rebinds to replacement activations and treats removal as disabled', () => {
    const { ctx, setConfig, notify } = reader()
    const source = createDeveloperToolsSource(ctx)
    const listener = vi.fn()
    setConfig(activation({ enabled: false }).config)
    const off = source.subscribe(listener)
    expect(source.getSnapshot()).toBe(false)

    const second = activation({ enabled: false })
    setConfig(second.config)
    notify()
    expect(source.getSnapshot()).toBe(false)
    expect(listener).not.toHaveBeenCalled()

    second.entry.update({ enabled: true })
    expect(source.getSnapshot()).toBe(true)
    expect(listener).toHaveBeenCalledOnce()

    setConfig(undefined)
    notify()
    expect(source.getSnapshot()).toBe(false)
    expect(listener).toHaveBeenCalledTimes(2)

    const third = activation({ enabled: true })
    setConfig(third.config)
    notify()
    expect(source.getSnapshot()).toBe(true)
    expect(listener).toHaveBeenCalledTimes(3)

    off()
  })
})
