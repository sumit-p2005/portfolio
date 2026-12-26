import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ArrowUpRight, Download } from 'lucide-react';
import { CodePortraitCanvas } from './CodePortraitCanvas';
import { HeroDotField } from './HeroDotField';
import { FLOATING_ITEMS, FloatingHeroObject } from './HeroFloatingLayer';
import { PROFILE } from '../data/portfolio';

type SocialBtnId = 'github' | 'linkedin' | 'resume';

function GithubMark({ className = 'h-3.5 w-3.5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.57.11.78-.25.78-.55v-2.16c-3.2.7-3.87-1.36-3.87-1.36-.52-1.33-1.28-1.69-1.28-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.71 1.26 3.37.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.68 0-1.26.45-2.28 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.18 1.18a11.1 11.1 0 0 1 5.8 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.12 3.05.74.81 1.19 1.83 1.19 3.09 0 4.41-2.69 5.39-5.26 5.67.41.36.78 1.06.78 2.14v3.18c0 .31.21.67.79.55A11.51 11.51 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z" />
    </svg>
  );
}

function LinkedInMark({ className = 'h-3.5 w-3.5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M4.98 3.5C4.98 4.88 3.87 6 2.5 6S0 4.88 0 3.5 1.12 1 2.5 1s2.48 1.12 2.48 2.5ZM.32 8.02h4.36V22H.32V8.02ZM8.3 8.02h4.18v1.91h.06c.58-1.1 2-2.26 4.12-2.26 4.41 0 5.22 2.9 5.22 6.67V22h-4.36v-6.77c0-1.61-.03-3.69-2.25-3.69-2.25 0-2.6 1.76-2.6 3.57V22H8.3V8.02Z" />
    </svg>
  );
}

interface HeroProps {
  onOpenResume: () => void;
  onSeeWork: () => void;
}

const CODE_GUTTER_LINES = Array.from({ length: 60 }, (_, i) => i + 1);

const ROLES = ['Software Engineer', 'AI Engineer', 'Full-Stack Developer'] as const;

const CODE_RINGS = [
  { scale: 1.0, border: 'rgba(91, 61, 245, 0.58)', dash: 'none' },
  { scale: 1.12, border: 'rgba(94, 231, 255, 0.38)', dash: 'dashed' },
  { scale: 1.24, border: 'rgba(255, 106, 193, 0.25)', dash: 'solid' },
  { scale: 1.36, border: 'rgba(232, 232, 232, 0.14)', dash: 'dashed' },
  { scale: 1.48, border: 'rgba(232, 232, 232, 0.07)', dash: 'solid' },
];

const SYMBOL_POOL = '<>/#{}=+*01?!$';
const LEFT_WORD = 'SUMIT';
const RIGHT_WORD = 'PATEL';

