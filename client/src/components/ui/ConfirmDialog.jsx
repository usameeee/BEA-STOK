import { useTranslation } from 'react-i18next';

import { Modal } from './Modal.jsx';

export function ConfirmDialog({ open, title, message, confirmLabel, busy, onConfirm, onCancel }) {
  const { t } = useTranslation();

  return (
    <Modal
      open={open}
      variant="center"
      size="sm"
      title={title ?? t('catalog.confirmDeleteTitle')}
      onClose={onCancel}
      footer={
        <>
          <button type="button" className="btn" onClick={onCancel} disabled={busy}>
            {t('catalog.actions.cancel')}
          </button>
          <button type="button" className="btn btn--danger" onClick={onConfirm} disabled={busy}>
            {busy ? t('catalog.actions.deleting') : confirmLabel ?? t('catalog.actions.delete')}
          </button>
        </>
      }
    >
      <p className="confirm__message">{message ?? t('catalog.confirmDeleteMessage')}</p>
    </Modal>
  );
}
