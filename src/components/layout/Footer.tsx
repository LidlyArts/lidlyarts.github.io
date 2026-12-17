import { KofiIcon, XIcon } from '../common/Icons';

export function Footer({ onOpenPrivacy }: { onOpenPrivacy: () => void }) {
  const year = new Date().getFullYear();

  return (
    <footer className="site-footer">
      <div className="footer-social">
        <a
          href="https://www.youtube.com/@multilingualgeekcorner"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Visit on YouTube"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true">
            <rect x="2" y="5" width="20" height="14" rx="4" />
            <path d="M10 9.5l6 2.5-6 2.5z" fill="currentColor" stroke="none" />
          </svg>
        </a>
        <a
          href="https://x.com/LidlyArts"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Visit on X"
        >
          <XIcon size={18} />
        </a>
        <a
          href="https://www.instagram.com/lidlyartsv2/"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Visit on Instagram"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true">
            <rect x="2" y="2" width="20" height="20" rx="5" />
            <circle cx="12" cy="12" r="4.2" />
            <circle cx="17.3" cy="6.7" r="1.1" fill="currentColor" stroke="none" />
          </svg>
        </a>
        <a
          href="https://ko-fi.com/lidly_arts"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Support on Ko-fi"
        >
          <KofiIcon size={18} />
        </a>
        <a
          href="https://www.redbubble.com/de/people/Cinaede99/shop?asc=u"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Shop on Redbubble"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true">
            <path d="M6 8h12l-1 12a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2L6 8z" />
            <path d="M9 8V6a3 3 0 0 1 6 0v2" />
          </svg>
        </a>
        <a
          href="https://www.youtube.com/@lidlyp/videos"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Visit music channel on YouTube"
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M9 18V5l12-2v13" />
            <circle cx="6" cy="18" r="3" />
            <circle cx="18" cy="16" r="3" />
          </svg>
        </a>
        <a
          href="https://t.co/uoBcsSAehy"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Open on Google Drive"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true">
            <rect x="2" y="3" width="20" height="5" rx="1" />
            <path d="M4 8v11a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1V8" />
            <path d="M10 13h4" />
          </svg>
        </a>
      </div>
      <p className="footer-copy">
        &copy; <span id="footerYear">{year}</span> LidlyArts. All artwork and character designs remain the property of the artist, please don&apos;t repost without credit.
        <br />
        <br />
        Or do. I&apos;m kind of too old too care at this point.
      </p>
      <p className="footer-note">Website created by an anonymous friend who loves to refer to themselves as &quot;buitenlander&quot;.</p>
      <p className="footer-note">
        <a
          href="#"
          id="privacyPolicyLink"
          className="footer-link"
          onClick={(e) => {
            e.preventDefault();
            onOpenPrivacy();
          }}
        >
          Privacy Policy
        </a>
      </p>
    </footer>
  );
}
