import { ImagePlus, Loader2, Monitor, Trash2 } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { BUG_REPORT_LIMITS } from '../../../shared/bugReports'
import Button from '../../components/ui/Button'
import type { useBugReportDraft } from './useBugReportDraft'
import { REPORT_FIELD as FIELD } from './reportField'

interface BugReportFormProps {
  draft: ReturnType<typeof useBugReportDraft>
  busyImage: boolean
  close: () => void
}

function BugReportForm({ draft, busyImage, close }: BugReportFormProps) {
  const { t } = useTranslation()
  const {
    title,
    setTitle,
    description,
    setDescription,
    steps,
    setSteps,
    includeLogs,
    setIncludeLogs,
    showPreview,
    setShowPreview,
    screenshot,
    setScreenshot,
    phase,
    configured,
    canSubmit,
    handleCapture,
    handlePick,
    handleSubmit,
    previewText,
    error
  } = draft
  return (
    <>
      <div className="flex-1 overflow-y-auto px-6 py-4 flex flex-col gap-3.5 select-text">
        {!configured && (
          <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
            {t('bugReport.notConfigured')}
          </div>
        )}

        <label className="flex flex-col gap-1.5">
          <span className="text-xs font-semibold text-slate-300">{t('bugReport.fieldTitle')}</span>
          <input
            className={FIELD}
            value={title}
            maxLength={BUG_REPORT_LIMITS.titleMax}
            placeholder={t('bugReport.fieldTitlePlaceholder')}
            onChange={(e) => setTitle(e.target.value)}
            disabled={phase === 'sending'}
          />
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="text-xs font-semibold text-slate-300">{t('bugReport.fieldDescription')}</span>
          <textarea
            className={`${FIELD} h-24 resize-none`}
            value={description}
            maxLength={BUG_REPORT_LIMITS.descriptionMax}
            placeholder={t('bugReport.fieldDescriptionPlaceholder')}
            onChange={(e) => setDescription(e.target.value)}
            disabled={phase === 'sending'}
          />
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="text-xs font-semibold text-slate-300">{t('bugReport.fieldSteps')}</span>
          <textarea
            className={`${FIELD} h-24 resize-none`}
            value={steps}
            maxLength={BUG_REPORT_LIMITS.stepsMax}
            placeholder={t('bugReport.fieldStepsPlaceholder')}
            onChange={(e) => setSteps(e.target.value)}
            disabled={phase === 'sending'}
          />
        </label>

        <div className="flex flex-col gap-2">
          <span className="text-xs font-semibold text-slate-300">{t('bugReport.screenshotLabel')}</span>
          {screenshot ? (
            <div className="flex items-center gap-3 rounded-lg border border-white/10 bg-black/20 p-2">
              <img
                src={`data:${screenshot.mime};base64,${screenshot.dataBase64}`}
                alt={t('bugReport.screenshotAlt')}
                className="h-16 w-28 object-cover rounded border border-white/10"
              />
              <span className="text-xs text-slate-400 flex-1">
                {t('bugReport.attachedSize', { size: (screenshot.sizeBytes / 1024).toFixed(0) })}
              </span>
              <Button variant="ghost" size="sm" onClick={() => setScreenshot(null)} disabled={phase === 'sending'}>
                <Trash2 className="size-3.5" /> {t('common.remove')}
              </Button>
            </div>
          ) : (
            <div className="flex gap-2">
              <Button variant="ghost" size="sm" onClick={handleCapture} disabled={busyImage || phase === 'sending'}>
                {busyImage ? <Loader2 className="size-3.5 animate-spin" /> : <Monitor className="size-3.5" />}{' '}
                {t('bugReport.captureWindow')}
              </Button>
              <Button variant="ghost" size="sm" onClick={handlePick} disabled={busyImage || phase === 'sending'}>
                <ImagePlus className="size-3.5" /> {t('bugReport.chooseImage')}
              </Button>
            </div>
          )}
        </div>

        <div className="rounded-lg border border-white/10 bg-black/20 p-3 flex flex-col gap-2">
          <label className="flex items-start gap-2 text-xs text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              className="mt-0.5"
              checked={includeLogs}
              onChange={(e) => setIncludeLogs(e.target.checked)}
              disabled={phase === 'sending'}
            />
            <span>
              {t('bugReport.includeLogs')}
              <span className="block text-[11px] text-slate-500">{t('bugReport.includeLogsHint')}</span>
            </span>
          </label>
          <button
            type="button"
            className="self-start text-[11px] text-purple-300 hover:text-purple-200 cursor-pointer"
            onClick={() => setShowPreview((v) => !v)}
          >
            {showPreview ? t('bugReport.hidePreview') : t('bugReport.showPreview')}
          </button>
          {showPreview && (
            <pre
              dir="ltr"
              className="max-h-40 overflow-auto rounded bg-black/40 p-2 text-[10px] leading-snug text-slate-400 whitespace-pre-wrap break-all select-text"
            >
              {previewText}
            </pre>
          )}
        </div>

        <p className="text-[11px] text-slate-500">{t('bugReport.publicNotice')}</p>

        {error && <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">{error}</div>}
      </div>

      <div className="flex justify-end gap-2 px-6 py-4 border-t border-white/5 shrink-0">
        <Button variant="ghost" onClick={close} disabled={phase === 'sending'}>
          {t('common.cancel')}
        </Button>
        <Button onClick={handleSubmit} disabled={!canSubmit}>
          {phase === 'sending' ? (
            <>
              <Loader2 className="size-4 animate-spin" /> {t('bugReport.sending')}
            </>
          ) : (
            t('bugReport.sendReport')
          )}
        </Button>
      </div>
    </>
  )
}

export default BugReportForm
