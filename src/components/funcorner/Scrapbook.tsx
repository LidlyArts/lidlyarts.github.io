import { useCallback, useEffect, useRef, useState } from 'react';
import { DOODLE_SWATCHES, SCRAP_FILTERS, SCRAPBOOK_FONTS } from '../../data/constants';
import { useDialog } from '../../context/DialogContext';
import { useBodyScrollLock } from '../../hooks/useBodyScrollLock';
import { useFocusTrap } from '../../hooks/useFocusTrap';
import { sanitizeHexColor, sanitizeMediaUrl } from '../../lib/sanitize';
import { isValidImageFile, resizeImageToDataUrl } from '../../lib/storage';

type ScrapBrush = 'pencil' | 'marker' | 'spray' | 'neon' | 'rainbow' | 'eraser';

const SCRAPBOOK_STORAGE_KEY = 'lidlyarts_scrapbook_v1';

const SCRAP_BRUSHES: Array<{ id: ScrapBrush; label: string }> = [
  { id: 'pencil', label: 'Pencil' },
  { id: 'marker', label: 'Marker' },
  { id: 'spray', label: 'Spray' },
  { id: 'neon', label: 'Neon' },
  { id: 'rainbow', label: 'Rainbow' },
  { id: 'eraser', label: 'Eraser' },
];

interface ScrapItem {
  id: number;
  type: 'text' | 'image';
  left: number;
  top: number;
  width: number;
  height: number;
  rotation: number;
  zIndex: number;
  text?: string;
  fontFamily?: string;
  textColor?: string;
  src?: string;
  originalSrc?: string;
  filter?: string;
}

interface ScrapSnapshot {
  bgColor: string;
  items: ScrapItem[];
}

