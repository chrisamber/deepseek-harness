/** Live Host-synced account and Chat preference Configs for specs that drive the onboarding controller directly. */
import type { SyncedConfig, SyncedConfigRef } from '@deepseek-ai/dsh-client-config/types'
import type { OnboardingProgress } from '../src/onboarding-settings.ts'
import type { AccountConfig } from '../src/types.ts'
import type { OnboardingChatConfig, OnboardingChatPreferences } from '../src/client/chat-preferences.ts'

/** Live account progress Config plus test controls for Host updates. */
export interface SyncedAccountConfig {
  /** Synced Config object handed to the onboarding controller. */
  readonly config: SyncedConfig<AccountConfig>
  /**
   * Replace the Host's complete synced progress values and notify only fields whose values changed.
   * @param values - next Host values; omitted fields read undefined.
   */
  set(values: Partial<OnboardingProgress>): void
  /** @returns how many field subscribers are currently attached. */
  listenerCount(): number
}

/**
 * Build a live synced account Config.
 * @param initial - Host progress present at activation; omitted fields read undefined.
 * @returns config object, update control, and subscription count.
 */
export function syncedAccountConfig(initial: Partial<OnboardingProgress> = {}): SyncedAccountConfig {
  let values: Partial<OnboardingProgress> = { ...initial }
  const listeners = new Map<keyof OnboardingProgress, Set<() => void>>()
  const subscribe = (field: keyof OnboardingProgress) => (listener: () => void): () => void => {
    let fieldListeners = listeners.get(field)
    if (fieldListeners === undefined) {
      fieldListeners = new Set()
      listeners.set(field, fieldListeners)
    }
    fieldListeners.add(listener)
    return () => { fieldListeners.delete(listener) }
  }
  const fields = ['version', 'step', 'purpose', 'process', 'completion', 'usage', 'developerTools'] as const satisfies readonly (keyof OnboardingProgress)[]
  const config: SyncedConfig<AccountConfig> = {
    version: { get: () => values.version, getSnapshot: () => values.version, subscribe: subscribe('version') },
    step: { get: () => values.step, getSnapshot: () => values.step, subscribe: subscribe('step') },
    purpose: { get: () => values.purpose, getSnapshot: () => values.purpose, subscribe: subscribe('purpose') },
    process: { get: () => values.process, getSnapshot: () => values.process, subscribe: subscribe('process') },
    completion: { get: () => values.completion, getSnapshot: () => values.completion, subscribe: subscribe('completion') },
    usage: { get: () => values.usage, getSnapshot: () => values.usage, subscribe: subscribe('usage') },
    developerTools: { get: () => values.developerTools, getSnapshot: () => values.developerTools, subscribe: subscribe('developerTools') },
  }
  return {
    config,
    set: (next) => {
      const previous = values
      values = { ...next }
      const changed = fields.filter(field => !Object.is(previous[field], next[field]))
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

/** Live Chat preference Config plus test controls for Host updates. */
export interface SyncedChatPreferences {
  /** Synced Config object handed to the Chat config source. */
  readonly config: SyncedConfig<OnboardingChatConfig>
  /**
   * Replace the Host's complete synced Chat values and notify only fields whose values changed.
   * @param values - next Host values; omitted fields read undefined.
   */
  set(values: Partial<OnboardingChatPreferences>): void
  /** @returns how many field subscribers are currently attached. */
  listenerCount(): number
}

/**
 * Build a live synced Chat preference Config.
 * @param initial - Host values present at activation; omitted fields read undefined.
 * @returns config object, update control, and subscription count.
 */
export function syncedChatPreferences(initial: Partial<OnboardingChatPreferences> = {}): SyncedChatPreferences {
  let values: Partial<OnboardingChatPreferences> = { ...initial }
  const listeners = new Map<keyof OnboardingChatPreferences, Set<() => void>>()
  const subscribe = (field: keyof OnboardingChatPreferences) => (listener: () => void): (() => void) => {
    let fieldListeners = listeners.get(field)
    if (fieldListeners === undefined) {
      fieldListeners = new Set()
      listeners.set(field, fieldListeners)
    }
    fieldListeners.add(listener)
    return () => { fieldListeners.delete(listener) }
  }
  const transcriptView: SyncedConfigRef<OnboardingChatPreferences['transcriptView'] | undefined> = {
    get: () => values.transcriptView,
    getSnapshot: () => values.transcriptView,
    subscribe: subscribe('transcriptView'),
  }
  const performanceUsage: SyncedConfigRef<OnboardingChatPreferences['performanceUsage'] | undefined> = {
    get: () => values.performanceUsage,
    getSnapshot: () => values.performanceUsage,
    subscribe: subscribe('performanceUsage'),
  }
  return {
    config: { transcriptView, performanceUsage },
    set: (next) => {
      const previous = values
      values = { ...next }
      for (const field of ['transcriptView', 'performanceUsage'] as const) {
        if (Object.is(previous[field], next[field])) continue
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
