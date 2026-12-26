/**
 * Lightweight renderer localization: keys are the English UI strings, and `ru` maps them
 * to Russian. Dota content names (heroes, abilities, items, rarities, sets) are never
 * passed through here — only app chrome and messages.
 *
 * Kept free of React/store imports so slices and tests can translate too.
 */

import type { AppLanguage } from '../../shared/settings/appSettings'

export type TranslateParams = Record<string, string | number>

let activeLanguage: AppLanguage = 'en'

export function setActiveLanguage(language: AppLanguage): void {
  activeLanguage = language === 'ru' ? 'ru' : 'en'
}

export function getActiveLanguage(): AppLanguage {
  return activeLanguage
}

export function translate(language: AppLanguage, text: string, params?: TranslateParams): string {
  const template = language === 'ru' ? (RU_DICTIONARY[text] ?? text) : text
  if (!params) return template
  return template.replace(/\{(\w+)\}/g, (match, key: string) => (key in params ? String(params[key]) : match))
}

/** True when the given English key has an entry in the Russian dictionary. */
export function hasRussianTranslation(text: string): boolean {
  return Object.prototype.hasOwnProperty.call(RU_DICTIONARY, text)
}

/** Translate using the currently active app language (synced from settings). */
export function t(text: string, params?: TranslateParams): string {
  return translate(activeLanguage, text, params)
}

const MAIN_MESSAGE_PATTERNS: Array<{ pattern: RegExp; template: string; groups: string[] }> = [
  {
    pattern: /^Downloading (.+) assets\.\.\.$/,
    template: 'Загрузка ассетов: {group}...',
    groups: ['group']
  },
  {
    pattern: /^Downloading (.+) assets \((\d+)%\)\.\.\.$/,
    template: 'Загрузка ассетов: {group} ({percent}%)...',
    groups: ['group', 'percent']
  },
  { pattern: /^Extracting (.+) assets\.\.\.$/, template: 'Распаковка ассетов: {group}...', groups: ['group'] },
  {
    pattern: /^Retrying (.+) download \((\d+)\/(\d+)\)\.\.\.$/,
    template: 'Повтор загрузки: {group} ({attempt}/{total})...',
    groups: ['group', 'attempt', 'total']
  },
  {
    pattern: /^(.+): ability effects could not be applied because this hero's ability list is unavailable\.$/,
    template: '{hero}: не удалось применить эффекты способностей — список способностей героя недоступен.',
    groups: ['hero']
  },
  {
    pattern: /^(.+?)\/(.+?): ability effect is not a known ability for this hero\.$/,
    template: '{hero}/{ability}: эффект способности не относится к известным способностям этого героя.',
    groups: ['hero', 'ability']
  },
  {
    pattern: /^(.+?)\/(.+?): invalid ability effect selection\.$/,
    template: '{hero}/{ability}: недопустимый выбор эффекта способности.',
    groups: ['hero', 'ability']
  },
  {
    pattern: /^(.+?)\/(.+?): the selected ability effect source "(.+?)" is unavailable in this Dota 2 installation\.$/,
    template: '{hero}/{ability}: выбранный источник эффекта способности «{item}» недоступен в этой установке Dota 2.',
    groups: ['hero', 'ability', 'item']
  },
  {
    pattern: /^(.+?)\/(.+?): the selected ability effect source "(.+?)" has no readable visuals\.$/,
    template: '{hero}/{ability}: у выбранного источника эффекта способности «{item}» нет читаемых визуальных данных.',
    groups: ['hero', 'ability', 'item']
  },
  {
    pattern: /^(.+?)\/(.+?): "(.+?)" has no particle effect for this ability\.$/,
    template: '{hero}/{ability}: у «{item}» нет эффекта частиц для этой способности.',
    groups: ['hero', 'ability', 'item']
  },
  {
    pattern: /^(.+?)\/(.+?): conflicting ability effect selections for (.+?); keeping the first one\.$/,
    template: '{hero}/{ability}: противоречивые эффекты способностей для {asset}; используется первый.',
    groups: ['hero', 'ability', 'asset']
  },
  {
    pattern: /^(.+?): skipped ability effect for (.+?) because the stock particle is missing from this Dota 2 installation\.$/,
    template: '{hero}: эффект способности для {asset} пропущен — стандартная частица отсутствует в этой установке Dota 2.',
    groups: ['hero', 'asset']
  },
  {
    pattern: /^(.+?): missing particle (.+?) for (.+?)\.$/,
    template: '{hero}: отсутствует частица {donor} для {asset}.',
    groups: ['hero', 'donor', 'asset']
  },
  {
    pattern: /^(.+?): skipped ability effect (.+?) for (.+?) because it references the stock particle it replaces\.$/,
    template: '{hero}: эффект способности {donor} для {asset} пропущен — он ссылается на заменяемую стандартную частицу.',
    groups: ['hero', 'donor', 'asset']
  },
  {
    pattern: /^(.+?)\/(.+?): the selected ability icon is unavailable in this Dota 2 installation\.$/,
    template: '{hero}/{ability}: выбранная иконка способности недоступна в этой установке Dota 2.',
    groups: ['hero', 'ability']
  },
  {
    pattern: /^Selected cosmetics disagree on the particle replacement for (.+)\.$/,
    template: 'Выбранная косметика по-разному заменяет частицы для {asset}.',
    groups: ['asset']
  },
  {
    pattern: /^Missing particle (.+?) for (.+?)\.$/,
    template: 'Отсутствует частица {donor} для {asset}.',
    groups: ['donor', 'asset']
  },
  {
    pattern: /^(.+?)\/(.+?): "(.+?)" model is not in Valve's VPK \((.+?)\)$/,
    template: '{hero}/{slot}: модели «{item}» нет в VPK Valve ({source})',
    groups: ['hero', 'slot', 'item', 'source']
  },
  {
    pattern: /^(.+?)\/(.+?): "(.+?)" could not be merged into (.+?) for reconnect \((.+?)\)\. It may disappear on reconnect\.$/,
    template:
      '{hero}/{slot}: «{item}» не удалось объединить с {host} для переподключения ({reason}). Он может исчезнуть при переподключении.',
    groups: ['hero', 'slot', 'item', 'host', 'reason']
  },
  {
    pattern: /^Terrorblade Prismatic recolor failed \((.+?)\); using base overlay color\.$/,
    template: 'Не удалось перекрасить Prismatic-цвет Terrorblade ({msg}); используется базовый цвет оверлея.',
    groups: ['msg']
  },
  {
    pattern: /^Valve schema not found at (.+)$/,
    template: 'Схема Valve не найдена: {path}',
    groups: ['path']
  }
]

