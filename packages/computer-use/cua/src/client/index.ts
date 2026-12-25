/** Bind the source-owned Computer Use browser UI to its generated Remote contribution. */
import type { Context } from '@deepseek-ai/cordis'
import type { SyncedConfig } from '@deepseek-ai/dsh-client-config/types'
import cuaRemote from '@deepseek-ai/dsh-cua/remote'
import type { CuaProfileConfig } from '../config-types.ts'
import { registerCuaActionRows } from './actions/register.ts'
import { mountCuaPermissions } from './mount.ts'

export { inject } from './mount.ts'

/**
 * Activate the Computer Use action rows and the optional permission controls.
 * @param ctx Browser plugin context.
 * @param config Host-synced ui-cua fields for the profile switch and permission settings.
 * @returns Cleanup of the permission UI and Remote contribution.
 */
export async function apply(ctx: Context, config: SyncedConfig<CuaProfileConfig>): Promise<() => Promise<void>> {
  registerCuaActionRows(ctx)
  return mountCuaPermissions(ctx, cuaRemote, config)
}
