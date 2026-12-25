// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { stubConfigForm } from '@deepseek-ai/dsh-client-test-runtime'
import type { ChatSettings } from '../src/chat-settings.ts'
import { TranscriptViewPolicy } from '../src/client/transcript-view.ts'
import { syncedChatConfig } from './synced-chat-config.ts'

afterEach(() => { vi.restoreAllMocks() })

describe('TranscriptViewPolicy', () => {
  it('defaults to completion and persists explicit timing without reading or writing browser storage', () => {
    const storageReads = vi.spyOn(Storage.prototype, 'getItem').mockReturnValue('"next-input"')
    const storageWrites = vi.spyOn(Storage.prototype, 'setItem')
    const storageRemovals = vi.spyOn(Storage.prototype, 'removeItem')
    const storageClears = vi.spyOn(Storage.prototype, 'clear')
    const host = stubConfigForm<ChatSettings>()
    const synced = syncedChatConfig()
    const policy = new TranscriptViewPolicy(synced.config, host.scope)
    const modeChanged = vi.fn()
    const timingChanged = vi.fn()
    const unsubscribeMode = policy.mode.subscribe(modeChanged)
    const unsubscribeTiming = policy.collapseTiming.subscribe(timingChanged)
    try {
      expect(policy.collapseTiming.getSnapshot()).toBe('completion')
      policy.setCollapseTiming('completion')
      expect(timingChanged).not.toHaveBeenCalled()
      policy.setCollapseTiming('next-input')
      expect(policy.collapseTiming.getSnapshot()).toBe('next-input')
      expect(timingChanged).toHaveBeenCalledTimes(1)
      policy.setCollapseTiming('next-input')
      expect(timingChanged).toHaveBeenCalledTimes(1)
      policy.setCollapseTiming('completion')
      expect(policy.collapseTiming.getSnapshot()).toBe('completion')
      expect(timingChanged).toHaveBeenCalledTimes(2)
      expect(policy.mode.getSnapshot()).toBe('detailed')
      expect(modeChanged).not.toHaveBeenCalled()
      expect(host.set).toHaveBeenCalledTimes(2)
      expect(host.set).toHaveBeenNthCalledWith(1, 'collapseTiming', 'next-input')
      expect(host.set).toHaveBeenNthCalledWith(2, 'collapseTiming', 'completion')
      expect(storageReads).not.toHaveBeenCalled()
      expect(storageWrites).not.toHaveBeenCalled()
      expect(storageRemovals).not.toHaveBeenCalled()
      expect(storageClears).not.toHaveBeenCalled()
    } finally {
      unsubscribeMode()
      unsubscribeTiming()
      policy.dispose()
    }
  })

  it('keeps every reply by default, persists an explicit folded-reply choice, and adopts saved values', () => {
    const host = stubConfigForm<ChatSettings>()
    const synced = syncedChatConfig()
    const policy = new TranscriptViewPolicy(synced.config, host.scope)
    const changed = vi.fn()
    const unsubscribe = policy.foldedReplies.subscribe(changed)
    try {
      expect(policy.foldedReplies.getSnapshot()).toBe('all')
      policy.setFoldedReplies('all')
      expect(changed).not.toHaveBeenCalled()
      policy.setFoldedReplies('final')
      expect(policy.foldedReplies.getSnapshot()).toBe('final')
      expect(host.set).toHaveBeenCalledExactlyOnceWith('foldedReplies', 'final')
      synced.set({ linkOpening: 'sidebar', performanceUsage: 'detailed', foldedReplies: 'all' })
      expect(policy.foldedReplies.getSnapshot()).toBe('all')
      synced.set({ linkOpening: 'sidebar', performanceUsage: 'detailed' })
      expect(policy.foldedReplies.getSnapshot()).toBe('all')
      expect(changed).toHaveBeenCalledTimes(2)
      expect(host.set).toHaveBeenCalledTimes(1)
    } finally {
      unsubscribe()
      policy.dispose()
    }
  })

  it('restores both saved preferences in each new instance', () => {
    const host = stubConfigForm<ChatSettings>()
    const synced = syncedChatConfig({ transcriptView: 'standard' })
    const first = new TranscriptViewPolicy(synced.config, host.scope)
    try {
      first.setCollapseTiming('next-input')
      synced.set({ linkOpening: 'sidebar', transcriptView: 'standard', performanceUsage: 'detailed', collapseTiming: 'next-input' })
      const second = new TranscriptViewPolicy(synced.config, host.scope)
      try {
        expect(first.collapseTiming.getSnapshot()).toBe('next-input')
        expect(second.collapseTiming.getSnapshot()).toBe('next-input')
        expect(second.mode.getSnapshot()).toBe('standard')
        expect(host.set).toHaveBeenCalledExactlyOnceWith('collapseTiming', 'next-input')
      } finally {
        second.dispose()
      }
    } finally {
      first.dispose()
    }
    expect(synced.listenerCount()).toBe(0)
  })

  it('adopts independent Host mode and timing updates without writing them back', () => {
    const host = stubConfigForm<ChatSettings>()
    const synced = syncedChatConfig()
    const policy = new TranscriptViewPolicy(synced.config, host.scope)
    try {
      policy.setCollapseTiming('next-input')
      synced.set({ linkOpening: 'sidebar', transcriptView: 'compact', performanceUsage: 'detailed', collapseTiming: 'next-input' })
      expect(policy.mode.getSnapshot()).toBe('compact')
      expect(policy.collapseTiming.getSnapshot()).toBe('next-input')
      policy.setMode('verbose')
      expect(policy.collapseTiming.getSnapshot()).toBe('next-input')
      expect(host.set).toHaveBeenNthCalledWith(2, 'transcriptView', 'verbose')
      synced.set({ linkOpening: 'sidebar', transcriptView: 'standard', performanceUsage: 'detailed' })
      expect(policy.mode.getSnapshot()).toBe('standard')
      expect(policy.collapseTiming.getSnapshot()).toBe('completion')
      expect(host.set).toHaveBeenCalledTimes(2)
    } finally {
      policy.dispose()
    }
  })

  it('defaults to Detailed and publishes explicit choices before persistence settles', () => {
    const host = stubConfigForm<ChatSettings>()
    const synced = syncedChatConfig()
    const observed: string[] = []
    let current = (): string => 'unconstructed'
    const scope: typeof host.scope = {
      ...host.scope,
      set: (field, value) => {
        observed.push(`${field}=${String(value)}:${current()}`)
        return host.scope.set(field, value)
      },
    }
    const policy = new TranscriptViewPolicy(synced.config, scope)
    current = () => policy.mode.getSnapshot()

    expect(policy.mode.getSnapshot()).toBe('detailed')
    policy.setMode('standard')
    expect(policy.mode.getSnapshot()).toBe('standard')
    expect(observed).toEqual(['transcriptView=standard:standard'])
    expect(host.set).toHaveBeenCalledWith('transcriptView', 'standard')
    policy.dispose()
  })

  it.each(['standard', 'detailed'] as const)('uses %s for missing preferences without writing a default', (defaultMode) => {
    const host = stubConfigForm<ChatSettings>()
    const synced = syncedChatConfig()
    const policy = new TranscriptViewPolicy(synced.config, host.scope, defaultMode)
    expect(policy.mode.getSnapshot()).toBe(defaultMode)
    synced.set({ linkOpening: 'sidebar', performanceUsage: 'detailed' })
    expect(policy.mode.getSnapshot()).toBe(defaultMode)
    synced.set({ linkOpening: 'sidebar', transcriptView: defaultMode, performanceUsage: 'detailed' })
    expect(policy.mode.getSnapshot()).toBe(defaultMode)
    synced.set({ linkOpening: 'sidebar', transcriptView: 'compact', performanceUsage: 'detailed' })
    expect(policy.mode.getSnapshot()).toBe('compact')
    synced.set({ linkOpening: 'sidebar', transcriptView: null, performanceUsage: 'detailed' })
    expect(policy.mode.getSnapshot()).toBe(defaultMode)
    expect(host.set).not.toHaveBeenCalled()
    policy.dispose()
  })

  it.each(['normal', 'expanded'] as const)('reads a later Host %s setting as Detailed without writing it back', (mode) => {
    const host = stubConfigForm<ChatSettings>()
    const synced = syncedChatConfig()
    const policy = new TranscriptViewPolicy(synced.config, host.scope, 'standard')

    synced.set({ linkOpening: 'sidebar', transcriptView: mode, performanceUsage: 'detailed' })
    expect(policy.mode.getSnapshot()).toBe('detailed')
    expect(host.set).not.toHaveBeenCalled()
    policy.setMode('detailed')
    expect(host.set).not.toHaveBeenCalled()

    policy.setMode('standard')
    expect(policy.mode.getSnapshot()).toBe('standard')
    expect(host.set).toHaveBeenCalledExactlyOnceWith('transcriptView', 'standard')

    synced.set({ linkOpening: 'sidebar', transcriptView: 'compact', performanceUsage: 'detailed' })
    expect(policy.mode.getSnapshot()).toBe('compact')
    policy.dispose()
  })

  it.each(['normal', 'expanded'] as const)('reads an initial Host %s setting as Detailed without writing it back', (mode) => {
    const host = stubConfigForm<ChatSettings>()
    const synced = syncedChatConfig({ linkOpening: 'sidebar', transcriptView: mode, performanceUsage: 'detailed' })
    const policy = new TranscriptViewPolicy(synced.config, host.scope, 'standard')
    expect(policy.mode.getSnapshot()).toBe('detailed')
    expect(host.set).not.toHaveBeenCalled()
    policy.dispose()
  })

  it.each(['compact', 'standard', 'detailed', 'verbose'] as const)('preserves an explicit %s setting without migration writes', (mode) => {
    const host = stubConfigForm<ChatSettings>()
    const synced = syncedChatConfig({ linkOpening: 'sidebar', transcriptView: mode, performanceUsage: 'detailed' })
    const policy = new TranscriptViewPolicy(synced.config, host.scope)
    expect(policy.mode.getSnapshot()).toBe(mode)
    expect(host.set).not.toHaveBeenCalled()
    policy.dispose()
  })

  it('keeps the client defaults and skips synced subscriptions without a Host Config', () => {
    const host = stubConfigForm<ChatSettings>()
    const policy = new TranscriptViewPolicy(undefined, host.scope, 'standard')
    try {
      expect(policy.mode.getSnapshot()).toBe('standard')
      expect(policy.collapseTiming.getSnapshot()).toBe('completion')
      expect(policy.foldedReplies.getSnapshot()).toBe('all')
      policy.setMode('verbose')
      expect(host.set).toHaveBeenCalledExactlyOnceWith('transcriptView', 'verbose')
    } finally {
      policy.dispose()
    }
  })
})

it('releases its synced subscriptions when the consuming plugin unloads', () => {
  const host = stubConfigForm<ChatSettings>()
  const synced = syncedChatConfig()
  const policy = new TranscriptViewPolicy(synced.config, host.scope)
  expect(synced.listenerCount()).toBe(3)
  policy.dispose()
  expect(synced.listenerCount()).toBe(0)
})
