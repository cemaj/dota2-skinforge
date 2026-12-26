import { cn } from 'cn'
import { Check, ChevronUp, Languages } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { LANGUAGE_META, SUPPORTED_LANGUAGES } from '../../../shared/settings/languages'
import { useAppStore } from '../../state/useAppStore'

function SidebarLanguageSwitcher() {
  const { t } = useTranslation()
  const language = useAppStore((s) => s.settings.language)
  const updateSettings = useAppStore((s) => s.updateSettings)
  const [open, setOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onPointerDown = (e: MouseEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  const currentLangMeta = LANGUAGE_META[language] ?? LANGUAGE_META.en

  return (
    <div ref={menuRef} className="relative px-3 pt-2.5 pb-2 border-t border-white/5 bg-black/15">
      <button
        id="btnQuickLanguage"
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        title={t('nav.language')}
        onClick={() => setOpen((prev) => !prev)}
        className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-white/5 border border-white/10 text-xs text-slate-200 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
      >
        <span className="flex items-center gap-2 min-w-0">
          <Languages className="size-3.5 text-purple-400 shrink-0" />
          <span dir={currentLangMeta.dir} className="truncate font-medium">
            {currentLangMeta.nativeName}
          </span>
        </span>
        <ChevronUp className={cn('size-3.5 text-slate-400 shrink-0 transition-transform', !open && 'rotate-180')} />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label={t('nav.language')}
          className="absolute bottom-full start-3 end-3 mb-1.5 rounded-xl border border-white/15 bg-[#0f1422] shadow-2xl py-1 z-30"
        >
          {SUPPORTED_LANGUAGES.map((code) => {
            const meta = LANGUAGE_META[code]
            const isActive = code === language
            return (
              <button
                key={code}
                type="button"
                role="option"
                aria-selected={isActive}
                onClick={() => {
                  updateSettings({ language: code })
                  setOpen(false)
                }}
                className={cn(
                  'w-full flex items-center justify-between gap-2 px-3 py-1.5 text-xs transition-colors cursor-pointer',
                  isActive ? 'bg-purple-500/20 text-white font-semibold' : 'text-slate-300 hover:bg-white/10 hover:text-white'
                )}
              >
                <span dir={meta.dir} className="truncate">
                  {meta.nativeName}
                </span>
                {isActive && <Check className="size-3.5 text-purple-300 shrink-0" />}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}

export default SidebarLanguageSwitcher
