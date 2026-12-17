import { useEffect, useRef, useState } from 'react';
import { AUNTIE_LINES, AUNTIE_TRIGGERS } from '../../data/constants';
import { assetUrl } from '../../lib/format';

export function AuntiePopup() {
  const [visible, setVisible] = useState(false);
  const [line, setLine] = useState('');
  const keyBufferRef = useRef('');
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      // Security: never record keystrokes typed into password fields
      if (e.target instanceof HTMLInputElement && e.target.type === 'password') {
        return;
      }
      if (e.key.length !== 1 || e.ctrlKey || e.metaKey || e.altKey) return;
      keyBufferRef.current = (keyBufferRef.current + e.key).toLowerCase().slice(-30);
      const triggered = AUNTIE_TRIGGERS.some((word) => keyBufferRef.current.includes(word));
      if (!triggered) return;

      keyBufferRef.current = '';
      setLine(AUNTIE_LINES[Math.floor(Math.random() * AUNTIE_LINES.length)]);
      setVisible(true);
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => {
        setVisible(false);
      }, 3000);
    };

    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  return (
    <div
      className={`auntie-popup${visible ? ' show' : ''}`}
      id="auntiePopup"
      aria-hidden={!visible}
    >
      <div className="auntie-bubble" id="auntieBubble">
        {line}
      </div>
      <img className="auntie-char" src={assetUrl('images/auntie-char.png')} alt="" />
    </div>
  );
}
