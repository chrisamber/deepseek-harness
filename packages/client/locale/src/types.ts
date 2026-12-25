/** Locale plugin configuration shared by the Host and Client faces; types only. */
import type { Volatile } from '@deepseek-ai/cordis'

/** Live locale preferences; the browser receives every field through its synced Config. */
export interface LocaleConfig {
  /** Explicit locale; omission follows the browser. */
  preference: Volatile<string | undefined>
}
