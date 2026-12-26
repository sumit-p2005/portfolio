import { ExternalLink } from 'lucide-react';
import { MORE_PROJECTS } from '../data/portfolio';
import { CodeToUiWipe } from './CodeToUiWipe';

const CARD_THEMES = [
  { bg: 'bg-[#5b3df5]', text: 'text-[#fafaf7]', muted: 'text-[#fafaf7]/80', chip: 'border-[#fafaf7]/40 text-[#fafaf7]', btn: 'bg-[#fafaf7] text-[#0d0d0d]' },
  { bg: 'bg-[#ff5c39]', text: 'text-[#0d0d0d]', muted: 'text-[#0d0d0d]/80', chip: 'border-[#0d0d0d]/40 text-[#0d0d0d]', btn: 'bg-[#0d0d0d] text-[#fafaf7]' },
  { bg: 'bg-[#050505]', text: 'text-[#e8e8e8]', muted: 'text-[#e8e8e8]/75', chip: 'border-[#5ee7ff]/45 text-[#5ee7ff]', btn: 'bg-[#ffe66d] text-[#050505]' },
];

const CODE_SNIPPET = `export const projects = [
${MORE_PROJECTS.map((p) => `  { title: "${p.title}", period: "${p.period}", link: "${p.linkUrl}" }`).join(',\n')}
];`;

export function MoreProjects() {
  return (
    <CodeToUiWipe
      id="projects"
      codeFile="projects.ts"
      codeSnippet={CODE_SNIPPET}
      uiBgClass="bg-[#fafaf7] text-[#0d0d0d]"
    >
      <div className="mx-auto max-w-6xl px-5 py-20 sm:px-8 sm:py-28 lg:px-12">
        <h2 className="mb-12 text-[clamp(2.2rem,6vw,4.5rem)] font-extrabold leading-[0.95] tracking-[-0.04em]">
          More projects
        </h2>

        {/* Full-width sticky stacked cards piling up on scroll */}
        <div className="space-y-8 pb-8">
          {MORE_PROJECTS.map((project, idx) => {
            const theme = CARD_THEMES[idx % CARD_THEMES.length];
            const topOffset = 28 + idx * 24;
            return (
              <article
                key={project.id}
                style={{ top: `${topOffset}px` }}
                className={`sticky grid gap-6 border border-[#0d0d0d] p-7 sm:p-10 lg:grid-cols-[1.1fr_0.9fr] lg:gap-10 lg:p-12 ${theme.bg} ${theme.text}`}
              >
                <div className="flex flex-col justify-between gap-6">
                  <div>
                    <p className={`text-xs font-extrabold tabular-nums ${theme.muted}`}>
                      {project.period} — {project.kind}
                    </p>
                    <h3 className="mt-3 font-display-name text-[clamp(1.7rem,4vw,3.1rem)] leading-[0.98]">
                      {project.title}
                    </h3>
                    <p className={`mt-4 max-w-xl text-sm leading-relaxed sm:text-base ${theme.muted}`}>
                      {project.summary}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {project.stack.map((tech) => (
                      <span
                        key={tech}
                        className={`border px-2.5 py-1 text-xs font-extrabold ${theme.chip}`}
                      >
                        {tech}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="flex flex-col justify-between gap-6 border-t border-current/20 pt-6 lg:border-l lg:border-t-0 lg:pl-10 lg:pt-0">
                  <ul className={`space-y-2.5 text-xs leading-relaxed sm:text-sm ${theme.muted}`}>
                    {project.highlights.map((h) => (
                      <li key={h}>— {h}</li>
                    ))}
                  </ul>
                  <div>
                    <a
                      href={project.linkUrl}
                      target="_blank"
                      rel="noreferrer"
                      className={`hero-action-btn inline-flex items-center gap-2 px-5 py-3 text-xs font-extrabold sm:text-sm ${theme.btn}`}
                    >
                      {project.linkLabel}
                      <ExternalLink className="h-4 w-4" aria-hidden="true" />
                    </a>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </CodeToUiWipe>
  );
}
