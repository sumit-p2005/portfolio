import { useEffect, useRef, useState } from 'react';
import { ACHIEVEMENTS } from '../data/portfolio';
import { CodeToUiWipe } from './CodeToUiWipe';

const CODE_SNIPPET = `export const achievements = [
  { rank: "Top 1,000 / 50,000+", percentile: "2%", event: "Hack2Skill × Google Virtual PromptWars" },
  { solved: "50+", platforms: ["LeetCode", "HackerRank"], since: "Jan 2026" }
];`;

function GiantCounter({ target, prefix = '', suffix = '' }: { target: number; prefix?: string; suffix?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [n, setN] = useState(0);
  const ran = useRef(false);

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      setN(target);
      return;
    }
    const el = ref.current;
    if (!el) return;
    let raf = 0;

    const obs = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting) && !ran.current) {
          ran.current = true;
          const start = performance.now();
          const duration = 900;
          const step = (now: number) => {
            const p = Math.min(1, (now - start) / duration);
            const eased = 1 - Math.pow(1 - p, 3);
            setN(Math.round(eased * target));
            if (p < 1) raf = requestAnimationFrame(step);
          };
          raf = requestAnimationFrame(step);
          obs.disconnect();
        }
      },
      { threshold: 0.3 }
    );
    obs.observe(el);
    return () => {
      obs.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [target]);

  return (
    <span ref={ref} className="tabular-nums">
      {prefix}
      {n.toLocaleString()}
      {suffix}
    </span>
  );
}

export function Achievements() {
  return (
    <CodeToUiWipe
      id="achievements"
      codeFile="achievements.json"
      codeSnippet={CODE_SNIPPET}
      uiBgClass="bg-[#fafaf7] text-[#0d0d0d]"
    >
      <div className="mx-auto max-w-6xl px-5 py-20 sm:px-8 sm:py-28 lg:px-12">
        <h2 className="mb-12 text-[clamp(2.2rem,6vw,4.5rem)] font-extrabold leading-[0.95] tracking-[-0.04em]">
          Achievements
        </h2>

        <div className="grid gap-6 md:grid-cols-2">
          {ACHIEVEMENTS.map((item, i) => (
            <div
              key={item.id}
              className={`border border-[#0d0d0d] p-8 sm:p-10 ${
                i === 0 ? 'bg-[#5b3df5] text-[#fafaf7]' : 'bg-[#050505] text-[#e8e8e8]'
              }`}
            >
              <p className="text-[clamp(2.8rem,7vw,5.25rem)] font-extrabold leading-none tracking-[-0.04em]">
                <GiantCounter target={item.target} prefix={item.prefix} suffix={item.suffix} />
              </p>
              <p className="mt-4 text-base font-extrabold sm:text-lg">{item.headline}</p>
              <p className={`mt-2 text-xs leading-relaxed sm:text-sm ${i === 0 ? 'text-[#fafaf7]/85' : 'text-[#ffe66d]'}`}>
                {item.detail}
              </p>
              <p className={`mt-1 text-xs ${i === 0 ? 'text-[#fafaf7]/70' : 'text-[#6f6f6f]'}`}>
                {item.note}
              </p>
            </div>
          ))}
        </div>
      </div>
    </CodeToUiWipe>
  );
}
