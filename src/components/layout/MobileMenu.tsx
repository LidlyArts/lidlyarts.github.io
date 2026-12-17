import { useRef } from 'react';
import { useBodyScrollLock } from '../../hooks/useBodyScrollLock';
import { useFocusTrap } from '../../hooks/useFocusTrap';
import type { PageId } from '../../types';
import { KofiIcon, XIcon } from '../common/Icons';

interface MobileMenuProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigate: (page: PageId) => void;
}

export function MobileMenu({ isOpen, onClose, onNavigate }: MobileMenuProps) {
  const menuRef = useRef<HTMLDivElement>(null);
  useBodyScrollLock(isOpen);
  useFocusTrap(menuRef, isOpen, onClose);

  const handleNav = (page: PageId) => {
    onNavigate(page);
    onClose();
  };

  return (
    <div
      ref={menuRef}
      className={`mobile-menu${isOpen ? ' open' : ''}`}
      id="mobileMenu"
      role="dialog"
      aria-modal="true"
      aria-label="Menu"
      tabIndex={-1}
    >
      <button
        type="button"
        className="mobile-menu-close"
        id="mobileMenuClose"
        aria-label="Close menu"
        onClick={onClose}
      >
        &times;
      </button>
      <div className="mobile-menu-list">
        <button type="button" className="mobile-menu-link mobile-menu-link-a" onClick={() => handleNav('home')}>
          Home
        </button>
        <button type="button" className="mobile-menu-link mobile-menu-link-b" onClick={() => handleNav('commissions')}>
          Commissions
        </button>
        <div className="mobile-menu-divider" />
        <button type="button" className="mobile-menu-link mobile-menu-link-c" onClick={() => handleNav('funcorner')}>
          Fun corner
        </button>
        <button type="button" className="mobile-menu-link mobile-menu-link-d" onClick={() => handleNav('blog')}>
          Blog
        </button>
        <button type="button" className="mobile-menu-link mobile-menu-link-e" onClick={() => handleNav('ocs')}>
          OC&apos;s
        </button>
        <button type="button" className="mobile-menu-link mobile-menu-link-g" onClick={() => handleNav('archive')}>
          Archive
        </button>
        <button type="button" className="mobile-menu-link mobile-menu-link-f" onClick={() => handleNav('admin')}>
          Admin login
        </button>
        <div className="mobile-menu-social">
          <a
            className="mobile-menu-icon"
            href="https://x.com/LidlyArts"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Visit on X"
          >
            <XIcon size={20} />
          </a>
          <a
            className="mobile-menu-icon mobile-menu-icon-kofi"
            href="https://ko-fi.com/lidly_arts"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Support on Ko-fi"
          >
            <KofiIcon size={20} />
          </a>
        </div>
      </div>
    </div>
  );
}
