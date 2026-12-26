import { Play } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import Button from '../../components/ui/Button'
import { buildLaunchArgsString, DEFAULT_LAUNCH_OPTIONS, type LaunchOptionsSettings } from '../../../shared/settings/launchOptions'
import { useAppStore } from '../../state/useAppStore'

const LaunchView = () => {
  const { t } = useTranslation()
  const settings = useAppStore((s) => s.settings)
  const updateSettings = useAppStore((s) => s.updateSettings)
  const launchDota = useAppStore((s) => s.launchDota)

  const [copied, setCopied] = useState(false)

  const launchOpts = {
    ...DEFAULT_LAUNCH_OPTIONS,
    ...(settings.launchOptions || {})
  }

  const setOption = <K extends keyof LaunchOptionsSettings>(key: K, value: LaunchOptionsSettings[K], persist = true) => {
    updateSettings(
      {
        launchOptions: {
          ...launchOpts,
          [key]: value
        }
      },
      { persist }
    )
  }

  const launchString = buildLaunchArgsString(launchOpts)

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(launchString)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // Clipboard API may be unavailable in restricted contexts.
    }
  }

  return (
    <section id="tabLaunch" className="flex-1 h-full overflow-y-auto p-8">
      <div className="max-w-4xl mx-auto flex flex-col gap-6">
        <div>
          <h3 className="text-xl font-extrabold text-white">{t('launch.title')}</h3>
          <p className="text-xs text-slate-400 mt-1">{t('launch.subtitle')}</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          <label className="p-4 rounded-xl bg-white/5 border border-white/10 flex items-center justify-between gap-4 cursor-pointer transition-all hover:bg-white/[0.07] hover:border-white/20 select-none">
            <div className="flex flex-col gap-1 min-w-0">
              <span className="text-xs font-bold text-white flex items-center gap-2">
                {t('launch.options.novid.title')}{' '}
                <code dir="ltr" className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-black/40 text-purple-300">
                  -novid
                </code>
              </span>
              <span className="text-[11px] text-slate-400">{t('launch.options.novid.desc')}</span>
            </div>
            <input
              type="checkbox"
              id="twNovid"
              className="w-4 h-4 accent-purple-500 rounded cursor-pointer"
              checked={launchOpts.novid}
              onChange={(e) => setOption('novid', e.target.checked)}
            />
          </label>

          <label className="p-4 rounded-xl bg-white/5 border border-white/10 flex items-center justify-between gap-4 cursor-pointer transition-all hover:bg-white/[0.07] hover:border-white/20 select-none">
            <div className="flex flex-col gap-1 min-w-0">
              <span className="text-xs font-bold text-white flex items-center gap-2">
                {t('launch.options.map.title')}{' '}
                <code dir="ltr" className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-black/40 text-purple-300">
                  -map dota
                </code>
              </span>
              <span className="text-[11px] text-slate-400">{t('launch.options.map.desc')}</span>
            </div>
            <input
              type="checkbox"
              id="twMap"
              className="w-4 h-4 accent-purple-500 rounded cursor-pointer"
              checked={launchOpts.map}
              onChange={(e) => setOption('map', e.target.checked)}
            />
          </label>

          <label className="p-4 rounded-xl bg-white/5 border border-white/10 flex items-center justify-between gap-4 cursor-pointer transition-all hover:bg-white/[0.07] hover:border-white/20 select-none">
            <div className="flex flex-col gap-1 min-w-0">
              <span className="text-xs font-bold text-white flex items-center gap-2">
                {t('launch.options.high.title')}{' '}
                <code dir="ltr" className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-black/40 text-purple-300">
                  -high
                </code>
              </span>
              <span className="text-[11px] text-slate-400">{t('launch.options.high.desc')}</span>
            </div>
            <input
              type="checkbox"
              id="twHigh"
              className="w-4 h-4 accent-purple-500 rounded cursor-pointer"
              checked={launchOpts.high}
              onChange={(e) => setOption('high', e.target.checked)}
            />
          </label>

          <label className="p-4 rounded-xl bg-white/5 border border-white/10 flex items-center justify-between gap-4 cursor-pointer transition-all hover:bg-white/[0.07] hover:border-white/20 select-none">
            <div className="flex flex-col gap-1 min-w-0">
              <span className="text-xs font-bold text-white flex items-center gap-2">
                {t('launch.options.console.title')}{' '}
                <code dir="ltr" className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-black/40 text-purple-300">
                  -console
                </code>
              </span>
              <span className="text-[11px] text-slate-400">{t('launch.options.console.desc')}</span>
            </div>
            <input
              type="checkbox"
              id="twConsole"
              className="w-4 h-4 accent-purple-500 rounded cursor-pointer"
              checked={launchOpts.console}
              onChange={(e) => setOption('console', e.target.checked)}
            />
          </label>

          <label className="p-4 rounded-xl bg-white/5 border border-white/10 flex items-center justify-between gap-4 cursor-pointer transition-all hover:bg-white/[0.07] hover:border-white/20 select-none">
            <div className="flex flex-col gap-1 min-w-0">
              <span className="text-xs font-bold text-white flex items-center gap-2">
                {t('launch.options.nojoy.title')}{' '}
                <code dir="ltr" className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-black/40 text-purple-300">
                  -nojoy
                </code>
              </span>
              <span className="text-[11px] text-slate-400">{t('launch.options.nojoy.desc')}</span>
            </div>
            <input
              type="checkbox"
              id="twNojoy"
              className="w-4 h-4 accent-purple-500 rounded cursor-pointer"
              checked={launchOpts.nojoy}
              onChange={(e) => setOption('nojoy', e.target.checked)}
            />
          </label>

          <label className="p-4 rounded-xl bg-white/5 border border-white/10 flex items-center justify-between gap-4 cursor-pointer transition-all hover:bg-white/[0.07] hover:border-white/20 select-none">
            <div className="flex flex-col gap-1 min-w-0">
              <span className="text-xs font-bold text-white flex items-center gap-2">
                {t('launch.options.dx11.title')}{' '}
                <code dir="ltr" className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-black/40 text-purple-300">
                  -dx11
                </code>
              </span>
              <span className="text-[11px] text-slate-400">{t('launch.options.dx11.desc')}</span>
            </div>
            <input
              type="checkbox"
              id="twDx11"
              className="w-4 h-4 accent-purple-500 rounded cursor-pointer"
              checked={launchOpts.dx11}
              onChange={(e) => setOption('dx11', e.target.checked)}
            />
          </label>
        </div>

        <div className="p-4 rounded-xl bg-white/5 border border-white/10 flex flex-col gap-2">
          <label htmlFor="customArgsInput" className="text-xs font-bold text-white flex items-center gap-2">
            {t('launch.customArgs.label')}
          </label>
          <input
            id="customArgsInput"
            type="text"
            dir="ltr"
            className="w-full px-3 py-2 text-xs rounded-lg bg-black/40 border border-white/10 text-white placeholder-slate-500 focus:outline-none focus:border-purple-500/50"
            placeholder={t('launch.customArgs.placeholder')}
            value={launchOpts.customArgs || ''}
            onChange={(e) => setOption('customArgs', e.target.value, false)}
            onBlur={() => setOption('customArgs', launchOpts.customArgs, true)}
          />
          <span className="text-[11px] text-slate-400">{t('launch.customArgs.hint')}</span>
        </div>

        <div className="p-5 rounded-xl bg-black/40 border border-white/10 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-300">{t('launch.generated.label')}</span>
            <div className="flex gap-2">
              <Button id="btnCopyLaunch" variant="ghost" size="sm" onClick={handleCopy}>
                {copied ? `✅ ${t('common.copied')}` : `📋 ${t('common.copy')}`}
              </Button>
              <Button id="btnLaunchFromTweaks" variant="play" size="sm" title={t('launch.generated.playTitle')} onClick={launchDota}>
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>{t('launch.generated.playButton')}</span>
              </Button>
            </div>
          </div>
          <code
            id="launchOutput"
            dir="ltr"
            className="p-3 rounded-lg bg-black/60 border border-white/5 font-mono text-xs text-purple-300 select-all block"
          >
            {launchString || t('launch.generated.noParameters')}
          </code>
          <div className="text-xs text-slate-400 flex flex-col gap-1.5 bg-purple-500/10 border border-purple-500/20 p-3 rounded-lg">
            <div className="text-purple-300 font-semibold flex items-center gap-1.5">
              <span>💡</span> {t('launch.generated.autoAppliedTitle')}
            </div>
            <div>{t('launch.generated.autoAppliedBody')}</div>
            <div className="text-[11px] text-slate-400">{t('launch.generated.steamHint')}</div>
          </div>
        </div>
      </div>
    </section>
  )
}

export default LaunchView
