import { useTranslation } from 'react-i18next'
import { useAppStore } from '../../state/useAppStore'
import Button from './Button'
import Modal from './Modal'

const DialogModal = () => {
  const { t } = useTranslation()
  const dialog = useAppStore((s) => s.dialog)
  const resolveDialog = useAppStore((s) => s.resolveDialog)

  if (!dialog) return null

  return (
    <Modal id="appDialogModal" isOpen onClose={() => resolveDialog(false)} maxWidth="max-w-md" title={dialog.title}>
      <div className="p-6 flex flex-col gap-5">
        <p className="text-xs text-slate-300 leading-relaxed whitespace-pre-line">{dialog.message}</p>
        <div className="flex justify-end gap-2.5">
          {dialog.kind === 'confirm' && (
            <Button id="btnDialogCancel" variant="ghost" onClick={() => resolveDialog(false)}>
              {dialog.cancelText ?? t('common.cancel')}
            </Button>
          )}
          <Button id="btnDialogConfirm" variant={dialog.danger ? 'danger' : 'primary'} onClick={() => resolveDialog(true)} autoFocus>
            {dialog.confirmText ?? (dialog.kind === 'alert' ? t('common.ok') : t('common.confirm'))}
          </Button>
        </div>
      </div>
    </Modal>
  )
}

export default DialogModal
