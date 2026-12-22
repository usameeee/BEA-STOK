import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Download, Upload } from 'lucide-react';

import { ConfirmDialog } from '../../components/ui/ConfirmDialog.jsx';
import { api } from '../../lib/api.js';

export function BackupPanel() {
  const { t } = useTranslation();
  const fileInput = useRef(null);
  const [pending, setPending] = useState(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState(null);

  const download = async () => {
    setStatus(null);
    setBusy(true);
    try {
      const payload = await api.get('/backup/export');
      const stamp = new Date().toISOString().slice(0, 10);
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `bea-stok-backup-${stamp}.json`;
      link.click();
      URL.revokeObjectURL(url);
      setStatus({ type: 'ok', message: t('catalog.backup.exportDone') });
    } catch (error) {
      setStatus({ type: 'error', message: error.message });
    } finally {
      setBusy(false);
    }
  };

  const pickFile = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setStatus(null);
    try {
      const payload = JSON.parse(await file.text());
      if (!payload || typeof payload.collections !== 'object') {
        throw new Error(t('catalog.backup.invalidFile'));
      }
      setPending(payload);
    } catch (error) {
      setStatus({ type: 'error', message: error.message || t('catalog.backup.invalidFile') });
    }
  };

  const restore = async () => {
    setBusy(true);
    try {
      await api.post('/backup/import', pending);
      setPending(null);
      setStatus({ type: 'ok', message: t('catalog.backup.importDone') });
    } catch (error) {
      setStatus({ type: 'error', message: error.message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="card">
      <div className="card__head">
        <div>
          <span className="card__title">{t('catalog.backup.title')}</span>
          <p className="card__desc">{t('catalog.backup.description')}</p>
        </div>
      </div>

      <div className="backup">
        <div className="backup__row">
          <div className="backup__text">
            <span className="backup__title">{t('catalog.backup.exportTitle')}</span>
            <p className="backup__desc">{t('catalog.backup.exportDesc')}</p>
          </div>
          <button type="button" className="btn btn--primary" onClick={download} disabled={busy}>
            <Download size={15} strokeWidth={2} />
            {t('catalog.backup.exportAction')}
          </button>
        </div>

        <div className="backup__row">
          <div className="backup__text">
            <span className="backup__title">{t('catalog.backup.importTitle')}</span>
            <p className="backup__desc">{t('catalog.backup.importDesc')}</p>
          </div>
          <input ref={fileInput} type="file" accept="application/json,.json" hidden onChange={pickFile} />
          <button
            type="button"
            className="btn"
            onClick={() => fileInput.current?.click()}
            disabled={busy}
          >
            <Upload size={15} strokeWidth={2} />
            {t('catalog.backup.importAction')}
          </button>
        </div>

        {status ? <p className={`backup__status backup__status--${status.type}`}>{status.message}</p> : null}
      </div>

      <ConfirmDialog
        open={Boolean(pending)}
        title={t('catalog.backup.confirmTitle')}
        message={t('catalog.backup.confirmMessage')}
        confirmLabel={t('catalog.backup.confirmAction')}
        busy={busy}
        onConfirm={restore}
        onCancel={() => setPending(null)}
      />
    </section>
  );
}
