import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { X } from 'lucide-react';

// Rendered through a portal so motion transforms on page containers
// never trap position: fixed overlays.
export function Modal({ open, title, subtitle, onClose, footer, children, variant = 'drawer', size = 'md' }) {
  const { t } = useTranslation();

  useEffect(() => {
    if (!open) return undefined;

    const onKey = (event) => {
      if (event.key === 'Escape') onClose?.();
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  const isRtl = typeof document !== 'undefined' && document.documentElement.dir === 'rtl';
  const offset = variant === 'drawer' ? (isRtl ? -40 : 40) : 0;

  return createPortal(
    <AnimatePresence>
      {open ? (
        <div className={`modal modal--${variant}`}>
          <motion.div
            className="modal__scrim"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
          />
          <motion.div
            className={`modal__panel modal__panel--${size}`}
            role="dialog"
            aria-modal="true"
            aria-label={typeof title === 'string' ? title : undefined}
            initial={variant === 'drawer' ? { opacity: 0, x: offset } : { opacity: 0, y: 16 }}
            animate={variant === 'drawer' ? { opacity: 1, x: 0 } : { opacity: 1, y: 0 }}
            exit={variant === 'drawer' ? { opacity: 0, x: offset } : { opacity: 0, y: 12 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
          >
            <header className="modal__head">
              <div className="modal__head-text">
                <h2 className="modal__title">{title}</h2>
                {subtitle ? <p className="modal__subtitle">{subtitle}</p> : null}
              </div>
              <button type="button" className="icon-btn icon-btn--bare" onClick={onClose} aria-label={t('common.close')}>
                <X size={16} strokeWidth={1.8} />
              </button>
            </header>

            <div className="modal__body">{children}</div>

            {footer ? <footer className="modal__foot">{footer}</footer> : null}
          </motion.div>
        </div>
      ) : null}
    </AnimatePresence>,
    document.body,
  );
}
