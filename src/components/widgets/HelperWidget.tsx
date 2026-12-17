import { useEffect, useRef, useState } from 'react';
import { useHelper } from '../../context/HelperContext';
import { assetUrl } from '../../lib/format';
import { sanitizeMediaUrl } from '../../lib/sanitize';

export function HelperWidget() {
  const { isOpen, lines, speakerName, avatarSrc, sessionKey, closeHelper } = useHelper();
  const [completedLines, setCompletedLines] = useState<string[]>([]);
  const [typingLine, setTypingLine] = useState('');
  const textBoxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;

    let lineIdx = 0;
    let charIdx = 0;
    let typeInterval: number | null = null;
    let nextTimer: number | null = null;
    let cancelled = false;

    const startLine = () => {
      if (cancelled) return;
      const line = lines[lineIdx % lines.length] || '...';
      lineIdx += 1;
      charIdx = 0;
      setTypingLine('');

      typeInterval = window.setInterval(() => {
        if (cancelled) return;
        charIdx += 1;
        setTypingLine(line.slice(0, charIdx));
        if (charIdx >= line.length) {
          if (typeInterval !== null) {
            window.clearInterval(typeInterval);
            typeInterval = null;
          }
          setCompletedLines((prev) => [...prev, line]);
          setTypingLine('');
          nextTimer = window.setTimeout(startLine, 900);
        }
      }, 28);
    };

    queueMicrotask(() => {
      if (cancelled) return;
      setCompletedLines([]);
      setTypingLine('');
      startLine();
    });

    return () => {
      cancelled = true;
      if (typeInterval !== null) window.clearInterval(typeInterval);
      if (nextTimer !== null) window.clearTimeout(nextTimer);
    };
  }, [isOpen, lines, sessionKey]);

  useEffect(() => {
    if (textBoxRef.current) {
      textBoxRef.current.scrollTop = textBoxRef.current.scrollHeight;
    }
  }, [completedLines, typingLine]);

  const defaultAvatar = assetUrl('images/helper-mascot.png');
  const safeAvatar =
    sanitizeMediaUrl(avatarSrc, { allowDataImage: true, allowBlob: true }) || defaultAvatar;

  return (
    <div className={`helper-widget${isOpen ? ' visible' : ''}`} id="helperWidget">
      <div className="helper-bubble">
        {speakerName && (
          <p className="helper-bubble-name" id="helperName" style={{ display: 'block' }}>
            {speakerName} says:
          </p>
        )}
        <div className="helper-bubble-text" id="helperText" ref={textBoxRef}>
          {completedLines.map((line, i) => (
            <p key={i}>{line}</p>
          ))}
          {typingLine && <p>{typingLine}</p>}
        </div>
      </div>
      <img className="helper-char" id="helperCharImg" src={safeAvatar} alt="Helper mascot" />
      <button
        type="button"
        className="helper-close"
        id="helperClose"
        aria-label="Close helper"
        onClick={closeHelper}
      >
        &times;
      </button>
    </div>
  );
}
