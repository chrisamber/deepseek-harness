/** Timeline configuration shared by the Host and Client faces; types only. */
import type { Volatile } from '@deepseek-ai/cordis'
import type { Language, ProgressPrecision } from './policy.ts'

/** Live Timeline preferences; the browser receives every field through its synced Config. */
export interface TimelineConfig {
  /** Generate new interval reports. */
  reportsEnabled: Volatile<boolean>
  /** Minimum elapsed time between reports, in milliseconds. */
  intervalMs: Volatile<number>
  /** Ratios between successive report periods. */
  rollupFactors: Volatile<number[]>
  /** Language for task trees, report summaries, and discussion replies. */
  language: Volatile<Language>
  /** Number of decimal places in displayed progress. */
  progressDecimals: Volatile<ProgressPrecision>
  /** Show progress by status on the bar. */
  segmentedProgress: Volatile<boolean>
  /** Keep Todo tools available when the agent preset provides them. */
  allowTodo: Volatile<boolean>
  /** Open the sidebar when the first task tree appears in a conversation. */
  autoOpenSidebar: Volatile<boolean>
  /** Agent iterations without an update before a reminder. */
  reminderIterations: Volatile<number>
  /** Writing guidance for the task update tool. */
  taskPrompt: Volatile<string>
  /** Instructions shared by all report levels. */
  summaryPrompt: Volatile<string>
  /** Extra report instructions for each level. */
  levelPrompts: Volatile<string[]>
}

/** Values of the live Timeline preferences after the Loader resolves their volatile references. */
export type TimelineConfigValues = {
  [K in keyof TimelineConfig]: TimelineConfig[K] extends Volatile<infer V> ? V : never
}
