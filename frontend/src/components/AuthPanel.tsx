import { useEffect, useState } from 'react';
import './authPanel.css';

const COLS = [['To do', '#fce4f1'], ['In progress', '#fcead6'], ['Done', '#e7e1fb']] as const;
const TASKS = ['Onboarding copy', 'CI pipeline', 'Drag and drop', 'Auth refresh', 'Invite emails', 'Role permissions',
  'Search filters', 'Dark sidebar', 'Activity feed', 'API pagination', 'Fix login bug', 'Sprint report'];
const WHO = ['AR', 'HT', 'SK', 'MN'];

type Card = { id: number; col: number; moved: number };
type Board = { cards: Card[]; tick: number; next: number; shipped: number; last: { id: number; text: string } };

const title = (id: number) => TASKS[id % TASKS.length];

function start(): Board {
  const first = Math.floor(Math.random() * TASKS.length);
  return {
    cards: [2, 2, 1, 1, 0, 0].map((col, i) => ({ id: first + i, col, moved: i })),
    tick: 0, next: first + 6, shipped: 7,
    last: { id: first + 2, text: 'is in progress' },
  };
}

// three beats: a new task arrives, one gets done, one gets started
function advance(b: Board): Board {
  const beat = b.tick % 3;
  const tick = b.tick + 1;
  const stamp = 6 + tick;
  const oldest = (col: number) => b.cards.filter((c) => c.col === col).sort((x, y) => x.moved - y.moved)[0];
  if (beat === 0) {
    const gone = oldest(2);
    const cards = [...b.cards.filter((c) => c !== gone), { id: b.next, col: 0, moved: stamp }];
    return { ...b, tick, cards, next: b.next + 1, last: { id: b.next, text: 'was added' } };
  }
  const to = beat === 1 ? 2 : 1;
  const pick = oldest(to - 1);
  const cards = b.cards.map((c) => (c === pick ? { ...c, col: to, moved: stamp } : c));
  return { ...b, tick, cards, shipped: b.shipped + (to === 2 ? 1 : 0), last: { id: pick.id, text: to === 2 ? 'is done' : 'is in progress' } };
}

export function AuthPanel() {
  const [board, setBoard] = useState(start);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const id = setInterval(() => setBoard(advance), 1600);
    return () => clearInterval(id);
  }, []);

  // cards stay in a fixed DOM order so their position can transition
  const cards = [...board.cards].sort((a, b) => a.id - b.id);
  const slot = (card: Card) => board.cards.filter((c) => c.col === card.col && c.moved < card.moved).length;

  return (
    <div className="authL-illu-panel ap" aria-hidden="true">
      <h2>See your whole sprint move.</h2>
      <div className="ap-window">
        <div className="ap-top">
          <b>Sprint 12</b>
          <small><strong key={board.shipped}>{board.shipped}</strong> tasks shipped</small>
        </div>
        <div className="ap-board">
          {COLS.map(([name, bg]) => (
            <div className="ap-col" key={name} style={{ background: bg }}>{name}</div>
          ))}
          {cards.map((c) => (
            <div
              key={c.id}
              className={`ap-card${c.id === board.last.id ? ' live' : ''}`}
              style={{ left: `calc(${c.col} * (100% + 8px) / 3 + 7px)`, top: 34 + slot(c) * 74 }}
            >
              <span>{title(c.id)}</span>
              <small>SP-{c.id + 10}</small>
              <em>{WHO[c.id % WHO.length]}</em>
            </div>
          ))}
        </div>
        <p className="ap-feed" key={board.tick}><i /><b>SP-{board.last.id + 10}</b> {board.last.text}</p>
      </div>
    </div>
  );
}
