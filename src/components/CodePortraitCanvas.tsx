import { useEffect, useRef } from 'react';
import { PROFILE } from '../data/portfolio';

const CODE_STREAM =
  'const sumit={name:"Sumit Patel",edu:"LPU B.Tech CSE",cgpa:9.62};' +
  'import{C,Cpp,Python,Java,SQL,JS,HTML,CSS,PostgreSQL,MongoDB,Git}from"skills";' +
  'function compile(code){return<Interface mode="UI" speed={60}/>;}' +
  '// CampusConnect: notes,midterm,endterm,PYQs,search,roadmaps,mess;' +
  'async function build(){await ship("LPU Auto Connect");return true;}';

interface GlyphCell {
  x: number;
  y: number;
  ch: string;
  color: string;
  baseAlpha: number;
  fontSize: number;
}

interface CodePortraitCanvasProps {
  className?: string;
  cursorPosRef?: React.MutableRefObject<{ x: number; y: number; active: boolean }>;
}

/**
 * Renders Sumit's portrait using real readable syntax-colored code characters
 * sampled 1:1 from public/sumit.png pixels & alpha.
 * - Uses smaller, higher-detail characters on the face/hair/glasses zone.
 * - Enforces a minimum brightness floor so hair, eyes & glasses stay crisp on #050505.
 * - Supports a cursor proximity brightness lift when active on fine-pointer desktop.
 */
