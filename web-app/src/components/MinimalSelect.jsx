import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, ChevronDown, X } from 'lucide-react';

const EASE = [0.16, 1, 0.3, 1];

export default function MinimalSelect({
  value,
  onChange,
  options = [],
  placeholder = 'Select',
  label = 'Choose Option',
  dark = false,
  className = '',
}) {
  const [open, setOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 640 : false
  );
  const [coords, setCoords] = useState({ top: 0, left: 0, width: 220, flipUp: false, maxHeight: 260 });
  const triggerRef = useRef(null);
  const popRef = useRef(null);

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 640);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    const onDown = (e) => {
      if (
        triggerRef.current?.contains(e.target) ||
        popRef.current?.contains(e.target)
      ) {
        return;
      }
      setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onDown);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onDown);
    };
  }, [open]);

  const computeCoords = () => {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const width = Math.min(Math.max(rect.width, 210), Math.min(340, window.innerWidth - 24));
    let left = rect.left;
    if (left + width > window.innerWidth - 12) {
      left = Math.max(12, window.innerWidth - width - 12);
    }
    const spaceBelow = window.innerHeight - rect.bottom - 12;
    const spaceAbove = rect.top - 12;
    const flipUp = spaceBelow < 200 && spaceAbove > spaceBelow;
    setCoords({
      left,
      width,
      flipUp,
      top: flipUp ? undefined : rect.bottom + 6,
      bottom: flipUp ? window.innerHeight - rect.top + 6 : undefined,
      maxHeight: Math.min(280, flipUp ? spaceAbove : spaceBelow),
    });
  };

  const handleToggle = () => {
    if (!open && !isMobile) computeCoords();
    setOpen((prev) => !prev);
  };

  const selected = options.find((o) => String(o.value) === String(value)) || options[0];

  return (
    <div className={`relative w-full min-w-0 ${className}`}>
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={handleToggle}
        className={`w-full min-h-[42px] flex items-center justify-between gap-2 px-4 py-2.5 rounded-2xl text-left text-xs font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent/35 ${
          dark
            ? 'bg-white/10 text-white border border-white/15 hover:border-white/30'
            : 'bg-surface-card text-brand-dark border border-black/10 hover:border-black/25 focus:border-brand-accent'
        }`}
      >
        <span className="flex items-center gap-2 flex-1 min-w-0">
          <span className="shrink-0 max-w-[68%] truncate">
            {selected ? selected.label : placeholder}
          </span>
          {selected?.meta ? (
            <span
              className={`flex-1 min-w-0 truncate font-mono text-[10.5px] ${
                dark ? 'text-white/60' : 'text-brand-dark/50'
              }`}
            >
              {selected.meta}
            </span>
          ) : null}
        </span>
        <ChevronDown
          className={`w-4 h-4 shrink-0 transition-transform duration-150 ${
            open ? 'rotate-180' : ''
          } ${dark ? 'text-white/70' : 'text-brand-dark/55'}`}
        />
      </button>

      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {open && isMobile ? (
              <div className="fixed inset-0 z-[9999] flex items-end">
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.18, ease: EASE }}
                  onClick={() => setOpen(false)}
                  className="fixed inset-0 bg-[#0C1B33]/40 backdrop-blur-[2px]"
                />
                <motion.div
                  ref={popRef}
                  role="listbox"
                  initial={{ y: 24, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  exit={{ y: 24, opacity: 0 }}
                  transition={{ duration: 0.2, ease: EASE }}
                  className="relative w-full bg-surface-card border-t border-black/10 rounded-t-[1.5rem] px-4 pt-2.5 pb-[max(1.25rem,env(safe-area-inset-bottom))] max-h-[75dvh] flex flex-col z-10"
                >
                  <div className="w-10 h-1 rounded-full bg-black/15 mx-auto mb-3 shrink-0" />
                  <div className="flex items-center justify-between pb-3 mb-2 border-b border-black/10">
                    <span className="text-sm font-bold text-brand-dark">{label}</span>
                    <button
                      type="button"
                      onClick={() => setOpen(false)}
                      className="w-8 h-8 rounded-full bg-surface-tint border border-black/10 flex items-center justify-center text-brand-dark"
                      aria-label="Close"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="overflow-y-auto space-y-1">
                    {options.map((opt) => {
                      const isSel = String(opt.value) === String(value);
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => {
                            onChange?.(opt.value);
                            setOpen(false);
                          }}
                          className={`w-full flex items-center justify-between gap-3 px-3.5 py-3 rounded-xl text-left transition-colors ${
                            isSel
                              ? 'bg-accent-soft text-brand-accent'
                              : 'hover:bg-surface-tint text-brand-dark'
                          }`}
                        >
                          <span className="min-w-0">
                            <span className="block text-sm font-semibold truncate">{opt.label}</span>
                            {opt.meta ? (
                              <span className="block font-mono text-[10.5px] uppercase tracking-wider text-brand-dark/50">
                                {opt.meta}
                              </span>
                            ) : null}
                          </span>
                          {isSel ? <Check className="w-4 h-4 shrink-0 text-brand-accent" /> : null}
                        </button>
                      );
                    })}
                  </div>
                </motion.div>
              </div>
            ) : null}

            {open && !isMobile ? (
              <motion.div
                ref={popRef}
                role="listbox"
                initial={{ opacity: 0, y: coords.flipUp ? 6 : -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: coords.flipUp ? 6 : -6 }}
                transition={{ duration: 0.14, ease: EASE }}
                style={{
                  position: 'fixed',
                  left: coords.left,
                  top: coords.top,
                  bottom: coords.bottom,
                  width: coords.width,
                  maxHeight: coords.maxHeight,
                }}
                className="z-[9999] bg-white/95 backdrop-blur-xl border border-black/10 rounded-2xl p-1.5 overflow-y-auto shadow-[0_18px_40px_-12px_rgba(5,5,5,0.16)]"
              >
                {options.map((opt) => {
                  const isSel = String(opt.value) === String(value);
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => {
                        onChange?.(opt.value);
                        setOpen(false);
                      }}
                      className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-left transition-colors ${
                        isSel
                          ? 'bg-accent-soft text-brand-accent'
                          : 'hover:bg-surface-tint text-brand-dark'
                      }`}
                    >
                      <span className="min-w-0">
                        <span className="block text-xs font-semibold truncate">{opt.label}</span>
                        {opt.meta ? (
                          <span className="block font-mono text-[10px] uppercase tracking-wider text-brand-dark/50">
                            {opt.meta}
                          </span>
                        ) : null}
                      </span>
                      {isSel ? <Check className="w-3.5 h-3.5 shrink-0 text-brand-accent" /> : null}
                    </button>
                  );
                })}
              </motion.div>
            ) : null}
          </AnimatePresence>,
          document.body
        )}
    </div>
  );
}
