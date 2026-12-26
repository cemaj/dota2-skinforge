import { useRef, useState, type ChangeEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { resolveAppSettings } from '../../../shared/settings/appSettings'
import { BACKUP_STORAGE_KEYS, buildConfigBackup, parseConfigBackup, type BackupStorageKey } from '../../../shared/settings/configBackup'
import Button from '../../components/ui/Button'
import { removeStorageKeys, STORAGE_KEYS, writeJsonStorage } from '../../state/storage'
import { useAppStore } from '../../state/useAppStore'

const ConfigBackupSettings = () => {
  const { t } = useTranslation()
  const settings = useAppStore((s) => s.settings)
  const dotaPath = useAppStore((s) => s.dotaPath)
  const updateSettings = useAppStore((s) => s.updateSettings)
  const saveSettings = useAppStore((s) => s.saveSettings)
  const openConfirm = useAppStore((s) => s.openConfirm)
  const addLog = useAppStore((s) => s.addLog)

  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'error'; text: string } | null>(null)

  const showFeedback = (kind: 'success' | 'error', text: string) => {
    setFeedback({ kind, text })
    setTimeout(() => setFeedback((cur) => (cur?.text === text ? null : cur)), 4000)
  }

  const handleExport = () => {
    const storage: Partial<Record<BackupStorageKey, unknown>> = {}
    for (const key of BACKUP_STORAGE_KEYS) {
      try {
        const raw = localStorage.getItem(key)
        if (raw) storage[key] = JSON.parse(raw)
      } catch {
        // Skip malformed keys rather than failing the backup.
      }
    }
    const backup = buildConfigBackup(storage, settings)
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const date = new Date().toISOString().slice(0, 10)
    const link = document.createElement('a')
    link.href = url
    link.download = `skinforge-config-${date}.json`
    link.click()
    URL.revokeObjectURL(url)
    addLog(t('logs.exportedBackup', { filename: `skinforge-config-${date}.json` }), 'success')
    showFeedback('success', t('settings.backup.exportedFeedback'))
  }

  const handleImportFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return

    const text = await file.text()
    const parsed = parseConfigBackup(text)
    if (!parsed.ok) {
      addLog(t('logs.importBackupFailed', { error: parsed.error }), 'error')
      showFeedback('error', parsed.error)
      return
    }

    const { backup, summary } = parsed
    const parts = [
      t('settings.backup.partHeroes', { count: summary.equippedHeroes }),
      t('settings.backup.partPresets', { count: summary.presets }),
      t('settings.backup.partHeroPresets', { count: summary.heroPresets }),
      t('settings.backup.partFavorites', { count: summary.favorites })
    ]
    if (summary.hasSettings) parts.push(t('settings.backup.partSettings'))

    const confirmed = await openConfirm({
      title: t('settings.backup.importTitle'),
      message: t('settings.backup.importMessage', { parts: parts.join(', ') }),
      confirmText: t('settings.backup.importConfirm')
    })
    if (!confirmed) return

    removeStorageKeys(...BACKUP_STORAGE_KEYS, STORAGE_KEYS.lastAppliedSignature)
    for (const key of BACKUP_STORAGE_KEYS) {
      if (backup.storage[key] !== undefined) {
        writeJsonStorage(key, backup.storage[key])
      }
    }

    if (backup.settings) {
      // Preserve this machine's detected Dota 2 path when present so cross-PC transfers keep working.
      const merged = resolveAppSettings(
        { ...backup.settings, dotaPath: dotaPath || backup.settings.dotaPath || '' },
        dotaPath,
        settings.language
      )
      updateSettings(merged, { persist: false })
      await saveSettings()
    }

    addLog(t('logs.importedBackup'), 'success')
    window.location.reload()
  }

  return (
    <div className="p-5 rounded-xl bg-white/5 border border-white/10 flex flex-col gap-4">
      <div className="text-xs font-bold uppercase tracking-wider text-purple-400">{t('settings.backup.section')}</div>
      <div className="flex items-center justify-between gap-4 py-1">
        <div>
          <div className="text-xs font-semibold text-white">{t('settings.backup.title')}</div>
          <span className="text-[11px] text-slate-400 block mt-0.5">{t('settings.backup.description')}</span>
          {feedback && (
            <span className={`text-[11px] font-semibold block mt-1.5 ${feedback.kind === 'error' ? 'text-rose-400' : 'text-emerald-400'}`}>
              {feedback.text}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={(e) => void handleImportFile(e)}
          />
          <Button id="btnExportConfig" variant="secondary" size="sm" onClick={handleExport}>
            {t('settings.backup.exportButton')}
          </Button>
          <Button id="btnImportConfig" variant="secondary" size="sm" onClick={() => fileInputRef.current?.click()}>
            {t('settings.backup.importButton')}
          </Button>
        </div>
      </div>
    </div>
  )
}

export default ConfigBackupSettings
