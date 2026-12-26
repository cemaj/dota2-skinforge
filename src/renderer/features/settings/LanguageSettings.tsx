import { cn } from 'cn'
import { Check, Languages } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { LANGUAGE_META, SUPPORTED_LANGUAGES } from '../../../shared/settings/languages'
import { useAppStore } from '../../state/useAppStore'

function LanguageSettings() {
  const { t } = useTranslation()
  const language = useAppStore((s) => s.settings.language)
  const updateSettings = useAppStore((s) => s.updateSettings)

  return (
    <div className="p-5 rounded-xl bg-white/5 border border-white/10 flex flex-col gap-4">
      <div className="text-xs font-bold uppercase tracking-wider text-purple-400 flex items-center gap-1.5">
        <Languages className="size-3.5" />
        <span>{t('settings.language.section')}</span>
      </div>
      <div className="flex flex-col gap-3">
        <div>
          <div className="text-xs font-semibold text-white">{t('settings.language.label')}</div>
          <span className="text-[11px] text-slate-400 block mt-0.5">{t('settings.language.description')}</span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2" role="radiogroup" aria-label={t('settings.language.label')}>
          {SUPPORTED_LANGUAGES.map((code) => {
            const meta = LANGUAGE_META[code]
            const active = language === code
            return (
              <button
                key={code}
                type="button"
                role="radio"
                aria-checked={active}
                data-lang={code}
                onClick={() => updateSettings({ language: code })}
                className={cn(
                  'flex items-center justify-between gap-2 px-3 py-2 rounded-lg border text-xs font-semibold transition-all cursor-pointer',
                  active
                    ? 'bg-purple-500/20 border-purple-500/50 text-white shadow-[0_0_10px_rgba(139,92,246,0.2)]'
                    : 'bg-black/25 border-white/10 text-slate-300 hover:bg-white/10 hover:text-white'
                )}
              >
                <span dir={meta.dir} className="truncate">
                  {meta.nativeName}
                </span>
                {active && <Check className="size-3.5 text-purple-300 shrink-0" />}
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}

export default LanguageSettings
