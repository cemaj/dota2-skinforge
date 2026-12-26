import { ArrowDownToLine, Check, RefreshCw } from 'lucide-react'
import { APP_CONFIG } from '../../../shared/constants/appConfig'
import Button from '../../components/ui/Button'
import { useT } from '../../i18n'
import { useAppStore } from '../../state/useAppStore'

const AboutView = () => {
  const t = useT()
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
                <span>
                  {appInfo?.displayVersion || APP_CONFIG.displayVersion} — {t('Local Cosmetic Suite')}
                </span>
                {updateStatus === 'up-to-date' && (
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 font-semibold flex items-center gap-1">
                    <Check className="size-2.5" /> {t('Latest')}
                  </span>
                )}
                {(updateStatus === 'available' || updateStatus === 'downloaded') && updateInfo?.displayVersion && (
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-purple-500/20 border border-purple-500/40 text-purple-300 font-semibold">
                    {updateStatus === 'downloaded'
                      ? t('Ready: {version}', { version: updateInfo.displayVersion })
                      : t('New: {version}', { version: updateInfo.displayVersion })}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:self-center">
            {updateStatus === 'available' || updateStatus === 'downloaded' ? (
              <Button id="btnAboutViewUpdate" variant="primary" size="sm" onClick={() => setUpdateModalOpen(true)}>
                <ArrowDownToLine className="size-3.5 mr-1.5" />
                {updateStatus === 'downloaded'
                  ? t('Install {version}', { version: updateInfo?.displayVersion ?? '' })
                  : t('Update to {version}', { version: updateInfo?.displayVersion ?? '' })}
              </Button>
            ) : (
              <Button
                id="btnAboutCheckUpdate"
                variant="secondary"
                size="sm"
                onClick={() => checkForUpdates(true)}
                disabled={updateStatus === 'checking' || updateStatus === 'downloading'}
              >
                <RefreshCw className={`size-3.5 mr-1.5 ${updateStatus === 'checking' ? 'animate-spin' : ''}`} />
                {updateStatus === 'checking' ? t('Checking...') : t('Check for Updates')}
              </Button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="p-5 rounded-xl bg-white/5 border border-white/10 flex flex-col gap-2.5 hover:border-white/20 transition-all">
            <div className="text-2xl">🔮</div>
            <h4 className="text-sm font-bold text-white">{t('How It Works')}</h4>
            <p className="text-xs text-slate-400 leading-relaxed">
              {t(
                'SkinForge injects a custom search path into {gameinfo} and packages a modified {itemsGame} into a VPK file. Source 2 loads our override before the base game files.',
                { gameinfo: 'gameinfo_branchspecific.gi', itemsGame: 'items_game.txt' }
              )}
            </p>
          </div>

          <div className="p-5 rounded-xl bg-white/5 border border-white/10 flex flex-col gap-2.5 hover:border-white/20 transition-all">
            <div className="text-2xl">🛡️</div>
            <h4 className="text-sm font-bold text-white">{t('No Code Injection')}</h4>
            <p className="text-xs text-slate-400 leading-relaxed">
              {t(
                "Unlike commercial tools, SkinForge does zero DLL or memory injection into {dota2}. Everything is done via Valve's native asset loader. No VAC-banned technique is used.",
                { dota2: 'dota2.exe' }
              )}
            </p>
          </div>

          <div className="p-5 rounded-xl bg-white/5 border border-white/10 flex flex-col gap-2.5 hover:border-white/20 transition-all">
            <div className="text-2xl">🔄</div>
            <h4 className="text-sm font-bold text-white">{t('Steam Updates')}</h4>
            <p className="text-xs text-slate-400 leading-relaxed">
              {t(
                'When Steam patches Dota 2, it resets {gameinfo}. SkinForge detects this and shows a banner — one click re-applies all your slots in seconds.',
                { gameinfo: 'gameinfo_branchspecific.gi' }
              )}
            </p>
          </div>

          <div className="p-5 rounded-xl bg-white/5 border border-white/10 flex flex-col gap-2.5 hover:border-white/20 transition-all">
            <div className="text-2xl">🎨</div>
            <h4 className="text-sm font-bold text-white">{t('Official Valve Content Only')}</h4>
            <p className="text-xs text-slate-400 leading-relaxed">
              {t(
                "Every cosmetic used is already on your disk inside Valve's official VPK archives. SkinForge just redirects which item ID loads into each slot — no third-party files needed."
              )}
            </p>
          </div>
        </div>

        {/* Disclaimer */}
        <div className="p-5 rounded-xl bg-amber-500/10 border border-amber-500/30 flex flex-col gap-2.5">
          <div className="flex items-center gap-2">
            <div className="text-xl">⚠️</div>
            <h4 className="text-sm font-bold text-amber-400">{t('Use at Your Own Risk')}</h4>
          </div>
          <p className="text-xs text-amber-200/70 leading-relaxed">
            {t(
              "SkinForge modifies local game files on your machine. While it uses only Valve's native asset loading pipeline and does {not} inject code or memory into {dota2}, the author makes no guarantees regarding Valve's Terms of Service, VAC status, or future game updates. Cosmetic changes are {clientSide} — other players cannot see them. Always use the {restore} function before verifying game files in Steam. The author is not responsible for any bans, game corruption, or data loss.",
              {
                not: t('not'),
                dota2: 'dota2.exe',
                clientSide: t('client-side only'),
                restore: t('Restore')
              }
            )}
          </p>
          <p className="text-[11px] text-amber-500/60 italic">{t('Not affiliated with or endorsed by Valve Corporation.')}</p>
        </div>
      </div>
    </section>
  )
}

export default AboutView
