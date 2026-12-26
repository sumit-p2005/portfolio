import { CAMPUS_CONNECT } from '../data/portfolio';

export interface FloatingItemSpec {
  id: string;
  kind: 'cc-card' | 'award' | 'chip';
  label: string;
  codeTag: string;
  subline?: string;
  depth: 1 | 2 | 3;
  posClass: string;
  uiClass: string;
  codeClass: string;
  floatAmp: number;
  floatDuration: number;
  floatDelay: number;
}

/**
 * 5 balanced floating objects:
 * - Problem Solver card (top left, identical style & size to PromptWars card, symmetrical margin)
 * - PromptWars award card (top right) with thin border & small coral accent
 * - Campus Connect LPU card (lower right, identical style & size to PromptWars card, right-aligned to it)
 * - React chip (top left-center, mirroring Three.js chip)
 * - Three.js chip (top right-center)
 */
export const FLOATING_ITEMS: FloatingItemSpec[] = [
  {
    id: 'card-problemsolver',
    kind: 'award',
    label: 'Problem Solver',
    subline: '200+ questions · LeetCode & GFG',
    codeTag: '<Solver solved="200+" />',
    depth: 3,
    posClass: 'hidden sm:block sm:left-[8vw] sm:top-[6.5%] sm:w-[216px] lg:w-[244px]',
    uiClass: 'border border-[#0d0d0d] bg-[#fafaf7] text-[#0d0d0d]',
    codeClass: 'border border-dashed border-[#ff6ac1]/75 bg-[#050505] text-[#ff6ac1]',
    floatAmp: 7,
    floatDuration: 6.1,
    floatDelay: 0.2,
  },
  {
    id: 'cc-browser',
    kind: 'cc-card',
    label: 'Campus Connect LPU ↗',
    subline: 'Main project · Live',
    codeTag: '<Project live />',
    depth: 3,
    posClass: 'hidden sm:block sm:right-[4%] sm:top-[58%] sm:w-[216px] lg:w-[244px]',
    uiClass: 'border border-[#0d0d0d] bg-[#fafaf7] text-[#0d0d0d]',
    codeClass: 'border border-dashed border-[#5ee7ff]/75 bg-[#050505] text-[#5ee7ff]',
    floatAmp: 6,
    floatDuration: 6.4,
    floatDelay: 0,
  },
  {
    id: 'card-promptwars',
    kind: 'award',
    label: 'Top 2% · Virtual PromptWars',
    subline: 'Hack2Skill × Google',
    codeTag: '<Award rank="Top 2%" />',
    depth: 3,
    posClass: 'hidden sm:block sm:right-[4%] sm:top-[6.5%] sm:w-[216px] lg:w-[244px]',
    uiClass: 'border border-[#0d0d0d] bg-[#fafaf7] text-[#0d0d0d]',
    codeClass: 'border border-dashed border-[#ffe66d]/75 bg-[#050505] text-[#ffe66d]',
    floatAmp: 7,
    floatDuration: 5.9,
    floatDelay: 0.4,
  },
  {
    id: 'chip-react',
    kind: 'chip',
    label: 'React',
    codeTag: '<React />',
    depth: 1,
    posClass: 'block left-[12%] top-[28%] sm:left-[34%] sm:right-auto sm:top-[11%]',
    uiClass: 'border border-[#0d0d0d] bg-[#fafaf7] text-[#0d0d0d]',
    codeClass: 'border border-[#5ee7ff]/75 bg-[#050505] text-[#5ee7ff]',
    floatAmp: 5,
    floatDuration: 7.4,
    floatDelay: 0.7,
  },
  {
    id: 'chip-three',
    kind: 'chip',
    label: 'Three.js',
    codeTag: '<ThreeJS />',
    depth: 2,
    posClass: 'block right-[12%] top-[28%] sm:left-[64%] sm:right-auto sm:top-[11%]',
    uiClass: 'border border-[#0d0d0d] bg-[#fafaf7] text-[#0d0d0d]',
    codeClass: 'border border-[#5ee7ff]/75 bg-[#050505] text-[#5ee7ff]',
    floatAmp: 6,
    floatDuration: 6.8,
    floatDelay: 1.3,
  },
];

interface FloatingCardProps {
  item: FloatingItemSpec;
  world: 'ui' | 'code';
  outerRef?: (el: HTMLDivElement | null) => void;
  innerRef: (el: HTMLDivElement | null) => void;
  interactive?: boolean;
  onPointerDown?: (e: React.PointerEvent<HTMLDivElement>) => void;
  onPointerMove?: (e: React.PointerEvent<HTMLDivElement>) => void;
  onPointerUp?: (e: React.PointerEvent<HTMLDivElement>) => void;
}

