import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { CheckCircle2, Info, X, XCircle } from 'lucide-react';

import { subscribeToasts, toast } from '../../lib/toast.js';

const ICONS = {
  success: CheckCircle2,
  error: XCircle,
  info: Info,
};

// Renders the toast stack through a portal so it always floats above
// modals and page transforms.
export function Toaster() {
  const { t } = useTranslation();
  const [items, setItems] = useState([]);

  useEffect(() => subscribeToasts(setItems), []);

  return createPortal(
    <div className="toaster" role="status" aria-live="polite">
      <AnimatePresence initial={false}>
        {items.map((item) => {
          const Icon = ICONS[item.variant] ?? Info;
          return (
            <motion.div
              key={item.id}
              className={`toast toast--${item.variant}`}
              initial={{ opacity: 0, y: 14, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, x: 28 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            >
              <span className="toast__icon">
                <Icon size={16} strokeWidth={1.9} />
              </span>
              <p className="toast__message">{item.message}</p>
              <button
                type="button"
                className="icon-btn icon-btn--bare"
                onClick={() => toast.dismiss(item.id)}
                aria-label={t('common.close')}
              >
                <X size={14} strokeWidth={1.8} />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>,
    document.body,
  );
}
