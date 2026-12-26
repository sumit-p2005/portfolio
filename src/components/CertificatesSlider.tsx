import { useRef } from 'react';
import { ChevronLeft, ChevronRight, ExternalLink } from 'lucide-react';
import { CERTIFICATES } from '../data/portfolio';
import { CodeToUiWipe } from './CodeToUiWipe';

const CODE_SNIPPET = `export const certificates = [
${CERTIFICATES.map((c) => `  { title: "${c.title}", issuer: "${c.issuer}", status: "${c.status}" }`).join(',\n')}
];`;

export function CertificatesSlider() {
  const railRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef({ active: false, x: 0, scrollLeft: 0 });

  const nudge = (dir: -1 | 1) => {
    const rail = railRef.current;
    if (!rail) return;
    rail.scrollBy({ left: dir * Math.min(360, rail.clientWidth * 0.85), behavior: 'smooth' });
  };

  return (
    <CodeToUiWipe
      id="certificates"
      codeFile="certificates.ts"
      codeSnippet={CODE_SNIPPET}
      uiBgClass="bg-[#fafaf7] text-[#0d0d0d]"
    >
      <div className="mx-auto max-w-6xl px-5 py-20 sm:px-8 sm:py-28 lg:px-12">
        <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
          <h2 className="text-[clamp(2.2rem,6vw,4.5rem)] font-extrabold leading-[0.95] tracking-[-0.04em]">
            Certificates
          </h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => nudge(-1)}
              aria-label="Previous certificates"
              className="hero-action-btn inline-flex h-10 w-10 cursor-pointer items-center justify-center border border-[#0d0d0d] bg-[#fafaf7] hover:bg-[#0d0d0d] hover:text-[#fafaf7]"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => nudge(1)}
              aria-label="Next certificates"
              className="hero-action-btn inline-flex h-10 w-10 cursor-pointer items-center justify-center border border-[#0d0d0d] bg-[#fafaf7] hover:bg-[#0d0d0d] hover:text-[#fafaf7]"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div
          ref={railRef}
          onPointerDown={(e) => {
            if (e.pointerType !== 'mouse' || !railRef.current) return;
            dragRef.current = { active: true, x: e.clientX, scrollLeft: railRef.current.scrollLeft };
            railRef.current.setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            if (!dragRef.current.active || !railRef.current) return;
            railRef.current.scrollLeft = dragRef.current.scrollLeft - (e.clientX - dragRef.current.x);
          }}
          onPointerUp={(e) => {
            dragRef.current.active = false;
            if (railRef.current?.hasPointerCapture(e.pointerId)) {
              railRef.current.releasePointerCapture(e.pointerId);
            }
          }}
          className="flex cursor-grab snap-x snap-mandatory gap-4 overflow-x-auto pb-4 active:cursor-grabbing"
          style={{ scrollbarWidth: 'none', touchAction: 'pan-x pan-y' }}
        >
          {CERTIFICATES.map((cert, i) => (
            <article
              key={cert.id}
              className={`flex min-w-[270px] max-w-[330px] flex-1 shrink-0 snap-start flex-col justify-between border border-[#0d0d0d] p-6 ${
                i === 3 ? 'bg-[#050505] text-[#e8e8e8]' : 'bg-[#fafaf7] text-[#0d0d0d]'
              }`}
            >
              <div>
                <span
                  className={`inline-block px-2 py-0.5 text-[11px] font-extrabold ${
                    cert.status === 'Completed'
                      ? 'bg-[#5b3df5] text-[#fafaf7]'
                      : 'bg-[#ffe66d] text-[#050505]'
                  }`}
                >
                  {cert.status}
                </span>
                <h3 className="mt-4 text-lg font-extrabold">{cert.title}</h3>
                <p className={`mt-1 text-xs ${i === 3 ? 'text-[#6f6f6f]' : 'text-[#0d0d0d]/70'}`}>
                  {cert.issuer}
                </p>
              </div>
              <div className="mt-8 border-t border-current/20 pt-4">
                {cert.url ? (
                  <a
                    href={cert.url}
                    target="_blank"
                    rel="noreferrer"
                    onPointerDown={(e) => e.stopPropagation()}
                    className="hero-action-btn inline-flex items-center gap-1.5 bg-[#ff5c39] px-3.5 py-2 text-xs font-extrabold text-[#fafaf7]"
                  >
                    View certificate
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                ) : (
                  <span className="text-xs text-[#5ee7ff]">Currently pursuing</span>
                )}
              </div>
            </article>
          ))}
        </div>
      </div>
    </CodeToUiWipe>
  );
}
