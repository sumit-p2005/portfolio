import { useEffect, useRef, useState } from 'react';
import { CAMPUS_CONNECT, MORE_PROJECTS, PROFILE, SKILL_GROUPS } from '../data/portfolio';
import { CodeToUiWipe } from './CodeToUiWipe';

interface Entry {
  id: number;
  cmd: string;
  out: string[];
}

const INTRO = [
  `Sumit Patel — ${PROFILE.degree}`,
  `${PROFILE.university}, ${PROFILE.location} (${PROFILE.degreeRange})`,
  `CGPA: ${PROFILE.cgpa} | Hometown: ${PROFILE.hometown}`,
  `Co-developer of ${CAMPUS_CONNECT.title} (with ${CAMPUS_CONNECT.collaborator}).`,
  'Type "help" to see available commands.',
];

const RESPONSES: Record<string, string[]> = {
  help: [
    'help      — show commands',
    'projects  — list built projects and URLs',
    'skills    — languages, databases, and tools',
    'contact   — email, LinkedIn, GitHub',
    'clear     — clear output',
  ],
  projects: [
    `• ${CAMPUS_CONNECT.title} — ${CAMPUS_CONNECT.url}`,
    ...MORE_PROJECTS.map((p) => `• ${p.title} (${p.period}) — ${p.linkUrl}`),
  ],
  skills: SKILL_GROUPS.map((g) => `• ${g.category}: ${g.items.join(', ')}`),
  contact: [
    `• Email:    ${PROFILE.email}`,
    `• LinkedIn: ${PROFILE.linkedinUrl}`,
    `• GitHub:   ${PROFILE.githubUrl}`,
  ],
};

const CODE_SNIPPET = `export const about = {
  name: "${PROFILE.name}",
  degree: "${PROFILE.degree}",
  university: "${PROFILE.university}",
  cgpa: ${PROFILE.cgpa},
  commands: ["help", "projects", "skills", "contact"]
};`;

export function AboutTerminal() {
  const boxRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const logRef = useRef<HTMLDivElement>(null);
  const [typed, setTyped] = useState<string[]>([]);
  const [history, setHistory] = useState<Entry[]>([]);
  const [val, setVal] = useState('');
  const startedRef = useRef(false);
  const idRef = useRef(1);

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      setTyped(INTRO);
      startedRef.current = true;
      return;
    }

    const node = boxRef.current;
    if (!node) return;
    let timer = 0;

    const run = () => {
      if (startedRef.current) return;
      startedRef.current = true;
      let li = 0;
      let ci = 0;
      const tick = () => {
        if (li >= INTRO.length) return;
        const lineIdx = li;
        const full = INTRO[lineIdx];
        ci = Math.min(full.length, ci + 3);
        const lineText = full.slice(0, ci);
        setTyped((prev) => {
          const next = [...prev];
          next[lineIdx] = lineText;
          return next;
        });
        if (ci >= full.length) {
          li += 1;
          ci = 0;
          timer = window.setTimeout(tick, 60);
        } else {
          timer = window.setTimeout(tick, 14);
        }
      };
      tick();
    };

    const obs = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          run();
          obs.disconnect();
        }
      },
      { threshold: 0.2 }
    );
    obs.observe(node);

    return () => {
      obs.disconnect();
      window.clearTimeout(timer);
    };
  }, []);

  useEffect(() => {
    if (logRef.current) {
      logRef.current.scrollTop = logRef.current.scrollHeight;
    }
  }, [history]);

  const exec = (raw: string) => {
    const c = raw.trim().toLowerCase();
    if (!c) return;
    if (c === 'clear') {
      setHistory([]);
      setVal('');
      return;
    }
    const out = RESPONSES[c] ?? [
      `Unknown command: "${c}". Try: help, projects, skills, contact, clear`,
    ];
    setHistory((p) => [...p, { id: idRef.current++, cmd: raw.trim(), out }]);
    setVal('');
  };

  return (
    <CodeToUiWipe
      id="about"
      codeFile="about.ts"
      codeSnippet={CODE_SNIPPET}
      uiBgClass="bg-[#fafaf7] text-[#0d0d0d]"
    >
      <div className="mx-auto max-w-6xl px-5 py-20 sm:px-8 sm:py-24 lg:px-12">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <h2 className="text-[clamp(2.2rem,6vw,4.5rem)] font-extrabold leading-[0.95] tracking-[-0.04em]">
            About
          </h2>
          <p className="max-w-xs text-xs text-[#0d0d0d]/70 sm:text-sm">
            Interactive shell. Type or tap a command below.
          </p>
        </div>

        <div
          ref={boxRef}
          onClick={() => inputRef.current?.focus()}
          className="border border-[#0d0d0d] bg-[#050505] text-[#e8e8e8]"
        >
          <div className="flex items-center justify-between border-b border-[rgba(232,232,232,0.16)] px-4 py-2 text-xs">
            <span className="font-extrabold text-[#ffe66d]">sumit@lpu: ~</span>
            <span className="text-[#a8a8a8]">zsh</span>
          </div>

          <div
            ref={logRef}
            className="max-h-96 min-h-[260px] overflow-y-auto px-5 py-5 pr-7 text-xs leading-7 sm:px-7 sm:pr-9 sm:text-sm"
            aria-live="polite"
          >
            <div className="mb-2">
              <span className="font-extrabold text-[#5ee7ff]">sumit@lpu:~$</span>{' '}
              <span className="text-[#e8e8e8]">whoami</span>
            </div>
            <div className="space-y-0.5 text-[#e8e8e8]/95">
              {typed.map((line, i) => (
                <p key={i} className="whitespace-pre-wrap break-words pr-2">
                  {line}
                </p>
              ))}
            </div>

            {history.map((h) => (
              <div key={h.id} className="mt-4">
                <div>
                  <span className="font-extrabold text-[#5ee7ff]">sumit@lpu:~$</span>{' '}
                  <span>{h.cmd}</span>
                </div>
                <div className="mt-1 space-y-0.5 text-[#ffe66d]">
                  {h.out.map((line, idx) => (
                    <p key={idx} className="whitespace-pre-wrap break-all pr-2">
                      {line}
                    </p>
                  ))}
                </div>
              </div>
            ))}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                exec(val);
              }}
              className="mt-4 flex items-center gap-2"
            >
              <label htmlFor="about-term-input" className="shrink-0 font-extrabold text-[#5ee7ff]">
                sumit@lpu:~$
              </label>
              <input
                ref={inputRef}
                id="about-term-input"
                type="text"
                value={val}
                onChange={(e) => setVal(e.target.value)}
                placeholder="type a command..."
                autoComplete="off"
                spellCheck={false}
                className="w-full min-w-0 bg-transparent text-[#e8e8e8] placeholder:text-[#8c8c8c] focus:outline-none"
              />
            </form>
          </div>

          <div className="flex flex-wrap items-center gap-2 border-t border-[rgba(232,232,232,0.16)] px-4 py-3 text-xs">
            {(['help', 'projects', 'skills', 'contact', 'clear'] as const).map((cmd) => (
              <button
                key={cmd}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  exec(cmd);
                }}
                className="hero-action-btn cursor-pointer border border-[#e8e8e8]/30 px-3 py-1.5 font-extrabold text-[#ff6ac1] hover:border-[#ff6ac1] hover:bg-[#ff6ac1] hover:text-[#050505]"
              >
                {cmd}
              </button>
            ))}
          </div>
        </div>
      </div>
    </CodeToUiWipe>
  );
}
