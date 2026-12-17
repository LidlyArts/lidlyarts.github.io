import { useCallback, useEffect, useRef, useState } from 'react';
import { DOODLE_SWATCHES } from '../../data/constants';

type DoodleBrush = 'pencil' | 'marker' | 'spray' | 'neon' | 'rainbow' | 'pixelart' | 'eraser';

const DOODLE_STORAGE_KEY = 'lidlyarts_doodle_v1';

const BRUSHES: Array<{ id: DoodleBrush; label: string }> = [
  { id: 'pencil', label: 'Pencil' },
  { id: 'marker', label: 'Marker' },
  { id: 'spray', label: 'Spray' },
  { id: 'neon', label: 'Neon' },
  { id: 'rainbow', label: 'Rainbow' },
  { id: 'pixelart', label: 'Pixel Art' },
  { id: 'eraser', label: 'Eraser' },
];

export function DoodlePad() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawingRef = useRef(false);
  const rainbowHueRef = useRef(0);
  const undoStackRef = useRef<ImageData[]>([]);

  const [brush, setBrush] = useState<DoodleBrush>('pencil');
  const [color, setColor] = useState('#2B2620');
  const [size, setSize] = useState(6);

  const brushRef = useRef(brush);
  const colorRef = useRef(color);
  const sizeRef = useRef(size);

  useEffect(() => {
    brushRef.current = brush;
    colorRef.current = color;
    sizeRef.current = size;
  }, [brush, color, size]);

  const persistCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    try {
      localStorage.setItem(DOODLE_STORAGE_KEY, canvas.toDataURL('image/png'));
    } catch {
      // Ignore quota errors
    }
  }, []);

  const pushUndoSnapshot = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    try {
      undoStackRef.current.push(ctx.getImageData(0, 0, canvas.width, canvas.height));
      if (undoStackRef.current.length > 20) undoStackRef.current.shift();
    } catch {
      // Ignore
    }
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    try {
      const saved = localStorage.getItem(DOODLE_STORAGE_KEY);
      if (saved && saved.startsWith('data:image/png;base64,')) {
        const img = new Image();
        img.onload = () => {
          ctx.drawImage(img, 0, 0);
        };
        img.src = saved;
      }
    } catch {
      // Ignore
    }
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const getPos = (e: MouseEvent | TouchEvent) => {
      const rect = canvas.getBoundingClientRect();
      const pt = 'touches' in e ? e.touches[0] : e;
      return {
        x: (pt.clientX - rect.left) * (canvas.width / rect.width),
        y: (pt.clientY - rect.top) * (canvas.height / rect.height),
      };
    };

    const sprayDab = (pos: { x: number; y: number }) => {
      const sz = sizeRef.current;
      const count = Math.round(sz * 1.5);
      for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const r = Math.random() * sz;
        ctx.fillStyle = colorRef.current;
        ctx.globalAlpha = 0.35;
        ctx.beginPath();
        ctx.arc(pos.x + Math.cos(angle) * r, pos.y + Math.sin(angle) * r, 1.1, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };

    const pixelDab = (pos: { x: number; y: number }) => {
      const cell = Math.max(4, Math.round(sizeRef.current / 2) * 2);
      const gx = Math.floor(pos.x / cell) * cell;
      const gy = Math.floor(pos.y / cell) * cell;
      ctx.fillStyle = colorRef.current;
      ctx.fillRect(gx, gy, cell, cell);
    };

    const startDraw = (e: MouseEvent | TouchEvent) => {
      drawingRef.current = true;
      pushUndoSnapshot();
      const pos = getPos(e);
      ctx.beginPath();
      ctx.moveTo(pos.x, pos.y);
      if (brushRef.current === 'spray') sprayDab(pos);
      else if (brushRef.current === 'pixelart') pixelDab(pos);
      e.preventDefault();
    };

    const moveDraw = (e: MouseEvent | TouchEvent) => {
      if (!drawingRef.current) return;
      const pos = getPos(e);
      const b = brushRef.current;
      const sz = sizeRef.current;
      const col = colorRef.current;

      ctx.shadowBlur = 0;
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;

      if (b === 'spray') {
        sprayDab(pos);
        ctx.moveTo(pos.x, pos.y);
      } else if (b === 'pixelart') {
        pixelDab(pos);
        ctx.moveTo(pos.x, pos.y);
      } else if (b === 'eraser') {
        ctx.globalCompositeOperation = 'destination-out';
        ctx.lineWidth = sz * 1.6;
        ctx.lineTo(pos.x, pos.y);
        ctx.strokeStyle = 'rgba(0,0,0,1)';
        ctx.stroke();
      } else if (b === 'marker') {
        ctx.globalCompositeOperation = 'multiply';
        ctx.globalAlpha = 0.55;
        ctx.lineWidth = sz * 1.8;
        ctx.strokeStyle = col;
        ctx.lineTo(pos.x, pos.y);
        ctx.stroke();
      } else if (b === 'neon') {
        ctx.shadowBlur = sz;
        ctx.shadowColor = col;
        ctx.lineWidth = Math.max(2, sz * 0.4);
        ctx.strokeStyle = col;
        ctx.lineTo(pos.x, pos.y);
        ctx.stroke();
      } else if (b === 'rainbow') {
        rainbowHueRef.current = (rainbowHueRef.current + 4) % 360;
        ctx.lineWidth = sz;
        ctx.strokeStyle = `hsl(${rainbowHueRef.current}, 75%, 55%)`;
        ctx.lineTo(pos.x, pos.y);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(pos.x, pos.y);
      } else {
        ctx.lineWidth = sz;
        ctx.strokeStyle = col;
        ctx.lineTo(pos.x, pos.y);
        ctx.stroke();
      }
      e.preventDefault();
    };

    const endDraw = () => {
      if (drawingRef.current) {
        drawingRef.current = false;
        persistCanvas();
      }
      ctx.beginPath();
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      ctx.shadowBlur = 0;
    };

    canvas.addEventListener('mousedown', startDraw);
    canvas.addEventListener('mousemove', moveDraw);
    canvas.addEventListener('mouseup', endDraw);
    canvas.addEventListener('mouseleave', endDraw);
    canvas.addEventListener('touchstart', startDraw, { passive: false });
    canvas.addEventListener('touchmove', moveDraw, { passive: false });
    canvas.addEventListener('touchend', endDraw);

    return () => {
      canvas.removeEventListener('mousedown', startDraw);
      canvas.removeEventListener('mousemove', moveDraw);
      canvas.removeEventListener('mouseup', endDraw);
      canvas.removeEventListener('mouseleave', endDraw);
      canvas.removeEventListener('touchstart', startDraw);
      canvas.removeEventListener('touchmove', moveDraw);
      canvas.removeEventListener('touchend', endDraw);
    };
  }, [persistCanvas]);

  return (
    <>
      <h2 className="section-subheading">Doodle pad</h2>
      <p className="tagline" style={{ marginBottom: 20 }}>
        A little scratch space for visitors
      </p>
      <div className="brush-row" role="group" aria-label="Brush type">
        {BRUSHES.map((b) => (
          <button
            key={b.id}
            type="button"
            className={`brush-btn${brush === b.id ? ' selected' : ''}`}
            aria-pressed={brush === b.id}
            onClick={() => setBrush(b.id)}
          >
            {b.label}
          </button>
        ))}
      </div>
      <div className="doodle-toolbar">
        <div role="group" aria-label="Brush color" style={{ display: 'contents' }}>
          {DOODLE_SWATCHES.map(([hex, label]) => (
            <button
              key={hex}
              type="button"
              className={`swatch${color === hex ? ' selected' : ''}`}
              style={{ background: hex }}
              aria-label={label}
              aria-pressed={color === hex}
              onClick={() => setColor(hex)}
            />
          ))}
          <label className="custom-color-label" title="Custom brush color">
            <input
              type="color"
              aria-label="Custom brush color"
              value={color}
              onChange={(e) => setColor(e.target.value)}
            />
          </label>
        </div>
        <label style={{ fontSize: 13, color: 'var(--ink-light)' }}>
          brush size{' '}
          <input
            type="range"
            min={2}
            max={30}
            value={size}
            id="brushSize"
            onChange={(e) => setSize(parseInt(e.target.value, 10))}
          />
        </label>
        <button
          type="button"
          className="btn btn-ghost"
          id="undoDoodle"
          onClick={() => {
            const canvas = canvasRef.current;
            const ctx = canvas?.getContext('2d');
            if (!canvas || !ctx || undoStackRef.current.length === 0) return;
            const snap = undoStackRef.current.pop();
            if (snap) {
              ctx.putImageData(snap, 0, 0);
              persistCanvas();
            }
          }}
        >
          Undo
        </button>
        <button
          type="button"
          className="btn btn-ghost"
          id="clearDoodle"
          onClick={() => {
            const canvas = canvasRef.current;
            const ctx = canvas?.getContext('2d');
            if (!canvas || !ctx) return;
            pushUndoSnapshot();
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            try {
              localStorage.removeItem(DOODLE_STORAGE_KEY);
            } catch {
              // Ignore
            }
          }}
        >
          Clear
        </button>
        <button
          type="button"
          className="btn btn-primary"
          id="saveDoodle"
          onClick={() => {
            const canvas = canvasRef.current;
            if (!canvas) return;
            const link = document.createElement('a');
            link.download = 'doodle.png';
            link.href = canvas.toDataURL('image/png');
            link.click();
          }}
        >
          Save as PNG
        </button>
      </div>
      <canvas
        ref={canvasRef}
        id="doodleCanvas"
        width={720}
        height={420}
        aria-label="Doodle drawing canvas. Draw on it with a mouse or touchscreen using the tools above; there's no keyboard equivalent for freehand drawing itself."
      />
    </>
  );
}
