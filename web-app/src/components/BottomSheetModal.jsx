import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';

const EASE = [0.16, 1, 0.3, 1];

export default function BottomSheetModal({ open: openProp, isOpen, onClose, title, subtitle, children, footer }) {
  const open = openProp ?? isOpen;
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === 'Escape' && onClose?.();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {open ? (
        <div className="fixed inset-0 z-[9995] flex items-end sm:items-center justify-center sm:p-6">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18, ease: EASE }}
            onClick={onClose}
            className="fixed inset-0 bg-[#0C1B33]/40 backdrop-blur-[2px]"
          />
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 24 }}
            transition={{ duration: 0.2, ease: EASE }}
            className="relative z-10 w-full sm:max-w-lg bg-surface-card border border-black/10 rounded-t-[1.5rem] sm:rounded-[1.75rem] p-5 sm:p-7 max-h-[88dvh] flex flex-col"
          >
            <div className="w-10 h-1 rounded-full bg-black/15 mx-auto mb-3 sm:hidden shrink-0" />
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-black/10">
              <div className="min-w-0">
                <h3 className="text-lg font-bold tracking-tight text-brand-dark">{title}</h3>
                {subtitle ? (
                  <p className="font-mono text-[11px] uppercase tracking-wider text-brand-dark/50 mt-0.5">
                    {subtitle}
                  </p>
                ) : null}
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="w-8 h-8 rounded-full bg-surface-tint border border-black/10 flex items-center justify-center text-brand-dark shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto py-4">{children}</div>
            {footer ? (
              <div className="pt-3 border-t border-black/10 grid grid-cols-2 sm:flex sm:flex-wrap sm:justify-end gap-2">
                {footer}
              </div>
            ) : null}
          </motion.div>
        </div>
      ) : null}
    </AnimatePresence>,
    document.body
  );
}
