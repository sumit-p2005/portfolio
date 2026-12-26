import { useEffect, useRef } from 'react';

interface HeroDotFieldProps {
  variant: 'code' | 'ui';
  cursorPosRef: React.MutableRefObject<{ x: number; y: number; active: boolean }>;
}

/**
 * Lightweight faint dot grid canvas that bends smoothly around the cursor.
 * - Code world: light dots on #050505
 * - UI world: dark dots on #fafaf7
 * - Static single draw on touch devices & prefers-reduced-motion (0 idle CPU).
 */
export function HeroDotField({ variant, cursorPosRef }: HeroDotFieldProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isMobile = window.innerWidth < 640;
    const spacing = isMobile ? 42 : 34;
    const radius = 155;
    const radiusSq = radius * radius;
    const maxPush = 12;

    let width = 0;
    let height = 0;
    let rafId = 0;
    let lastActive = false;
    let lastX = -9999;
    let lastY = -9999;

    const dotColor =
      variant === 'code' ? 'rgba(232, 232, 232, 0.2)' : 'rgba(13, 13, 13, 0.14)';

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, Math.round(rect.width));
      height = Math.max(1, Math.round(rect.height));
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      render(cursorPosRef.current.x, cursorPosRef.current.y, fine && !reduced && cursorPosRef.current.active);
    };

    const render = (cx: number, cy: number, active: boolean) => {
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = dotColor;
      ctx.beginPath();

      for (let y = spacing / 2; y < height; y += spacing) {
        for (let x = spacing / 2; x < width; x += spacing) {
          let dx = x;
          let dy = y;
          if (active) {
            const vx = x - cx;
            const vy = y - cy;
            const dSq = vx * vx + vy * vy;
            if (dSq < radiusSq && dSq > 0.01) {
              const dist = Math.sqrt(dSq);
              const strength = (1 - dist / radius) ** 2;
              dx += (vx / dist) * maxPush * strength;
              dy += (vy / dist) * maxPush * strength;
            }
          }
          ctx.moveTo(dx + 1.15, dy);
          ctx.arc(dx, dy, 1.15, 0, Math.PI * 2);
        }
      }
      ctx.fill();
    };

    resize();

    const tick = () => {
      if (fine && !reduced) {
        const cur = cursorPosRef.current;
        if (
          cur.active !== lastActive ||
          (cur.active && (Math.abs(cur.x - lastX) > 1 || Math.abs(cur.y - lastY) > 1))
        ) {
          lastActive = cur.active;
          lastX = cur.x;
          lastY = cur.y;
          const rect = canvas.getBoundingClientRect();
          render(cur.x - rect.left, cur.y - rect.top, cur.active);
        }
      }
      rafId = requestAnimationFrame(tick);
    };

    if (fine && !reduced) {
      rafId = requestAnimationFrame(tick);
    }

    window.addEventListener('resize', resize);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [variant, cursorPosRef]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full"
    />
  );
}
