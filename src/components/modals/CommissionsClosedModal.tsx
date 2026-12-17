import { useEffect, useRef } from 'react';
import { useBodyScrollLock } from '../../hooks/useBodyScrollLock';
import { useFocusTrap } from '../../hooks/useFocusTrap';
import { assetUrl } from '../../lib/format';

interface CommissionsClosedModalProps {
  isOpen: boolean;
  onClose: () => void;
  onGoFunCorner: () => void;
}

export function CommissionsClosedModal({
  isOpen,
  onClose,
  onGoFunCorner,
}: CommissionsClosedModalProps) {
  const overlayRef = useRef<HTMLDivElement>(null);
  useBodyScrollLock(isOpen);
  useFocusTrap(overlayRef, isOpen, onClose);

  useEffect(() => {
    if (!isOpen) return;
    const timer = window.setTimeout(() => {
      onClose();
      onGoFunCorner();
    }, 4000);
    return () => window.clearTimeout(timer);
  }, [isOpen, onClose, onGoFunCorner]);

  return (
    <div
      ref={overlayRef}
      className={`art-modal-overlay${isOpen ? ' open' : ''}`}
      id="commissionsClosedOverlay"
      role="dialog"
      aria-modal="true"
      aria-label="Commissions closed"
      tabIndex={-1}
    >
      <div className="commissions-closed-card">
        <img
          src={assetUrl('commissions-closed.png')}
          alt="Bibidi Babidi Bu, there's sadly no commission for you. Commissions are closed for the time being."
        />
        <div className="commissions-closed-actions">
          <button
            type="button"
            className="btn btn-primary"
            id="commissionsClosedFunCornerBtn"
            onClick={() => {
              onClose();
              onGoFunCorner();
            }}
          >
            Take me to the Fun Corner &rarr;
          </button>
        </div>
      </div>
    </div>
  );
}
