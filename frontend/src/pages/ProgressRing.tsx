import { ICONS } from './projectStyle';

// Brand colours from the logo, one per project, so each stays recognisable.
const TONES = ['#7c2438', '#b25a34', '#5d7049', '#6d55a8'];

/** A project avatar: its initial on a soft disc, with progress drawn round it. */
export function ProgressRing({ pct, index, name, colour }: { pct: number; index: number; name: string; colour?: string }) {
  // A colour picked at creation wins. It is kept in this browser only.
  let picked: string | null = null;
  let icon: string | null = null;
  try {
    picked = localStorage.getItem(`sprintly-colour-${name}`);
    icon = localStorage.getItem(`sprintly-icon-${name}`);
  } catch { /* storage is optional */ }
  const tone = colour ?? picked ?? TONES[index % TONES.length];
  const done = pct >= 100;
  const Icon = icon && icon in ICONS ? ICONS[icon as keyof typeof ICONS] : null;
  return (
    <svg className="nv-ring" viewBox="0 0 32 32" width="30" height="30" fill="none" aria-hidden="true" style={{ marginLeft: -5 }}>
      <circle cx="16" cy="16" r="14" stroke={tone} strokeWidth="2.5" opacity="0.18" fill="#fff" />
      {pct > 0 && <circle className="ring-arc" cx="16" cy="16" r="14" stroke={tone} strokeWidth="2.5" strokeLinecap="round" pathLength="100" strokeDasharray={`${pct} 100`} transform="rotate(-90 16 16)" />}
      <circle cx="16" cy="16" r="10" fill={tone} />
      {done
        ? <path d="m11.8 16.3 2.9 2.9 5.6-6" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        : Icon ? <Icon x={9.5} y={9.5} width={13} height={13} color="#fff" weight="fill" />
        : <text x="16" y="16" textAnchor="middle" dominantBaseline="central" fill="#fff" fontSize="10.5" fontWeight="700" style={{ fontFamily: 'var(--font-display)' }}>{name.charAt(0).toUpperCase()}</text>}
    </svg>
  );
}
