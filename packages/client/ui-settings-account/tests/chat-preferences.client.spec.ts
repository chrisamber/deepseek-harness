/** Chat synced preference source follows values and activation replacement without retaining stale references. */
import { expect, it, vi } from 'vitest'
import { ChatConfigSource } from '../src/client/chat-preferences.ts'
import { syncedChatPreferences } from './synced-account-config.client.ts'

it('follows Chat field and activation changes and disposes its observers', () => {
  const first = syncedChatPreferences({ transcriptView: 'compact', performanceUsage: 'detailed' })
  const second = syncedChatPreferences({ transcriptView: 'verbose', performanceUsage: 'compact' })
  let current: typeof first.config | undefined = first.config
  let lifecycle: (() => void) | undefined
  const source = new ChatConfigSource(
    () => current,
    (listener) => {
      lifecycle = listener
      return () => { lifecycle = undefined }
    },
  )
  expect(source.current()).toBe(first.config)
  expect(first.listenerCount()).toBe(2)
  const listener = vi.fn()
  const off = source.subscribe(listener)
  lifecycle!()
  expect(listener).not.toHaveBeenCalled()
  first.set({ transcriptView: 'standard', performanceUsage: 'detailed' })
  expect(listener).toHaveBeenCalledTimes(1)
  first.set({ transcriptView: 'standard', performanceUsage: 'compact' })
  expect(listener).toHaveBeenCalledTimes(2)
  first.set({ transcriptView: 'standard', performanceUsage: 'compact' })
  expect(listener).toHaveBeenCalledTimes(2)

  current = second.config
  lifecycle!()
  expect(source.current()).toBe(second.config)
  expect(listener).toHaveBeenCalledTimes(3)
  expect(first.listenerCount()).toBe(0)
  expect(second.listenerCount()).toBe(2)
  first.set({ transcriptView: 'compact', performanceUsage: 'detailed' })
  expect(listener).toHaveBeenCalledTimes(3)
  second.set({ transcriptView: 'compact', performanceUsage: 'compact' })
  expect(listener).toHaveBeenCalledTimes(4)
  lifecycle!()
  expect(listener).toHaveBeenCalledTimes(4)

  current = undefined
  lifecycle!()
  expect(source.current()).toBeUndefined()
  expect(listener).toHaveBeenCalledTimes(5)
  expect(second.listenerCount()).toBe(0)
  lifecycle!()
  expect(listener).toHaveBeenCalledTimes(5)
  current = second.config
  lifecycle!()
  expect(listener).toHaveBeenCalledTimes(6)
  expect(second.listenerCount()).toBe(2)

  off()
  second.set({ transcriptView: 'detailed', performanceUsage: 'detailed' })
  expect(listener).toHaveBeenCalledTimes(6)
  source.dispose()
  expect(lifecycle).toBeUndefined()
  expect(second.listenerCount()).toBe(0)
  expect(source.current()).toBeUndefined()
})

it('starts without a Chat activation and attaches when one appears', () => {
  const config = syncedChatPreferences({ transcriptView: 'compact', performanceUsage: 'compact' })
  const slot: { current: typeof config.config | undefined } = { current: undefined }
  let lifecycle: (() => void) | undefined
  const source = new ChatConfigSource(
    () => slot.current,
    (listener) => {
      lifecycle = listener
      return () => { lifecycle = undefined }
    },
  )
  expect(source.current()).toBeUndefined()
  expect(lifecycle).toBeDefined()
  const listener = vi.fn()
  source.subscribe(listener)
  lifecycle!()
  expect(listener).not.toHaveBeenCalled()
  slot.current = config.config
  lifecycle!()
  expect(source.current()).toBe(config.config)
  expect(listener).toHaveBeenCalledTimes(1)
  expect(config.listenerCount()).toBe(2)
  source.dispose()
  expect(listener).toHaveBeenCalledTimes(1)
  expect(source.current()).toBeUndefined()
})
