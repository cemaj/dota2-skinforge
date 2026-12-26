import type { StateCreator } from 'zustand'
import type { ReleaseNotesInfo, UpdateDownloadProgress, UpdateInfo } from '../../../shared/ipc/updatePayloads.types'
import { t } from '../../i18n/translate'
import type { AppStoreState } from '../useAppStore'

type WhatsNewInfo = ReleaseNotesInfo & { loading?: boolean }

export type UpdateStatus = 'idle' | 'checking' | 'available' | 'up-to-date' | 'downloading' | 'downloaded' | 'error'

export interface UpdateSlice {
  updateStatus: UpdateStatus
  updateInfo: UpdateInfo | null
  updateProgress: UpdateDownloadProgress | null
  downloadedUpdatePath: string | null
  downloadedUpdateSha256: string | null
  whatsNewInfo: WhatsNewInfo | null
  isWhatsNewOpen: boolean

  checkForUpdates: (manual?: boolean) => Promise<void>
  downloadUpdate: (assetUrl: string, filename: string, expectedSha256?: string) => Promise<void>
  installUpdate: () => Promise<void>
  loadWhatsNew: (version: string) => Promise<void>
  dismissWhatsNew: () => Promise<void>
}

let isInstallingUpdate = false

export const createUpdateSlice: StateCreator<AppStoreState, [], [], UpdateSlice> = (set, get) => ({
  updateStatus: 'idle',
  updateInfo: null,
  updateProgress: null,
  downloadedUpdatePath: null,
  downloadedUpdateSha256: null,
  whatsNewInfo: null,
  isWhatsNewOpen: false,

  loadWhatsNew: async (version) => {
    set({ isWhatsNewOpen: true, whatsNewInfo: { version, releaseNotes: '', publishedAt: '', htmlUrl: '', loading: true } })
    try {
      const info = await window.skinforge.getReleaseNotes(version)
      set({ whatsNewInfo: info })
    } catch (err: unknown) {
      const error = err instanceof Error ? err.message : String(err)
      set({ whatsNewInfo: { version, releaseNotes: '', publishedAt: '', htmlUrl: '', error } })
    }
  },

  dismissWhatsNew: async () => {
    const version = get().whatsNewInfo?.version
    set({ isWhatsNewOpen: false })
    if (!version) return
    const settings = { ...get().settings, lastSeenWhatsNewVersion: version }
    set({ settings })
    try {
      await window.skinforge?.writeSettings?.(settings)
    } catch {
      // If saving fails, the dialog can be shown again next launch.
    }
    if (get().updateStatus === 'available') set({ isUpdateModalOpen: true })
  },

  checkForUpdates: async (manual: boolean = false) => {
    if (!window.skinforge || typeof window.skinforge.checkForUpdates !== 'function') return
    const currentStatus = get().updateStatus
    if (currentStatus === 'checking' || currentStatus === 'downloading') return

    set({ updateStatus: 'checking' })
    if (manual) {
      get().addLog(t('Checking for updates...'), 'info')
    }

    try {
      const info = await window.skinforge.checkForUpdates()
      if (info.error) {
        set({ updateStatus: 'error', updateInfo: info })
        if (manual) {
          get().addLog(t('Update check failed: {error}', { error: info.error }), 'error')
        }
        return
      }

      if (info.updateAvailable) {
        set({ updateStatus: 'available', updateInfo: info, isUpdateModalOpen: manual || !get().isWhatsNewOpen })
        get().addLog(t('A new version of SkinForge is available: {version}!', { version: info.displayVersion ?? '' }), 'success')
      } else {
        set({ updateStatus: 'up-to-date', updateInfo: info })
        if (manual) {
          get().addLog(t('SkinForge is up to date ({version}).', { version: info.currentVersion || t('current') }), 'info')
        }
      }
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : String(err)
      set({ updateStatus: 'error' })
      if (manual) {
        get().addLog(t('Update check error: {error}', { error: errMsg }), 'error')
      }
    }
  },

  downloadUpdate: async (assetUrl: string, filename: string, expectedSha256?: string) => {
    if (!window.skinforge || typeof window.skinforge.downloadUpdate !== 'function') return
    if (get().updateStatus === 'downloading') return

    set({ updateStatus: 'downloading', updateProgress: null, downloadedUpdateSha256: null })
    get().addLog(t('Downloading update: {filename}...', { filename }), 'info')

    let cleanup: (() => void) | undefined
    if (typeof window.skinforge.onUpdateProgress === 'function') {
      cleanup = window.skinforge.onUpdateProgress((progress) => {
        set({ updateProgress: progress })
      })
    }

    try {
      const res = await window.skinforge.downloadUpdate({ assetUrl, filename, expectedSha256 })
      if (cleanup) cleanup()

      if (res && res.ok && res.filePath && res.sha256) {
        set({
          updateStatus: 'downloaded',
          downloadedUpdatePath: res.filePath,
          downloadedUpdateSha256: res.sha256
        })
        get().addLog(t('Update downloaded and integrity verified (SHA-256: {hash}...)', { hash: res.sha256.slice(0, 12) }), 'success')
      } else {
        set({ updateStatus: 'error' })
        get().addLog(t('Failed to download update: {error}', { error: res?.error || t('Unknown error') }), 'error')
      }
    } catch (err: unknown) {
      if (cleanup) cleanup()
      const msg = err instanceof Error ? err.message : String(err)
      set({ updateStatus: 'error' })
      get().addLog(t('Download failed: {error}', { error: msg }), 'error')
    }
  },

  installUpdate: async () => {
    const { downloadedUpdatePath, downloadedUpdateSha256 } = get()
    if (isInstallingUpdate || !downloadedUpdatePath || !window.skinforge || typeof window.skinforge.installUpdate !== 'function') return

    isInstallingUpdate = true
    get().addLog(t('Launching verified update installer...'), 'info')
    try {
      const res = await window.skinforge.installUpdate({
        filePath: downloadedUpdatePath,
        expectedSha256: downloadedUpdateSha256 || undefined
      })
      if (res && !res.ok) {
        get().addLog(t('Failed to launch update: {error}', { error: res.error || t('Unknown error') }), 'error')
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err)
      get().addLog(t('Failed to launch update: {error2}', { error2: msg }), 'error')
    } finally {
      isInstallingUpdate = false
    }
  }
})
