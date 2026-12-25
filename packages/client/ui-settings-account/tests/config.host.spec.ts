/** Public questionnaire options are emitted in the page bootstrap. */
import { Context } from '@deepseek-ai/cordis'
import { expect, it, onTestFinished, vi } from 'vitest'
import type { IndexInjection, WebServer } from '@deepseek-ai/dsh-host-webserver'
import { apply, Config } from '../src/index.ts'
import { CONTACT_CONFIG_GLOBAL } from '../src/contact-config.ts'

/** The Peer an index render speaks for; this listener reads no field of it. */
const PAGE_PEER = { principal: { kind: 'owner' } } as Parameters<WebServer['renderIndex']>[1]

it('declares onboarding progress as live volatile fields with Host defaults', () => {
  const config = Config({})
  expect(config.contactSource).toBe('')
  expect(config.version.get()).toBe(1)
  expect(config.step.get()).toBe('welcome')
  expect(config.purpose.get()).toBeUndefined()
  expect(config.process.get()).toBeUndefined()
  expect(config.completion.get()).toBeUndefined()
  expect(config.usage.get()).toBe('compact')
  expect(config.developerTools.get()).toBe(false)
  const custom = Config({ step: 'credit', purpose: 'office', developerTools: true })
  expect(custom.step.get()).toBe('credit')
  expect(custom.purpose.get()).toBe('office')
  expect(custom.developerTools.get()).toBe(true)
  expect(() => Config({ step: 'other' } as never)).toThrow()
})

it('injects configured contact options and removes the listener on disposal', async () => {
  const ctx = new Context()
  onTestFinished(() => ctx.fiber.dispose())
  const config: Config = Config({ contactSource: 'harness' })
  await ctx.plugin({ Config, apply }, { contactSource: 'harness' })
  const table: IndexInjection[] = []
  ctx.emit('webserver/index-inject', table, PAGE_PEER)
  expect(table).toEqual([{ kind: 'global', name: CONTACT_CONFIG_GLOBAL, value: {
    contactFormUrl: config.contactFormUrl, contactSource: config.contactSource,
  } }])
  await ctx.fiber.dispose()
  table.length = 0
  ctx.emit('webserver/index-inject', table, PAGE_PEER)
  expect(table).toEqual([])
})

it('hides the generated account form and releases its policy on disposal', async () => {
  const ctx = new Context()
  onTestFinished(() => ctx.fiber.dispose())
  const release = vi.fn()
  const configure = vi.fn(() => release)
  ctx.provide('settings', { configure } as never)
  const fiber = await ctx.plugin({ Config, apply })
  await ctx.fiber.await()
  expect(configure).toHaveBeenCalledWith({ auto: false }, fiber)
  await fiber.dispose()
  expect(release).toHaveBeenCalledOnce()
})