export function FloatingHeroObject({
  item,
  world,
  outerRef,
  innerRef,
  interactive = false,
  onPointerDown,
  onPointerMove,
  onPointerUp,
}: FloatingCardProps) {
  const styleClass = world === 'ui' ? item.uiClass : item.codeClass;
  const depthZ = item.depth === 3 ? 'z-[14]' : item.depth === 2 ? 'z-[12]' : 'z-[11]';

  const dragProps = interactive
    ? {
        onPointerDown,
        onPointerMove,
        onPointerUp,
        onPointerCancel: onPointerUp,
        style: { touchAction: 'none' as const, willChange: 'transform' },
      }
    : {
        style: { willChange: 'transform' },
      };

  const wrapperClass = `absolute ${depthZ} ${item.posClass} ${
    interactive ? 'pointer-events-auto cursor-grab active:cursor-grabbing' : 'pointer-events-none'
  }`;

  if (item.kind === 'cc-card') {
    return (
      <div
        ref={outerRef}
        data-float-id={item.id}
        className={wrapperClass}
        style={{ willChange: 'transform' }}
      >
        <div
          ref={innerRef}
          className="group relative"
          {...dragProps}
        >
          {world === 'ui' ? (
            <div className="relative">
              <a
                href={CAMPUS_CONNECT.url}
                target="_blank"
                rel="noreferrer"
                onPointerDown={(e) => e.stopPropagation()}
                aria-label="Open Campus Connect LPU live site"
                className={`${styleClass} block px-4 py-3.5 transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] group-hover:-translate-y-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ff5c39]`}
              >
                <span aria-hidden="true" className="mb-2 inline-block h-1.5 w-7 bg-[#ff5c39]" />
                <p className="text-[11px] font-extrabold leading-tight">{item.label}</p>
                <p className="mt-1 text-[10px] text-[#0d0d0d]/70">{item.subline}</p>
              </a>

              {/* Small screenshot preview shown smoothly on hover/focus below the card */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute right-0 top-full z-20 mt-1.5 w-full origin-top translate-y-1 overflow-hidden border border-[#0d0d0d] bg-[#050505] opacity-0 transition-all duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] group-hover:translate-y-0 group-hover:opacity-100 group-focus-within:translate-y-0 group-focus-within:opacity-100"
              >
                <div className="aspect-[16/10] w-full">
                  <img
                    src="/screenshots/campus-connect-desktop.png"
                    alt=""
                    draggable={false}
                    className="h-full w-full object-cover object-top"
                  />
                </div>
              </div>
            </div>
          ) : (
            <div className={`${styleClass} space-y-0.5 px-4 py-3.5 text-[10px] leading-snug`}>
              <p className="text-[#5ee7ff]">{item.codeTag}</p>
              <p className="text-[#6f6f6f]">// {item.subline}</p>
            </div>
          )}
        </div>
      </div>
    );
  }

  if (item.kind === 'award') {
    return (
      <div
        ref={outerRef}
        data-float-id={item.id}
        className={wrapperClass}
        style={{ willChange: 'transform' }}
      >
        <div
          ref={innerRef}
          className={`${styleClass} relative flex min-h-[87px] flex-col justify-center px-4 py-3.5`}
          {...dragProps}
        >
          {world === 'ui' ? (
            <>
              <span aria-hidden="true" className="mb-2 inline-block h-1.5 w-7 bg-[#ff5c39]" />
              <p className="text-[11px] font-extrabold leading-tight">{item.label}</p>
              <p className="mt-1 text-[10px] text-[#0d0d0d]/70">{item.subline}</p>
            </>
          ) : (
            <div className="space-y-0.5 text-[10px] leading-snug">
              <p>{item.codeTag}</p>
              <p className="text-[#6f6f6f]">// {item.subline}</p>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      ref={outerRef}
      data-float-id={item.id}
      className={wrapperClass}
      style={{ willChange: 'transform' }}
    >
      <div
        ref={innerRef}
        className={`${styleClass} whitespace-nowrap px-3.5 py-1.5 font-mono text-[11px] font-extrabold tracking-tight`}
        {...dragProps}
      >
        {world === 'ui' ? item.label : item.codeTag}
      </div>
    </div>
  );
}
