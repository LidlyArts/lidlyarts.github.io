import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { PAGE_TITLES } from './data/constants';
import { AuthProvider } from './context/AuthContext';
import { DialogProvider } from './context/DialogContext';
import { HelperProvider } from './context/HelperContext';
import { SiteDataProvider, useSiteData } from './context/SiteDataContext';
import { PAGE_PATHS, pageIdFromPath } from './lib/routes';
import { LoadingBar } from './components/common/LoadingBar';
import { Footer } from './components/layout/Footer';
import { MobileMenu } from './components/layout/MobileMenu';
import { Navbar } from './components/layout/Navbar';
import { CommissionsClosedModal } from './components/modals/CommissionsClosedModal';
import { PrivacyModal } from './components/modals/PrivacyModal';
import { AuntiePopup } from './components/widgets/AuntiePopup';
import { HelperWidget } from './components/widgets/HelperWidget';
import { MailWidget } from './components/widgets/MailWidget';
import { MusicWidget } from './components/widgets/MusicWidget';
import { HomePage } from './pages/HomePage';
import type { PageId } from './types';

const CommissionsPage = lazy(() =>
  import('./pages/CommissionsPage').then((m) => ({ default: m.CommissionsPage }))
);
const CommissionsStatusPage = lazy(() =>
  import('./pages/CommissionsStatusPage').then((m) => ({ default: m.CommissionsStatusPage }))
);
const CommissionsFaqPage = lazy(() =>
  import('./pages/CommissionsFaqPage').then((m) => ({ default: m.CommissionsFaqPage }))
);
const CommissionsPricingPage = lazy(() =>
  import('./pages/CommissionsPricingPage').then((m) => ({ default: m.CommissionsPricingPage }))
);
const CommissionsCalculatorPage = lazy(() =>
  import('./pages/CommissionsCalculatorPage').then((m) => ({ default: m.CommissionsCalculatorPage }))
);
const FunCornerPage = lazy(() =>
  import('./pages/FunCornerPage').then((m) => ({ default: m.FunCornerPage }))
);
const BlogPage = lazy(() =>
  import('./pages/BlogPage').then((m) => ({ default: m.BlogPage }))
);
const OcsPage = lazy(() =>
  import('./pages/OcsPage').then((m) => ({ default: m.OcsPage }))
);
const ArchivePage = lazy(() =>
  import('./pages/ArchivePage').then((m) => ({ default: m.ArchivePage }))
);
const ArchiveVideosPage = lazy(() =>
  import('./pages/ArchiveVideosPage').then((m) => ({ default: m.ArchiveVideosPage }))
);
const ArchiveArtPage = lazy(() =>
  import('./pages/ArchiveArtPage').then((m) => ({ default: m.ArchiveArtPage }))
);
const AdminPage = lazy(() =>
  import('./pages/AdminPage').then((m) => ({ default: m.AdminPage }))
);

function AppShell() {
  const { board, boardLoading, ensureBoardLoaded } = useSiteData();
  const location = useLocation();
  const routerNavigate = useNavigate();

  const activePage = pageIdFromPath(location.pathname);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [closedModalDismissedKey, setClosedModalDismissedKey] = useState<string | null>(null);
  const commissionsClosedOpen =
    activePage === 'commissions-status' &&
    !boardLoading &&
    !board.commissionsOpen &&
    closedModalDismissedKey !== location.key;

  const mainRef = useRef<HTMLElement>(null);
  const didInitialMountRef = useRef(false);

  const navigate = useCallback(
    (page: PageId) => {
      routerNavigate(PAGE_PATHS[page]);
    },
    [routerNavigate]
  );

  useEffect(() => {
    document.title = PAGE_TITLES[activePage] || 'Home';
    if (!didInitialMountRef.current) {
      didInitialMountRef.current = true;
      return;
    }
    const heading = mainRef.current?.querySelector<HTMLElement>('h1, h2');
    if (heading) {
      if (!heading.hasAttribute('tabindex')) {
        heading.setAttribute('tabindex', '-1');
      }
      heading.classList.add('route-heading-focus');
      heading.focus({ preventScroll: true });
    }
  }, [activePage]);

  useEffect(() => {
    if (activePage === 'commissions-status') {
      ensureBoardLoaded();
    }
  }, [activePage, ensureBoardLoaded]);

  const handleLuckyPick = useCallback(
    (type: 'video' | 'artwork', id: number) => {
      if (type === 'video') {
        routerNavigate(`${PAGE_PATHS['archive-videos']}?video=${id}`);
      } else {
        routerNavigate(`${PAGE_PATHS['archive-art']}?art=${id}`);
      }
    },
    [routerNavigate]
  );

  return (
    <>
      <div className="mock-frame">
        <a
          href="#mainContent"
          className="skip-link"
          onClick={(e) => {
            e.preventDefault();
            mainRef.current?.focus();
          }}
        >
          Skip to main content
        </a>

        <Navbar
          activePage={activePage}
          onNavigate={navigate}
          mobileMenuOpen={mobileMenuOpen}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
        />

        <MobileMenu
          isOpen={mobileMenuOpen}
          onClose={() => setMobileMenuOpen(false)}
          onNavigate={navigate}
        />

        <CommissionsClosedModal
          isOpen={commissionsClosedOpen}
          onClose={() => setClosedModalDismissedKey(location.key)}
          onGoFunCorner={() => {
            navigate('funcorner');
            setMobileMenuOpen(false);
          }}
        />

        <main id="mainContent" ref={mainRef} tabIndex={-1}>
          <Suspense
            fallback={
              <div className="page active">
                <LoadingBar label="Loading page..." />
              </div>
            }
          >
            <Routes>
              <Route path="/" element={<HomePage isActive />} />
              <Route path="/commissions" element={<CommissionsPage isActive onNavigate={navigate} />} />
              <Route path="/commissions/status" element={<CommissionsStatusPage isActive onNavigate={navigate} />} />
              <Route path="/commissions/faq" element={<CommissionsFaqPage isActive onNavigate={navigate} />} />
              <Route path="/commissions/pricing" element={<CommissionsPricingPage isActive onNavigate={navigate} />} />
              <Route path="/commissions/calculator" element={<CommissionsCalculatorPage isActive onNavigate={navigate} />} />
              <Route path="/fun-corner" element={<FunCornerPage isActive />} />
              <Route path="/funcorner" element={<Navigate to="/fun-corner" replace />} />
              <Route path="/blog" element={<BlogPage isActive />} />
              <Route path="/ocs" element={<OcsPage isActive />} />
              <Route
                path="/archive"
                element={<ArchivePage isActive onNavigate={navigate} onLuckyPick={handleLuckyPick} />}
              />
              <Route
                path="/archive/videos"
                element={<ArchiveVideosPage isActive onNavigate={navigate} />}
              />
              <Route
                path="/archive/art"
                element={<ArchiveArtPage isActive onNavigate={navigate} />}
              />
              <Route path="/admin" element={<AdminPage isActive />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </main>

        <Footer onOpenPrivacy={() => setPrivacyOpen(true)} />
        <PrivacyModal isOpen={privacyOpen} onClose={() => setPrivacyOpen(false)} />
      </div>

      <HelperWidget />
      <AuntiePopup />
      <MailWidget activePage={activePage} />
      <MusicWidget />
    </>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <DialogProvider>
          <HelperProvider>
            <SiteDataProvider>
              <AppShell />
            </SiteDataProvider>
          </HelperProvider>
        </DialogProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
