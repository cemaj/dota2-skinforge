import { Check, Play, RefreshCw, RotateCcw, Search, Trash2 } from 'lucide-react'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { countAbilityIconOverrides } from '../../../shared/armory/abilityIcons'
import { countAbilityEffectOverrides } from '../../../shared/armory/abilityEffects'
import { countEquippedSlots } from '../../features/armory/state/loadoutSlots'
import { computeLoadoutSignature } from '../../state/slices/loadoutSignature'
import { useAppStore } from '../../state/useAppStore'
import Button from '../ui/Button'
import TopbarBanners from './TopbarBanners'

const Topbar = () => {
  const { t } = useTranslation()
  const activeTab = useAppStore((s) => s.activeTab)
  const activeCategoryGroup = useAppStore((s) => s.activeCategoryGroup)
  const status = useAppStore((s) => s.status)
  const isBusy = useAppStore((s) => s.isBusy)

  const launchDota = useAppStore((s) => s.launchDota)
  const applyMods = useAppStore((s) => s.applyMods)
  const restoreMods = useAppStore((s) => s.restoreMods)
  const refreshStatus = useAppStore((s) => s.refreshStatus)
  const clearAllEquippedSlots = useAppStore((s) => s.clearAllEquippedSlots)
  const heroSlots = useAppStore((s) => s.heroSlots)
  const heroActiveStance = useAppStore((s) => s.heroActiveStance)
  const heroCustomizations = useAppStore((s) => s.heroCustomizations)
  const heroAbilityIcons = useAppStore((s) => s.heroAbilityIcons)
  const heroAbilityEffects = useAppStore((s) => s.heroAbilityEffects)
  const lastAppliedSignature = useAppStore((s) => s.lastAppliedSignature)
  const setGlobalSearchOpen = useAppStore((s) => s.setGlobalSearchOpen)

  const totalEquipped = countEquippedSlots(heroSlots)
  const totalChanges = totalEquipped + countAbilityIconOverrides(heroAbilityIcons) + countAbilityEffectOverrides(heroAbilityEffects)
  const currentSignature = useMemo(
    () => computeLoadoutSignature(heroSlots, heroActiveStance, heroCustomizations, heroAbilityIcons, heroAbilityEffects),
    [heroSlots, heroActiveStance, heroCustomizations, heroAbilityIcons, heroAbilityEffects]
  )
  const hasUnappliedChanges =
    totalChanges > 0 && (!status?.installed || (lastAppliedSignature !== null && currentSignature !== lastAppliedSignature))

  const appInfo = (typeof window !== 'undefined' && window.appInfo) || {
    name: 'Dota 2 SkinForge'
  }

  let title = t('topbar.categories.hero.title')
  let sub = t('topbar.categories.hero.sub')

  if (activeTab === 'heroes') {
    const group = activeCategoryGroup === 'world' || activeCategoryGroup === 'interface' ? activeCategoryGroup : 'hero'
    title = t(`topbar.categories.${group}.title`)
    sub = t(`topbar.categories.${group}.sub`)
  } else if (activeTab === 'presets') {
    title = t('topbar.tabs.presets.title')
    sub = t('topbar.tabs.presets.sub')
  } else if (activeTab === 'launch') {
    title = t('topbar.tabs.launch.title')
    sub = t('topbar.tabs.launch.sub')
  } else if (activeTab === 'settings') {
    title = t('topbar.tabs.settings.title')
    sub = t('topbar.tabs.settings.sub')
  } else if (activeTab === 'about') {
    title = t('topbar.tabs.about.title', { appName: appInfo.name })
    sub = t('topbar.tabs.about.sub')
  }

  return (
    <>
      <header className="h-16 px-6 flex items-center justify-between border-b border-white/5 bg-[#0e121d]/85 backdrop-blur-md z-10 shrink-0">
        <div className="flex flex-col min-w-0">
          <span id="topbarTitle" className="text-base font-bold tracking-tight text-white truncate">
            {title}
          </span>
          <span id="topbarSub" className="text-[11px] text-slate-400 truncate">
            {sub}
          </span>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <div
            id="dotaRunningPill"
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold text-emerald-400 border border-emerald-500/30 bg-emerald-500/10 ${
              status?.dotaRunning ? '' : 'hidden'
            }`}
          >
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_#10b981] animate-pulse" /> {t('topbar.running')}
          </div>

          <Button
            id="btnGlobalSearch"
            variant="ghost"
            size="sm"
            title={t('topbar.globalSearchTitle')}
            onClick={() => setGlobalSearchOpen(true)}
          >
            <Search className="w-3.5 h-3.5 text-slate-400" />
            <kbd dir="ltr" className="text-[10px] font-mono text-slate-400">
              Ctrl+K
            </kbd>
          </Button>

          <Button id="btnPlayDota" variant="play" title={t('topbar.playTitle')} onClick={launchDota}>
            <Play className="w-3.5 h-3.5 fill-current" />
            <span>{t('topbar.play')}</span>
          </Button>

          <Button
            id="btnApplyAll"
            variant="primary"
            glow
            disabled={isBusy}
            title={hasUnappliedChanges ? t('topbar.applyModsUnappliedTitle') : t('topbar.applyModsTitle')}
            onClick={applyMods}
          >
            <Check className="w-4 h-4" />
            <span>{t('topbar.applyMods')}</span>
            {hasUnappliedChanges && (
              <span
                aria-label={t('topbar.unappliedChanges')}
                className="w-2 h-2 rounded-full bg-amber-300 shadow-[0_0_8px_#fcd34d] animate-pulse"
              />
            )}
          </Button>

          <Button
            id="btnClearAllSlots"
            variant="ghost"
            disabled={isBusy || totalChanges === 0}
            title={totalChanges > 0 ? t('topbar.clearAllTitle') : t('topbar.clearAllEmptyTitle')}
            onClick={clearAllEquippedSlots}
          >
            <Trash2 className="w-4 h-4 text-slate-400" />
            <span>{t('topbar.clearAll')}</span>
            {totalChanges > 0 && (
              <span className="text-[10px] bg-white/10 px-1.5 py-0.5 rounded-full text-slate-300 font-mono">{totalChanges}</span>
            )}
          </Button>

          <Button id="btnRestore" variant="ghost" disabled={isBusy} title={t('topbar.restoreTitle')} onClick={restoreMods}>
            <RotateCcw className="w-4 h-4" />
            <span>{t('topbar.restore')}</span>
          </Button>

          <Button id="btnRefreshTop" variant="icon" title={t('topbar.refreshTitle')} onClick={refreshStatus}>
            <RefreshCw className={`w-4 h-4 ${isBusy ? 'animate-spin' : ''}`} />
          </Button>
        </div>
      </header>

      <TopbarBanners />
    </>
  )
}

export default Topbar
