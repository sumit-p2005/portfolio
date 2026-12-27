import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Check, Copy, ExternalLink, RotateCw, Smartphone } from 'lucide-react';
import { PROFILE } from '../data/portfolio';
import { CodeToUiWipe } from './CodeToUiWipe';

const LanyardCanvas = lazy(() => import('./LanyardCanvas'));

const CODE_SNIPPET = `export const contact = {
  email: "${PROFILE.email}",
  linkedin: "${PROFILE.linkedinUrl}",
  github: "${PROFILE.githubUrl}"
};`;

interface IOSDeviceOrientationEvent extends DeviceOrientationEvent {
  requestPermission?: () => Promise<'granted' | 'denied'>;
}

export function ContactLanyard() {
  const [copied, setCopied] = useState(false);
  const [flipped, setFlipped] = useState(false);
  const [resetSignal, setResetSignal] = useState(0);
  const [load3D, setLoad3D] = useState(false);
  const [inView, setInView] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [tiltState, setTiltState] = useState<'unavailable' | 'off' | 'active' | 'denied'>('off');
  const stageRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Keep tilt strictly OFF until the user taps "Enable tilt"
  useEffect(() => {
    if (reducedMotion || typeof window === 'undefined' || !('DeviceOrientationEvent' in window)) {
      setTiltState('unavailable');
    } else {
      setTiltState((cur) => (cur === 'active' || cur === 'denied' ? cur : 'off'));
    }
  }, [reducedMotion]);

  const requestTiltPermission = async () => {
    try {
      const ctor = window.DeviceOrientationEvent as unknown as IOSDeviceOrientationEvent;
      if (typeof ctor?.requestPermission === 'function') {
        const res = await ctor.requestPermission();
        setTiltState(res === 'granted' ? 'active' : 'denied');
      } else {
        setTiltState('active');
      }
    } catch {
      setTiltState('denied');
    }
  };

  // Lazy-load near Contact + pause Rapier physics when off-screen
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;

    const loadObs = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setLoad3D(true);
          loadObs.disconnect();
        }
      },
      { rootMargin: '250px' }
    );
    loadObs.observe(el);

    const viewObs = new IntersectionObserver(
      (entries) => {
        setInView(entries.some((e) => e.isIntersecting));
      },
      { threshold: 0.02 }
    );
    viewObs.observe(el);

    return () => {
      loadObs.disconnect();
      viewObs.disconnect();
    };
  }, []);

  const copyEmail = async () => {
    try {
      await navigator.clipboard.writeText(PROFILE.email);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked
    }
  };

  return (
    <CodeToUiWipe
      id="contact"
      codeFile="contact.ts"
      codeSnippet={CODE_SNIPPET}
      uiBgClass="bg-[#050505] text-[#e8e8e8]"
    >
      <div className="relative overflow-hidden">
        {/* Left column sits above canvas with pointer-events-none on wrapper so right side stays draggable */}
        <div className="pointer-events-none relative z-10 mx-auto max-w-6xl px-5 pb-6 pt-20 sm:px-8 sm:pt-24 lg:min-h-[820px] lg:px-12 lg:pb-24">
          <h2 className="mb-10 text-[clamp(2.2rem,6vw,4.5rem)] font-extrabold leading-[0.95] tracking-[-0.04em] text-[#fafaf7]">
            Contact
          </h2>

          <div className="pointer-events-auto max-w-md space-y-5 lg:w-[44%]">
            <div className="border border-[rgba(232,232,232,0.28)] bg-[#0c0c0c] p-6 sm:p-7">
              <p className="text-xs text-[#b8b8b8]">Email</p>
              <a
                href={`mailto:${PROFILE.email}`}
                className="mt-2 block break-all text-lg font-extrabold text-[#ffe66d] hover:underline sm:text-xl"
              >
                {PROFILE.email}
              </a>
              <div className="mt-5 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={copyEmail}
                  className="hero-action-btn inline-flex cursor-pointer items-center gap-2 bg-[#ff5c39] px-4 py-2.5 text-xs font-extrabold text-[#fafaf7]"
                >
                  {copied ? (
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  {copied ? 'Copied' : 'Copy email'}
                </button>
                <a
                  href={`mailto:${PROFILE.email}`}
                  className="hero-action-btn inline-flex items-center border border-[#5ee7ff] px-4 py-2.5 text-xs font-extrabold text-[#5ee7ff] hover:bg-[#5ee7ff] hover:text-[#050505]"
                >
                  Send email
                </a>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <a
                href={PROFILE.linkedinUrl}
                target="_blank"
                rel="noreferrer"
                className="hero-action-btn flex items-center justify-between border border-[rgba(232,232,232,0.25)] bg-[#050505] px-4 py-3.5 text-sm font-extrabold text-[#ff6ac1] hover:border-[#ff6ac1]"
              >
                <span>LinkedIn</span>
                <ExternalLink className="h-4 w-4" aria-hidden="true" />
              </a>
              <a
                href={PROFILE.githubUrl}
                target="_blank"
                rel="noreferrer"
                className="hero-action-btn flex items-center justify-between border border-[rgba(232,232,232,0.25)] bg-[#050505] px-4 py-3.5 text-sm font-extrabold text-[#5ee7ff] hover:border-[#5ee7ff]"
              >
                <span>GitHub</span>
                <ExternalLink className="h-4 w-4" aria-hidden="true" />
              </a>
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => setFlipped((f) => !f)}
                className="hero-action-btn inline-flex cursor-pointer items-center gap-2 border border-[#e8e8e8]/30 bg-[#050505] px-4 py-2 text-xs font-extrabold text-[#e8e8e8]"
              >
                <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
                {flipped ? 'Show front' : 'Flip ID card'}
              </button>
              <button
                type="button"
                onClick={() => setResetSignal((n) => n + 1)}
                className="hero-action-btn cursor-pointer border border-[#e8e8e8]/20 bg-[#050505] px-4 py-2 text-xs text-[#b8b8b8] hover:text-[#e8e8e8]"
              >
                Reset swing
              </button>
              {tiltState === 'off' && !reducedMotion && (
                <button
                  type="button"
                  onClick={requestTiltPermission}
                  className="hero-action-btn inline-flex cursor-pointer items-center gap-2 border border-[#5b3df5] bg-[#050505] px-4 py-2 text-xs font-extrabold text-[#c8bcff] hover:bg-[#5b3df5] hover:text-[#fafaf7]"
                >
                  <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />
                  Enable tilt
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Transparent borderless canvas covering the entire right side on desktop */}
        <div
          ref={stageRef}
          className="relative h-[540px] w-full lg:absolute lg:inset-y-0 lg:left-[40%] lg:right-0 lg:z-0 lg:h-auto lg:w-auto"
          aria-label="3D swinging ID card on elastic lanyard"
        >
          {load3D ? (
            <Suspense
              fallback={
                <div className="flex h-full items-center justify-center text-xs text-[#b8b8b8]">
                  Loading 3D ID card...
                </div>
              }
            >
              <LanyardCanvas
                flipped={flipped}
                onToggleFlip={() => setFlipped((f) => !f)}
                resetSignal={resetSignal}
                inView={inView}
                tiltEnabled={tiltState === 'active'}
                reducedMotion={reducedMotion}
                onTelemetry={(speed, angSpeed, sleeping, dist) => {
                  const el = stageRef.current;
                  if (!el) return;
                  el.dataset.speed = speed.toFixed(4);
                  el.dataset.angspeed = angSpeed.toFixed(4);
                  el.dataset.sleeping = String(sleeping);
                  el.dataset.dist = dist.toFixed(3);
                }}
              />
            </Suspense>
          ) : (
            <div className="flex h-full items-center justify-center text-xs text-[#b8b8b8]">
              3D ID card
            </div>
          )}
          <span className="pointer-events-none absolute bottom-1 right-5 text-[11px] text-[#b8b8b8]/75 lg:bottom-8 lg:right-12">
            Drag to swing · Click to flip
          </span>
        </div>
      </div>
    </CodeToUiWipe>
  );
}
