import {
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useBodyScrollLock } from '../hooks/useBodyScrollLock';
import { useFocusTrap } from '../hooks/useFocusTrap';

interface DialogOptions {
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  showCancel?: boolean;
  danger?: boolean;
}

interface DialogContextValue {
  showAlert: (message: string) => Promise<void>;
  showConfirm: (message: string, confirmLabel?: string) => Promise<boolean>;
}

const DialogContext = createContext<DialogContextValue | null>(null);

export function DialogProvider({ children }: { children: ReactNode }) {
  const [opts, setOpts] = useState<DialogOptions | null>(null);
  const resolverRef = useRef<((val: boolean) => void) | null>(null);
  const overlayRef = useRef<HTMLDivElement>(null);

  const closeWith = useCallback((result: boolean) => {
    setOpts(null);
    const resolve = resolverRef.current;
    resolverRef.current = null;
    resolve?.(result);
  }, []);

  const showDialog = useCallback((options: DialogOptions): Promise<boolean> => {
    return new Promise((resolve) => {
      resolverRef.current = resolve;
      setOpts(options);
    });
  }, []);

  const showAlert = useCallback(
    async (message: string) => {
      await showDialog({ message, confirmLabel: 'OK', showCancel: false, danger: false });
    },
    [showDialog]
  );

  const showConfirm = useCallback(
    (message: string, confirmLabel = 'Delete') => {
      return showDialog({ message, confirmLabel, showCancel: true, danger: true });
    },
    [showDialog]
  );

  useBodyScrollLock(Boolean(opts));
  useFocusTrap(overlayRef, Boolean(opts), () => closeWith(false));

  return (
    <DialogContext.Provider value={{ showAlert, showConfirm }}>
      {children}
      <div
        ref={overlayRef}
        className={`dialog-overlay${opts ? ' open' : ''}`}
        id="dialogOverlay"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="dialogMessage"
        tabIndex={-1}
        onClick={(e) => {
          if (e.target === e.currentTarget) closeWith(false);
        }}
      >
        <div className="dialog-card">
          <p className="dialog-message" id="dialogMessage">
            {opts?.message || ''}
          </p>
          <div className="dialog-actions">
            {opts?.showCancel !== false && (
              <button
                type="button"
                className="btn btn-ghost"
                id="dialogCancelBtn"
                onClick={() => closeWith(false)}
              >
                {opts?.cancelLabel || 'Cancel'}
              </button>
            )}
            <button
              type="button"
              className={`btn ${opts?.danger ? 'btn-danger' : 'btn-primary'}`}
              id="dialogOkBtn"
              onClick={() => closeWith(true)}
            >
              {opts?.confirmLabel || 'OK'}
            </button>
          </div>
        </div>
      </div>
    </DialogContext.Provider>
  );
}

export function useDialog(): DialogContextValue {
  const ctx = useContext(DialogContext);
  if (!ctx) throw new Error('useDialog must be used inside DialogProvider');
  return ctx;
}
