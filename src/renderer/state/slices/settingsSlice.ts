import type { StateCreator } from 'zustand'
import { resolveAppSettings, type AppSettings } from '../../../shared/settings/appSettings'
import type { IconCacheStats } from '../../../shared/ipc/payloads.types'
import { setActiveLanguage, t } from '../../i18n/translate'
import type { AppStoreState } from '../useAppStore'

export interface SettingsSlice {
  dotaPath: string
  settings: AppSettings
  cacheStats: IconCacheStats | null
  assetCacheStats: IconCacheStats | null

  updateSettings: (newSettings: Partial<AppSettings>, options?: { persist?: boolean }) => void
  saveSettings: () => Promise<boolean>
  resetSettings: () => void
  selectDotaDirectory: () => Promise<void>
  clearIconCache: () => Promise<void>
  clearAssetCache: () => Promise<void>
}

export const createSettingsSlice: StateCreator<AppStoreState, [], [], SettingsSlice> = (set, get) => ({
  dotaPath: '',
  settings: resolveAppSettings(),
  cacheStats: null,
  assetCacheStats: null,

  updateSettings: (newSettings, options) => {
    const shouldPersist = options?.persist !== false
    set((state) => {
      const updated = { ...state.settings, ...newSettings }
      setActiveLanguage(updated.language)
      if (shouldPersist && window.skinforge && typeof window.skinforge.writeSettings === 'function') {
        window.skinforge.writeSettings(updated).catch(() => {})
      }
      return { settings: updated }
    })
  },

  saveSettings: async () => {
    const { settings } = get()
    try {
      if (window.skinforge && typeof window.skinforge.writeSettings === 'function') {
        await window.skinforge.writeSettings(settings)
      }
      await get().refreshStatus()
      get().addLog(t('Settings saved successfully.'), 'success')
      return true
    } catch (e: unknown) {
      const err = e instanceof Error ? e.message : String(e)
      get().addLog(t('Failed to save settings: {error}', { error: err }), 'error')
      return false
    }
  },

  resetSettings: () => {
    const state = get()
    const defaults = resolveAppSettings({ lastSeenWhatsNewVersion: state.settings.lastSeenWhatsNewVersion }, state.dotaPath)
    setActiveLanguage(defaults.language)
    set({ settings: defaults })
    void get().saveSettings()
    get().addLog(t('Settings reset to defaults.'), 'info')
  },

  selectDotaDirectory: async () => {
    if (!window.skinforge || typeof window.skinforge.selectDirectory !== 'function') return
    try {
      const res = await window.skinforge.selectDirectory()
      if (res && res.path) {
        set((state) => ({
          dotaPath: res.path,
          settings: { ...state.settings, dotaPath: res.path }
        }))
        await get().saveSettings()
        get().addLog(t('Game directory updated: {path}', { path: res.path }), 'info')
      }
    } catch (e: unknown) {
      const err = e instanceof Error ? e.message : String(e)
      get().addLog(t('Directory selection failed: {error}', { error: err }), 'error')
    }
  },

  clearIconCache: async () => {
    if (!window.skinforge || typeof window.skinforge.clearIconCache !== 'function') return
    try {
      const ok = await window.skinforge.clearIconCache()
      if (ok) {
        const stats = await window.skinforge.getCacheStats()
        set({ cacheStats: stats })
        get().addLog(t('Local icon cache cleared successfully.'), 'success')
      }
    } catch (e: unknown) {
      const err = e instanceof Error ? e.message : String(e)
      get().addLog(t('Failed to clear icon cache: {error}', { error: err }), 'error')
    }
  },

  clearAssetCache: async () => {
    if (!window.skinforge || typeof window.skinforge.clearAssetCache !== 'function') return
    try {
      const ok = await window.skinforge.clearAssetCache()
      if (ok) {
        const stats = await window.skinforge.getAssetCacheStats()
        set({ assetCacheStats: stats })
        get().addLog(t('Downloaded cosmetic asset cache cleared successfully.'), 'success')
      }
    } catch (e: unknown) {
      const err = e instanceof Error ? e.message : String(e)
      get().addLog(t('Failed to clear cosmetic asset cache: {error}', { error: err }), 'error')
    }
  }
})
