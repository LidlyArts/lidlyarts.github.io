import { useRef, useState } from 'react';
import { useSiteData } from '../../context/SiteDataContext';
import { useBodyScrollLock } from '../../hooks/useBodyScrollLock';
import { useFocusTrap } from '../../hooks/useFocusTrap';
import { assetUrl } from '../../lib/format';
import type { PageId } from '../../types';

export function MailWidget({ activePage }: { activePage: PageId }) {
  const { board } = useSiteData();
  const [modalOpen, setModalOpen] = useState(false);
  const overlayRef = useRef<HTMLDivElement>(null);

  useBodyScrollLock(modalOpen);
  useFocusTrap(overlayRef, modalOpen, () => setModalOpen(false));

  const hasAnnouncement =
    activePage === 'commissions-status' && board.announcementEnabled && !!board.announcementText;

  return (
    <>
      <button
        type="button"
        className="mail-notify-btn"
        id="mailNotifyBtn"
        aria-label="Read announcement from LidlyArts"
        style={{ display: hasAnnouncement ? 'block' : 'none' }}
        onClick={() => setModalOpen(true)}
      >
        <img src={assetUrl('mail.png')} alt="" />
      </button>

      <div
        ref={overlayRef}
        className={`art-modal-overlay${modalOpen ? ' open' : ''}`}
        id="mailModalOverlay"
        role="dialog"
        aria-modal="true"
        aria-labelledby="mailModalSubject"
        tabIndex={-1}
        onClick={(e) => {
          if (e.target === e.currentTarget) setModalOpen(false);
        }}
      >
        <div className="art-modal mail-modal">
          <button
            type="button"
            className="art-modal-close"
            id="mailModalClose"
            aria-label="Close"
            onClick={() => setModalOpen(false)}
          >
            &times;
          </button>
          <div className="art-modal-body">
            <div className="mail-modal-header">
              <p className="art-modal-meta">From: lidlyarts@dutch.com</p>
              <p className="art-modal-meta">To: YouTheReader@gmail.com</p>
              <h2 className="art-modal-title" id="mailModalSubject">
                {board.announcementTitle}
              </h2>
            </div>
            <p className="art-modal-text" id="mailModalBody">
              {board.announcementText}
            </p>
            <p className="art-modal-text mail-modal-signoff">
              All the best,
              <br />
              LidlyArts
            </p>
          </div>
        </div>
      </div>
    </>
  );
}
