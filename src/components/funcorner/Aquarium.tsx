import { useEffect, useRef, useState } from 'react';
import { FISH_CONFIG } from '../../data/constants';
import { assetUrl } from '../../lib/format';
import type { FishConfig } from '../../types';

const AQ_W = 960;
const AQ_H = 438;
const TANK_LEFT = AQ_W * 0.044;
const TANK_RIGHT = AQ_W * 0.955;
const TANK_TOP = AQ_H * 0.146;
const TANK_BOTTOM = AQ_H * 0.871;

function aqRand(min: number, max: number): number {
  return Math.random() * (max - min) + min;
}

function randomTargetInBowl() {
  return {
    x: aqRand(TANK_LEFT + 20, TANK_RIGHT - 20),
    y: aqRand(TANK_TOP + 16, TANK_BOTTOM - 16),
  };
}

interface FoodPellet {
  x: number;
  y: number;
  vy: number;
}

interface Bubble {
  x: number;
  y: number;
  r: number;
  speed: number;
  drift: number;
}

class FishEntity {
  color: string;
  size: number;
  displayWidth: number;
  img: HTMLImageElement | null = null;
  x: number;
  y: number;
  angle: number;
  speed: number;
  target: { x: number; y: number };
  wobble: number;

  constructor(cfg: FishConfig) {
    this.color = cfg.color;
    this.size = cfg.size;
    this.displayWidth = cfg.width || cfg.size * 2.2;
    if (cfg.imgSrc) {
      this.img = new Image();
      this.img.src = cfg.imgSrc;
    }
    const start = randomTargetInBowl();
    this.x = start.x;
    this.y = start.y;
    this.angle = aqRand(0, Math.PI * 2);
    this.speed = aqRand(0.5, 1.1);
    this.target = randomTargetInBowl();
    this.wobble = aqRand(0, Math.PI * 2);
  }

  update(foods: FoodPellet[]) {
    this.wobble += 0.12;
    if (foods.length) {
      let nearest: FoodPellet | null = null;
      let nd = Infinity;
      for (const f of foods) {
        const d = Math.hypot(f.x - this.x, f.y - this.y);
        if (d < nd) {
          nd = d;
          nearest = f;
        }
      }
      if (nearest) {
        this.target = { x: nearest.x, y: nearest.y };
        if (nd < this.size * 0.9) {
          const idx = foods.indexOf(nearest);
          if (idx > -1) foods.splice(idx, 1);
          this.target = randomTargetInBowl();
        }
      }
    }

    const dx = this.target.x - this.x;
    const dy = this.target.y - this.y;
    const d2 = Math.hypot(dx, dy);
    if (d2 < 8) {
      this.target = randomTargetInBowl();
    } else {
      const vx = (dx / d2) * this.speed;
      const vy = (dy / d2) * this.speed + Math.sin(this.wobble) * 0.1;
      this.x += vx;
      this.y += vy;
      this.angle = Math.atan2(vy, vx);
    }

    if (
      this.x < TANK_LEFT + 10 ||
      this.x > TANK_RIGHT - 10 ||
      this.y < TANK_TOP + 8 ||
      this.y > TANK_BOTTOM - 8
    ) {
      this.target = randomTargetInBowl();
    }
  }

