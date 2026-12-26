import type { StateCreator } from 'zustand'
import { countEquippedSlots } from '../../features/armory/state/loadoutSlots'
import { countAbilityIconOverrides } from '../../../shared/armory/abilityIcons'
import { countAbilityEffectOverrides } from '../../../shared/armory/abilityEffects'
import type { PipelineStatus, StepProgress } from '../../../shared/ipc/payloads.types'
import { t, translateMainMessage } from '../../i18n/translate'
import type { AppStoreState } from '../useAppStore'
import { launchDota } from '../../features/launch/state/launchDota'
import { readJsonStorage, removeStorageKeys, STORAGE_KEYS, writeJsonStorage } from '../storage'
import { collectActiveEquipped, computeLoadoutSignature } from './loadoutSignature'

import { isPatchReset } from './patchResetStatus'
export { isPatchReset } from './patchResetStatus'

export interface PipelineSlice {
  status: PipelineStatus | null
  isBusy: boolean
  canCancel: boolean
  progress: StepProgress | null
  lastAppliedSignature: string | null

  applyMods: () => Promise<void>
  cancelInstall: () => Promise<void>
  restoreMods: () => Promise<void>
  refreshStatus: () => Promise<void>
  launchDota: () => Promise<void>
}

let progressResetTimer: ReturnType<typeof setTimeout> | null = null

function clearProgressTimer() {
  if (progressResetTimer) {
    clearTimeout(progressResetTimer)
    progressResetTimer = null
  }
}

function scheduleProgressReset(get: () => AppStoreState, set: (partial: Partial<AppStoreState>) => void) {
  clearProgressTimer()
  progressResetTimer = setTimeout(() => {
    progressResetTimer = null
    if (!get().isBusy) set({ progress: null })
  }, 2000)
}

