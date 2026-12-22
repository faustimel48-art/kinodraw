import { useEffect, useState } from 'react';

interface T { id: number; text: string; undo?: () => void }
let show: (t: T) => void = () => {};
let seq = 0;
export const toast = (text: string, undo?: () => void) => show({ id: ++seq, text, undo });

export function ToastHost() {
  const [t, setT] = useState<T | null>(null);
  useEffect(() => { show = setT; }, []);
  useEffect(() => {
    if (!t) return;
    const h = setTimeout(() => setT(null), t.undo ? 6000 : 4000);
    return () => clearTimeout(h);
  }, [t]);
  // popover: liegt auch über geöffneten Dialogen
  return (
    <div className="toast-wrap" role="status" aria-live="polite" popover="manual" ref={(el) => { if (!el) return; if (el.matches(':popover-open')) el.hidePopover(); if (t) el.showPopover(); }}>
      {t && <div className="toast"><span>{t.text}</span>{t.undo && <button onClick={() => { t.undo!(); setT(null); }}>Rückgängig</button>}</div>}
    </div>
  );
}
