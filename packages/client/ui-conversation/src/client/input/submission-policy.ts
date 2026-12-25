/**
 * Composer submission policy. It owns the live busy-Enter preference and
 * resolves submission gestures into queue/steer delivery modes; Host and
 * Agent keep the actual delivery-window authority.
 */
import {
  createSnapshotStore, type ObservableSnapshot, type SnapshotStore,
} from '@deepseek-ai/dsh-client-store'
import type { ConfigForm } from '@deepseek-ai/dsh-client-ui-settings/client'
import type {
  BusyEnterBehavior, ComposerSubmitGesture, InputSubmitMode,
} from '../contract/composer-submission.ts'
import { BUSY_ENTER_FIELD, DEFAULT_BUSY_ENTER_BEHAVIOR } from '../../submission-settings.ts'
import type { ConversationSettings } from '../../submission-settings.ts'

export { DEFAULT_BUSY_ENTER_BEHAVIOR } from '../../submission-settings.ts'

/**
 * Resolve one submission gesture against the busy-Enter preference. Plain
 * Enter and the primary Send button share the `enter` gesture, so the button
 * delivers exactly what Enter would. Direct `steer` is intentionally
 * best-effort: AgentLoop turns a closed-window submission into the next waking
 * Queue item.
 * @param preferred - the live busy-Enter preference.
 * @param running - whether the addressed agent currently reports busy.
 * @param gesture - plain Enter (or the Send button) or the Cmd/Ctrl-accelerated chord.
 * @param steeringAvailable - whether this session transport supports steering.
 * @returns Queue outside steer-capable busy state; otherwise the preferred mode or its opposite.
 */
export function resolveSubmitMode(
  preferred: BusyEnterBehavior,
  running: boolean,
  gesture: ComposerSubmitGesture,
  steeringAvailable: boolean,
): InputSubmitMode {
  if (!running || !steeringAvailable) return 'queue'
  if (gesture === 'enter') return preferred
  return preferred === 'queue' ? 'steer' : 'queue'
}

/**
 * Busy-Enter preference shared by the composer bar inject face and its
 * Settings row: one live store the bar's submission gestures and Send label
 * read, following the Host-synced preference when one is composed and writing
 * changes through the Settings form.
 */
export class ComposerSubmissionPolicy {
  /** Reactive preference source for the composer bar and the Settings row. */
  readonly busyEnter: SnapshotStore<BusyEnterBehavior> = createSnapshotStore(DEFAULT_BUSY_ENTER_BEHAVIOR)
  private readonly unsubscribe: (() => void) | undefined
  private readonly preference: ObservableSnapshot<BusyEnterBehavior | undefined> | undefined
  private readonly writer: Pick<ConfigForm<ConversationSettings>, 'set'> | undefined

  /**
   * @param preference Host-synced busy-Enter preference; omitted keeps the browser-local default.
   * @param writer Durable settings writer; omitted keeps changes browser-local.
   */
  constructor(
    preference?: ObservableSnapshot<BusyEnterBehavior | undefined>,
    writer?: Pick<ConfigForm<ConversationSettings>, 'set'>,
  ) {
    this.preference = preference
    this.writer = writer
    if (preference !== undefined) {
      this.unsubscribe = preference.subscribe(() => { this.adopt() })
      this.adopt()
    }
  }

  /** Release the preference subscription. */
  dispose(): void { this.unsubscribe?.() }

  /**
   * Change the busy-state submission behavior; the live value publishes
   * before the durable write starts, and a refused write restores the
   * Host-synced preference.
   * @param behavior - Queue or Steer.
   */
  setBusyEnter(behavior: BusyEnterBehavior): void {
    if (this.busyEnter.getSnapshot() === behavior) return
    this.busyEnter.set(behavior)
    const write = this.writer?.set(BUSY_ENTER_FIELD, behavior)
    if (write === undefined) return
    void write.then(
      (accepted) => { if (!accepted) this.adopt() },
      // A failed transport leaves the Host-synced preference authoritative.
      () => { this.adopt() },
    )
  }

  /** Adopt the Host-synced preference without writing it back; absence uses the Host schema default. */
  private adopt(): void {
    const preferred = this.preference?.getSnapshot() ?? DEFAULT_BUSY_ENTER_BEHAVIOR
    if (this.busyEnter.getSnapshot() === preferred) return
    this.busyEnter.set(preferred)
  }
}
