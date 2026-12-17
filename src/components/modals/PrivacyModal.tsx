import { useRef } from 'react';
import { useBodyScrollLock } from '../../hooks/useBodyScrollLock';
import { useFocusTrap } from '../../hooks/useFocusTrap';

interface PrivacyModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function PrivacyModal({ isOpen, onClose }: PrivacyModalProps) {
  const overlayRef = useRef<HTMLDivElement>(null);
  useBodyScrollLock(isOpen);
  useFocusTrap(overlayRef, isOpen, onClose);

  return (
    <div
      ref={overlayRef}
      className={`art-modal-overlay${isOpen ? ' open' : ''}`}
      id="privacyModalOverlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="privacyModalTitle"
      tabIndex={-1}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="art-modal">
        <button
          type="button"
          className="art-modal-close"
          id="privacyModalClose"
          aria-label="Close"
          onClick={onClose}
        >
          &times;
        </button>
        <div className="art-modal-body">
          <h2 className="art-modal-title" id="privacyModalTitle">
            Privacy Policy
          </h2>
          <p className="art-modal-text">
            Yes, even this little site has a privacy policy... naja, what can one do?
          </p>
          <p className="art-modal-text">
            We process IP addresses and related technical information to protect our website, detect and prevent unauthorised access, abuse, and malicious activity, including repeated failed login attempts. This information may be temporarily retained for security purposes.
          </p>
          <p className="art-modal-text">
            We don&apos;t sell your data, run ad-tracking networks, or hand it off to third parties. No accounts are required to browse the site, and we don&apos;t collect personal information beyond what&apos;s needed to keep things running securely (like the technical details above) or what you choose to send us yourself, e.g. through a commission request or contact form.
          </p>
          <p className="art-modal-text">
            If you have any questions about this, feel free to reach out through one of the social links in the footer.
          </p>
        </div>
      </div>
    </div>
  );
}
