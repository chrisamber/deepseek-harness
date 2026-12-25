// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { stubConfigForm } from '@deepseek-ai/dsh-client-test-runtime'
import type { ChatSettings } from '../src/chat-settings.ts'
import { PerformanceUsagePolicy } from '../src/client/performance-usage.ts'
import { syncedChatConfig } from './synced-chat-config.ts'

describe('PerformanceUsagePolicy', () => {
  it('keeps an explicit choice live while the Host write is pending or refused', () => {
    const host = stubConfigForm<ChatSettings>()
    const synced = syncedChatConfig({ performanceUsage: 'detailed' })
    const policy = new PerformanceUsagePolicy(synced.config, host.scope)
    expect(policy.mode.getSnapshot()).toBe('detailed')
    policy.setMode('compact')
    expect(policy.mode.getSnapshot()).toBe('compact')
    expect(host.set).toHaveBeenCalledWith('performanceUsage', 'compact')
    synced.set({ linkOpening: 'sidebar', transcriptView: 'normal' })
    expect(policy.mode.getSnapshot()).toBe('compact')
    policy.setMode('compact')
    expect(host.set).toHaveBeenCalledTimes(1)
    policy.dispose()
  })

  it('adopts accepted Host settings at construction and after updates', () => {
    const host = stubConfigForm<ChatSettings>()
    const synced = syncedChatConfig({ linkOpening: 'sidebar', transcriptView: 'normal', performanceUsage: 'compact' })
    const policy = new PerformanceUsagePolicy(synced.config, host.scope)
    expect(policy.mode.getSnapshot()).toBe('compact')
    synced.set({ linkOpening: 'sidebar', transcriptView: 'normal', performanceUsage: 'detailed' })
    expect(policy.mode.getSnapshot()).toBe('detailed')
    synced.set({ linkOpening: 'sidebar', transcriptView: 'normal' })
    expect(policy.mode.getSnapshot()).toBe('detailed')
    policy.dispose()
  })

  it('defaults to Detailed and persists explicit choices without a Host Config', () => {
    const host = stubConfigForm<ChatSettings>()
    const policy = new PerformanceUsagePolicy(undefined, host.scope)
    try {
      expect(policy.mode.getSnapshot()).toBe('detailed')
      policy.setMode('compact')
      expect(policy.mode.getSnapshot()).toBe('compact')
      expect(host.set).toHaveBeenCalledExactlyOnceWith('performanceUsage', 'compact')
    } finally {
      policy.dispose()
    }
  })
})

it('releases its subscription when the consuming plugin unloads', () => {
  const host = stubConfigForm<ChatSettings>()
  const synced = syncedChatConfig()
  const policy = new PerformanceUsagePolicy(synced.config, host.scope)
  expect(synced.listenerCount()).toBe(1)
  policy.dispose()
  expect(synced.listenerCount()).toBe(0)
})
