import { ArrowDownToLine, Check, RefreshCw } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { APP_CONFIG } from '../../../shared/constants/appConfig'
import Button from '../../components/ui/Button'
import { useAppStore } from '../../state/useAppStore'

const AboutView = () => {
  const { t } = useTranslation()
  const appInfo = typeof window !== 'undefined' ? window.appInfo : null
  const checkForUpdates = useAppStore((s) => s.checkForUpdates)
  const updateStatus = useAppStore((s) => s.updateStatus)
  const updateInfo = useAppStore((s) => s.updateInfo)
  const setUpdateModalOpen = useAppStore((s) => s.setUpdateModalOpen)

  return (
    <section id="tabAbout" className="flex-1 h-full overflow-y-auto p-8">
      <div className="max-w-4xl mx-auto flex flex-col gap-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 p-6 rounded-2xl bg-white/5 border border-white/10 backdrop-blur-sm">
          <div className="flex items-center gap-6">
            <img
              className="w-16 h-16 rounded-2xl object-cover border-2 border-white/15 shadow-2xl shrink-0"
              src="assets/icon.png"
              alt="Dota 2 SkinForge Logo"
            />
            <div>
              <div className="text-2xl font-extrabold text-white tracking-tight" data-app-name>
                {appInfo?.name || APP_CONFIG.name}
              </div>
              <div className="text-xs text-slate-400 mt-1 font-medium flex items-center gap-2" data-app-version-sub>
                <span>{t('about.versionSub', { version: appInfo?.displayVersion || APP_CONFIG.displayVersion })}</span>
                {updateStatus === 'up-to-date' && (
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 font-semibold flex items-center gap-1">
                    <Check className="size-2.5" /> {t('about.latestBadge')}
                  </span>
                )}
                {(updateStatus === 'available' || updateStatus === 'downloaded') && updateInfo?.displayVersion && (
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-purple-500/20 border border-purple-500/40 text-purple-300 font-semibold">
                    {updateStatus === 'downloaded'
                      ? t('settings.updates.readyBadge', { version: updateInfo.displayVersion })
                      : t('settings.updates.newBadge', { version: updateInfo.displayVersion })}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:self-center">
            {updateStatus === 'available' || updateStatus === 'downloaded' ? (
              <Button id="btnAboutViewUpdate" variant="primary" size="sm" onClick={() => setUpdateModalOpen(true)}>
                <ArrowDownToLine className="size-3.5 me-1.5" />
                {updateStatus === 'downloaded'
                  ? t('about.installVersion', { version: updateInfo?.displayVersion ?? '' })
                  : t('about.updateToVersion', { version: updateInfo?.displayVersion ?? '' })}
              </Button>
            ) : (
              <Button
                id="btnAboutCheckUpdate"
                variant="secondary"
                size="sm"
                onClick={() => checkForUpdates(true)}
                disabled={updateStatus === 'checking' || updateStatus === 'downloading'}
              >
                <RefreshCw className={`size-3.5 me-1.5 ${updateStatus === 'checking' ? 'animate-spin' : ''}`} />
                {updateStatus === 'checking' ? t('common.checking') : t('settings.updates.checkForUpdates')}
              </Button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="p-5 rounded-xl bg-white/5 border border-white/10 flex flex-col gap-2.5 hover:border-white/20 transition-all">
            <div className="text-2xl">🔮</div>
            <h4 className="text-sm font-bold text-white">{t('about.cards.howItWorksTitle')}</h4>
            <p className="text-xs text-slate-400 leading-relaxed">{t('about.cards.howItWorksBody')}</p>
          </div>

          <div className="p-5 rounded-xl bg-white/5 border border-white/10 flex flex-col gap-2.5 hover:border-white/20 transition-all">
            <div className="text-2xl">🛡️</div>
            <h4 className="text-sm font-bold text-white">{t('about.cards.noInjectionTitle')}</h4>
            <p className="text-xs text-slate-400 leading-relaxed">{t('about.cards.noInjectionBody')}</p>
          </div>

          <div className="p-5 rounded-xl bg-white/5 border border-white/10 flex flex-col gap-2.5 hover:border-white/20 transition-all">
            <div className="text-2xl">🔄</div>
            <h4 className="text-sm font-bold text-white">{t('about.cards.steamUpdatesTitle')}</h4>
            <p className="text-xs text-slate-400 leading-relaxed">{t('about.cards.steamUpdatesBody')}</p>
          </div>

          <div className="p-5 rounded-xl bg-white/5 border border-white/10 flex flex-col gap-2.5 hover:border-white/20 transition-all">
            <div className="text-2xl">🎨</div>
            <h4 className="text-sm font-bold text-white">{t('about.cards.officialContentTitle')}</h4>
            <p className="text-xs text-slate-400 leading-relaxed">{t('about.cards.officialContentBody')}</p>
          </div>
        </div>

        {/* Disclaimer */}
        <div className="p-5 rounded-xl bg-amber-500/10 border border-amber-500/30 flex flex-col gap-2.5">
          <div className="flex items-center gap-2">
            <div className="text-xl">⚠️</div>
            <h4 className="text-sm font-bold text-amber-400">{t('about.disclaimer.title')}</h4>
          </div>
          <p className="text-xs text-amber-200/70 leading-relaxed">{t('about.disclaimer.body')}</p>
          <p className="text-[11px] text-amber-500/60 italic">{t('about.disclaimer.notAffiliated')}</p>
        </div>
      </div>
    </section>
  )
}

export default AboutView
