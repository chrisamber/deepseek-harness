/** Host ui-cua profile schema defaults and volatile fields shared with the browser. */
import { expect, it } from 'vitest'
import { Config } from '../src/index.ts'

it('exposes top-level volatile ui-cua switches with their Host defaults', () => {
  const defaults = Config({})
  expect(defaults.enabled.get()).toBe(true)
  expect(defaults.blockSystemInput.get()).toBe(true)
  expect(defaults.blockPreview.get()).toBe(false)
  expect(defaults.blockAnimations.get()).toBe(false)
  const overridden = Config({ enabled: false, blockSystemInput: false, blockPreview: true, blockAnimations: true })
  expect(overridden.enabled.get()).toBe(false)
  expect(overridden.blockSystemInput.get()).toBe(false)
  expect(overridden.blockPreview.get()).toBe(true)
  expect(overridden.blockAnimations.get()).toBe(true)
})
