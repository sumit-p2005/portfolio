import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ALL_SKILLS, SKILL_GROUPS } from '../data/portfolio';
import { CodeToUiWipe } from './CodeToUiWipe';

gsap.registerPlugin(ScrollTrigger);

const ROW_TOP = ALL_SKILLS.slice(0, 8);
const ROW_BOTTOM = ALL_SKILLS.slice(8);

const CODE_SNIPPET = `export const stack = [
  "C", "C++", "Python", "Java (basic)", "SQL",
  "HTML", "CSS", "JavaScript",
  "PostgreSQL", "MongoDB",
  "Git", "GitHub", "VS Code", "Antigravity", "Claude Code"
];`;

export function SkillsMarquee() {
  const row1Ref = useRef<HTMLDivElement>(null);
  const row2Ref = useRef<HTMLDivElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const r1 = row1Ref.current;
    const r2 = row2Ref.current;
    if (!r1 || !r2) return;

    let pos1 = 0;
    let pos2 = -50;
    let boost = 0;
    let visible = true;
    let rafId = 0;

    const obs = new IntersectionObserver(
      (entries) => {
        visible = entries.some((e) => e.isIntersecting);
      },
      { threshold: 0.05 }
    );
    if (wrapRef.current) obs.observe(wrapRef.current);

    const st = ScrollTrigger.create({
      trigger: wrapRef.current,
      start: 'top bottom',
      end: 'bottom top',
      onUpdate: (self) => {
        const vel = Math.min(2800, Math.abs(self.getVelocity()));
        boost = Math.max(boost, vel / 900);
      },
    });

    const tick = () => {
      if (visible) {
        const speed = 0.03 + boost * 0.12;
        pos1 -= speed;
        pos2 += speed;
        if (pos1 <= -50) pos1 += 50;
        if (pos2 >= 0) pos2 -= 50;

        r1.style.transform = `translate3d(${pos1}%, 0, 0)`;
        r2.style.transform = `translate3d(${pos2}%, 0, 0)`;
        boost *= 0.92;
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      obs.disconnect();
      st.kill();
    };
  }, []);

  return (
    <CodeToUiWipe
      id="skills"
      codeFile="skills.ts"
      codeSnippet={CODE_SNIPPET}
      uiBgClass="bg-[#050505] text-[#e8e8e8]"
    >
      <div ref={wrapRef} className="overflow-hidden py-20 sm:py-24">
        <div className="mx-auto mb-10 max-w-6xl px-5 sm:px-8 lg:px-12">
          <h2 className="text-[clamp(2.2rem,6vw,4.5rem)] font-extrabold leading-[0.95] tracking-[-0.04em] text-[#fafaf7]">
            Skills
          </h2>
        </div>

        {/* Smaller, cleaner moving rows */}
        <div className="space-y-3 border-y border-[rgba(232,232,232,0.18)] py-6">
          <div className="overflow-hidden">
            <div
              ref={row1Ref}
              className="flex w-max items-center whitespace-nowrap will-change-transform"
            >
              {[...ROW_TOP, ...ROW_TOP].map((skill, i) => (
                <span
                  key={`t-${i}`}
                  className={`px-5 text-[clamp(1.5rem,3.4vw,3rem)] font-extrabold leading-none tracking-[-0.03em] sm:px-7 ${
                    i % 3 === 0
                      ? 'text-[#5ee7ff]'
                      : i % 3 === 1
                        ? 'text-[#fafaf7]'
                        : 'text-outline-code'
                  }`}
                >
                  {skill}
                </span>
              ))}
            </div>
          </div>

          <div className="overflow-hidden">
            <div
              ref={row2Ref}
              className="flex w-max items-center whitespace-nowrap will-change-transform"
              style={{ transform: 'translate3d(-50%, 0, 0)' }}
            >
              {[...ROW_BOTTOM, ...ROW_BOTTOM].map((skill, i) => (
                <span
                  key={`b-${i}`}
                  className={`px-5 text-[clamp(1.5rem,3.4vw,3rem)] font-extrabold leading-none tracking-[-0.03em] sm:px-7 ${
                    i % 3 === 0
                      ? 'text-[#ff6ac1]'
                      : i % 3 === 1
                        ? 'text-[#ffe66d]'
                        : 'text-[#fafaf7]'
                  }`}
                >
                  {skill}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Grouped list: Languages, Web, Databases, Tools */}
        <div className="mx-auto mt-12 grid max-w-6xl gap-4 px-5 sm:grid-cols-2 sm:px-8 lg:grid-cols-4 lg:px-12">
          {SKILL_GROUPS.map((group, idx) => {
            const label = group.category === 'Tools & AI' ? 'Tools' : group.category;
            const accent = ['#5ee7ff', '#ff6ac1', '#ffe66d', '#fafaf7'][idx % 4];
            return (
              <div
                key={group.category}
                className="border border-[rgba(232,232,232,0.22)] bg-[#0c0c0c] p-5"
              >
                <h3
                  className="mb-3 text-xs font-extrabold tracking-[0.06em]"
                  style={{ color: accent }}
                >
                  {label}
                </h3>
                <ul className="space-y-1.5 text-sm text-[#e8e8e8]">
                  {group.items.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </div>
    </CodeToUiWipe>
  );
}
