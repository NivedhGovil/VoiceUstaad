import type { ReactNode } from 'react';

/**
 * A slow, cinematic reel behind the landing page's hero: the machines a
 * repair shop sees every day, drawn as glowing line art, each drifting and
 * zooming for a few seconds before the next fades in. Pure SVG and CSS: no
 * image files, nothing fetched. Purely decorative, so screen readers skip it,
 * and people who ask for less motion see one still drawing.
 */

const S = { fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

const SCENES: Array<{ id: string; art: ReactNode }> = [
  {
    id: 'ac',
    art: (
      <>
        <rect x="18" y="52" width="164" height="54" rx="12" />
        <path d="M30 94h140M38 100h124" />
        <circle cx="160" cy="66" r="3" />
        <path d="M146 66h6" />
        {[0, 1, 2, 3, 4].map((i) => (
          <path key={i} d={`M${46 + i * 26} 118c-6 14 6 22 0 36`} opacity={0.7} />
        ))}
        <path d="M60 168c20-8 60-8 80 0" opacity={0.5} />
      </>
    ),
  },
  {
    id: 'fridge',
    art: (
      <>
        <rect x="58" y="14" width="84" height="170" rx="10" />
        <path d="M58 72h84M124 30v28M124 86v52" />
        <path d="M66 190v4M134 190v4" />
        <path d="M74 34l8 8m0-8l-8 8M78 32v12M72 38h12" opacity={0.7} />
        <path d="M70 160h28" opacity={0.5} />
      </>
    ),
  },
  {
    id: 'microwave',
    art: (
      <>
        <rect x="14" y="46" width="172" height="108" rx="10" />
        <rect x="26" y="58" width="112" height="84" rx="6" />
        <ellipse cx="82" cy="126" rx="38" ry="8" />
        <path d="M58 92c8-10 16 10 24 0s16 10 24 0" opacity={0.7} />
        {[0, 1, 2].map((r) => [0, 1].map((c) => <rect key={`${r}${c}`} x={150 + c * 14} y={66 + r * 16} width="9" height="9" rx="2" />))}
        <circle cx="164" cy="132" r="7" />
      </>
    ),
  },
  {
    id: 'washer',
    art: (
      <>
        <rect x="40" y="18" width="120" height="166" rx="12" />
        <path d="M40 50h120" />
        <circle cx="62" cy="34" r="6" />
        <path d="M80 34h44" />
        <circle cx="100" cy="114" r="46" />
        <circle cx="100" cy="114" r="34" opacity={0.7} />
        <path d="M70 120c10-8 20 8 30 0s20 8 30 0" />
      </>
    ),
  },
  {
    id: 'tv',
    art: (
      <>
        <rect x="14" y="30" width="172" height="110" rx="8" />
        <rect x="24" y="40" width="152" height="90" rx="4" opacity={0.6} />
        <path d="M40 98l22-26 20 18 24-34 22 24 16-12 16 30" />
        <path d="M84 140l-10 26M116 140l10 26M62 168h76" />
      </>
    ),
  },
  {
    id: 'ro',
    art: (
      <>
        <rect x="56" y="16" width="88" height="150" rx="14" />
        <path d="M70 40h60M70 54h40" opacity={0.7} />
        <rect x="74" y="72" width="16" height="60" rx="8" />
        <rect x="110" y="72" width="16" height="60" rx="8" />
        <path d="M144 120h22v14" />
        <path d="M166 146c-4 6-6 9-6 12a6 6 0 0 0 12 0c0-3-2-6-6-12z" />
        <path d="M66 178h68" opacity={0.5} />
      </>
    ),
  },
  {
    id: 'geyser',
    art: (
      <>
        <rect x="62" y="14" width="76" height="140" rx="38" />
        <circle cx="100" cy="64" r="16" />
        <path d="M100 64l8-8" />
        <path d="M84 154v30M116 154v30M76 184h16M108 184h16" />
        <path d="M94 104c4 6 6 9 6 12a6 6 0 0 1-12 0c0-3 2-6 6-12z" opacity={0.7} />
      </>
    ),
  },
  {
    id: 'laptop',
    art: (
      <>
        <rect x="34" y="40" width="132" height="88" rx="8" />
        <rect x="44" y="50" width="112" height="68" rx="3" opacity={0.6} />
        <path d="M14 146h172l-14-18H28z" />
        <path d="M86 138h28" />
        <rect x="124" y="20" width="44" height="80" rx="8" opacity={0.85} />
        <path d="M140 92h12" opacity={0.85} />
      </>
    ),
  },
];

export function HeroReel() {
  return (
    <div className="reel" aria-hidden="true" data-testid="hero-reel">
      <div className="reel__grid" />
      {SCENES.map((scene, i) => (
        <svg key={scene.id} className="reel__slide" viewBox="0 0 200 200" style={{ ['--i' as string]: String(i) }} data-machine={scene.id}>
          <g {...S}>{scene.art}</g>
        </svg>
      ))}
      <div className="reel__wash" />
    </div>
  );
}

export const REEL_COUNT = SCENES.length;

/** The machines that have a drawn scene. */
export const SCENE_IDS = SCENES.map((s) => s.id);

/** One machine's scene on its own, for the moving clips on Home. */
export function MachineScene({ id, className, style }: { id: string; className?: string; style?: React.CSSProperties }) {
  const scene = SCENES.find((s) => s.id === id);
  if (!scene) return null;
  return (
    <svg className={className} style={style} viewBox="0 0 200 200" aria-hidden="true" data-machine={id}>
      <g {...S}>{scene.art}</g>
    </svg>
  );
}