export function CodePortraitCanvas({ className = '', cursorPosRef }: CodePortraitCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let cancelled = false;
    let cells: GlyphCell[] = [];
    let logicalSize = 600;
    let rafId = 0;

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = PROFILE.portrait;

    const renderCells = (glowX = -9999, glowY = -9999, glowActive = false) => {
      const ctx = canvas.getContext('2d');
      if (!ctx || cells.length === 0) return;
      ctx.clearRect(0, 0, logicalSize, logicalSize);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      const glowRadius = logicalSize * 0.2;
      const glowRadiusSq = glowRadius * glowRadius;
      let currentFont = 0;

      for (let i = 0; i < cells.length; i++) {
        const c = cells[i];
        if (c.fontSize !== currentFont) {
          currentFont = c.fontSize;
          ctx.font = `400 ${currentFont}px "JetBrains Mono", monospace`;
        }

        let alpha = c.baseAlpha;
        let color = c.color;

        if (glowActive) {
          const dx = c.x - glowX;
          const dy = c.y - glowY;
          const dSq = dx * dx + dy * dy;
          if (dSq < glowRadiusSq) {
            const boost = 1 - Math.sqrt(dSq) / glowRadius;
            alpha = Math.min(1, c.baseAlpha + boost * 0.55);
            if (boost > 0.45 && c.color === '#98a6b8') {
              color = '#5ee7ff';
            } else if (boost > 0.65 && c.color === '#5ee7ff') {
              color = '#e8e8e8';
            }
          }
        }

        ctx.fillStyle = color;
        ctx.globalAlpha = alpha;
        ctx.fillText(c.ch, c.x, c.y);
      }
      ctx.globalAlpha = 1;
    };

    const buildCells = () => {
      if (cancelled || !img.complete || img.naturalWidth === 0) return;

      const rect = canvas.getBoundingClientRect();
      logicalSize = Math.max(240, Math.round(rect.width || 600));
      const isMobile = window.innerWidth < 640;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      canvas.width = logicalSize * dpr;
      canvas.height = logicalSize * dpr;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Sample source photo at exact same geometry as CSS object-contain object-bottom
      const off = document.createElement('canvas');
      off.width = logicalSize;
      off.height = logicalSize;
      const octx = off.getContext('2d', { willReadFrequently: true });
      if (!octx) return;

      const scale = Math.min(logicalSize / img.naturalWidth, logicalSize / img.naturalHeight);
      const dw = img.naturalWidth * scale;
      const dh = img.naturalHeight * scale;
      const dx = (logicalSize - dw) / 2;
      const dy = logicalSize - dh;
      octx.drawImage(img, dx, dy, dw, dh);

      const pixels = octx.getImageData(0, 0, logicalSize, logicalSize).data;
      const nextCells: GlyphCell[] = [];

      // Face/hair/glasses zone uses SMALLER characters for sharper facial detail
      const faceBottomY = logicalSize * 0.56;

      const sampleZone = (
        yStart: number,
        yEnd: number,
        stepX: number,
        stepY: number,
        fontSize: number
      ) => {
        let row = Math.round(yStart / stepY);
        for (let y = yStart; y < yEnd; y += stepY) {
          let charIdx = (row * 17) % CODE_STREAM.length;
          for (let x = stepX * 0.5; x < logicalSize; x += stepX) {
            const px = Math.min(logicalSize - 1, Math.round(x));
            const py = Math.min(logicalSize - 1, Math.round(y));
            const idx = (py * logicalSize + px) * 4;
            const a = pixels[idx + 3];
            if (a < 80) continue;

            const r = pixels[idx];
            const g = pixels[idx + 1];
            const b = pixels[idx + 2];
            const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;

            const ch = CODE_STREAM[charIdx % CODE_STREAM.length];
            charIdx += 1;

            const isWarm = r - b > 24 && r > g + 6;
            const isGold = r > 155 && g > 125 && b < 130;

            let color: string;
            let baseAlpha: number;

            if (lum < 0.14) {
              // Hair, pupils, glasses rims: clearly visible cool cyan-slate on #050505
              color = charIdx % 3 === 0 ? '#5ee7ff' : '#a8bdd4';
              baseAlpha = 0.72 + lum * 0.7;
            } else if (lum < 0.28) {
              // Eyebrows, glasses frame highlights, beard shadow
              color = charIdx % 2 === 0 ? '#5ee7ff' : '#dbe5f2';
              baseAlpha = 0.78 + lum * 0.6;
            } else if (isGold) {
              // Collar gold stripes & warm highlights
              color = '#ffe66d';
              baseAlpha = Math.min(1, 0.86 + lum * 0.2);
            } else if (isWarm) {
              // Skin tones (forehead, nose, cheeks, lips): bright pink-peach contrast
              color = lum > 0.58 ? '#ffdaf0' : '#ff6ac1';
              baseAlpha = Math.min(1, 0.84 + lum * 0.22);
            } else if (lum > 0.66) {
              // Teeth, eye whites, shirt highlights
              color = charIdx % 5 === 0 ? '#ffe66d' : '#ffffff';
              baseAlpha = Math.min(1, 0.92 + (lum - 0.6) * 0.2);
            } else {
              // Midtones / shirt folds / lens reflection
              color = charIdx % 3 === 0 ? '#f2f6ff' : '#5ee7ff';
              baseAlpha = Math.min(1, 0.82 + lum * 0.25);
            }

            nextCells.push({ x, y, ch, color, baseAlpha, fontSize });
          }
          row += 1;
        }
      };

      // Pass 1: Ultra-dense micro-code across head, hair, eyes, glasses & mouth
      sampleZone(
        isMobile ? 2.0 : 1.9,
        faceBottomY,
        isMobile ? 3.2 : 2.9,
        isMobile ? 3.9 : 3.6,
        isMobile ? 3.9 : 3.7
      );

      // Pass 2: Standard readable code across collar & polo shirt
      sampleZone(
        faceBottomY,
        logicalSize,
        isMobile ? 5.6 : 6.2,
        isMobile ? 7.6 : 8.2,
        isMobile ? 7.4 : 8.2
      );

      cells = nextCells;
      renderCells();
    };

    img.onload = () => {
      if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(buildCells);
      } else {
        buildCells();
      }
    };

    // Lightweight cursor-glow brightness loop (fine pointer + no reduced motion only)
    const fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let lastActive = false;
    let lastX = -1;
    let lastY = -1;

    const tick = () => {
      if (cursorPosRef && fine && !reduced && cells.length > 0) {
        const cur = cursorPosRef.current;
        if (cur.active !== lastActive || (cur.active && (Math.abs(cur.x - lastX) > 1.5 || Math.abs(cur.y - lastY) > 1.5))) {
          lastActive = cur.active;
          lastX = cur.x;
          lastY = cur.y;
          const rect = canvas.getBoundingClientRect();
          renderCells(cur.x - rect.left, cur.y - rect.top, cur.active);
        }
      }
      rafId = requestAnimationFrame(tick);
    };

    if (fine && !reduced && cursorPosRef) {
      rafId = requestAnimationFrame(tick);
    }

    const onResize = () => {
      window.requestAnimationFrame(buildCells);
    };
    window.addEventListener('resize', onResize);

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
    };
  }, [cursorPosRef]);

  return <canvas ref={canvasRef} aria-hidden="true" className={className} />;
}
