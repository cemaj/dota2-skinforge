import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import Button from '../../components/ui/Button'
import { useAppStore } from '../../state/useAppStore'

import ConfigBackupSettings from './ConfigBackupSettings'
import GameSettingsFields from './GameSettingsFields'
import LanguageSettings from './LanguageSettings'
import UpdateSettings from './UpdateSettings'

const SettingsView = () => {
  const { t } = useTranslation()
  const cacheStats = useAppStore((s) => s.cacheStats)
  const assetCacheStats = useAppStore((s) => s.assetCacheStats)
  const saveSettings = useAppStore((s) => s.saveSettings)
  const resetSettings = useAppStore((s) => s.resetSettings)
  const clearIconCache = useAppStore((s) => s.clearIconCache)
  const clearAssetCache = useAppStore((s) => s.clearAssetCache)
  const clearAllPresets = useAppStore((s) => s.clearAllPresets)
  const openConfirm = useAppStore((s) => s.openConfirm)

  const [savedSuccess, setSavedSuccess] = useState(false)

  const handleSave = async () => {
    const ok = await saveSettings()
    if (ok) {
      setSavedSuccess(true)
      setTimeout(() => setSavedSuccess(false), 2500)
    }
  }

  const handleClearPresets = async () => {
    if (
      await openConfirm({
        title: t('settings.dangerZone.clearPresetsTitle'),
        message: t('settings.dangerZone.clearPresetsMessage'),
        confirmText: t('settings.dangerZone.clearPresetsButton'),
        danger: true
      })
    ) {
      clearAllPresets()
    }
  }

  const handleResetDefaults = async () => {
    if (
      await openConfirm({
        title: t('settings.dangerZone.resetSettingsTitle'),
        message: t('settings.dangerZone.resetSettingsMessage'),
        confirmText: t('common.reset'),
        danger: true
      })
    ) {
      resetSettings()
    }
  }

  const handleClearCache = async () => {
    if (
      await openConfirm({
        title: t('settings.cache.clearCacheTitle'),
        message: t('settings.cache.clearCacheMessage'),
        confirmText: t('settings.cache.clearCache'),
        danger: true
      })
    ) {
      await clearIconCache()
    }
  }

  const handleClearAssetCache = async () => {
    if (
      await openConfirm({
        title: t('settings.cache.clearAssetsTitle'),
        message: t('settings.cache.clearAssetsMessage'),
        confirmText: t('settings.cache.clearAssets'),
        danger: true
      })
    ) {
      await clearAssetCache()
    }
  }

  const cacheCount = cacheStats?.count ?? 0
  const cacheSize = cacheStats?.formattedSize ?? '0 B'
  const assetCount = assetCacheStats?.count ?? 0
  const assetSize = assetCacheStats?.formattedSize ?? '0 B'

  return (
    <section id="tabSettings" className="flex-1 h-full overflow-y-auto p-8">
      <div className="max-w-4xl mx-auto flex flex-col gap-6">
        <div>
          <h3 className="text-xl font-extrabold text-white">{t('settings.title')}</h3>
          <p className="text-xs text-slate-400 mt-1">{t('settings.subtitle', { appName: 'Dota 2 SkinForge' })}</p>
        </div>

        <LanguageSettings />

        <GameSettingsFields />

        <ConfigBackupSettings />

        {/* Assets & Cache */}
        <div className="p-5 rounded-xl bg-white/5 border border-white/10 flex flex-col gap-4">
          <div className="text-xs font-bold uppercase tracking-wider text-purple-400">{t('settings.cache.section')}</div>
          <div className="flex items-center justify-between gap-4 py-2 border-b border-white/5">
            <div>
              <div className="text-xs font-semibold text-white">{t('settings.cache.iconCache')}</div>
              <span id="iconCacheStatsLabel" className="text-[11px] text-slate-400 block mt-0.5">
                {t('settings.cache.iconCacheStats', { count: cacheCount, size: cacheSize })}
              </span>
            </div>
            <div>
              <Button id="btnClearIconCache" variant="secondary" size="sm" onClick={handleClearCache}>
                {t('settings.cache.clearCache')}
              </Button>
            </div>
          </div>
          <div className="flex items-center justify-between gap-4 py-2">
            <div>
              <div className="text-xs font-semibold text-white">{t('settings.cache.assetCache')}</div>
              <span id="assetCacheStatsLabel" className="text-[11px] text-slate-400 block mt-0.5">
                {t('settings.cache.assetCacheStats', { count: assetCount, size: assetSize })}
              </span>
            </div>
            <div>
              <Button id="btnClearAssetCache" variant="secondary" size="sm" disabled={assetCount === 0} onClick={handleClearAssetCache}>
                {t('settings.cache.clearAssets')}
              </Button>
            </div>
          </div>
        </div>

        <UpdateSettings />

        {/* Danger Zone */}
        <div className="p-5 rounded-xl bg-rose-500/5 border border-rose-500/20 flex flex-col gap-4">
          <div className="text-xs font-bold uppercase tracking-wider text-rose-400">{t('settings.dangerZone.section')}</div>
          <div className="flex items-center justify-between gap-4 py-2 border-b border-rose-500/10">
            <div className="text-xs font-semibold text-white">{t('settings.dangerZone.clearPresetsLabel')}</div>
            <div>
              <Button id="btnClearPresets" variant="danger" size="sm" onClick={handleClearPresets}>
                {t('settings.dangerZone.clearPresetsButton')}
              </Button>
            </div>
          </div>
          <div className="flex items-center justify-between gap-4 py-2">
            <div className="text-xs font-semibold text-white">{t('settings.dangerZone.resetSettingsLabel')}</div>
            <div>
              <Button id="btnResetSettings" variant="danger" size="sm" onClick={handleResetDefaults}>
                {t('settings.dangerZone.resetSettingsButton')}
              </Button>
            </div>
          </div>
        </div>

        {/* Save Row */}
        <div className="flex items-center gap-3 pt-2">
          <Button id="btnSaveSettings" variant="primary" onClick={handleSave}>
            {t('settings.saveButton')}
          </Button>
          <span id="settingsSavedMsg" className={`text-xs font-semibold text-emerald-400 ${savedSuccess ? '' : 'hidden'}`}>
            ✅ {t('common.saved')}
          </span>
        </div>
      </div>
    </section>
  )
}

export default SettingsView
