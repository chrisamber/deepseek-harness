/** Host configuration and page bootstrap for the account settings client. */
import type { Context } from '@deepseek-ai/cordis'
import z from '@deepseek-ai/schemastery'
import type {} from '@deepseek-ai/dsh-host-webserver'
import type {} from '@deepseek-ai/dsh-settings'
import { type ContactConfig, ContactConfigFields, CONTACT_CONFIG_GLOBAL } from './contact-config.ts'
import { OnboardingSettingsFields } from './onboarding-settings.ts'
import type { AccountConfig } from './types.ts'

/** Public contact options and live device-local onboarding progress; the browser receives volatile fields through its synced Config. */
export type Config = AccountConfig

/** Validated deployment options and live onboarding progress. */
export const Config = z.object({
  contactFormUrl: ContactConfigFields.contactFormUrl,
  contactSource: ContactConfigFields.contactSource,
  version: OnboardingSettingsFields.version.volatile(),
  step: OnboardingSettingsFields.step.volatile(),
  purpose: OnboardingSettingsFields.purpose.volatile(),
  process: OnboardingSettingsFields.process.volatile(),
  completion: OnboardingSettingsFields.completion.volatile(),
  usage: OnboardingSettingsFields.usage.volatile(),
  developerTools: OnboardingSettingsFields.developerTools.volatile(),
})

/**
 * Publish public questionnaire options before browser plugins activate.
 * @param ctx - Host context collecting page initialization data.
 * @param config - validated deployment options.
 */
export function apply(ctx: Context, config: Config): void {
  ctx.inject(['settings'], (scope) => {
    scope.effect(() => scope.settings.configure({ auto: false }, ctx.fiber))
  })
  ctx.on('webserver/index-inject', (table) => {
    table.push({ kind: 'global', name: CONTACT_CONFIG_GLOBAL, value: {
      contactFormUrl: config.contactFormUrl, contactSource: config.contactSource,
    } satisfies ContactConfig })
  })
}
