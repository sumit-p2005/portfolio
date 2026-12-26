import { Search } from 'lucide-react';

interface FloatingDockProps {
  visible: boolean;
  activeId: string;
  onJump: (id: string) => void;
  onOpenPalette: () => void;
}

const DOCK_LINKS = [
  { id: 'about', label: 'About' },
  { id: 'campus-connect', label: 'Work' },
  { id: 'projects', label: 'Projects' },
  { id: 'skills', label: 'Skills' },
  { id: 'education', label: 'Edu' },
  { id: 'contact', label: 'Contact' },
];

/**
 * Compact floating bottom dock:
 * - Hidden inside the Hero and while scrolling down
 * - Shown smoothly when scrolling up
 */
export function FloatingDock({ visible, activeId, onJump, onOpenPalette }: FloatingDockProps) {
  return (
    <div
      className="no-print fixed bottom-3 left-1/2 z-50 transition-transform duration-200"
      style={{
        transform: `translate3d(-50%, ${visible ? '0px' : '84px'}, 0)`,
        opacity: visible ? 1 : 0,
        pointerEvents: visible ? 'auto' : 'none',
        transitionTimingFunction: 'cubic-bezier(0.23, 1, 0.32, 1)',
      }}
      aria-hidden={!visible}
    >
      <nav
        aria-label="Floating navigation"
        className="flex items-center gap-0.5 border border-[#e8e8e8]/25 bg-[#050505] p-0.5 text-[#e8e8e8]"
      >
        {DOCK_LINKS.map((item) => {
          const isActive = activeId === item.id;
          return (
            <button
              key={item.id}
              type="button"
              tabIndex={visible ? 0 : -1}
              onClick={() => onJump(item.id)}
              className={`hero-action-btn cursor-pointer whitespace-nowrap px-2 py-1.5 text-[10px] font-extrabold sm:px-2.5 sm:text-[11px] ${
                isActive
                  ? 'bg-[#ff5c39] text-[#fafaf7]'
                  : 'text-[#e8e8e8] hover:bg-[#fafaf7]/10'
              }`}
            >
              {item.label}
            </button>
          );
        })}

        <span className="mx-0.5 h-4 w-[1px] bg-[#e8e8e8]/20" aria-hidden="true" />

        <button
          type="button"
          tabIndex={visible ? 0 : -1}
          onClick={onOpenPalette}
          aria-label="Open command palette (Ctrl+K)"
          className="hero-action-btn inline-flex cursor-pointer items-center gap-1 border border-[#5ee7ff]/40 px-2 py-1.5 text-[10px] font-extrabold text-[#5ee7ff] hover:bg-[#5ee7ff] hover:text-[#050505] sm:text-[11px]"
        >
          <Search className="h-3 w-3" aria-hidden="true" />
          <span className="hidden sm:inline">Ctrl+K</span>
        </button>
      </nav>
    </div>
  );
}
