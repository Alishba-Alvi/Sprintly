import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Check } from 'lucide-react';
import { useCreateProjectMutation, useGetMyProjectsQuery } from '../app/api';
import './createProjectModal.css';

const COLORS = {
  Burgundy: ['#7c2438', 'The Sprintly wine, used on your main buttons'],
  Rust: ['#9c4a28', 'Warm and active, like the In progress lane'],
  Amber: ['#8a5a10', 'Golden and focused, like the In review lane'],
  Olive: ['#55632f', 'Calm and settled, like the Done lane'],
  Plum: ['#5e3a70', 'Deep violet, the colour of your epics'],
} as const;

const LANES = [['To do', '#6f5b4c'], ['In progress', '#9c4a28'], ['In review', '#8a5a10']] as const;

// "Scoutfarm AI" -> "SA", "Sprintly" -> "SPR"
function suggestKey(name: string) {
  const words = name.toUpperCase().replace(/[^A-Z ]/g, '').split(' ').filter(Boolean);
  return words.length > 1 ? words.map((w) => w[0]).join('').slice(0, 5) : (words[0] ?? '').slice(0, 3);
}

/** A popup over whatever is open. Escape, the close button and Cancel all dismiss it. */
export function CreateProjectModal({ onClose }: { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const navigate = useNavigate();
  const { data: projects } = useGetMyProjectsQuery();
  const [createProject, { isLoading, error }] = useCreateProjectMutation();
  const [name, setName] = useState('');
  const [ownKey, setOwnKey] = useState<string | null>(null);
  const [description, setDescription] = useState('');
  const [colour, setColour] = useState<keyof typeof COLORS>('Burgundy');
  const [step, setStep] = useState<1 | 2>(1);
  const heading = useRef<HTMLHeadingElement>(null);
  const nameInput = useRef<HTMLInputElement>(null);
  const key = ownKey ?? suggestKey(name);
  const taken = projects?.some((p) => p.key === key);
  const ready = name.trim() && /^[A-Z]{2,5}$/.test(key) && !taken;

  useEffect(() => {
    const el = dialog.current;
    if (el && !el.open) el.showModal();
  }, []);

  // Each step starts where the person will act next, so keyboard and screen reader users are not left behind.
  useEffect(() => (step === 1 ? nameInput.current : heading.current)?.focus(), [step]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ready || isLoading) return;
    if (step === 1) return setStep(2);
    try {
      const project = await createProject({ key, name: name.trim(), description }).unwrap();
      // The server has no colour field yet, so the sidebar reads it from here.
      try {
        localStorage.setItem(`sprintly-colour-${project.name}`, COLORS[colour][0]);
      } catch { /* storage is optional */ }
      navigate(`/projects/${project.id}/board`);
    } catch {
      // shown above the button
    }
  };

  const title = name.trim() || 'Your project';
  const initial = title.charAt(0).toUpperCase();
  const abbr = key || 'WEB';

  return (
    <dialog ref={dialog} className="cpm" aria-labelledby="cpm-title" onClose={onClose}
      style={{ '--tone': COLORS[colour][0] } as React.CSSProperties}>
      <form onSubmit={submit}>
        <button type="button" className="cpm-link" style={{ visibility: step === 2 ? 'visible' : 'hidden' }} onClick={() => setStep(1)}>
          <ArrowLeft size={16} /> Back
        </button>

        <div className="cpm-progress">
          Step {step} of 2
          <progress max={2} value={step} aria-label={`Step ${step} of 2`} />
        </div>

        <div className="cpm-card">
          <h2 id="cpm-title" ref={heading} tabIndex={-1}>{step === 1 ? 'Create a project' : 'Pick a colour'}</h2>
          <p className="cpm-lead">{step === 1 ? 'Name it and give it a short key. You can start adding issues right after.' : `It marks ${title} in your sidebar.`}</p>

          {step === 1 ? (
            <div className="cpm-step">
              <label htmlFor="cpm-name">Project name</label>
              <input ref={nameInput} id="cpm-name" required maxLength={100} placeholder="Website redesign" autoComplete="off" value={name} onChange={(e) => setName(e.target.value)} />

              <label htmlFor="cpm-key">Key</label>
              <input id="cpm-key" required maxLength={5} placeholder="WEB" autoComplete="off" value={key} aria-describedby="cpm-help" aria-invalid={taken || key.length === 1}
                onChange={(e) => setOwnKey(e.target.value.toUpperCase().replace(/[^A-Z]/g, ''))} />
              <small id="cpm-help" className={taken || key.length === 1 ? 'cpm-bad' : ''}>
                {taken ? 'You already use this key. Try another.' : key.length === 1 ? 'Add at least one more letter.' : `2 to 5 letters. Your first issue will be ${abbr}-1.`}
              </small>

              <label htmlFor="cpm-about">Description <em>(optional)</em></label>
              <textarea id="cpm-about" rows={2} maxLength={500} placeholder="What is this project for?" value={description} onChange={(e) => setDescription(e.target.value)} />
              <small className="cpm-count">{description.length}/500</small>
            </div>
          ) : (
            <fieldset className="cpm-step">
              <legend className="cpm-sr">Project colour</legend>
              {Object.entries(COLORS).map(([id, [hex, note]]) => (
                <label key={id} className="cpm-option" style={{ '--swatch': hex } as React.CSSProperties}>
                  <input type="radio" name="colour" checked={colour === id} onChange={() => setColour(id as keyof typeof COLORS)} />
                  <span className="cpm-badge" aria-hidden="true">{initial}</span>
                  <span><strong>{id}</strong><small>{note}</small></span>
                  <Check className="cpm-check" size={18} aria-hidden="true" />
                </label>
              ))}
            </fieldset>
          )}

          {error && <p role="alert" className="cpm-bad">Could not create the project. Check your connection, or go back and try a different key.</p>}
          <button type="submit" className="cpm-primary" disabled={!ready || isLoading}>
            {step === 1 ? 'Continue' : isLoading ? 'Creating…' : 'Create project'}
          </button>
        </div>
      </form>

      <aside>
        <button type="button" className="cpm-link cpm-cancel" onClick={onClose}>Cancel</button>
        <h3>{step === 1 ? 'Your board, ready from day one' : 'Recognise it at a glance'}</h3>
        <p>{step === 1 ? 'Every project gets a board that moves work from To do to Done.' : 'Your colour and initial follow the project around Sprintly.'}</p>
        <div className="cpm-dots" aria-hidden="true"><i data-on={step === 1} /><i data-on={step === 2} /></div>

        <div className="cpm-window" aria-hidden="true">
          <div className="cpm-chrome"><i /><i /><i /><span>sprintly / {abbr.toLowerCase()} / board</span></div>
          <div className="cpm-app">
            <div className="cpm-rail">
              <span className="cpm-badge">{initial}</span>
              {[70, 85, 60, 75, 55].map((w) => <b key={w} style={{ width: `${w}%` }} />)}
            </div>
            <div className="cpm-main">
              <div className="cpm-proj"><span className="cpm-badge">{initial}</span><strong>{title}</strong></div>
              <div className="cpm-tabs"><span>Backlog</span><span data-on="true">Board</span><span>Issues</span></div>
              <div className="cpm-cols">
                {LANES.map(([lane, tone], c) => (
                  <div key={lane} className="cpm-col">
                    <h4 style={{ background: tone }}>{lane}<span>{3 - c}</span></h4>
                    {c === 0 && (
                      <div className="cpm-hero">
                        <strong>Plan the first sprint</strong>
                        <span>Agree on what to build first</span>
                        <mark>Story</mark>
                        <footer><small>{abbr}-1</small><em /></footer>
                      </div>
                    )}
                    {[0, 1, 2].slice(c).map((n) => <div key={n} className="cpm-ghost"><b /><b /><b /></div>)}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </aside>
    </dialog>
  );
}