export function Hero({ onOpenResume, onSeeWork }: HeroProps) {
  const heroRef = useRef<HTMLElement>(null);
  const codeLayerRef = useRef<HTMLDivElement>(null);
  const dividerRef = useRef<HTMLDivElement>(null);
  const codeGlowRef = useRef<HTMLDivElement>(null);

  // Paired 3D depth parallax refs — MUST move identically across both layers so face stays pixel-locked
  const uiCircleRef = useRef<HTMLDivElement>(null);
  const codeRingsRef = useRef<HTMLDivElement>(null);
  const uiNameDesktopRef = useRef<HTMLDivElement>(null);
  const codeNameDesktopRef = useRef<HTMLDivElement>(null);
  const uiPortraitRef = useRef<HTMLDivElement>(null);
  const codePortraitRef = useRef<HTMLDivElement>(null);

  // Interactive letter span refs (paired repulsion on both layers!)
  const uiLeftLettersRef = useRef<Array<HTMLSpanElement | null>>([]);
  const uiRightLettersRef = useRef<Array<HTMLSpanElement | null>>([]);
  const codeLeftLettersRef = useRef<Array<HTMLSpanElement | null>>([]);
  const codeRightLettersRef = useRef<Array<HTMLSpanElement | null>>([]);

  // Shared cursor coordinate ref for canvas proximity brightness lift & dot fields
  const cursorPosRef = useRef({ x: -9999, y: -9999, active: false });

  // Active gutter line highlight ref (follows cursor Y without React re-render)
  const gutterHighlightRef = useRef<HTMLDivElement>(null);

  // Paired twin refs for the 6 draggable floating objects across both worlds
  const uiFloatOuterRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const codeFloatOuterRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const uiFloatRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const codeFloatRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const dragObjRef = useRef<{
    id: string;
    startX: number;
    startY: number;
  } | null>(null);
  const floatTweensRef = useRef<Map<string, gsap.core.Tween>>(new Map());

  // Paired twin magnetic refs for GitHub / LinkedIn / Resume buttons
  const uiSocialRefs = useRef<Record<SocialBtnId, HTMLElement | null>>({
    github: null,
    linkedin: null,
    resume: null,
  });
  const codeSocialRefs = useRef<Record<SocialBtnId, HTMLElement | null>>({
    github: null,
    linkedin: null,
    resume: null,
  });
  const [activeSocial, setActiveSocial] = useState<SocialBtnId | null>(null);

  const splitRef = useRef(50);
  const [splitAria, setSplitAria] = useState(50);
  const [hasDragged, setHasDragged] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [typedRole, setTypedRole] = useState<string>(ROLES[0]);

  // Interactive tagline: typed once on load, "code" glides divider -> 85%, "interfaces" -> 15%
  const [taglineCount, setTaglineCount] = useState(27);
  const [taglineMode, setTaglineMode] = useState<'idle' | 'code' | 'interfaces'>('idle');
  const [codeScramble, setCodeScramble] = useState('code');
  const codeScrambleTimerRef = useRef<number>(0);

  const draggingRef = useRef(false);
  const sweepTweenRef = useRef<gsap.core.Tween | null>(null);

  const TAGLINE_FULL = 'I turn code into interfaces';

  // Type tagline ONCE on load
  useEffect(() => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      setTaglineCount(TAGLINE_FULL.length);
      return;
    }
    setTaglineCount(0);
    let idx = 0;
    const timer = window.setInterval(() => {
      idx += 1;
      setTaglineCount(idx);
      if (idx >= TAGLINE_FULL.length) {
        window.clearInterval(timer);
      }
    }, 34);
    return () => window.clearInterval(timer);
  }, []);

  const glideDividerTo = (target: number) => {
    sweepTweenRef.current?.kill();
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      applySplit(target, true);
      return;
    }
    const proxy = { value: splitRef.current };
    sweepTweenRef.current = gsap.to(proxy, {
      value: target,
      duration: 0.58,
      ease: 'power3.out',
      onUpdate: () => applySplit(proxy.value, false),
      onComplete: () => applySplit(target, true),
    });
  };

  const activateCodeWord = () => {
    setTaglineMode('code');
    glideDividerTo(85);
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;
    window.clearInterval(codeScrambleTimerRef.current);
    let ticks = 0;
    codeScrambleTimerRef.current = window.setInterval(() => {
      ticks += 1;
      if (ticks >= 7) {
        setCodeScramble('<code>');
        window.clearInterval(codeScrambleTimerRef.current);
      } else {
        setCodeScramble(
          Array.from({ length: 4 }, () => SYMBOL_POOL[Math.floor(Math.random() * SYMBOL_POOL.length)]).join('')
        );
      }
    }, 40);
  };

  const activateInterfacesWord = () => {
    setTaglineMode('interfaces');
    glideDividerTo(15);
    window.clearInterval(codeScrambleTimerRef.current);
    setCodeScramble('code');
  };

  const resetTaglineMode = () => {
    setTaglineMode('idle');
    window.clearInterval(codeScrambleTimerRef.current);
    setCodeScramble('code');
    glideDividerTo(50);
  };

  useEffect(() => () => window.clearInterval(codeScrambleTimerRef.current), []);

  const renderInteractiveTagline = (world: 'ui' | 'code') => {
    const shown = TAGLINE_FULL.slice(0, taglineCount);
    const part1 = shown.slice(0, 7); // "I turn "
    const partCode = shown.slice(7, 11); // "code"
    const partMid = shown.slice(12, 17); // "into " (after space at index 11)
    const partUi = shown.slice(17, 27); // "interfaces"

    const codeLabel = taglineMode === 'code' && partCode.length === 4 ? codeScramble : partCode;

    return (
      <p
        className={`whitespace-nowrap text-[13px] font-normal leading-[1.28] tracking-[-0.02em] sm:text-[22px] sm:leading-[1.2] lg:text-[34px] lg:leading-[1.15] ${
          world === 'code' ? 'text-[#e8e8e8]' : 'text-[#0d0d0d]'
        }`}
      >
        <span>{part1}</span>
        {partCode && (
          <span
            className={`inline-block underline decoration-1 underline-offset-4 ${
              taglineMode === 'code'
                ? 'bg-[#5ee7ff] px-1 text-[#050505] no-underline'
                : world === 'code'
                  ? 'text-[#5ee7ff]'
                  : 'text-[#5b3df5]'
            }`}
          >
            {codeLabel}
          </span>
        )}
        {shown.length > 11 && <br />}
        <span>{partMid}</span>
        {partUi && (
          <span
            className={`inline-block transition-colors duration-150 ${
              taglineMode === 'interfaces'
                ? 'rounded-full bg-[#ff5c39] px-2.5 py-0.5 text-[#fafaf7]'
                : 'underline decoration-1 underline-offset-4'
            }`}
          >
            {partUi}
          </span>
        )}
      </p>
    );
  };

  // Exact 34vw font-size fitter for desktop (1200px+): measures SUMIT in Shock Surgent
  // so both SUMIT and PATEL render at EXACTLY 34vw wide with matching height & baseline.
  const [nameFontPx, setNameFontPx] = useState<number>(102);

  useEffect(() => {
    const computeNameSize = () => {
      const vw = window.innerWidth;
      if (vw < 1200) return;
      const targetW = vw * 0.34;
      const probe = document.createElement('canvas').getContext('2d');
      if (!probe) return;
      const testSize = 100;
      probe.font = `400 ${testSize}px "Shock Surgent", "JetBrains Mono", sans-serif`;
      const sumitW = probe.measureText(LEFT_WORD).width;
      const patelW = probe.measureText(RIGHT_WORD).width;
      const widest = Math.max(sumitW, patelW);
      if (widest > 0) {
        setNameFontPx((targetW / widest) * testSize);
      }
    };

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(computeNameSize);
    } else {
      computeNameSize();
    }
    window.addEventListener('resize', computeNameSize);
    return () => window.removeEventListener('resize', computeNameSize);
  }, []);

  // Synced typing/deleting role loop (shows static list of all 3 under prefers-reduced-motion)
  useEffect(() => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    setReducedMotion(prefersReduced);
    if (prefersReduced) return;

    let roleIdx = 0;
    let charIdx = 0;
    let deleting = false;
    let timer = 0;

    const tick = () => {
      const full = ROLES[roleIdx];
      if (!deleting) {
        charIdx += 1;
        setTypedRole(full.slice(0, charIdx));
        if (charIdx >= full.length) {
          deleting = true;
          timer = window.setTimeout(tick, 1550);
          return;
        }
        timer = window.setTimeout(tick, 68);
      } else {
        charIdx -= 1;
        setTypedRole(full.slice(0, charIdx));
        if (charIdx <= 0) {
          deleting = false;
          roleIdx = (roleIdx + 1) % ROLES.length;
          timer = window.setTimeout(tick, 240);
          return;
        }
        timer = window.setTimeout(tick, 34);
      }
    };

    timer = window.setTimeout(tick, 650);
    return () => window.clearTimeout(timer);
  }, []);

  // Direct GPU write: zero React re-renders per drag move
  const applySplit = (percent: number, syncAria = false) => {
    const clamped = Math.max(4, Math.min(96, percent));
    splitRef.current = clamped;
    if (codeLayerRef.current) {
      codeLayerRef.current.style.clipPath = `inset(0 ${100 - clamped}% 0 0)`;
    }
    if (dividerRef.current) {
      dividerRef.current.style.transform = `translate3d(${clamped}%, 0, 0)`;
    }
    if (syncAria) {
      setSplitAria(Math.round(clamped));
    }
  };

  // Load sweep ONCE: 80% -> 50%, then STOP cleanly
  useEffect(() => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      applySplit(50, true);
      return;
    }

    const proxy = { value: 80 };
    applySplit(80, false);

    sweepTweenRef.current = gsap.to(proxy, {
      value: 50,
      duration: 0.9,
      delay: 0.15,
      ease: 'power3.out',
      onUpdate: () => applySplit(proxy.value, false),
      onComplete: () => applySplit(50, true),
    });

    return () => {
      sweepTweenRef.current?.kill();
    };
  }, []);

  // Desktop fine-pointer effects: parallax, interactive name repulsion + scramble, soft code-side glow
  useEffect(() => {
    const fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const hero = heroRef.current;
    if (!fine || reduced || !hero) return;

    const circleTargets = [uiCircleRef.current, codeRingsRef.current].filter(Boolean);
    const nameTargets = [uiNameDesktopRef.current, codeNameDesktopRef.current].filter(Boolean);
    const portraitTargets = [uiPortraitRef.current, codePortraitRef.current].filter(Boolean);

    const cX = gsap.quickTo(circleTargets, 'x', { duration: 0.45, ease: 'power3.out' });
    const cY = gsap.quickTo(circleTargets, 'y', { duration: 0.45, ease: 'power3.out' });
    const nX = gsap.quickTo(nameTargets, 'x', { duration: 0.35, ease: 'power3.out' });
    const nY = gsap.quickTo(nameTargets, 'y', { duration: 0.35, ease: 'power3.out' });
    const pX = gsap.quickTo(portraitTargets, 'x', { duration: 0.3, ease: 'power3.out' });
    const pY = gsap.quickTo(portraitTargets, 'y', { duration: 0.3, ease: 'power3.out' });

    // 3-depth parallax drivers for the 6 floating background objects
    const depthStrength: Record<1 | 2 | 3, [number, number]> = {
      1: [7, 5],
      2: [11, 8],
      3: [16, 11],
    };
    const floatParallax = FLOATING_ITEMS.map((item) => {
      const pair = [uiFloatOuterRefs.current[item.id], codeFloatOuterRefs.current[item.id]].filter(Boolean);
      const [sx, sy] = depthStrength[item.depth];
      return {
        sx,
        sy,
        xTo: gsap.quickTo(pair, 'x', { duration: 0.48, ease: 'power3.out' }),
        yTo: gsap.quickTo(pair, 'y', { duration: 0.48, ease: 'power3.out' }),
      };
    });

    // Letter spring quickTo drivers for SUMIT & PATEL (paired identically across layers!)
    const uiLeftX = LEFT_WORD.split('').map((_, i) =>
      uiLeftLettersRef.current[i] ? gsap.quickTo(uiLeftLettersRef.current[i]!, 'x', { duration: 0.28, ease: 'back.out(1.6)' }) : null
    );
    const codeLeftX = LEFT_WORD.split('').map((_, i) =>
      codeLeftLettersRef.current[i] ? gsap.quickTo(codeLeftLettersRef.current[i]!, 'x', { duration: 0.28, ease: 'back.out(1.6)' }) : null
    );
    const uiRightX = RIGHT_WORD.split('').map((_, i) =>
      uiRightLettersRef.current[i] ? gsap.quickTo(uiRightLettersRef.current[i]!, 'x', { duration: 0.28, ease: 'back.out(1.6)' }) : null
    );
    const codeRightX = RIGHT_WORD.split('').map((_, i) =>
      codeRightLettersRef.current[i] ? gsap.quickTo(codeRightLettersRef.current[i]!, 'x', { duration: 0.28, ease: 'back.out(1.6)' }) : null
    );

    // Track active symbol scramble timers per letter on the Code side
    const scrambleTimers = new Map<string, number>();
    const triggerScramble = (el: HTMLSpanElement | null, key: string, original: string) => {
      if (!el || scrambleTimers.has(key)) return;
      let ticks = 0;
      const timer = window.setInterval(() => {
        ticks += 1;
        if (ticks >= 7) {
          el.textContent = original;
          window.clearInterval(timer);
          scrambleTimers.delete(key);
        } else {
          el.textContent = SYMBOL_POOL[Math.floor(Math.random() * SYMBOL_POOL.length)];
        }
      }, 42);
      scrambleTimers.set(key, timer);
    };

    const onMove = (e: MouseEvent) => {
      const rect = hero.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;

      // 3D depth parallax (circle, name, portrait, + 3-depth floating objects)
      cX(nx * -18);
      cY(ny * -12);
      nX(nx * -10);
      nY(ny * -6);
      pX(nx * 6);
      pY(ny * 4);
      floatParallax.forEach((fp, idx) => {
        const item = FLOATING_ITEMS[idx];
        if (dragObjRef.current?.id === item.id) return;
        let tx = nx * fp.sx;
        let ty = ny * fp.sy;
        if (item.id === 'card-problemsolver') {
          const outer = uiFloatOuterRefs.current[item.id];
          if (outer) {
            const curX = Number(gsap.getProperty(outer, 'x')) || 0;
            const curY = Number(gsap.getProperty(outer, 'y')) || 0;
            const b = outer.getBoundingClientRect();
            const baseLeft = b.left - rect.left - curX;
            const baseTop = b.top - rect.top - curY;
            const minLeft = 56; // clear of 44px IDE line-number gutter
            const maxLeft = Math.max(minLeft, rect.width - b.width - 12);
            const minTop = 12 + item.floatAmp; // reserve headroom for ambient float
            const maxTop = Math.max(minTop, rect.height - b.height - 12);
            tx = Math.max(minLeft - baseLeft, Math.min(maxLeft - baseLeft, tx));
            ty = Math.max(minTop - baseTop, Math.min(maxTop - baseTop, ty));
          }
        }
        fp.xTo(tx);
        fp.yTo(ty);
      });

      // Update shared cursor ref for code portrait canvas glow & dot fields
      cursorPosRef.current = { x: e.clientX, y: e.clientY, active: true };

      // Move subtle horizontal line highlight inside the IDE gutter column
      if (gutterHighlightRef.current) {
        const lineHeight = 22;
        const relY = e.clientY - rect.top - 16;
        const lineIndex = Math.max(0, Math.floor(relY / lineHeight));
        gutterHighlightRef.current.style.opacity = '1';
        gutterHighlightRef.current.style.transform = `translate3d(0, ${16 + lineIndex * lineHeight}px, 0)`;
      }

      // Move soft radial glow overlay on Code side
      if (codeGlowRef.current) {
        const lx = e.clientX - rect.left;
        const ly = e.clientY - rect.top;
        codeGlowRef.current.style.opacity = '1';
        codeGlowRef.current.style.transform = `translate3d(${lx}px, ${ly}px, 0) translate(-50%, -50%)`;
      }

      // Interactive letters: push apart near cursor & spring back; scramble on Code side
      const radius = 120;
      LEFT_WORD.split('').forEach((ch, i) => {
        const el = codeLeftLettersRef.current[i] ?? uiLeftLettersRef.current[i];
        if (!el) return;
        const b = el.getBoundingClientRect();
        const cx = b.left + b.width / 2;
        const cy = b.top + b.height / 2;
        const dx = cx - e.clientX;
        const dy = cy - e.clientY;
        const dist = Math.hypot(dx, dy);
        if (dist < radius) {
          const force = (1 - dist / radius) * 14;
          const push = (dx >= 0 ? 1 : -1) * force;
          uiLeftX[i]?.(push);
          codeLeftX[i]?.(push);
          if (dist < 72) {
            triggerScramble(codeLeftLettersRef.current[i], `L-${i}`, ch);
          }
        } else {
          uiLeftX[i]?.(0);
          codeLeftX[i]?.(0);
        }
      });

      RIGHT_WORD.split('').forEach((ch, i) => {
        const el = uiRightLettersRef.current[i] ?? codeRightLettersRef.current[i];
        if (!el) return;
        const b = el.getBoundingClientRect();
        const cx = b.left + b.width / 2;
        const cy = b.top + b.height / 2;
        const dx = cx - e.clientX;
        const dy = cy - e.clientY;
        const dist = Math.hypot(dx, dy);
        if (dist < radius) {
          const force = (1 - dist / radius) * 14;
          const push = (dx >= 0 ? 1 : -1) * force;
          uiRightX[i]?.(push);
          codeRightX[i]?.(push);
          if (dist < 72) {
            triggerScramble(codeRightLettersRef.current[i], `R-${i}`, ch);
          }
        } else {
          uiRightX[i]?.(0);
          codeRightX[i]?.(0);
        }
      });
    };

    const onLeave = () => {
      cX(0);
      cY(0);
      nX(0);
      nY(0);
      pX(0);
      pY(0);
      floatParallax.forEach((fp) => {
        fp.xTo(0);
        fp.yTo(0);
      });
      cursorPosRef.current = { x: -9999, y: -9999, active: false };
      if (codeGlowRef.current) codeGlowRef.current.style.opacity = '0';
      if (gutterHighlightRef.current) gutterHighlightRef.current.style.opacity = '0';
      uiLeftX.forEach((fn) => fn?.(0));
      codeLeftX.forEach((fn) => fn?.(0));
      uiRightX.forEach((fn) => fn?.(0));
      codeRightX.forEach((fn) => fn?.(0));
    };

    hero.addEventListener('mousemove', onMove, { passive: true });
    hero.addEventListener('mouseleave', onLeave);
    return () => {
      hero.removeEventListener('mousemove', onMove);
      hero.removeEventListener('mouseleave', onLeave);
      scrambleTimers.forEach((t) => window.clearInterval(t));
      scrambleTimers.clear();
    };
  }, []);

  // Slow ambient floating motion for the 6 objects (3 depth levels, respects reduced motion)
  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;

    const tweens = floatTweensRef.current;
    FLOATING_ITEMS.forEach((item) => {
      const targets = [uiFloatRefs.current[item.id], codeFloatRefs.current[item.id]].filter(Boolean);
      if (targets.length === 0) return;
      const t = gsap.to(targets, {
        y: `-=${item.floatAmp}`,
        duration: item.floatDuration,
        delay: item.floatDelay,
        repeat: -1,
        yoyo: true,
        ease: 'sine.inOut',
      });
      tweens.set(item.id, t);
    });

    return () => {
      tweens.forEach((t) => t.kill());
      tweens.clear();
    };
  }, []);

  // Paired twin drag-to-spring handlers for floating objects (works on both worlds!)
  const handleFloatDown = (id: string) => (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragObjRef.current) return;
    e.stopPropagation();
    floatTweensRef.current.get(id)?.pause();
    const outers = [uiFloatOuterRefs.current[id], codeFloatOuterRefs.current[id]].filter(Boolean);
    if (outers.length > 0) gsap.killTweensOf(outers);
    dragObjRef.current = { id, startX: e.clientX, startY: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleFloatMove = (id: string) => (e: React.PointerEvent<HTMLDivElement>) => {
    const active = dragObjRef.current;
    if (!active || active.id !== id) return;
    let dx = e.clientX - active.startX;
    let dy = e.clientY - active.startY;
    if (id === 'card-problemsolver' && heroRef.current) {
      const outer = uiFloatOuterRefs.current[id];
      const inner = uiFloatRefs.current[id];
      if (outer && inner) {
        const hRect = heroRef.current.getBoundingClientRect();
        const oRect = outer.getBoundingClientRect();
        const minLeft = 56; // clear of 44px IDE line-number gutter
        const maxLeft = Math.max(minLeft, hRect.width - oRect.width - 12);
        const minTop = 12;
        const maxTop = Math.max(minTop, hRect.height - oRect.height - 12);
        const restLeft = oRect.left - hRect.left;
        const restTop = oRect.top - hRect.top;
        dx = Math.max(minLeft - restLeft, Math.min(maxLeft - restLeft, dx));
        dy = Math.max(minTop - restTop, Math.min(maxTop - restTop, dy));
      }
    }
    const targets = [uiFloatRefs.current[id], codeFloatRefs.current[id]].filter(Boolean);
    gsap.set(targets, { x: dx, y: dy });
  };

  const handleFloatUp = (id: string) => (e: React.PointerEvent<HTMLDivElement>) => {
    const active = dragObjRef.current;
    if (!active || active.id !== id) return;
    dragObjRef.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const targets = [uiFloatRefs.current[id], codeFloatRefs.current[id]].filter(Boolean);
    if (reduced) {
      gsap.set(targets, { x: 0, y: 0 });
      return;
    }
    gsap.to(targets, {
      x: 0,
      y: 0,
      duration: 0.65,
      ease: 'elastic.out(1, 0.52)',
      onComplete: () => {
        floatTweensRef.current.get(id)?.resume();
      },
    });
  };

  const updateFromClientX = (clientX: number) => {
    const hero = heroRef.current;
    if (!hero) return;
    const rect = hero.getBoundingClientRect();
    const pct = ((clientX - rect.left) / rect.width) * 100;
    applySplit(pct, false);
  };

  // Effortless static drag handle + full-height 44px invisible grab strip
  const handleGrabStart = (e: React.PointerEvent<HTMLDivElement>) => {
    if (draggingRef.current) return;
    sweepTweenRef.current?.kill();
    setHasDragged(true);
    draggingRef.current = true;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    updateFromClientX(e.clientX);
  };

  const handleGrabMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    updateFromClientX(e.clientX);
  };

  const handleGrabEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    applySplit(splitRef.current, true);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    sweepTweenRef.current?.kill();
    setHasDragged(true);
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      applySplit(splitRef.current - 4, true);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      applySplit(splitRef.current + 4, true);
    } else if (e.key === 'Home') {
      e.preventDefault();
      applySplit(4, true);
    } else if (e.key === 'End') {
      e.preventDefault();
      applySplit(96, true);
    }
  };

  // Paired magnetic pull for GitHub / LinkedIn / Resume buttons (fine pointer only)
  const handleSocialMove = (btnId: SocialBtnId) => (e: React.PointerEvent<HTMLElement>) => {
    const fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!fine || reduced) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const dx = ((e.clientX - (rect.left + rect.width / 2)) / (rect.width / 2)) * 4.5;
    const dy = ((e.clientY - (rect.top + rect.height / 2)) / (rect.height / 2)) * 3.5;
    const targets = [uiSocialRefs.current[btnId], codeSocialRefs.current[btnId]].filter(Boolean);
    gsap.to(targets, { x: dx, y: dy, duration: 0.2, ease: 'power3.out', overwrite: 'auto' });
  };

  const handleSocialLeave = (btnId: SocialBtnId) => () => {
    setActiveSocial((cur) => (cur === btnId ? null : cur));
    const targets = [uiSocialRefs.current[btnId], codeSocialRefs.current[btnId]].filter(Boolean);
    gsap.to(targets, { x: 0, y: 0, duration: 0.32, ease: 'power3.out', overwrite: 'auto' });
  };

  const renderSocialBtnInner = (btnId: SocialBtnId, isActive: boolean) => {
    if (btnId === 'github') {
      return (
        <>
          <GithubMark className="h-3.5 w-3.5 shrink-0" />
          <span>GitHub</span>
          <ArrowUpRight
            aria-hidden="true"
            className={`h-3.5 w-3.5 shrink-0 transition-transform duration-150 ${
              isActive ? 'translate-x-0.5 -translate-y-0.5' : ''
            }`}
          />
        </>
      );
    }
    if (btnId === 'linkedin') {
      return (
        <>
          <LinkedInMark className="h-3.5 w-3.5 shrink-0" />
          <span>LinkedIn</span>
          <ArrowUpRight
            aria-hidden="true"
            className={`h-3.5 w-3.5 shrink-0 transition-transform duration-150 ${
              isActive ? 'translate-x-0.5 -translate-y-0.5' : ''
            }`}
          />
        </>
      );
    }
    return (
      <>
        <Download
          aria-hidden="true"
          className={`h-3.5 w-3.5 shrink-0 transition-transform duration-150 ${
            isActive ? 'translate-y-0.5' : ''
          }`}
        />
        <span>Resume</span>
      </>
    );
  };

  const socialBtnBase =
    'inline-flex items-center justify-center gap-1.5 whitespace-nowrap border px-2.5 py-1.5 text-[11px] font-extrabold leading-none transition-colors duration-150 sm:px-3.5 sm:py-2 sm:text-[12px]';

  // Shared exact geometry classes across BOTH layers -> guaranteed 0px drift!
  const portraitBoxClass =
    'pointer-events-none absolute bottom-[106px] sm:bottom-0 left-1/2 -translate-x-1/2 aspect-square ' +
    'h-[min(58svh,98vw)] w-[min(58svh,98vw)] sm:h-[min(86svh,70vw)] sm:w-[min(86svh,70vw)] max-h-[86svh]';

  // Violet circle sized cleanly (~48vh) so 34vw SUMIT & PATEL stay clear of portrait on 1440px & 1920px
  const circleAnchorClass =
    'pointer-events-none absolute left-1/2 -translate-x-1/2 bottom-[148px] sm:bottom-[15vh]';
  const circleSizeStyle = {
    width: 'min(48vh, 58vw)',
    height: 'min(48vh, 58vw)',
  };

  // Exact 34vw blocks on desktop (1200px+), pinned cleanly outside portrait & gutter
  const desktopRoleSize = 'text-[13px] lg:text-[15px] xl:text-[21px] 2xl:text-[25px] leading-[1.32]';
  const nameFallbackSize = 'text-[clamp(2.2rem,5.8vw,7.4rem)] leading-none';

  const sideMargin = 'max(48px, calc(10vw - 92px))';
  const leftSideBoxStyle: React.CSSProperties = {
    left: sideMargin,
  };
  const rightSideBoxStyle: React.CSSProperties = {
    right: sideMargin,
  };

  const sideBoxBaseClass =
    'hidden xl:flex pointer-events-none absolute top-[30%] w-[34vw] flex-col items-center select-none';
  const sideBoxTabletClass =
    'hidden sm:flex xl:hidden pointer-events-none absolute top-[32%] w-[28vw] flex-col items-center select-none';

  const bottomBarClass =
    'absolute inset-x-0 bottom-0 flex items-end justify-between gap-4 px-4 py-4 sm:px-8 sm:pl-[8vw] sm:pb-9 lg:pr-12 lg:pl-[8vw] lg:pb-10';

  return (
    <section
      ref={heroRef}
      id="hero"
      aria-label="Sumit Patel — Code to UI Splitter"
      className="relative h-[100svh] w-full overflow-hidden select-none bg-[#fafaf7]"
      style={{ touchAction: 'pan-y' }}
    >
      {/* ============================================================
          LAYER 1 (BASE): UI WORLD — Warm white #fafaf7, ink #0d0d0d,
          solid violet circle (~65vh) #5b3df5, real sumit.png photo
         ============================================================ */}
      <div className="isolate z-0 absolute inset-0 bg-[#fafaf7] text-[#0d0d0d]">
        {/* Faint dark dot field bending around cursor on UI world */}
        <HeroDotField variant="ui" cursorPosRef={cursorPosRef} />

        {/* 6 floating finished UI objects (interactive drag-to-spring twins) */}
        {FLOATING_ITEMS.map((item) => (
          <FloatingHeroObject
            key={`ui-${item.id}`}
            item={item}
            world="ui"
            interactive
            outerRef={(el) => {
              uiFloatOuterRefs.current[item.id] = el;
            }}
            innerRef={(el) => {
              uiFloatRefs.current[item.id] = el;
            }}
            onPointerDown={handleFloatDown(item.id)}
            onPointerMove={handleFloatMove(item.id)}
            onPointerUp={handleFloatUp(item.id)}
          />
        ))}

        {/* Large solid violet circle (~55vh) behind head & shoulders */}
        <div className={circleAnchorClass} style={circleSizeStyle}>
          <div
            ref={uiCircleRef}
            aria-hidden="true"
            className="h-full w-full rounded-full bg-[#5b3df5]"
            style={{ willChange: 'transform' }}
          />
        </div>

        {/* Desktop interactive name + synced rotating role (EXACT 30vw each, centered in free space) */}
        <div
          ref={uiNameDesktopRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{ willChange: 'transform' }}
        >
          <div className={`${sideBoxBaseClass}`} style={leftSideBoxStyle}>
            <span
              className="flex w-full justify-between whitespace-nowrap font-display-name leading-none text-[#0d0d0d]"
              style={{ fontSize: `${nameFontPx}px` }}
            >
              {LEFT_WORD.split('').map((ch, i) => (
                <span
                  key={`ul-${i}`}
                  ref={(el) => {
                    uiLeftLettersRef.current[i] = el;
                  }}
                  className="inline-block will-change-transform"
                >
                  {ch}
                </span>
              ))}
            </span>

            {/* Under SUMIT in the light world: 2-line 24px line level with the right role */}
            <div className="mt-5 min-h-[2.68em] w-full text-center font-mono text-[24px] font-normal leading-[1.28] tracking-[-0.02em] text-[#0d0d0d]">
              <p className="whitespace-nowrap">Building things students</p>
              <p className="whitespace-nowrap">
                <span className="underline decoration-[#5b3df5] decoration-2 underline-offset-4">
                  actually use
                </span>
                .
              </p>
            </div>
          </div>

          <div className={`${sideBoxBaseClass}`} style={rightSideBoxStyle}>
            <span
              className="flex w-full justify-between whitespace-nowrap font-display-name leading-none text-[#0d0d0d]"
              style={{ fontSize: `${nameFontPx}px` }}
            >
              {RIGHT_WORD.split('').map((ch, i) => (
                <span
                  key={`ur-${i}`}
                  ref={(el) => {
                    uiRightLettersRef.current[i] = el;
                  }}
                  className="inline-block will-change-transform"
                >
                  {ch}
                </span>
              ))}
            </span>

            {/* Right role line (reserved height for 2 lines, never wider than 30vw name) */}
            <div className={`mt-5 min-h-[2.68em] w-full text-center font-mono font-extrabold tracking-[-0.02em] text-[#0d0d0d] ${desktopRoleSize}`}>
              {reducedMotion ? (
                <ul className="space-y-0.5 text-[14px] 2xl:text-[18px]">
                  {ROLES.map((r) => (
                    <li key={r}>{r}</li>
                  ))}
                </ul>
              ) : (
                <p className="whitespace-nowrap">
                  <span>{typedRole}</span>
                  <span className="ml-0.5 inline-block h-[0.88em] w-[2px] translate-y-[2px] bg-[#ff5c39]" />
                </p>
              )}
            </div>
          </div>

          {/* Tablet fallback (640px–1199px) */}
          <div className={sideBoxTabletClass} style={{ left: '56px' }}>
            <span className={`font-display-name whitespace-nowrap text-[#0d0d0d] ${nameFallbackSize}`}>
              {LEFT_WORD}
            </span>
            <p className="mt-3 text-center text-xs leading-snug text-[#0d0d0d]">
              Building things students{' '}
              <span className="underline decoration-[#5b3df5] decoration-2 underline-offset-2">
                actually use
              </span>
              .
            </p>
          </div>
          <div className={sideBoxTabletClass} style={{ right: '56px' }}>
            <span className={`font-display-name whitespace-nowrap text-[#0d0d0d] ${nameFallbackSize}`}>
              {RIGHT_WORD}
            </span>
            <p className="mt-3 text-xs font-extrabold text-[#0d0d0d]">{typedRole}</p>
          </div>
        </div>

        {/* Mobile name + role ABOVE portrait (Shock Surgent, divider at 50%) */}
        <div className="pointer-events-none absolute inset-x-0 top-[7svh] flex flex-col items-center justify-center px-3 text-center sm:hidden">
          <h1
            aria-label="Sumit Patel"
            className="font-display-name flex flex-col items-center text-[clamp(2.7rem,12.2vw,4.2rem)] leading-[0.92] tracking-[0.01em] text-[#0d0d0d]"
          >
            <span>{LEFT_WORD}</span>
            <span>{RIGHT_WORD}</span>
          </h1>
          <div className="mt-3 font-mono text-[14px] font-extrabold leading-snug text-[#0d0d0d]">
            {reducedMotion ? (
              <div className="space-y-0.5 text-[12px]">
                {ROLES.map((r) => (
                  <p key={r}>{r}</p>
                ))}
              </div>
            ) : (
              <p className="min-h-[1.3em]">{typedRole}</p>
            )}
          </div>
        </div>

        {/* Centre portrait: real transparent photo */}
        <div className={portraitBoxClass}>
          <div ref={uiPortraitRef} className="h-full w-full" style={{ willChange: 'transform' }}>
            <img
              src={PROFILE.portrait}
              alt="Sumit Patel"
              draggable={false}
              className="h-full w-full object-contain object-bottom"
            />
          </div>
        </div>

        {/* Bottom-right subtle "scroll" cue aligned cleanly below the social buttons */}
        <button
          type="button"
          onClick={onSeeWork}
          aria-label="Scroll down to explore"
          className="hidden sm:inline-flex cursor-pointer items-center gap-1.5 absolute bottom-2.5 right-8 font-mono text-[10px] font-normal tracking-[0.14em] text-[#0d0d0d]/55 hover:text-[#0d0d0d] lg:bottom-3 lg:right-12"
        >
          <span>scroll</span>
          <span aria-hidden="true">↓</span>
        </button>

        {/* Bottom bar: interactive tagline + button left (starts at 8vw on desktop); buttons right */}
        <div className={`${bottomBarClass} border-t border-[#0d0d0d]/15 bg-[#fafaf7] sm:border-t-0 sm:bg-transparent`}>
          <div className="flex max-w-[54%] flex-col items-start gap-2.5 sm:max-w-none sm:gap-3.5">
            {renderInteractiveTagline('ui')}
            <a
              href="#campus-connect"
              onClick={(e) => {
                e.preventDefault();
                onSeeWork();
              }}
              className="hero-action-btn ui-cta inline-flex items-center justify-center rounded-full bg-[#ff5c39] px-4 py-2 text-[11px] font-extrabold text-[#fafaf7] sm:px-5 sm:py-2.5 sm:text-sm"
            >
              See my work
            </a>
          </div>

          <nav
            aria-label="Primary links"
            className="flex flex-col items-end gap-1.5 sm:flex-row sm:items-center sm:gap-2.5 sm:pb-0.5"
          >
            <a
              ref={(el) => {
                uiSocialRefs.current.github = el;
              }}
              href={PROFILE.githubUrl}
              target="_blank"
              rel="noreferrer"
              onPointerEnter={() => setActiveSocial('github')}
              onPointerMove={handleSocialMove('github')}
              onPointerLeave={handleSocialLeave('github')}
              onFocus={() => setActiveSocial('github')}
              onBlur={handleSocialLeave('github')}
              className={`${socialBtnBase} rounded-sm active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ff5c39] ${
                activeSocial === 'github'
                  ? 'border-[#0d0d0d] bg-[#0d0d0d] text-[#fafaf7]'
                  : 'border-[#0d0d0d] bg-[#fafaf7] text-[#0d0d0d]'
              }`}
              style={{ willChange: 'transform' }}
            >
              {renderSocialBtnInner('github', activeSocial === 'github')}
            </a>
            <a
              ref={(el) => {
                uiSocialRefs.current.linkedin = el;
              }}
              href={PROFILE.linkedinUrl}
              target="_blank"
              rel="noreferrer"
              onPointerEnter={() => setActiveSocial('linkedin')}
              onPointerMove={handleSocialMove('linkedin')}
              onPointerLeave={handleSocialLeave('linkedin')}
              onFocus={() => setActiveSocial('linkedin')}
              onBlur={handleSocialLeave('linkedin')}
              className={`${socialBtnBase} rounded-sm active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ff5c39] ${
                activeSocial === 'linkedin'
                  ? 'border-[#5b3df5] bg-[#5b3df5] text-[#fafaf7]'
                  : 'border-[#0d0d0d] bg-[#fafaf7] text-[#0d0d0d]'
              }`}
              style={{ willChange: 'transform' }}
            >
              {renderSocialBtnInner('linkedin', activeSocial === 'linkedin')}
            </a>
            <button
              ref={(el) => {
                uiSocialRefs.current.resume = el;
              }}
              type="button"
              onClick={onOpenResume}
              onPointerEnter={() => setActiveSocial('resume')}
              onPointerMove={handleSocialMove('resume')}
              onPointerLeave={handleSocialLeave('resume')}
              onFocus={() => setActiveSocial('resume')}
              onBlur={handleSocialLeave('resume')}
              className={`${socialBtnBase} cursor-pointer rounded-sm active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ff5c39] ${
                activeSocial === 'resume'
                  ? 'border-[#4a2ee0] bg-[#4a2ee0] text-[#fafaf7]'
                  : 'border-[#5b3df5] bg-[#5b3df5] text-[#fafaf7]'
              }`}
              style={{ willChange: 'transform' }}
            >
              {renderSocialBtnInner('resume', activeSocial === 'resume')}
            </button>
          </nav>
        </div>
      </div>

      {/* ============================================================
          LAYER 2 (TOP, CLIPPED): CODE WORLD — Pure black #050505,
          soft cursor glow, concentric code rings, outlined Shock Surgent,
          pixel-aligned micro-detailed code portrait
         ============================================================ */}
      <div
        ref={codeLayerRef}
        aria-hidden="true"
        className="isolate z-20 pointer-events-none absolute inset-0 bg-[#050505] text-[#e8e8e8]"
        style={{ clipPath: 'inset(0 50% 0 0)', willChange: 'clip-path' }}
      >
        {/* Faint light dot field bending around cursor on Code world */}
        <HeroDotField variant="code" cursorPosRef={cursorPosRef} />

        {/* Soft cursor glow on Code side (desktop fine pointer only) */}
        <div
          ref={codeGlowRef}
          className="pointer-events-none absolute left-0 top-0 h-[340px] w-[340px] rounded-full opacity-0 transition-opacity duration-200"
          style={{
            background:
              'radial-gradient(circle, rgba(94,231,255,0.18) 0%, rgba(255,106,193,0.08) 42%, rgba(5,5,5,0) 72%)',
            willChange: 'transform, opacity',
          }}
        />

        {/* Subtle IDE line-number gutter + active-line cursor highlight */}
        <div className="relative hidden h-full border-r border-[rgba(232,232,232,0.12)] sm:flex sm:w-11 sm:flex-col sm:pr-2.5 sm:pt-4 sm:text-right sm:text-[11px] sm:leading-[22px] sm:text-[#6f6f6f] sm:tabular-nums">
          <div
            ref={gutterHighlightRef}
            aria-hidden="true"
            className="pointer-events-none absolute left-0 right-0 top-0 h-[22px] bg-[rgba(94,231,255,0.16)] opacity-0 transition-opacity duration-150"
            style={{ willChange: 'transform, opacity' }}
          />
          {CODE_GUTTER_LINES.map((n) => (
            <span key={n} className="relative z-10">
              {String(n).padStart(2, '0')}
            </span>
          ))}
        </div>

        {/* 6 floating outlined JSX tag twins aligned identically with the UI objects */}
        {FLOATING_ITEMS.map((item) => (
          <FloatingHeroObject
            key={`code-${item.id}`}
            item={item}
            world="code"
            outerRef={(el) => {
              codeFloatOuterRefs.current[item.id] = el;
            }}
            innerRef={(el) => {
              codeFloatRefs.current[item.id] = el;
            }}
          />
        ))}

        {/* Fading concentric thin code rings aligned 1:1 with the UI violet circle */}
        <div className={circleAnchorClass} style={circleSizeStyle}>
          <div ref={codeRingsRef} className="relative h-full w-full" style={{ willChange: 'transform' }}>
            {CODE_RINGS.map((ring, idx) => (
              <div
                key={idx}
                className="absolute inset-0 rounded-full"
                style={{
                  transform: `scale(${ring.scale})`,
                  border: `1px ${ring.dash} ${ring.border}`,
                }}
              />
            ))}
          </div>
        </div>

        {/* Desktop interactive name + synced 2-line code role (EXACT 30vw each, centered in free space) */}
        <div
          ref={codeNameDesktopRef}
          className="pointer-events-none absolute inset-0"
          style={{ willChange: 'transform' }}
        >
          <div className={`${sideBoxBaseClass}`} style={leftSideBoxStyle}>
            <span
              className="text-outline-hero flex w-full justify-between whitespace-nowrap leading-none"
              style={{ fontSize: `${nameFontPx}px` }}
            >
              {LEFT_WORD.split('').map((ch, i) => (
                <span
                  key={`cl-${i}`}
                  ref={(el) => {
                    codeLeftLettersRef.current[i] = el;
                  }}
                  className="inline-block will-change-transform"
                >
                  {ch}
                </span>
              ))}
            </span>

            {/* Left 2-line code role (reserved min-h for 2 lines, never wider than 30vw name) */}
            <div className={`mt-5 min-h-[2.68em] w-full text-center font-mono font-normal tracking-[-0.02em] ${desktopRoleSize}`}>
              {reducedMotion ? (
                <ul className="space-y-0.5 text-[13px] 2xl:text-[16px]">
                  {ROLES.map((r) => (
                    <li key={r}>
                      <span className="text-[#ff6ac1]">const</span>{' '}
                      <span className="text-[#e8e8e8]">role</span>{' '}
                      <span className="text-[#6f6f6f]">=</span>{' '}
                      <span className="text-[#ffe66d]">&quot;{r}&quot;</span>
                      <span className="text-[#6f6f6f]">;</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="space-y-0.5">
                  <div className="whitespace-nowrap">
                    <span className="text-[#ff6ac1]">const</span>{' '}
                    <span className="text-[#e8e8e8]">role</span>{' '}
                    <span className="text-[#6f6f6f]">=</span>
                  </div>
                  <div className="whitespace-nowrap">
                    <span className="text-[#ffe66d]">&quot;{typedRole}&quot;</span>
                    <span className="text-[#6f6f6f]">;</span>
                    <span className="ml-0.5 inline-block h-[0.88em] w-[2px] translate-y-[2px] bg-[#5ee7ff]" />
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className={`${sideBoxBaseClass}`} style={rightSideBoxStyle}>
            <span
              className="text-outline-hero flex w-full justify-between whitespace-nowrap leading-none"
              style={{ fontSize: `${nameFontPx}px` }}
            >
              {RIGHT_WORD.split('').map((ch, i) => (
                <span
                  key={`cr-${i}`}
                  ref={(el) => {
                    codeRightLettersRef.current[i] = el;
                  }}
                  className="inline-block will-change-transform"
                >
                  {ch}
                </span>
              ))}
            </span>
          </div>

          {/* Tablet fallback (640px–1199px) */}
          <div className={sideBoxTabletClass} style={{ left: '56px' }}>
            <span className={`text-outline-hero whitespace-nowrap ${nameFallbackSize}`}>
              {LEFT_WORD}
            </span>
            <p className="mt-3 text-xs text-[#ffe66d]">&quot;{typedRole}&quot;;</p>
          </div>
          <div className={sideBoxTabletClass} style={{ right: '56px' }}>
            <span className={`text-outline-hero whitespace-nowrap ${nameFallbackSize}`}>
              {RIGHT_WORD}
            </span>
          </div>
        </div>

        {/* Mobile name + role ABOVE portrait — OUTLINED Shock Surgent */}
        <div className="pointer-events-none absolute inset-x-0 top-[7svh] flex flex-col items-center justify-center px-3 text-center sm:hidden">
          <div className="flex flex-col items-center text-[clamp(2.7rem,12.2vw,4.2rem)] leading-[0.92] tracking-[0.01em]">
            <span className="text-outline-hero">{LEFT_WORD}</span>
            <span className="text-outline-hero">{RIGHT_WORD}</span>
          </div>
          <div className="mt-3 font-mono text-[14px] font-extrabold leading-snug text-[#ffe66d]">
            {reducedMotion ? (
              <div className="space-y-0.5 text-[12px]">
                {ROLES.map((r) => (
                  <p key={r}>{r}</p>
                ))}
              </div>
            ) : (
              <p className="min-h-[1.3em]">{typedRole}</p>
            )}
          </div>
        </div>

        {/* Centre portrait: pixel-aligned high-detail code portrait canvas */}
        <div className={portraitBoxClass}>
          <div ref={codePortraitRef} className="h-full w-full" style={{ willChange: 'transform' }}>
            <CodePortraitCanvas className="h-full w-full" cursorPosRef={cursorPosRef} />
          </div>
        </div>

        {/* Bottom bar — EXACT identical coordinates as UI layer */}
        <div className={`${bottomBarClass} border-t border-[rgba(232,232,232,0.16)] bg-[#050505] sm:border-t-0 sm:bg-transparent`}>
          <div className="flex max-w-[54%] flex-col items-start gap-2.5 sm:max-w-none sm:gap-3.5">
            {renderInteractiveTagline('code')}
            <span className="code-cta inline-flex items-center justify-center rounded-none border border-[#5ee7ff] bg-transparent px-4 py-2 text-[11px] font-extrabold text-[#5ee7ff] sm:px-5 sm:py-2.5 sm:text-sm">
              See my work
            </span>
          </div>

          <div className="flex flex-col items-end gap-1.5 sm:flex-row sm:items-center sm:gap-2.5 sm:pb-0.5">
            <span
              ref={(el) => {
                codeSocialRefs.current.github = el;
              }}
              className={`${socialBtnBase} rounded-none ${
                activeSocial === 'github'
                  ? 'border-[#ff6ac1] bg-[#ff6ac1] text-[#050505]'
                  : 'border-[#ff6ac1] bg-[#050505] text-[#ff6ac1]'
              }`}
              style={{ willChange: 'transform' }}
            >
              {renderSocialBtnInner('github', activeSocial === 'github')}
            </span>
            <span
              ref={(el) => {
                codeSocialRefs.current.linkedin = el;
              }}
              className={`${socialBtnBase} rounded-none ${
                activeSocial === 'linkedin'
                  ? 'border-[#ffe66d] bg-[#ffe66d] text-[#050505]'
                  : 'border-[#ffe66d] bg-[#050505] text-[#ffe66d]'
              }`}
              style={{ willChange: 'transform' }}
            >
              {renderSocialBtnInner('linkedin', activeSocial === 'linkedin')}
            </span>
            <span
              ref={(el) => {
                codeSocialRefs.current.resume = el;
              }}
              className={`${socialBtnBase} rounded-none ${
                activeSocial === 'resume'
                  ? 'border-[#5ee7ff] bg-[#4a2ee0] text-[#fafaf7]'
                  : 'border-[#5b3df5] bg-[#5b3df5] text-[#fafaf7]'
              }`}
              style={{ willChange: 'transform' }}
            >
              {renderSocialBtnInner('resume', activeSocial === 'resume')}
            </span>
          </div>
        </div>
      </div>

      {/* Keyboard & pointer hit layer for tagline "code" & "interfaces" buttons (always clickable at any split!) */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-[25] flex items-end justify-between gap-4 px-4 py-4 sm:px-8 sm:pl-[8vw] sm:pb-9 lg:pr-12 lg:pl-[8vw] lg:pb-10">
        <div className="flex max-w-[54%] flex-col items-start gap-2.5 sm:max-w-none sm:gap-3.5">
          <div
            onMouseLeave={resetTaglineMode}
            className="pointer-events-auto whitespace-nowrap text-[13px] font-normal leading-[1.28] tracking-[-0.02em] sm:text-[22px] sm:leading-[1.2] lg:text-[34px] lg:leading-[1.15]"
          >
            <span className="invisible" aria-hidden="true">I turn </span>
            <button
              type="button"
              aria-label="Inspect code world"
              onMouseEnter={activateCodeWord}
              onFocus={activateCodeWord}
              onBlur={resetTaglineMode}
              onClick={() => (taglineMode === 'code' ? resetTaglineMode() : activateCodeWord())}
              className="cursor-pointer bg-transparent text-transparent focus-visible:outline-2 focus-visible:outline-[#5ee7ff]"
            >
              code
            </button>
            <br />
            <span className="invisible" aria-hidden="true">into </span>
            <button
              type="button"
              aria-label="Inspect UI world"
              onMouseEnter={activateInterfacesWord}
              onFocus={activateInterfacesWord}
              onBlur={resetTaglineMode}
              onClick={() => (taglineMode === 'interfaces' ? resetTaglineMode() : activateInterfacesWord())}
              className="cursor-pointer bg-transparent text-transparent focus-visible:outline-2 focus-visible:outline-[#ff5c39]"
            >
              interfaces
            </button>
          </div>
          <span className="invisible px-4 py-2 text-[11px] sm:px-5 sm:py-2.5 sm:text-sm" aria-hidden="true">
            See my work
          </span>
        </div>
      </div>

      {/* ============================================================
          DIVIDER + STATIC 64px ROUND ORANGE HANDLE (Easy to grab!)
         ============================================================ */}
      <div
        ref={dividerRef}
        className="pointer-events-none absolute inset-0 z-30"
        style={{ transform: 'translate3d(50%, 0, 0)', willChange: 'transform' }}
      >
        <div className="absolute bottom-0 left-0 top-0 -ml-[1px] w-[2px] bg-[#ff5c39]" />

        <div
          data-grab-strip="true"
          onPointerDown={handleGrabStart}
          onPointerMove={handleGrabMove}
          onPointerUp={handleGrabEnd}
          onPointerCancel={handleGrabEnd}
          className="pointer-events-auto absolute bottom-0 left-0 top-0 w-11 -translate-x-1/2 cursor-ew-resize"
          style={{ touchAction: 'none' }}
        />

        <div
          role="slider"
          tabIndex={0}
          aria-label="Drag to split between Code world and UI world"
          aria-valuemin={4}
          aria-valuemax={96}
          aria-valuenow={splitAria}
          onKeyDown={handleKeyDown}
          onPointerDown={handleGrabStart}
          onPointerMove={handleGrabMove}
          onPointerUp={handleGrabEnd}
          onPointerCancel={handleGrabEnd}
          className="handle-btn pointer-events-auto absolute left-0 top-[68%] flex h-16 w-16 cursor-ew-resize items-center justify-center rounded-full border-2 border-[#050505] bg-[#ff5c39] text-[#fafaf7] sm:top-[64%]"
          style={{ touchAction: 'none' }}
        >
          <svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="square"
            strokeLinejoin="miter"
            aria-hidden="true"
          >
            <polyline points="9 6 3 12 9 18" />
            <polyline points="15 6 21 12 15 18" />
          </svg>
        </div>

        {/* Small "drag" hint beside the handle; disappears after first use */}
        {!hasDragged && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute left-11 top-[68%] -translate-y-1/2 bg-[#050505] px-2 py-0.5 font-mono text-[11px] font-normal tracking-[0.06em] text-[#e8e8e8] sm:top-[64%]"
          >
            drag
          </span>
        )}
      </div>
    </section>
  );
}
