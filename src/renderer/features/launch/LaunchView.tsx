import { Play } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { buildLaunchArgsString, DEFAULT_LAUNCH_OPTIONS, type LaunchOptionsSettings } from '../../../shared/settings/launchOptions'
import Button from '../../components/ui/Button'
import { useAppStore } from '../../state/useAppStore'

type BooleanLaunchOptionKey = 'novid' | 'map' | 'high' | 'console' | 'nojoy' | 'dx11'

const LAUNCH_FLAG_CARDS: ReadonlyArray<{ key: BooleanLaunchOptionKey; id: string; flag: string }> = [
  { key: 'novid', id: 'twNovid', flag: '-novid' },
  { key: 'map', id: 'twMap', flag: '-map dota' },
  { key: 'high', id: 'twHigh', flag: '-high' },
  { key: 'console', id: 'twConsole', flag: '-console' },
  { key: 'nojoy', id: 'twNojoy', flag: '-nojoy' },
  { key: 'dx11', id: 'twDx11', flag: '-dx11' }
]

const LaunchView = () => {
  const { t } = useTranslation()
  const settings = useAppStore((s) => s.settings)
  const updateSettings = useAppStore((s) => s.updateSettings)
  const launchDota = useAppStore((s) => s.launchDota)
  const [copied, setCopied] = useState(false)

  const launchOpts = { ...DEFAULT_LAUNCH_OPTIONS, ...(settings.launchOptions || {}) }

  const setOption = <K extends keyof LaunchOptionsSettings>(key: K, value: LaunchOptionsSettings[K], persist = true) => {
    updateSettings({ launchOptions: { ...launchOpts, [key]: value } }, { persist })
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
          {LAUNCH_FLAG_CARDS.map(({ key, id, flag }) => (
            <label
              key={key}
              className="p-4 rounded-xl bg-white/5 border border-white/10 flex items-center justify-between gap-4 cursor-pointer transition-all hover:bg-white/[0.07] hover:border-white/20 select-none"
            >
              <div className="flex flex-col gap-1 min-w-0">
                <span className="text-xs font-bold text-white flex items-center gap-2">
                  {t(`launch.options.${key}.title`)}{' '}
                  <code dir="ltr" className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-black/40 text-purple-300">
                    {flag}
                  </code>
                </span>
                <span className="text-[11px] text-slate-400">{t(`launch.options.${key}.desc`)}</span>
              </div>
              <input
                type="checkbox"
                id={id}
                className="w-4 h-4 accent-purple-500 rounded cursor-pointer"
                checked={launchOpts[key]}
                onChange={(e) => setOption(key, e.target.checked)}
              />
            </label>
          ))}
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
