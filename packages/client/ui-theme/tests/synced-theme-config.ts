/** Live Host-synced theme Config for specs that drive ThemeRuntime and apply directly. */
import type { SyncedConfig } from '@deepseek-ai/dsh-client-config/types'
import type { ThemeSettings } from '../src/theme-settings.ts'
import type { ThemeConfig } from '../src/types.ts'

/** Live theme Config plus test controls for Host updates. */
export interface SyncedThemeConfig {
  /** Synced Config object handed to `apply` or `ThemeRuntime`. */
  readonly config: SyncedConfig<ThemeConfig>
  /**
   * Replace the Host's complete synced values and notify only fields whose values changed.
   * @param values - next Host values; omitted fields read undefined.
   */
  set(values: Partial<ThemeSettings>): void
  /** @returns how many field subscribers are currently attached. */
  listenerCount(): number
}

/**
 * Build a live synced theme Config.
 * @param initial - Host values present at activation; omitted fields read undefined.
 * @returns config object, update control, and subscription count.
 */
export function syncedThemeConfig(initial: Partial<ThemeSettings> = {}): SyncedThemeConfig {
  let values: Partial<ThemeSettings> = { ...initial }
  const listeners = new Map<keyof ThemeSettings, Set<() => void>>()
  const subscribe = (field: keyof ThemeSettings) => (listener: () => void): () => void => {
    let fieldListeners = listeners.get(field)
    if (fieldListeners === undefined) {
      fieldListeners = new Set()
      listeners.set(field, fieldListeners)
    }
    fieldListeners.add(listener)
    return () => { fieldListeners.delete(listener) }
  }
  const config: SyncedConfig<ThemeConfig> = {
    preference: {
      get: () => values.preference,
      getSnapshot: () => values.preference,
      subscribe: subscribe('preference'),
    },
    fontSize: {
      get: () => values.fontSize,
      getSnapshot: () => values.fontSize,
      subscribe: subscribe('fontSize'),
    },
    codeFontSize: {
      get: () => values.codeFontSize,
      getSnapshot: () => values.codeFontSize,
      subscribe: subscribe('codeFontSize'),
    },
    terminalFontSize: {
      get: () => values.terminalFontSize,
      getSnapshot: () => values.terminalFontSize,
      subscribe: subscribe('terminalFontSize'),
    },
    textFontFamily: {
      get: () => values.textFontFamily,
      getSnapshot: () => values.textFontFamily,
      subscribe: subscribe('textFontFamily'),
    },
    codeFontFamily: {
      get: () => values.codeFontFamily,
      getSnapshot: () => values.codeFontFamily,
      subscribe: subscribe('codeFontFamily'),
    },
    terminalFontFamily: {
      get: () => values.terminalFontFamily,
      getSnapshot: () => values.terminalFontFamily,
      subscribe: subscribe('terminalFontFamily'),
    },
  }
  return {
    config,
    set: (next) => {
      const nextValues = { ...next }
      const fields = Object.keys({ ...values, ...nextValues }) as (keyof ThemeSettings)[]
      const changed = fields.filter(field => !Object.is(values[field], nextValues[field]))
      if (changed.length === 0) return
      values = nextValues
      for (const field of changed) {
        for (const listener of [...(listeners.get(field) ?? [])]) listener()
      }
    },
    listenerCount: () => {
      let count = 0
      for (const fieldListeners of listeners.values()) count += fieldListeners.size
      return count
    },
  }
}
