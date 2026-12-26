/**
 * Supported UI languages, RTL metadata, and pure BCP-47 OS locale detection.
 * Kept pure (no Electron/Node/DOM imports) so shared, main, and renderer can all import it.
 */

export const SUPPORTED_LANGUAGES = ['en', 'ru', 'zh-CN', 'es', 'de', 'fa', 'ar'] as const

export type AppLanguage = (typeof SUPPORTED_LANGUAGES)[number]

export interface LanguageMeta {
  code: AppLanguage
  nativeName: string
  dir: 'ltr' | 'rtl'
}

export const LANGUAGE_META: Record<AppLanguage, LanguageMeta> = {
  en: { code: 'en', nativeName: 'English', dir: 'ltr' },
  ru: { code: 'ru', nativeName: 'Русский', dir: 'ltr' },
  'zh-CN': { code: 'zh-CN', nativeName: '简体中文', dir: 'ltr' },
  es: { code: 'es', nativeName: 'Español', dir: 'ltr' },
  de: { code: 'de', nativeName: 'Deutsch', dir: 'ltr' },
  fa: { code: 'fa', nativeName: 'فارسی', dir: 'rtl' },
  ar: { code: 'ar', nativeName: 'العربية', dir: 'rtl' }
}

const SUPPORTED_SET = new Set<string>(SUPPORTED_LANGUAGES)

export function isSupportedLanguage(value: unknown): value is AppLanguage {
  return typeof value === 'string' && SUPPORTED_SET.has(value)
}

export function isRtlLanguage(lang: AppLanguage): boolean {
  return LANGUAGE_META[lang].dir === 'rtl'
}

function matchLocaleTag(tag: string): AppLanguage | null {
  const normalized = tag.trim().toLowerCase().replace(/_/g, '-')
  if (!normalized) return null
  if (normalized === 'zh-cn' || normalized === 'zh' || normalized.startsWith('zh-hans') || normalized.startsWith('zh-sg')) {
    return 'zh-CN'
  }
  const primary = normalized.split('-')[0]
  if (primary === 'en' || primary === 'ru' || primary === 'es' || primary === 'de' || primary === 'fa' || primary === 'ar') {
    return primary
  }
  return null
}

/** Detects the best matching supported app language from OS/browser BCP-47 locale tags. */
export function detectSystemLanguage(locales?: readonly string[]): AppLanguage {
  if (!locales || locales.length === 0) return 'en'
  for (const tag of locales) {
    if (typeof tag !== 'string') continue
    const match = matchLocaleTag(tag)
    if (match) return match
  }
  return 'en'
}
