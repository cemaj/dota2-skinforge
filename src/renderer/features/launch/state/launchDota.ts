import { buildLaunchArgsString } from '../../../../shared/settings/launchOptions'
import i18n from '../../../i18n'
import type { AppStoreState } from '../../../state/useAppStore'

export async function launchDota(state: AppStoreState): Promise<void> {
  const launchArgs = buildLaunchArgsString(state.settings.launchOptions)
  state.addLog(i18n.t('logs.launchingDota', { args: launchArgs || i18n.t('logs.noFlags') }), 'info')

  try {
    if (window.skinforge && typeof window.skinforge.launchDota === 'function') {
      const res = await window.skinforge.launchDota(launchArgs)
      if (res && !res.success && res.error) {
        state.addLog(i18n.t('logs.launchWarning', { error: res.error }), 'warn')
      }
    } else if (window.skinforge && typeof window.skinforge.openExternal === 'function') {
      const url = launchArgs ? `steam://run/570//${encodeURIComponent(launchArgs)}/` : 'steam://run/570'
      await window.skinforge.openExternal(url)
    }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err)
    state.addLog(i18n.t('logs.launchFailed', { error: msg }), 'error')
  }
}
