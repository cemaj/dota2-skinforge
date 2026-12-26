import type { AppStoreState } from '../../../state/useAppStore'
import { buildLaunchArgsString } from '../../../../shared/settings/launchOptions'
import { t, translateMainMessage } from '../../../i18n/translate'

export async function launchDota(state: AppStoreState): Promise<void> {
  const launchArgs = buildLaunchArgsString(state.settings.launchOptions)
  state.addLog(t('Launching Dota 2 via Steam ({args})...', { args: launchArgs || t('no flags') }), 'info')

  try {
    if (window.skinforge && typeof window.skinforge.launchDota === 'function') {
      const res = await window.skinforge.launchDota(launchArgs)
      if (res && !res.success && res.error) {
        state.addLog(t('Launch warning: {error}', { error: translateMainMessage(res.error) }), 'warn')
      }
    } else if (window.skinforge && typeof window.skinforge.openExternal === 'function') {
      const url = launchArgs ? `steam://run/570//${encodeURIComponent(launchArgs)}/` : 'steam://run/570'
      await window.skinforge.openExternal(url)
    }
  } catch (err: unknown) {
    const msg = translateMainMessage(err instanceof Error ? err.message : String(err))
    state.addLog(t('Failed to launch Dota 2: {error}', { error: msg }), 'error')
  }
}
