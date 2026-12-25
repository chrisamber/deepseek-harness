// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest'
import { createSnapshotStore } from '@deepseek-ai/dsh-client-store'
import { stubConfigForm } from '@deepseek-ai/dsh-client-test-runtime'
import {
  ComposerSubmissionPolicy, DEFAULT_BUSY_ENTER_BEHAVIOR, resolveSubmitMode,
} from '../src/client/input/submission-policy.ts'
import type { BusyEnterBehavior } from '../src/client/contract/composer-submission.ts'
import type { ConversationSettings } from '../src/submission-settings.ts'

describe('resolveSubmitMode', () => {
  it('queues outside steer-capable busy state and applies the preference to the enter gesture', () => {
    expect(resolveSubmitMode('queue', false, 'enter', true)).toBe('queue')
    expect(resolveSubmitMode('queue', false, 'accelerated', true)).toBe('queue')
    expect(resolveSubmitMode('queue', true, 'enter', true)).toBe('queue')
    expect(resolveSubmitMode('queue', true, 'accelerated', true)).toBe('steer')
    expect(resolveSubmitMode('queue', true, 'enter', false)).toBe('queue')
    expect(resolveSubmitMode('queue', true, 'accelerated', false)).toBe('queue')

    expect(resolveSubmitMode('steer', true, 'enter', true)).toBe('steer')
    expect(resolveSubmitMode('steer', true, 'accelerated', true)).toBe('queue')
    expect(resolveSubmitMode('steer', false, 'enter', true)).toBe('queue')
    expect(resolveSubmitMode('steer', false, 'accelerated', true)).toBe('queue')
    expect(resolveSubmitMode('steer', true, 'enter', false)).toBe('queue')
  })
})

describe('ComposerSubmissionPolicy', () => {
  it('defaults to Queue and publishes preference changes without a writer', () => {
    const policy = new ComposerSubmissionPolicy()
    expect(policy.busyEnter.getSnapshot()).toBe(DEFAULT_BUSY_ENTER_BEHAVIOR)

    const changed = vi.fn()
    policy.busyEnter.subscribe(changed)
    policy.setBusyEnter('steer')
    expect(changed).toHaveBeenCalledTimes(1)
    expect(policy.busyEnter.getSnapshot()).toBe('steer')
    policy.dispose()
  })

  it('follows live Host-synced preference updates, clears to the Host default, and stops after disposal', () => {
    const preference = createSnapshotStore<BusyEnterBehavior | undefined>('steer')
    const policy = new ComposerSubmissionPolicy(preference)
    expect(policy.busyEnter.getSnapshot()).toBe('steer')

    const changed = vi.fn()
    policy.busyEnter.subscribe(changed)
    preference.set(undefined)
    expect(policy.busyEnter.getSnapshot()).toBe(DEFAULT_BUSY_ENTER_BEHAVIOR)
    expect(changed).toHaveBeenCalledTimes(1)
    preference.set('steer')
    expect(policy.busyEnter.getSnapshot()).toBe('steer')
    expect(changed).toHaveBeenCalledTimes(2)

    policy.dispose()
    preference.set('queue')
    expect(policy.busyEnter.getSnapshot()).toBe('steer')
  })

  it('keeps the Host default when a sync starts at the default value', () => {
    const preference = createSnapshotStore<BusyEnterBehavior | undefined>(DEFAULT_BUSY_ENTER_BEHAVIOR)
    const policy = new ComposerSubmissionPolicy(preference)
    expect(policy.busyEnter.getSnapshot()).toBe(DEFAULT_BUSY_ENTER_BEHAVIOR)
    policy.dispose()
  })

  it('adopts synced preferences without writing them back and leaves an identical change untouched', () => {
    const preference = createSnapshotStore<BusyEnterBehavior | undefined>('steer')
    const host = stubConfigForm<ConversationSettings>()
    const policy = new ComposerSubmissionPolicy(preference, host.scope)
    expect(policy.busyEnter.getSnapshot()).toBe('steer')
    expect(host.set).not.toHaveBeenCalled()

    policy.setBusyEnter('steer')
    expect(host.set).not.toHaveBeenCalled()
    preference.set('queue')
    expect(policy.busyEnter.getSnapshot()).toBe('queue')
    expect(host.set).not.toHaveBeenCalled()
    policy.dispose()
  })

  it('writes an explicit change through the settings writer after publishing it locally', async () => {
    const preference = createSnapshotStore<BusyEnterBehavior | undefined>('queue')
    const host = stubConfigForm<ConversationSettings>()
    const observed: string[] = []
    let liveBehavior = (): string => 'unconstructed'
    const scope: typeof host.scope = {
      ...host.scope,
      set: (field, value) => {
        observed.push(`${field}=${String(value)}:${liveBehavior()}`)
        return host.scope.set(field, value)
      },
    }
    const policy = new ComposerSubmissionPolicy(preference, scope)
    liveBehavior = () => policy.busyEnter.getSnapshot()
    policy.setBusyEnter('steer')
    expect(observed).toEqual(['busyEnter=steer:steer'])
    expect(host.set).toHaveBeenCalledWith('busyEnter', 'steer')
    expect(host.set).toHaveBeenCalledOnce()
    await Promise.resolve()
    await Promise.resolve()
    expect(policy.busyEnter.getSnapshot()).toBe('steer')
  })

  it('restores the Host-synced preference when the durable write is refused or fails', async () => {
    const preference = createSnapshotStore<BusyEnterBehavior | undefined>('queue')
    const host = stubConfigForm<ConversationSettings>()
    const policy = new ComposerSubmissionPolicy(preference, host.scope)

    host.set.mockResolvedValueOnce(false)
    policy.setBusyEnter('steer')
    expect(policy.busyEnter.getSnapshot()).toBe('steer')
    await vi.waitFor(() => { expect(policy.busyEnter.getSnapshot()).toBe('queue') })

    host.set.mockRejectedValueOnce(new Error('transport'))
    policy.setBusyEnter('steer')
    expect(policy.busyEnter.getSnapshot()).toBe('steer')
    await vi.waitFor(() => { expect(policy.busyEnter.getSnapshot()).toBe('queue') })
    policy.dispose()
  })

  it('uses the Host default when a write without a synced preference is refused', async () => {
    const host = stubConfigForm<ConversationSettings>()
    host.set.mockResolvedValueOnce(false)
    const policy = new ComposerSubmissionPolicy(undefined, host.scope)
    policy.setBusyEnter('steer')
    expect(policy.busyEnter.getSnapshot()).toBe('steer')
    await vi.waitFor(() => { expect(policy.busyEnter.getSnapshot()).toBe(DEFAULT_BUSY_ENTER_BEHAVIOR) })
  })
})