function wrapCanvasText(ctx2d: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (current && ctx2d.measureText(test).width > maxWidth) {
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function pixelateScrapImage(img: HTMLImageElement): string {
  const w = img.naturalWidth;
  const h = img.naturalHeight;
  const scale = Math.max(w, h) / 36;
  const smallW = Math.max(1, Math.round(w / scale));
  const smallH = Math.max(1, Math.round(h / scale));

  const small = document.createElement('canvas');
  small.width = smallW;
  small.height = smallH;
  small.getContext('2d')?.drawImage(img, 0, 0, smallW, smallH);

  const big = document.createElement('canvas');
  big.width = w;
  big.height = h;
  const bigCtx = big.getContext('2d');
  if (bigCtx) {
    bigCtx.imageSmoothingEnabled = false;
    bigCtx.drawImage(small, 0, 0, smallW, smallH, 0, 0, w, h);
  }
  return big.toDataURL('image/png');
}

function loadSavedScrapbook(): {
  bgColor: string;
  items: ScrapItem[];
  maxId: number;
  maxZ: number;
  drawData: string | null;
} {
  try {
    const raw = localStorage.getItem(SCRAPBOOK_STORAGE_KEY);
    if (!raw) {
      return { bgColor: '#faf6ec', items: [], maxId: 0, maxZ: 0, drawData: null };
    }
    const saved = JSON.parse(raw) as {
      bgColor?: string;
      items?: ScrapItem[];
      drawData?: string | null;
    };
    const bgColor =
      saved.bgColor && sanitizeHexColor(saved.bgColor) ? saved.bgColor : '#faf6ec';
    const cleanItems = Array.isArray(saved.items)
      ? saved.items.filter((it) => {
          if (it.type === 'image') {
            return Boolean(sanitizeMediaUrl(it.src, { allowDataImage: true }));
          }
          return it.type === 'text';
        })
      : [];
    let maxId = 0;
    let maxZ = 0;
    cleanItems.forEach((it) => {
      if (it.id > maxId) maxId = it.id;
      if (it.zIndex > maxZ) maxZ = it.zIndex;
    });
    const drawData =
      saved.drawData && saved.drawData.startsWith('data:image/png;base64,')
        ? saved.drawData
        : null;
    return { bgColor, items: cleanItems, maxId, maxZ, drawData };
  } catch {
    return { bgColor: '#faf6ec', items: [], maxId: 0, maxZ: 0, drawData: null };
  }
}

export function Scrapbook() {
  const { showAlert } = useDialog();
  const boardRef = useRef<HTMLDivElement>(null);
  const drawCanvasRef = useRef<HTMLCanvasElement>(null);
  const [savedInitial] = useState(() => loadSavedScrapbook());
  const nextIdRef = useRef(savedInitial.maxId + 1);
  const nextZRef = useRef(savedInitial.maxZ + 1);
  const didMountPersistRef = useRef(false);

  const [bgColor, setBgColor] = useState(savedInitial.bgColor);
  const [items, setItems] = useState<ScrapItem[]>(savedInitial.items);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [editingTextId, setEditingTextId] = useState<number | null>(null);
  const [drawMode, setDrawMode] = useState(false);

  const [brush, setBrush] = useState<ScrapBrush>('pencil');
  const [color, setColor] = useState('#2B2620');
  const [size, setSize] = useState(6);

  const undoRef = useRef<ScrapSnapshot[]>([]);
  const redoRef = useRef<ScrapSnapshot[]>([]);
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);

  const bgColorRef = useRef(bgColor);
  const itemsRef = useRef(items);
  const drawModeRef = useRef(drawMode);
  const brushRef = useRef(brush);
  const colorRef = useRef(color);
  const sizeRef = useRef(size);

  useEffect(() => {
    bgColorRef.current = bgColor;
    itemsRef.current = items;
    drawModeRef.current = drawMode;
    brushRef.current = brush;
    colorRef.current = color;
    sizeRef.current = size;
  }, [bgColor, items, drawMode, brush, color, size]);

  const drawingRef = useRef(false);
  const rainbowHueRef = useRef(0);

  const [cropOpen, setCropOpen] = useState(false);
  const cropOverlayRef = useRef<HTMLDivElement>(null);
  const cropImgRef = useRef<HTMLImageElement>(null);
  const [cropRect, setCropRect] = useState({ left: 20, top: 20, width: 160, height: 160 });

  const [scissorsOpen, setScissorsOpen] = useState(false);
  const scissorsOverlayRef = useRef<HTMLDivElement>(null);
  const scissorsImgRef = useRef<HTMLImageElement>(null);
  const scissorsCanvasRef = useRef<HTMLCanvasElement>(null);
  const scissorsPointsRef = useRef<Array<{ x: number; y: number }>>([]);
  const scissorsDrawingRef = useRef(false);

  useBodyScrollLock(cropOpen || scissorsOpen);
  useFocusTrap(cropOverlayRef, cropOpen, () => setCropOpen(false));
  useFocusTrap(scissorsOverlayRef, scissorsOpen, () => setScissorsOpen(false));

  const selectedItem = items.find((it) => it.id === selectedId) || null;

  const pushHistory = useCallback(() => {
    undoRef.current.push({
      bgColor: bgColorRef.current,
      items: structuredClone(itemsRef.current),
    });
    if (undoRef.current.length > 25) undoRef.current.shift();
    redoRef.current = [];
    setCanUndo(undoRef.current.length > 0);
    setCanRedo(false);
  }, []);

  const handleUndo = () => {
    const prev = undoRef.current.pop();
    if (!prev) return;
    redoRef.current.push({
      bgColor: bgColorRef.current,
      items: structuredClone(itemsRef.current),
    });
    setBgColor(prev.bgColor);
    setItems(prev.items);
    setSelectedId(null);
    setCanUndo(undoRef.current.length > 0);
    setCanRedo(redoRef.current.length > 0);
  };

  const handleRedo = () => {
    const next = redoRef.current.pop();
    if (!next) return;
    undoRef.current.push({
      bgColor: bgColorRef.current,
      items: structuredClone(itemsRef.current),
    });
    setBgColor(next.bgColor);
    setItems(next.items);
    setSelectedId(null);
    setCanUndo(undoRef.current.length > 0);
    setCanRedo(redoRef.current.length > 0);
  };

  const persistScrapbook = useCallback(() => {
    try {
      const drawData = drawCanvasRef.current?.toDataURL('image/png') || null;
      localStorage.setItem(
        SCRAPBOOK_STORAGE_KEY,
        JSON.stringify({
          bgColor: bgColorRef.current,
          items: itemsRef.current,
          drawData,
        })
      );
    } catch {
      // Ignore storage quota errors
    }
  }, []);

  // Restore saved drawing layer on mount
  useEffect(() => {
    if (!savedInitial.drawData) return;
    let cancelled = false;
    const canvas = drawCanvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (canvas && ctx) {
      const img = new Image();
      img.onload = () => {
        if (!cancelled) ctx.drawImage(img, 0, 0);
      };
      img.src = savedInitial.drawData;
    }
    return () => {
      cancelled = true;
    };
  }, [savedInitial.drawData]);

  useEffect(() => {
    if (!didMountPersistRef.current) {
      didMountPersistRef.current = true;
      return;
    }
    persistScrapbook();
  }, [bgColor, items, persistScrapbook]);

  useEffect(() => {
    const canvas = drawCanvasRef.current;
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

    const onStart = (e: MouseEvent | TouchEvent) => {
      if (!drawModeRef.current) return;
      drawingRef.current = true;
      const pos = getPos(e);
      ctx.beginPath();
      ctx.moveTo(pos.x, pos.y);
      if (brushRef.current === 'spray') sprayDab(pos);
      e.preventDefault();
    };

    const onMove = (e: MouseEvent | TouchEvent) => {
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

    const onEnd = () => {
      if (drawingRef.current) {
        drawingRef.current = false;
        persistScrapbook();
      }
      ctx.beginPath();
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      ctx.shadowBlur = 0;
    };

    canvas.addEventListener('mousedown', onStart);
    canvas.addEventListener('mousemove', onMove);
    canvas.addEventListener('mouseup', onEnd);
    canvas.addEventListener('mouseleave', onEnd);
    canvas.addEventListener('touchstart', onStart, { passive: false });
    canvas.addEventListener('touchmove', onMove, { passive: false });
    canvas.addEventListener('touchend', onEnd);

    return () => {
      canvas.removeEventListener('mousedown', onStart);
      canvas.removeEventListener('mousemove', onMove);
      canvas.removeEventListener('mouseup', onEnd);
      canvas.removeEventListener('mouseleave', endDrawFallback);
      canvas.removeEventListener('touchstart', onStart);
      canvas.removeEventListener('touchmove', onMove);
      canvas.removeEventListener('touchend', onEnd);
    };
    function endDrawFallback() {
      onEnd();
    }
  }, [persistScrapbook]);

  useEffect(() => {
    const canvas = scissorsCanvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const getPos = (e: MouseEvent | TouchEvent) => {
      const rect = canvas.getBoundingClientRect();
      const pt = 'touches' in e ? e.touches[0] : e;
      return { x: pt.clientX - rect.left, y: pt.clientY - rect.top };
    };

    const redraw = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const pts = scissorsPointsRef.current;
      if (pts.length < 2) return;
      ctx.strokeStyle = '#D6A947';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      pts.forEach((p) => ctx.lineTo(p.x, p.y));
      ctx.stroke();
    };

    const onStart = (e: MouseEvent | TouchEvent) => {
      scissorsDrawingRef.current = true;
      scissorsPointsRef.current = [getPos(e)];
      e.preventDefault();
    };
    const onMove = (e: MouseEvent | TouchEvent) => {
      if (!scissorsDrawingRef.current) return;
      scissorsPointsRef.current.push(getPos(e));
      redraw();
      e.preventDefault();
    };
    const onEnd = () => {
      scissorsDrawingRef.current = false;
    };

    canvas.addEventListener('mousedown', onStart);
    canvas.addEventListener('mousemove', onMove);
    canvas.addEventListener('mouseup', onEnd);
    canvas.addEventListener('mouseleave', onEnd);
    canvas.addEventListener('touchstart', onStart, { passive: false });
    canvas.addEventListener('touchmove', onMove, { passive: false });
    canvas.addEventListener('touchend', onEnd);

    return () => {
      canvas.removeEventListener('mousedown', onStart);
      canvas.removeEventListener('mousemove', onMove);
      canvas.removeEventListener('mouseup', onEnd);
      canvas.removeEventListener('mouseleave', onEnd);
      canvas.removeEventListener('touchstart', onStart);
      canvas.removeEventListener('touchmove', onMove);
      canvas.removeEventListener('touchend', onEnd);
    };
  }, [scissorsOpen]);

  const selectItem = (id: number) => {
    setSelectedId(id);
    setItems((prev) =>
      prev.map((it) => (it.id === id ? { ...it, zIndex: ++nextZRef.current } : it))
    );
  };

  const addText = () => {
    pushHistory();
    const id = nextIdRef.current++;
    const zIndex = ++nextZRef.current;
    setItems((prev) => [
      ...prev,
      {
        id,
        type: 'text',
        left: 60,
        top: 60,
        width: 200,
        height: 70,
        rotation: 0,
        zIndex,
        text: 'Type here!',
        fontFamily: SCRAPBOOK_FONTS[0][0],
        textColor: '#2B2620',
      },
    ]);
    setSelectedId(id);
    setEditingTextId(id);
  };

  const handlePhotoUpload = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    if (!isValidImageFile(file)) {
      await showAlert('Please choose a valid PNG, JPG, WebP, or GIF image (max 25MB).');
      return;
    }
    const dataUrl = await resizeImageToDataUrl(file, 900);
    if (!dataUrl) return;
    pushHistory();
    const id = nextIdRef.current++;
    const zIndex = ++nextZRef.current;
    setItems((prev) => [
      ...prev,
      {
        id,
        type: 'image',
        left: 80,
        top: 80,
        width: 220,
        height: 220,
        rotation: 0,
        zIndex,
        src: dataUrl,
        originalSrc: dataUrl,
        filter: 'none',
      },
    ]);
    setSelectedId(id);
  };

  const startDragItem = (item: ScrapItem, e: React.MouseEvent | React.TouchEvent) => {
    if ((e.target as Element).classList.contains('scrap-resize-handle')) return;
    if (drawMode || editingTextId === item.id) return;
    pushHistory();
    selectItem(item.id);
    const pt = 'touches' in e ? e.touches[0] : e;
    const startX = pt.clientX;
    const startY = pt.clientY;
    const startLeft = item.left;
    const startTop = item.top;

    const onMove = (ev: MouseEvent | TouchEvent) => {
      const p = 'touches' in ev ? ev.touches[0] : ev;
      setItems((prev) =>
        prev.map((it) =>
          it.id === item.id
            ? { ...it, left: startLeft + p.clientX - startX, top: startTop + p.clientY - startY }
            : it
        )
      );
      ev.preventDefault();
    };
    const onUp = () => {
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseup', onUp);
      document.removeEventListener('touchmove', onMove);
      document.removeEventListener('touchend', onUp);
    };

    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onUp);
    document.addEventListener('touchmove', onMove, { passive: false });
    document.addEventListener('touchend', onUp);
    e.preventDefault();
    e.stopPropagation();
  };

  const startResizeItem = (item: ScrapItem, e: React.MouseEvent | React.TouchEvent) => {
    pushHistory();
    const pt = 'touches' in e ? e.touches[0] : e;
    const startX = pt.clientX;
    const startY = pt.clientY;
    const startW = item.width;
    const startH = item.height;

    const onMove = (ev: MouseEvent | TouchEvent) => {
      const p = 'touches' in ev ? ev.touches[0] : ev;
      setItems((prev) =>
        prev.map((it) =>
          it.id === item.id
            ? {
                ...it,
                width: Math.max(20, startW + p.clientX - startX),
                height: Math.max(20, startH + p.clientY - startY),
              }
            : it
        )
      );
      ev.preventDefault();
    };
    const onUp = () => {
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseup', onUp);
      document.removeEventListener('touchmove', onMove);
      document.removeEventListener('touchend', onUp);
    };

    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onUp);
    document.addEventListener('touchmove', onMove, { passive: false });
    document.addEventListener('touchend', onUp);
    e.preventDefault();
    e.stopPropagation();
  };

  const startDragCropRect = (e: React.MouseEvent | React.TouchEvent) => {
    if ((e.target as Element).classList.contains('scrap-resize-handle')) return;
    const pt = 'touches' in e ? e.touches[0] : e;
    const startX = pt.clientX;
    const startY = pt.clientY;
    const orig = { ...cropRect };

    const onMove = (ev: MouseEvent | TouchEvent) => {
      const p = 'touches' in ev ? ev.touches[0] : ev;
      setCropRect((prev) => ({
        ...prev,
        left: orig.left + p.clientX - startX,
        top: orig.top + p.clientY - startY,
      }));
      ev.preventDefault();
    };
    const onUp = () => {
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseup', onUp);
      document.removeEventListener('touchmove', onMove);
      document.removeEventListener('touchend', onUp);
    };

    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onUp);
    document.addEventListener('touchmove', onMove, { passive: false });
    document.addEventListener('touchend', onUp);
    e.preventDefault();
    e.stopPropagation();
  };

  const startResizeCropRect = (e: React.MouseEvent | React.TouchEvent) => {
    const pt = 'touches' in e ? e.touches[0] : e;
    const startX = pt.clientX;
    const startY = pt.clientY;
    const orig = { ...cropRect };

    const onMove = (ev: MouseEvent | TouchEvent) => {
      const p = 'touches' in ev ? ev.touches[0] : ev;
      setCropRect((prev) => ({
        ...prev,
        width: Math.max(20, orig.width + p.clientX - startX),
        height: Math.max(20, orig.height + p.clientY - startY),
      }));
      ev.preventDefault();
    };
    const onUp = () => {
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseup', onUp);
      document.removeEventListener('touchmove', onMove);
      document.removeEventListener('touchend', onUp);
    };

    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onUp);
    document.addEventListener('touchmove', onMove, { passive: false });
    document.addEventListener('touchend', onUp);
    e.preventDefault();
    e.stopPropagation();
  };

  const applyFilter = (name: string) => {
    if (!selectedItem || selectedItem.type !== 'image') return;
    pushHistory();
    if (name === 'pixelate') {
      const img = new Image();
      img.onload = () => {
        const pxUrl = pixelateScrapImage(img);
        setItems((prev) =>
          prev.map((it) =>
            it.id === selectedItem.id ? { ...it, filter: name, src: pxUrl } : it
          )
        );
      };
      img.src = selectedItem.originalSrc || selectedItem.src || '';
    } else {
      setItems((prev) =>
        prev.map((it) =>
          it.id === selectedItem.id
            ? { ...it, filter: name, src: it.originalSrc || it.src }
            : it
        )
      );
    }
  };

  const applyCrop = () => {
    const img = cropImgRef.current;
    if (!selectedItem || !img || !img.offsetWidth || !img.offsetHeight) return;
    pushHistory();
    const scaleX = img.naturalWidth / img.offsetWidth;
    const scaleY = img.naturalHeight / img.offsetHeight;
    const sx = cropRect.left * scaleX;
    const sy = cropRect.top * scaleY;
    const sw = Math.max(1, cropRect.width * scaleX);
    const sh = Math.max(1, cropRect.height * scaleY);

    const c = document.createElement('canvas');
    c.width = sw;
    c.height = sh;
    c.getContext('2d')?.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
    const cropped = c.toDataURL('image/png');
    setItems((prev) =>
      prev.map((it) =>
        it.id === selectedItem.id ? { ...it, src: cropped, originalSrc: cropped } : it
      )
    );
    setCropOpen(false);
  };

  const applyScissors = async () => {
    if (!selectedItem) return;
    const pts = scissorsPointsRef.current;
    if (pts.length < 3) {
      await showAlert('Draw a closed shape around what you want to keep first.');
      return;
    }
    const img = scissorsImgRef.current;
    if (!img || !img.offsetWidth || !img.offsetHeight) return;
    pushHistory();
    const scaleX = img.naturalWidth / img.offsetWidth;
    const scaleY = img.naturalHeight / img.offsetHeight;

    const cutCanvas = document.createElement('canvas');
    cutCanvas.width = img.naturalWidth;
    cutCanvas.height = img.naturalHeight;
    const cutCtx = cutCanvas.getContext('2d');
    if (!cutCtx) return;
    cutCtx.drawImage(img, 0, 0);

    const path = new Path2D();
    path.moveTo(pts[0].x * scaleX, pts[0].y * scaleY);
    pts.forEach((p) => path.lineTo(p.x * scaleX, p.y * scaleY));
    path.closePath();

    cutCtx.globalCompositeOperation = 'destination-in';
    cutCtx.fill(path);

    const cutUrl = cutCanvas.toDataURL('image/png');
    setItems((prev) =>
      prev.map((it) =>
        it.id === selectedItem.id ? { ...it, src: cutUrl, originalSrc: cutUrl } : it
      )
    );
    setScissorsOpen(false);
  };

  const handleSaveBoard = async () => {
    const boardEl = boardRef.current;
    const drawCanvas = drawCanvasRef.current;
    if (!boardEl || !drawCanvas) return;

    const boardW = boardEl.offsetWidth;
    const boardH = boardEl.offsetHeight;
    const out = document.createElement('canvas');
    out.width = boardW;
    out.height = boardH;
    const octx = out.getContext('2d');
    if (!octx) return;

    octx.fillStyle = getComputedStyle(boardEl).backgroundColor;
    octx.fillRect(0, 0, boardW, boardH);

    const sorted = items.slice().sort((a, b) => a.zIndex - b.zIndex);
    const loadedImgs = new Map<number, HTMLImageElement>();

    await Promise.all(
      sorted
        .filter((it) => it.type === 'image' && it.src)
        .map(
          (it) =>
            new Promise<void>((resolve) => {
              const img = new Image();
              img.onload = () => {
                loadedImgs.set(it.id, img);
                resolve();
              };
              img.onerror = () => resolve();
              img.src = it.src!;
            })
        )
    );

    for (const it of sorted) {
      octx.save();
      octx.translate(it.left + it.width / 2, it.top + it.height / 2);
      octx.rotate((it.rotation * Math.PI) / 180);
      if (it.type === 'image') {
        const img = loadedImgs.get(it.id);
        if (img) {
          octx.filter = (it.filter && SCRAP_FILTERS[it.filter]) || 'none';
          octx.drawImage(img, -it.width / 2, -it.height / 2, it.width, it.height);
          octx.filter = 'none';
        }
      } else {
        const domContent = boardEl.querySelector<HTMLElement>(
          `.scrap-item[data-scrap-id="${it.id}"] .scrap-text-content`
        );
        const cs = domContent ? getComputedStyle(domContent) : null;
        octx.save();
        octx.beginPath();
        octx.rect(-it.width / 2, -it.height / 2, it.width, it.height);
        octx.clip();
        octx.fillStyle = it.textColor || cs?.color || '#2B2620';
        const fontSize = cs?.fontSize || '22px';
        const fontWeight = cs?.fontWeight || '400';
        const fontFamily = cs?.fontFamily || it.fontFamily || SCRAPBOOK_FONTS[0][0];
        octx.font = `${fontWeight} ${fontSize} ${fontFamily}`;
        octx.textBaseline = 'top';
        const lineHeight = parseFloat(fontSize) * 1.15;
        let lineIndex = 0;
        (it.text || '').split('\n').forEach((rawLine) => {
          const wrapped = rawLine === '' ? [''] : wrapCanvasText(octx, rawLine, it.width - 20);
          wrapped.forEach((line) => {
            octx.fillText(line, -it.width / 2 + 10, -it.height / 2 + 6 + lineIndex * lineHeight);
            lineIndex += 1;
          });
        });
        octx.restore();
      }
      octx.restore();
    }

    octx.drawImage(drawCanvas, 0, 0, boardW, boardH);
    const link = document.createElement('a');
    link.download = 'scrapbook.png';
    link.href = out.toDataURL('image/png');
    link.click();
  };

  return (
    <>
      <h2 className="section-subheading" style={{ marginTop: 48 }}>
        Scrapbook
      </h2>
      <p className="tagline" style={{ marginBottom: 20 }}>
        Pick a background, add photos and wonky text, cut them up, stretch them, and doodle on top. Make a mess!
      </p>

      <div className="doodle-toolbar scrapbook-toolbar">
        <label style={{ fontSize: 13, color: 'var(--ink-light)' }}>
          background{' '}
          <input
            type="color"
            id="scrapbookBgColor"
            value={bgColor}
            onChange={(e) => {
              pushHistory();
              setBgColor(e.target.value);
            }}
          />
        </label>
        <button type="button" className="btn btn-ghost" id="scrapbookAddText" onClick={addText}>
          + Add text
        </button>
        <label className="btn btn-ghost" style={{ cursor: 'pointer' }}>
          + Add photo
          <input
            type="file"
            id="scrapbookImageInput"
            accept="image/*"
            style={{ display: 'none' }}
            onChange={(e) => {
              handlePhotoUpload(e.target.files);
              e.target.value = '';
            }}
          />
        </label>
        <button
          type="button"
          className="btn btn-ghost"
          id="scrapbookDrawToggle"
          onClick={() => {
            const next = !drawMode;
            setDrawMode(next);
            if (next) setSelectedId(null);
          }}
        >
          {drawMode ? 'Exit draw mode' : 'Draw mode'}
        </button>
        <button
          type="button"
          className="btn btn-ghost"
          disabled={!canUndo}
          onClick={handleUndo}
        >
          Undo
        </button>
        <button
          type="button"
          className="btn btn-ghost"
          disabled={!canRedo}
          onClick={handleRedo}
        >
          Redo
        </button>
        <button
          type="button"
          className="btn btn-ghost"
          id="scrapbookClear"
          onClick={() => {
            pushHistory();
            setItems([]);
            setSelectedId(null);
            const canvas = drawCanvasRef.current;
            canvas?.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height);
            try {
              localStorage.removeItem(SCRAPBOOK_STORAGE_KEY);
            } catch {
              // Ignore
            }
          }}
        >
          Clear board
        </button>
        <button type="button" className="btn btn-primary" id="scrapbookSave" onClick={handleSaveBoard}>
          Save as PNG
        </button>
      </div>

      {drawMode && (
        <div
          className="doodle-toolbar scrapbook-toolbar"
          id="scrapbookDrawToolbar"
          style={{ display: 'flex' }}
        >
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
          <div className="brush-row" role="group" aria-label="Brush type" style={{ margin: 0 }}>
            {SCRAP_BRUSHES.map((b) => (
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
          <label style={{ fontSize: 13, color: 'var(--ink-light)' }}>
            brush size{' '}
            <input
              type="range"
              min={2}
              max={30}
              value={size}
              id="scrapbookBrushSize"
              onChange={(e) => setSize(parseInt(e.target.value, 10))}
            />
          </label>
        </div>
      )}

      {selectedItem && (
        <div
          className="doodle-toolbar scrapbook-toolbar"
          id="scrapbookItemToolbar"
          style={{ display: 'flex' }}
        >
          {selectedItem.type === 'text' && (
            <>
              <select
                id="scrapbookFontSelect"
                aria-label="Text font"
                value={selectedItem.fontFamily || SCRAPBOOK_FONTS[0][0]}
                onChange={(e) => {
                  pushHistory();
                  setItems((prev) =>
                    prev.map((it) =>
                      it.id === selectedItem.id ? { ...it, fontFamily: e.target.value } : it
                    )
                  );
                }}
              >
                {SCRAPBOOK_FONTS.map(([val, label]) => (
                  <option key={label} value={val}>
                    {label}
                  </option>
                ))}
              </select>
              <label style={{ fontSize: 13, color: 'var(--ink-light)' }}>
                color{' '}
                <input
                  type="color"
                  aria-label="Text color"
                  value={selectedItem.textColor || '#2B2620'}
                  onChange={(e) =>
                    setItems((prev) =>
                      prev.map((it) =>
                        it.id === selectedItem.id ? { ...it, textColor: e.target.value } : it
                      )
                    )
                  }
                />
              </label>
            </>
          )}

          <button
            type="button"
            className="btn btn-ghost"
            id="scrapbookRotateLeft"
            title="Rotate left"
            aria-label="Rotate left"
            onClick={() => {
              pushHistory();
              setItems((prev) =>
                prev.map((it) =>
                  it.id === selectedItem.id
                    ? { ...it, rotation: (it.rotation - 15 + 360) % 360 }
                    : it
                )
              );
            }}
          >
            &#8634;
          </button>
          <button
            type="button"
            className="btn btn-ghost"
            id="scrapbookRotateRight"
            title="Rotate right"
            aria-label="Rotate right"
            onClick={() => {
              pushHistory();
              setItems((prev) =>
                prev.map((it) =>
                  it.id === selectedItem.id
                    ? { ...it, rotation: (it.rotation + 15 + 360) % 360 }
                    : it
                )
              );
            }}
          >
            &#8635;
          </button>
          <button
            type="button"
            className="btn btn-ghost"
            id="scrapbookBringFront"
            onClick={() => {
              pushHistory();
              setItems((prev) =>
                prev.map((it) =>
                  it.id === selectedItem.id ? { ...it, zIndex: ++nextZRef.current } : it
                )
              );
            }}
          >
            Bring forward
          </button>
          <button
            type="button"
            className="btn btn-ghost"
            id="scrapbookSendBack"
            onClick={() => {
              pushHistory();
              setItems((prev) =>
                prev.map((it) => (it.id === selectedItem.id ? { ...it, zIndex: 0 } : it))
              );
            }}
          >
            Send back
          </button>

          {selectedItem.type === 'image' && (
            <>
              <button
                type="button"
                className="btn btn-ghost"
                id="scrapbookCropBtn"
                onClick={() => setCropOpen(true)}
              >
                Crop
              </button>
              <button
                type="button"
                className="btn btn-ghost"
                id="scrapbookScissorsBtn"
                onClick={() => {
                  scissorsPointsRef.current = [];
                  const sc = scissorsCanvasRef.current;
                  sc?.getContext('2d')?.clearRect(0, 0, sc.width, sc.height);
                  setScissorsOpen(true);
                }}
              >
                Scissors
              </button>
              <select
                id="scrapbookFilterSelect"
                title="Filter"
                aria-label="Filter"
                value={selectedItem.filter || 'none'}
                onChange={(e) => applyFilter(e.target.value)}
              >
                <option value="none">No filter</option>
                <option value="newspaper">Newspaper print</option>
                <option value="invert">Invert colours</option>
                <option value="pixelate">Pixelate</option>
                <option value="sepia">Old photo</option>
                <option value="pop">Comic pop</option>
              </select>
            </>
          )}

          <button
            type="button"
            className="btn btn-ghost"
            id="scrapbookDuplicate"
            onClick={() => {
              pushHistory();
              const id = nextIdRef.current++;
              const zIndex = ++nextZRef.current;
              setItems((prev) => [
                ...prev,
                {
                  ...selectedItem,
                  id,
                  zIndex,
                  left: selectedItem.left + 20,
                  top: selectedItem.top + 20,
                },
              ]);
              setSelectedId(id);
            }}
          >
            Duplicate
          </button>
          <button
            type="button"
            className="btn btn-danger"
            id="scrapbookDeleteItem"
            onClick={() => {
              pushHistory();
              setItems((prev) => prev.filter((it) => it.id !== selectedItem.id));
              setSelectedId(null);
            }}
          >
            Delete
          </button>
        </div>
      )}

      <div className="scrapbook-board-wrap">
        <div
          ref={boardRef}
          className={`scrapbook-board${drawMode ? ' draw-mode' : ''}`}
          id="scrapbookBoard"
          role="group"
          aria-label="Scrapbook board. Drag photos and text onto it with a mouse or touchscreen using the tools above; there's no keyboard equivalent for placing or drawing on it."
          style={{ background: bgColor }}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setSelectedId(null);
          }}
        >
          <canvas
            ref={drawCanvasRef}
            className="scrapbook-draw-canvas"
            id="scrapbookDrawCanvas"
            width={720}
            height={480}
            aria-hidden="true"
          />

          {items.map((item) => (
            <div
              key={item.id}
              data-scrap-id={item.id}
              className={`scrap-item${selectedId === item.id ? ' selected' : ''}`}
              style={{
                left: `${item.left}px`,
                top: `${item.top}px`,
                width: `${item.width}px`,
                height: `${item.height}px`,
                zIndex: item.zIndex,
                transform: `rotate(${item.rotation}deg)`,
              }}
              onMouseDown={(e) => startDragItem(item, e)}
              onTouchStart={(e) => startDragItem(item, e)}
            >
              {item.type === 'text' ? (
                <div
                  className="scrap-text-content"
                  contentEditable={editingTextId === item.id}
                  suppressContentEditableWarning
                  style={{ fontFamily: item.fontFamily, color: item.textColor || '#2B2620' }}
                  onDoubleClick={(e) => {
                    setEditingTextId(item.id);
                    e.stopPropagation();
                    const el = e.currentTarget;
                    window.requestAnimationFrame(() => el.focus());
                  }}
                  onBlur={(e) => {
                    const nextText = e.currentTarget.textContent || '';
                    if (nextText !== item.text) {
                      pushHistory();
                    }
                    setItems((prev) =>
                      prev.map((it) => (it.id === item.id ? { ...it, text: nextText } : it))
                    );
                    setEditingTextId(null);
                  }}
                >
                  {item.text}
                </div>
              ) : (
                <img
                  src={item.src}
                  alt=""
                  draggable={false}
                  style={{
                    filter:
                      item.filter && item.filter !== 'pixelate'
                        ? SCRAP_FILTERS[item.filter] || ''
                        : '',
                  }}
                />
              )}
              <div
                className="scrap-resize-handle"
                onMouseDown={(e) => startResizeItem(item, e)}
                onTouchStart={(e) => startResizeItem(item, e)}
              />
            </div>
          ))}
        </div>
      </div>

      {/* Crop Modal */}
      <div
        ref={cropOverlayRef}
        className={`art-modal-overlay${cropOpen ? ' open' : ''}`}
        id="scrapbookCropOverlay"
        role="dialog"
        aria-modal="true"
        aria-labelledby="scrapbookCropTitle"
        tabIndex={-1}
        onClick={(e) => {
          if (e.target === e.currentTarget) setCropOpen(false);
        }}
      >
        <div className="art-modal scrapbook-crop-modal">
          <button
            type="button"
            className="art-modal-close"
            id="scrapbookCropClose"
            aria-label="Close"
            onClick={() => setCropOpen(false)}
          >
            &times;
          </button>
          <div className="art-modal-body">
            <h2 className="art-modal-title" id="scrapbookCropTitle" style={{ fontSize: 26 }}>
              Cut it up
            </h2>
            <p className="art-modal-meta" style={{ marginBottom: 16 }}>
              Drag the box to choose what to keep, drag its corner to resize it.
            </p>
            <div className="scrapbook-crop-stage" id="scrapbookCropStage">
              <img
                ref={cropImgRef}
                id="scrapbookCropImage"
                src={selectedItem?.type === 'image' ? selectedItem.src : undefined}
                alt=""
                onLoad={(e) => {
                  const w = e.currentTarget.offsetWidth;
                  const h = e.currentTarget.offsetHeight;
                  setCropRect({
                    left: w * 0.1,
                    top: h * 0.1,
                    width: w * 0.8,
                    height: h * 0.8,
                  });
                }}
              />
              <div
                className="scrapbook-crop-rect"
                id="scrapbookCropRect"
                style={{
                  left: `${cropRect.left}px`,
                  top: `${cropRect.top}px`,
                  width: `${cropRect.width}px`,
                  height: `${cropRect.height}px`,
                }}
                onMouseDown={startDragCropRect}
                onTouchStart={startDragCropRect}
              >
                <div
                  className="scrap-resize-handle"
                  id="scrapbookCropResizeHandle"
                  onMouseDown={startResizeCropRect}
                  onTouchStart={startResizeCropRect}
                />
              </div>
            </div>
            <div className="oc-editor-actions" style={{ marginTop: 18 }}>
              <button type="button" className="btn btn-primary" id="scrapbookCropApply" onClick={applyCrop}>
                Apply crop
              </button>
              <button type="button" className="btn btn-ghost" id="scrapbookCropCancel" onClick={() => setCropOpen(false)}>
                Cancel
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Scissors Modal */}
      <div
        ref={scissorsOverlayRef}
        className={`art-modal-overlay${scissorsOpen ? ' open' : ''}`}
        id="scrapbookScissorsOverlay"
        role="dialog"
        aria-modal="true"
        aria-labelledby="scrapbookScissorsTitle"
        tabIndex={-1}
        onClick={(e) => {
          if (e.target === e.currentTarget) setScissorsOpen(false);
        }}
      >
        <div className="art-modal scrapbook-crop-modal">
          <button
            type="button"
            className="art-modal-close"
            id="scrapbookScissorsClose"
            aria-label="Close"
            onClick={() => setScissorsOpen(false)}
          >
            &times;
          </button>
          <div className="art-modal-body">
            <h2 className="art-modal-title" id="scrapbookScissorsTitle" style={{ fontSize: 26 }}>
              Cut a custom shape
            </h2>
            <p className="art-modal-meta" style={{ marginBottom: 16 }}>
              Draw a closed line around what you want to keep -- everything outside it gets cut away. Draw again to redo it.
            </p>
            <div className="scrapbook-crop-stage" id="scrapbookScissorsStage">
              <img
                ref={scissorsImgRef}
                id="scrapbookScissorsImage"
                src={selectedItem?.type === 'image' ? selectedItem.src : undefined}
                alt=""
                onLoad={(e) => {
                  const sc = scissorsCanvasRef.current;
                  if (sc) {
                    sc.width = e.currentTarget.offsetWidth;
                    sc.height = e.currentTarget.offsetHeight;
                  }
                }}
              />
              <canvas ref={scissorsCanvasRef} id="scrapbookScissorsCanvas" />
            </div>
            <div className="oc-editor-actions" style={{ marginTop: 18 }}>
              <button type="button" className="btn btn-primary" id="scrapbookScissorsApply" onClick={applyScissors}>
                Apply cut
              </button>
              <button type="button" className="btn btn-ghost" id="scrapbookScissorsCancel" onClick={() => setScissorsOpen(false)}>
                Cancel
              </button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
