import { useState } from 'react'
import Button from '../../components/ui/Button'
import { useT } from '../../i18n'
import { useAppStore } from '../../state/useAppStore'

import ConfigBackupSettings from './ConfigBackupSettings'
import GameSettingsFields from './GameSettingsFields'
import LanguageSettings from './LanguageSettings'
import UpdateSettings from './UpdateSettings'

const SettingsView = () => {
  const t = useT()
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
        title: t('Clear Saved Presets'),
        message: t('Clear all saved presets? This cannot be undone.'),
        confirmText: t('Clear Presets'),
        danger: true
      })
    ) {
      clearAllPresets()
    }
  }

  const handleResetDefaults = async () => {
    if (
      await openConfirm({
        title: t('Reset Settings'),
        message: t('Reset all settings to default values?'),
        confirmText: t('Reset'),
        danger: true
      })
    ) {
      resetSettings()
    }
  }

  const handleClearCache = async () => {
    if (
      await openConfirm({
        title: t('Clear Icon Cache'),
        message: t('Clear the extracted icon cache? Skinforge can restore it from the bundled icon pack.'),
        confirmText: t('Clear Cache'),
        danger: true
      })
    ) {
      await clearIconCache()
    }
  }

  const handleClearAssetCache = async () => {
    if (
      await openConfirm({
        title: t('Clear Cosmetic Asset Cache'),
        message: t('Remove downloaded Arcana, Persona, and terrain packages? They will be re-downloaded automatically when needed.'),
        confirmText: t('Clear Assets'),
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
          <h3 className="text-xl font-extrabold text-white">{t('Settings')}</h3>
          <p className="text-xs text-slate-400 mt-1">{t('Configure {name} preferences and Dota 2 path', { name: 'Dota 2 SkinForge' })}</p>
        </div>

        <LanguageSettings />

        <GameSettingsFields />

        <ConfigBackupSettings />

        {/* Assets & Cache */}
        <div className="p-5 rounded-xl bg-white/5 border border-white/10 flex flex-col gap-4">
          <div className="text-xs font-bold uppercase tracking-wider text-purple-400">{t('Assets & Icon Cache')}</div>
          <div className="flex items-center justify-between gap-4 py-2 border-b border-white/5">
            <div>
              <div className="text-xs font-semibold text-white">{t('Local Icon Cache')}</div>
              <span id="iconCacheStatsLabel" className="text-[11px] text-slate-400 block mt-0.5">
                {t('{count} items cached ({size})', { count: cacheCount, size: cacheSize })}
              </span>
            </div>
            <div>
              <Button id="btnClearIconCache" variant="secondary" size="sm" onClick={handleClearCache}>
                {t('Clear Cache')}
              </Button>
            </div>
          </div>
          <div className="flex items-center justify-between gap-4 py-2">
            <div>
              <div className="text-xs font-semibold text-white">{t('Downloaded Cosmetic Assets')}</div>
              <span id="assetCacheStatsLabel" className="text-[11px] text-slate-400 block mt-0.5">
                {t(assetCount === 1 ? '{count} package cached ({size})' : '{count} packages cached ({size})', {
                  count: assetCount,
                  size: assetSize
                })}
              </span>
            </div>
            <div>
              <Button id="btnClearAssetCache" variant="secondary" size="sm" disabled={assetCount === 0} onClick={handleClearAssetCache}>
                {t('Clear Assets')}
              </Button>
            </div>
          </div>
        </div>

        <UpdateSettings />

        {/* Danger Zone */}
        <div className="p-5 rounded-xl bg-rose-500/5 border border-rose-500/20 flex flex-col gap-4">
          <div className="text-xs font-bold uppercase tracking-wider text-rose-400">{t('Danger Zone')}</div>
          <div className="flex items-center justify-between gap-4 py-2 border-b border-rose-500/10">
            <div className="text-xs font-semibold text-white">{t('Clear all saved presets')}</div>
            <div>
              <Button id="btnClearPresets" variant="danger" size="sm" onClick={handleClearPresets}>
                {t('Clear Presets')}
              </Button>
            </div>
          </div>
          <div className="flex items-center justify-between gap-4 py-2">
            <div className="text-xs font-semibold text-white">{t('Reset all settings to default')}</div>
            <div>
              <Button id="btnResetSettings" variant="danger" size="sm" onClick={handleResetDefaults}>
                {t('Reset Settings')}
              </Button>
            </div>
          </div>
        </div>

        {/* Save Row */}
        <div className="flex items-center gap-3 pt-2">
          <Button id="btnSaveSettings" variant="primary" onClick={handleSave}>
            {t('Save Settings')}
          </Button>
          <span id="settingsSavedMsg" className={`text-xs font-semibold text-emerald-400 ${savedSuccess ? '' : 'hidden'}`}>
            {t('✅ Saved!')}
          </span>
        </div>
      </div>
    </section>
  )
}

export default SettingsView
