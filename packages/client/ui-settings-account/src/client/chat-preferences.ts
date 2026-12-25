/** Live lookup of the Chat package's synced preferences used by desktop onboarding. */
import type { Volatile } from '@deepseek-ai/cordis'
import type { SyncedConfig } from '@deepseek-ai/dsh-client-config/types'
import type { TranscriptViewMode } from '@deepseek-ai/dsh-client-ui-chat/client'

/** Package row id of the Chat plugin whose synced preferences onboarding reads. */
export const CHAT_PACKAGE = '@deepseek-ai/dsh-client-ui-chat'

/** Chat preference fields onboarding writes; matches the fields of Chat's Host settings section. */
export interface OnboardingChatPreferences {
  /** Work-details presentation; legacy Host values remain readable. */
  transcriptView?: TranscriptViewMode | 'normal' | 'expanded' | null
  /** Detail level for composer statistics and completed-Turn usage. */
  performanceUsage: 'compact' | 'detailed'
}

/** Chat preferences this plugin reads; mirrors the Chat package's Host Config fields. */
export interface OnboardingChatConfig {
  /** Completed turn transcript presentation. */
  transcriptView: Volatile<OnboardingChatPreferences['transcriptView']>
  /** Performance and usage detail level. */
  performanceUsage: Volatile<OnboardingChatPreferences['performanceUsage']>
}

/** Read-only live view of Chat's synced preferences across Chat activation replacement. */
export interface ChatPreferencesSource {
  /** @returns Chat's current activation Config, or undefined while no Chat activation runs. */
  current(): SyncedConfig<OnboardingChatConfig> | undefined
  /**
   * Observe Chat value, availability, and activation changes.
   * @param listener - invoked after a change.
   * @returns the disposer removing this listener.
   */
  subscribe(listener: () => void): () => void
}

/**
 * Tracks Chat's current activation Config and its two preference fields.
 * `resolveConfigByPackage` replaces its result when Chat is replaced and returns undefined between activations, so
 * every Chat lifecycle notification re-resolves and moves field subscriptions to the new activation.
 */
export class ChatConfigSource implements ChatPreferencesSource {
  private config: SyncedConfig<OnboardingChatConfig> | undefined
  private readonly listeners = new Set<() => void>()
  private readonly offLifecycle: () => void
  private unsubscribes: (() => void)[] = []

  /**
   * @param resolve - reads Chat's current activation Config.
   * @param observeLifecycle - calls its listener after Chat plugin lifecycle changes; returns the disposer.
   */
  constructor(
    private readonly resolve: () => SyncedConfig<OnboardingChatConfig> | undefined,
    observeLifecycle: (listener: () => void) => () => void,
  ) {
    this.offLifecycle = observeLifecycle(() => { this.refresh() })
    this.refresh()
  }

  /** @returns Chat's current activation Config, or undefined while no Chat activation runs or after disposal. */
  current(): SyncedConfig<OnboardingChatConfig> | undefined {
    return this.config
  }

  /**
   * Observe Chat value, availability, and activation changes.
   * @param listener - invoked after a change.
   * @returns the disposer removing this listener.
   */
  subscribe(listener: () => void): () => void {
    this.listeners.add(listener)
    return () => { this.listeners.delete(listener) }
  }

  /** Stop observing plugin lifecycle and field changes and drop every subscriber. */
  dispose(): void {
    this.offLifecycle()
    this.detachFields()
    this.config = undefined
    this.listeners.clear()
  }

  private refresh(): void {
    const next = this.resolve()
    if (next === this.config) return
    this.detachFields()
    this.config = next
    if (next !== undefined) {
      this.unsubscribes = [
        next.transcriptView.subscribe(() => { this.notify() }),
        next.performanceUsage.subscribe(() => { this.notify() }),
      ]
    }
    this.notify()
  }

  private detachFields(): void {
    for (const unsubscribe of this.unsubscribes) unsubscribe()
    this.unsubscribes = []
  }

  private notify(): void {
    for (const listener of [...this.listeners]) listener()
  }
}
