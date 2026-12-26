import { useCallback, useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { Hero } from './components/Hero';
import { AboutTerminal } from './components/AboutTerminal';
import { CampusConnect } from './components/CampusConnect';
import { MoreProjects } from './components/MoreProjects';
import { SkillsMarquee } from './components/SkillsMarquee';
import { Achievements } from './components/Achievements';
import { EducationGraph } from './components/EducationGraph';
import { CertificatesSlider } from './components/CertificatesSlider';
import { ContactLanyard } from './components/ContactLanyard';
import { FloatingDock } from './components/FloatingDock';
import { CommandPalette } from './components/CommandPalette';
import {
  ACHIEVEMENTS,
  CAMPUS_CONNECT,
  CERTIFICATES,
  EDUCATION,
  MORE_PROJECTS,
  PROFILE,
  SKILL_GROUPS,
} from './data/portfolio';

gsap.registerPlugin(ScrollTrigger);

export default function App() {
  const lenisRef = useRef<Lenis | null>(null);
  const [resumeOpen, setResumeOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [dockVisible, setDockVisible] = useState(false);
  const [activeId, setActiveId] = useState('about');

  // Lenis smooth scroll synced with GSAP ScrollTrigger
  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;

    const lenis = new Lenis({
      duration: 1.0,
      easing: (t) => 1 - Math.pow(1 - t, 3),
      smoothWheel: true,
    });
    lenisRef.current = lenis;
    lenis.on('scroll', ScrollTrigger.update);

    const tick = (t: number) => lenis.raf(t * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    return () => {
      gsap.ticker.remove(tick);
      lenis.destroy();
      lenisRef.current = null;
    };
  }, []);

  // Floating bottom dock: hidden inside Hero, hides while scrolling DOWN, shows on scroll UP
  useEffect(() => {
    let lastY = window.scrollY;
    let pastHero = false;

    const dockTrigger = ScrollTrigger.create({
      trigger: '#hero',
      start: 'bottom 25%',
      onEnter: () => {
        pastHero = true;
        setDockVisible(true);
      },
      onLeaveBack: () => {
        pastHero = false;
        setDockVisible(false);
      },
    });

    const onScroll = () => {
      const y = window.scrollY;
      const delta = y - lastY;
      if (!pastHero) {
        setDockVisible(false);
      } else if (delta > 6) {
        setDockVisible(false);
      } else if (delta < -6) {
        setDockVisible(true);
      }
      lastY = y;
    };

    window.addEventListener('scroll', onScroll, { passive: true });

    const ids = ['about', 'campus-connect', 'projects', 'skills', 'achievements', 'education', 'certificates', 'contact'];
    const sectionTriggers = ids.map((id) =>
      ScrollTrigger.create({
        trigger: `#${id}`,
        start: 'top 50%',
        end: 'bottom 50%',
        onEnter: () => setActiveId(id),
        onEnterBack: () => setActiveId(id),
      })
    );

    return () => {
      window.removeEventListener('scroll', onScroll);
      dockTrigger.kill();
      sectionTriggers.forEach((s) => s.kill());
    };
  }, []);

  // Ctrl+K instant command palette + Escape close
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((p) => !p);
      } else if (e.key === 'Escape') {
        setPaletteOpen(false);
        setResumeOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const jumpTo = useCallback((id: string) => {
    if (id === 'hero') {
      if (lenisRef.current) lenisRef.current.scrollTo(0);
      else window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    const el = document.getElementById(id);
    if (!el) return;
    if (lenisRef.current) lenisRef.current.scrollTo(el);
    else el.scrollIntoView({ behavior: 'smooth' });
  }, []);

  return (
    <>
      <a
        href="#campus-connect"
        onClick={(e) => {
          e.preventDefault();
          jumpTo('campus-connect');
        }}
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:bg-[#ff5c39] focus:px-4 focus:py-2 focus:text-xs focus:font-extrabold focus:text-[#fafaf7]"
      >
        Skip to projects
      </a>

      <main>
        <Hero onOpenResume={() => setResumeOpen(true)} onSeeWork={() => jumpTo('campus-connect')} />
        <AboutTerminal />
        <CampusConnect />
        <MoreProjects />
        <SkillsMarquee />
        <Achievements />
        <EducationGraph />
        <CertificatesSlider />
        <ContactLanyard />
      </main>

      <footer className="no-print border-t border-[#e8e8e8]/15 bg-[#050505] px-5 pb-28 pt-10 text-xs text-[#a8a8a8] sm:px-8 lg:px-12">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
          <span>{PROFILE.name} — {PROFILE.university}</span>
          <span>Code / UI</span>
        </div>
      </footer>

      <FloatingDock
        visible={dockVisible}
        activeId={activeId}
        onJump={jumpTo}
        onOpenPalette={() => setPaletteOpen(true)}
      />

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        onJump={jumpTo}
        onOpenResume={() => setResumeOpen(true)}
      />

      {resumeOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Sumit Patel Resume"
          onClick={() => setResumeOpen(false)}
          className="fixed inset-0 z-[90] flex items-center justify-center bg-[#050505]/85 p-4"
        >
          <div
            id="resume-print-sheet"
            onClick={(e) => e.stopPropagation()}
            className="max-h-[88vh] w-full max-w-3xl overflow-y-auto border border-[#0d0d0d] bg-[#fafaf7] p-6 text-[#0d0d0d] sm:p-8"
          >
            <div className="no-print mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-[#0d0d0d]/15 pb-4">
              <span className="text-xs text-[#0d0d0d]/70">
                Redacted resume (phone number omitted)
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="hero-action-btn cursor-pointer bg-[#5b3df5] px-3 py-1.5 text-xs font-extrabold text-[#fafaf7]"
                >
                  Print / Save PDF
                </button>
                <button
                  type="button"
                  onClick={() => setResumeOpen(false)}
                  className="hero-action-btn cursor-pointer border border-[#0d0d0d] px-3 py-1.5 text-xs font-extrabold"
                >
                  Close
                </button>
              </div>
            </div>

            <div className="space-y-5 text-xs leading-relaxed">
              <div className="border-b border-[#0d0d0d] pb-3">
                <h2 className="text-2xl font-extrabold tracking-tight">{PROFILE.name}</h2>
                <p className="mt-1">
                  {PROFILE.degree} — {PROFILE.university} ({PROFILE.degreeRange})
                </p>
                <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[#5b3df5]">
                  <a href={`mailto:${PROFILE.email}`} className="underline">
                    {PROFILE.email}
                  </a>
                  <a href={PROFILE.githubUrl} target="_blank" rel="noreferrer" className="underline">
                    github.com/{PROFILE.githubUsername}
                  </a>
                  <a href={PROFILE.linkedinUrl} target="_blank" rel="noreferrer" className="underline">
                    LinkedIn
                  </a>
                </div>
              </div>

              <div>
                <h3 className="mb-1.5 border-b border-[#0d0d0d]/20 pb-1 text-sm font-extrabold">Skills</h3>
                {SKILL_GROUPS.map((g) => (
                  <p key={g.category}>
                    <strong className="font-extrabold">{g.category}:</strong> {g.items.join(', ')}
                  </p>
                ))}
              </div>

              <div>
                <h3 className="mb-1.5 border-b border-[#0d0d0d]/20 pb-1 text-sm font-extrabold">Projects</h3>
                <p>
                  <strong className="font-extrabold">{CAMPUS_CONNECT.title}</strong> (Co-developer with{' '}
                  {CAMPUS_CONNECT.collaborator}) — {CAMPUS_CONNECT.url}
                </p>
                <p className="mb-2 text-[#0d0d0d]/75">{CAMPUS_CONNECT.summary}</p>
                {MORE_PROJECTS.map((p) => (
                  <div key={p.id} className="mb-2">
                    <p>
                      <strong className="font-extrabold">{p.title}</strong> ({p.period})
                    </p>
                    <p className="text-[#0d0d0d]/75">{p.summary}</p>
                  </div>
                ))}
              </div>

              <div>
                <h3 className="mb-1.5 border-b border-[#0d0d0d]/20 pb-1 text-sm font-extrabold">Education</h3>
                {EDUCATION.map((e) => (
                  <p key={e.hash}>
                    <strong className="font-extrabold">{e.school}</strong> — {e.degree}, {e.score} ({e.period})
                  </p>
                ))}
              </div>

              <div>
                <h3 className="mb-1.5 border-b border-[#0d0d0d]/20 pb-1 text-sm font-extrabold">Achievements</h3>
                {ACHIEVEMENTS.map((a) => (
                  <p key={a.id}>
                    <strong className="font-extrabold">
                      {a.prefix}
                      {a.target.toLocaleString()}
                      {a.suffix} {a.headline}
                    </strong>{' '}
                    — {a.detail}
                  </p>
                ))}
              </div>

              <div>
                <h3 className="mb-1.5 border-b border-[#0d0d0d]/20 pb-1 text-sm font-extrabold">Certificates</h3>
                {CERTIFICATES.map((c) => (
                  <p key={c.id}>
                    <strong className="font-extrabold">{c.title}</strong> — {c.issuer} ({c.status})
                  </p>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
