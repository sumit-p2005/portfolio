import { useEffect, useMemo, useRef, useState } from 'react';
import { ExternalLink, FileText, Search, Terminal } from 'lucide-react';
import { CAMPUS_CONNECT, PROFILE } from '../data/portfolio';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  onJump: (id: string) => void;
  onOpenResume: () => void;
}

const JUMP_ITEMS = [
  { id: 'hero', label: 'Hero (Code / UI Splitter)' },
  { id: 'about', label: 'About Terminal' },
  { id: 'campus-connect', label: 'Campus Connect LPU' },
  { id: 'projects', label: 'More Projects' },
  { id: 'skills', label: 'Skills' },
  { id: 'achievements', label: 'Achievements' },
  { id: 'education', label: 'Education Graph' },
  { id: 'certificates', label: 'Certificates' },
  { id: 'contact', label: 'Contact & 3D ID Card' },
];

/**
 * Keyboard-triggered Ctrl+K palette.
 * Deliberately ZERO animation (Emil Kowalski standard for keyboard shortcuts).
 */
export function CommandPalette({ open, onClose, onJump, onOpenResume }: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActive(0);
      inputRef.current?.focus();
    }
  }, [open]);

  const actions = useMemo(
    () => [
      ...JUMP_ITEMS.map((item) => ({
        id: `go-${item.id}`,
        label: item.label,
        tag: 'Jump',
        icon: Terminal,
        run: () => {
          onClose();
          onJump(item.id);
        },
      })),
      {
        id: 'resume',
        label: 'Open Resume (redacted)',
        tag: 'Doc',
        icon: FileText,
        run: () => {
          onClose();
          onOpenResume();
        },
      },
      {
        id: 'campus',
        label: 'Visit lpucampusconnect.in',
        tag: 'Link',
        icon: ExternalLink,
        run: () => {
          window.open(CAMPUS_CONNECT.url, '_blank', 'noopener,noreferrer');
          onClose();
        },
      },
      {
        id: 'github',
        label: `GitHub (@${PROFILE.githubUsername})`,
        tag: 'Link',
        icon: ExternalLink,
        run: () => {
          window.open(PROFILE.githubUrl, '_blank', 'noopener,noreferrer');
          onClose();
        },
      },
      {
        id: 'linkedin',
        label: 'LinkedIn Profile',
        tag: 'Link',
        icon: ExternalLink,
        run: () => {
          window.open(PROFILE.linkedinUrl, '_blank', 'noopener,noreferrer');
          onClose();
        },
      },
    ],
    [onClose, onJump, onOpenResume]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return actions;
    return actions.filter((a) => a.label.toLowerCase().includes(q) || a.tag.toLowerCase().includes(q));
  }, [actions, query]);

  if (!open) return null;

  return (
    <div
      className="no-print fixed inset-0 z-[80] flex items-start justify-center bg-[#050505]/80 px-4 pt-[12vh]"
      role="dialog"
      aria-modal="true"
      aria-label="Command palette"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg border border-[#e8e8e8]/35 bg-[#050505] text-[#e8e8e8]"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') {
            e.preventDefault();
            setActive((p) => (filtered.length ? (p + 1) % filtered.length : 0));
          } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setActive((p) => (filtered.length ? (p - 1 + filtered.length) % filtered.length : 0));
          } else if (e.key === 'Enter' && filtered[active]) {
            e.preventDefault();
            filtered[active].run();
          }
        }}
      >
        <div className="flex items-center gap-3 border-b border-[#e8e8e8]/20 px-4 py-3">
          <Search className="h-4 w-4 text-[#5ee7ff]" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(0);
            }}
            placeholder="Jump to section or link..."
            className="w-full bg-transparent text-sm text-[#e8e8e8] placeholder:text-[#6f6f6f] focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="border border-[#e8e8e8]/25 px-1.5 py-0.5 text-[11px] text-[#6f6f6f]"
          >
            Esc
          </button>
        </div>

        <ul className="max-h-80 overflow-y-auto py-1" role="listbox">
          {filtered.length === 0 ? (
            <li className="px-4 py-6 text-center text-xs text-[#6f6f6f]">
              No command matching &ldquo;{query}&rdquo;.
            </li>
          ) : (
            filtered.map((item, idx) => {
              const Icon = item.icon;
              const isSel = idx === active;
              return (
                <li key={item.id} role="option" aria-selected={isSel}>
                  <button
                    type="button"
                    onMouseEnter={() => setActive(idx)}
                    onClick={item.run}
                    className={`flex w-full cursor-pointer items-center justify-between px-4 py-2.5 text-left text-xs ${
                      isSel ? 'bg-[#ff5c39] font-extrabold text-[#fafaf7]' : 'text-[#e8e8e8]'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{item.label}</span>
                    </span>
                    <span className={`text-[10px] ${isSel ? 'text-[#fafaf7]' : 'text-[#6f6f6f]'}`}>
                      {item.tag}
                    </span>
                  </button>
                </li>
              );
            })
          )}
        </ul>
      </div>
    </div>
  );
}
