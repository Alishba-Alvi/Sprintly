import { useEffect, useState } from 'react';
import './authPanel.css';

const COLS = [['To do', '#fce4f1'], ['In progress', '#fcead6'], ['Done', '#e7e1fb']] as const;
const CARDS = [
  { key: 'SP-21', title: 'Onboarding copy', col: 0, who: 'HT', tone: '#0f8f8a' },
  { key: 'SP-18', title: 'CI pipeline', col: 0, who: 'AR', tone: '#e06a3b' },
  { key: 'SP-14', title: 'Drag and drop', col: 1, who: 'AR', tone: '#e06a3b' },
  { key: 'SP-09', title: 'Auth refresh', col: 2, who: 'HT', tone: '#0f8f8a' },
];

export function AuthPanel() {
  const [step, setStep] = useState(0);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const id = setInterval(() => setStep((s) => s + 1), 2200);
    return () => clearInterval(id);
  }, []);

  // SP-14 walks across the board, starting in progress
  const live = (1 + step) % 3;
  const cards = CARDS.map((c) => (c.key === 'SP-14' ? { ...c, col: live } : c));
  const done = cards.filter((c) => c.col === 2).length;

  return (
    <div className="authL-illu-panel ap" aria-hidden="true">
      <h2>See your whole sprint move.</h2>
      <div className="ap-stage">
        <div className="ap-window">
          <div className="ap-top">
            <b>Sprint 12</b>
            <span><i style={{ width: `${(done / cards.length) * 100}%` }} /></span>
            <small>{done}/{cards.length} done</small>
          </div>
          <div className="ap-cols">
            {COLS.map(([name, bg], n) => (
              <div key={name} style={{ background: bg }}>
                <b>{name}</b>
                {cards.filter((c) => c.col === n).map((c) => (
                  <div className={`ap-card${c.key === 'SP-14' ? ' live' : ''}`} key={c.key}>
                    <small><u style={{ background: c.tone }} />{c.key}</small>
                    <span>{c.title}</span>
                    <em>{c.who}</em>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
        <div className="ap-toast" key={live}>
          <em>AR</em>
          <span><b>SP-14</b> moved to {COLS[live][0]}</span>
        </div>
      </div>
    </div>
  );
}
