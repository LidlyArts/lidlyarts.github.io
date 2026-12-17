import { useEffect, useState, type FormEvent } from 'react';
import {
  ADMIN_LOGIN_FAILS_KEY,
  ADMIN_LOGIN_MAX_ATTEMPTS,
  ADMIN_LOGIN_RICKROLL_URL,
  PASSWORD_TAUNTS,
  PRICE_COLOR_TYPES,
  PRICE_COVERAGES,
} from '../data/constants';
import { useAuth } from '../context/AuthContext';
import { useDialog } from '../context/DialogContext';
import { useSiteData } from '../context/SiteDataContext';
import { supabaseConfigured } from '../lib/supabase';
import type { PricingConfig, PricingStyleKey } from '../types';

const STYLE_KEYS: PricingStyleKey[] = ['ongezellig', 'own', 'pixel'];

export function AdminPage({ isActive }: { isActive: boolean }) {
  const { isAdminAuthed, signIn, signOut } = useAuth();
  const { showAlert } = useDialog();
  const { board, pricing, ensureBoardLoaded, ensurePricingLoaded, saveBoard, savePricing } =
    useSiteData();

  useEffect(() => {
    if (isAdminAuthed) {
      ensureBoardLoaded();
      ensurePricingLoaded();
    }
  }, [isAdminAuthed, ensureBoardLoaded, ensurePricingLoaded]);

  // Login form state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState(false);
  const [configWarning, setConfigWarning] = useState(false);
  const [loggingIn, setLoggingIn] = useState(false);

  // Board editor state
  const [editCurrent, setEditCurrent] = useState(board.current);
  const [editSlots, setEditSlots] = useState(String(board.slots));
  const [editCommissionsOpen, setEditCommissionsOpen] = useState(board.commissionsOpen);
  const [editAnnouncementTitle, setEditAnnouncementTitle] = useState(board.announcementTitle);
  const [editAnnouncementText, setEditAnnouncementText] = useState(board.announcementText);
  const [editAnnouncementEnabled, setEditAnnouncementEnabled] = useState(board.announcementEnabled);
  const [editBacklog, setEditBacklog] = useState<string[]>(board.backlog);
  const [saveBoardLabel, setSaveBoardLabel] = useState('Save changes');

  // Pricing editor state
  const [editPricing, setEditPricing] = useState<PricingConfig>(() => structuredClone(pricing));
  const [savePricingLabel, setSavePricingLabel] = useState('Save pricing');

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      setEditCurrent(board.current);
      setEditSlots(String(board.slots));
      setEditCommissionsOpen(board.commissionsOpen);
      setEditAnnouncementTitle(board.announcementTitle);
      setEditAnnouncementText(board.announcementText);
      setEditAnnouncementEnabled(board.announcementEnabled);
      setEditBacklog(board.backlog.slice());
    });
    return () => {
      cancelled = true;
    };
  }, [board]);

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) setEditPricing(structuredClone(pricing));
    });
    return () => {
      cancelled = true;
    };
  }, [pricing]);

  const tauntMatch = PASSWORD_TAUNTS.find((t) => t.value === password) || null;

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabaseConfigured) {
      setConfigWarning(true);
      return;
    }
    setConfigWarning(false);

    if (!email.trim() || !password) {
      setLoginError(true);
      return;
    }

    setLoggingIn(true);
    const { error } = await signIn(email.trim(), password);
    setLoggingIn(false);

    if (error) {
      const fails = parseInt(localStorage.getItem(ADMIN_LOGIN_FAILS_KEY) || '0', 10) + 1;
      if (fails >= ADMIN_LOGIN_MAX_ATTEMPTS) {
        localStorage.removeItem(ADMIN_LOGIN_FAILS_KEY);
        window.location.href = ADMIN_LOGIN_RICKROLL_URL;
        return;
      }
      localStorage.setItem(ADMIN_LOGIN_FAILS_KEY, String(fails));
      setLoginError(true);
      return;
    }

    localStorage.removeItem(ADMIN_LOGIN_FAILS_KEY);
    setLoginError(false);
    setPassword('');
  };

  const handleLogout = async () => {
    await signOut();
    setPassword('');
  };

  const handleSaveBoard = async () => {
    if (editBacklog.some((item) => item.trim() === '')) {
      await showAlert(
        'One of the backlog items is empty — fill it in or remove that row before saving, auntie!!!'
      );
      return;
    }
    setSaveBoardLabel('Saving...');
    const ok = await saveBoard({
      current: editCurrent,
      slots: parseInt(editSlots, 10) || 0,
      commissionsOpen: editCommissionsOpen,
      announcementTitle: editAnnouncementTitle.trim(),
      announcementText: editAnnouncementText.trim(),
      announcementEnabled: editAnnouncementEnabled,
      backlog: editBacklog.slice(),
    });
    if (!ok) {
      setSaveBoardLabel('Save failed');
      window.setTimeout(() => setSaveBoardLabel('Save changes'), 1500);
      return;
    }
    setSaveBoardLabel('Saved');
    window.setTimeout(() => setSaveBoardLabel('Save changes'), 1200);
  };

  const handleSavePricing = async () => {
    setSavePricingLabel('Saving...');
    const ok = await savePricing(editPricing);
    if (!ok) {
      setSavePricingLabel('Save failed');
      window.setTimeout(() => setSavePricingLabel('Save pricing'), 1500);
      return;
    }
    setSavePricingLabel('Saved');
    window.setTimeout(() => setSavePricingLabel('Save pricing'), 1200);
  };

  return (
    <div className={`page${isActive ? ' active' : ''}`} id="page-admin">
      {!isAdminAuthed ? (
        <div id="adminLoggedOut">
          <h1 className="hero-title" style={{ fontSize: 52 }}>
            Admin login
          </h1>
          <form className="admin-card" onSubmit={handleLogin}>
            <label className="field-label" htmlFor="adminEmail">
              email
            </label>
            <input
              type="email"
              id="adminEmail"
              autoComplete="username"
              placeholder="admin@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />

            <label className="field-label" htmlFor="adminPassword" style={{ marginTop: 14 }}>
              password
            </label>
            <input
              type="password"
              id="adminPassword"
              autoComplete="current-password"
              placeholder="try: sketch123"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            {loginError && (
              <p className="error-text" id="loginError" style={{ display: 'block' }}>
                Wrong password. Try again.
              </p>
            )}
            <button
              type="submit"
              className="btn btn-primary"
              id="loginBtn"
              disabled={loggingIn}
            >
              {loggingIn ? 'Logging in...' : 'Log in'}
            </button>
            {tauntMatch && (
              <p className="login-note" id="passwordEasterEgg" style={{ display: 'block' }}>
                {tauntMatch.link ? (
                  <>
                    Hey, the password is{' '}
                    <a
                      href={ADMIN_LOGIN_RICKROLL_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      here
                    </a>{' '}
                    buddy.
                  </>
                ) : (
                  tauntMatch.message
                )}
              </p>
            )}
            {configWarning && (
              <p
                className="login-note"
                id="configWarning"
                style={{ display: 'block', background: 'var(--danger)', color: '#fff' }}
              >
                Supabase isn&apos;t configured yet go do that you twat
              </p>
            )}
          </form>
        </div>
      ) : (
        <div id="adminLoggedIn" style={{ display: 'block' }}>
          <div className="admin-header">
            <h1 className="hero-title" style={{ fontSize: 52, margin: 0 }}>
              Edit commission board
            </h1>
            <button type="button" className="btn btn-ghost" id="logoutBtn" onClick={handleLogout}>
              Log out
            </button>
          </div>
          <div className="admin-card">
            <label className="field-label" htmlFor="editCurrent">
              currently working on
            </label>
            <input
              type="text"
              id="editCurrent"
              value={editCurrent}
              onChange={(e) => setEditCurrent(e.target.value)}
            />

            <label className="field-label" htmlFor="editSlots">
              open slots
            </label>
            <input
              type="number"
              id="editSlots"
              min={0}
              max={20}
              value={editSlots}
              onChange={(e) => setEditSlots(e.target.value)}
            />

            <label className="pin-checkbox" style={{ marginBottom: 16 }}>
              <input
                type="checkbox"
                id="editCommissionsOpen"
                checked={editCommissionsOpen}
                onChange={(e) => setEditCommissionsOpen(e.target.checked)}
              />{' '}
              Commissions open (uncheck to show the closed popup on the Commissions page)
            </label>

            <label className="field-label" htmlFor="editAnnouncementTitle">
              announcement title (optional)
            </label>
            <input
              type="text"
              id="editAnnouncementTitle"
              placeholder="e.g. Delays"
              value={editAnnouncementTitle}
              onChange={(e) => setEditAnnouncementTitle(e.target.value)}
            />
            <label className="field-label" htmlFor="editAnnouncementText" style={{ marginTop: 14 }}>
              announcement message
            </label>
            <textarea
              id="editAnnouncementText"
              rows={3}
              placeholder="e.g. Running a bit behind this week due to travel!"
              value={editAnnouncementText}
              onChange={(e) => setEditAnnouncementText(e.target.value)}
            />
            <label className="pin-checkbox" style={{ marginBottom: 16 }}>
              <input
                type="checkbox"
                id="editAnnouncementEnabled"
                checked={editAnnouncementEnabled}
                onChange={(e) => setEditAnnouncementEnabled(e.target.checked)}
              />{' '}
              Show this announcement (a mail icon appears on the Commissions page, opening it like an email)
            </label>

            <label className="field-label" id="backlogEditorLabel">
              backlog
            </label>
            <div id="backlogEditor" role="group" aria-labelledby="backlogEditorLabel">
              {editBacklog.map((item, i) => (
                <div key={i} className="backlog-row">
                  <input
                    type="text"
                    value={item}
                    onChange={(e) =>
                      setEditBacklog((prev) =>
                        prev.map((row, idx) => (idx === i ? e.target.value : row))
                      )
                    }
                  />
                  <button
                    type="button"
                    className="btn btn-danger"
                    onClick={() => setEditBacklog((prev) => prev.filter((_, idx) => idx !== i))}
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
            <button
              type="button"
              className="btn btn-ghost"
              id="addBacklogBtn"
              style={{ marginBottom: 16 }}
              onClick={() => setEditBacklog((prev) => [...prev, 'New backlog item'])}
            >
              + Add backlog item
            </button>
            <br />
            <button
              type="button"
              className="btn btn-primary"
              id="saveBtn"
              onClick={handleSaveBoard}
            >
              {saveBoardLabel}
            </button>
          </div>

          <div className="admin-header" style={{ marginTop: 32 }}>
            <h1 className="hero-title" style={{ fontSize: 36, margin: 0 }}>
              Edit commission pricing
            </h1>
          </div>
          <div className="admin-card" id="pricingAdminCard">
            {STYLE_KEYS.map((styleKey) => {
              const style = editPricing[styleKey];
              return (
                <div key={styleKey}>
                  <p className="price-admin-style-label">{style.label}</p>
                  {PRICE_COLOR_TYPES.map((ct) => (
                    <div key={ct.key}>
                      <p className="field-label" style={{ marginTop: 14 }}>
                        {ct.label}
                      </p>
                      <div className="price-admin-row">
                        {PRICE_COVERAGES.map((cov) => (
                          <label key={cov.key} className="price-admin-field">
                            {cov.label}
                            <input
                              type="number"
                              min={0}
                              step="0.01"
                              value={style[ct.key][cov.key]}
                              onChange={(e) => {
                                const val = parseFloat(e.target.value) || 0;
                                setEditPricing((prev) => ({
                                  ...prev,
                                  [styleKey]: {
                                    ...prev[styleKey],
                                    [ct.key]: {
                                      ...prev[styleKey][ct.key],
                                      [cov.key]: val,
                                    },
                                  },
                                }));
                              }}
                            />
                          </label>
                        ))}
                      </div>
                    </div>
                  ))}
                  <p className="field-label" style={{ marginTop: 14 }}>
                    Extra details (full color only)
                  </p>
                  <div className="price-admin-row">
                    <label className="price-admin-field">
                      Simple background
                      <input
                        type="number"
                        min={0}
                        step="0.01"
                        value={style.simpleBg}
                        onChange={(e) => {
                          const val = parseFloat(e.target.value) || 0;
                          setEditPricing((prev) => ({
                            ...prev,
                            [styleKey]: { ...prev[styleKey], simpleBg: val },
                          }));
                        }}
                      />
                    </label>
                    <label className="price-admin-field">
                      Complex background
                      <input
                        type="number"
                        min={0}
                        step="0.01"
                        value={style.complexBg}
                        onChange={(e) => {
                          const val = parseFloat(e.target.value) || 0;
                          setEditPricing((prev) => ({
                            ...prev,
                            [styleKey]: { ...prev[styleKey], complexBg: val },
                          }));
                        }}
                      />
                    </label>
                  </div>
                </div>
              );
            })}
            <button
              type="button"
              className="btn btn-primary"
              id="savePricingBtn"
              style={{ marginTop: 20 }}
              onClick={handleSavePricing}
            >
              {savePricingLabel}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
