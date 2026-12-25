/** Browser-safe ui-cua profile configuration fields shared by the Host schema and Client synced reads. */
import type { Volatile } from '@deepseek-ai/cordis'

/** Settings owned by the ui-cua profile entry; the browser receives every field through its synced Config. */
export interface CuaProfileConfig {
  /** Load the native provider and window previews for this profile. */
  enabled: Volatile<boolean>
  /** Hide and reject explicit requests for the system mouse or keyboard. */
  blockSystemInput: Volatile<boolean>
  /** Stop the window previews that other plugins display for CUA operations. */
  blockPreview: Volatile<boolean>
  /** Switch the border and pointer animations that other plugins display for CUA operations to static reduced motion. */
  blockAnimations: Volatile<boolean>
}
