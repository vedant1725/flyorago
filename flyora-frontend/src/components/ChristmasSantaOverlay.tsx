import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Volume2, VolumeX } from 'lucide-react';

interface Sparkle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
}

interface GiftBox {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vRot: number;
  size: number;
  boxColor: string;
  ribbonColor: string;
}

interface BurstParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
}

const SPARKLE_COLORS = ['#FBBF24', '#0D9488', '#38BDF8', '#F472B6', '#A78BFA'];
const GIFT_PALETTES = [
  { box: '#0D9488', ribbon: '#FDE047' },
  { box: '#E11D48', ribbon: '#FBBF24' },
  { box: '#7C3AED', ribbon: '#FDE047' },
  { box: '#2563EB', ribbon: '#FFFFFF' },
];

export const ChristmasSantaOverlay: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sleighRef = useRef<HTMLDivElement | null>(null);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const soundEnabledRef = useRef(false);
  const audioCtxRef = useRef<AudioContext | null>(null);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  const playChime = (type: 'sleigh' | 'gift') => {
    if (!soundEnabledRef.current) return;
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      if (!audioCtxRef.current) {
        audioCtxRef.current = new AudioCtx();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') ctx.resume().catch(() => { });
      const now = ctx.currentTime;
      const freqs = type === 'sleigh' ? [1318.5, 1567.98, 2093.0] : [587.33, 880.0, 1174.66];
      freqs.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type === 'sleigh' ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(f, now + idx * 0.05);
        gain.gain.setValueAtTime(0.0001, now + idx * 0.05);
        gain.gain.exponentialRampToValueAtTime(0.045, now + idx * 0.05 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.05 + 0.35);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.05);
        osc.stop(now + idx * 0.05 + 0.38);
      });
    } catch {
      // Ignore audio errors
    }
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const sparkles: Sparkle[] = [];
    const gifts: GiftBox[] = [];
    const bursts: BurstParticle[] = [];

    let currentX = -200;
    let lastGiftX = -200;
    let frame = 0;
    let animId = 0;

    const drawStar = (cx: number, cy: number, outerR: number, color: string, alpha: number) => {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = color;
      ctx.beginPath();
      for (let i = 0; i < 4; i++) {
        const angle = (i * Math.PI) / 2;
        ctx.lineTo(cx + Math.cos(angle) * outerR, cy + Math.sin(angle) * outerR);
        ctx.lineTo(
          cx + Math.cos(angle + Math.PI / 4) * (outerR * 0.35),
          cy + Math.sin(angle + Math.PI / 4) * (outerR * 0.35)
        );
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };

    const tick = () => {
      frame += 1;
      ctx.clearRect(0, 0, width, height);

      // Continuous smooth left-to-right flight
      const speed = Math.max(2.0, width / 620);
      currentX += speed;

      const baseY = Math.min(145, Math.max(80, height * 0.14));
      const sleighY = baseY + Math.sin(currentX * 0.007) * 16;

      if (currentX > width + 180) {
        currentX = -220;
        lastGiftX = currentX;
        playChime('sleigh');
      }

      if (sleighRef.current) {
        sleighRef.current.style.transform = `translate3d(${currentX}px, ${sleighY}px, 0) rotate(${Math.cos(currentX * 0.007) * 3}deg)`;
      }

      // Drop gift boxes periodically as sleigh flies left-to-right
      if (currentX > 40 && currentX < width - 60 && currentX - lastGiftX > Math.max(180, width * 0.24)) {
        lastGiftX = currentX;
        const pal = GIFT_PALETTES[Math.floor(Math.random() * GIFT_PALETTES.length)];
        gifts.push({
          x: currentX + 55,
          y: sleighY + 40,
          vx: -0.5 - Math.random() * 0.5,
          vy: 1.7 + Math.random() * 0.8,
          rot: (Math.random() - 0.5) * 0.3,
          vRot: (Math.random() - 0.5) * 0.04,
          size: 20,
          boxColor: pal.box,
          ribbonColor: pal.ribbon,
        });
        playChime('gift');
      }

      // Emit golden/teal stardust trail behind the sleigh (to the left)
      if (frame % 2 === 0) {
        sparkles.push({
          x: currentX + 18 + (Math.random() - 0.5) * 14,
          y: sleighY + 48 + (Math.random() - 0.5) * 14,
          vx: -0.8 - Math.random() * 0.8,
          vy: (Math.random() - 0.5) * 0.6,
          size: 3 + Math.random() * 4.5,
          life: 0,
          maxLife: 36 + Math.random() * 18,
          color: SPARKLE_COLORS[Math.floor(Math.random() * SPARKLE_COLORS.length)],
        });
      }

      // Render Sparkles
      for (let i = sparkles.length - 1; i >= 0; i--) {
        const sp = sparkles[i];
        sp.x += sp.vx;
        sp.y += sp.vy;
        sp.life += 1;
        const alpha = Math.max(0, 1 - sp.life / sp.maxLife);
        drawStar(sp.x, sp.y, sp.size, sp.color, alpha);
        if (sp.life >= sp.maxLife) sparkles.splice(i, 1);
      }

      // Render & Pop Gift Boxes
      const popThresholdY = height * 0.78;
      for (let i = gifts.length - 1; i >= 0; i--) {
        const g = gifts[i];
        g.x += g.vx;
        g.y += g.vy;
        g.vy += 0.035;
        g.rot += g.vRot;

        ctx.save();
        ctx.translate(g.x, g.y);
        ctx.rotate(g.rot);
        const half = g.size / 2;
        ctx.fillStyle = g.boxColor;
        ctx.fillRect(-half, -half, g.size, g.size);
        ctx.fillStyle = g.ribbonColor;
        ctx.fillRect(-2.5, -half, 5, g.size);
        ctx.fillRect(-half, -2.5, g.size, 5);
        ctx.restore();

        if (g.y >= popThresholdY) {
          for (let b = 0; b < 14; b++) {
            const ang = (Math.PI * 2 * b) / 14;
            const spd = 1.4 + Math.random() * 2.2;
            bursts.push({
              x: g.x,
              y: g.y,
              vx: Math.cos(ang) * spd,
              vy: Math.sin(ang) * spd,
              size: 3 + Math.random() * 3,
              life: 0,
              maxLife: 28 + Math.random() * 14,
              color: SPARKLE_COLORS[b % SPARKLE_COLORS.length],
            });
          }
          gifts.splice(i, 1);
        }
      }

      // Render Confetti Bursts
      for (let i = bursts.length - 1; i >= 0; i--) {
        const b = bursts[i];
        b.x += b.vx;
        b.y += b.vy;
        b.vy += 0.05;
        b.life += 1;
        const alpha = Math.max(0, 1 - b.life / b.maxLife);
        drawStar(b.x, b.y, b.size, b.color, alpha);
        if (b.life >= b.maxLife) bursts.splice(i, 1);
      }

      animId = requestAnimationFrame(tick);
    };

    animId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  const overlayContent = (
    <>
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="fixed inset-0 pointer-events-none z-[9990]"
      />
      <div
        ref={sleighRef}
        aria-hidden="true"
        className="fixed top-0 left-0 pointer-events-none z-[9995] will-change-transform"
      >
        <img
          src="/images/flyora-santa-sleigh.png"
          alt=""
          className="w-28 h-28 sm:w-44 sm:h-44 object-contain -scale-x-100 drop-shadow-[0_14px_22px_rgba(10,22,40,0.22)]"
        />
      </div>
    </>
  );

  if (typeof document === 'undefined') return null;
  return createPortal(overlayContent, document.body);
};

