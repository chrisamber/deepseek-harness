/** Live Host-synced Timeline Config for Client specs; mutable stores stand in for Host updates. */
import type { SyncedConfig } from '@deepseek-ai/dsh-client-config/types'
import { createSnapshotStore } from '@deepseek-ai/dsh-client-store'
import type { SnapshotStore } from '@deepseek-ai/dsh-client-store'
import type { TimelineConfig, TimelineConfigValues } from '../src/types.ts'

/** Initial values for a synced Timeline Config; an explicit undefined models an absent Host value. */
export type TimelineConfigInitial = {
  [K in keyof TimelineConfigValues]?: TimelineConfigValues[K] | undefined
}

/** Mutable backing store for each synced top-level Host Config field. */
type FieldStores = {
  readonly [K in keyof TimelineConfig]: SnapshotStore<TimelineConfigValues[K] | undefined>
}

/** Synced Timeline Config handed to `apply`, plus stores that model Host updates. */
export interface LiveTimelineConfig {
  /** Synced Config object passed as Client `apply`'s second argument. */
  readonly config: SyncedConfig<TimelineConfig>
  /** Mutable backing store for each top-level Host Config field. */
  readonly stores: FieldStores
}

function fieldStore<K extends keyof TimelineConfig>(
  initial: TimelineConfigInitial,
  key: K,
): SnapshotStore<TimelineConfigValues[K] | undefined> {
  return createSnapshotStore<TimelineConfigValues[K] | undefined>(initial[key], { flush: 'sync' })
}

/**
 * Build a live synced Config for a Timeline Client spec.
 * @param initial - values present when the Client activates; omitted fields stay undefined.
 * @returns the Config passed to `apply` and one mutable store per field.
 */
export function createSyncedTimelineConfig(initial: TimelineConfigInitial = {}): LiveTimelineConfig {
  const reportsEnabled = fieldStore(initial, 'reportsEnabled')
  const intervalMs = fieldStore(initial, 'intervalMs')
  const rollupFactors = fieldStore(initial, 'rollupFactors')
  const language = fieldStore(initial, 'language')
  const progressDecimals = fieldStore(initial, 'progressDecimals')
  const segmentedProgress = fieldStore(initial, 'segmentedProgress')
  const allowTodo = fieldStore(initial, 'allowTodo')
  const autoOpenSidebar = fieldStore(initial, 'autoOpenSidebar')
  const reminderIterations = fieldStore(initial, 'reminderIterations')
  const taskPrompt = fieldStore(initial, 'taskPrompt')
  const summaryPrompt = fieldStore(initial, 'summaryPrompt')
  const levelPrompts = fieldStore(initial, 'levelPrompts')
  const config: SyncedConfig<TimelineConfig> = {
    reportsEnabled: {
      get: () => reportsEnabled.getSnapshot(),
      getSnapshot: () => reportsEnabled.getSnapshot(),
      subscribe: listener => reportsEnabled.subscribe(listener),
    },
    intervalMs: {
      get: () => intervalMs.getSnapshot(),
      getSnapshot: () => intervalMs.getSnapshot(),
      subscribe: listener => intervalMs.subscribe(listener),
    },
    rollupFactors: {
      get: () => rollupFactors.getSnapshot(),
      getSnapshot: () => rollupFactors.getSnapshot(),
      subscribe: listener => rollupFactors.subscribe(listener),
    },
    language: {
      get: () => language.getSnapshot(),
      getSnapshot: () => language.getSnapshot(),
      subscribe: listener => language.subscribe(listener),
    },
    progressDecimals: {
      get: () => progressDecimals.getSnapshot(),
      getSnapshot: () => progressDecimals.getSnapshot(),
      subscribe: listener => progressDecimals.subscribe(listener),
    },
    segmentedProgress: {
      get: () => segmentedProgress.getSnapshot(),
      getSnapshot: () => segmentedProgress.getSnapshot(),
      subscribe: listener => segmentedProgress.subscribe(listener),
    },
    allowTodo: {
      get: () => allowTodo.getSnapshot(),
      getSnapshot: () => allowTodo.getSnapshot(),
      subscribe: listener => allowTodo.subscribe(listener),
    },
    autoOpenSidebar: {
      get: () => autoOpenSidebar.getSnapshot(),
      getSnapshot: () => autoOpenSidebar.getSnapshot(),
      subscribe: listener => autoOpenSidebar.subscribe(listener),
    },
    reminderIterations: {
      get: () => reminderIterations.getSnapshot(),
      getSnapshot: () => reminderIterations.getSnapshot(),
      subscribe: listener => reminderIterations.subscribe(listener),
    },
    taskPrompt: {
      get: () => taskPrompt.getSnapshot(),
      getSnapshot: () => taskPrompt.getSnapshot(),
      subscribe: listener => taskPrompt.subscribe(listener),
    },
    summaryPrompt: {
      get: () => summaryPrompt.getSnapshot(),
      getSnapshot: () => summaryPrompt.getSnapshot(),
      subscribe: listener => summaryPrompt.subscribe(listener),
    },
    levelPrompts: {
      get: () => levelPrompts.getSnapshot(),
      getSnapshot: () => levelPrompts.getSnapshot(),
      subscribe: listener => levelPrompts.subscribe(listener),
    },
  }
  return {
    config,
    stores: {
      reportsEnabled,
      intervalMs,
      rollupFactors,
      language,
      progressDecimals,
      segmentedProgress,
      allowTodo,
      autoOpenSidebar,
      reminderIterations,
      taskPrompt,
      summaryPrompt,
      levelPrompts,
    },
  }
}
