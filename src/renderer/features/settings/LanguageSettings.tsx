import { Languages } from 'lucide-react'
import { useT } from '../../i18n'
import { useAppStore } from '../../state/useAppStore'

const LANGUAGES = [
  { value: 'en', label: 'English' },
  { value: 'ru', label: 'Русский' }
] as const

/** Separate settings item for app-interface language; applies and persists immediately. */
const LanguageSettings = () => {
  const t = useT()
  const language = useAppStore((s) => s.settings.language)
  const updateSettings = useAppStore((s) => s.updateSettings)

  return (
    <div className="p-5 rounded-xl bg-white/5 border border-white/10 flex flex-col gap-4">
      <div className="text-xs font-bold uppercase tracking-wider text-purple-400 flex items-center gap-2">
        <Languages aria-hidden="true" className="size-3.5" />
        {t('Language')}
      </div>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-1">
        <div>
          <div className="text-xs font-semibold text-white">{t('Interface Language')}</div>
          <span className="text-[11px] text-slate-400 block mt-0.5">
            {t('Choose the language for the app interface. Dota names stay in English.')}
          </span>
        </div>
        <div
          className="flex items-center gap-1 p-0.5 rounded-lg bg-black/30 border border-white/10 shrink-0"
          role="group"
          aria-label={t('Interface Language')}
        >
          {LANGUAGES.map(({ value, label }) => {
            const active = language === value
            return (
              <button
                key={value}
                type="button"
                aria-pressed={active}
                data-language={value}
                onClick={() => updateSettings({ language: value })}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-all cursor-pointer ${
                  active
                    ? 'bg-purple-500/25 text-white border border-purple-500/50 shadow-[0_0_8px_rgba(139,92,246,0.3)]'
                    : 'text-slate-400 border border-transparent hover:text-white hover:bg-white/5'
                }`}
              >
                {label}
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}

export default LanguageSettings
