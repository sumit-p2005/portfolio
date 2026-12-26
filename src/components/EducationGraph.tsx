import { useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import { EDUCATION } from '../data/portfolio';
import { CodeToUiWipe } from './CodeToUiWipe';

gsap.registerPlugin(ScrollTrigger, useGSAP);

const CODE_SNIPPET = `git log --graph --oneline education

* 962btech (HEAD -> main) B.Tech CSE · LPU (2025–2029) | CGPA 9.62
* 826xii24 (origin/xii)   Class XII · Shri L S Memorial, Bhopal | 82.6%
* 854x2022 (init)         Class X · People's Public School, Bhopal | 85.4%`;

export function EducationGraph() {
  const wrapRef = useRef<HTMLDivElement>(null);
  const pathRef = useRef<SVGPathElement>(null);

  useGSAP(
    () => {
      const path = pathRef.current;
      const wrap = wrapRef.current;
      if (!path || !wrap) return;

      const length = path.getTotalLength();
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (reduced) {
        gsap.set(path, { strokeDasharray: length, strokeDashoffset: 0 });
        return;
      }

      gsap.fromTo(
        path,
        { strokeDasharray: length, strokeDashoffset: length },
        {
          strokeDashoffset: 0,
          ease: 'none',
          scrollTrigger: {
            trigger: wrap,
            start: 'top 75%',
            end: 'bottom 55%',
            scrub: 0.45,
          },
        }
      );
    },
    { scope: wrapRef }
  );

  return (
    <CodeToUiWipe
      id="education"
      codeFile="education.sh"
      codeSnippet={CODE_SNIPPET}
      uiBgClass="bg-[#050505] text-[#e8e8e8]"
    >
      <div className="mx-auto max-w-6xl px-5 py-20 sm:px-8 sm:py-28 lg:px-12">
        <p className="mb-2 text-xs text-[#6f6f6f]">// git log --graph education</p>
        <h2 className="mb-12 text-[clamp(2.2rem,6vw,4.5rem)] font-extrabold leading-[0.95] tracking-[-0.04em] text-[#fafaf7]">
          Education
        </h2>

        <div ref={wrapRef} className="relative pl-12 sm:pl-16">
          {/* Scroll-drawing SVG git branch line */}
          <svg
            aria-hidden="true"
            viewBox="0 0 24 400"
            preserveAspectRatio="none"
            className="absolute bottom-6 left-2 top-6 h-[calc(100%-3rem)] w-6 overflow-visible sm:left-4"
          >
            <path
              d="M12 0 L12 400"
              fill="none"
              stroke="rgba(232,232,232,0.14)"
              strokeWidth="3"
            />
            <path
              ref={pathRef}
              d="M12 0 L12 400"
              fill="none"
              stroke="#5ee7ff"
              strokeWidth="3"
            />
          </svg>

          <ol className="space-y-8">
            {EDUCATION.map((item, idx) => (
              <li key={item.hash} className="relative">
                {/* Commit node dot */}
                <span
                  aria-hidden="true"
                  className={`absolute -left-[40px] top-6 h-5 w-5 rounded-full border-2 sm:-left-[48px] ${
                    idx === 0
                      ? 'border-[#ff5c39] bg-[#ff5c39]'
                      : 'border-[#5ee7ff] bg-[#050505]'
                  }`}
                />

                <div className="border border-[rgba(232,232,232,0.2)] bg-[#050505] p-6 sm:p-8">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-extrabold text-[#ff6ac1]">{item.hash}</span>
                      <span className="border border-[#5ee7ff]/40 px-2 py-0.5 text-[#5ee7ff]">
                        {item.branch}
                      </span>
                    </div>
                    <span className="tabular-nums text-[#6f6f6f]">{item.period}</span>
                  </div>

                  <div className="mt-4 flex flex-wrap items-baseline justify-between gap-3">
                    <div>
                      <h3 className="text-lg font-extrabold text-[#fafaf7] sm:text-xl">
                        {item.degree}
                      </h3>
                      <p className="mt-1 text-xs text-[#e8e8e8]/70 sm:text-sm">
                        {item.school}, {item.location}
                      </p>
                    </div>
                    <span className="bg-[#ffe66d] px-3 py-1 text-xs font-extrabold tabular-nums text-[#050505]">
                      {item.score}
                    </span>
                  </div>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </CodeToUiWipe>
  );
}
