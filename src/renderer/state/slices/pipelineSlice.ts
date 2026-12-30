import type { StateCreator } from 'zustand'
import { countEquippedSlots } from '../../features/armory/state/loadoutSlots'
import { countAbilityIconOverrides } from '../../../shared/armory/abilityIcons'
import { countAbilityEffectOverrides } from '../../../shared/armory/abilityEffects'
import type { PipelineStatus, StepProgress } from '../../../shared/ipc/payloads.types'
import i18n from '../../i18n'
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
        await state.openAlert(i18n.t('dialogs.dotaRunningTitle'), i18n.t('dialogs.dotaRunningMessage'))
        return
      }
    }

    const equipped = collectActiveEquipped(state.heroSlots, state.heroActiveStance)

    const totalSelected = countEquippedSlots(equipped)
    const totalIcons = countAbilityIconOverrides(state.heroAbilityIcons)
    const totalEffects = countAbilityEffectOverrides(state.heroAbilityEffects)
    if (totalSelected + totalIcons + totalEffects === 0) {
      state.addLog(i18n.t('logs.nothingSelected'), 'warn')
      await state.openAlert(i18n.t('dialogs.nothingSelectedTitle'), i18n.t('dialogs.nothingSelectedMessage'))
      return
    }

    clearProgressTimer()
    set({ isBusy: true, canCancel: true, progress: { step: 1, total: 8, message: i18n.t('logs.preparingPack') } })
    state.addLog(i18n.t('logs.buildingPack', { slots: totalSelected, icons: totalIcons, effects: totalEffects }), 'info')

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
          count === 0 ? i18n.t('logs.zeroItemsMatched') : i18n.t('logs.installedPack', { count }),
          count === 0 ? 'warn' : 'success'
        )
        set({
          progress: {
            step: 8,
            total: 8,
            message: count === 0 ? i18n.t('logs.zeroItemsApplied') : i18n.t('logs.modsInstalled')
          }
        })

        const skipped = (res.report?.skipped ?? []).filter((s) => !s.reason?.includes('already provides it'))
        if (skipped.length) {
          const items =
            skipped
              .slice(0, 4)
              .map((s) => `${s.hero}/${s.slot}`)
              .join(', ') + (skipped.length > 4 ? '...' : '')
          state.addLog(i18n.t('logs.skippedSelections', { count: skipped.length, items }), 'warn')
        }
        for (const warning of res.report?.warnings ?? []) state.addLog(warning, 'warn')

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
        state.addLog(i18n.t('logs.applyCancelled'), 'warn')
        set({ progress: { step: 8, total: 8, message: i18n.t('logs.cancelled') } })
      } else if (res) {
        const msg = res.error || i18n.t('common.unknownError')
        state.addLog(i18n.t('logs.installFailed', { error: msg }), 'error')
        set({ progress: { step: 8, total: 8, message: i18n.t('logs.installFailedShort') } })
        await state.openAlert(i18n.t('dialogs.installFailedTitle'), i18n.t('dialogs.installFailedMessage', { error: msg }))
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err)
      state.addLog(i18n.t('logs.installError', { error: msg }), 'error')
      await state.openAlert(i18n.t('dialogs.installErrorTitle'), i18n.t('dialogs.installErrorMessage', { error: msg }))
    } finally {
      set({ isBusy: false, canCancel: false })
      scheduleProgressReset(get, set)
    }
  },

  cancelInstall: async () => {
    if (!get().canCancel || typeof window.skinforge?.cancelInstall !== 'function') return
    set({ canCancel: false })
    get().addLog(i18n.t('logs.cancellingBuild'), 'warn')
    await window.skinforge.cancelInstall().catch(() => false)
  },

  restoreMods: async () => {
    const state = get()
    if (state.isBusy) return

    if (state.settings.confirmRestore) {
      const confirmed = await state.openConfirm({
        title: i18n.t('dialogs.restoreTitle'),
        message: i18n.t('dialogs.restoreMessage'),
        confirmText: i18n.t('topbar.restore'),
        danger: true
      })
      if (!confirmed) {
        return
      }
    }

    clearProgressTimer()
    set({ isBusy: true, progress: { step: 2, total: 10, message: i18n.t('logs.restoringConfig') } })
    state.addLog(i18n.t('logs.restoringFiles'), 'info')

    try {
      const res = await window.skinforge.uninstallMods(state.dotaPath)
      if (res && res.success) {
        state.addLog(i18n.t('logs.restoreComplete'), 'success')
        set({ progress: { step: 10, total: 10, message: i18n.t('logs.restored') } })
        const status = await window.skinforge.checkStatus(state.dotaPath)
        removeStorageKeys(STORAGE_KEYS.lastAppliedSignature)
        set({ status, patchAlertVisible: false, lastAppliedSignature: null })
      } else if (res) {
        const msg = res.error || i18n.t('common.unknownError')
        state.addLog(i18n.t('logs.restoreFailed', { error: msg }), 'error')
        await state.openAlert(i18n.t('dialogs.restoreFailedTitle'), i18n.t('dialogs.restoreFailedMessage', { error: msg }))
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err)
      state.addLog(i18n.t('logs.restoreError', { error: msg }), 'error')
      await state.openAlert(i18n.t('dialogs.restoreErrorTitle'), i18n.t('dialogs.restoreErrorMessage', { error: msg }))
    } finally {
      set({ isBusy: false })
      scheduleProgressReset(get, set)
    }
  },

  refreshStatus: async () => {
    if (!window.skinforge || typeof window.skinforge.checkStatus !== 'function') return
    get().addLog(i18n.t('logs.refreshingStatus'), 'info')
    try {
      const status = await window.skinforge.checkStatus(get().dotaPath)
      set({ status, patchAlertVisible: isPatchReset(status, get().settings.autoDetect) })
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err)
      get().addLog(i18n.t('logs.statusRefreshFailed', { error: msg }), 'error')
    }
  },

  launchDota: () => launchDota(get())
})
