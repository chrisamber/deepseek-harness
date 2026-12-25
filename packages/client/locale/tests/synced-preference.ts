/** Live Host-synced locale preference Config for specs that drive LocaleRuntime and apply directly. */
import type { SyncedConfig, SyncedConfigRef } from '@deepseek-ai/dsh-client-config/types'
import type { LocaleConfig } from '../src/types.ts'

/** Live preference reference plus test controls for Host updates. */
export interface SyncedLocalePreference {
  /** Synced Config object handed to the Client `apply`. */
  readonly config: SyncedConfig<LocaleConfig>
  /** Preference reference handed to `LocaleRuntime`. */
  readonly preference: SyncedConfigRef<string | undefined>
  /**
   * Replace the Host preference and notify active subscribers.
   * @param preference - next Host preference; undefined clears it.
   */
  set(preference: string | undefined): void
  /** @returns how many subscribers are currently attached. */
  listenerCount(): number
}

/**
 * Build a live synced preference Config.
 * @param initial - Host preference present at activation; omission models an absent value.
 * @returns config object, reference, and update controls.
 */
export function syncedLocalePreference(initial?: string): SyncedLocalePreference {
  let value = initial
  const listeners = new Set<() => void>()
  const preference: SyncedConfigRef<string | undefined> = {
    get: () => value,
    getSnapshot: () => value,
    subscribe: (listener) => {
      listeners.add(listener)
      return () => { listeners.delete(listener) }
    },
  }
  return {
    config: { preference },
    preference,
    set: (next) => {
      if (next === value) return
      value = next
      for (const listener of [...listeners]) listener()
    },
    listenerCount: () => listeners.size,
  }
}
