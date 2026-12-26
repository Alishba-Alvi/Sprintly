// The Sprintly logo's tiles and tick, recoloured for each project.
const TONES = ['#7c2438', '#b25a34', '#56704a', '#6d55a8'];

export function ProjectMark({ index }: { index: number }) {
  const tone = TONES[index % TONES.length];
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true" style={{ flexShrink: 0, marginLeft: -5 }}>
      <rect width="28" height="28" rx="8" fill="#fbf4e8" />
      <rect x="6" y="6" width="7" height="7" rx="2" fill={tone} />
      <rect x="15" y="6" width="7" height="7" rx="2" fill={tone} opacity="0.55" />
      <rect x="6" y="15" width="7" height="7" rx="2" fill={tone} opacity="0.3" />
      <path d="M15 18.5l2.6 2.6 5-5.6" fill="none" stroke={tone} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
