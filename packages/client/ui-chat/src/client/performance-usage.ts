/** Performance detail preference, live immediately and reconciled with Host-synced settings. */
import type { SyncedConfig } from '@deepseek-ai/dsh-client-config/types'
import { createSnapshotStore, type SnapshotStore } from '@deepseek-ai/dsh-client-store'
import type { ConfigForm } from '@deepseek-ai/dsh-client-ui-settings/client'
import type { ChatConfig } from '../types.ts'
import { DEFAULT_PERFORMANCE_USAGE, type ChatSettings, type PerformanceUsageMode } from '../chat-settings.ts'

/** Shared live preference for the settings row and chat statistics. */
export class PerformanceUsagePolicy {
  private readonly unsubscribe: () => void
  /** Current choice, defaulting to the schema default until Host-synced values arrive. */
  readonly mode: SnapshotStore<PerformanceUsageMode>

  /**
   * @param config - Host-synced Chat preferences, read at construction and followed live; omitted compositions keep the default.
   * @param writer - durable write surface for explicit user choices.
   */
  constructor(config: SyncedConfig<ChatConfig> | undefined, private readonly writer: Pick<ConfigForm<ChatSettings>, 'set'>) {
    const synced = config?.performanceUsage
    this.mode = createSnapshotStore(synced?.get() ?? DEFAULT_PERFORMANCE_USAGE)
    this.unsubscribe = synced === undefined
      ? () => {}
      : synced.subscribe(() => {
        const accepted = synced.get()
        if (accepted !== undefined) this.mode.set(accepted)
      })
  }

  /** Release the Host-synced subscription. */
  dispose(): void { this.unsubscribe() }

  /**
   * Publish a choice immediately and queue its Host write.
   * @param mode - Statistics detail selected by the user.
   */
  setMode(mode: PerformanceUsageMode): void {
    if (mode === this.mode.getSnapshot()) return
    this.mode.set(mode)
    void this.writer.set('performanceUsage', mode)
  }
}
