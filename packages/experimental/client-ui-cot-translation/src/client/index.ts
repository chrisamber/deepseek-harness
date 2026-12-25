/** Browser entry for optional translation of expanded reasoning. */
import type { Context } from '@deepseek-ai/cordis'
import type { SyncedConfig } from '@deepseek-ai/dsh-client-config/types'
import remote from '@deepseek-ai/dsh-experimental-client-ui-cot-translation/remote'
import type { CotTranslationConfig } from '../types.ts'
import { mountTranslation } from './mount.ts'

export { inject } from './mount.ts'
export type { CotTranslationPreferences } from '../preferences.ts'
export type { CotTranslationKey } from './locales.ts'
export type { TranslationBodyInjected, TranslationBodyProps } from './TranslationBody.tsx'
export type { TranslationFormInjected, TranslationFormState } from './preferences-form.ts'

declare module '@deepseek-ai/dsh-client-ui-slots/client' {
  interface LocaleNamespaceMap { cotTranslation: import('./locales.ts').CotTranslationKey }
}

/**
 * Mount the experimental reasoning presentation and its Remote methods.
 * @param ctx - browser plugin context.
 * @param config - Host-synced live preferences.
 * @returns disposer joining UI and Remote withdrawal.
 */
export async function apply(ctx: Context, config: SyncedConfig<CotTranslationConfig>): Promise<() => Promise<void>> {
  return await mountTranslation(ctx, remote, config)
}
