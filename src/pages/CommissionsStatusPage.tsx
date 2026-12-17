import { useSiteData } from '../context/SiteDataContext';
import type { PageId } from '../types';
import { LoadingBar } from '../components/common/LoadingBar';

const ROTATIONS = ['rot-b', 'rot-c', 'rot-a'];

export function CommissionsStatusPage({
  isActive,
  onNavigate,
}: {
  isActive: boolean;
  onNavigate: (page: PageId) => void;
}) {
  const { board, boardLoading } = useSiteData();

  return (
    <div className={`page${isActive ? ' active' : ''}`} id="page-commissions-status">
      <button
        type="button"
        className="archive-back-link"
        onClick={() => onNavigate('commissions')}
      >
        &larr; Back to Commissions
      </button>
      <h1 className="hero-title" style={{ fontSize: 52 }}>
        Status
      </h1>
      <p className="tagline">
        Wanna know if I have any slots open? Curious to see what I&apos;m working on right now? Look no further, for this page provides you with all relevant information!
      </p>
      <div className="corkboard">
        <p className="section-label">Currently working on</p>
        <div className="pin-card rot-a">
          <div className="pin" />
          <span className="card-kicker">IN PROGRESS</span>
          <p id="publicCurrent">
            {boardLoading ? '' : board.current || 'Nothing in progress right now.'}
          </p>
        </div>

        <p className="section-label">Backlog</p>
        <div id="publicBacklog">
          {boardLoading ? (
            <LoadingBar label="Loading the commission board..." onDark />
          ) : board.backlog.length === 0 ? (
            <p className="empty-note">
              Backlog is empty, hurray!!! Open slots are ready to be filled up again...wait...
            </p>
          ) : (
            board.backlog.map((item, i) => (
              <div key={i} className={`pin-card ${ROTATIONS[i % ROTATIONS.length]}`}>
                <div className="pin" />
                <span className="card-kicker">QUEUE #{i + 1}</span>
                <p>{item}</p>
              </div>
            ))
          )}
        </div>

        <div className="slots-strip">
          <span className="num" id="publicSlots">
            {boardLoading ? '' : board.slots}
          </span>
          <span>open slots right now</span>
        </div>
        <p className="contact-note">
          Interested in a commission? Contact me on my various socials (preferrably Twitter/X), down below!
        </p>
      </div>
    </div>
  );
}
