/** Independent work-details preferences: Host-synced reads and local choices persisted through the settings form. */

import type { SyncedConfig } from '@deepseek-ai/dsh-client-config/types'
import { createSnapshotStore, type SnapshotStore } from '@deepseek-ai/dsh-client-store'
import type { ConfigForm } from '@deepseek-ai/dsh-client-ui-settings/client'
import type { ChatConfig } from '../types.ts'
import type { CollapseTiming, FoldedReplies } from './presentation-policy.ts'
import {
  COLLAPSE_TIMING_FIELD, DEFAULT_COLLAPSE_TIMING, DEFAULT_FOLDED_REPLIES, FOLDED_REPLIES_FIELD,
  DEFAULT_TRANSCRIPT_VIEW_MODE, LEGACY_TRANSCRIPT_VIEW_MODE, LEGACY_EXPANDED_TRANSCRIPT_VIEW_MODE,
  TRANSCRIPT_VIEW_FIELD, TRANSCRIPT_VIEW_MODES, type ChatSettings, type TranscriptViewMode,
} from '../chat-settings.ts'

/** Resolve a saved or synchronized mode; legacy values read as Detailed and missing or unknown values use the client default. */
function resolveTranscriptViewMode(saved: string | null | undefined, fallback: TranscriptViewMode): TranscriptViewMode {
  if (saved === LEGACY_TRANSCRIPT_VIEW_MODE || saved === LEGACY_EXPANDED_TRANSCRIPT_VIEW_MODE) return 'detailed'
  return TRANSCRIPT_VIEW_MODES.find(mode => mode === saved) ?? fallback
}

/** Live work-details preference consumed by Chat and its Settings row. */
export class TranscriptViewPolicy {
  private readonly unsubscribes: (() => void)[]
  /** Reactive current mode, including the client default before Host-synced values arrive. */
  readonly mode: SnapshotStore<TranscriptViewMode>
  /** Reactive collapse timing, defaulting to completion until Host-synced values arrive. */
  readonly collapseTiming: SnapshotStore<CollapseTiming>
  /** Reactive folded-reply choice, keeping every reply until Host-synced values arrive. */
  readonly foldedReplies: SnapshotStore<FoldedReplies>

  /**
   * @param config - Host-synced Chat preferences, read at construction and followed live; omitted compositions keep the client defaults.
   * @param writer - durable write surface for explicit user choices.
   * @param defaultMode - presentation used without an explicit saved mode.
   */
  constructor(
    config: SyncedConfig<ChatConfig> | undefined,
    private readonly writer: Pick<ConfigForm<ChatSettings>, 'set'>,
    private readonly defaultMode: TranscriptViewMode = DEFAULT_TRANSCRIPT_VIEW_MODE,
  ) {
    const synced = config
    this.mode = createSnapshotStore(resolveTranscriptViewMode(synced?.transcriptView.get(), defaultMode))
    this.collapseTiming = createSnapshotStore(synced?.collapseTiming.get() ?? DEFAULT_COLLAPSE_TIMING)
    this.foldedReplies = createSnapshotStore(synced?.foldedReplies.get() ?? DEFAULT_FOLDED_REPLIES)
    this.unsubscribes = synced === undefined
      ? []
      : [
        synced.transcriptView.subscribe(() => { this.adoptMode(synced.transcriptView.get()) }),
        synced.collapseTiming.subscribe(() => { this.adoptCollapseTiming(synced.collapseTiming.get()) }),
        synced.foldedReplies.subscribe(() => { this.adoptFoldedReplies(synced.foldedReplies.get()) }),
      ]
  }

  /** Release the Host-synced subscriptions. */
  dispose(): void {
    for (const unsubscribe of this.unsubscribes) unsubscribe()
  }

  /**
   * Publish and persist one explicit user choice.
   * @param mode - Compact, Standard, Detailed, or Verbose work details.
   */
  setMode(mode: TranscriptViewMode): void {
    if (this.mode.getSnapshot() === mode) return
    this.mode.set(mode)
    void this.writer.set(TRANSCRIPT_VIEW_FIELD, mode)
  }

  /**
   * Publish and persist collapse timing without changing the work-details mode.
   * @param timing - immediate completion folding or deferred folding at the next input.
   */
  setCollapseTiming(timing: CollapseTiming): void {
    if (this.collapseTiming.getSnapshot() === timing) return
    this.collapseTiming.set(timing)
    void this.writer.set(COLLAPSE_TIMING_FIELD, timing)
  }

  /**
   * Publish and persist which Assistant replies stay visible in a folded Turn.
   * @param replies - every reply, or only the final answer.
   */
  setFoldedReplies(replies: FoldedReplies): void {
    if (this.foldedReplies.getSnapshot() === replies) return
    this.foldedReplies.set(replies)
    void this.writer.set(FOLDED_REPLIES_FIELD, replies)
  }

  /** Adopt the latest Host-synced work-details mode without writing it back. */
  private adoptMode(saved: ChatSettings['transcriptView']): void {
    const mode = resolveTranscriptViewMode(saved, this.defaultMode)
    if (this.mode.getSnapshot() !== mode) this.mode.set(mode)
  }

  /** Adopt the latest Host-synced collapse timing, using the schema default when absent. */
  private adoptCollapseTiming(timing: CollapseTiming | undefined): void {
    const accepted = timing ?? DEFAULT_COLLAPSE_TIMING
    if (this.collapseTiming.getSnapshot() !== accepted) this.collapseTiming.set(accepted)
  }

  /** Adopt the latest Host-synced folded-reply choice, using the schema default when absent. */
  private adoptFoldedReplies(replies: FoldedReplies | undefined): void {
    const accepted = replies ?? DEFAULT_FOLDED_REPLIES
    if (this.foldedReplies.getSnapshot() !== accepted) this.foldedReplies.set(accepted)
  }
}
