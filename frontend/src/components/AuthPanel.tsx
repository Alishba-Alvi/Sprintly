import { useEffect, useState } from 'react';
import './authPanel.css';

const STEPS = [['To do', '#fce4f1'], ['In progress', '#fcead6'], ['In review', '#d6f0f3'], ['Done', '#e7e1fb']] as const;
const CARDS = [['SP-14', 'Board drag and drop'], ['SP-18', 'Set up CI pipeline'], ['SP-21', 'Draft onboarding copy']];

export function AuthPanel() {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const id = setInterval(() => setTick((t) => t + 1), 1800);
    return () => clearInterval(id);
  }, []);

  return (
    <div className="authL-illu-panel ap" aria-hidden="true">
      <h2>Watch work move.</h2>
      {CARDS.map(([key, title], i) => {
        // each card advances on its own turn
        const step = (Math.floor((tick + 2 - i) / 3) + 3 - i) % 4;
        return (
          <div className="ap-card" key={key}>
            <small>{key}</small>
            <span>{title}</span>
            <em key={step} style={{ background: STEPS[step][1] }}>{STEPS[step][0]}</em>
            <div className="ap-track">
              {STEPS.map(([name], n) => <i key={name} className={n <= step ? 'on' : ''} />)}
            </div>
          </div>
        );
      })}
    </div>
  );
}