export const createPipelineSlice: StateCreator<AppStoreState, [], [], PipelineSlice> = (set, get) => ({
  status: null,
  isBusy: false,
  canCancel: false,
  progress: null,
  lastAppliedSignature: readJsonStorage<string | null>(STORAGE_KEYS.lastAppliedSignature, null),

  applyMods: async () => {
    const state = get()
    if (state.isBusy) return

    // Re-verify live process state if cached status says Dota 2 is running, so closing Dota never stays stuck.
    if (state.status?.dotaRunning) {
      let stillRunning = true
      try {
        const live = await window.skinforge.checkStatus(state.dotaPath)
        set({ status: live, patchAlertVisible: isPatchReset(live, state.settings.autoDetect) })
        stillRunning = live.dotaRunning
      } catch {
        // Keep stillRunning = true if live check fails.
      }
      if (stillRunning) {
        await state.openAlert(t('Dota 2 Is Running'), t('Dota 2 is currently running. Please close Dota 2 before applying mods.'))
        return
      }
    }

    const equipped = collectActiveEquipped(state.heroSlots, state.heroActiveStance)

    const totalSelected = countEquippedSlots(equipped)
    const totalIcons = countAbilityIconOverrides(state.heroAbilityIcons)
    const totalEffects = countAbilityEffectOverrides(state.heroAbilityEffects)
    if (totalSelected + totalIcons + totalEffects === 0) {
      state.addLog(t('No cosmetics, ability icon overrides, or ability effects are selected.'), 'warn')
      await state.openAlert(
        t('Nothing Selected'),
        t(
          'Equip a cosmetic, choose an ability icon, or choose an ability effect before applying mods. Use Restore to remove an installed mod pack.'
        )
      )
      return
    }

    clearProgressTimer()
    set({ isBusy: true, canCancel: true, progress: { step: 1, total: 8, message: t('Preparing custom items and VPK package...') } })
    state.addLog(
      t('Building the mod pack with {slots} cosmetic slot(s), {icons} ability icon override(s), and {effects} ability effect(s)...', {
        slots: totalSelected,
        icons: totalIcons,
        effects: totalEffects
      }),
      'info'
    )

    try {
      const res = await window.skinforge.installMods(
        state.dotaPath,
        equipped,
        state.heroCustomizations,
        state.heroAbilityIcons,
        state.heroAbilityEffects
      )
      if (res?.success) {
        const count = res.patchedCount || 0
        state.addLog(
          count === 0
            ? t('Notice: 0 items were matched with the items schema. Please select valid cosmetics.')
            : t('Installed the mod pack with {count} patched item blocks.', { count }),
          count === 0 ? 'warn' : 'success'
        )
        set({ progress: { step: 8, total: 8, message: count === 0 ? t('Notice: 0 items applied') : t('Mods installed') } })

        const skipped = (res.report?.skipped ?? []).filter((s) => !s.reason?.includes('already provides it'))
        if (skipped.length) {
          state.addLog(
            t('{count} selection(s) could not be applied: {items}', {
              count: skipped.length,
              items:
                skipped
                  .slice(0, 4)
                  .map((s) => `${s.hero}/${s.slot}`)
                  .join(', ') + (skipped.length > 4 ? '...' : '')
            }),
            'warn'
          )
        }
        for (const warning of res.report?.warnings ?? []) state.addLog(translateMainMessage(warning), 'warn')

        const status = await window.skinforge.checkStatus(state.dotaPath)
        const sig = computeLoadoutSignature(
          state.heroSlots,
          state.heroActiveStance,
          state.heroCustomizations,
          state.heroAbilityIcons,
          state.heroAbilityEffects
        )
        writeJsonStorage(STORAGE_KEYS.lastAppliedSignature, sig)
        set({ status, patchAlertVisible: false, lastAppliedSignature: sig })

        if (state.settings.launchAfter) {
          void get().launchDota()
        }
      } else if (res?.cancelled) {
        state.addLog(t('Apply Mods cancelled.'), 'warn')
        set({ progress: { step: 8, total: 8, message: t('Cancelled') } })
      } else if (res) {
        const msg = res.error ? translateMainMessage(res.error) : t('Unknown error')
        state.addLog(t('Installation failed: {msg}', { msg }), 'error')
        set({ progress: { step: 8, total: 8, message: t('Install failed') } })
        await state.openAlert(t('Install Failed'), t('Failed to apply mods:\n{msg}', { msg }))
      }
    } catch (err: unknown) {
      const msg = translateMainMessage(err instanceof Error ? err.message : String(err))
      state.addLog(t('Installation error: {msg}', { msg }), 'error')
      await state.openAlert(t('Install Error'), t('Failed to apply mods: {msg}', { msg }))
    } finally {
      set({ isBusy: false, canCancel: false })
      scheduleProgressReset(get, set)
    }
  },

  cancelInstall: async () => {
    if (!get().canCancel || typeof window.skinforge?.cancelInstall !== 'function') return
    set({ canCancel: false })
    get().addLog(t('Cancelling build...'), 'warn')
    await window.skinforge.cancelInstall().catch(() => false)
  },

  restoreMods: async () => {
    const state = get()
    if (state.isBusy) return

    if (state.settings.confirmRestore) {
      const confirmed = await state.openConfirm({
        title: t('Restore Game Files'),
        message: t('Restore clean game files? This will deactivate all modded cosmetics.'),
        confirmText: t('Restore'),
        danger: true
      })
      if (!confirmed) {
        return
      }
    }

    clearProgressTimer()
    set({ isBusy: true, progress: { step: 2, total: 10, message: t('Restoring original game configuration...') } })
    state.addLog(t('Restoring vanilla Dota 2 game files...'), 'info')

    try {
      const res = await window.skinforge.uninstallMods(state.dotaPath)
      if (res && res.success) {
        state.addLog(t('Vanilla restoration complete! Game is now unmodded.'), 'success')
        set({ progress: { step: 10, total: 10, message: t('Restored') } })
        const status = await window.skinforge.checkStatus(state.dotaPath)
        removeStorageKeys(STORAGE_KEYS.lastAppliedSignature)
        set({ status, patchAlertVisible: false, lastAppliedSignature: null })
      } else if (res) {
        const msg = res.error ? translateMainMessage(res.error) : t('Unknown error')
        state.addLog(t('Restore failed: {msg}', { msg }), 'error')
        await state.openAlert(t('Restore Failed'), t('Failed to restore:\n{msg}', { msg }))
      }
    } catch (err: unknown) {
      const msg = translateMainMessage(err instanceof Error ? err.message : String(err))
      state.addLog(t('Restore error: {msg}', { msg }), 'error')
      await state.openAlert(t('Restore Error'), t('Failed to restore: {msg}', { msg }))
    } finally {
      set({ isBusy: false })
      scheduleProgressReset(get, set)
    }
  },

  refreshStatus: async () => {
    if (!window.skinforge || typeof window.skinforge.checkStatus !== 'function') return
    get().addLog(t('Refreshing status...'), 'info')
    try {
      const status = await window.skinforge.checkStatus(get().dotaPath)
      set({ status, patchAlertVisible: isPatchReset(status, get().settings.autoDetect) })
    } catch (err: unknown) {
      const msg = translateMainMessage(err instanceof Error ? err.message : String(err))
      get().addLog(t('Status refresh failed: {msg}', { msg }), 'error')
    }
  },

  launchDota: () => launchDota(get())
})
