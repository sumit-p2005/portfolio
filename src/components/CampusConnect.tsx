import { useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import { ExternalLink, Lock } from 'lucide-react';
import { CAMPUS_CONNECT } from '../data/portfolio';

gsap.registerPlugin(ScrollTrigger, useGSAP);

const FEATURES = CAMPUS_CONNECT.features;

export function CampusConnect() {
  const sectionRef = useRef<HTMLElement>(null);
  const browserRef = useRef<HTMLDivElement>(null);
  const phoneRef = useRef<HTMLDivElement>(null);
  const [activeIdx, setActiveIdx] = useState(0);

  const active = FEATURES[activeIdx];

  useGSAP(
    () => {
      const root = sectionRef.current;
      if (!root) return;

      const mm = gsap.matchMedia();

      mm.add('(min-width: 1024px) and (prefers-reduced-motion: no-preference)', () => {
        const tl = gsap.timeline({
          scrollTrigger: {
            trigger: root,
            start: 'top top',
            end: '+=2200',
            pin: true,
            scrub: 0.5,
            onUpdate: (self) => {
              const next = Math.min(
                FEATURES.length - 1,
                Math.floor(self.progress * FEATURES.length)
              );
              setActiveIdx(next);
            },
          },
        });

        tl.fromTo(
          browserRef.current,
          { rotateY: -9, rotateX: 3 },
          { rotateY: 6, rotateX: -2, ease: 'none' },
          0
        ).fromTo(
          phoneRef.current,
          { rotateY: 12, y: 12 },
          { rotateY: -8, y: -10, ease: 'none' },
          0
        );
      });

      return () => mm.revert();
    },
    { scope: sectionRef }
  );

  return (
    <section
      ref={sectionRef}
      id="campus-connect"
      className="relative overflow-x-clip border-t border-[#0d0d0d]/15 bg-[#050505] text-[#e8e8e8]"
    >
      {/* Sized cleanly to fit title, all 4 feature tabs, and BOTH mockups in ONE 100svh screen */}
      <div className="mx-auto flex max-w-6xl flex-col justify-center px-5 py-10 sm:px-8 lg:h-[100svh] lg:py-8 lg:px-10">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="mb-1 text-xs text-[#b8b8b8]">
              Co-developer with {CAMPUS_CONNECT.collaborator}
            </p>
            <h2 className="font-display-name text-[clamp(1.7rem,4vw,3.1rem)] leading-none text-[#fafaf7]">
              Campus Connect LPU
            </h2>
          </div>
          <a
            href={CAMPUS_CONNECT.url}
            target="_blank"
            rel="noreferrer"
            className="hero-action-btn inline-flex items-center gap-2 rounded-full bg-[#ff5c39] px-4 py-2 text-xs font-extrabold text-[#fafaf7] sm:text-sm"
          >
            lpucampusconnect.in
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </div>

        <div className="grid items-center gap-6 lg:grid-cols-[0.82fr_1.18fr] lg:gap-8">
          {/* Feature selector column — high-contrast readable inactive cards */}
          <div className="space-y-2" role="tablist" aria-label="Campus Connect features">
            {FEATURES.map((f, i) => {
              const sel = i === activeIdx;
              return (
                <button
                  key={f.id}
                  type="button"
                  role="tab"
                  aria-selected={sel}
                  onClick={() => setActiveIdx(i)}
                  className={`hero-action-btn block w-full cursor-pointer border p-3.5 text-left ${
                    sel
                      ? 'border-[#5ee7ff] bg-[#5b3df5] text-[#fafaf7]'
                      : 'border-[#e8e8e8]/30 bg-[#121212] text-[#e8e8e8] hover:border-[#e8e8e8]/65'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold sm:text-sm">{f.title}</span>
                    {!f.isPublic && (
                      <span className="inline-flex shrink-0 items-center gap-1 bg-[#ffe66d] px-2 py-0.5 text-[10px] font-extrabold text-[#050505]">
                        <Lock className="h-2.5 w-2.5" aria-hidden="true" />
                        Sign-in
                      </span>
                    )}
                  </div>
                  <p
                    className={`mt-1 text-[11px] leading-relaxed sm:text-xs ${
                      sel ? 'text-[#fafaf7]/95' : 'text-[#c4c4c4]'
                    }`}
                  >
                    {f.description}
                  </p>
                </button>
              );
            })}
          </div>

          {/* 3D Rotating Browser + Phone Mockups (compact so both sit cleanly on one screen) */}
          <div className="relative py-2 lg:pr-6" style={{ perspective: '1400px' }}>
            <div
              ref={browserRef}
              className="overflow-hidden border border-[#e8e8e8]/35 bg-[#050505]"
              style={{ transformStyle: 'preserve-3d', willChange: 'transform' }}
            >
              <div className="flex items-center justify-between border-b border-[#e8e8e8]/18 px-3 py-1.5 text-[11px] text-[#c4c4c4]">
                <span className="truncate">{active.route.replace('https://', '')}</span>
                <span className="shrink-0 text-[#5ee7ff]">{active.label}</span>
              </div>
              <div className="aspect-[16/10] max-h-[54svh] w-full bg-[#050505]">
                <img
                  key={active.id}
                  src={active.screenshot}
                  alt={active.label}
                  className="h-full w-full object-cover object-top"
                />
              </div>
            </div>

            <div
              ref={phoneRef}
              className="mt-4 overflow-hidden border-2 border-[#e8e8e8]/35 bg-[#050505] sm:absolute sm:-bottom-4 sm:right-0 sm:mt-0 sm:w-[155px] lg:w-[168px]"
              style={{ transformStyle: 'preserve-3d', willChange: 'transform' }}
            >
              <div className="flex justify-center border-b border-[#e8e8e8]/15 py-1">
                <span className="h-1 w-8 bg-[#8a8a8a]" aria-hidden="true" />
              </div>
              {active.isPublic && active.mobileScreenshot ? (
                <div className="aspect-[9/14] w-full bg-[#050505]">
                  <img
                    key={`m-${active.id}`}
                    src={active.mobileScreenshot}
                    alt={`${active.title} on mobile`}
                    className="h-full w-full object-cover object-left-top"
                  />
                </div>
              ) : (
                <div className="space-y-1.5 p-2.5 text-[10px]">
                  <div className="flex items-center gap-1 font-extrabold text-[#ffe66d]">
                    <Lock className="h-3 w-3" aria-hidden="true" />
                    <span>After sign-in</span>
                  </div>
                  {'lockedSlots' in active &&
                    active.lockedSlots.map((slot) => (
                      <div
                        key={slot}
                        className="border border-dashed border-[#e8e8e8]/35 p-1.5 text-[9.5px] leading-snug text-[#e8e8e8]"
                      >
                        {slot}
                      </div>
                    ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