/**
 * Translate static and pattern-based messages emitted by the main process (progress, warnings,
 * errors shown in the activity log and topbar). Unknown text passes through unchanged.
 */
export function translateMainMessage(text: string): string {
  if (!text || activeLanguage !== 'ru') return text
  const exact = RU_DICTIONARY[text]
  if (exact) return exact
  for (const rule of MAIN_MESSAGE_PATTERNS) {
    const match = rule.pattern.exec(text)
    if (!match) continue
    const params: TranslateParams = {}
    rule.groups.forEach((name, index) => {
      params[name] = match[index + 1]
    })
    return translate('ru', rule.template, params)
  }
  return text
}

export const RU_DICTIONARY: Record<string, string> = {
  // ---------------------------------------------------------------------------
  // Generic actions / labels
  // ---------------------------------------------------------------------------
  Cancel: 'Отмена',
  Close: 'Закрыть',
  Confirm: 'Подтвердить',
  OK: 'ОК',
  Delete: 'Удалить',
  Reset: 'Сбросить',
  Later: 'Позже',
  Active: 'Активно',
  Default: 'По умолчанию',
  'Not detected': 'Не обнаружено',
  'Browse...': 'Обзор...',
  Loading: 'Загрузка',
  'Show more': 'Показать ещё',

  // ---------------------------------------------------------------------------
  // Navigation / layout
  // ---------------------------------------------------------------------------
  Cosmetics: 'Косметика',
  Heroes: 'Герои',
  World: 'Мир',
  Interface: 'Интерфейс',
  'Library & Tools': 'Библиотека и инструменты',
  Presets: 'Пресеты',
  Launch: 'Запуск',
  Settings: 'Настройки',
  About: 'О программе',
  'Report a Bug': 'Сообщить об ошибке',
  'Checking...': 'Проверка...',
  'Mods Active (vpk ready)': 'Моды активны (VPK готов)',
  'Mods Active': 'Моды активны',
  'Vanilla (No Mods)': 'Ванильная игра (без модов)',
  'Dota Not Found': 'Dota 2 не найдена',
  Running: 'Запущена',
  Play: 'Играть',
  'Apply Mods': 'Применить моды',
  'Clear All': 'Очистить всё',
  Restore: 'Восстановить',
  'Refresh Status': 'Обновить статус',
  'Quick search heroes, sets, and cosmetics (Ctrl+K)': 'Быстрый поиск героев, сетов и косметики (Ctrl+K)',
  'Launch Dota 2 via Steam': 'Запустить Dota 2 через Steam',
  'You have unapplied cosmetic changes': 'Есть неприменённые изменения косметики',
  'Build and apply selected cosmetics': 'Собрать и применить выбранную косметику',
  'Unapplied changes': 'Неприменённые изменения',
  'Clear equipped cosmetics, ability icon overrides, and ability effects':
    'Очистить экипированную косметику, замены иконок способностей и эффекты способностей',
  'No cosmetics, ability icon overrides, or ability effects selected':
    'Косметика, замены иконок способностей и эффекты способностей не выбраны',
  'Restore clean original Dota 2 game files (uninstalls mods from Dota 2)':
    'Восстановить чистые оригинальные файлы Dota 2 (удаляет моды из Dota 2)',
  'Heroes & Cosmetics': 'Герои и косметика',
  'Select a hero or category to configure per-slot cosmetics': 'Выберите героя или категорию, чтобы настроить косметику по слотам',
  'Cosmetic Presets': 'Пресеты косметики',
  'Manage and quickly apply full loadout presets': 'Управляйте полными пресетами экипировки и быстро применяйте их',
  'Steam Launch Options': 'Параметры запуска Steam',
  'Tweak launch flags for optimal FPS and engine startup': 'Настройте флаги запуска для оптимального FPS и старта движка',
  'Preferences & Storage': 'Настройки и хранилище',
  'Configure game directories and automation rules': 'Настройте каталоги игры и правила автоматизации',
  'About {name}': 'О программе {name}',
  'Architecture and safety guarantees': 'Архитектура и гарантии безопасности',
  'Select a hero to configure per-slot equipment & Arcanas': 'Выберите героя, чтобы настроить экипировку по слотам и Arcana',
  'World & Environment': 'Мир и окружение',
  'Couriers, Wards, Terrain, Creeps, Towers, Ancients, Roshan, Tormentor, Map & Weather Effects':
    'Курьеры, варды, ландшафт, крипы, башни, Ancient, Roshan, Tormentor, карта и погодные эффекты',
  'Interface & Audio': 'Интерфейс и звук',
  'Music Packs, Announcers, Versus Screens, HUD Skins, Killstreak Effects, and Cursors':
    'Музыкальные паки, комментаторы, экраны Versus, скины HUD, эффекты серий убийств и курсоры',

  // Topbar banners / progress
  'Steam updated Dota 2 — your mods were reset.': 'Steam обновил Dota 2 — ваши моды были сброшены.',
  'Re-apply now?': 'Применить снова?',
  'Quick Re-apply': 'Быстро применить',
  'Working...': 'Выполняется...',
  'ACTIVITY LOG': 'ЖУРНАЛ АКТИВНОСТИ',
  Ready: 'Готово',
  'Copy activity logs': 'Скопировать журнал активности',
  'Clear activity logs': 'Очистить журнал активности',
  'Dota 2 SkinForge initialized.': 'Dota 2 SkinForge инициализирован.',
  'Dota 2 closed — ready to apply or restore mods.': 'Dota 2 закрыта — можно применить или восстановить моды.',
  'Loaded {count} heroes from local database.': 'Загружено героев из локальной базы: {count}.',
  'Dota 2 installation identified: {path}': 'Найдена установка Dota 2: {path}',
  'Dota 2 directory not automatically found. Please set it in Settings.':
    'Каталог Dota 2 не найден автоматически. Укажите его в Настройках.',
  'Initialization error: {msg}': 'Ошибка инициализации: {msg}',
  'IPC bridge window.skinforge is not available.': 'IPC-мост window.skinforge недоступен.',

  // App error boundary
  'Something went wrong': 'Что-то пошло не так',
  'SkinForge encountered an unexpected UI error. Reloading usually recovers cleanly.':
    'В SkinForge произошла непредвиденная ошибка интерфейса. Обычно перезагрузка решает проблему.',
  'Reload App': 'Перезагрузить приложение',

  // ---------------------------------------------------------------------------
  // Settings
  // ---------------------------------------------------------------------------
  'Configure {name} preferences and Dota 2 path': 'Настройки {name} и путь к Dota 2',
  'Configure Dota 2 SkinForge preferences and Dota 2 path': 'Настройки Dota 2 SkinForge и путь к Dota 2',
  'Interface Language': 'Язык интерфейса',
  Language: 'Язык',
  'Choose the language for the app interface. Dota names stay in English.':
    'Выберите язык интерфейса приложения. Названия из Dota остаются на английском.',
  'Interface language applies immediately and is saved in your settings.': 'Язык интерфейса применяется сразу и сохраняется в настройках.',

  'Dota 2 Installation': 'Установка Dota 2',
  'Game Directory': 'Каталог игры',
  'Mod Folder Name': 'Имя папки модов',
  'Use 1–64 letters, numbers, hyphens, or underscores (not a core Dota folder). Invalid names fall back to skinforge.':
    'Используйте 1–64 буквы, цифры, дефисы или подчёркивания (не системная папка Dota). Некорректное имя заменяется на skinforge.',
  'Folder created inside the game directory. Letters, numbers, hyphens, and underscores only.':
    'Папка создаётся внутри каталога игры. Только буквы, цифры, дефисы и подчёркивания.',
  Behavior: 'Поведение',
  'Auto-detect game updates': 'Автоопределение обновлений игры',
  'Show banner when Steam resets your mod files': 'Показывать баннер, когда Steam сбрасывает файлы модов',
  'Launch Dota 2 after applying': 'Запускать Dota 2 после применения',
  'Automatically launch Dota 2 once mods are applied': 'Автоматически запускать Dota 2 после применения модов',
  'Confirm before restore': 'Подтверждать перед восстановлением',
  'Ask for confirmation before removing mods': 'Запрашивать подтверждение перед удалением модов',
  'Auto-check for app updates': 'Автопроверка обновлений приложения',
  'Check for new releases of SkinForge at launch': 'Проверять новые версии SkinForge при запуске',
  Network: 'Сеть',
  'Proxy URL': 'URL прокси',
  'Enter a valid proxy URL (http, https, socks4, or socks5, e.g. socks5://127.0.0.1:1080). Leave blank to use your system proxy or VPN.':
    'Введите корректный URL прокси (http, https, socks4 или socks5, например socks5://127.0.0.1:1080). Оставьте пустым для системного прокси или VPN.',
  'Optional. Leave blank to use your Windows system proxy or VPN. Useful if your ISP blocks or resets asset downloads.':
    'Необязательно. Оставьте пустым, чтобы использовать системный прокси Windows или VPN. Полезно, если провайдер блокирует загрузки.',

  'Config Backup & Transfer': 'Резервная копия настроек и перенос',
  'Export or Import Configuration': 'Экспорт или импорт конфигурации',
  'Save or transfer your equipped loadouts, presets, styles, ability icons, ability effects, favorites, and settings as a JSON file.':
    'Сохраните или перенесите экипировку, пресеты, стили, иконки и эффекты способностей, избранное и настройки в JSON-файл.',
  'Export Config': 'Экспорт конфигурации',
  'Import Config': 'Импорт конфигурации',
  'Configuration exported!': 'Конфигурация экспортирована!',
  'Exported configuration backup (skinforge-config-{date}.json).':
    'Экспортирована резервная копия конфигурации (skinforge-config-{date}.json).',
  'Config import failed: {error}': 'Ошибка импорта конфигурации: {error}',
  'Import Configuration Backup': 'Импорт резервной копии конфигурации',
  'Restore {parts}? Your current loadouts and presets will be replaced.':
    'Восстановить {parts}? Текущая экипировка и пресеты будут заменены.',
  'Import & Reload': 'Импортировать и перезагрузить',
  'Imported configuration backup. Reloading app...': 'Резервная копия импортирована. Перезагрузка приложения...',
  '{count} equipped hero(es)': 'экипированных героев: {count}',
  '{count} full preset(s)': 'полных пресетов: {count}',
  '{count} hero preset(s)': 'пресетов героев: {count}',
  '{count} favorite(s)': 'избранных: {count}',
  'app settings': 'настройки приложения',

  'Assets & Icon Cache': 'Ресурсы и кэш иконок',
  'Local Icon Cache': 'Локальный кэш иконок',
  '{count} items cached ({size})': 'Кэшировано элементов: {count} ({size})',
  'Clear Cache': 'Очистить кэш',
  'Downloaded Cosmetic Assets': 'Загруженные ресурсы косметики',
  '{count} package cached ({size})': 'Кэшировано пакетов: {count} ({size})',
  '{count} packages cached ({size})': 'Кэшировано пакетов: {count} ({size})',
  'Clear Assets': 'Очистить ресурсы',
  'Application Updates': 'Обновления приложения',
  'SkinForge Version': 'Версия SkinForge',
  'Up to date': 'Актуальная версия',
  'Ready: {version}': 'Готово: {version}',
  'New: {version}': 'Новое: {version}',
  'Checking GitHub for new releases...': 'Проверка новых выпусков на GitHub...',
  'Downloading update...': 'Загрузка обновления...',
  'Update {version} is downloaded and ready to install.': 'Обновление {version} загружено и готово к установке.',
  'A newer version ({version}) is ready to download.': 'Доступна новая версия ({version}) для загрузки.',
  'Could not connect to GitHub releases.': 'Не удалось подключиться к релизам GitHub.',
  'Checks the official GitHub repository for new releases.': 'Проверяет официальный репозиторий GitHub на новые выпуски.',
  'Install Update': 'Установить обновление',
  'View Update': 'Посмотреть обновление',
  'Check for Updates': 'Проверить обновления',

  'Danger Zone': 'Опасная зона',
  'Clear all saved presets': 'Удалить все сохранённые пресеты',
  'Clear Presets': 'Удалить пресеты',
  'Reset all settings to default': 'Сбросить все настройки по умолчанию',
  'Reset Settings': 'Сбросить настройки',
  'Save Settings': 'Сохранить настройки',
  '✅ Saved!': '✅ Сохранено!',
  'Clear Saved Presets': 'Удалить сохранённые пресеты',
  'Clear all saved presets? This cannot be undone.': 'Удалить все сохранённые пресеты? Действие необратимо.',
  'Reset all settings to default values?': 'Сбросить все настройки к значениям по умолчанию?',
  'Clear Icon Cache': 'Очистить кэш иконок',
  'Clear the extracted icon cache? Skinforge can restore it from the bundled icon pack.':
    'Очистить извлечённый кэш иконок? SkinForge восстановит его из встроенного пака иконок.',
  'Clear Cosmetic Asset Cache': 'Очистить кэш ресурсов косметики',
  'Remove downloaded Arcana, Persona, and terrain packages? They will be re-downloaded automatically when needed.':
    'Удалить загруженные пакеты Arcana, Persona и ландшафта? Они будут загружены заново при необходимости.',

  'Settings saved successfully.': 'Настройки успешно сохранены.',
  'Failed to save settings: {error}': 'Не удалось сохранить настройки: {error}',
  'Settings reset to defaults.': 'Настройки сброшены по умолчанию.',
  'Game directory updated: {path}': 'Каталог игры обновлён: {path}',
  'Directory selection failed: {error}': 'Ошибка выбора каталога: {error}',
  'Local icon cache cleared successfully.': 'Локальный кэш иконок очищен.',
  'Failed to clear icon cache: {error}': 'Не удалось очистить кэш иконок: {error}',
  'Downloaded cosmetic asset cache cleared successfully.': 'Кэш загруженных ресурсов косметики очищен.',
  'Failed to clear cosmetic asset cache: {error}': 'Не удалось очистить кэш ресурсов косметики: {error}',

  // ---------------------------------------------------------------------------
  // Launch view
  // ---------------------------------------------------------------------------
  'Optimize Dota 2 startup performance and behavior. Options configured here are automatically applied whenever you click Play.':
    'Оптимизируйте запуск и поведение Dota 2. Настроенные здесь параметры автоматически применяются при нажатии «Играть».',
  'Skip Intro Videos': 'Пропускать вступительные видео',
  'Skip the Valve intro video on startup.': 'Пропускать вступительное видео Valve при запуске.',
  'Preload Map': 'Предзагрузка карты',
  'Load the Dota map into RAM at launch — eliminates first-match freeze.':
    'Загружать карту Dota в память при запуске — устраняет зависание в первом матче.',
  'High CPU Priority': 'Высокий приоритет ЦП',
  'Boost process priority for smoother framerates in teamfights.': 'Повышенный приоритет процесса для более плавного FPS в командных боях.',
  'Developer Console': 'Консоль разработчика',
  'Enable the in-game developer console via ~ key.': 'Включает внутриигровую консоль разработчика по клавише ~.',
  'Disable Gamepad Polling': 'Отключить опрос геймпада',
  'Stop background controller polling to free CPU cycles.': 'Остановить фоновый опрос контроллеров, освобождая ЦП.',
  'Force DirectX 11': 'Принудительно DirectX 11',
  'Force DX11 for compatibility or stability on older GPUs.': 'Принудительно DX11 для совместимости или стабильности на старых GPU.',
  'Additional Launch Arguments': 'Дополнительные параметры запуска',
  'e.g. -fullscreen -refresh 144 +exec autoexec.cfg': 'например, -fullscreen -refresh 144 +exec autoexec.cfg',
  'Optional extra command-line flags to pass to Dota 2 upon launch.':
    'Необязательные дополнительные флаги командной строки для Dota 2 при запуске.',
  'Generated Steam Launch String:': 'Сгенерированная строка запуска Steam:',
  '✅ Copied!': '✅ Скопировано!',
  '📋 Copy': '📋 Копировать',
  'Launch Dota 2 with these parameters': 'Запустить Dota 2 с этими параметрами',
  'Play Dota 2': 'Играть в Dota 2',
  '(no parameters)': '(нет параметров)',
  'Auto-applied by SkinForge': 'Применяется автоматически в SkinForge',
  'When you click {play} (here or in the top bar), SkinForge automatically launches Dota 2 with these parameters via Steam.':
    'При нажатии «{play}» (здесь или на верхней панели) SkinForge автоматически запускает Dota 2 с этими параметрами через Steam.',
  'To also use these flags when starting Dota 2 directly from Steam or your desktop shortcut: copy the string above, open Steam → Right-click Dota 2 → Properties → General, and paste into {launchOptions}.':
    'Чтобы использовать эти флаги при запуске Dota 2 напрямую из Steam или с ярлыка: скопируйте строку выше, откройте Steam → ПКМ по Dota 2 → Свойства → Общие и вставьте в «{launchOptions}».',
  'Launch Options': 'Параметры запуска',
  'Launching Dota 2 via Steam ({args})...': 'Запуск Dota 2 через Steam ({args})...',
  'no flags': 'без флагов',
  'Launch warning: {error}': 'Предупреждение запуска: {error}',
  'Failed to launch Dota 2: {error}': 'Не удалось запустить Dota 2: {error}',

  // ---------------------------------------------------------------------------
  // Presets
  // ---------------------------------------------------------------------------
  'Saved Presets': 'Сохранённые пресеты',
  'Save and switch between full cosmetic configurations across all heroes':
    'Сохраняйте полные конфигурации косметики всех героев и переключайтесь между ними',
  'New Preset': 'Новый пресет',
  '{heroes} heroes · {slots} equipped slots': 'героев: {heroes} · экипированных слотов: {slots}',
  '{icons} icon overrides': 'замен иконок: {icons}',
  '{effects} ability effects': 'эффектов способностей: {effects}',
  'Apply Loadout': 'Применить экипировку',
  'Delete Preset': 'Удалить пресет',
  'Delete preset "{name}"?': 'Удалить пресет «{name}»?',
  'No presets yet': 'Пресетов пока нет',
  'Configure your loadouts and click "New Preset" above to save a full snapshot across all heroes.':
    'Настройте экипировку и нажмите «Новый пресет» выше, чтобы сохранить полный снимок всех героев.',
  'Save {hero} Preset': 'Сохранить пресет {hero}',
  'Name Your Preset': 'Название пресета',
  'Please enter a name for your hero preset.': 'Введите название пресета героя.',
  'Please enter a name for your preset.': 'Введите название пресета.',
  'e.g. {hero} Custom Set': 'например, {hero} Custom Set',
  'e.g. My PA Arcana Build': 'например, My PA Arcana Build',
  'Save Hero Preset': 'Сохранить пресет героя',
  'Save Preset': 'Сохранить пресет',
  'Created preset "{name}".': 'Создан пресет «{name}».',
  'Applied cosmetic preset "{preset}".': 'Применён пресет косметики «{preset}».',
  'Preset deleted.': 'Пресет удалён.',
  'Created hero preset "{name}" for {hero}.': 'Создан пресет «{name}» для {hero}.',
  'Applied hero preset "{preset}" for {hero}.': 'Применён пресет «{preset}» для {hero}.',
  'Hero preset deleted.': 'Пресет героя удалён.',
  'All presets cleared.': 'Все пресеты удалены.',

  // ---------------------------------------------------------------------------
  // About
  // ---------------------------------------------------------------------------
  'Local Cosmetic Suite': 'Локальный набор косметики',
  Latest: 'Актуально',
  'Install {version}': 'Установить {version}',
  'Update to {version}': 'Обновить до {version}',
  'How It Works': 'Как это работает',
  'SkinForge injects a custom search path into {gameinfo} and packages a modified {itemsGame} into a VPK file. Source 2 loads our override before the base game files.':
    'SkinForge добавляет пользовательский путь поиска в {gameinfo} и упаковывает изменённый {itemsGame} в VPK-файл. Source 2 загружает наши переопределения раньше базовых файлов игры.',
  'No Code Injection': 'Без внедрения кода',
  "Unlike commercial tools, SkinForge does zero DLL or memory injection into {dota2}. Everything is done via Valve's native asset loader. No VAC-banned technique is used.":
    'В отличие от коммерческих инструментов, SkinForge не внедряет DLL или код в память {dota2}. Всё работает через штатный загрузчик ресурсов Valve. Техники, запрещённые VAC, не используются.',
  'Steam Updates': 'Обновления Steam',
  'When Steam patches Dota 2, it resets {gameinfo}. SkinForge detects this and shows a banner — one click re-applies all your slots in seconds.':
    'Когда Steam обновляет Dota 2, он сбрасывает {gameinfo}. SkinForge обнаруживает это и показывает баннер — одно нажатие заново применяет все слоты за секунды.',
  'Official Valve Content Only': 'Только официальный контент Valve',
  "Every cosmetic used is already on your disk inside Valve's official VPK archives. SkinForge just redirects which item ID loads into each slot — no third-party files needed.":
    'Вся используемая косметика уже есть на диске в официальных VPK-архивах Valve. SkinForge лишь перенаправляет, какой ID предмета загружается в слот — сторонние файлы не нужны.',
  'Use at Your Own Risk': 'Используйте на свой страх и риск',
  "SkinForge modifies local game files on your machine. While it uses only Valve's native asset loading pipeline and does {not} inject code or memory into {dota2}, the author makes no guarantees regarding Valve's Terms of Service, VAC status, or future game updates. Cosmetic changes are {clientSide} — other players cannot see them. Always use the {restore} function before verifying game files in Steam. The author is not responsible for any bans, game corruption, or data loss.":
    'SkinForge изменяет локальные файлы игры на вашем компьютере. Хотя он использует только штатный конвейер загрузки ресурсов Valve и {not} внедряет код или память в {dota2}, автор не даёт гарантий относительно Условий использования Valve, статуса VAC или будущих обновлений игры. Изменения косметики {clientSide} — другие игроки их не видят. Перед проверкой целостности файлов в Steam всегда используйте функцию {restore}. Автор не несёт ответственности за блокировки, повреждение игры или потерю данных.',
  not: 'не',
  'client-side only': 'только на стороне клиента',
  'Not affiliated with or endorsed by Valve Corporation.': 'Не связано с Valve Corporation и не одобрено ею.',

  // ---------------------------------------------------------------------------
  // Updates
  // ---------------------------------------------------------------------------
  'Update Available': 'Доступно обновление',
  'Current version: {version}': 'Текущая версия: {version}',
  Installed: 'Установлена',
  'Release Notes': 'Список изменений',
  'View on GitHub': 'Открыть на GitHub',
  'No release notes provided.': 'Список изменений не указан.',
  'Choose Download Format': 'Выберите формат загрузки',
  'Portable Executable': 'Портативный EXE',
  'Single .exe, no installation ({size})': 'Один .exe без установки ({size})',
  'Not available for this release': 'Недоступно для этого выпуска',
  'Windows Installer': 'Установщик Windows',
  'Setup .exe with shortcuts ({size})': 'Установщик .exe с ярлыками ({size})',
  'Starting...': 'Запуск...',
  'Connecting...': 'Подключение...',
  'Update downloaded successfully!': 'Обновление успешно загружено!',
  'Click below to launch the new version and close the current app.':
    'Нажмите ниже, чтобы запустить новую версию и закрыть текущее приложение.',
  'Integrity verified (SHA-256: {hash}...)': 'Целостность подтверждена (SHA-256: {hash}...)',
  'Failed to download update automatically. You can download it directly from GitHub Releases.':
    'Не удалось загрузить обновление автоматически. Вы можете скачать его напрямую из GitHub Releases.',
  'In-app self-updates are not enabled on Linux yet. Download the latest {ext} from GitHub Releases and replace your current file.':
    'Автообновление внутри приложения в Linux пока недоступно. Скачайте последний файл {ext} из GitHub Releases и замените текущий файл.',
  'Download on GitHub Releases': 'Скачать из GitHub Releases',
  'Download & Update': 'Скачать и обновить',
  'Install & Restart Now': 'Установить и перезапустить',
  "What's new in v{version}?": 'Что нового в v{version}?',
  'Thanks for updating Dota 2 SkinForge. Here are the latest changes.': 'Спасибо за обновление Dota 2 SkinForge. Вот последние изменения.',
  'Loading release notes…': 'Загрузка списка изменений…',
  'Release notes could not be loaded right now. You can check this version’s release page for details.':
    'Не удалось загрузить список изменений. Подробности можно посмотреть на странице выпуска.',
  'This update includes fixes and improvements. More updates are on the way.':
    'Это обновление включает исправления и улучшения. Впереди новые обновления.',
  'View release page': 'Открыть страницу выпуска',
  "Let's go": 'Поехали',
  'Checking for updates...': 'Проверка обновлений...',
  'Update check failed: {error}': 'Ошибка проверки обновлений: {error}',
  'A new version of SkinForge is available: {version}!': 'Доступна новая версия SkinForge: {version}!',
  'SkinForge is up to date ({version}).': 'SkinForge обновлён до последней версии ({version}).',
  current: 'текущая',
  'Update check error: {error}': 'Ошибка проверки обновлений: {error}',
  'Downloading update: {filename}...': 'Загрузка обновления: {filename}...',
  'Update downloaded and integrity verified (SHA-256: {hash}...)': 'Обновление загружено, целостность подтверждена (SHA-256: {hash}...)',
  'Failed to download update: {error}': 'Не удалось загрузить обновление: {error}',
  'Unknown error': 'Неизвестная ошибка',
  'Download failed: {error}': 'Ошибка загрузки: {error}',
  'Launching verified update installer...': 'Запуск проверенного установщика обновления...',
  'Failed to launch update: {error}': 'Не удалось запустить обновление: {error}',
  'Failed to launch update: {error2}': 'Не удалось запустить обновление: {error2}',

  // ---------------------------------------------------------------------------
  // Bug reports
  // ---------------------------------------------------------------------------
  'Creates a public issue on our GitHub repository.': 'Создаёт публичный issue в нашем репозитории GitHub.',
  'New Report': 'Новый отчёт',
  'My Reports': 'Мои отчёты',
  'Already reported': 'Уже сообщено',
  'Report sent. Thank you!': 'Отчёт отправлен. Спасибо!',
  'This bug has already been reported, so no new issue was created.': 'Об этой ошибке уже сообщали, поэтому новый issue не создан.',
  'Your report was created as a GitHub issue and will be reviewed.': 'Ваш отчёт создан как issue на GitHub и будет рассмотрен.',
  'View issue': 'Открыть issue',
  'Bug reporting is not configured in this build, so reports cannot be sent.':
    'Отправка отчётов об ошибках не настроена в этой сборке, поэтому отчёты нельзя отправить.',
  'Title *': 'Заголовок *',
  'Short summary, e.g. Install fails after selecting an Arcana': 'Краткое описание, например: установка не работает после выбора Arcana',
  'What went wrong? *': 'Что пошло не так? *',
  'Describe what happened and what you expected instead.': 'Опишите, что произошло и что вы ожидали увидеть.',
  'Steps to reproduce': 'Шаги воспроизведения',
  '1. Open Heroes\n2. Equip ...\n3. Click Install': '1. Откройте «Герои»\n2. Экипируйте ...\n3. Нажмите «Применить»',
  'Screenshot (optional)': 'Скриншот (необязательно)',
  'Attached screenshot': 'Прикреплённый скриншот',
  '{size} KB attached': 'Прикреплено: {size} КБ',
  Remove: 'Убрать',
  'Capture app window': 'Снять окно приложения',
  'Choose image…': 'Выбрать изображение…',
  'Include recent app logs and error details': 'Приложить недавние логи приложения и сведения об ошибках',
  'App version, OS and hardware basics are always included. User names, emails, Steam IDs and tokens are removed.':
    'Версия приложения, ОС и базовые данные о железе прикладываются всегда. Имена пользователей, email, Steam ID и токены удаляются.',
  Hide: 'Скрыть',
  Preview: 'Предпросмотр',
  'Hide data that will be sent': 'Скрыть отправляемые данные',
  'Preview data that will be sent': 'Предпросмотр отправляемых данных',
  'Reports are public. Do not include passwords or personal information in the text or screenshot.':
    'Отчёты публичны. Не указывайте пароли и личную информацию в тексте или на скриншоте.',
  'Sending…': 'Отправка…',
  'Send report': 'Отправить отчёт',
  'All reports': 'Все отчёты',
  Closed: 'Закрыт',
  Open: 'Открыт',
  Saved: 'Сохранён',
  'Updates & replies ({count})': 'Обновления и ответы ({count})',
  'No replies yet. You can add an update below if you have new details.':
    'Ответов пока нет. Вы можете добавить обновление ниже, если появились новые детали.',
  You: 'Вы',
  'Showing locally saved reports (offline)': 'Показаны локально сохранённые отчёты (офлайн)',
  'Click a report to view replies or add an update': 'Нажмите на отчёт, чтобы посмотреть ответы или добавить обновление',
  Refresh: 'Обновить',
  'Loading your reports…': 'Загрузка ваших отчётов…',
  "You haven't submitted any bug reports from this installation yet.": 'Вы ещё не отправляли отчёты об ошибках из этой установки.',
  'Add an update, extra details, or reply...': 'Добавьте обновление, подробности или ответ...',
  'Attach image': 'Прикрепить изображение',
  'Send update': 'Отправить обновление',
  'Could not load diagnostic information. Please close and reopen this dialog.':
    'Не удалось загрузить диагностические данные. Закройте и снова откройте этот диалог.',
  'Could not capture the window.': 'Не удалось снять окно.',
  'Could not attach that image.': 'Не удалось прикрепить это изображение.',
  'Bug report already exists.': 'Отчёт об этой ошибке уже существует.',
  'Bug report submitted. Thank you!': 'Отчёт об ошибке отправлен. Спасибо!',
  'Failed to send the report.': 'Не удалось отправить отчёт.',
  'Bug report failed: {error}': 'Ошибка отправки отчёта: {error}',
  'unknown error': 'неизвестная ошибка',
  'Could not post your update.': 'Не удалось опубликовать обновление.',

  // ---------------------------------------------------------------------------
  // Armory: shell, sidebar, slots, effects, icons
  // ---------------------------------------------------------------------------
  'Search heroes, creeps, music, weather...': 'Поиск героев, крипов, музыки, погоды...',
  Equipped: 'Экипировано',
  Favorites: 'Избранное',
  'No matching entries.': 'Ничего не найдено.',
  'Ability icons': 'Иконки способностей',
  'Ability {slot}': 'Способность {slot}',
  'Icon library': 'Библиотека иконок',
  'Reset icons': 'Сбросить иконки',
  'Custom icon': 'Своя иконка',
  'From equipped cosmetics': 'Из экипированной косметики',
  'Default icon': 'Стандартная иконка',
  '{name}. {detail}. Change icon': '{name}. {detail}. Изменить иконку',
  Ability: 'Способность',
  'Loading ability icons…': 'Загрузка иконок способностей…',
  'Ability icons unavailable. Check your Dota 2 installation.': 'Иконки способностей недоступны. Проверьте установку Dota 2.',
  'Choose an ability icon': 'Выберите иконку способности',
  'Search icons': 'Поиск иконок',
  'Hero icons': 'Иконки героев',
  'All icons': 'Все иконки',
  'Use loadout icon': 'Использовать иконку экипировки',
  '{count} icons': 'Иконок: {count}',
  'Default · {name}': 'Стандартная · {name}',
  'No icons match your search.': 'По вашему запросу иконок не найдено.',

  'Ability effects': 'Эффекты способностей',
  'Change effect': 'Изменить эффект',
  'Reset effects': 'Сбросить эффекты',
  'Custom effect': 'Свой эффект',
  'Loadout effect': 'Эффект экипировки',
  'Default effect': 'Стандартный эффект',
  'No effects available': 'Нет доступных эффектов',
  'From {name}': 'Из {name}',
  'Loading ability effects…': 'Загрузка эффектов способностей…',
  'No abilities with cosmetic effects found for this hero.': 'У этого героя не найдено способностей с косметическими эффектами.',
  'No ability effect slots are available for this hero.': 'У этого героя нет слотов эффектов способностей.',
  "Choose which cosmetic supplies this ability's visual and particle effect":
    'Выберите косметику, которая задаёт визуальный и частице-эффект этой способности',
  'Search ability effects': 'Поиск эффектов способностей',
  'Search cosmetics, styles, or rarities': 'Поиск косметики, стилей или редкостей',
  'Effect currently supplied by your equipped cosmetics': 'Эффект, который сейчас даёт ваша экипированная косметика',
  'Loadout effect: {name}': 'Эффект экипировки: {name}',
  'Use loadout effect': 'Использовать эффект экипировки',
  '{count} effect': 'Эффектов: {count}',
  '{count} effects': 'Эффектов: {count}',
  'Item {id}': 'Предмет {id}',
  'No ability effects match your search.': 'По вашему запросу эффектов способностей не найдено.',

  'Select an Item or Hero': 'Выберите предмет или героя',
  '{hero} Equipment': 'Экипировка: {hero}',
  'Unfavorite {name}': 'Убрать {name} из избранного',
  'Favorite {name}': 'Добавить {name} в избранное',
  'Remove from favorites': 'Убрать из избранного',
  'Pin to favorites': 'Закрепить в избранном',
  'Choose {slot}: {name}': 'Выбрать {slot}: {name}',
  'Valve Official Base': 'Официальная база Valve',
  'Pick any hero, creep, courier, music pack or weather effect to configure cosmetics':
    'Выберите любого героя, крипа, курьера, музыкальный пак или погодный эффект для настройки косметики',
  'Reset to Default': 'Сбросить по умолчанию',
  'Default Model': 'Стандартная модель',
  Persona: 'Persona',
  'Complete Set': 'Полный сет',
  'Official Base Model': 'Официальная базовая модель',
  'For best experience, use with {article} {slot} item.': 'Для лучшего результата используйте вместе с предметом «{slot}».',
  '{rarity} · {count} pieces': '{rarity} · частей: {count}',
  'Reset loadout to default': 'Сбросить экипировку по умолчанию',
  'Reset {slot} to default': 'Сбросить {slot} по умолчанию',
  'Inspect {name}': 'Рассмотреть {name}',
  'Inspect larger preview': 'Увеличить предпросмотр',
  'Active cosmetic set:': 'Активный косметический сет:',
  '{set} ({rarity} Set)': '{set} (сет {rarity})',
  'Custom Loadout ({modified}/{total} modified)': 'Своя экипировка (изменено {modified}/{total})',
  'Default Equipment Loadout': 'Стандартная экипировка',
  'Save as Hero Preset': 'Сохранить как пресет героя',
  'Hero preset': 'Пресет героя',
  'Persona preset': 'Пресет Persona',
  '{count} slot': 'слотов: {count}',
  '{count} slots': 'слотов: {count}',
  '{count} icon': 'иконок: {count}',
  '{count} ability effect': 'эффектов способностей: {count}',
  '{count} ability effects': 'эффектов способностей: {count}',
  '{count} ability icon': 'иконок способностей: {count}',
  '{count} ability icons': 'иконок способностей: {count}',
  icon: 'иконка',
  icons: 'иконок',
  effect: 'эффект',
  effects: 'эффектов',
  '{count}s': '{count}с',
  '{count}i': '{count}и',
  '{count}e': '{count}э',
  'Delete hero preset {name}': 'Удалить пресет героя {name}',
  'Delete Hero Preset': 'Удалить пресет героя',
  'Delete hero preset "{name}"?': 'Удалить пресет героя «{name}»?',

  // Picker
  'Search sets': 'Поиск сетов',
  'Search cosmetics': 'Поиск косметики',
  'Search sets or pieces': 'Поиск сетов или частей',
  Rarity: 'Редкость',
  All: 'Все',
  'No cosmetics match your filters.': 'По вашим фильтрам косметика не найдена.',
  'Included items': 'Входящие предметы',
  'Equip Entire Set': 'Экипировать весь сет',
  'Equip all {count} pieces of "{set}"': 'Экипировать все части ({count}) сета «{set}»',
  'No heroes, sets, or cosmetics match "{query}".': 'По запросу «{query}» героев, сетов или косметики не найдено.',
  'Jump to any hero, set, Arcana, terrain, courier...': 'Перейти к любому герою, сету, Arcana, ландшафту, курьеру...',
  'Equipped {item} on {hero} [{slot}].': 'Экипировано: {item} на {hero} [{slot}].',
  'Reset {hero} [{slot}] to Official Base.': 'Сброшено: {hero} [{slot}] до официальной базы.',

  // Styles / prismatic / preview
  'Style: {name}': 'Стиль: {name}',
  'Item styles': 'Стили предмета',
  'Prismatic Color: {label} ({hex})': 'Призматический цвет: {label} ({hex})',
  'Custom {hex}': 'Свой {hex}',
  'Prismatic Gem Color': 'Цвет призматического самоцвета',
  '{item} — choose an official Prismatic Gem or any custom color':
    '{item} — выберите официальный призматический самоцвет или любой свой цвет',
  'Custom Color': 'Свой цвет',
  Custom: 'Свой',
  HEX: 'HEX',
  'Pick custom color': 'Выбрать свой цвет',
  'Official Prismatic Gems ({count})': 'Официальные призматические самоцветы ({count})',
  'Filter gems...': 'Фильтр самоцветов...',
  'No Prismatic Gems match "{query}".': 'Призматических самоцветов по запросу «{query}» не найдено.',
  'Preview Styles ({count})': 'Стили предпросмотра ({count})',
  'Included Pieces ({count})': 'Входящие части ({count})',
  'Back to set cover': 'Назад к обложке сета',
  'Equip Set': 'Экипировать сет',
  Equip: 'Экипировать',
  Cosmetic: 'Косметика',
  'Previous item': 'Предыдущий предмет',
  'Next item': 'Следующий предмет',
  'Zoom out': 'Уменьшить',
  'Reset zoom': 'Сбросить масштаб',
  'Scroll or click + to zoom': 'Прокрутите или нажмите + для увеличения',
  'Zoom in': 'Увеличить',
  'Use normal preview size': 'Обычный размер предпросмотра',
  'Expand preview size': 'Увеличить предпросмотр',
  'Normal size': 'Обычный размер',
  'Larger frame': 'Большая рамка',
  'Cosmetic Category': 'Категория косметики',

  // ---------------------------------------------------------------------------
  // Store actions / dialogs / logs
  // ---------------------------------------------------------------------------
  'Dota 2 Is Running': 'Dota 2 запущена',
  'Dota 2 is currently running. Please close Dota 2 before applying mods.':
    'Dota 2 сейчас запущена. Закройте Dota 2 перед применением модов.',
  'No cosmetics, ability icon overrides, or ability effects are selected.':
    'Косметика, замены иконок способностей и эффекты способностей не выбраны.',
  'No Cosmetics Selected': 'Косметика не выбрана',
  'Nothing Selected': 'Ничего не выбрано',
  'Select at least one cosmetic, ability icon override, or ability effect before applying.':
    'Выберите хотя бы одну косметику, замену иконки способности или эффект способности перед применением.',
  'Equip a cosmetic, choose an ability icon, or choose an ability effect before applying mods. Use Restore to remove an installed mod pack.':
    'Экипируйте косметику, выберите иконку или эффект способности перед применением модов. Чтобы удалить установленный мод-пак, используйте «Восстановить».',
  'Building the mod pack with {slots} cosmetic slot(s), {icons} ability icon override(s), and {effects} ability effect(s)...':
    'Сборка мод-пака: слотов косметики — {slots}, замен иконок способностей — {icons}, эффектов способностей — {effects}...',
  'Preparing custom items and VPK package...': 'Подготовка пользовательских предметов и VPK-пакета...',
  'Notice: 0 items were matched with the items schema. Please select valid cosmetics.':
    'Примечание: ни один предмет не сопоставлен со схемой items. Выберите корректную косметику.',
  'Installed the mod pack with {count} patched item blocks.': 'Мод-пак установлен: изменённых блоков предметов — {count}.',
  '{count} selection(s) could not be applied: {items}': 'Не удалось применить выборов: {count} — {items}',
  'Notice: 0 items applied': 'Примечание: применено 0 предметов',
  'Mods installed': 'Моды установлены',
  'Apply Mods cancelled.': 'Применение модов отменено.',
  Cancelled: 'Отменено',
  'Installation failed: {msg}': 'Ошибка установки: {msg}',
  'Install failed': 'Установка не удалась',
  'Install Failed': 'Установка не удалась',
  'Failed to apply mods:\n{msg}': 'Не удалось применить моды:\n{msg}',
  'Installation error: {msg}': 'Ошибка установки: {msg}',
  'Install Error': 'Ошибка установки',
  'Failed to apply mods: {msg}': 'Не удалось применить моды: {msg}',
  'Cancelling build...': 'Отмена сборки...',
  'Restore Game Files': 'Восстановить файлы игры',
  'Restore clean game files? This will deactivate all modded cosmetics.':
    'Восстановить чистые файлы игры? Вся изменённая косметика будет отключена.',
  'Restoring original game configuration...': 'Восстановление оригинальной конфигурации игры...',
  'Restoring vanilla Dota 2 game files...': 'Восстановление оригинальных файлов Dota 2...',
  'Vanilla restoration complete! Game is now unmodded.': 'Восстановление завершено! Игра теперь без модов.',
  Restored: 'Восстановлено',
  'Restore failed: {msg}': 'Ошибка восстановления: {msg}',
  'Restore Failed': 'Восстановление не удалось',
  'Failed to restore:\n{msg}': 'Не удалось восстановить:\n{msg}',
  'Restore error: {msg}': 'Ошибка восстановления: {msg}',
  'Restore Error': 'Ошибка восстановления',
  'Failed to restore: {msg}': 'Не удалось восстановить: {msg}',
  'Refreshing status...': 'Обновление статуса...',
  'Status refresh failed: {msg}': 'Ошибка обновления статуса: {msg}',
  'Switched {hero} to {stance} stance.': '{hero} переключён на вариант: {stance}.',
  'Equipped entire set "{set}" for {hero} ({count} pieces).': 'Экипирован полный сет «{set}» для {hero} (частей: {count}).',
  'Reset active slots for {hero} to default.': 'Активные слоты {hero} сброшены по умолчанию.',
  'Clear Loadout': 'Очистить экипировку',
  'Clear all equipped cosmetics, ability icon overrides, and ability effects from your loadout?':
    'Удалить всю экипированную косметику, замены иконок способностей и эффекты способностей из экипировки?',
  'Cleared all equipped cosmetics, ability icon overrides, and ability effects.':
    'Вся экипированная косметика, замены иконок и эффекты способностей очищены.',
  'Cleared {slots} equipped cosmetic slot(s), {icons} ability icon override(s), and {effects} ability effect(s).':
    'Очищено: экипированных слотов косметики — {slots}, замен иконок способностей — {icons}, эффектов способностей — {effects}.',
  'Clear equipped cosmetics, ability icon overrides, and ability effects?':
    'Очистить экипированную косметику, замены иконок способностей и эффекты способностей?',
  'Equipped {item}.': 'Экипировано: {item}.',
  'Equipped...': 'Экипировано...',
  'Preset applied.': 'Пресет применён.',
  'All equipped cosmetics, ability icon overrides, and ability effects cleared.':
    'Вся экипированная косметика, замены иконок и эффекты способностей очищены.',

  // Main-process pipeline progress and errors displayed in the activity log
  'Extracting fresh items schema from Dota 2...': 'Извлечение актуальной схемы предметов из Dota 2...',
  'Resolving selections against the schema...': 'Сопоставление выбранных предметов со схемой...',
  'Compiling selections into the schema...': 'Компиляция выбранных предметов в схему...',
  'Packaging arcana/persona assets...': 'Упаковка ассетов Arcana и Persona...',
  'Packing assets into multi-chunk VPK...': 'Упаковка ассетов в многочастный VPK...',
  'Copying VPK into the game...': 'Копирование VPK в игру...',
  'Injecting search paths into gameinfo...': 'Добавление путей поиска в gameinfo...',
  'Updating file integrity signatures (dota.signatures)...': 'Обновление подписей целостности файлов (dota.signatures)...',
  'Restoring gameinfo search paths...': 'Восстановление путей поиска gameinfo...',
  'Restoring signature verification...': 'Восстановление проверки подписей...',
  'Removing mod VPK folder...': 'Удаление папки VPK с модами...',
  'Invalid Dota 2 game directory.': 'Недопустимый каталог игры Dota 2.',
  'Dota 2 is currently running. Please close Dota 2 before installing mods.':
    'Dota 2 сейчас запущена. Закройте Dota 2 перед установкой модов.',
  'Dota 2 is currently running. Please close Dota 2 before uninstalling mods.':
    'Dota 2 сейчас запущена. Закройте Dota 2 перед удалением модов.',
  'Another install or uninstall operation is already in progress.': 'Другая операция установки или удаления уже выполняется.',
  'No cosmetics, ability icons, or ability effects selected.': 'Косметика, иконки или эффекты способностей не выбраны.',
  'Operation cancelled.': 'Операция отменена.',
  'Dota item schema is missing.': 'Схема предметов Dota отсутствует.',
  'Terrorblade Prismatic color could not be applied (wearable-merger.exe not found); using base overlay color.':
    'Не удалось применить Prismatic-цвет Terrorblade (wearable-merger.exe не найден); используется базовый цвет оверлея.'
}
