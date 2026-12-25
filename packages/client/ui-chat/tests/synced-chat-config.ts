/** Live Host-synced Chat Config for specs that drive the Chat Client face or its preference policies directly. */
import type { SyncedConfig } from '@deepseek-ai/dsh-client-config/types'
import type { ChatSettings } from '../src/chat-settings.ts'
import type { ChatConfig } from '../src/types.ts'

/** Live Chat Config plus test controls for Host updates. */
export interface SyncedChatConfig {
  /** Synced Config object handed to `apply` or a preference policy. */
  readonly config: SyncedConfig<ChatConfig>
  /**
   * Replace the Host's complete synced values and notify only fields whose values changed.
   * @param values - next Host values; omitted fields read undefined.
   */
  set(values: Partial<ChatSettings>): void
  /** @returns how many field subscribers are currently attached. */
  listenerCount(): number
}

/**
 * Build a live synced Chat Config.
 * @param initial - Host values present at activation; omitted fields read undefined.
 * @returns config object, update control, and subscription count.
 */
export function syncedChatConfig(initial: Partial<ChatSettings> = {}): SyncedChatConfig {
  let values: Partial<ChatSettings> = { ...initial }
  const listeners = new Map<keyof ChatConfig, Set<() => void>>()
  const subscribe = (field: keyof ChatConfig) => (listener: () => void): () => void => {
    let fieldListeners = listeners.get(field)
    if (fieldListeners === undefined) {
      fieldListeners = new Set()
      listeners.set(field, fieldListeners)
    }
    fieldListeners.add(listener)
    return () => { fieldListeners.delete(listener) }
  }
  const config: SyncedConfig<ChatConfig> = {
    transcriptView: {
      get: () => values.transcriptView,
      getSnapshot: () => values.transcriptView,
      subscribe: subscribe('transcriptView'),
    },
    collapseTiming: {
      get: () => values.collapseTiming,
      getSnapshot: () => values.collapseTiming,
      subscribe: subscribe('collapseTiming'),
    },
    foldedReplies: {
      get: () => values.foldedReplies,
      getSnapshot: () => values.foldedReplies,
      subscribe: subscribe('foldedReplies'),
    },
    performanceUsage: {
      get: () => values.performanceUsage,
      getSnapshot: () => values.performanceUsage,
      subscribe: subscribe('performanceUsage'),
    },
    linkOpening: {
      get: () => values.linkOpening,
      getSnapshot: () => values.linkOpening,
      subscribe: subscribe('linkOpening'),
    },
  }
  return {
    config,
    set: (next) => {
      const nextValues = { ...next }
      const fields = Object.keys({ ...values, ...nextValues }) as (keyof ChatConfig)[]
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
