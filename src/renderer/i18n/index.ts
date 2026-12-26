import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import { detectSystemLanguage, isRtlLanguage, type AppLanguage } from '../../shared/settings/languages'
import ar from './locales/ar.json'
import de from './locales/de.json'
import en from './locales/en.json'
import es from './locales/es.json'
import fa from './locales/fa.json'
import ru from './locales/ru.json'
import zhCN from './locales/zh-CN.json'

export const resources = {
  en: { translation: en },
  ru: { translation: ru },
  'zh-CN': { translation: zhCN },
  es: { translation: es },
  de: { translation: de },
  fa: { translation: fa },
  ar: { translation: ar }
} as const

function getInitialLanguage(): AppLanguage {
  if (typeof navigator === 'undefined') return 'en'
  const candidates = navigator.languages?.length ? navigator.languages : navigator.language ? [navigator.language] : []
  return detectSystemLanguage(candidates)
}

const initialLanguage = getInitialLanguage()

void i18n.use(initReactI18next).init({
  resources,
  lng: initialLanguage,
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
  returnNull: false
})

/** Synchronizes `i18next` and the HTML root `lang`/`dir` attributes with the active app language. */
export function syncDocumentLanguage(lang: AppLanguage): void {
  if (i18n.language !== lang) {
    void i18n.changeLanguage(lang)
  }
  if (typeof document !== 'undefined' && document.documentElement) {
    document.documentElement.lang = lang
    document.documentElement.dir = isRtlLanguage(lang) ? 'rtl' : 'ltr'
  }
}

syncDocumentLanguage(initialLanguage)

export default i18n
