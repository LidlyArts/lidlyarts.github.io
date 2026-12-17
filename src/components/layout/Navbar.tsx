import { useEffect, useRef, useState } from 'react';
import type { PageId } from '../../types';
import { KofiIcon, XIcon } from '../common/Icons';

interface NavbarProps {
  activePage: PageId;
  onNavigate: (page: PageId) => void;
  mobileMenuOpen: boolean;
  onOpenMobileMenu: () => void;
}

const NAV_ITEMS: Array<{ id: PageId; label: string }> = [
  { id: 'home', label: 'Home' },
  { id: 'commissions', label: 'Commissions' },
  { id: 'funcorner', label: 'Fun corner' },
  { id: 'blog', label: 'Blog' },
  { id: 'ocs', label: "OC's" },
  { id: 'archive', label: 'Archive' },
  { id: 'admin', label: 'Admin login' },
];

export function Navbar({
  activePage,
  onNavigate,
  mobileMenuOpen,
  onOpenMobileMenu,
}: NavbarProps) {
  const navLinksRef = useRef<HTMLDivElement>(null);
  const [dragging, setDragging] = useState(false);
  const dragState = useRef({ isDown: false, dragged: false, startX: 0, startScrollLeft: 0 });

  useEffect(() => {
    const el = navLinksRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (el.scrollWidth <= el.clientWidth) return;
      e.preventDefault();
      el.scrollLeft += e.deltaY !== 0 ? e.deltaY : e.deltaX;
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  useEffect(() => {
    const onMouseMove = (e: MouseEvent) => {
      const ds = dragState.current;
      const el = navLinksRef.current;
      if (!ds.isDown || !el) return;
      const delta = e.pageX - ds.startX;
      if (Math.abs(delta) > 3) ds.dragged = true;
      el.scrollLeft = ds.startScrollLeft - delta;
    };
    const onMouseUp = () => {
      dragState.current.isDown = false;
      setDragging(false);
    };
    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('mouseup', onMouseUp);
    return () => {
      document.removeEventListener('mousemove', onMouseMove);
      document.removeEventListener('mouseup', onMouseUp);
    };
  }, []);

  const isNavItemActive = (itemId: PageId) => {
    if (itemId === activePage) return true;
    if (itemId === 'archive' && (activePage === 'archive-videos' || activePage === 'archive-art')) {
      return true;
    }
    if (
      itemId === 'commissions' &&
      (activePage === 'commissions-status' ||
        activePage === 'commissions-faq' ||
        activePage === 'commissions-pricing' ||
        activePage === 'commissions-calculator')
    ) {
      return true;
    }
    return false;
  };

  return (
    <nav className="nav" aria-label="Primary">
      <button
        type="button"
        className="nav-burger"
        id="navBurger"
        aria-label="Open menu"
        aria-expanded={mobileMenuOpen}
        onClick={onOpenMobileMenu}
      >
        <span className="nav-burger-label">Menu</span>
      </button>
      <div
        ref={navLinksRef}
        className={`nav-links${dragging ? ' nav-links-dragging' : ''}`}
        id="navLinks"
        onMouseDown={(e) => {
          const el = navLinksRef.current;
          if (!el) return;
          dragState.current = {
            isDown: true,
            dragged: false,
            startX: e.pageX,
            startScrollLeft: el.scrollLeft,
          };
          setDragging(true);
        }}
        onClickCapture={(e) => {
          if (dragState.current.dragged) {
            e.preventDefault();
            e.stopPropagation();
            dragState.current.dragged = false;
          }
        }}
      >
        {NAV_ITEMS.map((item) => {
          const active = isNavItemActive(item.id);
          return (
            <button
              key={item.id}
              type="button"
              data-page={item.id}
              className={active ? 'active' : undefined}
              aria-current={active ? 'page' : undefined}
              onClick={() => onNavigate(item.id)}
            >
              {item.label}
            </button>
          );
        })}
        <a
          className="nav-link"
          href="https://x.com/LidlyArts"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Visit on X"
        >
          <XIcon size={20} />
        </a>
        <a
          className="nav-link nav-link-kofi"
          href="https://ko-fi.com/lidly_arts"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Support on Ko-fi"
        >
          <KofiIcon size={20} />
        </a>
      </div>
    </nav>
  );
}