  draw(ctx: CanvasRenderingContext2D) {
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.angle);
    if (Math.abs(this.angle) > Math.PI / 2) {
      ctx.scale(1, -1);
    }
    if (this.img && this.img.complete && this.img.naturalWidth > 0) {
      const w = this.displayWidth;
      const h = w * (this.img.naturalHeight / this.img.naturalWidth);
      ctx.save();
      ctx.scale(-1, 1);
      ctx.drawImage(this.img, -w / 2, -h / 2, w, h);
      ctx.restore();
    } else {
      ctx.fillStyle = this.color;
      ctx.beginPath();
      ctx.ellipse(0, 0, this.size, this.size * 0.55, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-this.size * 0.85, 0);
      ctx.lineTo(-this.size * 1.6, -this.size * 0.55);
      ctx.lineTo(-this.size * 1.6, this.size * 0.55);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,0.75)';
      ctx.beginPath();
      ctx.arc(this.size * 0.45, -this.size * 0.12, this.size * 0.09, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

export function Aquarium({ isActive }: { isActive: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fishesRef = useRef<FishEntity[] | null>(null);
  const foodsRef = useRef<FoodPellet[]>([]);
  const bubblesRef = useRef<Bubble[] | null>(null);

  const [toastVisible, setToastVisible] = useState(false);
  const [feedMood, setFeedMood] = useState<'' | 'feed-warn' | 'feed-mad'>('');
  const feedClicksRef = useRef(0);
  const toastTimerRef = useRef<number | null>(null);
  const resetTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (fishesRef.current == null) {
      fishesRef.current = FISH_CONFIG.map((cfg) => new FishEntity(cfg));
    }
    if (bubblesRef.current == null) {
      bubblesRef.current = Array.from({ length: 10 }, () => ({
        x: aqRand(TANK_LEFT + 10, TANK_RIGHT - 10),
        y: aqRand(TANK_TOP + 10, TANK_BOTTOM - 10),
        r: aqRand(1.5, 4),
        speed: aqRand(0.2, 0.6),
        drift: aqRand(-0.3, 0.3),
      }));
    }
  }, []);

  useEffect(() => {
    if (!isActive) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    let rafId = 0;
    const loop = () => {
      ctx.clearRect(0, 0, AQ_W, AQ_H);

      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      for (const bub of bubblesRef.current!) {
        bub.y -= bub.speed;
        bub.x += bub.drift * 0.2;
        if (bub.y < TANK_TOP + 6 || bub.x < TANK_LEFT || bub.x > TANK_RIGHT) {
          bub.y = TANK_BOTTOM - 10;
          bub.x = aqRand(TANK_LEFT + 10, TANK_RIGHT - 10);
        }
        ctx.beginPath();
        ctx.arc(bub.x, bub.y, bub.r, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = '#7A5A34';
      for (const f of foodsRef.current) {
        if (f.y < TANK_BOTTOM - 6) f.y += f.vy;
        ctx.beginPath();
        ctx.arc(f.x, f.y, 4, 0, Math.PI * 2);
        ctx.fill();
      }

      for (const fish of fishesRef.current!) {
        fish.update(foodsRef.current);
        fish.draw(ctx);
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [isActive]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
      if (resetTimerRef.current !== null) window.clearTimeout(resetTimerRef.current);
    };
  }, []);

  const handleFeed = () => {
    for (let i = 0; i < 4; i++) {
      foodsRef.current.push({
        x: aqRand(TANK_LEFT + 30, TANK_RIGHT - 30),
        y: TANK_TOP + aqRand(6, 16),
        vy: aqRand(0.4, 0.7),
      });
    }
    setToastVisible(true);
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastVisible(false), 1500);

    feedClicksRef.current += 1;
    if (feedClicksRef.current >= 8) setFeedMood('feed-mad');
    else if (feedClicksRef.current >= 3) setFeedMood('feed-warn');
    else setFeedMood('');

    if (resetTimerRef.current !== null) window.clearTimeout(resetTimerRef.current);
    resetTimerRef.current = window.setTimeout(() => {
      feedClicksRef.current = 0;
      setFeedMood('');
    }, 3000);
  };

  return (
    <>
      <h2 className="section-subheading" style={{ marginTop: 48 }}>
        Aquarium
      </h2>
      <p className="tagline" style={{ marginBottom: 20 }}>
        A little tank of fish that roam on their own. Hit the button to feed them.
      </p>
      <div className="aquarium-wrap">
        <div className="bowl-frame">
          <canvas ref={canvasRef} id="aquariumCanvas" width={AQ_W} height={AQ_H} aria-hidden="true" />
          <img
            className="tank-frame-overlay"
            alt=""
            src={assetUrl('images/aquarium-frame.png')}
          />
        </div>
        <button
          type="button"
          className={`feed-btn${feedMood ? ` ${feedMood}` : ''}`}
          id="feedBtn"
          onClick={handleFeed}
        >
          Feed the fish
        </button>
        <div className={`feed-toast${toastVisible ? ' show' : ''}`} id="feedToast">
          Fed!
        </div>
        <p className="aquarium-note">
          Nine fish swim here now, you can feed them...just don&apos;t over do it...
        </p>
      </div>
    </>
  );
}
