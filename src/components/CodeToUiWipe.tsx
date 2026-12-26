import { useRef, type ReactNode } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';

gsap.registerPlugin(ScrollTrigger, useGSAP);

interface CodeToUiWipeProps {
  id: string;
  codeFile: string;
  codeSnippet: string;
  uiBgClass?: string;
  children: ReactNode;
  /** Disable scroll wipe overlay on pinned sections so ScrollTrigger pins cleanly */
  noOverlayWipe?: boolean;
}

function renderCodeLine(line: string, index: number) {
  const trimmed = line.trim();
  if (trimmed.startsWith('//') || trimmed.startsWith('#')) {
    return (
      <span className="text-[#6f6f6f]">{line || ' '}</span>
    );
  }
  const regex = /("[^"]*"|'[^']*'|\b(?:const|export|return|function|git|log|await|async|true|false|null)\b|\b\d+(?:\.\d+)?%?\b)/g;
  const nodes: ReactNode[] = [];
  let last = 0;
  let m: RegExpExecArray | null;
  let k = 0;
  while ((m = regex.exec(line)) !== null) {
    if (m.index > last) {
      nodes.push(<span key={`t-${k++}`}>{line.slice(last, m.index)}</span>);
    }
    const tok = m[0];
    const cls =
      tok.startsWith('"') || tok.startsWith("'")
        ? 'text-[#ffe66d]'
        : /^\d/.test(tok)
          ? 'text-[#5ee7ff]'
          : 'text-[#ff6ac1]';
    nodes.push(
      <span key={`h-${k++}`} className={cls}>
        {tok}
      </span>
    );
    last = regex.lastIndex;
  }
  if (last < line.length) {
    nodes.push(<span key={`e-${index}`}>{line.slice(last)}</span>);
  }
  return nodes.length ? nodes : ' ';
}

/**
 * Horizontal Code -> UI scroll compiler wrapper.
 * As the section enters the viewport, the pure-black #050505 Code overlay
 * wipes left-to-right off the screen with a sharp 2px coral scanline.
 */
export function CodeToUiWipe({
  id,
  codeFile,
  codeSnippet,
  uiBgClass = 'bg-[#fafaf7] text-[#0d0d0d]',
  children,
  noOverlayWipe = false,
}: CodeToUiWipeProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const codeLayerRef = useRef<HTMLDivElement>(null);
  const scanlineRef = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      if (noOverlayWipe) return;
      const section = sectionRef.current;
      const overlay = codeLayerRef.current;
      const scanline = scanlineRef.current;
      if (!section || !overlay || !scanline) return;

      const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (prefersReduced) {
        gsap.set(overlay, { clipPath: 'inset(0 0 0 100%)', autoAlpha: 0 });
        gsap.set(scanline, { autoAlpha: 0 });
        return;
      }

      const state = { p: 0 };
      const apply = () => {
        const pct = state.p * 100;
        overlay.style.clipPath = `inset(0 0 0 ${pct}%)`;
        scanline.style.transform = `translate3d(${pct}%, 0, 0)`;
        scanline.style.opacity = state.p > 0.01 && state.p < 0.99 ? '1' : '0';
        overlay.style.visibility = state.p >= 0.995 ? 'hidden' : 'visible';
      };
      apply();

      gsap.to(state, {
        p: 1,
        ease: 'none',
        onUpdate: apply,
        scrollTrigger: {
          trigger: section,
          start: 'top 84%',
          end: 'top 22%',
          scrub: 0.35,
        },
      });
    },
    { scope: sectionRef, dependencies: [noOverlayWipe] }
  );

  const lines = codeSnippet.trimEnd().split('\n');

  return (
    <section
      ref={sectionRef}
      id={id}
      className={`relative overflow-x-clip border-t border-[#0d0d0d]/15 ${uiBgClass}`}
    >
      {/* Live UI Layer */}
      <div className="relative z-10">{children}</div>

      {/* Horizontal-wipe Code Layer (scroll compiles left -> right into UI) */}
      {!noOverlayWipe && (
        <>
          <div
            ref={codeLayerRef}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-center bg-[#050505] px-5 py-12 text-[#e8e8e8] sm:px-10 lg:px-16"
            style={{ clipPath: 'inset(0 0 0 0%)', willChange: 'clip-path' }}
          >
            <div className="mx-auto w-full max-w-6xl border border-[rgba(232,232,232,0.16)] bg-[#050505]">
              <div className="flex items-center justify-between border-b border-[rgba(232,232,232,0.14)] px-4 py-2 text-[11px] text-[#6f6f6f]">
                <span>{codeFile}</span>
                <span className="text-[#5ee7ff]">compiling on scroll...</span>
              </div>
              <pre className="overflow-hidden p-4 text-[11px] leading-[1.7] sm:p-6 sm:text-[13px]">
                <code>
                  {lines.map((line, i) => (
                    <div key={i} className="grid grid-cols-[2rem_1fr] gap-3">
                      <span className="select-none text-right tabular-nums text-[#6f6f6f]">
                        {String(i + 1).padStart(2, '0')}
                      </span>
                      <span className="truncate">{renderCodeLine(line, i)}</span>
                    </div>
                  ))}
                </code>
              </pre>
            </div>
          </div>

          <div
            ref={scanlineRef}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-30 opacity-0"
            style={{ willChange: 'transform, opacity' }}
          >
            <div className="h-full w-[2px] bg-[#ff5c39]" />
          </div>
        </>
      )}
    </section>
  );
}
